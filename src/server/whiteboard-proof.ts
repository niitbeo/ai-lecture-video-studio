import type {WhiteboardReference} from '@/core/whiteboard-source';

/** Runs in the verifier page. Read actual text, node bounds, stroke geometry and arrowheads. */
export function whiteboardMatches(ref:WhiteboardReference):boolean {
  const candidates=document.querySelectorAll<SVGSVGElement>('svg[data-vendor-viz="whiteboard-'+ref.kind+'"]');
  return Array.from(candidates).some(svg=>{
    const screen=(path:SVGPathElement,length:number)=>path.getPointAtLength(length).matrixTransform(path.getScreenCTM()!);
    const visible=(el:Element)=>el.checkVisibility({opacityProperty:true,visibilityProperty:true});
    const frame=svg.getBoundingClientRect();
    if(!visible(svg) || frame.right<=0 || frame.bottom<=0 || frame.left>=innerWidth || frame.top>=innerHeight)return false;
    const nodes=Array.from(svg.querySelectorAll('g[data-board-node]'),group=>{
      const lines=Array.from(group.querySelectorAll('[data-board-label] text'));
      const rect=group.querySelector('rect')?.getBoundingClientRect();
      return {lines:lines.map(t=>t.textContent??''),rect,visible:visible(group) && lines.length>0 && lines.every(t=>{
        const b=t.getBoundingClientRect();
        return visible(t) && b.width>0 && b.height>0 && rect && b.left>=rect.left-2 && b.right<=rect.right+2 && b.top>=rect.top-2 && b.bottom<=rect.bottom+2;
      })};
    });
    // Long identifiers may be visually split within a word. Preserve all original characters.
    function matches(lines:string[], label:string) {
      let rest=label.normalize('NFC').trim().replace(/\s+/g,' ');
      for(const line of lines) {
        const printed=line.normalize('NFC');
        if(!rest.startsWith(printed))return false;
        rest=rest.slice(printed.length).trimStart();
      }
      return !rest;
    }
    if(nodes.length!==ref.labels.length || !ref.labels.every(s=>nodes.filter(n=>n.visible && matches(n.lines,s)).length===1))return false;
    const boxAt=(point:DOMPoint)=>{
      const near=nodes.filter(n=>{
        const r=n.rect;
        if(!r || r.width<1 || r.height<1)return false;
        return point.x>=r.left-2 && point.x<=r.right+2 && point.y>=r.top-2 && point.y<=r.bottom+2 &&
          Math.min(Math.abs(point.x-r.left),Math.abs(point.x-r.right),Math.abs(point.y-r.top),Math.abs(point.y-r.bottom))<=2;
      });
      return near.length===1?ref.labels.find(s=>matches(near[0].lines,s)):undefined;
    };
    const edges=Array.from(svg.querySelectorAll<SVGPathElement>('path[data-board-from]'));
    if(edges.length!==ref.edges.length)return false;
    const remaining=ref.edges.map(pair=>JSON.stringify(pair));
    return edges.every(edge=>{
      const head=edge.nextElementSibling;
      if(!(head instanceof SVGPathElement) || !visible(edge) || !visible(head))return false;
      const length=edge.getTotalLength(), hlen=head.getTotalLength();
      if(!length || !hlen || [edge,head].some(p=>{
        const style=getComputedStyle(p);
        return style.stroke==='none' || Number(style.strokeOpacity)<.4 || Math.abs(parseFloat(style.strokeDashoffset))>1;
      }))return false;
      const start=screen(edge,0),end=screen(edge,length),tip=screen(head,hlen/2);
      if(Math.hypot(tip.x-end.x,tip.y-end.y)>1.5)return false;
      const prev=screen(edge,Math.max(0,length-.5)),a=screen(head,0),b=screen(head,hlen);
      const dx=end.x-prev.x,dy=end.y-prev.y, hx=tip.x-(a.x+b.x)/2,hy=tip.y-(a.y+b.y)/2;
      if(dx*hx+dy*hy < .97*Math.hypot(dx,dy)*Math.hypot(hx,hy))return false;
      const i=remaining.indexOf(JSON.stringify([boxAt(start),boxAt(end)]));
      if(i<0)return false;
      remaining.splice(i,1);return true;
    });
  });
}
