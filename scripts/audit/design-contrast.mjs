import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright-core';

const phase = process.argv[2];
assert(['before', 'after'].includes(phase));
const dir = path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/design');
await fs.mkdir(dir, { recursive: true });
const response = await fetch('http://127.0.0.1:3100/vendor/design-viz.js');
assert.equal(response.status, 200);
const code = await response.text();
assert.equal(code, await fs.readFile('public/vendor/design-viz.js', 'utf8'));
const pairs = [
  { fg: '000', bg: '#fff', label: 'Đen trên trắng', sample: 'Học liệu' },
  { fg: '#00848a', bg: '#fff', label: 'Sát ngưỡng AA', sample: 'Văn bản thường' },
  { fg: '#888', bg: '#888', label: 'Trùng màu', sample: 'Mẫu chữ' }
];
const palette = { colors: [{hex:'#ffffff',pct:55},{hex:'#797979',pct:30},{hex:'#ec650b',pct:15}] };
const browser = await chromium.launch({channel:'chrome'});
const records = [];
try {
  for (const [width,height] of [[360,640],[960,540]]) {
    for (const isDark of [false,true]) {
      const page = await browser.newPage({viewport:{width,height}});
      await page.context().setOffline(true);
      const html = `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box}body{margin:0;padding:12px;height:100vh;display:grid;grid-template-rows:auto 1fr 1fr;gap:8px;font:16px system-ui;background:${isDark?'#111827;color:white':'#faf8f3;color:#17202a'}}h1{font-size:20px;margin:0}section{min-height:0;min-width:0}</style><h1>Tương phản chữ và nền</h1><section id="pairs"></section><section id="roles"></section><script>${code}</script><script>const audit = DesignViz.wcagContrast('#pairs', ${JSON.stringify({pairs,isDark})});const composition = DesignViz.palette603010('#roles', ${JSON.stringify({...palette,isDark})});window.__seek = p => { audit.setProgress(p); composition.setProgress(p) };window.__seek(1);</script></html>`;
      await page.setContent(html);
      const states = [];
      for (const p of [0,0.5,1,0,1]) {
        states.push(await page.evaluate(p => {
          window.__seek(p);
          const cards = [...document.querySelectorAll('#pairs [data-wcag-specimen]')];
          const mock = document.querySelector('#roles [data-design-palette], #roles div > div[data-wcag-specimen]:last-child');
          const segments = [...mock.previousElementSibling.children];
          return {
            ratios:cards.map(el=>el.nextElementSibling.children[1].children[0].textContent),
            grades:cards.map(el=>el.firstChild.textContent),
            colors:cards.map(el=>[getComputedStyle(el).color,getComputedStyle(el).backgroundColor]),
            widths:segments.map(el=>el.getBoundingClientRect().width / el.parentNode.clientWidth * 100),
            mock:mock.textContent,
            overflow:document.documentElement.scrollWidth - innerWidth,
            bodyInk:getComputedStyle(mock.children[1].children[0]).color,
          };
        },p));
      }
      const rejected = await page.evaluate(() => {
        const fails = fn => { try {fn(); return false} catch {return true} };
        const host=document.createElement('div');
        return [
          fails(()=>DesignViz.wcagRatio('bogus','#fff')),
          fails(()=>DesignViz.wcagContrast(host,{pairs:[{fg:'#fff'}]})),
          fails(()=>DesignViz.wcagContrast(host,{pairs:[]})),
          fails(()=>DesignViz.palette603010(host,{colors:[{hex:'#abc',pct:90},{hex:'#def',pct:30},{hex:'#123',pct:10}]}))
        ];
      });
      const math = await page.evaluate(() => {
        const host = document.createElement('div');
        DesignViz.palette603010(host,{colors:[{hex:'#fff',pct:72.5},{hex:'#ddd',pct:27.5},{hex:'#000',pct:0}]});
        const zero = host.querySelector('[data-design-palette]')?.previousElementSibling;
        return {
          black:DesignViz.hexToRgb('000'), short:DesignViz.hexToRgb('#0aF'),
          ratios:[DesignViz.wcagRatio('#fff','#000'),DesignViz.wcagRatio('#888','#888'),DesignViz.wcagRatio('#fff','#00848a')],
          zero:zero ? [...zero.children].map(el=>el.firstChild.textContent) : null,
        };
      });
      records.push({width,height,isDark,states,rejected,math});
      if (phase === 'after') {
        const name = width + (isDark ? '-dark' : '-light');
        await fs.writeFile(path.join(dir,name+'.html'),html);
        await page.screenshot({path:path.join(dir,name+'.png')});
      }
      await page.close();
    }
  }
} finally { await browser.close(); }
await fs.writeFile(path.join(dir,phase+'.json'),JSON.stringify(records,null,2));
if (phase === 'after') for (const {states,rejected,math} of records) {
  assert(rejected.every(Boolean));
  assert.deepEqual(math.black,{r:0,g:0,b:0});
  assert.deepEqual(math.short,{r:0,g:170,b:255});
  assert.deepEqual(math.zero,['72.5%','27.5%','0%']);
  assert.deepEqual(math.ratios.slice(0,2),[21,1]);
  assert(Math.abs(math.ratios[2]-4.499195339828941)<1e-12);
  for (const s of states) {
    assert(s.overflow <= 1);
    assert.deepEqual(s.ratios,['21.00:1','< 4.50:1','1.00:1']);
    assert.deepEqual(s.grades,['AAA','AA Large','FAIL']);
    assert.deepEqual(s.colors[0],['rgb(0, 0, 0)','rgb(255, 255, 255)']);
    assert.notEqual(s.bodyInk,'rgb(121, 121, 121)');
    for (const [i,pct] of [55,30,15].entries()) assert(Math.abs(s.widths[i]-pct)<0.1);
    assert(s.mock.includes('55%') && s.mock.includes('30%'));
  }
}
