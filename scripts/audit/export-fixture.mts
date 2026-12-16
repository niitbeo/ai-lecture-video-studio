import fs from 'node:fs/promises';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createStarterReelProject,DEFAULT_BRAND_KIT} from '../../src/core/video-dsl.ts';
import {compileProjectSubtitles} from '../../src/core/openapi-spec.ts';
import {H5_MULTIDOMAIN_TEMPLATES} from '../../src/core/h5-templates.ts';
import {buildStandaloneLmsHtml} from '../../src/server/lms-html-exporter.ts';
import {createProject} from '../../src/server/project-repository.ts';
import {POST as review} from '../../src/app/api/projects/review/route.ts';
import {NextRequest} from 'next/server';
const out=process.env.AUDIT_EXPORT_OUT!;
if (!/^\/(?:private\/)?tmp\/lecture-audit-/.test(process.cwd()) || !out) throw new Error('Run only in an isolated /tmp/lecture-audit-* workspace with AUDIT_EXPORT_OUT.');
if (process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.REDIS_URL) throw new Error('External storage must be disabled for fixtures.');
await fs.mkdir('data/tts-cache',{recursive:true});
await fs.writeFile('data/projects.json',JSON.stringify({projects:[],tokenHistory:[]}));
const texts=['Đây là dữ liệu kiểm thử, không phải bài giảng đã nghiệm thu.','Một cộng một bằng hai.','Mười phần trăm của một trăm là mười.','Dữ liệu đi từ đầu vào đến đầu ra.','Hello có nghĩa là xin chào.','Hoạt hình này chỉ dùng để minh họa.','Đổi tham số rồi đặt lại để kiểm tra tương tác.'];
const titles=['Văn bản và tiếng Việt','Công thức','Số liệu','Sơ đồ','Ngoại ngữ','Hoạt hình','Tương tác'];
const custom=(body:string,script='window.__seek=function(){}')=>`<!doctype html><html><head><meta charset="utf-8"><style>body{font-family:Arial;background:#fff9ee;color:#172033;margin:0;padding:80px 60px;font-size:32px}button,input{font-size:24px}svg{width:100%;height:300px}</style></head><body>${body}<script>${script}</script></body></html>`;
const scenes=[custom('<h1>Không bỏ mất nội dung</h1><p>Phủ định: Không đổi 0% thành 10%.</p>'),custom('<h1>Công thức</h1><div id="math"></div>',"MathViz.renderTex('#math','1+1=2',{displayMode:true});window.__seek=function(){}"),custom('<h1>Số liệu</h1><div id="chart" style="height:300px"></div>',"var chart=ChartViz.bar('#chart',{labels:['Mẫu A','Mẫu B'],values:[10,20]});window.__seek=function(p){chart.setProgress(p)}"),custom('<h1>Sơ đồ</h1><div id="diagram" style="height:300px"></div>',"var d=FlowLayout.archDiagram('#diagram',{nodes:[{id:'a',label:'Đầu vào',col:0},{id:'b',label:'Đầu ra',col:1}],edges:[{from:'a',to:'b'}]});window.__seek=function(p){d.setProgress(p)}"),custom('<h1>Hello — Xin chào</h1><p>你好 · こんにちは</p>'),H5_MULTIDOMAIN_TEMPLATES.find(s=>s.id==='h5-physics-wave')!.buildHtml(),custom('<h1>Tương tác mẫu: y = 2x</h1><label>x <input id="parameter" type="range" min="0" max="10" value="2"></label><p id="answer">y = 4</p><button id="reset">Đặt lại</button>',"function update(){document.getElementById('answer').textContent='y = '+2*Number(document.getElementById('parameter').value)}document.getElementById('parameter').oninput=update;document.getElementById('reset').onclick=function(){document.getElementById('parameter').value='2';update()};window.__seek=function(){}")];
const base=createStarterReelProject();const beats=[];
for(let i=0;i<texts.length;i++){
 const wav=path.join(out,`voice-${i}.wav`);
 try { await fs.access(wav); } catch {
  const res=await fetch('http://127.0.0.1:8018/tts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:texts[i]}),signal:AbortSignal.timeout(180000)});if(!res.ok)throw new Error('Local TTS failed: '+res.status);
  await fs.writeFile(wav,Buffer.from(await res.arrayBuffer()));
 }
 const id='audit-voice-'+i;execFileSync('ffmpeg',['-v','error','-y','-i',wav,'-codec:a','libmp3lame',`data/tts-cache/${id}.mp3`]);
 const seconds=Number(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','default=nw=1:nk=1',`data/tts-cache/${id}.mp3`],{encoding:'utf8'}));
 beats.push({...base.beats[0],id:'audit-beat-'+i,title:titles[i],narration:texts[i],narrationEn:undefined,sourceRef:undefined,sourceAnchor:undefined,diagramLabels:[],visualMode:'h5-scene' as const,h5Html:scenes[i],h5TemplateId:'audit-'+i,audioId:id,durationMs:Math.ceil(seconds*1000)+700});
}
let project=await createProject({...base,id:'audit-local-seven-cases',title:'AUDIT ONLY — Bảy loại học liệu',assets:[],groundingMode:'open-knowledge',beats,aspectRatio:'16:9',themeId:'cream-editorial',brandKit:{...DEFAULT_BRAND_KIT,enabled:true,schoolName:'ĐẠI HỌC · KIỂM THỬ',lecturerName:'Dữ liệu mẫu'}} as any);
const response=await review(new NextRequest('http://localhost:3100/api/projects/review',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({projectId:project.id,revision:project.revision,confirmed:true})}));if(response.status!==200)throw new Error(await response.text());project=(await response.json()).project;
await fs.writeFile(path.join(out,'project.json'),JSON.stringify(project,null,2));
const lms=await buildStandaloneLmsHtml(project,{requireAudio:true});await fs.writeFile(path.join(out,'lecture.html'),lms.html);
await fs.writeFile(path.join(out,'lecture.vtt'),compileProjectSubtitles(project,'vtt'));
await fs.writeFile(path.join(out,'lecture.srt'),compileProjectSubtitles(project,'srt')); 
console.log(JSON.stringify({id:project.id,revision:project.revision,beats:project.beats.length,durationMs:project.beats.reduce((n,b)=>n+b.durationMs,0),audioCount:lms.embeddedAudioCount}));
