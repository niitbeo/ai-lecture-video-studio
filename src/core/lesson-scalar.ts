import {numericLiteral,decimalPointNotation,readLessonNumber} from './lesson-number';

// Small, closed grammar shared by all subjects. No executable expressions,
// dimension guessing, approximate answers, or quantities supplied by a drawing.
const symbol:Record<string,string>={cộng:'+',trừ:'−',nhân:'×',chia:'÷','-':'−','*':'×','/':'÷'};
export function scalarStep(source:string,s:string){
  if(source.length>8000||s.length>1100||/sai|nhầm|không phải|xấp xỉ|làm tròn|giả sử|[?%≈]/iu.test(s))return;
  const n='('+numericLiteral+')';
  const equation=new RegExp('(?:^|[,:;] |(?:[Ll]ấy|[Tt]ính) )'+n+'\\s*(cộng|trừ|nhân|chia|[+×*÷/−-])\\s*'+n+'\\s*(?:bằng|được|=)\\s*'+n+'(?: (m²|cm²|m³|cm³|km|cm|mm|m|kg|g|đồng|đ|phút|giờ|s|V|A|Ω|W))?(?=[.!;](?: |$)|$)','gu');
  const matches=Array.from(s.matchAll(equation));
  if(matches.length!==1)return;
  const [,left,op,right,answer,unit]=matches[0];
  // Don't project one isolated sub-expression as the entire explanation.
  if(/\d/.test(s.replace(matches[0][0],'')))return;
  const data=source.replace(/\b\d+\s+(?:cảnh|slide|phút giảng|trang trình chiếu)/giu,'');
  const literals=[...data.matchAll(new RegExp('(?<![\\p{L}\\d.,+−/-])'+numericLiteral+'(?!\\d|[.,]\\d|\\s*[%/])','gu'))].map(m=>m[0]);
  const decimal=decimalPointNotation(source,[...literals,left,right,answer]);
  const read=(token:string)=>readLessonNumber(token,decimal);
  const values=literals.map(read);
  const [a,b,stated]=[left,right,answer].map(read);
  if(unit&&!data.includes(unit)&&!(/[²³]$/.test(unit)&&data.includes(unit.slice(0,-1))))return;
  if(!values.includes(a)||!values.includes(b)||!Number.isFinite(a+b+stated))return;
  const sign=symbol[op]??op;
  const result=sign==='+'?a+b:sign==='−'?a-b:sign==='×'?a*b:a/b;
  if(!Number.isFinite(result)||[a,b,result].some(v=>Math.abs(v)>1e12))return;
  const exact=Number(result.toPrecision(14));
  if(exact!==stated)return {error:'Phép tính '+left+' '+sign+' '+right+' không bằng '+answer+'.'} as const;
  return {a,b,sign,result:exact,unit:unit??''} as const;
}
