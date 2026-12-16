import type {CashflowReference} from '@/core/cashflow-source';

/** Browser-side check of the actual printed answers and signed lengths of both series. */
export function cashflowMatches(ref:CashflowReference):boolean {
  if('invalid' in ref)return false;
  const visible=(el:Element|null)=>!!el && el.checkVisibility({opacityProperty:true,visibilityProperty:true});
  const n=(el:Element,attr:string)=>Number(el.getAttribute(attr));
  const close=(a:number,b:number)=>Number.isFinite(a)&&Math.abs(a-b)<.25;
  return Array.from(document.querySelectorAll<SVGSVGElement>('svg[data-cashflow-plot]')).some(svg=>{
    if(!visible(svg))return false;
    const tx=(sel:string)=>{const el=svg.querySelector(sel);return visible(el)?el?.textContent?.trim():undefined;};
    const money=ref.npv.toFixed(2)+(ref.unit?' '+ref.unit:'');
    if(tx('[data-cashflow-result=npv]')!==((ref.npv>0?'+':'')+money) ||
      tx('[data-cashflow-result=irr]')!==(ref.irrPct===null?'Chưa xác định':ref.irrPct.toFixed(2)+'%') ||
      tx('[data-cashflow-result=payback]')!==(ref.paybackPeriod!==null?'Kỳ '+ref.paybackPeriod:ref.cashflows[0]<0?'Chưa hoàn vốn':'—'))return false;
    if(!tx('[data-cashflow-rate]')?.endsWith('r = '+Number(ref.ratePct.toPrecision(8))+'%'))return false;
    const groups=Array.from(svg.querySelectorAll('g[data-cashflow-period]'));
    const axis=svg.querySelector('[data-cashflow-axis]');
    if(groups.length!==ref.cashflows.length || !axis || !visible(axis))return false;
    const toAxis=(el:SVGGraphicsElement,x:number,y:number)=>{
      const relative=(axis as SVGGraphicsElement).getScreenCTM()!.inverse().multiply(el.getScreenCTM()!);
      return new DOMPoint(x,y).matrixTransform(relative);
    };
    const base=n(axis,'y1'),bars:Array<{size:number;amount:number}>=[];
    let previous=-Infinity;
    for(let i=0;i<groups.length;i++){
      const g=groups[i], cf=ref.cashflows[i];
      if(!visible(g) || tx('[data-cashflow-period="'+i+'"] text')!==((cf>0?'+':'')+String(cf)) ||
        tx('[data-cashflow-tick="'+i+'"]')!=='Kỳ '+i)return false;
      for(const [key,amount] of [['cf',cf],['pv',ref.pvs[i]]] as const){
        const el=g.querySelector<SVGRectElement>('rect[data-cashflow-bar="'+key+'"]');
        if(!el || !visible(el) || getComputedStyle(el).fill==='none')return false;
        const start=toAxis(el,n(el,'x'),n(el,'y'));
        const end=toAxis(el,n(el,'x')+n(el,'width'),n(el,'y')+n(el,'height'));
        const x=start.x,y=start.y,w=end.x-x,h=end.y-y;
        if(w<=0 || x<previous-.15 || x<n(axis,'x1')-.15 || x+w>n(axis,'x2')+.15)return false;
        previous=x+w;
        if(!close(amount>0?y+h:y,base) || y<0 || y+h>svg.viewBox.baseVal.height || h<0 || (amount===0 && h!==0))return false;
        bars.push({size:h,amount:Math.abs(amount)});
      }
    }
    const largest=bars.reduce((m,v)=>m.amount>v.amount?m:v);
    if(!largest.amount)return bars.every(b=>!b.size);
    const scale=largest.size/largest.amount;
    // A collapsed chart with plausible labels cannot demonstrate the amounts.
    return largest.size>8 && bars.every(b=>close(b.size,b.amount*scale));
  });
}
