import {lessonFacts} from '@/core/lesson-facts';
import {proofPlan,type Projection} from '@/core/lesson-proofs';
import {formatFact,type LessonFact} from '@/core/lesson-facts';
import type {GenerateH5Input} from './h5-generator';

type Mark=(string|number)[];
const text=(x:number,y:number,t:string,c='ink',size=26):Mark=>['text',x,y,t,c,size];
const line=(x:number,y:number,a:number,b:number,c='ink',w=3):Mark=>['line',x,y,a,b,c,w];
const display=(f:LessonFact)=>[formatFact(f),f.unit].filter(Boolean).join(' ');
const names:Record<string,string>={
  adr:'ADR',revpar:'RevPAR',occPct:'Công suất phòng',samplePct:'Trong nhóm trả lời',
  respondentSharePct:'Tham gia trong tổng thể',breakEven:'Sản lượng hòa vốn',
  margin:'Số dư đảm phí',revenue:'Doanh thu',current:'Dòng tổng',i1:'Dòng nhánh 1',i2:'Dòng nhánh 2',
  Ay:'Phản lực đứng tại A',By:'Phản lực đứng tại B',momentA:'Mômen của tải quanh A',
  areaM2:'Diện tích thật',duration:'Thời gian gặp',result:'Phép tính',
};

// Collapse only the whole parallel network. A branch current still needs
// its own branch and must not be presented as the source current.
function equivalentCircuit(u:LessonFact,r:LessonFact,i:LessonFact,source:string):Mark[][]|undefined{
  const volts=display(u),resistance=display(r),current=display(i);
  const equation='I = '+volts+' / '+resistance+' = '+current;
  if(Math.max(volts.length,resistance.length)>8||equation.length>34)return;
  const checks:Mark[]=[];
  const f=lessonFacts(source);
  if(f.i1&&f.i2&&f.r1&&f.r2&&f.volts?.value===u.value&&f.resistance?.value===r.value&&f.current?.value===i.value){
    const sum='I₁ + I₂ = '+display(f.i1)+' + '+display(f.i2)+' = '+current;
    if(sum.length<=35&&[f.i1,f.i2].every(n=>Number(n.value.toPrecision(9))===n.value))
      checks.push(text(300,325,sum,'ink',24));
    if(r.value<Math.min(f.r1.value,f.r2.value))
      checks.push(text(300,374,'Rtđ < R₁   và   Rtđ < R₂','teal',26));
  }
  // Keep every conductor and component in the first layer. In particular
  // the unequal plates must be separated while the resistor touches both wires.
  return [
    [line(104,64,496,64),line(104,64,104,138),line(68,138,140,138,'ink',5),
     line(84,162,124,162,'ink',5),line(104,162,104,236),line(104,236,496,236),
     line(496,64,496,97),['rect',474,97,44,106,'soft','teal',0],line(496,203,496,236),
     text(45,127,'+','accent',30),text(45,173,'−','ink',30),
     text(300,119,'U = '+volts,'ink',26),text(300,180,'Rtđ = '+resistance,'ink',26),
     ['arrow',496,64,496,97,'teal',5],text(300,29,'I = U / Rtđ','teal',26)],
    [text(300,277,equation,'teal',Math.min(32,Math.floor(810/equation.length)))],
    checks.length?checks:[text(300,335,'Dòng tổng I = '+current,'ink',26)],
  ];
}

