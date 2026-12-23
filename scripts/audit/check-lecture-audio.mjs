// Read the embedded player data as JSON, never execute exported scripts.
// ffmpeg decodes to mono PCM to catch missing, silent, or clipped tracks.
import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const dir=process.argv[2];
const issues=[], tracks=[];
let durationMs=0;
for(let i=1;i<=14;i++){
  const key=String(i).padStart(2,'0');
  const spec=JSON.parse(readFileSync(join(dir,key+'.json'),'utf8'));
  if(!existsSync(join(dir,key+'.html'))){issues.push(key+' chưa có bản xuất để kiểm tra âm thanh');continue}
  const html=readFileSync(join(dir,key+'.html'),'utf8');
  if(createHash('sha256').update(html).digest('hex')!==spec.sha)throw Error('Bản xuất đã thay đổi '+key);
  const data=JSON.parse(html.match(/var DATA = (\{.*\});\s*$/m)?.[1]??'null');
  if(data?.projectId!==spec.projectId || data.beats.length!==spec.scenes.length)throw Error('Thiếu dữ liệu '+key);
  let start=0;
  for(const [j,b] of data.beats.entries()){
    const id=key+'.'+(j+1);
    if(b.id!==spec.scenes[j].id || b.narration!==spec.scenes[j].narration || b.title!==spec.scenes[j].title)issues.push(id+' khác kịch bản');
    if(Math.abs(b.startMs-start)>1 || !(b.durationMs>0))issues.push(id+' sai mốc thời gian');
    start+=b.durationMs;
    const audio=b.audioDataUrl?.match(/^data:audio\/[\w.+-]+;base64,(.+)$/)?.[1];
    if(!audio){issues.push(id+' thiếu âm thanh');continue}
    const decoded=spawnSync('ffmpeg',['-v','error','-xerror','-i','pipe:0','-ac','1','-ar','16000','-f','s16le','pipe:1'],
      {input:Buffer.from(audio,'base64'),maxBuffer:20e6,timeout:30000});
    if(decoded.error)throw decoded.error;
    if(decoded.status!==0){issues.push(id+' không giải mã được');continue}
    const pcm=decoded.stdout;
    let last=0,peak=0;
    for(let n=0;n<pcm.length;n+=2){
      const a=Math.abs(pcm.readInt16LE(n));
      if(a>peak)peak=a;
      if(a>300)last=n;
    }
    if(!last)issues.push(id+' im lặng');
    if(last/32>b.durationMs+50)issues.push(id+' có tín hiệu quá thời lượng cảnh');
    tracks.push({id,startMs:b.startMs,sceneMs:b.durationMs,decodedMs:pcm.length/32,lastSignalMs:last/32,peak});
  }
  if(Math.abs(start-data.totalDurationMs)>1)issues.push(key+' sai tổng thời gian');
  durationMs+=start;
}
console.log(JSON.stringify({durationMs,count:tracks.length,issues,tracks},null,2));
if(issues.length||tracks.length!==84)process.exitCode=1;
