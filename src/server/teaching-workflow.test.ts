import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {it,expect} from 'vitest';

it('exports without mandatory approval at real routes, checks actual audio, invalidates edits and merges distinct scenes without loss',async()=>{
 const root=process.cwd(),tmp=await fs.mkdtemp(path.join(os.tmpdir(),'teaching-workflow-'));
 try {
  await fs.symlink(path.join(root,'public'),path.join(tmp,'public'),'dir');
  const script=`
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {NextRequest} from '${root}/node_modules/next/server.js';
import {createStarterReelProject} from '${root}/src/core/video-dsl.ts';
import {createProject,getProjectById,updateProject,updateProjectFromSnapshot,ProjectConflictError} from '${root}/src/server/project-repository.ts';
import {inspectLectureReadiness} from '${root}/src/server/lecture-preflight.ts';
import {closeBrowserH5Verifier} from '${root}/src/server/browser-h5-verifier.ts';
import {chromium} from '${root}/node_modules/playwright-core/index.mjs';
import {POST as review} from '${root}/src/app/api/projects/review/route.ts';
import {POST as html} from '${root}/src/app/api/export-html/route.ts';
import {POST as mp4} from '${root}/src/app/api/export-mp4/route.ts';
import {POST as pdf} from '${root}/src/app/api/export-pdf/route.ts';
const req=(url,body)=>new NextRequest('http://localhost:3100'+url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
const base=createStarterReelProject();
const beats=base.beats.slice(0,2).map((b,i)=>({...b,id:'b'+i,visualMode:'title-card',narration:'Nội dung kiểm thử '+i,sourceRef:undefined,sourceAnchor:undefined,diagramLabels:[],audioId:'fixture',durationMs:2000}));
const p=await createProject({...base,assets:[],beats,groundingMode:'open-knowledge',reviewedByTeacher:true,teacherReview:{contentHash:'forged',reviewedAt:'now'}});
assert.equal(p.reviewedByTeacher,false);
for(const handler of [html,mp4,pdf]) {
 const response=await handler(req('/api/export',{projectId:p.id}));
 assert.equal(response.status,422);
 assert.equal((await response.json()).code,'LECTURE_NOT_READY');
}
let res=await review(req('/api/projects/review',{projectId:p.id,revision:p.revision,confirmed:true}));
assert.equal(res.status,422);assert.match((await res.json()).error,/giọng đọc/);
await fs.mkdir('data/tts-cache',{recursive:true});
execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','sine=frequency=440:duration=1','-codec:a','libmp3lame','data/tts-cache/fixture.mp3']);
assert.equal((await html(req('/api/export-html',{projectId:p.id}))).status,200);
assert.equal((await getProjectById(p.id)).reviewedByTeacher,false);
res=await review(req('/api/projects/review',{projectId:p.id,revision:p.revision,confirmed:true}));
assert.equal(res.status,200);let approved=(await res.json()).project;
assert.equal(approved.reviewedByTeacher,true);assert.ok(approved.teacherReview.contentHash);
const exported=await html(req('/api/export-html',{projectId:p.id}));
assert.equal(exported.status,200);assert.equal(exported.headers.get('X-Lms-Audio-Count'),'2');
assert.ok((await exported.text()).includes('data:audio/mpeg;base64,'));
if(process.env.H5_VISUAL_REGRESSION==='1'){
 try {
  const scene=(markup,js)=>'<!doctype html><html><body><main class="h5-stage"><h1 class="h5-title">Bài tập mô hình</h1><div class="h5-body">'+markup+'</div></main><script>'+js+'</script></body></html>';
  const math=${JSON.stringify(`MathViz.renderTex('#formula', ${JSON.stringify('x = \\frac{2}{4}')});`)};
  const formula='<p id="formula" style="font-size:40px"></p>';
  const integral= ${JSON.stringify(`MathViz.renderTex('#integral', ${JSON.stringify('\\int_0^1 x\\,dx')}, {displayMode:true});`)};
  const valid=scene(formula+'<p id="integral"></p>',math+integral);
  const failingCases=[
   [scene(formula,math.replace('frac','unknowncommand')),'MATH_RENDER_ERROR'],
   [scene(formula,math+'document.querySelector("mfrac > :last-child").textContent="5";'),'MATH_RENDER_ERROR'],
   [scene(formula,math+'document.querySelector(".katex-html .mord").textContent="8";'),'MATH_RENDER_ERROR'],
   [scene('<p>Giữ trạng thái</p>','window.__seek=p=>{if(p>.5)setTimeout(()=>{throw Error("late failure")},0)};'),'JS_RUNTIME_ERROR'],
   [scene('<div id="model" style="width:90%;height:min(55vh,360px)"></div>','ThreeViz.loadModel("#model",{url:"/api/assets-3d?id=m3d_absent.obj",ext:"obj"});'),'MODEL_3D_MISSING'],
   [scene('<div id="model" style="width:90%;height:min(55vh,360px)"></div>','ThreeViz.loadModel("#model",{url:"/api/assets-3d?id=m3d_corrupt.obj",ext:"obj"});'),'MODEL_3D_RENDER_ERROR'],
  ];
  await fs.mkdir('.data/models-3d',{recursive:true});
  await fs.writeFile('.data/models-3d/m3d_corrupt.obj','# OBJ file with no surfaces\\n');
  for(const [h5Html,code]of failingCases){
   const sample=await createProject({...base,assets:[],groundingMode:'open-knowledge',aspectRatio:'9:16',beats:[{...beats[0],visualMode:'h5-scene',h5Html}]});
   const response=await review(req('/api/projects/review',{projectId:sample.id,revision:sample.revision,confirmed:true}));
   assert.equal(response.status,422,'Expected '+code+' for this scene');
   const result=await response.json();
   assert.ok(result.issues.some(issue=>issue.code===code&&issue.beatId==='b0'),JSON.stringify(result));
  }
  const scene3d=scene('<div id="model" style="width:90%;height:min(55vh,360px)"></div>','const model=ThreeViz.loadModel("#model",{url:"/api/assets-3d?id=m3d_tetra.obj&mediaToken=fixture.signature"});window.__seek=p=>model.setProgress(p);');
  await fs.writeFile('.data/models-3d/m3d_tetra.obj',['o Tetra','v 0 0 0','v 2 0 0','v 0 2 0','v 0 0 2','f 1 2 3','f 1 4 2','f 1 3 4','f 2 4 3'].join('\\n'));
  for(const h5Html of [valid,scene3d]){
   const sample=await createProject({...base,assets:[],groundingMode:'open-knowledge',aspectRatio:'9:16',beats:[{...beats[0],durationMs:14000,visualMode:'h5-scene',h5Html}]});
   assert.ok(!sample.beats[0].h5Html.includes('mediaToken='));
   const response=await review(req('/api/projects/review',{projectId:sample.id,revision:sample.revision,confirmed:true}));
   assert.equal(response.status,200,await response.text());
   const packaged=await html(req('/api/export-html',{projectId:sample.id}));
   assert.equal(packaged.status,200,packaged.status===200?'':await packaged.text());
   await fs.writeFile(h5Html===valid?'formula.html':'model.html',await packaged.text());
  }
  const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_PATH||(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':undefined),args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
   const context=await browser.newContext({offline:true,viewport:{width:540,height:960}});
   const page=await context.newPage();
   const resourceRequests=[];
   page.on('request',request=>{if(/^https?:/.test(request.url()))resourceRequests.push(request.url());});
   await page.goto('file://'+process.cwd()+'/formula.html');
   const numerator=page.frameLocator('iframe.scene-layer').locator('math mfrac mn');
   await numerator.first().waitFor({state:'attached'});
   assert.deepEqual(await numerator.allTextContents(),['2','4']);
   await page.goto('file://'+process.cwd()+'/model.html');
   await page.frameLocator('iframe.scene-layer').locator('[data-three-model-status="ready"] canvas').first().waitFor({state:'visible'});
   assert.deepEqual(resourceRequests,[]);
  }finally{await browser.close();}
 } finally { await closeBrowserH5Verifier(); }
}
res=await review(req('/api/projects/review',{projectId:p.id,revision:p.revision,confirmed:true}));assert.equal(res.status,409);
const old=structuredClone(approved),other=structuredClone(approved);
await updateProjectFromSnapshot(old,{beats:old.beats.map((b,i)=>i===0?{...b,title:'First edit'}:b)});
await updateProjectFromSnapshot(other,{beats:other.beats.map((b,i)=>i===1?{...b,title:'Second edit'}:b)});
let current=await getProjectById(p.id);
assert.equal(current.beats[0].title,'First edit');assert.equal(current.beats[1].title,'Second edit');
assert.equal(current.reviewedByTeacher,false);assert.equal(current.teacherReview,undefined);
await assert.rejects(updateProjectFromSnapshot(old,{beats:old.beats.map((b,i)=>i===0?{...b,title:'Stale same scene'}:b)}),ProjectConflictError);
await assert.rejects(updateProject(p.id,{beats:old.beats}),ProjectConflictError);
current=await updateProject(p.id,{reviewedByTeacher:true,teacherReview:approved.teacherReview});assert.equal(current.reviewedByTeacher,false);
// A changed lesson may be exported after revalidation without certifying it.
const staleExport=await html(req('/api/export-html',{projectId:p.id}));
assert.equal(staleExport.status,200);
assert.ok((await staleExport.text()).includes('First edit'));
assert.equal((await getProjectById(p.id)).reviewedByTeacher,false);
res=await review(req('/api/projects/review',{projectId:p.id,revision:current.revision,confirmed:true}));assert.equal(res.status,200);
await fs.unlink('data/tts-cache/fixture.mp3');
assert.equal((await html(req('/api/export-html',{projectId:p.id}))).status,422);
await fs.writeFile('data/tts-cache/fixture.mp3',Buffer.alloc(500,1));
assert.ok((await inspectLectureReadiness(await getProjectById(p.id))).some(i=>i.code==='AUDIO_MISSING'));
const beforeSubTranslate=await getProjectById(p.id);
const subTranslated=await updateProjectFromSnapshot(beforeSubTranslate,{subtitleMode:'bilingual',beats:beforeSubTranslate.beats.map((b,i)=>i===0?{...b,narrationEn:'English subtitle only'}:b)});
assert.equal(subTranslated.beats[0].audioId,'fixture');
const beforeSpeechEdit=await getProjectById(p.id);
const speechEdited=await updateProjectFromSnapshot(beforeSpeechEdit,{beats:beforeSpeechEdit.beats.map((b,i)=>i===0?{...b,narration:'Lời giảng mới cần giọng mới'}:b)});
assert.equal(speechEdited.beats[0].audioId,undefined);assert.equal(speechEdited.reviewedByTeacher,false);
await fs.writeFile('result.json',JSON.stringify({optionalReview:true,validHtmlExport:true,missingAudioBlocked:true,corruptAudioBlocked:true,editInvalidation:true,distinctSceneMerge:true,staleSnapshotBlocked:true}));
`;
  await fs.writeFile(path.join(tmp,'probe.mts'),script);
  await promisify(execFile)(process.execPath,['--import',path.join(root,'node_modules/tsx/dist/loader.mjs'),path.join(tmp,'probe.mts')],{cwd:tmp,env:{...process.env,TSX_TSCONFIG_PATH:path.join(root,'tsconfig.json'),DATABASE_URL:'',POSTGRES_URL:'',NETLIFY:'',NETLIFY_LOCAL:'',VERCEL:'',AWS_LAMBDA_FUNCTION_NAME:'',STUDIO_ACCESS_TOKEN:'',REDIS_URL:''},timeout:50000,maxBuffer:1024*1024});
  const result=JSON.parse(await fs.readFile(path.join(tmp,'result.json'),'utf8'));
  expect(Object.values(result).every(Boolean)).toBe(true);
 } finally {await fs.rm(tmp,{recursive:true,force:true});}
},60000);
