'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Brain,
  Check,
  ChevronDown,
  FileText,
  Languages,
  Loader2,
  Lock,
  Palette,
  Paperclip,
  Play,
  Plus,
  Settings2,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import {
  SUBTITLE_LANGUAGE_OPTIONS,
  VIDEO_THEMES,
  VOICE_OPTIONS,
  getVideoTheme,
  isSceneVisualPending,
  getVisualArtStyle,
  getVoiceOption,
  type AspectRatio,
  type BrandPaletteId,
  type IngestedAsset,
  type LectureDepthPreset,
  type LectureVideoProject,
  type ProviderId,
  type SubtitleLanguageMode,
  type SubtitlePreset,
  type UniversityFacultyId,
  type VideoThemeId,
  type VisualArtStyleId,
  type VisualMixMode,
  type VoiceId,
} from '@/core/video-dsl';
import { resolveAutomaticAppearance } from '@/core/automatic-appearance';
import { DOMAIN_PACKS, resolveDomainPack } from '@/core/domain-packs';
import { StylePalettePicker } from '@/components/StylePalettePicker';
import { compressImageInBrowser } from '@/components/ExplainerCanvasRenderer';
import {
  GenerationPipelineStage,
  type LivePipelineProgress,
} from '@/components/GenerationPipelineStage';
import { HomeVideoLibrary } from '@/components/HomeVideoLibrary';
import { DurationDepthDropdown } from '@/components/DurationDepthDropdown';
import {
  TextbookSeriesDrawer,
  type ClientTextbookSeries,
} from '@/components/TextbookSeriesDrawer';
import type { SourceGroundingMode } from '@/core/source-grounding';
import type { TextbookSection } from '@/core/textbook-outline-parser';

function formatClock(ms: number): string {
  const sec = Math.max(0, Math.round(ms / 1000));
  return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
}

interface SavedPromptTemplate {
  id: string;
  label: string;
  prompt: string;
}

const SAVED_PROMPT_TEMPLATES_KEY = 'alv_saved_prompt_templates_v1';

const MULTIDISCIPLINE_PROMPT_TEMPLATES: ReadonlyArray<{
  id: string;
  label: string;
  hintVi: string;
  template: string;
}> = [
  {
    id: 'concept-sim-3d',
    label: 'Khái niệm & Mô phỏng 3D',
    hintVi: 'Giải thích cơ chế, cấu tạo không gian hoặc nguyên lý vận hành đa ngành',
    template:
      'Giải thích trực quan bản chất và cơ chế hoạt động của [Chủ đề của bạn]: bóc tách cấu tạo/các thành phần cốt lõi bằng mô phỏng động & không gian 3D đa dạng, kèm ví dụ thực tế dễ hiểu.',
  },
  {
    id: 'chapter-textbook',
    label: 'Bám sát Chương Giáo trình',
    hintVi: 'Dạy chuẩn theo mục/chương tài liệu đính kèm, không bịa số liệu ngoài sách',
    template:
      'Soạn bài giảng bám sát chuẩn xác nội dung [Chủ đề của bạn]: trình bày tuần tự các khái niệm, công thức/quy tắc và ví dụ gốc trong tài liệu bằng sơ đồ & mô phỏng sinh động, chốt lại ý trọng tâm cuối bài.',
  },
  {
    id: 'worked-exercise',
    label: 'Giải Bài tập / Từng bước',
    hintVi: 'Hướng dẫn giải toán, bài tập định lượng, thực hành kỹ thuật hoặc chạy lệnh',
    template:
      'Hướng dẫn giải chi tiết từng bước cho [Chủ đề của bạn]: nêu rõ đề bài & dữ kiện đầu vào, mô phỏng trực quan từng bước biến đổi/thực thi từ đầu đến kết quả cuối cùng và lưu ý các lỗi hay mắc.',
  },
  {
    id: 'case-study',
    label: 'Tình huống / Ca thực tế / Án lệ',
    hintVi: 'Phân tích tình huống kinh doanh, ca lâm sàng y khoa, án lệ pháp lý hoặc sự cố kỹ thuật',
    template:
      'Phân tích tình huống thực tế về [Chủ đề của bạn]: đặt bối cảnh vấn đề, mổ xẻ nguyên nhân – dữ kiện cốt lõi, đối chiếu các phương án/quy định áp dụng và rút ra bài học giải quyết thực tiễn.',
  },
  {
    id: 'data-comparison',
    label: 'Số liệu & Đối chiếu Biểu đồ',
    hintVi: 'So sánh chỉ số, xu hướng kinh tế, hiệu năng hoặc thống kê nghiên cứu',
    template:
      'Phân tích và đối chiếu trực quan về [Chủ đề của bạn]: trực quan hóa các chỉ số, tỷ trọng và sự khác biệt giữa các nhóm/phương án bằng biểu đồ động sắc nét kèm nhận xét cốt lõi.',
  },
  {
    id: 'language-dialogue',
    label: 'Ngoại ngữ · Từ vựng & Hội thoại',
    hintVi: 'Chọn nhanh 9 mẫu bài giảng Tiếng Anh, Tiếng Trung Quốc & Tiếng Nhật',
    template:
      'Bài giảng ngoại ngữ thực hành về [Chủ đề của bạn]: giới thiệu từ vựng trọng tâm kèm phiên âm, phân tích cấu trúc ngữ pháp ghép câu trực quan, đối chiếu lỗi thường gặp với câu chuẩn bản xứ và hội thoại mẫu.',
  },
  {
    id: 'it-computing',
    label: 'Công nghệ thông tin · Mạng · Lập trình · AI',
    hintVi: 'Chọn nhanh mẫu bài giảng Mạng máy tính, Lập trình/CSDL, AI & bài giảng CNTT theo chương',
    template:
      'Bài giảng Công nghệ thông tin trực quan về [Chủ đề của bạn]: minh họa luồng dữ liệu, trạng thái bộ nhớ/gói tin hoặc kiến trúc hệ thống bằng sơ đồ động từng bước (2D/3D đúng bản chất CNTT), kèm ví dụ thực tế và tổng kết nguyên lý cốt lõi.',
  },
  {
    id: 'econ-business',
    label: 'Kinh tế · Kế toán · QTKD · Tài chính · Logistics',
    hintVi: 'Chọn nhanh 12 mẫu bài giảng Kế toán, Quản trị Kinh doanh, Tài chính – Ngân hàng, Logistics & Chuỗi cung ứng + giáo trình theo chương',
    template:
      'Bài giảng Khối ngành Kinh tế trực quan về [Chủ đề của bạn]: trực quan hóa dòng tiền, tài khoản Nợ–Có, biểu đồ chỉ số tài chính hoặc luồng chuỗi cung ứng bằng sơ đồ & biểu đồ động sắc nét, gắn với số liệu/tình huống doanh nghiệp thực tế và tổng kết nguyên lý cốt lõi.',
  },
  {
    id: 'arch-interior-design',
    label: 'Kiến trúc · Nội thất · Thiết kế Đồ họa',
    hintVi: 'Chọn nhanh 9 mẫu bài giảng Kiến trúc, Thiết kế Nội thất, Thiết kế Đồ họa + bài giảng theo chương',
    template:
      'Bài giảng Kiến trúc – Nội thất – Thiết kế Đồ họa trực quan về [Chủ đề của bạn]: phân tích mặt bằng/mặt cắt kỹ thuật, tỷ lệ bố cục, ánh sáng – thông gió – màu sắc và ví dụ công trình/sản phẩm thực tế kết hợp hình ảnh sắc nét.',
  },
  {
    id: 'eng-civil-tourism',
    label: 'Điện – Điện tử · Xây dựng – Cầu đường · Du lịch',
    hintVi: 'Chọn nhanh 9 mẫu bài giảng Điện – Điện tử, Xây dựng – Cầu đường, Du lịch – Khách sạn + bài giảng theo chương',
    template:
      'Bài giảng Kỹ thuật Điện – Điện tử / Xây dựng – Cầu đường / Du lịch trực quan về [Chủ đề của bạn]: mô phỏng mạch điện/nội lực/tuyến điểm du lịch kèm thông số tính toán chuẩn xác, tình huống thực tế và tổng kết nguyên lý ứng dụng.',
  },
];

interface EngCivilTourismPresetGroup {
  groupId: 'electrical' | 'civil' | 'tourism';
  badge: string;
  labelVi: string;
  accentHex: string;
  presets: ReadonlyArray<{
    id: string;
    title: string;
    subtitle: string;
    prompt: string;
  }>;
}

const ENG_CIVIL_TOURISM_PROMPT_GROUPS: readonly EngCivilTourismPresetGroup[] = [
  {
    groupId: 'electrical',
    badge: 'ĐĐT',
    labelVi: 'Điện – Điện tử (3 mẫu)',
    accentHex: '#DC2626',
    presets: [
      {
        id: 'ee-hbridge-mosfet-buck',
        title: 'Mạch Cầu H (H-Bridge), MOSFET & Nguồn xung Buck',
        subtitle: 'Đảo chiều động cơ DC · PWM · Cuộn cảm & Diode Flyback',
        prompt:
          'Bài giảng Điện tử Công suất & Điều khiển: Nguyên lý đóng cắt của khóa bán dẫn N-MOSFET kèm diode bảo vệ Flyback, cơ chế Mạch Cầu H 4 van (Q1–Q4) đảo chiều quay động cơ DC an toàn (kèm thời gian chết Dead-time tránh ngắn mạch nhánh) và mạch nguồn xung hạ áp DC-DC Buck Converter điều chỉnh điện áp đầu ra theo chu kỳ nhiệm vụ PWM.',
      },
      {
        id: 'ee-opamp-scope-pid',
        title: 'Mạch Op-Amp, Máy hiện sóng & Điều khiển PID',
        subtitle: 'Khuếch đại đảo/không đảo · Dạng sóng đa kênh · Đáp ứng bước',
        prompt:
          'Bài giảng Kỹ thuật Điện tử & Tự động hóa: Phân tích mạch khuếch đại thuật toán Op-Amp (cấu hình đảo và không đảo), đọc tín hiệu điện áp – độ lệch pha trên máy hiện sóng số hai kênh, kết hợp nguyên lý bộ điều khiển PID (khâu tỷ lệ P, tích phân I, vi phân D) qua đồ thị đáp ứng bước và giảm vọt lố ổn định hệ thống.',
      },
      {
        id: 'ee-3phase-power-grid',
        title: 'Lưới điện 3 pha, Định luật Ohm – Kirchhoff & Công suất AC',
        subtitle: 'Sơ đồ truyền tải · Điện áp dây/pha · Hệ số công suất cos φ',
        prompt:
          'Bài giảng Kỹ thuật Điện đại cương: Phân tích mạch điện cơ bản theo Định luật Ohm và Kirchhoff, cấu trúc hệ thống lưới điện 3 pha từ nhà máy phát điện → trạm biến áp tăng/hạ áp → phụ tải công nghiệp, cùng ý nghĩa kỹ thuật và kinh tế của việc nâng cao hệ số công suất cos φ giảm tổn thất điện năng trên đường dây.',
      },
    ],
  },
  {
    groupId: 'civil',
    badge: 'XD',
    labelVi: 'Xây dựng – Cầu đường (3 mẫu)',
    accentHex: '#0284C7',
    presets: [
      {
        id: 'civil-beam-rebar',
        title: 'Nội lực Dầm (Momen – Lực cắt) & Bố trí Cốt thép',
        subtitle: 'Biểu đồ Q(x), M(x) · Miền nén/kéo · Tiết diện Bê tông cốt thép',
        prompt:
          'Bài giảng Kết cấu Bê tông Cốt thép & Sức bền Vật liệu (Xây dựng): Phân tích dầm đơn giản chịu tải trọng phân bố đều và tải tập trung — vẽ biểu đồ lực cắt Q(x), biểu đồ mô-men uốn M(x) và độ võng, từ đó giải thích nguyên lý bố trí cốt thép chịu kéo ở thớ dưới nhịp giữa, cốt đai chống cắt ở gần gối tựa và chiều dày lớp bê tông bảo vệ.',
      },
      {
        id: 'civil-cpm-evm-boq',
        title: 'Đường găng Tiến độ CPM, Quản lý EVM & Dự toán BOQ',
        subtitle: 'Critical Path · Đường cong S (CPI/SPI) · Bóc tách khối lượng',
        prompt:
          'Bài giảng Quản lý Dự án & Kinh tế Xây dựng: Lập sơ đồ tiến độ Gantt và xác định Đường găng (Critical Path Method – CPM) kiểm soát thời gian thi công, theo dõi chi phí – tiến độ thực tế bằng phương pháp Giá trị thu được EVM (đường cong chữ S: PV, EV, AC và chỉ số CPI, SPI), kết hợp bảng bóc tách khối lượng dự toán công trình BOQ.',
      },
      {
        id: 'civil-road-bridge-traffic',
        title: 'Kết cấu Áo đường Mềm, Nút giao thông & Thoát nước Đô thị',
        subtitle: 'Lớp bê tông nhựa/cấp phối · Chu kỳ đèn tín hiệu · Mạng thủy lực',
        prompt:
          'Bài giảng Kỹ thuật Cầu đường & Hạ tầng Đô thị: Phân tích mặt cắt ngang kết cấu áo đường mềm (lớp bê tông nhựa mặt, móng cấp phối đá dăm, nền đất đầm chặt và độ dốc ngang thoát nước mặt), kết hợp tổ chức pha đèn tín hiệu tại nút giao thông giảm ùn tắc và nguyên lý mạng lưới đường ống thoát nước đô thị.',
      },
    ],
  },
  {
    groupId: 'tourism',
    badge: 'DL',
    labelVi: 'Du lịch – Khách sạn (3 mẫu)',
    accentHex: '#059669',
    presets: [
      {
        id: 'tour-route-costing',
        title: 'Thiết kế Tuyến Du lịch, Lịch trình & Chiết tính Giá Tour',
        subtitle: 'Bản đồ hành trình · Chi phí cố định/biến đổi · Hòa vốn đoàn khách',
        prompt:
          'Bài giảng Nghiệp vụ Lữ hành & Thiết kế Tour (Du lịch): Quy trình xây dựng tuyến du lịch di sản miền Trung (Đà Nẵng – Hội An – Huế) trên bản đồ hành trình thực tế, nguyên tắc phân bổ thời gian di chuyển – tham quan hợp lý, kết hợp bảng chiết tính giá thành tour (Tour Costing) tách bạch chi phí cố định (xe, hướng dẫn viên) với chi phí biến đổi theo từng khách (khách sạn, ăn uống, vé tham quan) và điểm hòa vốn số khách.',
      },
      {
        id: 'tour-hotel-revpar-service',
        title: 'Quản trị Doanh thu Khách sạn (RevPAR, ADR) & Chuẩn Phục vụ',
        subtitle: 'Công suất phòng OCC · Giá bình quân ADR · Bàn tiệc chuẩn 5 sao',
        prompt:
          'Bài giảng Quản trị Khách sạn & Nhà hàng (Du lịch): Phân tích 3 chỉ số sống còn trong quản trị doanh thu khách sạn — Tỷ lệ lấp đầy phòng (OCC), Giá phòng bình quân (ADR) và Doanh thu trên mỗi phòng khả dụng (RevPAR = OCC × ADR) qua biến động mùa cao điểm/thấp điểm, kết hợp tiêu chuẩn bài trí bàn tiệc Âu – Á trong nhà hàng 5 sao.',
      },
      {
        id: 'tour-sustainable-heritage',
        title: 'Du lịch Bền vững, Bảo tồn Di sản & Sức chứa Điểm đến',
        subtitle: 'Cân bằng Kinh tế–Môi trường–Văn hóa · Quản trị quá tải du lịch',
        prompt:
          'Bài giảng Du lịch Bền vững & Quản trị Điểm đến: Phân tích 3 trụ cột phát triển du lịch bền vững (Kinh tế địa phương – Bảo tồn văn hóa bản địa – Bảo vệ môi trường sinh thái), khái niệm Sức chứa điểm đến (Carrying Capacity) phòng chống quá tải du lịch (Overtourism) và các giải pháp phân luồng khách theo mùa vụ và tuyến vệ tinh.',
      },
    ],
  },
];

const ENG_CIVIL_TOURISM_CHAPTER_PRESETS: ReadonlyArray<{
  id: string;
  chapterBadge: string;
  title: string;
  subtitle: string;
  prompt: string;
}> = [
  {
    id: 'ee-ch-1',
    chapterBadge: 'Chương 1 · Điện – Điện tử',
    title: 'Mạch điện, Linh kiện Bán dẫn & Điều khiển Tự động',
    subtitle: 'Định luật mạch → MOSFET/Cầu H/Buck → Op-Amp & PID → Cầu nối Chương 2',
    prompt:
      'Soạn bài giảng đại học theo chương — Chương 1 (Kỹ thuật Điện – Điện tử): Mạch điện cơ bản, Linh kiện Bán dẫn Công suất và Nguyên lý Điều khiển. Bố cục chuẩn: (1) Ôn nhanh dòng – áp – công suất trên mạch nguyên lý, (2) Cơ chế đóng cắt MOSFET, Cầu H đảo chiều động cơ và nguồn hạ áp Buck, (3) Phân tích tín hiệu trên máy hiện sóng và nguyên lý ổn định hệ thống, (4) Tổng kết chương & cầu nối sang Chương 2.',
  },
  {
    id: 'civil-ch-2',
    chapterBadge: 'Chương 2 · Xây dựng – Cầu đường',
    title: 'Nội lực Kết cấu, Cốt thép & Quản lý Tiến độ CPM – EVM',
    subtitle: 'Biểu đồ Q/M → Bố trí cốt thép → Đường găng CPM → Dự toán BOQ',
    prompt:
      'Soạn bài giảng đại học theo chương — Chương 2 (Kỹ thuật Xây dựng & Cầu đường): Phân tích Nội lực Dầm, Bố trí Cốt thép và Quản lý Tiến độ Dự án. Trình bày mạch lạc: (1) Tính và vẽ biểu đồ lực cắt Q(x), mô-men uốn M(x) của dầm chịu tải, (2) Nguyên tắc đặt cốt thép chịu kéo – cốt đai chống cắt trên mặt cắt BTCT, (3) Lập đường găng tiến độ CPM và kiểm soát chi phí bằng EVM, (4) Tổng kết chương & cầu nối sang Chương 3.',
  },
  {
    id: 'tour-ch-3',
    chapterBadge: 'Chương 3 · Du lịch – Khách sạn',
    title: 'Thiết kế Tuyến Tour, Chiết tính Giá & Quản trị RevPAR',
    subtitle: 'Bản đồ tuyến điểm → Tour Costing → Chỉ số ADR/RevPAR → Tổng kết',
    prompt:
      'Soạn bài giảng đại học theo chương — Chương 3 (Quản trị Du lịch & Lữ hành): Thiết kế Tuyến điểm, Chiết tính Giá Tour và Quản trị Doanh thu Khách sạn. Bố cục chuẩn: (1) Nguyên tắc xây dựng lịch trình và bản đồ tuyến du lịch hấp dẫn, (2) Thực hành lập bảng chiết tính giá thành tour (chi phí cố định, biến đổi, biên lợi nhuận), (3) Phân tích mối quan hệ OCC – ADR – RevPAR trong khách sạn, (4) Tổng kết chương & cầu nối sang Chương 4.',
  },
];

