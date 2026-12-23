import {solveProjection} from './solution';
import {solvedRelations} from '../lesson-relations';
import {readLessonNumber} from '../lesson-number';
import {unsupportedComplement} from './obligations';
import {sourceClaims} from './evidence';

type Operation='+'|'−'|'×'|'÷'|'hypot';
export type TeachingStep={id:string; operation:Operation; inputs:[number,number]; dependsOn:string[]; value:number; unit:string};
export type VisualRequirement={id:string; text:string; layer:number};
type Beat={title:string;narration:string};
type Model=ReturnType<typeof solvedRelations>;

// Source values and references to prior steps are the only accepted operands.
export function computation(){
  const steps:TeachingStep[]=[];
  const values=new Map<string,number>();
  function add(id:string,a:number|string,op:Operation,b:number|string,unit:string){
    const resolve=(x:string|number)=>typeof x==='number'?x:values.get(x);
    const x=resolve(a),y=resolve(b);
    if(values.has(id)||x==null||y==null)throw Error('Thiếu đầu vào hoặc trùng bước '+id);
    const value=op==='+'?x+y:op==='−'?x-y:op==='×'?x*y:op==='÷'?x/y:Math.hypot(x,y);
    if(![x,y,value].every(Number.isFinite))throw Error('Phép tính không xác định ở bước '+id);
    steps.push({id,operation:op,inputs:[x,y],dependsOn:[a,b].filter(v=>typeof v==='string'),value,unit});
    values.set(id,value);
    return value;
  }
  return {steps,add};
}
export const money=(x:number)=>x.toLocaleString('vi-VN',{maximumFractionDigits:0});
export function teachingSteps(model:Model,view:string){
  const {steps,add}=computation();
  solveProjection(model,view,add);
  const {inventory,lots,hotel,motion,diagonal}=model.operations;
  if(view==='weighted-price'&&inventory&&lots){
    add('opening',lots[0][0],'×',lots[0][1],'đ');
    add('incoming',lots[1][0],'×',lots[1][1],'đ');
    add('total','opening','+','incoming','đ');
    add('quantity',lots[0][0],'+',lots[1][0],'đơn vị');
    add('average','total','÷','quantity','đ/đơn vị');
  }
  if(model.inset&&view==='border-corners'){
    const {a,b,width}=model.inset;
    add('double',2,'×',width,'m');
    add('combined',a,'+',b,'m');
    add('strips','combined','×','double','m²');
    add('overlap','double','×','double','m²');
    add('net','strips','−','overlap','m²');
  }
  if(model.operations.baseEdges&&view==='base-hypotenuse'){
    const [a,b]=model.operations.baseEdges;
    add('aa',a,'×',a,'cm²');
    add('bb',b,'×',b,'cm²');
    add('squared','aa','+','bb','cm²');
    add('base',a,'hypot',b,'cm');
  }
  if(model.regroup&&view==='exchange-remove'){
    const {tens,ones,remove}=model.regroup;
    add('units',ones,'−',remove%10,'');
    add('tens',tens,'−',Math.floor(remove/10),'');
    add('groups','tens','×',10,'');
    add('remaining','groups','+','units',model.regroup.unit);
  }
  if(model.inset&&view==='border-overlap'){
    const {b,width}=model.inset;
    add('corner',width,'×',width,'m²');
    add('overlap','corner','×',4,'m²');
    add('cut',width,'×',2,'m');
    add('trim',b,'−','cut','m');
  }
  if(model.circuit&&['series-solve','series-current','series-power','load-power'].includes(view)){
    const {r1,r2,u}=model.circuit;
    add('resistance',r1,'+',r2,'Ω');
    add('current',u,'÷','resistance','A');
    if(view==='series-power'||view==='load-power'){
      add('drop1','current','×',r1,'V');
      add('drop2','current','×',r2,'V');
      add('power1','current','×','drop1','W');
      add('power2','current','×','drop2','W');
      if(view==='load-power')return steps;
      add('sum','power1','+','power2','W');
      add('sourcePower',u,'×','current','W');
    }
  }
  if(model.operations.frame&&view==='fit-factors'){
    const [w,h,W,H]=model.operations.frame;
    add('image',w,'÷',h,'');
    add('frame',W,'÷',H,'');
    add('width',W,'÷',w,'');
    add('height',H,'÷',h,'');
  }
  if(hotel&&view==='sold-average')add('adr',hotel.revenue,'÷',hotel.sold,'đ');
  if(hotel&&['room-ratios','room-dual'].includes(view)){
    add('adr',hotel.revenue,'÷',hotel.sold,'đ');
    add('revpar',hotel.revenue,'÷',hotel.capacity,'đ');
    if(view==='room-dual'){
      add('occupancy',hotel.sold,'÷',hotel.capacity,'');
      add('crossCheck','adr','×','occupancy','đ');
    }
  }
  if(model.regroup&&['column-subtraction','reverse-sum','recombine'].includes(view)){
    const {start,remove}=model.regroup;
    add('remaining',start,'−',remove,model.regroup.unit);
    if(view!=='column-subtraction')add('initial','remaining','+',remove,model.regroup.unit);
  }
  if(diagonal&&model.operations.baseEdges&&['right-section','triangle-inequality'].includes(view)){
    const [width,depth]=model.operations.baseEdges;
    add('base',width,'hypot',depth,'cm');
    add('direct','base','hypot',diagonal.height,'cm');
    if(view==='triangle-inequality')add('path','base','+',diagonal.height,'cm');
  }
  if(motion&&['motion-totals','motion-check','motion-averages','motion-segments'].includes(view)){
    const {start,peak,end,t}=motion;
    add('forward',peak,'−',start,'m');
    add('backward',peak,'−',end,'m');
    add('distance','forward','+','backward','m');
    add('delta',end,'−',start,'m');
    if(view==='motion-check'||view==='motion-averages'){
      add('velocity','delta','÷',t,'m/s');
      add('speed','distance','÷',t,'m/s');
    }
    if(view==='motion-check'){
      add('offset','velocity','×',t,'m');
      add('end',start,'+','offset','m');
      add('travel','speed','×',t,'m');
    }
  }
  if(model.pool&&view==='rate-check'){
    const [a,b]=model.pool.rates;
    add('events',a.x,'+',b.x,'lượt tương tác');
    add('exposures',a.n,'+',b.n,'lượt hiển thị');
    add('rate','events','÷','exposures','');
    add('check','rate','×','exposures','lượt tương tác');
  }
  if(model.slab&&view==='volume-difference'){
    const {a,b,w,d,t}=model.slab;
    add('grossArea',a,'×',b,'m²');
    add('holeArea',w,'×',d,'m²');
    add('gross','grossArea','×',t,'m³');
    add('void','holeArea','×',t,'m³');
    add('net','gross','−','void','m³');
  }
  if(model.pool&&view==='separate-rates'){
    for(const r of model.pool.rates){
      add('share-'+r.name,r.x,'÷',r.n,'');
      add('percent-'+r.name,'share-'+r.name,'×',100,'%');
    }
  }
  return steps;
}

