/**
 * Single-Stage Deep Simulation Generator ("Mô phỏng Động" — 1 Sân khấu duy nhất có chú thích & giọng nói)
 *
 * Inspired by Aaryan1524/Visualize's single-stage spatial continuity:
 * Generates 1 continuous HTML5/WebGL/SVG simulation stage + 4–5 synchronized narrated chapters
 * (camera glides, Dim & Illuminate focus, callouts, telemetry, voiceover + subtitles) using ~70% fewer tokens
 * than multi-scene lectures.
 */

import {
  computeSimulationPhaseStarts,
  estimateVietnameseDurationMs,
  sanitizeH5Html,
  type AspectRatio,
  type IngestedAsset,
  type TokenUsageRecord,
  type VideoBeat,
  type VideoThemeId,
} from '@/core/video-dsl';
import { classifyPhysicalVsConceptualTopic } from '@/core/physical-topic-router';
import { detectBeatDomainSimCandidates } from '@/core/episode-visual-variety';
import {
  generateH5SceneWithSettings,
  SPECIALIZED_DOMAIN_RECIPE_CATALOG,
} from '@/server/h5-generator';
import {
  buildTokenUsageRecord,
  callGeminiOptimized,
} from '@/server/gemini-optimizer';
import { callAgyCli, resolveFastAgyModel } from '@/server/agy-cli-bridge';
import { hasConfiguredLiveAiProvider, type StudioProviderSettings } from '@/server/studio-settings';

export interface SimulationChapterPlan {
  id: string;
  title: string;
  narration: string;
  focusConcept: string;
  calloutLabel: string;
  telemetry?: string;
  cameraHint?: string;
}

export interface SimulationPlanResult {
  title: string;
  subtitle: string;
  recommendedEngine: string;
  chapters: SimulationChapterPlan[];
  beats: VideoBeat[];
  usage?: TokenUsageRecord;
}

export interface SingleStageSimulationOutput {
  title: string;
  subtitle: string;
  recommendedEngine: string;
  beats: VideoBeat[];
  sharedStageHtml: string;
  usages: TokenUsageRecord[];
  usedCuratedShowcase?: boolean;
}

export type SimulationDimensionMode = 'auto' | '2d' | '3d';

/**
 * Picks the strongest single offline engine across ALL 24 vendor libraries (106 verified engines)
 * covering every academic & professional discipline (0 tokens).
 *
 * Cognitive Fit Principle for IT/CS ("Động để Hiểu"):
 * - Sequential / pointer / code / protocol / concurrency topics default to crisp 2D motion (`TactileViz` / `AlgoViz` / `WaveViz`)
 *   unless the user explicitly picks `dimensionMode = '3d'` or writes "3D".
 * - Spatial / tensor / multi-layer / distributed-cluster topics (Self-Attention, Multi-Agent, OSI 7 layers, Microservices/K8s)
 *   default to lightweight holographic glass 3D (`Cyber3DViz.assemble`) unless the user picks `dimensionMode = '2d'`.
 * - Architectural `ThreeViz.explodedArch` is strictly reserved for real architecture/buildings — NEVER for IT/OSI stacks!
 */
export function resolveSingleStageEngine(
  prompt: string,
  dimensionMode: SimulationDimensionMode = 'auto',
): string {
  const text = (prompt || '').trim();
  const t = text.toLowerCase();
  const hasRealNumbers =
    /\d+(?:[.,]\d+)?\s*(?:%|v|a|hz|khz|mhz|ms|s|m\/s|mm|cm|m|km|kpa|bar|°c|w|kw|kn|n|tỷ|triệu|nghìn|đồng|usd|\$|năm|ngày|tuần|tháng|phút|giờ|Ω|ohm)/i.test(
      text,
    );
  const phys = classifyPhysicalVsConceptualTopic(text);
  const domainCands = detectBeatDomainSimCandidates(text, hasRealNumbers);

  const explicit2dInPrompt = /\b2d\b|sơ đồ\s*2d|phẳng\s*2d|TactileViz/i.test(t);
  const explicit3dInPrompt = /\b3d\b|ba chiều|Cyber3DViz/i.test(t);
  const prefer2d = dimensionMode === '2d' || (dimensionMode === 'auto' && explicit2dInPrompt);
  const prefer3d = dimensionMode === '3d' || (dimensionMode === 'auto' && explicit3dInPrompt);

  // 1b. Astronomy / Solar System / Planetary Orbits -> ThreeViz.orbitalSystem (3D interactive Kepler system)
  if (/hệ\s*mặt\s*trời|thái\s*dương\s*hệ|solar\s*system|8\s*hành\s*tinh|quỹ\s*đạo.*hành\s*tinh|định\s*luật\s*kepler/i.test(t)) {
    return 'ThreeViz.orbitalSystem';
  }

  // 1. Real physical machines, fluid/thermal cutaways, bridges & CAD hardware -> Cad3DViz
  if (phys.route === 'cad-3d-physical' && dimensionMode !== '2d') return 'Cad3DViz.assemble';

  // 2. Specialized CS/Math engines with dedicated mathematical/algorithmic visualizers
  if (/hàm mất mát|loss\s*landscape|gradient\s*descent|tối ưu.*(?:bề mặt|3d)|mặt yên ngựa/i.test(t)) {
    return prefer2d ? 'MathViz.plotTangent' : 'ThreeViz.surfacePlot3D';
  }
  if (/giản đồ.*(?:xung|thời gian|timing)|xung\s*nhịp.*(?:clock|cpu|pipeline|bus|spi|i2c|uart)|wavedrom/i.test(t)) {
    return 'WaveViz.timing';
  }
  if (/\b(?:quicksort|mergesort|bubblesort|insertionsort|selectionsort)\b|sắp xếp\s*(?:mảng|nhanh|trộn|nổi bọt|chèn|chọn)/i.test(t)) {
    return 'AlgoViz.arraySort';
  }
  // Architectural building cutaway ONLY (never OSI/Docker/K8s IT stacks!)
  if (
    /bóc tách.*(?:kiến trúc|tòa nhà|công trình|nhà\s*cao\s*tầng|kết cấu\s*nhà|mái.*sàn.*móng)/i.test(t) &&
    !/\bosi\b|tầng\s*mạng|docker|kubernetes|\bk8s\b/i.test(t)
  ) {
    return 'ThreeViz.explodedArch';
  }

  // 2b. Layered Software / Network Protocol / Encapsulation Stacks (OSI 7 Layers, TCP/IP 4 Layers, Docker/OS Stack, Memory Hierarchy)
  //     Default to crystal-clear 2D Animated LayerFlow (`TactileViz.layerFlow` — all 7 layers 100% legible, live packet flowing layer-by-layer,
  //     real-time header wrapping & scrolling 0/1 bitstream!); switch to 3D `Cyber3DViz` ONLY when user explicitly picks `dimensionMode === '3d'`!
  const isItLayeredFlow =
    /mô hình\s*(?:mạng\s*)?osi|osi\s*7\s*tầng|7\s*tầng\s*mạng|mô hình\s*tcp\/ip|tcp\/ip\s*4\s*tầng|đóng\s*gói\s*dữ\s*liệu|encapsulation|decapsulation|docker.*(?:layer|tầng)|phân\s*cấp\s*bộ\s*nhớ|cache\s*l1.*l2/i.test(
      t,
    );
  if (isItLayeredFlow) {
    return dimensionMode === '3d' ? 'Cyber3DViz.assemble' : 'TactileViz.layerFlow';
  }

  // 3. IT Spatial / Tensor / Distributed Cluster Architectures
  //    Default to lightweight Holographic Glass 3D (`Cyber3DViz.assemble`); switch cleanly to 2D (`TactileViz.assemble`) if user picks 2D!
  const isItSpatialOrTensor =
    /self[\s-]*attention|transformer.*attention|chú ý.*transformer|multi[\s-]*agent|đa\s*tác\s*tử|điều\s*phối.*(?:agent|tác\s*tử)|load\s*balancer|cân bằng tải|microservice|api\s*gateway|kubernetes|\bk8s\b|\b(?:raft|paxos)\b.*(?:consensus|đồng thuận)|cdn\s*edge|rag\s*pipeline|vector\s*db/i.test(
      t,
    );
  if (isItSpatialOrTensor) {
    return prefer2d ? 'TactileViz.assemble' : 'Cyber3DViz.assemble';
  }

  // 4. IT Sequential / Pointer / Memory / Protocol / Auth / Concurrency Topics
  //    Default to crisp 2D Tactile Motion (`TactileViz.assemble` v1.1 + Code-Sync + Labeled Packet Pipes) — switch to 3D `Cyber3DViz` when user chooses 3D!
  const isItSequentialOrProtocol =
    phys.route === 'tactile-2d-conceptual' ||
    /\b(?:tcp|tls|ssl)\b.*(?:handshake|bắt tay|3 bước|ba bước|gói tin|kết nối|retransmit|truyền lại)|bắt tay\s*(?:3|ba)\s*bước|\boauth\s*2?\.?0?\b|\bjwt\b.*(?:xác thực|luồng|token)|\b(?:http\/?[23]?|grpc|webhook|dns)\b.*(?:request|response|luồng|gói tin|phân giải)|exponential\s*backoff|retry.*backoff|\b(?:lru|lfu|fifo)\b.*cache|bộ nhớ đệm|hash\s*map|bảng băm|ring\s*buffer|bloom\s*filter|memory\s*allocat|mutex|deadlock|semaphore|producer[\s-]*consumer/i.test(
      t,
    );
  if (isItSequentialOrProtocol) {
    return prefer3d && !prefer2d ? 'Cyber3DViz.assemble' : 'TactileViz.assemble';
  }
  if (prefer2d && /mạng|thuật toán|hệ thống|giao thức|cơ chế/i.test(t)) {
    return 'TactileViz.assemble';
  }

  // 2. Explicit high-precision cross-discipline disambiguators that need precedence
  if (/chuẩn độ|axit[\s-]*bazơ|acid[\s-]*base|điểm tương đương.*ph|phản ứng hóa học|phương trình hóa học/i.test(t)) {
    return 'ChemViz.reaction';
  }
  if (
    /(?:đường\s*)?cung\s*[-–và]*\s*cầu|giá trần|giá sàn|điểm cân bằng thị trường|thặng dư tiêu dùng|thiếu hụt thị trường/i.test(
      t,
    )
  ) {
    return 'FinanceViz.supplyDemand';
  }
  if (
    /sa bàn.*(?:kiến trúc|3d|khối|đô thị)|(?:hướng nắng|mặt trời).*(?:đổ bóng|bóng đổ)|nghiên cứu.*(?:nắng|bóng đổ)/i.test(
      t,
    )
  ) {
    return 'ThreeViz.whiteMassingStage';
  }
  if (
    /mặt bằng.*(?:căn hộ|nhà phố|công năng|phòng|nội thất)|luồng giao thông không gian|phân khu công năng/i.test(t) &&
    !/quy hoạch đô thị|phân khu đô thị|\btod\b/i.test(t)
  ) {
    return 'InteriorViz.floorPlan';
  }

  // 3. Accept ANY verified specialized engine from ALL 24 offline libraries in our catalog
  //    (guarding strictly quantitative engines when prompt has zero numbers!)
  const STRICT_QUANT_ENGINES = new Set([
    'FinanceViz.tAccountLedger',
    'FinanceViz.npvCashflow',
    'FinanceViz.candlestick',
    'FinanceViz.sankey',
    'ProjectViz.cpmGantt',
    'ProjectViz.evmCurve',
    'ProjectViz.boqTable',
    'HospitalityViz.tourCosting',
    'HospitalityViz.revparKpi',
    'EChartsViz.funnel',
    'EChartsViz.radar',
    'EChartsViz.pie',
    'EChartsViz.gauge',
    'EChartsViz.scatter',
    'FlowLayout.erdDiagram',
  ]);
  const hasExplicitNumericData = /\d+(?:[.,]\d+)?\s*(?:%|tỷ|triệu|nghìn|đồng|usd|\$|ngày|tuần|tháng|năm|phòng|khách|pax|cột|bảng|khóa)/i.test(text);
  const hasSchemaOrTableEntities = /(?:bảng|table|thực thể)\s+[A-Za-zÀ-ỹ_]+.*(?:và|với|nối|join)\s+(?:bảng|table)?\s*[A-Za-zÀ-ỹ_]+/i.test(text);

  const catalogMatch = domainCands.find((c) => {
    if (!SPECIALIZED_DOMAIN_RECIPE_CATALOG[c]) return false;
    if (c === 'FlowLayout.erdDiagram') return hasSchemaOrTableEntities;
    if (STRICT_QUANT_ENGINES.has(c) && !hasExplicitNumericData) return false;
    return true;
  });
  if (catalogMatch) return catalogMatch;
  if (hasSchemaOrTableEntities && /khóa\s*(?:chính|ngoại)|\b(?:join|sql|erd|pk|fk)\b/i.test(t)) {
    return 'FlowLayout.erdDiagram';
  }

  // 4. Qualitative cross-discipline visual metaphors (Law, Accounting/Finance concepts, Marketing, Languages, Logistics, Management)
  if (/phễu.*(?:aida|chuyển đổi|marketing|bán hàng)|sàng lọc|lọc.*tiêu chí/i.test(t)) {
    return 'MetaphorViz.prismFilter';
  }
  if (/tố tụng|khởi tố|điều tra.*truy tố|xét xử|quy trình pháp lý|quy trình.*(?:nghiệp vụ|nhiều bước|nhánh)|chuỗi cung ứng|vận tải biển|container.*cảng/i.test(t)) {
    return 'SimViz.metroMap';
  }
  if (/soi chiếu|điều khoản.*(?:hợp đồng|lỗi|rủi ro|bất lợi)|sửa lỗi.*(?:hợp đồng|văn bản)/i.test(t)) {
    return 'MetaphorViz.xrayDiff';
  }
  if (/quyền.*nghĩa vụ|cân bằng|ghi sổ kép|nợ\s*[-–và]*\s*có|tài khoản chữ t|đánh đổi|so sánh.*(?:ưu.*nhược|2 vế|hai bên)/i.test(t)) {
    return 'MetaphorViz.balanceScale';
  }
  if (/từ vựng|gốc từ|tiền tố|hậu tố|từ phái sinh|collocation/i.test(t)) {
    return 'WhiteboardViz.conceptPin';
  }
  if (/thì\s*(?:hiện tại|quá khứ|tương lai)|tiếng anh|ngữ pháp|pomodoro|quản trị thời gian|kỹ năng|các bước/i.test(t)) {
    return 'WhiteboardViz.sketchFlow';
  }
  if (/dòng tiền|chiết khấu|npv|hoàn vốn|đầu tư|lợi nhuận|ngân sách/i.test(t)) {
    return 'MetaphorViz.entityFlow';
  }
  if (/tiến độ|đường găng|cpm|gantt|quản trị dự án/i.test(t)) {
    return 'WhiteboardViz.sketchFlow';
  }
  if (/tư duy (?:cố định|phát triển)|so sánh|đối chiếu|sai.*đúng|trước.*sau/i.test(t)) {
    return 'MetaphorViz.splitArena';
  }
  if (/lồng nhau|tập con|tầng.*(?:bảo vệ|kiến trúc|nhu cầu)|maslow|m0.*m1/i.test(t)) {
    return 'MetaphorViz.nestedLayers';
  }
  if (/tuần hoàn|vòng đời|chu trình|hệ sinh thái|lưu thông/i.test(t)) {
    return 'MetaphorViz.entityFlow';
  }

  return 'custom-svg-metaphor';
}

function buildCuratedTurbofanShowcase(speechRate: number): SingleStageSimulationOutput {
  const chapters: SimulationChapterPlan[] = [
    {
      id: 'sim_ch_1',
      title: '1. Quạt hút 18 cánh & Luồng khí lạnh Bypass',
      narration:
        'Động cơ phản lực Turbofan dẫn không khí qua quạt hút mười tám cánh phía trước. Tám mươi phần trăm lực đẩy đến từ luồng khí lạnh Bypass đi vòng quanh lõi động cơ với tỷ số tám chia một.',
      focusConcept: 'Quạt hút 18 cánh và luồng khí lạnh Bypass 8:1',
      calloutLabel: 'Quạt hút 18 cánh',
      telemetry: 'BYPASS 8:1 · LỰC ĐẨY LẠNH 80%',
      cameraHint: 'hero',
    },
    {
      id: 'sim_ch_2',
      title: '2. Máy nén hướng trục 4 tầng ép áp suất 26 lần',
      narration:
        'Phần khí đi vào lõi trung tâm bị bốn tầng cánh máy nén ép chặt liên tiếp. Áp suất tăng gấp hai mươi sáu lần và nhiệt độ tăng vọt trước khi nạp vào buồng đốt.',
      focusConcept: 'Máy nén 4 tầng áp suất cao 26×',
      calloutLabel: 'Máy nén 4 tầng',
      telemetry: 'TỶ SỐ NÉN 26× · LÕI CAO ÁP',
      cameraHint: 'burner',
    },
    {
      id: 'sim_ch_3',
      title: '3. Buồng đốt vòng 1.650 °C & Giải phóng năng lượng',
      narration:
        'Nhiên liệu phản lực được phun tơi và đốt cháy liên tục trong buồng đốt hình vòng ở mức một nghìn sáu trăm năm mươi độ C, tạo dòng khí cháy giãn nở cực mạnh.',
      focusConcept: 'Buồng đốt vòng phun nhiên liệu liên tục',
      calloutLabel: 'Buồng đốt vòng',
      telemetry: 'NHIỆT ĐỘ 1.650 °C · ĐỐT LIÊN TỤC',
      cameraHint: 'burner',
    },
    {
      id: 'sim_ch_4',
      title: '4. Tuabin kéo trục chính & Luồng phụt Mach 1.45',
      narration:
        'Dòng khí nóng đẩy quay hai tầng tuabin phía sau, truyền mô-men ngược qua trục đồng tâm để kéo quạt hút phía trước, rồi phụt ra loa hội tụ đạt tốc độ siêu âm.',
      focusConcept: 'Tuabin đồng tâm kéo trục và tia phụt Mach 1.45',
      calloutLabel: 'Tuabin & Loa phụt',
      telemetry: 'MACH 1.45 · ĐỒNG TÂM KHÉP KÍN',
      cameraHint: 'hero',
    },
  ];

  const beats = chaptersToBeats(chapters, speechRate, 'Cad3DViz.assemble');
  const html = `<!doctype html>
<html lang="vi">
<head><meta charset="utf-8" /></head>
<body>
<div class="h5-stage" data-archetype="frameless-canvas" data-shell="frameless-canvas">
  <div class="h5-header">
    <span class="h5-kicker">MÔ PHỎNG CAD 3D · HÀNG KHÔNG &amp; CƠ HỌC CHẤT LƯU</span>
    <h1 class="h5-title">Động cơ Phản lực Turbofan: Luồng Bypass &amp; Buồng Đốt</h1>
  </div>
  <div class="h5-body">
    <div class="st-canvas" id="sim" style="min-height:310px"></div>
    <div class="st-caption">80% lực đẩy đến từ luồng khí lạnh Bypass tỷ số 8:1 đi vòng quanh lõi đốt cháy siêu âm.</div>
  </div>
</div>
<script>
(function () {
  var OPEN = 148;
  var viz = Cad3DViz.assemble('#sim', {
    title: 'Mặt cắt CAD 3D · Turbofan',
    frustumSize: 6.4,
    mountY: -2.24,
    mountRadius: 4.1,
    durationSec: 28,
    variants: [
      { name: 'airliner', label: 'Dân dụng (8:1)', defaults: { throttle: 82, bypassRatio: 8 } },
      { name: 'fighter', label: 'Tiêm kích (1:1)', defaults: { throttle: 96, bypassRatio: 1 } },
    ],
    controls: [
      { id: 'throttle', label: 'Công suất ga', min: 25, max: 100, step: 5, unit: '%', defaultValue: 82 },
      { id: 'bypassRatio', label: 'Tỷ số Bypass', min: 1, max: 10, step: 1, unit: ':1', defaultValue: 8 },
    ],
    getTelemetry: function (params, variant) {
      var thr = Number(params.throttle || 82);
      var bpr = Number(params.bypassRatio || (variant === 'fighter' ? 1 : 8));
      var coolShare = Math.round(Math.min(86, Math.max(25, 22 + bpr * 7.2)));
      var tempC = Math.round(1150 + thr * 5.8 + (variant === 'fighter' ? 140 : 0));
      var mach = (variant === 'fighter' ? (0.85 + (thr / 100) * 0.65) : (0.45 + (thr / 100) * 0.48)).toFixed(2);
      return [
        { label: 'BYPASS', value: bpr + ' : 1' },
        { label: 'LỰC ĐẨY LẠNH', value: coolShare + '%' },
        { label: 'BUỒNG ĐỐT', value: tempC.toLocaleString('vi-VN') + ' °C' },
        { label: 'MACH', value: mach },
      ];
    },
    cameras: {
      hero: { position: [-4.2, 3.25, 10.6], target: [0.05, -0.22, 0], zoom: 1.04 },
      burner: { position: [-1.4, 2.85, 9.6], target: [0.35, -0.14, 0], zoom: 1.24 },
      exhaust: { position: [3.6, 2.95, 9.8], target: [0.45, -0.18, 0], zoom: 1.08 },
    },
    build: function (ctx) {
      var stage = ctx.stage, THREE = ctx.THREE, Cad = ctx.Cad;
      var nacelle = new THREE.Group();
      nacelle.add(Cad.cutawayCylinder({ x0: -2.85, length: 0.42, rOuter: 1.62, rInner: 1.50, rOuterEnd: 1.80, rInnerEnd: 1.62, openDeg: OPEN, tone: 'clayLight', segments: 64 }));
      nacelle.add(Cad.cutawayCylinder({ x0: -2.43, length: 2.32, rOuter: 1.80, rInner: 1.62, rOuterEnd: 1.74, rInnerEnd: 1.56, openDeg: OPEN, tone: 'clayLight', segments: 64 }));
      nacelle.add(Cad.cutawayCylinder({ x0: -0.11, length: 1.74, rOuter: 1.74, rInner: 1.56, rOuterEnd: 1.35, rInnerEnd: 1.22, openDeg: OPEN, tone: 'clayMid', segments: 64 }));
      stage.registerPart('nacelle', nacelle, { anchor: [-0.45, 1.58, 0.72], accent: 'cobalt' });

      var fanPart = new THREE.Group();
      var fan = Cad.bladeRing({ x: -2.1, rHub: 0.42, rTip: 1.52, blades: 18, chord: 0.44, thick: 0.05, twistDeg: 36, pitchDeg: 24, noseLen: 0.72, hubLength: 0.54, tone: 'clayLight', hubTone: 'graphite' });
      fanPart.add(fan);
      stage.registerPart('fan', fanPart, { anchor: [-2.1, 1.02, 0.45], accent: 'orange' });

      var coreCasing = new THREE.Group();
      coreCasing.add(Cad.cutawayCylinder({ x0: -1.65, length: 0.58, rOuter: 0.92, rInner: 0.80, rOuterEnd: 0.86, rInnerEnd: 0.74, openDeg: OPEN, tone: 'clayMid', segments: 56 }));
      coreCasing.add(Cad.cutawayCylinder({ x0: -1.07, length: 1.46, rOuter: 0.86, rInner: 0.74, rOuterEnd: 0.75, rInnerEnd: 0.64, openDeg: OPEN, tone: 'clayMid', segments: 56 }));
      coreCasing.add(Cad.cutawayCylinder({ x0: 0.39, length: 1.68, rOuter: 0.76, rInner: 0.65, rOuterEnd: 0.70, rInnerEnd: 0.58, openDeg: OPEN, tone: 'clayDark', segments: 56 }));
      coreCasing.add(Cad.cutawayCylinder({ x0: 2.07, length: 0.96, rOuter: 0.70, rInner: 0.58, rOuterEnd: 0.46, rInnerEnd: 0.37, openDeg: 118, tone: 'graphite', segments: 56 }));
      stage.registerPart('core_casing', coreCasing, { anchor: [2.35, 0.46, 0.4], accent: 'ember', inferred: true });

      var compGroup = new THREE.Group();
      var compStages = [
        Cad.bladeRing({ x: -1.0, rHub: 0.25, rTip: 0.72, blades: 22, chord: 0.17, thick: 0.024, twistDeg: 22, pitchDeg: 28, hubLength: 0.22, tone: 'clayLight', hubTone: 'clayDark' }),
        Cad.bladeRing({ x: -0.60, rHub: 0.29, rTip: 0.68, blades: 26, chord: 0.155, thick: 0.022, twistDeg: 20, pitchDeg: 30, hubLength: 0.2, tone: 'clayMid', hubTone: 'clayDark' }),
        Cad.bladeRing({ x: -0.22, rHub: 0.33, rTip: 0.64, blades: 28, chord: 0.14, thick: 0.02, twistDeg: 18, pitchDeg: 32, hubLength: 0.19, tone: 'clayLight', hubTone: 'graphite' }),
        Cad.bladeRing({ x: 0.14, rHub: 0.36, rTip: 0.61, blades: 30, chord: 0.13, thick: 0.018, twistDeg: 16, pitchDeg: 34, hubLength: 0.18, tone: 'clayMid', hubTone: 'graphite' }),
      ];
      compStages.forEach(function (s) { compGroup.add(s); });
      stage.registerPart('compressor', compGroup, { anchor: [-0.45, 0.72, 0.42], accent: 'gold' });

      var combustor = Cad.combustorRing({ x: 0.78, rInner: 0.33, rOuter: 0.62, length: 0.70, cans: 10, tone: 'clayDark', openDeg: OPEN });
      stage.registerPart('combustor', combustor, { anchor: [0.78, 0.45, 0.32], accent: 'ember' });

      var turbGroup = new THREE.Group();
      var turbStages = [
        Cad.bladeRing({ x: 1.44, rHub: 0.27, rTip: 0.58, blades: 24, chord: 0.17, thick: 0.024, twistDeg: -24, pitchDeg: -28, hubLength: 0.22, tone: 'clayMid', hubTone: 'graphite' }),
        Cad.bladeRing({ x: 1.82, rHub: 0.25, rTip: 0.61, blades: 20, chord: 0.19, thick: 0.026, twistDeg: -26, pitchDeg: -26, hubLength: 0.24, tone: 'clayLight', hubTone: 'graphite' }),
      ];
      turbStages.forEach(function (s) { turbGroup.add(s); });
      stage.registerPart('turbine', turbGroup, { anchor: [1.64, 0.62, 0.44], accent: 'gold' });

      var mainShaft = Cad.shaft({ x0: -2.18, length: 4.18, r: 0.14, tone: 'graphite', collars: 4 });
      stage.registerPart('shaft', mainShaft, { anchor: [0.15, -0.14, 0.26], accent: 'orange' });

      var bypassAir = Cad.airVolume({ x0: -3.45, length: 6.9, rInner: 0.94, rOuter: 1.52, rInnerEnd: 0.76, rOuterEnd: 1.22, intakeFlare: 0.22, color: 'cobalt', secondaryColor: 0x60a5fa, opacity: 0.40, speed: 0.72, puffCount: 130, swirl: 0.7 });
      stage.registerPart('bypass_flow', bypassAir.group, { anchor: [-0.28, 1.38, 0.6], accent: 'cobalt' });

      var jet = Cad.jetPlume({ x0: 1.32, length: 2.75, rStart: 0.50, rEnd: 0.26, speed: 1.6, intensity: 1.05, opacity: 0.94, sparkCount: 38, machDiamonds: 4.5 });
      stage.registerPart('core_flow', jet.group, { anchor: [2.85, 0.26, 0.3], accent: 'ember' });

      return {
        flows: [bypassAir, jet],
        onSeek: function (p, timeSec, params, variant) {
          var thr = Math.max(0.25, Math.min(1.1, Number((params && params.throttle) || 82) / 100));
          var bpr = Number((params && params.bypassRatio) || (variant === 'fighter' ? 1 : 8));
          var spin = 0.65 + thr * 1.15;
          // 2-spool coaxial sync: N1 (fan + LP turbine + inner shaft), N2 (4-stage HP compressor + HP turbine)
          var n1Angle = timeSec * 1.45 * spin;
          var n2Angle = timeSec * 2.85 * spin;
          fan.rotation.x = n1Angle;
          mainShaft.rotation.x = n1Angle;
          compStages.forEach(function (s) { s.rotation.x = n2Angle; });
          if (turbStages[0]) turbStages[0].rotation.x = n2Angle;
          if (turbStages[1]) turbStages[1].rotation.x = n1Angle;
          var jetScale = (0.7 + thr * 0.55) * (variant === 'fighter' ? 1.28 : 1.0);
          jet.group.scale.set(jetScale, 0.82 + thr * 0.25, 0.82 + thr * 0.25);
          var bypassScale = 0.65 + Math.min(1, bpr / 8) * 0.4;
          bypassAir.group.scale.set(1, bypassScale, bypassScale);
        },
      };
    },
    phases: [
      {
        at: 0,
        focus: ['fan', 'bypass_flow', 'nacelle'],
        accents: { fan: 'orange', bypass_flow: 'cobalt' },
        camera: 'hero',
        telemetry: [{ label: 'BYPASS', value: '8 : 1' }, { label: 'LỰC ĐẨY LẠNH', value: '80%' }],
        callouts: [
          { partId: 'fan', label: 'Quạt hút 18 cánh', accent: 'orange' },
          { partId: 'bypass_flow', label: 'Luồng khí lạnh Bypass', accent: 'cobalt' },
        ],
      },
      {
        at: 0.25,
        focus: ['compressor', 'shaft'],
        accents: { compressor: 'gold', shaft: 'orange' },
        camera: 'burner',
        telemetry: [{ label: 'TỶ SỐ NÉN', value: '26×' }, { label: 'SỐ TẦNG', value: '4 Tầng' }],
        callouts: [
          { partId: 'compressor', label: 'Máy nén 4 tầng', accent: 'gold' },
          { partId: 'shaft', label: 'Trục đồng tâm', accent: 'orange' },
        ],
      },
      {
        at: 0.50,
        focus: ['combustor', 'core_flow'],
        accents: { combustor: 'ember', core_flow: 'ember' },
        camera: 'burner',
        telemetry: [{ label: 'BUỒNG ĐỐT', value: '1.650 °C' }, { label: 'ÁP SUẤT', value: '26 bar' }],
        callouts: [
          { partId: 'combustor', label: 'Buồng đốt vòng', accent: 'ember' },
          { partId: 'core_flow', label: 'Luồng khí giãn nở', accent: 'ember' },
        ],
      },
      {
        at: 0.75,
        focus: null,
        accents: { turbine: 'gold', shaft: 'orange', core_flow: 'ember', bypass_flow: 'cobalt' },
        camera: 'hero',
        telemetry: [{ label: 'BYPASS', value: '8 : 1' }, { label: 'NÉN', value: '26×' }, { label: 'MACH', value: '0.85' }],
        callouts: [
          { partId: 'fan', label: 'Quạt Bypass', accent: 'orange' },
          { partId: 'turbine', label: 'Tuabin & Loa phụt', accent: 'gold' },
        ],
      },
    ],
  });
  window.__seek = function (p) { viz.setProgress(p); };
  window.__seek(0.05);
})();
</script>
</body>
</html>`;

  beats[0] = { ...beats[0], h5Html: html, h5TemplateId: 'cad3d-single-stage' };
  return {
    title: 'Động cơ Phản lực Turbofan 3D: Luồng Bypass & Buồng Đốt',
    subtitle: 'MÔ PHỎNG CAD 3D · HÀNG KHÔNG & CƠ HỌC CHẤT LƯU',
    recommendedEngine: 'Cad3DViz.assemble',
    beats,
    sharedStageHtml: html,
    usages: [],
    usedCuratedShowcase: true,
  };
}

