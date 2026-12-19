import type {RelationSource} from '@/core/relation-flow-source';

/** Check the painted start and end against visible boxes; node IDs can be unrelated to the source labels. */
export function relationsMatch(ref:RelationSource):boolean {
  if ('invalid' in ref) return false;
  function visible(el:Element) {
    const r=el.getBoundingClientRect();
    return el.checkVisibility({opacityProperty:true,visibilityProperty:true}) &&
      r.right>=0 && r.bottom>=0 && r.left<=innerWidth && r.top<=innerHeight;
  }
  function read(parent:Element,role:string) {
    const lines=Array.from(parent.querySelectorAll('[data-relation-text="'+role+'"]'));
    return lines.every(visible)?lines.map(t=>t.textContent || ''):[];
  }
  function spells(lines:string[],label:string) {
    let rest=label.trim().replace(/\s+/g,' ').normalize('NFC');
    for (const line of lines) {
      const printed=line.normalize('NFC');
      if (!rest.startsWith(printed)) return false;
      rest=rest.slice(printed.length).trimStart();
    }
    return !rest;
  }
  return Array.from(document.querySelectorAll<SVGSVGElement>('svg[data-vendor-viz=metaphor]')).some(svg=>{
    if (!visible(svg)) return false;
    const boxes=Array.from(svg.querySelectorAll('[data-relation-node]'),group=>{
      const rect=group.querySelector('rect')?.getBoundingClientRect();
      const lines=read(group,'title');
      const titles=ref.nodes.filter(label=>spells(lines,label));
      const fits=rect && Array.from(group.querySelectorAll('[data-relation-text=title]')).every(line=>{
        const b=line.getBoundingClientRect();
        return b.left>=rect.left-1 && b.top>=rect.top-1 && b.right<=rect.right+1 && b.bottom<=rect.bottom+1;
      });
      return {rect,label:fits && visible(group) && titles.length===1?titles[0]:null};
    });
    if (boxes.length!==ref.nodes.length || ref.nodes.some(n=>boxes.filter(b=>b.label===n).length!==1)) return false;
    const at=(pt:DOMPoint)=>boxes.filter(({rect:r})=>r && pt.x>=r.left-2 && pt.x<=r.right+2 &&
      pt.y>=r.top-2 && pt.y<=r.bottom+2 && Math.min(Math.abs(pt.x-r.left),Math.abs(pt.x-r.right),Math.abs(pt.y-r.top),Math.abs(pt.y-r.bottom))<=2);
    const paths=Array.from(svg.querySelectorAll<SVGPathElement>('path[marker-end]'));
    if (paths.length!==ref.edges.length) return false;
    const remaining=ref.edges.slice();
    return paths.every((path,i)=>{
      const c=getComputedStyle(path),ctm=path.getScreenCTM(),len=path.getTotalLength();
      const id=c.markerEnd.match(/#([^)"']+)/)?.[1];
      const marker=id && document.getElementById(id);
      if (!ctm || !len || !visible(path) || c.stroke==='none' || !marker || !svg.contains(marker) ||
          !marker.querySelector('path') || !marker.getAttribute('orient')?.startsWith('auto') || Math.abs(parseFloat(c.strokeDashoffset))>1) return false;
      // The player retracts the shaft to the base of the marker. Transform
      // the painted tip along its final tangent before checking the target.
      const tip=path.getPointAtLength(len);
      if(marker instanceof SVGMarkerElement && marker.hasAttribute('data-alv-base-marker')){
        const vb=marker.viewBox.baseVal, shape=marker.querySelector('path')!;
        const head=shape.getBBox();
        const unit=marker.getAttribute('markerUnits')==='userSpaceOnUse'?1:parseFloat(c.strokeWidth);
        const scale=unit*Math.min(marker.markerWidth.baseVal.value/vb.width,marker.markerHeight.baseVal.value/vb.height);
        const advance=scale*(head.x+head.width-marker.refX.baseVal.value);
        const back=path.getPointAtLength(Math.max(0,len-.5));
        const angle=Math.atan2(tip.y-back.y,tip.x-back.x);
        if(!Number.isFinite(advance) || advance<0)return false;
        tip.x+=advance*Math.cos(angle);
        tip.y+=advance*Math.sin(angle);
      }
      const from=at(path.getPointAtLength(0).matrixTransform(ctm)),to=at(tip.matrixTransform(ctm));
      const pill=svg.querySelector('[data-relation-label="'+i+'"]');
      const lines=pill?read(pill,'edge'):[];
      const index=remaining.findIndex(e=>from.length===1 && e.from===from[0].label && to.length===1 && e.to===to[0].label && spells(lines,e.label));
      if (index<0) return false;
      remaining.splice(index,1);
      return true;
    });
  });
}
