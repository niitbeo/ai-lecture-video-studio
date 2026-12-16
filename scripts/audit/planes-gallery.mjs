import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';

const dir=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12');
const archived=await fs.readFile(path.join(dir,'oscilloscope/lesson.html'),'utf8');
const original=Buffer.from(archived.match(/"math-engine\.js":"data:[^"]*?;base64,([A-Za-z0-9+/=]+)"/)[1],'base64');
const hash=data=>createHash('sha256').update(data).digest('hex');
assert.equal(hash(original),JSON.parse(await fs.readFile(path.join(dir,'oscilloscope/live-3100.json'),'utf8')).verifiedFiles['math-engine.js']);
const now=await(await fetch('http://localhost:3100/vendor/math-engine.js')).text();
assert.equal(now,await fs.readFile('public/vendor/math-engine.js','utf8'));
const browser=await chromium.launch({channel:'chrome'});
try{
 const results=[];
 for(const [phase,code] of [['before',original.toString()],['after',now]]){
  for(const [width,height] of [[960,540],[360,640]])for(const dark of [false,true]){
   const page=await browser.newPage({viewport:{width,height}});
   await page.setContent('<style>*{box-sizing:border-box}body{margin:0;font:16px system-ui;color:'+(dark?'#f3f6ff;background:#101827':'#0f172a;background:#f5f6fa')+'}main{padding:18px;height:100vh;display:grid;grid-template-rows:auto minmax(0,1fr) auto;gap:8px}h1{font-size:clamp(20px,3vw,28px);margin:0}p{margin:0}svg{width:100%;height:100%}</style><main><h1>Giao tuyến của hai mặt phẳng</h1><svg></svg><p>P chứa A, B và C. Q cắt P theo đường thẳng đi qua B và C.</p></main>');
   await page.addScriptTag({content:code});
   const obs=await page.evaluate(({w,h,dark})=>{
    const svg=document.querySelector('svg'),m=window.MathViz,box=svg.getBoundingClientRect();
    svg.setAttribute('viewBox','0 0 '+box.width+' '+box.height);
    // Render identical geometry at a small scale, which must not alter normals or camera fit.
    const s=1e-6;
    const A=[0,0,0],B=[0,2*s,0],C=[0,0,2*s],D=[2*s,2*s,0],E=[2*s,0,2*s];
    const cam=m.fitCamera3D([A,B,C,D,E],{width:box.width,height:box.height,mode:'orthographic',padding:46,yaw:.62,pitch:.45});
    m.drawPlane3D(svg,cam,[A,B,C],{stroke:'#1783ba',fill:'rgba(16,133,191,.22)'});
    m.drawPlane3D(svg,cam,[B,C,E,D],{stroke:'#af7912',fill:'rgba(226,161,25,.22)'});
    const p=m.planeFromPoints(A,B,C),q=m.planeFromPoints(B,C,D),intersection=m.intersectPlanes(p,q);
    if(!intersection.parallel){
      // Project the known endpoints along the calculated intersection to bound the visible segment.
      const onLine=v=>{const k=v.reduce((t,x,i)=>t+(x-intersection.point[i])*intersection.dir[i],0);return intersection.point.map((x,i)=>x+k*intersection.dir[i]);};
      m.drawSegment3D(svg,cam,onLine(B),onLine(C),{stroke:dark?'#ff849f':'#b91c46',strokeWidth:4,startDot:true,endDot:true});
    }
    m.placeLabels(svg,[A,B,C].map((pt,i)=>{const xy=cam.project(pt);return {text:'ABC'[i],x:xy.x,y:xy.y,dx:[-15,14,10][i],dy:[14,15,-15][i],color:dark?'#ffffff':'#0f172a',bg:dark?'#192435':'#ffffff'};}),{width:box.width,height:box.height});
    const rect=svg.querySelector('polygon').getBoundingClientRect();
    return {w,h,dark,intersection,planePixels:[rect.width,rect.height],labels:[...svg.querySelectorAll('text')].map(e=>e.textContent)};
   },{w:width,h:height,dark});
   results.push({phase,...obs});if(dark===(width===360))await page.screenshot({path:path.join(dir,'planes',phase+'-intersection-'+width+'.png')});
   if(phase==='after'){assert.equal(obs.intersection.parallel,false);assert(obs.planePixels.every(x=>x>30));assert.deepEqual(obs.labels,['A','B','C']);}
   await page.close();
  }
 }
 await fs.writeFile(path.join(dir,'planes/gallery.json'),JSON.stringify({beforeHash:hash(original),afterHash:hash(now),results},null,2));
}finally{await browser.close();}
