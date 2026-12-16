import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {compileProjectSubtitles} from '../../src/core/openapi-spec.ts';
import {lectureContentHash} from '../../src/server/lecture-preflight.ts';

const root=path.resolve(import.meta.dirname,'../..');
const out=path.join(root,'docs/full-audit-2026-12-11/e2e-2026-12-12');
const live=path.join(root,'docs/full-audit-2026-12-11/live-2026-12-12');
const lessons=(process.env.AUDIT_LESSONS??'formula,data,diagram,language,animation,interactive').split(',');
const base='http://localhost:3100';
const request=(route:string,body:any,method='POST')=>fetch(base+'/api/'+route,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(600000)});
const read=async(id:string)=>(await (await fetch(base+'/api/projects?id='+id)).json()).project;
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
const summary:any[]=JSON.parse(await fs.readFile(path.join(out,'studio-results.json'),'utf8').catch(()=>'[]')).filter((r:any)=>!lessons.includes(r.lesson));
try{
 for(const lesson of lessons){
  const target=path.join(out,lesson);await fs.mkdir(target,{recursive:true});
  const p=JSON.parse(await fs.readFile(path.join(live,`exports-${lesson}/project.json`),'utf8'));
  const row:any={lesson,projectId:p.id,approval:'simulated test approval, not actual teacher approval',checks:[],routes:[]};
  const page=await browser.newPage({viewport:{width:1440,height:1000}});
  page.on('dialog',d=>d.accept());
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   assert(p.title.startsWith('AUDIT ONLY'));assert.equal((await read(p.id))?.title,p.title,'Refusing to modify unrelated store');
   for(const route of ['export-html','export-pdf','export-mp4']){
    const blocked=await request(route,{projectId:p.id});assert.equal(blocked.status,422);row.checks.push({operation:'unapproved-'+route,status:blocked.status});
   }
   const open=async()=>{
    await page.goto(base,{waitUntil:'networkidle'});
    await page.locator('div.group[title="Nhấn để xem nhanh Video bài giảng dạng HTML5"]').filter({hasText:p.title}).getByRole('button',{name:'Mở dựng',exact:true}).click();
    await page.getByTitle('Lưu toàn bộ cấu hình màu sắc, phong cách, phụ đề & kịch bản vào dự án (Cmd/Ctrl + S)',{exact:true}).waitFor();
   };
   const save=async()=>{
    await page.getByTitle('Lưu toàn bộ cấu hình màu sắc, phong cách, phụ đề & kịch bản vào dự án (Cmd/Ctrl + S)',{exact:true}).click();
    await page.waitForTimeout(800);return await read(p.id);
   };
   await open();
   await page.getByRole('button',{name:'9:16',exact:true}).click();let current=await save();assert.equal(current.aspectRatio,'9:16');
   await page.screenshot({path:path.join(target,'studio-portrait.png')});
   await open();assert.equal((await read(p.id)).aspectRatio,'9:16');row.checks.push({operation:'aspect-save-reload',passed:true});
   await page.getByRole('button',{name:'16:9',exact:true}).click();
   await page.getByRole('button',{name:'Xuống dưới',exact:true}).first().click();current=await save();assert.equal(current.beats[0].id,p.beats[1].id);
   await page.getByRole('button',{name:'Xuống dưới',exact:true}).first().click();current=await save();assert.deepEqual(current.beats.map((b:any)=>b.id),p.beats.map((b:any)=>b.id));row.checks.push({operation:'reorder-and-restore',passed:true});
   const titles=page.locator('input[type=text]').filter({visible:true});
   await titles.first().fill(p.beats[0].title+' — kiểm thử lưu');current=await save();assert.equal(current.beats[0].title,p.beats[0].title+' — kiểm thử lưu');
   await titles.first().fill(p.beats[0].title);current=await save();
   for(let i=0;i<6;i++)for(const key of ['title','narration','h5Html','audioId','durationMs','sourceRef','sourceExcerpt'])assert.deepEqual(current.beats[i][key],p.beats[i][key],`${lesson} ${i} ${key} lost`);
   row.checks.push({operation:'title-edit-restore-retains-all-content',passed:true});
   await page.getByRole('button',{name:'3. Lồng tiếng & Xuất MP4',exact:true}).click();
   const approval=page.waitForResponse(r=>r.url().endsWith('/api/projects/review')&&r.request().method()==='POST');
   await page.getByRole('button',{name:'Tôi đã kiểm tra — duyệt để xuất bài giảng',exact:true}).click();
   const reviewed=await approval;row.reviewStatus=reviewed.status();row.reviewBody=reviewed.ok()?undefined:await reviewed.json();
   await page.screenshot({path:path.join(target,'studio-review.png')});
   if(lesson==='language'){
    assert.equal(reviewed.status(),422);assert(row.reviewBody.issues.some((i:any)=>i.code==='SOURCE_REVIEW'));
    row.status='blocked-source-review';row.checks.push({operation:'source-review-still-blocks-approval',passed:true});continue;
   }
   assert.equal(reviewed.status(),200);current=await read(p.id);assert(current.reviewedByTeacher);assert.equal(current.teacherReview.contentHash,lectureContentHash(current));
   // Editing after approval must invalidate it; restoring content still needs a fresh approval.
   await page.getByRole('button',{name:'2. Dựng & Hậu kiểm Video',exact:true}).click();
   await page.getByRole('button',{name:'9:16',exact:true}).click();current=await save();assert.equal(current.reviewedByTeacher,false);
   assert.equal((await request('export-html',{projectId:p.id})).status,422);
   await page.getByRole('button',{name:'16:9',exact:true}).click();current=await save();assert.equal(current.reviewedByTeacher,false);
   row.checks.push({operation:'edit-invalidates-approval-even-after-restore',passed:true});
   await page.getByRole('button',{name:'3. Lồng tiếng & Xuất MP4',exact:true}).click();
   const approval2=page.waitForResponse(r=>r.url().endsWith('/api/projects/review')&&r.request().method()==='POST');
   await page.getByRole('button',{name:'Tôi đã kiểm tra — duyệt để xuất bài giảng',exact:true}).click();assert.equal((await approval2).status(),200);
   current=await read(p.id);assert.equal(current.teacherReview.contentHash,lectureContentHash(current));
   await fs.writeFile(path.join(target,'project.json'),JSON.stringify(current,null,2));
   row.approvedRevision=current.revision;row.approvedHash=current.teacherReview.contentHash;
   for(const format of ['srt','vtt'] as const)await fs.writeFile(path.join(target,'lecture.'+format),compileProjectSubtitles(current,format));
   for(const [route,file]of [['export-html','route-lecture.html'],['export-pdf','lecture.pdf'],['export-mp4','lecture.mp4']]){
    const started=Date.now();const response=await request(route,{projectId:p.id,jobId:'audit-e2e-'+lesson,fps:24});const bytes=Buffer.from(await response.arrayBuffer());
    await fs.writeFile(path.join(target,response.ok?file:route+'-error.txt'),bytes);
    const latest=await read(p.id);assert.equal(lectureContentHash(latest),row.approvedHash);assert.equal(latest.revision,row.approvedRevision);
    row.routes.push({route,status:response.status,bytes:bytes.length,elapsedMs:Date.now()-started,approvedHashUnchanged:true,audioCount:response.headers.get('x-lms-audio-count')});
    await fs.writeFile(path.join(target,'result.json'),JSON.stringify(row,null,2));console.log(JSON.stringify({lesson,...row.routes.at(-1)}));assert.equal(response.status,200);
   }
   row.status='exported';
  }catch(e){row.status='failed';row.error=String(e);await page.screenshot({path:path.join(target,'failure.png')}).catch(()=>{});}
  finally{row.pageErrors=errors;summary.push(row);await fs.writeFile(path.join(target,'result.json'),JSON.stringify(row,null,2));await fs.writeFile(path.join(out,'studio-results.json'),JSON.stringify(summary,null,2));await page.close();console.log(JSON.stringify({lesson,status:row.status,error:row.error}));}
 }
}finally{await browser.close();}
if(summary.some(r=>r.status==='failed'))process.exitCode=1;
