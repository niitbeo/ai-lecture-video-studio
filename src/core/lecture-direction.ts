import type { VideoBeat } from './video-dsl';
import { isPrimaryMath } from './primary-math';

type Shot = Pick<VideoBeat, 'title'|'visualConcept'|'animationAction'|'visualPlan'>;
interface Context {
  domain: string;
  projectTitle: string;
  beat: Shot;
  beatIndex?: number;
  totalBeats?: number;
  sequence?: readonly Shot[];
  disableInteractiveControls?: boolean;
}

const settings = {
  workshop: 'Bàn thao tác nhìn từ trên xuống, học cụ lớn, màu ấm và bóng giấy. Di chuyển từng vật để đếm, ghép hoặc tách.',
  drafting: 'Bàn vẽ với đường dóng mảnh ở rìa. Giữ hình chiếu, tỷ lệ và điểm tựa trong lúc mở lớp cấu tạo.',
  circuit: 'Không gian phòng thí nghiệm. Đi theo đúng đường truyền, làm rõ điểm nối, đồng bộ trạng thái vào và ra.',
  trace: 'Bàn thực hành số. Bám theo dữ liệu đang xử lý, giữ chỉ số, làm sáng đúng phần tử và kết quả từng bước.',
  gallery: 'Phòng trưng bày, ánh sáng ngoài mép tác phẩm. Giữ nguyên mẫu chữ, màu đo, nền mẫu và nội dung qua các lần thử.',
  field: 'Bối cảnh tự nhiên nhiều lớp. Đi từ toàn thể đến chi tiết, phân biệt mô hình, xác suất và quan sát.',
  ledger: 'Bối cảnh giao dịch có vật hoặc chứng từ. Theo dấu từng khoản, nối biến đổi với quyết định và kết quả.',
  place: 'Dựng bối cảnh địa điểm có chiều sâu. Theo người, phòng hoặc tuyến thực tế đúng dữ kiện.',
  language: 'Khung hội thoại hoặc trang bản thảo. Đánh dấu và dịch chuyển chính cụm từ được đọc.',
  archive: 'Bàn tư liệu, giấy xếp lớp. Đưa chứng cứ vào cận cảnh, phân biệt nguồn với nhận định.',
  board: 'Bảng vẽ từng nét. Giữ điểm gốc và đơn vị khi dựng hình, làm nổi đại lượng đang biến đổi.',
  studio: 'Bối cảnh xuất phát từ vật thể hoặc tư liệu của bài. Tách tiền cảnh và hậu cảnh, dành vùng tĩnh cho chữ.',
};

function settingFor(input: Context): keyof typeof settings {
  const d = input.domain.normalize('NFC');
  const t = (d+' '+input.projectTitle).normalize('NFC');
  if (isPrimaryMath(t)) return 'workshop';
  if (/thiết kế đồ họa|mỹ thuật|poster|tương phản màu|nội thất/i.test(t)) return 'gallery';
  if (/kiến trúc|xây dựng|kết cấu|quy hoạch|cầu đường/i.test(d)) return 'drafting';
  if (/^(điện|điện tử)|mạch điện|điện trở|tụ điện|cảm kháng/i.test(t)) return 'circuit';
  if (/sinh học|y khoa|sinh thái|di truyền/i.test(t)) return 'field';
  if (/lịch sử|truyền thông|xã hội|luật học|pháp luật/i.test(t)) return 'archive';
  if (/toán học|vật lý|hình học|đại số|hóa học/i.test(t)) return 'board';
  const pack = input.sequence?.[0]?.visualPlan?.domainPackId ?? input.beat.visualPlan?.domainPackId;
  if (pack === 'cs-ai' || /cntt|lập trình|tin học/i.test(d)) return 'trace';
  if (pack === 'electrical-electronics') return 'circuit';
  if (pack === 'civil-construction' || pack === 'architecture-design') return 'drafting';
  if (pack === 'tourism-hospitality' || /du lịch|khách sạn/i.test(d)) return 'place';
  if (pack === 'finance-econ' || /kinh tế|tài chính|kế toán/i.test(d)) return 'ledger';
  if (pack === 'foreign-language' || /ngoại ngữ|tiếng (anh|trung|nhật)/i.test(d)) return 'language';
  return 'studio';
}