const ENG_CIVIL_TOURISM_CLO_PRESETS: ReadonlyArray<{
  id: string;
  courseCode: string;
  programTag: string;
  title: string;
  cloSummary: string;
  prompt: string;
}> = [
  {
    id: 'dau-clo-fou216',
    courseCode: 'FOU216',
    programTag: 'Kỹ thuật XD · 7580201',
    title: 'Nền và Móng (Cơ học đất, Móng nông & Móng sâu)',
    cloSummary: 'CLO1–3,6–7 · Địa tầng & Mực nước ngầm · Móng nông vs Móng cọc · Kiểm tra p ≤ R & Lún S',
    prompt:
      'Tạo bài giảng đại học chuẩn đầu ra học phần (CLO) cho sinh viên ngành Kỹ thuật Xây dựng (CTĐT 7580201 · Khóa K26 · ĐH Kiến trúc Đà Nẵng): Môn học FOU216 — Nền và Móng (3 TC · HK5). Bám sát chuẩn CLO1, CLO2, CLO3, CLO6, CLO7: (1) Kiến thức nền tảng cơ học đất nền móng và sức chịu tải của nền đất (cắt trượt, ứng suất hữu hiệu); (2) Phân tích tải trọng công trình và đọc mặt cắt địa chất công trình (lớp đất yếu, tầng đất tốt chịu lực, mực nước ngầm); (3) So sánh nguyên lý làm việc và phạm vi áp dụng của Móng nông (móng đơn, móng băng, móng bè) với Móng sâu (móng cọc truyền tải qua ma sát thành và sức kháng mũi); (4) Hai điều kiện kiểm tra bắt buộc khi thiết kế móng (áp lực đáy móng p_max ≤ R và độ lún giới hạn S ≤ S_gh) qua ví dụ số liệu cụ thể, bẫy thiết kế lún lệch, và ứng dụng phần mềm Plaxis / Geo5 / SAP2000.',
  },
  {
    id: 'dau-clo-icn301',
    courseCode: 'ICN301',
    programTag: 'Điện - Điện tử · 7510301',
    title: 'Mạng truyền thông công nghiệp & SCADA',
    cloSummary: 'CLO1–4 · Kim tự tháp tự động hóa · Modbus/PROFIBUS/CAN/Ethernet · Kiến trúc SCADA & HMI',
    prompt:
      'Tạo bài giảng đại học chuẩn đầu ra học phần (CLO) cho sinh viên ngành Công nghệ Kỹ thuật Điện, Điện tử (CTĐT 7510301 · Khóa K26 · ĐH Kiến trúc Đà Nẵng): Môn học ICN301 — Mạng truyền thông công nghiệp và SCADA (2 TC · HK7). Bám sát chuẩn CLO1–CLO4: (1) Tổng quan Kim tự tháp Tự động hóa nhà máy (Field/Cảm biến → Control PLC → Supervisory SCADA → Enterprise MES/ERP) và đặc thù thời gian thực, chống nhiễu của mạng công nghiệp; (2) So sánh cơ chế truyền tin và sơ đồ ứng dụng các chuẩn công nghiệp phổ biến: Modbus RTU (RS-485 Master–Slave), PROFIBUS, CANbus và Industrial Ethernet / Modbus TCP/IP; (3) Cấu trúc chức năng hệ thống SCADA (RTU/PLC hiện trường → Kênh truyền thông → SCADA Server & Historian → Trạm giám sát HMI); (4) Nguyên tắc thiết kế giao diện giám sát HMI chuẩn công nghiệp (trạng thái van/bơm, phân cấp màu cảnh báo, đồ thị xu hướng thời gian thực) và lỗi cần tránh khi triển khai nhà máy.',
  },
  {
    id: 'dau-clo-foo334',
    courseCode: 'FOO334',
    programTag: 'Du lịch & Lữ hành · 7810103',
    title: 'Nghiệp vụ Lễ tân (Guest Cycle, Upselling & Xử lý L.A.S.T)',
    cloSummary: 'CLO2–5 · 4 Giai đoạn Guest Cycle · Bán phòng & Upselling/RevPAR · Xử lý phàn nàn L.A.S.T',
    prompt:
      'Tạo bài giảng đại học chuẩn đầu ra học phần (CLO) cho sinh viên ngành Quản trị Dịch vụ Du lịch và Lữ hành (CTĐT 7810103 · Khóa K26 · ĐH Kiến trúc Đà Nẵng): Môn học FOO334 — Nghiệp vụ Lễ tân (3 TC · HK3). Bám sát chuẩn CLO2–CLO5: (1) Vai trò trung tâm của Bộ phận Tiền sảnh (Front Office) là bộ mặt và đầu mối điều phối khách sạn; (2) Chu trình phục vụ khách 4 giai đoạn chuẩn quốc tế (Guest Cycle: Trước khi đến & Đặt phòng → Đăng ký Check-in → Phục vụ trong thời gian lưu trú → Thanh toán & Tiễn khách Check-out); (3) Kỹ năng bán phòng trực tiếp, phân biệt Upselling (nâng hạng phòng) với Cross-selling (bán kèm dịch vụ) và tác động trực tiếp đến ADR & RevPAR qua số liệu minh họa; (4) Quy trình xử lý phàn nàn khách hàng 4 bước chuẩn L.A.S.T (Listen – Apologize – Solve – Thank) và tình huống xử lý overbooking tinh tế, kết hợp 1–2 ảnh thực tế sảnh lễ tân khách sạn khi phù hợp.',
  },
  {
    id: 'dau-clo-rgd347',
    courseCode: 'RGD347',
    programTag: 'Cầu đường / GT · 7580205',
    title: 'Thiết kế Hình học & Khảo sát Đường Ôtô (TCVN 4054)',
    cloSummary: 'CLO1–4 · Bình đồ–Trắc dọc–Trắc ngang · Đường cong nằm & Siêu cao · Tầm nhìn hãm xe',
    prompt:
      'Tạo bài giảng đại học chuẩn đầu ra học phần (CLO) cho sinh viên ngành Kỹ thuật Xây dựng Công trình Giao thông (CTĐT 7580205 · Khóa K26 · ĐH Kiến trúc Đà Nẵng): Môn học RGD347 — Thiết kế hình học và khảo sát đường Ôtô (3 TC · HK5). Bám sát chuẩn CLO1–CLO4: (1) Trình tự công tác khảo sát địa hình, địa chất, thủy văn phục vụ thiết kế tuyến đường ô tô; (2) Ba hình chiếu cốt lõi trong hồ sơ thiết kế đường theo TCVN 4054: Bình đồ (mặt bằng tuyến), Trắc dọc (độ dốc dọc i) và Trắc ngang (mặt cắt ngang nền–mặt đường, lề đường, rãnh biên); (3) Nguyên lý vật lý và tính toán hình học an toàn: bán kính đường cong nằm R, độ dốc siêu cao i_sc chống lực ly tâm, mở rộng mặt đường trong đường cong, đường cong đứng lồi/lõm và tầm nhìn hãm xe S1; (4) So sánh lựa chọn phương án tuyến hợp lý dựa trên địa hình và chỉ tiêu kinh tế – kỹ thuật.',
  },
  {
    id: 'dau-clo-hbs352',
    courseCode: 'HBS352',
    programTag: 'Kỹ thuật Xây dựng · 7580201',
    title: 'Kết cấu Nhà cao tầng (Hệ kết cấu, Gió–Động đất & ETABS)',
    cloSummary: 'CLO1–4 · Khung–Vách–Lõi–Ống · Tải trọng Gió TCVN 2737 & Động đất TCVN 9386 · Kiểm tra chuyển vị',
    prompt:
      'Tạo bài giảng đại học chuẩn đầu ra học phần (CLO) cho sinh viên ngành Kỹ thuật Xây dựng (CTĐT 7580201 · Khóa K26 · ĐH Kiến trúc Đà Nẵng): Môn học HBS352 — Kết cấu nhà cao tầng (2 TC · HK7). Bám sát chuẩn CLO1–CLO4: (1) Đặc điểm chịu lực của nhà cao tầng (tải trọng ngang chi phối độ cứng và chuyển vị đỉnh Δ/H) và phân loại các hệ kết cấu chịu lực chính: Hệ khung, Hệ vách cứng, Hệ khung–vách kết hợp, Hệ lõi cứng và Hệ ống (Tube / Outrigger) kèm nguyên tắc bố trí mặt bằng đối xứng tránh xoắn; (2) Xác định tải trọng đứng và tải trọng ngang theo tiêu chuẩn hiện hành: Tải trọng gió (TCVN 2737 — gió tăng phi tuyến theo chiều cao, thành phần tĩnh & động) và Tải trọng động đất (TCVN 9386 — lực cắt đáy, phổ phản ứng và chu kỳ dao động riêng T1); (3) Tính toán, kiểm tra các cấu kiện chính (cột, dầm, vách cứng, lõi thang máy) và giới hạn chuyển vị đỉnh / lệch tầng với phần mềm phân tích kết cấu ETABS.',
  },
  {
    id: 'dau-clo-poe201',
    courseCode: 'POE201',
    programTag: 'Điện – Điện tử · 7510301',
    title: 'Điện tử Công suất (IGBT/SCR, Chỉnh lưu, DC–DC & Biến tần)',
    cloSummary: 'CLO2–4 · Linh kiện Diode/SCR/MOSFET/IGBT · Chỉnh lưu · Buck/Boost · Nghịch lưu PWM & Biến tần',
    prompt:
      'Tạo bài giảng đại học chuẩn đầu ra học phần (CLO) cho sinh viên ngành Công nghệ Kỹ thuật Điện, Điện tử (CTĐT 7510301 · Khóa K26 · ĐH Kiến trúc Đà Nẵng): Môn học POE201 — Điện tử công suất (3 TC · HK4). Bám sát chuẩn CLO2–CLO4: (1) Cấu tạo, đặc tuyến V–I, vùng làm việc và lựa chọn linh kiện bán dẫn công suất công nghiệp (Diode công suất, Thyristor SCR điều khiển góc kích α, MOSFET tần số cao, IGBT công suất lớn); (2) Nguyên lý hoạt động và dạng sóng của 3 nhóm mạch biến đổi cốt lõi: Mạch chỉnh lưu AC→DC (cầu 1 pha, cầu 3 pha, chỉnh lưu có điều khiển), Mạch biến đổi DC→DC (Buck hạ áp, Boost tăng áp bằng xung PWM chu kỳ nhiệm vụ D) và Mạch nghịch lưu DC→AC & Biến tần điều tốc động cơ 3 pha (SPWM, quy luật V/f = const); (3) Ví dụ phân tích, tính toán thông số kỹ thuật thực chiến: điện áp chỉnh lưu trung bình U_d, điện áp ra V_out = D·V_in, chọn khóa van và bảo vệ quá áp/nhiệt trong công nghiệp.',
  },
];

const LANGUAGE_CLO_PRESETS: ReadonlyArray<{
  id: string;
  courseCode: string;
  programTag: string;
  title: string;
  cloSummary: string;
  prompt: string;
}> = [
  {
    id: 'dau-clo-eft303',
    courseCode: 'EFT303',
    programTag: 'Tiếng Anh du lịch · 7220201',
    title: 'Tiếng Anh Du lịch (Thuyết minh Tuyến điểm & Thủ tục Sân bay)',
    cloSummary: 'CLO1–5 · Từ vựng nghề du lịch & IPA · Thuyết minh điểm đến · Hội thoại Check-in sân bay · Thiết kế Tour',
    prompt:
      'Tạo bài giảng đại học chuẩn đầu ra học phần (CLO) cho sinh viên ngành Tiếng Anh du lịch (CTĐT 7220201 · Khóa K26 · ĐH Kiến trúc Đà Nẵng): Môn học EFT303 — Tiếng Anh du lịch (2 TC · HK4). Bám sát chuẩn CLO1–CLO5: (1) Từ vựng cốt lõi kèm phiên âm IPA về phẩm chất, kỹ năng và vị trí công việc du lịch (Tour Guide, Concierge, Travel Consultant, Itinerary); (2) Cấu trúc câu tiếng Anh thuyết minh điểm đến nổi tiếng Việt Nam (VD: Phố cổ Hội An, Đà Nẵng) kèm ngữ điệu nhấn trọng âm tự nhiên khi dẫn đoàn; (3) So sánh & tư vấn lựa chọn loại hình du lịch phù hợp nhu cầu khách (Cultural Tour, Eco-tourism, Resort Stay); (4) Hội thoại thực tế & cụm câu chuẩn quy trình thủ tục check-in tại sân bay (boarding pass, window/aisle seat, baggage allowance, departure gate); (5) Khung thiết kế chương trình tour trọn gói ngắn bằng tiếng Anh và sửa lỗi diễn đạt thường gặp.',
  },
  {
    id: 'dau-clo-cph247',
    courseCode: 'CPH247',
    programTag: 'Tiếng Trung biên-phiên dịch · 7220204',
    title: 'Ngữ âm Văn tự Tiếng Trung (Thanh mẫu–Vận mẫu–4 Thanh điệu & Bút thuận)',
    cloSummary: 'CLO1–4 · Cấu âm Thanh mẫu–Vận mẫu · 4 Thanh điệu 55–35–214–51 & Biến điệu · Bút thuận Ô Điền tự',
    prompt:
      'Tạo bài giảng đại học chuẩn đầu ra học phần (CLO) cho sinh viên ngành Tiếng Trung Quốc biên - phiên dịch (CTĐT 7220204 · Khóa K26 · ĐH Kiến trúc Đà Nẵng): Môn học CPH247 — Ngữ âm văn tự Tiếng Trung (2 TC · HK1). Bám sát chuẩn CLO1–CLO4: (1) Cấu tạo âm tiết Hán ngữ (Thanh mẫu + Vận mẫu + Thanh điệu) và phân biệt vị trí cấu âm quan trọng (âm bật hơi vs không bật hơi: b/p, d/t, g/k, z/c, zh/ch); (2) Đường cao độ 4 thanh điệu trên thang 5 bậc (55 – 35 – 214 – 51) và quy tắc Biến điệu thực chiến (biến điệu hai thanh 3 liền nhau: 你好 nǐ hǎo → ní hǎo, biến điệu 一 yī và 不 bù); (3) Quá trình diễn biến văn tự chữ Hán từ Giáp cốt văn → Kim văn → Tiểu triện → Lệ thư → Khải thư; (4) Các nét cơ bản, 7 quy tắc bút thuận trong ô Điền tự (Tianzige) cho các chữ nền tảng (你, 好, 汉, 学) và phân tích cấu trúc chữ Hán (trái–phải, trên–dưới, bao quanh).',
  },
];

interface ArchDesignPresetGroup {
  groupId: 'architecture' | 'interior' | 'graphic';
  badge: string;
  labelVi: string;
  accentHex: string;
  presets: ReadonlyArray<{
    id: string;
    title: string;
    subtitle: string;
    prompt: string;
  }>;
}

const ARCH_DESIGN_PROMPT_GROUPS: readonly ArchDesignPresetGroup[] = [
  {
    groupId: 'architecture',
    badge: 'KT',
    labelVi: 'Kiến trúc (3 mẫu)',
    accentHex: '#0F766E',
    presets: [
      {
        id: 'arch-ventilation-facade',
        title: 'Thông gió Tự nhiên, Che nắng & Mặt cắt Nhà cao tầng',
        subtitle: 'Hiệu ứng ống khói · Lam chắn nắng · Lõi kết cấu & sàn',
        prompt:
          'Bài giảng Nguyên lý Thiết kế Kiến trúc: Cơ chế Thông gió tự nhiên (thông gió xuyên phòng & hiệu ứng ống khói), giải pháp lam che nắng mặt đứng theo hướng nắng và mặt cắt phân tầng kết cấu nhà cao tầng nhiệt đới. Kết hợp sơ đồ luồng gió đối lưu, bóc tách cấu tạo vỏ bao che và ví dụ công trình kiến trúc xanh thực tế.',
      },
      {
        id: 'arch-zoning-circulation',
        title: 'Phân khu Chức năng, Lưới cột & Giao thông Mặt bằng',
        subtitle: 'Không gian công cộng/riêng tư · Trục giao thông · Tỷ lệ',
        prompt:
          'Bài giảng Tổ chức Không gian Kiến trúc: Nguyên lý phân khu chức năng (vùng động – vùng tĩnh, không gian công cộng – bán công cộng – riêng tư), tổ chức hệ lưới cột kết cấu và mạch giao thông ngang/đứng trên mặt bằng công trình. Đối chiếu mặt bằng tổ chức hợp lý với lỗi cắt chéo luồng di chuyển thường gặp.',
      },
      {
        id: 'arch-tropical-sun-wind',
        title: 'Kiến trúc Nhiệt đới Bền vững & Quỹ đạo Nắng – Gió',
        subtitle: 'Góc nắng hạ/đông chí · Vi khí hậu · Tiết kiệm năng lượng',
        prompt:
          'Bài giảng Kiến trúc Sinh khí hậu & Bền vững: Phân tích tác động của quỹ đạo mặt trời (hạ chí – đông chí) và hướng gió chủ đạo đến định hướng công trình nhiệt đới gió mùa. Trình bày các chiến lược thiết kế thụ động (khoảng lùi, hiên sâu, giếng trời, tường hai lớp, cây xanh mặt đứng) và so sánh mức giảm tải nhiệt điều hòa.',
      },
    ],
  },
  {
    groupId: 'interior',
    badge: 'NT',
    labelVi: 'Thiết kế Nội thất (3 mẫu)',
    accentHex: '#B45309',
    presets: [
      {
        id: 'int-color-lighting-3layers',
        title: 'Quy tắc Phối màu 60–30–10 & Ánh sáng 3 Lớp Nội thất',
        subtitle: 'Tỷ lệ màu · Ambient / Task / Accent · Nhiệt độ màu Kelvin',
        prompt:
          'Bài giảng Thiết kế Nội thất: Quy tắc phối màu 60–30–10 (60% nền chủ đạo, 30% nội thất bổ trợ, 10% điểm nhấn) kết hợp nguyên lý chiếu sáng 3 lớp (Ánh sáng tổng thể Ambient, Ánh sáng chức năng Task, Ánh sáng nhấn Accent) và thang nhiệt độ màu Kelvin (2700K ấm – 4000K trung tính – 6000K lạnh) ứng dụng trong không gian phòng khách và làm việc thực tế.',
      },
      {
        id: 'int-ergonomics-kitchen',
        title: 'Nhân trắc học, Tam giác Bếp & Mặt bằng Căn hộ',
        subtitle: 'Tam giác Bếp–Rửa–Tủ lạnh · Lối đi chuẩn · Tối ưu công năng',
        prompt:
          'Bài giảng Nhân trắc học & Bố trí Nội thất: Nguyên lý Tam giác làm việc trong nhà bếp (Bếp nấu – Chậu rửa – Tủ lạnh với tổng chu vi chuẩn 4–7m), kích thước nhân trắc học cho lối đi, bàn ăn, sofa và cách quy hoạch mặt bằng căn hộ nhỏ không gian mở. So sánh bố cục bếp chữ L, chữ U, song song và các lỗi cản trở giao thông.',
      },
      {
        id: 'int-styles-materials',
        title: 'So sánh Phong cách Nội thất: Hiện đại, Japandi & Industrial',
        subtitle: 'Bảng vật liệu · Không gian âm · Cảm xúc & Ánh sáng',
        prompt:
          'Bài giảng Phong cách & Vật liệu Nội thất: Phân tích và đối chiếu 3 phong cách nội thất tiêu biểu — Hiện đại (Modern), Japandi (Nhật – Bắc Âu) và Công nghiệp (Industrial) qua 4 trụ cột: bảng vật liệu chủ đạo (gỗ sáng, đá mờ, bê tông trần, kim loại đen), bảng màu, đường nét hình học và cách xử lý ánh sáng tự nhiên.',
      },
    ],
  },
  {
    groupId: 'graphic',
    badge: 'ĐH',
    labelVi: 'Thiết kế Đồ họa (3 mẫu)',
    accentHex: '#BE185D',
    presets: [
      {
        id: 'gfx-grid-hierarchy-typo',
        title: 'Lưới Tỷ lệ Vàng, Phân cấp Thị giác & Typography',
        subtitle: 'Grid 12 cột · F/Z-Pattern · Cỡ chữ, Khoảng trắng & Dẫn mắt',
        prompt:
          'Bài giảng Nguyên lý Thiết kế Đồ họa: Hệ lưới bố cục (Grid 12 cột & Tỷ lệ vàng 1:1.618), Phân cấp Thị giác (Visual Hierarchy) điều hướng mắt người xem theo quy luật F-Pattern và Z-Pattern, kết hợp nghệ thuật Typography (tương phản kích thước, độ dày nét, khoảng cách dòng và không gian âm). Đối chiếu poster rối mắt với bố cục chuẩn chuyên nghiệp.',
      },
      {
        id: 'gfx-color-wcag-brand',
        title: 'Lý thuyết Màu sắc, Tương phản WCAG & CMYK vs RGB',
        subtitle: 'Bánh xe màu · Bổ túc/Tương đồng · Tương phản 4.5:1 · In ấn/Số',
        prompt:
          'Bài giảng Màu sắc trong Thiết kế Đồ họa: Cấu trúc bánh xe màu (Hue, Saturation, Value), 4 hòa sắc cốt lõi (Đơn sắc, Tương đồng, Bổ túc, Bộ ba Triadic), tiêu chuẩn tương phản dễ đọc WCAG (>= 4.5:1) và sự khác biệt bản chất giữa hệ màu cộng RGB (màn hình) với hệ màu trừ CMYK (in ấn) tránh lệch màu khi xuất bản.',
      },
      {
        id: 'gfx-gestalt-logo-brand',
        title: 'Nguyên lý Gestalt & Thiết kế Logo – Nhận diện Thương hiệu',
        subtitle: 'Gần gũi · Tương đồng · Khép kín · Khả năng thu nhỏ logo',
        prompt:
          'Bài giảng Nhận diện Thương hiệu & Thị giác (Đồ họa): Ứng dụng 5 nguyên lý thị giác Gestalt (Proximity – Gần gũi, Similarity – Tương đồng, Closure – Khép kín, Continuity – Liên tục, Figure–Ground – Hình và Nền) vào thiết kế Logo và Hệ thống Nhận diện Thương hiệu. Phân tích tiêu chí logo chuẩn: đơn giản, dễ nhớ, sắc nét khi thu nhỏ 16px và dùng đơn sắc.',
      },
    ],
  },
];

const DAU_ARCH_CLO_K26_PRESETS: ReadonlyArray<{
  id: string;
  courseBadge: string;
  bloomBadge: string;
  title: string;
  subtitle: string;
  prompt: string;
}> = [
  {
    id: 'clo-acd210-construction',
    courseBadge: 'ACD210 · CLO1, 2, 4',
    bloomBadge: 'Bloom 2·4·3',
    title: 'Cấu tạo Kiến trúc: 6 Bộ phận & Chống thấm – Cách nhiệt Mái',
    subtitle: 'Móng–Tường–Sàn–Thang–Mái–Cửa · Khí hậu · Các lớp cấu tạo mái bằng',
    prompt:
      'Bài giảng chuẩn đầu ra DAU K26 — Học phần ACD210 (Cấu tạo kiến trúc · CTĐT 7580101 · 3 TC), bám sát 3 chuẩn đầu ra: [CLO1 · Bloom 2 Hiểu] Trình bày nguyên lý cấu tạo và chức năng chịu lực – bao che của 6 bộ phận chính trong công trình dân dụng: Móng, Tường, Sàn, Cầu thang, Mái và Cửa; [CLO2 · Bloom 4 Phân tích] Phân tích sự lựa chọn giải pháp cấu tạo tường bao che và mái phù hợp với điều kiện khí hậu nhiệt đới ẩm Việt Nam (bức xạ nắng lớn, mưa nhiều); [CLO4 · Bloom 3 Vận dụng] Bóc tách chi tiết mặt cắt các lớp cấu tạo chống thấm, cách nhiệt và tạo dốc thoát nước mái bằng (bê tông cốt thép → lớp tạo dốc → màng chống thấm → lớp cách nhiệt → lớp bảo vệ/lát gạch), kèm lỗi hay gặp khi thi công cầu nhiệt và thấm cổ ống.',
  },
  {
    id: 'clo-aal205-acoustics-optics',
    courseBadge: 'AAL205 · CLO2, 3, 4',
    bloomBadge: 'Bloom 2·2·4',
    title: 'Quang học & Âm học Kiến trúc: Chiếu sáng & Tiện nghi Âm thanh',
    subtitle: 'Ánh sáng tự nhiên/3 lớp nhân tạo · Thời gian vang RT60 · Vật liệu hút âm',
    prompt:
      'Bài giảng chuẩn đầu ra DAU K26 — Học phần AAL205 (Âm học & Quang học kiến trúc · CTĐT 7580101 · 2 TC), bám sát 3 chuẩn đầu ra: [CLO2 · Bloom 2 Hiểu] Nguyên tắc tổ chức chiếu sáng tự nhiên (hệ số chiếu sáng tự nhiên, kiểm soát độ chói qua kính/lam che nắng) kết hợp 3 lớp ánh sáng nhân tạo (Ambient chiếu sáng chung, Task công năng, Accent nhấn) và nhiệt độ màu Kelvin (2955K ấm vs 5722K lạnh) đáp ứng tiện nghi thị giác; [CLO3 · Bloom 2 Hiểu] Các phương pháp tiếp cận thiết kế âm học phòng: phân biệt âm trực tiếp, âm phản xạ sớm có ích và âm vang dội, công thức thời gian âm vang Sabine RT60 = 0.161·V/A; [CLO4 · Bloom 4 Phân tích] Phân tích lỗi chói lóa – tiếng vang dội trong giảng đường/hội trường và cách phối hợp vật liệu hút âm (gỗ tiêu âm, len khoáng, thảm) với bề mặt phản xạ định hướng.',
  },
  {
    id: 'clo-ubl334-urban-planning',
    courseBadge: 'UBL334 · CLO2, 3, 4',
    bloomBadge: 'Bloom 2·3·2',
    title: 'Quy hoạch Đô thị: Phân khu Chức năng TOD & Chỉ tiêu Khu đất',
    subtitle: 'Vòng đi bộ 5–10 phút · Mật độ XD · Hệ số FAR · Chỉ giới & khoảng lùi',
    prompt:
      'Bài giảng chuẩn đầu ra DAU K26 — Học phần UBL334 (Quy hoạch đô thị · CTĐT 7580101 · 2 TC), bám sát 3 chuẩn đầu ra: [CLO2 · Bloom 2 Hiểu] Khái niệm đô thị, quy hoạch đô thị và tiến trình chuyển dịch từ đô thị đơn nhân dàn trải sang đô thị nén đa trung tâm bền vững; [CLO3 · Bloom 3 Vận dụng] Nguyên tắc tổ chức các khu chức năng đô thị (đất ở, thương mại – dịch vụ, công viên cây xanh, giao thông) theo mô hình TOD quanh ga vận tải công cộng với bán kính đẳng thời đi bộ 5 phút (400m) và 10 phút (800m); [CLO4 · Bloom 2 Hiểu] Giải thích và tính toán minh họa bộ chỉ tiêu kinh tế – kỹ thuật cốt lõi của một lô đất trong hồ sơ quy hoạch chi tiết: Mật độ xây dựng (%), Hệ số sử dụng đất (FAR = Tổng diện tích sàn / Diện tích lô đất), tầng cao tối đa, chỉ giới đường đỏ – chỉ giới xây dựng và khoảng lùi công trình.',
  },
];

const ARCH_DESIGN_CHAPTER_PRESETS: ReadonlyArray<{
  id: string;
  chapterBadge: string;
  title: string;
  subtitle: string;
  prompt: string;
}> = [
  {
    id: 'arch-ch-1',
    chapterBadge: 'Chương 1 · Kiến trúc',
    title: 'Nguyên lý Tổ hợp Hình khối & Không gian Kiến trúc',
    subtitle: 'Điểm–Đường–Mặt–Khối → Tỷ lệ & Nhịp điệu → Tổ chức mặt bằng → Cầu nối Chương 2',
    prompt:
      'Soạn bài giảng đại học theo chương — Chương 1 (Nguyên lý Thiết kế Kiến trúc): Tổ hợp Hình khối và Không gian Kiến trúc. Bố cục chuẩn giáo trình: (1) Các yếu tố tạo hình cơ bản (Điểm, Đường, Mặt, Khối) và chuyển hóa thành không gian kiến trúc, (2) Các quy luật tổ hợp (Trục, Đối xứng, Nhịp điệu, Tỷ lệ vàng, Điểm nhấn), (3) Phân tích ví dụ công trình thực tế, (4) Tổng kết chương & cầu nối sang Chương 2 (Khí hậu & Vỏ bao che công trình).',
  },
  {
    id: 'int-ch-2',
    chapterBadge: 'Chương 2 · Thiết kế Nội thất',
    title: 'Nhân trắc học, Công năng & Ánh sáng Nội thất',
    subtitle: 'Kích thước cơ thể → Phân vùng mặt bằng → 3 lớp ánh sáng → Tổng kết chương',
    prompt:
      'Soạn bài giảng đại học theo chương — Chương 2 (Nguyên lý Thiết kế Nội thất): Nhân trắc học, Tổ chức Công năng và Chiếu sáng Nội thất. Trình bày tuần tự: (1) Thông số nhân trắc học cốt lõi quyết định kích thước đồ nội thất và lối đi, (2) Quy hoạch công năng và tam giác vận động trong không gian ở, (3) Thiết kế 3 lớp ánh sáng và phối màu 60–30–10 tạo chiều sâu không gian, (4) Tổng kết chương & cầu nối sang Chương 3 (Vật liệu & Bề mặt hoàn thiện).',
  },
  {
    id: 'gfx-ch-3',
    chapterBadge: 'Chương 3 · Thiết kế Đồ họa',
    title: 'Hệ Lưới (Grid), Phân cấp Thị giác & Typography',
    subtitle: 'Cấu trúc Grid → Dẫn mắt F/Z → Ghép cặp Font → Lỗi sai & Cầu nối Chương 4',
    prompt:
      'Soạn bài giảng đại học theo chương — Chương 3 (Thiết kế Đồ họa Cơ sở): Hệ lưới Bố cục, Phân cấp Thị giác và Typography. Bố cục chuẩn: (1) Vai trò của hệ lưới (Manuscript, Column, Modular Grid) trong ấn phẩm và giao diện số, (2) Nguyên lý phân cấp thị giác (kích thước, tương phản, khoảng trắng) điều khiển hành vi đọc, (3) Quy tắc chọn & ghép cặp chữ (Serif, Sans-serif, Display) chuẩn dễ đọc, (4) So sánh mẫu lỗi vs chuẩn & cầu nối sang Chương 4 (Màu sắc & Nhận diện thương hiệu).',
  },
];

