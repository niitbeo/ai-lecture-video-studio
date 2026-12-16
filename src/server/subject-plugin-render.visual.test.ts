import {citedMathPlot} from '@/core/math-plot-source';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { expect, it } from 'vitest';
import { closeBrowserH5Verifier, verifyH5InBrowser } from './browser-h5-verifier';

const visual = it.skipIf(process.env.H5_VISUAL_REGRESSION !== '1');
const circuit = `PhysicsViz.circuit('#sim', {components:[{type:'source', label:'6 V'},{type:'resistor', label:'3 Ω'}]});`;
const scene = (script: string, hostStyle = '') => `<!doctype html><html><head></head><body>
<main class="h5-stage"><h1>Mạch điện một chiều</h1><div class="h5-body">
<div id="sim" style="width:90%;height:min(48vh,310px);${hostStyle}"></div>
</div></main><script>${script}</script></body></html>`;

visual('requires the designated method to actually mount visible content in Chromium', async () => {
  const opts = {requiredVendorMethod:'PhysicsViz.circuit', forceRun:true, checkBothAspectRatios:false};
  try {
    const genuine = await verifyH5InBrowser({...opts, html:scene(circuit)});
    expect(genuine.issues.filter(issue=>issue.code==='VENDOR_NOT_RENDERED' || issue.code==='VERIFIER_UNAVAILABLE')).toEqual([]);
    for (const html of [scene(`if(false) { ${circuit} } probe(); function probe(){}`), scene(circuit,'visibility:hidden')]) {
      const rejected = await verifyH5InBrowser({...opts,html});
      expect(rejected.issues.some(issue=>issue.code==='VENDOR_NOT_RENDERED')).toBe(true);
    }
  } finally { await closeBrowserH5Verifier(); }
}, 30000);

visual('renders finance values and beam states against independent arithmetic', async () => {
  const browser = await chromium.launch({
    executablePath:process.env.PLAYWRIGHT_CHROMIUM_PATH || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : undefined),
  });
  try {
    const page = await browser.newPage({viewport:{width:960,height:540}});
    await page.setContent('<!doctype html><div id="host" style="width:640px;height:340px"></div>');
    for (const file of ['finance-viz.js','physics-viz.js']) await page.addScriptTag({path:path.join(process.cwd(),'public','vendor',file)});
    const proof = await page.evaluate(() => {
      const w = window as unknown as {
        FinanceViz: {npvCashflow:(selector:string, input:object)=>{metrics:{npv:number}}};
        PhysicsViz: {beamStress:(selector:string, input:object)=>{setProgress:(progress:number)=>void}};
      };
      const host = document.querySelector('#host')!;
      const finance = [0,10].map(ratePct => {
        const m=w.FinanceViz.npvCashflow('#host',{ratePct,cashflows:[-100,110],unit:' đv'});
        return {text:host.textContent, npv:m.metrics.npv};
      });
      const beam = w.PhysicsViz.beamStress('#host',{span:2.5,loadKn:3});
      const samples=[0,0.36,1,0.36].map(progress=>{
        beam.setProgress(progress);
        const axis = host.querySelector('[data-beam-axis]') as SVGPathElement;
        const fullLength = axis.getTotalLength();
        let lo=0,hi=fullLength;
        for(let i=0;i<25;i++){
          const mid=(lo+hi)/2;
          if(axis.getPointAtLength(mid).x<205)lo=mid;
          else hi=mid;
        }
        return {text:host.textContent,quarterSpanY:axis.getPointAtLength((lo+hi)/2).y};
      });
      w.PhysicsViz.beamStress('#host',{span:2.5,loadKn:0}).setProgress(1);
      const zero=host.textContent;
      w.PhysicsViz.beamStress('#host',{span:'L',loadKn:3}).setProgress(1);
      const symbolic=host.textContent;
      return {finance,samples,zero,symbolic};
    });
    expect(proof.finance[0]).toMatchObject({npv:10,text:expect.stringContaining('r = 0%')});
    expect(proof.finance[0].text).toContain('Kỳ thu hồi vốnKỳ 1');
    expect(proof.finance[0].text).not.toContain('0.91 năm');
    expect(proof.finance[1]).toMatchObject({npv:0,text:expect.stringContaining('NPV xấp xỉ 0')});
    expect(proof.samples[0].quarterSpanY).toBeCloseTo(122,3);
    // At quarter span u = 1/2, so w/w_max = 11/16 for the center-point-load case.
    expect(proof.samples[1].quarterSpanY).toBeCloseTo(122 + 12 * 11/16,3);
    expect(proof.samples[1].text).toContain('P = 1.5 kN');
    expect(proof.samples[1].text).toContain('M_max = 0.9375 kN·m');
    expect(proof.samples[2].text).toContain('M_max = 1.875 kN·m');
    expect(proof.samples[3]).toEqual(proof.samples[1]);
    expect(proof.zero).toContain('M_max = 0 kN·m');
    expect(proof.zero).not.toContain('Võng minh họa');
    expect(proof.symbolic).toContain('M_max = P × L / 4');
    expect(proof.symbolic).not.toContain('12 m');
  } finally { await browser.close(); }
}, 30000);

