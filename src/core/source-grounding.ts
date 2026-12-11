/**
 * Source Grounding & Faithfulness Engine (0-token local verification + prompt contracts)
 *
 * Guarantees two clean operating modes:
 * 1. `open-knowledge` (default when NO document is uploaded): AI freely crafts academic lectures
 *    and 2D/3D simulations for any topic or problem the lecturer types.
 * 2. `strict-source` (auto-locked whenever documents/textbook sections ARE uploaded): AI MUST stay
 *    100% faithful to the uploaded material's definitions, classifications, formulas, SQL/code syntax,
 *    table/schema names, and numerical examples — while still creating rich 2D/3D H5 visualizations.
 * 3. `guided-expand` (optional teacher toggle when documents are uploaded): keeps all core theory
 *    and terminology verbatim from the source, while allowing clearly marked real-world analogies.
 */

import type { IngestedAsset, VideoBeat } from '@/core/video-dsl';

export type SourceGroundingMode = 'open-knowledge' | 'strict-source' | 'guided-expand';

export interface BeatGroundingCheck {
  beatId: string;
  beatTitle: string;
  sourceRef?: string;
  /** 0..100 estimated lexical/entity fidelity score against source text */
  score: number;
  status: 'grounded' | 'review' | 'unverified';
  /** Specific terms/identifiers/numbers in this beat that were not found in the source slice */
  unmatchedEntities: string[];
  matchedAnchors: string[];
}

export interface ProjectGroundingReport {
  mode: SourceGroundingMode;
  overallScore: number;
  groundedBeats: number;
  reviewBeats: number;
  totalCheckedBeats: number;
  sourceSummaryVi: string;
  beats: BeatGroundingCheck[];
}

export function resolveEffectiveGroundingMode(params: {
  requestedMode?: SourceGroundingMode;
  hasTextDocs: boolean;
}): SourceGroundingMode {
  if (!params.hasTextDocs) {
    return 'open-knowledge';
  }
  if (params.requestedMode === 'guided-expand') {
    return 'guided-expand';
  }
  return 'strict-source';
}

/**
 * Builds the mandatory source-grounding contract injected into Storyboard LLM system prompt.
 * Always active whenever `hasTextDocs === true` regardless of whether images are also present.
 */
export function buildStoryboardGroundingContract(params: {
  mode: SourceGroundingMode;
  sourceLabel?: string;
  pageRangeLabel?: string;
}): string {
  if (params.mode === 'open-knowledge') {
    return [
      'CHẾ ĐỘ TRI THỨC TỰ DO & MÔ PHỎNG (KHÔNG CÓ TÀI LIỆU ĐÍNH KÈM):',
      '- Bạn được tự do biên soạn kiến thức học thuật chuẩn xác, chọn ví dụ trực quan sinh động nhất và dựng mô phỏng 2D/3D để giải thích rõ vấn đề người dùng yêu cầu.',
      '- CHỐNG BỊA SỐ LIỆU QUY CHUẨN / ĐIỀU LUẬT PHÁP LÝ (`QCVN`, `TCVN`, `Bộ luật`): Khi người dùng KHÔNG đính kèm văn bản quy chuẩn/pháp luật, TUYỆT ĐỐI KHÔNG tự gán nhãn "bắt buộc theo QCVN / TCVN / Điều luật" cho các con số kinh nghiệm thiết kế nếu không chính xác 100% theo quy định hiện hành, và CẤM dùng ký hiệu quy chuẩn cũ đã hết hiệu lực (như `QCXDVN`). Phải phân biệt rạch ròi giữa **mức trần quy chuẩn pháp lý** (VD: theo Bảng 2.8 QCVN 01:2021/BXD, lô đất nhà ở riêng lẻ <= 90m² được phép mật độ xây dựng thuần tối đa tới 100%) với **giải pháp thiết kế khuyến nghị / quy chế lùi khu đô thị** (VD: chủ động chừa 15–20% diện tích làm sân trước, sân sau và giếng trời để lấy sáng & đối lưu gió tự nhiên).',
    ].join('\n');
  }

  const scopeDesc = [params.sourceLabel, params.pageRangeLabel].filter(Boolean).join(' · ');

  if (params.mode === 'guided-expand') {
    return [
      `CHẾ ĐỘ BÁM SÁT TÀI LIỆU + MỞ RỘNG VÍ DỤ LIÊN HỆ (${scopeDesc || 'Tài liệu giảng viên tải lên'}):`,
      '- MỌI định nghĩa, phân loại, công thức, cú pháp code/SQL, tên bảng/cột và thứ tự lập luận PHẢI tuân thủ 100% theo đúng tài liệu giảng viên cung cấp — TUYỆT ĐỐI KHÔNG tự sửa định nghĩa hay nói trái ý tài liệu.',
      '- Bạn được phép bổ sung tối đa 1 ví dụ liên hệ đời thực dễ hiểu (nhưng phải nói rõ là "Ví dụ liên hệ...") và PHẢI ưu tiên sử dụng ví dụ/lược đồ có sẵn trong tài liệu trước.',
      '- Mỗi cảnh BẮT BUỘC điền trường "sourceRef" (VD: "Trang 11–12 · Mục II.1" hoặc "Slide 4") và "sourceAnchor" (1–3 từ khóa/tên bảng/công thức nguyên văn lấy từ tài liệu).',
    ].join('\n');
  }

  // strict-source
  return [
    `HỢP ĐỒNG KHÓA BÁM SÁT 100% TÀI LIỆU GỐC (${scopeDesc || 'Tài liệu giảng viên tải lên'} — CHỐNG BỊA / CHỐNG SAI Ý):`,
    '1. NGUỒN SỰ THẬT DUY NHẤT: Toàn bộ kiến thức, định nghĩa, phân loại, công thức, câu lệnh code/SQL, tên bảng, tên cột, số liệu và trình tự giảng PHẢI bám sát 100% nội dung trong phần tài liệu được cung cấp bên dưới.',
    '2. TUYỆT ĐỐI CẤM BỊA ĐẶT HOẶC THAY ĐỔI Ý TÀI LIỆU:',
    '   - CẤM tự bịa số liệu, phần trăm, thống kê, tên bảng/ví dụ khác ngoài sách (VD: nếu sách dùng QLSinhVien / SINHVIEN / DonDatHang thì BẮT BUỘC dùng đúng tên đó, CẤM tự đổi sang Users / Orders / Customers!).',
    '   - CẤM đưa kiến thức của chương khác hoặc kiến thức ngoài phạm vi trang tài liệu này vào để tránh nhảy cóc hoặc làm lệch giáo trình.',
    '   - Nếu tài liệu KHÔNG nêu con số cụ thể, hãy diễn giải bằng cấu trúc/quy trình/quan hệ đúng như sách viết — KHÔNG bịa con số cho có!',
    '3. VAI TRÒ CỦA BẠN LÀ SƯ PHẠM & TRỰC QUAN HÓA: Hãy chuyển hóa nội dung tài liệu gốc thành lời thuyết minh tự nhiên, dễ hiểu, mạch lạc và thiết kế sơ đồ/mô phỏng H5 sinh động để sinh viên nắm chắc ĐÚNG ý của giảng viên.',
    '4. NEO TRÍCH DẪN BẮT BUỘC CHO MỌI CẢNH: Với mỗi cảnh trong mảng "beats", BẮT BUỘC ghi:',
    '   - "sourceRef": chỉ rõ trang/slide/mục tương ứng trong tài liệu (VD: "Trang 11–12" hoặc "Slide 3").',
    '   - "sourceAnchor": 1–3 thuật ngữ, tên bảng, cú pháp hoặc trích dẫn nguyên văn rất ngắn từ tài liệu gốc mà cảnh này đang giảng.',
  ].join('\n');
}

