import {actionDrawing} from './lesson-action-drawing';
import {solvedDrawing} from './lesson-solved-drawing';
import {parseComparison} from '@/core/lesson/solution';
import {columnCues} from '@/core/lesson/cues';
import {calculationChain} from '@/core/lesson/calculation-chain';
import {renderPlan} from '@/core/lesson/render-plan';
import {stepDrawing} from './lesson-step-drawing';
import {scalarStep} from '@/core/lesson-scalar';
import {lessonCalculations} from '@/core/lesson-calculations';
import {comparativeCorrection,comparisonExamples,agreementPair,queueBlocks,regularComparisons,wrongComparisons} from '@/core/lesson-operations';
import {solvedRelations,relationView,relationConflicts} from '@/core/lesson-relations';
import type {GenerateH5Input} from './h5-generator';

type Row=(number|string)[];
const text=(x:number,y:number,s:string,c='ink',size=29):Row=>['text',x,y,s,c,size];
const line=(x:number,y:number,x2:number,y2:number,c='ink',w=4):Row=>['line',x,y,x2,y2,c,w];
const rod=(x:number,y:number,u:number,v:number,c:string,w:number):Row=>[...line(x,y,u,v,c,w),'rod'];
const rect=(x:number,y:number,w:number,h:number,c='soft',stroke='ink'):Row=>['rect',x,y,w,h,c,stroke,5];
const fmt=(n:number)=>n.toLocaleString('vi-VN',{maximumFractionDigits:8,useGrouping:false});
const pct=(n:number)=>fmt(n)+'%';

