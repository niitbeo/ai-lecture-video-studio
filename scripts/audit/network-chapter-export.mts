import fs from 'node:fs/promises';import path from 'node:path';import {execFileSync} from 'node:child_process';import crypto from 'node:crypto';
import {getProjectById,updateProjectFromSnapshot} from '../../src/server/project-repository.ts';
import {inspectLectureReadiness} from '../../src/server/lecture-preflight.ts';
import {buildStandaloneLmsHtml} from '../../src/server/lms-html-exporter.ts';
import {compileProjectSubtitles} from '../../src/core/openapi-spec.ts';
const root=path.resolve(import.meta.dirname,'../..'),out=path.join(root,'docs/full-audit-2026-12-11/network-chapter-2026-12-12');
if(!process.cwd().startsWith('/private/tmp/lecture-network-chapter-'))throw new Error('Isolated store required');
const state=JSON.parse(await fs.readFile(path.join(out,'generation-state.json'),'utf8'));const selected=(process.env.AUDIT_LESSONS||'1,2,3,4').split(',').map(Number);const rows:any[]=JSON.parse(await fs.readFile(path.join(out,'export-results.json'),'utf8').catch(()=>'[]')).filter((r:any)=>!selected.includes(r.lesson));await fs.mkdir('data/tts-cache',{recursive:true});
for(const [i,row]of state.lessons.entries()){
 if(!selected.includes(i+1))continue;
 let project=await getProjectById(row.projectId);if(!project)throw new Error('Missing project');
 const dir=path.join(out,`lesson-${i+1}`);await fs.mkdir(dir,{recursive:true});const beats=[];
 for(const[j,b]of project.beats.entries()){
  const hash=crypto.createHash('sha256').update(b.narration).digest('hex').slice(0,12),audioId=`network-chapter-${i+1}-${j+1}-${hash}`,mp3=path.join(process.cwd(),'data/tts-cache',audioId+'.mp3');
  try{await fs.access(mp3);}catch{
   const r=await fetch('http://127.0.0.1:8018/tts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:b.narration}),signal:AbortSignal.timeout(180000)});if(!r.ok)throw new Error('Local TTS: '+r.status);
   const wav=path.join(dir,`speech-${j+1}.wav`);await fs.writeFile(wav,Buffer.from(await r.arrayBuffer()));execFileSync('ffmpeg',['-v','error','-y','-i',wav,'-codec:a','libmp3lame',mp3]);
  }
  const sec=Number(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','default=nw=1:nk=1',mp3],{encoding:'utf8'}));
  beats.push({...b,audioId,audioUrl:undefined,durationMs:Math.ceil(sec*1000)+500});console.log(JSON.stringify({lesson:i+1,voice:j+1,seconds:sec}));
 }
 project=await updateProjectFromSnapshot(project,{beats,reviewedByTeacher:false});if(!project)throw new Error('Missing saved project');
 const readiness=await inspectLectureReadiness(project,false);await fs.writeFile(path.join(dir,'readiness.json'),JSON.stringify(readiness,null,2));
 // Draft QA preview uses the same HTML renderer; no teacher approval or public export is forged.
 const exported=await buildStandaloneLmsHtml(project,{requireAudio:true});await fs.writeFile(path.join(dir,'preview.html'),exported.html);
 await fs.writeFile(path.join(dir,'project.json'),JSON.stringify(project,null,2));await fs.writeFile(path.join(out,`lesson-${i+1}-project.json`),JSON.stringify(project,null,2));
 for(const format of ['srt','vtt'] as const)await fs.writeFile(path.join(dir,'lecture.'+format),compileProjectSubtitles(project,format));
 rows.push({lesson:i+1,title:project.title,scenes:project.beats.length,durationMs:beats.reduce((n,b)=>n+b.durationMs,0),readinessIssues:readiness.length,status:'QA draft preview, not teacher-approved'});
 await fs.writeFile(path.join(out,'export-results.json'),JSON.stringify(rows,null,2));
}
