import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {marketMatches} from '../../src/server/market-proof';
import {marketSource} from '../../src/core/market-source';

const out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/market');
const ref=marketSource(await fs.readFile(path.join(out,'source.txt'),'utf8'))!;
const browser=await chromium.launch({channel:'chrome'});
async function inspect(file:string,width:number,height:number){
  const page=await browser.newPage({offline:true,viewport:{width,height}});
  const requests:string[]=[],errors:string[]=[];
  page.on('request',r=>{if(/^https?:/i.test(r.url()))requests.push(r.url());});
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL(path.join(out,file)).href);
  const layer=page.frameLocator('iframe.scene-layer:visible');
  await layer.locator('[data-market="schedule"] svg').waitFor();
  const frame=await page.locator('iframe.scene-layer:visible').elementHandle().then(e=>e!.contentFrame());
  assert(frame);
  await page.locator('#btn-play').click();
  await page.waitForFunction(()=>document.querySelector('audio')!.currentTime>1);
  await page.waitForFunction(()=>document.querySelector('audio')!.currentTime>=document.querySelector('audio')!.duration/2);
  await page.screenshot({path:path.join(out,file.replace('.html','')+'-'+width+'.png')});
  await page.waitForFunction(()=>!(window as any).__LMS_PLAYER__.getState().playing,null,{timeout:60000});
  await frame.evaluate('globalThis.__name = (fn) => fn'); // tsx names local functions in the serialized proof.
  const ended=await frame.evaluate(marketMatches,ref);
  const plotFraction=await layer.locator('[data-market] svg').evaluate(el=>el.getBoundingClientRect().height/innerHeight);
  if(file==='portrait.html')assert(plotFraction>.5,'Portrait plot must use more than half the slide height');
  assert(ended,'Final rendered graph differs from the source');
  assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);
  await page.close();return {file,width,height,ended,plotFraction,requests,errors};
}
try {
  const result=await Promise.all([inspect('wide.html',960,540),inspect('portrait.html',360,640),inspect('generated-lms.html',960,540)]);
  await fs.writeFile(path.join(out,'offline.json'),JSON.stringify(result,null,2)+'\n');
}finally{await browser.close();}
