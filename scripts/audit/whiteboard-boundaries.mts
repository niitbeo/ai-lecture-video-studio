import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { whiteboardMatches } from '../../src/server/whiteboard-proof';
import type { WhiteboardReference } from '../../src/core/whiteboard-source';

const browser=await chromium.launch({channel:'chrome'});
const results=[];
try {
  for(const [width,height] of [[960,540],[360,640]]){
    const page=await browser.newPage({viewport:{width,height}});
    await page.setContent('<style>body{margin:0}#board{width:100vw;height:100vh}</style><div id="board"></div>');
    await page.addScriptTag({path:path.resolve('public/vendor/whiteboard-viz.js')});
    await page.evaluate('globalThis.__name = fn => fn');
    for(const method of ['board','sketchFlow','conceptPin']){
      const map=method==='conceptPin';
      for(let size=1;size<=(map?4:6);size++){
        const steps=Array.from({length:size},(_,i)=>String(i));
        for(const cyclic of map?[false]:[false,true]){
          const labels=map?['Nhóm',...steps]:steps;
          const edges:WhiteboardReference['edges']=map?steps.map(s=>['Nhóm',s]):steps.slice(1).map((s,i)=>[steps[i],s]);
          if(cyclic)edges.push([steps.at(-1)!,steps[0]]);
          const options=map?{centerLabel:'Nhóm',branches:steps}:{steps:steps.map(Number),cyclic};
          await page.evaluate(({method,options})=>{
            (window as any).WhiteboardViz[method]('#board',options).setProgress(1);
          },{method,options});
          const matches=await page.evaluate(whiteboardMatches,{kind:map?'concept':'flow',labels,edges});
          results.push({width,height,method,size,cyclic,matches});
        }
      }
    }
    await page.close();
  }
}finally{await browser.close();}
await fs.writeFile('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/whiteboard/boundaries.json',JSON.stringify(results,null,2)+'\n');
assert.deepEqual(results.filter(r=>!r.matches),[]);
