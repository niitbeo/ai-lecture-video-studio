import type {Page} from 'playwright-core';
import type {TimingReference} from '@/core/wave-timing-source';

export async function renderedTimingMatches(page:Page, source:TimingReference):Promise<boolean> {
  if ('invalid' in source) return false;
  return page.evaluate(lanes=>{
    const candidates = [...document.querySelectorAll<SVGSVGElement>('svg')].filter(svg=>
      svg.querySelector(':scope > g[data-wave-lane]') && svg.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}) &&
      svg.getBoundingClientRect().width>30 && svg.getBoundingClientRect().height>30);
    if (candidates.length !== 1) return false;
    const svg = candidates[0];
    const rows = [...svg.querySelectorAll<SVGGElement>(':scope > g[data-wave-lane]')];
    const grid = [...svg.querySelectorAll<SVGLineElement>(':scope > line[stroke-dasharray]')];
    if (rows.length !== lanes.length || grid.length < 2) return false;
    const origin = grid[0].x1.baseVal.value;
    const width = grid[1].x1.baseVal.value - origin;
    if (!(width > 0)) return false;
    const full = (el:Element)=>{
      const label=el.textContent ?? '';
      if (!el.getAttribute('data-wave-ref')) return label;
      const entry=[...svg.querySelectorAll(':scope > text[data-wave-legend]')].find(e=>e.textContent?.startsWith(label+' '));
      return entry?.textContent?.slice(label.length+1) ?? label;
    };
    return lanes.every((lane,r)=>{
      const row=rows[r], name=row.previousElementSibling;
      if (!name || full(name)!==lane.name || !name.checkVisibility() || !row.checkVisibility({checkOpacity:true})) return false;
      const shapes=[...row.querySelectorAll<SVGGeometryElement>('path,line,polygon')].filter(el=>el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}));
      const rowLabels=[...row.querySelectorAll('text')].filter(el=>el.checkVisibility()).map(el=>({text:full(el),x:Number(el.getAttribute('x'))}));
      // This renderer places the lane baseline four units above the centered name.
      const mid=Number(name.getAttribute('y'))-4;
      const high=mid-13, low=mid+13;
      const at=(x:number,y:number)=>new DOMPoint(origin+x*width*lane.period,y);
      const clockMarkers=shapes.filter(s=>s.tagName==='polygon' && (s as SVGPolygonElement).points.length===3) as SVGPolygonElement[];
      const labels:{text:string;x:number}[]=[];
      let symbol='', dataIndex=0, edge=0;
      for(let i=0;i<lane.wave.length;i++){
        const ch=lane.wave[i];
        if(ch!=='.'){
          symbol=ch;
          let span=1;
          while(lane.wave[i+span]==='.')span++;
          const x=at(i+span/2,mid).x;
          if(ch==='x') labels.push({text:'X',x});
          if(/[=2-9]/.test(ch)){
            const label=lane.data[dataIndex++] ?? '';
            if(label)labels.push({text:label,x});
          }
        }
        if(symbol==='P'||symbol==='N'){
          const points=clockMarkers[edge++]?.points;
          if(!points || Math.abs(points[0].x-at(i,0).x)>.01 ||
             Math.sign(points[1].y-points[0].y)!==(symbol==='P'?1:-1))return false;
        }
        for(const offset of [.25,.75]){
          const bit=symbol==='0'?0:symbol==='1'?1:/[pP]/.test(symbol)?Number(offset<.5):/[nN]/.test(symbol)?Number(offset>=.5):undefined;
          if(bit!==undefined){
            const wires=shapes.filter(s=>s.tagName==='path'||s.tagName==='line');
            if(!wires.some(s=>s.isPointInStroke(at(i+offset,bit?high:low))) ||
                wires.some(s=>s.isPointInStroke(at(i+offset,bit?low:high))))return false;
          }else if(symbol.toLowerCase()==='z'){
            if(!shapes.some(s=>s.tagName==='line' && s.hasAttribute('stroke-dasharray') &&
              Number(s.getAttribute('y1'))===mid && at(i+offset,0).x>=Number(s.getAttribute('x1')) && at(i+offset,0).x<=Number(s.getAttribute('x2'))))return false;
          }else if(!shapes.some(s=>s.tagName==='polygon' && (s as SVGPolygonElement).points.length===6 && s.isPointInFill(at(i+offset,mid))))return false;
        }
      }
      const end=origin+lane.wave.length*lane.period*width;
      const drawnEnd=Math.max(...shapes.map(s=>s.getBBox().x+s.getBBox().width));
      return Math.abs(drawnEnd-end)<.05 && edge===clockMarkers.length && rowLabels.length===labels.length && rowLabels.every((label,i)=>label.text===labels[i].text && Math.abs(label.x-labels[i].x)<.05);
    });
  },source.lanes);
}
