import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';

const dir=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/chart');
const studio=JSON.parse(await fs.readFile(path.join(dir,'studio.json'),'utf8'));
const records=[];
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try {
  for(const [name,width,height] of [['portrait',360,640],['wide',960,540]]){
    const page=await browser.newPage({viewport:{width,height},offline:true});
    const remote=[],errors=[];
    page.on('request',req=>{if(/^https?:/.test(req.url()))remote.push(req.url());});
    page.on('pageerror',err=>errors.push(err.message));
    await page.goto('file://'+path.join(dir,name+'.html'));
    const canvas=page.frameLocator('iframe.scene-layer').locator('canvas');
    await canvas.waitFor({state:'visible'});
    // Observe the actual scene during a render, including AI code scoped in a closure.
    const inspectData=()=>canvas.evaluate(()=>{
        window.__seek(1);
        const chart=Object.values(Chart.instances).find(c=>c.config.type==='line');
        const meta=chart.getDatasetMeta(0);
        return {labels:chart.data.labels,values:meta.data.map((_,i)=>meta.controller.getParsed(i).y),
          skipped:meta.data.map(p=>p.skip),segments:meta.dataset.segments.map(s=>[s.start,s.end]),unit:chart.scales.y.options.title.text};
    });
    const initial=await inspectData();
    assert.deepEqual(initial,{labels:['A','B','C','D'],values:[-.025,null,0,2.75],skipped:[false,true,false,false],segments:[[0,0],[2,3]],unit:'mV'});
    await page.evaluate(()=>window.__LMS_PLAYER__.seekGlobal(3500,false));
    await page.evaluate(()=>window.__LMS_PLAYER__.seekGlobal(0,false));
    await page.locator('#btn-play').click();
    const duration=studio.find(r=>r.name===name).durationMs;
    const start=Date.now(),clock=[];
    let shot=false;
    do {
      const state=await page.evaluate(()=>window.__LMS_PLAYER__.getState());
      clock.push(state.globalMs);
      if(!shot && state.playing && state.globalMs>3500) {
        await page.screenshot({path:path.join(dir,name+'-player.png')});shot=true;
      }
      if(!state.playing && state.globalMs===duration)break;
      await page.waitForTimeout(250);
    }while(Date.now()-start<duration+8000);
    assert.equal(clock.at(-1),duration);
    assert(clock.length>=8 && clock.every((v,i)=>!i || v>=clock[i-1]));
    const rendered=await inspectData();
    assert.deepEqual(rendered,initial);
    assert(shot);
    const layout=await canvas.evaluate(el=>{
      const r=el.getBoundingClientRect(),c=Chart.getChart(el),area=c.chartArea;
      return {frame:[innerWidth,innerHeight],chart:[r.width,r.height],plot:[area.width,area.height],
        inside:r.top>=0 && r.bottom<=innerHeight && r.left>=0 && r.right<=innerWidth};
    });
    assert(layout.inside && layout.plot.every(x=>x>60),JSON.stringify(layout));
    if(name==='portrait')assert(layout.chart[1] >= layout.frame[1]*.5,JSON.stringify(layout));
    assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
    records.push({name,rendered,layout,clock,remote,errors});await page.close();
  }
}finally{await browser.close();}
await fs.writeFile(path.join(dir,'playback.json'),JSON.stringify(records,null,2)+'\n');
