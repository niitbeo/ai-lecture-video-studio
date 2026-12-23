// A step can take more than one sentence. Match in order, and use the
// existing normalized clock when no unique phrase can be located.
export function matchCues(spoken:string,tests:RegExp[]){
  const clauses=spoken.split(/(?<=[.!?;])\s+|,\s+/u).map(s=>s.trim()).filter(Boolean);
  const out:string[]=[];
  let after=-1;
  for(const test of tests){
    const at=clauses.findIndex((c,i)=>i>after&&test.test(c)&&c.length<=400&&
      spoken.indexOf(c)===spoken.lastIndexOf(c));
    if(at<0)return;
    after=at;
    out.push(clauses[at]);
  }
  return out;
}

export function columnCues(spoken:string){
  return matchCues(spoken,[
    /đặt|thẳng cột/iu,
    /đổi|mượn|tách/iu,
    /đơn vị|\d+\s*(?:trừ|−|-)\s*\d+/iu,
    /chục|\d+\s*(?:trừ|−|-)\s*\d+/iu,
  ]);
}

export function planCues(view:string,spoken:string){
  switch(view){
    case 'exchange-remove':return matchCues(spoken,[/tháo|mở|tách|đổi/iu,/còn|que rời/iu,/trừ|bớt|−/iu,/trừ|bớt|−/iu]);
    case 'net-area':return matchCues(spoken,[/mm|milimét/iu,/lỗ/iu,/trừ|−|thuần/iu]);
    case 'series-solve':return matchCues(spoken,[/R[₁1]/iu,/cộng|\+/iu,/chia|÷/iu]);
    case 'series-loop':return matchCues(spoken,[/nguồn|dương/iu,/qua/iu,/âm|vòng/iu]);
    case 'border-corners':return matchCues(spoken,[/dải/iu,/góc/iu,/trừ/iu]);
    case 'fit-both':return matchCues(spoken,[/phủ kín|cắt/iu,/dải|mép|cắt/iu,/trọn ảnh|trống/iu]);
    case 'fit-cover':return matchCues(spoken,[/phủ kín|hệ số/iu,/thấy được|chiều/iu,/mỗi|trừ/iu]);
    case 'fit-contain':return matchCues(spoken,[/trọn ảnh|hệ số/iu,/hiển thị|chiều/iu,/mỗi|trừ/iu]);
    case 'load-power':return matchCues(spoken,[/công suất/iu,/R[₁1]/iu,/R[₂2]/iu]);
    case 'remove-rods':return matchCues(spoken,[/bớt/iu,/que rời/iu,/bó chục/iu,/còn/iu]);
    case 'verb-agreement':return matchCues(spoken,[/chủ ngữ|ngôi thứ ba/iu,/\bI am\b/u,/\bare \w+er than\b/u]);
    case 'comparison-examples':return matchCues(spoken,[/\b(?:is|are) \w+er than\b/u,/\b(?:is|are) \w+er than\b/u,/chủ ngữ|số ít/iu])?? matchCues(spoken,[/.+/u,/\bis\b|\bare\b/u,/\bis\b|\bare\b/u]);
    case 'remove-double-comparative':return matchCues(spoken,[/more/iu,/bỏ|loại/iu,/đúng|than/iu]);
    case 'sale-sum':case 'stock-sum':return matchCues(spoken,[/nhân|×/iu,/nhân|×/iu,/cộng|tổng/iu]);
    case 'revenue-check':return matchCues(spoken,[/nhân/iu,/ADR/iu,/RevPAR|%/iu]);
    case 'stock-input':
      return matchCues(spoken,[/tồn đầu/iu,/nhập/iu,/xuất/iu]);
    case 'border-overlap':
      return matchCues(spoken,[/trùng|góc/iu,/giữ/iu,/cắt|rút ngắn/iu]);
    case 'motion-input':
      return matchCues(spoken,[/lúc|ban đầu/iu,/đi|tiến/iu,/ngược|quay|lùi/iu]);
    case 'motion-segments':
      return matchCues(spoken,[/đoạn 1|chặng đầu|đi/iu,/dừng/iu,/lùi|đoạn 3|quay/iu]);
    case 'motion-averages':
      return matchCues(spoken,[/thời gian/iu,/tốc độ/iu,/vận tốc/iu]);
    case 'rate-check':
      return matchCues(spoken,[/nhân|×/iu,/cộng|\+/iu,/người/iu]);
    case 'series-power':
      return matchCues(spoken,[/P[₁1]/iu,/P[₂2]/iu,/tổng|nguồn/iu]);
    case 'weighted-price':
      return matchCues(spoken,[/tồn|ban đầu|lô (?:1|đầu)/iu,/nhập|lô (?:2|sau)/iu,/tổng|chia|bình quân/iu]);
    case 'queue-start':
      return matchCues(spoken,[/append|thêm|đưa vào/iu,/append|thêm|đưa vào/iu,/popleft|lấy ra|rút/iu]);
    case 'recombine':
      return matchCues(spoken,[/còn|gộp/iu,/đã|mượn|lấy/iu,/đúng|ban đầu|tổng/iu]);
  }
}
