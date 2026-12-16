import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';

const dir=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/step-response');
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
  const svg=page.frameLocator('iframe.scene-layer:visible').locator('svg[data-step-response]');
  await svg.waitFor();
  const range=await svg.evaluate(()=>LectureTiming.phraseWindow('Tại hai giây, đầu ra mới đạt khoảng không phẩy ba bảy.'));
  assert(range && range.end>range.start);
  const states=[];
  const sample=async p=>{
    await page.evaluate(t=>window.__LMS_PLAYER__.seekGlobal(t,false),Math.round(record.durations[0]*p));
    await page.waitForTimeout(130);
    const scale=await page.locator('iframe.scene-layer:visible').evaluate(el=>el.getBoundingClientRect().width/el.clientWidth);
    return svg.evaluate((el,scale)=>{
      const label=el.querySelector('[data-step-readout]');
      return {label:label.textContent,font:parseFloat(getComputedStyle(label).fontSize)*label.getScreenCTM().d*scale,
        paths:[...el.querySelectorAll('[data-step-curve]')].map(p=>p.getAttribute('d').length)};
    },scale);
  };
  for(const p of [.03,(range.start+range.end)/2,.96,.18,(range.start+range.end)/2]){
    const state=await sample(p);states.push({p,...state});
    if(states.length===2)await page.screenshot({path:path.join(dir,'player-'+record.name+'.png')});
  }
  await fs.writeFile(path.join(dir,'sample-'+record.name+'.json'),JSON.stringify({range,states},null,2));
  assert(states[1].font>=11.5, 'Cỡ chữ kết quả thực tế '+states[1].font+' px');
  assert.deepEqual(states[1],states[4]);assert.notEqual(states[1].label,states[3].label);
  assert.equal(states[1].label,'t=2s · y=0.37');
  const duringSpeech=[];
  for(const fraction of [.1,.5,.9]) {
    const point=await sample(range.start+(range.end-range.start)*fraction);
    assert.equal(point.label,'t=2s · y=0.37');duringSpeech.push({fraction,label:point.label});
  }
  const rotated=[];
  for(const ratio of ['16:9','9:16','16:9']){
    await page.evaluate(a=>window.__LMS_PLAYER__.setAspectRatio(a),ratio);
    await page.waitForTimeout(220);
    rotated.push(await svg.evaluate(el=>el.viewBox.baseVal.width));
  }
  assert.deepEqual(rotated,[540,360,540]);
  await page.evaluate(a=>window.__LMS_PLAYER__.setAspectRatio(a),portrait?'9:16':'16:9');
  await page.evaluate(()=>window.__LMS_PLAYER__.seekGlobal(0,false));await page.locator('#btn-play').click();
  await page.waitForFunction(t=>{const s=window.__LMS_PLAYER__.getState();return !s.playing && s.globalMs===t;},record.durations[0],{timeout:record.durations[0]+20000});
  await page.close();assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);
  return {name:record.name,range,states,duringSpeech,rotated,requests,errors};
 }));
 const evidence=results.map(r=>{if(r.status==='rejected')throw r.reason;return r.value;});
 await fs.writeFile(path.join(dir,'playback.json'),JSON.stringify(evidence,null,2));
}finally{await browser.close();}