function buildCuratedVenturiShowcase(speechRate: number): SingleStageSimulationOutput {
  const chapters: SimulationChapterPlan[] = [
    {
      id: 'sim_ch_1',
      title: '1. Piston nén khí & Cấu tạo bình xịt Venturi',
      narration:
        'Khi ấn piston ngang, lò xo nén đẩy luồng không khí đi từ buồng chứa rộng về phía cổ thắt hẹp của ống Venturi nằm ngay phía trên miệng bình thủy tinh.',
      focusConcept: 'Piston đẩy khí nén vào ống dẫn hội tụ',
      calloutLabel: 'Piston nén khí',
      telemetry: 'BUỒNG KHÍ · LÒ XO HỒI',
      cameraHint: 'hero',
    },
    {
      id: 'sim_ch_2',
      title: '2. Hiệu ứng Bernoulli tại cổ thắt 0,4 mm',
      narration:
        'Theo phương trình liên tục và định luật Bernoulli, khi tiết diện ống thắt hẹp còn không phẩy bốn mi-li-mét, vận tốc khí tăng vọt lên bốn mươi tám mét trên giây khiến áp suất tĩnh sụt giảm mạnh.',
      focusConcept: 'Cổ thắt Venturi tăng vận tốc và tạo vùng áp suất âm',
      calloutLabel: 'Vùng áp suất âm ΔP',
      telemetry: 'VẬN TỐC 48 m/s · ΔP -14.2 kPa',
      cameraHint: 'throat',
    },
    {
      id: 'sim_ch_3',
      title: '3. Chênh áp đẩy chất lỏng dâng lên ống nhúng',
      narration:
        'Áp suất khí quyển trên mặt thoáng trong bình cao hơn áp suất âm tại cổ thắt, đẩy cột chất lỏng màu hổ phách đi ngược trọng lực dọc theo ống nhúng thẳng đứng.',
      focusConcept: 'Chất lỏng dâng dọc ống nhúng nhờ chênh lệch áp suất',
      calloutLabel: 'Ống nhúng chất lỏng',
      telemetry: 'CHÊNH ÁP HÚT · ỐNG NHÚNG',
      cameraHint: 'hero',
    },
    {
      id: 'sim_ch_4',
      title: '4. Xé giọt thành nón sương mịn 35 micromet',
      narration:
        'Tại miệng vòi phun, dòng khí tốc độ cao xé đứt tia chất lỏng thành hàng nghìn hạt sương siêu mịn đường kính chỉ ba mươi lăm mi-crô-mét lan tỏa thành hình nón đều đặn.',
      focusConcept: 'Nón phun sương mịn 35 μm',
      calloutLabel: 'Nón phun sương mịn',
      telemetry: 'HẠT SƯƠNG 35 μm · BERNOULLI',
      cameraHint: 'hero',
    },
  ];

  const beats = chaptersToBeats(chapters, speechRate, 'Cad3DViz.assemble');
  const html = `<!doctype html>
<html lang="vi">
<head><meta charset="utf-8" /></head>
<body>
<div class="h5-stage" data-archetype="frameless-canvas" data-shell="frameless-canvas">
  <div class="h5-header">
    <span class="h5-kicker">MÔ PHỎNG CAD 3D · NGUYÊN LÝ BERNOULLI &amp; ỐNG VENTURI</span>
    <h1 class="h5-title">Bình Xịt Venturi: Tăng Vận Tốc Khí, Giảm Áp Suất Tĩnh</h1>
  </div>
  <div class="h5-body">
    <div class="st-canvas" id="sim" style="min-height:310px"></div>
    <div class="st-caption">Dòng khí ép qua cổ thắt Venturi tăng tốc đột ngột tạo áp suất âm hút chất lỏng lên và tán thành sương mịn.</div>
  </div>
</div>
<script>
(function () {
  var AXIS_X = 0.25;
  var BARREL_Y = 0.58;
  var OPEN_HORIZ = 145;
  var OPEN_VERT = 132;
  function verticalCutaway(Cad, opts) {
    var openV = opts.openDeg !== undefined ? opts.openDeg : OPEN_VERT;
    var g = Cad.cutawayCylinder(Object.assign({}, opts, {
      openDeg: openV,
      startDeg: opts.startDeg !== undefined ? opts.startDeg : -15 + openV / 2,
    }));
    g.rotation.z = Math.PI / 2;
    return g;
  }

  var viz = Cad3DViz.assemble('#sim', {
    title: 'Mặt cắt CAD 3D · Bình Xịt Venturi',
    frustumSize: 6.4,
    mountY: -2.42,
    mountRadius: 3.6,
    durationSec: 26,
    variants: [
      { name: 'mist', label: 'Sương mịn (35 μm)', defaults: { pressure: 75 } },
      { name: 'jet', label: 'Phun tia mạnh', defaults: { pressure: 98 } },
    ],
    controls: [
      { id: 'pressure', label: 'Lực nén Piston', min: 30, max: 100, step: 5, unit: '%', defaultValue: 75 },
    ],
    getTelemetry: function (params, variant) {
      var pwr = Number(params.pressure || 75);
      var vel = Math.round(24 + pwr * 0.34 * (variant === 'jet' ? 1.15 : 1.0));
      var dp = (-4.5 - (pwr / 100) * 12.8).toFixed(1);
      var dropUm = Math.round(Math.max(18, 62 - pwr * 0.36));
      return [
        { label: 'VẬN TỐC KHÍ', value: vel + ' m/s' },
        { label: 'ΔP CỔ THẮT', value: dp + ' kPa' },
        { label: 'HẠT SƯƠNG', value: dropUm + ' μm' },
      ];
    },
    cameras: {
      hero: { position: [-3.3, 2.15, 10.6], target: [0.35, -0.55, 0], zoom: 0.98 },
      throat: { position: [-1.4, 1.9, 8.4], target: [0.35, 0.25, 0], zoom: 1.28 },
    },
    build: function (ctx) {
      var stage = ctx.stage, THREE = ctx.THREE, Cad = ctx.Cad;
      var reservoir = new THREE.Group();
      reservoir.position.x = AXIS_X;
      reservoir.add(verticalCutaway(Cad, { x0: -2.42, length: 0.08, rOuter: 1.03, rInner: 0.84, tone: 'graphite', segments: 44 }));
      reservoir.add(Cad.glassVessel({ y0: -2.35, height: 1.55, rOuter: 1.08, rInner: 0.94, neckHeight: 0.42, neckROuter: 0.42, neckRInner: 0.30, baseThick: 0.14, openDeg: OPEN_VERT, opacity: 0.32, segments: 48 }));
      reservoir.add(verticalCutaway(Cad, { x0: -0.62, length: 0.34, rOuter: 0.50, rInner: 0.31, tone: 'graphite', segments: 44 }));
      reservoir.add(Cad.liquidVolume({ y0: -2.20, height: 0.98, radius: 0.91, openDeg: OPEN_VERT, color: 'gold', opacity: 0.80, segments: 44 }));
      stage.registerPart('reservoir', reservoir, { anchor: [AXIS_X - 0.58, -1.35, 0.5], accent: 'gold' });

      var dipTube = new THREE.Group();
      dipTube.position.x = AXIS_X;
      dipTube.add(verticalCutaway(Cad, { x0: -2.14, length: 2.68, rOuter: 0.13, rInner: 0.085, openDeg: 120, tone: 'clayLight', segments: 32 }));
      stage.registerPart('dip_tube', dipTube, { anchor: [AXIS_X, -0.78, 0.16], accent: 'teal' });

      var liquidRise = Cad.flowRibbon({
        curves: [
          [[AXIS_X - 0.02, -2.06, 0.01], [AXIS_X - 0.02, -0.75, 0.01], [AXIS_X - 0.02, 0.56, 0.01]],
          [[AXIS_X + 0.02, -2.06, -0.01], [AXIS_X + 0.02, -0.75, -0.01], [AXIS_X + 0.02, 0.56, -0.01]],
        ],
        radius: 0.022, color: 'gold', speed: 0.55, particleCount: 22, opacity: 0.58, swirlAmp: 0.008, swirlFreq: 2.0,
      });
      stage.registerPart('liquid_rise', liquidRise.group, { anchor: [AXIS_X + 0.04, -0.25, 0.18], accent: 'gold' });

      var venturi = new THREE.Group();
      var vTube = Cad.venturiTube({
        x0: -2.25,
        inletLen: 1.32,
        convergeLen: 0.78,
        throatLen: 0.60,
        divergeLen: 0.98,
        rInlet: 0.50,
        rThroat: 0.19,
        rOutlet: 0.34,
        wall: 0.11,
        openDeg: OPEN_HORIZ,
        tone: 'clayLight',
      });
      vTube.position.y = BARREL_Y;
      venturi.add(vTube);
      var throatX = vTube.userData.throatX !== undefined ? vTube.userData.throatX : AXIS_X;
      var neck = verticalCutaway(Cad, { x0: -0.34, length: 0.66, rOuter: 0.28, rInner: 0.14, rOuterEnd: 0.24, rInnerEnd: 0.132, tone: 'clayMid', segments: 40 });
      neck.position.x = throatX;
      venturi.add(neck);
      stage.registerPart('venturi_throat', venturi, { anchor: [throatX, BARREL_Y + 0.36, 0.22], accent: 'orange' });

      var risingCol = Cad.liquidVolume({ y0: -2.06, height: 0.08, radius: 0.072, color: 'gold', opacity: 0.92, segments: 24 });
      risingCol.position.x = AXIS_X;
      stage.registerPart('rising_col', risingCol, { anchor: [AXIS_X, -0.5, 0.16], accent: 'gold', inferred: true });

      var airPump = new THREE.Group();
      airPump.position.set(-1.38, BARREL_Y, 0);
      var plunger = Cad.pistonPlunger({ r: 0.46, headLength: 0.28, rodLength: 0.85, springTurns: 6, axis: 'x', tone: 'clayDark', rodTone: 'graphite' });
      airPump.add(plunger.group);
      stage.registerPart('air_pump', airPump, { anchor: [-1.48, BARREL_Y + 0.56, 0.3], accent: 'orange' });

      var airflow = Cad.flowRibbon({
        curves: [
          [[-1.24, BARREL_Y, 0], [-0.36, BARREL_Y, 0], [AXIS_X, BARREL_Y, 0], [1.46, BARREL_Y, 0]],
          [[-1.24, BARREL_Y + 0.28, 0], [-0.36, BARREL_Y + 0.14, 0], [AXIS_X, BARREL_Y + 0.08, 0], [1.46, BARREL_Y + 0.18, 0]],
          [[-1.24, BARREL_Y - 0.28, 0], [-0.36, BARREL_Y - 0.14, 0], [AXIS_X, BARREL_Y - 0.08, 0], [1.46, BARREL_Y - 0.18, 0]],
        ],
        radius: 0.022, color: 'cobalt', speed: 0.78, particleCount: 36, opacity: 0.42, swirlAmp: 0.01, swirlFreq: 2.4,
      });
      stage.registerPart('airflow', airflow.group, { anchor: [-0.6, BARREL_Y + 0.35, 0.2], accent: 'cobalt' });

      var mist = Cad.mistCone({ origin: [1.44, BARREL_Y, 0], length: 2.25, startRadius: 0.08, endRadius: 0.86, count: 100, color: 'orange', speed: 0.95, dropletRadius: 0.042, opacity: 0.82 });
      mist.visible = false;
      stage.registerPart('mist_plume', mist, { anchor: [2.35, BARREL_Y + 0.06, 0.1], accent: 'orange' });

      return {
        flows: [airflow, liquidRise, mist],
        onSeek: function (p, _timeSec, params, variant) {
          var starts = window.__SIM_PHASE_STARTS__ || [0, 0.25, 0.50, 0.75];
          var power = Math.max(0.3, Math.min(1.2, Number((params && params.pressure) || 75) / 100));
          var boost = variant === 'jet' ? 1.2 : 1.0;
          var push = Math.min(1, p / Math.max(0.15, starts[1]));
          if (plunger.setStroke) plunger.setStroke((0.12 + 0.78 * push) * Math.min(1, power));
          var lift = Math.max(0, Math.min(1, (p - starts[2]) / Math.max(0.12, starts[3] - starts[2])));
          if (risingCol.setLevel) risingCol.setLevel(Math.max(0.05, lift), 2.52);
          liquidRise.visible = p >= starts[2];
          mist.visible = p >= starts[3] - 0.03;
          mist.scale.set(0.75 + power * 0.4 * boost, 0.75 + power * 0.35, 0.75 + power * 0.35);
        },
      };
    },
    phases: [
      {
        at: 0,
        focus: ['air_pump', 'venturi_throat'],
        accents: { air_pump: 'orange', venturi_throat: 'cobalt' },
        camera: 'hero',
        telemetry: [{ label: 'PISTON', value: 'NÉN KHÍ' }, { label: 'CỔ THẮT', value: '0.4 mm' }],
        callouts: [
          { partId: 'air_pump', label: 'Piston nén khí', accent: 'orange' },
          { partId: 'venturi_throat', label: 'Cổ thắt Venturi', accent: 'cobalt' },
        ],
      },
      {
        at: 0.25,
        focus: ['venturi_throat', 'airflow'],
        accents: { venturi_throat: 'orange', airflow: 'cobalt' },
        camera: 'throat',
        telemetry: [{ label: 'VẬN TỐC', value: '48 m/s' }, { label: 'ΔP', value: '-14.2 kPa' }],
        callouts: [
          { partId: 'venturi_throat', label: 'Vùng áp suất âm ΔP', accent: 'cobalt' },
        ],
      },
      {
        at: 0.50,
        focus: ['reservoir', 'dip_tube', 'liquid_rise'],
        accents: { reservoir: 'gold', dip_tube: 'teal', liquid_rise: 'gold' },
        camera: 'hero',
        telemetry: [{ label: 'CHÊNH ÁP', value: 'HÚT DÂNG' }, { label: 'ỐNG NHÚNG', value: 'THẲNG ĐỨNG' }],
        callouts: [
          { partId: 'reservoir', label: 'Bình chất lỏng', accent: 'gold' },
          { partId: 'dip_tube', label: 'Ống nhúng hút lên', accent: 'teal' },
        ],
      },
      {
        at: 0.75,
        focus: null,
        accents: { venturi_throat: 'orange', airflow: 'cobalt', mist_plume: 'orange', reservoir: 'gold' },
        camera: 'hero',
        telemetry: [{ label: 'VẬN TỐC KHÍ', value: '48 m/s' }, { label: 'HẠT SƯƠNG', value: '35 μm' }],
        callouts: [
          { partId: 'venturi_throat', label: 'Vùng áp suất âm ΔP', accent: 'cobalt' },
          { partId: 'mist_plume', label: 'Nón phun sương mịn', accent: 'orange' },
        ],
      },
    ],
  });
  window.__seek = function (p) { viz.setProgress(p); };
  window.__seek(0.05);
})();
</script>
</body>
</html>`;

  beats[0] = { ...beats[0], h5Html: html, h5TemplateId: 'cad3d-single-stage' };
  return {
    title: 'Bình Xịt Venturi 3D: Hiệu ứng Bernoulli & Phun Sương Mịn',
    subtitle: 'MÔ PHỎNG CAD 3D · NGUYÊN LÝ BERNOULLI & ỐNG VENTURI',
    recommendedEngine: 'Cad3DViz.assemble',
    beats,
    sharedStageHtml: html,
    usages: [],
    usedCuratedShowcase: true,
  };
}

function buildCuratedLru2DTactileShowcase(speechRate: number): SingleStageSimulationOutput {
  const chapters: SimulationChapterPlan[] = [
    {
      id: 'sim_ch_1',
      title: '1. Kiến trúc kép HashMap O(1) + Thanh ray Recency Rail',
      narration:
        'Bộ nhớ đệm LRU Cache đạt độ phức tạp O một nhờ kết hợp hai cấu trúc: bảng băm HashMap ở trên để tra cứu tức thì, và danh sách liên kết đôi ở dưới sắp xếp thứ tự mới dùng đến cũ nhất.',
      focusConcept: 'Chèn khóa đầu tiên A vào thanh ray MRU',
      calloutLabel: 'PUT A · MISS',
      telemetry: 'O(1) LOOKUP · CAPACITY 4',
    },
    {
      id: 'sim_ch_2',
      title: '2. Nạp đầy 4 ô nhớ (A, B, C, D)',
      narration:
        'Khi lần lượt nạp thêm các khóa B, C và D, mỗi khóa mới đặt vào ô số một bên trái là vị trí mới nhất, đẩy khóa A lùi dần về tận đuôi LRU ở ô số bốn.',
      focusConcept: 'Nạp đủ 4 khóa A, B, C, D — A lùi về đuôi LRU',
      calloutLabel: 'PUT D · MISS (4/4)',
      telemetry: '4/4 FULL · TAIL = A',
    },
    {
      id: 'sim_ch_3',
      title: '3. Truy cập HIT O(1): Nhảy parabol đôn khóa B lên MRU',
      narration:
        'Lệnh đọc khóa B khớp ngay trên bảng băm. Con trỏ nhảy thẳng tới ô chứa B, nhấc thẻ lên theo cung parabol về vị trí số một mà không cần duyệt cả danh sách.',
      focusConcept: 'GET B HIT: nhảy cung parabol lên đầu MRU',
      calloutLabel: 'GET B · HIT · O(1)',
      telemetry: 'CACHE HIT · O(1) PROMOTE',
    },
    {
      id: 'sim_ch_4',
      title: '4. Đầy bộ nhớ: Đẩy rớt khóa A cũ nhất (Evict)',
      narration:
        'Khi khóa mới E xuất hiện lúc bộ nhớ đã đầy bốn trên bốn, hệ thống chèn E vào ô đầu tiên và lập tức loại bỏ khóa A nằm ở đuôi cũ nhất để nhường chỗ.',
      focusConcept: 'PUT E EVICT: đẩy rớt khóa A khỏi rãnh LRU',
      calloutLabel: 'PUT E · EVICT A',
      telemetry: 'EVICT TAIL A · INSERT E',
    },
  ];

  const beats = chaptersToBeats(chapters, speechRate, 'TactileViz.assemble');
  const html = `<!doctype html>
<html lang="vi">
<head><meta charset="utf-8" /></head>
<body>
<div class="h5-stage" data-archetype="frameless-canvas" data-shell="frameless-canvas">
  <div class="h5-header">
    <span class="h5-kicker">2D ĐỘNG · CẤU TRÚC DỮ LIỆU &amp; CODE-SYNC</span>
    <h1 class="h5-title">LRU Cache O(1): Bảng băm HashMap &amp; Thanh ray Recency Rail</h1>
  </div>
  <div class="h5-body">
    <div class="st-canvas" id="sim" style="min-height:310px"></div>
    <div class="st-caption">Bảng băm HashMap O(1) trỏ trực tiếp xuống thanh ray danh sách đôi: thẻ HIT nhảy cung parabol lên đầu MRU, đồng bộ từng dòng mã nguồn.</div>
  </div>
</div>
<script>
(function () {
  var VALS = { A: 'v=10', B: 'v=20', C: 'v=30', D: 'v=40', E: 'v=50' };
  var KEYS = ['A', 'B', 'C', 'D', 'E'];
  var viz = TactileViz.assemble('#sim', {
    title: 'LRU Cache O(1) · 2D Tactile',
    width: 1120,
    height: 600,
    variants: [
      { name: 'cap4', label: 'Tiêu chuẩn (4 ô)', defaults: { capacity: 4 } },
      { name: 'cap3', label: 'Tải cao (3 ô)', defaults: { capacity: 3 } },
    ],
    controls: [
      { id: 'capacity', label: 'Dung lượng Cache', min: 3, max: 5, step: 1, unit: ' ô', defaultValue: 4 },
    ],
    codeLines: {
      title: 'LRUCache.ts · O(1)',
      lines: [
        'get(k): node = map.get(k) // O(1)',
        'moveToHead(node)          // HIT → MRU',
        'put(k,v): if (size==cap) evictTail()',
        'insertHead(newNode(k,v))  // MISS',
      ],
    },
    getTelemetry: function (params, _variant, _p, stepIndex) {
      var cap = Math.max(3, Math.min(5, Math.round(Number((params && params.capacity) || 4))));
      var ops = ['PUT A · MISS', 'PUT D · FULL', 'GET B · HIT', 'PUT E · EVICT'];
      return [
        { label: 'THAO TÁC', value: ops[stepIndex] || ops[0] },
        { label: 'ĐỘ PHỨC TẠP', value: 'O(1)' },
        { label: 'SỨC CHỨA', value: cap + ' ô' },
      ];
    },
    sync: function (ctx) {
      var stage = ctx.stage, si = ctx.stepIndex;
      var cap = Math.max(3, Math.min(5, Math.round(Number((ctx.params && ctx.params.capacity) || 4))));
      var states = [
        { order: ['A'], activeKey: 'A', accent: 'cobalt', status: 'MISS', evicted: null },
        { order: ['D', 'C', 'B', 'A'].slice(0, cap), activeKey: 'D', accent: 'cobalt', status: 'MISS', evicted: null },
        { order: ['B', 'D', 'C', 'A'].slice(0, cap), activeKey: 'B', accent: 'teal', status: 'HIT', evicted: null },
        { order: ['E', 'B', 'D', 'C'].slice(0, cap), activeKey: 'E', accent: 'orange', status: 'EVICT', evicted: cap <= 4 ? 'A' : null },
      ];
      var st = states[Math.min(states.length - 1, Math.max(0, si))];
      var active = new Set(['hashmap', 'rail', 'ptr_active']);

      stage.strip('hashmap', {
        x: 245,
        y: 108,
        eyebrow: 'HASH MAP · O(1)',
        itemW: 112,
        itemH: 60,
        gap: 16,
        items: KEYS.map(function (k) {
          var inCache = st.order.indexOf(k) >= 0;
          var isAct = k === st.activeKey;
          return {
            id: 'k_' + k,
            key: k,
            sublabel: isAct ? st.status : (inCache ? 'ptr →' : 'null'),
            occupied: inCache || isAct,
            active: isAct,
            accent: isAct ? st.accent : (inCache ? 'cobalt' : undefined),
          };
        }),
      });

      var tiles = st.order.map(function (k, idx) {
        var isAct = k === st.activeKey;
        return {
          id: 'tile_' + k,
          key: k,
          sublabel: VALS[k] + (idx === 0 ? ' · MRU' : (idx === st.order.length - 1 ? ' · LRU' : '')),
          state: isAct ? (st.status === 'HIT' ? 'promoted' : 'active') : 'idle',
          accent: isAct ? st.accent : 'cobalt',
        };
      });
      if (st.evicted) {
        tiles.push({
          id: 'tile_' + st.evicted,
          key: st.evicted,
          sublabel: VALS[st.evicted] + ' · loại',
          state: 'evicting',
          accent: 'ember',
        });
      }

      stage.track('rail', {
        x: 225,
        y: 330,
        eyebrow: 'RECENCY RAIL',
        slots: cap,
        slotW: 132,
        slotH: 88,
        gap: 18,
        showLinks: true,
        evictEdge: true,
        evictLabel: 'evict ↘',
        tiles: tiles,
      });

      stage.arcLink('ptr_active', {
        from: 'k_' + st.activeKey,
        to: 'tile_' + st.activeKey,
        active: true,
        pulse: true,
        pulseSpeed: 0.72,
        accent: st.accent,
        label: st.status === 'HIT' ? 'O(1) HIT → MRU' : ('PUT ' + st.activeKey),
      });

      stage.removeMissing(active);
    },
    phases: [
      { at: 0, focus: null, codeLine: 3, codeNote: 'Chèn khóa A vào đầu MRU', callouts: [{ targetId: 'k_A', label: '1. PUT A · Tra bảng băm O(1)', accent: 'cobalt', place: 'top' }] },
      { at: 0.25, focus: null, codeLine: 3, codeNote: 'Đầy 4/4 ô · A lùi về đuôi LRU', callouts: [{ targetId: 'tile_D', label: '2. Nạp đầy 4 ô · A lùi về đuôi LRU', accent: 'cobalt', place: 'bottom' }] },
      { at: 0.50, focus: null, codeLine: 1, codeNote: 'HIT B → nhảy thẳng đầu MRU', callouts: [{ targetId: 'tile_B', label: '3. GET B HIT · Nhảy cung về đầu MRU', accent: 'teal', place: 'bottom' }] },
      { at: 0.75, focus: null, codeLine: 2, codeNote: 'Đầy tải → đẩy rớt đuôi A', callouts: [{ targetId: 'tile_A', label: '4. Chèn E · Loại bỏ khóa A ở đuôi', accent: 'ember', place: 'bottom' }] },
    ],
  });
  window.__seek = function (p) { viz.setProgress(p); };
  window.__seek(0.05);
})();
</script>
</body>
</html>`;

  beats[0] = { ...beats[0], h5Html: html, h5TemplateId: 'tactile-2d-stage' };
  return {
    title: 'LRU Cache O(1): Bảng băm HashMap & Thanh ray Recency Rail',
    subtitle: '2D ĐỘNG · CẤU TRÚC DỮ LIỆU & CODE-SYNC',
    recommendedEngine: 'TactileViz.assemble',
    beats,
    sharedStageHtml: html,
    usages: [],
    usedCuratedShowcase: true,
  };
}

