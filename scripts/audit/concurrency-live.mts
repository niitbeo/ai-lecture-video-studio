import fs from 'node:fs/promises';import path from 'node:path';import assert from 'node:assert/strict';import {chromium} from 'playwright-core';
const out=path.resolve('docs/full-audit-2026-12-11/e2e-2026-12-12');
const original=JSON.parse(await fs.readFile(path.join(out,'formula/project.json'),'utf8'));
const base='http://localhost:3100';
const read=async(id:string)=>(await(await fetch(base+'/api/projects?id='+id)).json()).project;
assert.equal((await read(original.id))?.title,original.title,'Fixture absent; refusing to mutate real store');assert(original.title.startsWith('AUDIT ONLY'));
const created=await fetch(base+'/api/projects',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...original,id:undefined,title:'AUDIT ONLY — two-tab conflict '+Date.now()})});assert.equal(created.status,200);
const p=(await created.json()).project;assert(!p.reviewedByTeacher);
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
const result:any={projectId:p.id,checks:[]};
try{
 const pages=[];
 for(let i=0;i<2;i++){
  const context=await browser.newContext({viewport:{width:1440,height:1000}});const page=await context.newPage();page.on('dialog',d=>d.accept());
  await page.goto(base,{waitUntil:'networkidle'});await page.locator('div.group[title="Nhấn để xem nhanh Video bài giảng dạng HTML5"]').filter({hasText:p.title}).getByRole('button',{name:'Mở dựng',exact:true}).click();
  await page.getByTitle('Lưu toàn bộ cấu hình màu sắc, phong cách, phụ đề & kịch bản vào dự án (Cmd/Ctrl + S)',{exact:true}).waitFor();pages.push(page);
 }
 const responses=[];
 for(const [i,page]of pages.entries()){
  await page.locator('input[type=text]').filter({visible:true}).first().fill('Thay đổi từ cửa sổ '+(i+1));
  const saved=page.waitForResponse(r=>r.url().endsWith('/api/projects')&&r.request().method()==='PATCH');
  await page.getByTitle('Lưu toàn bộ cấu hình màu sắc, phong cách, phụ đề & kịch bản vào dự án (Cmd/Ctrl + S)',{exact:true}).click();
  const response=await saved;responses.push(response.status());await page.screenshot({path:path.join(out,`concurrency-tab-${i+1}.png`)});
 }
 assert.deepEqual(responses,[200,409]);const current=await read(p.id);assert.equal(current.beats[0].title,'Thay đổi từ cửa sổ 1');
 for(let i=0;i<p.beats.length;i++)assert.equal(current.beats[i].narration,p.beats[i].narration);
 result.checks.push({operation:'two-browser-contexts-stale-save',responses,firstEditPreserved:true,narrationPreserved:true});
 const review=await fetch(base+'/api/projects/review',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({projectId:p.id,revision:p.revision,confirmed:true})});assert.equal(review.status,409);
 result.checks.push({operation:'stale-review',status:review.status});
 const render=await browser.newPage();await render.goto(base+'/render/'+p.id+'?revision='+p.revision);await render.waitForTimeout(800);
 const ready=await render.evaluate(()=>Boolean((window as any).__RENDER_READY__));assert.equal(ready,false);
 result.checks.push({operation:'stale-render-snapshot',renderReady:ready});result.status='passed';
}catch(e){result.status='failed';result.error=String(e);process.exitCode=1;}
finally{await fs.writeFile(path.join(out,'concurrency.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));await browser.close();}
