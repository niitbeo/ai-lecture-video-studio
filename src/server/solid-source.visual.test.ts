import {expect,it} from 'vitest';
import {sourceClaimIssues} from '@/core/source-validation';
import {sourceSolid} from '@/core/solid-source';
import {citedMathPlot,mathPlotSource,sourceMathScene} from '@/core/math-plot-source';
import {verifyH5InBrowser,closeBrowserH5Verifier} from './browser-h5-verifier';

const tetra='Tứ diện SABC. A(0;0;0), B(4;0;0), C(0;3;0), S(0;0;6).';
const box='Hình hộp chữ nhật ABCD.EFGH. AB = 4 cm, AD = 30 mm và AE = 2 cm.';
const engine='MathViz.drawPolyhedron';
it('uses labelled coordinates or consistent rectangular edges in a shared unit',()=>{
  expect(sourceSolid(box)?.vertices[6]).toEqual([4,3,2]);
  expect(sourceSolid(tetra)?.vertices[0]).toEqual([0,0,6]);
  expect(citedMathPlot(box,box.replace('30 mm','3 mm'))?.conflict).toBe(true);
  for(const bad of [tetra.replace('0;0;6','5;5;0'), tetra.replace('0;0;6','0;6'),box.replace('30 mm','30'),box+' BC = 3 m;',box.replace('4 cm','4 cm + 1 cm'),box.replace('2 cm','0 cm'),'Hình chóp minh họa.']){
    expect(sourceMathScene(engine,'Hình',bad)).toBeUndefined();
  }
});

it('checks converted metric quantities without mixing length, area, volume or compound units',()=>{
  expect(sourceClaimIssues('AD = 30 mm; V = 24 cm³.','AD = 3 cm; V = 24000 mm^3.')).toEqual([]);
  expect(sourceClaimIssues(box,'AD = 3 cm.')).toEqual([]);
  expect(sourceClaimIssues(box,'AB = 3 cm.')).not.toEqual([]);
  for(const value of ['3 mm','3 cm²','3 cm/s','24 cm','24 cm²','-3 cm','3,000001 cm']){
    expect(sourceClaimIssues('30 mm et 24 cm³.',value)).not.toEqual([]);
  }
});

it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('checks real solids against vertices, faces and relative lengths at both ratios',async()=>{
  try{
    for(const [source,changes] of [[tetra,[['[0,0,6]','[0,0,-6]'],['[0,2,3]','[1,2,3]']]], [box,[['[4,3,2]','[4,2,3]'],['[0,1,2,3]','[0,2,1,3]']]]] as const){
      const scene=sourceMathScene(engine,'Hình học không gian',source)!;
      for(const [old,value] of [['',''],...changes]){
        const html=old?scene.replace(old,value):scene;
        if(old) expect(html).not.toBe(scene);
        const r=await verifyH5InBrowser({html,expectedMath:mathPlotSource(source),requiredVendorMethod:engine,checkBothAspectRatios:true,forceRun:true});
        expect(r.skipped).toBeFalsy();
        const issues=r.issues.filter(i=>i.code==='VENDOR_CONTRACT_ERROR');
        if(old) expect(new Set(issues.map(i=>i.viewport))).toEqual(new Set(['16:9','9:16']));
        else expect(r.issues,JSON.stringify(r.issues)).toEqual([]);
      }
    }
  }finally{await closeBrowserH5Verifier();}
},90000);

it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('preserves the hidden BC edge of a closed tetrahedron when all face windings reverse',async()=>{
  const html=`<main class="h5-stage"><svg id="sim" viewBox="0 0 640 380"></svg></main><script>
  window.__seek=function(p){
    const points=[[0,0,0],[4,0,0],[0,3,0],[0,0,6]], faces=[[0,1,2],[0,1,3],[0,2,3],[1,2,3]];
    MathViz.clear('#sim');
    const cam=MathViz.fitCamera3D(points,{width:640,height:380,mode:'orthographic',yaw:.65,pitch:.42});
    MathViz.drawPolyhedron('#sim',cam,points,p>.5?faces.map(f=>[...f.slice().reverse(),f[f.length-1]]):faces);
    const hidden=document.querySelectorAll('#sim line[stroke-dasharray]');
    if(hidden.length!==1)throw Error('Wrong hidden edge count');
    const pair=[1,2].map(i=>cam.project(points[i]).map(x=>x.toFixed(1)).join(',')).sort();
    const actual=[1,2].map(i=>['x','y'].map(k=>hidden[0].getAttribute(k+i)).join(',')).sort();
    if(String(actual)!==String(pair))throw Error('Expected hidden edge BC');
    MathViz.clear('#sim');
    MathViz.drawPolyhedron('#sim',cam,points,[],{vertexLabels:['A','B','C','S']});
    if(document.querySelectorAll('#sim circle').length!==4)throw Error('Missing point-only diagram');
  };window.__seek(1);</script>`;
  try{
    const r=await verifyH5InBrowser({html,forceRun:true,checkBothAspectRatios:true});
    expect(r.skipped).toBeFalsy();
    expect(r.issues.filter(i=>['JS_RUNTIME_ERROR','VERIFIER_UNAVAILABLE'].includes(i.code))).toEqual([]);
  }finally{await closeBrowserH5Verifier();}
},30000);
