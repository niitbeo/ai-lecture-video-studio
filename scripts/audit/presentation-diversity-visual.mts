import fs from 'node:fs/promises';import path from 'node:path';import sharp from 'sharp';import {chromium} from 'playwright-core';
import {applyThemeToH5Html} from '../../src/core/video-dsl.ts';
import {extractUsedSimEngines,extractStageShellFromHtml} from '../../src/core/episode-visual-variety.ts';
import {auditEpisodeCompositions} from '../../src/core/visual-composition.ts';
import {verifyH5InBrowser,closeBrowserH5Verifier} from '../../src/server/browser-h5-verifier.ts';
const root=path.resolve(import.meta.dirname,'../..'),out=path.join(root,'docs/full-audit-2026-12-11/presentation-diversity-2026-12-12');
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});const selected=(process.env.AUDIT_LESSONS||'1,2,3,4').split(',').map(Number);const results:any[]=JSON.parse(await fs.readFile(path.join(out,'visual-results.json'),'utf8').catch(()=>'[]')).filter((r:any)=>!selected.includes(r.lesson));const allBeats:any[]=[];
const delta=async(a:Buffer,b:Buffer)=>{const x=await sharp(a).resize(240,135,{fit:'fill'}).removeAlpha().raw().toBuffer(),y=await sharp(b).resize(240,135,{fit:'fill'}).removeAlpha().raw().toBuffer();let different=0;for(let i=0;i<x.length;i+=3)if(Math.max(Math.abs(x[i]-y[i]),Math.abs(x[i+1]-y[i+1]),Math.abs(x[i+2]-y[i+2]))>15)different++;return Math.round(10000*different/(x.length/3))/100;};
try{
 for(const lesson of selected){
  const project=JSON.parse(await fs.readFile(path.join(out,`lesson-${lesson}-project.json`),'utf8'));const dir=path.join(out,`lesson-${lesson}`);const overview=[];
  for(const [idx,beat]of project.beats.entries()){
   if(process.env.AUDIT_SCENES&&!process.env.AUDIT_SCENES.split(',').map(Number).includes(idx+1))continue;
   if(!beat.h5Html){results.push({lesson,scene:idx+1,title:beat.title,status:beat.visualMode==='title-card'?'built-in-title-card':'missing-h5'});continue;}
   allBeats.push({...beat,id:`${lesson}:${beat.id}`});
   const row:any={lesson,scene:idx+1,title:beat.title,narration:beat.narration,template:beat.h5TemplateId,engines:extractUsedSimEngines(beat.h5Html),actualShell:extractStageShellFromHtml(beat.h5Html),plannedFamily:beat.simulationFamily,plannedShell:beat.stageShell,aspects:[],visualReview:'pending'};
   const verifier=await verifyH5InBrowser({html:beat.h5Html,themeId:project.themeId,artStyleId:project.artStyleId,brandPaletteId:project.brandPaletteId,beatDurationMs:beat.durationMs,checkBothAspectRatios:true,captureScreenshot169:false,forceRun:true});row.verifier=verifier;
   const contact=[];
   for(const aspect of ['16:9','9:16'] as const){
    const page=await browser.newPage({viewport:aspect==='16:9'?{width:960,height:540}:{width:540,height:960}});const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',async r=>{const u=new URL(r.request().url());if(u.hostname==='localhost'&&u.pathname.startsWith('/vendor/')){const file=path.resolve(root,'public','.'+u.pathname);if(file.startsWith(path.join(root,'public/vendor/')))try{await r.fulfill({body:await fs.readFile(file),contentType:file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':'application/octet-stream'});return}catch{}}await r.abort()});
    await page.setContent(applyThemeToH5Html(beat.h5Html,project.themeId,{artStyleId:project.artStyleId,brandPaletteId:project.brandPaletteId,aspectRatio:aspect,gsapUrl:'http://localhost:3100/vendor/gsap.min.js',mathVendorBaseUrl:'http://localhost:3100/vendor'}));await page.waitForTimeout(200);
    const frames:Buffer[]=[];const samples=[];
    for(const p of [0,.35,.7,1,.35]){
     await page.evaluate(p=>{(window as any).__seek?.(p);(window as any).__studioRefit?.()},p);await page.waitForTimeout(100);
     const shot=await page.screenshot();frames.push(shot);samples.push({p,text:await page.locator('body').innerText()});
     if(frames.length<=4){const file=`scene-${idx+1}-${aspect.replace(':','x')}-${p}.png`;await fs.writeFile(path.join(dir,file),shot);if([0,.7,1].includes(p))contact.push({aspect,p,shot});if(aspect==='16:9'&&p===1)overview.push({idx,title:beat.title,shot});}
    }
    const controls=await page.locator('input,button,select').evaluateAll(es=>es.map(e=>({tag:e.tagName,type:e.getAttribute('type'),id:e.id,text:e.textContent?.trim(),min:e.getAttribute('min'),max:e.getAttribute('max')})));
    row.aspects.push({aspect,errors,controls,samples,motionChangedPixelsPct:await delta(frames[0],frames[3]),rewindChangedPixelsPct:await delta(frames[1],frames[4])});await page.close();
   }
   const contactTiles=await Promise.all(contact.map(async(s,i)=>({input:await sharp(s.shot).resize(320,320,{fit:'contain',background:'#e5e7eb'}).png().toBuffer(),left:i%3*320,top:Math.floor(i/3)*320})));
   await sharp({create:{width:960,height:640,channels:3,background:'#e5e7eb'}}).composite(contactTiles).jpeg({quality:90}).toFile(path.join(dir,`scene-${idx+1}-contact.jpg`));results.push(row);await fs.writeFile(path.join(out,'visual-results.json'),JSON.stringify(results,null,2));console.log(JSON.stringify({lesson,scene:idx+1,issues:row.verifier.issues.length,engines:row.engines,controls:row.aspects[0].controls.length}));
  }
  const tiles=[];for(const [i,item]of overview.entries()){tiles.push({input:await sharp(item.shot).resize(480,270).png().toBuffer(),left:i%3*480,top:Math.floor(i/3)*300});const label=Buffer.from(`<svg width="480" height="30"><rect width="480" height="30" fill="white"/><text x="8" y="20" font-size="13">Bài ${lesson} · Cảnh ${item.idx+1}</text></svg>`);tiles.push({input:label,left:i%3*480,top:Math.floor(i/3)*300+270});}
  await sharp({create:{width:1440,height:Math.ceil(overview.length/3)*300,channels:3,background:'#e5e7eb'}}).composite(tiles).jpeg({quality:92}).toFile(path.join(out,`lesson-${lesson}-overview.jpg`));
 }
 await fs.writeFile(path.join(out,'cross-lesson-compositions.json'),JSON.stringify(auditEpisodeCompositions(allBeats),null,2));
}finally{await browser.close();await closeBrowserH5Verifier();}
