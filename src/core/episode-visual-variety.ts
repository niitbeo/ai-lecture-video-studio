import {representationDirective} from './learning-representation';
import {asksForFreeBody,selectSubjectModels,subjectModels} from './subject-models';
import { lessonToolPolicy } from './lesson-tool-policy';
import {STEP_TOPIC} from './step-response-source';
import {supportsBodeModel} from './bode-source';
import {DIGITAL_TIMING_TOPIC} from './wave-timing-source';
import {classifyPhysicalVsConceptualTopic} from './physical-topic-router';
import {visualRequirement} from './visual-semantics';
import {lessonProgram} from './lesson-program';
import { teachingSceneContent, hasCadFileModel, namedSortAlgorithm, hasExplicitSurfaceEquation, planTeachingDesign, subjectEngineAllowed, isPrecisionSubjectEngine, observeTeachingOutput, type TeachingDesign } from './teaching-design';
import { fingerprintH5Composition, compositionSimilarity, continuitySource, continuityGroup, teachingPurpose, type CompositionFingerprint } from './visual-composition';
import type { SceneDslTemplateId } from '@/core/scene-dsl-compiler';
import {
  canonicalPackEngine,
  isEngineAllowedInPack,
  resolveDomainSkillPack,
  resolveSameFamilyFallback,
  type DomainPackId,
} from '@/core/skill-packs';
import {
  CONCRETE_TITLE_MOTION_PRESETS,
  type BeatSimulationFamily,
  type BeatStageShell,
  type CinematicSceneArchetype,
  type ProOpeningPreset,
  type VideoBeat,
} from '@/core/video-dsl';

export type VisualStagingId =
  | 'center-hero-diagram'
  | 'top-pipeline-bottom-trace'
  | 'visual-left-notes-right'
  | 'concept-left-sim-right'
  | 'split-contrast-arena'
  | 'nested-layers-cutaway'
  | 'live-state-dashboard'
  | 'editorial-synthesis-grid';

export interface SimulationFamilySpec {
  id: BeatSimulationFamily;
  labelVi: string;
  defaultShell: BeatStageShell;
  /** Primary offline engines/methods to inject as Just-In-Time Micro-Recipes for this family */
  recommendedTools: string[];
  directiveVi: string;
}

export const SIMULATION_FAMILIES: Record<BeatSimulationFamily, SimulationFamilySpec> = {
  'physical-metaphor': {
    id: 'physical-metaphor',
    labelVi: 'Ẩn dụ trực quan & Cơ chế sống (Đồng hồ/Cán cân/Lăng kính SVG động, hoặc Lắp ráp 3D cho cơ khí)',
    defaultShell: 'sim-right-notes-left',
    recommendedTools: ['MetaphorViz.balanceScale', 'MetaphorViz.prismFilter', 'MetaphorViz.xrayDiff', 'MetaphorViz.anchorDrift', 'Cad3DViz.assemble', 'ThreeViz.customAssembly', 'SimViz.cutawayLine', 'SimViz.flowField'],
    directiveVi:
      'HỌ MÔ PHỎNG [ẨN DỤ TRỰC QUAN & CƠ CHẾ SỐNG]: Tự do vẽ sân khấu `<svg viewBox="...">` + GSAP mô phỏng đúng vật thể/ẩn dụ đặc trưng của bài học (VD: đồng hồ đếm ngược, pin năng lượng, nhiệt kế, phễu lọc, bánh đà...) hoặc dùng cán cân (`MetaphorViz.balanceScale`), lăng kính (`MetaphorViz.prismFilter`), máy quét (`MetaphorViz.xrayDiff`); CHỈ dùng lắp ráp 3D (`ThreeViz.customAssembly`) khi bài thực sự giảng về máy móc/động cơ/cấu kiện không gian 3D.',
  },
  'layered-cutaway': {
    id: 'layered-cutaway',
    labelVi: 'Phân tầng trực quan / Tập con lồng nhau / Mặt cắt không gian',
    defaultShell: 'sim-left-notes-right',
    recommendedTools: ['MetaphorViz.nestedLayers', 'EditorialViz.venn', 'Cad3DViz.assemble', 'ThreeViz.cylinderCutaway', 'ThreeViz.explodedArch'],
    directiveVi:
      'HỌ MÔ PHỎNG [PHÂN TẦNG & BÓC TÁCH LỚP]: Minh họa cấu trúc nhiều lớp bằng sơ đồ SVG+GSAP sáng tạo đúng chủ đề, vòng bao hàm (`MetaphorViz.nestedLayers`), giao thoa (`EditorialViz.venn`); CHỈ dùng khối tầng Isometric (`SimViz.isoStack`) khi bài giảng nói về kiến trúc phân tầng vật lý/mạng/phần mềm/địa tầng thực sự (KHÔNG dùng `SimViz.isoStack` cho danh sách 3 lỗi, 3 mẹo hay 3 khái niệm rời!); CHỈ dùng mặt cắt trụ đồng tâm 3D (`ThreeViz.cylinderCutaway`) cho cáp quang, dây cáp bọc thép, ống dẫn nhiều lớp hoặc lõi Trái Đất (TUYỆT ĐỐI KHÔNG dùng cho địa hình, địa chất nền đường hay thủy văn!); CHỈ dùng `ThreeViz.explodedArch` cho bóc tách tòa nhà 3D.',
  },
  'live-flow-sankey': {
    id: 'live-flow-sankey',
    labelVi: 'Bản đồ dòng chảy / Phác thảo Bảng trắng / Mạng đa tuyến',
    defaultShell: 'sim-top-notes-bottom',
    recommendedTools: ['WhiteboardViz.sketchFlow', 'MetaphorViz.entityFlow', 'SimViz.metroMap', 'FinanceViz.sankey', 'SimViz.isoDiorama', 'ThreeViz.orbitalSystem'],
    directiveVi:
      'HỌ MÔ PHỎNG [DÒNG CHẢY & BẢNG TRẮNG VẼ TAY]: Dùng bảng trắng bút dạ vẽ tay (`WhiteboardViz.sketchFlow`), dòng lưu chuyển thực thể (`MetaphorViz.entityFlow`), mạng đa tuyến 45° (`SimViz.metroMap`), dòng tỷ trọng (`FinanceViz.sankey`) hoặc SVG+GSAP minh họa chu trình sống động; CHỈ dùng quỹ đạo 3D (`ThreeViz.orbitalSystem`) cho thiên văn/vệ tinh/nguyên tử.',
  },
  'metric-chart-gauge': {
    id: 'metric-chart-gauge',
    labelVi: 'Đồng hồ thang đo / Tác tử biến đổi / Đồ thị số liệu động',
    defaultShell: 'sim-right-notes-left',
    recommendedTools: ['MetaphorViz.gaugeMeter', 'EChartsViz.radar', 'EChartsViz.funnel', 'EChartsViz.scatter', 'EChartsViz.gauge', 'SimViz.agentSim', 'EChartsViz', 'SimViz.isotypeGrid', 'ChartViz', 'ThreeViz.surfacePlot3D'],
    directiveVi:
      'HỌ MÔ PHỎNG [ĐỒNG HỒ THANG ĐO & ĐỒ THỊ SỐNG]: Tự vẽ đồng hồ/vòng đếm tiến độ SVG+GSAP theo đúng ngữ cảnh bài học, hoặc dùng thang đo (`MetaphorViz.gaugeMeter`), mô phỏng đám đông tác tử (`SimViz.agentSim`), lưới đếm (`SimViz.isotypeGrid`) hay `EChartsViz` khi có số liệu thật.',
  },
  'dramatic-split-contrast': {
    id: 'dramatic-split-contrast',
    labelVi: 'Đối chiếu 2 vế tương phản (Sân khấu VS / Cán cân / Máy quét X-Ray / Giao thoa Venn / Chuyển dịch tác tử)',
    defaultShell: 'split-contrast-arena',
    recommendedTools: [
      'MetaphorViz.splitArena',
      'MetaphorViz.balanceScale',
      'MetaphorViz.xrayDiff',
      'SimViz.agentSim',
    ],
    directiveVi:
      'HỌ MÔ PHỎNG [ĐỐI CHIẾU & SO SÁNH TRỰC QUAN]: Xoay vòng đa dạng giữa sân khấu 2 vế (`MetaphorViz.splitArena`), cán cân thăng bằng (`MetaphorViz.balanceScale`), máy quét soi chiếu khác biệt (`MetaphorViz.xrayDiff`), giao thoa tập hợp (`EditorialViz.venn`), mô phỏng chuyển dịch tỷ lệ 2 nhóm (`SimViz.agentSim`) hoặc tự vẽ SVG+GSAP đối chiếu Trước ↔ Sau!',
  },
  'causal-timeline': {
    id: 'causal-timeline',
    labelVi: 'Chu kỳ & Trục tiến trình / Bảng trắng Ghim tư duy',
    defaultShell: 'sim-top-notes-bottom',
    recommendedTools: ['EditorialViz.timeline', 'WhiteboardViz.conceptPin', 'MetaphorViz.documentErosion', 'ThreeViz.helixStructure'],
    directiveVi:
      'HỌ MÔ PHỎNG [CHU KỲ & TRỤC TIẾN TRÌNH]: Vẽ vòng lặp chu kỳ / dòng thời gian SVG+GSAP sinh động theo đúng nhịp bài học, hoặc dùng trục mốc tiến trình (`EditorialViz.timeline`), bảng trắng ghim tư duy (`WhiteboardViz.conceptPin`), `MetaphorViz.documentErosion`; CHỈ dùng chuỗi xoắn kép 3D (`ThreeViz.helixStructure`) cho ADN/phân tử sinh hóa.',
  },
  'interactive-workbench': {
    id: 'interactive-workbench',
    labelVi: 'Mô phỏng thực hành / Nghiệp vụ từng bước sống',
    defaultShell: 'sim-left-notes-right',
    recommendedTools: [
      'AlgoViz.tactileRail',
      'WhiteboardViz.sketchFlow',
      'MetaphorViz.prismFilter',
      'MetaphorViz.documentErosion',
      'MetaphorViz.entityFlow',
      'FinanceViz.tAccountLedger',
      'MotionKit.codeWalkthrough',
      'MotionKit.tableSim',
    ],
    directiveVi:
      'HỌ MÔ PHỎNG [THỰC HÀNH TỪNG BƯỚC SỐNG]: Trình diễn từng bước nghiệp vụ thực tế sống động (chạy lệnh SQL + bảng biến đổi đối với CNTT, Tài khoản chữ T đối với Kế toán có số liệu, hoặc phác thảo bảng trắng `WhiteboardViz.sketchFlow` / lăng kính lọc `MetaphorViz.prismFilter` / biến đổi từng chặng `MetaphorViz.documentErosion` / SVG tương tác từng nhịp 1→2→3) đi kèm cột ghi chú giải thích ngắn.',
  },
  'editorial-hero-poster': {
    id: 'editorial-hero-poster',
    labelVi: 'Bản đồ trụ cột / Lưới tổng hợp đa biểu tượng mở',
    defaultShell: 'sim-top-notes-bottom',
    recommendedTools: ['DomainIcons', 'TechIcons', 'MetaphorViz.choreograph'],
    directiveVi:
      'HỌ MÔ PHỎNG [BẢN ĐỒ TRỤ CỘT ĐA BIỂU TƯỢNG]: Trình bày 2–3 trụ cột hoặc hệ phân loại bằng lưới thoáng có biểu tượng vector riêng cho từng khái niệm + thanh gạch nhấn mảnh + `MetaphorViz.choreograph` chiếu tiêu điểm lần lượt (KHÔNG đóng khung card nặng, KHÔNG vẽ lại sơ đồ hộp mũi tên!).',
  },
};

export const ALL_SIMULATION_FAMILIES: BeatSimulationFamily[] = [
  'physical-metaphor',
  'layered-cutaway',
  'live-flow-sankey',
  'metric-chart-gauge',
  'dramatic-split-contrast',
  'causal-timeline',
  'interactive-workbench',
  'editorial-hero-poster',
];

const STAGE_SHELL_DIRECTIVES: Record<BeatStageShell, string> = {
  'frameless-canvas':
    'SÂN KHẤU ĐIỆN ẢNH MỞ TOÀN KHUNG `data-archetype="frameless-canvas" data-shell="frameless-canvas"` (CHUẨN 3BLUE1BROWN / KURZGESAGT — CẤM HỘP TRẮNG `.h5-sim-pane`, CẤM CỘT 3 GẠCH `.h5-notes-pane`!): Bên trong `<div class="h5-body">` CHỈ đặt `<div class="st-canvas" id="sim">...</div>` (mô phỏng / đồ thị / sơ đồ nằm trực tiếp trên nền giấy/bảng thoáng rộng toàn màn hình, nhãn gắn sát vật thể) + `<div class="st-caption">1 câu đúc kết tinh gọn <= 14 từ</div>`.',
  'hero-stat-spotlight':
    'SÂN KHẤU TIÊU ĐIỂM SỐ LIỆU / CÔNG THỨC LỚN `data-archetype="hero-stat-spotlight" data-shell="hero-stat-spotlight"`: Bên trong `<div class="h5-body"><div class="st-hero-grid"><div class="st-hero-focus"><div class="st-hero-num" id="hero-num">[1 con số / tỉ lệ / công thức lớn nổi bật]</div><h2 class="st-hero-unit">[Ý nghĩa ngắn <= 6 từ]</h2><p class="st-hero-thesis">[1 câu luận điểm <= 15 từ, KHÔNG danh sách bullet]</p></div><div class="st-hero-proof" id="sim">[Biểu đồ / đồ thị / đồng hồ minh chứng động]</div></div></div>`.',
  'triptych-story-strip':
    'SÂN KHẤU DẢI 3 KHUNG CHUYỆN `data-archetype="triptych-story-strip" data-shell="triptych-story-strip"` (CHUẨN TED-ED / FELO `01 → 02 → 03`): Bên trong `<div class="h5-body"><div class="st-triptych">` dựng 3 khung `.st-panel` nối tiếp (Nguyên nhân → Cơ chế → Kết quả, hoặc 3 chặng biến đổi), mỗi `.st-panel` gồm `<span class="st-panel-step">01</span><div class="st-panel-viz"><svg viewBox="0 0 220 135">...</svg></div><h3 class="st-panel-title">...</h3><p class="st-panel-sub">...</p>` sáng dần theo giọng đọc (hoặc đặt `<div class="st-canvas" id="sim"></div>` nếu gọi `WhiteboardViz.sketchFlow` / `MetaphorViz.documentErosion`).',
  'journey-timeline':
    'SÂN KHẤU TRỤC HÀNH TRÌNH / CHU KỲ ĐỘNG `data-archetype="journey-timeline" data-shell="journey-timeline"`: Không đóng hộp trắng nặng — bên trong `<div class="h5-body">` đặt `<div class="st-timeline" id="sim"></div>` trải rộng toàn khung để trục tiến hóa (`EditorialViz.timeline` hoặc SVG chu kỳ có điểm sáng dẫn đường qua các mốc) chiếm trọn tầm nhìn, kèm `<div class="st-caption">1 câu đúc kết <= 14 từ</div>`.',
  'editorial-takeaway':
    'SÂN KHẤU ĐÚC KẾT TINH GỌN `data-archetype="editorial-takeaway" data-shell="editorial-takeaway"`: Bên trong `<div class="h5-body"><div class="st-takeaway"><div class="st-maxim">[1 nguyên lý cốt lõi <= 18 từ]</div><div class="st-anchors">[3 mục `.st-anchor-item` thoáng không đóng hộp card, mỗi mục gồm `.st-anchor-title` + `.st-anchor-sub`]</div></div></div>`.',
  'sim-right-notes-left':
    'SÂN KHẤU BÀN MÔ PHỎNG `data-archetype="teaching-workbench" data-shell="sim-right-notes-left"`: Cột TRÁI (`.h5-notes-pane`, ~38%) chỉ ghi ĐÚNG 2 ghi chú mở `.st-note` thoáng (vạch nhấn mảnh, KHÔNG đóng hộp card); cột PHẢI (`.h5-sim-pane` `id="sim"`, ~62%) đặt trọn bộ mô phỏng/sơ đồ kỹ thuật động.',
  'sim-left-notes-right':
    'SÂN KHẤU BÀN MÔ PHỎNG `data-archetype="teaching-workbench" data-shell="sim-left-notes-right"`: Cột TRÁI (`.h5-sim-pane` `id="sim"`, ~60%) đặt trọn bộ mô phỏng/sơ đồ kỹ thuật động; cột PHẢI (`.h5-notes-pane`, ~40%) chỉ ghi ĐÚNG 2 ghi chú mở `.st-note` thoáng (KHÔNG đóng hộp card).',
  'sim-top-notes-bottom':
    'SÂN KHẤU TRÊN–DƯỚI `data-archetype="teaching-workbench" data-shell="sim-top-notes-bottom"`: Nửa TRÊN (`.h5-sim-pane` `id="sim"`, ~64%) là sân khấu mô phỏng trải ngang rộng; nửa DƯỚI (`.h5-notes-pane`, ~28%) là 2 ghi chú mở `.st-note` trải ngang (sang 9:16 tự xếp dọc chữ to).',
  'notes-top-sim-bottom':
    'SÂN KHẤU MỞ RỘNG ĐÁY `data-archetype="teaching-workbench" data-shell="notes-top-sim-bottom"`: Dải TRÊN (`.h5-notes-pane`, ~26%) trải ngang 2 luận điểm mở `.st-note`; sân khấu DƯỚI (`.h5-sim-pane` `id="sim"`, ~68%) bung rộng mô phỏng/3D/mặt cắt.',
  'split-contrast-arena':
    'SÂN KHẤU ĐỐI ĐẦU TRỰC DIỆN 50/50 `data-archetype="split-arena-contrast" data-shell="split-contrast-arena"`: Bên trong `<div class="h5-body">` đặt `<div class="st-arena" id="sim"></div>` đối chiếu 2 vế Trái ↔ Phải tương phản rõ nét (`MetaphorViz.splitArena` / `balanceScale` / `xrayDiff` / `EditorialViz.venn` hoặc 2 khung minh họa đối lập) kèm `<div class="st-caption">1 câu chốt khác biệt <= 14 từ</div>`.',
};

const ALL_CONTENT_ARCHETYPES: CinematicSceneArchetype[] = [
  'frameless-canvas',
  'hero-stat-spotlight',
  'triptych-story-strip',
  'split-arena-contrast',
  'journey-timeline',
  'teaching-workbench',
];

const WORKBENCH_SHELL_CYCLE: BeatStageShell[] = [
  'sim-left-notes-right',
  'notes-top-sim-bottom',
  'sim-right-notes-left',
  'sim-top-notes-bottom',
];

const SERIES_ACCENT_MOODS: Array<{ id: string; labelVi: string; hintVi: string }> = [
  { id: 'primary-navy', labelVi: 'Xanh chuẩn học thuật & Vàng đồng', hintVi: 'Ưu tiên cặp nhấn Xanh lam đậm + Vàng hổ phách cho đường dẫn và nhãn trọng tâm.' },
  { id: 'emerald-gold', labelVi: 'Ngọc lục bảo & Đồng ấm', hintVi: 'Đổi sắc nhấn sang Xanh ngọc lục bảo + Vàng đồng cho tươi mới so với chương trước.' },
  { id: 'amber-slate', labelVi: 'Hổ phách & Xanh đá phiến', hintVi: 'Đổi sắc nhấn sang Cam hổ phách + Xanh đá phiến sắc nét để tạo dấu ấn riêng cho chương này.' },
  { id: 'indigo-teal', labelVi: 'Chàm hiện đại & Xanh cổ vịt', hintVi: 'Đổi sắc nhấn sang Chàm (Indigo) + Xanh cổ vịt (Teal) hiện đại.' },
];

/**
 * Picks a fresh ProOpeningPreset for the next episode in a textbook series so consecutive chapters
 * never reuse the exact same opening animation while staying true to the subject's discipline.
 */
export function pickRotatedOpeningPresetForSeries(params: {
  domain?: string;
  forbidTechBoxes?: boolean;
  recentOpeningPresets?: string[];
  episodeOrdinal?: number;
}): ProOpeningPreset {
  const nonTechPool: ProOpeningPreset[] = [
    'vox-editorial-split',
    'apple-keynote-kinetic',
    'teded-story-poster',
    'swiss-bauhaus-grid',
    'netflix-cinema-239',
  ];
  const techPool: ProOpeningPreset[] = [
    'fireship-terminal',
    'apple-keynote-kinetic',
    'swiss-bauhaus-grid',
    'chalkboard-3b1b',
    'vox-editorial-split',
  ];
  const pool = params.forbidTechBoxes ? nonTechPool : techPool;
  const recentSet = new Set(params.recentOpeningPresets || []);
  const fresh = pool.filter((p) => !recentSet.has(p));
  const candidates = fresh.length > 0 ? fresh : pool;
  const idx = Math.max(0, params.episodeOrdinal || 0) % candidates.length;
  return candidates[idx] || CONCRETE_TITLE_MOTION_PRESETS[0];
}

export interface VisualStagingSpec {
  id: VisualStagingId;
  labelVi: string;
  directiveVi: string;
}

export const VISUAL_STAGINGS: Record<VisualStagingId, VisualStagingSpec> = {
  'center-hero-diagram': {
    id: 'center-hero-diagram',
    labelVi: 'Sơ đồ / Mô phỏng trung tâm toàn khung',
    directiveVi:
      'BỐ CỤC CHỦ ĐẠO: Sơ đồ / minh họa SVG lớn đặt TRUNG TÂM chiếm ~70% diện tích màn hình, bên dưới chỉ kèm 1 dòng chú thích mở ngắn gọn (KHÔNG chia cột trái-phải kiểu cũ, KHÔNG xếp chồng thẻ card!).',
  },
  'top-pipeline-bottom-trace': {
    id: 'top-pipeline-bottom-trace',
    labelVi: 'Trục tiến trình ngang ở TRÊN + Ví dụ/Tóm lược ở DƯỚI',
    directiveVi:
      'BỐ CỤC CHỦ ĐẠO: Chia TRÊN–DƯỚI rõ rệt — nửa TRÊN vẽ trục tiến trình / dòng thời gian / dòng lưu chuyển nằm NGANG chạy sáng từng bước; nửa DƯỚI là ví dụ minh họa hoặc bảng đối chiếu kết quả gọn gàng (KHÔNG chia 2 cột trái-phải kiểu cũ!).',
  },
  'visual-left-notes-right': {
    id: 'visual-left-notes-right',
    labelVi: 'Minh họa trực quan bên TRÁI + Ghi chú mở bên PHẢI',
    directiveVi:
      'BỐ CỤC CHỦ ĐẠO: Nửa TRÁI (~56%) là hình minh họa / sơ đồ cơ chế SVG sống động; nửa PHẢI (~44%) là 2–3 ý chốt dạng chữ mở phân cách bằng đường kẻ mảnh & chấm màu (KHÔNG đóng khung card dày).',
  },
  'concept-left-sim-right': {
    id: 'concept-left-sim-right',
    labelVi: 'Luận điểm gọn bên TRÁI + Sân khấu minh họa động bên PHẢI',
    directiveVi:
      'BỐ CỤC CHỦ ĐẠO: Nửa TRÁI (~42%) là khái niệm/luận điểm cô đọng; nửa PHẢI (~58%) là sân khấu minh họa động trực quan (dòng chảy, biến đổi trạng thái hoặc biểu tượng minh họa sống — KHÔNG xếp 3 hộp text tĩnh bên phải!).',
  },
  'split-contrast-arena': {
    id: 'split-contrast-arena',
    labelVi: 'Đối chiếu 2 vế song song Trái ↔ Phải tương phản',
    directiveVi:
      'BỐ CỤC CHỦ ĐẠO: Sân khấu đối chiếu 2 cột ngang cân bằng (VD: Trạng thái A ↔ Trạng thái B, Hình thức 1 ↔ Hình thức 2, Trước ↔ Sau) có hình minh họa mini riêng ở mỗi bên và màu tương phản rõ ràng.',
  },
  'nested-layers-cutaway': {
    id: 'nested-layers-cutaway',
    labelVi: 'Sơ đồ lớp lồng nhau / Phân tầng cấp bậc trực quan',
    directiveVi:
      'BỐ CỤC CHỦ ĐẠO: Vẽ sơ đồ LỚP LỒNG NHAU hoặc MẶT CẮT PHÂN TẦNG trực quan (VD: khối lồng khối Cấp 1 ⊂ Cấp 2 ⊂ Cấp 3, cấu trúc nhiều lớp từ lõi ra ngoài) có nhãn chú thích gọn chỉ thẳng vào từng tầng.',
  },
  'live-state-dashboard': {
    id: 'live-state-dashboard',
    labelVi: 'Bảng mô phỏng trạng thái & giá trị biến đổi trực tiếp',
    directiveVi:
      'BỐ CỤC CHỦ ĐẠO: Sân khấu mô phỏng TRẠNG THÁI & GIÁ TRỊ BIẾN ĐỘNG trực tiếp theo từng nhịp (VD: cán cân cân bằng, đồng hồ thang đo, dòng chuyển dịch giá trị A ↔ B, thẻ trạng thái đổi màu động) — trình bày thoáng sắc nét.',
  },
  'editorial-synthesis-grid': {
    id: 'editorial-synthesis-grid',
    labelVi: 'Lưới tổng hợp tạp chí mở (2×2 hoặc 3 cột kèm icon riêng)',
    directiveVi:
      'BỐ CỤC CHỦ ĐẠO: Lưới biên tập mở thoáng 2×2 hoặc 3 cột ngang (dùng đường kẻ mảnh + biểu tượng vector nhỏ tinh tế cho từng ý, KHÔNG đóng khung card nặng, KHÔNG lặp sơ đồ vòng tròn nối nhánh, KHÔNG đánh số checklist 1-2-3-4 đơn điệu).',
  },
};

const ALL_STAGING_IDS: VisualStagingId[] = [
  'center-hero-diagram',
  'top-pipeline-bottom-trace',
  'visual-left-notes-right',
  'concept-left-sim-right',
  'split-contrast-arena',
  'nested-layers-cutaway',
  'live-state-dashboard',
  'editorial-synthesis-grid',
];

const DSL_TEMPLATE_LABELS_VI: Record<string, string> = {
  'concept-spotlight': 'vòng tròn nối nhánh (concept-spotlight)',
  'steps-checklist': 'danh sách các bước đánh số (steps-checklist)',
  'takeaway-bridge': 'khung tổng kết & cầu nối tập sau (takeaway-bridge)',
  'swimlane-handoff': 'làn chuyển giao swimlane (swimlane-handoff)',
  'code-diff-terminal': 'cửa sổ code terminal bên trái + thẻ bên phải (code-diff-terminal)',
  'comparison-vs': 'so sánh 2 cột (comparison-vs)',
  'architecture-flow': 'sơ đồ kiến trúc luồng khối (architecture-flow)',
  'elk-diagram': 'sơ đồ ELK tự động định tuyến + camera zoom (elk-diagram)',
  'live-code-sim': 'mô phỏng thực thi code từng dòng + bảng dữ liệu sống (live-code-sim)',
  'funnel-filter': 'phễu lọc nhiều tầng (funnel-filter)',
  'matrix-2x2': 'ma trận 2×2 (matrix-2x2)',
  'pitfall-track': 'đường ray cảnh báo bẫy lỗi (pitfall-track)',
  'chart-bar': 'biểu đồ cột (chart-bar)',
  'chart-line': 'biểu đồ đường (chart-line)',
  'chart-waterfall': 'biểu đồ thác nước (chart-waterfall)',
  'chart-donut': 'biểu đồ vòng tròn tỷ trọng (chart-donut)',
  't-account-ledger': 'tài khoản chữ T kế toán (t-account-ledger)',
  'geo-route': 'bản đồ tuyến hành trình (geo-route)',
};

