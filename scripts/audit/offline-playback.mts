import assert from 'node:assert/strict';import fs from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright-core';
const out=path.resolve('docs/full-audit-2026-12-11/exports');const project=JSON.parse(await fs.readFile(path.join(out,'project.json'),'utf8'));
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--autoplay-policy=no-user-gesture-required']});
const result:any={network:'offline',errors:[],requests:[],frames:[],operations:[]};
try{
 const context=await browser.newContext({offline:true,viewport:{width:1280,height:900}});const page=await context.newPage();page.on('pageerror',e=>result.errors.push(e.message));page.on('requestfailed',r=>result.requests.push(r.url()));
 await page.goto('file://'+path.join(out,process.env.AUDIT_HTML_FILE||'route-lecture.html'));await page.waitForFunction(()=>Boolean((window as any).__LMS_PLAYER__));
 let cursor=0;
 for(let i=0;i<project.beats.length;i++){
  await page.evaluate(ms=>(window as any).__LMS_PLAYER__.seekGlobal(ms,false),cursor+Math.min(800,project.beats[i].durationMs/2));await page.waitForTimeout(180);
  await page.screenshot({path:path.join(out,'offline-scene-'+i+'.png')});
  result.frames.push({i,state:await page.evaluate(()=>(window as any).__LMS_PLAYER__.getState()),texts:await Promise.all(page.frames().slice(1).map(f=>f.locator('body').innerText().catch(()=>'')))});cursor+=project.beats[i].durationMs;
 }
 const interactive=page.frames().find(f=>f!==page.mainFrame()&&f.url().startsWith('about:srcdoc'));
 for(const frame of page.frames())if(await frame.locator('#parameter').count()){
  await frame.locator('#parameter').fill('7');await frame.locator('#parameter').dispatchEvent('input');const changed=await frame.locator('#answer').innerText();const local=await frame.locator('#reset').evaluate(el=>{const r=el.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,w:innerWidth,h:innerHeight,hit:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.id}});
  const outer=await (await frame.frameElement()).evaluate(el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}});
  const click={x:outer.x+local.x*outer.w/local.w,y:outer.y+local.y*outer.h/local.h};
  const hit=await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.tagName,click);
  if(local.hit!=='reset'||hit!=='IFRAME')throw new Error('Reset obscured: '+local.hit+' / '+hit);
  await page.mouse.click(click.x,click.y);const reset=await frame.locator('#answer').innerText();result.operations.push({interaction:changed==='y = 14'&&reset==='y = 4',changed,reset});
 }
 await page.evaluate(()=>{(window as any).__LMS_PLAYER__.setAspectRatio('9:16');(window as any).__LMS_PLAYER__.setSubtitleMode('off');});await page.waitForTimeout(150);await page.screenshot({path:path.join(out,'offline-portrait.png')});
 await page.evaluate(()=>{const p=(window as any).__LMS_PLAYER__;p.setAspectRatio('16:9');p.setSubtitleMode('vi');p.seekGlobal(0,false);p.setPlaying(true);});
 const states=[];const started=Date.now();while(Date.now()-started<23000){states.push(await page.evaluate(()=>(window as any).__LMS_PLAYER__.getState()));await page.waitForTimeout(300);if(states.length>5&&!states.at(-1).playing)break;}
 result.playback={states,seenBeats:[...new Set(states.map(s=>s.activeBeatIdx))],finished:states.at(-1)};
 await page.evaluate(()=>{const p=(window as any).__LMS_PLAYER__;p.seekGlobal(1000,false);p.setPlaying(false);});const paused=await page.evaluate(()=>(window as any).__LMS_PLAYER__.getState());await page.waitForTimeout(400);const still=await page.evaluate(()=>(window as any).__LMS_PLAYER__.getState());result.operations.push({pauseStable:Math.abs(still.globalMs-paused.globalMs)<20});
 await fs.writeFile(path.join(out,'offline-playback.json'),JSON.stringify(result,null,2));assert.deepEqual(result.errors,[]);assert.deepEqual(result.requests,[]);assert.equal(result.playback.seenBeats.length,project.beats.length);assert.equal(result.playback.finished.globalMs,cursor);assert.equal(result.playback.finished.playing,false);assert(result.operations.some((o:any)=>o.interaction===true));assert(result.operations.some((o:any)=>o.pauseStable===true));console.log(JSON.stringify({errors:result.errors,failedRequests:result.requests.length,seenBeats:result.playback.seenBeats,operations:result.operations}));
}finally{await browser.close();}
