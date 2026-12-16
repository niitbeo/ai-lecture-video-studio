import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';

const dir=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/chart');
const scripts=[];
for(const file of ['chart.umd.min.js','chart-viz.js']){
  const response=await fetch('http://127.0.0.1:3100/vendor/'+file); assert(response.ok);
  scripts.push(await response.text());
}
const labels=['Quan sát ở đầu chu kỳ khi cảm biến vừa được cấp nguồn','Đọc lại tín hiệu sau khi thiết bị đã ổn định nhiệt','Đo lặp sau khi kết thúc chu kỳ hiệu chuẩn'];
const report=[];
const browser=await chromium.launch({channel:'chrome'});
try{
  for(const method of ['bar','horizontalBar','stackedBar','line','waterfall','pie','donut']){
    const p=await browser.newPage({viewport:{width:360,height:640},offline:true});
    await p.setContent('<meta charset="utf-8"><style>body{margin:12px;font:16px system-ui}#chart{height:405px;width:336px}</style><h2>Đối chiếu ba mốc đo</h2><div id="chart"></div>');
    for(const src of scripts)await p.addScriptTag({content:src});
    const metrics=await p.evaluate(({method,labels})=>{
      const boxes=[];const proto=CanvasRenderingContext2D.prototype,prior=proto.fillText;
      proto.fillText=function(text,x,y,maxWidth){
        const measure=this.measureText(text);
        const width=Math.min(measure.width,maxWidth ?? Infinity),align=this.textAlign;
        const left=x-(align==='center'?width/2:align==='right'||align==='end'?width:0);
        const m=this.getTransform(),pts=[[left,y-9],[left+width,y-9],[left,y+2],[left+width,y+2]].map(([px,py])=>new DOMPoint(px,py).matrixTransform(m));
        boxes.push({text:String(text),left:Math.min(...pts.map(p=>p.x)),right:Math.max(...pts.map(p=>p.x)),top:Math.min(...pts.map(p=>p.y)),bottom:Math.max(...pts.map(p=>p.y))});
        return prior.apply(this,arguments);
      };
      const values=[2,4,6],opts={labels,values,data:values,unit:'mV',datasets:[{label:'Lần một',data:values},...(method==='stackedBar'?[{label:'Lần hai',data:[3,2,1]}]:[])]};
      const plot=ChartViz[method]('#chart',opts);
      boxes.length=0;plot.setProgress(1);
      const area=plot.chart.chartArea;
      return {plot:[area.width,area.height],labels:plot.chart.data.labels.slice(0,3),
        paint:boxes.filter(b=>!/^[-\d., %]+$/.test(b.text)),size:[plot.chart.canvas.width,plot.chart.canvas.height]};
    },{method,labels});
    assert.deepEqual(metrics.labels,labels);
    assert(metrics.plot[0] >= 110 && metrics.plot[1] >= 100,method+' plot '+metrics.plot);
    for (const text of metrics.paint) assert(text.left>=-2 && text.right<=metrics.size[0]+2, method+' crops '+text.text);
    const displayed=metrics.paint.map(b=>b.text).join(' ');
    for(const label of labels)assert(displayed.includes(label),method+' omits '+label);

    await p.screenshot({path:path.join(dir,'long-'+method+'.png')});
    report.push({method,...metrics});await p.close();
  }
}finally{await browser.close()}
await fs.writeFile(path.join(dir,'long-labels.json'),JSON.stringify(report,null,2));
