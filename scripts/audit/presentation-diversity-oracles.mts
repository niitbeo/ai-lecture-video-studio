import fs from 'node:fs/promises';import path from 'node:path';
import assert from 'node:assert/strict';import {chromium} from 'playwright-core';
import {applyThemeToH5Html} from '../../src/core/video-dsl.ts';
const root=path.resolve(import.meta.dirname,'../..'),out=path.join(root,'docs/full-audit-2026-12-11/presentation-diversity-2026-12-12');
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
const checks:any[]=[];
try{
 for(const aspect of ['16:9','9:16'] as const){for(const id of ['finance','architecture','physics']){
  const page=await browser.newPage({viewport:aspect==='16:9'?{width:960,height:540}:{width:540,height:960}});
  await page.route('**/*',async r=>{const u=new URL(r.request().url());if(u.hostname==='localhost'&&u.pathname.startsWith('/vendor/')){const file=path.resolve(root,'public','.'+u.pathname);if(file.startsWith(path.join(root,'public/vendor/')))try{await r.fulfill({body:await fs.readFile(file),contentType:file.endsWith('.js')?'application/javascript':'text/css'});return}catch{}}await r.abort()});
  const p=JSON.parse(await fs.readFile(path.join(out,'subjects',id+'-project.json'),'utf8'));
  await page.setContent(applyThemeToH5Html(p.beats[0].h5Html,p.themeId,{...p,aspectRatio:aspect,gsapUrl:'http://localhost/vendor/gsap.min.js',mathVendorBaseUrl:'http://localhost/vendor'}));await page.waitForTimeout(250);
  const seek=async(t:number)=>{await page.evaluate(t=>(window as any).__seek(t),t);await page.waitForTimeout(70)};
  if(id==='finance'){
   const samples=[];
   for(const t of [0,.3,.5,.7,1,0,1]){
    await seek(t);const a=Number(await page.locator('#bal-a').textContent()),b=Number(await page.locator('#bal-b').textContent());
    assert.equal(a+b,100);assert.ok(a>=70&&a<=100&&b>=0&&b<=30);
    if(t===0)assert.deepEqual([a,b],[100,0]);if(t===1)assert.deepEqual([a,b],[70,30]);samples.push({t,a,b});
   }checks.push({id,aspect,passed:true,checks:'Independent sum=100, initial/final arithmetic, rewind/replay',samples});
  }else if(id==='architecture'){
   await seek(1);const boxes=await page.locator('#layer-a > rect,#layer-b > rect,#layer-c > rect').evaluateAll(es=>es.map(e=>{const r=e.getBoundingClientRect();return {height:r.height,y:r.y}}));
   assert.equal(boxes.length,3);assert.ok(Math.abs(boxes[1].height/boxes[0].height-2)<.01);assert.ok(Math.abs(boxes[2].height/boxes[0].height-3)<.01);assert.ok(boxes[0].y<boxes[1].y&&boxes[1].y<boxes[2].y);
   const text=await page.locator('body').innerText();assert.match(text,/60\s*mm/);
   checks.push({id,aspect,passed:true,checks:'Measured 1:2:3 thickness, A/B/C order and independent total 60 mm',boxes});
  }else{
   await seek(1);const text=await page.locator('body').innerText();for(const v of [/R\s*=\s*3\s*Ω/,/6\s*V/,/12\s*V/,/2\s*A/,/4\s*A/])assert.match(text,v);
   checks.push({id,aspect,passed:true,checks:'Displayed labels agree with 6/3=2 and 12/3=4; explanatory animation, not solver certification'});
  }
  await page.close();
 }}
 await fs.writeFile(path.join(out,'subject-oracle-results.json'),JSON.stringify(checks,null,2));
 const page=await browser.newPage({viewport:{width:1440,height:1000}});await page.goto('http://127.0.0.1:3189/');
 await page.screenshot({path:path.join(out,'gallery-desktop.png'),fullPage:true});
 const hrefs=await page.locator('a').evaluateAll(es=>[...new Set(es.map(e=>(e as HTMLAnchorElement).href))]);
 const broken=[];for(const href of hrefs){if(href.endsWith('REPORT.md'))continue;const response=await page.request.get(href);if(!response.ok())broken.push({href,status:response.status()})}
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:path.join(out,'gallery-mobile.png'),fullPage:true});
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);
 await fs.writeFile(path.join(out,'gallery-check.json'),JSON.stringify({links:hrefs.length,broken,mobileOverflow:overflow},null,2));
 assert.equal(overflow,false);assert.equal(broken.length,0);
 console.log(JSON.stringify({subjectChecks:checks.length,allPassed:true,galleryLinks:hrefs.length}));
}finally{await browser.close()}
