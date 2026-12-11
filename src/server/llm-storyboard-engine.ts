import {
  PROVIDER_PRESETS,
  estimateVietnameseDurationMs,
  resolveLectureDepthPlan,
  sanitizeBeats,
  type AspectRatio,
  type IngestedAsset,
  type LectureDepthPreset,
  type TokenUsageRecord,
  type VideoBeat,
  type VideoStylePreset,
  type VisualMixMode,
} from '@/core/video-dsl';
import { resolveDomainPack } from '@/core/domain-packs';
import { getPhotoOverlayForBeat } from '@/core/channel-dna';
import {
  buildSectionPedagogyDirectiveVi,
  detectSectionPedagogyKind,
} from '@/core/textbook-outline-parser';
import type { StudioProviderSettings } from '@/server/studio-settings';
import {
  buildTokenUsageRecord,
  callGeminiOptimized,
  type GeminiTaskKind,
} from '@/server/gemini-optimizer';
import { callAgyCli, resolveFastAgyModel } from '@/server/agy-cli-bridge';
import { compressPagesForBudget } from '@/server/local-doc-compressor';
import {
  buildStoryboardGroundingContract,
  extractSourceExcerptForBeat,
  resolveEffectiveGroundingMode,
  verifyStoryboardGrounding,
  type ProjectGroundingReport,
  type SourceGroundingMode,
} from '@/core/source-grounding';

export interface GenerateStoryboardInput {
  prompt: string;
  domain: string;
  targetDurationSec: number;
  depthPreset?: LectureDepthPreset;
  visualMixMode?: VisualMixMode;
  aspectRatio: AspectRatio;
  stylePreset: VideoStylePreset;
  speechRate: number;
  assets: IngestedAsset[];
  /** Source faithfulness mode (auto-locked to 'strict-source' when text documents are present!) */
  groundingMode?: SourceGroundingMode;
  /** Optional display label of the attached textbook/section (e.g. "HQTCSDL · C1.2") */
  sourceLabel?: string;
  /** Optional page range label (e.g. "tr. 11–13") */
  pageRangeLabel?: string;
  /** Optional compact Cross-Episode Series Continuity Memory (~150–250 tokens) */
  seriesContextBlock?: string;
  /** Optional explicit episode title enforced for consistent series naming */
  overrideTitle?: string;
}

export interface GenerateStoryboardOutput {
  title: string;
  beats: VideoBeat[];
  usage: TokenUsageRecord;
  usedFallbackDemo: boolean;
  warningVi?: string;
  groundingMode: SourceGroundingMode;
  groundingReport: ProjectGroundingReport;
}

