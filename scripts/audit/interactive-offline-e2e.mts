import fs from 'node:fs/promises';import path from 'node:path';import assert from 'node:assert/strict';import {chromium} from 'playwright-core';
const out=path.resolve('docs/full-audit-2026-12-11/e2e-2026-12-12/interactive');
const p=JSON.parse(await fs.readFile(path.join(out,'project.json'),'utf8'));
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--autoplay-policy=no-user-gesture-required']});
const result:any={network:'offline',cases:[],errors:[],requests:[]};
const numberY=(s:string)=>Number(s.trim().replace(/−/g,'-').match(/(?:^|y\s*=\s*)(-?\d+(?:\.\d+)?)$/)?.[1]);
try{
 const context=await browser.newContext({offline:true,viewport:{width:1280,height:1000}});const page=await context.newPage();page.setDefaultTimeout(10000);
 page.on('pageerror',e=>result.errors.push(e.message));page.on('requestfailed',r=>result.requests.push(r.url()));
 await page.goto('file://'+path.join(out,'route-lecture.html'));await page.waitForFunction(()=>Boolean((window as any).__LMS_PLAYER__));
 for(const aspect of ['16:9','9:16']){
  await page.evaluate(a=>(window as any).__LMS_PLAYER__.setAspectRatio(a),aspect);let cursor=0;
  for(const [i,beat]of p.beats.entries()){
   const row:any={aspect,scene:i,samples:[]};result.cases.push(row);
   try{
    await page.evaluate(ms=>(window as any).__LMS_PLAYER__.seekGlobal(ms,false),cursor+beat.durationMs*.5);await page.waitForTimeout(200);
    const iframe=page.locator('iframe.scene-layer[title='+JSON.stringify(beat.title)+']');const frame=iframe.contentFrame();
    // Chromium/Playwright's locator click omits the ancestor scale for these sandboxed srcdoc frames.
    // Use actual screen geometry and native mouse events; never force a click or dispatch DOM events.
    const mouseClick=async(element:any,fraction=.5)=>{
     const outer=await iframe.evaluate(e=>({rect:e.getBoundingClientRect().toJSON(),w:e.clientWidth,h:e.clientHeight}));
     const inner=await element.evaluate((e:Element,f:number)=>{const r=e.getBoundingClientRect();const hit=document.elementFromPoint(r.x+r.width*f,r.y+r.height/2);return {rect:r.toJSON(),hit:e===hit||e.contains(hit)};},fraction);
     assert(inner.hit,'Another element blocks the control inside the iframe');
     const x=outer.rect.x+(inner.rect.x+inner.rect.width*fraction)*outer.rect.width/outer.w;
     const y=outer.rect.y+(inner.rect.y+inner.rect.height/2)*outer.rect.height/outer.h;
     assert.equal(await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.getAttribute('title'),{x,y}),beat.title,'Another outer layer blocks the scene');
     await page.mouse.click(x,y);return {x,y,scaleX:outer.rect.width/outer.w,scaleY:outer.rect.height/outer.h};
    };
    const slider=frame.locator('input[type=range]').first();const y=frame.locator('#y-val,#xy-readout');
    row.sliderMouse=await mouseClick(slider,.9);assert.equal(await slider.inputValue(),'3');assert(await slider.evaluate(e=>document.activeElement===e));await slider.press('Home');
    for(let x=-2;x<=3;x++){
     if(x>-2)await slider.press('ArrowRight');const sample={x:Number(await slider.inputValue()),y:numberY(await y.innerText()),expected:2*x+1};row.samples.push(sample);assert.equal(sample.x,x);assert.equal(sample.y,sample.expected);
    }
    await page.evaluate(ms=>(window as any).__LMS_PLAYER__.seekGlobal(ms,false),cursor+beat.durationMs*.6);await page.waitForTimeout(100);
    assert.equal(await slider.inputValue(),'3');assert.equal(numberY(await y.innerText()),7);
    await page.evaluate(()=>(window as any).__LMS_PLAYER__.setPlaying(true));await page.waitForTimeout(500);await page.evaluate(()=>(window as any).__LMS_PLAYER__.setPlaying(false));
    assert.equal(await slider.inputValue(),'3');assert.equal(numberY(await y.innerText()),7);row.parameterPreservedThroughSeekAndPlay=true;
    row.resetMouse=await mouseClick(frame.getByRole('button',{name:'Đặt lại',exact:true}));assert.equal(await slider.inputValue(),'0');assert.equal(numberY(await y.innerText()),1);row.reset=true;
    await page.screenshot({path:path.join(out,`offline-interaction-${i}-${aspect.replace(':','x')}.png`)});row.status='passed';
   }catch(e){row.status='failed';row.error=String(e);await page.screenshot({path:path.join(out,`offline-interaction-failure-${i}-${aspect.replace(':','x')}.png`)});}
   cursor+=beat.durationMs;
  }
 }
 assert(result.cases.every((r:any)=>r.status==='passed'));assert.deepEqual(result.errors,[]);assert.deepEqual(result.requests,[]);result.status='passed';
}catch(e){result.status='failed';result.error=String(e);process.exitCode=1;}
finally{await fs.writeFile(path.join(out,'offline-interaction.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));await browser.close();}
