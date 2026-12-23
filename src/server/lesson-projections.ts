import {readBoxDimensions} from '@/core/box-diagonal';
import {lessonFacts} from '@/core/lesson-facts';
import {lessonProgram,verbPairs} from '@/core/lesson-program';
import type {GenerateH5Input} from './h5-generator';
import type {Quantities} from '@/core/lesson-calculations';

export function reservedShot(input:GenerateH5Input){
  if(input.groundingMode!=='open-knowledge'||!input.lessonPrompt||input.referenceImageDataUrl||input.hasUploadedImages||input.customInstruction)return;
  const list=input.sequence?.length?[...input.sequence]:[input.beat];
  const i=input.sequence?.length?input.beatIndex??0:0;
  if(!list[i])return;
  list[i]=input.beat;
  return lessonProgram(input.lessonPrompt,list).shots[i];
}

type Row=(string|number)[];
const label=(x:number,y:number,s:string,c='ink',size=26):Row=>['text',x,y,s,c,size];
const line=(x:number,y:number,u:number,v:number,c='ink',w=4):Row=>['line',x,y,u,v,c,w];
const fmt=(n:number)=>n.toLocaleString('vi-VN',{maximumSignificantDigits:8});
// Do not display a rounded operand as part of an exact equation.
const exact=(...numbers:number[])=>numbers.every(n=>Number.isFinite(n)&&Number(n.toPrecision(8))===n);

