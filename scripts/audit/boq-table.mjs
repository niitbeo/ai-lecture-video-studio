import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';

const out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/boq');
const longName='Gia công và lắp đặt toàn bộ phụ kiện cho cửa đi theo đúng chi tiết thiết kế của phòng học';
const sample={title:'Dự toán khu thực hành',currency:'nghìn đồng',vatPct:.5,items:[
  {code:'A',name:'Hoàn thiện tường',unit:'m²',qty:1.125,unitPrice:120},
  {code:'B',name:'Chưa thi công',unit:'m',qty:0,unitPrice:25},
  {code:'C',name:'Phụ kiện cửa',unit:'bộ',qty:2,unitPrice:7.5},
]};
const cases={
  example:sample, empty:{}, unknownTax:{items:[{name:'Dòng A',qty:1,price:500}]},
  zeroDimension:{currency:'đồng',vatPct:0,items:[{name:'Khối lượng bằng 0',l:6,w:0,h:2,count:3,price:125000}]},
  partialVolume:{items:[{name:'Thiếu chiều cao',unit:'m³',l:4,w:2,price:1}]},
  missingPrice:{items:[{name:'Thiếu giá',qty:5}]},
  mixedMissing:{items:[sample.items[0],{name:'Thiếu giá',qty:2}]},
  missingQty:{items:[{name:'Thiếu khối lượng',price:2}]}, invalid:{items:[{name:'Lỗi',qty:-1,price:100}]},
  falseNumber:{items:[{name:'Lỗi',qty:true,price:0}]}, blank:{items:[{name:'Lỗi',qty:' ',price:' '}]},
  excessiveTax:{...sample,vatPct:110},
  legacy:{vatRate:.08,rows:[{code:'AF.112',name:'Móng',l:2.4,w:2.4,h:.9,count:6,price:1580000}]},
  free:{vatPct:0,items:[{name:'Cấp miễn phí',qty:4,price:0}]},
  fractional:{currency:'đồng',vatPct:0,items:[{name:'Làm tròn tiền đồng',qty:'1,5',unitPrice:3}]},
  long:{...sample,items:Array.from({length:20},(_,n)=>({code:'CV'+(n+1),name:longName,unit:'bộ',qty:n,price:7.5}))},
};
const browser=await chromium.launch({channel:'chrome'});
try{
  for(const [mode,file] of [['before',process.argv[2]],['after','public/vendor/project-viz.js']]){
    if(!file)continue;
    const record=[];
    for(const [w,h] of [[960,540],[360,640]]) for(const dark of [false,true]){
      const page=await browser.newPage({offline:true,viewport:{width:w,height:h}});
      await page.setContent('<style>*{box-sizing:border-box}body{margin:0}main{width:100vw;height:100vh}</style><main></main>');
      await page.addScriptTag({path:file});
      const results=await page.evaluate(({cases,dark})=>{
        const host=document.querySelector('main');
        return Object.fromEntries(Object.entries(cases).map(([key,data])=>{
          try {
            const m=ProjectViz.boqTable(host,{...data,isDark:dark});
            function read(p){m.setProgress(p);const pane=host.querySelector('.boq-scroll');return {top:pane?.scrollTop};}
            const states=[0,.5,1,.5,0].map(read);
            return [key,{totals:m.totals,text:(host.innerText||host.textContent).slice(0,6000),rows:host.querySelectorAll('tbody tr').length,states,horizontalOverflow:host.scrollWidth>host.clientWidth+1}];
          } catch(e){return [key,{error:e.message}];}
        }));
      },{cases,dark});
      if(mode==='after'){
        for(const key of ['partialVolume','empty','invalid','falseNumber','blank','excessiveTax','missingPrice','mixedMissing','missingQty']) assert.match(results[key].error,/ProjectViz.boqTable/);
        assert.deepEqual(results.example.totals,{subtotal:150,vatAmount:.75,grandTotal:150.75});
        assert.deepEqual(results.unknownTax.totals,{subtotal:500,vatAmount:null,grandTotal:null});
        for(const key of ['zeroDimension','free'])assert.deepEqual(results[key].totals,{subtotal:0,vatAmount:0,grandTotal:0});
        assert.equal(results.legacy.totals.subtotal,49138000);assert.equal(results.legacy.totals.vatAmount,3931040);
        assert.equal(results.fractional.totals.grandTotal,5);
        assert.equal(results.long.rows,20);assert.ok(results.long.text.includes(longName));
        assert.ok(results.long.states[2].top>results.long.states[0].top);assert.deepEqual(results.long.states[0],results.long.states[4]);
        assert.ok(Object.values(results).every(r=>!r.horizontalOverflow));
      }
      await page.evaluate(({data,dark})=>ProjectViz.boqTable(document.querySelector('main'),{...data,isDark:dark}).setProgress(1),{data:sample,dark});
      await page.screenshot({path:path.join(out,mode+'-'+w+'-'+(dark?'dark':'light')+'.png')});
      record.push({width:w,height:h,dark,results});await page.close();
    }
    await fs.writeFile(path.join(out,mode+'.json'),JSON.stringify(record,null,2)+'\n');
  }
}finally{await browser.close();}
