import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import {spawn} from 'node:child_process';import {chromium} from 'playwright-core';
import {applyThemeToH5Html} from '../../src/core/video-dsl.ts';
const root=path.resolve(import.meta.dirname,'../..'),out=path.join(root,'docs/full-audit-2026-12-11/sql-chapter-2026-12-12');
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
const run=(cmd:string,args:string[])=>new Promise<void>((resolve,reject)=>{const p=spawn(cmd,args,{stdio:['ignore','ignore','pipe']});let err='';p.stderr.on('data',b=>err+=b);p.on('error',reject);p.on('close',code=>code===0?resolve():reject(new Error(err)));});
const selected=(process.env.AUDIT_LESSONS||'1,2,3,4').split(',').map(Number);const rows:any[]=JSON.parse(await fs.readFile(path.join(out,'motion-results.json'),'utf8').catch(()=>'[]')).filter((r:any)=>!selected.includes(r.lesson));
try{
 const page=await browser.newPage({viewport:{width:960,height:540}});
 await page.route('**/*',async r=>{const u=new URL(r.request().url());if(u.hostname==='localhost'&&u.pathname.startsWith('/vendor/')){const file=path.resolve(root,'public','.'+u.pathname);if(file.startsWith(path.join(root,'public/vendor/')))try{await r.fulfill({body:await fs.readFile(file),contentType:file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':'application/octet-stream'});return}catch{}}await r.abort()});
 for(const lesson of selected){
  const p=JSON.parse(await fs.readFile(path.join(out,`lesson-${lesson}-project.json`),'utf8')),tmp=await fs.mkdtemp(path.join(os.tmpdir(),'sql-motion-'));let frame=0;
  try{
   for(const [idx,b]of p.beats.entries()){
    if(!b.h5Html)continue;
    await page.setContent(applyThemeToH5Html(b.h5Html,p.themeId,{artStyleId:p.artStyleId,brandPaletteId:p.brandPaletteId,aspectRatio:'16:9',gsapUrl:'http://localhost:3100/vendor/gsap.min.js',mathVendorBaseUrl:'http://localhost:3100/vendor'}));await page.waitForTimeout(100);
    // Compressed QA montage: 4 seconds per scene, 12fps, no speech. Not the lecture's actual pacing.
    for(let f=0;f<48;f++){await page.evaluate(t=>(window as any).__seek?.(t),f/47);await page.screenshot({path:path.join(tmp,String(frame++).padStart(5,'0')+'.jpg'),type:'jpeg',quality:75});}
    console.log(JSON.stringify({motionLesson:lesson,scene:idx+1}));
   }
   const file=path.join(out,`lesson-${lesson}`,'motion-preview.mp4');await run('ffmpeg',['-v','error','-y','-framerate','12','-i',path.join(tmp,'%05d.jpg'),'-c:v','libx264','-pix_fmt','yuv420p','-movflags','+faststart',file]);rows.push({lesson,frames:frame,fps:12,seconds:frame/12,scope:'Compressed motion montage, 4 seconds per scene, no narration'});
  }finally{await fs.rm(tmp,{recursive:true,force:true});}
 }
 await fs.writeFile(path.join(out,'motion-results.json'),JSON.stringify(rows,null,2));
}finally{await browser.close();}
