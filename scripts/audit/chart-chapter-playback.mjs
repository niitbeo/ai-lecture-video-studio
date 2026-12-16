import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';
import {extractText} from 'unpdf';
const dir=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/chart');
const chapters=JSON.parse(await fs.readFile(path.join(dir,'chapter.json'),'utf8'));
assert.equal(chapters.length,2);
const expected=[
  [[-.025,null,0]],[[2,6,4]],[[1,2],[3,5]],[[-.025,null,0,2.75]],
  [[[0,12],[7,12],[0,7],[0,0]]],[[1,3,0]],[[2.5,10,0]],
];
const browser=await chromium.launch({channel:'chrome'});
try{
  const results=await Promise.all(chapters.map(async entry=>{
    const portrait=entry.name==='portrait',errors=[],requests=[];
    const p=await browser.newPage({offline:true,viewport:portrait?{width:360,height:640}:{width:960,height:540}});
    p.on('pageerror',e=>errors.push(e.message));
    p.on('request',r=>{if(/^https?:/i.test(r.url()))requests.push(r.url())});
    await p.goto('file://'+path.join(dir,'chapter-'+entry.name+'.html'));
    await p.waitForFunction(()=>Boolean(window.__LMS_PLAYER__));
    const scenes=[];
    let cursor=0;
    for(let i=0;i<entry.methods.length;i++){
      await p.evaluate(t=>window.__LMS_PLAYER__.seekGlobal(t,false),cursor+entry.durations[i]*.9);
      const locator=p.frameLocator('iframe.scene-layer:visible').locator('canvas');
      await locator.waitFor({state:'visible'});
      await locator.evaluate(el=>window.__seek(1));
      const shown=await locator.evaluate(el=>{
        const c=Chart.getChart(el);const meta=c.getDatasetMeta(0);
        return {data:c.data.datasets.map(ds=>JSON.parse(JSON.stringify(ds.data))),type:c.config.type,
          horizontal:c.options.indexAxis==='y',stacked:Boolean(c.scales.y?.options.stacked),innerRadius:meta.data[0]?.innerRadius};
      });
      assert.deepEqual(shown.data,expected[i],entry.methods[i]);
      if(i===1)assert(shown.horizontal);
      if(i===2)assert(shown.stacked);
      if(i>=5)assert.equal(shown.innerRadius===0,i===5);
      await p.screenshot({path:path.join(dir,'chapter-'+entry.name+'-'+entry.methods[i]+'.png')});
      scenes.push({method:entry.methods[i],shown});cursor+=entry.durations[i];
    }
    await p.evaluate(()=>{window.__LMS_PLAYER__.seekGlobal(0,false);window.__LMS_PLAYER__.setPlaying(true)});
    const start=Date.now(),seen=new Set();let end=0;
    while(Date.now()-start<cursor+22000){
      const s=await p.evaluate(()=>window.__LMS_PLAYER__.getState());seen.add(s.activeBeatIdx);end=s.globalMs;
      if(!s.playing && end===cursor)break;
      await p.waitForTimeout(300);
    }
    assert.equal(end,cursor);assert.equal(seen.size,7);
    assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
    const pdf=await extractText(new Uint8Array(await fs.readFile(path.join(dir,'chapter-'+entry.name+'.pdf'))),{mergePages:true});
    for(let i=1;i<=7;i++)assert(pdf.text.includes('Thí nghiệm '+i+'.txt'));
    await p.close();return {name:entry.name,scenes,seen:[...seen],durationMs:end,pdfPages:pdf.totalPages,sourceCitations:7,requests,errors};
  }));
  await fs.writeFile(path.join(dir,'chapter-offline.json'),JSON.stringify(results,null,2));
}finally{await browser.close()}