function parseDataUrl(dataUrl: string): { mimeType: string; base64: string } | null {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  return { mimeType: match[1], base64: match[2] };
}

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const cleaned = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```\s*$/i, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  const slice = cleaned.slice(start, end + 1);
  try {
    return JSON.parse(slice) as Record<string, unknown>;
  } catch {
    try {
      return JSON.parse(slice.replace(/,\s*([}\]])/g, '$1')) as Record<string, unknown>;
    } catch {
      return null;
    }
  }
}

const EXPLICIT_REAL_PHOTO_PROMPT_RE =
  /(?:chèn|dùng|lấy|tìm|minh\s*họa(?:\s*bằng)?)\s*ảnh\s*(?:thật|chụp\s*thực\s*tế|thực\s*tế)|ảnh\s*chụp\s*thực\s*tế|hình\s*ảnh\s*chụp\s*thật/i;

/**
 * Detects full-page A4/Letter raster page scans extracted from scanned PDFs
 * (e.g. `HSK 1 Workbook.pdf — Trang 8 (Hình 3)` at ~566×800).
 * These full-page scans should STILL be fed to AI Vision for OCR reading,
 * but MUST NOT be pasted raw onto video slides as `image-focus` screenshots!
 */
export function isFullPagePdfScanAsset(asset: {
  name?: string;
  width?: number;
  height?: number;
}): boolean {
  const name = asset.name ?? '';
  if (!/—\s*Trang\s+\d+\s*\(Hình\s+\d+\)/i.test(name)) return false;
  const w = Number(asset.width ?? 0);
  const h = Number(asset.height ?? 0);
  if (w > 0 && h >= 640) {
    const ratio = h / w;
    // Standard portrait scanned textbook/workbook pages (A4 = 1.414, Letter = 1.294, B5 = 1.41)
    if (ratio >= 1.22 && ratio <= 1.62) return true;
  }
  return false;
}

/**
 * Prevents repetitive `image-focus` slides in `auto-hybrid` mode:
 * - Each uploaded `assetId` may appear at most ONCE across the lecture (never 4-5 slides repeating the same image!)
 * - Never place two `image-focus` beats back-to-back
 * - Cap total `image-focus` scenes to <= 25% of beats so lectures stay rich with living H5 animations
 */
export function rebalanceHybridPhotoBeats(
  beats: VideoBeat[],
  visualMixMode?: VisualMixMode,
): VideoBeat[] {
  if (visualMixMode === 'photo-canva' || beats.length === 0) return beats;
  const maxPhotoBeats = Math.max(1, Math.floor(beats.length * 0.25));
  const usedAssets = new Set<string>();
  let photoCount = 0;
  let prevWasPhoto = false;

  return beats.map((b) => {
    if (b.visualMode !== 'image-focus') {
      prevWasPhoto = false;
      return b;
    }
    const key = b.assetId || b.imageQuery?.trim().toLowerCase() || '';
    const isDuplicateAsset = Boolean(key && usedAssets.has(key));
    if (isDuplicateAsset || prevWasPhoto || photoCount >= maxPhotoBeats) {
      prevWasPhoto = false;
      return {
        ...b,
        visualMode: 'diagram-2d' as const,
        assetId: undefined,
        imageQuery: undefined,
        photoOverlay: undefined,
      };
    }
    if (key) usedAssets.add(key);
    photoCount += 1;
    prevWasPhoto = true;
    return b;
  });
}

export function shouldEnableInternetRealPhotos(params: {
  visualMixMode?: VisualMixMode;
  domain: string;
  prompt: string;
  hasUploadedImages: boolean;
}): boolean {
  if (params.hasUploadedImages) return false;
  const mode = params.visualMixMode ?? 'auto-hybrid';
  if (mode === 'pure-h5') return false;
  if (mode === 'photo-canva') return true;
  const pack = resolveDomainPack(params.domain, params.prompt);
  if (pack.photoSceneRatio >= 0.25) return true;
  // In default `auto-hybrid` mode, prioritize 100% living H5 animated illustrations & simulations!
  // Only fetch static Wikimedia/Openverse stock photos if the user explicitly asks for real photos in their prompt
  // (or explicitly switches the toolbar toggle to `photo-canva`).
  return EXPLICIT_REAL_PHOTO_PROMPT_RE.test(params.prompt);
}

function buildSystemPrompt(
  targetDurationSec: number,
  depthPreset: LectureDepthPreset | undefined,
  stylePreset: VideoStylePreset,
  domain: string,
  promptHint: string,
  hasUploadedImages: boolean,
  hasUploadedDocs: boolean,
  docChars: number,
  imageCount: number,
  allowInternetPhotos = false,
  groundingMode: SourceGroundingMode = 'open-knowledge',
  sourceLabel?: string,
  pageRangeLabel?: string,
): string {
  const depthPlan = resolveLectureDepthPlan({
    depthPreset,
    targetDurationSec,
    docChars,
    imageCount,
    promptChars: promptHint.length,
  });
  const targetBeats = depthPlan.targetBeats;
  const targetWords = depthPlan.targetWords;
  const effectiveSec = depthPlan.effectiveDurationSec;
  const wordsPerBeatRange =
    depthPlan.preset.id === 'summary' ? '22–34' : '32–48';
  const pack = resolveDomainPack(domain, promptHint);
  const isAuto = !domain || domain === 'auto' || domain.toLowerCase().includes('tự động');

  const visualModePolicy = hasUploadedImages
    ? [
        'CHẾ ĐỘ HÌNH ẢNH KẾT HỢP HOẠT HÌNH H5 (GIÁO VIÊN ĐÃ TẢI ẢNH / SLIDE / PDF CÓ BIỂU ĐỒ):',
        '- Hãy QUAN SÁT THẬT KỸ từng ảnh đính kèm qua AI Vision: đọc đúng chữ, vật thể, biểu đồ, số liệu và xác định đúng vị trí tọa độ (x, y) thật trên bức ảnh!',
        '- QUY TẮC CÂN BẰNG HYBRID (TỐI ƯU TOKEN & TRÁNH LẶP HÌNH): Mỗi ảnh gốc từ Slide/PDF chỉ dùng cho tối đa 1–2 cảnh visualMode="image-focus" (kèm đúng "assetId" và zoom vào chi tiết khác nhau). Các cảnh giải thích khái niệm, công thức, cơ chế truyền dẫn hoặc so sánh KHÔNG có trong ảnh thì BẮT BUỘC dùng visualMode="diagram-2d" (để vẽ hoạt hình H5 SVG sinh động)!',
        '- TUYỆT ĐỐI KHÔNG tự tìm ảnh mạng bên ngoài và KHÔNG lặp lại cùng một chú thích/mũi tên ở nhiều cảnh! Mỗi cảnh image-focus chỉ đặt tối đa 1–2 chú thích (annotations) CHỈ ĐÚNG VẬT THỂ CÓ THẬT TRONG ẢNH tại tọa độ thực tế (0..1 theo đúng ảnh gốc); nếu dùng lại cùng một ảnh ở cảnh sau thì PHẢI chú thích một chi tiết MỚI HOÀN TOÀN.',
        '- QUY ƯỚC TỌA ĐỘ CHÚ THÍCH TRÊN ẢNH (CỰC KỲ QUAN TRỌNG):',
        '  • "spotlight" / "callout" / "laserCursor": (x, y) là TÂM điểm cần nhấn mạnh trên ảnh gốc.',
        '  • "arrow": (x, y) là ĐUÔI mũi tên (nơi đặt nhãn chữ ở vùng trống), (x2, y2) là ĐẦU mũi tên chỉ thẳng vào vật thể/cột dữ liệu đích.',
        '  • "dashedBox": (x, y) là GÓC TRÊN-TRÁI (TOP-LEFT) của khung chữ nhật (KHÔNG phải tâm!), với chiều rộng w và chiều cao h sao cho x + w <= 0.96, y + h <= 0.88.',
        '- QUY TẮC ZOOM AN TOÀN CHO BIỂU ĐỒ / SLIDE CÓ CHỮ: Nếu ảnh là biểu đồ, bảng số liệu hoặc slide chứa chữ, giữ zoomFrom=1.0 và zoomTo=1.06..1.14 để toàn bộ tiêu đề, trục và con số luôn sắc nét, không bị cắt mép! Chỉ zoom mạnh (1.15..1.4) trên ảnh chụp phong cảnh/công trình kiến trúc.',
        '- Đặt photoOverlay xoay vòng hợp ngữ cảnh: "clean-editorial", "canva-split", "canva-split-right", "vox-spotlight", "magazine-hero", "polaroid-collage", "cinema-letterbox", hoặc "blueprint-callout" (cho ảnh kiến trúc/kỹ thuật).',
      ].join('\n')
    : allowInternetPhotos
      ? [
          'CHẾ ĐỘ LAI CANVA + ẢNH THẬT INTERNET 0-TOKEN + HOẠT HÌNH H5:',
          '- Kết hợp hài hòa 2 loại cảnh trong cùng video (cảnh 1 dùng "title-card"):',
          '  1) 35–50% cảnh giới thiệu công trình thật, địa danh, hiện vật, không gian, đời sống thực tế: đặt visualMode="image-focus", xoay vòng photoOverlay giữa "magazine-hero", "vox-spotlight", "polaroid-collage", "cinema-letterbox", "canva-split", "canva-split-right" (tốn 0 token H5, đa dạng bố cục báo chí!), ghi "imageQuery" bằng TIẾNG ANH cụ thể 3–6 danh từ chụp ảnh thật, KHÔNG đặt "assetId", và viết ĐÚNG 3 gạch đầu dòng súc tích vào "diagramLabels"!',
          '  2) 50–65% cảnh giải thích nguyên lý, cơ chế, công thức, sơ đồ so sánh, dòng năng lượng/số liệu: BẮT BUỘC đặt visualMode="diagram-2d" (hệ thống tự vẽ hoạt hình H5 SVG + GSAP 60fps).',
          '- Với cảnh image-focus kiểu canva-split, để "annotations": [] (không vẽ mũi tên đoán mò lên ảnh chưa thấy).',
        ].join('\n')
      : [
          'CHẾ ĐỘ 100% HOẠT HÌNH H5 VECTOR (GIÁO VIÊN KHÔNG TẢI ẢNH LÊN):',
          '- TUYỆT ĐỐI BẮT BUỘC: Dùng 100% visualMode="diagram-2d" (sẽ tự động vẽ thành hoạt hình H5 SVG 2D + GSAP sắc nét) cho mọi cảnh nội dung VÀ CẢNH KẾT THÚC CUỐI CÙNG (CHỈ duy nhất cảnh #1 mở đầu mới được đặt "title-card" — TUYỆT ĐỐI KHÔNG đặt "title-card" cho cảnh kết thúc/tổng kết!).',
          '- CẤM TUYỆT ĐỐI đặt visualMode="image-focus"! CẤM bịa ảnh mạng Wikimedia hay nhét ảnh ngẫu nhiên không liên quan vào bài giảng!',
          hasUploadedDocs
            ? '- Bám sát 100% số liệu, khái niệm và cấu trúc trong tài liệu PDF/Slide/DOCX giáo viên cung cấp để đưa vào lời thuyết minh và diagramLabels.'
            : '- Bám sát 100% ĐÚNG chủ đề người dùng yêu cầu (KHÔNG tự ý bẻ lái sang ngành khác!).',
        ].join('\n');

  const groundingContract = buildStoryboardGroundingContract({
    mode: groundingMode,
    sourceLabel,
    pageRangeLabel,
  });

  const autoChapterPedagogyLine = hasUploadedDocs
    ? buildSectionPedagogyDirectiveVi(
        detectSectionPedagogyKind({
          title: sourceLabel || promptHint.slice(0, 140),
          headingLabel: sourceLabel || '',
          rawTextSlice: promptHint,
        }),
      )
    : '';

  return [
    'Bạn là Đạo diễn Video Bài giảng Đại học Đa ngành hàng đầu (phong cách 3Blue1Brown / TED-Ed / Kurzgesagt / Vox / Motion Canvas) — chuyên tạo kịch bản Video Giải thích bằng tiếng Việt cuốn hút, chính xác khoa học và giàu mô phỏng trực quan cho MỌI lĩnh vực học thuật.',
    groundingContract,
    autoChapterPedagogyLine,
    isAuto
      ? 'CHỦ ĐỀ & CHUYÊN NGÀNH: Tự nhận diện chính xác 100% theo đúng nội dung yêu cầu & học liệu của người dùng — TUYỆT ĐỐI KHÔNG ép vào khuôn mẫu của ngành khác!'
      : `CHUYÊN NGÀNH ÁP DỤNG: ${pack.labelVi}.`,
    `CẤU TRÚC SƯ PHẠM: ${pack.pedagogyRulesVi}`,
    `ĐỘ SÂU & ĐỘ DÀI BÀI GIẢNG: ${depthPlan.pedagogyDirectiveVi}`,
    visualModePolicy,
    `Phong cách khung hình: ${stylePreset === 'reel-explainer' ? 'Reels dọc 9:16 tốc độ nhanh, hook mạnh' : stylePreset === 'slide-lecture' ? 'Giảng đường ngang 16:9 sắc nét, mạch lạc' : 'Phân tích chuyên sâu từ Ảnh/Học liệu tải lên'}.`,
    `Độ dài mục tiêu: ~${effectiveSec} giây (${targetBeats} cảnh, tổng cộng ~${targetWords} từ tiếng Việt).`,
    'BẮT BUỘC chỉ trả về 1 JSON object hợp lệ (không markdown thừa, không giải thích ngoài JSON) theo cấu trúc:',
    '{',
    '  "title": "Tiêu đề ngắn gọn, bám sát 100% chủ đề người dùng nhập",',
    '  "beats": [',
    '    {',
    '      "title": "Tên cảnh ngắn",',
    ...(hasUploadedDocs
      ? [
          '      "sourceRef": "Trang / Slide / Mục tương ứng trong tài liệu gốc (VD: Trang 11–12)",',
          '      "sourceAnchor": "1–3 từ khóa, tên bảng hoặc công thức nguyên văn từ tài liệu gốc",',
        ]
      : []),
    `      "visualMode": ${hasUploadedImages || allowInternetPhotos ? '"image-focus" | "diagram-2d" | "title-card"' : '"diagram-2d" | "title-card"'},`,
    ...(hasUploadedImages
      ? [
          '      "assetId": "id ảnh giáo viên tải lên (bắt buộc khi visualMode=image-focus)",',
          '      "photoOverlay": "clean-editorial" | "canva-split" | "canva-split-right" | "vox-spotlight" | "magazine-hero" | "polaroid-collage" | "cinema-letterbox" | "blueprint-callout" | "before-after-split" | "landmark-hud",',
        ]
      : allowInternetPhotos
        ? [
            '      "imageQuery": "3-6 từ khóa tiếng Anh mô tả ảnh chụp thật ngoài đời (bắt buộc khi visualMode=image-focus)",',
            '      "photoOverlay": "magazine-hero" | "vox-spotlight" | "polaroid-collage" | "cinema-letterbox" | "canva-split" | "canva-split-right" | "blueprint-callout",',
          ]
        : []),
    '      "sceneKind": "concept-diagram" | "architecture-flow" | "comparison-vs" | "data-chart" | "algo-code" | "simulation-math" | "simulation-3d" | "circuit-physics" | "chem-molecule" | "biomed-anatomy" | "chart-finance" | "geo-map" | "t-account" | "matrix-2x2" | "language-studio" | "editorial-timeline",',
    '      "layoutRhythm": "hero-hook" | "full-simulation" | "split-left" | "split-right" | "code-live-graph" | "before-after" | "dark-spotlight",',
    '      "simulationFamily": "physical-metaphor" | "layered-cutaway" | "live-flow-sankey" | "metric-chart-gauge" | "dramatic-split-contrast" | "causal-timeline" | "interactive-workbench" | "editorial-hero-poster",',
    '      "stageShell": "frameless-canvas" | "hero-stat-spotlight" | "triptych-story-strip" | "split-contrast-arena" | "journey-timeline" | "sim-left-notes-right" | "sim-right-notes-left",',
    '      "visualConcept": "Mô tả cụ thể 1-2 câu CẢNH MÔ PHỎNG sẽ vẽ (VD: Cán cân 1:1 giữa Tiền NHTW và Tiền gửi NHTM nghiêng rồi thăng bằng; hoặc 3 tầng M0 ⊂ M1 ⊂ M2 nở dần từ lõi; hoặc đồng hồ hiệu năng chuyển từ Xanh sang Đỏ khi dữ liệu phình to)",',
    '      "animationAction": "1 động tác chuyển động dạy học cụ thể (VD: Kim đồng hồ quay từ Xanh sang Đỏ; Đồng xu chảy từ kho NHTW qua đường biên đứt nét ra ví cư dân; Tầng lớp mở rộng dần theo lời đọc)",',
    '      "engineHint": "custom-svg-metaphor | <ThưViện.hàm> (chọn theo Quy tắc 3 bên dưới)",',
    '      "diagramPreset": "pile-group-stress" | "cause-effect-flow" | "layered-cutaway" | "step-timeline" | "comparison-split",',
    '      "diagramLabels": ["Đối tượng / số liệu minh hoạ cụ thể 1", "Chi tiết 2", "Kết quả / Điểm nhấn 3"],',
    '      "diagramStage": 0..3,',
    '      "focusX": 0.15..0.85, "focusY": 0.15..0.85, "zoomFrom": 1.0..1.35, "zoomTo": 1.08..1.8,',
    `      "narration": "Lời thuyết minh tiếng Việt cuốn hút, chính xác khoa học (${wordsPerBeatRange} từ/cảnh, không markdown/ký tự lạ)",`,
    '      "annotations": [',
    '        { "type": "arrow" | "spotlight" | "dashedBox" | "callout" | "laserCursor", "x": 0.2..0.8, "y": 0.2..0.72, "x2": 0.2..0.8, "y2": 0.2..0.72, "w": 0.25, "h": 0.2, "radius": 0.1, "label": "Nhãn ngắn <= 5 từ (KHÔNG lặp lại)", "color": "#B91C1C" }',
    '      ]',
    '    }',
    '  ]',
    '}',
    'NGUYÊN TẮC CỐT LÕI:',
    groundingMode === 'strict-source'
      ? '1. BÁM SÁT 100% NỘI DUNG TÀI LIỆU GỐC — giữ nguyên định nghĩa, tên bảng, cú pháp, ví dụ và con số của sách (TUYỆT ĐỐI KHÔNG bịa con số hoặc ví dụ ngoài sách!). LƯU Ý QUAN TRỌNG: Khóa nguyên bản CHỈ cấm bịa dữ kiện/số liệu sai sách — hoàn toàn ĐƯỢC PHÉP và KHUYẾN KHÍCH sáng tạo ẨN DỤ THỊ GIÁC, THANG ĐO ĐỊNH TÍNH (Nhanh → Nghẽn, Thấp → Cao), CÁN CÂN, PHÂN TẦNG LỒNG NHAU, ĐỐI CHIẾU 2 VẾ và HOẠT HÌNH MÔ PHỎNG CƠ CHẾ để giải thích kiến thức gốc cực sinh động!'
      : '1. BÁM SÁT 100% CHỦ ĐỀ NGƯỜI DÙNG NHẬP — có ví dụ thực tế và con số khoa học cụ thể.',
    '2. ĐẠO DIỄN MÔ PHỎNG ĐA DẠNG & ĐÚNG BẢN CHẤT CHUYÊN NGÀNH (CHỐNG LẶP SƠ ĐỒ HỘP MŨI TÊN): Với MỌI cảnh diagram-2d, BẮT BUỘC điền đủ `simulationFamily`, `stageShell`, `visualConcept` và `animationAction` thật cụ thể theo nội dung bài! Trong 1 tập 10–15 cảnh, PHẢI pha trộn ít nhất 5–6 `simulationFamily` khác nhau (`physical-metaphor`, `layered-cutaway`, `metric-chart-gauge`, `dramatic-split-contrast`, `causal-timeline`, `interactive-workbench`, `editorial-hero-poster`, `live-flow-sankey`), CẤM lặp `simulationFamily` ở 2 cảnh liền kề, và KHỐNG CHẾ tối đa <= 25% số cảnh dùng sơ đồ luồng `live-flow-sankey`! Luôn khớp ĐÚNG bản chất: (a) cảnh bố trí mặt bằng / phân khu tầng kiến trúc → mô tả bản vẽ mặt bằng 2D có kích thước & trục thông gió (KHÔNG dùng bảng chữ); (b) cảnh mật độ xây dựng / khoảng lùi 1 lô đất → mô tả sơ đồ thửa đất & khoảng lùi sân trước/sân sau (KHÔNG vẽ bản đồ phân khu TOD toàn đô thị); (c) cảnh so sánh đối lập 2 phương án (Có vs Không, Trước vs Sau) → BẮT BUỘC chọn `simulationFamily="dramatic-split-contrast"`, `stageShell="split-contrast-arena"` (CẤM chọn `causal-timeline` cho so sánh A vs B!); (d) cảnh vật liệu / quang học / cách nhiệt (kính Low-E, bức xạ UV/IR) → chọn `simulationFamily="physical-metaphor"` mô phỏng tia truyền qua & phản xạ (CẤM biến thành 3 hộp quy trình IT!). CHỈ có DUY NHẤT 1 cảnh tổng kết/kết thúc ở cuối bài.',
    '3. CHỌN ĐÚNG ĐỘNG CƠ MÔ PHỎNG `engineHint` THEO 3 TẦNG (CHỈ GHI ĐÚNG TÊN HÀM CÓ THẬT, KHÔNG ÉP SAI NGÀNH, KHÔNG LẶP KHUÔN): (Tầng 1 - Chuyên ngành sâu) Chọn đúng tên hàm nếu cảnh khớp chính xác: Toán/Oxyz (`MathViz.drawPolyhedron`, `MathViz.plotRiemannSum`, `MathViz.plotTangent`, `MathViz.drawMatrixGrid`, `MathViz.createAxes2D`), Mỹ thuật/Ký họa (`SketchViz.drawGoldenRatio`, `SketchViz.drawPerspectiveBox`, `SketchViz.drawHumanScale`), CSDL/Thuật toán (`FlowLayout.erdDiagram`, `AlgoViz.codeStepper`, `AlgoViz.neuralNet`, `AlgoViz.singleNeuron`, `AlgoViz.arraySort`, `AlgoViz.treeGraph`, `AlgoViz.terminal`), Điện/Lý/Hóa/Y (`PhysicsViz.circuit`, `PhysicsViz.mosfetSwitch`, `PhysicsViz.hBridge`, `PhysicsViz.buckConverter`, `PhysicsViz.opAmp`, `PhysicsViz.pidStepResponse`, `PhysicsViz.bodePlot`, `PhysicsViz.powerGrid`, `PhysicsViz.oscilloscope`, `PhysicsViz.beamStress`, `PhysicsViz.vectorDiagram`, `WaveViz.timing`, `ChemViz.molecule`, `ChemViz.reaction`, `ChemViz.bohrAtom`, `ChemViz.dnaHelix`, `BioMedViz.ecgMonitor`, `BioMedViz.pkCurve`, `BioMedViz.synapse`, `BioMedViz.cellMembrane`), XD/DA/Kiến trúc/Thiết kế (`CivilViz.roadSection`, `CivilViz.rebarSection`, `CivilViz.intersectionSim`, `CivilViz.hydraulicNet`, `ProjectViz.cpmGantt`, `ProjectViz.evmCurve`, `ProjectViz.boqTable`, `InteriorViz.floorPlan`, `InteriorViz.lotSetback`, `InteriorViz.glazingOptics`, `InteriorViz.lighting3d`, `InteriorViz.materialBoard`, `InteriorViz.sectionCut`, `DesignViz.wcagContrast`, `DesignViz.palette603010`, `DesignViz.colorWheel`, `DesignViz.bezierLab`, `DesignViz.typeGrid`), Tài chính/Du lịch/Địa/Ngoại ngữ (`FinanceViz.tAccountLedger`, `FinanceViz.npvCashflow`, `FinanceViz.candlestick`, `FinanceViz.incoterms`, `FinanceViz.sankey`, `HospitalityViz.tableSetting`, `HospitalityViz.tourCosting`, `HospitalityViz.revparKpi`, `GeoViz.urbanZoning`, `GeoViz.mount`, `HanziViz.mount`, `HanziViz.toneCurve`, `HanziViz.rubySentence`, `EditorialViz.syntaxTree`, `EditorialViz.englishIntonation`), hoặc 3D cơ khí/vật thể thật (`ThreeViz.customAssembly`, `ThreeViz.cylinderCutaway`, `ThreeViz.explodedArch`, `ThreeViz.whiteMassingStage`, `ThreeViz.sectionCut`, `ThreeViz.orbitalSystem`, `ThreeViz.helixStructure`, `ThreeViz.surfacePlot3D`, `SimViz.flowField`). (Tầng 2 - Biểu tượng đời thực riêng) Chọn `"custom-svg-metaphor"` khi cảnh gắn với hình tượng đặc trưng ngoài đời (đồng hồ Pomodoro 25:00, tháp Maslow 5 tầng, tảng băng trôi 10/90, bánh đà flywheel, pin năng lượng, nhiệt kế, lịch tuần...). (Tầng 3 - Tư duy đa ngành) Xoay vòng không trùng lặp giữa `EChartsViz.radar`, `EChartsViz.funnel`, `EChartsViz.scatter`, `EChartsViz.gauge`, `EChartsViz.bar`, `EChartsViz.line`, `EChartsViz.pie`, `MetaphorViz.balanceScale`, `MetaphorViz.prismFilter`, `MetaphorViz.xrayDiff`, `MetaphorViz.splitArena`, `MetaphorViz.nestedLayers`, `MetaphorViz.anchorDrift`, `MetaphorViz.documentErosion`, `MetaphorViz.entityFlow`, `MetaphorViz.gaugeMeter`, `WhiteboardViz.conceptPin`, `WhiteboardViz.sketchFlow`, `EditorialViz.timeline`, `EditorialViz.venn`, `SimViz.agentSim`, `SimViz.isotypeGrid`, `SimViz.metroMap`, `SimViz.isoStack`.',
    '4. Mọi tọa độ y nằm trong [0.16..0.72] để không đè lên phụ đề phía dưới (y > 0.78). Mỗi cảnh tối đa 1–2 annotations rõ ràng, KHÔNG trùng lặp nhau.',
  ].join('\n');
}

function buildUserPrompt(
  input: GenerateStoryboardInput,
  allowInternetPhotos = false,
  isLocalSmallModel = false,
): string {
  const allImageAssets = input.assets.filter((a) => a.kind === 'image' && a.dataUrl);
  const imageAssets =
    input.visualMixMode === 'photo-canva'
      ? allImageAssets
      : allImageAssets.filter((a) => !isFullPagePdfScanAsset(a));
  const scannedPageCount = allImageAssets.length - imageAssets.length;
  const textAssets = input.assets.filter((a) => a.extractedText && a.extractedText.trim().length > 0);

  const isAutoDomain = !input.domain || input.domain === 'auto' || input.domain.toLowerCase().includes('tự động');
  const lines: string[] = [
    ...(isAutoDomain ? [] : [`Lĩnh vực: ${input.domain}`]),
    ...(input.seriesContextBlock
      ? [input.seriesContextBlock]
      : [
          'QUY TẮC KẾT BÀI CHO BÀI GIẢNG ĐƠN LẺ ĐỘC LẬP (NGƯỜI DÙNG CHỈ SOẠN 1 BÀI GIẢNG, KHÔNG THEO CHUỖI CHƯƠNG MỤC): Ở cảnh cuối cùng, chỉ tổng kết quy tắc cốt lõi & gợi ý ứng dụng thực tế của CHÍNH bài giảng này — TUYỆT ĐỐI CẤM bịa ra hoặc nhắc đến "Bài học tiếp theo", "Tập tiếp theo", "Chương tiếp theo", "Ở video sau..." trong tiêu đề cảnh, diagramLabels hay lời thuyết minh narration!',
        ]),
    `Chủ đề / Yêu cầu của người dùng: ${input.prompt}`,
    `Tỷ lệ video: ${input.aspectRatio}`,
  ];

  if (imageAssets.length > 0) {
    lines.push(
      `Danh sách hình minh họa/biểu đồ giáo viên đã tải lên (${imageAssets.length} ảnh đã gửi kèm qua Vision — mỗi assetId CHỈ dùng tối đa 1 cảnh image-focus duy nhất, phần còn lại BẮT BUỘC dùng diagram-2d để vẽ hoạt hình H5 sống động):`,
      ...imageAssets.map((a, idx) => `- Ảnh ${idx + 1}: assetId="${a.id}", tên="${a.name}"`),
    );
  } else if (scannedPageCount > 0) {
    lines.push(
      `Lưu ý tài liệu sách scan (${scannedPageCount} ảnh trang scan đã gửi qua AI Vision): Hãy đọc chính xác 100% chữ, từ vựng, hội thoại và bài tập trên trang sách scan, NHƯNG TUYỆT ĐỐI KHÔNG dán nguyên ảnh trang scan lên slide (CẤM dùng image-focus) — hãy chuyển toàn bộ kiến thức trên trang thành 100% cảnh hoạt hình H5 sinh động (diagram-2d / title-card)!`,
    );
  } else if (allowInternetPhotos) {
    lines.push(
      'Lưu ý chế độ Lai Canva + Ảnh thật Internet (0 token): Với các cảnh giới thiệu công trình, địa danh, không gian, hiện vật hoặc đối tượng có thật ngoài đời (khoảng 35–50% số cảnh nội dung), BẮT BUỘC đặt visualMode="image-focus", photoOverlay="canva-split", ghi "imageQuery" bằng TIẾNG ANH 3–6 từ khóa mô tả ảnh chụp thật rõ nét (KHÔNG đặt assetId), "annotations": [], và viết ĐÚNG 3 ý ngắn vào "diagramLabels" cho thẻ Canva. Các cảnh giải thích cơ chế, sơ đồ nguyên lý, luồng vật lý hoặc so sánh dùng visualMode="diagram-2d" để hệ thống vẽ H5 SVG!',
    );
  } else {
    lines.push('Lưu ý: Không có ảnh tải lên → tạo kịch bản 100% Hoạt hình H5 SVG 2D (diagram-2d / title-card), tuyệt đối không đặt image-focus.');
  }

  if (textAssets.length > 0) {
    // Full-document budget scaled by depthPreset & provider context window:
    // Cloud Gemini (1M context) reads the ENTIRE textbook in Comprehensive mode (up to 180k chars);
    // local small models stay compact (8k chars) to fit comfortably in 16GB RAM KV cache.
    const docCap = isLocalSmallModel
      ? 8_000
      : input.depthPreset === 'comprehensive'
        ? 180_000
        : input.depthPreset === 'in-depth'
          ? 70_000
          : input.depthPreset === 'summary'
            ? 10_000
            : 28_000;
    const allUnits: string[] = [];
    for (const a of textAssets) {
      const raw = (a.extractedText ?? '').trim();
      if (!raw) continue;
      const units = raw
        .split(/\n{2,}(?=\[(?:Slide|Trang|Mục)\s+\d+)/)
        .map((u) => u.trim())
        .filter(Boolean);
      if (units.length > 1) {
        allUnits.push(...units.map((u) => `(${a.name}) ${u}`));
      } else {
        allUnits.push(`--- ${a.name} ---\n${raw}`);
      }
    }
    const compressed = compressPagesForBudget({
      pages: allUnits,
      prompt: `${input.domain} ${input.prompt}`,
      maxChars: docCap,
    });
    const digestNote =
      compressed.savedPct > 0
        ? ` (đã lọc rác & nén cục bộ 0-token -${compressed.savedPct}%, giữ ${compressed.keptPages}/${compressed.totalPages} phần trọng tâm)`
        : '';
    lines.push(
      `Nội dung Slide / Tài liệu đã bóc cục bộ 0-token${digestNote}:\n${compressed.condensedText}`,
    );
  }

  return lines.join('\n\n');
}

function computeCostRecord(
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
    stage: opts?.stage,
    note,
  });
}

function buildSmartDemoStoryboard(input: GenerateStoryboardInput): {
  title: string;
  beats: VideoBeat[];
} {
  const imageAssets = input.assets.filter((a) => a.kind === 'image' && a.dataUrl);
  const textAssets = input.assets.filter((a) => a.extractedText && a.extractedText.trim().length > 0);
  const rawParagraphs = textAssets
    .flatMap((a) => (a.extractedText ?? '').split(/\n+/))
    .map((p) => p.trim())
    .filter((p) => p.length > 24);

  const topic = input.prompt.trim() || 'Giải thích trực quan bài học';
  const shortTopic = topic.length > 52 ? `${topic.slice(0, 50).trim()}…` : topic;
  const targetBeats = Math.max(6, Math.min(14, Math.round(input.targetDurationSec / 11)));
  const primaryImg = imageAssets[0]?.id;

  const presets: Array<'cause-effect-flow' | 'layered-cutaway' | 'step-timeline' | 'comparison-split' | 'pile-group-stress'> = [
    'cause-effect-flow',
    'layered-cutaway',
    'step-timeline',
    'comparison-split',
    'pile-group-stress',
  ];

  const beats: Partial<VideoBeat>[] = [];
  for (let i = 0; i < targetBeats; i += 1) {
    const imgAsset = imageAssets.length > 0 ? imageAssets[i % imageAssets.length] : undefined;
    const docSnippet = rawParagraphs[i % Math.max(1, rawParagraphs.length)];
    const isHook = i === 0;
    const isEnd = i === targetBeats - 1;
    const useImage = Boolean(imgAsset) && (isHook || i % 2 === 1);

    let title = `Phần ${i + 1}: Phân tích trọng tâm`;
    let narration = '';
    if (isHook) {
      title = '1. Đặt vấn đề & Quan sát';
      narration = `Hôm nay chúng ta cùng giải mã nhanh cơ chế cốt lõi của chủ đề này. Hãy nhìn kỹ vào điểm nổi bật trên hình để thấy nguyên nhân thực sự phía sau.`;
    } else if (isEnd) {
      title = `${i + 1}. Kết luận & Quy tắc ghi nhớ`;
      narration = `Tóm lại, chỉ cần ghi nhớ đúng ba yếu tố cốt lõi vừa phân tích, người học có thể áp dụng chính xác ngay vào thực tế thiết kế và giảng dạy.`;
    } else if (docSnippet) {
      title = `${i + 1}. Trọng tâm tài liệu (${i}/${targetBeats - 2})`;
      narration = `Tài liệu nhấn mạnh điểm then chốt sau: ${docSnippet.slice(0, 120)}. Quan sát trên sơ đồ trực quan giúp thấy ngay mối liên hệ nhân quả.`;
    } else {
      const stages = [
        'Trạng thái làm việc tiêu chuẩn',
        'Khi điều kiện biên vượt ngưỡng',
        'Tác động lan truyền kế cận',
        'So sánh phương án đúng và sai',
        `Ứng dụng thực tế (${input.domain || 'chuyên môn'})`,
      ];
      title = `${i + 1}. ${stages[(i - 1) % stages.length]}`;
      narration = `Ở góc nhìn số ${i}, hãy chú ý vùng khoanh sáng: đây chính là mắt xích quyết định cách hệ thống vận hành và tạo ra sự khác biệt lớn về hiệu quả.`;
    }

    const focusPositions: Array<[number, number]> = [
      [0.5, 0.45],
      [0.36, 0.42],
      [0.64, 0.46],
      [0.5, 0.56],
      [0.44, 0.36],
    ];
    const [fx, fy] = focusPositions[i % focusPositions.length];

    beats.push({
      id: `beat_${i + 1}`,
      title,
      visualMode: useImage ? 'image-focus' : isHook && !imgAsset ? 'title-card' : 'diagram-2d',
      assetId: useImage ? imgAsset?.id : undefined,
      diagramPreset: presets[i % presets.length],
      diagramLabels: [
        input.domain || 'Chủ đề trọng tâm',
        `Bước ${i + 1}: Cơ chế chính`,
        'Điểm cần lưu ý',
      ],
      diagramStage: i % 4,
      focusX: fx,
      focusY: fy,
      zoomFrom: useImage ? 1.04 : 1.0,
      zoomTo: useImage ? 1.32 : 1.06,
      narration,
      annotations: useImage
        ? [
            {
              id: `ann_${i}_1`,
              type: input.stylePreset === 'slide-lecture' ? 'laserCursor' : 'arrow',
              x: Math.max(0.16, fx - 0.14),
              y: Math.max(0.2, fy - 0.1),
              x2: fx,
              y2: fy,
              label: `Trọng tâm #${i + 1}`,
              color: '#C2410C',
            },
            {
              id: `ann_${i}_2`,
              type: 'spotlight',
              x: fx,
              y: fy,
              radius: 0.11,
              color: '#EA580C',
            },
          ]
        : [
            {
              id: `ann_${i}_1`,
              type: 'callout',
              x: 0.5,
              y: 0.24,
              label: title.slice(0, 32),
              color: isEnd ? '#0F766E' : '#C2410C',
            },
          ],
    });
  }

  return {
    title: shortTopic,
    beats: sanitizeBeats(beats, primaryImg, input.speechRate),
  };
}

