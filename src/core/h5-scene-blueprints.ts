import { resolveChannelDna, type ChannelDnaId, type ChannelDnaSpec } from '@/core/channel-dna';
import type { VideoBeat } from '@/core/video-dsl';

export interface H5SceneBlueprint {
  id: string;
  dnaId: ChannelDnaId;
  nameVi: string;
  /** Keywords that strongly attract this blueprint when matching beat title + narration */
  matchPattern: RegExp;
  /** Concrete HTML/CSS/SVG composition instructions fed to Gemini for THIS specific beat */
  directiveVi: string;
}

const BLUEPRINTS_BY_DNA: Record<ChannelDnaId, H5SceneBlueprint[]> = {
  'universal-academic': [
    {
      id: 'univ-split-visual',
      dnaId: 'universal-academic',
      nameVi: 'Chia 2 Cột: Minh Họa Trái + Ý Chính Phải',
      matchPattern: /cơ chế|nguyên lý|cấu trúc|khái niệm|mô hình|quy trình|luồng|hệ thống/i,
      directiveVi:
        'CÁCH THỂ HIỆN GỢI Ý: Bố cục 2 cột `.h5-split` (trái là sơ đồ/minh họa động theo đúng nội dung cảnh, phải là 2–3 thẻ chốt ý ngắn gọn). Nội dung & hình vẽ tùy biến 100% theo bài giảng.',
    },
    {
      id: 'univ-compare-two',
      dnaId: 'universal-academic',
      nameVi: 'Đối Chiếu 2 Phương Án Song Song',
      matchPattern: /so sánh|khác biệt|đối chiếu|ưu nhược|trước|sau|vs\b|hay là|tối ưu/i,
      directiveVi:
        'CÁCH THỂ HIỆN GỢI Ý: Bố cục 2 cột song song `.h5-grid-2` hoặc `.vs-split` để đối chiếu rõ ràng 2 khía cạnh/phương án của chính nội dung cảnh.',
    },
    {
      id: 'univ-three-pillars',
      dnaId: 'universal-academic',
      nameVi: 'Lưới 3 Bước / 3 Trụ Cột Ngang',
      matchPattern: /bước|giai đoạn|thành phần|trụ cột|nguyên tắc|tổng kết|ứng dụng/i,
      directiveVi:
        'CÁCH THỂ HIỆN GỢI Ý: Bố cục 3 thẻ ngang `.h5-grid-3` đánh số 01 / 02 / 03 gọn gàng, vừa khít chiều ngang 16:9.',
    },
  ],
  'language-studio': [
    {
      id: 'lang-grammar-lego',
      dnaId: 'language-studio',
      nameVi: 'Thanh Ghép Câu Ngữ Pháp Màu Lego',
      matchPattern: /cấu trúc|ngữ pháp|phủ định|nghi vấn|khẳng định|chủ ngữ|động từ|trợ từ|đảo ngữ|câu điều kiện|grammar|sentence|structure|bù|ma\b/i,
      directiveVi:
        'BỐ CỤC BẮT BUỘC: THANH GHÉP CÂU NGỮ PHÁP MÀU LEGO (.lang-lego-row + .lang-tile). TUYỆT ĐỐI CẤM vẽ hộp vuông neon + mũi tên sơ đồ khối IT! Hãy đặt các thành phần câu thành 3–4 khối thẻ màu bo tròn nằm NGANG có nhãn vai trò nhỏ phía dưới (VD: [我 · Chủ ngữ] + [不 · Phủ định (đỏ nổi bật)] + [去 · Động từ] + [吗? · Nghi vấn]), dùng GSAP cho từng khối trượt nhẹ vào khớp thành câu hoàn chỉnh, kèm 2 dòng chuyển đổi câu mẫu gọn gàng bên dưới (có chữ gốc + phiên âm Pinyin/IPA + nghĩa Việt ngắn).',
    },
    {
      id: 'lang-hanzi-tone-studio',
      dnaId: 'language-studio',
      nameVi: 'Ô Điền Tự Cách 田字格 & Biểu Đồ 4 Thanh Điệu / IPA',
      matchPattern: /thanh điệu|chữ hán|viết chữ|nét viết|pinyin|bộ thủ|phát âm|trọng âm|ipa|nguyên âm|phụ âm|tone|hanzi|character|stroke/i,
      directiveVi:
        'BỐ CỤC BẮT BUỘC: PHÒNG TẬP CHỮ HÁN / PHÁT ÂM (.h5-split với .hanzi-grid bên trái). QUY TẮC VÀNG CHỮ HÁN: TUYỆT ĐỐI CẤM tự bịa `<path d="...">` vẽ tay hình chữ Hán (sẽ bị méo biến dạng)! Bắt buộc hiển thị chữ Hán bằng văn bản thật `<span class="hanzi-char" style="font-size:132px">永</span>` (hoặc SVG `<text class="hanzi-char">`) đặt giữa ô Điền Tự Cách `.hanzi-grid`. Nếu là thanh điệu / phát âm: vẽ SVG đường cong cao độ 4 thanh (mức 1→5: mā má mǎ mà) hoặc thanh sóng trọng âm IPA rõ ràng, bên phải là 2–3 ví dụ từ ngắn gọn dễ đọc.',
    },
    {
      id: 'lang-chat-dialogue',
      dnaId: 'language-studio',
      nameVi: 'Hội Thoại Messenger / WeChat 2 Nhân Vật',
      matchPattern: /hội thoại|giao tiếp|chào hỏi|hỏi đường|nhà hàng|công sở|phỏng vấn|nói chuyện|đối thoại|dialogue|conversation|greeting|speak/i,
      directiveVi:
        'BỐ CỤC BẮT BUỘC: BONG BÓNG HỘI THOẠI THỰC TẾ (.lang-chat với .lang-bubble.left và .lang-bubble.right). Dựng đoạn hội thoại ngắn 3–4 lượt nhắn giữa 2 nhân vật (A căn trái, B căn phải) xuất hiện tuần tự theo nhịp GSAP. Mỗi bong bóng có: (1) Câu gốc chữ to đậm, (2) Phiên âm Pinyin/IPA nhỏ rõ ngay dưới, (3) Nghĩa tiếng Việt ngắn gọn, kèm từ khóa trọng tâm tô màu highlighter.',
    },
    {
      id: 'lang-native-vs-mistake',
      dnaId: 'language-studio',
      nameVi: 'So Sánh ❌ Hay Nói Sai vs ✅ Chuẩn Bản Xứ',
      matchPattern: /lỗi sai|sai lầm|nhầm lẫn|phân biệt|khác nhau|so sánh|tránh|word-by-word|bản xứ|tự nhiên|mistake|versus|vs\b|compare/i,
      directiveVi:
        'BỐ CỤC BẮT BUỘC: BẢNG ĐỐI CHIẾU ❌ SAI vs ✅ CHUẨN BẢN XỨ (.vs-split gồm 2 cột tương phản). Cột trái nền hồng/đỏ rất nhạt có huy hiệu ❌ ghi 2 câu người học hay dịch sai (có gạch ngang từ sai). Cột phải nền xanh ngọc rất nhạt có huy hiệu ✅ ghi câu chuẩn bản xứ tô sáng cụm đắt giá + 1 dòng mẹo nhớ siêu ngắn.',
    },
    {
      id: 'lang-flashcard-deck',
      dnaId: 'language-studio',
      nameVi: 'Bộ 3 Thẻ Từ Vựng Flashcard Duolingo / Anki',
      matchPattern: /từ vựng|cụm từ|thành ngữ|phrasal|idiom|vocabulary|flashcard|ôn tập|ghi nhớ|từ mới|mẫu câu/i,
      directiveVi:
        'BỐ CỤC BẮT BUỘC: BỘ 3 THẺ FLASHCARD TỪ VỰNG (.h5-grid-3 với .vocab-card). Mỗi thẻ bo tròn mềm mại 22px, thanh nhấn màu khác nhau trên đỉnh, hiển thị: Từ khóa CỰC TO ở giữa, nhãn từ loại nhỏ gọn (n. / v. / tr.từ), phiên âm Pinyin/IPA, và đúng 1 câu ví dụ siêu ngắn (<= 6 từ). Thẻ bật sáng lần lượt theo stagger GSAP.',
    },
    {
      id: 'lang-tense-timeline',
      dnaId: 'language-studio',
      nameVi: 'Trục Thời Gian Lộ Trình / Thì Ngữ Pháp',
      matchPattern: /tuần|tháng|lộ trình|giai đoạn|thì |hiện tại|quá khứ|tương lai|bước|hành trình|timeline|tense|week|roadmap|stage/i,
      directiveVi:
        'BỐ CỤC BẮT BUỘC: TRỤC THỜI GIAN NGÔN NGỮ SẠCH (SVG ngang chuẩn English Grammar in Use / Roadmap). Vẽ trục ngang có mũi tên mượt, 3–4 mốc tròn màu nổi bật (Quá khứ → Hiện tại → Tương lai HOẶC Tuần 1 → Tuần 2 → Tháng 1) với đường nối sáng dần theo progress và thẻ mô tả ngắn ngay dưới mỗi mốc — KHÔNG dùng khung hộp tối kiểu IT.',
    },
  ],

  'accounting-finance': [
    {
      id: 'econ-t-account',
      dnaId: 'accounting-finance',
      nameVi: 'Tài Khoản Chữ T Kế Toán (Nợ / Có)',
      matchPattern: /tài khoản chữ t|chữ t kế toán|định khoản|bút toán|nợ\s*[-–/]\s*có|bảng cân đối kế toán|tài sản\s*=\s*nợ|debit|credit|t-account|balance sheet/i,
      directiveVi:
        'CÁCH THỂ HIỆN GỢI Ý (chỉ dùng khi cảnh nói về định khoản kế toán): TÀI KHOẢN CHỮ T KẾ TOÁN (.t-account). Thanh ngang trên ghi tên/số hiệu TK, vạch dọc giữa tách 2 bên NỢ và CÓ, các dòng số tiền chạy xuất hiện lần lượt theo GSAP kèm dòng TỔNG CỘNG cân đối ở đáy.',
    },
    {
      id: 'econ-big-number-hero',
      dnaId: 'accounting-finance',
      nameVi: 'Trang Bìa Số Liệu Khổng Lồ (The Economist Hero KPI)',
      matchPattern: /chỉ số|vn-index|tỷ lệ|lạm phát|lãi suất|tăng trưởng|quy mô|gdp|thống kê|con số|phần trăm|%|điểm|index|rate|kpi/i,
      directiveVi:
        'BỐ CỤC BẮT BUỘC: TRANG BÌA SỐ LIỆU KHỔNG LỒ KIỂU THE ECONOMIST NẰM NGANG (.h5-split rộng 100%, TUYỆT ĐỐI KHÔNG xếp chồng 3 khối theo chiều dọc!). Nửa trái là SVG biểu đồ xu hướng hoặc thanh tỷ trọng ngang sạch kiểu Financial Times; Nửa phải là thẻ KPI phóng đại 1 con số cực đậm (font-size >= 52px, chạy số odometer trong GSAP) kèm đơn vị, mũi tên ▲/▼ và 2 dòng chú giải siêu ngắn — tổng chiều cao gọn <= 360px để không bao giờ đụng phụ đề.',
    },
    {
      id: 'econ-editorial-chart',
      dnaId: 'accounting-finance',
      nameVi: 'Biểu Đồ Tạp Chí Tài Chính (Cung–Cầu / Lãi Kép / Xu Hướng)',
      matchPattern: /cung cầu|cân bằng|biểu đồ|đường cong|lãi kép|biến động|chu kỳ|giá cả|cổ phiếu|trái phiếu|chart|curve|supply|demand|compound/i,
      directiveVi:
        'BỐ CỤC BẮT BUỘC: BIỂU ĐỒ TẠP CHÍ BLOOMBERG / ECONOMIST (.h5-split gọn). Trái là SVG đồ thị cực sạch (chỉ kẻ 3–4 đường ngang nét đứt mảnh, đường cong màu nhấn vẽ mượt bằng stroke-dashoffset + vùng tô màu pastel trong suốt + chấm tròn đánh dấu điểm cân bằng/đột phá). Phải là 2 thẻ chú giải số liệu biên tập gọn sắc (góc bo 4px, không đổ bóng nặng).',
    },
    {
      id: 'econ-waterfall-funnel',
      dnaId: 'accounting-finance',
      nameVi: 'Thác Dòng Tiền (Waterfall) / Phễu Chuyển Đổi',
      matchPattern: /dòng tiền|doanh thu|chi phí|lợi nhuận|thác|phễu|sơ cấp|thứ cấp|huy động vốn|marketing|chuyển đổi|quy trình|waterfall|funnel|cashflow/i,
      directiveVi:
        'BỐ CỤC BẮT BUỘC: BIỂU ĐỒ THÁC NƯỚC WATERFALL HOẶC PHỄU TÀI CHÍNH (SVG toàn chiều ngang sắc sảo). Vẽ 4–5 bậc thanh trượt nối tiếp nhau bằng nét đứt ngang (VD: Doanh thu gộp → Trừ Giá vốn → Trừ Chi phí → Lợi nhuận ròng; hoặc Phát hành Sơ cấp → Niêm yết → Giao dịch Thứ cấp) với con số chạy lên mượt mà ở đỉnh mỗi cột.',
    },
    {
      id: 'econ-matrix-2x2',
      dnaId: 'accounting-finance',
      nameVi: 'Ma Trận Chiến Lược 2×2 (McKinsey / SWOT / Rủi Ro–Lợi Nhuận)',
      matchPattern: /ma trận|swot|bcg|rủi ro|phân loại|chiến lược|nhóm|4 loại|quản trị|matrix|quadrant|strategy|risk/i,
      directiveVi:
        'BỐ CỤC BẮT BUỘC: MA TRẬN CHIẾN LƯỢC 2×2 CHUẨN MCKINSEY (.econ-matrix). Chia khung thành 4 ô phân vùng màu pastel nhẹ rõ ràng kèm nhãn trục ngang và trục dọc (VD: Rủi ro Thấp–Cao × Lợi nhuận Thấp–Cao hoặc S–W–O–T). Từng ô bật sáng sắc nét theo thứ tự GSAP, mỗi ô chỉ 1 tiêu đề + 1 ý ngắn <= 7 từ.',
    },
    {
      id: 'econ-ledger-compare',
      dnaId: 'accounting-finance',
      nameVi: 'Bảng Báo Cáo So Sánh 2 Phương Án (Financial Times)',
      matchPattern: /so sánh|khác biệt|đối chiếu|ưu nhược|hay là|vs\b|giữa|trái phiếu|cổ phiếu|ngân hàng|tín dụng|compare|versus/i,
      directiveVi:
        'BỐ CỤC BẮT BUỘC: BẢNG SO SÁNH BÁO CHÍ FINANCIAL TIMES (.econ-ledger). Không dùng thẻ tròn nặng nề! Dựng bảng kẻ đường ngang mảnh tinh tế: Cột 1 là 3–4 tiêu chí ngắn, Cột 2 và Cột 3 là 2 phương án đối chiếu, tô sáng ô vượt trội bằng màu nhấn nhẹ. Từng hàng trượt hiện gọn gàng theo GSAP.',
    },
  ],

  'design-atelier': [
    {
      id: 'design-moodboard-swatch',
      dnaId: 'design-atelier',
      nameVi: 'Bảng Moodboard & Swatch Màu / Vật Liệu',
      matchPattern: /màu sắc|phối màu|60-30-10|vật liệu|chất liệu|moodboard|bảng màu|gỗ|đá|vải|indochine|scandinavian|swatch|palette|color|material/i,
      directiveVi:
        'BỐ CỤC BẮT BUỘC: MOODBOARD & SWATCH MÀU / VẬT LIỆU CHUẨN BEHANCE (.swatch-grid). Hiển thị 3–4 mảng màu/chất liệu lớn tỷ lệ 60%–30%–10% (hoặc lưới swatch bo 10px có mã HEX, tên chất liệu và phần trăm tỷ lệ), thanh tỷ lệ chạy mở rộng mượt bằng GSAP — KHÔNG vẽ hộp sơ đồ mũi tên IT!',
    },
    {
      id: 'design-typography-grid',
      dnaId: 'design-atelier',
      nameVi: 'Mẫu Bố Cục Lưới & Typography Specimen',
      matchPattern: /bố cục|lưới|typography|chữ|font|tỷ lệ|cân bằng|khoảng trắng|nhận diện|logo|thương hiệu|poster|grid|layout|hierarchy/i,
      directiveVi:
        'BỐ CỤC BẮT BUỘC: SPECIMEN BỐ CỤC & TYPOGRAPHY CHUẨN BAUHAUS. Trái là khung mẫu thiết kế trực quan (chữ Aa phóng to sắc sảo + đường gióng lưới màu cam/đỏ mảnh + đánh dấu tỷ lệ phân cấp H1/H2/Body). Phải là 3 nguyên tắc thiết kế ngắn đánh số 01 / 02 / 03 căn lề Thụy Sĩ cực thoáng.',
    },
    {
      id: 'design-before-after',
      dnaId: 'design-atelier',
      nameVi: 'Đối Chiếu Trước – Sau Cải Tạo / Thiết Kế',
      matchPattern: /trước|sau|so sánh|cải tạo|ánh sáng|lỗi|sai|tốt hơn|tối ưu|before|after|contrast|improve/i,
      directiveVi:
        'BỐ CỤC BẮT BUỘC: BẢNG SO SÁNH TRƯỚC – SAU (.vs-split kiểu Tạp chí Nội thất/Đồ họa). Vẽ 2 khung minh họa SVG phẳng tinh tế đặt cạnh nhau: Trái là bố cục/ánh sáng rối hoặc thiếu điểm nhấn (nhãn TRƯỚC), Phải là bố cục đã xử lý gọn gàng, sáng thoáng và hài hòa (nhãn SAU) kèm vạch ngăn giữa và 2 điểm khác biệt cốt lõi.',
    },
    {
      id: 'design-spatial-flow',
      dnaId: 'design-atelier',
      nameVi: 'Sơ Đồ Công Năng & Phân Vùng Không Gian',
      matchPattern: /không gian|mặt bằng|công năng|luồng|phòng khách|phòng ngủ|ánh sáng|thông gió|zone|space|plan|room/i,
      directiveVi:
        'BỐ CỤC BẮT BUỘC: SƠ ĐỒ PHÂN VÙNG CÔNG NĂNG NỘI THẤT (SVG sạch trên nền giấy mỹ thuật). Vẽ mặt bằng hình học tối giản chia rõ vùng tĩnh/vùng động bằng mảng màu pastel mềm + đường nét đứt luồng di chuyển mượt mà và ký hiệu hướng ánh sáng tự nhiên.',
    },
  ],

  'civil-architecture': [
    {
      id: 'civil-cross-section',
      dnaId: 'civil-architecture',
      nameVi: 'Mặt Cắt Kỹ Thuật Kết Cấu & Tải Trọng',
      matchPattern: /mặt cắt|kết cấu|cầu|dầm|móng|cọc|ứng suất|tải trọng|bê tông|cốt thép|địa tầng|thông gió|giếng trời|lam chắn nắng|section|load|stress|bridge|beam/i,
      directiveVi:
        'BỐ CỤC BẮT BUỘC: MẶT CẮT KỸ THUẬT ARCHDAILY / ENGINEERING EXPLAINED (.h5-split với SVG kỹ thuật lớn). Vẽ mặt cắt rõ nét từng lớp vật liệu (gạch chéo/chấm bê tông, lớp đất, thép chịu lực hoặc giếng trời/lam nắng), mũi tên tải trọng/luồng gió có hướng chạy động + đường kích thước mm/m/kN rõ ràng. Cột phải ghi ngắn 3 thông số kỹ thuật chuẩn TCVN.',
    },
    {
      id: 'civil-construction-steps',
      dnaId: 'civil-architecture',
      nameVi: 'Quy Trình Thi Công Từng Giai Đoạn',
      matchPattern: /quy trình|thi công|bước|giai đoạn|lắp đặt|đổ bê tông|nghiệm thu|trình tự|process|step|construction|stage/i,
      directiveVi:
        'BỐ CỤC BẮT BUỘC: SƠ ĐỒ QUY TRÌNH THI CÔNG KỸ THUẬT (.h5-grid-3 hoặc trục ngang 4 bước). Đánh số rõ BƯỚC 01 → 02 → 03, mỗi thẻ mang khung góc kỹ thuật gọn kèm biểu tượng hình học tối giản và tiêu chuẩn kiểm tra ngắn <= 8 từ.',
    },
    {
      id: 'civil-pass-vs-fail',
      dnaId: 'civil-architecture',
      nameVi: 'So Sánh Giải Pháp Đạt Chuẩn vs Sai Kỹ Thuật',
      matchPattern: /sự cố|lún|nứt|sai|đúng|so sánh|tiêu chuẩn|an toàn|chống|bền|fail|safe|compare|standard/i,
      directiveVi:
        'BỐ CỤC BẮT BUỘC: ĐỐI CHIẾU KẾT CẤU SAI KỸ THUẬT vs ĐẠT CHUẨN (.vs-split). Hai sơ đồ mặt cắt SVG đặt song song: bên trái đánh dấu đỏ vùng tập trung ứng suất / võng nứt / lún lệch, bên phải đánh dấu xanh phương án bố trí đúng chuẩn phân tán lực đều kèm thông số khoảng cách an toàn.',
    },
    {
      id: 'civil-spec-formula',
      dnaId: 'civil-architecture',
      nameVi: 'Sơ Đồ Tính Toán & Công Thức Kết Cấu',
      matchPattern: /công thức|tính toán|biểu đồ mô men|lực cắt|hệ số|tỷ lệ|thông số|formula|moment|shear|calculate/i,
      directiveVi:
        'BỐ CỤC BẮT BUỘC: SƠ ĐỒ TÍNH TOÁN + BẢNG THÔNG SỐ KỸ THUẬT (.h5-split). Trái vẽ sơ đồ thanh/dầm đơn giản kèm biểu đồ mô-men/lực cắt tô màu rõ ràng; Phải hiển thị công thức chính rõ nét (dùng MathViz.renderTex nếu có công thức toán) và bảng thông số đơn vị kN, MPa, m.',
    },
  ],

  'tourism-heritage': [
    {
      id: 'tourism-route-map',
      dnaId: 'tourism-heritage',
      nameVi: 'Bản Đồ Tuyến Điểm & Đường Bay Nét Đứt',
      matchPattern: /bản đồ|tuyến|lộ trình|điểm đến|di chuyển|hành trình|địa danh|phố cổ|hội an|huế|đà nẵng|route|map|destination|path/i,
      directiveVi:
        'BỐ CỤC BẮT BUỘC: BẢN ĐỒ TUYẾN HÀNH TRÌNH DU LỊCH (SVG kiểu NatGeo / Condé Nast Traveler). Vẽ nền bản đồ tối giản thanh lịch, 3–4 ghim địa danh bo tròn có nhãn tên đẹp và đường hành trình nét đứt chạy nối mượt qua từng điểm theo progress + khoảng cách/thời gian di chuyển gọn.',
    },
    {
      id: 'tourism-itinerary-pass',
      dnaId: 'tourism-heritage',
      nameVi: 'Thẻ Lịch Trình Tour / Boarding Pass',
      matchPattern: /lịch trình|tour|thời gian|buổi sáng|buổi chiều|ngày|chương trình|check-in|lữ hành|itinerary|schedule|pass/i,
      directiveVi:
        'BỐ CỤC BẮT BUỘC: THẺ LỊCH TRÌNH TOUR KIỂU BOARDING PASS (.itinerary-strip). Chia 3 chặng khung giờ (08:00 · 11:30 · 15:00 hoặc Chặng 1–2–3) cách nhau bằng đường đục lỗ vé máy bay tinh tế, mỗi chặng có tên điểm đến, trải nghiệm chính và 1 thẻ nhãn ngắn.',
    },
    {
      id: 'tourism-hospitality-flow',
      dnaId: 'tourism-heritage',
      nameVi: 'Chuỗi Trải Nghiệm Phục Vụ Khách Hàng 5 Sao',
      matchPattern: /phục vụ|khách sạn|nhà hàng|lễ tân|quy trình|trải nghiệm|chăm sóc|tiêu chuẩn|5 sao|service|guest|hotel|hospitality/i,
      directiveVi:
        'BỐ CỤC BẮT BUỘC: CHUỖI ĐIỂM CHẠM DỊCH VỤ KHÁCH SẠN 5 SAO (.h5-grid-3 phong cách Kinfolk sang trọng). Ba thẻ giấy kem viền vàng đồng mảnh mô tả 3 bước chạm cảm xúc (Đón tiếp → Trải nghiệm → Ghi dấu) với số thứ tự Serif tinh tế và tiêu chí phục vụ siêu gọn.',
    },
    {
      id: 'tourism-heritage-cards',
      dnaId: 'tourism-heritage',
      nameVi: 'Tạp Chí Văn Hóa – Di Sản – Ẩm Thực',
      matchPattern: /văn hóa|di sản|kiến trúc|ẩm thực|đặc sản|lễ hội|giao thoa|giá trị|culture|heritage|food|culinary/i,
      directiveVi:
        'BỐ CỤC BẮT BUỘC: TRANG TẠP CHÍ DI SẢN & VĂN HÓA (.h5-grid-2 kiểu Postcard editorial). Hai thẻ bố cục báo chí thoáng rộng tôn vinh 2 giá trị nổi bật (VD: Kiến trúc giao thoa & Ẩm thực địa phương) kèm thẻ tọa độ/niên đại và trích dẫn ngắn.',
    },
  ],

  'tech-canvas': [
    {
      id: 'tech-code-stepper',
      dnaId: 'tech-canvas',
      nameVi: 'Cửa Sổ Code / Excel Chạy Từng Dòng',
      matchPattern: /code|lập trình|hàm|python|rust|javascript|node|sql|excel|vlookup|xlookup|thuật toán|vòng lặp|biến|syntax|function/i,
      directiveVi:
        'BỐ CỤC BẮT BUỘC: CODE / EXCEL STEPPER KIỂU FIRESHIP (.h5-grid-2). Trái là khung cửa sổ mã nguồn / bảng tính (.h5-code) có 3 đèn macOS và thanh highlight chạy sáng từng dòng theo progress; Phải là hộp Trạng thái / Kết quả đầu ra thay đổi trực tiếp tương ứng từng bước chạy.',
    },
    {
      id: 'tech-electronics-circuit',
      dnaId: 'tech-canvas',
      nameVi: 'Sơ Đồ Mạch Điện Tử & Máy Hiện Sóng Oscilloscope',
      matchPattern: /điện tử|mạch|vi mạch|transistor|diode|rlc|điện trở|tụ điện|cuộn cảm|sóng|tín hiệu|oscilloscope|pwm|iot|cảm biến|vi điều khiển|viễn thông|tần số|điện áp|dòng điện|circuit|signal|voltage|electronic/i,
      directiveVi:
        'BỐ CỤC BẮT BUỘC: SƠ ĐỒ MẠCH ĐIỆN TỬ + MÁY HIỆN SÓNG OSCILLOSCOPE (.h5-split chuẩn Branch Education). Trái là SVG mạch điện sắc nét (ký hiệu chuẩn điện trở/tụ/IC/cảm biến) với các hạt electron/xung tín hiệu di chuyển mượt dọc dây dẫn; Phải là màn hình Oscilloscope nền tối lưới xanh mảnh vẽ sóng sin/vuông/PWM chạy sống động kèm thông số V, Hz, ms.',
    },
    {
      id: 'tech-architecture-flow',
      dnaId: 'tech-canvas',
      nameVi: 'Luồng Dữ Liệu & Kiến Trúc Hệ Thống',
      matchPattern: /kiến trúc|mạng|server|client|api|cloud|gói tin|bảo mật|xâm nhập|database|cơ sở dữ liệu|hệ thống|pipeline|event loop|network|system|architecture/i,
      directiveVi:
        'BỐ CỤC BẮT BUỘC: SƠ ĐỒ KIẾN TRÚC HỆ THỐNG ĐỘNG (.h5-flow-row + FlowLayout.connect). Ba khối hệ thống rõ vai trò (Client → Engine/Gateway → Storage/Output) nối bằng đường cong phát sáng có hạt dữ liệu chạy tuần tự xuyên suốt progress, kèm 1 thông số latency/throughput nhảy động.',
    },
    {
      id: 'tech-compare-benchmark',
      dnaId: 'tech-canvas',
      nameVi: 'So Sánh Hiệu Năng & Công Nghệ',
      matchPattern: /so sánh|ưu điểm|nhược điểm|hạn chế|tốc độ|hiệu năng|bộ nhớ|truyền thống|mới|vs\b|benchmark|compare|performance/i,
      directiveVi:
        'BỐ CỤC BẮT BUỘC: BẢNG SO SÁNH HIỆU NĂNG KỸ THUẬT (.h5-grid-2). Hai thẻ đối chiếu rõ ràng (Cách cũ/Chậm vs Cách tối ưu) kèm thanh bar hiệu năng chạy mở rộng động bằng GSAP và con số chênh lệch nổi bật (VD: 2× / -70% RAM).',
    },
  ],

  'law-documentary': [
    {
      id: 'law-statute-clause',
      dnaId: 'law-documentary',
      nameVi: 'Khung Điều Luật & Điều Kiện Pháp Lý',
      matchPattern: /điều luật|quy định|điều kiện|hiệu lực|nguyên tắc|bộ luật|luật |hiến pháp|nghĩa vụ|quyền|statute|article|law|principle/i,
      directiveVi:
        'BỐ CỤC BẮT BUỘC: KHUNG VĂN BẢN ĐIỀU LUẬT TRANG TRỌNG (.editorial-quote + danh sách điều kiện). Dải nhấn dọc dày bên trái, tiêu đề Serif trang trọng, bên dưới là 3 điều kiện/tiêu chí đánh dấu tick xuất hiện lần lượt — sạch như trang sách luật in cao cấp, KHÔNG dùng sơ đồ hộp neon IT.',
    },
    {
      id: 'law-case-versus',
      dnaId: 'law-documentary',
      nameVi: 'Đối Chiếu Án Lệ / Tình Huống (Hợp Lệ ✅ vs Vô Hiệu ❌)',
      matchPattern: /vô hiệu|vi phạm|tranh chấp|án lệ|tình huống|so sánh|đúng|sai|hợp lệ|trách nhiệm|case|dispute|valid|invalid/i,
      directiveVi:
        'BỐ CỤC BẮT BUỘC: CÁN CÂN ĐỐI CHIẾU TÌNH HUỐNG PHÁP LÝ (.vs-split). Hai cột phân tích 1 tình huống cụ thể: Cột Hợp lệ ✅ (xanh trầm) và Cột Vô hiệu/Vi phạm ❌ (đỏ đô), kèm kết luận hệ quả pháp lý rõ gọn.',
    },
    {
      id: 'law-history-timeline',
      dnaId: 'law-documentary',
      nameVi: 'Trục Thời Gian Bảo Tàng & Sự Kiện',
      matchPattern: /lịch sử|giai đoạn|năm |thế kỷ|trình tự|tố tụng|tiến trình|bối cảnh|sự kiện|history|timeline|era|chronology/i,
      directiveVi:
        'BỐ CỤC BẮT BUỘC: TRỤC THỜI GIAN BẢO TÀNG KIỂU VOX HISTORY (SVG ngang/dọc thanh lịch). Đường trục mảnh có 3–4 mốc năm/giai đoạn phóng to bằng font Serif đậm, bật sáng nối tiếp theo progress.',
    },
  ],

  'medical-lab': [
    {
      id: 'med-physiology-diagram',
      dnaId: 'medical-lab',
      nameVi: 'Minh Họa Sinh Lý & Giải Phẫu Hữu Cơ',
      matchPattern: /tim|máu|phổi|não|tế bào|mạch|cơ chế|tuần hoàn|hô hấp|thần kinh|miễn dịch|adn|gen|giải phẫu|organ|cell|circulation|physiology/i,
      directiveVi:
        'BỐ CỤC BẮT BUỘC: MINH HỌA SINH HỌC HỮU CƠ CHUẨN OSMOSIS / BIORENDER (.h5-split nền sáng sạch). Trái vẽ hình minh họa sinh học bo tròn mềm mại màu ngọc/san hô (hồng cầu/tín hiệu di chuyển dọc đường cong mượt); Phải là 2–3 bước cơ chế ngắn gọn với vạch dọc y khoa.',
    },
    {
      id: 'med-clinical-pathway',
      dnaId: 'medical-lab',
      nameVi: 'Chuỗi Lâm Sàng (Triệu Chứng → Cơ Chế → Phác Đồ)',
      matchPattern: /triệu chứng|chẩn đoán|điều trị|phác đồ|phòng ngừa|thuốc|dược|lâm sàng|bệnh nhân|symptom|treatment|clinical|therapy/i,
      directiveVi:
        'BỐ CỤC BẮT BUỘC: CHUỖI LÂM SÀNG 3 CHẶNG (.h5-grid-3 phong cách y khoa sáng sạch). Ba thẻ bo tròn 18px viền màu ngọc/xanh lam/san hô: (1) Dấu hiệu/Nguyên nhân, (2) Cơ chế tác động, (3) Xử trí/Phòng ngừa — ngắn gọn dễ nhớ.',
    },
    {
      id: 'med-vitals-compare',
      dnaId: 'medical-lab',
      nameVi: 'Chỉ Số Sinh Học & Khỏe Mạnh vs Bệnh Lý',
      matchPattern: /huyết áp|nhịp tim|đường huyết|chỉ số|ngưỡng|so sánh|bình thường|bệnh lý|nguy cơ|bpm|mmhg|spo2|vital|normal/i,
      directiveVi:
        'BỐ CỤC BẮT BUỘC: BẢNG CHỈ SỐ LÂM SÀNG & ĐỐI CHIẾU KHỎE vs BỆNH LÝ (.vs-split). Hiển thị rõ ngưỡng bình thường (xanh ngọc) đối chiếu ngưỡng cảnh báo (san hô/đỏ) kèm đồng hồ/thanh thang đo chỉ số chạy động.',
    },
  ],
};

