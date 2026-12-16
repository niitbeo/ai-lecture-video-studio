import {strict as assert} from 'node:assert';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';
import {extractText} from 'unpdf';
import {compileProjectSubtitles} from '../../src/core/openapi-spec.ts';
import {createStarterReelProject} from '../../src/core/video-dsl.ts';

const port=3199;
const base='http://127.0.0.1:'+port, out=path.resolve(import.meta.dirname,'../../docs/full-audit-2026-12-11/subject-plugins-2026-12-12/bezier');
const stage=await fs.realpath(process.env.LECTURE_AUDIT_STAGE ?? '');
assert(stage.startsWith('/private/tmp/lecture-bezier-runtime.'));
const pid=execFileSync('lsof',['-nP','-iTCP:'+port,'-sTCP:LISTEN','-t'],{encoding:'utf8'}).trim();
assert(execFileSync('lsof',['-a','-p',pid,'-d','cwd','-Fn'],{encoding:'utf8'}).split('\n').includes('n'+stage));
const title='Đường Bézier bậc ba và phép nội suy De Casteljau';
const narration='Quan sát đường Bézier bậc ba trong hệ tọa độ Đề-các. Điểm đầu nằm ở gốc, điểm cuối nằm trên trục hoành. Hai điểm điều khiển ở cùng độ cao sáu đơn vị. Khi tham số bằng một nửa, đường cong đi qua điểm có hoành độ bốn và tung độ bốn phẩy năm. Hãy thay đổi tham số để theo dõi vị trí điểm trên đường cong.';
const text=title+'. P0=(0,0), P1=(0,6), P2=(8,6), P3=(8,0). B(0.25)=(1.25,3.375). B(0.5)=(4,4.5). '+narration;
const filename='Nội suy Bézier.txt';
const post=(r:string,b:unknown)=>fetch(base+'/api/'+r,{method:'POST',headers:{'Content-Type':'application/json',origin:base},body:JSON.stringify(b),signal:AbortSignal.timeout(360000)});
const evidence:Record<string,unknown>={source:text};
const save=()=>fs.writeFile(path.join(out,'studio.json'),JSON.stringify(evidence,null,2));
const files=new FormData();files.append('files',new Blob([text],{type:'text/plain'}),filename);
const ingested=await fetch(base+'/api/ingest',{method:'POST',headers:{origin:base},body:files});assert.equal(ingested.status,200);const {assets}=await ingested.json();
const voice=await(await post('tts',{mode:'single-beat',text:narration,voiceId:'vieneu:Hải Đăng',speechRate:.82})).json();assert(voice.audioId,JSON.stringify(voice));const starter=createStarterReelProject();
const beat={...starter.beats[0],title,narration,id:'bezier-study',sourceAnchor:'Đường Bézier bậc ba',sourceRef:filename,sourceExcerpt:text,diagramLabels:[],visualMode:'h5-scene',durationMs:voice.durationMs,audioId:voice.audioId,audioUrl:voice.audioUrl};
const draft={...starter,assets,title,domain:'Thiết kế đồ họa',aspectRatio:'9:16',themeId:'midnight-tech',beats:[beat],voiceId:'vieneu:Hải Đăng',speechRate:.82,groundingMode:'strict-source',brandKit:{...starter.brandKit,enabled:false}};
const {project}=await(await post('projects',draft)).json();
const points=[[0,0],[0,6],[8,6],[8,0]];
const dataHtml=(data:number[][])=>'<!doctype html><html lang="vi"><meta charset="utf-8"><style>body{margin:0}.h5-stage{height:100vh;box-sizing:border-box;padding:5vh 6vw 15vh;display:grid;grid-template-rows:auto minmax(0,1fr);gap:3vh}h1{font:700 28px system-ui}#sim{min-width:0;min-height:0}</style><body data-stage-mode="fixed"><main class="h5-stage"><h1>Nội suy đường Bézier bậc ba</h1><div id="sim"></div></main><script>const viz=DesignViz.bezierLab("#sim",{points:'+JSON.stringify(data)+',coordinateSystem:"cartesian",interactive:true});window.__seek=p=>viz.setProgress(p);window.__seek(0);</script></body></html>';
let good=dataHtml(points),reviewedProject=project;
if(process.argv.includes('--generate')){
  const response=await post('generate-h5',{mode:'single',projectId:project.id,beatId:beat.id,customInstruction:'Dùng DesignViz.bezierLab với interactive:true và coordinateSystem:"cartesian". Người học kéo thanh t của thư viện. Vùng kết quả B(t) do thư viện tính.'});
  const result=await response.json();
  await fs.writeFile(path.join(out,'generation.json'),JSON.stringify({status:response.status,usage:result.usage,usedFallback:result.usedFallback,error:result.error},null,2));
  assert.equal(response.status,200,result.error);assert.match(result.h5Html,/DesignViz\.bezierLab/);
  good=result.h5Html;reviewedProject=result.project;
  await fs.writeFile(path.join(out,'generated.h5.html'),good);
} else {
  if(process.argv.includes('--reuse'))good=await fs.readFile(path.join(out,'generated.h5.html'),'utf8');
  reviewedProject=(await(await post('projects',{...project,beats:[{...beat,h5Html:good}]})).json()).project;
}
for(const variant of [
  {id:'wrongControl',html:dataHtml([[0,0],[0,8],[8,6],[8,0]]),speech:narration,issue:'không khớp học liệu'},
  {id:'wrongClaim',html:good,speech:narration+' B(0.5)=(4,6).',issue:'Theo các điểm điều khiển'}
]){
  const wrong=(await(await post('projects',{...draft,beats:[{...beat,narration:variant.speech,h5Html:variant.html}]})).json()).project;
  const res=await post('projects/review',{projectId:wrong.id,revision:wrong.revision,confirmed:true});
  const detail=await res.json();evidence[variant.id]={status:res.status,issues:detail.issues};await save();assert.equal(res.status,422);assert(JSON.stringify(detail).includes(variant.issue),JSON.stringify(detail));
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
    if(ext==='pdf'){const pdf=await extractText(new Uint8Array(bytes),{mergePages:true});assert(pdf.text.includes('Bézier'));assert(pdf.text.includes(filename));evidence['pdfPages-'+prefix]=pdf.totalPages;}
  }
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({viewport:{width,height},offline:true});const remote:string[]=[];
    page.on('request',req=>{if(/^https?:/.test(req.url()))remote.push(req.url());});
    await page.goto('file://'+path.join(out,prefix+'.html'));const f=page.frameLocator('iframe.scene-layer');
    const status=f.locator('[data-bezier-result]');await status.waitFor();assert.equal(await page.locator('.big-play-btn').evaluate(el=>getComputedStyle(el).pointerEvents),'none');
    await page.evaluate(ms=>(window as any).__LMS_PLAYER__.seekGlobal(ms,true),voice.durationMs*0.6);
    const slider=f.locator('input[type="range"]').first();
    const seen=[];
    await slider.focus();await slider.press('Home');
    assert.match(await status.innerText(),/B\(t\) = \(0, 0\)/);
    await slider.press('End');assert.match(await status.innerText(),/B\(t\) = \(8, 0\)/);
    for(const t of [.25,.5]){
      await slider.fill(String(t));
      const displayed=await status.innerText();
      assert(displayed.includes(t===.25?'(1.25, 3.375)':'(4, 4.5)'),displayed);
      await page.evaluate(ms=>(window as any).__LMS_PLAYER__.seekGlobal(ms,true),voice.durationMs*.25);
      assert.equal(await status.innerText(),displayed);
      seen.push({t,displayed});
    }
    await page.screenshot({path:path.join(out,'offline-'+prefix+'.png')});
    await f.getByRole('button',{name:/Đặt lại/i}).first().press('Enter');
    assert.match(await status.innerText(),/B\(t\) = \(0, 0\)/);
    assert.deepEqual(remote,[]);evidence['offline-'+prefix]={seen,remote,reset:true,projectId:item.id};await save();
  }finally{await browser.close();}
}
