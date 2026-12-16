import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';

const dir=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/tour');
const records=JSON.parse(await fs.readFile(path.join(dir,'chapter.json'),'utf8'));
const browser=await chromium.launch({channel:'chrome'});
try{
 const results=await Promise.allSettled(records.map(async record=>{
  const portrait=record.name==='portrait';
  const page=await browser.newPage({offline:true,viewport:portrait?{width:360,height:640}:{width:960,height:540}});
  const requests=[],errors=[];
  page.on('request',r=>{if(/^https?:/i.test(r.url()))requests.push(r.url());});
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('file://'+path.join(dir,'chapter-'+record.name+'.html'));
  const panel=page.frameLocator('iframe.scene-layer:visible').locator('[data-vendor-viz="hospitality-tour"]');
  await panel.waitFor();
  const states=[];
  for (const p of [.05,.5,.98,.05,.5]) {
    await page.evaluate(t=>window.__LMS_PLAYER__.seekGlobal(t,false),Math.round(record.durations[0]*p));
    await page.waitForTimeout(150);
    const state=await panel.evaluate(el=>({
      result:[...el.querySelectorAll('[data-tour-result] strong')].map(row=>row.innerText),
      rows:[...el.querySelectorAll('[data-tour-item]')].map(row=>row.innerText),
      emphasis:[...el.querySelectorAll('[data-tour-item]')].map(row=>getComputedStyle(row).fontWeight)
    }));
    assert.deepEqual(state.result,['180.001 đồng','60.000,333333 đồng','75.000 đồng','44.999 đồng','3 khách trả tiền']);
    states.push(state);

  }
  assert.deepEqual(states[0],states[3]);assert.deepEqual(states[1],states[4]);
  await page.evaluate(()=>window.__LMS_PLAYER__.seekGlobal(0,false));await page.locator('#btn-play').click();
  await page.waitForTimeout(1100);
  await page.screenshot({path:path.join(dir,'player-'+record.name+'.png')});
  const frameScale=await page.locator('iframe.scene-layer:visible').evaluate(el=>el.getBoundingClientRect().width/el.clientWidth);
  const fontSize=frameScale*await panel.evaluate(el=>parseFloat(getComputedStyle(el).fontSize)*el.getBoundingClientRect().width/el.offsetWidth);
  assert(fontSize>=11.8,'Cỡ chữ sau co trên màn hình '+fontSize+' px');
  await page.waitForFunction(t=>{const s=window.__LMS_PLAYER__.getState();return !s.playing && s.globalMs===t;},record.durations[0],{timeout:record.durations[0]+20000});
  await page.close();assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);
  return {name:record.name,states,fontSize,requests,errors};
 }));
 const evidence=results.map(r=>{if(r.status==='rejected')throw r.reason;return r.value;});
 await fs.writeFile(path.join(dir,'playback.json'),JSON.stringify(evidence,null,2));
}finally{await browser.close();}
