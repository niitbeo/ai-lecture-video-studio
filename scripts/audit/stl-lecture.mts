import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';
import {createStarterReelProject} from '../../src/core/video-dsl.ts';

const base='http://127.0.0.1:3199';
const stage=(await fs.readFile('/private/tmp/lecture-stl-runtime-path','utf8')).trim();
assert(stage.startsWith('/private/tmp/lecture-stl-runtime.'));
const pid=execFileSync('lsof',['-nP','-iTCP:3199','-sTCP:LISTEN','-t'],{encoding:'utf8'}).trim();
assert(execFileSync('lsof',['-a','-p',pid,'-d','cwd','-Fn'],{encoding:'utf8'}).split('\n').includes('n'+stage));
const out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/stl');
const title='Thể tích khối kín từ tệp STL';
const narration='Khối hộp có ba kích thước là hai, ba và bốn đơn vị. Để tính thể tích, ta kiểm tra các mặt đã ghép kín, rồi nhân ba kích thước với nhau. Kết quả là hai mươi bốn đơn vị khối.';
const text=title+'. '+narration+' Tệp STL biểu diễn hình hộp chữ nhật khép kín. V = 24 đơn vị khối, kích thước 2 × 3 × 4.';
const post=(route:string,body:object)=>fetch(base+'/api/'+route,{method:'POST',headers:{origin:base,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(180000)});
async function upload(route:string,field:string,file:string,content:BlobPart){
  const form=new FormData();form.append(field,new Blob([content],{type:'text/plain'}),file);
  const res=await fetch(base+'/api/'+route,{method:'POST',headers:{origin:base},body:form});
  const body=await res.json();assert.equal(res.status,200,JSON.stringify(body));return body;
}
const filename='Khối hộp STL.txt';
const {assets}=await upload('ingest','files',filename,text);
async function model(filename:string){return upload('assets-3d','model',filename,new Uint8Array(await fs.readFile(path.join(out,filename))));}
const ascii=await model('box-ascii.stl'),binary=await model('box-binary.stl');
const open=await model('box-open.stl'),invalid=await model('box-corrupt.stl');
const original=await fs.readFile(path.join(out,'box-ascii.stl'),'utf8');
const scaled=await upload('assets-3d','model','box-short.stl',original.replace(/(vertex [^ ]+ [^ ]+ )4/g,(_,prefix)=>prefix+'2'));
const voice=await(await post('tts',{mode:'single-beat',text:narration,voiceId:'vieneu:Hải Đăng',speechRate:.95})).json();
assert(voice.audioId,JSON.stringify(voice));
const starter=createStarterReelProject();
function scene(url:string) {
  return '<!doctype html><html lang="vi"><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;background:#fbfaf7;color:#14212c;font:18px system-ui}.h5-stage{padding:3vh 4vw 14vh;height:100vh;display:grid;grid-template-rows:auto minmax(0,1fr) auto;gap:2vh}h1,p{margin:0}h1{font-size:clamp(20px,4vmin,36px)}#model{min-height:0;border-radius:8px}</style><body data-stage-mode="fixed"><main class="h5-stage"><h1>Thể tích khối hộp</h1><div id="model"></div><p>2 × 3 × 4 = 24 đơn vị khối</p></main><script>const viz=ThreeViz.loadModel("#model",{url:'+JSON.stringify(url)+',ext:"stl",title:"Khối hộp STL",preset:"line-art"});window.__seek=p=>viz.setProgress(p);window.__seek(0);</script></body></html>';
}
const results=[];
for (const [name,aspect,asset] of [['invalid','9:16',invalid],['open','9:16',open],['scaled','16:9',scaled],['wrong-claim','9:16',ascii],['portrait','9:16',ascii],['wide','16:9',binary]] as const){
  const beat={...starter.beats[0],id:'stl-box',title,narration,visualMode:'h5-scene',diagramLabels:[],sourceRef:filename,sourceExcerpt:text,sourceAnchor:title,audioId:voice.audioId,audioUrl:voice.audioUrl,durationMs:voice.durationMs,h5Html:name==='wrong-claim'?scene(asset.url).replace('2 × 3 × 4 = 24 đơn vị khối','V = 42 đơn vị khối'):scene(asset.url)};
  const draft={...starter,assets,title,domain:'Kiến trúc',aspectRatio:aspect,beats:[beat],groundingMode:'strict-source',brandKit:{...starter.brandKit,enabled:false}};
  const created=await(await post('projects',draft)).json();
  const {project}=created;assert(project,JSON.stringify(created));
  const before=(await post('export-html',{projectId:project.id})).status;assert.equal(before,422);
  const review=await post('projects/review',{projectId:project.id,revision:project.revision,confirmed:true});
  const reviewed=await review.json();
  const row={name,before,reviewStatus:review.status,issues:reviewed.issues?.map((i:any)=>i.code),remote:[] as string[],durationMs:voice.durationMs,offlineFrames:[] as number[]};results.push(row);
  await fs.writeFile(path.join(out,'studio.json'),JSON.stringify(results,null,2));
  if(name==='invalid' || name==='open' || name==='scaled' || name==='wrong-claim'){assert.equal(review.status,422);assert(row.issues?.includes(name==='invalid'?'MODEL_3D_RENDER_ERROR':'VENDOR_CONTRACT_ERROR'),JSON.stringify(reviewed.issues));continue;}
  assert.equal(review.status,200,JSON.stringify(reviewed.issues));
  const html=await post('export-html',{projectId:project.id});assert.equal(html.status,200,html.ok?'':await html.text());
  const file=path.join(out,name+'.html');await fs.writeFile(file,await html.text());
  for(const ext of ['pdf','mp4']){
    const exported=await post('export-'+ext,{projectId:project.id,fps:24});
    assert.equal(exported.status,200,exported.ok?'':await exported.text());
    const bytes=Buffer.from(await exported.arrayBuffer());await fs.writeFile(path.join(out,name+'.'+ext),bytes);
    Object.assign(row,{[ext]:bytes.length});
  }
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage({viewport:name==='wide'?{width:960,height:540}:{width:360,height:640},offline:true});
    page.on('request',r=>{if(/^https?:/.test(r.url()))row.remote.push(r.url());});
    await page.goto('file://'+file);
    const model=page.frameLocator('iframe.scene-layer').locator('[data-three-model-status="ready"] canvas[data-engine]');
    await model.waitFor({state:'visible'});
    for(const t of [0,.5,1,.25]){
      await page.evaluate(ms=>(window as any).__LMS_PLAYER__.seekGlobal(ms,true),Math.min(voice.durationMs-1,voice.durationMs*t));
      await model.waitFor({state:'visible'});row.offlineFrames.push(t);
    }
    const stageLayout=await model.evaluate(el=>({canvas:el.getBoundingClientRect().height,viewport:innerHeight}));
    if(name==='portrait') assert(stageLayout.canvas>=stageLayout.viewport*.5,JSON.stringify(stageLayout));
    Object.assign(row,{stageLayout});
    await page.screenshot({path:path.join(out,name+'-lesson.png')});
    assert.deepEqual(row.remote,[]);
  }finally{await browser.close();}
  await fs.writeFile(path.join(out,'studio.json'),JSON.stringify(results,null,2));
}
