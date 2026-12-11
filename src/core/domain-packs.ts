import type { VideoThemeId } from '@/core/video-dsl';

export type VisualArchetypeId =
  | 'before-after-split'
  | 'route-landmark-map'
  | 'moodboard-60-30-10'
  | 'code-excel-stepper'
  | 'kpi-growth-chart'
  | 'architectural-blueprint'
  | 'civil-pile-stress'
  | 'medical-circulation'
  | 'physics-wave-circuit'
  | 'timeline-case-study';

export interface DomainPackSpec {
  id: string;
  labelVi: string;
  shortLabelVi: string;
  keywords: string[];
  defaultThemeId: VideoThemeId;
  /** Target ratio of real/AI photo scenes (0..1); remainder are H5 SVG+GSAP motion scenes */
  photoSceneRatio: number;
  /** Recommended built-in visual archetypes for this discipline */
  preferredArchetypes: VisualArchetypeId[];
  /** Pedagogy structure fed to Storyboard AI so every faculty feels authentic */
  pedagogyRulesVi: string;
  /** Visual design grammar fed to H5 SVG+GSAP generator */
  visualGrammarVi: string;
  /** Guidance for Wikimedia/AI photo search queries when this faculty needs real visuals */
  photoSearchHintVi: string;
  /** Starter prompt sample for quick testing on Home Hub */
  samplePromptVi: string;
}

