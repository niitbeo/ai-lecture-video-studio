import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createStarterReelProject} from '../../src/core/video-dsl.ts';

const stage=(await fs.readFile('/private/tmp/lecture-chart-runtime-path','utf8')).trim();
assert(stage.startsWith('/private/tmp/lecture-chart-runtime.'));
const pid=execFileSync('lsof',['-nP','-iTCP:3199','-sTCP:LISTEN','-t'],{encoding:'utf8'}).trim();
assert(execFileSync('lsof',['-a','-p',pid,'-d','cwd','-Fn'],{encoding:'utf8'}).split('\n').includes('n'+stage));
const out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/chart');
const base='http://127.0.0.1:3199';
const post=(r:string,b:object)=>fetch(base+'/api/'+r,{method:'POST',headers:{origin:base,'Content-Type':'application/json'},body:JSON.stringify(b),signal:AbortSignal.timeout(420000)});
async function upload(r:string,field:string,name:string,data:BlobPart){
  const form=new FormData();form.append(field,new Blob([data]),name);
  const res=await fetch(base+'/api/'+r,{method:'POST',headers:{origin:base},body:form});
  const val=await res.json();assert.equal(res.status,200,JSON.stringify(val));return val;
}
const materials=[
  {method:'bar',title:'Số đo và ô trống',narration:'Tại A, sai lệch âm. Tại B chưa đo. Tại C, sai lệch bằng không. Hai mốc cuối có ý nghĩa khác nhau.',source:'Mốc đo | Số đo | Đơn vị\nA | -0,025 | mV\nB | chưa đo | mV\nC | 0 | mV',note:'B chưa đo. C đã đo được 0 mV.',options:{labels:['A','B','C'],data:[-.025,null,0],unit:'mV'}},
  {method:'horizontalBar',title:'So sánh thời gian ở ba công đoạn',narration:'Trong cùng một lần chạy, thời gian ổn định dài nhất. Cột ngang để được ba tên công đoạn mà vẫn đọc theo thứ tự thực hiện.',source:'Khởi động thiết bị: 2 giây. Chờ ổn định nhiệt: 6 giây. Thu nhận tín hiệu: 4 giây.',note:'Chờ ổn định nhiệt lâu nhất.',options:{labels:['Khởi động thiết bị','Chờ ổn định nhiệt','Thu nhận tín hiệu'],data:[2,6,4],unit:'giây'}},
  {method:'stackedBar',title:'Tổng thời gian theo từng lần chạy',narration:'Mỗi lần chạy có hai công đoạn nối tiếp. Tổng chiều cao của cột là thời gian chờ cộng với thời gian đo. Lần hai kết thúc sau bảy giây.',source:'Lần 1 chờ 1 giây và đo 3 giây, tổng 4 giây. Lần 2 chờ 2 giây và đo 5 giây, tổng 7 giây.',note:'Lần 2 có tổng thời gian 7 giây.',options:{labels:['Lần 1','Lần 2'],datasets:[{label:'Chờ',data:[1,2]},{label:'Đo',data:[3,5]}],unit:'giây'}},
  {method:'line',title:'Khoảng đứt trên đường đo',narration:'Mẫu đầu có giá trị âm. Chưa có quan sát ở mẫu B. Mẫu C bằng không và mẫu D dương. Chỉ nối hai mốc cuối đã có số đo.',source:'Mốc đo | Số đo | Đơn vị\nA | -0,025 | mV\nB | chưa đo | mV\nC | 0 | mV\nD | 2,75 | mV',note:'Chỉ có đoạn nối C với D.',options:{labels:['A','B','C','D'],data:[-.025,null,0,2.75],unit:'mV'}},
  {method:'waterfall',title:'Đếm số mẫu còn trong hộp',narration:'Ban đầu có mười hai mẫu. Lấy năm mẫu ra, tiếp đó lấy nốt bảy mẫu. Số mẫu cuối bằng không.',source:'Số mẫu ban đầu: 12. Lần một lấy ra 5, còn 7. Lần hai lấy ra 7, còn 0. Kiểm đếm cuối: 0 mẫu.',note:'12 − 5 − 7 = 0 mẫu.',options:{labels:['Ban đầu','Lấy lần một','Lấy lần hai','Kiểm đếm cuối'],values:[12,-5,-7,0],isTotal:[true,false,false,true],unit:'mẫu'}},
  {method:'pie',title:'Phân bổ một buổi thực hành',narration:'Buổi học có bốn phần thời gian bằng nhau. Một phần dành cho hướng dẫn và ba phần dành cho thực hành. Góc của mỗi lát thể hiện tỷ trọng.',source:'Hướng dẫn: 1 phần; thực hành: 3 phần. Tỷ trọng lần lượt là 25% và 75%.',note:'Hướng dẫn chiếm một phần tư buổi học.',options:{labels:['Hướng dẫn','Thực hành'],values:[1,3]}},
  {method:'donut',title:'Giờ sử dụng phòng thí nghiệm',narration:'Tổng thời gian sử dụng phòng là mười hai phẩy năm giờ. Nhóm thứ nhất dùng một phần năm thời gian và nhóm thứ hai dùng bốn phần năm.',source:'Nhóm một dùng 2,5 giờ. Nhóm hai dùng 10 giờ. Tổng: 12,5 giờ. Tỷ trọng 20% và 80%.',note:'Tổng thời gian được ghi ở tâm.',options:{labels:['Nhóm một','Nhóm hai'],values:[2.5,10],centerText:'12,5 giờ'}},
];
const starter=createStarterReelProject();
const beats=[],assets=[];
for(const [i,lesson] of materials.entries()){
  const filename='Thí nghiệm '+(i+1)+'.txt';
  const source=lesson.title+'. '+lesson.narration+'\n'+lesson.source;
  const imported=await upload('ingest','files',filename,source);
  assets.push(...imported.assets);
  const tts=await(await post('tts',{mode:'single-beat',text:lesson.narration,voiceId:'vieneu:Mai Anh',speechRate:.9})).json();
  assert(tts.audioId,JSON.stringify(tts));
  const html='<!doctype html><html><meta charset="utf-8"><style>#c{position:relative;width:100%;height:49vh}</style><main class="h5-stage"><div class="h5-hdr"><h1 class="h5-title">'+lesson.title+'</h1></div><div class="h5-body"><div id="c"></div><p class="st-caption">'+lesson.note+'</p></div></main><script>const ch=ChartViz.'+lesson.method+'("#c",'+JSON.stringify(lesson.options)+');window.__seek=p=>ch.setProgress(p);</script></html>';
  beats.push({...starter.beats[0],id:'chart-case-'+i,title:lesson.title,narration:lesson.narration,sourceRef:filename,sourceAnchor:lesson.title,sourceExcerpt:source,diagramLabels:[],visualMode:'h5-scene',h5Html:html,durationMs:tts.durationMs,audioId:tts.audioId,audioUrl:tts.audioUrl});
}
const log=[];
for(const [aspect,name] of [['16:9','wide'],['9:16','portrait']] as const){
  const {project}=await(await post('projects',{...starter,title:'Đọc biểu đồ trong phòng thí nghiệm',assets,beats,domain:'Kỹ thuật',groundingMode:'strict-source',voiceId:'vieneu:Mai Anh',speechRate:.9,aspectRatio:aspect,brandKit:{...starter.brandKit,enabled:false}})).json();
  assert(project);
  const blocked=await post('export-html',{projectId:project.id});assert.equal(blocked.status,422);
  const review=await post('projects/review',{projectId:project.id,revision:project.revision,confirmed:true});
  const body=await review.json();
  const row={name,id:project.id,blocked:blocked.status,review:review.status,issues:body.issues,methods:materials.map(l=>l.method),durations:beats.map(b=>b.durationMs),exports:[] as string[]};
  log.push(row);await fs.writeFile(path.join(out,'chapter.json'),JSON.stringify(log,null,2));
  assert.equal(review.status,200,JSON.stringify(body.issues));
  for(const ext of ['html','pdf']){
    const res=await post('export-'+ext,{projectId:project.id});assert.equal(res.status,200,res.ok?'':await res.text());
    await fs.writeFile(path.join(out,'chapter-'+name+'.'+ext),Buffer.from(await res.arrayBuffer()));row.exports.push(ext);
    await fs.writeFile(path.join(out,'chapter.json'),JSON.stringify(log,null,2));
  }
}
