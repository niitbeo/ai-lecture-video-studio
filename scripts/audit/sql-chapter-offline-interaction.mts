import fs from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright-core';
const out=path.resolve(import.meta.dirname,'../../docs/full-audit-2026-12-11/sql-chapter-2026-12-12');
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});const results=[];
try{for(const lesson of [2,3,4])for(const aspect of ['16:9','9:16']){
 const context=await browser.newContext({offline:true,viewport:{width:1280,height:1000}});const page=await context.newPage();const row:any={lesson,aspect,errors:[],failedRequests:[]};page.on('pageerror',e=>row.errors.push(e.message));page.on('requestfailed',r=>row.failedRequests.push(r.url()));
 try{
  const p=JSON.parse(await fs.readFile(path.join(out,`lesson-${lesson}/project.json`),'utf8'));const start=p.beats.slice(0,5).reduce((n:number,b:any)=>n+b.durationMs,0),duration=p.beats[5].durationMs;
  await page.goto('file://'+path.join(out,`lesson-${lesson}/preview.html`));await page.waitForFunction(()=>Boolean((window as any).__LMS_PLAYER__));
  await page.evaluate(({aspect,ms})=>{const p=(window as any).__LMS_PLAYER__;p.setAspectRatio(aspect);p.seekGlobal(ms,false);p.setPlaying(false)},{aspect,ms:start+.9*duration});await page.waitForTimeout(300);
  const selector=lesson===2?'#n-slider':lesson===3?'#btn-left':'#btn-reset';let f;
  for(const frame of page.frames())if(await frame.locator(selector).count()){f=frame;break;}if(!f)throw new Error('Interactive frame missing');
  const click=async(sel:string)=>{
   const el=f!.locator(sel);if(!await el.isEnabled())throw new Error('Disabled control '+sel);
   const inner=await el.evaluate(e=>e.getBoundingClientRect().toJSON());const frameElement=await f!.frameElement();
   const outer=await frameElement.evaluate(e=>({rect:e.getBoundingClientRect().toJSON(),width:(e as HTMLElement).clientWidth,height:(e as HTMLElement).clientHeight}));
   const x=outer.rect.x+(inner.x+inner.width/2)*outer.rect.width/outer.width,y=outer.rect.y+(inner.y+inner.height/2)*outer.rect.height/outer.height;
   row.pointerClicks??=[];row.pointerClicks.push({selector:sel,x,y});await page.mouse.click(x,y);
  };
  if(lesson===2){const slider=f.locator('#n-slider');await slider.focus();await slider.press('End');row.beforeSeek=await slider.inputValue();row.emptyAt10=await f.locator('#res-wrap tbody tr').count()===0;
   await page.evaluate(ms=>(window as any).__LMS_PLAYER__.seekGlobal(ms,false),start+.35*duration);await page.waitForTimeout(100);row.afterSeek=await slider.inputValue();row.parameterPreserved=row.beforeSeek===row.afterSeek;
   await click('#btn-reset');row.resetValue=await slider.inputValue();
  }else if(lesson===3){await click('#btn-left');await click('#pred-4');await click('#btn-check');row.rows=await f.locator('#result-body tr').count();row.feedback=await f.locator('#feedback').innerText();await click('#btn-inner');row.feedbackAfterSwitch=await f.locator('#feedback').innerText();
  }else{await click('#btn-reset');await click('#btn-start');row.working=[await f.locator('#work-val').innerText(),await f.locator('#commit-val').innerText()];await page.evaluate(ms=>(window as any).__LMS_PLAYER__.seekGlobal(ms,false),start+.15*duration);await page.waitForTimeout(100);row.afterSeek=[await f.locator('#work-val').innerText(),await f.locator('#commit-val').innerText()];await page.evaluate(ms=>(window as any).__LMS_PLAYER__.seekGlobal(ms,false),start+.9*duration);await page.waitForTimeout(100);await click('#btn-rollback');row.rollback=await f.locator('#work-val').innerText();await click('#btn-start');await click('#btn-commit');row.commit=await f.locator('#commit-val').innerText();row.rollbackDisabled=await f.locator('#btn-rollback').isDisabled();}
  await page.evaluate(ms=>(window as any).__LMS_PLAYER__.seekGlobal(ms,false),start+.9*duration);await page.waitForTimeout(150);
  await page.screenshot({path:path.join(out,`lesson-${lesson}/offline-interaction-${aspect.replace(':','x')}.png`)});row.executed=true;
 }catch(e){row.error=String(e);row.executed=false;}finally{results.push(row);await context.close();console.log(JSON.stringify(row));}
}}finally{await browser.close();}
await fs.writeFile(path.join(out,'offline-interaction-results.json'),JSON.stringify(results,null,2));
