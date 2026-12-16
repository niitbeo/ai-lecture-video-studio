import fs from 'node:fs/promises';import path from 'node:path';import {chromium}from'playwright-core';
import {applyThemeToH5Html}from'../../src/core/video-dsl.ts';
const root=path.resolve(import.meta.dirname,'../..'),out=path.join(root,'docs/full-audit-2026-12-11/network-chapter-2026-12-12');
const project=JSON.parse(await fs.readFile(path.join(out,'lesson-3-project.json'),'utf8'));
const oracle=JSON.parse(await fs.readFile(path.join(out,'oracle.json'),'utf8')).switch;
const beat=project.beats.find((b:any)=>b.h5Html?.includes('id="quiz-answer"'));
if(!beat)throw new Error('Switch fixture selectors changed: inspect the new output before testing');
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});const rows=[];
try{for(const aspect of ['16:9','9:16']as const){
 const page=await browser.newPage({viewport:aspect==='16:9'?{width:960,height:540}:{width:540,height:960}});const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async r=>{const u=new URL(r.request().url());if(u.pathname.startsWith('/vendor/')){try{await r.fulfill({body:await fs.readFile(path.join(root,'public',u.pathname)),contentType:u.pathname.endsWith('.js')?'application/javascript':'text/css'});return}catch{}}await r.abort()});
 await page.setContent(applyThemeToH5Html(beat.h5Html,project.themeId,{aspectRatio:aspect,artStyleId:project.artStyleId,brandPaletteId:project.brandPaletteId,gsapUrl:'http://localhost:3100/vendor/gsap.min.js',mathVendorBaseUrl:'http://localhost:3100/vendor'}));await page.waitForTimeout(200);
 const seek=async(p:number)=>{await page.evaluate(p=>(window as any).__seek(p),p);await page.waitForTimeout(60)};await seek(.9);
 const snapshot=async()=>({state:await page.locator('#quiz-state').getAttribute('data-learning-state'),answer:await page.locator('#quiz-answer').innerText(),selected:await page.locator('[data-learning-choice][aria-pressed="true"]').allTextContents()});
 const samples=[];
 for(let cycle=0;cycle<2;cycle++){
  await page.locator('#btn-reset').click();let actual=await snapshot();samples.push({cycle,action:'reset',actual,passed:actual.state==='idle'&&actual.answer===''&&actual.selected.length===0});
  await page.locator('#btn-check').click();actual=await snapshot();samples.push({cycle,action:'check-without-choice',actual,passed:actual.state==='prompt'&&actual.answer===''});
  for(const choice of ['LAN1','LAN2','WAN']){
   await page.locator('[data-learning-choice="'+choice+'"]').click();actual=await snapshot();samples.push({cycle,action:'choose-'+choice,actual,passed:actual.answer===''&&actual.state==='selected'&&actual.selected[0]===choice});
   await page.locator('#btn-check').click();actual=await snapshot();samples.push({cycle,action:'check-'+choice,actual,passed:actual.state===(choice==='LAN2'?'correct':'incorrect')&&actual.answer.includes('LAN2')&&actual.answer.includes('/24')});
   for(const p of [.2,.6,.9]){await seek(p);if(JSON.stringify(await snapshot())!==JSON.stringify(actual))throw new Error('Seek changed quiz answer');}
   if(cycle===0)await page.screenshot({path:path.join(out,`quiz-${choice}-${aspect.replace(':','x')}.png`)});
  }
  await page.locator('#btn-reset').click();actual=await snapshot();samples.push({cycle,action:'reset-end',actual,passed:actual.state==='idle'&&actual.answer===''&&actual.selected.length===0});
 }
 rows.push({aspect,errors,samples,passed:errors.length===0&&samples.every(s=>s.passed),scope:'All choices, reveal/reset/seek behavior; LAN2 expected from independent longest-prefix oracle'});await page.close();
}}finally{await browser.close()}
await fs.writeFile(path.join(out,'quiz-interaction-results.json'),JSON.stringify(rows,null,2));console.log(JSON.stringify(rows.map(r=>({aspect:r.aspect,passed:r.passed,cases:r.samples.length}))));
