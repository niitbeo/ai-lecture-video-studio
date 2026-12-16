import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';
const phase=process.argv[2], dir=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/graph');
assert(['before','after'].includes(phase));
const code=await(await fetch('http://localhost:3100/vendor/algo-viz.js')).text();
assert.equal(code,await fs.readFile('public/vendor/algo-viz.js','utf8'));
const browser=await chromium.launch({channel:'chrome'});
try{
 const records=[];
 for(const [width,height] of [[390,690],[960,540]]){
  const page=await browser.newPage({viewport:{width,height}});
  await page.setContent('<style>body{font:16px system-ui;margin:0;background:#fafafa;color:#182534}h1,p{margin:20px}#sim{width:100%;height:70vh}</style><h1>Đường đi ngắn nhất từ A</h1><main id="sim"></main><p>Trọng số biểu thị chi phí qua mỗi cạnh.</p>');
  await page.addScriptTag({content:code});
  const result=await page.evaluate(()=>{
   const options={nodes:['D','C','B','A','X'],edges:[['A','B',5],['A','C',1],['C','B',1],['B','D',2],['C','D',9]],start:'A',directed:true};
   const draw=(extra)=>{
    const ctl=AlgoViz.treeGraph('#sim',{...options,...extra});
    return [0,.5,1,0,1].map(t=>{ctl.setProgress(t);return {text:document.getElementById('sim').textContent,visit:document.querySelector('[data-visit-order]')?.getAttribute('data-visit-order'),dist:document.querySelector('[data-distances]')?.getAttribute('data-distances'),edges:[...document.querySelectorAll('[data-tree-edge="true"]')].map(e=>[e.dataset.from,e.dataset.to])};});
   };
   const invalid=extra=>{try{draw(extra);return false}catch{return true}};
   const neg=invalid({algorithm:'dijkstra',edges:[['A','B',-1]]});
   const unknown=invalid({algorithm:'bfs',edges:[['A','Y']]});
   const wrongOrder=invalid({algorithm:'bfs',visitOrder:['A','C','B','D']});
   const empty=invalid({nodes:[]});
   const weighted=invalid({algorithm:'dijkstra',edges:[['A','B']]});
   const bfs=draw({algorithm:'bfs'}),dfs=draw({algorithm:'dfs'});
   const reverse=draw({algorithm:'bfs',directed:false,start:'D'});
   const zero=draw({algorithm:'dijkstra',edges:[['A','B',0],['B','C',2]]});
   const dijkstra=draw({algorithm:'dijkstra'});
   return {neg,unknown,wrongOrder,empty,weighted,bfs,dfs,reverse,zero,dijkstra};
  });
  await page.screenshot({path:path.join(dir,phase+'-'+width+'.png')});
  records.push({width,height,result});await page.close();
 }
 await fs.writeFile(path.join(dir,phase+'.json'),JSON.stringify(records,null,2));
 if(phase==='after')for(const {result:r} of records){
  for(const name of ['neg','unknown','wrongOrder','empty','weighted'])assert(r[name],name);
  for(const [key,expected] of Object.entries({bfs:['A','B','C','D'],dfs:['A','B','D','C'],dijkstra:['A','C','B','D'],reverse:['D','B','C','A']})){
   const states=r[key];assert.deepEqual(JSON.parse(states.at(-1).visit),expected);assert.deepEqual(states[0],states[3]);assert.deepEqual(states[2],states[4]);
  }
  assert.deepEqual(JSON.parse(r.dijkstra[2].dist),{A:0,B:2,C:1,D:4,X:null});
  assert.deepEqual(JSON.parse(r.zero[2].dist),{A:0,B:0,C:2,D:null,X:null});
  assert.deepEqual(r.dijkstra[2].edges.sort(),[['A','C'],['B','D'],['C','B']]);
 }
}finally{await browser.close();}