/**
 * Builds the source-grounding guardrail for H5 Visual Generation so animated slides/diagrams
 * render the EXACT table names, SQL syntax, formulas, and terminology from the teacher's document.
 */
export function buildH5GroundingDirective(params: {
  mode?: SourceGroundingMode;
  sourceRef?: string;
  sourceExcerpt?: string;
  sourceAnchor?: string;
}): string {
  if (!params.mode || params.mode === 'open-knowledge') return '';
  const excerpt = (params.sourceExcerpt || '').trim();
  const anchor = (params.sourceAnchor || '').trim();
  if (!excerpt && !anchor) return '';

  const header =
    params.mode === 'strict-source'
      ? `KHÓA ĐỒ HỌA BÁM SÁT 100% GIÁO TRÌNH${params.sourceRef ? ` (${params.sourceRef})` : ''}:`
      : `ĐỒ HỌA BÁM SÁT TÀI LIỆU${params.sourceRef ? ` (${params.sourceRef})` : ''}:`;

  return [
    header,
    '- MỌI con số, phần trăm (%), công thức toán học, tên bảng, tên cột, cú pháp lệnh, tên bước, tên thành phần và ví dụ hiển thị trên sơ đồ/thẻ H5 hoặc Scene DSL PHẢI lấy ĐÚNG NGUYÊN VĂN từ trích đoạn giáo trình dưới đây.',
    params.mode === 'strict-source'
      ? '- TUYỆT ĐỐI CẤM TỰ BỊA ĐẶT: Nếu trích đoạn tài liệu gốc KHÔNG có công thức toán học hay số liệu %, CẤM tự bịa công thức giả (VD: `Hiệu suất = f(...)`, `Hiệu suất = Người × AI`) hoặc bịa số % (VD: `65%`, `92%`, `99.8%`) — bộ kiểm định tự động sẽ từ chối ngay!'
      : '- TUYỆT ĐỐI KHÔNG tự bịa tên bảng/biến khác (VD: Users/Orders) hoặc bịa số liệu trái với trích đoạn gốc; hãy tập trung vẽ mô phỏng chuyển động trực quan cho đúng nội dung tài liệu!',
    anchor ? `- Từ khóa / Neo gốc bắt buộc giữ nguyên: ${anchor}` : '',
    excerpt ? `- Trích đoạn tài liệu gốc cho cảnh này:\n"""\n${excerpt.slice(0, 2400)}\n"""` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

const LIST_OR_TABLE_LINE_RE =
  /^(?:(?:\d{1,2}[.)]\s+)|(?:bước|việc|mục|phần|cấp|mức|loại|bảng|hình)\s+\d|[-•▪▸–—]\s+|\|\s*)/i;

/**
 * Extracts a generous, semantically intact verbatim excerpt (default up to 2,400 chars)
 * from uploaded document text tailored to a specific beat — preserving complete numbered lists
 * (e.g. 6-step workflows, 8-subtask tables) without chopping mid-list or mid-sentence.
 * 0 tokens!
 */
export function extractSourceExcerptForBeat(params: {
  beat: Pick<VideoBeat, 'title' | 'narration' | 'diagramLabels' | 'sourceRef' | 'sourceAnchor'>;
  sourceText: string;
  maxChars?: number;
}): string {
  const maxChars = params.maxChars ?? 2400;
  const full = (params.sourceText || '').trim();
  if (!full) return '';

  // 1. Try matching explicit page/slide numbers from beat.sourceRef FIRST (e.g. "Trang 11–12", "Slide 4")
  const pageMatches = Array.from((params.beat.sourceRef || '').matchAll(/\b(\d{1,3})\b/g)).map((m) =>
    Number(m[1]),
  );
  const blocks = full
    .split(/\n{2,}(?=\[(?:Trang|Slide|Mục)\s+\d+)/i)
    .map((b) => b.trim())
    .filter(Boolean);

  let candidateBlocks = blocks;
  if (pageMatches.length > 0 && blocks.length > 1) {
    const minP = Math.min(...pageMatches);
    const maxP = Math.max(...pageMatches);
    const matching = blocks.filter((b) => {
      const m = b.match(/^\[(?:Trang|Slide|Mục)\s+(\d+)/i);
      if (!m) return false;
      const n = Number(m[1]);
      return n >= minP && n <= maxP;
    });
    if (matching.length > 0) {
      candidateBlocks = matching;
    }
  }

  const candidateJoined = candidateBlocks.join('\n\n');
  if (candidateJoined.length <= maxChars) return candidateJoined;

  // 2. Score paragraphs inside candidateBlocks by keyword overlap with beat
  const queryText = [
    params.beat.title,
    params.beat.sourceAnchor || '',
    ...(params.beat.diagramLabels || []),
    params.beat.narration,
  ]
    .join(' ')
    .toLowerCase();

  const tokens = Array.from(
    new Set(
      queryText
        .replace(/[^\p{L}\p{N}_-]+/gu, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 3),
    ),
  );

  const paragraphs = candidateBlocks
    .flatMap((b) => b.split(/\n+/))
    .map((p) => p.trim())
    .filter((p) => p.length >= 8);

  if (paragraphs.length === 0) {
    return candidateBlocks.join('\n').slice(0, maxChars);
  }

  const scored = paragraphs.map((p, idx) => {
    const low = p.toLowerCase();
    let score = 0;
    for (const tk of tokens) {
      if (low.includes(tk)) score += tk.length >= 6 ? 3 : 1.5;
    }
    // Slight bonus for code/schema/formula/table lines
    if (/\b(?:SELECT|CREATE|INSERT|UPDATE|DELETE|TABLE|VIEW|TRIGGER|PROC|FUNCTION|PRIMARY KEY|FOREIGN KEY)\b/i.test(p)) {
      score += 2;
    }
    if (/^(?:bảng|hình)\s+\d/i.test(p)) {
      score += 1.5;
    }
    return { p, idx, score };
  });

  // 3. Anchor-plus-contiguous-run selection:
  // Pick the highest-scoring paragraphs AND keep adjacent numbered list / table items intact
  // so a 6-step process or 8-subtask table is never chopped in half!
  const ranked = [...scored].sort((a, b) => b.score - a.score || a.idx - b.idx);
  const chosenSet = new Set<number>();
  let used = 0;

  const tryAddIndex = (idx: number): boolean => {
    if (idx < 0 || idx >= paragraphs.length || chosenSet.has(idx)) return false;
    const len = paragraphs[idx].length + 1;
    if (used + len > maxChars && chosenSet.size > 0) return false;
    chosenSet.add(idx);
    used += len;
    return true;
  };

  for (const item of ranked) {
    if (used >= maxChars * 0.92) break;
    if (!tryAddIndex(item.idx)) continue;

    // Expand forward across contiguous list/table items belonging to the same block
    let fwd = item.idx + 1;
    while (fwd < paragraphs.length && used < maxChars * 0.92) {
      const nextP = paragraphs[fwd];
      const isContinuation =
        LIST_OR_TABLE_LINE_RE.test(nextP) ||
        LIST_OR_TABLE_LINE_RE.test(paragraphs[fwd - 1]) ||
        (scored[fwd].score > 0 && fwd - item.idx <= 2);
      if (!isContinuation) break;
      if (!tryAddIndex(fwd)) break;
      fwd += 1;
    }

    // Expand backward across preceding list/table header if we landed mid-list
    let bwd = item.idx - 1;
    while (bwd >= 0 && item.idx - bwd <= 4 && used < maxChars * 0.92) {
      const prevP = paragraphs[bwd];
      const isPartOfSameList =
        LIST_OR_TABLE_LINE_RE.test(paragraphs[bwd + 1]) &&
        (LIST_OR_TABLE_LINE_RE.test(prevP) || /^(?:bảng|quy trình|sáu bước|tám việc|các bước|\d+\.\d+)/i.test(prevP));
      if (!isPartOfSameList) break;
      if (!tryAddIndex(bwd)) break;
      bwd -= 1;
    }
  }

  const ordered = Array.from(chosenSet)
    .sort((a, b) => a - b)
    .map((idx) => paragraphs[idx]);

  const joined = ordered.join('\n');
  if (joined.length <= maxChars) return joined;
  // Clean sentence-boundary trim if a single giant paragraph exceeded maxChars
  const hard = joined.slice(0, maxChars);
  const lastBreak = Math.max(hard.lastIndexOf('\n'), hard.lastIndexOf('. '));
  return lastBreak > maxChars * 0.65 ? hard.slice(0, lastBreak + 1).trim() : hard.trim();
}

const COMMON_IGNORE_TOKENS = new Set([
  'html',
  'svg',
  'gsap',
  'video',
  'slide',
  'phan',
  'chuong',
  'muc',
  'trang',
  'tap',
  'bai',
  'hinh',
  'bang',
  'vi',
  'en',
  'ai',
  'lms',
  'pdf',
]);

function normalizeForMatch(s: string): string {
  return s
    .normalize('NFC')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Extracts "hard entities" (SQL/code identifiers, acronyms >=3 uppercase letters, CamelCase names,
 * specific numbers with units/percentages) that should be verified against source material.
 */
function extractHardEntities(text: string): string[] {
  const found = new Set<string>();
  // 1. CamelCase / snake_case identifiers (e.g. QLSinhVien, MaSV, DonDatHang, user_id)
  for (const m of text.matchAll(/\b(?:[A-Z][a-z]+[A-Z][A-Za-z0-9_]*|[a-z]+_[a-z0-9_]+|[A-Z]{2,}[a-z]+[A-Za-z0-9_]*)\b/g)) {
    found.add(m[0]);
  }
  // 2. Acronyms >= 3 uppercase ASCII letters (e.g. DBMS, ANSI, SPARC, ACID, T-SQL, DDL, DML)
  for (const m of text.matchAll(/\b[A-Z]{3,}(?:-[A-Z]{2,})?\b/g)) {
    if (!COMMON_IGNORE_TOKENS.has(m[0].toLowerCase())) {
      found.add(m[0]);
    }
  }
  // 3. Explicit percentages or quantitative claims (e.g. "95%", "1000 bản ghi", "3 mức")
  for (const m of text.matchAll(/\b\d+(?:[.,]\d+)?%/g)) {
    found.add(m[0]);
  }
  return Array.from(found);
}

/**
 * Zero-token post-generation fidelity verifier.
 * Compares generated beats against the uploaded document text slice and flags any hard entities
 * (table names, acronyms, percentages) that do NOT appear anywhere in the source text.
 */
export function verifyStoryboardGrounding(params: {
  mode: SourceGroundingMode;
  beats: VideoBeat[];
  assets: IngestedAsset[];
  sourceLabel?: string;
}): ProjectGroundingReport {
  const sourceText = params.assets
    .map((a) => a.extractedText || '')
    .filter(Boolean)
    .join('\n\n');

  if (params.mode === 'open-knowledge' || !sourceText.trim()) {
    return {
      mode: 'open-knowledge',
      overallScore: 100,
      groundedBeats: params.beats.length,
      reviewBeats: 0,
      totalCheckedBeats: params.beats.length,
      sourceSummaryVi: 'Chế độ tự do học thuật & mô phỏng (không đính kèm tài liệu).',
      beats: params.beats.map((b) => ({
        beatId: b.id,
        beatTitle: b.title,
        sourceRef: b.sourceRef,
        score: 100,
        status: 'unverified',
        unmatchedEntities: [],
        matchedAnchors: [],
      })),
    };
  }

  const normSource = normalizeForMatch(sourceText);
  const sourceWords = new Set(
    normSource
      .replace(/[^\p{L}\p{N}_-]+/gu, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3),
  );

  const beatChecks: BeatGroundingCheck[] = [];
  let sumScore = 0;
  let groundedBeats = 0;
  let reviewBeats = 0;

  for (let i = 0; i < params.beats.length; i += 1) {
    const beat = params.beats[i];
    const isIntroOrOutro =
      i === 0 ||
      i === params.beats.length - 1 ||
      beat.visualMode === 'title-card';

    const beatText = [
      beat.title,
      beat.narration,
      ...(beat.diagramLabels || []),
      beat.sourceAnchor || '',
    ].join(' ');

    const hardEntities = extractHardEntities(beatText);
    const matchedAnchors: string[] = [];
    const unmatchedEntities: string[] = [];

    for (const ent of hardEntities) {
      const low = ent.toLowerCase();
      if (normSource.includes(low)) {
        matchedAnchors.push(ent);
      } else {
        unmatchedEntities.push(ent);
      }
    }

    // Lexical content overlap for Vietnamese content words (>= 4 chars)
    const contentWords = Array.from(
      new Set(
        normalizeForMatch(beatText)
          .replace(/[^\p{L}\p{N}_-]+/gu, ' ')
          .split(/\s+/)
          .filter((w) => w.length >= 4 && !COMMON_IGNORE_TOKENS.has(w)),
      ),
    );
    let overlapCount = 0;
    for (const w of contentWords) {
      if (sourceWords.has(w)) overlapCount += 1;
    }
    const lexicalRatio = contentWords.length > 0 ? overlapCount / contentWords.length : 1;

    // Combine entity precision (heavy weight) + lexical coverage
    const entityPenalty = unmatchedEntities.length * (params.mode === 'strict-source' ? 16 : 9);
    const refBonus = beat.sourceRef ? 6 : 0;
    const baseScore = isIntroOrOutro
      ? Math.max(82, Math.round(72 + lexicalRatio * 28 + refBonus - entityPenalty * 0.5))
      : Math.round(48 + lexicalRatio * 52 + refBonus - entityPenalty);

    const score = Math.max(25, Math.min(100, baseScore));
    const status: BeatGroundingCheck['status'] =
      unmatchedEntities.length >= 2 || score < 68 ? 'review' : 'grounded';

    if (status === 'grounded') groundedBeats += 1;
    else reviewBeats += 1;

    sumScore += score;
    beatChecks.push({
      beatId: beat.id,
      beatTitle: beat.title,
      sourceRef: beat.sourceRef,
      score,
      status,
      unmatchedEntities: unmatchedEntities.slice(0, 6),
      matchedAnchors: matchedAnchors.slice(0, 6),
    });
  }

  const overallScore =
    beatChecks.length > 0 ? Math.round(sumScore / beatChecks.length) : 100;

  const sourceSummaryVi =
    reviewBeats === 0
      ? `Bám sát ${overallScore}% · ${groundedBeats}/${beatChecks.length} cảnh khớp tốt${params.sourceLabel ? ` với ${params.sourceLabel}` : ''}`
      : `Bám sát ${overallScore}% · ${reviewBeats} cảnh có chi tiết ngoài lát cắt nên kiểm tra lại`;

  return {
    mode: params.mode,
    overallScore,
    groundedBeats,
    reviewBeats,
    totalCheckedBeats: beatChecks.length,
    sourceSummaryVi,
    beats: beatChecks,
  };
}

// ============================================================================
// Layer 5 — 0-Token Post-Generation H5 Grounding Auditor (auditH5Grounding)
// ============================================================================

export interface H5GroundingViolation {
  code: 'HALLUCINATED_FORMULA' | 'HALLUCINATED_STAT';
  detail: string;
  offendingValue: string;
}

export interface H5GroundingAuditResult {
  ok: boolean;
  score: number;
  violations: H5GroundingViolation[];
}

const VI_UNIT_WORDS: Record<string, number> = {
  không: 0,
  linh: 0,
  lẻ: 0,
  một: 1,
  mốt: 1,
  hai: 2,
  ba: 3,
  bốn: 4,
  tư: 4,
  năm: 5,
  lăm: 5,
  nhăm: 5,
  sáu: 6,
  bảy: 7,
  bẩy: 7,
  tám: 8,
  chín: 9,
};

function parseVietnameseIntPhrase(phrase: string): number | null {
  const words = phrase
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\s]/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0 || words.length > 7) return null;

  let total = 0;
  let current = 0;
  let matchedAny = false;

  for (let i = 0; i < words.length; i += 1) {
    const w = words[i];
    if (w === 'trăm') {
      total += (current || 1) * 100;
      current = 0;
      matchedAny = true;
    } else if (w === 'mười') {
      current += 10;
      matchedAny = true;
    } else if (w === 'mươi') {
      current = (current || 1) * 10;
      matchedAny = true;
    } else if (w in VI_UNIT_WORDS) {
      current += VI_UNIT_WORDS[w];
      matchedAny = true;
    } else {
      return null;
    }
  }
  if (!matchedAny) return null;
  return total + current;
}

/**
 * Normalizes a numeric percentage string (e.g. "25,1%" / "-19%" / "+40.0%") into
 * canonical unsigned numeric form ("25.1", "19", "40") for reliable matching.
 */
function canonicalizePercentNumber(rawNum: string): string | null {
  const cleaned = rawNum.trim().replace(/^[+-]/, '').replace(',', '.');
  const val = Number(cleaned);
  if (!Number.isFinite(val)) return null;
  // Strip trailing .0 (e.g. "40.0" -> "40") while preserving decimals ("25.1")
  return String(Number(val.toFixed(4)));
}

/**
 * Extracts all percentage numbers mentioned in Vietnamese/English prose — including:
 * - Direct digits: "25.1%", "25,1 %", "-19%", "+40%"
 * - Ranges: "20–40%", "20-40%", "từ 10 đến 15%"
 * - Spoken Vietnamese: "hai mươi lăm phẩy một phần trăm" -> "25.1", "bốn mươi phần trăm" -> "40"
 */
export function extractNormalizedPercentages(text: string): Set<string> {
  const result = new Set<string>();
  if (!text) return result;
  const norm = text.normalize('NFC');

  // 1. Range patterns: "20–40%", "20 - 40%", "từ 10 đến 25%"
  for (const m of norm.matchAll(
    /\b(\d+(?:[.,]\d+)?)\s*(?:[-–—~]|đến|tới|to)\s*(\d+(?:[.,]\d+)?)\s*(?:%|phần\s*trăm)\b/gi,
  )) {
    const a = canonicalizePercentNumber(m[1]);
    const b = canonicalizePercentNumber(m[2]);
    if (a) result.add(a);
    if (b) result.add(b);
  }

  // 2. Direct digit percentages: "25.1%", "-19%", "+40%", "25,1 phần trăm"
  for (const m of norm.matchAll(/(?:[+-]\s*)?(\d+(?:[.,]\d+)?)\s*(?:%|phần\s*trăm)/gi)) {
    const n = canonicalizePercentNumber(m[1]);
    if (n) result.add(n);
  }

  // 3. Spoken Vietnamese numbers before "phần trăm" (up to 7 words before "phần trăm")
  const viWordRe =
    /(?:(?:không|một|mốt|hai|ba|bốn|tư|năm|lăm|nhăm|sáu|bảy|bẩy|tám|chín|mười|mươi|trăm|linh|lẻ|phẩy|chấm)\s+){1,8}phần\s*trăm/gi;
  for (const m of norm.matchAll(viWordRe)) {
    const body = m[0].replace(/phần\s*trăm$/i, '').trim();
    const parts = body.split(/\b(?:phẩy|chấm)\b/i);
    if (parts.length === 1) {
      const intVal = parseVietnameseIntPhrase(parts[0]);
      if (intVal !== null) result.add(String(intVal));
    } else if (parts.length === 2) {
      const intVal = parseVietnameseIntPhrase(parts[0]);
      const fracWords = parts[1].trim().split(/\s+/).filter(Boolean);
      const fracDigits = fracWords
        .map((w) => (w.toLowerCase() in VI_UNIT_WORDS ? String(VI_UNIT_WORDS[w.toLowerCase()]) : null))
        .join('');
      if (intVal !== null && fracDigits.length > 0 && fracDigits.length === fracWords.length) {
        const combined = canonicalizePercentNumber(`${intVal}.${fracDigits}`);
        if (combined) result.add(combined);
      } else {
        const fracVal = parseVietnameseIntPhrase(parts[1]);
        if (intVal !== null && fracVal !== null) {
          const combined = canonicalizePercentNumber(`${intVal}.${fracVal}`);
          if (combined) result.add(combined);
        }
      }
    }
  }

  // 4. Bare numeric cells inside percentage-unit tables/headers (e.g. "X (%)", "Tỷ lệ (%)", "Đơn vị: %")
  if (/\(\s*%\s*\)|đơn\s*vị\s*:\s*%|tỷ\s*(?:lệ|trọng)[^\n]{0,30}%/i.test(norm)) {
    for (const m of norm.matchAll(/(?:^|[^\p{L}\d])([+-]?\d+(?:[.,]\d+)?)(?=$|[^\p{L}\d])/gmu)) {
      const n = canonicalizePercentNumber(m[1]);
      if (n) result.add(n);
    }
  }

  return result;
}

/**
 * Returns true if the source text genuinely contains mathematical formulas or equations
 * (excluding SQL predicates like `WHERE MaSV = 'SV01'` or URL query parameters).
 */
function sourceContainsMathFormula(sourceText: string): boolean {
  if (!sourceText) return false;
  // Explicit LaTeX or Unicode mathematical operators
  if (/\\(?:frac|sum|int|sqrt|alpha|beta|gamma|sigma|Delta|times|cdot|leq|geq)\b/.test(sourceText)) {
    return true;
  }
  if (/[∑∫√±≤≥≠≈∞∂∇]/.test(sourceText)) {
    return true;
  }
  // Explicit arithmetic or algebraic equation with operators on RHS (e.g. "1.200 × 32.000 = 38.400.000", "CPI = EV / AC", "F = m * a")
  if (/\d[\d.,]*\s*[×÷+\-*/^]\s*\d[\d.,]*\s*=\s*\d/.test(sourceText)) {
    return true;
  }
  // Algebraic equation like "y = ax + b", "CPI = EV / AC", "E = mc^2", "NPV = ..."
  const eqMatches = sourceText.matchAll(
    /(?:^|[\s(])([A-Za-zÀ-ỹ][A-Za-z0-9_]{0,14})\s*=\s*([^\n.;,]{2,60})/gm,
  );
  for (const m of eqMatches) {
    const lhs = m[1];
    const rhs = m[2].trim();
    // Ignore SQL/code assignments/comparisons with quotes or typical SQL keywords
    if (/^(?:SELECT|WHERE|SET|AND|OR|ON|FROM|id|class|style|href|src|type|name|value)$/i.test(lhs)) continue;
    if (/^['"]/.test(rhs)) continue;
    if (/[+\-*/^×÷()]|\d/.test(rhs)) {
      return true;
    }
  }
  return false;
}

/**
 * Extracts rendered KaTeX / formula-box expressions from HTML or Scene DSL spec.
 */
function extractRenderedFormulas(html: string, dslSpec?: unknown): string[] {
  const formulas: string[] = [];
  if (dslSpec && typeof dslSpec === 'object') {
    const maybeFormula = (dslSpec as { formula?: { latex?: unknown } }).formula;
    if (maybeFormula && typeof maybeFormula.latex === 'string' && maybeFormula.latex.trim()) {
      formulas.push(maybeFormula.latex.trim());
    }
  }
  if (html) {
    // 1. MathViz.renderTex(selector, "LATEX_STRING", ...)
    for (const m of html.matchAll(/MathViz\.renderTex\s*\(\s*['"][^'"]+['"]\s*,\s*(['"`])((?:\\.|(?!\1)[\s\S])+?)\1/g)) {
      const tex = m[2].trim();
      if (tex && !formulas.includes(tex)) formulas.push(tex);
    }
    // 2. Fallback: dsl-formula-box without already captured formula
    if (formulas.length === 0 && /class\s*=\s*["'][^"']*dsl-formula-box[^"']*["']/i.test(html)) {
      const boxM = html.match(/id\s*=\s*["']dsl-tex["'][^>]*>([\s\S]{1,200}?)<\//i);
      formulas.push(boxM?.[1]?.trim() || 'dsl-formula-box');
    }
  }
  return formulas;
}

/**
 * Extracts visible percentages from rendered H5 HTML & optional Scene DSL spec
 * while completely ignoring CSS rules (`<style>`), HTML attributes (`width="100%"`, `style="top:50%"`),
 * and JS layout properties (`transformOrigin: "50% 50%"`).
 */
function extractVisibleH5Percentages(html: string, dslSpec?: unknown): Array<{ raw: string; canonical: string }> {
  const found = new Map<string, string>(); // canonical -> first raw display form

  const addMatchesFromText = (txt: string) => {
    for (const m of txt.matchAll(/([+-]?\s*\d+(?:[.,]\d+)?\s*%)/g)) {
      const raw = m[1].replace(/\s+/g, '');
      const canonical = canonicalizePercentNumber(raw.replace('%', ''));
      if (canonical && !found.has(canonical)) {
        found.set(canonical, raw);
      }
    }
  };

  // 1. Visible HTML & SVG text nodes (strip <style>, <script>, and all tag markup/attributes)
  if (html) {
    const visibleOnly = html
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ');
    addMatchesFromText(visibleOnly);

    // 2. Also scan ChartViz / label / KPI string literals inside <script> (skipping CSS/layout props)
    const scripts = Array.from(html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)).map((m) => m[1]);
    for (const js of scripts) {
      const jsClean = js.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/[^\n]*/g, '$1');
      // Capture key: "...25.1%..." where key is a visible-content key (NOT CSS layout)
      for (const m of jsClean.matchAll(
        /\b(?:label|title|subtitle|sublabel|value|delta|badge|body|desc|text|centerText|centerSub|caption|textContent)\s*[:=]\s*(['"`])([^'"`\n]{1,120})\1/g,
      )) {
        addMatchesFromText(m[2]);
      }
    }
  }

  // 3. Structured Scene DSL spec (exact user-facing text & percent chart values)
  if (dslSpec && typeof dslSpec === 'object') {
    const spec = dslSpec as Record<string, unknown>;
    const walkStrings = (node: unknown) => {
      if (typeof node === 'string') {
        addMatchesFromText(node);
      } else if (Array.isArray(node)) {
        node.forEach(walkStrings);
      } else if (node && typeof node === 'object') {
        Object.values(node as Record<string, unknown>).forEach(walkStrings);
      }
    };
    walkStrings(spec);

    // If chart explicitly uses `%` unit (e.g. chart-bar/chart-waterfall with unit: "%"), verify numeric bars too!
    const unit = typeof spec.unit === 'string' ? spec.unit : '';
    if (unit.includes('%')) {
      const checkNumArray = (arr: unknown) => {
        if (!Array.isArray(arr)) return;
        for (const v of arr) {
          if (typeof v === 'number' && Number.isFinite(v)) {
            const canonical = canonicalizePercentNumber(String(v));
            if (canonical && !found.has(canonical)) {
              found.set(canonical, `${v}%`);
            }
          }
        }
      };
      checkNumArray(spec.values);
      if (Array.isArray(spec.datasets)) {
        for (const ds of spec.datasets) {
          if (ds && typeof ds === 'object') {
            checkNumArray((ds as { data?: unknown }).data);
          }
        }
      }
    }
  }

  return Array.from(found.entries()).map(([canonical, raw]) => ({ raw, canonical }));
}

/**
 * Zero-token post-generation grounding auditor for H5 HTML & Scene DSL outputs.
 * In `strict-source` mode, catches:
 *  1. `HALLUCINATED_FORMULA`: KaTeX / formula boxes invented when source text has no math formula
 *     (or pseudo-formulas like `Hiệu suất = f(Ranh giới × Công cụ)` not grounded in the source).
 *  2. `HALLUCINATED_STAT`: Visible `%` statistics rendered in the slide/chart that appear nowhere
 *     in the source text or beat narration (even after normalizing Vietnamese spoken percentages).
 */
export function auditH5Grounding(params: {
  html: string;
  dslSpec?: unknown;
  sourceText?: string;
  beatNarration?: string;
  mode?: SourceGroundingMode;
}): H5GroundingAuditResult {
  if (params.mode !== 'strict-source') {
    return { ok: true, score: 100, violations: [] };
  }
  const sourceText = (params.sourceText || '').trim();
  if (!sourceText) {
    return { ok: true, score: 100, violations: [] };
  }

  const violations: H5GroundingViolation[] = [];

  // 1. Formula audit
  const renderedFormulas = extractRenderedFormulas(params.html, params.dslSpec);
  if (renderedFormulas.length > 0) {
    const sourceHasMath = sourceContainsMathFormula(sourceText);
    const normSource = normalizeForMatch(sourceText);

    for (const formula of renderedFormulas) {
      if (!sourceHasMath) {
        violations.push({
          code: 'HALLUCINATED_FORMULA',
          offendingValue: formula.slice(0, 80),
          detail: `Tự bịa hộp công thức "${formula.slice(0, 60)}" trong khi tài liệu gốc KHÔNG có công thức toán học nào.`,
        });
        continue;
      }

      // Even if source has an arithmetic example elsewhere, reject pseudo-formulas like
      // "Hiệu suất = f(Ranh giới × Công cụ)" whose LHS word never appears next to "=" in sourceText!
      const plainFormula = formula
        .replace(/\\text\s*\{([^}]*)\}/g, '$1')
        .replace(/\\(?:times|cdot)/g, '×')
        .replace(/\\[a-zA-Z]+/g, ' ')
        .replace(/[{}]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      const eqIdx = plainFormula.indexOf('=');
      if (eqIdx > 0) {
        const lhs = plainFormula.slice(0, eqIdx).trim();
        // Multi-word or Vietnamese-accented prose LHS (e.g. "Hiệu suất", "Năng suất")
        const isProseLhs = /\s/.test(lhs) || /[À-ỹ]/.test(lhs);
        if (isProseLhs) {
          const lhsNorm = normalizeForMatch(lhs);
          const escapedLhs = lhsNorm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const lhsNearEqRe = new RegExp(`${escapedLhs}[^\\n]{0,24}=`, 'i');
          if (!lhsNearEqRe.test(normSource)) {
            violations.push({
              code: 'HALLUCINATED_FORMULA',
              offendingValue: plainFormula.slice(0, 80),
              detail: `Tự bịa công thức giả "${plainFormula.slice(0, 60)}" không có trong tài liệu gốc.`,
            });
          }
        }
      }
    }
  }

  // 2. Visible percentage / statistics audit
  const allowedPercents = extractNormalizedPercentages(`${sourceText}\n${params.beatNarration || ''}`);
  const visiblePercents = extractVisibleH5Percentages(params.html, params.dslSpec);

  for (const pct of visiblePercents) {
    if (allowedPercents.has(pct.canonical)) continue;
    // Allow trivial 0% / 100% ONLY when the slide ALREADY has valid grounded stats (e.g. chart axis 0%..100%)
    if ((pct.canonical === '0' || pct.canonical === '100') && allowedPercents.size > 0) continue;
    violations.push({
      code: 'HALLUCINATED_STAT',
      offendingValue: pct.raw,
      detail: `Hiển thị con số phần trăm "${pct.raw}" KHÔNG xuất hiện trong tài liệu gốc hay lời thuyết minh.`,
    });
  }

  // 3. Synthetic baseline score audit in strict-source charts (e.g. inventing "100 điểm" vs "81 điểm"
  //    when textbook only mentions "-19 điểm phần trăm"!)
  if (params.dslSpec && typeof params.dslSpec === 'object') {
    const spec = params.dslSpec as Record<string, unknown>;
    const tpl = String(spec.template || '');
    const unitStr = String(spec.unit || '').trim();
    if (
      (tpl === 'chart-bar' || tpl === 'chart-line' || tpl === 'chart-waterfall') &&
      /điểm|point|score/i.test(unitStr) &&
      !/%/.test(unitStr)
    ) {
      const combinedSource = `${sourceText}\n${params.beatNarration || ''}`;
      const numsToCheck: number[] = [];
      if (Array.isArray(spec.values)) {
        for (const v of spec.values) if (typeof v === 'number' && Number.isFinite(v)) numsToCheck.push(v);
      }
      if (Array.isArray(spec.datasets)) {
        for (const ds of spec.datasets) {
          if (ds && typeof ds === 'object' && Array.isArray((ds as { data?: unknown }).data)) {
            for (const v of (ds as { data: unknown[] }).data) {
              if (typeof v === 'number' && Number.isFinite(v)) numsToCheck.push(v);
            }
          }
        }
      }
      const ungroundedScores = numsToCheck.filter((n) => {
        if (n === 0) return false;
        const absStr = String(Math.abs(n)).replace('.', '[.,]');
        const numRe = new RegExp(`(?<![\\d.,])${absStr}(?![\\d.,])`);
        return !numRe.test(combinedSource);
      });
      if (ungroundedScores.length > 0) {
        violations.push({
          code: 'HALLUCINATED_STAT',
          offendingValue: `${ungroundedScores.join(', ')} ${unitStr}`,
          detail: `Tự quy đổi bịa mốc số liệu "${ungroundedScores.join(', ')} ${unitStr}" không xuất hiện trong tài liệu gốc (nếu nguồn chỉ ghi mức chênh như -19 điểm %, hãy vẽ trực tiếp số chênh thật thay vì tự bịa mốc 100 vs 81!).`,
        });
      }
    }
  }

  const penalty = violations.length * 30;
  return {
    ok: violations.length === 0,
    score: Math.max(0, 100 - penalty),
    violations,
  };
}