const angles = {
  reveal: 'Mở ngay trên tình huống có vấn đề. Từ một chi tiết mở ra toàn cảnh, dừng trước đáp án.',
  trace: 'Lần theo vật hoặc giá trị trên lộ trình. Dừng ở nơi trạng thái thay đổi, cho thấy hệ quả.',
  isolate: 'Tách một lớp hoặc phóng gần chi tiết cần giải thích trong khung riêng. Giữ mốc tham chiếu.',
  compare: 'So cùng một đối tượng trước và sau. Đăng ký hai trạng thái cùng vị trí và tỷ lệ để thấy chính xác phần thay đổi.',
  build: 'Dựng từng nét hoặc lắp từng phần trên một mặt phẳng liên tục. Giữ kết quả bước trước.',
  test: 'Dừng cho người học dự đoán, thay đúng một điều kiện và làm rõ kết quả. Chỉ thay đổi theo dữ kiện đã cho.',
  return: 'Trở về vật thể mở bài, cho thấy kết quả tại chỗ rồi giữ hình cuối để người học kiểm tra.',
};
type Angle = keyof typeof angles;

function shotFor(b: Shot, i: number, n: number, last?: Angle): Angle {
  if (i===0 && n>1) return 'reveal';
  if (i===n-1 && n>2) return 'return';
  // Renderers rewrite simulationFamily after generation. Use the storyboard
  // fields that survive rendering so a retry keeps the same shot sequence.
  const task = [b.title, b.visualPlan?.pedagogicalGoal, b.animationAction].join(' ');
  const preferred = /dự đoán|thử |kiểm tra|thực hành|thay đổi tham số/i.test(task) ? 'test'
    : /so sánh|đối chiếu|comparison|split-contrast/i.test(task) ? 'compare'
    : /dòng |luồng|đường đi|truyền |code-trace|flow|chuyển động/i.test(task) ? 'trace'
    : /cấu tạo|mặt cắt|chi tiết|cutaway|phân tích/i.test(task) ? 'isolate' : 'build';
  if (preferred!==last) return preferred;
  return last==='isolate' ? 'build' : 'isolate';
}

// Props illustrate the setting only. Never use them to encode the answer,
// countable objects, scientific measurements or the state of a simulation.
function sceneryFor(input:Context,setting:keyof typeof settings,angle:Angle) {
  if (angle!=='reveal' && angle!=='return' && angle!=='isolate') return '';
  const t=[input.projectTitle,input.beat.title,input.beat.visualConcept].join(' ');
  if (/xe tải|ô tô|hai xe|xe hơi/i.test(t)) return 'SceneAssets:sedan-side';
  if (/khách sạn|phòng nghỉ/i.test(t)) return 'SceneAssets:hotel-resort';
  if (/cầu đường|dầm cầu/i.test(t)) return 'DomainIcons:bridge';
  if (/di truyền|alen|genotype/i.test(t)) return 'DomainIcons:dna';
  if (/pháp luật|tòa án/i.test(t)) return 'DomainIcons:scales';
  if (/dao động ký|máy hiện sóng/i.test(t)) return 'SceneAssets:oscilloscope-unit';
  if (/máy chủ|server rack/i.test(t)) return 'SceneAssets:server-rack';
  if (setting==='ledger') return 'DomainIcons:ledger';
  if (setting==='gallery') return 'DomainIcons:palette';
  if (setting==='archive') return 'DomainIcons:contract';
  if (setting==='drafting' && /kiến trúc|công trình/i.test(t)) return 'DomainIcons:building';
  return '';
}

