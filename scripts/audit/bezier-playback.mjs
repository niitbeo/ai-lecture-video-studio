import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs/promises';
import {chromium} from 'playwright-core';

const dir=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/bezier');
const timing=JSON.parse(await fs.readFile(path.join(dir,'subtitles.json'),'utf8'));
const samples=[];
const browser=await chromium.launch({channel:'chrome'});
try {
  for(const [id,width,height] of [['lesson',390,780],['wide',960,540]]) {
    const page=await browser.newPage({viewport:{width,height},offline:true});
    const errors=[],requests=[];
    page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
    page.on('pageerror',err=>errors.push(err.message));
    await page.goto('file://'+path.join(dir,id+'.html'));
    const frame=page.frameLocator('iframe.scene-layer'), result=frame.locator('[data-bezier-result]');
    await result.waitFor();
    // Inspect the actual projected model, not a regenerated image or a replay of fixtures.
    const duration=timing.find(item=>item.prefix===id).durationMs, states=[];
    await page.locator('#btn-play').click();
    const start=Date.now();
    while(Date.now()-start<duration+8000) {
      const state=await page.evaluate(()=>{const s=window.__LMS_PLAYER__.getState();return {ms:s.globalMs,playing:s.playing};});
      const text=await result.innerText();
      const m=text.match(/^t = ([\d.e+-]+)\s*\|\s*B\(t\) [=≈] \(([-\d.e+]+), ([-\d.e+]+)\)/i);
      assert(m,text);
      const [t,x,y]=m.slice(1).map(Number);
      assert(Math.abs(x-8*t*t*(3-2*t))<.00002 && Math.abs(y-18*t*(1-t))<.00002);
      states.push({...state,t,x,y});
      if(!state.playing && state.ms>=duration)break;
      await page.waitForTimeout(180);
    }
    assert.equal(states.at(-1).ms,duration);
    const held=states.filter(s=>s.ms>=10000 && s.ms<=15000);
    assert(held.length>8 && held.every(s=>s.t===.5 && s.x===4 && s.y===4.5));
    await page.evaluate(()=>{window.__LMS_PLAYER__.seekGlobal(3000,false);window.__LMS_PLAYER__.setPlaying(false);});
    const auto=await result.innerText();
    const slider=frame.locator('input[type=range]').first();
    const relative=await slider.evaluate(el=>{
      const r=el.getBoundingClientRect();return {x:(r.x+r.width/2)/innerWidth,y:(r.y+r.height/2)/innerHeight};
    });
    const iframe=await page.locator('iframe.scene-layer').boundingBox();
    await page.mouse.click(iframe.x+relative.x*iframe.width,iframe.y+relative.y*iframe.height);
    assert.notEqual(await result.innerText(),auto);
    await slider.fill('0.25');
    assert.match(await result.innerText(),/\(1.25, 3.375\)/);
    await frame.getByRole('button',{name:'Theo bài giảng',exact:true}).press('Enter');
    assert.equal(await result.innerText(),auto);
    assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
    samples.push({id,errors,requests,paused:3000,resumedTimeline:true,states});
    await page.close();
  }
}finally{await browser.close();}
await fs.writeFile(path.join(dir,'continuous.json'),JSON.stringify(samples,null,2));
