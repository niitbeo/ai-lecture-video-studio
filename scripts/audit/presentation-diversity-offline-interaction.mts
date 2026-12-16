import fs from 'node:fs/promises';import path from 'node:path';import {chromium,type Page,type Frame}from'playwright-core';
const out=path.resolve(import.meta.dirname,'../../docs/full-audit-2026-12-11/presentation-diversity-2026-12-12');
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
const selected=(process.env.AUDIT_LESSONS||'2').split(',').map(Number),rows:any[]=[];
let activeTitle="";
async function click(page:Page,frame:Frame,selector:string){
 const local=await frame.locator(selector).evaluate(el=>{const r=el.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2,w:innerWidth,h:innerHeight,hit:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')?.id}});
 const outer=await page.getByTitle(activeTitle,{exact:true}).evaluate(el=>{const r=el.getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height}});
 const point={x:outer.x+local.x*outer.w/local.w,y:outer.y+local.y*outer.h/local.h};
 const top=await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.tagName,point);
 if(top!=='IFRAME')throw new Error('Pointer blocked by '+top+' for '+selector);
 await page.mouse.click(point.x,point.y);await page.waitForTimeout(80);
}
try{for(const lesson of selected){for(const aspect of ['16:9','9:16']){
 const ctx=await browser.newContext({offline:true,viewport:{width:1280,height:1100}}),page=await ctx.newPage();
 const row:any={lesson,aspect,errors:[],requests:[],checks:[]};page.on('pageerror',e=>row.errors.push(e.message));page.on('requestfailed',r=>row.requests.push(r.url()));
 try{
  const p=JSON.parse(await fs.readFile(path.join(out,`lesson-${lesson}/project.json`),'utf8'));
  const idx=lesson===4?4:5;activeTitle=p.beats[idx].title;const start=p.beats.slice(0,idx).reduce((s:number,b:any)=>s+b.durationMs,0);
  await page.goto('file://'+path.join(out,`lesson-${lesson}/preview.html`));await page.waitForFunction(()=>Boolean((window as any).__LMS_PLAYER__));
  await page.evaluate(({ms,aspect})=>{const p=(window as any).__LMS_PLAYER__;p.setAspectRatio(aspect);p.seekGlobal(ms,false)}, {ms:start+p.beats[idx].durationMs*.85,aspect});await page.waitForTimeout(1600);
  const iframeEl=await page.getByTitle(activeTitle,{exact:true}).elementHandle();const frame=await iframeEl?.contentFrame();if(!frame)throw new Error('No active scene frame');
  row.frameTitle=await frame.title();row.controls=await frame.locator('button').evaluateAll(es=>es.map(e=>({id:e.id,text:e.textContent})));

  if(lesson===2){
   await click(page,frame,'#btn-next');await click(page,frame,'#btn-next');
   row.checks.push({name:'step2 via actual pointer',passed:(await frame.locator('#out-ports').innerText()).includes('p1')&&await frame.locator('#out-mac .fsm-mac-row').count()===2});
   await page.evaluate(ms=>(window as any).__LMS_PLAYER__.seekGlobal(ms,false),start+p.beats[idx].durationMs*.4);await page.waitForTimeout(500);
   row.checks.push({name:'parent timeline seek preserves step2',passed:(await frame.locator('#out-ports').innerText()).includes('p1')&&await frame.locator('#out-mac .fsm-mac-row').count()===2});
   await click(page,frame,'#btn-reset');row.checks.push({name:'reset via actual pointer',passed:await frame.locator('#out-mac .fsm-mac-row').count()===0});
   }else if(lesson===3){
   row.checks.push({name:'answer hidden initially',passed:(await frame.locator('#quiz-answer').innerText())===''});
   for(const choice of ['LAN1','LAN2','WAN']){
    await click(page,frame,'[data-learning-choice="'+choice+'"]');row.checks.push({name:'clear feedback on '+choice,passed:(await frame.locator('#quiz-answer').innerText())===''});
    await click(page,frame,'#btn-check');row.checks.push({name:'evaluate '+choice,passed:(await frame.locator('#quiz-state').getAttribute('data-learning-state'))===(choice==='LAN2'?'correct':'incorrect')});
   }
   await page.evaluate(ms=>(window as any).__LMS_PLAYER__.seekGlobal(ms,false),start+p.beats[idx].durationMs*.5);await page.waitForTimeout(300);
   row.checks.push({name:'parent seek preserves feedback',passed:(await frame.locator('#quiz-answer').innerText()).includes('LAN2')});
   await click(page,frame,'#btn-reset');row.checks.push({name:'reset answer and choice',passed:(await frame.locator('#quiz-answer').innerText())===''&&await frame.locator('[aria-pressed="true"]').count()===0});
  }else if(lesson===4){
   for(const [i,expected]of [[1101,100],[1101,100],[1201,200]].entries()){
    await click(page,frame,'#btn-next');row.checks.push({name:'TCP step '+(i+1),passed:Number(await frame.locator('#val-expected').innerText())===expected[0]&&parseInt(await frame.locator('#val-bytes').innerText())===expected[1]});
   }
   await page.evaluate(ms=>(window as any).__LMS_PLAYER__.seekGlobal(ms,false),start+p.beats[idx].durationMs*.5);await page.waitForTimeout(300);
   row.checks.push({name:'seek preserves final TCP state',passed:(await frame.locator('#val-expected').innerText())==='1201'&&await frame.locator('#btn-next').isDisabled()});
   await click(page,frame,'#btn-reset');row.checks.push({name:'reset TCP',passed:(await frame.locator('#val-expected').innerText())==='1001'&&parseInt(await frame.locator('#val-bytes').innerText())===0});
  }
  await page.screenshot({path:path.join(out,`offline-interaction-${lesson}-${aspect.replace(':','x')}.png`)});
  row.passed=row.checks.length>0&&row.checks.every((c:any)=>c.passed)&&!row.errors.length&&!row.requests.length;
 }catch(e){row.error=String(e);row.passed=false}finally{rows.push(row);await ctx.close();console.log(JSON.stringify(row))}
}}}finally{await browser.close()}
await fs.writeFile(path.join(out,'offline-interaction-results.json'),JSON.stringify(rows,null,2));
