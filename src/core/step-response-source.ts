import {citedBodeReference} from './bode-source';

export const STEP_CALL = /\bPhysicsViz\s*\.\s*pidStepResponse\s*\(/;
export const STEP_TOPIC = /đáp ứng (?:bước|quá độ)|step response|vọt lố|overshoot/iu;
export type StepModel = {wn:number;zeta:number} | {kp:number;ki:number;kd:number};
export type StepReference = {model:StepModel;tMax?:number} | {invalid:true};

function readStepModel(text:string):StepReference {
  const number = (symbol:string, unit = '') => {
    const expr = new RegExp('(?:^|[^\\p{L}\\p{N}_])(?:'+symbol+')\\s*=\\s*([−+-]?(?:\\d+(?:[.,]\\d+)?|[.,]\\d+)(?:e[+-]?\\d+)?)'+unit+'(?=$|[\\s;.,)])','giu');
    const values = [...text.matchAll(expr)].map(m=>Number(m[1].replace('−','-').replace(',','.')));
    return !values.length ? undefined : values.every(v=>v===values[0]) ? values[0] : NaN;
  };
  // Both renderers assume a unit reference step starting at t=0 from rest.
  if (/điều kiện đầu (?:khác|không bằng) (?:0|không)|non.?zero initial|step (?:amplitude|height)|biên độ (?:bước|tín hiệu vào)|(?:bước nhảy|bước đầu vào) từ/iu.test(text) ||
    /(?:^|[^\p{L}\p{N}])(?:r|u)\s*\(\s*t\s*\)\s*=/iu.test(text)) return {invalid:true};
  const tMax=number('t_?max','\\s*(?:s|giây)');
  if (tMax!==undefined && !(Number.isFinite(tMax) && tMax>0)) return {invalid:true};
  const specifiedTime=/\bt_?max\s*=/i.test(text);
  if (specifiedTime && tMax===undefined) return {invalid:true};
  const kp=number('k_?p'),ki=number('k_?i'),kd=number('k_?d');
  if ([kp,ki,kd].some(v=>v!==undefined)) {
    // Only the fixed plant and derivative-on-measurement loop implemented by the plugin.
    const normalized=text.replace(/\s/g,'').replace(/,/g,'.').replace(/\^2/g,'²');
    const plants=[...text.matchAll(/\bP\s*\(\s*s\s*\)\s*=/gi)];
    if (plants.length!==1 || !/P\(s\)=1\/\(s²\+1\.6s\+1\)(?![*/^+−-])/i.test(normalized) ||
      !/đạo hàm (?:trên|theo) (?:tín hiệu )?(?:đầu ra|giá trị đo)|derivative on measurement/iu.test(text) ||
      kp===undefined || ki===undefined || kd===undefined || ![kp,ki,kd].every(Number.isFinite)) return {invalid:true};
    return {model:{kp,ki,kd},tMax};
  }
  if (/\b[GH]\s*\(\s*s\s*\)\s*=/i.test(text)) {
    const ref=citedBodeReference(text,undefined,true);
    if (!ref || 'invalid' in ref || Math.abs(ref.k-1)>1e-12) return {invalid:true};
    return {model:{wn:ref.wn,zeta:ref.zeta},tMax};
  }
  const wn=number('ω_?n|wn','\\s*rad\\s*/\\s*s'),zeta=number('ζ|zeta');
  if (!/(?:bậc (?:hai|2) chuẩn|bậc (?:hai|2) dạng chuẩn|canonical second.order)/iu.test(text) ||
    wn===undefined || zeta===undefined || !(wn>0 && zeta>=0) || ![wn,zeta].every(Number.isFinite) ||
    /\b[PHG]\s*\(/i.test(text) || /\bK\s*=/.test(text) && number('K')!==1) return {invalid:true};
  return {model:{wn,zeta},tMax};
}

export function citedStepResponse(excerpt='',page?:string):StepReference {
  const selection=readStepModel(excerpt);
  if (!page || (excerpt.trim() && page.includes(excerpt.trim()))) return selection;
  const original=readStepModel(page);
  if ('invalid' in original || (excerpt.trim() && JSON.stringify(selection)!==JSON.stringify(original))) return {invalid:true};
  return original;
}

export function expectedStepForScene(topic:string,excerpt?:string,html?:string,page?:string):StepReference|undefined {
  if (html && STEP_CALL.test(html)) return citedStepResponse(excerpt,page);
  if (!STEP_TOPIC.test(topic) || !excerpt || 'invalid' in citedStepResponse(excerpt)) return;
  return citedStepResponse(excerpt,page);
}
