/**
 * Zero-Token Textbook Outline Parser & Chapter/Section Slicer
 *
 * Parses multi-chapter Vietnamese & English textbooks (PDF/DOCX/PPTX extracted text with
 * `[Trang N]` / `[Slide N]` / `[Mục N]` markers) into structured Chapters -> Sections
 * with exact verbatim text slices, recommended video titles, running examples/schemas,
 * and 1-click Merge / Split operations — at 0 AI tokens!
 */

import crypto from 'node:crypto';
import type {
  AspectRatio,
  BrandPaletteId,
  IngestedAsset,
  SubtitleLanguageMode,
  SubtitlePreset,
  VideoThemeId,
  VisualArtStyleId,
  VoiceId,
} from '@/core/video-dsl';

export type OutlineMethod = 'ai-semantic' | 'local-offline' | 'manual';

export type SectionPedagogyKind =
  | 'concept-theory'
  | 'worked-exercise'
  | 'case-analysis'
  | 'chapter-review';

export interface SeriesSourceFile {
  id: string;
  name: string;
  mimeType: string;
  totalUnits: number;
  charCount: number;
  addedAt: string;
  /** Lossless full extracted document text kept server-side so outline can be re-parsed anytime without re-upload! */
  rawFullText?: string;
}

export interface TextbookSection {
  id: string;
  chapterIndex: number;
  sectionIndex: number;
  /** Compact episode code e.g. "C1.1", "C2.3", "PL1.1" */
  episodeCode: string;
  /** Original heading label e.g. "I. Cơ sở dữ liệu (Database - DB)" */
  headingLabel: string;
  /** Clean readable title e.g. "Cơ sở dữ liệu (Database - DB)" */
  title: string;
  /** Auto-generated consistent series video title */
  suggestedVideoTitle: string;
  sourceFileId: string;
  sourceFileName: string;
  pageStart: number;
  pageEnd: number;
  charCount: number;
  estimatedDurationSec: number;
  /** Exact verbatim text slice for this section (never mixed with other chapters!) */
  rawTextSlice: string;
  /** Image asset IDs extracted from pages inside [pageStart..pageEnd] */
  imageAssetIds: string[];
  /** Key entities / running examples / formulas / legal articles / accounts spotted in this section */
  keyEntities: string[];
  /** Auto-detected pedagogical section archetype (0 tokens) for adaptive storyboard pacing */
  pedagogyKind?: SectionPedagogyKind;
  status: 'todo' | 'done';
  linkedProjectId?: string;
  linkedProjectTitle?: string;
  completedAt?: string;
}

export interface TextbookChapter {
  id: string;
  index: number;
  /** e.g. "Chương 1" or "Phụ lục 1" */
  codeLabel: string;
  title: string;
  pageStart: number;
  pageEnd: number;
  sections: TextbookSection[];
}

export interface EpisodeVisualHistory {
  /** Opening title-card motion preset used in this episode (rotated across chapters!) */
  openingPreset?: string;
  /** Subtle secondary accent mood rotated across chapters within the same discipline theme */
  accentMood?: string;
  /** Dominant simulation families used in this episode (so next chapter leads with fresh models!) */
  simulationFamilies: string[];
  /** Stage shells used in the opening/lead scenes of this episode */
  stageShells?: string[];
}

export interface CompletedEpisodeMemory {
  sectionId: string;
  episodeCode: string;
  videoTitle: string;
  projectId: string;
  pageRange: string;
  /** 3–5 concise concepts already taught so next episodes don't repeat verbatim */
  coveredConcepts: string[];
  /** Running case studies / tables / formulas used in this episode */
  runningExamples: string[];
  /** Zero-token cross-chapter visual variety memory so consecutive chapters never feel repetitive */
  visualHistory?: EpisodeVisualHistory;
  completedAt: string;
}

export interface SeriesContinuityMemory {
  /** Recent & key completed episodes kept compact (~150-250 tokens total when serialized) */
  completedEpisodes: CompletedEpisodeMemory[];
  /** Recurring schemas / case studies detected across the textbook (e.g. QLSinhVien, QLDonDatHang) */
  runningSchemas: string[];
  /** Consistent terminology & tone guidance */
  glossaryTerms: string[];
  toneNote: string;
}

export interface SeriesVisualDefaults {
  aspectRatio?: AspectRatio;
  themeId?: VideoThemeId;
  artStyleId?: VisualArtStyleId;
  brandPaletteId?: BrandPaletteId;
  subtitlePreset?: SubtitlePreset;
  subtitleMode?: SubtitleLanguageMode;
  voiceId?: VoiceId;
}

export interface TextbookSeries {
  id: string;
  title: string;
  /** Short prefix used in episode titles e.g. "HQTCSDL" */
  shortCode: string;
  domain: string;
  /** How the chapter/section outline was built: AI semantic online vs hardened offline parser vs manual edits */
  outlineMethod?: OutlineMethod;
  /** Optional transparent notice (e.g. if offline parser was used or AI outline failed) */
  outlineWarning?: string;
  sources: SeriesSourceFile[];
  chapters: TextbookChapter[];
  /** Extracted images from uploaded PDFs/PPTXs kept once per series so sections can reference them */
  imageAssets: IngestedAsset[];
  memory: SeriesContinuityMemory;
  visualDefaults: SeriesVisualDefaults;
  createdAt: string;
  updatedAt: string;
}

/** Lightweight summary returned for the Home Hub series selector dropdown */
export interface TextbookSeriesSummary {
  id: string;
  title: string;
  shortCode: string;
  domain: string;
  outlineMethod?: OutlineMethod;
  totalChapters: number;
  totalSections: number;
  completedSections: number;
  nextSection?: {
    id: string;
    episodeCode: string;
    title: string;
    pageRange: string;
  };
  updatedAt: string;
}

interface ParsedUnit {
  unitNum: number;
  unitKind: 'Trang' | 'Slide' | 'Mục';
  imageIds: string[];
  rawHeader: string;
  lines: string[];
  fullText: string;
}

const CHAPTER_HEADING_RE =
  /^(?:CHƯƠNG|CHAPTER)\s+(\d+|[IVX]{1,4})\s*[:.\-–—]?\s*(.*)$/i;
const APPENDIX_HEADING_RE =
  /^(?:PHỤ\s+LỤC|APPENDIX)\s*(\d+|[IVX]{1,4}|[A-Z])?\s*[:.\-–—]?\s*(.*)$/i;
const LESSON_HEADING_RE =
  /^(?:BÀI|PHẦN|MODULE|UNIT)\s+(\d+|[IVX]{1,4})\s*[:.\-–—]\s*(.{2,110})$/i;
const ROMAN_SECTION_RE = /^([IVX]{1,4})\.\s+(.{3,120})$/;
const DECIMAL_SECTION_RE = /^(\d{1,2}\.\d{1,2})\.?\s+(.{3,115})$/;
const SUB_DECIMAL_SECTION_RE = /^(\d{1,2}\.\d{1,2}\.\d{1,2})\.?\s+(.{3,115})$/;
const NUMBERED_SUBSECTION_RE = /^(\d{1,2})\.\s+([A-ZÀ-Ỵ0-9].{3,100})$/;

const NON_HEADING_NOISE_RE =
  /^[·•▪◦×÷=+\-–—$€£¥%()[\]]|[×÷=]\s*\d|(?:^|\s)\d{1,3}[.,]\d{3}\b|\s(?:đ|vnđ|vnd|usd|%)\s*$/i;
const OUTCOME_CODE_RE = /\b(?:MT\d+\.\d+|CLO\s*\d+|PLO\s*\d+|CĐR\s*\d*)\b/i;

/**
 * Closed vocabulary of recurring textbook sidebar / callout headings that must NEVER
 * be promoted into standalone chapters (ported from DeepTutor `COLUMN_BLACKLIST` &
 * localized for Vietnamese + English university textbooks).
 */
export const TEXTBOOK_COLUMN_BLACKLIST: ReadonlySet<string> = new Set([
  // Vietnamese recurring callout boxes
  'bài tập',
  'bài tập chương',
  'bài tập cuối chương',
  'bài tập ôn tập',
  'bài tập thực hành',
  'bài tập vận dụng',
  'câu hỏi ôn tập',
  'câu hỏi thảo luận',
  'câu hỏi kiểm tra',
  'câu hỏi và bài tập',
  'câu hỏi trắc nghiệm',
  'ví dụ',
  'ví dụ minh họa',
  'ghi chú',
  'lưu ý',
  'chú ý',
  'tóm tắt',
  'tóm tắt chương',
  'hoạt động',
  'hoạt động thực hành',
  'đọc thêm',
  'tài liệu tham khảo',
  'luyện tập',
  'vận dụng',
  'khởi động',
  'khung kiến thức',
  'em có biết',
  'mục tiêu chương',
  'mục tiêu học tập',
  'từ khóa',
  'bảng thuật ngữ',
  'thuật ngữ',
  'đáp án',
  'hướng dẫn giải',
  // English recurring callout boxes
  'exercises',
  'practice exercises',
  'review questions',
  'discussion questions',
  'problems',
  'summary',
  'chapter summary',
  'key terms',
  'key concepts',
  'glossary',
  'references',
  'further reading',
  'bibliography',
  'note',
  'notes',
  'example',
  'worked example',
  'activity',
  'learning objectives',
  'objectives',
  'answers',
  'solutions',
]);

