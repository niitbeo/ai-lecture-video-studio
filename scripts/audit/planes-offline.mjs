import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';
const phase=process.argv[2];assert(['before','after'].includes(phase));
const dir=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/planes');
const browser=await chromium.launch({channel:'chrome'});
try{
 const results=[];
 for(const prefix of (phase==='before'?['lesson']:['lesson','wide'])){
  const vp=prefix==='lesson'?{width:390,height:780}:{width:960,height:540};
  const page=await browser.newPage({offline:true,viewport:vp});
  const remote=[];page.on('request',r=>{if(/^https?:/.test(r.url()))remote.push(r.url());});
  if(phase==='before')await page.addInitScript(()=>{
    let math;
    Object.defineProperty(window,'MathViz',{configurable:true,get(){return math;},set(api){
      math=api;
      const segment=api.drawSegment3D;api.drawSegment3D=function(host,cam,a,b,...others){
        const line=segment.call(api,host,cam,a,b,...others);
        if(a[0]===5 && a[1]===4 && a[2]===3) window.__projectionProbe={cam,line,a:[...a],b:[...b]};
        return line;
      };
    }});
  });
  await page.goto('file://'+path.join(dir,prefix+'.html'));
  const frame=page.frameLocator('iframe.scene-layer');
  await frame.locator('svg polygon').first().waitFor();await page.locator('.big-play-btn').click();
  const duration=JSON.parse(await fs.readFile(path.join(dir,'subtitles.json'),'utf8')).find(s=>s.prefix===prefix).durationMs;
  const states=[];
  for(const fraction of [.99,.05,.5,.99]){
    await page.evaluate(ms=>window.__LMS_PLAYER__.seekGlobal(ms,true),fraction*duration);
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    states.push(await frame.locator('#viz-svg polygon').first().evaluate(poly=>{
      const svg=poly.ownerSVGElement;
      const probe=window.__projectionProbe;
      const line=svg.querySelector('line.flow-path')??probe?.line;
      const labels=[...svg.querySelectorAll('text')].map(t=>t.textContent);
      const l=[line.x1.baseVal.value,line.y1.baseVal.value,line.x2.baseVal.value,line.y2.baseVal.value];
      // Recover the affine view from the drawn O, X, Y, Z axis segments (each 7.2 units).
      // This tests the untouched export and also works if the player re-creates the iframe.
      const axes=[...svg.firstElementChild.querySelectorAll('line')].slice(0,3);
      if(axes.length!==3)throw Error('Expected the three reference axes');
      const o=[axes[0].x1.baseVal.value,axes[0].y1.baseVal.value];
      const unit=axes.map(axis=>[(axis.x2.baseVal.value-o[0])/7.2,(axis.y2.baseVal.value-o[1])/7.2]);
      const project=p=>o.map((origin,i)=>p.reduce((value,x,j)=>value+x*unit[j][i],origin));
      const lineRef=[...project([5,4,3]),...project([3,2,1])];
      const polyRef=[[6,0,0],[0,6,0],[0,0,6]].flatMap(project);
      const xy=[...poly.points].flatMap(p=>[p.x,p.y]);
      const bounds=svg.getBoundingClientRect();
      return {labels,lineError:Math.max(...l.map((x,i)=>Math.abs(x-lineRef[i]))),planeError:Math.max(...xy.map((x,i)=>Math.abs(x-polyRef[i]))),dash:getComputedStyle(line).strokeDashoffset,svgHeight:bounds.height,visible:[...svg.querySelectorAll('text')].every(t=>{const r=t.getBoundingClientRect();return r.left>=bounds.left-.5 && r.right<=bounds.right+.5 && r.top>=bounds.top-.5 && r.bottom<=bounds.bottom+.5;})};
    }));
  }
  assert.deepEqual(remote,[]);const last=states.at(-1);
  await page.screenshot({path:path.join(dir,phase+'-'+prefix+'.png')});
  results.push({prefix,states,remote});await page.close();
  if(phase==='after'){
    // The renderer rounds axis and shape endpoints separately to 0.1 SVG units.
    assert(last.lineError<=.15 && last.planeError<=.15,JSON.stringify(last));assert(last.visible);
    for(const name of 'ABCMH')assert(last.labels.some(label=>label===name||label.startsWith(name+'(')));
    assert.deepEqual(states[0],last);assert(new Set(states.map(s=>s.dash)).size>1);
  }
 }
 await fs.writeFile(path.join(dir,'offline-'+phase+'.json'),JSON.stringify(results,null,2));
}finally{await browser.close();}