// The same relation is resolved again at compile time, including model retries.
// Never let alternate JSON substitute a new quantity, direction or label.
export function relationDrawing(input:GenerateH5Input,view:string){
  const {beat,lessonPrompt:source}=input;
  if(!source)return;
  const data=solvedRelations(source);
  if(view!=='scalar'&&view!=='calculation-chain'&&relationView(source,beat,data)!==view)return;
  const s=beat.narration;
  const problems=relationConflicts(source,[s,...beat.diagramLabels??[]]);
  if(problems.length)throw Error(problems.join(' '));
  const plan=renderPlan(data,beat,view);
  const repeated=input.varietyPlan?.priorScenes?.some(p=>p.html.includes('data-projection="'+view+'"'));
  if(plan.sequence)return actionDrawing(plan.sequence,s,repeated);
  if(view==='calculation-chain'){
    const chain=calculationChain(source,s);
    if(!chain?.steps)throw Error(chain?.error??'Không đủ dữ kiện cho chuỗi phép tính.');
    plan.steps=chain.steps;plan.required=chain.steps.map(step=>step.id);
  }
  if(repeated&&view==='event-probability'&&data.operations.trials?.n===3&&data.operations.trials.ways===3){
    const {n,k,trait,ways,total}=data.operations.trials;
    // Bind outcome symbols to their narrated trait. Derive the favourable
    // strings rather than echoing a list invented by the speaker.
    const symbols=[...new Set([...s.matchAll(/\b[A-Z]{3}\b/g)].map(x=>x[0]))];
    if(symbols.length===ways&&data.operations.phenotype){
      const [hit,miss]=[trait,data.operations.phenotype.find(x=>x!==trait)!].map(name=>
        input.sequence?.map(b=>new RegExp(name+'\\s+([A-Z])\\b','u').exec(b.narration)?.[1]).find(Boolean));
      if(hit&&miss&&hit!==miss){
        const favourable=Array.from({length:total},(_,v)=>v.toString(2).padStart(n,'0'))
          .filter(bits=>bits.split('1').length-1===k).reverse()
          .map(bits=>[...bits].map(bit=>bit==='1'?hit:miss).join(''));
        if(!favourable.every(code=>symbols.includes(code)))throw Error('Chuỗi kết quả không khớp số cây '+trait+'.');
        return question('P',['Đúng '+k+' cây '+trait,'Xác suất mỗi chuỗi','Cộng xác suất'],
          [text(300,24,'C('+n+','+k+') = '+ways+' cách'),
           ...favourable.flatMap((code,i)=>[line(300,59,110+i*190,131,'teal',3),text(110+i*190,168,code,'ink',42)])],
          favourable.map((_,i)=>text(110+i*190,235,'1/'+total,'accent',36)),
          [line(44,292,556,292),text(300,352,ways+'/'+total+' = '+pct(100*ways/total),'teal',42)]);
      }
    }
    const rows=Array.from({length:n},(_,j)=>Array.from({length:n},(_,i)=>Number((j+i)%n<k)));
    return compose(['Đúng '+k+' cây '+trait,'Mỗi chuỗi có xác suất như nhau','Cộng xác suất'],
      [text(300,26,'C('+n+','+k+') = '+ways+' cách'),
       ...rows.flatMap((a,j)=>a.map((v,i)=>['circle',90+i*88,88+j*80,24,v?'teal':'soft','ink'])),
       text(185,309,'Tô màu · '+trait,'teal',24)],
      rows.map((_,j)=>text(444,88+j*80,'1/'+total,'accent',33)),
      [line(34,337,566,337),text(300,374,ways+'/'+total+' = '+pct(100*ways/total),'teal',35)]);
  }
  const projected=solvedDrawing(plan,data)??stepDrawing(plan,data,repeated);
  if(projected)return projected;
  function compose(steps:string[],...layers:Row[][]){
    return {steps,layers};
  }
  // Show the quantity being solved for from the start. Its value appears
  // only at the result cue and becomes unknown again on reverse seek.
  function question(label:string,steps:string[],...layers:Row[][]){
    return {...compose(steps,...layers),foundation:[],preview:[null,null,[label+' = ?']]};
  }
  switch(view){
    case 'border-corners':{
      const {a,b,width}=data.inset!,k=Math.min(460/a,206/b);
      const w=k*a,h=k*b,d=k*width,x=300-w/2,y=157-h/2;
      return compose(['Cộng bốn dải','Bốn góc bị trùng','Trừ phần trùng'],
        [text(300,23,fmt(2*width*a)+' + '+fmt(2*width*b)+' = '+fmt(2*width*(a+b))+' m²'),
          rect(x,y,w,h,'soft'),rect(x+d,y+d,w-2*d,h-2*d,'paper')],
        [...[x,x+w-d].flatMap(u=>[y,y+h-d].map(v=>rect(u,v,d,d,'accent'))),
          text(300,303,'4 × '+fmt(width)+' × '+fmt(width)+' = '+fmt(4*width**2)+' m²','accent')],
        [text(300,365,fmt(2*width*(a+b))+' − '+fmt(4*width**2)+' = '+fmt(2*width*(a+b-2*width))+' m²','teal',34)]);
    }
    case 'base-hypotenuse':{
      const [a,b]=data.operations.baseEdges!,diag=data.operations.diagonal!.base;
      const k=Math.min(360/a,216/b),x=280-a*k/2,y=262,u=x+k*a,v=y-k*b;
      return compose(['Góc vuông tại B','Bình phương hai cạnh','Lấy căn bậc hai'],
        [line(x,y,u,y),line(u,y,u,v),line(u-17,y,u-17,y-17),line(u-17,y-17,u,y-17),
          text(x-22,y,'A'),text(u+25,y,'B'),text(u,v-25,'C'),
          text(280,y+27,'AB = '+a+' cm'),text(u+76,(y+v)/2,b+' cm')],
        [line(x,y,u,v,'teal',6),text(300,337,'AC² = '+a+'² + '+b+'² = '+(a*a+b*b)+' cm²')],
        [text(300,385,'AC = '+diag+' cm','teal',33)]);
    }
    case 'gerund-comparison':case 'comparison-review':{
      const [subject,verb,adj,than,obj]=parseComparison(s,source)!;
      const example=[subject,verb,adj,than,obj].join(' ');
      if(view==='gerund-comparison')return compose(['So sánh hai hoạt động','Dùng đuôi -er và than','Danh động từ làm chủ ngữ'],
        [text(300,37,subject,'teal',35),line(154,83,446,83,'teal'),
          text(300,143,obj,'accent',34),line(30,197,570,197),text(98,338,'Chủ ngữ','ink',23)],
        [text(300,245,example,'ink',24)],
        [text(373,338,subject+' → '+verb,'teal',32)]);
      return compose(['Câu so sánh đúng','Bỏ dấu so sánh thừa','Hòa hợp chủ ngữ'],
        [text(300,55,example,'teal',28),line(38,115,562,115)],
        [[...text(185,182,'more','accent',36),'strike'],text(391,182,adj,'ink',36),line(38,253,562,253)],
        [text(300,323,'Số ít → is   ·   Số nhiều → are','ink',28)]);
    }
    case 'series-solve':{
      const {r1,r2,u,r,i}=data.circuit!;
      return question('I',['Mắc nối tiếp','Tổng điện trở','Dòng điện chung'],
        [line(40,91,91,91),line(241,91,359,91),line(509,91,560,91),rect(91,60,150,62,'soft','teal'),text(166,91,fmt(r1)+' Ω'),rect(359,60,150,62,'soft','accent'),text(434,91,fmt(r2)+' Ω'),text(300,25,'U = '+fmt(u)+' V'),line(60,255,540,255)],
        [text(300,197,'R = '+fmt(r1)+' + '+fmt(r2)+' = '+fmt(r)+' Ω')],
        [text(300,330,'I = '+fmt(u)+' V / '+fmt(r)+' Ω '+(Math.abs(i-Number(i.toFixed(8)))<1e-10?'=':'≈')+' '+fmt(i)+' A','teal',32)]);
    }
    case 'series-input':{
      const {r1,r2,u}=data.circuit!;
      return compose(['Một nguồn điện','Hai điện trở nối tiếp','Điện áp và công suất'],
        [['path','M92 167V82H226 M92 207V304H226','ink',4,'none'],line(365,82,525,82),line(525,82,525,304),line(525,304,365,304),['circle',525,193,9,'ink','ink'],
          rect(226,55,139,54,'soft','teal'),rect(226,277,139,54,'soft','accent'),
          line(43,167,141,167),line(66,207,118,207),
          text(41,130,'+'),text(41,239,'−'),text(182,188,fmt(u)+' V','teal')],
        [text(296,24,'R₁ = '+fmt(r1)+' Ω'),text(296,366,'R₂ = '+fmt(r2)+' Ω')],
        [text(378,188,'U₁, U₂ · P₁, P₂ ?','accent',24)]);
    }
    case 'sentence-parts':{
      const [subject,verb,adj,than,obj]=parseComparison(s,source)!;
      return compose(['Chủ ngữ và động từ','Tính từ so sánh','Đối tượng so sánh'],
        [text(300,30,subject+' '+verb+' '+adj+' '+than+' '+obj,'ink',26),
         line(34,84,566,84),text(148,139,subject,'teal'),text(448,139,verb,'teal'),
         text(148,194,'Chủ ngữ'),text(448,194,'Động từ'),line(300,94,300,214),line(34,229,566,229),line(34,311,566,311)],
        [text(300,269,adj+' '+than,'accent',36)],
        [text(300,356,obj,'ink',31)]);
    }
    case 'remove-double-comparative':{
      const word=comparativeCorrection(source,s)!;
      const example=/\b([A-Z][a-zA-Z ]{0,25} (?:is|are)) more ([a-z]+er than [a-zA-Z ]{1,30})[.!]/u.exec(s);
      if(example&&s.includes(example[1]+' '+example[2]))return compose(['Câu sai','Bỏ more','Câu đúng'],
        [text(300,39,'Sai','accent'),text(300,102,example[1]+' more '+example[2],'ink',26),line(40,242,560,242)],
        [[...text(212,179,'more','accent',34),'strike'],text(384,179,word,'ink',34)],
        [text(300,288,'Đúng','teal'),text(300,353,example[1]+' '+example[2],'teal',26)]);
      return compose(['Sai · lặp dấu so sánh','Bỏ more','Giữ đuôi -er'],
        [text(300,35,'Sai','accent'),text(300,106,'more '+word,'ink',38),line(40,196,560,196),
         text(300,253,'Đúng','teal')],[['arrow',300,133,300,182,'accent',4]],
        [text(300,337,word,'teal',46)]);
    }
    case 'queue-entry':{
      const [a,b]=data.operations.deque!.trace[1].queue;
      return compose(['Hàng đợi rỗng','Vào từ cuối','Ra từ đầu'],
        [text(300,31,'Ban đầu · deque() = []'),line(35,113,565,113),line(35,256,565,256)],
        [text(208,292,'Đầu'),text(392,292,'Cuối'),rect(151,140,114,90),rect(335,140,114,90),text(208,185,a,'teal',40),text(392,185,b,'ink',40),
         ['arrow',550,185,449,185,'teal',4]],
        [rect(14,150,81,70,'paper','accent'),text(55,185,'Ra','accent',27),['arrow',151,185,95,185,'accent',5],text(300,366,'popleft() → '+a,'accent',35)]);
    }
    case 'rate-shares':{
      const [a,b]=data.pool!.rates;
      // Independent denominators. Keep even a tiny share legible by
      // labelling it outside the bar, with a leader at its midpoint.
      const strip=(label:string,y:number,u:number,v:number)=>{
        const split=42+516*u/(u+v);
        return [text(300,y,label+' · '+(u+v)+' lượt'),
          rect(42,y+30,split-42,36,'teal','teal'),rect(split,y+30,558-split,36,'accent','accent'),
          line((42+split)/2,y+66,150,y+97,'teal',3),line((558+split)/2,y+66,450,y+97,'accent',3),
          text(150,y+119,'Bài '+a.name+' · '+u,'teal',27),text(450,y+119,'Bài '+b.name+' · '+v,'accent',27)];
      };
      const exposureFirst=s.search(/hiển thị/iu)<s.search(/tương tác/iu);
      const exposure=(y:number)=>strip('Hiển thị',y,a.n,b.n);
      const engagement=(y:number)=>strip('Tương tác',y,a.x,b.x);
      const labels=['Lượt hiển thị','Lượt tương tác'];
      return compose([...(exposureFirst?labels:labels.reverse()),'Mẫu số · lượt hiển thị'],
        (exposureFirst?exposure:engagement)(24),(exposureFirst?engagement:exposure)(207),
        [text(300,378,'Mẫu số = '+a.n+' + '+b.n+' = '+(a.n+b.n),'teal',27)]);
    }
    case 'rate-input':{
      const [a,b]=data.pool!.rates;
      // Counts have different units. Do not partition an exposure bar by events.
      const column=(x:number,r:typeof a)=>[text(x,47,'Bài '+r.name),text(x,169,String(r.x),'teal',37),
         text(x,334,String(r.n),'accent',37)];
      return compose(['Mỗi cột là một bài','So sánh từng hàng','Hai đại lượng khác nhau'],
        [line(30,94,570,94),line(30,252,570,252),line(237,21,237,379),line(415,21,415,379),
         text(122,169,'Tương tác'),text(122,334,'Hiển thị'),...column(335,a)],
        column(493,b),[line(255,379,565,379,'accent',4)]);
    }
    case 'series-sum':{
      const {r1,r2,r}=data.circuit!;
      return compose(['Hai điện trở nối tiếp','Cộng trị số','Điện trở tương đương'],
        [text(150,45,'R₁ · '+fmt(r1)+' Ω'),text(450,45,'R₂ · '+fmt(r2)+' Ω'),
          line(30,110,570,110),rect(70,87,160,46,'paper'),rect(370,87,160,46,'paper'),
          text(300,277,'Điện trở tương đương')],
        [text(300,196,fmt(r1)+' Ω + '+fmt(r2)+' Ω')],
        [text(300,350,'R = '+fmt(r)+' Ω','teal',39)]);
    }
    case 'scalar':{
      const step=scalarStep(source,s);
      if(!step||step.error!==undefined)return;
      const {a,b,sign,result,unit}=step;
      const format=(v:number)=>v.toLocaleString('vi-VN',{maximumSignificantDigits:14});
      const action:Record<string,string>={'+':'Cộng','−':'Trừ','×':'Nhân','÷':'Chia'};
      return compose(['Dữ kiện',action[sign],(format(result)+' '+unit).trim()],
        [text(147,54,format(a),'teal'),text(453,54,format(b),'teal'),
          line(147,94,147,184),line(453,94,453,184),line(147,184,249,184),line(351,184,453,184)],
        [text(300,184,sign,'ink',45),line(300,235,300,281)],
        [text(300,341,(format(result)+' '+unit).trim(),'accent',37)]);
    }
    case 'branch-ratios':{
      const {volts,r1,r2,i1,i2}=lessonCalculations(source).values;
      if(![volts,r1,r2,i1,i2].every(n=>n>0&&Number.isFinite(n)))return;
      const branch=(x:number,r:number,i:number,c:string)=>[
        text(x,130,fmt(volts)+' V',c),line(x-94,175,x+94,175,c),
        text(x,220,fmt(r)+' Ω'),text(x,334,(Number(i.toFixed(4))===i?'= ':'≈ ')+fmt(Number(i.toFixed(4)))+' A',c,31)];
      return compose(['Cùng điện áp hai đầu','I₁ = U / R₁','I₂ = U / R₂'],
        [text(145,38,'Nhánh 1'),text(455,38,'Nhánh 2'),line(300,20,300,366),line(44,76,554,76)],
        branch(145,r1,i1,'teal'),branch(455,r2,i2,'accent'));
    }
    case 'fit-factors':case 'fit-loss':{
      const [w,h,W,H]=data.operations.frame!;
      const gcd=(a:number,b:number):number=>b?gcd(b,a%b):a;
      const ratio=(a:number,b:number)=>a/gcd(a,b)+'/'+b/gcd(a,b);
      const row=(y:number,label:string,expr:string,c:string)=>[text(300,y,label,c),text(300,y+55,expr,'ink',32)];
      if(view==='fit-factors')return compose(['Ảnh gốc · '+ratio(w,h),'Khung đích · '+ratio(W,H),'So sánh hệ số thu'],
        [...row(40,'Chiều rộng (px)',W+' / '+w+' = '+ratio(W,w),'teal'),line(38,149,562,149)],
        row(197,'Chiều cao (px)',H+' / '+h+' = '+ratio(H,h),'accent'),
        [text(300,350,ratio(W,w)+(W*h>H*w?' > ':W*h===H*w?' = ':' < ')+ratio(H,h),'teal',38)]);
      const wide=W*h>H*w,cut=wide?h:w,empty=wide?W:H;
      const a=Math.min(W*h,H*w),b=Math.max(W*h,H*w),p=(b-a)/b;
      const band=(y:number,n:number,label:string,c:string)=>[
        text(300,y,label+' · '+fmt(p*n)+' / '+n+' px'),
        rect(45,y+36,255*p,38,c,c),rect(555-255*p,y+36,255*p,38,c,c)];
      return {...compose(['Phủ kín · cắt ảnh gốc','Trọn ảnh · trống trong khung','Cùng tỷ lệ'],
        band(38,cut,wide?'Cắt chiều cao':'Cắt chiều rộng','accent'),
        band(186,empty,wide?'Trống chiều rộng':'Trống chiều cao','teal'),
        [text(300,347,ratio(b-a,b)+(Number(fmt(p*100).replace(',','.'))===p*100?' = ':' ≈ ')+pct(p*100),'ink',39)]),
        foundation:[rect(45,74,510,38,'soft','ink'),rect(45,222,510,38,'soft','ink'),line(45,294,555,294,'teal',2)],preview:undefined};
    }
    case 'queue-start':case 'queue-continue':case 'queue-drain':case 'queue-order':{
      const q=data.operations.deque!;
      const list=(xs:string[])=>'['+xs.join(', ')+']';
      const track=(y:number,xs:string[],c:string)=>{
        const dx=Math.min(100,540/Math.max(1,xs.length));
        return xs.flatMap((v,i)=>{const x=300+(i-(xs.length-1)/2)*dx;
          return [rect(x-dx*.44,y-35,dx*.88,70,'soft',c),text(x,y,v,c,28)];});
      };
      if(view==='queue-order'){
        const ins=q.trace.filter(t=>t.call.startsWith('append')).map(t=>t.queue.at(-1)!);
        return compose([ins.length+' − '+q.out.length+' = '+q.queue.length+' còn lại','FIFO · rút từ đầu đến rỗng','if q hoặc bắt IndexError'],
          [text(300,29,'Vào'),...track(98,ins,'teal'),line(26,172,574,172),text(300,224,'Ra')],
          track(282,[...q.out,...q.queue],'accent'),
          [text(300,367,'Rỗng · chặn IndexError')]);
      }
      if(view==='queue-drain'){
        const [x,y]=q.queue;
        return compose(['Lấy '+x+' ở đầu','Lấy '+y+' · rỗng','if q hoặc try / except IndexError'],
          [text(300,26,'popleft()  →  '+x),...track(98,[y],'teal'),line(40,165,560,165),line(40,305,560,305)],
          [text(300,214,'popleft()  →  '+y),text(300,269,'[] · Hàng đợi rỗng','teal',29)],
          [text(300,356,'popleft()  →  IndexError','accent')]);
      }
      const blocks=queueBlocks(q);
      const block=view==='queue-start'?blocks[0]:blocks[1];
      const steps=block.map(t=>t.call+(t.call==='popleft()'?'  →  '+t.out.at(-1):''));
      // Anchor each operation to its own state inside the diagram.
      if(view==='queue-start')return compose(['FIFO · Vào trước ra trước','Thêm vào cuối','Lấy từ đầu'],...block.map((t,i)=>[
        text(150,62+i*135,steps[i],i===2?'accent':'ink',26),text(444,37+i*135,list(t.queue),'teal',32),
        text(444,88+i*135,'Đầu '+t.queue[0]+' · Cuối '+t.queue.at(-1),'ink',23),
        ...(i===0?[line(300,12,300,383),line(34,129,566,129,'teal',2),line(34,264,566,264,'teal',2)]:[])]));
      return compose(steps,...block.map((t,i)=>[
        ...(i===0?[line(43,55,43,330,'teal'),...[55,191,327].flatMap((y,k)=>[['circle',43,y,21,'soft','teal'],text(43,y,String(q.trace.indexOf(block[0])+k+1),'ink',23)])]:[]),
        ...track(58+i*136,t.queue,i===2?'accent':'teal'),
        text(300,119+i*132,'Đầu '+t.queue[0]+'   ·   Cuối '+t.queue.at(-1),'ink',24)]));
    }
    case 'right-section':{
      const {base,height,direct}=data.operations.diagonal!;
      const k=Math.min(345/base,244/height),x=350-base*k,y=301-height*k;
      return compose(['CC′ = AA′ = '+height+' cm','AC ⊥ CC′','AC′ = '+direct+' cm'],
        [['path','M'+x+' 301 L350 301 L350 '+y+' Z','ink',2,'soft'],line(350,301,350,y,'teal',6),text(350,y-32,'C′'),text(350,335,'C'),text(452,(y+301)/2,height+' cm','teal'),text(x,335,'A')],
        [line(x,301,350,301),text((x+350)/2,335,base+' cm'),line(328,301,328,279),line(328,279,350,279)],
        [line(x,301,350,y,'accent',6),text(147,92,'AC′ = '+direct+' cm','accent',29),
        text(300,381,'√('+base**2+' + '+height**2+') = '+direct+' cm')]);
    }

    case 'sold-average':case 'room-dual':{
      const {sold,capacity,revenue,adr,revpar}=data.operations.hotel!;
      const money=(n:number)=>n.toLocaleString('vi-VN',{maximumFractionDigits:0});
      if(view==='sold-average'&&repeated)return compose(['Tiền phòng','Chia theo phòng đã bán','Đơn giá'],
        [text(300,33,sold+' phòng đã bán'),rect(40,86,520*sold/capacity,42,'teal'),rect(40+520*sold/capacity,86,520*(capacity-sold)/capacity,42,'soft'),
          text(300,165,'Loại '+(capacity-sold)+' phòng trống')],
        [text(300,237,money(revenue)+' đ ÷ '+sold+' phòng'),line(52,287,548,287)],
        [text(300,346,'ADR '+(Number.isInteger(adr)?'= ':'≈ ')+money(adr)+' đ/phòng','teal',30)]);
      if(view==='sold-average')return compose(['Doanh thu phòng','Chỉ chia phòng đã bán','Giá bình quân'],
        [text(300,50,money(revenue)+' đ'),line(65,108,535,108),text(300,163,sold+' phòng đã bán'),line(65,264,535,264,'teal',2)], [text(300,226,'Loại '+(capacity-sold)+' phòng trống')],
        [text(300,321,'ADR '+(Number.isInteger(adr)?'= ':'≈ ')+money(adr)+' đ/phòng','teal',32)]);
      return question('RevPAR',[capacity+' phòng · '+(capacity-sold)+' trống','Công suất · '+pct(100*sold/capacity),'Cùng giá trị RevPAR'],
        [text(300,33,'Doanh thu / phòng sẵn bán'),text(300,91,money(revenue)+' / '+capacity,'teal',33),line(30,145,570,145),text(300,197,'ADR chưa làm tròn × công suất','ink',27)],
        [text(300,255,'('+money(revenue)+' / '+sold+') × '+sold+' / '+capacity,'teal',29)],
        [text(300,352,'RevPAR '+(Number.isInteger(revpar)?'= ':'≈ ')+money(revpar)+' đ','accent',37)]);
    }
    case 'reserve-total':case 'reserve-check':{
      const {volume:v,w,d,t}=data.slab!,rate=data.operations.extra!,extra=v*rate/100,total=v+extra;
      if(view==='reserve-check')return question('Lượng đặt',['Chia hệ số dự phòng','Kiểm tra phần lỗ mở','Lượng đặt'],
        [text(300,38,fmt(total)+' / '+fmt(1+rate/100)),text(300,96,'= '+fmt(v)+' m³','teal',38),line(50,151,550,151),text(300,201,'Nếu bỏ qua lỗ mở')],
        [text(300,254,'Thừa '+fmt(w*d*t)+' m³','accent')],
        [text(300,349,'Đặt '+fmt(total)+' m³','teal',42)]);
      if(repeated)return compose(['Thể tích thuần','Dự phòng theo tỷ lệ','Tổng lượng đặt'],
        [text(300,48,'Thuần · '+fmt(v)+' m³'),line(57,99,543,99)],
        [text(300,158,fmt(v)+' × '+fmt(rate)+' / 100'),text(300,218,'+ '+fmt(extra)+' m³','accent',35),line(57,269,543,269)],
        [text(300,347,fmt(v)+' + '+fmt(extra)+' = '+fmt(total)+' m³','teal',26)]);
      const width=500*v/total;
      return compose(['Thuần · '+fmt(v)+' m³','Thêm '+pct(rate)+' trên phần thuần','Cộng dự phòng'],
        [text(300,48,'Thể tích thuần · '+fmt(v)+' m³'),rect(50,105,500,78,'soft','ink'),rect(50,105,width,78,'teal','ink'),
          line(50,290,550,290,'teal',2)],
        [rect(50+width,105,500-width,78,'accent','ink'),text(300,244,fmt(v)+' × '+pct(rate)+' = '+fmt(extra)+' m³')],
        [text(300,350,'Đặt '+fmt(total)+' m³','accent',38)]);
    }
    case 'separate-rates':case 'pooled-total':{
      const {rates:[a,b],total,mean,combined}=data.pool!;
      if(view==='pooled-total')return compose(['Tương tác và lượt hiển thị','Tỷ lệ gộp','So với trung bình cộng'],
        [text(300,52,a.x+' + '+b.x+' = '+(a.x+b.x)),line(65,119,535,119,'teal'),
          text(300,190,a.n+' + '+b.n+' = '+total)],
        [text(300,260,(a.x+b.x)+' / '+total+' = '+pct(combined),'teal',36)],
        [text(300,361,'Trung bình cộng · '+pct(mean))]);
      const column=(r:typeof a,x:number,c:string)=>[
        text(x,52,'Bài '+r.name,c,34),text(x,137,String(r.x)),line(x-69,171,x+69,171,c),
        text(x,210,String(r.n)),text(x,273,'× 100%','ink',25)];
      return compose(['Tương tác / hiển thị','Hai mẫu số độc lập','Đổi sang phần trăm'],
        [...column(a,146,'teal'),line(300,21,300,377),line(33,312,566,312)],
        column(b,454,'accent'),
        [text(146,357,pct(a.p),'teal',41),text(454,357,pct(b.p),'accent',41)]);
    }
    case 'velocity-area':{
      const {start,peak,end,t1,t2,t,distance,delta}=data.operations.motion!;
      const right=(peak-start)/t1,left=(peak-end)/(t-t2),k=204/(right+left),y=69+right*k,X=(v:number)=>85+454*v/t;
      return compose(['Diện tích có dấu','Quãng đường · '+distance+' m','Độ dời · '+delta+' m'],
        [text(90,23,'v (m/s)','ink',23),line(85,49,85,291),line(85,y,560,y),text(42,69,''+right),text(42,y,'0'),text(42,273,'−'+left),
          rect(85,69,X(t1)-85,y-69,'soft','teal'),text((X(t1)+85)/2,69+right*k/2,'+'+(peak-start)+' m','teal',25),
          ...[0,t1,t2,t].map(n=>text(X(n),318,''+n,'ink',23)),text(539,357,'t (s)','ink',23)],
        [line(X(t1),y,X(t2),y,'ink',7),rect(X(t2),y,539-X(t2),273-y,'soft','accent'),text((539+X(t2))/2,y+left*k/2,'−'+(peak-end)+' m','accent',25)],
        [text(259,373,'x cuối = '+start+(delta>=0?' + ':' − ')+Math.abs(delta)+' = '+end+' m')]);
    }
    case 'comparative-form':{
      const words=regularComparisons(source,s);
      return compose(['Chủ ngữ + is / are','Tính từ ngắn + er','than + đối tượng'],
        [text(300,44,'Chủ ngữ  +  is / are'),line(54,96,546,96,'teal'),line(54,308,546,308,'teal')],
        words.map((w,i)=>text(300,137+i*64,w+'  →  '+w+'er','accent',32)),
        [text(300,360,'than  +  đối tượng')]);
    }
    case 'comparative-repair':{
      const words=wrongComparisons(s);
      return compose(['Tránh lặp dấu so sánh','Bỏ more trước '+words[0],'Bỏ more trước '+words[1]],
        [text(153,46,'Sai','accent'),text(460,46,'Đúng','teal'),line(300,17,300,371),line(38,98,562,98)],
        ...words.map((w,i)=>[text(153,177+i*134,'more '+w,'accent'),text(458,177+i*134,w,'teal',36)]));
    }
    case 'source-verification':{
      return compose(['Tìm nguồn độc lập','Phân biệt quyết định và sự kiện','Kiểm tra ngày xảy ra'],
        [text(300,36,'Cần tìm · biên bản lễ','teal',32),line(300,84,300,185),line(95,185,505,185),
         line(95,185,95,232),line(505,185,505,232)],
        [text(146,279,'Quyết định'),text(146,343,'Chủ trương','accent')],
        [text(450,279,'Sổ chi (nếu có)'),text(450,343,'Ngày ghi sổ','accent')]);
    }
    case 'agreement-shift':{
      const forms=agreementPair(s)!;
      return compose(['Chủ ngữ số ít','Bỏ more · giữ đuôi -er','Chủ ngữ số nhiều'],
        [text(133,48,'Số ít'),text(466,48,'Số nhiều'),line(34,96,566,96),line(300,16,300,242),line(34,258,566,258,'teal',2),
         text(133,149,forms.single),text(133,210,'is','teal',35)],
        [text(300,321,forms.adj+' than','accent',38)],
        [text(466,149,forms.plural),text(466,210,'are','teal',35)]);
    }
    case 'year-deltas':{
      const [a,b,c]=data.operations.chronology!,x=70+460*(b-a)/(c-a);
      return compose(['Theo năm lịch','Hai khoảng liên tiếp','Toàn khoảng · xấp xỉ '+(c-a)+' năm'],
        [line(70,164,530,164),line(70,297,530,297,'teal'),line(70,284,70,310),line(530,284,530,310),...[70,x,530].flatMap((u,i)=>[line(u,148,u,180,'teal'),text(u,i===1?213:108,''+[a,b,c][i])])],
        [text(158,37,'≈ '+(b-a)+' năm'),text(422,213,'≈ '+(c-b)+' năm')],
        [text(300,354,'≈ '+(c-a)+' năm','teal',36)]);
    }
    case 'path-comparison':{
      const {base,height,direct}=data.operations.diagonal!,total=base+height,k=480/total;
      if(repeated)return compose(['Qua điểm C','Cộng hai cạnh','So với đường chéo'],
        [line(120,227,120+base*k*.78,227,'teal',6),line(120+base*k*.78,227,120+base*k*.78,227-height*k*.78,'accent',6),
          text(120+base*k*.39,263,'AC · '+base+' cm'),text(120+base*k*.78+107,227-height*k*.39,'CC′ · '+height+' cm')],
        [text(300,319,base+' + '+height+' = '+total+' cm')],
        [line(120,227,120+base*k*.78,227-height*k*.78,'ink',3),text(300,374,total+' − '+direct+' = '+(total-direct)+' cm','teal',31)]);
      return compose(['So sánh trên cùng thang','Đo theo xentimét','Tính hiệu hai độ dài'],
        [text(300,37,'AC '+base+' cm + CC′ '+height+' cm'),rect(60,80,k*base,52,'teal','ink'),rect(60+k*base,80,k*height,52,'accent','ink'),
         text(300,172,base+' + '+height+' = '+total+' cm'),line(60,63,60,336)],
        [rect(60,222,k*direct,52,'teal','ink'),text(60+k*direct/2,312,'AC′ · '+direct+' cm')],
        [line(60+k*direct,248,540,248,'accent'),line(540,233,540,263,'accent'),text(300,369,'Chênh lệch '+(total-direct)+' cm')]);
    }
    case 'inventory-account':{
      const {opening,incoming,issued,closing}=data.operations.inventory!;
      const money=(n:number)=>n.toLocaleString('vi-VN')+' đ';
      return compose(['Nợ · '+money(opening+incoming),'Có · '+money(issued),'Dư Nợ · '+money(closing)],
        [text(300,30,'Hàng tồn kho'),line(22,74,578,74),line(300,74,300,292),
         text(150,110,'Nợ','teal'),text(450,110,'Có','accent'),text(150,175,money(opening)),text(150,242,'+ '+money(incoming))],
        [text(450,175,money(issued))],
        [line(20,299,580,299),text(300,352,'Dư Nợ · '+money(closing),'teal',32)]);
    }
    case 'room-check':
    case 'room-share':{
      const {sold,capacity,revenue,revpar}=data.operations.hotel!;
      const money=(n:number)=>n.toLocaleString('vi-VN')+' đ';
      if(view==='room-share'){
        const width=520*sold/capacity;
        return compose(['Doanh thu phòng · '+money(revenue),capacity+' phòng sẵn bán','RevPAR · '+money(revpar)],
          [text(300,34,money(revenue),'teal',34),line(52,79,548,79),text(300,128,capacity+' phòng sẵn bán'),
           rect(40,195,520,65,'soft','ink'),rect(40,195,width,65,'teal','ink')],
          [text(150,304,sold+' đã bán'),text(450,304,(capacity-sold)+' trống')],
          [text(300,375,'RevPAR · '+money(revpar),'accent',32)]);
      }
      return compose(['ADR gốc','Nhân công suất','Nhân ngược số phòng'],
        [text(300,30,'ADR  ×  Công suất'),text(175,115,money(revenue)),line(28,149,319,149),
         text(175,193,String(sold)),text(355,149,'×'),text(490,115,String(sold)),line(404,149,576,149),text(490,193,String(capacity)),
         line(36,256,564,256,'teal')],
        [text(300,300,'RevPAR · '+money(revpar),'teal',30)],
        [text(300,365,capacity+' × '+fmt(revpar)+' = '+fmt(revenue)+' đ','ink',24)]);
    }
    case 'net-area':{
      const {a,b,w,d,area,t}=data.slab!;
      const scale=Math.min(486/a,212/b);
      const region=(x:number,y:number,c:string)=>rect(300-x*scale/2,189-y*scale/2,x*scale,y*scale,c,'ink');
      return compose(['Đổi chiều dày','Sàn và lỗ xuyên','Diện tích thuần'],
        [text(300,27,fmt(t*1000)+' mm = '+fmt(t)+' m'),region(a,b,'soft'),
          text(300,375,fmt(a)+' × '+fmt(b)+' = '+fmt(a*b)+' m²')],
        [region(w,d,'paper'),line(300,189+d*scale/2,300,308,'accent',4),
          text(300,326,'Lỗ mở · '+fmt(w)+' × '+fmt(d)+' = '+fmt(w*d)+' m²','accent',26)],
        [text(300,65,fmt(a*b)+' − '+fmt(w*d)+' = '+fmt(area)+' m²','teal',27)]);
    }
    case 'volume-difference':{
      const {a,b,t,w,d}=data.slab!;
      const unit=' m³',whole=a*b*t,voidSize=w*d*t;
      const bar=(y:number,value:number,c:string)=>[
        text(379,y,fmt(value)+unit,c),rect(54,y+33,492*value/whole,32,c,'ink')];
      const layers=[bar(79,whole,'teal'),bar(189,voidSize,'accent'),bar(299,whole-voidSize,'ink')];
      return {...compose(['Chiều dày · '+fmt(t)+' m','Trừ phần lỗ mở','Phần thuần · '+fmt(whole-voidSize)+unit],...layers),
        foundation:[line(54,68,54,364),text(300,18,'Chiều dày '+fmt(t)+' m'),
          ...layers.flatMap((_,i)=>[text(149,79+i*110,['Sàn đặc','Lỗ mở','Còn lại'][i]),rect(54,112+i*110,492,32,'soft','ink')])],preview:undefined};
    }
    case 'test-cross':{
      const {dominant:A,recessive:a}=data.operations.testCross!;
      const traits=data.operations.phenotype;
      const rows=[A,a].flatMap((g,i)=>[text(94,163+108*i,g),text(275,163+108*i,g+a,'teal'),text(470,163+108*i,g+a,'teal')]);
      return compose([A+a+' tạo '+A+' và '+a,a+a+' chỉ tạo '+a,'Hai kiểu gen đồng xác suất'],
        [text(300,24,'Hai cột cùng loại giao tử '+a,'ink',25),line(42,107,567,107),line(42,217,567,217),
         line(170,57,170,328),line(375,57,375,328),text(275,76,a),text(470,76,a)],
        rows,[text(300,371,A+a+' · 1/2'+(traits?' '+traits[0]:'')+'   |   '+a+a+' · 1/2'+(traits?' '+traits[1]:''),'ink',27)]);
    }
    case 'three-trials':{
      const weights=[1,3,3,1];
      const event=data.operations.trials;
      const target=event?.n===3?event:undefined;
      return compose(target?['Tổng · 8/8 = 1','Phần bù · '+(8-target.ways)+'/8','1 − '+(8-target.ways)+'/8 = '+target.ways+'/8']:['Ba phép thử độc lập','Xác suất mỗi lần bằng 1/2','Tổng xác suất bằng 1'],
        [line(38,288,562,288),line(38,52,38,288),text(300,365,target?'Số cây có kiểu hình '+target.trait:'Số cây có kiểu hình trội'),
         ...weights.map((_,i)=>text(106+i*130,319,String(i)))],
        weights.map((w,i)=>rect(66+i*130,288-65*w,80,65*w,i===target?.k?'accent':'teal','ink')),
        weights.map((w,i)=>text(106+i*130,255-65*w,w+'/8')));
    }
    case 'motion-segments':{
      const {start,peak,end,t1,t2,t}=data.operations.motion!;
      const low=Math.min(start,end,0),high=Math.max(peak,0);
      const X=(n:number)=>80+446*n/t,Y=(x:number)=>300-230*(x-low)/(high-low);
      const times=[0,t1,t2,t],positions=[start,peak,peak,end];
      const points=times.map((n,i)=>['circle',X(n),Y(positions[i]),7,'teal','ink'] as Row);
      return compose(['Vị trí ban đầu · '+start+' m','Dừng tại '+peak+' m','Vị trí cuối · '+end+' m'],
        [line(80,37,80,300),line(80,300,539,300),text(80,13,'x (m)','ink',22),text(501,384,'t (s)','ink',22),
         ...times.map(n=>text(X(n),339,fmt(n),'ink',23)),...Array.from(new Set(positions)).map(n=>text(32,Y(n),fmt(n),'ink',23)),
         points[0],line(X(0),Y(start),X(t1),Y(peak),'teal',6),points[1]],
        [line(X(t1),Y(peak),X(t2),Y(peak),'accent',6),points[2]],
        [line(X(t2),Y(peak),X(t),Y(end),'teal',6),points[3]]);
    }
    case 'motion-check':{
      const {t,distance,delta,start,end}=data.operations.motion!;
      const speed=(n:number)=>Number(fmt(n/t).replace(',','.'))===n/t?fmt(n/t):'('+n+' / '+t+')';
      return compose([distance+' m đi được','Độ dời · '+delta+' m','Vị trí cuối · '+end+' m'],
        [text(300,30,'x₀ = '+fmt(start)+' m   ·   Δt = '+fmt(t)+' s'),line(42,120,558,120),
          rect(63,69,78,35,'teal','ink'),['circle',79,110,9,'ink','ink'],['circle',125,110,9,'ink','ink'],
          line(42,274,558,274)],
        [text(300,171,'Độ dời · '+speed(delta)+' × '+t+' = '+delta+' m','accent'),
         text(300,233,'x cuối = '+start+(delta<0?' − ':' + ')+Math.abs(delta)+' = '+end+' m')],
        [text(300,340,'Quãng đường · '+speed(distance)+' × '+t+' = '+distance+' m','teal')]);
    }
    case 'verb-agreement':{
      const [example]=comparisonExamples(s);
      return compose(['Ngôi thứ ba số ít','I và you','Chủ ngữ số nhiều'],
        [text(300,30,'Hiện tại đơn · be'),line(40,70,560,70),
         text(219,113,'He / She / It'),text(449,113,'is','teal',34),
         line(40,265,560,265)],
        [text(219,163,'I'),text(449,163,'am','accent',34),
         text(219,213,'You'),text(449,213,'are','teal',34)],
        [text(300,310,example[1],'teal'),text(300,363,'than '+example[2])]);
    }
    case 'comparison-examples':{
      const [a,b]=comparisonExamples(s);
      if(repeated&&[a,b].every(m=>parseComparison(m[0]+'.',source))){
        const form=(m:RegExpMatchArray)=>{
          const adj=m[1].split(' ').at(-1)!;
          return adj.slice(0,-2)+' → '+adj;
        };
        const sameVerb=[a,b].every(m=>m[1].includes(' is '));
        return {...compose([form(a),form(b),sameVerb?'Chủ ngữ số ít · is':'Động từ theo chủ ngữ'],
          [text(300,33,form(a),'teal',32),text(300,85,a[1]),text(300,131,'than '+a[2]),line(60,169,540,169)],
          [text(300,209,form(b),'accent',32),text(300,260,b[1]),text(300,306,'than '+b[2])],
          [text(300,374,sameVerb?'Hai chủ ngữ số ít · is':'Chọn is / are theo chủ ngữ','teal',26)]),foundation:[],preview:[null,[form(b).split(' → ')[0]+' → ?', '…', 'than …'],null]};
      }
      const sample=(m:RegExpMatchArray,y:number,c:string)=>[text(300,y,m[1],'ink',28),text(300,y+67,'than '+m[2],c,29)];
      return compose(['Tính từ ngắn','Thêm đuôi -er','Dùng than để đối chiếu'],
        [text(300,38,'–er  +  than','accent',27),line(50,69,550,69),line(50,224,550,224),
         line(27,92,27,198,'teal',8),line(27,251,27,367,'accent',8)],
        sample(a,109,'teal'),sample(b,276,'accent'));
    }
    case 'vector-dot':{
      const {dx,dy,base,dot,squared}=data.triangle!;
      const k=Math.min(445/base,222/dy),x=72+dx*k,y=300-dy*k;
      if(Math.min(dx*k,(base-dx)*k,dy*k)<65)throw Error('Tam giác cần phóng to phần chân đường cao.');
      return compose(['AB = ('+base+', 0)','AC = ('+dx+', '+dy+')','CA = √'+squared+' > CH = '+dy],
        [['arrow',72,300,72+base*k,300,'ink',5],text(48,312,'A'),text(93+base*k,312,'B'),
         ['arrow',72,300,x,y,'accent',5],text(x,y-27,'C','accent')],
        [line(x,y,x,300,'teal'),line(x,278,x+22,278,'teal'),line(x+22,278,x+22,300,'teal'),text(x,331,'H'),
         text(x+141,155,'AB · AC = '+dot,'accent'),text(x+141,205,'CA ≠ CH')],
        [text(300,382,'Độ dài CA'+' = √'+squared+'    •    CH = '+dy)]);
    }
    case 'slab-volume':{
      const {a,b,w,d,t,area,volume}=data.slab!;
      const k=Math.min(425/a,220/b),x=300-a*k/2,y=148-b*k/2;
      return compose(['Diện tích thuần '+fmt(area)+' m²','Dày '+fmt(t)+' m','Thể tích thuần '+fmt(volume)+' m³'],
        [rect(x,y,a*k,b*k,'soft','accent'),rect(300-w*k/2,148-d*k/2,w*k,d*k,'paper','ink'),
         text(300,16,fmt(a)+' m'),text(x-45,148,fmt(b)+' m'),text(300,295,'Lỗ mở '+fmt(w)+' m × '+fmt(d)+' m')],
        [text(300,352,fmt(area)+' m² × '+fmt(t)+' m','accent')]);
    }
    case 'series-loop':{
      const {r1,r2,u}=data.circuit!;
      if(/nút (?:giữa|chung)/iu.test(s)&&/cực dương/iu.test(s)&&/cực âm/iu.test(s)){
        return compose(['Từ cực dương qua R₁','Nút giữa không rẽ nhánh','Qua R₂ về cực âm'],
          [['path','M80 172V82H186 M298 82H472V173 M472 272V354H80V224','ink',4,'none'],
           line(30,172,130,172),['path','M53 215H107V233H53Z','ink',1,'ink'],text(35,137,'+'),text(35,255,'−'),
           text(163,199,fmt(u)+' V','ink',26),rect(186,55,112,54,'paper','teal'),
           rect(444,173,56,99,'paper','accent'),text(242,21,'R₁ · '+fmt(r1)+' Ω'),text(351,222,'R₂ · '+fmt(r2)+' Ω'),
           ['arrow',80,82,186,82,'teal',5],text(142,123,'I','teal')],
          [['arrow',298,82,364,82,'teal',5],['circle',378,82,14,'ink','ink'],
           line(378,96,378,130,'accent',2),text(378,151,'Nút chung','accent',25)],
          [line(392,82,472,82,'teal',5),['arrow',472,82,472,173,'teal',5],text(516,129,'I','teal'),
           line(472,272,472,354,'teal',5),line(472,354,80,354,'teal',5),
           ['arrow',80,354,80,233,'teal',5],
           text(260,307,'I₁ = I₂','teal',32)]);
      }
      if(repeated&&/quy ước|rời cực|đi qua/iu.test(s)){
        const x=325;
        return compose(['Từ cực dương','Qua cả hai điện trở','Trở về cực âm'],
          [line(69,172,157,172),line(89,211,137,211),text(58,139,'+'),text(58,237,'−'),
            text(205,193,fmt(u)+' V'),['path','M113 172V21H325V76 M325 145V253 M325 322V372H113V211','ink',4,'none'],
            rect(x-24,76,48,69,'soft','teal'),rect(x-24,253,48,69,'soft','accent'),
            text(459,110,'R₁ = '+fmt(r1)+' Ω'),text(459,287,'R₂ = '+fmt(r2)+' Ω')],
          [['arrow',x,21,x,76,'teal',5],text(364,43,'I','teal'),
            ['circle',x,196,7,'ink','ink'],line(x+46,196,x+7,196),text(462,196,'Nút chung'),
            ['arrow',x,203,x,253,'teal',5],text(364,227,'I','teal')],
          [text(452,368,'I₁ = I₂','teal')]);
      }
      return compose(['Điểm nối chung','Dòng I từ + qua R₁, R₂ về −','Nguồn '+fmt(u)+' V'],
        [line(382,147,382,253),['circle',382,200,8,'accent','accent'],text(217,200,'Nút chung'),line(314,200,374,200,'accent',3),
         rect(360,57,44,90,'soft','accent'),rect(360,253,44,90,'soft','accent')],
        [['path','M382 57V20H84V180','ink',4,'none'],['path','M382 343V380H84V220','ink',4,'none'],
         ['arrow',382,20,382,57,'teal',5],text(420,32,'I','teal',30),
         ['arrow',382,208,382,253,'teal',5],text(420,225,'I','teal',30),
         line(36,180,132,180),line(60,220,108,220),text(45,148,'+'),text(45,242,'−')],
        [text(497,102,'R₁ = '+fmt(r1)+' Ω'),text(497,299,'R₂ = '+fmt(r2)+' Ω'),text(174,296,fmt(u)+' V','accent',30)]);
    }
    case 'series-voltage':{
      const {u,i,r1,r2}=data.circuit!;
      const y=50+290*r1/(r1+r2);
      return compose(['I = '+fmt(i)+' A','U₁ = I × R₁','U₂ = I × R₂'],
        [line(70,50,70,340),line(70,340,552,340),text(44,24,fmt(u)+' V'),text(37,341,'0'),line(70,50,182,50,'accent',6)],
        [line(182,50,182,y,'accent',6),line(182,y,390,y,'teal',6),text(298,48,'U₁ = '+fmt(i*r1)+' V','accent')],
        [line(390,y,390,340,'teal',6),text(494,250,'U₂ = '+fmt(i*r2)+' V','teal'),text(300,380,'Sụt áp qua từng điện trở')]);
    }
    case 'series-current':{
      const {u,r,i}=data.circuit!;
      return compose(['Điện trở nối tiếp','Định luật Ôm','Dòng điện chung'],
        [text(300,54,'U = '+fmt(u)+' V     R = '+fmt(r)+' Ω'),line(50,101,550,101,'teal')],
        [text(300,152,'I = U / R'),text(300,221,fmt(u)+' / '+fmt(r)+' = '+fmt(i)+' A','accent',42)],
        [line(50,280,550,280,'teal'),text(300,342,'I₁ = I₂ = '+fmt(i)+' A','ink',36)]);
    }
    case 'equal-weights':{
      const {rates,mean}=data.pool!;
      const bar=(i:number,x:number)=>{
        const v=rates[i],h=196*v.p/Math.max(...rates.map(o=>o.p),1);
        return [...(h?[rect(x-60,260-h,120,h,i?'teal':'accent','none')]:[]),text(x,230-h,pct(v.p))];
      };
      return compose([...rates.map(v=>v.x+' / '+v.n+' = '+pct(v.p)),'Trung bình cộng '+pct(mean)],
        [line(60,260,540,260),text(174,294,'Bài '+rates[0].name),text(426,294,'Bài '+rates[1].name),...bar(0,174)],
        bar(1,426),[text(300,368,'('+rates.map(v=>pct(v.p)).join(' + ')+') / 2 = '+pct(mean),'accent',34)]);
    }
    case 'pooled-contributions':{
      const {rates,total,combined}=data.pool!;
      const col=(i:number,x:number)=>{
        const v=rates[i];
        return [text(x,48,'Bài '+v.name),text(x,112,v.x+' / '+total),text(x,183,pct(100*v.x/total),i?'teal':'accent',46)];
      };
      return compose(['Cùng mẫu số '+total,'Cộng phần đóng góp','Chưa rõ số người khác nhau'],
        [...col(0,134),['path','M134 230V283H466V230','ink',4,'none'],text(300,183,'+','ink',42)],
        col(1,466),[text(300,353,'Tỷ lệ gộp '+pct(combined),'accent',38)]);
    }
    case 'comparatives':{
      const phrases=beat.diagramLabels!;
      const parts=phrases.map(sentence=>sentence.split(' than '));
      const lines=parts.map(([head,tail],i)=>[text(300,32+i*135,head,'ink',27),text(300,94+i*135,'than '+tail,'accent',27)]);
      const conjugation=/\bI dùng am\b/iu.test(s)&&/\byou\b.*số nhiều.*\bare\b/iu.test(s)&&/ngôi thứ ba số ít.*\bis\b/iu.test(s);
      const preview=conjugation?[['I','am'],['You / chủ ngữ số nhiều','are'],['Ngôi thứ ba số ít','is']]:undefined;
      const guide=conjugation?'Chủ ngữ + be':phrases.every(sentence=>sentence.includes(' is '))?'Ví dụ với be   →   is':'Ví dụ với be';
      const foundation=[line(44,131,556,131,'teal',2),line(44,266,556,266,'teal',2),text(300,-26,guide,'teal',27)];
      return {...compose(conjugation?['Chủ ngữ + be','Tính từ so sánh','than + đối tượng']:parts.map(([head])=>head),...lines),
        foundation,preview,cues:phrases};
    }
    case 'transfer-assumptions':{
      const rates=s.match(/\d+(?:[,.]\d+)?%/gu)!;
      if(rates.join('|')!==(source.match(/\d+(?:[,.]\d+)?%/gu)??[]).join('|'))throw Error('Kiểm tra lại tỷ lệ truyền năng lượng.');
      const sentences=s.split(/(?<=[.!?])\s+/u);
      const second=sentences.findIndex(t=>/thứ hai/iu.test(t));
      const loss=sentences.findIndex(t=>/mất nhiệt/iu.test(t));
      return {...compose(['Giả định minh họa','Không phải hằng số sinh học','Phụ thuộc hệ sinh thái'],
        [text(300,30,'Tỷ lệ truyền giả định'),text(141,142,rates[0],'accent',56),text(141,248,'Tiêu thụ bậc 1'),line(300,88,300,285,'teal')],
        [text(461,142,rates[1],'teal',56),text(461,248,'Tiêu thụ bậc 2')],
        [text(300,360,'Mức mất nhiệt có thể thay đổi')]),
        cues:second>0&&loss>second?[sentences[0],sentences[second],sentences[loss]]:undefined};
    }
    case 'source-dependence':{
      const [report,record]=s.match(/\b\d{4}\b/g)!;
      if(!source.includes(report)||!source.includes(record)||Number(report)<Number(record)||
          !new RegExp('báo[^.?!]{0,30}'+report,'iu').test(source)||!new RegExp('sổ[^.?!]{0,70}'+record,'iu').test(source))throw Error('Kiểm tra lại niên đại tài liệu.');
      return compose(['Hai tài liệu','Cùng gốc thông tin','Không độc lập'],
        [text(300,42,'Sổ ghi chép năm '+record),line(110,80,490,80,'teal')],
        [['arrow',300,88,300,187,'accent',5],text(432,138,'được dẫn lại'),text(300,226,'Báo năm '+report)],
        [text(300,331,'Một gốc thông tin','accent',38)]);
    }
    case 'take-away':{
      const {start,remove,unit}=data.regroup!;
      const part=500*remove/start;
      return compose(['Có '+start+' '+unit,'Bớt '+remove+' '+unit,'Còn bao nhiêu?'],
        [text(300,48,start+' '+unit,'ink',44),['path','M50 134V94H550V134','ink',4,'none'],rect(50,155,500,115,'soft','ink')],
        [rect(50,155,part,115,'teal','ink'),text(50+part/2,323,'− '+remove,'accent',38)],
        [text(300+part/2,211,'?','ink',49)]);
    }
    case 'column-subtraction':
    case 'reverse-sum':{
      const {start,remove,unit,tens,ones}=data.regroup!;
      const add=view==='reverse-sum',a=add?start-remove:start,result=add?start:start-remove;
      const u=remove%10,d=Math.floor(remove/10);
      if(add&&/nhớ|đơn vị|chục/iu.test(s)){
        const sum=(a%10)+u;
        return compose(['Cộng đơn vị','Nhớ một chục',result+' '+unit],
          [text(300,32,'Kiểm tra ngược'),text(300,104,(a%10)+' + '+u+' = '+sum+' đơn vị','teal',34),
           line(48,155,552,155),line(48,288,552,288)],
          [text(300,194,'Nhớ 1 chục','accent'),text(300,249,Math.floor(a/10)+' + '+d+' + 1 = '+Math.floor(result/10)+' chục')],
          [text(300,351,a+' + '+remove+' = '+result+' '+unit,'teal',35)]);
      }
      if(!add&&/nhớ (?:1|một)/iu.test(s)&&/thêm (?:1|một)/iu.test(s)){
        const cells=(n:number,y:number)=>[text(135,y,String(Math.floor(n/10)),'ink',43),text(251,y,String(n%10),'ink',43)];
        const [ten,one]=cells(result,321);
        return compose(['Đặt thẳng hàng','Trừ từ phải sang trái','Còn '+result+' '+unit],
          [text(135,35,'Chục'),text(251,35,'Đơn vị'),...cells(a,114),text(50,188,'−','accent',42),...cells(remove,188),
            line(43,252,308,252),line(330,74,330,364)],
          [one,text(458,106,ones+' − '+u+' = '+(ones-u),'teal'),text(458,164,'Nhớ 1','accent')],
          [ten,text(458,260,d+' + 1 = '+(d+1)),text(458,320,(tens+1)+' − '+(d+1)+' = '+(tens-d),'teal')]);
      }
      const places=(n:number,y:number):Row[]=>[
        text(295,y,String(Math.floor(n/10)),'ink',43),text(433,y,String(n%10),'ink',43)];
      const cues=add?undefined:columnCues(s);
      const [tensDigit,onesDigit]=places(result,309);
      const drawing=compose([add?'Cộng để kiểm tra':'Đặt thẳng cột',add?'Nhớ 1 chục':'Đổi 1 chục',result+' '+unit],
        [text(295,29,'Chục'),text(433,29,'Đơn vị'),line(364,12,364,351,'ink',2),
         ...places(a,136),text(147,207,add?'+':'−','accent',48),...places(remove,207),line(125,251,504,251)],
        add?[text(295,78,'+1','teal',27)]:[text(295,78,String(tens),'teal'),text(433,78,String(ones),'teal')],
        ...(cues?[[onesDigit],[tensDigit]]:[[tensDigit,onesDigit]]));
      return {...drawing,cues};
    }
    case 'exchange-remove':case 'remove-rods':{
      const {tens,ones,remove,unit,start}=data.regroup!;
      const restT=tens-Math.floor(remove/10),restU=ones-remove%10;
      const sticks:Row[]=[],cross:Row[]=[],crossTens:Row[]=[];
      for(let i=0;i<ones;i++){
        const x=300+(i-(ones-1)/2)*Math.min(48,526/ones);
        sticks.push(rod(x,61,x,132,'teal',9));
        if(i>=restU)cross.push(line(x-10,129,x+10,64,'accent',5));
      }
      for(let i=0;i<tens;i++){
        const x=300+(i-(tens-1)/2)*Math.min(100,528/tens);
        for(let j=0;j<10;j++)sticks.push(rod(x+(j-4.5)*5,217,x+(j-4.5)*5,298,'teal',3));
        sticks.push(rect(x-25,249,50,16,'ink','none'));
        if(i>=restT)crossTens.push(line(x-25,298,x+25,217,'accent',5));
      }
      if(view==='exchange-remove'){
        // Keep the first ten lines of the unpacking bundle paired with
        // the first ten loose rods. Existing bundles stay at the bottom.
        const before:Row[]=[];
        for(let i=0;i<10;i++)before.push(rod(72+i*5,61,72+i*5,132,'accent',3));
        before.push(...sticks.slice(10),rect(69,88,51,17,'accent','none'));
        const result=start-remove;
        return {steps:[tens+' bó chục · '+ones+' que rời',ones+' − '+remove%10+' = '+restU,
          tens+' − '+Math.floor(remove/10)+' = '+restT+' chục'],
          layers:[sticks,[line(20,159,580,159,'ink',2),text(300,28,ones+' que rời'),text(300,191,tens+' bó chục')],
            [...cross,text(300,351,ones+' − '+remove%10+' = '+restU+' đơn vị','accent')],
            [...crossTens,text(300,390,restT+' chục + '+restU+' đơn vị = '+result+' '+unit,'teal',26)]],before};
      }
      return compose([ones+' đơn vị, bớt '+remove%10,tens+' chục, bớt '+Math.floor(remove/10),'Còn '+(start-remove)+' '+unit],
        [...sticks,line(20,154,580,154,'ink',2),text(98,27,ones+' que lẻ'),text(98,182,tens+' bó chục')],
        [...cross,text(435,27,ones+' − '+remove%10+' = '+restU,'accent')],
        [...crossTens,text(435,182,tens+' − '+Math.floor(remove/10)+' = '+restT,'accent')],
        [text(300,360,restT+' chục và '+restU+' đơn vị','teal',32)]);
    }
    case 'exchange-ten':{
      const {start,tens,ones}=data.regroup!;
      // Keep place values in two distinct columns during the transfer.
      // The same rods move from the last bundle into two rows of five.
      if(input.varietyPlan?.priorScenes?.some(p=>p.html.includes('data-projection="exchange-ten"'))){
        const rods=(count:number,units:number,initial:boolean)=>{
          const marks:Row[]=[];
          const dy=275/Math.max(tens+1,1);
          for(let i=0;i<count;i++){
            const y=48+(i+.5)*dy;
            for(let j=0;j<10;j++){
              const at=y+(j-4.5)*dy*.077;
              marks.push(rod(46,at,229,at,'teal',Math.min(3,dy*.052)));
            }
            marks.push(rect(126,y-.42*dy,21,.84*dy,initial&&i===tens?'accent':'ink','none'));
          }
          for(let i=0;i<units;i++){
            const index=initial?i+10:i;
            const x=301+(index%5)*58,y=57+Math.floor(index/5)*71;
            marks.push(rod(x,y,x,y+52,index<10?'accent':'teal',8));
          }
          return marks;
        };
        return {...compose([start+' que ban đầu','Tháo 1 bó chục','Tổng số que không đổi'],
          rods(tens,ones,false),
          [text(139,24,tens+' bó chục'),text(429,24,ones+' que rời')],
          [text(300,365,tens*10+' + '+ones+' = '+start,'accent',33)]),
          before:rods(tens+1,ones-10,true)};
      }
      const bundles:Row[]=[],loose:Row[]=[];
      for(let i=0;i<tens;i++){
        const x=300+(i-(tens-1)/2)*Math.min(96,540/tens);
        for(let j=0;j<10;j++)bundles.push(rod(x+(j-4.5)*5,32,x+(j-4.5)*5,126,'teal',3));
        bundles.push(rect(x-26,67,52,22,'accent','none'));
      }
      for(let i=0;i<ones;i++){
        const x=300+(i-(ones-1)/2)*Math.min(41,540/ones);
        loose.push(rod(x,213,x,288,i<10?'accent':'teal',9));
      }
      const before:Row[]=[];
      for(let i=0;i<=tens;i++){
        const x=300+(i-tens/2)*Math.min(96,540/(tens+1));
        for(let j=0;j<10;j++)before.push(rod(x+(j-4.5)*5,32,x+(j-4.5)*5,126,'teal',3));
        before.push(rect(x-26,67,52,22,i===tens?'accent':'ink','none'));
      }
      for(let i=0;i<ones-10;i++)before.push(rod(300+(i-(ones-11)/2)*41,213,300+(i-(ones-11)/2)*41,288,'teal',9));
      const cue=/(?:mở|đổi|tách|tháo) (?:một|1) (?:bó )?chục/iu.exec(s);
      const end=/(?:Bây giờ|Lúc này|Khi đó|Ta có) [^.]+/iu.exec(s);
      const first=cue?s.slice(0,cue.index).trim():undefined;
      const cues=first&&cue&&end&&end.index>cue.index?[first,cue[0],end[0]]:undefined;
      return {...compose([start+' que ban đầu','Đổi 1 chục = 10 đơn vị',tens+' chục và '+ones+' đơn vị'],
        [...bundles,...loose],
        [text(300,14,tens+' bó chục'),text(300,177,ones+' que rời'),
         line(30,143,570,143,'ink',2),line(45,319,555,319,'ink',2)],
        [text(300,382,tens*10+' + '+ones+' = '+start,'accent',32)]),cues,before};
    }
  }
}
