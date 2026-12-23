import type {RenderPlan} from './render-plan';

type Mark=(number|string)[];
const close=(x:number,y:number)=>Math.abs(x-y)<1e-6;

// Recover bounds and amounts from the final primitives. A matching label
// alone does not prove that the visual shows the right fraction or axis.
export function projectionProof(plan:RenderPlan,rows:Mark[]){
  const step=(id:string)=>plan.steps.find(x=>x.id===id);
  const rects=rows.filter(r=>r[0]==='rect');
  const texts=rows.filter(r=>r[0]==='text').map(r=>String(r[3]));
  const problems:string[]=[];
  const check=(ok:boolean,what:string)=>{if(!ok)problems.push('Hình không khớp '+what+' ('+plan.view+').')};
  const shown=(id:string)=>{
    const value=step(id)?.value;
    if(value==null)return false;
    return [true,false].some(useGrouping=>{
      const number=value.toLocaleString('vi-VN',{useGrouping,maximumFractionDigits:6});
      return texts.some(t=>t.split(/[^0-9.,]+/u).includes(number));
    });
  };
  const frame=step('visible')??step('ratio');
  if(frame&&['fit-cover','fit-contain','fit-both'].includes(plan.view)){
    const crop=step('cut'),blank=step('blank');
    if(!plan.frame)return ['Thiếu kích thước'];
    const [w,h,W,H]=plan.frame;
    for(const [i,kind] of [crop,blank].filter(x=>!!x).entries()){
      const [base,p,q]=rects.slice(i*3,i*3+3);
      const isCrop=kind===crop;
      if(plan.view!=='fit-both'&&base){
        const owner=(isCrop?'Ảnh gốc · '+w+' × '+h:'Khung · '+W+' × '+H)+' px';
        check(rows.some(r=>r[0]==='text'&&r[3]===owner&&Number(r[2])<Number(base[2])&&
          close(Number(r[1]),Number(base[1])+Number(base[3])/2)),'kích thước toàn khung');
      }
      const name=isCrop?'dải cắt':'dải trống';
      const edge=step(isCrop?'cropEdge':'padEdge')!;
      check(shown(edge.id)&&shown(kind.id),name);
      if(!base||!p||!q){check(false,name);continue}
      const extent=kind.inputs[0];
      const vertical=isCrop===(W*h>H*w);
      const unchanged=isCrop?(vertical?w:h):(vertical?W:H);
      const fraction=edge.value/extent;
      const matches=(a:number,b:number)=>{
        const size=Number(base[a+2]),depth=Number(base[b+2]);
        return close(size/depth,extent/unchanged)&&[p,q].every((r,k)=>
          r[b]===base[b]&&r[b+2]===base[b+2]&&close(Number(r[a+2]),fraction*size)&&
          close(Number(r[a]),Number(base[a])+k*(1-fraction)*size));
      };
      check(vertical?matches(2,1):matches(1,2),name+' với mép và tỷ lệ ảnh');
    }
  }
  switch(plan.view){
    case 'border-corners':{
      const [outer,inner,...corners]=rects;
      if(!outer||!inner||corners.length!==4)return ['Thiếu hình chữ nhật trong, ngoài hoặc bốn góc.'];
      const [x,y,w,h]=outer.slice(1,5).map(Number);
      const d=Number(inner[1])-x;
      check(d>0&&close(Number(inner[2])-y,d)&&close(Number(inner[3]),w-2*d)&&close(Number(inner[4]),h-2*d)&&
        [x,x+w-d].every(a=>[y,y+h-d].every(b=>corners.some(c=>close(+c[1],a)&&close(+c[2],b)&&close(+c[3],d)&&close(+c[4],d))))&&
        ['strips','overlap','net'].every(shown),'bốn góc và phép trừ phần bị tính hai lần');
      break;
    }
    case 'triangle-inequality':{
      const edges=rows.filter(r=>r[0]==='line');
      const length=(r:Mark)=>Math.hypot(+r[3]- +r[1],+r[4]- +r[2]);
      const [ac,cc,diagonal]=edges;
      const {value:d,inputs:[a,b]}=step('direct')!;
      const [, , ,first,last]=edges;
      check(edges.length===6&&first[1]===ac[1]&&first[3]===last[1]&&first[2]===first[4]&&
        first[2]===last[2]&&last[2]===last[4]&&close(length(first),length(ac))&&close(length(last),length(cc))&&
        ac[3]===cc[1]&&ac[4]===cc[2]&&
        ac[1]===diagonal[1]&&ac[2]===diagonal[2]&&cc[3]===diagonal[3]&&cc[4]===diagonal[4]&&
        close(length(ac)*d,length(diagonal)*a)&&close(length(cc)*d,length(diagonal)*b)&&
        ['A','C','C′'].every(t=>texts.includes(t))&&shown('path')&&shown('direct')&&a+b>d,
        'tỷ lệ và thứ tự đường gấp khúc so với đường chéo');
      break;
    }
    case 'base-hypotenuse':{
      const points=['A','B','C'].map(name=>rows.find(r=>r[0]==='text'&&r[3]===name));
      const edge=rows.find(r=>r[0]==='line'&&r[1]!==r[3]&&r[2]!==r[4]);
      if(!edge||points.some(p=>!p))return ['Thiếu tên đỉnh hoặc cạnh huyền.'];
      const [x,y,u,v]=edge.slice(1,5).map(Number);
      const {inputs:[a,b]}=step('base')!;
      const vertices=[[x,y],[u,y],[u,v]];
      check(close((u-x)*b,(y-v)*a)&&vertices.every(([px,py],i)=>
        Math.hypot(px-Number(points[i]![1]),py-Number(points[i]![2]))<35)&&
        rows.some(r=>r[0]==='line'&&r[1]===x&&r[2]===y&&r[3]===u&&r[4]===y)&&
        rows.some(r=>r[0]==='line'&&r[1]===u&&r[2]===y&&r[3]===u&&r[4]===v)&&
        shown('squared')&&shown('base'),'tên đỉnh, cạnh vuông hoặc tỷ lệ tam giác');
      break;
    }
    case 'exchange-remove':case 'remove-rods':case 'exchange-ten':{
      const rods=plan.rods;
      if(!rods)return ['Thiếu số que gốc'];
      const marks=rows.filter(r=>r[0]==='line'&&r[7]==='rod'&&((r[1]===r[3])!==(r[2]===r[4])));
      const bundles=Math.floor(rods.start/10)-1;
      check(marks.length===rods.start&&new Set(marks.map(r=>r.slice(1,5).join(','))).size===rods.start&&rects.length===bundles,'bảo toàn số que và số bó sau đổi chục');
      if(plan.view==='exchange-ten'){
        const loose=marks.filter(r=>+r[6]>=7);
        const units=rows.find(r=>r[0]==='text'&&r[3]===loose.length+' que rời');
        const tens=rows.find(r=>r[0]==='text'&&r[3]===bundles+' bó chục');
        // Match the label to its band of rods. The alternative drawing
        // uses two columns, identified by the horizontal bundled sticks.
        const columns=marks.some(r=>r[2]===r[4]);
        const band=columns?1:2;
        const belongs=(label:Mark|undefined,items:Mark[])=>!!label&&items.every(r=>
          +label[2]<+r[2]&&Math.abs(+label[1]- +r[1])<=(columns?148:291));
        check(loose.length===rods.start%10+10&&!!units&&!!tens&&
          belongs(tens,rects)&&belongs(units,loose)&&
          +units[band]>+tens[band]&&rects.every(r=>+r[band]+ +r[band+2]<+units[band]),
          'nhãn phải nằm đúng hàng hoặc cột của bó chục và que rời');
      }else{
        const removed=rows.filter(r=>r[0]==='line'&&r[5]==='accent'&&r[1]!==r[3]);
        const tens=removed.filter(r=>Math.abs(Number(r[1])-Number(r[3]))>30).length;
        if(plan.view==='exchange-remove'){
          const loose=marks.filter(r=>Number(r[6])>=7);
          const crosses=(x:number,y:number)=>removed.filter(r=>
            close((+r[1]+ +r[3])/2,x)&&Math.min(+r[2],+r[4])<=y&&Math.max(+r[2],+r[4])>=y).length;
          const kept=loose.length-rods.remove%10;
          check(loose.length===10+rods.start%10&&loose.every((r,i)=>crosses(+r[1],(+r[2]+ +r[4])/2)===Number(i>=kept))&&
            rects.every((r,i)=>crosses(+r[1]+ +r[3]/2,+r[2]+ +r[4]/2)===Number(i>=bundles-tens))&&
            texts.includes(loose.length+' que rời')&&texts.includes(bundles+' bó chục')&&shown('remaining'),
            'đúng vị trí gạch bỏ que, bó và nhãn sau khi đổi');
        }
        check(tens===Math.floor(rods.remove/10)&&removed.length-tens===rods.remove%10,'số que và bó đã bớt');
      }
      break;
    }
    case 'weighted-price':{
      for(const [id,name] of [['opening','Tồn đầu'],['incoming','Nhập thêm']]){
        const row=step(id)!;
        const pair=row.inputs.map(v=>v.toLocaleString('vi-VN')).join(' × ');
        check(texts.includes(name+' · '+pair+' = '+row.value.toLocaleString('vi-VN')+' đ'),
          'số lượng, đơn giá và trị giá trên cùng dòng '+name);
      }
      break;
    }
    case 'stock-sum':case 'sale-sum':
      check(['lot0','lot1','total','count'].every(shown),'từng tích và hai tổng');
      break;
    case 'border-difference':{
      const [outer,inner]=rects;
      if(!outer||!inner)return ['Thiếu một trong hai vùng hình chữ nhật.'];
      const a=step('innerA')!.value,b=step('innerB')!.value;
      const width=+inner[3],height=+inner[4];
      check(['inner','gross','border'].every(shown)&&rects.length===2&&
        close(width*height/(+outer[3]* +outer[4]),step('inner')!.value/step('gross')!.value)&&
        close(width*b,height*a)&&[1,2].every(i=>close(+inner[i]*2+ +inner[i+2],+outer[i]*2+ +outer[i+2])),
        'tỷ lệ và vị trí vùng bên trong');
      const dim=[a,b].map(n=>n.toLocaleString('vi-VN',{maximumFractionDigits:6,useGrouping:false})+' m').join(' × ');
      const labels=rows.filter(r=>r[0]==='text'&&String(r[3]).includes(dim));
      check(labels.length===1&&labels.every(r=>String(r[3]).startsWith('Bên trong · ')||
        +r[1]>+inner[1]&&+r[1]<+inner[1]+width&&+r[2]>+inner[2]&&+r[2]<+inner[2]+height),
        'nhãn kích thước vùng bên trong');
      break;
    }
    case 'load-power':
      check(['power1','power2'].every(shown)&&rects.length===2&&rects[0][1]===rects[1][1]&&
        close(Number(rects[0][3])/Number(rects[1][3]),step('power1')!.value/step('power2')!.value),'tỷ lệ công suất');
      break;
    case 'queue-entry':
      check(texts.some(s=>s.includes('[]'))&&texts.some(s=>s.includes('popleft'))&&rects.length===3,'thứ tự FIFO');
      break;
    case 'series-sum':check(shown('resistance')&&texts.some(x=>x.includes('+')),'tổng trở');break;
    case 'revenue-check':check(shown('fromSold')&&shown('fromCapacity')&&texts.some(x=>x.includes('RevPAR'))&&texts.some(x=>x.includes('ADR')),'doanh thu phòng');break;
    case 'comparison-examples':check(texts.filter(t=>t.startsWith('than ')).length===2,'hai vế so sánh');break;
    case 'sentence-parts':check(texts.some(t=>/er than$/.test(t))&&texts.some(t=>/^(?:is|are)$/.test(t)),'cấu trúc so sánh');break;
  }
  return problems;
}
