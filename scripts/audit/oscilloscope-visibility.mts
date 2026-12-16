import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const output=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/oscilloscope');
const phase=process.argv[2];assert(['before','after'].includes(phase));
const browser=await chromium.launch({channel:'chrome'});
try{
 const records=[];
 for(const prefix of ['wide','lesson']){
  const page=await browser.newPage({offline:true,viewport:prefix==='wide'?{width:960,height:540}:{width:390,height:780}});
  await page.goto('file://'+path.join(output,prefix+'.html'));const f=page.frameLocator('iframe.scene-layer');
  await f.locator('svg[data-scope-scale]').waitFor();
  await page.locator('.big-play-btn').click();
  const duration=JSON.parse(await fs.readFile(path.join(output,'subtitles.json'),'utf8')).find((row:{prefix:string})=>row.prefix===prefix).durationMs;
  for(const sec of [0,1,2,3,4,8]){
    await page.evaluate(ms=>(window as any).__LMS_PLAYER__.seekGlobal(ms,true),Math.min(duration-1,sec*1000));
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    const opacity=await f.locator('svg[data-scope-scale]').evaluate(el=>{
      let value=1;for(let p:Element|null=el;p;p=p.parentElement)value*=Number(getComputedStyle(p).opacity);
      return value;
    });
    records.push({prefix,seconds:sec,opacity});
  }
  await page.close();
 }
 await fs.writeFile(path.join(output,'visibility-'+phase+'.json'),JSON.stringify(records,null,2));
 if(phase==='after')assert(records.every(r=>r.opacity>=.9));
}finally{await browser.close();}
