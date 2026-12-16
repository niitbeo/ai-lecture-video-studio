import { assertLectureReady, LectureNotReadyError } from '@/server/lecture-preflight';
import { signResource } from '@/server/studio-access';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { chromium, type Page } from 'playwright-core';
import { isServerlessRuntime } from '@/server/cloud-storage';
import { getProjectById } from '@/server/project-repository';

function findLocalChromium(): string | undefined {
  const home = os.homedir();
  const candidates = [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    path.join(
      home,
      'Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell',
    ),
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ];
  return candidates.find((p) => fsSync.existsSync(p));
}

function sanitizeFileName(raw: string): string {
  return (
    raw
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'lecture-slides'
  );
}

function escapePrintText(value: string): string {
  return value.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
}

/** Preserve all BOQ rows as selectable print text, including rows outside the
 * scrolling area when the representative video frame is captured. */
async function printBoqTables(page:Page, beatId:string):Promise<string> {
  const index=await page.locator('iframe').evaluateAll((frames,id)=>
    frames.findIndex(frame=>frame.getAttribute('data-render-beat')===id),beatId);
  if(index<0) throw new Error('Thiếu khung dự toán khi xuất PDF.');
  const tables=await page.frameLocator('iframe').nth(index).locator('[data-vendor-viz="boq"]').evaluateAll(roots=>
    roots.map(root=>({
      title:root.querySelector('.boq-head strong')?.textContent ?? 'Bảng dự toán',
      currency:root.querySelector('[data-boq-currency]')?.textContent ?? '',
      headers:[...root.querySelectorAll('thead th')].map(c=>c.textContent??''),
      rows:[...root.querySelectorAll('tbody tr')].map(row=>[...row.querySelectorAll('[data-boq-value]')].map(c=>c.textContent??'')),
      footer:[...root.querySelectorAll('.boq-foot > *')].map(line=>line.textContent??''),
    })));
  if(!tables.length || tables.some(t=>!t.rows.length)) throw new Error('Không đọc được bảng dự toán đã dựng để xuất PDF.');
  const cell=(tag:'td'|'th',value:string)=>`<${tag}>${escapePrintText(value)}</${tag}>`;
  return tables.map(t=>`<h2>${escapePrintText(t.title)}</h2><p>${escapePrintText(t.currency)}</p>
    <table class="boq-print"><thead><tr>${t.headers.map(v=>cell('th',v)).join('')}</tr></thead>
    <tbody>${t.rows.map(row=>'<tr>'+row.map(v=>cell('td',v)).join('')+'</tr>').join('')}</tbody></table>
    <p>${t.footer.map(escapePrintText).join('<br>')}</p>`).join('');
}

