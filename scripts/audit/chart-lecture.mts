import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createStarterReelProject} from '../../src/core/video-dsl.ts';

const stage=(await fs.readFile('/private/tmp/lecture-chart-runtime-path','utf8')).trim();
assert(stage.startsWith('/private/tmp/lecture-chart-runtime.'));
const pid=execFileSync('lsof',['-nP','-iTCP:3199','-sTCP:LISTEN','-t'],{encoding:'utf8'}).trim();
assert(execFileSync('lsof',['-a','-p',pid,'-d','cwd','-Fn'],{encoding:'utf8'}).split('\n').includes('n'+stage));
const out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/chart');
const base='http://127.0.0.1:3199';
const post=(r:string,b:object)=>fetch(base+'/api/'+r,{method:'POST',headers:{origin:base,'Content-Type':'application/json'},body:JSON.stringify(b),signal:AbortSignal.timeout(420000)});
async function upload(r:string,field:string,name:string,data:BlobPart){
  const form=new FormData();form.append(field,new Blob([data]),name);
  const res=await fetch(base+'/api/'+r,{method:'POST',headers:{origin:base},body:form});
  const val=await res.json();assert.equal(res.status,200,JSON.stringify(val));return val;
}
const title='Sai lệch cảm biến qua bốn mốc đo';
const narration='Cảm biến ghi nhận sai lệch tại bốn mốc. Ở mốc A, sai lệch âm. Mốc B chưa có số đo. Mốc C có số đo bằng không. Đường biểu diễn phải để trống mốc B và giữ lại điểm C. Tại mốc D, sai lệch dương.';
const table='Mốc đo | Số đo | Đơn vị\nA | -0,025 | mV\nB | chưa đo | mV\nC | 0 | mV\nD | 2,75 | mV';
const text=title+'. '+narration+'\n'+table;
const filename='Quan sát cảm biến.txt';
const {assets}=await upload('ingest','files',filename,text);
const audio=await(await post('tts',{mode:'single-beat',text:narration,voiceId:'vieneu:Mai Anh',speechRate:.9})).json();
assert(audio.audioId,JSON.stringify(audio));
const starter=createStarterReelProject();
const beat={...starter.beats[0],id:'observations',title,narration,sourceRef:filename,sourceAnchor:title,sourceExcerpt:text,
 diagramLabels:[],visualMode:'h5-scene',durationMs:audio.durationMs,audioId:audio.audioId,audioUrl:audio.audioUrl};
const draft={...starter,title,assets,voiceId:'vieneu:Mai Anh',speechRate:.9,domain:'Kỹ thuật',aspectRatio:'16:9',groundingMode:'strict-source',brandKit:{...starter.brandKit,enabled:false}};
const checks=[];
for(const [name,vals,unit,expected] of [['valid',[-.025,null,0,2.75],'mV',200],['swap',[-.025,0,null,2.75],'mV',422],['wrong-unit',[-.025,null,0,2.75],'V',422]] as const){
 const opts={labels:['A','B','C','D'],data:vals,label:'Sai lệch',unit};
 const html='<!doctype html><html><body><main class="h5-stage"><h1>Sai lệch cảm biến</h1><div id="m" style="height:52vh;width:90vw"></div><p>Mốc B chưa đo. Mốc C đã đo.</p></main><script>const ch=ChartViz.line("#m",'+JSON.stringify(opts)+');window.__seek=p=>ch.setProgress(p);</script></body></html>';
 const {project}=await(await post('projects',{...draft,beats:[{...beat,h5Html:html}]})).json();
 const blocked=await post('export-html',{projectId:project.id});
 assert.equal(blocked.status,422);
 const res=await post('projects/review',{projectId:project.id,revision:project.revision,confirmed:true});
 const detail=await res.json();checks.push({name,before:422,review:res.status,issues:detail.issues});
 await fs.writeFile(path.join(out,'studio.json'),JSON.stringify(checks,null,2));assert.equal(res.status,expected,JSON.stringify(detail.issues));
 if(expected===422)assert(detail.issues.some((i:any)=>i.code==='VENDOR_CONTRACT_ERROR'));
}
const {project}=await(await post('projects',{...draft,beats:[beat]})).json();
const response=await post('generate-h5',{mode:'single',projectId:project.id,beatId:beat.id,
 customInstruction:'Dùng chính ChartViz.line("#sim",{labels:["A","B","C","D"],data:[-0.025,null,0,2.75],label:"Sai lệch",unit:"mV"}). Dành vùng chính cho biểu đồ. Sinh viên phải phân biệt khoảng trống ở B và số 0 ở C. Không nối qua B. Giữ nguyên nhãn và đơn vị ở hai khổ màn hình.'});
const generated=await response.json();
const record={status:response.status,usage:generated.usage,usedFallback:generated.usedFallback,usesChart:/ChartViz\s*\.\s*line/.test(generated.h5Html || ''),error:generated.error};
await fs.writeFile(path.join(out,'generation.json'),JSON.stringify(record,null,2));
assert.equal(response.status,200,generated.error);
assert(record.usesChart && !record.usedFallback,JSON.stringify(record));
await fs.writeFile(path.join(out,'generated.h5.html'),generated.h5Html);
for(const [aspect,name] of [['16:9','wide'],['9:16','portrait']] as const) {
 const p=aspect==='16:9'?generated.project:(await(await post('projects',{...draft,aspectRatio:aspect,beats:[{...beat,h5Html:generated.h5Html}]})).json()).project;
 const review=await post('projects/review',{projectId:p.id,revision:p.revision,confirmed:true});
 const result=await review.json();checks.push({name,projectId:p.id,durationMs:audio.durationMs,review:review.status,issues:result.issues});
 await fs.writeFile(path.join(out,'studio.json'),JSON.stringify(checks,null,2));assert.equal(review.status,200,JSON.stringify(result.issues));
}
