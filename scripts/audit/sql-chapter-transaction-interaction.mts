import fs from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright-core';import {applyThemeToH5Html} from '../../src/core/video-dsl.ts';
const root=path.resolve(import.meta.dirname,'../..'),out=path.join(root,'docs/full-audit-2026-12-11/sql-chapter-2026-12-12');
const p=JSON.parse(await fs.readFile(path.join(out,'lesson-4-project.json'),'utf8'));const b=p.beats[5];
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});const results=[];
try{for(const aspect of ['16:9','9:16'] as const){
 const page=await browser.newPage({viewport:aspect==='16:9'?{width:960,height:540}:{width:540,height:960}});
 await page.route('**/*',async r=>{const u=new URL(r.request().url());if(u.hostname==='localhost'&&u.pathname.startsWith('/vendor/')){const file=path.resolve(root,'public','.'+u.pathname);if(file.startsWith(path.join(root,'public/vendor/')))try{await r.fulfill({body:await fs.readFile(file),contentType:file.endsWith('.js')?'application/javascript':'text/css'});return}catch{}}await r.abort()});
 await page.setContent(applyThemeToH5Html(b.h5Html,p.themeId,{artStyleId:p.artStyleId,brandPaletteId:p.brandPaletteId,aspectRatio:aspect,gsapUrl:'http://localhost:3100/vendor/gsap.min.js',mathVendorBaseUrl:'http://localhost:3100/vendor'}));await page.waitForTimeout(200);await page.evaluate(()=>(window as any).__seek(1));
 const state=async()=>({work:await page.locator('#work-val').innerText(),committed:await page.locator('#commit-val').innerText(),status:await page.locator('#sim-status').innerText(),rollbackDisabled:await page.locator('#btn-rollback').isDisabled(),startDisabled:await page.locator('#btn-start').isDisabled()});
 const samples=[];const expect=async(action:string,work:string,committed:string)=>{const actual=await state();samples.push({action,actual,expected:{work,committed},passed:actual.work===work&&actual.committed===committed});};
 const atEndBeforeUserAction=await state();
 for(let cycle=1;cycle<=3;cycle++){
 await page.locator('#btn-reset').click();await expect(`reset-${cycle}`,'5 / 0','5 / 0');
 await page.locator('#btn-start').click();await expect(`begin-${cycle}`,'4 / 1','5 / 0');
 for(const t of [0,.35,.7,1]){await page.evaluate(t=>(window as any).__seek(t),t);await expect(`seek-working-${cycle}-${t}`,'4 / 1','5 / 0');}
 await page.locator('#btn-rollback').click();await expect(`rollback-${cycle}`,'5 / 0','5 / 0');
 await page.locator('#btn-start').click();await page.locator('#btn-commit').click();await expect(`commit-${cycle}`,'4 / 1','4 / 1');
 if(!(await state()).rollbackDisabled)throw new Error('Rollback enabled after commit');
 for(const t of [0,.35,.7,1]){await page.evaluate(t=>(window as any).__seek(t),t);await expect(`seek-committed-${cycle}-${t}`,'4 / 1','4 / 1');}
 }
 results.push({lesson:4,aspect,atEndBeforeUserAction,samples,allPassed:samples.every(s=>s.passed),rollbackAfterCommitDisabled:true,classification:'Finite state teaching model with fixed 5/0 and 4/1 data; not a SQL engine or concurrency simulator'});await page.close();
}}finally{await browser.close();}
await fs.writeFile(path.join(out,'interaction-transaction-results.json'),JSON.stringify(results,null,2));console.log(JSON.stringify(results.map(r=>({aspect:r.aspect,checks:r.samples.length,passed:r.allPassed}))));