interface EconPresetGroup {
  groupId: 'accounting' | 'business' | 'finance' | 'logistics';
  badge: string;
  labelVi: string;
  accentHex: string;
  presets: ReadonlyArray<{
    id: string;
    title: string;
    subtitle: string;
    prompt: string;
  }>;
}

const ECON_PROMPT_GROUPS: readonly EconPresetGroup[] = [
  {
    groupId: 'accounting',
    badge: 'KT',
    labelVi: 'Kế toán (3 mẫu)',
    accentHex: '#0D9488',
    presets: [
      {
        id: 'econ-kt-balance-taccount',
        title: 'Bảng cân đối kế toán & Định khoản Nợ – Có',
        subtitle: 'Tài sản = Nợ + VCSH · Tài khoản chữ T · Bút toán kép',
        prompt:
          'Bài giảng Nguyên lý Kế toán: Phương trình kế toán cơ bản (Tài sản = Nợ phải trả + Vốn chủ sở hữu) và nguyên tắc ghi sổ kép Nợ – Có trên tài khoản chữ T. Mô phỏng trực quan cách 4 nghiệp vụ kinh tế phát sinh (góp vốn, vay ngân hàng, mua hàng hóa, thu tiền bán hàng) tác động lên hai vế cán cân kế toán luôn cân bằng và cách định khoản chuẩn xác.',
      },
      {
        id: 'econ-kt-cashflow-bep',
        title: 'Lưu chuyển tiền tệ & Phân tích Điểm hòa vốn',
        subtitle: '3 dòng tiền KD/ĐT/TC · Chi phí cố định & biến đổi · BEP',
        prompt:
          'Bài giảng Kế toán Quản trị & Tài chính: Phân biệt Lợi nhuận kế toán với Dòng tiền thực trên Báo cáo Lưu chuyển tiền tệ (3 hoạt động: Kinh doanh, Đầu tư, Tài chính) kết hợp mô phỏng đồ thị Điểm hòa vốn (Break-Even Point). Minh họa trực quan đường Doanh thu, Chi phí cố định, Chi phí biến đổi và vùng Lãi/Lỗ khi thay đổi sản lượng bán.',
      },
      {
        id: 'econ-kt-costing-depreciation',
        title: 'Hạch toán Giá thành & Khấu hao Tài sản cố định',
        subtitle: 'NVL, Nhân công, SXC · Khấu hao đường thẳng vs giảm dần',
        prompt:
          'Bài giảng Kế toán Tài chính doanh nghiệp: Quy trình tập hợp chi phí sản xuất (NVL trực tiếp, Nhân công trực tiếp, Sản xuất chung) để tính giá thành sản phẩm và đối chiếu trực quan phương pháp Khấu hao đường thẳng với Khấu hao theo số dư giảm dần có điều chỉnh qua biểu đồ giá trị còn lại theo từng năm.',
      },
    ],
  },
  {
    groupId: 'business',
    badge: 'QTKD',
    labelVi: 'Quản trị Kinh doanh (3 mẫu)',
    accentHex: '#D97706',
    presets: [
      {
        id: 'econ-qtkd-porter-swot',
        title: 'Mô hình 5 áp lực Porter & Ma trận SWOT',
        subtitle: 'Phân tích cạnh tranh ngành · Nội lực & Môi trường · SO–WT',
        prompt:
          'Bài giảng Quản trị Chiến lược (QTKD): Phân tích cấu trúc cạnh tranh ngành bằng Mô hình 5 áp lực cạnh tranh của Michael Porter (Đối thủ hiện tại, Đối thủ tiềm ẩn, Sản phẩm thay thế, Quyền lực nhà cung cấp, Quyền lực khách hàng) và tổng hợp thành Ma trận chiến lược SWOT (SO, WO, ST, WT) gắn với một tình huống doanh nghiệp bán lẻ cụ thể.',
      },
      {
        id: 'econ-qtkd-stp-4p-funnel',
        title: 'Chiến lược Marketing STP, 4P & Phễu chuyển đổi',
        subtitle: 'Phân khúc – Mục tiêu – Định vị · 4P · Tỷ lệ chuyển đổi',
        prompt:
          'Bài giảng Quản trị Marketing (QTKD): Quy trình xây dựng chiến lược STP (Phân khúc – Chọn thị trường mục tiêu – Định vị thương hiệu), phối thức Marketing Mix 4P (Product, Price, Place, Promotion) và trực quan hóa Phễu chuyển đổi khách hàng (Awareness → Consideration → Conversion → Retention) kèm chỉ số CAC và LTV.',
      },
      {
        id: 'econ-qtkd-lean-bsc',
        title: 'Quản trị Vận hành Lean & Thẻ điểm cân bằng BSC',
        subtitle: 'Loại bỏ 7 lãng phí · Chuỗi giá trị · 4 góc nhìn KPI',
        prompt:
          'Bài giảng Quản trị Vận hành & Hiệu suất (QTKD): Nguyên lý tinh gọn Lean nhận diện và cắt giảm 7 loại lãng phí trong quy trình doanh nghiệp, kết hợp hệ thống Thẻ điểm cân bằng Balanced Scorecard (BSC) liên kết 4 góc nhìn: Tài chính, Khách hàng, Quy trình nội bộ và Học hỏi – Phát triển thành bộ chỉ số KPI cụ thể.',
      },
    ],
  },
  {
    groupId: 'finance',
    badge: 'TC-NH',
    labelVi: 'Tài chính – Ngân hàng (3 mẫu)',
    accentHex: '#2563EB',
    presets: [
      {
        id: 'econ-tc-tvm-npv-irr',
        title: 'Giá trị thời gian của tiền: NPV, IRR & WACC',
        subtitle: 'Dòng tiền chiết khấu · Lãi kép · Tiêu chí chọn đầu tư',
        prompt:
          'Bài giảng Tài chính Doanh nghiệp: Giá trị thời gian của tiền (Time Value of Money), cơ chế lãi kép và phương pháp thẩm định hiệu quả đầu tư bằng Giá trị hiện tại ròng (NPV) và Tỷ suất hoàn vốn nội bộ (IRR). Mô phỏng trực quan trục dòng tiền qua các năm chiết khấu về hiện tại theo WACC, so sánh 2 phương án đầu tư và tiêu chí ra quyết định NPV > 0, IRR > WACC.',
      },
      {
        id: 'econ-tc-monetary-policy',
        title: 'Lãi suất, Lạm phát & Chính sách tiền tệ NHTW',
        subtitle: 'Dự trữ bắt buộc · OMO · Truyền dẫn cung tiền & Tín dụng',
        prompt:
          'Bài giảng Tiền tệ – Ngân hàng: Cơ chế điều hành Chính sách tiền tệ của Ngân hàng Trung ương (NHTW) thông qua 3 công cụ cốt lõi: Tỷ lệ dự trữ bắt buộc, Lãi suất tái cấp vốn và Nghiệp vụ thị trường mở (OMO). Mô phỏng luồng truyền dẫn từ NHTW qua Ngân hàng thương mại đến cung tiền, lãi suất cho vay, đầu tư doanh nghiệp và lạm phát.',
      },
      {
        id: 'econ-tc-risk-return-bond',
        title: 'Rủi ro – Lợi suất danh mục & Định giá Trái phiếu',
        subtitle: 'Đa dạng hóa · Quan hệ ngược Giá–Lãi suất · Đường biên hiệu quả',
        prompt:
          'Bài giảng Thị trường Tài chính & Đầu tư: Phân tích đánh đổi Rủi ro – Lợi suất (Risk–Return), tác dụng giảm rủi ro phi hệ thống khi đa dạng hóa danh mục đầu tư trên đường biên hiệu quả, và mô phỏng mối quan hệ nghịch biến giữa lãi suất thị trường với giá trái phiếu kèm dòng tiền coupon định kỳ.',
      },
    ],
  },
  {
    groupId: 'logistics',
    badge: 'LOG',
    labelVi: 'Logistics & Chuỗi cung ứng (3 mẫu)',
    accentHex: '#7C3AED',
    presets: [
      {
        id: 'econ-log-incoterms-2020',
        title: 'Điều kiện Thương mại Quốc tế Incoterms 2020',
        subtitle: 'EXW, FOB, CIF, DDP · Điểm chuyển giao rủi ro & chi phí',
        prompt:
          'Bài giảng Logistics & Xuất nhập khẩu: Giải mã trực quan các điều kiện thương mại quốc tế Incoterms 2020 phổ biến nhất (EXW, FCA, FOB, CIF, DAP, DDP). Mô phỏng hành trình lô hàng xuất khẩu từ kho người bán → cảng bốc → vận tải biển → cảng dỡ → kho người mua, chỉ rõ điểm chuyển giao rủi ro, phân chia chi phí cước tàu, bảo hiểm và thủ tục hải quan.',
      },
      {
        id: 'econ-log-bullwhip-eoq',
        title: 'Hiệu ứng Roi da (Bullwhip) & Mô hình Tồn kho EOQ',
        subtitle: 'Khuếch đại đơn hàng · Điểm đặt hàng ROP · Tồn kho an toàn',
        prompt:
          'Bài giảng Quản lý Chuỗi cung ứng (SCM): Cơ chế hình thành Hiệu ứng Roi da (Bullwhip Effect) khiến biến động nhỏ từ nhu cầu khách hàng khuếch đại thành sóng lớn qua Nhà bán lẻ → Nhà phân phối → Nhà máy → Nhà cung cấp, kết hợp đồ thị mô hình đặt hàng kinh tế EOQ cân bằng chi phí đặt hàng và chi phí lưu kho cùng điểm đặt hàng lại (ROP).',
      },
      {
        id: 'econ-log-warehouse-multimodal',
        title: 'Kho bãi Cross-docking & Vận tải đa phương thức',
        subtitle: 'Luồng hàng SCM · Kho truyền thống vs Cross-docking · Tối ưu chi phí',
        prompt:
          'Bài giảng Quản trị Logistics: Thiết kế mạng lưới kho bãi và vận tải đa phương thức (đường bộ – đường biển – đường sắt – đường hàng không) trong chuỗi cung ứng hiện đại. So sánh trực quan quy trình kho lưu trữ truyền thống với mô hình trung chuyển nhanh Cross-docking giúp rút ngắn thời gian giao hàng (Lead Time) và giảm chi phí tồn kho.',
      },
    ],
  },
];

const ECON_CHAPTER_PRESETS: ReadonlyArray<{
  id: string;
  chapterBadge: string;
  title: string;
  subtitle: string;
  prompt: string;
}> = [
  {
    id: 'econ-ch-accounting-1',
    chapterBadge: 'Chương 1 · Nguyên lý Kế toán',
    title: 'Phương trình Kế toán & Hệ thống Tài khoản Chữ T',
    subtitle: 'Bản chất kế toán → Tài sản = Nợ + VCSH → Định khoản mẫu → Cầu nối Chương 2',
    prompt:
      'Soạn bài giảng đại học theo chương — Chương 1 (Nguyên lý Kế toán): Phương trình Kế toán và Hệ thống Tài khoản Chữ T. Bố cục chuẩn giáo trình: (1) Mục tiêu & vai trò thông tin kế toán trong doanh nghiệp, (2) Phương trình Tài sản = Nợ phải trả + Vốn chủ sở hữu, (3) Quy tắc ghi Nợ – Có và thực hành định khoản 4 nghiệp vụ mẫu trên tài khoản chữ T, (4) Bài tập kiểm tra nhanh & cầu nối sang Chương 2 (Chứng từ & Sổ kế toán).',
  },
  {
    id: 'econ-ch-qtkd-2',
    chapterBadge: 'Chương 2 · Quản trị Kinh doanh',
    title: 'Phân tích Môi trường Kinh doanh (PESTEL & 5 Forces)',
    subtitle: 'Môi trường vĩ mô → 5 áp lực ngành → Ma trận SWOT → Tổng kết chương',
    prompt:
      'Soạn bài giảng đại học theo chương — Chương 2 (Quản trị Chiến lược & Kinh doanh): Phân tích Môi trường Kinh doanh bằng PESTEL và 5 Áp lực cạnh tranh của Porter. Trình bày mạch lạc: (1) 6 nhân tố vĩ mô PESTEL tác động đến doanh nghiệp, (2) Phân tích 5 áp lực ngành Porter xác định mức hấp dẫn thị trường, (3) Tổng hợp cơ hội – thách thức vào Ma trận SWOT qua tình huống thực tế, (4) Tổng kết chương & cầu nối sang Chương 3 (Hoạch định chiến lược).',
  },
  {
    id: 'econ-ch-finance-3',
    chapterBadge: 'Chương 3 · Tài chính – Ngân hàng',
    title: 'Giá trị Thời gian của Tiền (TVM, NPV & IRR)',
    subtitle: 'Lãi đơn vs Lãi kép → Chiết khấu dòng tiền → Tính NPV/IRR → Cầu nối Chương 4',
    prompt:
      'Soạn bài giảng đại học theo chương — Chương 3 (Tài chính Doanh nghiệp & Ngân hàng): Giá trị Thời gian của Tiền (TVM), NPV và IRR. Trình bày tuần tự: (1) Vì sao 1 đồng hôm nay có giá trị hơn 1 đồng ngày mai và so sánh lãi đơn – lãi kép, (2) Công thức giá trị tương lai (FV) và giá trị hiện tại (PV) trên trục dòng tiền, (3) Thực hành từng bước tính NPV & IRR để chọn phương án đầu tư tối ưu, (4) Tổng kết chương & cầu nối sang Chương 4 (Định giá Trái phiếu & Cổ phiếu).',
  },
  {
    id: 'econ-ch-logistics-4',
    chapterBadge: 'Chương 4 · Logistics & SCM',
    title: 'Quản trị Tồn kho (EOQ, ABC) & Incoterms 2020',
    subtitle: 'Phân loại ABC → Công thức EOQ/ROP → So sánh FOB/CIF/DDP → Tổng kết',
    prompt:
      'Soạn bài giảng đại học theo chương — Chương 4 (Logistics & Quản lý Chuỗi cung ứng): Quản trị Tồn kho (ABC, EOQ) và Điều kiện Thương mại Quốc tế Incoterms 2020. Bố cục chuẩn: (1) Phân loại tồn kho theo nguyên lý Pareto 80/20 (nhóm A–B–C), (2) Mô hình lượng đặt hàng kinh tế EOQ và điểm đặt hàng lại ROP, (3) Đối chiếu trách nhiệm chi phí & rủi ro giữa EXW, FOB, CIF và DDP trong xuất nhập khẩu, (4) Tổng kết chương & cầu nối sang Chương 5 (Tối ưu Vận tải & Kho bãi).',
  },
];

const ECON_CLO_PRESETS: ReadonlyArray<{
  id: string;
  courseCode: string;
  programTag: string;
  title: string;
  cloSummary: string;
  prompt: string;
}> = [
  {
    id: 'dau-clo-fac302',
    courseCode: 'FAC302',
    programTag: 'Kế toán · 7340301',
    title: 'Kế toán tài chính doanh nghiệp 1 (Chi phí & Giá thành)',
    cloSummary: 'CLO1–4 · TK 621/622/627 → 154 → 155 · Công thức giá thành Z · Chỉ tiêu BCTC',
    prompt:
      'Tạo bài giảng đại học chuẩn đầu ra học phần (CLO) cho sinh viên ngành Kế toán tổng hợp (CTĐT 7340301 · Khóa K26 · ĐH Kiến trúc Đà Nẵng): Môn học FAC302 — Kế toán tài chính doanh nghiệp 1 (3 TC · HK3). Bám sát chuẩn CLO1–CLO4: (1) Phân biệt khái niệm chi phí sản xuất và giá thành sản phẩm, quy trình tính giá thành; (2) Hạch toán nghiệp vụ tập hợp 3 khoản mục chi phí theo chế độ kế toán hiện hành (TK 621 NVL trực tiếp, TK 622 Nhân công trực tiếp, TK 627 Chi phí sản xuất chung) kết chuyển sang TK 154 Chi phí SXKD dở dang và nhập kho thành phẩm TK 155 bằng ví dụ số liệu thực tế; (3) Tính chính xác tổng giá thành Z = Dđk + C − Dck và giá thành đơn vị; (4) Đọc ý nghĩa chỉ tiêu Hàng tồn kho (Bảng CĐKT) và Giá vốn hàng bán (Báo cáo KQKD) trên Báo cáo tài chính.',
  },
  {
    id: 'dau-clo-cof306',
    courseCode: 'COF306',
    programTag: 'Tài chính - NH · 7340201',
    title: 'Tài chính doanh nghiệp (Nguồn vốn, WACC & Quyết định tài chính)',
    cloSummary: 'CLO2–4 · 3 Quyết định tài chính · Chi phí vốn WACC · Đòn bẩy & Phân tích BCTC',
    prompt:
      'Tạo bài giảng đại học chuẩn đầu ra học phần (CLO) cho sinh viên ngành Tài chính - Ngân hàng (CTĐT 7340201 · Khóa K26 · ĐH Kiến trúc Đà Nẵng): Môn học COF306 — Tài chính doanh nghiệp (4 TC · HK5). Bám sát chuẩn CLO2–CLO4: (1) Bản chất doanh nghiệp và 3 quyết định tài chính cốt lõi (Đầu tư – Tài trợ – Phân phối lợi nhuận) gắn với mục tiêu tối đa hóa giá trị cổ đông; (2) Cơ cấu nguồn vốn (Nợ vay vs Vốn chủ sở hữu), lá chắn thuế từ lãi vay và cách tính chi phí sử dụng vốn bình quân gia quyền WACC bằng số liệu minh họa cụ thể; (3) Phân tích Báo cáo tài chính qua hệ thống chỉ số thanh khoản, đòn bẩy nợ, ROA/ROE (mô hình DuPont); (4) So sánh và lựa chọn phương án tài trợ tối ưu, tránh bẫy lạm dụng đòn bẩy tài chính.',
  },
  {
    id: 'dau-clo-log304',
    courseCode: 'LOG304',
    programTag: 'Logistics & SCM · 7510605',
    title: 'Logistics (6 Hoạt động cốt lõi, EOQ, Vận tải & Vị trí kho)',
    cloSummary: 'CLO1–4 · Logistics vs SCM · 1PL–5PL · Dự trữ EOQ · 5 Phương thức vận tải & Kho bãi',
    prompt:
      'Tạo bài giảng đại học chuẩn đầu ra học phần (CLO) cho sinh viên ngành Logistics và Quản lý chuỗi cung ứng (CTĐT 7510605 · Khóa K26 · ĐH Kiến trúc Đà Nẵng): Môn học LOG304 — Logistics (3 TC · HK2). Bám sát chuẩn CLO1–CLO4: (1) Khái niệm, vai trò, phân loại 1PL–5PL và phân biệt Logistics với Quản lý chuỗi cung ứng (SCM); (2) 6 hoạt động logistics cốt lõi (dịch vụ khách hàng, quản trị dự trữ, kho bãi, vận tải, bao bì, hệ thống thông tin) và đánh đổi chi phí (Cost Trade-off); (3) Vận dụng mô hình lượng đặt hàng kinh tế EOQ giải bài toán dự trữ, so sánh 5 phương thức vận tải (Đường bộ, Đường biển, Đường sắt, Hàng không, Đường ống) theo chi phí–tốc độ–độ tin cậy và phương pháp trọng tâm chọn vị trí kho; (4) Phân tích thực trạng chi phí logistics và đề xuất giải pháp cải tiến cho doanh nghiệp.',
  },
  {
    id: 'dau-clo-mkm303',
    courseCode: 'MKM303',
    programTag: 'Quản trị Kinh doanh · 7340101',
    title: 'Quản trị Marketing (Hành vi KH, Chiến lược STP–4P & Kế hoạch)',
    cloSummary: 'CLO2–4 · Môi trường PESTEL & Hành vi KH · Chiến lược STP–4P/7P · Đề xuất Kế hoạch & KPI',
    prompt:
      'Tạo bài giảng đại học chuẩn đầu ra học phần (CLO) cho sinh viên ngành Quản trị kinh doanh tổng hợp (CTĐT 7340101 · Khóa K26 · ĐH Kiến trúc Đà Nẵng): Môn học MKM303 — Quản trị marketing (2 TC · HK5). Bám sát chuẩn CLO2–CLO4: (1) Phân tích môi trường Marketing (vĩ mô PESTEL, vi mô 5 áp lực cạnh tranh & ma trận SWOT) và mô hình 5 bước hành trình ra quyết định mua hàng của khách hàng (Nhận biết nhu cầu → Tìm kiếm thông tin → Đánh giá phương án → Quyết định mua → Hành vi sau mua); (2) Phân tích và đánh giá chiến lược Marketing cốt lõi STP (Phân khúc Segmentation – Thị trường mục tiêu Targeting – Bản đồ định vị Positioning 2 trục) cùng bộ công cụ Marketing Mix 4P/7P; (3) Đề xuất kế hoạch Marketing thực chiến cho doanh nghiệp dựa trên đánh giá chiến lược hiện tại: phễu chuyển đổi khách hàng, phân bổ ngân sách theo kênh, đo lường KPI (CAC, LTV, ROAS) và ví dụ tình huống doanh nghiệp cụ thể.',
  },
];

interface ItPresetGroup {
  groupId: 'network' | 'programming' | 'ai';
  badge: string;
  labelVi: string;
  accentHex: string;
  presets: ReadonlyArray<{
    id: string;
    title: string;
    subtitle: string;
    prompt: string;
  }>;
}

