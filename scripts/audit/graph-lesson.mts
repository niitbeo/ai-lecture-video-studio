import {strict as assert} from 'node:assert';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';
import {extractText} from 'unpdf';
import {compileProjectSubtitles} from '../../src/core/openapi-spec.ts';
import {createStarterReelProject} from '../../src/core/video-dsl.ts';

const port=3199;
const base='http://127.0.0.1:'+port, out=path.resolve(import.meta.dirname,'../../docs/full-audit-2026-12-11/subject-plugins-2026-12-12/graph');
const stage=await fs.realpath(process.env.LECTURE_AUDIT_STAGE ?? '');
assert(stage.startsWith('/private/tmp/lecture-graph-runtime.'));
const pid=execFileSync('lsof',['-nP','-iTCP:'+port,'-sTCP:LISTEN','-t'],{encoding:'utf8'}).trim();
assert(execFileSync('lsof',['-a','-p',pid,'-d','cwd','-Fn'],{encoding:'utf8'}).split('\n').includes('n'+stage));
const title='Dijkstra trên đồ thị có hướng';
const narration='Thuật toán Dijkstra xuất phát từ đỉnh A. Đi thẳng từ A đến B tốn năm đơn vị. Qua C, ta chỉ tốn một cộng một bằng hai. Từ B đến D tốn thêm hai, nên đường đi qua C rồi B đến D có tổng chi phí bằng bốn. Không có đường từ A đến X.';
const text=title+'. Xuất phát từ đỉnh A.\nĐỉnh: D, C, B, A, X\nCạnh: (A,B,5); (A,C,1); (C,B,1); (B,D,2); (C,D,9)\n'+narration+' Khoảng cách từ A: A = 0, C = 1, B = 2, D = 4, X = ∞.';
const filename='Đồ thị.txt';
const post=(r:string,b:unknown)=>fetch(base+'/api/'+r,{method:'POST',headers:{'Content-Type':'application/json',origin:base},body:JSON.stringify(b),signal:AbortSignal.timeout(360000)});
const evidence:Record<string,unknown>={source:text};
const save=()=>fs.writeFile(path.join(out,'studio.json'),JSON.stringify(evidence,null,2));
const files=new FormData();files.append('files',new Blob([text],{type:'text/plain'}),filename);
const ingested=await fetch(base+'/api/ingest',{method:'POST',headers:{origin:base},body:files});assert.equal(ingested.status,200);const {assets}=await ingested.json();
const voice=await(await post('tts',{mode:'single-beat',text:narration,voiceId:'vieneu:Hải Đăng',speechRate:.82})).json();assert(voice.audioId,JSON.stringify(voice));const starter=createStarterReelProject();
const beat={...starter.beats[0],title,narration,id:'graph-study',sourceAnchor:'Dijkstra',sourceRef:filename,sourceExcerpt:text,diagramLabels:[],visualMode:'h5-scene',durationMs:voice.durationMs,audioId:voice.audioId,audioUrl:voice.audioUrl};
const draft={...starter,assets,title,domain:'Công nghệ thông tin',aspectRatio:'9:16',beats:[beat],voiceId:'vieneu:Hải Đăng',speechRate:.82,groundingMode:'strict-source',brandKit:{...starter.brandKit,enabled:false}};
const {project}=await(await post('projects',draft)).json();
let good:string;
let reviewedProject=project;
if(process.env.GRAPH_REUSE==='1'){
  good=await fs.readFile(path.join(out,'generated.h5.html'),'utf8');
  evidence.generation=JSON.parse(await fs.readFile(path.join(out,'generation.json'),'utf8'));
  reviewedProject=(await(await post('projects',{...project,beats:[{...beat,h5Html:good}]})).json()).project;
}else{
  const response=await post('generate-h5',{mode:'single',projectId:project.id,beatId:beat.id});
  const result=await response.json();
  evidence.generation={status:response.status,error:result.error,usage:result.usage,usedFallback:result.usedFallback};await save();
  assert.equal(response.status,200,result.error);good=result.h5Html;reviewedProject=result.project;
  assert.match(good,/AlgoViz\s*\.\s*treeGraph\s*\(/);
  await fs.writeFile(path.join(out,'generation.json'),JSON.stringify(evidence.generation,null,2));
  await fs.writeFile(path.join(out,'generated.h5.html'),good);
}
// The generated first anchor was 0.15, so the second vertex appeared during the opening words.
const reviewed=good.replace(/\{ phrase: "xuất phát từ đỉnh A", progress: 0\.15 \}/,'{ phrase: "xuất phát từ đỉnh A", progress: 0 }')
  .replace(/\{ phrase: "Đi thẳng từ A đến B", progress: 0\.38 \}/,'{ phrase: "Đi thẳng từ A đến B", progress: 0 }')
  .replace(/\{ phrase: "Qua C, ta chỉ tốn", progress: 0\.62 \}/,'{ phrase: "Qua C, ta chỉ tốn", progress: 1/3 }, { phrase: "bằng hai", progress: 2/3 }')
  .replace(/\{ phrase: "đường đi qua C rồi B đến D", progress: 0\.85 \}/,'{ phrase: "đường đi qua C rồi B đến D", progress: 2/3 }, { phrase: "phí bằng bốn", progress: 1 }');
if(reviewed!==good){
  good=reviewed;
  const saved=await post('projects',{...reviewedProject,beats:[{...beat,h5Html:good}]});
  assert.equal(saved.status,200);reviewedProject=(await saved.json()).project;
}
await fs.writeFile(path.join(out,'reviewed.h5.html'),good);
const injection='<script>window.addEventListener("DOMContentLoaded",()=>{const seek=window.__seek;window.__seek=p=>{seek?.(p);const el=document.querySelector("[data-distances]");if(el)el.textContent="B = 5";};});</script>';
const cases=[
  {id:'wrongClaim',beat:{...beat,h5Html:good,narration:narration+' Khoảng cách ngắn nhất từ A đến D là 5.'},matches:'phải bằng 4'},
  {id:'fakeResult',beat:{...beat,h5Html:good.replace(/<\/body>/i,injection+'</body>')},matches:'không khớp học liệu'},
  {id:'selfDrawn',beat:{...beat,h5Html:'<html><body><main class="h5-stage"><h1>Dijkstra</h1><svg viewBox="0 0 120 80"><line x1="10" x2="100" y1="20" y2="30" stroke="green"/></svg></main><script>window.__seek=()=>{};</script></body></html>'},matches:'AlgoViz.treeGraph'}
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
    if(ext==='pdf'){const pdf=await extractText(new Uint8Array(bytes),{mergePages:true});assert(pdf.text.includes('Dijkstra'));assert(pdf.text.includes(filename));evidence['pdfPages-'+prefix]=pdf.totalPages;}
  }
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({viewport:{width,height},offline:true});const remote:string[]=[];
    page.on('request',req=>{if(/^https?:/.test(req.url()))remote.push(req.url());});
    await page.goto('file://'+path.join(out,prefix+'.html'));const f=page.frameLocator('iframe.scene-layer');
    const status=f.locator('[data-distances]');await status.waitFor();await page.locator('.big-play-btn').click();
    const states=[];
    for(const fraction of [.99,.02,.5,.99]){
      await page.evaluate(ms=>(window as any).__LMS_PLAYER__.seekGlobal(ms,true),voice.durationMs*fraction);
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      states.push({result:await status.textContent(),order:await f.locator('[data-visit-order]').textContent()});
    }
    assert.deepEqual(states[0],states[3]);assert.notDeepEqual(states[1],states[3]);
    assert.equal(states[1].order,'Thứ tự duyệt: A');
    assert(states[2].result?.includes('B = 2') && states[2].result?.includes('D = …'),JSON.stringify(states));
    assert.match(states[3].order||'',/A → C → B → D/);
    for(const term of ['A = 0','B = 2','C = 1','D = 4','X = ∞'])assert(states[3].result?.includes(term));
    assert.deepEqual(remote,[]);
    const gap=await status.evaluate(el=>{
      const order=document.querySelector('[data-visit-order]')!;
      const bottoms=Array.from(document.querySelectorAll('[data-node-id]'),n=>n.getBoundingClientRect().bottom);
      return order.getBoundingClientRect().top-Math.max(...bottoms);
    });
    assert(gap>=3,'Node overlaps order: '+gap);
    evidence['offline-'+prefix]={states,remote,nodeToOrderGap:gap};await page.screenshot({path:path.join(out,'offline-'+prefix+'.png')});await save();
  }finally{await browser.close();}
}
