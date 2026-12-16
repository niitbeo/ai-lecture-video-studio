import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';

const phase=process.argv[2];
assert(['before','after'].includes(phase));
const dir=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/planes');
const src=await(await fetch('http://localhost:3100/vendor/math-engine.js')).text();
assert.equal(src,await fs.readFile('public/vendor/math-engine.js','utf8'));
const browser=await chromium.launch({channel:'chrome'});
try {
  const page=await browser.newPage();
  await page.setContent('<svg viewBox="0 0 640 380"></svg>');
  await page.addScriptTag({content:src});
  const data=await page.evaluate(()=>{
    const m=window.MathViz, svg=document.querySelector('svg');
    const pl={point:[0,0,0],normal:[0,0,1]};
    const capture=fn=>{try{return {value:fn()}}catch(e){return {error:e.message}}};
    const cases={};
    for(const scale of [1,1e-6,1e-30,1e150]){
      const plane=m.planeFromPoints([scale,0,0],[scale,2*scale,0],[scale,0,3*scale]);
      cases[scale]={normal:plane.normal,foot:m.projectPointToPlane([4*scale,2*scale,3*scale],plane).map(v=>v/scale),
        line:m.intersectLinePlane([0,0,-scale],[0,0,scale],pl)};
    }
    const invalid={
      collinear:capture(()=>m.planeFromPoints([0,0,0],[1,1,1],[2,2,2])),
      malformed:capture(()=>m.projectPointToPlane([1,2,3],null)),
      missing:capture(()=>m.projectPointToPlane({x:1,y:2},pl)),
      nonFinite:capture(()=>m.projectPointToPlane([NaN,0,1],pl)),
      normal:capture(()=>m.projectPointToPlane([1,2,3],{point:[0,0,0],normal:[0,0,0]})),
      line:capture(()=>m.intersectLinePlane([1,2,3],[1,2,3],pl)),
    };
    const parallel=m.intersectPlanes(pl,{point:[0,0,1e-12],normal:[0,0,-2]});
    const coincident=m.intersectPlanes(pl,{point:[4,3,0],normal:[0,0,-2]});
    const contained=m.intersectLinePlane([1,0,0],[3,0,0],pl);
    const tinySlope=m.intersectPlanes(pl,{point:[2,0,0],normal:[1e-6,0,1]});
    const tilted=m.planeFromPoints([2,0,0],[0,2,0],[0,0,2]);
    const projected=m.projectPointToPlane([3,4,1],tilted);
    const camera=m.createCamera3D({mode:'orthographic',cx:320,cy:180,scale:30,yaw:0,pitch:.6});
    const angle=m.drawRightAngle3D(svg,camera,[0,0,0],[1,0,0],[1,1,0]);
    const falseMark=!!angle;
    const matching=m.drawRightAngle3D(svg,camera,[0,0,0],[1,1,0],[0,0,1]);
    const k=.28/Math.sqrt(2),y=180-30*k*Math.sin(.6),z=30*.28*Math.cos(.6);
    const rightRef=[320+30*k,y,320+30*k,y-z,320,180-z];
    const mark=matching?.getAttribute('d')?.match(/[-+]?[0-9]*\.?[0-9]+/g)?.map(Number);
    const angleError=mark?.length===6?Math.max(...mark.map((v,i)=>Math.abs(v-rightRef[i]))):null;
    const occlusion={};
    for(const [a,b] of [[-.001,1],[-2,-1],[1,0],[0,1],[0,0]]) {
      svg.replaceChildren();
      m.drawSegmentWithPlaneOcclusion(svg,camera,[0,0,a],[1,0,b],pl);
      occlusion[a+','+b]={lines:[...svg.querySelectorAll('line')].map(l=>l.hasAttribute('stroke-dasharray')?'dashed':'solid'),markers:svg.querySelectorAll('circle').length};
    }
    const cameras={};
    for(const mode of ['orthographic','isometric','perspective','cabinet']){
      const cam=m.createCamera3D({mode,pitch:.6,yaw:.4});
      const normal=mode==='cabinet'?[1,0,0]:[0,1,0];
      const pa=normal.map(x=>-x),pb=normal;
      cameras[mode]=[];
      for(const n of [normal,normal.map(x=>-x)]){
        svg.replaceChildren();m.drawSegmentWithPlaneOcclusion(svg,cam,pa,pb,{point:[0,0,0],normal:n});
        const dashed=svg.querySelector('line[stroke-dasharray]');
        const back=mode==='perspective'?pa:pb;const end=cam.project(back);
        cameras[mode].push(!!dashed && ['1','2'].some(k=>Math.hypot(+dashed.getAttribute('x'+k)-end.x,+dashed.getAttribute('y'+k)-end.y)<.08));
      }
    }
    const invalidPlane=capture(()=>{svg.replaceChildren();m.drawPlane3D(svg,camera,[[0,0,0],[1,0,0],[0,1,0],[1,1,1]]);return svg.querySelectorAll('polygon').length;});
    const validPlane=capture(()=>{svg.replaceChildren();m.drawPlane3D(svg,camera,[[0,0,0],[1,0,0],[2,0,0],[2,1,0],[0,1,0]]);return svg.querySelector('polygon').points.length;});
    const objectTriple=capture(()=>m.projectPointToPlane({x:3,y:4,z:1},[{x:2,y:0,z:0},{x:0,y:2,z:0},{x:0,y:0,z:2}]));
    const fitted={};
    for(const size of [1e-12,1,1e12]){
      const vertices=[[1,2,-1],[-2,1,3],[3,-1,0]].map(p=>p.map(v=>v*size));
      const cam=m.fitCamera3D(vertices,{mode:'isometric',width:360,height:400,padding:30});
      fitted[size]=vertices.map(p=>[cam.project(p).x,cam.project(p).y]);
    }
    return {angleError,fitted,cases,invalid,parallel,coincident,contained,tinySlope,projected,falseMark,trueMark:!!matching,occlusion,cameras,invalidPlane,validPlane,objectTriple};
  });
  await fs.writeFile(path.join(dir,phase+'.json'),JSON.stringify(data,null,2));
  if(phase==='after'){
    const close=(x,y)=>assert(Math.abs(x-y)<1e-10, x+' != '+y);
    for(const c of Object.values(data.cases)){
      close(c.normal[0],1);[1,2,3].forEach((x,i)=>close(c.foot[i],x));close(c.line.t,.5);
    }
    for(const pts of Object.values(data.fitted))pts.forEach((p,i)=>p.forEach((v,j)=>close(v,data.fitted['1'][i][j])));
    assert(Object.values(data.invalid).every(c=>c.error));
    assert(data.parallel.parallel && !data.parallel.coincident);assert(data.coincident.coincident && data.contained.coincident);
    assert(!data.tinySlope.parallel);close(data.tinySlope.point[0],2);close(data.tinySlope.point[2],0);
    [1,2,-1].forEach((x,i)=>close(data.projected[i],x));
    assert(!data.falseMark && data.trueMark);assert(data.angleError!==null && data.angleError<.051);
    assert(data.invalidPlane.error && data.validPlane.value===5);[1,2,-1].forEach((n,i)=>close(data.objectTriple.value[i],n));
    assert(Object.values(data.cameras).every(states=>states.every(Boolean)));
    assert.deepEqual(data.occlusion['-0.001,1'].lines.sort(),['dashed','solid']);assert(data.occlusion['-0.001,1'].markers);
    assert.deepEqual(data.occlusion['-2,-1'].lines,['dashed']);assert(data.occlusion['1,0'].markers && data.occlusion['0,1'].markers);
    assert.deepEqual(data.occlusion['0,0'],{lines:['solid'],markers:0});
  }
}finally{await browser.close();}
