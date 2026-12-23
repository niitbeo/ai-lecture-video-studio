import {readLessonNumber as read} from './lesson-number';

// Extract only closed problems. No inference from scene numbers, model labels
// or previous solutions. More than one matching setup is ambiguous.
function one(s:string,re:RegExp){
  const ms=Array.from(s.matchAll(re));
  return ms.length===1?ms[0]:undefined;
}
export function sourceOperations(raw:string){
  const s=raw.length<=8000?raw.normalize('NFC').replace(/\s+/g,' '):'';
  const image=one(s,/ảnh (?:gốc|nguồn)\s*(\d+) *[×x] *(\d+) *px[,; ]+khung\s*(\d+) *[×x] *(\d+) *px/giu);
  const frame=image&&image.slice(1).every(x=>+x>0&&+x<100000)?image.slice(1).map(Number):undefined;
  const box=one(s,/AB *= *(\d+) *cm[,; ]+BC *= *(\d+) *cm[,; ]+(?:chiều cao )?AA[′'] *= *(\d+) *cm/giu);
  const diagonal=box&&/hộp chữ nhật/iu.test(s)&&box.slice(1).every(x=>+x>0&&+x<1000)?
    {base:Math.hypot(+box[1],+box[2]),height:+box[3],direct:Math.hypot(+box[1],+box[2],+box[3])}:undefined;
  const stock=one(s,/tồn đầu (\d+) ([\p{L}]+)[^\d]{0,30}giá ([\d.,]+) đồng[^.!?]{0,22}[.,;] nhập(?: thêm)? (\d+) \2[^\d]{0,25}giá ([\d.,]+) đồng(?: mỗi [\p{L}]+)?[.,;] (?:sau đó )?xuất (\d+) \2/giu);
  const inventory=(()=>{
    if(!stock||!/bình quân gia quyền/iu.test(s)||!/không có biến động khác/iu.test(s))return;
    const opening=+stock[1]*read(stock[3]),incoming=+stock[4]*read(stock[5]);
    const count=+stock[1]+ +stock[4],price=(opening+incoming)/count,issued=price*+stock[6];
    if(+stock[6]>count||![opening,incoming,issued,price].every(n=>Number.isSafeInteger(n)&&n>0))return;
    return {unit:stock[2],issueCount:+stock[6],opening,incoming,issued,price,closing:opening+incoming-issued};
  })();
  const rooms=one(s,/(\d+) phòng (?:sẵn bán|khả dụng)/giu);
  const sales=Array.from(s.matchAll(/(\d+) phòng [\p{L} ]{1,30}giá ([\d.,]+) đồng/giu));
  const hotel=(()=>{
    if(!rooms||!sales.length||!/một đêm/iu.test(s)||/giảm giá|phụ thu|hoàn tiền/iu.test(s))return;
    const capacity=+rooms[1],sold=sales.reduce((n,m)=>n+ +m[1],0);
    const revenue=sales.reduce((n,m)=>n+ +m[1]*read(m[2]),0);
    if(sold>capacity||!sold||!Number.isSafeInteger(revenue)||revenue<=0)return;
    return {capacity,sold,revenue,revpar:revenue/capacity,adr:revenue/sold};
  })();
  const path=one(s,/x *= *(-?\d+) *m lúc t *= *0[,; ]+[^.]{0,40}sang phải [^.]{0,30}?(\d+) *m\/s trong (\d+) *s, dừng (\d+) *s,[^.]{0,48}sang trái [^.]{0,30}?(\d+) *m\/s trong (\d+) *s/giu);
  const motion=(()=>{
    if(!path||!/chiều dương sang phải/iu.test(s)||!path.slice(2).every(x=>+x>0&&+x<1000))return;
    const [start,right,t1,wait,left,last]=path.slice(1).map(Number);
    const first=right*t1,back=left*last,peak=start+first,end=peak-back;
    return {start,peak,end,t1,t2:t1+wait,t:t1+wait+last,distance:first+back,delta:first-back};
  })();
  const cross=one(s,/\b([A-Z])([a-z])\s*(?:×|với|x)\s*(?:cây )?\2\2\b/gu);
  const testCross=cross&&cross[1].toLowerCase()===cross[2]&&/trội hoàn toàn/iu.test(s)&&/xác suất bằng nhau/iu.test(s)?
    {dominant:cross[1],recessive:cross[2]}:undefined;
  const deque=(()=>{
    if(!/deque/iu.test(s)||!/ban đầu rỗng/iu.test(s)||/appendleft|extend|rotate|remove|\.pop\(/iu.test(s))return;
    const ops=[...s.matchAll(/\b(?:append\(['"]([A-Za-z0-9]{1,3})['"]\)|popleft\(\))/g)];
    if(!ops.length||ops.length>8||ops.length!==(s.match(/\b(?:append|popleft)\s*\(/gu)??[]).length)return;
    const queue:string[]=[],out:string[]=[],trace=[];
    for(const m of ops){
      if(m[1])queue.push(m[1]);
      else if(!queue.length)return;
      else out.push(queue.shift()!);
      trace.push({call:m[0],queue:[...queue],out:[...out]});
    }
    return {trace,queue,out};
  })();
  const lots=inventory&&stock?[[+stock[1],read(stock[3])],[+stock[4],read(stock[5])]]:undefined;
  const roomNames=hotel?sales.map(m=>m[0].slice(m[1].length+' phòng '.length,m[0].lastIndexOf(' giá ')).trim()):undefined;
  const bookings=hotel&&sales.length===2?sales.map(m=>[+m[1],read(m[2])]):undefined;
  const years=[...s.matchAll(/\b(\d{4})\b/gu)].map(m=>+m[1]);
  const chronology=/năm|sử liệu/iu.test(s)&&years.length===3&&years.every((n,i)=>n>=1000&&(!i||years[i-1]<n))?years:undefined;
  const surcharge=one(s,/dự phòng(?: thêm)? ([\d.,]+)\s*% trên thể tích thuần/giu);
  const rate=surcharge?read(surcharge[1]):NaN;
  const extra=rate>0&&rate<=100?rate:undefined;
  const traits=one(s,/([A-Z]) quy định (?:hoa )?([\p{L}]+) trội hoàn toàn so với ([a-z]) (?:hoa )?([\p{L}]+)/gu);
  const phenotype=testCross&&traits&&traits[1]===testCross.dominant&&traits[3]===testCross.recessive
    ? [traits[2],traits[4]]:undefined;
  const event=one(s,/(?:trong|với) (một|hai|ba|bốn|năm|\d+) cây(?: con)? có đúng (một|hai|ba|bốn|năm|\d+) cây (?:hoa )?([\p{L}]+)/giu);
  const integer=(x:string)=>Number(x)||['','một','hai','ba','bốn','năm'].indexOf(x.toLowerCase());
  const trials=(()=>{
    if(!testCross||!phenotype||!event||!phenotype.includes(event[3])||!/độc lập/iu.test(s)||/không độc lập/iu.test(s))return;
    const n=integer(event[1]),k=integer(event[2]);
    if(!(n>0&&n<=16&&k>=0&&k<=n))return;
    let ways=1;
    for(let i=1;i<=k;i++)ways=ways*(n-i+1)/i;
    return {n,k,ways,total:2**n,trait:event[3]};
  })();
  const beverage=one(s,/doanh thu đồ uống ([\d.,]+) đồng/giu);
  const separate=beverage&&hotel?read(beverage[1]):undefined;
  const ratio=one(s,/t[ỷỉ] lệ\s*1\s*[:/]\s*(\d+)/giu);
  const denominator=ratio&&+ratio[1]>0?+ratio[1]:undefined;
  return {denominator,separate,roomNames,baseEdges:diagonal&&box?[+box[1],+box[2]]:undefined,phenotype,trials,frame,diagonal,inventory,hotel,motion,testCross,deque,lots,bookings,chronology,extra};
}
type Op=ReturnType<typeof sourceOperations>;
export function operationView(source:string,b:{title:string;narration:string},v:Op){
  const s=b.title+' '+b.narration;
  // A conclusion often contains all its intermediate operations. Resolve the
  // requested conclusion first, retaining the intermediate steps for its renderer.
  if(v.inventory&&!/kiểm (tra|chứng)|đối chiếu|góp|xen kẽ/iu.test(s)&&/bình quân|gia quyền|đơn giá/iu.test(s)&&/chia|÷/iu.test(b.narration)&&
     !/sai|nhầm|so sánh/iu.test(s)&&/tổng|gia quyền|bình quân/iu.test(s))return 'weighted-price';
  if(v.hotel&&/ADR/iu.test(s)&&/revpar/iu.test(s)&&/chia|mẫu số/iu.test(s)&&
    !/hai cách|cách hai|nhân ADR|kiểm (?:tra|chứng)/iu.test(s))return 'room-ratios';
  if(v.motion&&/quãng đường/iu.test(s)&&/độ dời/iu.test(s)&&/trừ|−/iu.test(s)&&/cộng|\+/iu.test(s)&&
    !/trung bình|đồ thị/iu.test(s))return 'motion-totals';
  if(v.testCross&&v.trials&&/xác suất/iu.test(s)&&/đúng|chính xác/iu.test(s)&&!/phân bố|phân phối|không gian|\?/iu.test(s)&&/tính|bao nhiêu|nhân|kết quả/iu.test(s))return 'event-probability';
  if(v.frame&&!/\?|kiểm (chứng|tra)/iu.test(s)&&/cắt/iu.test(s)&&/trống/iu.test(s)&&/phần|%/iu.test(s)&&v.frame[0]*v.frame[3]!==v.frame[1]*v.frame[2])return 'fit-loss';
  if(v.diagonal&&/vuông tại C|vuông góc AC|CC[′']\s*⊥\s*AC/u.test(s)&&/căn|pythagore|bình phương/iu.test(s)&&Number.isInteger(v.diagonal.direct)&&Number.isInteger(v.diagonal.base))return 'right-section';
  if(v.lots&&/tồn đầu/iu.test(s)&&/nhập/iu.test(s)&&/xuất/iu.test(s)&&!/nhân|×|đơn giá bình quân|bằng|kiểm|tồn cuối|FIFO/iu.test(s))return 'stock-input';
  if(v.lots&&/tồn đầu/iu.test(s)&&/nhập/iu.test(s)&&/gộp|tổng/iu.test(s)&&/nhân|×/iu.test(s))return 'stock-sum';
  if(v.bookings&&/doanh thu phòng/iu.test(s)&&(s.match(/nhân|×/giu)??[]).length>=2)return 'sale-sum';
  if(v.hotel&&/ADR/iu.test(s)&&/revpar/iu.test(s)&&/hai cách|cách hai/iu.test(s))return 'room-dual';
  if(v.hotel&&/ADR/iu.test(b.title)&&!/revpar/iu.test(s)&&/chia/iu.test(s))return 'sold-average';
  if(v.chronology&&/nguồn độc lập/iu.test(s)&&/biên bản lễ/iu.test(s)&&/quyết định mở cửa/iu.test(s)&&/sổ chi/iu.test(s))return 'source-verification';
  if(v.chronology&&/theo năm|trục thời gian|khoảng cách/iu.test(s)&&v.chronology.every(year=>s.includes(String(year))))return 'year-deltas';
  if(v.deque){
    if(/chạy thử|truy vết.*deque/iu.test(b.title)&&/python/iu.test(s))return 'deque-trace';
    if((/thứ tự vào/iu.test(s)&&/thứ tự ra/iu.test(s)||/kiểm (?:tra|chứng).*FIFO/iu.test(s)&&/thứ tự/iu.test(s))&&/đến khi rỗng/iu.test(source))return 'queue-order';
    if(/IndexError/iu.test(s)&&/popleft/iu.test(s)&&/đến khi rỗng/iu.test(source)&&v.deque.queue.length===2)return 'queue-drain';
    if(/append|thêm/iu.test(s)&&/popleft/iu.test(s)){
      const blocks=queueBlocks(v.deque);
      if(!blocks.length)return;
      const hit=blocks.filter(block=>block.length===3&&block.slice(0,-1).every(t=>new RegExp('\\b'+t.queue.at(-1)+'\\b').test(s)));
      if(hit.length===1&&blocks.length<=2)return hit[0]===blocks[0]?'queue-start':'queue-continue';
    }
  }
  if(/so sánh hơn/iu.test(source)&&/than/iu.test(source)){
    if(comparativeCorrection(source,b.narration))return 'remove-double-comparative';
    if(agreementPair(s))return 'agreement-shift';
    if(wrongComparisons(s).length===2&&/bỏ|không/iu.test(s))return 'comparative-repair';
    if(/chủ ngữ/iu.test(s)&&/than/iu.test(s)&&regularComparisons(source,s).length===3)return 'comparative-form';
  }
  if(v.frame&&/hệ số/iu.test(s)&&/rộng/iu.test(s)&&/cao/iu.test(s))return 'fit-factors';
  if(v.diagonal&&/gấp khúc/iu.test(s)&&/ngắn hơn|chênh lệch|dài hơn/iu.test(s)&&
    [v.diagonal.base,v.diagonal.direct].every(Number.isInteger))return 'path-comparison';
  if(v.inventory&&/chữ T|sổ cái/iu.test(s)&&/nợ/iu.test(s)&&/có/iu.test(s))return 'inventory-account';
  if(v.hotel&&/RevPAR/iu.test(s)&&Number.isInteger(v.hotel.revpar)){
    if(/nhân ngược|nhân ADR/iu.test(s))return 'room-check';
    if(/chia \d+ phòng/iu.test(s)&&/trống/iu.test(s))return 'room-share';
  }
  if(v.motion){
    if(/v\(t\)|đồ thị vận tốc/iu.test(s)&&/độ dời|quãng đường|delta t/iu.test(s))return 'velocity-area';
    if(/chiều dương/iu.test(s)&&/dừng/iu.test(s)&&/m\/s/iu.test(s)&&!/trung bình/iu.test(s))return 'motion-input';
    if(/tốc độ/iu.test(s)&&/vận tốc/iu.test(s)&&/trung bình/iu.test(s)&&/chia|÷/iu.test(s)&&!/kiểm tra ngược|kiểm chứng/iu.test(s))return 'motion-averages';
    if(/đồ thị|tọa độ|x\(t\)|vị trí theo/iu.test(s)&&/thời gian/iu.test(s)&&/vị trí|tọa độ/iu.test(s))return 'motion-segments';
    if(/kiểm (tra|chứng|lại)/iu.test(s)&&/nhân/iu.test(s)&&/m\/s/iu.test(s))return 'motion-check';
  }
  if(v.testCross){
    if(/punnett|bảng lai/iu.test(s)&&/kiểu gen/iu.test(s))return 'test-cross';
    if(/(?:ba|3) cây/iu.test(source)&&/độc lập/iu.test(source)&&/3\/8|phần tám/iu.test(s)&&/kiểm (tra|chứng)/iu.test(s))return 'three-trials';
  }

  if(/so sánh hơn/iu.test(source)&&/tính từ|light|cheap/iu.test(s)&&comparisonExamples(b.narration).length===2)return 'comparison-examples';
}
export function queueBlocks(q:NonNullable<Op['deque']>){
  const result:typeof q.trace[]=[];
  let start=0;
  q.trace.forEach((t,i)=>{if(t.call==='popleft()'){result.push(q.trace.slice(start,i+1));start=i+1;}});
  return result;
}
export function agreementPair(s:string){
  const m=/\b(A ([a-z]+)),? dùng is,? bỏ more,? giữ ([a-z]+er) than[. ]+.*số nhiều ([A-Z][a-z]+),? đổi is thành are/u.exec(s);
  if(m&&m[4].toLowerCase()===m[2]+'s')return {single:m[1],plural:m[4],adj:m[3]};
}
export function regularComparisons(source:string,s:string){
  return [...new Set([...source.matchAll(/\b([a-z]{3,12})\b/g)].map(m=>m[1]))]
    .filter(word=>new RegExp('\\b'+word+'er\\b').test(s)&&new RegExp('\\b'+word+'\\b').test(s));
}
export function wrongComparisons(s:string){
  return Array.from(s.matchAll(/\bmore ([a-z]+er)\b/g),m=>m[1]).filter(w=>s.includes('thành '+w)||s.includes('→ '+w));
}
export function comparativeCorrection(source:string,s:string){
  const words=[...new Set([...s.matchAll(/\bmore ([a-z]+er)\b/gu)].map(m=>m[1]))];
  if(words.length!==1||!/bỏ more|loại more/iu.test(s)||s.includes('?'))return;
  const word=words[0],root=word.slice(0,-2);
  if(new RegExp('\\b'+root+'\\b').test(source)&&new RegExp('\\b'+word+'\\b').test(s.replaceAll('more '+word,'')))return word;
}
export function comparisonExamples(s:string){
  return [...s.matchAll(/\b([A-Z][A-Za-z ]{0,20} (?:is|are) [a-z]+er) than ([a-zA-Z ]{1,24})(?=[.!?:])/gu)];
}
export function operationConflicts(source:string,lines:readonly string[]){
  const v=sourceOperations(source),problems=new Set<string>();
  const derivative=/sổ mượn/iu.test(source)&&/báo[^.!?]{0,55}(?:dựa vào|dẫn lại|trích từ)[^.!?]{0,40}sổ/iu.test(source)
    &&/khánh thành/iu.test(source)&&!/biên bản khánh thành[^.!?]{0,25}ngày \d/iu.test(source);
  for(const s of lines){
    if(derivative)for(const clause of s.split(/[.!?;\n]/u)){
      if(/khánh thành(?: (?:vào|ngày|năm|là|diễn ra)){0,4}\s+\d|(?:ngày|năm) [\d/]+ (?:là )?(?:ngày |năm )?(?:lễ )?khánh thành/iu.test(clause)&&
        !/theo báo|báo .*?(?:gọi|cho rằng|nêu|ghi|viết)|do báo|chưa|không|giả thuyết|có phải|liệu |cần xác minh/iu.test(clause))
        problems.add('Sổ mượn chỉ ghi nhận lượt mượn. Phải quy nhận định về ngày hoặc năm khánh thành cho bài báo và nêu giới hạn chứng cứ.');
    }
    if(/ví dụ sai|sai[: ]|nhầm|không phải|\?/iu.test(s))continue;
    function check(re:RegExp,n:number,what:string){
      for(const m of s.matchAll(re)){
        const a=read(m[1]);
        if(!Number.isFinite(a)||Math.abs(a-n)>(Number.isInteger(n)?1e-9:0.5*10**-(m[1].split(',')[1]?.length??0)+1e-9))
          problems.add(what+' không khớp dữ kiện. Kiểm tra lại phép tính và đơn vị.');
      }
    }
    if(v.inventory){
      check(/đơn giá bình quân\s*(?:là|bằng|=|:)\s*([\d.,]+)\s*(?:đồng|đ)/giu,v.inventory.price,'Đơn giá bình quân');
      check(/(?:dư cuối bên nợ|trị giá tồn cuối)\s*(?:còn|là|=|:)?\s*([\d.,]+) đồng/giu,v.inventory.closing,'Giá trị tồn');
      check(/(?:trị giá xuất|ghi xuất)\s*(?:là|=|:)?\s*([\d.,]+) đồng/giu,v.inventory.issued,'Giá trị xuất');
    }
    if(v.hotel){
      check(/RevPAR\s*(?:là|=|:|đạt|vẫn đúng)\s*([\d.,]+)\s*(?:đồng|đ)(?!\p{L})/giu,v.hotel.revpar,'RevPAR');
      check(/ADR\s*(?:là|=|:|đạt)\s*([\d.,]+)\s*đồng/giu,v.hotel.adr,'ADR');
    }
    if(v.motion){
      check(/quãng đường\s*(?:là|=|:|bằng)\s*([\d.,]+)\s*m(?!\/)/giu,v.motion.distance,'Quãng đường');
      check(/độ dời\s*(?:là|=|:|bằng)\s*([+−-]?[\d.,]+)\s*m(?!\/)/giu,v.motion.delta,'Độ dời');
    }
    if(v.diagonal)check(/AC[′']\s*(?:là|=|:|bằng)\s*([\d.,]+)\s*cm/gu,v.diagonal.direct,'Đường chéo');
    if(v.deque&&/chạy thử|kết quả dự kiến/iu.test(s)){
      const m=/lấy ra ([A-Za-z0-9]+(?:, [A-Za-z0-9]+)*)[;.]/u.exec(s);
      if(m&&m[1]!==v.deque.out.join(', '))problems.add('Thứ tự lấy ra không đúng vết chạy hàng đợi.');
    }
  }
  return [...problems];
}
