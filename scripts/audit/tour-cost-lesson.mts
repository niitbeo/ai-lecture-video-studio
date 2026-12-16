import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createStarterReelProject} from '../../src/core/video-dsl.ts';
const base='http://127.0.0.1:3199';
const dir=(await fs.readFile('/private/tmp/lecture-tour-build-path','utf8')).trim();
assert(dir.startsWith('/private/tmp/lecture-tour-build.'));
const server=execFileSync('lsof',['-nP','-iTCP:3199','-sTCP:LISTEN','-t'],{encoding:'utf8'}).trim();
assert(execFileSync('lsof',['-a','-p',server,'-d','cwd','-Fn'],{encoding:'utf8'}).split('\n').includes('n'+dir));
const out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/tour');
const write=(name:string,value:unknown)=>fs.writeFile(path.join(out,name+'.json'),JSON.stringify(value,null,2));
const headers={'Content-Type':'application/json',origin:base};
const post=(route:string,body:object)=>fetch(base+'/api/'+route,{method:'POST',headers,body:JSON.stringify(body),signal:AbortSignal.timeout(480000)});
const title='Chiết tính giá tour và số khách hòa vốn';
const narration='Ba khách trả tiền và một khách miễn phí cùng đi tour. Cả bốn người đều cần vé. Lấy tổng chi phí của đoàn chia cho ba để tìm giá vốn mỗi khách trả tiền. Cộng thêm hai mươi lăm phần trăm trên giá vốn, rồi làm tròn giá bán đến đồng. Với giá bán bảy mươi lăm nghìn đồng, doanh thu của ba khách đủ bù chi phí. Lãi đoàn là bốn mươi bốn nghìn chín trăm chín mươi chín đồng.';
const source=[title,'Ví dụ giả định. Làm tròn giá bán đến đồng gần nhất.',
  'Khách trả tiền: 3','Khách miễn phí: 1','Cộng trên giá vốn: 25%','Đơn vị: đồng',
  'Khoản chi | Cách tính | Số tiền','Xe | cố định | 100001','Vé | theo khách | 20000','',
  'Chi phí đoàn 180001 đồng. Giá bán 75000 đồng. Lãi đoàn 44999 đồng. Hòa vốn tại 3 khách trả tiền.',narration].join('\n');
const filename='Chiết tính tour.txt';
await fs.writeFile(path.join(out,'source.txt'),source);
const form=new FormData(); form.append('files',new Blob([source]),filename);
const ing=await fetch(base+'/api/ingest',{method:'POST',headers:{origin:base},body:form}); assert.equal(ing.status,200);
const {assets}=await ing.json();
const voiceId='vieneu:Mai Anh';
const speech=await post('tts',{mode:'single-beat',text:narration,voiceId,speechRate:.9});
assert.equal(speech.status,200,speech.ok?'':await speech.text());const audio=await speech.json();assert(audio.audioId);
const starter=createStarterReelProject();
const beat={...starter.beats[0],id:'tour-pricing',title,narration,sourceRef:filename,sourceExcerpt:source,sourceAnchor:title,diagramLabels:[],annotations:[],visualMode:'h5-scene',durationMs:audio.durationMs,audioId:audio.audioId,audioUrl:audio.audioUrl};
const project={...starter,title,domain:'Quản trị lữ hành',prompt:title,assets,beats:[beat],voiceId,speechRate:.9,groundingMode:'strict-source',brandKit:{...starter.brandKit,enabled:false}};
const create=async(data:object)=>{const r=await post('projects',data);assert.equal(r.status,200);return(await r.json()).project;};
const review=(p:any)=>post('projects/review',{projectId:p.id,revision:p.revision,confirmed:true});
const results=[];
const options={title:'Chi phí đoàn',pax:3,foc:1,markupPct:25,unit:'đồng',items:[{name:'Xe',mode:'fixed',cost:100001},{name:'Vé',mode:'per-pax',cost:20000}]};
for(const [name,opts] of [['Thiếu một khách miễn phí',{...options,foc:0}],['Đổi đơn vị',{...options,unit:'USD'}],['Bỏ dòng vé',{...options,items:options.items.slice(0,1)}],['Mất bảng giá',null]]) {
  const html='<html><body><main class="h5-stage"><h1>Chiết tính giá tour</h1><div id="sim"></div></main><script>'+ (opts?'const v=HospitalityViz.tourCosting("#sim",'+JSON.stringify(opts)+');window.__seek=p=>v.update(p);':'window.__seek=p=>{};')+'</script></body></html>';
  const p=await create({...project,beats:[{...beat,h5Html:html}]});
  const r=await review(p);const reply=await r.json();results.push({name,status:r.status,issues:reply.issues});await write('reviews',results);
  assert.equal(r.status,422);assert(reply.issues.some((i:any)=>i.code==='VENDOR_CONTRACT_ERROR'),JSON.stringify(reply.issues));
}
let html;
if(process.argv.includes('--reuse-generated'))html=await fs.readFile(path.join(out,'generated.h5.html'),'utf8');
else {
  const p=await create(project);
  const r=await post('generate-h5',{mode:'single',projectId:p.id,beatId:beat.id,customInstruction:'Thể hiện cách tính chi phí và giá bán từ bảng trong học liệu. Giữ cả hai khoản, đúng đơn vị và số khách, chỉ nêu kết quả có trong nguồn. Để diện tích bảng đủ rộng cho cả hai tỷ lệ.'});
  const ai=await r.json();await write('generation',{status:r.status,usage:ai.usage,fallback:ai.usedFallback,error:ai.error});
  assert.equal(r.status,200,ai.error);html=ai.h5Html;assert.match(html,/HospitalityViz\s*\.\s*tourCosting/);
  await fs.writeFile(path.join(out,'generated.h5.html'),html);
}
const records=[];
for(const [aspect,name] of [['16:9','wide'],['9:16','portrait']]){
  const p=await create({...project,aspectRatio:aspect,beats:[{...beat,h5Html:html}]});
  const blocked=await post('export-html',{projectId:p.id});assert.equal(blocked.status,422);
  const r=await review(p);const reply=await r.json();
  const entry={id:p.id,name,blocked:blocked.status,review:r.status,issues:reply.issues,methods:['HospitalityViz.tourCosting'],durations:[beat.durationMs],exports:[] as string[]};
  records.push(entry);await write('chapter',records);assert.equal(r.status,200,JSON.stringify(reply.issues));
  for(const ext of ['html','pdf']){
    const res=await post('export-'+ext,{projectId:p.id});assert.equal(res.status,200,res.ok?'':await res.text());
    await fs.writeFile(path.join(out,'chapter-'+name+'.'+ext),Buffer.from(await res.arrayBuffer()));entry.exports.push(ext);
  }
  await write('chapter',records);
}
