import fs from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright-core';import {applyThemeToH5Html} from '../../src/core/video-dsl.ts';
const root=path.resolve(import.meta.dirname,'../..'),out=path.join(root,'docs/full-audit-2026-12-11/sql-chapter-2026-12-12');
const p=JSON.parse(await fs.readFile(path.join(out,'lesson-2-project.json'),'utf8'));const b=p.beats.find((b:any)=>b.h5Html?.includes('id="n-slider"'));if(!b)throw new Error('No threshold slider');
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});const results=[];
try{for(const aspect of ['16:9','9:16'] as const){
 const page=await browser.newPage({viewport:aspect==='16:9'?{width:960,height:540}:{width:540,height:960}});
 await page.route('**/*',async r=>{const u=new URL(r.request().url());if(u.hostname==='localhost'&&u.pathname.startsWith('/vendor/')){const file=path.resolve(root,'public','.'+u.pathname);if(file.startsWith(path.join(root,'public/vendor/')))try{await r.fulfill({body:await fs.readFile(file),contentType:file.endsWith('.js')?'application/javascript':'text/css'});return}catch{}}await r.abort()});
 await page.setContent(applyThemeToH5Html(b.h5Html,p.themeId,{artStyleId:p.artStyleId,brandPaletteId:p.brandPaletteId,aspectRatio:aspect,gsapUrl:'http://localhost:3100/vendor/gsap.min.js',mathVendorBaseUrl:'http://localhost:3100/vendor'}));await page.waitForTimeout(200);await page.evaluate(()=>(window as any).__seek(1));
 const slider=page.locator('#n-slider');const output=()=>page.locator('#res-wrap tbody tr').evaluateAll(rows=>rows.map(r=>Array.from(r.querySelectorAll('td'),c=>Number(c.textContent))));
 await slider.focus();await slider.press('Home');const samples=[];
 for(let n=0;n<=10;n++){if(n)await slider.press('ArrowRight');const actual=await output(),expected=[[2,9],[1,8]].filter(r=>r[1]>=n);samples.push({n,value:await slider.inputValue(),actual,expected,passed:JSON.stringify(actual)===JSON.stringify(expected)});}
 const chosenBeforeSeek=await slider.inputValue();const seekSamples=[];for(const progress of [0,.35,.6,1]){await page.evaluate(t=>(window as any).__seek(t),progress);seekSamples.push({progress,value:await slider.inputValue(),rows:await output()});}
 await page.locator('#btn-reset').click();const reset={value:await slider.inputValue(),rows:await output()};results.push({lesson:2,beatId:b.id,aspect,samples,chosenBeforeSeek,seekSamples,parameterPreserved:seekSamples.every(s=>s.value===chosenBeforeSeek),reset,resetPassed:reset.value==='8'&&JSON.stringify(reset.rows)==='[[2,9],[1,8]]'});await page.close();
}}finally{await browser.close();}
await fs.writeFile(path.join(out,'interaction-results.json'),JSON.stringify(results,null,2));console.log(JSON.stringify(results.map(r=>({aspect:r.aspect,correctThresholds:r.samples.filter(s=>s.passed).length,total:r.samples.length,parameterPreserved:r.parameterPreserved,resetPassed:r.resetPassed}))));