const titleStyles = ['sweep','rise','mark','track'] as const;
export function lectureDirection(input: Context) {
  const i=input.beatIndex ?? 0;
  const n=input.totalBeats ?? input.sequence?.length ?? 1;
  let angle: Angle | undefined;
  for (let j=0;j<Math.min(i,input.sequence?.length ?? 0);j++) {
    const previous=input.sequence?.[j];
    if (previous) angle=shotFor(previous,j,n,angle);
  }
  angle=shotFor(input.beat,i,n,angle);
  const setting=settingFor(input);
  let seed=0;
  for (const ch of input.projectTitle.normalize('NFC')) seed=(Math.imul(seed,31)+ch.charCodeAt(0))>>>0;
  const title=titleStyles[(seed+i)%titleStyles.length];
  const scenery=sceneryFor(input,setting,angle);
  const anchor=input.sequence?.[0]?.visualConcept;
  const previous=input.sequence?.[i-1];
  const next=input.sequence?.[i+1];
  const direction=[
    'ĐẠO DIỄN CẢNH. '+settings[setting], angles[angle],
    'Chỉ dẫn hình ảnh từ kịch bản (giữ đúng nguồn và công cụ chuyên ngành): '+JSON.stringify([input.beat.visualConcept,input.beat.animationAction]),
    'Vẽ bối cảnh bằng chi tiết đặc trưng sát rìa. Để vật chính thấy được ngay khung đầu, đổi trạng thái theo lời rồi giữ kết quả. Tránh đợi tiêu đề xong mới hiện hình.',
    'Gắn class h5-title cho tiêu đề HTML bên ngoài hình. Studio xử lý nhịp chữ và nền. Không tự ẩn, gạch ngang, gạch chân hoặc tween tiêu đề. Không gạch chân hàng loạt theo lời đọc. Ưu tiên bố cục toàn cảnh hoặc lệch trục theo nội dung.',
    'Khung ngang 16:9: cho hình chính dùng hết vùng minh họa khả dụng, chừa khoảng 5–8% cho nhãn. Dùng viewBox ôm sát toàn bộ quỹ đạo và chữ. Không đặt hình nhỏ trong hai lớp khung rỗng. Giữ tỷ lệ, không cắt nhãn, công thức, trục đo hay phụ đề.',
    'DỰNG THEO LỚP. Trên thẻ body viết data-backdrop="..." là một đường nét SVG d do bạn thiết kế cho hậu cảnh riêng của bài (viewBox 0 0 960 540, chỉ lệnh M L H V Q C Z và tọa độ, tối đa 600 ký tự). Vẽ đường viền của bối cảnh hoặc dụng cụ đặc trưng gần rìa. Studio tự tô nét và di chuyển. Không đưa số liệu, chữ, trục đo vào nền.',
    'Tách VẬT THỂ CHÍNH thành <g data-layer="subject" data-shot="detail"> chỉ chứa hình của một vật thể có nghĩa, không chữ. Đặt nhãn, công thức và trục làm ANH EM bên ngoài g, không lồng vào g. Không gắn vào cả svg, #sim hay div bố cục. Để trống 10% quanh vật. Studio tự điều khiển camera. Nếu vật chuyển động, animate nhóm cha. Không tách hình cần giữ đúng tỷ lệ, các đầu dây, ô dữ liệu hoặc bộ phận của sơ đồ đo. Với đồ thị, mã và 3D giữ công cụ chuyên ngành nguyên vẹn, dùng data-cue trên phần tử cần quan sát.',
    'Gắn data-cue="cụm từ nguyên văn trong lời đọc" vào từng chi tiết cần nhấn. Không viết hàm giả thay thế thư viện. Khi có vật thể phù hợp dùng SceneAssets.mount, DomainIcons.mountSvg hoặc TechIcons theo đúng danh mục.',
    'Giữ nguyên công cụ chuyên ngành đã chọn. Chuyển động phải mô tả cơ chế của bài. Giữ màu nhận diện, tên và hướng của cùng vật. Khi đổi đề hoặc ví dụ, dùng đúng đối tượng mới.',
    input.disableInteractiveControls ? 'Tự diễn tiến bằng __seek, không vẽ nút giả.' : 'Nếu có yêu cầu tương tác, cho phép đổi trạng thái thật, đặt lại và tự chạy khi không thao tác.',
    i && anchor ? 'Mẫu mở bài để giữ hình thức: '+JSON.stringify(anchor.slice(0,320)) : '',
    previous ? 'Nối từ: '+JSON.stringify([previous.title,previous.animationAction?.slice(0,180)]) : '',
    next ? 'Chuẩn bị cho: '+JSON.stringify(next.title) : '',
    'Ngữ cảnh nối cảnh chỉ để tham khảo hình thức. Không hiển thị dữ kiện ngoài nguồn của cảnh hay tiết lộ đáp án cảnh sau.',
  ].filter(Boolean).join('\n');
  return {angle,title,setting,scenery,direction};
}

// Only new documents opt in. No lesson/user text goes into the runtime marker.
export function markLectureShot(html: string, input: Context) {
  const {setting,title,angle,scenery}=lectureDirection(input);
  return html.replace(/<body\b[^>]*>/i, tag=>tag.replace(/\sdata-(?:lecture-shot|scenery|director-version)=(?:"[^"]*"|'[^']*')/gi,'')
    .replace(/>$/, ' data-lecture-shot="'+setting+' '+title+' '+angle+'" data-director-version="2"'+(scenery?' data-scenery="'+scenery+'"':'')+'>'));
}
