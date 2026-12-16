import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import path from 'node:path';
import {chromium} from 'playwright-core';
const dir=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/wave');
const records=JSON.parse(await fs.readFile(path.join(dir,'chapter.json'),'utf8'));
assert.equal(records.length,2);
const browser=await chromium.launch({channel:'chrome'});
try{
 const evidence=await Promise.all(records.map(async record=>{
  const page=await browser.newPage({offline:true,viewport:record.name==='portrait'?{width:360,height:640}:{width:960,height:540}});
  const requests=[],errors=[];
  page.on('request',r=>{if(/^https?:/i.test(r.url()))requests.push(r.url());});
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('file://'+path.join(dir,'chapter-'+record.name+'.html'));
  // Scope to the signal diagram even if the H5 author includes separate icons.
  const rows=page.frameLocator('iframe.scene-layer:visible').locator('svg:has(g[data-wave-lane])');
  await rows.waitFor();
  const scale=await page.locator('iframe.scene-layer:visible').evaluate(el=>el.getBoundingClientRect().width/el.clientWidth);
  const fonts=await rows.evaluate(svg=>{
    const font=el=>Number((parseFloat(getComputedStyle(el).fontSize)*el.getScreenCTM().d).toFixed(3));
    return {signal:font(svg.querySelector('g[data-wave-lane]').previousElementSibling),bus:font(svg.querySelector('g[data-wave-lane] text'))};
  });
  for(const k in fonts)fonts[k]=Number((fonts[k]*scale).toFixed(2));
  if(process.argv.includes('--measure')){
    await page.close();return {name:record.name,fonts};
  }
  const states=[];
  for(const p of [0,.5,.95,.25,.95]){
   await page.evaluate(t=>window.__LMS_PLAYER__.seekGlobal(t,false),Math.round(record.durations[0]*p));
   await page.waitForTimeout(180);
   const state=await rows.evaluate(el=>{
    const lanes=el.querySelectorAll('g[data-wave-lane]');
    const cursor=el.querySelector('[data-wave-cursor]');const grid=el.querySelectorAll(':scope > line[stroke-dasharray]');
    return {cursor:(Number(cursor.getAttribute('x1'))-Number(grid[0].getAttribute('x1')))/(Number(grid[1].getAttribute('x1'))-Number(grid[0].getAttribute('x1'))),
     clocks:[...lanes].slice(0,2).map(l=>[...l.querySelectorAll('polygon')].map(pol=>Math.sign(pol.points[0].y-pol.points[1].y))),text:el.textContent};
   });
   assert.deepEqual(state.clocks,[Array(4).fill(1),Array(4).fill(-1)]);
   for(const text of ['Vị trí khung dữ liệu thứ hai','Kết thúc','false'])assert(state.text.includes(text));
   states.push({p,cursor:state.cursor});
   if(p===.5)await page.screenshot({path:path.join(dir,'player-'+record.name+'.png')});
  }
  assert(states[0].cursor<states[2].cursor && states[3].cursor<states[2].cursor && states[4].cursor===states[2].cursor,JSON.stringify(states));
  await page.evaluate(()=>window.__LMS_PLAYER__.seekGlobal(0,false)); await page.locator('#btn-play').click();
  await page.waitForFunction(t=>{const s=window.__LMS_PLAYER__.getState();return !s.playing && s.globalMs===t;},record.durations[0],{timeout:record.durations[0]+20000});
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);await page.close();
  return {name:record.name,duration:record.durations[0],requests,errors,states,fonts};
 }));
 await fs.writeFile(path.join(dir,process.argv.includes('--measure')?'fonts-before.json':'playback.json'),JSON.stringify(evidence,null,2));
}finally{await browser.close();}
