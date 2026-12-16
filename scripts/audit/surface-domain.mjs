import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';

const phase=process.argv[2];
assert(['before','after'].includes(phase));
const out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/surface-domain');
const response=await fetch('http://127.0.0.1:3100/vendor/math-engine.js');
assert(response.ok);
const source=await response.text();
assert.equal(source,await fs.readFile('public/vendor/math-engine.js','utf8'));
const browser=await chromium.launch({channel:'chrome'});
try {
  const records=[];
  for(const [width,height] of [[900,506],[360,640]]) for(const dark of [false,true]){
    const page=await browser.newPage({viewport:{width,height},offline:true});
    await page.setContent(`<meta charset="utf-8"><style>body{margin:0;background:${dark?'#162531':'#faf8f2'};color:${dark?'white':'#192f39'};font:16px system-ui}main{height:100vh;display:grid;grid-template-rows:auto minmax(0,1fr) auto}h1,p{margin:0;padding:1rem}svg{display:block;width:100%;height:100%}</style><main><h1>Miền xác định của z = √x</h1><svg viewBox="0 0 320 230"></svg><p>Với x ≥ 0, mỗi lát cắt theo y có cùng độ cao √x.</p></main>`);
    await page.addScriptTag({content:source});
    const data=await page.evaluate(()=>{
      const m=window.MathViz,svg=document.querySelector('svg');
      const camera=m.createCamera3D({cx:160,cy:154,scale:53,mode:'cabinet'});
      const opts={steps:8,xRange:[-1,1],yRange:[-1,1]};
      function render(fn,overrides) {
        m.clear(svg);window.__H5_CONTRACT_ERRORS__=[];
        let error;
        try{m.drawSurface3D(svg,camera,fn,{...opts,...overrides});}catch(e){error=e.message;}
        return {count:svg.querySelectorAll('polygon').length,error,contract:[...window.__H5_CONTRACT_ERRORS__]};
      }
      const cases={
        zero:render(()=>0),missing:render(()=>NaN),hole:render((x,y)=>x===0&&y===0?Infinity:1),
        wrongType:render(()=>'0'),thrown:render(()=>{throw Error('bad equation')}),
        fractionalSteps:render(()=>1,{steps:6.5}),descending:render(x=>x,{xRange:[1,-1]}),
        twoSteps:render((x,y)=>x+y,{steps:2}),twentyFour:render(()=>0,{steps:24}),
        long:render((x,y)=>x*y,{steps:48}),partial:render(Math.sqrt)
      };
      const polygons=[...svg.querySelectorAll('polygon')].map(poly=>poly.getAttribute('points'));
      m.drawAxes3D(svg,camera,{size:1.5});
      const axes=[...svg.querySelectorAll('line')].map(line=>['x1','y1','x2','y2'].map(k=>Number(line.getAttribute(k))));
      const labels=[...svg.querySelectorAll('text')].map(t=>t.textContent);
      return {cases,polygons,axes,labels};
    });
    // Compute the cabinet view independently of MathViz.project and inspect the emitted SVG vertices.
    const project=(x,y,z)=>[160+53*(x-Math.SQRT2*y/4),154-53*(z-Math.SQRT2*y/4)];
    const expected=[];
    for(let i=0;i<4;i++) for(let j=-4;j<4;j++){
      expected.push([[i,j],[i+1,j],[i+1,j+1],[i,j+1]].map(([a,b])=>project(a/4,b/4,Math.sqrt(a/4)).map(v=>v.toFixed(1)).join(',')).join(' '));
    }
    const actual=new Set(data.polygons),ref=new Set(expected);
    const missing=expected.filter(v=>!actual.has(v)).length,extra=data.polygons.filter(v=>!ref.has(v)).length;
    const axesExpected=[[1.5,0,0],[0,1.5,0],[0,0,1.5]].map(v=>[160,154,...project(...v)]);
    const axisError=Math.max(...data.axes.flatMap((l,i)=>l.map((v,j)=>Math.abs(v-axesExpected[i][j]))));
    records.push({width,height,dark,cases:data.cases,missing,extra,axisError,labels:data.labels});
    if(phase==='after'){
      assert.equal(missing,0);assert.equal(extra,0);assert.equal(data.polygons.length,32);
      for(const [name,count] of Object.entries({zero:64,hole:60,twoSteps:4,twentyFour:576,long:2304}))
        assert.equal(data.cases[name].count,count,name);
      for(const name of ['missing','wrongType','thrown','fractionalSteps','descending']){
        assert.equal(data.cases[name].count,0,name);assert.match(data.cases[name].contract[0],/drawSurface3D/);
      }
      assert.deepEqual(data.labels,['x','y','z']);assert(axisError<=.051);
    }
    await page.screenshot({path:path.join(out,`${phase}-${width}-${dark?'dark':'light'}.png`)});await page.close();
  }
  await fs.writeFile(path.join(out,phase+'.json'),JSON.stringify(records,null,2)+'\n');
}finally{await browser.close()}
