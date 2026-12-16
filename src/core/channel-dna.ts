import type {
  PhotoOverlayMode,
  SubtitlePreset,
  TitleMotionPreset,
  TransitionStyle,
  VideoThemeId,
} from '@/core/video-dsl';

export type ChannelDnaId =
  | 'universal-academic'
  | 'design-atelier'
  | 'civil-architecture'
  | 'accounting-finance'
  | 'tourism-heritage'
  | 'language-studio'
  | 'tech-canvas'
  | 'law-documentary'
  | 'medical-lab';

export type ChannelSurfaceMode =
  | 'clean-paper'
  | 'editorial-rules'
  | 'dot-lab'
  | 'tech-grid'
  | 'drafting-grid';

export type ChannelHeaderStyle =
  | 'universal-clean'
  | 'design-gallery'
  | 'civil-titleblock'
  | 'editorial-economist'
  | 'tourism-postcard'
  | 'language-friendly'
  | 'tech-terminal'
  | 'law-statute'
  | 'medical-stripe';

export interface ChannelDnaSpec {
  id: ChannelDnaId;
  nameVi: string;
  shortLabelVi: string;
  inspiredBy: string;
  surfaceMode: ChannelSurfaceMode;
  headerStyle: ChannelHeaderStyle;
  defaultThemeId: VideoThemeId;
  defaultSubtitlePreset: SubtitlePreset;
  defaultTransitionStyle: TransitionStyle;
  /** Strictly curated opening title cards that fit this faculty (never puts CAD bridge on Chinese!) */
  compatibleOpeningPresets: TitleMotionPreset[];
  /** Pro photo layout rotation so image scenes vary smoothly across the video */
  photoOverlayRotation: PhotoOverlayMode[];
  /** True for non-tech faculties: forbids neon tech boxes + flowchart arrows in H5 */
  forbidTechBoxes: boolean;
  /** Context-aware quick prompt chips shown in the Studio Editor "AI Vẽ Minh họa Động" box */
  h5QuickChips: Array<{ label: string; prompt: string }>;
  /** CSS font stacks injected into H5 stage shell */
  headingFont: string;
  bodyFont: string;
  /** Short editorial style directive fed into H5 generator */
  shellAestheticVi: string;
}

