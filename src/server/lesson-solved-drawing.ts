import type {RenderPlan} from '@/core/lesson/render-plan';
import type {solvedRelations} from '@/core/lesson-relations';
import {frameAxes} from '@/core/lesson/solution';
import {money} from '@/core/lesson/steps';

type Row=(string|number)[];
const text=(x:number,y:number,s:string,c='ink',size=29):Row=>['text',x,y,s,c,size];
const line=(x:number,y:number,u:number,v:number,c='ink',w=3):Row=>['line',x,y,u,v,c,w];
const box=(x:number,y:number,w:number,h:number,c='soft'):Row=>['rect',x,y,w,h,c,'ink',0];
const fmt=(n:number)=>n.toLocaleString('vi-VN',{maximumFractionDigits:6,useGrouping:false});
const eq=(n:number)=>Math.abs(n-Number(n.toFixed(6)))<1e-9?' = ':' ≈ ';

export function solvedDrawing(plan:RenderPlan,m:ReturnType<typeof solvedRelations>){
  const {view}=plan;
  const value=(id:string)=>{
    const step=plan.steps.find(s=>s.id===id);
    if(!step)throw Error('Thiếu bước tính '+id);
    return step.value;
  };
  const n=(id:string)=>fmt(value(id));
  const compose=(steps:string[],...layers:Row[][])=>({steps,layers});
  switch(view){
    case 'fit-cover':case 'fit-contain':case 'fit-both':{
      const [w,h,W,H]=m.operations.frame!;
      const {wide,cover:[a,b,A,B]}=frameAxes([w,h,W,H]);
      const both=view==='fit-both',cover=view==='fit-cover';
      // In crop mode draw the original, in contain mode draw the screen.
      // The two bands touch the entire edge, including both corners.
      function bands(crop:boolean,cx:number,cy:number,maxW:number,maxH:number){
        const [x,y]=crop?[w,h]:[W,H];
        const scale=Math.min(maxW/x,maxH/y);
        const width=x*scale,height=y*scale,left=cx-width/2,top=cy-height/2;
        const edge=value(crop?'cropEdge':'padEdge')*scale;
        const fill=crop?'accent':'teal';
        const pair=[0,1].map(i=>crop===wide?box(left,top+i*(height-edge),width,edge,fill):
          box(left+i*(width-edge),top,edge,height,fill));
        return [box(left,top,width,height),...pair];
      }
      const cropTitle=()=> 'Cắt · '+n('cut')+' / '+b+' px gốc';
      const padTitle=()=> 'Trống · '+n('blank')+' / '+A+' px';
      if(both)return compose(['Phủ kín · ảnh gốc','Hai dải cắt trọn mép','Trọn ảnh · khung đích'],
        [text(153,42,'Phủ kín'),...bands(true,153,186,268,192),line(300,14,300,381)],
        [text(153,314,cropTitle(),'ink',22),text(153,362,'2 × '+n('cropEdge')+' px','accent')],
        [text(447,42,'Trọn ảnh'),...bands(false,447,186,268,192),
         text(447,314,padTitle(),'ink',22),text(447,362,'2 × '+n('padEdge')+' px','teal')]);
      const measure=cover?'kept':'scaled',edge=cover?'cropEdge':'padEdge';
      const unit=cover?'px gốc':'px màn hình';
      const side=cover===wide?'trên và dưới':'trái và phải';
      const math=cover?B+' × '+a+' / '+A:a+' × ('+B+' / '+b+')';
      return compose([cover?'Phủ kín · '+A+' / '+a:'Trọn ảnh · '+B+' / '+b,
        cover?'Phần giữ lại':'Ảnh sau thu phóng','Hai mép '+side],
        [text(300,20,(cover?'Ảnh gốc · '+w+' × '+h:'Khung · '+W+' × '+H)+' px','ink',25),
         ...bands(cover,300,145,495,184)],

        [text(300,269,math+eq(value(measure))+n(measure)+' px','ink',27)],
        [text(300,319,cover?cropTitle():padTitle()),text(300,372,'Mỗi mép · '+n(edge)+' '+unit,cover?'accent':'teal',31)]);
    }
    case 'triangle-inequality':{
      // Rotate the right section onto its hypotenuse. The projection of
      // AC onto AC′ is AC²/AC′ and the altitude is AC·CC′/AC′.
      const base=value('base'),direct=value('direct'),height=m.operations.diagonal!.height;
      const scale=Math.min(520/value('path'),178*direct/(base*height));
      const left=40,end=left+direct*scale,x=left+scale*base**2/direct,y=223-scale*base*height/direct;
      const split=left+base*scale,right=left+value('path')*scale;
      return compose(['Tam giác ACC′','So sánh hai độ dài','Bất đẳng thức tam giác'],
        [line(left,223,x,y,'teal',6),line(x,y,end,223,'accent',6),
         text(left-23,223,'A'),text(x,y-27,'C'),text(end+22,223,'C′'),
         text((left+x)/2-43,(223+y)/2-20,n('base')+' cm','teal',25),
         text((end+x)/2+46,(223+y)/2-20,fmt(height)+' cm','accent',25),
         line(left,223,end,223,'ink',5),text((left+end)/2,254,'AC′ = '+n('direct')+' cm'),
         // Keep the two measured pieces and their labels together. A second
         // set of vertex names would instead imply that A, C and C′ are collinear.
         line(left,306,split,306,'teal',8),line(split,306,right,306,'accent',8),
         text((left+split)/2,332,'AC','teal',23),text((split+right)/2,332,'CC′','accent',23)],
        // Stop at the top edge of the 8-unit scale. The projection can
        // coincide exactly with the centre of the second segment label.
        [line(end,237,end,306-8/2,'ink',2),
         text((left+end)/2,284,'AC + CC′ = '+n('path')+' cm','teal',23)],
        [text(300,372,n('base')+' + '+fmt(height)+' = '+n('path')+' > '+n('direct')+' (cm)','teal',32)]);
    }
    case 'border-difference':{
      const {a,b,width}=m.inset!,k=Math.min(500/a,222/b);
      const x=300-a*k/2,y=155-b*k/2,d=width*k;
      const dimensions=n('innerA')+' m × '+n('innerB')+' m';
      const fits=(a-2*width)*k>dimensions.length*17&&(b-2*width)*k>86;
      const inside=fits?[text(300,130,dimensions,'ink',26),text(300,179,n('inner')+' m²')]:
        [text(300,303,'Bên trong · '+dimensions+' = '+n('inner')+' m²','ink',24)];
      return {...compose(['Diện tích toàn phần','Trừ phần bên trong','Diện tích viền'],
        [text(300,19,fmt(a)+' × '+fmt(b)+' = '+n('gross')+' m²'),box(x,y,a*k,b*k)],
        [box(x+d,y+d,(a-2*width)*k,(b-2*width)*k,'paper'),...inside],
        [text(300,365,n('gross')+' − '+n('inner')+' = '+n('border')+' m²','teal',38)]),
        foundation:[] as Row[],preview:[null,null,['Diện tích viền · ?']]};
    }
    case 'revenue-check':{
      const {capacity,sold}=m.operations.hotel!;
      const rate=(id:string)=>(Number.isInteger(value(id))?' = ':' ≈ ')+money(value(id))+' đ';
      return compose(['Phòng sẵn bán','Phòng đã bán','Cùng doanh thu phòng'],
        [text(300,32,'RevPAR'+rate('revpar'),'teal'),text(300,95,'RevPAR × '+capacity+' = '+money(value('fromCapacity'))+' đ'),
          line(30,152,570,152),line(30,302,570,302)],
        [text(300,201,'ADR'+rate('adr'),'accent'),text(300,258,'ADR gốc × '+sold+' = '+money(value('fromSold'))+' đ')],
        [text(300,354,'Công suất · '+sold+' / '+capacity+eq(value('occupancy')*100)+fmt(value('occupancy')*100)+'%')]);
    }
    case 'stock-sum':case 'sale-sum':{
      const sale=view==='sale-sum';
      const rows=(sale?m.operations.bookings:m.operations.lots)!;
      const unit=sale?'phòng':m.operations.inventory!.unit;
      const item=(i:number,y:number)=>{
        const [count,price]=rows[i],c=i?'accent':'teal';
        return [text(300,y,(sale?'Nhóm '+(i+1):i?'Nhập thêm':'Tồn đầu')+' · '+count+' × '+money(price)+' đ',c,26),
          text(300,y+54,money(value('lot'+i))+' đ','ink',34)];
      };
      return compose([sale?'Theo từng hạng phòng':'Theo từng lô hàng','Số lượng × đơn giá','Cộng cả hai khoản'],
        [...item(0,28),line(40,134,560,134),line(40,285,560,285)],
        item(1,177),[text(300,351,n('count')+' '+unit+' · '+money(value('total'))+' đ','teal',32)]);
    }
    case 'load-power':{
      const k=490/Math.max(value('power1'),value('power2'));
      const item=(i:number,y:number,c:string)=>{
        const p=value('power'+i);
        return [text(300,y,(i===1?'P₁':'P₂')+' = '+n('drop'+i)+' × '+n('current')+eq(p)+fmt(p)+' W',c,31),
          box(44,y+43,k*p,42,c)];
      };
      return compose(['Công suất bằng U × I','Cùng dòng điện','So sánh trên cùng thang'],
        [text(300,27,'I = '+n('current')+' A · R = '+n('resistance')+' Ω'),line(44,81,44,373),line(44,373,556,373),line(44,227,556,227,'ink',2)],
        item(1,112,'teal'),item(2,264,'accent'));
    }
  }
}
