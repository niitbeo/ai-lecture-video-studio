import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const phase=process.argv[2];
assert(['before','after'].includes(phase));
const folder=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/relation-flows');
const nodes=[{id:0,label:'Bản nháp'},{id:'b',label:'Soát nguồn'},{id:'c',label:'Bản in'}];
const edges=[{from:'b',to:0,label:'Yêu cầu sửa'},{from:'b',to:'c',label:'Duyệt in'}];
const cases=[
  {name:'branch',nodes,edges,want:[['Soát nguồn','Bản nháp'],['Soát nguồn','Bản in']]},
  {name:'single',nodes:nodes.slice(0,1),edges:[],want:[]},
  {name:'independent',nodes,edges:[],want:[]},
  {name:'implicit',nodes,want:[['Bản nháp','Soát nguồn'],['Soát nguồn','Bản in']]},
  {name:'long',nodes:[{id:'a',label:'Dữ liệu đang được đối chiếu và chưa được duyệt để công bố'},nodes[1]],edges:[{from:'a',to:'b',label:'Chuyển tiếp khi và chỉ khi đã có chữ ký'}],want:[['Dữ liệu đang được đối chiếu và chưa được duyệt để công bố','Soát nguồn']]},
  {name:'unknown',nodes,edges:[{from:'b',to:'z'}]}, {name:'duplicate',nodes:[nodes[1],nodes[1]],edges:[]},
  {name:'missing',nodes:[],edges:[]}, {name:'invalid-edges',nodes,edges:'b-c'},
] as const;
const four=[...nodes,{id:'d',label:'Thư viện'}];
const dense=[[1,0],[0,2],[2,3],[3,0],[1,2],[3,1]];
const extended=[
 ...cases,
 {name:'six-arrows',nodes:four,edges:dense.map(([a,b])=>({from:four[a].id,to:four[b].id,label:''})),want:dense.map(([a,b])=>[four[a].label,four[b].label])},
 {name:'isolated-object',nodes:four,edges,want:[['Soát nguồn','Bản nháp'],['Soát nguồn','Bản in']]},
 {name:'self-edge',nodes,edges:[{from:0,to:0}]},
 {name:'scope-unknown',nodes,edges,boundary:{nodeIds:[0,'q']}},
];
const browser=await chromium.launch({channel:'chrome'});
const records=[];
try{
 for(const method of ['entityFlow','flowGraph'])for(const [width,height] of [[960,540],[360,640]])for(const dark of [false,true]){
  const page=await browser.newPage({viewport:{width,height}});
  await page.setContent('<style>*{box-sizing:border-box}body{margin:0}#root{width:100vw;height:100vh;display:grid;align-content:center}</style><main id="root"></main>');
  await page.evaluate('globalThis.__name = fn => fn');
  if(phase==='after')for(const asset of ['tech-icons','domain-icons'])await page.addScriptTag({path:path.resolve('public/vendor/'+asset+'.js')});
  await page.addScriptTag({path:path.resolve('public/vendor/metaphor-viz.js')});
  for(const sample of phase==='before'?cases:extended){
   const r=await page.evaluate(({method,sample,dark,phaseName})=>{
    const root=document.querySelector<HTMLElement>('#root')!;
    root.innerHTML='';document.body.style.background=dark?'#101825':'#fff';
    (window as any).__H5_CONTRACT_ERRORS__=[];
    const input={...sample,dark},copy=JSON.stringify(input);
    let thrown='',replay=false;
    const tipErrors:number[]=[];
    try{
     const ctrl=(window as any).MetaphorViz[method](root,input);
     if (phaseName==='after') {
      for(let step=0;step<18;step++){
       ctrl.setProgress(step/20);
       for(const path of root.querySelectorAll<SVGPathElement>('path[marker-end]')){
        const tip=path.nextElementSibling;
        if(!(tip instanceof SVGPolygonElement) || getComputedStyle(tip).display==='none')continue;
        const len=path.getTotalLength(),s=len-parseFloat(getComputedStyle(path).strokeDashoffset);
        const pt=path.getPointAtLength(Math.max(0,s)).matrixTransform(path.getScreenCTM()!);
        const actual=new DOMPoint(0,0).matrixTransform(tip.getScreenCTM()!);
        tipErrors.push(Math.hypot(actual.x-pt.x,actual.y-pt.y));
       }
      }
     }
     ctrl.setProgress(.45);const mid=root.innerHTML;ctrl.setProgress(1);ctrl.setProgress(.45);
     replay=mid===root.innerHTML;ctrl.setProgress(1);
    }catch(e){thrown=String(e);}
    const nodeBoxes=Array.from(root.querySelectorAll<SVGRectElement>(method==='flowGraph'?'.mv-node-body > rect:first-child':'g > rect:first-child')).filter(r=>r.nextElementSibling?.tagName===(method==='flowGraph'?'rect':'circle'));
    const names=nodeBoxes.map(r=>({label:Array.from(r.parentElement!.querySelectorAll('text')).map(t=>t.textContent).join(' ').trim(),box:r.getBoundingClientRect()}));
    const paths=Array.from(root.querySelectorAll<SVGPathElement>('path[marker-end]'));
    const relation=paths.map(p=>[0,p.getTotalLength()].map(l=>{
      const pt=p.getPointAtLength(l).matrixTransform(p.getScreenCTM()!);
      const d=(r:DOMRect)=>Math.hypot(Math.max(r.left-pt.x,pt.x-r.right,0),Math.max(r.top-pt.y,pt.y-r.bottom,0));
      return names.slice().sort((a,b)=>d(a.box)-d(b.box))[0]?.label;
    }));
    const labels=Array.from(root.querySelectorAll('svg text')).map(t=>t.textContent).join(' ');
    return {thrown,tipCount:tipErrors.length,maxTipError:Math.max(0,...tipErrors),errors:(window as any).__H5_CONTRACT_ERRORS__,relation,labels,replay,unchanged:copy===JSON.stringify(input)};
   },{method,sample,dark,phaseName:phase});
   records.push({method,width,height,dark,sample:sample.name,...r});
   if(['branch','long'].includes(sample.name) && !dark)await page.screenshot({path:path.join(folder,[phase,method,width,sample.name].join('-')+'.png')});
  }
  await page.close();
 }
}finally{await browser.close();}
await fs.writeFile(path.join(folder,phase+'.json'),JSON.stringify(records,null,2)+'\n');
if(phase==='after'){
 for(const r of records){
  const sample=extended.find(s=>s.name===r.sample)!;
  const id=[r.method,r.width,r.sample].join('/');
  assert(r.unchanged,id);
  if(!('want' in sample)){assert(r.errors.length>0,id);assert(!r.relation.length,id);continue;}
  assert(!r.thrown && !r.errors.length && r.replay,id);
  assert.deepEqual(r.relation,sample.want,id);
  if(sample.want.length)assert(r.tipCount>0 && r.maxTipError<1.3,id+' floating tip '+r.maxTipError);
  for(const n of sample.nodes)assert(r.labels.includes(n.label),id);
  if('edges' in sample)for(const e of sample.edges)assert(r.labels.includes(e.label),id);
 }
}