const IT_PROMPT_GROUPS: readonly ItPresetGroup[] = [
  {
    groupId: 'network',
    badge: 'NET',
    labelVi: 'Mạng máy tính & An ninh (3 mẫu)',
    accentHex: '#0284C7',
    presets: [
      {
        id: 'it-osi-tcp',
        title: 'Mô hình OSI 7 tầng & TCP 3-Way Handshake',
        subtitle: 'Đóng gói gói tin · SYN / SYN-ACK / ACK · Luồng dữ liệu',
        prompt:
          'Bài giảng Mạng máy tính: Mô hình OSI 7 tầng và cơ chế bắt tay 3 bước TCP (3-Way Handshake). Mô phỏng trực quan hành trình một yêu cầu HTTP đi xuống từng tầng đóng gói Header ở máy gửi, truyền qua mạng và mở gói ở máy nhận, kết hợp minh họa từng bước trao đổi gói tin SYN, SYN-ACK, ACK và ý nghĩa đảm bảo truyền tin cậy.',
      },
      {
        id: 'it-dns-https',
        title: 'DNS, HTTPS & Mã hóa kết nối TLS 1.3',
        subtitle: 'Phân giải tên miền · Khóa công khai · Chống nghe lén',
        prompt:
          'Bài giảng An toàn Mạng máy tính: Điều gì xảy ra khi gõ một URL vào trình duyệt — từ phân giải tên miền DNS đệ quy (Resolver, Root, TLD, Authoritative) đến bắt tay bảo mật TLS 1.3 trong HTTPS. So sánh trực quan gói tin HTTP dễ bị nghe lén với kênh mã hóa khóa phiên đối xứng của HTTPS.',
      },
      {
        id: 'it-subnet-firewall',
        title: 'Chia mạng con Subnetting (CIDR) & Tường lửa',
        subtitle: 'Mặt nạ /24 → /26 · Bảng định tuyến · Lọc gói tin',
        prompt:
          'Bài giảng Mạng máy tính thực hành: Chia mạng con IPv4 theo CIDR (/24 sang /26) và nguyên lý lọc gói tin của Tường lửa (Firewall). Hướng dẫn từng bước tính Network ID, Broadcast, dải Host khả dụng bằng biểu diễn nhị phân trực quan, kèm mô phỏng gói tin đi qua Router và tập luật Allow/Deny của Firewall.',
      },
    ],
  },
  {
    groupId: 'programming',
    badge: 'CODE',
    labelVi: 'Lập trình, Thuật toán & CSDL (3 mẫu)',
    accentHex: '#7C3AED',
    presets: [
      {
        id: 'it-sorting-bigo',
        title: 'Thuật toán Sắp xếp & Độ phức tạp Big-O',
        subtitle: 'QuickSort vs MergeSort · Mô phỏng từng bước · O(n log n)',
        prompt:
          'Bài giảng Cấu trúc Dữ liệu & Giải thuật: So sánh trực quan QuickSort và MergeSort cùng độ phức tạp thuật toán Big-O. Mô phỏng động từng bước chọn chốt (pivot), phân hoạch mảng và trộn dãy đã sắp xếp, kèm biểu đồ tốc độ tăng trưởng O(n) vs O(n log n) vs O(n²) để hiểu vì sao chọn đúng thuật toán quyết định hiệu năng hệ thống.',
      },
      {
        id: 'it-recursion-stack',
        title: 'Đệ quy, Call Stack & Con trỏ Bộ nhớ',
        subtitle: 'Stack Frame · Stack vs Heap · Lỗi Stack Overflow',
        prompt:
          'Bài giảng Lập trình cốt lõi: Cơ chế hoạt động của Đệ quy trên Call Stack và phân biệt vùng nhớ Stack với Heap. Mô phỏng trực quan từng khung gọi hàm (Stack Frame) được đẩy vào (push) và giải phóng (pop) khi tính giai thừa/Fibonacci, cách con trỏ tham chiếu địa chỉ bộ nhớ và nguyên nhân gây lỗi Stack Overflow.',
      },
      {
        id: 'it-sql-deadlock-btree',
        title: 'Deadlock SQL, ACID & Chỉ mục B-Tree',
        subtitle: 'Khóa tài nguyên chéo · Transaction · Tăng tốc truy vấn',
        prompt:
          'Bài giảng Hệ Quản Trị Cơ Sở Dữ Liệu: Cơ chế xảy ra Deadlock giữa hai giao dịch (Transaction T1 & T2) tranh chấp khóa bản ghi, cách DBMS phát hiện chu trình chờ (Wait-For Graph) và rollback an toàn theo chuẩn ACID, kết hợp minh họa cây chỉ mục B-Tree giúp truy vấn rút ngắn từ quét toàn bảng O(n) xuống O(log n).',
      },
    ],
  },
  {
    groupId: 'ai',
    badge: 'AI',
    labelVi: 'Trí tuệ Nhân tạo & Machine Learning (3 mẫu)',
    accentHex: '#059669',
    presets: [
      {
        id: 'it-nn-backprop',
        title: 'Mạng Nơ-ron & Lan truyền ngược (Backpropagation)',
        subtitle: 'Forward Pass · Hàm Loss · Gradient Descent cập nhật trọng số',
        prompt:
          'Bài giảng Trí tuệ Nhân tạo: Nguyên lý hoạt động của Mạng Nơ-ron nhân tạo (Neural Network) và thuật toán Lan truyền ngược (Backpropagation). Mô phỏng trực quan một nơ-ron tính tổng trọng số + hàm kích hoạt, tín hiệu đi xuôi tạo dự đoán, tính sai số Loss và truyền ngược đạo hàm theo Gradient Descent để tinh chỉnh trọng số qua từng epoch.',
      },
      {
        id: 'it-transformer-attention',
        title: 'Kiến trúc Transformer & Cơ chế Self-Attention',
        subtitle: 'Token → Embedding · Ma trận Q-K-V · Ngữ cảnh LLM',
        prompt:
          'Bài giảng Deep Learning & LLM: Giải mã kiến trúc Transformer và cơ chế Self-Attention. Trình bày trực quan luồng biến đổi câu chữ thành Token và Vector Embedding, cách mỗi từ tính độ liên quan với mọi từ khác qua bộ ba Query – Key – Value (Q, K, V) để nắm bắt ngữ cảnh xa, và lý do Transformer vượt trội RNN trong xử lý song song.',
      },
      {
        id: 'it-rag-agent',
        title: 'Hệ thống RAG, Vector Database & AI Agent',
        subtitle: 'Chunking · Tìm kiếm ngữ nghĩa · Chống ảo giác LLM',
        prompt:
          'Bài giảng Ứng dụng AI Thực chiến: Kiến trúc RAG (Retrieval-Augmented Generation) kết hợp Vector Database và AI Agent. Mô phỏng rõ 2 pha: pha nạp tài liệu (Chunking → Embedding → lưu Vector DB) và pha hỏi đáp thời gian thực (Truy vấn ngữ nghĩa Top-K → ghép ngữ cảnh vào Prompt → LLM sinh câu trả lời có trích nguồn, giảm ảo giác).',
      },
    ],
  },
];

const DAU_IT_CLO_K26_PRESETS: ReadonlyArray<{
  id: string;
  courseBadge: string;
  bloomBadge: string;
  title: string;
  subtitle: string;
  prompt: string;
}> = [
  {
    id: 'clo-dta201-ai-prompt',
    courseBadge: 'DTA201 · CLO1, 3, 4',
    bloomBadge: 'Bloom 2·3·5',
    title: 'Công nghệ số, Kỹ thuật Prompt AI & Đánh giá Độ tin cậy',
    subtitle: 'Chuyển đổi số · Khung viết Prompt · Kiểm chứng ảo giác & An toàn TT',
    prompt:
      'Bài giảng chuẩn đầu ra DAU K26 — Học phần DTA201 (Nhập môn công nghệ số và ứng dụng trí tuệ nhân tạo · CTĐT 7480201), bám sát 3 chuẩn đầu ra: [CLO1 · Bloom 2 Hiểu] Trình bày khái niệm cốt lõi về công nghệ số, chuyển đổi số, dữ liệu và AI tạo sinh; [CLO3 · Bloom 3 Vận dụng] Khai thác AI tạo sinh để tìm kiếm, tóm tắt, giải quyết vấn đề và áp dụng cấu trúc viết câu lệnh (Prompt Engineering: Vai trò – Ngữ cảnh – Nhiệm vụ – Ràng buộc – Định dạng) kèm ví dụ đối chiếu prompt mờ nhạt vs prompt chuẩn; [CLO4 · Bloom 5 Đánh giá] Đánh giá độ tin cậy kết quả AI (ảo giác Hallucination, trích dẫn giả, thiên lệch), quy trình kiểm chứng 3 bước và nhận diện rủi ro an toàn thông tin, bảo vệ dữ liệu cá nhân & liêm chính học thuật.',
  },
  {
    id: 'clo-bin101-spreadsheet',
    courseBadge: 'BIN101 · CLO2',
    bloomBadge: 'Bloom 4 Phân tích',
    title: 'Xử lý Bảng tính, Hàm tính toán, Lọc – Sắp xếp & Biểu đồ',
    subtitle: 'Địa chỉ $A$1 · IF/SUMIF/VLOOKUP · Filter/Sort · Chọn biểu đồ đúng',
    prompt:
      'Bài giảng chuẩn đầu ra DAU K26 — Học phần BIN101 (Tin học cơ bản), bám sát trực tiếp [CLO2 · Bloom 4 Phân tích]: Thực hiện phép tính cơ bản trên bảng tính, phân biệt địa chỉ tương đối (A2) với địa chỉ tuyệt đối ($A$2) khi sao chép công thức, vận dụng từng bước nhóm hàm cốt lõi (SUM, AVERAGE, IF, SUMIF, COUNTIF, VLOOKUP) trên bảng số liệu doanh thu/điểm sinh viên cụ thể, kỹ thuật lọc (Filter) và sắp xếp (Sort) dữ liệu đa điều kiện, và nguyên tắc chọn đúng loại biểu đồ (Cột so sánh, Đường xu hướng thời gian, Tròn tỷ trọng) tránh bẫy trình bày sai lệch số liệu.',
  },
  {
    id: 'clo-cpn201-osi-subnet',
    courseBadge: 'CPN201 · CLO1, 3',
    bloomBadge: 'Bloom 2·3',
    title: 'Mô hình OSI/TCP-IP & Chia mạng con IPv4 Subnetting',
    subtitle: 'Đóng gói 7 tầng OSI ↔ 4 tầng TCP/IP · CIDR /24→/26 · Quy hoạch IP',
    prompt:
      'Bài giảng chuẩn đầu ra DAU K26 — Học phần CPN201 (Mạng máy tính · CTĐT 7480201), bám sát 2 chuẩn đầu ra: [CLO1 · Bloom 2 Hiểu] Đối chiếu mô hình tham chiếu 7 tầng OSI với bộ giao thức 4 tầng TCP/IP và minh họa quá trình đóng gói dữ liệu (Encapsulation: Data → Segment → Packet → Frame → Bits) qua các tầng; [CLO3 · Bloom 3 Vận dụng] Thực hành từng bước kỹ thuật chia mạng con IPv4 Subnetting từ mạng gốc 192.168.10.0/24 thành 4 mạng con /26 (Subnet Mask 255.255.255.192, mượn 2 bit tạo 2^2 = 4 subnet, mỗi subnet có 2^6 - 2 = 62 host khả dụng), tính rõ Network ID, dải Host khả dụng, Broadcast cho từng phòng ban và kiểm chứng chống trùng dải địa chỉ khi định tuyến.',
  },
];

const IT_CHAPTER_PRESETS: ReadonlyArray<{
  id: string;
  chapterBadge: string;
  title: string;
  subtitle: string;
  prompt: string;
}> = [
  {
    id: 'it-ch-network-1',
    chapterBadge: 'Chương 1 · Mạng MT',
    title: 'Tổng quan Kiến trúc Mạng & Bộ giao thức TCP/IP',
    subtitle: 'Mục tiêu chương → 4 tầng TCP/IP → Đóng gói thực tế → Câu hỏi ôn tập',
    prompt:
      'Soạn bài giảng đại học theo chương — Chương 1 (Mạng Máy Tính): Tổng quan Kiến trúc Mạng & Bộ giao thức TCP/IP. Bố cục chuẩn bài giảng theo chương: (1) Mục tiêu & vị trí Chương 1 trong môn học, (2) Phân loại LAN/WAN và mô hình Client–Server vs P2P, (3) Bóc tách 4 tầng TCP/IP (Application, Transport, Internet, Network Access) qua luồng gửi gói tin thực tế, (4) Bài tập vận dụng ngắn & cầu nối sang Chương 2 (Tầng Ứng dụng).',
  },
  {
    id: 'it-ch-dsa-2',
    chapterBadge: 'Chương 2 · CTDL & GT',
    title: 'Ngăn xếp (Stack), Hàng đợi (Queue) & Ứng dụng',
    subtitle: 'Định nghĩa ADT → Mô phỏng Push/Pop/Enqueue → Bài tập → Cầu nối Chương 3',
    prompt:
      'Soạn bài giảng đại học theo chương — Chương 2 (Cấu trúc Dữ liệu & Giải thuật): Ngăn xếp (Stack) và Hàng đợi (Queue). Trình bày tuần tự chuẩn giáo trình: (1) Khái niệm kiểu dữ liệu trừu tượng ADT và nguyên tắc LIFO vs FIFO, (2) Mô phỏng từng bước các thao tác push/pop trên Stack và enqueue/dequeue trên Queue vòng, (3) Ứng dụng thực tế (Undo/Redo, duyệt biểu thức, hàng đợi tác vụ CPU), (4) Bài tập thực hành & cầu nối sang Chương 3 (Cây & Đồ thị).',
  },
  {
    id: 'it-ch-ai-3',
    chapterBadge: 'Chương 3 · Nhập môn AI',
    title: 'Tìm kiếm trong Không gian Trạng thái: BFS, DFS & A*',
    subtitle: 'Bài toán trạng thái → So sánh mù vs Heuristic → Chạy tay A* → Tổng kết chương',
    prompt:
      'Soạn bài giảng đại học theo chương — Chương 3 (Nhập môn Trí tuệ Nhân tạo): Các chiến lược tìm kiếm trong không gian trạng thái (BFS, DFS và thuật toán A*). Trình bày bám sát mạch chương học: (1) Mô hình hóa bài toán trạng thái (Initial State, Actions, Goal Test), (2) Đối chiếu tìm kiếm mù BFS vs DFS về tính đầy đủ và bộ nhớ, (3) Mô phỏng từng bước thuật toán tìm kiếm Heuristic A* với công thức f(n) = g(n) + h(n) trên lưới/đồ thị cụ thể, (4) Tổng kết chương & cầu nối sang Chương 4 (Học máy).',
  },
];

interface LanguagePresetGroup {
  langId: 'en' | 'zh' | 'ja';
  badge: string;
  labelVi: string;
  accentHex: string;
  presets: ReadonlyArray<{
    id: string;
    title: string;
    subtitle: string;
    prompt: string;
  }>;
}

const LANGUAGE_PROMPT_GROUPS: readonly LanguagePresetGroup[] = [
  {
    langId: 'en',
    badge: 'EN',
    labelVi: 'Tiếng Anh (3 mẫu)',
    accentHex: '#2563EB',
    presets: [
      {
        id: 'en-restaurant',
        title: 'Gọi món & thanh toán tại nhà hàng',
        subtitle: 'Từ vựng + IPA · Ghép câu lịch sự · Ngữ điệu',
        prompt:
          'Bài giảng Tiếng Anh giao tiếp thực hành: Gọi món và thanh toán tự nhiên tại nhà hàng. Giới thiệu từ vựng thực đơn trọng tâm kèm phiên âm IPA, ghép câu lịch sự với Could I have / I\'d like, đường cong ngữ điệu lên giọng nhẹ ở cuối câu, đối chiếu lỗi dịch thô với câu bản xứ và hội thoại mẫu.',
      },
      {
        id: 'en-airport',
        title: 'Giao tiếp sân bay & thủ tục nhập cảnh',
        subtitle: 'Check-in · Cổng bay · Trả lời hải quan',
        prompt:
          'Bài giảng Tiếng Anh giao tiếp thực hành tại sân bay và quầy nhập cảnh: từ vựng boarding pass, luggage, gate, customs kèm phiên âm IPA; mẫu câu hỏi cổng bay và trả lời hải quan ngắn gọn tự nhiên; đối chiếu câu dễ hiểu nhầm với câu chuẩn bản xứ và hội thoại mẫu tại quầy check-in.',
      },
      {
        id: 'en-interview',
        title: 'Phỏng vấn xin việc bằng Tiếng Anh',
        subtitle: 'Giới thiệu bản thân · Công thức STAR · Điểm mạnh',
        prompt:
          'Bài giảng Tiếng Anh phỏng vấn xin việc thực chiến: từ vựng năng lực chuyên môn kèm IPA, cấu trúc trả lời Tell me about yourself và kể thành tích theo mô hình STAR, đối chiếu cách trả lời chung chung với cách trả lời ấn tượng, trọng âm nhấn ý chính và hội thoại mẫu với nhà tuyển dụng.',
      },
    ],
  },
  {
    langId: 'zh',
    badge: '中文',
    labelVi: 'Tiếng Trung Quốc (3 mẫu)',
    accentHex: '#DC2626',
    presets: [
      {
        id: 'zh-tones-hanzi',
        title: '4 Thanh điệu & nét viết chữ Hán (HSK 1)',
        subtitle: 'Đường cao độ 4 thanh · Ô Điền tự · Câu chào',
        prompt:
          'Bài giảng Tiếng Trung nhập môn (HSK 1): trực quan hóa đường cao độ 4 thanh điệu (ngang, lên, uốn, xuống) bằng ví dụ phân biệt nghĩa thực tế, hướng dẫn nhận diện và thứ tự nét chữ Hán cơ bản (你, 好, 谢, 学) trong ô Điền tự kèm Pinyin, lỗi đọc sai thanh điệu hay gặp và hội thoại chào hỏi ngắn.',
      },
      {
        id: 'zh-shopping',
        title: 'Mua sắm & mặc cả giá bằng Tiếng Trung',
        subtitle: 'Hỏi giá 多少钱 · Lượng từ · Thương lượng',
        prompt:
          'Bài giảng Tiếng Trung giao tiếp thực hành: Mua sắm và hỏi giá tại cửa hàng. Giới thiệu từ vựng giá cả, tiền tệ và lượng từ thông dụng kèm chữ Hán & Pinyin; cấu trúc hỏi giá và trả giá lịch sự (这个多少钱？ / 可以便宜一点吗？); đối chiếu cách nói cứng nhắc với tự nhiên và hội thoại mẫu.',
      },
      {
        id: 'zh-drink-order',
        title: 'Gọi món & đặt trà sữa bằng Tiếng Trung',
        subtitle: 'Chọn vị · Độ ngọt 半糖 · Lượng đá 少冰',
        prompt:
          'Bài giảng Tiếng Trung giao tiếp thực tế: Gọi món ăn và đặt trà sữa tại quán. Trình bày từ vựng đồ uống, độ ngọt và lượng đá (我要一杯… / 少冰 / 半糖 / 去冰) kèm chữ Hán & Pinyin; trật tự ghép câu gọi món chuẩn, phép lịch sự khi gọi phục vụ và 2 đoạn hội thoại mẫu tại quầy.',
      },
    ],
  },
  {
    langId: 'ja',
    badge: '日本語',
    labelVi: 'Tiếng Nhật (3 mẫu)',
    accentHex: '#0D9488',
    presets: [
      {
        id: 'ja-intro',
        title: 'Chào hỏi & giới thiệu bản thân (N5)',
        subtitle: 'Jikoshoukai · Thể lịch sự Desu/Masu · Kính ngữ',
        prompt:
          'Bài giảng Tiếng Nhật giao tiếp nhập môn (N5): Chào hỏi và giới thiệu bản thân (Jikoshoukai). Trình bày mẫu câu chuẩn はじめまして / …と申します / よろしくお願いします kèm cách đọc Romaji, phân biệt thể lịch sự Desu/Masu và thể thân mật, lỗi lịch sự hay gặp và hội thoại ra mắt thực tế.',
      },
      {
        id: 'ja-station',
        title: 'Hỏi đường & đi tàu điện tại Nhật Bản',
        subtitle: 'Nhà ga 駅 · Chuyển tuyến · Chỉ dẫn lối ra',
        prompt:
          'Bài giảng Tiếng Nhật thực hành (N5–N4): Hỏi đường và đi tàu điện ở Nhật Bản. Giới thiệu từ vựng nhà ga, chuyển tuyến, lối ra (駅 / 乗り換え / 出口) kèm cách đọc; cấu trúc hỏi đường lịch sự (すみません、…はどこですか), cách nghe hiểu chỉ dẫn rẽ trái/phải và hội thoại mẫu tại ga tàu.',
      },
      {
        id: 'ja-restaurant',
        title: 'Giao tiếp tại nhà hàng & konbini Nhật',
        subtitle: 'Nghe câu chào · Gọi món ください · Tính tiền',
        prompt:
          'Bài giảng Tiếng Nhật giao tiếp thực tế tại nhà hàng và cửa hàng tiện lợi (Konbini): giải mã câu chào nhanh của nhân viên (いらっしゃいませ / お持ち帰りですか), mẫu câu gọi món, đếm số lượng và xin tính tiền (〜を一つください / お会計お願いします), đối chiếu lỗi hay gặp và hội thoại mẫu.',
      },
    ],
  },
];

interface Props {
  projects: LectureVideoProject[];
  providerId: ProviderId;
  modelName: string;
  ttsProvider?: string;
  ttsVoice?: string;
  enableAiInfographic?: boolean;
  liveProgress?: LivePipelineProgress | null;
  creatingProjectId?: string | null;
  onRefreshProjects?: () => void;
  onOpenProject: (projectId: string, initialTab?: 1 | 2 | 3) => void;
  onDeleteProject: (projectId: string) => void;
  onQuickCreateAndGenerate: (params: {
    prompt: string;
    domain: string;
    aspectRatio: AspectRatio;
    themeId: VideoThemeId;
    userPickedTheme?: boolean;
    facultyId?: UniversityFacultyId;
    artStyleId?: VisualArtStyleId;
    brandPaletteId?: BrandPaletteId;
    subtitlePreset?: SubtitlePreset;
    subtitleMode: SubtitleLanguageMode;
    voiceId: VoiceId;
    targetDurationSec: number;
    depthPreset: LectureDepthPreset;
    assets: IngestedAsset[];
    auto3dH5: boolean;
    allowAiImages: boolean;
    visualMixMode: VisualMixMode;
    groundingMode?: SourceGroundingMode;
    seriesId?: string;
    seriesSectionId?: string;
    episodeTitle?: string;
  }) => Promise<void>;
}

