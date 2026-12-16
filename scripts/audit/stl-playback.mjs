import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';

const dir=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/stl');
const studio=JSON.parse(await fs.readFile(path.join(dir,'studio.json'),'utf8'));
const records=[];
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try {
  for(const [name,width,height] of [['portrait',360,640],['wide',960,540],['generated',960,540],['generated-portrait',360,640]]){
    const page=await browser.newPage({viewport:{width,height},offline:true});
    const remote=[],errors=[];
    page.on('request',req=>{if(/^https?:/.test(req.url()))remote.push(req.url());});
    page.on('pageerror',err=>errors.push(err.message));
    await page.goto('file://'+path.join(dir,name+'.html'));
    const canvas=page.frameLocator('iframe.scene-layer').locator('[data-three-model-status="ready"] canvas[data-engine]');
    await canvas.waitFor({state:'visible'});
    // Observe the actual scene during a render, including AI code scoped in a closure.
    const inspectMesh=()=>canvas.evaluate(()=>{
        let mesh;
        const owner=Object.hasOwn(THREE.Scene.prototype,'updateMatrixWorld');
        const prior=THREE.Scene.prototype.updateMatrixWorld;
        THREE.Scene.prototype.updateMatrixWorld=function(...args){
          mesh ||= this.getObjectByName('STL_Model');
          return prior.apply(this,args);
        };
        try { window.__seek(.5); } finally { if(owner)THREE.Scene.prototype.updateMatrixWorld=prior;else delete THREE.Scene.prototype.updateMatrixWorld; }
        if (!mesh) throw Error('No STL mesh in the rendered scene');
        const pos=mesh.geometry.attributes.position;
        let area=0,volume=0;
        for(let i=0;i<pos.count;i+=3){
          const [a,b,c]=[0,1,2].map(j=>new THREE.Vector3().fromBufferAttribute(pos,i+j));
          const triangle=new THREE.Triangle(a,b,c);
          area+=triangle.getArea();
          volume+=a.dot(new THREE.Vector3().crossVectors(b,c))/6;
        }
        return {name:mesh.name,area,volume,vertices:pos.count};
    });
    const initial=await inspectMesh();
    if(name.startsWith('generated')){
      const frame=page.frameLocator('iframe.scene-layer');
      assert.match(await frame.locator('.st-caption').innerText(),/2 × 3 × 4 = 24 đơn vị khối/);
      await page.evaluate(()=>window.__LMS_PLAYER__.seekGlobal(3500,false));
      await page.evaluate(()=>window.__LMS_PLAYER__.seekGlobal(0,false));
    }
    await page.locator('#btn-play').click();
    const duration=studio.find(r=>r.name===(name.startsWith('generated')?'portrait':name)).durationMs;
    const start=Date.now(),clock=[];
    let shot=false;
    do {
      const state=await page.evaluate(()=>window.__LMS_PLAYER__.getState());
      clock.push(state.globalMs);
      if(!shot && state.playing && state.globalMs>3500 && name.startsWith('generated')) {
        await page.screenshot({path:path.join(dir,name+'-player.png')});shot=true;
      }
      if(!state.playing && state.globalMs===duration)break;
      await page.waitForTimeout(250);
    }while(Date.now()-start<duration+8000);
    assert.equal(clock.at(-1),duration);
    assert(clock.length>=8 && clock.every((v,i)=>!i || v>=clock[i-1]));
    const rendered=await inspectMesh();
    assert.deepEqual(rendered,initial);
    assert.deepEqual(rendered,{name:'STL_Model',area:52,volume:24,vertices:36});
    assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
    records.push({name,rendered,clock,remote,errors});await page.close();
  }
}finally{await browser.close();}
await fs.writeFile(path.join(dir,'playback.json'),JSON.stringify(records,null,2)+'\n');