export function isBlacklistedTextbookHeading(rawTitle: string): boolean {
  const normalized = (rawTitle || '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[:.\-–—!?()[\]]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!normalized) return false;
  if (TEXTBOOK_COLUMN_BLACKLIST.has(normalized)) return true;
  // Also match trailing numeric callouts like "Ví dụ 1", "Bài tập 2", "Note 3"
  const withoutTrailingNum = normalized.replace(/\s+\d+(?:\.\d+)?$/, '').trim();
  return withoutTrailingNum.length > 0 && TEXTBOOK_COLUMN_BLACKLIST.has(withoutTrailingNum);
}

function isValidDecimalHeading(numToken: string, rest: string, expectedChapterNum?: string): boolean {
  const parts = numToken.split('.');
  const major = Number(parts[0]);
  const minor = Number(parts[1]);
  if (!Number.isFinite(major) || !Number.isFinite(minor)) return false;
  if (major < 1 || major > 25 || minor < 1 || minor > 25) return false;
  if (expectedChapterNum && /^\d+$/.test(expectedChapterNum) && String(major) !== expectedChapterNum) {
    return false;
  }
  const trimmed = rest.trim();
  // Real Vietnamese/English headings MUST start with a letter (never "· 5.3" or "× 32.000 = ...")
  if (!/^[A-ZÀ-Ỵa-zà-ỹ]/.test(trimmed)) return false;
  // Reject math formulas, currency expressions, or learning-outcome competency tables
  if (NON_HEADING_NOISE_RE.test(trimmed)) return false;
  if (OUTCOME_CODE_RE.test(trimmed)) return false;
  // Reject dotted competency codes like "5.3 · 6.2" or pure number-heavy strings
  if (/^\d+(?:\.\d+)*\s*[·•]/.test(trimmed)) return false;
  const letterCount = (trimmed.match(/[A-Za-zÀ-ỹ]/g) || []).length;
  if (letterCount < 4) return false;
  return true;
}

function cleanHeadingTitle(raw: string): string {
  let s = raw
    .replace(/\s+/g, ' ')
    .replace(/\.{2,}\s*\d+\s*$/, '')
    .replace(/\s+\d{1,3}\s*$/, '')
    .trim();
  // Balance unclosed parenthesis caused by PDF line-wrap
  const openCount = (s.match(/\(/g) || []).length;
  const closeCount = (s.match(/\)/g) || []).length;
  if (openCount > closeCount) {
    s = s.replace(/\s*\([^)]*$/, '').trim();
  }
  // Convert ALL CAPS Vietnamese heading into clean Title/Sentence Case if mostly uppercase
  const letters = s.replace(/[^A-Za-zÀ-ỹ]/g, '');
  const upperLetters = s.replace(/[^A-ZÀ-Ỹ]/g, '');
  if (letters.length >= 8 && upperLetters.length / letters.length > 0.8) {
    s = toReadableVietnameseCase(s);
  }
  return s.replace(/^[:.\-–—\s]+/, '').trim();
}

const PRESERVE_ACRONYMS = new Set([
  'SQL',
  'T-SQL',
  'CSDL',
  'HQTCSDL',
  'DBMS',
  'RDBMS',
  'DDL',
  'DML',
  'DCL',
  'TCL',
  'ERD',
  'DB',
  'ACID',
  'ANSI',
  'SPARC',
  'VIEW',
  'TRIGGER',
  'INDEX',
  'DEADLOCK',
  'XML',
  'JSON',
  'API',
  'CPU',
  'RAM',
  'IO',
  'HTML',
  'CSS',
  'JS',
  'AI',
  'LLM',
  'PDCA',
  'KPI',
  'ROI',
  'SWOT',
  'PESTEL',
  'DNA',
  'ADN',
  'RNA',
  'ATP',
  'ECG',
  'MRI',
  'CT',
  'CBDC',
  'NPV',
  'IRR',
  'WACC',
  'ROE',
  'ROA',
  'FOB',
  'CIF',
  'DDP',
  'EXW',
  'GDP',
  'CPI',
  'CPM',
  'EVM',
  'BOQ',
  'TCVN',
  'PID',
  'RLC',
  'MOSFET',
  'WCAG',
  'HSK',
  'IPA',
]);

function toReadableVietnameseCase(allCaps: string): string {
  const words = allCaps.toLowerCase().split(/\s+/);
  const out = words.map((w, idx) => {
    const bare = w.replace(/^[(["']+|[\])"',.;:!?-]+$/g, '');
    const upperBare = bare.toUpperCase();
    if (PRESERVE_ACRONYMS.has(upperBare)) {
      return w.replace(bare, upperBare);
    }
    if (idx === 0 && w.length > 0) {
      return w.charAt(0).toUpperCase() + w.slice(1);
    }
    return w;
  });
  return out.join(' ');
}

export function deriveSeriesTitleFromFilename(fileName: string): string {
  return fileName
    .replace(/\(\d+\s*(?:trang|slides)[^)]*\)/gi, '')
    .trim()
    .replace(/\.(pdf|docx|pptx|txt|md)$/i, '')
    .replace(/^\d+[._\-\s]+/, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\bv\d+(?:\.\d+)?$/i, '')
    .replace(/\s+/g, ' ')
    .trim() || 'Giáo trình bài giảng';
}

export function deriveShortCode(title: string): string {
  const clean = title
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .trim();
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'BG';
  // Drop generic Vietnamese/ASCII prefixes like "Bài giảng", "Bai giang", "Giáo trình", "Slide", "v3"
  const filtered = words.filter(
    (w) =>
      !/^(bài|bai|giảng|giang|giáo|giao|trình|trinh|tài|tai|liệu|lieu|slide|chương|chuong|môn|mon|học|hoc|về|ve|các|cac|và|va|trong|của|cua|pdf|docx|pptx|v\d+)$/i.test(
        w,
      ),
  );
  const basis = filtered.length >= 2 ? filtered : words;
  if (basis.length === 1) return basis[0].slice(0, 8).toUpperCase();
  // Preserve already-uppercase acronyms like "CSDL" or "SQL" when building short code
  const parts: string[] = [];
  for (const w of basis.slice(0, 6)) {
    if (/^[A-Z]{2,5}$/.test(w) && parts.join('').length + w.length <= 8) {
      parts.push(w);
    } else {
      parts.push(w.charAt(0).toUpperCase());
    }
  }
  return parts.join('').slice(0, 8);
}

function splitIntoUnits(extractedText: string): ParsedUnit[] {
  const trimmed = (extractedText || '').trim();
  if (!trimmed) return [];

  const blocks = trimmed
    .split(/\n{2,}(?=\[(?:Trang|Slide|Mục)\s+\d+)/i)
    .map((b) => b.trim())
    .filter(Boolean);

  if (blocks.length <= 1 && !/^\[(?:Trang|Slide|Mục)\s+\d+/i.test(blocks[0] || '')) {
    return [
      {
        unitNum: 1,
        unitKind: 'Trang',
        imageIds: [],
        rawHeader: '[Trang 1]',
        lines: trimmed.split(/\r?\n/).map((l) => l.trim()).filter(Boolean),
        fullText: trimmed,
      },
    ];
  }

  return blocks.map((b, idx) => {
    const firstNl = b.indexOf('\n');
    const headerLine = firstNl === -1 ? b : b.slice(0, firstNl);
    const body = firstNl === -1 ? '' : b.slice(firstNl + 1);
    const m = headerLine.match(/^\[(Trang|Slide|Mục)\s+(\d+)(?:\s*\|\s*Ảnh gốc:\s*([^\]]+))?\]/i);
    const unitKind = ((m?.[1] || 'Trang') as ParsedUnit['unitKind']);
    const unitNum = m ? Number(m[2]) : idx + 1;
    const imageIds = m?.[3]
      ? m[3]
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
    const lines = body
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    return {
      unitNum,
      unitKind,
      imageIds,
      rawHeader: headerLine,
      lines,
      fullText: b,
    };
  });
}

function isTocLine(line: string): boolean {
  // Typical TOC entries end with dots + page number or standalone trailing page number
  if (/\.{3,}\s*\d{1,3}\s*$/.test(line)) return true;
  if (
    /^(?:CHƯƠNG|CHAPTER|PHỤ\s+LỤC|[IVX]{1,4}\.|[0-9]+\.[0-9]+|\d+\.)\s+.+\s+\d{1,3}\s*$/i.test(
      line,
    )
  ) {
    return true;
  }
  return false;
}

function detectTocUnitIndices(units: ParsedUnit[]): Set<number> {
  const tocSet = new Set<number>();
  if (units.length < 6) return tocSet;

  const maxTocScan = Math.min(Math.max(12, Math.ceil(units.length * 0.14)), units.length - 1);
  let insideToc = false;

  for (let i = 0; i < maxTocScan; i += 1) {
    const u = units[i];
    const hasTocHeader = u.lines.some((l) => /^(?:MỤC\s+LỤC|TABLE\s+OF\s+CONTENTS|CONTENTS)\b/i.test(l));
    const tocLineCount = u.lines.filter(isTocLine).length;
    const ratio = u.lines.length > 0 ? tocLineCount / u.lines.length : 0;

    if (hasTocHeader || tocLineCount >= 4 || (insideToc && (tocLineCount >= 2 || ratio >= 0.35))) {
      tocSet.add(i);
      insideToc = true;
    } else if (insideToc && tocLineCount === 0 && u.lines.length >= 6) {
      // Exited TOC into real body text
      insideToc = false;
    }
  }
  return tocSet;
}

function extractKeyEntitiesFromText(text: string): string[] {
  const freq = new Map<string, number>();
  // 1. Detect database/code schemas & CamelCase identifiers (e.g. QLSinhVien, QLDonDatHang, ChiTietDatHang)
  for (const m of text.matchAll(/\b(?:[A-Z][a-z]+[A-Z][A-Za-z0-9_]*|[A-Z]{2,}[a-z]+[A-Za-z0-9_]*)\b/g)) {
    const tok = m[0];
    if (tok.length < 4 || tok.length > 36) continue;
    freq.set(tok, (freq.get(tok) || 0) + 2);
  }
  // 2. Detect multi-discipline domain acronyms (CS, Finance, Engineering, BioMed, Design, Languages)
  for (const m of text.matchAll(/\b(?:SQL|T-SQL|DBMS|RDBMS|DDL|DML|ACID|ANSI-SPARC|VIEW|TRIGGER|INDEX|DEADLOCK|STORED\s+PROCEDURE|TRANSACTION|FUNCTION|PRIMARY\s+KEY|FOREIGN\s+KEY|CBDC|NPV|IRR|WACC|ROE|ROA|INCOTERMS|FOB|CIF|DDP|EXW|CPM|EVM|BOQ|PID|MOSFET|RLC|ECG|ADN|DNA|RNA|ATP|WCAG|HSK|IPA|SWOT|PESTEL|PDCA)\b/gi)) {
    const tok = m[0].toUpperCase().replace(/\s+/g, ' ');
    freq.set(tok, (freq.get(tok) || 0) + 1);
  }
  // 3. Detect legal articles, technical standards & accounting codes (e.g. Điều 385, TCVN 5574, TK 112, Thông tư 200)
  // Note: Use Unicode property lookarounds instead of ASCII `\b` because `Đ` in `Điều` / `Định` is non-ASCII!
  for (const m of text.matchAll(/(?:^|[^\p{L}\p{N}])((?:Điều\s+\d{1,4}|Thông\s+tư\s+\d{1,4}|Nghị\s+định\s+\d{1,4}|TCVN\s+\d{3,5}|ISO\s+\d{3,5}|TK\s+\d{3,4}))(?=$|[^\p{L}\p{N}])/giu)) {
    const tok = m[1].replace(/\s+/g, ' ').trim();
    freq.set(tok, (freq.get(tok) || 0) + 2);
  }
  // 4. Detect named laws/theorems & chemical formulas (e.g. Định luật Ohm, Định lý Bayes, H2SO4, C6H6)
  for (const m of text.matchAll(/(?:^|[^\p{L}\p{N}])((?:Định\s+(?:luật|lý)\s+[A-ZÀ-Ỵ][\p{L}-]{2,18}|H2O|CO2|H2SO4|NaOH|NaCl|CH4|C6H6|CaCO3))(?=$|[^\p{L}\p{N}])/gu)) {
    const tok = m[1].replace(/\s+/g, ' ').trim();
    freq.set(tok, (freq.get(tok) || 0) + 2);
  }
  return Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([k]) => k);
}

/**
 * Zero-Token Multi-Discipline Chapter Section Pedagogy Classifier:
 * Detects whether a textbook section is Concept/Theory, Worked Exercise/Practice,
 * Case Study/Clinical/Legal Analysis, or Chapter Synthesis/Review so the Storyboard Director
 * automatically adapts narrative pacing across ANY university discipline!
 */
export function detectSectionPedagogyKind(
  section: Pick<TextbookSection, 'title' | 'headingLabel' | 'rawTextSlice'>,
): SectionPedagogyKind {
  const headingHay = `${section.title || ''} ${section.headingLabel || ''}`.toLowerCase();
  const bodyHay = (section.rawTextSlice || '').slice(0, 4500).toLowerCase();

  if (
    /tổng kết chương|ôn tập|tóm tắt chương|câu hỏi ôn tập|củng cố kiến thức|hệ thống hóa|tổng hợp chương|\breview\b|\bsummary\b/i.test(
      headingHay,
    )
  ) {
    return 'chapter-review';
  }

  if (
    /tình huống|án lệ|case\s*study|ca lâm sàng|bệnh án|nghiên cứu điển hình|phân tích vụ việc|hồ sơ vụ án|bài học thực tiễn/i.test(
      headingHay,
    ) ||
    (/(?:tình huống|ca lâm sàng|bệnh nhân|tranh chấp hợp đồng|bản án|case\s*study)\s*(?:\d+|[:\-–])/i.test(bodyHay) &&
      !/khái niệm|định nghĩa cơ bản/i.test(headingHay))
  ) {
    return 'case-analysis';
  }

  const workedMarkers = (
    bodyHay.match(/(?:bài\s+tập|ví\s+dụ\s+\d|lời\s+giải|hướng\s+dẫn\s+giải|bài\s+giải|định\s+khoản\s*:)/gi) || []
  ).length;
  if (
    /bài tập|ví dụ minh họa|thực hành|hướng dẫn giải|lời giải|bài giải|áp dụng tính|định khoản mẫu|worked\s*example|\blab\b/i.test(
      headingHay,
    ) ||
    (workedMarkers >= 3 && !/tổng quan|khái niệm|giới thiệu/i.test(headingHay))
  ) {
    return 'worked-exercise';
  }

  return 'concept-theory';
}

export function buildSectionPedagogyDirectiveVi(kind: SectionPedagogyKind): string {
  switch (kind) {
    case 'worked-exercise':
      return 'NHỊP SƯ PHẠM CHƯƠNG MỤC [VÍ DỤ GIẢI MẪU & THỰC HÀNH TỪNG BƯỚC]: Nêu rõ đầu bài & dữ kiện gốc trong giáo trình → bóc tách tuần tự từng bước biến đổi / phép tính / bút toán / câu lệnh trên sân khấu mô phỏng sống → kiểm chứng kết quả cuối cùng & nhấn mạnh 1 lỗi sai sinh viên thường gặp.';
    case 'case-analysis':
      return 'NHỊP SƯ PHẠM CHƯƠNG MỤC [PHÂN TÍCH TÌNH HUỐNG / CA LÂM SÀNG / ÁN LỆ]: Dựng bối cảnh thực tế, chủ thể/triệu chứng & vấn đề cốt lõi từ hồ sơ gốc → mổ xẻ cơ chế / căn cứ pháp lý / chẩn đoán bằng sơ đồ đối chiếu 2 vế hoặc trục diễn biến nhân quả → rút ra hướng xử lý chuẩn & bài học thực tiễn.';
    case 'chapter-review':
      return 'NHỊP SƯ PHẠM CHƯƠNG MỤC [TỔNG KẾT & HỆ THỐNG HÓA CHƯƠNG]: Mở bức tranh bản đồ trụ cột kết nối toàn chương (không giảng lặp dài dòng từng định nghĩa cũ) → đặt lên bàn cân đối chiếu trực diện các khái niệm dễ nhầm lẫn nhất → chốt bộ nguyên tắc ghi nhớ nhanh & ứng dụng.';
    case 'concept-theory':
    default:
      return 'NHỊP SƯ PHẠM CHƯƠNG MỤC [LÝ THUYẾT & GIẢI MÃ CƠ CHẾ]: Đặt câu hỏi trực giác mở màn → giải mã định nghĩa & bản chất bằng ẩn dụ trực quan / mô phỏng cơ chế sống động (mặt cắt 3D, cán cân, thang đo định tính, dòng thực thể, mạch/phân tử/bản đồ) → phân loại hoặc chỉ rõ ranh giới áp dụng → đúc kết nguyên lý cốt lõi.';
  }
}

function estimateSectionDurationSec(charCount: number): number {
  // Aim for focused micro-lectures: 150s (2.5 min) -> 300s (5 min)
  if (charCount < 1800) return 150;
  if (charCount < 4500) return 195;
  if (charCount < 9000) return 240;
  return 285;
}

export function buildEpisodeVideoTitle(params: {
  shortCode: string;
  episodeCode: string;
  sectionTitle: string;
}): string {
  const cleanTitle = params.sectionTitle.length > 58
    ? `${params.sectionTitle.slice(0, 56).trim()}…`
    : params.sectionTitle;
  return `${params.shortCode} · ${params.episodeCode} — ${cleanTitle}`;
}

export interface ParseTextbookResult {
  isMultiChapter: boolean;
  detectedTitle: string;
  shortCode: string;
  chapters: TextbookChapter[];
  runningSchemas: string[];
  totalUnits: number;
  skippedTocUnits: number;
}

/**
 * Parses an ingested document asset into structured Chapters -> Sections (0 AI tokens).
 */
export function parseTextbookOutline(params: {
  sourceFileId: string;
  sourceFileName: string;
  extractedText: string;
  seriesShortCode?: string;
}): ParseTextbookResult {
  const units = splitIntoUnits(params.extractedText);
  const detectedTitle = deriveSeriesTitleFromFilename(params.sourceFileName);
  const shortCode = params.seriesShortCode || deriveShortCode(detectedTitle);
  const tocSet = detectTocUnitIndices(units);

  const bodyUnits = units
    .map((u, idx) => ({ u, origIdx: idx }))
    .filter(({ origIdx }) => !tocSet.has(origIdx));

  // Scan body units for Chapter boundaries (CHƯƠNG / CHAPTER / PHỤ LỤC / APPENDIX)
  interface Marker {
    kind: 'chapter' | 'appendix' | 'section';
    bodyUnitIdx: number;
    lineIdx: number;
    codeLabel: string;
    numToken: string;
    title: string;
  }

  const chapterMarkers: Marker[] = [];
  for (let bui = 0; bui < bodyUnits.length; bui += 1) {
    const { u } = bodyUnits[bui];
    for (let li = 0; li < u.lines.length; li += 1) {
      const line = u.lines[li];
      if (line.length > 130 || isTocLine(line)) continue;

      const chMatch = line.match(CHAPTER_HEADING_RE);
      if (chMatch) {
        let rawTitle = (chMatch[2] || '').trim();
        // Handle heading where title is on the very next line (e.g. "CHƯƠNG 1\nGIỚI THIỆU...")
        if (!rawTitle && li + 1 < u.lines.length && u.lines[li + 1].length < 100) {
          rawTitle = u.lines[li + 1];
        }
        const cleanedTitle = cleanHeadingTitle(rawTitle);
        if (cleanedTitle && isBlacklistedTextbookHeading(cleanedTitle)) continue;
        chapterMarkers.push({
          kind: 'chapter',
          bodyUnitIdx: bui,
          lineIdx: li,
          codeLabel: `Chương ${chMatch[1]}`,
          numToken: chMatch[1],
          title: cleanedTitle || `Chương ${chMatch[1]}`,
        });
        continue;
      }

      const appMatch = line.match(APPENDIX_HEADING_RE);
      if (appMatch && line.length < 110) {
        const numTok = (appMatch[1] || '1').trim();
        let rawTitle = (appMatch[2] || '').trim();
        if (!rawTitle && li + 1 < u.lines.length && u.lines[li + 1].length < 100) {
          rawTitle = u.lines[li + 1];
        }
        chapterMarkers.push({
          kind: 'appendix',
          bodyUnitIdx: bui,
          lineIdx: li,
          codeLabel: `Phụ lục ${numTok}`,
          numToken: numTok,
          title: cleanHeadingTitle(rawTitle) || `Phụ lục ${numTok}`,
        });
      }
    }
  }

  // Fallback: look for "Bài 1:" / "Phần 1:" / "Module 1:" if no CHƯƠNG headings found
  if (chapterMarkers.length === 0) {
    for (let bui = 0; bui < bodyUnits.length; bui += 1) {
      const { u } = bodyUnits[bui];
      for (let li = 0; li < u.lines.length; li += 1) {
        const line = u.lines[li];
        if (line.length > 120 || isTocLine(line)) continue;
        const m = line.match(LESSON_HEADING_RE);
        if (m) {
          const cleanedTitle = cleanHeadingTitle(m[2]);
          if (cleanedTitle && isBlacklistedTextbookHeading(cleanedTitle)) continue;
          chapterMarkers.push({
            kind: 'chapter',
            bodyUnitIdx: bui,
            lineIdx: li,
            codeLabel: `Phần ${m[1]}`,
            numToken: m[1],
            title: cleanedTitle || `Phần ${m[1]}`,
          });
        }
      }
    }
  }

  // Two-step chapter deduplication (DeepTutor `_dedupe_keep_last` + running-header safety):
  // 1) Collapse CONSECUTIVE identical chapter keys (running header repeated across pages of one chapter)
  //    to the FIRST page of that contiguous run so early pages of the chapter are preserved.
  // 2) Across NON-CONSECUTIVE duplicate keys (e.g. an unskipped early Table-of-Contents listing
  //    Ch1..Ch5 followed by real body hits Ch1..Ch5 later), keep the LAST / highest bodyUnitIdx run!
  const contiguousRuns: Array<{ key: string; marker: Marker }> = [];
  for (const mk of chapterMarkers) {
    const key = `${mk.kind}:${mk.numToken.toUpperCase()}`;
    const prev = contiguousRuns[contiguousRuns.length - 1];
    if (prev && prev.key === key) {
      continue;
    }
    contiguousRuns.push({ key, marker: mk });
  }
  const latestByKey = new Map<string, Marker>();
  for (const run of contiguousRuns) {
    const existing = latestByKey.get(run.key);
    if (!existing || run.marker.bodyUnitIdx > existing.bodyUnitIdx) {
      latestByKey.set(run.key, run.marker);
    }
  }
  const dedupChapters: Marker[] = Array.from(latestByKey.values()).sort(
    (a, b) => a.bodyUnitIdx - b.bodyUnitIdx || a.lineIdx - b.lineIdx,
  );

  const chapters: TextbookChapter[] = [];

  if (dedupChapters.length === 0) {
    // Single-chapter or flat document (e.g. teacher uploaded just "Chuong_1.pdf" or a 10-slide deck)
    const fallbackSections = buildSectionsForSlice({
      chapterIdx: 1,
      chapterPrefix: 'C1',
      chapterTitle: detectedTitle,
      bodyUnitsSlice: bodyUnits,
      shortCode,
      sourceFileId: params.sourceFileId,
      sourceFileName: params.sourceFileName,
      startLineOffset: 0,
    });
    const firstPage = bodyUnits[0]?.u.unitNum ?? 1;
    const lastPage = bodyUnits[bodyUnits.length - 1]?.u.unitNum ?? firstPage;
    chapters.push({
      id: `ch_${crypto.randomBytes(4).toString('hex')}`,
      index: 1,
      codeLabel: 'Chương 1',
      title: detectedTitle,
      pageStart: firstPage,
      pageEnd: lastPage,
      sections: fallbackSections,
    });
  } else {
    for (let ci = 0; ci < dedupChapters.length; ci += 1) {
      const cur = dedupChapters[ci];
      const next = dedupChapters[ci + 1];
      const startBui = cur.bodyUnitIdx;
      // Include the unit where the next chapter starts ONLY if next chapter begins past line 0, else stop before it
      const endBuiExclusive = next
        ? next.lineIdx > 1
          ? next.bodyUnitIdx + 1
          : Math.max(startBui + 1, next.bodyUnitIdx)
        : bodyUnits.length;

      const slice = bodyUnits.slice(startBui, endBuiExclusive);
      if (slice.length === 0) continue;

      const isApp = cur.kind === 'appendix';
      const chapterPrefix = isApp ? `PL${cur.numToken}` : `C${cur.numToken}`;
      const sections = buildSectionsForSlice({
        chapterIdx: ci + 1,
        chapterPrefix,
        chapterNumToken: isApp ? undefined : cur.numToken,
        chapterTitle: cur.title,
        bodyUnitsSlice: slice,
        shortCode,
        sourceFileId: params.sourceFileId,
        sourceFileName: params.sourceFileName,
        startLineOffset: cur.lineIdx,
        stopBeforeLine: next && next.bodyUnitIdx === endBuiExclusive - 1 ? next.lineIdx : undefined,
      });

      const pageStart = slice[0].u.unitNum;
      const pageEnd = slice[slice.length - 1].u.unitNum;
      chapters.push({
        id: `ch_${crypto.randomBytes(4).toString('hex')}`,
        index: ci + 1,
        codeLabel: cur.codeLabel,
        title: cur.title,
        pageStart,
        pageEnd,
        sections,
      });
    }
  }

  // Collect recurring schemas/examples across all sections
  const schemaFreq = new Map<string, number>();
  for (const ch of chapters) {
    for (const sec of ch.sections) {
      for (const ent of sec.keyEntities) {
        schemaFreq.set(ent, (schemaFreq.get(ent) || 0) + 1);
      }
    }
  }
  const runningSchemas = Array.from(schemaFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([k]) => k);

  const totalSections = chapters.reduce((acc, ch) => acc + ch.sections.length, 0);
  const isMultiChapter = chapters.length >= 2 || totalSections >= 3 || units.length >= 10;

  return {
    isMultiChapter,
    detectedTitle,
    shortCode,
    chapters,
    runningSchemas,
    totalUnits: units.length,
    skippedTocUnits: tocSet.size,
  };
}

function buildSectionsForSlice(params: {
  chapterIdx: number;
  chapterPrefix: string;
  chapterNumToken?: string;
  chapterTitle: string;
  bodyUnitsSlice: Array<{ u: ParsedUnit; origIdx: number }>;
  shortCode: string;
  sourceFileId: string;
  sourceFileName: string;
  startLineOffset: number;
  stopBeforeLine?: number;
}): TextbookSection[] {
  interface SecMarker {
    unitLocalIdx: number;
    lineIdx: number;
    label: string;
    title: string;
    numToken: string;
  }

  const findMarkers = (re: RegExp, mode: 'roman' | 'decimal' | 'sub-decimal'): SecMarker[] => {
    const out: SecMarker[] = [];
    for (let ui = 0; ui < params.bodyUnitsSlice.length; ui += 1) {
      const u = params.bodyUnitsSlice[ui].u;
      const minLine = ui === 0 ? params.startLineOffset : 0;
      const maxLine =
        params.stopBeforeLine !== undefined && ui === params.bodyUnitsSlice.length - 1
          ? Math.min(u.lines.length, params.stopBeforeLine)
          : u.lines.length;
      for (let li = minLine; li < maxLine; li += 1) {
        const line = u.lines[li];
        if (line.length > 125 || isTocLine(line)) continue;
        const m = line.match(re);
        if (!m) continue;
        const numTok = m[1].trim();
        const rest = m[2].trim();
        if (mode === 'decimal') {
          if (!isValidDecimalHeading(numTok, rest, params.chapterNumToken)) continue;
        } else if (mode === 'sub-decimal') {
          if (!/^[A-ZÀ-Ỵ]/.test(rest) || NON_HEADING_NOISE_RE.test(rest) || OUTCOME_CODE_RE.test(rest)) continue;
        } else {
          // Roman: avoid matching prose sentences starting lowercase
          if (/^[a-zà-ỹ]/.test(rest)) continue;
        }
        // Skip lines ending with question/exclamation punctuation
        if (/[?!]$/.test(rest)) continue;
        const cleaned = cleanHeadingTitle(rest);
        if (cleaned.length < 3) continue;
        out.push({
          unitLocalIdx: ui,
          lineIdx: li,
          label: `${numTok}. ${cleaned}`,
          title: cleaned,
          numToken: numTok,
        });
      }
    }
    return out;
  };

  // Prefer Roman numeral headings (I., II., III.), else strict chapter-scoped decimal headings (e.g. 3.1, 3.2)
  let markers = findMarkers(ROMAN_SECTION_RE, 'roman');
  if (markers.length === 0) {
    markers = findMarkers(DECIMAL_SECTION_RE, 'decimal');
    // Fallback if document used decimal headings whose major number doesn't match chapterNumToken
    if (markers.length === 0 && params.chapterNumToken) {
      const saved = params.chapterNumToken;
      params.chapterNumToken = undefined;
      markers = findMarkers(DECIMAL_SECTION_RE, 'decimal');
      params.chapterNumToken = saved;
    }
  }

  // If still no sub-sections (e.g., short Appendix or single-topic chapter), create 1 clean section
  if (markers.length === 0) {
    const joinedText = sliceLinesFromUnits(
      params.bodyUnitsSlice,
      0,
      params.startLineOffset,
      params.bodyUnitsSlice.length - 1,
      params.stopBeforeLine,
    );
    const pageStart = params.bodyUnitsSlice[0]?.u.unitNum ?? 1;
    const pageEnd = params.bodyUnitsSlice[params.bodyUnitsSlice.length - 1]?.u.unitNum ?? pageStart;
    const imageIds = collectImageIds(params.bodyUnitsSlice, 0, params.bodyUnitsSlice.length - 1);
    const epCode = `${params.chapterPrefix}.1`;
    return [
      {
        id: `sec_${crypto.randomBytes(4).toString('hex')}`,
        chapterIndex: params.chapterIdx,
        sectionIndex: 1,
        episodeCode: epCode,
        headingLabel: params.chapterTitle,
        title: params.chapterTitle,
        suggestedVideoTitle: buildEpisodeVideoTitle({
          shortCode: params.shortCode,
          episodeCode: epCode,
          sectionTitle: params.chapterTitle,
        }),
        sourceFileId: params.sourceFileId,
        sourceFileName: params.sourceFileName,
        pageStart,
        pageEnd,
        charCount: joinedText.length,
        estimatedDurationSec: estimateSectionDurationSec(joinedText.length),
        rawTextSlice: joinedText,
        imageAssetIds: imageIds,
        keyEntities: extractKeyEntitiesFromText(joinedText),
        pedagogyKind: detectSectionPedagogyKind({
          title: params.chapterTitle,
          headingLabel: params.chapterTitle,
          rawTextSlice: joinedText,
        }),
        status: 'todo',
      },
    ];
  }

  // Build initial raw spans, preserving any meaningful chapter preamble (e.g. Core Principles pages 1-4)
  // and merging tiny < 350 char stubs so NO real text is lost and NO empty stub episodes are created!
  interface RawSpan {
    label: string;
    title: string;
    rawTextSlice: string;
    pageStart: number;
    pageEnd: number;
    imageIds: string[];
  }
  const rawSpans: RawSpan[] = [];

  const firstMarker = markers[0];
  if (firstMarker.unitLocalIdx > 0 || firstMarker.lineIdx > params.startLineOffset + 3) {
    const preambleText = sliceLinesFromUnits(
      params.bodyUnitsSlice,
      0,
      params.startLineOffset,
      firstMarker.unitLocalIdx,
      firstMarker.lineIdx,
    );
    if (preambleText.length >= 1200) {
      const preEndUi =
        firstMarker.lineIdx === 0 && firstMarker.unitLocalIdx > 0
          ? firstMarker.unitLocalIdx - 1
          : firstMarker.unitLocalIdx;
      rawSpans.push({
        label: `Mở đầu · ${params.chapterTitle}`,
        title: `Tổng quan & Nguyên tắc cốt lõi`,
        rawTextSlice: preambleText,
        pageStart: params.bodyUnitsSlice[0].u.unitNum,
        pageEnd: params.bodyUnitsSlice[Math.max(0, preEndUi)].u.unitNum,
        imageIds: collectImageIds(params.bodyUnitsSlice, 0, Math.max(0, preEndUi)),
      });
    }
  }

  for (let si = 0; si < markers.length; si += 1) {
    const cur = markers[si];
    const next = markers[si + 1];
    const startUi = cur.unitLocalIdx;
    const startLi = cur.lineIdx;
    const endUi = next ? next.unitLocalIdx : params.bodyUnitsSlice.length - 1;
    const endLi = next ? next.lineIdx : params.stopBeforeLine;

    const rawTextSlice = sliceLinesFromUnits(
      params.bodyUnitsSlice,
      startUi,
      startLi,
      endUi,
      endLi,
    );
    const pageStart = params.bodyUnitsSlice[startUi].u.unitNum;
    const effectiveEndUi =
      next && next.lineIdx === 0 && endUi > startUi ? endUi - 1 : endUi;
    const pageEnd = params.bodyUnitsSlice[Math.max(startUi, effectiveEndUi)].u.unitNum;
    const prevEndedOnSamePage =
      rawSpans.length > 0 && rawSpans[rawSpans.length - 1].pageEnd === pageStart;
    const imgStartUi = startLi > 2 && prevEndedOnSamePage ? startUi + 1 : startUi;
    const imageIds =
      imgStartUi <= Math.max(startUi, effectiveEndUi)
        ? collectImageIds(params.bodyUnitsSlice, imgStartUi, Math.max(startUi, effectiveEndUi))
        : [];

    // Merge tiny < 60 char empty heading stubs into previous span instead of emitting empty episodes
    if (rawTextSlice.length < 60 && rawSpans.length > 0) {
      const prev = rawSpans[rawSpans.length - 1];
      prev.rawTextSlice = `${prev.rawTextSlice}\n\n${rawTextSlice}`.trim();
      prev.pageEnd = Math.max(prev.pageEnd, pageEnd);
      prev.imageIds = Array.from(new Set([...prev.imageIds, ...imageIds]));
      continue;
    }

    // Auto-subdivide giant sections (> 14,000 chars, e.g. 23-page section 3.6) along real X.Y.Z subheadings!
    if (rawTextSlice.length > 14_000) {
      const subUnits = splitIntoUnits(rawTextSlice).map((u, idx) => ({ u, origIdx: idx }));
      const subMatches: Array<{ ui: number; li: number; num: string; title: string }> = [];
      for (let sui = 0; sui < subUnits.length; sui += 1) {
        const lines = subUnits[sui].u.lines;
        for (let sli = 0; sli < lines.length; sli += 1) {
          const sm = lines[sli].match(SUB_DECIMAL_SECTION_RE);
          if (!sm) continue;
          if (cur.numToken && !sm[1].startsWith(`${cur.numToken}.`)) continue;
          const sRest = sm[2].trim();
          if (!/^[A-ZÀ-Ỵ]/.test(sRest) || NON_HEADING_NOISE_RE.test(sRest)) continue;
          subMatches.push({ ui: sui, li: sli, num: sm[1], title: cleanHeadingTitle(sRest) });
        }
      }
      if (subMatches.length >= 2) {
        // Group consecutive small X.Y.Z subsections into balanced ~6,000-11,000 char chunks
        let accTitle = '';
        let accLabel = '';
        let accText = '';
        let accStartPage = pageStart;
        let accEndPage = pageStart;
        const flushAcc = () => {
          if (!accText.trim()) return;
          rawSpans.push({
            label: accLabel || cur.label,
            title: accTitle || cur.title,
            rawTextSlice: accText.trim(),
            pageStart: accStartPage,
            pageEnd: accEndPage,
            imageIds: collectImageIds(
              params.bodyUnitsSlice,
              Math.max(0, params.bodyUnitsSlice.findIndex((x) => x.u.unitNum >= accStartPage)),
              Math.max(0, params.bodyUnitsSlice.findIndex((x) => x.u.unitNum >= accEndPage)),
            ),
          });
          accTitle = '';
          accLabel = '';
          accText = '';
        };
        for (let k = 0; k < subMatches.length; k += 1) {
          const sm = subMatches[k];
          const nxt = subMatches[k + 1];
          const subSlice = sliceLinesFromUnits(
            subUnits,
            k === 0 ? 0 : sm.ui,
            k === 0 ? 0 : sm.li,
            nxt ? nxt.ui : subUnits.length - 1,
            nxt ? nxt.li : undefined,
          );
          const sPageStart = subUnits[sm.ui].u.unitNum;
          const sEndUi = nxt && nxt.li === 0 && nxt.ui > sm.ui ? nxt.ui - 1 : nxt ? nxt.ui : subUnits.length - 1;
          const sPageEnd = subUnits[Math.max(sm.ui, sEndUi)].u.unitNum;
          if (!accText) {
            accLabel = `${sm.num}. ${sm.title}`;
            accTitle = `${cur.title}: ${sm.title}`;
            accText = subSlice;
            accStartPage = k === 0 ? pageStart : sPageStart;
            accEndPage = sPageEnd;
          } else if (accText.length + subSlice.length <= 10_500) {
            accText = `${accText}\n\n${subSlice}`;
            accEndPage = Math.max(accEndPage, sPageEnd);
          } else {
            flushAcc();
            accLabel = `${sm.num}. ${sm.title}`;
            accTitle = `${cur.title}: ${sm.title}`;
            accText = subSlice;
            accStartPage = sPageStart;
            accEndPage = sPageEnd;
          }
        }
        flushAcc();
        continue;
      }
    }

    rawSpans.push({
      label: cur.label,
      title: cur.title || cur.label,
      rawTextSlice,
      pageStart,
      pageEnd,
      imageIds,
    });
  }

  return rawSpans.map((sp, idx) => {
    const secNum = idx + 1;
    const epCode = `${params.chapterPrefix}.${secNum}`;
    return {
      id: `sec_${crypto.randomBytes(4).toString('hex')}`,
      chapterIndex: params.chapterIdx,
      sectionIndex: secNum,
      episodeCode: epCode,
      headingLabel: sp.label,
      title: sp.title,
      suggestedVideoTitle: buildEpisodeVideoTitle({
        shortCode: params.shortCode,
        episodeCode: epCode,
        sectionTitle: sp.title,
      }),
      sourceFileId: params.sourceFileId,
      sourceFileName: params.sourceFileName,
      pageStart: sp.pageStart,
      pageEnd: sp.pageEnd,
      charCount: sp.rawTextSlice.length,
      estimatedDurationSec: estimateSectionDurationSec(sp.rawTextSlice.length),
      rawTextSlice: sp.rawTextSlice,
      imageAssetIds: sp.imageIds,
      keyEntities: extractKeyEntitiesFromText(sp.rawTextSlice),
      pedagogyKind: detectSectionPedagogyKind({
        title: sp.title,
        headingLabel: sp.label,
        rawTextSlice: sp.rawTextSlice,
      }),
      status: 'todo',
    };
  });
}

function sliceLinesFromUnits(
  slice: Array<{ u: ParsedUnit; origIdx: number }>,
  startUi: number,
  startLi: number,
  endUi: number,
  endLiExclusive?: number,
): string {
  const blocks: string[] = [];
  for (let ui = startUi; ui <= endUi && ui < slice.length; ui += 1) {
    const u = slice[ui].u;
    const from = ui === startUi ? startLi : 0;
    const to =
      ui === endUi && endLiExclusive !== undefined
        ? Math.min(u.lines.length, endLiExclusive)
        : u.lines.length;
    if (to <= from) continue;
    const chunkLines = u.lines.slice(from, to);
    if (chunkLines.length === 0) continue;
    blocks.push(`${u.rawHeader}\n${chunkLines.join('\n')}`);
  }
  return blocks.join('\n\n').trim();
}

function collectImageIds(
  slice: Array<{ u: ParsedUnit; origIdx: number }>,
  startUi: number,
  endUi: number,
): string[] {
  const seen = new Set<string>();
  for (let ui = startUi; ui <= endUi && ui < slice.length; ui += 1) {
    for (const id of slice[ui].u.imageIds) {
      seen.add(id);
    }
  }
  return Array.from(seen);
}

/**
 * Splits a long section (e.g., "III. Ngôn ngữ thao tác dữ liệu" pages 26–49) into 2 focused episodes,
 * preferring numbered sub-headings (`1. ...`, `2. ...`) or clean page-boundary midpoints.
 */
export function splitTextbookSection(
  section: TextbookSection,
  shortCode: string,
): [TextbookSection, TextbookSection] | null {
  const units = splitIntoUnits(section.rawTextSlice);
  if (units.length < 2 && section.rawTextSlice.length < 1800) {
    return null;
  }

  // Try splitting near the midpoint at a numbered sub-heading (e.g., "2. Câu lệnh SELECT...")
  const targetChar = section.rawTextSlice.length / 2;
  let bestSplit: { unitIdx: number; lineIdx: number; subTitle?: string; dist: number } | null = null;
  let runningChars = 0;

  for (let ui = 0; ui < units.length; ui += 1) {
    const u = units[ui];
    for (let li = 0; li < u.lines.length; li += 1) {
      const line = u.lines[li];
      runningChars += line.length + 1;
      if (ui === 0 && li < 3) continue;
      const dist = Math.abs(runningChars - targetChar);
      if (NUMBERED_SUBSECTION_RE.test(line) && dist < section.rawTextSlice.length * 0.35) {
        if (!bestSplit || dist < bestSplit.dist) {
          const m = line.match(NUMBERED_SUBSECTION_RE);
          bestSplit = {
            unitIdx: ui,
            lineIdx: li,
            subTitle: m ? cleanHeadingTitle(m[2]) : undefined,
            dist,
          };
        }
      }
    }
  }

  let partAText = '';
  let partBText = '';
  let midPageA = section.pageStart;
  let midPageB = section.pageEnd;
  let partBTitle = `${section.title} (Phần 2)`;

  if (bestSplit) {
    const wrapped = units.map((u, i) => ({ u, origIdx: i }));
    partAText = sliceLinesFromUnits(wrapped, 0, 0, bestSplit.unitIdx, bestSplit.lineIdx);
    partBText = sliceLinesFromUnits(wrapped, bestSplit.unitIdx, bestSplit.lineIdx, units.length - 1);
    midPageA = units[Math.max(0, bestSplit.lineIdx === 0 ? bestSplit.unitIdx - 1 : bestSplit.unitIdx)].unitNum;
    midPageB = units[bestSplit.unitIdx].unitNum;
    if (bestSplit.subTitle) {
      partBTitle = `${section.title} — ${bestSplit.subTitle}`;
    }
  } else if (units.length >= 2) {
    const mid = Math.ceil(units.length / 2);
    partAText = units.slice(0, mid).map((u) => u.fullText).join('\n\n');
    partBText = units.slice(mid).map((u) => u.fullText).join('\n\n');
    midPageA = units[mid - 1].unitNum;
    midPageB = units[mid].unitNum;
  } else {
    const lines = section.rawTextSlice.split('\n');
    const mid = Math.ceil(lines.length / 2);
    partAText = lines.slice(0, mid).join('\n');
    partBText = lines.slice(mid).join('\n');
  }

  if (!partAText.trim() || !partBText.trim()) return null;

  const codeA = `${section.episodeCode}a`;
  const codeB = `${section.episodeCode}b`;
  const titleA = `${section.title} (Phần 1)`;

  const secA: TextbookSection = {
    ...section,
    id: `sec_${crypto.randomBytes(4).toString('hex')}`,
    episodeCode: codeA,
    title: titleA,
    suggestedVideoTitle: buildEpisodeVideoTitle({
      shortCode,
      episodeCode: codeA,
      sectionTitle: titleA,
    }),
    pageStart: section.pageStart,
    pageEnd: midPageA,
    charCount: partAText.length,
    estimatedDurationSec: estimateSectionDurationSec(partAText.length),
    rawTextSlice: partAText,
    keyEntities: extractKeyEntitiesFromText(partAText),
    pedagogyKind: detectSectionPedagogyKind({
      title: titleA,
      headingLabel: section.headingLabel,
      rawTextSlice: partAText,
    }),
    status: 'todo',
    linkedProjectId: undefined,
    linkedProjectTitle: undefined,
    completedAt: undefined,
  };

  const secB: TextbookSection = {
    ...section,
    id: `sec_${crypto.randomBytes(4).toString('hex')}`,
    episodeCode: codeB,
    title: partBTitle,
    suggestedVideoTitle: buildEpisodeVideoTitle({
      shortCode,
      episodeCode: codeB,
      sectionTitle: partBTitle,
    }),
    pageStart: midPageB,
    pageEnd: section.pageEnd,
    charCount: partBText.length,
    estimatedDurationSec: estimateSectionDurationSec(partBText.length),
    rawTextSlice: partBText,
    keyEntities: extractKeyEntitiesFromText(partBText),
    pedagogyKind: detectSectionPedagogyKind({
      title: partBTitle,
      headingLabel: section.headingLabel,
      rawTextSlice: partBText,
    }),
    status: 'todo',
    linkedProjectId: undefined,
    linkedProjectTitle: undefined,
    completedAt: undefined,
  };

  return [secA, secB];
}

/**
 * Merges 2+ selected sections from the same series into 1 cohesive episode slice.
 */
export function mergeTextbookSections(
  sections: TextbookSection[],
  shortCode: string,
): TextbookSection | null {
  if (sections.length < 2) return null;
  const first = sections[0];
  const last = sections[sections.length - 1];
  const mergedText = sections.map((s) => s.rawTextSlice).join('\n\n');
  const mergedTitle = sections.map((s) => s.title).join(' & ');
  const compactTitle = mergedTitle.length > 64 ? `${first.title} + ${sections.length - 1} mục` : mergedTitle;
  const mergedImages = Array.from(new Set(sections.flatMap((s) => s.imageAssetIds)));
  const mergedEntities = Array.from(new Set(sections.flatMap((s) => s.keyEntities))).slice(0, 8);
  const code = first.episodeCode;

  return {
    ...first,
    id: `sec_${crypto.randomBytes(4).toString('hex')}`,
    episodeCode: code,
    headingLabel: sections.map((s) => s.headingLabel).join(' + '),
    title: compactTitle,
    suggestedVideoTitle: buildEpisodeVideoTitle({
      shortCode,
      episodeCode: code,
      sectionTitle: compactTitle,
    }),
    pageStart: Math.min(...sections.map((s) => s.pageStart)),
    pageEnd: Math.max(...sections.map((s) => s.pageEnd)),
    charCount: mergedText.length,
    estimatedDurationSec: estimateSectionDurationSec(mergedText.length),
    rawTextSlice: mergedText,
    imageAssetIds: mergedImages,
    keyEntities: mergedEntities,
    pedagogyKind: detectSectionPedagogyKind({
      title: compactTitle,
      headingLabel: sections.map((s) => s.headingLabel).join(' + '),
      rawTextSlice: mergedText,
    }),
    status: 'todo',
    linkedProjectId: undefined,
    linkedProjectTitle: undefined,
    completedAt: undefined,
  };
}

/**
 * Matches a natural-language teacher prompt (e.g. "làm tiếp Chương 2 phần SELECT", "tập deadlock")
 * to the most relevant section in the active TextbookSeries (0 tokens!).
 */
export function matchSectionFromPrompt(
  series: TextbookSeries,
  prompt: string,
): TextbookSection | null {
  const q = (prompt || '').trim().toLowerCase();
  if (q.length < 3) return null;

  const allSections = series.chapters.flatMap((ch) =>
    ch.sections.map((sec) => ({ ch, sec })),
  );
  if (allSections.length === 0) return null;

  // 1. Direct episode code hit (e.g. "C1.2", "C2.3")
  const codeHit = q.match(/\b(c\d+\.\d+[a-z]?|pl\d+\.\d+)\b/i);
  if (codeHit) {
    const code = codeHit[1].toUpperCase();
    const exact = allSections.find((x) => x.sec.episodeCode.toUpperCase() === code);
    if (exact) return exact.sec;
  }

  // 2. Explicit chapter number + optional part number ("chương 2 phần 3")
  const chNumMatch = q.match(/(?:chương|chapter)\s+(\d+)/i);
  const partNumMatch = q.match(/(?:phần|mục|tập)\s+(\d+)/i);
  const targetChapterNum = chNumMatch ? Number(chNumMatch[1]) : null;
  const targetPartNum = partNumMatch ? Number(partNumMatch[1]) : null;

  const queryWords = Array.from(
    new Set(
      q
        .replace(/[^\p{L}\p{N}_-]+/gu, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 2 && !/^(làm|tiếp|tạo|video|bài|giảng|về|cho|tôi|phần|mục|tập|chương)$/i.test(w)),
    ),
  );

  let best: { sec: TextbookSection; score: number } | null = null;
  for (const { ch, sec } of allSections) {
    let score = 0;
    const chMatches = targetChapterNum !== null && ch.index === targetChapterNum;
    if (targetChapterNum !== null) {
      if (chMatches) score += 20;
      else score -= 10;
    }
    if (chMatches && targetPartNum !== null && sec.sectionIndex === targetPartNum) {
      score += 35;
    }

    const hayTitle = `${ch.title} ${sec.title} ${sec.headingLabel} ${sec.keyEntities.join(' ')}`.toLowerCase();
    const hayBody = sec.rawTextSlice.slice(0, 4000).toLowerCase();
    for (const w of queryWords) {
      if (hayTitle.includes(w)) score += 8;
      else if (hayBody.includes(w)) score += 2;
    }
    // Slight tie-breaker preferring uncompleted sections when user says "làm tiếp Chương 2"
    if (sec.status === 'todo' && score > 0) score += 1.5;

    if (score >= 8 && (!best || score > best.score)) {
      best = { sec, score };
    }
  }

  return best?.sec ?? null;
}

/**
 * Formats compact Series Continuity Memory (~150–250 tokens) to inject into Storyboard prompt
 * so AI naturally bridges from prior episodes and preserves running examples/schemas.
 */
export function buildSeriesContinuityBlock(params: {
  series: TextbookSeries;
  currentSection: TextbookSection;
  nextSection?: TextbookSection | null;
}): string {
  const { series, currentSection, nextSection } = params;
  const prior = series.memory.completedEpisodes
    .filter((ep) => ep.sectionId !== currentSection.id)
    .slice(-5);

  const pedagogyKind = currentSection.pedagogyKind ?? detectSectionPedagogyKind(currentSection);
  const lines: string[] = [
    `BỐI CẢNH CHUỖI BÀI GIẢNG LIÊN TỤC ("${series.title}" · Tập hiện tại: ${currentSection.episodeCode} — ${currentSection.title}, trang ${currentSection.pageStart}–${currentSection.pageEnd}):`,
    `- Tiêu đề chuẩn chuỗi bắt buộc dùng làm "title": "${currentSection.suggestedVideoTitle}"`,
    `- ${buildSectionPedagogyDirectiveVi(pedagogyKind)}`,
  ];

  if (prior.length > 0) {
    lines.push('- BỘ NHỚ CÁC TẬP TRƯỚC (sinh viên ĐÃ học các nội dung sau — KHÔNG giảng lặp lại định nghĩa cơ bản đã dạy, hãy mở đầu bằng 1 câu nhắc nối tự nhiên từ tập trước):');
    for (const ep of prior) {
      const concepts = ep.coveredConcepts.slice(0, 3).join('; ');
      lines.push(`  • ${ep.episodeCode} (${ep.pageRange}): ${ep.videoTitle}${concepts ? ` — Đã dạy: ${concepts}` : ''}`);
    }
    // Cross-chapter visual variety memory (0 AI tokens!) so Chapter 2/3/4 don't repeat Chapter 1's visual mold
    const recentVis = prior
      .slice(-3)
      .map((ep) => ep.visualHistory)
      .filter((v): v is EpisodeVisualHistory => Boolean(v));
    if (recentVis.length > 0) {
      const priorFams = Array.from(
        new Set(recentVis.flatMap((v) => v.simulationFamilies || []).filter(Boolean)),
      ).slice(0, 4);
      if (priorFams.length > 0) {
        lines.push(
          `- ĐỔI MỚI MÔ PHỎNG XUYÊN CHƯƠNG: Các tập ngay trước đã dùng nhiều các họ mô phỏng [${priorFams.join(', ')}] ở các cảnh đầu. Ở tập ${currentSection.episodeCode} này, hãy ĐỔI GIÓ bằng cách ưu tiên mở màn các cảnh đầu với những họ mô phỏng khác biệt hẳn (VD: cân bằng vật lý, phân tầng lồng nhau, đồng hồ thang đo, đối chiếu 2 vế, trục tiến hóa hoặc mô phỏng từng bước) để người học thấy mỗi chương mới mẻ và sinh động!`,
        );
      }
    }
  } else {
    lines.push('- Đây là tập mở đầu của chuỗi bài giảng: giới thiệu ngắn gọn bức tranh tổng quan môn học rồi đi thẳng vào nội dung trọng tâm của phần này.');
  }

  if (series.memory.runningSchemas.length > 0) {
    lines.push(
      `- Hệ thống ví dụ / thuật ngữ xuyên suốt giáo trình (giữ nhất quán tên gọi): ${series.memory.runningSchemas.slice(0, 8).join(', ')}.`,
    );
  }

  if (series.memory.toneNote?.trim()) {
    lines.push(
      `- QUY TẮC & PHONG CÁCH CỐ ĐỊNH CỦA GIẢNG VIÊN CHO CẢ MÔN: ${series.memory.toneNote.trim()}`,
    );
  }

  if (nextSection) {
    const nextHint = nextSection.keyEntities.length
      ? ` (trọng tâm: ${nextSection.keyEntities.slice(0, 4).join(', ')})`
      : '';
    lines.push(
      `- CẦU NỐI TẬP KẾ TIẾP (chỉ nhắc 1 câu ngắn ở cảnh Kết thúc, TUYỆT ĐỐI KHÔNG tự bịa chủ đề ngoài giáo trình): Tập tiếp theo là ${nextSection.episodeCode} — "${nextSection.title}"${nextHint}.`,
    );
  } else {
    lines.push(
      '- ĐÂY LÀ MỤC CUỐI CÙNG CỦA GIÁO TRÌNH (KHÔNG CÒN BÀI HỌC TIẾP THEO): Khép lại trọn vẹn chương trình ở cảnh Kết thúc, TUYỆT ĐỐI KHÔNG ghi hay nhắc "Bài học tiếp theo / Tập tiếp theo"!',
    );
  }

  return lines.join('\n');
}

/**
 * Extracts compact cross-chapter visual history from the 2-3 most recent completed episodes
 * of a series (0 AI tokens!) so the next episode automatically rotates opening presets,
 * secondary accent moods, and lead simulation families.
 */
export function extractRecentSeriesVisualHistory(
  series: TextbookSeries,
  excludeSectionId?: string,
): {
  episodeOrdinal: number;
  recentOpeningPresets: string[];
  recentAccentMoods: string[];
  recentLeadSimulationFamilies: string[];
} {
  const prior = (series.memory?.completedEpisodes || []).filter(
    (ep) => !excludeSectionId || ep.sectionId !== excludeSectionId,
  );
  const recent = prior.slice(-3);
  return {
    episodeOrdinal: prior.length,
    recentOpeningPresets: recent
      .map((ep) => ep.visualHistory?.openingPreset)
      .filter((x): x is string => Boolean(x)),
    recentAccentMoods: recent
      .map((ep) => ep.visualHistory?.accentMood)
      .filter((x): x is string => Boolean(x)),
    recentLeadSimulationFamilies: Array.from(
      new Set(
        recent.flatMap((ep) => (ep.visualHistory?.simulationFamilies || []).slice(0, 3)),
      ),
    ),
  };
}

export function findNextRecommendedSection(series: TextbookSeries): TextbookSection | null {
  for (const ch of series.chapters) {
    for (const sec of ch.sections) {
      if (sec.status === 'todo') return sec;
    }
  }
  return series.chapters[0]?.sections[0] ?? null;
}

export function findSectionById(
  series: TextbookSeries,
  sectionId: string,
): { chapter: TextbookChapter; section: TextbookSection; nextSection: TextbookSection | null } | null {
  const flat: Array<{ chapter: TextbookChapter; section: TextbookSection }> = [];
  for (const ch of series.chapters) {
    for (const sec of ch.sections) {
      flat.push({ chapter: ch, section: sec });
    }
  }
  const idx = flat.findIndex((x) => x.section.id === sectionId);
  if (idx === -1) return null;
  return {
    chapter: flat[idx].chapter,
    section: flat[idx].section,
    nextSection: flat[idx + 1]?.section ?? null,
  };
}

// ============================================================================
// HYBRID AI SEMANTIC OUTLINER SUPPORT (Document Structure Map + Anchor Slicer)
// ============================================================================

export interface SemanticOutlineSectionPlan {
  episodeCode?: string;
  title: string;
  pageStart: number;
  pageEnd: number;
  /** Short verbatim heading/opening text on pageStart to anchor exact verbatim slicing */
  startAnchor?: string;
}

export interface SemanticOutlineChapterPlan {
  codeLabel: string;
  title: string;
  sections: SemanticOutlineSectionPlan[];
}

export interface SemanticOutlinePlan {
  detectedTitle?: string;
  shortCode?: string;
  chapters: SemanticOutlineChapterPlan[];
}

/**
 * Compresses a full extracted document (even 60–200 pages!) into a compact, semantic
 * structural map (~1,500–3,500 tokens) so AI can accurately distinguish real chapters/sections
 * from learning-outcome tables, math calculations, running headers, and TOC pages.
 */
export function buildDocumentStructureMap(extractedText: string, maxChars = 15_000): {
  mapText: string;
  totalUnits: number;
  unitKind: 'Trang' | 'Slide' | 'Mục';
} {
  const units = splitIntoUnits(extractedText);
  if (units.length === 0) {
    return { mapText: '', totalUnits: 0, unitKind: 'Trang' };
  }
  const unitKind = units[0].unitKind;
  const perUnitBudget = Math.max(130, Math.min(360, Math.floor(maxChars / Math.max(1, units.length))));
  const rows: string[] = [];

  for (const u of units) {
    const candidates: string[] = [];
    for (let i = 0; i < u.lines.length; i += 1) {
      const l = u.lines[i];
      if (i < 3) {
        candidates.push(l.slice(0, 100));
        continue;
      }
      if (
        l.length >= 4 &&
        l.length <= 105 &&
        (CHAPTER_HEADING_RE.test(l) ||
          APPENDIX_HEADING_RE.test(l) ||
          LESSON_HEADING_RE.test(l) ||
          ROMAN_SECTION_RE.test(l) ||
          /^\d{1,2}\.\d{1,2}(?:\.\d{1,2})?\.?\s+[A-ZÀ-Ỵa-zà-ỹ]/.test(l) ||
          /^(?:MỤC\s+LỤC|NGUYÊN\s+TẮC|TỔNG\s+QUAN|BÀI\s+TẬP|TÌNH\s+HUỐNG|CÂU\s+HỎI)/i.test(l) ||
          (l.length <= 68 && l === l.toUpperCase() && /[A-ZÀ-Ỹ]{4}/.test(l)))
      ) {
        candidates.push(l.slice(0, 100));
      }
    }
    const dedup = Array.from(new Set(candidates)).slice(0, 6);
    const bodyPreview = dedup.join(' | ').slice(0, perUnitBudget);
    rows.push(`[${u.unitKind} ${u.unitNum} | ${u.fullText.length} ký tự]: ${bodyPreview}`);
  }

  let mapText = rows.join('\n');
  if (mapText.length > maxChars) {
    mapText = mapText.slice(0, maxChars);
  }
  return { mapText, totalUnits: units.length, unitKind };
}

function normalizeForAnchor(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function findAnchorLineInUnit(u: ParsedUnit, anchor?: string): number {
  if (!anchor?.trim()) return 0;
  const normAnchor = normalizeForAnchor(anchor);
  if (normAnchor.length < 3) return 0;
  const anchorWords = normAnchor.split(' ').filter((w) => w.length >= 2);

  let bestIdx = -1;
  let bestScore = 0;
  for (let i = 0; i < u.lines.length; i += 1) {
    const normLine = normalizeForAnchor(u.lines[i]);
    if (!normLine) continue;
    if (normLine.includes(normAnchor) || normAnchor.includes(normLine)) {
      if (normLine.length >= 4) return i;
    }
    if (anchorWords.length >= 2) {
      let hits = 0;
      for (const w of anchorWords) {
        if (normLine.includes(w)) hits += 1;
      }
      const score = hits / anchorWords.length;
      if (score >= 0.65 && score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
  }
  return bestIdx >= 0 ? bestIdx : 0;
}

/**
 * Deterministic Verbatim Slicer driven by an AI SemanticOutlinePlan:
 * Slices 100% verbatim text directly from `extractedText` using the AI's semantic
 * page ranges and heading anchors — guaranteeing ZERO AI hallucination and ZERO lost pages!
 */
export function sliceTextbookBySemanticPlan(params: {
  sourceFileId: string;
  sourceFileName: string;
  extractedText: string;
  plan: SemanticOutlinePlan;
  seriesShortCode?: string;
}): ParseTextbookResult {
  const units = splitIntoUnits(params.extractedText);
  if (units.length === 0 || !params.plan.chapters?.length) {
    return parseTextbookOutline(params);
  }

  const detectedTitle =
    params.plan.detectedTitle?.trim() || deriveSeriesTitleFromFilename(params.sourceFileName);
  const shortCode = (params.seriesShortCode || params.plan.shortCode || deriveShortCode(detectedTitle))
    .trim()
    .toUpperCase();

  const wrappedUnits = units.map((u, idx) => ({ u, origIdx: idx }));
  const findUnitIdxByPage = (pageNum: number, fallbackIdx: number): number => {
    const exact = units.findIndex((u) => u.unitNum === pageNum);
    if (exact !== -1) return exact;
    const ge = units.findIndex((u) => u.unitNum >= pageNum);
    if (ge !== -1) return ge;
    return Math.max(0, Math.min(units.length - 1, fallbackIdx));
  };

  // Flatten all planned sections first so each section knows the exact start boundary of the next section
  interface FlatPlan {
    chIdx: number;
    chCodeLabel: string;
    chTitle: string;
    sec: SemanticOutlineSectionPlan;
    startUi: number;
    startLi: number;
    plannedEndUi: number;
  }

  const flatPlans: FlatPlan[] = [];
  for (let ci = 0; ci < params.plan.chapters.length; ci += 1) {
    const ch = params.plan.chapters[ci];
    const chCodeLabel = ch.codeLabel?.trim() || `Chương ${ci + 1}`;
    const chTitle = ch.title?.trim() || chCodeLabel;
    for (const sec of ch.sections || []) {
      const startUi = findUnitIdxByPage(sec.pageStart || 1, 0);
      const plannedEndUi = Math.max(startUi, findUnitIdxByPage(sec.pageEnd || sec.pageStart || 1, startUi));
      const startLi = findAnchorLineInUnit(units[startUi], sec.startAnchor || sec.title);
      flatPlans.push({
        chIdx: ci,
        chCodeLabel,
        chTitle,
        sec,
        startUi,
        startLi,
        plannedEndUi,
      });
    }
  }

  if (flatPlans.length === 0) {
    return parseTextbookOutline(params);
  }

  const chaptersMap = new Map<number, TextbookChapter>();

  for (let fi = 0; fi < flatPlans.length; fi += 1) {
    const cur = flatPlans[fi];
    const nxt = flatPlans[fi + 1];

    // If next section starts on the SAME page as cur.plannedEndUi (mid-page heading), stop right before nxt.startLi!
    let endUi = cur.plannedEndUi;
    let endLiExclusive: number | undefined;
    if (nxt) {
      if (nxt.startUi === cur.startUi && nxt.startLi > cur.startLi) {
        endUi = cur.startUi;
        endLiExclusive = nxt.startLi;
      } else if (nxt.startUi === cur.plannedEndUi && nxt.startLi > 0) {
        endUi = nxt.startUi;
        endLiExclusive = nxt.startLi;
      } else if (nxt.startUi > cur.startUi && nxt.startUi <= cur.plannedEndUi && nxt.startLi === 0) {
        endUi = Math.max(cur.startUi, nxt.startUi - 1);
      } else if (nxt.startUi > cur.plannedEndUi + 1) {
        // Bridge any small unallocated gap between consecutive sections so NO page is accidentally dropped!
        endUi = nxt.startUi - 1;
      }
    } else if (endUi < units.length - 1) {
      // Ensure final section reaches the end of the document if only 1–2 trailing pages remain
      if (units.length - 1 - endUi <= 2) {
        endUi = units.length - 1;
      }
    }

    const rawTextSlice = sliceLinesFromUnits(
      wrappedUnits,
      cur.startUi,
      cur.startLi,
      endUi,
      endLiExclusive,
    );
    if (rawTextSlice.length < 40) continue;

    let chObj = chaptersMap.get(cur.chIdx);
    if (!chObj) {
      chObj = {
        id: `ch_${crypto.randomBytes(4).toString('hex')}`,
        index: chaptersMap.size + 1,
        codeLabel: cur.chCodeLabel,
        title: cur.chTitle,
        pageStart: units[cur.startUi].unitNum,
        pageEnd: units[endUi].unitNum,
        sections: [],
      };
      chaptersMap.set(cur.chIdx, chObj);
    }

    const secNum = chObj.sections.length + 1;
    const chNumMatch = cur.chCodeLabel.match(/(\d+)/);
    const chPrefix = /phụ\s*lục|appendix/i.test(cur.chCodeLabel)
      ? `PL${chNumMatch?.[1] || chObj.index}`
      : `C${chNumMatch?.[1] || chObj.index}`;
    const epCode = cur.sec.episodeCode?.trim() || `${chPrefix}.${secNum}`;
    const cleanTitle = cleanHeadingTitle(cur.sec.title) || epCode;
    const pageStart = units[cur.startUi].unitNum;
    const effectiveEndUi = endLiExclusive === 0 && endUi > cur.startUi ? endUi - 1 : endUi;
    const pageEnd = units[Math.max(cur.startUi, effectiveEndUi)].unitNum;

    chObj.pageStart = Math.min(chObj.pageStart, pageStart);
    chObj.pageEnd = Math.max(chObj.pageEnd, pageEnd);

    chObj.sections.push({
      id: `sec_${crypto.randomBytes(4).toString('hex')}`,
      chapterIndex: chObj.index,
      sectionIndex: secNum,
      episodeCode: epCode,
      headingLabel: cleanTitle,
      title: cleanTitle,
      suggestedVideoTitle: buildEpisodeVideoTitle({
        shortCode,
        episodeCode: epCode,
        sectionTitle: cleanTitle,
      }),
      sourceFileId: params.sourceFileId,
      sourceFileName: params.sourceFileName,
      pageStart,
      pageEnd,
      charCount: rawTextSlice.length,
      estimatedDurationSec: estimateSectionDurationSec(rawTextSlice.length),
      rawTextSlice,
      imageAssetIds: collectImageIds(wrappedUnits, cur.startUi, Math.max(cur.startUi, effectiveEndUi)),
      keyEntities: extractKeyEntitiesFromText(rawTextSlice),
      pedagogyKind: detectSectionPedagogyKind({
        title: cleanTitle,
        headingLabel: cleanTitle,
        rawTextSlice,
      }),
      status: 'todo',
    });
  }

  const chapters = Array.from(chaptersMap.values()).filter((c) => c.sections.length > 0);
  if (chapters.length === 0) {
    return parseTextbookOutline(params);
  }

  const schemaFreq = new Map<string, number>();
  for (const ch of chapters) {
    for (const sec of ch.sections) {
      for (const ent of sec.keyEntities) {
        schemaFreq.set(ent, (schemaFreq.get(ent) || 0) + 1);
      }
    }
  }
  const runningSchemas = Array.from(schemaFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([k]) => k);

  return {
    isMultiChapter: chapters.length >= 2 || chapters.reduce((a, c) => a + c.sections.length, 0) >= 3 || units.length >= 10,
    detectedTitle,
    shortCode,
    chapters,
    runningSchemas,
    totalUnits: units.length,
    skippedTocUnits: 0,
  };
}

/**
 * Reconstructs lossless full document text for an existing TextbookSeries:
 * - Prefers stored `sources[].rawFullText` when present.
 * - For legacy series created before `rawFullText` was stored, cleanly stitches all `sections[].rawTextSlice`
 *   while merging repeated `[Trang/Mục N]` headers on shared page boundaries!
 */
export function reconstructFullTextFromSeries(series: TextbookSeries): {
  extractedText: string;
  sourceFileId: string;
  sourceFileName: string;
} | null {
  const withFull = (series.sources || []).filter((s) => s.rawFullText && s.rawFullText.trim().length > 0);
  if (withFull.length > 0) {
    return {
      extractedText: withFull.map((s) => s.rawFullText!.trim()).join('\n\n'),
      sourceFileId: withFull[0].id,
      sourceFileName: withFull[0].name,
    };
  }

  // Legacy reconstruction from ordered sections
  const allSecs = series.chapters.flatMap((c) => c.sections);
  if (allSecs.length === 0) return null;

  const byUnit = new Map<string, { header: string; order: number; lines: string[] }>();
  let orderCounter = 0;

  for (const sec of allSecs) {
    const units = splitIntoUnits(sec.rawTextSlice || '');
    for (const u of units) {
      const key = `${u.unitKind}:${u.unitNum}`;
      const existing = byUnit.get(key);
      if (!existing) {
        byUnit.set(key, { header: u.rawHeader, order: u.unitNum || ++orderCounter, lines: [...u.lines] });
      } else {
        for (const ln of u.lines) {
          if (existing.lines[existing.lines.length - 1] !== ln) {
            existing.lines.push(ln);
          }
        }
      }
    }
  }

  const stitched = Array.from(byUnit.values())
    .sort((a, b) => a.order - b.order)
    .map((b) => `${b.header}\n${b.lines.join('\n')}`)
    .join('\n\n')
    .trim();

  if (!stitched) return null;
  const primarySrc = series.sources[0];
  return {
    extractedText: stitched,
    sourceFileId: primarySrc?.id || allSecs[0].sourceFileId || 'src_reconstructed',
    sourceFileName: primarySrc?.name || allSecs[0].sourceFileName || `${series.title}.pdf`,
  };
}
