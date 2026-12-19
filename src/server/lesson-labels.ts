// Standalone for page.evaluate in both Studio and the offline replay.
export function visibleSvgLabels() {
  return Array.from(document.querySelectorAll('.h5-body svg text')).flatMap(el=>{
    if(!el.textContent?.trim() || el.closest('defs,marker,clipPath,mask,pattern,svg[aria-hidden=true]'))return [];
    for(let node:Element|null=el;node;node=node.parentElement){
      const style=getComputedStyle(node);
      if(style.visibility==='hidden'||style.display==='none'||Number(style.opacity)<.15)return [];
    }
    const r=el.getBoundingClientRect();
    if(!r.width||!r.height||r.bottom<0||r.top>innerHeight||r.right<0||r.left>innerWidth)return [];
    return [{text:el.textContent.slice(0,55),px:Math.round(r.height*10)/10}];
  });
}

// All rendered text nodes, including mixed inline content and plugin mounts.
export function visibleHtmlLabels(){
  return Array.from(document.querySelectorAll('.h5-body *')).flatMap(n=>{
    if(n.closest('svg,canvas,script,style,template')||
      !n.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))return [];
    const text=Array.from(n.childNodes).filter(t=>t.nodeType===3)
      .map(t=>t.textContent).join(' ').trim();
    if(!text.replace(/[\s\u200b]/g,'')||!n.getBoundingClientRect().height)return [];
    let scale=1;
    for(let m:Element|null=n;m;m=m.parentElement){
      const css=getComputedStyle(m);
      const mat=new DOMMatrix(css.transform==='none'?undefined:css.transform);
      scale*=Math.hypot(mat.c,mat.d)*(parseFloat(css.zoom)||1);
    }
    return [{text:text.slice(0,65),px:Math.round(parseFloat(getComputedStyle(n).fontSize)*scale*10)/10}];
  });
}

// Inject only into newly generated documents. Keep the original sizes for
// rotation, fit against the rendered transform, and handle plugin redraws.
// The verifier still checks the result (including tiny inset diagrams).
export const labelFitScript=`<style data-lesson-typesetting>
.h5-body .dsl-step-body{min-width:0}
.h5-body :is(.dsl-step-tag,.dsl-step-title,.dsl-step-desc){line-height:1.32;overflow-wrap:anywhere}
@media (orientation:portrait){
 .h5-body .dsl-steps-rail:has(>.dsl-step-card:nth-child(3):last-child){display:flex;flex-direction:column;justify-content:space-evenly;min-height:45vh}
}
</style><script data-lesson-labels="2">
(function(){
 const original=new WeakMap();
 // Preserve responsive author rules. A measured floor and rotation reset
 // let inherited text, nested zoom and animated transforms settle together.
 const htmlSizes=new WeakMap();
 const fitHtml=()=>{
   const changes=[];
   for(const el of document.querySelectorAll('.h5-body *')){
     if(!(el instanceof HTMLElement || el.namespaceURI==='http://www.w3.org/1998/Math/MathML')||el.closest('svg,canvas,script,style,template'))continue;
     if(!Array.from(el.childNodes).some(t=>t.nodeType===3&&t.textContent.replace(/[\\s\\u200b]/g,'')))continue;
     if(!el.getBoundingClientRect().height)continue;
     let scale=1;
     for(let m=el;m;m=m.parentElement){
       const css=getComputedStyle(m);
       if(css.transform!=='none'){
         const mat=new DOMMatrix(css.transform);
         scale*=Math.hypot(mat.c,mat.d);
       }
       scale*=parseFloat(css.zoom)||1;
     }
     if(scale<.45||!Number.isFinite(scale))continue;
     const size=parseFloat(getComputedStyle(el).fontSize);
     if(!(size>0))continue;
     const prev=htmlSizes.get(el);
     if(size*scale<14.05){
       if(!prev||prev.applied!==el.style.fontSize)
         htmlSizes.set(el,{raw:el.style.fontSize,priority:el.style.getPropertyPriority('font-size')});
       changes.push([el,Math.ceil(14.5/scale*10)/10+'px']);
     }
   }
   for(const [el,size] of changes){
     if(el.style.fontSize!==size)el.style.setProperty('font-size',size,'important');
     htmlSizes.get(el).applied=el.style.fontSize;
   }
 };
 const releaseHtml=()=>{
   for(const el of document.querySelectorAll('.h5-body *')){
     const old=htmlSizes.get(el);
     if(!old)continue;
     if(el.style.fontSize===old.applied)el.style.setProperty('font-size',old.raw,old.priority);
     htmlSizes.delete(el);
   }
 };

 const fit=()=>{
   fitHtml();
   const nodes=Array.from(document.querySelectorAll('.h5-body svg text')).filter(t=>!t.closest('defs,marker,clipPath,mask,pattern')&&t.textContent.trim());
   const changes=[];
   for(const t of nodes){
     const m=t.getScreenCTM();
     if(!m)continue;
     const scale=Math.hypot(m.c,m.d);
     if(!scale||scale<.001)continue;
     const s=getComputedStyle(t);
     const current=parseFloat(s.fontSize);
     if(!current)continue;
     let saved=original.get(t);
     if(!saved || saved.applied!==t.style.fontSize){
       saved={size:current,raw:t.style.fontSize,priority:t.style.getPropertyPriority('font-size')};
       original.set(t,saved);
     }
     const h=t.getBoundingClientRect().height;
     const target=Math.max(15/scale,h>0?current*15/h:0);
     const desired=saved.size<target?Math.ceil(target*10)/10+'px':saved.raw;
     if(t.style.fontSize!==desired && !(saved.applied===t.style.fontSize && h>=14 && current>=saved.size && current<=target+1))changes.push([t,desired,saved]);
   }
   for(const [t,size,saved] of changes){
     t.style.setProperty('font-size',size,size===saved.raw?saved.priority:'important');
     saved.applied=t.style.fontSize;
     const limit=Number(t.getAttribute('data-fit-width'));
     if(limit>0){
       t.removeAttribute('textLength');
       if(t.getComputedTextLength()>limit){
         t.setAttribute('lengthAdjust','spacingAndGlyphs');
         t.setAttribute('textLength',limit);
       }
     }
   }
 };
 const body=document.querySelector('.h5-body');
 if(!body)return;
 let pending=false;
 const queue=()=>{if(!pending){pending=true;requestAnimationFrame(()=>{pending=false;fit()})}};
 new ResizeObserver(queue).observe(body);
 new MutationObserver(records=>{
   if(records.some(r=>r.attributeName!=='style'||r.target.localName==='text'||r.target instanceof HTMLElement))queue();
 }).observe(body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['viewBox','font-size','style','class']});
 window.addEventListener('resize',()=>{releaseHtml();queue()});
 document.fonts.ready.then(queue);
 fit();
})();
</script>`;

export function fitGeneratedLabels(html:string){
  if(!html.includes('h5-body')||html.includes('data-lesson-labels="2"'))return html;
  return html.replace(/<script data-lesson-labels="1">[\s\S]*?<\/script>/i,'').replace(/<\/body\s*>/i,()=>labelFitScript+'</body>');
}
