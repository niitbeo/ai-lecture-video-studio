import JSZip from 'jszip';
import { extractText, getDocumentProxy, getResolvedPDFJS } from 'unpdf';
import crypto from 'node:crypto';
import path from 'node:path';
import type { IngestedAsset } from '@/core/video-dsl';
import { delimitBareLatex } from '@/core/latex-delimit';
import {
  optimizeEmbeddedImageBuffer,
} from '@/server/local-doc-compressor';

function decodeXmlEntities(input: string): string {
  return input.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (entity, code: string) => {
    const named: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
    if (!code.startsWith('#')) return named[code.toLowerCase()] ?? entity;
    const point = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1));
    return point >= 0 && point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff) ? String.fromCodePoint(point) : entity;
  });
}

// Repetition is often teaching content (definitions, negations, units), not
// boilerplate. Retain it at ingestion; prompt budgeting may reject, never erase.
function preserveSourcePages(pages: string[]) {
  const chars = pages.reduce((sum, text) => sum + text.length, 0);
  return { cleanedPages: pages, originalChars: chars, finalChars: chars, savedPct: 0, removedLinesCount: 0 };
}

function xmlAttributes(tag: string): Record<string, string> {
  return Object.fromEntries(Array.from(tag.matchAll(/([\w:]+)\s*=\s*(["'])(.*?)\2/g), m => [m[1], decodeXmlEntities(m[3])]));
}

function stripXmlToLines(xml: string): string {
  const withBreaks = xml
    .replace(/<\/a:p>/g, '\n')
    .replace(/<\/w:p>/g, '\n')
    .replace(/<a:br\s*\/>/g, '\n')
    .replace(/<w:br\s*\/>/g, '\n');
  // Formatting may split a word into multiple runs. Tags are not whitespace.
  const text = decodeXmlEntities(withBreaks.replace(/<[^>]+>/g, ''));
  return text
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
}

function officeXmlToText(xml: string): string {
  // Flattening OMML loses division, exponent and matrix structure. Reject until
  // a faithful converter is available rather than sending a different formula.
  if (/<m:oMath\b|<m:oMathPara\b|<w:object\b|<c:chart\b/.test(xml)) {
    throw new Error('Word có công thức OMML/đối tượng nhúng chưa đọc đầy đủ. Hãy chuyển phần này sang văn bản công thức đã đối chiếu hoặc ảnh riêng; không tự bỏ nội dung.');
  }
  if (/<w:vMerge\b|<w:gridSpan\b|<a:tc\b[^>]*(?:gridSpan|rowSpan|hMerge|vMerge)=/.test(xml) || /<([wa]):tbl\b(?:(?!<\/[wa]:tbl>)[\s\S])*<[wa]:tbl\b/.test(xml)) {
    throw new Error('Học liệu có bảng gộp ô/lồng nhau chưa đọc đúng cấu trúc; hãy cung cấp bảng đã đối chiếu, không tự bỏ nội dung.');
  }
  const tables = xml.replace(/<[wa]:tbl\b[\s\S]*?<\/[wa]:tbl>/g, table => {
    const rows = Array.from(table.matchAll(/<[wa]:tr\b[\s\S]*?<\/[wa]:tr>/g), row => {
      const cells = Array.from(row[0].matchAll(/<[wa]:tc\b[\s\S]*?<\/[wa]:tc>/g), cell => stripXmlToLines(cell[0]).replace(/\n/g, ' / '));
      return cells.join(' | ');
    });
    // Keep extracted text escaped until the outer XML pass has decoded once.
    return '\n' + rows.join('\n').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;') + '\n';
  });
  return stripXmlToLines(tables.replace(/<w:tab\b[^>]*\/>/g, '\t'));
}

function guessImageMime(filename: string): string {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  return 'image/jpeg';
}

/**
 * Zero-token local Document Intelligence Ingestion for Teacher Materials:
 * - Images (PNG/JPG/WebP) -> compressed locally via sharp (<=800px JPEG) to slash Vision tokens
 * - Slides (.pptx) -> extracts every slide's text + Speaker Notes + embedded images (deduped & compressed!)
 * - PDF (.pdf) -> per-page structured text + boilerplate/header/footer stripping + embedded chart/figure extraction!
 * - Documents (.docx, .txt, .md) -> clean structured text + boilerplate stripping at 0 token cost
 */
export async function ingestUploadedFile(file: {
  name: string;
  mimeType: string;
  buffer: Buffer;
}): Promise<IngestedAsset[]> {
  const idBase = `asset_${crypto.randomBytes(5).toString('hex')}`;
  const lowerName = file.name.toLowerCase();
  const mime = file.mimeType || '';

  // 1. Standalone Image files (optimize locally with sharp when possible)
  if (mime.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(lowerName)) {
    const opt = await optimizeEmbeddedImageBuffer({
      buffer: file.buffer,
      maxDim: 1024,
      quality: 84,
      minDim: 32,
    });
    if (opt.status === 'ok') {
      return [
        {
          id: idBase,
          name: file.name,
          kind: 'image',
          mimeType: opt.image.mimeType,
          dataUrl: opt.image.dataUrl,
          width: opt.image.width,
          height: opt.image.height,
          sizeBytes: opt.image.sizeBytes,
          savedVisionPct: opt.image.savedPct,
        },
      ];
    }
    const resolvedMime = mime.startsWith('image/') ? mime : guessImageMime(lowerName);
    return [
      {
        id: idBase,
        name: file.name,
        kind: 'image',
        mimeType: resolvedMime,
        dataUrl: `data:${resolvedMime};base64,${file.buffer.toString('base64')}`,
        sizeBytes: file.buffer.byteLength,
      },
    ];
  }

  // 2. PowerPoint (.pptx) — Zero-token Slide Text + Speaker Notes + Deduplicated/Compressed Images
  if (lowerName.endsWith('.pptx') || mime.includes('presentationml')) {
    const zip = await JSZip.loadAsync(file.buffer);
    let slideFiles = Object.keys(zip.files)
      .filter((p) => /^ppt\/slides\/slide\d+\.xml$/i.test(p))
      .sort((a, b) => {
        const na = Number(a.match(/slide(\d+)/i)?.[1] ?? 0);
        const nb = Number(b.match(/slide(\d+)/i)?.[1] ?? 0);
        return na - nb;
      });
    // File numbering is not presentation order after slides have been moved.
    const presentation = zip.file('ppt/presentation.xml');
    if (presentation) {
      const relationships = zip.file('ppt/_rels/presentation.xml.rels');
      if (!relationships) throw new Error('PowerPoint thiếu quan hệ thứ tự slide; không thể đọc đúng thứ tự.');
      const targets = new Map(Array.from((await relationships.async('string')).matchAll(/<Relationship\b[^>]*>/g), m => {
        const attrs = xmlAttributes(m[0]);
        return [attrs.Id, attrs.TargetMode === 'External' ? '' : path.posix.normalize(path.posix.join('ppt', attrs.Target || ''))];
      }));
      slideFiles = Array.from((await presentation.async('string')).matchAll(/<p:sldId\b[^>]*>/g), m => targets.get(xmlAttributes(m[0])['r:id']) || '');
      if (!slideFiles.length || slideFiles.some(p => !zip.file(p) || !p.startsWith('ppt/slides/'))) throw new Error('PowerPoint có thứ tự slide không hợp lệ; hãy xuất lại tài liệu.');
    }

    const rawSlideBodies: string[] = [];
    const slideNotesList: string[] = [];
    const slideRelMedia: string[][] = [];
    const seenMediaPaths = new Set<string>();
    const orderedMediaCandidates: Array<{ mediaPath: string; slideNum: number }> = [];
    let speakerNotesCount = 0;

    for (let i = 0; i < slideFiles.length; i += 1) {
      const slidePath = slideFiles[i];
      const slideNum = i + 1;
      const xml = await zip.files[slidePath].async('string');
      if (/<m:oMath\b|<c:chart\b|<dgm:relIds\b|<p:oleObj\b/.test(xml)) throw new Error(`Slide ${slideNum} có công thức/biểu đồ/đối tượng chưa trích xuất đầy đủ; không tự bỏ nội dung.`);
      rawSlideBodies.push(officeXmlToText(xml));

      const relsPath = slidePath.replace('ppt/slides/', 'ppt/slides/_rels/') + '.rels';
      const relImages: string[] = [];
      let notesText = '';

      if (zip.files[relsPath]) {
        const relsXml = await zip.files[relsPath].async('string');
        for (const rel of relsXml.matchAll(/<Relationship\b[^>]*>/g)) {
          const a = xmlAttributes(rel[0]);
          if (a.Type?.endsWith('/image') && (a.TargetMode === 'External' || !/\.(png|jpe?g|webp|gif)$/i.test(a.Target || ''))) throw new Error(`Slide ${slideNum} có ảnh liên kết/định dạng chưa hỗ trợ; không tự bỏ nội dung.`);
        }

        // Extract linked embedded images in slide order
        const targetMatches = Array.from(
          relsXml.matchAll(/Target="\.\.\/media\/([^"]+\.(?:png|jpe?g|webp|gif))"/gi),
        );
        for (const m of targetMatches) {
          const mediaPath = `ppt/media/${m[1]}`;
          if (!zip.files[mediaPath]) throw new Error(`Slide ${slideNum} thiếu ảnh nguồn ${m[1]}; không tự bỏ nội dung.`);
          if (zip.files[mediaPath]) {
            relImages.push(mediaPath);
            if (!seenMediaPaths.has(mediaPath)) {
              seenMediaPaths.add(mediaPath);
              orderedMediaCandidates.push({ mediaPath, slideNum });
            }
          }
        }

        // Extract Speaker Notes (`../notesSlides/notesSlideN.xml`) — goldmine of lecturer explanations!
        const notesMatch = relsXml.match(/Target="\.\.\/notesSlides\/(notesSlide\d+\.xml)"/i);
        if (notesMatch) {
          const notesPath = `ppt/notesSlides/${notesMatch[1]}`;
          if (zip.files[notesPath]) {
            const notesXml = (await zip.files[notesPath].async('string')).replace(/<p:sp\b[\s\S]*?<\/p:sp>/g, shape => /<p:ph\b[^>]*\btype=["']sldNum["']/.test(shape) ? '' : shape);
            const cleanNotes = officeXmlToText(notesXml).trim();
            if (cleanNotes.length > 0) {
              notesText = cleanNotes;
              speakerNotesCount += 1;
            }
          }
        }
      }

      slideRelMedia.push(relImages);
      slideNotesList.push(notesText);
    }

    // Fallback: include any unreferenced ppt/media images
    for (const mPath of Object.keys(zip.files)) {
      if (
        /^ppt\/media\/.+\.(png|jpe?g|webp|gif)$/i.test(mPath) &&
        !seenMediaPaths.has(mPath)
      ) {
        seenMediaPaths.add(mPath);
        orderedMediaCandidates.push({ mediaPath: mPath, slideNum: 0 });
      }
    }

    // Clean repeated headers/footers across slides (0 tokens!)
    const stripped = preserveSourcePages(rawSlideBodies);

    // Preserve original media bytes, including tiny diagrams and images after
    // the former 16-image cap. Provider budgets reject excess input separately.
    const fingerprintToAssetId = new Map<string, string>();
    const mediaPathToAssetId = new Map<string, string>();
    const imageAssets: IngestedAsset[] = [];
    const droppedNoiseImages = 0;
    for (const cand of orderedMediaCandidates) {
      const imgBuf = await zip.files[cand.mediaPath].async('nodebuffer');
      const hash = crypto.createHash('sha256').update(imgBuf).digest('hex');
      const priorId = fingerprintToAssetId.get(hash);
      if (priorId) { mediaPathToAssetId.set(cand.mediaPath, priorId); continue; }
      const assetId = `${idBase}_img_${imageAssets.length + 1}`;
      const imgMime = guessImageMime(cand.mediaPath);
      mediaPathToAssetId.set(cand.mediaPath, assetId);
      fingerprintToAssetId.set(hash, assetId);
      imageAssets.push({id:assetId,name:`${file.name} — Slide ${cand.slideNum || '?'} (${cand.mediaPath})`,kind:'image',mimeType:imgMime,dataUrl:`data:${imgMime};base64,${imgBuf.toString('base64')}`,sizeBytes:imgBuf.byteLength});
    }

    const slideBlocks: string[] = [];
    for (let i = 0; i < slideFiles.length; i += 1) {
      const slideNum = i + 1;
      const body = stripped.cleanedPages[i] || '';
      const notes = slideNotesList[i] || '';
      const imgIds = Array.from(
        new Set(
          slideRelMedia[i]
            .map((mp) => mediaPathToAssetId.get(mp))
            .filter((x): x is string => Boolean(x)),
        ),
      );
      if (!body && !notes && imgIds.length === 0) continue;
      const imgHint = imgIds.length > 0 ? ` | Ảnh gốc: ${imgIds.join(', ')}` : '';
      const parts = [
        `[Slide ${slideNum}${imgHint}]`,
        body || '(Hình ảnh minh họa trong slide)',
        notes ? `Ghi chú giảng viên: ${notes}` : '',
      ].filter(Boolean);
      slideBlocks.push(parts.join('\n'));
    }

    const fullSlidesText = slideBlocks.join('\n\n');

    return [
      {
        id: `${idBase}_slides`,
        name: `${file.name} (${slideFiles.length} slides)`,
        kind: 'slide',
        mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        extractedText: fullSlidesText,
        sizeBytes: file.buffer.byteLength,
        compressionStats: {
          originalChars: stripped.originalChars,
          finalChars: stripped.finalChars,
          savedPct: stripped.savedPct,
          totalUnits: slideFiles.length,
          removedBoilerplateLines: stripped.removedLinesCount,
          extractedImages: imageAssets.length,
          droppedNoiseImages,
          speakerNotesCount,
        },
      },
      ...imageAssets,
    ];
  }

  // 3. Word Document (.docx) — Zero-token XML extraction + boilerplate cleaning
  if (lowerName.endsWith('.docx') || mime.includes('wordprocessingml')) {
    const zip = await JSZip.loadAsync(file.buffer);
    const docEntry = zip.files['word/document.xml'];
    if (!docEntry) throw new Error('Word thiếu word/document.xml; không thể đọc nội dung.');
    const documentXml = await docEntry.async('string');
    const images: IngestedAsset[] = [];
    const relEntry = zip.file('word/_rels/document.xml.rels');
    const rels = new Map(relEntry ? Array.from((await relEntry.async('string')).matchAll(/<Relationship\b[^>]*>/g), m => {
      const a = xmlAttributes(m[0]); return [a.Id, a] as const;
    }) : []);
    let markedXml = documentXml;
    for (const match of documentXml.matchAll(/<a:blip\b[^>]*>/g)) {
      const attrs = xmlAttributes(match[0]);
      const rel = rels.get(attrs['r:embed'] || attrs['r:link']);
      if (!rel || rel.TargetMode === 'External') throw new Error('Word có ảnh liên kết chưa đọc được; hãy nhúng ảnh vào tài liệu, không tự bỏ nội dung.');
      const mediaPath = path.posix.normalize(path.posix.join('word', rel.Target));
      const entry = mediaPath.startsWith('word/media/') ? zip.file(mediaPath) : null;
      if (!entry || !/\.(png|jpe?g|webp|gif)$/i.test(mediaPath)) throw new Error('Word có ảnh thiếu hoặc định dạng chưa hỗ trợ; không tự bỏ nội dung.');
      const bytes = await entry.async('nodebuffer');
      const id = `${idBase}_img_${images.length + 1}`;
      const imageMime = guessImageMime(mediaPath);
      images.push({id,name:`${file.name} — Ảnh ${images.length + 1}`,kind:'image',mimeType:imageMime,dataUrl:`data:${imageMime};base64,${bytes.toString('base64')}`,sizeBytes:bytes.length});
      markedXml = markedXml.replace(match[0], `[Ảnh gốc: ${id}]`);
    }
    const sections = [officeXmlToText(markedXml)];
    // Notes and headers can contain essential qualifications and sources.
    for (const name of Object.keys(zip.files).filter(n => /^word\/(?:footnotes|endnotes|header\d+|footer\d+)\.xml$/.test(n)).sort()) {
      const xml = await zip.files[name].async('string');
      if (/<a:blip\b|<v:imagedata\b/.test(xml)) throw new Error('Word có ảnh trong ghi chú/header/footer chưa đọc đầy đủ; không tự bỏ nội dung.');
      sections.push(`[${name}]\n${officeXmlToText(xml)}`);
    }
    if (/<v:imagedata\b/.test(documentXml)) throw new Error('Word có ảnh VML chưa đọc đầy đủ; không tự bỏ nội dung.');
    const rawExtracted = sections.join('\n\n');
    // Split into logical ~1,200-char sections for boilerplate cleaning & downstream BM25 ranking
    const rawLines = rawExtracted.split('\n').filter(Boolean);
    const pseudoPages: string[] = [];
    let buf: string[] = [];
    let len = 0;
    for (const ln of rawLines) {
      buf.push(ln);
      len += ln.length;
      if (len >= 1200) {
        pseudoPages.push(buf.join('\n'));
        buf = [];
        len = 0;
      }
    }
    if (buf.length > 0) pseudoPages.push(buf.join('\n'));

    const stripped = preserveSourcePages(pseudoPages);
    const formatted = stripped.cleanedPages
      .map((p, idx) => (p.trim() ? `[Mục ${idx + 1}]\n${delimitBareLatex(p.trim())}` : ''))
      .filter(Boolean)
      .join('\n\n');

    return [
      {
        id: idBase,
        name: file.name,
        kind: 'document',
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        extractedText: formatted,
        sizeBytes: file.buffer.byteLength,
        compressionStats: {
          originalChars: stripped.originalChars,
          finalChars: stripped.finalChars,
          savedPct: stripped.savedPct,
          totalUnits: pseudoPages.length,
          removedBoilerplateLines: stripped.removedLinesCount,
          extractedImages: images.length,
          droppedNoiseImages: 0,
        },
      },
      ...images,
    ];
  }

  // 4. PDF (.pdf) — Zero-token Per-Page Structured Text + Boilerplate Removal + Embedded Chart/Figure Extraction!
  if (lowerName.endsWith('.pdf') || mime === 'application/pdf') {
    const uint8 = new Uint8Array(file.buffer);
    const pdf = await getDocumentProxy(uint8);
    const result = await extractText(pdf, { mergePages: false });
    const rawPages = Array.isArray(result.text) ? result.text : [String(result.text ?? '')];
    const totalPages = result.totalPages ?? rawPages.length;

    // 4a. Strip repeated headers/footers/page numbers/References across all pages (0 tokens!)
    const stripped = preserveSourcePages(rawPages);

    // 4b. Locally extract embedded charts & figures straight from PDF pages using async pdf.js objs.get + sharp!
    const seenFingerprints = new Set<string>();
    const imageAssets: IngestedAsset[] = [];
    const pageToImgIds = new Map<number, string[]>();
    let droppedNoiseImages = 0;

    const { OPS } = await getResolvedPDFJS();
    const maxScanPages = Math.min(totalPages, 250);
    const MAX_PDF_IMAGES = 16;

    // Pass 1 (fast): scan ALL pages to collect image XObject refs so figures from late chapters are never missed
    const rawCandidates: Array<{ pageNum: number; key: string }> = [];
    for (let pageNum = 1; pageNum <= maxScanPages; pageNum += 1) {
      try {
        const page = await pdf.getPage(pageNum);
        const opList = await page.getOperatorList();
        const seenOnPage = new Set<string>();
        let pageCount = 0;
        for (let oi = 0; oi < opList.fnArray.length && pageCount < 3; oi += 1) {
          const fn = opList.fnArray[oi];
          if (fn === OPS.paintImageXObject || fn === OPS.paintImageXObjectRepeat) {
            const k = opList.argsArray[oi]?.[0];
            if (typeof k === 'string' && !seenOnPage.has(k)) {
              seenOnPage.add(k);
              rawCandidates.push({ pageNum, key: k });
              pageCount += 1;
            }
          }
        }
      } catch {
        // Non-fatal: some PDF pages may contain vector-only drawings or exotic XObjects
      }
    }

    // Evenly pick up to 36 candidates across the entire document (start -> middle -> end) before decoding
    const maxDecodeCandidates = 36;
    const sampledCandidates =
      rawCandidates.length <= maxDecodeCandidates
        ? rawCandidates
        : Array.from({ length: maxDecodeCandidates }, (_, idx) => {
            const pos = Math.round((idx * (rawCandidates.length - 1)) / (maxDecodeCandidates - 1));
            return rawCandidates[pos];
          });

    // Decode a spread across the document first, then use remaining candidates as fallbacks.
    const primary = sampledCandidates.length <= MAX_PDF_IMAGES ? sampledCandidates
      : Array.from({length:MAX_PDF_IMAGES}, (_, i) => sampledCandidates[Math.round(i * (sampledCandidates.length - 1) / (MAX_PDF_IMAGES - 1))]);
    const decodeCandidates = [...primary, ...sampledCandidates.filter(c => !primary.includes(c))];
    // Pass 2: decode & optimize evenly distributed candidates until MAX_PDF_IMAGES (16)
    const pageCache = new Map<number, Awaited<ReturnType<typeof pdf.getPage>>>();
    for (const cand of decodeCandidates) {
      if (imageAssets.length >= MAX_PDF_IMAGES) break;
      try {
        let page = pageCache.get(cand.pageNum);
        if (!page) {
          page = await pdf.getPage(cand.pageNum);
          pageCache.set(cand.pageNum, page);
        }
        const imgObj = await new Promise<{
          data?: Uint8Array | Uint8ClampedArray;
          width?: number;
          height?: number;
        } | null>((resolve) => {
          const timer = setTimeout(() => resolve(null), 1500);
          try {
            const store = cand.key.startsWith('g_') ? page.commonObjs : page.objs;
            store.get(cand.key, (val: unknown) => {
              clearTimeout(timer);
              resolve((val as { data?: Uint8Array | Uint8ClampedArray; width?: number; height?: number }) ?? null);
            });
          } catch {
            clearTimeout(timer);
            resolve(null);
          }
        });
        if (!imgObj?.data || !imgObj.width || !imgObj.height) continue;
        const rawCh = Math.round(imgObj.data.length / Math.max(1, imgObj.width * imgObj.height));
        if (rawCh !== 1 && rawCh !== 3 && rawCh !== 4) continue;

        const opt = await optimizeEmbeddedImageBuffer({
          raw: {
            data: imgObj.data,
            width: imgObj.width,
            height: imgObj.height,
            channels: rawCh as 1 | 3 | 4,
          },
          maxDim: 800,
          quality: 82,
          minDim: 160,
          seenFingerprints,
        });
        if (opt.status === 'ok') {
          const assetId = `${idBase}_img_${imageAssets.length + 1}`;
          imageAssets.push({
            id: assetId,
            name: `${file.name} — Trang ${cand.pageNum} (Hình ${imageAssets.length + 1})`,
            kind: 'image',
            mimeType: opt.image.mimeType,
            dataUrl: opt.image.dataUrl,
            width: opt.image.width,
            height: opt.image.height,
            sizeBytes: opt.image.sizeBytes,
            savedVisionPct: opt.image.savedPct,
          });
          const prev = pageToImgIds.get(cand.pageNum) ?? [];
          prev.push(assetId);
          pageToImgIds.set(cand.pageNum, prev);
        } else {
          droppedNoiseImages += 1;
        }
      } catch {
        // Non-fatal: skip corrupt XObject
      }
    }

    const structuredPages = stripped.cleanedPages
      .map((pText, idx) => {
        const pageNum = idx + 1;
        const imgIds = pageToImgIds.get(pageNum) ?? [];
        if (!pText.trim() && imgIds.length === 0) return '';
        const imgHint = imgIds.length > 0 ? ` | Ảnh gốc: ${imgIds.join(', ')}` : '';
        return `[Trang ${pageNum}${imgHint}]\n${pText.trim() ? delimitBareLatex(pText.trim()) : '(Hình ảnh / Biểu đồ trong trang PDF)'}`;
      })
      .filter(Boolean)
      .join('\n\n');

    // Strip NUL bytes (\u0000), PDF control chars (\x01-\x08, \x0B-\x1F, \x7F -> space), lone surrogates, & LibreTexts "PageIndex" boilerplate
    const safeStructuredPages = structuredPages
      .replace(/\u0000/g, '')
      .replace(/[\u0001-\u0008\u000B\u000C\u000E-\u001F\u007F]+/g, ' ')
      .replace(/[\uD800-\uDFFF]/g, '')
      .replace(/\bPageIndex\s*\(\s*(\d+)\s*\)/gi, '$1')
      .replace(/\bPageIndex\b/gi, '')
      .replace(/[ \t]{2,}/g, ' ');

    return [
      {
        id: idBase,
        name: `${file.name} (${totalPages} trang PDF)`,
        kind: 'document',
        mimeType: 'application/pdf',
        extractedText: safeStructuredPages,
        sourceCoverage: {
          totalPages,
          textPages: rawPages.flatMap((text, i) => text.trim().length >= 30 ? [i + 1] : []),
          unreadPages: Array.from({length: totalPages}, (_, i) => i + 1).filter(n => (rawPages[n - 1]?.trim().length ?? 0) < 30),
        },
        sizeBytes: file.buffer.byteLength,
        compressionStats: {
          originalChars: stripped.originalChars,
          finalChars: stripped.finalChars,
          savedPct: stripped.savedPct,
          totalUnits: totalPages,
          removedBoilerplateLines: stripped.removedLinesCount,
          extractedImages: imageAssets.length,
          droppedNoiseImages,
        },
      },
      ...imageAssets,
    ];
  }

  // 5. Real Tabular Datasets (.csv, .tsv, .xlsx) — Zero-token exact number preservation for Truth-First Charts & Tables
  if (
    lowerName.endsWith('.csv') ||
    lowerName.endsWith('.tsv') ||
    mime === 'text/csv' ||
    mime === 'text/tab-separated-values'
  ) {
    const rawText = file.buffer.toString('utf8').replace(/^\uFEFF/, '').trim();
    if (!rawText) throw new Error(`Tệp bảng dữ liệu "${file.name}" đang trống.`);
    const delimiter = lowerName.endsWith('.tsv') || mime === 'text/tab-separated-values'
      ? '\t'
      : detectCsvDelimiter(rawText);
    const rows = parseDelimitedTable(rawText, delimiter);
    if (rows.length === 0) throw new Error(`Không đọc được dòng dữ liệu nào từ "${file.name}".`);
    const tableBlock = formatVerifiedTableBlock(file.name, rows);
    return [
      {
        id: idBase,
        name: `${file.name} (Bảng dữ liệu thật · ${Math.max(0, rows.length - 1)} dòng)`,
        kind: 'document',
        mimeType: lowerName.endsWith('.tsv') ? 'text/tab-separated-values' : 'text/csv',
        extractedText: tableBlock,
        sizeBytes: file.buffer.byteLength,
      },
    ];
  }

  if (lowerName.endsWith('.xlsx') || mime.includes('spreadsheetml')) {
    const sheets = await parseXlsxWorkbook(file.buffer);
    if (sheets.length === 0) {
      throw new Error(`Tệp Excel "${file.name}" không chứa trang tính có dữ liệu.`);
    }
    const totalDataRows = sheets.reduce((sum, s) => sum + Math.max(0, s.rows.length - 1), 0);
    const extractedText = sheets
      .map((s) => formatVerifiedTableBlock(`${file.name} — Sheet "${s.name}"`, s.rows))
      .join('\n\n');
    return [
      {
        id: idBase,
        name: `${file.name} (Excel dữ liệu thật · ${sheets.length} sheet · ${totalDataRows} dòng)`,
        kind: 'document',
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        extractedText,
        sizeBytes: file.buffer.byteLength,
      },
    ];
  }

  // 6. Plain text / Markdown
  const plainText = delimitBareLatex(file.buffer.toString('utf8').trim());
  return [
    {
      id: idBase,
      name: file.name,
      kind: 'document',
      mimeType: mime || 'text/plain',
      extractedText: plainText,
      sizeBytes: file.buffer.byteLength,
    },
  ];
}

function detectCsvDelimiter(raw: string): string {
  const firstLine = raw.split(/\r?\n/).find((l) => l.trim().length > 0) ?? '';
  const commas = (firstLine.match(/,/g) || []).length;
  const semis = (firstLine.match(/;/g) || []).length;
  const tabs = (firstLine.match(/\t/g) || []).length;
  if (tabs >= commas && tabs >= semis && tabs > 0) return '\t';
  if (semis > commas) return ';';
  return ',';
}

function parseDelimitedTable(raw: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (inQuotes) {
      if (ch === '"' && raw[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && raw[i + 1] === '\n') i += 1;
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);
  return rows;
}

function excelColLettersToIndex(ref: string): number {
  const letters = ref.match(/^([A-Z]+)/i)?.[1]?.toUpperCase() ?? '';
  let idx = 0;
  for (let i = 0; i < letters.length; i += 1) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, idx - 1);
}

async function parseXlsxWorkbook(buffer: Buffer): Promise<Array<{ name: string; rows: string[][] }>> {
  const zip = await JSZip.loadAsync(buffer);
  const sharedStrings: string[] = [];
  const ssFile = zip.file('xl/sharedStrings.xml');
  if (ssFile) {
    const ssXml = await ssFile.async('string');
    for (const si of ssXml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)) {
      const textParts = Array.from(si[1].matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g), (m) => decodeXmlEntities(m[1]));
      sharedStrings.push(textParts.join('').trim());
    }
  }

  const sheetSpecs: Array<{ name: string; path: string }> = [];
  const wbFile = zip.file('xl/workbook.xml');
  const relsFile = zip.file('xl/_rels/workbook.xml.rels');
  if (wbFile && relsFile) {
    const relMap = new Map<string, string>();
    const relsXml = await relsFile.async('string');
    for (const rel of relsXml.matchAll(/<Relationship\b[^>]*>/g)) {
      const attrs = xmlAttributes(rel[0]);
      if (attrs.Id && attrs.Target) {
        const target = attrs.Target.startsWith('/')
          ? attrs.Target.replace(/^\/+/, '')
          : path.posix.normalize(path.posix.join('xl', attrs.Target));
        relMap.set(attrs.Id, target);
      }
    }
    const wbXml = await wbFile.async('string');
    for (const sh of wbXml.matchAll(/<sheet\b[^>]*>/g)) {
      const attrs = xmlAttributes(sh[0]);
      const target = relMap.get(attrs['r:id'] || '');
      if (target && zip.file(target)) {
        sheetSpecs.push({ name: attrs.name || `Sheet ${sheetSpecs.length + 1}`, path: target });
      }
    }
  }
  if (sheetSpecs.length === 0) {
    const fallbackPaths = Object.keys(zip.files)
      .filter((p) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(p))
      .sort();
    fallbackPaths.forEach((p, idx) => sheetSpecs.push({ name: `Sheet ${idx + 1}`, path: p }));
  }

  const out: Array<{ name: string; rows: string[][] }> = [];
  for (const spec of sheetSpecs) {
    const xml = await zip.file(spec.path)!.async('string');
    const rows: string[][] = [];
    for (const rowMatch of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
      const cells: string[] = [];
      for (const cellMatch of rowMatch[1].matchAll(/<c\b([^>]*)>([\s\S]*?)<\/c>/g)) {
        const attrs = xmlAttributes(`<c ${cellMatch[1]}>`);
        const body = cellMatch[2];
        const colIdx = attrs.r ? excelColLettersToIndex(attrs.r) : cells.length;
        const t = attrs.t || '';
        const vMatch = body.match(/<v\b[^>]*>([\s\S]*?)<\/v>/);
        const fMatch = body.match(/<f\b[^>]*>([\s\S]*?)<\/f>/);
        let val = '';
        if (t === 's' && vMatch) {
          val = sharedStrings[Number(vMatch[1])] ?? '';
        } else if (t === 'inlineStr') {
          val = Array.from(body.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g), (m) => decodeXmlEntities(m[1]))
            .join('')
            .trim();
        } else if (t === 'b' && vMatch) {
          val = vMatch[1] === '1' ? 'TRUE' : 'FALSE';
        } else if (vMatch) {
          val = decodeXmlEntities(vMatch[1]).trim();
        } else if (fMatch) {
          val = `=${decodeXmlEntities(fMatch[1]).trim()}`;
        }
        while (cells.length < colIdx) cells.push('');
        cells[colIdx] = val;
      }
      if (cells.some((c) => c.trim().length > 0)) rows.push(cells);
    }
    if (rows.length > 0) out.push({ name: spec.name, rows });
  }
  return out;
}

function parseLocalizedNumber(raw: string): number | null {
  const s = raw.replace(/[₫$€£¥%\s]/g, '').trim();
  if (!s || !/^-?\d[\d.,]*$/.test(s)) return null;
  if (/^-?\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(s)) {
    const n = Number(s.replace(/\./g, '').replace(',', '.'));
    return Number.isFinite(n) ? n : null;
  }
  if (/^-?\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(s)) {
    const n = Number(s.replace(/,/g, ''));
    return Number.isFinite(n) ? n : null;
  }
  if (/^-?\d+,\d+$/.test(s)) {
    const n = Number(s.replace(',', '.'));
    return Number.isFinite(n) ? n : null;
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function formatVerifiedTableBlock(label: string, rows: string[][]): string {
  const colCount = Math.max(...rows.map((r) => r.length));
  const header = Array.from({ length: colCount }, (_, i) => (rows[0]?.[i] || `Cột ${i + 1}`).replace(/\|/g, '/'));
  const dataRows = rows.slice(1);
  const lines: string[] = [
    `[Mục 1 | Bảng dữ liệu thật: ${label} (${dataRows.length} dòng × ${colCount} cột)]`,
    'QUY TẮC SỐ LIỆU THẬT: Dùng chính xác 100% số liệu trong bảng dưới đây cho biểu đồ/mô phỏng, không làm tròn sai hoặc tự thêm dòng ngoài bảng.',
    `| ${header.join(' | ')} |`,
    `| ${header.map(() => '---').join(' | ')} |`,
  ];
  for (const r of dataRows) {
    const padded = Array.from({ length: colCount }, (_, i) => (r[i] ?? '').replace(/\|/g, '/'));
    lines.push(`| ${padded.join(' | ')} |`);
  }

  // Exact deterministic numeric column summaries (0 hallucination!)
  const summaries: string[] = [];
  for (let c = 0; c < colCount; c += 1) {
    const vals = dataRows.map((r) => parseLocalizedNumber(r[c] ?? '')).filter((n): n is number => n !== null);
    if (vals.length >= 2 && vals.length >= dataRows.length * 0.6) {
      const sum = vals.reduce((a, b) => a + b, 0);
      const min = Math.min(...vals);
      const max = Math.max(...vals);
      const avg = sum / vals.length;
      const fmt = (n: number) => (Number.isInteger(n) ? String(n) : Number(n.toFixed(2)).toString());
      summaries.push(`${header[c]}: Tổng=${fmt(sum)}, TB=${fmt(avg)}, Min=${fmt(min)}, Max=${fmt(max)}`);
    }
  }
  if (summaries.length > 0) {
    lines.push(`Thống kê chính xác theo cột (tính tự động): ${summaries.join(' ; ')}`);
  }
  return lines.join('\n');
}
