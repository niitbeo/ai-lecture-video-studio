import type {Sequence} from '@/core/lesson/action-sequence';
import {matchCues} from '@/core/lesson/cues';

type Mark=(number|string)[];
const text=(x:number,y:number,s:string,c:string,w:number,size:number):Mark=>
  ['text',x,y,s,c,Math.max(21,Math.min(size,Math.floor(w/(s.length*.55))))];
const line=(x:number,y:number,u:number,v:number,c='ink',w=2):Mark=>['line',x,y,u,v,c,w];

// An action owns both its label and its value. Never lay these out in
// independent columns of notes which could reflow into different rows.
export function actionDrawing(seq:Sequence,speech:string,repeated=false){
  const {actions,layout}=seq;
  const split=(repeated?layout!=='compare':layout==='compare')&&actions.length===4&&
    actions.every(a=>a.name.length<=21&&a.result.length<=20);
  const step=386/actions.length;
  const layers=actions.map(({name,result},i)=>{
    const c=i%2?'accent':'teal';
    const y=10+step*(i+.5);
    if(split){
      const x=i%2?448:152,cy=i<2?94:293;
      return [...(i===0?[line(300,10,300,380),line(20,194,580,194)]:[]),
        text(x,cy-33,name,'ink',274,27),line(x-73,cy,x+73,cy,c,4),text(x,cy+37,result,c,278,32)];
    }
    if(!repeated&&layout==='timeline'||(layout==='trace'&&!repeated||repeated&&layout!=='trace')&&
       actions.every(a=>a.name.length<18&&a.result.length<22)){
      const left=layout==='timeline'?100:206;
      return [text(left/2,y,name,c,left-8,28),['circle',left+21,y,8,c,c],
        line(left+21,y-step*.39,left+21,y+step*.39,c,3),
        text((left+634)/2,y,result,'ink',548-left,29)];
    }
    const y1=y-step*.205,y2=y+step*.205;
    const x=(repeated?layout!=='balance':layout==='balance')&&i<2?260+i*80:300;
    const rule=layout==='balance'?line(35,y+step*.48,565,y+step*.48,c,3):
      layout==='trace'?line(23,y1-10,23,y2+10,c,7):line(130,y+step*.47,470,y+step*.47,c,2);
    return [text(x,y1,name,'ink',500,27),text(x,y2,result,c,layout==='balance'?497:539,32),
      ...(i===actions.length-1&&layout!=='trace'?[]:[rule])];
  });
  const cues=matchCues(speech,actions.map(a=>a.cue));
  const steps=actions.length===3?actions.map(a=>a.name):[actions[0].name,actions[1].name,actions.at(-1)!.name];
  // Show the questions at the future operands' exact locations. Restore
  // the questions on reverse seek, without revealing a result in advance.
  const preview=actions.map(({name},i)=>i===0?null:[/\d|→|=/.test(name)?'Bước '+(i+1):name,'?']);
  return {steps,layers,cues,preview,foundation:[] as Mark[]};
}

export function checkActions(seq:Sequence,layers:Mark[][]){
  const issues:string[]=[];
  if(layers.length!==seq.actions.length)issues.push('Thiếu thao tác trong cảnh.');
  // Test ownership spatially as well as in the DOM. Two intact labels
  // swapped as a pair must not pass just because their strings survived.
  const positions:{x:number;y:number}[]=[];
  seq.actions.forEach(({name,result},i)=>{
    const marks=layers[i]?.filter(r=>r[0]==='text')??[];
    const a=marks.find(r=>r[3]===name),b=marks.find(r=>r[3]===result&&r!==a);
    if(!a||!b||marks.length!==2||!(a[1]===b[1]&&a[2]<b[2]||a[2]===b[2]&&a[1]<b[1]))
      issues.push('Sai nhãn hoặc sai kết quả cùng bước '+name);
    else {
      const x=(Number(a[1])+Number(b[1]))/2,y=(Number(a[2])+Number(b[2]))/2;
      const prior=positions.at(-1);
      const sameRow=prior&&prior.y===y;
      if(!Number.isFinite(x+y)||x<0||x>600||y<0||y>400||
          prior&&(sameRow?x-prior.x<200:y-prior.y<70)||
          Math.abs(Number(a[2])-Number(b[2]))>80)
        issues.push('Vị trí nhãn không đúng thứ tự thao tác '+name);
      positions.push({x,y});
    }
  });
  return issues;
}
