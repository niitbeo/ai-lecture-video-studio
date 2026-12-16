import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';
const out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/oscilloscope');
const subtitles=JSON.parse(await fs.readFile(path.join(out,'subtitles.json'),'utf8'));
const browser=await chromium.launch({channel:'chrome'});
const evidence=[];
try{
  for(const prefix of ['wide','lesson']){
    const viewport=prefix==='wide'?{width:960,height:540}:{width:390,height:780};
    const page=await browser.newPage({viewport,offline:true});
    const remote:string[]=[];
    page.on('request',req=>{if(/^https?:/.test(req.url()))remote.push(req.url());});
    await page.goto('file://'+path.join(out,prefix+'.html'));
    const frame=page.frameLocator('iframe.scene-layer');
    const svg=frame.locator('svg[data-scope-scale]');
    await svg.waitFor();await page.locator('.big-play-btn').click();
    const duration=subtitles.find((r:{prefix:string})=>r.prefix===prefix).durationMs;
    const states=[];
    for(const fraction of [.99,0,.5,.99]){
      await page.evaluate(ms=>(window as any).__LMS_PLAYER__.seekGlobal(ms,true),duration*fraction);
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      const state=await svg.evaluate(node=>{
        const grid=node.querySelector<SVGRectElement>('[data-scope-grid]')!.getBBox();
        const scale=Number(node.getAttribute('data-scope-scale'));
        return [...node.querySelectorAll('[data-scope-channel]')].map(p=>({
          name:p.getAttribute('data-scope-channel'), points:Array.from(p.getAttribute('d')!.matchAll(/[ML]\s*([-\d.]+)[, ]+([-\d.]+)/g),m=>[(+m[1]-grid.x)/grid.width,(grid.y+grid.height/2-Number(m[2]))*scale/(grid.height*.44)])
        }));
      });
      states.push(state);
    }
    assert.deepEqual(states[0],states[3]);
    const sin=states[0].find(s=>s.name==='U')!.points;
    const errors=sin.map(([t,v])=>Math.abs(2*Math.sin(4*Math.PI*t)-v));
    assert(sin.at(-1)![0]>.98 && Math.max(...errors)<.001);
    const pwm=states[0].find(s=>s.name==='P')!.points;
    const falling=pwm.find((pt,i)=>i>0 && Math.abs(pwm[i-1][1]-4)<.001 && Math.abs(pt[1])<.001);
    assert(falling && Math.abs(falling[0]-.25)<.00001);
    assert(states[1][0].points.length<states[2][0].points.length);
    assert.deepEqual(remote,[]);
    evidence.push({prefix,remote,rewindStable:true,maxVoltageError:Math.max(...errors),samples:sin.length,fallingSeconds:falling[0],pwmValues:pwm});
    await page.close();
  }
  await fs.writeFile(path.join(out,'offline-values.json'),JSON.stringify(evidence,null,2));
}finally{await browser.close();}
