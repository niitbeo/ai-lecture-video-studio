import {chromium} from 'playwright-core';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/relation-flows');
const browser=await chromium.launch({channel:'chrome'});
try{
 const page=await browser.newPage();
 await page.setContent('<main id="root"></main>');
 for(const name of ['tech-icons','domain-icons','metaphor-viz'])await page.addScriptTag({path:path.resolve('public/vendor/'+name+'.js')});
 const icons=await page.evaluate(()=>{
  const api=window as any,root=document.querySelector('#root')!,records=[];
  for(const library of ['TechIcons','DomainIcons']){
   for(const key of api[library].keys){
    api.MetaphorViz.entityFlow(root,{nodes:[{label:'Thực thể',icon:key}],edges:[]}).setProgress(1);
    const glyph=root.querySelector('[data-icon-key]'),node=root.querySelector('[data-relation-node] > rect')!;
    const r=glyph?.getBoundingClientRect(),b=node.getBoundingClientRect();
    records.push({library,key,actual:glyph?.getAttribute('data-icon-key'),inside:!!r && r.width>0 && r.height>0 && r.left>=b.left && r.right<=b.right && r.top>=b.top && r.bottom<=b.bottom,shapes:glyph?.childElementCount});
   }
  }
  return records;
 });
 await fs.writeFile(path.join(out,'icon-catalogs.json'),JSON.stringify(icons,null,2)+'\n');
 assert(icons.length>0 && icons.every(r=>r.actual===r.key && r.inside && r.shapes));
}finally{await browser.close();}
