import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';
import {solveCpmSchedule} from '../../src/core/domain-validators';
const phase=process.argv[2]; assert(['before','after'].includes(phase));
const out=path.resolve(import.meta.dirname,'../../docs/full-audit-2026-12-11/subject-plugins-2026-12-12/cpm');
const tasks=[
  {id:'A',name:'Phân tích',dur:1,deps:[]},{id:'B',name:'Chuẩn bị dữ liệu',dur:2,deps:['A']},
  {id:'C',name:'Viết giao diện',dur:2,deps:['A']},{id:'D',name:'Ghi biên bản',dur:0.5,deps:['A']},
  {id:'M',name:'Bàn giao',dur:0,deps:['B','C','D']},
];
const jobs=[
  {id:'tie',tasks},{id:'reverse',tasks:tasks.toReversed()},{id:'milestone',tasks:[{id:'M',dur:0}]},
  {id:'fraction',tasks:[{id:'A',dur:0.1},{id:'B',dur:0.2,deps:['A']},{id:'C',dur:0.3}]},
  {id:'empty',tasks:[]},{id:'many',tasks:Array.from({length:14},(_,i)=>({id:'K'+i,dur:1}))},
];
const script=await(await fetch('http://localhost:3100/vendor/project-viz.js')).text();
const browser=await chromium.launch({channel:'chrome'}); const rows=[];
try{
 for(const [width,height] of [[960,540],[360,640]]) for(const dark of [false,true]){
  const page=await browser.newPage({viewport:{width,height}});
  await page.setContent('<style>*{box-sizing:border-box}body{margin:0}#stage{width:100vw;height:100vh}</style><div id="stage"></div>');
  await page.addScriptTag({content:script});
  for(const job of jobs){
   const obs=await page.evaluate(({tasks,dark})=>{
    const host=document.querySelector('#stage')!;
    const v=(window as any).ProjectViz.cpmGantt(host,{tasks,unit:'ngày',isDark:dark});
    const states=[.999,0,.5,.999].map(p=>{v.setProgress(p);return host.innerHTML});
    return {total:v.solved.totalDuration,path:v.solved.criticalPath,examples:v.solved.exampleCriticalPaths,critical:v.solved.tasks.filter(t=>t.critical).map(t=>t.id),
      title:host.textContent,stable:states[0]===states[3],
      durations:v.solved.tasks.map(t=>({id:t.id,es:t.es,ef:t.ef,ls:t.ls,lf:t.lf,float:t.float})),
      bars:Array.from(host.querySelectorAll('rect[height="20"]')).map(r=>Number(r.getAttribute('width'))),
      milestones:host.querySelectorAll('[data-cpm-milestone]').length};
   },{tasks:job.tasks,dark});
   rows.push({case:job.id,width,height,dark,expectedInput:job.tasks,observed:obs,validator:solveCpmSchedule(job.tasks)});
   if(job.id==='tie' && dark===(width===360))await page.screenshot({path:path.join(out,phase+'-'+width+'.png')});
  }await page.close();
 }
 await fs.writeFile(path.join(out,phase+'.json'),JSON.stringify(rows,null,2));
 if(phase==='after')for(const row of rows){
   const o=row.observed;assert(o.stable);
   if(row.case==='tie'||row.case==='reverse'){
    assert.deepEqual(o.examples,[['A','B','M'],['A','C','M']]);assert.equal(o.total,3);
    assert.equal(o.durations.find(t=>t.id==='D').float,1.5);assert.equal(o.milestones,1);
    assert.deepEqual(row.validator.criticalPath,['A','B','M']);assert.equal(row.validator.totalDuration,3);
   }
   if(row.case==='empty')assert.deepEqual(o.path,[]);
   if(row.case==='milestone'){assert.equal(o.total,0);assert.equal(o.milestones,1);assert.equal(row.validator.totalDuration,0);}
   if(row.case==='fraction')assert.deepEqual(o.critical.sort(),['A','B','C']);
   if(row.case==='many')assert(o.bars.length===14 && o.bars.every(x=>x>0));
 }
}finally{await browser.close();}
