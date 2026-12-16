import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createStarterReelProject} from '../../src/core/video-dsl.ts';
const base='http://127.0.0.1:3199', out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/bode');
const dir=(await fs.readFile('/private/tmp/lecture-bode-runtime-path','utf8')).trim();
assert(dir.startsWith('/private/tmp/lecture-bode-runtime.'));
const pid=execFileSync('lsof',['-nP','-iTCP:3199','-sTCP:LISTEN','-t'],{encoding:'utf8'}).trim();
assert(execFileSync('lsof',['-a','-p',pid,'-d','cwd','-Fn'],{encoding:'utf8'}).split('\n').includes('n'+dir));
const headers={'Content-Type':'application/json',origin:base};
const post=(r:string,body:object)=>fetch(base+'/api/'+r,{method:'POST',headers,body:JSON.stringify(body),signal:AbortSignal.timeout(420000)});
const save=(name:string,data:unknown)=>fs.writeFile(path.join(out,name+'.json'),JSON.stringify(data,null,2));
const options={k:-3,wn:.2,zeta:.02};
const title='Giản đồ Bode của hệ thông thấp bậc hai';
const narration='Hãy đọc hai đường đáp ứng của cùng một hệ thông thấp bậc hai. Đường trên cho biết biên độ theo đơn vị đề xi ben. Đường dưới cho biết góc pha theo độ. Tần số góc tăng dần theo thang lô ga rít, từ trái sang phải. Hệ số khuếch đại âm làm đổi pha. Khi con trỏ đến tần số riêng, biên độ đạt khoảng ba mươi bảy phẩy năm đề xi ben và góc pha bằng chín mươi độ. Hãy tua lại và so sánh hai điểm nằm hai bên tần số riêng.';
const byTransfer=process.argv.includes('--transfer');
const model=byTransfer?'G(s) = −12 / (100s² + 0,8s + 4).':'K = −3; ωn = 0,2 rad/s; ζ = 0,02.';
const source=title+'\n'+model+' Tại ωn, biên độ xấp xỉ 37,5 dB và pha +90°.\n'+narration;
const fileName='Đáp ứng tần số.txt';
await fs.writeFile(path.join(out,byTransfer?'source-transfer.txt':'source.txt'),source);
const form=new FormData();form.append('files',new Blob([source]),fileName);
const ingest=await fetch(base+'/api/ingest',{method:'POST',body:form,headers:{origin:base}});
assert.equal(ingest.status,200);const {assets}=await ingest.json();
const voiceId='vieneu:Mai Anh';
const sound=await post('tts',{mode:'single-beat',text:narration,voiceId,speechRate:.9});
assert.equal(sound.status,200);const audio=await sound.json();assert(audio.audioId);
const starter=createStarterReelProject();
const beat={...starter.beats[0],id:'bode',title,narration,sourceRef:fileName,sourceExcerpt:source,sourceAnchor:title,diagramLabels:[],visualMode:'h5-scene',durationMs:audio.durationMs,audioId:audio.audioId,audioUrl:audio.audioUrl};
const project={...starter,title,domain:'Kỹ thuật điều khiển',assets,beats:[beat],voiceId,speechRate:.9,groundingMode:'strict-source',brandKit:{...starter.brandKit,enabled:false}};
const create=async(b:object)=>{const r=await post('projects',b);assert.equal(r.status,200);return(await r.json()).project;};
const review=(p:any)=>post('projects/review',{projectId:p.id,revision:p.revision,confirmed:true});
const draw=(opts:object)=>'<!doctype html><html lang="vi"><body><main class="h5-stage"><div class="h5-body"><div id="sim" style="width:100%;height:65vh"></div></div></main><script>const v=PhysicsViz.bodePlot("#sim",'+JSON.stringify(opts)+');const phrase="Khi con trỏ đến tần số riêng, biên độ đạt khoảng ba mươi bảy phẩy năm đề xi ben và góc pha bằng chín mươi độ.";const t=LectureTiming.track([{phrase,edge:"start",progress:.5},{phrase,edge:"end",progress:.5}]);window.__seek=p=>v.setProgress(t(p));</script></body></html>';
const tests=[];
for(const [name,opts,excerpt,expected] of [
  ['đảo dấu K',{...options,k:3},source,422],
  ['đổi tần số riêng',{...options,wn:2},source,422],
  ['đổi hệ số giảm chấn',{...options,zeta:.2},source,422],
  ['đổi trích dẫn',options,source.replace('−',''),422],
  ['thay sơ đồ bằng chữ',null,source,422],
  ['con trỏ lệch lời giảng','old',source,422],
  ['bản chuẩn',options,source,200],
] as const){
 const p=await create({...project,beats:[{...beat,h5Html:opts==='old'?await fs.readFile(path.join(out,'before-timing-generated.h5.html'),'utf8'):opts?draw(opts):'<html><body><main class="h5-stage"><h1>Giản đồ Bode</h1></main><script>window.__seek=p=>{};</script></body></html>',sourceExcerpt:excerpt}]});
 const r=await review(p),reply=await r.json();
 tests.push({name,status:r.status,issues:reply.issues});await save(byTransfer?'reviews-transfer':'reviews',tests);
 assert.equal(r.status,expected,JSON.stringify(reply.issues));
 if(expected===422)assert(reply.issues.some((i:any)=>i.code===(name==='đổi trích dẫn'?'SOURCE_REVIEW':'VENDOR_CONTRACT_ERROR')));
}
let html;
if(process.argv.includes('--reuse-generated'))html=await fs.readFile(path.join(out,'generated.h5.html'),'utf8');
else {
 const draft=await create(project);
 const response=await post('generate-h5',{mode:'single',projectId:draft.id,beatId:beat.id,customInstruction:'Vẽ đúng mô hình thông thấp bậc hai trong nguồn bằng PhysicsViz.bodePlot. Truyền k=-3, wn=0.2 rad/s và zeta=0.02. Cho con trỏ quét khi tua bằng setProgress(p). Khung đồ thị rộng, chữ rõ ở cả hai tỷ lệ. Khi đọc câu Khi con trỏ đến tần số riêng... giữ setProgress(0.5) từ đầu đến hết câu qua hai mốc LectureTiming.track. Không chép đường cong sang bảng hoặc tự vẽ lại.'});
 const ai=await response.json();await save('generation',{status:response.status,usage:ai.usage,fallback:ai.usedFallback,error:ai.error});
 assert.equal(response.status,200,ai.error);html=ai.h5Html;assert.match(html,/PhysicsViz\s*\.\s*bodePlot\s*\(/);
 await fs.writeFile(path.join(out,'generated.h5.html'),html);
}
const records=[];
for(const [aspect,name] of [['16:9','wide'],['9:16','portrait']]){
 const p=await create({...project,aspectRatio:aspect,beats:[{...beat,h5Html:html}]});
 const blocked=await post('export-html',{projectId:p.id});assert.equal(blocked.status,422);
 const r=await review(p),reply=await r.json();
 const entry={id:p.id,name,blocked:blocked.status,review:r.status,issues:reply.issues,methods:['bode'],durations:[beat.durationMs],exports:[] as string[]};
 records.push(entry);await save('chapter',records);assert.equal(r.status,200,JSON.stringify(reply.issues));
 for(const ext of ['html','pdf']){
   const res=await post('export-'+ext,{projectId:p.id});assert.equal(res.status,200,res.ok?'':await res.text());
   await fs.writeFile(path.join(out,'chapter-'+name+'.'+ext),Buffer.from(await res.arrayBuffer()));entry.exports.push(ext);
 }
 await save('chapter',records);
}