const KNOWN_SIM_ENGINE_PATTERNS: Array<{ id: string; labelVi: string; re: RegExp }> = [
  { id: 'SimViz.isoStack', labelVi: 'phân tầng 2.5D Isometric (SimViz.isoStack)', re: /\bSimViz\.isoStack\b/ },
  { id: 'SimViz.isoDiorama', labelVi: 'sa bàn khối Isometric (SimViz.isoDiorama)', re: /\bSimViz\.isoDiorama\b/ },
  ...Object.keys(subjectModels).map(id=>({id,labelVi:id,re:new RegExp('\\b'+id.replace('.', '\\.')+'\\b')})),
  { id: 'SimViz.isotypeGrid', labelVi: 'lưới đếm Isotype 3D (SimViz.isotypeGrid)', re: /\bSimViz\.isotypeGrid\b/ },
  { id: 'SimViz.flowField', labelVi: 'trường dòng chảy RK2 (SimViz.flowField)', re: /\bSimViz\.flowField\b/ },
  { id: 'SimViz.agentSim', labelVi: 'mô phỏng tác tử → biểu đồ (SimViz.agentSim)', re: /\bSimViz\.agentSim\b/ },
  { id: 'SimViz.metroMap', labelVi: 'bản đồ tuyến 45° (SimViz.metroMap)', re: /\bSimViz\.metroMap\b/ },
  { id: 'SimViz.cutawayLine', labelVi: 'mặt cắt dây chuyền (SimViz.cutawayLine)', re: /\bSimViz\.cutawayLine\b/ },
  { id: 'ThreeViz.whiteMassingStage', labelVi: 'sa bàn khối trắng 3D nắng đổ (ThreeViz.whiteMassingStage)', re: /\bThreeViz\.whiteMassingStage\b/ },
  { id: 'ThreeViz.explodedArch', labelVi: 'phân tách nổ tầng 3D (ThreeViz.explodedArch)', re: /\bThreeViz\.explodedArch\b/ },
  { id: 'ThreeViz.sectionCut', labelVi: 'mặt cắt động 3D (ThreeViz.sectionCut)', re: /\bThreeViz\.sectionCut\b/ },
  { id: 'ThreeViz.orbitalSystem', labelVi: 'hệ cầu hạt nhân & vành quỹ đạo 3D (ThreeViz.orbitalSystem)', re: /\bThreeViz\.orbitalSystem\b/ },
  { id: 'ThreeViz.cylinderCutaway', labelVi: 'mặt cắt trụ đồng tâm 3D (ThreeViz.cylinderCutaway)', re: /\bThreeViz\.cylinderCutaway\b/ },
  { id: 'ThreeViz.helixStructure', labelVi: 'chuỗi xoắn kép 3D (ThreeViz.helixStructure)', re: /\bThreeViz\.helixStructure\b/ },
  { id: 'ThreeViz.surfacePlot3D', labelVi: 'mặt cong địa hình tối ưu 3D (ThreeViz.surfacePlot3D)', re: /\bThreeViz\.surfacePlot3D\b/ },
  { id: 'ThreeViz.customAssembly', labelVi: 'lắp ráp đa hình khối không gian 3D (ThreeViz.customAssembly)', re: /\bThreeViz\.customAssembly\b/ },
  { id: 'ThreeViz.loadModel', labelVi: 'mô hình 3D nạp riêng (ThreeViz.loadModel)', re: /\bThreeViz\.loadModel\b/ },
  { id: 'Cad3DViz.assemble', labelVi: 'mô phỏng CAD 3D cơ khí & mặt cắt chất lưu (Cad3DViz.assemble)', re: /\bCad3DViz\.assemble\b/ },
  { id: 'Cad3DViz.createStage', labelVi: 'sân khấu CAD 3D Studio (Cad3DViz.createStage)', re: /\bCad3DViz\.createStage\b/ },
  { id: 'Cyber3DViz.assemble', labelVi: 'mô phỏng 3D Kính nổi & Tensor cho CNTT–Mạng–AI (Cyber3DViz.assemble)', re: /\bCyber3DViz\.assemble\b/ },
  { id: 'WhiteboardViz.sketchFlow', labelVi: 'bảng trắng vẽ tay từng bước (WhiteboardViz.sketchFlow)', re: /\bWhiteboardViz\.(?:sketchFlow|board)\b/ },
  { id: 'WhiteboardViz.conceptPin', labelVi: 'bảng trắng ghim tư duy (WhiteboardViz.conceptPin)', re: /\bWhiteboardViz\.conceptPin\b/ },
  { id: 'PhysicsViz.circuit', labelVi: 'mạch điện nguyên lý RLC/DC (PhysicsViz.circuit)', re: /\bPhysicsViz\.(?:circuit|schematic)\b/ },
  { id: 'PhysicsViz.mosfetSwitch', labelVi: 'mạch khóa bán dẫn MOSFET (PhysicsViz.mosfetSwitch)', re: /\bPhysicsViz\.mosfetSwitch\b/ },
  { id: 'PhysicsViz.hBridge', labelVi: 'mạch cầu H đảo chiều động cơ (PhysicsViz.hBridge)', re: /\bPhysicsViz\.hBridge\b/ },
  { id: 'PhysicsViz.buckConverter', labelVi: 'mạch nguồn xung hạ áp Buck (PhysicsViz.buckConverter)', re: /\bPhysicsViz\.buckConverter\b/ },
  { id: 'PhysicsViz.opAmp', labelVi: 'mạch khuếch đại thuật toán Op-Amp (PhysicsViz.opAmp)', re: /\bPhysicsViz\.opAmp\b/ },
  { id: 'PhysicsViz.oscilloscope', labelVi: 'máy hiện sóng nhiều kênh (PhysicsViz.oscilloscope)', re: /\bPhysicsViz\.oscilloscope\b/ },
  { id: 'PhysicsViz.pidStepResponse', labelVi: 'đáp ứng quá độ điều khiển PID (PhysicsViz.pidStepResponse)', re: /\bPhysicsViz\.pidStepResponse\b/ },
  { id: 'PhysicsViz.bodePlot', labelVi: 'giản đồ tần số Bode biên-pha (PhysicsViz.bodePlot)', re: /\bPhysicsViz\.bodePlot\b/ },
  { id: 'PhysicsViz.powerGrid', labelVi: 'sơ đồ lưới điện & trào lưu công suất (PhysicsViz.powerGrid)', re: /\bPhysicsViz\.powerGrid\b/ },
  { id: 'PhysicsViz.vectorDiagram', labelVi: 'giản đồ phân tích véc-tơ lực (PhysicsViz.vectorDiagram)', re: /\bPhysicsViz\.vectorDiagram\b/ },
  { id: 'PhysicsViz.beamStress', labelVi: 'biểu đồ nội lực & võng dầm chịu tải (PhysicsViz.beamStress)', re: /\bPhysicsViz\.beamStress\b/ },
  { id: 'WaveViz.timing', labelVi: 'giản đồ xung số logic (WaveViz.timing)', re: /\bWaveViz\.timing\b/ },
  { id: 'ChemViz.bohrAtom', labelVi: 'mô hình nguyên tử Bohr & lớp electron (ChemViz.bohrAtom)', re: /\bChemViz\.bohrAtom\b/ },
  { id: 'ChemViz.molecule', labelVi: 'cấu trúc liên kết phân tử hóa học (ChemViz.molecule)', re: /\bChemViz\.molecule\b/ },
  { id: 'ChemViz.dnaHelix', labelVi: 'chuỗi xoắn phân tử sinh hóa (ChemViz.dnaHelix)', re: /\bChemViz\.dnaHelix\b/ },
  { id: 'ChemViz.reaction', labelVi: 'mô phỏng phản ứng hóa học trước-sau (ChemViz.reaction)', re: /\bChemViz\.reaction\b/ },
  { id: 'BioMedViz.ecgMonitor', labelVi: 'màn hình điện tâm đồ lâm sàng ECG (BioMedViz.ecgMonitor)', re: /\bBioMedViz\.ecgMonitor\b/ },
  { id: 'BioMedViz.cellMembrane', labelVi: 'màng tế bào kép lipid & kênh ion (BioMedViz.cellMembrane)', re: /\bBioMedViz\.cellMembrane\b/ },
  { id: 'BioMedViz.synapse', labelVi: 'dẫn truyền xung thần kinh qua Synapse (BioMedViz.synapse)', re: /\bBioMedViz\.synapse\b/ },
  { id: 'BioMedViz.pkCurve', labelVi: 'đường cong dược động học & cửa sổ điều trị (BioMedViz.pkCurve)', re: /\bBioMedViz\.pkCurve\b/ },
  { id: 'CivilViz.roadSection', labelVi: 'mặt cắt ngang áo đường (CivilViz.roadSection)', re: /\bCivilViz\.roadSection\b/ },
  { id: 'CivilViz.rebarSection', labelVi: 'mặt cắt cốt thép bê tông (CivilViz.rebarSection)', re: /\bCivilViz\.rebarSection\b/ },
  { id: 'CivilViz.intersectionSim', labelVi: 'mô phỏng nút giao thông đèn tín hiệu (CivilViz.intersectionSim)', re: /\bCivilViz\.intersectionSim\b/ },
  { id: 'CivilViz.hydraulicNet', labelVi: 'mạng lưới thủy lực cấp thoát nước (CivilViz.hydraulicNet)', re: /\bCivilViz\.hydraulicNet\b/ },
  { id: 'ProjectViz.cpmGantt', labelVi: 'sơ đồ tiến độ Gantt & đường găng CPM (ProjectViz.cpmGantt)', re: /\bProjectViz\.cpmGantt\b/ },
  { id: 'ProjectViz.evmCurve', labelVi: 'đường cong chữ S quản lý giá trị thu được EVM (ProjectViz.evmCurve)', re: /\bProjectViz\.evmCurve\b/ },
  { id: 'ProjectViz.boqTable', labelVi: 'bảng bóc tách khối lượng & dự toán BOQ (ProjectViz.boqTable)', re: /\bProjectViz\.boqTable\b/ },
  { id: 'InteriorViz.floorPlan', labelVi: 'mặt bằng bố trí nội thất & phân khu tầng (InteriorViz.floorPlan)', re: /\bInteriorViz\.(?:floorPlan|zonePlan)\b/ },
  { id: 'InteriorViz.lotSetback', labelVi: 'sơ đồ mật độ xây dựng & khoảng lùi lô đất (InteriorViz.lotSetback)', re: /\bInteriorViz\.lotSetback\b/ },
  { id: 'InteriorViz.glazingOptics', labelVi: 'mặt cắt quang-nhiệt kính hộp Low-E (InteriorViz.glazingOptics)', re: /\bInteriorViz\.glazingOptics\b/ },
  { id: 'InteriorViz.lighting3d', labelVi: 'chiếu sáng nội thất 3D (InteriorViz.lighting3d)', re: /\bInteriorViz\.lighting3d\b/ },
  { id: 'InteriorViz.materialBoard', labelVi: 'bảng phối vật liệu nội thất (InteriorViz.materialBoard)', re: /\bInteriorViz\.materialBoard\b/ },
  { id: 'InteriorViz.sectionCut', labelVi: 'mặt cắt đứng không gian & thông gió (InteriorViz.sectionCut)', re: /\bInteriorViz\.sectionCut\b/ },
  { id: 'DesignViz.wcagContrast', labelVi: 'bảng kiểm độ tương phản màu WCAG (DesignViz.wcagContrast)', re: /\bDesignViz\.wcagContrast\b/ },
  { id: 'DesignViz.colorWheel', labelVi: 'bánh xe hòa sắc mỹ thuật (DesignViz.colorWheel)', re: /\bDesignViz\.colorWheel\b/ },
  { id: 'DesignViz.palette603010', labelVi: 'tỷ lệ phối màu 60-30-10 (DesignViz.palette603010)', re: /\bDesignViz\.palette603010\b/ },
  { id: 'DesignViz.bezierLab', labelVi: 'phòng thí nghiệm đường cong Bézier (DesignViz.bezierLab)', re: /\bDesignViz\.bezierLab\b/ },
  { id: 'DesignViz.typeGrid', labelVi: 'hệ thống lưới chữ Typography Swiss Grid (DesignViz.typeGrid)', re: /\bDesignViz\.typeGrid\b/ },
  { id: 'GeoViz.mount', labelVi: 'bản đồ địa lý & tuyến hành trình (GeoViz.mount)', re: /\bGeoViz\.mount\b/ },
  { id: 'GeoViz.urbanZoning', labelVi: 'bản đồ phân khu quy hoạch đô thị (GeoViz.urbanZoning)', re: /\bGeoViz\.urbanZoning\b/ },
  { id: 'HospitalityViz.tableSetting', labelVi: 'sơ đồ bài trí bàn tiệc chuẩn Âu/Á (HospitalityViz.tableSetting)', re: /\bHospitalityViz\.tableSetting\b/ },
  { id: 'HospitalityViz.tourCosting', labelVi: 'bảng chiết tính giá thành tour lữ hành (HospitalityViz.tourCosting)', re: /\bHospitalityViz\.tourCosting\b/ },
  { id: 'HospitalityViz.revparKpi', labelVi: 'chỉ số vận hành khách sạn RevPAR/ADR (HospitalityViz.revparKpi)', re: /\bHospitalityViz\.revparKpi\b/ },
  { id: 'HanziViz.mount', labelVi: 'ô tập viết thứ tự nét chữ Hán (HanziViz.mount)', re: /\bHanziViz\.mount\b/ },
  { id: 'HanziViz.toneCurve', labelVi: 'đồ thị cao độ 4 thanh điệu (HanziViz.toneCurve)', re: /\bHanziViz\.toneCurve\b/ },
  { id: 'HanziViz.rubySentence', labelVi: 'câu song ngữ gắn phiên âm Ruby/Pinyin (HanziViz.rubySentence)', re: /\bHanziViz\.rubySentence\b/ },
  { id: 'AlgoViz.codeStepper', labelVi: 'trình chạy từng dòng mã & bảng biến (AlgoViz.codeStepper)', re: /\bAlgoViz\.codeStepper\b/ },
  { id: 'AlgoViz.terminal', labelVi: 'cửa sổ dòng lệnh CLI/Git/Linux (AlgoViz.terminal)', re: /\bAlgoViz\.terminal\b/ },
  { id: 'AlgoViz.tactileRail', labelVi: 'bảng cơ chế công tắc & thanh trượt trạng thái 2D (AlgoViz.tactileRail)', re: /\bAlgoViz\.tactileRail\b/ },
  { id: 'AlgoViz.neuralNet', labelVi: 'mạng nơ-ron đa tầng lan truyền (AlgoViz.neuralNet)', re: /\bAlgoViz\.neuralNet\b/ },
  { id: 'AlgoViz.singleNeuron', labelVi: 'mô hình 1 nơ-ron trọng số & hàm kích hoạt (AlgoViz.singleNeuron)', re: /\bAlgoViz\.singleNeuron\b/ },
  { id: 'AlgoViz.arraySort', labelVi: 'mô phỏng hoán đổi & sắp xếp mảng (AlgoViz.arraySort)', re: /\bAlgoViz\.arraySort\b/ },
  { id: 'AlgoViz.treeGraph', labelVi: 'duyệt cây nhị phân / đồ thị thuật toán (AlgoViz.treeGraph)', re: /\bAlgoViz\.treeGraph\b/ },
  { id: 'AlgoViz.gridSearch', labelVi: 'lưới mê cung tìm đường 2D BFS/DFS/A* (AlgoViz.gridSearch)', re: /\bAlgoViz\.gridSearch\b/ },
  { id: 'AlgoViz.packetEncap', labelVi: 'đóng gói & mở gói tầng mạng OSI/TCP-IP (AlgoViz.packetEncap)', re: /\bAlgoViz\.packetEncap\b/ },
  { id: 'AlgoViz.memoryMap', labelVi: 'bản đồ bộ nhớ Call Stack ↔ Heap & Con trỏ (AlgoViz.memoryMap)', re: /\bAlgoViz\.memoryMap\b/ },
  { id: 'SketchViz.drawDimensionLine', labelVi: 'Đường kích thước trên bản vẽ', re: /\bSketchViz\.drawDimensionLine\b/ },
  { id: 'SketchViz.drawGoldenRatio', labelVi: 'bố cục tỷ lệ vàng, quy tắc 1/3 & đường chéo động (SketchViz.drawGoldenRatio)', re: /\bSketchViz\.drawGoldenRatio\b/ },
  { id: 'SketchViz.drawPerspectiveBox', labelVi: 'hình họa phối cảnh điểm tụ & sắc độ Chiaroscuro (SketchViz.drawPerspectiveBox)', re: /\bSketchViz\.(?:drawPerspectiveBox|drawPerspectiveGrid|drawChiaroscuro)\b/ },
  { id: 'SketchViz.drawHumanScale', labelVi: 'thước tỷ lệ con người nhân trắc (SketchViz.drawHumanScale)', re: /\bSketchViz\.drawHumanScale\b/ },
  { id: 'MathViz.plotRiemannSum', labelVi: 'tổng tích phân lát cắt Riemann (MathViz.plotRiemannSum)', re: /\bMathViz\.plotRiemannSum\b/ },
  { id: 'MathViz.plotTangent', labelVi: 'tiếp tuyến trượt đạo hàm (MathViz.plotTangent)', re: /\bMathViz\.plotTangent\b/ },
  { id: 'MathViz.drawMatrixGrid', labelVi: 'lưới biến đổi tuyến tính ma trận (MathViz.drawMatrixGrid)', re: /\bMathViz\.drawMatrixGrid\b/ },
  { id: 'MathViz.drawPolyhedron', labelVi: 'hình không gian nét đứt chuẩn SGK (MathViz.drawPolyhedron)', re: /\bMathViz\.drawPolyhedron\b/ },
  { id: 'MathViz.plotFunction', labelVi: 'đồ thị hàm số', re: /\bMathViz\.plotFunction\b/ },
  { id: 'MathViz.createAxes2D', labelVi: 'hệ trục tọa độ & đồ thị giải tích (MathViz.createAxes2D)', re: /\bMathViz\.createAxes2D\b/ },
  { id: 'MathViz.renderTex', labelVi: 'biểu thức toán học KaTeX sắc nét (MathViz.renderTex)', re: /\bMathViz\.renderTex\b/ },
  { id: 'FlowLayout.erdDiagram', labelVi: 'lược đồ quan hệ bảng CSDL PK/FK (FlowLayout.erdDiagram)', re: /\bFlowLayout\.erdDiagram\b/ },
  { id: 'MetaphorViz.balanceScale', labelVi: 'cán cân thăng bằng vật lý (MetaphorViz.balanceScale)', re: /\bMetaphorViz\.balanceScale\b/ },
  { id: 'MetaphorViz.prismFilter', labelVi: 'lăng kính lọc luồng (MetaphorViz.prismFilter)', re: /\bMetaphorViz\.prismFilter\b/ },
  { id: 'MetaphorViz.xrayDiff', labelVi: 'máy quét X-Ray đối chiếu (MetaphorViz.xrayDiff)', re: /\bMetaphorViz\.xrayDiff\b/ },
  { id: 'MetaphorViz.nestedLayers', labelVi: 'phân tầng lồng nhau (MetaphorViz.nestedLayers)', re: /\bMetaphorViz\.nestedLayers\b/ },
  { id: 'MetaphorViz.gaugeMeter', labelVi: 'đồng hồ thang đo động (MetaphorViz.gaugeMeter)', re: /\bMetaphorViz\.gaugeMeter\b/ },
  { id: 'MetaphorViz.splitArena', labelVi: 'sân khấu đối chiếu 2 vế (MetaphorViz.splitArena)', re: /\bMetaphorViz\.splitArena\b/ },
  { id: 'MetaphorViz.entityFlow', labelVi: 'dòng lưu chuyển thực thể (MetaphorViz.entityFlow)', re: /\bMetaphorViz\.entityFlow\b/ },
  { id: 'MetaphorViz.documentErosion', labelVi: 'chuỗi biến đổi tài liệu (MetaphorViz.documentErosion)', re: /\bMetaphorViz\.documentErosion\b/ },
  { id: 'MetaphorViz.anchorDrift', labelVi: 'neo gốc & hiện tượng trôi nghĩa (MetaphorViz.anchorDrift)', re: /\bMetaphorViz\.anchorDrift\b/ },
  { id: 'EditorialViz.timeline', labelVi: 'trục tiến hóa dòng thời gian (EditorialViz.timeline)', re: /\bEditorialViz\.timeline\b/ },
  { id: 'EditorialViz.venn', labelVi: 'sơ đồ giao thoa Venn (EditorialViz.venn)', re: /\bEditorialViz\.venn\b/ },
  { id: 'EditorialViz.syntaxTree', labelVi: 'cây cú pháp ngôn ngữ học (EditorialViz.syntaxTree)', re: /\bEditorialViz\.syntaxTree\b/ },
  { id: 'EditorialViz.englishIntonation', labelVi: 'đường cong trọng âm & ngữ điệu tiếng Anh (EditorialViz.englishIntonation)', re: /\bEditorialViz\.englishIntonation\b/ },
  { id: 'LangViz.sentenceSurgery', labelVi: 'phẫu thuật & sửa câu trực tiếp kiểu BBC (LangViz.sentenceSurgery)', re: /\bLangViz\.sentenceSurgery\b/ },
  { id: 'LangViz.legoSentence', labelVi: 'khối từ Lego ghép & đảo trật tự câu kiểu Duolingo (LangViz.legoSentence)', re: /\bLangViz\.legoSentence\b/ },
  { id: 'LangViz.dialogueStage', labelVi: 'sân khấu hội thoại 2 vai kèm phiên âm (LangViz.dialogueStage)', re: /\bLangViz\.dialogueStage\b/ },
  { id: 'LangViz.jpPitchSkyline', labelVi: 'bậc thang cao độ tiếng Nhật chuẩn OJAD/NHK (LangViz.jpPitchSkyline)', re: /\bLangViz\.jpPitchSkyline\b/ },
  { id: 'LangViz.radicalBreakdown', labelVi: 'tách bộ thủ Kanji / chữ Hán X-Ray (LangViz.radicalBreakdown)', re: /\bLangViz\.radicalBreakdown\b/ },
  { id: 'LangViz.tenseTimeline', labelVi: 'trục thời gian các thì động từ Past–Now–Future (LangViz.tenseTimeline)', re: /\bLangViz\.tenseTimeline\b/ },
  { id: 'LangViz.conjugationBoard', labelVi: 'bảng chia động từ theo ngôi Subject–Verb (LangViz.conjugationBoard)', re: /\bLangViz\.conjugationBoard\b/ },
  { id: 'FinanceViz.sankey', labelVi: 'biểu đồ dòng chảy Sankey (FinanceViz.sankey)', re: /\bFinanceViz\.sankey\b/ },
  { id: 'FinanceViz.tAccountLedger', labelVi: 'tài khoản chữ T kế toán (FinanceViz.tAccountLedger)', re: /\bFinanceViz\.tAccountLedger\b/ },
  { id: 'FinanceViz.npvCashflow', labelVi: 'biểu đồ chiết khấu dòng tiền NPV/IRR (FinanceViz.npvCashflow)', re: /\bFinanceViz\.npvCashflow\b/ },
  { id: 'FinanceViz.candlestick', labelVi: 'biểu đồ nến chứng khoán OHLC (FinanceViz.candlestick)', re: /\bFinanceViz\.candlestick\b/ },
  { id: 'FinanceViz.incoterms', labelVi: 'sơ đồ ranh giới trách nhiệm Incoterms (FinanceViz.incoterms)', re: /\bFinanceViz\.incoterms\b/ },
  { id: 'EChartsViz.radar', labelVi: 'biểu đồ đa trục Radar (EChartsViz.radar)', re: /\bEChartsViz\.radar\b/ },
  { id: 'EChartsViz.funnel', labelVi: 'biểu đồ phễu chuyển đổi (EChartsViz.funnel)', re: /\bEChartsViz\.funnel\b/ },
  { id: 'EChartsViz.scatter', labelVi: 'biểu đồ phân tán tương quan (EChartsViz.scatter)', re: /\bEChartsViz\.scatter\b/ },
  { id: 'EChartsViz.gauge', labelVi: 'đồng hồ chỉ số KPI (EChartsViz.gauge)', re: /\bEChartsViz\.gauge\b/ },
  { id: 'EChartsViz.pie', labelVi: 'biểu đồ tròn tỷ trọng (EChartsViz.pie)', re: /\bEChartsViz\.pie\b/ },
  { id: 'EChartsViz.donut', labelVi: 'biểu đồ vành khuyên tỷ trọng (EChartsViz.donut)', re: /\bEChartsViz\.donut\b/ },
  { id: 'EChartsViz.waterfall', labelVi: 'biểu đồ thác nước tài chính (EChartsViz.waterfall)', re: /\bEChartsViz\.waterfall\b/ },
  { id: 'EChartsViz.stackedBar', labelVi: 'biểu đồ cột chồng cơ cấu (EChartsViz.stackedBar)', re: /\bEChartsViz\.stackedBar\b/ },
  { id: 'EChartsViz.horizontalBar', labelVi: 'biểu đồ thanh ngang xếp hạng (EChartsViz.horizontalBar)', re: /\bEChartsViz\.horizontalBar\b/ },
  { id: 'EChartsViz.bar', labelVi: 'biểu đồ cột số liệu (EChartsViz.bar)', re: /\bEChartsViz\.bar\b/ },
  { id: 'EChartsViz.line', labelVi: 'biểu đồ đường xu hướng (EChartsViz.line)', re: /\bEChartsViz\.line\b/ },
  { id: 'EChartsViz', labelVi: 'biểu đồ số liệu EChartsViz', re: /\bEChartsViz\.\w+/ },
  { id: 'ChartViz', labelVi: 'biểu đồ số liệu ChartViz', re: /\bChartViz\.\w+/ },
  { id: 'MotionKit.codeWalkthrough', labelVi: 'chạy từng dòng code (MotionKit.codeWalkthrough)', re: /\bMotionKit\.codeWalkthrough\b/ },
  { id: 'MotionKit.tableSim', labelVi: 'mô phỏng bảng dữ liệu (MotionKit.tableSim)', re: /\bMotionKit\.tableSim\b/ },
];

/**
 * Positive Whitelist for Physical 3D / Mechanical / Spatial WebGL & Fluid/Conveyor Engines:
 * Returns `true` ONLY when a beat genuinely teaches a physical 3D structure, machine/engine,
 * architectural massing/cutaway, coaxial cable/pipe/geology core, planetary/atomic 3D orbit,
 * DNA double helix, fluid/aerodynamic field, industrial conveyor line, or 3D math surface `z = f(x,y)`.
 * Prevents mechanical 3D cylinders/rotors (`ThreeViz.cylinderCutaway`, `ThreeViz.customAssembly`)
 * from ever hijacking non-3D topics like Pomodoro Time Management, Soft Skills, Economics, Law, or Languages!
 */
export function isPhysical3dOrMechanicalBeat(beatText: string): boolean {
  const t = (beatText || '').toLowerCase();
  if (!t.trim()) return false;
  if (hasCadFileModel(t) || hasExplicitSurfaceEquation(t)) return true;
  const phys = classifyPhysicalVsConceptualTopic(t);
  if (phys.route === 'cad-3d-physical') return true;
  // Conceptual disambiguators (Pomodoro, Mutex/Deadlock, Transformer AI, Differential Equations, LRU Cache)
  // explicitly veto accidental mechanical 3D matches on stray homonyms.
  if (phys.conceptualScore > phys.physicalScore && phys.conceptualScore >= 5) return false;
  return /\b3d\b|ba chiều|không gian 3 chiều|\boxyz\b|hình học không gian|hình chóp|lăng trụ|đa diện|động cơ|tuabin|turbine|cơ khí|cơ cấu|máy nén|trục quay|piston|xi-?lanh|bánh răng|buồng đốt|cánh quạt|lắp ráp cơ|cáp quang|sợi quang|ống dẫn|bọc thép|đồng tâm.*(?:lõi|vỏ|cáp|ống)|lõi trái đất|địa chất|khí quyển|vệ tinh|quỹ đạo|hệ mặt trời|hành tinh|thiên văn|nguyên tử.*(?:hạt nhân|electron)|xoắn kép|\bdna\b|\barn\b|\badn\b|helix|nhiễm sắc thể|sa bàn|khối trắng|khối tích công trình|bóc tách tầng|mặt cắt.*(?:công trình|tòa nhà|kiến trúc|kết cấu|động cơ|ống)|kết cấu tầng|tòa nhà|trụ cầu|dầm cầu|khung thép|giàn mái|\.(?:obj|stl|glb)\b|wavefront|mô hình\s*(?:cad|bim)|dây chuyền sản xuất|băng chuyền|khí động|thủy lực|trường dòng|\bedfa\b|hàm hai biến|gradient descent|hàm mất mát.*bề mặt|mặt cong|z\s*=\s*f/i.test(
    t,
  );
}

export const MECHANICAL_OR_3D_ENGINES = [
  'Cad3DViz.assemble',
  'Cad3DViz.createStage',
  'ThreeViz.customAssembly',
  'ThreeViz.cylinderCutaway',
  'ThreeViz.explodedArch',
  'ThreeViz.whiteMassingStage',
  'ThreeViz.sectionCut',
  'ThreeViz.loadModel',
  'ThreeViz.orbitalSystem',
  'ThreeViz.helixStructure',
  'ThreeViz.surfacePlot3D',
  'SimViz.flowField',
  'SimViz.cutawayLine',
] as const;

const KNOWN_ENGINE_ID_SET = new Set<string>(KNOWN_SIM_ENGINE_PATTERNS.map((p) => p.id));

/**
 * Normalizes intuitive LLM Storyboard `engineHint` aliases (e.g. `ProjectViz.gantt`, `DesignViz.layoutGrid`)
 * onto exact verified vendor method IDs so 100% of reasonable AI hints hit Tier-1 / Tier-3 cleanly.
 */
const ENGINE_HINT_ALIAS_MAP: Record<string, string> = {
  'ProjectViz.gantt': 'ProjectViz.cpmGantt',
  'ProjectViz.ganttChart': 'ProjectViz.cpmGantt',
  'ProjectViz.sCurve': 'ProjectViz.evmCurve',
  'DesignViz.layoutGrid': 'DesignViz.typeGrid',
  'DesignViz.swissGrid': 'DesignViz.typeGrid',
  'DesignViz.typographyGrid': 'DesignViz.typeGrid',
  'DesignViz.drawPerspectiveBox': 'SketchViz.drawPerspectiveBox',
  'DesignViz.perspectiveBox': 'SketchViz.drawPerspectiveBox',
  'DesignViz.goldenRatio': 'SketchViz.drawGoldenRatio',
  'DesignViz.drawGoldenRatio': 'SketchViz.drawGoldenRatio',
  'SketchViz.goldenRatio': 'SketchViz.drawGoldenRatio',
  'SketchViz.ruleOfThirds': 'SketchViz.drawGoldenRatio',
  'SketchViz.dynamicSymmetry': 'SketchViz.drawGoldenRatio',
  'SketchViz.perspectiveBox': 'SketchViz.drawPerspectiveBox',
  'SketchViz.drawChiaroscuro': 'SketchViz.drawPerspectiveBox',
  'SketchViz.chiaroscuro': 'SketchViz.drawPerspectiveBox',
  'SketchViz.humanScale': 'SketchViz.drawHumanScale',
  'InteriorViz.furnitureLayout': 'InteriorViz.floorPlan',
  'InteriorViz.zonePlan': 'InteriorViz.floorPlan',
  'InteriorViz.setback': 'InteriorViz.lotSetback',
  'CivilViz.structuralPlan': 'CivilViz.rebarSection',
  'CivilViz.beamSection': 'CivilViz.rebarSection',
  'ThreeLoaders.parseOBJ': 'ThreeViz.loadModel',
  'ThreeLoaders.parseSTL': 'ThreeViz.loadModel',
  'ThreeLoaders.parseGLB': 'ThreeViz.loadModel',
  'ThreeLoaders.loadUrl': 'ThreeViz.loadModel',
  'ThreeViz.cadModel': 'ThreeViz.loadModel',
  'Cad3DViz.stage': 'Cad3DViz.assemble',
  'Cad3DViz.cutaway': 'Cad3DViz.assemble',
  'AlgoViz.lruCache': 'AlgoViz.tactileRail',
  'AlgoViz.cacheRail': 'AlgoViz.tactileRail',
  'AlgoViz.recencyRail': 'AlgoViz.tactileRail',
  'PhysicsViz.fluidSim': 'SimViz.flowField',
  'PhysicsViz.schematic': 'PhysicsViz.circuit',
  'FlowLayout.erd': 'FlowLayout.erdDiagram',
  'EChartsViz.donut': 'EChartsViz.pie',
  'MathViz.riemannSum': 'MathViz.plotRiemannSum',
  'MathViz.riemann': 'MathViz.plotRiemannSum',
  'MathViz.tangent': 'MathViz.plotTangent',
  'MathViz.polyhedron': 'MathViz.drawPolyhedron',
  'MathViz.matrixGrid': 'MathViz.drawMatrixGrid',
  'MathViz.axes2D': 'MathViz.createAxes2D',
};

export function normalizeEngineHint(rawHint?: string | null): string {
  const trimmed = canonicalPackEngine(rawHint || '');
  if (!trimmed) return '';
  return ENGINE_HINT_ALIAS_MAP[trimmed] ?? trimmed;
}

const SPECIALIZED_TIER1_PREFIXES = [
  'ThreeViz.',
  'SimViz.flowField',
  'SimViz.agentSim',
  'SimViz.isoStack',
  'SimViz.isotypeGrid',
  'SimViz.cutawayLine',
  'SimViz.metroMap',
  'PhysicsViz.',
  'WaveViz.',
  'ChemViz.',
  'BioMedViz.',
  'CivilViz.',
  'ProjectViz.',
  'FinanceViz.',
  'InteriorViz.',
  'DesignViz.',
  'SketchViz.',
  'MathViz.',
  'AlgoViz.',
  'HanziViz.',
  'LangViz.',
  'GeoViz.',
  'HospitalityViz.',
  'FlowLayout.erdDiagram',
  'EditorialViz.syntaxTree',
];

/**
 * Tier-2 Detector: Iconic real-world visual metaphors & physical objects that do NOT correspond
 * to any pre-baked chart/diagram widget and shine brightest when hand-crafted as a custom `<svg>` + GSAP animation
 * (e.g., Pomodoro Tomato Countdown Clock, Maslow 5-tier Pyramid, Iceberg 10/90 Waterline, Flywheel, Jar of Rocks/Sand).
 */
export function isBespokeSvgMetaphorBeat(beatText: string): boolean {
  const t = (beatText || '').toLowerCase();
  if (!t.trim()) return false;
  return /pomodoro|quả cà chua|đồng hồ cà chua|đồng hồ đếm ngược\s*25|25\s*phút.*5\s*phút|tháp nhu cầu maslow|tháp maslow|tảng băng trôi|nguyên lý tảng băng|10%.*90%.*chìm|bánh đà\s*flywheel|\bflywheel\b|chiếc bình.*(?:sỏi|đá lớn).*cát/i.test(
    t,
  );
}

/** Extracts every concrete offline simulation engine method actually invoked in an H5 HTML document (< 1ms). */
export function extractUsedSimEngines(html?: string | null): string[] {
  if (!html || html.length < 30) return [];
  const found: string[] = [];
  for (const spec of KNOWN_SIM_ENGINE_PATTERNS) {
    if (spec.re.test(html)) found.push(spec.id);
  }
  // Keep specific EChartsViz.<type> engines distinct so EChartsViz.bar does not falsely ban EChartsViz.funnel/waterfall/radar
  if (found.some((id) => id.startsWith('EChartsViz.'))) {
    return found.filter((id) => id !== 'EChartsViz');
  }
  return found;
}

