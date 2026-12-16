import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';
const dir=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/graph');
const code=await(await fetch('http://localhost:3100/vendor/algo-viz.js')).text();
assert.equal(code,await fs.readFile('public/vendor/algo-viz.js','utf8'));
const browser=await chromium.launch({channel:'chrome'});
const rows=[];
try{
 for(const dark of [true,false])for(const [width,height] of [[360,640],[960,540]]){
  const page=await browser.newPage({viewport:{width,height}});
  await page.setContent('<style>body{margin:0;background:'+(dark?'#0f172a':'#fff')+'}main{height:100vh;width:100vw}</style><main></main>');
  await page.addScriptTag({content:code});
  const row=await page.evaluate(dark=>{
    const host=document.querySelector('main'),long='Trạm điều phối hàng hóa tại khu vực miền Trung';
    const specs={dark,nodes:[{id:'A',label:long},'B','C','X'],edges:[['A','A',0],['A','B',7],['B','A',4],['A','B',1],['B','C',0]],start:'A',algorithm:'dijkstra',directed:true};
    const get=opts=>{
      const v=AlgoViz.treeGraph(host,{dark,...opts});v.setProgress(1);
      return {order:host.querySelector('[data-visit-order]').textContent,dist:host.querySelector('[data-distances]')?.textContent,selected:[...host.querySelectorAll('[data-tree-edge]')].map((el,i)=>el.getAttribute('data-tree-edge')==='true'?i:null).filter(i=>i!==null),visibleLegend:[...host.querySelectorAll('div')].some(el=>!el.children.length&&el.textContent.includes(long)&&el.checkVisibility()),bounds:host.scrollHeight<=innerHeight+1 && host.scrollWidth<=innerWidth+1};
    };
    const old=get({title:'Duyệt DFS',nodes:['A','B'],edges:[['A','B']]});
    const manual=get({nodes:['a','b'],edges:[],visitOrder:['b','a']});
    const hierarchy=get({nodes:[{id:'R',left:'L',right:'H'},'H','L'],algorithm:'dfs',start:'R'});
    const singleton=get({nodes:['constructor'],edges:[],algorithm:'dijkstra',start:'constructor'});
    const cyclic=get(specs);
    const curves=[...host.querySelectorAll('path[data-tree-edge]')].map(p=>p.getAttribute('d'));
    return {old,manual,hierarchy,singleton,cyclic,curves};
  },dark);
  assert.equal(row.old.order,'Chưa xác định đỉnh xuất phát');assert.equal(row.manual.order,'Thứ tự minh họa: b → a');assert.equal(row.singleton.dist,'Khoảng cách từ constructor: constructor = 0');
  assert.equal(row.hierarchy.order,'Thứ tự duyệt: R → L → H');assert.deepEqual(row.cyclic.selected,[3,4]);assert(row.cyclic.dist.endsWith('A = 0 · B = 1 · C = 1 · X = ∞'));
  assert(row.cyclic.visibleLegend && row.cyclic.bounds);assert(row.curves.length>=3 && new Set(row.curves).size===row.curves.length);
  await page.screenshot({path:path.join(dir,'edges-'+width+'-'+(dark?'dark':'light')+'.png')});
  rows.push({width,height,dark,...row});await page.close();
 }
 await fs.writeFile(path.join(dir,'boundaries.json'),JSON.stringify(rows,null,2));
}finally{await browser.close();}
