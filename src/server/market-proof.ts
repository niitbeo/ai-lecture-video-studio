import type {MarketSource} from '@/core/market-source';

/** Runs in the browser against painted geometry and the source, independently of plugin state. */
export function marketMatches(ref:MarketSource):boolean {
  if('invalid' in ref)return false;
  const rows=ref.schedule.slice().sort((a,b)=>a.price-b.price);
  const visible=(el:Element|null|undefined)=>Boolean(el?.checkVisibility({opacityProperty:true,visibilityProperty:true}));
  const format=(n:number)=>n.toLocaleString('vi-VN',{maximumSignificantDigits:10});
  function quantity(price:number,side:'demand'|'supply'){
    const i=rows.findIndex(r=>r.price>=price);
    if(i<0 || price<rows[0].price)return NaN;
    if(rows[i].price===price)return rows[i][side];
    const a=rows[i-1],b=rows[i];
    return ((b.price-price)*a[side]+(price-a.price)*b[side])/(b.price-a.price);
  }
  if(rows.length<2 || rows.some((r,i)=>!Object.values(r).every(n=>Number.isFinite(n)&&n>=0) || i>0 && (r.price===rows[i-1].price || r.demand>rows[i-1].demand || r.supply<rows[i-1].supply)))return false;
  let lo=rows[0].price,hi=rows.at(-1)!.price;
  if(quantity(lo,'demand')<quantity(lo,'supply') || quantity(hi,'demand')>quantity(hi,'supply') || rows.filter(r=>r.demand===r.supply).length>1)return false;
  const exact=rows.find(r=>r.demand===r.supply);
  for(let i=0;i<64 && !exact;i++){
    const p=lo+(hi-lo)/2;
    if(quantity(p,'demand')>quantity(p,'supply'))lo=p;else hi=p;
  }
  const p=exact?.price??(lo+(hi-lo)/2),q=quantity(p,'demand');
  const ceiling=ref.priceCeiling!==undefined, policy=ref.priceCeiling??ref.priceFloor;
  return Array.from(document.querySelectorAll<HTMLElement>('[data-market="schedule"]')).some(host=>{
    const svg=host.querySelector('svg'),axes=svg?.querySelectorAll(':scope > line');
    if(!svg || !axes || axes.length!==2 || !visible(svg))return false;
    const box=svg.getBoundingClientRect();
    if(box.width<20 || box.height<20 || box.right<=0 || box.bottom<=0 || box.left>=innerWidth || box.top>=innerHeight)return false;
    const attr=(el:Element,k:string)=>Number(el.getAttribute(k));
    const ox=attr(axes[0],'x1'),oy=attr(axes[0],'y1');
    const ticks=Array.from(svg.querySelectorAll(':scope > text'));
    const maxQ=Math.max(...rows.flatMap(r=>[r.supply,r.demand])),maxP=rows.at(-1)!.price;
    const qt=ticks.find(t=>t.getAttribute('text-anchor')==='middle' && t.textContent===format(maxQ));
    const pt=ticks.find(t=>t.getAttribute('text-anchor')==='end' && t.textContent===format(maxP));
    if(!visible(qt)||!visible(pt))return false;
    const X=(val:number)=>ox+(attr(qt!,'x')-ox)*val/maxQ;
    const top=attr(axes[1],'y2')+6;
    if(Math.abs(attr(pt!,'y')-top)>12)return false;
    const Y=(val:number)=>oy+(top-oy)*val/maxP;
    const close=(a:number,b:number)=>Math.abs(a-b)<.7;
    for(const side of ['supply','demand'] as const){
      const curve=svg.querySelector<SVGPolylineElement>('[data-market-curve="'+side+'"]');
      if(!curve || !visible(curve) || getComputedStyle(curve).stroke==='none' || Math.abs(parseFloat(getComputedStyle(curve).strokeDashoffset))>1 || curve.points.length!==rows.length)return false;
      if(rows.some((row,i)=>!close(curve.points[i].x,X(row[side])) || !close(curve.points[i].y,Y(row.price))))return false;
    }
    const point=(name:string,price:number,amount:number)=>{
      const el=svg.querySelector('[data-market-point="'+name+'"]');
      return !!el && visible(el) && close(attr(el,'cx'),X(amount)) && close(attr(el,'cy'),Y(price));
    };
    const label=(key:string)=>{const el=host.querySelector('[data-market-label="'+key+'"]');return visible(el)?el?.textContent:undefined;};
    if(!point('equilibrium',p,q) || label('equilibrium')!=='Cân bằng · P* = '+format(p)+' · Q* = '+format(q))return false;
    if(label('axes')!==(ref.xLabel??'Lượng (Q)')+' · '+(ref.yLabel??'Giá (P)'))return false;
    const group=svg.querySelector('[data-market-policy]');
    if(policy===undefined)return !group && !label('policy');
    if(!group || !visible(group) || group.getAttribute('data-market-policy')!==(ceiling?'ceiling':'floor'))return false;
    const line=group.querySelector('line');
    if(!line || !visible(line) || !close(attr(line,'y1'),Y(policy)) || !close(attr(line,'y2'),Y(policy)))return false;
    const supply=quantity(policy,'supply'),demand=quantity(policy,'demand');
    if(!Number.isFinite(supply+demand))return false;
    const gap=ceiling?demand-supply:supply-demand;
    const equal=Math.abs(policy-p)<=Number.EPSILON*8*Math.max(Math.abs(policy),Math.abs(p),Number.MIN_VALUE);
    const binding=!equal && gap>0;
    const outcome=equal?'Tại cân bằng':binding?(ceiling?'Thiếu hụt: ':'Dư thừa: ')+format(gap):'Không ràng buộc';
    return label('policy')===(ceiling?'Giá trần':'Giá sàn')+' = '+format(policy)+' · '+outcome &&
      (binding?point('supply',policy,supply)&&point('demand',policy,demand):!group.querySelector('circle'));
  });
}
