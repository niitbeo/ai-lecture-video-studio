import fs from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const phase = process.argv[2] ?? 'after';
const directory = 'docs/full-audit-2026-12-11/subject-plugins-2026-12-12/step-response';
const scenarios = [
  { wn: 1, zeta: 2, tMax: 2 }, { wn: 1, zeta: 1, tMax: 2 },
  { wn: 0.2, zeta: 0, tMax: 20 }, { wn: 2, zeta: 0.5, tMax: 8 },
  { wn: 3, zeta: 1.00000001, tMax: 4 },
  { kp: 2, ki: 0, kd: 0, tMax: 8 }, { kp: 2.6, ki: 1.1, kd: 0.45, tMax: 7 },
  { kp: 0, ki: 0, kd: 0, tMax: 1 },
];
// Independent reference from the zero-state continuous-time transfer function.
const reference = JSON.parse(execFileSync('python3', ['-c', `
import json,sys,numpy as np
from scipy import signal
cases=[]
for s in json.load(sys.stdin):
 if 'wn' in s:
  w,z=s['wn'],s['zeta']
  num,den=[w*w],[1,2*z*w,w*w]
 else:
  p,i,d=s['kp'],s['ki'],s['kd']
  num,den=[p,i],[1,1.6+d,1+p,i]
 t=np.linspace(0,s['tMax'],201)
 y=signal.step((num,den),T=t)[1] if any(num) else np.zeros_like(t)
 cases.append(y.tolist())
print(json.dumps(cases))
`], { input: JSON.stringify(scenarios), encoding: 'utf8' }));
const browser = await chromium.launch({channel:'chrome'});
const results = [];
try {
  for (const [width,height] of [[960,540],[360,640]]) for (const dark of [false,true]) {
    const page = await browser.newPage({ viewport:{width,height}, offline:true });
    await page.setContent('<style>*{box-sizing:border-box}body{margin:0}main{height:100vh}</style><main></main>');
    await page.addScriptTag({path:'public/vendor/physics-viz.js'});
    for (const [i,options] of scenarios.entries()) {
      const result = await page.evaluate(opts => {
        const host = document.querySelector('main');
        const viz = PhysicsViz.pidStepResponse(host,opts);
        const read = () => host.querySelector('g text:last-child').textContent;
        const values = [];
        for (let j=0; j<=200; j++) {
          viz.setProgress(j/200);
          values.push(read());
        }
        viz.update(.5);
        const middle = host.innerHTML;
        viz.update(1); viz.setProgress(.5);
        return { values, metrics:viz.metrics, rewind: middle===host.innerHTML };
      }, {...options,isDark:dark});
      if (i===0) await page.screenshot({path:directory+'/'+phase+'-'+width+'-'+(dark?'dark':'light')+'.png'});
      let mismatches=0;
      for (const [j,reading] of result.values.entries()) {
        const match=/t=([\d.e+-]+)s · y=([\d.e+-]+)/i.exec(reading);
        if (!match || Math.abs(Number(match[1])-j*options.tMax/200)>.051 ||
          Math.abs(Number(match[2])-reference[i][j])>.0051) mismatches++;
      }
      results.push({width,height,dark,options,mismatches,rewind:result.rewind,last:result.values.at(-1),
        expectedFinal:reference[i].at(-1),metrics:result.metrics});
    }
    if (phase==='after') {
      const boundary=await page.evaluate(()=>{
        const host=document.querySelector('main');
        const longTitle='Đáp ứng '+'ω'.repeat(120)+' '+('hệ điều khiển '.repeat(10));
        const viz=PhysicsViz.pidStepResponse(host,{title:longTitle,wn:2,zeta:.5,tMax:8});
        viz.setProgress(.5);
        const svg=host.querySelector('svg');
        const text=[...svg.querySelectorAll('text')];
        const bounds=svg.getBoundingClientRect();
        const clipped=text.filter(el=>el.getBoundingClientRect().left<bounds.left-1 || el.getBoundingClientRect().right>bounds.right+1);
        const rejected=[];
        for(const opts of [{wn:0},{wn:-1},{wn:1,zeta:-1},{zeta:1,kp:1},{kp:'bad'},{tMax:0},{tMax:1e100},{ki:null}]) {
          try {PhysicsViz.pidStepResponse(host,opts);rejected.push(false);}
          catch(e) {rejected.push(e instanceof RangeError && svg===host.querySelector('svg'));}
        }
        return {clipped:clipped.map(el=>el.textContent),rejected};
      });
      await fs.writeFile(directory+'/boundary-'+width+'-'+(dark?'dark':'light')+'.json',JSON.stringify(boundary));
      assert.deepEqual(boundary.clipped,[]);assert(boundary.rejected.every(Boolean));
    }
    await page.close();
  }
} finally { await browser.close(); }
await fs.writeFile(directory+'/'+phase+'.json',JSON.stringify(results,null,2));
if (phase==='after') {
  assert(results.every(r=>r.mismatches===0 && r.rewind),'Displayed time/response differs from independent transfer function');
  for(const r of results) {
    if(r.options.zeta===0) assert.equal(r.metrics.essPct,null);
    if(r.options.zeta===2 || r.options.kp===0 || r.options.kp===2) assert.equal(r.metrics.settlingT,null);
    if(r.options.kp===2) assert(Math.abs(r.metrics.essPct-100/3)<.1);
  }
}
