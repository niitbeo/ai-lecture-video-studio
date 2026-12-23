import type {solvedRelations} from '../lesson-relations';
import {queueBlocks} from '../lesson-operations';

type Model=ReturnType<typeof solvedRelations>;
type Speech={narration:string; title:string};
export type Action={name:string; result:string; cue:RegExp};
export type Sequence={view:string; actions:Action[]; layout:'balance'|'trace'|'equation'|'compare'|'timeline'};
const n=(v:number)=>v.toLocaleString('vi-VN',{useGrouping:false,maximumFractionDigits:6});
const money=(v:number)=>v.toLocaleString('vi-VN',{maximumFractionDigits:0});
const row=(name:string,result:string,cue:RegExp):Action=>({name,result,cue});
const sequence=(view:string,layout:Sequence['layout'],...actions:Action[]):Sequence=>({view,layout,actions});

// Resolve compound explanations before selecting a single technique.
// Only the source model supplies operands. The speech selects operations
// and their order, never drawing coordinates or precomputed answers.
export function actionSequence(m:Model,beat:Speech):Sequence|undefined{
  const s=beat.narration;
  const {hotel,bookings,roomNames,separate,inventory,deque,denominator,motion,chronology,trials}=m.operations;
  const {baseEdges,diagonal}=m.operations;
  if(diagonal&&baseEdges&&/AC[′’']/iu.test(s)&&/BC/u.test(s)&&/gấp khúc/iu.test(s)&&
     (s.match(/trừ|−/giu)??[]).length>=3&&/kiểm|khớp|ngược/iu.test(beat.title+' '+s)&&
     [diagonal.base,diagonal.direct].every(Number.isInteger)){
    const [ab,bc]=baseEdges;
    const {base,height,direct}=diagonal;
    return sequence('diagonal-check','equation',
      row('AC² = AC′² − CC′²',direct**2+' − '+height**2+' = '+base**2+' cm²',/AC[′’']/iu),
      row('AC = '+base+' cm · BC² = AC² − AB²',base**2+' − '+ab**2+' = '+bc**2+' cm²',/tiếp|BC/iu),
      row('BC = '+bc+' cm · Kiểm tra đường gấp khúc',(base+height)+' − '+height+' = '+base+' cm',/gấp khúc/iu));
  }
  if(m.inset&&denominator&&/kiểm (tra|chứng)|kiểm ngược/iu.test(s)&&/bình phương|cm²/iu.test(s)&&/lối|viền/iu.test(s)&&/cm(?!²).+cm(?!²)/iu.test(s)){
    const {a,b,width}=m.inset;
    const inner=(a-2*width)*(b-2*width),scale=100/denominator;
    if([a*scale,b*scale,a*b*scale**2].every(x=>Math.abs(x-Number(x.toFixed(5)))<1e-8))
      return sequence('scale-area-check','trace',
        row('Dài · rộng trên giấy',n(a*scale)+' × '+n(b*scale)+' cm',/cm|giấy/iu),
        row('Diện tích × '+denominator+'²',n(a*b*scale**2)+' cm² → '+n(a*b)+' m²',/bình phương|cm²/iu),
        row('Trong + viền',n(inner)+' + '+n(a*b-inner)+' = '+n(a*b)+' m²',/cộng|viền|lối đi/iu));
  }
  if(inventory&&/xuất/iu.test(s)&&/tồn cuối/iu.test(s)&&/tồn đầu/iu.test(s)&&/khớp|cân|lệch|đối chiếu/iu.test(s)){
    const {issued,closing,opening,incoming}=inventory;
    return sequence('inventory-reconcile','balance',
      row('Xuất + tồn cuối',money(issued)+' + '+money(closing)+' = '+money(issued+closing)+' đ',/xuất/iu),
      row('Tồn đầu + nhập',money(opening)+' + '+money(incoming)+' = '+money(opening+incoming)+' đ',/tồn đầu/iu),
      row('Chênh lệch · '+money(opening+incoming-issued-closing)+' đ','Bình quân gia quyền theo số lượng',/lệch|gia quyền/iu));
  }
  if(hotel&&bookings&&separate!=null&&/đồ uống/iu.test(s)){
    const {capacity,sold,revenue,adr,revpar}=hotel;
    if(/nhân|×/iu.test(s)&&/RevPAR/iu.test(s)&&/ADR/iu.test(s)&&/tách|riêng/iu.test(s)&&Number.isInteger(revpar))
      return sequence('room-reconcile','equation',
        row('RevPAR × '+capacity+' phòng',money(revpar)+' × '+capacity+' = '+money(revenue)+' đ',/nhân|×/iu),
        row('Loại riêng đồ uống',money(separate)+' đ ngoài tiền phòng',/đồ uống/iu),
        row('Công suất '+n(100*sold/capacity)+'% · ADR ≈ '+money(adr)+' đ/phòng','RevPAR = '+money(revpar)+' đ/phòng',/công suất|chốt/iu));
    const groupCue=(count:number)=>new RegExp('(?:^|\\D)'+count+' phòng','iu');
    const mentionsGroups=bookings.every(([count])=>groupCue(count).test(s));
    const capacityAt=s.search(new RegExp('(?:^|\\D)'+capacity+' phòng (?:sẵn bán|khả dụng)','iu'));
    const digits=s.replace(/[.,\s]/g,'');
    if(mentionsGroups&&capacityAt>=0&&bookings.every(([count,price])=>
       capacityAt<s.search(groupCue(count))&&!digits.includes(String(price)))&&
       !/đơn giá|giá thuê/iu.test(s)&&digits.includes(String(separate))){
      const groups=bookings.map(([count],i)=>row('Phòng '+(roomNames?.[i]||'nhóm '+(i+1)),count+' phòng đã thuê',groupCue(count)));
      groups.sort((a,b)=>s.search(a.cue)-s.search(b.cue));
      return sequence('room-capacity','compare',
        row('Sẵn bán',capacity+' phòng',/sẵn bán|khả dụng/iu),...groups,
        row('Đồ uống · tách riêng',money(separate)+' đ',/đồ uống/iu));
    }
    if(mentionsGroups&&/sẵn bán|khả dụng/iu.test(s))
      return sequence('room-input','compare',
        ...bookings.map(([count,price],i)=>row(count+' phòng '+(roomNames?.[i]||'nhóm '+(i+1)),money(price)+' đ/phòng',new RegExp(count+' phòng','iu'))),
        row('Đồ uống · tách riêng',money(separate)+' đ',/đồ uống/iu),
        row(capacity+' phòng sẵn bán','Công suất · ADR · RevPAR ?',/cần|tính|ADR/iu));
  }
  if(deque&&/if q/iu.test(s)&&/try/iu.test(s)&&/IndexError/iu.test(s)&&
     !/chạy thử|truy vết|dự kiến|hai lần|rút nốt|lấy nốt/iu.test(s)&&
     !deque.queue.some(item=>new RegExp('\\b'+item+'\\b').test(s))){
    return sequence('fifo-guard','trace',
      row('Hàng đợi rỗng','q = deque()  ·  []',/tránh|hai cách|rỗng/iu),
      row('if q: q.popleft()','Điều kiện sai · bỏ qua',/if q/iu),
      row('try: q.popleft()','except IndexError: pass',/try|bắt/iu));
  }
  if(deque&&/thứ tự/iu.test(s)&&/FIFO/iu.test(s)&&/trừ|−/iu.test(s)&&/rỗng/iu.test(s)){
    const order=[...deque.out,...deque.queue];
    return sequence('fifo-conservation','trace',
      row('Đã thêm − đã lấy',order.length+' − '+deque.out.length+' = '+deque.queue.length,/trừ|−/iu),
      row('Còn lại','['+deque.queue.join(', ')+']',/còn/iu),
      row('Thứ tự FIFO',order.join(' → '),/thứ tự/iu),
      row('Khi rỗng',/IndexError/iu.test(s)?'if q hoặc bắt IndexError':'Kiểm tra trước khi lấy',/rỗng/iu));
  }
  if(deque&&/popleft/iu.test(s)&&/IndexError/iu.test(s)&&/rỗng/iu.test(s)&&!/trừ|tổng|kiểm chứng/iu.test(s)&&
     !/if q|try|except|chạy thử/iu.test(s)&&deque.queue.length===2&&deque.queue.every(x=>new RegExp('\\b'+x+'\\b').test(s))){
    const [x,y]=deque.queue;
    return sequence('fifo-empty','equation',
      row('['+x+', '+y+'] · popleft() → '+x,'Còn ['+y+']',/lấy|rút|popleft/iu),
      row('popleft() → '+y,'[] · Hàng đợi rỗng',/rỗng/iu),
      row('popleft() khi rỗng','IndexError',/IndexError/iu));
  }
  if(deque&&/popleft/iu.test(s)&&/append/iu.test(s)&&/đầu/iu.test(s)&&/cuối/iu.test(s)&&!/if q|except|IndexError/iu.test(s)){
    const blocks=queueBlocks(deque),block=blocks[1];
    if(blocks.length===2&&block.length===3&&block.slice(0,2).every(e=>s.includes(e.queue.at(-1)!))&&
      /tiếp tục|lần (?:hai|2)|lệnh sau/iu.test(s)){
      const [a,b,c]=block;
      return sequence('fifo-transition','trace',
        row(a.call+' · '+b.call,'['+b.queue.join(', ')+']',/append/iu),
        row('popleft() → '+c.out.at(-1),'['+c.queue.join(', ')+']',/popleft/iu),
        row('Sau khi lấy','Đầu '+c.queue[0]+' · Cuối '+c.queue.at(-1),/trạng thái|đầu/iu));
    }
  }
  if(m.circuit&&/kiểm|đối chiếu/iu.test(s)&&/nguồn/iu.test(s)&&/tổng công suất/iu.test(s)&&/nhân|×/iu.test(s)&&/cộng|\+/iu.test(s)){
    const {u,i,r1,r2}=m.circuit;
    const p1=r1*i*i,p2=r2*i*i;
    if([i,p1,p2,u*i,r1*i,r2*i].every(v=>Math.abs(v-Number(v.toFixed(6)))<1e-9)){
      const sums=[
        row('Công suất nguồn',n(u)+' V × '+n(i)+' A = '+n(u*i)+' W',/nguồn/iu),
        row('Tổng P₁ + P₂',n(p1)+' W + '+n(p2)+' W = '+n(p1+p2)+' W',/tổng công suất/iu)];
      sums.sort((a,b)=>s.search(a.cue)-s.search(b.cue));
      return sequence('power-balance','balance',...sums,/sụt áp/iu.test(s)?
        row('Cùng dòng · '+n(i)+' A','U₁ = '+n(i*r1)+' V '+(r1<r2?'<':r1===r2?'=':'>')+' U₂ = '+n(i*r2)+' V',/cùng dòng|sụt áp/iu):
        row('Cân bằng công suất','P nguồn = P₁ + P₂',/khớp|bằng nhau/iu));
    }
  }
  if(m.pool){
    const {rates:[a,b],total,mean,combined}=m.pool;
    const counts=a.x+b.x;
    if(/gộp/iu.test(s)&&/chia|÷/iu.test(s)&&/tổng tương tác/iu.test(s)&&/tổng hiển thị/iu.test(s)&&
       !/trung bình cộng/iu.test(s)){
      const sums=[
        row('Tổng tương tác',a.x+' + '+b.x+' = '+counts+' lượt',/tổng tương tác/iu),
        row('Tổng hiển thị',a.n+' + '+b.n+' = '+total+' lượt',/tổng hiển thị/iu)];
      sums.sort((x,y)=>s.search(x.cue)-s.search(y.cue));
      const op=Number(n(combined).replace(',','.'))===combined?' = ':' ≈ ';
      return sequence('pooled-division','equation',...sums,
        row('Tỷ lệ gộp',counts+' / '+total+op+n(combined)+'%',/chia|÷/iu));
    }
    if(/trọng số/iu.test(s)&&/tương tác/iu.test(s)&&/hiển thị/iu.test(s)&&/nếu|sai/iu.test(s)&&counts>0)
      return sequence('rate-weighting','compare',
        row('Hiển thị · '+total,a.name+' '+n(100*a.n/total)+'%  ·  '+b.name+' '+n(100*b.n/total)+'%',/hiển thị/iu),
        row('Tương tác · '+counts,a.name+' '+n(100*a.x/counts)+'%  ·  '+b.name+' '+n(100*b.x/counts)+'%',/về tương tác|góp/iu),
        row('Sai · theo tương tác',n((a.x*a.p+b.x*b.p)/counts)+'%',/nếu|sai/iu),
        row('Đúng · theo hiển thị',n(combined)+'%',/chính|cân bằng|đúng/iu));
    if(/tổng|trung bình/iu.test(s)&&/chia (?:2\b|hai\b)/iu.test(s)&&
       [a,b].every(o=>s.includes(String(o.x))&&s.includes(String(o.n)))&&!/gộp/iu.test(s))
      return sequence('equal-weights','balance',
        ...[a,b].map(o=>row('Bài '+o.name,o.x+' / '+o.n+' = '+n(o.p)+'%',new RegExp('bài '+o.name,'iu'))),
        row('Hai bài ngang trọng số','('+n(a.p)+'% + '+n(b.p)+'%) ÷ 2 = '+n(mean)+'%',/chia|tổng/iu));
  }
  if(motion&&/quãng đường/iu.test(s)&&/độ dời/iu.test(s)&&/gấp đôi|hai lần|hơn độ dời/iu.test(s)&&/kiểm|ngược/iu.test(s)){
    const {start,peak,end,t,distance,delta}=motion;
    if(delta>=0&&Number.isInteger(delta/t*1000))
      return sequence('motion-return','trace',
        row('x₀ = '+start+' m · Δt = '+t+' s',n(delta/t)+' × '+t+' = '+delta+' m',/xe|ban đầu|vị trí/iu),
        row('Vị trí cuối',start+' + '+delta+' = '+end+' m',/nhân|cộng/iu),
        row('Quãng đường − độ dời',distance+' − '+delta+' = '+(distance-delta)+' m',/quãng đường/iu),
        row('Hai lần đoạn quay lại','2 × '+(peak-end)+' = '+(distance-delta)+' m',/hai lần|gấp đôi/iu));
  }
  if(trials&&trials.n<=5&&/tổ hợp|nhị thức/iu.test(s)&&/nhóm|phân bố/iu.test(s)){
    const {k,n:size,ways,total,trait}=trials;
    const bins=[1];
    for(let i=1;i<=size;i++)bins.push(bins[i-1]*(size+1-i)/i);
    return sequence('trial-check','equation',
      row('Số cây '+trait+' · '+bins.map((_,i)=>i).join(' / '),'Số chuỗi · '+bins.join(' / '),/nhóm|phân bố/iu),
      row('Tổng xác suất',bins.reduce((a,b)=>a+b,0)+'/'+total+' = 1',/tổng/iu),
      row('Đúng '+k+' cây '+trait,'C('+size+','+k+') × (1/2)^'+size+' = '+ways+'/'+total,/tổ hợp|nhị thức/iu));
  }
  if(chronology&&/dựa vào sổ|dẫn (?:lại |nguồn từ )?sổ/iu.test(s)&&/không (?:tạo thành hai nguồn |phải hai nguồn |là hai nguồn )?độc lập/iu.test(s)&&
    /đề nghị/iu.test(s)&&/khánh thành/iu.test(s)&&/mượn/iu.test(s)&&/báo/iu.test(s)&&chronology.every(year=>s.includes(String(year)))&&!/chứng minh được ngày/iu.test(s)){
    const [a,b,c]=chronology;
    return sequence('source-lineage','timeline',
      row(String(a),'Đề nghị · chưa xác nhận khánh thành',/đề nghị/iu),
      row(String(b),'Sổ ghi lượt mượn',/sổ/iu),
      row(String(c),'Báo dẫn sổ · không độc lập',/độc lập/iu));
  }
}

