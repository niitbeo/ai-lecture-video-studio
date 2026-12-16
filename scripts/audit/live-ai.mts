import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';
import {callAgyCli} from '../../src/server/agy-cli-bridge.ts';
import {generateStoryboardWithSettings,rewriteSingleBeatWithSettings} from '../../src/server/llm-storyboard-engine.ts';
import {generateH5SceneWithSettings} from '../../src/server/h5-generator.ts';
import {auditH5ScreenshotWithVlm} from '../../src/server/vlm-h5-auditor.ts';
import {closeBrowserH5Verifier} from '../../src/server/browser-h5-verifier.ts';
import {createStarterReelProject} from '../../src/core/video-dsl.ts';

const root=path.resolve(import.meta.dirname,'../..');
const out=path.join(root,'docs/full-audit-2026-12-11/live-2026-12-12');
await fs.mkdir(out,{recursive:true});
// Read only: never write settings or application projects from this runner.
const settings=JSON.parse(await fs.readFile(path.join(root,'data/studio-settings.json'),'utf8'));
if(settings.providerId!=='antigravity-cli') throw new Error('Expected the user-connected CLI; do not silently change provider.');
const mode=process.argv[2]??'smoke';
const write=async(name:string,data:unknown)=>fs.writeFile(path.join(out,name),JSON.stringify(data,null,2));
const cases=[
 {id:'text',domain:'general',source:'Học liệu kiểm thử tự soạn, không phải quy định của trường. Quy trình đọc nguồn có ba bước: đọc nguyên văn, đánh dấu điều chưa biết, đối chiếu trước khi kết luận. Không được đổi “chưa kiểm chứng” thành “đã xác nhận”. Ví dụ: số sinh viên trong lớp chưa được cung cấp; phải ghi thiếu dữ liệu, không tự điền 40. Bản nháp chưa được giảng viên duyệt thì chưa được xuất làm bài giảng chính thức. Sau khi sửa nội dung đã duyệt phải duyệt lại.',checks:['chưa kiểm chứng','duyệt']},
 {id:'formula',domain:'math',source:'Học liệu kiểm thử tự soạn: hàm số y = 2x + 1 với x là số thực không có đơn vị. Khi x = 0 thì y = 1; khi x = 3 thì y = 7; khi x = -2 thì y = -3. Hệ số góc là 2, tung độ gốc là 1. Quy trình tính: nhân x với 2, sau đó cộng 1. Không dùng công thức y = 2(x + 1). Đồ thị là đường thẳng qua (0,1) và (3,7). Bài tập: thay x = -2, tính và kiểm tra bằng phép thế.',checks:['2','7','-3']},
 {id:'data',domain:'economics',source:'Bảng số liệu giả định phục vụ kiểm thử, không phải số liệu khảo sát. Lớp A có 20 sinh viên, lớp B có 30 sinh viên, lớp C có 0 sinh viên. Tổng số là 50. Tỷ lệ A là 40%, B là 60%, C là 0%. Không thay giá trị 0 bằng giá trị mặc định. Biểu đồ cột phải giữ đủ ba nhãn A, B, C; cột C có độ cao bằng 0. Chênh lệch B trừ A là 10 sinh viên. Không suy ra xu hướng theo thời gian vì bảng không có mốc thời gian.',checks:['20','30','50','0%']},
 {id:'diagram',domain:'general',source:'Sơ đồ quy trình giả định dùng kiểm thử gồm Nhập nguồn → Kiểm tra → Duyệt → Xuất. Nhánh “thiếu dữ liệu” từ Kiểm tra quay về Nhập nguồn. Nhánh “đủ dữ liệu” từ Kiểm tra đi đến Duyệt. Nếu giảng viên chưa duyệt thì dừng, không được sang Xuất. Sau khi sửa nội dung, trạng thái duyệt bị hủy và phải quay lại Duyệt. Mũi tên thể hiện thứ tự thao tác, không biểu diễn quan hệ nhân quả tự nhiên.',checks:['thiếu dữ liệu','duyệt']},
 {id:'language',domain:'languages',source:'Học liệu ngoại ngữ kiểm thử tự soạn. “Hello” nghĩa là “Xin chào”. “I do not agree” nghĩa là “Tôi không đồng ý”; không được bỏ từ “not” hoặc “không”. “She has not finished yet” nghĩa là “Cô ấy vẫn chưa hoàn thành”. So sánh “I agree” với “I do not agree” để nhận biết phủ định. Bài tập: đọc hai câu và chọn câu thể hiện không đồng ý. Không dùng bản dịch “Tôi đồng ý” cho câu có “do not”.',checks:['I do not agree','không đồng ý','chưa']},
 {id:'animation',domain:'general',source:'Hoạt hình minh họa kiểm thử: một điểm chuyển từ A đến B trên một đường thẳng khi tiến độ p tăng từ 0 đến 1. Ở p = 0 điểm ở A; ở p = 0.5 điểm ở trung điểm; ở p = 1 điểm ở B. Tiến độ hoạt hình không phải thời gian đo thực tế. Không gắn đơn vị vận tốc m/s hoặc nói đây là kết quả thí nghiệm. Khi tua về p = 0 phải trở lại A; chạy lại cùng p phải cho cùng vị trí. Nhãn bắt buộc: “Hoạt hình minh họa”.',checks:['minh họa','0.5']},
 {id:'interactive',domain:'math',source:'Mô hình tính toán tương tác kiểm thử: y = 2x + 1, x thuộc [-2,3], không có đơn vị. Thanh trượt x có bước 1, mặc định x = 0 và y = 1. Tăng x đến 3 cho y = 7; giảm x đến -2 cho y = -3. Nút Đặt lại đưa x về 0 và y về 1. Cùng một đầu vào phải cho cùng kết quả. Nhãn “Mô hình tính toán giả định” phải hiển thị. Đây không phải thí nghiệm đo đạc. Nút phát hoạt hình không được ghi đè tham số do người học chọn.',checks:['7','-3','Đặt lại']},
];
await write('sources.json',cases);
if(mode==='correct-diagram'){
 const doc=JSON.parse(await fs.readFile(path.join(out,'diagram-storyboard.json'),'utf8'));
 const result=await rewriteSingleBeatWithSettings(settings,{beat:doc.result.beats[3],domain:'general',speechRate:1,instruction:'Sửa lỗi gắn nhãn sai/đúng. Nguồn: mũi tên thể hiện thứ tự thao tác, không biểu diễn quan hệ nhân quả tự nhiên. Phải nói: cách hiểu đúng là mũi tên thể hiện thứ tự thao tác; cách hiểu sai là cho rằng mũi tên biểu diễn quan hệ nhân quả tự nhiên. Không gắn nhãn sai cho câu phủ định đúng với nguồn.'});
 await write('diagram-correction.json',{before:doc.result.beats[3],result,review:'pending independent reading'});console.log(JSON.stringify(result));
}else if(mode==='vlm'){
 const doc=JSON.parse(await fs.readFile(path.join(out,'text-storyboard.json'),'utf8'));
 const result=await auditH5ScreenshotWithVlm({settings,screenshotBase64:(await sharp(await fs.readFile(path.join(out,'text-h5-3-16x9-1.png'))).jpeg().toBuffer()).toString('base64'),beatTitle:doc.result.beats[3].title,narration:doc.result.beats[3].narration,sourceExcerpt:cases[0].source,groundingMode:'strict-source'});
 await write('vlm-cli.json',result);console.log(JSON.stringify(result));
 if(result.skipped)throw new Error('VLM live test did not run');
}else if(mode==='vision'){
 const values=[137,268,394,415,526,638,749,851,962,173,284,395];
 const images=[];
 for(const [i,value]of values.entries()){
  const bytes=await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="300"><rect width="600" height="300" fill="white"/><text x="40" y="90" font-family="Arial" font-size="42">IMAGE ${i+1}</text><text x="40" y="210" font-family="Arial" font-size="72">VALUE ${value}</text></svg>`)).png().toBuffer();
  await fs.writeFile(path.join(out,`vision-source-${i+1}.png`),bytes);
  images.push({mimeType:'image/png',base64:bytes.toString('base64'),assetId:`source-${i+1}`,name:`image-${i+1}`});
 }
 const result=await callAgyCli({model:settings.model,binaryPath:settings.baseUrl,systemPrompt:'Read every supplied image. Return JSON only with keys values (ordered array of the twelve VALUE numbers), unread (array of unread image numbers). Do not guess missing numbers.',userPrompt:'Đọc đủ 12 ảnh theo thứ tự, đặc biệt ảnh 7 đến 12. Giá trị chỉ có trong ảnh, không có trong văn bản.',inlineImages:images,timeoutMs:180000});
 const value=JSON.parse(result.text.replace(/^```(?:json)?\s*|\s*```$/g,''));
 const passed=JSON.stringify(value.values)===JSON.stringify(values)&&value.unread?.length===0;
 await write('vision.json',{expected:values,received:value,passed,result,contentScope:'Only synthetic printed integers; does not establish OCR fidelity for real textbooks.'});
 console.log(JSON.stringify({mode,passed}));
 if(!passed)throw new Error('12-image vision oracle mismatch');
}else if(mode==='smoke'){
 const start=Date.now();
 const result=await callAgyCli({model:settings.model,binaryPath:settings.baseUrl,systemPrompt:'Return JSON only. Do not use tools. Calculate from supplied data only.',userPrompt:'Dữ liệu kiểm thử: A=20, B=30, C=0. Trả {"sum":50,"c":0,"negation":"chưa kiểm chứng"}.',timeoutMs:90000});
 const value=JSON.parse(result.text.replace(/^```(?:json)?\s*|\s*```$/g,''));
 const passed=value.sum===50&&value.c===0&&value.negation==='chưa kiểm chứng';
 await write('smoke.json',{at:new Date().toISOString(),model:settings.model,provider:settings.providerId,durationMs:Date.now()-start,passed,result,usageCaveat:'CLI may estimate token counts; zero application price is not proof of no subscription/quota cost.'});
 console.log(JSON.stringify({mode,passed,durationMs:Date.now()-start}));
 if(!passed)throw new Error('Live smoke oracle mismatch');
}else if(mode==='storyboards'){
 for(const c of cases){
  const file=path.join(out,c.id+'-storyboard.json');
  try {if(JSON.parse(await fs.readFile(file,'utf8')).result){console.log(c.id+' already recorded');continue;}}catch{}
  const input={...createStarterReelProject(),prompt:'Tạo bài giảng đại học từ học liệu đính kèm, đúng 6 cảnh: mở bài, giải thích, ví dụ, đối chiếu, bài tập, tổng kết. Giữ đủ điều kiện, phủ định, số và đơn vị. Chỉ dùng nguồn đính kèm.',domain:c.domain,targetDurationSec:120,depthPreset:'balanced' as const,stylePreset:'slide-lecture' as const,groundingMode:'strict-source' as const,sourceLabel:'AUDIT '+c.id,assets:[{id:'audit-source-'+c.id,name:c.id+'.txt',kind:'document' as const,mimeType:'text/plain',sizeBytes:Buffer.byteLength(c.source),extractedText:c.source}]};
  const start=Date.now();
  try{
   const result=await generateStoryboardWithSettings(settings,input);
   const text=result.beats.map(b=>b.title+' '+b.narration).join('\n');
   const lexicalChecks=c.checks.map(s=>({term:s,present:text.toLocaleLowerCase().includes(s.toLocaleLowerCase())}));
   await write(c.id+'-storyboard.json',{at:new Date().toISOString(),input,sourceSha256:crypto.createHash('sha256').update(c.source).digest('hex'),durationMs:Date.now()-start,result,lexicalChecks,contentReview:'not-yet-reviewed; lexical presence is not semantic verification'});
   console.log(JSON.stringify({case:c.id,scenes:result.beats.length,durationMs:Date.now()-start,lexicalChecks}));
  }catch(e){await write(c.id+'-storyboard.json',{input,error:String(e),durationMs:Date.now()-start});console.log(JSON.stringify({case:c.id,error:String(e)}));}
 }
}else if(mode==='h5'){
 const id=process.argv[3]??'interactive';
 const c=cases.find(c=>c.id===id)!;
 const doc=JSON.parse(await fs.readFile(path.join(out,id+'-storyboard.json'),'utf8'));
 // Preserve the original faulty storyboard as evidence; generate from the independently reviewed correction.
 if(id==='diagram'){
  const correction=JSON.parse(await fs.readFile(path.join(out,'diagram-correction.json'),'utf8'));
  doc.result.beats[3]=correction.result.beat;
  await write('diagram-h5-input.json',{...doc,correctionEvidence:'diagram-correction.json'});
 }
 for(const [i,beat]of doc.result.beats.entries()){
  const prefix=id+'-h5-'+i;
  const redo=process.env.AUDIT_H5_REDO?.split(',').map(Number);
  if(redo&&!redo.includes(i))continue;
  if(redo){
   const archive=path.join(out,'rejected-before-source-rescue-fix');await fs.mkdir(archive,{recursive:true});
   for(const ext of ['.json','.html','-contact.jpg'])try{await fs.copyFile(path.join(out,prefix+ext),path.join(archive,prefix+ext),fs.constants.COPYFILE_EXCL);}catch{}
  }else try{if(JSON.parse(await fs.readFile(path.join(out,prefix+'.json'),'utf8')).result)continue;}catch{}
  try{
   const result=await generateH5SceneWithSettings(settings,{domain:c.domain,projectTitle:doc.result.title,aspectRatio:'16:9',themeId:'cream-editorial',beat,beatIndex:i,totalBeats:doc.result.beats.length,groundingMode:'strict-source',sourceExcerpt:c.source,fullSourceText:c.source,renderMode:redo&&['animation','interactive'].includes(id)?'creative':undefined,customInstruction:id==='interactive'?'Phải có thanh trượt input[type=range] x, kết quả y trong phần tử id y-val và nút Đặt lại hoạt động theo nguồn. x từ -2 đến 3, bước 1, mặc định 0; y=2*x+1. Nhãn Mô hình tính toán giả định. Phân biệt tham số người dùng với tiến độ hoạt hình: __seek và nút phát không được đặt lại x/y; nút Đặt lại mới đặt x=0,y=1. Giữ điều khiển luôn nhìn thấy, không thay bằng slide tĩnh.':redo&&id==='animation'?'Đúng học liệu: một chấm di chuyển thẳng A đến B. Dùng SVG tự vẽ, hiển thị nhãn Hoạt hình minh họa. Ở __seek(0) chấm ở A, __seek(0.5) chính giữa, __seek(1) ở B; vị trí nội suy tuyến tính, không tăng tốc tiến độ chuyển động theo timeline xuất hiện chữ. Tách nhãn p ra khỏi nhãn A, Trung điểm, B. Không thay bằng bộ lọc, đồ thị hàm, sơ đồ hoặc dữ liệu mặc định. Đặt id audit-point cho chấm động, audit-a và audit-b cho các điểm mút SVG circle để kiểm độc lập tọa độ; mọi circle ở cùng hệ tọa độ.':undefined});
   await fs.writeFile(path.join(out,prefix+'.html'),result.h5Html);
   await write(prefix+'.json',{result:{...result,h5Html:undefined},contentReview:'not-yet-reviewed'});
   console.log(JSON.stringify({case:id,beat:i,hasHtml:!!result.h5Html,warning:result.warningVi}));
  }catch(e){await write(prefix+'.json',{error:String(e)});console.log(JSON.stringify({case:id,beat:i,error:String(e)}));}
 }
}else throw new Error('Unknown mode');
await closeBrowserH5Verifier();
