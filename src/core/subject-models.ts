/** Rules for models with narrower assumptions than the discipline as a whole.
 * Require a matching task in this scene AND the model's inputs in the lesson.
 * A topic in another scene cannot on its own trigger a model. */
function hasAscendingArray(text:string) {
  const values = text.match(/\[\s*-?\d+(?:\s*,\s*-?\d+){1,15}\s*\]/u)?.[0].slice(1,-1).split(',').map(Number);
  return values?.every((v,i) => Number.isSafeInteger(v) && (!i || v>=values[i-1])) ?? false;
}

function hasValidMargin(text:string) {
  const price = text.match(/(?:giá bán|đơn giá)\s*(?:là|:|=)?\s*(-?\d+)/iu);
  const variable = text.match(/(?:biến phí|chi phí biến đổi)\s*(?:là|:|=)?\s*(-?\d+)/iu);
  const fixed = /(?:định phí|chi phí cố định)\s*(?:là|:|=)?\s*\d/iu.test(text);
  // Only infer a margin directly from plain, same-unit integers.
  if (!price || !variable || !fixed || +variable[1]<0 || +price[1]<=0) return false;
  return /[.,]\d|triệu|nghìn|ngàn/iu.test(text) || +price[1] > +variable[1];
}

export function asksForFreeBody(topic:string) {
  return /giải phóng liên kết|thay (?:các )?(?:gối|liên kết) bằng|sơ đồ lực tự do|free.body diagram/iu.test(topic)
    && !/tính (?:giá trị |độ lớn )?(?:các )?phản lực|giải hệ phương trình/iu.test(topic);
}

export const subjectModels = {
  'PhysicsViz.parallelCircuit': {
    task: /điện trở|dòng (?:qua|điện|nhánh|từng nhánh|toàn mạch)|điện áp|mắc thêm nhánh|quy tắc nút/iu,
    source: /song song|parallel/iu,
    exclude: /hỗn hợp|nối tiếp và song song|xoay chiều|ba (?:điện trở|nhánh)|3 (?:điện trở|nhánh)/iu,
    inputs: (s:string) => /\d\s*(?:v\b|vôn)/iu.test(s) && (s.match(/\d\s*(?:Ω|ôm)/giu)??[]).length>=2,
    recipe:'PhysicsViz.parallelCircuit("#model",{volts,r1,r2,show}) với hai điện trở dương (Ω) và nguồn DC (V). show="resistance" khi giải điện trở tương đương, "current" khi phân tích dòng. Đổi góc nhìn giữa sơ đồ tổng và phép tính từng nhánh.',
  },
  'CivilViz.pointLoadBeam': {
    task:/dầm|gối (?:khớp|con lăn|tựa)|m[oô][ -]?men|phản lực|cân bằng lực/iu,
    source:/dầm|beam/iu, exclude:/ngàm|công xôn|phân bố đều|nhiều tải|hai (?:lực|tải) tập trung/iu,
    inputs:(s:string)=>/\d\s*kN/iu.test(s) && /\d\s*m\b/iu.test(s) && /cách|lệch tâm|đặt tại/iu.test(s),
    recipe:'CivilViz.pointLoadBeam("#model",{length,load,at,view}) với chiều dài m, tải hướng xuống kN dương, at là khoảng cách từ trái (m), 0 < at < length. view="setup" chỉ vẽ đề bài, "freeBody" khi giải phóng liên kết (chỉ hiện ẩn lực, chưa cho đáp số), "reactions" hiện phản lực. Chú giải bước lấy mô-men bên ngoài vùng vẽ.',
  },
  'BioMedViz.punnettSquare': {
    task:/bảng lai|ô lai|punnett|tổ hợp (?:giao tử|kiểu gen)|t[ỉỷ] lệ kiểu gen/iu,
    source:/phép lai|giao tử|di truyền|kiểu gen/iu,
    exclude:/liên kết giới tính|hai cặp (?:gen|alen)|đa alen|không đồng xác suất/iu,
    inputs:(s:string)=>/\b([a-z])\1\s*[×x*]\s*\1\1\b/iu.test(s),
    recipe:'BioMedViz.punnettSquare("#model",{parents}) với parents là mảng hai chuỗi kiểu gen bố mẹ đúng chữ hoa/thường. Một locus, phân ly đều và kết hợp độc lập. Đặt bảng trong vùng cao 250–300px. Chú thích ngoài bảng để phân biệt xác suất và tần số thực tế.',
  },
  'AlgoViz.binarySearch': {
    task:/chỉ số giữa|biên (?:trái|phải)|bỏ (?:qua )?nửa|chia đôi|khoảng tìm|tìm (?:số )?\d+/iu,
    source:/tìm kiếm nhị phân|binary search|chỉ số giữa/iu,
    exclude:/mảng giảm|giảm dần|làm tròn lên|nửa mở|mút phải mở/iu,
    inputs:hasAscendingArray,
    recipe:'AlgoViz.binarySearch("#model",{values,key}) với mảng số tăng dần values và số cần tìm key, chỉ số từ 0, hai biên đóng, lấy sàn. Hiển thị diễn giải của bước đang xét ngoài khung mảng.',
  },
  'FinanceViz.breakEven': {
    task:/h[oò]a vốn|bù (?:đủ )?(?:định phí|chi phí)|sản lượng tối thiểu/iu,
    source:/biến phí|chi phí biến đổi/iu,exclude:/đa sản phẩm|nhiều sản phẩm khác nhau|phi tuyến/iu,
    inputs:hasValidMargin,
    recipe:'FinanceViz.breakEven("#model",{price,variable,fixed,quantity,unit}) với giá bán và biến phí đơn vị, định phí cùng kỳ, sản lượng và đơn vị tiền nhất quán. Chỉ khi price > variable. Tự giải thích phép chia trong chú thích. Không gán sản lượng giả định ngoài đề.',
  },
  'PhysicsViz.linearMotion': {
    task:/khoảng cách|bắt kịp|trục đường|vị trí (?:hai|ban đầu)|chuyển động thẳng|đuổi kịp/iu,
    source:/chuyển động thẳng đều|vận tốc không đổi|uniform motion/iu,exclude:/tăng tốc|chậm dần|gia tốc khác/iu,
    inputs:(s:string)=>(s.match(/\d\s*(?:km\/h|m\/s)/giu)??[]).length>=2,
    recipe:'PhysicsViz.linearMotion("#model",{x1,x2,v1,v2,duration,distanceUnit,timeUnit}) hai chất điểm A,B trên cùng trục. Giữ dấu vận tốc và tọa độ. duration là thời gian vật lý từ đề hoặc kết quả đã tính, không phải giây của video. Ghi đơn vị khoảng cách và thời gian, giải thích hai thanh cùng gốc.',
  },
  'MathViz.countingSticks': {
    task:/que (?:tính|rời)|bó (?:que|chục)|đếm (?:que|bó)|\d+ bó/iu,
    source:/que tính|bó que/iu,
    inputs:(s:string)=>{
      const amounts = [...s.matchAll(/(-?\d+(?:[.,]\d+)?)\s*(bó|que)/giu)];
      return amounts.length>0 && amounts.every(([,v,unit])=>/^\d+$/u.test(v) && +v<=(unit.toLowerCase()==='bó'?10:100));
    },
    recipe:'MathViz.countingSticks("#model",{total}) với total nguyên 0..100 từ bài. reveal:false nếu chỉ nêu đề bài, chưa công bố tổng. Mỗi bó là 10 que. Nếu so sánh hai bạn, dùng hai vùng riêng có tên và khai báo hai bộ que. Để trẻ đếm trước khi hiện kết quả.',
  },
} satisfies Record<string,{task:RegExp;source:RegExp;inputs:(text:string)=>boolean;exclude?:RegExp;recipe:string}>;

