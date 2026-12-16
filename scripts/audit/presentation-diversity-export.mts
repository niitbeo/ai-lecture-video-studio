import fs from 'node:fs/promises';import path from 'node:path';
import {getProjectById} from '../../src/server/project-repository.ts';
import {buildStandaloneLmsHtml} from '../../src/server/lms-html-exporter.ts';
import {verifyH5InBrowser,closeBrowserH5Verifier} from '../../src/server/browser-h5-verifier.ts';
import {auditEpisodeCompositions,continuityGroup} from '../../src/core/visual-composition.ts';
import {findRenderedPresentationRepeat,closePresentationInspector} from '../../src/server/presentation-render-audit.ts';
import {compileProjectSubtitles} from '../../src/core/openapi-spec.ts';
const root=path.resolve(import.meta.dirname,'../..'),out=path.join(root,'docs/full-audit-2026-12-11/presentation-diversity-2026-12-12');
const old=path.join(root,'docs/full-audit-2026-12-11/network-chapter-2026-12-12');
if(!process.cwd().startsWith('/private/tmp/lecture-diversity-'))throw Error('Test copy required');
const state=JSON.parse(await fs.readFile(path.join(out,'generation-state.json'),'utf8'));
const rows:any[]=[],checks:any[]=[],all:any[]=[];
const changed:Record<number,number[]>={2:[3,4,5],3:[2,3,5,7],4:[4,6]};
try{
 for(const [i,row]of state.lessons.entries()){
  const p=(await getProjectById(row.projectId))!;
  const original=JSON.parse(await fs.readFile(path.join(old,`lesson-${i+1}-project.json`),'utf8'));
  if(p.beats.length!==original.beats.length||p.beats.some((b,j)=>b.narration!==original.beats[j].narration))throw Error('Narration/content changed');
  const dir=path.join(out,`lesson-${i+1}`);await fs.mkdir(dir,{recursive:true});
  const adjustments:any[]=[];
  // Preview-only reading holds: never edit the saved project, source, or speech.
  for(const [j,b]of p.beats.entries())if(b.h5Html){
   const audit=await verifyH5InBrowser({html:b.h5Html,...p,beatDurationMs:b.durationMs,checkBothAspectRatios:true,forceRun:true});
   const required=audit.readingTimeCheck?.requiredReadSec;
   if(required&&audit.readingTimeCheck?.tight){const before=b.durationMs;b.durationMs=Math.max(before,Math.ceil(required/.85*1000));adjustments.push({scene:j+1,before,previewDurationMs:b.durationMs});}
   const group=continuityGroup(p.beats,j);
   const prior=p.beats.slice(0,j).filter(x=>x.h5Html&&!group.has(x.id)).map(x=>({beatId:x.id,html:x.h5Html!}));
   const repeated=await findRenderedPresentationRepeat(b.h5Html,prior,p);
   checks.push({lesson:i+1,scene:j+1,issues:audit.issues,repeat:repeated??null,readingHoldAdded:adjustments.some(x=>x.scene===j+1)});
   all.push({...b,id:`${i+1}:${b.id}`,visualContinuity:b.visualContinuity?{...b.visualContinuity,fromBeatId:`${i+1}:${b.visualContinuity.fromBeatId}`}:undefined});
   await fs.writeFile(path.join(dir,`scene-${j+1}.html`),b.h5Html);
  }
  p.reviewedByTeacher=false;p.teacherReview=undefined;
  const result=await buildStandaloneLmsHtml(p,{requireAudio:true});await fs.writeFile(path.join(dir,'preview.html'),result.html);
  await fs.copyFile(path.join(old,`lesson-${i+1}/preview.html`),path.join(dir,'before.html'));
  await fs.writeFile(path.join(dir,'project.json'),JSON.stringify(p,null,2));
  await fs.writeFile(path.join(out,`lesson-${i+1}-project.json`),JSON.stringify(p,null,2));
  for(const j of changed[i+1]??[]){
   const b=p.beats[j-1];const single=await buildStandaloneLmsHtml({...p,beats:[b]},{requireAudio:true});
   await fs.writeFile(path.join(dir,`clip-${j}.html`),single.html);
  }
  for(const format of ['srt','vtt'] as const)await fs.writeFile(path.join(dir,'lecture.'+format),compileProjectSubtitles(p,format));
  rows.push({lesson:i+1,scenes:p.beats.length,narrationUnchanged:true,adjustments,durationMs:p.beats.reduce((n,b)=>n+b.durationMs,0)});
  console.log(JSON.stringify({lesson:i+1,done:true,readingHolds:adjustments.length}));
 }
 for(const id of ['physics','finance','architecture']){
  const p=JSON.parse(await fs.readFile(path.join(out,'subjects',id+'-project.json'),'utf8'));
  const r=await buildStandaloneLmsHtml(p,{requireAudio:false});await fs.writeFile(path.join(out,'subjects',id+'-preview.html'),r.html);
 }
 await fs.writeFile(path.join(out,'export-results.json'),JSON.stringify(rows,null,2));
 await fs.writeFile(path.join(out,'rendered-checks.json'),JSON.stringify(checks,null,2));
 await fs.writeFile(path.join(out,'chapter-compositions.json'),JSON.stringify(auditEpisodeCompositions(all),null,2));
}finally{await closePresentationInspector();await closeBrowserH5Verifier()}
