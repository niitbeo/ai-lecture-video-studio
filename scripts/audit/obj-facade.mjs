import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';

const phase = process.argv[2];
assert(['before','after'].includes(phase));
const out = path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/obj');
const source = await fs.readFile(path.join(out, 'facade.obj'), 'utf8');
const vendors = [];
for (const file of ['three.min.js','three-loaders.js','three-viz.js']) {
  const res = await fetch('http://127.0.0.1:3100/vendor/' + file);
  assert.equal(res.status, 200);
  const js = await res.text();
  assert.equal(js, await fs.readFile('public/vendor/' + file,'utf8'));
  vendors.push(js);
}
const browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
const results = [];
try {
  for (const [width,height] of [[960,540],[360,640]]) {
    const page = await browser.newPage({viewport:{width,height},offline:true});
    await page.setContent('<style>*{box-sizing:border-box}body{margin:0;font:16px system-ui;background:#eee}h1{font-size:22px;margin:12px}main{width:100vw;height:calc(100vh - 80px)}</style><h1>Mặt đứng chữ U</h1><main id="model"></main>');
    for (const js of vendors) await page.addScriptTag({content:js});
    const result = await page.evaluate(async source => {
      const vertices = source.slice(0,source.lastIndexOf('\nf '));
      const bad = [source.replace('104 40','bad 40'),vertices+'\nf 1 2 99 3',vertices+'\nf 1 2 3broken',vertices+'\nf 1 2',vertices];
      function geometry(text) {
        const mesh = ThreeLoaders.parseOBJ(text).children[0];
        const pts = mesh.geometry.attributes.position;
        let area = 0, orientation = 0, notchHit = false;
        for (let i=0;i<pts.count;i+=3) {
          const a=new THREE.Vector3().fromBufferAttribute(pts,i);
          const b=new THREE.Vector3().fromBufferAttribute(pts,i+1);
          const c=new THREE.Vector3().fromBufferAttribute(pts,i+2);
          const tri=new THREE.Triangle(a,b,c);
          area+=tri.getArea();
          orientation+=tri.getNormal(new THREE.Vector3()).z*tri.getArea();
          notchHit ||= tri.containsPoint(new THREE.Vector3(102.2,42.4,10));
        }
        return {area,orientation,notchHit,triangles:pts.count/3};
      }
      const forward=geometry(source), reverse=geometry(vertices+'\nf -1 -2 -3 -4 -5 -6 -7 -8');
      const spatial = [[0,2,1],[2,0,1],[1,2,0]].map(axes=>{
        const lines = source.split('\n').map(line=>{
          if (!line.startsWith('v ')) return line;
          const coords = line.split(' ').slice(1);
          return 'v '+axes.map(i=>coords[i]).join(' ');
        });
        const pos=ThreeLoaders.parseOBJ(lines.join('\n')).children[0].geometry.attributes.position;
        let area=0;
        for(let i=0;i<pos.count;i+=3){
          const [a,b,c]=[0,1,2].map(k=>new THREE.Vector3().fromBufferAttribute(pos,i+k));
          area+=new THREE.Triangle(a,b,c).getArea();
        }
        return area;
      });
      const invalid=bad.map(text=>{
        try {ThreeLoaders.parseOBJ(text);return false;}catch{return true;}
      });
      const model=ThreeViz.loadModel('#model',{objText:source,title:'Mặt đứng từ tệp OBJ',preset:'section-cut'});
      function bounds(mesh) {
        const box=new THREE.Box3().setFromObject(mesh);
        return {min:box.min.toArray(),max:box.max.toArray()};
      }
      const inline=bounds(model.stage.group.getObjectByName('Facade'));
      const fromUrl=bounds(await ThreeLoaders.loadUrl('data:model/obj,'+encodeURIComponent(source),'obj'));
      const status=document.querySelector('#model').dataset.threeModelStatus;
      const seeks=[0,.5,1,.5].map(t=>{
        model.setProgress(t);
        const mesh=model.stage.group.getObjectByName('Facade');
        return {t,clippingY:mesh.material.clippingPlanes[0].constant,hud:document.querySelector('main').innerText};
      });
      return {forward,reverse,spatial,invalid,inline,fromUrl,status,seeks};
    },source);
    results.push({width,height,...result});
    await page.screenshot({path:path.join(out,phase+'-'+width+'.png')});
    await page.close();
  }
} finally {await browser.close();}
await fs.writeFile(path.join(out,phase+'.json'),JSON.stringify(results,null,2)+'\n');
if (phase==='after') for (const r of results) {
  assert.deepEqual(r.forward,{area:10,orientation:10,notchHit:false,triangles:6});
  assert.deepEqual(r.reverse,{area:10,orientation:-10,notchHit:false,triangles:6});
  assert(r.invalid.every(Boolean));
  assert.deepEqual(r.spatial,[10,10,10]);
  assert.equal(r.status,'ready');
  for(const box of [r.inline,r.fromUrl]){
    for(const [key,expected] of [['min',[-1.6,0,0]],['max',[1.6,3.2,0]]]){
      expected.forEach((v,i)=>assert(Math.abs(box[key][i]-v)<1e-6));
    }
  }
  for(const s of r.seeks) {
    assert(Math.abs(s.clippingY-3.2*(1.06-.72*s.t))<1e-6);
    assert(s.hud.includes('chuẩn hóa') && !/\d\s*m\b/.test(s.hud));
  }
}