export const CHANNEL_DNA_SPECS: Record<ChannelDnaId, ChannelDnaSpec> = {
  'universal-academic': {
    id: 'universal-academic',
    nameVi: 'Học thuật Linh hoạt — Tự thích ứng theo Nội dung',
    shortLabelVi: 'Linh hoạt theo Nội dung',
    inspiredBy: '3Blue1Brown · TED-Ed · Apple Keynote · Motion Canvas',
    surfaceMode: 'clean-paper',
    headerStyle: 'universal-clean',
    defaultThemeId: 'cream-editorial',
    defaultSubtitlePreset: 'light-box',
    defaultTransitionStyle: 'crossfade',
    compatibleOpeningPresets: [
      'apple-keynote-kinetic',
      'vox-editorial-split',
      'swiss-bauhaus-grid',
      'teded-story-poster',
      'chalkboard-3b1b',
    ],
    photoOverlayRotation: ['vox-spotlight', 'canva-split', 'canva-split-right', 'magazine-hero'],
    forbidTechBoxes: false,
    headingFont: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    bodyFont: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    shellAestheticVi:
      'Phong cách học thuật hiện đại, trung tính và linh hoạt 100% theo đúng nội dung bài giảng đầu vào: sạch sẽ, phân cấp rõ ràng, không áp đặt khuôn mẫu hay màu sắc đặc thù của bất kỳ ngành khác nào.',
    h5QuickChips: [
      { label: '+ Sơ đồ Quy trình', prompt: 'Vẽ sơ đồ quy trình hoặc cơ chế hoạt động từng bước tuần tự từ nút gốc theo đúng nội dung cảnh này.' },
      { label: '+ So sánh 2 cột', prompt: 'Chia 2 cột đối chiếu trực quan 2 phương án / trạng thái trước–sau với điểm khác biệt ngắn gọn.' },
      { label: '+ Biểu đồ Số liệu', prompt: 'Trực quan hóa số liệu / hiệu năng / tỷ lệ bằng biểu đồ chạy động kèm thẻ chốt ý.' },
      { label: '+ Khung 3 Ý chính', prompt: 'Trình bày 3 ý cốt lõi dạng thẻ ngang rõ ràng, dễ ghi nhớ và vừa khít khung 16:9.' },
    ],
  },
  'design-atelier': {
    id: 'design-atelier',
    nameVi: 'Xưởng Thiết kế — Đồ họa & Nội thất',
    shortLabelVi: 'Đồ họa & Nội thất',
    inspiredBy: 'Behance · Architectural Digest · Bauhaus',
    surfaceMode: 'clean-paper',
    headerStyle: 'design-gallery',
    defaultThemeId: 'cream-editorial',
    defaultSubtitlePreset: 'light-box',
    defaultTransitionStyle: 'crossfade',
    compatibleOpeningPresets: [
      'swiss-bauhaus-grid',
      'apple-keynote-kinetic',
      'teded-story-poster',
      'vox-editorial-split',
      'netflix-cinema-239',
    ],
    photoOverlayRotation: ['magazine-hero', 'polaroid-collage', 'vox-spotlight', 'canva-split', 'canva-split-right'],
    forbidTechBoxes: true,
    headingFont: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    bodyFont: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    shellAestheticVi:
      'Phong cách Tạp chí Thiết kế & Gallery (Behance / Bauhaus / Architectural Digest): nền giấy mỹ thuật mịn sạch (KHÔNG lưới kỹ thuật), mảng màu Swatch/Moodboard lớn, tỷ lệ khoảng trắng tinh tế, Typography đậm sắc sảo, đối chiếu Trước–Sau trực quan.',
    h5QuickChips: [
      { label: '+ Moodboard & Màu', prompt: 'Tạo bảng Moodboard vật liệu và mẫu màu Swatch (mã HEX, tỷ lệ phối màu) trực quan kiểu tạp chí thiết kế.' },
      { label: '+ So sánh Trước/Sau', prompt: 'Chia 2 cột Trước và Sau để đối chiếu bố cục/ánh sáng chưa tốt với phương án tối ưu.' },
      { label: '+ Lưới Typography', prompt: 'Minh họa cấu trúc lưới bố cục, phân cấp chữ Typography và khoảng trắng thở chuẩn Behance.' },
      { label: '+ Bảng Vật liệu', prompt: 'Hiển thị các thẻ mẫu chất liệu gỗ/đá/vải/kim loại kèm cảm giác không gian và ứng dụng.' },
    ],
  },
  'civil-architecture': {
    id: 'civil-architecture',
    nameVi: 'Bản vẽ Kỹ thuật — Kiến trúc & Xây dựng Cầu đường',
    shortLabelVi: 'Kiến trúc & Cầu đường',
    inspiredBy: 'ArchDaily · AutoCAD · Engineering Explained',
    surfaceMode: 'drafting-grid',
    headerStyle: 'civil-titleblock',
    defaultThemeId: 'cream-editorial',
    defaultSubtitlePreset: 'classic',
    defaultTransitionStyle: 'slide-fade',
    compatibleOpeningPresets: [
      'arch-blueprint-sheet',
      'swiss-bauhaus-grid',
      'vox-editorial-split',
      'netflix-cinema-239',
    ],
    photoOverlayRotation: ['blueprint-callout', 'vox-spotlight', 'canva-split', 'magazine-hero', 'canva-split-right'],
    forbidTechBoxes: false,
    headingFont: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    bodyFont: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    shellAestheticVi:
      'Phong cách Bản vẽ Kỹ thuật & Kết cấu (ArchDaily / AutoCAD / Engineering Explained): mặt cắt kỹ thuật rõ ràng, mũi tên tải trọng & ứng suất, đường kích thước chuẩn đơn vị mm/m/kN/MPa, so sánh kết cấu đạt chuẩn TCVN vs sai kỹ thuật.',
    h5QuickChips: [
      { label: '+ Mặt cắt Kết cấu', prompt: 'Vẽ mặt cắt kỹ thuật cầu/móng/dầm với mũi tên lực tác dụng, kích thước mm/m và vùng ứng suất.' },
      { label: '+ Quy trình Thi công', prompt: 'Minh họa quy trình thi công từng bước từ chuẩn bị, lắp đặt đến nghiệm thu tiêu chuẩn.' },
      { label: '+ Đạt chuẩn vs Lỗi', prompt: 'So sánh 2 mặt cắt: thi công sai kỹ thuật gây nứt/lún vs giải pháp đạt chuẩn an toàn.' },
      { label: '+ Thông số & Công thức', prompt: 'Kết hợp sơ đồ hình học chịu lực với bảng thông số kỹ thuật và công thức KaTeX.' },
    ],
  },
  'accounting-finance': {
    id: 'accounting-finance',
    nameVi: 'Tạp chí Kinh tế — Quản trị, Marketing & Tài chính',
    shortLabelVi: 'Kinh tế & Quản trị',
    inspiredBy: 'The Economist · Bloomberg · Financial Times · McKinsey',
    surfaceMode: 'clean-paper',
    headerStyle: 'editorial-economist',
    defaultThemeId: 'cream-editorial',
    defaultSubtitlePreset: 'light-box',
    defaultTransitionStyle: 'crossfade',
    compatibleOpeningPresets: [
      'vox-editorial-split',
      'swiss-bauhaus-grid',
      'apple-keynote-kinetic',
      'chalkboard-3b1b',
    ],
    photoOverlayRotation: ['vox-spotlight', 'magazine-hero', 'canva-split', 'canva-split-right'],
    forbidTechBoxes: true,
    headingFont: 'Georgia, "Times New Roman", -apple-system, serif',
    bodyFont: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    shellAestheticVi:
      'Phong cách Tạp chí Kinh tế & Báo cáo Tài chính (The Economist / Bloomberg / Financial Times): nền sạch tinh tế không kẻ sọc ngang, KHÔNG vẽ vạch ngang dày ở đỉnh khung hay đỉnh thẻ, tiêu đề Serif căn trái gọn thoáng, ưu tiên Con số Khổng lồ (Hero KPI), Tài khoản Chữ T Nợ/Có, Thác dòng tiền Waterfall, Biểu đồ Cung–Cầu và Ma trận 2×2 McKinsey.',
    h5QuickChips: [
      { label: '+ Chữ T Nợ/Có', prompt: 'Vẽ Tài khoản Chữ T Kế toán chia 2 bên Nợ (Debit) và Có (Credit) với số liệu định khoản cân bằng tự động.' },
      { label: '+ Số liệu Khổng lồ', prompt: 'Phong cách The Economist: phóng đại 1–2 con số KPI cực lớn kèm thanh tỷ trọng và chú giải ngắn gọn.' },
      { label: '+ Thác Dòng tiền', prompt: 'Vẽ biểu đồ thác nước Waterfall / dòng tiền từ Doanh thu -> Chi phí -> Lợi nhuận ròng chạy từng bậc.' },
      { label: '+ Ma trận 2×2 SWOT', prompt: 'Trình bày Ma trận chiến lược 2×2 (SWOT / Rủi ro–Lợi nhuận) chuẩn McKinsey bật sáng từng ô.' },
    ],
  },
  'tourism-heritage': {
    id: 'tourism-heritage',
    nameVi: 'Tạp chí Hành trình — Du lịch & Khách sạn',
    shortLabelVi: 'Du lịch & Khách sạn',
    inspiredBy: 'NatGeo · Condé Nast Traveler · Kinfolk',
    surfaceMode: 'clean-paper',
    headerStyle: 'tourism-postcard',
    defaultThemeId: 'cream-editorial',
    defaultSubtitlePreset: 'film-subtitle',
    defaultTransitionStyle: 'crossfade',
    compatibleOpeningPresets: [
      'teded-story-poster',
      'netflix-cinema-239',
      'vox-editorial-split',
      'apple-keynote-kinetic',
    ],
    photoOverlayRotation: ['magazine-hero', 'polaroid-collage', 'cinema-letterbox', 'vox-spotlight', 'canva-split'],
    forbidTechBoxes: true,
    headingFont: 'Georgia, "Times New Roman", -apple-system, serif',
    bodyFont: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    shellAestheticVi:
      'Phong cách Tạp chí Du lịch & Di sản (NatGeo / Condé Nast Traveler): nền giấy bưu thiếp ấm mịn (KHÔNG lưới kỹ thuật), tiêu đề Serif thanh lịch, bản đồ tuyến điểm nét đứt, thẻ lịch trình Boarding Pass / Itinerary, quy trình phục vụ 5 sao.',
    h5QuickChips: [
      { label: '+ Bản đồ Tuyến điểm', prompt: 'Vẽ bản đồ lộ trình du lịch với các ghim địa danh và đường di chuyển nét đứt chạy sáng theo thứ tự.' },
      { label: '+ Lịch trình Tour', prompt: 'Thiết kế thẻ lịch trình Boarding Pass / Itinerary theo khung giờ sáng–trưa–chiều–tối gọn đẹp.' },
      { label: '+ Quy trình 5 sao', prompt: 'Minh họa chuỗi trải nghiệm phục vụ khách hàng chuẩn khách sạn 5 sao từng điểm chạm.' },
      { label: '+ Thẻ Di sản & Văn hóa', prompt: 'Trình bày các thẻ di sản, ẩm thực và đặc trưng văn hóa kiểu tạp chí du lịch sang trọng.' },
    ],
  },
  'language-studio': {
    id: 'language-studio',
    nameVi: 'Phòng Ngôn ngữ — Tiếng Anh · Tiếng Trung · Tiếng Nhật',
    shortLabelVi: 'Ngoại ngữ (Anh · Trung · Nhật)',
    inspiredBy: 'BBC Learning English · Duolingo · HelloChinese · OJAD/NHK',
    surfaceMode: 'clean-paper',
    headerStyle: 'language-friendly',
    defaultThemeId: 'cream-editorial',
    defaultSubtitlePreset: 'pill',
    defaultTransitionStyle: 'crossfade',
    compatibleOpeningPresets: [
      'teded-story-poster',
      'apple-keynote-kinetic',
      'vox-editorial-split',
      'swiss-bauhaus-grid',
    ],
    photoOverlayRotation: ['polaroid-collage', 'canva-split-right', 'magazine-hero', 'canva-split'],
    forbidTechBoxes: true,
    headingFont: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", "Lucida Grande", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif',
    bodyFont: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", "Lucida Grande", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif',
    shellAestheticVi:
      'Phong cách Học Ngoại ngữ Hiện đại (BBC Learning English / Duolingo / HelloChinese / OJAD): nền sáng mịn hoặc tối tinh gọn (TUYỆT ĐỐI KHÔNG khung cửa sổ Terminal 3 chấm tròn, KHÔNG lạm dụng hộp vuông nối mũi tên kiểu IT!). Thao tác trực tiếp trên CÂU THẬT CHỮ TO bằng LangViz: Phẫu thuật & sửa câu trực tiếp (sentenceSurgery), Khối từ Lego trượt đổi trật tự S-V-O/S-O-V (legoSentence), Hội thoại 2 nhân vật (dialogueStage), Bậc thang cao độ tiếng Nhật (jpPitchSkyline), Tách bộ thủ Kanji/Hán tự (radicalBreakdown), Trục thời gian thì (tenseTimeline), Ô Điền tự 田字格 & 4 thanh điệu (HanziViz), Ngữ điệu IPA (EditorialViz.englishIntonation).',
    h5QuickChips: [
      { label: '+ Phẫu thuật câu (Sửa lỗi)', prompt: 'Dùng LangViz.sentenceSurgery để đặt câu gốc thật to giữa sân khấu, gạch đỏ cụm sai/cụm giới từ cần lọc rồi trượt phần sửa xanh vào đúng vị trí câu chuẩn.' },
      { label: '+ Ghép & Đảo câu Lego', prompt: 'Dùng LangViz.legoSentence tách câu thành các khối từ loại màu Lego (Chủ ngữ / Động từ / Tân ngữ / Trợ từ) và biểu diễn đổi trật tự câu trực quan, KHÔNG vẽ sơ đồ hộp mũi tên IT.' },
      { label: '+ Hội thoại 2 nhân vật', prompt: 'Dùng LangViz.dialogueStage tạo khung hội thoại 2 vai (A & B) xuất hiện từng lượt với chữ gốc to, phiên âm IPA/Pinyin/Furigana, tô sáng từ khóa và nghĩa Việt.' },
      { label: '+ Cao độ Nhật / Chữ Hán – Kanji', prompt: 'Dùng LangViz.jpPitchSkyline (bậc thang Cao–Thấp tiếng Nhật), LangViz.radicalBreakdown (tách bộ thủ Kanji/Hán tự) hoặc HanziViz (ô Điền tự 田字格 & 4 thanh điệu Tiếng Trung).' },
    ],
  },
  'tech-canvas': {
    id: 'tech-canvas',
    nameVi: 'Sân khấu Công nghệ — CNTT, Điện tử & Toán',
    shortLabelVi: 'CNTT · Điện tử · Toán',
    inspiredBy: 'Fireship · 3Blue1Brown · Stripe Dev · Branch Education',
    surfaceMode: 'tech-grid',
    headerStyle: 'tech-terminal',
    defaultThemeId: 'midnight-tech',
    defaultSubtitlePreset: 'classic',
    defaultTransitionStyle: 'zoom-fade',
    compatibleOpeningPresets: [
      'fireship-terminal',
      'apple-keynote-kinetic',
      'chalkboard-3b1b',
      'vox-editorial-split',
      'swiss-bauhaus-grid',
    ],
    photoOverlayRotation: ['blueprint-callout', 'vox-spotlight', 'canva-split'],
    forbidTechBoxes: false,
    headingFont: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    bodyFont: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    shellAestheticVi:
      'Phong cách Công nghệ & Kỹ thuật cao (Fireship / 3Blue1Brown / Branch Education): nền tối sắc nét hoặc lưới tọa độ kỹ thuật, cửa sổ Code/Terminal/Excel tô sáng từng bước, mạch điện & sóng Oscilloscope (AC/DC/PWM/RLC), luồng tín hiệu IoT/API, đồ thị & hình khối 3D chuẩn xác.',
    h5QuickChips: [
      { label: '+ Chạy từng bước Code', prompt: 'Mô phỏng từng bước thực thi Code / Thuật toán / Excel kèm trạng thái bộ nhớ hoặc biến thay đổi động.' },
      { label: '+ Mạch & Sóng Điện tử', prompt: 'Vẽ sơ đồ mạch điện / linh kiện có hạt electron chạy sáng và màn hình máy hiện sóng Oscilloscope động.' },
      { label: '+ Kiến trúc Hệ thống', prompt: 'Mô phỏng luồng dữ liệu / cảm biến IoT / Client-Server với gói tin di chuyển mượt.' },
      { label: '+ Đồ thị & Công thức', prompt: 'Hiển thị đồ thị hàm số / hình học không gian kèm công thức KaTeX sắc nét.' },
    ],
  },
  'law-documentary': {
    id: 'law-documentary',
    nameVi: 'Hồ sơ Học thuật — Luật, Lịch sử & Xã hội',
    shortLabelVi: 'Luật · Lịch sử · XH',
    inspiredBy: 'Vox History · Netflix Documentary',
    surfaceMode: 'editorial-rules',
    headerStyle: 'law-statute',
    defaultThemeId: 'cream-editorial',
    defaultSubtitlePreset: 'film-subtitle',
    defaultTransitionStyle: 'crossfade',
    compatibleOpeningPresets: [
      'netflix-cinema-239',
      'vox-editorial-split',
      'swiss-bauhaus-grid',
      'teded-story-poster',
    ],
    photoOverlayRotation: ['cinema-letterbox', 'vox-spotlight', 'magazine-hero', 'canva-split'],
    forbidTechBoxes: true,
    headingFont: 'Georgia, "Times New Roman", -apple-system, serif',
    bodyFont: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    shellAestheticVi:
      'Phong cách Hồ sơ Báo chí & Phim tài liệu (Vox History / Netflix Doc): tiêu đề Serif trang trọng, trích dẫn Điều luật/Văn bản đóng khung dải nhấn dọc, cán cân đối chiếu Án lệ Hợp lệ vs Vô hiệu, trục thời gian sự kiện bảo tàng.',
    h5QuickChips: [
      { label: '+ Trích dẫn Điều luật', prompt: 'Đóng khung Điều luật / Nguyên tắc pháp lý trang trọng có dấu kiểm điều kiện áp dụng từng mục.' },
      { label: '+ Đối chiếu Án lệ', prompt: 'Chia 2 cột so sánh tình huống Hợp lệ (✅) với tình huống Vô hiệu / Vi phạm (❌) từ ví dụ thực tế.' },
      { label: '+ Dòng thời gian', prompt: 'Vẽ trục thời gian lịch sử / tiến trình tố tụng chạy sáng từng mốc năm và sự kiện trọng tâm.' },
      { label: '+ Quan hệ Các bên', prompt: 'Sơ đồ quyền và nghĩa vụ giữa các chủ thể trong hợp đồng / vụ việc bằng thẻ sạch kiểu tạp chí.' },
    ],
  },
  'medical-lab': {
    id: 'medical-lab',
    nameVi: 'Phòng Lâm sàng — Y khoa, Dược & Sinh học',
    shortLabelVi: 'Y Dược & Sinh học',
    inspiredBy: 'Osmosis · BioRender · Kurzgesagt',
    surfaceMode: 'dot-lab',
    headerStyle: 'medical-stripe',
    defaultThemeId: 'emerald-science',
    defaultSubtitlePreset: 'light-box',
    defaultTransitionStyle: 'crossfade',
    compatibleOpeningPresets: [
      'teded-story-poster',
      'vox-editorial-split',
      'chalkboard-3b1b',
      'apple-keynote-kinetic',
    ],
    photoOverlayRotation: ['vox-spotlight', 'canva-split', 'canva-split-right', 'magazine-hero'],
    forbidTechBoxes: true,
    headingFont: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    bodyFont: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    shellAestheticVi:
      'Phong cách Y sinh học Sạch (Osmosis / BioRender): nền sáng tinh khiết chấm bi siêu mờ, vạch dọc màu ngọc y khoa, hình minh họa sinh học hữu cơ bo mềm, thẻ lâm sàng Triệu chứng → Cơ chế → Phác đồ và đồng hồ sinh học (BPM, mmHg, SpO2).',
    h5QuickChips: [
      { label: '+ Cơ chế Sinh lý', prompt: 'Minh họa cơ chế sinh học / tuần hoàn / tế bào hữu cơ nét bo tròn sạch chuẩn Osmosis.' },
      { label: '+ Chuỗi Lâm sàng', prompt: 'Trình bày 3 chặng Triệu chứng -> Cơ chế bệnh sinh -> Phác đồ xử trí / phòng ngừa rõ ràng.' },
      { label: '+ Khỏe vs Bệnh lý', prompt: 'So sánh trực quan trạng thái cơ quan khỏe mạnh với trạng thái tổn thương/bệnh lý.' },
      { label: '+ Chỉ số Sinh học', prompt: 'Hiển thị các chỉ số lâm sàng (huyết áp, nhịp tim, đường huyết) kèm ngưỡng an toàn nổi bật.' },
    ],
  },
};

