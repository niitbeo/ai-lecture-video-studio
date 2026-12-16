import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {extractText} from 'unpdf';
const out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/tour');
const stage=(await fs.readFile('/private/tmp/lecture-tour-build-path','utf8')).trim();
assert(stage.startsWith('/private/tmp/lecture-tour-build.'));
const pid=execFileSync('lsof',['-nP','-iTCP:3199','-sTCP:LISTEN','-t'],{encoding:'utf8'}).trim();
assert(execFileSync('lsof',['-a','-p',pid,'-d','cwd','-Fn'],{encoding:'utf8'}).split('\n').includes('n'+stage));
const api='http://127.0.0.1:3199';
const headers={origin:api,'Content-Type':'application/json'};
const tokenResponse=await fetch(api+'/api/keys',{method:'POST',headers,body:JSON.stringify({name:'Kiểm phụ đề giá tour',scopes:['read']})});
assert.equal(tokenResponse.status,201);
const {key,rawKey}=await tokenResponse.json();
try {
const projects=JSON.parse(await fs.readFile(path.join(stage,'data/projects.json'),'utf8')).projects;
const report=[];
const clean=s=>s.normalize('NFC').replace(/[^\p{L}\p{N}]+/gu,' ').trim().toLowerCase();
const records=JSON.parse(await fs.readFile(path.join(out,'chapter.json'),'utf8'));
for (const record of records) {
  const {name,id}=record;
  const project=projects.find(p=>p.id===id);
  assert(project?.reviewedByTeacher && project.beats[0].id==='tour-pricing');
  const [w,h]=name==='portrait'?[1080,1920]:[1920,1080];
  const embed=await fetch(api+'/api/v1/projects/'+id+'/embed-code',{headers:{'X-API-Key':rawKey}});
  assert.equal(embed.status,200);
  const embedBody=await embed.json();
  const embedUrl=(embedBody.data||embedBody).embedUrl;
  assert.equal(new URL(embedUrl).origin,api);
  assert.equal((await fetch(embedUrl)).status,200);
  const res=await fetch(api+'/api/export-mp4',{method:'POST',headers,body:JSON.stringify({projectId:id,fps:24})});
  assert.equal(res.status,200,res.ok?'':await res.text());
  await fs.writeFile(path.join(out,name+'.mp4'),Buffer.from(await res.arrayBuffer()));
  const b=project.beats[0],row={name,spokenDurationMs:b.durationMs};
  for(const format of ['srt','vtt']){
    const res=await fetch('http://127.0.0.1:3199/api/v1/projects/'+project.id+'/subtitles?format='+format,{headers:{'X-API-Key':rawKey}});
    assert.equal(res.status,200);
    const track=await res.text();
    const spoken=track.split(/\r?\n/).filter(l=>l.trim() && !/^\d+$/.test(l) && !l.includes('-->') && l!=='WEBVTT').join(' ');
    assert.equal(clean(spoken),clean(b.narration));
    row[format]=track.split('-->').length-1;
    await fs.writeFile(path.join(out,name+'.'+format),track);
  }
  const file=path.join(out,name+'.mp4');
  const streams=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries','stream=codec_name,width,height,duration','-of','json',file],{encoding:'utf8'})).streams;
  assert.deepEqual([streams[0].width,streams[0].height,streams[0].codec_name,streams[1].codec_name],[w,h,'h264','aac']);
  assert(Math.abs(1000*Number(streams[1].duration)-b.durationMs)<50);
  execFileSync('ffmpeg',['-nostdin','-v','error','-i',file,'-f','null','-']);
  const pdf=await extractText(new Uint8Array(await fs.readFile(path.join(out,'chapter-'+name+'.pdf'))),{mergePages:true});
  assert(clean(pdf.text).includes(clean(b.narration)) && pdf.text.includes('Chiết tính tour.txt'));
  report.push({...row,streams,embedHttpStatus:200,pdfPages:pdf.totalPages,fullTextAndSourceInPdf:true});
}
await fs.writeFile(path.join(out,'exports.json'),JSON.stringify(report,null,2));
} finally {
  const revoked=await fetch(api+'/api/keys?id='+encodeURIComponent(key.id),{method:'DELETE',headers});
  assert.equal(revoked.status,200);
}
