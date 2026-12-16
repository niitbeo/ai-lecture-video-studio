import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createStarterReelProject} from '../../src/core/video-dsl.ts';
const base='http://127.0.0.1:3199';
const dir=(await fs.readFile('/private/tmp/lecture-step-build-path','utf8')).trim();
assert(dir.startsWith('/private/tmp/lecture-step-build.'));
const server=execFileSync('lsof',['-nP','-iTCP:3199','-sTCP:LISTEN','-t'],{encoding:'utf8'}).trim();
assert(execFileSync('lsof',['-a','-p',server,'-d','cwd','-Fn'],{encoding:'utf8'}).split('\n').includes('n'+dir));
const out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/step-response');
const write=(name:string,value:unknown)=>fs.writeFile(path.join(out,name+'.json'),JSON.stringify(value,null,2));
const headers={'Content-Type':'application/json',origin:base};
const post=(route:string,body:object)=>fetch(base+'/api/'+route,{method:'POST',headers,body:JSON.stringify(body),signal:AbortSignal.timeout(480000)});
const title='Đáp ứng bước khi hệ quá giảm chấn';
const narration='Khi tín hiệu đặt nhảy từ không lên một, đầu ra của hệ tăng dần. Hãy theo dõi đường cong trong hai giây đầu. Tại hai giây, đầu ra mới đạt khoảng không phẩy ba bảy. Đường cong vẫn còn cách xa dải hai phần trăm quanh giá trị đặt. Hết thời gian quan sát chưa đủ để kết luận hệ đã xác lập.';
const source=title+'\nHệ bậc hai chuẩn, bước đơn vị, trạng thái đầu bằng không. G(s) = 1/(s² + 4s + 1). ωn = 1 rad/s; ζ = 2; tMax = 2 giây. y(2) ≈ 0,3696.\n'+narration;
const filename='Đáp ứng bước trên khoảng hữu hạn.txt';
await fs.writeFile(path.join(out,'source.txt'),source);
const form=new FormData(); form.append('files',new Blob([source]),filename);
const ing=await fetch(base+'/api/ingest',{method:'POST',headers:{origin:base},body:form}); assert.equal(ing.status,200);
const {assets}=await ing.json();
const voiceId='vieneu:Mai Anh';
const speech=await post('tts',{mode:'single-beat',text:narration,voiceId,speechRate:.9});
assert.equal(speech.status,200,speech.ok?'':await speech.text());const audio=await speech.json();assert(audio.audioId);
const starter=createStarterReelProject();
const beat={...starter.beats[0],id:'step-response',title,narration,sourceRef:filename,sourceExcerpt:source,sourceAnchor:title,diagramLabels:[],visualMode:'h5-scene',durationMs:audio.durationMs,audioId:audio.audioId,audioUrl:audio.audioUrl};
const project={...starter,title,domain:'Kỹ thuật điều khiển',assets,beats:[beat],voiceId,speechRate:.9,groundingMode:'strict-source',brandKit:{...starter.brandKit,enabled:false}};
const create=async(data:object)=>{const r=await post('projects',data);assert.equal(r.status,200);return(await r.json()).project;};
const review=(p:any)=>post('projects/review',{projectId:p.id,revision:p.revision,confirmed:true});
const results=[];
for(const [name,opts] of [['Sai hệ số giảm chấn',{wn:1,zeta:1,tMax:2}],['Sai thời gian quan sát',{wn:1,zeta:2,tMax:4}],['Thay đồ thị bằng chữ',null],['AI tự vẽ','old']] as const) {
  const html='<html><body><main class="h5-stage"><div id="sim" style="height:65vh">Đáp ứng bước</div></main><script>'+ (opts?'const v=PhysicsViz.pidStepResponse("#sim",'+JSON.stringify(opts)+');window.__seek=p=>v.update(p);':'window.__seek=p=>{};')+'</script></body></html>';
  const p=await create({...project,beats:[{...beat,h5Html:opts==='old'?await fs.readFile(path.join(out,'before-generation.h5.html'),'utf8'):html}]});
  const r=await review(p);const reply=await r.json();results.push({name,status:r.status,issues:reply.issues});await write('reviews',results);
  assert.equal(r.status,422);assert(reply.issues.some((i:any)=>i.code==='VENDOR_CONTRACT_ERROR'));
}
let html;
if(process.argv.includes('--reuse-generated'))html=await fs.readFile(path.join(out,'generated.h5.html'),'utf8');
else {
  const p=await create(project);
  const r=await post('generate-h5',{mode:'single',projectId:p.id,beatId:beat.id,customInstruction:'Dùng PhysicsViz.pidStepResponse với wn=1, zeta=2 và tMax=2 lấy từ nguồn. Cho sinh viên thấy đường đáp ứng y(t), không lặp lại bằng bảng. Quét từ đầu đến cuối hai giây và giữ setProgress(1) từ đầu câu “Tại hai giây” đến hết bài, gắn mốc với LectureTiming.track. Chủ động dàn trang cho màn hình dọc.'});
  const ai=await r.json();await write('generation',{status:r.status,usage:ai.usage,fallback:ai.usedFallback,error:ai.error});
  assert.equal(r.status,200,ai.error);assert(!ai.usedFallback);html=ai.h5Html;assert.match(html,/PhysicsViz\s*\.\s*pidStepResponse/);
  await fs.writeFile(path.join(out,'generated.h5.html'),html);
}
const records=[];
for(const [aspect,name] of [['16:9','wide'],['9:16','portrait']]){
  const p=await create({...project,aspectRatio:aspect,beats:[{...beat,h5Html:html}]});
  const blocked=await post('export-html',{projectId:p.id});assert.equal(blocked.status,422);
  const r=await review(p);const reply=await r.json();
  const entry={id:p.id,name,blocked:blocked.status,review:r.status,issues:reply.issues,methods:['step-response'],durations:[beat.durationMs],exports:[] as string[]};
  records.push(entry);await write('chapter',records);assert.equal(r.status,200,JSON.stringify(reply.issues));
  for(const ext of ['html','pdf']){
    const res=await post('export-'+ext,{projectId:p.id});assert.equal(res.status,200,res.ok?'':await res.text());
    await fs.writeFile(path.join(out,'chapter-'+name+'.'+ext),Buffer.from(await res.arrayBuffer()));entry.exports.push(ext);
  }
  await write('chapter',records);
}