async function callGeminiProvider(
  settings: StudioProviderSettings,
  systemPrompt: string,
  userPrompt: string,
  imageAssets: IngestedAsset[],
  taskKind: GeminiTaskKind = 'storyboard',
): Promise<{
  text: string;
  inputTokens: number;
  outputTokens: number;
  cachedInputTokens: number;
  thinkingTokens: number;
}> {
  const inlineImages: Array<{ mimeType: string; base64: string }> = [];
  for (const img of imageAssets.slice(0, 12)) {
    if (!img.dataUrl) continue;
    const parsed = parseDataUrl(img.dataUrl);
    if (parsed) inlineImages.push(parsed);
  }
  return callGeminiOptimized({
    settings,
    systemPrompt,
    userPrompt,
    taskKind,
    temperature: settings.temperature,
    responseMimeType: 'application/json',
    inlineImages,
    timeoutMs: taskKind === 'light' ? 25_000 : 95_000,
  });
}

async function callOpenAICompatibleProvider(
  settings: StudioProviderSettings,
  systemPrompt: string,
  userPrompt: string,
  imageAssets: IngestedAsset[],
): Promise<{
  text: string;
  inputTokens: number;
  outputTokens: number;
  cachedInputTokens: number;
  thinkingTokens: number;
}> {
  const preset = PROVIDER_PRESETS.find((p) => p.id === settings.providerId);
  const base = settings.baseUrl.replace(/\/+$/, '');
  const modelSupportsVision =
    settings.providerId !== 'ollama-local' ||
    /vl|vision|minicpm|gemma3|llava|qwen3\.5/i.test(settings.model);
  const canSendImages = Boolean(preset?.supportsVision) && modelSupportsVision && imageAssets.length > 0;

  // Native Ollama /api/chat supports `think: false` (critical for Qwen3-4B speed!) and strict `format: "json"`
  if (settings.providerId === 'ollama-local') {
    const ollamaHost = base.replace(/\/v1$/i, '') || 'http://127.0.0.1:11434';
    const userMsg: Record<string, unknown> = { role: 'user', content: userPrompt };
    if (canSendImages) {
      userMsg.images = imageAssets
        .slice(0, 3)
        .map((img) => (img.dataUrl ? parseDataUrl(img.dataUrl)?.base64 : undefined))
        .filter(Boolean);
    }
    const res = await fetch(`${ollamaHost}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(260_000),
      body: JSON.stringify({
        model: settings.model,
        stream: false,
        format: 'json',
        think: false,
        options: {
          temperature: settings.temperature,
          num_ctx: 4096,
          num_predict: 2400,
        },
        messages: [
          { role: 'system', content: systemPrompt },
          userMsg,
        ],
      }),
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      throw new Error(`ollama-local HTTP ${res.status}: ${errBody.slice(0, 200)}`);
    }
    const data = (await res.json()) as {
      message?: { content?: string };
      prompt_eval_count?: number;
      eval_count?: number;
    };
    const text = data.message?.content ?? '';
    const inputTokens = data.prompt_eval_count ?? Math.round((systemPrompt.length + userPrompt.length) / 4);
    const outputTokens = data.eval_count ?? Math.round(text.length / 4);
    return { text, inputTokens, outputTokens, cachedInputTokens: 0, thinkingTokens: 0 };
  }

  const endpoint = base.endsWith('/v1') ? `${base}/chat/completions` : `${base}/v1/chat/completions`;
  const userContent = canSendImages
    ? [
        { type: 'text', text: userPrompt },
        ...imageAssets.slice(0, 3).map((img) => ({
          type: 'image_url',
          image_url: { url: img.dataUrl },
        })),
      ]
    : userPrompt;

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (settings.apiKey) {
    headers.Authorization = `Bearer ${settings.apiKey}`;
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    signal: AbortSignal.timeout(120_000),
    body: JSON.stringify({
      model: settings.model,
      temperature: settings.temperature,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userContent },
      ],
    }),
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    throw new Error(`${settings.providerId} HTTP ${res.status}: ${errBody.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };
  const text = data.choices?.[0]?.message?.content ?? '';
  const inputTokens = data.usage?.prompt_tokens ?? Math.round((systemPrompt.length + userPrompt.length) / 4);
  const outputTokens = data.usage?.completion_tokens ?? Math.round(text.length / 4);
  return { text, inputTokens, outputTokens, cachedInputTokens: 0, thinkingTokens: 0 };
}

async function callAgyCliProvider(
  settings: StudioProviderSettings,
  systemPrompt: string,
  userPrompt: string,
  imageAssets: IngestedAsset[],
  taskKind: GeminiTaskKind = 'storyboard',
): Promise<{
  text: string;
  inputTokens: number;
  outputTokens: number;
  cachedInputTokens: number;
  thinkingTokens: number;
}> {
  const inlineImages: Array<{ mimeType: string; base64: string; assetId?: string; name?: string }> = [];
  for (const img of imageAssets.slice(0, 12)) {
    if (!img.dataUrl) continue;
    const parsed = parseDataUrl(img.dataUrl);
    if (parsed) inlineImages.push({ ...parsed, assetId: img.id, name: img.name });
  }
  return callAgyCli({
    systemPrompt,
    userPrompt,
    model: taskKind === 'light' ? resolveFastAgyModel(settings.model) : settings.model,
    binaryPath: settings.baseUrl,
    effort: taskKind === 'light' ? 'low' : 'medium',
    inlineImages,
    timeoutMs: taskKind === 'light' ? 60_000 : 180_000,
  });
}

export async function generateStoryboardWithSettings(
  settings: StudioProviderSettings,
  input: GenerateStoryboardInput,
): Promise<GenerateStoryboardOutput> {
  // Keep ALL images (including scanned PDF pages) for AI Vision OCR reading,
  // while filtering out full-page portrait PDF page scans from raw slide display in default modes!
  const visionImageAssets = input.assets.filter((a) => a.kind === 'image' && a.dataUrl);
  const slideImageAssets =
    input.visualMixMode === 'photo-canva'
      ? visionImageAssets
      : visionImageAssets.filter((a) => !isFullPagePdfScanAsset(a));
  const primaryImg = slideImageAssets[0]?.id;

  if (settings.providerId === 'demo') {
    throw new Error(
      'Chưa kết nối API Key AI (Gemini / OpenAI / DeepSeek). Vui lòng gắn API Key trước khi tạo bài giảng mới.',
    );
  }

  const textAssets = input.assets.filter((a) => a.extractedText && a.extractedText.trim().length > 0);
  const docChars = textAssets.reduce((sum, a) => sum + (a.extractedText?.length ?? 0), 0);
  const effectiveGroundingMode = resolveEffectiveGroundingMode({
    requestedMode: input.groundingMode,
    hasTextDocs: textAssets.length > 0,
  });
  const allowInternetPhotos = shouldEnableInternetRealPhotos({
    visualMixMode: input.visualMixMode,
    domain: input.domain,
    prompt: input.prompt,
    hasUploadedImages: slideImageAssets.length > 0,
  });
  const systemPrompt = buildSystemPrompt(
    input.targetDurationSec,
    input.depthPreset,
    input.stylePreset,
    input.domain,
    input.prompt,
    slideImageAssets.length > 0,
    textAssets.length > 0 || visionImageAssets.length > 0,
    docChars,
    slideImageAssets.length,
    allowInternetPhotos,
    effectiveGroundingMode,
    input.sourceLabel,
    input.pageRangeLabel,
  );
  const userPrompt = buildUserPrompt(
    input,
    allowInternetPhotos,
    settings.providerId === 'ollama-local',
  );

  // Layer 4: Automatically lower temperature in strict-source mode (<= 0.22) so the LLM
  // stays 100% faithful to textbook terminology, steps & numbers without inventing extras.
  const effectiveSettings: StudioProviderSettings =
    effectiveGroundingMode === 'strict-source'
      ? { ...settings, temperature: Math.min(settings.temperature, 0.22) }
      : settings;

  try {
    const result =
      effectiveSettings.providerId === 'antigravity-cli'
        ? await callAgyCliProvider(effectiveSettings, systemPrompt, userPrompt, visionImageAssets, 'storyboard')
        : effectiveSettings.providerId === 'gemini'
          ? await callGeminiProvider(effectiveSettings, systemPrompt, userPrompt, visionImageAssets, 'storyboard')
          : await callOpenAICompatibleProvider(effectiveSettings, systemPrompt, userPrompt, visionImageAssets);

    const parsed = extractJsonObject(result.text);
    const rawBeats = Array.isArray(parsed?.beats) ? (parsed.beats as Array<Partial<VideoBeat>>) : [];
    const normalizedBeats =
      slideImageAssets.length === 0 && !allowInternetPhotos
        ? rawBeats.map((b) =>
            b.visualMode === 'image-focus'
              ? { ...b, visualMode: 'diagram-2d' as const, assetId: undefined, imageQuery: undefined }
              : b,
          )
        : rawBeats;
    const rawSanitized = rebalanceHybridPhotoBeats(
      sanitizeBeats(
        normalizedBeats,
        primaryImg,
        input.speechRate,
        slideImageAssets.map((a) => ({ id: a.id, name: a.name })),
        allowInternetPhotos,
      ),
      input.visualMixMode,
    );
    // Guarantee visual variety across photo scenes using the faculty's Channel DNA photo layout rotation
    let photoOrd = 0;
    const combinedSourceText = textAssets
      .map((a) => a.extractedText || '')
      .filter(Boolean)
      .join('\n\n');
    const resolvedTitle =
      input.overrideTitle?.trim() ||
      (typeof parsed?.title === 'string' && parsed.title.trim()
        ? parsed.title.trim()
        : input.prompt.slice(0, 64));
    const beats = rawSanitized.map((b) => {
      const sourceExcerpt =
        effectiveGroundingMode !== 'open-knowledge' && combinedSourceText
          ? extractSourceExcerptForBeat({
              beat: b,
              sourceText: combinedSourceText,
              maxChars: 2400,
            })
          : b.sourceExcerpt;
      if (b.visualMode !== 'image-focus') {
        return { ...b, sourceExcerpt };
      }
      const rotated = getPhotoOverlayForBeat(input.domain, resolvedTitle, photoOrd);
      photoOrd += 1;
      const keepExplicit =
        b.photoOverlay &&
        b.photoOverlay !== 'canva-split' &&
        b.photoOverlay !== 'clean-editorial' &&
        b.photoOverlay !== 'golden-ratio' &&
        b.photoOverlay !== 'sun-wind-analysis' &&
        b.photoOverlay !== 'color-palette-60-30-10';
      return {
        ...b,
        sourceExcerpt,
        photoOverlay: keepExplicit ? b.photoOverlay : rotated,
      };
    });

    if (beats.length === 0) {
      throw new Error('Model không trả về danh sách cảnh JSON hợp lệ.');
    }

    const groundingReport = verifyStoryboardGrounding({
      mode: effectiveGroundingMode,
      beats,
      assets: input.assets,
      sourceLabel: input.sourceLabel || textAssets[0]?.name,
    });

    return {
      title: resolvedTitle,
      beats,
      groundingMode: effectiveGroundingMode,
      groundingReport,
      usage: computeCostRecord(
        settings,
        result.inputTokens,
        result.outputTokens,
        `Kịch bản 1-Shot (${beats.length} cảnh)`,
        {
          cachedInputTokens: result.cachedInputTokens,
          thinkingTokens: result.thinkingTokens,
          stage: 'storyboard',
        },
      ),
      usedFallbackDemo: false,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Lỗi gọi API ${settings.providerId} (${settings.model}): ${msg}`);
  }
}

export async function rewriteSingleBeatWithSettings(
  settings: StudioProviderSettings,
  params: {
    beat: VideoBeat;
    instruction: string;
    domain: string;
    speechRate: number;
  },
): Promise<{ beat: VideoBeat; usage: TokenUsageRecord; warningVi?: string }> {
  if (settings.providerId === 'demo') {
    const updatedNarration = `${params.beat.narration} (${params.instruction.trim() || 'đã làm rõ ý trọng tâm'}).`;
    return {
      beat: {
        ...params.beat,
        narration: updatedNarration,
        durationMs: estimateVietnameseDurationMs(updatedNarration, params.speechRate),
        audioUrl: undefined,
        audioId: undefined,
      },
      usage: computeCostRecord(settings, 0, 0, 'Viết lại 1 cảnh (Demo 0 token)'),
    };
  }

  const systemPrompt =
    'Bạn là biên tập viên video giảng dạy tiếng Việt. Chỉ trả về 1 JSON object: {"title": "...", "narration": "..."} (20-35 từ tiếng Việt, dễ đọc, súc tích, không markdown).';
  const userPrompt = `Lĩnh vực: ${params.domain}\nCảnh hiện tại: ${params.beat.title}\nLời thoại cũ: ${params.beat.narration}\nYêu cầu sửa riêng cảnh này: ${params.instruction}`;

  try {
    const res =
      settings.providerId === 'antigravity-cli'
        ? await callAgyCliProvider(settings, systemPrompt, userPrompt, [], 'light')
        : settings.providerId === 'gemini'
          ? await callGeminiProvider(settings, systemPrompt, userPrompt, [], 'light')
          : await callOpenAICompatibleProvider(settings, systemPrompt, userPrompt, []);

    const parsed = extractJsonObject(res.text);
    const nextNarration =
      typeof parsed?.narration === 'string' && parsed.narration.trim()
        ? parsed.narration.trim()
        : params.beat.narration;
    const nextTitle =
      typeof parsed?.title === 'string' && parsed.title.trim()
        ? parsed.title.trim()
        : params.beat.title;

    return {
      beat: {
        ...params.beat,
        title: nextTitle,
        narration: nextNarration,
        durationMs: estimateVietnameseDurationMs(nextNarration, params.speechRate),
        audioUrl: undefined,
        audioId: undefined,
      },
      usage: computeCostRecord(
        settings,
        res.inputTokens,
        res.outputTokens,
        'Viết lại 1 cảnh (siêu tiết kiệm)',
        {
          cachedInputTokens: res.cachedInputTokens,
          thinkingTokens: res.thinkingTokens,
          stage: 'rewrite',
        },
      ),
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Lỗi gọi API khi viết lại cảnh: ${msg}`);
  }
}
