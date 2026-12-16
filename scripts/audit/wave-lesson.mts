import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createStarterReelProject} from '../../src/core/video-dsl.ts';
const base='http://127.0.0.1:3199', out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/wave');
const dir=(await fs.readFile('/private/tmp/lecture-wave-runtime-path','utf8')).trim();
assert(dir.startsWith('/private/tmp/lecture-wave-runtime.'));
const pid=execFileSync('lsof',['-nP','-iTCP:3199','-sTCP:LISTEN','-t'],{encoding:'utf8'}).trim();
assert(execFileSync('lsof',['-a','-p',pid,'-d','cwd','-Fn'],{encoding:'utf8'}).split('\n').includes('n'+dir));
const headers={'Content-Type':'application/json',origin:base};
const post=(r:string,body:object)=>fetch(base+'/api/'+r,{method:'POST',headers,body:JSON.stringify(body),signal:AbortSignal.timeout(420000)});
const save=(name:string,data:unknown)=>fs.writeFile(path.join(out,name+'.json'),JSON.stringify(data,null,2));
const options=JSON.parse(await fs.readFile(path.join(out,'source.json'),'utf8'));
const title='Giản đồ xung số qua bốn chu kỳ';
const narration='Đọc giản đồ xung số từ trái sang phải qua bốn chu kỳ. Ở hàng đầu, đồng hồ hạ từ mức cao xuống mức thấp tại đầu mỗi chu kỳ. Đồng hồ ở hàng kế tiếp chuyển theo chiều ngược lại. Tín hiệu cho phép bắt đầu ở mức không, giữ mức một trong hai chu kỳ rồi trở về không. Bus dữ liệu mang lần lượt số không, nhãn vị trí khung dữ liệu thứ hai, giá trị false và nhãn kết thúc. Ở hàng cuối, hai chu kỳ đầu có trở kháng cao. Chu kỳ thứ ba chưa xác định. Chu kỳ cuối về mức không.';
const useTable=process.argv.includes('--table');
const table=[
 'Tín hiệu | Loại | T0 | T1 | T2 | T3',
 'CLK ↓ | clock | N | N | N | N',
 'CLK ↑ | clock | P | P | P | P',
 'ENABLE | logic | 0 | 1 | 1 | 0',
 'BUS | bus | 0 | Vị trí khung dữ liệu thứ hai | false | Kết thúc',
 'OUT | logic | Z | Z | X | 0',
].join('\n');
const source=title+'. '+narration+'\n'+(useTable?table:'```wavejson\n'+JSON.stringify(options)+'\n```');
if(useTable)await fs.writeFile(path.join(out,'source-table.txt'),source);
const fileName='Bản ghi logic.txt';
const form=new FormData();form.append('files',new Blob([source]),fileName);
const ingest=await fetch(base+'/api/ingest',{method:'POST',body:form,headers:{origin:base}});
assert.equal(ingest.status,200);const {assets}=await ingest.json();
const voiceId='vieneu:Mai Anh';
const sound=await post('tts',{mode:'single-beat',text:narration,voiceId,speechRate:.9});
assert.equal(sound.status,200);const audio=await sound.json();assert(audio.audioId);
const starter=createStarterReelProject();
const beat={...starter.beats[0],id:'pulse',title,narration,sourceRef:fileName,sourceExcerpt:source,sourceAnchor:title,diagramLabels:[],visualMode:'h5-scene',durationMs:audio.durationMs,audioId:audio.audioId,audioUrl:audio.audioUrl};
const project={...starter,title,domain:'Điện tử số',assets,beats:[beat],voiceId,speechRate:.9,groundingMode:'strict-source',brandKit:{...starter.brandKit,enabled:false}};
const create=async(b:object)=>{const r=await post('projects',b);assert.equal(r.status,200);return(await r.json()).project;};
const review=(p:any)=>post('projects/review',{projectId:p.id,revision:p.revision,confirmed:true});
const draw=(opts:object)=>'<!doctype html><html lang="vi"><meta charset="utf-8"><body><main class="h5-stage"><header class="h5-hdr"><h1 class="h5-title">'+title+'</h1></header><div class="h5-body"><div id="wave" style="width:100%;height:56vh"></div></div></main><script>const v=WaveViz.timing("#wave",'+JSON.stringify(opts)+');window.__seek=p=>v.setProgress(p);</script></body></html>';
const tests=[];
for(const [name,opts,excerpt,expected] of [
  ['đảo cạnh', {...options,signals:options.signals.map((s:any,i:number)=>i===0?{...s,wave:'P...'}:s)},source,422],
  ['đổi dữ liệu bus', {...options,signals:options.signals.map((s:any,i:number)=>i===3?{...s,data:[1,'Vị trí khung dữ liệu thứ hai',false,'Kết thúc']}:s)},source,422],
  ['đổi cả dữ liệu và trích dẫn', {...options,signals:options.signals.map((s:any,i:number)=>i===3?{...s,data:[1,'Vị trí khung dữ liệu thứ hai',false,'Kết thúc']}:s)},useTable?source.replace('BUS | bus | 0','BUS | bus | 1'):source.replace('[0,','[1,'),422],
  ['thay giản đồ bằng chữ', null,source,422],
  ['bản chuẩn', options,source,200],
] as const){
 const p=await create({...project,beats:[{...beat,h5Html:opts?draw(opts):'<html><body><main class="h5-stage"><h1>Giản đồ xung số</h1><p>Quan sát tín hiệu qua bốn chu kỳ.</p></main><script>window.__seek=p=>{};</script></body></html>',sourceExcerpt:excerpt}]});
 const r=await review(p),reply=await r.json();
 tests.push({name,status:r.status,issues:reply.issues});await save('reviews',tests);
 assert.equal(r.status,expected,JSON.stringify(reply.issues));
 if(expected===422)assert(reply.issues.some((i:any)=>i.code===(name==='đổi cả dữ liệu và trích dẫn'?'SOURCE_REVIEW':'VENDOR_CONTRACT_ERROR')));
}
let html;
if(process.argv.includes('--reuse-generated'))html=await fs.readFile(path.join(out,'generated.h5.html'),'utf8');
else {
 const draft=await create(project);
 const response=await post('generate-h5',{mode:'single',projectId:draft.id,beatId:beat.id,customInstruction:'Dùng hàm WaveViz.timing duy nhất để vẽ giản đồ theo nguyên văn bản ghi tín hiệu trong học liệu. Giữ nguyên 5 hàng, dấu mũi tên và dữ liệu, including false và 0. Thuật ngữ N là cạnh xuống, P cạnh lên. Thể hiện con trỏ theo __seek. Chữ gọn, vừa trên điện thoại, không thêm bảng lặp lại giản đồ.'});
 const ai=await response.json();await save('generation',{status:response.status,usage:ai.usage,fallback:ai.usedFallback,error:ai.error});
 assert.equal(response.status,200,ai.error);html=ai.h5Html;assert.match(html,/WaveViz\s*\.\s*timing\s*\(/);
 await fs.writeFile(path.join(out,'generated.h5.html'),html);
}
const records=[];
for(const [aspect,name] of [['16:9','wide'],['9:16','portrait']]){
 const p=await create({...project,aspectRatio:aspect,beats:[{...beat,h5Html:html}]});
 const blocked=await post('export-html',{projectId:p.id});assert.equal(blocked.status,422);
 const r=await review(p),reply=await r.json();
 const entry={id:p.id,name,blocked:blocked.status,review:r.status,issues:reply.issues,methods:['wave'],durations:[beat.durationMs],exports:[] as string[]};
 records.push(entry);await save('chapter',records);assert.equal(r.status,200,JSON.stringify(reply.issues));
 for(const ext of ['html','pdf']){
   const res=await post('export-'+ext,{projectId:p.id});assert.equal(res.status,200,res.ok?'':await res.text());
   await fs.writeFile(path.join(out,'chapter-'+name+'.'+ext),Buffer.from(await res.arrayBuffer()));entry.exports.push(ext);
 }
 await save('chapter',records);
}
