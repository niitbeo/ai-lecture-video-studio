import type { Page } from 'playwright-core';
import type { StepReference } from '@/core/step-response-source';

/** Independent zero-state propagation by the Taylor series of the linear differential equation. */
export async function renderedStepMatches(page:Page,source:StepReference):Promise<boolean> {
  if ('invalid' in source) return false;
  return page.evaluate(({model,tMax})=>{
    const graphs=[...document.querySelectorAll<SVGSVGElement>('svg[data-step-response]')].filter(el=>el.checkVisibility({checkOpacity:true}) && el.getBoundingClientRect().width>40);
    if (graphs.length!==1) return false;
    const graph=graphs[0];
    const caption=[...graph.querySelectorAll('text')].filter(el=>el.checkVisibility({checkOpacity:true})).map(el=>el.textContent).join(' ');
    const labels='kp' in model ? ['P(s) = 1/(s² + 1,6s + 1)', 'D trên đầu ra', 'Kp = '+model.kp, 'Ki = '+model.ki, 'Kd = '+model.kd] :
      ['ζ = '+model.zeta, 'ωn = '+model.wn+' rad/s'];
    if (!labels.every(label=>caption.includes(label))) return false;
    const ticks=(axis:string)=>[...graph.querySelectorAll<SVGTextElement>('[data-step-axis="'+axis+'"]')]
      .filter(el=>el.checkVisibility({checkOpacity:true}))
      .map(el=>({v:Number(el.textContent?.replace(/s$/,'')),p:Number(el.getAttribute(axis))}));
    const xt=ticks('x'),yt=ticks('y');
    if (xt.length!==6 || yt.length<2 || xt[0].v!==0 || yt[0].v!==0) return false;
    const end=xt[5].v;
    if (!(end>0) || (tMax!==undefined && Math.abs(end-tMax)>0.00051*tMax)) return false;
    const path=graph.querySelector<SVGPathElement>('[data-step-curve]');
    if (!path?.checkVisibility({checkOpacity:true}) || getComputedStyle(path).stroke==='none') return false;
    const points=[...(path.getAttribute('d')??'').matchAll(/[ML] ([\d.-]+) ([\d.-]+)/g)];
    if (points.length<201 || points.length>12001) return false;
    const dt=end/(points.length-1);
    const pid='kp' in model;
    const gain=pid?model.kp:model.wn**2;
    const stiffness=pid?1+model.kp:gain;
    const damping=pid?1.6+model.kd:2*model.zeta*model.wn;
    const ki=pid?model.ki:0;
    let y=0,v=0,integral=0;
    // First terms include the constant unit-step forcing. Higher terms have no forcing.
    for(const [i,m] of points.entries()) {
      const expectedX=xt[0].p+(xt[5].p-xt[0].p)*i/(points.length-1);
      const expectedY=yt[0].p-3+(yt[1].p-yt[0].p)*y/(yt[1].v-yt[0].v);
      if(!Number.isFinite(expectedY) || Math.abs(+m[1]-expectedX)>.13 || Math.abs(+m[2]-expectedY)>.3)return false;
      let dy=dt*v,dv=dt*(gain-stiffness*y-damping*v+ki*integral),di=dt*(1-y);
      for(let j=1;j<=10;j++) {
        y+=dy; v+=dv; integral+=di;
        const h=dt/(j+1);
        [dy,dv,di]=[h*dv,h*(-stiffness*dy-damping*dv+ki*di),-h*dy];
      }
    }
    return true;
  },source);
}