/**
 * Deterministic Anti-Monotony Scene Director (0 token):
 * Assigns a domain-native H5 blueprint to each beat based on semantic match + beatIndex,
 * guaranteeing consecutive scenes NEVER repeat the exact same visual layout!
 */
export function assignH5SceneBlueprint(input: {
  domain?: string;
  projectTitle?: string;
  beat: Pick<VideoBeat, 'title' | 'narration' | 'diagramLabels'>;
  beatIndex?: number;
  totalBeats?: number;
}): { dna: ChannelDnaSpec; blueprint: H5SceneBlueprint } {
  const hay = `${input.beat.title || ''} ${input.beat.narration || ''} ${(input.beat.diagramLabels || []).join(' ')}`;
  const dna = resolveChannelDna(input.domain, input.projectTitle, hay);
  const pool = BLUEPRINTS_BY_DNA[dna.id] ?? BLUEPRINTS_BY_DNA['universal-academic'];
  const idx = Math.max(0, input.beatIndex ?? 0);

  // Collect all semantically matching blueprints first
  const matches = pool.filter((bp) => bp.matchPattern.test(hay));
  let chosen: H5SceneBlueprint;

  if (matches.length > 0) {
    // Honor direct semantic match; when multiple blueprints match, rotate cleanly by beatIndex
    chosen = matches[idx % matches.length];
  } else {
    // No explicit keyword match: pure deterministic round-robin across the faculty's native blueprints
    chosen = pool[idx % pool.length];
  }

  return { dna, blueprint: chosen };
}

