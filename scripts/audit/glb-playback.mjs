import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';

const dir=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/glb');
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
    // Observe the actual scene during a render, including AI code scoped in a closure.
    const inspectMesh=()=>canvas.evaluate(()=>{
        let model;
        const proto=THREE.Scene.prototype, own=Object.hasOwn(proto,'updateMatrixWorld');
        const update=proto.updateMatrixWorld;
        proto.updateMatrixWorld=function(...args){
          this.traverse(o=>{if(o.userData?.glbSource)model=o});
          return update.apply(this,args);
        };
        try {window.__seek(.5)} finally {if(own)proto.updateMatrixWorld=update;else delete proto.updateMatrixWorld}
        if(!model)throw Error('Không thấy mô hình GLB');
        const inverse=model.matrixWorld.clone().invert(), parts=[];
        model.traverse(o=>{
          if(!o.isMesh)return;
          const relative=inverse.clone().multiply(o.matrixWorld);
          const g=o.geometry,pos=g.attributes.position,n=g.index?.count??pos.count;
          let area=0;
          for(let i=0;i<n;i+=3){
            const [a,b,c]=[0,1,2].map(j=>new THREE.Vector3().fromBufferAttribute(pos,g.index?g.index.getX(i+j):i+j).applyMatrix4(relative));
            area+=new THREE.Triangle(a,b,c).getArea();
          }
          parts.push({name:o.name,area:Math.round(area*1e9)/1e9,triangles:n/3});
        });
        return parts;
    });
    const initial=await inspectMesh();
    assert.deepEqual(initial,[{name:'Strip',area:8,triangles:2},{name:'Fan',area:8,triangles:2}]);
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
    const rendered=await inspectMesh();
    assert.deepEqual(rendered,initial);
    assert(shot);
    const layout=await canvas.evaluate(el=>{
      const box=el.getBoundingClientRect();
      const formula=document.querySelector('.st-caption');
      const rect=formula.getBoundingClientRect();
      return {canvasHeightFraction:box.height/innerHeight,formula:formula.innerText,
        formulaInFrame:rect.top>=0 && rect.bottom<=innerHeight && rect.left>=0 && rect.right<=innerWidth};
    });
    assert(layout.formulaInFrame && layout.formula.includes('16 m²'));
    if(name==='portrait')assert(layout.canvasHeightFraction>=.5,JSON.stringify(layout));
    assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
    records.push({name,rendered,layout,clock,remote,errors});await page.close();
  }
}finally{await browser.close();}
await fs.writeFile(path.join(dir,'playback.json'),JSON.stringify(records,null,2)+'\n');
