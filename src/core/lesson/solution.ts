import {comparisonExamples} from '../lesson-operations';
import type {solvedRelations} from '../lesson-relations';

// Identify the conclusion, not a premise mentioned while deriving it.
// Unrecognized or ambiguous inputs stay with the existing subject adapters.
type Model=ReturnType<typeof solvedRelations>;
type Speech={title:string;narration:string};
export function conclusion(source:string,beat:Speech,m:Model){
  const {frame,hotel,lots,deque}=m.operations;
  const s=beat.narration;
  const t=beat.title+' '+s;
  if(m.regroup&&/(tháo|tách|mở|đổi).{0,20}chục/iu.test(s)&&/que (rời|lẻ)/iu.test(s)&&
    (s.match(/trừ|bớt|−/giu)??[]).length>=2&&/bó|chục/iu.test(s)&&!/đặt tính/iu.test(t))return 'exchange-remove';
  if(m.inset&&/góc/iu.test(s)&&/tính hai lần|trùng/iu.test(s)&&/trừ/iu.test(s)&&/cộng|dải nguyên/iu.test(s)&&!/rút ngắn/iu.test(s))return 'border-corners';
  if(m.operations.diagonal&&m.operations.baseEdges&&/AC[′’']/iu.test(s)&&/CC[′’']/iu.test(s)&&
     /bất đẳng thức tam giác/iu.test(s)&&/ngắn nhất|lớn hơn|dài hơn/iu.test(s)&&
     [m.operations.diagonal.base,m.operations.diagonal.direct].every(Number.isInteger))return 'triangle-inequality';
  if(m.operations.baseEdges&&/tam giác ABC|vuông tại B/iu.test(s)&&/AC\b/u.test(s)&&/bình phương|pythagore/iu.test(s)
      &&!/phẩy|CC[′’']/iu.test(s)&&Number.isInteger(m.operations.diagonal?.base))return 'base-hypotenuse';
  if(m.circuit&&/nối tiếp/iu.test(s)&&/R[₁1]/iu.test(s)&&/R[₂2]/iu.test(s)){
    if(/\?/u.test(s)&&/nguồn/iu.test(s)&&!/chung|điểm nối|sụt áp|cực dương|cực âm|quy ước/iu.test(s))return 'series-input';
    if(/cộng|\+/iu.test(s)&&/chia|÷/iu.test(s)&&/dòng/iu.test(s)&&!/(?:sụt áp|nhân|công suất)/iu.test(s))return 'series-solve';
  }
  if(m.slab&&m.operations.extra&&/dự phòng/iu.test(s)&&/tổng|cộng/iu.test(s)&&!/kiểm|ngược|\?/iu.test(s))return 'reserve-total';
  // More than one example must not be collapsed to the first match.
  if(/so sánh hơn/iu.test(source)&&/than/iu.test(source)&&!/more \w+er/iu.test(s)){
    const examples=comparisonExamples(s);
    if(examples.length===2&&examples.every(m=>parseComparison(m[0]+'.',source)))return 'comparison-examples';
    if(/chủ ngữ/iu.test(s)&&/\bI am\b/u.test(s)&&/\byou\b[^.!?]*\bare\b/iu.test(s)&&
       /\bis\b/u.test(s)&&examples.length===1&&examples[0][1].includes(' are '))return 'verb-agreement';
  }
  if(/so sánh hơn/iu.test(source)&&/than/iu.test(source)&&parseComparison(s,source)){
    if(/danh động từ/iu.test(s)&&/\b[A-Z][a-z]+ing is [a-z]+er than [a-z]+ing\b/u.test(s))return 'gerund-comparison';
    if(/bỏ more|loại more/iu.test(s)&&!/more [a-z]+er than/iu.test(s)&&/\bis\b.*\bare\b/iu.test(s))return 'comparison-review';
  }
  if(frame&&/ở giữa|cắt giữa|trùng tâm|căn giữa/iu.test(source)&&
    frame[0]*frame[3]!==frame[1]*frame[2]&&!/kiểm (?:tra|chứng)|\?/iu.test(t)){
    const crop=/cắt|mất/iu.test(t),pad=/trống|chừa/iu.test(t);
    if(crop&&pad&&/góc|mép|dải/iu.test(s))return 'fit-both';
    if(/mỗi (?:mép|bên)|chia (?:hai|2\b)|mỗi dải/iu.test(s)){
      if(crop&&!pad)return 'fit-cover';
      if(pad&&!crop)return 'fit-contain';
    }
  }
  if(m.inset&&/lối đi|viền/iu.test(t)&&/trừ|−/iu.test(s)&&/diện tích|m²/iu.test(s)&&
     !/trùng|chồng|kiểm (?:tra|chứng)|\?/iu.test(t))return 'border-difference';
  if(lots&&/dư đầu|tồn đầu/iu.test(s)&&/nhập/iu.test(s)&&/tổng|gom|gộp/iu.test(t)&&/nhân|×/iu.test(s)&&
     !/chia|bình quân|xuất|kiểm (?:tra|chứng)/iu.test(t))return 'stock-sum';
  if(hotel&&/ADR/iu.test(t)&&/RevPAR/iu.test(t)&&/nhân ngược|kiểm (tra|chứng) ngược/iu.test(t)
      &&/doanh thu/iu.test(s)&&!/hai cách|cách hai/iu.test(t))return 'revenue-check';
  if(m.circuit&&!/thay|đổi nguồn/iu.test(t)){
    if(/công suất/iu.test(t)&&/oát|W\b/iu.test(s)&&/R[₁1]/iu.test(s)&&/R[₂2]/iu.test(s)
        &&!/tổng|nguồn|kiểm (?:tra|chứng)/iu.test(t))return 'load-power';
    if(/điện trở (?:tương đương|toàn mạch)/iu.test(t)&&/cộng|\+/iu.test(s)&&
        !/sụt áp|chia|định luật/iu.test(s))return 'series-sum';
  }
  if(deque&&/FIFO/iu.test(t)&&/rỗng/iu.test(s)&&/\?/u.test(s)&&!/IndexError|chạy thử/iu.test(t)
      &&deque.trace[1]?.queue.length===2&&deque.trace[2]?.out.length===1)return 'queue-entry';
  if(/so sánh hơn/iu.test(source)&&/chủ ngữ|cấu trúc/iu.test(t)&&parseComparison(s,source))return 'sentence-parts';
}

export function parseComparison(s:string,source:string){
  const match=/\b([A-Z][a-z]*(?: [a-z]+)?) (is|are) ([a-z]+er) than ([A-Za-z ]{1,24})[.!]/u.exec(s);
  if(!match||!new RegExp('\\b'+match[3].slice(0,-2)+'\\b','i').test(source))return;
  return [match[1],match[2],match[3],'than',match[4]];
}

export function frameAxes([w,h,W,H]:number[]){
  // For cover the excess is measured on the original. For contain the
  // unused space belongs to the screen, on the orthogonal axis.
  const wide=W*h>H*w;
  return {wide,cover:wide?[w,h,W,H]:[h,w,H,W]};
}

type Add=ReturnType<typeof import('./steps').computation>['add'];
export function solveProjection(m:Model,view:string,add:Add){
  const {frame,hotel,bookings,lots}=m.operations;
  if(frame&&['fit-cover','fit-contain','fit-both'].includes(view)){
    const {cover:[w,h,W,H]}=frameAxes(frame);
    if(view!=='fit-contain'){
      add('visible',H,'×',w,'');
      add('kept','visible','÷',W,'px gốc');
      add('cut',h,'−','kept','px gốc');
      add('cropEdge','cut','÷',2,'px gốc');
    }
    if(view!=='fit-cover'){
      add('ratio',H,'÷',h,'');
      add('scaled',w,'×','ratio','px màn hình');
      add('blank',W,'−','scaled','px màn hình');
      add('padEdge','blank','÷',2,'px màn hình');
    }
  }
  if(m.inset&&view==='border-difference'){
    const {a,b,width}=m.inset;
    add('gross',a,'×',b,'m²');
    add('margin',width,'×',2,'m');
    add('innerA',a,'−','margin','m');
    add('innerB',b,'−','margin','m');
    add('inner','innerA','×','innerB','m²');
    add('border','gross','−','inner','m²');
  }
  const items=view==='sale-sum'?bookings:view==='stock-sum'?lots:undefined;
  if(items){
    items.forEach(([n,p],i)=>add('lot'+i,n,'×',p,'đ'));
    add('total','lot0','+','lot1','đ');
    add('count',items[0][0],'+',items[1][0],view==='sale-sum'?'phòng':m.operations.inventory!.unit);
  }
  if(hotel&&view==='revenue-check'){
    const {capacity,sold,revenue}=hotel;
    add('revpar',revenue,'÷',capacity,'đ');
    add('adr',revenue,'÷',sold,'đ');
    add('fromCapacity','revpar','×',capacity,'đ');
    add('fromSold','adr','×',sold,'đ');
    add('occupancy',sold,'÷',capacity,'');
  }
  if(m.circuit&&view==='series-sum')add('resistance',m.circuit.r1,'+',m.circuit.r2,'Ω');
}
