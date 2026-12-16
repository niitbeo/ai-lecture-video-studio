import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';

const dir=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/chart');
const phase=process.argv[2] || 'after';
const sources=await Promise.all(['chart.umd.min.js','chart-viz.js'].map(async filename=>{
  const response=await fetch('http://127.0.0.1:3100/vendor/'+filename);
  assert.equal(response.status,200);
  const source=await response.text();
  assert.equal(source,await fs.readFile(path.join('public/vendor',filename),'utf8'));
  return source;
}));
const rows=[];
const browser=await chromium.launch({channel:'chrome'});
try {
  const views = phase === 'before' ? [[960,540,false],[360,640,true]] : [[960,540,false],[360,640,true],[960,540,true],[360,640,false]];
  for(const [w,h,dark] of views) {
    for(const method of ['bar','horizontalBar','stackedBar','line','waterfall','pie','donut']) {
      const page=await browser.newPage({viewport:{width:w,height:h},offline:true});

      const share=['donut','pie'].includes(method), flow=method==='waterfall';
      const title=share?'Phân bổ thời gian học':flow?'Số dư tại các mốc':'Sai lệch của cảm biến';
      await page.setContent('<meta charset="utf-8"><style>body{margin:0;padding:18px;box-sizing:border-box;font:16px system-ui;background:'+(dark?'#0f172a;color:#fafafa':'#fff;color:#121212')+'}h1{font-size:24px}#c{height:58vh}p{font-size:18px}</style><h1>'+title+'</h1><div id="c"></div><p>'+(share?'Lý thuyết 1 phần · Thực hành 3 phần':flow?'Tại mốc cuối, số dư nhập lại là 0 đ.':'Mốc B thiếu số đo. Mốc C ghi nhận đúng 0 mV.')+'</p>');
      for(const source of sources)await page.addScriptTag({content:source});
      const record=await page.evaluate(({method,share,flow})=>{
        const opts=share?{labels:['Lý thuyết','Thực hành'],values:[1,3],centerText:'12,5 giờ'}:
          flow?{labels:['Đầu kỳ','Phát sinh','Số dư mới'],values:[12,-5,0],isTotal:[true,false,true],unit:'đ'}:
          {labels:['A','B','C','D'],datasets:[{label:'Lần 1',data:[-0.025,null,0,2.75]},...(method==='stackedBar'?[{label:'Lần 2',data:[1,2,3,4]}]:[])],unit:'mV'};
        const painted=[];
        const draw=CanvasRenderingContext2D.prototype.fillText;
        CanvasRenderingContext2D.prototype.fillText=function(label,...args){painted.push(String(label));return draw.call(this,label,...args)};
        const viz=ChartViz[method]('#c',opts);
        const samples=[];
        for(const p of [0,.32,1,.32,1]){
          painted.length=0;viz.setProgress(p);
          const meta=viz.chart.getDatasetMeta(0), arcs=share?meta.data.slice(0,2):[];
          samples.push({data:JSON.parse(JSON.stringify(viz.chart.data.datasets[0].data)),painted:[...new Set(painted)],
            arcs:arcs.map(a=>({fraction:(a.endAngle-a.startAngle)/(2*Math.PI),inner:a.innerRadius})),
            vertical:flow || share ? undefined : viz.chart.options.indexAxis!=='y',
            secondEnds:method==='stackedBar'?viz.chart.getDatasetMeta(1).data.map(el=>viz.chart.scales.y.getValueForPixel(el.y)):undefined,
            skip:method==='line'?meta.data.map(a=>a.skip):undefined});
        }
        window.chartAudit=viz;
        return samples;
      },{method,share,flow});
      const final=record[2];
      let invalid;
      if(share)invalid=await page.evaluate(method=>{
        return [[-1,2],[null,2],[0,0]].map(values=>{
          const div=document.createElement('div');document.body.append(div);
          try{const c=ChartViz[method](div,{labels:['A','B'],values});c.setProgress(.25);const ds=[...c.chart.data.datasets[0].data];c.destroy();return ds}
          catch(e){return 'rejected'}finally{div.remove()}
        });
      },method);
      if(phase==='after' && !share)invalid=await page.evaluate(method=>{
        const outcomes=['trống?',true,Infinity].map(bad=>{
          const div=document.createElement('div');document.body.append(div);
          try{const c=ChartViz[method](div,{labels:['A','B'],values:[0,bad],data:[0,bad]});c.destroy();return 'accepted'}
          catch(e){return 'rejected'}finally{div.remove()}
        });
        if(method==='waterfall'){
          const div=document.createElement('div');document.body.append(div);
          const c=ChartViz.waterfall(div,{labels:['A','B','C','D','E'],values:[5,null,2,-3,4],isTotal:[true,false,false,true,false]});
          c.setProgress(1);outcomes.push(JSON.parse(JSON.stringify(c.chart.data.datasets[0].data)));c.destroy();div.remove();
        }
        return outcomes;
      },method);
      if(phase==='after'){
        if(!share)assert.deepEqual(invalid.slice(0,3),['rejected','rejected','rejected']);
        if(flow)assert.deepEqual(invalid[3],[[0,5],null,null,[-3,0],[-3,1]]);
        if(method==='stackedBar')assert(final.secondEnds.every((n,i)=>Math.abs(n-[1,2,3,6.75][i])<1e-7),JSON.stringify(final.secondEnds));
        if(!flow&&!share)assert.equal(final.vertical,method!=='horizontalBar');
        assert.deepEqual(record[1],record[3]);assert.deepEqual(record[2],record[4]);
        if(share){
          assert.deepEqual(invalid.slice(0,2),['rejected','rejected']);assert(invalid[2].every(n=>n===0));
          assert.deepEqual(final.arcs.map(a=>a.fraction),[.25,.75]);
          assert.equal(final.arcs[0].inner===0,method==='pie');assert(final.painted.includes('12,5 giờ'));
        }else if(flow)assert.deepEqual(final.data,[[0,12],[7,12],[0,0]]);
        else {
          assert.deepEqual(final.data,[-.025,null,0,2.75]);assert(record.every(frame=>frame.data[1]===null));
          if(method==='line')assert.deepEqual(final.skip,[false,true,false,false]);
          else if(method!=='stackedBar')assert(final.painted.includes('-0,025 mV') && final.painted.includes('0 mV'));
        }
      }
      await page.screenshot({path:path.join(dir,phase+'-'+method+'-'+w+(dark === (w===360)?'':dark?'-dark':'-light')+'.png')});
      rows.push({method,w,h,dark,samples:record,invalid});await page.close();
    }
  }
}finally{await browser.close()}
await fs.writeFile(path.join(dir,phase+'.json'),JSON.stringify(rows,null,2));
