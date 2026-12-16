import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {resolveAutomaticAppearance} from '../../src/core/automatic-appearance.ts';
const root=path.resolve(import.meta.dirname,'../..'),out=path.join(root,'docs/full-audit-2026-12-11/appearance-fix-2026-12-12');
const base='http://localhost:3100';
const request=async(route:string,body:any,method='POST')=>{const r=await fetch(base+'/api/'+route,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});assert(r.ok,await r.clone().text());return r.json()};
const source=JSON.parse(await fs.readFile(path.join(root,'docs/full-audit-2026-12-11/e2e-2026-12-12/formula/project.json'),'utf8'));
// Orchestrator has replaced the server with a disposable store. Refuse any other store.
const existing=await (await fetch(base+'/api/projects')).json();assert(existing.projects?.some((p:any)=>p.title.startsWith('AUDIT ONLY')));
const created=await request('projects',{...source,id:undefined,title:'AUDIT ONLY — Kiểm thử màu & bố cục '+Date.now(),domain:'Toán học',prompt:'Giải thích đạo hàm',appearanceMode:'manual',brandPaletteId:'tech-purple',reviewedByTeacher:false,teacherReview:undefined,beats:source.beats.slice(0,2).map((b:any,i:number)=>({...b,id:'appearance-'+i,visualMode:'h5-scene',h5Html:source.beats[1].h5Html}))});
const id=created.project.id;
const read=async()=> (await (await fetch(base+'/api/projects?id='+id)).json()).project;
const original=await read();
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});const checks:string[]=[];
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}});const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base,{waitUntil:'networkidle'});
 await page.getByRole('button',{name:'Cài đặt video',exact:true}).click();
 assert.equal(await page.getByRole('button',{name:'Tự phối màu: đang bật',exact:true}).getAttribute('aria-pressed'),'true');
 await page.screenshot({path:path.join(out,'home-auto.png')});checks.push('Home defaults to auto');
 const open=async()=>{await page.goto(base,{waitUntil:'networkidle'});await page.locator('div.group[title="Nhấn để xem nhanh Video bài giảng dạng HTML5"]').filter({hasText:original.title}).getByRole('button',{name:'Mở dựng',exact:true}).click();await page.getByTitle('Lưu toàn bộ cấu hình màu sắc, phong cách, phụ đề & kịch bản vào dự án (Cmd/Ctrl + S)',{exact:true}).waitFor();};
 const save=async()=>{await page.getByTitle('Lưu toàn bộ cấu hình màu sắc, phong cách, phụ đề & kịch bản vào dự án (Cmd/Ctrl + S)',{exact:true}).click();await page.waitForTimeout(700);return read()};
 await open();await page.getByRole('button',{name:'Màu & Nền · Công cụ',exact:true}).click();
 await page.getByRole('button',{name:'Tự động phối màu',exact:true}).click();let current=await save();
 const choice=resolveAutomaticAppearance({domain:original.domain,title:original.title,prompt:original.prompt});
 assert.equal(current.appearanceMode,'auto');assert.equal(current.brandPaletteId,choice.brandPaletteId);assert.equal(current.artStyleId,choice.artStyleId);checks.push('Studio automatic selection saved');
 await page.screenshot({path:path.join(out,'studio-auto.png')});
 await page.getByRole('button',{name:/Màu & Nền:/}).click();await page.getByRole('button',{name:'2. Màu Nhấn (12)',exact:true}).click();
 // Exact label comes from owning palette catalog, not positional assumptions.
 const {BRAND_COLOR_PALETTES}=await import('../../src/core/style-palettes.ts');const purple=BRAND_COLOR_PALETTES.find(p=>p.id==='tech-purple')!;
 await page.getByRole('button').filter({hasText:purple.nameVi}).last().click();current=await save();assert.equal(current.appearanceMode,'manual');assert.equal(current.brandPaletteId,'tech-purple');
 await open();current=await read();assert.equal(current.brandPaletteId,'tech-purple');assert.equal(current.appearanceMode,'manual');checks.push('Manual palette persists after reload');
 await page.getByRole('button',{name:'3. Lồng tiếng & Xuất MP4',exact:true}).click();
 await page.getByText(/Nhịp trình bày: đã so cấu trúc/).waitFor();
 const reason=page.getByRole('textbox',{name:/Lý do tiếp nối/}).first();await reason.pressSequentially('Giữ cùng đồ thị để giải bước thứ hai',{delay:10});assert(await reason.isVisible());await save();
 await page.screenshot({path:path.join(out,'studio-composition-review.png')});
 current=await read();assert.equal(current.beats[1].visualContinuity.reason,'Giữ cùng đồ thị để giải bước thứ hai');checks.push('Same-wave structure warning and intentional continuation saved');
 for(let i=0;i<2;i++)for(const key of ['title','narration','h5Html','audioId','durationMs','sourceRef'])assert.deepEqual(current.beats[i][key],original.beats[i][key]);
 assert.equal(current.reviewedByTeacher,false);assert.deepEqual(errors,[]);checks.push('Content retained; no automatic teacher approval; no page errors');
 await fs.writeFile(path.join(out,'studio-results.json'),JSON.stringify({checks,projectId:id,scope:'Disposable localhost store only; no AI generation'},null,2));console.log(JSON.stringify({checks}));
}catch(e){await fs.writeFile(path.join(out,'studio-error.txt'),String(e));throw e;}finally{await browser.close();}
