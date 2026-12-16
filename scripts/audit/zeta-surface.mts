import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {chromium} from 'playwright-core';
import {verifyH5InBrowser,closeBrowserH5Verifier} from '../../src/server/browser-h5-verifier.ts';
const out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/zeta');
const reference: number[] = JSON.parse(execFileSync('python3',['-c',`
import json,mpmath as m
m.mp.dps=30
print(json.dumps([float(abs(m.zeta(m.mpc(i/40,10+22*j/40)))) for j in range(41) for i in range(41)]))
`],{encoding:'utf8'}));
const lo=Math.min(...reference),hi=Math.max(...reference);
const oldFn='(x,y)=>Math.min(2.4,3.4*(x-.5)**2+1.35*Math.sin(y*.48)**2)';
const options={title:'Môđun của hàm zeta trong dải tới hạn',zLabel:'|ζ(s)|',xLabel:'Re(s)',yLabel:'Im(s)',xRange:[0,1],yRange:[10,32]};
const content=(bad:boolean)=>'<html><head><style>.h5-stage{padding:2%;height:100vh;box-sizing:border-box}#sim{height:65%}</style></head><body><main class="h5-stage"><h1>Môđun của hàm zeta</h1><div id="sim"></div><p>Giả thuyết Riemann phát biểu rằng mọi không điểm không tầm thường của ζ(s) đều có phần thực bằng ½.</p></main><script>const chart=ThreeViz.surfacePlot3D("#sim",{...'+JSON.stringify(options)+(bad?',fn:'+oldFn:'')+'});window.__seek=p=>chart.setProgress(p);</script></body></html>';
const browser=await chromium.launch({channel:'chrome'});
try {
 const valid=content(false);
 await fs.writeFile(path.join(out,'scene.h5.html'),valid);
 const page=await browser.newPage({viewport:{width:960,height:540}});
 await page.setContent('<div id="sim" style="width:900px;height:400px"></div>');
 for (const name of ['three.min.js','three-viz.js']) await page.addScriptTag({path:path.resolve('public/vendor',name)});
 const heights=await page.evaluate(opts=>{
   const plot=(window as any).ThreeViz.surfacePlot3D('#sim',opts);
   const coords=plot.stage.group.getObjectByName('surface').geometry.attributes.position;
   return Array.from({length:coords.count},(_,i)=>coords.getY(i));
 },options);
 assert.equal(heights.length,reference.length);
 const maxError=Math.max(...heights.map((h,i)=>Math.abs(h-(-.5+1.6*(reference[i]-lo)/(hi-lo)))));
 assert(maxError<0.00001);
 const records=[];
 for(const [name,html] of [['wrong',content(true)],['correct',valid]]) {
   const r=await verifyH5InBrowser({html,requiredVendorMethod:'ThreeViz.surfacePlot3D',themeId:'cream-editorial',checkBothAspectRatios:true,forceRun:true,captureScreenshot169:true});
   assert(!r.skipped);
   if(name==='wrong')assert(r.issues.some(i=>i.code==='VENDOR_CONTRACT_ERROR' && i.messageVi.includes('ζ(s)')));
   else {assert(r.ok,JSON.stringify(r.issues));assert(r.screenshot169Base64);await fs.writeFile(path.join(out,'correct.png'),Buffer.from(r.screenshot169Base64,'base64'));}
   records.push({name,ok:r.ok,issues:r.issues});
 }
 const sample=await page.evaluate(()=>{const w=window as any;let error='';try{w.ThreeViz.surfacePlot3D('#sim',{zLabel:'|ζ(s)|',xLabel:'Re(s)',yLabel:'Im(s)',xRange:[0,1],yRange:[-1,1]})}catch(e){error=String(e)}return error});
 assert(sample.includes('cực'));
 await fs.writeFile(path.join(out,'results.json'),JSON.stringify({domain:options,meshVertices:heights.length,maxErrorNormalized:maxError,reference:'mpmath.zeta, 30 decimal digits',pole:sample,records},null,2));
}finally{await browser.close();await closeBrowserH5Verifier();}
