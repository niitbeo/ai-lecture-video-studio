import {strict as assert} from 'node:assert';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';
import {extractText} from 'unpdf';
import {compileProjectSubtitles} from '../../src/core/openapi-spec.ts';
import {createStarterReelProject} from '../../src/core/video-dsl.ts';

const port=Number(process.env.PLANE_AUDIT_PORT || 3198);assert(Number.isInteger(port) && port>=3190 && port<=3199);
const base='http://127.0.0.1:'+port, out=path.resolve(import.meta.dirname,'../../docs/full-audit-2026-12-11/subject-plugins-2026-12-12/planes');
const stage=await fs.realpath(process.env.LECTURE_AUDIT_STAGE ?? '');
assert(/^\/private\/tmp\/lecture-planes-(?:release|multi)\.[A-Za-z0-9]+$/.test(stage));
const pid=execFileSync('lsof',['-nP','-iTCP:'+port,'-sTCP:LISTEN','-t'],{encoding:'utf8'}).trim();
assert(execFileSync('lsof',['-a','-p',pid,'-d','cwd','-Fn'],{encoding:'utf8'}).split('\n').includes('n'+stage));
const title='Hình học giải tích · Hình chiếu vuông góc lên mặt phẳng nghiêng';
const narration='Từ điểm M, ta hạ đường vuông góc đến mặt phẳng đi qua A, B, C. Ba giao điểm trên ba trục đều có tọa độ khác không bằng sáu. Vì thế mặt phẳng có phương trình x cộng y cộng z bằng sáu. Một vectơ pháp tuyến có cả ba thành phần bằng một. Tại M, tổng ba tọa độ bằng mười hai. Đi ngược chiều pháp tuyến, mỗi tọa độ giảm hai đơn vị, ta gặp mặt phẳng tại H. Tọa độ H lần lượt là ba, hai và một. Ta kiểm tra lại: tổng bằng sáu và đoạn M H cùng phương với pháp tuyến.';
const text=title+'\nA(6;0;0), B(0;6;0), C(0;0;6), M(5;4;3). H là hình chiếu vuông góc của M lên mặt phẳng (ABC). H(3;2;1). Phương trình (ABC): x + y + z = 6. Pháp tuyến n = (1;1;1). Tổng tọa độ của M là 12.\n'+narration;
const filename='Hình chiếu.txt';
const post=(r:string,b:unknown)=>fetch(base+'/api/'+r,{method:'POST',headers:{'Content-Type':'application/json',origin:base},body:JSON.stringify(b),signal:AbortSignal.timeout(360000)});
const evidence:Record<string,unknown>={source:text};
const save=()=>fs.writeFile(path.join(out,'studio.json'),JSON.stringify(evidence,null,2));
const files=new FormData();files.append('files',new Blob([text],{type:'text/plain'}),filename);
const ingested=await fetch(base+'/api/ingest',{method:'POST',headers:{origin:base},body:files});assert.equal(ingested.status,200);const {assets}=await ingested.json();
const voice=await(await post('tts',{mode:'single-beat',text:narration,voiceId:'vieneu:Hải Đăng',speechRate:.82})).json();assert(voice.audioId,JSON.stringify(voice));const starter=createStarterReelProject();
const beat={...starter.beats[0],title,narration,id:'plane-study',sourceAnchor:'hình chiếu vuông góc',sourceRef:filename,sourceExcerpt:text,diagramLabels:[],visualMode:'h5-scene',durationMs:voice.durationMs,audioId:voice.audioId,audioUrl:voice.audioUrl};
const draft={...starter,assets,title,domain:'Toán đại học',aspectRatio:'9:16',beats:[beat],voiceId:'vieneu:Hải Đăng',speechRate:.82,groundingMode:'strict-source',brandKit:{...starter.brandKit,enabled:false}};
const {project}=await(await post('projects',draft)).json();
let good:string;
let reviewedProject=project;
if(process.env.PLANE_REUSE_GENERATED==='1'){
  good=await fs.readFile(path.join(out,'generated.h5.html'),'utf8');
  evidence.generation=JSON.parse(await fs.readFile(path.join(out,'generation.json'),'utf8'));
  const saved=await post('projects',{...project,beats:[{...beat,h5Html:good}]});assert.equal(saved.status,200);
  reviewedProject=(await saved.json()).project;
}else{
const generation=await post('generate-h5',{mode:'single',projectId:project.id,beatId:beat.id,customInstruction:'Vẽ tam giác ABC thông qua MathViz.drawPlane3D, dùng MathViz.fitCamera3D hoặc createCamera3D chế độ orthographic, cùng một camera cho tam giác và đoạn MH. Tính H bằng MathViz.projectPointToPlane(M,MathViz.planeFromPoints(A,B,C)); dùng MathViz.drawSegment3D để vẽ MH ngay trên SVG đó, MathViz.placeLabels cho A,B,C,M,H. Giữ tam giác, đoạn MH và nhãn khi kết thúc, chỉ rõ H trong lòng tam giác. Hình lớn trong màn hình điện thoại; làm rõ hướng hạ vuông góc bằng nét chuyển động.'});
const generated=await generation.json();evidence.generation={status:generation.status,error:generated.error,usage:generated.usage};await save();assert.equal(generation.status,200,generated.error);
await fs.writeFile(path.join(out,'generation.json'),JSON.stringify(evidence.generation,null,2));
good=generated.h5Html;reviewedProject=generated.project;assert.match(good,/MathViz\s*\.\s*drawPlane3D\s*\(/);
await fs.writeFile(path.join(out,'generated.h5.html'),good);
}
// The generated example used a screen-space parallelogram for a spatial right angle.
const startMark=good.indexOf('  const pH = cam.project(H), pM = cam.project(M),');
const endMark=good.indexOf('  [[A, "#1D4ED8"]', startMark);
if(startMark>=0 && endMark>startMark){
  good=good.slice(0,startMark)+'  const ra=MathViz.drawRightAngle3D(gDrop,cam,H,M.map((x,i)=>x-H[i]),B.map((x,i)=>x-A[i]),{size:.32,stroke:"#047857",strokeWidth:2});\n'+good.slice(endMark);
  // Canonical camera arguments are yaw/pitch in radians; include axis labels when framing the figure.
  good=good.replace('azimuth: 38, elevation: 26','yaw: 38*Math.PI/180, pitch: 26*Math.PI/180')
    .replace('[A, B, C, M, H, [0, 0, 0]]','[A,B,C,M,H,[0,0,0],[7.2,0,0],[0,7.2,0],[0,0,7.2]]');
  const updated=await post('projects',{...reviewedProject,beats:[{...beat,h5Html:good}]});
  assert.equal(updated.status,200);reviewedProject=(await updated.json()).project;
}
await fs.writeFile(path.join(out,'reviewed.h5.html'),good);
const wrongFoot=good.replace(/MathViz\s*\.\s*drawSegment3D\s*\(/g,'((host,cam,a,b,opts)=>MathViz.drawSegment3D(host,cam,a,[5,4,0],opts))(');
assert.notEqual(wrongFoot,good);
const cases=[
  {id:'missingLabels',beat:{...beat,h5Html:good.replace(/MathViz\s*\.\s*placeLabels\s*\(/g,'(()=>{})(')},matches:'mô hình ở cuối cảnh'},
  {id:'wrongSegment',beat:{...beat,h5Html:wrongFoot},matches:'mô hình ở cuối cảnh'},
  {id:'wrongClaim',beat:{...beat,h5Html:good,narration:narration+' H(5;4;0).'},matches:'chân chiếu'},
  {id:'selfDrawn',beat:{...beat,h5Html:'<!doctype html><html><body><main class="h5-stage"><h1>Hình chiếu</h1><svg viewBox="0 0 240 80"><path d="M0 40 L240 40" stroke="blue"/></svg></main><script>window.__seek=()=>{};</script></body></html>'},matches:'MathViz.drawPlane3D'},
];
for(const example of cases){
  const changed=(await(await post('projects',{...draft,beats:[example.beat]})).json()).project;
  const response=await post('projects/review',{projectId:changed.id,revision:changed.revision,confirmed:true});
  const result=await response.json();evidence[example.id]={status:response.status,issues:result.issues};await save();
  assert.equal(response.status,422);assert(JSON.stringify(result.issues).includes(example.matches),JSON.stringify(result.issues));
}
for(const ext of ['html','pdf','mp4']){
  const res=await post('export-'+ext,{projectId:project.id});assert.equal(res.status,422);evidence['beforeApproval-'+ext]=res.status;
}
const wide=(await(await post('projects',{...draft,aspectRatio:'16:9',beats:[{...beat,h5Html:good}]})).json()).project;
for(const [item,prefix,width,height] of [[reviewedProject,'lesson',390,780],[wide,'wide',960,540]] as const){
  const approve=await post('projects/review',{projectId:item.id,revision:item.revision,confirmed:true});
  const approved=await approve.json();evidence['approval-'+prefix]={status:approve.status,issues:approved.issues,simulated:true};await save();assert.equal(approve.status,200,JSON.stringify(approved.issues));
  const subtitleProof=[];
  for(const format of ['srt','vtt'] as const){
    const track=compileProjectSubtitles(item,format);
    const words=(s:string)=>s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
    const spoken=track.split('\n').filter(l=>l && l!=='WEBVTT' && !l.includes(' --> ') && !/^\d+$/.test(l)).join(' ');
    assert.equal(words(spoken),words(narration));
    await fs.writeFile(path.join(out,prefix+'.'+format),track);
    subtitleProof.push({prefix,format,cues:track.split(' --> ').length-1,durationMs:voice.durationMs,allSpokenWordsPresent:true});
  }
  evidence['subtitles-'+prefix]=subtitleProof;
  await fs.writeFile(path.join(out,'subtitles.json'),JSON.stringify([evidence['subtitles-lesson'],evidence['subtitles-wide']].filter(Boolean).flat(),null,2));
  for(const ext of ['html','pdf','mp4']){
    const res=await post('export-'+ext,{projectId:item.id,fps:24});assert.equal(res.status,200,res.ok?'':await res.text());
    const bytes=Buffer.from(await res.arrayBuffer());await fs.writeFile(path.join(out,prefix+'.'+ext),bytes);
    if(ext==='pdf'){const pdf=await extractText(new Uint8Array(bytes),{mergePages:true});assert(pdf.text.includes('pháp tuyến'));assert(pdf.text.includes(filename));evidence['pdfPages-'+prefix]=pdf.totalPages;}
  }
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({viewport:{width,height},offline:true});const remote:string[]=[];
    page.on('request',req=>{if(/^https?:/.test(req.url()))remote.push(req.url());});
    await page.goto('file://'+path.join(out,prefix+'.html'));const f=page.frameLocator('iframe.scene-layer');
    await f.locator('svg polygon').first().waitFor();await page.locator('.big-play-btn').click();
    await page.evaluate(ms=>(window as any).__LMS_PLAYER__.seekGlobal(ms,true),voice.durationMs-100);
    const svg=f.locator('svg').filter({has:f.locator('polygon')}).first();
    const bounds=await svg.evaluate(el=>({width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height,viewport:innerHeight}));
    const rendered=await svg.textContent();
    assert.deepEqual(remote,[]);
    evidence['offline-'+prefix]={rendered,remote,bounds};await page.screenshot({path:path.join(out,'offline-'+prefix+'.png')});await save();
  }finally{await browser.close();}
}