visual('renders only supported hotel metrics, and flags contradictory inputs even when scene code catches the error', async () => {
  const browser = await chromium.launch({
    executablePath:process.env.PLAYWRIGHT_CHROMIUM_PATH || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : undefined),
  });
  try {
    const page = await browser.newPage();
    await page.setContent('<main class="h5-stage"><div class="h5-body"><div class="st-canvas" id="sim"></div></div></main>');
    await page.addScriptTag({path:path.join(process.cwd(),'public/vendor/hospitality-viz.js')});
    for (const viewport of [{width:960,height:540},{width:390,height:844}]) {
      await page.setViewportSize(viewport);
      const rendered = await page.evaluate(() => {
        const hotel = (window as unknown as {HospitalityViz:{revparKpi:(target:string, opts:object)=>{setProgress:(p:number)=>void}}}).HospitalityViz;
        const host = document.querySelector('#sim')!;
        const metrics = (opts:object) => {
          hotel.revparKpi('#sim', opts).setProgress(1);
          return Array.from(host.querySelectorAll('text'), el=>el.textContent);
        };
        const partial = metrics({totalRooms:8,soldRooms:4});
        const zero = metrics({totalRooms:8,soldRooms:0,roomRevenue:0,currency:'USD'});
        const decimals = metrics({totalRooms:3,soldRooms:2,roomRevenue:10,currency:'USD'});
        return {partial,zero,decimals,viewBox:host.querySelector('svg')!.getAttribute('viewBox')};
      });
      expect(rendered.partial).toContain('50%');
      expect(rendered.partial.filter(v=>v==='Chưa đủ dữ liệu')).toHaveLength(3);
      expect(rendered.zero).toContain('Không xác định');
      expect(rendered.zero).toContain('0 USD');
      expect(rendered.decimals).toContain('3,3333333 USD');
      expect(rendered.viewBox).toBe(viewport.width < viewport.height ? '0 0 310 440' : '0 0 540 278');
    }
    const invalid = scene("try { HospitalityViz.revparKpi('#sim',{totalRooms:4,soldRooms:3,occPct:25,adr:80}); } catch {}");
    const audit = await verifyH5InBrowser({html:invalid,forceRun:true,checkBothAspectRatios:true});
    for(const viewport of ['16:9','9:16']) {
      expect(audit.issues.some(issue=>issue.viewport===viewport && issue.code==='VENDOR_CONTRACT_ERROR' && issue.messageVi.includes('công suất'))).toBe(true);
    }
  } finally {
    await browser.close();
    await closeBrowserH5Verifier();
  }
}, 30000);

