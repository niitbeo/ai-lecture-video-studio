import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createStarterReelProject} from '../../src/core/video-dsl.ts';

const stage=(await fs.readFile('/private/tmp/lecture-replay-runtime-path','utf8')).trim();
assert(stage.startsWith('/private/tmp/lecture-replay-runtime.'));
const pid=execFileSync('lsof',['-nP','-iTCP:3199','-sTCP:LISTEN','-t'],{encoding:'utf8'}).trim();
assert(execFileSync('lsof',['-a','-p',pid,'-d','cwd','-Fn'],{encoding:'utf8'}).split('\n').includes('n'+stage));
const out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/code-replay');
const base='http://127.0.0.1:3199';
const post=(r:string,b:object)=>fetch(base+'/api/'+r,{method:'POST',headers:{origin:base,'Content-Type':'application/json'},body:JSON.stringify(b),signal:AbortSignal.timeout(420000)});
async function upload(r:string,field:string,name:string,data:BlobPart){
  const form=new FormData();form.append(field,new Blob([data]),name);
  const res=await fetch(base+'/api/'+r,{method:'POST',headers:{origin:base},body:form});
  const val=await res.json();assert.equal(res.status,200,JSON.stringify(val));return val;
}
const fixture=JSON.parse(await fs.readFile(path.join(out,'source.json'),'utf8'));
const fence=(lang:string,lines:string[])=>['```'+lang,...lines,'```'].join('\n');
const codeSource=(lines:string[],steps:any[])=>fence('python',lines)+'\nBiến cuối (JSON): '+JSON.stringify(steps.at(-1).vars)+'\nTrace (JSON): '+JSON.stringify(steps);
const terminalSource=fence('console',fixture.commands.flatMap((c:any)=>['$ '+c.cmd,...c.output,'[exit '+c.exitCode+']']));
const escape=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const scene=(title:string,inside:string,js:string,caption:string)=>'<!doctype html><html lang="vi"><meta charset="utf-8"><style>#sim{height:52vh;width:100%}.h5-body{min-height:0}pre{white-space:pre-wrap;overflow-wrap:anywhere}button,input{font:inherit;padding:5px 9px}</style><body><main class="h5-stage"><header class="h5-hdr"><h1 class="h5-title">'+escape(title)+'</h1></header><div class="h5-body">'+inside+'<p class="st-caption">'+escape(caption)+'</p></div></main><script>'+js+'</script></body></html>';
const replay=(title:string,method:string,options:object,note:string)=>scene(title,'<div id="sim"></div>','const v=AlgoViz.'+method+'("#sim",'+JSON.stringify(options).replaceAll('<','\\u003c')+');window.__seek=p=>v.setProgress(p);',note);
const captions=[
  'Python chia lấy phần nguyên theo hướng âm vô cùng. Âm ba chia hai theo phép chia này cho kết quả âm hai. Dấu thăng trong chuỗi là một ký tự. Giá trị chưa có và giá trị sai là hai trạng thái riêng.',
  'Danh sách có ba giá trị: hai, âm hai và không. Sau mỗi lượt, biến tổng lần lượt bằng hai, không và không. Hãy theo con trỏ khi dòng cộng dồn được thực hiện lần nữa.',
  'Hãy đọc lần lượt sáu lệnh Python trong bản ghi này. Ở lệnh đầu, chương trình in số không. Đó là nội dung trên màn hình. Mã thoát được ghi riêng bên dưới và cũng bằng không. Lệnh thứ hai in chữ tổng cùng số không. Lệnh thứ ba lặp ký tự A chín mươi sáu lần trên cùng một dòng đầu ra. Khi cửa sổ hẹp, chữ tự xuống hàng để bạn đọc tiếp. Lệnh thứ tư lần lượt in các số từ không đến sáu, mỗi số trên một dòng. Lệnh thứ năm in nguyên chuỗi bắt đầu bằng dấu thăng. Đến lệnh cuối, hãy nhìn cả thông báo thiếu dữ liệu lẫn mã thoát bảy. Ta dựa vào chính mã này để nhận ra lần kết thúc có lỗi.',
  'Thay đổi số nguyên rồi bấm Chạy Python. Với âm ba, kết quả là âm hai. Với ba, kết quả là một. Với không, kết quả là không. Bấm đặt lại để thử từ đầu.',
];
const titles=['Giữ đúng kiểu của biến','Theo biến tổng qua vòng lặp','Đọc đầu ra và mã thoát','Chạy thử phép chia nguyên'];
const labSource='print(n // 2)';
const sources=[codeSource(fixture.lines,fixture.steps),codeSource(fixture.loopLines,fixture.loopSteps),terminalSource,fence('python',[labSource])+'\nn = -3 → -2; n = 3 → 1; n = 0 → 0.'];
const opts=[{title:'trace.py',lines:fixture.lines,steps:fixture.steps},{title:'loop.py',lines:fixture.loopLines,steps:fixture.loopSteps}];
const optionTerm={title:'Bản ghi Python',commands:fixture.commands};
const html=[
  replay(titles[0],'codeStepper',opts[0],'None khác False.'),
  replay(titles[1],'codeStepper',opts[1],'Tổng sau mỗi lần cộng: 2, 0, 0.'),
  replay(titles[2],'terminal',optionTerm,'Lệnh cuối kết thúc với mã 7.'),
  scene(titles[3],'<section data-python-lab><label>Số nguyên n <input aria-label="Số nguyên n" type="number" value="-3" min="-8" max="8" data-python-arg="n"></label><pre><code data-python-source>'+labSource+'</code></pre><button type="button" data-python-run>Chạy Python</button> <button type="button" data-python-reset>Đặt lại</button><pre aria-live="polite" data-learning-state data-python-output></pre></section>','window.__seek=()=>{};','Đổi n và so kết quả với dự đoán.'),
];
const starter=createStarterReelProject(),assets=[],beats=[];
const voiceId='vieneu:Mai Anh';
for(const [i,title] of titles.entries()){
  const source=title+'. '+captions[i]+'\n'+sources[i];
  const name='Python mục '+(i+1)+'.txt';
  const input=await upload('ingest','files',name,source);
  assets.push(...input.assets);
  const audio=await(await post('tts',{mode:'single-beat',text:captions[i],voiceId,speechRate:.9})).json();assert(audio.audioId);
  beats.push({...starter.beats[0],id:'replay-'+i,title,narration:captions[i],sourceRef:name,sourceAnchor:title,
    sourceExcerpt:source,diagramLabels:[],visualMode:'h5-scene',durationMs:audio.durationMs,audioUrl:audio.audioUrl,audioId:audio.audioId,h5Html:html[i]});
}
const project={...starter,title:'Python · đọc vết chạy và kiểm kết quả',voiceId,speechRate:.9,groundingMode:'strict-source',assets,domain:'Lập trình Python',brandKit:{...starter.brandKit,enabled:false}};
const checks=[];
for(const [name,i,h,expected] of [
  ['changed-middle',1,replay(titles[1],'codeStepper',{...opts[1],steps:fixture.loopSteps.map((st:any,j:number)=>j===2?{...st,vars:{...st.vars,total:99}}:st)},'Theo giá trị tổng.'),422],
  ['wrong-exit',2,replay(titles[2],'terminal',{...optionTerm,commands:fixture.commands.map((c:any,j:number)=>j===5?{...c,exitCode:0}:c)},'So mã thoát.'),422],
  ['shortened',2,replay(titles[2],'terminal',{...optionTerm,commands:fixture.commands.slice(0,4)},'So đầu ra.'),422],
  ['correct',2,html[2],200],
] as const){
  const {project:p}=await(await post('projects',{...project,beats:[{...beats[i],h5Html:h}]})).json();
  assert(p);const blocked=await post('export-html',{projectId:p.id});assert.equal(blocked.status,422);
  const r=await post('projects/review',{projectId:p.id,revision:p.revision,confirmed:true});const detail=await r.json();
  checks.push({name,review:r.status,blocked:blocked.status,issues:detail.issues});await fs.writeFile(path.join(out,'reviews.json'),JSON.stringify(checks,null,2));
  assert.equal(r.status,expected,JSON.stringify(detail.issues));if(expected===422)assert(detail.issues.some((s:any)=>s.code==='VENDOR_CONTRACT_ERROR'),JSON.stringify(detail.issues));
}
if(process.argv.includes('--reuse-generated')) {
  const generation=JSON.parse(await fs.readFile(path.join(out,'generation.json'),'utf8'));
  assert(generation.status===200 && generation.usesOriginalMethod && !generation.usedFallback);
  beats[2].h5Html=await fs.readFile(path.join(out,'generated.h5.html'),'utf8');
} else {
  const {project:p}=await(await post('projects',{...project,beats:[beats[2]]})).json();
  const generated=await post('generate-h5',{mode:'single',projectId:p.id,beatId:beats[2].id,
    customInstruction:'Phát lại nguyên văn bản ghi console trong học liệu bằng AlgoViz.terminal. Đủ sáu lệnh, tất cả dòng đầu ra kể cả dòng dài, đúng từng mã thoát. Gắn setProgress vào __seek. Đây là cảnh đọc bản ghi, không cần chạy mã. Thiết kế khung đọc được trên điện thoại.'});
  const ai=await generated.json();
  const used=generated.status===200 && /AlgoViz\s*\.\s*terminal\s*\(/.test(ai.h5Html || '') && !ai.usedFallback;
  await fs.writeFile(path.join(out,'generation.json'),JSON.stringify({status:generated.status,usesOriginalMethod:used,usage:ai.usage,usedFallback:ai.usedFallback,error:ai.error},null,2));
  if(used){beats[2].h5Html=ai.h5Html;await fs.writeFile(path.join(out,'generated.h5.html'),ai.h5Html);}
}
const records=[];
for(const [aspect,name] of [['16:9','wide'],['9:16','portrait']] as const) {
  const {project:p}=await(await post('projects',{...project,aspectRatio:aspect,beats})).json();
  assert(p);
  const blocked=await post('export-html',{projectId:p.id});assert.equal(blocked.status,422);
  const r=await post('projects/review',{projectId:p.id,revision:p.revision,confirmed:true}),review=await r.json();
  const entry={name,id:p.id,blocked:blocked.status,review:r.status,issues:review.issues,methods:['variables','loop','terminal','python'],durations:beats.map(b=>b.durationMs),exports:[] as string[]};
  records.push(entry);await fs.writeFile(path.join(out,'chapter.json'),JSON.stringify(records,null,2));assert.equal(r.status,200,JSON.stringify(review.issues));
  for(const ext of ['html','pdf']){
    const res=await post('export-'+ext,{projectId:p.id});assert.equal(res.status,200,res.ok?'':await res.text());
    await fs.writeFile(path.join(out,'chapter-'+name+'.'+ext),Buffer.from(await res.arrayBuffer()));entry.exports.push(ext);
    await fs.writeFile(path.join(out,'chapter.json'),JSON.stringify(records,null,2));
  }
}
