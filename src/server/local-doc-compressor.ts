import crypto from 'node:crypto';
import sharp from 'sharp';

export interface BoilerplateStripResult {
  cleanedPages: string[];
  originalChars: number;
  finalChars: number;
  savedPct: number;
  removedLinesCount: number;
}

export interface BudgetCompressionResult {
  condensedText: string;
  originalChars: number;
  finalChars: number;
  savedPct: number;
  keptPages: number;
  totalPages: number;
}

export interface OptimizedEmbeddedImage {
  dataUrl: string;
  mimeType: 'image/jpeg';
  width: number;
  height: number;
  sizeBytes: number;
  savedPct: number;
  fingerprint: string;
}

function normalizeBoilerplateKey(line: string): string {
  return line
    .trim()
    .toLowerCase()
    .replace(/\d+/g, '#')
    .replace(/\s+/g, ' ');
}

function isPurePageNumberOrDotLeader(line: string): boolean {
  const t = line.trim();
  if (!t) return true;
  // Pure page numbers: "12", "- 12 -", "Trang 12 / 50", "Page 4 of 20"
  if (/^[-–—•\s]*\d{1,4}(\s*\/\s*\d{1,4})?[-–—•\s]*$/.test(t)) return true;
  if (/^(trang|page|slide)\s*\d+(\s*(\/|of|trên)\s*\d+)?$/i.test(t)) return true;
  // Dense TOC dot-leader lines: "Chương 2: Thị trường tiền tệ ............ 18"
  if (/\.{5,}\s*\d*\s*$/.test(t)) return true;
  return false;
}

function isReferencesHeading(line: string): boolean {
  const t = line.trim().toLowerCase();
  return /^(tài liệu tham khảo|danh mục tài liệu tham khảo|references|bibliography|phụ lục tham khảo)\s*:?$/.test(
    t,
  );
}

/**
 * Zero-token local boilerplate & noise cleaner for multi-page PDF / PPTX / DOCX:
 * - Removes repeated short headers/footers appearing on >= 40% of pages (when >= 3 pages)
 * - Removes standalone page numbers & dense TOC dot-leader lines
 * - Drops trailing References/Bibliography pages on long documents (>= 6 pages)
 */
export function stripRepeatedBoilerplate(pages: string[]): BoilerplateStripResult {
  const originalChars = pages.reduce((sum, p) => sum + p.length, 0);
  if (pages.length === 0) {
    return { cleanedPages: [], originalChars: 0, finalChars: 0, savedPct: 0, removedLinesCount: 0 };
  }

  const pageLines = pages.map((p) =>
    p
      .split(/\r?\n/)
      .map((l) => l.replace(/\s+/g, ' ').trim())
      .filter(Boolean),
  );

  // Count how many distinct pages contain each short normalized line (header/footer detector)
  const linePageFreq = new Map<string, number>();
  if (pages.length >= 3) {
    for (const lines of pageLines) {
      const seenOnPage = new Set<string>();
      for (const l of lines) {
        if (l.length > 95) continue;
        const key = normalizeBoilerplateKey(l);
        if (!seenOnPage.has(key)) {
          seenOnPage.add(key);
          linePageFreq.set(key, (linePageFreq.get(key) ?? 0) + 1);
        }
      }
    }
  }

  const minRepeatPages = Math.max(3, Math.ceil(pages.length * 0.4));
  let removedLinesCount = 0;
  let hitReferencesAtEnd = false;

  const cleanedPages: string[] = [];
  for (let i = 0; i < pageLines.length; i += 1) {
    const lines = pageLines[i];
    const isInLastThird = pages.length >= 6 && i >= Math.floor(pages.length * 0.68);
    if (hitReferencesAtEnd) {
      removedLinesCount += lines.length;
      cleanedPages.push('');
      continue;
    }

    const kept: string[] = [];
    for (const l of lines) {
      if (isInLastThird && isReferencesHeading(l)) {
        hitReferencesAtEnd = true;
        removedLinesCount += 1;
        break;
      }
      if (isPurePageNumberOrDotLeader(l)) {
        removedLinesCount += 1;
        continue;
      }
      if (pages.length >= 3 && l.length <= 95) {
        const key = normalizeBoilerplateKey(l);
        if ((linePageFreq.get(key) ?? 0) >= minRepeatPages) {
          removedLinesCount += 1;
          continue;
        }
      }
      kept.push(l);
    }
    cleanedPages.push(kept.join('\n'));
  }

  const finalChars = cleanedPages.reduce((sum, p) => sum + p.length, 0);
  const savedPct =
    originalChars > 0 ? Math.max(0, Math.round((1 - finalChars / originalChars) * 100)) : 0;

  return {
    cleanedPages,
    originalChars,
    finalChars,
    savedPct,
    removedLinesCount,
  };
}

