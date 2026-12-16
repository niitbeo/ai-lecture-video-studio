import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';

const out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/zoning');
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
    const graphic=page.frameLocator('iframe.scene-layer:visible').locator('[data-vendor-viz="urban-zoning"]');
    const sample=()=>graphic.evaluate(svg=>{
      const rings=[...svg.querySelectorAll('[data-zoning-ring]')];
      const scale=Math.max(...rings.map(c=>c.r.baseVal.value));
      const cursor=svg.querySelector('[data-zoning-traveler]');
      const progress=(cursor.cx.baseVal.value-rings[0].cx.baseVal.value)/scale;
      const values=[...svg.querySelectorAll('[data-zoning-minutes]')].map(e=>e.innerText.replace(/\s/g,''));
      const picture=svg.querySelector('svg').getBoundingClientRect();
      const slot=svg.querySelector('.zoning-main').getBoundingClientRect();
      const note=svg.querySelector('.zoning-note').getBoundingClientRect();
      const clear=picture.top>=slot.top-1 && picture.bottom<=slot.bottom+1 && picture.bottom<=note.top+1;
      return {progress,values,clear};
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
    const expected=['2phút120m','5phút300m','11phút660m','20phút1200m'];
    for(const s of [first,middle,last]) {assert.deepEqual(s.values,expected);assert.ok(s.clear,"SVG covers heading or note");}
    assert.ok(middle.progress>first.progress);
    const anchors=await graphic.evaluate(root=>{
      const circle=root.querySelector('[data-zoning-traveler]');
      const rings=[...root.querySelectorAll('[data-zoning-ring]')];
      const max=Math.max(...rings.map(c=>c.r.baseVal.value));
      return ['sau hai phút','Sau hai mươi phút','sau hai phút'].map(phrase=>{
        const cue=window.LectureTiming.phraseWindow(phrase);
        window.__seek(cue.start);
        return {phrase,at:cue.start,ratio:(circle.cx.baseVal.value-rings[0].cx.baseVal.value)/max};
      });
    });
    for(const [i,value] of [.1,1,.1].entries())assert.ok(Math.abs(anchors[i].ratio-value)<.015);
    assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
    const seconds=await page.locator('audio').evaluate(a=>a.duration);
    evidence.push({file,seconds,first,middle,last,anchors,errors,requests});
    await page.close();
  }
  await fs.writeFile(path.join(out,'offline.json'),JSON.stringify(evidence,null,2)+'\n');
} finally {await browser.close();}