/**
 * Beat-level routing across the registered offline simulation libraries:
 * Inspects ONLY the beat's own content text (`title + narration + diagramLabels`) to unlock
 * specialized domain engines automatically without ANY manual faculty/UI toggle!
 */
export function detectBeatDomainSimCandidates(
  beatText: string,
  hasHardNumbers = false,
): string[] {
  const t = (beatText || '').toLowerCase();
  if (!t.trim()) return [];
  const out: string[] = [];
  const push = (...ids: string[]) => {
    for (const id of ids) {
      if (!out.includes(id)) out.push(id);
    }
  };

  // An orthographic scale exercise needs dimension lines, not perspective.
  if (/đường kích thước|đường gióng|ghi kích thước|dimension line|(?:đo|t[ỉỷ] lệ).{0,20}bản vẽ|bản vẽ.{0,30}1\s*:\s*\d/u.test(t)
      && /bản vẽ|mặt bằng|kích thước|dimension line/u.test(t)) push('SketchViz.drawDimensionLine');
  if (/đồ thị.{0,45}(?:h[oò]a vốn|vị trí|giao điểm)/u.test(t) && /doanh thu|chi phí|vận tốc|tọa độ|vị trí theo thời gian/u.test(t))
    push('MathViz.plotFunction');

  // 0. Genuine 3D Architectural, CAD/BIM (.OBJ/.STL/.GLB), Mechanical, Surface Optimization & Aerodynamic Flow Simulations
  const physClass = classifyPhysicalVsConceptualTopic(t);
  const is3dCadFileModel = hasCadFileModel(t);
  if (is3dCadFileModel) push('ThreeViz.loadModel');

  const is3dExplodedBuilding =
    !is3dCadFileModel &&
    ((/bóc tách.*(?:\b3d\b|ba chiều|không gian|tầng\s*kết cấu|\d+\s*(?:tầng|lớp)\s*(?:kết cấu|chịu lực)|kết cấu.*nhà cao tầng)/i.test(t) ||
      /(?:\b3d\b|ba chiều).*bóc tách.*(?:tầng|lớp|kết cấu|công trình)/i.test(t)) &&
    !/tiết diện dầm|bố trí cốt thép dầm|hàm lượng cốt thép/i.test(t));
  if (is3dExplodedBuilding) push('ThreeViz.explodedArch');

  const is3dSunMassing =
    /sa bàn\s*khối trắng|khối trắng\s*3d|(?:quỹ đạo\s*(?:mặt trời|nắng)|nghiên cứu\s*nắng).*bóng đổ|bóng đổ.*(?:cao ốc|khối tích|sa bàn|tổ hợp)/i.test(
      t,
    );
  if (is3dSunMassing) push('ThreeViz.whiteMassingStage');

  if (
    /(?:lắp ráp|xuyên thấu|cắt mở).*(?:động cơ|tuabin|turbine|buồng nén|trục quay|cơ khí|\b3d\b)|(?:động cơ phản lực|turbofan).*(?:\b3d\b|ba chiều|xuyên thấu|buồng nén|tuabin)/i.test(
      t,
    )
  ) {
    push('ThreeViz.customAssembly');
  }
  if (
    hasExplicitSurfaceEquation(t) || /(?:mặt cong|bề mặt).*(?:z\s*=\s*f|hàm mất mát|gradient|cực tiểu|cực trị|hàm mục tiêu)|z\s*=\s*f\s*\(\s*x\s*,\s*y\s*\)/i.test(
      t,
    )
  ) {
    push('ThreeViz.surfacePlot3D');
  }
  if (
    /trường dòng chảy|trường vận tốc|\brk2\b|khí động học.*(?:vật cản|quanh|tháp|công trình|dòng chảy)|dòng chảy.*uốn quanh/i.test(
      t,
    )
  ) {
    push('SimViz.flowField');
  }
  if (
    /(?:chòm sao\s*vệ tinh|vệ tinh.*quỹ đạo|quỹ đạo\s*(?:thấp|trung bình|địa tĩnh|\bleo\b|\bmeo\b|\bgeo\b)|hệ hành tinh.*3d)/i.test(
      t,
    ) &&
    !/mô hình bohr|lớp vỏ electron/i.test(t)
  ) {
    push('ThreeViz.orbitalSystem');
  }
  if (
    /(?:mặt cắt\s*trụ\s*đồng tâm|trụ\s*đồng tâm\s*3d|cáp quang\s*biển.*(?:\d+\s*lớp|3d|đồng tâm)|(?:mặt cắt|cấu tạo)\s*3d.*cáp quang)/i.test(
      t,
    )
  ) {
    push('ThreeViz.cylinderCutaway');
  }
  if (/mặt cắt\s*sống\s*3d|live\s*section\s*cut|mặt phẳng\s*cắt.*(?:\b3d\b|ba chiều|không gian)/i.test(t)) {
    push('ThreeViz.sectionCut');
  }
  if (
    !is3dCadFileModel &&
    physClass.route === 'cad-3d-physical' &&
    !/đường cong đứng|tầm nhìn hãm xe|trắc dọc|tuyến đường ô\s*tô|biến tần|quy luật\s*v\/f|điều tốc động cơ|nghịch lưu|spwm|chỉnh lưu|điện tử công suất/i.test(t)
  ) {
    push('Cad3DViz.assemble');
  }
  const isLlmAiAgentTopic = /\b(?:ai\s*agent|agentic|llm|rag|react\s*loop|tool.?call|prompt|chatbot)\b|trợ lý ai|tác tử ai/i.test(t);
  if (!isLlmAiAgentTopic && /đám đông\s*tác tử|quần thể\s*tác tử|mô phỏng\s*tác tử|agent-?based/i.test(t)) {
    push('SimViz.agentSim');
  }

  // 1. Physics, Electronics, Power Systems, Control & Mechanics (PhysicsViz + WaveViz)
  const isExplicitOscilloscope = /oscilloscope|dao động ký|máy hiện sóng|màn hình hiện sóng|graticule/i.test(t);
  if (isExplicitOscilloscope) push('PhysicsViz.oscilloscope');
  if (/cầu\s*h(?![\p{L}\p{N}])|h-?bridge|đảo chiều.*động cơ/iu.test(t)) push('PhysicsViz.hBridge');
  if (/buck\s*converter|mạch\s*buck|nguồn xung hạ áp|mạch hạ áp|giảm áp\s*dc/i.test(t)) push('PhysicsViz.buckConverter');
  if (
    !/buck\s*converter|mạch\s*buck|\bbuck\b|nguồn xung hạ áp|mạch hạ áp|cầu\s*h(?![\p{L}\p{N}])|h-?bridge/iu.test(t) &&
    !((/thyristor|\bscr\b|góc kích|diode công suất/i.test(t)) && !/\bmosfet\b/i.test(t)) &&
    /mosfet|transistor khóa|cực cổng|r_?gate/i.test(t)
  ) {
    push('PhysicsViz.mosfetSwitch');
  }
  if (/op-?amp|khuếch đại thuật toán|khuếch đại\s*(?:đảo|không đảo|vi sai)|mạch đệm lặp điện áp|voltage follower/i.test(t)) {
    push('PhysicsViz.opAmp');
  }
  if ((/\bpid\b|kp\b.*ki\b/i.test(t) || /bậc (?:hai|2)|second.order/iu.test(t)) && STEP_TOPIC.test(t)) push('PhysicsViz.pidStepResponse');
  if (supportsBodeModel(t) && /\bbode\b|đáp ứng tần số|biên độ.*pha|tần số cắt/i.test(t)) push('PhysicsViz.bodePlot');
  if (/lưới điện|trào lưu công suất|trạm biến áp|110kv|220kv|500kv|sơ đồ đơn tuyến/i.test(t)) push('PhysicsViz.powerGrid');
  if (
    !isExplicitOscilloscope &&
    !/mosfet|buck\s*converter|cầu\s*h\b|h-?bridge/i.test(t) &&
    (/sóng hình sin.*lệch pha|dao động tắt dần|\bpwm\b.*(?:hệ số lấp đầy|duty|chu kỳ xung)|hệ số lấp đầy.*pwm/i.test(t))
  ) {
    push('PhysicsViz.oscilloscope');
  }
  if (
    !/móng\s*(?:đơn|băng|bè|cọc|nông|sâu)|chống chọc thủng|áp lực đáy móng|chân cột|động đất|tcvn\s*9386|chu kỳ\s*(?:dao động|t1)|lực cắt đáy|lực quán tính|nhà cao tầng/i.test(t) &&
    /dầm chịu|mô-?men uốn|lực cắt|độ võng|sức bền vật liệu/i.test(t) &&
    subjectEngineAllowed('PhysicsViz.beamStress', t)
  ) {
    push('PhysicsViz.beamStress');
  }
  if (
    !/tổng kết|khép lại|ứng dụng vào đồ án|đồ án kiến trúc|quy trình thiết kế|kiểm tra cấu tạo/i.test(t) &&
    /(?:véc-?tơ|vectơ).{0,25}vận tốc|véc-?tơ\s*lực|vectơ\s*lực|tổng hợp.*lực|lực đồng quy|quy tắc hình bình hành|hợp lực|phân tích lực|lực ma sát|mặt phẳng nghiêng|cân bằng tĩnh|lực căng dây|lực nâng.*lực cản/i.test(t)
  ) {
    push('PhysicsViz.vectorDiagram');
  }
  if (
    !isExplicitOscilloscope &&
    /mạch điện|mạch phân áp|điện trở hạn dòng|mạch nối tiếp|mạch song song|\brlc\b|định luật ohm|kirchhoff|điện trở.*(?:tụ điện|cuộn|led)|cuộn cảm.*tụ điện/i.test(t)
  ) {
    push('PhysicsViz.circuit');
  }
  if (DIGITAL_TIMING_TOPIC.test(t)) push('WaveViz.timing');

  // 2. Clinical Medicine, Physiology & Pharmacology (BioMedViz — evaluated BEFORE generic ChemViz.molecule "phân tử"!)
  const isBioMedPhysiology =
    /điện tâm đồ|\becg\b|\bekg\b|nhịp xoang|phức bộ qrs|spo2|nhịp tim|dược động học|nồng độ thuốc|cửa sổ điều trị|\bcmax\b|\bauc\b|bán thải|liều dùng|synapse|xináp|dẫn truyền thần kinh|túi xináp|khe synap|thụ thể sau synap|màng tế bào|lớp kép phospholipid|phospholipid bilayer|kênh ion|xuyên màng|thẩm thấu|vận chuyển qua màng/i.test(
      t,
    );
  if (/điện tâm đồ|\becg\b|\bekg\b|nhịp xoang|phức bộ qrs|spo2|nhịp tim/i.test(t)) push('BioMedViz.ecgMonitor');
  if (!/\bwcag\b|tương phản\s*(?:màu|chữ)|bao bì/i.test(t) && /dược động học|nồng độ thuốc|cửa sổ điều trị|\bcmax\b|\bauc\b|bán thải|liều dùng/i.test(t)) {
    push('BioMedViz.pkCurve');
  }
  if (/synapse|xináp|dẫn truyền thần kinh|túi xináp|khe synap|chất dẫn truyền|dopamine|serotonin|acetylcholine/i.test(t)) push('BioMedViz.synapse');
  if (/màng tế bào|lớp kép phospholipid|phospholipid bilayer|kênh ion|xuyên màng|thẩm thấu|vận chuyển qua màng/i.test(t)) push('BioMedViz.cellMembrane');

  // 3. Chemistry, Atomic Bohr Shell & Molecular Biology (ChemViz + ThreeViz.helixStructure)
  if (/mô hình bohr|lớp vỏ electron|quỹ đạo electron|nguyên tử.*proton/i.test(t)) push('ChemViz.bohrAtom');
  if (/phản ứng hóa học|phương trình hóa học|chất tham gia|sản phẩm phản ứng|kết tủa|oxi hóa|xúc tác/i.test(t)) push('ChemViz.reaction');
  const isDnaOrHelix =
    /xoắn kép|\badn\b|\bdna\b|\barn\b|cặp bazơ|adenine|thymine|guanine|cytosine|sao chép adn|phiên mã|\ba\s*[-–=]\s*t\b.*\bg\s*[-–≡=]\s*[xc]\b/i.test(
      t,
    );
  if (isDnaOrHelix) {
    if (/\b3d\b|ba chiều|không gian/i.test(t)) push('ThreeViz.helixStructure', 'ChemViz.dnaHelix');
    else push('ChemViz.dnaHelix', 'ThreeViz.helixStructure');
  }
  if (
    !isDnaOrHelix &&
    !isBioMedPhysiology &&
    /phân tử|liên kết cộng hóa trị|benzen|ethanol|methane|cấu tạo phân tử|h2o|ch4|c6h6/i.test(t)
  ) {
    push('ChemViz.molecule');
  }

  // 4. Civil Engineering, Hydraulics & Project Management (CivilViz + ProjectViz)
  if (/áo đường|kết cấu mặt đường|bê tông nhựa|cấp phối đá dăm|tcvn 4054|siêu cao.*(?:đường|làn xe|mặt cắt)|độ dốc ngang.*mặt đường|nền đất đắp\s*k9[58]|rãnh biên.*(?:taluy|nền đường)/i.test(t)) {
    push('CivilViz.roadSection');
  }
  if (!is3dExplodedBuilding && /cốt thép|bê tông cốt thép|\bbtct\b|thép đai|tiết diện dầm|tcvn 5574/i.test(t)) {
    push('CivilViz.rebarSection');
  }
  if (/nút giao thông|chu kỳ đèn|pha đèn tín hiệu|lưu lượng xe/i.test(t)) push('CivilViz.intersectionSim');
  if (/mạng lưới cấp nước|thoát nước đô thị|áp lực thủy lực|epanet|swmm/i.test(t)) push('CivilViz.hydraulicNet');
  if (/đường găng|\bcpm\b|sơ đồ gantt|tiến độ thi công|tiến độ dự án/i.test(t)) push('ProjectViz.cpmGantt');
  if (!/bézier|bezier|de\s*casteljau|pen\s*tool|đồ họa vector|calligraphy|logo/i.test(t) && (/\bevm\b|giá trị thu được|đường cong chữ s|s-curve|\bcpi\b.*\bspi\b/i.test(t))) {
    push('ProjectViz.evmCurve');
  }
  if (/bóc tách khối lượng|bảng dự toán|\bboq\b|định mức dự toán/i.test(t)) push('ProjectViz.boqTable');

  // 5. Finance, Accounting & International Trade (FinanceViz)
  if (/incoterms|\bfob\b|\bcif\b|\bddp\b|\bexw\b|giao hàng lên tàu|cảng xếp/i.test(t)) push('FinanceViz.incoterms');
  if (/nến nhật|biểu đồ nến|\bohlc\b|thị trường chứng khoán|vùng kháng cự|hỗ trợ giá/i.test(t)) push('FinanceViz.candlestick');
  if (hasHardNumbers && /\bnpv\b|\birr\b|chiết khấu dòng tiền|hiện giá thuần|thời gian hoàn vốn/i.test(t)) push('FinanceViz.npvCashflow');
  if (hasHardNumbers && /tài khoản chữ t|định khoản|bút toán nợ.*có|\btk\s*\d{3}\b/i.test(t)) push('FinanceViz.tAccountLedger');
  // Only trigger FinanceViz.sankey when explicitly requested ("sankey"); do not hijack generic capital/budget/revenue flows into the repetitive flat ribbon!
  if (/\bsankey\b/i.test(t)) push('FinanceViz.sankey');

  // 6. Geography, Urban Planning & Hospitality/Tourism (HospitalityViz + GeoViz)
  const isNonResidentialFloorPlan =
    /mái\s*(?:bằng|dốc|nhà)|thoát nước mái|độ dốc mái|phễu thu|giảng đường|hội trường|khán phòng|nhà hát|sóng âm|âm học|quang học|phản xạ âm|quy hoạch|đô thị/i.test(
      t,
    );
  const isInteriorFloorOrErgonomicTopic =
    !isNonResidentialFloorPlan &&
    /mặt bằng\s*(?:nội thất|tầng|tổ chức không gian|phòng\s*(?:khách|ăn|ngủ|bếp))|bố trí\s*(?:mặt bằng|nội thất)|liên hoàn\s*tầng|công năng\s*tầng|phân chia\s*công năng|tam giác\s*(?:công năng\s*)?bếp|khoảng\s*(?:hở|kéo)\s*ghế|nhân trắc học|tỷ lệ\s*1\s*:\s*50|sofa.*bàn trà/i.test(
      t,
    );
  const isParcelOrLotScale =
    !is3dSunMassing &&
    !isInteriorFloorOrErgonomicTopic &&
    /lô đất|thửa đất|nhà phố|nhà ống|biệt thự|nhà ở riêng lẻ|\b\d+\s*m[²2]\b|\b\d+\s*m\s*[x×]\s*\d+\s*m\b/i.test(t) &&
    !/\btod\b|ga metro|quy hoạch phân khu|quy hoạch chung đô thị|tổ hợp cao ốc|bóng đổ.*cao ốc/i.test(t);
  const isUrbanOverviewOrClosing =
    /bản chất quy hoạch|nhập môn|định nghĩa đô thị|tổng kết|khép lại|ứng dụng vào đồ án|đồ án quy hoạch|quy trình thiết kế/i.test(
      t,
    );
  if (isParcelOrLotScale && /mật độ xây dựng|khoảng lùi|diện tích xây dựng|chỉ giới|sân vườn|chừa thoáng/i.test(t)) {
    push('InteriorViz.lotSetback');
  } else if (
    !isUrbanOverviewOrClosing &&
    /\btod\b|đẳng thời|vòng (?:đồng thời|tiếp cận|đi bộ)|bán kính đi bộ|ga metro|mô hình nén|bản đồ phân khu|sơ đồ phân khu|zoning/i.test(
      t,
    )
  ) {
    push('GeoViz.urbanZoning');
  }
  const isTableSettingTopic = /bài trí bàn tiệc|set[\s-]*up bàn(?:\s*ăn|\s*tiệc)?|fine[ -]?dining|bàn tiệc\s*(?:âu|á)|tiệc âu|tiệc á/i.test(t);
  const isTourCostingTopic =
    /chiết tính\s*(?:giá\s*)?(?:thành\s*)?tour|định giá\s*tour|giá thành\s*tour|chi phí\s*đoàn\s*khách|\bfoc\b.*\bpax\b|\bpax\b.*\bfoc\b|giá\s*net.*giá\s*(?:bán\s*)?gross|điểm\s*hòa\s*vốn.*tour/i.test(
      t,
    );
  const isRevparTopic = /\brevpar\b|\badr\b.*(?:công suất|occupancy|phòng)|(?:công suất\s*phòng|occupancy).*(?:\badr\b|doanh thu\s*khách\s*sạn|buồng\s*phòng)|quản trị\s*doanh thu\s*khách\s*sạn|vận hành\s*khách\s*sạn.*công suất\s*phòng/i.test(t);
  if (isTableSettingTopic) push('HospitalityViz.tableSetting');
  if (isTourCostingTopic) push('HospitalityViz.tourCosting');
  if (isRevparTopic) push('HospitalityViz.revparKpi');
  if (
    (/bản đồ\s*(?:hành trình|địa lý|du lịch|thế giới|việt nam)|bản đồ\s*tuyến\s*(?:du lịch|di sản|hàng không|đường bay|xe buýt)|tuyến\s*(?:du lịch|hành trình|di sản|hàng không|đường bay)|hành trình\s*xuyên\s*việt|con đường\s*di sản|hành lang\s*đường bay|đường bay\s*quốc tế|hoàng\s*sa.*trường\s*sa/i.test(
      t,
    ) ||
      (!isTourCostingTopic && !isRevparTopic && !isTableSettingTopic && /hội an.*(?:huế|đà nẵng|phong nha)|hà nội.*(?:hạ long|sa pa|ninh bình).*bản đồ/i.test(t)))
  ) {
    push('GeoViz.mount');
  }

  // 7. Foreign Languages & Linguistics (HanziViz + EditorialViz + WhiteboardViz)
  // Guard: Japanese lessons (Hiragana/Katakana/JLPT/Romaji/Jikoshoukai) contain Kanji [\u4e00-\u9fff] —
  // NEVER hijack a Japanese conversation/grammar slide into Chinese HanziViz Tianzige stroke grids unless it explicitly teaches stroke order!
  const isJapaneseLesson = /[\u3040-\u30ff]|tiếng nhật|\bjlpt\b|\bn[1-5]\b|hiragana|katakana|romaji|jikoshoukai|ojigi|keirei|yoroshiku|hajimemashite|desu\s*\/\s*masu/i.test(t);
  const explicitStrokeStudy = /thứ tự nét|bút thuận|tập viết chữ hán|ô điền tự|tianzige|bộ thủ|nét bút|nét chữ hán|độc thể|hợp thể|chữ hội ý|chữ hình thanh|cấu tạo chữ hán/i.test(t);
  const isChineseTopic =
    /chữ hán|hán ngữ|tiếng trung|pinyin|\bhsk\b|ô điền tự|tianzige/i.test(t) ||
    (!isJapaneseLesson && /bút thuận|[\u4e00-\u9fff]/i.test(t));
  const isChineseToneTopic =
    isChineseTopic &&
    /thanh điệu|4\s*thanh|bốn\s*thanh|biến điệu|thang\s*(?:cao độ\s*)?5\s*bậc|55.*35.*214.*51|\b214\b.*\b35\b|thanh\s*1.*thanh\s*2/i.test(t);
  const isChineseRubySentenceTopic =
    isChineseTopic &&
    !isChineseToneTopic &&
    !explicitStrokeStudy &&
    /mẫu câu|hội thoại|ghép câu|phiên âm\s*(?:cả\s*)?câu|trật tự\s*(?:câu|từ|ngữ pháp)|cấu trúc\s*(?:câu|ngữ pháp)|giao tiếp\s*(?:đón khách|sân bay|thương mại.*câu)|ruby/i.test(
      t,
    );
  const isChineseGrammarComparisonOnly =
    /hỏi số lượng|số dưới\s*\d+|chỉ thay đổi|trợ từ|động từ năng nguyện|phó từ|liên từ|so sánh.*cách dùng/i.test(t) &&
    !/thứ tự nét|bút thuận|tập viết|ô điền tự|tianzige|bộ thủ|nét bút|nét chữ|độc thể|hợp thể|chữ hội ý|chữ hình thanh|cấu tạo chữ hán/i.test(
      t,
    );
  const isChineseStrokeTopic =
    explicitStrokeStudy ||
    (isChineseTopic &&
      !isJapaneseLesson &&
      !isChineseToneTopic &&
      !isChineseRubySentenceTopic &&
      !isChineseGrammarComparisonOnly &&
      /[\u4e00-\u9fff]/.test(t));

  if (isChineseToneTopic) push('HanziViz.toneCurve');
  if (isChineseRubySentenceTopic) push('HanziViz.rubySentence');
  if (isChineseStrokeTopic) push('HanziViz.mount');
  if (!isChineseToneTopic && !isChineseRubySentenceTopic && !isChineseStrokeTopic && /thanh điệu tiếng trung|4 thanh điệu|pinyin/i.test(t)) {
    push('HanziViz.toneCurve', 'HanziViz.rubySentence');
  }
  const negativeSentence = /(?:cấu trúc|trật tự từ|thành phần) (?:của )?(?:câu )?phủ định/i.test(t) && /tiếng anh|\b(?:not|never)\b/i.test(t);
  if (negativeSentence ||
    /cây cú pháp|syntax\s*tree|constituency\s*tree|phân tích\s*cú pháp|\bs\s*(?:→|->)\s*np\b/i.test(t) ||
    (!isChineseTopic && /cụm danh từ.*cụm động từ/i.test(t))
  ) {
    push('EditorialViz.syntaxTree', 'WhiteboardViz.sketchFlow');
  }
  const headChunk = t.trim().slice(0, 120);
  const isDialogueOrPlanTitle = /^(?:hội thoại|dialogue|kế hoạch|tổng kết|flashcard|từ vựng|thử thách|phản xạ|đối chiếu|mô hình star|tỷ lệ thời lượng)/i.test(headChunk);
  if (
    !isChineseTopic &&
    !isDialogueOrPlanTitle &&
    /ngữ điệu(?:\s*tiếng anh)?|intonation|lên giọng|hạ giọng|xuống giọng|trọng âm(?:\s*từ|\s*câu)|word\s*stress|sentence\s*stress|rising\s*(?:tone|intonation)|falling\s*(?:tone|intonation)|rise-?fall/i.test(
      headChunk,
    )
  ) {
    push('EditorialViz.englishIntonation');
  }
  const isTechOrCsTopic =
    /\bcntt\b|học máy|machine learning|deep learning|cây quyết định|decision tree|phân loại|hồi quy|xếp hạng|đặc trưng|nhãn dữ liệu|thuật toán|mạng máy tính|lập trình|python|javascript|sql|database|csdl|vector\s*db|\brag\b|\bllm\b|neural|nơ-?ron|perceptron|firewall|router|\bcidr\b|subnet|\btcp\b|\bosi\b|\bbfs\b|\bdfs\b|a\*|call stack|\bheap\b|con trỏ|deadlock|b-?tree/i.test(
      t,
    );
  const isLangDomainBeat =
    !isTechOrCsTopic &&
    /tiếng anh|tiếng trung|tiếng nhật|ngoại ngữ|ngữ pháp|mệnh đề|câu cụt|mảnh câu|câu chạy|run-on|fragment|comma splice|fused sentence|cụm giới từ|chủ ngữ|động từ|tân ngữ|trợ từ|fanboys|gerund|infinitive|hội thoại|dialogue|gọi món|phỏng vấn|chào hỏi|tự giới thiệu|kanji|bộ thủ|pitch accent|furigana|romaji|hiragana|katakana|business english|writing basics|sentence writing|agreement|hòa hợp|chia động từ|thêm\s*-e?s|nhóm đuôi|chính tả|bất quy tắc|ngôi thứ|\bipa\b|[\u3040-\u30ff]/i.test(
      t,
    );
  const isJapaneseBeat = /tiếng nhật|nhật bản|hiragana|katakana|furigana|romaji|kanji|jikoshoukai|yoroshiku|ojigi|desu|masu|pitch accent|[\u3040-\u30ff]/i.test(t);
  if (isLangDomainBeat) {
    // 7a. Japanese Pitch Accent Skyline (distinct from Chinese 4 tones!)
    if (isJapaneseBeat && /pitch\s*accent|cao độ|trọng âm|heiban|atamadaka|nakadaka|odaka|lên xuống giọng|nhấn giọng/i.test(t)) {
      push('LangViz.jpPitchSkyline');
    }
    // 7b. Kanji / Hanzi Radical Breakdown
    if (/bộ thủ|tách chữ|cấu tạo chữ|chiết tự|radical|kanji.*(?:nghĩa|bộ)|(?:chữ hán|hán tự).*(?:bộ|cấu tạo|ghép)/i.test(t)) {
      push('LangViz.radicalBreakdown');
    }
    // 7c. Conversational 2-role Dialogue Stage
    if (/hội thoại|dialogue|đối thoại|tình huống giao tiếp|gọi món tại|đặt trà sữa|hỏi đường|tự giới thiệu|mẫu câu giao tiếp|nhân viên.*khách|khách.*nhân viên/i.test(t)) {
      push('LangViz.dialogueStage');
    }
    // 7d. English / Verb Tense Timeline (Past <- NOW -> Future):
    // STRICTLY trigger ONLY when comparing >= 2 distinct tenses/aspects across time (NEVER for single-tense conjugation like "Động từ To Be ở thì hiện tại"!)
    const mentionsPast = /quá khứ|\bpast\b/i.test(t);
    const mentionsPresent = /hiện tại|\bpresent\b/i.test(t);
    const mentionsFuture = /tương lai|\bfuture\b/i.test(t);
    const mentionsAspectContrast =
      /(?:simple|đơn).*(?:continuous|tiếp diễn|perfect|hoàn thành)|(?:continuous|tiếp diễn|perfect|hoàn thành).*(?:simple|đơn)|12\s*thì|các\s*thì|so sánh\s*thì|phân biệt\s*thì|trục thời gian.*thì/i.test(t);
    const tenseCount = (mentionsPast ? 1 : 0) + (mentionsPresent ? 1 : 0) + (mentionsFuture ? 1 : 0);
    if (!isChineseTopic && (tenseCount >= 2 || mentionsAspectContrast)) {
      push('LangViz.tenseTimeline');
    }
    // 7e. Sentence Surgery (BBC Learning English live red-pen editing: errors, fragments, run-ons, prepositional filtering, verb contrasts, tense shifts, capitalization, confusing words & spelling)
    if (
      /lỗi\s*(?:lặp quá khứ|câu|ngữ pháp|sai|dịch|nhảy thì|viết hoa|chính tả)|nhảy thì|nhất quán thì|consistent.*tense|viết hoa|capitaliz|danh từ riêng|danh từ chung|proper noun|chữ cái đầu|từ dễ (?:gây )?nhầm lẫn|confusing words|commonly confused|homophone|chính tả|spelling|sáo ngữ|clich[eé]|câu cụt|mảnh câu|fragment|câu chạy|run-on|comma splice|fused sentence|lọc cụm giới từ|bỏ cụm giới từ|phân biệt\s*(?:action|linking|gerund|động từ|từ)|sửa lỗi|chữa lỗi|biên tập|thực hành.*exercise|vá mảnh|chẩn đoán|cách sửa|sai\s*(?:vs|↔|và)\s*(?:đúng|chuẩn)|gỡ rối đoạn văn|bẫy\s*(?:gây|chữ\s*-s)|cái bẫy/i.test(
        t,
      )
    ) {
      push('LangViz.sentenceSurgery');
    }
    // 7f. Subject–Verb Conjugation Board (To Be / To Have / To Do, irregular verb forms & word-pair tables)
    if (
      /động từ to\s*(?:be|have|do)|bảng chia|chia động từ|bất quy tắc|ngôi thứ nhất.*ngôi thứ hai.*ngôi thứ ba|cặp từ dễ nhầm|bảng (?:phân biệt|từ)/i.test(t)
    ) {
      push('LangViz.conjugationBoard');
    }
    // 7g. Lego Word-Order Sentence Builder (Duolingo POS color blocks & SVO <-> SOV / clause reordering / verb conjugation rules)
    if (
      /mẫu câu|ghép câu|trật tự từ|cấu trúc câu|chủ ngữ.*động từ|tân ngữ|fanboys|liên từ|mệnh đề phụ thuộc|từ phụ thuộc|đảo ngữ|câu hỏi|trợ từ|s\s*[-–]\s*v|s\s*[-–]\s*o\s*[-–]\s*v|chủ ngữ ghép|compound subject|đại từ thay thế|quy tắc thêm\s*-e?s|nhóm đuôi|chia động từ|hòa hợp|ngôi thứ|số ít.*số nhiều|bất quy tắc|động từ to\s*(?:be|have|do)/i.test(
        t,
      )
    ) {
      push('LangViz.legoSentence');
    }
  }
  const wordAffix = /tiền tố|hậu tố|prefix|suffix/i.test(t) && /từ vựng|gốc từ|từ gốc|từ loại|từ phái sinh|tiếng anh|hình vị|affix|(?:tiền tố|hậu tố)\s+[“"']?(?:[a-z]+-|-[a-z]+)/i.test(t);
  if (wordAffix || /từ vựng trọng tâm|gốc từ|collocation|phrasal verb|từ đồng nghĩa|từ trái nghĩa/i.test(t)) {
    push('WhiteboardViz.conceptPin', 'MetaphorViz.splitArena');
  }

  // 8. Graphic Design & Interior Architecture (DesignViz + InteriorViz)
  const isLightingLayersBeat =
    /3\s*lớp\s*ánh sáng|ba\s*lớp\s*ánh sáng|ambient.*task.*accent|chiếu sáng\s*(?:3|ba)\s*lớp/i.test(t);
  const is603010Topic =
    !isLightingLayersBeat &&
    !/trước và sau|trước\s*[–-]\s*sau|before.*after|tổng kết|khép lại|ứng dụng.*đồ án|quy trình.*đồ án/i.test(t) &&
    /60\s*[-–/]\s*30\s*[-–/]\s*10|tỷ lệ phối màu\s*60|màu chủ đạo.*màu bổ trợ.*màu nhấn/i.test(t);
  if (is603010Topic) {
    push('DesignViz.palette603010');
  }
  if (!is603010Topic && /tương phản\s*(?:màu|chữ)|\bwcag\b|tỷ lệ tương phản|4[.,]5\s*:\s*1|7[.,]0?\s*:\s*1|tiếp cận\s*thị giác.*màu/i.test(t)) {
    push('DesignViz.wcagContrast');
  }
  if (isLightingLayersBeat) {
    push('MetaphorViz.nestedLayers', 'InteriorViz.lighting3d');
  }
  const isKelvin3dLighting =
    /kelvin|\b(?:2700|3000|4000|5000|5500|6500)\s*k\b|chỉ số hoàn màu|\bcri\b.*(?:≥|ra\b|\d{2})|nhiệt độ màu.*(?:ánh sáng|chiếu sáng|đèn|studio|trưng bày|bảo tàng|nội thất)|chiếu sáng\s*(?:nội thất|studio|bảo tàng|trưng bày)/i.test(
      t,
    );
  if (isKelvin3dLighting) {
    push('InteriorViz.lighting3d');
  }
  if (
    !isKelvin3dLighting &&
    /bánh xe màu|vòng tuần hoàn màu|vòng thuần sắc|màu bổ túc|bổ túc xen kẽ|màu tương đồng|phối màu bộ ba|bộ bốn màu|phối màu vuông|chữ nhật đôi|phối màu đơn sắc|hòa sắc đơn sắc|monochromatic|tương phản nóng\s*[–-]\s*lạnh|warm[\s-]*cool|square\s*harmony|triadic|analogous|complementary|split[\s-]*comp|tetradic|hòa sắc|hệ màu\s*rgb.*cmyk/i.test(
      t,
    )
  ) {
    push('DesignViz.colorWheel');
  }
  if (
    !/định dạng\s*font|otf.*ttf|quy trình.*sáng tạo|ứng dụng.*đồ án|khung[\s–-]*vách|nhà cao tầng|biến dạng|chuyển vị|vách cứng|kết cấu|động đất|địa hình/i.test(t) &&
    /đường cong\s*(?:bézier|chữ\s*s)|bezier|de\s*casteljau|điểm neo\s*cực trị|tay đòn.*(?:điều khiển|tiếp tuyến)|điểm neo.*tay đòn/i.test(t)
  ) {
    push('DesignViz.bezierLab');
  }
  if (
    !/nội thất|không gian nội thất|phòng khách|phòng ngủ|mặt bằng kiến trúc/i.test(t) &&
    /lưới\s*(?:typography|bố cục|giao diện|áp phích|12\s*cột|8\s*cột|6\s*cột|4\s*cột)|(?:swiss|bauhaus|mobile)\s*(?:\d+-?column\s*)?grid|tỷ lệ chữ\s*modular|modular\s*scale|thang\s*(?:tỷ lệ|cỡ)\s*chữ|minor\s*third|major\s*third|giải phẫu chữ|cap[\s-]*height|x-?height|baseline.*(?:chữ|typography)/i.test(t)
  ) {
    push('DesignViz.typeGrid');
  }
  if (
    !/hội trường|giảng đường|khán phòng|nhà hát|âm học|hút âm|tiêu âm|dội âm|tán âm|vang âm/i.test(t) &&
    /nhiệt độ màu|kelvin|3000k|6500k|chiếu sáng nội thất/i.test(t)
  ) {
    push('InteriorViz.lighting3d');
  }
  const isHumanProportionCanon =
    /tỷ lệ\s*(?:cơ thể|con người|8\s*đầu|tám\s*đầu)|tỉ lệ\s*(?:cơ thể|con người|8\s*đầu|tám\s*đầu)|vitruvian|modulor|thước tỷ lệ người|giải phẫu\s*mỹ thuật|thiết kế nhân vật.*8\s*đầu/i.test(
      t,
    );
  if (
    !isHumanProportionCanon &&
    !isNonResidentialFloorPlan &&
    /mặt bằng nội thất|bố trí mặt bằng|mặt bằng\s*phòng\s*(?:khách|ăn|ngủ|bếp)|bố trí\s*nội thất|tam giác bếp|khoảng\s*(?:hở|lùi|kéo)\s*ghế|nhân trắc học.*(?:phòng|nội thất|bếp|bàn|ghế|lối đi)|luồng giao thông phòng|liên hoàn tầng|công năng tầng|mặt bằng tầng|phân chia công năng|phòng khách.*bếp|phòng ngủ master/i.test(t)
  ) {
    push('InteriorViz.floorPlan');
  }
  if (/kính low-?e|kính hộp|kính\s*2\s*lớp|kính cách nhiệt|phản xạ tia uv|cản tia uv|tia hồng ngoại.*kính|bức xạ nhiệt.*kính/i.test(t)) {
    push('InteriorViz.glazingOptics', 'MetaphorViz.prismFilter');
  }
  if (
    !/tổng kết|khép lại|ứng dụng.*đồ án|đồ án kiến trúc|quy trình thiết kế/i.test(t) &&
    /bảng vật liệu|bảng phối\s*(?:hợp\s*)?(?:chất liệu|vật liệu|\bcmf\b)|\bcmf\b.*(?:vật liệu|bề mặt|công nghiệp|lrv)|color[\s·-]*material[\s·-]*finish|moodboard\s*(?:vật liệu|nội thất|chất liệu)|hệ số phản xạ sáng|\blrv\b.*(?:vật liệu|bề mặt|nội thất|công nghiệp)|terrazzo|veneer|vật liệu hoàn thiện/i.test(
      t,
    )
  ) {
    push('InteriorViz.materialBoard');
  }
  if (/mặt cắt thông gió|giếng trời|đối lưu không khí|thông gió ống khói|hiệu ứng ống khói/i.test(t)) push('InteriorViz.sectionCut');

  // 8b. Fine Arts, Architectural Hand-Sketching & Composition (SketchViz)
  if (
    !/lưới\s*(?:typography|bố cục|giao diện|áp phích|12\s*cột|8\s*cột|6\s*cột|4\s*cột)|(?:swiss|bauhaus|mobile)\s*(?:\d+-?column\s*)?grid|giải phẫu chữ|cap[\s-]*height|modular\s*scale|thang\s*(?:tỷ lệ|cỡ)\s*chữ|tỷ lệ chữ\s*modular/i.test(t) &&
    /tỷ lệ vàng|tỉ lệ vàng|fibonacci|1[.,]618|xoắn ốc vàng|golden\s*(?:ratio|spiral)|quy tắc\s*(?:một phần ba|1\s*\/\s*3)|rule\s*of\s*thirds|lưới\s*3\s*[x×]\s*3|đối xứng động|dynamic\s*symmetry|đường chéo\s*(?:baroque|đối ứng|động)/i.test(t)
  ) {
    push('SketchViz.drawGoldenRatio');
  }
  if (/phối cảnh\s*(?:1|2|một|hai)?\s*điểm tụ|góc\s*(?:nhìn\s*)?(?:chim bay|mắt chim|mắt kiến)|bird'?s?-?eye|worm'?s?-?eye|điểm tụ.*đường chân trời|đường chân trời.*điểm tụ|ký họa phối cảnh|hình họa phối cảnh|luật phối cảnh|chiaroscuro|5\s*(?:vùng\s*)?sắc độ|sắc độ sáng tối|bóng tối bản thân.*bóng đổ/i.test(t)) {
    push('SketchViz.drawPerspectiveBox');
  }
  if (isHumanProportionCanon || /nhân trắc học.*tỷ lệ|tầm tay với.*chiều cao đứng/i.test(t)) {
    push('SketchViz.drawHumanScale');
  }

  // 9. Calculus, Linear Algebra & Textbook Oxyz 3D Spatial Geometry (MathViz)
  if (/tổng riemann|lát cắt riemann|tích phân xác định.*diện tích|xấp xỉ diện tích dưới đường cong/i.test(t)) {
    push('MathViz.plotRiemannSum');
  }
  if (/tiếp tuyến.*(?:đạo hàm|đồ thị|đường cong)|hệ số góc tiếp tuyến|đạo hàm tại\s*(?:một\s*)?điểm|f'\s*\(\s*x/i.test(t)) {
    push('MathViz.plotTangent');
  }
  if (/biến đổi tuyến tính|ma trận biến đổi|định thức.*diện tích|vectơ cơ sở|không gian vectơ.*ma trận/i.test(t)) {
    push('MathViz.drawMatrixGrid');
  }
  if (/hình chóp|hình hộp chữ nhật|lăng trụ|tứ diện|khối đa diện|cạnh khuất.*nét đứt|vuông góc với mặt đáy|thiết diện.*hình chóp|\boxyz\b.*(?:mặt phẳng|hình chóp|tứ diện)/i.test(t)) {
    push('MathViz.drawPolyhedron');
  }
  if (/khảo sát hàm số|đồ thị hàm số|tích phân|đạo hàm/i.test(t)) push('MathViz.createAxes2D');
  if (/trục (?:năm|thời gian)|dòng thời gian|niên biểu|mốc (?:lịch sử|sự kiện)/i.test(t) && new Set(t.match(/\b(?:1\d{3}|20\d{2})\b/g)).size>=2) push('EditorialViz.timeline');
  if (/đồ thị (?:của )?hàm số|vẽ hàm số|đồ thị (?:tọa độ|vận tốc).*(?:thời gian|theo t)/i.test(t)) push('MathViz.plotFunction');
  if (
    !/khảo sát hàm số|đồ thị hàm số|lát cắt riemann|tổng riemann|hệ số góc tiếp tuyến|ma trận biến đổi|hình chóp|khối đa diện/i.test(t) &&
    /(?:biến đổi|chứng minh|dẫn giải|khai triển)\s*(?:từng bước\s*)?(?:công thức|định lý|đẳng thức|phương trình)|hoàn thành bình phương|công thức nghiệm.*bậc hai|định lý\s*bayes|\bkatex\b|\blatex\b/i.test(t)
  ) {
    push('MathViz.renderTex');
  }

  // 10. Database ERD, Computer Science, AI Neural Networks & CLI/Code (FlowLayout.erdDiagram + AlgoViz)
  if (/\berd\b|sơ đồ thực thể|lược đồ quan hệ|khóa chính.*khóa ngoại|khóa ngoại.*khóa chính|\bpk\b.*\bfk\b|\bforeign key\b|quan hệ\s*1\s*[-:–]\s*n|quan hệ một\s*[-–]?\s*nhiều|lược đồ bảng csdl/i.test(t)) {
    push('FlowLayout.erdDiagram');
  }
  if (/mạng nơ-?ron|neural network|lan truyền tiến|lan truyền ngược|hidden layer/i.test(t)) push('AlgoViz.neuralNet');
  if (/perceptron|hàm kích hoạt|relu|sigmoid|trọng số w_?i/i.test(t)) push('AlgoViz.singleNeuron');
  if (
    namedSortAlgorithm(t) || /thuật toán sắp xếp|sắp xếp mảng|hoán đổi phần tử mảng|(?:so sánh|hoán đổi).*(?:cặp kề|nghịch thế|thứ tự tăng dần)/i.test(
      t,
    )
  ) {
    push('AlgoViz.arraySort');
  }
  if (
    // Naming a search algorithm in a comparison of counts does not
    // make the scene a code walkthrough. Preserve an explicit trace request.
    (!/biểu đồ (?:cột|thanh)|so sánh số (?:lần|bước|phép)|số (?:lần|phép) so sánh/iu.test(t) ||
      /chạy từng dòng|thực thi từng dòng|theo dõi biến|vết chạy|code\s*stepper/iu.test(t)) &&
    /chạy từng dòng|thực thi từng dòng|theo dõi biến|bảng theo dõi biến|vết chạy (?:mã|python|chương trình)|binary_search|tìm kiếm nhị phân|code\s*stepper/i.test(
      t,
    )
  ) {
    push('AlgoViz.codeStepper');
  }
  if (/lưới.*(?:tìm đường|mê cung|a\*|heuristic|manhattan)|mê cung.*(?:bfs|dfs|a\*)|khoảng cách\s*manhattan|la bàn\s*h\(n\)|tìm đường.*(?:a\*|heuristic|lưới)/i.test(t)) {
    push('AlgoViz.gridSearch');
  }
  if (/đóng gói.*(?:gói tin|header|osi|tcp\/ip)|mở gói|encapsulation|decapsulation|(?:7 tầng|bảy tầng)\s*osi|(?:4 tầng|bốn tầng)\s*tcp\/ip/i.test(t)) {
    push('AlgoViz.packetEncap');
  }
  if (/(?:stack.*heap|heap.*stack|vòng đời biến.*heap|con trỏ.*(?:stack|heap|địa chỉ)|garbage\s*collect|khung gọi hàm.*heap|phân biệt.*stack.*heap)/i.test(t)) {
    push('AlgoViz.memoryMap');
  }
  const isTreeGraphNonTraversal =
    /(?:tổng kết|tóm tắt|kết luận|khép lại|chọn thuật toán|quy tắc vàng|bùng nổ bộ nhớ|độ phức tạp|hàm mũ|1\.000\.000|o\(b\^d\)|đối chiếu\s+(?:bfs|dfs)|so sánh\s+(?:bfs|dfs)|đầy đủ và tối ưu|khoảng cách\s*(?:manhattan|euclid)|la bàn\s*h\(n\)|công thức.*a\*)/i.test(
      t,
    );
  if (!isTreeGraphNonTraversal && /cây nhị phân|duyệt cây|\bbfs\b|\bdfs\b|dijkstra|đồ thị đỉnh cạnh/i.test(t)) {
    push('AlgoViz.treeGraph');
  }
  if (/\bgit\s+(?:commit|branch|merge|push|pull)|docker\s+(?:build|run)|lệnh linux|cửa sổ terminal|mã thoát|bản ghi (?:lệnh|console|terminal)|\b(?:stdout|stderr|bash)\b/i.test(t)) push('AlgoViz.terminal');
  if (physClass.route === 'tactile-2d-conceptual') push('AlgoViz.tactileRail');

  // 11. Multi-Dimensional Radar, Marketing Funnel, Correlation Scatter, KPI Gauge & Semantic Drift (EChartsViz + MetaphorViz)
  if (/biểu đồ radar|biểu đồ mạng nhện|đánh giá đa chiều|khung năng lực.*(?:trục|trụ cột)|so sánh đa tiêu chí|đánh giá\s*[4-8]\s*(?:trục|khía cạnh|tiêu chí)/i.test(t)) {
    push('EChartsViz.radar');
  }
  if (/phễu chuyển đổi|mô hình aida|\baida\b.*(?:nhận biết|quan tâm|hành động)|phễu marketing|phễu bán hàng|phễu tuyển dụng|conversion funnel|tỷ lệ rơi rụng/i.test(t)) {
    push('EChartsViz.funnel');
  }
  if (/biểu đồ phân tán|scatter plot|tương quan.*hồi quy|hồi quy tuyến tính|phân bố điểm dữ liệu|hệ số tương quan|định vị thương hiệu|bản đồ định vị|bản đồ\s*(?:hai|2)\s*trục|perceptual map|vị thế thương hiệu|định vị.*tâm trí/i.test(t)) {
    push('EChartsViz.scatter');
  }
  if (hasHardNumbers && /đồng hồ kpi|chỉ số kpi|mức độ hoàn thành mục tiêu|tỷ lệ đạt chuẩn/i.test(t)) {
    push('EChartsViz.gauge');
  }
  if (hasHardNumbers && /biểu đồ\s*(?:vòng\s*)?tròn|biểu đồ\s*donut|cơ cấu\s*tỷ trọng.*%/i.test(t)) {
    push('EChartsViz.pie');
  }
  if (/trôi nghĩa|semantic drift|đứt neo|lệch khỏi nguồn gốc|thiên lệch mỏ neo|ảo giác ai|hallucination.*nguồn/i.test(t)) {
    push('MetaphorViz.anchorDrift');
  }

  // 12. Pedagogical Metaphors, Dry-Erase Whiteboard & 2.5D Isometric Infographics (Stage 5)
  if (/phác thảo bảng trắng|bảng trắng.*(?:\bpdca\b|5\s*whys|truy vết|chu trình|từng bước)|(?:\bpdca\b|5\s*whys).*bảng trắng/i.test(t)) {
    push('WhiteboardViz.sketchFlow');
  }
  if (/bản đồ tư duy.*(?:trọng tâm|trụ cột|nhánh)|ghim.*(?:trọng tâm|từ khóa).*bảng trắng|active recall.*trụ cột/i.test(t)) {
    push('WhiteboardViz.conceptPin');
  }
  if (/lăng kính sàng lọc|(?:bộ lọc|sàng lọc).*qua.*cổng\s*tiêu chí|cổng\s*tiêu chí.*loại bỏ/i.test(t)) {
    push('MetaphorViz.prismFilter');
  }
  if (/(?:máy quét\s*)?(?:soi chiếu|x-?ray).*sửa lỗi|soi chiếu.*(?:sai.*chuẩn|dự thảo\s*sai)/i.test(t)) {
    push('MetaphorViz.xrayDiff');
  }
  if (/đồng hồ\s*thang đo|thang đo\s*(?:mức độ|áp lực|thanh khoản|định tính)/i.test(t) && !hasHardNumbers) {
    push('MetaphorViz.gaugeMeter');
  }
  if (/hao hụt\s*(?:ngữ cảnh|ngữ nghĩa)|qua\s*(?:từng|\d+)\s*chặng\s*tóm tắt|tam sao thất bản.*chặng/i.test(t)) {
    push('MetaphorViz.documentErosion');
  }
  if (/tập con\s*lồng nhau|m0\s*[⊂<]\s*m1\s*[⊂<]\s*m2|ba\s*lớp\s*lồng nhau/i.test(t)) {
    push('MetaphorViz.nestedLayers');
  }
  if (/cán cân\s*(?:đánh đổi|ngang giá|thăng bằng)|điểm tựa.*(?:đánh đổi|cân bằng)/i.test(t)) {
    push('MetaphorViz.balanceScale');
  }
  if (/lưu thông.*(?:khép kín|giữa\s*(?:ba|3|các)\s*chủ thể)|kinh tế tuần hoàn.*chủ thể/i.test(t)) {
    push('MetaphorViz.entityFlow');
  }
  if (/đối chiếu.*(?:fixed mindset|tư duy cố định).*(?:growth mindset|tư duy phát triển)|sân khấu đối chiếu\s*(?:2|hai)\s*vế/i.test(t)) {
    push('MetaphorViz.splitArena');
  }
  if (/khối phân tầng\s*isometric|phân tầng\s*2[.,]5d|isometric\s*2[.,]5d/i.test(t)) {
    push('SimViz.isoStack');
  }
  if (/lưới đếm\s*(?:trực quan\s*)?isotype|\bisotype\b.*(?:mật độ|cư dân|đơn vị)/i.test(t)) {
    push('SimViz.isotypeGrid');
  }
  if (/mặt cắt\s*dây chuyền|(?:dây chuyền|băng chuyền).*\d+\s*(?:buồng máy|trạm)/i.test(t)) {
    push('SimViz.cutawayLine');
  }
  if (/bản đồ\s*mạng lưới\s*tuyến\s*metro|tuyến\s*metro.*liên thông|mạng lưới\s*đa tuyến\s*45/i.test(t)) {
    push('SimViz.metroMap');
  }

  return out;
}

/** Extracts the rendered data-shell or data-archetype attribute from an H5 HTML document if present. */
export function extractStageShellFromHtml(html?: string | null): BeatStageShell | null {
  if (!html) return null;
  const m = html.match(
    /data-shell=["'](frameless-canvas|hero-stat-spotlight|triptych-story-strip|journey-timeline|editorial-takeaway|sim-right-notes-left|sim-left-notes-right|sim-top-notes-bottom|notes-top-sim-bottom|split-contrast-arena)["']/i,
  );
  if (m?.[1]) return m[1].toLowerCase() as BeatStageShell;
  const archM = html.match(
    /data-archetype=["'](frameless-canvas|hero-stat-spotlight|triptych-story-strip|split-arena-contrast|teaching-workbench|journey-timeline|editorial-takeaway)["']/i,
  );
  if (!archM?.[1]) return null;
  const arch = archM[1].toLowerCase();
  if (arch === 'split-arena-contrast') return 'split-contrast-arena';
  if (arch === 'teaching-workbench') return 'sim-left-notes-right';
  return arch as BeatStageShell;
}

/**
 * Inspects an already-rendered beat's HTML/template in <1ms to summarize its visual composition
 * so subsequent beats actively avoid repeating the same visual mold or simulation engine.
 */
export function detectSceneVisualSignature(html?: string | null, h5TemplateId?: string | null): string | null {
  const tpl = (h5TemplateId || '').trim();
  if (tpl.startsWith('dsl:')) {
    const id = tpl.slice(4);
    return DSL_TEMPLATE_LABELS_VI[id] || `mẫu ${id}`;
  }
  if (!html || html.length < 40) return null;

  const shell = extractStageShellFromHtml(html);
  const shellSuffix = shell ? ` [khung ${shell}]` : '';

  for (const spec of KNOWN_SIM_ENGINE_PATTERNS) {
    if (spec.re.test(html)) {
      return `${spec.labelVi}${shellSuffix}`;
    }
  }

  const hasMacDots =
    /(?:mac-dot|win-dot|term-dot|cd-dot|code-dots|#FF5F56|#EF4444[\s\S]{0,120}#F59E0B[\s\S]{0,120}#10B981|<pre\b)/i.test(
      html,
    );
  const hasSplit = /h5-split|grid-template-columns\s*:\s*(?:1\.?\d*fr\s+1\.?\d*fr|repeat\(\s*2)/i.test(html);
  const hasSvg = /<svg\b/i.test(html);

  if (hasMacDots && hasSplit) {
    return `cửa sổ code bên trái + khung giải thích/sơ đồ bên phải${shellSuffix}`;
  }
  if (/vs-split|comparison|so sánh|cách cũ[\s\S]{0,400}cải tiến/i.test(html) && hasSplit) {
    return `đối chiếu 2 cột song song trái ↔ phải${shellSuffix}`;
  }
  if (/sp-hub-svg|sp-conn-svg/i.test(html)) {
    return `vòng tròn trung tâm nối nhánh sang danh sách bên phải${shellSuffix}`;
  }
  if (/dsl-step-card|step-num/i.test(html)) {
    return `danh sách bước đánh số 1-2-3-4${shellSuffix}`;
  }
  if (hasSvg && hasSplit) {
    return `bố cục 2 cột: sơ đồ SVG một bên + nội dung một bên${shellSuffix}`;
  }
  if (hasSvg) {
    return `sơ đồ minh họa SVG trung tâm${shellSuffix}`;
  }
  return `bố cục lưới thẻ nội dung${shellSuffix}`;
}

export interface BeatVarietyPlan {
  teachingPurposeVi?: string;
  teachingDesign?: TeachingDesign;
  continuityFromBeatId?: string;
  priorCompositions?: Array<{beatId:string;fingerprint:CompositionFingerprint;otherLesson?:boolean}>;
  priorScenes?: Array<{beatId:string;html:string;continuation?:boolean}>;
  beatId: string;
  beatIndex: number;
  stagingId: VisualStagingId;
  stagingLabelVi: string;
  stagingDirectiveVi: string;
  /** Assigned simulation/visualization family (enforces >= 5-6 distinct families per episode & <= 25% flowcharts!) */
  simulationFamily: BeatSimulationFamily;
  simulationFamilyLabelVi: string;
  /** Assigned teaching layout shell / cinematic stage shell across 16:9 & 9:16 */
  stageShell: BeatStageShell;
  /** Assigned 1-of-7 Cinematic Stage Archetype (enforces >= 30% frameless-canvas & >= 4 distinct silhouettes per episode) */
  sceneArchetype: CinematicSceneArchetype;
  /** Targeted offline tools for Just-In-Time Micro-Recipe injection (0 prompt bloat!) */
  recommendedTools: string[];
  /** Concrete primary simulation engine uniquely pre-assigned to THIS beat so parallel waves never pick the same engine */
  preferredSimEngine?: string;
  /** Strictly unique per-beat offline motion engine reserved for Pillar-4 Rescue so parallel `persist: false` waves NEVER collide on `conceptPin`/`sketchFlow`! */
  reservedMotionEngine?: string;
  /** Exact engine method names already used by neighboring beats / parallel siblings that THIS beat MUST NOT repeat */
  forbiddenSimEngines: string[];
  /** True when another beat in the episode already drew a giant circle motif */
  forbidGiantCircle?: boolean;
  /** True when the beat genuinely teaches a physical 3D / mechanical / spatial topic */
  isPhysical3dBeat?: boolean;
  /** Optional cross-chapter secondary accent mood cue */
  accentMoodVi?: string;
  /** Concrete visual layouts already used by neighboring/recent beats that THIS beat MUST NOT repeat */
  recentAvoidSignatures: string[];
  /** Distinct DSL template reserved for this beat ONLY if Creative H5 ever needs last-resort rescue */
  reservedRescueTemplate: SceneDslTemplateId;
  /** Active university faculty Skill Pack ID governing allowed/forbidden tools for this episode */
  skillPackId?: DomainPackId;
  /** Same-family fallback primitive (NEVER cross-genre pitfall-track/matrix-2x2!) */
  sameFamilyFallback?: string | null;
  /** Typed JSON-to-H5 compiler prioritized in Lane A when beat.visualPlan selects it */
  preferredTypedCompiler?: string | null;
  /** DSL templates already used elsewhere in this episode (banned from reuse to prevent repetition) */
  bannedDslTemplates: SceneDslTemplateId[];
  /** Compact ready-to-inject Vietnamese prompt directive for Raw H5 */
  varietyPromptVi: string;
}

function scoreSimulationFamilyAffinities(
  beat: Pick<VideoBeat, 'title' | 'narration' | 'sceneKind' | 'layoutRhythm' | 'diagramLabels' | 'simulationFamily'>,
  beatIndex: number,
  totalBeats: number,
  forbidTechBoxes: boolean,
): Record<BeatSimulationFamily, number> {
  const hay = `${beat.title || ''} ${beat.narration || ''} ${(beat.diagramLabels || []).join(' ')}`.toLowerCase();
  const s: Record<BeatSimulationFamily, number> = {
    'physical-metaphor': 1.2,
    'layered-cutaway': 1.1,
    'live-flow-sankey': 0.9,
    'metric-chart-gauge': 1.1,
    'dramatic-split-contrast': 1.1,
    'causal-timeline': 1.0,
    'interactive-workbench': 1.0,
    'editorial-hero-poster': 1.0,
  };

  // Honor Storyboard Art Director's chosen simulationFamily strongly when provided
  if (beat.simulationFamily && s[beat.simulationFamily] !== undefined) {
    s[beat.simulationFamily] += 5.4;
  }

  // Physical metaphors: parity 1:1, equilibrium, balance, filtering, screening, trust anchor, X-Ray inspection
  if (/ngang giá|1:1|cân bằng|cán cân|tương xứng|ổn định|niềm tin|lọc|sàng lọc|kiểm định|soi chiếu|bản chất|đồng giá|bảo đảm/i.test(hay)) {
    s['physical-metaphor'] += 4.8;
  }

  // Nested layers / concentric cylinders / subset hierarchies (M0 ⊂ M1 ⊂ M2, subsea cable shells, Earth core, security rings)
  if (/lồng nhau|lồng cấp|cấp 1|cấp 2|cấp 3|nhiều tầng|nhiều lớp|đồng tâm|bọc thép|phân tầng|tập con|bao gồm|phạm vi|bên trong|bên ngoài|m0|m1|m2|lõi|tầng bảo vệ|hai lớp|kiến trúc lớp/i.test(hay)) {
    s['layered-cutaway'] += 5.6;
  }

  // Hybrid 3D assembly / physical mechanism / fluid-optical flow field
  if (/mạng lưới lai|hệ thống lai|lắp ráp|cơ cấu|truyền động|khí động|khuếch đại|edfa|dòng hạt|dòng xung/i.test(hay)) {
    s['physical-metaphor'] += 5.4;
  }

  // Metric / 3D optimization surface / gauge / trend / bottleneck / statistics / numbers
  if (/tốc độ|hiệu năng|độ trễ|băng thông|hàm mất mát|gradient|cực trị|mặt cong|chậm|nghẽn|quá tải|bùng nổ|tăng dần|giảm dần|rủi ro|thanh khoản|tỷ lệ|%|phần trăm|thang đo|mức độ|triệu|nghìn|chỉ số|biểu đồ|thống kê|tối ưu/i.test(hay) || beat.sceneKind === 'data-chart' || beat.sceneKind === 'chart-finance') {
    s['metric-chart-gauge'] += 5.2;
  }

  // Structural multi-node diagrams (Swimlanes, ERDs, Closed Feedback Loops, Decision Trees, Multi-Tier Circulation Flows)
  // MUST NOT be collapsed into 2-box A-vs-B split comparisons just because narration uses verbs like "đối chiếu", "ngược lại", or "NHTW ... NHTM"!
  const isStructuralMultiNodeDiagram =
    beat.sceneKind === 'swimlane-process' ||
    beat.sceneKind === 'architecture-flow' ||
    /swimlane|\d\s*làn\b|bàn giao.*làn|liên bảng|\berd\b|khóa ngoại|vòng lặp|khép kín|cây quyết định|rẽ nhánh|lưu thông.*(?:hai tầng|2 tầng|chu trình)|sơ đồ\s+(?:luồng|lưu thông|vòng lặp|swimlane|liên bảng|kiến trúc|mạng lưới|cây)/i.test(
      hay,
    );

  // Split contrast: compare A vs B, Before vs After, Central vs Commercial, Pros vs Cons, Old vs New
  const isExplicitAvsB =
    !isStructuralMultiNodeDiagram &&
    (/so sánh|đối chiếu|phân biệt|khác biệt|\bvs\b|có và không|có.*so với.*không|ngược lại|trái ngược|trước.*sau|cách cũ.*cải tiến|ưu.*nhược|hạn chế.*giải pháp|nhtw.*nhtm|tiền mặt.*tiền gửi|có thể chuyển nhượng.*khác|trong phạm vi.*ngoài phạm vi/i.test(hay) ||
      beat.sceneKind === 'comparison-vs' ||
      beat.layoutRhythm === 'before-after');
  if (isStructuralMultiNodeDiagram) {
    s['live-flow-sankey'] += 5.8;
    s['dramatic-split-contrast'] -= 6.5;
  }
  if (isExplicitAvsB) {
    s['dramatic-split-contrast'] += 6.2;
    // Prevent A-vs-B comparison scenes (e.g. "So sánh Có vs Không Giếng trời") from accidentally routing to EditorialViz.timeline!
    if (!/lịch sử|niên đại|năm\s+\d{4}|thế kỷ/i.test(hay)) {
      s['causal-timeline'] -= 3.8;
    }
  }

  // Optical / thermal / glazing / material ray shielding stays in physical-metaphor (NEVER 3-box IT flowchart!)
  if (/kính low-?e|kính hộp|kính\s*2\s*lớp|tia uv|tia hồng ngoại|cách nhiệt|phản xạ nhiệt|quang học/i.test(hay)) {
    s['physical-metaphor'] += 5.8;
    s['live-flow-sankey'] -= 3.2;
  }

  // Double helix / Timeline / progression / lifecycle / history / stages / checkpoints / savepoints
  if (/xoắn kép|\bdna\b|\barn\b|chuỗi xoắn|lịch sử|tiến hóa|giai đoạn|chu kỳ|lộ trình|trình tự|quy trình|từng bước|bước 1|savepoint|điểm lưu|mốc thời gian|từ.*đến|theo thời gian|timeline/i.test(hay) || beat.sceneKind === 'editorial-timeline') {
    s['causal-timeline'] += 5.2;
  }

  // 3D Orbital Systems (satellites/planets/atoms) & Live network routing / circulation
  if (/vệ tinh|quỹ đạo|chòm sao|hành tinh|thiên văn|nguyên tử|hạt nhân|electron/i.test(hay)) {
    s['live-flow-sankey'] += 6.8;
  } else if (/lưu thông|luân chuyển|chuyển khoản|phát hành|chuyển giao|dòng tiền|dòng chảy|luồng|truyền|kết nối|từ.*sang|giao dịch giữa/i.test(hay) || beat.sceneKind === 'architecture-flow') {
    s['live-flow-sankey'] += 4.3;
  }

  // Interactive workbench: SQL/code execution, T-accounts, accounting entries, hands-on examples
  if (
    (!forbidTechBoxes && (beat.sceneKind === 'algo-code' || /cú pháp|sql|begin tran|grant|revoke|select\s|insert\s|update\s|delete\s|try\.\.\.catch|xact_abort|code|thuật toán/i.test(hay))) ||
    beat.sceneKind === 't-account' ||
    /tài khoản chữ t|hạch toán|bút toán|nợ.*có|bảng cân đối|ví dụ cụ thể|minh họa tình huống|số dư|nghiệp vụ/i.test(hay)
  ) {
    s['interactive-workbench'] += 4.9;
  }

  // Editorial multi-pillar map: classifications, 2-4 pillars/functions, taxonomy, chapter recap
  if (/chức năng|vai trò|phân loại|nhóm|trụ cột|nguyên tắc|tiêu chí|tổng kết|ứng dụng|4 tính chất|hai cơ chế|hai nhóm/i.test(hay) || beat.sceneKind === 'matrix-2x2') {
    s['editorial-hero-poster'] += 4.4;
  }

  // Slightly nudge second-to-last recap beat toward multi-pillar synthesis
  if (totalBeats >= 4 && beatIndex === totalBeats - 2) {
    s['editorial-hero-poster'] += 2.6;
  }

  return s;
}

/**
 * Scores how naturally each of the 8 visual stagings fits a beat's OWN topic & content
 * (purely content-driven — never domain-locked!).
 */
function scoreStagingAffinities(
  beat: Pick<VideoBeat, 'title' | 'narration' | 'sceneKind' | 'layoutRhythm' | 'diagramLabels'>,
  beatIndex: number,
  totalBeats: number,
): Record<VisualStagingId, number> {
  const hay = `${beat.title || ''} ${beat.narration || ''} ${(beat.diagramLabels || []).join(' ')}`.toLowerCase();
  const s: Record<VisualStagingId, number> = {
    'center-hero-diagram': 1.0,
    'top-pipeline-bottom-trace': 1.0,
    'visual-left-notes-right': 1.0,
    'concept-left-sim-right': 1.0,
    'split-contrast-arena': 1.0,
    'nested-layers-cutaway': 1.0,
    'live-state-dashboard': 1.0,
    'editorial-synthesis-grid': 1.0,
  };

  // Nested / layered / concentric concepts (Nested transactions, Schema, RAM vs Disk, OSI layers, Scopes)
  if (/lồng nhau|lồng cấp|cấp 1|cấp 2|cấp 3|nhiều tầng|phân tầng|schema|đĩa cứng|ram|buffer|kiến trúc|vòng trong|vòng ngoài|bên trong/i.test(hay)) {
    s['nested-layers-cutaway'] += 5.5;
  }

  // Savepoint / rollback checkpoint / step-by-step execution timeline / pipeline
  if (/savepoint|điểm lưu|điểm đánh dấu|vitri|quay lui|tiến trình|quy trình|lộ trình|bước 1|từng bước|timeline|chuỗi lệnh|bắt đầu.*kết thúc|pipeline/i.test(hay)) {
    s['top-pipeline-bottom-trace'] += 5.0;
  }

  // Live numeric state transitions / balances / counters / error codes / status shifts
  if (/trạng thái|a\s*=|b\s*=|tổng|số dư|chuyển khoản|@@trancount|@@error|đếm|biến đổi|nhất quán|trung gian|cập nhật|tăng lên|giảm dần|mô phỏng/i.test(hay)) {
    s['live-state-dashboard'] += 5.2;
  }

  // Contrast / Comparison / Trade-offs / Limitations vs Solutions / Dual properties (A & B)
  const isMultiNodeDiagramStage =
    beat.sceneKind === 'swimlane-process' ||
    beat.sceneKind === 'architecture-flow' ||
    /swimlane|\d\s*làn\b|liên bảng|\berd\b|vòng lặp|khép kín|cây quyết định|rẽ nhánh|lưu thông.*(?:hai tầng|2 tầng)|sơ đồ\s+(?:luồng|lưu thông|vòng lặp|swimlane|liên bảng|kiến trúc|mạng lưới|cây)/i.test(
      hay,
    );
  if (isMultiNodeDiagramStage) {
    s['center-hero-diagram'] += 5.2;
    s['split-contrast-arena'] -= 6.5;
  } else if (/so sánh|đối chiếu|khác biệt|vs\b|hạn chế|giải pháp|cải tiến|thành công.*thất bại|commit.*rollback|độc lập.*bền vững|nguyên tố.*nhất quán|trước.*sau|lỗi.*sửa|ưu.*nhược/i.test(hay)) {
    s['split-contrast-arena'] += 4.8;
  }

  // Core definitions / overview / mental model / big concept
  if (/khái niệm|định nghĩa|bản chất|nguyên lý|tổng quan|tại sao|cơ chế/i.test(hay)) {
    s['center-hero-diagram'] += 4.2;
    s['visual-left-notes-right'] += 2.6;
  }

  // Multi-point synthesis / pitfalls / 3-4 cases / summary (non-final beat!)
  if (/tổng kết|ứng dụng|các loại|phân loại|hạn chế|trường hợp|nguyên tắc|tiêu chí|dấu hiệu|lưu ý|4 tính chất|acid/i.test(hay)) {
    s['editorial-synthesis-grid'] += 4.4;
    s['visual-left-notes-right'] += 2.2;
  }

  // Code / syntax / SQL / algorithm scenes — deliberately boost NON-left-editor compositions too
  // so multi-beat coding lectures NEVER look like 5 identical "left code window + right cards" slides!
  if (beat.sceneKind === 'algo-code' || /cú pháp|begin tran|try\.\.\.catch|xact_abort|create proc|select\s|insert\s|update\s|delete\s|exec\s/i.test(hay)) {
    s['top-pipeline-bottom-trace'] += 2.8;
    s['concept-left-sim-right'] += 2.6;
    s['live-state-dashboard'] += 2.4;
    s['split-contrast-arena'] += 2.2;
    s['nested-layers-cutaway'] += 1.6;
  }

  // Honor storyboard's own layoutRhythm hint gently when available
  if (beat.layoutRhythm === 'full-simulation') s['center-hero-diagram'] += 2.2;
  if (beat.layoutRhythm === 'before-after') s['split-contrast-arena'] += 2.5;
  if (beat.layoutRhythm === 'split-left') s['visual-left-notes-right'] += 1.8;
  if (beat.layoutRhythm === 'split-right') s['concept-left-sim-right'] += 1.8;
  if (beat.layoutRhythm === 'code-live-graph') s['live-state-dashboard'] += 2.2;

  // Slightly nudge second-to-last summary beat toward open synthesis grid or hero diagram (distinct from final outro!)
  if (totalBeats >= 4 && beatIndex === totalBeats - 2) {
    s['editorial-synthesis-grid'] += 3.0;
  }

  return s;
}

const RESCUE_TEMPLATE_POOL: SceneDslTemplateId[] = [
  'architecture-flow',
  'comparison-vs',
  'swimlane-handoff',
  'code-diff-terminal',
  'matrix-2x2',
  'steps-checklist',
  'pitfall-track',
];

const NON_TECH_RESCUE_TEMPLATE_POOL: SceneDslTemplateId[] = [
  'comparison-vs',
  'matrix-2x2',
  'steps-checklist',
  'swimlane-handoff',
  'pitfall-track',
  'architecture-flow',
];

function pickPreferredRescueTemplate(
  beat: Pick<VideoBeat, 'title' | 'narration' | 'sceneKind'>,
  beatIndex: number,
  totalBeats: number,
  alreadyUsedOrReserved: Set<SceneDslTemplateId>,
  forbidTechBoxes = false,
  recentNeighbors: SceneDslTemplateId[] = [],
): SceneDslTemplateId {
  // Final closing beat exclusively reserves takeaway-bridge
  if (totalBeats >= 3 && beatIndex === totalBeats - 1 && !alreadyUsedOrReserved.has('takeaway-bridge')) {
    return 'takeaway-bridge';
  }

  const hay = `${beat.title || ''} ${beat.narration || ''}`.toLowerCase();
  const pool = forbidTechBoxes ? NON_TECH_RESCUE_TEMPLATE_POOL : RESCUE_TEMPLATE_POOL;
  const ranked: SceneDslTemplateId[] = [];
  if (/so sánh|đối chiếu|khác biệt|phân biệt|vs\b|cải tiến|ưu.*nhược|trước.*sau|phạm vi|ngoài phạm vi|trong phạm vi|độc lập.*bền vững/i.test(hay)) {
    ranked.push('comparison-vs', 'matrix-2x2');
  }
  if (!forbidTechBoxes && (/cú pháp|code|sql|begin tran|try|catch|rollback|xact_abort|create proc|insert|select/i.test(hay) || beat.sceneKind === 'algo-code')) {
    ranked.push('code-diff-terminal', 'architecture-flow', 'swimlane-handoff');
  }
  if (/chuyển khoản|luồng|trao đổi|lưu thông|phát hành|thanh toán|tài khoản a|tài khoản b|client|server|savepoint|giao tiếp/i.test(hay)) {
    ranked.push('swimlane-handoff', 'architecture-flow');
  }
  // Funnel pyramid ONLY for genuine multi-stage narrowing / screening funnels (NEVER for scope boundaries or DB layers!)
  if (/phễu|sàng lọc|lọc dần|tuyển chọn|tiêu chí lọc|conversion funnel/i.test(hay)) {
    ranked.push('funnel-filter');
  }
  if (/bước|quy trình|trạng thái|trình tự|chu kỳ|giai đoạn|phân loại|chức năng/i.test(hay)) {
    ranked.push('steps-checklist', 'matrix-2x2');
  }
  if (/nghẽn|chậm|lỗi|rủi ro|bẫy|hậu quả|cảnh báo/i.test(hay)) {
    ranked.push('pitfall-track', 'comparison-vs');
  }
  // Fill remaining candidates rotated deterministically by beatIndex so parallel waves never collide
  for (let offset = 0; offset < pool.length; offset++) {
    const candidate = pool[(beatIndex + offset) % pool.length];
    if (!ranked.includes(candidate)) ranked.push(candidate);
  }

  // First pick: strictly unused anywhere in the episode!
  const fresh = ranked.find((t) => !alreadyUsedOrReserved.has(t));
  if (fresh) return fresh;

  // Fallback if all templates in pool are used (long 11-16 beat episodes): NEVER repeat the 2 immediately preceding beats!
  const nonAdjacent = ranked.filter((t) => !recentNeighbors.includes(t));
  if (nonAdjacent.length > 0) {
    return nonAdjacent[beatIndex % nonAdjacent.length];
  }
  return ranked[beatIndex % ranked.length];
}

export interface EpisodeVarietyOptions {
  priorTeachingOperations?: string[];
  /** Match the playback contract before assigning engines and reservations. */
  disableInteractiveControls?: boolean;
  priorCompositions?: Array<{beatId:string;fingerprint:CompositionFingerprint}>;
  priorScenes?: Array<{beatId:string;html:string;continuation?:boolean}>;
  /** Persisted palette wins over ordinal-dependent prompt mood. */
  preserveAppearance?: boolean;
  renderedCompositions?: Record<string, CompositionFingerprint>;
  /** True for non-tech disciplines (Finance/Banking, Law, Medicine, Tourism, Languages, Design): permanently bans IT code-diff-terminal! */
  forbidTechBoxes?: boolean;
  /** Dominant simulation families used in prior chapters of the same textbook series (de-prioritized on opening beats for cross-chapter freshness!) */
  priorEpisodeFamilies?: string[];
  /** Concrete `*Viz.*` simulation engines used across recent projects/chapters (penalized so consecutive lectures explore all 24 libraries!) */
  priorEpisodeEngines?: string[];
  /** 0-based episode index in a series (rotates subtle secondary accent mood across chapters!) */
  episodeOrdinal?: number;
  /** 0-based beat index currently being regenerated in single-beat mode so it NEVER self-bans or locks onto its old failed draft! */
  regenerateBeatIndex?: number;
  /** Episode-level faculty/domain & project title for 8-Faculty Skill Pack isolation */
  domain?: string;
  projectTitle?: string;
  lessonPrompt?: string;
}

// Describe visible regions, not just a shell name. A plugin is mounted once,
// with the rest of the composition serving the current learning action.
function compositionBrief(shell:BeatStageShell):string {
  const views:Partial<Record<BeatStageShell,string>>={
    'sim-top-notes-bottom':'Đặt mô hình khổ rộng phía trên. Dành dải ngang bên dưới cho các ghi chú bám từng giai đoạn.',
    'notes-top-sim-bottom':'Dẫn bằng câu hỏi ở trên, trả lời bằng mô hình ở dưới.',
    'sim-left-notes-right':'Mô hình lớn bên trái. Bên phải là một danh sách có thứ tự các bước quan sát gắn với diễn biến, lần lượt đánh sáng từng bước.',
    'sim-right-notes-left':'Bên trái đặt câu hỏi ngắn và một dấu hiệu cần tìm. Bên phải là cận cảnh mô hình, hiện kết quả trực tiếp tại vị trí thay đổi.',
    'split-contrast-arena':'Đối chiếu hai trạng thái trên cùng đường cơ sở, chỉ rõ phần thay đổi bằng dấu nối giữa hai vế. Nếu widget đã chứa hai vế, không nhân đôi widget.',
    'triptych-story-strip':'Tổ chức thành chuỗi ba thời điểm có quan hệ, dùng một mô hình và dải tiến trình đồng bộ bên dưới.',
    'journey-timeline':'Cho các sự kiện xuất hiện trên một trục có hướng, nhãn neo vào từng mốc, tránh một hàng thẻ rời.',
    'hero-stat-spotlight':'Đặt kết quả hoặc quy tắc nổi bật ở điểm nhìn chính, gắn với một chi tiết phóng to làm bằng chứng.',
  };
  return (views[shell] ?? 'Dành toàn bộ vùng chính cho mô hình, gắn nhãn tại vật thể thay vì chia cột ghi chú.')+
    ' Chỉ dùng dữ kiện trong cảnh. Tái bố trí theo chiều dọc trên 9:16.';
}

// Prefer a different geometry on the retry, not a different subject model.
export function redirectRepeatedLayout(plan:BeatVarietyPlan, html:string):BeatVarietyPlan {
  if(plan.continuityFromBeatId)return plan;
  const original=extractStageShellFromHtml(html) || plan.stageShell;
  const design=plan.teachingDesign;
  const flexible=design?.interaction==='none'
    && !/^(transaction|relational|xy$|discontinuity|superposition)/.test(design.operation);
  const used=new Set(plan.priorScenes?.map(s=>extractStageShellFromHtml(s.html)));
  const views:BeatStageShell[]=['sim-left-notes-right','frameless-canvas','sim-right-notes-left'];
  const next=flexible ? (views.find(v=>v!==original&&!used.has(v)) ?? views.find(v=>v!==original)!) : plan.stageShell;
  const instruction='Lượt trước trùng hình với một cảnh khác. Thay đổi tổ chức không gian và hướng quan sát. Giữ dữ kiện, mô hình và thư viện đã chọn. Đổi màu, đổi tên thẻ hoặc thêm khung rỗng không giải quyết được lỗi. '+compositionBrief(next);
  return {...plan,stageShell:next,sceneArchetype:shellArchetype(next),
    teachingDesign:design && {...design,shell:next,directiveVi:design.directiveVi+'\n'+instruction},
    varietyPromptVi:(flexible?(design.engine==='custom-svg-metaphor'?modelShellDirective(next):STAGE_SHELL_DIRECTIVES[next])+'\n'+design.directiveVi+(design.engine&&design.engine!=='custom-svg-metaphor'?'\nBắt buộc gọi '+design.engine:''):plan.varietyPromptVi)+'\n'+instruction};
}

// The teaching pass can replace every earlier choice with a bare canvas.
// Balance only equivalent views, after selecting the model and before issuing
// its layout directive. Fixed layouts and deliberate continuations keep priority.
function chooseModelShell(plan:BeatVarietyPlan, design:TeachingDesign, content:string, history:BeatStageShell[]):BeatStageShell {
  if (design.shell!=='frameless-canvas' || design.interaction!=='none' ||
      /^(transaction|relational|xy$|discontinuity|superposition)/.test(design.operation)) return design.shell;
  const choices:BeatStageShell[]=['frameless-canvas'];
  if (/đối chiếu|so sánh|trước và sau|hai trường hợp/i.test(content)) choices.push('split-contrast-arena');
  if (/từng bước|theo thời gian|diễn biến|quá trình|trình tự|giai đoạn/i.test(content)) choices.push('journey-timeline');
  if (/\d|công thức|kết quả|tỷ lệ/i.test(content)) choices.push('hero-stat-spotlight');
  choices.push('sim-left-notes-right','sim-right-notes-left','sim-top-notes-bottom');
  const score=(s:BeatStageShell)=> (history.at(-1)===s ? 18 : 0) + (history.at(-2)===s ? 8 : 0)
    + 3*history.filter(h=>h===s).length - (s===plan.stageShell?2:0)
    - (s==='frameless-canvas'?2:0);
  return choices.sort((a,b)=>score(a)-score(b))[0];
}

export function modelShellDirective(shell:BeatStageShell){
  return STAGE_SHELL_DIRECTIVES[shell]+'\nĐổi bố cục bằng vị trí vật, cách nhóm và hình học thật. Giữ nguyên tỷ lệ và cơ chế. Không thêm dữ liệu hoặc lời thừa để lấp chỗ.';
}

function shellArchetype(shell:BeatStageShell):CinematicSceneArchetype {
  if(shell==='split-contrast-arena')return 'split-arena-contrast';
  if(shell.startsWith('sim-')||shell.startsWith('notes-'))return 'teaching-workbench';
  return shell as CinematicSceneArchetype;
}

/**
 * Deterministic, zero-token Episode Visual Director:
 * Plans ALL beats of an episode together so:
 *  1. NO two beats within a 3-beat window share the same visual staging composition.
 *  2. NO two adjacent beats share the same Simulation Family (`physical-metaphor`, `layered-cutaway`, `metric-chart-gauge`, etc.).
 *  3. Hard Anti-Flowchart Budget caps `live-flow-sankey` at <= 25% of H5 beats (max 2-3 per episode) so lessons achieve >= 5-6 distinct visual models!
 *  4. Always pairs vivid simulation + readable concise notes via 4 rotated teaching Stage Shells (`sim-right-notes-left`, `sim-left-notes-right`, `sim-top-notes-bottom`, `split-contrast-arena`).
 *  5. Cross-chapter memory rotates lead simulation families & accent mood across consecutive chapters of a textbook series!
 */
export function planEpisodeVisualVariety(
  beats: Array<
    Pick<
      VideoBeat,
      | 'id'
      | 'title'
      | 'narration'
      | 'sceneKind'
      | 'layoutRhythm'
      | 'diagramLabels'
      | 'visualMode'
      | 'h5Html'
      | 'h5TemplateId'
      | 'simulationFamily'
      | 'stageShell'
      | 'visualConcept'
      | 'sourceExcerpt'
      | 'animationAction'
      | 'engineHint'
      | 'visualContinuity'
      | 'visualPlan'
    >
  >,
  extraUsedDslTemplates: string[] = [],
  opts?: EpisodeVarietyOptions,
): BeatVarietyPlan[] {
  const program=opts?.lessonPrompt ? lessonProgram(opts.lessonPrompt,beats) : undefined;
  const forbidTechBoxes = Boolean(opts?.forbidTechBoxes);
  const explicitBeatPackId = beats.find((b) => b.visualPlan?.domainPackId)?.visualPlan?.domainPackId;
  const hasExplicitSkillPackScope = Boolean(
    explicitBeatPackId || opts?.domain?.trim() || opts?.projectTitle?.trim(),
  );
  const episodeSkillPack = hasExplicitSkillPackScope
    ? resolveDomainSkillPack({
        explicitPackId: explicitBeatPackId,
        domain: opts?.domain,
        projectTitle: opts?.projectTitle,
        contentHint: beats.map((b) => `${b.title || ''} ${b.narration || ''}`).join(' ').slice(0, 800),
      })
    : null;
  const priorEpisodeFamilies = new Set(opts?.priorEpisodeFamilies || []);
  const priorEngineCounts = new Map<string, number>();
  for (const eng of opts?.priorEpisodeEngines || []) {
    if (eng) priorEngineCounts.set(eng, (priorEngineCounts.get(eng) ?? 0) + 1);
  }
  const episodeOrdinal = Math.max(0, opts?.episodeOrdinal || 0);
  const accentMoodSpec =
    !opts?.preserveAppearance && opts?.episodeOrdinal !== undefined
      ? SERIES_ACCENT_MOODS[episodeOrdinal % SERIES_ACCENT_MOODS.length]
      : undefined;

  const totalBeats = beats.length;
  const h5Count = Math.max(1, beats.filter((b) => b.visualMode !== 'title-card' && b.visualMode !== 'image-focus').length);
  const maxUsesPerStaging = Math.max(2, Math.ceil(h5Count / 5));
  const maxUsesPerFamily = Math.max(2, Math.ceil(h5Count / 4));
  // Hard Anti-Flowchart Budget: max 25% of H5 scenes (at least 1, capped at 3 even in 16-beat lectures!)
  const maxFlowFamilyUses = Math.max(1, Math.min(3, Math.floor(h5Count * 0.25)));

  const stagingUsageCount = new Map<VisualStagingId, number>();
  const assignedStagings: Array<VisualStagingId | null> = new Array(totalBeats).fill(null);
  const familyUsageCount = new Map<BeatSimulationFamily, number>();
  const assignedFamilies: Array<BeatSimulationFamily | null> = new Array(totalBeats).fill(null);
  const shellUsageCount = new Map<BeatStageShell, number>();
  const assignedShells: Array<BeatStageShell | null> = new Array(totalBeats).fill(null);
  const archetypeUsageCount = new Map<CinematicSceneArchetype, number>();
  const assignedArchetypes: Array<CinematicSceneArchetype | null> = new Array(totalBeats).fill(null);
  const targetFramelessCount = Math.max(1, Math.ceil((h5Count - 1) / 3));
  let workbenchFlip = episodeOrdinal % WORKBENCH_SHELL_CYCLE.length;
  const engineUsageCount = new Map<string, number>();
  const assignedPrimaryEngines: Array<string | null> = new Array(totalBeats).fill(null);
  const reservedMotionUsedSet = new Set<string>();
  const regenIdx = typeof opts?.regenerateBeatIndex === 'number' ? opts.regenerateBeatIndex : -1;

  // Pre-scan any already-rendered OTHER beats in the episode so we know every exact simulation engine already on screen
  // (CRITICAL: skip `idx === regenIdx` so regenerating a single beat NEVER self-bans or locks onto its own prior draft!)
  const actualEnginesByBeat: string[][] = beats.map((b, idx) =>
    idx === regenIdx ? [] : extractUsedSimEngines(b.h5Html),
  );
  for (const engines of actualEnginesByBeat) {
    for (const eng of engines) {
      engineUsageCount.set(eng, (engineUsageCount.get(eng) ?? 0) + 1);
      reservedMotionUsedSet.add(eng);
    }
  }

  // Collect all DSL templates already actually rendered in OTHER beats of the episode (plus any passed from client waves)
  const existingDslTemplates = new Set<SceneDslTemplateId>();
  for (const raw of extraUsedDslTemplates) {
    const clean = raw.replace(/^dsl:/, '').trim() as SceneDslTemplateId;
    if (clean) existingDslTemplates.add(clean);
  }
  beats.forEach((b, idx) => {
    if (idx !== regenIdx && b.h5TemplateId?.startsWith('dsl:')) {
      existingDslTemplates.add(b.h5TemplateId.slice(4) as SceneDslTemplateId);
    }
  });

  const reservedRescueSet = new Set<SceneDslTemplateId>(existingDslTemplates);
  if (forbidTechBoxes) {
    reservedRescueSet.add('code-diff-terminal');
  }
  // Pre-assign strictly unique reserved rescue templates across ALL beats first so parallel waves NEVER collide!
  const reservedRescueByBeat: SceneDslTemplateId[] = new Array(totalBeats);
  for (let i = 0; i < totalBeats; i++) {
    const beat = beats[i];
    const recentNeighbors = [
      i >= 1 ? reservedRescueByBeat[i - 1] : undefined,
      i >= 2 ? reservedRescueByBeat[i - 2] : undefined,
    ].filter((x): x is SceneDslTemplateId => Boolean(x));
    const r = pickPreferredRescueTemplate(beat, i, totalBeats, reservedRescueSet, forbidTechBoxes, recentNeighbors);
    reservedRescueByBeat[i] = r;
    if (beat.visualMode !== 'title-card' && beat.visualMode !== 'image-focus') {
      reservedRescueSet.add(r);
    }
  }

  // Episode-wide circle motif tracker: once ANY beat already used a giant circle spotlight or concentric circle SVG,
  // forbid every other beat in the episode from repeating a circle diagram!
  const episodeCircleBeats = new Set<number>();
  for (let i = 0; i < totalBeats; i++) {
    if (i === regenIdx) continue;
    const b = beats[i];
    if (
      b.h5TemplateId === 'dsl:concept-spotlight' ||
      (b.h5Html && /sp-hub-svg|sp-conn-svg|<circle[^>]*\br=["'](?:[7-9]\d|[1-9]\d{2})/i.test(b.h5Html))
    ) {
      episodeCircleBeats.add(i);
    }
  }

  const plans: BeatVarietyPlan[] = [];

  for (let i = 0; i < totalBeats; i++) {
    const beat = beats[i];
    const scores = scoreStagingAffinities(beat, i, totalBeats);

    // Apply strong anti-repetition constraints across the episode window
    const prev1 = i >= 1 ? assignedStagings[i - 1] : null;
    const prev2 = i >= 2 ? assignedStagings[i - 2] : null;
    const prev3 = i >= 3 ? assignedStagings[i - 3] : null;

    let chosenStaging: VisualStagingId = ALL_STAGING_IDS[i % ALL_STAGING_IDS.length];
    let bestScore = -Infinity;

    for (const stId of ALL_STAGING_IDS) {
      let sc = scores[stId];
      const used = stagingUsageCount.get(stId) ?? 0;

      // HARD ban on repeating within 2 preceding beats (3-beat sliding window!)
      if (stId === prev1) sc -= 100;
      if (stId === prev2) sc -= 60;
      if (stId === prev3) sc -= 12;

      // Episode-wide diversity balancing so no single visual staging dominates the film
      if (used >= maxUsesPerStaging) {
        sc -= 40 + (used - maxUsesPerStaging) * 20;
      } else {
        sc -= used * 3.8;
      }

      // Deterministic tie-breaker spread by beat index
      sc += ((i * 7 + ALL_STAGING_IDS.indexOf(stId) * 3) % 11) * 0.01;

      if (sc > bestScore) {
        bestScore = sc;
        chosenStaging = stId;
      }
    }

    if (beat.visualMode !== 'title-card' && beat.visualMode !== 'image-focus') {
      assignedStagings[i] = chosenStaging;
      stagingUsageCount.set(chosenStaging, (stagingUsageCount.get(chosenStaging) ?? 0) + 1);
    }

    // ---- 8-Family Simulation Director with Anti-Flowchart Budget & Cross-Chapter Rotation ----
    const famScores = scoreSimulationFamilyAffinities(beat, i, totalBeats, forbidTechBoxes);
    const prevFam1 = i >= 1 ? assignedFamilies[i - 1] : null;
    const prevFam2 = i >= 2 ? assignedFamilies[i - 2] : null;
    let chosenFamily: BeatSimulationFamily = ALL_SIMULATION_FAMILIES[(i + episodeOrdinal) % ALL_SIMULATION_FAMILIES.length];
    let bestFamScore = -Infinity;

    for (const famId of ALL_SIMULATION_FAMILIES) {
      let fsc = famScores[famId];
      const usedFam = familyUsageCount.get(famId) ?? 0;

      // HARD ban on adjacent identical simulation families
      if (famId === prevFam1) fsc -= 120;
      if (famId === prevFam2) fsc -= 45;

      // HARD Anti-Flowchart cap (<= 25% flowcharts across episode, except genuine 3D orbital/atomic beats!)
      const isOrbitalBeat = /vệ tinh|quỹ đạo|chòm sao|hành tinh|thiên văn|nguyên tử|hạt nhân/i.test(
        `${beat.title || ''} ${beat.narration || ''}`,
      );
      if (famId === 'live-flow-sankey' && usedFam >= maxFlowFamilyUses && !isOrbitalBeat) {
        fsc -= 95 + (usedFam - maxFlowFamilyUses) * 30;
      } else if (usedFam >= maxUsesPerFamily) {
        fsc -= 48 + (usedFam - maxUsesPerFamily) * 22;
      } else {
        // Strong reward for unused families so every 10-15 beat episode naturally hits >= 6 distinct models!
        fsc += usedFam === 0 ? 3.2 : -usedFam * 3.4;
      }

      // Cross-chapter freshness: on first 3 content beats, de-prioritize families overused at the start of prior chapters
      if (i <= 3 && priorEpisodeFamilies.has(famId)) {
        fsc -= 5.8;
      }

      // Deterministic episode-shifted tie-breaker so Chapter 1, 2, 3 don't resolve ties identically
      fsc += (((i + episodeOrdinal * 3) * 5 + ALL_SIMULATION_FAMILIES.indexOf(famId) * 3) % 13) * 0.01;

      if (fsc > bestFamScore) {
        bestFamScore = fsc;
        chosenFamily = famId;
      }
    }
    if (beat.visualMode !== 'title-card' && beat.visualMode !== 'image-focus') {
      assignedFamilies[i] = chosenFamily;
      familyUsageCount.set(chosenFamily, (familyUsageCount.get(chosenFamily) ?? 0) + 1);
    }
    const familySpec = SIMULATION_FAMILIES[chosenFamily];

    // Filter recommended tools cleanly on a PER-BEAT basis:
    // ONLY keep code/SQL execution boxes when THIS specific beat explicitly teaches code/SQL/algorithms!
    const beatHayForEngine = `${beat.title || ''} ${beat.narration || ''} ${(beat.diagramLabels || []).join(' ')}`.toLowerCase();
    const beatHasExplicitCode =
      !forbidTechBoxes &&
      (beat.sceneKind === 'algo-code' ||
        /cú pháp|\bsql\b|begin tran|\bgrant\b|\brevoke\b|select\s|insert\s|update\s|delete\s|try\.\.\.catch|xact_abort|create\s+(?:proc|trigger|view|table|function)|\bcode\b|thuật toán|mã nguồn|lập trình/i.test(
          beatHayForEngine,
        ));
    // Positive 3D/Mechanical Whitelist: ONLY unlock 3D WebGL / mechanical / fluid engines (`ThreeViz.*`, `SimViz.flowField`, `SimViz.cutawayLine`)
    // when THIS beat genuinely teaches a physical 3D object, machine/engine, architectural massing, orbit, helix, pipe/cable, or 3D surface!
    const isPhysical3dBeat =
      beat.sceneKind === 'simulation-3d' || isPhysical3dOrMechanicalBeat(beatHayForEngine);
    const NON_SPATIAL_EXCLUDED_3D_ENGINES = new Set<string>(MECHANICAL_OR_3D_ENGINES);
    const isLlmOrAiAgentBeat =
      /\b(?:ai\s*agent|agentic|llm|rag|react|tool.?call|prompt|chatbot|embedding|vector\s*db)\b|trợ lý ai|tác tử ai/i.test(
        beatHayForEngine,
      );
    const isSubnetOrBitBeat =
      /\b(?:cidr|subnet|ipv4|ipv6|routing|firewall|octet)\b|mạng con|nhị phân|phép and|bảng.*mạng con/i.test(
        beatHayForEngine,
      );
    const baseRecommendedTools = familySpec.recommendedTools.filter((t) => {
      if (!beatHasExplicitCode && (t === 'MotionKit.codeWalkthrough' || t === 'MotionKit.tableSim')) {
        return false;
      }
      if (forbidTechBoxes && t === 'TechIcons') {
        return false;
      }
      if (isLlmOrAiAgentBeat && t === 'SimViz.agentSim') {
        return false;
      }
      if (isSubnetOrBitBeat && t === 'SimViz.isotypeGrid') {
        return false;
      }
      if (!isPhysical3dBeat && NON_SPATIAL_EXCLUDED_3D_ENGINES.has(t)) {
        return false;
      }
      return true;
    });

    // ---- Concrete Simulation Engine & 3D Shape-Language Deduplication ----
    // Prevents two isometric-cube engines (e.g. isoStack + isoDiorama) or two rectangular-box 3D engines from repeating in the same lecture!
    const SHAPE_SIBLING_GROUPS: string[][] = [
      ['SimViz.isoStack', 'SimViz.isoDiorama', 'SimViz.isotypeGrid'],
      ['ThreeViz.explodedArch', 'ThreeViz.whiteMassingStage', 'ThreeViz.sectionCut'],
    ];
    const expandShapeSiblings = (eng: string, targetSet: Set<string>) => {
      targetSet.add(eng);
      for (const grp of SHAPE_SIBLING_GROUPS) {
        if (grp.includes(eng)) {
          for (const sib of grp) targetSet.add(sib);
        }
      }
    };

    // Shared utility / typesetting / coordinate-axis setup helpers that multiple beats in a Math/Design lecture
    // legitimately share (e.g. `MathViz.renderTex` for KaTeX formulas, `MathViz.createAxes2D` for Oxy planes) — NEVER ban!
    const SHARED_HELPER_PRIMITIVES = new Set<string>([
      'MathViz.renderTex',
      'MathViz.createAxes2D',
      'MathViz.createCamera3D',
      'MathViz.fitCamera3D',
      'SketchViz.create',
      'SketchViz.reveal',
      'MetaphorViz.choreograph',
    ]);

    const forbiddenEnginesSet = new Set<string>();
    // Engineering stress / foundation bearing-pressure / settlement checks MUST render a real engineering
    // cross-section with contact pressure distribution & limit line R — NEVER a business bar chart!
    const isEngineeringStressOrFoundationCheck =
      /áp lực đáy móng|ứng suất đáy móng|cường độ nền|kiểm tra\s*(?:áp lực|ứng suất|độ lún|chọc thủng)|p_?max\s*[≤<=]\s*r\b|p_?tb\b.*p_?max\b/i.test(
        beatHayForEngine,
      );
    if (isEngineeringStressOrFoundationCheck) {
      forbiddenEnginesSet.add('EChartsViz.bar');
      forbiddenEnginesSet.add('EChartsViz.horizontalBar');
      forbiddenEnginesSet.add('EChartsViz.stackedBar');
      forbiddenEnginesSet.add('EChartsViz');
      forbiddenEnginesSet.add('ChartViz');
    }
    // Cross-lecture cooldown for repetitive cliché metaphors/templates:
    // Keep precision domain instruments (npvCashflow, tAccountLedger, EChartsViz, MathViz, PhysicsViz, ThreeViz, DesignViz, InteriorViz, LangViz),
    // but actively cool down overused generic metaphors (`balanceScale`, `sankey`, `splitArena`, `venn`, `prismFilter`, `nestedLayers`, `isoStack`, `timeline`)
    // when they already appeared in the user's recent 5 lectures — unlocking fresh bespoke SVG creativity!
    const CROSS_LECTURE_COOLDOWN_ENGINES = new Set<string>([
      'FinanceViz.sankey',
      'MetaphorViz.balanceScale',
      'MetaphorViz.splitArena',
      'MetaphorViz.prismFilter',
      'MetaphorViz.nestedLayers',
      'MetaphorViz.xrayDiff',
      'MetaphorViz.entityFlow',
      'MetaphorViz.documentErosion',
      'MetaphorViz.anchorDrift',
      'EditorialViz.venn',
      'EditorialViz.timeline',
      'WhiteboardViz.sketchFlow',
      'WhiteboardViz.conceptPin',
      'SimViz.isoStack',
    ]);
    for (const [priorEng, priorCnt] of priorEngineCounts.entries()) {
      if (priorCnt > 0 && CROSS_LECTURE_COOLDOWN_ENGINES.has(priorEng)) {
        forbiddenEnginesSet.add(priorEng);
      }
    }
    // Domain-accurate CS/IT guardrails: never use crowd-dot simulation for AI Agents or dot-grids for IP Subnet / non-quantitative taxonomy slides
    if (isLlmOrAiAgentBeat) forbiddenEnginesSet.add('SimViz.agentSim');
    const beatHasExplicitCounts = /\b\d+(?:[.,]\d+)?\s*(?:%|mẫu|người|điểm|đơn vị|học viên|nút|bản ghi|trên\s*\d+|\/\d+)\b|\bisotype\b|biểu đồ đếm/i.test(beatHayForEngine);
    if (isSubnetOrBitBeat || !beatHasExplicitCounts || /phân loại đa lớp|xếp hạng|multiclass|ranking|hồi quy/i.test(beatHayForEngine)) {
      forbiddenEnginesSet.add('SimViz.isotypeGrid');
    }
    // 1) Ban every concrete engine (AND its visual shape siblings!) used by preceding beats in the episode
    for (let j = 0; j < i; j++) {
      for (const eng of actualEnginesByBeat[j]) {
        if (SHARED_HELPER_PRIMITIVES.has(eng)) continue;
        if (i - j <= 6) expandShapeSiblings(eng, forbiddenEnginesSet);
        else forbiddenEnginesSet.add(eng);
      }
      if (
        assignedPrimaryEngines[j] &&
        assignedPrimaryEngines[j] !== 'custom-svg-metaphor' &&
        !SHARED_HELPER_PRIMITIVES.has(assignedPrimaryEngines[j]!)
      ) {
        if (i - j <= 6) expandShapeSiblings(assignedPrimaryEngines[j]!, forbiddenEnginesSet);
        else forbiddenEnginesSet.add(assignedPrimaryEngines[j]!);
      }
    }
    // 2) Ban any concrete engine already used >= 1 time anywhere in the episode (with 85+ engines across 28 libraries, every beat gets a unique visual!)
    // Exception: core foreign-language pedagogy stages (`LangViz.sentenceSurgery`, `LangViz.legoSentence`, `LangViz.dialogueStage`)
    // may appear up to 3 times across a 12-16 beat language episode (never on adjacent beats, handled by window j >= i-2 below)
    // so language episodes stay >= 75% native sentence/dialogue pedagogy instead of falling back to IT flowcharts!
    const LANG_REPEATABLE_ENGINES = new Set<string>([
      'LangViz.sentenceSurgery',
      'LangViz.legoSentence',
      'LangViz.dialogueStage',
      'LangViz.conjugationBoard',
    ]);
    for (const [eng, cnt] of engineUsageCount.entries()) {
      if (eng === 'custom-svg-metaphor' || SHARED_HELPER_PRIMITIVES.has(eng)) continue;
      const cap = LANG_REPEATABLE_ENGINES.has(eng) ? 4 : 1;
      if (cnt >= cap && !actualEnginesByBeat[i].includes(eng)) {
        expandShapeSiblings(eng, forbiddenEnginesSet);
      }
    }
    const recentlyUsedForbidden = Array.from(forbiddenEnginesSet);
    // 3) Append mechanical/3D engines AFTER recently-used engines when this beat is NOT physical/3D so:
    //    - `preferredSimEngine` can NEVER pick a 3D mechanical engine on non-3D topics
    //    - `auditH5VarietyCompliance` deterministically blocks rogue `ThreeViz.*` calls on Pomodoro/Languages/Economics/etc.
    const episodeLangHay = beats.map((b) => `${b.title || ''} ${b.narration || ''}`).join(' ').toLowerCase();
    if (episodeSkillPack) {
      for (const fEng of episodeSkillPack.forbiddenEngines) {
        forbiddenEnginesSet.add(fEng);
      }
      if (beat.visualPlan?.dataRequirements.hasNumericData === false) {
        forbiddenEnginesSet.add('SimViz.isotypeGrid');
      }
      if (beat.visualPlan?.dataRequirements.hasExplicitCode === false) {
        forbiddenEnginesSet.add('AlgoViz.codeStepper');
        forbiddenEnginesSet.add('MotionKit.codeWalkthrough');
      }
    }
    const isTechOrCsEpisode =
      episodeSkillPack
        ? episodeSkillPack.id === 'cs-ai'
        : !forbidTechBoxes &&
          /\bcntt\b|học máy|machine learning|deep learning|cây quyết định|decision tree|mạng máy tính|cấu trúc dữ liệu|giải thuật|hệ quản trị cơ sở dữ liệu|\brag\b|vector database|\bcidr\b|firewall|call stack|thuật toán/i.test(
            episodeLangHay,
          );
    if (isTechOrCsEpisode) {
      forbiddenEnginesSet.add('LangViz.dialogueStage');
      forbiddenEnginesSet.add('LangViz.sentenceSurgery');
      forbiddenEnginesSet.add('LangViz.legoSentence');
      forbiddenEnginesSet.add('LangViz.tenseTimeline');
      forbiddenEnginesSet.add('LangViz.conjugationBoard');
      forbiddenEnginesSet.add('LangViz.jpPitchSkyline');
      forbiddenEnginesSet.add('LangViz.radicalBreakdown');
      forbiddenEnginesSet.add('HanziViz.mount');
    }
    const isLanguageEpisode =
      !isTechOrCsEpisode &&
      /tiếng anh|tiếng nhật|tiếng trung|ngoại ngữ|business english|writing basics|sentence writing|commonly confused|capitalization|irregular verbs|subject-verb|[\u3040-\u30ff]/i.test(
        episodeLangHay,
      );
    const isLanguageLessonBeatGlobal =
      !isTechOrCsEpisode &&
      (isLanguageEpisode ||
        /tiếng anh|tiếng nhật|tiếng trung|ngoại ngữ|văn hóa nhật|tự giới thiệu|chào hỏi|giao tiếp|hội thoại|gọi món|nhà hàng|phỏng vấn|xin việc|từ vựng|phiên âm|\bipa\b|romaji|hiragana|katakana|jikoshoukai|yoroshiku|ojigi|phản xạ|flashcard|lịch sự|phát âm|ngữ điệu|mô hình star|tell me about yourself|mệnh đề (?:độc lập|phụ thuộc|chính|quan hệ)|câu cụt|mảnh câu|câu chạy|run-on|fragment|comma splice|fused sentence|gerund|infinitive|fanboys|từ phụ thuộc|cụm giới từ|chủ ngữ|động từ|tân ngữ|business english|writing basics|sentence writing|agreement|hòa hợp|chia động từ|thêm\s*-e?s|nhóm đuôi|chính tả|bất quy tắc|ngôi thứ|viết hoa|danh từ riêng|từ dễ (?:gây )?nhầm lẫn|[\u3040-\u30ff]/i.test(
          beatHayForEngine,
        ));
    if (isLanguageLessonBeatGlobal) {
      forbiddenEnginesSet.add('SimViz.isoStack');
      forbiddenEnginesSet.add('SimViz.metroMap');
      forbiddenEnginesSet.add('SimViz.cutawayLine');
      forbiddenEnginesSet.add('SimViz.flowField');
      forbiddenEnginesSet.add('SimViz.isoDiorama');
      forbiddenEnginesSet.add('SimViz.isotypeGrid');
      forbiddenEnginesSet.add('SimViz.agentSim');
      forbiddenEnginesSet.add('MetaphorViz.balanceScale');
      forbiddenEnginesSet.add('MetaphorViz.xrayDiff');
      forbiddenEnginesSet.add('MetaphorViz.prismFilter');
      forbiddenEnginesSet.add('MetaphorViz.anchorDrift');
      forbiddenEnginesSet.add('MetaphorViz.documentErosion');
      forbiddenEnginesSet.add('MetaphorViz.entityFlow');
      forbiddenEnginesSet.add('MetaphorViz.nestedLayers');
      forbiddenEnginesSet.add('GeoViz.mount');
      forbiddenEnginesSet.add('GeoViz.urbanZoning');
      const beatHasNumericStats = /\d+(?:[.,]\d+)?\s*(?:%|ms|giây|tỷ|triệu|nghìn|km|gbps|tbps|usd|vnđ|vnd|đồng)/i.test(beatHayForEngine);
      if (!beatHasNumericStats) {
        forbiddenEnginesSet.add('EChartsViz.funnel');
        forbiddenEnginesSet.add('EChartsViz.radar');
        forbiddenEnginesSet.add('EChartsViz.scatter');
        forbiddenEnginesSet.add('EChartsViz.gauge');
        forbiddenEnginesSet.add('EChartsViz.pie');
      }
      // Cap box-and-arrow / tree diagram engines at <= 2 total beats per language episode
      const langDiagramUsed =
        (engineUsageCount.get('EditorialViz.syntaxTree') ?? 0) +
        (engineUsageCount.get('WhiteboardViz.sketchFlow') ?? 0) +
        (engineUsageCount.get('MetaphorViz.flowGraph') ?? 0) +
        (engineUsageCount.get('FlowLayout.archDiagram') ?? 0);
      if (langDiagramUsed >= 2) {
        forbiddenEnginesSet.add('EditorialViz.syntaxTree');
        forbiddenEnginesSet.add('WhiteboardViz.sketchFlow');
        forbiddenEnginesSet.add('MetaphorViz.flowGraph');
        forbiddenEnginesSet.add('FlowLayout.archDiagram');
      }
      // Allow repeatable LangViz stages on non-adjacent beats (gap >= 2) even though step 1 banned j < i
      for (const lEng of LANG_REPEATABLE_ENGINES) {
        const usedTotal = engineUsageCount.get(lEng) ?? 0;
        const usedRecently =
          (i >= 1 && (actualEnginesByBeat[i - 1].includes(lEng) || assignedPrimaryEngines[i - 1] === lEng)) ||
          (i >= 2 && (actualEnginesByBeat[i - 2].includes(lEng) || assignedPrimaryEngines[i - 2] === lEng));
        if (usedTotal < 3 && !usedRecently) {
          forbiddenEnginesSet.delete(lEng);
        }
      }
    }
    if (!isPhysical3dBeat) {
      for (const mechEng of MECHANICAL_OR_3D_ENGINES) {
        forbiddenEnginesSet.add(mechEng);
      }
    }
    // ---- 3-Tier Multi-Discipline Simulation Router ----
    // Tier 1: Domain-Precision Engine (Regex + validated Storyboard `engineHint` for 16 specialized libraries)
    // Tier 2: Bespoke Real-World Object SVG + GSAP (`custom-svg-metaphor` for Pomodoro clock, Maslow pyramid, Iceberg, Flywheel...)
    // Tier 3: Rotated 22+ General Archetypes (`EChartsViz.radar/funnel/scatter/gauge`, `MetaphorViz.*`, `WhiteboardViz.*`, `EditorialViz.*`, `SimViz.*`)
    const hasHardNumbers = /\d+(?:[.,]\d+)?\s*(?:%|ms|giây|tỷ|triệu|nghìn|km|gbps|tbps|usd|vnđ|vnd|đồng)/i.test(beatHayForEngine);
    const rawHint = normalizeEngineHint(
      beat.visualPlan?.visualPrimitive &&
        (!episodeSkillPack || isEngineAllowedInPack(episodeSkillPack, beat.visualPlan.visualPrimitive))
        ? beat.visualPlan.visualPrimitive
        : beat.engineHint,
    );
    let validEngineHint: string | undefined;
    if (rawHint === 'custom-svg-metaphor') {
      validEngineHint = 'custom-svg-metaphor';
    } else if (
      rawHint &&
      KNOWN_ENGINE_ID_SET.has(rawHint) &&
      (!episodeSkillPack || isEngineAllowedInPack(episodeSkillPack,rawHint)) &&
      subjectEngineAllowed(rawHint, beatHayForEngine, detectBeatDomainSimCandidates(beatHayForEngine, hasHardNumbers)) &&
      !forbiddenEnginesSet.has(rawHint) &&
      !(!isPhysical3dBeat && NON_SPATIAL_EXCLUDED_3D_ENGINES.has(rawHint)) &&
      !((rawHint === 'FinanceViz.tAccountLedger' || rawHint === 'FinanceViz.npvCashflow') && !hasHardNumbers) &&
      !(forbidTechBoxes && !beatHasExplicitCode && (rawHint.startsWith('AlgoViz.') || rawHint.startsWith('MotionKit.')))
    ) {
      validEngineHint = rawHint;
    }

    const domainSimCandidates = detectBeatDomainSimCandidates(beatHayForEngine, hasHardNumbers);
    if (
      validEngineHint &&
      validEngineHint !== 'custom-svg-metaphor' &&
      SPECIALIZED_TIER1_PREFIXES.some((pfx) => validEngineHint!.startsWith(pfx)) &&
      !domainSimCandidates.includes(validEngineHint)
    ) {
      domainSimCandidates.unshift(validEngineHint);
    }

    const extraHintTools =
      validEngineHint &&
      validEngineHint !== 'custom-svg-metaphor' &&
      !domainSimCandidates.includes(validEngineHint) &&
      !baseRecommendedTools.includes(validEngineHint)
        ? [validEngineHint]
        : [];
    const recommendedTools = [
      ...domainSimCandidates,
      ...extraHintTools,
      ...baseRecommendedTools.filter((t) => !domainSimCandidates.includes(t)),
    ];
    const domainCandidateSet = new Set(domainSimCandidates);

    const scoreEngineSemanticBonus = (eng: string): number => {
      if (domainCandidateSet.has(eng)) {
        // First matched specialized engine gets +35, second gets +30 so specialized domain libraries win cleanly while rotating across beats
        const rankIdx = domainSimCandidates.indexOf(eng);
        return Math.max(24, 35 - rankIdx * 5);
      }
      if (validEngineHint && eng === validEngineHint) {
        return 25;
      }
      if (eng === 'ThreeViz.orbitalSystem' && /vệ tinh|quỹ đạo|chòm sao|hành tinh|thiên văn|nguyên tử|hạt nhân|electron/i.test(beatHayForEngine)) return 26;
      if (
        eng === 'ThreeViz.cylinderCutaway' &&
        !/địa hình|thủy văn|địa chất (?:nền|công trình)|khảo sát tuyến|đường ô\s*tô|nền móng/i.test(beatHayForEngine) &&
        /đồng tâm|lõi.*vỏ|bọc thép|cáp quang|ống dẫn nhiều lớp|lõi trái đất|khí quyển/i.test(beatHayForEngine)
      ) {
        return 26;
      }
      if (eng === 'ThreeViz.helixStructure' && /xoắn kép|\bdna\b|\barn\b|chuỗi xoắn|helix|gen\b|nhiễm sắc/i.test(beatHayForEngine)) return 26;
      if (eng === 'ThreeViz.surfacePlot3D' && /hàm mất mát|gradient|cực trị|tối ưu băng thông|mặt cong|địa hình|phân bổ tải|bề mặt sóng/i.test(beatHayForEngine)) return 24;
      if (eng === 'ThreeViz.customAssembly' && /mạng lưới lai|hệ thống lai|lắp ráp|cơ cấu|truyền động|kết hợp.*vệ tinh|trạm mặt đất/i.test(beatHayForEngine)) return 24;
      if (eng === 'ThreeViz.whiteMassingStage' && /sa bàn|khối trắng|góc nắng|bóng đổ|khối tích công trình/i.test(beatHayForEngine)) return 25;
      if (eng === 'SimViz.flowField' && /khuếch đại|edfa|khí động|thủy lực|trường dòng|dòng xung|luồng hạt/i.test(beatHayForEngine)) return 24;
      if (eng === 'SimViz.cutawayLine' && /dây chuyền sản xuất|băng chuyền|mặt cắt dây chuyền|buồng máy.*trạm/i.test(beatHayForEngine)) return 25;
      if (eng === 'SimViz.isoStack' && /phân tầng\s*2[.,]5d|isometric.*(?:tầng|lớp)|khối phân tầng\s*isometric/i.test(beatHayForEngine)) return 24;
      if (eng === 'SimViz.metroMap' && /tuyến metro|đa tuyến|trạm.*tuyến|mạng lưới tuyến/i.test(beatHayForEngine)) return 23;
      if (eng === 'SimViz.isotypeGrid' && /dân số|mật độ cư dân|đếm trực quan|isotype/i.test(beatHayForEngine)) return 22;
      if ((eng === 'EChartsViz' || eng === 'ChartViz' || eng === 'EChartsViz.bar' || eng === 'EChartsViz.pie' || eng === 'EChartsViz.donut') && hasHardNumbers && /so sánh|độ trễ|tốc độ|biểu đồ|thống kê|tỷ trọng|tỷ lệ|thời lượng|phần trăm|%/i.test(beatHayForEngine)) return 24;
      if (eng === 'EChartsViz.waterfall' && /thác nước|bào mòn|cầu nối|doanh thu.*giá vốn|lãi ròng|tích lũy chi phí|p&l|biên lợi nhuận/i.test(beatHayForEngine)) return 25;
      if (eng === 'EChartsViz.stackedBar' && /cơ cấu tài sản|cơ cấu nguồn vốn|cơ cấu chi phí|tài sản.*nguồn vốn|cột chồng/i.test(beatHayForEngine)) return 24;
      if (eng === 'EChartsViz.horizontalBar' && /xếp hạng|so sánh phương án|so sánh chi phí|top\s*\d/i.test(beatHayForEngine)) return 22;
      if (eng === 'EChartsViz.radar' && /5 áp lực|porter|đa chiều|khung năng lực|đa tiêu chí|radar|mạng nhện|năng lực cạnh tranh/i.test(beatHayForEngine)) return 24;
      if (eng === 'EChartsViz.funnel' && /phễu|aida|chuyển đổi|sàng lọc qua các bước/i.test(beatHayForEngine)) return 22;
      if (eng === 'EChartsViz.scatter' && /phân tán|tương quan|hồi quy|rủi ro.*lợi suất|đường biên hiệu quả|định vị thương hiệu|bản đồ định vị|bản đồ\s*(?:hai|2)\s*trục|perceptual map|vị thế thương hiệu|định vị.*tâm trí/i.test(beatHayForEngine)) return 24;
      if (eng === 'MetaphorViz.anchorDrift' && /trôi nghĩa|đứt neo|lệch chuẩn|thiên lệch|ảo giác/i.test(beatHayForEngine)) return 20;
      if (eng === 'WhiteboardViz.sketchFlow' && /phác thảo|ý tưởng|bảng trắng|tư duy|quy trình|các bước/i.test(beatHayForEngine)) return 18;
      if (eng === 'WhiteboardViz.conceptPin' && /khái niệm|trọng tâm|bản đồ tư duy|yếu tố|thành phần|trụ cột/i.test(beatHayForEngine)) return 17;
      const isLanguageLessonBeat = isLanguageLessonBeatGlobal;
      if (
        isLanguageLessonBeat &&
        (eng === 'MetaphorViz.balanceScale' ||
          eng === 'SimViz.isoStack' ||
          eng === 'SimViz.metroMap' ||
          eng === 'SimViz.cutawayLine' ||
          eng.startsWith('ThreeViz.') ||
          eng.startsWith('Cad3DViz.') ||
          eng.startsWith('PhysicsViz.') ||
          eng.startsWith('CivilViz.'))
      ) {
        return -100;
      }
      if (eng === 'MetaphorViz.balanceScale') {
        // Reserve balanceScale strictly for literal two-sided equilibrium (Accounting Equation or Supply–Demand),
        // NEVER force the exact same blue balance scale onto general comparisons, Porter forces, or TVM!
        if (/phương trình kế toán|tài sản\s*=.*nợ|cân bằng cung\s*[-–/]\s*cầu|cán cân kế toán/i.test(beatHayForEngine)) return 18;
        return -50;
      }
      if (eng === 'MetaphorViz.xrayDiff' && /lỗi sai|sửa lỗi|soi chiếu|kiểm chứng|cách cũ.*cách mới|sai.*đúng|nhạt nhòa|nâng cấp/i.test(beatHayForEngine)) return 18;
      if (eng === 'MetaphorViz.prismFilter' && /sàng lọc|phân loại|tiêu chí|tách luồng|chọn lọc|bộ lọc|loại bỏ/i.test(beatHayForEngine)) return 18;
      if (eng === 'MetaphorViz.documentErosion' && /biến đổi|tóm tắt|hao hụt|suy giảm|tiến triển|chuyển hóa|qua từng chặng/i.test(beatHayForEngine)) return 17;
      if (eng === 'EditorialViz.timeline' && /lịch sử|giai đoạn|lộ trình|tiến trình|chu kỳ|theo thời gian|các mốc|lượt/i.test(beatHayForEngine)) return 18;
      if (
        eng === 'EditorialViz.venn' &&
        !/trước\s*(?:và|&|↔|vs\.?)\s*sau|cải tạo|tối ưu áp phích|chói lóa|tiếng vang|pestel|swot|4p|7p|porter|5 áp lực|ma trận|môi trường vĩ mô/i.test(beatHayForEngine) &&
        /giao thoa|điểm chung|tập hợp/i.test(beatHayForEngine)
      ) {
        return 17;
      }
      if (eng === 'SimViz.agentSim' && /chuyển dịch|thay đổi hành vi|phân bổ nhóm|đám đông|tác tử/i.test(beatHayForEngine)) return 17;
      if (eng === 'MetaphorViz.gaugeMeter' && /thang đo|mức độ|hiệu suất|năng lượng|tốc độ|rủi ro|thanh khoản/i.test(beatHayForEngine)) return 16;
      return 0;
    };

    const FALLBACK_2D_VARIETY_POOL = [
      'WhiteboardViz.conceptPin',
      'WhiteboardViz.sketchFlow',
      'EditorialViz.timeline',
      'EditorialViz.venn',
      'MetaphorViz.prismFilter',
      'MetaphorViz.xrayDiff',
      'MetaphorViz.anchorDrift',
      'MetaphorViz.documentErosion',
      'MetaphorViz.gaugeMeter',
      'MetaphorViz.nestedLayers',
      'MetaphorViz.entityFlow',
      'MetaphorViz.splitArena',
      'EChartsViz.waterfall',
      'EChartsViz.stackedBar',
      'EChartsViz.horizontalBar',
      'EChartsViz.donut',
      'EChartsViz.radar',
      'EChartsViz.funnel',
      'EChartsViz.scatter',
      'EChartsViz.gauge',
      'EChartsViz.pie',
      'SimViz.agentSim',
    ];
    const unbannedDomainCandidates = domainSimCandidates.filter((c) => !forbiddenEnginesSet.has(c));
    const prevAssignedWasCustomSvg = i >= 1 && assignedPrimaryEngines[i - 1] === 'custom-svg-metaphor';
    const isTier2CustomMetaphor =
      unbannedDomainCandidates.length === 0 &&
      (validEngineHint === 'custom-svg-metaphor' ||
        (!validEngineHint && !prevAssignedWasCustomSvg && isBespokeSvgMetaphorBeat(beatHayForEngine)));

    const rawConcreteTools = recommendedTools.filter((t) => (t.includes('.') || t === 'EChartsViz' || t === 'ChartViz') && !(!hasHardNumbers && ['FinanceViz.tAccountLedger','FinanceViz.npvCashflow'].includes(t)));
    // NEVER pick an already-banned or off-topic engine! If every tool in this family was already used earlier in THIS episode,
    // widen to unused 2D engines across the whole library rather than repeating `MetaphorViz.splitArena` twice!
    const unbannedFamilyTools = rawConcreteTools.filter((t) => !forbiddenEnginesSet.has(t));
    const candidateTools =
      unbannedFamilyTools.length > 0
        ? unbannedFamilyTools
        : FALLBACK_2D_VARIETY_POOL.filter((t) => !forbiddenEnginesSet.has(t));

    let preferredSimEngine: string | undefined;
    const alreadyRenderedEngines = actualEnginesByBeat[i];
    if (alreadyRenderedEngines.length > 0) {
      preferredSimEngine = alreadyRenderedEngines[0];
    } else if (isTier2CustomMetaphor) {
      preferredSimEngine = 'custom-svg-metaphor';
    } else if (candidateTools.length > 0) {
      let bestEngScore = -Infinity;
      let bestSemanticBonus = -Infinity;
      for (let tIdx = 0; tIdx < candidateTools.length; tIdx++) {
        const eng = candidateTools[tIdx];
        const semBonus = scoreEngineSemanticBonus(eng);
        let eScore = 10 - (engineUsageCount.get(eng) ?? 0) * 6 + semBonus;
        // Cross-project freshness penalty: rotate away from general engines already shown in the user's recent 2-3 lectures!
        const priorUses = priorEngineCounts.get(eng) ?? 0;
        if (priorUses > 0 && !domainCandidateSet.has(eng)) {
          eScore -= Math.min(28, priorUses * 13);
        }
        // Shift selection deterministically across episodeOrdinal & beatIndex so consecutive episodes vary their first choice!
        eScore += (((i + episodeOrdinal * 3) + tIdx * 5) % Math.max(1, candidateTools.length + 2)) * 0.32;
        if (eScore > bestEngScore) {
          bestEngScore = eScore;
          bestSemanticBonus = semBonus;
          preferredSimEngine = eng;
        }
      }
      // Creativity-First Bespoke Guard:
      // 1) If NO specialized domain simulator AND NO general widget matched (bestSemanticBonus <= 0) -> bespoke SVG + GSAP!
      // 2) Even if a generic keyword loosely matched a canned cliché template (`balanceScale`, `sankey`, `venn`, `splitArena`,
      //    `prismFilter`, `nestedLayers`, `sketchFlow`, `conceptPin`, `isoStack`) with NO specialized domain simulator and NO explicit hint,
      //    unleash `'custom-svg-metaphor'` so every lecturer & every lecture gets a fresh, one-of-a-kind visual instead of recycling identical canned templates!
      const CANNED_CLICHE_TEMPLATES = new Set<string>([
        'FinanceViz.sankey',
        'MetaphorViz.balanceScale',
        'MetaphorViz.splitArena',
        'MetaphorViz.prismFilter',
        'MetaphorViz.nestedLayers',
        'MetaphorViz.xrayDiff',
        'MetaphorViz.entityFlow',
        'MetaphorViz.documentErosion',
        'MetaphorViz.anchorDrift',
        'EditorialViz.venn',
        'WhiteboardViz.sketchFlow',
        'WhiteboardViz.conceptPin',
        'SimViz.isoStack',
      ]);
      if (
        unbannedDomainCandidates.length === 0 &&
        !validEngineHint &&
        (bestSemanticBonus <= 0 || (preferredSimEngine && CANNED_CLICHE_TEMPLATES.has(preferredSimEngine)))
      ) {
        preferredSimEngine = 'custom-svg-metaphor';
      }
    }
    assignedPrimaryEngines[i] = preferredSimEngine || null;
    if (
      preferredSimEngine &&
      alreadyRenderedEngines.length === 0 &&
      beat.visualMode !== 'title-card' &&
      beat.visualMode !== 'image-focus'
    ) {
      engineUsageCount.set(preferredSimEngine, (engineUsageCount.get(preferredSimEngine) ?? 0) + 1);
    }

    // Deterministically reserve a STRICTLY UNIQUE per-beat Pillar-4 Motion Rescue engine across all beats 0..totalBeats-1:
    // 1. First choice: this beat's own concrete `preferredSimEngine` (preserving domain precision like `MathViz.*`, `ThreeViz.*`, `SimViz.*`, `HanziViz.*`!)
    // 2. Otherwise: an unused engine from `FALLBACK_2D_VARIETY_POOL` rotated by beatIndex & episodeOrdinal so parallel 4-beat waves NEVER collide on `conceptPin`!
    let reservedMotionEngine: string | undefined;
    if (beat.visualMode !== 'title-card' && beat.visualMode !== 'image-focus') {
      if (
        preferredSimEngine &&
        preferredSimEngine !== 'custom-svg-metaphor' &&
        !reservedMotionUsedSet.has(preferredSimEngine)
      ) {
        reservedMotionEngine = preferredSimEngine;
      } else {
        const poolLen = FALLBACK_2D_VARIETY_POOL.length;
        const startOff = (i * 3 + episodeOrdinal * 5) % poolLen;
        for (let k = 0; k < poolLen; k++) {
          const cand = FALLBACK_2D_VARIETY_POOL[(startOff + k) % poolLen];
          if (!reservedMotionUsedSet.has(cand) && !forbiddenEnginesSet.has(cand)) {
            reservedMotionEngine = cand;
            break;
          }
        }
        if (!reservedMotionEngine) {
          for (let k = 0; k < poolLen; k++) {
            const cand = FALLBACK_2D_VARIETY_POOL[(startOff + k) % poolLen];
            if (!reservedMotionUsedSet.has(cand)) {
              reservedMotionEngine = cand;
              break;
            }
          }
        }
      }
      if (reservedMotionEngine) {
        expandShapeSiblings(reservedMotionEngine, reservedMotionUsedSet);
      }
    }
    const forbiddenSimEngines = Array.from(forbiddenEnginesSet);

    // Reserve a unique rescue template for this beat (never colliding with existing OR parallel sibling beats!)
    const ownCurrentDsl = beat.h5TemplateId?.startsWith('dsl:')
      ? (beat.h5TemplateId.slice(4) as SceneDslTemplateId)
      : null;
    const reservedRescue = reservedRescueByBeat[i];
    const bannedForThisBeat = new Set<SceneDslTemplateId>(existingDslTemplates);
    // Ban EVERY other beat's reserved rescue template so parallel 4-beat waves NEVER pick duplicates!
    for (let oIdx = 0; oIdx < totalBeats; oIdx++) {
      if (oIdx !== i && reservedRescueByBeat[oIdx] && reservedRescueByBeat[oIdx] !== reservedRescue) {
        bannedForThisBeat.add(reservedRescueByBeat[oIdx]);
      }
    }
    // Never allow generic catch-all rescue to switch into concept-spotlight or funnel-filter unless explicitly reserved for this beat!
    if (reservedRescue !== 'concept-spotlight') bannedForThisBeat.add('concept-spotlight');
    if (reservedRescue !== 'funnel-filter') bannedForThisBeat.add('funnel-filter');
    // General-purpose deterministic engines (`elk-diagram` & `live-code-sim`) generate unique topologies/simulations per beat:
    // allow non-adjacent reuse (not on beat i-1 or i+1, max 3 per episode) while keeping rigid templates strictly 1x per episode!
    for (const flexibleEngine of ['elk-diagram', 'live-code-sim'] as SceneDslTemplateId[]) {
      const otherUses = beats.filter((other, oIdx) => oIdx !== i && other.h5TemplateId === `dsl:${flexibleEngine}`);
      const prevUsesIt = i > 0 && beats[i - 1]?.h5TemplateId === `dsl:${flexibleEngine}`;
      const nextUsesIt = i + 1 < totalBeats && beats[i + 1]?.h5TemplateId === `dsl:${flexibleEngine}`;
      if (!prevUsesIt && !nextUsesIt && otherUses.length < 3) {
        bannedForThisBeat.delete(flexibleEngine);
      } else {
        bannedForThisBeat.add(flexibleEngine);
      }
    }
    if (ownCurrentDsl) {
      const countElsewhere = beats.filter(
        (other, oIdx) => oIdx !== i && other.h5TemplateId === `dsl:${ownCurrentDsl}`,
      ).length;
      if (countElsewhere === 0) {
        bannedForThisBeat.delete(ownCurrentDsl);
      }
    }
    // Re-apply strict domain & diagram guards AFTER flexibleEngine/ownCurrentDsl allowances
    // so redrawing an old bad template (e.g. `dsl:live-code-sim` on a Decision Tree diagram) cannot undo the ban!
    if (forbidTechBoxes || !beatHasExplicitCode) {
      bannedForThisBeat.add('code-diff-terminal');
    }
    if (episodeSkillPack) {
      for (const fDsl of episodeSkillPack.forbiddenDslTemplates) {
        bannedForThisBeat.add(fDsl as SceneDslTemplateId);
      }
      if (beat.visualPlan?.dataRequirements.hasExplicitCode === false) {
        bannedForThisBeat.add('live-code-sim');
        bannedForThisBeat.add('code-diff-terminal');
      }
    }
    if (isTechOrCsEpisode) {
      if (/biểu đồ|tần suất|histogram|cây quyết định|hình\s*\d|đệ quy|tách nhánh|node|thuật toán/i.test(beatHayForEngine)) {
        bannedForThisBeat.add('pitfall-track');
        bannedForThisBeat.add('matrix-2x2');
      }
      if (/cấu trúc\s*hình|nút trong.*nút lá|sơ đồ\s*hình|nhánh trái/i.test(beatHayForEngine)) {
        bannedForThisBeat.add('live-code-sim');
      }
    }

    // Gather concrete visual signatures of up to 3 nearest previous beats so Gemini knows EXACTLY what NOT to copy
    const recentAvoidSignatures: string[] = [];
    for (let j = Math.max(0, i - 3); j < i; j++) {
      const nb = beats[j];
      if (nb.visualMode === 'title-card') continue;
      const realSig = detectSceneVisualSignature(nb.h5Html, nb.h5TemplateId);
      const plannedSig = assignedStagings[j] ? VISUAL_STAGINGS[assignedStagings[j]!].labelVi : null;
      const sig = realSig || plannedSig;
      if (sig) {
        recentAvoidSignatures.push(`Cảnh #${j + 1} (${nb.title}): ${sig}`);
      }
    }
    const otherBeatUsedCircle = Array.from(episodeCircleBeats).some((idx) => idx !== i);

    const isTier1PrecisionEngine = Boolean(
      preferredSimEngine &&
      preferredSimEngine !== 'custom-svg-metaphor' &&
      domainCandidateSet.has(preferredSimEngine),
    );
    const isDedicatedSingleCanvasEngine = Boolean(
      isTier1PrecisionEngine ||
      preferredSimEngine === 'custom-svg-metaphor' ||
      (preferredSimEngine &&
        preferredSimEngine !== 'WhiteboardViz.sketchFlow' &&
        preferredSimEngine !== 'MetaphorViz.documentErosion' &&
        preferredSimEngine !== 'EditorialViz.timeline'),
    );

    // ---- 7-Archetype Cinematic Stage Choreographer (>= 30-35% frameless-canvas, >= 4 distinct silhouettes, 0 adjacent repeats!) ----
    const isFinalSummaryBeat = totalBeats >= 3 && i === totalBeats - 1;
    const prevArch1 = i >= 1 ? assignedArchetypes[i - 1] : null;
    const prevArch2 = i >= 2 ? assignedArchetypes[i - 2] : null;
    const prevArch3 = i >= 3 ? assignedArchetypes[i - 3] : null;
    const framelessUsedSoFar = archetypeUsageCount.get('frameless-canvas') ?? 0;

    const mapHintShellToArchetype = (sh?: BeatStageShell): CinematicSceneArchetype | undefined => {
      if (!sh) return undefined;
      if (sh === 'frameless-canvas') return 'frameless-canvas';
      if (sh === 'hero-stat-spotlight') return 'hero-stat-spotlight';
      if (sh === 'triptych-story-strip') return 'triptych-story-strip';
      if (sh === 'journey-timeline') return 'journey-timeline';
      if (sh === 'editorial-takeaway') return 'editorial-takeaway';
      if (sh === 'split-contrast-arena') return 'split-arena-contrast';
      return 'teaching-workbench';
    };
    const hintedArchetype = mapHintShellToArchetype(beat.stageShell);

    let chosenArchetype: CinematicSceneArchetype = 'frameless-canvas';
    if (isFinalSummaryBeat) {
      chosenArchetype = 'editorial-takeaway';
    } else if (chosenFamily === 'dramatic-split-contrast' && prevArch1 !== 'split-arena-contrast') {
      chosenArchetype = 'split-arena-contrast';
    } else {
      let bestArchScore = -Infinity;
      const remainingMiddleBeats = Math.max(1, totalBeats - 1 - i);
      const framelessDeficit = Math.max(0, targetFramelessCount - framelessUsedSoFar);

      for (let aIdx = 0; aIdx < ALL_CONTENT_ARCHETYPES.length; aIdx++) {
        const arch = ALL_CONTENT_ARCHETYPES[aIdx];
        let asc = 1.0;
        const usedArch = archetypeUsageCount.get(arch) ?? 0;

        // Honor explicit cinematic archetype hints gently (never overriding anti-repetition!)
        if (hintedArchetype === arch && arch !== 'teaching-workbench') {
          asc += 4.2;
        } else if (hintedArchetype === 'teaching-workbench' && arch === 'teaching-workbench') {
          asc += 1.6;
        }

        if (arch === 'frameless-canvas') {
          if (framelessUsedSoFar < targetFramelessCount) {
            // Ensure >= 30-35% of H5 beats open up into unboxed full-stage canvases!
            asc += framelessDeficit >= Math.ceil(remainingMiddleBeats / 2) ? 14.5 : 8.2;
          } else {
            asc -= 24 + (framelessUsedSoFar - targetFramelessCount) * 14;
          }
          if (
            isTier1PrecisionEngine ||
            preferredSimEngine === 'custom-svg-metaphor' ||
            chosenStaging === 'center-hero-diagram' ||
            chosenStaging === 'nested-layers-cutaway'
          ) {
            asc += 3.8;
          }
        } else if (arch === 'hero-stat-spotlight') {
          if (
            hasHardNumbers ||
            chosenFamily === 'metric-chart-gauge' ||
            /tỷ lệ|phần trăm|%|công thức|định luật|hệ số|1[.,]618|25\s*phút|kpi|tốc độ|hiệu suất|đạo hàm|tích phân|diện tích/i.test(
              beatHayForEngine,
            )
          ) {
            asc += 6.8;
          }
          asc -= usedArch * 9.5;
        } else if (arch === 'triptych-story-strip') {
          if (
            isTier1PrecisionEngine ||
            isPhysical3dBeat ||
            beatHasExplicitCode ||
            isDedicatedSingleCanvasEngine ||
            usedArch >= 1
          ) {
            // Never squeeze single-canvas precision geometry / 3D / chart / metaphor / Hanzi engines into 3 narrow triptych columns,
            // and cap triptych-story-strip to at most 1 beat per lecture!
            asc -= 65;
          } else if (
            /(?:\b3\b|ba)\s*(?:bước|giai đoạn|trụ cột|nhóm|chặng)|nguyên nhân.*kết quả/i.test(
              beatHayForEngine,
            ) &&
            (chosenFamily === 'editorial-hero-poster' ||
              preferredSimEngine === 'WhiteboardViz.sketchFlow' ||
              preferredSimEngine === 'MetaphorViz.documentErosion')
          ) {
            asc += 5.4;
          } else {
            asc -= 5.0;
          }
          asc -= usedArch * 14.0;
        } else if (arch === 'split-arena-contrast') {
          const forbid2BoxCollapse =
            beat.sceneKind === 'swimlane-process' ||
            beat.sceneKind === 'architecture-flow' ||
            /swimlane|\d\s*làn\b|liên bảng|\berd\b|vòng lặp|khép kín|cây quyết định|rẽ nhánh|lưu thông.*(?:hai tầng|2 tầng)|sơ đồ\s+(?:luồng|lưu thông|vòng lặp|swimlane|liên bảng|kiến trúc|mạng lưới|cây)/i.test(
              beatHayForEngine,
            );
          if (forbid2BoxCollapse) {
            asc -= 45;
          } else if (
            chosenFamily === 'dramatic-split-contrast' ||
            /so sánh|đối chiếu|khác biệt|trước.*sau|sai.*đúng|ưu.*nhược|\bvs\b/i.test(beatHayForEngine)
          ) {
            asc += 7.2;
          }
          asc -= usedArch * 9.5;
        } else if (arch === 'journey-timeline') {
          if (
            chosenFamily === 'causal-timeline' ||
            preferredSimEngine === 'EditorialViz.timeline' ||
            /lộ trình|chu kỳ|tiến hóa|dòng thời gian|lịch sử|theo thời gian|giai đoạn|các mốc/i.test(beatHayForEngine)
          ) {
            asc += 6.8;
          }
          asc -= usedArch * 9.5;
        } else if (arch === 'teaching-workbench') {
          if (
            beatHasExplicitCode ||
            isPhysical3dBeat ||
            preferredSimEngine === 'FlowLayout.erdDiagram' ||
            chosenFamily === 'interactive-workbench'
          ) {
            asc += 6.6;
          } else if (isTier1PrecisionEngine) {
            asc += 3.2;
          }
          asc -= usedArch * 9.0;
        }

        // HARD ban on adjacent identical scene archetypes & STRONG ban on A-B-A ping-pong (3-beat non-repeating window)!
        if (arch === prevArch1) asc -= 130;
        if (arch === prevArch2) asc -= 68;
        if (arch === prevArch3 && arch !== 'frameless-canvas') asc -= 12;

        // Reward unused non-frameless archetypes (excluding triptych-story-strip so 3-box strips are NEVER forced just to fill a quota!)
        if (usedArch === 0 && arch !== 'frameless-canvas' && arch !== 'triptych-story-strip') {
          asc += 3.4;
        }

        // Deterministic episode-shifted tie-breaker
        asc += (((i + episodeOrdinal * 2) * 5 + aIdx * 3) % 11) * 0.04;

        if (asc > bestArchScore) {
          bestArchScore = asc;
          chosenArchetype = arch;
        }
      }
    }

    let chosenShell: BeatStageShell;
    if (chosenArchetype === 'frameless-canvas') {
      chosenShell = 'frameless-canvas';
    } else if (chosenArchetype === 'hero-stat-spotlight') {
      chosenShell = 'hero-stat-spotlight';
    } else if (chosenArchetype === 'triptych-story-strip') {
      chosenShell = 'triptych-story-strip';
    } else if (chosenArchetype === 'split-arena-contrast') {
      chosenShell = 'split-contrast-arena';
    } else if (chosenArchetype === 'journey-timeline') {
      chosenShell = 'journey-timeline';
    } else if (chosenArchetype === 'editorial-takeaway') {
      chosenShell = 'editorial-takeaway';
    } else {
      // teaching-workbench: rotate across all 4 workbench orientations without repeating prevShell1 or prevShell2!
      const prevSh1 = i >= 1 ? assignedShells[i - 1] : null;
      const prevSh2 = i >= 2 ? assignedShells[i - 2] : null;
      if (
        (beat.stageShell === 'sim-left-notes-right' ||
          beat.stageShell === 'sim-right-notes-left' ||
          beat.stageShell === 'sim-top-notes-bottom' ||
          beat.stageShell === 'notes-top-sim-bottom') &&
        beat.stageShell !== prevSh1 &&
        beat.stageShell !== prevSh2
      ) {
        chosenShell = beat.stageShell;
      } else {
        let picked: BeatStageShell = WORKBENCH_SHELL_CYCLE[workbenchFlip % WORKBENCH_SHELL_CYCLE.length];
        for (let k = 0; k < WORKBENCH_SHELL_CYCLE.length; k++) {
          const cand = WORKBENCH_SHELL_CYCLE[(workbenchFlip + k) % WORKBENCH_SHELL_CYCLE.length];
          if (cand !== prevSh1 && cand !== prevSh2) {
            picked = cand;
            workbenchFlip = workbenchFlip + k + 1;
            break;
          }
        }
        chosenShell = picked;
      }
    }

    if (beat.visualMode !== 'title-card' && beat.visualMode !== 'image-focus') {
      assignedArchetypes[i] = chosenArchetype;
      archetypeUsageCount.set(chosenArchetype, (archetypeUsageCount.get(chosenArchetype) ?? 0) + 1);
      assignedShells[i] = chosenShell;
      shellUsageCount.set(chosenShell, (shellUsageCount.get(chosenShell) ?? 0) + 1);
    }

    const stagingSpec = VISUAL_STAGINGS[chosenStaging];
    const varietyLines = [
      `ĐẠO DIỄN MÔ PHỎNG & HÌNH ẢNH TOÀN TẬP (BẮT BUỘC ĐA DẠNG MÔ HÌNH — CẤM LẶP SƠ ĐỒ 3 HỘP NHÀM CHÁN):`,
      `- ${familySpec.directiveVi}`,
      `- ${STAGE_SHELL_DIRECTIVES[chosenShell]}`,
      beat.visualConcept
        ? `- KỊCH BẢN CẢNH DIỄN ĐƯỢC ĐẠO DIỄN DUYỆT: ${beat.visualConcept}`
        : '',
      beat.animationAction
        ? `- CHUYỂN ĐỘNG BIẾN ĐỔI TRẠNG THÁI CHỦ ĐẠO (GẮN window.__seek): ${beat.animationAction}`
        : '',
      accentMoodSpec
        ? `- SẮC THÁI NHẤN RIÊNG CỦA CHƯƠNG NÀY (${accentMoodSpec.labelVi}): ${accentMoodSpec.hintVi}`
        : '',
      recentAvoidSignatures.length > 0
        ? `- CÁC CẢNH LIỀN TRƯỚC ĐÃ DÙNG (CẤM VẼ LẶP CÙNG KHUÔN MÔ PHỎNG): ${recentAvoidSignatures.join(' | ')}.`
        : '',
      preferredSimEngine === 'custom-svg-metaphor'
        ? `- CHẾ ĐỘ SÁNG TẠO BIỂU TƯỢNG ĐẶC TRƯNG (\`custom-svg-metaphor\`): Cảnh này gắn với hình tượng trực quan riêng của bài học → BẮT BUỘC TỰ VẼ SÂN KHẤU \`<svg viewBox="0 0 520 340">\` + GSAP 60fps mô phỏng ĐÚNG vật thể/ẩn dụ đó (VD: đồng hồ đếm ngược Pomodoro 25:00 & quả cà chua, tháp Maslow 5 tầng, tảng băng trôi 10/90, bánh đà, chiếc bình sỏi-cát...) chuyển động mượt theo \`window.__seek(p)\` — KHÔNG ép vào sơ đồ hộp hay widget rập khuôn!${recentlyUsedForbidden.length > 0 ? ` (Cấm gọi lặp: ${recentlyUsedForbidden.slice(0, 5).join(', ')}).` : ''}`
        : isTier1PrecisionEngine
          ? `- ĐỘNG CƠ CHUYÊN NGÀNH ĐỘ CHÍNH XÁC CAO (TẦNG 1 — BẮT BUỘC GỌI TRỰC TIẾP): BẮT BUỘC gọi hàm \`${preferredSimEngine}\` theo đúng cú pháp công thức bên dưới để dùng đúng quy ước hình học/ký hiệu của thư viện; vẫn phải đối chiếu công thức, dữ liệu và kết quả với nguồn — KHÔNG tự gõ tay tọa độ xoắn ốc, cạnh khuất 3D hay dây nối mạch bằng SVG thô!${recentlyUsedForbidden.length > 0 ? ` (Các hàm đã dùng ở cảnh trước, cấm gọi lặp: ${recentlyUsedForbidden.slice(0, 6).join(', ')}).` : ''}`
          : recentlyUsedForbidden.length > 0
            ? `- CẤM GỌI LẶP CÁC HÀM MÔ PHỎNG VỪA DÙNG Ở CẢNH GẦN ĐÂY: ${recentlyUsedForbidden.slice(0, 6).join(', ')}${preferredSimEngine ? ` → GỢI Ý MỚI: \`${preferredSimEngine}\`` : ''}.`
            : preferredSimEngine
              ? `- GỢI Ý ĐỘNG CƠ MÔ PHỎNG PHÙ HỢP CHO CẢNH NÀY: \`${preferredSimEngine}\` (hoặc tự vẽ \`<svg viewBox="...">\` + GSAP sáng tạo đúng vật thể đặc trưng của bài học).`
              : '',
      otherBeatUsedCircle
        ? `- CẤM TUYỆT ĐỐI VẼ HÌNH TRÒN LỚN / VÒNG TRÒN ĐỒNG TÂM NỐI NHÁNH (đã xuất hiện ở cảnh khác trong tập này — hãy sáng tạo mô phỏng trực quan hoàn toàn khác!).`
        : '',
      !isPhysical3dBeat
        ? isTier1PrecisionEngine
          ? `- CẤM TUYỆT ĐỐI dùng \`ThreeViz.*\` (trụ cắt cơ khí 3D, động cơ 3D, quỹ đạo 3D) cho cảnh không phải cơ khí 3D này — hãy dùng đúng động cơ chuyên ngành \`${preferredSimEngine}\`!`
          : `- TỰ DO SÁNG TẠO ĐÚNG HÌNH TƯỢNG CỦA BÀI HỌC: Cảnh này KHÔNG phải cơ khí/vật thể 3D → TUYỆT ĐỐI CẤM dùng \`ThreeViz.*\` (trụ cắt 3D, động cơ 3D, quỹ đạo 3D)! Nếu bài học có biểu tượng/vật thể trực quan đặc trưng (VD: đồng hồ đếm ngược Pomodoro 25:00 & quả cà chua, pin năng lượng, lịch trình 4 lượt, nhiệt kế, hội thoại, thẻ ghi nhớ...), bạn hoàn toàn ĐƯỢC TỰ VẼ sân khấu \`<svg viewBox="...">\` + GSAP chuyển động mượt theo \`window.__seek(p)\` đúng hình tượng đó (hoặc dùng gợi ý 2D bên dưới nếu thật sự khớp).`
        : '',
      `- CẤM thói quen đóng mọi slide vào khuôn "1 hộp trắng .h5-sim-pane + 3 dòng bullet .h5-notes-pane" hay vẽ lặp "3 hộp chữ nhật nối mũi tên"! Hãy dựng ĐÚNG kiểu sân khấu \`data-archetype="${chosenArchetype}"\` đã chỉ định ở trên để toàn tập video biến hóa giàu nhịp điệu điện ảnh.`,
    ].filter(Boolean);

    plans.push({
      beatId: beat.id,
      beatIndex: i,
      stagingId: chosenStaging,
      stagingLabelVi: stagingSpec.labelVi,
      stagingDirectiveVi: stagingSpec.directiveVi,
      simulationFamily: chosenFamily,
      simulationFamilyLabelVi: familySpec.labelVi,
      stageShell: chosenShell,
      sceneArchetype: chosenArchetype,
      recommendedTools,
      preferredSimEngine,
      reservedMotionEngine,
      forbiddenSimEngines,
      forbidGiantCircle: otherBeatUsedCircle,
      isPhysical3dBeat,
      accentMoodVi: accentMoodSpec?.labelVi,
      recentAvoidSignatures,
      reservedRescueTemplate: reservedRescue,
      skillPackId: episodeSkillPack?.id,
      sameFamilyFallback: episodeSkillPack
        ? resolveSameFamilyFallback(
            episodeSkillPack,
            beat.visualPlan?.pedagogicalGoal,
            beat.visualPlan?.dataRequirements,
          )
        : null,
      preferredTypedCompiler:
        episodeSkillPack &&
        beat.visualPlan?.lane === 'typed-compiler' &&
        episodeSkillPack.typedCompilers.includes(beat.visualPlan.visualPrimitive.replace(/^dsl:/, ''))
          ? beat.visualPlan.visualPrimitive.replace(/^dsl:/, '')
          : null,
      bannedDslTemplates: Array.from(bannedForThisBeat),
      varietyPromptVi: varietyLines.join('\n'),
    });
  }

  // Learning sequence takes precedence over cosmetic novelty. Compare actual authored
  // geometry from saved scenes and prior client waves, never only their engine labels.
  // Also enforce zero back-to-back LangViz engine repetition AND episode caps across parallel 4-beat waves!
  const assignedLangEngineCounts = new Map<string, number>();
  let prevAssignedLangEngine: string | null = null;
  const assignedDomainWidgetCounts = new Map<string, number>();
  let prevAssignedDomainWidget: string | null = null;
  const DOMAIN_WIDGET_CAPS: Record<string, number> = {
    'SketchViz.drawDimensionLine': 2,
    'AlgoViz.binarySearch': 1,
    'CivilViz.pointLoadBeam': 2,
    'BioMedViz.punnettSquare': 1,
    'PhysicsViz.linearMotion': 1,
    'PhysicsViz.parallelCircuit': 2,
    'FinanceViz.breakEven': 1,
    'MathViz.countingSticks': 2,
    'EditorialViz.timeline': 1,
    'AlgoViz.treeGraph': 2,
    'AlgoViz.packetEncap': 2,
    'SimViz.isoStack': 1,
    'MetaphorViz.balanceScale': 1,
    'MetaphorViz.prismFilter': 1,
    'MetaphorViz.splitArena': 1,
    'MetaphorViz.xrayDiff': 1,
    'EditorialViz.venn': 1,
    'FinanceViz.incoterms': 2,
    'FinanceViz.npvCashflow': 2,
    'FinanceViz.tAccountLedger': 2,
    'FinanceViz.sankey': 1,
    'FinanceViz.supplyDemand': 2,
    'FinanceViz.candlestick': 2,
    'DesignViz.palette603010': 1,
    'DesignViz.wcagContrast': 1,
    'DesignViz.colorWheel': 1,
    'DesignViz.typeGrid': 1,
    'DesignViz.bezierLab': 1,
    'InteriorViz.sectionCut': 1,
    'InteriorViz.lighting3d': 1,
    'InteriorViz.glazingOptics': 1,
    'InteriorViz.materialBoard': 2,
    'InteriorViz.floorPlan': 1,
    'InteriorViz.lotSetback': 1,
    'PhysicsViz.circuit': 2,
    'PhysicsViz.oscilloscope': 2,
    'PhysicsViz.hBridge': 2,
    'PhysicsViz.buckConverter': 2,
    'PhysicsViz.mosfetSwitch': 2,
    'PhysicsViz.opAmp': 2,
    'PhysicsViz.pidStepResponse': 1,
    'PhysicsViz.bodePlot': 1,
    'PhysicsViz.powerGrid': 2,
    'PhysicsViz.beamStress': 1,
    'PhysicsViz.vectorDiagram': 1,
    'CivilViz.rebarSection': 2,
    'CivilViz.roadSection': 2,
    'CivilViz.intersectionSim': 1,
    'CivilViz.hydraulicNet': 2,
    'ProjectViz.cpmGantt': 2,
    'ProjectViz.evmCurve': 2,
    'ProjectViz.boqTable': 2,
    'GeoViz.mount': 2,
    'GeoViz.urbanZoning': 1,
    'HospitalityViz.tourCosting': 2,
    'HospitalityViz.revparKpi': 2,
    'HospitalityViz.tableSetting': 2,
  };
  const episodeIsForeignLang = episodeSkillPack?.id === 'foreign-language' || /tiếng anh|tiếng nhật|tiếng trung|ngoại ngữ|business english|writing basics|sentence writing|commonly confused|capitalization|irregular verbs|subject-verb|[\u3040-\u30ff]/i.test(
    beats.map((b) => `${b.title || ''} ${b.narration || ''}`).join(' ').toLowerCase(),
  );
  for (let i = 0; i < plans.length; i++) {
    const plan = plans[i];
    const purpose = teachingPurpose(beats[i], i, beats.length);
    const sourceIndex = continuitySource(beats, i);
    const source = sourceIndex >= 0 ? beats[sourceIndex] : undefined;
    plan.teachingPurposeVi = purpose;
    const continuityAncestors = continuityGroup(beats,i);
    let ancestor = sourceIndex;
    while (ancestor >= 0) { continuityAncestors.add(beats[ancestor].id); ancestor = continuitySource(beats, ancestor); }
    plan.priorCompositions = [...(opts?.priorCompositions ?? []).map(p=>({...p,otherLesson:true})), ...beats.flatMap((b, j) => {
      if (j === i || j === regenIdx || continuityAncestors.has(b.id)) return [];
      const fingerprint = opts?.renderedCompositions?.[b.id] ?? fingerprintH5Composition(b.h5Html);
      return fingerprint ? [{beatId:b.id,fingerprint}] : [];
    })];
    // A linked step may preserve its equipment and shell. Keep the diagram
    // for comparison of the actual arrangement, independent of those choices.
    plan.priorScenes = [...(opts?.priorScenes ?? []), ...beats.flatMap((b,j)=>
      j!==i && j!==regenIdx && b.h5Html && b.visualMode!=='title-card'
        ? [{beatId:b.id,html:b.h5Html,continuation:continuityAncestors.has(b.id)}] : [])];
    if (source) {
      const previous = plans[sourceIndex];
      const sourceEngines = new Set(extractUsedSimEngines(source.h5Html));
      if (previous.preferredSimEngine) sourceEngines.add(previous.preferredSimEngine);
      plan.continuityFromBeatId = source.id;
      plan.preferredSimEngine = previous.preferredSimEngine;
      plan.simulationFamily = previous.simulationFamily;
      plan.simulationFamilyLabelVi = previous.simulationFamilyLabelVi;
      plan.stageShell = previous.stageShell;
      plan.sceneArchetype = previous.sceneArchetype;
      plan.stagingId = previous.stagingId;
      plan.stagingLabelVi = previous.stagingLabelVi;
      plan.stagingDirectiveVi = previous.stagingDirectiveVi;
      plan.recommendedTools = previous.recommendedTools;
      plan.forbiddenSimEngines = plan.forbiddenSimEngines.filter(e => !sourceEngines.has(e) || (!plan.isPhysical3dBeat && (MECHANICAL_OR_3D_ENGINES as readonly string[]).includes(e)));
      plan.forbidGiantCircle = false;
      plan.reservedRescueTemplate = previous.reservedRescueTemplate;
      plan.bannedDslTemplates = plan.bannedDslTemplates.filter(t => t !== previous.reservedRescueTemplate);
      plan.varietyPromptVi = `TIẾP NỐI CÓ CHỦ ĐÍCH: Cảnh này tiếp tục mô hình của cảnh "${source.title}". Lý do giảng dạy: ${beats[i].visualContinuity!.reason}. Giữ ký hiệu, đơn vị, màu nhóm dữ liệu và bố cục ${plan.stageShell}; làm rõ trạng thái/tham số mới. Được dùng lại ${plan.preferredSimEngine || 'mô hình phù hợp'}; không đổi động cơ chỉ để tránh trùng. Không sao chép lời giảng hoặc bịa số liệu. Các động cơ vẫn cấm: ${plan.forbiddenSimEngines.join(', ')}.`;
    }
    const context = `MỤC ĐÍCH SƯ PHẠM: ${purpose}\nMẠCH BÀI: ${i > 0 ? beats[i-1].title : 'Mở bài'} → ${beats[i].title} → ${i+1 < beats.length ? beats[i+1].title : 'Kết thúc'}. Mỗi cảnh tập trung vào thao tác đang giảng. Khi phân tích lần lượt từng đối tượng, chỉ phóng to đối tượng đó, dành bố cục đối chiếu nhiều đối tượng cho bước so sánh. Chừa làn nhãn ngoài quỹ đạo vật chuyển động. Ở khung dọc, xếp lại theo chiều cao và thu gọn khoảng trống trong viewBox. Chỉ giữ mô hình lặp có lý do sư phạm; không thêm thí nghiệm, công thức hoặc số liệu ngoài nguồn để làm mới hình.\n`;
    const content = `${teachingSceneContent(beats[i])} ${(beats[i].diagramLabels ?? []).join(' ')}`;
    const detected = detectBeatDomainSimCandidates(content, /\d+(?:[.,]\d+)?\s*(?:%|ms|giây|tỷ|triệu|nghìn|km|usd|vnđ|vnd|đồng)/i.test(content));
    // A model preference is a tie-breaker, never proof that a method fits.
    // Do not lose a validated storyboard choice in this second planning pass.
    const allowed = (id:string) => (!episodeSkillPack?.forbiddenEngines.includes(id) &&
      subjectEngineAllowed(id,content,detected));
    const hints = [beats[i].visualPlan?.visualPrimitive,beats[i].engineHint].map(normalizeEngineHint);
    const preferred = hints.find(e=>detected.includes(e) && (!episodeSkillPack || isEngineAllowedInPack(episodeSkillPack,e)));
    // Prefer a method backed by both the subject pack and the actual task.
    // Keep cross-disciplinary tools for e.g. a graph in an economics lesson.
    const ranked = detected.filter(allowed).sort((a,b) => episodeSkillPack
      ? Number(isEngineAllowedInPack(episodeSkillPack,b))-Number(isEngineAllowedInPack(episodeSkillPack,a)) : 0);
    // Use the brief to check assumptions, never to impose a subject on an
    // unrelated opening or recap. Keep explicit code/plot tasks ahead of a demo.
    const models = selectSubjectModels(content, beats[i].sourceExcerpt || opts?.lessonPrompt || '')
      .filter(id=>allowed(id) && (!episodeSkillPack || isEngineAllowedInPack(episodeSkillPack,id)))
      .filter(id=>!source && (i>0 || beats.length===1) && i<Math.max(1,beats.length-1))
      .filter(id=>id!=='MathViz.countingSticks' || !/tia số|đếm thêm|bớt đi|điền số/iu.test(beats[i].title));
    const rawCandidates = [...new Set([...models,...(preferred && allowed(preferred)?[preferred]:[]),...ranked])];
    // Prevent back-to-back identical LangViz engines AND cap each LangViz widget at <= 3 per chapter (even inside parallel 4-beat waves!)
    let candidates = rawCandidates;
    let reusableInstrument: string | undefined;
    const explainGap = /vì sao|tại sao|giải thích|chênh lệch/iu.test(beats[i].title)
      && /chênh lệch|cao hơn|thấp hơn|khác nhau|mẫu số/iu.test(content);
    // A repeated dashboard obscures the reason for a gap. Keep it available
    // when the exercise changes inputs, compares periods or requests controls.
    const reverseCheck = /kiểm (?:tra|chứng) (?:lại|ngược)|đối chiếu lại/iu.test(content)
      && /nhân|×/iu.test(content) && /doanh thu/iu.test(content);
    const replaceDashboard = !source && (explainGap || reverseCheck) &&
      !/thay đổi|điều chỉnh|thử thay|tương tác|kỳ (?:sau|trước)|tháng (?:sau|trước)/iu.test(content) &&
      candidates.includes('HospitalityViz.revparKpi') &&
      (assignedDomainWidgetCounts.get('HospitalityViz.revparKpi') ?? 0)>0;
    if (replaceDashboard) {
      candidates = candidates.filter(id=>id!=='HospitalityViz.revparKpi');
      plan.forbiddenSimEngines.push('HospitalityViz.revparKpi');
    }
    // Cross-lecture cooldown in the TeachingDesign pass too: never force a cliché metaphor
    // (`balanceScale`, `sankey`, `venn`, `splitArena`, `nestedLayers`, `isoStack`) that already
    // appeared in recent lectures — yield to fresh bespoke SVG or a distinct domain chart!
    const CROSS_LECTURE_COOLDOWN_IN_DESIGN = new Set<string>([
      'FinanceViz.sankey',
      'MetaphorViz.balanceScale',
      'MetaphorViz.splitArena',
      'MetaphorViz.prismFilter',
      'MetaphorViz.nestedLayers',
      'MetaphorViz.xrayDiff',
      'EditorialViz.venn',
      'SimViz.isoStack',
    ]);
    if (!source && beats[i].visualMode !== 'title-card' && beats[i].visualMode !== 'image-focus') {
      candidates = candidates.filter((eng) => {
        if (CROSS_LECTURE_COOLDOWN_IN_DESIGN.has(eng) && (priorEngineCounts.get(eng) ?? 0) > 0) {
          if (!plan.forbiddenSimEngines.includes(eng)) plan.forbiddenSimEngines.push(eng);
          if (plan.preferredSimEngine === eng) plan.preferredSimEngine = undefined;
          return false;
        }
        return true;
      });
    }
    if (!source && beats[i].visualMode !== 'title-card' && beats[i].visualMode !== 'image-focus') {
      const isMisconceptionOrClosingTitle = /bẫy hiểu nhầm|hiểu lầm|lầm tưởng|tổng kết|quy tắc chọn|tóm tắt|kết luận/i.test(
        beats[i].title || '',
      );
      for (const [widget, cap] of Object.entries(DOMAIN_WIDGET_CAPS)) {
        if (!candidates.includes(widget)) continue;
        // A title rarely carries all the data needed by a specialist instrument.
        // Reserve it for the actual task, not an incidental mention in the intro.
        const used = assignedDomainWidgetCounts.get(widget) ?? 0;
        const backToBack = widget !== 'PhysicsViz.circuit' && prevAssignedDomainWidget === widget;
        const skipRepeatOnClosingOrMyth =
          widget === 'FinanceViz.incoterms' && used >= 1 && isMisconceptionOrClosingTitle;
        const reservedForDedicatedLaterBeat =
          i === 0 &&
          beats.length >= 4 &&
          cap === 1 &&
          beats.slice(1).some((later) => {
            if (detectBeatDomainSimCandidates(later.title || '', true).includes(widget)) return true;
            if (normalizeEngineHint(later.visualPlan?.visualPrimitive) !== widget ||
                later.visualMode === 'title-card' || later.visualMode === 'image-focus') return false;
            const detail = teachingSceneContent(later) + ' ' + (later.diagramLabels ?? []).join(' ');
            return detectBeatDomainSimCandidates(detail, true).includes(widget) &&
              isPrecisionSubjectEngine(widget, detail);
          });
        if (used >= cap || backToBack || skipRepeatOnClosingOrMyth || reservedForDedicatedLaterBeat) {
          // A cooldown must not make an accurate diagram illegal, or make a
          // previously optional widget a new export requirement on an old scene.
          if (!reservedForDedicatedLaterBeat && !skipRepeatOnClosingOrMyth &&
              normalizeEngineHint(beats[i].visualPlan?.visualPrimitive) === widget &&
              !CROSS_LECTURE_COOLDOWN_IN_DESIGN.has(widget) &&
              isPrecisionSubjectEngine(widget, content)) reusableInstrument = widget;
          candidates = candidates.filter((e) => e !== widget);
          if (!plan.forbiddenSimEngines.includes(widget)) {
            plan.forbiddenSimEngines.push(widget);
          }
          if (plan.preferredSimEngine === widget) {
            plan.preferredSimEngine = undefined;
          }
        }
      }
    }
    if (!source && episodeIsForeignLang && beats[i].visualMode !== 'title-card' && beats[i].visualMode !== 'image-focus') {
      const langCap = (eng: string) => (eng === 'LangViz.tenseTimeline' ? 2 : 3);
      const freshCandidates = candidates.filter((eng) => {
        if (!eng.startsWith('LangViz.')) return true;
        if (eng === prevAssignedLangEngine) return false;
        if ((assignedLangEngineCounts.get(eng) ?? 0) >= langCap(eng)) return false;
        return true;
      });
      // An adjacent grammar exercise must not become a dialogue/intonation
      // widget merely because it is unused. Keep only applicable alternatives.
      for(const id of candidates){
        if(freshCandidates.includes(id)) continue;
        if(!plan.forbiddenSimEngines.includes(id)) plan.forbiddenSimEngines.push(id);
        if(plan.preferredSimEngine===id || plan.reservedMotionEngine===id){
          plan.preferredSimEngine='custom-svg-metaphor';
          plan.reservedMotionEngine=undefined;
        }
      }
      candidates=freshCandidates;
    }
    const design = planTeachingDesign(beats[i], i, beats.length, candidates, episodeOrdinal, opts?.priorTeachingOperations);
    if(opts?.disableInteractiveControls && design.interaction!=='none'){
      design.interaction='none';
      design.directiveVi=design.directiveVi.replace(/TƯƠNG TÁC THẬT \([^)]*\):[^\n]*/g,'Trình diễn theo lời giảng, không yêu cầu thao tác.');
    }
    const shot=program?.shots[i];
    if(program&&!shot)design.directiveVi+=' '+program.directions[i].actions.map(a=>a.instruction).join(' ');
    if(shot && !source && !beats[i].sourceExcerpt && design.interaction==='none' &&
       beats[i].visualMode!=='image-focus' && beats[i].visualMode!=='title-card' &&
       (shot.engine==='custom-svg-metaphor'||allowed(shot.engine))){
      design.engine=shot.engine;
      if(shot.sequence && shot.engine==='custom-svg-metaphor'){
        // A solved sequence supersedes keyword guesses, e.g. “đơn luồng”
        // in a FIFO safety check does not describe a network transfer.
        design.model={
          operation:'execute-sequence',representation:shot.view,motion:'reveal-in-order',
          roles:shot.sequence.actions.map((_,i)=>'action-'+(i+1)),
          instruction:'Hiện đúng thứ tự thao tác, giữ nhãn và kết quả trong cùng một lớp.',
        };
      }
      design.preserveModel=true;
      design.directiveVi='Dựng đúng quan hệ từ dữ kiện đã xác minh. Dạng hình '+shot.view+'. Không đổi mô hình để chạy theo số lượng thư viện.';
    }
    if(!source && episodeIsForeignLang && !design.engine && rawCandidates.some(c=>c.startsWith('LangViz.')) && !candidates.some(c=>c.startsWith('LangViz.'))){
      design.engine='custom-svg-metaphor';
      design.preserveModel=true;
      design.directiveVi+=' Biểu diễn ngay trên câu gốc bằng SVG, làm rõ vị trí từ thay đổi. Không thêm hội thoại hoặc bảng chia ngoài đề.';
    }
    if (replaceDashboard && design.interaction==='none' && !design.engine?.startsWith('MathViz.')) {
      design.engine='custom-svg-metaphor';
      design.preserveModel=true;
      design.directiveVi+=reverseCheck
        ? ' Kiểm tra ngược bằng phép nhân trên đúng số phòng. Không lặp bảng KPI hay đồng hồ.'
        : ' Dùng hình vẽ thể hiện mẫu số nào thay đổi và phần chênh lệch, giữ đúng đơn vị. Không lặp bảng KPI hay đồng hồ.';
    }
    if(design.engine && models.includes(design.engine)){
      design.directiveVi += '\n'+subjectModels[design.engine as keyof typeof subjectModels].recipe;
    }
    if (design.engine==='CivilViz.pointLoadBeam' && asksForFreeBody(content)) {
      design.directiveVi+=' Giải phóng liên kết bằng view:"freeBody" trong đối tượng tham số trực tiếp. Chưa công bố các đáp số chưa tính.';
    }
    if (design.engine && design.engine!=='custom-svg-metaphor' &&
        plans.slice(0,i).some(prev=>prev.teachingDesign?.engine===design.engine)) {
      design.directiveVi+=' Mô hình đã dùng trong bài. Giữ quy ước và số liệu, chuyển góc quan sát sang đại lượng đang thay đổi hoặc bộ phận đang xét. Không lặp nguyên bảng và vị trí ghi chú ở cả hai tỷ lệ.';
    }
    const nextTask = beats[i + 1] && visualRequirement(beats[i + 1]);
    if (nextTask && !visualRequirement(beats[i])) {
      design.directiveVi += '\nCảnh sau sẽ giải thích ' + beats[i+1].title + '.' +
        ' Cảnh hiện tại chỉ giới thiệu cơ chế bằng mô hình đối tượng và chuyển động, không vẽ trước đồ thị của cảnh sau.';
    }
    const viewHistory=plans.slice(0,i).map((p,j)=>extractStageShellFromHtml(beats[j].h5Html) ?? p.stageShell);
    if (!source && design.engine==='custom-svg-metaphor') {
      design.shell=chooseModelShell(plan,design,content,viewHistory);
    }
    plan.teachingDesign = design;
    if (!source && beats[i].visualMode !== 'image-focus' && beats[i].visualMode !== 'title-card') {
      // Subject correctness outranks the earlier cosmetic engine/shell quotas.
      plan.recommendedTools = [...new Set([...candidates, ...plan.recommendedTools])].filter(e => subjectEngineAllowed(e, content, candidates) && (!plan.forbiddenSimEngines.includes(e) || e===design.engine));
      if (design.engine) {
        plan.preferredSimEngine = design.engine;
        plan.reservedMotionEngine = design.engine === 'custom-svg-metaphor' ? undefined : design.engine;
        const assignedEngine = design.engine;
        plan.forbiddenSimEngines = plan.forbiddenSimEngines.filter(
          (e) => e !== assignedEngine && !(assignedEngine.startsWith('EChartsViz.') && e === 'EChartsViz'),
        );
        if (prevAssignedLangEngine && prevAssignedLangEngine !== design.engine && prevAssignedLangEngine.startsWith('LangViz.')) {
          if (!plan.forbiddenSimEngines.includes(prevAssignedLangEngine)) {
            plan.forbiddenSimEngines.push(prevAssignedLangEngine);
          }
        }
        plan.recommendedTools = design.engine === 'custom-svg-metaphor' ? [] : [design.engine, ...plan.recommendedTools.filter(e=>e!==design.engine)];
      } else if (prevAssignedLangEngine && prevAssignedLangEngine.startsWith('LangViz.') && !plan.forbiddenSimEngines.includes(prevAssignedLangEngine)) {
        plan.forbiddenSimEngines.push(prevAssignedLangEngine);
      }
      const chosenForWave: string | null = design.engine || plan.preferredSimEngine || null;
      if (chosenForWave && chosenForWave in DOMAIN_WIDGET_CAPS) {
        assignedDomainWidgetCounts.set(chosenForWave, (assignedDomainWidgetCounts.get(chosenForWave) ?? 0) + 1);
        prevAssignedDomainWidget = chosenForWave;
      } else {
        prevAssignedDomainWidget = null;
      }
      if (chosenForWave && (chosenForWave.startsWith('LangViz.') || chosenForWave.startsWith('EditorialViz.'))) {
        assignedLangEngineCounts.set(chosenForWave, (assignedLangEngineCounts.get(chosenForWave) ?? 0) + 1);
        prevAssignedLangEngine = chosenForWave;
      } else {
        prevAssignedLangEngine = null;
      }
      if (design.engine === 'custom-svg-metaphor' || design.operation.startsWith('relational-')) {
        plan.stageShell = design.shell;
        plan.sceneArchetype = shellArchetype(design.shell);
        plan.simulationFamily = design.family;
        plan.simulationFamilyLabelVi = SIMULATION_FAMILIES[design.family].labelVi;
        plan.forbidGiantCircle = false;
        plan.varietyPromptVi = `${modelShellDirective(design.shell)}\n${design.directiveVi}`;
      } else if (design.engine) {
        if(plan.stageShell==='editorial-takeaway'){
          plan.stageShell=design.shell;
          plan.sceneArchetype=design.shell as CinematicSceneArchetype;
        }
        plan.varietyPromptVi = `${STAGE_SHELL_DIRECTIVES[plan.stageShell]}\n${design.directiveVi}\nBẮT BUỘC gọi hàm \`${design.engine}\` theo hợp đồng dữ liệu chuyên ngành. Được dùng lại cùng thư viện cho cùng mô hình chuyên ngành; đa dạng ở cách quan sát, tham số hoặc thao tác học. Không tự thay thư viện khác ngành.`;
      } else {
        plan.varietyPromptVi = design.directiveVi + '\n' + plan.varietyPromptVi;
      }
    } else {
      plan.varietyPromptVi = design.directiveVi + '\n' + plan.varietyPromptVi;
    }
    // Once a comparison has used free-form SVG, keep subsequent concrete
    // comparisons on their assigned widget instead of falling back to that layout.
    if (beats[i].simulationFamily === 'dramatic-split-contrast' && plan.preferredSimEngine &&
        plans.slice(0,i).some((prev,j) => beats[j].simulationFamily === beats[i].simulationFamily &&
          prev.preferredSimEngine === 'custom-svg-metaphor') &&
        !plan.forbiddenSimEngines.includes('custom-svg-metaphor')) {
      plan.forbiddenSimEngines.push('custom-svg-metaphor');
    }
    if (plan.preferredSimEngine) {
      plan.forbiddenSimEngines = plan.forbiddenSimEngines.filter((e) => e !== plan.preferredSimEngine);
    }
    const policy = lessonToolPolicy(opts?.lessonPrompt || '', (opts?.projectTitle || '') + ' ' + content);
    if (policy) {
      plan.recommendedTools = plan.recommendedTools.filter(tool => !policy.excludes(tool));
      if ([design.engine, plan.preferredSimEngine, plan.reservedMotionEngine].some(policy.excludes)) {
        design.engine = plan.preferredSimEngine = 'custom-svg-metaphor';
        design.preserveModel = true;
        design.shell = plan.stageShell = source ? plan.stageShell : chooseModelShell(plan,design,content,viewHistory);
        plan.sceneArchetype=shellArchetype(design.shell);
        plan.reservedMotionEngine = undefined;
        plan.forbiddenSimEngines = plan.forbiddenSimEngines.filter(e => e !== design.engine);
        design.directiveVi = policy.direction;
        plan.varietyPromptVi = modelShellDirective(plan.stageShell)+'\n'+policy.direction;
      } else {
        plan.varietyPromptVi += '\n' + policy.direction;
      }
    }
    // A decorative first-pass suggestion must not survive the second pass
    // when the scene has no evidence for that specialist or it is on cooldown.
    if (reusableInstrument && !design.engine && !policy?.excludes(reusableInstrument)) {
      plan.forbiddenSimEngines = plan.forbiddenSimEngines.filter(e=>e!==reusableInstrument);
      plan.preferredSimEngine = reusableInstrument;
      plan.reservedMotionEngine = undefined;
      plan.recommendedTools = [reusableInstrument];
      plan.varietyPromptVi = modelShellDirective(plan.stageShell)+'\n'+design.directiveVi+
        '\nCó thể dùng lại '+reusableInstrument+' hoặc vẽ SVG đúng mô hình, đơn vị và tỷ lệ. Đổi góc nhìn và bố cục, không thay mô hình bằng sơ đồ trang trí.\n'+(policy?.direction??'');
    }
    const suggested=plan.preferredSimEngine;
    if (!source && !design.engine && suggested && /^(?:Algo|BioMed|Chem|Civil|Design|Finance|Hanzi|Hospitality|Interior|Lang|Math|Physics|Project|Sketch|Wave|Editorial)Viz\./.test(suggested)
        && suggested!==reusableInstrument && !candidates.includes(suggested)) {
      plan.recommendedTools=plan.recommendedTools.filter(e=>e!==suggested);
      plan.preferredSimEngine='custom-svg-metaphor';
      plan.reservedMotionEngine=undefined;
      plan.forbiddenSimEngines=plan.forbiddenSimEngines.filter(e=>e!=='custom-svg-metaphor');
      plan.varietyPromptVi=modelShellDirective(plan.stageShell)+'\n'+design.directiveVi+'\n'+(policy?.direction??'');
    }
    // A late tool-policy switch must keep the learning contract that the
    // verifier enforces, even when the original widget supplied it implicitly.
    if (design.engine==='custom-svg-metaphor' && design.model &&
        !plan.varietyPromptVi.includes('data-learning-model="'+design.model.representation+'"')) {
      const requirement=representationDirective(design.model);
      design.directiveVi+='\n'+requirement;
      plan.varietyPromptVi+='\n'+requirement;
    }
    // Model fidelity wins over engine cooldown. Layout and geometry checks
    // still run for repeated use of the same specialist instrument.
    if (design.engine && design.engine.includes('.') && !policy?.excludes(design.engine)) {
      plan.forbiddenSimEngines = plan.forbiddenSimEngines.filter(e=>e!==design.engine);
    }
    plan.varietyPromptVi = context + plan.varietyPromptVi;
    if (!source && beats[i].visualMode !== 'title-card' && beats[i].visualMode !== 'image-focus') {
      plan.varietyPromptVi += '\n'+compositionBrief(plan.stageShell);
    }
  }
  return plans;
}

// Move an existing caption beside an empty mount point before browser
// verification. Keep all content, timing, IDs and the actual plugin invocation.
// Only match the two-child StageKit shape, never edit a script or complex body.
export function reflowRepeatedWidget(html:string,plan:BeatVarietyPlan):string {
  if(!plan.priorCompositions?.length || plan.continuityFromBeatId || plan.teachingDesign?.interaction!=='none')return html;
  const fp=fingerprintH5Composition(html);
  if(fp?.kind!=='html-structure' || !plan.priorCompositions.some(p=>!p.otherLesson && compositionSimilarity(fp,p.fingerprint)>=.92))return html;
  const body=html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  if(!body || body.index===undefined)return html;
  const markup=body[1].split(/<script\b/i,1)[0];
  const pair=/(<div\b[^>]*class=["']h5-body["'][^>]*>\s*)(<div\b[^>]*\bid=["'][^"']+["'][^>]*>\s*<\/div>)\s*(<div\b[^>]*class=["']st-caption["'][^>]*>(?:(?!<\/?div\b)[\s\S])+?<\/div>)(?=\s*<\/div>)/i;
  const match=markup.match(pair);
  if(!match || !match[3].replace(/<[^>]+>/g,'').trim() || !/data-shell=["'][\w-]+["']/.test(markup))return html;
  const laidOut=markup.replace(pair,(_,start,widget,caption)=>
    start+'<section class="h5-sim-pane" aria-label="Minh họa">'+widget+'</section>'+
      '<section class="h5-notes-pane" aria-label="Giải thích"><div class="st-note">'+caption+'</div></section>')
    .replace(/data-shell=["'][\w-]+["']/,'data-shell="sim-left-notes-right"')
    .replace(/data-archetype=["'][\w-]+["']/,'data-archetype="teaching-workbench"');
  const start=body.index+body[0].indexOf('>')+1;
  const candidate=html.slice(0,start)+laidOut+html.slice(start+markup.length);
  const next=fingerprintH5Composition(candidate);
  return next && !plan.priorCompositions.some(p=>compositionSimilarity(next,p.fingerprint)>=.92)?candidate:html;
}

/**
 * Zero-token deterministic post-generation layout enforcer (< 1ms):
 * If the LLM emitted `.h5-stage` with `.h5-sim-pane` + `.h5-notes-pane` but ignored the assigned `data-shell`
 * (causing repeated 2-column splits back-to-back), rewrites `data-shell="..."` cleanly to match `plan.stageShell`!
 */
export function enforceStageShellInHtml(html: string, plan?: BeatVarietyPlan): string {
  if (!html || !plan?.stageShell) return html;
  const reflowed=reflowRepeatedWidget(html,plan);
  if(reflowed!==html)return reflowed;
  const targetShell = plan.stageShell;
  const targetArch = plan.sceneArchetype;
  const hasStageKitDom =
    /class=["'][^"']*\b(?:st-canvas|st-hero-grid|st-triptych|st-arena|st-timeline|st-takeaway|st-workbench)\b[^"']*["']/.test(
      html,
    );
  const hasBothPanes =
    /class=["'][^"']*\bh5-sim-pane\b[^"']*["']/.test(html) &&
    /class=["'][^"']*\bh5-notes-pane\b[^"']*["']/.test(html);

  // If the scene uses open StageKit DOM (e.g. frameless-canvas .st-canvas, .st-hero-grid, .st-triptych),
  // NEVER force a legacy 2-pane data-shell onto it — just ensure data-archetype & data-shell match cleanly!
  if (hasStageKitDom) {
    let out = html;
    if (targetArch && !/\bdata-archetype=["']/i.test(out)) {
      out = out.replace(
        /(<div[^>]*class=["'][^"']*\bh5-stage\b[^"']*["'])/i,
        `$1 data-archetype="${targetArch}"`,
      );
    }
    if (!/\bdata-shell=["']/i.test(out)) {
      out = out.replace(
        /(<div[^>]*class=["'][^"']*\bh5-stage\b[^"']*["'])/i,
        `$1 data-shell="${targetShell}"`,
      );
    }
    return out;
  }

  // Legacy 2-pane `.h5-sim-pane + .h5-notes-pane` scene: only enforce 2-pane workbench shells
  if (!hasBothPanes) return html;
  const isTwoPaneWorkbenchShell =
    targetShell === 'sim-left-notes-right' ||
    targetShell === 'sim-right-notes-left' ||
    targetShell === 'sim-top-notes-bottom' ||
    targetShell === 'notes-top-sim-bottom';
  if (!isTwoPaneWorkbenchShell) return html;

  const existingShell = extractStageShellFromHtml(html);
  if (existingShell === targetShell) return html;
  if (existingShell === 'split-contrast-arena') return html;

  if (existingShell && /\bdata-shell=["']/i.test(html)) {
    return html.replace(
      /(<div[^>]*class=["'][^"']*\bh5-stage\b[^"']*["'][^>]*\bdata-shell=["'])([^"']+)(["'])/i,
      `$1${targetShell}$3`,
    );
  }
  return html.replace(
    /(<div[^>]*class=["'][^"']*\bh5-stage\b[^"']*["'])/i,
    `$1 data-shell="${targetShell}"`,
  );
}

export interface H5VarietyComplianceResult {
  ok: boolean;
  violations: string[];
  usedEngines: string[];
  detectedShell: BeatStageShell | null;
}

/**
 * Zero-token post-generation Anti-Repetition Auditor (< 1ms):
 * Catches when the LLM disobeyed the Episode Director by reusing an exact simulation engine from
 * `plan.forbiddenSimEngines` or repeating a giant circle diagram already used elsewhere in the episode.
 */
export function auditH5VarietyCompliance(
  html: string,
  plan?: BeatVarietyPlan,
): H5VarietyComplianceResult {
  const usedEngines = extractUsedSimEngines(html);
  const detectedShell = extractStageShellFromHtml(html);
  if (!plan) return { ok: true, violations: [], usedEngines, detectedShell };

  const violations: string[] = [];
  const currentComposition = fingerprintH5Composition(html);
  if (currentComposition && currentComposition.kind !== 'html-structure') {
    const duplicate = plan.priorCompositions?.find(p => compositionSimilarity(currentComposition, p.fingerprint) >= 0.92);
    if (duplicate) violations.push(`${currentComposition.kind === 'fixed-renderer' ? 'LỖI LẶP MẪU DỰNG SẴN' : 'LỖI LẶP CẤU TRÚC SVG'}: hình học gần trùng cảnh ${duplicate.beatId}; đổi chữ/màu/tên mẫu không tạo bố cục mới. Hãy biểu diễn cùng nội dung nguồn bằng quan hệ hình học phù hợp khác; nếu cần tiếp tục cùng mô hình, khai báo tiếp nối có chủ đích trong Studio.`);
  }
  const forbidden = new Set(plan.forbiddenSimEngines || []);
  const mechSet = new Set<string>(MECHANICAL_OR_3D_ENGINES);
  const repeatedEngines = usedEngines.filter(
    (e) => forbidden.has(e) && (e !== plan.preferredSimEngine || (!plan.isPhysical3dBeat && mechSet.has(e))),
  );
  if (repeatedEngines.length > 0) {
    const offTopic3d = !plan.isPhysical3dBeat && repeatedEngines.some((e) => mechSet.has(e));
    if (offTopic3d) {
      violations.push(
        `LỖI SAI BẢN CHẤT CHỦ ĐỀ: Cảnh này KHÔNG phải cơ khí/vật thể không gian 3D — CẤM gọi \`${repeatedEngines.join(', ')}\` (vẽ trụ cắt/động cơ 3D lệch chủ đề)! Hãy tự vẽ sân khấu \`<svg viewBox="0 0 520 340">\` + GSAP đúng hình tượng đặc trưng của bài học (VD: đồng hồ đếm ngược, chu kỳ, pin năng lượng, hội thoại...) hoặc dùng động cơ 2D ${plan.preferredSimEngine ? `\`${plan.preferredSimEngine}\`` : 'phù hợp'}!`,
      );
    } else {
      const swapHint = plan.preferredSimEngine
        ? `Hãy ĐỔI SANG động cơ mới \`${plan.preferredSimEngine}\``
        : `Hãy ĐỔI SANG một động cơ khác thuộc họ "${plan.simulationFamilyLabelVi}"`;
      violations.push(
        `LỖI LẶP MÔ PHỎNG: Bạn vừa gọi trùng đúng động cơ \`${repeatedEngines.join(', ')}\` đã xuất hiện ở cảnh liền trước. ${swapHint} và giữ bố cục \`data-shell="${plan.stageShell}"\`!`,
      );
    }
  }

  if (plan.forbidGiantCircle && /<circle[^>]*\br=["'](?:[7-9]\d|[1-9]\d{2})/i.test(html)) {
    violations.push(
      `LỖI LẶP HÌNH TRÒN: Tập bài giảng này ĐÃ có cảnh dùng hình tròn lớn — cấm vẽ tiếp vòng tròn trung tâm! Hãy đổi sang ${plan.preferredSimEngine ? `\`${plan.preferredSimEngine}\`` : 'mô phỏng không dùng hình tròn'}.`,
    );
  }

  return {
    ok: violations.length === 0,
    violations,
    usedEngines,
    detectedShell,
  };
}

/** Store only classifications supported by the generated document, including rescue output. */
export function renderedTeachingMetadata(html:string, template?:string):{simulationFamily?:BeatSimulationFamily;stageShell?:BeatStageShell}{
  const observed=observeTeachingOutput(html),shell=extractStageShellFromHtml(html)??undefined;
  let family:BeatSimulationFamily|undefined;
  if(observed.controls>0)family='interactive-workbench';
  else if(observed.representation==='chart')family='metric-chart-gauge';
  else if(observed.representation==='code-window')family='interactive-workbench';
  else if(observed.representation==='summary-cards')family='editorial-hero-poster';
  else if(/comparison-vs|matrix-2x2/.test(template??'')||shell==='split-contrast-arena')family='dramatic-split-contrast';
  else if(template==='dsl:elk-diagram')family='live-flow-sankey';
  return {simulationFamily:family,stageShell:shell};
}
