// Read the visible drawing after seek. These are review candidates, not
// automatic grounds to reject the same concept or tool in another scene.
export function diagramPatterns() {
  const root=document.querySelector('.h5-body');
  const patterns=new Set<string>();
  if(!root)return [];
  function visible(el:Element) {
    return !el.closest('defs,marker,clipPath,mask,pattern') &&
      el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true});
  }
  if(Array.from(root.querySelectorAll('.av-gutter')).filter(visible).length>=3)
    patterns.add('code-stepper');
  for(const svg of root.querySelectorAll('svg')){
    const box=svg.getBoundingClientRect();
    if(!visible(svg)||box.width<innerWidth*.22||box.height<innerHeight*.12)continue;
    function shapes(selector:string) {
      return Array.from(svg.querySelectorAll(selector)).filter(visible).map(el=>{
        const r=el.getBoundingClientRect();
        return {x:(r.x+r.width/2-box.x)/box.width,y:(r.y+r.height/2-box.y)/box.height,
          w:r.width/box.width,h:r.height/box.height,bottom:(r.bottom-box.y)/box.height};
      });
    }
    const cells=shapes('rect').filter(a=>a.w>.04&&a.h>.035);
    for(const a of cells) {
      const column=cells.filter(b=>Math.abs(b.x-a.x)<.02&&
        Math.abs(b.w/a.w-1)<.08&&Math.abs(b.h/a.h-1)<.08);
      // Count positions, not the number of overlay/highlight elements.
      if(new Set(column.map(b=>Math.round(b.y*30))).size>=4)
        patterns.add('vertical-stack');
      if(a.h>.15 && a.w<.35 && cells.some(b=>b.h>.12&&
        Math.abs(b.w/a.w-1)<.12&&Math.abs(b.h-a.h)>.045&&
        Math.abs(b.bottom-a.bottom)<.02&&Math.abs(b.x-a.x)>a.w))
        patterns.add('vertical-bars');
    }
    const dots=shapes('circle,ellipse').filter(a=>a.w>.045&&a.h>.05);
    if(dots.length===3 && dots.some(c=>{
      const [a,b]=dots.filter(el=>el!==c);
      return Math.abs(a.x-b.x)<.09&&Math.abs(a.x-c.x)>.18 &&
        c.y>Math.min(a.y,b.y)+.08&&c.y<Math.max(a.y,b.y)-.08;
    }))patterns.add('two-way-fork');
  }
  return [...patterns].sort();
}