export const CHANNEL_DNA_LIST: readonly ChannelDnaSpec[] = Object.values(CHANNEL_DNA_SPECS);

/**
 * Zero-token automatic resolver: maps any university faculty / custom prompt title
 * into one of the 8 distinct Channel DNAs so every discipline looks like its own show.
 */
function matchChannelDnaFromText(hay: string): ChannelDnaSpec | null {
  if (!hay.trim()) return null;

  // 1. Languages (English, Chinese, Japanese, Korean — avoid matching metaphors like "Ngôn ngữ của Tiền" or "Ngôn ngữ lập trình"!)
  if (
    /tiếng trung|hán ngữ|chữ hán|pinyin|hsk|thanh điệu|tiếng anh|ngoại ngữ|ielts|toeic|ngữ pháp|tiếng nhật|tiếng hàn|ngôn ngữ học|ngôn ngữ anh|ngôn ngữ trung|ngôn ngữ nhật|ngôn ngữ hàn|english|chinese|mandarin|vocabulary|grammar/.test(
      hay,
    )
  ) {
    return CHANNEL_DNA_SPECS['language-studio'];
  }

  // 2. Graphic Design & Interior Design & Fine Arts
  if (
    /thiết kế đồ họa|đồ họa|đồ hoạ|nội thất|mỹ thuật|typography|branding|nhận diện thương hiệu|moodboard|indochine|scandinavian|phối màu|60-30-10|không gian sống|poster|layout|ui\/ux|ux design|graphic design|interior/.test(
      hay,
    )
  ) {
    return CHANNEL_DNA_SPECS['design-atelier'];
  }

  // 2.5. Explicit Law & Jurisprudence (checked BEFORE accounting-finance so "Luật Kinh tế", "Luật Doanh nghiệp", "Pháp luật Thương mại" stay in law-documentary!)
  if (
    /luật|pháp luật|pháp lý|hợp đồng|tòa án|án lệ|tố tụng|hiến pháp|bộ luật|jurisprudence|\blaw\b|\blegal\b/.test(
      hay,
    )
  ) {
    return CHANNEL_DNA_SPECS['law-documentary'];
  }

  // 2.6. Explicit Database, AI/Prompt/GitHub & IT/Tech guard BEFORE accounting-finance so "Hệ quản trị cơ sở dữ liệu" or AI/GitHub lectures NEVER get hijacked into Finance/The Economist!
  if (
    /hệ quản trị cơ sở dữ liệu|cơ sở dữ liệu|\bcsdl\b|hqtcsdl|heqtcsdl|\bdbms\b|\brdbms\b|t-sql|\bsql\b|database|lập trình|kiến trúc hệ thống|kiến trúc phần mềm|microservices|docker|kubernetes|github|\bgit\b|commit|prompt|notebooklm|mã nguồn|mô hình ngôn ngữ|người\s*[-–]\s*ai|cộng tác.*ai|\bllm\b|\brag\b|neurips/.test(
      hay,
    )
  ) {
    return CHANNEL_DNA_SPECS['tech-canvas'];
  }

  // 3. Accounting, Finance, Banking, Economics, Monetary Policy / CBDC, Business, Marketing
  if (
    /kế toán|kiểm toán|định khoản|bút toán|chữ t kế toán|tài khoản chữ t|bảng cân đối|tài chính|ngân hàng|ngân hàng trung ương|\bnhtw\b|\bnhtm\b|\bcbdc\b|tiền tệ|tiền mặt|tiền gửi|khối tiền|tiền rộng|chính sách tiền tệ|thanh toán|ngoại hối|tỷ giá|dự trữ bắt buộc|tín dụng|chứng khoán|cổ phiếu|trái phiếu|vn-index|kinh tế|qtkd|quản trị kinh doanh|quản trị tài chính|marketing|lạm phát|lãi kép|cung cầu|lãi suất|dòng tiền|đầu tư|thuế|doanh nghiệp|logistics|accounting|finance|banking|monetary|central bank|currency|stock|economics/.test(
      hay,
    )
  ) {
    return CHANNEL_DNA_SPECS['accounting-finance'];
  }

  // 4. Tourism, Hospitality, Culinary, Heritage
  if (
    /du lịch|khách sạn|nhà hàng|lữ hành|hướng dẫn viên|tour|di sản|hội an|huế|đà nẵng|ẩm thực|hospitality|resort|tourism|travel|hotel/.test(
      hay,
    )
  ) {
    return CHANNEL_DNA_SPECS['tourism-heritage'];
  }

  // 5. IT, Software/System Architecture, Electronics, Embedded/IoT, Math, Physics, Automation
  // Checked BEFORE civil-architecture so "Kiến trúc Hệ thống / Phần mềm / Máy tính" routes to tech-canvas!
  if (
    /\bit\b|cntt|công nghệ thông tin|tin học|kiến trúc hệ thống|kiến trúc phần mềm|kiến trúc máy tính|mạng máy tính|mạng con|\bcidr\b|subnet|ipv4|ipv6|firewall|tường lửa|router|switch|\bdns\b|\bdhcp\b|\btcp\b|\budp\b|\bosi\b|\bhttp\b|\bhttps\b|\btls\b|\bssl\b|\bvpn\b|proxy|\bcdn\b|gói tin|định tuyến|đệ quy|call stack|\bstack\b|\bheap\b|con trỏ|bộ nhớ|cấu trúc dữ liệu|giải thuật|thuật toán|sắp xếp|quicksort|mergesort|big-?o|hệ điều hành|deadlock|b-?tree|transaction|\bacid\b|nhị phân|mã hóa|transformer|attention|embedding|vector|neural|nơ-?ron|backprop|heuristic|\bbfs\b|\bdfs\b|cơ sở dữ liệu|máy chủ|server|microservices|load balancer|redis|api gateway|kubernetes|devops|cloud|backend|frontend|lập trình|điện tử|vi mạch|bán dẫn|mạch điện|tự động hóa|iot|nhúng|vi điều khiển|viễn thông|oscilloscope|rlc|transistor|robot|vật lý|toán|đạo hàm|tích phân|hình học|ma trận|python|rust|java|golang|c\+\+|node\.?js|javascript|typescript|sql|database|csdl|\bai\b|\bllm\b|machine learning|deep learning|causal|an ninh mạng|blockchain|bitcoin|docker|react|excel|algorithm|electronics|circuit|github|\bgit\b|commit|prompt|notebooklm|mã nguồn|\brag\b|\bagent\b/.test(
      hay,
    )
  ) {
    return CHANNEL_DNA_SPECS['tech-canvas'];
  }

  // 6. Civil Engineering, Bridges & Roads, Transportation, Urban Infrastructure, Architecture
  if (
    /kiến trúc|quy hoạch|xây dựng|cầu đường|giao thông|hạ tầng|cơ sở hạ tầng|áo đường|đường bộ|cao tốc|nút giao|thoát nước|cấp nước|hào kỹ thuật|bọt biển|thiết kế cầu|dầm cầu|mố cầu|trụ cầu|nhịp cầu|cầu bê tông|cầu thép|lrfd|tcvn|kết cấu|cơ học kết cấu|sức bền vật liệu|nền móng|cọc|bê tông|cốt thép|dầm|mặt cắt|mặt bằng|giếng trời|thông gió|lam chắn nắng|địa kỹ thuật|công trình|nhà ống|bridge|civil|architecture|structural|concrete|infrastructure|highway|drainage/.test(
      hay,
    )
  ) {
    return CHANNEL_DNA_SPECS['civil-architecture'];
  }

  // 7. Medical, Pharmacy, Biology, Chemistry & Biochemistry
  if (
    /y khoa|y dược|dược|sinh học|sinh hóa|hóa học|hóa hữu cơ|hóa đại cương|nguyên tử|phân tử|benzen|ethanol|phản ứng|electron|tim|máu|tuần hoàn|tế bào|adn|dna|giải phẫu|bệnh|miễn dịch|thần kinh|điều dưỡng|lâm sàng|ecg|medical|biology|chemistry|biochem|molecule|anatomy|heart/.test(
      hay,
    )
  ) {
    return CHANNEL_DNA_SPECS['medical-lab'];
  }

  // 8. Law, History, Media, Social Sciences
  if (
    /luật|pháp lý|hợp đồng|tòa án|án lệ|lịch sử|xã hội|truyền thông|báo chí|tâm lý|triết học|chính trị|văn học|law|legal|history|documentary/.test(
      hay,
    )
  ) {
    return CHANNEL_DNA_SPECS['law-documentary'];
  }

  return null;
}