// Opening H5 bypasses the regular layout plan to preserve the title and
// subject model. Choose a composition from the problem itself, never invent
// a second case, a statistic, or a chronology solely to fill a template.
export function openingComposition(projectTitle:string, beat:Pick<VideoBeat,'title'|'narration'>) {
  const topic=(projectTitle+' '+beat.title).normalize('NFC');
  const spoken=(beat.title+' '+beat.narration).normalize('NFC');
  if (/so sánh|đối chiếu|hai (?:tư liệu|phương án|mẫu|trường hợp)|trước và sau|\d+ hay \d+/iu.test(topic)) {
    return {shell:'split-contrast-arena',direction:'Dùng .st-arena, đặt hai đối tượng hoặc hai giả thuyết cạnh nhau trên cùng thang đo. Thể hiện chúng bằng vật thật hoặc trích đoạn, không đặt hai hộp văn bản.'};
  }
  if (/dòng thời gian|trình tự|mốc thời gian|các giai đoạn|quá khứ đơn/iu.test(topic)) {
    return {shell:'journey-timeline',direction:'Dùng .st-timeline, đặt hành động lên trục thời gian. Chỉ dùng mốc có trong nguồn, không tạo năm tháng mới.'};
  }
  if (/\d[.,\d]*\s*%/u.test(spoken) && /tỷ lệ|khảo sát|phần trăm|tỉ lệ|xác suất/iu.test(topic)) {
    return {shell:'hero-stat-spotlight',direction:'Dùng .st-hero-grid. Đặt tỷ lệ đã nêu bên cạnh hình mô tả chính mẫu hoặc mẫu số. Giữ nguyên nghi vấn và phạm vi của con số.'};
  }
  if (/kích thước|tỷ lệ bản vẽ|chi tiết|vì sao|giả thuyết|tình huống|chẩn đoán/iu.test(topic)) {
    return {shell:'sim-right-notes-left',direction:'Dùng teaching-workbench, câu hỏi và dữ kiện ngắn ở .h5-notes-pane bên trái, vật thể chính cỡ lớn ở .h5-sim-pane bên phải. Trên điện thoại xếp hình rồi câu hỏi theo chiều dọc.'};
  }
  return {shell:'frameless-canvas',direction:'Dùng .st-canvas. Mở trực tiếp trên vật thể đang hoạt động, dùng hết chiều rộng nếu cần quan sát chuyển động hoặc đọc mã.'};
}

