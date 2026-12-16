import type {Page} from 'playwright-core';
import type {ZoningReference} from '@/core/zoning-source';

export async function renderedZoningMatches(page:Page,ref:ZoningReference) {
  if(ref.error)return false;
  return page.evaluate(data=>{
    const diagrams=[...document.querySelectorAll<HTMLElement>('[data-vendor-viz="urban-zoning"]')];
    if(!diagrams.length)return false;
    const eq=(a:number,b:number)=>Number.isFinite(a) && Math.abs(a-b)<=Math.max(Math.abs(b)*1e-9,1e-10);
    const number=(s:string)=>Number(s.trim().replace(',','.'));
    return diagrams.every(diagram=>{
      const svg=diagram.querySelector('svg');
      if(!svg?.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))return false;
      const rings=[...svg.querySelectorAll<SVGCircleElement>('circle[data-zoning-ring]')];
      const labels=[...diagram.querySelectorAll<HTMLElement>('[data-zoning-minutes]')];
      if(rings.length!==data.minutes.length||labels.length!==rings.length)return false;
      const max=Math.max(...data.minutes);
      const rMax=Math.max(...rings.map(r=>r.r.baseVal.value));
      if(max>0 && rMax<=0)return false;
      const metrics=[...diagram.querySelectorAll<HTMLElement>('.zoning-facts > p')]
        .filter(el=>el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})).map(p=>p.innerText);
      const matches=(label:string,expected:number|undefined)=>{
        const line=metrics.find(s=>s.startsWith(label));
        if(expected===undefined)return !line;
        return !!line && eq(number((line.split('·')[1]??'').replace(/%|km\/h/g,'')),expected);
      };
      if(!matches('Hệ số sử dụng đất',data.far)||!matches('Vận tốc giả định',data.speed)||
        !matches('Mật độ xây dựng',data.maximumDensity?undefined:data.density)||
        !matches('Mật độ tối đa',data.maximumDensity?data.density:undefined))return false;
      const zones=[...diagram.querySelectorAll('.zoning-legend > p')].map(el=>el.textContent);
      if(JSON.stringify(zones)!==JSON.stringify((data.zones??[]).map((z,i)=>(i+1)+'. '+z)))return false;
      return rings.every((r,i)=>{
        const minute=data.minutes[i],t=labels[i].querySelector('span')?.textContent??'';
        const dist=labels[i].querySelector('strong')?.textContent;
        return r.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}) &&
          (max===0?r.r.baseVal.value===0:Math.abs(r.r.baseVal.value/rMax-minute/max)<.0001) &&
          t.endsWith(' phút') && eq(number(t.slice(0,-5)),minute) &&
          (data.speed===undefined ? dist===undefined : !!dist?.endsWith(' m') && eq(number(dist.slice(0,-2)),minute*data.speed*1000/60));
      });
    });
  },ref);
}

export async function zoningCursorFollowsSpeech(page:Page,anchors:{phrase:string;progress:number}[]) {
  if(!anchors.length)return true;
  return page.evaluate(points=>{
    const frame=window as unknown as {
      __seek?:(p:number)=>void;
      LectureTiming?:{phraseWindow:(s:string)=>{start:number;end:number}|undefined}
    };
    if(!frame.__seek || !frame.LectureTiming)return false;
    try{
      for(const point of points){
        const cue=frame.LectureTiming.phraseWindow(point.phrase);
        if(!cue)continue; // The same words may occur in more than one sentence.
        frame.__seek(cue.start);
        const diagrams=[...document.querySelectorAll('[data-vendor-viz="urban-zoning"]')];
        if(!diagrams.length)return false;
        for(const diagram of diagrams){
          const rings=[...diagram.querySelectorAll<SVGCircleElement>('circle[data-zoning-ring]')];
          const cursor=diagram.querySelector<SVGCircleElement>('[data-zoning-traveler]');
          const radius=Math.max(...rings.map(c=>c.r.baseVal.value));
          if(!cursor || !radius || !rings[0] || !cursor.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))return false;
          const distance=Math.hypot(cursor.cx.baseVal.value-rings[0].cx.baseVal.value,cursor.cy.baseVal.value-rings[0].cy.baseVal.value);
          if(Math.abs(distance/radius-point.progress)>.015)return false;
        }
      }
      return true;
    }finally{frame.__seek(.76);}
  },anchors);
}
