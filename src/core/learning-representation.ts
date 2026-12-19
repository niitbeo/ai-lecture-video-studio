/** Learning tasks are shared across faculties; a faculty name is not a layout. */
export interface LearningRepresentation {
  operation:string;
  representation:string;
  motion:string;
  roles:readonly string[];
  instruction:string;
}
const RULES:ReadonlyArray<LearningRepresentation & {match:RegExp}> = [
  {match:/bẫy hiểu nhầm|hiểu lầm|lầm tưởng|có giống|tự kiểm tra|đúng hay sai|misconception/i,operation:'contrast-misconception',representation:'misconception-contrast',motion:'compare-myth-vs-reality',roles:['myth','reality','evidence'],instruction:'Đặt trực diện 2 vế đối chiếu: Lầm tưởng phổ biến (bên trái / đỏ) và Bản chất khoa học đúng (bên phải / xanh) kèm minh họa cụ thể điểm khác biệt cốt lõi; KHÔNG lặp lại sơ đồ cấu tạo của cảnh liền trước.'},
  {match:/subnet|mặt nạ|phép AND|nhị phân|bitwise/i,operation:'calculate-components',representation:'aligned-components',motion:'compute-and-compare',roles:['input','operator','result'],instruction:'Căn thẳng các thành phần đầu vào, phép toán và kết quả; làm sáng thành phần đang tính. Với subnet phải thấy bit mạng/host và phép AND, không thay bằng ghim/mindmap.'},
  {match:/tiền tố khớp|longest.prefix|bảng (?:tuyến|định tuyến)|quyết định|lựa chọn quy tắc|sàng lọc|cổng tiêu chí|chọn (?:phương pháp|phác đồ|tuyến|cổng)|cây quyết định/i,operation:'apply-decision',representation:'condition-evaluation',motion:'test-select-explain',roles:['input','condition','outcome'],instruction:'Cho một trường hợp cụ thể đi qua các điều kiện/dòng bảng, chỉ ra điều kiện khớp và lý do chọn kết quả. Nếu nhiều quy tắc, dùng các nhánh có điều kiện; không thay thành danh sách khái niệm.'},
  {match:/\bTTL\b|thay đổi trạng thái|chuyển trạng thái|cân bằng.*(?:thay đổi|dịch)|điện thế hoạt động/i,operation:'change-state',representation:'object-state-change',motion:'before-transform-after',roles:['object','before','after'],instruction:'Giữ cùng đối tượng và thay đổi trường/thuộc tính của nó theo cơ chế trong nguồn. Hiện giá trị trước và sau cạnh đối tượng; không dùng bốn ô ghi lại lời giảng.'},
  {match:/truyền lại|mất (?:gói|đoạn)|bị mất|thất bại|seq.*ACK|ACK.*byte|bắt tay\s+(?:3\s*bước|ba\s+bước|tcp|tls|ssl|mạng|kết nối)|(?:tcp|tls|ssl)\s+handshake|thứ tự thực hiện|trình tự|diễn biến|chu kỳ|chu trình/i,operation:'trace-sequence',representation:'event-trace',motion:'event-and-response',roles:['actor','event','response'],instruction:'Theo dõi sự kiện theo thời gian trên các đối tượng thật; phản hồi phải gắn với sự kiện gây ra nó. Phân biệt chưa xảy ra, thất bại và hoàn thành bằng trạng thái, không chỉ fade các hộp.'},
  {match:/bảng MAC|bảng cuối|bảng trạng thái|số dư|đối soát|tồn kho|bảng điểm|bản ghi/i,operation:'inspect-records',representation:'state-ledger',motion:'update-record-and-boundary',roles:['record','value','boundary'],instruction:'Hiện đúng từng bản ghi/đối tượng và giá trị cuối, làm rõ thao tác nào tạo hoặc thay đổi chúng. Trường hợp không thuộc bảng đặt ngoài bảng, không thêm thành bản ghi thật. Phân biệt ranh giới hệ thống và nơi xử lý tiếp theo. Không thay bảng trạng thái bằng biểu đồ đếm số dòng.'},
  {match:/chuyển tiếp|luồng|dòng chảy|đường đi|vận chuyển|tuần hoàn|phân phối|chuỗi cung ứng|dòng tiền|topology|mạng lưới|phát tán|\bflood\b/i,operation:'follow-flow',representation:'directed-flow',motion:'move-and-update',roles:['source','path','destination'],instruction:'Theo dõi vật/tiền/tín hiệu qua đường đi có hướng; cập nhật dữ liệu tại điểm thực sự xử lý. Nhãn, mũi tên và hạt chuyển động phải lấy từ cùng trạng thái. Không minh họa bằng biểu đồ đếm nếu câu hỏi là đi đâu/qua bước nào.'},
  {match:/đóng gói|mở gói|phân tầng|cấu tạo|giải phẫu|thành phần|tiết diện|mặt cắt|cấu trúc|lắp ráp/i,operation:'inspect-structure',representation:'parts-in-context',motion:'assemble-isolate-relate',roles:['whole','part','relation'],instruction:'Đặt các bộ phận đúng quan hệ không gian/cấu trúc của đối tượng. Tách/lắp hoặc làm nổi phần đang giảng; đường nối phải giải thích quan hệ thật, không thêm ghim hay biểu tượng trang trí trung tâm.'},
  {match:/tính toán|thay số|suy ra|chứng minh|công thức|đạo hàm|tích phân|định luật|định lý/i,operation:'derive-result',representation:'worked-calculation',motion:'substitute-transform-check',roles:['input','operation','result'],instruction:'Biến đổi công thức/dữ liệu từng bước, giữ đơn vị và giả thiết, gắn mỗi bước với ý nghĩa. Nếu dùng thư viện tính toán/đồ thị, đầu ra phải khớp dữ liệu nguồn.'},
  {match:/tác động|ảnh hưởng|nguyên nhân|cơ chế|quá trình|phản ứng|điều hòa|điều hoà/i,operation:'explain-mechanism',representation:'cause-effect-model',motion:'cause-propagate-effect',roles:['cause','mechanism','effect'],instruction:'Thể hiện nguyên nhân tác động lên đối tượng, quá trình trung gian và kết quả quan sát được. Hình phải cho thấy điều gì thay đổi; không dùng sơ đồ nhánh chỉ để liệt kê tên.'},
];
export function chooseLearningRepresentation(title:string,narration:string):LearningRepresentation|undefined {
  // Specific lesson titles outrank background terms repeated in every narration.
  const rule=RULES.find(r=>r.match.test(title))??RULES.find(r=>r.match.test(narration));
  if(!rule)return;
  const {match:_,...result}=rule;return result;
}
export function representationDirective(model:LearningRepresentation):string {
  const dom='<div data-learning-model="'+model.representation+'">'+model.roles.map(role=>'<div data-learning-role="'+role+'">…</div>').join('')+'</div>';
  return `${model.instruction}\nCấu trúc đánh dấu bắt buộc, thay dấu … bằng đối tượng thực và có thể đổi thẻ cho phù hợp: ${dom}\nMÔ HÌNH BẮT BUỘC: ${model.representation}. Đánh dấu vùng mô hình thật data-learning-model="${model.representation}"; các đối tượng/dữ liệu tương ứng dùng data-learning-role="${model.roles.join('" / "')}". Các vai trò phải gắn phần tử có nội dung thật, không div rỗng hoặc thuộc tính nằm trong comment. Không chuyển thành matrix-2x2, checklist, thẻ tổng kết hoặc conceptPin khi gặp lỗi. Thích ứng hình học ngang/dọc, nhãn ngắn; giữ toàn bộ giải thích trong lời giảng.`;
}
export function auditRepresentation(html:string,model:LearningRepresentation):string[] {
  const scripts=Array.from(html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi),m=>m[1]).join('\n');
  const visibleSource=html.replace(/<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>/gi,'');
  const errors:string[]=[];
  if(/\bWhiteboardViz\.conceptPin\s*\(|\b(?:mx-grid|st-takeaway|steps-checklist)\b/.test(html))errors.push(`Mất mô hình ${model.representation}: sơ đồ ghim/lưới thẻ/checklist không thể thay ${model.operation}.`);
  if(!visibleSource.includes(`data-learning-model="${model.representation}"`)&&!visibleSource.includes(`data-learning-model='${model.representation}'`))errors.push(`Thiếu mô hình ${model.representation} trong DOM nội dung.`);
  const extractBalancedInnerHtml=(source:string,tag:string,startIdx:number):string=>{
    const tokenRe=new RegExp(`<(\\/)?${tag}\\b[^>]*>`,'gi');
    tokenRe.lastIndex=startIdx;
    let depth=1;
    let tok:RegExpExecArray|null;
    while((tok=tokenRe.exec(source))){
      if(tok[1])depth-=1;
      else if(!/\/>\s*$/.test(tok[0]))depth+=1;
      if(depth===0)return source.slice(startIdx,tok.index);
    }
    return '';
  };
  for(const role of model.roles){
    const matches=[...visibleSource.matchAll(new RegExp(`<([a-z][\\w:-]*)\\b[^>]*data-learning-role=["']${role}["'][^>]*>`,`gi`))];
    const meaningful=matches.some(m=>{
      if(/^(?:path|rect|circle|ellipse|line|polygon|polyline|img|canvas)$/i.test(m[1]))return true;
      const body=extractBalancedInnerHtml(visibleSource,m[1],m.index!+m[0].length);
      if(Boolean(body.replace(/<[^>]*>/g,'').replace(/&nbsp;|&#160;/g,' ').trim())||/<(?:path|rect|circle|ellipse|line|polygon|polyline|img|canvas)\b/i.test(body))return true;
      // Allow JS-mounted visualization containers (e.g. <div id="effect-viz" data-learning-role="effect"></div>
      // populated by AlgoViz / EChartsViz / DiagramKit in <script>); browser-h5-verifier verifies rendered pixels.
      const idMatch=m[0].match(/\bid=["']([^"']+)["']/i);
      if(idMatch&&scripts){
        const escapedId=idMatch[1].replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
        if(new RegExp(`['"#]${escapedId}['"]`).test(scripts))return true;
      }
      return false;
    });
    if(!meaningful)errors.push(`Thiếu đối tượng có nội dung ${role} của mô hình ${model.representation}.`);
  }
  return errors;
}
