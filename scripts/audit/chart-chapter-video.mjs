import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';

const topic=process.argv[2] || 'chart';
assert(['chart','code-replay','wave','erd','bode','step-response'].includes(topic));
const runtime = topic==='step-response' ? 'step-build' : (topic==='code-replay'?'replay':topic)+'-runtime';
const stage=(await fs.readFile('/private/tmp/lecture-'+runtime+'-path','utf8')).trim();
assert(stage.startsWith('/private/tmp/lecture-'+runtime+'.'));
const pid=execFileSync('lsof',['-nP','-iTCP:3199','-sTCP:LISTEN','-t'],{encoding:'utf8'}).trim();
assert(execFileSync('lsof',['-a','-p',pid,'-d','cwd','-Fn'],{encoding:'utf8'}).split('\n').includes('n'+stage));
const dir=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12',topic);
const episodes=JSON.parse(await fs.readFile(path.join(dir,'chapter.json'),'utf8'));
const rows=[];
for(const e of episodes){
  assert.equal(e.review,200);
  const api='http://127.0.0.1:3199';
  const res=await fetch(api+'/api/export-mp4',{method:'POST',headers:{origin:api,'Content-Type':'application/json'},
    body:JSON.stringify({projectId:e.id,fps:24}),signal:AbortSignal.timeout(600000)});
  assert.equal(res.status,200,res.ok?'':await res.text());
  const file=path.join(dir,'chapter-'+e.name+'.mp4');
  await fs.writeFile(file,Buffer.from(await res.arrayBuffer()));
  execFileSync('ffmpeg',['-nostdin','-v','error','-i',file,'-f','null','-']);
  const streams=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries','stream=codec_name,width,height,duration','-of','json',file],{encoding:'utf8'})).streams;
  const total=e.durations.reduce((a,b)=>a+b,0);
  assert.deepEqual([streams[0].width,streams[0].height],e.name==='wide'?[1920,1080]:[1080,1920]);
  assert.equal(streams[0].codec_name,'h264');assert.equal(streams[1].codec_name,'aac');
  assert(Math.abs(1000*Number(streams[0].duration)-total)<100);
  assert(Math.abs(1000*Number(streams[1].duration)-total)<100);
  let start=0;
  for(const [i,duration] of e.durations.entries()){
    execFileSync('ffmpeg',['-nostdin','-v','error','-y','-ss',String((start+duration*.87)/1000),'-i',file,'-frames:v','1','-vf','scale=-2:280',path.join(dir,'video-'+e.name+'-'+e.methods[i]+'.png')]);
    start+=duration;
  }
  rows.push({name:e.name,durationMs:total,streams,scenes:e.methods});await fs.writeFile(path.join(dir,'chapter-video.json'),JSON.stringify(rows,null,2));
}
