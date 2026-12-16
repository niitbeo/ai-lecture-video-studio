import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';

const out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/formulas');
const browser=await chromium.launch({channel:'chrome'});
async function inspect(file,width,height) {
  const page=await browser.newPage({offline:true,viewport:{width,height}});
  const requests=[],errors=[];
  page.on('request',r=>{if(/^https?:/i.test(r.url()))requests.push(r.url());});
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL(path.join(out,file)).href);
  const stage=page.frameLocator('iframe.scene-layer:visible').locator('main.h5-stage');
  const annotation=stage.locator('math annotation');
  await annotation.last().waitFor({state:'attached'});
  await page.locator('#btn-play').click();
  await page.waitForFunction(()=>document.querySelector('audio')?.currentTime>1);
  const read=()=>stage.evaluate(el=>({
    formulas:[...el.querySelectorAll('math annotation')].map(n=>n.textContent),
    fractions:[...el.querySelectorAll('math mfrac')].map(f=>[...f.children].map(n=>n.textContent)),
    fontLoaded:document.fonts.check('20px KaTeX_Main'),
    stepSpan:(el.lastElementChild.getBoundingClientRect().bottom-el.firstElementChild.getBoundingClientRect().top)/innerHeight,
    clipped:[...el.querySelectorAll('.katex-html')].some(n=>{const r=n.getBoundingClientRect();return r.left<0||r.right>innerWidth+1||r.bottom>innerHeight+1})
  }));
  const start=await read();
  await page.waitForFunction(()=>document.querySelector('audio').currentTime>=document.querySelector('audio').duration/2);
  await page.screenshot({path:path.join(out,'lecture-'+width+'.png')});
  await page.waitForFunction(()=>!window.__LMS_PLAYER__.getState().playing,null,{timeout:60000});
  const end=await read();
  const expected=['m=\\frac{a+b}{2}','a=-2','b=3','m=\\frac{1}{2}','m=0'];
  for(const data of [start,end]){
    assert.deepEqual(data.formulas,expected);
    assert.deepEqual(data.fractions,[['a+b','2'],['1','2']]);
    assert(data.fontLoaded);assert.equal(data.clipped,false);
    if(width<height)assert(data.stepSpan>0.58,'Worked steps should fill the portrait reading area');
  }
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
  await page.close();return {file,width,height,start,end,requests,errors};
}
try {
  const result=await Promise.all([inspect('wide.html',960,540),inspect('portrait.html',360,640)]);
  await fs.writeFile(path.join(out,'offline.json'),JSON.stringify(result,null,2)+'\n');
} finally {await browser.close();}
