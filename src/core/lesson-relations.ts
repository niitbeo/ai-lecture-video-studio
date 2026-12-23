import {actionSequence} from './lesson/action-sequence';
import {conclusion,frameAxes} from './lesson/solution';
import {sourceOperations,operationView,operationConflicts} from './lesson-operations';
import {readLessonNumber as number} from './lesson-number';

// Only derive values from an unambiguous source, never from the model's drawing.
export function solvedRelations(raw:string){
  const src=raw.length<=8000?raw.normalize('NFC').replace(/\s+/g,' '):'';
  const unique=(re:RegExp)=>{
    const matches=Array.from(src.matchAll(re));
    return matches.length===1?matches[0]:undefined;
  };
  const ohm=unique(/R[₁1]\s*=\s*([\d.,]+)\s*Ω\s*(?:và|,|;)\s*R[₂2]\s*=\s*([\d.,]+)\s*Ω/giu);
  const voltage=unique(/(?:nguồn|U)\s*(?:=|là|bằng)?\s*([\d.,]+)\s*V\b/giu);
  const [r1,r2,u]=[ohm?.[1],ohm?.[2],voltage?.[1]].map(v=>number(v??''));
  const circuit= /nối tiếp/iu.test(src)&&!/(?:song song|R[₃3]|điện trở trong|không (?:mắc )?nối tiếp)/iu.test(src)&&[r1,r2,u].every(n=>n>0&&Number.isFinite(n))
    ? {r1,r2,u,r:r1+r2,i:u/(r1+r2)}:undefined;
  const slabSize=unique(/dài\s*([\d.,]+)\s*m\b,?\s*(?:và )?rộng\s*([\d.,]+)\s*m\b/giu);
  const thickness=unique(/dày (?:đều )?([\d.,]+)\s*(mm|cm|m)\b/giu);
  const hole=unique(/(?:một|1) lỗ mở xuyên[^.?!]{0,60}?(?:chữ nhật|kích thước)\s*([\d.,]+)\s*m\s*[×x*]\s*([\d.,]+)\s*m\b/giu);
  const [a,b,h,w,d]=[slabSize?.[1],slabSize?.[2],thickness?.[1],hole?.[1],hole?.[2]].map(v=>number(v??''));
  const t=h/(thickness?.[2]==='mm'?1000:thickness?.[2]==='cm'?100:1);
  const area=a*b-w*d;
  const slab=/sàn.*chữ nhật/iu.test(src)&&[a,b,t,w,d].every(n=>n>0&&Number.isFinite(n))&&a>w&&b>d&&/hoàn toàn bên trong/iu.test(src)&&!/(?:thêm|hai|2) lỗ/iu.test(src)
    ?{a,b,t,w,d,area,volume:area*t}:undefined;
  const observations=Array.from(src.matchAll(/\bbài\s+([A-Z])\s+(?:có\s+)?(\d+)\s+(?:lượt tương tác )?trên\s+(\d+)(?!\d|[.,]\d)/giu));
  const rates=observations.map(([,name,x,n])=>({name,x:+x,n:+n,p:100*(+x)/(+n)}));
  const total=rates.reduce((s,v)=>s+v.n,0);
  const pool=/lượt tương tác/iu.test(src)&&/hiển thị/iu.test(src)&&rates.length===2&&rates[0].name!==rates[1].name&&rates.every(o=>o.n>0&&Number.isSafeInteger(o.x)&&Number.isSafeInteger(o.n))
    ?{rates,total,mean:(rates[0].p+rates[1].p)/2,combined:100*(rates[0].x+rates[1].x)/total}:undefined;
  const point=(name:string)=>unique(new RegExp('\\b'+name+'\\s*\\(\\s*(-?\\d+)\\s*[,;]\\s*(-?\\d+)\\s*\\)','gu'));
  const [A,B,C]=['A','B','C'].map(point);
  const base=Number(B?.[1])-Number(A?.[1]),dx=Number(C?.[1])-Number(A?.[1]),dy=Number(C?.[2])-Number(A?.[2]);
  const triangle=A&&B&&C&&A[2]===B[2]&&base>dx&&dx>0&&dy>0&&[base,dx,dy].every(Number.isSafeInteger)
    ?{base,dx,dy,dot:base*dx,squared:dx*dx+dy*dy}:undefined;
  const take=unique(/(?:có|gồm)\s+(\d{1,2})\s+([\p{L}]+)(?:\s+[\p{L}]+){0,3}[.,]\s*[^.?!\d]{0,40}?(?:mượn|bớt|lấy đi|cho đi|bán)\s+(\d{1,2})\s+\2(?!\p{L})/giu);
  const start=Number(take?.[1]),remove=Number(take?.[3]);
  const regroup=/trừ có nhớ/iu.test(src)&&start>=remove&&remove%10>start%10
    ?{start,remove,tens:Math.floor(start/10)-1,ones:start%10+10,unit:take![2]}:undefined;
  const border=unique(/(?:lối đi|viền) rộng (?:đều )?([\d.,]+)\s*m\b/giu);
  const width=number(border?.[1]??'');
  const inset=border&&/chữ nhật/iu.test(src)&&/bên trong/iu.test(src)&&/(?:bốn|4) cạnh/iu.test(src)&&
    width>0&&[a,b].every(n=>Number.isFinite(n)&&n>2*width)?{a,b,width}:undefined;
  return {inset,circuit,slab,pool,triangle,regroup,operations:sourceOperations(src)};
}