// The storyboard has no control over coordinates or result values here.
export function projectRelation(input:GenerateH5Input,view:string,v:Quantities,steps:string[]){
  const {narration,title}=input.beat;
  const compose=(...layers:Row[][])=>({steps,layers});
  switch(view){
    case 'scale-comparison':
    case 'scale-inverse':{
      const denominators=[...new Set([...narration.matchAll(/1\s*[:/]\s*(\d+)/gu)].map(m=>+m[1]))].sort((a,b)=>b-a);
      const dims=denominators.map(k=>({k,w:v['lengthCm_'+k],h:v['widthCm_'+k]}));
      if(!dims.length||dims.some(({w,h,k})=>!exact(w,h)||Math.min(w,h,k)<=0||
        Math.abs(w*k-100*v.lengthM)>1e-7||Math.abs(h*k-100*v.widthM)>1e-7))return;
      const [a,b]=dims;
      if(view==='scale-inverse'){
        if(dims.length!==1)return;
        const axis=(x:number,n:number,actual:number,c:string)=>[
          label(x,103,fmt(n)+' cm',c,33),['arrow',x,146,x,251,c,5],label(x,290,fmt(actual)+' m',c,33)];
        return compose([label(300,35,'1:'+a.k+' · Giấy → thực'),...axis(112,a.w,v.lengthM,'accent')],
          [label(300,172,'× '+a.k),label(300,220,'÷ 100'),...axis(488,a.h,v.widthM,'teal')],
          [label(300,364,fmt(v.lengthM)+' × '+fmt(v.widthM)+' = '+fmt(v.areaM2)+' m²')]);
      }
      if(dims.length!==2||!exact(a.k/b.k))return;
      const scale=400/Math.max(b.w,b.h);
      const row=(d:typeof a,y:number,c:string)=>[
        label(300,y-46,'1:'+d.k+' · '+fmt(d.w)+' × '+fmt(d.h)+' cm',c,28),
        line(64,y,64+scale*d.w,y,c,16),line(64,y+35,64+scale*d.h,y+35,c,7)];
      return compose([line(54,64,54,285),...row(a,86,'ink')],row(b,237,'teal'),
        [label(300,354,'Mỗi cạnh × '+fmt(a.k/b.k),'teal',32)]);
    }
    case 'unit-margin':{
      if(!exact(v.price,v.variable,v.margin)||v.price-v.variable!==v.margin||v.margin<=0)return;
      return compose([label(300,40,'Giá bán một sản phẩm'),label(300,103,fmt(v.price)+' đ','ink',34),
        line(268,154,145,232,'accent',5),line(332,154,455,232,'teal',5)],
        [label(145,278,'Biến phí'),label(145,336,fmt(v.variable)+' đ','accent',29)],
        [label(455,278,'Số dư đảm phí'),label(455,336,fmt(v.margin)+' đ','teal',29)]);
    }
    case 'margin-proof':{
      if(!exact(v.breakEven,v.profit)||v.breakEven*v.margin!==v.fixed||v.quantity*v.margin-v.fixed!==v.profit)return;
      const proof=(y:number,n:number,delta:number,c:string)=>[
        label(300,y,fmt(n)+' × '+fmt(v.margin)+' − '+fmt(v.fixed),'ink',26),
        label(300,y+60,'= '+fmt(delta)+' đồng',c,34)];
      const [a,x]=proof(90,v.breakEven,0,'ink'),[b,y]=proof(244,v.quantity,v.profit,'teal');
      return compose([label(300,31,'Sản lượng × Số dư đơn vị − Định phí','ink',23),line(42,204,558,204,'accent',2),label(300,370,'Đơn vị tiền · đồng','ink',21)],[a,x],[b,y]);
    }
    case 'sampling-process':{
      const step=(i:number,title:string,detail:string)=>{
        const y=52+141*i;
        return [['circle',52,y+16,25,'soft','teal'],label(52,y+16,String(i+1)),
          label(340,y,title,'teal',27),label(340,y+43,detail,'ink',23),
          ...(i<2?[['arrow',52,y+48,52,y+121,'teal',4]]:[])];
      };
      return compose(step(0,'Mời ngẫu nhiên','Từ danh sách '+fmt(v.population)+' người'),
        step(1,'Lưu người được mời','Ghi trạng thái phản hồi'),step(2,/liên hệ lại/iu.test(narration)?'Liên hệ lại':'Rà soát và nhắc','Nhóm chưa phản hồi'));
    }
    case 'order-comparison':{
      const at=v.breakEven*v.price,peak=Math.max(at,v.cost,v.revenue);
      if(!exact(at,peak,v.breakEven,v.quantity,v.profit,v.revenue,v.cost)||v.revenue-v.cost!==v.profit||!(peak>0&&at>0))return;
      const column=(x:number,units:number,rev:number,cost:number,profit:number,c:string):Row[]=>[
        label(x,44,fmt(units)+' sản phẩm',c,28),
        label(x,108,'Thu · '+fmt(rev)+' đ','ink',22),line(x-119,144,x-119+238*rev/peak,144,'teal',14),
        label(x,204,'Chi · '+fmt(cost)+' đ','ink',22),line(x-119,240,x-119+238*cost/peak,240,'accent',14),
        label(x,333,profit===0?'Hòa vốn · 0 đ':(profit<0?'Lỗ ':'Lãi ')+fmt(Math.abs(profit))+' đ',c,24)];
      const left=column(149,v.breakEven,at,at,0,'ink'),right=column(451,v.quantity,v.revenue,v.cost,v.profit,'teal');
      return compose([line(300,23,300,360),...left,...right.slice(0,1)],right.slice(1,-1),right.slice(-1));
    }
    case 'parallel-reduction':{
      const product=v.r1*v.r2,sum=v.r1+v.r2;
      if(!exact(product,sum,v.r1,v.r2)||sum<=0||!Number.isFinite(v.resistance)||
        Math.abs(product/sum-v.resistance)>1e-12*Math.abs(v.resistance))return;
      const result='Rₜđ '+(exact(product/sum)?'= ':'≈ ')+fmt(product/sum)+' Ω';
      if(!/nguồn|mạch thay thế|một vòng|vẽ mạch/iu.test(title+' '+narration))
        return compose([label(300,44,'R₁ × R₂','teal'),label(300,107,fmt(v.r1)+' × '+fmt(v.r2)+' = '+fmt(product)+' Ω²','teal',34),line(72,154,528,154)],
          [label(300,208,fmt(v.r1)+' + '+fmt(v.r2)+' = '+fmt(sum)+' Ω','ink',34),label(300,268,'R₁ + R₂')],
          [label(300,352,result,'accent',34)]);
      return compose([['path','M73 166 V68 H452 V135','ink',5,'none'],
        ['rect',430,135,44,104,'soft','teal',0],['path','M452 239 V312 H73 V196','ink',5,'none'],line(35,166,111,166,'ink',4),line(56,196,90,196,'ink',9),
        label(25,135,'+','accent'),label(25,227,'−'),label(150,98,fmt(v.volts)+' V'),label(535,187,'Rₜđ')],
        [label(267,152,fmt(v.r1)+' × '+fmt(v.r2),'teal',29),line(180,184,354,184),label(267,220,fmt(v.r1)+' + '+fmt(v.r2),'ink',29)],
        [label(300,360,result,'teal',30)]);
    }
    case 'ohm-check':{
      const low=Math.min(v.r1,v.r2);
      if(!exact(v.i1,v.i2,v.volts,v.current,v.resistance)||!(v.resistance<low)||v.volts/v.current!==v.resistance||v.r1===v.r2)return;
      const bar=(idx:string,y:number,amps:number,c:string):Row[]=>[
        label(59,y,idx),line(109,y,109+314*amps/Math.max(v.i1,v.i2),y,c,21),label(508,y,fmt(amps)+' A',c,28)];
      return compose([label(300,43,'U / I = '+fmt(v.volts)+' V / '+fmt(v.current)+' A','ink',30),
        line(37,175,563,175),line(109,210,109,367),...bar('I₁',235,v.i1,'teal'),...bar('I₂',331,v.i2,'accent')],
        [label(300,112,'Rₜđ = '+fmt(v.resistance)+' Ω','teal',30)],
        [label(300,383,'Rₜđ < '+fmt(low)+' Ω','ink',23)]);
    }
    case 'base-plane':{
      const box=readBoxDimensions(input.lessonPrompt??'');
      if(!box)return;
      const scale=Math.min(395/v.a,252/v.b);
      const w=v.a*scale,h=v.b*scale;
      if(Math.min(w,h)<65)return;
      const l=260-w/2,r=l+w,t=170-h/2,b=t+h;
      return compose([
        line(l,t,r,t),line(l,t,l,b),line(l,b,r,b,'accent'),line(r,b,r,t,'teal'),
        label(l-24,b,'A'),label(r+24,b,'B'),label(r+24,t,'C'),label(l-24,t,'D'),
        label(260,b+56,fmt(v.a)+' '+box.unit,'accent'),label(r+79,170,fmt(v.b)+' '+box.unit,'teal')],
        [line(r-20,b,r-20,b-20),line(r-20,b-20,r,b-20)],
        [line(l,b,r,t,'ink',3)]);
    }
    case 'support-distance':{
      if(!(v.span>v.at&&v.at>0&&v.load>0&&v.Ay>0&&v.By>0))return;
      const side=(x:number,side:string,d:number,r:number,c:string):Row[]=>[
        label(x,104,side,c,30),label(x,172,fmt(d)+' m'),
        line(x-98,215,x-98+196*d/v.span,215,'ink',9),
        label(x,283,fmt(r)+' kN',c,28),line(x-98,335,x-98+196*r/v.load,335,c,18)];
      return compose([label(300,39,'Khoảng cách và phản lực'),line(300,80,300,369)],
        side(148,'A',v.at,v.Ay,'accent'),side(452,'B',v.span-v.at,v.By,'teal'));
    }
    case 'vertical-equilibrium':{
      if(!exact(v.load,v.Ay,v.By)||v.Ay+v.By!==v.load||!(v.Ay>0&&v.By>0))return;
      const ay=/tìm\s+(?:phản lực\s+)?Ay/iu.test(title);
      const known=ay?'By':'Ay',unknown=ay?'Ay':'By';
      // The head-to-tail construction closes only if the forces balance.
      // Scale distances between arrow tips, independently of playback.
      const split=344-260*v[known]/v.load;
      if(split<112||split>316)return;
      return compose([label(300,35,'ΣFᵧ = 0 · Ay + By = P'),
          ['arrow',194,84,194,344,'accent',6],label(93,214,fmt(v.load)+' kN','accent'),
          line(208,84,286,84,'ink',2),line(208,344,286,344,'ink',2)],
        [['arrow',300,344,300,split,'teal',6],
          label(448,(344+split)/2,known+' = '+fmt(v[known])+' kN','teal',26)],
        [['arrow',300,split,300,84,'ink',6],
          label(448,(84+split)/2,unknown+' = '+fmt(v[unknown])+' kN','ink',26),
          label(300,378,fmt(v.load)+' − '+fmt(v[known])+' = '+fmt(v[unknown])+' kN','accent',26)]);
    }
    case 'reaction':{
      const x=91+418*v.at/v.span;
      const symbol=(s:string)=>steps.join(' ').includes('R_'+s)?'R_'+s:s;
      if(x<143||x>457)return;
      return compose([
        line(91,175,509,175,'ink',10),['arrow',x,71,x,167,'accent',6],
        label(x,38,'P = '+fmt(v.load)+' kN','accent'),label(48,217,'A'),label(541,175,'B'),
        line(91,88,x-14,88,'ink',2),line(91,78,91,98),label((91+x-14)/2,58,fmt(v.at)+' m','ink',24),
        label(300,354,'AB = '+fmt(v.span)+' m')],
        [['arrow',12,175,84,175,'teal',5],label(47,135,symbol('Ax'),'teal',23),
          label(300,210,'Chiều phản lực giả định','ink',20),
          ['arrow',91,300,91,183,'teal',6],['arrow',509,300,509,183,'teal',6],
          label(148,258,symbol('Ay')),label(452,258,symbol('By'))],
        [label(300,257,'ΣFx = 0'),label(300,304,symbol('Ax')+' = 0 kN','teal')]);
    }
    case 'pivot-check':{
      const arm=v.span-v.at;
      if(!exact(v.Ay,v.span,v.load,arm,v.momentB)||Math.abs(v.Ay*v.span-v.momentB)>1e-7||Math.abs(v.load*arm-v.momentB)>1e-7)return;
      if(!(v.at>0&&v.at<v.span&&v.load>0&&v.Ay>0))return;
      // Reserve room for the force and unit directly under the shaft.
      // Every horizontal position is derived from the same pair of supports.
      const force='Ay = '+fmt(v.Ay)+' kN';
      const a=Math.max(90,16+7*force.length),b=540;
      const x=a+(b-a)*v.at/v.span;
      const tail=176+Math.max(18,68*v.Ay/v.load); // leave room for the 13-unit arrowhead
      const load:Row[]=[['arrow',x,88,x,156,'accent',5],label(x,64,fmt(v.load)+' kN','accent',22),
        label(300,302,fmt(v.load)+' × '+fmt(arm)+' = +'+fmt(v.momentB)+' kN·m','accent',26)];
      const product='−Ay × '+fmt(v.span)+' = −'+fmt(v.Ay)+' × '+fmt(v.span)+' = −'+fmt(v.momentB)+' kN·m';
      const reaction:Row[]=[['arrow',a,tail,a,176,'teal',5],label(a,tail+22,force,'teal',23),
        label(300,356,product,'teal',Math.max(20,Math.min(26,Math.floor(852/product.length))))];
      const first=steps[1]||'';
      const reactionFirst=/Ay|Aᵧ|V_A|phản lực/iu.test(first);
      return compose([label(300,28,'Tâm quay B · ΣM(B) = 0'),line(a,166,b,166,'ink',8),
        ['circle',b,166,12,'soft','ink'],label(b,208,'B'),label(a,130,'A'),
        label(335,210,'Tay đòn tải · '+fmt(arm)+' m','ink',22)],
        reactionFirst?reaction:load,reactionFirst?load:reaction);
    }
    case 'branch-sum':{
      if(![v.i1,v.i2,v.current].every(n=>Number.isFinite(n)&&n>0)||Math.abs(v.i1+v.i2-v.current)>1e-10*v.current)return;
      const rounded=!exact(v.i1,v.i2,v.current);
      if(rounded&&(![v.volts,v.r1,v.r2].every(n=>Number.isFinite(n)&&n>0)||
        v.volts/v.r1!==v.i1||v.volts/v.r2!==v.i2))return;
      const amps=(n:number)=>(exact(n)?' = ':' ≈ ')+fmt(n)+' A';
      const branch=(y:number,c:string,name:string,i:number):Row[]=>[
        line(94,194,94,y,c),line(94,y,506,y,c),line(506,y,506,194,c),
        ['path','M281 '+(y-12)+'l24 12 -24 12Z',c,2,c],label(300,y-37,name+amps(i),c,28)];
      return compose([line(15,194,90,194,'ink',6),line(510,194,585,194,'ink',6),
        ['path','M43 183l21 11 -21 11Z','ink',2,'ink'],['path','M536 183l21 11 -21 11Z','ink',2,'ink'],
        ...branch(79,'teal','I₁',v.i1),...branch(285,'accent','I₂',v.i2),
        ['circle',94,194,8,'ink','ink'],['circle',506,194,8,'ink','ink'],label(130,194,'A'),label(470,194,'B')],
        [label(300,194,'I = I₁ + I₂','ink',30)],
        [label(300,355,rounded?'I'+amps(v.current):fmt(v.i1)+' A + '+fmt(v.i2)+' A = '+fmt(v.current)+' A','teal',34)]);
    }
    case 'branch-scale':{
      const bars=[v.i1,v.i2,v.current].map((n,i):Row[]=>{
        const x=162+i*165,h=224*n/v.current,c=['teal','accent','ink'][i];
        return [['rect',x-45,304-h,90,h,c,'none',0],label(x,267-h,fmt(n)+' A',c,27),
          label(x,351,['I₁','I₂','I'][i])];
      });
      return compose([label(62,32,'I (A)'),line(62,60,62,304),line(62,304,562,304),label(28,304,'0'),...bars[0]],bars[1],bars[2]);
    }
    case 'relative-velocity':{
      if(!(v.v1>v.v2&&v.v2>0&&v.v1-v.v2===v.closingSpeed))return;
      const vector=(n:number,y:number,name:string,c:string):Row[]=>[
        label(67,y,name,c),['arrow',142,y,142+394*n/v.v1,y,c,6],label(300,y-39,fmt(n)+' km/h',c)];
      return compose([...vector(v.v1,80,'A','ink'),...vector(v.v2,177,'B','teal')],
        [line(48,220,552,220,'ink',2),label(300,259,'Theo xe B · B đứng yên')],
        vector(v.closingSpeed,357,'A/B','accent'));
    }
    case 'sample-rate':{
      const percent=100*v.votes/v.respondents;
      if(!(percent>0&&percent<100))return;
      const x=48+504*percent/100;
      return compose([label(300,36,'Nhóm trả lời · '+fmt(v.respondents)+' người'),['rect',48,94,504,86,'soft','ink',0]],
        [['rect',48,94,x-48,86,'teal','none',0],label(300,240,fmt(v.votes)+' / '+fmt(v.respondents),'ink',34)],
        [label(300,330,(exact(percent)?'':'≈ ')+fmt(percent)+'%','teal',44)]);
    }
    case 'parent-cross':{
      const pair=input.lessonPrompt?.match(/\b([A-Z])([a-z])\s*[×x*]\s*\1\2\b/u);
      if(!pair||pair[1].toLowerCase()!==pair[2])return;
      const name=pair[1]+pair[2];
      const parent=(x:number):Row[]=>[['circle',x,120,67,'soft','ink'],label(x,120,name,'ink',40)];
      return compose([...parent(139),label(300,120,'×','ink',39),...parent(461)],
        [line(139,191,139,240),line(461,191,461,240),line(139,240,461,240),line(300,240,300,283)],
        [label(300,325,'Đời con?','teal',37)]);
    }
    case 'phenotype':{
      const ledger=lessonFacts(input.lessonPrompt??'',v);
      const dom=ledger.dominantPct,rec=ledger.recessivePct;
      if(!dom||!rec||!v.homoDominant||!v.heterozygous||!v.homoRecessive)return;
      const part=(x:number,n:number,pair:string,c:string):Row[]=>[
        label(x+62*n,46,pair),['rect',x,93,124*n,88,c,'ink',0],label(x+62*n,229,fmt(n*25)+'%')];
      const n=v.homoDominant,m=v.heterozygous;
      const gene=input.lessonPrompt?.match(/\b([A-Z]) quy định/u)?.[1];
      if(!gene)return;
      const a=gene.toLowerCase();
      const paint=(basis:string,other:string)=>({
        đỏ:'#e02838',vàng:'#facc15',trắng:'#ffffff',đen:'#000000',tím:'#9934c7',hồng:'#f48ab1'
      } as Record<string,string>)[basis.trim().toLowerCase()]??other;
      const d=paint(dom.basis,'accent'),r=paint(rec.basis,'teal');
      return compose([...part(52,n,gene+gene,d),...part(52+124*n,m,gene+a,d),...part(52+124*(m+n),v.homoRecessive,a+a,r)],
        [line(52,267,52+124*(m+n),267,d,5),label(52+62*(m+n),325,dom.basis+' · '+dom.value+'%','ink',25)],
        [line(56+124*(m+n),267,548,267,r,5),label(480,325,rec.basis+' · '+rec.value+'%','ink',23)]);
    }
    case 'comparison-count':{
      const facts=lessonFacts(input.lessonPrompt??'',v);
      const a=Object.keys(facts).filter(k=>k.startsWith('element_')).map(k=>facts[k].value);
      const targets=Object.keys(v).filter(k=>/^mid_\d+_1$/.test(k)).map(k=>Number(k.split('_')[1]));
      if(targets.length!==2||!a.length||a.length>16||a.some((n,i)=>i>0&&a[i-1]>=n))return;
      const lanes:Row[][]=[];
      for(const [j,target] of targets.entries()){
        const seq=a.indexOf(target)+1;
        const hops=Object.keys(v).filter(k=>k.startsWith('mid_'+target+'_')).length;
        if(!seq||a[v['mid_'+target+'_'+hops]]!==target)return;
        const y=110+172*j;
        lanes.push([label(88,y+24,'Tìm '+target,'ink',25),...[seq,hops].flatMap((count,k):Row[]=>[
          ...Array.from({length:count},(_,i):Row=>['circle',198+i*287/a.length,y+k*55,Math.min(13,118/a.length),k?'teal':'accent','none']),
          label(544,y+k*55,count+' lần','ink',24)])]);
      }
      return compose([label(150,34,'Tuần tự','accent'),label(450,34,'Nhị phân','teal'),line(37,215,563,215),
        ...lanes.map(lane=>lane[0])],...lanes.map(lane=>lane.slice(1)));
    }
    case 'sold-rate':case 'available-rate':{
      const sold=view==='sold-rate',d=sold?v.soldRooms:v.totalRooms;
      const rate=v.roomRevenue/d;
      if(!Number.isInteger(rate)||d<=0)return;
      if(!sold){
        const x=48+504*v.soldRooms/d;
        return compose([label(300,40,'Doanh thu · '+fmt(v.roomRevenue)+' đ'),['rect',48,98,504,65,'soft','ink',1]],
          [['rect',48,98,x-48,65,'teal','none',0],label(300,222,fmt(v.soldRooms)+' bán + '+fmt(d-v.soldRooms)+' trống')],
          [label(300,330,'RevPAR = '+fmt(rate)+' đ/phòng khả dụng','teal',24)]);
      }
      return compose([label(300,58,fmt(v.roomRevenue)+' đ','ink',38),line(60,151,540,151),label(300,235,'Phòng bán')],
        [label(300,196,fmt(d),'teal',32)],[label(300,314,'ADR = '+fmt(rate)+' đ/phòng bán','teal',27)]);
    }
    case 'physical-room':{
      // Use one scale for both axes. The player fits this 600 × 400
      // drawing in either orientation, preserving the physical proportions.
      const {lengthM,widthM}=v;
      if(!exact(lengthM,widthM)||lengthM<=0||widthM<=0)return;
      const across=fmt(lengthM)+' m',side=fmt(widthM)+' m';
      // Reserve the dimension text and a clear gap outside the right edge.
      const sideSpace=side.length*25*.73;
      const maxW=Math.min(410,600-2*(sideSpace+32));
      const scale=Math.min(maxW/lengthM,267/widthM);
      const w=lengthM*scale,h=widthM*scale;
      if(!Number.isFinite(scale)||Math.min(w,h)<6)return;
      // For narrow footprints keep the title outside the walls. Never
      // stretch one dimension just to make the text fit inside.
      const outside=w<190||h<65;
      const cx=300,cy=outside?212:168;
      const x=cx-w/2,y=cy-h/2;
      return compose([['rect',x,y,w,h,'soft','ink',1],label(cx,outside?36:cy,'Phòng thực')],
        [label(cx,y+h+35,across,'teal',28)],
        [label(x+w+20+sideSpace/2,cy,side,'accent',25)]);
    }

    case 'section':{
      // Rotate the complete plane for a long vertical edge, including labels.
      if(v.h>3*v.baseDiagonal){
        // Keep the upright section to scale. Enlarge the right-angle corner
        // separately instead of enlarging one axis or moving C to D′.
        const w=292*v.baseDiagonal/v.h;
        if(w<20)return;
        const x=120+w;
        const arm=Math.min(14,w/3);
        return compose([
          ['rect',120,50,w,292,'soft','ink',2],
          label(88,50,'A′'),label(x+30,50,'C′'),label(88,342,'A'),label(x+30,342,'C'),
          label(416,50,'Mặt cắt ACC′A′'),label(416,101,'Góc tại C','ink',24)],
          [line(120,342,x,342,'teal',6),line(x,342,x,50,'teal',6),
           line(x-arm,342,x-arm,342-arm),line(x-arm,342-arm,x,342-arm),
           line(322,263,476,263,'teal',6),line(476,263,476,143,'teal',6),
           line(448,263,448,235),line(448,235,476,235),label(515,263,'C'),label(397,224,'90°')],
          [line(120,342,x,50,'accent',4),label(413,342,'AC ⊥ CC′','teal',28)]);
      }
      const tall=v.h>v.baseDiagonal;
      const scale=Math.min(434/Math.max(v.h,v.baseDiagonal),255/Math.min(v.h,v.baseDiagonal));
      const w=Math.max(v.h,v.baseDiagonal)*scale,h=Math.min(v.h,v.baseDiagonal)*scale;
      if(h<40)return;
      const l=300-w/2,r=300+w/2,t=190-h/2,b=190+h/2;
      const A=tall?[r,t]:[l,b],C=[r,b],P=tall?[l,b]:[r,t];
      return compose([label(300,t-81,'Mặt cắt ACC′A′'),['rect',l,t,w,h,'soft','ink',1],label(l-28,t,'A′'),label(r+26,b,'C'),
        label(A[0]+(tall?24:-24),A[1],'A'),label(P[0]+(tall?-25:25),P[1],'C′')],
        [line(A[0],A[1],C[0],C[1],'teal',6),line(C[0],C[1],P[0],P[1],'teal',6),
         line(r-18,b,r-18,b-18),line(r-18,b-18,r,b-18)],
        [line(A[0],A[1],P[0],P[1],'accent',5),label(300,b+84,'AC ⊥ CC′','teal',29)]);
    }
    case 'net':case 'net-check':{
      if(!(v.revenue>0&&v.cost>0&&v.profit>=0))return;
      if(!exact(v.cost,v.revenue,v.profit)||v.revenue-v.cost!==v.profit)return;
      if(view==='net-check')return compose([label(300,38,'Số dư đảm phí'),label(300,103,fmt(v.quantity)+' × '+fmt(v.margin),'teal',34)],
        [line(60,150,540,150),label(300,210,'Trừ định phí '+fmt(v.fixed)+' đ')],
        [label(300,320,'Lãi '+fmt(v.profit)+' đ','accent',36)]);
      // Use a subtraction ledger instead of repeating the margin split.
      return compose([label(300,39,fmt(v.quantity)+' sản phẩm','teal',26),line(63,80,537,80),
        label(160,133,'Doanh thu'),label(395,133,fmt(v.revenue)+' đ','ink',29),
        line(63,263,537,263),line(262,99,262,239)],
        [label(47,208,'−','accent',32),label(160,208,'Chi phí'),label(395,208,fmt(v.cost)+' đ','accent',29)],
        [label(160,331,'Lãi'),label(395,331,fmt(v.profit)+' đ','teal',32)]);
    }
    case 'ledger':
      return compose([label(150,40,'Nợ'),label(450,40,'Có'),line(15,72,585,72),line(300,72,300,375),
        label(448,120,'Doanh thu'),label(450,169,fmt(v.revenue),'teal',31)],
        [label(150,120,'Chi phí'),label(150,169,fmt(v.cost),'ink',31),label(150,228,'Lãi'),label(150,269,fmt(v.profit),'accent',29)],
        [line(24,303,576,303),...[150,450].map(x=>label(x,347,fmt(v.revenue)+' đ','teal'))]);
    case 'substitute':{
      const b=/xe B/iu.test(narration.match(/xét xe [AB]/iu)?.[0]??(/xe [AB]/iu.test(title)?title:narration)),x=b?v.x2:v.x1,s=b?v.v2:v.v1,d=s*v.duration;
      if(!exact(s,x,v.duration,d,v.meeting)||Math.abs(d+x-v.meeting)>1e-8)return;
      return compose([label(300,44,'Xe '+(b?'B':'A')+' · '+fmt(v.duration)+' giờ'),label(300,109,fmt(s)+' × '+fmt(v.duration)+' = '+fmt(d)+' km','teal',31)],
        [['arrow',79,206,523,206,'accent',6],label(87,253,fmt(x)+' km'),label(503,253,fmt(v.meeting)+' km')],
        [label(300,344,fmt(d)+' + '+fmt(x)+' = '+fmt(v.meeting)+' km','accent',32)]);
    }
    case 'inflection':{
      const pairs=verbPairs([narration,...(input.beat.diagramLabels??[])].join(' ')).slice(0,2);
      const branch=(y:number,pre:string,c:string):Row[]=>[label(153,y,pre,c,30),
        label(450,y,pairs.map(pair=>pair[pre==='Khẳng định'?0:1]).join(' / '),'ink',27)];
      return compose([label(151,28,'Dạng câu'),label(452,28,'Động từ'),line(31,64,566,64),
        label(151,116,'Khẳng định','teal',26),label(448,116,pairs.map(p=>p[0]).join(' / '),'teal',25),
        line(293,85,293,370)],
        branch(221,"didn't",'accent'),branch(327,'Did … ?','accent'));
    }
    case 'equipotential':{
      const branch=(y:number,name:string,c:string):Row[]=>[line(62,y,195,y),line(405,y,538,y),
        ['rect',195,y-31,210,62,'soft',c,2],label(300,y,name+' · '+fmt(v.volts)+' V',c,28),
        ['circle',62,y,8,'ink','ink'],['circle',538,y,8,'ink','ink']];
      return compose([line(62,100,62,340),line(538,100,538,340),label(62,48,'A'),label(538,48,'B'),
        label(300,48,'U = '+fmt(v.volts)+' V','ink',32)],
        branch(144,'R₁','teal'),branch(304,'R₂','accent'));
    }
    case 'search-question':{
      const a=input.lessonPrompt?.match(/\[(-?\d+(?:,\s*-?\d+)+)\]/u)?.[1].split(',').map(Number);
      const target=(title+' '+narration).match(/tìm (?:số )?(\d+)/iu)?.[1];
      if(!a||!target||a.length<3||a.length>10||a.some(n=>Math.abs(n)>999))return;
      const x=(i:number)=>54+492*i/(a.length-1);
      const countQuestion=/(?:mấy|bao nhiêu) (?:lần|bước)|số (?:lần|bước) so sánh/iu.test(narration);
      const both=/tìm (?:số )?(\d+)\s+(?:rồi|và|sau đó) (?:tìm )?(?:số )?(\d+)/iu.exec(narration);
      const requested=both?both[1]+' và '+both[2]:target;
      const indexQuestion=/chỉ số[^?]{0,60}\?|vị trí (?:nào|bao nhiêu)/iu.test(narration)&&!countQuestion;
      if(indexQuestion){
        // Leave the inner values covered until the first comparison.
        return compose([label(300,38,'Mảng tăng · '+a.length+' phần tử'),
          line(81,184,519,184),label(84,233,'Chỉ số 0'),label(506,233,'Chỉ số '+(a.length-1)),
          ['circle',81,184,10,'teal','ink'],['circle',519,184,10,'teal','ink'],
          label(81,127,String(a[0]),'teal',32),label(519,127,String(a.at(-1)),'teal',32)],
          [label(300,123,'Tìm '+target,'accent',33)],
          [label(300,335,'Chỉ số giữa đầu tiên?','accent',32)]);
      }
      const ask=countQuestion?'Mấy lần so sánh?':'Tìm ở đâu?';
      return compose([label(300,42,'Mảng tăng dần'),...a.map((n,i)=>label(x(i),125,String(n),'teal',25))],
        [line(28,168,572,168),...a.map((_,i)=>label(x(i),212,String(i),'ink',22)),label(300,267,'Chỉ số')],
        [label(300,350,'Tìm '+requested+' · '+ask,'accent',both?23:26)]);
    }
  }
}
