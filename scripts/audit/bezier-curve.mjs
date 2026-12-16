import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';

const phase=process.argv[2];
assert(['before','after'].includes(phase));
const out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/bezier');
await fs.mkdir(out,{recursive:true});
const response=await fetch('http://127.0.0.1:3100/vendor/design-viz.js');
assert.equal(response.status,200);
const code=await response.text();
assert.equal(code,await fs.readFile('public/vendor/design-viz.js','utf8'));
const browser=await chromium.launch({channel:'chrome'});
const records=[];
try {
  for(const [width,height,isDark] of [[960,540,false],[360,640,true],[960,540,true],[360,640,false]]){
    const page=await browser.newPage({viewport:{width,height},offline:true});
    await page.setContent('<style>body{margin:0;padding:4vw;background:#faf8f3;font:16px system-ui;color:#17202a}h1{font-size:22px}main{height:70vh}</style><h1>Nội suy đường Bézier</h1><main id="sim"></main>');
    await page.addScriptTag({content:code});
    const data=await page.evaluate(({isDark})=>{
      const samples=[
        [[0,0],[2,4],[4,0]],
        [[0,0],[0,6],[8,6],[8,0]],
        [[-100,-50],[-100,-50],[20,-50]],
        [[1,1],[1,1],[1,1]],
        [[.1,.9],[.4,.1],[.9,.7]],
      ];
      const legacy=DesignViz.bezierLab('#sim',{p0:{x:0.1,y:.1},p1:{x:.5,y:.9},p2:{x:.9,y:.1}});
      const oldSvg=document.querySelector('#sim svg');
      const legacyDown=oldSvg.getAttribute('data-bezier-system')==='screen';
      legacy.setProgress(.5);
      const legacyMid=document.querySelector('[data-bezier-result]')?.textContent;
      const states=samples.map(points=>{
        const viz=DesignViz.bezierLab('#sim',{points,isDark,coordinateSystem:'cartesian'});
        const svg=document.querySelector('#sim svg'),curve=svg.querySelectorAll('path')[1];
        const pen=svg.querySelector('circle[r="6.5"]');
        return [0,.25,.5,1,.25,0].map(t=>{
          viz.setProgress(t);
          const nodes=[...svg.querySelectorAll('[data-bezier-control]')].map(n=>JSON.parse(n.dataset.bezierControl));
          const length=curve.getTotalLength(),offset=Number(curve.getAttribute('stroke-dashoffset')||0);
          const tip=curve.getPointAtLength(Math.max(0,length-offset));
          return {t,text:svg.parentElement.querySelector('[data-bezier-result]')?.textContent||[...svg.querySelectorAll('text')].find(e=>e.textContent.includes('Tham số'))?.textContent,tip:[tip.x,tip.y],pen:[+pen.getAttribute('cx'),+pen.getAttribute('cy')],nodes};
        });
      });
      function rejects(options){try{DesignViz.bezierLab('#sim',options);return false;}catch{return true;}}
      const rejected=[{points:[]},{p0:[0,0],p2:[4,0]},{points:[[0,0],[null,0],[2,0]]},{points:[[0,0],[1,1],[2,1],[3,2],[4,3]]}].map(rejects);
      DesignViz.bezierLab('#sim',{points:samples[1],isDark,coordinateSystem:'cartesian'}).setProgress(.25);
      return {samples,states,rejected,legacyDown,legacyMid};
    },{isDark});
    if(phase==='after')await page.screenshot({path:path.join(out,width+(isDark?'-dark':'-light')+'.png')});
    records.push({width,height,isDark,...data});
    await page.close();
  }
} finally {await browser.close();}
await fs.writeFile(path.join(out,phase+'.json'),JSON.stringify(records,null,2));
if(phase==='after')for(const {samples,states,rejected,legacyDown,legacyMid} of records){
  assert(rejected.every(Boolean));assert(legacyDown);assert.match(legacyMid,/\(0.5, 0.5\)/);
  states.forEach((seq,i)=>{
    const points=samples[i];
    for(const {t,text,tip,pen,nodes} of seq){
      const u=1-t;
      const weights=points.length===3?[u*u,2*u*t,t*t]:[u**3,3*u*u*t,3*u*t*t,t**3];
      const expected=[0,1].map(axis=>points.reduce((sum,p,k)=>sum+weights[k]*p[axis],0));
      const match=text?.match(/B\(t\)\s*[=≈]\s*\(([-\d.e+]+), ([-\d.e+]+)\)/);
      assert(match,text);
      expected.forEach((x,k)=>assert(Math.abs(x-Number(match[k+1]))<0.00051,text));
      assert(Math.hypot(tip[0]-pen[0],tip[1]-pen[1])<.16,'Vệt vẽ lệch điểm đang tính');
      assert.deepEqual(nodes,points);
    }
    assert.deepEqual(seq[0],seq[5]);assert.deepEqual(seq[1],seq[4]);
  });
}
