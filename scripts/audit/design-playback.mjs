import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';
const dir=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/design');
const timing=JSON.parse(await fs.readFile(path.join(dir,'subtitles.json'),'utf8'));
const browser=await chromium.launch({channel:'chrome'});
try{
 const checks=[];
 for(const [prefix,width,height] of [['lesson',390,780],['wide',960,540],['generated-lms',390,780]]){
  const page=await browser.newPage({offline:true,viewport:{width,height}});
  const remote=[],errors=[];
  page.on('request',r=>{if(/^https?:/.test(r.url()))remote.push(r.url());});page.on('pageerror',e=>errors.push(e.message));
  await page.goto('file://'+path.join(dir,prefix+'.html'));const frame=page.frameLocator('iframe.scene-layer');
  const model=frame.locator('[data-wcag-ratio]');await model.first().waitFor();
  await page.locator('.big-play-btn').click();
  const duration=timing.find(r=>r.prefix===(prefix==='generated-lms'?'lesson':prefix)).durationMs,start=Date.now(),states=[];
  while(Date.now()-start<duration+10000){
    const state=await page.evaluate(()=>{const p=window.__LMS_PLAYER__.getState();return {ms:p.globalMs,playing:p.playing};});
    const ratios=(await model.allTextContents()).sort();
    assert.deepEqual(ratios,['21.00:1','< 4.50:1']);
    states.push({...state,ratios});
    if(!state.playing && state.ms>=duration)break;
    await page.waitForTimeout(220);
  }
  assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);assert.equal(states.at(-1).ms,duration);
  await page.evaluate(()=>{const p=window.__LMS_PLAYER__;p.seekGlobal(1000,false);p.setPlaying(false);});
  const paused=await page.evaluate(()=>window.__LMS_PLAYER__.getState().globalMs);
  await page.waitForTimeout(350);assert.equal(await page.evaluate(()=>window.__LMS_PLAYER__.getState().globalMs),paused);
  checks.push({prefix,remote,errors,states,paused});await page.close();
 }
 await fs.writeFile(path.join(dir,'continuous.json'),JSON.stringify(checks,null,2));
}finally{await browser.close();}