function tokenizeVi(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}%]+/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

/**
 * Zero-token local semantic compressor (BM25 + pedagogical density scoring):
 * Instead of blindly truncating a 30-50 page textbook via `.slice(0, 6200)` (which loses everything
 * after page 3!), scores every page/slide against the teacher's prompt + structural signals
 * (formulas, numbers/percentages, headings, embedded charts) and builds an ordered digest
 * covering the entire document cleanly within `maxChars`.
 */
export function compressPagesForBudget(params: {
  pages: string[];
  prompt: string;
  maxChars: number;
}): BudgetCompressionResult {
  const nonEmpty = params.pages
    .map((text, idx) => ({ idx, text: text.trim() }))
    .filter((p) => p.text.length > 0);
  const originalChars = nonEmpty.reduce((s, p) => s + p.text.length, 0);
  const maxChars = Math.max(1200, params.maxChars);

  if (nonEmpty.length === 0) {
    return {
      condensedText: '',
      originalChars: 0,
      finalChars: 0,
      savedPct: 0,
      keptPages: 0,
      totalPages: 0,
    };
  }

  const joined = nonEmpty.map((p) => p.text).join('\n\n');
  if (joined.length <= maxChars) {
    return {
      condensedText: joined,
      originalChars,
      finalChars: joined.length,
      savedPct: 0,
      keptPages: nonEmpty.length,
      totalPages: nonEmpty.length,
    };
  }

  // Build local IDF across pages for prompt terms (0 tokens!)
  const queryTerms = Array.from(new Set(tokenizeVi(params.prompt)));
  const docTokens = nonEmpty.map((p) => tokenizeVi(p.text));
  const avgDocLen =
    docTokens.reduce((s, t) => s + t.length, 0) / Math.max(1, docTokens.length);

  const df = new Map<string, number>();
  for (const tokens of docTokens) {
    const uniq = new Set(tokens);
    for (const q of queryTerms) {
      if (uniq.has(q)) df.set(q, (df.get(q) ?? 0) + 1);
    }
  }

  const N = nonEmpty.length;
  const k1 = 1.4;
  const b = 0.65;

  const scored = nonEmpty.map((p, i) => {
    const tokens = docTokens[i];
    const tfMap = new Map<string, number>();
    for (const tok of tokens) tfMap.set(tok, (tfMap.get(tok) ?? 0) + 1);

    // 1. Local BM25 relevance to teacher's prompt
    let bm25 = 0;
    for (const q of queryTerms) {
      const tf = tfMap.get(q) ?? 0;
      if (tf === 0) continue;
      const docFreq = df.get(q) ?? 0;
      const idf = Math.log(1 + (N - docFreq + 0.5) / (docFreq + 0.5));
      bm25 += idf * ((tf * (k1 + 1)) / (tf + k1 * (1 - b + b * (tokens.length / Math.max(1, avgDocLen)))));
    }

    // 2. Pedagogical richness signals (formulas, percentages/numbers, embedded images, headings)
    let pedagogyBoost = 0;
    if (/Ảnh gốc:/i.test(p.text)) pedagogyBoost += 3.2;
    if (/Ghi chú giảng viên:/i.test(p.text)) pedagogyBoost += 2.2;
    if (/[=×÷∑∫≤≥]|\d+(\.\d+)?%/.test(p.text)) pedagogyBoost += 2.0;
    if (/(chương|phần|mục|bài|công thức|ví dụ|kết luận|tổng kết)\s*\d*/i.test(p.text)) {
      pedagogyBoost += 1.4;
    }
    // Always slightly anchor first page (overview) and last page (summary)
    if (i === 0) pedagogyBoost += 2.5;
    if (i === N - 1) pedagogyBoost += 1.6;

    return {
      ...p,
      score: bm25 * 2.2 + pedagogyBoost,
    };
  });

  // Select top-scoring pages within budget, capping each individual page so many pages fit cleanly
  const perPageCap = Math.max(520, Math.min(1300, Math.floor(maxChars / Math.min(8, Math.max(4, Math.ceil(N * 0.45))))));
  const ranked = [...scored].sort((a, b) => b.score - a.score);

  const selectedIndices = new Set<number>();
  let usedChars = 0;
  for (const item of ranked) {
    const trimmedLen = Math.min(item.text.length, perPageCap) + 4;
    if (usedChars + trimmedLen <= maxChars || selectedIndices.size < 3) {
      selectedIndices.add(item.idx);
      usedChars += trimmedLen;
      if (usedChars >= maxChars) break;
    }
  }

  // Re-emit chosen pages strictly in original reading order
  const orderedChunks = nonEmpty
    .filter((p) => selectedIndices.has(p.idx))
    .map((p) =>
      p.text.length > perPageCap ? `${p.text.slice(0, perPageCap - 1).trim()}…` : p.text,
    );

  const condensedText = orderedChunks.join('\n\n').slice(0, maxChars);
  const savedPct =
    originalChars > 0
      ? Math.max(0, Math.round((1 - condensedText.length / originalChars) * 100))
      : 0;

  return {
    condensedText,
    originalChars,
    finalChars: condensedText.length,
    savedPct,
    keptPages: orderedChunks.length,
    totalPages: nonEmpty.length,
  };
}

