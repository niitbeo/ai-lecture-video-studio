import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {chromium} from 'playwright-core';

const phase=process.argv[2] ?? 'after';
const out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/bode');
const scenarios=[
  {name:'chuẩn',wn:10,zeta:0.5,k:1},
  {name:'đảo dấu',wn:0.2,zeta:0.02,k:-3},
  {name:'hệ số bằng không',wn:2,zeta:1,k:0},
  {name:'hệ số rất nhỏ',wn:20,zeta:1,k:1e-9},
  {name:'cộng hưởng không giảm chấn',wn:3,zeta:0,k:2},
];
const oracle=JSON.parse(execFileSync('python3',['-c',`
import cmath,math,json,sys
rows=[]
for s in json.load(sys.stdin):
 w0,z,k=s['wn'],s['zeta'],s['k']
 curve=[]
 for i in range(121):
  w=w0*10**((i-60)/60)
  den=(1j*w)**2+2*z*w0*1j*w+w0**2
  if k==0: db,ph='−∞',None
  elif den==0: db,ph='+∞',None
  else:
   h=(k*w0**2)/den
   db=20*math.log10(abs(h));ph=math.degrees(cmath.phase(h))
   if z==0 and k>0 and ph==180: ph=-180
   if z==0 and k<0 and ph==-180: ph=180
  curve.append([w,db,ph])
 rows.append(curve)
print(json.dumps(rows))
`],{input:JSON.stringify(scenarios),encoding:'utf8'}));
const browser=await chromium.launch({channel:'chrome'});
const results=[];
try {
 for(const [w,h] of [[960,540],[360,640]])for(const dark of [false,true]){
  const page=await browser.newPage({viewport:{width:w,height:h},offline:true});
  await page.setContent('<main id="sim" style="height:90vh"></main>');
  await page.addScriptTag({path:'public/vendor/physics-viz.js'});
  for(const [index,scenario] of scenarios.entries()){
   const sample=await page.evaluate(s=>{
    const host=document.querySelector('main');
    const viz=PhysicsViz.bodePlot(host,s);
    const svg=host.querySelector('svg');const labels=[];
    for(let i=0;i<=120;i++){
     viz.setProgress(i/120);
     labels.push(svg.querySelector('[data-bode-readout]')?.textContent ?? svg.lastElementChild.textContent);
    }
    viz.update(.5); const middle=svg.innerHTML;viz.setProgress(0);viz.setProgress(.5);
    const ticks=Object.fromEntries(['db','phase'].map(ax=>[ax,[...svg.querySelectorAll('[data-bode-tick="'+ax+'"]')].map(t=>[Number(t.textContent.replace('°','')),Number(t.getAttribute('y'))])]));
    const curves=Object.fromEntries(['db','phase'].map(ax=>[ax,[...(svg.querySelector('[data-bode-curve="'+ax+'"]')?.getAttribute('d')??'').matchAll(/([ML])([\d.-]+) ([\d.-]+)/g)].map(m=>[m[1],+m[2],+m[3]])]));
    const xTicks=[...svg.querySelectorAll('[data-bode-frequency]')].map(t=>Number(t.getAttribute('x')));
    return {labels,ticks,curves,xTicks,rewind:svg.innerHTML===middle,paths:[...svg.querySelectorAll('path')].map(p=>p.getAttribute('d')),text:svg.textContent};
   },{...scenario,isDark:dark});
   if(index===1)await page.screenshot({path:path.join(out,phase+'-'+w+'-'+(dark?'dark':'light')+'.png')});
   const errors=[];
   for(const [i,label] of sample.labels.entries()){
    const [freq,mag,ph]=oracle[index][i];
    const m=/ω\s*=\s*([^\s·]+)(?: rad\/s)?\s*·\s*([^\s·]+)\s*dB\s*·\s*(.*)/.exec(label);
    const close=(a,b,tol)=>Math.abs(Number(a)-b)<=tol;
    if(!m||!close(m[1],freq,Math.max(1e-14,Math.abs(freq)*0.00051))||
     (typeof mag==='string'? m[2]!==mag:!close(m[2],mag,.055))||
     (ph===null?!m[3].includes('không xác định'):!close(m[3].replace('°',''),ph,.055)))errors.push(i);
   }
   const geometry=[];
   for(const [col,ax] of [[1,'db'],[2,'phase']]){
     const ticks=sample.ticks[ax],curve=sample.curves[ax];
     if(!ticks.length){geometry.push(ax+' ticks');continue;}
     const [v0,y0]=ticks[0],[v1,y1]=ticks.at(-1),left=sample.xTicks[0],right=sample.xTicks.at(-1);
     let count=0,move=true;
     for(const [i,point] of oracle[index].entries()){
       if(!Number.isFinite(point[col])){move=true;continue;}
       const [cmd,x,y]=curve[count++]??[];
       if(cmd!==(move?'M':'L') || Math.abs(x-(left+(right-left)*i/120))>.01 || Math.abs(y-(y0+(point[col]-v0)*(y1-y0)/(v1-v0)))>.01)geometry.push([ax,i]);
       move=false;
     }
     if(count!==curve.length)geometry.push(ax+' length');
   }
   results.push({w,h,dark,geometry,case:scenario.name,failures:errors.length,first:errors.slice(0,4),readouts:[sample.labels[0],sample.labels[60],sample.labels[120]],rewind:sample.rewind});
  }
  if(phase==='after'){
   const checks=await page.evaluate(()=>{
     const h=document.querySelector('main');
     const model=PhysicsViz.bodePlot(h,{k:1,wn:1,zeta:1,title:'Mô hình '.repeat(18)+'cuối tiêu đề'});
     const before=h.innerHTML;
     const invalid=[{wn:0},{wn:-1},{wn:''},{k:false},{k:'không rõ'},{zeta:-.1},{zeta:Infinity},{k:NaN}];
     const rejected=invalid.map(opts=>{try{PhysicsViz.bodePlot(h,opts);return false;}catch{return h.innerHTML===before;}});
     const allTitle=h.textContent.includes('cuối tiêu đề');
     model.update(.75);
     PhysicsViz.bodePlot(h,{k:1});
     return {rejected,allTitle,defaultsMarked:h.textContent.includes('Giá trị minh họa: ωn, ζ')};
   });
   assert(checks.rejected.every(Boolean)&&checks.allTitle&&checks.defaultsMarked);
   await fs.writeFile(path.join(out,'inputs-'+w+'-'+(dark?'dark':'light')+'.json'),JSON.stringify(checks,null,2));
  }
  await page.close();
 }
}finally{await browser.close();}
await fs.writeFile(path.join(out,phase+'.json'),JSON.stringify(results,null,2));
if(phase==='after')for(const row of results)assert(row.failures===0 && !row.geometry.length && row.rewind,JSON.stringify(row));
