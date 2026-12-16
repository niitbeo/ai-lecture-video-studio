import fs from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright-core';
const root=path.resolve(import.meta.dirname,'../..'),out=path.join(root,'docs/full-audit-2026-12-11/presentation-diversity-2026-12-12');const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--autoplay-policy=no-user-gesture-required']});
const selected=(process.env.AUDIT_LESSONS||'1,2,3,4').split(',').map(Number);const rows:any[]=JSON.parse(await fs.readFile(path.join(out,'playback-results.json'),'utf8').catch(()=>'[]')).filter((r:any)=>!selected.includes(r.lesson));
try{
 const tasks=selected.map(async lesson=>{
  const dir=path.join(out,`lesson-${lesson}`),project=JSON.parse(await fs.readFile(path.join(dir,'project.json'),'utf8')),total=project.beats.reduce((n:number,b:any)=>n+b.durationMs,0);
  const context=await browser.newContext({offline:true,viewport:{width:1280,height:900}}),page=await context.newPage();const row:any={lesson,errors:[],failedRequests:[],states:[],durationMs:total,scope:'Offline audio-clock playback and sampled frames; full auditory review not claimed'};page.on('pageerror',e=>row.errors.push(e.message));page.on('requestfailed',r=>row.failedRequests.push(r.url()));
  try{
   await page.goto('file://'+path.join(dir,'preview.html'));await page.waitForFunction(()=>Boolean((window as any).__LMS_PLAYER__));
   await page.evaluate(()=>{const p=(window as any).__LMS_PLAYER__;p.seekGlobal(0,false);p.setPlaying(true);});
   const start=Date.now();const seen=new Set<number>();
   while(Date.now()-start<total+15000){const state=await page.evaluate(()=>(window as any).__LMS_PLAYER__.getState());row.states.push(state);if(!seen.has(state.activeBeatIdx)){seen.add(state.activeBeatIdx);}if(row.states.length>3&&!state.playing)break;await page.waitForTimeout(400);}
   row.seenBeats=[...seen];row.finished=row.states.at(-1);
   await page.evaluate(()=>{const p=(window as any).__LMS_PLAYER__;p.seekGlobal(3000,false);p.setPlaying(false);});const p1=await page.evaluate(()=>(window as any).__LMS_PLAYER__.getState());await page.waitForTimeout(300);const p2=await page.evaluate(()=>(window as any).__LMS_PLAYER__.getState());row.pauseStable=Math.abs(p1.globalMs-p2.globalMs)<20;
   let cursor=0;for(const [idx,b]of project.beats.entries()){
    await page.evaluate(ms=>(window as any).__LMS_PLAYER__.seekGlobal(ms,false),cursor+b.durationMs*.75);await page.waitForTimeout(120);await page.screenshot({path:path.join(dir,`offline-scene-${idx+1}.png`)});cursor+=b.durationMs;
   }
   await page.evaluate(()=>(window as any).__LMS_PLAYER__.setAspectRatio('9:16'));await page.waitForTimeout(150);await page.screenshot({path:path.join(dir,'offline-portrait.png')});
   row.passed=row.errors.length===0&&row.failedRequests.length===0&&row.seenBeats.length===project.beats.length&&Math.abs(row.finished.globalMs-total)<50&&!row.finished.playing&&row.pauseStable;
  }catch(e){row.error=String(e);row.passed=false;}finally{await fs.writeFile(path.join(dir,'playback.json'),JSON.stringify(row,null,2));rows.push({lesson,passed:row.passed,seen:row.seenBeats,durationMs:total,errors:row.errors,error:row.error});await context.close();console.log(JSON.stringify(rows.at(-1)));}
 });await Promise.all(tasks);await fs.writeFile(path.join(out,'playback-results.json'),JSON.stringify(rows,null,2));
}finally{await browser.close();}
