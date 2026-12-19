// Frame-local decoration. All positions are functions of the player clock, never wall time.
// No transforms on the stage, measured diagrams, plugin canvases or editable text content.
function installMotion(duration: number) {
  const frame = window as unknown as {
    __seek?: (p:number)=>unknown;
    LectureTiming?: {phraseWindow:(s:string)=>{start:number;end:number}|undefined};
  };
  const body = document.body;
  const marker = body.dataset.lectureShot;
  if (!marker || body.dataset.directed) return;
  body.dataset.directed='true';
  const [,style,angle] = marker.split(' ');
  const title = body.querySelector<HTMLElement>('.h5-title,.h5-hdr h1,.h5-header h1');
  const modern=body.dataset.directorVersion==='2';
  const locked='canvas,button,input,select,textarea,foreignObject,text,.katex,table,pre,code,[data-wcag-specimen],[data-learning-controls],[data-measure],[data-axis]';
  // Search *all* candidates. The model may have marked both a container
  // and a nested illustration. Moving a parent would also move its labels.
  const safe=(node:HTMLElement)=>!node.closest(locked) &&
    !node.matches('.h5-stage,.h5-body,#sim,[data-semantic-svg],svg[data-autofit]') &&
    !node.querySelector(locked) && !node.textContent?.trim() &&
    !node.closest('defs,marker,clipPath,mask,pattern,[data-camera="locked"]');
  const targets=Array.from(body.querySelectorAll<HTMLElement>(modern?
    '[data-layer="subject"],[data-shot="detail"]':'[data-shot="detail"]'));
  type Camera={element:HTMLElement; grouped:boolean};
  const cameras:Camera[]=[];
  const reserved=new Set<Element>();
  for (const el of targets){
    if(el.closest('[data-camera="locked"],defs,marker,clipPath,mask,pattern'))continue;
    const svg=el.closest<HTMLElement>('svg');
    // A unit of geometry often spans sibling nodes: boxes and their numbers,
    // wires and junctions, a triangle and its dimensions. Never zoom one
    // member away from its neighbours. Keep one coordinate system for them.
    const grouped=!!(modern && svg && svg.querySelector('text,line,polyline,marker,[data-axis]') &&
      (el===svg || el.querySelector('path,rect,line,polyline,polygon,text,use') || el.matches('path,rect,line,polygon') || el.querySelectorAll('circle,ellipse').length>1));
    const element=grouped && svg ? svg : el;
    if(reserved.has(element))continue;
    if(grouped){
      if(element.closest('button,table,pre,.katex,[data-wcag-specimen],#sim[data-engine]') ||
        element.querySelector('foreignObject,[data-camera="locked"],[data-wcag-specimen],input,button,.katex'))continue;
    }else if(!safe(element))continue;
    if(cameras.some(c=>c.element.contains(element) || element.contains(c.element)))continue;
    reserved.add(element);
    cameras.push({element,grouped});
    if(!modern)break;
  }

  // Paint behind the presentation in a separate coordinate system. No
  // decorative paths in the layout, chart or connector collision scans.
  if(modern){
    const host=document.createElement('div');
    host.setAttribute('aria-hidden','true');
    host.setAttribute('data-lecture-set','');
    const shadow=host.attachShadow({mode:'open'});
    const ns='http://www.w3.org/2000/svg';
    const set=document.createElementNS(ns,'svg');
    set.setAttribute('viewBox','0 0 960 540');
    set.setAttribute('preserveAspectRatio',angle==='return'?'xMidYMax meet':'xMidYMin meet');
    // Keep generated background rules out of the heading and subtitle bands.
    set.style.cssText='width:100%;height:100%;overflow:hidden;display:block;'+
      'mask-image:linear-gradient(transparent 21%,black 29% 74%,transparent 85%)';
    const line=(body.dataset.backdrop || '').trim();
    if(line.length>=12 && line.length<=900 && /^[Mm][MmLlHhVvQqCcZz0-9+.,\s-]+$/.test(line)){
      try {
        // Only path commands reach the SVG. No model markup is parsed here.
        const path=document.createElementNS(ns,'path');
        path.setAttribute('d',line);
        path.setAttribute('fill','none');
        path.setAttribute('stroke','var(--accent)');
        path.setAttribute('stroke-width','2.5');
        path.setAttribute('opacity','.21');
        set.append(path);
        host.dataset.environment='drawing';
      } catch { /* Theme patterns still provide depth. */ }
    }
    shadow.append(set);
    const [library,id]=(body.dataset.scenery || '').split(':');
    const api=frame as unknown as {
      DomainIcons?:{keys:string[];mountSvg:(s:SVGSVGElement,id:string,opts:{size:number})=>SVGElement};
      SceneAssets?:{has:(id:string)=>boolean;mount:(s:SVGSVGElement,id:string,opts:object)=>SVGGraphicsElement}
    };
    if (id) {
      const sprite=document.createElementNS(ns,'svg');
      sprite.style.cssText='position:absolute;width:26vmin;height:26vmin;bottom:17%;opacity:.18;'+
        (angle==='return'?'left:6%':'right:6%')+';transform:scale(var(--alv-depth,1));';
      shadow.append(sprite);
      body.prepend(host);
      if(library==='DomainIcons' && api.DomainIcons?.keys.includes(id)){
        sprite.setAttribute('viewBox','0 0 128 128');
        api.DomainIcons.mountSvg(sprite,id,{size:128});
      }else if(library==='SceneAssets' && api.SceneAssets?.has(id)){
        const object=api.SceneAssets.mount(sprite,id,{});
        const box=object.getBBox();
        if(box.width && box.height)sprite.setAttribute('viewBox',[box.x,box.y,box.width,box.height].join(' '));
      }
      if(sprite.childElementCount)host.dataset.prop=id;
    } else body.prepend(host);
  }
  const cues = Array.from(body.querySelectorAll<HTMLElement>('[data-cue]'), el=>({
    el, range:frame.LectureTiming?.phraseWindow(el.dataset.cue || ''),
  })).filter(c=>c.range);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v:number)=>Math.min(1,Math.max(0,v));
  function draw(input:number) {
    const p = clamp(Number(input)||0);
    const t = reduced.matches ? 1 : clamp(p*duration/680);
    const ease = 1-(1-t)**3;
    const pan = reduced.matches ? 0.5 : (1-Math.cos(Math.PI*clamp(p/0.84)))/2;
    const sweep = angle==='return' ? 1-pan : pan;
    body.style.setProperty('--alv-drift',(sweep*4-2).toFixed(3)+'vmin');
    if (title) {
      title.style.setProperty('--alv-entry',((1-ease)*(style==='track'?-9:style==='mark'?-3:style==='sweep'?6:8)).toFixed(2)+'px');
    }
    body.style.setProperty('--alv-depth',String(reduced.matches?1:0.86+0.26*sweep));
    for(const {element,grouped} of cameras){
      if(!grouped && !safe(element)){
        element.removeAttribute('data-directed-art');
        continue;
      }
      const kind=grouped?'viewport':'object';
      if(element.dataset.directedArt!==kind)element.dataset.directedArt=kind;
      const travel = angle==='trace' && !reduced.matches && !grouped ? (sweep-.5)*4 : 0;
      const focus = angle==='reveal' ? 1-pan : angle==='isolate' ? pan : 4*pan*(1-pan);
      const amount=grouped ? .035 : modern ? .12 : .06;
      element.style.setProperty('--alv-zoom',String(reduced.matches ? 1 : 1-amount*(1-focus)));
      element.style.setProperty('--alv-travel',travel+'%');
    }
    let subject:HTMLElement|undefined;
    for (const {el,range} of cues) {
      if (range && el.toggleAttribute('data-speaking',p>=range.start && p<range.end)) subject??=el;
    }
    if(modern && !reduced.matches){
      // Track the actual screen position of the named cue on the background
      // plane. Coordinates, axes, text and plugin controls stay in place.
      const r=subject?.getBoundingClientRect();
      const x=r?.width?clamp((r.x+r.width/2)/Math.max(innerWidth,1)):0.18+0.64*sweep;
      const y=r?.height?clamp((r.y+r.height/2)/Math.max(innerHeight,1)):0.45;
      body.style.setProperty('--alv-focus', (x*100).toFixed(1)+'% '+(y*100).toFixed(1)+'%');
    }
  }
  const original = frame.__seek;
  if (original) {
    frame.__seek = function(progress) {
      const result=original.call(window,progress);
      draw(progress);
      return result;
    };
  }
  // Also support documents whose message handler captured a local seek function.
  window.addEventListener('message', event=>{
    if(event.data?.type==='seek') draw(event.data.progress);
  });
  draw(1);
}

