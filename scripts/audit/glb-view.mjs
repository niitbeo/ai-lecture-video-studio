import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';

const out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/glb');
const scripts=[];
for(const file of ['three.min.js','three-loaders.js','three-viz.js']){
  const r=await fetch('http://127.0.0.1:3100/vendor/'+file);assert.equal(r.status,200);
  const js=await r.text();assert.equal(js,await fs.readFile('public/vendor/'+file,'utf8'));scripts.push(js);
}
const phase=process.argv[2] || 'after';
const rec=[];
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try{
  for(const [w,h] of [[960,540],[360,640]])for(const name of ['panels','line']){
    const p=await browser.newPage({viewport:{width:w,height:h},offline:true});
    await p.setContent('<style>body{margin:0;background:#faf9f5;font:16px system-ui}h1{font-size:20px;margin:14px}main{height:76vh}</style><h1>'+(name==='line'?'Trục gấp khúc':'Hai tấm chữ nhật')+'</h1><main id="sim"></main>');
    for(const js of scripts)await p.addScriptTag({content:js});
    const data='data:model/gltf-binary;base64,'+(await fs.readFile(path.join(out,name+'.glb'))).toString('base64');
    await p.evaluate(data=>{window.study=ThreeViz.loadModel('#sim',{url:data,preset:'exploded',title:'GLB'});},data);
    await p.locator('[data-three-model-status="ready"] canvas[data-engine]').waitFor();
    const states=await p.evaluate(name=>[0,.5,1,.25,0].map(t=>{
      study.setProgress(t);
      const root=study.stage.group.children.find(c=>c.userData.glbSource);root.updateWorldMatrix(true,true);
      return root.children.flatMap(n=>{
        const list=[];
        n.traverse(o=>{
          if(o.name==='Strip' || o.name==='Fan'){
            if(!o.geometry)return;
            let projectedArea=0;
            if(o.isMesh){
              const g=o.geometry,pos=g.attributes.position,n=g.index?g.index.count:pos.count;
              for(let i=0;i<n;i+=3){
                const [a,b,c]=[0,1,2].map(j=>new THREE.Vector3().fromBufferAttribute(pos,g.index?g.index.getX(i+j):i+j).applyMatrix4(o.matrixWorld).project(study.stage.camera));
                projectedArea+=Math.abs((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x))/2;
              }
            }
            list.push({kind:o.type,name:o.name,projectedArea,center:new THREE.Vector3().setFromMatrixPosition(o.matrixWorld).toArray()});
          }
        });return list;
      });
    }),name);
    if(name==='panels'){
      const delta=states[2][1].center.map((v,i)=>v-states[0][1].center[i]);
      assert(delta.every((v,i)=>Math.abs(v-[0,.42,0][i])<1e-8),JSON.stringify(delta));
      assert.deepEqual(states[0][0].center,states[2][0].center);
      if(phase==='after') for(const frame of states) for(const [i,part] of frame.entries())
        assert(part.projectedArea>states[0][i].projectedArea*.55,'Panel became edge-on');
    }else assert.equal(states[0][0].kind,'Line');
    assert.deepEqual(states.at(-1),states[0]);
    await p.evaluate(()=>study.setProgress(.55));
    await p.screenshot({path:path.join(out,phase+'-'+name+'-'+w+'.png')});
    rec.push({name,w,h,states});await p.close();
  }
}finally{await browser.close();}
await fs.writeFile(path.join(out,'stage-'+phase+'.json'),JSON.stringify(rec,null,2));