function buildCuratedTcp2DTactileShowcase(speechRate: number): SingleStageSimulationOutput {
  const chapters: SimulationChapterPlan[] = [
    {
      id: 'sim_ch_1',
      title: '1. Client gửi gói SYN (SEQ=1000) qua Router NAT',
      narration:
        'Client chủ động mở kết nối bằng gói SYN mang số thứ tự khởi tạo một nghìn. Router NAT lập tức ánh xạ địa chỉ nội bộ sang cổng công cộng rồi chuyển tiếp gói tin tới máy chủ.',
      focusConcept: 'Bước 1: SYN (seq=1000) từ Client → NAT → Server',
      calloutLabel: 'SYN · SEQ=1000',
      telemetry: 'BƯỚC 1/3 · SYN-SENT',
    },
    {
      id: 'sim_ch_2',
      title: '2. Server phản hồi SYN-ACK (ACK=1001, SEQ=5000)',
      narration:
        'Máy chủ đang lắng nghe nhận được gói SYN, chuyển sang trạng thái SYN-RECEIVED và gửi ngược làn về gói SYN-ACK xác nhận số một nghìn không trăm lẻ một kèm số thứ tự riêng năm nghìn.',
      focusConcept: 'Bước 2: SYN-ACK ngược chiều Server → NAT → Client',
      calloutLabel: 'SYN-ACK · ACK=1001',
      telemetry: 'BƯỚC 2/3 · SYN-RCVD',
    },
    {
      id: 'sim_ch_3',
      title: '3. Client xác nhận ACK (5001) — Thiết lập ESTABLISHED',
      narration:
        'Client gửi gói ACK xác nhận số năm nghìn không trăm lẻ một để hoàn tất bắt tay ba bước. Cả hai đầu chuyển sang trạng thái ESTABLISHED sẵn sàng truyền chuỗi dữ liệu theo cửa sổ trượt.',
      focusConcept: 'Bước 3: ACK hoàn tất phiên ESTABLISHED',
      calloutLabel: 'ESTABLISHED · Sẵn sàng',
      telemetry: 'BƯỚC 3/3 · ESTABLISHED',
    },
    {
      id: 'sim_ch_4',
      title: '4. Truyền dữ liệu & Fast Retransmit khi rớt gói (3× Dup ACK)',
      narration:
        'Trong quá trình truyền, nếu gói số hai bị rớt trên mạng, máy chủ gửi liên tiếp ba gói xác nhận trùng lặp Dup ACK. Client lập tức kích hoạt truyền lại nhanh Fast Retransmit mà không phải chờ hết thời gian timeout.',
      focusConcept: 'Fast Retransmit: 3× Dup ACK khôi phục gói #2 tức thì',
      calloutLabel: '3× Dup ACK → Fast Retransmit',
      telemetry: 'FAST RETRANSMIT · 0 TIMEOUT',
    },
  ];

  const beats = chaptersToBeats(chapters, speechRate, 'TactileViz.assemble');
  const html = `<!doctype html>
<html lang="vi">
<head><meta charset="utf-8" /></head>
<body>
<div class="h5-stage" data-archetype="frameless-canvas" data-shell="frameless-canvas">
  <div class="h5-header">
    <span class="h5-kicker">2D ĐỘNG · MẠNG MÁY TÍNH &amp; GIAO THỨC TCP/IP</span>
    <h1 class="h5-title">Bắt tay 3 bước TCP &amp; Fast Retransmit: Client · Router NAT · Server</h1>
  </div>
  <div class="h5-body">
    <div class="st-canvas" id="sim" style="min-height:310px"></div>
    <div class="st-caption">Quan sát 2 làn gói tin có nhãn chạy ngược chiều SYN / SYN-ACK / ACK / 3× DUP ACK cùng cửa sổ trượt Sliding Window theo thời gian thực.</div>
  </div>
</div>
<script>
(function () {
  function simModel(params, variant, stepIndex) {
    var isLoss = variant !== 'healthy';
    var winSize = Math.max(2, Math.min(6, Math.round(Number((params && params.windowSize) || 4))));
    var rttMs = Math.max(20, Math.min(160, Math.round(Number((params && params.rttMs) || 60))));
    var states = ['SYN-SENT', 'SYN-RCVD', 'ESTABLISHED', isLoss ? 'FAST RETRANSMIT' : 'STREAMING OK'];
    var rttMult = stepIndex === 0 ? 0.5 : stepIndex === 1 ? 1.0 : stepIndex === 2 ? 1.5 : 2.0;
    var elapsedMs = Math.round(rttMult * rttMs);
    var throughputMbps = ((winSize * 1460 * 8) / (rttMs * 1000)).toFixed(1);
    return {
      isLoss: isLoss,
      winSize: winSize,
      rttMs: rttMs,
      stateLabel: states[stepIndex] || states[0],
      latencyLabel: stepIndex === 3 && isLoss ? ('3× DUP · ' + elapsedMs + 'ms') : (rttMult.toFixed(1) + ' RTT (' + elapsedMs + 'ms)'),
      throughputLabel: throughputMbps + ' Mbps',
    };
  }

  var viz = TactileViz.assemble('#sim', {
    title: 'TCP 3-Way Handshake · 2D Tactile',
    width: 1120,
    height: 600,
    variants: [
      { name: 'retransmit', label: 'Rớt gói (Fast Retransmit)', defaults: {} },
      { name: 'healthy', label: 'Đường truyền ổn định', defaults: {} },
    ],
    controls: [
      { id: 'windowSize', label: 'Cửa sổ trượt (cwnd)', min: 2, max: 6, step: 1, unit: ' pkt', defaultValue: 4 },
      { id: 'rttMs', label: 'Độ trễ RTT', min: 20, max: 160, step: 20, unit: ' ms', defaultValue: 60 },
    ],
    getTelemetry: function (params, variant, _p, stepIndex) {
      var m = simModel(params, variant, stepIndex);
      return [
        { label: 'TRẠNG THÁI', value: m.stateLabel },
        { label: 'ĐỘ TRỄ', value: m.latencyLabel },
        { label: 'CỬA SỔ', value: m.winSize + ' PKT · ' + m.throughputLabel },
      ];
    },
    sync: function (ctx) {
      var stage = ctx.stage, si = ctx.stepIndex;
      var m = simModel(ctx.params, ctx.variant, si);
      var isLoss = m.isLoss;
      var active = new Set(['client', 'nat', 'server', 'fwd1', 'fwd2', 'rev1', 'rev2', 'window']);

      stage.stageNode('client', {
        x: 56,
        y: 122,
        w: 196,
        h: 82,
        value: 'Client',
        sublabel: si === 0 ? 'SYN-SENT :54321' : si === 1 ? 'Nhận SYN-ACK' : 'ESTABLISHED',
        state: si !== 1 ? 'active' : 'idle',
        accent: si === 3 && isLoss ? 'ember' : (si >= 2 ? 'teal' : 'cobalt'),
      });
      stage.stageNode('nat', {
        x: 462,
        y: 122,
        w: 196,
        h: 82,
        value: 'Router NAT',
        sublabel: si === 3 && isLoss ? 'Rớt gói Pkt #2!' : 'Ánh xạ cổng NAT',
        state: 'active',
        accent: si === 3 && isLoss ? 'ember' : 'orange',
      });
      stage.stageNode('server', {
        x: 868,
        y: 122,
        w: 196,
        h: 82,
        value: 'Server :443',
        sublabel: si === 0 ? 'LISTEN · TCP' : si === 1 ? 'SYN-RCVD' : 'ESTABLISHED',
        state: si >= 1 ? 'active' : 'idle',
        accent: si >= 2 ? 'teal' : 'orange',
      });

      var fwdActive = si === 0 || si === 2 || (si === 3 && !isLoss);
      var revActive = si === 1 || (si === 3 && isLoss);
      var fwdLbl = si === 0 ? 'SYN (1000)' : si === 2 ? 'ACK (5001)' : (isLoss ? 'RESEND #2' : 'DATA OK');
      var revLbl = si === 1 ? 'SYN-ACK (1001)' : '3× DUP ACK';

      stage.flowPipe('fwd1', {
        from: [260, 148],
        to: [454, 148],
        laneOffset: -20,
        active: fwdActive || (si === 3 && isLoss),
        rate: 0.78,
        accent: si === 3 && isLoss ? 'ember' : (si >= 2 ? 'teal' : 'cobalt'),
        packetLabel: fwdLbl,
        packetPos: 0.25,
      });
      stage.flowPipe('fwd2', {
        from: [666, 148],
        to: [860, 148],
        laneOffset: -20,
        active: fwdActive,
        rate: 0.78,
        accent: si >= 2 ? 'teal' : 'cobalt',
        packetLabel: fwdLbl,
        packetPos: 0.55,
      });
      stage.flowPipe('rev1', {
        from: [860, 178],
        to: [666, 178],
        laneOffset: 20,
        active: revActive,
        rate: 0.8,
        accent: si === 3 && isLoss ? 'ember' : 'orange',
        packetLabel: revLbl,
        packetPos: 0.45,
      });
      stage.flowPipe('rev2', {
        from: [454, 178],
        to: [260, 178],
        laneOffset: 20,
        active: revActive,
        rate: 0.8,
        accent: si === 3 && isLoss ? 'ember' : 'orange',
        packetLabel: revLbl,
        packetPos: 0.72,
      });

      var allWinTiles = [
        { id: 'w_syn', key: 'SYN', sublabel: si >= 1 ? 'ACKED ✓' : 'seq=1000', state: si === 0 ? 'active' : 'idle', accent: si >= 1 ? 'teal' : 'cobalt' },
        { id: 'w_sa', key: 'SYN-ACK', sublabel: si >= 2 ? 'ACKED ✓' : (si === 1 ? 'ack=1001' : 'Chờ'), state: si === 1 ? 'active' : 'idle', accent: si >= 2 ? 'teal' : 'orange' },
        { id: 'w_p2', key: 'PKT #2', sublabel: si < 3 ? 'Sẵn sàng' : (isLoss ? 'GỬI LẠI!' : 'ACK OK'), state: si === 3 ? (isLoss ? 'promoted' : 'active') : 'idle', accent: si === 3 ? (isLoss ? 'ember' : 'teal') : 'cobalt' },
        { id: 'w_p3', key: 'PKT #3', sublabel: si < 3 ? 'Sẵn sàng' : (isLoss ? '3× Dup ACK' : 'ACK OK'), state: si === 3 ? 'active' : 'idle', accent: si === 3 ? (isLoss ? 'orange' : 'teal') : 'cobalt' },
        { id: 'w_p4', key: 'PKT #4', sublabel: si < 3 ? 'Chờ cửa sổ' : 'IN-FLIGHT', state: si === 3 ? 'active' : 'idle', accent: si === 3 ? 'teal' : 'cobalt' },
        { id: 'w_p5', key: 'PKT #5', sublabel: si < 3 ? 'Chờ cửa sổ' : 'IN-FLIGHT', state: si === 3 ? 'active' : 'idle', accent: si === 3 ? 'teal' : 'cobalt' },
      ].slice(0, m.winSize);
      var slotW = m.winSize >= 6 ? 124 : m.winSize === 5 ? 142 : 162;
      var gap = m.winSize >= 5 ? 14 : 20;
      var totalW = m.winSize * slotW + (m.winSize - 1) * gap;
      stage.track('window', {
        x: Math.max(40, Math.round((1120 - totalW) / 2)),
        y: 365,
        eyebrow: 'SLIDING WINDOW · ' + m.winSize + ' PKT · RTT ' + m.rttMs + 'ms',
        slots: m.winSize,
        slotW: slotW,
        slotH: 92,
        gap: gap,
        showLinks: true,
        tiles: allWinTiles,
      });

      stage.removeMissing(active);
    },
    phases: [
      { at: 0, focus: null, callouts: [{ targetId: 'client', label: '1. Client phát gói SYN (seq=1000)', accent: 'cobalt', place: 'top' }] },
      { at: 0.25, focus: null, callouts: [{ targetId: 'server', label: '2. Server hồi đáp SYN-ACK (ack=1001)', accent: 'orange', place: 'top' }] },
      { at: 0.50, focus: null, callouts: [{ targetId: 'nat', label: '3. ACK xác nhận → ESTABLISHED', accent: 'teal', place: 'top' }] },
      { at: 0.75, focus: null, callouts: [{ targetId: 'w_p2', label: '4. 3× Dup ACK → Gửi lại Pkt #2', accent: 'ember', place: 'bottom' }] },
    ],
  });
  window.__seek = function (p) { viz.setProgress(p); };
  window.__seek(0.05);
})();
</script>
</body>
</html>`;

  beats[0] = { ...beats[0], h5Html: html, h5TemplateId: 'tactile-2d-stage' };
  return {
    title: 'Bắt tay 3 bước TCP & Fast Retransmit: Client · Router NAT · Server',
    subtitle: '2D ĐỘNG · MẠNG MÁY TÍNH & GIAO THỨC TCP/IP',
    recommendedEngine: 'TactileViz.assemble',
    beats,
    sharedStageHtml: html,
    usages: [],
    usedCuratedShowcase: true,
  };
}

export function buildCuratedOsi7LayerFlowShowcase(speechRate: number): SingleStageSimulationOutput {
  const chapters: SimulationChapterPlan[] = [
    {
      id: 'sim_ch_1',
      title: '1. Tầng Ứng dụng đến Phiên (L7–L5): Khởi tạo Data',
      narration:
        'Dữ liệu người dùng được tạo ở tầng Ứng dụng, mã hóa và nén tại tầng Trình diễn rồi thiết lập phiên kết nối ở tầng Phiên, hình thành khối dữ liệu gốc Data.',
      focusConcept: 'Tầng 7–5 khởi tạo, mã hóa TLS và mở phiên tạo khối DATA',
      calloutLabel: 'L7–L5 · Data gốc',
      telemetry: 'TẦNG 7–5 · PDU = DATA',
    },
    {
      id: 'sim_ch_2',
      title: '2. Tầng Giao vận (L4): Đóng gói TCP Segment',
      narration:
        'Xuống tầng Giao vận, khối dữ liệu được gắn thêm phần đầu TCP hai mươi byte chứa số hiệu cổng nguồn và cổng đích bốn bốn ba, biến đổi thành TCP Segment tin cậy.',
      focusConcept: 'Tầng 4 gắn TCP Header (+20B) tạo TCP Segment',
      calloutLabel: 'L4 · +20B TCP Header',
      telemetry: 'TẦNG 4 · TCP SEGMENT',
    },
    {
      id: 'sim_ch_3',
      title: '3. Tầng Mạng (L3): Bọc IP Header thành IP Packet',
      narration:
        'Tại tầng Mạng, hệ thống bọc thêm phần đầu IP hai mươi byte mang địa chỉ IP nguồn và IP đích để các bộ định tuyến Router dẫn đường xuyên mạng, tạo thành IP Packet.',
      focusConcept: 'Tầng 3 gắn IP Header (+20B) tạo IP Packet',
      calloutLabel: 'L3 · +20B IP Header',
      telemetry: 'TẦNG 3 · IP PACKET',
    },
    {
      id: 'sim_ch_4',
      title: '4. Tầng Liên kết dữ liệu (L2): Đóng khung Ethernet Frame',
      narration:
        'Tầng Liên kết dữ liệu gắn địa chỉ vật lý MAC mười bốn byte ở đầu và mã kiểm tra lỗi FCS bốn byte ở đuôi, đóng gói toàn bộ thành khung truyền Ethernet Frame.',
      focusConcept: 'Tầng 2 bọc MAC (+14B) và đuôi FCS (+4B) tạo Frame',
      calloutLabel: 'L2 · MAC + FCS Frame',
      telemetry: 'TẦNG 2 · ETHERNET FRAME',
    },
    {
      id: 'sim_ch_5',
      title: '5. Tầng Vật lý (L1): Truyền chuỗi bit 0 và 1',
      narration:
        'Cuối cùng ở tầng Vật lý, toàn bộ khung Ethernet Frame được chuyển đổi thành dòng xung vuông chuỗi bit không và một, truyền đi trên cáp quang hoặc cáp mạng Ethernet.',
      focusConcept: 'Tầng 1 điều chế Frame thành sóng chuỗi bit 0/1 trên dây dẫn',
      calloutLabel: 'L1 · Dòng Bit 0 / 1',
      telemetry: 'TẦNG 1 · BITSTREAM 0/1',
    },
  ];

  const beats = chaptersToBeats(chapters, speechRate, 'TactileViz.layerFlow');
  const html = `<!doctype html>
<html lang="vi">
<head><meta charset="utf-8" /></head>
<body>
<div class="h5-stage" data-archetype="frameless-canvas" data-shell="frameless-canvas">
  <div class="h5-header">
    <span class="h5-kicker">2D ĐỘNG · MẠNG MÁY TÍNH &amp; MÔ HÌNH OSI 7 TẦNG</span>
    <h1 class="h5-title">Mô hình OSI 7 tầng &amp; Quá trình Đóng gói Dữ liệu (Encapsulation)</h1>
  </div>
  <div class="h5-body">
    <div class="st-canvas" id="sim" style="min-height:310px"></div>
    <div class="st-caption">Quan sát dòng dữ liệu trượt qua từng tầng L7 → L1: mỗi tầng mô tả rõ chức năng, gắn thêm đúng lớp Header [TCP] → [IP] → [MAC/FCS] và phát sóng bit 0/1.</div>
  </div>
</div>
<script>
(function () {
  var LAYERS = [
    { id: 'l7', badge: 'L7', name: '7. Ứng dụng (Application)', protocol: 'HTTP / DNS', role: 'Giao tiếp ứng dụng & tạo yêu cầu dữ liệu gốc', accent: 'cobalt' },
    { id: 'l6', badge: 'L6', name: '6. Trình diễn (Presentation)', protocol: 'TLS · Nén', role: 'Chuẩn hóa định dạng, mã hóa bảo mật & nén', accent: 'violet' },
    { id: 'l5', badge: 'L5', name: '5. Phiên (Session)', protocol: 'Session ID', role: 'Thiết lập, duy trì & đồng bộ phiên làm việc', accent: 'violet' },
    { id: 'l4', badge: 'L4', name: '4. Giao vận (Transport)', protocol: 'TCP · :443', role: 'Phân đoạn, gắn cổng nguồn/đích & đảm bảo tin cậy', accent: 'teal' },
    { id: 'l3', badge: 'L3', name: '3. Mạng (Network)', protocol: 'IPv4 / IPv6', role: 'Gắn địa chỉ IP logic & chọn đường qua Router', accent: 'orange' },
    { id: 'l2', badge: 'L2', name: '2. Liên kết dữ liệu (Data Link)', protocol: 'MAC + FCS', role: 'Đóng khung Ethernet, địa chỉ MAC & kiểm lỗi CRC', accent: 'amber' },
    { id: 'l1', badge: 'L1', name: '1. Vật lý (Physical)', protocol: 'Bit 0 / 1', role: 'Chuyển khung thành xung điện / ánh sáng cáp quang', accent: 'emerald' },
  ];

  var ENCAP_STEPS = [
    {
      activeLayers: ['l7', 'l6', 'l5'],
      focusLayer: 'l7',
      packetTag: 'DATA',
      pduName: 'Data (Dữ liệu gốc)',
      headerTag: '0 Byte Header',
      title: 'Tầng 7–5: Khởi tạo, mã hóa & mở phiên',
      description: 'Trình duyệt tạo yêu cầu HTTP GET ở tầng 7, mã hóa TLS ở tầng 6 và gắn phiên làm việc ở tầng 5 tạo thành khối Data chuẩn.',
      pduBlocks: [
        { tag: 'DATA', detail: 'HTTP GET /index (1442B)', accent: 'cobalt', highlight: true },
      ],
      signalActive: false,
      accent: 'cobalt',
      telemetry: [
        { label: 'TẦNG OSI', value: 'L7 → L5' },
        { label: 'ĐƠN VỊ PDU', value: 'Data' },
        { label: 'HEADER THÊM', value: '0 Byte' },
      ],
    },
    {
      activeLayers: ['l4'],
      focusLayer: 'l4',
      packetTag: 'SEG',
      pduName: 'TCP Segment',
      headerTag: '+20B TCP Header',
      title: 'Tầng 4 Giao vận: Gắn TCP Header (+20B)',
      description: 'Chia nhỏ dữ liệu và gắn phần đầu TCP chứa Port nguồn 54321, Port đích 443 cùng số thứ tự SEQ để truyền tin cậy không mất gói.',
      pduBlocks: [
        { tag: 'TCP', detail: '+20B · :443', accent: 'teal', highlight: true },
        { tag: 'DATA', detail: 'Payload 1442B', accent: 'cobalt' },
      ],
      signalActive: false,
      accent: 'teal',
      telemetry: [
        { label: 'TẦNG OSI', value: 'L4 Giao vận' },
        { label: 'ĐƠN VỊ PDU', value: 'TCP Segment' },
        { label: 'HEADER THÊM', value: '+20B TCP' },
      ],
    },
    {
      activeLayers: ['l3'],
      focusLayer: 'l3',
      packetTag: 'PKT',
      pduName: 'IP Packet',
      headerTag: '+20B IP Header',
      title: 'Tầng 3 Mạng: Bọc IP Header (+20B)',
      description: 'Gắn địa chỉ IP nguồn 10.0.1.5 và IP đích 93.184.216.34 để các bộ định tuyến Router tìm đường đi tối ưu qua mạng Internet.',
      pduBlocks: [
        { tag: 'IP', detail: '+20B · Src/Dst', accent: 'orange', highlight: true },
        { tag: 'TCP', detail: '20B', accent: 'teal' },
        { tag: 'DATA', detail: 'Payload', accent: 'cobalt' },
      ],
      signalActive: false,
      accent: 'orange',
      telemetry: [
        { label: 'TẦNG OSI', value: 'L3 Mạng' },
        { label: 'ĐƠN VỊ PDU', value: 'IP Packet' },
        { label: 'HEADER THÊM', value: '+20B IP' },
      ],
    },
    {
      activeLayers: ['l2'],
      focusLayer: 'l2',
      packetTag: 'FRAME',
      pduName: 'Ethernet Frame',
      headerTag: '+14B MAC · +4B FCS',
      title: 'Tầng 2 Liên kết: Bọc MAC & đuôi kiểm lỗi FCS',
      description: 'Gắn địa chỉ vật lý MAC 14 Byte ở đầu khung cho chặng kế tiếp và mã kiểm tra lỗi CRC/FCS 4 Byte ở cuối tạo Ethernet Frame.',
      pduBlocks: [
        { tag: 'MAC', detail: '+14B', accent: 'amber', highlight: true },
        { tag: 'IP', detail: '20B', accent: 'orange' },
        { tag: 'TCP', detail: '20B', accent: 'teal' },
        { tag: 'DATA', detail: 'Payload', accent: 'cobalt' },
        { tag: 'FCS', detail: '+4B CRC', accent: 'rose', highlight: true },
      ],
      signalActive: false,
      accent: 'amber',
      telemetry: [
        { label: 'TẦNG OSI', value: 'L2 Liên kết' },
        { label: 'ĐƠN VỊ PDU', value: 'Ethernet Frame' },
        { label: 'TỔNG HEADER', value: '+58 Byte' },
      ],
    },
    {
      activeLayers: ['l1'],
      focusLayer: 'l1',
      packetTag: '0101',
      pduName: 'Chuỗi Bit 0 & 1 (Physical)',
      headerTag: 'Tín hiệu Quang / Điện',
      title: 'Tầng 1 Vật lý: Phát chuỗi Bit 0/1 lên cáp',
      description: 'Card mạng chuyển toàn bộ khung Ethernet Frame thành dòng xung vuông nhị phân 0 và 1 truyền đi qua cáp quang, cáp đồng hoặc Wi-Fi.',
      pduBlocks: [
        { tag: 'MAC', detail: '14B', accent: 'amber' },
        { tag: 'IP', detail: '20B', accent: 'orange' },
        { tag: 'TCP', detail: '20B', accent: 'teal' },
        { tag: 'DATA', detail: 'Payload', accent: 'cobalt' },
        { tag: 'FCS', detail: '4B', accent: 'rose' },
      ],
      signalActive: true,
      signalLabel: 'ĐANG PHÁT TÍN HIỆU BIT 0 & 1 TRÊN CÁP VẬT LÝ (1 Gbps)',
      accent: 'emerald',
      telemetry: [
        { label: 'TẦNG OSI', value: 'L1 Vật lý' },
        { label: 'ĐƠN VỊ PDU', value: 'Bit 0 / 1' },
        { label: 'TRẠNG THÁI', value: 'Đang truyền ▸' },
      ],
    },
  ];

  var DECAP_STEPS = [
    {
      activeLayers: ['l1'],
      focusLayer: 'l1',
      packetTag: '0101',
      pduName: 'Thu nhận Bit 0 & 1',
      headerTag: 'Nhận tín hiệu cáp',
      title: 'Bên nhận L1: Thu sóng Bit 0/1 từ đường truyền',
      description: 'Card mạng máy chủ nhận chuỗi xung quang/điện từ cáp vật lý và khôi phục lại luồng nhị phân đẩy ngược lên tầng Liên kết.',
      pduBlocks: ENCAP_STEPS[4].pduBlocks,
      signalActive: true,
      signalLabel: 'ĐANG THU TÍN HIỆU BIT 0 & 1 TỪ CÁP VẬT LÝ',
      accent: 'emerald',
    },
    {
      activeLayers: ['l2'],
      focusLayer: 'l2',
      packetTag: 'FRAME',
      pduName: 'Kiểm tra & Gỡ MAC / FCS',
      headerTag: '-14B MAC · -4B FCS',
      title: 'Bên nhận L2: Kiểm tra CRC & bóc khung MAC',
      description: 'Kiểm tra mã FCS xem khung có bị lỗi bit không; nếu hợp lệ, bóc bỏ MAC Header & FCS rồi chuyển IP Packet lên tầng 3.',
      pduBlocks: [
        { tag: 'IP', detail: '20B', accent: 'orange', highlight: true },
        { tag: 'TCP', detail: '20B', accent: 'teal' },
        { tag: 'DATA', detail: 'Payload', accent: 'cobalt' },
      ],
      signalActive: false,
      accent: 'amber',
    },
    {
      activeLayers: ['l3'],
      focusLayer: 'l3',
      packetTag: 'PKT',
      pduName: 'Gỡ IP Header',
      headerTag: '-20B IP Header',
      title: 'Bên nhận L3: Kiểm tra IP đích & gỡ IP Header',
      description: 'Xác nhận địa chỉ IP đích khớp chính xác với máy chủ, sau đó gỡ bỏ lớp bọc IP Header để lộ TCP Segment chuyển lên tầng 4.',
      pduBlocks: [
        { tag: 'TCP', detail: '20B · :443', accent: 'teal', highlight: true },
        { tag: 'DATA', detail: 'Payload', accent: 'cobalt' },
      ],
      signalActive: false,
      accent: 'orange',
    },
    {
      activeLayers: ['l4'],
      focusLayer: 'l4',
      packetTag: 'SEG',
      pduName: 'Gỡ TCP Header',
      headerTag: '-20B TCP Header',
      title: 'Bên nhận L4: Định vị cổng :443 & bóc TCP Header',
      description: 'Sắp xếp lại đúng thứ tự gói tin, kiểm tra số cổng đích 443 và bóc bỏ phần đầu TCP để giao dữ liệu gốc lên tầng ứng dụng.',
      pduBlocks: [
        { tag: 'DATA', detail: 'HTTP GET /index', accent: 'cobalt', highlight: true },
      ],
      signalActive: false,
      accent: 'teal',
    },
    {
      activeLayers: ['l7', 'l6', 'l5'],
      focusLayer: 'l7',
      packetTag: 'DATA',
      pduName: 'Dữ liệu HTTP hoàn chỉnh',
      headerTag: 'Giải mã TLS ✓',
      title: 'Bên nhận L5–L7: Giải mã TLS & hiển thị trang Web',
      description: 'Khôi phục phiên ở tầng 5, giải mã bảo mật TLS ở tầng 6 và bàn giao trọn vẹn yêu cầu HTTP GET cho máy chủ Web ở tầng 7.',
      pduBlocks: [
        { tag: 'DATA', detail: 'HTTP 200 OK ✓', accent: 'cobalt', highlight: true },
      ],
      signalActive: false,
      accent: 'cobalt',
    },
  ];

  var viz = TactileViz.layerFlow('#sim', {
    title: 'OSI 7 Layers · Live Encapsulation Flow',
    layers: LAYERS,
    steps: ENCAP_STEPS,
    variants: [
      { name: 'encap', label: 'Đóng gói (Bên gửi L7 → L1)', direction: 'down', steps: ENCAP_STEPS },
      { name: 'decap', label: 'Giải gói (Bên nhận L1 → L7)', direction: 'up', steps: DECAP_STEPS },
    ],
  });
  window.__seek = function (p) { viz.setProgress(p); };
  window.__seek(0.05);
})();
</script>
</body>
</html>`;

  beats[0] = { ...beats[0], h5Html: html, h5TemplateId: 'tactile-layer-flow' };
  return {
    title: 'Mô hình OSI 7 tầng & Quá trình Đóng gói Dữ liệu (Encapsulation)',
    subtitle: '2D ĐỘNG · MẠNG MÁY TÍNH & MÔ HÌNH OSI 7 TẦNG',
    recommendedEngine: 'TactileViz.layerFlow',
    beats,
    sharedStageHtml: html,
    usages: [],
    usedCuratedShowcase: true,
  };
}

function buildCuratedOsi7Cyber3DShowcase(speechRate: number): SingleStageSimulationOutput {
  const chapters: SimulationChapterPlan[] = [
    {
      id: 'sim_ch_1',
      title: '1. Tầng 7–5 (Ứng dụng · Trình diễn · Phiên): Tạo dữ liệu',
      narration:
        'Tại ba tầng trên cùng gồm Ứng dụng, Trình diễn và Phiên, yêu cầu HTTP của người dùng được mã hóa chuẩn TLS, nén dữ liệu và thiết lập phiên làm việc trước khi chuyển xuống tầng Giao vận.',
      focusConcept: 'Tầng 7–5 sinh khối dữ liệu ứng dụng DATA',
      calloutLabel: 'L7–L5 · HTTP DATA',
      telemetry: 'TẦNG 7–5 · PDU = DATA',
    },
    {
      id: 'sim_ch_2',
      title: '2. Tầng 4 Giao vận (Transport): Đóng gói TCP Segment',
      narration:
        'Tầng Giao vận chia nhỏ dữ liệu và gắn phần đầu TCP chứa cổng nguồn và cổng đích bốn bốn ba, biến dữ liệu thành TCP Segment bảo đảm truyền tin cậy không mất gói.',
      focusConcept: 'Gắn TCP Header (Port 443) tạo TCP Segment',
      calloutLabel: 'L4 · +TCP Header',
      telemetry: 'TẦNG 4 · PDU = SEGMENT',
    },
    {
      id: 'sim_ch_3',
      title: '3. Tầng 3 Mạng (Network): Gắn IP Header định tuyến',
      narration:
        'Xuống tầng Mạng, hệ thống bọc thêm địa chỉ IP nguồn và IP đích tạo thành gói tin IP Packet giúp các bộ định tuyến Router trên toàn cầu tìm đường đi tối ưu.',
      focusConcept: 'Gắn IP Header định tuyến tạo IP Packet',
      calloutLabel: 'L3 · +IP Header',
      telemetry: 'TẦNG 3 · PDU = PACKET',
    },
    {
      id: 'sim_ch_4',
      title: '4. Tầng 2–1 (Liên kết & Vật lý): Đóng khung MAC & Phát bit 0/1',
      narration:
        'Cuối cùng, tầng Liên kết dữ liệu bọc thêm địa chỉ MAC cùng mã kiểm lỗi FCS thành Ethernet Frame, rồi tầng Vật lý mã hóa thành chuỗi bit không và một phát lên cáp quang hoặc sóng vô tuyến.',
      focusConcept: 'Đóng khung Ethernet Frame và truyền chuỗi bit 0101',
      calloutLabel: 'L2–L1 · Frame → Bits 0/1',
      telemetry: 'TẦNG 2–1 · FRAME → BITS',
    },
  ];

  const beats = chaptersToBeats(chapters, speechRate, 'Cyber3DViz.assemble');
  const html = `<!doctype html>
<html lang="vi">
<head><meta charset="utf-8" /></head>
<body>
<div class="h5-stage" data-archetype="frameless-canvas" data-shell="frameless-canvas">
  <div class="h5-header">
    <span class="h5-kicker">CYBER 3D · MẠNG MÁY TÍNH &amp; MÔ HÌNH OSI 7 TẦNG</span>
    <h1 class="h5-title">Mô hình OSI 7 tầng &amp; Quá trình Đóng gói Dữ liệu (Encapsulation)</h1>
  </div>
  <div class="h5-body">
    <div class="st-canvas" id="sim" style="min-height:310px"></div>
    <div class="st-caption">Kéo xoay 360° 7 lớp kính mạng OSI: quan sát gói tin bọc thêm từng lớp Header [TCP] → [IP] → [MAC/ETH] → [Bits 0101] khi đi từ tầng 7 xuống tầng 1.</div>
  </div>
</div>
<script>
(function () {
  var LAYERS = [
    { num: 7, id: 'l7', name: 'L7 · Ứng dụng', sub: 'HTTP / DNS / DATA', badge: 'L7', accent: 'cobalt', icon: 'cloud', pdu: 'DATA' },
    { num: 6, id: 'l6', name: 'L6 · Trình diễn', sub: 'TLS · Mã hóa · Nén', badge: 'L6', accent: 'violet', icon: 'lock', pdu: 'DATA' },
    { num: 5, id: 'l5', name: 'L5 · Phiên', sub: 'Quản lý phiên kết nối', badge: 'L5', accent: 'violet', icon: 'cpu', pdu: 'DATA' },
    { num: 4, id: 'l4', name: 'L4 · Giao vận', sub: 'TCP / UDP · Port :443', badge: 'L4', accent: 'teal', icon: 'router', pdu: 'SEGMENT' },
    { num: 3, id: 'l3', name: 'L3 · Mạng', sub: 'IPv4 / IPv6 · Định tuyến', badge: 'L3', accent: 'orange', icon: 'router', pdu: 'PACKET' },
    { num: 2, id: 'l2', name: 'L2 · Liên kết DL', sub: 'MAC · Ethernet · FCS', badge: 'L2', accent: 'amber', icon: 'server', pdu: 'FRAME' },
    { num: 1, id: 'l1', name: 'L1 · Vật lý', sub: 'Cáp quang · Bit 0101', badge: 'L1', accent: 'rose', icon: 'bolt', pdu: 'BITS 0/1' },
  ];

  var viz = Cyber3DViz.assemble('#sim', {
    title: 'Cyber3D · OSI 7-Layer Encapsulation',
    cameraMode: 'perspective',
    fov: 30,
    floorY: -1.45,
    floorRadius: 5.4,
    cameras: {
      hero: { position: [5.8, 3.6, 8.8], target: [0.3, 0.25, 0.2], zoom: 0.96 },
      upper: { position: [4.8, 4.4, 7.2], target: [-0.6, 1.15, -0.3], zoom: 1.04 },
      mid: { position: [5.4, 2.8, 7.6], target: [-0.2, 0.2, 0.1], zoom: 1.02 },
      lower: { position: [5.2, 2.4, 7.8], target: [0.4, -0.55, 0.5], zoom: 1.02 },
    },
    variants: [
      { name: 'encap', label: 'Đóng gói (L7 → L1)', defaults: {} },
      { name: 'decap', label: 'Giải gói (L1 → L7)', defaults: {} },
    ],
    getTelemetry: function (_params, variant, p) {
      var isDecap = variant === 'decap';
      var starts = window.__SIM_PHASE_STARTS__ || [0, 0.25, 0.5, 0.75];
      var si = p >= starts[3] ? 3 : p >= starts[2] ? 2 : p >= starts[1] ? 1 : 0;
      var pdus = isDecap ? ['BITS → FRAME', 'IP PACKET', 'TCP SEGMENT', 'HTTP DATA'] : ['HTTP DATA', 'TCP SEGMENT', 'IP PACKET', 'FRAME → BITS'];
      var lvls = isDecap ? ['L1 → L2', 'L3 MẠNG', 'L4 GIAO VẬN', 'L5 → L7'] : ['L7 → L5', 'L4 GIAO VẬN', 'L3 MẠNG', 'L2 → L1'];
      return [
        { label: 'CHIỀU', value: isDecap ? 'GIẢI GÓI' : 'ĐÓNG GÓI' },
        { label: 'TẦNG', value: lvls[si] },
        { label: 'ĐƠN VỊ PDU', value: pdus[si] },
      ];
    },
    build: function (ctx) {
      var stage = ctx.stage, Cyber = ctx.Cyber;
      var xStack = -1.65;
      var zStack = -0.35;
      var tiles = [];

      // 7 ultra-thin translucent holographic glass layers stacked vertically (ZERO building rooms!)
      LAYERS.forEach(function (L, idx) {
        var y = 1.65 - idx * 0.46;
        var tile = Cyber.glassTile({
          icon: L.icon,
          label: L.name,
          sublabel: L.sub,
          badge: L.badge,
          accent: L.accent,
          w: 3.1,
          d: 1.48,
          h: 0.08,
        });
        tile.group.position.set(xStack, y, zStack);
        stage.registerPart(L.id, tile.group, { label: L.name });
        tiles.push({ def: L, tile: tile, y: y });
      });

      // Vertical luminous encapsulation conduit running beside the 7 glass layers
      var flowTopMid = Cyber.dataLink({
        from: [xStack + 1.68, 1.65, zStack],
        to: [xStack + 1.68, 0.27, zStack],
        arcY: 0.0,
        arcZ: 0.55,
        packetLabel: 'DATA → SEG',
        accent: 'teal',
        packetCount: 2,
        phaseOffset: 0.15,
      });
      var flowMidBot = Cyber.dataLink({
        from: [xStack + 1.68, 0.27, zStack],
        to: [xStack + 1.68, -1.11, zStack],
        arcY: 0.0,
        arcZ: 0.55,
        packetLabel: 'PKT → BITS',
        accent: 'orange',
        packetCount: 2,
        phaseOffset: 0.55,
      });
      stage.root.add(flowTopMid.group, flowMidBot.group);

      // Right-side PDU Header Encapsulation Inspector Rail (clearly separated from Layer 1!)
      var pduRail = Cyber.dataSlotRail({
        slots: 4,
        labelLeft: 'HEADER BỌC NGOÀI',
        labelRight: 'TẢI DỮ LIỆU GỐC',
        slotW: 0.9,
        slotD: 0.84,
        gap: 0.15,
        accent: 'cobalt',
      });
      pduRail.group.position.set(2.95, -1.05, 0.85);
      pduRail.group.rotation.y = -0.22;
      stage.registerPart('pdu', pduRail.group, { label: 'Cấu trúc gói tin PDU' });

      var kpi = Cyber.metricCard3D({ label: 'Đơn vị dữ liệu', value: 'DATA', sub: 'L7–L5 Application', accent: 'cobalt', w: 1.85, h: 0.96 });
      kpi.group.position.set(2.75, 0.85, -0.55);
      kpi.group.rotation.y = -0.35;
      stage.registerPart('kpi', kpi.group, { label: 'PDU hiện tại' });

      return {
        onSeek: function (p, t, _params, variant) {
          var isDecap = variant === 'decap';
          var starts = window.__SIM_PHASE_STARTS__ || [0, 0.25, 0.5, 0.75];
          var si = p >= starts[3] ? 3 : p >= starts[2] ? 2 : p >= starts[1] ? 1 : 0;
          var eff = isDecap ? 3 - si : si;

          tiles.forEach(function (item, idx) {
            var act =
              (eff === 0 && idx <= 2) ||
              (eff === 1 && idx === 3) ||
              (eff === 2 && idx === 4) ||
              (eff === 3 && idx >= 5);
            item.tile.setState({ active: act, dim: !act, accent: item.def.accent });
          });

          flowTopMid.setFlow(t, {
            active: eff <= 1,
            reverse: isDecap,
            speed: 0.75,
            accent: eff === 0 ? 'cobalt' : 'teal',
            packetLabel: isDecap ? 'SEG → DATA' : 'HTTP DATA',
          });
          flowMidBot.setFlow(t, {
            active: eff >= 2,
            reverse: isDecap,
            speed: 0.78,
            accent: eff === 2 ? 'orange' : 'rose',
            packetLabel: isDecap ? 'BITS → PKT' : (eff === 2 ? 'IP PACKET' : 'ETH FRAME'),
          });

          var pduMeta = [
            { val: 'DATA', sub: 'L7–L5 · Payload gốc', acc: 'cobalt', slots: [{ key: 'DATA', sub: 'HTTP GET', accent: 'cobalt', state: 'active' }] },
            { val: 'SEGMENT', sub: 'L4 · +TCP Port :443', acc: 'teal', slots: [{ key: 'TCP', sub: 'Port 443', accent: 'teal', state: 'promoted' }, { key: 'DATA', sub: 'Payload', accent: 'cobalt', state: 'idle' }] },
            { val: 'PACKET', sub: 'L3 · +IP Src/Dst', acc: 'orange', slots: [{ key: 'IP', sub: '10.0.1.5', accent: 'orange', state: 'promoted' }, { key: 'TCP', sub: 'Header', accent: 'teal', state: 'idle' }, { key: 'DATA', sub: 'Payload', accent: 'cobalt', state: 'idle' }] },
            { val: 'FRAME', sub: 'L2–L1 · +MAC → 0101', acc: 'rose', slots: [{ key: 'ETH', sub: 'MAC+FCS', accent: 'rose', state: 'promoted' }, { key: 'IP', sub: 'Packet', accent: 'orange', state: 'idle' }, { key: 'TCP', sub: 'Seg', accent: 'teal', state: 'idle' }, { key: 'DATA', sub: '0101...', accent: 'cobalt', state: 'idle' }] },
          ][eff];

          kpi.setMetric(pduMeta.val, pduMeta.sub, pduMeta.acc);
          pduRail.setState({ activeSlots: 4, entries: pduMeta.slots, hopProgress: 0.12 });
        },
      };
    },
    phases: [
      { at: 0, camera: 'upper', callouts: [{ partId: 'l7', label: '1. Tầng 7–5 tạo dữ liệu HTTP DATA', accent: 'cobalt' }] },
      { at: 0.25, camera: 'mid', callouts: [{ partId: 'l4', label: '2. Tầng 4 gắn TCP Header → Segment', accent: 'teal' }] },
      { at: 0.50, camera: 'hero', callouts: [{ partId: 'l3', label: '3. Tầng 3 gắn địa chỉ IP → Packet', accent: 'orange' }] },
      { at: 0.75, camera: 'lower', callouts: [{ partId: 'pdu', label: '4. Tầng 2–1 bọc MAC Frame → Bit 0/1', accent: 'rose' }] },
    ],
  });
  window.__seek = function (p) { viz.setProgress(p); };
  window.__seek(0.05);
})();
</script>
</body>
</html>`;

  beats[0] = { ...beats[0], h5Html: html, h5TemplateId: 'cyber3d-stage' };
  return {
    title: 'Mô hình OSI 7 tầng & Quá trình Đóng gói Dữ liệu (Encapsulation)',
    subtitle: 'CYBER 3D · MẠNG MÁY TÍNH & MÔ HÌNH OSI 7 TẦNG',
    recommendedEngine: 'Cyber3DViz.assemble',
    beats,
    sharedStageHtml: html,
    usages: [],
    usedCuratedShowcase: true,
  };
}