export function drawProof({proof,layout}:Projection,source=''){
  const layers=(a:Mark[],b:Mark[],c:Mark[])=>[a,b,c];
  if(proof.kind==='intervals'){
    const d=proof.dates,first=d[0],last=d[d.length-1];
    const tick=(n:number)=>58+484*(n-first)/(last-first);
    const axis=[line(58,155,542,155),...d.flatMap(n=>[
      ['circle',tick(n),155,9,'teal','ink'],text(tick(n),106,String(n))])];
    if(proof.orderingOnly){
      if(layout==='order-question')return layers([text(300,35,'Trình tự sự kiện'),...axis],
        [text(300,239,'Thứ tự trước sau')],[text(300,337,'Có thể suy ra nhân quả?','accent',31)]);
      if(layout==='order-boundary'&&d.length===2&&proof.explain)
        return layers([text(300,36,'Khoảng cách giữa hai mốc'),
          line(86,142,514,142),line(86,122,86,162),line(514,122,514,162),
          text(86,91,String(first)),text(514,91,String(last))],
          [text(300,221,last+' − '+first+' = '+(last-first)+' năm','teal',32)],
          [text(300,310,'Chưa đủ căn cứ','accent'),text(300,354,'để kết luận nhân quả','accent')]);
      if(layout==='order-boundary')return layers([line(52,46,52,345),
        ...d.flatMap((n,i)=>[['circle',52,46+299*i/(d.length-1),9,'teal','ink'],text(138,46+299*i/(d.length-1),String(n))])],
        [text(395,107,'Thứ tự thời gian'),line(243,175,558,175,'accent')],
        [text(395,240,'Quan hệ nhân quả?','accent'),...(proof.explain?[text(395,316,(last-first)+' năm')]:[])]);
    }
    if(!proof.explain)return;
    if(layout==='axis')return layers([text(300,36,'Các mốc theo thời gian'),...axis],
      d.slice(1).map((n,i)=>text((tick(n)+tick(d[i]))/2,211,(n-d[i])+' năm','teal',21)),
      [text(300,325,last+' − '+first+' = '+(last-first)+' năm','accent',30)]);
    if(layout==='milestones')return layers([line(106,42,106,350),...d.flatMap((n,i)=>{
      const y=42+308*i/(d.length-1);
      return [['circle',106,y,10,'teal','ink'],text(203,y,String(n))];
    })],d.slice(1).map((n,i)=>text(401,42+308*(i+.5)/(d.length-1),'+'+(n-d[i])+' năm','teal')),
      [text(410,350,(last-first)+' năm','accent')]);
    return layers([text(300,40,'Khoảng thời gian'),text(100,115,String(first)),text(500,115,String(last)),
      line(100,155,100,225),line(500,155,500,225),line(100,190,500,190)],
      [text(300,260,last+' − '+first)],[text(300,345,(last-first)+' năm','teal',42)]);
  }
  if(proof.kind==='net-check'){
    const fmt=(n:number)=>n.toLocaleString('vi-VN');
    const product=fmt(proof.quantity)+' × '+fmt(proof.margin);
    const net=fmt(proof.quantity*proof.margin)+' − '+fmt(proof.fixed);
    if(product.length>28||net.length>30)return;
    return layers([text(300,35,'Tổng số dư đảm phí'),text(300,97,product+' đ','ink',28)],
      [text(300,176,'Trừ định phí','accent',24),text(300,233,net+' đ','ink',27),line(56,276,544,276)],
      [text(300,343,'Lợi nhuận = '+fmt(proof.profit)+' đ','teal',28)]);
  }
  if(proof.kind==='shared-scale'){
    const [a,b]=proof.values;
    const k=Math.max(a.value,b.value);
    const area=(x:number,f:typeof a)=>{
      const l=202*Math.sqrt(f.value/k);
      return [text(x,37,'1:'+f.key.slice(8)),['rect',x-l/2,287-l,l,l,'soft','teal',0],
        text(x,326,display(f),'teal',26)];
    };
    return layers([line(18,287,582,287),...area(153,a)],area(447,b),
      [text(300,377,'Diện tích trên giấy · cùng thang đo','ink',23)]);
  }
  const {inputs:[a,b],op,output}=proof;
  if(op==='/'&&output.key==='current'&&a.key==='volts'&&b.key==='resistance'&&
     a.unit==='V'&&b.unit==='Ω'&&output.unit==='A')
    return equivalentCircuit(a,b,output,source);
  const head=text(300,35,names[output.key]??'Phép tính','ink',30);
  const result=display(output);
  if([a,b,output].some(f=>display(f).length>30))return;
  const end=text(300,345,result,'teal',Math.min(40,Math.floor(820/result.length)));
  if(layout==='proportion'&&a.value>=0&&a.value<=b.value&&b.value>0){
    return layers([head,['rect',40,128,520,82,'soft','ink',0],text(300,88,display(b))],
      [['rect',40,128,520*a.value/b.value,82,'teal','teal',0],text(300,264,formatFact(a)+' / '+formatFact(b))],[end]);
  }
  if(op==='%'){
    // A factor below the denominator changes the formula. Keep it on
    // the fraction bar's baseline, and display the percentage as a value.
    const width=Math.max(display(a).length,display(b).length);
    if(width>20)return;
    const size=Math.min(32,Math.floor(365/width));
    const half=Math.min(167,Math.max(90,width*size*.36+18));
    return layers([head,text(200,106,display(a),'ink',size),line(200-half,168,200+half,168)],
      [text(200,226,display(b),'ink',size),text(472,168,'× 100%','accent',33)],
      [text(300,335,'= '+result,'teal',38)]);
  }
  if(layout==='fraction'||(op==='/'&&[a,b].some(f=>display(f).length>14))){
    return layers([head,text(300,115,display(a)),line(48,165,552,165)],
      [text(300,223,display(b))],[end]);
  }
  if(op==='/'){
    return layers([head,text(140,151,display(a),'ink',24)],
      [text(300,151,'÷','accent',36),text(460,151,display(b),'ink',24),line(49,232,551,232)],
      [text(300,315,'= '+result,'teal',Math.min(39,Math.floor(780/(result.length+2))))]);
  }
  if(layout==='operands'&&[a,b].every(f=>display(f).length<=15)){
    return layers([head,text(147,148,display(a)),line(146,194,239,258)],
      [text(300,148,op,'accent',38),text(457,148,display(b)),line(454,194,361,258)],[end]);
  }
  return layers([head,text(300,109,display(a)),line(54,262,546,262)],
    [text(63,198,op,'accent',34),text(311,198,display(b))],[end]);
}

