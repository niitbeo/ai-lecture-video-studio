/**
 * Structured Scene DSL Compiler (OpenMAIC-inspired Hybrid Architecture)
 *
 * Instead of asking an LLM to hand-code 250+ lines of fragile SVG coordinates and CSS
 * layout for standard academic visual scenes (charts, waterfalls, matrices, system flows,
 * T-accounts, geo routes, comparisons, checklists), the AI emits a compact ~20-line JSON
 * Scene DSL spec (~65-80% fewer output tokens!) and this deterministic TypeScript compiler
 * assembles a pixel-perfect, WCAG-checked, 16:9 & 9:16 responsive, 60fps GSAP H5 scene
 * backed by our local offline libraries (ChartViz, GeoViz, TechIcons, FlowLayout, DomainIcons, MathViz).
 */

import type { AspectRatio, VideoThemeId } from '@/core/video-dsl';
import { getVideoTheme } from '@/core/video-dsl';
import type { SourceGroundingMode } from '@/core/source-grounding';

export type H5RenderMode = 'auto' | 'structured' | 'creative';

export type SceneDslTemplateId =
  | 'chart-waterfall'
  | 'chart-line'
  | 'chart-bar'
  | 'chart-donut'
  | 'architecture-flow'
  | 'matrix-2x2'
  | 't-account-ledger'
  | 'geo-route'
  | 'comparison-vs'
  | 'steps-checklist'
  | 'funnel-filter'
  | 'swimlane-handoff'
  | 'pitfall-track'
  | 'code-diff-terminal'
  | 'concept-spotlight'
  | 'takeaway-bridge'
  | 'elk-diagram'
  | 'live-code-sim';

export type AccentTone = 'blue' | 'green' | 'amber' | 'red' | 'purple' | 'cyan';

export interface SceneCardItem {
  title: string;
  body: string;
  value?: string;
  badge?: string;
  icon?: string;
  accent?: AccentTone;
}

export interface SceneHeroKpi {
  label: string;
  value: string;
  desc?: string;
  delta?: string;
  tone?: AccentTone;
}

export interface SceneDslBase {
  template: SceneDslTemplateId;
  kicker?: string;
  title: string;
}

export interface ChartWaterfallDsl extends SceneDslBase {
  template: 'chart-waterfall';
  chartTitle: string;
  badge?: string;
  labels: string[];
  values: (number | null)[];
  isTotal?: boolean[];
  unit?: string;
  heroKpi?: SceneHeroKpi;
  summaryRows?: Array<{ label: string; value: string; tone?: AccentTone; bold?: boolean }>;
  cards?: SceneCardItem[];
}

export interface ChartLineDsl extends SceneDslBase {
  template: 'chart-line';
  chartTitle: string;
  unit?: string;
  labels: string[];
  datasets: Array<{ label: string; data: (number | null)[]; color?: string; fill?: boolean }>;
  heroKpi?: SceneHeroKpi;
  cards?: SceneCardItem[];
}

export interface ChartBarDsl extends SceneDslBase {
  template: 'chart-bar';
  chartTitle: string;
  labels: string[];
  datasets: Array<{ label: string; data: (number | null)[]; color?: string }>;
  unit?: string;
  horizontal?: boolean;
  cards?: SceneCardItem[];
}

export interface ChartDonutDsl extends SceneDslBase {
  template: 'chart-donut';
  chartTitle: string;
  labels: string[];
  values: number[];
  centerText: string;
  centerSub?: string;
  banner?: { title: string; subtitle?: string };
  cards?: SceneCardItem[];
}

export interface ArchitectureFlowDsl extends SceneDslBase {
  template: 'architecture-flow';
  diagramTitle?: string;
  iconPack?: 'tech' | 'domain';
  nodes: Array<{
    id: string;
    label: string;
    sub?: string;
    icon?: string;
    accent?: AccentTone;
  }>;
  edges: Array<{
    from: string;
    to: string;
    label?: string;
    accent?: AccentTone;
    dashed?: boolean;
    blocked?: boolean;
  }>;
  cards?: SceneCardItem[];
}

export interface Matrix2x2Dsl extends SceneDslBase {
  template: 'matrix-2x2';
  xAxis: { label?: string; low: string; high: string };
  yAxis: { low: string; high: string };
  /** Order: [topLeft, topRight, bottomLeft, bottomRight] */
  quadrants: Array<{
    title: string;
    badge?: string;
    body: string;
    footer?: string;
    icon?: string;
    accent?: AccentTone;
    muted?: boolean;
  }>;
  footerKpi?: { label: string; value: string };
}

export interface TAccountLedgerDsl extends SceneDslBase {
  template: 't-account-ledger';
  accounts: Array<{
    name: string;
    debitHeader?: string;
    creditHeader?: string;
    debits: Array<{ label: string; amount: string }>;
    credits: Array<{ label: string; amount: string }>;
    totalDebit?: string;
    totalCredit?: string;
  }>;
  equation?: {
    leftLabel: string;
    leftValue: string;
    rightLabel: string;
    rightValue: string;
    statusText?: string;
  };
  cards?: SceneCardItem[];
}

export interface GeoRouteDsl extends SceneDslBase {
  template: 'geo-route';
  region?: 'vietnam' | 'world';
  stops: Array<{
    id: string;
    label: string;
    lat?: number;
    latitude?: number;
    lon?: number;
    lng?: number;
    longitude?: number;
    x?: number;
    y?: number;
    hub?: string;
    title?: string;
    desc?: string;
    icon?: string;
  }>;
}

export interface ComparisonVsDsl extends SceneDslBase {
  template: 'comparison-vs';
  left: {
    title: string;
    badge?: string;
    subtitle?: string;
    accent?: AccentTone;
    points: string[];
  };
  right: {
    title: string;
    badge?: string;
    subtitle?: string;
    accent?: AccentTone;
    points: string[];
  };
  tableRows?: Array<{ criteria: string; leftVal: string; rightVal: string }>;
}

export interface StepsChecklistDsl extends SceneDslBase {
  template: 'steps-checklist';
  formula?: { latex: string; caption?: string };
  steps: Array<{
    num?: string;
    title: string;
    desc: string;
    badge?: string;
    icon?: string;
    accent?: AccentTone;
  }>;
  takeaway?: { label: string; text: string };
}

export interface FunnelFilterDsl extends SceneDslBase {
  template: 'funnel-filter';
  stages: Array<{
    label: string;
    title: string;
    desc: string;
    accent?: AccentTone;
  }>;
  output: {
    label?: string;
    title: string;
    accent?: AccentTone;
  };
}

export interface SwimlaneHandoffDsl extends SceneDslBase {
  template: 'swimlane-handoff';
  lanes: Array<{
    role: string;
    badge?: string;
    accent?: AccentTone;
    steps: Array<{ num?: string; title: string; sub?: string }>;
  }>;
  handoffNote?: string;
  cards?: SceneCardItem[];
}

export interface PitfallTrackDsl extends SceneDslBase {
  template: 'pitfall-track';
  trackLabel?: string;
  steps: Array<{ num: string; label: string; skipped?: boolean }>;
  arcLabel?: string;
  pitfalls: Array<{
    badge?: string;
    title: string;
    behavior: string;
    consequence: string;
    accent?: AccentTone;
  }>;
}

export interface CodeDiffTerminalDsl extends SceneDslBase {
  template: 'code-diff-terminal';
  fileName?: string;
  lines: Array<{ kind?: 'ctx' | 'del' | 'add'; text: string }>;
  consoleTitle?: string;
  consoleLines?: Array<{ text: string; tone?: 'ok' | 'err' | 'info' }>;
  cards?: SceneCardItem[];
}

export interface ConceptSpotlightDsl extends SceneDslBase {
  template: 'concept-spotlight';
  center: {
    badge?: string;
    title: string;
    subtitle?: string;
    accent?: AccentTone;
  };
  satellites: Array<{
    label?: string;
    title: string;
    desc: string;
    accent?: AccentTone;
  }>;
  footerNote?: string;
}

export interface TakeawayBridgeDsl extends SceneDslBase {
  template: 'takeaway-bridge';
  coreRule: {
    badge?: string;
    headline: string;
    detail: string;
    accent?: AccentTone;
  };
  keyPillars?: Array<{ title: string; desc: string; accent?: AccentTone }>;
  nextEpisode?: {
    badge?: string;
    title: string;
    preview: string;
  };
}

export type SceneDslSpec =
  | ChartWaterfallDsl
  | ChartLineDsl
  | ChartBarDsl
  | ChartDonutDsl
  | ArchitectureFlowDsl
  | Matrix2x2Dsl
  | TAccountLedgerDsl
  | GeoRouteDsl
  | ComparisonVsDsl
  | StepsChecklistDsl
  | FunnelFilterDsl
  | SwimlaneHandoffDsl
  | PitfallTrackDsl
  | CodeDiffTerminalDsl
  | ConceptSpotlightDsl
  | TakeawayBridgeDsl;

export type SceneSkinId =
  | 'universal-clean'
  | 'hotel-luxury'
  | 'tourism-coastal'
  | 'language-indigo'
  | 'finance-economist'
  | 'logistics-blueprint'
  | 'medical-clinical'
  | 'tech-cyber'
  | 'cinema-spotlight';

export type SceneLayoutVariant = 'split-left' | 'split-right' | 'bento-top' | 'grid-2x2';

export interface CompileSceneDslOptions {
  themeId?: VideoThemeId;
  aspectRatio?: AspectRatio;
  channelDnaId?: string;
  domain?: string;
  beatIndex?: number;
  layoutVariant?: SceneLayoutVariant;
  /** Only render `takeaway-bridge` nextEpisode card when true (default false unless an explicit next chapter exists!) */
  allowNextEpisodeBridge?: boolean;
}

const VALID_TEMPLATES = new Set<SceneDslTemplateId>([
  'chart-waterfall',
  'chart-line',
  'chart-bar',
  'chart-donut',
  'architecture-flow',
  'matrix-2x2',
  't-account-ledger',
  'geo-route',
  'comparison-vs',
  'steps-checklist',
  'funnel-filter',
  'swimlane-handoff',
  'pitfall-track',
  'code-diff-terminal',
  'concept-spotlight',
  'takeaway-bridge',
]);

function esc(s: unknown): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escMd(s: unknown): string {
  return esc(s)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code style="font-family:ui-monospace,monospace;font-size:0.92em;padding:1px 4px;border-radius:4px;background:rgba(148,163,184,0.16);">$1</code>');
}

function safeJson(obj: unknown): string {
  return JSON.stringify(obj).replace(/<\/script>/gi, '<\\/script>');
}

function accentColor(tone: AccentTone | undefined, isDark: boolean): string {
  const mapDark: Record<AccentTone, string> = {
    blue: '#38BDF8',
    cyan: '#22D3EE',
    green: '#34D399',
    amber: '#FBBF24',
    red: '#F87171',
    purple: '#A78BFA',
  };
  const mapLight: Record<AccentTone, string> = {
    blue: '#0369A1',
    cyan: '#0E7490',
    green: '#047857',
    amber: '#B45309',
    red: '#DC2626',
    purple: '#7C3AED',
  };
  const key = tone && mapLight[tone] ? tone : 'blue';
  return isDark ? mapDark[key] : mapLight[key];
}

function isDarkThemeId(themeId?: VideoThemeId, _channelDnaId?: string): boolean {
  const theme = getVideoTheme(themeId);
  const bg = (theme.bgTop || '').toLowerCase();
  if (bg.startsWith('#')) {
    const hex = bg.slice(1);
    const full = hex.length === 3 ? hex.split('').map((c) => c + c).join('') : hex;
    const r = parseInt(full.slice(0, 2), 16) || 240;
    const g = parseInt(full.slice(2, 4), 16) || 240;
    const b = parseInt(full.slice(4, 6), 16) || 240;
    return (0.299 * r + 0.587 * g + 0.114 * b) < 130;
  }
  return false;
}

/**
 * Smart Opt-In Hybrid Router:
 * - DEFAULT = Creative Visual H5 Simulation (Raw H5 with MathViz / ThreeViz / TechIcons / FlowLayout / ChartViz / GeoViz),
 *   so AI thinks freely and crafts vivid bespoke simulations for algorithms (Gradient Descent, Sorting, Neural Nets),
 *   math, physics, electronics, biology, architecture, and any creative subject!
 * - OPT-IN Structured Scene DSL ONLY for pure data/chart/business/map/ledger/matrix scenes where rigid
 *   geometry accuracy (0% downward bars, exact maps, exact T-accounts) beats freeform drawing!
 */
export function shouldUseStructuredDsl(input: {
  renderMode?: H5RenderMode;
  h5Mode?: 'standard' | 'opening-intro';
  isClosingScene?: boolean;
  hasReferenceImage?: boolean;
  sceneKind?: string;
  domain: string;
  projectTitle: string;
  beatTitle: string;
  narration: string;
  customInstruction?: string;
}): boolean {
  if (input.h5Mode === 'opening-intro') return false;
  if (input.renderMode === 'structured') return true;
  if (input.renderMode === 'creative') return false;
  if (input.hasReferenceImage) return false;

  // Creative-First Visual Explainer Router (3Blue1Brown / Kurzgesagt / TED-Ed + Chromium Pixel Gate):
  // - DEFAULT (~75-85% of beats): Creative Visual Raw H5! AI acts as a Motion Graphics Director crafting
  //   bespoke animated SVG illustrations, visual metaphors, sketches, live prompt/code demos & visual stories —
  //   while our real headless Chromium verifier (`verifyH5InBrowser`) + `DiagramKit` + 5-layer grounding gate
  //   eliminate geometry collisions, text overflows, orphan arrows & hallucinations BEFORE saving!
  // - OPT-IN Structured Scene DSL (~15-25%) ONLY when a deterministic data/chart/map/ledger/matrix engine
  //   strictly beats freehand SVG (numeric ChartViz charts, Vietnam/World GeoViz maps, accounting T-accounts,
  //   strict 2x2 matrices, or explicit multi-node IT/DB system topologies).
  if (
    input.isClosingScene ||
    /tổng kết|kết luận|cầu nối|tập tiếp theo|tập sau|kêu gọi hành động|ghi nhớ cốt lõi|takeaway|outro|summary/i.test(
      input.beatTitle || '',
    )
  ) {
    return false;
  }

  const projectHay = `${input.domain} ${input.projectTitle}`.toLowerCase();
  const beatHay = `${input.beatTitle} ${input.narration} ${input.customInstruction ?? ''}`.toLowerCase();
  const combined = `${projectHay} ${beatHay}`;

  // 0. Explicit 3D / orbital / molecular / cutaway spatial beats NEVER get hijacked by geo-map or structured 2D cards!
  const isExplicitSpatialOrOrbitalBeat =
    /vệ tinh|quỹ đạo|hành tinh|thiên văn|vũ trụ|nguyên tử|hạt nhân|phân tử|xoắn kép|đồng tâm|\b3d\b|three\.?js|threeviz|webgl|mặt cong 3d|địa hình 3d/i.test(
      beatHay,
    );
  if (isExplicitSpatialOrOrbitalBeat) {
    return false;
  }

  // 0b. Specialized analytical charts & microeconomic/engineering curves not covered by the 4-template SceneDsl (bar/line/waterfall/donut)
  // MUST stay in Creative H5 so `EChartsViz.{funnel,scatter,radar,gauge,stackedBar}`, `FinanceViz.{candlestick,sankey,npvCashflow,supplyDemand}`,
  // `ProjectViz.{cpmGantt,evmCurve}`, `BioMedViz.pkCurve`, `PhysicsViz.{pidStepResponse,bodePlot}` and `EditorialViz.venn` render natively!
  const isSpecializedCreativeChart =
    /\bfunnel\b|biểu đồ phễu|phễu chuyển đổi|tầng phễu|\bscatter\b|phân tán|biểu đồ tương quan|hệ số tương quan|\bradar\b|mạng nhện|biểu đồ đa trục|\bgauge\b|đồng hồ đo|bán nguyệt|kim chỉ|thang đo huyết áp|cột chồng|\bstacked\b|\bcandlestick\b|nến nhật|\bohlc\b|\bsankey\b|chiết khấu dòng tiền|thẩm định dự án.*npv|npv.*irr|đồ thị cung\s*[-–/]\s*cầu|đường cung|đường cầu|giá trần|giá sàn|\bgantt\b|đường găng|\bcpm\b|s-curve|\bevm\b|\bboq\b|bảng dự toán|dự toán khối lượng|\btornado\b|biểu đồ độ nhạy|revpar|\badr\b|dược động học|\bmec\b|\bmtc\b|cửa sổ điều trị|\bpid\b|bode|vọt lố|biểu đồ venn|giao thoa tập hợp/i.test(
      beatHay,
    );
  if (isSpecializedCreativeChart) {
    return false;
  }

  // Bespoke simulation / scientific demo topics ALWAYS stay Creative Raw H5 (so ThreeViz 3D, SimViz, PhysicsViz, BioMedViz, ChemViz shine!)
  const isCreativeSimulationTopic =
    /thuật toán|algorithm|gradient|descent|loss function|hàm mất mát|tối ưu hóa\s+(?:hàm|toán|tuyến tính|lồi|gradient|băng thông|độ trễ)|neural|mạng nơ-?ron|backprop|machine learning|deep learning|transformer|attention|sorting|sắp xếp|binary tree|cây nhị phân|dijkstra|a-?star|\bbfs\b|\bdfs\b|đạo hàm|tích phân|giải tích|hình học không gian|parabol|hàm số|độ dốc|tiếp tuyến|thung lũng|hội tụ|tốc độ học|mô phỏng\s*vật lý|mô phỏng\s*tác tử|đám đông\s*tác tử|quần thể\s*tác tử|agent-?based|simviz|trường dòng chảy|nút giao thông|chu kỳ đèn|đường cong bézier|bezier|chiếu sáng nội thất|nhiệt độ màu|quả bóng|vật lý|quang học|cơ học|sóng|mạch điện|mosfet|pwm|cầu h|oscilloscope|dao động ký|động cơ|vệ tinh|quỹ đạo|hành tinh|thiên văn|nguyên tử|hạt nhân|phân tử|cáp quang|sợi quang|phản xạ|khúc xạ|xoắn kép|đồng tâm|khí động|thủy lực|\b3d\b|three\.?js|threeviz|webgl|giải phẫu|sinh lý|tim mạch|phổi|tế bào|\bdna\b|phản ứng hóa học|mặt bằng|kiến trúc công trình|phối cảnh|bản vẽ kỹ thuật|bút thuận|viết chữ hán|hanzi|điền tự cách|raw h5|vẽ tự do/i.test(
      combined,
    );
  if (isCreativeSimulationTopic && input.sceneKind !== 'geo-map' && input.sceneKind !== 't-account') {
    return false;
  }
  const isCodeOrQueryDemo =
    /\bselect\b|\bcreate\s+table\b|\binsert\s+into\b|\bupdate\s+\w|\bdelete\s+from\b|\bjoin\b|transact-?sql|\bt-?sql\b|cú pháp|dòng lệnh|viết lệnh|mã nguồn|lập trình|\bcode\b|bảng dữ liệu|truy vấn mẫu|thủ tục lưu trữ|stored\s+procedure|\btrigger\b|\bcursor\b|vòng lặp|\bwhile\b|\bpython\b|\bjavascript\b/i.test(
      beatHay,
    );

  // 1. Respect Storyboard Visual Director classification — keep `concept-diagram` & `comparison-vs` in Creative Visual Raw H5!
  const hasAccountingFigures =
    /\b\d+(?:[.,]\d+)?\s*(?:%|tỷ|triệu|nghìn|ngàn|k\b|usd|vnđ|vnd|đồng|tr\b|đv|đơn vị|\$)|\b(?:tk|tài khoản)\s*\d{3}\b/i.test(
      beatHay,
    );
  if (input.sceneKind) {
    if (input.sceneKind === 't-account') {
      // Only route to numeric T-account DSL when real accounting amounts or account codes exist!
      // Qualitative balance-sheet explanations (e.g. CBDC "giảm tiền gửi, tăng tiền lưu thông" with 0 numbers)
      // MUST stay in Creative Raw H5 so AI never fabricates dummy "-1" / "1" amounts or repeats T-accounts back-to-back!
      return (
        hasAccountingFigures &&
        /tài khoản|chữ t|định khoản|bút toán|bảng cân đối|nợ\s*[-–/]\s*có|debit|credit/i.test(beatHay)
      );
    }
    if (input.sceneKind === 'chart-finance') {
      return /doanh thu|lợi nhuận|dòng tiền|waterfall|tỷ lệ|phần trăm|%|biểu đồ|thống kê|lãi suất|ngân sách|tăng trưởng|tỷ trọng|benchmark|hiệu năng/i.test(beatHay);
    }
    if (input.sceneKind === 'data-chart') {
      // Only route data-chart into numeric ChartViz DSL when real numeric values/metrics exist!
      // Qualitative concepts (like C6.1 "dữ liệu ít -> chạy nhanh, dữ liệu lớn -> chậm") with 0 numbers
      // MUST stay in Creative Visual Raw H5 instead of falling back into generic concept-spotlight circles!
      return /\d+(?:[.,]\d+)?\s*(?:%|ms|giây|phút|giờ|tỷ|triệu|nghìn|k\b|mb|gb|tb|dòng|bản ghi|x\b|lần|điểm|usd|vnđ|đồng)/i.test(
        beatHay,
      );
    }
    if (input.sceneKind === 'geo-map') {
      return !/vệ tinh|quỹ đạo|không gian|vũ trụ|hành tinh|thiên văn/i.test(beatHay);
    }
    if (input.sceneKind === 'matrix-2x2') {
      // Only use static 2x2 DSL for classic business/strategy matrices (SWOT/BCG/Urgent-Important);
      // conceptual 4-axis frameworks (like 4 semantic drift axes) look far more creative as bespoke radar/compass SVG!
      return /swot|ma trận 2×2|ma trận 2x2|bcg|eisenhower|rủi ro\s*[-–/]\s*lợi nhuận|chi phí\s*[-–/]\s*tốc độ/i.test(beatHay);
    }
    if (input.sceneKind === 'swimlane-process') {
      return true;
    }
    if (input.sceneKind === 'architecture-flow') {
      if (
        /sơ\s*đồ\s*tuần\s*tự|sequence\s*diagram|\blifeline\b|máy\s*trạng\s*thái|finite\s*state|\bfsm\b|xương\s*cá|ishikawa|fishbone/i.test(
          beatHay,
        )
      ) {
        return false;
      }
      // Only use deterministic TechIcons/FlowLayout DSL for genuine multi-node network/server/deployment architectures
      // (NEVER hijack general SQL/DB concepts like Nested Transactions, Savepoints, or Bank Transfers just because narration mentions "CSDL" or "SQL Server"!)
      return /kiến trúc\s+(?:3\s*mức|ba\s*mức|hệ\s*thống|mạng|phần\s*mềm|tổng\s*quát)|ansi-?sparc|client\s*\/\s*server|load\s*balanc|api\s*gateway|microservice|docker|kubernetes|\bk8s\b|redis|backup\s*encryption|tầng\s*mạng|\bosi\b|mạng\s*máy\s*tính/i.test(beatHay);
    }
    if (
      input.sceneKind === 'comparison-vs' ||
      input.sceneKind === 'concept-diagram' ||
      input.sceneKind === 'simulation-math' ||
      input.sceneKind === 'simulation-3d' ||
      input.sceneKind === 'algo-code' ||
      input.sceneKind === 'circuit-physics' ||
      input.sceneKind === 'chem-molecule' ||
      input.sceneKind === 'biomed-anatomy' ||
      input.sceneKind === 'language-studio' ||
      input.sceneKind === 'editorial-timeline'
    ) {
      return false;
    }
  }

  if (isCreativeSimulationTopic) return false;

  // 2. Opt-in deterministic Scene DSL ONLY for numeric business charts, geo maps, explicit 2x2 matrices,
  //    and multi-node system/DB network architectures!
  const isStructuredBusinessChart =
    /thác dòng tiền|thác lợi nhuận|waterfall|\bnpv\b|\birr\b|\bnim\b|\bgop\b|revpar|lãi kép|lãi suất|cơ cấu doanh thu|cơ cấu chi phí|cơ cấu tài sản|cơ cấu điểm|tỷ trọng|giá bán tour|giá động|dynamic pricing|kế toán dồn tích|hệ số car|basel iii|bullwhip/i.test(
      beatHay,
    ) ||
    (hasAccountingFigures && /tài khoản chữ t|định khoản|bảng cân đối/i.test(beatHay));
  const isGeoRouteMap =
    /bản đồ|hành trình xuyên việt|tuyến điểm|tuyến du lịch|outbound|hành lang logistics|vòng tròn ngôn ngữ|global englishes/i.test(
      beatHay,
    );
  const isStructuredMatrixOrFramework =
    /ma trận|swot|phân khúc khách|ota vs|package tour vs|mô hình 5c|quy trình.*l\.a\.s\.t|4 tiêu chí ielts|guest cycle|chu trình khách hàng|chuỗi giá trị lữ hành/i.test(
      beatHay,
    );
  const isSystemOrDbArchitectureDiagram =
    !isCodeOrQueryDemo &&
    /kiến trúc\s+(?:3\s*mức|ba\s*mức|hệ\s*thống|csdl|client|mạng|tổng\s*quát)|ansi-?sparc|client\s*\/\s*server|hệ\s*(?:cơ\s*sở\s*dữ\s*liệu|csdl)\s*(?:tập\s*trung|cá\s*nhân|phân\s*tán|client)|hệ\s*thống\s*tập\s*tin|luồng\s*xử\s*lý|backup\s*encryption|sao\s*lưu.*(?:mã\s*hóa|phục\s*hồi)|mã\s*hóa\s*(?:dữ\s*liệu|backup|\btde\b)|phân\s*chia\s*xử\s*lý|load\s*balanc|microservice/i.test(
      beatHay,
    );
  const isBusinessOrTourismDomain =
    /tài chính|ngân hàng|kế toán|kinh tế|logistics|chuỗi cung ứng|khách sạn|du lịch|lữ hành|quản trị kinh doanh|ngôn ngữ anh/i.test(
      projectHay,
    );

  if (isStructuredBusinessChart || isGeoRouteMap || isStructuredMatrixOrFramework || isSystemOrDbArchitectureDiagram) {
    return true;
  }
  if (isBusinessOrTourismDomain && (/biểu đồ|bảng đối chiếu/i.test(beatHay) || (hasAccountingFigures && /tài khoản chữ t/i.test(beatHay)))) {
    return true;
  }

  // Default: let AI stay creative & intelligent with Raw H5!
  return false;
}

