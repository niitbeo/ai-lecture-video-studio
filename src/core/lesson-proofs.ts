import {lessonFacts,type LessonFact} from './lesson-facts';
import {numericLiteral,readLessonNumber,decimalPointNotation} from './lesson-number';
import type {VideoBeat} from './video-dsl';

type Shot=Pick<VideoBeat,'title'|'narration'|'diagramLabels'>;
type UnitFact=LessonFact & {key:string};
type Calculation={kind:'operation'; op:string; inputs:[UnitFact,UnitFact]; output:UnitFact};
type Comparison={kind:'shared-scale'; values:[UnitFact,UnitFact]};
type History={kind:'intervals'; dates:number[]; explain:boolean; orderingOnly:boolean};
type NetCheck={kind:'net-check';quantity:number;margin:number;fixed:number;profit:number};
export type Proof=Calculation|Comparison|History|NetCheck;
export type Projection={proof:Proof;layout:string};

// Explicit dependencies, never look up an operand by its numerical value.
// Two values of 60 might refer to entirely different units or populations.
const formulas=[
 ['adr','roomRevenue','/','soldRooms'],['revpar','roomRevenue','/','totalRooms'],
 ['occPct','soldRooms','%','totalRooms'],['samplePct','votes','%','respondents'],
 ['respondentSharePct','respondents','%','population'],['breakEven','fixed','/','margin'],
 ['margin','price','−','variable'],['revenue','quantity','×','price'],
 ['current','i1','+','i2'],['current','volts','/','resistance'],['i1','volts','/','r1'],['i2','volts','/','r2'],
 ['Ay','load','−','By'],['By','momentA','/','span'],['momentA','load','×','at'],
 ['areaM2','lengthM','×','widthM'],['duration','gap','/','closingSpeed'],
] as const;

const content=(beat:Shot)=>[beat.narration,...beat.diagramLabels??[]].join(' ');
const exact=(n:number)=>Number.isFinite(n)&&Number(n.toPrecision(9))===n;
function numbers(text:string){
 const tokens=text.match(new RegExp('(?<![\\p{L}\\d#])[−-]?'+numericLiteral+'(?!\\d)','gu'))??[];
 const dot=decimalPointNotation(text,tokens);
 return new Set(tokens.map(s=>readLessonNumber(s,dot)));
}

function operations(ledger:Record<string,LessonFact>){
 const all={...ledger};
 if(all.x2&&all.x1&&all.duration&&all.x2.value>all.x1.value)
   all.gap={unit:'km',value:all.x2.value-all.x1.value,basis:'x2 − x1'};
 const result:Calculation[]=[];
 for(const [key,a,op,b] of formulas){
   if(!all[key]||!all[a]||!all[b])continue;
   const x=all[a].value,y=all[b].value,z=all[key].value;
   const expected=op==='%'?100*x/y:op==='/'?x/y:op==='−'?x-y:op==='×'?x*y:x+y;
   if(![x,y,z].every(exact)||!Number.isFinite(expected)||Math.abs(expected-z)>1e-10)continue;
   result.push({kind:'operation',op,inputs:[{key:a,...all[a]},{key:b,...all[b]}],output:{key,...all[key],basis:key==='current'&&op==='/'?'volts / resistance':all[key].basis}});
 }
 return result;
}


// Preserve the unit and location of each occurrence. Comparing only a set
// of numbers can exchange a divisor measured in ohms for a result in amps.
type Mention={value:number;unit?:string;before:string};
const quantity=new RegExp('(?<![\\p{L}\\d#])[−-]?'+numericLiteral+'(?!\\d)','gu');
const unitName=/^\s*(đồng\/phòng khả dụng|đồng\/phòng bán|đồng\/sp|đồng|VND|đ|triệu|nghìn|ngàn|sản phẩm|phòng|người|sinh viên|phần trăm|%|km\/h|m\/s|cm²|m²|km|cm|mm|m|kN·m|kN|N|giờ|phút|h|A|V|Ω|ôm|mA|mV|kΩ|W)(?![\p{L}\p{N}²³])/u;
const canonical:Record<string,string>={'ôm':'Ω','sản phẩm':'sp','sinh viên':'người','phần trăm':'%',VND:'đồng',đ:'đồng',h:'giờ'};
function mentions(raw:string){
 const text=raw.normalize('NFC');
 const tokens=[...text.matchAll(quantity)],dot=decimalPointNotation(text,tokens.map(t=>t[0]));
 let last=0;
 return tokens.map(({0:s,index:start=0}):Mention=>{
   const before=text.slice(last,start).trim();
   last=start+s.length;
   const suffix=unitName.exec(text.slice(last));
   const symbol=suffix?.[1];
   if(suffix)last+=suffix[0].length;
   return {value:readLessonNumber(s,dot),unit:symbol&&(canonical[symbol]??symbol),before};
 });
}

