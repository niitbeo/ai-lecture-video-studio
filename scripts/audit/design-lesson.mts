import {strict as assert} from 'node:assert';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';
import {extractText} from 'unpdf';
import {compileProjectSubtitles} from '../../src/core/openapi-spec.ts';
import {createStarterReelProject} from '../../src/core/video-dsl.ts';

const port=3199;
const base='http://127.0.0.1:'+port, out=path.resolve(import.meta.dirname,'../../docs/full-audit-2026-12-11/subject-plugins-2026-12-12/design');
const stage=await fs.realpath(process.env.LECTURE_AUDIT_STAGE ?? '');
assert(stage.startsWith('/private/tmp/lecture-design-runtime.'));
const pid=execFileSync('lsof',['-nP','-iTCP:'+port,'-sTCP:LISTEN','-t'],{encoding:'utf8'}).trim();
assert(execFileSync('lsof',['-a','-p',pid,'-d','cwd','-Fn'],{encoding:'utf8'}).split('\n').includes('n'+stage));
const title='Kiểm tra độ tương phản chữ và nền theo WCAG';
const narration='Xét chữ xanh trên nền trắng. Tỷ lệ tương phản thấp hơn bốn phẩy năm một chút. Cặp màu này chỉ đạt mức AA cho chữ lớn. Với chữ đen trên nền trắng, tỷ lệ tương phản là hai mươi mốt trên một.';
const text=title+'. Chữ #00848a trên nền #fff. Chữ #000 trên nền #fff. Tỷ lệ lần lượt bằng 4,4991953398:1 và 21:1. '+narration;
const filename='Đối chiếu màu.txt';
const post=(r:string,b:unknown)=>fetch(base+'/api/'+r,{method:'POST',headers:{'Content-Type':'application/json',origin:base},body:JSON.stringify(b),signal:AbortSignal.timeout(360000)});
const evidence:Record<string,unknown>={source:text};
const save=()=>fs.writeFile(path.join(out,'studio.json'),JSON.stringify(evidence,null,2));
const files=new FormData();files.append('files',new Blob([text],{type:'text/plain'}),filename);
const ingested=await fetch(base+'/api/ingest',{method:'POST',headers:{origin:base},body:files});assert.equal(ingested.status,200);const {assets}=await ingested.json();
const voice=await(await post('tts',{mode:'single-beat',text:narration,voiceId:'vieneu:Hải Đăng',speechRate:.82})).json();assert(voice.audioId,JSON.stringify(voice));const starter=createStarterReelProject();
const beat={...starter.beats[0],title,narration,id:'design-study',sourceAnchor:'Tương phản văn bản',sourceRef:filename,sourceExcerpt:text,diagramLabels:[],visualMode:'h5-scene',durationMs:voice.durationMs,audioId:voice.audioId,audioUrl:voice.audioUrl};
const draft={...starter,assets,title,domain:'Thiết kế đồ họa',aspectRatio:'9:16',themeId:'midnight-tech',beats:[beat],voiceId:'vieneu:Hải Đăng',speechRate:.82,groundingMode:'strict-source',brandKit:{...starter.brandKit,enabled:false}};
const {project}=await(await post('projects',draft)).json();
if (process.argv.includes('--generate')) {
  const response = await post('generate-h5', {mode:'single',projectId:project.id,beatId:beat.id});
  const result = await response.json();
  const details = {status:response.status,error:result.error,usage:result.usage,usedFallback:result.usedFallback};
  await fs.writeFile(path.join(out,'generation.json'),JSON.stringify(details,null,2));
  assert.equal(response.status,200,result.error);
  assert.match(result.h5Html,/DesignViz\s*\.\s*wcagContrast\s*\(/);
  await fs.writeFile(path.join(out,'generated.h5.html'),result.h5Html);
  const review = await post('projects/review',{projectId:project.id,revision:result.project.revision,confirmed:true});
  const outcome=await review.json();
  await fs.writeFile(path.join(out,'generated-review.json'),JSON.stringify({status:review.status,issues:outcome.issues,simulated:true},null,2));
  assert.equal(review.status,200,JSON.stringify(outcome.issues));
  const exported = await post('export-html',{projectId:project.id});
  assert.equal(exported.status,200);
  const filename = path.join(out,'generated-lms.html');
  await fs.writeFile(filename,Buffer.from(await exported.arrayBuffer()));
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const page = await browser.newPage({viewport:{width:390,height:780},offline:true});
    await page.goto('file://'+filename);
    const ratios = page.frameLocator('iframe.scene-layer').locator('[data-wcag-ratio]');
    await ratios.first().waitFor();
    assert.deepEqual((await ratios.allTextContents()).sort(),['21.00:1','< 4.50:1']);
    await page.locator('.big-play-btn').click();
    await page.evaluate(ms=>(window as any).__LMS_PLAYER__.seekGlobal(ms,true),voice.durationMs*0.8);
    await page.screenshot({path:path.join(out,'generated-lms.png')});
  } finally {await browser.close();}
  process.exit(0);
}
const pairs=[{fg:'#00848a',bg:'#fff',label:'Màu chữ trong học liệu',sample:'Văn bản thường'},{fg:'#000',bg:'#fff',label:'Mốc đen và trắng',sample:'Văn bản thường'}];
const scene=(data:typeof pairs)=>'<!doctype html><html lang="vi"><meta charset="utf-8"><style>body{margin:0}.h5-stage{height:100vh;box-sizing:border-box;padding:7vh 5vw 16vh;display:grid;grid-template-rows:auto minmax(0,1fr);gap:4vh}.h5-stage h1{font:700 28px system-ui;margin:0}#sim{min-width:0;min-height:0}</style><body><main class="h5-stage"><h1>Tương phản của hai cặp màu</h1><div id="sim"></div></main><script>const v=DesignViz.wcagContrast("#sim",{pairs:'+JSON.stringify(data)+'});window.__seek=p=>v.setProgress(p);window.__seek(0);</script></body></html>';
const good=scene(pairs);
const reviewedProject=(await(await post('projects',{...project,beats:[{...beat,h5Html:good}]})).json()).project;
const wrong=(await(await post('projects',{...draft,beats:[{...beat,h5Html:scene([{...pairs[0],fg:'#01848a'},pairs[1]])}]})).json()).project;
const rejected=await post('projects/review',{projectId:wrong.id,revision:wrong.revision,confirmed:true});
evidence.wrong=await rejected.json();await save();assert.equal(rejected.status,422);assert(JSON.stringify(evidence.wrong).includes('không khớp cặp màu'));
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
    if(ext==='pdf'){const pdf=await extractText(new Uint8Array(bytes),{mergePages:true});assert(pdf.text.includes('WCAG'));assert(pdf.text.includes(filename));evidence['pdfPages-'+prefix]=pdf.totalPages;}
  }
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({viewport:{width,height},offline:true});const remote:string[]=[];
    page.on('request',req=>{if(/^https?:/.test(req.url()))remote.push(req.url());});
    await page.goto('file://'+path.join(out,prefix+'.html'));const f=page.frameLocator('iframe.scene-layer');
    const status=f.locator('[data-wcag-ratio]');await status.first().waitFor();await page.locator('.big-play-btn').click();
    const states=[];
    for(const fraction of [.99,.02,.5,.99]){
      await page.evaluate(ms=>(window as any).__LMS_PLAYER__.seekGlobal(ms,true),voice.durationMs*fraction);
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      const ratios=await status.allTextContents();assert.deepEqual(ratios,['< 4.50:1','21.00:1']);
      const ink=await f.locator('[data-design-pair]').evaluateAll(els=>els.map(el=>[getComputedStyle(el.lastElementChild!).color,getComputedStyle(el).backgroundColor]));
      assert.deepEqual(ink,[['rgb(0, 132, 138)','rgb(255, 255, 255)'],['rgb(0, 0, 0)','rgb(255, 255, 255)']]);states.push({fraction,ratios,ink});
    }
    const fill = await f.locator('#sim').evaluate(el=>el.firstElementChild!.getBoundingClientRect().height/el.getBoundingClientRect().height);
    assert(fill>=0.95,'Khung màu chưa dùng đủ chiều cao: '+fill);
    assert.deepEqual(remote,[]);evidence['offline-'+prefix]={states,remote,fill};await page.screenshot({path:path.join(out,'offline-'+prefix+'.png')});await save();
  }finally{await browser.close();}
}
