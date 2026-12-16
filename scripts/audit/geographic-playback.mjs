import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';

const out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/routes');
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
    const graphic=page.frameLocator('iframe.scene-layer:visible').locator('svg[data-vendor-viz="geo-map"]');
    const sample=()=>graphic.evaluate(svg=>{
      const pins=[...svg.querySelectorAll('[data-geo-stop]')].map(group=>{
        const dot=group.querySelector('circle[r="4.6"]');
        return [group.querySelector('text').textContent,dot.cx.baseVal.value,dot.cy.baseVal.value];
      });
      const traveler=svg.querySelector('circle[r="4.4"]');
      return {pins,traveler:[traveler.cx.baseVal.value,traveler.cy.baseVal.value]};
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
    const expected=[['1. Osaka',34.69379,135.50107],['2. Honolulu',21.30694,-157.85833],['3. San Francisco',37.77493,-122.41942]];
    for(const frame of [first,middle,last]){
      assert.equal(frame.pins.length,expected.length);
      for(const [i,[label,lat,lon]] of expected.entries()){
        const [text,x,y]=frame.pins[i];
        assert.equal(text,label);
        assert.ok(Math.hypot(x-(340+1.845*lon),y-(199.4-2.452*lat))<.15);
      }
    }
    assert.notDeepEqual(first.traveler,middle.traveler);
    assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
    const seconds=await page.locator('audio').evaluate(a=>a.duration);
    evidence.push({file,seconds,first,middle,last,errors,requests});
    await page.close();
  }
  await fs.writeFile(path.join(out,'offline.json'),JSON.stringify(evidence,null,2)+'\n');
} finally {await browser.close();}
