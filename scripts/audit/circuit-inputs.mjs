import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';

const out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/visual-instruction-circuit');
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome'});
try {
  for(const [mode,file] of [['before',process.argv[2]],['after','public/vendor/physics-viz.js']]){
    if(!file)continue;
    const src=await fs.readFile(file,'utf8'),measurements=[];
    for(const [width,height] of [[960,540],[360,640]]){
      const page=await browser.newPage({offline:true,viewport:{width,height}});
      await page.setContent('<style>body{margin:0}main{height:100vh}</style><main id="sim"></main>');
      await page.addScriptTag({content:src});
      const result=await page.evaluate(()=>{
        const host=document.querySelector('main');
        const cases={empty:{},tooMany:{components:Array.from({length:7},(_,i)=>({type:'R',label:'R'+(i+1)}))},
          unknown:{components:[{type:'absent-symbol',label:'?'}]},specified:{components:[{type:'V',label:'6 V'},{type:'R',label:'3 Ω'}],currentLabel:'I = 6 / 3 = 2 A'}};
        return Object.fromEntries(Object.entries(cases).map(([k,o])=>{
          try {
            const model=window.PhysicsViz.circuit(host,o);
            const elements=p=>{model.setProgress(p);return host.innerHTML;};
            const start=elements(0),middle=elements(.5),again=elements(0);model.setProgress(1);
            return [k,{text:[...host.querySelectorAll('svg text')].map(t=>t.textContent),moves:start!==middle,rewinds:start===again}];
          }catch(e){return [k,{error:e.message}];}
        }));
      });
      if(mode==='after'){
        for(const key of ['empty','tooMany','unknown'])assert.match(result[key].error,/PhysicsViz.circuit/);
        for(const label of ['6 V','3 Ω','I = 6 / 3 = 2 A'])assert.ok(result.specified.text.includes(label));
        assert.ok(result.specified.moves && result.specified.rewinds);
      }else{
        assert.ok(result.empty.text.includes('E = 12V') && result.empty.text.includes('C = 47μF'));
        assert.ok(!result.tooMany.text.includes('R7'));
      }
      measurements.push({width,height,result});
      if(mode==='after')await page.screenshot({path:path.join(out,'circuit-'+width+'.png')});
      await page.close();
    }
    await fs.writeFile(path.join(out,'inputs-'+mode+'.json'),JSON.stringify({sha256:createHash('sha256').update(src).digest('hex'),measurements},null,2)+'\n');
  }
}finally{await browser.close();}