/**
 * Validates and normalizes an LLM-returned Scene DSL JSON object before compilation.
 */
// Accept finite numeric strings from older specs. An explicitly blank measurement is missing.
function chartCells(raw: unknown, count: number, shares = false): (number | null)[] | undefined {
  if (!Array.isArray(raw) || raw.length !== count) return;
  const cells = raw.map(v => v === null || (typeof v === 'string' && !v.trim()) ? null :
    typeof v === 'number' || typeof v === 'string' ? Number(v) : NaN);
  if (cells.every(v => v === null ? !shares : Number.isFinite(v) && (!shares || v >= 0))) return cells;
}

export function parseAndValidateSceneDsl(rawText: string): { ok: true; spec: SceneDslSpec } | { ok: false; error: string } {
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```\s*$/i, '')
    .trim();
  const first = cleaned.indexOf('{');
  const last = cleaned.lastIndexOf('}');
  if (first === -1 || last <= first) {
    return { ok: false, error: 'Không tìm thấy khối JSON Scene DSL hợp lệ.' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned.slice(first, last + 1));
  } catch (err) {
    return { ok: false, error: `Lỗi JSON.parse Scene DSL: ${err instanceof Error ? err.message : String(err)}` };
  }
  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'JSON Scene DSL rỗng.' };
  }
  const obj = parsed as Record<string, unknown>;
  const tpl = String(obj.template ?? '').trim() as SceneDslTemplateId;
  if (!VALID_TEMPLATES.has(tpl)) {
    return { ok: false, error: `Template Scene DSL không hợp lệ: "${tpl}"` };
  }
  const title = String(obj.title ?? '').trim();
  if (title.length < 2) {
    return { ok: false, error: 'Thiếu tiêu đề cảnh (title).' };
  }

  // Template-specific structural guards
  if (tpl === 'chart-waterfall') {
    const labels = Array.isArray(obj.labels) ? obj.labels : [];
    const values = Array.isArray(obj.values) ? obj.values : [];
    if (labels.length < 2 || values.length !== labels.length) {
      return { ok: false, error: 'chart-waterfall cần labels và values có cùng độ dài >= 2.' };
    }
    const cells = chartCells(values, labels.length);
    if (!cells || (obj.isTotal !== undefined && (!Array.isArray(obj.isTotal) ||
        obj.isTotal.length !== labels.length || !obj.isTotal.every(flag => typeof flag === 'boolean')))) {
      return {ok:false,error:'chart-waterfall cần số hữu hạn hoặc null và cờ tổng đúng từng mốc.'};
    }
    obj.values = cells;
  } else if (tpl === 'chart-line' || tpl === 'chart-bar') {
    const labels = Array.isArray(obj.labels) ? obj.labels : [];
    const datasets = Array.isArray(obj.datasets) ? obj.datasets : [];
    if (labels.length < 2 || datasets.length < 1) {
      return { ok: false, error: `${tpl} cần labels (>=2) và datasets (>=1).` };
    }
    for (const ds of datasets) {
      const cells = chartCells(ds?.data, labels.length);
      if (!cells) return {ok:false,error:tpl + ' cần mỗi nhãn có một số hữu hạn hoặc null cho ô thiếu.'};
      ds.data = cells;
    }
  } else if (tpl === 'chart-donut') {
    const labels = Array.isArray(obj.labels) ? obj.labels : [];
    const values = Array.isArray(obj.values) ? obj.values : [];
    if (labels.length < 2 || values.length !== labels.length) {
      return { ok: false, error: 'chart-donut cần labels và values khớp độ dài >= 2.' };
    }
    const cells = chartCells(values, labels.length, true);
    if (!cells) return {ok:false,error:'chart-donut cần giá trị hữu hạn không âm ở mỗi nhóm.'};
    obj.values = cells;
  } else if (tpl === 'architecture-flow') {
    const nodes = Array.isArray(obj.nodes) ? obj.nodes : [];
    if (nodes.length < 2 || nodes.length > 6) {
      return { ok: false, error: 'architecture-flow cần 2–6 nodes.' };
    }
  } else if (tpl === 'matrix-2x2') {
    const quadrants = Array.isArray(obj.quadrants) ? obj.quadrants : [];
    if (quadrants.length !== 4) {
      return { ok: false, error: 'matrix-2x2 cần đúng 4 quadrants.' };
    }
  } else if (tpl === 't-account-ledger') {
    const accounts = Array.isArray(obj.accounts) ? obj.accounts : [];
    if (accounts.length < 1 || accounts.length > 2) {
      return { ok: false, error: 't-account-ledger cần 1 hoặc 2 accounts.' };
    }
    const allAmounts: string[] = [];
    for (const acc of accounts) {
      if (!acc || typeof acc !== 'object') continue;
      const rec = acc as { debits?: Array<{ amount?: unknown }>; credits?: Array<{ amount?: unknown }> };
      for (const item of [...(Array.isArray(rec.debits) ? rec.debits : []), ...(Array.isArray(rec.credits) ? rec.credits : [])]) {
        const amt = String(item?.amount ?? '').trim();
        if (amt) allAmounts.push(amt);
      }
    }
    if (allAmounts.length > 0 && allAmounts.every((a) => /^[+-]?[01]$/.test(a))) {
      return {
        ok: false,
        error:
          't-account-ledger đang bịa con số giả ("-1" / "1" / "0") cho bài giảng định tính — hãy dùng nhãn chiều biến động thật (VD: "Ghi giảm (↓)" / "Ghi tăng (↑)") hoặc đổi sang template đối chiếu/sơ đồ!',
      };
    }
  } else if (tpl === 'geo-route') {
    const stops = Array.isArray(obj.stops) ? obj.stops : [];
    if (stops.length < 2) {
      return { ok: false, error: 'geo-route cần ít nhất 2 stops.' };
    }
    if (obj.region !== undefined && !['world','vietnam'].includes(String(obj.region))) {
      return {ok:false,error:'geo-route cần region world hoặc vietnam.'};
    }
    for (const stop of stops) {
      if (!stop || typeof stop.label !== 'string' || !stop.label.trim()) {
        return {ok:false,error:'Mỗi điểm geo-route cần nhãn địa điểm.'};
      }
      const lat = stop.lat ?? stop.latitude;
      const lon = stop.lon ?? stop.lng ?? stop.longitude;
      if ((lat !== undefined || lon !== undefined) &&
        (!Number.isFinite(lat) || Math.abs(lat)>90 || !Number.isFinite(lon) || Math.abs(lon)>180)) {
        return {ok:false,error:'Vĩ độ và kinh độ phải là một cặp tọa độ hợp lệ.'};
      }
    }
  } else if (tpl === 'comparison-vs') {
    if (!obj.left || !obj.right) {
      return { ok: false, error: 'comparison-vs cần đủ 2 cột left và right.' };
    }
  } else if (tpl === 'steps-checklist') {
    const steps = Array.isArray(obj.steps) ? obj.steps : [];
    if (steps.length < 2) {
      return { ok: false, error: 'steps-checklist cần ít nhất 2 steps.' };
    }
  } else if (tpl === 'funnel-filter') {
    const stages = Array.isArray(obj.stages) ? obj.stages : [];
    if (stages.length < 2 || !obj.output) {
      return { ok: false, error: 'funnel-filter cần stages (>=2) và output.' };
    }
  } else if (tpl === 'swimlane-handoff') {
    const lanes = Array.isArray(obj.lanes) ? obj.lanes : [];
    if (lanes.length < 2 || lanes.length > 5) {
      return { ok: false, error: 'swimlane-handoff cần từ 2 đến 5 lanes.' };
    }
  } else if (tpl === 'pitfall-track') {
    const steps = Array.isArray(obj.steps) ? obj.steps : [];
    const pitfalls = Array.isArray(obj.pitfalls) ? obj.pitfalls : [];
    if (steps.length < 3 || pitfalls.length < 1) {
      return { ok: false, error: 'pitfall-track cần steps (>=3) và pitfalls (>=1).' };
    }
  } else if (tpl === 'code-diff-terminal') {
    const lines = Array.isArray(obj.lines) ? obj.lines : [];
    if (lines.length < 2) {
      return { ok: false, error: 'code-diff-terminal cần ít nhất 2 lines.' };
    }
  } else if (tpl === 'concept-spotlight') {
    const sats = Array.isArray(obj.satellites) ? obj.satellites : [];
    if (!obj.center || sats.length < 2) {
      return { ok: false, error: 'concept-spotlight cần center và ít nhất 2 satellites.' };
    }
  } else if (tpl === 'takeaway-bridge') {
    if (!obj.coreRule) {
      return { ok: false, error: 'takeaway-bridge cần coreRule.' };
    }
  }

  return { ok: true, spec: obj as unknown as SceneDslSpec };
}

interface ResolvedSceneSkin {
  id: SceneSkinId;
  isDark: boolean;
  bgCss: string;
  bgPatternCss: string;
  bgSizeCss: string;
  cardBg: string;
  cardBorder: string;
  ink: string;
  muted: string;
  topBarCss: string;
  kickerColor: string;
  kickerPillBg?: string;
  divider: string;
  subtleBg: string;
  titleFont: string;
  headerStyle: 'left' | 'centered' | 'ribbon';
  heroBg: string;
}

function stableHash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i += 1) {
    h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

/**
 * Resolves a distinct, domain-authentic art direction skin so different majors in the Video Library
 * NEVER look identical (instead of every lecture sharing the same cream + blue line look!).
 */
export function resolveSceneSkin(opts: CompileSceneDslOptions & { template?: SceneDslTemplateId; title?: string }): ResolvedSceneSkin {
  const dom = `${opts.domain ?? ''} ${opts.channelDnaId ?? ''}`.toLowerCase();
  const baseDark = isDarkThemeId(opts.themeId, opts.channelDnaId);
  const bIdx = typeof opts.beatIndex === 'number' ? opts.beatIndex : 0;

  // Dramatic dark spotlight contrast beat on Beat #5 (index 4) of chart-line / chart-donut / architecture-flow inside light decks!
  const allowCinemaSpotlight =
    !baseDark &&
    !opts.themeId &&
    bIdx > 0 &&
    bIdx % 5 === 4 &&
    (opts.template === 'chart-line' || opts.template === 'chart-donut' || opts.template === 'architecture-flow');

  if (baseDark || allowCinemaSpotlight) {
    const isEmeraldSpotlight = allowCinemaSpotlight && /khách sạn|hotel|du lịch|lữ hành|tourism/i.test(dom);
    return {
      id: allowCinemaSpotlight ? 'cinema-spotlight' : 'tech-cyber',
      isDark: true,
      bgCss: isEmeraldSpotlight
        ? 'linear-gradient(145deg, #071E22 0%, #0D2F34 55%, #11393E 100%)'
        : 'linear-gradient(155deg, #090F1E 0%, #0F172A 55%, #131F38 100%)',
      bgPatternCss: 'radial-gradient(rgba(56,189,248,0.14) 1px, transparent 1px)',
      bgSizeCss: '24px 24px',
      cardBg: isEmeraldSpotlight ? 'rgba(13, 47, 52, 0.86)' : 'rgba(15, 23, 42, 0.88)',
      cardBorder: isEmeraldSpotlight ? 'rgba(200, 155, 60, 0.34)' : 'rgba(148, 163, 184, 0.22)',
      ink: '#F8FAFC',
      muted: '#94A3B8',
      topBarCss: isEmeraldSpotlight
        ? 'linear-gradient(90deg, #C89B3C 0%, #34D399 100%)'
        : 'linear-gradient(90deg, #38BDF8 0%, #818CF8 100%)',
      kickerColor: isEmeraldSpotlight ? '#FCD34D' : '#38BDF8',
      divider: 'rgba(148, 163, 184, 0.18)',
      subtleBg: 'rgba(30, 41, 59, 0.72)',
      titleFont: '"Be Vietnam Pro", system-ui, sans-serif',
      headerStyle: 'left',
      heroBg: 'linear-gradient(135deg, rgba(14,165,233,0.22), rgba(15,23,42,0.95))',
    };
  }

  // 1. Hotel & Hospitality Luxury (Deep Emerald + Champagne Gold)
  if (/khách sạn|hotel|hospitality|nhà hàng|ẩm thực/.test(dom)) {
    return {
      id: 'hotel-luxury',
      isDark: false,
      bgCss: 'linear-gradient(150deg, #FAF6EE 0%, #F3ECE0 60%, #EFE5D3 100%)',
      bgPatternCss: 'radial-gradient(circle at 88% 14%, rgba(200,155,60,0.14), transparent 36%), radial-gradient(circle at 10% 90%, rgba(15,61,62,0.08), transparent 38%)',
      bgSizeCss: '100% 100%, 100% 100%',
      cardBg: '#FFFFFF',
      cardBorder: '#E5DCCB',
      ink: '#0F2C2D',
      muted: '#4B5E5E',
      topBarCss: 'linear-gradient(90deg, #0F3D3E 0%, #C89B3C 65%, #E5C16B 100%)',
      kickerColor: '#0F3D3E',
      kickerPillBg: 'rgba(200, 155, 60, 0.18)',
      divider: '#DFD4BF',
      subtleBg: '#F8F4EC',
      titleFont: '"Georgia", "Times New Roman", serif',
      headerStyle: 'ribbon',
      heroBg: 'linear-gradient(135deg, #0F3D3E 0%, #165456 100%)',
    };
  }

  // 2. Tourism & Travel Coastal (Ocean Azure + Sunset Terracotta)
  if (/du lịch|lữ hành|tourism|heritage|di sản/.test(dom)) {
    return {
      id: 'tourism-coastal',
      isDark: false,
      bgCss: 'linear-gradient(160deg, #EDF7FC 0%, #F4F9FC 55%, #FDF3EA 100%)',
      bgPatternCss: 'radial-gradient(circle at 92% 12%, rgba(234,88,12,0.10), transparent 34%), radial-gradient(circle at 8% 85%, rgba(2,132,199,0.10), transparent 36%)',
      bgSizeCss: '100% 100%, 100% 100%',
      cardBg: 'rgba(255, 255, 255, 0.96)',
      cardBorder: '#D6E6F2',
      ink: '#0C2438',
      muted: '#476175',
      topBarCss: 'linear-gradient(90deg, #0284C7 0%, #0D9488 55%, #EA580C 100%)',
      kickerColor: '#0369A1',
      kickerPillBg: 'rgba(2, 132, 199, 0.12)',
      divider: '#D4E4F0',
      subtleBg: '#F0F7FC',
      titleFont: '"Georgia", "Times New Roman", serif',
      headerStyle: 'centered',
      heroBg: 'linear-gradient(135deg, #0C4A6E 0%, #0E7490 100%)',
    };
  }

  // 3. Language Studio / English (Honor Cream Editorial warm paper when selected; otherwise Modern Royal Indigo)
  if (/ngôn ngữ|tiếng anh|ngoại ngữ|language|ielts|english/.test(dom)) {
    const isCream = opts.themeId === 'cream-editorial';
    return {
      id: 'language-indigo',
      isDark: false,
      bgCss: isCream
        ? 'linear-gradient(155deg, #F8F3E8 0%, #F2E9D8 58%, #EBE1D0 100%)'
        : 'linear-gradient(155deg, #F3F4FF 0%, #F8F7FF 58%, #FFF2F6 100%)',
      bgPatternCss: isCream
        ? 'linear-gradient(rgba(15,23,42,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(15,23,42,0.035) 1px, transparent 1px)'
        : 'radial-gradient(rgba(79,70,229,0.11) 1px, transparent 1px)',
      bgSizeCss: isCream ? '34px 34px' : '22px 22px',
      cardBg: isCream ? '#FFFDF9' : '#FFFFFF',
      cardBorder: isCream ? '#E2D6C3' : '#E0E2F8',
      ink: isCream ? '#0F172A' : '#1E1B4B',
      muted: isCream ? '#475569' : '#4C4F78',
      topBarCss: 'linear-gradient(90deg, #4F46E5 0%, #7C3AED 55%, #F43F5E 100%)',
      kickerColor: '#4338CA',
      kickerPillBg: 'rgba(79, 70, 229, 0.12)',
      divider: '#DDDFF6',
      subtleBg: '#F4F5FF',
      titleFont: '"Be Vietnam Pro", system-ui, sans-serif',
      headerStyle: 'ribbon',
      heroBg: 'linear-gradient(135deg, #312E81 0%, #4F46E5 100%)',
    };
  }

  // 4. Logistics / Operations / Supply Chain (Industrial Maritime Navy + Cargo Amber Blueprint)
  if (/logistics|chuỗi cung ứng|vận tải|supply chain|quản trị kinh doanh/.test(dom)) {
    return {
      id: 'logistics-blueprint',
      isDark: false,
      bgCss: 'linear-gradient(180deg, #F1F5F9 0%, #E9EFF6 100%)',
      bgPatternCss: 'linear-gradient(rgba(30,58,95,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(30,58,95,0.05) 1px, transparent 1px)',
      bgSizeCss: '32px 32px, 32px 32px',
      cardBg: '#FFFFFF',
      cardBorder: '#CBD5E1',
      ink: '#0F172A',
      muted: '#475569',
      topBarCss: 'linear-gradient(90deg, #1E3A5F 0%, #0284C7 65%, #D97706 100%)',
      kickerColor: '#1E3A5F',
      kickerPillBg: 'rgba(217, 119, 6, 0.14)',
      divider: '#CBD5E1',
      subtleBg: '#F8FAFC',
      titleFont: '"Be Vietnam Pro", system-ui, sans-serif',
      headerStyle: 'left',
      heroBg: 'linear-gradient(135deg, #0F172A 0%, #1E3A5F 100%)',
    };
  }

  // 5. Medical / Bio / Pharmacy (Clinical Teal + Bio Rose)
  if (/y khoa|y dược|dược|sinh học|điều dưỡng|medical|bio/.test(dom)) {
    return {
      id: 'medical-clinical',
      isDark: false,
      bgCss: 'linear-gradient(160deg, #EEFBF9 0%, #F5FCFB 65%, #FFF1F4 100%)',
      bgPatternCss: 'radial-gradient(rgba(13,148,136,0.10) 1px, transparent 1px)',
      bgSizeCss: '24px 24px',
      cardBg: '#FFFFFF',
      cardBorder: '#CBEAE5',
      ink: '#0F2F2E',
      muted: '#436664',
      topBarCss: 'linear-gradient(90deg, #0D9488 0%, #0284C7 65%, #E11D48 100%)',
      kickerColor: '#0F766E',
      kickerPillBg: 'rgba(13, 148, 136, 0.13)',
      divider: '#CCE8E3',
      subtleBg: '#F2FBF9',
      titleFont: '"Be Vietnam Pro", system-ui, sans-serif',
      headerStyle: 'left',
      heroBg: 'linear-gradient(135deg, #115E59 0%, #0F766E 100%)',
    };
  }

  // 6. Finance / Accounting / Economics (ONLY when domain or channelDnaId explicitly matches Finance/Accounting!)
  if (
    opts.channelDnaId === 'accounting-finance' ||
    /kế toán|kiểm toán|tài chính|ngân hàng|chứng khoán|kinh tế|tài khoản chữ t|định khoản|finance|accounting|economics/.test(dom)
  ) {
    return {
      id: 'finance-economist',
      isDark: false,
      bgCss: 'linear-gradient(180deg, #FCF9F2 0%, #F5EFE2 100%)',
      bgPatternCss: 'linear-gradient(rgba(120,96,62,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(120,96,62,0.05) 1px, transparent 1px)',
      bgSizeCss: '36px 36px, 36px 36px',
      cardBg: '#FFFFFF',
      cardBorder: '#E5DCCB',
      ink: '#111827',
      muted: '#4B5563',
      topBarCss: 'linear-gradient(90deg, #B91C1C 0%, #B91C1C 18%, #0F172A 18%, #0F172A 100%)',
      kickerColor: '#B91C1C',
      divider: '#DFD5C2',
      subtleBg: '#F9F5EC',
      titleFont: '"Georgia", "Times New Roman", serif',
      headerStyle: 'left',
      heroBg: 'linear-gradient(135deg, #0F172A 0%, #1E293B 100%)',
    };
  }

  // 7. Universal Neutral Academic Skin (default safe fallback — ZERO domain bias!)
  return {
    id: 'universal-clean',
    isDark: false,
    bgCss: 'linear-gradient(160deg, #F8FAFC 0%, #F1F5F9 100%)',
    bgPatternCss: 'radial-gradient(rgba(15,23,42,0.06) 1px, transparent 1px)',
    bgSizeCss: '24px 24px',
    cardBg: '#FFFFFF',
    cardBorder: '#DCE4EE',
    ink: '#0F172A',
    muted: '#475569',
    topBarCss: 'linear-gradient(90deg, #0284C7 0%, #6366F1 100%)',
    kickerColor: '#0369A1',
    kickerPillBg: 'rgba(2, 132, 199, 0.10)',
    divider: '#E2E8F0',
    subtleBg: '#F8FAFC',
    titleFont: '"Be Vietnam Pro", system-ui, sans-serif',
    headerStyle: 'left',
    heroBg: 'linear-gradient(135deg, #0F172A 0%, #1E293B 100%)',
  };
}

/**
 * Picks a diverse, non-repetitive layout composition per beat so consecutive slides
 * alternate naturally between Split-Left, Mirrored Split-Right, Bento-Top, and 2x2 Grid!
 */
export function resolveLayoutVariant(
  spec: SceneDslSpec,
  opts: CompileSceneDslOptions,
): SceneLayoutVariant {
  if (opts.layoutVariant) return opts.layoutVariant;
  const seed = typeof opts.beatIndex === 'number' ? opts.beatIndex : stableHash(spec.title);

  if (spec.template === 'steps-checklist') {
    if (!spec.formula && spec.steps.length === 4 && seed % 2 === 1) return 'grid-2x2';
    return seed % 2 === 1 ? 'split-right' : 'split-left';
  }

  if (spec.template === 'chart-line' || spec.template === 'chart-bar') {
    const cardCount = (spec.cards?.length ?? 0) + (spec.template === 'chart-line' && spec.heroKpi ? 1 : 0);
    const mod = seed % 3;
    if (mod === 2 && cardCount >= 2 && cardCount <= 3) return 'bento-top';
    return mod === 1 ? 'split-right' : 'split-left';
  }

  if (spec.template === 'chart-waterfall') {
    const hasLedger = Boolean(spec.summaryRows && spec.summaryRows.length > 0);
    if (!hasLedger && seed % 3 === 2 && (spec.cards?.length ?? 0) <= 3) return 'bento-top';
    return seed % 2 === 1 ? 'split-right' : 'split-left';
  }

  if (spec.template === 'architecture-flow') {
    const cardCount = spec.cards?.length ?? 0;
    if (cardCount >= 2 && cardCount <= 3 && seed % 3 === 2) return 'bento-top';
    return seed % 2 === 1 ? 'split-right' : 'split-left';
  }

  if (spec.template === 'chart-donut' || spec.template === 'geo-route' || spec.template === 't-account-ledger') {
    return seed % 2 === 1 ? 'split-right' : 'split-left';
  }

  return 'split-left';
}

function buildBaseShell(params: {
  title: string;
  kicker?: string;
  skin: ResolvedSceneSkin;
  layoutVariant: SceneLayoutVariant;
  bodyHtml: string;
  scriptJs: string;
  extraCss?: string;
}): string {
  const { title, kicker, skin, layoutVariant, bodyHtml, scriptJs, extraCss = '' } = params;
  const { isDark, cardBg, cardBorder, ink, muted, kickerColor, kickerPillBg, divider, subtleBg, titleFont, headerStyle, heroBg } = skin;

  const headerAlignCss =
    headerStyle === 'centered'
      ? 'align-items: center; text-align: center;'
      : 'align-items: flex-start; text-align: left;';
  const kickerStyleCss = kickerPillBg
    ? `display:inline-flex;align-items:center;padding:2px 9px;border-radius:999px;background:${kickerPillBg};width:fit-content;`
    : '';

  return `<!DOCTYPE html>
<html lang="vi" data-dsl-skin="${skin.id}">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${esc(title)}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 100%;
    height: 100%;
    overflow: hidden;
    background-image: ${skin.bgPatternCss}, ${skin.bgCss};
    background-size: ${skin.bgSizeCss}, 100% 100%;
    color: ${ink};
    font-family: "Be Vietnam Pro", "Inter", system-ui, -apple-system, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .h5-stage {
    width: 100%;
    height: 100%;
    padding: 14px 20px 60px;
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 11px;
    position: relative;
  }
  .h5-header {
    width: 100%;
    max-width: 100%;
    display: flex;
    flex-direction: column;
    ${headerAlignCss}
    gap: 4px;
    padding-bottom: 8px;
    border-bottom: ${skin.id === 'finance-economist' ? `2px double ${divider}` : `1px solid ${divider}`};
    flex-shrink: 0;
  }
  .h5-kicker {
    font-size: 10.5px;
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: ${kickerColor};
    ${kickerStyleCss}
  }
  .h5-title {
    font-family: ${titleFont};
    font-size: 23px;
    font-weight: 800;
    line-height: 1.2;
    color: ${ink};
  }
  .h5-body {
    width: 100%;
    max-width: none;
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 12px;
  }
  .h5-split {
    flex: 1;
    min-height: 0;
    display: grid;
    grid-template-columns: 1.38fr 1fr;
    gap: 16px;
    align-items: stretch;
  }
  .h5-split.layout-split-right {
    grid-template-columns: 1fr 1.38fr;
  }
  .h5-split.layout-split-right > .dsl-visual-pane {
    order: 2;
  }
  .h5-split.layout-split-right > .dsl-side-pane {
    order: 1;
  }
  .h5-split.layout-bento-top {
    grid-template-columns: 1fr;
    grid-template-rows: 1.45fr auto;
    gap: 12px;
  }
  .h5-split.layout-bento-top > .dsl-side-pane {
    display: grid !important;
    grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
    gap: 10px;
    align-items: stretch;
  }
  .h5-panel {
    background: ${cardBg};
    border: 1px solid ${cardBorder};
    border-radius: ${skin.id === 'finance-economist' ? '10px' : '15px'};
    padding: 14px 16px;
    box-shadow: ${isDark ? '0 10px 28px rgba(2,6,23,0.48)' : '0 4px 18px rgba(15,23,42,0.06)'};
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  .h5-panel-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 8px;
    flex-shrink: 0;
  }
  .h5-panel-title {
    font-size: 12px;
    font-weight: 800;
    color: ${ink};
    letter-spacing: 0.01em;
  }
  .h5-pill {
    font-size: 10.5px;
    font-weight: 700;
    padding: 3px 9px;
    border-radius: 999px;
    background: ${isDark ? 'rgba(56,189,248,0.16)' : (kickerPillBg || '#E0F2FE')};
    color: ${isDark ? '#7DD3FC' : kickerColor};
    white-space: nowrap;
  }
  .h5-chart-wrap {
    flex: 1;
    min-height: 190px;
    position: relative;
    width: 100%;
  }
  .h5-side-stack {
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-height: 0;
    justify-content: center;
  }
  .h5-card {
    background: ${cardBg};
    border: 1px solid ${cardBorder};
    border-left: 4px solid var(--card-accent, ${kickerColor});
    border-radius: ${skin.id === 'finance-economist' ? '9px' : '13px'};
    padding: 11px 14px;
    box-shadow: ${isDark ? '0 4px 14px rgba(2,6,23,0.35)' : '0 2px 10px rgba(15,23,42,0.05)'};
  }
  .h5-card-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 4px;
  }
  .h5-card-title {
    font-size: 13px;
    font-weight: 800;
    color: ${ink};
  }
  .h5-card-badge {
    font-size: 10px;
    font-weight: 700;
    padding: 2px 8px;
    border-radius: 999px;
    background: ${subtleBg};
    color: ${muted};
    border: 1px solid ${cardBorder};
    white-space: nowrap;
  }
  .h5-card-val {
    font-size: 20px;
    font-weight: 900;
    color: var(--card-accent, ${kickerColor});
    margin: 2px 0 3px;
    line-height: 1.15;
  }
  .h5-card-body {
    font-size: 11.5px;
    line-height: 1.42;
    color: ${muted};
  }
  .h5-hero-kpi {
    background: ${heroBg};
    color: #F8FAFC;
    border: 1px solid ${isDark ? 'rgba(56,189,248,0.35)' : 'rgba(15,23,42,0.22)'};
    border-top: 4px solid var(--kpi-accent, #F59E0B);
    border-radius: 14px;
    padding: 13px 16px;
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .h5-hero-kpi .kpi-lbl {
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #CBD5E1;
  }
  .h5-hero-kpi .kpi-val {
    font-size: 30px;
    font-weight: 900;
    line-height: 1.1;
    color: var(--kpi-accent, #FCD34D);
  }
  .h5-hero-kpi .kpi-desc {
    font-size: 11.5px;
    line-height: 1.4;
    color: #E2E8F0;
  }
  .h5-hero-kpi .kpi-delta {
    font-size: 11.5px;
    font-weight: 700;
    color: #34D399;
    margin-top: 2px;
  }
  .h5-ledger {
    width: 100%;
    border-collapse: collapse;
    font-size: 12px;
  }
  .h5-ledger tr {
    border-bottom: 1px solid ${divider};
  }
  .h5-ledger tr:last-child {
    border-bottom: none;
  }
  .h5-ledger td {
    padding: 7px 4px;
  }
  .h5-ledger td.num {
    text-align: right;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
  }
  .h5-ledger tr.total-row td {
    border-top: 2px solid ${ink};
    font-weight: 900;
    padding-top: 9px;
  }
  .dsl-steps-grid-2x2 {
    flex: 1;
    min-height: 0;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    align-content: center;
  }
  /* Open borderless editorial notes — replaces heavy boxed cards whenever the other pane already holds diagrams/lanes/code! */
  .ed-notes {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 0;
  }
  .ed-note {
    padding: 10px 4px 10px 14px;
    border-left: 3px solid var(--note-accent, ${kickerColor});
    border-bottom: 1px solid ${divider};
    display: flex;
    flex-direction: column;
    gap: 4px;
    background: transparent;
  }
  .ed-note:last-child {
    border-bottom: none;
  }
  .ed-note-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .ed-note-title {
    font-size: 13.5px;
    font-weight: 800;
    color: ${ink};
    line-height: 1.28;
    display: flex;
    align-items: center;
    gap: 7px;
  }
  .ed-note-tag {
    font-size: 10px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--note-accent, ${kickerColor});
    flex-shrink: 0;
  }
  .ed-note-val {
    font-size: 19px;
    font-weight: 900;
    color: var(--note-accent, ${kickerColor});
    line-height: 1.15;
  }
  .ed-note-body {
    font-size: 12px;
    color: ${muted};
    line-height: 1.42;
  }
  .ed-footnote {
    display: flex;
    align-items: baseline;
    justify-content: center;
    gap: 8px;
    padding: 7px 6px 0;
    border-top: 1px solid ${divider};
    flex-shrink: 0;
  }
  .ed-fn-lbl {
    font-size: 10px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--fn-col, ${kickerColor});
    flex-shrink: 0;
  }
  .ed-fn-txt {
    font-size: 12px;
    font-weight: 600;
    color: ${muted};
    line-height: 1.35;
  }
  ${extraCss}
  @media (max-aspect-ratio: 1/1) {
    .h5-stage {
      padding: 20px 14px 96px;
      gap: 14px;
    }
    .h5-kicker {
      font-size: 13.5px;
    }
    .h5-title {
      font-size: 28px;
      line-height: 1.18;
    }
    .h5-panel-title, .h5-card-title {
      font-size: 19px;
    }
    .h5-pill, .h5-card-badge {
      font-size: 13px;
    }
    .h5-card-body {
      font-size: 16px;
      line-height: 1.44;
    }
    .h5-ledger {
      font-size: 15px;
    }
    .h5-split, .h5-split.layout-split-right, .h5-split.layout-bento-top {
      grid-template-columns: 1fr;
      grid-template-rows: auto 1fr;
      gap: 14px;
    }
    .h5-split.layout-split-right > .dsl-visual-pane,
    .h5-split.layout-split-right > .dsl-side-pane {
      order: 0;
    }
    .h5-split.layout-bento-top > .dsl-side-pane {
      display: flex !important;
      flex-direction: column;
    }
    .dsl-steps-grid-2x2 {
      grid-template-columns: 1fr;
    }
    .h5-chart-wrap {
      min-height: 270px;
      max-height: 390px;
    }
    .h5-hero-kpi .kpi-val {
      font-size: 36px;
    }
    .h5-hero-kpi .kpi-lbl {
      font-size: 13.5px;
    }
    .h5-hero-kpi .kpi-desc, .h5-hero-kpi .kpi-delta {
      font-size: 15.5px;
    }
  }
</style>
</head>
<body data-dsl-skin="${skin.id}" data-dsl-layout="${layoutVariant}">
<div class="h5-stage">
  <div class="h5-header">
    ${kicker ? `<div class="h5-kicker">${esc(kicker)}</div>` : ''}
    <h1 class="h5-title">${esc(title)}</h1>
  </div>
  <div class="h5-body">
    ${bodyHtml}
  </div>
</div>
<script>
${mountIconsSnippet(bodyHtml)}
${scriptJs}
</script>
</body>
</html>`;
}

function renderEditorialNotes(cards: SceneCardItem[] | undefined, isDark: boolean): string {
  if (!cards || cards.length === 0) return '';
  return `<div class="ed-notes">${cards
    .slice(0, 4)
    .map((c) => {
      const color = accentColor(c.accent, isDark);
      return `<div class="ed-note anim-row" style="--note-accent:${color};">
        <div class="ed-note-top">
          <div class="ed-note-title">
            ${c.icon ? `<span class="dsl-icon" data-icon="${esc(c.icon)}" data-color="${color}" style="display:inline-flex;width:16px;height:16px;flex-shrink:0;"></span>` : ''}
            <span>${esc(c.title)}</span>
          </div>
          ${c.badge ? `<span class="ed-note-tag">${esc(c.badge)}</span>` : ''}
        </div>
        ${c.value ? `<div class="ed-note-val">${esc(c.value)}</div>` : ''}
        ${c.body ? `<div class="ed-note-body">${escMd(c.body)}</div>` : ''}
      </div>`;
    })
    .join('\n')}</div>`;
}

function renderSideCards(cards: SceneCardItem[] | undefined, isDark: boolean, maxCards = 4): string {
  if (!cards || cards.length === 0) return '';
  return cards
    .slice(0, maxCards)
    .map((c, idx) => {
      const color = accentColor(c.accent, isDark);
      return `<div class="h5-card anim-card" style="--card-accent:${color};">
        <div class="h5-card-top">
          <div class="h5-card-title" style="display:flex;align-items:center;gap:7px;">
            ${c.icon ? `<span class="dsl-icon" data-icon="${esc(c.icon)}" data-color="${color}" style="display:inline-flex;width:18px;height:18px;flex-shrink:0;"></span>` : ''}
            <span>${esc(c.title)}</span>
          </div>
          ${c.badge ? `<span class="h5-card-badge">${esc(c.badge)}</span>` : ''}
        </div>
        ${c.value ? `<div class="h5-card-val">${esc(c.value)}</div>` : ''}
        ${c.body ? `<div class="h5-card-body">${escMd(c.body)}</div>` : ''}
      </div>`;
    })
    .join('\n');
}

function renderHeroKpi(kpi: SceneHeroKpi | undefined, isDark: boolean): string {
  if (!kpi) return '';
  const color = accentColor(kpi.tone ?? 'green', true);
  return `<div class="h5-hero-kpi anim-card" style="--kpi-accent:${color};">
    <div class="kpi-lbl">${esc(kpi.label)}</div>
    <div class="kpi-val">${esc(kpi.value)}</div>
    ${kpi.desc ? `<div class="kpi-desc">${esc(kpi.desc)}</div>` : ''}
    ${kpi.delta ? `<div class="kpi-delta">${esc(kpi.delta)}</div>` : ''}
  </div>`;
}

function mountIconsSnippet(bodyHtml: string): string {
  if (!bodyHtml.includes('class="dsl-icon"')) return '';
  return `
  document.querySelectorAll('.dsl-icon').forEach(function(el) {
    var name = el.getAttribute('data-icon');
    var color = el.getAttribute('data-color') || '#0284C7';
    if (!name) return;
    var options = { size: 18, color: color, skipUnknown: true };
    var mounted = (window.DomainIcons && window.DomainIcons.mount(el, name, options)) ||
      (window.TechIcons && window.TechIcons.mount(el, name, options));
    if (!mounted) el.style.display = 'none';
  });`;
}

function standardSeekScript(extraSetup: string, extraSeek: string): string {
  return `
  ${extraSetup}
  // Smooth, flicker-free cinema reveal (NEVER hide panels at opacity:0 or strobe rows individually!)
  var tl = gsap.timeline({ paused: true });
  tl.fromTo('.h5-panel', { y: 5, opacity: 0.90 }, { y: 0, opacity: 1, duration: 0.28, ease: 'power2.out' }, 0);
  if (document.querySelectorAll('.anim-card').length > 0) {
    tl.fromTo('.anim-card', { y: 7, opacity: 0.48 }, { y: 0, opacity: 1, stagger: 0.035, duration: 0.26, ease: 'power2.out' }, 0.02);
  }
  window.__seek = function(p) {
    var clamped = Math.max(0, Math.min(1, Number(p) || 0));
    tl.progress(Math.min(1, clamped * 2.2));
    ${extraSeek}
  };
  window.addEventListener('message', function(e) {
    if (e && e.data && e.data.type === 'seek') window.__seek(e.data.progress);
  });
  window.__seek(0.85);`;
}

/**
 * Compiles any validated SceneDslSpec into a complete, deterministic, responsive 60fps H5 HTML document.
 */
export function compileSceneDslToH5(spec: SceneDslSpec, opts: CompileSceneDslOptions = {}): string {
  const skin = resolveSceneSkin({ ...opts, template: spec.template, title: spec.title });
  const isDark = skin.isDark;
  const layoutVariant = resolveLayoutVariant(spec, opts);
  const splitCls = `h5-split layout-${layoutVariant}`;

  if (spec.template === 'chart-waterfall') {
    const ledgerHtml =
      spec.summaryRows && spec.summaryRows.length > 0
        ? `<div class="h5-panel anim-card" style="padding:12px 15px;">
            <div class="h5-panel-head" style="margin-bottom:4px;"><span class="h5-panel-title">Bảng đối chiếu chi tiết</span></div>
            <table class="h5-ledger">
              ${spec.summaryRows
                .map((r) => {
                  const col = r.tone ? accentColor(r.tone, isDark) : 'inherit';
                  return `<tr class="anim-row ${r.bold ? 'total-row' : ''}">
                    <td>${esc(r.label)}</td>
                    <td class="num" style="color:${col};">${esc(r.value)}</td>
                  </tr>`;
                })
                .join('')}
            </table>
          </div>`
        : '';

    const bodyHtml = `
      <div class="${splitCls}">
        <div class="h5-panel dsl-visual-pane">
          <div class="h5-panel-head">
            <span class="h5-panel-title">${esc(spec.chartTitle)}</span>
            ${spec.badge ? `<span class="h5-pill">${esc(spec.badge)}</span>` : ''}
          </div>
          <div id="dsl-chart" class="h5-chart-wrap"></div>
        </div>
        <div class="h5-side-stack dsl-side-pane">
          ${renderHeroKpi(spec.heroKpi, isDark)}
          ${ledgerHtml}
          ${renderSideCards(spec.cards, isDark)}
        </div>
      </div>`;

    const cfg = {
      labels: spec.labels,
      values: spec.values,
      isTotal: spec.isTotal,
      unit: spec.unit ?? '',
      dark: isDark,
    };

    return buildBaseShell({
      title: spec.title,
      kicker: spec.kicker,
      skin,
      layoutVariant,
      bodyHtml,
      scriptJs: standardSeekScript(
        `var ch = window.ChartViz ? ChartViz.waterfall('#dsl-chart', ${safeJson(cfg)}) : null;`,
        `if (ch && ch.setProgress) ch.setProgress(Math.min(1, clamped * 1.25));`,
      ),
    });
  }

  if (spec.template === 'chart-line') {
    const bodyHtml = `
      <div class="${splitCls}">
        <div class="h5-panel dsl-visual-pane">
          <div class="h5-panel-head">
            <span class="h5-panel-title">${esc(spec.chartTitle)}</span>
          </div>
          <div id="dsl-chart" class="h5-chart-wrap"></div>
        </div>
        <div class="h5-side-stack dsl-side-pane">
          ${renderHeroKpi(spec.heroKpi, isDark)}
          ${renderSideCards(spec.cards, isDark)}
        </div>
      </div>`;

    const cfg = {
      labels: spec.labels,
      datasets: spec.datasets.map((ds) => ({
        label: ds.label,
        data: ds.data,
        color: ds.color,
        fill: Boolean(ds.fill),
      })),
      unit: spec.unit,
      dark: isDark,
    };

    return buildBaseShell({
      title: spec.title,
      kicker: spec.kicker,
      skin,
      layoutVariant,
      bodyHtml,
      scriptJs: standardSeekScript(
        `var ch = window.ChartViz ? ChartViz.line('#dsl-chart', ${safeJson(cfg)}) : null;`,
        `if (ch && ch.setProgress) ch.setProgress(clamped);`,
      ),
    });
  }

  if (spec.template === 'chart-bar') {
    const bodyHtml = `
      <div class="${splitCls}">
        <div class="h5-panel dsl-visual-pane">
          <div class="h5-panel-head">
            <span class="h5-panel-title">${esc(spec.chartTitle)}</span>
          </div>
          <div id="dsl-chart" class="h5-chart-wrap"></div>
        </div>
        <div class="h5-side-stack dsl-side-pane">
          ${renderSideCards(spec.cards, isDark)}
        </div>
      </div>`;

    const cfg = {
      labels: spec.labels,
      datasets: spec.datasets.map((ds) => ({
        label: ds.label,
        data: ds.data,
        color: ds.color,
      })),
      unit: spec.unit ?? '',
      horizontal: Boolean(spec.horizontal),
      dark: isDark,
    };

    return buildBaseShell({
      title: spec.title,
      kicker: spec.kicker,
      skin,
      layoutVariant,
      bodyHtml,
      scriptJs: standardSeekScript(
        `var ch = window.ChartViz ? ChartViz.bar('#dsl-chart', ${safeJson(cfg)}) : null;`,
        `if (ch && ch.setProgress) ch.setProgress(Math.min(1, clamped * 1.25));`,
      ),
    });
  }

  if (spec.template === 'chart-donut') {
    const bannerHtml = spec.banner
      ? `<div class="h5-card anim-card" style="--card-accent:${accentColor('green', isDark)};text-align:center;background:${isDark ? 'rgba(16,185,129,0.12)' : '#ECFDF5'};">
          <div class="h5-card-title" style="color:${accentColor('green', isDark)};font-size:14px;">${esc(spec.banner.title)}</div>
          ${spec.banner.subtitle ? `<div class="h5-card-body" style="margin-top:3px;">${esc(spec.banner.subtitle)}</div>` : ''}
        </div>`
      : '';

    const bodyHtml = `
      <div class="${splitCls}">
        <div class="h5-panel dsl-visual-pane">
          <div class="h5-panel-head">
            <span class="h5-panel-title">${esc(spec.chartTitle)}</span>
          </div>
          <div id="dsl-chart" class="h5-chart-wrap"></div>
        </div>
        <div class="h5-side-stack dsl-side-pane">
          ${bannerHtml}
          ${renderSideCards(spec.cards, isDark)}
        </div>
      </div>`;

    const cfg = {
      labels: spec.labels,
      values: spec.values,
      centerText: spec.centerText,
      centerSub: spec.centerSub ?? '',
      dark: isDark,
    };

    return buildBaseShell({
      title: spec.title,
      kicker: spec.kicker,
      skin,
      layoutVariant,
      bodyHtml,
      scriptJs: standardSeekScript(
        `var ch = window.ChartViz ? ChartViz.donut('#dsl-chart', ${safeJson(cfg)}) : null;`,
        `if (ch && ch.setProgress) ch.setProgress(Math.min(1, clamped * 1.3));`,
      ),
    });
  }

  if (spec.template === 'architecture-flow') {
    const nodes = spec.nodes.slice(0, 5);
    const hasSideCards = Boolean(spec.cards && spec.cards.length > 0);
    const useTech = spec.iconPack === 'tech';
    const vw = hasSideCards && layoutVariant !== 'bento-top' ? 620 : 900;
    const vh = layoutVariant === 'bento-top' ? 264 : 365;

    // Topological BFS column assignment (handles linear chains A->B->C AND fan-out Client->LB->3 Servers cleanly!)
    const inDeg = new Map<string, number>();
    const outAdj = new Map<string, string[]>();
    nodes.forEach((n) => {
      inDeg.set(n.id, 0);
      outAdj.set(n.id, []);
    });
    (spec.edges || []).forEach((e) => {
      if (outAdj.has(e.from) && inDeg.has(e.to) && e.from !== e.to) {
        outAdj.get(e.from)!.push(e.to);
        inDeg.set(e.to, (inDeg.get(e.to) ?? 0) + 1);
      }
    });
    const colOf = new Map<string, number>();
    const queue: string[] = [];
    nodes.forEach((n) => {
      if ((inDeg.get(n.id) ?? 0) === 0) {
        colOf.set(n.id, 0);
        queue.push(n.id);
      }
    });
    if (queue.length === 0 && nodes.length > 0) {
      colOf.set(nodes[0].id, 0);
      queue.push(nodes[0].id);
    }
    while (queue.length > 0) {
      const cur = queue.shift()!;
      const c = colOf.get(cur) ?? 0;
      for (const nxt of outAdj.get(cur) ?? []) {
        // Visit each node ONCE so cycle back-edges (e.g. Departure -> Pre-Arrival) NEVER collapse all nodes into 1 vertical column!
        if (!colOf.has(nxt)) {
          colOf.set(nxt, Math.min(3, c + 1));
          queue.push(nxt);
        }
      }
    }
    nodes.forEach((n, idx) => {
      if (!colOf.has(n.id)) colOf.set(n.id, Math.min(3, idx));
    });

    // Group nodes by column (cap max 3 nodes per column for vertical breathing room)
    const maxCol = Math.max(0, ...Array.from(colOf.values()));
    const columns: Array<typeof nodes> = Array.from({ length: maxCol + 1 }, () => []);
    nodes.forEach((n) => {
      columns[colOf.get(n.id) ?? 0].push(n);
    });
    const nonEmptyCols = columns.filter((col) => col.length > 0);
    const numCols = nonEmptyCols.length;
    const maxPerCol = Math.max(1, ...nonEmptyCols.map((c) => c.length));

    const nodeW = numCols <= 2 ? 168 : numCols === 3 ? 146 : 132;
    const nodeH = layoutVariant === 'bento-top'
      ? (maxPerCol >= 3 ? 62 : 76)
      : (maxPerCol >= 3 ? 74 : 86);
    const padX = 16;
    const padY = 34;
    const colStep = numCols > 1 ? (vw - padX * 2 - nodeW) / (numCols - 1) : 0;

    const nodeCoords: Array<(typeof nodes)[number] & { x: number; y: number; cx: number; cy: number }> = [];
    nonEmptyCols.forEach((col, ci) => {
      const x = numCols === 1 ? (vw - nodeW) / 2 : padX + ci * colStep;
      // Generous vertical gap so same-column edges ("Khóa dòng", "2. Bảo vệ A") NEVER jam pills against node borders!
      const rowGap =
        col.length === 2
          ? (layoutVariant === 'bento-top' ? 52 : 66)
          : col.length >= 3
            ? (layoutVariant === 'bento-top' ? 24 : 44)
            : 0;
      const colH = col.length * nodeH + Math.max(0, col.length - 1) * rowGap;
      const startY = Math.max(padY, (vh - colH) / 2);
      col.forEach((n, ri) => {
        const y = startY + ri * (nodeH + rowGap);
        nodeCoords.push({ ...n, x, y, cx: x + nodeW / 2, cy: y + nodeH / 2 });
      });
    });

    const bodyHtml = hasSideCards
      ? `<div class="${splitCls}">
          <div class="h5-panel dsl-visual-pane">
            ${spec.diagramTitle ? `<div class="h5-panel-head"><span class="h5-panel-title">${esc(spec.diagramTitle)}</span></div>` : ''}
            <svg id="dsl-flow-svg" viewBox="0 0 ${vw} ${vh}" style="width:100%;height:100%;flex:1;min-height:200px;">
              <defs id="dsl-defs"></defs>
              <g id="dsl-edges"></g>
              <g id="dsl-packets"></g>
              <g id="dsl-nodes"></g>
              <g id="dsl-edge-labels"></g>
            </svg>
          </div>
          <div class="dsl-side-pane" style="display:flex;flex-direction:column;justify-content:center;">${renderEditorialNotes(spec.cards, isDark)}</div>
        </div>`
      : `<div class="h5-panel" style="flex:1;width:100%;">
          ${spec.diagramTitle ? `<div class="h5-panel-head"><span class="h5-panel-title">${esc(spec.diagramTitle)}</span></div>` : ''}
          <svg id="dsl-flow-svg" viewBox="0 0 ${vw} ${vh}" style="width:100%;height:100%;flex:1;min-height:250px;">
            <defs id="dsl-defs"></defs>
            <g id="dsl-edges"></g>
            <g id="dsl-packets"></g>
            <g id="dsl-nodes"></g>
            <g id="dsl-edge-labels"></g>
          </svg>
        </div>`;

    // Compute vertical portrait coordinates too (for 9:16 mobile when numCols >= 3!)
    const portNodeW = 330;
    // Use the vertical reading area when the diagram is the only panel.
    const portNodeH = hasSideCards ? 66 : 78;
    const portRowGap = hasSideCards ? 38 : Math.max(38, Math.min(110, (510 - nodes.length * portNodeH) / Math.max(1, nodes.length - 1)));
    const portVw = 420;
    const portNodesOrdered = nonEmptyCols.flatMap((col) => col);
    const portVh = Math.max(260, 28 + portNodesOrdered.length * portNodeH + Math.max(0, portNodesOrdered.length - 1) * portRowGap);
    const portCoordMap = new Map<string, { px: number; py: number; pw: number; ph: number }>();
    portNodesOrdered.forEach((n, idx) => {
      portCoordMap.set(n.id, {
        px: Math.round((portVw - portNodeW) / 2),
        py: 14 + idx * (portNodeH + portRowGap),
        pw: portNodeW,
        ph: portNodeH,
      });
    });

    const flowPayload = {
      vw,
      vh,
      portVw,
      portVh,
      usePortraitStack: numCols >= 3,
      nodes: nodeCoords.map((n) => {
        const pc = portCoordMap.get(n.id) ?? { px: 45, py: 14, pw: portNodeW, ph: portNodeH };
        return {
          id: n.id,
          label: n.label,
          sub: n.sub ?? '',
          icon: n.icon,
          color: accentColor(n.accent, isDark),
          lx: Math.round(n.x),
          ly: Math.round(n.y),
          lw: nodeW,
          lh: nodeH,
          px: pc.px,
          py: pc.py,
          pw: pc.pw,
          ph: pc.ph,
        };
      }),
      edges: (spec.edges || []).map((e) => ({
        from: e.from,
        to: e.to,
        label: e.label ?? '',
        color: accentColor(e.accent, isDark),
        dashed: Boolean(e.dashed),
        blocked: Boolean(e.blocked),
      })),
      isDark,
      useTech,
    };

    const flowSetup = `
      var fp = ${safeJson(flowPayload)};
      var svgNS = 'http://www.w3.org/2000/svg';
      var svgRoot = document.getElementById('dsl-flow-svg');
      var defsEl = document.getElementById('dsl-defs');
      var edgesG = document.getElementById('dsl-edges');
      var packetsG = document.getElementById('dsl-packets');
      var nodesG = document.getElementById('dsl-nodes');
      var labelsG = document.getElementById('dsl-edge-labels');
      var nodeMap = {};
      var packetPaths = [];
      var lastPortraitState = null;
      function clipWordBoundary(str, maxLen) {
        if (!str || str.length <= maxLen) return str || '';
        var cut = str.slice(0, maxLen);
        var sp = cut.lastIndexOf(' ');
        if (sp >= Math.floor(maxLen * 0.55)) return cut.slice(0, sp) + '…';
        return cut.slice(0, maxLen - 1) + '…';
      }
      function mountNodeIcon(parent, node, size) {
        var first = fp.useTech ? window.TechIcons : window.DomainIcons;
        var second = fp.useTech ? window.DomainIcons : window.TechIcons;
        var opts = { size: size, centered: false, localCoordinates: true, skipUnknown: true };
        function mount(name) {
          return name && ((first && first.mountSvg(parent, name, opts)) || (second && second.mountSvg(parent, name, opts)));
        }
        return mount(node.label) || mount(node.icon);
      }
      function mountResponsiveFlow(force) {
        var isPort = Boolean(fp.usePortraitStack && window.innerHeight > window.innerWidth * 1.05);
        if (!force && isPort === lastPortraitState) return;
        lastPortraitState = isPort;
        var curVw = isPort ? fp.portVw : fp.vw;
        var curVh = isPort ? fp.portVh : fp.vh;
        if (svgRoot) {
          svgRoot.setAttribute('viewBox', '0 0 ' + curVw + ' ' + curVh);
          svgRoot.style.minHeight = isPort ? Math.min(460, Math.max(300, curVh * 0.86)) + 'px' : '200px';
        }
        if (defsEl) defsEl.innerHTML = '';
        if (edgesG) edgesG.innerHTML = '';
        if (packetsG) packetsG.innerHTML = '';
        if (nodesG) nodesG.innerHTML = '';
        if (labelsG) labelsG.innerHTML = '';
        nodeMap = {};
        packetPaths = [];
        var placedPills = [];

        fp.nodes.forEach(function(rawN) {
          var n = {
            id: rawN.id,
            label: rawN.label,
            sub: rawN.sub,
            icon: rawN.icon,
            color: rawN.color,
            x: isPort ? rawN.px : rawN.lx,
            y: isPort ? rawN.py : rawN.ly,
            w: isPort ? rawN.pw : rawN.lw,
            h: isPort ? rawN.ph : rawN.lh
          };
          nodeMap[n.id] = n;
          var g = document.createElementNS(svgNS, 'g');
          g.setAttribute('class', 'flow-node');
          var rect = document.createElementNS(svgNS, 'rect');
          rect.setAttribute('x', String(n.x));
          rect.setAttribute('y', String(n.y));
          rect.setAttribute('width', String(n.w));
          rect.setAttribute('height', String(n.h));
          rect.setAttribute('rx', '12');
          rect.setAttribute('fill', fp.isDark ? '#162033' : '#FFFFFF');
          rect.setAttribute('stroke', n.color);
          rect.setAttribute('stroke-width', '2');
          g.appendChild(rect);

          if (isPort) {
            var iconSzP = n.h >= 78 ? 36 : 26;
            var iconGP = document.createElementNS(svgNS, 'g');
            iconGP.setAttribute('transform', 'translate(' + (n.x + 18) + ',' + (n.y + (n.h - iconSzP) / 2) + ')');
            var portraitIcon = mountNodeIcon(iconGP, n, iconSzP);
            if (portraitIcon) g.appendChild(iconGP);

            var lblP = document.createElementNS(svgNS, 'text');
            lblP.setAttribute('x', String(n.x + (portraitIcon ? 56 : 18)));
            lblP.setAttribute('y', String(n.y + n.h / 2 + (n.sub ? -5 : 6)));
            lblP.setAttribute('text-anchor', 'start');
            lblP.setAttribute('font-size', '17');
            lblP.setAttribute('font-weight', '800');
            lblP.setAttribute('fill', fp.isDark ? '#F8FAFC' : '#0F172A');
            lblP.textContent = clipWordBoundary(n.label, 32);
            g.setAttribute('aria-label', n.label + (n.sub ? ' · ' + n.sub : ''));
            g.appendChild(lblP);

            if (n.sub) {
              var subP = document.createElementNS(svgNS, 'text');
              subP.setAttribute('x', String(n.x + (portraitIcon ? 56 : 18)));
              subP.setAttribute('y', String(n.y + n.h / 2 + 15));
              subP.setAttribute('text-anchor', 'start');
              subP.setAttribute('font-size', '14');
              subP.setAttribute('fill', fp.isDark ? '#94A3B8' : '#475569');
              subP.textContent = clipWordBoundary(n.sub, 38);
              g.appendChild(subP);
            }
          } else {
            var iconSz = n.h <= 76 ? 22 : 26;
            var iconG = document.createElementNS(svgNS, 'g');
            iconG.setAttribute('transform', 'translate(' + (n.x + n.w / 2 - iconSz / 2) + ',' + (n.y + 8) + ')');
            var wideIcon = mountNodeIcon(iconG, n, iconSz);
            if (wideIcon) g.appendChild(iconG);

            var lbl = document.createElementNS(svgNS, 'text');
            lbl.setAttribute('x', String(n.x + n.w / 2));
            lbl.setAttribute('y', String(n.y + (wideIcon ? (n.h <= 76 ? 46 : 53) : n.h / 2 + (n.sub ? -2 : 4))));
            lbl.setAttribute('text-anchor', 'middle');
            lbl.setAttribute('font-size', '11');
            lbl.setAttribute('font-weight', '800');
            lbl.setAttribute('fill', fp.isDark ? '#F8FAFC' : '#0F172A');
            var maxChars = Math.max(14, Math.floor(n.w / 6.0));
            lbl.textContent = clipWordBoundary(n.label, maxChars);
            g.appendChild(lbl);

            if (n.sub) {
              var sub = document.createElementNS(svgNS, 'text');
              sub.setAttribute('x', String(n.x + n.w / 2));
              sub.setAttribute('y', String(n.y + (wideIcon ? (n.h <= 76 ? 62 : 70) : n.h / 2 + 14)));
              sub.setAttribute('text-anchor', 'middle');
              sub.setAttribute('font-size', '9.5');
              sub.setAttribute('fill', fp.isDark ? '#94A3B8' : '#475569');
              var maxSub = Math.max(14, Math.floor(n.w / 5.8));
              sub.textContent = clipWordBoundary(n.sub, maxSub);
              g.appendChild(sub);
            }
          }
          nodesG.appendChild(g);
        });

        fp.edges.forEach(function(e, idx) {
          var a = nodeMap[e.from];
          var b = nodeMap[e.to];
          if (!a || !b) return;
          var markerId = 'dsl-arr-' + idx;
          if (defsEl) {
            var mk = document.createElementNS(svgNS, 'marker');
            mk.setAttribute('id', markerId);
            mk.setAttribute('viewBox', '0 0 10 10');
            mk.setAttribute('refX', '8');
            mk.setAttribute('refY', '5');
            mk.setAttribute('markerWidth', '6');
            mk.setAttribute('markerHeight', '6');
            mk.setAttribute('orient', 'auto-start-reverse');
            var mp = document.createElementNS(svgNS, 'path');
            mp.setAttribute('d', 'M 0 1.5 L 9.5 5 L 0 8.5 z');
            mp.setAttribute('fill', e.color);
            mk.appendChild(mp);
            defsEl.appendChild(mk);
          }
          var isSameCol = Math.abs(b.x - a.x) < 12;
          var isBackEdge = !isSameCol && b.x < a.x;
          var x1, y1, x2, y2, d, midX, midY;
          if (isSameCol) {
            var goingDown = b.y >= a.y;
            x1 = a.x + a.w / 2;
            y1 = goingDown ? (a.y + a.h) : a.y;
            x2 = b.x + b.w / 2;
            y2 = goingDown ? (b.y - 3) : (b.y + b.h + 3);
            d = 'M ' + x1 + ' ' + y1 + ' L ' + x2 + ' ' + y2;
            midX = x1 + (isPort ? 78 : 0);
            midY = (y1 + y2) / 2 + 3;
          } else if (isBackEdge) {
            x1 = a.x + a.w / 2;
            y1 = a.y;
            x2 = b.x + b.w / 2;
            y2 = b.y - 3;
            var archY = Math.max(22, Math.min(a.y, b.y) - 52);
            midX = (x1 + x2) / 2;
            midY = Math.max(16, archY + 6);
            d = 'M ' + x1 + ' ' + y1 + ' Q ' + midX + ' ' + (archY - 16) + ' ' + x2 + ' ' + y2;
          } else {
            x1 = a.x + a.w;
            y1 = a.y + a.h / 2;
            x2 = b.x - 3;
            y2 = b.y + b.h / 2;
            var dx = (x2 - x1) * 0.45;
            d = 'M ' + x1 + ' ' + y1 + ' C ' + (x1 + dx) + ' ' + y1 + ', ' + (x2 - dx) + ' ' + y2 + ', ' + x2 + ' ' + y2;
            midX = (x1 + x2) / 2;
            midY = Math.max(18, (x2 - x1 < 48) ? (Math.min(a.y, b.y) - 10) : ((y1 + y2) / 2 - 8));
          }

          var path = document.createElementNS(svgNS, 'path');
          path.setAttribute('d', d);
          path.setAttribute('fill', 'none');
          path.setAttribute('stroke', e.color);
          path.setAttribute('stroke-width', '2.2');
          path.setAttribute('marker-end', 'url(#' + markerId + ')');
          if (e.dashed || e.blocked || isBackEdge) path.setAttribute('stroke-dasharray', '6 5');
          edgesG.appendChild(path);

          if (e.blocked) {
            var cross = document.createElementNS(svgNS, 'text');
            cross.setAttribute('x', String(midX));
            cross.setAttribute('y', String((y1 + y2) / 2 + 15));
            cross.setAttribute('text-anchor', 'middle');
            cross.setAttribute('font-size', '12');
            cross.setAttribute('font-weight', '900');
            cross.setAttribute('fill', '#EF4444');
            cross.textContent = '✕';
            labelsG.appendChild(cross);
          } else if (packetsG) {
            var dot = document.createElementNS(svgNS, 'circle');
            dot.setAttribute('r', '4');
            dot.setAttribute('fill', e.color);
            dot.setAttribute('stroke', fp.isDark ? '#0B1220' : '#FFFFFF');
            dot.setAttribute('stroke-width', '1.2');
            packetsG.appendChild(dot);
            packetPaths.push({ path: path, dot: dot, offset: idx * 0.23 });
          }

          if (e.label) {
            var shortLbl = clipWordBoundary(e.label, 22);
            var pillW = Math.max(52, Math.round(shortLbl.length * 5.8 + 18));
            var pillH = 20;
            var clampedMidX = Math.max(pillW / 2 + 6, Math.min(curVw - pillW / 2 - 6, midX));
            var baseMidY = (!isSameCol && !isBackEdge && (x2 - x1 < pillW + 10))
              ? Math.max(16, Math.min(a.y, b.y) - 10)
              : Math.max(16, midY);
            var candidatesY = [
              baseMidY,
              Math.max(16, Math.min(a.y, b.y) - 10),
              Math.min(curVh - 8, Math.max(a.y + a.h, b.y + b.h) + 20),
              Math.max(16, Math.min(a.y, b.y) - 32),
              Math.min(curVh - 8, Math.max(a.y + a.h, b.y + b.h) + 42)
            ];
            function pillCollides(cyTest) {
              var px1 = clampedMidX - pillW / 2 - 3;
              var py1 = cyTest - 13.5 - 3;
              var px2 = clampedMidX + pillW / 2 + 3;
              var py2 = cyTest - 13.5 + pillH + 3;
              var nKeys = Object.keys(nodeMap);
              for (var ni = 0; ni < nKeys.length; ni++) {
                var nd = nodeMap[nKeys[ni]];
                if (px1 < nd.x + nd.w && px2 > nd.x && py1 < nd.y + nd.h && py2 > nd.y) return true;
              }
              for (var pi = 0; pi < placedPills.length; pi++) {
                var pp = placedPills[pi];
                if (px1 < pp.x2 && px2 > pp.x1 && py1 < pp.y2 && py2 > pp.y1) return true;
              }
              return false;
            }
            var clampedMidY = baseMidY;
            for (var ci = 0; ci < candidatesY.length; ci++) {
              if (!pillCollides(candidatesY[ci])) {
                clampedMidY = candidatesY[ci];
                break;
              }
            }
            placedPills.push({
              x1: clampedMidX - pillW / 2,
              y1: clampedMidY - 13.5,
              x2: clampedMidX + pillW / 2,
              y2: clampedMidY - 13.5 + pillH
            });
            var bgRect = document.createElementNS(svgNS, 'rect');
            bgRect.setAttribute('x', String(clampedMidX - pillW / 2));
            bgRect.setAttribute('y', String(clampedMidY - 13.5));
            bgRect.setAttribute('width', String(pillW));
            bgRect.setAttribute('height', String(pillH));
            bgRect.setAttribute('rx', '10');
            bgRect.setAttribute('fill', fp.isDark ? '#0B1220' : '#FFFFFF');
            bgRect.setAttribute('stroke', e.color);
            bgRect.setAttribute('stroke-width', '1.1');
            labelsG.appendChild(bgRect);

            var txt = document.createElementNS(svgNS, 'text');
            txt.setAttribute('x', String(clampedMidX));
            txt.setAttribute('y', String(clampedMidY));
            txt.setAttribute('text-anchor', 'middle');
            txt.setAttribute('font-size', isPort ? '10.5' : '9.5');
            txt.setAttribute('font-weight', '700');
            txt.setAttribute('fill', e.color);
            txt.textContent = shortLbl;
            labelsG.appendChild(txt);
          }
        });
      }
      mountResponsiveFlow(true);
      window.addEventListener('resize', function() { mountResponsiveFlow(false); });`;

    const flowSeek = `
      packetPaths.forEach(function(item) {
        try {
          var len = item.path.getTotalLength();
          if (!Number.isFinite(len) || len < 36) {
            item.dot.setAttribute('opacity', '0');
            return;
          }
          var t = (clamped * 1.6 + item.offset) % 1;
          var pt = item.path.getPointAtLength(len * t);
          var fade = Math.min(1, t * 7, (1 - t) * 7);
          item.dot.setAttribute('cx', pt.x.toFixed(1));
          item.dot.setAttribute('cy', pt.y.toFixed(1));
          item.dot.setAttribute('opacity', fade.toFixed(2));
        } catch (_) {}
      });`;

    return buildBaseShell({
      title: spec.title,
      kicker: spec.kicker,
      skin,
      layoutVariant,
      bodyHtml,
      scriptJs: standardSeekScript(flowSetup, flowSeek),
    });
  }

  if (spec.template === 'matrix-2x2') {
    const qHtml = spec.quadrants
      .slice(0, 4)
      .map((q) => {
        const col = accentColor(q.accent, isDark);
        if (q.muted) {
          return `<div class="mx-cell mx-muted anim-card">
            <div style="font-style:italic;opacity:0.75;font-size:12.5px;text-align:center;">${esc(q.title)}${q.body ? ` — ${esc(q.body)}` : ''}</div>
          </div>`;
        }
        return `<div class="mx-cell anim-card" style="border-top:4px solid ${col};">
          <div class="h5-card-top">
            <div class="h5-card-title" style="color:${col};display:flex;align-items:center;gap:7px;">
              ${q.icon ? `<span class="dsl-icon" data-icon="${esc(q.icon)}" data-color="${col}" style="display:inline-flex;width:18px;height:18px;"></span>` : ''}
              <span>${esc(q.title)}</span>
            </div>
            ${q.badge ? `<span class="h5-card-badge">${esc(q.badge)}</span>` : ''}
          </div>
          <div class="h5-card-body">${esc(q.body)}</div>
          ${q.footer ? `<div style="margin-top:auto;padding-top:6px;font-size:11.5px;font-weight:800;color:${col};">${esc(q.footer)}</div>` : ''}
        </div>`;
      })
      .join('\n');

    const footerHtml = spec.footerKpi
      ? `<div class="mx-footer anim-card">
          <span style="color:#E2E8F0;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;font-size:11px;">${esc(spec.footerKpi.label)}</span>
          <span style="color:#FBBF24;font-weight:900;font-size:16px;">${esc(spec.footerKpi.value)}</span>
        </div>`
      : '';

    const extraCss = `
      .mx-wrap { flex:1; min-height:0; display:grid; grid-template-columns: 78px 1fr; gap: 10px; align-items: stretch; }
      .mx-yaxis { display:flex; flex-direction:column; justify-content:space-between; align-items:center; border-right:2px solid ${isDark ? '#475569' : '#334155'}; padding: 6px 8px 6px 0; font-size:9.5px; line-height:1.25; font-weight:800; text-transform:uppercase; color:${isDark ? '#CBD5E1' : '#334155'}; text-align:center; overflow-wrap:anywhere; }
      .mx-grid { display:grid; grid-template-columns: 1fr 1fr; grid-template-rows: 1fr 1fr; gap: 12px; min-height:0; }
      .mx-cell { background:${isDark ? 'rgba(15,23,42,0.88)' : '#FFFFFF'}; border:1px solid ${isDark ? 'rgba(148,163,184,0.22)' : '#E2E8F0'}; border-radius:12px; padding:12px 14px; display:flex; flex-direction:column; gap:6px; }
      .mx-muted { background:${isDark ? 'rgba(30,41,59,0.4)' : '#EFECE4'}; border-style:dashed; justify-content:center; align-items:center; }
      .mx-xaxis { width: calc(100% - 88px); margin-left: 88px; border-top:2px solid ${isDark ? '#475569' : '#334155'}; padding-top:6px; display:flex; justify-content:space-between; align-items:center; gap: 16px; font-size:10px; font-weight:800; text-transform:uppercase; color:${isDark ? '#CBD5E1' : '#334155'}; }
      .mx-footer { align-self:center; background:#0F172A; border-radius:10px; padding:9px 20px; display:inline-flex; align-items:center; gap:14px; }
      @media (max-aspect-ratio: 1/1) {
        .mx-wrap { grid-template-columns: 1fr; }
        .mx-yaxis, .mx-xaxis { display:none; }
        .mx-grid { grid-template-columns: 1fr; grid-template-rows: auto; }
      }`;

    const bodyHtml = `
      <div class="mx-wrap">
        <div class="mx-yaxis">
          <span>${esc(spec.yAxis.high)}</span>
          <span>▲</span>
          <span>${esc(spec.yAxis.low)}</span>
        </div>
        <div class="mx-grid">${qHtml}</div>
      </div>
      <div class="mx-xaxis">
        <span>◀ ${esc(spec.xAxis.low)}</span>
        ${spec.xAxis.label ? `<span>${esc(spec.xAxis.label)}</span>` : ''}
        <span>${esc(spec.xAxis.high)} ▶</span>
      </div>
      ${footerHtml}`;

    return buildBaseShell({
      title: spec.title,
      kicker: spec.kicker,
      skin,
      layoutVariant,
      bodyHtml,
      extraCss,
      scriptJs: standardSeekScript('', ''),
    });
  }

  if (spec.template === 't-account-ledger') {
    const accountsHtml = spec.accounts
      .slice(0, 2)
      .map(
        (acc) => `<div class="h5-panel anim-card" style="padding:12px 14px;">
          <div style="text-align:center;font-weight:900;font-size:14px;color:${accentColor('blue', isDark)};padding-bottom:8px;border-bottom:2.5px solid ${isDark ? '#E2E8F0' : '#0F172A'};">${esc(acc.name)}</div>
          <div class="t-cols" data-keep-columns="1">
            <div class="t-col t-left">
              <div class="t-head" style="color:${accentColor('green', isDark)};">${esc(acc.debitHeader || 'NỢ (DEBIT)')}</div>
              ${acc.debits
                .map(
                  (d) => `<div class="t-item anim-row"><span>${esc(d.label)}</span><strong style="color:${accentColor('green', isDark)};">${esc(d.amount)}</strong></div>`,
                )
                .join('')}
            </div>
            <div class="t-col">
              <div class="t-head" style="color:${accentColor('red', isDark)};">${esc(acc.creditHeader || 'CÓ (CREDIT)')}</div>
              ${acc.credits
                .map(
                  (c) => `<div class="t-item anim-row"><span>${esc(c.label)}</span><strong style="color:${accentColor('red', isDark)};">${esc(c.amount)}</strong></div>`,
                )
                .join('')}
            </div>
          </div>
          ${
            acc.totalDebit || acc.totalCredit
              ? `<div class="t-foot t-anim-foot">
                  <div>Tổng Nợ: <strong>${esc(acc.totalDebit || '—')}</strong></div>
                  <div style="color:${accentColor('red', isDark)};">Tổng Có: <strong>${esc(acc.totalCredit || '—')}</strong></div>
                </div>`
              : ''
          }
        </div>`,
      )
      .join('\n');

    const eqHtml = spec.equation
      ? `<div class="h5-panel anim-card" style="gap:10px;justify-content:center;">
          <div class="h5-panel-title">Phương trình cân bằng</div>
          <div class="eq-row t-anim-eq" style="border-left:4px solid ${accentColor('green', isDark)};">
            <span>${esc(spec.equation.leftLabel)}</span>
            <strong>${esc(spec.equation.leftValue)}</strong>
          </div>
          <div class="t-anim-eq" style="text-align:center;font-size:18px;font-weight:900;">=</div>
          <div class="eq-row t-anim-eq" style="border-left:4px solid ${accentColor('red', isDark)};">
            <span>${esc(spec.equation.rightLabel)}</span>
            <strong>${esc(spec.equation.rightValue)}</strong>
          </div>
          <div class="t-anim-verdict" style="text-align:center;font-size:11.5px;font-weight:800;color:${accentColor('green', isDark)};padding-top:4px;">✓ ${esc(spec.equation.statusText || 'PHƯƠNG TRÌNH CÂN BẰNG')}</div>
        </div>`
      : '';

    const extraCss = `
      .t-cols { display:grid; grid-template-columns:1fr 1fr; flex:1; min-height:110px; }
      .t-col { padding:8px 10px; display:flex; flex-direction:column; gap:6px; min-width:0; }
      .t-left { border-right:2px solid ${isDark ? '#E2E8F0' : '#0F172A'}; }
      .t-head { font-size:11px; font-weight:800; border-bottom:1px dashed ${isDark ? '#475569' : '#CBD5E1'}; padding-bottom:4px; }
      .t-item { display:flex; justify-content:space-between; align-items:baseline; gap:8px; font-size:11.5px; }
      .t-item strong { white-space:nowrap; flex-shrink:0; }
      .t-foot { display:flex; justify-content:space-between; gap:8px; border-top:2px solid ${isDark ? '#E2E8F0' : '#0F172A'}; padding-top:8px; margin-top:6px; font-size:12px; }
      .eq-row { display:flex; justify-content:space-between; align-items:center; background:${isDark ? 'rgba(30,41,59,0.8)' : '#F8F4EC'}; padding:10px 12px; border-radius:8px; font-size:13px; }`;

    const bodyHtml = `
      <div class="${splitCls}">
        <div class="h5-side-stack dsl-visual-pane" style="justify-content:stretch;">${accountsHtml}</div>
        <div class="h5-side-stack dsl-side-pane">
          ${eqHtml}
          ${renderSideCards(spec.cards, isDark)}
        </div>
      </div>`;

    const tLedgerScript = `
  var tl = gsap.timeline({ paused: true });
  tl.fromTo('.h5-panel', { y: 6, opacity: 0.85 }, { y: 0, opacity: 1, duration: 0.16, stagger: 0.04, ease: 'power2.out' }, 0);
  if (document.querySelectorAll('.t-item.anim-row').length > 0) {
    tl.fromTo('.t-item.anim-row', { x: -12, opacity: 0 }, { x: 0, opacity: 1, duration: 0.22, stagger: 0.11, ease: 'power2.out' }, 0.10);
  }
  if (document.querySelectorAll('.t-anim-foot').length > 0) {
    tl.fromTo('.t-anim-foot', { y: 6, opacity: 0 }, { y: 0, opacity: 1, duration: 0.20, stagger: 0.06, ease: 'power2.out' }, 0.42);
  }
  if (document.querySelectorAll('.t-anim-eq').length > 0) {
    tl.fromTo('.t-anim-eq', { scale: 0.94, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.20, stagger: 0.06, ease: 'power2.out' }, 0.54);
  }
  if (document.querySelectorAll('.t-anim-verdict').length > 0) {
    tl.fromTo('.t-anim-verdict', { y: 5, opacity: 0 }, { y: 0, opacity: 1, duration: 0.18, ease: 'power2.out' }, 0.68);
  }
  window.__seek = function(p) {
    var clamped = Math.max(0, Math.min(1, Number(p) || 0));
    tl.progress(Math.min(1, clamped / 0.74));
  };
  window.addEventListener('message', function(e) {
    if (e && e.data && e.data.type === 'seek') window.__seek(e.data.progress);
  });
  window.__seek(0.85);`;

    return buildBaseShell({
      title: spec.title,
      kicker: spec.kicker,
      skin,
      layoutVariant,
      bodyHtml,
      extraCss,
      scriptJs: tLedgerScript,
    });
  }

  if (spec.template === 'geo-route') {
    const stripNum = (s: string) => s.replace(/^\s*\d+[\.\)]\s*/, '').trim();
    const stops = spec.stops;
    const stopCards: SceneCardItem[] = stops.map((s, i) => ({
      title: `${i + 1}. ${stripNum(s.title || s.label)}`,
      body: s.desc || '',
      icon: s.icon || (i === 0 ? 'compass' : 'pin'),
      accent: (['amber', 'red', 'green', 'blue', 'purple'] as AccentTone[])[i % 5],
    }));

    const isDense = stops.length >= 5;
    const denseStopsCss = isDense
      ? `
      html body .h5-split > .h5-side-stack.dsl-side-pane.geo-dense-stops {
        display: grid !important;
        grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
        gap: 8px !important;
        align-content: center !important;
      }
      html body .h5-split > .h5-side-stack.dsl-side-pane.geo-dense-stops .h5-card { padding: 8px 10px !important; }
      html body .h5-split > .h5-side-stack.dsl-side-pane.geo-dense-stops .h5-card-title { font-size: 11.8px !important; }
      html body .h5-split > .h5-side-stack.dsl-side-pane.geo-dense-stops .h5-card-body { font-size: 10.6px !important; line-height: 1.32 !important; }`
      : '';

    const isWorldMap = spec.region === 'world';
    const portraitMapMaxW = isWorldMap ? '100%' : isDense ? '262px' : '290px';
    const extraCss = `
      #dsl-map {
        min-height: 220px;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      @media (orientation: landscape) {
        .dsl-visual-pane { max-height: 392px; }
        #dsl-map { height: 100%; max-height: 368px; }
        #dsl-map > svg {
          width: auto !important;
          max-width: 100%;
          height: 100% !important;
          max-height: 364px;
          margin: 0 auto;
        }
      }
      @media (orientation: portrait) {
        html body .h5-split > .h5-panel.dsl-visual-pane {
          flex: 0 0 auto !important;
          height: auto !important;
          max-height: none !important;
          min-height: 0 !important;
          align-items: center;
        }
        html body #dsl-map {
          width: 100% !important;
          max-width: ${portraitMapMaxW} !important;
          height: auto !important;
          min-height: 0 !important;
          flex: 0 0 auto !important;
          margin: 0 auto !important;
          display: block !important;
        }
        html body #dsl-map > svg {
          width: 100% !important;
          height: auto !important;
          display: block !important;
          margin: 0 auto !important;
        }
      }
      ${denseStopsCss}`;

    const bodyHtml = `
      <div class="${splitCls}">
        <div class="h5-panel dsl-visual-pane" style="padding:10px;">
          <div id="dsl-map" class="h5-chart-wrap"></div>
        </div>
        <div class="h5-side-stack dsl-side-pane${isDense ? ' geo-dense-stops' : ''}">
          ${renderSideCards(stopCards, isDark, stops.length)}
        </div>
      </div>`;

    const mapCfg = {
      region: spec.region,
      stops: stops.map(s => ({id:s.id, label:stripNum(s.label), hub:s.hub,
        lat:s.lat ?? s.latitude, lon:s.lon ?? s.lng ?? s.longitude, x:s.x, y:s.y})),
      dark: isDark,
    };

    return buildBaseShell({
      title: spec.title,
      kicker: spec.kicker,
      skin,
      layoutVariant,
      bodyHtml,
      extraCss,
      scriptJs: standardSeekScript(
        `var map = window.GeoViz ? GeoViz.mount('#dsl-map', ${safeJson(mapCfg)}) : null;`,
        `var mapProgress = Math.min(1, clamped * 1.25);
         if (map && map.setProgress) map.setProgress(mapProgress);
         ${stops.length > 6 ? `var current = Math.floor(Math.min(1,mapProgress / 0.72) * ${stops.length-1});
         document.querySelectorAll('.dsl-side-pane .h5-card').forEach(function(card,index) {
           card.style.display = Math.floor(index/6) === Math.floor(current/6) ? '' : 'none';
         });` : ''}`,
      ),
    });
  }

  if (spec.template === 'comparison-vs') {
    const leftCol = accentColor(spec.left.accent ?? 'red', isDark);
    const rightCol = accentColor(spec.right.accent ?? 'green', isDark);
    const tableHtml =
      spec.tableRows && spec.tableRows.length > 0
        ? `<div class="vs-table-wrap anim-card">
            <table class="h5-ledger">
              <thead>
                <tr style="border-bottom:1.5px solid ${isDark ? 'rgba(148,163,184,0.28)' : '#CBD5E1'};font-weight:800;font-size:11px;">
                  <td style="width:24%;color:${isDark ? '#94A3B8' : '#475569'};text-transform:uppercase;letter-spacing:0.05em;">Tiêu chí</td>
                  <td style="width:38%;color:${leftCol};">${esc(spec.left.title)}</td>
                  <td style="width:38%;color:${rightCol};">${esc(spec.right.title)}</td>
                </tr>
              </thead>
              <tbody>
                ${spec.tableRows
                  .slice(0, 3)
                  .map(
                    (r) => `<tr class="anim-row">
                      <td style="font-weight:700;">${escMd(r.criteria)}</td>
                      <td>${escMd(r.leftVal)}</td>
                      <td style="font-weight:700;color:${rightCol};">${escMd(r.rightVal)}</td>
                    </tr>`,
                  )
                  .join('')}
              </tbody>
            </table>
          </div>`
        : '';

    const extraCss = `
      .vs-grid { width:100%; align-self:stretch; display:grid; grid-template-columns:minmax(0, 1fr) minmax(0, 1fr); gap:22px; flex:0 0 auto; align-items:stretch; }
      .vs-col { padding:16px 20px 15px; border:1px solid ${isDark ? 'rgba(148,163,184,0.16)' : '#E2E8F0'}; border-top:3.5px solid var(--vs-col); background:${isDark ? 'rgba(15,23,42,0.52)' : 'rgba(255,255,255,0.78)'}; border-radius:4px 4px 12px 12px; display:flex; flex-direction:column; gap:7px; }
      .vs-col-head { display:flex; align-items:center; justify-content:space-between; gap:10px; }
      .vs-col-title { font-size:17px; font-weight:800; color:var(--vs-col); line-height:1.25; }
      .vs-col-tag { font-size:10.5px; font-weight:800; text-transform:uppercase; letter-spacing:0.06em; color:var(--vs-col); opacity:0.92; padding:2px 8px; border-radius:999px; background:${isDark ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.06)'}; }
      .vs-col-sub { font-size:12.8px; opacity:0.82; line-height:1.38; }
      .vs-list { list-style:none; display:flex; flex-direction:column; gap:8px; margin-top:4px; }
      .vs-list li { font-size:13.2px; line-height:1.44; padding-left:16px; position:relative; }
      .vs-list li::before { content:'—'; position:absolute; left:0; font-weight:800; color:var(--vs-col); }
      .vs-table-wrap { width:100%; align-self:stretch; padding:12px 18px; border-radius:12px; border:1px solid ${isDark ? 'rgba(148,163,184,0.16)' : '#E2E8F0'}; background:${isDark ? 'rgba(15,23,42,0.44)' : 'rgba(255,255,255,0.68)'}; flex:0 0 auto; }
      .vs-table-wrap .h5-ledger { width:100%; font-size:13px; }
      .vs-table-wrap .h5-ledger td { padding:9px 10px; }
      @media (max-aspect-ratio: 1/1) { .vs-grid { grid-template-columns:1fr; gap:14px; } }`;

    const renderCol = (side: ComparisonVsDsl['left'], col: string) => `
      <div class="vs-col anim-card" style="--vs-col:${col};">
        <div class="vs-col-head">
          <span class="vs-col-title">${esc(side.title)}</span>
          ${side.badge ? `<span class="vs-col-tag">${esc(side.badge)}</span>` : ''}
        </div>
        ${side.subtitle ? `<div class="vs-col-sub">${escMd(side.subtitle)}</div>` : ''}
        <ul class="vs-list">
          ${(side.points || []).slice(0, 3).map((pt) => `<li class="anim-row">${escMd(pt)}</li>`).join('')}
        </ul>
      </div>`;

    const bodyHtml = `
      <div class="vs-grid">
        ${renderCol(spec.left, leftCol)}
        ${renderCol(spec.right, rightCol)}
      </div>
      ${tableHtml}`;

    return buildBaseShell({
      title: spec.title,
      kicker: spec.kicker,
      skin,
      layoutVariant,
      bodyHtml,
      extraCss,
      scriptJs: standardSeekScript('', ''),
    });
  }

  if (spec.template === 'funnel-filter') {
    const stages = spec.stages.slice(0, 5);
    const palette: AccentTone[] = ['blue', 'amber', 'green', 'purple', 'cyan'];
    // Open editorial note rows beside the SVG funnel (ZERO heavy boxed cards!)
    const notesHtml = `<div class="ed-notes">${stages
      .map((st, i) => {
        const col = accentColor(st.accent ?? palette[i % palette.length], isDark);
        return `<div class="ed-note anim-row" style="--note-accent:${col};">
          <div class="ed-note-top">
            <span class="ed-note-title">${esc(st.title)}</span>
            <span class="ed-note-tag">${esc(st.label)}</span>
          </div>
          <div class="ed-note-body">${escMd(st.desc)}</div>
        </div>`;
      })
      .join('\n')}</div>`;

    // Mathematically exact trapezoidal SVG funnel with word-boundary 2-line wrap (ZERO ugly "..." truncation!)
    const wrapFunnelWords = (raw: string, maxChars: number): string[] => {
      const words = raw.trim().split(/\s+/);
      const lines: string[] = [];
      let cur = '';
      for (const w of words) {
        const next = cur ? `${cur} ${w}` : w;
        if (next.length <= maxChars || !cur) {
          cur = next;
        } else {
          lines.push(cur);
          cur = w;
          if (lines.length === 1 && cur.length > maxChars) break;
        }
      }
      if (cur && lines.length < 2) lines.push(cur);
      if (lines.length === 2 && lines[1].length > maxChars + 2) {
        lines[1] = `${lines[1].slice(0, maxChars)}…`;
      }
      return lines;
    };

    const n = stages.length;
    const topY = 14;
    const tierH = Math.min(54, Math.floor(194 / n));
    const gapY = 7;
    const maxW = 376;
    const minW = 204;
    const cx = 210;
    const tiersSvg = stages
      .map((st, i) => {
        const col = accentColor(st.accent ?? palette[i % palette.length], isDark);
        const y0 = topY + i * (tierH + gapY);
        const y1 = y0 + tierH;
        const w0 = maxW - ((maxW - minW) * i) / n;
        const w1 = maxW - ((maxW - minW) * (i + 1)) / n;
        const x0L = cx - w0 / 2;
        const x0R = cx + w0 / 2;
        const x1L = cx - w1 / 2;
        const x1R = cx + w1 / 2;
        const maxLabelChars = Math.max(18, Math.floor((w1 - 18) / 6.3));
        const wrapped = wrapFunnelWords(`${i + 1}. ${st.title}`, maxLabelChars);
        const textSvg =
          wrapped.length === 1
            ? `<text x="${cx}" y="${(y0 + tierH * 0.57).toFixed(1)}" text-anchor="middle" fill="${isDark ? '#F8FAFC' : '#0F172A'}" font-size="11.5" font-weight="800">${esc(wrapped[0])}</text>`
            : `<text x="${cx}" y="${(y0 + tierH * 0.42).toFixed(1)}" text-anchor="middle" fill="${isDark ? '#F8FAFC' : '#0F172A'}" font-size="10.8" font-weight="800">${esc(wrapped[0])}</text>
               <text x="${cx}" y="${(y0 + tierH * 0.74).toFixed(1)}" text-anchor="middle" fill="${isDark ? '#CBD5E1' : '#334155'}" font-size="10.5" font-weight="700">${esc(wrapped[1])}</text>`;
        return `<g class="anim-row">
          <polygon points="${x0L.toFixed(1)},${y0} ${x0R.toFixed(1)},${y0} ${x1R.toFixed(1)},${y1} ${x1L.toFixed(1)},${y1}" fill="${col}1C" stroke="${col}" stroke-width="1.8" stroke-linejoin="round" />
          ${textSvg}
        </g>`;
      })
      .join('\n');

    const funnelBottomY = topY + n * (tierH + gapY);
    const outCol = accentColor(spec.output.accent ?? 'red', isDark);
    const outY = funnelBottomY + 26;
    const outMaxChars = 34;
    const outTitleShort = spec.output.title.length > outMaxChars ? `${spec.output.title.slice(0, outMaxChars - 1)}…` : spec.output.title;

    const funnelSvg = `<div class="h5-panel anim-card" style="justify-content:center;align-items:center;">
      <svg viewBox="0 0 420 300" style="width:100%;height:100%;max-height:340px;">
        ${tiersSvg}
        <g class="anim-row">
          <line x1="${cx}" y1="${funnelBottomY + 2}" x2="${cx}" y2="${outY - 8}" stroke="${outCol}" stroke-width="2.5" stroke-dasharray="4 4" />
          <polygon points="${cx - 6},${outY - 12} ${cx + 6},${outY - 12} ${cx},${outY - 2}" fill="${outCol}" />
          <rect x="46" y="${outY}" width="328" height="44" rx="10" fill="${outCol}22" stroke="${outCol}" stroke-width="2" />
          <text x="${cx}" y="${outY + 26}" text-anchor="middle" fill="${isDark ? '#F8FAFC' : '#0F172A'}" font-size="12.5" font-weight="900">${esc(outTitleShort)}</text>
        </g>
      </svg>
    </div>`;

    const bodyHtml = `<div class="${splitCls}">
      <div class="dsl-side-pane" style="display:flex;flex-direction:column;justify-content:center;">${notesHtml}</div>
      <div class="dsl-visual-pane" style="display:flex;flex-direction:column;min-height:0;">${funnelSvg}</div>
    </div>`;

    return buildBaseShell({
      title: spec.title,
      kicker: spec.kicker,
      skin,
      layoutVariant,
      bodyHtml,
      extraCss: '',
      scriptJs: standardSeekScript('', ''),
    });
  }

  if (spec.template === 'swimlane-handoff') {
    const lanes = spec.lanes.slice(0, 5);
    const isCompact4Plus = lanes.length >= 4;
    const lanePalette: AccentTone[] = ['blue', 'green', 'amber', 'purple', 'cyan'];
    // Clean airy swimlane bands (NO triple-nested card-inside-card borders!) + open editorial side notes & plain footnote!
    const lanesHtml = lanes
      .map((lane, li) => {
        const col = accentColor(lane.accent ?? lanePalette[li % lanePalette.length], isDark);
        const chipsHtml = (lane.steps || [])
          .slice(0, 4)
          .map((st, si, arr) => {
            const arrow = si < arr.length - 1 ? `<div class="sl-arrow" style="color:${col};">→</div>` : '';
            return `<div class="sl-chip anim-row" style="border-color:${col}55;background:${isDark ? 'rgba(15,23,42,0.78)' : '#FFFFFF'};">
              <div class="sl-chip-top">
                ${st.num ? `<span class="sl-num" style="background:${col};">${esc(st.num)}</span>` : ''}
                <span class="sl-title">${esc(st.title)}</span>
              </div>
              ${st.sub ? `<div class="sl-sub">${escMd(st.sub)}</div>` : ''}
            </div>${arrow}`;
          })
          .join('');
        return `<div class="sl-lane anim-card" style="border-left:3.5px solid ${col};background:${col}0B;">
          <div class="sl-lane-head">
            <span class="sl-role" style="color:${col};">${esc(lane.role)}</span>
            ${lane.badge ? `<span class="sl-lane-tag" style="color:${col};">${esc(lane.badge)}</span>` : ''}
          </div>
          <div class="sl-steps-row">${chipsHtml}</div>
        </div>`;
      })
      .join('\n');

    // Open plain-typography bottom footnote (ZERO boxed card border!)
    const noteHtml = spec.handoffNote
      ? `<div class="ed-footnote anim-row" style="--fn-col:${accentColor('cyan', isDark)};">
          <span class="ed-fn-lbl">✦ Nguyên tắc:</span>
          <span class="ed-fn-txt">${escMd(spec.handoffNote)}</span>
        </div>`
      : '';

    const extraCss = `
      .sl-wrap { display:flex; flex-direction:column; gap:${isCompact4Plus ? '5px' : '8px'}; flex:1; justify-content:center; min-height:0; }
      .sl-lane { border:none; border-radius:0 10px 10px 0; padding:${isCompact4Plus ? '5px 10px' : '8px 12px'}; display:flex; flex-direction:column; gap:${isCompact4Plus ? '4px' : '6px'}; }
      .sl-lane-head { display:flex; align-items:center; justify-content:space-between; gap:8px; }
      .sl-role { font-size:${isCompact4Plus ? '10.4px' : '11px'}; font-weight:900; text-transform:uppercase; letter-spacing:0.06em; }
      .sl-lane-tag { font-size:9.8px; font-weight:700; opacity:0.82; letter-spacing:0.04em; text-transform:uppercase; }
      .sl-steps-row { display:flex; align-items:stretch; gap:8px; flex-wrap:wrap; }
      .sl-chip { flex:1; min-width:126px; border:1px solid; border-radius:8px; padding:${isCompact4Plus ? '5px 8px' : '7px 9px'}; display:flex; flex-direction:column; gap:2px; }
      .sl-chip-top { display:flex; align-items:center; gap:6px; }
      .sl-num { width:${isCompact4Plus ? '18px' : '20px'}; height:${isCompact4Plus ? '18px' : '20px'}; border-radius:999px; color:#FFF; font-size:10px; font-weight:900; display:inline-flex; align-items:center; justify-content:center; flex-shrink:0; }
      .sl-title { font-size:${isCompact4Plus ? '11.4px' : '12px'}; font-weight:800; line-height:1.25; }
      .sl-sub { font-size:${isCompact4Plus ? '10.3px' : '10.8px'}; opacity:0.82; line-height:1.28; }
      .sl-arrow { font-size:16px; font-weight:900; flex-shrink:0; opacity:0.85; align-self:center; }
      @media (max-aspect-ratio: 1/1) {
        .sl-steps-row { flex-direction:column; align-items:stretch; }
        .sl-arrow { transform:rotate(90deg); text-align:center; font-size:14px; line-height:1; }
      }`;

    // Right-side notes are open borderless editorial notes (ZERO extra card boxes alongside the 3 swimlanes!)
    const sideHtml =
      spec.cards && spec.cards.length > 0
        ? `<div class="dsl-side-pane" style="display:flex;flex-direction:column;justify-content:center;">${renderEditorialNotes(spec.cards, isDark)}</div>`
        : '';

    const bodyHtml = sideHtml
      ? `<div class="${splitCls}"><div class="dsl-visual-pane sl-wrap">${lanesHtml}</div>${sideHtml}</div>${noteHtml}`
      : `<div class="sl-wrap">${lanesHtml}${noteHtml}</div>`;

    return buildBaseShell({
      title: spec.title,
      kicker: spec.kicker,
      skin,
      layoutVariant,
      bodyHtml,
      extraCss,
      scriptJs: standardSeekScript('', ''),
    });
  }

  if (spec.template === 'pitfall-track') {
    const steps = spec.steps.slice(0, 7);
    const pitfalls = spec.pitfalls.slice(0, 3);
    const pitColors: AccentTone[] = ['red', 'amber', 'purple'];
    const pitfallsHtml = `<div class="ed-notes">${pitfalls
      .map((pf, i) => {
        const col = accentColor(pf.accent ?? pitColors[i % pitColors.length], isDark);
        return `<div class="ed-note anim-row" style="--note-accent:${col};">
          <div class="ed-note-top">
            <span class="ed-note-title">${esc(pf.title)}</span>
            ${pf.badge ? `<span class="ed-note-tag">${esc(pf.badge)}</span>` : ''}
          </div>
          <div class="ed-note-body"><strong>Hành vi:</strong> ${escMd(pf.behavior)}</div>
          <div class="ed-note-body" style="color:${col};"><strong>Hậu quả:</strong> ${escMd(pf.consequence)}</div>
        </div>`;
      })
      .join('\n')}</div>`;

    // Mathematically evenly-spaced step track SVG — 2-line wrapped labels in 16:9 + full-width vertical portrait stack in 9:16!
    const n = Math.max(3, steps.length);
    const leftX = 48;
    const rightX = 422;
    const trackY = 114;
    const dx = (rightX - leftX) / (n - 1);
    const radius = n >= 6 ? 18 : 20;
    const redCol = accentColor('red', isDark);
    const blueCol = accentColor('blue', isDark);
    const amberCol = accentColor('amber', isDark);

    const wrapStepLabel2Lines = (raw: string, maxPerLine: number): [string, string] => {
      const words = String(raw || '').trim().split(/\s+/).filter(Boolean);
      if (words.length <= 1 || raw.length <= maxPerLine) {
        return [raw.slice(0, maxPerLine + 2), ''];
      }
      let l1 = '';
      let splitAt = 0;
      for (let wi = 0; wi < words.length; wi++) {
        const cand = l1 ? `${l1} ${words[wi]}` : words[wi];
        if (cand.length <= maxPerLine || !l1) {
          l1 = cand;
          splitAt = wi + 1;
        } else {
          break;
        }
      }
      const rest = words.slice(splitAt).join(' ');
      const l2 = rest.length > maxPerLine + 2 ? `${rest.slice(0, maxPerLine + 1)}…` : rest;
      return [l1, l2];
    };

    const nodesSvg = steps
      .map((st, i) => {
        const cx = leftX + i * dx;
        const stroke = st.skipped ? redCol : blueCol;
        const fill = st.skipped ? `${redCol}26` : `${blueCol}1F`;
        const maxLineChars = n >= 6 ? 9 : n === 5 ? 11 : 13;
        const [ln1, ln2] = wrapStepLabel2Lines(st.label, maxLineChars);
        const connLine =
          i < n - 1
            ? `<line x1="${(cx + radius + 3).toFixed(1)}" y1="${trackY}" x2="${(cx + dx - radius - 3).toFixed(1)}" y2="${trackY}" stroke="${isDark ? '#475569' : '#94A3B8'}" stroke-width="2" stroke-dasharray="4 4" />`
            : '';
        return `${connLine}
        <g class="anim-row">
          <circle cx="${cx.toFixed(1)}" cy="${trackY}" r="${radius}" fill="${fill}" stroke="${stroke}" stroke-width="2.2" />
          <text x="${cx.toFixed(1)}" y="${trackY + 5}" text-anchor="middle" fill="${st.skipped ? redCol : (isDark ? '#F8FAFC' : '#0F172A')}" font-size="${st.skipped ? 15 : 13}" font-weight="900">${st.skipped ? '✕' : esc(st.num)}</text>
          <text x="${cx.toFixed(1)}" y="${trackY + radius + 16}" text-anchor="middle" fill="${st.skipped ? redCol : (isDark ? '#CBD5E1' : '#334155')}" font-size="9.8" font-weight="700">${esc(ln1)}</text>
          ${ln2 ? `<text x="${cx.toFixed(1)}" y="${trackY + radius + 29}" text-anchor="middle" fill="${st.skipped ? redCol : (isDark ? '#CBD5E1' : '#334155')}" font-size="9.8" font-weight="700">${esc(ln2)}</text>` : ''}
        </g>`;
      })
      .join('\n');

    const hasSkipped = steps.some((s) => s.skipped);
    const skipArcSvg = hasSkipped
      ? `<g class="anim-row">
          <path d="M ${leftX} ${trackY - radius - 6} Q ${(leftX + rightX) / 2} 34 ${rightX} ${trackY - radius - 6}" fill="none" stroke="${redCol}" stroke-width="2.4" stroke-dasharray="6 5" />
          <text x="${(leftX + rightX) / 2}" y="40" text-anchor="middle" fill="${redCol}" font-size="11.5" font-weight="900">${esc(spec.arcLabel || 'NHẢY CÓC — BỎ QUA KIỂM CHỨNG')}</text>
        </g>`
      : '';

    const portRowStep = 50;
    const portInnerH = 26 + n * portRowStep;
    const portSvgH = portInnerH + (spec.trackLabel ? 42 : 18);
    const portNodesSvg = steps
      .map((st, i) => {
        const cy = 36 + i * portRowStep;
        const stroke = st.skipped ? redCol : blueCol;
        const fill = st.skipped ? `${redCol}26` : `${blueCol}1F`;
        const connV =
          i < n - 1
            ? `<line x1="56" y1="${cy + 18}" x2="56" y2="${cy + portRowStep - 18}" stroke="${isDark ? '#475569' : '#94A3B8'}" stroke-width="2.2" stroke-dasharray="4 4" />`
            : '';
        return `${connV}
        <g class="anim-row">
          <rect x="88" y="${cy - 17}" width="268" height="34" rx="10" fill="${isDark ? 'rgba(15,23,42,0.72)' : 'rgba(255,255,255,0.9)'}" stroke="${stroke}55" stroke-width="1.2" />
          <circle cx="56" cy="${cy}" r="16" fill="${fill}" stroke="${stroke}" stroke-width="2.2" />
          <text x="56" y="${cy + 5}" text-anchor="middle" fill="${st.skipped ? redCol : (isDark ? '#F8FAFC' : '#0F172A')}" font-size="13" font-weight="900">${st.skipped ? '✕' : esc(st.num)}</text>
          <text x="102" y="${cy + 5}" text-anchor="start" fill="${st.skipped ? redCol : (isDark ? '#F8FAFC' : '#0F172A')}" font-size="13.5" font-weight="700">${esc(st.label)}</text>
        </g>`;
      })
      .join('\n');

    const trackExtraCss = `
      .dsl-track-portrait { display: none !important; }
      @media (max-aspect-ratio: 1 / 1) {
        .dsl-track-landscape { display: none !important; }
        .dsl-track-portrait { display: block !important; width: 100%; height: auto; max-height: 430px; }
      }`;

    const trackSvg = `<div class="h5-panel anim-card" style="justify-content:center;align-items:center;">
      <svg class="dsl-track-landscape" viewBox="0 0 470 226" style="width:100%;height:100%;max-height:310px;">
        <rect x="14" y="70" width="442" height="108" rx="14" fill="none" stroke="${amberCol}66" stroke-width="1.4" stroke-dasharray="6 5" />
        ${skipArcSvg}
        ${nodesSvg}
        ${spec.trackLabel ? `<text x="235" y="204" text-anchor="middle" fill="${amberCol}" font-size="11.5" font-weight="800">${esc(spec.trackLabel)}</text>` : ''}
      </svg>
      <svg class="dsl-track-portrait" viewBox="0 0 380 ${portSvgH}">
        <rect x="16" y="10" width="348" height="${portInnerH - 6}" rx="14" fill="none" stroke="${amberCol}66" stroke-width="1.4" stroke-dasharray="6 5" />
        ${portNodesSvg}
        ${spec.trackLabel ? `<text x="190" y="${portSvgH - 10}" text-anchor="middle" fill="${amberCol}" font-size="13" font-weight="800">${esc(spec.trackLabel)}</text>` : ''}
      </svg>
    </div>`;

    const bodyHtml = `<div class="${splitCls}">
      <div class="h5-side-stack dsl-side-pane" style="justify-content:center;">${pitfallsHtml}</div>
      <div class="dsl-visual-pane" style="display:flex;flex-direction:column;min-height:0;">${trackSvg}</div>
    </div>`;

    return buildBaseShell({
      title: spec.title,
      kicker: spec.kicker,
      skin,
      layoutVariant,
      bodyHtml,
      extraCss: trackExtraCss,
      scriptJs: standardSeekScript('', ''),
    });
  }

  if (spec.template === 'code-diff-terminal') {
    const linesHtml = spec.lines
      .slice(0, 12)
      .map((ln, idx) => {
        const cls = ln.kind === 'add' ? 'cd-add' : ln.kind === 'del' ? 'cd-del' : 'cd-ctx';
        const prefix = ln.kind === 'add' ? '+' : ln.kind === 'del' ? '−' : ' ';
        return `<div class="cd-line ${cls} anim-row"><span class="cd-ln">${idx + 1}</span><span class="cd-pfx">${prefix}</span><span class="cd-txt">${esc(ln.text)}</span></div>`;
      })
      .join('\n');

    const consoleHtml =
      spec.consoleLines && spec.consoleLines.length > 0
        ? `<div class="cd-console anim-card">
            <div class="cd-console-hd">${esc(spec.consoleTitle || 'Kết quả kiểm chứng')}</div>
            ${spec.consoleLines
              .slice(0, 5)
              .map((cl) => {
                const c = cl.tone === 'ok' ? '#34D399' : cl.tone === 'err' ? '#F87171' : '#7DD3FC';
                return `<div class="cd-console-ln anim-row" style="color:${c};">${esc(cl.text)}</div>`;
              })
              .join('')}
          </div>`
        : '';

    const codeWinHtml = `<div class="cd-window anim-card">
      <div class="cd-bar">
        <span class="cd-dots"><i></i><i></i><i></i></span>
        <span class="cd-file">${esc(spec.fileName || 'prompt_diff.txt')}</span>
      </div>
      <div class="cd-body">${linesHtml}</div>
    </div>${consoleHtml}`;

    const sideHtml =
      spec.cards && spec.cards.length > 0
        ? `<div class="dsl-side-pane" style="display:flex;flex-direction:column;justify-content:center;">${renderEditorialNotes(spec.cards, isDark)}</div>`
        : '';

    const extraCss = `
      .cd-window { background:#0B1220; border:1px solid #334155; border-radius:12px; overflow:hidden; display:flex; flex-direction:column; color:#E2E8F0; flex:1; }
      .cd-bar { background:#111C33; padding:8px 12px; display:flex; align-items:center; gap:10px; border-bottom:1px solid #1E293B; }
      .cd-dots { display:flex; gap:5px; }
      .cd-dots i { width:9px; height:9px; border-radius:999px; display:block; background:#475569; }
      .cd-dots i:first-child { background:#EF4444; } .cd-dots i:nth-child(2) { background:#F59E0B; } .cd-dots i:nth-child(3) { background:#10B981; }
      .cd-file { font-family:ui-monospace,monospace; font-size:11.5px; color:#94A3B8; font-weight:700; }
      .cd-body { padding:10px 0; font-family:ui-monospace,SFMono-Regular,monospace; font-size:12px; line-height:1.45; display:flex; flex-direction:column; gap:2px; }
      .cd-line { display:flex; gap:8px; padding:2px 12px; white-space:pre-wrap; word-break:break-word; }
      .cd-ln { width:20px; text-align:right; color:#64748B; flex-shrink:0; user-select:none; }
      .cd-pfx { width:12px; font-weight:900; flex-shrink:0; }
      .cd-add { background:rgba(16,185,129,0.16); color:#A7F3D0; } .cd-add .cd-pfx { color:#34D399; }
      .cd-del { background:rgba(239,68,68,0.16); color:#FECACA; text-decoration:line-through; } .cd-del .cd-pfx { color:#F87171; }
      .cd-console { margin-top:8px; background:#090F1C; border:1px solid #1E293B; border-radius:10px; padding:8px 12px; font-family:ui-monospace,monospace; font-size:11.5px; display:flex; flex-direction:column; gap:4px; }
      .cd-console-hd { font-size:10px; text-transform:uppercase; letter-spacing:0.08em; color:#64748B; font-weight:800; }`;

    const bodyHtml = sideHtml
      ? `<div class="${splitCls}"><div class="dsl-visual-pane" style="display:flex;flex-direction:column;min-height:0;">${codeWinHtml}</div>${sideHtml}</div>`
      : `<div style="display:flex;flex-direction:column;flex:1;min-height:0;">${codeWinHtml}</div>`;

    return buildBaseShell({
      title: spec.title,
      kicker: spec.kicker,
      skin,
      layoutVariant,
      bodyHtml,
      extraCss,
      scriptJs: standardSeekScript('', ''),
    });
  }

  if (spec.template === 'concept-spotlight') {
    const centerCol = accentColor(spec.center.accent ?? 'blue', isDark);
    const satPalette: AccentTone[] = ['cyan', 'green', 'amber', 'purple', 'red', 'blue'];
    const sats = spec.satellites.slice(0, 6);
    const isDense = sats.length >= 5;

    // Clean luminous orbital SVG hub (ZERO detached stub lines — real pixel-exact Bezier branches connect to every row dot!)
    const hubHtml = `<div class="sp-hub" id="sp-hub">
      <svg class="sp-hub-svg" viewBox="0 0 260 260" aria-hidden="true">
        <defs>
          <radialGradient id="spHubGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="${centerCol}" stop-opacity="${isDark ? '0.24' : '0.16'}" />
            <stop offset="70%" stop-color="${centerCol}" stop-opacity="${isDark ? '0.06' : '0.04'}" />
            <stop offset="100%" stop-color="${centerCol}" stop-opacity="0" />
          </radialGradient>
        </defs>
        <circle cx="130" cy="130" r="124" fill="url(#spHubGlow)" />
        <circle cx="130" cy="130" r="108" fill="none" stroke="${centerCol}" stroke-opacity="0.34" stroke-width="1.4" stroke-dasharray="5 5" />
        <circle cx="130" cy="130" r="90" fill="${isDark ? 'rgba(15,23,42,0.78)' : 'rgba(255,255,255,0.88)'}" stroke="${centerCol}" stroke-width="2" />
      </svg>
      <div class="sp-hub-copy">
        ${spec.center.badge ? `<div class="sp-hub-badge" style="color:${centerCol};">${esc(spec.center.badge)}</div>` : ''}
        <div class="sp-hub-title">${esc(spec.center.title)}</div>
        ${spec.center.subtitle ? `<div class="sp-hub-sub">${escMd(spec.center.subtitle)}</div>` : ''}
      </div>
    </div>`;

    // Open borderless editorial rows — ZERO heavy boxed cards, uniform tag column for razor-sharp vertical alignment!
    const satColors = sats.map((sat, i) => accentColor(sat.accent ?? satPalette[i % satPalette.length], isDark));
    const maxTagLen = Math.max(6, ...sats.map((sat, i) => (sat.label || String(i + 1).padStart(2, '0')).length));
    const railColPx = Math.min(168, Math.max(100, Math.round(maxTagLen * 7.8 + 26)));
    const satsHtml = sats
      .map((sat, i) => {
        const col = satColors[i];
        const tagText = sat.label || String(i + 1).padStart(2, '0');
        return `<div class="sp-row anim-row" data-sp-idx="${i}" data-sp-col="${col}" style="--row-col:${col};">
          <div class="sp-row-rail">
            <span class="sp-row-dot"></span>
            <span class="sp-row-tag">${esc(tagText)}</span>
          </div>
          <div class="sp-row-content">
            <div class="sp-row-title">${esc(sat.title)}</div>
            <div class="sp-row-desc">${escMd(sat.desc)}</div>
          </div>
        </div>`;
      })
      .join('\n');

    // Clean plain typography footnote — NO card border/box at bottom!
    const footerHtml = spec.footerNote
      ? `<div class="sp-footnote anim-card" style="--fn-col:${centerCol};">
          <span class="sp-fn-mark">✦</span>
          <span class="sp-fn-text">${escMd(spec.footerNote)}</span>
        </div>`
      : '';

    const extraCss = `
      .sp-wrap { display:flex; flex-direction:column; gap:${isDense ? '10px' : '14px'}; flex:1; justify-content:center; min-height:0; }
      .sp-main { position:relative; display:grid; grid-template-columns:minmax(220px, 0.72fr) minmax(0, 1.52fr); gap:60px; align-items:center; flex:1; min-height:0; }
      .sp-conn-svg { position:absolute; inset:0; width:100%; height:100%; pointer-events:none; overflow:visible; z-index:1; }
      .sp-hub { position:relative; z-index:2; display:flex; align-items:center; justify-content:center; min-height:220px; }
      .sp-hub-svg { width:246px; height:246px; max-width:100%; display:block; flex-shrink:0; }
      .sp-hub-copy { position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; padding:42px 54px; gap:5px; pointer-events:none; }
      .sp-hub-badge { font-size:9.5px; font-weight:800; letter-spacing:0.09em; text-transform:uppercase; max-width:132px; }
      .sp-hub-title { font-size:15.5px; font-weight:900; line-height:1.22; color:${isDark ? '#F8FAFC' : '#0F172A'}; max-width:136px; }
      .sp-hub-sub { font-size:10.5px; line-height:1.35; color:${isDark ? '#CBD5E1' : '#475569'}; max-width:132px; }
      .sp-list { position:relative; z-index:2; display:flex; flex-direction:column; justify-content:center; gap:0; }
      .sp-row { display:grid; grid-template-columns:${railColPx}px minmax(0, 1fr); gap:16px; align-items:start; padding:${isDense ? '7px 4px' : '10px 4px'}; border-bottom:1px solid ${isDark ? 'rgba(148,163,184,0.14)' : 'rgba(15,23,42,0.10)'}; }
      .sp-row:last-child { border-bottom:none; }
      .sp-row-rail { display:flex; align-items:center; gap:8px; padding-top:3px; min-width:0; }
      .sp-row-dot { width:9px; height:9px; border-radius:999px; background:var(--row-col); box-shadow:0 0 10px var(--row-col); flex-shrink:0; }
      .sp-row-tag { font-size:10.5px; font-weight:800; text-transform:uppercase; letter-spacing:0.04em; color:var(--row-col); line-height:1.25; }
      .sp-row-content { display:flex; flex-direction:column; gap:${isDense ? '1px' : '3px'}; min-width:0; }
      .sp-row-title { font-size:${isDense ? '13.5px' : '14.5px'}; font-weight:800; color:${isDark ? '#F8FAFC' : '#0F172A'}; line-height:1.25; }
      .sp-row-desc { font-size:${isDense ? '11.5px' : '12.5px'}; color:${isDark ? '#CBD5E1' : '#475569'}; line-height:1.38; }
      .sp-footnote { display:flex; align-items:center; justify-content:center; gap:8px; padding:8px 6px 0; border-top:1px solid ${isDark ? 'rgba(148,163,184,0.16)' : 'rgba(15,23,42,0.10)'}; }
      .sp-fn-mark { color:var(--fn-col); font-size:12px; flex-shrink:0; }
      .sp-fn-text { font-size:12.5px; font-weight:600; color:${isDark ? '#CBD5E1' : '#334155'}; line-height:1.35; text-align:center; }
      @media (max-aspect-ratio: 1/1) {
        .sp-main { grid-template-columns:1fr; gap:12px; align-items:stretch; }
        .sp-conn-svg { display:none; }
        .sp-hub { min-height:170px; }
        .sp-hub-svg { width:192px; height:192px; }
        .sp-hub-copy { padding:26px 38px; gap:4px; }
        .sp-hub-badge { font-size:8.5px; max-width:106px; }
        .sp-hub-title { font-size:13.5px; max-width:110px; }
        .sp-hub-sub { font-size:9.5px; max-width:108px; }
        .sp-row { grid-template-columns:${Math.min(128, railColPx)}px minmax(0, 1fr); gap:12px; padding:7px 2px; }
        .sp-row-tag { font-size:9.5px; }
      }`;

    const bodyHtml = `<div class="sp-wrap"><div class="sp-main" id="sp-main"><svg class="sp-conn-svg" id="sp-conn-svg" aria-hidden="true"></svg>${hubHtml}<div class="sp-list">${satsHtml}</div></div>${footerHtml}</div>`;

    const spConnSetup = `
      var spPaths = [];
      var lastSpClamped = 0.85;
      function applySpConnSeek(clampedVal) {
        lastSpClamped = clampedVal;
        var hubEl = document.getElementById('sp-hub');
        if (hubEl) {
          var hLoc = Math.max(0, Math.min(1, clampedVal / 0.18));
          hubEl.style.opacity = String((0.55 + 0.45 * hLoc).toFixed(3));
        }
        spPaths.forEach(function(item) {
          var start = 0.05 + (item.idx / Math.max(1, item.total)) * 0.22;
          var loc = Math.max(0, Math.min(1, (clampedVal - start) / 0.24));
          var eased = 1 - Math.pow(1 - loc, 3);
          var off = (item.len * (1 - eased)).toFixed(1);
          item.path.setAttribute('stroke-dashoffset', off);
          if (item.glow) item.glow.setAttribute('stroke-dashoffset', off);
          item.dot.setAttribute('opacity', String(Math.min(1, loc * 2.2).toFixed(3)));
          if (item.row) item.row.style.opacity = String((0.46 + 0.54 * eased).toFixed(3));
        });
      }
      function layoutSpotlightBranches() {
        var mainEl = document.getElementById('sp-main');
        var svgEl = document.getElementById('sp-conn-svg');
        var hubSvg = mainEl ? mainEl.querySelector('.sp-hub-svg') : null;
        if (!mainEl || !svgEl || !hubSvg) return;
        var mr = mainEl.getBoundingClientRect();
        if (mr.width < 100 || mr.height < 80) return;
        if (window.innerWidth <= window.innerHeight) { svgEl.innerHTML = ''; spPaths = []; return; }
        var hr = hubSvg.getBoundingClientRect();
        var cx = (hr.left - mr.left) + hr.width * 0.5;
        var cy = (hr.top - mr.top) + hr.height * 0.5;
        var outerR = hr.width * (108 / 260);
        var rows = Array.prototype.slice.call(mainEl.querySelectorAll('.sp-row'));
        if (!rows.length) return;
        svgEl.setAttribute('viewBox', '0 0 ' + mr.width.toFixed(1) + ' ' + mr.height.toFixed(1));
        svgEl.innerHTML = '';
        spPaths = [];
        var ns = 'http://www.w3.org/2000/svg';
        var n = rows.length;
        rows.forEach(function(row, i) {
          var dot = row.querySelector('.sp-row-dot');
          if (!dot) return;
          var dr = dot.getBoundingClientRect();
          var col = row.getAttribute('data-sp-col') || '#38BDF8';
          var x2 = (dr.left - mr.left) + dr.width * 0.5;
          var y2 = (dr.top - mr.top) + dr.height * 0.5;
          // Anchor evenly along the right arc of the dashed ring (-48deg .. +48deg) matching row vertical order
          var frac = n > 1 ? (i / (n - 1)) * 2 - 1 : 0;
          var ang = frac * (Math.PI * 0.27);
          var x1 = cx + Math.cos(ang) * outerR;
          var y1 = cy + Math.sin(ang) * outerR;
          var dx = Math.max(28, x2 - x1);
          var d = 'M ' + x1.toFixed(1) + ' ' + y1.toFixed(1) +
                  ' C ' + (x1 + dx * 0.50).toFixed(1) + ' ' + y1.toFixed(1) + ', ' +
                  (x2 - dx * 0.44).toFixed(1) + ' ' + y2.toFixed(1) + ', ' +
                  x2.toFixed(1) + ' ' + y2.toFixed(1);

          var gPath = document.createElementNS(ns, 'path');
          gPath.setAttribute('d', d);
          gPath.setAttribute('fill', 'none');
          gPath.setAttribute('stroke', col);
          gPath.setAttribute('stroke-width', '4.5');
          gPath.setAttribute('stroke-opacity', '${isDark ? '0.16' : '0.12'}');
          gPath.setAttribute('stroke-linecap', 'round');
          svgEl.appendChild(gPath);

          var p = document.createElementNS(ns, 'path');
          p.setAttribute('d', d);
          p.setAttribute('fill', 'none');
          p.setAttribute('stroke', col);
          p.setAttribute('stroke-width', '1.9');
          p.setAttribute('stroke-opacity', '${isDark ? '0.78' : '0.72'}');
          p.setAttribute('stroke-linecap', 'round');
          svgEl.appendChild(p);

          var len = 0;
          try { len = p.getTotalLength(); } catch (_) { len = dx * 1.4; }
          p.setAttribute('stroke-dasharray', len.toFixed(1));
          gPath.setAttribute('stroke-dasharray', len.toFixed(1));

          var cNode = document.createElementNS(ns, 'circle');
          cNode.setAttribute('cx', x1.toFixed(1));
          cNode.setAttribute('cy', y1.toFixed(1));
          cNode.setAttribute('r', '4.4');
          cNode.setAttribute('fill', col);
          cNode.setAttribute('stroke', '${isDark ? '#0B1222' : '#FFFFFF'}');
          cNode.setAttribute('stroke-width', '1.5');
          svgEl.appendChild(cNode);
          spPaths.push({ path: p, glow: gPath, dot: cNode, row: row, len: len, idx: i, total: n });
        });
        applySpConnSeek(lastSpClamped);
      }
      layoutSpotlightBranches();
      setTimeout(layoutSpotlightBranches, 80);
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(layoutSpotlightBranches);
      }
      if (typeof ResizeObserver !== 'undefined') {
        var spRo = new ResizeObserver(function() { layoutSpotlightBranches(); });
        var spMainEl = document.getElementById('sp-main');
        if (spMainEl) spRo.observe(spMainEl);
      }`;

    const spConnSeek = `
      if (spPaths.length === 0) layoutSpotlightBranches();
      applySpConnSeek(clamped);`;

    return buildBaseShell({
      title: spec.title,
      kicker: spec.kicker,
      skin,
      layoutVariant,
      bodyHtml,
      extraCss,
      scriptJs: standardSeekScript(spConnSetup, spConnSeek),
    });
  }

  if (spec.template === 'takeaway-bridge') {
    const ruleCol = accentColor(spec.coreRule.accent ?? 'cyan', isDark);
    const pillarPalette: AccentTone[] = ['blue', 'green', 'amber'];
    const pillarsHtml =
      spec.keyPillars && spec.keyPillars.length > 0
        ? `<div class="tb-pillars">${spec.keyPillars
            .slice(0, 3)
            .map((p, i) => {
              const col = accentColor(p.accent ?? pillarPalette[i % pillarPalette.length], isDark);
              return `<div class="tb-pillar anim-row" style="--p-col:${col};">
                <div class="tb-pillar-head"><span class="tb-pillar-dot"></span><span>${esc(p.title)}</span></div>
                <div class="tb-pillar-desc">${escMd(p.desc)}</div>
              </div>`;
            })
            .join('')}</div>`
        : '';

    const bridgeHtml =
      spec.nextEpisode && opts.allowNextEpisodeBridge === true
        ? `<div class="tb-bridge anim-card">
          <div class="tb-bridge-left">
            <span class="tb-bridge-badge">${esc(spec.nextEpisode.badge || 'BÀI HỌC TIẾP THEO →')}</span>
            <div class="tb-bridge-title">${esc(spec.nextEpisode.title)}</div>
            <div class="tb-bridge-sub">${escMd(spec.nextEpisode.preview)}</div>
          </div>
          <div class="tb-bridge-arrow">→</div>
        </div>`
        : '';

    const extraCss = `
      .tb-wrap { display:flex; flex-direction:column; gap:18px; flex:1; justify-content:center; min-height:0; }
      .tb-rule { border-left:4px solid ${ruleCol}; padding:6px 0 6px 20px; display:flex; flex-direction:column; gap:6px; }
      .tb-rule-badge { font-size:10.5px; font-weight:800; letter-spacing:0.10em; text-transform:uppercase; color:${ruleCol}; }
      .tb-rule-head { font-size:21px; font-weight:900; line-height:1.25; color:${isDark ? '#F8FAFC' : '#0F172A'}; }
      .tb-rule-detail { font-size:13px; line-height:1.45; color:${isDark ? '#CBD5E1' : '#475569'}; }
      .tb-pillars { display:grid; grid-template-columns:repeat(${Math.max(1, Math.min(3, spec.keyPillars?.length || 1))}, minmax(0, 1fr)); gap:18px; padding:12px 0; border-top:1px solid ${isDark ? 'rgba(148,163,184,0.16)' : '#E2E8F0'}; border-bottom:1px solid ${isDark ? 'rgba(148,163,184,0.16)' : '#E2E8F0'}; }
      .tb-pillar { display:flex; flex-direction:column; gap:5px; }
      .tb-pillar-head { display:flex; align-items:center; gap:7px; font-size:13.5px; font-weight:800; color:var(--p-col); }
      .tb-pillar-dot { width:7px; height:7px; border-radius:999px; background:var(--p-col); flex-shrink:0; }
      .tb-pillar-desc { font-size:12px; line-height:1.42; color:${isDark ? '#CBD5E1' : '#475569'}; }
      .tb-bridge { background:${isDark ? 'linear-gradient(90deg, rgba(16,185,129,0.12) 0%, rgba(15,23,42,0.45) 100%)' : 'linear-gradient(90deg, rgba(16,185,129,0.10) 0%, rgba(248,250,252,0.8) 100%)'}; border-left:3px solid #34D399; border-radius:0 10px 10px 0; padding:11px 16px; display:flex; align-items:center; justify-content:space-between; gap:14px; }
      .tb-bridge-left { display:flex; flex-direction:column; gap:3px; align-items:flex-start; }
      .tb-bridge-badge { font-size:10px; font-weight:800; letter-spacing:0.08em; text-transform:uppercase; color:${isDark ? '#34D399' : '#059669'}; }
      .tb-bridge-title { font-size:15px; font-weight:900; color:${isDark ? '#F8FAFC' : '#0F172A'}; }
      .tb-bridge-sub { font-size:12px; color:${isDark ? '#CBD5E1' : '#475569'}; line-height:1.35; }
      .tb-bridge-arrow { width:34px; height:34px; border-radius:999px; background:rgba(52,211,153,0.18); color:${isDark ? '#34D399' : '#059669'}; font-size:18px; font-weight:900; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
      @media (max-aspect-ratio: 1/1) { .tb-pillars { grid-template-columns:1fr; gap:10px; } }`;

    const bodyHtml = `<div class="tb-wrap">
      <div class="tb-rule anim-card">
        ${spec.coreRule.badge ? `<div class="tb-rule-badge">${esc(spec.coreRule.badge)}</div>` : ''}
        <div class="tb-rule-head">${esc(spec.coreRule.headline)}</div>
        <div class="tb-rule-detail">${escMd(spec.coreRule.detail)}</div>
      </div>
      ${pillarsHtml}
      ${bridgeHtml}
    </div>`;

    return buildBaseShell({
      title: spec.title,
      kicker: spec.kicker,
      skin,
      layoutVariant,
      bodyHtml,
      extraCss,
      scriptJs: standardSeekScript('', ''),
    });
  }

  // Default: 'steps-checklist' (sleek open connected step rail — zero boxed card clutter!)
  const cappedSteps = spec.steps.slice(0, 8);
  const useTwoColSteps = !spec.formula && (layoutVariant === 'grid-2x2' || cappedSteps.length >= 5);
  const stepsHtml = cappedSteps
    .map((s, i) => {
      const col = accentColor(s.accent ?? (['blue', 'green', 'amber', 'purple', 'cyan', 'red'] as AccentTone[])[i % 6], isDark);
      return `<div class="dsl-step-card anim-card" style="--step-col:${col};">
        <div class="dsl-step-num">${esc(s.num || String(i + 1).padStart(2, '0'))}</div>
        <div class="dsl-step-body">
          <div class="dsl-step-top">
            <span class="dsl-step-title">${esc(s.title)}</span>
            ${s.badge ? `<span class="dsl-step-tag">${esc(s.badge)}</span>` : ''}
          </div>
          <div class="dsl-step-desc">${escMd(s.desc)}</div>
        </div>
      </div>`;
    })
    .join('\n');

  const formulaHtml = spec.formula
    ? `<div class="h5-panel anim-card" style="justify-content:center;align-items:center;text-align:center;gap:10px;overflow:hidden;">
        <div class="h5-panel-title">Công thức cốt lõi</div>
        <div id="dsl-tex" class="dsl-tex-box"></div>
        ${spec.formula.caption ? `<div class="h5-card-body">${esc(spec.formula.caption)}</div>` : ''}
      </div>`
    : '';

  // Clean borderless bottom takeaway typography (NO heavy card box!)
  const takeawayHtml = spec.takeaway
    ? `<div class="dsl-takeaway-line anim-card">
        <span class="dsl-tk-lbl">${esc(spec.takeaway.label)}</span>
        <span class="dsl-tk-txt">${esc(spec.takeaway.text)}</span>
      </div>`
    : '';

  const stepsExtraCss = `
    .dsl-steps-rail { flex:1; display:flex; flex-direction:column; justify-content:center; gap:0; max-width:860px; width:100%; margin:0 auto; }
    .dsl-steps-cols { flex:1; display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:8px 26px; align-content:center; }
    .dsl-step-card { display:flex; flex-direction:row; align-items:flex-start; gap:13px; padding:10px 4px; border-bottom:1px solid ${isDark ? 'rgba(148,163,184,0.14)' : 'rgba(15,23,42,0.10)'}; background:transparent; }
    .dsl-steps-rail .dsl-step-card:last-child { border-bottom:none; }
    .dsl-step-num { width:28px; height:28px; border-radius:999px; background:color-mix(in srgb, var(--step-col) 18%, transparent); border:1.5px solid var(--step-col); color:var(--step-col); font-weight:900; font-size:12px; display:flex; align-items:center; justify-content:center; flex-shrink:0; margin-top:1px; }
    .dsl-step-body { flex:1; min-width:0; display:flex; flex-direction:column; gap:2px; }
    .dsl-step-top { display:flex; align-items:baseline; justify-content:space-between; gap:10px; }
    .dsl-step-title { font-size:14px; font-weight:800; color:${isDark ? '#F8FAFC' : '#0F172A'}; line-height:1.25; }
    .dsl-step-tag { font-size:10px; font-weight:800; text-transform:uppercase; letter-spacing:0.06em; color:var(--step-col); flex-shrink:0; }
    .dsl-step-desc { font-size:12px; color:${isDark ? '#CBD5E1' : '#475569'}; line-height:1.4; }
    .dsl-tex-box { font-size:17px; padding:10px 12px; max-width:100%; overflow:hidden; text-align:center; }
    .dsl-tex-box .katex { font-size:0.95em; white-space:normal; }
    .dsl-takeaway-line { display:flex; align-items:baseline; justify-content:center; gap:10px; padding:9px 8px 0; border-top:1px solid ${isDark ? 'rgba(148,163,184,0.18)' : 'rgba(15,23,42,0.12)'}; flex-shrink:0; }
    .dsl-tk-lbl { font-size:10.5px; font-weight:800; text-transform:uppercase; letter-spacing:0.08em; color:${accentColor('cyan', isDark)}; flex-shrink:0; }
    .dsl-tk-txt { font-size:12.5px; font-weight:600; color:${isDark ? '#CBD5E1' : '#334155'}; line-height:1.35; }
    @media (max-aspect-ratio: 1/1) {
      .dsl-steps-cols { grid-template-columns:1fr; gap:0; }
      .dsl-tex-box { font-size:17px; padding:10px 8px; }
      .dsl-tex-box .katex { font-size:0.95em; }
    }`;

  const bodyHtml = spec.formula
    ? `<div class="${splitCls}">
        <div class="dsl-visual-pane" style="display:flex;flex-direction:column;min-height:0;">${formulaHtml}</div>
        <div class="dsl-steps-rail dsl-side-pane">${stepsHtml}</div>
      </div>${takeawayHtml}`
    : useTwoColSteps
      ? `<div class="dsl-steps-cols">${stepsHtml}</div>${takeawayHtml}`
      : `<div class="dsl-steps-rail">${stepsHtml}</div>${takeawayHtml}`;

  const texSetup = spec.formula
    ? `if (window.MathViz && typeof window.MathViz.renderTex === 'function') {
        window.MathViz.renderTex('#dsl-tex', ${safeJson(spec.formula.latex)}, { displayMode: true });
      } else {
        var el = document.getElementById('dsl-tex');
        if (el) el.textContent = ${safeJson(spec.formula.latex)};
      }`
    : '';

  return buildBaseShell({
    title: spec.title,
    kicker: spec.kicker,
    skin,
    layoutVariant,
    bodyHtml,
    extraCss: stepsExtraCss,
    scriptJs: standardSeekScript(texSetup, ''),
  });
}

/**
 * Compact prompt instructing the LLM to return ONLY a tiny ~20-line Scene DSL JSON
 * (saves ~65-80% output tokens vs writing raw HTML/CSS/SVG/GSAP!).
 */
export function buildSceneDslSystemPrompt(groundingMode?: SourceGroundingMode): string {
  const groundingBlock =
    groundingMode === 'strict-source'
      ? [
          '',
          'CHẾ ĐỘ KHÓA 100% NGUYÊN BẢN TÀI LIỆU (strict-source — CHỐNG ẢO GIÁC TUYỆT ĐỐI):',
          '- CHỈ hiển thị con số, phần trăm (%), công thức toán học, tên bảng, tên bước, tên công cụ và ví dụ CÓ THẬT trong trích đoạn tài liệu gốc bên dưới.',
          '- CẤM TỰ QUY ĐỔI MỐC ĐIỂM GIẢ (VD: tài liệu chỉ ghi "giảm 19 điểm phần trăm" thì vẽ đúng con số chênh `-19` với `unit: "điểm %"` hoặc so sánh các con số CÓ THẬT — TUYỆT ĐỐI CẤM tự bịa mốc `100 điểm` vs `81 điểm`!). Với `chart-bar`, dùng màu khác nhau cho các nhóm đối lập (VD: xanh dương cho nhóm chuẩn, đỏ/cam cho nhóm suy giảm).',
          '- Nếu trích đoạn tài liệu gốc KHÔNG có công thức toán học: TUYỆT ĐỐI CẤM điền trường "formula" trong "steps-checklist" (mọi công thức bịa như `Hiệu suất = f(...)` sẽ bị bộ kiểm định tự động loại bỏ ngay!).',
          '- Nếu trích đoạn tài liệu gốc KHÔNG có số liệu phần trăm (%) hay bảng số: TUYỆT ĐỐI CẤM tự bịa số % hoặc vẽ biểu đồ số liệu ảo — hãy chọn "steps-checklist", "architecture-flow", "comparison-vs" hoặc "matrix-2x2" bám đúng 100% nội dung chữ của tài liệu gốc!',
        ]
      : groundingMode === 'guided-expand'
        ? [
            '',
            'CHẾ ĐỘ BÁM SÁT TÀI LIỆU (guided-expand): Giữ nguyên 100% định nghĩa, tên bước và số liệu trong trích đoạn tài liệu gốc; không tự bịa công thức toán hay số liệu % trái với tài liệu.',
          ]
        : [];

  return [
    'Bạn là Kiến trúc sư Nội dung Bài giảng (Structured Scene DSL Compiler — kiểu OpenMAIC).',
    'Nhiệm vụ: Thay vì viết hàng trăm dòng HTML/CSS/SVG dễ lỗi tọa độ, bạn CHỈ xuất DUY NHẤT 1 đối tượng JSON chuẩn chọn 1 trong 16 template tối ưu nhất với nội dung cảnh giảng.',
    'Trình biên dịch TypeScript của hệ thống sẽ tự chuyển JSON này thành hoạt hình H5 60fps (ChartViz / GeoViz / TechIcons / FlowLayout / GSAP) cho khung 16:9 và 9:16.',
    ...groundingBlock,
    '',
    '16 TEMPLATE HỢP LỆ (chọn đúng 1 template khớp bản chất sư phạm nhất & XOAY VÒNG tránh lặp khuôn):',
    '1. "chart-waterfall": Thác dòng tiền/lợi nhuận/NPV/chi phí -> { template:"chart-waterfall", kicker, title, chartTitle, badge?, labels[], values[], isTotal?[], unit?, heroKpi?:{label,value,desc,delta?,tone?}, summaryRows?:[{label,value,tone?,bold?}], cards?:[{title,body,badge?,accent?}] }',
    'Ô thiếu trong chart-bar/chart-line/chart-waterfall dùng null; giữ đúng các ô có số 0. chart-donut chỉ dùng khi có đủ số liệu không âm cho các nhóm.',
    '2. "chart-line": Tăng trưởng/chuỗi thời gian/dao động -> { template:"chart-line", kicker, title, chartTitle, labels[], datasets:[{label,data[],color?,fill?}], unit?, heroKpi?, cards? }',
    '3. "chart-bar": So sánh cột giữa các nhóm -> { template:"chart-bar", kicker, title, chartTitle, labels[], datasets:[{label,data[],color?}], unit?, horizontal?, cards? }',
    '4. "chart-donut": Cơ cấu tỷ trọng/phân bổ (%) -> { template:"chart-donut", kicker, title, chartTitle, labels[], values[], centerText, centerSub?, banner?:{title,subtitle?}, cards? }',
    '5. "architecture-flow": Sơ đồ hệ thống CNTT / chuỗi cung ứng / luồng dữ liệu -> { template:"architecture-flow", kicker, title, diagramTitle?, iconPack:"tech"|"domain", nodes:[{id,label,sub?,icon?,accent?}] (3-5 node), edges:[{from,to,label?,accent?,dashed?,blocked?}], cards? }',
    '   • iconPack="tech": server, server-cluster, load-balancer, api-gateway, redis, cache, client, users, microservice, kubernetes, shield, circuit-breaker, queue, monitor, database, network, router, network-switch',
    '   • iconPack="domain": bank, coin, chart-up, ledger, briefcase, scales, compass, hotel, plane, map-pin, heart, dna, building, palette, contract, target',
    '6. "matrix-2x2": Ma trận 2×2 (Chi phí–Tốc độ, Rủi ro–Vốn, SWOT) -> { template:"matrix-2x2", kicker, title, xAxis:{label?,low,high}, yAxis:{low,high}, quadrants:[topLeft,topRight,bottomLeft,bottomRight] (mỗi ô {title,badge?,body,footer?,icon?,accent?,muted?}), footerKpi?:{label,value} }',
    '7. "t-account-ledger": Tài khoản chữ T kế toán (Nợ/Có) -> { template:"t-account-ledger", kicker, title, accounts:[{name,debitHeader?,creditHeader?,debits:[{label,amount}],credits:[{label,amount}],totalDebit?,totalCredit?}], equation?:{leftLabel,leftValue,rightLabel,rightValue,statusText?}, cards? }',
    '8. "geo-route": Bản đồ Địa lý Việt Nam (có QĐ. Hoàng Sa & QĐ. Trường Sa, Biển Đông — BẮT BUỘC dùng cho mọi bài bản đồ tuyến điểm / hành trình du lịch vùng miền Việt Nam!) hoặc Thế giới -> { template:"geo-route", kicker, title, region:"vietnam"|"world", stops:[{id,label,lat?,lon?,title?,desc?,icon?}]. Giữ đủ thứ tự và tọa độ trong học liệu }',
    '   • Hub VN: hagiang, caobang, sapa, dienbien, mocchau, hanoi, haiphong, halong, ninhbinh, thanhhoa, vinh, phongnha, donghoi, quangtri, hue, danang, hoian, pleiku, quynhon, buonmathuot, dalat, nhatrang, muine, phanthiet, hcmc, chaudoc, mytho, vungtau, cantho, phuquoc, camau, condao',
    '   • Hub Thế giới: vietnam, hanoi, danang, hcmc, tokyo, seoul, beijing, shanghai, hongkong, taipei, bangkok, singapore, kualalumpur, manila, dubai, frankfurt, paris, london, rome, newyork, sanfrancisco, losangeles, sydney, melbourne',
    '9. "comparison-vs": Đối chiếu 2 cột SIÊU GỌN (tối đa 3 gạch đầu dòng/cột, mỗi ý <= 9 từ, KHÔNG lặp lại ý đó vào tableRows!) -> { template:"comparison-vs", kicker, title, left:{title,badge?,subtitle?,accent?,points[]}, right:{title,badge?,subtitle?,accent?,points[]}, tableRows?:[{criteria,leftVal,rightVal}] }',
    '10. "steps-checklist": Quy trình/Chu trình/Checklist (đủ 2–8 bước — KHÔNG cắt bớt!) -> { template:"steps-checklist", kicker, title, formula?:{latex,caption?}, steps:[{num?,title,desc,badge?,accent?}], takeaway?:{label,text} }. CẤM điền `formula` nếu tài liệu không có công thức toán!',
    '11. "funnel-filter": Phễu sàng lọc nhiều tiêu chí dẫn tới kết luận/quyết định -> { template:"funnel-filter", kicker, title, stages:[{label,title,desc,accent?}] (2-5 tầng), output:{label?,title,accent?} }',
    '12. "swimlane-handoff": Sơ đồ làn phân công 2–5 vai trò/bộ phận (GIỮ ĐỦ SỐ LÀN TRONG TÀI LIỆU, KHÔNG GỘP BỚT LÀN!) -> { template:"swimlane-handoff", kicker, title, lanes:[{role,badge?,accent?,steps:[{num?,title,sub?}]}] (2-5 làn), handoffNote?, cards? }',
    '13. "pitfall-track": Phân tích các hình mẫu sai lầm / bước bị nhảy cóc trong quy trình -> { template:"pitfall-track", kicker, title, trackLabel?, arcLabel?, steps:[{num,label,skipped?}] (3-7 bước), pitfalls:[{badge?,title,behavior,consequence,accent?}] (1-3 sai lầm) }',
    '14. "code-diff-terminal": Hiển thị Code / SQL / Prompt Diff + Console kiểm chứng -> { template:"code-diff-terminal", kicker, title, fileName?, lines:[{kind:"ctx"|"del"|"add",text}], consoleTitle?, consoleLines?:[{text,tone:"ok"|"err"|"info"}], cards? }. LƯU Ý: CHỈ dùng `kind:"del"` (gạch đỏ) khi so sánh dòng code CŨ bị xóa bỏ; với ví dụ SQL/code chạy thật CHỈ dùng `ctx` hoặc `add` (tô nhấn dòng chính), CẤM gạch đỏ dòng lệnh đúng!',
    '15. "concept-spotlight": 1 Khái niệm/nguyên tắc cốt lõi (vòng tâm trực quan bên trái) + 2–6 ý phân tích mở bên phải (KHÔNG cắt bớt nếu bài có 5 ý!) -> { template:"concept-spotlight", kicker, title, center:{badge?,title,subtitle?,accent?}, satellites:[{label?,title,desc,accent?}] (2-6 nhánh), footerNote? }',
    '16. "takeaway-bridge": Cảnh tổng kết cốt lõi cuối bài (ƯU TIÊN DÙNG cho cảnh kết thúc!) -> { template:"takeaway-bridge", kicker, title, coreRule:{badge?,headline,detail,accent?}, keyPillars?:[{title,desc,accent?}] (2-3 ý đúc kết/ứng dụng ngắn), nextEpisode?:{badge?,title,preview} (CHỈ ĐƯỢC ĐIỀN `nextEpisode` khi đề bài cung cấp rõ mục "BÀI HỌC TIẾP THEO TRONG GIÁO TRÌNH"; nếu là bài giảng đơn lẻ KHÔNG theo chương mục thì TUYỆT ĐỐI BỎ TRỐNG `nextEpisode`!) }',
    '',
    'QUY TẮC SỐNG CÒN:',
    '- Chỉ trả về JSON hợp lệ (KHÔNG giải thích, KHÔNG markdown).',
    '- NGUYÊN TẮC ĐỌC NHANH VIDEO (3 GIÂY HIỂU NGAY — CẤM TƯỜNG CHỮ): Video chỉ chạy 10–15 giây và đã có giọng đọc + phụ đề; tổng chữ trên slide PHẢI thật gọn (<= 65 từ, trừ dòng code SQL), mỗi ý <= 9 từ, mỗi ô bảng <= 6 từ — tuyệt đối không viết đoạn văn dài dòng hay lặp ý!',
    '- ƯU TIÊN ĐÚNG ẨN DỤ TRỰC QUAN: Tiêu chí sàng lọc -> "funnel-filter"; Phân công vai trò -> "swimlane-handoff"; Sai lầm nhảy cóc -> "pitfall-track"; Prompt/Code diff -> "code-diff-terminal"; Khái niệm cốt lõi -> "concept-spotlight"; Cảnh tổng kết/cầu nối -> "takeaway-bridge"; Số liệu so sánh -> "chart-bar"/"chart-waterfall"/"chart-line"/"chart-donut"!',
    '- Với "architecture-flow": đặt nhãn node & nhãn edge thật ngắn gọn (<= 14 ký tự).',
    '- Tất cả nhãn, tiêu đề, số liệu tiếng Việt chuẩn học thuật, ngắn gọn súc tích.',
    '- SỐ LIỆU PHẢI KHỚP TOÁN HỌC 100% giữa biểu đồ (values) và bảng/thẻ KPI (summaryRows / heroKpi).',
    '- Màu accent chỉ dùng 1 trong: "blue", "green", "amber", "red", "purple", "cyan".',
  ].join('\n');
}
