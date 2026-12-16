import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';
const phase=process.argv[2];assert(['before','after'].includes(phase));
const dir=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/formulas');
const base='http://127.0.0.1:3100/vendor/';
const browser=await chromium.launch({channel:'chrome'});
try{
  const results=[];
  for(const [width,height] of [[960,540],[360,640]])for(const dark of [false,true]){
    const page=await browser.newPage({viewport:{width,height}});
    const txt=String.raw`Tại $x=0$, kết quả là $0$. Đổi dấu $-2$; phân số $\frac{1}{2}$. Giá $100 và $120. Mã \\$.`;
    const long='a'+'+a'.repeat(36);
    await page.goto(base+'katex/katex.min.css');
    await page.setContent('<meta charset="utf-8"><link rel="stylesheet" href="'+base+'katex/katex.min.css"><style>body{font:19px/1.6 system-ui;margin:3vh 5vw;color:'+(dark?'#f1f5f9;background:#182331':'#162331;background:#faf8f1')+'}h1{font-size:1.4em}.long{overflow:auto}.katex{font-size:1.05em}</style><h1>Giá trị của biểu thức</h1><p id="zero"></p><p id="body"></p><p id="protected"><code>$x=0$</code></p><p id="display"></p><div class="long"></div><p id="bad"></p>');
    await page.locator('#body').evaluate((e,t)=>e.textContent=t,txt);
    await page.locator('.long').evaluate((e,s)=>e.textContent='$'+s+'$',long);
    const display=String.raw`Tích phân \[\int_0^1 x^2\,dx = \frac{1}{3}\] và $12 + 3$.`;
    await page.locator('#display').evaluate((e,s)=>e.textContent=s,display);
    await page.addScriptTag({url:base+'katex/katex.min.js'});await page.addScriptTag({url:base+'math-engine.js'});
    const data=await page.evaluate(()=>{
      MathViz.renderTex('#zero',0);
      MathViz.renderTex('#bad','\\frac{1}{');
      MathViz.autoRenderInlineMath(document.body);
      MathViz.autoRenderInlineMath(document.body);
      const read=id=>[...document.querySelector(id).querySelectorAll('annotation[encoding="application/x-tex"]')].map(n=>n.textContent);
      const fractions=[...document.querySelectorAll('#body mfrac,#display mfrac')].map(n=>[...n.children].map(c=>c.textContent));
      const body=document.querySelector('#body').cloneNode(true);
      for(const formula of body.querySelectorAll('.katex'))formula.replaceWith('[f]');
      return {zero:read('#zero'),inline:read('#body'),display:read('#display'),long:read('.long'),protected:document.querySelector('code').textContent,currencyAndProse:body.textContent,bad:!!document.querySelector('#bad .katex-error'),fractions};
    });
    results.push({width,height,dark,...data});
    if(phase==='after'){
      assert.deepEqual(data.zero,['0']);assert.deepEqual(data.inline,['x=0','0','-2','\\frac{1}{2}']);assert.deepEqual(data.long,[long]);
      assert.deepEqual(data.display,['\\int_0^1 x^2\\,dx = \\frac{1}{3}','12 + 3']);
      assert.deepEqual(data.fractions,[['1','2'],['1','3']]);assert.equal(data.protected,'$x=0$');
      assert(data.currencyAndProse.includes('Giá $100 và $120.'));assert(data.bad);
    }
    await page.locator('#bad').evaluate(e=>e.remove());await page.evaluate(()=>document.fonts.ready);
    await page.screenshot({path:path.join(dir,phase+'-'+width+'-'+(dark?'dark':'light')+'.png')});await page.close();
  }
  await fs.writeFile(path.join(dir,phase+'.json'),JSON.stringify(results,null,2));
}finally{await browser.close()}
