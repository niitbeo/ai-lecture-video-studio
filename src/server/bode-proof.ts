import {splitVietnameseCaptions} from '@/core/video-dsl';
import type {Page} from 'playwright-core';
import {bodeInspectionPhrase, type BodeReference} from '@/core/bode-source';

export async function renderedBodeMatches(page:Page, source:BodeReference):Promise<boolean>{
  if('invalid' in source)return false;
  return page.evaluate(({wn,k,zeta})=>{
    const diagrams=[...document.querySelectorAll<SVGSVGElement>('svg[data-bode-plot]')].filter(el=>el.checkVisibility({checkOpacity:true}) && el.getBoundingClientRect().width>40);
    if(diagrams.length!==1)return false;
    const svg=diagrams[0];
    const scale=(axis:string)=>{
      const labels=[...svg.querySelectorAll<SVGTextElement>('[data-bode-tick="'+axis+'"]')];
      const points=labels.map(el=>[Number(el.textContent?.replace('°','')),Number(el.getAttribute('y'))]);
      if(points.length!==3 || !labels.every(el=>el.checkVisibility({checkOpacity:true})))return;
      const [a,,b]=points;
      if(!(b[0]>a[0]) || !(b[1]<a[1]))return;
      return (v:number)=>a[1]+(v-a[0])*(b[1]-a[1])/(b[0]-a[0]);
    };
    const dbY=scale('db'), phaseY=scale('phase');
    if(!dbY||!phaseY)return false;
    const ticks=[...svg.querySelectorAll<SVGTextElement>('[data-bode-frequency]')];
    if(ticks.length!==3 || !ticks.every((t,i)=>t.checkVisibility() && Math.abs(Number(t.textContent)/(wn*10**(i-1))-1)<0.00006))return false;
    const left=Number(ticks[0].getAttribute('x')),right=Number(ticks[2].getAttribute('x'));
    if(right<=left)return false;
    for(const axis of ['db','phase']){
      const path=svg.querySelector<SVGPathElement>('[data-bode-curve="'+axis+'"]');
      const points=[...(path?.getAttribute('d') ?? '').matchAll(/([ML])([\d.-]+) ([\d.-]+)/g)];
      if(!k){
        if(path || !svg.textContent?.includes(axis==='db'?'−∞ dB':'Pha không xác định'))return false;
        continue;
      }
      if(!path || !path.checkVisibility({checkOpacity:true}) || getComputedStyle(path).stroke==='none')return false;
      let count=0,move=true;
      for(let i=0;i<=120;i++) {
        if(i===60 && zeta===0){move=true;continue;}
        const r=10**((i-60)/60), a=1-r*r,b=2*zeta*r;
        const db=20*Math.log10(Math.abs(k))-20*Math.log10(Math.hypot(a,b));
        const phase=(k<0?180:0)-Math.atan2(b,a)*180/Math.PI;
        const y=axis==='db'?dbY(db):phaseY(phase);
        const p=points[count++];
        if(!p || p[1] !== (move?'M':'L') || Math.abs(+p[2]-(left+(right-left)*i/120))>.01 || Math.abs(+p[3]-y)>.01)return false;
        move=false;
      }
      if(count!==points.length)return false;
    }
    return true;
  },source);
}

export async function bodeCursorMatchesSpeech(page:Page,source:BodeReference,narration:string,duration:number):Promise<boolean>{
  if('invalid' in source)return false;
  const cues=splitVietnameseCaptions('bode',narration,0,duration);
  const text=cues.map(c=>c.text.trim()).join(' ');
  const phrase=bodeInspectionPhrase(text);
  if(!phrase)return true;
  const start=text.indexOf(phrase);
  let offset=0;
  const selected=cues.filter(c=>{
    const begin=offset;offset+=c.text.trim().length+1;
    return offset-1>start && begin<start+phrase.length;
  });
  if(!selected.length)return false;
  for(const fraction of [.1,.5,.9]){
    const from=selected[0].startMs,to=selected[selected.length-1].endMs;
    const ok=await page.evaluate(async({p,wn})=>{
      (window as unknown as {__seek:(p:number)=>void}).__seek(p);
      await new Promise<void>(r=>requestAnimationFrame(()=>r()));
      const svg=document.querySelector('svg[data-bode-plot]');
      const label=svg?.querySelector('[data-bode-readout]');
      const frequency=Number(label?.textContent?.match(/ω=([^ ]+) rad\/s/)?.[1]);
      const mid=Number(svg?.querySelector('[data-bode-frequency="60"]')?.getAttribute('x'));
      const cursors=svg?.querySelectorAll('line[data-bode-cursor]');
      return !!label?.checkVisibility({checkOpacity:true}) && Math.abs(frequency/wn-1)<.00006 && cursors?.length===2 &&
        [...cursors].every(c=>Math.abs(Number(c.getAttribute('x1'))-mid)<.01);
    },{p:(from+(to-from)*fraction)/duration,wn:source.wn});
    if(!ok)return false;
  }
  return true;
}
