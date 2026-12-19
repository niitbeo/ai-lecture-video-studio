// Shared by the real Chrome generation gate and offline LMS verification.
// This function is serialized into the browser. Keep it self contained.
export async function sampleMotionEvidence(){
  const api=window as unknown as {__seek:(p:number)=>void};
  const frames=[];
  for(const phase of [.1,.25,.42,.55,.7,.86,.98,.42]){
    api.__seek?.(phase);
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    const root=document.querySelector('.h5-body')||document.body;
    const labels=[];
    for(const el of root.querySelectorAll('svg text')){
      if(el.closest('defs,pattern,clipPath,mask,marker,.katex'))continue;
      const b=el.getBoundingClientRect(),text=el.textContent?.trim();
      if(!text || b.width<3 || b.height<5 || !el.checkVisibility({opacityProperty:true,visibilityProperty:true}))continue;
      let opacity=1;
      for(let p:Element|null=el;p;p=p.parentElement)opacity*=Number(getComputedStyle(p).opacity);
      if(opacity<.45 || b.bottom<=0 || b.top>=innerHeight || b.right<=0 || b.left>=innerWidth)continue;
      labels.push({text,b,kind:'svg'});
        if(labels.length>600)throw Error('Too many labels to audit');
    }
    // Range rectangles follow wrapping and CSS transforms. Compare each
    // visible fragment against *other* regions, never a token's own backing.
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    const range=document.createRange();
    for(let node=walker.nextNode();node;node=walker.nextNode()){
      const el=node.parentElement,text=node.textContent?.trim();
      if(!text || !el || el.closest('svg,script,style,template,.katex,[hidden]'))continue;
      const region=el.closest('.board-notes,.board-art');
      if(!region||!el.checkVisibility({opacityProperty:true,visibilityProperty:true}))continue;
      let opacity=1;
      for(let p:Element|null=el;p;p=p.parentElement)opacity*=Number(getComputedStyle(p).opacity);
      if(opacity<.45)continue;
      range.selectNodeContents(node);
      for(const b of range.getClientRects()){
        if(b.width<4||b.height<6||b.bottom<0||b.top>innerHeight)continue;
        labels.push({text,b,kind:region.classList.contains('board-notes')?'note':'art'});
        if(labels.length>600)throw Error('Too many labels to audit');
      }
    }
    const clashes=[];
    for(let j=0;j<labels.length;j++)for(let k=0;k<j;k++){
      const left=labels[j].kind,right=labels[k].kind;
      if(left===right && left!=='svg')continue;
      const {text:x,b:a}=labels[j],{text:y,b}=labels[k];
      const w=Math.min(a.right,b.right)-Math.max(a.left,b.left);
      const h=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);
      // Ignore outlines painted behind an identical label.
      if((x!==y || left!==right) && w>Math.min(a.width,b.width)*.16 && h>Math.min(a.height,b.height)*.33)
        clashes.push([x,y,Math.round(w),Math.round(h)]);
    }
    const shown=labels.filter(l=>l.kind==="svg").map(l=>l.text);
    const emptyBalance=shown.includes('Bên trái') && shown.includes('Bên phải') &&
      Array.from(root.querySelectorAll('svg')).some(el=>el.textContent?.trim()==='Bên tráiBên phải');
    // Collect sibling readouts only. Keep units and labels, not arbitrary page text.
    const readouts=[];
    for(const group of root.querySelectorAll('div,section,aside,ul')){
      if(group.children.length<3 || group.children.length>12)continue;
      const values=[];
      for(const child of group.children){
        if(!(child instanceof HTMLElement) || child.querySelector('svg,canvas') ||
          !child.checkVisibility({opacityProperty:true,visibilityProperty:true}))continue;
        const b=child.getBoundingClientRect();
        if(b.width<3 || b.height<5 || b.bottom<=0 || b.top>=innerHeight || b.right<=0 || b.left>=innerWidth)continue;
        const m=child.innerText.trim().match(/^([^:=\n]{1,32})\s*[:=]\s*([+\-−]?\d+(?:[.,]\d+)?)\s*([\p{L}%°Ω/²³·]{1,12})$/u);
        if(m)values.push({label:m[1].trim(),value:Number(m[2].replace(',','.').replace('−','-')),unit:m[3]});
      }
      for(const unit of new Set(values.map(v=>v.unit))){
        const same=values.filter(v=>v.unit===unit);
        if(same.length===3 && new Set(same.map(x=>x.label)).size===3)readouts.push(same);
      }
    }
    frames.push({phase,count:labels.length,clashes,emptyBalance,readouts});
  }
  return frames;
}

type Reading={label:string;value:number;unit:string};
// These relationships are inferred from repeated observations, not a source of truth.
// Never silently change a displayed value or mark a lesson as factually correct.
export function checkDisplayedSums(frames:{phase:number;readouts?:Reading[][]}[]){
  const groups=new Map<string,Map<number,Reading[]>>();
  for(const frame of frames)for(const row of frame.readouts??[]){
    if(row.length!==3 || row.some(x=>!Number.isFinite(x.value) || x.unit!==row[0].unit))continue;
    const key=JSON.stringify([row[0].unit,...row.map(v=>v.label)]);
    if(!groups.has(key))groups.set(key,new Map());
    groups.get(key)!.set(frame.phase,row);
  }
  const conflicts=[];
  for(const series of groups.values()){
    if(series.size<4)continue;
    for(let i=0;i<3;i++){
      const matches=new Set<string>();
      const exceptions=[];
      for(const [phase,row] of series){
        const x=row[(i+1)%3].value,y=row[(i+2)%3].value,z=row[i].value;
        if(Math.abs(x+y-z)<=1e-8*Math.max(1,Math.abs(z)))matches.add(JSON.stringify([x,y,z]));
        else exceptions.push({phase,row,expectedSum:x+y,totalLabel:row[i].label});
      }
      if(matches.size>=3 && exceptions.length>0 && exceptions.length<=series.size/3)
        conflicts.push(...exceptions);
    }
  }
  return conflicts;
}

type Frames=Awaited<ReturnType<typeof sampleMotionEvidence>>;
export function motionConflicts(frames:Frames) {
  const errors=new Map<string,{phase:number;reason:string}>();
  for(const f of frames){
    if(f.emptyBalance && f.phase>=.86)
      errors.set('balance',{phase:f.phase,reason:'Cân còn trống. Thiếu dữ kiện ở hai bên.'});
    for(const [x,y] of f.clashes){
      const key=JSON.stringify([x,y].sort());
      if(!errors.has(key)) errors.set(key,{phase:f.phase,reason:'Nhãn “'+String(x).slice(0,45)+'” đè “'+String(y).slice(0,45)+'”. Tách làn hoặc ẩn nhãn trước khi nhập vật.'});
    }
  }
  for(const c of checkDisplayedSums(frames)){
    errors.set(c.totalLabel,{phase:c.phase,reason:'Kiểm tra tính nhất quán của '+c.row.map(v=>v.label+'='+v.value+' '+v.unit).join(', ')+'. Đối chiếu dữ kiện và làm tròn từ cùng trạng thái.'});
  }
  return [...errors.values()].slice(0,4);
}
