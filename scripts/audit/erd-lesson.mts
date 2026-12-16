import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createStarterReelProject} from '../../src/core/video-dsl.ts';
const base='http://127.0.0.1:3199', out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/erd');
const dir=(await fs.readFile('/private/tmp/lecture-erd-runtime-path','utf8')).trim();
assert(dir.startsWith('/private/tmp/lecture-erd-runtime.'));
const pid=execFileSync('lsof',['-nP','-iTCP:3199','-sTCP:LISTEN','-t'],{encoding:'utf8'}).trim();
assert(execFileSync('lsof',['-a','-p',pid,'-d','cwd','-Fn'],{encoding:'utf8'}).split('\n').includes('n'+dir));
const headers={'Content-Type':'application/json',origin:base};
const post=(r:string,body:object)=>fetch(base+'/api/'+r,{method:'POST',headers,body:JSON.stringify(body),signal:AbortSignal.timeout(420000)});
const save=(name:string,data:unknown)=>fs.writeFile(path.join(out,name+'.json'),JSON.stringify(data,null,2));
const options=JSON.parse(await fs.readFile(path.join(out,'source.json'),'utf8'));
const title='Sơ đồ thực thể và quan hệ đăng ký học phần';
const narration=[
  'Hãy đọc lược đồ đăng ký học phần theo thứ tự từ trên xuống. Bắt đầu ở bảng khoa. Mã khoa xác định một khoa và là đích tham chiếu của cột mã khoa trong bảng sinh viên.',
  'Tiếp đến là bảng giảng viên. Trong bảng sinh viên, hãy lần theo hai đường riêng. Đường thứ nhất xuất phát từ cột người hướng dẫn. Đường thứ hai xuất phát từ cột người phản biện. Cả hai cùng đến mã giảng viên. Hai cột giữ hai vai trò riêng dù cùng trỏ tới một bảng.',
  'Bây giờ đọc các cột còn lại của sinh viên. Mã sinh viên là khóa chính. Họ tên và thư điện tử có giới hạn độ dài khác nhau. Ở hàng cuối là số tín chỉ tích lũy. Kiểu số thập phân trong ví dụ ghi rõ cả độ chính xác và số chữ số sau dấu phẩy.',
  'Chuyển sang bảng học phần. Đường nối từ học phần trước quay về mã học phần trong chính bảng này. Cuối cùng hãy đọc hai cột của bảng đăng ký. Mã sinh viên tham chiếu bảng sinh viên. Mã học phần tham chiếu bảng học phần. Hai cột cùng tạo thành khóa chính ghép. Khi xem lại, hãy đối chiếu từng đầu nối với tên cột trong câu lệnh tạo bảng.',
].join(' ');
const sql=await fs.readFile('scripts/audit/erd-university.sql','utf8');
const source=title+'\n'+narration+'\n```sql\n'+sql.trim()+'\n```';
const fileName='Lược đồ đăng ký học phần.txt';
const form=new FormData();form.append('files',new Blob([source]),fileName);
const ingest=await fetch(base+'/api/ingest',{method:'POST',body:form,headers:{origin:base}});
assert.equal(ingest.status,200);const {assets}=await ingest.json();
const voiceId='vieneu:Mai Anh';
const sound=await post('tts',{mode:'single-beat',text:narration,voiceId,speechRate:.9});
assert.equal(sound.status,200);const audio=await sound.json();assert(audio.audioId);
const starter=createStarterReelProject();
const beat={...starter.beats[0],id:'erd',title,narration,sourceRef:fileName,sourceExcerpt:source,sourceAnchor:title,diagramLabels:[],visualMode:'h5-scene',durationMs:audio.durationMs,audioId:audio.audioId,audioUrl:audio.audioUrl};
const project={...starter,title,domain:'Cơ sở dữ liệu',assets,beats:[beat],voiceId,speechRate:.9,groundingMode:'strict-source',brandKit:{...starter.brandKit,enabled:false}};
const create=async(b:object)=>{const r=await post('projects',b);assert.equal(r.status,200);return(await r.json()).project;};
const review=(p:any)=>post('projects/review',{projectId:p.id,revision:p.revision,confirmed:true});
const draw=(opts:object)=>'<!doctype html><html lang="vi"><meta charset="utf-8"><body><main class="h5-stage"><div class="h5-body"><div id="erd" style="width:100%;height:75vh"></div></div></main><script>const v=FlowLayout.erdDiagram("#erd",'+JSON.stringify(opts)+');window.__seek=p=>v.setProgress(p);</script></body></html>';
const tests=[];
for(const [name,opts,excerpt,expected] of [
  ['đổi độ chính xác', {...options,tables:options.tables.map((t:any)=>({...t,cols:t.cols.map((c:any)=>c.type==='DECIMAL(12,4)'?{...c,type:'INT'}:c)}))},source,422],
  ['bội số sai', {...options,relations:options.relations.map((r:any,i:number)=>i===0?{...r,card:'N:M'}:r)},source,422],
  ['nối nhầm cột', {...options,relations:options.relations.map((r:any)=>r.fromColumn==='nguoi_phan_bien'?{...r,fromColumn:'nguoi_huong_dan'}:r)},source,422],
  ['đổi trích dẫn',options,source.replace('DECIMAL(12,4)','INT'),422],
  ['thay sơ đồ bằng chữ',null,source,422],
  ['bản chuẩn',options,source,200],
] as const){
 const p=await create({...project,beats:[{...beat,h5Html:opts?draw(opts):'<html><body><main class="h5-stage"><h1>Sơ đồ thực thể và quan hệ</h1></main><script>window.__seek=p=>{};</script></body></html>',sourceExcerpt:excerpt}]});
 const r=await review(p),reply=await r.json();
 tests.push({name,status:r.status,issues:reply.issues});await save('reviews',tests);
 assert.equal(r.status,expected,JSON.stringify(reply.issues));
 if(expected===422)assert(reply.issues.some((i:any)=>i.code===(name==='đổi trích dẫn'?'SOURCE_REVIEW':'VENDOR_CONTRACT_ERROR')));
}
let html;
if(process.argv.includes('--reuse-generated'))html=await fs.readFile(path.join(out,'generated.h5.html'),'utf8');
else {
 const draft=await create(project);
 const response=await post('generate-h5',{mode:'single',projectId:draft.id,beatId:beat.id,customInstruction:'Dùng FlowLayout.erdDiagram vẽ đúng năm bảng DDL và sáu khóa ngoại trong nguồn. Truyền các tên cột vào fromColumn và toColumn. Dùng trường key PK/FK cho hai cột đăng ký. Giữ kiểu dữ liệu đầy đủ. Không tự thêm bội số hoặc bảng phụ. Đặt khung rộng 100%, cao 70vh, tua qua sơ đồ dùng __seek gọi setProgress.'});
 const ai=await response.json();await save('generation',{status:response.status,usage:ai.usage,fallback:ai.usedFallback,error:ai.error});
 assert.equal(response.status,200,ai.error);html=ai.h5Html;assert.match(html,/FlowLayout\s*\.\s*erdDiagram\s*\(/);
 await fs.writeFile(path.join(out,'generated.h5.html'),html);
}
const records=[];
for(const [aspect,name] of [['16:9','wide'],['9:16','portrait']]){
 const p=await create({...project,aspectRatio:aspect,beats:[{...beat,h5Html:html}]});
 const blocked=await post('export-html',{projectId:p.id});assert.equal(blocked.status,422);
 const r=await review(p),reply=await r.json();
 const entry={id:p.id,name,blocked:blocked.status,review:r.status,issues:reply.issues,methods:['erd'],durations:[beat.durationMs],exports:[] as string[]};
 records.push(entry);await save('chapter',records);assert.equal(r.status,200,JSON.stringify(reply.issues));
 for(const ext of ['html','pdf']){
   const res=await post('export-'+ext,{projectId:p.id});assert.equal(res.status,200,res.ok?'':await res.text());
   await fs.writeFile(path.join(out,'chapter-'+name+'.'+ext),Buffer.from(await res.arrayBuffer()));entry.exports.push(ext);
 }
 await save('chapter',records);
}