export const DOMAIN_PACKS: readonly DomainPackSpec[] = [
  {
    id: 'architecture',
    labelVi: 'Kiến trúc & Quy hoạch',
    shortLabelVi: 'Kiến trúc',
    keywords: ['kiến trúc', 'quy hoạch', 'công trình', 'mặt bằng', 'mặt cắt', 'tỷ lệ vàng', 'đô thị', 'gothic', 'cổ điển', 'nhà ở'],
    defaultThemeId: 'cream-editorial',
    photoSceneRatio: 0,
    preferredArchetypes: ['architectural-blueprint', 'before-after-split', 'timeline-case-study'],
    pedagogyRulesVi:
      'Đi từ hình ảnh công trình thật gây ấn tượng → phân tích mặt bằng, mặt cắt, tỷ lệ vàng & hướng nắng gió bằng sơ đồ H5 → so sánh giải pháp thiết kế tốt và kém → bài học ứng dụng đồ án.',
    visualGrammarVi:
      'Bản vẽ nét kỹ thuật tinh tế (architectural blueprint), mũi tên hướng nắng/gió đối lưu, đường lưới tỷ lệ vàng, mặt cắt không gian 2.5D có lớp chiều sâu và thông số kích thước rõ nét.',
    photoSearchHintVi: 'real landmark architecture building facade interior daylight photography',
    samplePromptVi:
      'Phân tích nguyên lý thông gió tự nhiên và lấy sáng trong nhà ống nhiệt đới Việt Nam qua giải pháp giếng trời và lam chắn nắng.',
  },
  {
    id: 'interior',
    labelVi: 'Thiết kế Đồ họa, Nội thất & Mỹ thuật',
    shortLabelVi: 'Đồ họa & Nội thất',
    keywords: ['thiết kế đồ họa', 'đồ họa', 'đồ hoạ', 'nội thất', 'mỹ thuật', 'trang trí', 'indochine', 'scandinavian', 'minimalist', 'phối màu', 'vật liệu', 'ánh sáng', 'phòng khách', 'không gian sống', 'typography', 'branding', 'nhận diện thương hiệu', 'poster', 'moodboard', 'logo'],
    defaultThemeId: 'cream-editorial',
    photoSceneRatio: 0,
    preferredArchetypes: ['moodboard-60-30-10', 'before-after-split', 'architectural-blueprint'],
    pedagogyRulesVi:
      'Mở bằng tác phẩm/không gian thực tế bắt mắt → bóc tách bảng màu Swatch, lưới bố cục Typography, vật liệu & công năng → so sánh Trước–Sau khi xử lý bố cục/ánh sáng → nguyên tắc ứng dụng đồ án.',
    visualGrammarVi:
      'Phong cách Tạp chí Thiết kế & Behance / Architectural Digest: nền giấy mỹ thuật mịn sạch (KHÔNG lưới kỹ thuật), thẻ Moodboard & mẫu màu Swatch kèm mã HEX, Specimen lưới Typography, đối chiếu Trước–Sau trực quan.',
    photoSearchHintVi: 'interior design graphic design typography studio editorial natural materials photography',
    samplePromptVi:
      'Giải thích quy tắc phối màu 60-30-10, lưới bố cục thị giác và cách kết hợp vật liệu gỗ, mây tre trong thiết kế nội thất Indochine.',
  },
  {
    id: 'cs-general',
    labelVi: 'CNTT, Tin học & Điện – Điện tử',
    shortLabelVi: 'CNTT & Điện tử',
    keywords: ['tin đại cương', 'tin học', 'cntt', 'công nghệ thông tin', 'lập trình', 'thuật toán', 'excel', 'word', 'mạng', 'ai', 'trí tuệ', 'python', 'rust', 'cơ sở dữ liệu', 'cpu', 'ram', 'điện tử', 'vi mạch', 'bán dẫn', 'iot', 'vi điều khiển', 'oscilloscope', 'viễn thông', 'nhúng'],
    defaultThemeId: 'midnight-tech',
    photoSceneRatio: 0,
    preferredArchetypes: ['code-excel-stepper', 'kpi-growth-chart'],
    pedagogyRulesVi:
      'Mở bằng bài toán thực tế sinh viên gặp hàng ngày (Code, Excel, mạch điện tử/IoT, thuật toán, bảo mật) → mô phỏng trực quan từng bước chạy dữ liệu hoặc tín hiệu điện (step-by-step) với thông số cụ thể → so sánh cách cũ vs tối ưu → tóm tắt ghi nhớ.',
    visualGrammarVi:
      'Phong cách Fireship / 3Blue1Brown / Branch Education: khung chạy Code/Excel tô sáng từng dòng, sơ đồ mạch điện tử & sóng Oscilloscope (AC/DC/PWM/RLC), luồng tín hiệu cảm biến IoT/gói tin chạy mượt, khối Stack/Heap sắc nét.',
    photoSearchHintVi: 'computer hardware electronics circuit board microcontroller data center workspace',
    samplePromptVi:
      'Giải thích trực quan cách hàm VLOOKUP và XLOOKUP trong Excel tìm kiếm dữ liệu qua bảng điểm sinh viên kèm ví dụ lỗi thường gặp.',
  },
  {
    id: 'mathematics',
    labelVi: 'Toán học & Hình học Không gian',
    shortLabelVi: 'Toán & Hình học 3D',
    keywords: [
      'toán',
      'đạo hàm',
      'tích phân',
      'giải tích',
      'đại số',
      'ma trận',
      'định thức',
      'vector',
      'vectơ',
      'xác suất',
      'hình học',
      'hình học không gian',
      'hình chóp',
      'lăng trụ',
      'lập phương',
      'khối cầu',
      'mặt cầu',
      'mặt phẳng',
      'oxyz',
      'tọa độ',
      'parabol',
      'hàm số',
      'phương trình',
      'lượng giác',
      'số phức',
      'logarit',
      'riemann',
      'tiếp tuyến',
      'đa diện',
      'mặt nón',
      'mặt trụ',
    ],
    defaultThemeId: 'midnight-tech',
    photoSceneRatio: 0,
    preferredArchetypes: ['code-excel-stepper', 'kpi-growth-chart', 'before-after-split'],
    pedagogyRulesVi:
      'Phong cách 3Blue1Brown: mở đầu bằng trực giác hình học → trình bày công thức LaTeX chuẩn (KaTeX) → minh họa đồ thị 2D chính xác (đạo hàm tiếp tuyến, tổng Riemann, biến đổi ma trận) HOẶC hình khối không gian Oxyz xoay góc nhìn kèm nét đứt chuẩn sách giáo khoa → chốt định lý và ví dụ có số cụ thể.',
    visualGrammarVi:
      'Sử dụng thư viện offline window.katex / window.MathViz để vẽ công thức LaTeX sắc nét, hệ trục Oxy / Oxyz chính xác, đồ thị y = f(x), tiếp tuyến trượt, tổng Riemann, lưới biến đổi ma trận và khối hình học không gian 3D (hình chóp, lăng trụ, mặt cong z = f(x,y)) có nét đứt cạnh khuất và đường cao.',
    photoSearchHintVi: 'mathematics geometry 3d diagram',
    samplePromptVi:
      'Giải thích trực quan ý nghĩa hình học của đạo hàm tiếp tuyến, tích phân Riemann và cách tính thể tích hình chóp S.ABCD trong không gian Oxyz.',
  },
  {
    id: 'economics',
    labelVi: 'Kế toán, Tài chính – Ngân hàng & Kinh tế',
    shortLabelVi: 'Kế toán & Tài chính',
    keywords: ['kế toán', 'kiểm toán', 'định khoản', 'bút toán', 'chữ t', 'bảng cân đối', 'thuế', 'kinh tế', 'tài chính', 'ngân hàng', 'cbdc', 'tiền tệ', 'tiền mặt', 'tiền gửi', 'khối tiền', 'tiền rộng', 'ngân hàng trung ương', 'thanh toán', 'chính sách tiền tệ', 'tín dụng', 'qtkd', 'quản trị', 'marketing', 'lãi kép', 'cung cầu', 'lạm phát', 'chứng khoán', 'cổ phiếu', 'trái phiếu', 'lãi suất', 'doanh nghiệp', 'logistics', 'evm', 'giá trị thu được', 'earned value', 'quản lý dự án', 'ngân sách dự án', 'cpi', 'spi', 's-curve'],
    defaultThemeId: 'cream-editorial',
    photoSceneRatio: 0,
    preferredArchetypes: ['kpi-growth-chart', 'before-after-split', 'timeline-case-study'],
    pedagogyRulesVi:
      'Mở bằng bài toán tiền bạc / sổ sách / thị trường sát thực tế → minh họa bằng Tài khoản Chữ T Nợ–Có, Thác dòng tiền Waterfall, Biểu đồ Cung–Cầu hoặc Con số KPI phóng đại kiểu The Economist → chạy 1 ví dụ định lượng thực tế → chốt quy tắc quyết định.',
    visualGrammarVi:
      'Phong cách Tạp chí Kinh tế The Economist / Bloomberg / Financial Times: nền giấy báo chí sáng sạch có đường kẻ ngang mảnh (KHÔNG lưới ô vuông IT!), vạch nhấn trên đỉnh, tiêu đề Serif căn trái, Chữ T Kế toán Nợ/Có, Số liệu Khổng lồ KPI, Ma trận 2×2 McKinsey và Thác dòng tiền Waterfall.',
    photoSearchHintVi: 'financial district business economy stock market banking office commerce',
    samplePromptVi:
      'Giải thích nguyên tắc định khoản Nợ – Có trên Tài khoản Chữ T và cách lập Bảng cân đối kế toán qua ví dụ thực tế doanh nghiệp.',
  },
  {
    id: 'tourism',
    labelVi: 'Du lịch, Nhà hàng & Khách sạn',
    shortLabelVi: 'Du lịch',
    keywords: ['du lịch', 'khách sạn', 'nhà hàng', 'lữ hành', 'hướng dẫn viên', 'di sản', 'hội an', 'huế', 'đà nẵng', 'văn hóa', 'ẩm thực', 'tour', 'hospitality', 'resort'],
    defaultThemeId: 'cream-editorial',
    photoSceneRatio: 0,
    preferredArchetypes: ['route-landmark-map', 'timeline-case-study', 'before-after-split'],
    pedagogyRulesVi:
      'Mở bằng hình ảnh điểm đến / trải nghiệm du lịch đầy cảm hứng → định vị trên bản đồ lộ trình động kèm khoảng cách & điểm nhấn văn hóa → phân tích giá trị di sản hoặc quy trình phục vụ chuẩn 5 sao → tình huống xử lý thực tế cho sinh viên ngành du lịch.',
    visualGrammarVi:
      'Phong cách Tạp chí Du lịch NatGeo / Condé Nast Traveler: nền giấy bưu thiếp ấm thanh lịch (KHÔNG lưới kỹ thuật), bản đồ tuyến điểm đường bay nét đứt, thẻ lịch trình Boarding Pass / Itinerary, quy trình phục vụ 5 sao.',
    photoSearchHintVi: 'vietnam heritage landmark tourism destination boutique hotel culture scenic landscape',
    samplePromptVi:
      'Khám phá giá trị kiến trúc giao thoa Việt – Nhật – Hoa tại Phố cổ Hội An và thiết kế lộ trình thuyết minh tour nửa ngày hấp dẫn.',
  },
  {
    id: 'civil',
    labelVi: 'Xây dựng, Cầu đường & Kết cấu',
    shortLabelVi: 'Xây dựng & Cầu đường',
    keywords: ['xây dựng', 'cầu đường', 'nền móng', 'kết cấu', 'cọc', 'bê tông', 'cốt thép', 'địa kỹ thuật', 'dầm', 'cột', 'thép', 'mặt đường', 'nhịp cầu'],
    defaultThemeId: 'cream-editorial',
    photoSceneRatio: 0,
    preferredArchetypes: ['civil-pile-stress', 'architectural-blueprint', 'before-after-split'],
    pedagogyRulesVi:
      'Mở bằng công trình / sự cố thực tế ngoài công trường → cắt lớp phân tích đường truyền lực, bóng ứng suất, kết cấu nhịp cầu/móng → so sánh thi công sai vs đúng tiêu chuẩn TCVN → công thức & khoảng cách an toàn cần nhớ.',
    visualGrammarVi:
      'Phong cách ArchDaily / Engineering Explained: mặt cắt kết cấu cầu đường & địa tầng kỹ thuật, mũi tên tải trọng đỏ đậm, đường kích thước mm/m/kN, bóng ứng suất đổi màu và bảng thông số chuẩn TCVN.',
    photoSearchHintVi: 'civil engineering bridge construction highway structural concrete foundation',
    samplePromptVi:
      'Giải thích cơ chế chịu lực của dầm cầu bê tông cốt thép dự ứng lực và tương tác ứng suất nhóm cọc móng cầu.',
  },
  {
    id: 'medical',
    labelVi: 'Y khoa & Sinh học',
    shortLabelVi: 'Y khoa',
    keywords: ['y khoa', 'sinh học', 'dược', 'tim', 'máu', 'tế bào', 'giải phẫu', 'bệnh', 'miễn dịch', 'thần kinh', 'điều dưỡng'],
    defaultThemeId: 'emerald-science',
    photoSceneRatio: 0,
    preferredArchetypes: ['medical-circulation', 'before-after-split', 'timeline-case-study'],
    pedagogyRulesVi:
      'Mở bằng con số ấn tượng về cơ thể sống → mô phỏng giải phẫu/cơ chế sinh lý từng nhịp hoạt động → đối chiếu trạng thái khỏe mạnh vs bệnh lý → lời khuyên lâm sàng/phòng ngừa.',
    visualGrammarVi:
      'Sơ đồ giải phẫu vector sạch đẹp, hạt hồng cầu/xung thần kinh chạy dọc mạch máu, đồng hồ thông số sinh học (mmHg, BPM, SpO2) cập nhật động.',
    photoSearchHintVi: 'medical science microscope biology laboratory healthcare',
    samplePromptVi:
      'Giải thích cơ chế tim co bóp đẩy máu giàu oxy nuôi cơ thể và đưa máu nghèo oxy về phổi trao đổi khí.',
  },
  {
    id: 'law-social',
    labelVi: 'Luật, Xã hội & Truyền thông',
    shortLabelVi: 'Luật & XH',
    keywords: ['luật', 'pháp lý', 'hợp đồng', 'lịch sử', 'xã hội', 'truyền thông', 'báo chí', 'tâm lý', 'triết học', 'chính trị'],
    defaultThemeId: 'slate-academic',
    photoSceneRatio: 0,
    preferredArchetypes: ['timeline-case-study', 'before-after-split', 'kpi-growth-chart'],
    pedagogyRulesVi:
      'Mở bằng tình huống/vụ việc thực tế gây tranh luận → tách các nguyên tắc pháp lý / bối cảnh lịch sử theo trục thời gian rõ ràng → đối chiếu 2 trường hợp (hợp lệ vs vô hiệu) → kết luận nguyên tắc áp dụng.',
    visualGrammarVi:
      'Trục thời gian sự kiện chạy sáng từng mốc, cán cân/bảng đối chiếu 2 cột rõ ràng, thẻ trích dẫn điều khoản & sơ đồ mối quan hệ giữa các bên.',
    photoSearchHintVi: 'courthouse law library history museum media studio editorial',
    samplePromptVi:
      'Phân biệt điều kiện có hiệu lực của hợp đồng dân sự và 3 tình huống khiến hợp đồng bị tuyên vô hiệu qua ví dụ mua bán nhà đất.',
  },
  {
    id: 'physics-eng',
    labelVi: 'Khoa học, Vật lý & Kỹ thuật',
    shortLabelVi: 'Vật lý & KT',
    keywords: ['vật lý', 'hóa học', 'toán', 'điện', 'cơ khí', 'tự động hóa', 'robot', 'mạch', 'sóng', 'nhiệt', 'quang'],
    defaultThemeId: 'slate-academic',
    photoSceneRatio: 0,
    preferredArchetypes: ['physics-wave-circuit', 'kpi-growth-chart', 'before-after-split'],
    pedagogyRulesVi:
      'Mở bằng hiện tượng tự nhiên/kỹ thuật thú vị → trực quan hóa định luật bằng mô phỏng sóng/hạt/lực động → thay số vào 1 ví dụ bài tập cụ thể → ứng dụng trong đời sống hiện đại.',
    visualGrammarVi:
      'Sóng hình sin, dòng electron chuyển động trong mạch RLC, véc-tơ lực đổi độ dài/góc động, biểu đồ hàm số chuẩn phòng thí nghiệm.',
    photoSearchHintVi: 'physics laboratory engineering robotics electronics energy',
    samplePromptVi:
      'Mô phỏng trực quan hiện tượng cộng hưởng điện trong mạch RLC nối tiếp và cách bộ thu sóng Radio chọn đúng kênh phát.',
  },
  {
    id: 'languages',
    labelVi: 'Ngoại ngữ (Tiếng Anh · Tiếng Trung Quốc)',
    shortLabelVi: 'Ngoại ngữ (Anh · Trung)',
    keywords: ['tiếng anh', 'tiếng trung', 'trung quốc', 'hán ngữ', 'chữ hán', 'pinyin', 'hsk', 'thanh điệu', 'ngoại ngữ', 'ielts', 'toeic', 'tiếng nhật', 'tiếng hàn', 'ngữ pháp', 'giao tiếp', 'sư phạm', 'giáo dục'],
    defaultThemeId: 'cream-editorial',
    photoSceneRatio: 0,
    preferredArchetypes: ['before-after-split', 'timeline-case-study'],
    pedagogyRulesVi:
      'Mở bằng lỗi sai kinh điển hoặc tình huống giao tiếp gần gũi → bóc tách cấu trúc câu bằng khối ghép màu Lego (KHÔNG sơ đồ khối IT) / ô Điền tự cách 田字格 & 4 thanh điệu / hội thoại Messenger 2 nhân vật → đối chiếu ❌ Sai vs ✅ Chuẩn bản xứ → thẻ Flashcard ghi nhớ.',
    visualGrammarVi:
      'Phong cách Duolingo / HelloChinese / English with Lucy: nền giấy sáng ấm thân thiện (KHÔNG lưới ô vuông, KHÔNG hộp vuông neon + mũi tên IT!), bong bóng hội thoại 2 nhân vật, thanh ghép câu ngữ pháp màu Lego, ô Điền tự cách 田字格 nét đỏ & đường cao độ 4 thanh điệu, bảng ❌ Sai vs ✅ Chuẩn bản xứ.',
    photoSearchHintVi: 'coffee shop conversation study library travel street culture lifestyle',
    samplePromptVi:
      'Lộ trình học tiếng Trung giao tiếp cho người mới bắt đầu: Pinyin, 4 thanh điệu, cấu trúc phủ định nghi vấn và hội thoại thực tế.',
  },
];

