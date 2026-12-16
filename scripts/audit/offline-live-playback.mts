import fs from 'node:fs/promises';import path from 'node:path';import assert from 'node:assert/strict';import {chromium} from 'playwright-core';
const out=path.resolve(process.env.AUDIT_EXPORT_DIR??'docs/full-audit-2026-12-11/live-2026-12-12/exports-text');
const project=JSON.parse(await fs.readFile(path.join(out,'project.json'),'utf8'));const total=project.beats.reduce((n:number,b:any)=>n+b.durationMs,0);
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--autoplay-policy=no-user-gesture-required']});
const result:any={network:'offline',errors:[],failedRequests:[],sceneText:[],states:[],contentReview:'Technical playback only; complete listening not verified.'};
try{
 const context=await browser.newContext({offline:true,viewport:{width:1280,height:900}});const page=await context.newPage();
 page.on('pageerror',e=>result.errors.push(e.message));page.on('requestfailed',r=>result.failedRequests.push(r.url()));
 await page.goto('file://'+path.join(out,'route-lecture.html'));await page.waitForFunction(()=>Boolean((window as any).__LMS_PLAYER__));
 let cursor=0;
 for(const [i,beat]of project.beats.entries()){
  await page.evaluate(ms=>(window as any).__LMS_PLAYER__.seekGlobal(ms,false),cursor+beat.durationMs*.76);await page.waitForTimeout(150);
  result.sceneText.push({i,text:await Promise.all(page.frames().slice(1).map(f=>f.locator('body').innerText().catch(()=>'')))});
  await page.screenshot({path:path.join(out,`offline-scene-${i}.png`)});cursor+=beat.durationMs;
 }
 await page.evaluate(()=>{const p=(window as any).__LMS_PLAYER__;p.setAspectRatio('9:16');p.setSubtitleMode('vi');});await page.waitForTimeout(150);await page.screenshot({path:path.join(out,'offline-portrait.png')});
 await page.evaluate(()=>{const p=(window as any).__LMS_PLAYER__;p.setAspectRatio('16:9');p.seekGlobal(0,false);p.setPlaying(true);});
 const start=Date.now();
 while(Date.now()-start<total+10000){result.states.push(await page.evaluate(()=>(window as any).__LMS_PLAYER__.getState()));await page.waitForTimeout(300);if(result.states.length>3&&!result.states.at(-1).playing)break;}
 result.seenBeats=[...new Set(result.states.map((s:any)=>s.activeBeatIdx))];result.finished=result.states.at(-1);
 await page.evaluate(()=>{const p=(window as any).__LMS_PLAYER__;p.seekGlobal(1000,false);p.setPlaying(false);});const p1=await page.evaluate(()=>(window as any).__LMS_PLAYER__.getState());await page.waitForTimeout(350);const p2=await page.evaluate(()=>(window as any).__LMS_PLAYER__.getState());result.pauseStable=Math.abs(p1.globalMs-p2.globalMs)<20;
 await fs.writeFile(path.join(out,'offline-playback.json'),JSON.stringify(result,null,2));
 assert.deepEqual(result.errors,[]);assert.deepEqual(result.failedRequests,[]);assert.equal(result.seenBeats.length,project.beats.length);assert.equal(result.finished.globalMs,total);assert.equal(result.finished.playing,false);assert(result.pauseStable);
 console.log(JSON.stringify({seen:result.seenBeats,durationMs:total,pauseStable:result.pauseStable,errors:result.errors,failedRequests:result.failedRequests}));
}finally{await browser.close();}