export function subjectTaskMatches(id:string, text:string){
  const model=subjectModels[id as keyof typeof subjectModels];
  return model?.task.test(text);
}

export function selectSubjectModels(scene:string, brief:string){
  // A repeated mention of one value in storyboard and source is not a
  // second operand. Use supplied data first, never fill in missing inputs.
  const source=brief.trim() || scene;
  return Object.entries(subjectModels).filter(([id,m])=>{
    if(!m.task.test(scene)||!m.source.test(source)||!m.inputs(source)||('exclude' in m && m.exclude.test(source+' '+scene)))return false;
    if(id==='FinanceViz.breakEven' && !/h[oò]a vốn|sản lượng tối thiểu/iu.test(scene))return false;
    if(id==='PhysicsViz.parallelCircuit' && /cột (?:nhánh|biểu đồ)|trục ampe|biểu đồ cột/iu.test(scene))return false;
    if(id==='AlgoViz.binarySearch' && /code|python|mã giả|so sánh số (?:lần|phép)|đếm số phép/iu.test(scene))return false;
    if(id==='PhysicsViz.linearMotion' && /đồ thị|véc.?tơ|vectơ|vector/iu.test(scene))return false;
    return !(id==='FinanceViz.breakEven' && /đồ thị|giao điểm|đường doanh thu/iu.test(scene));
  }).map(([id])=>id);
}

/** The opening may be a custom illustration, but a countable collection is
 * evidence. A magnified duplicate beside it would change the answer. */
export function stickGroups(source:string, scene:string):number[] {
  if (!/que tính|que rời|bó que/iu.test(scene)) return [];
  const groups=(s:string)=>Array.from(s.matchAll(/(?<![\d.,-])(\d)\s*bó(?![\p{L}])(?:(?!\d+\s*bó)[^.!?;\n]){0,180}?(?<![\d.,-])(\d)\s*que rời/giu),
    m=>Number(m[1])*10+Number(m[2]));
  const totals=groups(source);
  if (!totals.length || totals.length>3) return [];
  const visible=groups(scene);
  if (visible.length===totals.length && visible.every(v=>totals.includes(v))) return totals;
  const names=scene.match(/\b\d{2}\b/gu)?.map(Number) ?? [];
  return totals.every(v=>names.includes(v)) && /so sánh|đối chiếu/iu.test(scene) ? totals : [];
}