export function OpenMaicHomeHub({
  projects,
  providerId,
  modelName,
  ttsProvider = 'edge-free',
  ttsVoice = '',
  enableAiInfographic = false,
  liveProgress = null,
  creatingProjectId = null,
  onRefreshProjects,
  onOpenProject,
  onDeleteProject,
  onQuickCreateAndGenerate,
}: Props) {
  const [prompt, setPrompt] = useState('');
  const [domain, setDomain] = useState('auto');
  const [customDomain, setCustomDomain] = useState('');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [themeId, setThemeId] = useState<VideoThemeId>('cream-editorial');
  const [userPickedTheme, setUserPickedTheme] = useState(false);
  const [facultyId, setFacultyId] = useState<UniversityFacultyId | undefined>(undefined);
  const [artStyleId, setArtStyleId] = useState<VisualArtStyleId>('editorial-flat-vector');
  const [brandPaletteId, setBrandPaletteId] = useState<BrandPaletteId>('style-default');
  const [subtitlePreset, setSubtitlePreset] = useState<SubtitlePreset>('light-box');
  const [subtitleMode, setSubtitleMode] = useState<SubtitleLanguageMode>('vi');
  const [voiceId, setVoiceId] = useState<VoiceId>('vi-VN-NamMinhNeural');
  const [auto3dH5, setAuto3dH5] = useState(true);
  const promptTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [savedTemplates, setSavedTemplates] = useState<SavedPromptTemplate[]>([]);
  const [savingTemplateOpen, setSavingTemplateOpen] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState('');
  const [showLanguagePresets, setShowLanguagePresets] = useState(false);
  const [showItPresets, setShowItPresets] = useState(false);
  const [showEconPresets, setShowEconPresets] = useState(false);
  const [showArchDesignPresets, setShowArchDesignPresets] = useState(false);
  const [showEngCivilTourismPresets, setShowEngCivilTourismPresets] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(SAVED_PROMPT_TEMPLATES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedPromptTemplate[];
        if (Array.isArray(parsed)) setSavedTemplates(parsed.slice(0, 20));
      }
    } catch {
      // ignore localStorage errors
    }
  }, []);

  const persistSavedTemplates = (next: SavedPromptTemplate[]) => {
    setSavedTemplates(next);
    try {
      window.localStorage.setItem(SAVED_PROMPT_TEMPLATES_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const applyPromptTemplateText = (rawTemplate: string) => {
    const placeholder = '[Chủ đề của bạn]';
    const filled = activeSection
      ? rawTemplate.replace(placeholder, `${activeSection.episodeCode} (${activeSection.title})`)
      : rawTemplate;
    setPrompt(filled);
    setTimeout(() => {
      const el = promptTextareaRef.current;
      if (!el) return;
      el.focus();
      const idx = filled.indexOf(placeholder);
      if (idx !== -1) {
        el.setSelectionRange(idx, idx + placeholder.length);
      } else {
        el.setSelectionRange(filled.length, filled.length);
      }
    }, 20);
  };

  const handleSaveCurrentPromptTemplate = () => {
    const trimmedPrompt = prompt.trim();
    const label = newTemplateName.trim();
    if (!trimmedPrompt || !label) return;
    const item: SavedPromptTemplate = {
      id: `tpl_${Date.now().toString(36)}`,
      label: label.slice(0, 36),
      prompt: trimmedPrompt,
    };
    persistSavedTemplates([item, ...savedTemplates.filter((t) => t.label !== item.label)].slice(0, 16));
    setNewTemplateName('');
    setSavingTemplateOpen(false);
  };

  const handleDeleteSavedTemplate = (id: string) => {
    persistSavedTemplates(savedTemplates.filter((t) => t.id !== id));
  };

  // Auto-sync Home Hub voice dropdown whenever user switches TTS engine in "Cài đặt AI"
  useEffect(() => {
    if (ttsProvider === 'local-vieneu') {
      const targetId = `vieneu:${ttsVoice.trim() || 'Hải Đăng'}` as VoiceId;
      const matched = VOICE_OPTIONS.find((v) => v.id === targetId);
      setVoiceId(matched ? matched.id : 'vieneu:Hải Đăng');
    } else if (voiceId.startsWith('vieneu:')) {
      setVoiceId('vi-VN-NamMinhNeural');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ttsProvider, ttsVoice]);
  const [allowAiImages, setAllowAiImages] = useState(false);
  const [visualMixMode, setVisualMixMode] = useState<VisualMixMode>('auto-hybrid');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [previewingVoice, setPreviewingVoice] = useState(false);
  const [depthPreset, setDepthPreset] = useState<LectureDepthPreset>('balanced');
  const [targetDurationSec, setTargetDurationSec] = useState(225);
  const [assets, setAssets] = useState<IngestedAsset[]>([]);
  const [ingesting, setIngesting] = useState(false);
  const [creating, setCreating] = useState(false);

  // Ref-backed stable callbacks so typing in the composer NEVER invalidates HomeVideoLibrary's React.memo boundary!
  const onOpenProjectRef = useRef(onOpenProject);
  const onDeleteProjectRef = useRef(onDeleteProject);
  const onRefreshProjectsRef = useRef(onRefreshProjects);
  onOpenProjectRef.current = onOpenProject;
  onDeleteProjectRef.current = onDeleteProject;
  onRefreshProjectsRef.current = onRefreshProjects;

  const stableOpenProject = useCallback((projectId: string, initialTab?: 1 | 2 | 3) => {
    onOpenProjectRef.current(projectId, initialTab);
  }, []);
  const stableDeleteProject = useCallback((projectId: string) => {
    onDeleteProjectRef.current(projectId);
    window.setTimeout(() => {
      void reloadSeriesList();
    }, 350);
  }, []);
  const existingProjectIds = useMemo(() => new Set(projects.map((p) => p.id)), [projects]);
  const stableRefreshProjects = useCallback(() => {
    onRefreshProjectsRef.current?.();
  }, []);

  // Multi-Chapter Textbook Series + Strict Source Grounding state (100% optional — zero interference with free-form prompting!)
  const [seriesList, setSeriesList] = useState<ClientTextbookSeries[]>([]);
  const [activeSeriesId, setActiveSeriesId] = useState<string | null>(null);
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [episodeTitle, setEpisodeTitle] = useState('');
  const [groundingMode, setGroundingMode] = useState<'strict-source' | 'guided-expand'>('strict-source');
  const [seriesModalOpen, setSeriesModalOpen] = useState(false);
  const [uploadingSeries, setUploadingSeries] = useState(false);
  const [seriesToast, setSeriesToast] = useState<string | null>(null);

  const activeSeries = seriesList.find((s) => s.id === activeSeriesId) ?? null;
  const activeSection: TextbookSection | null = activeSeries
    ? activeSeries.chapters.flatMap((c) => c.sections).find((sec) => sec.id === selectedSectionId) ?? null
    : null;
  const hasTextDocsAttached = assets.some((a) => a.extractedText && a.extractedText.trim().length > 0);
  const isSourceGrounded = Boolean(activeSection || hasTextDocsAttached);

  // Load persisted TextbookSeries from DB/JSON on Home Hub mount
  const reloadSeriesList = async (selectId?: string | null) => {
    try {
      const res = await fetch('/api/series');
      if (!res.ok) return;
      const data = (await res.json()) as { series?: ClientTextbookSeries[] };
      const list = Array.isArray(data.series) ? data.series : [];
      setSeriesList(list);
      if (selectId) {
        const found = list.find((s) => s.id === selectId);
        if (found) {
          applySeriesSelection(found);
        }
      }
    } catch {
      // non-fatal
    }
  };

  const applySeriesSelection = (series: ClientTextbookSeries | null) => {
    if (!series) {
      setActiveSeriesId(null);
      setSelectedSectionId(null);
      setEpisodeTitle('');
      return;
    }
    setActiveSeriesId(series.id);
    const allSecs = series.chapters.flatMap((c) => c.sections);
    const nextSec = allSecs.find((s) => s.status === 'todo') ?? allSecs[0] ?? null;
    if (nextSec) {
      setSelectedSectionId(nextSec.id);
      setEpisodeTitle(nextSec.suggestedVideoTitle);
      setTargetDurationSec(nextSec.estimatedDurationSec);
    }
    // Inherit visual & voice consistency from Episode 1 automatically!
    const vd = series.visualDefaults;
    if (vd.aspectRatio) setAspectRatio(vd.aspectRatio);
    if (vd.themeId) {
      setThemeId(vd.themeId);
      setUserPickedTheme(true);
    } else {
      setUserPickedTheme(false);
    }
    if (vd.artStyleId) setArtStyleId(vd.artStyleId);
    if (vd.brandPaletteId) setBrandPaletteId(vd.brandPaletteId);
    if (vd.subtitlePreset) setSubtitlePreset(vd.subtitlePreset);
    if (vd.subtitleMode) setSubtitleMode(vd.subtitleMode);
    if (vd.voiceId) setVoiceId(vd.voiceId);
    if (series.domain && series.domain !== 'auto') setDomain(series.domain);
    setGroundingMode('strict-source');
  };

  useEffect(() => {
    void reloadSeriesList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Popup HTML5 Video Player state (opens when clicking a Video Card; "Mở dựng" opens Studio Editor!)
  const [previewProject, setPreviewProject] = useState<LectureVideoProject | null>(null);
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewFullscreen, setPreviewFullscreen] = useState(false);
  const [shareCopiedToast, setShareCopiedToast] = useState<string | null>(null);
  const previewIframeRef = useRef<HTMLIFrameElement | null>(null);
  const shareToastTimerRef = useRef<number | null>(null);
  const htmlCacheRef = useRef<Map<string, string>>(new Map());
  const previewReqIdRef = useRef(0);

  const copyShareLinkForProject = async (proj: { id: string; title: string }) => {
    if (typeof window === 'undefined') return;
    const shareUrl = `${window.location.origin}/embed/${proj.id}`;
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) {
      try {
        const ta = document.createElement('textarea');
        ta.value = shareUrl;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        copied = true;
      } catch {
        copied = false;
      }
    }

    // On touch mobile devices over HTTPS (e.g. Cloudflare Tunnel), offer native share sheet too
    const isCoarsePointer = Boolean(window.matchMedia?.('(pointer: coarse)').matches);
    if (isCoarsePointer && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: proj.title, url: shareUrl });
      } catch {
        // User cancelled native share sheet — clipboard link is still ready
      }
    }

    if (shareToastTimerRef.current) window.clearTimeout(shareToastTimerRef.current);
    setShareCopiedToast(copied ? 'Đã sao chép link chia sẻ!' : shareUrl);
    shareToastTimerRef.current = window.setTimeout(() => setShareCopiedToast(null), 2600);

    try {
      previewIframeRef.current?.contentWindow?.postMessage({ type: 'lms:share-copied' }, '*');
    } catch {
      // ignore
    }
  };

  const openHtmlPreviewModal = useCallback(async (proj: LectureVideoProject) => {
    const reqId = ++previewReqIdRef.current;
    setPreviewProject(proj);
    setPreviewError(null);
    setPreviewFullscreen(false);

    const isProjectFullyDrawn = !proj.beats.some(isSceneVisualPending);
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const shareUrl = origin ? `${origin}/embed/${proj.id}` : '';
    const cacheKey = `${proj.id}:${proj.updatedAt}:${origin}`;
    const cached = isProjectFullyDrawn ? htmlCacheRef.current.get(cacheKey) : undefined;
    if (cached) {
      setPreviewHtml(cached);
      setPreviewLoading(false);
      return;
    }

    setPreviewHtml(null);
    setPreviewLoading(true);
    try {
      const res = await fetch('/api/export-html', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId: proj.id, shareUrl, preview: true }),
      });
      if (!res.ok) {
        const errJson = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(errJson?.error || `Không tải được trình phát HTML5 (HTTP ${res.status})`);
      }
      const html = await res.text();
      if (isProjectFullyDrawn && !html.includes('CẢNH ĐANG CHỜ AI VẼ HOẠT HÌNH H5')) {
        htmlCacheRef.current.set(cacheKey, html);
      }
      if (previewReqIdRef.current === reqId) {
        setPreviewHtml(html);
      }
    } catch (err) {
      if (previewReqIdRef.current === reqId) {
        setPreviewError(err instanceof Error ? err.message : 'Lỗi tải video HTML5.');
      }
    } finally {
      if (previewReqIdRef.current === reqId) {
        setPreviewLoading(false);
      }
    }
  }, []);

  const closeHtmlPreviewModal = () => {
    previewReqIdRef.current += 1;
    setPreviewProject(null);
    setPreviewHtml(null);
    setPreviewLoading(false);
    setPreviewError(null);
    setPreviewFullscreen(false);
    setShareCopiedToast(null);
  };

  useEffect(() => {
    if (!previewProject) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (previewFullscreen) {
          setPreviewFullscreen(false);
          try {
            previewIframeRef.current?.contentWindow?.postMessage({ type: 'lms:exit-fullscreen' }, '*');
          } catch {
            // ignore
          }
        } else {
          closeHtmlPreviewModal();
        }
      }
    };
    const onMsg = (e: MessageEvent) => {
      const data = e.data as { type?: string; active?: boolean } | null;
      if (!data || typeof data !== 'object') return;
      if (data.type === 'lms:share-link') {
        void copyShareLinkForProject(previewProject);
      } else if (data.type === 'lms:fullscreen') {
        setPreviewFullscreen(Boolean(data.active));
      }
    };
    document.addEventListener('keydown', onKey);
    window.addEventListener('message', onMsg);
    return () => {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('message', onMsg);
    };
  }, [previewProject, previewFullscreen]);

  const effectiveDomain = domain === '__custom__' ? (customDomain.trim() || 'Đa lĩnh vực Tổng hợp') : domain;

  const automaticAppearance = resolveAutomaticAppearance({domain:effectiveDomain,title:episodeTitle,prompt});
  useEffect(() => {
    if (userPickedTheme) return;
    setThemeId(automaticAppearance.themeId);
    setArtStyleId(automaticAppearance.artStyleId);
    setBrandPaletteId(automaticAppearance.brandPaletteId);
    setSubtitlePreset(automaticAppearance.subtitlePreset);
  }, [userPickedTheme, automaticAppearance.themeId, automaticAppearance.artStyleId, automaticAppearance.brandPaletteId, automaticAppearance.subtitlePreset]);

  const handleAttachFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setIngesting(true);
    try {
      const next: IngestedAsset[] = [];
      const form = new FormData();
      let hasDocs = false;

      for (const file of Array.from(fileList)) {
        if (file.type.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(file.name)) {
          const comp = await compressImageInBrowser(file, 1024, 0.84);
          next.push({
            id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            name: file.name,
            kind: 'image',
            mimeType: 'image/jpeg',
            dataUrl: comp.dataUrl,
            width: comp.width,
            height: comp.height,
            sizeBytes: comp.sizeBytes,
            savedVisionPct: comp.savedVisionPct,
          });
        } else {
          form.append('files', file);
          hasDocs = true;
        }
      }

      if (hasDocs) {
        // First ask /api/series with autoOnly=1:
        // - If the uploaded PDF/DOCX is a multi-chapter textbook (>= 2 chapters / >= 10 pages), auto-create a TextbookSeries!
        // - If it is a short standalone file/slide, fall back cleanly to regular attached assets (still auto-locked to strict-source!).
        form.append('autoOnly', '1');
        if (effectiveDomain && effectiveDomain !== 'auto') form.append('domain', effectiveDomain);
        const seriesRes = await fetch('/api/series', { method: 'POST', body: form });
        const seriesData = (await seriesRes.json()) as {
          createdSeries?: boolean;
          series?: ClientTextbookSeries;
          assets?: IngestedAsset[];
        };
        if (seriesData.createdSeries && seriesData.series) {
          const created = seriesData.series;
          setSeriesList((prev) => [created, ...prev.filter((s) => s.id !== created.id)]);
          applySeriesSelection(created);
          setSeriesModalOpen(true);
          const totalSecs = created.chapters.reduce((n, c) => n + c.sections.length, 0);
          setSeriesToast(
            `Đã tự tách "${created.title}" thành ${created.chapters.length} chương · ${totalSecs} tập video (0 token) và bật kiểm tra nguồn; cần giảng viên đối chiếu trước khi xuất.`,
          );
        } else if (Array.isArray(seriesData.assets)) {
          next.push(...seriesData.assets);
          setGroundingMode('strict-source');
        }
      }
      if (next.length > 0) {
        setAssets((prev) => [...prev, ...next]);
      }
    } finally {
      setIngesting(false);
    }
  };

  const handleUploadNewSeries = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploadingSeries(true);
    setSeriesToast(null);
    try {
      const form = new FormData();
      for (const f of Array.from(fileList)) form.append('files', f);
      if (effectiveDomain && effectiveDomain !== 'auto') form.append('domain', effectiveDomain);
      const res = await fetch('/api/series', { method: 'POST', body: form });
      const data = (await res.json()) as { series?: ClientTextbookSeries; error?: string };
      if (data.series) {
        setSeriesList((prev) => [data.series!, ...prev.filter((s) => s.id !== data.series!.id)]);
        applySeriesSelection(data.series);
        const totalSecs = data.series.chapters.reduce((n, c) => n + c.sections.length, 0);
        setSeriesToast(`Đã tạo chuỗi "${data.series.title}" (${data.series.chapters.length} chương · ${totalSecs} tập).`);
      } else if (data.error) {
        setSeriesToast(data.error);
      }
    } finally {
      setUploadingSeries(false);
    }
  };

  const handleAppendFilesToSeries = async (seriesId: string, fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploadingSeries(true);
    setSeriesToast(null);
    try {
      const form = new FormData();
      form.append('seriesId', seriesId);
      for (const f of Array.from(fileList)) form.append('files', f);
      const res = await fetch('/api/series', { method: 'POST', body: form });
      const data = (await res.json()) as { series?: ClientTextbookSeries; error?: string };
      if (data.series) {
        setSeriesList((prev) => prev.map((s) => (s.id === data.series!.id ? data.series! : s)));
        applySeriesSelection(data.series);
        setSeriesToast(`Đã ghép thêm chương mới vào "${data.series.title}" — giữ nguyên mạch nhớ các tập trước!`);
      } else if (data.error) {
        setSeriesToast(data.error);
      }
    } finally {
      setUploadingSeries(false);
    }
  };

  const handleSplitSection = async (seriesId: string, sectionId: string) => {
    const res = await fetch(`/api/series/${encodeURIComponent(seriesId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'split', sectionId }),
    });
    const data = (await res.json()) as { series?: ClientTextbookSeries; error?: string };
    if (data.series) {
      setSeriesList((prev) => prev.map((s) => (s.id === data.series!.id ? data.series! : s)));
      const firstNew = data.series.chapters.flatMap((c) => c.sections).find((s) => s.status === 'todo');
      if (firstNew) {
        setSelectedSectionId(firstNew.id);
        setEpisodeTitle(firstNew.suggestedVideoTitle);
      }
      setSeriesToast('Đã tách đôi phần dài thành 2 tập video ngắn.');
    } else if (data.error) {
      setSeriesToast(data.error);
    }
  };

  const handleMergeSections = async (seriesId: string, sectionIds: string[]) => {
    const res = await fetch(`/api/series/${encodeURIComponent(seriesId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'merge', sectionIds }),
    });
    const data = (await res.json()) as { series?: ClientTextbookSeries; error?: string };
    if (data.series) {
      setSeriesList((prev) => prev.map((s) => (s.id === data.series!.id ? data.series! : s)));
      setSeriesToast(`Đã gộp ${sectionIds.length} mục thành 1 tập video liền mạch.`);
    } else if (data.error) {
      setSeriesToast(data.error);
    }
  };

  const handleReparseSeries = async (seriesId: string, mode: 'ai' | 'offline') => {
    const res = await fetch(`/api/series/${encodeURIComponent(seriesId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reparse', mode }),
    });
    const data = (await res.json()) as { series?: ClientTextbookSeries; error?: string };
    if (!res.ok || data.error) {
      throw new Error(data.error || `Không phân tích lại được mục lục (HTTP ${res.status}).`);
    }
    if (data.series) {
      setSeriesList((prev) => prev.map((s) => (s.id === data.series!.id ? data.series! : s)));
      applySeriesSelection(data.series);
      const totalSecs = data.series.chapters.reduce((n, c) => n + c.sections.length, 0);
      setSeriesToast(
        mode === 'ai'
          ? `AI đã phân tích lại ngữ nghĩa toàn tài liệu thành ${data.series.chapters.length} chương · ${totalSecs} tập sạch đẹp!`
          : `Đã tách lại cục bộ (Offline) thành ${data.series.chapters.length} chương · ${totalSecs} tập.`,
      );
    }
  };

  const handleUpdateSection = async (
    seriesId: string,
    sectionId: string,
    patch: { title?: string; rawTextSlice?: string },
  ) => {
    const res = await fetch(`/api/series/${encodeURIComponent(seriesId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update-section', sectionId, ...patch }),
    });
    const data = (await res.json()) as { series?: ClientTextbookSeries; error?: string };
    if (data.series) {
      setSeriesList((prev) => prev.map((s) => (s.id === data.series!.id ? data.series! : s)));
      setSeriesToast('Đã cập nhật tiêu đề và nội dung đoạn trích.');
    } else if (data.error) {
      setSeriesToast(data.error);
    }
  };

  const handleDeleteSection = async (seriesId: string, sectionId: string) => {
    const res = await fetch(`/api/series/${encodeURIComponent(seriesId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete-section', sectionId }),
    });
    const data = (await res.json()) as { series?: ClientTextbookSeries; error?: string };
    if (data.series) {
      setSeriesList((prev) => prev.map((s) => (s.id === data.series!.id ? data.series! : s)));
      applySeriesSelection(data.series);
      setSeriesToast('Đã xóa mục khỏi mục lục giáo trình.');
    } else if (data.error) {
      setSeriesToast(data.error);
    }
  };

  const handleDeleteSeries = async (seriesId: string) => {
    await fetch(`/api/series/${encodeURIComponent(seriesId)}`, { method: 'DELETE' });
    setSeriesList((prev) => prev.filter((s) => s.id !== seriesId));
    if (activeSeriesId === seriesId) {
      applySeriesSelection(null);
      setSeriesModalOpen(false);
    }
  };

  const handleRenameSeries = async (seriesId: string, newTitle: string, newShortCode: string) => {
    const res = await fetch(`/api/series/${encodeURIComponent(seriesId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'rename', title: newTitle, shortCode: newShortCode }),
    });
    const data = (await res.json()) as { series?: ClientTextbookSeries };
    if (data.series) {
      setSeriesList((prev) => prev.map((s) => (s.id === data.series!.id ? data.series! : s)));
      const updatedSec = data.series.chapters
        .flatMap((c) => c.sections)
        .find((s) => s.id === selectedSectionId);
      if (updatedSec) {
        setEpisodeTitle(updatedSec.suggestedVideoTitle);
      }
    }
  };

  const handleUpdateSeriesMemory = async (
    seriesId: string,
    toneNote: string,
    runningSchemas: string[],
  ) => {
    const res = await fetch(`/api/series/${encodeURIComponent(seriesId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update-memory', toneNote, runningSchemas }),
    });
    const data = (await res.json()) as { series?: ClientTextbookSeries };
    if (data.series) {
      setSeriesList((prev) => prev.map((s) => (s.id === data.series!.id ? data.series! : s)));
      setSeriesToast('Đã lưu quy tắc vào Trí nhớ chung của cả môn học!');
    }
  };

  const handlePreviewVoice = async () => {
    setPreviewingVoice(true);
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'preview', voiceId }),
      });
      const data = (await res.json().catch(() => ({}))) as { audioUrl?: string; error?: string };
      if (!res.ok || !data.audioUrl) {
        setSeriesToast(data.error || 'Không tạo được giọng đọc nghe thử — kiểm tra kết nối hoặc bật VieNeu-TTS cục bộ.');
        return;
      }
      const audio = new Audio(data.audioUrl);
      await audio.play().catch(() => {});
    } catch {
      setSeriesToast('Không kết nối được máy chủ TTS để nghe thử giọng đọc.');
    } finally {
      setPreviewingVoice(false);
    }
  };

  const handleSubmit = async () => {
    let resolvedSection = activeSection;

    // If a series is open and the user typed a natural command like "Làm tiếp Chương 2 phần SELECT",
    // auto-resolve the exact matching section slice on the server (0 tokens)!
    if (activeSeries && prompt.trim().length >= 4 && !resolvedSection) {
      try {
        const matchRes = await fetch(`/api/series/${encodeURIComponent(activeSeries.id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'match-prompt', prompt: prompt.trim() }),
        });
        const matchData = (await matchRes.json()) as { matchedSectionId?: string | null };
        if (matchData.matchedSectionId) {
          const found = activeSeries.chapters
            .flatMap((c) => c.sections)
            .find((s) => s.id === matchData.matchedSectionId);
          if (found) resolvedSection = found;
        }
      } catch {
        // non-fatal
      }
    }

    const effectivePrompt =
      prompt.trim() ||
      (resolvedSection
        ? `Giảng bài bám sát 100% nội dung mục ${resolvedSection.episodeCode} (${resolvedSection.title}, trang ${resolvedSection.pageStart}–${resolvedSection.pageEnd}) trong giáo trình "${activeSeries?.title}", minh họa trực quan dễ hiểu cho sinh viên.`
        : assets.length > 0
          ? `Phân tích trực quan chính xác nội dung trong học liệu & hình ảnh "${assets[0].name}", bám sát thuật ngữ và ví dụ gốc, vẽ minh họa H5 2D dễ hiểu.`
          : '');
    if (!effectivePrompt || creating) return;
    setCreating(true);
    try {
      await onQuickCreateAndGenerate({
        prompt: effectivePrompt,
        domain: effectiveDomain,
        aspectRatio,
        themeId,
        userPickedTheme,
        facultyId,
        artStyleId,
        brandPaletteId,
        subtitlePreset,
        subtitleMode,
        voiceId,
        targetDurationSec,
        depthPreset,
        assets,
        auto3dH5,
        allowAiImages,
        visualMixMode: !enableAiInfographic && visualMixMode === 'ai-infographic' ? 'auto-hybrid' : visualMixMode,
        groundingMode: resolvedSection || hasTextDocsAttached ? groundingMode : 'open-knowledge',
        seriesId: activeSeries && resolvedSection ? activeSeries.id : undefined,
        seriesSectionId: activeSeries && resolvedSection ? resolvedSection.id : undefined,
        episodeTitle: activeSeries && resolvedSection ? (episodeTitle.trim() || resolvedSection.suggestedVideoTitle) : undefined,
      });
      setPrompt('');
      setAssets([]);
      if (activeSeries) {
        void reloadSeriesList(activeSeries.id);
      }
    } finally {
      setCreating(false);
    }
  };

  const activeVoiceSpec = getVoiceOption(voiceId);
  const activeVoiceShort =
    activeVoiceSpec.engine === 'local-vieneu'
      ? `VieNeu ${activeVoiceSpec.vieneuVoice || 'Hải Đăng'}`
      : activeVoiceSpec.labelVi
          .split('(')[0]
          .replace(/^[^—–-]+[—–-]\s*/, '')
          .trim();
  const activeDomainShort =
    domain === 'auto'
      ? ''
      : domain === '__custom__'
        ? customDomain.trim()
        : resolveDomainPack(domain).shortLabelVi;
  const attachedDocChars = assets.reduce((sum, a) => sum + (a.extractedText?.length ?? 0), 0);
  const attachedImageCount = assets.filter((a) => a.kind === 'image').length;

  return (
    <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-8 flex flex-col gap-9">
      {/* TOP HERO COMPOSER — Ultra-Clean Minimalist Prompt Box (Synthesia-inspired) */}
      <section className="max-w-2xl w-full mx-auto flex flex-col items-center">
        <h1
          className="text-2xl sm:text-[32px] font-extrabold text-center tracking-tight leading-tight"
          style={{ color: 'var(--ink-primary)' }}
        >
          Bạn muốn tạo video bài giảng về gì?
        </h1>
        <p className="text-xs sm:text-sm text-center mt-2 max-w-lg" style={{ color: 'var(--ink-muted)' }}>
          Gõ tự do bất kỳ chủ đề/mô phỏng nào, hoặc đính kèm Giáo trình/Slide để tự tách nhiều tập và đối chứng số liệu trực tiếp.
        </p>

        {/* Minimalist Prompt Composer Card */}
        <div
          className="w-full mt-6 rounded-3xl border transition-shadow focus-within:shadow-lg"
          style={{
            background: 'var(--bg-surface)',
            borderColor: showAdvanced || activeSection ? 'var(--accent)' : 'var(--border-strong)',
            boxShadow: 'var(--shadow-md)',
          }}
        >
          {/* Context Chips Bar (ONLY shown when a Textbook Section or Text Document is attached — 100% invisible for free-form prompting!) */}
          {isSourceGrounded && (
            <div
              className="px-4 pt-3 pb-2 border-b flex flex-col gap-2"
              style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-elevated)', borderTopLeftRadius: '1.5rem', borderTopRightRadius: '1.5rem' }}
            >
              <div className="flex flex-wrap items-center gap-1.5">
                {activeSeries && activeSection && (
                  <button
                    type="button"
                    onClick={() => setSeriesModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition-opacity hover:opacity-85"
                    style={{
                      background: 'var(--accent-soft)',
                      borderColor: 'var(--accent)',
                      color: 'var(--accent)',
                    }}
                    title="Bấm để mở hộp quản lý mục lục giáo trình rộng rãi và chọn tập khác"
                  >
                    <BookOpen className="w-3 h-3 shrink-0" />
                    <span>
                      {activeSection.episodeCode} · {activeSection.title.slice(0, 34)}
                      {activeSection.title.length > 34 ? '…' : ''} (tr. {activeSection.pageStart}
                      {activeSection.pageEnd !== activeSection.pageStart ? `–${activeSection.pageEnd}` : ''})
                    </span>
                  </button>
                )}

                {/* Auto-Locked Strict Source Grounding Toggle Pill */}
                <button
                  type="button"
                  onClick={() =>
                    setGroundingMode((m) => (m === 'strict-source' ? 'guided-expand' : 'strict-source'))
                  }
                  className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition-colors"
                  style={
                    groundingMode === 'strict-source'
                      ? {
                          background: 'rgba(5, 150, 105, 0.12)',
                          borderColor: '#059669',
                          color: '#059669',
                        }
                      : {
                          background: 'var(--teal-soft)',
                          borderColor: 'var(--teal)',
                          color: 'var(--teal)',
                        }
                  }
                  title={
                    groundingMode === 'strict-source'
                      ? 'Yêu cầu AI chỉ dùng tài liệu đã chọn. Kiểm tra tự động không thay thế giảng viên đối chiếu. Bấm để cho phép thêm 1 ví dụ liên hệ.'
                      : 'Giữ nguyên lý thuyết trong sách + cho phép thêm ví dụ liên hệ đời thực. Bấm để quay về chế độ chỉ dùng tài liệu.'
                  }
                >
                  <Lock className="w-3 h-3 shrink-0" />
                  <span>
                    {groundingMode === 'strict-source'
                      ? 'Chỉ dùng tài liệu · cần kiểm duyệt'
                      : 'Bám sát + Ví dụ liên hệ'}
                  </span>
                </button>

                {/* Cross-Episode Memory Indicator Pill */}
                {activeSeries && activeSeries.memory.completedEpisodes.length > 0 && (
                  <span
                    className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                    style={{
                      background: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--ink-secondary)',
                    }}
                    title={`AI đang nhớ mạch từ: ${activeSeries.memory.completedEpisodes
                      .slice(-4)
                      .map((e) => `${e.episodeCode} (${e.coveredConcepts.slice(0, 2).join(', ')})`)
                      .join(' → ')}`}
                  >
                    <Brain className="w-3 h-3 shrink-0" style={{ color: 'var(--teal)' }} />
                    <span>Nhớ mạch {activeSeries.memory.completedEpisodes.length} tập trước</span>
                  </span>
                )}
              </div>

              {/* Editable Consistent Series Episode Title */}
              {activeSeries && activeSection && (
                <div className="flex items-center gap-2">
                  <span className="text-[10.5px] font-bold shrink-0" style={{ color: 'var(--ink-muted)' }}>
                    Tiêu đề tập:
                  </span>
                  <input
                    type="text"
                    value={episodeTitle}
                    onChange={(e) => setEpisodeTitle(e.target.value)}
                    className="flex-1 min-w-0 rounded-lg border px-2.5 py-1 text-xs font-semibold outline-none"
                    style={{
                      background: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--ink-primary)',
                    }}
                    placeholder="Tiêu đề video chuẩn chuỗi..."
                  />
                </div>
              )}
            </div>
          )}

          <div className="px-5 pt-4 pb-2">
            <textarea
              ref={promptTextareaRef}
              rows={activeSection ? 2 : 3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                  e.preventDefault();
                  void handleSubmit();
                }
              }}
              placeholder={
                activeSection
                  ? `Ghi chú thêm cho tập ${activeSection.episodeCode} (không bắt buộc — VD: giảng chậm phần ví dụ cho SV năm 2, hoặc bấm Tạo Video ngay)...`
                  : 'Mô tả chủ đề hoặc mô phỏng bạn muốn giải thích (VD: Mô phỏng Deadlock trong SQL, hoặc đính kèm PDF giáo trình để tự tách chương)...'
              }
              className="w-full bg-transparent text-[15px] leading-relaxed outline-none resize-none"
              style={{ color: 'var(--ink-primary)' }}
            />

            {/* Attached Files Chips (only shown when files attached) */}
            {assets.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {assets.map((a) => (
                  <span
                    key={a.id}
                    className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium"
                    style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                  >
                    {a.kind === 'image' && a.dataUrl ? (
                      <img src={a.dataUrl} alt={a.name} className="w-4 h-4 rounded-full object-cover" />
                    ) : (
                      <FileText className="w-3.5 h-3.5" style={{ color: 'var(--teal)' }} />
                    )}
                    <span className="max-w-[220px] sm:max-w-[300px] truncate" title={a.name}>
                      {a.name}
                    </span>
                    {a.compressionStats && (
                      <span
                        className="text-[9.5px] font-bold px-1.5 py-0.5 rounded-full"
                        style={{ background: 'var(--teal-soft)', color: 'var(--teal)' }}
                        title={`Đã bóc cục bộ 0 token • Lọc rác -${a.compressionStats.savedPct}% ký tự • Trích ${a.compressionStats.extractedImages} hình sạch`}
                      >
                        0 tok{a.compressionStats.savedPct > 0 ? ` · -${a.compressionStats.savedPct}%` : ''}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setAssets((prev) => prev.filter((x) => x.id !== a.id))}
                      className="hover:opacity-75"
                      style={{ color: 'var(--ink-muted)' }}
                      aria-label={`Gỡ ${a.name}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Clean Minimalist Action Bar — Strictly ONE single horizontal row on BOTH Mobile & Desktop! */}
          <div
            className="flex flex-nowrap items-center justify-between gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 sm:py-3 border-t"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex flex-nowrap items-center gap-1 sm:gap-1.5 min-w-0 flex-1">
              {/* Attach File Icon Pill */}
              <label
                className="inline-flex items-center gap-1.5 rounded-full border px-2 sm:px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors hover:opacity-90 shrink-0"
                style={{
                  background: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-primary)',
                }}
                title="Đính kèm Ảnh, PDF, PPTX, Word hoặc Bảng số liệu thật (.csv, .xlsx)"
              >
                <input
                  type="file"
                  multiple
                  accept="image/*,.pdf,.pptx,.docx,.csv,.tsv,.xlsx,.txt,.md"
                  className="hidden"
                  onChange={(e) => {
                    void handleAttachFiles(e.target.files);
                    e.target.value = '';
                  }}
                />
                {ingesting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Paperclip className="w-3.5 h-3.5" style={{ color: 'var(--ink-secondary)' }} />
                )}
                <span className="hidden sm:inline">Đính kèm</span>
              </label>

              {/* 1-Click Pedagogical Depth & Duration Selector Pill (includes custom duration slider!) */}
              <DurationDepthDropdown
                variant="pill"
                allowCustomSlider
                depthPreset={depthPreset}
                targetDurationSec={targetDurationSec}
                providerId={providerId}
                docChars={attachedDocChars}
                imageCount={attachedImageCount}
                onChange={(next) => {
                  setDepthPreset(next.depthPreset);
                  setTargetDurationSec(next.targetDurationSec);
                }}
              />

              {/* Compact Settings Pill with Live Theme Color Dot */}
              <button
                type="button"
                data-testid="composer-video-settings-btn"
                onClick={() => setShowAdvanced((v) => !v)}
                className="inline-flex items-center gap-1 sm:gap-1.5 rounded-full border px-2 sm:px-2.5 py-1.5 text-xs font-medium transition-colors shrink-0"
                style={{
                  background: showAdvanced ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                  borderColor: showAdvanced ? 'var(--accent)' : 'var(--border-subtle)',
                  color: showAdvanced ? 'var(--accent)' : 'var(--ink-secondary)',
                }}
                title="Cài đặt màu nền, khung hình 16:9/9:16, giọng đọc, phụ đề và chế độ đồ họa"
                aria-label="Cài đặt video"
                aria-expanded={showAdvanced}
              >
                <Settings2 className="w-3.5 h-3.5 shrink-0" />
                <span
                  className="w-2.5 h-2.5 rounded-full border shrink-0"
                  style={{
                    background: getVideoTheme(themeId).bgTop,
                    borderColor: getVideoTheme(themeId).accent,
                  }}
                />
                <span className="truncate text-[11px] font-semibold hidden sm:inline">
                  {aspectRatio} · {activeVoiceShort}
                </span>
              </button>
            </div>

            {/* Clean Primary CTA Button (always inline on the right even on 360px-390px mobile!) */}
            <button
              type="button"
              onClick={() => void handleSubmit()}
              disabled={creating || (!prompt.trim() && assets.length === 0 && !activeSection)}
              className="inline-flex items-center gap-1 sm:gap-1.5 rounded-full px-2.5 sm:px-5 py-1.5 sm:py-2 text-[11px] sm:text-xs font-bold text-white shrink-0 transition-opacity disabled:opacity-45"
              style={{ background: 'var(--accent)' }}
            >
              {creating ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Đang tạo...
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />{' '}
                  {activeSection ? `Tạo ${activeSection.episodeCode}` : 'Tạo Video'}
                </>
              )}
            </button>
          </div>

          {/* Ultra-Compact 3-Row Settings Drawer (All full capabilities, single-row mobile controls!) */}
          {showAdvanced && (
            <div
              className="px-2.5 sm:px-4 py-2.5 sm:py-3 border-t rounded-b-3xl flex flex-col gap-2"
              style={{
                background: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              {/* Row 1: Appearance (7 Backgrounds + 12 Palettes) + Subtitle Style + 16:9/9:16 + Close (1 single row on Mobile & Desktop!) */}
              <StylePalettePicker
                compact
                appearanceMode={userPickedTheme ? 'manual' : 'auto'}
                autoDescription={automaticAppearance.reason}
                onSelectAutomatic={() => setUserPickedTheme(false)}
                themeId={themeId}
                artStyleId={artStyleId}
                brandPaletteId={brandPaletteId}
                subtitlePreset={subtitlePreset}
                enableAiInfographic={enableAiInfographic}
                onSelectThemeId={(id) => {
                  setThemeId(id);
                  setUserPickedTheme(true);
                }}
                onSelectArtStyle={(stId) => {
                  setArtStyleId(stId);
                  setThemeId(getVisualArtStyle(stId).defaultThemeId);
                  setUserPickedTheme(true);
                }}
                onSelectBrandPalette={(id) => { setBrandPaletteId(id); setUserPickedTheme(true); }}
                onSelectSubtitlePreset={setSubtitlePreset}
                extraRightSlot={
                  <>
                    <div
                      className="inline-flex items-center rounded-lg border p-0.5 shrink-0"
                      style={{ borderColor: 'var(--border-strong)', background: 'var(--bg-surface)' }}
                      role="group"
                      aria-label="Tỷ lệ khung hình"
                    >
                      {(['16:9', '9:16'] as AspectRatio[]).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setAspectRatio(r)}
                          className="px-1.5 sm:px-2 py-0.5 rounded-md text-[10.5px] sm:text-[11px] font-bold transition-colors"
                          style={{
                            background: aspectRatio === r ? 'var(--accent)' : 'transparent',
                            color: aspectRatio === r ? '#FFFFFF' : 'var(--ink-secondary)',
                          }}
                          title={r === '16:9' ? 'Khung ngang 16:9 (Máy tính / Máy chiếu)' : 'Khung dọc 9:16 (Điện thoại / Reels / Shorts)'}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowAdvanced(false)}
                      className="inline-flex items-center justify-center text-[11px] font-semibold p-1 sm:px-2.5 sm:py-1 rounded-lg border transition hover:opacity-85 shrink-0"
                      style={{
                        background: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--ink-secondary)',
                      }}
                      aria-label="Đóng cài đặt video"
                      title="Đóng cài đặt video"
                    >
                      <X className="w-3.5 h-3.5 sm:hidden" />
                      <span className="hidden sm:inline">Xong</span>
                    </button>
                  </>
                }
              />

              {/* Row 2: AI Voice (+ Preview) & Subtitle Language — Strictly ONE single line on BOTH Mobile & Desktop! */}
              <div
                className="flex flex-nowrap items-center justify-between gap-1.5 sm:gap-2 pt-2 border-t min-w-0"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex flex-nowrap items-center gap-1 sm:gap-1.5 min-w-0 flex-1 sm:flex-initial">
                  <span className="text-[11px] font-semibold shrink-0 hidden sm:inline" style={{ color: 'var(--ink-muted)' }}>
                    Giọng:
                  </span>
                  <select
                    value={voiceId}
                    onChange={(e) => setVoiceId(e.target.value as VoiceId)}
                    aria-label="Giọng đọc"
                    className="min-w-0 flex-1 sm:flex-initial sm:w-[162px] rounded-lg border px-2 py-1 text-[11.5px] font-medium outline-none truncate"
                    style={{
                      background: 'var(--bg-surface)',
                      borderColor: activeVoiceSpec.engine === 'local-vieneu' ? 'var(--teal)' : 'var(--border-subtle)',
                      color: 'var(--ink-primary)',
                    }}
                  >
                    <optgroup label="Microsoft Edge Neural (Online · 0đ)">
                      {VOICE_OPTIONS.filter((v) => v.engine !== 'local-vieneu').map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.labelVi.split('(')[0].trim()}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="VieNeu-TTS Cục bộ (48kHz · Offline 0đ)">
                      {VOICE_OPTIONS.filter((v) => v.engine === 'local-vieneu').map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.labelVi.replace(' · Offline 48kHz', '').replace(' · Offline', '')}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                  <button
                    type="button"
                    onClick={() => void handlePreviewVoice()}
                    disabled={previewingVoice}
                    className="rounded-lg border p-1 shrink-0 transition hover:opacity-85"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--teal)',
                      background: 'var(--bg-surface)',
                    }}
                    title="Nghe thử giọng đọc"
                    aria-label="Nghe thử giọng đọc"
                  >
                    {previewingVoice ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                {/* Mobile (<640px): Compact inline subtitle language select so Voice + Subtitle stay on 1 single row */}
                <label
                  className="sm:hidden inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold shrink-0"
                  style={{
                    background: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-primary)',
                  }}
                >
                  <Languages className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--teal)' }} />
                  <select
                    value={subtitleMode}
                    onChange={(e) => setSubtitleMode(e.target.value as SubtitleLanguageMode)}
                    aria-label="Ngôn ngữ phụ đề"
                    className="bg-transparent text-[11px] font-semibold outline-none"
                    style={{ color: 'var(--ink-primary)' }}
                  >
                    {SUBTITLE_LANGUAGE_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        Phụ đề: {opt.shortLabel}
                      </option>
                    ))}
                  </select>
                </label>

                {/* Desktop (>=640px): 1-click segmented language pills */}
                <div className="hidden sm:flex flex-nowrap items-center gap-1.5 shrink-0">
                  <span className="text-[11px] font-semibold inline-flex items-center gap-1 shrink-0" style={{ color: 'var(--ink-muted)' }}>
                    <Languages className="w-3.5 h-3.5" />
                    <span>Phụ đề:</span>
                  </span>
                  <div
                    className="inline-flex flex-nowrap rounded-lg border p-0.5 gap-0.5"
                    style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                  >
                    {SUBTITLE_LANGUAGE_OPTIONS.map((opt) => {
                      const active = subtitleMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setSubtitleMode(opt.id)}
                          className="rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold transition-colors shrink-0"
                          style={{
                            background: active ? 'var(--teal)' : 'transparent',
                            color: active ? '#FFFFFF' : 'var(--ink-secondary)',
                          }}
                          title={opt.labelVi}
                        >
                          {opt.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Row 3: Visual Mode Pill + Generation Options on one compact bottom line */}
              <div
                className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex flex-nowrap items-center gap-1.5 w-full sm:w-auto justify-between sm:justify-start">
                  <span className="text-[11px] font-semibold shrink-0" style={{ color: 'var(--ink-muted)' }}>
                    Đồ họa:
                  </span>
                  <div
                    className="inline-flex flex-nowrap rounded-lg border p-0.5 gap-0.5"
                    style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                    role="group"
                    aria-label="Phong cách hình ảnh"
                  >
                    {(
                      [
                        {
                          id: 'auto-hybrid' as const,
                          label: 'Tự động',
                          mobileLabel: 'Tự động',
                          tip: 'Ưu tiên hoạt hình & mô phỏng H5 động; tự động xen 1–2 slide ảnh thật (1 bên chữ – 1 bên ảnh) khi ngữ cảnh có địa điểm/bối cảnh đời thực',
                        },
                        {
                          id: 'pure-h5' as const,
                          label: '100% Mô phỏng H5',
                          mobileLabel: 'Thuần H5',
                          tip: '100% hoạt hình mô phỏng tương tác SVG/3D/GSAP (không chèn ảnh Internet)',
                        },
                        {
                          id: 'photo-canva' as const,
                          label: 'Ảnh thật + Canva',
                          mobileLabel: 'Ảnh + Canva',
                          tip: 'Ưu tiên Ảnh thật Wikimedia/Openverse (0đ) + thẻ Canva 3 ý để tiết kiệm token',
                        },
                      ]
                    ).map((opt) => {
                      const active = visualMixMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setVisualMixMode(opt.id)}
                          title={opt.tip}
                          className="rounded-md px-2 py-0.5 text-[10.5px] sm:text-[11px] font-semibold transition-colors shrink-0"
                          style={{
                            background: active ? 'var(--accent)' : 'transparent',
                            color: active ? '#FFFFFF' : 'var(--ink-secondary)',
                          }}
                        >
                          <span className="sm:hidden">{opt.mobileLabel}</span>
                          <span className="hidden sm:inline">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div
                  className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[11.5px]"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  <label
                    className="inline-flex items-center gap-1.5 cursor-pointer select-none"
                    title="Dừng lại để bạn xem & sửa lời thuyết minh trước khi AI vẽ hoạt hình H5"
                  >
                    <input
                      type="checkbox"
                      checked={!auto3dH5}
                      onChange={(e) => setAuto3dH5(!e.target.checked)}
                      className="accent-teal-700 rounded"
                    />
                    Duyệt kịch bản trước
                  </label>

                  {auto3dH5 && (
                    <label
                      className="inline-flex items-center gap-1.5 cursor-pointer select-none"
                      title="Cho phép AI sinh thêm ảnh minh họa ý tưởng khi cần"
                    >
                      <input
                        type="checkbox"
                        checked={allowAiImages}
                        onChange={(e) => setAllowAiImages(e.target.checked)}
                        className="accent-teal-700 rounded"
                      />
                      Thêm ảnh AI
                    </label>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Subtle status notice when a multi-chapter textbook is auto-parsed or updated */}
        {seriesToast && (
          <div
            className="w-full mt-2.5 flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium"
            style={{
              background: 'rgba(5, 150, 105, 0.08)',
              borderColor: 'rgba(5, 150, 105, 0.35)',
              color: '#047857',
            }}
          >
            <span>{seriesToast}</span>
            <button
              type="button"
              onClick={() => setSeriesToast(null)}
              className="opacity-70 hover:opacity-100 shrink-0"
              aria-label="Đóng thông báo"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Compact 1-Line Series Strip + Spacious 2-Column Textbook Manager Modal */}
        {!creating && (
          <TextbookSeriesDrawer
            seriesList={seriesList}
            activeSeries={activeSeries}
            selectedSectionId={selectedSectionId}
            modalOpen={seriesModalOpen}
            uploadingSeries={uploadingSeries}
            onSetModalOpen={setSeriesModalOpen}
            onSelectSeries={(sid, shouldOpenModal) => {
              if (!sid) {
                applySeriesSelection(null);
                setSeriesModalOpen(false);
                return;
              }
              const target = seriesList.find((s) => s.id === sid) ?? null;
              applySeriesSelection(target);
              if (shouldOpenModal) setSeriesModalOpen(true);
            }}
            onSelectSection={(sec, closeModal) => {
              setSelectedSectionId(sec.id);
              setEpisodeTitle(sec.suggestedVideoTitle);
              setTargetDurationSec(sec.estimatedDurationSec);
              setGroundingMode('strict-source');
              if (closeModal) setSeriesModalOpen(false);
            }}
            onUploadNewSeries={handleUploadNewSeries}
            onAppendFilesToSeries={handleAppendFilesToSeries}
            onSplitSection={handleSplitSection}
            onMergeSections={handleMergeSections}
            onReparseSeries={handleReparseSeries}
            onUpdateSection={handleUpdateSection}
            onDeleteSection={handleDeleteSection}
            onRenameSeries={handleRenameSeries}
            onUpdateSeriesMemory={handleUpdateSeriesMemory}
            onDeleteSeries={handleDeleteSeries}
            onOpenProject={(pid) => onOpenProject(pid, 1)}
            existingProjectIds={existingProjectIds}
          />
        )}

        {/* 6 Multi-Discipline Pedagogical Prompt Templates + Personal Saved Templates (NEVER overwrites chosen background color!) */}
        {!creating && (
          <div className="w-full mt-3 flex flex-col items-center gap-2">
            <div className="w-full flex flex-wrap items-center justify-center gap-1.5">
              <span className="text-[11px] font-semibold mr-0.5" style={{ color: 'var(--ink-muted)' }}>
                Mẫu Prompt đa ngành:
              </span>
              {MULTIDISCIPLINE_PROMPT_TEMPLATES.map((tpl) => {
                const isLangPill = tpl.id === 'language-dialogue';
                const isItPill = tpl.id === 'it-computing';
                const isEconPill = tpl.id === 'econ-business';
                const isArchDesignPill = tpl.id === 'arch-interior-design';
                const isEngCivilTourismPill = tpl.id === 'eng-civil-tourism';
                const isExpandablePill =
                  isLangPill || isItPill || isEconPill || isArchDesignPill || isEngCivilTourismPill;
                const activeExpandablePill =
                  (isLangPill && showLanguagePresets) ||
                  (isItPill && showItPresets) ||
                  (isEconPill && showEconPresets) ||
                  (isArchDesignPill && showArchDesignPresets) ||
                  (isEngCivilTourismPill && showEngCivilTourismPresets);
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      if (isLangPill) {
                        setShowItPresets(false);
                        setShowEconPresets(false);
                        setShowArchDesignPresets(false);
                        setShowEngCivilTourismPresets(false);
                        setShowLanguagePresets((v) => !v);
                      } else if (isItPill) {
                        setShowLanguagePresets(false);
                        setShowEconPresets(false);
                        setShowArchDesignPresets(false);
                        setShowEngCivilTourismPresets(false);
                        setShowItPresets((v) => !v);
                      } else if (isEconPill) {
                        setShowLanguagePresets(false);
                        setShowItPresets(false);
                        setShowArchDesignPresets(false);
                        setShowEngCivilTourismPresets(false);
                        setShowEconPresets((v) => !v);
                      } else if (isArchDesignPill) {
                        setShowLanguagePresets(false);
                        setShowItPresets(false);
                        setShowEconPresets(false);
                        setShowEngCivilTourismPresets(false);
                        setShowArchDesignPresets((v) => !v);
                      } else if (isEngCivilTourismPill) {
                        setShowLanguagePresets(false);
                        setShowItPresets(false);
                        setShowEconPresets(false);
                        setShowArchDesignPresets(false);
                        setShowEngCivilTourismPresets((v) => !v);
                      } else {
                        setShowLanguagePresets(false);
                        setShowItPresets(false);
                        setShowEconPresets(false);
                        setShowArchDesignPresets(false);
                        setShowEngCivilTourismPresets(false);
                        applyPromptTemplateText(tpl.template);
                      }
                    }}
                    title={tpl.hintVi}
                    aria-expanded={
                      isLangPill
                        ? showLanguagePresets
                        : isItPill
                          ? showItPresets
                          : isEconPill
                            ? showEconPresets
                            : isArchDesignPill
                              ? showArchDesignPresets
                              : isEngCivilTourismPill
                                ? showEngCivilTourismPresets
                                : undefined
                    }
                    className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition hover:shadow-sm"
                    style={{
                      background: activeExpandablePill ? 'var(--accent-soft)' : 'var(--bg-surface)',
                      borderColor: activeExpandablePill ? 'var(--accent)' : 'var(--border-subtle)',
                      color: activeExpandablePill ? 'var(--accent)' : 'var(--ink-primary)',
                    }}
                  >
                    <span>{tpl.label}</span>
                    {isExpandablePill && (
                      <ChevronDown
                        className={`w-3 h-3 transition-transform ${activeExpandablePill ? 'rotate-180' : ''}`}
                      />
                    )}
                  </button>
                );
              })}

              {savedTemplates.map((st) => (
                <span
                  key={st.id}
                  className="inline-flex items-center rounded-full border text-[11px] font-semibold overflow-hidden"
                  style={{
                    background: 'rgba(14,165,233,0.10)',
                    borderColor: 'var(--accent)',
                    color: 'var(--ink-primary)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => applyPromptTemplateText(st.prompt)}
                    title={st.prompt}
                    className="inline-flex items-center gap-1 pl-2.5 pr-1.5 py-1 hover:opacity-80"
                  >
                    <Bookmark className="w-2.5 h-2.5 shrink-0" style={{ color: 'var(--accent)' }} />
                    <span>{st.label}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSavedTemplate(st.id)}
                    title="Xóa mẫu đã lưu này"
                    aria-label={`Xóa mẫu ${st.label}`}
                    className="pr-2 pl-0.5 py-1 hover:opacity-75"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </span>
              ))}

              {prompt.trim().length >= 8 && !savingTemplateOpen && (
                <button
                  type="button"
                  onClick={() => setSavingTemplateOpen(true)}
                  className="inline-flex items-center gap-1 rounded-full border border-dashed px-2.5 py-1 text-[11px] font-semibold transition"
                  style={{
                    borderColor: 'var(--accent)',
                    color: 'var(--accent)',
                    background: 'var(--bg-surface)',
                  }}
                  title="Lưu khung Prompt đang gõ để dùng lại cho các bài/chương tiếp theo"
                >
                  <Plus className="w-3 h-3" />
                  Lưu mẫu của tôi
                </button>
              )}
            </div>

            {/* 9 Curated Language Prompts Drawer (3 English · 3 Chinese · 3 Japanese) */}
            {showLanguagePresets && (
              <div
                className="w-full rounded-2xl border p-3 shadow-sm text-left"
                style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
                data-testid="language-presets-drawer"
              >
                <div
                  className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2.5 border-b"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold" style={{ color: 'var(--ink-primary)' }}>
                      Mẫu bài giảng Ngoại ngữ (3 Anh · 3 Trung · 3 Nhật)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const langTpl = MULTIDISCIPLINE_PROMPT_TEMPLATES.find((t) => t.id === 'language-dialogue');
                        if (langTpl) applyPromptTemplateText(langTpl.template);
                        setShowLanguagePresets(false);
                      }}
                      className="rounded-full border px-2 py-0.5 text-[10px] font-semibold transition hover:opacity-85"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--ink-secondary)',
                        background: 'var(--bg-elevated)',
                      }}
                    >
                      Dùng khung trống
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowLanguagePresets(false)}
                    className="p-1 rounded-lg hover:opacity-75"
                    style={{ color: 'var(--ink-muted)' }}
                    aria-label="Đóng mẫu Ngoại ngữ"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  {LANGUAGE_PROMPT_GROUPS.map((group) => (
                    <div
                      key={group.langId}
                      className="rounded-xl border p-2 flex flex-col gap-1.5"
                      style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                    >
                      <div className="flex items-center gap-1.5 px-1 pb-1">
                        <span
                          className="rounded px-1.5 py-0.5 text-[9.5px] font-extrabold text-white shrink-0"
                          style={{ background: group.accentHex }}
                        >
                          {group.badge}
                        </span>
                        <span className="text-[11px] font-bold" style={{ color: 'var(--ink-primary)' }}>
                          {group.labelVi}
                        </span>
                      </div>
                      {group.presets.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            applyPromptTemplateText(item.prompt);
                            setShowLanguagePresets(false);
                          }}
                          className="text-left rounded-lg border px-2.5 py-2 transition hover:shadow-xs"
                          style={{
                            background: 'var(--bg-surface)',
                            borderColor: 'var(--border-subtle)',
                          }}
                          title={item.prompt}
                        >
                          <div className="text-[11px] font-bold leading-snug" style={{ color: 'var(--ink-primary)' }}>
                            {item.title}
                          </div>
                          <div className="text-[10px] leading-snug mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                            {item.subtitle}
                          </div>
                        </button>
                      ))}
                    </div>
                  ))}
                </div>

                {/* DAU K26 Published CLO Cards — Foreign Languages (English Tourism 7220201 & Chinese 7220204) */}
                <div
                  className="mt-2.5 pt-2.5 border-t"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span
                      className="text-[10.5px] font-bold uppercase tracking-wide"
                      style={{ color: '#B45309' }}
                    >
                      CHUẨN CLO · DAU K26 (Tiếng Anh du lịch 7220201 · Tiếng Trung Quốc 7220204)
                    </span>
                    <span className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                      Bám sát Đề cương đã ban hành K26
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {LANGUAGE_CLO_PRESETS.map((clo) => (
                      <button
                        key={clo.id}
                        type="button"
                        onClick={() => {
                          applyPromptTemplateText(clo.prompt);
                          setShowLanguagePresets(false);
                        }}
                        className="text-left rounded-lg border px-2.5 py-2 transition hover:shadow-xs"
                        style={{
                          background: 'rgba(180, 83, 9, 0.05)',
                          borderColor: 'rgba(180, 83, 9, 0.25)',
                        }}
                        title={clo.prompt}
                      >
                        <div className="flex items-center gap-1.5 mb-0.5 flex-wrap">
                          <span
                            className="rounded px-1.5 py-0.5 text-[9.5px] font-extrabold"
                            style={{ background: '#B45309', color: '#FFFFFF' }}
                          >
                            {clo.courseCode}
                          </span>
                          <span
                            className="text-[9.5px] font-semibold"
                            style={{ color: '#B45309' }}
                          >
                            {clo.programTag}
                          </span>
                        </div>
                        <div className="text-[11px] font-bold leading-snug" style={{ color: 'var(--ink-primary)' }}>
                          {clo.title}
                        </div>
                        <div className="text-[10px] leading-snug mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                          {clo.cloSummary}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Curated IT Prompt Drawer (Mạng · Lập trình/CSDL · AI + Bài giảng CNTT theo chương) */}
            {showItPresets && (() => {
              const itSeriesMatches = seriesList.filter((s) =>
                /(cơ sở dữ liệu|csdl|sql|mạng máy tính|lập trình|cấu trúc dữ liệu|giải thuật|trí tuệ nhân tạo|hệ điều hành|an ninh mạng|cntt|computer|network|database|algorithm|python|java|machine learning|\bai\b)/i.test(
                  s.title,
                ),
              );
              return (
                <div
                  className="w-full rounded-2xl border p-3 shadow-sm text-left"
                  style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
                  data-testid="it-presets-drawer"
                >
                  <div
                    className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2.5 border-b"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold" style={{ color: 'var(--ink-primary)' }}>
                        Mẫu bài giảng Công nghệ thông tin (Mạng · Lập trình · AI & Theo chương)
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const itTpl = MULTIDISCIPLINE_PROMPT_TEMPLATES.find((t) => t.id === 'it-computing');
                          if (itTpl) applyPromptTemplateText(itTpl.template);
                          setShowItPresets(false);
                        }}
                        className="rounded-full border px-2 py-0.5 text-[10px] font-semibold transition hover:opacity-85"
                        style={{
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--ink-secondary)',
                          background: 'var(--bg-elevated)',
                        }}
                      >
                        Dùng khung trống
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowItPresets(false)}
                      className="p-1 rounded-lg hover:opacity-75"
                      style={{ color: 'var(--ink-muted)' }}
                      aria-label="Đóng mẫu Công nghệ thông tin"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* 3-Column IT Single-Topic Presets: Network · Programming/DB · AI */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                    {IT_PROMPT_GROUPS.map((group) => (
                      <div
                        key={group.groupId}
                        className="rounded-xl border p-2 flex flex-col gap-1.5"
                        style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                      >
                        <div className="flex items-center gap-1.5 px-1 pb-1">
                          <span
                            className="rounded px-1.5 py-0.5 text-[9.5px] font-extrabold text-white shrink-0"
                            style={{ background: group.accentHex }}
                          >
                            {group.badge}
                          </span>
                          <span className="text-[11px] font-bold" style={{ color: 'var(--ink-primary)' }}>
                            {group.labelVi}
                          </span>
                        </div>
                        {group.presets.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              applyPromptTemplateText(item.prompt);
                              setShowItPresets(false);
                            }}
                            className="text-left rounded-lg border px-2.5 py-2 transition hover:shadow-xs"
                            style={{
                              background: 'var(--bg-surface)',
                              borderColor: 'var(--border-subtle)',
                            }}
                            title={item.prompt}
                          >
                            <div className="text-[11px] font-bold leading-snug" style={{ color: 'var(--ink-primary)' }}>
                              {item.title}
                            </div>
                            <div className="text-[10px] leading-snug mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                              {item.subtitle}
                            </div>
                          </button>
                        ))}
                      </div>
                    ))}
                  </div>

                  {/* DAU K26 Real CLO-Aligned Presets (sourced from DAU Faculty Copilot) */}
                  <div
                    className="mt-2.5 pt-2.5 border-t flex flex-col gap-2"
                    style={{ borderColor: 'var(--border-subtle)' }}
                    data-testid="dau-it-clo-k26-section"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className="rounded px-1.5 py-0.5 text-[9.5px] font-extrabold text-white shrink-0"
                        style={{ background: '#0F766E' }}
                      >
                        CHUẨN CLO · DAU K26
                      </span>
                      <span className="text-[11px] font-bold" style={{ color: 'var(--ink-primary)' }}>
                        Mẫu bám sát CLO chính thức từ danh mục Trường (CTĐT 7480201 & Tin học cơ bản)
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                      {DAU_IT_CLO_K26_PRESETS.map((clo) => (
                        <button
                          key={clo.id}
                          type="button"
                          onClick={() => {
                            applyPromptTemplateText(clo.prompt);
                            setShowItPresets(false);
                          }}
                          className="text-left rounded-lg border px-2.5 py-2 transition hover:shadow-xs"
                          style={{
                            background: 'var(--bg-elevated)',
                            borderColor: 'var(--border-subtle)',
                          }}
                          title={clo.prompt}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-[9.5px] font-extrabold tracking-wide uppercase" style={{ color: '#0F766E' }}>
                              {clo.courseBadge}
                            </span>
                            <span
                              className="rounded px-1.5 py-0.5 text-[9px] font-bold"
                              style={{ background: 'rgba(15, 118, 110, 0.12)', color: '#0F766E' }}
                            >
                              {clo.bloomBadge}
                            </span>
                          </div>
                          <div className="text-[11px] font-bold leading-snug mt-0.5" style={{ color: 'var(--ink-primary)' }}>
                            {clo.title}
                          </div>
                          <div className="text-[10px] leading-snug mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                            {clo.subtitle}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* IT Chapter-Based PDF Textbook Series (Real PDF Textbooks in PostgreSQL + Quick Upload) */}
                  <div
                    className="mt-2.5 pt-2.5 border-t flex flex-col gap-2"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className="rounded px-1.5 py-0.5 text-[9.5px] font-extrabold text-white shrink-0"
                          style={{ background: '#D97706' }}
                        >
                          PDF THEO CHƯƠNG
                        </span>
                        <span className="text-[11px] font-bold" style={{ color: 'var(--ink-primary)' }}>
                          Giáo trình PDF CNTT có sẵn ({itSeriesMatches.length} cuốn · bấm mở mục lục tách chương)
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSeriesModalOpen(true);
                          setShowItPresets(false);
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-dashed px-2.5 py-0.5 text-[10.5px] font-semibold transition hover:opacity-85"
                        style={{
                          borderColor: 'var(--accent)',
                          color: 'var(--accent)',
                          background: 'var(--bg-elevated)',
                        }}
                        title="Tải lên PDF/Word giáo trình CNTT mới để tự động tách mục lục theo chương"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Nạp thêm PDF giáo trình CNTT</span>
                      </button>
                    </div>

                    {itSeriesMatches.length > 0 ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {itSeriesMatches.map((series) => {
                          const totalSecs = series.chapters.reduce((acc, c) => acc + c.sections.length, 0);
                          const doneSecs = series.chapters.reduce(
                            (acc, c) => acc + c.sections.filter((sec) => sec.status === 'done').length,
                            0,
                          );
                          const chapterPreview = series.chapters
                            .slice(0, 3)
                            .map((c) => c.title)
                            .join(' · ');
                          const badgeColor = /mạng|network/i.test(series.title)
                            ? '#0284C7'
                            : /cấu trúc dữ liệu|giải thuật|python|lập trình/i.test(series.title)
                              ? '#7C3AED'
                              : /trí tuệ nhân tạo|học máy|machine learning|\bai\b/i.test(series.title)
                                ? '#059669'
                                : '#D97706';
                          const shortTag = /mạng|network/i.test(series.title)
                            ? 'PDF · MẠNG MT'
                            : /cấu trúc dữ liệu|giải thuật|python|lập trình/i.test(series.title)
                              ? 'PDF · CTDL & PYTHON'
                              : /trí tuệ nhân tạo|học máy|machine learning|\bai\b/i.test(series.title)
                                ? 'PDF · AI & ML'
                                : 'PDF · CSDL';
                          return (
                            <button
                              key={series.id}
                              type="button"
                              onClick={() => {
                                applySeriesSelection(series);
                                setGroundingMode('strict-source');
                                setSeriesModalOpen(true);
                                setShowItPresets(false);
                              }}
                              className="text-left rounded-xl border px-3 py-2.5 transition hover:shadow-xs flex flex-col gap-1"
                              style={{
                                background: 'var(--bg-elevated)',
                                borderColor: 'var(--border-subtle)',
                              }}
                              title="Bấm để chọn chương/tập và soạn bài giảng bám sát 100% giáo trình PDF gốc"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className="rounded px-1.5 py-0.5 text-[9px] font-extrabold text-white shrink-0"
                                  style={{ background: badgeColor }}
                                >
                                  {shortTag}
                                </span>
                                <span
                                  className="text-[10px] font-bold shrink-0"
                                  style={{ color: '#0F766E' }}
                                >
                                  {series.chapters.length} chương · {doneSecs}/{totalSecs} tập
                                </span>
                              </div>
                              <div
                                className="text-[11.5px] font-bold leading-snug"
                                style={{ color: 'var(--ink-primary)' }}
                              >
                                {series.title}
                              </div>
                              <div
                                className="text-[10px] leading-snug line-clamp-1"
                                style={{ color: 'var(--ink-muted)' }}
                              >
                                {chapterPreview}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                        {IT_CHAPTER_PRESETS.map((ch) => (
                          <button
                            key={ch.id}
                            type="button"
                            onClick={() => {
                              applyPromptTemplateText(ch.prompt);
                              setShowItPresets(false);
                            }}
                            className="text-left rounded-lg border px-2.5 py-2 transition hover:shadow-xs"
                            style={{
                              background: 'var(--bg-elevated)',
                              borderColor: 'var(--border-subtle)',
                            }}
                            title={ch.prompt}
                          >
                            <div className="flex items-center gap-1.5 mb-0.5">
                              <span
                                className="rounded px-1.5 py-0.5 text-[9px] font-bold"
                                style={{
                                  background: 'rgba(217, 119, 6, 0.14)',
                                  color: '#B45309',
                                }}
                              >
                                {ch.chapterBadge}
                              </span>
                            </div>
                            <div className="text-[11px] font-bold leading-snug" style={{ color: 'var(--ink-primary)' }}>
                              {ch.title}
                            </div>
                            <div className="text-[10px] leading-snug mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                              {ch.subtitle}
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Curated Economics & Business Prompt Drawer (Kế toán · QTKD · Tài chính – NH · Logistics + Theo chương) */}
            {showEconPresets && (() => {
              const econSeriesMatches = seriesList.filter(
                (s) =>
                  !/(tiếng anh|tiếng trung|tiếng nhật|english|chinese|japanese|ngoại ngữ)/i.test(s.title) &&
                  /(kinh tế|kế toán|kiểm toán|quản trị kinh doanh|qtkd|tài chính|ngân hàng|tiền tệ|chứng khoán|marketing|logistics|chuỗi cung ứng|supply chain|incoterms|accounting|finance|economics|business)/i.test(
                    s.title,
                  ),
              );
              return (
                <div
                  className="w-full rounded-2xl border p-3 shadow-sm text-left"
                  style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
                  data-testid="econ-presets-drawer"
                >
                  <div
                    className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2.5 border-b"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold" style={{ color: 'var(--ink-primary)' }}>
                        Mẫu bài giảng Khối ngành Kinh tế (Kế toán · QTKD · Tài chính – NH · Logistics)
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const econTpl = MULTIDISCIPLINE_PROMPT_TEMPLATES.find((t) => t.id === 'econ-business');
                          if (econTpl) applyPromptTemplateText(econTpl.template);
                          setShowEconPresets(false);
                        }}
                        className="rounded-full border px-2 py-0.5 text-[10px] font-semibold transition hover:opacity-85"
                        style={{
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--ink-secondary)',
                          background: 'var(--bg-elevated)',
                        }}
                      >
                        Dùng khung trống
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowEconPresets(false)}
                      className="p-1 rounded-lg hover:opacity-75"
                      style={{ color: 'var(--ink-muted)' }}
                      aria-label="Đóng mẫu Khối ngành Kinh tế"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* 4-Column Economics Presets: Kế toán · QTKD · Tài chính – Ngân hàng · Logistics & SCM */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    {ECON_PROMPT_GROUPS.map((group) => (
                      <div
                        key={group.groupId}
                        className="rounded-xl border p-2 flex flex-col gap-1.5"
                        style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                      >
                        <div className="flex items-center gap-1.5 px-1 pb-1">
                          <span
                            className="rounded px-1.5 py-0.5 text-[9.5px] font-extrabold text-white shrink-0"
                            style={{ background: group.accentHex }}
                          >
                            {group.badge}
                          </span>
                          <span className="text-[11px] font-bold" style={{ color: 'var(--ink-primary)' }}>
                            {group.labelVi}
                          </span>
                        </div>
                        {group.presets.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              applyPromptTemplateText(item.prompt);
                              setShowEconPresets(false);
                            }}
                            className="text-left rounded-lg border px-2.5 py-2 transition hover:shadow-xs"
                            style={{
                              background: 'var(--bg-surface)',
                              borderColor: 'var(--border-subtle)',
                            }}
                            title={item.prompt}
                          >
                            <div className="text-[11px] font-bold leading-snug" style={{ color: 'var(--ink-primary)' }}>
                              {item.title}
                            </div>
                            <div className="text-[10px] leading-snug mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                              {item.subtitle}
                            </div>
                          </button>
                        ))}
                      </div>
                    ))}
                  </div>

                  {/* Economics Chapter-Based PDF Textbook Series + Ready Chapter Prompts */}
                  <div
                    className="mt-2.5 pt-2.5 border-t flex flex-col gap-2"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className="rounded px-1.5 py-0.5 text-[9.5px] font-extrabold text-white shrink-0"
                          style={{ background: '#0D9488' }}
                        >
                          THEO CHƯƠNG
                        </span>
                        <span className="text-[11px] font-bold" style={{ color: 'var(--ink-primary)' }}>
                          {econSeriesMatches.length > 0
                            ? `Giáo trình PDF Kinh tế có sẵn (${econSeriesMatches.length} cuốn · bấm mở mục lục tách chương)`
                            : 'Bài giảng mẫu theo Chương giáo trình (4 chuyên ngành · hoặc nạp PDF giáo trình của trường)'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSeriesModalOpen(true);
                          setShowEconPresets(false);
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-dashed px-2.5 py-0.5 text-[10.5px] font-semibold transition hover:opacity-85"
                        style={{
                          borderColor: 'var(--accent)',
                          color: 'var(--accent)',
                          background: 'var(--bg-elevated)',
                        }}
                        title="Tải lên PDF/Word giáo trình Kế toán, QTKD, Tài chính – Ngân hàng hoặc Logistics để tự động tách mục lục theo chương"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Nạp PDF giáo trình Kinh tế</span>
                      </button>
                    </div>

                    {econSeriesMatches.length > 0 ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {econSeriesMatches.map((series) => {
                          const totalSecs = series.chapters.reduce((acc, c) => acc + c.sections.length, 0);
                          const doneSecs = series.chapters.reduce(
                            (acc, c) => acc + c.sections.filter((sec) => sec.status === 'done').length,
                            0,
                          );
                          const chapterPreview = series.chapters
                            .slice(0, 3)
                            .map((c) => c.title)
                            .join(' · ');
                          const badgeColor = /kế toán|kiểm toán|accounting/i.test(series.title)
                            ? '#0D9488'
                            : /quản trị kinh doanh|qtkd|marketing|business/i.test(series.title)
                              ? '#D97706'
                              : /logistics|chuỗi cung ứng|supply chain|incoterms/i.test(series.title)
                                ? '#7C3AED'
                                : '#2563EB';
                          const shortTag = /kế toán|kiểm toán|accounting/i.test(series.title)
                            ? 'PDF · KẾ TOÁN'
                            : /quản trị kinh doanh|qtkd|marketing|business/i.test(series.title)
                              ? 'PDF · QTKD'
                              : /logistics|chuỗi cung ứng|supply chain|incoterms/i.test(series.title)
                                ? 'PDF · LOGISTICS'
                                : 'PDF · TÀI CHÍNH – NH';
                          return (
                            <button
                              key={series.id}
                              type="button"
                              onClick={() => {
                                applySeriesSelection(series);
                                setGroundingMode('strict-source');
                                setSeriesModalOpen(true);
                                setShowEconPresets(false);
                              }}
                              className="text-left rounded-xl border px-3 py-2.5 transition hover:shadow-xs flex flex-col gap-1"
                              style={{
                                background: 'var(--bg-elevated)',
                                borderColor: 'var(--border-subtle)',
                              }}
                              title="Bấm để chọn chương/tập và soạn bài giảng bám sát 100% giáo trình PDF gốc"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className="rounded px-1.5 py-0.5 text-[9px] font-extrabold text-white shrink-0"
                                  style={{ background: badgeColor }}
                                >
                                  {shortTag}
                                </span>
                                <span
                                  className="text-[10px] font-bold shrink-0"
                                  style={{ color: '#0F766E' }}
                                >
                                  {series.chapters.length} chương · {doneSecs}/{totalSecs} tập
                                </span>
                              </div>
                              <div
                                className="text-[11.5px] font-bold leading-snug"
                                style={{ color: 'var(--ink-primary)' }}
                              >
                                {series.title}
                              </div>
                              <div
                                className="text-[10px] leading-snug line-clamp-1"
                                style={{ color: 'var(--ink-muted)' }}
                              >
                                {chapterPreview}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2">
                        {ECON_CHAPTER_PRESETS.map((ch) => (
                          <button
                            key={ch.id}
                            type="button"
                            onClick={() => {
                              applyPromptTemplateText(ch.prompt);
                              setShowEconPresets(false);
                            }}
                            className="text-left rounded-lg border px-2.5 py-2 transition hover:shadow-xs"
                            style={{
                              background: 'var(--bg-elevated)',
                              borderColor: 'var(--border-subtle)',
                            }}
                            title={ch.prompt}
                          >
                            <div className="flex items-center gap-1.5 mb-0.5">
                              <span
                                className="rounded px-1.5 py-0.5 text-[9px] font-bold"
                                style={{
                                  background: 'rgba(13, 148, 136, 0.14)',
                                  color: '#0F766E',
                                }}
                              >
                                {ch.chapterBadge}
                              </span>
                            </div>
                            <div className="text-[11px] font-bold leading-snug" style={{ color: 'var(--ink-primary)' }}>
                              {ch.title}
                            </div>
                            <div className="text-[10px] leading-snug mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                              {ch.subtitle}
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* DAU K26 Published CLO Cards — Economics / Accounting / Finance / Logistics */}
                  <div
                    className="mt-2.5 pt-2.5 border-t"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span
                        className="text-[10.5px] font-bold uppercase tracking-wide"
                        style={{ color: '#0F766E' }}
                      >
                        CHUẨN CLO · DAU K26 (Kế toán 7340301 · Tài chính - NH 7340201 · Logistics 7510605)
                      </span>
                      <span className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                        Bám sát Đề cương đã ban hành K26
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                      {ECON_CLO_PRESETS.map((clo) => (
                        <button
                          key={clo.id}
                          type="button"
                          onClick={() => {
                            applyPromptTemplateText(clo.prompt);
                            setShowEconPresets(false);
                          }}
                          className="text-left rounded-lg border px-2.5 py-2 transition hover:shadow-xs"
                          style={{
                            background: 'rgba(13, 148, 136, 0.05)',
                            borderColor: 'rgba(13, 148, 136, 0.25)',
                          }}
                          title={clo.prompt}
                        >
                          <div className="flex items-center gap-1.5 mb-0.5 flex-wrap">
                            <span
                              className="rounded px-1.5 py-0.5 text-[9.5px] font-extrabold"
                              style={{ background: '#0F766E', color: '#FFFFFF' }}
                            >
                              {clo.courseCode}
                            </span>
                            <span
                              className="text-[9.5px] font-semibold"
                              style={{ color: '#0F766E' }}
                            >
                              {clo.programTag}
                            </span>
                          </div>
                          <div className="text-[11px] font-bold leading-snug" style={{ color: 'var(--ink-primary)' }}>
                            {clo.title}
                          </div>
                          <div className="text-[10px] leading-snug mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                            {clo.cloSummary}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Curated Architecture · Interior · Graphic Design Prompt Drawer (9 presets + 3 chapter templates) */}
            {showArchDesignPresets && (() => {
              const archDesignSeriesMatches = seriesList.filter(
                (s) =>
                  /(kiến trúc|nội thất|đồ họa|thiết kế|typography|architecture|interior|graphic design|quy hoạch|cảnh quan)/i.test(
                    s.title,
                  ) && !/(tiếng anh|tiếng trung|tiếng nhật|english|chinese|japanese)/i.test(s.title),
              );
              return (
                <div
                  className="w-full rounded-2xl border p-3 shadow-sm text-left"
                  style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
                  data-testid="arch-design-presets-drawer"
                >
                  <div
                    className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2.5 border-b"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold" style={{ color: 'var(--ink-primary)' }}>
                        Mẫu bài giảng Kiến trúc · Nội thất · Thiết kế Đồ họa (3 KT · 3 NT · 3 ĐH)
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const tpl = MULTIDISCIPLINE_PROMPT_TEMPLATES.find((t) => t.id === 'arch-interior-design');
                          if (tpl) applyPromptTemplateText(tpl.template);
                          setShowArchDesignPresets(false);
                        }}
                        className="rounded-full border px-2 py-0.5 text-[10px] font-semibold transition hover:opacity-85"
                        style={{
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--ink-secondary)',
                          background: 'var(--bg-elevated)',
                        }}
                      >
                        Dùng khung trống
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowArchDesignPresets(false)}
                      className="p-1 rounded-lg hover:opacity-75"
                      style={{ color: 'var(--ink-muted)' }}
                      aria-label="Đóng mẫu Kiến trúc – Nội thất – Đồ họa"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* 3-Column Presets: Kiến trúc · Thiết kế Nội thất · Thiết kế Đồ họa */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                    {ARCH_DESIGN_PROMPT_GROUPS.map((group) => (
                      <div
                        key={group.groupId}
                        className="rounded-xl border p-2 flex flex-col gap-1.5"
                        style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                      >
                        <div className="flex items-center gap-1.5 px-1 pb-1">
                          <span
                            className="rounded px-1.5 py-0.5 text-[9.5px] font-extrabold text-white shrink-0"
                            style={{ background: group.accentHex }}
                          >
                            {group.badge}
                          </span>
                          <span className="text-[11px] font-bold" style={{ color: 'var(--ink-primary)' }}>
                            {group.labelVi}
                          </span>
                        </div>
                        {group.presets.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              applyPromptTemplateText(item.prompt);
                              setShowArchDesignPresets(false);
                            }}
                            className="text-left rounded-lg border px-2.5 py-2 transition hover:shadow-xs"
                            style={{
                              background: 'var(--bg-surface)',
                              borderColor: 'var(--border-subtle)',
                            }}
                            title={item.prompt}
                          >
                            <div className="text-[11px] font-bold leading-snug" style={{ color: 'var(--ink-primary)' }}>
                              {item.title}
                            </div>
                            <div className="text-[10px] leading-snug mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                              {item.subtitle}
                            </div>
                          </button>
                        ))}
                      </div>
                    ))}
                  </div>

                  {/* DAU K26 Real CLO-Aligned Architecture Presets (CTĐT 7580101) */}
                  <div
                    className="mt-2.5 pt-2.5 border-t flex flex-col gap-2"
                    style={{ borderColor: 'var(--border-subtle)' }}
                    data-testid="dau-arch-clo-k26-section"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className="rounded px-1.5 py-0.5 text-[9.5px] font-extrabold text-white shrink-0"
                        style={{ background: '#0F766E' }}
                      >
                        CHUẨN CLO · DAU K26
                      </span>
                      <span className="text-[11px] font-bold" style={{ color: 'var(--ink-primary)' }}>
                        Mẫu bám sát CLO chính thức ngành Kiến trúc (CTĐT 7580101 · K26)
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                      {DAU_ARCH_CLO_K26_PRESETS.map((clo) => (
                        <button
                          key={clo.id}
                          type="button"
                          onClick={() => {
                            applyPromptTemplateText(clo.prompt);
                            setShowArchDesignPresets(false);
                          }}
                          className="text-left rounded-lg border px-2.5 py-2 transition hover:shadow-xs"
                          style={{
                            background: 'var(--bg-elevated)',
                            borderColor: 'var(--border-subtle)',
                          }}
                          title={clo.prompt}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-[9.5px] font-extrabold tracking-wide uppercase" style={{ color: '#0F766E' }}>
                              {clo.courseBadge}
                            </span>
                            <span
                              className="rounded px-1.5 py-0.5 text-[9px] font-bold"
                              style={{ background: 'rgba(15, 118, 110, 0.12)', color: '#0F766E' }}
                            >
                              {clo.bloomBadge}
                            </span>
                          </div>
                          <div className="text-[11px] font-bold leading-snug mt-0.5" style={{ color: 'var(--ink-primary)' }}>
                            {clo.title}
                          </div>
                          <div className="text-[10px] leading-snug mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                            {clo.subtitle}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Chapter-Based PDF Series + Ready Chapter Prompts */}
                  <div
                    className="mt-2.5 pt-2.5 border-t flex flex-col gap-2"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className="rounded px-1.5 py-0.5 text-[9.5px] font-extrabold text-white shrink-0"
                          style={{ background: '#0F766E' }}
                        >
                          THEO CHƯƠNG
                        </span>
                        <span className="text-[11px] font-bold" style={{ color: 'var(--ink-primary)' }}>
                          {archDesignSeriesMatches.length > 0
                            ? `Giáo trình PDF Kiến trúc – Thiết kế có sẵn (${archDesignSeriesMatches.length} cuốn)`
                            : 'Bài giảng mẫu theo Chương giáo trình (Kiến trúc · Nội thất · Đồ họa — hoặc nạp PDF giáo trình)'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSeriesModalOpen(true);
                          setShowArchDesignPresets(false);
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-dashed px-2.5 py-0.5 text-[10.5px] font-semibold transition hover:opacity-85"
                        style={{
                          borderColor: 'var(--accent)',
                          color: 'var(--accent)',
                          background: 'var(--bg-elevated)',
                        }}
                        title="Tải lên PDF/Word giáo trình Kiến trúc, Nội thất hoặc Thiết kế Đồ họa để tự động tách mục lục theo chương"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Nạp PDF giáo trình mới</span>
                      </button>
                    </div>

                    {archDesignSeriesMatches.length > 0 ? (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                        {archDesignSeriesMatches.map((series) => {
                          const totalSecs = series.chapters.reduce((acc, c) => acc + c.sections.length, 0);
                          const doneSecs = series.chapters.reduce(
                            (acc, c) => acc + c.sections.filter((sec) => sec.status === 'done').length,
                            0,
                          );
                          return (
                            <button
                              key={series.id}
                              type="button"
                              onClick={() => {
                                applySeriesSelection(series);
                                setGroundingMode('strict-source');
                                setSeriesModalOpen(true);
                                setShowArchDesignPresets(false);
                              }}
                              className="text-left rounded-xl border px-3 py-2.5 transition hover:shadow-xs flex flex-col gap-1"
                              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className="rounded px-1.5 py-0.5 text-[9px] font-extrabold text-white"
                                  style={{ background: '#0F766E' }}
                                >
                                  PDF GIÁO TRÌNH
                                </span>
                                <span className="text-[10px] font-bold" style={{ color: '#0F766E' }}>
                                  {series.chapters.length} chương · {doneSecs}/{totalSecs} tập
                                </span>
                              </div>
                              <div className="text-[11.5px] font-bold leading-snug" style={{ color: 'var(--ink-primary)' }}>
                                {series.title}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                        {ARCH_DESIGN_CHAPTER_PRESETS.map((ch) => (
                          <button
                            key={ch.id}
                            type="button"
                            onClick={() => {
                              applyPromptTemplateText(ch.prompt);
                              setShowArchDesignPresets(false);
                            }}
                            className="text-left rounded-lg border px-2.5 py-2 transition hover:shadow-xs"
                            style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                            title={ch.prompt}
                          >
                            <div className="flex items-center gap-1.5 mb-0.5">
                              <span
                                className="rounded px-1.5 py-0.5 text-[9px] font-bold"
                                style={{ background: 'rgba(15, 118, 110, 0.14)', color: '#0F766E' }}
                              >
                                {ch.chapterBadge}
                              </span>
                            </div>
                            <div className="text-[11px] font-bold leading-snug" style={{ color: 'var(--ink-primary)' }}>
                              {ch.title}
                            </div>
                            <div className="text-[10px] leading-snug mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                              {ch.subtitle}
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Curated Electrical · Civil/Bridge · Tourism/Hospitality Prompt Drawer (9 presets + 3 chapter templates) */}
            {showEngCivilTourismPresets && (() => {
              const ectSeriesMatches = seriesList.filter(
                (s) =>
                  /(điện|điện tử|tự động hóa|xây dựng|cầu đường|kết cấu|bê tông|thủy lực|du lịch|khách sạn|lữ hành|electrical|electronics|civil|structural|tourism|hospitality)/i.test(
                    s.title,
                  ) && !/(tiếng anh|tiếng trung|tiếng nhật|english|chinese|japanese)/i.test(s.title),
              );
              return (
                <div
                  className="w-full rounded-2xl border p-3 shadow-sm text-left"
                  style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
                  data-testid="eng-civil-tourism-presets-drawer"
                >
                  <div
                    className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2.5 border-b"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold" style={{ color: 'var(--ink-primary)' }}>
                        Mẫu bài giảng Điện – Điện tử · Xây dựng – Cầu đường · Du lịch (3 ĐĐT · 3 XD · 3 DL)
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const tpl = MULTIDISCIPLINE_PROMPT_TEMPLATES.find((t) => t.id === 'eng-civil-tourism');
                          if (tpl) applyPromptTemplateText(tpl.template);
                          setShowEngCivilTourismPresets(false);
                        }}
                        className="rounded-full border px-2 py-0.5 text-[10px] font-semibold transition hover:opacity-85"
                        style={{
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--ink-secondary)',
                          background: 'var(--bg-elevated)',
                        }}
                      >
                        Dùng khung trống
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowEngCivilTourismPresets(false)}
                      className="p-1 rounded-lg hover:opacity-75"
                      style={{ color: 'var(--ink-muted)' }}
                      aria-label="Đóng mẫu Điện – Xây dựng – Du lịch"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* 3-Column Presets: Điện – Điện tử · Xây dựng – Cầu đường · Du lịch – Khách sạn */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                    {ENG_CIVIL_TOURISM_PROMPT_GROUPS.map((group) => (
                      <div
                        key={group.groupId}
                        className="rounded-xl border p-2 flex flex-col gap-1.5"
                        style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                      >
                        <div className="flex items-center gap-1.5 px-1 pb-1">
                          <span
                            className="rounded px-1.5 py-0.5 text-[9.5px] font-extrabold text-white shrink-0"
                            style={{ background: group.accentHex }}
                          >
                            {group.badge}
                          </span>
                          <span className="text-[11px] font-bold" style={{ color: 'var(--ink-primary)' }}>
                            {group.labelVi}
                          </span>
                        </div>
                        {group.presets.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              applyPromptTemplateText(item.prompt);
                              setShowEngCivilTourismPresets(false);
                            }}
                            className="text-left rounded-lg border px-2.5 py-2 transition hover:shadow-xs"
                            style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                            title={item.prompt}
                          >
                            <div className="text-[11px] font-bold leading-snug" style={{ color: 'var(--ink-primary)' }}>
                              {item.title}
                            </div>
                            <div className="text-[10px] leading-snug mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                              {item.subtitle}
                            </div>
                          </button>
                        ))}
                      </div>
                    ))}
                  </div>

                  {/* Chapter-Based PDF Series + Ready Chapter Prompts */}
                  <div
                    className="mt-2.5 pt-2.5 border-t flex flex-col gap-2"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className="rounded px-1.5 py-0.5 text-[9.5px] font-extrabold text-white shrink-0"
                          style={{ background: '#0284C7' }}
                        >
                          THEO CHƯƠNG
                        </span>
                        <span className="text-[11px] font-bold" style={{ color: 'var(--ink-primary)' }}>
                          {ectSeriesMatches.length > 0
                            ? `Giáo trình PDF Điện – Xây dựng – Du lịch có sẵn (${ectSeriesMatches.length} cuốn)`
                            : 'Bài giảng mẫu theo Chương giáo trình (Điện – Điện tử · Xây dựng · Du lịch — hoặc nạp PDF)'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSeriesModalOpen(true);
                          setShowEngCivilTourismPresets(false);
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-dashed px-2.5 py-0.5 text-[10.5px] font-semibold transition hover:opacity-85"
                        style={{
                          borderColor: 'var(--accent)',
                          color: 'var(--accent)',
                          background: 'var(--bg-elevated)',
                        }}
                        title="Tải lên PDF/Word giáo trình Điện – Điện tử, Xây dựng – Cầu đường hoặc Du lịch để tự động tách mục lục theo chương"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Nạp PDF giáo trình mới</span>
                      </button>
                    </div>

                    {ectSeriesMatches.length > 0 ? (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                        {ectSeriesMatches.map((series) => {
                          const totalSecs = series.chapters.reduce((acc, c) => acc + c.sections.length, 0);
                          const doneSecs = series.chapters.reduce(
                            (acc, c) => acc + c.sections.filter((sec) => sec.status === 'done').length,
                            0,
                          );
                          return (
                            <button
                              key={series.id}
                              type="button"
                              onClick={() => {
                                applySeriesSelection(series);
                                setGroundingMode('strict-source');
                                setSeriesModalOpen(true);
                                setShowEngCivilTourismPresets(false);
                              }}
                              className="text-left rounded-xl border px-3 py-2.5 transition hover:shadow-xs flex flex-col gap-1"
                              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className="rounded px-1.5 py-0.5 text-[9px] font-extrabold text-white"
                                  style={{ background: '#0284C7' }}
                                >
                                  PDF GIÁO TRÌNH
                                </span>
                                <span className="text-[10px] font-bold" style={{ color: '#0284C7' }}>
                                  {series.chapters.length} chương · {doneSecs}/{totalSecs} tập
                                </span>
                              </div>
                              <div className="text-[11.5px] font-bold leading-snug" style={{ color: 'var(--ink-primary)' }}>
                                {series.title}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                        {ENG_CIVIL_TOURISM_CHAPTER_PRESETS.map((ch) => (
                          <button
                            key={ch.id}
                            type="button"
                            onClick={() => {
                              applyPromptTemplateText(ch.prompt);
                              setShowEngCivilTourismPresets(false);
                            }}
                            className="text-left rounded-lg border px-2.5 py-2 transition hover:shadow-xs"
                            style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                            title={ch.prompt}
                          >
                            <div className="flex items-center gap-1.5 mb-0.5">
                              <span
                                className="rounded px-1.5 py-0.5 text-[9px] font-bold"
                                style={{ background: 'rgba(2, 132, 199, 0.14)', color: '#0369A1' }}
                              >
                                {ch.chapterBadge}
                              </span>
                            </div>
                            <div className="text-[11px] font-bold leading-snug" style={{ color: 'var(--ink-primary)' }}>
                              {ch.title}
                            </div>
                            <div className="text-[10px] leading-snug mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                              {ch.subtitle}
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* DAU K26 Published CLO Cards — Civil / Electrical / Tourism */}
                  <div
                    className="mt-2.5 pt-2.5 border-t"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span
                        className="text-[10.5px] font-bold uppercase tracking-wide"
                        style={{ color: '#0369A1' }}
                      >
                        CHUẨN CLO · DAU K26 (Xây dựng 7580201 · Cầu đường 7580205 · Điện-ĐT 7510301 · Du lịch 7810103)
                      </span>
                      <span className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                        Bám sát Đề cương đã ban hành K26
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2">
                      {ENG_CIVIL_TOURISM_CLO_PRESETS.map((clo) => (
                        <button
                          key={clo.id}
                          type="button"
                          onClick={() => {
                            applyPromptTemplateText(clo.prompt);
                            setShowEngCivilTourismPresets(false);
                          }}
                          className="text-left rounded-lg border px-2.5 py-2 transition hover:shadow-xs"
                          style={{
                            background: 'rgba(2, 132, 199, 0.05)',
                            borderColor: 'rgba(2, 132, 199, 0.25)',
                          }}
                          title={clo.prompt}
                        >
                          <div className="flex items-center gap-1.5 mb-0.5 flex-wrap">
                            <span
                              className="rounded px-1.5 py-0.5 text-[9.5px] font-extrabold"
                              style={{ background: '#0369A1', color: '#FFFFFF' }}
                            >
                              {clo.courseCode}
                            </span>
                            <span
                              className="text-[9.5px] font-semibold"
                              style={{ color: '#0369A1' }}
                            >
                              {clo.programTag}
                            </span>
                          </div>
                          <div className="text-[11px] font-bold leading-snug" style={{ color: 'var(--ink-primary)' }}>
                            {clo.title}
                          </div>
                          <div className="text-[10px] leading-snug mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                            {clo.cloSummary}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })()}

            {savingTemplateOpen && (
              <div
                className="flex flex-wrap items-center gap-1.5 rounded-2xl border px-3 py-1.5 shadow-sm w-full max-w-md"
                style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent)' }}
              >
                <Bookmark className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                <input
                  type="text"
                  value={newTemplateName}
                  onChange={(e) => setNewTemplateName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSaveCurrentPromptTemplate();
                    } else if (e.key === 'Escape') {
                      setSavingTemplateOpen(false);
                    }
                  }}
                  placeholder="Đặt tên mẫu (VD: Giảng chậm + Ví dụ thực tế)..."
                  className="bg-transparent text-xs outline-none flex-1 min-w-[150px]"
                  style={{ color: 'var(--ink-primary)' }}
                  autoFocus
                />
                <button
                  type="button"
                  onClick={handleSaveCurrentPromptTemplate}
                  disabled={!newTemplateName.trim()}
                  className="rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white disabled:opacity-45"
                  style={{ background: 'var(--accent)' }}
                >
                  Lưu
                </button>
                <button
                  type="button"
                  onClick={() => setSavingTemplateOpen(false)}
                  className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  Hủy
                </button>
              </div>
            )}
          </div>
        )}

        {/* Clean Minimalist Live Pipeline Card */}
        {creating && (
          <div className="w-full mt-3.5">
            <GenerationPipelineStage
              active={creating}
              mode={auto3dH5 ? 'full-3d-video' : 'storyboard'}
              topic={prompt.trim() || assets[0]?.name || 'Phân tích ảnh & mô phỏng 3D'}
              domain={domain}
              modelName={modelName}
              themeId={themeId}
              bilingual={subtitleMode !== 'vi'}
              liveProgress={liveProgress}
            />
          </div>
        )}
      </section>

      {/* BOTTOM SECTION — ISOLATED, PAGINATED (9/PAGE) TEACHER VIDEO LIBRARY (ZERO FLICKER WHILE TYPING!) */}
      <HomeVideoLibrary
        projects={projects}
        creatingProjectId={creatingProjectId}
        creating={creating}
        onRefreshProjects={onRefreshProjects ? stableRefreshProjects : undefined}
        onPreviewProject={openHtmlPreviewModal}
        onOpenProject={stableOpenProject}
        onDeleteProject={stableDeleteProject}
      />

      {/* POPUP HTML5 VIDEO PLAYER MODAL — Centered Bottom Close + Share Link + True Edge-to-Edge Mobile Fullscreen */}
      {previewProject && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Xem bài giảng HTML5: ${previewProject.title}`}
          onClick={() => {
            if (!previewFullscreen) closeHtmlPreviewModal();
          }}
          className={
            previewFullscreen
              ? 'fixed inset-0 z-50 flex flex-col items-center justify-center p-0 bg-black'
              : 'fixed inset-0 z-50 flex flex-col items-center justify-center p-2 sm:p-5 gap-2.5 sm:gap-3 bg-slate-950/88 backdrop-blur-md'
          }
        >
          {/* Floating Share Copied Toast */}
          {shareCopiedToast && (
            <div
              role="status"
              onClick={(e) => e.stopPropagation()}
              className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] inline-flex items-center gap-2 rounded-full bg-emerald-500/95 text-slate-950 px-4 py-1.5 text-xs font-bold shadow-xl shadow-emerald-950/50 backdrop-blur-md animate-fade-in"
            >
              <Check className="w-3.5 h-3.5 stroke-[2.75]" />
              <span>{shareCopiedToast}</span>
            </div>
          )}

          {/* Embedded Standalone Interactive HTML5 LMS Player */}
          <div
            onClick={(e) => e.stopPropagation()}
            className={
              previewFullscreen
                ? 'relative w-full h-[100dvh] rounded-none border-0 overflow-hidden bg-black'
                : 'relative w-full max-w-6xl h-[calc(100dvh-74px)] sm:h-[calc(100dvh-96px)] rounded-xl sm:rounded-2xl border overflow-hidden shadow-2xl bg-[#070B14]'
            }
            style={previewFullscreen ? undefined : { borderColor: 'rgba(255, 255, 255, 0.14)' }}
          >
            {previewLoading && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 text-slate-300">
                <Loader2 className="w-7 h-7 animate-spin" style={{ color: 'var(--accent)' }} />
                <span className="text-xs font-semibold">Đang nạp trình phát bài giảng HTML5...</span>
              </div>
            )}
            {previewError && !previewLoading && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
                <div className="text-sm font-bold text-rose-400">{previewError}</div>
                <button
                  type="button"
                  onClick={closeHtmlPreviewModal}
                  className="rounded-full px-5 py-2 text-xs font-bold text-white bg-white/15 hover:bg-white/25 border border-white/20"
                >
                  Đóng
                </button>
              </div>
            )}
            {previewHtml && !previewLoading && (
              <iframe
                ref={previewIframeRef}
                title={previewProject.title}
                srcDoc={previewHtml}
                sandbox="allow-scripts"
                allow="autoplay; fullscreen; clipboard-write"
                className="w-full h-full border-0 block"
              />
            )}
          </div>

          {/* Centered Close Button Directly Below Video (Hidden in Fullscreen) */}
          {!previewFullscreen && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex items-center justify-center shrink-0"
            >
              <button
                type="button"
                onClick={closeHtmlPreviewModal}
                aria-label="Đóng trình phát video"
                title="Đóng (Esc)"
                className="inline-flex items-center justify-center gap-1.5 h-9 px-7 rounded-full bg-white/12 hover:bg-white/22 active:scale-95 text-slate-100 hover:text-white border border-white/22 text-xs sm:text-sm font-semibold shadow-lg backdrop-blur-md transition-all cursor-pointer"
              >
                <X className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Đóng</span>
              </button>
            </div>
          )}
        </div>
      )}
    </main>
  );
}
