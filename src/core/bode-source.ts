/** Explicitly identified second-order low-pass example in the cited teaching material. */
export type BodeReference = {k:number;wn:number;zeta:number} | {invalid:true};
export const BODE_CALL = /\bPhysicsViz\s*\.\s*bodePlot\s*\(/;
export const BODE_LOWPASS = /(?:thông\s+thấp.{0,30}bậc\s*(?:hai|2)|bậc\s*(?:hai|2).{0,30}thông\s+thấp|second.order\s+low.pass)/iu;
const number = '([+−-]?(?:\\d+(?:[.,]\\d+)?|[.,]\\d+)(?:e[+-]?\\d+)?)';

type Parameters = Exclude<BodeReference,{invalid:true}>;
const TF = /\b[GH]\s*\(\s*s\s*\)\s*=/i;

/** Read constant / (a s² + b s + c), without evaluating a source expression. */
function transfer(text:string):BodeReference|undefined {
  if(!TF.test(text))return;
  const normalized=text.replace(/−/g,'-').replace(/²/g,'^2').replace(/\*\*/g,'^').replace(/(\d),(?=\d)/g,'$1.');
  const symbolic=/\b[GH]\s*\(\s*s\s*\)\s*=\s*K\s*[*·]?\s*(?:ω_?n|wn)\^2\s*\/\s*\(\s*s\^2\s*\+\s*2\s*[*·]?\s*(?:ζ|zeta)\s*[*·]?\s*(?:ω_?n|wn)\s*[*·]?\s*s\s*\+\s*(?:ω_?n|wn)\^2\s*\)(?!\s*(?:[*/^]|[+-]\s*[\ds(]))/i;
  if(symbolic.test(normalized) && (normalized.match(/\b[GH]\s*\(\s*s\s*\)\s*=/gi)||[]).length===1)return;
  const match=/\b[GH]\s*\(\s*s\s*\)\s*=\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?)\s*\/\s*\(([^()\r\n]+)\)(?!\s*(?:[*/^]|[+-]\s*[\ds(]))/i.exec(normalized);
  if(!match || (normalized.match(/\b[GH]\s*\(\s*s\s*\)\s*=/gi)||[]).length!==1)return {invalid:true};
  const polynomial=match[2].replace(/\s/g,'');
  const term=/([+-]?)((?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?)?(\*?s(?:\^2)?)?/iy;
  const coefficients=[0,0,0];
  let pos=0;
  while(pos<polynomial.length){
    term.lastIndex=pos;
    const m=term.exec(polynomial);
    if(!m || !m[0].length || (!m[2]&&!m[3]) || (pos>0 && !m[1]) || (!m[2] && m[3]?.startsWith('*')))return {invalid:true};
    const degree=m[3]?.endsWith('^2')?2:m[3]?1:0;
    coefficients[degree]+=(m[1]==='-'?-1:1)*Number(m[2]||1);
    pos=term.lastIndex;
  }
  const [c,b,a]=coefficients;
  const wn=Math.sqrt(c/a),k=Number(match[1])/c,zeta=b/a/(2*wn);
  if(!a || !c || ![k,wn,zeta].every(Number.isFinite) || wn<=0 || zeta<0)return {invalid:true};
  return {k,wn,zeta};
}

export function supportsBodeModel(text:string):boolean {
  const tf=transfer(text);
  return tf ? !('invalid' in tf) : BODE_LOWPASS.test(text);
}

function parameters(text=''): BodeReference | undefined {
  const tf=transfer(text);
  if(tf && 'invalid' in tf)return BODE_LOWPASS.test(text) ? tf : undefined;
  if (!tf && !BODE_LOWPASS.test(text)) return;
  const read = (symbol:string,unit='') => {
    const pattern=new RegExp('(?:^|[^\\p{L}\\p{N}_])(?:'+symbol+')\\s*=\\s*'+number+unit+'(?=$|[\\s.,;|)])','giu');
    const values=[...text.matchAll(pattern)].map(m=>Number(m[1].replace('−','-').replace(',','.')));
    return !values.length ? undefined : values.every(v=>v===values[0]) ? values[0] : NaN;
  };
  const k=read('K'), wn=read('ω[_\\s]?n|wn','\\s*rad\\s*/\\s*s'), zeta=read('ζ|zeta');
  const labels={k,wn,zeta};
  if(tf){
    for (const key of Object.keys(labels) as (keyof Parameters)[]) {
      const v=labels[key];
      if(v!==undefined && (!Number.isFinite(v) || Math.abs(v-tf[key])>1e-9*Math.max(1,Math.abs(v),Math.abs(tf[key]))))return {invalid:true};
    }
    return tf;
  }
  if (k===undefined || wn===undefined || zeta===undefined || ![k,wn,zeta].every(Number.isFinite) || wn<=0 || zeta<0) return {invalid:true};
  return {k,wn,zeta};
}

export function citedBodeReference(excerpt?:string,page?:string,usesPlugin=false):BodeReference|undefined {
  const selected=parameters(excerpt);
  if (!selected && !usesPlugin) return;
  // A page may contain several worked examples. Only a verbatim selection
  // carrying the complete model can narrow the reference in that case.
  const original=page && selected && !('invalid' in selected) && excerpt?.trim() && page.includes(excerpt.trim())
    ? selected : page ? parameters(page) : selected;
  if (!original || 'invalid' in original) return {invalid:true};
  if (selected && ('invalid' in selected || selected.k!==original.k || selected.wn!==original.wn || selected.zeta!==original.zeta)) return {invalid:true};
  return original;
}

/** Spoken request to inspect the cursor at the natural frequency. */
export function bodeInspectionPhrase(text:string):string|undefined {
  return text.match(/(?:khi (?:con trỏ|đường quét) (?:đến|tới)|tại) tần số riêng\s*[,，]\s*(?=[^.!?]{0,160}(?:biên độ|pha))[^!?]+?(?:[.](?!\d)|[!?]|$)/iu)?.[0];
}