const roles:Record<string,RegExp>={
  samplePct:/trả lời/iu,respondentSharePct:/tham gia|tổng thể|toàn khoa/iu,
  adr:/\bADR\b|phòng (đã )?bán/iu,revpar:/\bRevPAR\b|khả dụng/iu,
  occPct:/công suất|lấp đầy/iu,breakEven:/hòa vốn|hoà vốn/iu,
  margin:/đảm phí|số dư|lãi góp/iu,revenue:/doanh thu/iu,
  duration:/thời gian|giờ/iu,areaM2:/diện tích (?:thật|thực)/iu,
  Ay:/\bA[_ ]?y\b|phản lực (?:đứng )?(?:tại )?(?:gối )?A\b/iu,
  By:/\bB[_ ]?y\b|phản lực (?:đứng )?(?:tại )?(?:gối )?B\b/iu,
  momentA:/m[oô][ -]?men[^.!?;]{0,30}(?:điểm |gối |quanh |tại )A\b/iu,
  i1:/\b[IR][ _]?[₁1](?!\d)|nhánh (?:thứ )?(?:1\b|một|nhất)/iu,
  i2:/\b[IR][ _]?[₂2](?!\d)|nhánh (?:thứ )?(?:2\b|hai)/iu,
  current:/\bR[_ ]?(?:tđ|ₜđ|eq)|tương đương|toàn mạch|dòng (?:điện )?(?:tổng|chính)|tổng (?:dòng|hai nhánh)|quy tắc nút/iu,
};
const operators:Record<string,RegExp>={
  '/':/^(?:chia(?: cho)?|\/|÷)$/iu,'+':/^(?:cộng|\+)$/iu,
  '×':/^(?:nhân(?: với)?|×|\*)$/iu,'−':/^(?:trừ|−|-)$/iu,
  '%':/^(?:chia(?: cho)?|\/|÷|trên|trong)$/iu,
};
function fits(m:Mention,f:UnitFact){
  return m.value===f.value&&(!m.unit||m.unit===f.unit||f.unit.startsWith(m.unit+'/'));
}
function supports(p:Calculation,context:string,spoken:Mention[],shown:Mention[]){
 const [a,b]=p.inputs,key=p.output.key;
 if(!roles[key]?.test(context)||!spoken.some(m=>fits(m,p.output)&&(p.op!=='%'||m.unit==='%'))||
    !p.inputs.every(f=>shown.some(m=>fits(m,f))))return false;
 // When the speaker gives an operation, keep the order of its operands.
 // An unrelated pair of matching numbers elsewhere is not a substitute.
 const steps=spoken.flatMap((m,i)=>i&&Object.values(operators).some(re=>re.test(m.before))
   ? [{x:spoken[i-1],y:m}]:[]);
 const pairs=steps.filter(({y})=>operators[p.op]?.test(y.before));
 const ordered=pairs.some(({x,y})=>fits(x,a)&&fits(y,b)||
   (p.op==='+'||p.op==='×')&&fits(y,a)&&fits(x,b));
 // A percentage can also be spoken as numerator × 100, then
 // division by denominator, with the final quotient stated as a %.
 const scaled=p.op==='%'&&steps.some(({x,y})=>operators['×'].test(y.before)
   &&((fits(x,a)&&y.value===100)||(x.value===100&&fits(y,a))))
   &&spoken.some(m=>fits(m,b)&&/chia|÷|\//iu.test(m.before));
 if(steps.length&&!ordered&&!scaled)return false;
 if(key==='current'||key==='i1'||key==='i2'){
   const total=roles.current.test(context);
   if(key!=='current'&&total)return false;
   if(key!=='current'&&roles.i1.test(context)&&roles.i2.test(context))return false;
   if(!spoken.some(m=>m.unit==='A'&&fits(m,p.output)))return false;
   if(p.op==='/'){
     if(a.unit!=='V'||b.unit!=='Ω'||p.output.unit!=='A')return false;
     if(!ordered&&!p.inputs.every(f=>shown.some(m=>m.unit===f.unit&&fits(m,f))))return false;
     if(key==='current'&&!/\bR[_ ]?(?:tđ|ₜđ|eq)|tương đương/iu.test(context)&&!ordered)return false;
   }else if(!ordered&&!/cộng|tổng|quy tắc nút/iu.test(context))return false;
 }
 return true;
}

// A quoted arithmetic identity is useful outside known disciplines too.
// Both operands must originate in the source. Reject ambiguous units and
// any equation qualified as an error, exercise, negation or hypothetical.
function literalProof(source:Set<number>,speech:string):Calculation|undefined{
 if(/[?]|\bsai\b|không|tránh|nếu|nhầm|chưa|phản ví dụ|[−-]\s*\d|[:=]\s*[-−]/iu.test(speech))return;
 const re=new RegExp('(?:^|[;:]\\s*|[.!?]\\s+)('+numericLiteral+')\\s*([+×÷*/])\\s*('+numericLiteral+')\\s*=\\s*('+numericLiteral+')(%?)(?=[.;]?(?:$|\\s))','gu');
 const found=[...speech.matchAll(re)];
 if(found.length!==1)return;
 const tail=speech.slice(found[0].index!+found[0][0].length);
 if(tail&&!/^[.;](?:\s|$)/u.test(tail))return;
 const [,a,op,b,c,unit]=found[0];
 const dot=decimalPointNotation(speech,[a,b,c]);
 const [x,y,z]=[a,b,c].map(s=>readLessonNumber(s,dot));
 if(!source.has(x)||!source.has(y)||![x,y,z].every(exact))return;
 const div=op==='÷'||op==='/';
 if((unit&&!div)||(div&&!y))return;
 const expected=div?(unit?100:1)*x/y:op==='+'?x+y:x*y;
 if(Math.abs(expected-z)>1e-10)return;
 return {kind:'operation',op:unit?'%':div?'/':op==='+'?'+':'×',
  inputs:[{key:'left',basis:'đề',unit:'',value:x},{key:'right',basis:'đề',unit:'',value:y}],
  output:{key:'result',value:z,unit,basis:found[0][0].trim()}};
}

function candidates(beat:Shot,ledger:Record<string,LessonFact>,ops:Calculation[],given:Set<number>,years:Set<number>):Proof[]{
 const result:Proof[]=[];
 const text=content(beat), shown=numbers(text);
 const explicit=literalProof(given,beat.narration);

 if(/năm|thời gian|mốc|thời điểm/iu.test(text)&&!/(?:trước công nguyên|TCN|trước CN)/iu.test(text)){
   const dates=Array.from(new Set((beat.narration.match(/\b[12]\d{3}\b/gu)??[]).map(Number))).sort((a,b)=>a-b);
   if(dates.length>=2&&dates.length<=4&&dates.every(d=>years.has(d))&&
      dates.slice(1).every((d,i)=>(d-dates[i])/(dates.at(-1)!-dates[0])>=.22))
     result.push({kind:'intervals',dates,
       explain:new RegExp('(?:^|[^0-9])'+(dates.at(-1)!-dates[0])+'\\s*năm','iu').test(beat.narration),
       orderingOnly:/nhân quả|gây ra/iu.test(text)});
 }
 if(/[?]|tránh|phản ví dụ|tính sai/iu.test(beat.narration))return result;
 const scales=Object.keys(ledger).filter(key=>key.startsWith('areaCm2_')&&shown.has(+key.slice(8))&&shown.has(ledger[key].value));
 if(scales.length===2&&/diện tích/iu.test(text)&&scales.every(k=>ledger[k].unit==='cm²'&&ledger[k].value>0))
   result.push({kind:'shared-scale',values:[{key:scales[0],...ledger[scales[0]]},{key:scales[1],...ledger[scales[1]]}]});
 const context=(beat.title+' '+beat.narration).normalize('NFC');
 if(/ví dụ sai|^sai:|không phải|nhầm lẫn|không bằng|không được suy|giả sử/iu.test(context))return result;
 const spoken=mentions(beat.narration);
 const evidence=[...spoken,...(beat.diagramLabels??[]).flatMap(mentions)];
 // For an explicit net check the break-even volume may also be stated.
 // Preserve both steps of the calculation instead of illustrating the aside.
 const {quantity:q,margin:m,fixed:f,profit:z}=ledger;
 if(q&&m&&f&&z&&q.unit==='sp'&&m.unit==='đồng/sp'&&f.unit==='đồng'&&z.unit==='đồng'&&
    [q,m,f,z].every(a=>Number.isSafeInteger(a.value))&&Number.isSafeInteger(q.value*m.value)&&
    q.value*m.value-f.value===z.value&&/lãi|lợi nhuận/iu.test(beat.narration)){
   const ok=spoken.some((x,i)=>{
     const y=spoken[i+1],w=spoken[i+2],answer=spoken[i+3];
     return y&&w&&answer&&fits(x,{key:'quantity',...q})&&fits(y,{key:'margin',...m})&&
       fits(w,{key:'fixed',...f})&&fits(answer,{key:'profit',...z})&&
       /^(?:nhân(?: với)?|×|\*)$/iu.test(y.before)&&/^(?:(?:,?\s*rồi|,)\s*)?(?:trừ|−|-)$/iu.test(w.before);
   });
   if(ok)return [{kind:'net-check',quantity:q.value,margin:m.value,fixed:f.value,profit:z.value}];
 }
 const matches=ops.filter(p=>supports(p,context,spoken,evidence));
 // A cross-check can cite both the node sum and Ohm's law. Resolve
 // that tie only when the title explicitly identifies its target.
 if(matches.length>1&&matches.every(p=>p.output.key==='current')){
   const equivalent=/tương đương|\bR[_ ]?(?:tđ|ₜđ|eq)/iu.test(beat.title);
   const junction=/quy tắc nút|định luật nút/iu.test(beat.title);
   if(equivalent!==junction){
     const target=matches.find(p=>p.op===(equivalent?'/':'+'));
     if(target)result.push(target);
   }
 }
 // An identified operation takes priority over its unlabelled arithmetic.
 // Ambiguity is left to the domain renderer, never settled by list order.
 if(matches.length===1)result.push(matches[0]);
 else if(explicit&&!matches.length&&!ops.some(p=>roles[p.output.key]?.test(context)))result.push(explicit);
 return result;
}

// Allocate by teaching operation across the entire immutable sequence,
// before concurrent workers start. Variants encode the same relationship.
export function proofPlan(source:string,beats:readonly Shot[],provided?:Record<string,LessonFact>){
 if(!source||source.length>8000)return beats.map(()=>undefined);
 const facts=lessonFacts(source);
 // A caller may narrow the available facts, not introduce a different
 // exercise by supplying a self-consistent but unrelated ledger.
 const ledger=provided?Object.fromEntries(Object.entries(facts).filter(([key,f])=>
   provided[key]?.unit===f.unit&&provided[key].value===f.value)):facts;
 const years=new Set((source.match(/\b[12]\d{3}\b/gu)??[]).map(Number));
 const given=numbers(source),ops=operations(ledger);
 const uses=new Map<string,number>();
 return beats.map((beat):Projection|undefined=>{
   const choices=candidates(beat,ledger,ops,given,years);
   const proof=choices[0];
   if(!proof)return;
   if(proof.kind==='net-check')return {proof,layout:'net-check'};
   if(proof.kind==='intervals'&&proof.orderingOnly){
     const layout=beat.narration.includes('?')?'order-question':'order-boundary';
     return {proof,layout};
   }
   const layouts=proof.kind==='intervals'?['axis','elapsed','milestones']:
     proof.kind==='shared-scale'?['area']:
     proof.op==='%'?['proportion','fraction']:proof.op==='/'?['fraction','substitution']:['substitution','operands'];
   const sorted=[...layouts].sort((a,b)=>(uses.get(a)??0)-(uses.get(b)??0));
   const layout=sorted[0];
   uses.set(layout,1+(uses.get(layout)??0));
   return {proof,layout};
 });
}

