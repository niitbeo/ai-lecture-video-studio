import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import { buildStandaloneLmsHtml } from '../../src/server/lms-html-exporter.ts';

const root = path.resolve(import.meta.dirname,'../..');
const out = path.join(root,'docs/full-audit-2026-12-11/presentation-diversity-2026-12-12/python-studio-live');
assert.ok(process.cwd().startsWith('/private/tmp/lecture-'), 'Use the isolated Studio data');
await fs.mkdir(out,{recursive:true});
const base = 'http://127.0.0.1:3190';
const save = (name:string,value:unknown) => fs.writeFile(path.join(out,name),JSON.stringify(value,null,2));
async function post(route:string, body:object) {
  const response = await fetch(base+'/api/'+route,{
    method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(900000),
  });
  const data=await response.json();
  console.log(route,response.status,data.error ?? '');
  assert.ok(response.ok,data.error);
  return data;
}
const read = async(id:string)=>(await(await fetch(base+'/api/projects?id='+id)).json()).project;
const content = `[Trang 1]
Bài mẫu tự biên soạn: Python tính phí giao hàng. Đơn vị nghìn đồng.
Thanh trượt giá trị đơn từ 0 đến 200, bước 1, mặc định 99.
Nếu giá trị từ 100 trở lên, phí bằng 0. Nếu dưới 100, phí bằng 15.
Đơn 99 có phí 15; đơn 100 có phí 0. Đơn 0 có phí 15; đơn 200 có phí 0.
def phi_giao_hang(gia_tri):
    if gia_tri >= 100:
        return 0
    return 15
print(phi_giao_hang(gia_tri))
Biến gia_tri lấy từ thanh trượt. Mã in phí thực tính, dùng biểu tượng gói hàng khi minh họa.
`;
const assets = [{id:'python-fee-source',name:'Python tính phí giao hàng.txt',kind:'document',mimeType:'text/plain',sizeBytes:Buffer.byteLength(content),extractedText:content}];
const title='Python · Tính phí giao hàng bằng điều kiện if';
const domain='Công nghệ thông tin · Lập trình Python';
const state=JSON.parse(await fs.readFile(path.join(out,'generation-state.json'),'utf8').catch(()=>'{}'));
if(!state.projectId){
  const created=await post('projects',{title,domain,aspectRatio:'9:16',assets,groundingMode:'strict-source',beats:[]});
  state.projectId=created.project.id;
  await save('generation-state.json',state);
}
let project=await read(state.projectId);
if(!state.storyboard){
  const generated=await post('generate',{
    mode:'full',projectId:state.projectId,prompt:'Soạn bài giảng đại học Python về điều kiện if và giá trị trả về. Chỉ dùng dữ kiện của học liệu. Bài ngắn có giải thích nhánh, ví dụ 99/100, và một cảnh H5 có tiêu đề “Chạy thử Python tính phí”. Cảnh thực hành cho người học thay đổi thanh trượt và thực thi đúng đoạn mã Python hiển thị. Bố cục khác nhau giữa các cảnh. Tổng kết gọn.',domain,
    targetDurationSec:70,depthPreset:'summary',visualMixMode:'all-h5',aspectRatio:'9:16',groundingMode:'strict-source',assets,
  });
  project=generated.project;
  await save('storyboard.json',project);
  state.storyboard=true;
  await save('generation-state.json',state);
}
// The storyboard uses diagram-2d for pending illustrations; generate-h5 promotes the saved scene.
const lab=project.beats.find((beat:any) => /chạy thử|thực hành/i.test(beat.title) && beat.visualMode!=='title-card');
assert.ok(lab,'AI storyboard did not create the requested practice scene');
console.log('Target:',lab.title,lab.id);
if(!state.labGenerated){
  const generated=await post('generate-h5',{mode:'single',projectId:state.projectId,beatId:lab.id,renderMode:'auto',persist:true});
  await save('generation-response.json',generated);
  project=await read(state.projectId);
}
const saved=project.beats.find((beat:any)=>beat.id===lab.id);
assert.match(saved.h5Html,/<(?:section|div)[^>]*data-python-lab/);
assert.match(saved.h5Html,/<code[^>]*data-python-source/);
state.labGenerated=true;
await save('generation-state.json',state);
await fs.writeFile(path.join(out,'studio-generated-scene.html'),saved.h5Html);
const audioId='python-studio-live-'+crypto.createHash('sha256').update(saved.narration).digest('hex').slice(0,12);
const audioFile=path.join('data/tts-cache',audioId+'.mp3');
try { await fs.access(audioFile); } catch {
  const response=await fetch('http://127.0.0.1:8018/tts',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({text:saved.narration}),signal:AbortSignal.timeout(120000)});
  assert.ok(response.ok);
  execFileSync('ffmpeg',['-v','error','-y','-i','pipe:0','-codec:a','libmp3lame',audioFile],{input:Buffer.from(await response.arrayBuffer())});
}
const seconds=Number(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','default=nw=1:nk=1',audioFile],{encoding:'utf8'}));
const preview={...project,beats:[{...saved,audioId,durationMs:Math.ceil(seconds*1000)+800}],reviewedByTeacher:false,teacherReview:undefined};
await fs.writeFile(path.join(out,'preview.html'),(await buildStandaloneLmsHtml(preview,{requireAudio:true})).html);
await save('project.json',project);
console.log('Live generation and preview saved:',project.id);
