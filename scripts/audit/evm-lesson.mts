import {strict as assert} from 'node:assert';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';
import {extractText} from 'unpdf';
import {createStarterReelProject} from '../../src/core/video-dsl.ts';

const base='http://127.0.0.1:3196', out=path.resolve(import.meta.dirname,'../../docs/full-audit-2026-12-11/subject-plugins-2026-12-12/evm');
const stage=await fs.realpath(process.env.LECTURE_AUDIT_STAGE ?? '');
assert(stage.startsWith('/private/tmp/lecture-evm.'));
const pid=execFileSync('lsof',['-nP','-iTCP:3196','-sTCP:LISTEN','-t'],{encoding:'utf8'}).trim();
assert(execFileSync('lsof',['-a','-p',pid,'-d','cwd','-Fn'],{encoding:'utf8'}).split('\n').includes('n'+stage));
const title='Quản lý dự án · Chỉ số EVM tại cùng kỳ báo cáo';
const narration='Ở kỳ K2, giá trị thu được là 18 triệu đồng. Chi phí thực bằng 24 triệu đồng và giá trị kế hoạch bằng 40 triệu đồng. Chỉ số chi phí CPI bằng 0,75. Chỉ số tiến độ SPI bằng 0,45. Sang kỳ K3 chưa có giá trị thu được, nên hai chỉ số trên vẫn thuộc kỳ K2.';
const table='Kỳ | PV | EV | AC | Đơn vị\nK1 | 20 | 0 | 8 | triệu đồng\nK2 | 40 | 18 | 24 | triệu đồng\nK3 | 60 | — | 55 | triệu đồng';
const text=title+'\n'+narration+'\nCPI = EV / AC. SPI = EV / PV. PV là giá trị kế hoạch, EV là giá trị thu được, AC là chi phí thực. Các số liệu là lũy kế đến cuối từng kỳ. Dấu — là chưa có dữ liệu.\n'+table;
const filename='Bảng EVM.txt';
const post=(r:string,b:unknown)=>fetch(base+'/api/'+r,{method:'POST',headers:{'Content-Type':'application/json',origin:base},body:JSON.stringify(b),signal:AbortSignal.timeout(360000)});
const evidence:Record<string,unknown>={source:text};
const save=()=>fs.writeFile(path.join(out,'studio.json'),JSON.stringify(evidence,null,2));
const files=new FormData();files.append('files',new Blob([text],{type:'text/plain'}),filename);
const ingested=await fetch(base+'/api/ingest',{method:'POST',headers:{origin:base},body:files});assert.equal(ingested.status,200);const {assets}=await ingested.json();
const voice=await(await post('tts',{mode:'single-beat',text:narration,voiceId:'vieneu:Hải Đăng',speechRate:.82})).json();assert(voice.audioId,JSON.stringify(voice));const starter=createStarterReelProject();
const beat={...starter.beats[0],title,narration,id:'evm-study',sourceAnchor:'giá trị thu được',sourceRef:filename,sourceExcerpt:text,diagramLabels:[],visualMode:'h5-scene',durationMs:voice.durationMs,audioId:voice.audioId,audioUrl:voice.audioUrl};
const draft={...starter,assets,title,domain:'Quản lý dự án',aspectRatio:'9:16',beats:[beat],voiceId:'vieneu:Hải Đăng',speechRate:.82,groundingMode:'strict-source',brandKit:{...starter.brandKit,enabled:false}};
const {project}=await(await post('projects',draft)).json();
const generation=await post('generate-h5',{mode:'single',projectId:project.id,beatId:beat.id,customInstruction:'Dùng bảng lũy kế trong nguồn. Cho sinh viên quan sát ba đường qua từng kỳ và thấy CPI, SPI ứng với kỳ K2. Không thêm số liệu.'});
const generated=await generation.json();evidence.generation={status:generation.status,error:generated.error,usage:generated.usage};await save();assert.equal(generation.status,200,generated.error);
const good=generated.h5Html;assert.match(good,/ProjectViz\s*\.\s*evmCurve\s*\(/);
await fs.writeFile(path.join(out,'generated.h5.html'),good);
const altered=good.replace(/ProjectViz\s*\.\s*evmCurve\s*\(/,'((target,opts)=>ProjectViz.evmCurve(target,{...opts,ac:[8,24,550]}))(');
const bad=(await(await post('projects',{...draft,title:title+' · số liệu sai',beats:[{...beat,h5Html:altered}]})).json()).project;
const check=await post('projects/review',{projectId:bad.id,revision:bad.revision,confirmed:true});const reject=await check.json();evidence.altered={status:check.status,issues:reject.issues};await save();
assert.equal(check.status,422);assert(JSON.stringify(reject.issues).includes('PV/AC/EV'),JSON.stringify(reject.issues));
const r=await post('export-html',{projectId:project.id});assert.equal(r.status,422);evidence.beforeApproval=r.status;
const approve=await post('projects/review',{projectId:project.id,revision:generated.project.revision,confirmed:true});const approved=await approve.json();evidence.approval={status:approve.status,issues:approved.issues,simulated:true};await save();assert.equal(approve.status,200,JSON.stringify(approved.issues));
for (const ext of ['html','pdf','mp4']){
  const res=await post('export-'+ext,{projectId:project.id,fps:24});assert.equal(res.status,200,res.ok?'':await res.text());
  const bytes=Buffer.from(await res.arrayBuffer());await fs.writeFile(path.join(out,'lesson.'+ext),bytes);
  if(ext==='pdf'){const pdf=await extractText(new Uint8Array(bytes),{mergePages:true});assert(pdf.text.includes('24 triệu đồng'));assert(pdf.text.includes(filename));evidence.pdfPages=pdf.totalPages;}
}
const browser=await chromium.launch({channel:'chrome'});
try{
  const page=await browser.newPage({viewport:{width:390,height:780},offline:true});
  await page.goto('file://'+path.join(out,'lesson.html'));
  const f=page.frameLocator('iframe.scene-layer');await f.locator('svg[data-evm-periods]').waitFor();
  await page.locator('.big-play-btn').click();await page.evaluate(ms=>(window as any).__LMS_PLAYER__.seekGlobal(ms,true),voice.durationMs*.85);
  const indexes=await f.locator('text[data-evm-index]').allTextContents();
  assert.deepEqual(indexes,['CPI · 0.75','SPI · 0.45']);evidence.offlineIndexes=indexes;
  await page.screenshot({path:path.join(out,'offline.png')});await save();
}finally{await browser.close();}
