import {it,expect} from 'vitest';
import {inspectRenderedPresentation,renderedPresentationSimilarity,closePresentationInspector} from './presentation-render-audit';
import {verifyH5InBrowser,closeBrowserH5Verifier} from './browser-h5-verifier';
const live=process.env.H5_VISUAL_REGRESSION==='1'?it:it.skip;
live('measures marks inside a letterboxed viewport and recognises a grid after a change of scale',async()=>{
 const {chromium}=await import('playwright-core');
 const {measureArtwork}=await import('./artwork-size');
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const page=await browser.newPage();
  for(const [width,height] of [[960,540],[540,960]]){
   await page.setViewportSize({width,height});
   for(const side of [300,1600]){
    const cells=Array.from({length:20},(_,i)=>'<rect x="'+(i%5*50)+'" y="'+(Math.floor(i/5)*50)+'" width="44" height="44"/>').join('');
    await page.setContent('<!doctype html><div class="h5-body"><svg style="width:96vw;height:74vh" viewBox="0 0 '+side+' '+side+'">'+cells+'</svg></div>');
    expect(await page.evaluate(measureArtwork)).toMatchObject({grid:'5x4',small:side===1600});
   }
  }
 }finally{await browser.close()}
},30000);
const html=(words:string,color:string,shape='box')=>`<html><body><div class="h5-stage"><div class="h5-body" id="host"></div></div><script>
const host=document.getElementById('host');
${shape==='box'?`host.innerHTML='<div style="display:grid;grid-template-columns:200px 200px;gap:32px">'+Array.from({length:4},(_,i)=>'<div style="border:2px solid ${color};height:80px;padding:12px">${words} '+i+'</div>').join('')+'</div>';`:`host.innerHTML='<svg viewBox="0 0 600 300" width="600" height="300">'+[0,1,2,3,4].map(i=>'<circle cx="'+(50+i*100)+'" cy="'+(80+i*25)+'" r="30" fill="${color}"/>').join('')+'</svg>';`}
window.__seek=p=>{};</script></body></html>`;
live('compares actual runtime geometry across labels/colors and distinguishes a different model',async()=>{
 try{
  const a=await inspectRenderedPresentation(html('TTL','#1565c0'));
  const b=await inspectRenderedPresentation(html('Giải phẫu','#b91c1c'));
  const c=await inspectRenderedPresentation(html('Tài chính','#059669','circle'));
  expect(a.measurable).toBe(true);expect(b.measurable).toBe(true);expect(c.measurable).toBe(true);
  expect(renderedPresentationSimilarity(a,b)).toBeGreaterThanOrEqual(.94);
  expect(renderedPresentationSimilarity(a,c)).toBeLessThan(.94);
 }finally{await closePresentationInspector()}
},45000);
live('accepts observed state replacement but still detects states that never become visible',async()=>{
 const scene=(stuck:boolean)=>`<html><body><div class="h5-stage"><h1>Đổi trạng thái</h1><div class="h5-body" data-learning-model="object-state-change"><svg viewBox="0 0 600 300" style="width:100%;height:80%"><g id="a"><rect x="60" y="70" width="200" height="100" fill="#075985"/><text x="100" y="125" fill="white" font-size="24">Trước</text></g><g id="b"><rect x="330" y="70" width="200" height="100" fill="#065f46"/><text x="370" y="125" fill="white" font-size="24">Sau</text></g></svg></div></div><script>window.__seek=p=>{document.getElementById('a').style.opacity=${stuck?'0':"p<.5?'1':'0'"};document.getElementById('b').style.opacity=p>=.5?'1':'0'};window.__seek(0)</script></body></html>`;
 try{
  const valid=await verifyH5InBrowser({html:scene(false),checkBothAspectRatios:true,forceRun:true});
  expect(valid.issues.filter(i=>i.code==='STUCK_INVISIBLE')).toEqual([]);
  const broken=await verifyH5InBrowser({html:scene(true),checkBothAspectRatios:true,forceRun:true});
  expect(broken.issues.some(i=>i.code==='STUCK_INVISIBLE')).toBe(true);
 }finally{await closeBrowserH5Verifier()}
},45000);

