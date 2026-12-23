// Executed in Chromium, after the scene has mounted. Measure the drawn
// geometry in screen coordinates, not the CSS box around a letterboxed SVG.
export interface ArtworkSize {
  width:number;
  height:number;
  labelHeight?:number;
  grid?:string;
  pairedBars?:string;
  small:boolean;
}

export const measureArtwork = `(() => {
  const root=document.querySelector('.h5-body');
  if(!root)return;
  const visible=el=>{
    for(let p=el;p&&p!==root;p=p.parentElement){
      const s=getComputedStyle(p);
      if(s.display==='none'||s.visibility==='hidden'||+s.opacity<.15)return false;
    }
    return true;
  };
  const images=Array.from(root.querySelectorAll('svg,canvas,img')).filter(el=>
    !el.closest('defs,.katex,button,.st-caption,[aria-hidden="true"]') &&
    !el.parentElement.closest('svg') && el.clientWidth>=100 && el.clientHeight>=55 && visible(el));
  const models=[];
  let pairedBars;
  for(const el of images){
    const r=el.getBoundingClientRect();
    const shapes=el.querySelectorAll('rect,text,path,line,polyline,polygon,ellipse,circle,image,foreignObject,use');
    if(shapes.length>3000)continue;
    const marks=Array.from(shapes).filter(e=>!e.closest('defs,marker,clipPath,pattern,mask')&&visible(e))
      .map(e=>({e,b:e.getBoundingClientRect()})).filter(({b})=>b.width+b.height>2);
    if(el.localName==='svg'&&marks.length<3)continue;
    const edges=marks.length?marks.map(m=>m.b):[r];
    const extent=(start,end)=>Math.max(0,Math.min(r[end],Math.max(...edges.map(b=>b[end])))-Math.max(r[start],Math.min(...edges.map(b=>b[start]))));
    const w=extent('left','right'),h=extent('top','bottom');
    if(w<2||h<2)continue;
    const text=marks.filter(m=>m.e.localName==='text'&&m.e.textContent.trim()).map(m=>m.b.height).sort((a,b)=>a-b);
    // A repeated array of equal-sized marks can be embedded in an entirely
    // different wrapper. Check the actual lattice, not its color or DOM id.
    const groups=new Map();
    for(const {e,b} of marks){
      if(!['rect','circle'].includes(e.localName)||Math.min(b.width,b.height)<4)continue;
      const key=e.localName+':'+Math.round(b.width)+'/'+Math.round(b.height);
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(b);
    }
    let grid;
    for(const cells of groups.values()){
      if(cells.length<16)continue;
      const xs=new Set(cells.map(b=>Math.round(b.x))),ys=new Set(cells.map(b=>Math.round(b.y)));
      if(xs.size>=3&&ys.size>=3&&xs.size*ys.size===cells.length &&
        new Set(cells.map(b=>Math.round(b.x)+','+Math.round(b.y))).size===cells.length)
        grid=xs.size+'x'+ys.size;
    }
    // A pair of bars beside a second illustration. Count only bars rising
    // from a common baseline, never a pair of full-width chart columns.
    const bars=marks.filter(({e,b})=>e.localName==='rect' && b.width>12 && b.height>=1.4*b.width &&
      b.height>innerHeight*.095 && b.width<innerWidth*.115).map(m=>m.b);
    for (const a of bars) for(const b of bars) {
      if(b.left<=a.right || Math.abs(a.bottom-b.bottom)>3 || Math.abs(a.width-b.width)>3)continue;
      if(a.left>innerWidth*.54 && b.right-a.left<innerWidth*.38 &&
        (marks.some(m=>m.b.right<a.left && m.b.width>innerWidth*.14) ||
          images.some(s=>s!==el && s.getBoundingClientRect().right<a.left+10 && s.clientWidth>innerWidth*.25)))
        pairedBars='model-left-bars-right';
    }
    models.push({width:w/innerWidth,height:h/innerHeight,grid,labelHeight:text.length>=3?text[Math.floor(text.length/2)]:undefined});
  }
  // DOM-based models (language boards, type specimens and bundles) can
  // occupy only a fraction of a tall CSS host. Exclude title and notes.
  if(!models.length){
    const marks=Array.from(root.querySelectorAll('.board-art .lv-root *, .board-art .ev-tl-item *, .board-art #model [data-keep-columns]>div, .board-art [data-av-line], .board-art [data-av-line] span, .board-art [data-wcag-specimen], .board-art [data-stick-total] span, .board-art .proof-equation b'))
      .filter(e=>!e.children.length && visible(e) && !e.closest('style,script,svg'))
      .map(e=>e.getBoundingClientRect()).filter(b=>b.width>=3 && b.height>=6);
    if(marks.length){
      const span=(lo,hi)=>Math.max(...marks.map(b=>b[hi]))-Math.min(...marks.map(b=>b[lo]));
      const width=span('left','right')/innerWidth,height=span('top','bottom')/innerHeight;
      return {width,height,small:width<.27&&height<.25 || Math.max(...marks.map(b=>b.height))<11};
    }
    // Free-form CSS drawings and HTML plugin boards have no SVG viewBox.
    // Measure painted primitives and text ranges inside the visual pane.
    // An empty shell or a column of notes is not evidence of an illustration.
    for(const host of root.querySelectorAll('.board-art,.sl-wrap:has(.sl-steps-row .sl-chip + .sl-arrow + .sl-chip),#sim,.h5-sim-pane,.st-hero-proof,.st-canvas,.st-arena,[role="img"],table')){
      if(!visible(host)||host.closest('svg,.st-caption,.st-note,.board-notes'))continue;
      const rects=[],labels=[];
      let painted=0;
      const add=(el,r)=>{
        let left=Math.max(0,r.left),top=Math.max(0,r.top),right=Math.min(innerWidth,r.right),bottom=Math.min(innerHeight,r.bottom);
        for(let p=el.parentElement;p;p=p.parentElement){
          const s=getComputedStyle(p),clip=p.getBoundingClientRect();
          if(s.overflowX!=='visible'){left=Math.max(left,clip.left);right=Math.min(right,clip.right)}
          if(s.overflowY!=='visible'){top=Math.max(top,clip.top);bottom=Math.min(bottom,clip.bottom)}
        }
        if(right-left<3||bottom-top<3)return false;
        rects.push({left,top,right,bottom});
        return true;
      };
      const elements=host.querySelectorAll('*');
      if(elements.length>3000)continue;
      for(const el of elements){
        if(el.closest('svg,style,script,button,aside,.st-caption,.st-note,.board-notes,.h5-title,.h5-notes-pane,[aria-hidden="true"]')||!visible(el))continue;
        const s=getComputedStyle(el),b=el.getBoundingClientRect();
        const colored=c=>c!=='transparent'&&!c.endsWith(', 0)');
        const ink=s.backgroundImage!=='none'||colored(s.backgroundColor)||
          (parseFloat(s.borderTopWidth)>0&&colored(s.borderTopColor));
        if(ink && (el.childElementCount===0 || b.width*b.height<innerWidth*innerHeight*.32) && add(el,b))painted++;
        for(const node of el.childNodes){
          if(node.nodeType!==3||!node.textContent.trim()||!colored(s.color))continue;
          const range=document.createRange();
          range.selectNodeContents(node);
          for(const line of range.getClientRects())if(add(el,line))labels.push(line.height);
        }
      }
      if(painted<2||rects.length<3)continue;
      const span=(lo,hi)=>Math.max(...rects.map(b=>b[hi]))-Math.min(...rects.map(b=>b[lo]));
      labels.sort((a,b)=>a-b);
      models.push({width:span('left','right')/innerWidth,height:span('top','bottom')/innerHeight,
        labelHeight:labels[Math.floor(labels.length/2)]});
      break;
    }
    if(!models.length)return;
  }
  const main=models.sort((a,b)=>b.width*b.height-a.width*a.height)[0];
  const portrait=innerWidth<innerHeight;
  const area=models.reduce((sum,m)=>sum+m.width*m.height,0);
  const tiny=main.labelHeight!=null && main.labelHeight<(portrait?12:10);
  const narrow=!portrait && main.width<.32 && main.height<.43 && area<.12;
  // A wide strip may have no SVG text (arrays, strips, vehicle tracks).
  // Do not penalise multiple illustrations filling the slide together.
  const flat=portrait && area<.21 && (main.height<.205 || (main.height<.265 && (tiny || main.width<.73)));
  const isolated=area<.12 && (!portrait ? main.width<.36 && main.height<.57 : main.width<.52 && main.height<.34);
  const small=(tiny && !!root.querySelector("#lesson-board") && main.labelHeight<11.5) || narrow || isolated || flat || area<(portrait ? .135 : .11)&&(tiny || (main.width<(portrait ? .54 : .34) && main.height<.31));
  return {...main,small,pairedBars,grid:models.find(m=>m.grid)?.grid};
})()`;