function buildCuratedLruTactileShowcase(speechRate: number): SingleStageSimulationOutput {
  const chapters: SimulationChapterPlan[] = [
    {
      id: 'sim_ch_1',
      title: '1. Kiến trúc kép HashMap + Thanh trượt Recency Rail',
      narration:
        'Bộ nhớ đệm LRU Cache đạt độ phức tạp O một nhờ kết hợp hai cấu trúc: bảng băm HashMap ở trên để tra cứu tức thì, và danh sách liên kết đôi ở dưới sắp xếp thứ tự mới dùng đến cũ nhất.',
      focusConcept: 'Chèn khóa đầu tiên vào thanh ray MRU',
      calloutLabel: 'PUT A · MISS',
      telemetry: 'O(1) LOOKUP · CAPACITY 4',
    },
    {
      id: 'sim_ch_2',
      title: '2. Nạp đầy 4 ô nhớ (A, B, C, D)',
      narration:
        'Khi lần lượt nạp thêm các khóa B, C và D, mỗi khóa mới đặt vào ô số một bên trái là vị trí mới nhất, đẩy khóa A lùi dần về tận đuôi LRU ở ô số bốn.',
      focusConcept: 'Nạp đủ 4 khóa A, B, C, D — A lùi về đuôi LRU',
      calloutLabel: 'PUT D · MISS (4/4)',
      telemetry: '4/4 FULL · TAIL = A',
    },
    {
      id: 'sim_ch_3',
      title: '3. Truy cập HIT O(1): Đôn khóa B lên đầu MRU',
      narration:
        'Lệnh đọc khóa B khớp ngay trên bảng băm. Con trỏ nhảy thẳng tới ô chứa B, nhấc thẻ lên theo cung parabol về vị trí số một mà không cần duyệt cả danh sách.',
      focusConcept: 'GET B HIT: nhảy cung parabol lên ô 01',
      calloutLabel: 'GET B · HIT · O(1)',
      telemetry: 'CACHE HIT · O(1) PROMOTE',
    },
    {
      id: 'sim_ch_4',
      title: '4. Đầy bộ nhớ: Đẩy rớt khóa A cũ nhất (Evict)',
      narration:
        'Khi khóa mới E xuất hiện lúc bộ nhớ đã đầy bốn trên bốn, hệ thống chèn E vào ô đầu tiên và lập tức loại bỏ khóa A nằm ở đuôi cũ nhất để nhường chỗ.',
      focusConcept: 'PUT E EVICT: đẩy rớt khóa A khỏi rãnh LRU',
      calloutLabel: 'PUT E · EVICT A',
      telemetry: 'EVICT TAIL A · INSERT E',
    },
  ];

  const beats = chaptersToBeats(chapters, speechRate, 'Cyber3DViz.assemble');
  const html = `<!doctype html>
<html lang="vi">
<head><meta charset="utf-8" /></head>
<body>
<div class="h5-stage" data-archetype="frameless-canvas" data-shell="frameless-canvas">
  <div class="h5-header">
    <span class="h5-kicker">CYBER 3D · CẤU TRÚC DỮ LIỆU &amp; CODE-SYNC</span>
    <h1 class="h5-title">LRU Cache O(1): Bảng băm HashMap &amp; Thanh thẻ kính Recency Rail</h1>
  </div>
  <div class="h5-body">
    <div class="st-canvas" id="sim" style="min-height:310px"></div>
    <div class="st-caption">Kéo xoay 360° sân khấu 3D nhẹ: bảng băm HashMap O(1) kết nối thẻ kính Recency Rail nhảy cung parabol về MRU, đồng bộ từng dòng code.</div>
  </div>
</div>
<script>
(function () {
  var VALS = { A: 'v=10', B: 'v=20', C: 'v=30', D: 'v=40', E: 'v=50' };
  var viz = Cyber3DViz.assemble('#sim', {
    title: 'Cyber3D · LRU Cache O(1)',
    cameraMode: 'perspective',
    fov: 30,
    floorY: -0.45,
    floorRadius: 4.8,
    cameras: {
      hero: { position: [5.0, 5.2, 7.6], target: [0.1, 0.0, 0.15], zoom: 1.02 },
      hashmap: { position: [3.4, 5.4, 6.2], target: [0, 0.0, -0.9], zoom: 1.08 },
      rail: { position: [4.6, 4.6, 6.8], target: [0.1, 0.05, 0.9], zoom: 1.08 },
      evict: { position: [5.8, 4.4, 6.0], target: [0.85, 0.0, 0.85], zoom: 1.1 },
    },
    variants: [
      { name: 'cap4', label: 'Tiêu chuẩn (4 ô)', defaults: { capacity: 4 } },
      { name: 'cap3', label: 'Tải cao (3 ô)', defaults: { capacity: 3 } },
    ],
    controls: [
      { id: 'capacity', label: 'Dung lượng Cache', min: 3, max: 5, step: 1, unit: ' ô', defaultValue: 4 },
    ],
    codeLines: {
      title: 'LRUCache.ts · O(1)',
      lines: [
        'get(k): node = map.get(k) // O(1)',
        'moveToHead(node)          // HIT → MRU',
        'put(k,v): if (size==cap) evictTail()',
        'insertHead(newNode(k,v))  // MISS',
      ],
    },
    getTelemetry: function (params, _variant, p) {
      var cap = Math.max(3, Math.min(5, Math.round(Number((params && params.capacity) || 4))));
      var starts = window.__SIM_PHASE_STARTS__ || [0, 0.25, 0.5, 0.75];
      var si = p >= starts[3] ? 3 : p >= starts[2] ? 2 : p >= starts[1] ? 1 : 0;
      var ops = ['PUT A · MISS', 'PUT D · FULL', 'GET B · HIT', 'PUT E · EVICT'];
      return [
        { label: 'THAO TÁC', value: ops[si] },
        { label: 'ĐỘ PHỨC TẠP', value: 'O(1)' },
        { label: 'SỨC CHỨA', value: cap + ' ô' },
      ];
    },
    build: function (ctx) {
      var stage = ctx.stage, Cyber = ctx.Cyber;
      var yBase = -0.35;

      var mapZone = Cyber.layerZone({ label: 'HASHMAP INDEX · O(1) LOOKUP', w: 5.5, d: 1.55, accent: 'cobalt' });
      mapZone.group.position.set(0, yBase - 0.08, -1.25);
      stage.root.add(mapZone.group);

      var keyIds = ['A', 'B', 'C', 'D', 'E'];
      var keyTiles = {};
      var keyLinks = {};
      var rail = Cyber.dataSlotRail({ slots: 5, labelLeft: 'MRU (Mới nhất)', labelRight: 'LRU (Cũ nhất)', slotW: 0.94, slotD: 0.88, gap: 0.2, accent: 'teal' });
      rail.group.position.set(-0.15, yBase, 1.05);
      stage.registerPart('rail', rail.group, { label: 'Recency Rail' });

      keyIds.forEach(function (k, idx) {
        var x = (idx - 2) * 1.02;
        var tile = Cyber.glassTile({
          icon: 'cache', label: 'Key ' + k, sublabel: 'h(' + k + ') → ptr', accent: k === 'B' ? 'teal' : k === 'E' ? 'orange' : 'cobalt', w: 0.9, d: 0.92, h: 0.11,
        });
        tile.group.position.set(x, yBase, -1.25);
        stage.registerPart('key_' + k, tile.group, { label: 'HashMap[' + k + ']' });
        keyTiles[k] = tile;

        var sa = rail.getSlotAnchor(Math.min(4, idx === 4 ? 0 : idx));
        var lnk = Cyber.dataLink({
          from: [x, yBase + 0.14, -0.78],
          to: [-0.15 + sa[0], yBase + 0.18, 1.05 - 0.42],
          arcY: 0.78,
          packetLabel: k === 'B' ? 'GET B · HIT' : 'PUT ' + k,
          accent: k === 'B' ? 'teal' : k === 'E' ? 'orange' : 'cobalt',
          packetCount: 2,
        });
        stage.root.add(lnk.group);
        keyLinks[k] = lnk;
      });

      var mruAnchor = new ctx.THREE.Object3D();
      mruAnchor.position.set(-2.35, yBase + 0.55, 1.05);
      stage.registerPart('mru', mruAnchor);
      var evictAnchor = new ctx.THREE.Object3D();
      evictAnchor.position.set(2.35, yBase + 0.15, 1.15);
      stage.registerPart('evict', evictAnchor);

      return {
        onSeek: function (p, t, params) {
          var cap = Math.max(3, Math.min(5, Math.round(Number((params && params.capacity) || 4))));
          var starts = window.__SIM_PHASE_STARTS__ || [0, 0.25, 0.5, 0.75];
          var si = p >= starts[3] ? 3 : p >= starts[2] ? 2 : p >= starts[1] ? 1 : 0;
          var sStart = starts[si] || 0;
          var sEnd = si < 3 ? starts[si + 1] : 1;
          var local = Math.max(0, Math.min(1, (p - sStart) / Math.max(0.01, sEnd - sStart)));

          var states = [
            { order: ['A'], activeKey: 'A', accent: 'cobalt', status: 'MISS', evicted: null },
            { order: ['D', 'C', 'B', 'A'].slice(0, cap), activeKey: 'D', accent: 'cobalt', status: 'MISS', evicted: null },
            { order: ['B', 'D', 'C', 'A'].slice(0, cap), activeKey: 'B', accent: 'teal', status: 'HIT', evicted: null },
            { order: ['E', 'B', 'D', 'C'].slice(0, cap), activeKey: 'E', accent: 'orange', status: 'EVICT', evicted: cap <= 4 ? 'A' : null },
          ];
          var st = states[si];
          keyIds.forEach(function (k) {
            var isT = k === st.activeKey;
            keyTiles[k].setState({ active: isT, dim: !isT, accent: isT ? st.accent : 'cobalt', sublabel: isT ? st.status : 'O(1)' });
            keyLinks[k].setFlow(t, { active: isT, speed: 0.75, accent: st.accent, opacity: isT ? 0.92 : 0.12 });
          });

          rail.setState({
            activeSlots: cap,
            entries: st.order.map(function (k) {
              var isT = k === st.activeKey;
              return {
                key: k,
                sub: VALS[k],
                accent: isT ? st.accent : 'cobalt',
                state: isT ? (st.status === 'HIT' ? 'promoted' : 'active') : 'idle',
              };
            }),
            evicted: st.evicted ? { key: st.evicted, sub: 'EVICT ↘', accent: 'rose' } : null,
            hopProgress: st.status === 'HIT' ? Math.min(1, local * 1.6) : 0,
            evictedDrop: st.evicted ? Math.min(1, 0.35 + local * 0.65) : 0,
          });
        },
      };
    },
    phases: [
      { at: 0, camera: 'hashmap', codeLine: 3, codeNote: 'Chèn khóa A vào đầu MRU', callouts: [{ partId: 'key_A', label: '1. PUT A · Tra bảng băm O(1)', accent: 'cobalt' }] },
      { at: 0.25, camera: 'hero', codeLine: 3, codeNote: 'Đầy 4/4 ô · A lùi về đuôi LRU', callouts: [{ partId: 'rail', label: '2. Đầy 4/4 ô · A lùi về đuôi LRU', accent: 'cobalt' }] },
      { at: 0.50, camera: 'rail', codeLine: 1, codeNote: 'HIT B → nhảy thẳng đầu MRU', callouts: [{ partId: 'mru', label: '3. GET B HIT · Bay cung lên MRU', accent: 'teal' }] },
      { at: 0.75, camera: 'evict', codeLine: 2, codeNote: 'Đầy tải → đẩy rớt đuôi A', callouts: [{ partId: 'evict', label: '4. Chèn E · Loại bỏ thẻ A cũ nhất', accent: 'rose' }] },
    ],
  });
  window.__seek = function (p) { viz.setProgress(p); };
  window.__seek(0.05);
})();
</script>
</body>
</html>`;

  beats[0] = { ...beats[0], h5Html: html, h5TemplateId: 'cyber3d-stage' };
  return {
    title: 'LRU Cache O(1): Bảng băm HashMap & Thanh thẻ kính Recency Rail',
    subtitle: 'CYBER 3D · CẤU TRÚC DỮ LIỆU & CODE-SYNC',
    recommendedEngine: 'Cyber3DViz.assemble',
    beats,
    sharedStageHtml: html,
    usages: [],
    usedCuratedShowcase: true,
  };
}

function buildCuratedMultiAgentShowcase(speechRate: number): SingleStageSimulationOutput {
  const chapters: SimulationChapterPlan[] = [
    {
      id: 'sim_ch_1',
      title: '1. Orchestrator phân rã bài toán thành Pipeline song song',
      narration:
        'Bộ điều phối trung tâm Orchestrator tiếp nhận yêu cầu phức tạp, lập kế hoạch và tách gọn thành ba bản giao việc độc lập Brief A, Brief B và Brief C trên thanh hàng đợi song song.',
      focusConcept: 'Orchestrator phân rã yêu cầu thành 3 Brief độc lập',
      calloutLabel: 'Orchestrator phân việc',
      telemetry: '1 ORCHESTRATOR · 3 BRIEFS',
    },
    {
      id: 'sim_ch_2',
      title: '2. Phát xung điều phối đồng thời xuống 3 Worker Agent',
      narration:
        'Thay vì làm từng bước một, hệ thống bắn đồng thời ba xung điều phối dọc các dây cong tới ba tác tử chuyên trách W1, W2 và W3 trên thanh thực thi song song.',
      focusConcept: '3 Worker W1, W2, W3 chạy song song độc lập',
      calloutLabel: 'Chạy song song 3 Worker',
      telemetry: 'W1 3s · W2 5s · W3 4s',
    },
    {
      id: 'sim_ch_3',
      title: '3. Đồng bộ thời gian hoàn thành theo nhánh chậm nhất (5s)',
      narration:
        'Khi chạy song song, tổng thời gian chờ chỉ bị giới hạn bởi tác tử lâu nhất là năm giây thay vì cộng dồn mười hai giây như chạy tuần tự, tăng tốc gấp hai phẩy bốn lần.',
      focusConcept: 'Thời gian song song max(3,5,4) = 5s vs Tuần tự 12s',
      calloutLabel: 'Tăng tốc 2.4× (5s vs 12s)',
      telemetry: 'SONG SONG 5s · TĂNG TỐC 2.4×',
    },
    {
      id: 'sim_ch_4',
      title: '4. Hợp nhất ngữ cảnh (Merge) thành Câu trả lời cuối',
      narration:
        'Cuối cùng, chặng Merge thu gom toàn bộ kết quả đã kiểm chứng từ cả ba Worker, khử trùng lặp và tổng hợp thành câu trả lời cuối cùng hoàn chỉnh gửi cho người dùng.',
      focusConcept: 'Merge hội tụ 3 luồng về Final Answer',
      calloutLabel: 'Hội tụ Final Answer',
      telemetry: 'TRẠNG THÁI · HOÀN TẤT',
    },
  ];

  const beats = chaptersToBeats(chapters, speechRate, 'Cyber3DViz.assemble');
  const html = `<!doctype html>
<html lang="vi">
<head><meta charset="utf-8" /></head>
<body>
<div class="h5-stage" data-archetype="frameless-canvas" data-shell="frameless-canvas">
  <div class="h5-header">
    <span class="h5-kicker">CYBER 3D · KIẾN TRÚC AI &amp; HỆ THỐNG ĐA TÁC TỬ</span>
    <h1 class="h5-title">Điều phối Đa Tác tử AI (Multi-Agent Isometric 3D)</h1>
  </div>
  <div class="h5-body">
    <div class="st-canvas" id="sim" style="min-height:310px"></div>
    <div class="st-caption">Kéo xoay 360° kiến trúc Multi-Agent: Orchestrator phân nhánh 3 gói Brief song song qua Worker Pool và hợp nhất tại Merge Hub (2.4×).</div>
  </div>
</div>
<script>
(function () {
  function simModel(params, variant) {
    var isSeq = variant === 'sequential';
    var w2Sec = Math.max(3, Math.min(9, Math.round(Number((params && params.taskSec) || 5))));
    var seqSec = 3 + w2Sec + 4;
    var parSec = Math.max(3, w2Sec, 4);
    var speedup = isSeq ? 1.0 : Number((seqSec / parSec).toFixed(2));
    return {
      isSeq: isSeq,
      w2Sec: w2Sec,
      seqSec: seqSec,
      parSec: parSec,
      activeSec: isSeq ? seqSec : parSec,
      speedupLabel: speedup.toFixed(1) + '×',
    };
  }

  var viz = Cyber3DViz.assemble('#sim', {
    title: 'Cyber3D · Multi-Agent Orchestration',
    cameraMode: 'perspective',
    fov: 30,
    floorY: -0.45,
    floorRadius: 5.2,
    cameras: {
      hero: { position: [5.4, 5.4, 8.2], target: [0, 0.0, 0.0], zoom: 1.0 },
      orch: { position: [-3.8, 4.8, 6.4], target: [-2.4, 0.0, 0.0], zoom: 1.12 },
      workers: { position: [3.2, 5.6, 7.2], target: [0.0, 0.0, 0.0], zoom: 1.06 },
      merge: { position: [5.2, 4.6, 6.4], target: [2.2, 0.0, 0.0], zoom: 1.1 },
    },
    variants: [
      { name: 'parallel', label: 'Song song (Parallel)', defaults: {} },
      { name: 'sequential', label: 'Tuần tự (Sequential)', defaults: {} },
    ],
    controls: [
      { id: 'taskSec', label: 'Tải Worker W2', min: 3, max: 9, step: 1, unit: ' s', defaultValue: 5 },
    ],
    getTelemetry: function (params, variant, p) {
      var m = simModel(params, variant);
      var starts = window.__SIM_PHASE_STARTS__ || [0, 0.25, 0.5, 0.75];
      var si = p >= starts[3] ? 3 : p >= starts[2] ? 2 : p >= starts[1] ? 1 : 0;
      var phases = ['PHÂN RÃ', 'PHÁT BRIEF', m.isSeq ? 'CHẠY TUẦN TỰ' : 'CHẠY SONG SONG', 'HỢP NHẤT'];
      return [
        { label: 'GIAI ĐOẠN', value: phases[si] },
        { label: 'THỜI GIAN', value: m.activeSec.toFixed(1) + 's' },
        { label: 'HIỆU SUẤT', value: m.speedupLabel },
      ];
    },
    build: function (ctx) {
      var stage = ctx.stage, Cyber = ctx.Cyber;
      var yBase = -0.32;

      var poolZone = Cyber.layerZone({ label: 'WORKER POOL · PARALLEL AGENTS', w: 2.35, d: 5.1, accent: 'teal' });
      poolZone.group.position.set(0, yBase - 0.08, 0);
      stage.root.add(poolZone.group);

      var orch = Cyber.glassTile({
        icon: 'brain', label: 'Orchestrator', sublabel: 'Lập kế hoạch', badge: 'PLAN', accent: 'cobalt', w: 1.75, d: 1.38, h: 0.14,
      });
      orch.group.position.set(-2.95, yBase, 0);
      stage.registerPart('orch', orch.group, { label: 'Orchestrator' });

      var merge = Cyber.glassTile({
        icon: 'merge', label: 'Merge Hub', sublabel: 'Tổng hợp kết quả', badge: 'SYNTH', accent: 'teal', w: 1.75, d: 1.38, h: 0.14,
      });
      merge.group.position.set(2.95, yBase, 0);
      stage.registerPart('merge', merge.group, { label: 'Merge Hub' });

      var kpi = Cyber.metricCard3D({ label: 'Tăng tốc', value: '2.4×', sub: '5s vs 12s', accent: 'orange', w: 1.52, h: 0.92 });
      kpi.group.position.set(2.95, yBase + 0.16, -1.68);
      kpi.group.rotation.y = -0.32;
      stage.registerPart('kpi', kpi.group, { label: 'Hiệu suất' });

      var wSpecs = [
        { id: 'w1', z: -1.65, label: 'Worker W1', sub: '3s · Tra cứu', brief: 'Brief A', accent: 'teal', phaseOffset: 0.14 },
        { id: 'w2', z: 0.0, label: 'Worker W2', sub: '5s · Phân tích', brief: 'Brief B', accent: 'orange', phaseOffset: 0.48 },
        { id: 'w3', z: 1.65, label: 'Worker W3', sub: '4s · Kiểm chứng', brief: 'Brief C', accent: 'violet', phaseOffset: 0.80 },
      ];
      var workers = {}, inLinks = {}, outLinks = {};
      wSpecs.forEach(function (ws) {
        var pod = Cyber.glassTile({
          icon: 'cpu', label: ws.label, sublabel: ws.sub, badge: ws.brief, accent: ws.accent, w: 1.62, d: 1.18, h: 0.12,
        });
        pod.group.position.set(0, yBase, ws.z);
        stage.registerPart(ws.id, pod.group, { label: ws.label });
        workers[ws.id] = pod;

        var cIn = Cyber.dataLink({
          from: [-2.05, yBase + 0.14, 0], to: [-0.84, yBase + 0.14, ws.z],
          arcY: 0.72, packetLabel: ws.brief, accent: ws.accent, packetCount: 2, phaseOffset: ws.phaseOffset,
        });
        stage.root.add(cIn.group);
        inLinks[ws.id] = cIn;

        var cOut = Cyber.dataLink({
          from: [0.84, yBase + 0.14, ws.z], to: [2.05, yBase + 0.14, 0],
          arcY: 0.72, packetLabel: 'OK ✓', accent: 'teal', packetCount: 2, phaseOffset: ws.phaseOffset,
        });
        stage.root.add(cOut.group);
        outLinks[ws.id] = cOut;
      });

      return {
        onSeek: function (p, t, params, variant) {
          var m = simModel(params, variant);
          var isSeq = m.isSeq;
          var starts = window.__SIM_PHASE_STARTS__ || [0, 0.25, 0.5, 0.75];
          var si = p >= starts[3] ? 3 : p >= starts[2] ? 2 : p >= starts[1] ? 1 : 0;

          orch.setState({ active: si <= 1, dim: si >= 3, accent: 'cobalt', sublabel: si === 0 ? 'Tách 3 Brief' : (isSeq ? 'Phát tuần tự' : 'Phát song song') });
          merge.setState({ active: si >= 3, dim: si < 2, accent: 'teal', sublabel: si >= 3 ? 'Final Answer ✓' : 'Chờ 3 Worker...' });
          kpi.setMetric(m.speedupLabel, isSeq ? (m.seqSec + 's · Tuần tự') : (m.parSec + 's vs ' + m.seqSec + 's'), isSeq ? 'cobalt' : 'orange');

          wSpecs.forEach(function (ws, idx) {
            var activeIn = si === 1 || (si === 2 && (!isSeq || idx === 1));
            var activePod = si === 2 ? (!isSeq || idx === 1) : (si >= 1 && !isSeq);
            var activeOut = si >= 3;
            var dynSub = idx === 1 ? (m.w2Sec + 's · Phân tích') : ws.sub;
            workers[ws.id].setState({ active: activePod, dim: si === 0 || (isSeq && si === 2 && idx !== 1), accent: ws.accent, sublabel: dynSub });
            inLinks[ws.id].setFlow(t + idx * 0.25, { active: activeIn, speed: 0.75, accent: ws.accent });
            outLinks[ws.id].setFlow(t + idx * 0.2, { active: activeOut, speed: 0.78, accent: 'teal' });
          });
        },
      };
    },
    phases: [
      { at: 0, camera: 'orch', callouts: [{ partId: 'orch', label: '1. Orchestrator tách 3 Brief độc lập', accent: 'cobalt' }] },
      { at: 0.25, camera: 'hero', callouts: [{ partId: 'w2', label: '2. Phát song song Brief A–C xuống Worker', accent: 'orange' }] },
      { at: 0.50, camera: 'workers', callouts: [{ partId: 'w1', label: '3. 3 Worker chạy đồng thời (5s vs 12s)', accent: 'teal' }] },
      { at: 0.75, camera: 'merge', callouts: [{ partId: 'merge', label: '4. Merge Hub tổng hợp câu trả lời', accent: 'teal' }] },
    ],
  });
  window.__seek = function (p) { viz.setProgress(p); };
  window.__seek(0.05);
})();
</script>
</body>
</html>`;

  beats[0] = { ...beats[0], h5Html: html, h5TemplateId: 'cyber3d-stage' };
  return {
    title: 'Điều phối Đa Tác tử AI (Multi-Agent Isometric 3D)',
    subtitle: 'CYBER 3D · KIẾN TRÚC AI & HỆ THỐNG ĐA TÁC TỬ',
    recommendedEngine: 'Cyber3DViz.assemble',
    beats,
    sharedStageHtml: html,
    usages: [],
    usedCuratedShowcase: true,
  };
}

