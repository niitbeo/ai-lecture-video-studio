import {strict as assert} from 'node:assert';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';
import {extractText} from 'unpdf';
import {createStarterReelProject} from '../../src/core/video-dsl.ts';

const base='http://127.0.0.1:3197', out=path.resolve(import.meta.dirname,'../../docs/full-audit-2026-12-11/subject-plugins-2026-12-12/cpm');
const stage=await fs.realpath(process.env.LECTURE_AUDIT_STAGE ?? '');
assert(stage.startsWith('/private/tmp/lecture-cpm-release.'));
const pid=execFileSync('lsof',['-nP','-iTCP:3197','-sTCP:LISTEN','-t'],{encoding:'utf8'}).trim();
assert(execFileSync('lsof',['-a','-p',pid,'-d','cwd','-Fn'],{encoding:'utf8'}).split('\n').includes('n'+stage));
const title='Quản lý dự án · Hai nhánh găng song song';
const narration='Phân tích mất một ngày. Sau đó chuẩn bị dữ liệu và viết giao diện cùng bắt đầu, mỗi việc mất hai ngày. Ghi biên bản mất nửa ngày. Mốc bàn giao có thời lượng bằng không và chờ đủ ba việc. Dự án hoàn thành sau ba ngày. Hãy nhìn vào hai thanh chuẩn bị dữ liệu và viết giao diện. Chúng bắt đầu cùng lúc và kết thúc cùng lúc. Giữa hai công việc này không có quan hệ trước sau. Cả hai đều phải xong mới được bàn giao. Công việc ghi biên bản có thể kết thúc muộn thêm một ngày rưỡi mà mốc bàn giao vẫn giữ nguyên. Trên hình, mốc bàn giao được đánh dấu bằng hình thoi.';
const table='Mã | Công việc | Thời lượng (ngày) | Tiền nhiệm\nA | Phân tích | 1 | —\nB | Chuẩn bị dữ liệu | 2 | A\nC | Viết giao diện | 2 | A\nD | Ghi biên bản | 0,5 | A\nM | Bàn giao | 0 | B,C,D';
const text=title+'\n'+narration+'\nThời gian hoàn thành dự án là 3 ngày. Nhánh găng 1: A → B → M. Nhánh găng 2: A → C → M. Độ dự trữ của D là 1,5 ngày. Các quan hệ đều kết thúc rồi bắt đầu.\n'+table;
const filename='Bảng CPM.txt';
const post=(r:string,b:unknown)=>fetch(base+'/api/'+r,{method:'POST',headers:{'Content-Type':'application/json',origin:base},body:JSON.stringify(b),signal:AbortSignal.timeout(360000)});
const evidence:Record<string,unknown>={source:text};
const save=()=>fs.writeFile(path.join(out,'studio.json'),JSON.stringify(evidence,null,2));
const files=new FormData();files.append('files',new Blob([text],{type:'text/plain'}),filename);
const ingested=await fetch(base+'/api/ingest',{method:'POST',headers:{origin:base},body:files});assert.equal(ingested.status,200);const {assets}=await ingested.json();
const voice=await(await post('tts',{mode:'single-beat',text:narration,voiceId:'vieneu:Hải Đăng',speechRate:.82})).json();assert(voice.audioId,JSON.stringify(voice));const starter=createStarterReelProject();
const beat={...starter.beats[0],title,narration,id:'cpm-study',sourceAnchor:'Phân tích',sourceRef:filename,sourceExcerpt:text,diagramLabels:[],visualMode:'h5-scene',durationMs:voice.durationMs,audioId:voice.audioId,audioUrl:voice.audioUrl};
const draft={...starter,assets,title,domain:'Quản lý dự án',aspectRatio:'9:16',beats:[beat],voiceId:'vieneu:Hải Đăng',speechRate:.82,groundingMode:'strict-source',brandKit:{...starter.brandKit,enabled:false}};
const {project}=await(await post('projects',draft)).json();
let good:string;
let reviewedProject=project;
if(process.env.CPM_REUSE_GENERATED==='1'){
  good=await fs.readFile(path.join(out,'generated.h5.html'),'utf8');
  evidence.generation=JSON.parse(await fs.readFile(path.join(out,'first-review.json'),'utf8')).generation;
  const saved=await post('projects',{...project,beats:[{...beat,h5Html:good}]});assert.equal(saved.status,200);
  reviewedProject=(await saved.json()).project;
}else{
const generation=await post('generate-h5',{mode:'single',projectId:project.id,beatId:beat.id,customInstruction:'Dùng ProjectViz.cpmGantt với bảng CPM từ nguồn, unit là ngày. Dành phần lớn diện tích cho Gantt, để thấy B và C chạy song song và mốc M có thời lượng 0. Giữ nguyên mã, tên, tiền nhiệm và thời lượng.'});
const generated=await generation.json();evidence.generation={status:generation.status,error:generated.error,usage:generated.usage};await save();assert.equal(generation.status,200,generated.error);
good=generated.h5Html;reviewedProject=generated.project;assert.match(good,/ProjectViz\s*\.\s*cpmGantt\s*\(/);
await fs.writeFile(path.join(out,'generated.h5.html'),good);
}
const altered=good.replace(/ProjectViz\s*\.\s*cpmGantt\s*\(/,'((target,opts)=>ProjectViz.cpmGantt(target,{...opts,tasks:opts.tasks.map(t=>t.id==="M"?{...t,deps:["B","D"]}:t)}))(');
const bad=(await(await post('projects',{...draft,title:title+' · số liệu sai',beats:[{...beat,h5Html:altered}]})).json()).project;
const check=await post('projects/review',{projectId:bad.id,revision:bad.revision,confirmed:true});const reject=await check.json();evidence.altered={status:check.status,issues:reject.issues};await save();
assert.equal(check.status,422);assert(JSON.stringify(reject.issues).includes('bảng CPM'),JSON.stringify(reject.issues));
for(const wrong of ['Đường găng: A → B → C → M.', 'Thời gian hoàn thành dự án là 2 ngày.']){
  const wrongScene=good.replace('</body>','<p>'+wrong+'</p></body>');
  const changed=(await(await post('projects',{...draft,beats:[{...beat,h5Html:wrongScene}]})).json()).project;
  const checked=await post('projects/review',{projectId:changed.id,revision:changed.revision,confirmed:true});
  const findings=await checked.json();evidence[wrong]={status:checked.status,issues:findings.issues};await save();
  assert.equal(checked.status,422);assert(JSON.stringify(findings.issues).includes('bảng'),JSON.stringify(findings.issues));
}
for(const ext of ['html','pdf','mp4']){
  const res=await post('export-'+ext,{projectId:project.id});assert.equal(res.status,422);evidence['beforeApproval-'+ext]=res.status;
}
const wide=(await(await post('projects',{...draft,aspectRatio:'16:9',beats:[{...beat,h5Html:good}]})).json()).project;
for(const [item,prefix,width,height] of [[reviewedProject,'lesson',390,780],[wide,'wide',960,540]] as const){
  const approve=await post('projects/review',{projectId:item.id,revision:item.revision,confirmed:true});
  const approved=await approve.json();evidence['approval-'+prefix]={status:approve.status,issues:approved.issues,simulated:true};await save();assert.equal(approve.status,200,JSON.stringify(approved.issues));
  for(const ext of ['html','pdf','mp4']){
    const res=await post('export-'+ext,{projectId:item.id,fps:24});assert.equal(res.status,200,res.ok?'':await res.text());
    const bytes=Buffer.from(await res.arrayBuffer());await fs.writeFile(path.join(out,prefix+'.'+ext),bytes);
    if(ext==='pdf'){const pdf=await extractText(new Uint8Array(bytes),{mergePages:true});assert(pdf.text.includes('Ghi biên bản'));assert(pdf.text.includes(filename));evidence['pdfPages-'+prefix]=pdf.totalPages;}
  }
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({viewport:{width,height},offline:true});const remote:string[]=[];
    page.on('request',req=>{if(/^https?:/.test(req.url()))remote.push(req.url());});
    await page.goto('file://'+path.join(out,prefix+'.html'));const f=page.frameLocator('iframe.scene-layer');
    await f.locator('svg[data-cpm-duration]').waitFor();await page.locator('.big-play-btn').click();
    await page.evaluate(ms=>(window as any).__LMS_PLAYER__.seekGlobal(ms,true),voice.durationMs-100);
    assert.equal(await f.locator('svg[data-cpm-duration]').getAttribute('data-cpm-duration'),'3');
    assert.equal(await f.locator('[data-cpm-milestone="M"]').count(),1);
    const layout=await f.locator('svg[data-cpm-duration]').evaluate(svg=>{const box=svg.getBoundingClientRect();return {width:box.width,height:box.height,viewport:innerHeight,viewBox:svg.getAttribute('viewBox')};});
    evidence['layout-'+prefix]=layout;
    if(prefix==='lesson')assert(layout.height>layout.width && layout.height/layout.viewport>=0.60,JSON.stringify(layout));
    const rendered=await f.locator('svg[data-cpm-duration]').textContent();assert(rendered?.includes('A → B → M') && rendered.includes('A → C → M'),rendered??'');assert.deepEqual(remote,[]);
    evidence['offline-'+prefix]={rendered,remote};await page.screenshot({path:path.join(out,'offline-'+prefix+'.png')});await save();
  }finally{await browser.close();}
}
