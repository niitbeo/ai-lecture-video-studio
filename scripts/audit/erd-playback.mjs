import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import path from 'node:path';
import {chromium} from 'playwright-core';
const dir=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/erd');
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
  const rows=page.frameLocator('iframe.scene-layer:visible').locator('svg:has(g[data-erd-table])');
  await rows.waitFor();
  const scale=await page.locator('iframe.scene-layer:visible').evaluate(el=>el.getBoundingClientRect().width/el.clientWidth);
  const states=[];
  for(const p of [0,.5,.95,.25,.95]) {
    await page.evaluate(t=>window.__LMS_PLAYER__.seekGlobal(t,false),Math.round(record.durations[0]*p));
    await page.waitForTimeout(180);
    const state=await rows.evaluate(svg=>{
      const fields=[...svg.querySelectorAll('text[data-erd-column]')];
      const field=fields.find(f=>f.textContent==='so_tin_chi_tich_luy');
      const box=svg.parentElement.getBoundingClientRect();
      return {tables:svg.querySelectorAll('[data-erd-table]').length,links:svg.querySelectorAll('[data-erd-edge]').length,
        precision:field?.nextElementSibling?.textContent,scroll:svg.parentElement.scrollTop,box:[box.width,box.height],
        svgWidth:svg.getBoundingClientRect().width,font:field?parseFloat(getComputedStyle(field).fontSize)*field.getScreenCTM().d:0,
        active:[...svg.querySelectorAll('[data-erd-table]')].find(g=>g.firstElementChild.getAttribute('stroke-width')==='2')?.dataset.erdTable};
    });
    state.font*=scale;
    assert(state.font>=10,'Cỡ chữ cột thực trên màn hình: '+state.font+' px ('+record.name+')');
    assert.equal(state.tables,5);assert.equal(state.links,6);
    assert.match(state.precision,/^DECIMAL\(12,\s*4\)$/i);
    states.push({p,...state});
    if(p===.5)await page.screenshot({path:path.join(dir,'player-'+record.name+'.png')});
  }
  assert(states[0].active!==states[2].active && states[3].active!==states[2].active && states[4].active===states[2].active,JSON.stringify(states));
  await page.evaluate(()=>window.__LMS_PLAYER__.seekGlobal(0,false)); await page.locator('#btn-play').click();
  await page.waitForFunction(t=>{const s=window.__LMS_PLAYER__.getState();return !s.playing && s.globalMs===t;},record.durations[0],{timeout:record.durations[0]+20000});
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);await page.close();
  return {name:record.name,duration:record.durations[0],requests,errors,states};
 }));
 await fs.writeFile(path.join(dir,'playback.json'),JSON.stringify(evidence,null,2));
}finally{await browser.close();}
