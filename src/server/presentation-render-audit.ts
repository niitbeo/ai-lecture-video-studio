import {diagramPatterns} from './diagram-patterns';
import {teachingComposition} from './lesson-composition';
import {measurePanels,type PanelLayout,type ScreenLayouts} from './presentation-layout';
import {measureArtwork,type ArtworkSize} from './artwork-size';
import crypto from 'node:crypto';
import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium,type Browser} from 'playwright-core';
import {applyThemeToH5Html,type VideoThemeId,type VisualArtStyleId,type BrandPaletteId} from '@/core/video-dsl';

export interface RenderedPresentation { patterns?:string[]; portraitPatterns?:string[]; samples:string[][]; measurable:boolean; modelSet?:string; composition?:string; portraitComposition?:string; layout?:ScreenLayouts; artwork?:ArtworkSize }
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
  const box=el.getBoundingClientRect(),c=getComputedStyle(el),tag=el.tagName.toLowerCase();
  let r=box;
  // SVG line bounds exclude the painted stroke. Measure the transverse
  // extent of horizontal and vertical shafts in screen pixels.
  if(tag==='line'){
   const matrix=el.getScreenCTM();
   if(!matrix||c.stroke==='none'||Number(c.strokeOpacity)<.35||Math.max(box.width,box.height)<6)continue;
   const k=c.vectorEffect==='non-scaling-stroke'?1:Math.hypot(matrix.a,matrix.b);
   const thickness=parseFloat(c.strokeWidth)*k;
   if(!(thickness>0))continue;
   const dx=box.width===0?thickness:0,dy=box.height===0?thickness:0;
   r={x:box.x-dx/2,y:box.y-dy/2,width:box.width+dx,height:box.height+dy};
  }
  if(r.width<6||r.height<3||r.width*r.height>rr.width*rr.height*.8||c.display==='none'||c.visibility==='hidden')continue;
  let visible=true;for(let p=el;p&&p!==root;p=p.parentElement){if(Number(getComputedStyle(p).opacity)<.35){visible=false;break}}if(!visible)continue;
  const svg=el instanceof SVGElement;
  if(!svg && tag!=='td'&&tag!=='th'){
   // Include filled subpanels (e.g. answer tokens in a language
   // board) even when the library renders them without a border.
   const filled=c.backgroundColor!=='transparent'&&!c.backgroundColor.endsWith(', 0)');
   if(parseFloat(c.borderTopWidth)<1&&parseFloat(c.borderLeftWidth)<1&&!filled)continue;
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

// Canvas plots, very dense grids and simple line drawings do not always
// yield four DOM boxes. Compare the spatial distribution of edges inside
// the illustration, separate from DOM tokens and without reading the label text.
async function imageEdges(png:Buffer):Promise<string[]> {
 const pixels=await sharp(png).resize(192,112,{fit:'fill'}).greyscale().raw().toBuffer();
 const edges:string[]=[];
 for(let y=0;y<112;y+=8)for(let x=0;x<192;x+=8){
  let horizontal=0,vertical=0;
  for(let j=0;j<7;j++)for(let i=0;i<7;i++){
   const k=(y+j)*192+x+i;
   if(Math.abs(pixels[k]-pixels[k+1])>22)vertical++;
   if(Math.abs(pixels[k]-pixels[k+192])>22)horizontal++;
  }
  if(horizontal+vertical>=6)edges.push(['edge',x,y,Math.round(horizontal/5),Math.round(vertical/5)].join(':'));
 }
 return edges;
}

async function launchAuditBrowser(): Promise<Browser> {
 return chromium.launch({
  headless:true,
  executablePath:process.env.PLAYWRIGHT_CHROMIUM_PATH||(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':undefined),
  args:['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--disable-gpu'],
 });
}

export function inspectRenderedPresentation(html:string,appearance:Appearance={}):Promise<RenderedPresentation>{
 const key=crypto.createHash('sha256').update(html+JSON.stringify([appearance.themeId,appearance.artStyleId,appearance.brandPaletteId])).digest('hex');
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
    await page.setContent(applyThemeToH5Html(html,appearance.themeId,{artStyleId:appearance.artStyleId,brandPaletteId:appearance.brandPaletteId,aspectRatio:'16:9',gsapUrl:'http://presentation.local/vendor/gsap.min.js',mathVendorBaseUrl:'http://presentation.local/vendor'}));
    await page.waitForTimeout(100);const samples:string[][]=[];
    for(const p of [.3,.65,1]){
     await page.evaluate(p=>{(window as unknown as {__seek?:(p:number)=>void}).__seek?.(p)},p);
     await page.waitForTimeout(80);
     let tokens:string[]=await page.evaluate(`(${measure})()`);
     if(!tokens.length){
      const rect=await page.locator('.h5-body').first().boundingBox({timeout:500}).catch(()=>null);
      if(rect && rect.width>=48 && rect.height>=48 && rect.x>=0 && rect.y>=0){
       tokens=await imageEdges(await page.screenshot({clip:rect}));
      }
     }
     samples.push(tokens);
    }
    // Never lose the strict landscape duplicate check if mobile measurement fails.
    let layout:ScreenLayouts|undefined;
    const artwork=await page.evaluate<ArtworkSize|undefined>(measureArtwork);
    const composition=await page.evaluate(teachingComposition);
    const patterns=await page.evaluate(diagramPatterns);
    let portraitPatterns:string[]=[];
    const modelSet=await page.evaluate(()=>{
      const body=document.querySelector('.h5-body');
      if(!body)return;
      const totals:string[]=[];
      for(const el of body.querySelectorAll('[data-stick-total]')){
        const r=el.getBoundingClientRect();
        if(r.width>25 && r.height>25 && !el.closest('[data-learning-controls]') && Number(getComputedStyle(el).opacity)>.3)
          totals.push(el.getAttribute('data-stick-total')!);
      }
      if(totals.length>=2){
        const unpacked=body.querySelectorAll('[data-stick-total].unpack .removed').length;
        const extra=body.querySelectorAll('[data-stick-total].unpack span.extra').length;
        const state=unpacked&&extra?'unpack:'+unpacked+':'+extra+':':'';
        return 'sticks:'+state+totals.sort().join(',');
      }
      // Only count large, text-bearing sibling cards with actual painted
      // backgrounds or borders. Ignore tables, answer controls and tiny tiles.
      for(const group of body.querySelectorAll('div,section,article')){
        if(group.childElementCount!==4 || group.closest('[data-learning-controls],table,svg'))continue;
        const boxes:DOMRect[]=[];
        for(const el of group.children){
          const r=el.getBoundingClientRect(),style=getComputedStyle(el);
          if(r.width>innerWidth*.2 && r.height>innerHeight*.13 && (el.textContent?.trim().length||0)>8 &&
              (parseFloat(style.borderTopWidth)>0 || /^rgb\(/.test(style.backgroundColor)) &&
              style.visibility==='visible' && +style.opacity>.3)boxes.push(r);
        }
        if(boxes.length!==4)continue;
        const [a,b,c,d]=boxes.sort((x,y)=>Math.abs(x.top-y.top)<3?x.left-y.left:x.top-y.top);
        if(b.left>=a.right-1 && c.top>=a.bottom-1 && Math.abs(a.top-b.top)<3 && Math.abs(c.top-d.top)<3 &&
          Math.abs(a.left-c.left)<3 && Math.abs(b.left-d.left)<3 &&
          boxes.every(r=>Math.abs(r.width-a.width)<5 && Math.abs(r.height-a.height)<5))return 'cards:2x2';
      }
    });
    const wide=await page.evaluate<PanelLayout|undefined>(measurePanels).catch(()=>undefined);
    let portraitComposition:string|undefined;
    {
     try{
      await page.setViewportSize({width:540,height:960});
      await page.evaluate(()=>window.postMessage({type:'studio-refit'},'*'));
      await page.waitForTimeout(320);
      const portrait=await page.evaluate<PanelLayout|undefined>(measurePanels);
      portraitComposition=await page.evaluate(teachingComposition);
      portraitPatterns=await page.evaluate(diagramPatterns);
      if(wide && portrait)layout={wide:{...wide,artwork},portrait:{...portrait,artwork:await page.evaluate<ArtworkSize|undefined>(measureArtwork)}};
     }catch{ /* A missing measurement cannot support a layout rewrite. */ }
    }
    return {samples,patterns,portraitPatterns,modelSet,composition,portraitComposition,measurable:samples[2].length>=4,layout,artwork};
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
// Same countable lattice or the same two-part composition, even after
// recoloring, switching renderer or wrapping its elements in a new panel.
function sharedDiagram(a:RenderedPresentation,b:RenderedPresentation) {
  // Reserve common bar/stack layouts once within the lesson. A code
  // stepper or a purposeful continuation can legitimately share a frame.
  for(const key of ['patterns','portraitPatterns'] as const){
    const duplicate=a[key]?.find(p=>['vertical-stack','vertical-bars'].includes(p)&&b[key]?.includes(p));
    if(duplicate)return duplicate;
  }
  if(a.composition && a.composition===b.composition)return a.composition;
  if(a.portraitComposition && a.portraitComposition===b.portraitComposition)return a.portraitComposition;
}
export function sameTeachingLayout(a:RenderedPresentation,b:RenderedPresentation) {
  if (sharedDiagram(a,b))return true;
  if (a.modelSet && a.modelSet===b.modelSet) return true;
  if (a.artwork?.grid && a.artwork.grid===b.artwork?.grid) return true;
  return Boolean(a.artwork?.pairedBars && a.artwork.pairedBars===b.artwork?.pairedBars);
}
export async function findRenderedPresentationRepeat(html:string,prior:readonly {beatId:string;html:string;continuation?:boolean}[],appearance:Appearance={}){
 try{
  // Batch workers may have generated both scenes before either saw the
  // other's plan. Compare the compiled geometry again at acceptance.
  const shape=html.match(/data-board-shape="([^"]+)"/)?.[1];
  if(shape && new Set(shape.split('|')).size>=4){
    const other=prior.find(p=>!p.continuation&&p.html.includes('data-board-shape="'+shape+'"'));
    if(other)return {beatId:other.beatId,similarity:1,pattern:'same-drawing'};
  }
  const current=await inspectRenderedPresentation(html,appearance);
  for(const p of prior.slice(-16)){
   const previous=await inspectRenderedPresentation(p.html,appearance),similarity=renderedPresentationSimilarity(current,previous);
   const shared=sharedDiagram(current,previous);
   if(p.continuation && (!shared || shared.startsWith('vertical-')))continue;
   if(similarity>=.94 || (!p.beatId.includes(':') && sameTeachingLayout(current,previous)))
     return {beatId:p.beatId,similarity,pattern:shared || current.composition || current.modelSet || current.artwork?.grid || current.artwork?.pairedBars};
  }
  return undefined;
 }catch(error){
  throw new Error('Không đo được bố cục bằng Chrome. '+String(error));
 }
}
export async function closePresentationInspector(){await tail.catch(()=>{});await browser?.close().catch(()=>{});browser=undefined;cache.clear();}