type Beat={title:string;narration:string;diagramLabels?:readonly string[]};
export function relationView(source:string,beat:Beat,v=solvedRelations(source)){
  const s=beat.narration;
  const sequence=actionSequence(v,beat);
  if(sequence)return sequence.view;
  const goal=conclusion(source,beat,v);
  if(goal)return goal;
  if(v.inset&&/trùng|chồng/iu.test(s)&&/góc/iu.test(s)&&/cắt|dư|rút ngắn/iu.test(s))return 'border-overlap';
  if(v.circuit){
    if(/công suất|P[₁1]/iu.test(s)&&/P[₂2]|tổng/iu.test(s)&&/\d\s*W\b/u.test(s)&&!/thay|đổi nguồn/iu.test(s)&&
       [v.circuit.i,v.circuit.r1*v.circuit.i**2,v.circuit.r2*v.circuit.i**2].every(n=>Math.abs(n-Number(n.toFixed(6)))<1e-10))return 'series-power';
    if(/điện trở (?:tương đương|toàn mạch)/iu.test(s)&&/cộng|\+/iu.test(s)&&!/dòng|sụt áp|chia/iu.test(s))return 'series-sum';
    if(/U[₁1].+U[₂2]/u.test(s)&&/nhân/u.test(s)&&/dòng điện|\bI (?:bằng|=)/iu.test(s)&&
       [v.circuit.i*v.circuit.r1,v.circuit.i*v.circuit.r2].every(n=>Math.abs(Math.round(n*1000)-n*1000)<1e-7))
      return 'series-voltage';
    if(/không rẽ nhánh|vòng kín|cực dương.*cực âm/iu.test(s)&&!/bằng [\d,.]+ A\b/iu.test(s))return 'series-loop';
    if(/dòng (?:điện|chung)/iu.test(beat.title+' '+s)&&/định luật (?:Ôm|Ohm)/iu.test(s)&&/\d\s*A\b/u.test(s)&&Number.isInteger(v.circuit.i*1000))return 'series-current';
  }
  const operation=operationView(source,beat,v.operations);
  if(operation)return operation;
  if(/song song/iu.test(source)&&!/nối tiếp/iu.test(source)&&/dòng.*qua.*(?:nhánh|R[₁1])/iu.test(beat.title)&&
     /chia.*chia/iu.test(s)&&/điện trở/iu.test(source)&&Array.from(source.matchAll(/\d+(?:[.,]\d+)?\s*Ω/gu)).length===2&&
     Array.from(source.matchAll(/\d+(?:[.,]\d+)?\s*V\b/gu)).length===1)return 'branch-ratios';
  if(v.slab&&/lỗ/iu.test(s)&&/dày/iu.test(s)&&/\?/u.test(s))return 'slab-input';
  if(v.slab&&/diện tích/iu.test(s)&&/milimét|mm\b/iu.test(s)&&!/thể tích/iu.test(s))return 'net-area';
  if(v.slab&&v.operations.extra&&/dự phòng/iu.test(s)&&/lượng đặt/iu.test(s))return /kiểm chứng|kiểm tra ngược/iu.test(s)?'reserve-check':'reserve-total';
  if(v.slab&&/khối đặc|sàn đặc|hiệu (?:hai )?thể tích|trừ.*thể tích.*lỗ/iu.test(s)&&/khối|m³/iu.test(s)&&/trừ/iu.test(s))return 'volume-difference';
  if(v.slab&&/thể tích/iu.test(s)&&/nhân|×/iu.test(s)&&!/dự trù|dự phòng|trước khi nhân/iu.test(s))return 'slab-volume';
  if(v.pool){
    if(/góp/iu.test(s)&&/mẫu số/iu.test(s)&&/hiển thị/iu.test(s)&&/tương tác/iu.test(s)&&
       v.pool.rates.every(o=>o.x>0&&s.includes(String(o.x))&&s.includes(String(o.n))))return 'rate-shares';
    if(v.pool.rates.every(o=>s.includes(String(o.x))&&s.includes(String(o.n)))&&
       /hiển thị/iu.test(s)&&!/chia|%|gộp|trung bình/iu.test(s))return 'rate-input';
    if(/kiểm|đối chiếu/iu.test(beat.title+' '+s)&&/nhân|×/iu.test(s)&&/hiển thị/iu.test(s)&&/người/iu.test(s))return 'rate-check';
    // The final operation decides the visual, even when the narration also
    // derives both individual ratios. A divisor starting with 2 is not "2".
    if(/trung bình cộng/iu.test(s)&&/chia (?:2(?![\d.,]\d|\d)|hai\b)/iu.test(s))return 'equal-weights';
    if(/gộp/iu.test(s)&&/chia/iu.test(s)&&/trung bình cộng/iu.test(s))return 'pooled-total';
    if(/từng bài|mẫu số riêng/iu.test(beat.title+' '+s)&&/chia/iu.test(s)&&!/gộp/iu.test(s))return 'separate-rates';
    if(/góp/iu.test(s)&&/cộng|tổng/iu.test(s))return 'pooled-contributions';
  }
  if(v.triangle&&/tích vô hướng/iu.test(s)&&/\bAC\b/.test(s)&&/\bAB\b/.test(s)&&/\bCH\b/.test(s))return 'vector-dot';
  if(v.regroup){
    const {start,remove}=v.regroup;
    if(/gộp|cộng lại|ghép lại|hợp lại/iu.test(s)&&/kiểm|đối chiếu|ban đầu|cân bằng/iu.test(beat.title+' '+s)&&
       [start,remove,start-remove].every(n=>new RegExp('\\b'+n+'\\b').test(s)))return 'recombine';
    if(/đặt tính|thẳng cột/iu.test(beat.title+' '+s)&&/trừ|bớt/iu.test(s)&&!/phép cộng/iu.test(beat.title))return 'column-subtraction';
    if(/(?:tháo|đổi|tách|mở).*chục/iu.test(s)&&/que (?:rời|lẻ)/iu.test(s)&&!/đặt tính/iu.test(s))return 'exchange-ten';
    if(/còn|trừ|bớt|giảm/iu.test(s)&&s.includes('?')&&s.includes(String(start))&&s.includes(String(remove))&&!/bó chục/iu.test(s))return 'take-away';
    if(/đặt (?:tính|.*thẳng hàng)/iu.test(s)&&/trừ/iu.test(s))return 'column-subtraction';
    if(/kiểm (tra|chứng)/iu.test(s)&&/cộng/iu.test(s)&&s.includes(String(start-remove))&&s.includes(String(remove)))return 'reverse-sum';
    if(/bó chục/iu.test(s)&&/que (?:lẻ|rời)/iu.test(s)&&/bớt|trừ/iu.test(s)&&!s.includes('?')&&s.includes(String(start-remove)))return 'remove-rods';
  }
  if(/so sánh hơn/iu.test(source)&&beat.diagramLabels?.length===3&&beat.diagramLabels.every(str=>
    str.length<60&&/^[A-Za-zÀ-ỹ ]+ (?:is|are|am) [a-z]+er than [A-Za-zÀ-ỹ ]+[.!]?$/.test(str)&&s.includes(str)))return 'comparatives';
  if(/bậc (?:dinh dưỡng|tiêu thụ)/iu.test(source)&&/không phải hằng số/iu.test(s)&&/giả định/iu.test(s)&&
    (s.match(/\d+(?:[,.]\d+)?%/gu)??[]).length===2&&/thứ nhất.+thứ hai/iu.test(s)&&/mất nhiệt/iu.test(s))return 'transfer-assumptions';
  if(/báo.+dựa vào sổ/iu.test(source)&&/cùng gốc.*không độc lập|phụ thuộc.*độc lập/iu.test(s)&&/báo.+(?:dựa vào|dẫn) sổ/iu.test(s)&&
    (s.match(/\b\d{4}\b/g)??[]).length===2)return 'source-dependence';
}

