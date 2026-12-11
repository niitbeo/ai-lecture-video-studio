import {
  PROVIDER_PRESETS,
  getBrandPalette,
  getVideoTheme,
  getVisualArtStyle,
  sanitizeH5Html,
  type AspectRatio,
  type BrandPaletteId,
  type TokenUsageRecord,
  type VideoBeat,
  type VideoThemeId,
  type VisualArtStyleId,
} from '@/core/video-dsl';
import { isMathOrGeometryTopic, isSketchOrDesignTopic, resolveDomainPack } from '@/core/domain-packs';
import {
  buildClosingOutroDirective,
  buildOpeningIntroDirective,
} from '@/core/h5-scene-blueprints';
import { resolveChannelDna, type ChannelDnaSpec } from '@/core/channel-dna';
import {
  VENDOR_GLOBAL_RE,
  VENDOR_MOCKUP_DECL_RE,
  VENDOR_MOCKUP_WINDOW_RE,
} from '@/core/vendor-registry';
import {
  buildSceneDslSystemPrompt,
  compileSceneDslToH5,
  parseAndValidateSceneDsl,
  shouldUseStructuredDsl,
  type H5RenderMode,
  type SceneDslSpec,
  type SceneDslTemplateId,
} from '@/core/scene-dsl-compiler';
import {
  buildElkDiagramSystemPrompt,
  compileElkDiagramToH5,
  parseAndValidateElkSpec,
} from '@/core/elk-scene-compiler';
import {
  buildLiveCodeSimSystemPrompt,
  compileLiveCodeSimToH5,
  parseAndValidateLiveCodeSimSpec,
} from '@/core/live-sim-compiler';
import {
  MECHANICAL_OR_3D_ENGINES,
  auditH5VarietyCompliance,
  detectBeatDomainSimCandidates,
  enforceStageShellInHtml,
  extractUsedSimEngines,
  isPhysical3dOrMechanicalBeat,
  type BeatVarietyPlan,
} from '@/core/episode-visual-variety';
import type { StudioProviderSettings } from '@/server/studio-settings';
import { buildTokenUsageRecord, callGeminiOptimized } from '@/server/gemini-optimizer';
import { callAgyCli, resolveFastAgyModel } from '@/server/agy-cli-bridge';
import {
  auditH5Grounding,
  buildH5GroundingDirective,
  type H5GroundingAuditResult,
  type SourceGroundingMode,
} from '@/core/source-grounding';
import {
  verifyH5InBrowser,
  type BrowserH5VerifyResult,
} from '@/server/browser-h5-verifier';
import {
  auditH5ScreenshotWithVlm,
  type VlmH5AuditResult,
} from '@/server/vlm-h5-auditor';

export interface GenerateH5Input {
  domain: string;
  projectTitle: string;
  aspectRatio: AspectRatio;
  themeId?: VideoThemeId;
  artStyleId?: VisualArtStyleId;
  brandPaletteId?: BrandPaletteId;
  beat: VideoBeat;
  customInstruction?: string;
  /** Optional uploaded image (base64 data URL) so AI Vision inspects it and builds a 3D simulation or concrete example */
  referenceImageDataUrl?: string;
  referenceImageName?: string;
  /** True when user uploaded real images so AI crafts vivid concrete examples & 3D cutaways grounded in the image */
  hasUploadedImages?: boolean;
  /** Source faithfulness mode propagated from project so H5 diagrams NEVER invent tables/numbers contradicting the textbook */
  groundingMode?: SourceGroundingMode;
  /** Generous verbatim excerpt from uploaded textbook for this beat (up to 2,400 chars) */
  sourceExcerpt?: string;
  /** Optional full episode/document source text used by 0-token post-H5 grounding auditor */
  fullSourceText?: string;
  /** Optional beat position for Offline Slide Blueprint layout diversity */
  beatIndex?: number;
  totalBeats?: number;
  /** 'opening-intro' generates a bespoke animated Hero Opening Title Poster for Scene #1 */
  h5Mode?: 'standard' | 'opening-intro';
  /** 'auto' (default Hybrid: OpenMAIC Scene DSL for charts/flows/matrices, Raw H5 for bespoke 3D/circuits), 'structured', or 'creative' */
  renderMode?: H5RenderMode;
  /** Episode-wide anti-repetition choreography plan computed from all beats in the lecture */
  varietyPlan?: BeatVarietyPlan;
  /** 0-based ordinal across projects/episodes so standalone closing slides rotate visual layouts instead of repeating takeaway-bridge 100% of the time */
  episodeOrdinal?: number;
  /**
   * Real next chapter/section from an active TextbookSeries (ONLY provided when teaching by syllabus chapters
   * AND a next section actually exists). When null/undefined (standalone single lecture or final chapter),
   * closing slides MUST NOT show any "BÀI HỌC TIẾP THEO / TẬP TIẾP THEO" card!
   */
  nextSeriesEpisode?: {
    episodeCode: string;
    title: string;
    keyEntities?: string[];
  } | null;
}

/**
 * Deterministic closing-slide `takeaway-bridge` sanitizer:
 * - For standalone single lectures (or final chapter of a textbook) where `nextSeriesEpisode` is null/empty:
 *   HARD-STRIPS `nextEpisode` so NO hallucinated "BÀI HỌC TIẾP THEO" card can ever render!
 * - For chapter-series episodes with a real `nextSeriesEpisode`:
 *   Locks `nextEpisode.badge` & `nextEpisode.title` to the exact real next section in the textbook!
 */
export function normalizeClosingTakeawaySpec(
  spec: SceneDslSpec,
  nextSeriesEpisode?: GenerateH5Input['nextSeriesEpisode'],
): SceneDslSpec {
  if (spec.template !== 'takeaway-bridge') return spec;
  const hasRealNext = Boolean(nextSeriesEpisode && nextSeriesEpisode.title?.trim());
  if (!hasRealNext) {
    const cleaned = { ...spec };
    delete cleaned.nextEpisode;
    return cleaned;
  }
  const nxt = nextSeriesEpisode!;
  const fallbackPreview =
    nxt.keyEntities && nxt.keyEntities.length > 0
      ? `Trọng tâm: ${nxt.keyEntities.slice(0, 3).join(', ')}`
      : 'Tiếp nối mạch kiến thức theo chương mục giáo trình.';
  return {
    ...spec,
    nextEpisode: {
      badge: `BÀI HỌC TIẾP THEO · ${nxt.episodeCode}`,
      title: nxt.title.trim(),
      preview: spec.nextEpisode?.preview?.trim() || fallbackPreview,
    },
  };
}

export interface GenerateH5Result {
  h5Html: string;
  usage: TokenUsageRecord;
  usedFallback: boolean;
  compiledFromDsl?: SceneDslTemplateId;
  groundingAudit?: H5GroundingAuditResult;
  browserAudit?: BrowserH5VerifyResult;
  warningVi?: string;
}

function parseDataUrl(dataUrl?: string): { mimeType: string; base64: string } | null {
  if (!dataUrl) return null;
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  return { mimeType: match[1], base64: match[2] };
}

function isSystemArchitectureTopic(text: string): boolean {
  return /kiến trúc hệ thống|kiến trúc phần mềm|microservices|monolith|load balancer|redis|cache|api gateway|circuit breaker|rate limit|auto-?scal|kubernetes|k8s|nginx|kafka|server|máy chủ|mạng máy tính|cloud|firewall|distributed|sql|database|csdl|cơ sở dữ liệu|docker|backend|vi điều khiển|stm32|esp32|mosfet|h-?bridge/i.test(
    text,
  );
}

function formatPromptDisciplineContext(domain: string | undefined, channelDna?: ChannelDnaSpec): string {
  const trimmed = (domain ?? '').trim();
  const lower = trimmed.toLowerCase();
  if (!trimmed || lower === 'auto' || lower.includes('tự động') || lower === 'giáo dục & khoa học') {
    return 'Lĩnh vực: Tự nhận diện linh hoạt 100% theo đúng chủ đề bài giảng (TUYỆT ĐỐI KHÔNG gán nhãn chuyên ngành lạ lên tiêu đề phụ/kicker!)';
  }
  return channelDna ? `Chuyên ngành: ${trimmed} (${channelDna.shortLabelVi})` : `Chuyên ngành: ${trimmed}`;
}

function buildDisciplineCreativeGuidance(channelDna?: ChannelDnaSpec): {
  roleLine: string;
  creativeStoryLine: string;
  motionKitLines: string[];
  extraLibrariesLine: string;
} {
  const dnaId = channelDna?.id ?? 'universal-academic';
  if (dnaId === 'accounting-finance') {
    return {
      roleLine:
        'Bạn là Đạo diễn Đồ họa Chuyển động Kinh tế – Quản trị – Marketing – Tài chính H5 (phong cách The Economist / Harvard Business Review / Vox / Kurzgesagt).',
      creativeStoryLine:
        '- **PHONG CÁCH KINH TẾ – QUẢN TRỊ – MARKETING – TÀI CHÍNH ĐẶC SẮC (CẤM TUYỆT ĐỐI GIAO DIỆN IT):** KHÔNG vẽ 3–4 ô chữ nhật tối đơn điệu, KHÔNG lặp vòng tròn nối nhánh! Hãy biến mỗi cảnh thành một **bức tranh minh họa sống động bám sát ĐÚNG chủ đề bài giảng** (VD: tháp nhu cầu / phễu chuyển đổi `EChartsViz.funnel` / biểu đồ đa trục `EChartsViz.radar` cho Marketing & Hành vi; ma trận chiến lược / cán cân đánh đổi `MetaphorViz.balanceScale` cho Quản trị; hoặc đồng xu / NHTW / khối tiền `M0 ⊂ M1 ⊂ M2` / Sổ cái Chữ T Nợ-Có khi bài thực sự giảng Tiền tệ – Kế toán – Tài chính — TUYỆT ĐỐI KHÔNG chèn nhãn "Kế toán" hay "Ngân hàng" vào bài Marketing/Tâm lý/Quản trị!). **CẤM TUYỆT ĐỐI** khung cửa sổ code/terminal, viết giả lập code Python/SQL, hộp tối viền neon xanh dương kiểu sơ đồ server IT, hay icon máy chủ `TechIcons`! Hãy ưu tiên nền sáng/giấy biên tập sạch, tiêu đề đậm sang trọng, icon `DomainIcons` và nét vẽ vector minh họa cuốn hút.',
      motionKitLines: [
        '- `gsap` + **`MotionKit`** (chuyển động biên tập tinh tế chuẩn Vox / Kurzgesagt / HyperFrames):',
        '  • `MotionKit.kineticHeadline(tl, "#title", { mode: "word-blur"|"clip-rise"|"ink-sweep" })` — tiêu đề hiện NHANH GỌN ngay đầu cảnh (~0.15s đầu, PHẢI hiện xong TRƯỚC khi hình minh họa/nội dung bên dưới xuất hiện!).',
        '  • `MotionKit.packetFlow("#svg", ".flow-path", { tone: "emerald"|"amber"|"cyan" })` (gọi `MotionKit.sync(p)` trong `__seek(p)`) — đồng xu/dòng tiền chạy mượt dọc tuyến lưu thông!',
        '  • `MotionKit.clipReveal(tl, sel, { direction: "left"|"up"|"circle" })` + `MotionKit.eases` (`arrive`, `snap`, `sweep`).',
        '  • **CẤM LẠM DỤNG ZOOM SLIDE:** KHÔNG phóng to/thu nhỏ (`MotionKit.cameraFocus`, `scale > 1.04`) cả khung sơ đồ/thẻ — giữ khung hình VỮNG 100% và tạo điểm nhấn bằng hoạt cảnh minh họa động (mũi tên vẽ mượt, dòng tiền chảy, cán cân nghiêng-cân bằng, biểu đồ mọc từng bậc).',
      ],
      extraLibrariesLine:
        '- Chuyên ngành & Đồ họa ĐÃ NHÚNG SẴN TRONG `<head>` (gọi thẳng `ThreeViz.*`, `SimViz.*`, `WhiteboardViz.*`, `MetaphorViz.*`..., TUYỆT ĐỐI CẤM viết `window.X = window.X || {...}` hay `const ThreeViz = ...`): `ThreeViz`, `SimViz`, `WhiteboardViz`, `MetaphorViz`, `FinanceViz`, `ProjectViz`, `EChartsViz`, `ChartViz`, `EditorialViz`, `DomainIcons` (`bank`, `coin`, `wallet`, `ledger`, `briefcase`, `chart-up`, `chart-down`, `target`, `shield`, `scale`, `globe`), `CivilViz`, `PhysicsViz`, `WaveViz`, `BioMedViz`, `ChemViz`, `GeoViz`, `HospitalityViz`, `DesignViz`, `InteriorViz`, `HanziViz`, `DiagramKit`, `FlowLayout`, `MathViz`, `SketchViz`.',
    };
  }
  if (channelDna?.forbidTechBoxes) {
    return {
      roleLine: `Bạn là Đạo diễn Đồ họa Chuyển động Học thuật H5 chuyên ngành ${channelDna.shortLabelVi} (phong cách ${channelDna.inspiredBy} · Kurzgesagt · Vox).`,
      creativeStoryLine: `- **PHONG CÁCH ĐẶC THÙ ${channelDna.shortLabelVi.toUpperCase()} (CẤM GIAO DIỆN CODE/IT KHI KHÔNG GIẢNG LẬP TRÌNH):** ${channelDna.shellAestheticVi} Biến mỗi cảnh thành một **hình minh họa trực quan giàu câu chuyện bản địa của chuyên ngành** (mô phỏng cơ chế, mặt cắt 3D, đối chiếu trực quan, trục thời gian, bản đồ/vật thể minh họa vector sống động — CẤM 3–4 hộp chữ nhật phẳng đơn điệu, CẤM cửa sổ terminal/code khi cảnh không dạy mã lệnh, CẤM lặp vòng tròn nối nhánh hay phễu tháp khiên cưỡng!).`,
      motionKitLines: [
        '- `gsap` + **`MotionKit`** (chuyển động biên tập mượt chuẩn Kurzgesagt / Vox / HyperFrames):',
        '  • `MotionKit.kineticHeadline(tl, "#title", { mode: "word-blur"|"clip-rise"|"ink-sweep" })` — tiêu đề hiện NHANH GỌN ngay đầu cảnh (~0.15s đầu, PHẢI hiện xong TRƯỚC khi hình minh họa bên dưới xuất hiện!).',
        '  • `MotionKit.packetFlow("#svg", ".flow-path", { tone: "emerald"|"amber"|"cyan" })` (gọi `MotionKit.sync(p)` trong `__seek(p)`) — tín hiệu/dòng chảy di chuyển sống động dọc đường dẫn!',
        '  • `MotionKit.clipReveal(tl, sel, { direction: "left"|"up"|"circle" })` + `MotionKit.eases` (`arrive`, `snap`, `sweep`).',
        '  • **CẤM LẠM DỤNG ZOOM SLIDE:** KHÔNG phóng to/thu nhỏ (`MotionKit.cameraFocus`, `scale > 1.04`) cả khung sơ đồ/thẻ — giữ khung hình VỮNG 100% và tập trung vào hoạt cảnh minh họa bản địa của bài giảng!',
      ],
      extraLibrariesLine:
        '- Chuyên ngành & Đồ họa ĐÃ NHÚNG SẴN TRONG `<head>` (gọi thẳng `ThreeViz.*`, `SimViz.*`, `WhiteboardViz.*`, `MetaphorViz.*`..., TUYỆT ĐỐI CẤM viết `window.X = window.X || {...}` hay `const ThreeViz = ...`): `ThreeViz`, `SimViz`, `WhiteboardViz`, `MetaphorViz`, `DomainIcons`, `EditorialViz`, `EChartsViz`, `ChartViz`, `FinanceViz`, `CivilViz`, `ProjectViz`, `PhysicsViz`, `WaveViz`, `BioMedViz`, `ChemViz`, `GeoViz`, `HospitalityViz`, `DesignViz`, `InteriorViz`, `HanziViz`, `DiagramKit`, `FlowLayout`, `MathViz`, `SketchViz`.',
    };
  }
  return {
    roleLine:
      'Bạn là Đạo diễn Đồ họa Chuyển động Học thuật Đa ngành H5 (phong cách Kurzgesagt / 3Blue1Brown / Vox / Apple Keynote).',
    creativeStoryLine:
      '- KHÔNG bị gò vào khuôn mẫu nghèo nàn (CẤM lặp vòng tròn nối nhánh, phễu hình tháp khiên cưỡng, hay 3–4 ô chữ nhật phẳng đơn điệu; CHỈ mở cửa sổ code/terminal khi chính cảnh đó thực sự giảng mã lệnh)! Hãy biến mỗi cảnh thành một **mô phỏng trực quan có câu chuyện riêng gắn chặt nội dung bài giảng** (VD: đồng hồ đo tải/hiệu năng chạy kim, luồng tín hiệu/thực thể phân nhánh, mô phỏng cơ chế từng bước, mặt cắt 3D phân tầng, đồ thị/véc-tơ/mạch/phân tử/bản đồ động — đúng 100% nội dung gốc; khi tài liệu không nêu số cụ thể thì dùng thang định tính trực quan thay vì bịa số)!',
    motionKitLines: [
      '- `gsap` + **`MotionKit`** (chuyển động sơ đồ mượt chuẩn ByteByteGo / HyperFrames):',
      '  • `MotionKit.kineticHeadline(tl, "#title", { mode: "word-blur"|"clip-rise"|"ink-sweep" })` — tiêu đề hiện NHANH GỌN ngay đầu cảnh (~0.15s đầu, PHẢI hiện xong hoàn toàn TRƯỚC khi sơ đồ/nội dung bên dưới xuất hiện!).',
      '  • `MotionKit.packetFlow("#svg", ".flow-path", { tone: "cyan" })` (gọi `MotionKit.sync(p)` trong `__seek(p)`) — hạt sáng chạy sống động dọc mũi tên sơ đồ!',
      '  • `MotionKit.codeWalkthrough(tl, "#code-host", { filename, lang, lines, steps: [{ lines: [4,5], label, tone, vars: {"@x":"15"}, at }] })` — trình diễn SQL/Code tô màu cú pháp + thanh spotlight trượt từng dòng + biến chạy sống (CHỈ dùng khi cảnh thực sự giảng code/lệnh)!',
      '  • `MotionKit.tableSim(tl, "#tbl-host", { title, columns, rows, ops: [{ type: "insert"|"commit"|"rollback", values, badge, message, at }] })` — mô phỏng dòng dữ liệu bảng CSDL sống (CHỈ dùng khi cảnh thực sự giảng bảng dữ liệu/giao dịch)!',
      '  • `MotionKit.clipReveal(tl, sel, { direction: "left"|"up"|"circle" })` + `MotionKit.eases` (`arrive`, `snap`, `sweep`).',
      '  • **CẤM LẠM DỤNG ZOOM SLIDE:** KHÔNG phóng to/thu nhỏ (`MotionKit.cameraFocus`, `scale > 1.04`) cả khung sơ đồ/thẻ/code — giữ khung hình VỮNG 100% và tập trung làm đẹp **hoạt cảnh vẽ sơ đồ**.',
    ],
    extraLibrariesLine:
      '- Chuyên ngành & Đồ họa ĐÃ NHÚNG SẴN TRONG `<head>` (gọi thẳng `ThreeViz.*`, `SimViz.*`, `WhiteboardViz.*`, `MetaphorViz.*`..., TUYỆT ĐỐI CẤM viết `window.X = window.X || {...}` hay `const ThreeViz = ...`): `ThreeViz`, `SimViz`, `WhiteboardViz`, `MetaphorViz`, `EditorialViz`, `EChartsViz`, `ChartViz`, `MathViz`, `PhysicsViz`, `WaveViz`, `ChemViz`, `BioMedViz`, `FinanceViz`, `CivilViz`, `ProjectViz`, `GeoViz`, `HospitalityViz`, `DesignViz`, `InteriorViz`, `HanziViz`, `AlgoViz`, `SketchViz`, `DiagramKit`, `FlowLayout`, `TechIcons`, `DomainIcons`.',
  };
}

export function buildH5SystemPrompt(
  aspectRatio: AspectRatio,
  hasReferenceImage: boolean,
  domainVisualGrammar: string,
  themeId?: VideoThemeId,
  groundingMode?: SourceGroundingMode,
  channelDna?: ChannelDnaSpec,
): string {
  const isVertical = aspectRatio === '9:16';
  const theme = getVideoTheme(themeId);
  const disciplineGuide = buildDisciplineCreativeGuidance(channelDna);

  const colorRule = theme.isDark
    ? `MÀU SẮC WCAG (NỀN TỐI "${theme.nameVi}"): Nền ${theme.bgTop} -> ${theme.bgBottom}. Thẻ tối (#111827/#1E293B, viền #334155), chữ sáng (#F8FAFC/#E2E8F0), màu nhấn ${theme.accent}/#34D399/#FBBF24/#F87171. Tương phản >= 4.5:1; cấm nền trắng #FFFFFF chói lóa hoặc chữ tối trên nền tối.`
    : `MÀU SẮC WCAG (NỀN SÁNG "${theme.nameVi}"): Nền ${theme.bgTop} -> ${theme.bgBottom}. Thẻ sáng sạch (#FFFFFF/#FFFDF9, viền #CBD5E1/#E2E8F0), chữ đậm (#0F172A/#1E293B), màu nhấn học thuật sang trọng (${theme.accent}/#059669/#D97706/#1D4ED8/#BE123C), chỉ dùng chữ trắng trên khối nhấn đậm. Tương phản >= 4.5:1; CẤM tạo thẻ nền đen đặc #0B1120 kiểu IT trên nền giấy sáng!`;

  const groundingRule =
    groundingMode === 'strict-source'
      ? hasReferenceImage
        ? 'KHÓA NGUYÊN BẢN + ẢNH GỐC (strict-source): Chỉ hiển thị đúng đối tượng, bước, công thức và số liệu CÓ THẬT trong ảnh & trích đoạn gốc. Cấm bịa công thức, số % hoặc mốc quy đổi ảo (như tự bịa "100 điểm / 81 điểm" khi nguồn chỉ ghi "-19 điểm %"). TUYỆT ĐỐI KHÔNG bỏ sót từ phủ định ("không", "chưa", "cấm", "nghiêm cấm", "tránh", "không được") làm đảo ngược nghĩa gốc!'
        : 'KHÓA NGUYÊN BẢN (strict-source): CHỈ hiển thị số liệu, %, công thức, tên bước và ví dụ CÓ THẬT trong trích đoạn gốc. Cấm bịa công thức toán, số % hay mốc điểm quy đổi giả (VD: nguồn ghi giảm 19 điểm % thì vẽ đúng -19%, CẤM tự bịa 100 điểm vs 81 điểm!). TUYỆT ĐỐI KHÔNG bỏ sót từ phủ định ("không", "chưa", "cấm", "nghiêm cấm", "tránh", "không được") khi rút gọn câu!'
      : hasReferenceImage
        ? 'CÓ ẢNH ĐÍNH KÈM: Quan sát ảnh để dựng minh họa trực quan giải thích cơ chế & ví dụ cụ thể; giữ nguyên đúng nghĩa phủ định.'
        : 'GIẢI THÍCH TRỰC QUAN: Ưu tiên ví dụ cụ thể có trạng thái/con số chuyển động sinh động; tuyệt đối không bỏ sót từ phủ định làm sai nghĩa.';

  // Discipline-Native Creative-Freedom System Prompt (100% static across all beats of an episode so Gemini implicit prefix caching hits 75% discount!)
  return [
    disciplineGuide.roleLine,
    'CHỈ trả về DUY NHẤT 1 tài liệu HTML5 hoàn chỉnh (`<!DOCTYPE html>...</html>`), KHÔNG giải thích ngoài HTML, KHÔNG CDN ngoài, KHÔNG Tailwind (viết CSS thuần gọn trong `<style>`).',
    '',
    'TỰ DO SÁNG TẠO MÔ PHỎNG ĐẶC SẮC & HIỆU ỨNG CHỮ SẮC NÉT THEO CHÍNH NỘI DUNG BÀI GIẢNG:',
    disciplineGuide.creativeStoryLine,
    '- **KIỂU CHỮ & HIỆU ỨNG ĐẶC SẮC (KINETIC TYPOGRAPHY):** Xoay vòng đa dạng hiệu ứng chữ `MotionKit.kineticHeadline` (`word-blur`, `clip-rise`, `ink-sweep`), làm nổi bật từ khóa trọng tâm bằng gạch chân màu nhấn / nhãn tương phản tinh tế, kết hợp chuyển động đường dẫn `strokeDashoffset`, dòng chảy `MotionKit.packetFlow` và biến đổi trạng thái hình minh họa sống động!',
    '',
    'HỘP CÔNG CỤ OFFLINE CHUẨN STUDIO (toàn bộ thư viện đã được nhúng sẵn tự động trong `<head>` — gọi thẳng tên hàm, KHÔNG CDN, KHÔNG tự định nghĩa lại tên thư viện, KHÔNG dùng `motionPath:` mà hãy dùng `MotionKit.packetFlow` để chạy hạt/đồng xu theo đường dẫn):',
    ...disciplineGuide.motionKitLines,
    '- `EChartsViz` (`gauge`, `radar`, `bar`, `line`, `pie`, `funnel`, `scatter`) & `ChartViz` (`bar`, `line`, `donut`, `waterfall`): cho mọi biểu đồ số liệu, thang đo, radar.',
    disciplineGuide.extraLibrariesLine,
    '',
    '7 KỶ LUẬT KỸ THUẬT & NGHỆ THUẬT MOTION (CHUẨN STAGEKIT 7 SÂN KHẤU ĐIỆN ẢNH — 0 CHIẾN TRANH CSS, 0 LẶP HỘP POWERPOINT):',
    '1. HỆ SÂN KHẤU `StageKit` 7 ARCHETYPE ĐÃ NẠP SẴN TRONG `@layer studio-stagekit` + BIẾN MÀU `:root` (`var(--st-ink)`, `var(--st-muted)`, `var(--st-accent)`, `var(--st-surface-soft)`, `var(--st-border)`) — ĐẠT CHUẨN KÉP `16:9` ↔ `9:16` TỰ ĐỘNG:',
    '   - Khung gốc bắt buộc: `<body data-stage-mode="fixed"><div class="h5-stage" data-archetype="..." data-shell="..."><div class="h5-hdr"><span class="h5-badge">...</span><h1 class="h5-title" id="title">...</h1></div><div class="h5-body">...</div></div></body>`.',
    '   - **CẤM TUYỆT ĐỐI HỘI CHỨNG POWERPOINT** (cấm đóng mọi cảnh vào cùng 1 khuôn "1 hộp trắng `.h5-sim-pane` + 3 gạch dọc `.h5-notes-pane`")! Hãy dựng ĐÚNG 1 trong **7 Archetype sân khấu điện ảnh** theo chỉ định Đạo diễn của cảnh này (hệ thống ĐÃ viết sẵn toàn bộ CSS chia lưới 16:9 & 9:16 cho các class `.st-*`, bạn KHÔNG cần tự gõ lại CSS chia cột phức tạp):',
    '     • `data-archetype="frameless-canvas"` (`data-shell="frameless-canvas"`, 30–35% cảnh): **KHÔNG hộp trắng `.h5-sim-pane`, KHÔNG cột `.h5-notes-pane`!** Trong `.h5-body` chỉ đặt `<div class="st-canvas" id="sim">...</div>` (mô phỏng/đồ thị nằm thẳng trên nền giấy/bảng rộng toàn màn hình) + `<div class="st-caption">1 câu đúc kết <= 14 từ</div>`.',
    '     • `data-archetype="hero-stat-spotlight"` (`data-shell="hero-stat-spotlight"`): `<div class="st-hero-grid"><div class="st-hero-focus"><div class="st-hero-num" id="hero-num">...</div><h2 class="st-hero-unit">...</h2><p class="st-hero-thesis">...</p></div><div class="st-hero-proof" id="sim">...</div></div>`.',
    '     • `data-archetype="triptych-story-strip"` (`data-shell="triptych-story-strip"`): `<div class="st-triptych">` chứa 3 khung `.st-panel` (`01 → 02 → 03`: `.st-panel-step` + `.st-panel-viz > svg` + `.st-panel-title` + `.st-panel-sub`) nối tiếp nhân–quả.',
    '     • `data-archetype="split-arena-contrast"` (`data-shell="split-contrast-arena"`): `<div class="st-arena" id="sim"></div>` (ưu tiên `MetaphorViz.splitArena` / `balanceScale` / `xrayDiff` / `EditorialViz.venn`) + `<div class="st-caption">...</div>`.',
    '     • `data-archetype="journey-timeline"` (`data-shell="journey-timeline"`): `<div class="st-timeline" id="sim"></div>` (`EditorialViz.timeline` hoặc trục chu kỳ SVG rộng toàn màn hình) + `<div class="st-caption">...</div>`.',
    '     • `data-archetype="teaching-workbench"` (`data-shell="sim-left-notes-right"` | `"sim-right-notes-left"`): Dành cho sơ đồ kỹ thuật/Toán/ERD nhiều chi tiết — 1 khung `.h5-sim-pane` (`id="sim"`) + `.h5-notes-pane` chứa ĐÚNG **2** ghi chú mở `.st-note` (`.st-note-title` + `.st-note-sub`, KHÔNG đóng hộp card).',
    '     • `data-archetype="editorial-takeaway"` (`data-shell="editorial-takeaway"`): `<div class="st-takeaway"><div class="st-maxim">...</div><div class="st-anchors">3 mục .st-anchor-item thoáng không hộp card</div></div>`.',
    '   - **Kỷ luật SVG & Chữ chuẩn kép `16:9` (`960×540`) ↔ `9:16` (`540×960`):** Mọi `<svg>` minh họa tự vẽ PHẢI có `viewBox` gọn (tỉ lệ rộng/cao `<= 1.9`, VD `640×340` trên `frameless-canvas` hoặc `540×340`, cỡ chữ SVG `<text>` `>= 13.5px`, `style="width:100%;height:auto;display:block"` — CẤM đặt `flex:1;min-height:0` lên `<svg>` và CẤM đặt `overflow:hidden` cắt cụt chữ/bảng!).',
    `2. KHÔNG ĐÈ CHỮ / KHÔNG VẼ HỘP CHE CHỮ / KHÔNG HẠT ĐÈ NHÃN / KHÔNG MŨI TÊN CHỈ HỤT: Không để chữ chồng lên chữ, không để chữ chạm/cắt viền 4 cạnh hộp \`<rect>\` (đệm >= 8px); **THỨ TỰ LỚP SVG BẮT BUỘC:** luôn vẽ mọi khối \`<rect>\`/\`<path>\` nền và mọi hạt chuyển động \`<circle>\` TRƯỚC rồi mới vẽ nhãn chữ \`<text>\` / nhãn pill mũi tên ở lớp trên cùng (CẤM để hạt chuyển động \`<circle>\` chạy đè ngang qua chữ nhãn mũi tên, và trên nền sáng CẤM dùng nét mũi tên màu quá nhạt như \`#CBD5E1\` khó nhìn — hãy dùng \`#475569\`, \`#059669\`, \`#0284C7\`!); CẤM số mờ nền (\`01\`, \`02\`...) hay hộp phủ \`position: absolute\` đè lên chữ; **MỌI MŨI TÊN SVG PHẢI CHỈ THẲNG VÀO BIÊN HỘP ĐÍCH**. CẤM vẽ mũi tên bằng CSS \`::after\`/\`::before\` \`position: absolute\`. Khi cần icon chuẩn HÃY gọi ${channelDna?.forbidTechBoxes ? '`DomainIcons.mount(...)` / `DomainIcons.mountSvg(...)` (CẤM dùng `TechIcons` máy chủ IT!)' : '`TechIcons.mount(...)` hoặc `DomainIcons`'}.`,
    '3. KỶ LUẬT ĐỒ HỌA & BIỂU ĐỒ CHUẨN XÁC: Mỗi `.h5-sim-pane` CHỈ gắn **1 mô phỏng chủ đạo duy nhất** chiếm trọn khung rõ nét (CẤM nhồi đồng thời 1 đồng hồ `MetaphorViz` + 1 `<svg>` tự vẽ thêm vào chung `.h5-sim-pane` làm đồng hồ và chữ teo nhỏ!). CẤM gán `height` pixel cố định ép nhỏ thẻ chứa biểu đồ bên trong `.h5-sim-pane` / `.st-hero-proof` (để khung `StageKit` tự co giãn 16:9 & 9:16). Khi cảnh cần biểu đồ số liệu thì ưu tiên `EChartsViz` hoặc `ChartViz` — CẤM tự chế biểu đồ cột bằng `div` rồi gắn nhãn `position: absolute` đè lên cột! CẤM phủ `<svg>` mũi tên KHÔNG có `viewBox` lên hộp HTML! Nếu tự vẽ SVG: **CẤM đặt `<text>` nằm rời bên ngoài nhóm `<g>` có animation dịch chuyển** (nhãn của khối/tầng nào PHẢI bọc kèm nền pill `<rect>` ngay BÊN TRONG `<g>` của khối/tầng đó), ưu tiên `DiagramKit.connectBoxes("#svg", [{ from: "#n1", to: "#n2", label }])` thay vì tự nhẩm tọa độ mũi tên, quay quanh tâm `(cx, cy)` dùng `svgOrigin: "cx cy"`, dùng `<feDropShadow>` (cấm `<drop-shadow>`), cấm SMIL `<animate>`/`<animateMotion>`.',
    `4. ĐỒNG BỘ 60FPS \`window.__seek(p)\` & LUẬT ACTIVE MOTION (CHUYỂN ĐỘNG GIẢNG DẠY THẬT — KHÔNG ZOOM CẢ SLIDE): Tạo \`const tl = gsap.timeline({ paused: true });\` và trong \`window.__seek = function(p) { const t = Math.max(0, Math.min(1, Number(p)||0)); tl.progress(Math.min(1, t / 0.78)); if (viz && viz.setProgress) viz.setProgress(t); if (window.MotionKit) MotionKit.sync(t); };\`. **CẤM hoạt hình nghèo nàn chỉ fade-in mọi thứ tĩnh lặng** và **CẤM zoom phồng cả khung sơ đồ** — MỌI cảnh PHẢI có ít nhất 1 **biến đổi cơ chế sống động** (kim đồng hồ \`MetaphorViz.gaugeMeter\` quay từ Xanh sang Đỏ, cán cân \`MetaphorViz.balanceScale\` nghiêng về thăng bằng 1:1, các tầng \`MetaphorViz.nestedLayers\` nở rộng từ lõi, hạt/đồng xu chạy dọc tuyến trong \`MetaphorViz.entityFlow\` hoặc \`MotionKit.packetFlow\`, thanh quét X-Ray \`MetaphorViz.xrayDiff\`, đối chiếu \`MetaphorViz.splitArena\`, trục mốc \`EditorialViz.timeline\`, biểu đồ \`EChartsViz\`/\`ChartViz\` mọc mượt${channelDna?.forbidTechBoxes ? '' : ', hoặc `MotionKit.codeWalkthrough` + `MotionKit.tableSim`'}). **TRÌNH TỰ NHÂN QUẢ:** Tiêu đề hiện xong trong \`0.15s\` đầu → Khối nguồn hiện xong TRƯỚC → Mũi tên vẽ mượt bằng \`strokeDashoffset\` → Hạt chạy sau khi vẽ xong. Mọi nội dung chính hiện rõ trước \`p = 0.42\` và hoàn tất 100% trước \`p = 0.78\`. CẤM \`tl.set("path", { opacity: 0 })\`, \`setInterval\`, \`requestAnimationFrame\`, \`repeat: -1\`, \`motionPath:\`. Cuối \`<script>\` gắn \`window.addEventListener("message", e => { if (e.data && e.data.type === "seek") window.__seek(e.data.progress); }); window.__seek(0.9);\`.`,
    `5. ĐỌC NHANH 3 GIÂY & NGUYÊN TẮC BỎ CARD THỪA (KEYNOTE / EDITORIAL): Video chỉ chạy 10–15 giây và đã có giọng đọc + phụ đề — TUYỆT ĐỐI CẤM nhồi tường chữ hay câu văn dài dòng! Tổng chữ mỗi slide giữ thật cô đọng (<= 65 từ${channelDna?.forbidTechBoxes ? '' : ', trừ dòng code'}), mỗi ý <= 8–10 từ, ưu tiên mô phỏng trực quan sống động kết hợp ghi chú mở gọn gàng. QUAN TRỌNG: Hễ một bên (mô phỏng, biểu đồ, sơ đồ) đã có khung rồi thì phần ghi chú giải thích bên cạnh (\`.h5-notes-pane\`) và dòng chốt phía dưới TUYỆT ĐỐI KHÔNG đóng khung card viền dày nữa — chỉ viết dạng chữ note mở (gạch nhấn màu mỏng bên trái / đường kẻ mảnh) cho thoáng và sang!`,
    `6. ${groundingRule} LƯU Ý SÁNG TẠO: Khóa nguyên bản CHỈ cấm bịa số liệu/công thức/khái niệm sai tài liệu — ĐƯỢC PHÉP và KHUYẾN KHÍCH sáng tạo ẩn dụ thị giác, đồng hồ thang đo định tính (\`MetaphorViz.gaugeMeter\`), cán cân, phân tầng lồng nhau, lưu thông biểu tượng thật và đối chiếu 2 vế!`,
    '7. VIẾT MÃ SẠCH TINH GỌN (<= 225 DÒNG, hoặc ~95–130 dòng khi gọi sẵn `MetaphorViz` / `EChartsViz` / `EditorialViz` / `FinanceViz`): Không viết comment thừa, viết CSS gọn (<= 55 dòng CSS), kết thúc đầy đủ bằng `</script></body></html>`.',
    '',
    `KHUNG MẶC ĐỊNH: ${isVertical ? '9:16 dọc (540×960)' : '16:9 ngang (960×540)'} (chạy chuẩn cả 16:9 & 9:16).`,
    `NGÔN NGỮ ĐỒ HỌA: ${domainVisualGrammar}`,
    colorRule,
  ].join('\n');
}

export function buildCompactLocalH5SystemPrompt(
  aspectRatio: AspectRatio,
  domainVisualGrammar: string,
  themeId?: VideoThemeId,
  groundingMode?: SourceGroundingMode,
): string {
  const isVertical = aspectRatio === '9:16';
  const theme = getVideoTheme(themeId);
  const palette = theme.isDark
    ? `Nền tối ${theme.bgTop}->${theme.bgBottom}, thẻ tối #111827/#1E293B viền #334155, chữ sáng #F8FAFC, nhấn ${theme.accent}/#34D399/#FBBF24/#FB7185.`
    : `Nền sáng ${theme.bgTop}->${theme.bgBottom}, thẻ #FFFFFF viền #CBD5E1, chữ đậm #0F172A, nhấn ${theme.accent}/#059669/#D97706.`;

  return [
    'Bạn là kỹ sư đồ họa chuyển động H5 (SVG Vector + GSAP). CHỈ trả về DUY NHẤT 1 file HTML5 hoàn chỉnh bắt đầu bằng <!DOCTYPE html> và kết thúc bằng </html> (KHÔNG giải thích, KHÔNG CDN ngoài, KHÔNG Tailwind — viết CSS thuần trong <style>; window.gsap đã nhúng sẵn cục bộ).',
    'BẮT BUỘC vẽ ĐỒ HỌA MINH HỌA SVG THẬT SINH ĐỘNG (sơ đồ mặt cắt, đối tượng hình học, mũi tên dòng chảy, hạt chuyển động, khối trực quan, biểu đồ động — TUYỆT ĐỐI KHÔNG chỉ viết mấy ô chữ text nhàm chán!).',
    'Khung responsive chuẩn kép 16:9 ↔ 9:16 (dùng sẵn .h5-stage > .h5-hdr + .h5-body, bên trong dùng .h5-split hoặc .h5-svg-box chứa <svg viewBox="0 0 540 340" style="width:100%;height:100%"> với cỡ chữ SVG >= 13px; các cột ghi chú/timeline dựng bằng HTML Grid/Flex để tự xếp dọc chữ to rõ trên 9:16, CẤM nhồi nhiều cột chữ vào 1 SVG siêu ngang 880×200):',
    `- Khung mặc định: ${isVertical ? '9:16 dọc' : '16:9 ngang'}. Màu sắc WCAG: ${palette}`,
    `- Ngôn ngữ đồ họa: ${domainVisualGrammar.slice(0, 260)}`,
    '- Dùng hình 2D phẳng hiện đại (bo góc rx, gradient, viền sáng, drop-shadow) — KHÔNG ghép polygon 3D thủ công vào hộp bo góc. Mọi SVG `<text>` trên nền tối BẮT BUỘC có `fill="#F8FAFC"` hoặc `#E2E8F0` / `#38BDF8` / `#FBBF24` (CẤM chữ đen trên nền tối!).',
    '- Không lặp lại nguyên văn lời đọc ở đáy màn hình (trình phát đã có phụ đề). Nhãn trên hình ngắn gọn <= 6 từ tiếng Việt có dấu chuẩn.',
    '- Chuyển động 60fps: dùng `const tl = gsap.timeline({ paused: true });` (reveal từng lớp, quay kim đồng hồ / chạy mũi tên / scale hạt sáng với `transformOrigin: "50% 50%"`, CẤM repeat:-1, CẤM setInterval, CẤM motionPath).',
    '- Bắt buộc cuối <script>: `window.__seek = function(p){ tl.progress(Math.max(0, Math.min(1, Number(p)||0))); }; window.addEventListener("message", e => { if(e.data && e.data.type==="seek") window.__seek(e.data.progress); }); window.__seek(0.8);`',
    ...(groundingMode === 'strict-source'
      ? [
          '- KHÓA 100% TÀI LIỆU GỐC (strict-source): CHỈ dùng đúng chữ, tên bước, công thức và số liệu có trong trích đoạn gốc — TUYỆT ĐỐI CẤM bịa công thức toán hay số % không có trong tài liệu!',
        ]
      : []),
    '- Viết NGẮN GỌN SẠCH (tối đa 115 dòng HTML+SVG+JS, dùng vòng lặp JS cho vạch số/khối lặp lại để tiết kiệm dòng), kết thúc đầy đủ bằng </script></body></html>.',
  ].join('\n');
}

const SPECIALIZED_DOMAIN_RECIPE_CATALOG: Record<string, string> = {
  'ThreeViz.explodedArch':
    '- Bóc tách tầng không gian 3D WebGL (tách dọc trục Z + ghim chỉ số 01..04 + thước đo kích thước 3D): `const viz = ThreeViz.explodedArch("#sim", { title: "...", lineArt: false, layers: [{ index: "01", title: "Tầng Đỉnh / Mái", spec: "Mô tả ngắn", color: "#F59E0B", shape: "roof" }, { index: "02", title: "Tầng Sàn Trên", spec: "Mô tả ngắn", color: "#38BDF8" }, { index: "03", title: "Khung Cột – Lõi", spec: "Hệ chịu lực", color: "#E2E8F0", shape: "frame" }, { index: "04", title: "Hệ Móng & Cọc", spec: "Truyền tải nền", color: "#64748B" }] });`',
  'ThreeViz.whiteMassingStage':
    '- Sa bàn Khối Trắng Kiến trúc 3D + Nghiên cứu Quỹ đạo Nắng & Bóng đổ thực tế 06:30 → 17:30: `const viz = ThreeViz.whiteMassingStage("#sim", { title: "...", sunStudy: true, buildings: [{ x: 0, z: 0, w: 1.45, d: 1.15, h: 2.35, label: "Tháp Trung tâm", spec: "Khối chính", highlight: true }, { x: -1.7, z: -0.45, w: 1.1, d: 1.25, h: 1.15, label: "Khối Đế Tây" }, { x: 1.7, z: 0.45, w: 1.1, d: 0.95, h: 1.45, label: "Khối Phụ Đông" }, { x: -0.7, z: 1.5, w: 1.5, d: 0.8, h: 0.55, label: "Sân & Công viên" }] });`',
  'ThreeViz.customAssembly':
    '- Lắp ráp cơ cấu / động cơ không gian 3D WebGL xuyên thấu (`cutaway: true` mở vỏ 235° lộ trục & tầng cánh quay `anim: "spin"`): `const viz = ThreeViz.customAssembly("#sim", { title: "...", parts: [{ id: "housing", shape: "cylinder", cutaway: true, pos: [0, 0, 0], rot: [0, 0, 1.57], size: [0.85, 2.4], color: "#94A3B8", label: "Vỏ Buồng máy" }, { id: "shaft", shape: "cylinder", pos: [0, 0, 0], rot: [0, 0, 1.57], size: [0.14, 2.6], color: "#38BDF8", label: "Trục Quay chính" }, { id: "rotor1", shape: "torus", pos: [-0.55, 0, 0], rot: [0, 1.57, 0], size: [0.58, 0.09], color: "#34D399", anim: "spin", label: "Tầng Cánh 1" }, { id: "rotor2", shape: "torus", pos: [0.55, 0, 0], rot: [0, 1.57, 0], size: [0.46, 0.09], color: "#F59E0B", anim: "spin", label: "Tầng Cánh 2" }] });`',
  'ThreeViz.surfacePlot3D':
    '- Mặt cong Không gian 3D WebGL `z = f(x, y)` & hạt trượt tìm cực trị (`mode: "valley"|"peak"|"saddle"|"wave"`): `const viz = ThreeViz.surfacePlot3D("#sim", { title: "...", mode: "valley", xLabel: "Biến X", yLabel: "Biến Y", optimumLabel: "Cực tiểu Toàn cục" });`',
  'ThreeViz.helixStructure':
    '- Chuỗi Xoắn kép 3D WebGL quay liên tục & các bậc thang liên kết ngang (`ThreeViz.helixStructure` — chuẩn cho cấu trúc ADN/ARN 3D): `const viz = ThreeViz.helixStructure("#sim", { title: "...", strandA: { label: "Mạch 5\'→3\'", color: "#38BDF8" }, strandB: { label: "Mạch 3\'→5\'", color: "#34D399" }, rungs: [{ label: "A = T", color: "#F59E0B" }, { label: "G ≡ X", color: "#F43F5E" }, { label: "T = A", color: "#A78BFA" }] });`',
  'ThreeViz.cylinderCutaway':
    '- Mặt cắt Trụ Đồng tâm 3D WebGL mở góc 270° lộ từ Lõi ra Vỏ: `const viz = ThreeViz.cylinderCutaway("#sim", { title: "...", orientation: "vertical", shells: [{ label: "Lõi Trung tâm", spec: "Vai trò cốt lõi", color: "#F43F5E" }, { label: "Lớp Trung gian", spec: "Truyền dẫn", color: "#F59E0B" }, { label: "Lớp Vỏ Ngoài", spec: "Bảo vệ", color: "#38BDF8" }] });`',
  'ThreeViz.orbitalSystem':
    '- Hệ Cầu Hạt nhân & Vành Quỹ đạo Vệ tinh 3D WebGL: `const viz = ThreeViz.orbitalSystem("#sim", { title: "...", core: { label: "Trái Đất / Trạm gốc", color: "#0284C7" }, rings: [{ label: "Quỹ đạo LEO", radius: 1.55, color: "#38BDF8", satellites: [{ label: "LEO-1", color: "#38BDF8" }, { label: "LEO-2", color: "#22D3EE" }] }, { label: "Quỹ đạo MEO", radius: 2.35, color: "#34D399", satellites: [{ label: "MEO-1", color: "#34D399" }, { label: "MEO-2", color: "#F59E0B" }] }] });`',
  'ThreeViz.sectionCut':
    '- Mặt phẳng Cắt Sống Không gian 3D WebGL (`Live Section Cut` — mặt phẳng cắt quét thực tế lộ lõi giao thông đứng & sàn kết cấu): `const viz = ThreeViz.sectionCut("#sim", { title: "...", axis: "y", lineArt: false, coreLabel: "Lõi Giao thông Đứng", slabLabel: "Sàn Kết cấu Giữa" });`',
  'ThreeViz.loadModel':
    '- Nạp & kiểm định Mô hình CAD / BIM 3D chuẩn `.OBJ` / `.STL` / `.GLB` (`ThreeLoaders.parseOBJ` + `ThreeViz.loadModel` với 4 chế độ `preset: "line-art"|"exploded"|"white-sun"|"section-cut"` và `cadModel: "podium-tower"|"portal-truss"|"pitched-villa"|"bridge-pier"` hoặc truyền chuỗi `objText`): `const viz = ThreeViz.loadModel("#sim", { title: "...", cadModel: "portal-truss", preset: "exploded", callouts: [{ index: "01", title: "Hệ Móng Đế", spec: "BTCT chịu tải" }, { index: "02", title: "Khung Cột Thép", spec: "Vượt nhịp lớn" }, { index: "03", title: "Dầm Giằng Mái", spec: "Ổn định ngang" }, { index: "04", title: "Giàn Mái Dốc", spec: "Kết cấu .OBJ" }] });`',
  'SimViz.agentSim':
    '- Mô phỏng Đám đông Tác tử chuyển dịch trạng thái đồng bộ thành biểu đồ ("Agents into Chart"): `const viz = SimViz.agentSim("#sim", { title: "...", groups: [{ label: "Nhóm A", startPct: 72, endPct: 24 }, { label: "Nhóm B", startPct: 28, endPct: 76 }] });`',
  'SimViz.flowField':
    '- Mô phỏng trường dòng chảy khí động học / chất lưu RK2 uốn quanh vật cản: `const viz = SimViz.flowField("#sim", { title: "...", mode: "obstacle", obstacles: [{ x: 0.44, y: 0.52, r: 0.11, label: "Tháp cao tầng" }], zones: [{ x: 0.22, y: 0.52, label: "Đón gió (+)" }, { x: 0.74, y: 0.52, label: "Vùng xoáy đuôi" }] });`',
  'PhysicsViz.circuit':
    '- Mạch điện nguyên lý chuẩn IEEE/IEC có dòng hạt điện tích chạy mượt (`type`: `"V"`|`"AC"`|`"R"`|`"L"`|`"C"`|`"LED"`|`"D"`|`"SW"`): `const viz = PhysicsViz.circuit("#sim", { title: "...", currentLabel: "I = 2A · E = I·(R₁+R₂)", components: [{ type: "V", label: "E = 24V" }, { type: "R", label: "R₁ = 4Ω" }, { type: "R", label: "R₂ = 8Ω" }] });`',
  'PhysicsViz.mosfetSwitch':
    '- Mạch khóa bán dẫn N-MOSFET cực G-D-S kèm Diode Flyback & dòng kích Gate: `const viz = PhysicsViz.mosfetSwitch("#sim", { title: "...", vcc: "+24V (VCC)", rGate: "R_G = 100Ω", loadLabel: "Động cơ DC", diodeLabel: "D1 (Flyback)" });`',
  'PhysicsViz.hBridge':
    '- Mạch Cầu H 4 van (Q1–Q4) điều khiển chiều quay động cơ DC (`mode`: `"forward"` quay thuận Q1+Q4 | `"reverse"` quay nghịch Q2+Q3 | `"alternating"` đảo chiều Thuận ↔ Dead-time ↔ Nghịch): `const viz = PhysicsViz.hBridge("#sim", { title: "...", vcc: "+12V (VCC)", mode: "forward" });`',
  'PhysicsViz.buckConverter':
    '- Mạch nguồn xung hạ áp DC-DC Buck Converter (khóa PWM + cuộn cảm + diode Schottky + tụ lọc): `const viz = PhysicsViz.buckConverter("#sim", { title: "...", vin: "Vin = 24V", inductor: "L = 100μH", cap: "C = 220μF", vout: "Vout = 5V (D=21%)" });`',
  'PhysicsViz.opAmp':
    '- Mạch khuếch đại thuật toán Op-Amp (`config`: `"inverting"` Đảo | `"non-inverting"` Không đảo | `"buffer"` Đệm lặp áp): `const viz = PhysicsViz.opAmp("#sim", { title: "...", config: "non-inverting", vin: "V_in = +1,0V", rIn: "R₁ = 10kΩ", rF: "R_f = 30kΩ", vout: "V_out = +4,0V", gainLabel: "Av = 1 + Rf/R₁ = 4" });`',
  'PhysicsViz.oscilloscope':
    '- Máy hiện sóng số đa kênh (`type`: `"sin"`|`"cos"`|`"pwm"`|`"damped"`|`"rectified"`|`"half-wave"`|`"square"`, với `"pwm"` truyền `duty: 0.75` hoặc `75`): `const viz = PhysicsViz.oscilloscope("#sim", { title: "...", readout: "...", channels: [{ label: "CH1 u(t)", type: "sin", freq: 2.5, amp: 0.8, phaseDeg: 0, color: "#38BDF8" }, { label: "CH2 i(t)", type: "sin", freq: 2.5, amp: 0.55, phaseDeg: -60, color: "#F59E0B" }] });`',
  'PhysicsViz.pidStepResponse':
    '- Đáp ứng quá độ bộ điều khiển tự động PID (Setpoint vs đường đáp ứng thực tế): `const viz = PhysicsViz.pidStepResponse("#sim", { title: "...", kp: 2.2, ki: 0.9, kd: 0.35 });`',
  'PhysicsViz.bodePlot':
    '- Giản đồ tần số Bode kép (Đáp ứng Biên độ dB & Pha độ theo log ω): `const viz = PhysicsViz.bodePlot("#sim", { title: "...", wn: 10, zeta: 0.35 });`',
  'PhysicsViz.powerGrid':
    '- Sơ đồ đơn tuyến hệ thống điện & trào lưu công suất: `const viz = PhysicsViz.powerGrid("#sim", { title: "..." });`',
  'PhysicsViz.vectorDiagram':
    '- Giản đồ phân tích véc-tơ lực, tổng hợp lực hình bình hành hoặc mặt phẳng nghiêng (`inclineDeg: 30` khi có mặt phẳng nghiêng; tọa độ cực `{ label, angleDeg, mag, color }` hoặc Đề-các `{ label, fx, fy, color }`): `const viz = PhysicsViz.vectorDiagram("#sim", { title: "...", inclineDeg: 0, resultantLabel: "F_hl = 50 N", vectors: [{ label: "F₁ = 30 N", angleDeg: 0, mag: 30, color: "#38BDF8" }, { label: "F₂ = 40 N", angleDeg: 90, mag: 40, color: "#34D399" }] });`',
  'PhysicsViz.beamStress':
    '- Dầm chịu tải trọng, độ võng đàn hồi & biểu đồ nội lực sức bền vật liệu: `const viz = PhysicsViz.beamStress("#sim", { title: "...", span: 12, loadKn: 24 });`',
  'WaveViz.timing':
    '- Giản đồ xung số logic đồng bộ Clock/Data (I2C/SPI/UART/Flip-Flop): `const viz = WaveViz.timing("#sim", { title: "...", signals: [{ name: "CLK", wave: "P....." }, { name: "DATA", wave: "01.010" }] });`',
  'ChemViz.bohrAtom':
    '- Mô hình nguyên tử Bohr với hạt nhân & các lớp quỹ đạo electron quay mượt: `const viz = ChemViz.bohrAtom("#sim", { symbol: "C", name: "Carbon (Z = 6)", shells: [2, 4] });`',
  'ChemViz.molecule':
    '- Cấu trúc liên kết phân tử hóa học trực quan: `const viz = ChemViz.molecule("#sim", { preset: "benzene", title: "..." });` (`preset: "benzene"|"water"|"methane"|"ethanol"`).',
  'ChemViz.dnaHelix':
    '- Chuỗi xoắn phân tử ADN & cặp liên kết bazơ bổ sung: `const viz = ChemViz.dnaHelix("#sim", { title: "...", pairs: 10 });`',
  'ChemViz.reaction':
    '- Mô phỏng phản ứng hóa học chuyển hóa từ Chất tham gia sang Sản phẩm: `const viz = ChemViz.reaction("#sim", { title: "...", equation: "...", beforeLabel: "Chất tham gia", afterLabel: "Sản phẩm" });`',
  'BioMedViz.ecgMonitor':
    '- Màn hình theo dõi Điện tâm đồ lâm sàng (sóng P-QRS-T, nhịp BPM & SpO₂): `const viz = BioMedViz.ecgMonitor("#sim", { title: "...", bpm: 75, spo2: 98, rhythm: "normal" });`',
  'BioMedViz.pkCurve':
    '- Đường cong Dược động học (hấp thu – đỉnh Cmax – thải trừ & cửa sổ điều trị): `const viz = BioMedViz.pkCurve("#sim", { title: "...", drugName: "..." });`',
  'BioMedViz.synapse':
    '- Mô phỏng giải phóng chất dẫn truyền thần kinh qua khe Synapse: `const viz = BioMedViz.synapse("#sim", { title: "...", neurotransmitter: "Dopamine" });`',
  'BioMedViz.cellMembrane':
    '- Màng tế bào lớp kép Phospholipid & vận chuyển qua kênh protein: `const viz = BioMedViz.cellMembrane("#sim", { title: "..." });`',
  'CivilViz.roadSection':
    '- Mặt cắt ngang kết cấu các lớp áo đường, độ dốc ngang / siêu cao & rãnh biên (`TCVN 4054`): `const viz = CivilViz.roadSection("#sim", { title: "...", lanes: 4, laneWidthM: 3.5, shoulderM: 1.5, slopePct: 2.0, superelevationPct: 0, layers: [{ name: "BTN hạt mịn C12.5", thickCm: 5, color: "#1E293B" }, { name: "BTN hạt thô C19", thickCm: 7, color: "#334155" }, { name: "CPĐD loại I", thickCm: 18, color: "#64748B" }, { name: "CPĐD loại II", thickCm: 25, color: "#94A3B8" }, { name: "Nền đất đắp K98", thickCm: 30, color: "#B45309" }] });`',
  'CivilViz.rebarSection':
    '- Mặt cắt tiết diện dầm bê tông cốt thép chịu lực, cốt đai & kiểm toán hàm lượng `μ%` (`TCVN 5574`): `const viz = CivilViz.rebarSection("#sim", { title: "...", bMm: 300, hMm: 600, concrete: "B25", steel: "CB400-V", bottomBars: { n: 4, d: 20 }, topBars: { n: 2, d: 16 }, coverMm: 25 });`',
  'CivilViz.intersectionSim':
    '- Mô phỏng tổ chức giao thông nút giao & chu kỳ pha đèn tín hiệu: `const viz = CivilViz.intersectionSim("#sim", { title: "...", cycleSec: 60 });`',
  'CivilViz.hydraulicNet':
    '- Sơ đồ mạng lưới đường ống thủy lực cấp thoát nước có dòng áp lực: `const viz = CivilViz.hydraulicNet("#sim", { title: "...", mode: "supply" });` (`mode: "supply"|"drainage"`).',
  'ProjectViz.cpmGantt':
    '- Biểu đồ tiến độ Gantt & tự động tô sáng Đường găng dự án (CPM): `const viz = ProjectViz.cpmGantt("#sim", { title: "...", tasks: [{ id: "A", name: "Giai đoạn 1", duration: 3, deps: [] }, { id: "B", name: "Giai đoạn 2", duration: 4, deps: ["A"] }, { id: "C", name: "Nghiệm thu", duration: 2, deps: ["B"] }] });`',
  'ProjectViz.evmCurve':
    '- Đường cong chữ S Quản lý Giá trị Thu được EVM (đối chiếu PV, EV, AC): `const viz = ProjectViz.evmCurve("#sim", { title: "...", periods: ["Kỳ 1", "Kỳ 2", "Kỳ 3", "Kỳ 4"], pv: [20, 50, 80, 100], ev: [18, 46, 76, 96], ac: [21, 52, 79, 98] });`',
  'ProjectViz.boqTable':
    '- Bảng bóc tách khối lượng & dự toán chi phí hạng mục (BOQ): `const viz = ProjectViz.boqTable("#sim", { title: "...", items: [{ code: "HM.01", name: "Hạng mục 1", unit: "đv", qty: 10, price: 500 }] });`',
  'FinanceViz.incoterms':
    '- Sơ đồ chuyển giao rủi ro & chi phí vận tải quốc tế Incoterms: `const viz = FinanceViz.incoterms("#sim", { term: "FOB", title: "..." });` (`term: "EXW"|"FOB"|"CIF"|"DDP"`).',
  'FinanceViz.candlestick':
    '- Biểu đồ nến Nhật OHLC phân tích biến động thị trường tài chính: `const viz = FinanceViz.candlestick("#sim", { symbol: "INDEX", title: "..." });`',
  'FinanceViz.npvCashflow':
    '- Biểu đồ dòng tiền chiết khấu qua các kỳ & tính NPV dự án (dùng đúng số liệu bài học): `const viz = FinanceViz.npvCashflow("#sim", { title: "...", ratePct: 10, cashflows: [-1000, 350, 420, 500] });`',
  'FinanceViz.tAccountLedger':
    '- Sổ cái Tài khoản chữ T tự cân đối ∑ Nợ = ∑ Có (BẮT BUỘC điền đủ `accounts` từ số liệu thật): `const viz = FinanceViz.tAccountLedger("#sim", { title: "...", unit: " tỷ", accounts: [{ code: "TK 1", name: "Tài sản", debits: [{ label: "Phát sinh", amount: 100 }], credits: [] }, { code: "TK 2", name: "Nguồn vốn", debits: [], credits: [{ label: "Đối ứng", amount: 100 }] }] });`',
  'FinanceViz.sankey':
    '- Biểu đồ dòng phân bổ nguồn lực / dòng vốn Sankey: `const viz = FinanceViz.sankey("#sim", { title: "...", sourceName: "Tổng nguồn", unit: "%", flows: [{ to: "Nhánh 1", value: 60, color: "#0284C7" }, { to: "Nhánh 2", value: 40, color: "#059669" }] });`',
  'GeoViz.mount':
    '- Bản đồ địa lý Việt Nam (đầy đủ QĐ. Hoàng Sa, QĐ. Trường Sa, Biển Đông) & Thế giới kèm lộ trình di chuyển động qua các điểm mốc (truyền trực tiếp tên địa danh tiếng Việt/quốc tế trong mảng `stops`, gọi `viz.setProgress(p)` trong `window.__seek(p)`): `const viz = GeoViz.mount("#sim", { title: "...", region: "vietnam", stops: ["Hà Nội", "Huế", "Đà Nẵng", "Hội An", "TP.HCM"] });` (`region: "vietnam"` cho nội địa: Hà Giang, Cao Bằng, Sa Pa, Điện Biên, Mộc Châu, Hà Nội, Hải Phòng, Hạ Long, Ninh Bình, Vinh, Phong Nha, Huế, Đà Nẵng, Hội An, Quy Nhơn, Nha Trang, Đà Lạt, Mũi Né, TP.HCM, Vũng Tàu, Cần Thơ, Phú Quốc, Cà Mau, Côn Đảo; `region: "world"` cho quốc tế: Hà Nội, Đà Nẵng, TP.HCM, Tokyo, Seoul, Bắc Kinh, Thượng Hải, Hồng Kông, Đài Bắc, Bangkok, Singapore, Dubai, Frankfurt, Paris, London, Rome, New York, Sydney).',
  'GeoViz.urbanZoning':
    '- Bản đồ phân khu chức năng quy hoạch ĐÔ THỊ & bán kính tiếp cận TOD (CHỈ dùng cho quy hoạch cấp đô thị/khu vực; TUYỆT ĐỐI KHÔNG dùng cho 1 lô đất nhà phố đơn lẻ!): `const viz = GeoViz.urbanZoning("#sim", { title: "...", far: 4.5, densityPct: 42 });`',
  'HospitalityViz.tableSetting':
    '- Sơ đồ quy chuẩn bài trí bàn tiệc Âu Fine-Dining (`style: "european"`) hoặc bàn tiệc Á Đông 5 sao (`style: "asian-banquet"`) theo đơn vị cm cách mép bàn 2,0 cm (gọi `viz.setProgress(p)` trong `window.__seek(p)`): `const viz = HospitalityViz.tableSetting("#sim", { title: "...", style: "european" });` (`style: "european"|"asian-banquet"`).',
  'HospitalityViz.tourCosting':
    '- Bảng chiết tính giá thành chương trình Tour du lịch trọn gói (tự tính chính xác Chi phí cố định / biến đổi, khách miễn phí `foc`, giá `NET/khách`, giá bán `GROSS` theo `marginPct`, tổng lãi đoàn & điểm hòa vốn `breakEvenPax`; gọi `viz.setProgress(p)` trong `window.__seek(p)`): `const viz = HospitalityViz.tourCosting("#sim", { title: "...", pax: 20, foc: 1, marginPct: 15, items: [{ name: "Xe 29 chỗ + Xăng dầu", mode: "fixed", cost: 14000000 }, { name: "Hướng dẫn viên suốt tuyến", mode: "fixed", cost: 4500000 }, { name: "Khách sạn 4 sao (2 đêm)", mode: "per-pax", cost: 1600000 }, { name: "Ăn uống & Vé tham quan", mode: "per-pax", cost: 1250000 }] });`',
  'HospitalityViz.revparKpi':
    '- Bảng đồng hồ chỉ số quản trị doanh thu buồng phòng khách sạn (`Occupancy %`, `ADR`, `RevPAR = ADR × Occ%`, tổng doanh thu phòng; gọi `viz.setProgress(p)` trong `window.__seek(p)`): `const viz = HospitalityViz.revparKpi("#sim", { title: "...", totalRooms: 120, occPct: 82, adr: 2500000 });`',
  'HanziViz.mount':
    '- Ô điền tự (田字格) viết từng nét chữ Hán theo đúng bút thuận & tô đỏ bộ thủ (hỗ trợ 1 chữ đơn `"好"`, từ ghép 2 chữ `"合作"`, hoặc mảng đối chiếu `chars: [{ char: "休", pinyin: "xiū", meaning: "Nghỉ ngơi", radical: "Bộ Nhân 亻 + Mộc 木" }, { char: "河", pinyin: "hé", meaning: "Dòng sông", radical: "Bộ Thủy 氵 + Khả 可" }]`; gọi `viz.setProgress(p)` trong `window.__seek(p)`): `const viz = HanziViz.mount("#sim", { title: "...", chars: [{ char: "好", pinyin: "hǎo", meaning: "Tốt / Đẹp", radical: "Bộ Nữ 女 + Tử 子" }] });`',
  'HanziViz.toneCurve':
    '- Đồ thị đường cong cao độ thanh điệu Hán ngữ trên thang 5 bậc Chao (`55 – 35 – 214 – 51`): truyền mảng `tones` để vẽ trọn bộ 4 thanh hoặc cặp biến điệu Thanh 3 (`nǐ hǎo 214+214 → ní hǎo 35+214`), gọi `viz.setProgress(p)` trong `window.__seek(p)`: `const viz = HanziViz.toneCurve("#sim", { title: "...", tones: [{ tone: 1, sample: "mā (妈)", label: "Thanh 1 (55)", meaning: "Mẹ" }, { tone: 2, sample: "má (麻)", label: "Thanh 2 (35)", meaning: "Cây gai" }, { tone: 3, sample: "mǎ (马)", label: "Thanh 3 (214)", meaning: "Con ngựa" }, { tone: 4, sample: "mà (骂)", label: "Thanh 4 (51)", meaning: "Mắng" }], note: "..." });`',
  'HanziViz.rubySentence':
    '- Thẻ phân tích câu & hội thoại Hán ngữ gắn phiên âm `<ruby>` Pinyin tự tô 4 màu thanh điệu kèm nghĩa từng từ, bản dịch & công thức ngữ pháp (gọi `viz.setProgress(p)` trong `window.__seek(p)`): `const viz = HanziViz.rubySentence("#sim", { title: "...", tokens: [{ char: "我", pinyin: "wǒ", meaning: "Tôi" }, { char: "今天", pinyin: "jīn tiān", meaning: "Hôm nay" }, { char: "去", pinyin: "qù", meaning: "Đi" }, { char: "图书馆", pinyin: "tú shū guǎn", meaning: "Thư viện" }], translation: "...", grammarNote: "..." });`',
  'EditorialViz.syntaxTree':
    '- Cây phân tích cú pháp câu Ngôn ngữ học / Tiếng Anh (`S → NP + VP`, mệnh đề chính – phụ; gọi `viz.setProgress(p)` trong `window.__seek(p)`): `const viz = EditorialViz.syntaxTree("#sim", { title: "...", root: { label: "Sentence (S)", children: [{ label: "Noun Phrase (NP)", word: "The dedicated students", color: "#0284C7" }, { label: "Verb Phrase (VP)", children: [{ label: "Verb (V)", word: "mastered", color: "#7C3AED" }, { label: "Object (NP)", word: "academic writing", color: "#059669" }] }] } });`',
  'EditorialViz.englishIntonation':
    '- Biểu đồ trọng âm từ (`stresses`: `2` nhấn chính ●, `1` nhấn phụ, `0` không nhấn ○), phiên âm `ipa` & đường lượn ngữ điệu câu Tiếng Anh (`pattern`: `"rising"` ↗ | `"falling"` ↘ | `"rise-fall"` ↗↘; gọi `viz.setProgress(p)` trong `window.__seek(p)`): `const viz = EditorialViz.englishIntonation("#sim", { title: "...", sentence: "Are you ready for the presentation?", ipa: "/ɑːr juː ˈred.i fɔːr ðə ˌprez.ənˈteɪ.ʃən/", pattern: "rising", stresses: [1, 0, 2, 0, 0, 2], note: "..." });`',
  'DesignViz.wcagContrast':
    '- Bảng kiểm toán tỷ lệ tương phản màu chữ/nền chuẩn W3C WCAG 2.1 AA (≥ 4,5:1) / AAA (≥ 7,0:1) vs FAIL (< 3,0:1): `const viz = DesignViz.wcagContrast("#sim", { title: "...", pairs: [{ fg: "#0F172A", bg: "#FAF8F3", label: "Chữ chính (Đạt AAA)", sample: "Rõ nét dễ đọc" }, { fg: "#FFFFFF", bg: "#1D4ED8", label: "Nút nhấn CTA (Đạt AA)", sample: "Đăng ký ngay" }, { fg: "#94A3B8", bg: "#F1F5F9", label: "Chữ xám mờ (Lỗi)", sample: "Khó đọc ngoài nắng" }] });`',
  'DesignViz.colorWheel':
    '- Bánh xe màu sắc mỹ thuật 12 cung HSL + thông số RGB / CMYK & đa giác hòa sắc (`harmony`: `"complementary"` Bổ túc 180° | `"analogous"` Tương đồng ±30° | `"triadic"` Bộ ba 120° | `"split-comp"` Bổ túc tách 150° | `"tetradic"` Bộ bốn chữ nhật đôi | `"square"` Bộ bốn vuông 90° | `"monochromatic"` Đơn sắc 3 sắc độ L% | `"warm-cool"` Đối cực Nóng – Lạnh Itten): `const viz = DesignViz.colorWheel("#sim", { title: "...", baseHue: 210, harmony: "complementary", showCmyk: true });`',
  'DesignViz.palette603010':
    '- Mô phỏng quy tắc tỷ lệ diện tích phối màu 60% – 30% – 10% kèm mẫu giao diện UI thực tế & điểm tương phản WCAG: `const viz = DesignViz.palette603010("#sim", { title: "...", sampleTitle: "...", dominant: { hex: "#F8FAFC", label: "60% Nền chủ đạo" }, secondary: { hex: "#1E293B", label: "30% Cấu trúc phụ" }, accent: { hex: "#EA580C", label: "10% Điểm nhấn CTA" } });`',
  'DesignViz.bezierLab':
    '- Phòng thí nghiệm dựng đường cong vector Bézier bậc 2 TrueType (3 điểm `p0, p1, p2` — KHÔNG truyền `p3`) hoặc bậc 3 PostScript / S-Curve (4 điểm `p0..p3`, ví dụ S-Curve điểm uốn `p0:[0.12,0.76], p1:[0.34,0.14], p2:[0.66,0.86], p3:[0.88,0.24]`) & thuật toán nội suy tiếp tuyến De Casteljau: `const viz = DesignViz.bezierLab("#sim", { title: "...", p0: [0.12, 0.78], p1: [0.30, 0.16], p2: [0.70, 0.16], p3: [0.88, 0.78] });`',
  'DesignViz.typeGrid':
    '- Hệ lưới bố cục Typography Swiss / Bauhaus / Mobile Grid (`columns`: `4` | `6` | `8` | `12`, `gutter`: `6..12`), giải phẫu chữ (`Cap Height`, `x-Height`, `Baseline`) & thang tỷ lệ chữ Modular Scale (`ratio`: `1.20` | `1.25` | `1.333` | `1.414` | `1.618`): `const viz = DesignViz.typeGrid("#sim", { title: "...", columns: 12, baseSizePx: 16, ratio: 1.618, specimen: "Aa" });`',
  'InteriorViz.floorPlan':
    '- Mặt bằng kiến trúc & nhân trắc học nội thất (CÓ 2 CHẾ ĐỘ RÕ RÀNG: (1) Nhân trắc học từng phòng Bếp / Khách / Ăn / Ngủ tỷ lệ 1:50 → gọi `InteriorViz.floorPlan("#sim", { title: "...", preset: "living-room" })` với `preset: "kitchen-triangle"|"living-room"|"dining"|"bedroom"` — preset đã có sẵn đồ nội thất & thước khoảng hở chuẩn mm, KHÔNG truyền `zones` và KHÔNG tự bịa tọa độ `items` thô; (2) Phân khu công năng trục dọc cả tầng nhà phố `5m × 15m` → gọi `InteriorViz.floorPlan("#sim", { title: "...", preset: "townhouse-1f", lotW: 5, lotL: 15, zones: [{ name: "Sân trước", sub: "Đệm xanh", ratio: 0.13 }, { name: "Phòng khách", sub: "Liên hoàn", ratio: 0.27 }, { name: "Thang & Giếng trời", sub: "Đón sáng", ratio: 0.22 }, { name: "Bếp - Ăn", sub: "Mở thoáng", ratio: 0.26 }, { name: "Sân sau", sub: "Thoát mùi", ratio: 0.12 }] })`).',
  'InteriorViz.lotSetback':
    '- Sơ đồ Mật độ Xây dựng & Khoảng lùi Lô đất Kiến trúc (dùng cho lô đất nhà phố / biệt thự `5m × 15m`, `75m²`, tỷ lệ % đất xây dựng vs sân trước/sân sau thoáng): `const viz = InteriorViz.lotSetback("#sim", { title: "...", lotW: 5, lotL: 15, areaTotal: 75, maxDensityPct: 80 });`',
  'InteriorViz.glazingOptics':
    '- Mặt cắt cơ chế Quang – Nhiệt Kính hộp Low-E 2 lớp cách nhiệt (tia sáng tự nhiên xuyên vào phòng, tia UV & bức xạ Hồng ngoại IR bật phản xạ ngược ra ngoài): `const viz = InteriorViz.glazingOptics("#sim", { title: "...", visiblePct: 75, uvBlockPct: 99, irReflectPct: 85 });`',
  'InteriorViz.lighting3d':
    '- Mô phỏng 3D PBR chuyển đổi nhiệt độ màu chiếu sáng Studio / Bảo tàng / Nội thất (2700K Vàng ấm ↔ 4000K Trung tính ↔ 6500K Ánh sáng ban ngày D65, kèm chỉ số hoàn màu `cri`, gọi `viz.setProgress(p)` trong `window.__seek(p)`): `const viz = InteriorViz.lighting3d("#sim", { title: "...", kelvinStart: 2700, kelvinEnd: 6500, cri: 95 });`',
  'InteriorViz.materialBoard':
    '- Bảng phối hợp chất liệu hoàn thiện nội thất & thiết kế công nghiệp CMF (Color · Material · Finish) kèm hệ số phản xạ sáng `LRV %` & độ nhám: `const viz = InteriorViz.materialBoard("#sim", { title: "...", materials: [{ name: "Gỗ Sồi Tự Nhiên", type: "wood", hex: "#C89F72", ratio: "40%", lrv: 42, roughness: "0.55 (Mờ nhẹ)", usage: "Sàn & Hệ tủ" }, { name: "Đá Terrazzo Kem", type: "stone", hex: "#E5E0D8", ratio: "30%", lrv: 74, roughness: "0.30 (Bán bóng)", usage: "Đảo bếp" }, { name: "Vải Linen Thô", type: "fabric", hex: "#D6CFC2", ratio: "20%", lrv: 62, roughness: "0.90 (Tiêu âm)", usage: "Sofa & Rèm" }, { name: "Đồng Xước Brass", type: "metal", hex: "#B4833E", ratio: "10%", lrv: 36, roughness: "0.28 (Ánh kim)", usage: "Đèn & Tay nắm" }] });`',
  'InteriorViz.sectionCut':
    '- Mặt cắt đứng không gian kiến trúc (tự vẽ đúng số tầng 2/3/4 theo mảng `floors`, góc nắng & đối lưu ống khói giếng trời): `const viz = InteriorViz.sectionCut("#sim", { title: "...", sunAngleDeg: 68, floors: [{ label: "Tầng 1 · Khách - Bếp", height: 3.6 }, { label: "Tầng 2 · Phòng ngủ", height: 3.4 }] });`',
  'SketchViz.drawGoldenRatio':
    '- Ký họa Bố cục Mỹ thuật & Nhiếp ảnh bằng nét chì Rough.js (`mode`: `"golden"` Xoắn ốc Tỷ lệ Vàng Fibonacci `1 : 1,618` | `"rule-of-thirds"` Lưới Quy tắc 1/3 `3×3` & 4 giao điểm mạnh thị giác | `"diagonal"` Bố cục Đối xứng Động Đường chéo Baroque & 2 tia đối ứng vuông góc `90°`; gọi `viz.setProgress(p)` trong `window.__seek(p)`): `const viz = SketchViz.drawGoldenRatio("#sim", { title: "...", mode: "golden", steps: 6 });`',
  'SketchViz.drawPerspectiveBox':
    '- Ký họa Hình họa Phối cảnh & Sắc độ Khối Mỹ thuật bằng nét chì Rough.js (`mode`: `"2-point"` phối cảnh 2 điểm tụ tầm mắt | `"birds-eye"` phối cảnh 2 điểm tụ góc chim bay đường chân trời cao thấy mặt mái | `"worms-eye"` phối cảnh 2 điểm tụ góc mắt kiến đường chân trời thấp hùng vĩ | `"1-point"` phối cảnh 1 điểm tụ trung tâm nội thất | `"chiaroscuro"` hình họa khối cơ bản & 5 vùng sắc độ sáng tối Chiaroscuro; gọi `viz.setProgress(p)` trong `window.__seek(p)`): `const viz = SketchViz.drawPerspectiveBox("#sim", { title: "...", mode: "birds-eye" });`',
  'SketchViz.drawHumanScale':
    '- Ký họa Thước Tỷ lệ Con người Mỹ thuật & Nhân trắc học bằng nét chì Rough.js (`mode`: `"eight-heads"` quy chuẩn giải phẫu mỹ thuật 8 đầu | `"modulor"` hệ thước nhân trắc Le Corbusier Modulor & tầm tay với `2,16m`; gọi `viz.setProgress(p)` trong `window.__seek(p)`): `const viz = SketchViz.drawHumanScale("#sim", { title: "...", mode: "eight-heads" });`',
  'MathViz.createAxes2D':
    '- Hệ trục tọa độ Giải tích Oxy vẽ đồ thị hàm số mượt: `const ax = MathViz.createAxes2D("#sim", { xRange: [-4, 4], yRange: [-2, 6] }); MathViz.plotFunction(ax, x => 0.35 * x * x - 1, { color: "#2563EB" });`',
  'MathViz.plotRiemannSum':
    '- Tích phân xác định & Tổng diện tích lát cắt Riemann tăng dần số phân hoạch theo `window.__seek(p)`: `const ax = MathViz.createAxes2D("#sim", { xRange: [0, 4], yRange: [0, 5] }); const fn = x => 0.25 * x * x + 0.6; MathViz.plotFunction(ax, fn, { color: "#2563EB" }); /* trong window.__seek(p): */ MathViz.plotRiemannSum(ax, fn, { a: 0.4, b: 3.6, n: Math.max(3, Math.round(4 + p * 28)), mode: "mid" });`',
  'MathViz.plotTangent':
    '- Tiếp tuyến trượt & tam giác vi phân minh họa bản chất đạo hàm `f\'(x₀)` theo `window.__seek(p)`: `const ax = MathViz.createAxes2D("#sim", { xRange: [-3, 3], yRange: [-1, 5] }); const fn = x => 0.4 * x * x; MathViz.plotFunction(ax, fn, { color: "#2563EB" }); /* trong window.__seek(p): */ MathViz.plotTangent(ax, fn, -2.2 + p * 4.4, { showTriangle: true });`',
  'MathViz.drawMatrixGrid':
    '- Lưới biến đổi không gian tuyến tính Ma trận 2×2 & diện tích định thức `|det(M)|` kiểu 3Blue1Brown (gọi trong `window.__seek(p)`): `MathViz.drawMatrixGrid("#sim", { x: 40, y: 20, width: 540, height: 330 }, [[1.5, 0.6], [0.2, 1.2]], Math.min(1, p / 0.75));`',
  'MathViz.drawPolyhedron':
    '- Hình học Không gian Oxyz (Hình chóp / Lăng trụ / Tứ diện) tự động vẽ NÉT ĐỨT CẠNH KHUẤT chuẩn SGK Toán (gọi trong `window.__seek(p)`): `MathViz.clear("#sim"); const cam = MathViz.createCamera3D({ cx: 310, cy: 220, scale: 76, yaw: 0.55 + p * 0.45, pitch: 0.38 }); MathViz.drawPolyhedron("#sim", cam, [[-1,-1,0],[1,-1,0],[1,1,0],[-1,1,0],[0,0,2.1]], [[0,1,2,3],[0,1,4],[1,2,4],[2,3,4],[3,0,4]], { vertexLabels: ["A","B","C","D","S"], altitude: { from: [0,0,2.1], to: [0,0,0], label: "SH" } });`',
  'FlowLayout.erdDiagram':
    '- Lược đồ Quan hệ Bảng Cơ sở Dữ liệu ERD chuẩn Crow\'s Foot (`PK`/`FK`, quan hệ `1:1`/`1:N`/`N:M` — BẮT BUỘC điền đủ mảng `tables` theo đúng tên bảng bài học, CẤM bỏ trống!): `const viz = FlowLayout.erdDiagram("#sim", { title: "...", tables: [{ id: "t1", name: "BANG_CHA", cols: [{ name: "ma_id", type: "INT", key: "PK" }, { name: "ten", type: "NVARCHAR" }] }, { id: "t2", name: "BANG_CON", cols: [{ name: "ct_id", type: "INT", key: "PK" }, { name: "ma_id", type: "INT", key: "FK" }] }], relations: [{ from: "t1", to: "t2", card: "1:N", label: "tham chiếu" }] });`',
  'EChartsViz.radar':
    '- Biểu đồ Radar đánh giá đa chiều 4–6 trục (khung năng lực, đánh giá đa tiêu chí): `const viz = EChartsViz.radar("#sim", { title: "...", axes: [{ name: "Trục 1", value: 85, max: 100 }, { name: "Trục 2", value: 72, max: 100 }, { name: "Trục 3", value: 90, max: 100 }, { name: "Trục 4", value: 68, max: 100 }] });`',
  'EChartsViz.funnel':
    '- Biểu đồ Phễu chuyển đổi đa tầng (mô hình AIDA, Marketing, Tuyển dụng, Sàng lọc): `const viz = EChartsViz.funnel("#sim", { title: "...", stages: [{ label: "Tầng 1", value: 100 }, { label: "Tầng 2", value: 65 }, { label: "Tầng 3", value: 35 }, { label: "Tầng 4", value: 18 }] });`',
  'EChartsViz.scatter':
    '- Biểu đồ Phân tán tương quan 2 biến X–Y (Thống kê, Kinh tế lượng, Hồi quy): `const viz = EChartsViz.scatter("#sim", { title: "...", xLabel: "Biến X", yLabel: "Biến Y", points: [{ x: 20, y: 32, label: "Mốc A" }, { x: 48, y: 58, label: "Mốc B" }, { x: 76, y: 84, label: "Mốc C" }] });`',
  'EChartsViz.gauge':
    '- Đồng hồ đo chỉ số KPI / Mức độ hoàn thành định lượng: `const viz = EChartsViz.gauge("#sim", { title: "...", min: 0, max: 100, value: 84, statusText: "...", zones: [{ to: 50, color: "#10B981" }, { to: 80, color: "#F59E0B" }, { to: 100, color: "#EF4444" }] });`',
  'EChartsViz.pie':
    '- Biểu đồ Vòng tròn Donut cơ cấu tỷ trọng tự chống đè nhãn: `const viz = EChartsViz.pie("#sim", { title: "...", centerText: "100%", items: [{ name: "Nhóm A", value: 58 }, { name: "Nhóm B", value: 42 }] });`',
  'MetaphorViz.anchorDrift':
    '- Mô phỏng Neo gốc kiểm chứng vs Hiện tượng Đứt neo / Trôi nghĩa / Thiên lệch nhận thức: `const viz = MetaphorViz.anchorDrift("#sim", { anchor: { badge: "NEO GỐC", title: "...", detail: "..." }, linkedItems: [{ label: "Bám chuẩn nguồn gốc", sub: "..." }], driftingItems: [{ label: "Trôi nghĩa / Lệch chuẩn", sub: "..." }] });`',
  'AlgoViz.neuralNet':
    '- Mạng Nơ-ron nhân tạo đa tầng với xung tín hiệu lan truyền qua các trọng số: `const viz = AlgoViz.neuralNet("#sim", { title: "...", layers: [3, 4, 2] });`',
  'AlgoViz.singleNeuron':
    '- Mô hình 1 Nơ-ron tính tổng trọng số ∑(wᵢ·xᵢ) + bias qua hàm kích hoạt: `const viz = AlgoViz.singleNeuron("#sim", { title: "...", inputs: [{ label: "x₁", w: "0.7" }, { label: "x₂", w: "-0.4" }] });`',
  'AlgoViz.arraySort':
    '- Mô phỏng trực quan thuật toán so sánh & hoán đổi sắp xếp mảng: `const viz = AlgoViz.arraySort("#sim", { title: "...", values: [38, 14, 52, 23, 9, 45] });`',
  'AlgoViz.treeGraph':
    '- Mô phỏng duyệt cấu trúc Cây / Đồ thị từng đỉnh: `const viz = AlgoViz.treeGraph("#sim", { title: "...", nodes: [{ id: "A", label: "Gốc", x: 0.5, y: 0.18 }, { id: "B", label: "Nhánh 1", x: 0.28, y: 0.58 }, { id: "C", label: "Nhánh 2", x: 0.72, y: 0.58 }], edges: [["A", "B"], ["A", "C"]] });`',
  'AlgoViz.terminal':
    '- Cửa sổ dòng lệnh CLI / Git / Linux chạy lệnh & kết quả stdout: `const viz = AlgoViz.terminal("#sim", { title: "terminal", commands: [{ cmd: "...", output: ["..."], exitCode: 0 }] });`',
  'AlgoViz.codeStepper':
    '- Cửa sổ chạy từng dòng mã lệnh kèm bảng theo dõi trạng thái biến sống: `const viz = AlgoViz.codeStepper("#sim", { title: "demo", lines: ["..."], steps: [{ line: 0, vars: { x: 1 } }] });` (LƯU Ý: nếu vẽ thêm con trỏ mảng `low`/`high`/`mid` bằng SVG, BẮT BUỘC đặt mỗi con trỏ ở 1 cao độ `y` riêng biệt — VD `low` ở trên ô, `mid` và `high` xếp lệch tầng bên dưới — để khi `low == high == mid` chúng KHÔNG BAO GIỜ đè chồng nhau!).',
  'WhiteboardViz.conceptPin':
    '- Bảng trắng Ghim từ khóa trọng tâm & bút dạ vẽ nhánh giải nghĩa trực quan (tuyệt đẹp cho bóc tách Từ vựng, Tiền tố–Gốc từ, Collocation): `const viz = WhiteboardViz.conceptPin("#sim", { center: { badge: "TỪ KHÓA", title: "..." }, branches: [{ title: "Nhánh 1", sub: "..." }, { title: "Nhánh 2", sub: "..." }, { title: "Nhánh 3", sub: "..." }] });`',
  'WhiteboardViz.sketchFlow':
    '- Bảng trắng Bút dạ vẽ tay từng khối cấu trúc & mũi tên nối tiếp theo lời giảng: `const viz = WhiteboardViz.sketchFlow("#sim", { title: "...", steps: [{ badge: "01", title: "Thành phần 1", sub: "...", color: "#2563EB" }, { badge: "02", title: "Thành phần 2", sub: "...", color: "#0D9488" }, { badge: "03", title: "Thành phần 3", sub: "...", color: "#D97706" }] });`',
  'MetaphorViz.splitArena':
    '- Sân khấu đối chiếu 2 vế Trái ↔ Phải (Sai vs Đúng, Cố định vs Phát triển, Trước vs Sau): `const viz = MetaphorViz.splitArena("#sim", { centerLabel: "VS", left: { badge: "VẾ A", title: "...", icon: "shield", color: "amber", metric: "...", points: ["..."] }, right: { badge: "VẾ B", title: "...", icon: "target", color: "emerald", metric: "...", points: ["..."] } });`',
  'MetaphorViz.prismFilter':
    '- Lăng kính sàng lọc qua các cổng tiêu chí (tự tách nhãn loại bỏ lên làn trên không đè chữ, gọi `viz.setProgress(p)`): `const viz = MetaphorViz.prismFilter("#sim", { input: { label: "Đầu vào", sub: "..." }, stages: [{ label: "Cổng 1", sub: "...", lossTag: "Loại bỏ...", color: "blue" }, { label: "Cổng 2", sub: "...", lossTag: "Loại bỏ...", color: "amber" }], output: { label: "Đạt chuẩn", sub: "...", tone: "good" } });`',
  'MetaphorViz.xrayDiff':
    '- Máy quét X-Ray soi chiếu sửa lỗi Điều khoản / Văn bản Trước ↔ Sau (gọi `viz.setProgress(p)`): `const viz = MetaphorViz.xrayDiff("#sim", { windowTitle: "SOI CHIẾU X-RAY", topLabel: "Bản cũ / Lỗi sai", topTokens: [{ text: "...", state: "bad" }, { text: "...", state: "normal" }], bottomLabel: "Bản chuẩn hóa", bottomTokens: [{ text: "...", state: "good" }], verdict: { label: "Kết luận", detail: "...", tone: "green" } });`',
  'MetaphorViz.gaugeMeter':
    '- Đồng hồ thang đo định tính 3 vùng có kim quét mượt (an toàn 100% ở `strict-source`, không cần bịa số): `const viz = MetaphorViz.gaugeMeter("#sim", { title: "...", startValue: 18, endValue: 84, startLabel: "...", endLabel: "...", statusText: "...", zones: [{ label: "Vùng 1", color: "green" }, { label: "Vùng 2", color: "amber" }, { label: "Vùng 3", color: "red" }] });`',
  'MetaphorViz.documentErosion':
    '- Chuỗi biến đổi / hao hụt ngữ cảnh qua từng chặng tóm tắt (gọi `viz.setProgress(p)`): `const viz = MetaphorViz.documentErosion("#sim", { stages: [{ badge: "Chặng 1", title: "...", color: "blue", lines: [{ text: "...", state: "keep" }] }, { badge: "Chặng 2", title: "...", color: "amber", lines: [{ text: "...", state: "fade" }] }, { badge: "Chặng 3", title: "...", color: "red", lines: [{ text: "...", state: "strike" }] }] });`',
  'MetaphorViz.nestedLayers':
    '- Sơ đồ 3–4 tập con lồng nhau `Lõi ⊂ Trung gian ⊂ Toàn hệ thống` (`M0 ⊂ M1 ⊂ M2`, gọi `viz.setProgress(p)`): `const viz = MetaphorViz.nestedLayers("#sim", { title: "...", layers: [{ badge: "M0", label: "Lõi trong cùng", sub: "...", color: "blue" }, { badge: "M1", label: "Lớp mở rộng", sub: "...", color: "green" }, { badge: "M2", label: "Phạm vi rộng", sub: "...", color: "amber" }] });`',
  'MetaphorViz.balanceScale':
    '- Cán cân thăng bằng / đánh đổi 2 vế có khay treo luôn nằm ngang không nghiêng chữ (gọi `viz.setProgress(p)`): `const viz = MetaphorViz.balanceScale("#sim", { fulcrumLabel: "Điểm tựa", tiltDeg: -4, left: { badge: "VẾ 1", title: "...", color: "blue", items: ["Ý 1", "Ý 2"] }, right: { badge: "VẾ 2", title: "...", color: "amber", items: ["Ý 1", "Ý 2"] } });`',
  'MetaphorViz.entityFlow':
    '- Dòng lưu thông khép kín / tuần hoàn giữa 3–4 chủ thể có biểu tượng vector & hạt chạy dọc cung (gọi `viz.setProgress(p)`): `const viz = MetaphorViz.entityFlow("#sim", { title: "...", layout: "triangle", nodes: [{ id: "n1", label: "Chủ thể 1", sub: "...", icon: "leaf", color: "green" }, { id: "n2", label: "Chủ thể 2", sub: "...", icon: "users", color: "blue" }, { id: "n3", label: "Chủ thể 3", sub: "...", icon: "globe", color: "amber" }], edges: [{ from: "n1", to: "n2", label: "Cung ứng", color: "green" }, { from: "n2", to: "n3", label: "Thu hồi", color: "blue" }, { from: "n3", to: "n1", label: "Tái chế", color: "amber" }] });`',
  'SimViz.isoStack':
    '- Khối phân tầng Isometric 2.5D bóc tách 3–4 lớp theo trục Z kèm ghim chú thích chống đè (gọi `viz.setProgress(p)`): `const viz = SimViz.isoStack("#sim", { title: "...", layers: [{ badge: "L4", label: "Tầng 4", detail: "..." }, { badge: "L3", label: "Tầng 3", detail: "..." }, { badge: "L2", label: "Tầng 2", detail: "..." }, { badge: "L1", label: "Tầng 1", detail: "..." }] });`',
  'SimViz.isotypeGrid':
    '- Lưới đếm trực quan Isotype (`icon: "person"|"coin"|"cube"`, gọi `viz.setProgress(p)`): `const viz = SimViz.isotypeGrid("#sim", { title: "...", icon: "person", groups: [{ label: "Nhóm 1", count: 16, unit: "đơn vị", note: "..." }, { label: "Nhóm 2", count: 6, unit: "đơn vị", note: "..." }] });`',
  'SimViz.cutawayLine':
    '- Mặt cắt dây chuyền băng chuyền 3–4 buồng máy kiểu Fritz Kahn có bánh răng quay, đồng hồ áp & kiện hàng chạy dọc băng tải (gọi `viz.setProgress(p)`): `const viz = SimViz.cutawayLine("#sim", { title: "...", stations: [{ label: "Trạm 1", sub: "...", machine: "gear" }, { label: "Trạm 2", sub: "...", machine: "gauge" }, { label: "Trạm 3", sub: "...", machine: "gear" }, { label: "Trạm 4", sub: "...", machine: "lamp" }] });`',
  'SimViz.metroMap':
    '- Sơ đồ mạng lưới đa tuyến Metro góc 45° tự động chống đè nhãn 8 hướng & trạm trung chuyển (gọi `viz.setProgress(p)`): `const viz = SimViz.metroMap("#sim", { title: "...", lines: [{ name: "Tuyến 1", stations: ["Trạm A", "Trạm Giao", "Trạm B"] }, { name: "Tuyến 2", stations: ["Trạm C", "Trạm Giao", "Trạm D"] }] });`',
};

/**
 * Zero-Token Beat-Level Specialized Domain Recipe Matcher:
 * Returns exact verified call recipes from all 24 offline vendor libraries matching THIS beat's own content!
 */
export function matchBeatSpecializedDomainRecipes(
  beatContentText: string,
  hasRealNumbers = false,
  preferredSimEngine?: string,
): Array<{ engine: string; text: string }> {
  const candidates = detectBeatDomainSimCandidates(beatContentText, hasRealNumbers);
  if (
    preferredSimEngine &&
    preferredSimEngine !== 'custom-svg-metaphor' &&
    SPECIALIZED_DOMAIN_RECIPE_CATALOG[preferredSimEngine] &&
    !candidates.includes(preferredSimEngine)
  ) {
    candidates.unshift(preferredSimEngine);
  }
  const out: Array<{ engine: string; text: string }> = [];
  for (const engine of candidates) {
    const text = SPECIALIZED_DOMAIN_RECIPE_CATALOG[engine];
    if (text) out.push({ engine, text });
  }
  return out;
}

/**
 * Just-In-Time Micro-Recipe Injector (~120–190 tokens/beat, 0 static system-prompt bloat):
 * Automatically unlocks ALL 24 offline visualization libraries per beat by combining
 * beat-level specialized domain recipes + `simulationFamily` recipes, capped cleanly to Top 4 fresh picks!
 */
export function buildJustInTimeMicroRecipe(
  varietyPlan: BeatVarietyPlan | undefined,
  channelDna: ChannelDnaSpec,
  beatContentText: string,
): string {
  const family = varietyPlan?.simulationFamily;
  if (!family) return '';
  const forbidTech = Boolean(channelDna.forbidTechBoxes);
  const hasRealNumbers =
    /(?:^|[^\p{L}\p{N}])\d+(?:[.,]\d+)?\s*(?:%|triệu|tỷ|nghìn|ngàn|ms|giây|s|usd|vnd|vnđ|đồng|lần|x|cấp|dòng)(?=$|[^\p{L}\p{N}])/iu.test(
      beatContentText,
    );

  const isArchOrSpatial =
    /kiến trúc|quy hoạch|công trình|sa bàn|khối nhà|khối trắng|nắng|bóng đổ|thông gió|khí động|mặt cắt|mặt đứng|kết cấu tầng|móng|sàn|cột|dầm|mái|đô thị|nội thất|cảnh quan|giao thông|dòng chảy|thủy lực/i.test(
      beatContentText,
    );

  const isPhysical3dBeat = isPhysical3dOrMechanicalBeat(beatContentText);

  const preferredEng = varietyPlan.preferredSimEngine;
  const isCustomSvgMetaphor = preferredEng === 'custom-svg-metaphor';
  const specializedDomainRecipes = matchBeatSpecializedDomainRecipes(
    beatContentText,
    hasRealNumbers,
    preferredEng,
  );
  const hasStrictDomainPrecisionRecipe = specializedDomainRecipes.some(
    (r) =>
      !r.engine.startsWith('MetaphorViz.') &&
      !r.engine.startsWith('WhiteboardViz.') &&
      !r.engine.startsWith('EChartsViz.'),
  );

  const header = isCustomSvgMetaphor
    ? `CHỈ ĐẠO SÁNG TẠO HÌNH TƯỢNG RIÊNG (\`custom-svg-metaphor\`) CHO HỌ "${varietyPlan.simulationFamilyLabelVi}": Cảnh này có biểu tượng/vật thể đời thực đặc trưng → ƯU TIÊN SỐ 1 là TỰ VẼ SÂN KHẤU \`<svg viewBox="0 0 520 340">\` + GSAP 60fps mô phỏng ĐÚNG vật thể/ẩn dụ đó trong \`.h5-sim-pane\` (LƯU Ý RUNTIME: Hệ thống ĐÃ nhúng sẵn \`gsap\` và \`MotionKit\` trong \`<head>\` → TUYỆT ĐỐI CẤM viết \`window.MotionKit = {...}\`; luôn vẽ toàn bộ khối \`<rect>\`/\`<polygon>\` nền TRƯỚC rồi mới vẽ thẻ \`<text>\` lên trên để không khối nào đè che chữ, đặt mọi thẻ nhãn/huy hiệu \`<rect>\` nằm tách rời HẲN bên ngoài vòng tròn \`<circle>\` >= 28px [CẤM vẽ \`<rect>\` cắt đè lên viền hay đỉnh \`<circle>\`, núm đồng hồ dùng \`<path>\`/\`<line>\` thay vì \`<rect>\`], trong \`window.__seek(p)\` gọi \`tl.progress(Math.min(1, p * 1.45))\` để mọi tầng/nhánh hiện rõ 100% trước \`p = 0.65\`, đặt \`data-shell="${varietyPlan.stageShell}"\` trên \`.h5-stage\`; TUYỆT ĐỐI CẤM gọi \`ThreeViz.*\` hay nhồi sơ đồ hộp cứng nhắc!):`
    : isPhysical3dBeat || hasStrictDomainPrecisionRecipe
      ? `CÔNG THỨC MÔ PHỎNG KHUYÊN DÙNG CHO HỌ "${varietyPlan.simulationFamilyLabelVi}" (LƯU Ý RUNTIME: Hệ thống TỰ ĐỘNG nhúng sẵn các thư viện cục bộ vào \`<head>\` → GỌI THẲNG 1 HÀM MÔ PHỎNG DUY NHẤT CHIẾM TRỌN 100% \`.h5-sim-pane\` kèm ĐẦY ĐỦ dữ liệu thật; TUYỆT ĐỐI CẤM viết \`window.X = {...}\` hay \`const X = {...}\`, CẤM truyền mảng rỗng \`parts: []\` / \`nodes: []\` / \`layers: []\`, CẤM nhồi thêm engine thứ 2 nhỏ li ti ở đáy khung hội thoại/Lego tự dựng, đặt \`data-shell="${varietyPlan.stageShell}"\` trên \`.h5-stage\`, và gọi \`viz.setProgress(t)\` trong \`window.__seek(p)\`):`
      : `GỢI Ý SÁNG TẠO MINH HỌA CHO HỌ "${varietyPlan.simulationFamilyLabelVi}" (LƯU Ý RUNTIME & ĐẠO DIỄN: Hệ thống ĐÃ tự động nhúng sẵn \`gsap\`, \`MotionKit\`, \`WhiteboardViz\`, \`MetaphorViz\`, \`SimViz\`, \`EditorialViz\`, \`EChartsViz\`... trong \`<head>\` → TUYỆT ĐỐI CẤM tự khai báo/polyfill \`window.MotionKit = {...}\` hay \`const WhiteboardViz/MetaphorViz = {...}\`! Bạn có 2 lựa chọn ngang quyền — (A) TỰ VẼ SÂN KHẤU \`<svg viewBox="0 0 520 340">\` + GSAP ĐÚNG HÌNH TƯỢNG ĐẶC TRƯNG CỦA BÀI HỌC [VD: đồng hồ đếm ngược Pomodoro 25:00, vòng 4 chu kỳ, pin năng lượng, phễu lọc, nhiệt kế, hội thoại...] chuyển động mượt theo \`window.__seek(p)\`, HOẶC (B) gọi trực tiếp 1 engine 2D bên dưới chiếm trọn \`.h5-sim-pane\` và BẮT BUỘC truyền trực tiếp đầy đủ object dữ liệu thật vào tham số thứ 2 [CẤM gọi thiếu tham số hoặc truyền \`{}\`]; TUYỆT ĐỐI CẤM gọi \`ThreeViz.*\` vẽ trụ/động cơ 3D cơ khí cho chủ đề phi không gian, và đặt \`data-shell="${varietyPlan.stageShell}"\` trên \`.h5-stage\`):`;

  const forbiddenSet = new Set(varietyPlan.forbiddenSimEngines || []);
  if (!isPhysical3dBeat) {
    for (const mechEng of MECHANICAL_OR_3D_ENGINES) {
      forbiddenSet.add(mechEng);
    }
  }
  const scoreGeneralSemanticHit = (eng: string): number => {
    if (specializedDomainRecipes.some((s) => s.engine === eng)) return 30;
    if (eng === 'ThreeViz.whiteMassingStage' && isArchOrSpatial) return 20;
    if (eng === 'MetaphorViz.nestedLayers' && /m0|m1|m2|lồng nhau|tập con|bao hàm/i.test(beatContentText)) return 18;
    if (eng === 'MetaphorViz.anchorDrift' && /trôi nghĩa|đứt neo|lệch chuẩn|thiên lệch/i.test(beatContentText)) return 18;
    if (eng === 'MetaphorViz.gaugeMeter' && /thanh khoản|thang đo|mức độ|rủi ro|tốc độ/i.test(beatContentText)) return 18;
    if (eng === 'EChartsViz.radar' && /đa chiều|khung năng lực|đa tiêu chí|radar/i.test(beatContentText)) return 19;
    if (eng === 'EChartsViz.funnel' && /phễu|aida|chuyển đổi/i.test(beatContentText)) return 19;
    if (eng === 'EChartsViz.scatter' && /phân tán|tương quan|hồi quy/i.test(beatContentText)) return 19;
    if (eng === 'SimViz.isotypeGrid' && /dân số|mật độ|tỷ lệ|cư dân|isotype/i.test(beatContentText)) return 18;
    if (eng === 'SimViz.metroMap' && /metro|tuyến|trạm|hạ tầng/i.test(beatContentText)) return 18;
    if (eng === 'EChartsViz' && hasRealNumbers) return 16;
    return 0;
  };

  const pickFreshRecipes = (familyEntries: Array<{ engine: string; text: string }>): string => {
    const merged: Array<{ engine: string; text: string }> = [...specializedDomainRecipes];
    for (const entry of familyEntries) {
      if (!merged.some((m) => m.engine === entry.engine)) merged.push(entry);
    }
    const fresh = merged.filter((e) => !forbiddenSet.has(e.engine));
    const pool = fresh.length > 0 ? fresh : merged;
    // Promote preferredSimEngine to #1, then specialized/semantically matched recipes, capped to Top 4 for token frugality!
    const ranked = [...pool].sort((a, b) => {
      const aPref = preferredEng && a.engine === preferredEng ? 100 : 0;
      const bPref = preferredEng && b.engine === preferredEng ? 100 : 0;
      return bPref + scoreGeneralSemanticHit(b.engine) - (aPref + scoreGeneralSemanticHit(a.engine));
    });
    const topPicks = ranked.slice(0, isCustomSvgMetaphor ? 2 : 4);
    const customSvgLeadLine = isCustomSvgMetaphor
      ? '- [ƯU TIÊN SỐ 1 — TỰ VẼ SVG + GSAP ĐÚNG HÌNH TƯỢNG BÀI HỌC (`custom-svg-metaphor`)]: Dựng `<svg id="bespoke-svg" viewBox="0 0 600 340" style="width:100%;height:auto;display:block">` vẽ trực tiếp biểu tượng/vật thể đặc trưng của cảnh này (VD: mặt đồng hồ Pomodoro `cx=170,cy=170,r=105` tách hẳn cột thẻ chú thích bên phải `x=330..575` cách nhau >= 45px; Tháp Maslow 5 hình thang `<polygon>` xếp tầng với nhãn bên trong hoặc cột chú thích riêng ngoài tháp; Tảng băng 10%/90% có đường mặt nước ngang và hộp nhãn rộng `width >= 210`; Bánh đà Flywheel 4 cung tròn xoay bằng `gsap.to("#wheel", { rotation: 360, svgOrigin: "300 170" })` — TUYỆT ĐỐI KHÔNG dùng `motionPath:`, KHÔNG đặt `<path marker-end>` lộ sẵn ở `opacity:1`, KHÔNG viết `window.X = ...`, và mọi hộp `<rect>` chứa chữ tiếng Việt phải rộng `width >= 190`)!'
      : '';
    const mechSet = new Set<string>(MECHANICAL_OR_3D_ENGINES);
    const recentForbiddenForNote = Array.from(forbiddenSet).filter((e) => isPhysical3dBeat || !mechSet.has(e));
    const forbiddenNote =
      recentForbiddenForNote.length > 0
        ? `CẤM GỌI LẶP động cơ đã xuất hiện ở cảnh gần đây (${recentForbiddenForNote.slice(0, 5).join(', ')}).`
        : '';
    return [header, forbiddenNote, customSvgLeadLine, ...topPicks.map((e) => e.text)].filter(Boolean).join('\n');
  };

  switch (family) {
    case 'physical-metaphor':
      return pickFreshRecipes([
        {
          engine: 'ThreeViz.customAssembly',
          text: '- Lắp ráp cơ cấu / máy móc / động cơ không gian 3D WebGL đa hình khối (`"cylinder"` dùng `size: [radius, height]`, `"cone"` dùng `size: [radius, height]`, `"torus"` dùng `size: [ringR, tubeR]`, `"sphere"` dùng `size: [radius]`; nếu có lớp vỏ bao ngoài đặt `cutaway: true` để tự cắt mở 235° nhìn xuyên thấu trục & cánh quay bên trong!): `const viz = ThreeViz.customAssembly("#sim", { title: "...", parts: [{ id: "housing", shape: "cylinder", cutaway: true, pos: [0, 0, 0], rot: [0, 0, 1.57], size: [0.85, 2.4], color: "#94A3B8", label: "Vỏ Buồng máy" }, { id: "shaft", shape: "cylinder", pos: [0, 0, 0], rot: [0, 0, 1.57], size: [0.14, 2.6], color: "#475569", label: "Trục Quay chính" }, { id: "rotor1", shape: "torus", pos: [-0.6, 0, 0], rot: [0, 1.57, 0], size: [0.58, 0.09], color: "#059669", anim: "spin", label: "Tầng Cánh 1" }, { id: "rotor2", shape: "torus", pos: [0.5, 0, 0], rot: [0, 1.57, 0], size: [0.42, 0.08], color: "#D97706", anim: "spin", label: "Tầng Cánh 2" }] });`',
        },
        {
          engine: 'SimViz.cutawayLine',
          text: '- Mặt cắt dây chuyền cơ chế kiểu Fritz Kahn (bánh răng quay + ống dẫn + kiện hàng kích hoạt từng trạm): `const viz = SimViz.cutawayLine("#sim", { title: "...", stations: [{ label: "Trạm 1", sub: "...", machine: "gear" }, { label: "Trạm 2", sub: "...", machine: "gauge" }, { label: "Trạm 3", sub: "...", machine: "gear" }] });`',
        },
        {
          engine: 'SimViz.flowField',
          text: '- Mô phỏng trường dòng chảy / xung lực / thông gió / trường tín hiệu RK2 quanh tâm hoặc vật cản: `const viz = SimViz.flowField("#sim", { title: "...", mode: "obstacle", obstacles: [{ x: 0.44, y: 0.52, r: 0.11, label: "Tâm điểm / Vật cản" }], zones: [{ x: 0.74, y: 0.52, label: "Vùng biến đổi" }] });` (`mode: "obstacle"|"vortex"|"dipole"|"channel"`).',
        },
        {
          engine: 'MetaphorViz.balanceScale',
          text: '- Cán cân ngang giá / cân bằng 2 vế: `const viz = MetaphorViz.balanceScale("#sim", { fulcrumLabel: "Điểm tựa", tiltDeg: 0, left: { badge: "Vế 1", title: "...", color: "blue", items: ["Ý 1", "Ý 2"] }, right: { badge: "Vế 2", title: "...", color: "green", items: ["Ý 1", "Ý 2"] } });`',
        },
        {
          engine: 'MetaphorViz.prismFilter',
          text: '- Lăng kính tách luồng / sàng lọc tiêu chí: `const viz = MetaphorViz.prismFilter("#sim", { inputLabel, gates: [{ label, color }], kept: [...], rejected: [...] });`',
        },
        {
          engine: 'MetaphorViz.xrayDiff',
          text: '- Máy quét X-Ray soi chiếu sự khác biệt từng thành phần: `const viz = MetaphorViz.xrayDiff("#sim", { topLabel, topTokens: [{ text, state: "warn"|"bad"|"good" }], bottomLabel, bottomTokens: [...], verdict: { label, detail } });`',
        },
        {
          engine: 'MetaphorViz.anchorDrift',
          text: SPECIALIZED_DOMAIN_RECIPE_CATALOG['MetaphorViz.anchorDrift'],
        },
      ]);

    case 'layered-cutaway':
      return pickFreshRecipes([
        {
          engine: 'ThreeViz.cylinderCutaway',
          text: '- Mặt cắt Trụ Đồng tâm 3D WebGL mở góc 270° lộ rõ từ Lõi trong ra Áo ngoài (hình trụ tròn xoay 3D sống động — dùng cho cấu tạo nhiều lớp bảo vệ, cáp quang/ống dẫn, lõi hành tinh/tế bào, buồng đốt, kiến trúc đồng tâm): `const viz = ThreeViz.cylinderCutaway("#sim", { title: "...", orientation: "vertical", shells: [{ label: "Lõi Trung tâm", spec: "Vai trò cốt lõi", color: "#F43F5E" }, { label: "Lớp Trung gian", spec: "Điều phối / Truyền dẫn", color: "#F59E0B" }, { label: "Lớp Vỏ Ngoài", spec: "Bảo vệ / Giao tiếp", color: "#38BDF8" }] });` (`orientation: "vertical"|"horizontal"`).',
        },
        {
          engine: 'ThreeViz.explodedArch',
          text: '- Bóc tách tầng không gian 3D WebGL (tách dọc trục Z + ghim chỉ số 01..04 + thước đo kích thước 3D): `const viz = ThreeViz.explodedArch("#sim", { title: "...", lineArt: false, layers: [{ index: "01", title: "Tầng Đỉnh / Giao diện", spec: "Mô tả ngắn", color: "#38BDF8" }, { index: "02", title: "Tầng Điều hành", spec: "Mô tả ngắn", color: "#34D399" }, { index: "03", title: "Tầng Nền tảng", spec: "Mô tả ngắn", color: "#F59E0B" }] });`',
        },
        ...(isArchOrSpatial
          ? [
              {
                engine: 'ThreeViz.whiteMassingStage',
                text: '- Sa bàn Khối Trắng Kiến trúc 3D + Nghiên cứu Nắng & Bóng đổ thực 6h→18h: `const viz = ThreeViz.whiteMassingStage("#sim", { title: "...", sunStudy: true, buildings: [{ x: 0, z: 0, w: 1.4, d: 1.1, h: 2.2, label: "Khối chính", highlight: true }, ...] });`',
              },
            ]
          : []),
        {
          engine: 'SimViz.isoStack',
          text: '- Khối phân tầng 2.5D Isometric 3 sắc độ tách lớp + ghim chú thích: `const viz = SimViz.isoStack("#sim", { title: "...", layers: [{ badge: "L3", label: "Tầng trên cùng", detail: "Mô tả ngắn" }, { badge: "L2", label: "Tầng trung gian", detail: "Mô tả ngắn" }, { badge: "L1", label: "Tầng nền tảng", detail: "Mô tả ngắn" }] });`',
        },
        {
          engine: 'MetaphorViz.nestedLayers',
          text: '- Phân tầng lồng nhau (tập con M0 ⊂ M1 ⊂ M2, lớp bảo mật, phạm vi bao hàm): `const viz = MetaphorViz.nestedLayers("#sim", { title: "...", layers: [...] });`',
        },
        {
          engine: 'EditorialViz.venn',
          text: '- Sơ đồ giao thoa tập hợp: `const viz = EditorialViz.venn("#sim", { sets: [...], overlap: "..." });`',
        },
      ]);

    case 'live-flow-sankey':
      return pickFreshRecipes([
        {
          engine: 'ThreeViz.orbitalSystem',
          text: '- Hệ Cầu Hạt nhân & Vành Quỹ đạo 3D WebGL (khối cầu trung tâm phát sáng + các vành đai Torus nghiêng 3D + vệ tinh xoay quanh quỹ đạo kèm nhãn nổi — cực đẹp cho hệ sinh thái trung tâm–vệ tinh, nguyên tử, thiên văn, ngân hàng trung ương–định chế, mạng lõi–biên): `const viz = ThreeViz.orbitalSystem("#sim", { title: "...", core: { label: "Hạt nhân Trung tâm", color: "#F59E0B" }, rings: [{ label: "Vành 1", radius: 1.5, color: "#38BDF8", satellites: [{ label: "Thành phần A", color: "#38BDF8" }, { label: "Thành phần B", color: "#22D3EE" }] }, { label: "Vành 2", radius: 2.3, color: "#34D399", satellites: [{ label: "Thành phần C", color: "#34D399" }, { label: "Thành phần D", color: "#A78BFA" }] }] });`',
        },
        {
          engine: 'WhiteboardViz.sketchFlow',
          text: '- Bảng trắng Bút dạ Vẽ tay sống động kiểu Felo Whiteboard (ngòi bút vẽ từng khung phác thảo tay & mũi tên trực tiếp): `const viz = WhiteboardViz.sketchFlow("#sim", { title: "...", steps: [{ badge: "01", title: "Bước 1", sub: "Mô tả ngắn", color: "#2563EB" }, { badge: "02", title: "Bước 2", sub: "Mô tả ngắn", color: "#0D9488" }, { badge: "03", title: "Bước 3", sub: "Mô tả ngắn", color: "#D97706" }] });`',
        },
        {
          engine: 'SimViz.metroMap',
          text: '- Sơ đồ Mạng lưới Đa tuyến 45° chống đè nhãn 100%: `const viz = SimViz.metroMap("#sim", { title: "...", lines: [{ name: "Tuyến 1", stations: ["Trạm A", "Giao điểm X", "Trạm B"] }, { name: "Tuyến 2", stations: ["Trạm C", "Giao điểm X", "Trạm D"] }] });`',
        },
        {
          engine: 'MetaphorViz.entityFlow',
          text: '- Dòng lưu chuyển thực thể có biểu tượng + hạt di chuyển: `const viz = MetaphorViz.entityFlow("#sim", { title: "...", layout: "triangle", nodes: [{ id: "n1", label: "Chủ thể 1", sub: "Vai trò", icon: "bank", color: "blue" }, { id: "n2", label: "Chủ thể 2", sub: "...", icon: "users", color: "green" }, { id: "n3", label: "Chủ thể 3", icon: "globe", color: "amber" }], edges: [{ from: "n1", to: "n2", label: "Phát hành", color: "blue" }, { from: "n1", to: "n3", label: "Lưu thông", color: "amber" }] });`',
        },
        {
          engine: 'SimViz.isoDiorama',
          text: '- Đế nổi Isometric 2.5D (khối trên sa bàn + tuyến tín hiệu): `const viz = SimViz.isoDiorama("#sim", { title: "...", nodes: [{ id: "n1", label: "Khối 1", sub: "Vai trò", height: 1.5 }, { id: "n2", label: "Khối 2", sub: "...", height: 1.2 }, { id: "n3", label: "Khối 3", sub: "...", height: 1.0 }], edges: [{ from: "n1", to: "n2" }, { from: "n2", to: "n3" }] });`',
        },
        ...(forbidTech
          ? [
              {
                engine: 'FinanceViz.sankey',
                text: '- Dòng phân bổ tỷ trọng/nguồn lực Sankey: `const viz = FinanceViz.sankey("#sim", { title: "...", sourceName: "Tổng nguồn", unit: "%", flows: [{ to: "Nhánh 1", value: 60, color: "#0284C7" }, { to: "Nhánh 2", value: 40, color: "#059669" }] });`',
              },
            ]
          : []),
      ]);

    case 'metric-chart-gauge':
      return pickFreshRecipes([
        {
          engine: 'ThreeViz.surfacePlot3D',
          text: '- Mặt cong Địa hình & Tối ưu 3D WebGL `z = f(x, y)` (lưới bề mặt cong 3D chuyển sắc độ cao + hạt cầu đỏ di chuyển tìm cực trị — tuyệt đẹp cho bài toán tối ưu hóa, hàm mục tiêu, trường sóng giao thoa, tương quan 2 biến): `const viz = ThreeViz.surfacePlot3D("#sim", { title: "...", mode: "peak", xLabel: "Biến X", yLabel: "Biến Y", optimumLabel: "Điểm Tối ưu" });` (`mode: "peak"|"valley"|"saddle"|"wave"`).',
        },
        {
          engine: 'SimViz.agentSim',
          text: '- Mô phỏng Đám đông Tác tử → Tự xếp thành Biểu đồ cột + đường diễn biến ("Agents into Chart"): `const viz = SimViz.agentSim("#sim", { title: "...", groups: [{ label: "Nhóm A", startPct: 68, endPct: 32 }, { label: "Nhóm B", startPct: 32, endPct: 68 }] });`',
        },
        {
          engine: 'MetaphorViz.gaugeMeter',
          text: '- Đồng hồ thang đo định tính (an toàn 100% ở `strict-source` kể cả khi không có số cụ thể): `const viz = MetaphorViz.gaugeMeter("#sim", { title: "...", startValue: 18, endValue: 86, startLabel: "...", endLabel: "...", statusText: "...", zones: [...] });`',
        },
        {
          engine: 'EChartsViz.radar',
          text: SPECIALIZED_DOMAIN_RECIPE_CATALOG['EChartsViz.radar'],
        },
        {
          engine: 'EChartsViz.funnel',
          text: SPECIALIZED_DOMAIN_RECIPE_CATALOG['EChartsViz.funnel'],
        },
        ...(hasRealNumbers
          ? [
              {
                engine: 'EChartsViz.scatter',
                text: SPECIALIZED_DOMAIN_RECIPE_CATALOG['EChartsViz.scatter'],
              },
              {
                engine: 'EChartsViz',
                text: '- Tài liệu cảnh này có số liệu thật → dùng `EChartsViz.bar("#sim", { title, labels: [...], values: [...] })` hoặc `EChartsViz.line` / `EChartsViz.gauge` / `EChartsViz.pie` / `ChartViz.waterfall` (luôn dùng đúng 100% số liệu gốc!).',
              },
            ]
          : []),
        {
          engine: 'SimViz.isotypeGrid',
          text: '- Lưới đếm trực quan Isotype (`icon: "person"|"coin"|"cube"`): `const viz = SimViz.isotypeGrid("#sim", { title: "...", icon: "person", groups: [{ label: "Nhóm 1", count: 12, unit: "đơn vị", note: "..." }, { label: "Nhóm 2", count: 6, unit: "đơn vị", note: "..." }] });`',
        },
      ]);

    case 'dramatic-split-contrast':
      return pickFreshRecipes([
        {
          engine: 'MetaphorViz.splitArena',
          text: '- Sân khấu đối chiếu 2 vế Trái ↔ Phải có biểu tượng minh họa riêng + chuyển đổi trung tâm (tự xếp gọn dọc trên 9:16): `const viz = MetaphorViz.splitArena("#sim", { centerLabel: "↔", left: { badge: "Nhóm 1", title: "...", icon: "bank", color: "blue", metric: "Đặc điểm nổi bật", points: ["Ý 1", "Ý 2", "Ý 3"] }, right: { badge: "Nhóm 2", title: "...", icon: "wallet", color: "green", metric: "Đặc điểm nổi bật", points: ["Ý 1", "Ý 2", "Ý 3"] } });`',
        },
        {
          engine: 'MetaphorViz.balanceScale',
          text: '- Cán cân thăng bằng / đánh đổi 2 vế trực quan: `const viz = MetaphorViz.balanceScale("#sim", { fulcrumLabel: "Điểm cân bằng", tiltDeg: -6, left: { badge: "Vế A", title: "...", color: "amber", items: ["Ý 1", "Ý 2"] }, right: { badge: "Vế B", title: "...", color: "green", items: ["Ý 1", "Ý 2"] } });`',
        },
        {
          engine: 'MetaphorViz.xrayDiff',
          text: '- Máy quét X-Ray soi chiếu sự khác biệt Trước ↔ Sau / Sai ↔ Chuẩn: `const viz = MetaphorViz.xrayDiff("#sim", { windowTitle: "ĐỐI CHIẾU TRỰC QUAN", topLabel: "Cách cũ / Lỗi sai", topTokens: [{ text: "...", state: "bad" }, { text: "...", state: "normal" }], bottomLabel: "Chuẩn tối ưu", bottomTokens: [{ text: "...", state: "good" }], verdict: { label: "Kết luận", detail: "...", tone: "green" } });`',
        },
        {
          engine: 'EditorialViz.venn',
          text: '- Sơ đồ giao thoa & đối chiếu 2 tập hợp Venn: `const viz = EditorialViz.venn("#sim", { title: "...", sets: [{ label: "Vế A", items: ["Ý riêng 1", "Ý riêng 2"], color: "#0284C7" }, { label: "Vế B", items: ["Ý riêng 1", "Ý riêng 2"], color: "#059669" }], overlap: "Điểm chung cốt lõi" });`',
        },
        {
          engine: 'SimViz.agentSim',
          text: '- Mô phỏng chuyển dịch đám đông tác tử giữa 2 trạng thái/nhóm: `const viz = SimViz.agentSim("#sim", { title: "...", groups: [{ label: "Trạng thái A", startPct: 72, endPct: 24 }, { label: "Trạng thái B", startPct: 28, endPct: 76 }] });`',
        },
      ]);

    case 'causal-timeline':
      return pickFreshRecipes([
        {
          engine: 'ThreeViz.helixStructure',
          text: '- Chuỗi Xoắn kép 3D WebGL hai nhánh song hành & thanh liên kết ngang (`ThreeViz.helixStructure` — tuyệt đẹp cho cấu trúc ADN/phân tử, sự song hành tiến hóa 2 chiều như Phần cứng–Phần mềm, Bảo mật–Hiệu năng, Cung–Cầu): `const viz = ThreeViz.helixStructure("#sim", { title: "...", strandA: { label: "Nhánh 1", color: "#38BDF8" }, strandB: { label: "Nhánh 2", color: "#34D399" }, rungs: [{ label: "Mốc liên kết 1", color: "#F59E0B" }, { label: "Mốc liên kết 2", color: "#A78BFA" }, { label: "Mốc liên kết 3", color: "#F43F5E" }] });`',
        },
        {
          engine: 'EditorialViz.timeline',
          text: '- Trục tiến hóa / Chuỗi mốc sự kiện ngang có đèn chạy: `const viz = EditorialViz.timeline("#sim", { title: "...", events: [{ year: "Giai đoạn 1", title: "...", desc: "Ngắn gọn" }, { year: "Giai đoạn 2", title: "...", desc: "..." }, { year: "Giai đoạn 3", title: "...", desc: "..." }] });`',
        },
        {
          engine: 'WhiteboardViz.conceptPin',
          text: '- Bảng trắng Ghim tâm điểm & bút dạ vẽ nhánh tư duy tay kiểu Felo: `const viz = WhiteboardViz.conceptPin("#sim", { center: { badge: "TRỌNG TÂM", title: "..." }, branches: [{ title: "Nhánh 1", sub: "..." }, { title: "Nhánh 2", sub: "..." }, { title: "Nhánh 3", sub: "..." }] });`',
        },
        {
          engine: 'MetaphorViz.documentErosion',
          text: '- Chuỗi biến đổi trạng thái qua từng chặng: `const viz = MetaphorViz.documentErosion("#sim", { stages: [{ badge, title, color, lines: [{ text, state: "keep"|"warn"|"drop" }], callout }] });`',
        },
      ]);

    case 'interactive-workbench':
      if (preferredEng === 'AlgoViz.arraySort') {
        return pickFreshRecipes([
          {
            engine: 'AlgoViz.arraySort',
            text: '- Mô phỏng trực quan từng bước so sánh cặp kề & hoán đổi sắp xếp mảng (tự động sinh đầy đủ các bước so sánh, hoán đổi & khóa màu xanh phần tử đúng vị trí — GỌI THẲNG `AlgoViz.arraySort`, CẤM tự gõ `<g transform="translate(...)">` + GSAP `{ x }` gây lệch chồng cột!): `const viz = AlgoViz.arraySort("#sim", { title: "...", values: [52, 28, 76, 42, 19, 64] });`',
          },
        ]);
      }
      if (!forbidTech && /sql|code|select|insert|update|delete|begin tran|grant|revoke|thuật toán|hàm|biến/i.test(beatContentText)) {
        return pickFreshRecipes([
          {
            engine: 'AlgoViz.codeStepper',
            text: '- Cửa sổ chạy từng dòng mã lệnh kèm bảng theo dõi trạng thái biến sống: `const viz = AlgoViz.codeStepper("#sim", { title: "algorithm.py", lines: ["..."], steps: [{ line: 0, vars: { low: 0, high: 6 }, note: "Bước 1" }] });`',
          },
          {
            engine: 'MotionKit.codeWalkthrough',
            text: '- Mô phỏng chạy từng dòng lệnh + biến đổi bảng dữ liệu trực tiếp (chỉ dùng đúng cú pháp trong tài liệu): `MotionKit.codeWalkthrough(tl, "#code-sim", { filename: "query.sql", lang: "sql", lines: ["..."], steps: [{ lines: [1], label: "Bước 1", tone: "cyan", at: 0.12 }] });` kết hợp `MotionKit.tableSim(tl, "#tbl-sim", { title, columns, rows, ops: [...] })`.',
          },
        ]);
      }
      if (hasRealNumbers && /tài khoản chữ t|hạch toán|bút toán|nợ|có|bảng cân đối/i.test(beatContentText)) {
        return pickFreshRecipes([
          {
            engine: 'FinanceViz.tAccountLedger',
            text: '- Mô phỏng Tài khoản chữ T kế toán tự cân đối ∑ Nợ = ∑ Có (CHỈ dùng khi tài liệu có số tiền cụ thể; BẮT BUỘC điền đầy đủ mảng `accounts`, CẤM truyền `accounts: []`!): `const viz = FinanceViz.tAccountLedger("#sim", { title: "...", unit: " tỷ", accounts: [{ code: "TK 1", name: "Tiền gửi", debits: [{ label: "Tăng", amount: 100 }], credits: [] }, { code: "TK 2", name: "Lưu thông", debits: [], credits: [{ label: "Phát hành", amount: 100 }] }] });`.',
          },
        ]);
      }
      if (!hasRealNumbers && /nghĩa vụ nợ|tài sản|nợ phải trả|bảng cân đối|tài khoản/i.test(beatContentText)) {
        return [
          header,
          '- Tài liệu cảnh này giảng bản chất định tính (KHÔNG có số tiền hạch toán cụ thể) → TUYỆT ĐỐI KHÔNG gọi `FinanceViz.tAccountLedger` với `accounts: []`! Hãy dùng `MetaphorViz.splitArena("#sim", { centerLabel: "↔", left: { badge: "TÀI SẢN", title: "...", icon: "wallet", color: "green", points: [...] }, right: { badge: "NỢ PHẢI TRẢ", title: "...", icon: "bank", color: "blue", points: [...] } })` hoặc `MetaphorViz.balanceScale` để đối chiếu rõ 2 vế mà không bịa số!',
        ].join('\n');
      }
      return pickFreshRecipes([
        {
          engine: 'WhiteboardViz.sketchFlow',
          text: '- Bảng trắng Bút dạ vẽ tay từng bước thực hành sống động kiểu Felo: `const viz = WhiteboardViz.sketchFlow("#sim", { title: "...", steps: [{ badge: "01", title: "Bước 1", sub: "Mô tả ngắn", color: "#2563EB" }, { badge: "02", title: "Bước 2", sub: "Mô tả ngắn", color: "#0D9488" }, { badge: "03", title: "Bước 3", sub: "Mô tả ngắn", color: "#D97706" }] });`',
        },
        {
          engine: 'MetaphorViz.prismFilter',
          text: '- Lăng kính sàng lọc / xử lý đầu vào qua các cổng tiêu chí: `const viz = MetaphorViz.prismFilter("#sim", { inputLabel: "Đầu vào", gates: [{ label: "Tiêu chí 1", color: "blue" }, { label: "Tiêu chí 2", color: "amber" }], kept: ["Đạt chuẩn 1", "Đạt chuẩn 2"], rejected: ["Bị loại bỏ"] });`',
        },
        {
          engine: 'MetaphorViz.documentErosion',
          text: '- Chuỗi biến đổi trạng thái qua từng chặng thực hành: `const viz = MetaphorViz.documentErosion("#sim", { stages: [{ badge: "Chặng 1", title: "...", color: "blue", lines: [{ text: "...", state: "keep" }] }, { badge: "Chặng 2", title: "...", color: "green", lines: [{ text: "...", state: "keep" }] }] });`',
        },
        {
          engine: 'MetaphorViz.entityFlow',
          text: '- Mô phỏng tình huống nghiệp vụ từng bước sống động bằng `MetaphorViz.entityFlow("#sim", { layout: "horizontal", nodes: [...], edges: [...] })` (kèm hạt/đồng xu di chuyển theo đúng thứ tự bước 1 → bước 2 → bước 3) kết hợp cột `.h5-notes-pane` giải thích kết quả từng nhịp.',
        },
      ]);

    case 'editorial-hero-poster':
      return [
        header,
        '- Dựng lưới 2–3 trụ cột học thuật thoáng rộng (KHÔNG đóng hộp card viền nặng, KHÔNG vẽ sơ đồ 3 hộp nối mũi tên!): mỗi trụ cột có 1 biểu tượng vector (`DomainIcons.mount("#ic1", "bank", { size: 30 })` hoặc SVG nhỏ sắc nét) + gạch màu nhấn trên đầu + tiêu đề đậm + 1 dòng giải thích <= 10 từ, gắn `const ch = MetaphorViz.choreograph(".h5-stage", [{ at: 0.15, end: 0.42, target: "#col1", mode: "ring" }, { at: 0.44, end: 0.72, target: "#col2", mode: "ring" }])` gọi `ch.setProgress(t)` trong `window.__seek(p)`.',
      ].join('\n');

    default:
      return '';
  }
}

export function buildH5UserPrompt(input: GenerateH5Input): string {
  const labelsHint =
    input.beat.diagramLabels && input.beat.diagramLabels.length > 0
      ? `Từ khóa / ý chính cần làm nổi bật: ${input.beat.diagramLabels.join(' | ')}`
      : '';

  const groundingDirective = buildH5GroundingDirective({
    mode: input.groundingMode,
    sourceRef: input.beat.sourceRef,
    sourceAnchor: input.beat.sourceAnchor,
    sourceExcerpt: input.sourceExcerpt ?? input.beat.sourceExcerpt,
  });

  if (input.h5Mode === 'opening-intro') {
    const introSpec = buildOpeningIntroDirective({
      domain: input.domain,
      projectTitle: input.projectTitle,
      beat: input.beat,
      teacherStyleNote: input.customInstruction,
    });
    return [
      formatPromptDisciplineContext(input.domain, introSpec.dna),
      `Tiêu đề bài giảng (PHẢI hiển thị chính xác 100%): ${input.projectTitle}`,
      `Lời dẫn mở đầu: "${input.beat.narration}"`,
      labelsHint,
      groundingDirective,
      introSpec.directiveVi,
    ]
      .filter(Boolean)
      .join('\n');
  }

  // ONLY treat the actual FINAL beat as the closing outro bridge when totalBeats is known
  // AND never override an explicit technical 3D / code / circuit / math simulation beat unless its title actually signals a closing summary!
  const hasClosingTitleKeyword =
    /tổng kết|kết luận|cầu nối|tập tiếp theo|tập sau|kêu gọi hành động|ghi nhớ cốt lõi|takeaway|outro|summary/i.test(
      input.beat.title || '',
    );
  const isExplicitTechnicalSimBeat =
    input.beat.sceneKind === 'simulation-3d' ||
    input.beat.sceneKind === 'simulation-math' ||
    input.beat.sceneKind === 'algo-code' ||
    input.beat.sceneKind === 'circuit-physics' ||
    input.beat.sceneKind === 'chem-molecule' ||
    input.beat.sceneKind === 'biomed-anatomy';
  const isClosingScene = isExplicitTechnicalSimBeat
    ? hasClosingTitleKeyword
    : input.totalBeats && input.totalBeats >= 3
      ? input.beatIndex === input.totalBeats - 1
      : hasClosingTitleKeyword;

  if (isClosingScene) {
    const closingSpec = buildClosingOutroDirective({
      domain: input.domain,
      projectTitle: input.projectTitle,
      beat: input.beat,
      nextSeriesEpisode: input.nextSeriesEpisode,
    });
    return [
      formatPromptDisciplineContext(input.domain, closingSpec.dna),
      `Chủ đề video: ${input.projectTitle}`,
      `Cảnh kết thúc #${(input.beatIndex ?? 0) + 1}${input.totalBeats ? `/${input.totalBeats}` : ''}: ${input.beat.title}`,
      `Lời kết bài giảng: "${input.beat.narration}"`,
      labelsHint,
      groundingDirective,
      closingSpec.directiveVi,
      input.customInstruction?.trim()
        ? `Yêu cầu bổ sung của giáo viên (ƯU TIÊN CAO NHẤT): ${input.customInstruction.trim()}`
        : '',
    ]
      .filter(Boolean)
      .join('\n');
  }

  const beatContentHint = `${input.beat.title || ''} ${input.beat.narration || ''} ${(input.beat.diagramLabels || []).join(' ')} ${input.sourceExcerpt ?? ''}`;
  const resolvedDna = resolveChannelDna(input.domain, input.projectTitle, beatContentHint);

  const beatPos =
    input.beatIndex !== undefined && input.totalBeats
      ? `Cảnh ${input.beatIndex + 1}/${input.totalBeats}`
      : 'Cảnh nội dung';

  // Episode-wide Visual Art Director choreography: gives THIS beat a unique visual staging
  // and concrete memory of what preceding beats already rendered so NO two scenes look repetitive!
  const rhythmDirective = input.varietyPlan?.varietyPromptVi
    ? `${beatPos} — ${input.varietyPlan.varietyPromptVi}`
    : `${beatPos}: Hãy tự do sáng tạo cách thể hiện trực quan, hình minh họa và bố cục ĐỘC ĐÁO phù hợp nhất với đúng nội dung bài giảng ở cảnh này (tránh lặp lại kiểu bố cục của cảnh liền trước và tuyệt đối không ép vào khuôn mẫu có sẵn).`;

  const isExplicitDomain =
    Boolean(input.domain?.trim()) &&
    input.domain.trim().toLowerCase() !== 'auto' &&
    !input.domain.trim().toLowerCase().includes('tự động') &&
    input.domain.trim().toLowerCase() !== 'giáo dục & khoa học';

  return [
    isExplicitDomain
      ? `Lĩnh vực tham khảo: ${input.domain}`
      : 'Ngữ cảnh bài giảng: Tự nhận diện linh hoạt 100% theo đúng chủ đề video bên dưới (TUYỆT ĐỐI KHÔNG gán nhãn chuyên ngành khác lên tiêu đề phụ/kicker!)',
    `Chủ đề video: ${input.projectTitle}`,
    `Cảnh #${(input.beatIndex ?? 0) + 1}${input.totalBeats ? `/${input.totalBeats}` : ''}: ${input.beat.title}`,
    `Lời thuyết minh của cảnh này (minh họa trực quan ĐÚNG 100% nội dung này): "${input.beat.narration}"`,
    labelsHint,
    groundingDirective,
    rhythmDirective,
    'NGUYÊN TẮC THIẾT KẾ CONTENT-FIRST (TEMPLATE CHỈ LÀ CÁCH THỂ HIỆN — TUYỆT ĐỐI KHÔNG ÉP KHUÔN NGÀNH KHÁC):',
    '- Toàn bộ đối tượng đồ họa, sơ đồ, ví dụ, cửa sổ code/quy trình/biểu đồ PHẢI sinh ra tự nhiên từ ĐÚNG nội dung lời thuyết minh & trích đoạn tài liệu của cảnh này.',
    '- Hệ class sân khấu điện ảnh `StageKit` (`.st-canvas`, `.st-caption`, `.st-hero-grid`, `.st-triptych`, `.st-arena`, `.st-timeline`, `.st-takeaway`, `.st-note`) đã nạp sẵn trong `@layer studio-stagekit` cho cả `16:9` & `9:16` — hãy dùng đúng `data-archetype` được giao (đặc biệt trên `frameless-canvas` TUYỆT ĐỐI KHÔNG bọc hộp trắng `.h5-sim-pane` và KHÔNG thêm cột 3 gạch `.h5-notes-pane`!).',
    '- ƯU TIÊN DÙNG THẲNG bộ máy mô phỏng có sẵn (`SimViz`, `ThreeViz`, `WhiteboardViz`, `MetaphorViz`, `EChartsViz`, `EditorialViz`, `MathViz`, `SketchViz`, `FinanceViz`, `CivilViz`, `ChartViz`, `MotionKit`) theo đúng Công thức Khuyên dùng phía trên (đã được hệ thống nhúng sẵn 100% trên `window` trong `<head>` — gọi thẳng tên hàm, KHÔNG viết `if (!window.X)` / `window.X = window.X || {...}`, và KHÔNG vẽ tay `<path stroke-dasharray="200">` cố định!).',
    input.referenceImageName
      ? `Ảnh gốc giáo viên đã tải lên đính kèm: "${input.referenceImageName}" — hãy phân tích ảnh và chuyển hóa thành minh họa trực quan sinh động.`
      : '',
    input.customInstruction?.trim()
      ? `Yêu cầu bổ sung của giáo viên (ƯU TIÊN CAO NHẤT): ${input.customInstruction.trim()}`
      : 'Thiết kế gọn thoáng, giàu tương phản, nét vẽ/thẻ trượt hiện mượt theo GSAP 60fps, nhãn tiếng Việt chuẩn chính tả và vừa khít khung.',
  ]
    .filter(Boolean)
    .join('\n');
}

function computeUsage(
  settings: StudioProviderSettings,
  inputTokens: number,
  outputTokens: number,
  note: string,
  opts?: { cachedInputTokens?: number; thinkingTokens?: number; stage?: TokenUsageRecord['stage'] },
): TokenUsageRecord {
  return buildTokenUsageRecord({
    settings,
    inputTokens,
    outputTokens,
    cachedInputTokens: opts?.cachedInputTokens,
    thinkingTokens: opts?.thinkingTokens,
    stage: opts?.stage ?? 'h5',
    note,
  });
}

export interface SmartVlmGateInput {
  providerId: string;
  h5Mode?: 'standard' | 'opening-intro';
  html: string;
  hasGraphicalElements: boolean;
  technicalOk: boolean;
  groundingOk: boolean;
  varietyOk: boolean;
  browserOk: boolean;
  motionDeltaPct?: number;
  envFlag?: string;
}

/**
 * Smart Conditional VLM Gate (saves 55–75% Vision API calls & ~15–25s per lecture with 0 quality loss!):
 * Skips redundant cloud Gemini Vision calls ONLY when:
 *  1. The scene invokes a battle-tested deterministic offline engine (`SimViz`, `ThreeViz`, `MetaphorViz`, `EChartsViz`, `WhiteboardViz`, `CivilViz`, etc.)
 *  2. It does NOT also contain a large hand-drawn custom `<svg>` (> 10 raw SVG shapes)
 *  3. Local Chromium `16:9` + `9:16` pixel geometry (`browserOk`), `groundingOk`, `varietyOk`, and active motion (`motionDeltaPct >= 0.4%`) ALL passed!
 * Hand-crafted custom `<svg>` / CSS scenes or low-motion scenes STILL undergo full 2x2 Filmstrip VLM inspection.
 */
export function shouldRunVlmScreenshotAudit(params: SmartVlmGateInput): boolean {
  const flag = params.envFlag ?? process.env.H5_VLM_AUDIT;
  if (flag === '0') return false;
  if (params.providerId !== 'gemini') return false;
  if (params.h5Mode === 'opening-intro') return false;
  if (!params.hasGraphicalElements || !params.technicalOk || !params.groundingOk || !params.browserOk) {
    return false;
  }
  if (flag === 'always') return true;

  const usedEngines = extractUsedSimEngines(params.html);
  if (usedEngines.length === 0) {
    // Pure hand-authored SVG / HTML CSS diagram -> run VLM Vision audit to catch subtle misaligned arrows/shapes
    return true;
  }

  // Count raw author-written SVG primitives in HTML source (pre-runtime, before offline engines mount their own DOM)
  const rawSvgShapes = (params.html.match(/<(?:path|line|polyline|polygon|circle|ellipse|rect)\b/gi) || []).length;
  if (rawSvgShapes > 10) {
    // Hybrid scene combining an engine + significant custom hand-drawn SVG -> run VLM audit
    return true;
  }

  // If animation appears frozen/static (< 0.4% pixel delta across 4 keyframes), run VLM audit
  if (typeof params.motionDeltaPct === 'number' && params.motionDeltaPct < 0.4) {
    return true;
  }

  // If variety compliance failed (will already retry anyway), skip wasting VLM tokens on the rejected draft!
  if (!params.varietyOk) {
    return false;
  }

  // Clean deterministic offline-engine scene verified 0-error in Chromium 16:9 & 9:16 with real motion -> 0 VLM tokens needed!
  return false;
}

/**
 * Zero-token pre-save H5 Quality Gate (< 2ms):
 * Catches JS syntax errors, truncated scripts, empty visual shells, and broken engine mocks
 * BEFORE bad HTML is ever saved to PostgreSQL (triggering automatic wave retry!).
 */
export function auditH5SceneQuality(html: string): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!html || html.length < 180) {
    errors.push('HTML quá ngắn hoặc bị cắt cụt');
    return { ok: false, errors };
  }
  if (!/window\.__seek\s*=/.test(html)) {
    errors.push('Thiếu hàm đồng bộ window.__seek(progress)');
  }
  const hasStructuredCssLayout =
    /\bh5-stage\b/i.test(html) &&
    /display\s*:\s*(?:grid|flex)/i.test(html) &&
    (html.match(/<(?:div|section|article|table|pre|figure|svg|canvas)\b/gi)?.length ?? 0) >= 4;
  if (
    !hasStructuredCssLayout &&
    !VENDOR_GLOBAL_RE.test(html) &&
    !/<svg\b|<canvas\b|\bh5-card\b|\bh5-grid-[23]\b|\bh5-split\b|\bswatch-grid\b|\bvs-split\b|\bvs-grid\b|\btb-wrap\b|\bdsl-step-card\b|\bsp-wrap\b|\bvocab-card\b|\blang-chat\b|\blang-lego-row\b|\bhanzi-grid\b|\bt-account\b|\becon-kpi-grid\b|\becon-matrix\b|\becon-ledger\b|\bitinerary-strip\b|\beditorial-quote\b/i.test(
      html,
    )
  ) {
    errors.push('Thiếu thành phần đồ họa (<svg>, <canvas>, thư viện mô phỏng offline hoặc bố cục thẻ H5)');
  }
  // Parse every inline <script> block to catch SyntaxError before saving
  const scriptRe = /<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  let scriptCount = 0;
  while ((m = scriptRe.exec(html)) !== null) {
    const body = (m[1] ?? '').trim();
    if (!body) continue;
    scriptCount += 1;
    try {
      // eslint-disable-next-line no-new-func
      new Function(body);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`Lỗi cú pháp JS trong <script #${scriptCount}>: ${msg}`);
    }
  }
  if (scriptCount === 0) {
    errors.push('Thiếu thẻ <script> điều khiển hoạt hình');
  }
  // Reject scenes that overwrite our battle-tested local engines with broken const/let/var/window mocks
  // (Strip JS/HTML comments first so harmless `// Không viết const MathViz = {}` comments never trigger false rejections!)
  const htmlCodeOnlyForMockCheck = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1');
  const mockDeclMatch = htmlCodeOnlyForMockCheck.match(VENDOR_MOCKUP_DECL_RE);
  const mockWinMatch = htmlCodeOnlyForMockCheck.match(VENDOR_MOCKUP_WINDOW_RE);
  if (mockDeclMatch || mockWinMatch) {
    const snippet = (mockDeclMatch?.[0] || mockWinMatch?.[0] || '').replace(/\s+/g, ' ').slice(0, 60);
    errors.push(`AI tự khai báo đè/mockup thư viện cục bộ (${snippet}) — CẤM viết polyfill giả \`window.X || {...}\`, phải gọi trực tiếp engine có sẵn kèm đủ tham số dữ liệu!`);
  }
  // Reject bare or empty-config *Viz calls (e.g. `EChartsViz.gauge("#viz")` or `ThreeViz.customAssembly("#sim", {})`)
  if (/\b(?:EChartsViz|MetaphorViz|ThreeViz|SimViz|WhiteboardViz|EditorialViz|ChartViz|FlowLayout)\.\w+\s*\(\s*['"][^'"]+['"]\s*(?:,\s*\{\s*\}\s*)?\)/.test(htmlCodeOnlyForMockCheck)) {
    errors.push('Lỗi gọi thư viện mô phỏng thiếu tham số hoặc truyền object rỗng `{}` (làm khung mô phỏng trống trơn!) — BẮT BUỘC truyền đầy đủ dữ liệu thực tế của bài học!');
  }
  // Reject deceptive empty-array payloads (e.g. `ThreeViz.customAssembly("#sim", { title: "...", parts: [] })` or `nodes: []` / `layers: []`)
  // that render a dead blank 3D grid or empty diagram canvas!
  if (
    /\b(?:ThreeViz|SimViz|MetaphorViz|WhiteboardViz|EditorialViz|PhysicsViz|ChemViz|BioMedViz|CivilViz|ProjectViz|FinanceViz|GeoViz|HospitalityViz|HanziViz|DesignViz|InteriorViz|WaveViz|AlgoViz|EChartsViz|ChartViz|FlowLayout)\.\w+\s*\([\s\S]{0,480}?\b(?:parts|layers|nodes|steps|stations|shells|rings|groups|events|flows|tasks|signals|tokens|values|items|pairs|vectors|channels|tables|stages|points|axes|indicators|linkedItems|driftingItems)\s*:\s*\[\s*\]/.test(
      htmlCodeOnlyForMockCheck,
    )
  ) {
    errors.push(
      'Lỗi truyền mảng dữ liệu rỗng (`parts: []` / `nodes: []` / `tables: []` / `stages: []` / `points: []`) vào hàm mô phỏng làm sơ đồ trống trơn không chạy! BẮT BUỘC điền đầy đủ các phần tử dữ liệu thật vào mảng!',
    );
  }
  // Reject cramming a *Viz engine into a tiny < 150px sub-strip (e.g. squeezing MetaphorViz.entityFlow into a 55px footer below a Messenger chat UI!)
  const vizMountMatch = html.match(/\b(?:MetaphorViz|SimViz|ThreeViz|WhiteboardViz|EChartsViz|EditorialViz)\.\w+\s*\(\s*['"]#([A-Za-z0-9_-]+)['"]/);
  if (vizMountMatch) {
    const mountId = vizMountMatch[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const tinyCssRe = new RegExp(`#${mountId}\\s*\\{[^}]*\\b(?:max-)?height\\s*:\\s*(?:[1-9]\\d|1[0-4]\\d)px\\b`, 'i');
    const tinyInlineRe = new RegExp(`id=["']${mountId}["'][^>]*style=["'][^"']*\\b(?:max-)?height\\s*:\\s*(?:[1-9]\\d|1[0-4]\\d)px\\b`, 'i');
    if (tinyCssRe.test(html) || tinyInlineRe.test(html)) {
      errors.push(
        `Lỗi bóp nghẹt khung mô phỏng \`#${vizMountMatch[1]}\` chiều cao < 150px làm chữ và sơ đồ biến thành li ti không đọc được! Mỗi \`.h5-sim-pane\` CHỈ đặt 1 mô phỏng chủ đạo duy nhất với chiều cao >= 260px (không nhồi thêm sơ đồ phụ ở đáy khung chat/thẻ!).`,
      );
    }
  }
  // Reject MetaphorViz.xrayDiff missing both topTokens & bottomTokens (renders two blank white bars!)
  if (
    /\bMetaphorViz\.xrayDiff\s*\(/.test(htmlCodeOnlyForMockCheck) &&
    !/\b(?:topTokens|bottomTokens|topText|bottomText|before|after|oldText|newText)\s*:/.test(htmlCodeOnlyForMockCheck)
  ) {
    errors.push(
      'Lỗi gọi MetaphorViz.xrayDiff thiếu dữ liệu `topTokens: [{ text, state: "bad"|"normal" }]` và `bottomTokens: [{ text, state: "good"|"normal" }]` (làm 2 ô đối chiếu X-Ray trống trơn!) — BẮT BUỘC truyền đầy đủ nội dung văn bản đối chiếu Trước và Sau!',
    );
  }
  // Reject FinanceViz.tAccountLedger with missing/empty `accounts` (e.g. `accounts: []` or wrong keys like `leftRows`/`rightRows` — silently leaks retail demo TK 112/511/156!)
  if (
    /\bFinanceViz\.tAccountLedger\s*\(/.test(html) &&
    !/\bFinanceViz\.tAccountLedger\s*\([\s\S]{0,600}\baccounts\s*:\s*\[\s*\{/.test(html)
  ) {
    errors.push('Lỗi gọi FinanceViz.tAccountLedger thiếu mảng `accounts: [{ code, name, debits: [...], credits: [...] }]` hợp lệ (sẽ lộ số liệu demo bán hàng TK 112/511/156 không thuộc bài học!) — hãy truyền đúng schema `accounts` hoặc dùng MetaphorViz.splitArena / balanceScale cho khái niệm định tính!');
  }
  // Reject FlowLayout.erdDiagram without explicit `tables` (silently leaks demo USERS / ORDERS / ORDER_ITEMS tables!)
  if (
    /\bFlowLayout\.erdDiagram\s*\(/.test(html) &&
    (!/\btables\s*:/.test(html) || /\btables\s*:\s*\[\s*\]/.test(html))
  ) {
    errors.push(
      'Lỗi gọi FlowLayout.erdDiagram thiếu mảng `tables: [{ id, name, cols: [{ name, type, key: "PK"|"FK" }] }]` (sẽ lộ bảng mẫu USERS/ORDERS không thuộc bài giảng!) — BẮT BUỘC truyền đúng các bảng dữ liệu của bài học!',
    );
  }
  // Reject EChartsViz.radar / funnel / scatter missing their required data keys (prevents generic "Trục 1..4" fallback or blank canvas!)
  if (
    /\bEChartsViz\.radar\s*\(/.test(html) &&
    (!/\b(?:axes|indicators)\s*:/.test(html) || /\b(?:axes|indicators)\s*:\s*\[\s*\]/.test(html))
  ) {
    errors.push(
      'Lỗi gọi EChartsViz.radar thiếu mảng `axes: [{ name, value, max }]` (sẽ lộ nhãn mẫu "Trục 1..4") — BẮT BUỘC truyền đủ tên các trục đánh giá của bài học!',
    );
  }
  if (
    /\bEChartsViz\.funnel\s*\(/.test(html) &&
    (!/\b(?:stages|items)\s*:/.test(html) || /\b(?:stages|items)\s*:\s*\[\s*\]/.test(html))
  ) {
    errors.push(
      'Lỗi gọi EChartsViz.funnel thiếu mảng `stages: [{ label, value }]` làm biểu đồ phễu trống rỗng — BẮT BUỘC truyền đủ các tầng của phễu!',
    );
  }
  if (
    /\bEChartsViz\.scatter\s*\(/.test(html) &&
    (!/\bpoints\s*:/.test(html) || /\bpoints\s*:\s*\[\s*\]/.test(html))
  ) {
    errors.push(
      'Lỗi gọi EChartsViz.scatter thiếu mảng `points: [{ x, y, label }]` làm biểu đồ phân tán trống rỗng — BẮT BUỘC truyền các điểm dữ liệu!',
    );
  }
  // Reject MetaphorViz.anchorDrift missing linkedItems / driftingItems
  if (
    /\bMetaphorViz\.anchorDrift\s*\(/.test(html) &&
    (!/\blinkedItems\s*:/.test(html) || !/\bdriftingItems\s*:/.test(html))
  ) {
    errors.push(
      'Lỗi gọi MetaphorViz.anchorDrift thiếu `linkedItems` hoặc `driftingItems` — BẮT BUỘC truyền đủ `{ anchor, linkedItems: [...], driftingItems: [...] }`!',
    );
  }
  // Reject MathViz.drawPolyhedron called without initializing a 3D camera (`MathViz.createCamera3D` / `MathViz.fitCamera3D`)
  if (
    /\bMathViz\.drawPolyhedron\s*\(/.test(html) &&
    !/\bMathViz\.(?:createCamera3D|fitCamera3D)\s*\(/.test(html)
  ) {
    errors.push(
      'Lỗi gọi MathViz.drawPolyhedron thiếu camera 3D (`const cam = MathViz.createCamera3D(...)`) — chữ ký chuẩn là `MathViz.drawPolyhedron("#sim", cam, vertices, faces, opts)`!',
    );
  }
  // Reject SVG <g id="foo" transform="translate(X0, ...)"> combined with absolute GSAP `.to("#foo", { x: X1 })` (X0 >= 60 && X1 >= 60),
  // which causes Chromium to ADD CSS translate + SVG transform (`X0 + X1`), stacking swapped bars on top of each other and off-screen!
  const svgTranslatedGroupRe = /<g\b[^>]*\bid=["']([A-Za-z0-9_-]+)["'][^>]*\btransform=["']translate\(\s*([6-9]\d|\d{3,})(?:\.\d+)?\s*(?:[,\s)])/gi;
  let tgMatch: RegExpExecArray | null;
  while ((tgMatch = svgTranslatedGroupRe.exec(html)) !== null) {
    const gid = tgMatch[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const absGsapXRe = new RegExp(`\\.(?:to|fromTo)\\s*\\(\\s*["']#${gid}["']\\s*,\\s*\\{[^}]*\\bx\\s*:\\s*([6-9]\\d|\\d{3,})\\b`);
    if (absGsapXRe.test(html)) {
      errors.push(
        `Lỗi cộng dồn tọa độ SVG + GSAP trên \`#${tgMatch[1]}\`: thẻ \`<g transform="translate(${tgMatch[2]}, ...)">\` kết hợp \`gsap.to("#${tgMatch[1]}", { x: ... })\` làm trình duyệt cộng hai lần tọa độ khiến các cột đè chồng lên nhau và văng khỏi khung! Hãy gọi \`AlgoViz.arraySort("#sim", { title, values })\` hoặc bỏ thuộc tính \`transform="translate(...)"\` trên \`<g>\` và khởi tạo vị trí ban đầu bằng \`gsap.set("#${tgMatch[1]}", { x: ... })\`!`,
      );
      break;
    }
  }
  // Reject broken GSAP .fromTo(target, toVars, "-=...") missing its 3rd vars argument (causes blank screen runtime crash!)
  if (/\.fromTo\s*\(\s*\{[^}]+\}\s*,\s*\{[^}]+\}\s*,\s*["'][+-]?=/.test(html)) {
    errors.push('Lỗi gọi GSAP .fromTo(obj, vars, position) thiếu tham số thứ 3 (phải dùng .to() hoặc đủ 3 tham số)');
  }
  // Reject overlay <svg> containing arrow connectors WITHOUT a viewBox attribute
  // (hardcoded pixel paths over responsive HTML boxes detach and float in mid-air!)
  if (/<svg\b(?![^>]*\bviewBox\s*=)[^>]*>[\s\S]{0,1600}marker-(?:end|start)\s*=/i.test(html)) {
    errors.push(
      'Lỗi lớp phủ <svg> vẽ mũi tên nhưng THIẾU thuộc tính `viewBox` (mũi tên sẽ bung rời khỏi các hộp HTML khi co giãn khung hình!) — hãy vẽ cả hộp và mũi tên TRONG CÙNG 1 `<svg viewBox="...">`!',
    );
  }
  // Reject raw SVG bar height animations that omit `y` (SVG <rect> grows DOWNWARD below the 0-axis over X labels!)
  if (/<svg\b/i.test(html) && /<rect\b/i.test(html) && /attr\s*:\s*\{(?![^}]*\by\s*:)[^}]*\bheight\s*:/i.test(html)) {
    errors.push(
      'Lỗi cột SVG mọc ngược xuống dưới trục 0: animate attr.height mà không đồng thời chỉnh attr.y (hãy dùng ChartViz.bar / ChartViz.waterfall thay vì tự vẽ cột <rect>)',
    );
  }
  // Strip our own injected runtime shims (__svgArcFlagShim / __canvas3dSafetyShim) + JS comments
  // BEFORE auditing user-authored JS — otherwise __svgArcFlagShim's `.getTotalLength()` accidentally
  // disables the hardcoded stroke-dasharray check on every sanitized H5 document!
  const htmlWithoutShims = html.replace(
    /<script\b[^>]*>[\s\S]*?(?:__svgArcFlagShim|__canvas3dSafetyShim)[\s\S]*?<\/script>/gi,
    '',
  );
  const htmlNoComments = htmlWithoutShims.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');
  const userScriptsOnly = Array.from(htmlNoComments.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))
    .map((m) => m[1])
    .join('\n');
  // Reject hand-wired MOSFET circuits using TechIcons.mountSvg("mosfet") without PhysicsViz pin-anchored schematic (prevents floating wires & broken G/D/S!)
  if (/TechIcons\.mountSvg\s*\([^)]*['"]mosfet['"]/i.test(htmlNoComments) && !/PhysicsViz\.(?:mosfetSwitch|hBridge|buckConverter|schematic|circuit)\s*\(/.test(htmlNoComments)) {
    errors.push(
      'Lỗi tự nối dây tay quanh icon MOSFET dễ hở chân G-D-S/VCC/GND: BẮT BUỘC dùng PhysicsViz.mosfetSwitch / PhysicsViz.hBridge / PhysicsViz.buckConverter / PhysicsViz.schematic chuẩn IEEE/IEC!',
    );
  }
  // Reject hand-drawn H-Bridge schematics (Q1-Q4 boxes) that omit a real PhysicsViz.hBridge(...) call
  if (
    /(?:cầu\s*h|h-?bridge)/i.test(htmlNoComments) &&
    /\bQ1\b/i.test(htmlNoComments) &&
    /\bQ4\b/i.test(htmlNoComments) &&
    !/PhysicsViz\.hBridge\s*\(/.test(htmlNoComments)
  ) {
    errors.push(
      'Lỗi tự vẽ sơ đồ Mạch Cầu H (Q1-Q4) bằng tay dễ đè chữ/lệch dây: BẮT BUỘC gọi trực tiếp `PhysicsViz.hBridge("#hb-box", { mode: ... })` thật!',
    );
  }
  // Reject hand-coded SVG arc paths `<path d="...A...">` for Golden Ratio / Fibonacci spirals without `SketchViz.drawGoldenRatio` (or a valid domain/metaphor engine on follow-up beats)
  // (LLM hand-typed SVG arc coordinates consistently cross over themselves instead of forming a true φ = 1.618 spiral!)
  if (
    /(?:tỷ lệ vàng|tỉ lệ vàng|xoắn ốc vàng|fibonacci|1[.,]618)/i.test(htmlNoComments) &&
    /<path\b[^>]*\bd\s*=\s*["'][^"']*\bA\s*[\d.-]/i.test(htmlWithoutShims) &&
    !/SketchViz\.drawGoldenRatio\s*\(|DesignViz\.\w+\s*\(|MetaphorViz\.\w+\s*\(|WhiteboardViz\.\w+\s*\(|EditorialViz\.\w+\s*\(/i.test(
      htmlNoComments,
    )
  ) {
    errors.push(
      'Lỗi tự gõ tay cung tròn SVG `<path d="...A...">` cho Xoắn ốc Tỷ lệ vàng làm đường cong bị méo/cắt chéo nhau: BẮT BUỘC gọi trực tiếp `const rc = SketchViz.create("#sim"); SketchViz.drawGoldenRatio(rc, "#sim", { height: 260, steps: 6 });` (hoặc dùng `DesignViz.typeGrid` / `MetaphorViz.*` nếu cảnh trước đã vẽ xoắn ốc)!',
    );
  }
  // Reject hand-drawn 3D spatial geometry pyramids/prisms with >= 4 raw `<line>` tags without `MathViz.drawPolyhedron` / `ThreeViz.` / valid analytical engine
  // (LLM hand-drawn 3D `<line>` projections consistently omit lateral edges, clip apex S off-screen, or mark visible edges dashed!)
  if (
    /(?:hình chóp|tứ diện|lăng trụ|cạnh khuất)/i.test(htmlNoComments) &&
    (htmlWithoutShims.match(/<line\b/gi) || []).length >= 4 &&
    !/MathViz\.drawPolyhedron\s*\(|ThreeViz\.\w+\s*\(|MetaphorViz\.\w+\s*\(|EChartsViz\.\w+\s*\(|ChartViz\.\w+\s*\(/i.test(
      htmlNoComments,
    )
  ) {
    errors.push(
      'Lỗi tự vẽ tay các đoạn `<line>` cho Hình chóp / Đa diện 3D dễ thiếu cạnh bên, cụt đỉnh S hoặc sai nét đứt cạnh khuất: BẮT BUỘC xóa các thẻ `<line>` thủ công và gọi trực tiếp trong `window.__seek(p)`: `MathViz.clear("#sim"); const cam = MathViz.createCamera3D({ cx: 260, cy: 205, scale: 72, yaw: 0.55 + p * 0.4, pitch: 0.38 }); MathViz.drawPolyhedron("#sim", cam, [[-1,-1,0],[1,-1,0],[1,1,0],[-1,1,0],[0,0,2.0]], [[0,1,2,3],[0,1,4],[1,2,4],[2,3,4],[3,0,4]], { vertexLabels: ["A","B","C","D","S"], altitude: { from: [0,0,2.0], to: [0,0,0], label: "SH" } });` (hoặc dùng `MetaphorViz.balanceScale` / `EChartsViz.*` nếu cảnh trước đã vẽ hình chóp)!',
    );
  }
  // Reject hand-drawn 2-point perspective horizon + converging lines (`>= 4` raw `<line>` tags) without `SketchViz.drawPerspectiveBox`
  // (LLM hand-drawn perspective polygons frequently overflow and clip at the bottom of `.h5-sim-pane`!)
  if (
    /(?:phối cảnh\s*(?:2|hai)\s*điểm tụ|đường chân trời[\s\S]{0,200}điểm tụ)/i.test(htmlNoComments) &&
    (htmlWithoutShims.match(/<line\b/gi) || []).length >= 4 &&
    !/SketchViz\.(?:drawPerspectiveBox|drawPerspectiveGrid)\s*\(|MetaphorViz\.\w+\s*\(/i.test(htmlNoComments)
  ) {
    errors.push(
      'Lỗi tự vẽ tay các tia phối cảnh 2 điểm tụ bằng `<line>` thô dễ tràn mép dưới khung `.h5-sim-pane`: BẮT BUỘC gọi trực tiếp `const rc = SketchViz.create("#sim"); SketchViz.drawPerspectiveGrid(rc, "#sim"); SketchViz.drawPerspectiveBox(rc, "#sim");` và gọi `SketchViz.reveal("#sim", p)` trong `window.__seek(p)`!',
    );
  }
  // Reject analog PhysicsViz.oscilloscope sine waves on digital serial protocol timing diagrams (I2C / SPI / UART / Flip-Flop)
  if (
    /PhysicsViz\.oscilloscope\s*\(/.test(htmlNoComments) &&
    /\b(?:i2c|spi|uart|scl\b|sda\b|mosi\b|miso\b|wavedrom)\b|0x[0-9a-f]{2}[\s\S]{0,80}\back\b/i.test(htmlNoComments) &&
    !/WaveViz\.timing\s*\(/.test(htmlNoComments)
  ) {
    errors.push(
      'Lỗi gọi nhầm `PhysicsViz.oscilloscope` (vẽ sóng sin tương tự!) cho Giản đồ xung giao thức số (I2C / SPI / UART): BẮT BUỘC gọi `WaveViz.timing("#sim", { title: "...", signals: [{ name: "SCL", wave: "p........" }, { name: "SDA", wave: "10=======0", data: ["1","0","0","1","0","0","0","W:0"] }] })` để vẽ xung vuông mức logic 0/1 và khung bit/hex chuẩn xác!',
    );
  }
  // Reject PhysicsViz.mosfetSwitch (which draws a DC Motor M!) when the beat is a DC-DC Buck Converter schematic
  if (
    /PhysicsViz\.mosfetSwitch\s*\(/.test(htmlNoComments) &&
    /\bbuck\b|mạch\s*giảm\s*áp|băm\s*xung\s*hạ\s*áp/i.test(htmlNoComments) &&
    !/PhysicsViz\.buckConverter\s*\(/.test(htmlNoComments)
  ) {
    errors.push(
      'Lỗi gọi nhầm `PhysicsViz.mosfetSwitch` (vẽ tải Động cơ DC "M") cho Mạch giảm áp DC-DC Buck Converter: BẮT BUỘC gọi `PhysicsViz.buckConverter("#sim", { title: "...", vin: "Vin = 24 V", inductor: "L = 100 µH", cap: "C = 220 µF", vout: "Vout = 12 V" })`!',
    );
  }
  // Reject banned paid GSAP MotionPathPlugin (`motionPath:`) — fails silently in offline bundle & freezes dots over text!
  if (/\bmotionPath\s*:/i.test(htmlNoComments)) {
    errors.push(
      'CẤM dùng plugin GSAP trả phí `motionPath:` (không có trong bản offline, làm chấm sáng đứng yên đè chữ) — hãy dùng `FlowLayout.animateSvgPackets(...)` hoặc animate `attr: { cx, cy }`!',
    );
  }
  // Reject non-existent GSAP 3 timeline methods (.addClass / .removeClass / .toggleClass / .addClassOpacity)
  // that throw TypeError at runtime and freeze the entire diagram at opacity: 0!
  if (/\.(?:addClass|removeClass|toggleClass|addClassOpacity)\s*\(/i.test(htmlNoComments)) {
    errors.push(
      'CẤM gọi phương thức không tồn tại trên GSAP 3 Timeline (.addClass / .removeClass / .addClassOpacity) gây crash JS — hãy dùng `onStart`/`onReverseComplete` với `el.classList.add/remove` hoặc animate trực tiếp thuộc tính CSS!',
    );
  }
  // Reject invalid jQuery `:contains(...)` pseudo-selector inside native DOM querySelector/querySelectorAll (throws SyntaxError DOMException!)
  if (/querySelector(?:All)?\s*\([^)]*:contains\s*\(/i.test(htmlNoComments)) {
    errors.push(
      'CẤM dùng selector jQuery `:contains(...)` trong `querySelector` / `querySelectorAll` (gây lỗi SyntaxError crash trình duyệt!) — hãy đặt `id` hoặc `class` trực tiếp lên phần tử cần chọn!',
    );
  }
  // Reject narrow max-width caps (< 800px) on 16:9 top-level layout containers that shrink widescreen slides into tiny strips!
  if (/\.h5-(?:body|split|grid-2|grid-3)\s*\{[^}]*max-width\s*:\s*(?:[1-7]\d{2}|[1-9]\d)px/i.test(html)) {
    errors.push(
      'Lỗi giới hạn `max-width < 800px` trên `.h5-body`/`.h5-split`/`.h5-grid-*` làm slide 16:9 bị co nhỏ ở giữa màn hình — hãy để `width: 100%; max-width: none;`!',
    );
  }
  // Reject hardcoded single-number stroke-dasharray="100..499" + stroke-dashoffset="..." without getTotalLength() OR SVG2 pathLength="..."
  // (sanitizeH5Html automatically injects SVG2 `pathLength="N"` onto draw-in paths so they never expose floating tail bars!)
  if (
    /<(?:path|line|polyline)\b(?![^>]*\bpathLength\s*=)[^>]*stroke-dasharray\s*=\s*['"](?:[1-4]\d{2}|\d{2})['"][^>]*stroke-dashoffset\s*=\s*['"](?:[1-4]\d{2}|\d{2})['"]/i.test(
      htmlWithoutShims,
    ) &&
    !/\.getTotalLength\s*\(/i.test(userScriptsOnly)
  ) {
    errors.push(
      'CẤM đoán cứng `stroke-dasharray`/`stroke-dashoffset` cố định trên `<path>` (dễ lộ thanh thừa lơ lửng trước khi vẽ!) — hãy dùng `el.getTotalLength()` trong JS hoặc `pathLength` để đồng bộ chiều dài thật và ẩn `opacity: 0` trước khi vẽ tuần tự từ nút gốc!',
    );
  }
  // Reject static pre-drawn connector arrows (<path marker-end="..."> left at opacity:1) when SVG node boxes
  // start hidden at opacity:0 — causes ugly orphan arrows pointing into empty space before nodes appear!
  // EXEMPTION: Coordinate axes (Ox ->, Oy ^), MathViz/PhysicsViz plots, non-flowchart illustrations (< 2 node boxes),
  // and arrows wrapped inside an animated/hidden parent <g>!
  if (
    !/data-dsl-skin|FlowLayout\.|MathViz\./i.test(htmlWithoutShims) &&
    /opacity\s*:\s*0\b/.test(userScriptsOnly)
  ) {
    const svgBodyNoDefs = htmlWithoutShims.replace(/<defs\b[^>]*>[\s\S]*?<\/defs>/gi, '');
    const hasFlowchartNodeGroups =
      (svgBodyNoDefs.match(/<g\b[^>]*>(?:(?!<\/g>)[\s\S]){0,500}?<rect\b(?:(?!<\/g>)[\s\S]){0,500}?<text\b/gi) || []).length >= 2;
    const flowchartBoxRects = Array.from(svgBodyNoDefs.matchAll(/<rect\b([^>]*)>/gi)).filter((rm) => {
      const attrs = rm[1];
      if (!/\br[xy]\s*=\s*['"][1-9]/i.test(attrs)) return false;
      const w = parseFloat(attrs.match(/\bwidth\s*=\s*['"](\d+(?:\.\d+)?)/i)?.[1] || '0');
      const h = parseFloat(attrs.match(/\bheight\s*=\s*['"](\d+(?:\.\d+)?)/i)?.[1] || '0');
      return w >= 48 && w <= 320 && h >= 22 && h <= 160;
    });
    const isCoordinateAxisOrVectorTag = (tag: string): boolean => {
      if (/\b(?:id|class)\s*=\s*['"][^'"]*(?:axis|axes|coord|ox|oy|oz|vector|number-line)[^'"]*['"]/i.test(tag)) {
        return true;
      }
      if (/^<line\b/i.test(tag)) {
        const x1 = parseFloat(tag.match(/\bx1\s*=\s*['"](-?\d+(?:\.\d+)?)/i)?.[1] || 'NaN');
        const y1 = parseFloat(tag.match(/\by1\s*=\s*['"](-?\d+(?:\.\d+)?)/i)?.[1] || 'NaN');
        const x2 = parseFloat(tag.match(/\bx2\s*=\s*['"](-?\d+(?:\.\d+)?)/i)?.[1] || 'NaN');
        const y2 = parseFloat(tag.match(/\by2\s*=\s*['"](-?\d+(?:\.\d+)?)/i)?.[1] || 'NaN');
        if (Number.isFinite(x1) && Number.isFinite(y1) && Number.isFinite(x2) && Number.isFinite(y2)) {
          const dx = Math.abs(x2 - x1);
          const dy = Math.abs(y2 - y1);
          if ((dy <= 2.5 && dx >= 165) || (dx <= 2.5 && dy >= 125)) return true;
        }
      }
      if (/^<path\b/i.test(tag)) {
        const d = (tag.match(/\bd\s*=\s*['"]([^'"]+)['"]/i)?.[1] || '').trim();
        const hvM = d.match(/^M\s*(-?\d+(?:\.\d+)?)[,\s]+(-?\d+(?:\.\d+)?)\s*(?:L\s*(-?\d+(?:\.\d+)?)[,\s]+(-?\d+(?:\.\d+)?)|([HV])\s*(-?\d+(?:\.\d+)?))$/i);
        if (hvM) {
          const x1 = parseFloat(hvM[1]);
          const y1 = parseFloat(hvM[2]);
          if (hvM[5]) {
            const span = Math.abs(parseFloat(hvM[6]) - (hvM[5].toUpperCase() === 'H' ? x1 : y1));
            if (span >= 145) return true;
          } else {
            const dx = Math.abs(parseFloat(hvM[3]) - x1);
            const dy = Math.abs(parseFloat(hvM[4]) - y1);
            if ((dy <= 2.5 && dx >= 165) || (dx <= 2.5 && dy >= 125)) return true;
          }
        }
      }
      return false;
    };

    const connectorMatches = Array.from(
      svgBodyNoDefs.matchAll(/<(?:path|line|polyline)\b[^>]*marker-end\s*=\s*['"][^'"]+['"][^>]*>/gi),
    ).filter((m) => !isCoordinateAxisOrVectorTag(m[0]));

    if ((hasFlowchartNodeGroups || flowchartBoxRects.length >= 2) && connectorMatches.length >= 2) {
      const hasGenericPathSelector =
        /['"`]\s*(?:svg\s+)?(?:path|line|polyline|g)(?:\s*\[[^\]]+\])?\s*['"`]/i.test(userScriptsOnly);
      if (!hasGenericPathSelector) {
        const isIdentReferenced = (idVal?: string, clsVal?: string): boolean => {
          if (idVal) {
            const esc = idVal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            if (new RegExp(`(?:#${esc}(?![A-Za-z0-9_-])|getElementById\\s*\\(\\s*['"\`]${esc}['"\`]\\s*\\))`).test(userScriptsOnly)) {
              return true;
            }
          }
          if (clsVal) {
            const hit = clsVal
              .split(/\s+/)
              .filter(Boolean)
              .some((c) => new RegExp(`\\.${c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z0-9_-])`).test(userScriptsOnly));
            if (hit) return true;
          }
          return false;
        };

        let staticCount = 0;
        for (const matchObj of connectorMatches) {
          const tag = matchObj[0];
          if (/\bopacity\s*=\s*['"]0(?:\.0+)?['"]|opacity\s*:\s*0(?:\.0+)?\b/i.test(tag)) continue;
          const idM = tag.match(/\bid\s*=\s*['"]([^'"]+)['"]/i);
          const clsM = tag.match(/\bclass\s*=\s*['"]([^'"]+)['"]/i);
          if (isIdentReferenced(idM?.[1], clsM?.[1])) continue;

          // Also check enclosing <g ...> tags within 600 chars before this connector
          const prefixSlice = svgBodyNoDefs.slice(Math.max(0, (matchObj.index ?? 0) - 600), matchObj.index ?? 0);
          const openGroups = Array.from(prefixSlice.matchAll(/<g\b([^>]*)>/gi));
          let parentHandled = false;
          for (const gm of openGroups) {
            const ga = gm[1];
            if (/\bopacity\s*=\s*['"]0(?:\.0+)?['"]|opacity\s*:\s*0(?:\.0+)?\b/i.test(ga)) {
              parentHandled = true;
              break;
            }
            const gid = ga.match(/\bid\s*=\s*['"]([^'"]+)['"]/i)?.[1];
            const gcls = ga.match(/\bclass\s*=\s*['"]([^'"]+)['"]/i)?.[1];
            if (isIdentReferenced(gid, gcls)) {
              parentHandled = true;
              break;
            }
          }
          if (!parentHandled) staticCount += 1;
        }
        if (staticCount >= 2) {
          errors.push(
            `Lỗi có ${staticCount} mũi tên/đường nối tĩnh (<path marker-end>) hiện lộ sẵn từ khung đầu trước khi các nút hộp xuất hiện (chỉ vào khoảng trống)! BẮT BUỘC ẩn đường nối ban đầu (opacity: 0) và vẽ tuần tự: Nút nguồn hiện → đường nối chạy ra bằng getTotalLength() → Nút đích hiện!`,
          );
        }
      }
    }
  }
  // Reject GSAP animating strokeWidth directly on <g> groups containing <text> (inherits blurry neon stroke onto text!)
  const gStrokeRe = /\.(?:to|fromTo|from|set)\s*\(\s*['"]#([a-zA-Z0-9_-]+)['"]\s*,\s*\{[^}]*\bstrokeWidth\s*:/g;
  let gsm: RegExpExecArray | null;
  while ((gsm = gStrokeRe.exec(htmlNoComments)) !== null) {
    const id = gsm[1];
    const gRe = new RegExp(`<g\\b[^>]*\\bid\\s*=\\s*['"]${id}['"][^>]*>[\\s\\S]{0,600}<text\\b`, 'i');
    if (gRe.test(html)) {
      errors.push(
        `Lỗi hoạt ảnh GSAP đặt strokeWidth trực tiếp lên nhóm <g id="${id}"> chứa <text> (làm nhòe chữ) — hãy đổi selector thành "#${id} rect"!`,
      );
      break;
    }
  }
  // Detect obvious raw SVG <g> node-box text overflow & rect-vs-circle overlap collisions
  const gBlockRe = /<g\b[^>]*>([\s\S]{0,900}?)<\/g>/gi;
  let gbm: RegExpExecArray | null;
  while ((gbm = gBlockRe.exec(htmlWithoutShims)) !== null) {
    const inner = gbm[1];
    const rectTagM = inner.match(/<rect\b([^>]*)>/i);
    if (!rectTagM) continue;
    const rectAttrs = rectTagM[1];
    const rwM = rectAttrs.match(/\bwidth\s*=\s*['"](\d+(?:\.\d+)?)['"]/i);
    const rhM = rectAttrs.match(/\bheight\s*=\s*['"](\d+(?:\.\d+)?)['"]/i);
    const rxM = rectAttrs.match(/\bx\s*=\s*['"](-?\d+(?:\.\d+)?)['"]/i);
    const ryM = rectAttrs.match(/\by\s*=\s*['"](-?\d+(?:\.\d+)?)['"]/i);
    const rectW = rwM ? parseFloat(rwM[1]) : NaN;
    if (!Number.isFinite(rectW) || rectW < 30 || rectW > 220) continue;

    // Check sibling <circle> colliding with <rect> (e.g. icon circle overlapping/crushing box edge!)
    if (rxM && ryM && rhM && /<(?:path|line)\b/i.test(inner)) {
      const rx = parseFloat(rxM[1]);
      const ry = parseFloat(ryM[1]);
      const rh = parseFloat(rhM[1]);
      const circRe = /<circle\b([^>]*)>/gi;
      let cm: RegExpExecArray | null;
      while ((cm = circRe.exec(inner)) !== null) {
        const ca = cm[1];
        const cxM = ca.match(/\bcx\s*=\s*['"](-?\d+(?:\.\d+)?)['"]/i);
        const cyM = ca.match(/\bcy\s*=\s*['"](-?\d+(?:\.\d+)?)['"]/i);
        const rM = ca.match(/\br\s*=\s*['"](\d+(?:\.\d+)?)['"]/i);
        if (!cxM || !cyM || !rM) continue;
        const cx = parseFloat(cxM[1]);
        const cy = parseFloat(cyM[1]);
        const cr = parseFloat(rM[1]);
        if (cr < 8) continue;
        const vertOverlap = cy + cr > ry && cy - cr < ry + rh;
        const gapRight = cx - cr - (rx + rectW);
        const gapLeft = rx - (cx + cr);
        const minGap = Math.max(gapRight, gapLeft);
        // Only flag when circle is outside the rect center (intended as a separate icon beside the box) yet collides/crowds the edge!
        const outsideCenter = cx > rx + rectW * 0.85 || cx < rx + rectW * 0.15;
        if (vertOverlap && outsideCenter && minGap < 10) {
          errors.push(
            `Lỗi chồng hình SVG: vòng tròn <circle cx="${cx}" r="${cr}"> đè sát mép hộp <rect x="${rx}" width="${rectW}"> (khoảng hở ${Math.round(minGap)}px < 10px) — hãy tăng khoảng cách mũi tên nối giữa hộp và vòng tròn ít nhất 24px!`,
          );
          break;
        }
      }
    }

    if (rectW <= 180) {
      const rxVal = rxM ? parseFloat(rxM[1]) : NaN;
      const ryVal = ryM ? parseFloat(ryM[1]) : NaN;
      const rhVal = rhM ? parseFloat(rhM[1]) : NaN;
      const textRe = /<text\b([^>]*)>([^<]+)<\/text>/gi;
      let tm: RegExpExecArray | null;
      while ((tm = textRe.exec(inner)) !== null) {
        const attrs = tm[1];
        const txt = tm[2]
          .replace(/&amp;/gi, '&')
          .replace(/&lt;/gi, '<')
          .replace(/&gt;/gi, '>')
          .replace(/&quot;/gi, '"')
          .replace(/&apos;|&#0*39;/gi, "'")
          .replace(/&nbsp;/gi, ' ')
          .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(parseInt(code, 10) || 32))
          .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16) || 32))
          .replace(/\s+/g, ' ')
          .trim();
        if (txt.length < 4) continue;
        // Skip side-by-side labels placed outside the <rect> (e.g. horizontal bar / Maslow badge + row text / Tornado row labels!)
        const txM = attrs.match(/\bx\s*=\s*['"](-?\d+(?:\.\d+)?)['"]/i);
        const tyM = attrs.match(/\by\s*=\s*['"](-?\d+(?:\.\d+)?)['"]/i);
        const anchorM = attrs.match(/\btext-anchor\s*(?:=\s*['"]|:\s*)(start|middle|end)/i);
        const anchor = (anchorM?.[1] || 'start').toLowerCase();
        if (Number.isFinite(rxVal) && txM) {
          const tx = parseFloat(txM[1]);
          if (anchor === 'start' && (tx < rxVal - 4 || tx >= rxVal + rectW - 2)) continue;
          if (anchor === 'end' && (tx <= rxVal + 2 || tx > rxVal + rectW + 4)) continue;
          if (anchor === 'middle' && (tx < rxVal || tx > rxVal + rectW)) continue;
        }
        if (Number.isFinite(ryVal) && Number.isFinite(rhVal) && tyM) {
          const ty = parseFloat(tyM[1]);
          if (ty < ryVal - 6 || ty > ryVal + rhVal + 14) continue;
        }
        const fsM = attrs.match(/font-size\s*(?:=\s*['"]|:\s*)(\d+(?:\.\d+)?)/i);
        const fs = fsM ? parseFloat(fsM[1]) : 12;
        let effectiveChars = 0;
        for (const ch of txt) {
          effectiveChars += /[iíìỉĩịlI1.,:;!|'() ]/.test(ch) ? 0.58 : 1;
        }
        const estW = effectiveChars * fs * 0.56;
        if (estW > rectW + 10) {
          errors.push(
            `Lỗi chữ SVG "${txt.slice(0, 24)}" (~${Math.round(estW)}px) tràn khỏi hộp <rect width="${rectW}"> — hãy tăng chiều rộng hộp hoặc dùng FlowLayout.archDiagram!`,
          );
          break;
        }
      }
    }
    if (errors.length >= 4) break;
  }
  return { ok: errors.length === 0, errors };
}

/**
 * Layer 3 — Pure Content-Keyword Optional Library Selector:
 * Unlocks offline precision libraries ONLY when the beat's OWN content keywords genuinely need them.
 * NEVER triggers domain-specific libraries (e.g. FinanceViz T-Accounts) from a fallback Channel DNA!
 */
export function selectOptionalToolkitsForBeat(opts: {
  beatContentText: string;
  sceneKind?: string;
  artStyleId?: VisualArtStyleId;
  channelDnaId?: string;
}): string[] {
  const text = (opts.beatContentText || '').toLowerCase();
  const sceneKind = opts.sceneKind;
  const toolkitParts: string[] = [];

  // 1. AlgoViz & ERD — CS, AI/ML, Neural Nets, Git/Terminal, Code Stepper, Database ERD
  if (
    sceneKind === 'algo-code' ||
    /thuật toán|algorithm|gradient|neural|mạng nơ-?ron|backprop|sorting|sắp xếp|cây nhị phân|binary tree|\bbfs\b|\bdfs\b|dijkstra|lập trình|python|code|vòng lặp|đệ quy|stack|heap|cấu trúc dữ liệu|terminal|linux|docker|github|\bgit\b|commit|prompt|bash|\bcli\b|\berd\b|cơ sở dữ liệu|\bcsdl\b|\bsql\b|khóa chính|khóa ngoại|mã nguồn/.test(text)
  ) {
    toolkitParts.push(
      [
        'THƯ VIỆN HỖ TRỢ TÙY CHỌN — CNTT, THUẬT TOÁN, TERMINAL & CƠ SỞ DỮ LIỆU (`window.AlgoViz` & `window.FlowLayout.erdDiagram`, dùng nếu phù hợp với nội dung cảnh):',
        '- Cửa sổ IDE chạy từng dòng + bảng giá trị biến: `const ide = AlgoViz.codeStepper("#code-box", { title: "demo.py", lines: [...], steps: [{ line: 0, vars: { ... } }] });`',
        '- Trình phát Terminal kiểu VHS (Linux / Git / GitHub / Docker gõ lệnh & stdout): `const term = AlgoViz.terminal("#term-box", { title: "zsh — git", commands: [{ cmd: "git commit -m \"feat: prompt v2\"", output: ["[main 8f3a1c] feat: prompt v2"], exitCode: 0 }] });`',
        '- Sơ đồ Cơ sở Dữ liệu ERD (khóa `PK`/`FK` + quan hệ `1:1`/`1:N`/`N:M`): `const erd = FlowLayout.erdDiagram("#erd-box", { title: "Sơ đồ ERD", tables: [...], relations: [...] });`',
        '- Mạng Nơ-ron / 1 Nơ-ron / Mảng Sắp xếp / Cây đồ thị: `AlgoViz.neuralNet(...)`, `AlgoViz.singleNeuron(...)`, `AlgoViz.arraySort(...)`, `AlgoViz.treeGraph(...)`.',
        '- Gọi `.setProgress(p)` trong `window.__seek(p)`.',
      ].join('\n'),
    );
  }

  // 2. PhysicsViz v2 — Electrical Schematics, Control PID/Bode, Power Grid, Oscilloscope & Structural Beams
  const isDigitalSerialProtocol = /\b(?:i2c|spi|uart|scl\b|sda\b|mosi\b|miso\b|wavedrom)\b/.test(text);
  if (
    !isDigitalSerialProtocol &&
    (sceneKind === 'circuit-physics' ||
      /mạch điện|mạch phân áp|\brlc\b|điện trở|cuộn cảm|tụ điện|mosfet|cầu h|h-?bridge|buck|op-?amp|chỉnh lưu|diode|oscilloscope|máy hiện sóng|dao động|sóng hình sin|\bpwm\b|cộng hưởng|véc-?tơ\s*lực|vectơ\s*lực|hợp lực|phân tích lực|mặt phẳng nghiêng|lực căng dây|cân bằng tĩnh|dầm cầu|mô-?men uốn|lực cắt|ứng suất|\bpid\b|bode|điều khiển tự động|hàm truyền|đáp ứng quá độ|vọt lố|hệ thống điện|trào lưu công suất|sơ đồ đơn tuyến|máy biến áp|110kv/.test(text))
  ) {
    toolkitParts.push(
      [
        'THƯ VIỆN HỖ TRỢ TÙY CHỌN — MẠCH ĐIỆN IEEE/IEC, ĐIỀU KHIỂN PID/BODE & VẬT LÝ (`window.PhysicsViz` v2 — 60fps `setProgress(p)`):',
        '- Mạch giảm áp DC-DC Buck: `PhysicsViz.buckConverter("#sim", { title, vin: "Vin = 24V", inductor: "L = 100µH", cap: "C = 220µF", vout: "Vout = 12V" })` (KHÔNG dùng `mosfetSwitch` của động cơ M cho mạch Buck!).',
        '- Lưới điện & Trạm biến áp: `PhysicsViz.powerGrid("#sim", { title, transformer: "110/22 kV · 40 MVA", feeders: [{ name: "F1 KCN (18 MW)", mw: 18 }, { name: "F2 Đô thị (12 MW)", mw: 12 }, { name: "F3 Ưu tiên (6 MW)", mw: 6 }] })`.',
        '- Các mạch khác: `PhysicsViz.mosfetSwitch(...)` (động cơ DC), `PhysicsViz.hBridge(...)`, `PhysicsViz.circuit(...)`, `PhysicsViz.opAmp(...)`, `PhysicsViz.pidStepResponse(...)`, `PhysicsViz.bodePlot(...)`, `PhysicsViz.oscilloscope(...)` (sóng tương tự), `PhysicsViz.vectorDiagram(...)`, `PhysicsViz.beamStress(...)`.',
        '- KHÔNG tự khai báo mockup đè `window.PhysicsViz` và gọi `.setProgress(p)` trong `window.__seek(p)`.',
      ].join('\n'),
    );
  }

  // 3. ChemViz — Bohr Atom, Organic Molecules, DNA Double Helix & Lab Reaction
  if (
    sceneKind === 'chem-molecule' ||
    /hóa học|nguyên tử|electron|bohr|phân tử|benzen|hữu cơ|liên kết hóa học|phản ứng hóa|axit|bazơ|\bph\b|\bdna\b|\badn\b|xoắn kép|nucleotide|di truyền/.test(text)
  ) {
    toolkitParts.push(
      [
        'THƯ VIỆN HỖ TRỢ TÙY CHỌN — HÓA HỌC & SINH HỌC PHÂN TỬ (`window.ChemViz` — 60fps `setProgress(p)`):',
        '- `ChemViz.bohrAtom(...)`, `ChemViz.molecule(...)`, `ChemViz.dnaHelix(...)`, `ChemViz.reaction(...)` → gọi `.setProgress(p)` trong `window.__seek(p)`.',
      ].join('\n'),
    );
  }

  // 4. BioMedViz — Clinical ECG, Cell Membrane, Neural Synapse & PK Curve
  if (
    sceneKind === 'biomed-anatomy' ||
    /y khoa|tim mạch|điện tâm đồ|\becg\b|nhịp tim|spo2|màng tế bào|kênh ion|synapse|xung thần kinh|dược động học|nồng độ thuốc|cửa sổ điều trị|dược lý|sinh lý học/.test(text)
  ) {
    toolkitParts.push(
      [
        'THƯ VIỆN HỖ TRỢ TÙY CHỌN — Y KHOA, SINH LÝ & DƯỢC LÂM SÀNG (`window.BioMedViz` — 60fps `setProgress(p)`):',
        '- `BioMedViz.ecgMonitor(...)`, `BioMedViz.cellMembrane(...)`, `BioMedViz.synapse(...)`, `BioMedViz.pkCurve(...)` → gọi `.setProgress(p)` trong `window.__seek(p)`.',
      ].join('\n'),
    );
  }

  // 5. EditorialViz — Vox Timeline, Venn Diagram, Linguistics Syntax Tree & English Intonation
  if (
    /lịch sử|trục thời gian|niên đại|luật|tố tụng|hợp đồng|biểu đồ venn|giao thoa|cây cú pháp|syntax tree|\bipa\b|trọng âm|ngữ điệu|intonation|phát âm tiếng anh/.test(text)
  ) {
    toolkitParts.push(
      [
        'THƯ VIỆN HỖ TRỢ TÙY CHỌN — TRỤC THỜI GIAN, BIỂU ĐỒ VENN & NGÔN NGỮ HỌC (`window.EditorialViz` — 60fps `setProgress(p)`):',
        '- `EditorialViz.timeline(...)`, `EditorialViz.venn(...)`, `EditorialViz.syntaxTree(...)`, `EditorialViz.englishIntonation(...)` → gọi `.setProgress(p)`.',
      ].join('\n'),
    );
  }

  // 6. ChartViz & EChartsViz — General & Specialized Quantitative Charts (Bar / Line / Donut / Waterfall / Funnel / Scatter / Radar / Gauge)
  if (
    sceneKind === 'data-chart' ||
    sceneKind === 'chart-finance' ||
    /biểu đồ|doanh thu|lợi nhuận|dòng tiền|waterfall|tỷ trọng|thống kê|hiệu năng|benchmark|lãi suất|tăng trưởng|tỷ lệ|phần trăm|%|ngân sách|phễu|\bfunnel\b|phân tán|tương quan|\bscatter\b|\bradar\b|mạng nhện|đa trục|\bgauge\b|đồng hồ đo|bán nguyệt|thang đo/.test(text)
  ) {
    toolkitParts.push(
      [
        'THƯ VIỆN HỖ TRỢ TÙY CHỌN — BIỂU ĐỒ SỐ LIỆU ĐA DẠNG (`window.EChartsViz` & `window.ChartViz` — đồng bộ 60fps `setProgress(p)`):',
        '- Cột / Cột chồng / Đường / Miền / Tròn / Thác nước: `EChartsViz.bar("#sim", { title, labels, unit, series: [{ name, data, color }] })`, `EChartsViz.stackedBar("#sim", { title, labels, unit, series: [...] })` (cột chồng 100%), `EChartsViz.line("#sim", { title, labels, unit, area: true, series: [...] })`, `EChartsViz.donut(...)`, `EChartsViz.waterfall(...)` hoặc `ChartViz.bar / stackedBar / horizontalBar / line / donut / waterfall`.',
        '- Phễu / Phân tán / Radar / Bán nguyệt: `EChartsViz.funnel("#sim", { title, unit: "%", stages: [{ name: "Tiếp cận", value: 100 }] })`, `EChartsViz.scatter("#sim", { title, xLabel, yLabel, trendline: true, points: [{ x: 10, y: 55, label: "N1" }] })`, `EChartsViz.radar("#sim", { axes: [...], series: [...] })`, `EChartsViz.gauge("#sim", { title, min, max, value, unit, zones: [[0.33, "#059669"], [0.66, "#D97706"], [1, "#BE123C"]] })`.',
        '- Đặt `<div id="sim" style="width:100%;min-height:270px;"></div>`, gọi `viz.setProgress(p)` trong `window.__seek(p)`, giữ số liệu khớp 100% giữa biểu đồ & chú giải.',
      ].join('\n'),
    );
  }

  // 7. HanziViz — Chinese stroke order, ruby pinyin & tones
  if (/tiếng trung|hán ngữ|chữ hán|pinyin|\bhsk\b|thanh điệu|[\u4e00-\u9fff]/.test(text)) {
    toolkitParts.push(
      [
        'THƯ VIỆN HỖ TRỢ TÙY CHỌN — CHỮ HÁN & THANH ĐIỆU (`window.HanziViz` — 9.500+ chữ Hán):',
        '- `HanziViz.mount("#hz-1", "好", { size: 152, pinyin: "hǎo", meaning: "Tốt" })`, `HanziViz.rubySentence(...)`, `HanziViz.toneCurve(...)` → gọi `.setProgress(p)`.',
      ].join('\n'),
    );
  }

  // 8. GeoViz & HospitalityViz — Maps, Urban Zoning, Hotel & Tour Costing
  if (
    sceneKind === 'geo-map' ||
    /bản đồ|tuyến điểm|du lịch|di sản|hành trình xuyên việt|quy hoạch đô thị|phân khu|zoning|isochrone|\btod\b|mật độ xây dựng|khách sạn|lữ hành|bàn tiệc|fine-dining|revpar|\badr\b|chiết tính|giá tour|\bfoc\b/.test(text)
  ) {
    toolkitParts.push(
      [
        'THƯ VIỆN HỖ TRỢ TÙY CHỌN — BẢN ĐỒ, QUY HOẠCH ĐÔ THỊ & KHÁCH SẠN – DU LỊCH (`window.GeoViz` & `window.HospitalityViz`):',
        '- `GeoViz.mount(...)`, `GeoViz.urbanZoning(...)`, `HospitalityViz.tableSetting(...)`, `HospitalityViz.tourCosting(...)`, `HospitalityViz.revparKpi(...)` → gọi `.setProgress(p)`.',
      ].join('\n'),
    );
  }

  // 9. DesignViz, SketchViz & InteriorViz — Graphic Design, Fine Arts Hand-Sketching, Architectural Floor Plans & Glazing Optics
  if (
    /thiết kế đồ họa|mỹ thuật|hội họa|ký họa|phác thảo|phối cảnh|điểm tụ|đường chân trời|tỷ lệ vàng|tỉ lệ vàng|fibonacci|1[.,]618|tỷ lệ cơ thể|tỷ lệ con người|8 đầu|vitruvian|modulor|wcag|tương phản màu|bánh xe màu|vòng tuần hoàn màu|màu bổ túc|hòa sắc|cmyk|60-30-10|bezier|bézier|de casteljau|typography|swiss grid|lưới 12 cột|giải phẫu chữ|nội thất|nhân trắc học|mặt bằng|mặt cắt|giếng trời|thông gió|tam giác bếp|kelvin|terrazzo|indochine|scandinavian|nhà phố|nhà ống|lô đất|khoảng lùi|sân trước|sân sau|công năng tầng|liên hoàn tầng|kính low-?e|kính hộp/.test(text)
  ) {
    toolkitParts.push(
      [
        'THƯ VIỆN HỖ TRỢ TÙY CHỌN — MỸ THUẬT KÝ HỌA, THIẾT KẾ ĐỒ HỌA UI/UX & KIẾN TRÚC NỘI THẤT (`window.DesignViz`, `window.SketchViz` & `window.InteriorViz`):',
        '- Mỹ thuật & Ký họa tay Rough.js (`SketchViz`): `const viz = SketchViz.drawGoldenRatio("#sim", { title: "...", steps: 6 })` (xoắn ốc tỷ lệ vàng Fibonacci), `const viz = SketchViz.drawPerspectiveBox("#sim", { title: "...", mode: "2-point"|"1-point" })` (lưới phối cảnh 1 hoặc 2 điểm tụ & đường chân trời), `const viz = SketchViz.drawHumanScale("#sim", { title: "...", mode: "eight-heads"|"modulor" })` (tỷ lệ cơ thể 8 đầu / thước nhân trắc Modulor) → gọi `viz.setProgress(p)`.',
        '- Đồ họa & UI/UX (`DesignViz`): `DesignViz.wcagContrast("#sim", { title, pairs: [{ fg, bg, label, sample }] })`, `DesignViz.colorWheel("#sim", { title, baseHue: 210, harmony: "complementary"|"analogous"|"triadic"|"split-comp"|"tetradic"|"monochromatic" })`, `DesignViz.palette603010("#sim", { title, dominant: { hex, label }, secondary: { hex, label }, accent: { hex, label } })`, `DesignViz.bezierLab("#sim", { title, p0, p1, p2, p3 })`, `DesignViz.typeGrid("#sim", { title, columns: 12, baseSizePx: 16, ratio: 1.618 })` → gọi `.setProgress(p)`.',
        '- Kiến trúc & Nội thất (`InteriorViz`): `InteriorViz.lotSetback(...)`, `InteriorViz.floorPlan(...)`, `InteriorViz.sectionCut(...)`, `InteriorViz.glazingOptics(...)`, `InteriorViz.lighting3d(...)`, `InteriorViz.materialBoard(...)` → gọi `.setProgress(p)`.',
      ].join('\n'),
    );
  }

  // 10. WaveViz (Digital Timing) & CivilViz / ProjectViz (Civil / CPM / EVM / BOQ)
  if (/xung số|giản đồ xung|\bi2c\b|\bspi\b|\buart\b|\bscl\b|\bsda\b|flip-flop|wavedrom|vi điều khiển/.test(text)) {
    toolkitParts.push(
      'THƯ VIỆN HỖ TRỢ TÙY CHỌN — GIẢN ĐỒ XUNG SỐ LOGIC 0/1 (`window.WaveViz` — CẤM dùng `PhysicsViz.oscilloscope` sóng sin!): `WaveViz.timing("#sim", { title: "Giản đồ xung I2C", signals: [{ name: "SCL", wave: "1p........" }, { name: "SDA", wave: "10=======0", data: ["1","0","0","1","0","0","0","W:0"] }, { name: "TRẠNG THÁI", wave: "=.=......=", data: ["IDLE","START","ADDR 0x48 + R/W=0","ACK"] }] })` → gọi `.setProgress(p)`.',
    );
  }
  if (
    /đường găng|\bcpm\b|gantt|tiến độ thi công|quản lý xây dựng|s-curve|\bevm\b|\bcpi\b|\bspi\b|dự toán|\bboq\b|áo đường|tcvn 4054|cốt thép|btct|tcvn 5574|nút giao|đèn tín hiệu|cấp nước|thoát nước|thủy lực|epanet|swmm/.test(text)
  ) {
    toolkitParts.push(
      [
        'THƯ VIỆN HỖ TRỢ TÙY CHỌN — KỸ THUẬT XÂY DỰNG & QUẢN LÝ DỰ ÁN (`window.CivilViz` & `window.ProjectViz`):',
        '- `CivilViz.roadSection(...)`, `CivilViz.rebarSection(...)`, `CivilViz.intersectionSim(...)`, `CivilViz.hydraulicNet("#sim", { title, minPressureM: 15, nodes: [{ id: "Trạm bơm", x: 60, y: 156, elevM: 0, headM: 45, isPump: true }, { id: "N1", x: 200, y: 86, elevM: 0, headM: 38 }], pipes: [{ from: "Trạm bơm", to: "N1", dn: 300, q: 70 }] })`, `ProjectViz.cpmGantt("#sim", { unit: "ngày", tasks: [{ id: "A", name: "...", dur: 3, deps: [] }] })`, `ProjectViz.evmCurve(...)`, `ProjectViz.boqTable(...)` → gọi `.setProgress(p)`.',
      ].join('\n'),
    );
  }

  // 11. FinanceViz — triggered by genuine Finance/Accounting/Banking/Monetary/Logistics/Microeconomics keywords in the beat's OWN content!
  if (
    sceneKind === 't-account' ||
    sceneKind === 'chart-finance' ||
    /tài khoản chữ t|sổ chữ t|định khoản|bút toán|thông tư 200|bảng cân đối kế toán|nến nhật|\bohlc\b|sankey|dòng tiền tài chính|\bnpv\b|\birr\b|wacc|thời gian hoàn vốn|incoterms|\bfob\b|\bcif\b|\bddp\b|\bexw\b|xuất nhập khẩu|chuỗi cung ứng|\bcbdc\b|tiền tệ|tiền mặt|tiền gửi|khối tiền|tiền rộng|ngân hàng trung ương|ngân hàng thương mại|phát hành tiền|thanh toán|đồ thị cung\s*[-–/]\s*cầu|đường cung|đường cầu|giá trần|giá sàn|cân bằng thị trường/.test(text)
  ) {
    const hasMoneyFigures =
      /(?:^|[^\p{L}\p{N}])\d+(?:[.,]\d+)?\s*(?:%|tỷ|triệu|nghìn|ngàn|k|usd|vnđ|vnd|đồng|tr|\$)(?=$|[^\p{L}\p{N}])|(?:^|[^\p{L}\p{N}])(?:tk|tài khoản)\s*\d{3}(?=$|[^\p{L}\p{N}])/iu.test(
        text,
      );
    toolkitParts.push(
      [
        'THƯ VIỆN HỖ TRỢ TÙY CHỌN — TÀI CHÍNH, KINH TẾ VI MÔ, NGÂN HÀNG, KẾ TOÁN & LOGISTICS (`window.FinanceViz`):',
        hasMoneyFigures
          ? '- `FinanceViz.sankey(...)` (dòng chảy tiền tệ/tài sản), `FinanceViz.tAccountLedger("#sim", { title: "...", unit: " tỷ", accounts: [{ code: "TK...", name: "...", debits: [{ label: "...", amount: 100 }], credits: [] }] })` (BẮT BUỘC truyền đúng key `accounts: [...]`, CẤM bịa key `leftRows`/`rightRows`!), `FinanceViz.npvCashflow(...)`, `FinanceViz.candlestick("#sim", { title: "...", maPeriod: 4, candles: [{ t: "T1", o: 48, h: 49, l: 44, c: 45 }] })` (BẮT BUỘC truyền mảng `candles` khớp kịch bản!), `FinanceViz.incoterms(...)`, `FinanceViz.supplyDemand("#sim", { title: "...", priceCeiling: true })` → gọi `.setProgress(p)`.'
          : '- `FinanceViz.supplyDemand("#sim", { title: "...", eqLabel: "E (Q*, P*)", priceCeiling: { label: "P_max", shortageLabel: "THIẾU HỤT (Qd > Qs)" } })` (hoặc `priceFloor: { label: "P_min", surplusLabel: "DƯ THỪA (Qs > Qd)" }`), `FinanceViz.candlestick("#sim", { title: "...", maPeriod: 4, candles: [{ t: "T1", o: 48, h: 49, l: 44, c: 45 }] })` (BẮT BUỘC truyền mảng `candles`!), `FinanceViz.sankey(...)`, `FinanceViz.incoterms(...)` → gọi `.setProgress(p)`. (LƯU Ý: Cảnh định tính KHÔNG có số tiền → CẤM gọi `FinanceViz.tAccountLedger`!)',
      ].join('\n'),
    );
  }

  // 12. WhiteboardViz — Animated Dry-Erase Marker Explainer
  if (
    opts.artStyleId === 'edu-whiteboard' ||
    opts.artStyleId === 'classic-whiteboard' ||
    /bảng trắng|whiteboard|bút lông/.test(text)
  ) {
    toolkitParts.push(
      [
        'THƯ VIỆN HỖ TRỢ TÙY CHỌN — BẢNG TRẮNG BÚT LÔNG (`window.WhiteboardViz` — 60fps `setProgress(p)`):',
        '- `WhiteboardViz.sketchFlow("#wb-box", { title: "...", steps: [...] })` hoặc `WhiteboardViz.conceptPin("#wb-box", { title: "...", centerLabel: "...", callouts: [...] })` → gọi `.setProgress(p)`.',
      ].join('\n'),
    );
  }

  // 13. DomainIcons — rich multi-faculty vector icon catalog for non-tech lectures
  if (opts.channelDnaId !== 'tech-canvas') {
    const iconCatalog =
      opts.channelDnaId === 'accounting-finance'
        ? '"bank", "coin", "wallet", "ledger", "briefcase", "chart-up", "chart-down", "target", "scale", "shield"'
        : '"bank", "coin", "wallet", "ledger", "heart", "dna", "plane", "compass", "scale", "scroll", "shield", "briefcase", "target"';
    toolkitParts.push(
      `BỘ ICON VECTOR CHUYÊN NGÀNH (\`window.DomainIcons\` — CẤM dùng \`TechIcons\` máy chủ IT): \`DomainIcons.mount("#id", "bank", { size: 38 })\` hoặc \`DomainIcons.mountSvg(gEl, "coin", { size: 36 })\`. Icon có sẵn: ${iconCatalog}.`,
    );
  }

  return toolkitParts;
}

export async function generateH5SceneWithSettings(
  settings: StudioProviderSettings,
  input: GenerateH5Input,
): Promise<GenerateH5Result> {
  if (settings.providerId === 'demo') {
    throw new Error(
      'Chưa kết nối API Key AI (Gemini / OpenAI / DeepSeek). Vui lòng gắn API Key trước khi vẽ hoạt hình H5.',
    );
  }

  const beatContentForDna = `${input.beat.title} ${input.beat.narration} ${(input.beat.diagramLabels ?? []).join(' ')} ${input.sourceExcerpt ?? ''}`;
  // Episode-invariant DNA & DomainPack: resolved strictly from episode-level domain + projectTitle (+ opening of fullSourceText)
  // so 1) an SQL lesson with a "bank transfer" example never flips mid-episode into Finance DNA, and
  // 2) `buildH5SystemPrompt` stays 100% byte-for-byte identical across all 15 beats -> guaranteed 75% Gemini Implicit Prefix Cache hit!
  const episodeContextHint = `${input.projectTitle} ${(input.fullSourceText ?? '').slice(0, 600)}`;
  const episodeDomainPack = resolveDomainPack(input.domain, episodeContextHint);
  const episodeChannelDna = resolveChannelDna(input.domain, input.projectTitle, (input.fullSourceText ?? '').slice(0, 600));
  const domainPack = episodeDomainPack;
  const channelDna = episodeChannelDna;
  const parsedRefImg = parseDataUrl(input.referenceImageDataUrl);

  // ONLY treat the actual FINAL beat as the closing outro bridge when totalBeats is known
  // AND never override an explicit technical 3D / code / circuit / math simulation beat unless its title actually signals a closing summary!
  const hasClosingTitleKeyword =
    /tổng kết|kết luận|cầu nối|tập tiếp theo|tập sau|kêu gọi hành động|ghi nhớ cốt lõi|takeaway|outro|summary/i.test(
      input.beat.title || '',
    );
  const isExplicitTechnicalSimBeat =
    input.beat.sceneKind === 'simulation-3d' ||
    input.beat.sceneKind === 'simulation-math' ||
    input.beat.sceneKind === 'algo-code' ||
    input.beat.sceneKind === 'circuit-physics' ||
    input.beat.sceneKind === 'chem-molecule' ||
    input.beat.sceneKind === 'biomed-anatomy';
  const isClosingScene = isExplicitTechnicalSimBeat
    ? hasClosingTitleKeyword
    : input.totalBeats && input.totalBeats >= 3
      ? input.beatIndex === input.totalBeats - 1
      : hasClosingTitleKeyword;

  // HYBRID ARCHITECTURE (OpenMAIC-inspired):
  // Route deterministic numeric charts, maps, matrices & system-architecture graphs through Scene DSL;
  // keep closing/summary scenes, comparisons, simulations, code/prompt demos & creative explanations in Creative Raw H5!
  // Never hijack a beat into a static 2D Scene DSL chart/card when Episode Visual Variety assigned an interactive simulation engine!
  const prefEngine = input.varietyPlan?.preferredSimEngine ?? '';
  const hasInteractiveSimEngine =
    /^(?:ThreeViz\.|SimViz\.|WhiteboardViz\.|MetaphorViz\.|EditorialViz\.|PhysicsViz\.|WaveViz\.|ChemViz\.|BioMedViz\.|MathViz\.|AlgoViz\.|DesignViz\.|InteriorViz\.|CivilViz\.|SketchViz\.|ProjectViz\.|HospitalityViz\.|HanziViz\.|GeoViz\.urbanZoning|FinanceViz\.(?:candlestick|sankey|npvCashflow|incoterms|supplyDemand))/.test(
      prefEngine,
    ) || prefEngine === 'custom-svg-metaphor';
  const useStructured =
    !hasInteractiveSimEngine &&
    shouldUseStructuredDsl({
      renderMode: input.renderMode ?? 'auto',
      h5Mode: input.h5Mode,
      isClosingScene,
      hasReferenceImage: Boolean(parsedRefImg),
      sceneKind: input.beat.sceneKind,
      domain: input.domain,
      projectTitle: input.projectTitle,
      beatTitle: input.beat.title,
      narration: input.beat.narration,
      customInstruction: input.customInstruction,
    });

  const groundingSourceText =
    input.fullSourceText?.trim() ||
    input.sourceExcerpt?.trim() ||
    input.beat.sourceExcerpt?.trim() ||
    '';
  const beatNarrationForGrounding = [input.beat.narration, ...(input.beat.diagramLabels ?? [])]
    .filter(Boolean)
    .join(' ');

  // Server-Side ELK Deterministic Diagram Fast-Path (0-overlap graph/ERD/flowchart/architecture + Camera Focus + Data Packets!)
  // Triggered strictly when the beat is a genuine multi-node flow/ERD/architecture/state-machine AND `elk-diagram` is NOT banned
  // by Episode Visual Variety (so consecutive scenes stay visually diverse!).
  const elkBeatHay = `${input.beat.title} ${input.beat.narration} ${(input.beat.diagramLabels ?? []).join(' ')}`.toLowerCase();
  const isElkFlowCandidate =
    !channelDna.forbidTechBoxes &&
    !hasInteractiveSimEngine &&
    (input.renderMode ?? 'auto') !== 'creative' &&
    input.h5Mode !== 'opening-intro' &&
    !isClosingScene &&
    !parsedRefImg &&
    input.beat.sceneKind !== 'data-chart' &&
    input.beat.sceneKind !== 'simulation-3d' &&
    !isMathOrGeometryTopic(elkBeatHay) &&
    !(input.varietyPlan?.bannedDslTemplates ?? []).includes('elk-diagram') &&
    (input.varietyPlan?.stagingId === 'center-hero-diagram' ||
      input.varietyPlan?.stagingId === 'visual-left-notes-right' ||
      input.beat.sceneKind === 'architecture-flow' ||
      input.beat.sceneKind === 'concept-diagram') &&
    /luồng|quy trình|sơ đồ|kiến trúc|rẽ nhánh|trạng thái|kích hoạt|biến cố|liên bảng|erd|quan hệ|pipeline|workflow|after.*instead|cơ chế|mô hình|chu trình|vòng đời|xử lý giao dịch|cô lập|mức cô lập|kỹ thuật khóa|slock|xlock|ulock|deadlock|dirty read|phantom|non-repeatable|tương tranh/i.test(
      elkBeatHay,
    ) &&
    !/cú pháp|create\s+(?:trigger|proc|view)|alter\s+|drop\s+|sp_helptext/i.test(elkBeatHay);

  if (isElkFlowCandidate && settings.providerId === 'gemini') {
    try {
      const elkSystemPrompt = buildElkDiagramSystemPrompt(input.groundingMode);
      const elkGroundingDirective = buildH5GroundingDirective({
        mode: input.groundingMode,
        sourceRef: input.beat.sourceRef,
        sourceAnchor: input.beat.sourceAnchor,
        sourceExcerpt: input.sourceExcerpt ?? input.beat.sourceExcerpt,
      });
      const elkUserPrompt = [
        formatPromptDisciplineContext(input.domain, channelDna),
        `Bài giảng: ${input.projectTitle}`,
        input.beatIndex !== undefined && input.totalBeats
          ? `Vị trí: Cảnh ${input.beatIndex + 1}/${input.totalBeats}`
          : '',
        `Tiêu đề cảnh: ${input.beat.title}`,
        `Lời thuyết minh: "${input.beat.narration}"`,
        input.beat.diagramLabels?.length ? `Từ khóa trọng tâm: ${input.beat.diagramLabels.join(', ')}` : '',
        elkGroundingDirective,
        input.varietyPlan?.stagingId === 'center-hero-diagram'
          ? 'Bố cục toàn khung: hãy để `notes: []` để sơ đồ ELK chiếm trọn màn hình 16:9!'
          : 'Kèm 2–3 `notes` mở ngắn gọn bên phải để giải thích từng bước sơ đồ.',
        input.customInstruction?.trim() ? `Yêu cầu giảng viên: ${input.customInstruction.trim()}` : '',
        'Xuất DUY NHẤT 1 đối tượng JSON `elk-diagram` hợp lệ.',
      ]
        .filter(Boolean)
        .join('\n');

      const elkGem = await callGeminiOptimized({
        settings,
        systemPrompt: elkSystemPrompt,
        userPrompt: elkUserPrompt,
        taskKind: 'h5',
        temperature: input.groundingMode === 'strict-source' ? 0.14 : 0.28,
        responseMimeType: 'application/json',
        timeoutMs: 36_000,
      });
      const parsedElk = parseAndValidateElkSpec(elkGem.text);
      if (parsedElk.ok) {
        const compiledElk = await compileElkDiagramToH5(parsedElk.spec, {
          themeId: input.themeId,
          aspectRatio: input.aspectRatio,
        });
        const elkGrounding = auditH5Grounding({
          html: compiledElk,
          sourceText: groundingSourceText,
          beatNarration: beatNarrationForGrounding,
          mode: input.groundingMode,
        });
        const elkBrowser = await verifyH5InBrowser({
          html: compiledElk,
          themeId: input.themeId,
          brandPaletteId: input.brandPaletteId,
          channelDnaId: channelDna.id,
          artStyleId: input.artStyleId,
          checkBothAspectRatios: true,
        });
        if (elkGrounding.ok && (!elkBrowser || elkBrowser.ok)) {
          return {
            h5Html: compiledElk,
            compiledFromDsl: 'elk-diagram',
            groundingAudit: elkGrounding,
            browserAudit: elkBrowser,
            usage: computeUsage(
              settings,
              elkGem.inputTokens,
              elkGem.outputTokens,
              `Biên dịch sơ đồ ELK (0-overlap + Camera Zoom): ${input.beat.title}`,
              {
                cachedInputTokens: elkGem.cachedInputTokens,
                thinkingTokens: elkGem.thinkingTokens,
                stage: 'h5',
              },
            ),
            usedFallback: false,
          };
        }
      }
    } catch {
      // Gracefully fall through to normal pipeline if ELK JSON generation fails
    }
  }

  // Live Code + Table Simulation Fast-Path (`MotionKit.codeWalkthrough` + `MotionKit.tableSim`)
  // Turns 25–50s fragile raw HTML SQL/code walkthroughs into ~4s, ~2.4k-token 0-defect animated simulations!
  const isLiveCodeSimCandidate =
    !channelDna.forbidTechBoxes &&
    !isElkFlowCandidate &&
    (input.renderMode ?? 'auto') !== 'creative' &&
    input.h5Mode !== 'opening-intro' &&
    !isClosingScene &&
    !parsedRefImg &&
    input.beat.sceneKind !== 'data-chart' &&
    input.beat.sceneKind !== 'simulation-3d' &&
    !(input.varietyPlan?.bannedDslTemplates ?? []).includes('live-code-sim') &&
    (input.beat.sceneKind === 'algo-code' ||
      /create\s+(?:trigger|proc|view|table)|alter\s+trigger|raiserror|rollback\s+transaction|try\.\.\.catch|begin\s+tran|select\s+.*from\s+inserted|mô phỏng.*(?:code|lệnh|trigger|sql)|ví dụ\s+\d|thực thi.*(?:lệnh|trigger|thủ tục)/i.test(
        elkBeatHay,
      ));

  if (isLiveCodeSimCandidate && settings.providerId === 'gemini') {
    try {
      const simSystemPrompt = buildLiveCodeSimSystemPrompt(input.groundingMode);
      const simGroundingDirective = buildH5GroundingDirective({
        mode: input.groundingMode,
        sourceRef: input.beat.sourceRef,
        sourceAnchor: input.beat.sourceAnchor,
        sourceExcerpt: input.sourceExcerpt ?? input.beat.sourceExcerpt,
      });
      const simUserPrompt = [
        formatPromptDisciplineContext(input.domain, channelDna),
        `Bài giảng: ${input.projectTitle}`,
        input.beatIndex !== undefined && input.totalBeats
          ? `Vị trí: Cảnh ${input.beatIndex + 1}/${input.totalBeats}`
          : '',
        `Tiêu đề cảnh: ${input.beat.title}`,
        `Lời thuyết minh: "${input.beat.narration}"`,
        input.beat.diagramLabels?.length ? `Từ khóa trọng tâm: ${input.beat.diagramLabels.join(', ')}` : '',
        simGroundingDirective,
        input.customInstruction?.trim() ? `Yêu cầu giảng viên: ${input.customInstruction.trim()}` : '',
        'Xuất DUY NHẤT 1 đối tượng JSON `live-code-sim` hợp lệ.',
      ]
        .filter(Boolean)
        .join('\n');

      const simGem = await callGeminiOptimized({
        settings,
        systemPrompt: simSystemPrompt,
        userPrompt: simUserPrompt,
        taskKind: 'h5',
        temperature: input.groundingMode === 'strict-source' ? 0.14 : 0.25,
        responseMimeType: 'application/json',
        timeoutMs: 36_000,
      });
      const parsedSim = parseAndValidateLiveCodeSimSpec(simGem.text);
      if (parsedSim.ok) {
        const compiledSim = compileLiveCodeSimToH5(parsedSim.spec, {
          themeId: input.themeId,
          aspectRatio: input.aspectRatio,
        });
        const simGrounding = auditH5Grounding({
          html: compiledSim,
          sourceText: groundingSourceText,
          beatNarration: beatNarrationForGrounding,
          mode: input.groundingMode,
        });
        const simBrowser = await verifyH5InBrowser({
          html: compiledSim,
          themeId: input.themeId,
          brandPaletteId: input.brandPaletteId,
          channelDnaId: channelDna.id,
          artStyleId: input.artStyleId,
          checkBothAspectRatios: true,
        });
        if (simGrounding.ok && (!simBrowser || simBrowser.ok)) {
          return {
            h5Html: compiledSim,
            compiledFromDsl: 'live-code-sim',
            groundingAudit: simGrounding,
            browserAudit: simBrowser,
            usage: computeUsage(
              settings,
              simGem.inputTokens,
              simGem.outputTokens,
              `Mô phỏng Code & Bảng sống (MotionKit): ${input.beat.title}`,
              {
                cachedInputTokens: simGem.cachedInputTokens,
                thinkingTokens: simGem.thinkingTokens,
                stage: 'h5',
              },
            ),
            usedFallback: false,
          };
        }
      }
    } catch {
      // Gracefully fall through to normal pipeline
    }
  }

  const hasNextSeriesEpisode = Boolean(input.nextSeriesEpisode && input.nextSeriesEpisode.title?.trim());
  // Always use `takeaway-bridge` when a real next textbook chapter bridge is required;
  // for standalone single lectures, only use `takeaway-bridge` on 1 out of 3 projects so closing slides stay creative & diverse!
  const useTakeawayBridgeFastPath =
    hasNextSeriesEpisode || input.episodeOrdinal === undefined || input.episodeOrdinal % 3 === 0;

  // Closing-Scene Fast-Path (`takeaway-bridge`):
  // Turns 50s timeout-prone raw HTML closing slides into ~3s, ~65đ 0-defect editorial takeaways
  // (ONLY rendering `nextEpisode` bridge when the lecture actually belongs to a TextbookSeries with a next chapter!)
  if (
    isClosingScene &&
    useTakeawayBridgeFastPath &&
    (input.renderMode ?? 'auto') !== 'creative' &&
    input.h5Mode !== 'opening-intro' &&
    !parsedRefImg &&
    !input.customInstruction?.trim() &&
    settings.providerId === 'gemini'
  ) {
    try {
      const closingSystemPrompt = buildSceneDslSystemPrompt(input.groundingMode);
      const closingGrounding = buildH5GroundingDirective({
        mode: input.groundingMode,
        sourceRef: input.beat.sourceRef,
        sourceAnchor: input.beat.sourceAnchor,
        sourceExcerpt: input.sourceExcerpt ?? input.beat.sourceExcerpt,
      });
      const closingBridgeInstruction = hasNextSeriesEpisode
        ? `BẮT BUỘC dùng template \`"takeaway-bridge"\` — tổng hợp ngắn gọn 2–3 ý cốt lõi của bài học này VÀ điền \`nextEpisode\` dẫn sang ĐÚNG bài học kế tiếp trong giáo trình: "${input.nextSeriesEpisode!.episodeCode} — ${input.nextSeriesEpisode!.title}". Xuất DUY NHẤT 1 đối tượng JSON hợp lệ.`
        : 'BẮT BUỘC dùng template `"takeaway-bridge"` — tổng hợp ngắn gọn quy tắc cốt lõi (`coreRule`) và 2–3 điểm ghi nhớ / ứng dụng thực hành (`keyPillars`). ĐÂY LÀ BÀI GIẢNG ĐƠN LẺ ĐỘC LẬP (KHÔNG THEO CHUỖI CHƯƠNG MỤC) → TUYỆT ĐỐI CẤM tạo trường `nextEpisode`, CẤM ghi "Bài học tiếp theo / Tập tiếp theo"! Xuất DUY NHẤT 1 đối tượng JSON hợp lệ.';
      const closingUserPrompt = [
        formatPromptDisciplineContext(input.domain, channelDna),
        `Bài giảng: ${input.projectTitle}`,
        input.beatIndex !== undefined && input.totalBeats
          ? `Vị trí: Cảnh ${input.beatIndex + 1}/${input.totalBeats} (Cảnh tổng kết cuối bài)`
          : '',
        `Tiêu đề cảnh: ${input.beat.title}`,
        `Lời thuyết minh: "${input.beat.narration}"`,
        input.beat.diagramLabels?.length ? `Từ khóa trọng tâm: ${input.beat.diagramLabels.join(', ')}` : '',
        closingGrounding,
        closingBridgeInstruction,
      ]
        .filter(Boolean)
        .join('\n');

      const closingGem = await callGeminiOptimized({
        settings,
        systemPrompt: closingSystemPrompt,
        userPrompt: closingUserPrompt,
        taskKind: 'h5',
        temperature: input.groundingMode === 'strict-source' ? 0.14 : 0.25,
        responseMimeType: 'application/json',
        timeoutMs: 30_000,
      });
      const parsedClosing = parseAndValidateSceneDsl(closingGem.text);
      if (parsedClosing.ok) {
        const safeClosingSpec = normalizeClosingTakeawaySpec(parsedClosing.spec, input.nextSeriesEpisode);
        const compiledClosing = compileSceneDslToH5(safeClosingSpec, {
          themeId: input.themeId,
          aspectRatio: input.aspectRatio,
          channelDnaId: channelDna.id,
          domain: input.domain,
          beatIndex: input.beatIndex,
          allowNextEpisodeBridge: hasNextSeriesEpisode,
        });
        const closingAudit = auditH5Grounding({
          html: compiledClosing,
          dslSpec: safeClosingSpec,
          sourceText: groundingSourceText,
          beatNarration: beatNarrationForGrounding,
          mode: input.groundingMode,
        });
        const closingBrowser = await verifyH5InBrowser({
          html: compiledClosing,
          themeId: input.themeId,
          brandPaletteId: input.brandPaletteId,
          channelDnaId: channelDna.id,
          artStyleId: input.artStyleId,
          checkBothAspectRatios: true,
        });
        if (closingAudit.ok && (!closingBrowser || closingBrowser.ok)) {
          return {
            h5Html: compiledClosing,
            compiledFromDsl: parsedClosing.spec.template,
            groundingAudit: closingAudit,
            browserAudit: closingBrowser,
            usage: computeUsage(
              settings,
              closingGem.inputTokens,
              closingGem.outputTokens,
              `Biên dịch cảnh tổng kết (${parsedClosing.spec.template}): ${input.beat.title}`,
              {
                cachedInputTokens: closingGem.cachedInputTokens,
                thinkingTokens: closingGem.thinkingTokens,
                stage: 'h5',
              },
            ),
            usedFallback: false,
          };
        }
      }
    } catch {
      // Gracefully fall through to normal pipeline if closing JSON fails
    }
  }

  if (useStructured) {
    const dslSystemPrompt = buildSceneDslSystemPrompt(input.groundingMode);
    const dslGroundingDirective = buildH5GroundingDirective({
      mode: input.groundingMode,
      sourceRef: input.beat.sourceRef,
      sourceAnchor: input.beat.sourceAnchor,
      sourceExcerpt: input.sourceExcerpt ?? input.beat.sourceExcerpt,
    });
    const dslTemp = input.groundingMode === 'strict-source' ? 0.12 : 0.35;
    const baseDslUserPrompt = [
      formatPromptDisciplineContext(input.domain, channelDna),
      `Bài giảng: ${input.projectTitle}`,
      input.beatIndex !== undefined && input.totalBeats
        ? `Vị trí: Cảnh ${input.beatIndex + 1}/${input.totalBeats}`
        : '',
      `Tiêu đề cảnh: ${input.beat.title}`,
      `Lời thuyết minh: "${input.beat.narration}"`,
      input.beat.diagramLabels?.length ? `Từ khóa trọng tâm: ${input.beat.diagramLabels.join(', ')}` : '',
      dslGroundingDirective,
      isClosingScene
        ? hasNextSeriesEpisode
          ? `YÊU CẦU CẢNH KẾT THÚC / TỔNG KẾT THEO CHƯƠNG MỤC: Hãy ưu tiên chọn template "takeaway-bridge" (chốt 1 nguyên tắc cốt lõi + tối đa 2-3 ý ngắn + điền \`nextEpisode\` dẫn sang ĐÚNG bài kế tiếp trong giáo trình: "${input.nextSeriesEpisode!.episodeCode} — ${input.nextSeriesEpisode!.title}")!`
          : 'YÊU CẦU CẢNH KẾT THÚC BÀI GIẢNG ĐƠN LẺ: Hãy ưu tiên chọn template "takeaway-bridge" (chốt 1 nguyên tắc cốt lõi + tối đa 2-3 điểm ghi nhớ/ứng dụng ngắn) — TUYỆT ĐỐI CẤM điền `nextEpisode` hay ghi "Bài học tiếp theo / Tập tiếp theo" vì đây chỉ là 1 bài giảng độc lập!'
        : '',
      input.beat.sceneKind === 'data-chart'
        ? 'YÊU CẦU BIỂU ĐỒ SỐ LIỆU: Hãy ưu tiên chọn template biểu đồ ChartViz thật ("chart-bar", "chart-line", "chart-waterfall" hoặc "chart-donut") với số liệu ĐÚNG NGUYÊN VĂN từ tài liệu gốc & lời thuyết minh — KHÔNG dùng "comparison-vs" và KHÔNG bịa thêm số liệu!'
        : '',
      input.beat.sceneKind === 't-account'
        ? 'YÊU CẦU KẾ TOÁN CHỮ T: BẮT BUỘC chọn template "t-account-ledger" để vẽ Sổ Chữ T cân đối Nợ/Có — TUYỆT ĐỐI CẤM chọn "architecture-flow"!'
        : '',
      input.beat.sceneKind === 'swimlane-process'
        ? 'YÊU CẦU SƠ ĐỒ SWIMLANE ĐA LÀN: BẮT BUỘC chọn template "swimlane-handoff" và biểu diễn ĐẦY ĐỦ TẤT CẢ CÁC LÀN (2–5 làn bộ phận/vai trò) đúng nguyên văn tài liệu gốc — TUYỆT ĐỐI CẤM gộp thành 2 cột "comparison-vs"!'
        : '',
      input.varietyPlan && input.varietyPlan.bannedDslTemplates.length > 0 && !isClosingScene
        ? `CHỐNG LẶP TOÀN TẬP: Các template sau ĐÃ DÙNG ở cảnh khác trong tập này — CẤM chọn lại: ${input.varietyPlan.bannedDslTemplates.join(', ')}. Ưu tiên dùng "${input.varietyPlan.reservedRescueTemplate}" hoặc 1 template chưa xuất hiện!`
        : '',
      input.customInstruction?.trim() ? `Yêu cầu giảng viên: ${input.customInstruction.trim()}` : '',
      'Hãy chọn đúng 1 template phù hợp nhất và trả về DUY NHẤT JSON Scene DSL hợp lệ (TUYỆT ĐỐI KHÔNG tự bịa công thức toán học hay số phần trăm % nếu tài liệu gốc không có).',
    ]
      .filter(Boolean)
      .join('\n');

    const invokeDslOnce = async (promptToSend: string) => {
      let rawJson = '';
      let inTok = 0;
      let outTok = 0;
      let cachedIn = 0;
      let thinkTok = 0;
      let modelUsed = settings.model;

      if (settings.providerId === 'antigravity-cli') {
        const fastModel = resolveFastAgyModel(settings.model);
        modelUsed = fastModel || settings.model;
        const agyRes = await callAgyCli({
          systemPrompt: dslSystemPrompt,
          userPrompt: promptToSend,
          model: fastModel,
          binaryPath: settings.baseUrl,
          effort: 'low',
          timeoutMs: 90_000,
        });
        rawJson = agyRes.text;
        inTok = agyRes.inputTokens;
        outTok = agyRes.outputTokens;
        cachedIn = agyRes.cachedInputTokens;
        thinkTok = agyRes.thinkingTokens;
      } else if (settings.providerId === 'gemini') {
        const gem = await callGeminiOptimized({
          settings,
          systemPrompt: dslSystemPrompt,
          userPrompt: promptToSend,
          taskKind: 'h5',
          temperature: dslTemp,
          responseMimeType: 'application/json',
          timeoutMs: 40_000,
        });
        rawJson = gem.text;
        inTok = gem.inputTokens;
        outTok = gem.outputTokens;
        cachedIn = gem.cachedInputTokens;
        thinkTok = gem.thinkingTokens;
      } else if (settings.providerId === 'ollama-local') {
        const ollamaHost =
          settings.baseUrl.replace(/\/+$/, '').replace(/\/v1$/i, '') || 'http://127.0.0.1:11434';
        const res = await fetch(`${ollamaHost}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(120_000),
          body: JSON.stringify({
            model: settings.model,
            stream: false,
            format: 'json',
            think: false,
            options: { temperature: dslTemp, num_ctx: 4096, num_predict: 1200 },
            messages: [
              { role: 'system', content: dslSystemPrompt },
              { role: 'user', content: promptToSend },
            ],
          }),
        });
        if (!res.ok) throw new Error(`ollama-local HTTP ${res.status}`);
        const data = (await res.json()) as {
          message?: { content?: string };
          prompt_eval_count?: number;
          eval_count?: number;
        };
        rawJson = (data.message?.content ?? '').replace(/<think>[\s\S]*?<\/think>/gi, '');
        inTok = data.prompt_eval_count ?? Math.round((dslSystemPrompt.length + promptToSend.length) / 4);
        outTok = data.eval_count ?? Math.round(rawJson.length / 4);
      } else {
        const base = settings.baseUrl.replace(/\/+$/, '');
        const endpoint = base.endsWith('/v1') ? `${base}/chat/completions` : `${base}/v1/chat/completions`;
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (settings.apiKey) headers.Authorization = `Bearer ${settings.apiKey}`;
        const res = await fetch(endpoint, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            model: settings.model,
            temperature: dslTemp,
            messages: [
              { role: 'system', content: dslSystemPrompt },
              { role: 'user', content: promptToSend },
            ],
          }),
        });
        if (!res.ok) throw new Error(`${settings.providerId} HTTP ${res.status}`);
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
          usage?: { prompt_tokens?: number; completion_tokens?: number };
        };
        rawJson = data.choices?.[0]?.message?.content ?? '';
        inTok = data.usage?.prompt_tokens ?? Math.round((dslSystemPrompt.length + promptToSend.length) / 4);
        outTok = data.usage?.completion_tokens ?? Math.round(rawJson.length / 4);
      }
      return { rawJson, inTok, outTok, cachedIn, thinkTok, modelUsed };
    };

    try {
      let totalInTok = 0;
      let totalOutTok = 0;
      let totalCachedIn = 0;
      let totalThinkTok = 0;
      let lastModelUsed = settings.model;
      let lastDslErrors: string[] = [];
      let lastCompiled: string | null = null;
      let lastSpecTemplate: SceneDslTemplateId | null = null;
      let lastGroundingAudit: H5GroundingAuditResult | undefined;

      for (let dslAttempt = 0; dslAttempt < 2; dslAttempt++) {
        const promptForAttempt =
          dslAttempt === 0
            ? baseDslUserPrompt
            : `${baseDslUserPrompt}\n\n[BẮT BUỘC SỬA LỖI BỊA ĐẶT TÀI LIỆU GỐC — LẦN THỬ TRƯỚC BỊ TỪ CHỐI VÌ]:\n- ${lastDslErrors.join('\n- ')}\nHãy xuất lại JSON Scene DSL mới, XÓA SẠCH mọi công thức bịa (bỏ hẳn trường "formula") và mọi con số % bịa không có trong trích đoạn gốc!`;

        const dslRes = await invokeDslOnce(promptForAttempt);
        totalInTok += dslRes.inTok;
        totalOutTok += dslRes.outTok;
        totalCachedIn += dslRes.cachedIn;
        totalThinkTok += dslRes.thinkTok;
        lastModelUsed = dslRes.modelUsed;

        const parsed = parseAndValidateSceneDsl(dslRes.rawJson);
        if (!parsed.ok) {
          lastDslErrors = [parsed.error];
          continue;
        }
        const bannedDsls = !isClosingScene ? (input.varietyPlan?.bannedDslTemplates ?? []) : [];
        if (bannedDsls.includes(parsed.spec.template)) {
          lastDslErrors = [
            `Template "${parsed.spec.template}" đã dùng ở cảnh trước trong cùng tập — BẮT BUỘC chọn template khác (ưu tiên "${input.varietyPlan?.reservedRescueTemplate ?? 'comparison-vs'}")!`,
          ];
          continue;
        }

        let activeSpec = normalizeClosingTakeawaySpec(parsed.spec, input.nextSeriesEpisode);
        let compiled = compileSceneDslToH5(activeSpec, {
          themeId: input.themeId,
          aspectRatio: input.aspectRatio,
          channelDnaId: channelDna.id,
          domain: input.domain,
          beatIndex: input.beatIndex,
          allowNextEpisodeBridge: hasNextSeriesEpisode,
        });
        let quality = auditH5SceneQuality(compiled);
        let groundingAudit = auditH5Grounding({
          html: compiled,
          dslSpec: activeSpec,
          sourceText: groundingSourceText,
          beatNarration: beatNarrationForGrounding,
          mode: input.groundingMode,
        });

        // Belt-and-suspenders safety net on retry: if steps-checklist STILL hallucinated a formula, strip it cleanly
        if (
          dslAttempt === 1 &&
          !groundingAudit.ok &&
          activeSpec.template === 'steps-checklist' &&
          activeSpec.formula &&
          groundingAudit.violations.some((v) => v.code === 'HALLUCINATED_FORMULA')
        ) {
          activeSpec = { ...activeSpec, formula: undefined };
          compiled = compileSceneDslToH5(activeSpec, {
            themeId: input.themeId,
            aspectRatio: input.aspectRatio,
            channelDnaId: channelDna.id,
            domain: input.domain,
            beatIndex: input.beatIndex,
            allowNextEpisodeBridge: hasNextSeriesEpisode,
          });
          quality = auditH5SceneQuality(compiled);
          groundingAudit = auditH5Grounding({
            html: compiled,
            dslSpec: activeSpec,
            sourceText: groundingSourceText,
            beatNarration: beatNarrationForGrounding,
            mode: input.groundingMode,
          });
        }

        if (quality.ok && groundingAudit.ok) {
          return {
            h5Html: compiled,
            compiledFromDsl: activeSpec.template,
            groundingAudit,
            usage: computeUsage(
              { ...settings, model: lastModelUsed },
              totalInTok,
              totalOutTok,
              `Biên dịch H5 chuẩn (${activeSpec.template}): ${input.beat.title}`,
              { cachedInputTokens: totalCachedIn, thinkingTokens: totalThinkTok, stage: 'h5' },
            ),
            usedFallback: false,
          };
        }

        if (quality.ok) {
          lastCompiled = compiled;
          lastSpecTemplate = activeSpec.template;
          lastGroundingAudit = groundingAudit;
        }
        lastDslErrors = [
          ...quality.errors,
          ...groundingAudit.violations.map((v) => `[${v.code}] ${v.detail}`),
        ];
      }

      if (input.renderMode === 'structured') {
        if (lastCompiled && lastSpecTemplate && lastGroundingAudit) {
          return {
            h5Html: lastCompiled,
            compiledFromDsl: lastSpecTemplate,
            groundingAudit: lastGroundingAudit,
            warningVi: `Cảnh báo bám sát tài liệu: ${lastGroundingAudit.violations.map((v) => v.detail).join(' ')}`,
            usage: computeUsage(
              { ...settings, model: lastModelUsed },
              totalInTok,
              totalOutTok,
              `Biên dịch H5 chuẩn (${lastSpecTemplate}): ${input.beat.title}`,
              { cachedInputTokens: totalCachedIn, thinkingTokens: totalThinkTok, stage: 'h5' },
            ),
            usedFallback: false,
          };
        }
        throw new Error(lastDslErrors.join('; ') || 'Mã H5 biên dịch chưa qua kiểm định.');
      }
    } catch (dslErr) {
      if (input.renderMode === 'structured') {
        const msg = dslErr instanceof Error ? dslErr.message : String(dslErr);
        throw new Error(`Lỗi biên dịch H5 chuẩn hóa (Scene DSL): ${msg}`);
      }
      // In 'auto' mode, gracefully fall through to Raw H5 Creative!
    }
  }
  const sceneKind = input.beat.sceneKind;
  // Pure Content-Driven Keyword Selection (Layer 3):
  // Libraries are unlocked ONLY when the beat's OWN content keywords genuinely need them —
  // NEVER forced by a fallback Channel DNA or rigid domain template!
  const beatContentText = `${input.beat.title} ${input.beat.narration} ${(input.beat.diagramLabels ?? []).join(' ')} ${input.sourceExcerpt ?? ''} ${input.customInstruction ?? ''}`.toLowerCase();
  const isMath =
    sceneKind === 'simulation-3d' ||
    isMathOrGeometryTopic(beatContentText);
  const isSketch = isSketchOrDesignTopic(beatContentText);
  const isTech =
    sceneKind === 'algo-code' ||
    isSystemArchitectureTopic(`${input.projectTitle} ${beatContentText}`);
  const toolkitParts = selectOptionalToolkitsForBeat({
    beatContentText,
    sceneKind,
    artStyleId: input.artStyleId,
    channelDnaId: channelDna.id,
  });
  const extraToolkitGuide = toolkitParts.join('\n');
  const isLocalOffline =
    settings.providerId === 'ollama-local' ||
    settings.providerId === 'lmstudio-local' ||
    settings.providerId === 'vllm-local';
  const mathEngineGuide = isMath
    ? [
        'THƯ VIỆN TOÁN / 3D (`MathViz` & `ThreeViz` có sẵn — KHÔNG khai báo đè):',
        '- LaTeX: `MathViz.renderTex("#f", "\\\\int_a^b f(x)dx", { displayMode: true })`. Đồ thị Oxy: `MathViz.createAxes2D` + `plotFunction`/`plotRiemannSum`/`plotTangent`.',
        '- Hình học 3D chuẩn phép chiếu: `MathViz.fitCamera3D` + `planeFromPoints` + `intersectLinePlane` + `drawSegmentWithPlaneOcclusion` + `placeLabels`. Khối đặc WebGL: `ThreeViz.createStage("#stage-3d", ...)` + `stage.orbit(...).render()` trong `__seek(p)`.',
      ].join('\n')
    : '';
  const sketchEngineGuide = isSketch
    ? 'THƯ VIỆN PHÁC THẢO (`SketchViz` / Rough.js có sẵn): `const rc = SketchViz.create(svg, { roughness: 1.3, seed: 42 });` + `SketchViz.reveal(layer, t)` trong `__seek(p)`.'
    : '';
  const techIconsGuide = isTech
    ? 'THƯ VIỆN SƠ ĐỒ KIẾN TRÚC (`FlowLayout.archDiagram("#arch-box", { nodes, edges })` & `TechIcons` có sẵn — KHÔNG khai báo đè).'
    : '';
  const beatToolkitBlock = [
    buildJustInTimeMicroRecipe(input.varietyPlan, channelDna, beatContentText),
    techIconsGuide,
    extraToolkitGuide,
    mathEngineGuide,
    sketchEngineGuide,
  ]
    .filter(Boolean)
    .join('\n');

  const systemPrompt = isLocalOffline
    ? buildCompactLocalH5SystemPrompt(
        input.aspectRatio,
        episodeDomainPack.visualGrammarVi,
        input.themeId,
        input.groundingMode,
      )
    : buildH5SystemPrompt(
        input.aspectRatio,
        false, // Keep systemPrompt 100% static across beats with & without reference images (image instruction lives in userPrompt!)
        episodeDomainPack.visualGrammarVi,
        input.themeId,
        input.groundingMode,
        episodeChannelDna,
      );
  const artStyleNote = input.artStyleId
    ? `\nVISUAL ART STYLE (${getVisualArtStyle(input.artStyleId).nameEn}): ${getVisualArtStyle(input.artStyleId).h5DirectiveEn}`
    : '';
  const paletteNote =
    input.brandPaletteId && input.brandPaletteId !== 'style-default'
      ? `\nBRAND COLOR PALETTE (${getBrandPalette(input.brandPaletteId).nameVi}): Use Primary=${getBrandPalette(input.brandPaletteId).primary} and Accent=${getBrandPalette(input.brandPaletteId).accent} consistently for badges, active arrows, key highlights, and chart fills.`
      : '';
  const baseUserPrompt = buildH5UserPrompt(input);
  const userPrompt = `${baseUserPrompt}${beatToolkitBlock ? `\n${beatToolkitBlock}` : ''}${artStyleNote}${paletteNote}`;
  // Visual creativity temperature separated from factual grounding (auditH5Grounding + Chromium verifier stay 100% strict!)
  const rawH5Temp = input.groundingMode === 'strict-source' ? 0.72 : 0.76;
  const rawOpenAiTemp = input.groundingMode === 'strict-source' ? 0.72 : 0.76;

  try {
    let text = '';
    let inputTokens = 0;
    let outputTokens = 0;
    let cachedInputTokens = 0;
    let thinkingTokens = 0;

    let effectiveModelForUsage = settings.model;

    const invokeRawH5Once = async (promptToSend: string) => {
      let outText = '';
      if (settings.providerId === 'antigravity-cli') {
        const fastModel = resolveFastAgyModel(settings.model);
        effectiveModelForUsage = fastModel || settings.model;
        const agyRes = await callAgyCli({
          systemPrompt,
          userPrompt: promptToSend,
          model: fastModel,
          binaryPath: settings.baseUrl,
          effort: 'medium',
          inlineImages: parsedRefImg ? [parsedRefImg] : [],
          timeoutMs: 240_000,
        });
        outText = agyRes.text;
        inputTokens += agyRes.inputTokens;
        outputTokens += agyRes.outputTokens;
        cachedInputTokens += agyRes.cachedInputTokens;
        thinkingTokens += agyRes.thinkingTokens;
      } else if (settings.providerId === 'gemini') {
        const gem = await callGeminiOptimized({
          settings,
          systemPrompt,
          userPrompt: promptToSend,
          taskKind: 'h5',
          temperature: rawH5Temp,
          inlineImages: parsedRefImg ? [parsedRefImg] : [],
          timeoutMs: 50_000,
        });
        outText = gem.text;
        inputTokens += gem.inputTokens;
        outputTokens += gem.outputTokens;
        cachedInputTokens += gem.cachedInputTokens;
        thinkingTokens += gem.thinkingTokens;
      } else if (settings.providerId === 'ollama-local') {
        const ollamaHost =
          settings.baseUrl.replace(/\/+$/, '').replace(/\/v1$/i, '') || 'http://127.0.0.1:11434';
        const supportsVision = /vl|vision|minicpm|gemma3|llava|qwen3\.5/i.test(settings.model);
        const userMsg: Record<string, unknown> = { role: 'user', content: promptToSend };
        if (supportsVision && parsedRefImg) {
          userMsg.images = [parsedRefImg.base64];
        }
        const res = await fetch(`${ollamaHost}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(260_000),
          body: JSON.stringify({
            model: settings.model,
            stream: false,
            think: false,
            options: {
              temperature: rawH5Temp,
              num_ctx: 4096,
              num_predict: 3200,
            },
            messages: [
              { role: 'system', content: systemPrompt },
              userMsg,
            ],
          }),
        });
        if (!res.ok) {
          const errText = await res.text().catch(() => '');
          throw new Error(`ollama-local HTTP ${res.status}: ${errText.slice(0, 180)}`);
        }
        const data = (await res.json()) as {
          message?: { content?: string };
          prompt_eval_count?: number;
          eval_count?: number;
        };
        outText = (data.message?.content ?? '').replace(/<think>[\s\S]*?<\/think>/gi, '');
        inputTokens += data.prompt_eval_count ?? Math.round((systemPrompt.length + promptToSend.length) / 4);
        outputTokens += data.eval_count ?? Math.round(outText.length / 4);
      } else {
        const base = settings.baseUrl.replace(/\/+$/, '');
        const endpoint = base.endsWith('/v1') ? `${base}/chat/completions` : `${base}/v1/chat/completions`;
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (settings.apiKey) headers.Authorization = `Bearer ${settings.apiKey}`;
        const userContent: unknown = parsedRefImg
          ? [
              { type: 'text', text: promptToSend },
              { type: 'image_url', image_url: { url: input.referenceImageDataUrl } },
            ]
          : promptToSend;
        const res = await fetch(endpoint, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            model: settings.model,
            temperature: rawOpenAiTemp,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userContent },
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
        outText = data.choices?.[0]?.message?.content ?? '';
        inputTokens += data.usage?.prompt_tokens ?? Math.round((systemPrompt.length + promptToSend.length) / 4);
        outputTokens += data.usage?.completion_tokens ?? Math.round(outText.length / 4);
      }
      return outText;
    };

    // Closed-Loop Pre-Save H5 Quality + Grounding + Real Chromium Pixel Geometry Gate
    // Capped at 2 creative attempts (1 initial + 1 surgical repair) to prevent 3x token cost runaway (~65% cheaper!)
    // while still keeping ~90%+ beats bespoke Creative H5 and rescuing unfixable fatal crashes to clean editorial DSL!
    let sanitized = '';
    let bestCandidate: {
      html: string;
      issueCount: number;
      groundingAudit?: H5GroundingAuditResult;
      browserAudit?: BrowserH5VerifyResult;
      vlmAudit?: VlmH5AuditResult;
    } | null = null;
    let lastQualityErrors: string[] = [];
    let lastGroundingAudit: H5GroundingAuditResult | undefined;
    let lastBrowserAudit: BrowserH5VerifyResult | undefined;
    let lastVlmAudit: VlmH5AuditResult | undefined;
    let lastRepairFeedback: string[] = [];
    for (let attempt = 0; attempt < 2; attempt++) {
      const promptForAttempt =
        attempt === 0
          ? userPrompt
          : `${userPrompt}\n\n[BẮT BUỘC SỬA PHẪU THUẬT LỖI TỪ BỘ SOI PIXEL CHROMIUM — GIỮ NGUYÊN Ý TƯỞNG SÁNG TẠO, CHỈ SỬA ĐÚNG LỖI SAU]:\n- ${lastRepairFeedback.join('\n- ')}\nHãy giữ nguyên sự sáng tạo thị giác độc đáo của cảnh này, viết mã thật gọn (<= 165 dòng) và sửa dứt điểm 100% các lỗi đo được ở trên!`;
      try {
        text = await invokeRawH5Once(promptForAttempt);
      } catch (invokeErr) {
        const emsg = invokeErr instanceof Error ? invokeErr.message : String(invokeErr);
        const isTimeoutOrAbort = /timeout|aborted|aborterror|etimedout|504|503/i.test(emsg);
        if (!isTimeoutOrAbort || input.renderMode === 'creative') {
          throw invokeErr;
        }
        // Raw HTML generation hit a tail-latency timeout: preserve any working attempt-0 bestCandidate
        // or break straight into the fast ~4s JSON rescue (ELK / Scene DSL) instead of aborting the beat!
        if (!bestCandidate) {
          lastQualityErrors = [`AI vẽ HTML tự do bị timeout (${emsg.slice(0, 80)}) — chuyển sang cứu bố cục nhanh.`];
        }
        break;
      }
      const rawTrim = text.trim();
      const hasCompleteDoc = /<\/body>|<\/html>/i.test(rawTrim) && /window\.__seek/.test(rawTrim);
      sanitized = sanitizeH5Html(text);
      if (input.h5Mode !== 'opening-intro') {
        // Zero-token deterministic layout shell enforcement (prevents LLM ignoring data-shell rotation!)
        sanitized = enforceStageShellInHtml(sanitized, input.varietyPlan);
      }
      if (isClosingScene && !hasNextSeriesEpisode) {
        // Zero-token deterministic strip of any ".tb-bridge" next-lesson banner on standalone single lectures
        sanitized = sanitized.replace(/<div[^>]*class=["'][^"']*\btb-bridge\b[^"']*["'][^>]*>[\s\S]*?<\/div>\s*<\/div>/gi, '');
      }
      const quality = auditH5SceneQuality(sanitized);
      if (
        isClosingScene &&
        !hasNextSeriesEpisode &&
        /(?:bài\s+học\s+tiếp\s+theo|tập\s+tiếp\s+theo|chương\s+tiếp\s+theo|next\s+lesson|next\s+episode)/i.test(
          sanitized.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' '),
        )
      ) {
        quality.ok = false;
        quality.errors.push(
          'Cảnh kết thúc của 1 bài giảng đơn lẻ (không theo chương mục) KHÔNG ĐƯỢC chứa khung/chữ "BÀI HỌC TIẾP THEO / TẬP TIẾP THEO" — hãy xóa bỏ khối bài tiếp theo và chỉ tổng kết nội dung bài học này.',
        );
      }
      const varietyAudit =
        input.h5Mode === 'opening-intro'
          ? { ok: true, violations: [] as string[], usedEngines: [] as string[], detectedShell: null }
          : auditH5VarietyCompliance(sanitized, input.varietyPlan);
      const groundingAudit = auditH5Grounding({
        html: sanitized,
        sourceText: groundingSourceText,
        beatNarration: input.beat.narration,
        mode: input.groundingMode,
      });
      lastGroundingAudit = groundingAudit;
      const technicalOk = Boolean(sanitized && sanitized.length >= 180 && hasCompleteDoc && quality.ok);

      // Pillar 2: Real headless Chromium DOM/Pixel geometry check (~250ms, 0 tokens!)
      const hasGraphicalElements =
        /<svg\b|<canvas\b|position\s*:\s*(?:absolute|fixed)/i.test(sanitized) || VENDOR_GLOBAL_RE.test(sanitized);
      const canEverRunVlm =
        settings.providerId === 'gemini' &&
        process.env.H5_VLM_AUDIT !== '0' &&
        input.h5Mode !== 'opening-intro' &&
        hasGraphicalElements;
      const browserAudit = technicalOk
        ? await verifyH5InBrowser({
            html: sanitized,
            themeId: input.themeId,
            aspectRatio: input.aspectRatio,
            brandPaletteId: input.brandPaletteId,
            channelDnaId: channelDna.id,
            artStyleId: input.artStyleId,
            checkBothAspectRatios: true,
            captureScreenshot169: canEverRunVlm,
          })
        : undefined;
      lastBrowserAudit = browserAudit;

      const browserJsCrashed = Boolean(
        browserAudit && browserAudit.issues.some((iss) => iss.code === 'JS_RUNTIME_ERROR'),
      );
      const browserOk = !browserAudit || browserAudit.ok;

      // Pillar 3 (Smart Conditional VLM Scorer): Only invokes Gemini Vision when genuinely needed
      // (skips redundant Vision calls on clean, active offline-engine scenes that passed 100% Chromium 16:9 & 9:16!)
      const runVlmNow = shouldRunVlmScreenshotAudit({
        providerId: settings.providerId,
        h5Mode: input.h5Mode,
        html: sanitized,
        hasGraphicalElements,
        technicalOk,
        groundingOk: groundingAudit.ok,
        varietyOk: varietyAudit.ok,
        browserOk,
        motionDeltaPct: browserAudit?.motionDeltaPct,
      });
      let vlmAudit: VlmH5AuditResult | undefined;
      if (
        runVlmNow &&
        (browserAudit?.filmstrip169Base64 || browserAudit?.screenshot169Base64)
      ) {
        vlmAudit = await auditH5ScreenshotWithVlm({
          settings,
          screenshotBase64: browserAudit.screenshot169Base64 ?? '',
          filmstripBase64: browserAudit.filmstrip169Base64,
          motionDeltaPct: browserAudit.motionDeltaPct,
          beatTitle: input.beat.title,
          narration: input.beat.narration,
          sourceExcerpt: input.sourceExcerpt ?? input.beat.sourceExcerpt,
          groundingMode: input.groundingMode,
        });
        inputTokens += vlmAudit.inputTokens;
        outputTokens += vlmAudit.outputTokens;
        cachedInputTokens += vlmAudit.cachedInputTokens;
        thinkingTokens += vlmAudit.thinkingTokens;
      }
      const vlmOk = !vlmAudit || vlmAudit.ok;
      lastVlmAudit = vlmAudit;

      if (technicalOk && !browserJsCrashed) {
        const uniqueBrowserCodeCount =
          browserAudit && !browserAudit.ok ? new Set(browserAudit.issues.map((i) => i.code)).size : 0;
        const issueCount =
          uniqueBrowserCodeCount +
          (groundingAudit && !groundingAudit.ok ? groundingAudit.violations.length * 2 : 0) +
          (!varietyAudit.ok ? varietyAudit.violations.length * 2 : 0) +
          (vlmAudit && !vlmAudit.ok ? Math.max(1, vlmAudit.defects.length) * 2 : 0);
        if (!bestCandidate || issueCount < bestCandidate.issueCount) {
          bestCandidate = {
            html: sanitized,
            issueCount,
            groundingAudit,
            browserAudit,
            vlmAudit,
          };
        }
      }

      if (technicalOk && groundingAudit.ok && browserOk && vlmOk && varietyAudit.ok) {
        lastQualityErrors = [];
        lastRepairFeedback = [];
        break;
      }

      lastQualityErrors = !technicalOk
        ? quality.errors.length > 0
          ? quality.errors
          : ['Mã H5 AI trả về bị cắt dở hoặc thiếu thẻ đóng </body> / window.__seek.']
        : browserJsCrashed
          ? (browserAudit?.issues ?? []).filter((i) => i.code === 'JS_RUNTIME_ERROR').map((i) => i.messageVi)
          : [];

      lastRepairFeedback = [
        ...lastQualityErrors,
        ...varietyAudit.violations.map((v) => `[CHỐNG LẶP BỐ CỤC & MÔ PHỎNG] ${v}`),
        ...(browserAudit && !browserAudit.ok
          ? browserAudit.issues.map((i) => `[ĐO PIXEL THẬT - ${i.code}] ${i.messageVi}`)
          : []),
        ...groundingAudit.violations.map(
          (v) => `[CHỐNG BỊA ĐẶT - ${v.code}] ${v.detail} — hãy XÓA ngay và chỉ dùng dữ liệu CÓ THẬT từ trích đoạn gốc!`,
        ),
        ...(vlmAudit && !vlmAudit.ok
          ? [
              `[THẨM ĐỊNH ẢNH CHỤP VLM (${vlmAudit.score}/10)] ${vlmAudit.defects.join('; ')}${
                vlmAudit.fixInstructionVi ? ` — Cách sửa: ${vlmAudit.fixInstructionVi}` : ''
              } (giữ nguyên ý tưởng sáng tạo riêng của bạn, chỉ sửa đúng lỗi hiển thị này!)`,
            ]
          : []),
      ];
      if (lastRepairFeedback.length > 0) {
        console.info(
          `[h5-gate] beat="${input.beat.title}" attempt=${attempt + 1}/2 technicalOk=${technicalOk} browserOk=${browserOk} groundingOk=${groundingAudit.ok} vlmScore=${vlmAudit?.score ?? 'skip'} feedback=${JSON.stringify(lastRepairFeedback.slice(0, 3))}`,
        );
      }
    }

    // Use best technically-valid candidate across attempts (even if attempt 2 had a syntax/timeout error!)
    if (bestCandidate) {
      sanitized = bestCandidate.html;
      lastGroundingAudit = bestCandidate.groundingAudit;
      lastBrowserAudit = bestCandidate.browserAudit;
      lastVlmAudit = bestCandidate.vlmAudit;
      lastQualityErrors = [];
    }

    // Strict Zero-Tolerance Visual & Contract Gate:
    // ANY runtime crash, vendor contract violation, blank chart, clipping, dangling arrow, connector slicing text,
    // box text overflow, shape-text collision, text-text collision, portrait readability failure, or low contrast
    // MUST be rescued cleanly rather than ever leaking a broken diagram/CSS slide to the learner!
    const severeBrowserIssues = (lastBrowserAudit?.issues ?? []).filter(
      (i) =>
        i.code === 'JS_RUNTIME_ERROR' ||
        i.code === 'VENDOR_CONTRACT_ERROR' ||
        i.code === 'BLANK_CANVAS' ||
        i.code === 'STUCK_INVISIBLE' ||
        i.code === 'STAGE_CLIP' ||
        i.code === 'LAYOUT_IMBALANCE' ||
        i.code === 'SVG_DANGLING_ARROW' ||
        i.code === 'SVG_CONNECTOR_COLLISION' ||
        i.code === 'SVG_TEXT_OVERFLOW' ||
        i.code === 'SVG_SHAPE_COLLISION' ||
        i.code === 'SVG_TEXT_COLLISION' ||
        i.code === 'PORTRAIT_READABILITY' ||
        i.code === 'LOW_COLOR_CONTRAST',
    );
    const totalBrowserIssues = lastBrowserAudit && !lastBrowserAudit.ok ? lastBrowserAudit.issues.length : 0;
    const uniqueBrowserIssueCodes =
      lastBrowserAudit && !lastBrowserAudit.ok
        ? new Set(lastBrowserAudit.issues.map((i) => i.code)).size
        : 0;
    const severeVlmFailure = Boolean(
      lastVlmAudit && !lastVlmAudit.ok && lastVlmAudit.score <= 4 && lastVlmAudit.defects.length > 0,
    );
    const needsVisualRescue =
      input.h5Mode !== 'opening-intro' &&
      input.renderMode !== 'creative' &&
      !parsedRefImg &&
      (lastQualityErrors.length > 0 ||
        Boolean(lastGroundingAudit && !lastGroundingAudit.ok) ||
        severeBrowserIssues.length > 0 ||
        uniqueBrowserIssueCodes >= 2 ||
        severeVlmFailure);

    const invokeJsonRescueOnce = async (sysPrompt: string, usrPrompt: string, temp = 0.15, timeoutMs = 28_000) => {
      if (settings.providerId === 'gemini') {
        const g = await callGeminiOptimized({
          settings,
          systemPrompt: sysPrompt,
          userPrompt: usrPrompt,
          taskKind: 'h5',
          temperature: temp,
          responseMimeType: 'application/json',
          timeoutMs,
        });
        inputTokens += g.inputTokens;
        outputTokens += g.outputTokens;
        cachedInputTokens += g.cachedInputTokens;
        thinkingTokens += g.thinkingTokens;
        return g.text;
      }
      if (settings.providerId === 'antigravity-cli') {
        const fastModel = resolveFastAgyModel(settings.model);
        const agy = await callAgyCli({
          systemPrompt: sysPrompt,
          userPrompt: usrPrompt,
          model: fastModel,
          binaryPath: settings.baseUrl,
          effort: 'low',
          timeoutMs: Math.max(timeoutMs, 60_000),
        });
        inputTokens += agy.inputTokens;
        outputTokens += agy.outputTokens;
        cachedInputTokens += agy.cachedInputTokens;
        thinkingTokens += agy.thinkingTokens;
        return agy.text;
      }
      if (settings.providerId === 'ollama-local') {
        const ollamaHost = settings.baseUrl.replace(/\/+$/, '').replace(/\/v1$/i, '') || 'http://127.0.0.1:11434';
        const res = await fetch(`${ollamaHost}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(Math.max(timeoutMs, 90_000)),
          body: JSON.stringify({
            model: settings.model,
            stream: false,
            format: 'json',
            think: false,
            options: { temperature: temp, num_ctx: 4096, num_predict: 1100 },
            messages: [
              { role: 'system', content: sysPrompt },
              { role: 'user', content: usrPrompt },
            ],
          }),
        });
        if (!res.ok) throw new Error(`ollama-local HTTP ${res.status}`);
        const data = (await res.json()) as {
          message?: { content?: string };
          prompt_eval_count?: number;
          eval_count?: number;
        };
        const txt = (data.message?.content ?? '').replace(/<think>[\s\S]*?<\/think>/gi, '');
        inputTokens += data.prompt_eval_count ?? Math.round((sysPrompt.length + usrPrompt.length) / 4);
        outputTokens += data.eval_count ?? Math.round(txt.length / 4);
        return txt;
      }
      const base = settings.baseUrl.replace(/\/+$/, '');
      const endpoint = base.endsWith('/v1') ? `${base}/chat/completions` : `${base}/v1/chat/completions`;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (settings.apiKey) headers.Authorization = `Bearer ${settings.apiKey}`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers,
        signal: AbortSignal.timeout(timeoutMs),
        body: JSON.stringify({
          model: settings.model,
          temperature: temp,
          messages: [
            { role: 'system', content: sysPrompt },
            { role: 'user', content: usrPrompt },
          ],
        }),
      });
      if (!res.ok) throw new Error(`${settings.providerId} HTTP ${res.status}`);
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      };
      const txt = data.choices?.[0]?.message?.content ?? '';
      inputTokens += data.usage?.prompt_tokens ?? Math.round((sysPrompt.length + usrPrompt.length) / 4);
      outputTokens += data.usage?.completion_tokens ?? Math.round(txt.length / 4);
      return txt;
    };

    if (needsVisualRescue) {
      console.info(
        `[h5-gate] RESCUE beat="${input.beat.title}" qualityErrs=${lastQualityErrors.length} groundingOk=${lastGroundingAudit?.ok} severeBrowser=${severeBrowserIssues.map((i) => `${i.code}:${i.viewport}`).join(',')} uniqueBrowserCodes=${uniqueBrowserIssueCodes} rawBrowser=${totalBrowserIssues} vlmScore=${lastVlmAudit?.score ?? 'skip'}`,
      );
      const bannedDsl = input.varietyPlan?.bannedDslTemplates ?? [];

      // Pillar 4 (Domain-Aware Multi-Engine Motion Rescue — 35+ engines across 12 offline libraries):
      // Preserves specialized domain simulations (`MathViz.*`, `ThreeViz.*`, `SimViz.*`, `HanziViz.*`, `FinanceViz.*`, `EChartsViz.*`)
      // and rotates across 18+ rich visual metaphors without EVER collapsing multiple beats into `conceptPin`/`sketchFlow`!
      if (!isClosingScene) {
        try {
          const forbiddenEngines = new Set(input.varietyPlan?.forbiddenSimEngines ?? []);
          const fam = input.varietyPlan?.simulationFamily;
          const isSpatialOk = Boolean(input.varietyPlan?.isPhysical3dBeat);

          type RescuePayloadGroup = 'items-list' | 'dual-sides' | 'spatial-field' | 'math-canvas' | 'hanzi-lang';
          const RESCUE_ENGINE_GROUPS: Record<string, RescuePayloadGroup> = {
            // 1. 3D Spatial & Mechanical (ThreeViz)
            'ThreeViz.sectionCut': 'spatial-field',
            'ThreeViz.surfacePlot3D': 'spatial-field',
            'ThreeViz.orbitalSystem': 'spatial-field',
            'ThreeViz.explodedArch': 'items-list',
            'ThreeViz.cylinderCutaway': 'items-list',
            'ThreeViz.helixStructure': 'dual-sides',
            // 2. Dynamic Systems & Isometric (SimViz)
            'SimViz.flowField': 'spatial-field',
            'SimViz.agentSim': 'dual-sides',
            'SimViz.isotypeGrid': 'dual-sides',
            'SimViz.isoStack': 'items-list',
            'SimViz.metroMap': 'items-list',
            // 3. Mathematics & 3D Geometry (MathViz)
            'MathViz.createAxes2D': 'math-canvas',
            'MathViz.plotTangent': 'math-canvas',
            'MathViz.plotRiemannSum': 'math-canvas',
            'MathViz.drawPolyhedron': 'math-canvas',
            'MathViz.drawMatrixGrid': 'math-canvas',
            // 4. Quantitative & Qualitative Charts (EChartsViz & FinanceViz)
            'EChartsViz.radar': 'items-list',
            'EChartsViz.funnel': 'items-list',
            'EChartsViz.gauge': 'spatial-field',
            'FinanceViz.sankey': 'items-list',
            'FinanceViz.supplyDemand': 'dual-sides',
            // 5. Foreign Languages & Editorial (HanziViz & EditorialViz)
            'HanziViz.mount': 'hanzi-lang',
            'HanziViz.toneCurve': 'hanzi-lang',
            'HanziViz.rubySentence': 'hanzi-lang',
            'EditorialViz.syntaxTree': 'items-list',
            'EditorialViz.venn': 'dual-sides',
            'EditorialViz.timeline': 'items-list',
            // 6. Rich Visual Metaphors & Whiteboard (MetaphorViz & WhiteboardViz)
            'MetaphorViz.prismFilter': 'dual-sides',
            'MetaphorViz.nestedLayers': 'items-list',
            'MetaphorViz.entityFlow': 'items-list',
            'MetaphorViz.xrayDiff': 'dual-sides',
            'MetaphorViz.gaugeMeter': 'spatial-field',
            'MetaphorViz.documentErosion': 'items-list',
            'MetaphorViz.anchorDrift': 'dual-sides',
            'MetaphorViz.balanceScale': 'dual-sides',
            'MetaphorViz.splitArena': 'dual-sides',
            'WhiteboardViz.sketchFlow': 'items-list',
            'WhiteboardViz.conceptPin': 'items-list',
          };

          const GENERAL_2D_RESCUE_ROTATION: string[] =
            fam === 'dramatic-split-contrast'
              ? [
                  'MetaphorViz.splitArena',
                  'MetaphorViz.xrayDiff',
                  'EditorialViz.venn',
                  'MetaphorViz.balanceScale',
                  'MetaphorViz.prismFilter',
                  'MetaphorViz.anchorDrift',
                  'SimViz.agentSim',
                ]
              : fam === 'causal-timeline'
                ? [
                    'EditorialViz.timeline',
                    'MetaphorViz.documentErosion',
                    'SimViz.metroMap',
                    'MetaphorViz.entityFlow',
                    'WhiteboardViz.sketchFlow',
                  ]
                : fam === 'layered-cutaway'
                  ? [
                      'MetaphorViz.nestedLayers',
                      'SimViz.isoStack',
                      'EChartsViz.funnel',
                      'EditorialViz.venn',
                      'MetaphorViz.prismFilter',
                    ]
                  : fam === 'metric-chart-gauge'
                    ? [
                        'MetaphorViz.gaugeMeter',
                        'EChartsViz.radar',
                        'SimViz.agentSim',
                        'SimViz.isotypeGrid',
                        'EChartsViz.funnel',
                      ]
                    : fam === 'live-flow-sankey'
                      ? [
                          'MetaphorViz.entityFlow',
                          'SimViz.metroMap',
                          'MetaphorViz.prismFilter',
                          'WhiteboardViz.sketchFlow',
                          'MetaphorViz.documentErosion',
                        ]
                      : [
                          'MetaphorViz.prismFilter',
                          'MetaphorViz.balanceScale',
                          'MetaphorViz.nestedLayers',
                          'MetaphorViz.entityFlow',
                          'MetaphorViz.xrayDiff',
                          'MetaphorViz.gaugeMeter',
                          'EditorialViz.venn',
                          'SimViz.isoStack',
                          'EChartsViz.radar',
                          'WhiteboardViz.conceptPin',
                          'WhiteboardViz.sketchFlow',
                          'EditorialViz.timeline',
                        ];

          const mechSet = new Set<string>(MECHANICAL_OR_3D_ENGINES);
          const canUseRescueEngine = (eng?: string): eng is string => {
            if (!eng || !RESCUE_ENGINE_GROUPS[eng]) return false;
            if (!isSpatialOk && mechSet.has(eng)) return false;
            if (eng.startsWith('HanziViz.') && !/chữ hán|hán ngữ|tiếng trung|pinyin|\bhsk\b|[\u4e00-\u9fff]/i.test(beatContentText)) {
              return false;
            }
            return true;
          };

          const candidateEngines: string[] = [];
          const pushCandidate = (eng?: string) => {
            if (canUseRescueEngine(eng) && !candidateEngines.includes(eng)) {
              candidateEngines.push(eng);
            }
          };

          // Priority 1: Pre-reserved unique per-beat motion engine or specialized preferredSimEngine / beat.engineHint!
          if (!forbiddenEngines.has(input.varietyPlan?.preferredSimEngine ?? '')) {
            pushCandidate(input.varietyPlan?.preferredSimEngine);
          }
          if (!forbiddenEngines.has(input.varietyPlan?.reservedMotionEngine ?? '')) {
            pushCandidate(input.varietyPlan?.reservedMotionEngine);
          }
          if (!forbiddenEngines.has(input.beat.engineHint ?? '')) {
            pushCandidate(input.beat.engineHint);
          }
          // Priority 2: Beat-index shifted general 2D variety pool (strictly skipping forbiddenEngines!)
          const rotOffset = ((input.beatIndex ?? 0) * 3 + (input.episodeOrdinal ?? 0) * 2) % GENERAL_2D_RESCUE_ROTATION.length;
          for (let k = 0; k < GENERAL_2D_RESCUE_ROTATION.length; k++) {
            const cand = GENERAL_2D_RESCUE_ROTATION[(rotOffset + k) % GENERAL_2D_RESCUE_ROTATION.length];
            if (!forbiddenEngines.has(cand)) pushCandidate(cand);
          }
          // Fallback if every engine in family rotation was somehow forbidden
          for (const cand of Object.keys(RESCUE_ENGINE_GROUPS)) {
            if (!cand.startsWith('ThreeViz.') && !cand.startsWith('MathViz.') && !cand.startsWith('HanziViz.') && !forbiddenEngines.has(cand)) {
              pushCandidate(cand);
            }
          }
          if (candidateEngines.length === 0) {
            pushCandidate(GENERAL_2D_RESCUE_ROTATION[(input.beatIndex ?? 0) % GENERAL_2D_RESCUE_ROTATION.length]);
          }

          for (const chosenEngine of candidateEngines.slice(0, 2)) {
            const payloadGroup = RESCUE_ENGINE_GROUPS[chosenEngine];
            const schemaPrompt =
              payloadGroup === 'dual-sides'
                ? 'Xuất JSON: {"badge":"<=4 từ","title":"<=9 từ","caption":"1 câu đúc kết <=13 từ","centerLabel":"<=3 từ","leftTitle":"Vế 1 <=5 từ","leftPoints":["Ý 1 <=8 từ","Ý 2 <=8 từ"],"rightTitle":"Vế 2 <=5 từ","rightPoints":["Ý 1 <=8 từ","Ý 2 <=8 từ"]}'
                : payloadGroup === 'spatial-field'
                  ? 'Xuất JSON: {"badge":"<=4 từ","title":"<=9 từ","caption":"1 câu đúc kết <=13 từ","focusLabel":"Tâm điểm <=4 từ","zoneA":"Trạng thái 1 <=4 từ","zoneB":"Trạng thái 2 <=4 từ","optimumLabel":"Đích hội tụ <=4 từ","items":[{"badge":"01","title":"<=5 từ","sub":"<=10 từ"},{"badge":"02","title":"<=5 từ","sub":"<=10 từ"}]}'
                  : payloadGroup === 'math-canvas'
                    ? 'Xuất JSON: {"badge":"<=4 từ","title":"<=9 từ","caption":"1 câu đúc kết <=13 từ","curveKind":"parabola|wave|cubic","polyKind":"pyramid|tetrahedron|prism","items":[{"badge":"01","title":"<=5 từ","sub":"<=10 từ"},{"badge":"02","title":"<=5 từ","sub":"<=10 từ"}]}'
                    : payloadGroup === 'hanzi-lang'
                      ? 'Xuất JSON: {"badge":"<=4 từ","title":"<=9 từ","caption":"1 câu đúc kết <=13 từ","chars":[{"char":"好","pinyin":"hǎo","meaning":"<=4 từ"}],"translation":"<=10 từ","grammarNote":"<=10 từ"}'
                      : 'Xuất JSON: {"badge":"<=4 từ","title":"<=9 từ","caption":"1 câu đúc kết <=13 từ","items":[{"badge":"01","title":"<=6 từ","sub":"<=10 từ"},{"badge":"02","title":"<=6 từ","sub":"<=10 từ"},{"badge":"03","title":"<=6 từ","sub":"<=10 từ"}]}';

            const motionRescueRaw = await invokeJsonRescueOnce(
              [
                'Bạn là Biên tập viên Đồ họa Chuyển động Học thuật. Chỉ xuất DUY NHẤT 1 JSON hợp lệ (không markdown) theo đúng schema yêu cầu.',
                input.groundingMode === 'strict-source'
                  ? 'KHÓA NGUYÊN BẢN (strict-source): CHỈ dùng đúng khái niệm, chữ Hán, số liệu và từ phủ định CÓ THẬT trong trích đoạn gốc — TUYỆT ĐỐI KHÔNG bịa số liệu % hay con số mới!'
                  : 'Viết ngắn gọn, súc tích bằng tiếng Việt có dấu chuẩn (mỗi ý <= 9 từ).',
              ].join('\n'),
              [
                `Bài giảng: ${input.projectTitle}`,
                `Cảnh: ${input.beat.title}`,
                `Lời thuyết minh: "${input.beat.narration}"`,
                buildH5GroundingDirective({
                  mode: input.groundingMode,
                  sourceRef: input.beat.sourceRef,
                  sourceAnchor: input.beat.sourceAnchor,
                  sourceExcerpt: input.sourceExcerpt ?? input.beat.sourceExcerpt,
                }),
                schemaPrompt,
              ]
                .filter(Boolean)
                .join('\n'),
              0.15,
              22_000,
            );

            const parsedObj = JSON.parse(
              motionRescueRaw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/i, '').trim(),
            ) as {
              badge?: string;
              title?: string;
              caption?: string;
              centerLabel?: string;
              leftTitle?: string;
              leftPoints?: string[];
              rightTitle?: string;
              rightPoints?: string[];
              focusLabel?: string;
              zoneA?: string;
              zoneB?: string;
              optimumLabel?: string;
              curveKind?: string;
              polyKind?: string;
              chars?: Array<{ char?: string; pinyin?: string; meaning?: string }>;
              translation?: string;
              grammarNote?: string;
              items?: Array<{ badge?: string; title?: string; sub?: string }>;
            };
            const escHtml = (s: string) =>
              String(s || '')
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;');
            const badgeTxt = escHtml((parsedObj.badge || 'TRỌNG TÂM').slice(0, 36));
            const titleTxt = escHtml((parsedObj.title || input.beat.title).slice(0, 72));
            const captionTxt = escHtml((parsedObj.caption || '').slice(0, 110));
            const cleanItems = (Array.isArray(parsedObj.items) && parsedObj.items.length >= 2
              ? parsedObj.items
              : [
                  { badge: '01', title: (input.beat.diagramLabels?.[0] || input.beat.title).slice(0, 36), sub: '' },
                  { badge: '02', title: (input.beat.diagramLabels?.[1] || 'Cơ chế trọng tâm').slice(0, 36), sub: '' },
                  { badge: '03', title: (input.beat.diagramLabels?.[2] || 'Kết quả đạt được').slice(0, 36), sub: '' },
                ]
            )
              .slice(0, 4)
              .map((it, k) => ({
                badge: String(it.badge || `0${k + 1}`).slice(0, 10),
                title: String(it.title || `Ý ${k + 1}`).slice(0, 38),
                sub: String(it.sub || '').slice(0, 68),
              }));

            const plannedShell = input.varietyPlan?.stageShell;
            const useWorkbenchShell =
              (plannedShell === 'sim-left-notes-right' || plannedShell === 'sim-right-notes-left') &&
              cleanItems.length >= 2 &&
              !chosenEngine.startsWith('MetaphorViz.splitArena') &&
              chosenEngine !== 'EditorialViz.timeline';

            let archetypeAttr = useWorkbenchShell ? 'teaching-workbench' : 'frameless-canvas';
            let shellAttr: string = useWorkbenchShell ? plannedShell! : 'frameless-canvas';
            let bodyClass = 'st-canvas';
            let mountJs = '';
            let customSeekJs = '';

            const lTitle = String(parsedObj.leftTitle || cleanItems[0]?.title || 'Trạng thái A').slice(0, 36);
            const rTitle = String(parsedObj.rightTitle || cleanItems[1]?.title || 'Trạng thái B').slice(0, 36);
            const lPts = (parsedObj.leftPoints?.length ? parsedObj.leftPoints : [cleanItems[0]?.sub || lTitle]).slice(0, 3).map((x) => String(x).slice(0, 54));
            const rPts = (parsedObj.rightPoints?.length ? parsedObj.rightPoints : [cleanItems[1]?.sub || rTitle]).slice(0, 3).map((x) => String(x).slice(0, 54));

            switch (chosenEngine) {
              case 'ThreeViz.sectionCut':
                mountJs = `const viz = ThreeViz.sectionCut("#sim", ${JSON.stringify({
                  title: '',
                  axis: 'y',
                  lineArt: false,
                  coreLabel: String(parsedObj.focusLabel || cleanItems[0]?.title || 'Tâm điểm').slice(0, 30),
                  slabLabel: String(parsedObj.zoneA || cleanItems[1]?.title || 'Mặt cắt').slice(0, 30),
                })});`;
                break;
              case 'ThreeViz.surfacePlot3D':
                mountJs = `const viz = ThreeViz.surfacePlot3D("#sim", ${JSON.stringify({
                  title: '',
                  mode: (input.beatIndex ?? 0) % 2 === 0 ? 'valley' : 'peak',
                  xLabel: String(parsedObj.zoneA || 'Biến X').slice(0, 24),
                  yLabel: String(parsedObj.zoneB || 'Biến Y').slice(0, 24),
                  optimumLabel: String(parsedObj.optimumLabel || parsedObj.focusLabel || 'Điểm hội tụ').slice(0, 28),
                })});`;
                break;
              case 'ThreeViz.orbitalSystem':
                mountJs = `const viz = ThreeViz.orbitalSystem("#sim", ${JSON.stringify({
                  title: '',
                  core: { label: String(parsedObj.focusLabel || 'Tâm điểm').slice(0, 26), color: '#0284C7' },
                  rings: [
                    { label: String(parsedObj.zoneA || 'Vành 1').slice(0, 22), radius: 1.55, color: '#38BDF8', satellites: [{ label: cleanItems[0]?.title.slice(0, 18) || 'N1', color: '#38BDF8' }] },
                    { label: String(parsedObj.zoneB || 'Vành 2').slice(0, 22), radius: 2.3, color: '#10B981', satellites: [{ label: cleanItems[1]?.title.slice(0, 18) || 'N2', color: '#10B981' }] },
                  ],
                })});`;
                break;
              case 'ThreeViz.explodedArch':
                mountJs = `const viz = ThreeViz.explodedArch("#sim", ${JSON.stringify({
                  title: '',
                  lineArt: false,
                  layers: cleanItems.slice(0, 3).map((it, k) => ({
                    index: `0${k + 1}`,
                    title: it.title.slice(0, 28),
                    spec: it.sub.slice(0, 36),
                    color: ['#38BDF8', '#10B981', '#F59E0B'][k % 3],
                  })),
                })});`;
                break;
              case 'ThreeViz.cylinderCutaway':
                mountJs = `const viz = ThreeViz.cylinderCutaway("#sim", ${JSON.stringify({
                  title: '',
                  orientation: 'vertical',
                  shells: cleanItems.slice(0, 3).map((it, k) => ({
                    label: it.title.slice(0, 26),
                    spec: it.sub.slice(0, 34),
                    color: ['#F43F5E', '#F59E0B', '#38BDF8'][k % 3],
                  })),
                })});`;
                break;
              case 'ThreeViz.helixStructure':
                mountJs = `const viz = ThreeViz.helixStructure("#sim", ${JSON.stringify({
                  title: '',
                  strandA: { label: lTitle.slice(0, 24), color: '#0284C7' },
                  strandB: { label: rTitle.slice(0, 24), color: '#059669' },
                  rungs: [0, 1, 2].map((k) => ({
                    label: (lPts[k] || rPts[k] || `Mốc ${k + 1}`).slice(0, 22),
                    color: ['#F59E0B', '#7C3AED', '#F43F5E'][k % 3],
                  })),
                })});`;
                break;
              case 'SimViz.flowField':
                mountJs = `const viz = SimViz.flowField("#sim", ${JSON.stringify({
                  title: '',
                  mode: 'obstacle',
                  obstacles: [{ x: 0.45, y: 0.52, r: 0.11, label: String(parsedObj.focusLabel || cleanItems[0]?.title || 'Tâm biến dạng').slice(0, 26) }],
                  zones: [
                    { x: 0.21, y: 0.50, label: String(parsedObj.zoneA || 'Đầu vào').slice(0, 24) },
                    { x: 0.76, y: 0.52, label: String(parsedObj.zoneB || 'Hội tụ').slice(0, 24) },
                  ],
                })});`;
                break;
              case 'SimViz.agentSim':
                mountJs = `const viz = SimViz.agentSim("#sim", ${JSON.stringify({
                  title: '',
                  groups: [
                    { label: lTitle.slice(0, 26), startPct: 68, endPct: 28 },
                    { label: rTitle.slice(0, 26), startPct: 32, endPct: 72 },
                  ],
                })});`;
                break;
              case 'SimViz.isotypeGrid':
                mountJs = `const viz = SimViz.isotypeGrid("#sim", ${JSON.stringify({
                  title: '',
                  icon: 'cube',
                  groups: [
                    { label: lTitle.slice(0, 26), count: 10, unit: 'nhóm', note: lPts[0] || '' },
                    { label: rTitle.slice(0, 26), count: 6, unit: 'nhóm', note: rPts[0] || '' },
                  ],
                })});`;
                break;
              case 'SimViz.isoStack':
                mountJs = `const viz = SimViz.isoStack("#sim", ${JSON.stringify({
                  title: '',
                  layers: cleanItems.slice(0, 3).map((it, k) => ({
                    badge: `T${3 - k}`,
                    label: it.title.slice(0, 30),
                    detail: it.sub.slice(0, 44),
                  })),
                })});`;
                break;
              case 'SimViz.metroMap':
                mountJs = `const viz = SimViz.metroMap("#sim", ${JSON.stringify({
                  title: '',
                  lines: [
                    { name: (parsedObj.badge || 'Tuyến chính').slice(0, 20), stations: cleanItems.map((it) => it.title.slice(0, 22)) },
                  ],
                })});`;
                break;
              case 'MathViz.createAxes2D':
              case 'MathViz.plotTangent':
              case 'MathViz.plotRiemannSum': {
                const fnExpr =
                  parsedObj.curveKind === 'wave'
                    ? 'function(x){ return 1.8 + 1.25 * Math.sin(x * 1.15); }'
                    : parsedObj.curveKind === 'cubic'
                      ? 'function(x){ return 0.14 * x * x * x - 0.55 * x + 2.1; }'
                      : 'function(x){ return 0.32 * x * x + 0.65; }';
                mountJs = 'const viz = null;';
                if (chosenEngine === 'MathViz.plotRiemannSum') {
                  customSeekJs = `MathViz.clear("#sim"); const ax = MathViz.createAxes2D("#sim", { xRange: [0, 4], yRange: [0, 5] }); const fn = ${fnExpr}; MathViz.plotFunction(ax, fn, { color: "#2563EB", strokeWidth: 2.6 }); MathViz.plotRiemannSum(ax, fn, { a: 0.4, b: 3.6, n: Math.max(4, Math.round(4 + t * 22)), mode: "mid" });`;
                } else if (chosenEngine === 'MathViz.plotTangent') {
                  customSeekJs = `MathViz.clear("#sim"); const ax = MathViz.createAxes2D("#sim", { xRange: [-3, 3], yRange: [-1, 5] }); const fn = ${fnExpr}; MathViz.plotFunction(ax, fn, { color: "#2563EB", strokeWidth: 2.6 }); MathViz.plotTangent(ax, fn, -2.0 + t * 4.0, { showTriangle: true });`;
                } else {
                  customSeekJs = `MathViz.clear("#sim"); const ax = MathViz.createAxes2D("#sim", { xRange: [-3.5, 3.5], yRange: [-1, 5] }); const fn = ${fnExpr}; MathViz.plotFunction(ax, fn, { color: "#2563EB", strokeWidth: 2.8, domain: [-3.2, -3.2 + Math.max(0.35, t) * 6.4] });`;
                }
                break;
              }
              case 'MathViz.drawPolyhedron': {
                const isTetra = parsedObj.polyKind === 'tetrahedron';
                const verts = isTetra
                  ? [[-1.1, -0.8, 0], [1.1, -0.8, 0], [0, 1.15, 0], [0, 0.05, 1.95]]
                  : [[-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0], [0, 0, 2.0]];
                const faces = isTetra
                  ? [[0, 1, 2], [0, 1, 3], [1, 2, 3], [2, 0, 3]]
                  : [[0, 1, 2, 3], [0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]];
                const vLabels = isTetra ? ['A', 'B', 'C', 'S'] : ['A', 'B', 'C', 'D', 'S'];
                mountJs = 'const viz = null;';
                customSeekJs = `MathViz.clear("#sim"); const cam = MathViz.createCamera3D({ cx: 310, cy: 225, scale: 76, yaw: 0.52 + t * 0.55, pitch: 0.36 }); MathViz.drawPolyhedron("#sim", cam, ${JSON.stringify(verts)}, ${JSON.stringify(faces)}, { vertexLabels: ${JSON.stringify(vLabels)}, altitude: { from: [0, 0, ${isTetra ? 1.95 : 2.0}], to: [0, 0, 0], label: "h" } });`;
                break;
              }
              case 'MathViz.drawMatrixGrid':
                mountJs = 'const viz = null;';
                customSeekJs = 'MathViz.clear("#sim"); MathViz.drawMatrixGrid("#sim", { x: 50, y: 24, width: 520, height: 310 }, [[1.35, 0.45], [0.2, 1.18]], Math.min(1, t / 0.78));';
                break;
              case 'EChartsViz.radar':
                mountJs = `const viz = EChartsViz.radar("#sim", ${JSON.stringify({
                  title: '',
                  axes: (cleanItems.length >= 3 ? cleanItems : [...cleanItems, { badge: '03', title: 'Tiêu chí 3', sub: '' }]).map((it, k) => ({
                    name: it.title.slice(0, 22),
                    value: 86 - k * 9,
                    max: 100,
                  })),
                })});`;
                break;
              case 'EChartsViz.funnel':
                mountJs = `const viz = EChartsViz.funnel("#sim", ${JSON.stringify({
                  title: '',
                  stages: cleanItems.map((it, k) => ({
                    label: it.title.slice(0, 26),
                    value: Math.max(20, 100 - k * 24),
                  })),
                })});`;
                break;
              case 'EChartsViz.gauge':
              case 'MetaphorViz.gaugeMeter':
                mountJs = `const viz = MetaphorViz.gaugeMeter("#sim", ${JSON.stringify({
                  title: '',
                  startValue: 22,
                  endValue: 84,
                  startLabel: String(parsedObj.zoneA || cleanItems[0]?.title || 'Khởi điểm').slice(0, 26),
                  endLabel: String(parsedObj.zoneB || cleanItems[cleanItems.length - 1]?.title || 'Đạt ngưỡng').slice(0, 26),
                  statusText: String(parsedObj.focusLabel || parsedObj.badge || 'TRỌNG TÂM').slice(0, 28),
                })});`;
                break;
              case 'FinanceViz.sankey':
                mountJs = `const viz = FinanceViz.sankey("#sim", ${JSON.stringify({
                  title: '',
                  sourceName: (parsedObj.badge || 'Nguồn gốc').slice(0, 22),
                  unit: '',
                  flows: cleanItems.slice(0, 3).map((it, k) => ({
                    to: it.title.slice(0, 24),
                    value: [45, 35, 20][k % 3],
                    color: ['#0284C7', '#059669', '#D97706'][k % 3],
                  })),
                })});`;
                break;
              case 'FinanceViz.supplyDemand':
                mountJs = `const viz = FinanceViz.supplyDemand("#sim", ${JSON.stringify({
                  title: '',
                  eqLabel: String(parsedObj.centerLabel || 'E (Cân bằng)').slice(0, 20),
                })});`;
                break;
              case 'HanziViz.mount': {
                const hzChars = (parsedObj.chars?.length ? parsedObj.chars : [{ char: '好', pinyin: 'hǎo', meaning: 'Tốt' }])
                  .filter((c) => c.char && /[\u4e00-\u9fff]/.test(c.char))
                  .slice(0, 3)
                  .map((c) => ({
                    char: String(c.char).trim().slice(0, 1),
                    pinyin: String(c.pinyin || '').slice(0, 16),
                    meaning: String(c.meaning || '').slice(0, 24),
                  }));
                mountJs = `const viz = HanziViz.mount("#sim", ${JSON.stringify({
                  title: '',
                  chars: hzChars.length > 0 ? hzChars : [{ char: '学', pinyin: 'xué', meaning: 'Học tập' }],
                })});`;
                break;
              }
              case 'HanziViz.toneCurve':
                mountJs = `const viz = HanziViz.toneCurve("#sim", ${JSON.stringify({
                  title: '',
                  tones: [
                    { tone: 1, sample: 'mā', label: 'Thanh 1 (55)', meaning: cleanItems[0]?.title.slice(0, 16) || 'Cao bằng' },
                    { tone: 2, sample: 'má', label: 'Thanh 2 (35)', meaning: cleanItems[1]?.title.slice(0, 16) || 'Lên cao' },
                    { tone: 3, sample: 'mǎ', label: 'Thanh 3 (214)', meaning: cleanItems[2]?.title.slice(0, 16) || 'Trầm gãy' },
                    { tone: 4, sample: 'mà', label: 'Thanh 4 (51)', meaning: 'Xuống mạnh' },
                  ],
                })});`;
                break;
              case 'HanziViz.rubySentence': {
                const rubyTokens = (parsedObj.chars?.length ? parsedObj.chars : [{ char: '你好', pinyin: 'nǐ hǎo', meaning: 'Xin chào' }])
                  .slice(0, 6)
                  .map((c) => ({
                    char: String(c.char || '学').slice(0, 4),
                    pinyin: String(c.pinyin || '').slice(0, 20),
                    meaning: String(c.meaning || '').slice(0, 20),
                  }));
                mountJs = `const viz = HanziViz.rubySentence("#sim", ${JSON.stringify({
                  title: '',
                  tokens: rubyTokens,
                  translation: String(parsedObj.translation || parsedObj.caption || '').slice(0, 72),
                  grammarNote: String(parsedObj.grammarNote || '').slice(0, 72),
                })});`;
                break;
              }
              case 'EditorialViz.syntaxTree':
                mountJs = `const viz = EditorialViz.syntaxTree("#sim", ${JSON.stringify({
                  title: '',
                  root: {
                    label: (parsedObj.badge || 'Cấu trúc').slice(0, 22),
                    children: cleanItems.slice(0, 3).map((it, k) => ({
                      label: it.title.slice(0, 24),
                      word: it.sub.slice(0, 26),
                      color: ['#0284C7', '#059669', '#7C3AED'][k % 3],
                    })),
                  },
                })});`;
                break;
              case 'EditorialViz.venn':
                mountJs = `const viz = EditorialViz.venn("#sim", ${JSON.stringify({
                  title: '',
                  sets: [
                    { label: lTitle, items: lPts.slice(0, 2), color: '#0284C7' },
                    { label: rTitle, items: rPts.slice(0, 2), color: '#059669' },
                  ],
                  overlap: String(parsedObj.centerLabel || 'Giao điểm cốt lõi').slice(0, 28),
                })});`;
                break;
              case 'EditorialViz.timeline':
                archetypeAttr = 'journey-timeline';
                shellAttr = 'journey-timeline';
                bodyClass = 'st-timeline';
                mountJs = `const viz = EditorialViz.timeline("#sim", ${JSON.stringify({
                  title: '',
                  events: cleanItems.map((it) => ({
                    year: it.badge,
                    title: it.title,
                    desc: it.sub,
                  })),
                })});`;
                break;
              case 'MetaphorViz.prismFilter':
                mountJs = `const viz = MetaphorViz.prismFilter("#sim", ${JSON.stringify({
                  inputLabel: lTitle.slice(0, 26),
                  gates: [
                    { label: String(parsedObj.centerLabel || 'Cổng kiểm định').slice(0, 24), color: 'blue' },
                  ],
                  kept: rPts.slice(0, 2),
                  rejected: lPts.slice(0, 2),
                })});`;
                break;
              case 'MetaphorViz.nestedLayers':
                mountJs = `const viz = MetaphorViz.nestedLayers("#sim", ${JSON.stringify({
                  title: '',
                  layers: cleanItems.slice(0, 3).map((it, k) => ({
                    badge: it.badge,
                    title: it.title,
                    sub: it.sub,
                    color: ['blue', 'green', 'amber'][k % 3],
                  })),
                })});`;
                break;
              case 'MetaphorViz.entityFlow':
                mountJs = `const viz = MetaphorViz.entityFlow("#sim", ${JSON.stringify({
                  title: '',
                  layout: cleanItems.length === 3 ? 'triangle' : 'horizontal',
                  nodes: cleanItems.slice(0, 3).map((it, k) => ({
                    id: `n${k + 1}`,
                    label: it.title.slice(0, 26),
                    sub: it.sub.slice(0, 32),
                    icon: ['target', 'shield', 'globe'][k % 3],
                    color: ['blue', 'green', 'amber'][k % 3],
                  })),
                  edges: cleanItems.slice(0, 3).length >= 3
                    ? [
                        { from: 'n1', to: 'n2', label: cleanItems[0].badge, color: 'blue' },
                        { from: 'n2', to: 'n3', label: cleanItems[1].badge, color: 'green' },
                      ]
                    : [{ from: 'n1', to: 'n2', label: cleanItems[0]?.badge || '→', color: 'blue' }],
                })});`;
                break;
              case 'MetaphorViz.xrayDiff':
                archetypeAttr = 'split-arena-contrast';
                shellAttr = 'split-contrast-arena';
                bodyClass = 'st-arena';
                mountJs = `const viz = MetaphorViz.xrayDiff("#sim", ${JSON.stringify({
                  windowTitle: (parsedObj.badge || 'SOI CHIẾU').slice(0, 28),
                  topLabel: lTitle,
                  topTokens: lPts.slice(0, 2).map((txt) => ({ text: txt.slice(0, 42), state: 'warn' })),
                  bottomLabel: rTitle,
                  bottomTokens: rPts.slice(0, 2).map((txt) => ({ text: txt.slice(0, 42), state: 'good' })),
                  verdict: { label: 'Kết luận', detail: (parsedObj.caption || rTitle).slice(0, 64), tone: 'green' },
                })});`;
                break;
              case 'MetaphorViz.documentErosion':
                mountJs = `const viz = MetaphorViz.documentErosion("#sim", ${JSON.stringify({
                  stages: cleanItems.slice(0, 3).map((it, k) => ({
                    badge: it.badge,
                    title: it.title,
                    color: ['blue', 'amber', 'green'][k % 3],
                    lines: [{ text: (it.sub || it.title).slice(0, 46), state: 'keep' }],
                  })),
                })});`;
                break;
              case 'MetaphorViz.anchorDrift':
                mountJs = `const viz = MetaphorViz.anchorDrift("#sim", ${JSON.stringify({
                  anchor: { badge: parsedObj.badge || 'CHUẨN GỐC', title: rTitle, detail: (rPts[0] || '').slice(0, 48) },
                  linkedItems: rPts.slice(0, 2).map((p) => ({ label: p.slice(0, 34), sub: '' })),
                  driftingItems: lPts.slice(0, 2).map((p) => ({ label: p.slice(0, 34), sub: '' })),
                })});`;
                break;
              case 'MetaphorViz.splitArena':
                archetypeAttr = 'split-arena-contrast';
                shellAttr = 'split-contrast-arena';
                bodyClass = 'st-arena';
                mountJs = `const viz = MetaphorViz.splitArena("#sim", ${JSON.stringify({
                  centerLabel: String(parsedObj.centerLabel || 'ĐỐI CHIẾU').slice(0, 14),
                  left: { badge: 'VẾ A', title: lTitle, icon: 'target', color: 'blue', points: lPts },
                  right: { badge: 'VẾ B', title: rTitle, icon: 'shield', color: 'green', points: rPts },
                })});`;
                break;
              case 'MetaphorViz.balanceScale':
                mountJs = `const viz = MetaphorViz.balanceScale("#sim", ${JSON.stringify({
                  fulcrumLabel: String(parsedObj.centerLabel || 'Cân bằng').slice(0, 18),
                  tiltDeg: 0,
                  left: { badge: 'VẾ 1', title: lTitle.slice(0, 34), color: 'amber', items: lPts.slice(0, 2) },
                  right: { badge: 'VẾ 2', title: rTitle.slice(0, 34), color: 'green', items: rPts.slice(0, 2) },
                })});`;
                break;
              case 'WhiteboardViz.conceptPin':
                mountJs = `const viz = WhiteboardViz.conceptPin("#sim", ${JSON.stringify({
                  center: { badge: parsedObj.badge || 'TRỌNG TÂM', title: (parsedObj.title || input.beat.title).slice(0, 36) },
                  branches: cleanItems.map((it) => ({ title: it.title, sub: it.sub })),
                })});`;
                break;
              default: {
                const colors = ['#2563EB', '#0D9488', '#D97706', '#7C3AED'];
                mountJs = `const viz = WhiteboardViz.sketchFlow("#sim", ${JSON.stringify({
                  title: '',
                  steps: cleanItems.map((it, k) => ({
                    badge: it.badge,
                    title: it.title,
                    sub: it.sub,
                    color: colors[k % colors.length],
                  })),
                })});`;
                break;
              }
            }

            if (mountJs) {
              const bodyMarkup =
                archetypeAttr === 'teaching-workbench'
                  ? `<div class="h5-sim-pane" id="sim"></div>
      <div class="h5-notes-pane">
        ${cleanItems
          .slice(0, 2)
          .map(
            (nt) =>
              `<div class="st-note"><div class="st-note-title">${escHtml(nt.title)}</div>${nt.sub ? `<div class="st-note-sub">${escHtml(nt.sub)}</div>` : ''}</div>`,
          )
          .join('\n        ')}
      </div>`
                  : `<div class="${bodyClass}" id="sim"></div>
      ${captionTxt ? `<div class="st-caption" id="cap">${captionTxt}</div>` : ''}`;

              const motionHtml = sanitizeH5Html(`<!DOCTYPE html>
<html lang="vi">
<head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/></head>
<body data-stage-mode="fixed">
  <div class="h5-stage" data-archetype="${archetypeAttr}" data-shell="${shellAttr}">
    <div class="h5-hdr">
      <span class="h5-badge">${badgeTxt}</span>
      <h1 class="h5-title" id="title">${titleTxt}</h1>
    </div>
    <div class="h5-body">
      ${bodyMarkup}
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    if (window.MotionKit && MotionKit.kineticHeadline) {
      MotionKit.kineticHeadline(tl, "#title", { mode: "clip-rise" });
    }
    if (document.getElementById("cap")) {
      tl.fromTo("#cap", { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.35 }, 0.35);
    }
    ${mountJs}
    window.__seek = function(p) {
      const t = Math.max(0, Math.min(1, Number(p) || 0));
      tl.progress(Math.min(1, t / 0.78));
      ${customSeekJs || 'if (viz && typeof viz.setProgress === "function") viz.setProgress(t);'}
      if (window.MotionKit && MotionKit.sync) MotionKit.sync(t);
    };
    window.addEventListener("message", function(e) {
      if (e.data && e.data.type === "seek") window.__seek(e.data.progress);
    });
    window.__seek(0.9);
  </script>
</body>
</html>`);
              const motionQuality = auditH5SceneQuality(motionHtml);
              const motionGrounding = auditH5Grounding({
                html: motionHtml,
                sourceText: groundingSourceText,
                beatNarration: beatNarrationForGrounding,
                mode: input.groundingMode,
              });
              const motionBrowser = await verifyH5InBrowser({
                html: motionHtml,
                themeId: input.themeId,
                brandPaletteId: input.brandPaletteId,
                channelDnaId: channelDna.id,
                artStyleId: input.artStyleId,
                checkBothAspectRatios: true,
              });
              if (motionQuality.ok && motionGrounding.ok && (!motionBrowser || motionBrowser.ok)) {
                return {
                  h5Html: motionHtml,
                  groundingAudit: motionGrounding,
                  browserAudit: motionBrowser ?? { ok: true, durationMs: 0, issues: [] },
                  usage: computeUsage(
                    { ...settings, model: effectiveModelForUsage },
                    inputTokens,
                    outputTokens,
                    `Cứu hộ đồ họa động chuyên ngành (${chosenEngine}): ${input.beat.title}`,
                    { cachedInputTokens, thinkingTokens, stage: 'h5' },
                  ),
                  usedFallback: true,
                };
              }
            }
          }
        } catch {
          // Fall through cleanly to ELK / Scene DSL rescue if JSON parse or network failed
        }
      }
      // Try ELK deterministic graph rescue FIRST for technical flow/diagram failures when allowed by discipline & not banned!
      if (
        !channelDna.forbidTechBoxes &&
        !isClosingScene &&
        !bannedDsl.includes('elk-diagram') &&
        /luồng|quy trình|sơ đồ|kiến trúc|rẽ nhánh|trạng thái|kích hoạt|biến cố|liên bảng|erd|quan hệ|pipeline|cơ chế|mô hình/i.test(
          elkBeatHay,
        )
      ) {
        try {
          const elkRescueText = await invokeJsonRescueOnce(
            buildElkDiagramSystemPrompt(input.groundingMode),
            [
              `Bài giảng: ${input.projectTitle}`,
              `Tiêu đề cảnh: ${input.beat.title}`,
              `Lời thuyết minh: "${input.beat.narration}"`,
              buildH5GroundingDirective({
                mode: input.groundingMode,
                sourceRef: input.beat.sourceRef,
                sourceAnchor: input.beat.sourceAnchor,
                sourceExcerpt: input.sourceExcerpt ?? input.beat.sourceExcerpt,
              }),
              'Bản vẽ tự do trước bị lỗi bố cục — hãy chuyển sang JSON `elk-diagram` sạch 0-overlap để ELK tự định tuyến!',
            ]
              .filter(Boolean)
              .join('\n'),
            0.14,
            30_000,
          );
          const parsedElkRescue = parseAndValidateElkSpec(elkRescueText);
          if (parsedElkRescue.ok) {
            const compiledElkRescue = await compileElkDiagramToH5(parsedElkRescue.spec, {
              themeId: input.themeId,
              aspectRatio: input.aspectRatio,
            });
            const elkRescueGrounding = auditH5Grounding({
              html: compiledElkRescue,
              sourceText: groundingSourceText,
              beatNarration: beatNarrationForGrounding,
              mode: input.groundingMode,
            });
            if (elkRescueGrounding.ok) {
              return {
                h5Html: compiledElkRescue,
                compiledFromDsl: 'elk-diagram',
                groundingAudit: elkRescueGrounding,
                browserAudit: { ok: true, durationMs: 0, issues: [] },
                usage: computeUsage(
                  { ...settings, model: effectiveModelForUsage },
                  inputTokens,
                  outputTokens,
                  `Tự động cứu sơ đồ ELK (0-overlap): ${input.beat.title}`,
                  { cachedInputTokens, thinkingTokens, stage: 'h5' },
                ),
                usedFallback: true,
              };
            }
          }
        } catch {
          // Fall through to standard Scene DSL rescue
        }
      }
      try {
        const rescueSystemPrompt = buildSceneDslSystemPrompt(input.groundingMode);
        const rescueGroundingDirective = buildH5GroundingDirective({
          mode: input.groundingMode,
          sourceRef: input.beat.sourceRef,
          sourceAnchor: input.beat.sourceAnchor,
          sourceExcerpt: input.sourceExcerpt ?? input.beat.sourceExcerpt,
        });
        const rescueTemplates: SceneDslTemplateId[] = channelDna.forbidTechBoxes
          ? [
              'comparison-vs',
              'matrix-2x2',
              'steps-checklist',
              'swimlane-handoff',
              'pitfall-track',
              'architecture-flow',
            ]
          : [
              'architecture-flow',
              'code-diff-terminal',
              'swimlane-handoff',
              'comparison-vs',
              'matrix-2x2',
              'steps-checklist',
              'pitfall-track',
            ];
        const rawPreferred =
          input.varietyPlan?.reservedRescueTemplate ??
          rescueTemplates.find((t) => !bannedDsl.includes(t)) ??
          rescueTemplates[(input.beatIndex ?? 0) % rescueTemplates.length];
        const preferredRescue: SceneDslTemplateId =
          channelDna.forbidTechBoxes && rawPreferred === 'code-diff-terminal'
            ? (rescueTemplates.find((t) => !bannedDsl.includes(t)) ?? 'comparison-vs')
            : rawPreferred;
        const effectiveBannedDsl: SceneDslTemplateId[] = channelDna.forbidTechBoxes
          ? Array.from(new Set([...bannedDsl, 'code-diff-terminal' as SceneDslTemplateId]))
          : bannedDsl;
        const rescueUserPrompt = [
          formatPromptDisciplineContext(input.domain, channelDna),
          `Bài giảng: ${input.projectTitle}`,
          `Tiêu đề cảnh: ${input.beat.title}`,
          `Lời thuyết minh: "${input.beat.narration}"`,
          input.beat.diagramLabels?.length ? `Từ khóa trọng tâm: ${input.beat.diagramLabels.join(', ')}` : '',
          rescueGroundingDirective,
          effectiveBannedDsl.length > 0
            ? `CẤM TUYỆT ĐỐI CHỌN CÁC TEMPLATE SAU (đã dùng/giữ chỗ hoặc sai chuyên ngành): [${effectiveBannedDsl.join(', ')}].`
            : '',
          channelDna.forbidTechBoxes
            ? 'CẤM TUYỆT ĐỐI dùng "code-diff-terminal" hay viết giả lập code Python/SQL cho bài giảng phi-CNTT này!'
            : '',
          !isClosingScene
            ? 'CẤM dùng "takeaway-bridge", "concept-spotlight" (vòng tròn lặp nhàm) hay "funnel-filter" (tháp phễu khiên cưỡng) cho cảnh này!'
            : '',
          `BẮT BUỘC dùng đúng template "${preferredRescue}" (trường "template": "${preferredRescue}"). Xuất DUY NHẤT 1 JSON hợp lệ.`,
        ]
          .filter(Boolean)
          .join('\n');

        let rescueRawText = await invokeJsonRescueOnce(
          rescueSystemPrompt,
          rescueUserPrompt,
          input.groundingMode === 'strict-source' ? 0.12 : 0.25,
          30_000,
        );

        let parsedRescue = parseAndValidateSceneDsl(rescueRawText);
        // Hard-enforce episode anti-repetition & discipline guard: if LLM picked a banned or wrong-domain template, force one strict lock retry!
        if (
          parsedRescue.ok &&
          parsedRescue.spec.template !== preferredRescue &&
          effectiveBannedDsl.includes(parsedRescue.spec.template)
        ) {
          rescueRawText = await invokeJsonRescueOnce(
            rescueSystemPrompt,
            `${rescueUserPrompt}\nLẦN TRƯỚC BẠN ĐÃ CHỌN SAI TEMPLATE BỊ CẤM "${parsedRescue.spec.template}" — BẮT BUỘC ĐỔI SANG "template": "${preferredRescue}" NGAY!`,
            0.1,
            25_000,
          );
          parsedRescue = parseAndValidateSceneDsl(rescueRawText);
        }
        if (
          parsedRescue.ok &&
          !(channelDna.forbidTechBoxes && parsedRescue.spec.template === 'code-diff-terminal') &&
          (!effectiveBannedDsl.includes(parsedRescue.spec.template) || parsedRescue.spec.template === preferredRescue)
        ) {
          const safeRescueSpec = normalizeClosingTakeawaySpec(parsedRescue.spec, input.nextSeriesEpisode);
          const compiledRescue = compileSceneDslToH5(safeRescueSpec, {
            themeId: input.themeId,
            aspectRatio: input.aspectRatio,
            channelDnaId: channelDna.id,
            domain: input.domain,
            beatIndex: input.beatIndex,
            allowNextEpisodeBridge: hasNextSeriesEpisode,
          });
          const rescueQuality = auditH5SceneQuality(compiledRescue);
          const rescueGrounding = auditH5Grounding({
            html: compiledRescue,
            dslSpec: parsedRescue.spec,
            sourceText: groundingSourceText,
            beatNarration: beatNarrationForGrounding,
            mode: input.groundingMode,
          });
          if (rescueQuality.ok && rescueGrounding.ok) {
            return {
              h5Html: compiledRescue,
              compiledFromDsl: parsedRescue.spec.template,
              groundingAudit: rescueGrounding,
              browserAudit: { ok: true, durationMs: 0, issues: [] },
              usage: computeUsage(
                { ...settings, model: effectiveModelForUsage },
                inputTokens,
                outputTokens,
                `Tự động cứu bố cục sạch (${parsedRescue.spec.template}): ${input.beat.title}`,
                { cachedInputTokens, thinkingTokens, stage: 'h5' },
              ),
              usedFallback: true,
            };
          }
        }
      } catch {
        // Fall through to deterministic 0-token offline motion rescue below
      }

      // Ultimate Zero-Token Deterministic Offline Motion Rescue:
      // Guarantees that even if the LLM API times out during rescue, a broken/overlapping Raw H5 slide NEVER leaks out!
      try {
        const rawClauses = (input.beat.narration || '')
          .split(/[.!?;]+/)
          .map((s) => s.trim())
          .filter((s) => s.length >= 10);
        const rawLabels = (input.beat.diagramLabels ?? []).map((s) => s.trim()).filter(Boolean);
        const stepCount = Math.max(2, Math.min(4, Math.max(rawLabels.length, rawClauses.length, 3)));
        const detSteps = Array.from({ length: stepCount }, (_, idx) => ({
          badge: `0${idx + 1}`,
          title: (rawLabels[idx] || (rawClauses[idx] ? rawClauses[idx].split(/\s+/).slice(0, 5).join(' ') : `Ý trọng tâm ${idx + 1}`)).slice(0, 34),
          sub: (rawClauses[idx] || input.beat.title || '').slice(0, 62),
          color: ['#2563EB', '#0D9488', '#D97706', '#7C3AED'][idx % 4],
        }));
        const escDet = (s: string) =>
          String(s || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
        const detHtml = sanitizeH5Html(`<!DOCTYPE html>
<html lang="vi">
<head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/></head>
<body data-stage-mode="fixed">
  <div class="h5-stage" data-archetype="frameless-canvas" data-shell="frameless-canvas">
    <div class="h5-hdr">
      <span class="h5-badge">TRỌNG TÂM BÀI HỌC</span>
      <h1 class="h5-title" id="title">${escDet(input.beat.title.slice(0, 72))}</h1>
    </div>
    <div class="h5-body">
      <div class="st-canvas" id="sim"></div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    if (window.MotionKit && MotionKit.kineticHeadline) MotionKit.kineticHeadline(tl, "#title", { mode: "clip-rise" });
    const viz = WhiteboardViz.sketchFlow("#sim", ${JSON.stringify({ title: '', steps: detSteps })});
    window.__seek = function(p) {
      const t = Math.max(0, Math.min(1, Number(p) || 0));
      tl.progress(Math.min(1, t / 0.78));
      if (viz && viz.setProgress) viz.setProgress(t);
    };
    window.addEventListener("message", function(e) {
      if (e.data && e.data.type === "seek") window.__seek(e.data.progress);
    });
    window.__seek(0.9);
  </script>
</body>
</html>`);
        const detBrowser = await verifyH5InBrowser({
          html: detHtml,
          themeId: input.themeId,
          brandPaletteId: input.brandPaletteId,
          channelDnaId: channelDna.id,
          artStyleId: input.artStyleId,
          checkBothAspectRatios: true,
        });
        if (!detBrowser || detBrowser.ok) {
          return {
            h5Html: detHtml,
            groundingAudit: lastGroundingAudit,
            browserAudit: detBrowser ?? { ok: true, durationMs: 0, issues: [] },
            usage: computeUsage(
              { ...settings, model: effectiveModelForUsage },
              inputTokens,
              outputTokens,
              `Cứu hộ đồ họa chuẩn 0-lỗi (WhiteboardViz): ${input.beat.title}`,
              { cachedInputTokens, thinkingTokens, stage: 'h5' },
            ),
            usedFallback: true,
          };
        }
      } catch {
        // ignore deterministic fallback errors
      }
    }

    if (lastQualityErrors.length > 0) {
      throw new Error(`Kiểm định H5 tự động phát hiện lỗi: ${lastQualityErrors.join('; ')}`);
    }

    const warningParts: string[] = [];
    if (lastGroundingAudit && !lastGroundingAudit.ok) {
      warningParts.push(`Bám sát tài liệu: ${lastGroundingAudit.violations.map((v) => v.detail).join(' ')}`);
    }
    if (lastBrowserAudit && !lastBrowserAudit.ok) {
      warningParts.push(`Hình học hiển thị: ${lastBrowserAudit.issues.map((i) => i.messageVi).join(' ')}`);
    }

    const slimBrowserAudit = lastBrowserAudit
      ? {
          ok: lastBrowserAudit.ok,
          skipped: lastBrowserAudit.skipped,
          durationMs: lastBrowserAudit.durationMs,
          issues: lastBrowserAudit.issues,
        }
      : undefined;

    return {
      h5Html: sanitized,
      groundingAudit: lastGroundingAudit,
      browserAudit: slimBrowserAudit,
      warningVi: warningParts.length > 0 ? warningParts.join(' | ') : undefined,
      usage: computeUsage(
        { ...settings, model: effectiveModelForUsage },
        inputTokens,
        outputTokens,
        `Vẽ H5: ${input.beat.title}`,
        {
          cachedInputTokens,
          thinkingTokens,
          stage: 'h5',
        },
      ),
      usedFallback: false,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Lỗi gọi API ${settings.providerId} (${settings.model}) khi vẽ H5: ${msg}`);
  }
}

export interface H5PromptSuggestion {
  label: string;
  prompt: string;
}

export interface SuggestH5PromptsResult {
  suggestions: H5PromptSuggestion[];
  usage: TokenUsageRecord;
  usedFallback: boolean;
}

function buildLocalFallbackPromptSuggestions(input: {
  projectTitle: string;
  beat: VideoBeat;
}): H5PromptSuggestion[] {
  const title = input.beat.title || input.projectTitle;
  const labels = (input.beat.diagramLabels ?? []).slice(0, 3).join(', ');
  const detailHint = labels ? ` làm nổi bật ${labels}` : '';
  return [
    {
      label: 'Mô phỏng từng bước',
      prompt: `Vẽ sơ đồ SVG 2D mô phỏng trực quan "${title}" từng bước từ trái sang phải${detailHint}, có chấm sáng chạy dọc đường dẫn và nhãn tiếng Việt ngắn gọn.`,
    },
    {
      label: 'So sánh 2 cột Đúng–Sai',
      prompt: `Chia khung hình thành 2 cột so sánh trực quan cho "${title}": bên trái nêu tình huống thường gặp/cách cũ, bên phải nêu cơ chế chuẩn kèm con số minh họa cụ thể.`,
    },
    {
      label: 'Infographic số liệu động',
      prompt: `Thiết kế bố cục gọn thoáng với 1 sơ đồ trung tâm về "${title}" kết hợp thẻ số liệu nhảy động và mũi tên nhấn mạnh 3 ý chính dễ nhớ.`,
    },
  ];
}

/**
 * Google AI Studio-style smart prompt helper: reads the current beat's narration & draft
 * and returns 3 tailored, ready-to-click Vietnamese visual prompt ideas for H5 generation.
 */
export async function suggestH5PromptsWithSettings(
  settings: StudioProviderSettings,
  input: {
    domain: string;
    projectTitle: string;
    aspectRatio: AspectRatio;
    beat: VideoBeat;
    draftPrompt?: string;
  },
): Promise<SuggestH5PromptsResult> {
  const fallback = buildLocalFallbackPromptSuggestions(input);
  if (settings.providerId === 'demo') {
    return {
      suggestions: fallback,
      usage: computeUsage(settings, 0, 0, 'Gợi ý Prompt H5 cục bộ (0 token)'),
      usedFallback: true,
    };
  }

  const systemPrompt = [
    'Bạn là Cố vấn Prompt Đồ họa Bài giảng (phong cách Google AI Studio Prompt Helper).',
    'Nhiệm vụ: Đọc tên cảnh và lời thuyết minh của giảng viên, đề xuất ĐÚNG 3 ý tưởng prompt tiếng Việt ngắn gọn, khác nhau rõ về cách trình bày hình ảnh (VD: 1. Mô phỏng cơ chế từng bước, 2. Ví dụ số liệu / So sánh 2 cột, 3. Sơ đồ tổng quan thoáng đẹp) để giảng viên bấm 1 chạm đưa vào bộ vẽ H5 SVG 2D.',
    'Trả về DUY NHẤT JSON hợp lệ:',
    '{"suggestions":[{"label":"Tên ngắn <= 4 từ","prompt":"Câu prompt mô tả bố cục, đối tượng và chuyển động rõ ràng (20-38 từ tiếng Việt)"}]}',
  ].join('\n');

  const userPrompt = [
    `Chủ đề bài giảng: ${input.projectTitle}`,
    `Khung hình: ${input.aspectRatio}`,
    `Tên cảnh: ${input.beat.title}`,
    `Lời thuyết minh cảnh này: "${input.beat.narration}"`,
    input.draftPrompt?.trim()
      ? `Ý nháp giảng viên đang gõ (hãy phát triển & tối ưu thêm): "${input.draftPrompt.trim()}"`
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  try {
    let rawText = '';
    let inputTokens = 0;
    let outputTokens = 0;
    let cachedInputTokens = 0;
    let thinkingTokens = 0;

    if (settings.providerId === 'antigravity-cli') {
      const agyRes = await callAgyCli({
        systemPrompt,
        userPrompt,
        model: resolveFastAgyModel(settings.model),
        binaryPath: settings.baseUrl,
        effort: 'low',
        timeoutMs: 60_000,
      });
      rawText = agyRes.text;
      inputTokens = agyRes.inputTokens;
      outputTokens = agyRes.outputTokens;
      cachedInputTokens = agyRes.cachedInputTokens;
      thinkingTokens = agyRes.thinkingTokens;
    } else if (settings.providerId === 'gemini') {
      const gem = await callGeminiOptimized({
        settings,
        systemPrompt,
        userPrompt,
        taskKind: 'light',
        temperature: 0.7,
        responseMimeType: 'application/json',
        timeoutMs: 18_000,
      });
      rawText = gem.text;
      inputTokens = gem.inputTokens;
      outputTokens = gem.outputTokens;
      cachedInputTokens = gem.cachedInputTokens;
      thinkingTokens = gem.thinkingTokens;
    } else if (settings.providerId === 'ollama-local') {
      const ollamaHost =
        settings.baseUrl.replace(/\/+$/, '').replace(/\/v1$/i, '') || 'http://127.0.0.1:11434';
      const res = await fetch(`${ollamaHost}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(45_000),
        body: JSON.stringify({
          model: settings.model,
          stream: false,
          format: 'json',
          think: false,
          options: { temperature: 0.5, num_ctx: 4096 },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      });
      if (!res.ok) throw new Error(`ollama-local HTTP ${res.status}`);
      const data = (await res.json()) as {
        message?: { content?: string };
        prompt_eval_count?: number;
        eval_count?: number;
      };
      rawText = (data.message?.content ?? '').replace(/<think>[\s\S]*?<\/think>/gi, '');
      inputTokens = data.prompt_eval_count ?? Math.round((systemPrompt.length + userPrompt.length) / 4);
      outputTokens = data.eval_count ?? Math.round(rawText.length / 4);
    } else {
      const base = settings.baseUrl.replace(/\/+$/, '');
      const endpoint = base.endsWith('/v1') ? `${base}/chat/completions` : `${base}/v1/chat/completions`;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (settings.apiKey) headers.Authorization = `Bearer ${settings.apiKey}`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: settings.model,
          temperature: 0.7,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
        signal: AbortSignal.timeout(18000),
      });
      if (!res.ok) throw new Error(`${settings.providerId} HTTP ${res.status}`);
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      };
      rawText = data.choices?.[0]?.message?.content ?? '';
      inputTokens = data.usage?.prompt_tokens ?? 220;
      outputTokens = data.usage?.completion_tokens ?? 180;
    }

    const cleaned = rawText
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```\s*$/i, '')
      .trim();
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    const parsed =
      start !== -1 && end > start
        ? (JSON.parse(cleaned.slice(start, end + 1)) as { suggestions?: H5PromptSuggestion[] })
        : null;
    const valid = (parsed?.suggestions ?? [])
      .filter((s) => s && typeof s.label === 'string' && typeof s.prompt === 'string' && s.prompt.trim().length > 10)
      .slice(0, 3)
      .map((s) => ({ label: s.label.trim().slice(0, 36), prompt: s.prompt.trim().slice(0, 260) }));

    if (valid.length === 0) throw new Error('Không phân tích được danh sách gợi ý.');
    return {
      suggestions: valid,
      usage: computeUsage(settings, inputTokens, outputTokens, `Gợi ý Prompt H5: ${input.beat.title}`, {
        cachedInputTokens,
        thinkingTokens,
        stage: 'suggest',
      }),
      usedFallback: false,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Lỗi gọi AI gợi ý Prompt (${settings.providerId}): ${msg}`);
  }
}