export async function POST(req: NextRequest) {
  try {
    if (isServerlessRuntime()) {
      return NextResponse.json(
        { error: 'Xuất Slide PDF cần Chromium cục bộ (chạy trên localhost).' },
        { status: 501 },
      );
    }

    const body = (await req.json().catch(() => ({}))) as { projectId?: string };
    if (!body.projectId) {
      return NextResponse.json({ error: 'Thiếu projectId.' }, { status: 400 });
    }
    const project = await getProjectById(body.projectId);
    if (!project) {
      return NextResponse.json({ error: 'Không tìm thấy dự án.' }, { status: 404 });
    }
    await assertLectureReady(project);

    const isVertical = project.aspectRatio === '9:16';
    // Match HeadlessRenderStage's logical canvas, otherwise the screenshot
    // captures a 960x540 slide inside a larger blank 1280x720 viewport.
    const vw = isVertical ? 540 : 960;
    const vh = isVertical ? 960 : 540;
    const origin = req.nextUrl.origin || 'http://127.0.0.1:3100';

    const browser = await chromium.launch({
      headless: true,
      executablePath: findLocalChromium(),
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=angle', '--enable-webgl'],
    });

    try {
      const context = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1 });
      const page = await context.newPage();
        const renderAccess = await signResource(`/render/${project.id}`, 900);
        await page.route((url) => url.origin === new URL(origin).origin && url.pathname === `/render/${project.id}`, async (route) => {
          await route.continue({headers:{...route.request().headers(),'x-studio-render-token':renderAccess}});
        });
      await page.goto(`${origin}/render/${project.id}?revision=${project.revision ?? 0}&format=pdf`, { waitUntil: 'networkidle', timeout: 45_000 });
      await page.waitForFunction(() => Boolean((window as unknown as { __RENDER_READY__?: boolean }).__RENDER_READY__), {
        timeout: 30_000,
      });

      const slideDataUrls: string[] = [];
      const printedTables:string[]=[];
      let cursorMs = 0;
      for (const beat of project.beats) {
        const dur = Math.max(1000, beat.durationMs || 5000);
        const targetMs = cursorMs + Math.round(dur * 0.85);
        await page.evaluate(async (ms: number) => {
          const w = window as unknown as { __renderAtMs?: (t: number) => Promise<void> };
          if (typeof w.__renderAtMs === 'function') await w.__renderAtMs(ms);
        }, targetMs);
        await page.waitForTimeout(80);
        const buf = await page.screenshot({ type: 'jpeg', quality: 90 });
        slideDataUrls.push(`data:image/jpeg;base64,${buf.toString('base64')}`);
        printedTables.push(beat.visualMode==='h5-scene' && /\bProjectViz\s*\.\s*boqTable\s*\(/u.test(beat.h5Html??'')
          ? await printBoqTables(page,beat.id) : '');
        cursorMs += dur;
      }

      const printPage = await context.newPage();
      const pagesHtml = slideDataUrls
        .map(
          (src, idx) =>
            `<div class="slide-page"><img src="${src}" alt="Slide ${idx + 1}" /></div><section class="notes-page"><h1>${idx + 1}. ${escapePrintText(project.beats[idx].title)}</h1>${printedTables[idx]}<h2>Lời giảng đầy đủ</h2><p>${escapePrintText(project.beats[idx].narration)}</p>${project.beats[idx].narrationEn ? `<h2>Lời giảng tiếng Anh</h2><p>${escapePrintText(project.beats[idx].narrationEn!)}</p>` : ''}${project.beats[idx].sourceRef ? `<h2>Nguồn</h2><p>${escapePrintText(project.beats[idx].sourceRef!)}</p>` : ''}${project.beats[idx].sourceExcerpt ? `<h2>Trích đoạn đối chiếu</h2><p>${escapePrintText(project.beats[idx].sourceExcerpt!)}</p>` : ''}</section>`,
        )
        .join('');
      await printPage.setContent(
        `<!doctype html><html><head><style>
          @page { size: ${vw}px ${vh}px; margin: 0; }
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body { background: #fff; font-family: Arial, sans-serif; color: #172033; }
          .slide-page { width: ${vw}px; height: ${vh}px; page-break-after: always; overflow: hidden; }
          .slide-page:last-child { page-break-after: auto; }
          .slide-page img { width: 100%; height: 100%; object-fit: cover; display: block; }
          .notes-page { padding: 36px 48px; break-before: page; break-after: page; font-size: 18px; line-height: 1.55; overflow-wrap: anywhere; }
          .notes-page:last-child { break-after: auto; }
          .boq-print { width:100%; border-collapse:collapse; font-size:15px; margin:.6em 0; }
          .boq-print td,.boq-print th {padding:4px;text-align:left;border-bottom:1px solid #ccc;}
          .boq-print tr {break-inside:avoid;}
          .notes-page h1 { font-size: 28px; margin-bottom: 20px; }
          .notes-page h2 { font-size: 19px; margin: 18px 0 8px; break-after: avoid; }
          .notes-page p { white-space: pre-wrap; orphans: 3; widows: 3; }
        </style></head><body>${pagesHtml}</body></html>`,
        { waitUntil: 'load' },
      );

      const pdfBuf = await printPage.pdf({
        width: `${vw}px`,
        height: `${vh}px`,
        printBackground: true,
        margin: { top: '0px', right: '0px', bottom: '0px', left: '0px' },
      });

      return new NextResponse(new Uint8Array(pdfBuf), {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="${sanitizeFileName(project.title)}-slides.pdf"`,
          'Content-Length': String(pdfBuf.byteLength),
        },
      });
    } finally {
      await browser.close();
    }
  } catch (err) {
    if (err instanceof LectureNotReadyError) return NextResponse.json({error:err.message,code:'LECTURE_NOT_READY',issues:err.issues},{status:422});
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: `Lỗi xuất Slide PDF: ${msg}` }, { status: 500 });
  }
}
