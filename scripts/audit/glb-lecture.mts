import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createStarterReelProject} from '../../src/core/video-dsl.ts';

const stage=(await fs.readFile('/private/tmp/lecture-glb-runtime-path','utf8')).trim();
assert(stage.startsWith('/private/tmp/lecture-glb-runtime.'));
const pid=execFileSync('lsof',['-nP','-iTCP:3199','-sTCP:LISTEN','-t'],{encoding:'utf8'}).trim();
assert(execFileSync('lsof',['-a','-p',pid,'-d','cwd','-Fn'],{encoding:'utf8'}).split('\n').includes('n'+stage));
const out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/glb');
const base='http://127.0.0.1:3199';
const post=(r:string,b:object)=>fetch(base+'/api/'+r,{method:'POST',headers:{origin:base,'Content-Type':'application/json'},body:JSON.stringify(b),signal:AbortSignal.timeout(420000)});
async function upload(r:string,field:string,name:string,data:BlobPart){
  const form=new FormData();form.append(field,new Blob([data]),name);
  const res=await fetch(base+'/api/'+r,{method:'POST',headers:{origin:base},body:form});
  const val=await res.json();assert.equal(res.status,200,JSON.stringify(val));return val;
}
const title='Tổng diện tích hai tấm trong tệp GLB';
const narration='Hai tấm hình chữ nhật đều rộng bốn mét và cao hai mét. Mỗi tấm gồm hai tam giác. Khi nhân chiều rộng với chiều cao, ta được diện tích tám mét vuông cho mỗi tấm. Cộng diện tích hai tấm, kết quả là mười sáu mét vuông.';
const text=title+'. '+narration+' Tấm A và B đều có kích thước 4 × 2 m. Diện tích riêng mỗi tấm là 8 m². Tổng diện tích hai tấm, S = 16 m².';
const filename='Hai tấm GLB.txt';
const {assets}=await upload('ingest','files',filename,text);
const audio=await(await post('tts',{mode:'single-beat',text:narration,voiceId:'vieneu:Hải Đăng',speechRate:.9})).json();
assert(audio.audioId,JSON.stringify(audio));
const starter=createStarterReelProject();
const beat={...starter.beats[0],id:'glb-panels',title,narration,sourceRef:filename,sourceAnchor:title,sourceExcerpt:text,
  diagramLabels:[],visualMode:'h5-scene',durationMs:audio.durationMs,audioId:audio.audioId,audioUrl:audio.audioUrl};
const draft={...starter,title,assets,domain:'Kiến trúc',aspectRatio:'16:9',groundingMode:'strict-source',brandKit:{...starter.brandKit,enabled:false}};
const table=[];
let assetUrl='';
for(const [name,file,expected] of [['index','index-invalid.glb','MODEL_3D_RENDER_ERROR'],['skin','skinned.glb','MODEL_3D_RENDER_ERROR'],
  ['missing-part','one-panel.glb','VENDOR_CONTRACT_ERROR'],['reference','panels.glb',''],['wrong-text','panels.glb','VENDOR_CONTRACT_ERROR']] as const){
  const asset=await upload('assets-3d','model',file,new Uint8Array(await fs.readFile(path.join(out,file))));
  const url='/api/assets-3d?id='+asset.id;
  const formula=name==='wrong-text'?'S = 8 m²':'S = 16 m²';
  const html='<!doctype html><html><meta charset="utf-8"><main class="h5-stage"><h1>Hai tấm chữ nhật</h1><div id="sim" style="width:94%;height:55vh"></div><p>'+formula+'</p></main><script>const viz=ThreeViz.loadModel("#sim",{url:'+JSON.stringify(url)+',ext:"glb",preset:"exploded",title:"Hai tấm"});window.__seek=p=>viz.setProgress(p);</script></html>';
  const {project}=await(await post('projects',{...draft,beats:[{...beat,h5Html:html}]})).json();assert(project);
  const blocked=(await post('export-html',{projectId:project.id})).status;
  assert.equal(blocked,422);
  const review=await post('projects/review',{projectId:project.id,revision:project.revision,confirmed:true});
  const response=await review.json();
  table.push({name,before:blocked,review:review.status,issues:response.issues});await fs.writeFile(path.join(out,'studio.json'),JSON.stringify(table,null,2));
  if(expected){assert.equal(review.status,422);assert(response.issues.some((i:any)=>i.code===expected),JSON.stringify(response.issues));}
  else{assert.equal(review.status,200,JSON.stringify(response.issues));assetUrl=url;}
}
assert(assetUrl);
const {project}=await(await post('projects',{...draft,beats:[beat]})).json();
const gen=await post('generate-h5',{mode:'single',projectId:project.id,beatId:beat.id,
  customInstruction:'Dùng ThreeViz.loadModel với đúng tài sản '+assetUrl+', ext "glb", preset "exploded". Chữ ngắn: tên “Hai tấm”, công thức “2 × (4 × 2) = 16 m²”. Dành phần chính cho khối 3D và giữ đủ lời đọc.'});
const result=await gen.json();
const record={status:gen.status,usage:result.usage,usedFallback:result.usedFallback,usesFile:result.h5Html?.includes(assetUrl),error:result.error};
await fs.writeFile(path.join(out,'generation.json'),JSON.stringify(record,null,2));
assert.equal(gen.status,200,result.error);assert(record.usesFile && !record.usedFallback);
await fs.writeFile(path.join(out,'generated.h5.html'),result.h5Html);
for(const [aspect,prefix] of [['16:9','wide'],['9:16','portrait']] as const){
  const p=aspect==='16:9'?result.project:(await(await post('projects',{...draft,aspectRatio:aspect,beats:[{...beat,h5Html:result.h5Html}]})).json()).project;
  const approved=await post('projects/review',{projectId:p.id,revision:p.revision,confirmed:true});
  const details=await approved.json();assert.equal(approved.status,200,JSON.stringify(details.issues));
  table.push({name:prefix,review:200,durationMs:audio.durationMs,projectId:p.id});
  for(const ext of ['html','pdf','mp4']){
    const exp=await post('export-'+ext,{projectId:p.id,fps:24});assert.equal(exp.status,200,exp.ok?'':await exp.text());
    await fs.writeFile(path.join(out,prefix+'.'+ext),Buffer.from(await exp.arrayBuffer()));
  }
  await fs.writeFile(path.join(out,'studio.json'),JSON.stringify(table,null,2));
}