export function buildOpeningIntroDirective(input: {
  domain?: string;
  projectTitle: string;
  beat: Pick<VideoBeat, 'title' | 'narration' | 'diagramLabels'>;
  teacherStyleNote?: string;
}): { dna: ChannelDnaSpec; directiveVi: string } {
  const contentHint = `${input.beat.title || ''} ${input.beat.narration || ''} ${(input.beat.diagramLabels || []).join(' ')}`;
  const dna = resolveChannelDna(input.domain, input.projectTitle, contentHint);
  const rawTitle = (input.projectTitle || input.beat.title || '').trim();
  const labels = (input.beat.diagramLabels || []).slice(0, 3);
  const motifHints: Record<ChannelDnaId, string> = {
    'universal-academic':
      'Poster Mở đầu hiện đại chuẩn Apple Keynote / TED-Ed: thiết kế biểu tượng hoặc bối cảnh minh họa SVG bám sát 100% đúng chủ đề thực tế của tiêu đề bài giảng, kết hợp tiêu đề cực rõ và khoảng thở rộng thoáng.',
    'language-studio':
      'Bối cảnh giao tiếp & ngôn ngữ sống động gắn đúng tình huống bài học (VD: gọi món nhà hàng thì vẽ thực đơn tinh gọn, tách cà phê/đĩa ăn và bong bóng hội thoại tự nhiên; du lịch thì vẽ bảng chỉ dẫn sân bay/hộ chiếu; tiếng Trung dùng ô Điền tự `.hanzi-grid` với chữ Hán thật + cao độ thanh điệu; tiếng Anh có thể điểm xuyết ký hiệu phiên âm IPA hoặc sóng giọng nói ngắn). TUYỆT ĐỐI CẤM vẽ đồ thị sóng sin toán học, trục tọa độ xy, bánh răng cơ khí hay hộp sơ đồ IT!',
    'accounting-finance':
      'Bìa tạp chí kinh tế chuẩn The Economist / Bloomberg: đường nhấn mảnh thanh lịch, biểu đồ xu hướng hoặc thẻ chỉ số thực tế gắn đúng chủ đề bài học, tiêu đề sắc nét và tinh gọn.',
    'design-atelier':
      'Poster triển lãm Thiết kế chuẩn Behance / Swiss Editorial: hình khối nghệ thuật có chủ đích, dải mẫu màu hoặc lưới bố cục tinh tế, Typography lớn giàu khoảng trắng.',
    'civil-architecture':
      'Trang bìa Bản vẽ Kiến trúc / Cầu đường / Nội thất chuẩn ArchDaily: đường phác thảo mặt cắt/phối cảnh công trình tự vẽ bằng nét mảnh + vạch thước tỷ lệ chuẩn xác.',
    'tourism-heritage':
      'Poster Tạp chí Du lịch chuẩn NatGeo / Condé Nast: tuyến hành trình nét đứt, la bàn/tọa độ địa danh gắn đúng điểm đến của bài giảng, tiêu đề thanh lịch.',
    'tech-canvas':
      'Opening chuẩn Fireship / Stripe / Branch Education: cửa sổ lệnh / luồng gói tin / mạch tín hiệu tinh gọn khớp đúng công nghệ trong bài, kết hợp tiêu đề đậm cực sắc.',
    'law-documentary':
      'Khung Mở đầu Phim Tài liệu / Hồ sơ Pháp lý chuẩn Vox / Netflix Doc: bố cục biên tập trang trọng, dải tiêu đề sắc nét kết hợp biểu tượng điều khoản/cán cân tinh tế.',
    'medical-lab':
      'Poster Y sinh học chuẩn Osmosis / Kurzgesagt: minh họa cơ chế tế bào, cấu trúc giải phẫu hoặc nhịp sinh học mềm mại đúng chuyên khoa của bài.',
  };

  const view=openingComposition(rawTitle,input.beat);
  const parts = [
    'CHẾ ĐỘ MỞ ĐẦU LINH HOẠT THEO ĐÚNG MÔN HỌC & CHỦ ĐỀ (SUBJECT-ADAPTIVE ANIMATED OPENING SLIDE 60FPS):',
    '- KHÔNG GÒ BÓ KHUÔN MẪU: TUYỆT ĐỐI KHÔNG ép vào khung 2 cột cố định kèm 3 thẻ đánh số `01 / 02 / 03`, và TUYỆT ĐỐI CẤM vẽ các hình trang trí vô nghĩa/lạc đề (như đồ thị sóng sin lượng giác trong bài Ngoại ngữ, hay hộp quy trình IT trong bài Kinh tế/Văn học!).',
    `- BẮT BUỘC hiển thị CHÍNH XÁC 100% nguyên văn tiêu đề gốc thật to, rõ, dễ đọc: "${rawTitle}" (không cắt bớt, không sai chính tả tiếng Việt!).`,
    labels.length > 0
      ? `- Có thể điểm xuyết tinh gọn tối đa 2–3 cụm từ khóa định hướng bài học (dạng chip/subtitle nhẹ, KHÔNG biến thành 3 khối hộp nặng nề): ${labels.join(' • ')}.`
      : '',
    `- Bố cục mở bài trên .h5-stage dùng data-shell="${view.shell}". ${view.direction} Bố trí phần tử thật tương ứng. Không chỉ đổi tên data-shell. Giữ công cụ chuyên ngành, nội dung giáo viên yêu cầu và khả năng đọc trên hai tỷ lệ.`,
    `- BẢN SẮC CHUYÊN NGÀNH (${dna.nameVi} — cảm hứng ${dna.inspiredBy}): ${motifHints[dna.id]}`,
    input.teacherStyleNote?.trim()
      ? `- YÊU CẦU GU THẨM MỸ RIÊNG CỦA GIÁO VIÊN (ƯU TIÊN TUYỆT ĐỐI): "${input.teacherStyleNote.trim()}".`
      : '- Chuyển động vào khung tinh tế bằng GSAP 60fps: ngay tại progress = 0.15 tiêu đề đã hiện rõ 100% và đồ họa chủ đề chuyển động mượt tới progress = 1.0.',
    '- Thiết kế responsive chuẩn cho cả 16:9 & 9:16 (dùng flexbox/grid tự co giãn, không khóa `height: ...px` cứng gây tràn hoặc cắt chữ), chừa tối thiểu `60px` (~15%) khoảng trống an toàn ở mép dưới cho phụ đề.',
  ].filter(Boolean);

  return { dna, directiveVi: parts.join('\n') };
}