export function resolveChannelDna(
  domain?: string,
  projectTitle?: string,
  contentHint?: string,
): ChannelDnaSpec {
  // Priority 1: Explicit user-selected `domain` (skip generic/auto placeholders so opaque course codes never misfire)
  const cleanDomain = (domain || '').trim().toLowerCase();
  const isGenericDomain =
    !cleanDomain ||
    cleanDomain === 'auto' ||
    cleanDomain.includes('tự động') ||
    cleanDomain === 'giáo dục & khoa học';

  if (!isGenericDomain) {
    const byDomain = matchChannelDnaFromText(cleanDomain);
    if (byDomain) return byDomain;
  }

  // Priority 2: Project title (when descriptive)
  const cleanTitle = (projectTitle || '').trim().toLowerCase();
  if (cleanTitle) {
    const byTitle = matchChannelDnaFromText(cleanTitle);
    if (byTitle) return byTitle;
  }

  // Priority 3: Actual content hint (beat titles / narrations / prompt) — rescues opaque course codes like "TNAIM · C3.1 — · 5.3"!
  const cleanContent = (contentHint || '').trim().toLowerCase();
  if (cleanContent) {
    const byContent = matchChannelDnaFromText(cleanContent);
    if (byContent) return byContent;
  }

  // Safe neutral default: NEVER hijack unknown/opaque topics into accounting-finance!
  return CHANNEL_DNA_SPECS['universal-academic'];
}

export function getCompatibleOpeningPresets(domain?: string, projectTitle?: string): TitleMotionPreset[] {
  return resolveChannelDna(domain, projectTitle).compatibleOpeningPresets;
}

export function getPhotoOverlayForBeat(
  domain: string | undefined,
  projectTitle: string | undefined,
  photoOrdinal: number,
): PhotoOverlayMode {
  const rotation = resolveChannelDna(domain, projectTitle).photoOverlayRotation;
  return rotation[Math.abs(photoOrdinal) % rotation.length] ?? 'canva-split';
}