function buildCuratedTcpTactileShowcase(speechRate: number): SingleStageSimulationOutput {
  const chapters: SimulationChapterPlan[] = [
    {
      id: 'sim_ch_1',
      title: '1. Client gửi gói SYN (SEQ=1000) qua Router NAT',
      narration:
        'Client chủ động mở kết nối bằng gói SYN mang số thứ tự khởi tạo một nghìn. Router NAT lập tức ánh xạ địa chỉ nội bộ sang cổng công cộng rồi chuyển tiếp gói tin tới máy chủ.',
      focusConcept: 'Bước 1: SYN (seq=1000) từ Client → NAT → Server',
      calloutLabel: 'SYN · SEQ=1000',
      telemetry: 'BƯỚC 1/3 · SYN-SENT',
    },
    {
      id: 'sim_ch_2',
      title: '2. Server phản hồi SYN-ACK (ACK=1001, SEQ=5000)',
      narration:
        'Máy chủ đang lắng nghe nhận được gói SYN, chuyển sang trạng thái SYN-RECEIVED và gửi ngược làn về gói SYN-ACK xác nhận số một nghìn không trăm lẻ một kèm số thứ tự riêng năm nghìn.',
      focusConcept: 'Bước 2: SYN-ACK ngược chiều Server → NAT → Client',
      calloutLabel: 'SYN-ACK · ACK=1001',
      telemetry: 'BƯỚC 2/3 · SYN-RCVD',
    },
    {
      id: 'sim_ch_3',
      title: '3. Client xác nhận ACK (5001) — Thiết lập ESTABLISHED',
      narration:
        'Client gửi gói ACK xác nhận số năm nghìn không trăm lẻ một để hoàn tất bắt tay ba bước. Cả hai đầu chuyển sang trạng thái ESTABLISHED sẵn sàng truyền chuỗi dữ liệu theo cửa sổ trượt.',
      focusConcept: 'Bước 3: ACK hoàn tất phiên ESTABLISHED',
      calloutLabel: 'ESTABLISHED · Sẵn sàng',
      telemetry: 'BƯỚC 3/3 · ESTABLISHED',
    },
    {
      id: 'sim_ch_4',
      title: '4. Truyền dữ liệu & Fast Retransmit khi rớt gói (3× Dup ACK)',
      narration:
        'Trong quá trình truyền, nếu gói số hai bị rớt trên mạng, máy chủ gửi liên tiếp ba gói xác nhận trùng lặp Dup ACK. Client lập tức kích hoạt truyền lại nhanh Fast Retransmit mà không phải chờ hết thời gian timeout.',
      focusConcept: 'Fast Retransmit: 3× Dup ACK khôi phục gói #2 tức thì',
      calloutLabel: '3× Dup ACK → Fast Retransmit',
      telemetry: 'FAST RETRANSMIT · 0 TIMEOUT',
    },
  ];

  const beats = chaptersToBeats(chapters, speechRate, 'Cyber3DViz.assemble');
  const html = `<!doctype html>
<html lang="vi">
<head><meta charset="utf-8" /></head>
<body>
<div class="h5-stage" data-archetype="frameless-canvas" data-shell="frameless-canvas">
  <div class="h5-header">
    <span class="h5-kicker">CYBER 3D · MẠNG MÁY TÍNH &amp; GIAO THỨC TCP/IP</span>
    <h1 class="h5-title">Bắt tay 3 bước TCP &amp; Fast Retransmit: Client · Router NAT · Server</h1>
  </div>
  <div class="h5-body">
    <div class="st-canvas" id="sim" style="min-height:310px"></div>
    <div class="st-caption">Kéo xoay 360° sơ đồ mạng kính nổi: gói tin SYN / SYN-ACK / ACK có nhãn bay giữa các phân vùng LAN, NAT, Cloud và cửa sổ trượt Sliding Window.</div>
  </div>
</div>
<script>
(function () {
  var viz = Cyber3DViz.assemble('#sim', {
    title: 'Cyber3D · TCP Handshake & Fast Retransmit',
    cameraMode: 'perspective',
    fov: 30,
    floorY: -0.45,
    floorRadius: 5.2,
    cameras: {
      hero: { position: [4.8, 5.2, 8.4], target: [0, 0.0, 0.25], zoom: 1.0 },
      client: { position: [-3.8, 4.6, 6.4], target: [-2.2, 0.0, -0.4], zoom: 1.1 },
      server: { position: [4.6, 4.8, 6.6], target: [2.2, 0.0, -0.4], zoom: 1.1 },
      window: { position: [3.2, 5.0, 7.0], target: [0, 0.0, 1.15], zoom: 1.08 },
    },
    variants: [
      { name: 'retransmit', label: 'Rớt gói (Fast Retransmit)', defaults: {} },
      { name: 'healthy', label: 'Đường truyền ổn định', defaults: {} },
    ],
    getTelemetry: function (_params, variant, p) {
      var isLoss = variant !== 'healthy';
      var starts = window.__SIM_PHASE_STARTS__ || [0, 0.25, 0.5, 0.75];
      var si = p >= starts[3] ? 3 : p >= starts[2] ? 2 : p >= starts[1] ? 1 : 0;
      var states = ['SYN-SENT', 'SYN-RCVD', 'ESTABLISHED', isLoss ? 'FAST RETRANSMIT' : 'STREAMING OK'];
      var rtt = si === 0 ? '0.5 RTT' : si === 1 ? '1.0 RTT' : si === 2 ? '1.5 RTT' : (isLoss ? '3× DUP ACK' : '2.0 RTT');
      return [
        { label: 'TRẠNG THÁI', value: states[si] },
        { label: 'ĐỘ TRỄ', value: rtt },
        { label: 'CỬA SỔ', value: '4 PKT' },
      ];
    },
    build: function (ctx) {
      var stage = ctx.stage, Cyber = ctx.Cyber;
      var yBase = -0.32;
      var zBack = -0.85;

      var lanZone = Cyber.layerZone({ label: 'LAN · 192.168.1.10', w: 2.25, d: 2.0, accent: 'cobalt' });
      lanZone.group.position.set(-2.9, yBase - 0.08, zBack);
      stage.root.add(lanZone.group);

      var cloudZone = Cyber.layerZone({ label: 'CLOUD · HTTPS :443', w: 2.25, d: 2.0, accent: 'teal' });
      cloudZone.group.position.set(2.9, yBase - 0.08, zBack);
      stage.root.add(cloudZone.group);

      var client = Cyber.glassTile({
        icon: 'laptop', label: 'Client', sublabel: 'SYN-SENT :54321', badge: 'LAN', accent: 'cobalt', w: 1.7, d: 1.32, h: 0.13,
      });
      client.group.position.set(-2.9, yBase, zBack);
      stage.registerPart('client', client.group, { label: 'Client' });

      var nat = Cyber.glassTile({
        icon: 'router', label: 'Router NAT', sublabel: 'NAT Table', badge: 'EDGE', accent: 'orange', w: 1.65, d: 1.25, h: 0.13,
      });
      nat.group.position.set(0, yBase, zBack);
      stage.registerPart('nat', nat.group, { label: 'Router NAT' });

      var server = Cyber.glassTile({
        icon: 'server', label: 'Server :443', sublabel: 'LISTEN · TCP', badge: 'TLS', accent: 'teal', w: 1.7, d: 1.32, h: 0.13,
      });
      server.group.position.set(2.9, yBase, zBack);
      stage.registerPart('server', server.group, { label: 'Server :443' });

      var fwd1 = Cyber.dataLink({ from: [-2.02, yBase + 0.14, zBack - 0.22], to: [-0.84, yBase + 0.14, zBack - 0.22], arcY: 0.92, packetLabel: 'SYN (1000)', accent: 'cobalt', packetCount: 2, phaseOffset: 0.16 });
      var fwd2 = Cyber.dataLink({ from: [0.84, yBase + 0.14, zBack - 0.22], to: [2.02, yBase + 0.14, zBack - 0.22], arcY: 0.92, packetLabel: 'SYN (1000)', accent: 'cobalt', packetCount: 2, phaseOffset: 0.52 });
      var rev1 = Cyber.dataLink({ from: [2.02, yBase + 0.14, zBack + 0.24], to: [0.84, yBase + 0.14, zBack + 0.24], arcY: 0.48, packetLabel: 'SYN-ACK', accent: 'orange', packetCount: 2, phaseOffset: 0.28 });
      var rev2 = Cyber.dataLink({ from: [-0.84, yBase + 0.14, zBack + 0.24], to: [-2.02, yBase + 0.14, zBack + 0.24], arcY: 0.48, packetLabel: 'SYN-ACK', accent: 'orange', packetCount: 2, phaseOffset: 0.68 });
      [fwd1, fwd2, rev1, rev2].forEach(function (c) { stage.root.add(c.group); });

      var winRail = Cyber.dataSlotRail({ slots: 4, labelLeft: 'SENT & ACKED', labelRight: 'IN-FLIGHT WINDOW', slotW: 1.05, slotD: 0.82, gap: 0.22, accent: 'cobalt' });
      winRail.group.position.set(0, yBase, 1.35);
      stage.registerPart('window', winRail.group, { label: 'Sliding Window' });

      return {
        onSeek: function (p, t, _params, variant) {
          var isLoss = variant !== 'healthy';
          var starts = window.__SIM_PHASE_STARTS__ || [0, 0.25, 0.5, 0.75];
          var si = p >= starts[3] ? 3 : p >= starts[2] ? 2 : p >= starts[1] ? 1 : 0;
          var local = Math.max(0, Math.min(1, (p - starts[si]) / Math.max(0.01, (si < 3 ? starts[si + 1] : 1) - starts[si])));

          var fwdActive = si === 0 || si === 2 || (si === 3 && !isLoss);
          var revActive = si === 1 || (si === 3 && isLoss);

          client.setState({ active: si !== 1, dim: si === 1, accent: si === 3 && isLoss ? 'rose' : (si >= 2 ? 'teal' : 'cobalt'), sublabel: si === 0 ? 'SYN-SENT' : si === 1 ? 'Nhận SYN-ACK' : 'ESTABLISHED' });
          nat.setState({ active: true, accent: si === 3 && isLoss ? 'rose' : 'orange', sublabel: si === 3 && isLoss ? 'Rớt Pkt #2!' : 'NAT Active' });
          server.setState({ active: si >= 1, dim: si === 0, accent: si >= 2 ? 'teal' : 'orange', sublabel: si === 0 ? 'LISTEN :443' : si === 1 ? 'SYN-RCVD' : 'ESTABLISHED' });

          var fwdLbl = si === 0 ? 'SYN (1000)' : si === 2 ? 'ACK (5001)' : (isLoss ? 'RESEND #2' : 'DATA OK');
          var revLbl = si === 1 ? 'SYN-ACK' : '3× DUP ACK';
          var fwdColor = si >= 2 ? 'teal' : 'cobalt';
          var revColor = si === 3 && isLoss ? 'rose' : 'orange';
          fwd1.setFlow(t, { active: fwdActive || (si === 3 && isLoss), speed: 0.78, accent: si === 3 && isLoss ? 'rose' : fwdColor, packetLabel: fwdLbl });
          fwd2.setFlow(t + 0.35, { active: fwdActive, speed: 0.78, accent: fwdColor, packetLabel: fwdLbl });
          rev1.setFlow(t, { active: revActive, speed: 0.8, accent: revColor, packetLabel: revLbl });
          rev2.setFlow(t + 0.35, { active: revActive, speed: 0.8, accent: revColor, packetLabel: revLbl });

          winRail.setState({
            activeSlots: 4,
            entries: [
              { key: 'SYN', sub: si >= 1 ? 'ACKED ✓' : 'seq=1000', accent: si >= 1 ? 'teal' : 'cobalt', state: si === 0 ? 'active' : 'idle' },
              { key: 'SYN-ACK', sub: si >= 2 ? 'ACKED ✓' : (si === 1 ? 'ack=1001' : 'Chờ'), accent: si >= 2 ? 'teal' : 'orange', state: si === 1 ? 'active' : 'idle' },
              { key: 'PKT #2', sub: si < 3 ? 'Sẵn sàng' : (isLoss ? 'GỬI LẠI!' : 'ACK OK'), accent: si === 3 ? (isLoss ? 'rose' : 'teal') : 'cobalt', state: si === 3 ? (isLoss ? 'promoted' : 'active') : 'idle' },
              { key: 'PKT #3', sub: si < 3 ? 'Sẵn sàng' : (isLoss ? '3× Dup ACK' : 'ACK OK'), accent: si === 3 ? (isLoss ? 'orange' : 'teal') : 'cobalt', state: si === 3 ? 'active' : 'idle' },
            ],
            hopProgress: si === 3 && isLoss ? Math.min(1, local * 1.5) : 0,
          });
        },
      };
    },
    phases: [
      { at: 0, camera: 'client', callouts: [{ partId: 'client', label: '1. Client phát gói SYN (seq=1000)', accent: 'cobalt' }] },
      { at: 0.25, camera: 'server', callouts: [{ partId: 'server', label: '2. Server hồi đáp SYN-ACK (ack=1001)', accent: 'orange' }] },
      { at: 0.50, camera: 'hero', callouts: [{ partId: 'nat', label: '3. ACK xác nhận → ESTABLISHED', accent: 'teal' }] },
      { at: 0.75, camera: 'window', callouts: [{ partId: 'window', label: '4. 3× Dup ACK → Gửi lại Pkt #2', accent: 'rose' }] },
    ],
  });
  window.__seek = function (p) { viz.setProgress(p); };
  window.__seek(0.05);
})();
</script>
</body>
</html>`;

  beats[0] = { ...beats[0], h5Html: html, h5TemplateId: 'cyber3d-stage' };
  return {
    title: 'Bắt tay 3 bước TCP & Fast Retransmit: Client · Router NAT · Server',
    subtitle: 'CYBER 3D · MẠNG MÁY TÍNH & GIAO THỨC TCP/IP',
    recommendedEngine: 'Cyber3DViz.assemble',
    beats,
    sharedStageHtml: html,
    usages: [],
    usedCuratedShowcase: true,
  };
}

function buildCuratedSelfAttentionShowcase(speechRate: number): SingleStageSimulationOutput {
  const chapters: SimulationChapterPlan[] = [
    {
      id: 'sim_ch_1',
      title: '1. Chuỗi Token đầu vào & Truy vấn Query từ đại từ "nó"',
      narration:
        'Trong câu "Con mèo ngồi trên thảm vì nó mệt", mô hình Transformer chiếu từng từ thành véc-tơ. Khi cần hiểu đại từ "nó" đang chỉ ai, từ này phát ra véc-tơ truy vấn Query.',
      focusConcept: 'Chọn Query token "nó" trên bàn phím Token',
      calloutLabel: 'Query token: "nó"',
      telemetry: 'QUERY = "nó" · 6 TOKENS',
    },
    {
      id: 'sim_ch_2',
      title: '2. Nhân vô hướng Q·Kᵀ / √d_k so khớp với mọi Key trong câu',
      narration:
        'Véc-tơ Query của từ "nó" được nhân vô hướng song song với toàn bộ véc-tơ Key của các từ trước đó, rồi chia cho căn bậc hai của chiều d_k để giữ ổn định phương sai trước khi chuẩn hóa.',
      focusConcept: 'Chiếu dây cong Q → K đo độ tương đồng ngữ nghĩa',
      calloutLabel: 'So khớp Q·Kᵀ / √d_k',
      telemetry: 'SCORE = Q·Kᵀ / √d_k',
    },
    {
      id: 'sim_ch_3',
      title: '3. Chuẩn hóa Softmax: 78% trọng số dồn vào thực thể "mèo"',
      narration:
        'Hàm Softmax biến điểm thô thành phân phối xác suất có tổng bằng một trăm phần trăm. Từ "mèo" nhận trọng số áp đảo bảy mươi tám phần trăm, bỏ xa "thảm" mười một phần trăm và "ngồi" sáu phần trăm.',
      focusConcept: 'Softmax tập trung 78% trọng số chú ý vào "mèo"',
      calloutLabel: 'mèo: 78% trọng số',
      telemetry: 'α("nó"→"mèo") = 0.78',
    },
    {
      id: 'sim_ch_4',
      title: '4. Tổng hợp véc-tơ Value tạo biểu diễn ngữ cảnh mới',
      narration:
        'Cuối cùng, mô hình lấy tổng có trọng số của các véc-tơ Value, trộn bảy mươi tám phần trăm thông tin của "mèo" vào biểu diễn của "nó" giúp Transformer giải nghĩa chính xác đại từ xuyên suốt câu dài.',
      focusConcept: 'Context = Σ α_ij · V_j định tuyến ngữ cảnh',
      calloutLabel: 'Context("nó") ≈ "mèo"',
      telemetry: 'OUTPUT = Σ α·V · READY',
    },
  ];

  const beats = chaptersToBeats(chapters, speechRate, 'Cyber3DViz.assemble');
  const html = `<!doctype html>
<html lang="vi">
<head><meta charset="utf-8" /></head>
<body>
<div class="h5-stage" data-archetype="frameless-canvas" data-shell="frameless-canvas">
  <div class="h5-header">
    <span class="h5-kicker">CYBER 3D · TENSOR &amp; TRANSFORMER SELF-ATTENTION</span>
    <h1 class="h5-title">Transformer Self-Attention: Ma trận Tensor Q·Kᵀ &amp; Softmax(Q·Kᵀ/√d_k)</h1>
  </div>
  <div class="h5-body">
    <div class="st-canvas" id="sim" style="min-height:310px"></div>
    <div class="st-caption">Kéo xoay 360° không gian Tensor 3D: 6 thẻ Token dựng cột xác suất Softmax 78% tại "mèo", nối trực tiếp lưới ma trận Q·Kᵀ và Context Σ α·V.</div>
  </div>
</div>
<script>
(function () {
  var WORDS = ['Con', 'mèo', 'ngồi', 'trên', 'thảm', 'nó'];
  var PROFILES = {
    it: {
      qIdx: 5, qWord: 'nó', topIdx: 1, topWord: 'mèo', topPct: '78%',
      probs: [0.03, 0.78, 0.06, 0.02, 0.11, 0.18],
      raw: [0.22, 0.88, 0.34, 0.18, 0.45, 0.55],
      tensor: [0.15, 0.25, 0.12, 0.1, 0.1, 0.95, 0.22, 0.18, 0.08, 0.3, 0.15, 0.24, 0.12, 0.82, 0.36, 0.48],
      ctxSub: '"nó" → 78% "mèo"',
    },
    sat: {
      qIdx: 2, qWord: 'ngồi', topIdx: 1, topWord: 'mèo', topPct: '46%',
      probs: [0.04, 0.46, 0.15, 0.09, 0.38, 0.03],
      raw: [0.24, 0.72, 0.50, 0.36, 0.66, 0.20],
      tensor: [0.12, 0.62, 0.28, 0.14, 0.16, 0.54, 0.42, 0.18, 0.1, 0.38, 0.65, 0.2, 0.12, 0.46, 0.48, 0.18],
      ctxSub: '"ngồi" → mèo + thảm',
    },
  };

  function simModel(params, variant) {
    var prof = PROFILES[variant] || PROFILES.it;
    var tau = Math.max(0.5, Math.min(2.0, Number((params && params.temperature) || 1.0)));
    var logits = prof.raw.map(function (r) { return r * 4.2; });
    var maxL = Math.max.apply(null, logits);
    var exps = logits.map(function (z) { return Math.exp((z - maxL) / tau); });
    var sumE = exps.reduce(function (a, b) { return a + b; }, 0) || 1;
    var probs = exps.map(function (e) { return e / sumE; });
    var topPct = Math.round(probs[prof.topIdx] * 100) + '%';
    var sharpTensor = prof.tensor.map(function (v) { return Math.max(0.05, Math.min(1, Math.pow(v, 1 / tau))); });
    return {
      prof: prof,
      tau: tau,
      probs: probs,
      topPct: topPct,
      tensor: sharpTensor,
      ctxSub: '"' + prof.qWord + '" → ' + topPct + ' "' + prof.topWord + '"',
    };
  }

  var viz = Cyber3DViz.assemble('#sim', {
    title: 'Cyber3D · Transformer Self-Attention',
    cameraMode: 'perspective',
    fov: 30,
    floorY: -0.45,
    floorRadius: 5.4,
    cameras: {
      hero: { position: [5.0, 5.2, 8.8], target: [0, 0.35, 0.2], zoom: 0.96 },
      query: { position: [4.8, 4.6, 6.8], target: [1.5, 0.3, -0.7], zoom: 1.06 },
      softmax: { position: [-2.2, 5.2, 8.6], target: [-0.25, 0.35, 0.1], zoom: 1.0 },
      context: { position: [4.2, 4.6, 7.4], target: [0.2, 0.3, 1.15], zoom: 1.05 },
    },
    variants: [
      { name: 'it', label: 'Query: "nó" (→ mèo)', defaults: {} },
      { name: 'sat', label: 'Query: "ngồi" (→ mèo + thảm)', defaults: {} },
    ],
    controls: [
      { id: 'temperature', label: 'Nhiệt độ Softmax τ', min: 0.5, max: 2.0, step: 0.1, unit: '', defaultValue: 1.0 },
    ],
    getTelemetry: function (params, variant, p) {
      var m = simModel(params, variant);
      var starts = window.__SIM_PHASE_STARTS__ || [0, 0.25, 0.5, 0.75];
      var si = p >= starts[3] ? 3 : p >= starts[2] ? 2 : p >= starts[1] ? 1 : 0;
      var stageNames = ['EMBEDDING Q', 'MA TRẬN Q·Kᵀ', 'SOFTMAX α (τ=' + m.tau.toFixed(1) + ')', 'CONTEXT Σ α·V'];
      return [
        { label: 'QUERY', value: '"' + m.prof.qWord + '"' },
        { label: 'CHÚ Ý CAO NHẤT', value: m.prof.topWord + ' (' + m.topPct + ')' },
        { label: 'BƯỚC', value: stageNames[si] },
      ];
    },
    build: function (ctx) {
      var stage = ctx.stage, Cyber = ctx.Cyber;
      var yBase = -0.32;
      var zTokens = -0.95;
      var spacing = 1.15;
      var x0 = -((WORDS.length - 1) * spacing) * 0.5;

      var tokenZone = Cyber.layerZone({ label: 'TOKEN EMBEDDINGS · Q · K · V', w: 7.2, d: 1.45, accent: 'cobalt' });
      tokenZone.group.position.set(0, yBase - 0.08, zTokens);
      stage.root.add(tokenZone.group);

      var slabs = [];
      WORDS.forEach(function (word, idx) {
        var x = x0 + idx * spacing;
        var sl = Cyber.tokenSlab({
          token: word, sublabel: 'Token ' + (idx + 1), maxSpireHeight: 1.9, w: 0.96, d: 0.92, accent: idx === 5 ? 'orange' : 'cobalt',
        });
        sl.group.position.set(x, yBase, zTokens);
        stage.registerPart('tk_' + idx, sl.group, { label: 'Token "' + word + '"' });
        slabs.push({ sl: sl, x: x });
      });

      // Floating 3D Attention Score Tensor Slice (bbycroft.net LLM-Viz style — positioned clear of token row!)
      var tensor = Cyber.tensorGrid({ rows: 4, cols: 4, label: 'Q·Kᵀ Matrix', accent: 'violet', cellSize: 0.2, gap: 0.045 });
      tensor.group.position.set(-2.95, yBase + 0.56, 1.65);
      tensor.group.rotation.y = 0.46;
      stage.registerPart('tensor', tensor.group, { label: 'Ma trận Q·Kᵀ' });

      var ctxTile = Cyber.glassTile({
        icon: 'brain', label: 'Context Σ α·V', sublabel: 'Đầu ra ngữ cảnh', badge: 'ATTN OUT', accent: 'teal', w: 2.05, d: 1.25, h: 0.14,
      });
      ctxTile.group.position.set(1.25, yBase, 1.55);
      stage.registerPart('ctx', ctxTile.group, { label: 'Context Σ α·V' });

      var beamNoToCat = Cyber.dataLink({ from: [slabs[5].x, yBase + 0.85, zTokens - 0.15], to: [slabs[1].x, yBase + 1.55, zTokens - 0.15], arcY: 1.25, packetLabel: 'α = 78%', accent: 'orange', packetCount: 3 });
      var beamNoToMat = Cyber.dataLink({ from: [slabs[5].x, yBase + 0.72, zTokens - 0.15], to: [slabs[4].x, yBase + 0.58, zTokens - 0.15], arcY: 0.65, packetLabel: '11%', accent: 'cobalt', packetCount: 2 });
      var beamSatToCat = Cyber.dataLink({ from: [slabs[2].x, yBase + 0.85, zTokens - 0.15], to: [slabs[1].x, yBase + 1.15, zTokens - 0.15], arcY: 0.88, packetLabel: '46%', accent: 'orange', packetCount: 2 });
      var beamSatToMat = Cyber.dataLink({ from: [slabs[2].x, yBase + 0.85, zTokens - 0.15], to: [slabs[4].x, yBase + 1.0, zTokens - 0.15], arcY: 0.9, packetLabel: '38%', accent: 'cobalt', packetCount: 2 });

      var outCat = Cyber.dataLink({ from: [slabs[1].x, yBase + 0.2, zTokens + 0.48], to: [0.95, yBase + 0.2, 0.92], arcY: 0.72, packetLabel: '0.78·V', accent: 'teal', packetCount: 3 });
      var outMat = Cyber.dataLink({ from: [slabs[4].x, yBase + 0.2, zTokens + 0.48], to: [1.55, yBase + 0.2, 0.92], arcY: 0.62, accent: 'cobalt', packetCount: 2 });
      [beamNoToCat, beamNoToMat, beamSatToCat, beamSatToMat, outCat, outMat].forEach(function (b) { stage.root.add(b.group); });

      return {
        onSeek: function (p, t, params, variant) {
          var isSat = variant === 'sat';
          var m = simModel(params, variant);
          var prof = m.prof;
          var starts = window.__SIM_PHASE_STARTS__ || [0, 0.25, 0.5, 0.75];
          var si = p >= starts[3] ? 3 : p >= starts[2] ? 2 : p >= starts[1] ? 1 : 0;

          slabs.forEach(function (item, idx) {
            var isQ = idx === prof.qIdx;
            var isTop = idx === prof.topIdx || (isSat && idx === 4);
            var hVal = si === 0 ? (isQ ? 0.6 : 0.2) : si === 1 ? prof.raw[idx] : Math.max(0.08, m.probs[idx]);
            var sub = si === 0
              ? (isQ ? 'QUERY' : 'Key/Val')
              : si === 1
                ? ('s=' + (prof.raw[idx] * 4.2).toFixed(1))
                : ('α=' + Math.round(m.probs[idx] * 100) + '%');
            var acc = isQ ? 'orange' : (isTop && si >= 1 ? (idx === 1 ? 'orange' : 'cobalt') : 'cobalt');
            item.sl.setWeight(hVal, { highlight: isQ || (isTop && si >= 1), accent: acc, sublabel: sub });
          });

          tensor.setValues(m.tensor, { highlightIdx: si >= 1 ? 5 : -1, accent: si >= 2 ? 'orange' : 'violet' });
          ctxTile.setState({ active: si >= 3, dim: si < 2, accent: 'teal', sublabel: si >= 3 ? m.ctxSub : 'Σ α·V' });

          beamNoToCat.setFlow(t, { active: !isSat && si >= 1, speed: 0.75, accent: 'orange', opacity: !isSat && si >= 1 ? 0.92 : 0.06 });
          beamNoToMat.setFlow(t + 0.3, { active: !isSat && si >= 2, speed: 0.55, accent: 'cobalt', opacity: !isSat && si >= 2 ? 0.55 : 0.04 });
          beamSatToCat.setFlow(t, { active: isSat && si >= 1, speed: 0.72, accent: 'orange', opacity: isSat && si >= 1 ? 0.9 : 0.06 });
          beamSatToMat.setFlow(t + 0.25, { active: isSat && si >= 1, speed: 0.68, accent: 'cobalt', opacity: isSat && si >= 1 ? 0.85 : 0.06 });

          outCat.setFlow(t, { active: si >= 3, speed: 0.8, accent: 'teal', opacity: si >= 3 ? 0.95 : 0.1 });
          outMat.setFlow(t + 0.3, { active: si >= 3, speed: 0.6, accent: 'cobalt', opacity: si >= 3 ? 0.62 : 0.08 });
        },
      };
    },
    phases: [
      { at: 0, camera: 'query', callouts: [{ partId: 'tk_5', label: '1. Thẻ "nó" phát truy vấn Query', accent: 'orange' }] },
      { at: 0.25, camera: 'hero', callouts: [{ partId: 'tensor', label: '2. Nhân ma trận Tensor Q·Kᵀ / √d_k', accent: 'violet' }] },
      { at: 0.50, camera: 'softmax', callouts: [{ partId: 'tk_1', label: '3. Cột Softmax vọt cao 78% tại "mèo"', accent: 'orange' }] },
      { at: 0.75, camera: 'context', callouts: [{ partId: 'ctx', label: '4. Hội tụ ngữ cảnh Context Σ α·V', accent: 'teal' }] },
    ],
  });
  window.__seek = function (p) { viz.setProgress(p); };
  window.__seek(0.05);
})();
</script>
</body>
</html>`;

  beats[0] = { ...beats[0], h5Html: html, h5TemplateId: 'cyber3d-stage' };
  return {
    title: 'Transformer Self-Attention: Ma trận Tensor Q·Kᵀ & Softmax(Q·Kᵀ/√d_k)',
    subtitle: 'CYBER 3D · TENSOR & TRANSFORMER SELF-ATTENTION',
    recommendedEngine: 'Cyber3DViz.assemble',
    beats,
    sharedStageHtml: html,
    usages: [],
    usedCuratedShowcase: true,
  };
}

