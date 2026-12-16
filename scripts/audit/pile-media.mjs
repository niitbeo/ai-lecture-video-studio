import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {extractText} from 'unpdf';
const dir=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/piles');
const {approved}=JSON.parse(await fs.readFile(path.join(dir,'results.json'),'utf8'));
assert.equal(approved.length,2);
const report=[];
for(const {slug,durationMs} of approved){
  const mp4=path.join(dir,slug+'.mp4');
  const streams=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries','stream=codec_name,width,height,duration','-of','json',mp4],{encoding:'utf8'})).streams;
  const [width,height]=slug==='wide'?[1920,1080]:[1080,1920];
  assert.deepEqual([streams[0].width,streams[0].height,streams[0].codec_name,streams[1].codec_name],[width,height,'h264','aac']);
  assert(Math.abs(Number(streams[1].duration)*1000-durationMs)<50);
  execFileSync('ffmpeg',['-nostdin','-v','error','-i',mp4,'-f','null','-']);
  const frameColors=[];
  const expected=slug==='wide'?[47,51,48]:[206,214,213];
  for(const t of [.15,.5,.95]){
    const pixels=execFileSync('ffmpeg',['-nostdin','-v','error','-ss',String(t*durationMs/1000),'-i',mp4,'-frames:v','1','-vf','scale=180:320','-f','rawvideo','-pix_fmt','rgb24','pipe:1']);
    const at=x=>Array.from(pixels.subarray(3*(320*.45*180+Math.round(x*180)),3*(320*.45*180+Math.round(x*180))+3));
    const close=color=>color.length===3 && color.every((v,i)=>Math.abs(v-expected[i])<18);
    const piles=[.33,.443,.556,.67].map(at);assert(piles.every(close),'Four distinct piles in '+slug+' at '+t);
    assert(![.385,.50,.613].map(at).some(close),'Cross sections between piles must show the background');
    frameColors.push({t,piles});
  }
  execFileSync('ffmpeg',['-nostdin','-y','-v','error','-ss',String(.6*durationMs/1000),'-i',mp4,'-vf','scale=600:-1','-frames:v','1',path.join(dir,slug+'-video.jpg')]);
  const doc=await extractText(new Uint8Array(await fs.readFile(path.join(dir,slug+'.pdf'))),{mergePages:true});
  const norm=s=>s.normalize('NFC').replace(/\s+/g,' ').trim();
  const narration=(await fs.readFile(path.join(dir,'source.txt'),'utf8')).split('\n')[1];
  assert(norm(doc.text).includes(norm(narration)));
  assert(doc.text.includes('Bài đọc về nhóm cọc.txt'));
  report.push({slug,streams,frameColors,pdfPages:doc.totalPages,pdfHasNarrationAndSource:true});
}
await fs.writeFile(path.join(dir,'media.json'),JSON.stringify(report,null,2));
