import {strict as assert} from 'node:assert';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';

const phase=process.argv[2];
assert(['before','after'].includes(phase));
const out=path.resolve(import.meta.dirname,'../../docs/full-audit-2026-12-11/subject-plugins-2026-12-12/evm');
const script=await(await fetch('http://localhost:3100/vendor/project-viz.js')).text();
const fixtures=[
  {id:'actual-zero',opts:{periods:['K1','K2'],pv:[20,40],ac:[10,30],ev:[0,0],unit:'triệu đồng'},want:[0,0]},
  {id:'zero-denominators',opts:{periods:['K1'],pv:[0],ac:[0],ev:[4],unit:'triệu đồng'},want:[null,null]},
  {id:'asynchronous',opts:{periods:['K1','K2','K3'],pv:[20,40,60],ac:[8,24,55],ev:[6,18],unit:'triệu đồng'},want:[0.75,0.45]},
  {id:'missing',opts:{periods:['K1','K2'],pv:[20,40]},want:[null,null]},
  {id:'empty',opts:{},want:[null,null]},
  {id:'fraction',opts:{periods:['K1','K2','K3'],pv:[0.1,0.2,0.4],ac:[0,0.1,0.3],ev:[0,0.1,0.2],unit:'triệu đồng'},want:[2/3,0.5]},
];
const browser=await chromium.launch({channel:'chrome'});const results=[];
try {
  for (const viewport of [{width:900,height:506},{width:360,height:640}]) {
    const page=await browser.newPage({viewport});await page.setContent('<html lang="vi"><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0}#stage{width:100vw;height:100vh}</style><div id="stage"></div></html>');
    await page.addScriptTag({content:script});
    for(const dark of (phase==='after'?[false,true]:[viewport.width===360])) for(const test of fixtures){
      const observed=await page.evaluate(opts=>{
        const host=document.getElementById('stage')!;const ctrl=(window as any).ProjectViz.evmCurve(host,opts);
        const states=[1,0,0.5,1].map(p=>{ctrl.setProgress(p);return host.innerHTML;});
        ctrl.setProgress(0.999);
        const finished=host.querySelectorAll('circle[data-evm-value][opacity="0"]').length===0;
        ctrl.setProgress(1);
        const points=Array.from(host.querySelectorAll<SVGCircleElement>('circle[data-evm-value]'),el=>({
          series:el.dataset.evmSeries, period:el.dataset.evmPeriod,value:Number(el.dataset.evmValue),x:el.cx.baseVal.value,y:el.cy.baseVal.value,
        }));
        const ticks=Array.from(host.querySelectorAll('text')).filter(el=>el.getAttribute('text-anchor')==='end').map(el=>el.textContent);
        return {metrics:ctrl.metrics,label:host.textContent,stable:states[0]===states[3],points,ticks,finished};
      },{...test.opts,isDark:dark});
      results.push({id:test.id,viewport,dark,source:test.opts,expected:test.want,...observed});
      if(dark===(viewport.width===360) && (test.id==='asynchronous'||test.id==='fraction'))await page.screenshot({path:path.join(out,phase+'-'+test.id+'-'+viewport.width+'.png')});
    }
    await page.close();
  }
  const page=await browser.newPage();
  await page.setContent('<div id="stage" style="width:360px;height:640px"></div>');
  await page.addScriptTag({content:script});
const result=await page.evaluate(async()=>{
 const host=document.querySelector<HTMLElement>('#stage')!,text='Kỳ nghiệm thu và bàn giao hạ tầng công nghệ thông tin tại cơ sở đào tạo của trường đại học';
 const options={periods:['K1',text],pv:[8,40],ev:[0,18],ac:[8,24],unit:'triệu đồng'};
 const ctrl=(window as any).ProjectViz.evmCurve(host,options);ctrl.setProgress(.4);
 const probe={get image(){const svg=host.querySelector('svg')!,box=svg.getBoundingClientRect();return {viewBox:svg.getAttribute('viewBox'),clipped:Array.from(svg.querySelectorAll('text')).filter(e=>{const b=e.getBoundingClientRect();return b.left<box.left-1 || b.right>box.right+1;}).map(e=>e.textContent),points:[...host.querySelectorAll('circle')].map(e=>Number(e.getAttribute('opacity')))};}};
 const tall=probe.image;host.style.width='900px';host.style.height='506px';await new Promise(r=>setTimeout(r,100));const wide=probe.image;
 const invalid=[];
 for(const change of [{periods:['K1']},{periods:['K1','K1']},{ac:[8,'lỗi']},{ev:[{},18]}]){
    try{(window as any).ProjectViz.evmCurve(host,{...options,...change});invalid.push(false);}catch{invalid.push(true);}
 }
 return {tall,wide,invalid};
});
  await fs.writeFile(path.join(out,'edge-'+phase+'.json'),JSON.stringify(result,null,2));
  if(phase==='after') {
    assert.deepEqual(result.tall.clipped,[]);assert.deepEqual(result.wide.clipped,[]);
    assert.deepEqual(result.invalid,[true,true,true,true]);assert.deepEqual(result.tall.points,result.wide.points);
  }
  await page.close();
  await fs.writeFile(path.join(out,phase+'.json'),JSON.stringify(results,null,2));
  if(phase==='after') for(const row of results){for(const [i,value] of [row.metrics.cpi,row.metrics.spi].entries()){const expected=row.expected[i];if(expected===null)assert.equal(value,null,row.id);else assert(Math.abs(value-expected)<1e-12,row.id);}assert(row.stable);assert(row.finished);
    const points=row.points;
    const keys=['pv','ac','ev'] as const;
    const want=keys.flatMap(series=>(row.source[series]??[]).map((value,i)=>({series,value,period:row.source.periods![i]})));
    assert.deepEqual(points.map(({series,value,period})=>({series,value,period})),want);
    if(points.length>=2){
      const a=points.reduce((a,b)=>a.value<=b.value?a:b), b=points.reduce((a,b)=>a.value>=b.value?a:b);
      if(a.value<b.value) for(const point of points){
        assert(Math.abs(point.y-(a.y+(point.value-a.value)/(b.value-a.value)*(b.y-a.y)))<.001);
      }
    }
    if(row.id==='fraction') assert.deepEqual(row.ticks,['0','0.1','0.2','0.3','0.4']);
    if(row.id==='empty') assert(!row.label?.includes('tỷ'));
}
}finally{await browser.close();}
