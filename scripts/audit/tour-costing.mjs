import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/tour');
const base={pax:3,foc:0,markupPct:25,unit:'đ',items:[{name:'Xe',mode:'fixed',cost:100},{name:'Vé',mode:'per-pax',cost:20}]};
// Counts and reference totals are written from the scenario, independently of the implementation.
const cases=[
  ['Chia không hết',base,[160,160/3,67,41,3]],
  ['Một khách miễn phí',{...base,foc:1},[180,60,75,45,3]],
  ['Tròn giá bán xuống',{...base,pax:4,markupPct:0,items:[{...base.items[0],cost:1},base.items[1]]},[81,20.25,20,-1,null]],
  ['Chỉ có biến phí',{...base,markupPct:0,items:[base.items[1]]},[60,20,20,0,1]],
  ['Đơn vị USD',{...base,unit:'USD',items:[{...base.items[0],cost:1},base.items[1]]},[61,61/3,25.42,15.26,1]],
  ['Thiếu tỷ lệ',{...base,markupPct:undefined},[160,160/3,null,null,null]],
  ['Thiếu số miễn phí',{...base,foc:undefined},[null,null,null,null,null]],
  ['Đoàn chưa có khách trả tiền',{...base,pax:0},[100,null,null,null,null]],
  ['Thiếu tiền dòng',{...base,items:[{mode:'fixed',name:'Xe'}]},[null,null,null,null,null]],
  ['Thiếu loại chi phí',{...base,items:[{name:'Vé',cost:20}]},[null,null,null,null,null]],
  ['Rỗng',{},[null,null,null,null,null]],
  ['Tên cũ',{guests:3,freePax:0,marginPct:25,currency:'đ',costs:[{label:'Xe',isFixed:true,price:100},{label:'Vé',isFixed:false,amount:20}]},[160,160/3,67,41,3]],
];
const many={...base,title:'Chiết tính giá tour',items:[...base.items,...Array.from({length:6},(_,i)=>({name:'Khoản chi có tên dài được ghi đầy đủ trong học liệu '+(i+1),mode:'fixed',cost:0}))]};
const browser=await chromium.launch({channel:'chrome'});
try {
 const records=[];
 for(const [width,height] of [[960,540],[360,640]]) for(const dark of [false,true]) {
  const page=await browser.newPage({offline:true,viewport:{width,height}});
  await page.setContent('<style>*{box-sizing:border-box}body{margin:0}main{height:100vh;display:grid;align-items:center}</style><main></main>');
  await page.addScriptTag({path:'public/vendor/hospitality-viz.js'});
  for(const [name,opts,expected] of cases) {
   const result=await page.evaluate(opts=>{
     const controller=HospitalityViz.tourCosting('main',opts);
     const m=HospitalityViz.computeTourCosting(opts);
     const extract=obj=>['totalNetCost','netPerPax','grossPerPax','totalProfit','breakEvenPax'].map(k=>obj[k]);
     return {api:extract(m),rendered:extract(controller.metrics),unit:m.unit,display:document.querySelector('main').innerText};
   },{...opts,isDark:dark});
   for(const values of [result.api,result.rendered]) expected.forEach((v,i)=> v===null?assert.equal(values[i],null,name):assert(Number.isFinite(values[i]) && Math.abs(v-values[i])<1e-8,name+': '+values[i]));
   if(name==='Rỗng') assert(!/20 khách|14\.000\.000|Hòa vốn tại/.test(result.display));
   if(name==='Chia không hết') assert(result.display.includes('41 đ'));
   records.push({width,height,dark,name,...result});
  }
  const movement=await page.evaluate(opts=>{
   const controller=HospitalityViz.tourCosting('main',opts),box=document.querySelector('[data-vendor-viz]');
   const offsets=[0,.5,1,.5].map(p=>{controller.update(p);return box.scrollTop;});
   return {names:Array.from(box.querySelectorAll('[data-tour-item] span:first-child'),el=>el.textContent),offsets};
  },{...many,isDark:dark});
  assert.deepEqual(movement.names,many.items.map(it=>it.name));assert.equal(movement.offsets[1],movement.offsets[3]);
  await page.screenshot({path:path.join(out,'tour-'+width+'-'+(dark?'dark':'light')+'.png')});
  const bad=await page.evaluate(()=>{
    const errs=[];for(const opts of [{pax:-1},{guests:1,pax:2},{items:[{cost:'abc'}]},{pax:1.5}]){
      try{HospitalityViz.tourCosting('main',opts);}catch(e){errs.push(e.message);}
    }return errs;
  });assert.equal(bad.length,4);
  records.push({width,height,dark,movement,bad});await page.close();
 }
 await fs.writeFile(path.join(out,'chrome.json'),JSON.stringify(records,null,2)+'\n');
} finally {await browser.close();}
