import fs from 'node:fs/promises';import path from 'node:path';import {chromium}from'playwright-core';
import {applyThemeToH5Html}from'../../src/core/video-dsl.ts';
const root=path.resolve(import.meta.dirname,'../..'),out=path.join(root,'docs/full-audit-2026-12-11/network-chapter-2026-12-12');
const project=JSON.parse(await fs.readFile(path.join(out,'lesson-2-project.json'),'utf8'));
const oracle=JSON.parse(await fs.readFile(path.join(out,'oracle.json'),'utf8')).switch;
const beat=project.beats.find((b:any)=>b.h5Html?.includes('id="out-mac"'));
if(!beat)throw new Error('Switch fixture selectors changed: inspect the new output before testing');
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});const rows=[];
try{for(const aspect of ['16:9','9:16']as const){
 const page=await browser.newPage({viewport:aspect==='16:9'?{width:960,height:540}:{width:540,height:960}});const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async r=>{const u=new URL(r.request().url());if(u.pathname.startsWith('/vendor/')){try{await r.fulfill({body:await fs.readFile(path.join(root,'public',u.pathname)),contentType:u.pathname.endsWith('.js')?'application/javascript':'text/css'});return}catch{}}await r.abort()});
 await page.setContent(applyThemeToH5Html(beat.h5Html,project.themeId,{aspectRatio:aspect,artStyleId:project.artStyleId,brandPaletteId:project.brandPaletteId,gsapUrl:'http://localhost:3100/vendor/gsap.min.js',mathVendorBaseUrl:'http://localhost:3100/vendor'}));await page.waitForTimeout(200);
 const seek=async(p:number)=>{await page.evaluate(p=>(window as any).__seek(p),p);await page.waitForTimeout(60)};await seek(.9);
 const snapshot=async()=>{
  const segments=await page.locator('#active-paths line').evaluateAll(es=>es.map(e=>['x1','y1','x2','y2'].map(a=>Number(e.getAttribute(a)))));
  const node=(x:number,y:number)=>x<150?(y<100?'A':'B'):x>350?'R1':'S1';
  return {table:await page.locator('#out-mac .fsm-mac-row').evaluateAll(es=>Object.fromEntries(es.map(e=>[e.children[0].textContent,e.children[1].textContent?.replace('→','').trim()]))),outputs:[...new Set((await page.locator('#out-ports').innerText()).match(/\bp[123]\b/g)??[])],nextDisabled:await page.locator('#btn-next').isDisabled(),edges:segments.map(([x1,y1,x2,y2])=>node(x1,y1)+'>'+node(x2,y2))};
 };
 const samples=[];for(let cycle=0;cycle<2;cycle++){
  await page.locator('#btn-reset').click();
  for(let step=0;step<=3;step++){
   if(step)await page.locator('#btn-next').click();const actual=await snapshot(),expected=oracle[step];samples.push({cycle,step,actual,expected,passed:JSON.stringify(actual.table)===JSON.stringify(expected.table)&&JSON.stringify(actual.outputs)===JSON.stringify(expected.outputs)&&actual.nextDisabled===(step===3)&&JSON.stringify(actual.edges)===JSON.stringify([[],['A>S1','S1>B','S1>R1'],['B>S1','S1>A'],['A>S1','S1>B']][step])});
   for(const p of [.2,.6,.9]){await seek(p);if(JSON.stringify(await snapshot())!==JSON.stringify(actual))throw new Error('Seek overwrites switch state');}
   if(cycle===0)await page.screenshot({path:path.join(out,`switch-step-${step}-${aspect.replace(':','x')}.png`)});
  }
 }
 rows.push({aspect,errors,samples,passed:errors.length===0&&samples.every(s=>s.passed),scope:'Rendered table/output ports/controls and actual directed SVG edges, compared against the independent topology; moving packets also visually reviewed'});await page.close();
}}finally{await browser.close()}
await fs.writeFile(path.join(out,'switch-interaction-results.json'),JSON.stringify(rows,null,2));console.log(JSON.stringify(rows.map(r=>({aspect:r.aspect,passed:r.passed,cases:r.samples.length}))));
