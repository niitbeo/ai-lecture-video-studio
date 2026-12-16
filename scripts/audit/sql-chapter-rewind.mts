import fs from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright-core';import {applyThemeToH5Html} from '../../src/core/video-dsl.ts';
const root=path.resolve(import.meta.dirname,'../..'),out=path.join(root,'docs/full-audit-2026-12-11/sql-chapter-2026-12-12');
const p=JSON.parse(await fs.readFile(path.join(out,'lesson-3-project.json'),'utf8')),b=p.beats[5];const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});const page=await browser.newPage({viewport:{width:540,height:960}});
await page.route('**/*',async r=>{const u=new URL(r.request().url());if(u.hostname==='localhost'&&u.pathname.startsWith('/vendor/')){try{await r.fulfill({body:await fs.readFile(path.resolve(root,'public','.'+u.pathname)),contentType:'application/javascript'});return}catch{}}await r.abort()});
await page.setContent(applyThemeToH5Html(b.h5Html,p.themeId,{artStyleId:p.artStyleId,brandPaletteId:p.brandPaletteId,aspectRatio:'9:16',gsapUrl:'http://localhost:3100/vendor/gsap.min.js',mathVendorBaseUrl:'http://localhost:3100/vendor'}));await page.waitForTimeout(200);const states=[];
for(const [i,t]of [0,.35,.7,1,.35,.35].entries()){
 await page.evaluate(t=>{(window as any).__seek(t);(window as any).__studioRefit?.()},t);await page.waitForTimeout(100);await page.screenshot({path:path.join(out,`join-rewind-${i}.png`)});
 states.push({i,t,boxes:await page.locator('#ctrl-panel,#viz-panel,#title').evaluateAll(es=>es.map(e=>({id:e.id,rect:e.getBoundingClientRect().toJSON(),font:getComputedStyle(e).fontSize})))});
}
await fs.writeFile(path.join(out,'join-rewind-results.json'),JSON.stringify(states,null,2));console.log(JSON.stringify(states));await browser.close();
