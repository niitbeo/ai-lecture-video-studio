import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';
import {compileSceneDslToH5} from '../../src/core/scene-dsl-compiler';

const directory=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/routes');
const stops=Array.from({length:8},(_,index)=>({
  id:'stop'+index,label:'Trạm '+(index+1),lat:5+15*(index%3),lon:-150+index*40,
}));
const html=compileSceneDslToH5({template:'geo-route',region:'world',title:'Tám trạm quan sát',stops});
const vendors=await Promise.all(['gsap.min.js','geo-viz.js'].map(name=>fs.readFile('public/vendor/'+name,'utf8')));
const browser=await chromium.launch({channel:'chrome'});
try {
  const evidence=[];
  for(const viewport of [{width:960,height:540},{width:360,height:640}]){
    const page=await browser.newPage({viewport});
    const errors:string[]=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.setContent(html.replace('<head>',()=>'<head>'+vendors.map(js=>'<script>'+js+'</script>').join('')));
    const frames=[];
    for(const progress of [0,1,.35,0,1]){
      const frame=await page.evaluate(value=>{
        (window as unknown as {__seek:(p:number)=>void}).__seek(value);
        const cards=[...document.querySelectorAll<HTMLElement>('.dsl-side-pane .h5-card')];
        const pins=[...document.querySelectorAll('[data-geo-stop] text')];
        return {visible:cards.filter(card=>card.checkVisibility()).map(card=>card.querySelector('.h5-card-title')?.textContent?.trim()),pins:pins.map(pin=>pin.textContent)};
      },progress);
      const labels=stops.map((stop,i)=>(i+1)+'. '+stop.label);
      assert.deepEqual(frame.pins,labels);
      assert.deepEqual(frame.visible,progress===1?labels.slice(6):labels.slice(0,6));
      frames.push({progress,...frame});
    }
    assert.deepEqual(errors,[]);
    evidence.push({viewport,frames});
    await page.close();
  }
  await fs.writeFile(path.join(directory,'dsl-eight.json'),JSON.stringify(evidence,null,2)+'\n');
}finally{await browser.close();}
