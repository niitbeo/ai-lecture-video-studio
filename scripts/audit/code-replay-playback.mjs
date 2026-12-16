import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';
const dir=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/code-replay');
const chapters=JSON.parse(await fs.readFile(path.join(dir,'chapter.json'),'utf8'));
const ref=JSON.parse(await fs.readFile(path.join(dir,'source.json'),'utf8'));
assert.equal(chapters.length,2);
const browser=await chromium.launch({channel:'chrome'});
try{
 const results=await Promise.all(chapters.map(async e=>{
   const errors=[],requests=[];
   const page=await browser.newPage({offline:true,viewport:e.name==='portrait'?{width:360,height:640}:{width:960,height:540}});
   page.on('pageerror',err=>errors.push(err.message));page.on('request',r=>{if(/^https?:/i.test(r.url()))requests.push(r.url())});
   await page.goto('file://'+path.join(dir,'chapter-'+e.name+'.html'));
   const frame=page.frameLocator('iframe.scene-layer:visible');
   let start=0;const scenes=[];
   for(const [i,method] of e.methods.entries()){
     await page.evaluate(ms=>window.__LMS_PLAYER__.seekGlobal(ms,false),start+e.durations[i]*.85);
     let result;
     if(i<2){
       const code=frame.locator('[data-av-code]');await code.waitFor({state:'visible'});
       const steps=i===0?ref.steps:ref.loopSteps;
       result=await code.evaluate((el,steps)=>steps.map((_,index)=>{
         window.__seek((index+.5)/steps.length);
         const current=el.querySelector('[aria-current="step"]');
         return {line:[...el.children].indexOf(current),values:Object.fromEntries([...el.parentElement.querySelectorAll('[data-av-variable]')].filter(n=>n.checkVisibility()).map(n=>[n.dataset.avVariable,n.lastElementChild.textContent]))};
       }),steps);
       const literal=v=>Array.isArray(v)?'['+v.map(literal).join(', ')+']':v===null?'None':v===false?'False':v===true?'True':JSON.stringify(v);
       assert.deepEqual(result,steps.map(s=>({line:s.line,values:Object.fromEntries(Object.entries(s.vars).map(([k,v])=>[k,literal(v)]))})));
     }else if(i===2){
       const log=frame.locator('[data-av-transcript]');await log.waitFor({state:'visible'});
       result=await log.evaluate(el=>{
         window.__seek(1);
         return [...el.children].map(node=>({cmd:node.querySelector('[data-av-command]').textContent,output:[...node.querySelectorAll('[data-av-output]')].filter(n=>n.checkVisibility()).map(n=>n.textContent),exitCode:Number(node.querySelector('[data-av-result]').textContent.slice(5))}));
       });
       assert.deepEqual(result,ref.commands);
     }else{
       result=[];
       const input=frame.locator('[data-python-arg="n"]'),run=frame.locator('[data-python-run]'),output=frame.locator('[data-python-output]');
       await input.waitFor({state:'visible'});
       for(const [n,expected] of [[-3,-2],[3,1],[0,0],[-1,-1]]){
         await input.fill(String(n));await run.press('Enter');
         await output.and(frame.locator('[data-python-run-state="done"]')).waitFor();
         const actual=(await output.innerText()).trim();
         assert.equal(actual,String(expected));result.push({n,actual});
       }
       await frame.locator('[data-python-reset]').press('Enter');assert.equal(await input.inputValue(),'-3');
       assert(!(await output.innerText()).includes('-1'));
     }
     let displayedFontPx;
     if(i<3){
       const scale=await page.locator('iframe.scene-layer:visible').evaluate(el=>el.getBoundingClientRect().width/el.clientWidth);
       const item=frame.locator(i===2?'[data-av-command]':'[data-av-line]').first();
       displayedFontPx=scale*await item.evaluate(el=>{
         let font=parseFloat(getComputedStyle(el).fontSize);
         for(let node=el;node;node=node.parentElement){
           const transform=getComputedStyle(node).transform;
           if(transform!=='none')font*=new DOMMatrix(transform).a;
         }
         return font;
       });
       if(e.name==='portrait')assert(displayedFontPx>=13,'Cỡ chữ trên màn hình: '+displayedFontPx);
     }
     await page.screenshot({path:path.join(dir,'player-'+e.name+'-'+method+'.png')});scenes.push({method,result,displayedFontPx});start+=e.durations[i];
   }
   await page.evaluate(()=>window.__LMS_PLAYER__.seekGlobal(0,false));
   await page.locator('#btn-play').click();
   const since=Date.now(),seen=new Set();let end=0;
   while(Date.now()-since<start+20000){
     const s=await page.evaluate(()=>window.__LMS_PLAYER__.getState());seen.add(s.activeBeatIdx);end=s.globalMs;
     if(!s.playing && end===start)break;await page.waitForTimeout(300);
   }
   assert.equal(end,start);assert.equal(seen.size,4);assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
   await page.close();return {name:e.name,scenes,end,seen:[...seen],errors,requests};
 }));
 await fs.writeFile(path.join(dir,'playback.json'),JSON.stringify(results,null,2));
}finally{await browser.close()}