// Small, unlabelled edge motifs. They sit behind the subject and never encode data.
const surfaces = `
body[data-lecture-shot] {
  isolation:isolate;
  --wash:color-mix(in srgb,var(--accent) 12%,transparent);
  --trace:color-mix(in srgb,var(--accent2) 13%,transparent);
  --alv-drift:0px;
  --alv-pattern:repeating-radial-gradient(ellipse at 98% 95%, transparent 0 3vmin,var(--trace) 3vmin calc(3vmin + 1px));
}
body:is([data-lecture-shot~="drafting"],[data-lecture-shot~="board"]) {
  --alv-pattern:repeating-linear-gradient(150deg,transparent 0 3vmin,var(--trace) 3vmin calc(3vmin + 1px)),
    repeating-linear-gradient(30deg,transparent 0 3vmin,var(--trace) 3vmin calc(3vmin + 1px));
}
body:is([data-lecture-shot~="archive"],[data-lecture-shot~="ledger"],[data-lecture-shot~="language"]) {
  --alv-pattern:linear-gradient(114deg,transparent 72%,var(--wash) 72% 74%,transparent 74% 76%,var(--trace) 76%),
    repeating-linear-gradient(174deg,transparent 0 2.8vmin,var(--trace) 2.8vmin calc(2.8vmin + 1px));
}
body:is([data-lecture-shot~="trace"],[data-lecture-shot~="circuit"]) {
  --alv-pattern:radial-gradient(circle,var(--trace) 1.6px,transparent 2px) 0 0/2.6vmin 2.6vmin,
    repeating-linear-gradient(135deg,transparent 0 6vmin,var(--wash) 6vmin calc(6vmin + 1px));
}
body:is([data-lecture-shot~="gallery"],[data-lecture-shot~="workshop"]) {
  --alv-pattern:radial-gradient(circle at 100% 14%,var(--wash) 0 17vmin,transparent 17.2vmin),
    radial-gradient(circle at 94% 6%,transparent 0 19vmin,var(--trace) 19vmin 19.3vmin,transparent 19.4vmin),
    linear-gradient(38deg,var(--trace) 14%,transparent 14%);
}
body[data-lecture-shot]::before,body[data-lecture-shot]::after {
  content:""; position:fixed; inset:-5vmin; z-index:-1; pointer-events:none;
  background:radial-gradient(ellipse at 5% 17%,var(--wash),transparent 47%),
    radial-gradient(ellipse at 95% 88%,var(--trace),transparent 40%);
  transform:translate3d(var(--alv-drift),0,0);
}
body[data-lecture-shot]::after {
  background:var(--alv-pattern);
  mask-image:linear-gradient(110deg,#000,transparent 24% 70%,#000);
  transform:translate3d(calc(-1 * var(--alv-drift)),var(--alv-drift),0);
}
body[data-lecture-shot~="compare"]::after, body[data-lecture-shot~="test"]::after { transform:scaleX(-1) translateX(var(--alv-drift)); }
body[data-lecture-shot] :is(.h5-title,.h5-hdr h1,.h5-header h1) {
  opacity:1!important; visibility:visible!important;
  isolation:isolate;
}
/* Keep text crisp. Move only the heading, never draw a rule through its lines. */
body[data-lecture-shot] :is(.h5-title,.h5-hdr h1,.h5-header h1) {
  translate:0 var(--alv-entry,0px);
}
body:is([data-lecture-shot~="track"],[data-lecture-shot~="sweep"]) :is(.h5-title,.h5-hdr h1,.h5-header h1) {
  translate:var(--alv-entry,0px) 0;
}
body[data-lecture-shot~="rise"] .h5-hdr:not(:has(> :is(img,svg,canvas,button))) .h5-title {
  align-self:center; text-align:center;
}
body[data-lecture-shot] > [data-lecture-set] {
  position:fixed; inset:-5vmin; z-index:-1; pointer-events:none; overflow:hidden; contain:strict;
  background:radial-gradient(ellipse 32% 46% at var(--alv-focus,50% 50%),var(--wash),transparent);
  transform:translate3d(calc(-1.6 * var(--alv-drift)),var(--alv-drift),0);
}
body[data-lecture-shot] [data-directed-art] {
  transform-box:fill-box; transform-origin:center; scale:var(--alv-zoom,1); translate:var(--alv-travel,0) 0;
}
body[data-lecture-shot] [data-directed-art="viewport"] { transform-box:border-box; }
body[data-lecture-shot] [data-speaking]:not([data-wcag-specimen]) {
  filter:drop-shadow(0 0 0.21em color-mix(in srgb,var(--accent) 40%,transparent));
}`;

export function lectureMotionScript(html:string,durationMs?:number) {
  if (!/<body\b[^>]*\sdata-lecture-shot="/i.test(html)) return '';
  const duration=durationMs && Number.isFinite(durationMs) && durationMs>0 ? durationMs : 10000;
  return '<style id="alv-direction">'+surfaces+'</style><script id="alv-shot">(function(){var __name=function(f){return f;};('+
    installMotion.toString()+')('+duration+');})();</script>';
}
