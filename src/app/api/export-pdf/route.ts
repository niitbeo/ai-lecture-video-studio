import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { chromium } from 'playwright-core';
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

    const isVertical = project.aspectRatio === '9:16';
    const vw = isVertical ? 720 : 1280;
    const vh = isVertical ? 1280 : 720;
    const origin = req.nextUrl.origin || 'http://127.0.0.1:3100';

    const browser = await chromium.launch({
      headless: true,
      executablePath: findLocalChromium(),
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=angle', '--enable-webgl'],
    });

    try {
      const context = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1 });
      const page = await context.newPage();
      await page.goto(`${origin}/render/${project.id}`, { waitUntil: 'networkidle', timeout: 45_000 });
      await page.waitForFunction(() => Boolean((window as unknown as { __RENDER_READY__?: boolean }).__RENDER_READY__), {
        timeout: 30_000,
      });

      const slideDataUrls: string[] = [];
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
        cursorMs += dur;
      }

      const printPage = await context.newPage();
      const pagesHtml = slideDataUrls
        .map(
          (src, idx) =>
            `<div class="slide-page"><img src="${src}" alt="Slide ${idx + 1}" /></div>`,
        )
        .join('');
      await printPage.setContent(
        `<!doctype html><html><head><style>
          @page { size: ${vw}px ${vh}px; margin: 0; }
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body { background: #000; }
          .slide-page { width: ${vw}px; height: ${vh}px; page-break-after: always; overflow: hidden; }
          .slide-page:last-child { page-break-after: auto; }
          .slide-page img { width: 100%; height: 100%; object-fit: cover; display: block; }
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
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: `Lỗi xuất Slide PDF: ${msg}` }, { status: 500 });
  }
}