function buildCuratedOttoShowcase(speechRate: number): SingleStageSimulationOutput {
  const chapters: SimulationChapterPlan[] = [
    {
      id: 'sim_ch_1',
      title: '1. Kỳ Nạp: Xupap nạp mở, piston đi xuống từ ĐCT → ĐCD',
      narration:
        'Ở kỳ nạp, xupap nạp hình nấm mở xuống dưới trong khi xupap xả đóng kín. Trục khuỷu kéo thanh truyền đưa piston đi xuống từ điểm chết trên xuống điểm chết dưới, tạo độ chân không hút hòa khí xăng và không khí vào xi-lanh.',
      focusConcept: 'Kỳ Nạp 0° → 180°: xupap nạp mở, piston đi xuống',
      calloutLabel: 'Xupap nạp mở',
      telemetry: 'KỲ 1 · NẠP (0°–180°)',
      cameraHint: 'hero',
    },
    {
      id: 'sim_ch_2',
      title: '2. Kỳ Nén: Cả hai xupap đóng kín, piston đi lên nén 10:1',
      narration:
        'Sang kỳ nén, cả hai xupap đều đóng kín nhờ lò xo trên nắp quy-lát. Trục khuỷu tiếp tục quay đưa piston đi ngược lên điểm chết trên, nén hòa khí theo tỉ số nén mười trên một làm áp suất và nhiệt độ tăng vọt.',
      focusConcept: 'Kỳ Nén 180° → 360°: nén kín hòa khí tỉ số 10:1',
      calloutLabel: 'Nén kín buồng đốt',
      telemetry: 'KỲ 2 · NÉN 10:1',
      cameraHint: 'head',
    },
    {
      id: 'sim_ch_3',
      title: '3. Kỳ Nổ sinh công: Bugi đánh lửa tại ĐCT, khí cháy đẩy piston xuống',
      narration:
        'Ngay khi piston chạm điểm chết trên, bugi phát tia lửa điện đốt cháy hòa khí nén. Áp suất khí cháy tăng vọt đẩy mạnh piston đi xuống, qua thanh truyền lắc biến chuyển động tịnh tiến thành mô-men quay trên trục khuỷu.',
      focusConcept: 'Kỳ Nổ 360° → 540°: bugi đánh lửa tại ĐCT, sinh công cơ học',
      calloutLabel: 'Bugi đánh lửa ĐCT',
      telemetry: 'KỲ 3 · NỔ SINH CÔNG',
      cameraHint: 'hero',
    },
    {
      id: 'sim_ch_4',
      title: '4. Kỳ Xả: Xupap xả mở, piston đi lên quét khí thải ra ngoài',
      narration:
        'Ở kỳ xả cuối cùng, xupap xả mở xuống trong khi piston đi lên từ điểm chết dưới về điểm chết trên, quét sạch khí thải ra đường ống xả và hoàn tất trọn vẹn bảy trăm hai mươi độ quay của một chu trình Otto bốn kỳ.',
      focusConcept: 'Kỳ Xả 540° → 720°: xupap xả mở, đẩy khí thải',
      calloutLabel: 'Xupap xả mở',
      telemetry: 'KỲ 4 · XẢ (540°–720°)',
      cameraHint: 'hero',
    },
  ];

  const beats = chaptersToBeats(chapters, speechRate, 'Cad3DViz.assemble');
  const html = `<!doctype html>
<html lang="vi">
<head><meta charset="utf-8" /></head>
<body>
<div class="h5-stage" data-archetype="frameless-canvas" data-shell="frameless-canvas">
  <div class="h5-header">
    <span class="h5-kicker">MÔ PHỎNG CAD 3D · ĐỘNG CƠ ĐỐT TRONG &amp; NHIỆT ĐỘNG HỌC</span>
    <h1 class="h5-title">Động cơ Đốt trong 4 Kỳ: Chu trình Otto (720°)</h1>
  </div>
  <div class="h5-body">
    <div class="st-canvas" id="sim" style="min-height:310px"></div>
    <div class="st-caption">Cơ cấu tay quay – thanh truyền biến chuyển động tịnh tiến piston thành chuyển động quay trục khuỷu qua 4 kỳ Nạp – Nén – Nổ – Xả.</div>
  </div>
</div>
<script>
(function () {
  var HEAD_Y = 1.68;
  var viz = Cad3DViz.assemble('#sim', {
    title: 'Mặt cắt CAD 3D · Động cơ 4 kỳ Otto',
    frustumSize: 7.4,
    mountY: -2.42,
    mountRadius: 3.4,
    durationSec: 28,
    variants: [
      { name: 'otto', label: 'Xăng Otto (10:1)', defaults: { compRatio: 10 } },
      { name: 'sport', label: 'Hiệu suất cao (12:1)', defaults: { compRatio: 12 } },
    ],
    controls: [
      { id: 'compRatio', label: 'Tỉ số nén ε', min: 8, max: 13, step: 0.5, unit: ':1', defaultValue: 10 },
    ],
    getTelemetry: function (params, _variant, p) {
      var starts = window.__SIM_PHASE_STARTS__ || [0, 0.25, 0.50, 0.75];
      var eps = Number((params && params.compRatio) || 10);
      var names = ['NẠP (↓)', 'NÉN (↑)', 'NỔ (↓)', 'XẢ (↑)'];
      var idx = p >= starts[3] ? 3 : p >= starts[2] ? 2 : p >= starts[1] ? 1 : 0;
      var deg = Math.round(p * 720);
      return [
        { label: 'KỲ', value: (idx + 1) + ' · ' + names[idx] },
        { label: 'GÓC KHUỶU', value: deg + '°' },
        { label: 'TỈ SỐ NÉN', value: eps.toFixed(1) + ':1' },
      ];
    },
    cameras: {
      hero: { position: [-3.9, 2.25, 11.4], target: [0, -0.25, 0], zoom: 0.94 },
      head: { position: [-2.7, 2.35, 8.8], target: [0, 0.85, 0], zoom: 1.16 },
    },
    build: function (ctx) {
      var stage = ctx.stage, THREE = ctx.THREE, Cad = ctx.Cad;

      // Cylinder block cutaway (vertical along Y, centered on X=0)
      var cylBlock = new THREE.Group();
      var liner = Cad.cutawayCylinder({ x0: -0.68, length: 2.36, rOuter: 1.16, rInner: 0.94, openDeg: 145, tone: 'clayLight', segments: 48 });
      liner.rotation.z = Math.PI / 2;
      cylBlock.add(liner);
      var headDeck = Cad.cutawayCylinder({ x0: HEAD_Y, length: 0.28, rOuter: 1.22, rInner: 0.12, openDeg: 140, tone: 'clayMid', segments: 44 });
      headDeck.rotation.z = Math.PI / 2;
      cylBlock.add(headDeck);
      stage.registerPart('cylinder', cylBlock, { anchor: [1.05, 0.55, 0.3], accent: 'cobalt' });

      // True Crank-Slider Mechanism (crankY = -1.55, R = 0.55, L = 1.68)
      var cs = Cad.crankSlider({ crankY: -1.55, crankRadius: 0.55, rodLength: 1.68, pistonRadius: 0.90, pistonHeight: 0.56 });
      stage.root.add(cs.group);
      stage.registerPart('piston', cs.pistonGroup, { anchor: [0, 0.55, 0.6], accent: 'orange' });
      stage.registerPart('conrod', cs.rodGroup, { anchor: [0.35, -0.45, 0.25], accent: 'gold' });
      stage.registerPart('crank', cs.crankGroup, { anchor: [0.55, -1.55, 0.3], accent: 'orange' });

      // Intake & Exhaust ports cleanly meeting the cylinder head above HEAD_Y
      var intakePort = Cad.pipe({ points: [[-2.35, HEAD_Y + 0.45, 0], [-1.18, HEAD_Y + 0.32, 0], [-0.48, HEAD_Y + 0.08, 0]], r: 0.22, tone: 'clayLight' });
      stage.registerPart('intakePort', intakePort, { anchor: [-1.6, HEAD_Y + 0.42, 0.2], accent: 'cobalt' });
      var exhaustPort = Cad.pipe({ points: [[0.48, HEAD_Y + 0.08, 0], [1.18, HEAD_Y + 0.32, 0], [2.35, HEAD_Y + 0.45, 0]], r: 0.22, tone: 'clayLight' });
      stage.registerPart('exhaustPort', exhaustPort, { anchor: [1.6, HEAD_Y + 0.42, 0.2], accent: 'ember' });

      // True Poppet Valves with coil springs strictly ABOVE the cylinder head deck!
      var intakeValve = Cad.poppetValve({ headRadius: 0.25, stemLength: 0.92, maxLift: 0.28, springTurns: 5 });
      intakeValve.position.set(-0.46, HEAD_Y, 0);
      stage.registerPart('intakeValve', intakeValve, { anchor: [-0.46, HEAD_Y + 0.55, 0.25], accent: 'cobalt' });

      var exhaustValve = Cad.poppetValve({ headRadius: 0.25, stemLength: 0.92, maxLift: 0.28, springTurns: 5 });
      exhaustValve.position.set(0.46, HEAD_Y, 0);
      stage.registerPart('exhaustValve', exhaustValve, { anchor: [0.46, HEAD_Y + 0.55, 0.25], accent: 'ember' });

      // High-Contrast Ceramic + J-Electrode Spark Plug centered in cylinder head
      var plug = Cad.sparkPlug({ scale: 1.04 });
      plug.position.set(0, HEAD_Y + 0.02, 0);
      stage.registerPart('sparkPlug', plug, { anchor: [0, HEAD_Y + 0.65, 0.22], accent: 'gold' });

      // Vivid Dynamic Combustion Chamber Gas volume strictly between piston crown and cylinder head
      var chamberGas = Cad.gasVolume({ height: 0.6, radius: 0.87, y0: 0, color: 'cobalt', opacity: 0.72 });
      stage.registerPart('chamberGas', chamberGas, { anchor: [0, 1.25, 0.45], accent: 'ember', inferred: true });

      // Bold 3D Stroke Direction Arrow (clearly shows Piston ↓ Intake, ↑ Compression, ↓↓ Power, ↑ Exhaust!)
      var strokeArrow = new THREE.Group();
      var arrowMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, emissive: 0x0284c7, emissiveIntensity: 0.55, roughness: 0.25 });
      arrowMat.userData.lockColor = true;
      var arrowShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.62, 14), arrowMat);
      var arrowHead = new THREE.Mesh(new THREE.ConeGeometry(0.145, 0.30, 16), arrowMat);
      arrowHead.position.y = -0.42;
      arrowHead.rotation.z = Math.PI;
      strokeArrow.add(arrowShaft, arrowHead);
      strokeArrow.position.set(-1.56, 0.45, 0.42);
      stage.root.add(strokeArrow);

      // Glowing Crankshaft Rotation Torque Ring (highlights mechanical output during Power stroke!)
      var torqueRingMat = new THREE.MeshBasicMaterial({ color: 0xff6b00, transparent: true, opacity: 0.18, depthWrite: false });
      torqueRingMat.userData.lockColor = true;
      var torqueRing = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.045, 10, 36, Math.PI * 1.45), torqueRingMat);
      torqueRing.position.set(0, -1.55, 0.42);
      stage.root.add(torqueRing);

      // High-Contrast Intake (vivid blue) & Exhaust (vivid fiery red-orange) animated gas flow streams
      var intakeFlow = Cad.flowRibbon({
        curves: [
          [[-2.38, HEAD_Y + 0.46, 0.04], [-1.18, HEAD_Y + 0.32, 0.04], [-0.46, HEAD_Y - 0.12, 0.04], [-0.22, 0.88, 0.04]],
          [[-2.32, HEAD_Y + 0.40, -0.04], [-1.12, HEAD_Y + 0.28, -0.04], [-0.42, HEAD_Y - 0.16, -0.04], [0.05, 0.72, -0.04]],
        ],
        color: 'cobalt', radius: 0.068, speed: 1.15, particleCount: 34, opacity: 0.92,
      });
      stage.registerPart('intakeFlow', intakeFlow, { anchor: [-1.4, HEAD_Y + 0.35, 0.2], accent: 'cobalt', inferred: true });

      var exhaustFlow = Cad.flowRibbon({
        curves: [
          [[0.22, 0.88, 0.04], [0.46, HEAD_Y - 0.12, 0.04], [1.18, HEAD_Y + 0.32, 0.04], [2.38, HEAD_Y + 0.46, 0.04]],
          [[-0.05, 0.72, -0.04], [0.42, HEAD_Y - 0.16, -0.04], [1.12, HEAD_Y + 0.28, -0.04], [2.32, HEAD_Y + 0.40, -0.04]],
        ],
        color: 'ember', radius: 0.068, speed: 1.25, particleCount: 34, opacity: 0.92,
      });
      stage.registerPart('exhaustFlow', exhaustFlow, { anchor: [1.4, HEAD_Y + 0.35, 0.2], accent: 'ember', inferred: true });

      return {
        flows: [intakeFlow, exhaustFlow],
        onSeek: function (p, t) {
          var starts = window.__SIM_PHASE_STARTS__ || [0, 0.25, 0.50, 0.75];
          var st = cs.setFourStrokeCycle(p, starts);
          intakeValve.setLift(st.intakeLift);
          exhaustValve.setLift(st.exhaustLift);

          // Keep blazing electric spark + combustion fireball vivid throughout the power ignition window!
          var powerSpan = Math.max(0.01, (starts[3] || 0.75) - (starts[2] || 0.50));
          var powerLocal = Math.max(0, Math.min(1, (p - (starts[2] || 0.50)) / powerSpan));
          var vividSpark = st.strokeIndex === 2
            ? Math.max(st.sparkIntensity, Math.max(0.28, 1 - powerLocal * 0.72))
            : st.sparkIntensity;
          plug.setSpark(vividSpark);

          var gasH = Math.max(0.18, HEAD_Y - st.pistonTopY);
          if (chamberGas.setHeight) chamberGas.setHeight(gasH);
          chamberGas.position.y = st.pistonTopY;
          if (chamberGas.setColor) {
            if (st.strokeIndex === 2) chamberGas.setColor('ember');
            else if (st.strokeIndex === 1) chamberGas.setColor('orange');
            else if (st.strokeIndex === 3) chamberGas.setColor('ember');
            else chamberGas.setColor('cobalt');
          }

          // Update 3D Piston Direction Arrow & Color per stroke
          var goingDown = st.strokeIndex === 0 || st.strokeIndex === 2;
          strokeArrow.rotation.z = goingDown ? 0 : Math.PI;
          strokeArrow.position.y = st.pistonTopY + 0.12 + (goingDown ? -0.08 : 0.08) * Math.sin((t || p * 12) * 5);
          var aCol = st.strokeIndex === 0 ? 0x0284c7 : st.strokeIndex === 1 ? 0xf59e0b : st.strokeIndex === 2 ? 0xea580c : 0xdc2626;
          arrowMat.color.setHex(aCol);
          arrowMat.emissive.setHex(aCol);
          strokeArrow.scale.setScalar(st.strokeIndex === 2 ? 1.22 : 1.0);

          // Rotate & illuminate crankshaft torque arc during Power stroke
          torqueRing.rotation.z = -(p * Math.PI * 4);
          torqueRingMat.opacity = st.strokeIndex === 2 ? 0.85 : 0.18;

          intakeFlow.visible = st.strokeIndex === 0;
          exhaustFlow.visible = st.strokeIndex === 3;
        },
      };
    },
    phases: [
      {
        at: 0,
        focus: ['intakeValve', 'intakeFlow', 'piston', 'conrod'],
        accents: { intakeValve: 'cobalt', intakeFlow: 'cobalt', piston: 'cobalt' },
        camera: 'hero',
        callouts: [
          { partId: 'intakeValve', label: 'Xupap nạp mở', accent: 'cobalt' },
          { partId: 'piston', label: 'Piston đi xuống (ĐCT→ĐCD)', accent: 'cobalt' },
        ],
      },
      {
        at: 0.25,
        focus: ['piston', 'chamberGas', 'conrod'],
        accents: { piston: 'orange', chamberGas: 'orange', conrod: 'gold' },
        camera: 'head',
        callouts: [{ partId: 'chamberGas', label: 'Nén kín hòa khí 10:1', accent: 'orange' }],
      },
      {
        at: 0.50,
        focus: ['sparkPlug', 'chamberGas', 'piston', 'conrod', 'crank'],
        accents: { sparkPlug: 'gold', chamberGas: 'ember', piston: 'ember', crank: 'orange' },
        camera: 'hero',
        callouts: [
          { partId: 'sparkPlug', label: 'Bugi đánh lửa ĐCT', accent: 'gold' },
          { partId: 'crank', label: 'Trục khuỷu sinh công', accent: 'orange' },
        ],
      },
      {
        at: 0.75,
        focus: ['exhaustValve', 'exhaustFlow', 'piston'],
        accents: { exhaustValve: 'teal', exhaustFlow: 'teal', piston: 'teal' },
        camera: 'hero',
        callouts: [{ partId: 'exhaustValve', label: 'Xupap xả mở', accent: 'teal' }],
      },
    ],
  });
  window.__seek = function (p) { viz.setProgress(p); };
  window.__seek(0.08);
})();
</script>
</body>
</html>`;

  beats[0] = { ...beats[0], h5Html: html, h5TemplateId: 'cad3d-single-stage' };
  return {
    title: 'Động cơ Đốt trong 4 Kỳ: Chu trình Otto (720°)',
    subtitle: 'MÔ PHỎNG CAD 3D · ĐỘNG CƠ ĐỐT TRONG & NHIỆT ĐỘNG HỌC',
    recommendedEngine: 'Cad3DViz.assemble',
    beats,
    sharedStageHtml: html,
    usages: [],
    usedCuratedShowcase: true,
  };
}

function buildCuratedDifferentialShowcase(speechRate: number): SingleStageSimulationOutput {
  const chapters: SimulationChapterPlan[] = [
    {
      id: 'sim_ch_1',
      title: '1. Truyền động 90°: Quả dứa & Vành chậu bánh răng côn',
      narration:
        'Mô-men xoắn từ trục các-đăng đi vào bánh răng côn quả dứa và ăn khớp vuông góc chín mươi độ với vành chậu lớn, giảm tốc tỷ số hai phẩy năm trên một để nhân mô-men xoắn cho toàn bộ lồng vi sai.',
      focusConcept: 'Cặp bánh răng côn 90° quả dứa – vành chậu',
      calloutLabel: 'Bánh răng côn 90°',
      telemetry: 'QUẢ DỨA → VÀNH CHẬU 2.5:1',
      cameraHint: 'hero',
    },
    {
      id: 'sim_ch_2',
      title: '2. Lồng vi sai & Cặp bánh răng hành tinh côn bên trong',
      narration:
        'Vành chậu kéo nguyên khối lồng vi sai hở quay quanh trục ngang, mang theo trục chữ thập và hai bánh răng hành tinh côn ăn khớp đồng thời với hai bánh răng bán trục trái và phải.',
      focusConcept: 'Lồng vi sai mang 2 bánh răng hành tinh côn',
      calloutLabel: 'Bánh răng hành tinh côn',
      telemetry: 'LỒNG VI SAI · HÀNH TINH CÔN',
      cameraHint: 'spiders',
    },
    {
      id: 'sim_ch_3',
      title: '3. Khi đi thẳng: Hai bán trục đồng tốc, hành tinh đứng yên trên chốt',
      narration:
        'Khi xe chạy thẳng, lực cản hai bánh ngang nhau nên hai bánh răng hành tinh côn không tự quay quanh chốt mà đóng vai trò như chốt cứng kéo hai bán trục trái và phải quay cùng vận tốc một trăm phần trăm.',
      focusConcept: 'Đi thẳng: ω_L = ω_R = ω_c, hành tinh không tự xoay',
      calloutLabel: 'Đi thẳng đồng tốc 50/50',
      telemetry: 'TRÁI 100% · PHẢI 100%',
      cameraHint: 'hero',
    },
    {
      id: 'sim_ch_4',
      title: '4. Khi vào cua: Hành tinh côn tự xoay, nhường tốc độ cho bánh ngoài',
      narration:
        'Khi xe rẽ trái, bánh trong chịu cản lớn quay chậm còn sáu mươi phần trăm. Lúc này hai bánh răng hành tinh côn tự xoay ngược chiều nhau trên chốt, cộng chính xác lượng tốc độ giảm đó sang bánh ngoài đạt một trăm bốn mươi phần trăm, luôn bảo toàn tổng hai vận tốc bằng hai lần tốc độ lồng.',
      focusConcept: 'Vào cua: ω_L + ω_R = 2ω_c',
      calloutLabel: 'Bánh ngoài quay nhanh hơn',
      telemetry: 'TRÁI 60% · PHẢI 140%',
      cameraHint: 'hero',
    },
  ];

  const beats = chaptersToBeats(chapters, speechRate, 'Cad3DViz.assemble');
  const html = `<!doctype html>
<html lang="vi">
<head><meta charset="utf-8" /></head>
<body>
<div class="h5-stage" data-archetype="frameless-canvas" data-shell="frameless-canvas">
  <div class="h5-header">
    <span class="h5-kicker">MÔ PHỎNG CAD 3D · KỸ THUẬT Ô TÔ &amp; NGUYÊN LÝ MÁY</span>
    <h1 class="h5-title">Bộ Vi sai Bánh răng Côn Ô tô: Cơ chế Phân chia Tốc độ Vào cua</h1>
  </div>
  <div class="h5-body">
    <div class="st-canvas" id="sim" style="min-height:310px"></div>
    <div class="st-caption">Phương trình động học vi sai: ω_L + ω_R = 2·ω_c — bánh răng hành tinh côn tự xoay trên chốt khi vào cua.</div>
  </div>
</div>
<script>
(function () {
  var viz = Cad3DViz.assemble('#sim', {
    title: 'Mặt cắt CAD 3D · Vi sai Bánh răng Côn',
    frustumSize: 6.4,
    mountY: -2.42,
    mountRadius: 3.8,
    durationSec: 28,
    variants: [
      { name: 'auto', label: 'Tự động theo mốc', defaults: { turnBias: 0.40 } },
      { name: 'straight', label: 'Đi thẳng (100/100)', defaults: { turnBias: 0.0 } },
      { name: 'corner', label: 'Vào cua gắt (55/145)', defaults: { turnBias: 0.45 } },
    ],
    controls: [
      { id: 'turnBias', label: 'Độ lệch cua Δ', min: 0, max: 0.6, step: 0.05, unit: '', defaultValue: 0.40 },
    ],
    getTelemetry: function (params, variant, p) {
      var starts = window.__SIM_PHASE_STARTS__ || [0, 0.25, 0.50, 0.75];
      var inTurnPhase = p >= starts[3];
      var bias = variant === 'straight' ? 0 : variant === 'corner' ? Number((params && params.turnBias) || 0.45) : (inTurnPhase ? Number((params && params.turnBias) || 0.40) : 0);
      var leftPct = Math.round(100 * (1 - bias));
      var rightPct = Math.round(100 * (1 + bias));
      return [
        { label: 'BÁNH TRÁI', value: leftPct + '%' },
        { label: 'BÁNH PHẢI', value: rightPct + '%' },
        { label: 'CHẾ ĐỘ', value: bias > 0.02 ? 'Vào cua (Hành tinh xoay)' : 'Đi thẳng (Khóa đều)' },
      ];
    },
    cameras: {
      hero: { position: [-3.8, 3.05, 10.6], target: [-0.15, -0.35, 0], zoom: 0.98 },
      spiders: { position: [-1.4, 2.25, 7.6], target: [0, 0, 0], zoom: 1.32 },
    },
    build: function (ctx) {
      var stage = ctx.stage, Cad = ctx.Cad;
      var diff = Cad.bevelDifferential({ scale: 1.0 });
      stage.root.add(diff.group);

      stage.registerPart('input', diff.inputGroup, { anchor: [-1.6, -1.7, 0.3], accent: 'orange' });
      stage.registerPart('crown', diff.crownGroup, { anchor: [-0.92, 1.35, 0.4], accent: 'gold' });
      stage.registerPart('cage', diff.cageGroup, { anchor: [0.0, 0.95, 0.85], accent: 'cobalt' });
      stage.registerPart('spiders', diff.spidersGroup, { anchor: [0.0, 0.62, 0.35], accent: 'ember' });
      stage.registerPart('leftAxle', diff.leftAssembly, { anchor: [-2.25, 0.28, 0.2], accent: 'cobalt' });
      stage.registerPart('rightAxle', diff.rightAssembly, { anchor: [2.25, 0.28, 0.2], accent: 'teal' });

      return {
        onSeek: function (p, timeSec, params, variant) {
          var starts = window.__SIM_PHASE_STARTS__ || [0, 0.25, 0.50, 0.75];
          var inTurnPhase = p >= starts[3];
          var bias = variant === 'straight' ? 0 : variant === 'corner' ? Number((params && params.turnBias) || 0.45) : (inTurnPhase ? Number((params && params.turnBias) || 0.40) : 0);
          diff.setDrive(timeSec * 1.15, bias);
        },
      };
    },
    phases: [
      {
        at: 0,
        focus: ['input', 'crown'],
        accents: { input: 'orange', crown: 'gold' },
        camera: 'hero',
        callouts: [
          { partId: 'input', label: 'Bánh răng côn quả dứa', accent: 'orange' },
          { partId: 'crown', label: 'Vành chậu 90°', accent: 'gold' },
        ],
      },
      {
        at: 0.25,
        focus: ['cage', 'spiders'],
        accents: { cage: 'cobalt', spiders: 'ember' },
        camera: 'spiders',
        callouts: [{ partId: 'spiders', label: '2 Bánh răng hành tinh côn', accent: 'ember' }],
      },
      {
        at: 0.50,
        focus: ['cage', 'leftAxle', 'rightAxle'],
        accents: { cage: 'gold', leftAxle: 'cobalt', rightAxle: 'cobalt' },
        camera: 'hero',
        callouts: [{ partId: 'leftAxle', label: 'Đi thẳng: ω_L = ω_R = 100%', accent: 'cobalt' }],
      },
      {
        at: 0.75,
        focus: ['spiders', 'leftAxle', 'rightAxle'],
        accents: { spiders: 'ember', leftAxle: 'cobalt', rightAxle: 'teal' },
        camera: 'hero',
        callouts: [
          { partId: 'spiders', label: 'Hành tinh tự xoay trên chốt', accent: 'ember' },
          { partId: 'rightAxle', label: 'Bánh ngoài tăng tốc 140%', accent: 'teal' },
        ],
      },
    ],
  });
  window.__seek = function (p) { viz.setProgress(p); };
  window.__seek(0.08);
})();
</script>
</body>
</html>`;

  beats[0] = { ...beats[0], h5Html: html, h5TemplateId: 'cad3d-single-stage' };
  return {
    title: 'Bộ Vi sai Bánh răng Côn Ô tô: Phân chia Tốc độ Khi Vào Cua',
    subtitle: 'MÔ PHỎNG CAD 3D · KỸ THUẬT Ô TÔ & NGUYÊN LÝ MÁY',
    recommendedEngine: 'Cad3DViz.assemble',
    beats,
    sharedStageHtml: html,
    usages: [],
    usedCuratedShowcase: true,
  };
}

function buildCuratedPlanetaryShowcase(speechRate: number): SingleStageSimulationOutput {
  const chapters: SimulationChapterPlan[] = [
    {
      id: 'sim_ch_1',
      title: '1. Cấu tạo đồng trục & Điều kiện ăn khớp z_r = z_s + 2z_p',
      narration:
        'Bộ bánh răng hành tinh đồng trục gồm bánh răng mặt trời mười tám răng ở tâm, ba bánh răng hành tinh chín răng ăn khớp đối xứng một trăm hai mươi độ trên cần dẫn, và vành răng bao ăn khớp trong ba mươi sáu răng có cùng mô-đun.',
      focusConcept: 'Điều kiện đồng tâm chuẩn z_r = z_s + 2z_p = 36',
      calloutLabel: 'Bánh răng mặt trời (z=18)',
      telemetry: 'z_s=18 · z_p=9 · z_r=36',
      cameraHint: 'hero',
    },
    {
      id: 'sim_ch_2',
      title: '2. Chế độ Giảm tốc 3,00:1 (Cố định vành răng ngoài)',
      narration:
        'Khi phanh cố định vành răng bao ngoài và truyền lực vào bánh răng mặt trời, ba bánh răng hành tinh vừa tự xoay ngược chiều vừa lăn quanh vành răng trong, kéo cần dẫn đầu ra quay chậm lại đúng ba lần để nhân mô-men xoắn gấp ba.',
      focusConcept: 'Giữ vành ngoài: i = 1 + z_r/z_s = 3,00',
      calloutLabel: '3 Bánh răng hành tinh',
      telemetry: 'TỈ SỐ TRUYỀN 3.00 : 1',
      cameraHint: 'close',
    },
    {
      id: 'sim_ch_3',
      title: '3. Vành răng ăn khớp trong & Phương trình động học Willis',
      narration:
        'Mọi tỷ số truyền của hộp số tự động đều tuân theo phương trình Willis: tích vận tốc và số răng mặt trời cộng tích vận tốc và số răng vành ngoài luôn bằng vận tốc cần dẫn nhân tổng số răng mặt trời và vành ngoài.',
      focusConcept: 'Phương trình Willis: ω_s·z_s + ω_r·z_r = ω_c(z_s + z_r)',
      calloutLabel: 'Vành răng ăn khớp trong (z=36)',
      telemetry: 'WILLIS · ĐỒNG MÔ-ĐUN',
      cameraHint: 'hero',
    },
    {
      id: 'sim_ch_4',
      title: '4. Chế độ Khóa trực tiếp 1:1 (Cả cụm quay nguyên khối)',
      narration:
        'Khi ly hợp khóa bánh răng mặt trời quay cùng vận tốc với vành răng ngoài, các bánh răng hành tinh ngừng tự xoay và toàn bộ cơ cấu quay nguyên khối theo tỷ số truyền trực tiếp một một với hiệu suất cao nhất.',
      focusConcept: 'Khóa trực tiếp 1:1: ω_s = ω_r = ω_c',
      calloutLabel: 'Truyền thẳng 1:1',
      telemetry: 'KHÓA TRỰC TIẾP 1 : 1',
      cameraHint: 'hero',
    },
  ];

  const beats = chaptersToBeats(chapters, speechRate, 'Cad3DViz.assemble');
  const html = `<!doctype html>
<html lang="vi">
<head><meta charset="utf-8" /></head>
<body>
<div class="h5-stage" data-archetype="frameless-canvas" data-shell="frameless-canvas">
  <div class="h5-header">
    <span class="h5-kicker">MÔ PHỎNG CAD 3D · HỘP SỐ TỰ ĐỘNG &amp; NGUYÊN LÝ MÁY</span>
    <h1 class="h5-title">Hộp số Bánh răng Hành tinh: Điều kiện Ăn khớp &amp; Phương trình Willis</h1>
  </div>
  <div class="h5-body">
    <div class="st-canvas" id="sim" style="min-height:310px"></div>
    <div class="st-caption">z_r = z_s + 2z_p = 36 cùng mô-đun · Phương trình Willis: ω_s·z_s + ω_r·z_r = ω_c·(z_s + z_r).</div>
  </div>
</div>
<script>
(function () {
  var viz = Cad3DViz.assemble('#sim', {
    title: 'Mặt cắt CAD 3D · Bộ Bánh Răng Hành Tinh',
    frustumSize: 5.4,
    mountY: -2.25,
    mountRadius: 3.2,
    durationSec: 26,
    variants: [
      { name: 'reduction', label: 'Giảm tốc 3.00:1 (Giữ vành)', defaults: { sunRpm: 100 } },
      { name: 'direct', label: 'Khóa trực tiếp 1:1', defaults: { sunRpm: 100 } },
    ],
    controls: [
      { id: 'sunRpm', label: 'Tốc độ Mặt trời ω_s', min: 40, max: 160, step: 10, unit: '%', defaultValue: 100 },
    ],
    getTelemetry: function (params, variant, p) {
      var starts = window.__SIM_PHASE_STARTS__ || [0, 0.25, 0.50, 0.75];
      var isDirect = variant === 'direct' || (variant !== 'reduction' && p >= starts[3]);
      var ws = Number((params && params.sunRpm) || 100);
      var wc = isDirect ? ws : Math.round(ws * (18 / 54));
      return [
        { label: 'MẶT TRỜI ω_s', value: ws + '%' },
        { label: 'CẦN DẪN ω_c', value: wc + '%' },
        { label: 'TỈ SỐ i', value: isDirect ? '1.00 : 1' : '3.00 : 1' },
      ];
    },
    cameras: {
      hero: { position: [-2.2, 1.85, 9.4], target: [0, -0.05, 0], zoom: 1.05 },
      close: { position: [-1.1, 1.15, 7.6], target: [0, 0.05, 0], zoom: 1.24 },
    },
    build: function (ctx) {
      var stage = ctx.stage, Cad = ctx.Cad;
      var pg = Cad.planetaryGearset({ zSun: 18, zPlanet: 9, planetCount: 3, module: 0.095, thickness: 0.42, openDeg: 110, axis: 'z' });
      stage.root.add(pg.group);

      stage.registerPart('sun', pg.sunGroup, { anchor: [0, 0.65, 0.3], accent: 'orange' });
      stage.registerPart('planets', pg.planetsGroup, { anchor: [0.9, 0.85, 0.3], accent: 'ember' });
      stage.registerPart('carrier', pg.carrierGroup, { anchor: [-0.7, -0.5, -0.25], accent: 'cobalt' });
      stage.registerPart('ring', pg.ringGroup, { anchor: [-1.45, 1.35, 0.3], accent: 'teal' });

      return {
        onSeek: function (p, timeSec, params, variant) {
          var starts = window.__SIM_PHASE_STARTS__ || [0, 0.25, 0.50, 0.75];
          var isDirect = variant === 'direct' || (variant === 'reduction' && p >= starts[3]);
          var speed = Number((params && params.sunRpm) || 100) / 100;
          var ts = timeSec * 1.95 * speed;
          var tr = isDirect ? ts : 0;
          pg.setWillis({ thetaSun: ts, thetaRing: tr });
        },
      };
    },
    phases: [
      {
        at: 0,
        focus: ['sun', 'planets'],
        accents: { sun: 'orange', planets: 'ember' },
        camera: 'hero',
        callouts: [{ partId: 'sun', label: 'Bánh răng mặt trời (z_s=18)', accent: 'orange' }],
      },
      {
        at: 0.25,
        focus: ['planets', 'carrier'],
        accents: { planets: 'ember', carrier: 'cobalt' },
        camera: 'close',
        callouts: [{ partId: 'planets', label: '3 Bánh răng hành tinh (z_p=9)', accent: 'ember' }],
      },
      {
        at: 0.50,
        focus: ['ring', 'planets'],
        accents: { ring: 'teal', planets: 'orange' },
        camera: 'hero',
        callouts: [{ partId: 'ring', label: 'Vành răng trong (z_r=36)', accent: 'teal' }],
      },
      {
        at: 0.75,
        focus: null,
        accents: { sun: 'orange', planets: 'ember', ring: 'teal' },
        camera: 'hero',
        callouts: [{ partId: 'sun', label: 'Khóa trực tiếp 1:1', accent: 'orange' }],
      },
    ],
  });
  window.__seek = function (p) { viz.setProgress(p); };
  window.__seek(0.08);
})();
</script>
</body>
</html>`;

  beats[0] = { ...beats[0], h5Html: html, h5TemplateId: 'cad3d-single-stage' };
  return {
    title: 'Hộp số Bánh răng Hành tinh: Điều kiện Ăn khớp & Phương trình Willis',
    subtitle: 'MÔ PHỎNG CAD 3D · HỘP SỐ TỰ ĐỘNG & NGUYÊN LÝ MÁY',
    recommendedEngine: 'Cad3DViz.assemble',
    beats,
    sharedStageHtml: html,
    usages: [],
    usedCuratedShowcase: true,
  };
}

