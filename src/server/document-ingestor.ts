import JSZip from 'jszip';
import { extractText, getDocumentProxy, getResolvedPDFJS } from 'unpdf';
import crypto from 'node:crypto';
import type { IngestedAsset } from '@/core/video-dsl';
import {
  optimizeEmbeddedImageBuffer,
  stripRepeatedBoilerplate,
} from '@/server/local-doc-compressor';

function decodeXmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

function stripXmlToLines(xml: string): string {
  const withBreaks = xml
    .replace(/<\/a:p>/g, '\n')
    .replace(/<\/w:p>/g, '\n')
    .replace(/<a:br\s*\/>/g, '\n')
    .replace(/<w:br\s*\/>/g, '\n');
  const text = decodeXmlEntities(withBreaks.replace(/<[^>]+>/g, ' '));
  return text
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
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
    const slideFiles = Object.keys(zip.files)
      .filter((p) => /^ppt\/slides\/slide\d+\.xml$/i.test(p))
      .sort((a, b) => {
        const na = Number(a.match(/slide(\d+)/i)?.[1] ?? 0);
        const nb = Number(b.match(/slide(\d+)/i)?.[1] ?? 0);
        return na - nb;
      });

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
      rawSlideBodies.push(stripXmlToLines(xml));

      const relsPath = slidePath.replace('ppt/slides/', 'ppt/slides/_rels/') + '.rels';
      const relImages: string[] = [];
      let notesText = '';

      if (zip.files[relsPath]) {
        const relsXml = await zip.files[relsPath].async('string');

        // Extract linked embedded images in slide order
        const targetMatches = Array.from(
          relsXml.matchAll(/Target="\.\.\/media\/([^"]+\.(?:png|jpe?g|webp))"/gi),
        );
        for (const m of targetMatches) {
          const mediaPath = `ppt/media/${m[1]}`;
          if (zip.files[mediaPath]) {
            relImages.push(mediaPath);
            if (!seenMediaPaths.has(mediaPath) && orderedMediaCandidates.length < 18) {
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
            const rawNotes = stripXmlToLines(await zip.files[notesPath].async('string'));
            // Strip bare trailing slide-number line inside PowerPoint notes XML
            const cleanNotes = rawNotes
              .split('\n')
              .filter((ln) => !/^\d{1,3}$/.test(ln.trim()))
              .join(' ')
              .trim();
            if (cleanNotes.length >= 12) {
              notesText = cleanNotes.slice(0, 600);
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
        /^ppt\/media\/.+\.(png|jpe?g|webp)$/i.test(mPath) &&
        !seenMediaPaths.has(mPath) &&
        orderedMediaCandidates.length < 18
      ) {
        seenMediaPaths.add(mPath);
        orderedMediaCandidates.push({ mediaPath: mPath, slideNum: 0 });
      }
    }

    // Clean repeated headers/footers across slides (0 tokens!)
    const stripped = stripRepeatedBoilerplate(rawSlideBodies);

    // Optimize & deduplicate embedded images (filter tiny icons & repeated school logos!)
    const seenFingerprints = new Set<string>();
    const mediaPathToAssetId = new Map<string, string>();
    const imageAssets: IngestedAsset[] = [];
    let droppedNoiseImages = 0;

    for (const cand of orderedMediaCandidates) {
      if (imageAssets.length >= 16) break;
      const imgBuf = await zip.files[cand.mediaPath].async('nodebuffer');
      if (imgBuf.byteLength < 1_000 || imgBuf.byteLength > 8_000_000) {
        droppedNoiseImages += 1;
        continue;
      }

      const opt = await optimizeEmbeddedImageBuffer({
        buffer: imgBuf,
        maxDim: 800,
        quality: 82,
        minDim: 160,
        seenFingerprints,
      });

      if (opt.status === 'ok') {
        const assetId = `${idBase}_img_${imageAssets.length + 1}`;
        mediaPathToAssetId.set(cand.mediaPath, assetId);
        imageAssets.push({
          id: assetId,
          name:
            cand.slideNum > 0
              ? `${file.name} — Slide ${cand.slideNum}`
              : `${file.name} — Hình ${imageAssets.length + 1}`,
          kind: 'image',
          mimeType: opt.image.mimeType,
          dataUrl: opt.image.dataUrl,
          width: opt.image.width,
          height: opt.image.height,
          sizeBytes: opt.image.sizeBytes,
          savedVisionPct: opt.image.savedPct,
        });
      } else if (opt.reason.startsWith('decode_error') && imgBuf.byteLength > 1_200) {
        // Safe fallback for minimal synthetic test fixtures or exotic formats
        const imgMime = guessImageMime(cand.mediaPath);
        const assetId = `${idBase}_img_${imageAssets.length + 1}`;
        mediaPathToAssetId.set(cand.mediaPath, assetId);
        imageAssets.push({
          id: assetId,
          name:
            cand.slideNum > 0
              ? `${file.name} — Slide ${cand.slideNum}`
              : `${file.name} — Hình ${imageAssets.length + 1}`,
          kind: 'image',
          mimeType: imgMime,
          dataUrl: `data:${imgMime};base64,${imgBuf.toString('base64')}`,
          sizeBytes: imgBuf.byteLength,
        });
      } else {
        droppedNoiseImages += 1;
      }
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

    const fullSlidesText = slideBlocks.join('\n\n').slice(0, 650_000);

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
    const rawExtracted = docEntry ? stripXmlToLines(await docEntry.async('string')) : '';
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

    const stripped = stripRepeatedBoilerplate(pseudoPages);
    const formatted = stripped.cleanedPages
      .map((p, idx) => (p.trim() ? `[Mục ${idx + 1}]\n${p.trim()}` : ''))
      .filter(Boolean)
      .join('\n\n')
      .slice(0, 650_000);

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
          extractedImages: 0,
          droppedNoiseImages: 0,
        },
      },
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
    const stripped = stripRepeatedBoilerplate(rawPages);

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

    // Pass 2: decode & optimize evenly distributed candidates until MAX_PDF_IMAGES (16)
    const pageCache = new Map<number, Awaited<ReturnType<typeof pdf.getPage>>>();
    for (const cand of sampledCandidates) {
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
        return `[Trang ${pageNum}${imgHint}]\n${pText.trim() || '(Hình ảnh / Biểu đồ trong trang PDF)'}`;
      })
      .filter(Boolean)
      .join('\n\n')
      .slice(0, 650_000);

    return [
      {
        id: idBase,
        name: `${file.name} (${totalPages} trang PDF)`,
        kind: 'document',
        mimeType: 'application/pdf',
        extractedText: structuredPages,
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

  // 5. Plain text / Markdown
  const plainText = file.buffer.toString('utf8').trim();
  return [
    {
      id: idBase,
      name: file.name,
      kind: 'document',
      mimeType: mime || 'text/plain',
      extractedText: plainText.slice(0, 650_000),
      sizeBytes: file.buffer.byteLength,
    },
  ];
}
