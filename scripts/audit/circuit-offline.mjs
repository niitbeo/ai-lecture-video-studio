import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
const dir=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/visual-instruction-circuit');
const browser=await chromium.launch({channel:'chrome'});
try{
  const page=await browser.newPage({offline:true,viewport:{width:960,height:540}});
  const errors=[],requests=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});
  await page.goto(pathToFileURL(path.join(dir,'generated-lms.html')).href);
  const diagram=page.frameLocator('iframe.scene-layer:visible').locator('#circuit-host svg');
  await diagram.waitFor();
  await page.locator('#btn-play').click();
  await page.waitForFunction(()=>window.__LMS_PLAYER__.getState().globalMs>document.querySelector('audio').duration*550);
  const labels=await diagram.locator('text').allTextContents();
  const getNumber=(pattern)=>Number(labels.map(l=>l.match(pattern)).find(Boolean)?.[1]);
  const voltage=getNumber(/U\s*=\s*([\d.]+)\s*V/),resistance=getNumber(/R\s*=\s*([\d.]+)\s*Ω/);
  const current=getNumber(/=\s*([\d.]+)\s*A/);
  assert.equal(voltage,6);assert.equal(resistance,3);assert.equal(current,voltage/resistance);
  await page.screenshot({path:path.join(dir,'lecture-wide.png')});
  await page.waitForFunction(()=>!window.__LMS_PLAYER__.getState().playing,null,{timeout:50000});
  assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);
  await fs.writeFile(path.join(dir,'offline.json'),JSON.stringify({labels,voltage,resistance,current,requests,errors},null,2)+'\n');
}finally{await browser.close();}
