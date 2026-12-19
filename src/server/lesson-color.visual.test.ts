import { test, expect } from 'vitest';
import { chromium } from 'playwright-core';
import { applyThemeToH5Html } from '@/core/video-dsl';

test.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('retains SVG and HTML color specimens without exempting unrelated text', async()=>{
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const page = await browser.newPage({offline:true});
    const html = applyThemeToH5Html(`<!DOCTYPE html><html><body>
      <div data-wcag-specimen="1" style="color:#ddd;background:white">Specimen</div>
      <svg width="600" height="300">
        <rect width="600" height="300" fill="white"/>
        <g><text x="40" y="50" fill="#DDDDDD">Tương phản #DDDDDD</text>
           <text x="40" y="90" fill="#DDDDDD">Mẫu</text></g>
        <g><text x="40" y="150" fill="#DDDDDD">Thông tin cần đọc</text></g>
      </svg></body></html>`);
    await page.setContent(html);
    await page.waitForTimeout(600);
    const fills=await page.locator('svg text').evaluateAll(els=>els.map(el=>getComputedStyle(el).fill));
    const sample='rgb(221, 221, 221)';
    expect(fills.slice(0,2)).toEqual([sample,sample]);
    expect(fills[2]).not.toBe(sample);
    expect(await page.locator('[data-wcag-specimen]').first().evaluate(el=>getComputedStyle(el).color)).toBe(sample);
  } finally { await browser.close(); }
},20000);

test.skipIf(process.env.H5_VISUAL_REGRESSION !== '1')('WCAG shows the same caption in each color and grades outside the specimen', async () => {
  const browser = await chromium.launch({channel: 'chrome'});
  try {
    for (const [width, height] of [[960, 540], [540, 960]]) {
      const page = await browser.newPage({offline: true, viewport: {width, height}});
      await page.setContent('<main style="display:flex;width:90vw;height:80vh"></main>');
      await page.addScriptTag({path: 'public/vendor/design-viz.js'});
      await page.addScriptTag({content: `
        DesignViz.wcagContrast('main', {
          pairs: ['#DDDDDD', '#767676', '#000000'].map(fg => ({
            fg, bg: '#FFFFFF', label: fg, sample: 'Ngày khai mạc'
          }))
        }).setProgress(1);
      `});
      const samples = await page.locator('[data-wcag-specimen]').evaluateAll(nodes => nodes.map(n => {
        const css = getComputedStyle(n);
        return {text: n.textContent, type: css.font, fg: css.color, bg: css.backgroundColor,
          fits: n.clientWidth > 0 && n.scrollWidth <= n.clientWidth && n.scrollHeight <= n.clientHeight};
      }));
      expect(samples.map(s => s.fg)).toEqual(['rgb(221, 221, 221)', 'rgb(118, 118, 118)', 'rgb(0, 0, 0)']);
      expect(samples.every(s => s.fits && s.text === 'Ngày khai mạc' && s.bg === 'rgb(255, 255, 255)' && s.type === samples[0].type)).toBe(true);
      const ratios = await page.locator('[data-wcag-ratio]').allTextContents();
      expect(ratios.map(s => parseFloat(s))).toEqual([1.36, 4.54, 21]);
      await page.close();
    }
  } finally { await browser.close(); }
}, 20000);
