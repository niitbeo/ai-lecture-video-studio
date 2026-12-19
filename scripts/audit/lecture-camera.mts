/**
 * Inspect exported HTML in an isolated offline browser. Usage:
 * node --import tsx scripts/audit/lecture-camera.mts exports/example/*.html
 * Writes one JSON record per file to stdout. Never rewrites a lesson.
 */
import { chromium, type Browser } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { VENDOR_REGISTRY } from '../../src/core/vendor-registry';

async function inspect(browser:Browser,file:string,portrait:boolean){
  const page=await browser.newPage({offline:true,viewport:portrait?{width:540,height:1130}:{width:1152,height:820}});
  const errors:string[]=[];
  page.on('pageerror',error=>errors.push(error.message.slice(0,180)));
  try{
    // Count method calls separately from script presence. Only this diagnostic
    // browser is instrumented. Playback and screenshot tests use plain HTML.
    // tsx decorates named functions with __name, including closures sent
    // across the Playwright evaluation boundary.
    await page.addInitScript({content:"globalThis.__name ??= (fn) => fn;"});
    // The sandboxed srcdoc may already have run its vendor scripts when
    // addInitScript fires. Install a probe at the vendor/lesson boundary
    // in the diagnostic page only. Do not modify the saved HTML or packages.
    await page.addInitScript((names)=>{
      if(window.top!==window)return;
      const descriptor=Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype,'srcdoc')!;
      const hook=function(keys:string[]){
        const calls:Record<string,number>={};
        Object.defineProperty(window,'__observedCalls',{value:calls});
        for(const name of keys){
          const api=(window as unknown as Record<string,object>)[name];
          if(!api || typeof api!=='object')continue;
          for(const [key,method] of Object.entries(Object.getOwnPropertyDescriptors(api))){
            if(!method.writable || typeof method.value!=='function')continue;
            Object.defineProperty(api,key,{...method,value:new Proxy(method.value,{apply(fn,self,args){
              const result=Reflect.apply(fn,self,args);
              const prop=args[0] instanceof Node && args[0].getRootNode() instanceof ShadowRoot;
              const label=(prop?'environment/':'')+name+'.'+key;
              calls[label]=(calls[label]||0)+1;
              return result;
            }})});
          }
        }
      };
      Object.defineProperty(HTMLIFrameElement.prototype,'srcdoc',{...descriptor,set(html:string){
        const at=html.indexOf('<script id="alv-vendor-contract-guard">');
        if(at>=0){
          const code='<script>(function(){const __name=(f)=>f;('+hook.toString()+')('+JSON.stringify(names)+')})();</script>';
          html=html.slice(0,at)+code+html.slice(at);
        }
        descriptor.set!.call(this,html);
      }});
    },VENDOR_REGISTRY.map(s=>s.globalName));
    await page.goto(pathToFileURL(file).href);
    const frames=page.locator('#stage-logical iframe');
    await frames.first().waitFor({state:'attached',timeout:15000});
    if(portrait)await page.locator('#btn-ratio-916').click();
    await page.waitForTimeout(600);
    const play=page.locator('#btn-play');
    await play.click();
    await page.waitForTimeout(225);
    await play.click();
    const slider=page.locator('#local-phase');
    const count=await frames.count(),scenes=[];
    for(let i=0;i<count;i++){
      if(i)await page.locator('#btn-next').click();
      await slider.press('Home',{timeout:5000});
      await page.waitForTimeout(410);
      const layer=frames.nth(count-1-i);
      const title=await layer.getAttribute('title');
      if(await layer.evaluate(el=>el.style.zIndex)!=='3' ||
          !(await page.locator('#scene-indicator').innerText()).startsWith('Cảnh '+(i+1)+'/'))throw Error('Inactive layer '+i);
      const frame=await (await layer.elementHandle())?.contentFrame();
      if(!frame)throw Error('Missing scene '+i);
      const observed=await frame.evaluate(()=>{
        const api=window as unknown as {__seek:(p:number)=>void;__observedCalls:Record<string,number>};
        const heading=document.querySelector<HTMLElement>('.h5-title,.h5-hdr h1,.h5-header h1');
        const set=document.querySelector<HTMLElement>('[data-lecture-set]');
        const env=set?.shadowRoot?.querySelector('path');
        const sample=(p:number)=>{
          api.__seek(p);
          const el=Array.from(document.querySelectorAll<HTMLElement>('[data-directed-art]')).find(node=>node.getBoundingClientRect().width>3);
          const r=el?.getBoundingClientRect();
          let visible=Boolean(r && r.width>3 && r.height>3 && r.bottom>0 && r.right>0 && r.left<innerWidth && r.top<innerHeight);
          for(let n:HTMLElement|null|undefined=el;n;n=n.parentElement){
            const css=getComputedStyle(n);
            if(css.visibility==='hidden'||Number(css.opacity)<.1)visible=false;
          }
          return {heading:heading && getComputedStyle(heading).translate,pan:document.body.style.getPropertyValue('--alv-drift'),
            scale:el?getComputedStyle(el).scale:'none',visible,focus:document.body.style.getPropertyValue('--alv-focus'),
            speaking:document.querySelectorAll('[data-speaking]').length};
        };
        if(!api.__observedCalls)throw Error('Diagnostic hook missing');
        const first=sample(0), xs=Array.from({length:21},(_,i)=>sample(i/20)),again=sample(0);
        const art=Array.from(document.querySelectorAll<HTMLElement>('[data-directed-art]')).find(node=>node.getBoundingClientRect().width>3);
        const scales=new Set(xs.filter(x=>x.visible&&x.scale!=='none').map(x=>x.scale));
        return {shot:document.body.dataset.lectureShot,titleMotion:xs.some(x=>x.heading!==first.heading),
          cameraPan:xs.some(x=>x.pan!==first.pan),subjectZoom:scales.size>1,scales:[...scales],
          target:art?.tagName,kind:art?.dataset.directedArt,environment:!!env && env.getTotalLength()>0,prop:set?.dataset.prop,
          cues:document.querySelectorAll('[data-cue]').length,emphasis:xs.filter(x=>x.speaking).length,
          focus:xs.some(x=>x.speaking&&x.focus!==first.focus),rewind:first.heading===again.heading&&first.pan===again.pan&&first.scale===again.scale,
          calls:api.__observedCalls};
      });
      await slider.press('End');
      await page.locator('#reset-phase').click();
      scenes.push({title,...observed,reset:await slider.inputValue()==='0'});
    }
    return {scenes,errors};
  }finally{await page.close()}
}

const browser=await chromium.launch({channel:'chrome'});
try {
  for(const file of process.argv.slice(2)){
    const hash=createHash('sha256').update(await readFile(file)).digest('hex');
    const [wide,vertical]=await Promise.all([inspect(browser,file,false),inspect(browser,file,true)]);
    if(hash!==createHash('sha256').update(await readFile(file)).digest('hex'))throw Error('Export changed during test');
    console.log(JSON.stringify({file,hash,wide,vertical}));
  }
}finally{await browser.close()}
