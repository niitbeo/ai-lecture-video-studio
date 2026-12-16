import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright-core';
const phase=process.argv[2];
const portrait=process.argv[3]==='portrait';
const frame=portrait?'portrait-'+phase:phase;
assert(['before','after'].includes(phase));
const out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/surface-domain');
const browser=await chromium.launch({channel:'chrome'});
try{
  const page=await browser.newPage({viewport:{width:portrait?360:960,height:portrait?640:540},offline:true});
  const errors=[],remote=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/^https?:/.test(r.url()))remote.push(r.url());});
  await page.goto(pathToFileURL(path.join(out,portrait?'generated-portrait.html':'generated-lms.html')).href);
  const body=page.frameLocator('iframe.scene-layer:visible').locator('body');
  await body.locator('polygon').first().waitFor();
  const times=[0,.5,.99,.5,0],samples=[];
  for(const t of times){
    const geo=await body.evaluate(async(_,t)=>{
      window.__seek(t);
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      return [...document.querySelectorAll('polygon')].filter(p=>p.points.length===4 && p.getAttribute('fill')?.startsWith('hsla(')).map(p=>p.getAttribute('points'));
    },t);
    samples.push({t,count:geo.length,sha256:createHash('sha256').update(JSON.stringify(geo)).digest('hex')});
  }
  const moves=samples[0].sha256!==samples[2].sha256;
  if(phase==='after'){
    assert(samples.every(s=>s.count===32));assert(moves,'The source asks for a changing camera');
    assert.equal(samples[0].sha256,samples[4].sha256);assert.equal(samples[1].sha256,samples[3].sha256);
  }
  await page.locator('#btn-play').click();
  await page.waitForFunction(()=>document.querySelector('audio')?.currentTime>3);
  await page.screenshot({path:path.join(out,'ai-'+frame+'.png')});
  await page.waitForFunction(()=>!window.__LMS_PLAYER__.getState().playing,null,{timeout:90000});
  assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
  await fs.writeFile(path.join(out,'camera-'+frame+'.json'),JSON.stringify({samples,moves,errors,remote},null,2));
}finally{await browser.close()}