/**
 * Resolves a teacher's chosen or custom-typed domain into a structured DomainPackSpec.
 * If the teacher enters a brand-new discipline outside the 10 presets, dynamically synthesizes
 * a tailored pack so the platform gracefully covers 100% of university subjects.
 */
export function isMathOrGeometryTopic(text: string): boolean {
  const hay = (text || '').toLowerCase();
  const mathPack = DOMAIN_PACKS.find((p) => p.id === 'mathematics');
  if (!mathPack) return false;
  return mathPack.keywords.some((kw) => hay.includes(kw));
}

const SKETCH_DESIGN_KEYWORDS = [
  'phác thảo',
  'ký họa',
  'vẽ nét',
  'vẽ tay',
  'nét vẽ',
  'phối cảnh',
  'điểm tụ',
  'bóng đổ',
  'gạch bóng',
  'tỷ lệ vàng',
  'bố cục',
  'đồ họa',
  'mỹ thuật',
  'hội họa',
  'hình họa',
  'kiến trúc',
  'mặt bằng',
  'mặt cắt',
  'mặt đứng',
  'nội thất',
  'typography',
  'sketch',
  'rough',
  'wireframe',
  'hatching',
  'điêu khắc',
];

export function isSketchOrDesignTopic(text: string): boolean {
  const hay = (text || '').toLowerCase();
  return SKETCH_DESIGN_KEYWORDS.some((kw) => hay.includes(kw));
}

