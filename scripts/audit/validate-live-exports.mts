import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {extractText} from 'unpdf';
import sharp from 'sharp';
const base=path.resolve('docs/full-audit-2026-12-11/e2e-2026-12-12');
const norm=(s:string)=>s.normalize('NFC').replace(/\s+/g,' ').trim();
for(const lesson of (process.env.AUDIT_LESSONS??'formula,data,diagram,animation,interactive').split(',')){
 const out=path.join(base,lesson);const p=JSON.parse(await fs.readFile(path.join(out,'project.json'),'utf8'));
 const result:any={lesson,expectedScenes:p.beats.length,contentReview:'Automated byte/text/timing checks and sampled frames; complete audiovisual review not verified.'};
 try{
  const pdf=await extractText(new Uint8Array(await fs.readFile(path.join(out,'lecture.pdf'))),{mergePages:true});
  await fs.writeFile(path.join(out,'pdf-text.txt'),pdf.text);
  result.pdf={pages:pdf.totalPages,scenes:p.beats.map((b:any)=>({id:b.id,narrationPresent:norm(pdf.text).includes(norm(b.narration)),sourcePresent:!b.sourceExcerpt||norm(pdf.text).includes(norm(b.sourceExcerpt))}))};
  assert(result.pdf.scenes.every((b:any)=>b.narrationPresent&&b.sourcePresent));assert(pdf.totalPages>=p.beats.length*2);
  const srt=await fs.readFile(path.join(out,'lecture.srt'),'utf8');
  const subtitleText=norm(srt.split('\n').filter(l=>l.trim()&&!/^\d+$/.test(l.trim())&&!l.includes('-->')).join(' '));
  result.subtitles={allNarrationPresent:p.beats.every((b:any)=>subtitleText.includes(norm(b.narration)))};assert(result.subtitles.allNarrationPresent);
  const file=path.join(out,'lecture.mp4');const probe=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-show_format','-of','json',file],{encoding:'utf8'}));
  await fs.writeFile(path.join(out,'ffprobe.json'),JSON.stringify(probe,null,2));
  const video=probe.streams.find((s:any)=>s.codec_type==='video'),audio=probe.streams.find((s:any)=>s.codec_type==='audio');
  const seconds=p.beats.reduce((n:number,b:any)=>n+b.durationMs,0)/1000;
  result.mp4={expectedSeconds:seconds,videoSeconds:Number(video?.duration),audioSeconds:Number(audio?.duration),frames:Number(video?.nb_frames),expectedFrames:Math.ceil(seconds*24),width:video?.width,height:video?.height};
  assert.equal(result.mp4.frames,result.mp4.expectedFrames);assert(Math.abs(result.mp4.videoSeconds-seconds)<.1);assert(Math.abs(result.mp4.audioSeconds-seconds)<.15);
  execFileSync('ffmpeg',['-v','error','-i',file,'-f','null','-'],{timeout:120000});result.mp4.fullDecodePassed=true;
  let cursor=0;const shots=[];
  for(const [i,b]of p.beats.entries()){
   const image=path.join(out,`mp4-scene-${i}.png`);execFileSync('ffmpeg',['-v','error','-y','-ss',String((cursor+b.durationMs*.76)/1000),'-i',file,'-frames:v','1',image]);
   shots.push({input:await sharp(image).resize({width:480,height:300,fit:'contain',background:'#ddd'}).png().toBuffer(),left:(i%3)*480,top:Math.floor(i/3)*300});cursor+=b.durationMs;
  }
  await sharp({create:{width:1440,height:Math.ceil(shots.length/3)*300,channels:3,background:'#ddd'}}).composite(shots).jpeg({quality:90}).toFile(path.join(out,'mp4-contact.jpg'));
  result.status='passed';
 }catch(e){result.status='failed';result.error=String(e);process.exitCode=1;}
 await fs.writeFile(path.join(out,'export-validation.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}
