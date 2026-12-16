import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';

const out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/parcel');
const browser=await chromium.launch({channel:'chrome'});
try {
  const evidence=[];
  for(const file of ['generated-lms.html','portrait.html','geo-offline.html']){
    const phone=file!=='generated-lms.html';
    const page=await browser.newPage({offline:true,viewport:phone?{width:360,height:640}:{width:960,height:540}});
    const requests=[],errors=[];
    page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(pathToFileURL(path.join(out,file)).href);
    const graphic=page.frameLocator('iframe.scene-layer:visible').locator('[data-vendor-viz="parcel-setback"]');
    const sample=()=>graphic.evaluate(svg=>{
      const filled=svg.querySelector('[data-parcel-shape="share"]');
      const rail=svg.querySelector('[data-parcel-shape="scale"]');
      const actual=svg.querySelector('[data-parcel-field="built"]');
      const lot=svg.querySelector('[data-parcel-shape="lot"]');
      const metrics=Object.fromEntries([...svg.querySelectorAll('[data-parcel-field]')].map(row=>[row.dataset.parcelField,row.querySelector('strong').innerText]));
      const plot=svg.querySelector('svg').getBoundingClientRect(), container=svg.querySelector('.parcel-main').getBoundingClientRect(),note=svg.querySelector('.parcel-note').getBoundingClientRect();
      return {ratio:filled.width.baseVal.value/rail.width.baseVal.value,opacity:Number(filled.getAttribute('opacity')),metrics,actual:!!actual,lot:!!lot,
        clear:plot.top>=container.top-1 && plot.bottom<=container.bottom+1 && plot.bottom<=note.top+1};
    });
    await graphic.waitFor();
    await page.locator('#btn-play').click();
    await page.waitForFunction(()=>document.querySelector('audio')?.currentTime>.15);
    const first=await sample();
    await page.waitForFunction(()=>window.__LMS_PLAYER__.getState().globalMs>document.querySelector('audio').duration*700);
    const middle=await sample();
    await page.screenshot({path:path.join(out,file==='geo-offline.html'?'geo-phone.png':phone?'lecture-phone.png':'lecture-wide.png')});
    await page.waitForFunction(()=>!window.__LMS_PLAYER__.getState().playing,null,{timeout:40000});
    const last=await sample();
    for(const sample of [first,middle,last]){
      assert.deepEqual(sample.metrics,{area:'75 m²',limit:'80 %',maxBuilt:'60 m²',minOpen:'15 m²'});
      assert.ok(!sample.actual && !sample.lot && sample.clear);
      assert.ok(Math.abs(sample.ratio-.8)<1e-6);
    }
    const seeks=await graphic.evaluate(root=>[0,.5,1,.5,0].map(p=>{
      window.__seek(p);return root.querySelector('[data-parcel-shape="share"]').getAttribute('opacity');
    }));
    assert.equal(seeks[0],seeks[4]);assert.equal(seeks[1],seeks[3]);
    assert.notEqual(seeks[0],seeks[2]);
    assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);
    const seconds=await page.locator('audio').evaluate(a=>a.duration);
    evidence.push({file,seconds,first,middle,last,seeks,errors,requests});
    await page.close();
  }
  const page=await browser.newPage({offline:true,viewport:{width:960,height:540}});
  const external=[],errors=[];
  page.on('request',r=>{if(/^https?:/.test(r.url()))external.push(r.url())});
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL(path.join(out,'dimensions/generated-lms.html')).href);
  const plan=page.frameLocator('iframe.scene-layer:visible').locator('[data-parcel-shape="lot"]');
  await plan.waitFor();
  await page.locator('#btn-play').click();
  await page.waitForFunction(()=>window.__LMS_PLAYER__.getState().globalMs>document.querySelector('audio').duration*500);
  const measured=await plan.evaluate(lot=>{
    const root=lot.closest('[data-vendor-viz]');
    const rect=name=>root.querySelector('[data-parcel-shape="'+name+'"]').getBBox();
    return {lengthToWidth:rect('lot').width/rect('lot').height,
      frontShare:rect('front').width/rect('lot').width,rearShare:rect('rear').width/rect('lot').width,
      metrics:Object.fromEntries([...root.querySelectorAll('[data-parcel-field]')].map(e=>[e.dataset.parcelField,e.querySelector('strong').innerText]))};
  });
  assert.ok(Math.abs(measured.lengthToWidth-20/6)<.001);
  assert.ok(Math.abs(measured.frontShare-.15)<.001 && Math.abs(measured.rearShare-.075)<.001);
  assert.deepEqual(measured.metrics,{area:'120 m²',width:'6 m',length:'20 m',front:'3 m',rear:'1,5 m',actual:'35 %',built:'42 m²',open:'78 m²'});
  await page.screenshot({path:path.join(out,'dimensions/lecture-wide.png')});
  await page.waitForFunction(()=>!window.__LMS_PLAYER__.getState().playing,null,{timeout:60000});
  assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
  await fs.writeFile(path.join(out,'dimensions/offline.json'),JSON.stringify({measured,external,errors},null,2)+'\n');
  await page.close();
  await fs.writeFile(path.join(out,'offline.json'),JSON.stringify(evidence,null,2)+'\n');
} finally {await browser.close();}