export function proofDraft(input:GenerateH5Input,steps:string[]){
  const beats=input.sequence?.length?[...input.sequence]:[input.beat];
  const index=input.sequence?.length?(input.beatIndex??0):0;
  if(!beats[index])return;
  beats[index]=input.beat;
  const plan=proofPlan(input.lessonPrompt??'',beats)[index];
  if(!plan)return;
  // Leave specialist roles intact when a literal equation is incidental.
  if(input.varietyPlan?.teachingDesign?.model && plan.proof.kind==='operation' &&
     plan.proof.output.key==='result')return;
  const layers=drawProof(plan,input.lessonPrompt);
  if(layers)return {steps,layers};
}


// Plugins consume a closed set of events, turns or dimensions. No raw vendor
// defaults and no inference from a model's suggested coordinates.
export function typedDraft(input:GenerateH5Input,engine:string|undefined,v:Record<string,number>,steps:string[]){
  const {title,narration}=input.beat,source=input.lessonPrompt??'';
  const task=title+' '+narration;
  if(engine==='EditorialViz.timeline'){
    const events=[...source.matchAll(/(?:^|[.,;:]\s*)(?:năm\s+)?([12]\d{3})\s*(?:[:–-]\s*|có\s+)?([^,;.?!\n]{3,40})(?=[,;.?!\n]|$)/giu)]
      .filter(m=>narration.includes(m[1]))
      .map(m=>({year:+m[1],title:m[2].trim()}));
    if(events.length>=2&&events.length<=6&&events.every((e,i)=>e.title.length<29&&(!i||events[i-1].year<e.year))&&
      (narration.match(/\b[12]\d{3}\b/gu)??[]).every(y=>events.some(e=>e.year===+y)))
      return {steps,options:{events,proportional:true}};
  }
  if(engine==='LangViz.dialogueStage'){
    const question=narration.match(/\b(?:Did|Do|Does|Can|Is|Are|Have|Has|Will|Would) [^?.!:\n]{2,78}\?/u)?.[0];
    const answers=[...narration.matchAll(/\b(?:Yes|No),\s*[a-zA-Z/’' ]{2,42}(?=[.?!,;]| hoặc|$)/gu)].map(m=>m[0].trim());
    if(question&&answers.length>0&&answers.length<4)
      return {steps,options:{turns:[{side:'left',speaker:'Hỏi',text:question},...answers.map(t=>({side:'right',speaker:'Đáp',text:t}))]}};
  }
  if(engine==='LangViz.conjugationBoard'&&/quá khứ đơn/iu.test(source)){
    const rows=steps.map(s=>/^(?:Did) [A-Za-z]+ .+\?$/u.test(s)?{subject:'Câu hỏi',form:s}:
      /did(?: not|n[’']t) /iu.test(s)?{subject:'Phủ định',form:s}:
      /^[A-Z][a-z]+ [a-z]+ .+\.$/u.test(s)?{subject:'Khẳng định',form:s}:null);
    if(rows.length===3&&rows.every(Boolean)&&new Set(rows.map(r=>r?.subject)).size===3)
      return {steps,options:{rows}};
  }
  if(engine==='SketchViz.drawDimensionLine'&&v.span>0&&v.at>0&&v.at<v.span&&v.load>0&&
     /dầm/iu.test(task)&&/hướng xuống|thẳng đứng xuống/iu.test(source)&&
     /gối khớp A.*con lăn B/iu.test(source)&&input.h5Mode==='opening-intro'){
    const x=64+472*v.at/v.span;
    if(x<130||x>470)return;
    return {steps,options:{x1:64,x2:536,y1:330,y2:330,label:v.span+' m'},layers:[
      [['rect',64,171,472,23,'soft','ink',2],text(64,129,'A'),text(536,129,'B'),
       ['path','M64 194L36 239H92Z','ink',3,'soft'],['path','M536 194L508 239H564Z','ink',3,'soft'],
       ['circle',522,248,8,'soft','ink'],['circle',550,248,8,'soft','ink'],line(26,241,102,241),line(493,258,579,258)],
      [text(x,34,v.load+' kN','accent',29),['arrow',x,66,x,170,'accent',5]],
      [line(64,287,x,287,'teal'),line(64,278,64,297),line(x,203,x,297),text((64+x)/2,264,v.at+' m','teal',22)]]};
  }
  if(engine)return;
  if(v.duration>0&&v.meeting!=null&&/gặp|bắt kịp/iu.test(narration)&&
    /kết (?:bài|luận)|kiểm (?:tra|chứng)/iu.test(title)&&v.x1<v.x2&&v.meeting>v.x2&&
    [v.duration,v.meeting].every(n=>Number.isInteger(n)&&narration.includes(String(n)))){
    const x=58+446*(v.x2-v.x1)/(v.meeting-v.x1);
    if(x<144||x>415)return;
    return {steps,layers:[
      [text(300,34,'Từ vị trí ban đầu'),line(58,127,504,127),line(x,249,504,249,'teal'),
       text(58,87,'A'),text(x,205,'B'),['circle',58,127,10,'accent','ink'],['circle',x,249,10,'teal','ink'],
       text(58,176,v.x1+' km'),text(x,291,v.x2+' km')],
      [line(504,127,504,249),['circle',504,127,11,'soft','ink'],['circle',504,249,11,'soft','teal'],
       text(504,78,v.meeting+' km'),text(504,292,v.meeting+' km')],
      [text(300,366,'Cùng vị trí sau '+v.duration+' giờ','teal',31)]]};
  }
  const probes=Object.keys(v).filter(k=>/^mid_\d+_1$/.test(k)).map(k=>k.split('_')[1]);
  if(probes.length===2&&/chỉ số/iu.test(narration)&&/bước|lần/iu.test(narration)&&
    /kiểm|đối chiếu|kết/iu.test(title)&&probes.every(n=>narration.includes(n))){
    const traces=probes.map(n=>Object.entries(v).filter(([key])=>key.startsWith('mid_'+n+'_')).map(([,val])=>val));
    const elements=lessonFacts(source,v);
    if(traces.every((r,i)=>r.length<=5&&elements['element_'+r.at(-1)]?.value===Number(probes[i]))){
      const row=(k:number,y:number)=>[text(85,y,probes[k],'accent',30),
        ...traces[k].flatMap((n,i)=>[['circle',182+57*i,y,22,'soft','teal'],text(182+57*i,y,String(n))]),
        text(517,y,traces[k].length+' lần')];
      return {steps,layers:[[text(84,34,'Tìm'),text(290,34,'Chỉ số đã xét'),text(510,34,'So sánh'),line(20,78,580,78),line(135,79,135,387),line(450,79,450,387)],
        row(0,207),row(1,351)]};
    }
  }
  const cross=source.match(/\b([A-Z])([a-z])\s*[×x]\s*\1\2\b/u);
  if(cross&&v.heterozygous===2&&v.homoRecessive===1&&v.homoDominant===1&&
    /kiểm|tổng/iu.test(title)&&/100\s*(?:%|phần trăm)/iu.test(task)&&
    /trội hoàn toàn/iu.test(source)&&/75/.test(narration)&&/25/.test(narration)){
    const {recessivePct:r,dominantPct:d}=lessonFacts(source,v);
    if(r&&d&&r.value+d.value===100){
      const cell=(j:number,c:string)=>['rect',60+j*120,89,120,135,c,'ink',0];
      return {steps,layers:[
        [text(300,41,'Bốn tổ hợp đồng xác suất'),cell(0,'teal'),cell(1,'teal'),cell(2,'teal'),cell(3,'soft'),
         ...[cross[1]+cross[1],cross[1]+cross[2],cross[1]+cross[2],cross[2]+cross[2]].map((genotype,i)=>text(120+i*120,156,genotype,i===3?'ink':'paper',31))],
        [text(240,268,d.value+'%'),text(480,268,r.value+'%')],
        [text(300,340,d.value+'% + '+r.value+'% = 100%','teal',32)]]};
    }
  }
  if(cross&&v.heterozygous===2&&v.homoRecessive===1&&v.homoDominant===1&&
    /bảng lai|ô lai|punnett|tổ hợp kiểu gen/iu.test(task)&&!/kiểu hình/iu.test(title)){
    const [,upper,lower]=cross;
    const cell=(a:string,b:string,x:number,y:number)=>text(x,y,[a,b].sort().join(''),'teal',34);
    return {steps,layers:[
      [line(120,94,537,94),line(120,226,537,226),line(239,20,239,356),line(390,20,390,356),
        text(315,47,upper),text(469,47,lower),text(179,159,upper),text(179,291,lower)],
      [cell(upper,upper,315,159),cell(upper,lower,469,159)],
      [cell(lower,upper,315,291),cell(lower,lower,469,291)]]};
  }
  if(v.population>v.respondents&&v.respondents>0&&/chưa (?:biết|rõ|nêu).*mời/iu.test(task)&&
    /tự nguyện/iu.test(task)&&!/(?:toàn|cả) (?:khoa|trường) đều/iu.test(task)){
    const width=478*v.respondents/v.population;
    if(width<16||width>462)return;
    return {steps,layers:[
      [text(300,36,'Tổng thể · '+v.population.toLocaleString('vi-VN')),['rect',61,89,478,87,'soft','ink',0]],
      [['rect',61,89,width,87,'teal','teal',0],text(300,221,'Tự nguyện trả lời · '+v.respondents,'teal')],
      [line(60,272,540,272),text(300,335,'Số người được mời · ?','accent',31)]]};
  }
  if(/độc lập/iu.test(task)&&/chưa|không chắc/iu.test(narration)&&/tư liệu|nguồn/iu.test(task)){
    const docs=['nhật ký','hồi ký','báo cáo','biên bản','thư từ','lời kể'].filter(s=>
       narration.toLowerCase().includes(s)&&source.toLowerCase().includes(s));
    if(docs.length===2){
      const sheet=(x:number,name:string)=>[
       ['path','M'+x+' 32h148l44 44v221h-192Z','ink',3,'soft'],
       ['path','M'+(x+148)+' 32v44h44','ink',3,'none'],text(x+96,113,name,'ink',31),
       ...[165,204,243].map(y=>line(x+34,y,x+158,y,'teal'))];
      return {steps,layers:[sheet(42,docs[0]),sheet(366,docs[1]),
        [text(300,139,'?','accent',47),text(300,360,'Hai nguồn có độc lập?','accent',30)]]};
    }
  }
  if(/quá khứ đơn/iu.test(source)&&!/(?:sai|tránh|lỗi|ngoại lệ)/iu.test(task)){
    const sentence=source.match(/\b[A-Z][a-z]+ [a-z]+(?: [a-z]+){0,5} yesterday\./u)?.[0];
    if(sentence&&sentence.length<39&&narration.includes(sentence)&&/yesterday/iu.test(task)){
      const verb=sentence.split(' ')[1];
      if(!verb.endsWith('ed'))return;
      return {steps,layers:[
        [text(300,45,sentence,'ink',25),line(50,230,550,230),line(485,213,485,248),text(485,286,'Hiện tại')],
        [['circle',144,230,11,'teal','ink'],line(144,168,144,213),text(144,132,'yesterday','teal',29)],
        [text(300,357,verb+' · đuôi -ed','accent',28)]]};
    }
    const neg=narration.match(/\b([A-Z][a-z]+) (did not|didn['’]t) ([a-z]+) ([a-z ]{1,25})\./u);
    if(neg&&steps.includes(neg[0])&&neg[0].length<41&&narration.includes('nguyên mẫu')&&neg[3].length<=10){
      return {steps,layers:[
        [text(300,42,neg[0],'ink',23),line(35,95,565,95),line(300,125,300,302)],
        [text(150,154,'Trợ động từ'),text(150,240,neg[2],'accent',32)],
        [text(448,154,'Nguyên mẫu'),text(448,240,neg[3],'teal',32),text(300,357,neg[2]+' + '+neg[3])]]};
    }
  }
}
