import type {Page} from 'playwright-core';
import {unsupportedParcelClaim,type ParcelReference} from '@/core/parcel-source';

export async function renderedParcelMatches(page:Page, ref:ParcelReference, narration?:string) {
  if(ref.error)return false;
  const visibleText=await page.evaluate(()=>{
    const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
    const lines=[];
    for(let node=walker.nextNode();node;node=walker.nextNode()){
      const parent=node.parentElement;
      if(!parent || parent.closest('script,style,[data-vendor-viz="parcel-setback"]'))continue;
      if(parent.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))lines.push(node.textContent?.trim()??'');
    }
    return lines.join(' ');
  });
  if(unsupportedParcelClaim((narration??'')+'\n'+visibleText,ref))return false;
  return page.evaluate(source=>{
    const diagrams=[...document.querySelectorAll<HTMLElement>('[data-vendor-viz="parcel-setback"]')];
    const close=(a:number,b:number)=>Number.isFinite(a) && Math.abs(a-b)<=Math.max(1e-8,Math.abs(b)*1e-6);
    const visible=(el:Element|null)=>!!el?.checkVisibility({checkOpacity:true,checkVisibilityCSS:true});
    const {lotW:w,lotL:l,builtPct:p,maxDensityPct:cap,frontSetbackM:front,rearSetbackM:rear}=source;
    const area=source.areaTotal??(w!==undefined && l!==undefined?w*l:undefined);
    const expected:Record<string,[number|undefined,string]>={
      area:[area,'m²'],width:[w,'m'],length:[l,'m'],front:[front,'m'],rear:[rear,'m'],
      actual:[p,'%'],limit:[cap,'%'],built:[area!==undefined&&p!==undefined?area*(p/100):undefined,'m²'],
      open:[area!==undefined&&p!==undefined?area*((100-p)/100):undefined,'m²'],
      maxBuilt:[area!==undefined&&cap!==undefined?area*(cap/100):undefined,'m²'],
      minOpen:[area!==undefined&&cap!==undefined?area*((100-cap)/100):undefined,'m²']
    };
    return diagrams.length>0 && diagrams.every(root=>{
      if(!visible(root))return false;
      for(const [key,[n,unit]] of Object.entries(expected)){
        const fields=root.querySelectorAll('[data-parcel-field="'+key+'"]');
        if(n===undefined){if(fields.length)return false;continue;}
        if(fields.length!==1)return false;
        const output=fields[0].querySelector('strong');
        if(!visible(output))return false;
        const value=output!.textContent?.trim()??'';
        if(!value.endsWith(' '+unit)||!close(Number(value.slice(0,-unit.length).trim().replace(',','.')),n))return false;
      }
      const shape=(name:string)=>root.querySelector<SVGRectElement>('[data-parcel-shape="'+name+'"]');
      const lot=shape('lot'),share=shape('share'),scale=shape('scale');
      if(w===undefined||l===undefined){if(lot||shape('front')||shape('rear'))return false;}
      else {
        if(!visible(lot))return false;
        const box=lot!.getBBox();
        if(!(box.width>0&&box.height>0)||!close(box.width/box.height,l/w))return false;
        for(const [side,distance] of [['front',front],['rear',rear]] as const){
          const band=shape(side);
          if(distance===undefined){if(band)return false;continue;}
          if(!band||!visible(band))return false;
          const strip=band.getBBox();
          if(!close(strip.width/box.width,distance/l)||!close(strip.height,box.height)||!close(strip.y,box.y)||
            !close(strip.x,side==='front'?box.x:box.x+box.width-strip.width))return false;
        }
      }
      const dose=p??cap;
      if((w===undefined || l===undefined) && area!==undefined && dose!==undefined){
        const equation=root.querySelector('[data-parcel-equation]'),result=root.querySelector('[data-parcel-result]');
        if(!visible(equation)||!visible(result))return false;
        const expression=equation!.textContent?.match(/·\s*(\S+) m² × (\S+) %$/u);
        const answer=result!.textContent?.match(/^(\S+) m²$/u);
        const numeric=(s:string)=>Number(s.replace(',','.'));
        if(!expression||!answer || !close(numeric(expression[1]),area) || !close(numeric(expression[2]),dose) ||
          !close(numeric(answer[1]),area*(dose/100)) || (p===undefined && !equation!.textContent?.includes('tối đa')))return false;
      }
      return dose===undefined ? !share&&!scale : !!share && !!scale && visible(share)&&visible(scale) &&
        scale.getBBox().width>0 && close(share.getBBox().width/scale.getBBox().width,dose/100);
    });
  },ref);
}
