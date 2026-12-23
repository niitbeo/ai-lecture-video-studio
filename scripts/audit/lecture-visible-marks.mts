import {waitForLectureFrame} from './lecture-frame-ready.mts';
/**
 * Run against offline Studio exports, e.g.
 * node --import tsx scripts/audit/lecture-visible-marks.mts exports/demo/01.html
 * Lists candidates for visual review. Deliberate exits and decorative marks
 * also count. Never changes a project or the exported markup.
 */
import { chromium, type Browser } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

async function inspect(browser: Browser, file: string, portrait: boolean) {
  const page = await browser.newPage({ offline: true, viewport: portrait
    ? { width: 390, height: 895 } : { width: 1050, height: 762 } });
  try {
    await page.addInitScript({ content: 'globalThis.__name = fn => fn' });
    await page.goto(pathToFileURL(file).href);
    const layers = page.locator('#stage-logical iframe');
    await layers.first().waitFor({ state: 'attached' });
    if (portrait) await page.locator('#btn-ratio-916').click();
    await page.waitForTimeout(700);
    await page.locator('#btn-play').click();
    await page.waitForTimeout(250);
    await page.locator('#btn-play').click();
    const count = await layers.count();
    const rows = [];
    for (let i = 0; i < count; i++) {
      if (i) await page.locator('#btn-next').click();
      await page.waitForTimeout(450);
      const active = layers.nth(count - 1 - i);
      const frame = await (await active.elementHandle())?.contentFrame();
      if (!frame || !await active.evaluate(node => node.style.zIndex === '3'))
        throw Error('Inactive layer ' + i);
      await waitForLectureFrame(frame,portrait);
      const marks = await frame.evaluate(async () => {
        const api = window as unknown as { __seek: (t: number) => void };
        const samples = [];
        for (const phase of [.42, .86, .98]) {
          api.__seek(phase);
          await document.fonts.ready;
          const pending=document.getAnimations().filter(a=>a instanceof CSSTransition&&a.playState==='running');
          if(pending.length)await Promise.race([
            Promise.allSettled(pending.map(a=>a.finished)),new Promise(r=>setTimeout(r,500))
          ]);
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          let outside = 0, partial = 0, total = 0;
          const caseChanges = new Set<string>();
          const nodes = document.querySelectorAll('.h5-body svg :is(rect,ellipse,circle,text,image),.h5-badge,.h5-title');
          for (const e of nodes) {
            if (e.closest('defs,marker,mask,pattern,clipPath,[aria-hidden="true"]')) continue;
            const b = e.getBoundingClientRect();
            if (b.width < 1 || b.height < 1) continue;
            let left = 0, right = innerWidth, top = 0, bottom = innerHeight, visible = true;
            for (let p: Element | null = e; p; p = p.parentElement) {
              const s = getComputedStyle(p);
              if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < .15) {
                visible = false;
                break;
              }
              if (p === e || (s.overflowX === 'visible' && s.overflowY === 'visible')) continue;
              const r = p.getBoundingClientRect();
              if (s.overflowX !== 'visible') { left = Math.max(left, r.left); right = Math.min(right, r.right); }
              if (s.overflowY !== 'visible') { top = Math.max(top, r.top); bottom = Math.min(bottom, r.bottom); }
            }
            if (!visible) continue;
            const raw = e.textContent || '';
            if (getComputedStyle(e).textTransform === 'uppercase') {
              for (const token of raw.match(/(?<![\p{L}\p{N}])(?:[A-Z][a-z]|[a-z][A-Z]|[mkµ]?(?:A|V|W|Hz|Pa|N)|[A-Z][a-z]+[A-Z][a-zA-Z]*)(?![\p{L}\p{N}])/gu) || [])
                if (token !== token.toUpperCase() && (token[0].toLowerCase() === token[1] || /[A-Z]/.test(token.slice(1)) || /^(Pa|Hz)$/.test(token))) caseChanges.add(token);
            }
            if (!e.closest('svg')) continue;
            total++;
            if (b.right <= left || b.left >= right || b.bottom <= top || b.top >= bottom) outside++;
            else if (b.left < left - 2 || b.right > right + 2 || b.top < top - 2 || b.bottom > bottom + 2) partial++;
          }
          // HTML text can be clipped by a panel even if all SVG marks fit.
          // Measure individual line fragments, not the parent's border box.
          const clippedText = new Set<string>();
          const body = document.querySelector('.h5-body');
          if (body) {
            const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
            const range = document.createRange();
            for (let n = walker.nextNode(); n; n = walker.nextNode()) {
              const el = n.parentElement, text = n.textContent?.trim();
              // KaTeX hides only its accessible MathML copy and marks the
              // painted HTML copy aria-hidden. Inspect the painted copy.
              if (!text || !el || el.closest('svg,script,style,template,.katex-mathml')) continue;
              if (el.closest('[aria-hidden="true"]') && !el.closest('.katex-html')) continue;
              let left = 0, top = 0, right = innerWidth, bottom = innerHeight, visible = true;
              for (let p: Element | null = el; p; p = p.parentElement) {
                const style = getComputedStyle(p);
                if (+style.opacity < .3 || style.display === 'none' || style.visibility === 'hidden') {
                  visible = false;
                  break;
                }
                if (style.overflowX === 'visible' && style.overflowY === 'visible') continue;
                const r = p.getBoundingClientRect();
                if (style.overflowX !== 'visible') { left = Math.max(left,r.left); right = Math.min(right,r.right); }
                if (style.overflowY !== 'visible') { top = Math.max(top,r.top); bottom = Math.min(bottom,r.bottom); }
              }
              if (!visible) continue;
              range.selectNodeContents(n);
              for (const r of range.getClientRects()) {
                if (r.width < 1 || r.height < 1) continue;
                if (r.left < left-2 || r.right > right+2 || r.top < top-2 || r.bottom > bottom+2)
                  clippedText.add(text.slice(0,100));
              }
            }
          }
          samples.push({ phase, total, outside, partial, caseChanges: [...caseChanges], clippedText: [...clippedText] });
        }
        return samples;
      });
      rows.push({ scene: i + 1, marks });
    }
    return rows;
  } finally {
    await page.close();
  }
}

const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const file of process.argv.slice(2)) {
    const hash = createHash('sha256').update(await readFile(file)).digest('hex');
    const [wide, portrait] = await Promise.all([inspect(browser, file, false), inspect(browser, file, true)]);
    console.log(JSON.stringify({ file, hash, wide, portrait }));
  }
} finally {
  await browser.close();
}