export function lessonIntent(beat:Beat){
  const text=beat.title+' '+beat.narration;
  if(/kiểm (?:tra|chứng)|đối chiếu|thử lại/iu.test(text))return 'verify';
  if(/so sánh|phân biệt/iu.test(text))return 'compare';
  if(/truy vết|lần theo|chạy thử/iu.test(text))return 'trace';
  if(/tính|quy đổi|chia|nhân|tổng/iu.test(text))return 'calculate';
  return 'explain';
}

export function knowledgePlan(source:string,beat:Beat,details:string[],model=solvedRelations(source)){
  const {claims,issues}=sourceClaims(source,[beat.title,beat.narration,...details]);
  issues.push(...unsupportedComplement(source,[beat.title,beat.narration,...details]));
  const intent=lessonIntent(beat);
  const stock=model.operations.inventory;
  if(stock){
    for(const clause of beat.narration.split(/(?<=[.!?;])\s+/u)){
      if(/sai|nhầm|không phải|giả sử|[?]/iu.test(clause))continue;
      const m=/(?:đơn giá bình quân|chia tổng [^,;]{1,35},)\s*(?:bằng|là|được|=|:)?\s*([\d.,]+)\s*(?:đồng|đ)(?!\p{L})/iu.exec(clause);
      if(m&&readLessonNumber(m[1])!==stock.price)issues.push('Đơn giá bình quân phải bằng tổng giá trị chia tổng số lượng.');
    }
  }
  return {intent,claims,issues};
}
