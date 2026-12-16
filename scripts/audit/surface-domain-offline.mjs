import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';

const out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/surface-domain');
const browser=await chromium.launch({channel:'chrome'});
async function inspect(file,width,height){
  const page=await browser.newPage({offline:true,viewport:{width,height}});
  const errors=[],remote=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/^https?:/.test(r.url())) remote.push(r.url())});
  await page.goto(pathToFileURL(path.join(out,file+'.html')).href);
  const svg=page.frameLocator('iframe.scene-layer:visible').locator('#sim');
  await svg.locator('polygon').first().waitFor();
  const duration=await page.evaluate(()=>window.__LMS_PLAYER__.getState().totalMs??document.querySelector('audio').duration*1000);
  assert(Number.isFinite(duration)&&duration>3000);
  const states=[];
  for(const fraction of [0,.5,.99,.5,0]){
    await page.evaluate(([ms])=>window.__LMS_PLAYER__.seekGlobal(ms,false),[duration*fraction]);
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    const state=await svg.evaluate(svg=>{
      const axes=[...svg.querySelectorAll('line')];
      const polys=[...svg.querySelectorAll('polygon')];
      const origin=[axes[0].x1.baseVal.value,axes[0].y1.baseVal.value];
      const unit=axes.map(l=>[l.x2.baseVal.value-origin[0],l.y2.baseVal.value-origin[1]]);
      const expected=[];
      for(let i=0;i<4;i++) for(let j=-4;j<4;j++)expected.push([[i,j],[i+1,j],[i+1,j+1],[i,j+1]].flatMap(([a,b])=>origin.map((o,k)=>o+a/4*unit[0][k]+b/4*unit[1][k]+Math.sqrt(a/4)*unit[2][k])));
      const coords=polys.map(p=>[...p.points].flatMap(v=>[v.x,v.y]));
      // Remove matched cells to catch duplicates, independently of painter order.
      let maxError=0;
      for(const values of coords){
        const distances=expected.map(row=>Math.max(...row.map((v,i)=>Math.abs(v-values[i]))));
        const best=Math.min(...distances);
        maxError=Math.max(maxError,best);expected.splice(distances.indexOf(best),1);
      }
      const r=svg.getBoundingClientRect();
      return {count:polys.length,missing:expected.length,maxError,axes:unit,labels:[...svg.querySelectorAll('text')].map(t=>t.textContent),
        inside:polys.every(p=>{const b=p.getBoundingClientRect();return b.left>=r.left && b.right<=r.right && b.top>=r.top && b.bottom<=r.bottom;})};
    });
    assert.equal(state.count,32);assert.equal(state.missing,0);assert(state.maxError<.2 && state.inside);
    assert.deepEqual(state.labels,['x','y','z']);states.push(state);

  }
  assert.deepEqual(states[0],states[4]);assert.deepEqual(states[1],states[3]);assert.notDeepEqual(states[0].axes,states[2].axes);
  await page.locator('#btn-play').click();
  await page.waitForFunction(()=>document.querySelector('audio')?.currentTime>.25);
  await page.waitForFunction(()=>document.querySelector('audio')?.currentTime>document.querySelector('audio').duration*.45,null,{timeout:90000});
  await page.screenshot({path:path.join(out,file+'.png')});
  await page.waitForFunction(()=>!window.__LMS_PLAYER__.getState().playing,null,{timeout:100000});
  assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);await page.close();
  return {file,width,height,duration,states,errors,remote};
}
try{
  const results=await Promise.all([inspect('wide',960,540),inspect('portrait',360,640)]);
  await fs.writeFile(path.join(out,'offline.json'),JSON.stringify(results,null,2)+'\n');
}finally{await browser.close()}
