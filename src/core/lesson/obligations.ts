import {readLessonNumber} from '../lesson-number';

type Beat={title:string;narration:string};
// A direction is not a proof. Keep unresolved requirements even for subjects
// without a numeric solver, rather than inventing a computation or a plugin.
export function obligations(beat:Beat){
  const s=(beat.title+' '+beat.narration).normalize('NFC');
  const rules:[string,RegExp,string][]=[
    ['limits',/chưa đủ|không suy|giới hạn|bằng chứng|giả định/iu,'Tách điều đã biết khỏi kết luận chưa có căn cứ.'],
    ['trace',/truy vết|chạy thử|thao tác|vòng lặp|từng bước/iu,'Nêu trạng thái trước, thao tác, trạng thái sau và ngoại lệ theo thứ tự.'],
    ['compare',/so sánh|đối chiếu|phân biệt|khác nhau/iu,'Giữ từng đối tượng và tiêu chí, chỉ dùng chung trục khi cùng đơn vị.'],
    ['position',/tọa độ|vị trí|kích thước|góc|độ dài/iu,'Gắn nhãn với đúng cạnh, hướng và mốc đo.'],
    ['syntax',/câu |ngữ pháp|động từ|tính từ/iu,'Giữ nguyên câu, chỉ rõ phạm vi sửa và đánh dấu ví dụ sai.'],
    ['time',/mốc|sử liệu|diễn biến|thời gian/iu,'Gắn mốc với sự kiện, tách quan hệ thời gian khỏi nhân quả.'],
    ['calculate',/(?<!\p{L})(?:nhân(?! quả| vật| sự)|chia(?! sẻ)|cộng(?! đồng)|trừ(?!u)|t[ỷỉ] lệ|bằng(?! chứng)|tính(?! từ| chất))(?!\p{L})|[×÷=]/iu,'Gắn toán hạng với đơn vị và mẫu số, tách số làm tròn khỏi giá trị chính xác.'],
    ['question',/\?/u,'Giữ ẩn số chưa được giải trong lời.']
  ];
  const actions=rules.filter(([,test])=>test.test(s)).map(([id,,instruction])=>({id,instruction}));
  if(!actions.length)actions.push({id:'identify',instruction:'Gắn từng đối tượng với đặc điểm được mô tả trong lời.'});
  return {actions,anchors:beat.narration.split(/(?<=[.!?])\s+/u).filter(Boolean)};
}

// Interaction events and exposures are not disjoint parts of a population.
export function unsupportedComplement(source:string,lines:string[]){
  if(!/lượt tương tác/iu.test(source)||!/hiển thị/iu.test(source)||
    /mỗi (?:lượt )?hiển thị (?:có )?(?:tối đa|nhiều nhất) (?:1|một) (?:lượt )?tương tác/iu.test(source))return [];
  const rows=[...source.matchAll(/(\d+)\s+(?:lượt tương tác )?trên\s+(\d+)(?![\d.,]\d)/giu)];
  const gaps=rows.map(([,x,n])=>Number(n)-Number(x));
  if(!gaps.length)return [];
  gaps.push(gaps.reduce((a,b)=>a+b,0));
  for(const line of lines){
    if(/hiển thị còn lại/iu.test(line)&&!/không thể|không suy|chưa đủ|không đủ/iu.test(line))
      return ['Số lượt tương tác không xác định phần hiển thị còn lại.'];
    for(const m of line.matchAll(/(\d[\d.,]*)\s*(?:(?:lượt )?(?:hiển thị )?(?:còn lại|không (?:có )?tương tác)|người (?:đã )?tương tác)/giu)){
      if(!gaps.includes(readLessonNumber(m[1])))continue;
      if(/(?:không thể|chưa đủ|không suy|sai khi)[^.!?]{0,60}$/iu.test(line.slice(0,m.index)))continue;
      return ['Không thể trừ lượt tương tác khỏi lượt hiển thị để suy ra phần còn lại khi chưa biết mỗi lượt có tối đa một tương tác.'];
    }
  }
  return [];
}

export function narratesDrain(s:string){
  return /IndexError/iu.test(s)&&(/\bwhile\b/iu.test(s)||
    /(?:rút|lấy|xóa) (?:nốt|hết|đến khi rỗng|cho đến khi rỗng)/iu.test(s)&&/try|except|chạy thử/iu.test(s));
}

export function traceIssues(source:string,narration:string,html:string){
  if(!/deque/iu.test(source)||!narratesDrain(narration))return [];
  const arrays=html.matchAll(/"lines"\s*:\s*(\[(?:\s*"(?:\\.|[^"\\])*"\s*,?)+\])/gu);
  for(const match of arrays){
    let lines:string[];
    try{lines=JSON.parse(match[1])}catch{continue}
    const code=lines.map(x=>x.split('#')[0]).join('\n');
    if(/^\s*while\s+q\s*:\s*q\.popleft\(\)\s+(?:if\s+q\s*:\s*q\.popleft\(\)\s+)?try\s*:\s*q\.popleft\(\)\s+except\s+IndexError\s*:/mu.test(code))return [];
  }
  return ['Vết chạy Python phải rút đến rỗng bằng while, thử popleft() rồi bắt IndexError.'];
}
