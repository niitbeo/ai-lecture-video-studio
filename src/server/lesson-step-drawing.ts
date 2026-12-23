import {type RenderPlan} from '@/core/lesson/render-plan';
import {money,type VisualRequirement} from '@/core/lesson/steps';
import type {solvedRelations} from '@/core/lesson-relations';

type Row=(string|number)[];
type Model=ReturnType<typeof solvedRelations>;

// The renderer can only access solved inputs. It receives neither the AI draft
// nor its proposed coordinates. Check coverage against the actual drawing rows.
export function stepDrawing(plan:RenderPlan,model:Model,repeated=false){
  const {view,steps}=plan;
  const required:VisualRequirement[]=[];
  const value=(id:string)=>{
    const step=steps.find(s=>s.id===id);
    if(!step)throw Error('Thiếu kết quả '+id);
    return step.value;
  };
  const txt=(x:number,y:number,s:string,c='ink',size=29):Row=>['text',x,y,s,c,size];
  const line=(x:number,y:number,u:number,v:number,c='ink',w=4):Row=>['line',x,y,u,v,c,w];
  const rect=(x:number,y:number,w:number,h:number,color:string):Row=>['rect',x,y,w,h,color,'ink',4];
  function show(id:string,layer:number,s:string){
    required.push({id,layer,text:s});
    return s;
  }
  function compose(labels:string[],...layers:Row[][]){
    for(const id of plan.required){
      if(!required.some(r=>r.id===id&&layers[r.layer]?.some(row=>row[0]==='text'&&String(row[3]).includes(r.text))))
        throw Error('Hình chưa chứng minh bước '+id);
    }
    return {steps:labels,layers};
  }
  const fmt=(n:number)=>n.toLocaleString('vi-VN',{maximumFractionDigits:6});
  const sign=(n:number)=>n<0?'−'+fmt(-n):'+'+fmt(n);
  switch(view){
    case 'border-overlap':{
      const {a,b,width}=model.inset!;
      const k=Math.min(485/a,220/b),w=a*k,h=b*k,d=width*k,x=300-w/2,y=160-h/2;
      const overlap=show('overlap',0,fmt(value('overlap'))+' m²');
      const area=show('corner',0,fmt(value('corner')));
      const long=2*a*width,short=2*value('trim')*width;
      const formula='Góc · '+fmt(width)+' m × '+fmt(width)+' m';
      return compose([formula,'Hai dải dài · '+fmt(long)+' m²','Hai dải bên · '+fmt(short)+' m²'],
        [txt(300,21,'Phần dư · 4 × '+area+' = '+overlap,'accent'),
          rect(x,y,w,h,'soft'),rect(x+d,y+d,w-2*d,h-2*d,'paper'),
          ...[x,x+w-d].flatMap(u=>[y,y+h-d].map(v=>rect(u,v,d,d,'accent'))),
          txt(300,160,'Phần bên trong','ink',24)],
        [rect(x+d,y,w-2*d,d,'teal'),rect(x+d,y+h-d,w-2*d,d,'teal'),
          txt(300,307,'2 × '+fmt(a)+' m × '+fmt(width)+' m = '+fmt(long)+' m²')],
        [rect(x,y+d,d,h-2*d,'soft'),rect(x+w-d,y+d,d,h-2*d,'soft'),
          txt(300,366,fmt(b)+' − '+show('cut',2,fmt(value('cut')))+' = '+show('trim',2,fmt(value('trim')))+' m · '+fmt(long)+' + '+fmt(short)+' = '+fmt(long+short)+' m²','teal',27)]);
    }
    case 'stock-input':{
      const rows=model.operations.lots!,{issueCount,unit}=model.operations.inventory!;
      const lot=(i:number,y:number)=>txt(390,y,show(i?'incoming':'opening',i,rows[i][0]+' × '+money(rows[i][1])+' đ'));
      return compose(['Theo thứ tự phát sinh','Đơn giá theo lô','Theo dõi số lượng'],
        [lot(0,50),line(30,110,570,110),line(218,12,218,376),line(30,245,570,245),
         txt(118,50,'Tồn đầu')],
        [txt(118,176,'Nhập thêm','teal'),lot(1,176)],
        [txt(118,316,'Xuất kho','accent'),txt(390,316,show('issue',2,'Xuất '+issueCount+' '+unit),'accent',35)]);
    }
    case 'slab-input':{
      const {a,b,w,d,t}=model.slab!;
      const k=Math.min(516/a,225/b);
      const box=(u:number,v:number,c:string)=>rect(300-k*u/2,162-k*v/2,k*u,k*v,c);
      return compose(['Kích thước bản sàn','Lỗ xuyên bên trong','Chiều dày đồng đều'],
        [txt(300,20,show('dimensions',0,fmt(a)+' m × '+fmt(b)+' m')),box(a,b,'soft')],
        [box(w,d,'paper'),txt(300,310,show('hole',1,'Lỗ mở · '+fmt(w)+' m × '+fmt(d)+' m'))],
        [txt(300,368,show('thickness',2,'Dày '+fmt(t*1000)+' mm')+(model.operations.extra?' · Dự phòng '+fmt(model.operations.extra)+'%':''),'teal')]);
    }
    case 'rate-check':{
      const [a,b]=model.pool!.rates;
      const percent=value('rate')*100;
      const op=Math.abs(percent-Number(percent.toFixed(6)))<1e-10?' = ':' ≈ ';
      return compose(['Kiểm ngược tỷ lệ gộp','Cộng lượt tương tác','Chưa biết số người'],
        [txt(300,36,'Lượt hiển thị × tỷ lệ gộp'),line(40,158,560,158),line(40,264,560,264),txt(300,370,'Số người khác nhau · ?','accent'),
         txt(300,103,show('exposures',0,fmt(value('exposures')))+' × '+show('rate',0,fmt(percent))+'%'+op+show('check',0,fmt(value('check'))),'teal',35)],
        [txt(300,208,fmt(a.x)+' + '+fmt(b.x)+' = '+show('events',1,fmt(value('events')))+' lượt tương tác')],
        [txt(300,313,'Một người có thể tương tác nhiều lần','ink',25)]);
    }
    case 'motion-input':{
      const {start,peak,end,t1,t2,t}=model.operations.motion!;
      // Use one affine scale for all positions, even if the vehicle
      // crosses its starting point. The pause is at the actual turn.
      const x=(v:number)=>91+430*(v-Math.min(start,end))/(peak-Math.min(start,end));
      return compose(['Chiều dương sang phải','Chạy rồi dừng','Đổi chiều'],
        [txt(300,32,show('start',0,'x₀ = '+fmt(start)+' m')+' · t = 0 s'),
         ['arrow',42,86,560,86,'ink',4],txt(564,47,'+'),
         line(43,132,43,361,'ink',2),...[146,245,345].map(y=>['circle',43,y,9,'soft','ink'] as Row)],
        [txt(300,140,show('directions',1,sign((peak-start)/t1)+' m/s')+' · '+t1+' s','teal'),
         ['arrow',x(start),186,x(peak),186,'teal',7],txt(300,245,show('intervals',1,'Dừng '+(t2-t1)+' s'))],
        [['arrow',x(peak),300,x(end),300,'accent',7],txt(300,358,sign((end-peak)/(t-t2))+' m/s · '+(t-t2)+' s','accent')]);
    }
    case 'motion-averages':{
      const {t}=model.operations.motion!;
      const part=(id:string,i:number,signed=false)=>show(id,i,(signed?sign:fmt)(value(id)));
      const eq=(n:number)=>Math.abs(n-Number(n.toFixed(6)))<1e-10?' = ':' ≈ ';
      return compose(['Tính cả thời gian dừng','Quãng đường ÷ thời gian','Độ dời ÷ thời gian'],
        [txt(300,37,'Δt = '+t+' s'),line(40,81,560,81),line(40,234,560,234),txt(300,281,'Độ dời có hướng')],
        [txt(300,127,'Quãng đường · '+part('forward',1)+' + '+part('backward',1)+' m'),
         txt(300,188,part('distance',1)+' m ÷ '+t+' s'+eq(value('speed'))+part('speed',1)+' m/s','teal',34)],
        [txt(300,346,part('delta',2,true)+' m ÷ '+t+' s'+eq(value('velocity'))+part('velocity',2,true)+' m/s','accent',34)]);
    }
    case 'series-power':{
      const {u}=model.circuit!;
      const n=(id:string,i:number)=>show(id,i,fmt(value(id)));
      const current=n('current',0);
      return compose(['Công suất trên R₁','Công suất trên R₂','Đối chiếu với nguồn'],
        [txt(300,31,'R = '+n('resistance',0)+' Ω · I = '+current+' A'),line(32,79,568,79),line(32,257,568,257),
         txt(300,128,'P₁ = '+n('drop1',0)+' × '+current+' = '+n('power1',0)+' W','teal',32)],
        [txt(300,208,'P₂ = '+n('drop2',1)+' × '+current+' = '+n('power2',1)+' W','accent',32)],
        [txt(300,307,fmt(value('power1'))+' + '+fmt(value('power2'))+' = '+n('sum',2)+' W'),
         txt(300,366,fmt(u)+' V × '+current+' A = '+n('sourcePower',2)+' W','teal',27)]);
    }
    case 'calculation-chain':{
      const labels=steps.map(s=>fmt(s.value)+(s.unit?' '+s.unit:''));
      const layers=steps.map((step,i)=>{
        const y=56+i*281/(steps.length-1);
        const [a,b]=step.inputs;
        const mark=show(step.id,i,labels[i]);
        return [txt(61,y,String(i+1),'teal'),txt(331,y,fmt(a)+' '+step.operation+' '+fmt(b)+' = '+mark,i?'accent':'ink'),
          ...(i===0?[line(101,17,101,380),line(124,124,570,124,'teal',2)]:[])];
      });
      return compose(labels,...layers);
    }
    case 'weighted-price':{
      const rows=model.operations.lots!;
      const lot=(i:number,y:number,id:string)=>txt(300,y,
        (i?'Nhập thêm':'Tồn đầu')+' · '+fmt(rows[i][0])+' × '+money(rows[i][1])+' = '+show(id,i,money(value(id)))+' đ',i?'teal':'ink',25);
      const total=show('total',2,money(value('total'))),quantity=show('quantity',2,fmt(value('quantity')));
      if(repeated){
        const split=46+508*rows[0][0]/value('quantity');
        // Widths represent object counts, not monetary value.
        return {...compose(['Theo số lượng','Cộng hai lô','Chia tổng lượng'],
          [lot(0,35,'opening'),rect(46,174,split-46,38,'ink'),rect(split,174,554-split,38,'teal'),
            txt(300,249,rows[0][0]+' + '+rows[1][0]+' = '+quantity+' '+model.operations.inventory!.unit)],
          [lot(1,104,'incoming')],
          [txt(300,319,total+' ÷ '+quantity+' '+model.operations.inventory!.unit),
           txt(300,374,show('average',2,money(value('average')))+' đ/'+model.operations.inventory!.unit,'accent',34)]),
          preview:[null,null,['Tổng giá trị ÷ số lượng','Đơn giá · ?']],foundation:[] as Row[]};
      }
      return compose(['Tính lô đầu kỳ','Tính lô nhập thêm','Tổng giá trị ÷ tổng lượng'],
        [lot(0,41,'opening'),line(42,157,558,157),line(300,179,300,270)],
        [lot(1,113,'incoming')],
        [txt(151,200,'Giá trị'),txt(151,252,total+' đ','teal'),txt(443,200,'Số lượng'),
         txt(443,252,rows[0][0]+' + '+rows[1][0]+' = '+quantity),
         txt(300,340,total+' ÷ '+quantity+' = '+show('average',2,money(value('average')))+' đ/'+model.operations.inventory!.unit,'accent',27)]);
    }
    case 'room-ratios':{
      const {capacity,sold,revenue}=model.operations.hotel!;
      const ratio=(id:string,i:number,x:number,n:number,color:string)=>{
        const v=value(id);
        return [txt(x,161,id==='adr'?'ADR':'RevPAR',color,35),txt(x,226,'÷ '+n+' phòng'),
          txt(x,300,(Number.isInteger(v)?'= ':'≈ ')+show(id,i,money(v))+' đ',color,31)];
      };
      return compose(['Cùng doanh thu phòng',sold+' phòng đã bán',capacity+' phòng sẵn bán'],
        [txt(300,48,money(revenue)+' đ','ink',38),line(144,119,144,94),line(144,94,456,94),
          line(456,94,456,119),line(300,94,300,340)],
        ratio('adr',1,144,sold,'teal'),[...ratio('revpar',2,456,capacity,'accent'),txt(456,365,(capacity-sold)+' phòng trống','ink',24)]);
    }
    case 'motion-totals':{
      const {start,peak,end,t1,t2,t}=model.operations.motion!;
      const a=value('forward'),b=value('backward'),length=value('distance');
      const split=51+498*a/length;
      return compose(['Cộng độ dài từng chặng','Vị trí cuối trừ vị trí đầu','Tính cả thời gian dừng'],
        [txt(300,39,'Quãng đường · '+show('forward',0,fmt(a))+' + 0 + '+show('backward',0,fmt(b))+' = '+show('distance',0,fmt(length))+' m'),
          line(51,92,split,92,'teal',15),line(split,92,549,92,'accent',15),line(32,153,568,153),line(32,277,568,277)],
        [txt(300,215,'Độ dời · '+fmt(end)+' − ('+fmt(start)+') = '+show('delta',1,sign(value('delta')))+' m','teal',33)],
        [txt(300,339,'Thời gian · '+t1+' + '+(t2-t1)+' + '+(t-t2)+' = '+t+' s')]);
    }
    case 'recombine':{
      const {remove,unit}=model.regroup!;
      const a=value('remaining'),total=value('initial'),split=54+492*a/total;
      return compose(['Phần còn lại','Phần đã lấy đi','Cộng để kiểm tra'],
        [txt(147,62,'Còn lại'),txt(147,121,show('remaining',0,String(a)),'teal',42),
          rect(54,192,492,66,'soft'),rect(54,192,split-54,66,'teal'),line(54,279,546,279)],
        [txt(453,62,'Đã lấy'),txt(453,121,show('removed',1,String(remove)),'accent',42),
          txt(300,121,'Gộp','ink',25),rect(split,192,546-split,66,'accent')],
        [txt(300,343,a+' + '+remove+' = '+show('initial',2,String(total))+' '+unit,'ink',39)]);
    }
    case 'event-probability':{
      const {n,k,ways,total,trait}=model.operations.trials!;
      const p=ways/total;
      return compose(['Các lần thử độc lập','Các chuỗi đồng khả năng','Xác suất biến cố'],
        [txt(300,32,show('trials',0,'Đúng '+k+' trong '+n)+' · '+trait),line(28,120,572,120),line(28,278,572,278),
         txt(300,84,'Mỗi dãy · (1/2)^'+n+' = 1/'+total,'teal')],
        [txt(300,163,show('ways',1,'C('+n+','+k+') = '+ways)+' cách'),
          txt(300,230,ways+' × 1/'+total+' = '+ways+'/'+total,'ink',35)],
        [txt(300,341,show('probability',2,ways+'/'+total)+(Number.isInteger(p*1e8)?' = ':' ≈ ')+fmt(100*p)+'%','accent',40)]);
    }
  }
}