export function matchCuratedSingleStageShowcase(
  prompt: string,
  speechRate = 1.0,
  dimensionMode: SimulationDimensionMode = 'auto',
): SingleStageSimulationOutput | null {
  const t = (prompt || '').toLowerCase();
  const explicit3d = dimensionMode === '3d' || (dimensionMode === 'auto' && /\b3d\b|ba chiều|Cyber3DViz/i.test(t));
  const explicit2d = dimensionMode === '2d' || (dimensionMode === 'auto' && /\b2d\b|sơ đồ\s*2d|phẳng\s*2d|TactileViz/i.test(t));

  if (/turbofan|động cơ phản lực/i.test(t)) return buildCuratedTurbofanShowcase(speechRate);
  if (/venturi|bình xịt|bernoulli.*(?:bình|xịt|sương|ống)/i.test(t)) return buildCuratedVenturiShowcase(speechRate);
  if (/động cơ đốt trong|chu trình otto|4 kỳ|bốn kỳ|nạp.*nén.*nổ.*xả/i.test(t)) return buildCuratedOttoShowcase(speechRate);
  if (/vi sai|differential|vào cua.*bán trục|quả dứa.*vành chậu/i.test(t)) return buildCuratedDifferentialShowcase(speechRate);
  if (/bánh răng hành tinh|planetary|willis|hộp số hành tinh/i.test(t)) return buildCuratedPlanetaryShowcase(speechRate);

  // OSI 7 Layers: Crystal-clear 2D Animated LayerFlow by default (ALL 7 layers legible + gliding packet + live header wrap + scrolling 0/1 bits!);
  // 3D Holographic Glass Stack ONLY when user explicitly picks `dimensionMode === '3d'`!
  if (/mô hình\s*(?:mạng\s*)?osi|osi\s*7\s*tầng|7\s*tầng\s*mạng/i.test(t)) {
    return dimensionMode === '3d' ? buildCuratedOsi7Cyber3DShowcase(speechRate) : buildCuratedOsi7LayerFlowShowcase(speechRate);
  }
  // Spatial / Tensor AI & Cluster topics: default 3D Cyber3DViz (unless user picked 2D)
  if (/multi[\s-]*agent|đa\s*tác\s*tử|điều\s*phối.*(?:agent|tác\s*tử)/i.test(t)) {
    if (!explicit2d) return buildCuratedMultiAgentShowcase(speechRate);
  }
  if (/self[\s-]*attention|transformer.*attention|chú ý.*transformer/i.test(t)) {
    if (!explicit2d) return buildCuratedSelfAttentionShowcase(speechRate);
  }
  // Sequential / Pointer / Protocol topics: default 2D TactileViz v1.1 (+ Code-Sync & labeled packet pipes), 3D Cyber3DViz on 3D opt-in!
  if (/\btcp\b.*(?:handshake|bắt tay|3 bước|ba bước|retransmit|truyền lại)|bắt tay\s*(?:3|ba)\s*bước/i.test(t)) {
    return explicit3d && !explicit2d ? buildCuratedTcpTactileShowcase(speechRate) : buildCuratedTcp2DTactileShowcase(speechRate);
  }
  if (/\blru\b.*cache|bộ nhớ đệm\s*lru|thanh trượt.*lru/i.test(t)) {
    return explicit3d && !explicit2d ? buildCuratedLruTactileShowcase(speechRate) : buildCuratedLru2DTactileShowcase(speechRate);
  }
  return null;
}

function buildTactileInstrumentBlueprint(prompt: string): string {
  const t = (prompt || '').toLowerCase();
  const baseRule =
    '=== KIẾN TRÚC 2D ĐỘNG CNTT BẮT BUỘC (TactileViz v1.1 — BRAUN/RAMS + CODE-SYNC + GÓI TIN CÓ NHÃN BAY!) ===\n' +
    '- BẮT BUỘC dùng `TactileViz.assemble("#sim", { width: 1120, height: 600, variants: [...], controls: [{ id, label, min, max, step, unit, defaultValue }, ...], codeLines?: { title, lines }, getTelemetry(params, variant, p, stepIndex), sync({ stage, p, stepIndex, params, variant }) { ... }, phases: [...] })` — KHÔNG quay về sơ đồ hộp tĩnh đơn điệu!\n' +
    '- NGUỒN CHÂN LÝ DUY NHẤT `simModel()` + THANH TRƯỢT TUNE BẮT BUỘC: Định nghĩa 1 hàm `function simModel(params, variant, stepIndex)` tính toàn bộ số liệu cốt lõi (tốc độ, sức chứa, cửa sổ trượt, độ trễ, xác suất, thông lượng...), khai báo 1–2 thanh trượt `controls` có ý nghĩa học thuật thật (VD: `capacity`, `windowSize`, `rttMs`, `learningRate`, `load`), và bắt buộc CẢ `sync(...)` lẫn `getTelemetry(...)` đều đọc chung từ `simModel()` để không bao giờ lệch số liệu!\n' +
    '- Kết hợp ít nhất 3 loại nhạc cụ động theo bố cục đa tầng thoáng: tầng trên `stage.strip` / `stage.stageNode` y≈110..130, khoảng thở giữa cho `stage.arcLink` phát xung & `stage.flowPipe` 2 làn ngược chiều (`laneOffset: -18 / +22`) có **NHÃN GÓI TIN BAY** (`packetLabel: "SYN (1000)" | "JWT" | "3× DUP ACK"`), tầng dưới `stage.track` y≈330..365.\n' +
    '- Nếu bài dạy cấu trúc dữ liệu/thuật toán/đồng bộ luồng (LRU, HashMap, Queue, Mutex/Deadlock, Retry), khai báo thêm `codeLines: { title: "algo.ts", lines: [...] }` (4–6 dòng ngắn) và đặt `codeLine: 0..5, codeNote: "..."` trên từng phase!\n' +
    '- Luôn gọi `stage.removeMissing(activeIds)` cuối `sync()`, khai báo 2 `variants` so sánh thực tế, và CHỈ dùng 5 khóa `accent` chuẩn: `"cobalt" | "orange" | "teal" | "ember" | "gold"`.';
  if (/multi[\s-]*agent|đa\s*tác\s*tử/i.test(t)) {
    return baseRule + '\n- Multi-Agent: `stageNode("orch")` → `flowPipe("dispatch", { packetLabel: "Brief A–C" })` → `strip("pipeline")` (PLAN, BRIEF A/B/C, MERGE) → 3 `arcLink` phát quang → `track("workers")` (W1 3s, W2 5s, W3 4s) → 3 `arcLink` hội tụ về `stageNode("final")`; biến thể `Song song (5s)` vs `Tuần tự (12s)`.';
  }
  if (/self[\s-]*attention|transformer/i.test(t)) {
    return baseRule + '\n- Transformer Self-Attention: `strip("tokens")` (6 token) → nhiều `arcLink` đậm/nhạt theo xác suất Softmax → `track("weights")` (5 ô trọng số Softmax α tổng 100%) → `stageNode("ctx")` (Vector ngữ cảnh Σ α·V); biến thể đổi Query token so sánh phân bố chú ý.';
  }
  if (/\btcp\b|bắt tay.*3.*bước|fast\s*retransmit/i.test(t)) {
    return baseRule + '\n- TCP Handshake & Fast Retransmit: 3 `stageNode` (Client, Router NAT, Server) + `flowPipe` 2 làn ngược chiều (`laneOffset: -18` `packetLabel: "SYN (1000)"/"ACK"`, `+22` `packetLabel: "SYN-ACK"/"3× DUP ACK"`) + `track("window")` 4 ô Sliding Window; biến thể `Rớt gói (Fast Retransmit)` vs `Đường truyền ổn định`.';
  }
  if (/\blru\b.*cache/i.test(t)) {
    return baseRule + '\n- LRU Cache O(1): `strip("hashmap")` (5 phím A..E) → `arcLink` phát quang → `track("recency_rail")` (`evictEdge: true`, `evictLabel: "evict ↘"`, `state: "promoted"|"evicting"`) + `codeLines` Code-Sync HUD; slider `capacity` (3–5 ô).';
  }
  if (/mô hình\s*(?:mạng\s*)?osi|osi\s*7\s*tầng|7\s*tầng\s*mạng/i.test(t)) {
    return baseRule + '\n- OSI 7 tầng 2D Động: `strip("osi_upper")` (L7 Ứng dụng, L6 Trình diễn, L5 Phiên) + `flowPipe` có `packetLabel: "DATA → SEG → PKT → FRAME"` + `track("pdu_stack")` hiển thị gói tin bọc thêm từng lớp Header `[ETH][IP][TCP][DATA]` từ L7 → L1; biến thể `Đóng gói (L7→L1)` vs `Giải gói (L1→L7)`.';
  }
  return baseRule;
}

function buildComputing3DBlueprint(prompt: string): string {
  const t = (prompt || '').toLowerCase();
  const isComputing =
    /\b(?:lru|lfu|fifo|cache|hash\s*map|queue|ring\s*buffer|tcp|tls|oauth|jwt|http|grpc|dns|cdn|raft|paxos|transformer|self[\s-]*attention|multi[\s-]*agent|agent|microservice|load\s*balancer|kubernetes|k8s|docker|server|router|nat|pipeline|cpu|gpu|neural|cnn|rag|llm|vector\s*db|redis|kafka|blockchain|sql|database|api\s*gateway)\b|bộ nhớ đệm|bắt tay\s*(?:3|ba)\s*bước|đa\s*tác\s*tử|xác thực|máy chủ|cân bằng tải|mạng nơ-ron|mạng máy tính|kiến trúc.*phần mềm/i.test(
      t,
    );
  if (!isComputing) return '';

  const base =
    '=== BẢN VẼ 3D CNTT, MẠNG, CLOUD & AI BẮT BUỘC (Cyber3DViz v1.0 — KÍNH MỜ HOLOGRAPHIC & TENSOR 3D THANH THOÁT, CẤM DÙNG CAD CƠ KHÍ NẶNG NỀ!) ===\n' +
    '- BẮT BUỘC dựng bằng `Cyber3DViz.assemble("#sim", { title, fov: 28, floorY: -0.45, floorRadius: 4.8, cameras: { hero: { position: [5.4, 5.2, 8.6], target: [0, 0.1, 0] }, ... }, variants: [...], controls: [{ id, label, min, max, step, unit, defaultValue }, ...], codeTitle?: "...", codeLines?: [...], getTelemetry(params, variant, p) { ... }, build({ stage, THREE, Cyber }) { ... return { onSeek(p, t, params, variant) { ... } }; }, phases: [...] })`.\n' +
    '- NGUỒN CHÂN LÝ DUY NHẤT `simModel()` + THANH TRƯỢT TUNE BẮT BUỘC: Viết hàm `function simModel(params, variant, p)` đọc từ 1–2 thanh trượt `controls` (VD: `temperature`, `taskSec`, `windowSize`, `capacity`, `learningRate`) và cấp dữ liệu thống nhất cho CẢ `onSeek(...)` lẫn `getTelemetry(...)` để người học kéo thanh Tune thấy mô hình 3D & số liệu góc phải đổi tức thì!\n' +
    '- PHONG CÁCH ĐẶC THÙ CNTT (Stripe / IcePanel / AWS 3D / bbycroft.net LLM-Viz): Khối kính mờ thanh mảnh nổi trên lưới điểm micro-dot tinh tế, biểu tượng vector sắc nét, gói tin phát sáng có NHÃN CHỮ bay theo cung mượt (`"SYN"`, `"Brief A"`, `"α=78%"`), ma trận Tensor 3D trong suốt — TUYỆT ĐỐI KHÔNG dựng khối sắt/tủ cơ khí nặng nề như `Cad3DViz`!\n' +
    '- ĐĂNG KÝ BỘ PHẬN BẮT BUỘC: Luôn đăng ký nút/cụm bằng `stage.registerPart("partId", obj.group)` (hoặc `stage.add(obj, "partId")`) để neo mũi tên chú thích `callouts` không chồng lấp.\n' +
    '- 8 NGUYÊN TỬ `Cyber.*` CHUYÊN BIỆT CNTT & AI:\n' +
    '  1) `Cyber.glassTile({ icon: "client"|"server"|"router"|"cloud"|"db"|"cache"|"ai"|"worker"|"gateway"|"shield"|"merge"|"code", label, sublabel, accent, w, d, h })` — Thẻ kính mờ nổi có icon vector & viền phát sáng `.setActivity(0..1, t, accent, sublabel)`.\n' +
    '  2) `Cyber.layerZone({ label, w, d, accent })` — Phân vùng Subnet / VPC / Worker Pool / Cluster phẳng thanh thoát trên mặt sàn `.setActive(bool, accent)`.\n' +
    '  3) `Cyber.dataLink({ from: [x,y,z], to: [x,y,z], arcY, label: "SYN"|"Brief A"|"α=78%", accent, packetCount })` — Luồng dữ liệu phát sáng kèm VIÊN GÓI TIN CÓ NHÃN CHỮ bay theo quỹ đạo `.setFlow(t, { active, speed, accent, opacity, reverse, label })`.\n' +
    '  4) `Cyber.dataSlotRail({ slots, slotW, slotD, gap, leftLabel: "← MRU", rightLabel: "LRU →", evictLabel: "EVICT ↘" })` — Khay kính nổi nhẹ chứa các thẻ dữ liệu/Sliding Window/Queue `.setState({ entries: [{ key, sub, accent, state: "idle"|"active"|"promoted" }], activeSlots, evicted: { key, sub, accent } | null, hopProgress, evictedDrop })`.\n' +
    '  5) `Cyber.tokenSlab({ token, sublabel, accent, maxH })` — Đế kính mỏng + 3 cột vector mảnh Q/K/V hoặc tháp xác suất Softmax trong suốt `.setValues([q, k, v], { highlight, accent, sublabel })`.\n' +
    '  6) `Cyber.tensorGrid({ rows, cols, rowLabels, colLabels, title, accent })` — Ma trận Tensor 3D nổi trong suốt kiểu LLM-Viz (Q·Kᵀ / Attention Heatmap / Embedding Matrix) `.setMatrix(matrix2D, activeRow)`.\n' +
    '  7) `Cyber.metricCard3D({ label, value, sublabel, accent, w, h })` — Thẻ kính nổi hiển thị KPI/độ trễ/tốc độ (VD `"2.4×"`, `"O(1)"`, `"100%"`) `.setMetric(value, sublabel, accent)`.\n' +
    '  8) `Cyber.neuralLayer({ nodes, radius, spacing, label, accent })` — Tầng nơ-ron 3D kính cầu trong suốt `.setActivations([0..1], accent)`.\n' +
    '  9) TÙY CHỌN CODE-SYNC HUD: Nếu dạy cấu trúc dữ liệu/thuật toán (LRU, Queue, HashMap, BFS/DFS, Retry), khai báo `codeTitle: "lru_cache.py"` + `codeLines: [...]` (5–7 dòng ngắn) và đặt `codeLine: 0..6` trên từng phase trong `phases` để thanh mã nguồn sáng đúng dòng đang chạy!\n' +
    '- BẮT BUỘC khai báo `callouts: [{ partId, label, accent }]` (1–2 callout/mốc) trên MỌI phase + 2 `variants` so sánh thực tế (VD Song song vs Tuần tự, Fast Retransmit vs Ổn định, Query A vs Query B).';

  if (/\blru\b|\blfu\b|cache|bộ nhớ đệm/i.test(t)) {
    return base + '\n- Gợi ý bố cục LRU Cache (Cyber3DViz): Hàng sau 5 `Cyber.glassTile({ icon: "cache" })` làm HashMap O(1) + phía trước `Cyber.dataSlotRail` (3–5 thẻ kính nổi MRU↔LRU nhảy parabol & rơi evict) + `Cyber.dataLink` có nhãn `"O(1) ptr"` + bật `codeLines` Code-Sync HUD & slider `capacity` (3–5 ô).';
  }
  if (/self[\s-]*attention|transformer|llm|rag|neural|mạng nơ-ron/i.test(t)) {
    return base + '\n- Gợi ý bố cục Transformer Self-Attention / AI (Cyber3DViz): Hàng sau 5–6 `Cyber.tokenSlab` (cột Q/K/V & xác suất Softmax thanh mảnh) + trung tâm nổi `Cyber.tensorGrid` (ma trận Q·Kᵀ 4×4 phát sáng hàng đang truy vấn) + tia `Cyber.dataLink` có nhãn trọng số `"α = 78%"` + phía trước `Cyber.glassTile({ icon: "ai" })` cho Context Σ α·V.';
  }
  if (/\btcp\b|\btls\b|bắt tay.*3.*bước|fast\s*retransmit|oauth|jwt|http|grpc|dns|cdn/i.test(t)) {
    return base + '\n- Gợi ý bố cục Mạng & Giao thức (Cyber3DViz): `Cyber.layerZone` (Client LAN / Edge / Cloud) + 3 `Cyber.glassTile` (`icon: "client"`, `"router"`, `"server"`) + 2 chiều `Cyber.dataLink` có nhãn gói tin thật (`"SYN"`, `"SYN-ACK"`, `"3× DUP ACK"` hoặc `"Auth Code"`, `"JWT"`) + phía trước `Cyber.dataSlotRail` hiển thị Sliding Window / Token Queue.';
  }
  if (/mô hình\s*(?:mạng\s*)?osi|osi\s*7\s*tầng|7\s*tầng\s*mạng|đóng\s*gói\s*dữ\s*liệu|docker.*(?:layer|tầng)/i.test(t)) {
    return base + '\n- Gợi ý bố cục OSI 7 tầng / Ngăn xếp mạng (Cyber3DViz — CẤM dùng ThreeViz.explodedArch nhà kiến trúc!): Xếp dọc 7 thẻ kính mỏng `Cyber.glassTile({ h: 0.08, w: 3.1, d: 1.48 })` (L7→L1, cách nhau `Δy = 0.46`) ở bên trái + luồng `Cyber.dataLink` dọc mang nhãn gói tin (`"HTTP DATA"`, `"TCP Segment"`, `"IP Packet"`, `"ETH Frame"`) + bên phải `Cyber.dataSlotRail` hiển thị các lớp Header bọc dần `[ETH][IP][TCP][DATA]` + `Cyber.metricCard3D` hiện PDU hiện tại.';
  }
  if (/multi[\s-]*agent|đa\s*tác\s*tử|load\s*balancer|cân bằng tải|microservice|kubernetes|raft|paxos|kafka/i.test(t)) {
    return base + '\n- Gợi ý bố cục Hệ thống Phân tán / Đa tác tử (Cyber3DViz): `Cyber.layerZone` bao quanh nhóm Worker/Nodes + trái `Cyber.glassTile({ icon: "ai"|"gateway" })` (Orchestrator / Load Balancer) → 3 `Cyber.dataLink` có nhãn `"Brief A/B/C"` tới 3 `Cyber.glassTile({ icon: "worker" })` → hội tụ về `Cyber.glassTile({ icon: "merge"|"db" })` + `Cyber.metricCard3D` hiện tốc độ thực thi (`"2.4×"`).';
  }
  return base;
}

function buildMechanicalKinematicBlueprint(prompt: string): string {
  const t = (prompt || '').toLowerCase();
  if (/động cơ đốt trong|chu trình otto|4 kỳ|bốn kỳ|nạp.*nén.*nổ.*xả|piston.*xi-?lanh|diesel/i.test(t)) {
    return [
      '=== BẢN VẼ CHUẨN CƠ KHÍ BẮT BUỘC: ĐỘNG CƠ ĐỐT TRONG 4 KỲ ===',
      '- BẮT BUỘC dùng `const cs = Cad.crankSlider({ crankY: -1.55, crankRadius: 0.55, rodLength: 1.68, pistonRadius: 0.90, pistonHeight: 0.56 })` + `stage.root.add(cs.group)` và đăng ký `cs.pistonGroup`, `cs.rodGroup`, `cs.crankGroup`. CẤM dùng `Cad.pistonPlunger` (vì có lò xo hồi!) hay `Cad.gear` làm trục khuỷu!',
      '- BẮT BUỘC dùng `Cad.poppetValve(...)` (lò xo nằm PHÍA TRÊN nắp quy-lát, KHÔNG lòi vào buồng đốt) và `Cad.sparkPlug(...)` có tia lửa `.setSpark(st.sparkIntensity)`.',
      '- Trong `onSeek(p)` gọi `const st = cs.setFourStrokeCycle(p, starts)` để đúng 100% chiều 720°: Nạp (đi xuống ĐCT→ĐCD, `intakeValve.setLift(st.intakeLift)`), Nén (đi lên ĐCD→ĐCT, 2 xupap đóng), Nổ (bugi đánh lửa tại ĐCT, piston đi xuống), Xả (đi lên ĐCD→ĐCT, `exhaustValve.setLift(st.exhaustLift)`). Đặt `chamberGas` nằm giữa `st.pistonTopY` và `HEAD_Y`.',
    ].join('\n');
  }
  if (/vi sai|differential|quả dứa.*vành chậu|vào cua.*bán trục/i.test(t)) {
    return [
      '=== BẢN VẼ CHUẨN CƠ KHÍ BẮT BUỘC: BỘ VI SAI BÁNH RĂNG CÔN Ô TÔ ===',
      '- BẮT BUỘC dùng `const diff = Cad.bevelDifferential({ scale: 1.0 }); stage.root.add(diff.group);` — đã dựng sẵn bánh răng côn quả dứa 90° ăn khớp vành chậu, lồng vi sai hở, 2 bánh răng hành tinh côn và 2 bánh răng bán trục côn gắn liền hai bán trục trái–phải (ZERO trục lơ lửng, KHÔNG trộn lẫn bánh răng trụ hành tinh!).',
      '- Đăng ký `diff.inputGroup`, `diff.crownGroup`, `diff.cageGroup`, `diff.spidersGroup`, `diff.leftAssembly`, `diff.rightAssembly` vào `stage.registerPart(...)`.',
      '- Trong `onSeek(p, t, params, variant)` gọi `diff.setDrive(t * 1.15, bias)` bảo toàn chính xác ω_L + ω_R = 2·ω_c; đồng bộ hiển thị `getTelemetry` theo đúng `bias` thực tế.',
    ].join('\n');
  }
  if (/bánh răng hành tinh|planetary|willis|hộp số hành tinh/i.test(t)) {
    return [
      '=== BẢN VẼ CHUẨN CƠ KHÍ BẮT BUỘC: HỘP SỐ BÁNH RĂNG HÀNH TINH ===',
      '- BẮT BUỘC dùng `const pg = Cad.planetaryGearset({ zSun: 18, zPlanet: 9, planetCount: 3, module: 0.095, thickness: 0.42, openDeg: 115, axis: "z" }); stage.root.add(pg.group);` — đảm bảo cùng mô-đun, z_r = z_s + 2z_p = 36, (z_s + z_r) chia hết cho 3, có răng ăn khớp trong thật và cửa cắt mặt nhìn rõ bên trong.',
      '- Trong `onSeek(p, t, params, variant)` gọi `pg.setWillis({ thetaSun, thetaRing })` bảo toàn phương trình Willis ω_s·z_s + ω_r·z_r = ω_c(z_s + z_r).',
    ].join('\n');
  }
  if (/venturi|bình xịt|bernoulli.*(?:bình|xịt|sương|ống)/i.test(t)) {
    return [
      '=== BẢN VẼ CHUẨN CƠ KHÍ BẮT BUỘC: BÌNH XỊT VENTURI & BERNOULLI ===',
      '- BẮT BUỘC dùng `const vTube = Cad.venturiTube({ x0: -2.25, inletLen: 1.3, convergeLen: 0.78, throatLen: 0.6, divergeLen: 0.96, rInlet: 0.5, rThroat: 0.19, rOutlet: 0.34, openDeg: 145 })` liền khối hội tụ–cổ thắt–phân kỳ (KHÔNG ghép 3 trụ rời bậc thang hở khe!).',
      '- Dùng `risingCol.setLevel(lift, maxH)` thay vì phóng đại `scale.y` lớn để cột chất lỏng dừng chính xác tại cổ thắt, và đặt `mist.visible = p >= starts[3] - 0.03` (KHÔNG phun sương sẵn từ mốc 1!). Dùng thuật ngữ chuẩn: "áp suất tĩnh thấp hơn khí quyển (P₂ < P_atm)".',
    ].join('\n');
  }
  if (/turbofan|động cơ phản lực/i.test(t)) {
    return [
      '=== BẢN VẼ CHUẨN CƠ KHÍ BẮT BUỘC: ĐỘNG CƠ PHẢN LỰC TURBOFAN 2 TRỤC ===',
      '- Đồng bộ vận tốc góc theo 2 trục đồng tâm thật: trục N1 (`fan`, `mainShaft`, tuabin áp thấp `turb2`) quay cùng tốc độ `t * 1.45`; trục N2 (toàn bộ 4 tầng nén `comp1..4` và tuabin cao áp `turb1`) quay cùng 1 tốc độ `t * 2.85` (KHÔNG cho 4 đĩa nén trên cùng trục quay 4 tốc độ khác nhau!).',
      '- Dùng loa phụt hội tụ (`rOuterEnd < rOuter`); Turbofan dân dụng Bypass 8:1 dùng tốc độ dòng phụt cận âm ~`Mach 0.85` (chỉ dùng `Mach 1.45` khi so sánh biến thể tiêm kích Bypass 1:1).',
    ].join('\n');
  }
  if (/ô\s*tô|xe\s*hơi|khung\s*gầm.*chassis|cấu\s*tạo.*(?:xe|ô\s*tô)|hệ\s*thống\s*treo|phanh\s*đĩa.*ô\s*tô/i.test(t)) {
    return [
      '=== BẢN VẼ CHUẨN CƠ KHÍ Ô TÔ BẮT BUỘC (`Cad.automotiveChassis` — CẤM VẼ XE HỘP ĐỒ CHƠI!) ===',
      '- BẮT BUỘC gọi `const car = Cad.automotiveChassis({ scale: 1.0 }); stage.root.add(car.group);` — đã dựng sẵn vỏ sedan khí động học kính mờ bo cong thật (ExtrudeGeometry có hốc bánh + đèn LED), khung gầm uốn qua cầu, động cơ I4 + két nước + quạt gió + ống xả, hộp số có gân + trục các-đăng quay + cầu vi sai + luồng truyền mô-men `car.torqueFlow`, treo lò xo xoắn ốc 4 bánh + càng chữ A + thước lái, và 4 bánh `forgedWheel` lốp cao su đen + đĩa phanh thép + cùm phanh đỏ Brembo!',
      '- Đăng ký ĐÚNG từng cụm: `stage.registerPart("chassis", car.chassisGroup, ...)`, `stage.registerPart("engine", car.engineGroup, ...)`, `stage.registerPart("drivetrain", car.drivetrainGroup, ...)`, `stage.registerPart("suspension", car.suspensionGroup, ...)`, và ĐẶC BIỆT đăng ký `stage.registerPart("brakeFocus", car.brakeFocusGroup, { anchor: [-1.46, 0.52, 0.88], accent: "ember" })` để chấm ghim `"Phanh đĩa thủy lực"` trỏ CHÍNH XÁC vào cùm phanh đỏ bánh trước-trái (TUYỆT ĐỐI KHÔNG đăng ký chung 4 bánh khiến chấm ghim bị trỏ vào giữa gầm xe!).',
      '- Trả về `{ flows: [car.torqueFlow], onSeek(p, t, params, variant) { car.setDrive({ t, speedRpm: params.rpm, brakeIntensity: ..., explode: variant === "exploded" ? 1 : 0, bump: ... }); } }`.',
    ].join('\n');
  }
  return [
    '=== QUY TẮC CHỐNG VẼ ĐỒ CHƠI CHO MỌI MÔ PHỎNG CAD 3D (ANTI-TOY ENGINEERING REALISM) ===',
    '- KHÔNG ghép khối hộp `BoxGeometry` / trụ trắng trơn kiểu đồ chơi Lego! Luôn ưu tiên dùng các cụm CAD chuẩn kỹ thuật có sẵn (`Cad.forgedWheel`, `Cad.spring`, `Cad.gear`, `Cad.bevelDifferential`, `Cad.planetaryGearset`, `Cad.crankSlider`, `Cad.poppetValve`, `Cad.sparkPlug`, `Cad.automotiveChassis`, `Cad.cutawayCylinder`, `Cad.pipe`, `Cad.flowRibbon`).',
    '- PHÂN TÁCH VẬT LIỆU & HIỆU ỨNG TƯƠNG PHẢN CAO: Lốp/gioăng dùng màu than đậm (`graphite`), trục/đĩa dùng thép sáng, cùm phanh/lửa/nhiệt dùng đỏ-cam rực (`ember`), khí nạp/làm mát dùng xanh dương đậm (`cobalt`) kèm luồng hạt `Cad.flowRibbon` + mũi tên 3D chỉ hướng lực/chuyển động rõ ràng.',
    '- CHẤM GHIM CHÚ THÍCH TRỎ ĐÚNG CHI TIẾT: Với các cụm đối xứng (4 bánh xe, 4 phanh, 2 bên đối xứng), BẮT BUỘC gán `anchor` hoặc tách riêng 1 cụm đại diện (VD: bánh trước-trái) để chấm ghim trỏ trực tiếp lên chi tiết thật, CẤM trỏ vào tâm khoảng không ở giữa!',
  ].join('\n');
}

