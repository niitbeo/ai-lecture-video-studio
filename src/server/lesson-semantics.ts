import type {GenerateH5Input} from './h5-generator';

// A missing specialist model is not permission to fabricate a graph. Only
// extract relationships the speaker actually asserted, never from the
// illustration prompt. Reject ambiguous, negative and hypothetical transfers.
type Row=(string|number)[];
const label=(x:number,y:number,name:string,color='ink'):Row=>['text',x,y,name,color,26];
const clauses=(s:string)=>s.normalize('NFC').split(/(?<=[.!?;])\s+/u).map(t=>t.trim());
const affirmative=(s:string)=>!/\?|không|chưa|chẳng|giả sử|có thể|nếu |tránh |sai |nhầm /iu.test(s);

export function spokenRelation(input:GenerateH5Input,steps:string[]){
  const {narration}=input.beat,rep=input.varietyPlan?.teachingDesign?.model?.representation;
  // Order is measurable. A causal link is not implied by a sequence of dates.
  const src=input.lessonPrompt??'';
  if(!rep&&/nhân quả/iu.test(narration)&&/chưa đủ|không (?:thể|đủ)/iu.test(narration)&&
     /kiểm|tổng kết|kết luận/iu.test(input.beat.title)&&/nhật ký|tư liệu|sử liệu|hồi ký/iu.test(src)){
    const years=[...new Set(narration.match(/\b[12]\d{3}\b/gu))].map(Number);
    if(years.length===3&&years.every((y,i)=>src.includes(String(y))&&(!i||y>years[i-1]))){
      const [a,b,c]=years;
      const x=60+480*(b-a)/(c-a);
      if(x>157&&x<443)return {steps,layers:[
        [['line',60,92,540,92,'ink',4],['line',48,276,552,276,'ink',2],label(300,169,'Sự kiện và thời điểm ghi chép'),...[60,x,540].flatMap((u,i)=>[['circle',u,92,9,'teal','ink'],label(u,42,String(years[i]))])],
        [label(300,224,'Cần đối chiếu các nguồn','teal')],
        [label(300,338,'Chưa đủ bằng chứng nhân quả','accent')]]};
    }
  }
  if(!narration||!affirmative(narration))return;
  const lines=clauses(narration);
  if(rep==='directed-flow'){
    const edges=lines.map(s=>/^([^,;:.!?]{1,24}?) (?:gửi|truyền|chuyển) ([^,;:.!?]{1,22}?) (?:sang|đến|cho|tới) ([^,;:.!?]{1,24})[.!]?$/iu.exec(s)).filter(m=>!!m);
    if(edges.length!==1)return;
    const [phrase,from,item,to]=edges[0];
    if(!from||from===to||/ và | hoặc /iu.test(from+to))return;
    return {steps,transfer:{from,item,to,phrase}};
  }
  // Timelines require known dates, an explicit ordering, and a single
  // event per year. Labels are placed in separate lanes. Do not infer causes.
  if(rep)return;
  const events=lines.map(s=>/^(?:Năm )?([12]\d{3})[,:] (.{2,23}?)[.;]?$/u.exec(s));
  if(events.length===3&&events.every(m=>!!m)){
    const dates=events.map(m=>Number(m[1]));
    if(dates.some((n,i)=>i&&n<=dates[i-1]))return;
    const x=(n:number)=>52+(n-dates[0])*496/(dates[2]-dates[0]);
    if(x(dates[1])<141||x(dates[1])>459)return;
    const layers=events.map((m,j)=>{
      const u=x(dates[j]),y=74+j*122;
      return [label(300,y-37,m[2]),['line',52,y,548,y,'ink',2],
        ['circle',u,y,9,'teal','ink'],label(u,y+35,m[1],'teal')];
    });
    return {steps,layers};
  }
}