export function resolveDomainPack(domainInput?: string, promptHint = ''): DomainPackSpec {
  const raw = (domainInput ?? '').trim();
  const isAuto =
    !raw ||
    raw.toLowerCase() === 'auto' ||
    raw.toLowerCase().includes('tự động');
  const hay = isAuto ? promptHint.toLowerCase() : `${raw} ${promptHint}`.toLowerCase();

  // Exact id or label match first (only when user explicitly picked a preset domain)
  if (!isAuto) {
    const exact = DOMAIN_PACKS.find(
      (p) => p.id === raw.toLowerCase() || p.labelVi.toLowerCase() === raw.toLowerCase(),
    );
    if (exact) return exact;
  }

  // Keyword match across all 10 curated packs (require higher confidence in Auto mode so general science/astronomy never gets hijacked!)
  let best: DomainPackSpec | null = null;
  let bestScore = 0;
  for (const pack of DOMAIN_PACKS) {
    let score = 0;
    for (const kw of pack.keywords) {
      if (hay.includes(kw)) score += kw.length > 5 ? 3 : 2;
    }
    if (score > bestScore) {
      bestScore = score;
      best = pack;
    }
  }
  const minThreshold = isAuto ? 4 : 2;
  if (best && bestScore >= minThreshold) return best;

  // Dynamic neutral pack that follows the user's EXACT topic with 100% H5 Vector SVG
  const customLabel = isAuto ? 'Tự động theo chủ đề' : raw;
  return {
    id: 'custom-auto',
    labelVi: customLabel,
    shortLabelVi: isAuto ? 'Tự động (AI)' : customLabel.slice(0, 16),
    keywords: [],
    defaultThemeId: 'midnight-tech',
    photoSceneRatio: 0,
    preferredArchetypes: ['timeline-case-study', 'before-after-split', 'kpi-growth-chart'],
    pedagogyRulesVi: isAuto
      ? 'Bám sát 100% ĐÚNG chủ đề người dùng nhập (TUYỆT ĐỐI KHÔNG tự bẻ lái sang chuyên ngành khác!). Mở đầu cuốn hút → giải thích trực quan từng cơ chế/thành phần với số liệu cụ thể → so sánh hoặc ví dụ sinh động → tổng kết dễ nhớ.'
      : `Mở đầu bằng câu hỏi/tình huống thực tiễn hấp dẫn trong ngành ${customLabel} → giải thích cơ chế cốt lõi bằng sơ đồ trực quan → minh hoạ bằng ít nhất 2 ví dụ thực tế có số liệu hoặc so sánh Đúng–Sai → kết luận quy tắc ứng dụng.`,
    visualGrammarVi: isAuto
      ? 'Hoạt hình H5 SVG 2D học thuật chuẩn xác theo ĐÚNG bản chất chủ đề người dùng yêu cầu (VD: Thiên văn/Hệ Mặt Trời vẽ quỹ đạo hành tinh & tỷ lệ khoảng cách; Sinh học vẽ tế bào/cơ quan; Toán/Lý vẽ đồ thị & vectơ lực; CNTT vẽ luồng dữ liệu/bộ nhớ), chuyển động mượt mà bằng GSAP.'
      : `Sơ đồ SVG 2D trực quan đúng bản chất ngành ${customLabel}, kết hợp biểu đồ số liệu nhảy động, dòng chảy nhân quả có hạt chuyển động và nhãn tiếng Việt ngắn gọn sắc nét.`,
    photoSearchHintVi: `${customLabel} educational diagram`,
    samplePromptVi: `Giải thích trực quan khái niệm cốt lõi và ví dụ thực tế quan trọng nhất trong chủ đề ${customLabel}.`,
  };
}