export function relationConflicts(source:string,lines:readonly string[]){
  const {circuit,slab,pool,triangle,regroup,operations,inset}=solvedRelations(source);
  const errors=new Set<string>(operationConflicts(source,lines));
  for(const line of lines){
    // A component at the end of a sum is not the subject of the claim.
    const check=(re:RegExp,want:number,label:string)=>{
      for(const m of line.matchAll(re)){
        if(/(?:sai|nhầm|không phải)\s*[:—-]?\s*$/iu.test(line.slice(0,m.index)))continue;
        if(/(?:[+\-−×÷*/]|\s(?:cộng|trừ|nhân|chia))\s*$/iu.test(line.slice(0,m.index)))continue;
        if(Math.abs(number(m[1])-want)>1e-8*Math.max(1,Math.abs(want)))errors.add('Kiểm tra lại '+label+' theo dữ kiện nguồn.');
      }
    };
    if(/mạch|điện trở/iu.test(source)&&/nguồn/iu.test(source)){
      for(const m of line.matchAll(/(?:dùng\s+)?dây(?: dẫn)?(?: lý tưởng)?\s+(?:nối|nối tắt|nối liền) trực tiếp (?:hai|2) cực (?:của )?nguồn/giu)){
        if(!/(?:không|tránh|cấm|không được|sai[:：]?)\s*$/iu.test(line.slice(0,m.index))&&!/ngắn mạch|đoản mạch|nối tắt|nếu |giả sử/iu.test(line))
          errors.add('Dây nối trực tiếp hai cực nguồn tạo đường nối tắt. Xác định hai nút của từng tải.');
      }
    }
    if(circuit){
      const pair=/U([₁1₂2])\s*(?:\+|cộng)\s*U([₁1₂2])\s*(?:=|là|bằng)\s*(\d+(?:[.,]\d+)?\s*V?(?:\s*\+\s*\d+(?:[.,]\d+)?\s*V)?(?:\s*=\s*\d+(?:[.,]\d+)?\s*V\b)?)/giu;
      for(const m of line.matchAll(pair)){
        if(/(?:sai|nhầm|không phải)\s*[:—-]?\s*$/iu.test(line.slice(0,m.index)))continue;
        const drop=(sub:string)=>circuit.i*(/[₁1]/u.test(sub)?circuit.r1:circuit.r2);
        const expected=drop(m[1])+drop(m[2]);
        for(const value of m[3].split('=')){
          const term=/^\s*(\d+(?:[.,]\d+)?)\s*V?\s*(?:[+]\s*(\d+(?:[.,]\d+)?)\s*V\b|V\b)/iu.exec(value);
          if(!term)continue;
          if(term[2]&&(Math.abs(number(term[1])-drop(m[1]))>1e-8||Math.abs(number(term[2])-drop(m[2]))>1e-8))
            errors.add('Kiểm tra lại sụt áp từng điện trở trong biểu thức.');
          if(Math.abs(number(term[1])+number(term[2]??'0')-expected)>1e-8)
            errors.add('Kiểm tra lại tổng sụt áp theo dữ kiện nguồn.');
        }
      }
      for(const [sub,r] of [['₁1',circuit.r1],['₂2',circuit.r2]] as const){
        check(new RegExp('P['+sub+']\\s*(?:=|là|bằng)\\s*([\\d.,]+)\\s*W\\b','gu'),circuit.i**2*r,'công suất từng điện trở');
        check(new RegExp('U['+sub+']\\s*(?:=|là|bằng)\\s*([\\d.,]+)\\s*V\\b','gu'),circuit.i*r,'sụt áp từng điện trở');
      }
      if(Number.isInteger(circuit.i*1000))check(/(?:\bI[₁₂12]?|dòng điện(?: qua R[₁₂12])?)\s*(?:đều )?(?:=|là|bằng)\s*([\d.,]+)\s*A\b/gu,circuit.i,'dòng điện nối tiếp');
      check(/(?:\bR|điện trở toàn mạch)\s*(?:=|là|bằng)\s*([\d.,]+)\s*Ω/giu,circuit.r,'tổng điện trở');
    }
    if(operations.diagonal){
      check(/\bAC\s*(?:=|là|bằng|:)\s*([\d.,]+)\s*cm\b/gu,operations.diagonal.base,'đường chéo đáy');
    }
    if(operations.bookings&&operations.roomNames){
      for(const [i,[count,cost]] of operations.bookings.entries()){
        const name=operations.roomNames[i];
        // Room names come from letters and spaces in the source, not a prompt expression.
        if(!name||!/^[\p{L} ]+$/u.test(name))continue;
        check(new RegExp('(\\d+) phòng '+name+'(?!\\p{L})','giu'),count,'số phòng '+name);
        check(new RegExp('phòng '+name+' (?:giá|mỗi phòng) ([\\d.,]+) (?:đồng|đ)','giu'),cost,'giá phòng '+name);
      }
    }
    if(inset){
      const {a,b,width}=inset;
      check(/diện tích (?:lối đi|viền)\s*(?:đúng|bằng|là|=)\s*([\d.,]+)\s*m²/giu,a*b-(a-2*width)*(b-2*width),'diện tích viền');
    }
    if(operations.frame&&/trùng tâm|cắt giữa|căn giữa|ở giữa/iu.test(source)){
      const {cover:[w,h,W,H]}=frameAxes(operations.frame);
      check(/mỗi (?:mép|bên) (?:mất|cắt) ([\d.,]+) (?:px|pixel) gốc/giu,(h-H*w/W)/2,'dải cắt ảnh gốc');
      check(/mỗi (?:mép|bên) (?:trống )?([\d.,]+) (?:px|pixel) màn hình/giu,(W-w*H/h)/2,'dải trống màn hình');
    }
    if(pool){
      check(/t[ỉỷ] lệ gộp\s*(?:=|là|bằng|:|đạt)\s*([\d.,]+)\s*%/giu,pool.combined,'tỷ lệ gộp');
      check(/trung bình cộng(?: hai tỷ lệ)?\s*(?:=|là|bằng|:|đạt)\s*([\d.,]+)\s*%/giu,pool.mean,'trung bình cộng');
    }
    if(slab&&operations.extra){
      check(/lượng đặt\s*(?:=|là|bằng|đúng|:)\s*([\d.,]+)\s*(?:m³|mét khối)/giu,slab.volume*(1+operations.extra/100),'lượng đặt có dự phòng');
      check(/(?:dự phòng|phần tăng thêm)\s*(?:=|là|bằng|:)\s*([\d.,]+)\s*(?:m³|mét khối)/giu,slab.volume*operations.extra/100,'thể tích dự phòng');
    }
    if(slab){
      check(/diện tích(?: sàn)? thuần\s*(?:=|là|bằng|được|:)\s*([\d.,]+)\s*m²/giu,slab.area,'diện tích sàn thuần');
      check(/(?:chiều )?dày(?: đều)?\s*(?:\d+(?:[.,]\d+)?\s*(?:mm|cm)\s*(?:về|=|là|bằng|thành|ra)\s*)?([\d.,]+)\s*m(?![a-z²³])/giu,slab.t,'chiều dày quy đổi');
    }
    if(slab)check(/thể tích(?: bê tông)? thuần\s*(?:=|là|bằng|:)\s*([\d.,]+)\s*(?:m³|mét khối)/giu,slab.volume,'thể tích thuần');
    if(triangle&&/AB/iu.test(line)&&/AC/iu.test(line))check(/tích vô hướng\s*(?:=|là|bằng|:)\s*(-?\d+)(?!\d|[,.]\d)/giu,triangle.dot,'tích vô hướng AB và AC');
    if(regroup&&!/sai|nhầm|không phải|[?]/iu.test(line)){
      for(const [,a,b,c] of line.matchAll(/(\d+)\s*(?:bó|chục|que)?\s*(?:trừ|−)\s*(\d+)\s*(?:bó|chục|que)?\s*(?:còn|bằng|=|được)\s*(\d+)/giu)){
        if(+a- +b!==+c)errors.add('Kết quả trừ không khớp số lượng đã lấy.');
      }
    }
    if(regroup&&/(?:đổi|tháo|tách|mở).*chục/iu.test(line)){
      check(/(?:còn|thành)\s+(\d+)\s+bó chục/giu,regroup.tens,'số bó chục sau khi đổi');
      check(/(?:còn|thành)\s+\d+\s+bó chục\s+và\s+(\d+)\s+que (?:rời|lẻ)/giu,regroup.ones,'số đơn vị sau khi đổi');
    }
  }
  return [...errors];
}
