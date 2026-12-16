import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
const out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/boq');
const browser=await chromium.launch({channel:'chrome'});
async function play(file,width,height){
  const page=await browser.newPage({offline:true,viewport:{width,height}});
  const errors=[],requests=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});
  await page.goto(pathToFileURL(path.join(out,file)).href);
  const root=page.frameLocator('iframe.scene-layer:visible').locator('[data-vendor-viz="boq"]');
  const read=()=>root.evaluate(el=>{
    const fields=sel=>[...el.querySelectorAll(sel)].map(v=>v.textContent);
    const wrap=el.querySelector('.boq-scroll');
    return {rows:[...el.querySelectorAll('tbody tr')].map(row=>[...row.querySelectorAll('[data-boq-value]')].map(v=>v.textContent)),
      totals:fields('[data-boq-total]'),horizontalOverflow:wrap.scrollWidth>wrap.clientWidth+1,focus:el.querySelector('.boq-current [data-boq-value]')?.textContent};
  });
  await root.waitFor();await page.locator('#btn-play').click();
  await page.waitForFunction(()=>document.querySelector('audio')?.currentTime>.3);
  const start=await read();
  await page.waitForFunction(()=>window.__LMS_PLAYER__.getState().globalMs>document.querySelector('audio').duration*550,{},{timeout:95000});
  const middle=await read();await page.screenshot({path:path.join(out,'lecture-'+width+'.png')});
  await page.waitForFunction(()=>!window.__LMS_PLAYER__.getState().playing,null,{timeout:100000});
  const end=await read();
  for(const value of [start,middle,end]){
    assert.deepEqual(value.rows,[['A','Hoàn thiện tường','m²','1,125','120','135'],['B','Chưa thi công','m','0','25','0'],['C','Phụ kiện cửa','bộ','2','7,5','15']]);
    assert.deepEqual(value.totals,['150 nghìn đồng','0,75 nghìn đồng','150,75 nghìn đồng']);
    assert.equal(value.horizontalOverflow,false);
  }
  const replay=await root.evaluate(el=>[0,.5,1,.5,0].map(p=>{window.__seek(p);return el.querySelector('.boq-current [data-boq-value]')?.textContent;}));
  assert.equal(replay[0],replay[4]);assert.equal(replay[1],replay[3]);assert.notEqual(replay[0],replay[2]);
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
  const frameWidth=(await page.locator('iframe.scene-layer:visible').boundingBox()).width;
  const physicalFontPx=await root.evaluate((el,width)=>parseFloat(getComputedStyle(el.querySelector('[data-boq-value]')).fontSize)*width/window.innerWidth,frameWidth);
  const seconds=await page.locator('audio').evaluate(a=>a.duration);await page.close();
  return {file,width,height,seconds,physicalFontPx,start,middle,end,replay,errors,requests};
}
try{
  const evidence=await Promise.all([play('generated-lms.html',960,540),play('portrait.html',360,640)]);
  await fs.writeFile(path.join(out,'offline.json'),JSON.stringify(evidence,null,2)+'\n');
}finally{await browser.close();}
