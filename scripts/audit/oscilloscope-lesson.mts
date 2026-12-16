import {strict as assert} from 'node:assert';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';
import {extractText} from 'unpdf';
import {compileProjectSubtitles} from '../../src/core/openapi-spec.ts';
import {createStarterReelProject} from '../../src/core/video-dsl.ts';

const base='http://127.0.0.1:3196', out=path.resolve(import.meta.dirname,'../../docs/full-audit-2026-12-11/subject-plugins-2026-12-12/oscilloscope');
const stage=await fs.realpath(process.env.LECTURE_AUDIT_STAGE ?? '');
assert(stage.startsWith('/private/tmp/lecture-osc-visible.'));
const pid=execFileSync('lsof',['-nP','-iTCP:3196','-sTCP:LISTEN','-t'],{encoding:'utf8'}).trim();
assert(execFileSync('lsof',['-a','-p',pid,'-d','cwd','-Fn'],{encoding:'utf8'}).split('\n').includes('n'+stage));
const title='Điện tử đại cương · Đọc hai tín hiệu trên máy hiện sóng';
const narration='Trục ngang là thời gian, trục đứng là điện áp. Trong một giây, tín hiệu U thực hiện hai chu kỳ. Bắt đầu từ mức không, điện áp tăng đến hai vôn rồi giảm đến âm hai vôn. Khoảng thời gian giữa hai đỉnh liên tiếp là nửa giây. Bây giờ hãy quan sát kênh P trên cùng trục thời gian. Kênh này có một chu kỳ trong một giây. Trong một phần tư đầu chu kỳ, điện áp giữ ở bốn vôn. Trong ba phần tư còn lại, điện áp bằng không. Đọc thời gian ở mức cao rồi chia cho chu kỳ, ta thu được hệ số lấp đầy hai mươi lăm phần trăm.';
const table='Kênh | Dạng | Tần số (Hz) | Biên độ (V) | Offset (V) | Pha (độ) | Duty (%)\nU | sin | 2 | 2 | 0 | 0 | —\nP | PWM | 1 | 4 | 0 | 0 | 25';
const text=title+'\n'+narration+'\nCửa sổ thời gian: 1 s. Trục tung tính theo V. U là tín hiệu sin; P là xung PWM đơn cực mức thấp 0 V, mức cao 4 V.\n'+table;
const filename='Tín hiệu.txt';
const post=(r:string,b:unknown)=>fetch(base+'/api/'+r,{method:'POST',headers:{'Content-Type':'application/json',origin:base},body:JSON.stringify(b),signal:AbortSignal.timeout(360000)});
const evidence:Record<string,unknown>={source:text};
const save=()=>fs.writeFile(path.join(out,'studio.json'),JSON.stringify(evidence,null,2));
const files=new FormData();files.append('files',new Blob([text],{type:'text/plain'}),filename);
const ingested=await fetch(base+'/api/ingest',{method:'POST',headers:{origin:base},body:files});assert.equal(ingested.status,200);const {assets}=await ingested.json();
const voice=await(await post('tts',{mode:'single-beat',text:narration,voiceId:'vieneu:Hải Đăng',speechRate:.82})).json();assert(voice.audioId,JSON.stringify(voice));const starter=createStarterReelProject();
const beat={...starter.beats[0],title,narration,id:'scope-study',sourceAnchor:'tín hiệu U',sourceRef:filename,sourceExcerpt:text,diagramLabels:[],visualMode:'h5-scene',durationMs:voice.durationMs,audioId:voice.audioId,audioUrl:voice.audioUrl};
const draft={...starter,assets,title,domain:'Điện tử',aspectRatio:'9:16',beats:[beat],voiceId:'vieneu:Hải Đăng',speechRate:.82,groundingMode:'strict-source',brandKit:{...starter.brandKit,enabled:false}};
const {project}=await(await post('projects',draft)).json();
let good:string;
let reviewedProject=project;
if(process.env.SCOPE_REUSE_GENERATED==='1'){
  good=await fs.readFile(path.join(out,'generated.h5.html'),'utf8');
  evidence.generation=JSON.parse(await fs.readFile(path.join(out,'generation.json'),'utf8'));
  const saved=await post('projects',{...project,beats:[{...beat,h5Html:good}]});assert.equal(saved.status,200);
  reviewedProject=(await saved.json()).project;
}else{
const generation=await post('generate-h5',{mode:'single',projectId:project.id,beatId:beat.id,customInstruction:'Chỉ dựng một máy hiện sóng bằng PhysicsViz.oscilloscope. Sao đúng hai tên kênh U và P và dạng sóng, lấy freqHz, amp, offset, phaseDeg, dutyPct theo bảng. Dùng windowSeconds:1 và unit: "V". Khung hiển thị lớn, đặc biệt trên điện thoại. Không thêm nút điều khiển.'});
const generated=await generation.json();evidence.generation={status:generation.status,error:generated.error,usage:generated.usage};await save();assert.equal(generation.status,200,generated.error);
await fs.writeFile(path.join(out,'generation.json'),JSON.stringify(evidence.generation,null,2));
good=generated.h5Html;reviewedProject=generated.project;assert.match(good,/PhysicsViz\s*\.\s*oscilloscope\s*\(/);
await fs.writeFile(path.join(out,'generated.h5.html'),good);
}
const delayed='    tl.from("#sim", { opacity: 0, y: 12, duration: 0.35, ease: "power2.out" }, 0.12);';
if(good.includes(delayed)){
  const originalReview=await post('projects/review',{projectId:reviewedProject.id,revision:reviewedProject.revision,confirmed:true});
  const failed=await originalReview.json();evidence.delayedAxes={status:originalReview.status,issues:failed.issues};await save();
  assert.equal(originalReview.status,422);assert(JSON.stringify(failed.issues).includes('máy hiện sóng còn bị ẩn'));
  good=good.replace(delayed,'');
  const updated=await post('projects',{...reviewedProject,beats:[{...beat,h5Html:good}]});
  assert.equal(updated.status,200);reviewedProject=(await updated.json()).project;
}
await fs.writeFile(path.join(out,'reviewed.h5.html'),good);
const altered=good.replace(/PhysicsViz\s*\.\s*oscilloscope\s*\(/,'((target,opts)=>PhysicsViz.oscilloscope(target,{...opts,channels:opts.channels.map(t=>t.label==="P"?{...t,dutyPct:75}:t)}))(');
const bad=(await(await post('projects',{...draft,title:title+' · số liệu sai',beats:[{...beat,h5Html:altered}]})).json()).project;
const check=await post('projects/review',{projectId:bad.id,revision:bad.revision,confirmed:true});const reject=await check.json();evidence.altered={status:check.status,issues:reject.issues};await save();
assert.equal(check.status,422);assert(JSON.stringify(reject.issues).includes('bảng tín hiệu'),JSON.stringify(reject.issues));
for(const variant of ['narration','readout']){
  const wrong=variant==='narration'?{...beat,h5Html:good,narration:narration+' Hệ số lấp đầy bằng 75%.'}:
    {...beat,h5Html:good.replace(/PhysicsViz\s*\.\s*oscilloscope\s*\(/,'((el,opts)=>PhysicsViz.oscilloscope(el,{...opts,readout:"Duty = 75%"}))(')};
  const wrongProject=(await(await post('projects',{...draft,beats:[wrong]})).json()).project;
  const response=await post('projects/review',{projectId:wrongProject.id,revision:wrongProject.revision,confirmed:true});
  const checked=await response.json();evidence[variant]={status:response.status,issues:checked.issues};await save();
  assert.equal(response.status,422);assert(JSON.stringify(checked.issues).includes('khác 25%'),JSON.stringify(checked.issues));
}
const drawn=(await(await post('projects',{...draft,beats:[{...beat,h5Html:'<!doctype html><html><body><main class="h5-stage"><h1>Máy hiện sóng</h1><svg viewBox="0 0 240 80"><path d="M0 40 L240 40" stroke="blue"/></svg></main><script>window.__seek=()=>{};</script></body></html>'}]})).json()).project;
const fallback=await post('projects/review',{projectId:drawn.id,revision:drawn.revision,confirmed:true});const denied=await fallback.json();
evidence.selfDrawn={status:fallback.status,issues:denied.issues};await save();assert.equal(fallback.status,422);assert(JSON.stringify(denied.issues).includes('PhysicsViz.oscilloscope'));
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
    if(ext==='pdf'){const pdf=await extractText(new Uint8Array(bytes),{mergePages:true});assert(pdf.text.includes('hai chu kỳ'));assert(pdf.text.includes(filename));evidence['pdfPages-'+prefix]=pdf.totalPages;}
  }
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({viewport:{width,height},offline:true});const remote:string[]=[];
    page.on('request',req=>{if(/^https?:/.test(req.url()))remote.push(req.url());});
    await page.goto('file://'+path.join(out,prefix+'.html'));const f=page.frameLocator('iframe.scene-layer');
    await f.locator('svg[data-scope-scale]').waitFor();await page.locator('.big-play-btn').click();
    await page.evaluate(ms=>(window as any).__LMS_PLAYER__.seekGlobal(ms,true),voice.durationMs-100);
    const svg=f.locator('svg[data-scope-scale]');assert.equal(await svg.getAttribute('data-window-seconds'),'1');
    const bounds=await svg.evaluate(el=>({width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height,viewport:innerHeight}));
    if(prefix==='lesson')assert(bounds.height>=.6*bounds.viewport && bounds.height>bounds.width,JSON.stringify(bounds));
    const rendered=await svg.textContent();assert.match(rendered??'',/25%/);
    assert.deepEqual(await svg.locator('[data-scope-channel]').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('data-scope-channel')).sort()),['P','U']);
    assert.deepEqual(remote,[]);
    evidence['offline-'+prefix]={rendered,remote,bounds};await page.screenshot({path:path.join(out,'offline-'+prefix+'.png')});await save();
  }finally{await browser.close();}
}
