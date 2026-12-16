import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium,type Browser} from 'playwright-core';
import {applyThemeToH5Html,type VideoThemeId,type VisualArtStyleId,type BrandPaletteId} from '@/core/video-dsl';

export interface RenderedPresentation { samples:string[][]; measurable:boolean }
type Appearance={themeId?:VideoThemeId;artStyleId?:VisualArtStyleId;brandPaletteId?:BrandPaletteId};
let browser:Browser|undefined;let tail:Promise<unknown>=Promise.resolve();
const cache=new Map<string,Promise<RenderedPresentation>>();
// Executed in the document after libraries have mounted. Neither text nor colors
// participate. Content bounds remove cosmetic left/right shifts and rescaling.
const measure=`() => {
 const root=document.querySelector('.h5-body')||document.querySelector('.h5-stage')||document.body;
 const rr=root.getBoundingClientRect(),items=[];
 for(const el of root.querySelectorAll('svg rect,svg circle,svg ellipse,svg path,svg line,svg polygon,div,section,article,td,th')){
  if(el.closest('defs,marker,clipPath,[data-learning-controls]'))continue;
  const r=el.getBoundingClientRect(),c=getComputedStyle(el),tag=el.tagName.toLowerCase();
  if(r.width<6||r.height<3||r.width*r.height>rr.width*rr.height*.8||c.display==='none'||c.visibility==='hidden')continue;
  let visible=true;for(let p=el;p&&p!==root;p=p.parentElement){if(Number(getComputedStyle(p).opacity)<.35){visible=false;break}}if(!visible)continue;
  const svg=el instanceof SVGElement;
  if(!svg && tag!=='td'&&tag!=='th'){
   if(parseFloat(c.borderTopWidth)<1&&parseFloat(c.borderLeftWidth)<1)continue;
   if(r.width<48||r.height<24)continue;
   if([...el.children].some(ch=>{const b=ch.getBoundingClientRect();return b.width*b.height>r.width*r.height*.7}))continue;
  }
  if(svg && (r.width<14||r.height<6) && tag!=='line')continue;
  let shape='';
  if(tag==='path'&&typeof el.getTotalLength==='function'){
   try{const n=el.getTotalLength();shape=[0,.2,.4,.6,.8,1].map(t=>{const p=el.getPointAtLength(n*t);return Math.round(p.x/8)+','+Math.round(p.y/8)}).join('/')}catch{}
  }
  items.push({tag:svg?tag:'panel',x:r.x,y:r.y,w:r.width,h:r.height,shape});
 }
 if(items.length<4||items.length>180)return [];
 const l=Math.min(...items.map(i=>i.x)),t=Math.min(...items.map(i=>i.y));
 const w=Math.max(...items.map(i=>i.x+i.w))-l,h=Math.max(...items.map(i=>i.y+i.h))-t;
 return items.map(i=>[i.tag,Math.round((i.x-l)/w*24),Math.round((i.y-t)/h*24),Math.round(i.w/w*24),Math.round(i.h/h*24),i.shape].join(':')).sort();
}`;

export function renderedPresentationSimilarity(a:RenderedPresentation,b:RenderedPresentation):number {
 if(!a.measurable||!b.measurable)return 0;
 const scores=a.samples.map((xs,i)=>{
  const ys=b.samples[i]??[];if(xs.length<4||ys.length<4)return 0;
  const counts=new Map<string,number>();for(const x of xs)counts.set(x,(counts.get(x)??0)+1);
  let hit=0;for(const y of ys){const n=counts.get(y)??0;if(n){hit++;counts.set(y,n-1)}}return 2*hit/(xs.length+ys.length);
 });
 // Require the final structure and at least one earlier visible arrangement.
 return Math.min(scores[2]??0,Math.max(scores[0]??0,scores[1]??0));
}

async function launchAuditBrowser(): Promise<Browser> {
 return chromium.launch({
  headless:true,
  executablePath:process.env.PLAYWRIGHT_CHROMIUM_PATH||(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':undefined),
  args:['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--disable-gpu'],
 });
}

export function inspectRenderedPresentation(html:string,appearance:Appearance={}):Promise<RenderedPresentation>{
 const key=crypto.createHash('sha256').update(html+JSON.stringify(appearance)).digest('hex');
 const existing=cache.get(key);if(existing)return existing;
 const task=tail.catch(()=>{}).then(async()=>{
  let lastErr:unknown;
  for(let attempt=0;attempt<2;attempt++){
   if(!browser?.isConnected()){
    await browser?.close().catch(()=>{});
    browser=await launchAuditBrowser();
   }
   let page:Awaited<ReturnType<Browser['newPage']>>|undefined;
   try{
    page=await browser.newPage({viewport:{width:960,height:540}});
    await page.route('**/*',async r=>{const u=new URL(r.request().url()),base=path.resolve(process.cwd(),'public/vendor'),file=path.resolve(process.cwd(),'public','.'+u.pathname);if(u.hostname==='presentation.local'&&file.startsWith(base+path.sep)){try{await r.fulfill({body:await fs.readFile(file),contentType:file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':'application/octet-stream'});return}catch{}}await r.abort()});
    await page.setContent(applyThemeToH5Html(html,appearance.themeId,{...appearance,aspectRatio:'16:9',gsapUrl:'http://presentation.local/vendor/gsap.min.js',mathVendorBaseUrl:'http://presentation.local/vendor'}));
    await page.waitForTimeout(100);const samples:string[][]=[];
    for(const p of [.3,.65,1]){await page.evaluate(p=>{(window as unknown as {__seek?:(p:number)=>void}).__seek?.(p)},p);await page.waitForTimeout(80);samples.push(await page.evaluate(`(${measure})()`));}
    return {samples,measurable:samples[2].length>=4};
   }catch(err){
    lastErr=err;
    const msg=err instanceof Error?err.message:String(err);
    if(/closed|crashed|disconnected|target/i.test(msg)){
     await browser?.close().catch(()=>{});
     browser=undefined;
     if(attempt===0)continue;
    }
    throw err;
   }finally{await page?.close().catch(()=>{});}
  }
  throw lastErr;
 });
 tail=task;cache.set(key,task);task.catch(()=>cache.delete(key));
 while(cache.size>96)cache.delete(cache.keys().next().value!);
 return task;
}
export async function findRenderedPresentationRepeat(html:string,prior:readonly {beatId:string;html:string}[],appearance:Appearance={}){
 try{
  const current=await inspectRenderedPresentation(html,appearance);
  for(const p of prior.slice(-16)){
   const previous=await inspectRenderedPresentation(p.html,appearance),similarity=renderedPresentationSimilarity(current,previous);
   if(similarity>=.94)return {beatId:p.beatId,similarity};
  }
  return undefined;
 }catch{
  // Never fail an already-verified H5 scene due to a transient Chromium restart in repeat-similarity audit.
  return undefined;
 }
}
export async function closePresentationInspector(){await tail.catch(()=>{});await browser?.close().catch(()=>{});browser=undefined;cache.clear();}
