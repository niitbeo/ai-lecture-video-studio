import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';

const dir=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/obj');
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
    const canvas=page.frameLocator('iframe.scene-layer').locator('[data-three-model-status="ready"] canvas[data-engine]');
    await canvas.waitFor({state:'visible'});
    // The fixture exposes its live ThreeViz handle as a script-level binding.
    const inspectMesh=()=>canvas.evaluate(()=>{
        const mesh=viz.stage.scene.getObjectByName('Facade');
        const pos=mesh.geometry.attributes.position;
        let area=0,notchHit=false;
        for(let i=0;i<pos.count;i+=3){
          const [a,b,c]=[0,1,2].map(j=>new THREE.Vector3().fromBufferAttribute(pos,i+j));
          const triangle=new THREE.Triangle(a,b,c);
          area+=triangle.getArea();
          notchHit ||= triangle.containsPoint(new THREE.Vector3(102.2,42.4,10));
        }
        return {name:mesh.name,area,notchHit,vertices:pos.count};
    });
    const initial=await inspectMesh();
    await page.locator('#btn-play').click();
    const duration=studio.find(r=>r.name===name).durationMs;
    const start=Date.now(),clock=[];
    do {
      const state=await page.evaluate(()=>window.__LMS_PLAYER__.getState());
      clock.push(state.globalMs);
      if(!state.playing && state.globalMs===duration)break;
      await page.waitForTimeout(250);
    }while(Date.now()-start<duration+8000);
    assert.equal(clock.at(-1),duration);
    assert(clock.length>=8 && clock.every((v,i)=>!i || v>=clock[i-1]));
    const rendered=await inspectMesh();
    assert.deepEqual(rendered,initial);
    assert.deepEqual(rendered,{name:'Facade',area:10,notchHit:false,vertices:18});
    assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
    records.push({name,rendered,clock,remote,errors});await page.close();
  }
}finally{await browser.close();}
await fs.writeFile(path.join(dir,'playback.json'),JSON.stringify(records,null,2)+'\n');