visual('WebGL surface mesh uses the supplied function and domain at every vertex and seeks reproducibly', async () => {
  const browser = await chromium.launch({
    executablePath:process.env.PLAYWRIGHT_CHROMIUM_PATH || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : undefined),
    args:['--enable-unsafe-swiftshader'],
  });
  try {
    const page = await browser.newPage();
    for (const viewport of [{width:960,height:540},{width:540,height:960}]) {
      await page.setViewportSize(viewport);
      await page.setContent('<style>body{margin:0}#model{width:100vw;height:80vh}</style><div id="model"></div>');
      for (const file of ['three.min.js','three-viz.js']) await page.addScriptTag({path:path.join(process.cwd(),'public','vendor',file)});
      const result = await page.evaluate(() => {
        type Attribute = {count:number; getX:(i:number)=>number; getY:(i:number)=>number; getZ:(i:number)=>number};
        type Projection = {x:number; y:number; z:number; fromBufferAttribute:(a:Attribute,i:number)=>Projection;project:(camera:unknown)=>Projection};
        type Stage = {THREE:{Vector3:new()=>Projection}, camera:unknown, group:{getObjectByName:(name:string)=>{geometry:{attributes:{position:Attribute}}}}};
        const surface=(window as unknown as {ThreeViz:{surfacePlot3D:(id:string,opts:object)=>{stage:Stage;setProgress:(p:number)=>void}}}).ThreeViz.surfacePlot3D;
        // z = 2x - 3y on [0, 2] × [-1, 1]. Independent extrema are -3 and 7.
        const view=surface('#model',{fn:(x:number,y:number)=>2*x-3*y,xRange:[0,2],yRange:[-1,1],title:'Mặt phẳng z = 2x − 3y'});
        const a=view.stage.group.getObjectByName('surface').geometry.attributes.position;
        let maxError=0;
        for(let i=0;i<a.count;i++){
          const x=1+a.getX(i)/1.9, y=a.getZ(i)/1.9;
          const worldHeight=-0.5+1.6*((2*x-3*y+3)/10);
          maxError=Math.max(maxError,Math.abs(a.getY(i)-worldHeight));
        }
        let maxProjectedCoordinate=0;
        const vertex=new view.stage.THREE.Vector3();
        const samples=[0,0.5,1,0.5].map(p=>{
          view.setProgress(p);
          for(let i=0;i<a.count;i++){
            vertex.fromBufferAttribute(a,i).project(view.stage.camera);
            maxProjectedCoordinate=Math.max(maxProjectedCoordinate,Math.abs(vertex.x),Math.abs(vertex.y));
          }
          return document.querySelector('#model')!.textContent;
        });
        const errors=[];
        for(const opts of [{fn:'x ** 2'}, {mode:'oops'}, {fn:()=>NaN}, {fn:()=>2,xRange:[1,1]}]){
          try { surface('#model',opts); } catch (error) { errors.push(String(error)); }
        }
        const zetaOpts = {zLabel:'|ζ(s)|',xLabel:'Re(s)',yLabel:'Im(s)',xRange:[0.5,0.50001],yRange:[20,20.00001]};
        const zeta = surface('#model',zetaOpts);
        zeta.setProgress(0.5);
        const zetaLabel = document.querySelector('#model')!.textContent;
        let zetaError = '';
        try { surface('#model',{...zetaOpts,fn: (_x:number,y:number)=>1.35*Math.sin(.48*y)**2}); }
        catch (error) { zetaError=String(error); }
        const preset=surface('#model',{mode:'saddle',optimumLabel:'Điểm tối ưu toàn cục'});
        preset.setProgress(1);
        return {zetaLabel,zetaError,maxError,maxProjectedCoordinate,count:a.count,samples,errors,preset:document.querySelector('#model')!.textContent};
      });
      // mpmath at 30 decimal digits gives abs(zeta(.5 + 20i)) = 1.1478424121851973...
      expect(result.zetaLabel).toContain('z 1,148');
      expect(result.zetaError).toContain('khác giá trị tham chiếu');
      expect(result.count).toBe(1681);
      expect(result.maxError).toBeLessThan(1e-6);
      expect(result.maxProjectedCoordinate).toBeLessThan(0.91);
      expect(result.samples[1]).toEqual(result.samples[3]);
      expect(result.samples[0]).not.toEqual(result.samples[2]);
      expect(result.samples[2]).toContain('z 2');
      expect(result.errors).toHaveLength(4);
      expect(result.preset).toContain('Minh họa · yên ngựa');
      expect(result.preset).not.toMatch(/tối ưu toàn cục/i);
    }
  } finally { await browser.close(); }
}, 30000);

visual('rejects a preset when a concrete source equation requires a computed surface', async () => {
  try {
    const audit = await verifyH5InBrowser({html:scene("ThreeViz.surfacePlot3D('#sim',{mode:'peak'});"),
      requiredVendorMethod:'ThreeViz.surfacePlot3D',requireFunctionSurface:true,forceRun:true,checkBothAspectRatios:true});
    for (const viewport of ['16:9','9:16']) {
      expect(audit.issues.some(issue=>issue.viewport===viewport && issue.code==='VENDOR_CONTRACT_ERROR' && issue.messageVi.includes('fn(x,y)'))).toBe(true);
    }
  } finally { await closeBrowserH5Verifier(); }
}, 30000);

visual('rejects a surface with no finite cells even when the scene handles the exception', async () => {
  const make = (fn:string) => scene(`const cam = MathViz.createCamera3D({mode:'cabinet'});
    try { MathViz.drawSurface3D('#sim',cam,${fn},{xRange:[-1,1],yRange:[-1,1],steps:8}); } catch {}
    window.__seek = function() {};`);
  try {
    const formula = 'z = √x';
    const source = formula+'\nx ∈ [-1;1]\ny ∈ [-1;1]';
    const expectedMath = citedMathPlot(formula, source);
    expect(expectedMath?.rootSurface).toEqual({variable:'x',xRange:[-1,1],yRange:[-1,1]});
    expect(citedMathPlot(formula+' + 1')).toBeUndefined();
    for (const [html,valid] of [
      [make('Math.sqrt'),true],[make('()=>NaN'),false],
      [make('x=>Math.sqrt(Math.abs(x))'),false],[make('(x,y)=>Math.sqrt(y)'),false],
      [make('Math.sqrt').replace("createCamera3D({mode:'cabinet'})","fitCamera3D(640,340,{yaw:.4})"),false],
      [make('Math.sqrt').replace('steps:8','steps:8,showAxes:true'),false],
    ] as const) {
      const result = await verifyH5InBrowser({html, expectedMath, forceRun:true, checkBothAspectRatios:true});
      expect(result.skipped).toBeFalsy();
      expect(result.issues.some(i=>i.code==='VERIFIER_UNAVAILABLE')).toBe(false);
      expect(result.issues.some(i=>i.code==='VENDOR_CONTRACT_ERROR')).toBe(!valid);
    }
  } finally { await closeBrowserH5Verifier(); }
},30000);