function chaptersToBeats(
  chapters: SimulationChapterPlan[],
  speechRate: number,
  recommendedEngine: string,
): VideoBeat[] {
  return chapters.map((ch, idx) => ({
    id: ch.id || `sim_ch_${idx + 1}`,
    title: ch.title.replace(/^\d+\.\s*/, '').slice(0, 72),
    visualMode: 'h5-scene',
    diagramPreset: 'layered-cutaway',
    diagramLabels: [ch.calloutLabel, ch.telemetry].filter((x): x is string => Boolean(x && x.trim())).slice(0, 3),
    diagramStage: idx,
    focusX: 0.5,
    focusY: 0.45,
    zoomFrom: 1.0,
    zoomTo: 1.04,
    narration: ch.narration.trim(),
    durationMs: Math.max(4000, estimateVietnameseDurationMs(ch.narration.trim(), speechRate)),
    annotations: [],
    engineHint: recommendedEngine,
    simulationFamily:
      recommendedEngine.startsWith('Cad3DViz') ||
      recommendedEngine.startsWith('ThreeViz') ||
      recommendedEngine.startsWith('PhysicsViz') ||
      recommendedEngine.startsWith('BioMedViz') ||
      recommendedEngine.startsWith('ChemViz')
        ? 'physical-metaphor'
        : 'live-flow-sankey',
    stageShell: 'frameless-canvas',
    visualConcept: ch.focusConcept,
    animationAction: ch.cameraHint ? `Camera ${ch.cameraHint} · bật sáng ${ch.calloutLabel}` : `Bật sáng ${ch.calloutLabel}`,
  }));
}

async function callUniversalJsonLlm(
  settings: StudioProviderSettings,
  systemPrompt: string,
  userPrompt: string,
): Promise<{ text: string; usage: TokenUsageRecord }> {
  if (settings.providerId === 'gemini') {
    const out = await callGeminiOptimized({
      settings,
      systemPrompt,
      userPrompt,
      taskKind: 'storyboard',
      temperature: Math.min(0.45, settings.temperature ?? 0.35),
      responseMimeType: 'application/json',
      timeoutMs: 65_000,
    });
    return {
      text: out.text,
      usage: buildTokenUsageRecord({
        settings,
        stage: 'storyboard',
        inputTokens: out.inputTokens,
        outputTokens: out.outputTokens,
        cachedInputTokens: out.cachedInputTokens,
        thinkingTokens: out.thinkingTokens,
        note: 'Kịch bản Mô phỏng 1 Sân khấu',
      }),
    };
  }

  if (settings.providerId === 'antigravity-cli') {
    const model = resolveFastAgyModel(settings.model);
    const out = await callAgyCli({
      model,
      systemPrompt,
      userPrompt,
      timeoutMs: 90_000,
    });
    return {
      text: out.text,
      usage: buildTokenUsageRecord({
        settings: { ...settings, model: model || settings.model },
        stage: 'storyboard',
        inputTokens: out.inputTokens,
        outputTokens: out.outputTokens,
        cachedInputTokens: out.cachedInputTokens,
        thinkingTokens: out.thinkingTokens,
        note: 'Kịch bản Mô phỏng 1 Sân khấu (AGY)',
      }),
    };
  }

  // OpenAI-compatible & Ollama local
  const base = (settings.baseUrl || '').replace(/\/+$/, '');
  if (settings.providerId === 'ollama-local') {
    const host = base.replace(/\/v1$/i, '') || 'http://127.0.0.1:11434';
    const res = await fetch(`${host}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(180_000),
      body: JSON.stringify({
        model: settings.model,
        stream: false,
        format: 'json',
        think: false,
        options: { temperature: 0.3, num_ctx: 4096, num_predict: 1600 },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    if (!res.ok) throw new Error(`ollama-local HTTP ${res.status}`);
    const data = (await res.json()) as { message?: { content?: string }; prompt_eval_count?: number; eval_count?: number };
    const text = data.message?.content ?? '';
    return {
      text,
      usage: buildTokenUsageRecord({
        settings,
        stage: 'storyboard',
        inputTokens: data.prompt_eval_count ?? Math.round((systemPrompt.length + userPrompt.length) / 4),
        outputTokens: data.eval_count ?? Math.round(text.length / 4),
        note: 'Kịch bản Mô phỏng 1 Sân khấu (Local)',
      }),
    };
  }

  const endpoint = base.endsWith('/v1') ? `${base}/chat/completions` : `${base}/v1/chat/completions`;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (settings.apiKey) headers.Authorization = `Bearer ${settings.apiKey}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    signal: AbortSignal.timeout(90_000),
    body: JSON.stringify({
      model: settings.model,
      temperature: 0.35,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`${settings.providerId} HTTP ${res.status}: ${errText.slice(0, 180)}`);
  }
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };
  const text = data.choices?.[0]?.message?.content ?? '';
  return {
    text,
    usage: buildTokenUsageRecord({
      settings,
      stage: 'storyboard',
      inputTokens: data.usage?.prompt_tokens ?? Math.round((systemPrompt.length + userPrompt.length) / 4),
      outputTokens: data.usage?.completion_tokens ?? Math.round(text.length / 4),
      note: 'Kịch bản Mô phỏng 1 Sân khấu',
    }),
  };
}

function parsePlanJson(raw: string): {
  title?: string;
  subtitle?: string;
  chapters?: Array<Partial<SimulationChapterPlan>>;
} {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '');
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  const jsonSlice = firstBrace >= 0 && lastBrace > firstBrace ? cleaned.slice(firstBrace, lastBrace + 1) : cleaned;
  return JSON.parse(jsonSlice) as {
    title?: string;
    subtitle?: string;
    chapters?: Array<Partial<SimulationChapterPlan>>;
  };
}

/**
 * Step 1: Generates a tight 4–5 chapter narrated plan for ONE continuous simulation stage (~600 output tokens).
 */
export async function generateSimulationPlanWithSettings(
  settings: StudioProviderSettings,
  input: {
    prompt: string;
    domain?: string;
    dimensionMode?: SimulationDimensionMode;
    speechRate?: number;
    assets?: IngestedAsset[];
  },
): Promise<SimulationPlanResult> {
  const recommendedEngine = resolveSingleStageEngine(input.prompt, input.dimensionMode ?? 'auto');
  const speechRate = input.speechRate ?? 1.0;

  const docContext = (input.assets || [])
    .filter((a) => a.extractedText && a.extractedText.trim())
    .map((a) => `[Tài liệu: ${a.name}]\n${a.extractedText!.slice(0, 6000)}`)
    .join('\n\n');

  const systemPrompt = [
    'Bạn là Đạo diễn Mô phỏng Khoa học & Kỹ thuật cho AI Lecture Video Studio.',
    'Nhiệm vụ: Thiết kế kịch bản cho **1 SÂN KHẤU MÔ PHỎNG DUY NHẤT** (KHÔNG cắt chuyển slide rời rạc!) có 4 hoặc 5 mốc giảng tuần tự.',
    'Trên CÙNG 1 mô hình/cơ chế đó, mỗi mốc chỉ dịch chuyển góc nhìn, bật sáng bộ phận/trạng thái đang giảng, đổi nhãn chú thích và đọc lời thuyết minh tiếng Việt sắc nét.',
    'Trả về DUY NHẤT JSON đúng cấu trúc:',
    '{',
    '  "title": "Tiêu đề ngắn gọn <= 65 ký tự",',
    '  "subtitle": "NHÃN LĨNH VỰC NGẮN VIẾT HOA <= 42 KÝ TỰ",',
    '  "chapters": [',
    '    {',
    '      "title": "1. Tiêu đề mốc <= 48 ký tự",',
    '      "narration": "Lời đọc tiếng Việt tự nhiên 20–34 từ, câu ngắn gọn, đọc công thức thành lời (KHÔNG chứa ký hiệu LaTeX thô hay markdown)",',
    '      "focusConcept": "Mô tả bộ phận/trạng thái biến đổi trên sân khấu ở mốc này",',
    '      "calloutLabel": "Nhãn chú thích ngắn <= 4 từ gắn trực tiếp lên vật thể",',
    '      "telemetry": "1–2 thông số kỹ thuật ngắn (VD: VẬN TỐC 48 m/s · ΔP -14 kPa)",',
    '      "cameraHint": "hero | closeup | cutaway | overview"',
    '    }',
    '  ]',
    '}',
    'QUY TẮC: Bám 100% khoa học & số liệu thực (nếu có tài liệu đính kèm, giữ nguyên số liệu gốc, không bịa). Đúng 4 hoặc 5 chapters.',
    'CHUYỂN ĐỘNG TRIỆT ĐỂ: Trong trường `focusConcept` của MỖI chapter, mô tả rõ 1 chuyển động sống cụ thể (VD: dòng hạt/ion chảy từ A sang B, sóng dao động, cung tầm với co giãn, vật trượt/xoay, nhánh mạch đóng cắt) thay vì chỉ ghi "hiển thị tĩnh"!',
  ].join('\n');

  const userPrompt = [
    `Chủ đề mô phỏng người dùng yêu cầu: ${input.prompt}`,
    `Động cơ mô phỏng dự kiến: ${recommendedEngine}`,
    docContext ? `\nHọc liệu tham khảo đính kèm:\n${docContext}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const { text, usage } = await callUniversalJsonLlm(settings, systemPrompt, userPrompt);
  const parsed = parsePlanJson(text);
  const rawChapters = Array.isArray(parsed.chapters) ? parsed.chapters.slice(0, 5) : [];

  const chapters: SimulationChapterPlan[] =
    rawChapters.length >= 2
      ? rawChapters.map((c, i) => ({
          id: `sim_ch_${i + 1}`,
          title: String(c.title || `${i + 1}. Giai đoạn ${i + 1}`).trim(),
          narration: String(c.narration || input.prompt).trim(),
          focusConcept: String(c.focusConcept || c.title || '').trim(),
          calloutLabel: String(c.calloutLabel || c.title || `Mốc ${i + 1}`).trim().slice(0, 32),
          telemetry: c.telemetry ? String(c.telemetry).trim().slice(0, 44) : undefined,
          cameraHint: c.cameraHint ? String(c.cameraHint).trim() : 'hero',
        }))
      : [
          {
            id: 'sim_ch_1',
            title: '1. Tổng quan cấu tạo',
            narration: `Khám phá cấu tạo tổng thể của ${input.prompt} với các thành phần cốt lõi kết nối đồng bộ trên cùng một sân khấu trực quan.`,
            focusConcept: 'Tổng quan toàn bộ hệ thống',
            calloutLabel: 'Cấu tạo chính',
          },
          {
            id: 'sim_ch_2',
            title: '2. Cơ chế vận hành cốt lõi',
            narration: `Quan sát chuyển động và tương tác trực tiếp giữa các bộ phận khi hệ thống kích hoạt trạng thái làm việc.`,
            focusConcept: 'Chuyển động và truyền năng lượng/dữ liệu',
            calloutLabel: 'Cơ chế chính',
          },
          {
            id: 'sim_ch_3',
            title: '3. Biến đổi thông số trọng tâm',
            narration: `Theo dõi sự thay đổi của các đại lượng đặc trưng ở điểm then chốt giúp tạo ra hiệu ứng mong muốn.`,
            focusConcept: 'Điểm then chốt biến đổi thông số',
            calloutLabel: 'Điểm then chốt',
          },
          {
            id: 'sim_ch_4',
            title: '4. Trạng thái đầu ra & Ứng dụng',
            narration: `Tổng hợp toàn bộ chu trình khép kín và kết quả đầu ra thực tiễn của cơ chế mô phỏng này.`,
            focusConcept: 'Toàn cảnh chu trình khép kín',
            calloutLabel: 'Kết quả đầu ra',
          },
        ];

  const title = String(parsed.title || input.prompt).trim().slice(0, 72);
  const subtitle = String(parsed.subtitle || 'MÔ PHỎNG ĐỘNG TRỰC QUAN').trim().slice(0, 48);
  const beats = chaptersToBeats(chapters, speechRate, recommendedEngine);

  return {
    title,
    subtitle,
    recommendedEngine,
    chapters,
    beats,
    usage,
  };
}

/**
 * Step 2: Generates the SINGLE continuous HTML5/WebGL/SVG stage synchronized to ALL chapters
 * via `window.__SIM_PHASE_STARTS__` + `window.__seek(p)` (reusing our battle-tested H5 generator + Chromium verifier!).
 */
export async function generateSingleStageHtmlWithSettings(
  settings: StudioProviderSettings,
  input: {
    title: string;
    subtitle?: string;
    prompt: string;
    domain: string;
    aspectRatio: AspectRatio;
    themeId: VideoThemeId;
    recommendedEngine: string;
    beats: VideoBeat[];
    assets?: IngestedAsset[];
    customInstruction?: string;
  },
): Promise<{ html: string; usage?: TokenUsageRecord }> {
  const phaseStarts = computeSimulationPhaseStarts(input.beats);
  const recipe = SPECIALIZED_DOMAIN_RECIPE_CATALOG[input.recommendedEngine] || '';

  const phaseScheduleLines = input.beats
    .map((b, i) => {
      const startPct = Math.round((phaseStarts[i] ?? i / Math.max(1, input.beats.length)) * 100);
      const nextPct = i + 1 < phaseStarts.length ? Math.round(phaseStarts[i + 1] * 100) : 100;
      return `  - Mốc ${i + 1} [p = ${(phaseStarts[i] ?? 0).toFixed(2)}..${(phaseStarts[i + 1] ?? 1).toFixed(2)} (${startPct}%→${nextPct}%)]: "${b.title}" | Nhãn chú thích: "${b.diagramLabels?.[0] || b.title}" | Chuyển động: ${b.visualConcept || b.narration.slice(0, 90)}`;
    })
    .join('\n');

  const combinedNarration = input.beats.map((b, i) => `[Mốc ${i + 1}] ${b.narration}`).join(' ');
  const totalDurationMs = input.beats.reduce((sum, b) => sum + (b.durationMs || 5000), 0);

  const syntheticMasterBeat: VideoBeat = {
    id: input.beats[0]?.id || 'sim_master',
    title: input.title,
    visualMode: 'h5-scene',
    diagramPreset: 'layered-cutaway',
    diagramLabels: input.beats.map((b) => b.diagramLabels?.[0] || b.title).slice(0, 5),
    diagramStage: 0,
    focusX: 0.5,
    focusY: 0.45,
    zoomFrom: 1,
    zoomTo: 1.05,
    narration: combinedNarration,
    durationMs: totalDurationMs,
    annotations: [],
    engineHint: input.recommendedEngine,
    simulationFamily:
      input.recommendedEngine.startsWith('Cad3DViz') ||
      input.recommendedEngine.startsWith('ThreeViz') ||
      input.recommendedEngine.startsWith('PhysicsViz') ||
      input.recommendedEngine.startsWith('BioMedViz') ||
      input.recommendedEngine.startsWith('ChemViz')
        ? 'physical-metaphor'
        : 'live-flow-sankey',
    stageShell: 'frameless-canvas',
    visualConcept: `Sân khấu mô phỏng liên tục 1 trang duy nhất cho "${input.title}" gồm ${input.beats.length} mốc chuyển động nối tiếp nhau.`,
    animationAction: `window.__seek(p) điều khiển mượt toàn bộ ${input.beats.length} giai đoạn trên CÙNG 1 mô hình duy nhất.`,
  };

  const isDarkSurface = input.themeId === 'obsidian-dark' || input.themeId === 'midnight-tech';
  const surfaceLabel =
    input.themeId === 'obsidian-dark'
      ? 'Tối Obsidian (#111317)'
      : input.themeId === 'midnight-tech'
        ? 'Xanh Đêm Kỹ thuật (#0B1222)'
        : input.themeId === 'cream-editorial'
          ? 'Giấy Kem Học thuật (#F6F5F0)'
          : 'Trắng Studio (#F8FAFC)';
  const singleStageInstruction = [
    '=== CHẾ ĐỘ 1 SÂN KHẤU MÔ PHỎNG DUY NHẤT (SINGLE-STAGE CONTINUOUS SIMULATION) ===',
    `BỀ MẶT NỀN CHUẨN (${isDarkSurface ? 'GIAO DIỆN TỐI' : 'GIAO DIỆN SÁNG'} — ${surfaceLabel}): TUYỆT ĐỐI KHÔNG tự tô nền màu sặc sỡ (xanh mint, tím, đỏ, vàng đậm) lên body/.st-canvas — dùng nền trong suốt hoặc đúng biến var(--st-bg)/var(--st-ink) để đồng bộ 100% khi đổi giữa 4 nền chuẩn (Trắng Studio, Giấy Kem, Tối Obsidian, Xanh Đêm)!`,
    'HIỂN THỊ TỨC THÌ NGAY TỪ KHUNG ĐẦU (p = 0.0): TUYỆT ĐỐI KHÔNG dùng gsap.from(".h5-title" / ".h5-header" / "#sim" / ".h5-stage", { opacity: 0 }) làm ẩn tiêu đề hay sân khấu ở p = 0 — toàn bộ tiêu đề và mô hình phải hiện rõ 100% ngay từ p = 0.0 (chỉ đổi trạng thái/chuyển động/bật sáng bộ phận khi p chạy từ 0 → 1).',
    `Xây dựng ĐÚNG 1 sân khấu trực quan toàn khung (<div class="h5-stage" data-archetype="frameless-canvas" data-shell="frameless-canvas">) với <div class="st-canvas" id="sim" style="min-height:310px"></div> và 1 dòng .st-caption ngắn gọn.`,
    `Tuyệt đối KHÔNG chia thành nhiều hộp thẻ rời rạc — toàn bộ ${input.beats.length} mốc phải diễn ra LIÊN TỤC trên CÙNG 1 mô hình/cơ chế duy nhất theo tiến độ window.__seek(p) (p chạy từ 0.0 → 1.0):`,
    phaseScheduleLines,
    '=== 5 LUẬT VÀNG CHUYỂN ĐỘNG & ĐỒ HỌA MÔ PHỎNG (BẮT BUỘC CHO MỌI NGÀNH) ===',
    '1. CHUYỂN ĐỘNG SỐNG 60FPS LIÊN TỤC (CẤM ĐỨNG IM NHƯ ẢNH CHỤP): Hệ thống ĐÃ nhúng sẵn `window.SimMotion` trong `<head>` (TUYỆT ĐỐI CẤM tự khai báo `window.SimMotion = {}`!). Khi tự vẽ SVG/Canvas (`custom-svg-metaphor` hoặc mở rộng engine), BẮT BUỘC tạo vòng lặp `SimMotion.createRafLoop((dt, clockSec) => { ... })` (tự dừng sạch khi quay MP4 headless qua `SimMotion.isHeadlessCapture()`) để duy trì hoạt cảnh sống 60fps ngay cả khi tạm dừng ở 1 mốc: dòng hạt phát sáng (`SimMotion.renderStreamParticles(layer, pts, clk, { count, speed, color })`), sóng dao động (`SimMotion.buildSineWavePath(x1,y1,x2,y2,amp,cycles,clk*4)`), tia xung điểm chạm (`SimMotion.renderImpactSpark(layer, x, y, clk, color)`), vẽ nét nối tiếp (`SimMotion.drawStroke(pathEl, frac)`), và lò xo mượt (`SimMotion.stepSpring(...)`).',
    '2. ĐO KÍCH THƯỚC & LIÊN KẾT CHUẨN MÉP VẬT THỂ (0 MM LƠ LỬNG): Mọi đường đo khoảng cách, mũi tên truyền lực/tín hiệu phải bám CHÍNH XÁC tọa độ mép vật thể A `(x1, y1)` ↔ mép vật thể B `(x2, y2)`, có gạch chặn vuông góc + chấm neo (ưu tiên gọi 1 dòng `SimMotion.drawExactDim(layer, { x1, y1, x2, y2, label, color, isDark, bandW, clockSec })`). CẤM vẽ đường đo lơ lửng giữa khoảng trống.',
    '3. GHI CHÚ TÁCH RỜI + ĐƯỜNG GIÓNG TRỎ VÀO (CẤM CHỮ ĐÈ LÊN ĐƯỜNG ĐO): TUYỆT ĐỐI KHÔNG đặt hộp nhãn/pill đè lên giữa đường đo, mũi tên dòng chảy hay hình vẽ chính! Luôn tách nhãn ra khoảng trống thoáng rồi kẻ đường gióng mảnh trỏ vào tâm điểm (dùng `SimMotion.drawCalloutLeader(layer, { ax, ay, tx, ty, text, color, isDark })`), giữ khoảng cách giữa các nhãn >= 16px.',
    '4. TẬP TRUNG TỪNG MỐC (DIM & ILLUMINATE): Dùng `const step = SimMotion.resolveActiveStep(p, N)` trong `window.__seek(p)`. Ở mỗi mốc giảng, bật sáng 100% (`opacity: 1`) đối tượng + ghi chú + luồng chuyển động của ĐÚNG mốc đang đọc, làm dịu các phần chưa/đã giảng (`opacity: 0.35–0.42`) để mắt người học tập trung tuyệt đối; chỉ bật sáng toàn bộ ở mốc Tổng quan cuối cùng.',
    '5. TƯƠNG TÁC TUNE / SO SÁNH VẬT LÝ THẬT (KHÔNG TỰ VẼ INPUT TRONG #SIM): KHÔNG tự đặt thẻ `<input>`/`<button>` thô bên trong `#sim`; nếu tự vẽ SVG/Canvas, hãy gắn `window.__SIM_CTRL__` + gọi `SimMotion.emitMeta(ctrl)` khai báo 1–2 thanh trượt `controls: [{ id, label, min, max, step, value, unit }]` hoặc `variants` để thanh công cụ Trình chiếu tự hiện nút **Tune / So sánh** — và khi người dùng kéo thanh trượt, hình học/đồ thị/tốc độ dòng chảy PHẢI biến đổi vật lý thật theo tham số (không chỉ đổi chữ!).',
    'ĐỒNG BỘ THỜI GIAN THẬT VỚI GIỌNG ĐỌC (ĐA NGÀNH):',
    '- Nếu dùng `Cyber3DViz.assemble`, `Cad3DViz.assemble`, `TactileViz.assemble`, `TactileViz.layerFlow`, `AlgoViz.tactileRail` hoặc `AlgoViz.tactileFlow`: thư viện TỰ ĐỘNG đọc `window.__SIM_PHASE_STARTS__` — chỉ cần truyền đúng số lượng `phases` (hoặc `steps`) bằng ĐÚNG số mốc ở trên!',
    input.recommendedEngine === 'Cyber3DViz.assemble' ||
    input.recommendedEngine === 'Cad3DViz.assemble' ||
    input.recommendedEngine === 'TactileViz.assemble' ||
    input.recommendedEngine === 'TactileViz.layerFlow'
      ? `- CHẾ ĐỘ TRÌNH CHIẾU TƯƠNG TÁC + TUNE + THỬ NGAY (\`${input.recommendedEngine}\`): KHÔNG tự vẽ \`<input>\`/\`<button>\` bên trong \`#sim\`; thay vào đó BẮT BUỘC khai báo \`variants: [{ name, label, defaults }]\` (2 kịch bản so sánh thực tế), 1–2 thanh trượt \`controls: [{ id, label, min, max, step, unit, defaultValue }]\` đọc chung qua hàm \`simModel(params, variant, ...)\`, và \`getTelemetry\` đồng bộ để Shell trình chiếu tự hiển thị thanh Tune, nút Thử ngay (Now You Try), So sánh & 4 nền Trắng/Tối Obsidian (vẫn giữ khung hình quay MP4 sạch 100%).`
      : '',
    input.recommendedEngine === 'Cyber3DViz.assemble'
      ? buildComputing3DBlueprint(`${input.title} ${input.prompt}`)
      : input.recommendedEngine === 'Cad3DViz.assemble'
        ? buildMechanicalKinematicBlueprint(`${input.title} ${input.prompt}`)
        : input.recommendedEngine === 'TactileViz.assemble'
          ? buildTactileInstrumentBlueprint(`${input.title} ${input.prompt}`)
          : input.recommendedEngine === 'TactileViz.layerFlow'
            ? '=== BẢN VẼ 2D LUỒNG DỮ LIỆU TỪNG TẦNG BẮT BUỘC (`TactileViz.layerFlow`) ===\n- BẮT BUỘC dùng `TactileViz.layerFlow("#sim", { title, stackLabel, layers: [...], steps: [...], variants: [...] })` — hiển thị rõ 100% từng tầng cùng mô tả vai trò, viên gói tin trượt dọc trục quang qua từng tầng, thanh PDU đóng gói/bóc tách Header trực tiếp và sóng bit 0/1 ở tầng vật lý. Số phần tử trong `steps` PHẢI bằng ĐÚNG số mốc của bài!'
            : '',
    '- Nếu dùng bất kỳ thư viện chuyên ngành nào khác (`FinanceViz`, `PhysicsViz`, `ChemViz`, `BioMedViz`, `CivilViz`, `InteriorViz`, `MathViz`, `ThreeViz`, `ProjectViz`, `HospitalityViz`, `HanziViz`, `EditorialViz`, `DesignViz`, `GeoViz`, `EChartsViz`, `MetaphorViz`, `WhiteboardViz`, `SimViz`, `SketchViz`, `FlowLayout`) hoặc SVG+GSAP+SimMotion: khởi tạo `const viz = ...` ĐÚNG 1 LẦN trong `#sim`, TUYỆT ĐỐI KHÔNG tự chèn thêm thẻ `position:absolute` đè lên góc trên của `#sim` (vì thư viện đã tự vẽ HUD và chú thích), và trong `window.__seek(p)` gọi `if (viz && viz.setProgress) viz.setProgress(p)` ĐỒNG THỜI đọc `const starts = window.__SIM_PHASE_STARTS__ || [...]` để cập nhật ngay dòng `.st-caption` theo đúng mốc đang đọc!',
    '- TÍNH ĐÚNG ĐẮN KHOA HỌC & SỐ LIỆU: Dùng đúng số liệu trong prompt/tài liệu đính kèm (nếu là bài nguyên lý định tính không có bảng số liệu thô, dùng chế độ định tính chuẩn của thư viện — tuyệt đối không bịa thống kê giả).',
    recipe ? `\nCÔNG THỨC ĐỘNG CƠ ƯU TIÊN (${input.recommendedEngine}):\n${recipe}` : '',
    input.customInstruction ? `\nYÊU CẦU CHỈNH SỬA THÊM TỪ GIẢNG VIÊN:\n${input.customInstruction}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const h5Result = await generateH5SceneWithSettings(settings, {
    projectTitle: input.title,
    domain: input.domain || 'auto',
    aspectRatio: input.aspectRatio,
    themeId: input.themeId,
    beat: syntheticMasterBeat,
    lessonPrompt: input.prompt,
    beatIndex: 0,
    totalBeats: 1,
    customInstruction: singleStageInstruction,
    sourceExcerpt: (input.assets || [])
      .map((a) => a.extractedText || '')
      .filter(Boolean)
      .join('\n')
      .slice(0, 8000) || undefined,
    renderMode: 'creative',
  });

  return {
    html: sanitizeH5Html(h5Result.h5Html),
    usage: h5Result.usage,
  };
}

/**
 * Full 1-shot Single-Stage Simulation generation (Demo showcase OR live AI 2-step pipeline).
 */
export async function generateFullSingleStageSimulation(
  settings: StudioProviderSettings,
  input: {
    prompt: string;
    domain?: string;
    aspectRatio: AspectRatio;
    dimensionMode?: SimulationDimensionMode;
    themeId: VideoThemeId;
    speechRate?: number;
    assets?: IngestedAsset[];
    customInstruction?: string;
  },
): Promise<SingleStageSimulationOutput> {
  const speechRate = input.speechRate ?? 1.0;
  const dimensionMode: SimulationDimensionMode = input.dimensionMode ?? 'auto';

  // Whenever the prompt matches one of our pixel-verified, scientifically exact curated showcases
  // without attached custom docs or custom rewrite instructions, deliver it immediately (0 tokens, 0 runtime bugs)!
  // Custom topics, attached documents, or teacher edits always run the full live AI 2-step pipeline.
  const hasDocs = Boolean(input.assets?.some((a) => a.extractedText && a.extractedText.trim().length > 20));
  const curated = !hasDocs && !input.customInstruction ? matchCuratedSingleStageShowcase(input.prompt, speechRate, dimensionMode) : null;
  if (curated) {
    return curated;
  }
  if (!hasConfiguredLiveAiProvider(settings)) {
    // Default fallback showcase in Demo mode when user tries any custom prompt without API key
    return buildCuratedTurbofanShowcase(speechRate);
  }

  // Live AI 2-step pipeline: ~70% fewer tokens than 12-scene lecture!
  const plan = await generateSimulationPlanWithSettings(settings, {
    prompt: input.prompt,
    domain: input.domain,
    dimensionMode,
    speechRate,
    assets: input.assets,
  });

  const stage = await generateSingleStageHtmlWithSettings(settings, {
    title: plan.title,
    subtitle: plan.subtitle,
    prompt: input.prompt,
    domain: input.domain || 'auto',
    aspectRatio: input.aspectRatio,
    themeId: input.themeId,
    recommendedEngine: plan.recommendedEngine,
    beats: plan.beats,
    assets: input.assets,
    customInstruction: input.customInstruction,
  });

  const beats = plan.beats.map((b, i) =>
    i === 0 ? { ...b, h5Html: stage.html, h5TemplateId: 'single-stage-sim' } : b,
  );
  const usages = [plan.usage, stage.usage].filter((u): u is TokenUsageRecord => Boolean(u));

  return {
    title: plan.title,
    subtitle: plan.subtitle,
    recommendedEngine: plan.recommendedEngine,
    beats,
    sharedStageHtml: stage.html,
    usages,
  };
}
