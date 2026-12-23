import {numericLiteral, readLessonNumber, decimalPointNotation} from '../lesson-number';
import {computation} from './steps';

// A chain may consume only source literals and earlier results. Reject partial
// parses and ambiguous units rather than treating arbitrary prose as a formula.
const symbols:Record<string,'+'|'−'|'×'|'÷'>={cộng:'+',trừ:'−',nhân:'×',chia:'÷','+':'+','−':'−','-':'−','×':'×','*':'×','÷':'÷','/':'÷'};
const quantity='('+numericLiteral+')';
const equation=new RegExp('^(?:[Ll]ấy |[Tt]ính |[Ss]au đó |[Tt]iếp theo,? )?'+quantity+
  '\\s*(cộng|trừ|nhân|chia|[+×*÷/−-])\\s*'+quantity+'\\s*(?:bằng|được|=)\\s*'+quantity+
  '(?: (m²|cm²|m³|cm³|km|cm|mm|m|kg|g|đồng|đ|phút|giờ|s|V|A|Ω|W))?$','u');
export function calculationChain(source:string,spoken:string){
  if(!source||source.length>8000||spoken.length>1200||/[?%≈]|làm tròn|xấp xỉ|phản ví dụ|sai|nhầm/iu.test(spoken))return;
  const phrases=spoken.trim().replace(/[.!]$/u,'').split(/[.;]\s+/u);
  if(phrases.length<2||phrases.length>3)return;
  const matches=phrases.map(s=>equation.exec(s));
  if(matches.some(m=>!m))return;
  const literals=Array.from(source.replace(/\b\d+\s+(?:cảnh|slide|trang trình chiếu)/giu,'')
    .matchAll(new RegExp('(?<![\\p{L}\\d.,+−/-])'+numericLiteral+'(?!\\d|[.,]\\d|\\s*[%/])','gu')),m=>m[0]);
  const decimal=decimalPointNotation(source,[...literals,...matches.flatMap(m=>[m![1],m![3],m![4]])]);
  const read=(s:string)=>readLessonNumber(s,decimal);
  const data=new Set(literals.map(read));
  const {steps,add}=computation();
  for(const [i,m] of matches.entries()){
    const [,left,op,right,stated,unit='']=m!;
    if(unit&&!source.includes(unit))return;
    const a=read(left),b=read(right);
    const prior=(v:number)=>steps.find(s=>s.value===v)?.id;
    const x=prior(a),y=prior(b);
    if((!x&&!data.has(a))||(!y&&!data.has(b))||(i>0&&!x&&!y))return;
    if(symbols[op]==='÷'&&!b)return {error:'Không thể chia cho 0.'} as const;
    const result=add('op'+i,x??a,symbols[op],y??b,unit);
    if(Number(result.toPrecision(14))!==read(stated))return {error:'Sai phép tính ở bước '+(i+1)+'.'} as const;
    if([a,b,result].some(n=>!Number.isSafeInteger(n*1e6)))return;
  }
  return {steps,phrases};
}
