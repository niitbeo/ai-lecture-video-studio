import {z} from 'zod';

// Only the endpoints and their meaning come from the script. Ports, arrow
// tangents, moving marks and label lanes share one measured coordinate system.
export const transfer=z.object({
  from:z.string().trim().min(1).max(24),
  to:z.string().trim().min(1).max(24),
  item:z.string().trim().min(1).max(22),
  phrase:z.string().trim().min(2).max(100)
}).strict();

export function renderTransfer(data:z.infer<typeof transfer>,speech:string,roles:readonly string[],escape:(s:string)=>string){
  const {from,to,item,phrase}=data;
  const clause=speech.split(/(?<=[.!?;])\s+/u).find(line=>line.includes(phrase))?.toLowerCase()??'';
  const start=clause.indexOf(from.toLowerCase()),middle=clause.indexOf(item.toLowerCase(),start+from.length);
  const end=clause.indexOf(to.toLowerCase(),middle+item.length);
  if(!speech.includes(phrase)||speech.indexOf(phrase)!==speech.lastIndexOf(phrase)||from.toLowerCase()===to.toLowerCase()||
     /(?:không|chưa|chẳng|đừng|giả sử|nếu |có thể|\?)/iu.test(clause)||
     start<0||middle<0||end<0||
     !/(gửi|chuyển|truyền|đưa|phát|đẩy)/iu.test(clause.slice(start+from.length,middle))||
     !/(sang|đến|cho|tới|vào|qua)/iu.test(clause.slice(middle+item.length,end)))
    throw Error('Tên nguồn, đích, đối tượng truyền và cụm lời duy nhất phải có trong câu giảng.');
  const role=(i:number)=>roles[i]?' data-learning-role="'+escape(roles[i])+'"':'';
  return '<div class="lesson-transfer" data-transfer="'+escape(phrase)+'">'+
    '<strong '+role(0)+'>'+escape(from)+'</strong>'+
    '<div '+role(1)+'><span>'+escape(item)+'</span><svg width="100%" height="100%"><defs>'+
    '<marker id="destination" viewBox="0 0 16 16" refX="16" refY="8" markerWidth="16" markerHeight="16" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0L16 8L0 16Z" fill="currentColor"/></marker></defs>'+
    '<path fill="none" stroke="currentColor" stroke-width="3" marker-end="url(#destination)"/>'+
    '<circle r="7" fill="var(--st-accent)" stroke="currentColor" stroke-width="2"/></svg></div>'+
    '<strong '+role(2)+'>'+escape(to)+'</strong></div>';
}

export const transferCss=`
.lesson-transfer{display:grid;grid-template-columns:29% 42% 29%;align-items:center;text-align:center;font-weight:700;font-size:clamp(18px,4vmin,30px);height:100%;overflow-wrap:anywhere}
.lesson-transfer>strong{padding:3vmin 1vmin;border:2px solid currentColor;border-radius:2vmin;background:var(--st-surface,#fff)}
.lesson-transfer>div{position:relative;align-self:stretch}
.lesson-transfer svg{position:absolute;inset:0;overflow:visible}
.lesson-transfer span{position:absolute;bottom:56%;left:4%;width:92%}
@media(orientation:portrait){
 .lesson-transfer{grid-template-columns:1fr;grid-template-rows:auto 1fr auto}
 .lesson-transfer span{left:55%;width:43%;top:50%;transform:translateY(-50%);bottom:auto}
}`;

export const transferScript=`
 const flow=document.querySelector('.lesson-transfer');
 if(flow){
   const svg=flow.querySelector('svg'),shaft=svg.querySelector(':scope > path'),dot=svg.querySelector('circle');
   views.push({setProgress(p){
     const w=svg.clientWidth,h=svg.clientHeight;
     if(!w||!h)return;
     const port=matchMedia('(orientation:portrait)').matches;
     shaft.setAttribute('d',port?'M'+w/2+' 0V'+h:'M0 '+h/2+'H'+w);
     const range=window.LectureTiming?.phraseWindow(flow.dataset.transfer);
     const t=range&&range.end>range.start?(p-range.start)/(range.end-range.start):p;
     const xy=shaft.getPointAtLength(Math.max(0,shaft.getTotalLength()-16)*Math.max(0,Math.min(1,t)));
     dot.setAttribute('cx',xy.x);dot.setAttribute('cy',xy.y);
     dot.style.opacity=t>0&&t<1?'1':'0';
   }});
 }
`;
