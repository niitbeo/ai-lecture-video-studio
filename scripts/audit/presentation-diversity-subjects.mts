import fs from 'node:fs/promises';import path from 'node:path';
import {NextRequest} from 'next/server';
import {POST} from '../../src/app/api/generate-h5/route.ts';
import {createStarterReelProject} from '../../src/core/video-dsl.ts';
import {createProject,getProjectById} from '../../src/server/project-repository.ts';
import {closePresentationInspector} from '../../src/server/presentation-render-audit.ts';
import {closeBrowserH5Verifier} from '../../src/server/browser-h5-verifier.ts';
const root=path.resolve(import.meta.dirname,'../..'),out=path.join(root,'docs/full-audit-2026-12-11/presentation-diversity-2026-12-12/subjects');
if(!process.cwd().startsWith('/private/tmp/lecture-diversity-'))throw Error('Test copy required');
await fs.mkdir(out,{recursive:true});
// Self-authored QA data: expected arithmetic is calculated independently of AI.
const cases=[
 {id:'physics',domain:'Vật lý đại cương',title:'Định luật Ohm: điện áp thay đổi, dòng điện đáp ứng',text:'Mạch điện lý tưởng có một điện trở R = 3 Ω không đổi. Định luật Ohm I = U / R. Trường hợp đầu U = 6 V, I = 2 A. Trường hợp sau U = 12 V, I = 4 A. Khi điện áp tăng gấp đôi, dòng điện tăng gấp đôi. Đây là mô hình lý tưởng, bỏ qua thay đổi điện trở theo nhiệt độ. Hình phải cho thấy cùng mạch điện với hai trạng thái; không thêm tải hoặc dự đoán nhiệt.',oracle:{resistanceOhm:3,voltageV:[6,12],currentA:[6/3,12/3]}},
 {id:'finance',domain:'Tài chính kế toán',title:'Dòng tiền chuyển giữa hai tài khoản',text:'Ví dụ kiểm thử tự biên soạn, đơn vị nghìn đồng. Ban đầu tài khoản A có 100, tài khoản B có 0. A chuyển cho B số tiền 30, không phí. Sau chuyển A còn 70, B có 30. Tổng số tiền của hai tài khoản trước và sau đều bằng 100. Minh họa đường đi của 30 và thay đổi số dư, không biểu diễn phần trăm tiến độ như số dư thực.',oracle:{before:[100,0],transfer:30,after:[100-30,0+30],total:100}},
 {id:'architecture',domain:'Kiến trúc và vật liệu',title:'Cấu tạo ba lớp của tấm vật liệu mẫu',text:'Mẫu giả định dùng cho kiểm thử hình, không phải cấu kiện được chứng nhận. Thứ tự từ trên xuống: lớp mặt A dày 10 mm, lớp giữa B dày 20 mm, lớp đáy C dày 30 mm. Tổng chiều dày 60 mm. Tách ba lớp theo phương thẳng đứng để quan sát rồi lắp lại; giữ thứ tự A, B, C và tỷ lệ chiều dày 1:2:3. Không suy diễn khả năng chịu lực, cách nhiệt hoặc độ bền.',oracle:{order:['A','B','C'],thicknessMm:[10,20,30],totalMm:10+20+30}},
];
try{
 for(const c of cases){
  if(process.env.AUDIT_SUBJECTS&&!process.env.AUDIT_SUBJECTS.split(',').includes(c.id))continue;
  const base=createStarterReelProject();
  const beat={...base.beats[0],id:'sample',title:c.title,narration:c.text,durationMs:35000,visualMode:'h5-scene' as const,sceneKind:undefined,h5Html:undefined,h5TemplateId:undefined,sourceExcerpt:c.text,sourceRef:'Trang 1',sourceAnchor:undefined,diagramLabels:[],audioId:undefined};
  const project=await createProject({...base,title:c.title,domain:c.domain,groundingMode:'strict-source',reviewedByTeacher:false,beats:[beat],assets:[{id:'source',kind:'document',name:c.id+'.txt',mimeType:'text/plain',sizeBytes:Buffer.byteLength(c.text),extractedText:'[Trang 1]\n'+c.text}],artStyleId:'edu-whiteboard',aspectRatio:'16:9'});
  await fs.writeFile(path.join(out,c.id+'-oracle.json'),JSON.stringify(c,null,2));
  console.log(JSON.stringify({event:'start',subject:c.id,projectId:project.id}));
  const response=await POST(new NextRequest('http://localhost/api/generate-h5',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({projectId:project.id,beatId:'sample',persist:true,customInstruction:'Giải thích trực tiếp biến đổi của đối tượng theo dữ liệu nguồn. Dùng thư viện đúng chuyên ngành khi phù hợp; không sơ đồ ghim, không bốn thẻ ghi lại lời giảng. Đây là cảnh kiểm thử riêng, không phải cảnh tổng kết.'})}));
  const result=await response.json();await fs.writeFile(path.join(out,c.id+'-generation.json'),JSON.stringify({status:response.status,result},null,2));
  const current=await getProjectById(project.id);await fs.writeFile(path.join(out,c.id+'-project.json'),JSON.stringify(current,null,2));
  if(current?.beats[0].h5Html)await fs.writeFile(path.join(out,c.id+'.html'),current.beats[0].h5Html);
  console.log(JSON.stringify({event:'finish',subject:c.id,status:response.status,error:result.error}));
 }
}finally{await closePresentationInspector();await closeBrowserH5Verifier()}
