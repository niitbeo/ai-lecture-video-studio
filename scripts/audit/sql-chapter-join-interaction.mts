import fs from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright-core';import {applyThemeToH5Html} from '../../src/core/video-dsl.ts';
const root=path.resolve(import.meta.dirname,'../..'),out=path.join(root,'docs/full-audit-2026-12-11/sql-chapter-2026-12-12');
const p=JSON.parse(await fs.readFile(path.join(out,'lesson-3-project.json'),'utf8'));const b=p.beats[5];
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});const results=[];
try{for(const aspect of ['16:9','9:16'] as const){
 const page=await browser.newPage({viewport:aspect==='16:9'?{width:960,height:540}:{width:540,height:960}});
 await page.route('**/*',async r=>{const u=new URL(r.request().url());if(u.hostname==='localhost'&&u.pathname.startsWith('/vendor/')){const file=path.resolve(root,'public','.'+u.pathname);if(file.startsWith(path.join(root,'public/vendor/')))try{await r.fulfill({body:await fs.readFile(file),contentType:file.endsWith('.js')?'application/javascript':'text/css'});return}catch{}}await r.abort()});
 await page.setContent(applyThemeToH5Html(b.h5Html,p.themeId,{artStyleId:p.artStyleId,brandPaletteId:p.brandPaletteId,aspectRatio:aspect,gsapUrl:'http://localhost:3100/vendor/gsap.min.js',mathVendorBaseUrl:'http://localhost:3100/vendor'}));await page.waitForTimeout(200);await page.evaluate(()=>(window as any).__seek(1));
 const output=()=>page.locator('#result-body tr').evaluateAll(rows=>rows.map(r=>Array.from(r.querySelectorAll('td'),c=>c.textContent?.trim())));
 const answerVisibleBeforeCheck=await page.locator('#result-body').isVisible();const initialRows=await output();const samples=[];
 for(const mode of ['INNER','LEFT'])for(const guess of [3,4]){
  await page.locator(mode==='INNER'?'#btn-inner':'#btn-left').click();await page.locator('#pred-'+guess).click();await page.locator('#btn-check').click();
  const actual=await output(),expected=[['An','SQL','8'],['An','WEB','6'],['Bình','SQL','9'],...(mode==='LEFT'?[['Chi','NULL','NULL']]:[])];const feedback=await page.locator('#feedback').innerText();
  samples.push({mode,guess,actual,expected,feedback,rowsPassed:JSON.stringify(actual)===JSON.stringify(expected),feedbackPassed:feedback.startsWith(guess===expected.length?'Chính xác!':'Chưa đúng:')});
 }
 await page.locator('#btn-inner').click();const staleFeedback=await page.locator('#feedback').innerText();
 await page.locator('#btn-left').click();await page.locator('#pred-4').click();const seekSamples=[];for(const t of [0,.35,.6,1]){await page.evaluate(t=>(window as any).__seek(t),t);seekSamples.push({t,rows:await output(),selected:await page.locator('.active-join').innerText()});}
 results.push({lesson:3,aspect,answerVisibleBeforeCheck,initialRows,samples,staleFeedbackAfterSwitchToInner:staleFeedback,parameterPreserved:seekSamples.every(s=>s.rows.length===4&&s.selected.includes('LEFT')),seekSamples});await page.close();
}}finally{await browser.close();}
await fs.writeFile(path.join(out,'interaction-join-results.json'),JSON.stringify(results,null,2));console.log(JSON.stringify(results));