live('uses visible geometry for canvas-only models and leaves blank canvases unverified', async () => {
 const model=(direction:'rows'|'columns'|'blank')=>`<!doctype html><html><body>
 <div class="h5-stage"><div class="h5-body"><canvas width="480" height="280"></canvas></div></div>
 <script>
 const ctx=document.querySelector('canvas').getContext('2d');
 window.__seek=()=>{
   ctx.clearRect(0,0,480,280);
   for(let i=0;i<6;i++) {
     if('${direction}'==='rows')ctx.fillRect(20,20+i*40,310-i*30,20);
     if('${direction}'==='columns')ctx.fillRect(20+i*65,20,32,210-i*18);
   }
 };
 </script></body></html>`;
 try {
   const a=await inspectRenderedPresentation(model('rows'));
   const b=await inspectRenderedPresentation(model('columns'));
   const blank=await inspectRenderedPresentation(model('blank'));
   expect(a.measurable).toBe(true);
   expect(b.measurable).toBe(true);
   expect(blank.measurable).toBe(false);
   expect(renderedPresentationSimilarity(a,b)).toBeLessThan(.94);
 } finally {await closePresentationInspector()}
},30000);

live('checks the mounted panels before reflow and keeps both the script and the learning model',async()=>{
 const {planEpisodeVisualVariety}=await import('@/core/episode-visual-variety');
 const {fingerprintH5Composition}=await import('@/core/visual-composition');
 const {diversifyHtmlLayout}=await import('./layout-alternative');
 const sample=(chart:boolean)=>`<!doctype html><html><head><style>
 .h5-body {display:grid;grid-template-columns:2fr 1fr;gap:20px;align-items:center}
 @media (orientation:portrait){.h5-body{display:flex;flex-direction:column}}
 .h5-sim-pane {min-height:210px!important}
 svg {display:block;width:100%;max-height:220px}
 .st-note {padding:16px;font-size:22px}
 </style></head><body data-stage-mode="fixed">
 <div class="h5-stage" data-archetype="teaching-workbench" data-shell="sim-left-notes-right">
 <div class="h5-hdr"><h1 class="h5-title">Quan sát</h1></div>
 <div class="h5-body">
 <div class="${chart?'h5-sim-pane':'question'}"><svg viewBox="0 0 400 200">
 <circle cx="200" cy="100" r="94" fill="#a7dfee"/>
 <text id="illustration" x="200" y="108" text-anchor="middle" font-size="20"></text>
 </svg></div>
 <div class="${chart?'h5-notes-pane':'answer'}"><div class="st-note">Giai đoạn đầu</div><div class="st-note">Giai đoạn sau</div></div>
 </div></div><script>window.__seek=p=>{document.getElementById('illustration').textContent='Thời gian '+Math.round(p*60)+' phút'};window.__seek(1)</script></body></html>`;
 try{
  const first={h5Html:sample(true),usedFallback:false,usage:{provider:'test',model:'test',createdAt:'',inputTokens:3,outputTokens:2,totalTokens:5,costUsd:1,costVnd:25000}};
  const attempt=async (other:string) => {
    const plan=planEpisodeVisualVariety([{id:'a',title:'Quan sát',narration:'Giai đoạn đầu',visualMode:'h5-scene'}],[],{
      priorCompositions:[{beatId:'older',fingerprint:fingerprintH5Composition(other)!}],
    })[0];
    return diversifyHtmlLayout(first,plan,async()=>{throw Error('Unexpected AI call')},async()=>false,
      {forceRun:true},new Map([['older',other]]));
  };
  const separate=await attempt(sample(false));
  expect(separate).toBe(first);
  const changed=await attempt(sample(true));
  expect(changed.h5Html).toContain('data-studio-panel-layout=');
  expect(changed.h5Html.replace(/<style data-studio-panel-layout=[^]*?<\/style>/,'')).toBe(first.h5Html);
  expect(changed.usage).toEqual(first.usage);
 }finally{await closePresentationInspector();await closeBrowserH5Verifier()}
},60000);
