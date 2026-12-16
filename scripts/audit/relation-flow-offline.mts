import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {relationsMatch} from '../../src/server/relation-flow-proof';
import {relationSource} from '../../src/core/relation-flow-source';

const out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/relation-flows');
const ref=relationSource(await fs.readFile(path.join(out,'source.txt'),'utf8'))!;
const browser=await chromium.launch({channel:'chrome'});
async function inspect(file:string,width:number,height:number){
  const page=await browser.newPage({offline:true,viewport:{width,height}});
  const requests:string[]=[],errors:string[]=[];
  page.on('request',r=>{if(/^https?:/i.test(r.url()))requests.push(r.url());});
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL(path.join(out,file)).href);
  const layer=page.frameLocator('iframe.scene-layer:visible');
  await layer.locator('svg:has([data-relation-node])').waitFor();
  const frame=await page.locator('iframe.scene-layer:visible').elementHandle().then(e=>e!.contentFrame());
  assert(frame);
  await page.locator('#btn-play').click();
  await page.waitForFunction(()=>document.querySelector('audio')!.currentTime>1);
  await page.waitForFunction(()=>document.querySelector('audio')!.currentTime>=document.querySelector('audio')!.duration/2);
  await page.screenshot({path:path.join(out,file.replace('.html','')+'-'+width+'.png')});
  await page.waitForFunction(()=>!(window as any).__LMS_PLAYER__.getState().playing,null,{timeout:60000});
  await frame.evaluate('globalThis.__name = (fn) => fn'); // tsx names local functions in the serialized proof.
  const ended=await frame.evaluate(relationsMatch,ref);
  const plotFraction=await layer.locator('svg:has([data-relation-node])').evaluate(el=>el.getBoundingClientRect().height/innerHeight);
  if(file==='portrait.html')assert(plotFraction>.5,'Portrait plot must use more than half the slide height');
  assert(ended,'Final rendered graph differs from the source');
  assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);
  const icons=await layer.locator('[data-relation-node]').evaluateAll(groups=>groups.map(group=>{
    const label=Array.from(group.querySelectorAll('[data-relation-text=title]'),t=>t.textContent).join(' ');
    const glyph=group.querySelector('[data-icon-key],[data-glyph-key]')!;
    const key=glyph.getAttribute('data-icon-key') || glyph.getAttribute('data-glyph-key');
    const bounds=glyph.getBoundingClientRect(), card=group.querySelector('rect')!.getBoundingClientRect();
    return {label,key,inside:glyph.childElementCount>0 && bounds.width>0 && bounds.height>0 && bounds.left>=card.left && bounds.right<=card.right && bounds.top>=card.top && bounds.bottom<=card.bottom};
  }));
  const keys=Object.fromEntries(icons.map(i=>[i.label,i.key]));
  assert.deepEqual(keys,file==='generated-lms.html'?{'Soát nguồn':'scales','Bản nháp':'contract','Bản in':'ledger'}:
    {'Soát nguồn':'review','Bản nháp':'doc','Bản in':'print'});
  assert(icons.every(i=>i.inside));
  await page.close();return {file,width,height,ended,plotFraction,icons,requests,errors};
}
try {
  const result=await Promise.all([inspect('wide.html',960,540),inspect('portrait.html',360,640),inspect('generated-lms.html',960,540)]);
  await fs.writeFile(path.join(out,'offline.json'),JSON.stringify(result,null,2)+'\n');
}finally{await browser.close();}
