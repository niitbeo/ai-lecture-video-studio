import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createStarterReelProject} from '../../src/core/video-dsl.ts';
import {verifyH5InBrowser,closeBrowserH5Verifier} from '../../src/server/browser-h5-verifier.ts';

const mode=process.argv[2];
const dir=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/closing');
const examples=[
  ['Đạo hàm tại điểm và tiếp tuyến đồ thị','MathViz.plotTangent'],
  ['Mạch điện định luật Ohm','PhysicsViz.circuit'],
  ['Khảo sát mặt phẳng z = 2x − 3y','ThreeViz.surfacePlot3D'],
  ['Phản ứng hóa học và chất tham gia','ChemViz.reaction'],
  ['Điện tâm đồ ECG nhịp tim','BioMedViz.ecgMonitor'],
  ['Tiết diện dầm bê tông cốt thép','CivilViz.rebarSection'],
  ['Đường găng CPM tiến độ dự án','ProjectViz.cpmGantt'],
  ['Định khoản tài khoản chữ T 100 triệu đồng','FinanceViz.tAccountLedger'],
  ['Khách sạn ADR công suất phòng RevPAR','HospitalityViz.revparKpi'],
  ['Bản đồ hành trình du lịch','GeoViz.mount'],
  ['Tiếng Trung bút thuận chữ hán','HanziViz.mount'],
  ['Thiết kế đường cong Bézier','DesignViz.bezierLab'],
  ['Mặt bằng nội thất và bố trí bàn ghế','InteriorViz.floorPlan'],
  ['Phối cảnh hai điểm tụ','SketchViz.drawPerspectiveBox'],
  ['Thuật toán sắp xếp mảng bubble sort','AlgoViz.arraySort'],
];
if(mode==='before'||mode==='after'){
  const root=mode==='before'?await fs.realpath(process.env.LECTURE_BASELINE!):process.cwd();
  const {planEpisodeVisualVariety}=await import(pathToFileURL(path.join(root,'src/core/episode-visual-variety.ts')).href);
  const rows=examples.map(([title,expected])=>{
    const beats=['Mở đầu','Thực hành','Tổng kết '+title].map((t,i)=>({id:'s'+i,title:t,narration:i===2?title:t,visualMode:'h5-scene'}));
    const plan=planEpisodeVisualVariety(beats)[2];
    return {title,expected,selected:plan.preferredSimEngine,recommended:plan.recommendedTools,phase:plan.teachingDesign.phase};
  });
  await fs.writeFile(path.join(dir,mode+'.json'),JSON.stringify(rows,null,2));
  if(mode==='after')assert(rows.every(r=>r.phase==='closing'&&r.selected===r.expected&&r.recommended.includes(r.expected)));
}else if(mode==='generate'){
  const stage=await fs.realpath(process.env.LECTURE_AUDIT_STAGE!);
  const base='http://127.0.0.1:3199';
  assert(stage.startsWith('/private/tmp/lecture-planes-multi.'));
  const pid=execFileSync('lsof',['-nP','-iTCP:3199','-sTCP:LISTEN','-t'],{encoding:'utf8'}).trim();
  assert(execFileSync('lsof',['-a','-p',pid,'-d','cwd','-Fn'],{encoding:'utf8'}).split('\n').includes('n'+stage));
  const post=(r:string,b:unknown)=>fetch(base+'/api/'+r,{method:'POST',headers:{'Content-Type':'application/json',origin:base},body:JSON.stringify(b),signal:AbortSignal.timeout(420000)});
  const input='Sắp xếp chọn (selection sort) theo thứ tự tăng dần. Mảng ban đầu [4, 1, 3]. Lượt thứ nhất chọn phần tử nhỏ nhất 1 và đổi chỗ với 4, được [1, 4, 3]. Lượt tiếp theo chọn 3 trong phần còn lại rồi đổi chỗ với 4, được [1, 3, 4].';
  const filename='Sắp xếp chọn.txt';
  const data=new FormData();data.append('files',new Blob([input],{type:'text/plain'}),filename);
  const res=await fetch(base+'/api/ingest',{method:'POST',headers:{origin:base},body:data});assert.equal(res.status,200);
  const {assets}=await res.json();
  const starter=createStarterReelProject();
  const beats=['Bài toán sắp xếp','Miền chưa sắp','Tổng kết sắp xếp chọn'].map((title,i)=>({...starter.beats[0],id:'sort-'+i,title,narration:i===2?input:title,sourceExcerpt:input,sourceRef:filename,sourceAnchor:'Sắp xếp chọn',visualMode:'h5-scene',durationMs:30000}));
  const created=await post('projects',{...starter,title:'Kiểm thử kết bài thuật toán',domain:'Công nghệ thông tin',assets,beats,groundingMode:'strict-source'});
  assert.equal(created.status,200);const {project}=await created.json();
  const response=await post('generate-h5',{projectId:project.id,beatId:'sort-2',mode:'single',persist:false});
  const result=await response.json();
  const evidence={status:response.status,source:input,error:result.error,usage:result.usage,template:result.h5TemplateId,usedFallback:result.usedFallback,browserAudit:result.browserAudit,grounding:result.groundingAudit};
  await fs.writeFile(path.join(dir,'generation.json'),JSON.stringify(evidence,null,2));
  assert.equal(response.status,200,result.error);assert.match(result.h5Html,/AlgoViz\s*\.\s*arraySort\s*\(/);
  await fs.writeFile(path.join(dir,'selection-sort.h5.html'),result.h5Html);
}
if(mode==='render'||mode==='generate'){
  const html=await fs.readFile(path.join(dir,'selection-sort.h5.html'),'utf8');
  try{
    const audit=await verifyH5InBrowser({html,requiredVendorMethod:'AlgoViz.arraySort',expectedSort:{algorithm:'selection',input:[4,1,3],order:'asc',conflictingAlgorithm:false},beatDurationMs:30000,forceRun:true,checkBothAspectRatios:true,captureScreenshot169:true});
    const {screenshot169Base64,filmstrip169Base64,...metrics}=audit;
    await fs.writeFile(path.join(dir,'browser.json'),JSON.stringify(metrics,null,2));
    assert(audit.ok&&!audit.skipped);assert.deepEqual(audit.issues,[]);
    if(filmstrip169Base64)await fs.writeFile(path.join(dir,'filmstrip.jpg'),Buffer.from(filmstrip169Base64,'base64'));
  }finally{await closeBrowserH5Verifier();}
}else if(mode!=='before' && mode!=='after')throw Error('before | after | generate | render');
