import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';
const phase=process.argv[2];
assert(['before','after'].includes(phase));
const out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/oscilloscope');
const script=await (await fetch('http://localhost:3100/vendor/physics-viz.js')).text();
assert.equal(script,await fs.readFile('public/vendor/physics-viz.js','utf8'));
const browser=await chromium.launch({channel:'chrome'});
try {
  const records=[];
  for(const [width,height] of [[960,540],[360,640]])for(const dark of [false,true]){
    const page=await browser.newPage({viewport:{width,height}});
    await page.setContent('<style>body{margin:0}main{width:100vw;height:100vh}</style><main></main>');
    await page.addScriptTag({content:script});
    await page.addScriptTag({content:"window.__name=f=>f"});
    const row=await page.evaluate(({dark})=>{
      const host=document.querySelector('main')!;
      const mount=(channels:unknown[],opts={})=>(window as any).PhysicsViz.oscilloscope(host,{channels,dark,...opts});
      const paths=()=>[...host.querySelectorAll('path[stroke-width="2.6"]')].map(p=>p.getAttribute('d')!);
      const observe=()=>({text:host.textContent,ys:paths().map(d=>[...new Set(Array.from(d.matchAll(/[ML]\s*([-\d.]+)[, ]+([-\d.]+)/g),m=>+m[2]))].sort((a,b)=>a-b)),traces:paths().length});
      const scope=mount([{label:'Điều chế độ rộng xung',type:'pwm',freq:2,amp:5,duty:0}]);scope.setProgress(1);
      const zero=observe();scope.updateChannel(0,{duty:1});const one=observe();scope.setChannel(0,{dutyPct:1});const percent=observe();
      scope.setChannels([{label:'Một phần tư',type:'pwm',freq:1,amp:5,duty:.25}]);const quarter=observe();
      const quarterD=paths()[0];scope.setProgress(0);const start=paths()[0];scope.setProgress(.5);scope.setProgress(1);const stable=paths()[0]===quarterD;
      const analog=mount([{label:'Tín hiệu',type:'sin',freq:1,amp:5},{label:'Nửa biên độ',type:'sin',freq:1,amp:2.5},{label:'Một chiều',type:'cos',freq:0,amp:2},{label:'Đối pha',type:'sin',freq:1,amp:5,phaseDeg:180}]);analog.setProgress(1);
      const samples=paths().map(d=>{const pts=Array.from(d.matchAll(/[ML]\s*([-\d.]+)[, ]+([-\d.]+)/g),m=>[+m[1],+m[2]]);return [0,.25,.5,.75,1].map(u=>pts[Math.round(u*(pts.length-1))]);});
      const labels=host.textContent;
      mount([]);const empty=observe();
      const physical:Record<string,number[]|string>={};
      if(host.querySelector('[data-scope-grid]') || !empty.traces){
        const cases=[
          ['zeroAmplitude',{type:'sin',amp:0,offset:-1.25,freqHz:2,phaseDeg:90}],
          ['charge',{type:'charge',amp:5,tauSeconds:.25}],['shifted',{type:'cos',amp:3,offset:-2,freqHz:1}],
          ['fullWave',{type:'rectified',amp:2,freqHz:1}],['halfWave',{type:'half-wave',amp:2,freqHz:1}],
          ['triangle',{type:'triangle',amp:2,freqHz:1}],['lowFrequency',{type:'sin',amp:2,freq:.25}],
          ['fast',{type:'sin',amp:1,freqHz:12}],['decay',{type:'damped',amp:2,freq:1,phaseDeg:90,decay:0}],
          ['onePercent',{type:'pwm',amp:4,dutyPct:1,freqHz:1}],
        ] as const;
        for(const [label,params] of cases){
          const c=mount([{label,...params}],{windowSeconds:1,unit:'V'});c.setProgress(1);
          const svg=host.querySelector('svg')!,grid=svg.querySelector<SVGRectElement>('[data-scope-grid]')!.getBBox();
          const peak=Number(svg.getAttribute('data-scope-scale'));
          const coords=Array.from(paths()[0].matchAll(/[ML]\s*([-\d.]+)[, ]+([-\d.]+)/g),m=>[(+m[1]-grid.x)/grid.width,(grid.y+grid.height/2-Number(m[2]))/(grid.height*.44)*peak]);
          physical[label]=label==='onePercent'?coords.filter((v,i)=>i && coords[i-1][0]===v[0]).map(v=>v[0]):
            [0,.25,.5,.75,1].map(u=>coords.reduce((best,p)=>Math.abs(p[0]-u)<Math.abs(best[0]-u)?p:best)[1]);
          if(label==='fast')physical.peaks=[coords.filter((p,i)=>i>0 && i+1<coords.length && p[1]>coords[i-1][1] && p[1]>coords[i+1][1]).length];
        }
        for(const params of [{type:'sin',freq:-1},{type:'pwm',dutyPct:101},{type:'charge',tauSeconds:0},{type:'unknown'}]){
          try{mount([params],{windowSeconds:1});physical['invalid'+JSON.stringify(params)]='accepted';}
          catch{physical['invalid'+JSON.stringify(params)]='rejected';}
        }
      }
      const demo=mount([{label:'Điện áp PWM',type:'pwm',freq:2,dutyPct:25,amp:5}],{title:'Tín hiệu PWM · hai chu kỳ'});demo.setProgress(1);
      return {zero,one,percent,quarter,quarterD,start,stable,samples,labels,empty,physical};
    },{dark});
    if(dark===(width===360))await page.screenshot({path:path.join(out,phase+'-'+width+'.png')});
    records.push({width,height,dark,...row});await page.close();
  }
  await fs.writeFile(path.join(out,phase+'.json'),JSON.stringify(records,null,2));
  if(phase==='after')for(const r of records){
    assert.equal(r.zero.ys[0].length,1);assert.match(r.zero.text!,/0%/);
    assert.equal(r.one.ys[0].length,1);assert.match(r.one.text!,/100%/);assert(r.one.ys[0][0]<r.zero.ys[0][0]);
    assert.match(r.percent.text!,/1%/);assert.equal(r.percent.ys[0].length,2);assert.match(r.quarter.text!,/25%/);
    assert.equal(r.start.match(/L/g)?.length??0,0);assert(r.stable);assert.equal(r.samples.length,4);assert.equal(r.empty.traces,0);
    const measured=r.physical;
    const close=(name:string,index:number,value:number)=>assert(Math.abs(Number(measured[name][index])-value)<.001,name+'@'+index);
    for(let i=0;i<5;i++)close('zeroAmplitude',i,-1.25);
    close('charge',0,0);close('charge',1,5*(1-Math.exp(-1)));close('charge',4,5*(1-Math.exp(-4)));
    [1,-2,-5,-2,1].forEach((n,i)=>close('shifted',i,n));
    [0,2,0,2,0].forEach((n,i)=>close('fullWave',i,n));
    [0,2,0,0,0].forEach((n,i)=>close('halfWave',i,n));
    [0,2,0,-2,0].forEach((n,i)=>close('triangle',i,n));
    [2,0,-2,0,2].forEach((n,i)=>close('decay',i,n));
    close('lowFrequency',4,2);close('peaks',0,12);close('onePercent',0,.01);
    assert(Object.entries(measured).filter(([k])=>k.startsWith('invalid')).every(([,v])=>v==='rejected'));
    const [a,b,dc,inv]=r.samples;assert(Math.abs((a[0][1]-a[1][1])/(b[0][1]-b[1][1])-2)<.01);
    assert(Math.abs(a[1][1]-inv[3][1])<.2);assert(Math.abs(a[3][1]-inv[1][1])<.2);
    assert(dc.every(p=>p[1]===dc[0][1]));assert.match(r.labels!,/Đối pha/);
  }
}finally{await browser.close();}
