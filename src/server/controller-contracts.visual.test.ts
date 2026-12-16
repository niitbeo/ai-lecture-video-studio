import fs from 'node:fs/promises';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {chromium,type Browser} from 'playwright-core';
let browser:Browser;
const enabled=process.env.H5_VISUAL_REGRESSION==='1';
beforeAll(async()=>{if(enabled)browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});});
afterAll(async()=>{await browser?.close();});
it.skipIf(!enabled)('initializes paused timeline adapters at progress zero and reproduces reverse seeks',async()=>{
 const page=await browser.newPage();
 await page.setContent('<div id="host" style="width:700px;height:400px"></div>');
 for(const file of ['gsap.min.js','metaphor-viz.js','sim-viz.js','whiteboard-viz.js'])await page.addScriptTag({content:await fs.readFile('public/vendor/'+file,'utf8')});
 const result=await page.evaluate(()=>{
  const w=window as any,host=document.querySelector('#host')!,rows=[];
  for(const [plugin,method]of [['MetaphorViz','splitArena'],['SimViz','isoStack'],['WhiteboardViz','sketchFlow']]){
   const c=w[plugin][method](host,{});c.setProgress(0);const expected=host.innerHTML;c.setProgress(1);
   const timeline=w.gsap.timeline({paused:true});c.animate(timeline);timeline.progress(0);
   const firstFrame=host.innerHTML===expected;timeline.progress(1);timeline.progress(0);
   rows.push({plugin,firstFrame,reversed:host.innerHTML===expected});timeline.kill();
  }return rows;
 });
 expect(result).toEqual(['MetaphorViz','SimViz','WhiteboardViz'].map(plugin=>({plugin,firstFrame:true,reversed:true})));await page.close();
},30000);
it.skipIf(!enabled)('keeps Canvas frames pixel-identical during repeated readback and reverse seeking',async()=>{
 const page=await browser.newPage({viewport:{width:540,height:960}});await page.setContent('<div id="host" style="width:540px;height:960px"></div>');
 for(const file of ['gsap.min.js','sim-viz.js'])await page.addScriptTag({content:await fs.readFile('public/vendor/'+file,'utf8')});
 const result=await page.evaluate(()=>{
  const host=document.querySelector('#host')!,rows=[];
  for(const method of ['flowField','agentSim']){
   const options=method==='agentSim' ? {groups:[{label:'A',startPct:100,endPct:15},{label:'B',startPct:0,endPct:85}]} : {};
   const c=(window as any).SimViz[method](host,options),frames=new Map<number,string>();let equal=true;
   for(let run=0;run<5;run++)for(const p of [0,.5,1,.25,.5]){c.animate(p);const png=host.querySelector('canvas')!.toDataURL();if(frames.has(p)&&frames.get(p)!==png)equal=false;frames.set(p,png);}
   rows.push({method,equal});
  }return rows;
 });
 expect(result).toEqual([{method:'flowField',equal:true},{method:'agentSim',equal:true}]);await page.close();
},30000);
it.skipIf(!enabled)('updates hydraulic node labels and pressure without losing a zero value',async()=>{
 const page=await browser.newPage();await page.setContent('<div id="host" style="width:700px;height:400px"></div>');
 await page.addScriptTag({content:await fs.readFile('public/vendor/civil-viz.js','utf8')});
 const result=await page.evaluate(()=>{
  const host=document.querySelector('#host')!,c=(window as any).CivilViz.hydraulicNet(host,{});
  c.updateNode('N1',{headM:30,elevM:10,label:'Đổi nhãn <an toàn>'});
  const group=[...host.querySelectorAll('svg g')].find(e=>[...e.querySelectorAll('text')].some(t=>t.textContent==='Đổi nhãn <an toàn>'));
  const first=group?.querySelector('text')?.textContent;c.updateNode('N1',{pressure:0});
  return {labelFound:!!group,first,zero:group?.querySelector('text')?.textContent,injected:host.querySelector('an')!==null};
 });
 expect(result).toEqual({labelFound:true,first:'20m',zero:'0m',injected:false});await page.close();
},30000);
it.skipIf(!enabled)('preserves zero signal amplitude through all three oscilloscope update APIs',async()=>{
 const page=await browser.newPage();await page.setContent('<div id="host" style="width:700px;height:400px"></div>');
 await page.addScriptTag({content:await fs.readFile('public/vendor/physics-viz.js','utf8')});
 const result=await page.evaluate(()=>{
  const host=document.querySelector('#host')!,rows=[];
  for(const method of ['updateChannel','setChannel','setChannels'])for(const type of ['sin','damped']){
   const c=(window as any).PhysicsViz.oscilloscope(host,{channels:[{type,amp:.5,freq:1}]});c.setProgress(1);
   if(method==='setChannels')c[method]([{type,amp:0,freq:1}]);else c[method](0,{amp:0});
   const paths=[...host.querySelectorAll('path[stroke-width="2.6"],path[stroke-width="1.4"]')];
   rows.push({method,type,paths:paths.length,horizontal:paths.every(p=>{const n=(p.getAttribute('d')??'').match(/-?\d+(?:\.\d+)?/g)?.map(Number)??[];return n.length>4&&new Set(n.filter((_,i)=>i%2===1)).size===1;})});
  }return rows;
 });
 expect(result).toHaveLength(6);for(const row of result){expect(row.paths).toBeGreaterThan(0);expect(row.horizontal,JSON.stringify(row)).toBe(true);}await page.close();
},30000);
