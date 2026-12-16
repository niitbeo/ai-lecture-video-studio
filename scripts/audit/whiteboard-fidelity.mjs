import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';

const phase=process.argv[2];
assert(['before','after'].includes(phase));
const out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/whiteboard');
const steps=[
  {badge:'A',label:'Soạn bản nháp',note:'Ghi lại giả thiết và cả trường hợp kết quả bằng 0.'},
  {badge:'B',label:'Đối chiếu nguồn',note:'Giữ đúng đơn vị, dấu âm và điều kiện áp dụng.'},
  {badge:'C',label:'Duyệt bản sửa',note:'Nếu còn sai thì quay lại bản nháp, chưa xuất bản.'},
];
const branches=[{label:'Lời trích',detail:'Chép nguyên văn và ghi rõ trang trong giáo trình.'},{label:'Bản diễn giải',detail:'Khi diễn giải một nhận định, giữ cả điều kiện giới hạn của ví dụ và đặc biệt là từ phủ định ở cuối câu.'}];
const browser=await chromium.launch({channel:'chrome'});
try{
 const records=[];
 for (const [w,h] of [[960,540],[360,640]]) for (const dark of [false,true]){
  const page=await browser.newPage({viewport:{width:w,height:h}});
  await page.setContent('<!doctype html><meta charset="utf-8"><style>body{margin:0;background:'+(dark?'#18202e':'#fafaf8')+'}#host{height:100vh;width:100vw}</style><div id="host"></div>');
  await page.addScriptTag({path:path.resolve('public/vendor/whiteboard-viz.js')});
  for(const [method,opts] of [
   ['sketchFlow',{title:'Quy trình duyệt học liệu',steps,cyclic:true}],
   ['board',{title:'Ba bước đối chiếu',steps:steps.map(s=>s.label),cyclic:false}],
   ['conceptPin',{title:'Trích dẫn và diễn giải',centerLabel:'Nội dung bám nguồn',callouts:branches}],
  ]){
   const result=await page.evaluate(({method,opts})=>{
    const host=document.querySelector('#host');const ctl=WhiteboardViz[method](host,opts);
    const snap=p=>{ctl.setProgress(p);return [...host.querySelectorAll('path,g,text')].map(el=>[el.getAttribute('d'),el.getAttribute('opacity'),el.getAttribute('stroke-dashoffset'),el.getAttribute('transform')]);};
    const start=snap(0),mid=snap(.42);snap(1);const sameMid=JSON.stringify(mid)===JSON.stringify(snap(.42)),sameStart=JSON.stringify(start)===JSON.stringify(snap(0));snap(1);
    const svg=host.querySelector('svg'),vb=svg.viewBox.baseVal;
    return {text:[...svg.querySelectorAll('text')].map(t=>t.textContent).join(' ').replace(/\s+/g,' ').trim(),viewBox:[vb.width,vb.height],sameStart,sameMid,
      shafts:[...svg.querySelectorAll('[data-board-from]')].map(p=>[p.dataset.boardFrom,p.dataset.boardTo]),
      arrowheads:svg.querySelectorAll('path[stroke-linejoin="round"][stroke-width="2.5"][stroke-dasharray]').length};
   },{method,opts});
   if(phase==='after'){
    for(const s of method==='conceptPin' ? branches.flatMap(b=>[b.label,b.detail]): (method==='board'?steps.map(s=>s.label):steps.flatMap(s=>[s.label,s.note])))assert(result.text.includes(s),method+' missing '+s);
    const expected=method==='conceptPin'?[['center','0'],['center','1']]:method==='sketchFlow'?[['0','1'],['1','2'],['2','0']]:[['0','1'],['1','2']];
    assert.deepEqual(result.shafts,expected);assert(result.sameStart&&result.sameMid);
    if(w<h)assert(result.viewBox[1]>result.viewBox[0]);
   }
   records.push({method,w,h,dark,...result});
   await page.screenshot({path:path.join(out,[phase,method,w,dark?'dark':'light'].join('-')+'.png')});
  }
  for(const [method,opts] of [['sketchFlow',{steps:[]}],['conceptPin',{callouts:[]}],['board',{steps:Array.from({length:7},(_,i)=>({label:'Bước '+i}))}]]){
   const r=await page.evaluate(({method,opts})=>{const host=document.querySelector('#host');WhiteboardViz[method](host,opts);return {text:host.textContent,errors:window.__H5_CONTRACT_ERRORS__?.slice()??[]};},{method,opts});
   records.push({method,w,h,dark,invalid:true,...r});if(phase==='after')assert(r.errors.length&&!r.text.includes('KPI')&&!r.text.includes('Khái niệm & định nghĩa chuẩn'));
  }
  await page.close();
 }
 await fs.writeFile(path.join(out,phase+'.json'),JSON.stringify(records,null,2));
}finally{await browser.close();}
