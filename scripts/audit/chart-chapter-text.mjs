import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {extractText} from 'unpdf';
const topic=process.argv[2] || 'chart';
assert(['chart','code-replay','wave','erd','bode','step-response'].includes(topic));
const runtime = topic==='step-response' ? 'step-build' : (topic==='code-replay'?'replay':topic)+'-runtime';
const root=(await fs.readFile('/private/tmp/lecture-'+runtime+'-path','utf8')).trim();
assert(root.startsWith('/private/tmp/lecture-'+runtime+'.'));
const pid=execFileSync('lsof',['-nP','-iTCP:3199','-sTCP:LISTEN','-t'],{encoding:'utf8'}).trim();
assert(execFileSync('lsof',['-a','-p',pid,'-d','cwd','-Fn'],{encoding:'utf8'}).split('\n').includes('n'+root));
const dir=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12',topic);
const projects=JSON.parse(await fs.readFile(path.join(root,'data/projects.json'),'utf8')).projects;
const api='http://127.0.0.1:3199';
const headers={origin:api,'content-type':'application/json'};
const keyResponse=await fetch(api+'/api/keys',{method:'POST',headers,body:JSON.stringify({name:'Kiểm phụ đề '+topic,scopes:['read']})});
assert.equal(keyResponse.status,201);
const {rawKey,key}=await keyResponse.json();
const clean=s=>s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const ms=s=>s.trim().split(/[:,.]/).reduce((t,v,i)=>i===3?t*1000+Number(v):t*60+Number(v),0);
try{
  const proof=[];
  for(const record of JSON.parse(await fs.readFile(path.join(dir,'chapter.json'),'utf8'))){
    const p=projects.find(p=>p.id===record.id);assert(p?.reviewedByTeacher);
    const transcript=p.beats.map(b=>b.narration).join(' ');
    const prefix=path.join(dir,'chapter-'+record.name);
    const pdf=await extractText(new Uint8Array(await fs.readFile(prefix+'.pdf')),{mergePages:true});
    for(const b of p.beats){assert(clean(pdf.text).includes(clean(b.narration)),b.title);assert(pdf.text.includes(b.sourceRef));}
    const duration=record.durations.reduce((a,b)=>a+b,0);
    for(const ext of ['srt','vtt']){
      const response=await fetch(api+'/api/v1/projects/'+record.id+'/subtitles?format='+ext,{headers:{'X-API-Key':rawKey}});
      assert.equal(response.status,200);
      const track=await response.text(),lines=track.split(/\r?\n/);
      const captions=lines.filter(l=>l.trim() && !/^\d+$/.test(l) && !l.includes('-->') && l!=='WEBVTT').join(' ');
      assert.equal(clean(captions),clean(transcript));
      const intervals=lines.filter(l=>l.includes('-->')).map(l=>l.split('-->').map(ms));
      assert.equal(intervals[0][0],0);assert.equal(intervals.at(-1)[1],duration);
      intervals.forEach(([a,b],i)=>assert(b>a && (!i || a>=intervals[i-1][1])));
      await fs.writeFile(prefix+'.'+ext,track);
      proof.push({name:record.name,ext,completeText:true,cues:intervals.length,durationMs:duration,pdfPages:pdf.totalPages,completePdfNarrations:p.beats.length});
    }
  }
  await fs.writeFile(path.join(dir,'chapter-text.json'),JSON.stringify(proof,null,2));
}finally{
  const revoke=await fetch(api+'/api/keys?id='+encodeURIComponent(key.id),{method:'DELETE',headers});
  assert.equal(revoke.status,200);
}