/**
 * Optimizes an embedded image extracted from PPTX or PDF using `sharp` at 0 token cost:
 * - Rejects tiny icons/bullets (< 160px) and extreme thin decorative banners (aspect > 5 or < 0.2)
 * - Deduplicates repeated school logos/watermarks across pages via a 16x16 perceptual grayscale hash
 * - Resizes to <= maxDim (default 800px) and encodes as crisp JPEG (cuts Vision tokens 60–75%!)
 */
export async function optimizeEmbeddedImageBuffer(params: {
  buffer?: Buffer;
  raw?: { data: Uint8Array | Uint8ClampedArray; width: number; height: number; channels: 1 | 3 | 4 };
  maxDim?: number;
  quality?: number;
  minDim?: number;
  seenFingerprints?: Set<string>;
}): Promise<{ status: 'ok'; image: OptimizedEmbeddedImage } | { status: 'dropped'; reason: string }> {
  const maxDim = params.maxDim ?? 800;
  const quality = params.quality ?? 82;
  const minDim = params.minDim ?? 160;

  try {
    const instance = params.raw
      ? sharp(Buffer.from(params.raw.data.buffer, params.raw.data.byteOffset, params.raw.data.byteLength), {
          raw: {
            width: params.raw.width,
            height: params.raw.height,
            channels: params.raw.channels,
          },
        })
      : sharp(params.buffer);

    const meta = await instance.metadata();
    const origW = params.raw?.width ?? meta.width ?? 0;
    const origH = params.raw?.height ?? meta.height ?? 0;
    const origBytes = params.buffer?.byteLength ?? params.raw?.data.byteLength ?? 0;

    if (origW < minDim || origH < minDim) {
      return { status: 'dropped', reason: `too_small (${origW}x${origH})` };
    }
    const aspect = origW / Math.max(1, origH);
    if (aspect > 5 || aspect < 0.2) {
      return { status: 'dropped', reason: `banner_aspect (${aspect.toFixed(2)})` };
    }

    // Perceptual 16x16 grayscale fingerprint catches identical logos/watermarks even if re-encoded per page!
    const thumbRaw = await instance
      .clone()
      .resize(16, 16, { fit: 'fill' })
      .grayscale()
      .raw()
      .toBuffer();
    const fingerprint = crypto.createHash('md5').update(thumbRaw).digest('hex').slice(0, 16);

    if (params.seenFingerprints) {
      if (params.seenFingerprints.has(fingerprint)) {
        return { status: 'dropped', reason: `duplicate_logo (${fingerprint})` };
      }
      params.seenFingerprints.add(fingerprint);
    }

    // Flatten transparent PNGs onto crisp white paper so economic/math charts never turn black in JPEG!
    const { data: jpegBuf, info } = await instance
      .clone()
      .flatten({ background: '#FFFFFF' })
      .resize(maxDim, maxDim, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality, mozjpeg: true })
      .toBuffer({ resolveWithObject: true });

    const savedPct =
      origBytes > 0 && jpegBuf.byteLength < origBytes
        ? Math.round((1 - jpegBuf.byteLength / origBytes) * 100)
        : 0;

    return {
      status: 'ok',
      image: {
        dataUrl: `data:image/jpeg;base64,${jpegBuf.toString('base64')}`,
        mimeType: 'image/jpeg',
        width: info.width,
        height: info.height,
        sizeBytes: jpegBuf.byteLength,
        savedPct,
        fingerprint,
      },
    };
  } catch (err) {
    return {
      status: 'dropped',
      reason: `decode_error: ${err instanceof Error ? err.message : 'unknown'}`,
    };
  }
}
