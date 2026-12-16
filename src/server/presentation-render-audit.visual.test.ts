import {it,expect} from 'vitest';
import {inspectRenderedPresentation,renderedPresentationSimilarity,closePresentationInspector} from './presentation-render-audit';
import {verifyH5InBrowser,closeBrowserH5Verifier} from './browser-h5-verifier';
const live=process.env.H5_VISUAL_REGRESSION==='1'?it:it.skip;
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
