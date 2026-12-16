/** Run against a disposable, empty Studio copy on loopback. */
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {chromium} from 'playwright-core';
import {extractText} from 'unpdf';
import {createStarterReelProject} from '../../src/core/video-dsl.ts';

const root=path.resolve(import.meta.dirname,'../..');
const out=path.join(root,'docs/full-audit-2026-12-11/source-references');
const base='http://127.0.0.1:3196';
const post=(route:string, body:unknown) => fetch(base+'/api/'+route,{method:'POST',headers:{'Content-Type':'application/json',origin:base},body:JSON.stringify(body),signal:AbortSignal.timeout(300000)});
const read=async(id:string)=>(await (await fetch(base+'/api/projects?id='+id)).json()).project;
const evidence:Record<string,unknown>={};
const save=async()=>fs.writeFile(path.join(out,'studio-check.json'),JSON.stringify(evidence,null,2)+'\n');
const fixture='Bài thử dẫn nguồn · ';
const stage=await fs.realpath(process.env.LECTURE_AUDIT_STAGE ?? '');
assert(/^\/private\/tmp\/lecture-refs-[^/]+$/.test(stage));
const pid=execFileSync('lsof',['-nP','-iTCP:3196','-sTCP:LISTEN','-t'],{encoding:'utf8'}).trim();
assert(execFileSync('lsof',['-a','-p',pid,'-d','cwd','-Fn'],{encoding:'utf8'}).split('\n').includes('n'+stage));
const [lesson]=JSON.parse(await fs.readFile(path.join(out,'../subject-plugins-2026-12-12/language/live-syntax.json'),'utf8'));
const source=lesson.table+' '+lesson.source;
const sourceName='Ngữ pháp 2026.pdf',otherName='Bài đọc.pdf';
const correct=sourceName+' (Trang 1)', wrong='Không có.pdf (Trang 1)';
const browser=await chromium.launch({channel:'chrome'});
try {
  const page=await browser.newPage({viewport:{width:1440,height:1000}});
  const inputs=[
    [sourceName,source,'Bài tập viết thư. Hãy soạn thư trả lời người bạn.'],
    [otherName,'Đọc hiểu đoạn văn. Từ khóa đối chứng: BOOKTWO.','Bài tập đọc hiểu tiếp theo yêu cầu sinh viên xác định ý chính của đoạn văn.'],
  ];
  const files=new FormData();
  for (const [name,...pages] of inputs) {
    await page.setContent('<meta charset="utf-8"><style>article{break-after:page;font:18px Arial;line-height:1.6}</style>'+pages.map(p=>'<article>'+p+'</article>').join(''));
    const pdf=await page.pdf({format:'A4',margin:{top:40,left:40,right:40,bottom:40}});
    files.append('files',new Blob([new Uint8Array(pdf)],{type:'application/pdf'}),name);
    await fs.writeFile(path.join(out,name),pdf);
  }
  const ingested=await fetch(base+'/api/ingest',{method:'POST',headers:{origin:base},body:files});
  assert.equal(ingested.status,200); const {assets}=await ingested.json();
  const selected=assets.find((a:any)=>a.name.startsWith(sourceName));
  assert.match(selected.extractedText,/\[Trang 2\]/);assert.equal(assets.filter((a:any)=>a.kind==='document').length,2);
  evidence.ingestion=assets.map((a:any)=>({name:a.name,text:a.extractedText}));
  const starter=createStarterReelProject();
  const voiceResp=await post('tts',{mode:'single-beat',voiceId:'vieneu:Hải Đăng',speechRate:.76,text:lesson.source});
  const voice=await voiceResp.json();assert(voice.audioId,JSON.stringify(voice));
  const oldHtml=await fs.readFile(path.join(out,'../subject-plugins-2026-12-12/language/syntax.h5.html'),'utf8');
  const beat={...starter.beats[0],id:'syntax',title:'Cấu trúc phủ định trong tiếng Anh',narration:lesson.source,diagramLabels:[],visualMode:'h5-scene',h5Html:oldHtml,sourceRef:wrong,sourceExcerpt:'BOOKTWO',audioId:voice.audioId,audioUrl:voice.audioUrl,durationMs:voice.durationMs};
  const created=await post('projects',{...starter,voiceId:'vieneu:Hải Đăng',speechRate:.76,assets,title:fixture+'Ngữ pháp '+Date.now(),domain:'Ngoại ngữ',groundingMode:'strict-source',beats:[beat],brandKit:{...starter.brandKit,enabled:false}});
  const {project}=await created.json();const id=project.id;
  const negatives=[]; const baseline=await read(id);
  for (const mode of ['single','batch-all']) {
    const r=await post('generate-h5',{mode,projectId:id,beatId:beat.id});
    negatives.push({mode,status:r.status,diagnostic:(await r.json()).error});assert.equal(r.status,422);
  }
  assert.equal((await read(id)).revision,baseline.revision);
  const review=await post('projects/review',{projectId:id,revision:baseline.revision,confirmed:true});
  assert.equal(review.status,422);evidence.invalid={negatives,review:(await review.json()).issues,revision:baseline.revision}; await save();
  await page.goto(base,{waitUntil:'networkidle'});
  await page.locator('div.group[title="Nhấn để xem nhanh Video bài giảng dạng HTML5"]').filter({hasText:project.title}).getByRole('button',{name:'Mở dựng',exact:true}).first().click();
  const ref=page.getByLabel('Nguồn của cảnh',{exact:true});
  const saveButton=page.getByTitle('Lưu toàn bộ cấu hình màu sắc, phong cách, phụ đề & kịch bản vào dự án (Cmd/Ctrl + S)',{exact:true});
  const editSource=async(value:string)=>{
    await ref.fill(value);await ref.press('Enter');await saveButton.click();
    for (let attempt=0;attempt<50;attempt++){
      const saved=await read(id);
      if(saved.beats[0].sourceRef===value && saved.beats[0].sourceExcerpt?.includes(value===correct?'I do not agree':'BOOKTWO')) return;
      await new Promise(resolve=>setTimeout(resolve,200));
    }
    throw new Error('Studio did not persist the corrected citation: '+JSON.stringify((await read(id)).beats[0].sourceRef));
  };
  await editSource(correct); const edited=await read(id);
  assert.match(edited.beats[0].sourceExcerpt,/I do not agree/);
  assert.doesNotMatch(edited.beats[0].sourceExcerpt,/BOOKTWO|viết thư/);
  const gen=await post('generate-h5',{mode:'single',projectId:id,beatId:beat.id});
  const generated=await gen.json();
  evidence.generation={status:gen.status,error:generated.error,usage:generated.usage,template:generated.h5TemplateId,excerpt:generated.project?.beats[0].sourceExcerpt};
  await save();assert.equal(gen.status,200,JSON.stringify(generated.error));assert.match(generated.h5Html,/EditorialViz\s*\.\s*syntaxTree\s*\(/);
  assert(!/BOOKTWO|Bài tập viết thư/.test(generated.h5Html));await fs.writeFile(path.join(out,'generated.h5.html'),generated.h5Html);
  const beforeApproval:Record<string,number>={};
  for(const ext of ['html','pdf','mp4']) {const r=await post('export-'+ext,{projectId:id}); beforeApproval[ext]=r.status;assert.equal(r.status,422);}
  evidence.beforeApproval=beforeApproval;const current=await read(id);
  const approved=await post('projects/review',{projectId:id,revision:current.revision,confirmed:true});
  const approval=await approved.json();evidence.approval={status:approved.status,issues:approval.issues,simulated:true};await save();assert.equal(approved.status,200,JSON.stringify(approval.issues));
  for (const ext of ['pdf','html']) {
    const r=await post('export-'+ext,{projectId:id});assert.equal(r.status,200);
    const bytes=Buffer.from(await r.arrayBuffer());const file=path.join(out,'lecture.'+ext);await fs.writeFile(file,bytes);
    if(ext==='pdf'){
      const parsed=await extractText(new Uint8Array(bytes),{mergePages:true});const text=parsed.text;
      assert(text.includes('I do not agree'));assert(!text.includes('BOOKTWO'));evidence.pdf={pages:parsed.totalPages,correctSentence:true,otherBookAbsent:true};
    }else{
      const ctx=await browser.newContext({offline:true,viewport:{width:960,height:640}});const offline=await ctx.newPage();
      await offline.goto('file://'+file);const frame=offline.frameLocator('iframe.scene-layer');await frame.locator('[data-syntax-leaf]').first().waitFor({state:'attached'});
      await offline.locator('.big-play-btn').click();await offline.evaluate(ms=>(window as any).__LMS_PLAYER__.seekGlobal(ms,true),voice.durationMs*.82);
      const words=await frame.locator('[data-syntax-leaf]').evaluateAll(els=>els.sort((a,b)=>Number(a.getAttribute('data-syntax-leaf'))-Number(b.getAttribute('data-syntax-leaf'))).map(el=>el.textContent?.replaceAll('"','')));
      assert.deepEqual(words,['I','do','not','agree']);evidence.offlineWords=words;await offline.screenshot({path:path.join(out,'offline.png')});await ctx.close();
    }
  }
  await page.reload({waitUntil:'networkidle'});
  if(!await ref.isVisible())await page.locator('div.group[title="Nhấn để xem nhanh Video bài giảng dạng HTML5"]').filter({hasText:project.title}).getByRole('button',{name:'Mở dựng',exact:true}).first().click();
  await editSource(otherName+' (Trang 1)');const afterEdit=await read(id);const blocked=await post('export-html',{projectId:id});
  assert.equal(blocked.status,422);assert(!afterEdit.reviewedByTeacher);assert(afterEdit.beats[0].sourceExcerpt.includes('BOOKTWO'));
  evidence.afterEdit={approved:afterEdit.reviewedByTeacher,htmlStatus:blocked.status,excerpt:afterEdit.beats[0].sourceExcerpt};await save();
}finally{await browser.close();}
