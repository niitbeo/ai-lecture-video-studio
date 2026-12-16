import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';

const out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/chemistry');
const browser=await chromium.launch({channel:'chrome'});
try {
  const evidence=[];
  for(const phone of [false,true]){
    const file=phone?'portrait.html':'generated-lms.html';
    const page=await browser.newPage({offline:true,viewport:phone?{width:360,height:640}:{width:960,height:540}});
    const requests=[],errors=[];
    page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(pathToFileURL(path.join(out,file)).href);
    const graphic=page.frameLocator('iframe.scene-layer:visible').locator('svg[data-chem-model="bohr"]');
    const sample=()=>graphic.evaluate(svg=>{
      const core=svg.querySelector('circle');
      const radii=[...svg.querySelectorAll('circle[stroke-dasharray]')].map(c=>c.r.baseVal.value);
      const dots=[...svg.querySelectorAll('circle')].filter(c=>c!==core&&!c.hasAttribute('stroke-dasharray'));
      const counts=radii.map(r=>dots.filter(c=>Math.abs(Math.hypot(c.cx.baseVal.value-core.cx.baseVal.value,c.cy.baseVal.value-core.cy.baseVal.value)-r)<.15).length);
      return {symbol:svg.querySelector('[data-nucleus-label]').textContent,counts,x:dots[0].cx.baseVal.value,y:dots[0].cy.baseVal.value};
    });
    await graphic.waitFor();
    await page.locator('#btn-play').click();
    await page.waitForFunction(()=>document.querySelector('audio')?.currentTime>.15);
    const first=await sample();
    await page.waitForFunction(()=>window.__LMS_PLAYER__.getState().globalMs>document.querySelector('audio').duration*700);
    const middle=await sample();
    await page.screenshot({path:path.join(out,phone?'lecture-phone.png':'lecture-wide.png')});
    await page.waitForFunction(()=>!window.__LMS_PLAYER__.getState().playing,null,{timeout:40000});
    const last=await sample();
    for(const s of [first,middle,last]){assert.deepEqual(s.counts,[2,6]);assert.equal(s.symbol,'O')}
    assert.notDeepEqual(first,middle);assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
    const seconds=await page.locator('audio').evaluate(a=>a.duration);
    evidence.push({file,seconds,first,middle,last,errors,requests});
    await page.close();
  }
  await fs.writeFile(path.join(out,'offline.json'),JSON.stringify(evidence,null,2)+'\n');
} finally {await browser.close();}
