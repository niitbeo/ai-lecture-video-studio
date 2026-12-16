import fs from 'node:fs/promises';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import crypto from 'node:crypto';
import {NextRequest} from 'next/server';
import {createStarterReelProject,DEFAULT_BRAND_KIT} from '../../src/core/video-dsl.ts';
import {createProject} from '../../src/server/project-repository.ts';
import {POST as review} from '../../src/app/api/projects/review/route.ts';
import {inspectLectureReadiness} from '../../src/server/lecture-preflight.ts';
import {buildStandaloneLmsHtml} from '../../src/server/lms-html-exporter.ts';
import {compileProjectSubtitles} from '../../src/core/openapi-spec.ts';
const root=path.resolve(import.meta.dirname,'../..');
const audit=path.join(root,'docs/full-audit-2026-12-11/live-2026-12-12');
if(!/^\/(?:private\/)?tmp\/lecture-audit-live-/.test(process.cwd()))throw new Error('Only run in isolated live-audit workspace.');
if(process.env.DATABASE_URL||process.env.POSTGRES_URL||process.env.REDIS_URL)throw new Error('External storage must be disabled.');
const id=process.argv[2]??'text';
if(!['text','interactive','formula','data','diagram','language','animation'].includes(id))throw new Error('Only reviewed fixture lessons.');
const out=path.join(audit,'exports-'+id);await fs.mkdir(out,{recursive:true});await fs.mkdir('data/tts-cache',{recursive:true});
const doc=JSON.parse(await fs.readFile(path.join(audit,id+'-storyboard.json'),'utf8'));
if(id==='diagram')doc.result.beats[3]=JSON.parse(await fs.readFile(path.join(audit,'diagram-correction.json'),'utf8')).result.beat;
const beats=[];
for(const [i,beat]of doc.result.beats.entries()){
 const html=await fs.readFile(path.join(audit,`${id}-h5-${i}.html`),'utf8');
 const wav=path.join(out,`voice-${i}.wav`);
 const speechHash=crypto.createHash('sha256').update(beat.narration).digest('hex');
 try{await fs.access(wav);if(await fs.readFile(wav+'.source-sha256','utf8')!==speechHash)throw new Error('Narration changed');}catch{
  const r=await fetch('http://127.0.0.1:8018/tts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:beat.narration}),signal:AbortSignal.timeout(180000)});
  if(!r.ok)throw new Error('Local TTS HTTP '+r.status);await fs.writeFile(wav,Buffer.from(await r.arrayBuffer()));
  await fs.writeFile(wav+'.source-sha256',speechHash);
 }
 const audioId=`audit-live-${id}-${i}`;
 execFileSync('ffmpeg',['-v','error','-y','-i',wav,'-codec:a','libmp3lame',`data/tts-cache/${audioId}.mp3`]);
 const duration=Number(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','default=nw=1:nk=1',`data/tts-cache/${audioId}.mp3`],{encoding:'utf8'}));
 beats.push({...beat,visualMode:'h5-scene',h5Html:html,h5TemplateId:'audit-live-'+id+'-'+i,audioId,durationMs:Math.ceil(duration*1000)+500});
 console.log(JSON.stringify({tts:i,seconds:duration}));
}
let project=await createProject({...createStarterReelProject(),title:'AUDIT ONLY — AI thật — '+id,assets:doc.input.assets,groundingMode:'strict-source',beats,aspectRatio:'16:9',themeId:'cream-editorial',domain:doc.input.domain,brandKit:{...DEFAULT_BRAND_KIT,enabled:true,schoolName:'ĐẠI HỌC · KIỂM THỬ',lecturerName:'BẢN THỬ — CHƯA NGHIỆM THU'}} as any);
const preflight=await inspectLectureReadiness(project,false);await fs.writeFile(path.join(out,'preflight.json'),JSON.stringify(preflight,null,2));
await fs.writeFile(path.join(out,'project.json'),JSON.stringify(project,null,2));
if(preflight.length)throw new Error('Readiness blocked; inspect preflight.json.');
if(process.env.AUDIT_DRAFT_ONLY==='1'){
 await fs.writeFile(path.join(out,'project.json'),JSON.stringify(project,null,2));
 console.log(JSON.stringify({id:project.id,scenes:project.beats.length,review:'unapproved draft; awaiting isolated Studio workflow'}));
}else{
// Simulated approval tests the export gate only; no real teacher approval is claimed.
const r=await review(new NextRequest('http://localhost:3100/api/projects/review',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({projectId:project.id,revision:project.revision,confirmed:true})}));
if(!r.ok)throw new Error(await r.text());project=(await r.json()).project;
await fs.writeFile(path.join(out,'project.json'),JSON.stringify(project,null,2));
const html=await buildStandaloneLmsHtml(project,{requireAudio:true});await fs.writeFile(path.join(out,'lecture.html'),html.html);
for(const format of ['srt','vtt']as const)await fs.writeFile(path.join(out,'lecture.'+format),compileProjectSubtitles(project,format));
console.log(JSON.stringify({id:project.id,scenes:project.beats.length,durationMs:beats.reduce((s,b)=>s+b.durationMs,0),review:'simulated test approval, not actual teacher approval'}));
}