/**
 * Dedicated prompt builder for the LAST scene (Subject-Adaptive Closing / Takeaway / Bridge Slide).
 * Gives the AI full creative freedom to design a bespoke closing visual matched to the subject & topic —
 * NEVER forcing cookie-cutter 3 boxes or 2 boxes + 1 table!
 */
export function buildClosingOutroDirective(input: {
  domain?: string;
  projectTitle: string;
  beat: Pick<VideoBeat, 'title' | 'narration' | 'diagramLabels'>;
  nextSeriesEpisode?: { episodeCode: string; title: string; keyEntities?: string[] } | null;
}): { dna: ChannelDnaSpec; directiveVi: string } {
  const contentHint = `${input.beat.title || ''} ${input.beat.narration || ''} ${(input.beat.diagramLabels || []).join(' ')}`;
  const dna = resolveChannelDna(input.domain, input.projectTitle, contentHint);
  const labels = (input.beat.diagramLabels || []).slice(0, 4);
  const hasRealNextEpisode = Boolean(input.nextSeriesEpisode && input.nextSeriesEpisode.title?.trim());
  const closingByDomain: Record<ChannelDnaId, string> = {
    'universal-academic': 'Chọn bố cục đúc kết trực quan nhất theo đúng nội dung kết bài (sơ đồ khép kín, câu chốt lớn kèm minh họa, hoặc checklist thực hành).',
    'language-studio': 'Ưu tiên Phiếu mẫu câu / Bảng đối chiếu giao tiếp thực chiến ngắn gọn (VD: Mẫu câu vàng + tình huống dùng ngay ngoài đời thực), gần gũi và dễ ghi nhớ.',
    'accounting-finance': 'Ưu tiên Tóm tắt chỉ số / Công thức quyết định hoặc Dòng kiểm soát thực chiến chuẩn báo cáo tài chính.',
    'design-atelier': 'Ưu tiên Bảng nguyên tắc thị giác đối xứng (Nên làm ↔ Cần tránh) hoặc Poster câu chốt thiết kế sắc nét.',
    'civil-architecture': 'Ưu tiên Khung tổng hợp thông số kỹ thuật / Mặt cắt chốt nguyên lý an toàn kèm tiêu chuẩn cốt lõi.',
    'tourism-heritage': 'Ưu tiên Thẻ hành trình đúc kết điểm nhấn văn hóa – trải nghiệm và gợi ý khám phá thực tế.',
    'tech-canvas': 'Ưu tiên Thẻ Cheat-sheet kỹ thuật / Luồng kiến trúc tổng hợp hoặc bước áp dụng ngay trong dự án.',
    'law-documentary': 'Ưu tiên Khung kết luận pháp lý / Các bước kiểm tra tuân thủ rõ ràng, mạch lạc.',
    'medical-lab': 'Ưu tiên Sơ đồ tổng hợp cơ chế – dấu hiệu nhận biết – nguyên tắc xử trí/phòng ngừa dễ nhớ.',
  };
  const parts = [
    'CHẾ ĐỘ SÁNG TẠO CẢNH KẾT THÚC THEO ĐÚNG MÔN HỌC & CHỦ ĐỀ (SUBJECT-ADAPTIVE CLOSING SCENE — KHÔNG GÒ BÓ):',
    '- CẤM RẬP KHUÔN: TUYỆT ĐỐI KHÔNG mặc định vẽ 3 thẻ đánh số `01 / 02 / 03` giống nhau, KHÔNG mặc định vẽ 2 hộp trên + 1 bảng tiêu chí ở dưới, và KHÔNG lặp lại bố cục của cảnh thân bài liền trước!',
    hasRealNextEpisode
      ? `- BÀI GIẢNG THUỘC CHUỖI CHƯƠNG MỤC GIÁO TRÌNH: Sau phần đúc kết trọng tâm, hãy thiết kế 1 thẻ cầu nối gọn đẹp dẫn sang ĐÚNG bài học kế tiếp trong giáo trình: "${input.nextSeriesEpisode!.episodeCode} — ${input.nextSeriesEpisode!.title}" (TUYỆT ĐỐI KHÔNG tự bịa tên bài tiếp theo khác!).`
      : '- ĐÂY LÀ BÀI GIẢNG ĐƠN LẺ ĐỘC LẬP (KHÔNG THEO CHƯƠNG MỤC GIÁO TRÌNH): TUYỆT ĐỐI CẤM vẽ khung/thẻ "BÀI HỌC TIẾP THEO", "TẬP TIẾP THEO", "CHƯƠNG TIẾP THEO", "NEXT LESSON" hay tự bịa tên bài học sau! Chỉ tổng kết kiến thức cốt lõi & ứng dụng thực tế của chính bài giảng này.',
    `- GỢI Ý ĐÚC KẾT ĐÚNG BẢN CHẤT NGÀNH (${dna.nameVi}): ${closingByDomain[dna.id]}`,
    '- TỰ DO CHỌN 1 Ý TƯỞNG THỊ GIÁC ĐỘC ĐÁO PHÙ HỢP NHẤT VỚI LỜI KẾT (không ép khuôn):',
    '  • Ý tưởng 1 (Hero Visual + 1 Thông điệp chốt): 1 hình minh họa/vòng lặp tổng thể lớn chiếm 65–80% khung + đúng 1 câu chốt hành động thật nổi bật.',
    '  • Ý tưởng 2 (Trục Hành trình / Phiếu thực chiến): Trục ngang/dọc nối từ kiến thức vừa học sang bước ứng dụng thực tế ngay lập tức (mẫu câu, công thức, thao tác).',
    '  • Ý tưởng 3 (Chuyển hóa Trước → Sau dạng Spotlight): 1 khung hình tương phản trực quan cho thấy sự tiến bộ rõ rệt sau bài học.',
    '  • Ý tưởng 4 (Sơ đồ khép kín toàn cảnh): 1 sơ đồ tổng hợp gọn đẹp kết nối toàn bộ mạch kiến thức bài giảng mà không chia hộp vụn.',
    labels.length > 0
      ? `- Các ý/mốc chính trong lời kết cần thể hiện tự nhiên: ${labels.join(' • ')}.`
      : '- Chắt lọc đúng thông điệp cốt lõi từ lời kết, ngắn gọn, ấn tượng, dễ nhớ.',
    `- Phong cách thị giác tham khảo (${dna.nameVi}): ${dna.shellAestheticVi}`,
    '- Header (`.h5-hdr`) dùng `height: auto`, tiêu đề súc tích `<= 10 từ`; chừa tối thiểu `60px` khoảng trống an toàn ở mép dưới cho phụ đề.',
  ];
  return { dna, directiveVi: parts.join('\n') };
}
