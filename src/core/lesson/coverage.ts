import {projectionProof} from './projection-proof';
import type {RenderPlan} from './render-plan';
import {money} from './steps';

// Check the rendered primitives, independently of the view name or AI labels.
// Notes beside a diagram cannot substitute for missing geometry.
type Mark=(string|number)[];
export function checkProjection(plan:RenderPlan,rows:Mark[]){
  const texts=rows.filter(r=>r[0]==='text').map(r=>String(r[3]));
  const label=(fragment:string)=>texts.some(x=>x.includes(fragment));
  const segment=(x:number,y:number,u:number,v:number)=>rows.some(r=>r[0]==='line'&&(
    r[1]===x&&r[2]===y&&r[3]===u&&r[4]===v||r[3]===x&&r[4]===y&&r[1]===u&&r[2]===v));
  const issues=projectionProof(plan,rows);
  const requireMark=(valid:boolean,name:string)=>{if(!valid)issues.push('Hình thiếu '+name+' ('+plan.view+').')};
  switch(plan.view){
    case 'right-section':{
      const edge=rows.find(r=>r[0]==='line'&&r[1]!==r[3]&&r[2]!==r[4]);
      if(!edge)return ['Thiếu đường chéo của mặt cắt.'];
      const [x,y,u,v]=edge.slice(1,5).map(Number);
      const base=plan.steps.find(s=>s.id==='base')!.value;
      const {inputs:[,height],value}=plan.steps.find(s=>s.id==='direct')!;
      requireMark(segment(x,y,u,y)&&segment(u,y,u,v)&&label('AC′ = '+value+' cm'),'hai cạnh vuông và đường chéo');
      requireMark(Math.abs(Math.abs(x-u)*height-Math.abs(y-v)*base)<.01,'tỷ lệ hai cạnh vuông');
      break;
    }
    case 'series-loop':{
      const arrows=rows.filter(r=>r[0]==='arrow');
      if(plan.required.includes('loop')){
        const loads=rows.filter(r=>r[0]==='rect');
        requireMark(texts.includes('I')&&loads.length===2&&loads.every(load=>arrows.some(r=>
          r[1]===r[3]&&r[2]<r[4]&&r[4]===load[2]&&Number(r[3])===Number(load[1])+Number(load[3])/2||
          r[2]===r[4]&&r[1]<r[3]&&r[3]===load[1]&&Number(r[4])===Number(load[2])+Number(load[4])/2)),
          'mũi tên dòng điện hướng vào chính giữa cạnh vào từng điện trở');
      }
      const node=rows.find(r=>r[0]==='circle');
      requireMark(!!node&&label('Nút chung')&&rows.some(r=>r[0]==='line'&&(
        r[2]===node[2]&&r[4]===node[2]&&Math.abs(Number(r[3])-Number(node[1]))<=Number(node[3])||
        r[1]===node[1]&&r[3]===node[1]&&Number(r[2])===Number(node[2])+Number(node[3])&&r[4]>r[2])),
        'đường dẫn đến điểm nối');
      break;
    }
    case 'room-dual':
      requireMark(label('ADR')&&label('RevPAR')&&label('×')&&label(money(plan.steps.find(s=>s.id==='crossCheck')!.value)),'phép nhân đối chiếu doanh thu phòng');
      break;
    case 'queue-drain':
      requireMark(label('IndexError')&&label('[]')&&label('rỗng'),'trạng thái rỗng trước ngoại lệ');
      break;
    case 'motion-segments':
      requireMark(rows.filter(r=>r[0]==='circle').length===4&&label('x (m)')&&label('t (s)')&&
        rows.some(r=>r[0]==='line'&&r[2]===r[4]&&r[5]==='accent'),'các mốc và đoạn dừng');
      break;
    case 'rate-check':
      requireMark(label('tương tác')&&label('Số người khác nhau · ?')&&label('×'),'giới hạn suy luận về số người');
      break;
    case 'border-overlap':
      requireMark(rows.filter(r=>r[0]==='rect'&&r[5]==='accent'&&r[3]===r[4]).length===4,'bốn góc vuông bị trùng');
      break;
    case 'test-cross':
      requireMark(texts.join(' ').split('1/2').length>=3,'xác suất từng tổ hợp');
      break;
    case 'column-subtraction':
      requireMark(label('−')&&label('Chục')&&label('Đơn vị'),'phép trừ theo cột');
      break;
    case 'motion-input':{
      const arrows=rows.filter(r=>r[0]==='arrow'&&r[5]!=='ink');
      const [a,b]=arrows;
      const motion=plan.motion;
      requireMark(arrows.length===2&&!!motion&&a[3]===b[1]&&a[1]<a[3]&&b[1]>b[3]&&
        a[2]===a[4]&&b[2]===b[4]&&
        Math.abs((+a[3]- +a[1])*(motion.peak-motion.end)-
          (+b[1]- +b[3])*(motion.peak-motion.start))<1e-5,'tỉ lệ độ dời và vị trí đổi chiều');
      break;
    }
    case 'motion-check':
      requireMark(label('x₀ =')&&label('Δt =')&&label('x cuối')&&label('Quãng đường')&&
        texts.filter(t=>t.includes('×')).length===2&&rows.some(r=>r[0]==='rect')&&rows.filter(r=>r[0]==='circle').length>=2,
        'xe, vị trí ban đầu, khoảng thời gian và hai phép kiểm ngược');
      break;
  }
  return issues;
}
