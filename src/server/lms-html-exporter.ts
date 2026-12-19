import {needsTypeSpecimens} from '@/core/contrast-presentation';
import {hasLearningControls} from '@/core/h5-learning-controls';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
import {
  applyThemeToH5Html,
  computeSimulationPhaseStarts,
  getTotalDurationMs,
  hasNativePileDiagram,
  isSingleStageSimulation,
  normalizeOpeningPreset,
  resolveEffectiveVideoTheme,
  resolveOpeningTopicMotif,
  resolveTitleMotionPreset,
  splitVietnameseCaptions,
  type LectureVideoProject,
  type VideoBeat,
} from '@/core/video-dsl';
import { readAudioBufferStorage } from '@/server/cloud-storage';
import { buildCinemaStandaloneHtml } from '@/server/cinema-html-shell';
import { resolveChannelDna } from '@/core/channel-dna';
import { VENDOR_REGISTRY, collectLmsVendorBundle } from '@/core/vendor-registry';

const VENDOR_DIR = path.join(process.cwd(), 'public', 'vendor');
const TTS_CACHE_DIR = path.join(process.cwd(), 'data', 'tts-cache');
const MODELS_3D_DIR = path.join(process.cwd(), '.data', 'models-3d');
const LMS_VENDOR_TOKEN = '__LMS_VENDOR__';

/**
 * Inlines any local `/api/assets-3d?id=m3d_xxx.(glb|obj|stl)` 3D model URLs inside H5 HTML as Base64 `data:` URIs
 * so standalone `.html` LMS files play 100% offline on a classroom projector or USB stick without any server!
 */
export async function inlineLocal3dModelsInHtml(rawHtml: string): Promise<string> {
  if (!rawHtml || !rawHtml.includes('/api/assets-3d')) return rawHtml;
  const re = /(?:https?:\/\/[^/"'\s]+)?\/api\/assets-3d\?id=([a-zA-Z0-9_-]{8,64}\.(?:glb|obj|stl))(?:&(?:amp;)?mediaToken=[a-zA-Z0-9_.-]+)*/gi;
  const matches = Array.from(rawHtml.matchAll(re));
  if (matches.length === 0) return rawHtml;

  const dataUriMap = new Map<string, string>();
  for (const m of matches) {
    const id = m[1];
    if (!id || dataUriMap.has(id)) continue;
    const fp = path.join(MODELS_3D_DIR, id);
    if (!fsSync.existsSync(fp)) continue;
    try {
      const st = await fs.stat(fp);
      if (st.size < 16 || st.size > 25 * 1024 * 1024) continue;
      const buf = await fs.readFile(fp);
      const ext = path.extname(id).toLowerCase();
      const mime =
        ext === '.glb'
          ? 'model/gltf-binary'
          : ext === '.obj'
            ? 'text/plain;charset=utf-8'
            : 'model/stl';
      dataUriMap.set(id, `data:${mime};base64,${buf.toString('base64')}`);
    } catch {
      // ignore missing/unreadable model
    }
  }
  if (dataUriMap.size === 0) return rawHtml;

  return rawHtml.replace(re, (full, id: string) => dataUriMap.get(id) ?? full);
}

/** Escape `</script>` sequences safely inside inline JSON/JS strings */
function safeInlineJson(value: unknown): string {
  return JSON.stringify(value)
    .replace(/<\/script/gi, '<\\/script')
    .replace(/<!--/g, '<\\!--')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

/**
 * Compact offline KaTeX CSS: keeps ONLY modern `.woff2` font sources (inlined as base64)
 * and drops legacy `.woff` / `.ttf` fallbacks — reduces KaTeX bundle from ~1.4MB to ~310KB
 * while preserving 100% crisp LaTeX rendering in every modern browser offline!
 */
async function buildCompactOfflineKatexCss(): Promise<string> {
  const cssPath = path.join(VENDOR_DIR, 'katex', 'katex.min.css');
  if (!fsSync.existsSync(cssPath)) return '';
  const rawCss = await fs.readFile(cssPath, 'utf8');
  const fontDir = path.join(VENDOR_DIR, 'katex', 'fonts');
  const fontCache = new Map<string, string>();

  // Replace @font-face src lists that contain woff2 with single inlined woff2 data URI
  const fontFaceRegex = /src:url\(fonts\/([^)]+\.woff2)\) format\("woff2"\)[^;}]*/g;
  const matches = Array.from(rawCss.matchAll(fontFaceRegex));
  for (const m of matches) {
    const fileName = m[1];
    if (!fontCache.has(fileName)) {
      const fullPath = path.join(fontDir, fileName);
      if (fsSync.existsSync(fullPath)) {
        const buf = await fs.readFile(fullPath);
        fontCache.set(fileName, `data:font/woff2;base64,${buf.toString('base64')}`);
      }
    }
  }

  return rawCss.replace(fontFaceRegex, (_full, fileName: string) => {
    const dataUri = fontCache.get(fileName);
    if (!dataUri) return '';
    return `src:url("${dataUri}") format("woff2")`;
  });
}

async function readVendorFile(relPath: string): Promise<string> {
  const full = path.join(VENDOR_DIR, relPath);
  if (!fsSync.existsSync(full)) return '';
  return fs.readFile(full, 'utf8');
}

async function transcodeMp3ForCompactLms(rawMp3: Buffer): Promise<Buffer> {
  // Already tiny (< 48KB) or non-standard buffer: skip transcode overhead
  if (rawMp3.length < 48 * 1024) return rawMp3;
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'lms-audio-'));
  const inPath = path.join(tmpDir, 'in.mp3');
  const outPath = path.join(tmpDir, 'out.mp3');
  try {
    await fs.writeFile(inPath, rawMp3);
    // 24kbps 24kHz mono MP3: crisp human voiceover, 100% browser/iOS/Moodle compatible, 4-5x smaller than 128kbps!
    await execFileAsync('ffmpeg', [
      '-y', '-v', 'error', '-i', inPath,
      '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '24k',
      outPath,
    ], { timeout: 15_000 });
    const compact = await fs.readFile(outPath);
    return compact.length >= 256 && compact.length < rawMp3.length ? compact : rawMp3;
  } catch {
    return rawMp3;
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}

async function readBeatAudioDataUrl(beat: VideoBeat): Promise<string | null> {
  if (!beat.audioId) return null;
  const buf = await readAudioBufferStorage(TTS_CACHE_DIR, beat.audioId);
  if (!buf || buf.length < 256) return null;
  const compactBuf = await transcodeMp3ForCompactLms(buf);
  return `data:audio/mpeg;base64,${compactBuf.toString('base64')}`;
}

export interface LmsHtmlExportResult {
  html: string;
  fileName: string;
  sizeBytes: number;
  beatCount: number;
  embeddedAudioCount: number;
  includesMath: boolean;
  includesSketch: boolean;
}

function slugifyTitle(title: string): string {
  const ascii = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return ascii || 'ai-lecture';
}

/**
 * Compiles a LectureVideoProject into a single, 100% offline, ultra-lightweight
 * interactive HTML5 Lecture Player suitable for Moodle, Canvas, Google Classroom, or local playback.
 * Plays identically to the 1080p MP4 (synced voiceover + 60fps H5 animations + subtitles + Brand Kit)
 * while staying 6x–30x lighter and allowing live 16:9 <-> 9:16 switching, chapter jumping & playback speed!
 */
export async function buildStandaloneLmsHtml(
  project: LectureVideoProject,
  options?: { shareUrl?: string; requireAudio?: boolean; preview?: boolean },
): Promise<LmsHtmlExportResult> {
  const theme = resolveEffectiveVideoTheme(project.themeId, project.brandPaletteId, project.artStyleId);
  const sp = project.subtitlePreset;
  const subCss = (() => {
    if (sp === 'bold-pop' || sp === 'film-subtitle') {
      const lightBackdrop = !theme.isDark
        ? 'background: rgba(15, 23, 42, 0.86); border: 1px solid rgba(255,255,255,0.14); border-radius: 10px; padding: 6px 16px; box-shadow: 0 8px 22px rgba(0,0,0,0.28);'
        : 'background: transparent; border: none; box-shadow: none; backdrop-filter: none; -webkit-backdrop-filter: none;';
      return `${lightBackdrop} color: ${sp === 'film-subtitle' ? '#FFE11A' : '#FFFFFF'}; text-shadow: 0 2px 8px rgba(0,0,0,0.96), 0 0 3px #000;${sp === 'bold-pop' ? ' text-transform: uppercase; letter-spacing: 0.03em;' : ''}`;
    }
    if (sp === 'pill') return `background: #2F5BE0; color: #FFFFFF; border: none; border-radius: 999px; padding: 7px 20px;`;
    if (sp === 'word-box') return `background: rgba(15, 23, 42, 0.78); color: #F8FAFC; border: 1px solid rgba(124, 58, 237, 0.5); border-radius: 12px;`;
    if (sp === 'karaoke-gold') return `background: rgba(18, 18, 22, 0.90); color: #F8FAFC; border: 2px solid #F59E0B; border-radius: 12px;`;
    if (sp === 'light-box') return `background: rgba(255, 255, 255, 0.96); color: #111827; border: 1px solid rgba(15, 23, 42, 0.16); border-radius: 8px;`;
    if (sp === 'handwritten') return `background: rgba(255, 248, 225, 0.97); color: #1F2937; border: 1.5px solid rgba(180, 145, 90, 0.5); border-radius: 12px; font-family: "Comic Sans MS", system-ui, cursive;`;
    if (sp === 'classic') return `background: rgba(0, 0, 0, 0.78); color: #FFFFFF; border: 1px solid rgba(255,255,255,0.14); border-radius: 8px;`;
    if (sp === 'academic-dark') return `background: rgba(15, 23, 42, 0.88); color: #F8FAFC; border: 1px solid ${theme.subBorder}; border-radius: 12px;`;
    return `background: ${theme.subBg}; color: ${theme.subText}; border: 1px solid ${theme.subBorder};`;
  })();
  const totalDurationMs = getTotalDurationMs(project.beats);
  const subtitleBottomPct = project.subtitleBottomPct ?? 3;
  const subtitleMode = project.subtitleMode ?? 'vi';

  const pileRenderer = project.beats.some(hasNativePileDiagram)
    ? await fs.readFile(path.join(process.cwd(), 'public', 'renderers', 'pile-group.js'), 'utf8')
    : '';
  const rawHtmlsForVendorScan: string[] = [];
  const themedHtmlsForExplicitRefs: string[] = [];
  let embeddedAudioCount = 0;

  const assetMap = new Map<string, string>();
  for (const a of project.assets) {
    if (a.kind === 'image' && a.dataUrl) {
      assetMap.set(a.id, a.dataUrl);
    }
  }

  let cursorMs = 0;
  const compiledBeats = await Promise.all(
    project.beats.map(async (beat, idx) => {
      const startMs = cursorMs;
      const durationMs = Math.max(1000, beat.durationMs || 4000);
      cursorMs += durationMs;

      const audioDataUrl = await readBeatAudioDataUrl(beat);
      if (!audioDataUrl && options?.requireAudio && beat.narration?.trim()) throw new Error(`${beat.title}: mất tệp giọng đọc trong lúc đóng gói. Hãy tạo lại và duyệt trước khi xuất.`);
      if (audioDataUrl) embeddedAudioCount += 1;

      const projectContentHint = project.beats.map((b) => b.title).join(' ');
      let themedH5Html: string | null = null;
      if (beat.visualMode === 'h5-scene' && beat.h5Html) {
        let rawBeatHtml = beat.h5Html;
        if (!project.seriesId && idx === project.beats.length - 1) {
          rawBeatHtml = rawBeatHtml.replace(
            /<div[^>]*class=["'][^"']*\btb-bridge\b[^"']*["'][^>]*>[\s\S]*?<\/div>\s*<\/div>/gi,
            '',
          );
        }
        const inlined3dHtml = await inlineLocal3dModelsInHtml(rawBeatHtml);
        rawHtmlsForVendorScan.push(inlined3dHtml);
        themedH5Html = applyThemeToH5Html(inlined3dHtml, project.themeId, {
            narration: beat.narration, beatDurationMs: beat.durationMs,
          gsapUrl: `${LMS_VENDOR_TOKEN}/gsap.min.js`,
          mathVendorBaseUrl: LMS_VENDOR_TOKEN,
          aspectRatio: project.aspectRatio,
          subtitleBottomPct,
          brandPaletteId: project.brandPaletteId,
          channelDnaId: resolveChannelDna(project.domain, project.title, projectContentHint).id,
          artStyleId: project.artStyleId,
        });
        themedHtmlsForExplicitRefs.push(themedH5Html);
      }

      const viCues = splitVietnameseCaptions(beat.id, beat.narration, 0, durationMs, 6);
      const enCues = beat.narrationEn?.trim()
        ? splitVietnameseCaptions(`${beat.id}_en`, beat.narrationEn, 0, durationMs, 8)
        : [];
      const jaCues = beat.narrationJa?.trim()
        ? splitVietnameseCaptions(`${beat.id}_ja`, beat.narrationJa, 0, durationMs, 6)
        : [];
      const zhCues = beat.narrationZh?.trim()
        ? splitVietnameseCaptions(`${beat.id}_zh`, beat.narrationZh, 0, durationMs, 6)
        : [];

      return {
        id: beat.id,
        index: idx,
        title: beat.title,
        narration: beat.narration,
        narrationEn: beat.narrationEn || '',
        narrationJa: beat.narrationJa || '',
        narrationZh: beat.narrationZh || '',
        visualMode: beat.visualMode,
        durationMs,
        startMs,
        audioDataUrl,
        h5Html: themedH5Html,
        directed: beat.visualMode === 'h5-scene' && /data-lecture-shot="/.test(beat.h5Html || ''),
        contrastLab: needsTypeSpecimens(project.prompt || '',beat.title) && /data-wcag-specimen|DesignViz\.wcagContrast/.test(beat.h5Html || ''),
        hasInteractiveControls: beat.visualMode === 'h5-scene' && hasLearningControls(beat.h5Html || ''),
        imageDataUrl: beat.assetId ? assetMap.get(beat.assetId) ?? null : null,
        compareImageDataUrl: beat.compareAssetId ? assetMap.get(beat.compareAssetId) ?? null : null,
        photoOverlay: beat.photoOverlay ?? null,
        titleMotionPreset: normalizeOpeningPreset(
          resolveTitleMotionPreset({
            preset: beat.titleMotionPreset,
            domain: project.domain,
            title: project.title || beat.title,
            seed: project.id || beat.id,
          }),
        ),
        openingMotif: resolveOpeningTopicMotif(project.domain, project.title || beat.title),
        focusX: beat.focusX ?? 0.5,
        focusY: beat.focusY ?? 0.45,
        zoomFrom: beat.zoomFrom ?? 1.0,
        zoomTo: beat.zoomTo ?? 1.14,
        nativePileDiagram: hasNativePileDiagram(beat),
        h5TemplateId: beat.h5TemplateId,
        diagramPreset: beat.diagramPreset,
        diagramStage: beat.diagramStage ?? 2,
        annotations: beat.annotations ?? [],
        diagramLabels: beat.diagramLabels ?? [],
        viCues: viCues.map((c) => ({ s: c.startMs, e: c.endMs, t: c.text })),
        enCues: enCues.map((c) => ({ s: c.startMs, e: c.endMs, t: c.text })),
        jaCues: jaCues.map((c) => ({ s: c.startMs, e: c.endMs, t: c.text })),
        zhCues: zhCues.map((c) => ({ s: c.startMs, e: c.endMs, t: c.text })),
      };
    }),
  );

  const singleStageSim = isSingleStageSimulation(project);
  const simPhaseStarts = singleStageSim ? computeSimulationPhaseStarts(project.beats) : undefined;
  let themedSharedStageHtml: string | null = null;
  if (singleStageSim && project.sharedStageHtml) {
    const projectContentHint = project.beats.map((b) => b.title).join(' ');
    const inlined3d = await inlineLocal3dModelsInHtml(project.sharedStageHtml);
    rawHtmlsForVendorScan.push(inlined3d);
    themedSharedStageHtml = applyThemeToH5Html(inlined3d, project.themeId, {
      narration: project.beats.map((b) => b.narration).join(' '),
      beatDurationMs: totalDurationMs,
      gsapUrl: `${LMS_VENDOR_TOKEN}/gsap.min.js`,
      mathVendorBaseUrl: LMS_VENDOR_TOKEN,
      aspectRatio: project.aspectRatio,
      subtitleBottomPct,
      brandPaletteId: project.brandPaletteId,
      channelDnaId: resolveChannelDna(project.domain, project.title, projectContentHint).id,
      artStyleId: project.artStyleId,
      simPhaseStarts,
      cinemaShell: true,
    });
    themedHtmlsForExplicitRefs.push(themedSharedStageHtml);
  }

  // Load ONLY the offline vendor bundles actually used by raw beat HTML via VENDOR_REGISTRY
  // (NEVER scan the injected `vendorContractGuardScript` inside themedH5Html which mentions every global!)
  // Also union any explicit `__LMS_VENDOR__/<file>` URLs referenced in themed HTML so 0 dependencies are ever missed.
  const { includesMath, includesSketch, includesHanzi, jsFiles: detectedJsFiles, hanziCharsUsed } =
    collectLmsVendorBundle(rawHtmlsForVendorScan);
  const explicitVendorFiles = new Set<string>();
  let explicitNeedsKatexCss = false;
  for (const html of themedHtmlsForExplicitRefs) {
    for (const m of html.matchAll(/__LMS_VENDOR__\/([a-zA-Z0-9_./-]+\.(?:js|css))/g)) {
      const rel = m[1];
      if (rel === 'katex/katex.min.css') explicitNeedsKatexCss = true;
      else if (rel !== 'gsap.min.js' && rel.endsWith('.js')) explicitVendorFiles.add(rel);
    }
  }
  const jsFiles = Array.from(new Set([...detectedJsFiles, ...explicitVendorFiles]));
  const rawVendors: Record<string, string> = {
    'gsap.min.js': await readVendorFile('gsap.min.js'),
  };
  if (includesMath || explicitNeedsKatexCss) {
    rawVendors['katex/katex.min.css'] = await buildCompactOfflineKatexCss();
  }
  for (const jsFile of jsFiles) {
    if (jsFile === 'hanzi-viz.js' && includesHanzi) {
      const inlineMap: Record<string, unknown> = {};
      for (const ch of hanziCharsUsed) {
        const filename = path.join(process.cwd(), 'node_modules', 'hanzi-writer-data', ch + '.json');
        try {
          inlineMap[ch] = JSON.parse(await fs.readFile(filename, 'utf8'));
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
          // An incidental ideograph in a heading may have no stroke data.
          // The browser review checks the characters actually passed to mount.
        }
      }
      rawVendors['hanzi-viz.js'] = 'window.__HANZI_OFFLINE__=true;window.__HANZI_INLINE_DATA__=' +
        JSON.stringify(inlineMap) + ';\n' + await readVendorFile('hanzi-viz.js');
    } else {
      rawVendors[jsFile] = await readVendorFile(jsFile);
    }
  }
  // Drop empty vendor entries so we only compress real bytes
  const compactVendors: Record<string, string> = {};
  for (const [k, code] of Object.entries(rawVendors)) {
    if (code) compactVendors[k] = code;
  }

  // Deduplicate identical large <style> and <script> runtime blocks injected across beats by applyThemeToH5Html
  // (e.g. ~25KB Theme CSS, ~36KB StageKit CSS, ~140KB fitStage + ContractGuard JS repeated 9-15 times!)
  // Expands back into 100% byte-identical HTML inside resolveH5VendorUrls() right before iframe srcdoc assignment.
  const sharedBlocks: Record<string, string> = {};
  if (!singleStageSim && compiledBeats.length >= 2) {
    const blockCounts = new Map<string, number>();
    const BLOCK_RE = /<(style|script)\b[^>]*>[\s\S]*?<\/\1>/gi;
    for (const b of compiledBeats) {
      if (!b.h5Html) continue;
      const seenInBeat = new Set<string>();
      for (const m of b.h5Html.matchAll(BLOCK_RE)) {
        const blk = m[0];
        if (blk.length < 1500 || seenInBeat.has(blk)) continue;
        seenInBeat.add(blk);
        blockCounts.set(blk, (blockCounts.get(blk) ?? 0) + 1);
      }
    }
    const repeatedBlocks = Array.from(blockCounts.entries())
      .filter(([, cnt]) => cnt >= 2)
      .sort((a, b) => b[0].length * b[1] - a[0].length * a[1]);
    if (repeatedBlocks.length > 0) {
      repeatedBlocks.forEach(([blk], idx) => {
        sharedBlocks[`__LMS_SHARED_${idx}__`] = blk;
      });
      for (const b of compiledBeats) {
        if (!b.h5Html) continue;
        let compact = b.h5Html;
        for (const [tok, blk] of Object.entries(sharedBlocks)) {
          if (compact.includes(blk)) {
            compact = compact.split(blk).join(tok);
          }
        }
        b.h5Html = compact;
      }
    }
  }

  // Move per-beat h5Html into gzipped bundleGz too (compresses ~220KB raw HTML/SVG/CSS down to ~30KB!)
  const beatHtmls: Record<string, string> = {};
  if (!singleStageSim) {
    for (const b of compiledBeats) {
      if (b.h5Html) {
        beatHtmls[b.id] = b.h5Html;
        b.h5Html = null;
      }
    }
  }

  // Gzip-compress shared runtime blocks + vendor libraries + beat H5 HTML ONCE on server (cuts 2–3MB JS/CSS/HTML down to ~400–550KB!)
  // Browser inflates asynchronously in ~15ms via native DecompressionStream('gzip') right before mounting iframes.
  const bundleGz = zlib
    .gzipSync(Buffer.from(JSON.stringify({ sharedBlocks, vendors: compactVendors, beatHtmls }), 'utf8'), { level: 9 })
    .toString('base64');

  const hasSourceDocs = (project.assets || []).some((a) => Boolean(a.extractedText && a.extractedText.trim().length > 20));
  const payload = {
    projectId: project.id,
    shareUrl: options?.shareUrl || '',
    title: project.title,
    isSingleStageSimulation: singleStageSim,
    sharedStageHtml: themedSharedStageHtml,
    transitionStyle: singleStageSim ? 'cut' : (project.transitionStyle ?? 'crossfade'),
    domain: project.domain || '',
    aspectRatio: project.aspectRatio,
    theme,
    subtitlePreset: project.subtitlePreset,
    subtitleMode,
    subtitleBottomPct,
    totalDurationMs,
    brandKit: project.brandKit?.enabled ? project.brandKit : null,
    evidence: {
      reviewedByTeacher: Boolean(project.reviewedByTeacher),
      hasSourceDocs,
      isSingleStageSimulation: singleStageSim,
      domain: project.domain || 'auto',
      assets: (project.assets || []).map((a) => ({
        name: a.name,
        kind: a.kind,
        pages: a.sourceCoverage?.totalPages ?? null,
      })),
      assumptions: [
        hasSourceDocs
          ? 'Nội dung và số liệu đối chứng trực tiếp từ học liệu gốc giảng viên đính kèm.'
          : 'Mô phỏng nguyên lý khoa học — thông số chuẩn hóa phục vụ trực quan hóa giảng dạy.',
        singleStageSim
          ? '1 sân khấu mô phỏng liên tục đồng bộ 0ms theo thời lượng giọng đọc thực tế; hỗ trợ xoay 3D tự do khi tạm dừng.'
          : 'Bài giảng đa cảnh đồng bộ thuyết minh và phụ đề tự động.',
      ],
      beats: project.beats.map((b, idx) => ({
        index: idx + 1,
        title: b.title,
        sourceRef: b.sourceRef || '',
        sourceAnchor: b.sourceAnchor || '',
        sourceExcerpt: (b.sourceExcerpt || '').slice(0, 260),
        engineHint: b.engineHint || '',
      })),
    },
    beats: compiledBeats,
  };

  // Single-Stage Simulations export directly into the Frameless Cinema-Minimal 3D/2D Presentation Shell
  // (100% offline, full-bleed viewport, Keynote step pills, floating glass dock, What-if variants & Tune controls).
  if (singleStageSim && themedSharedStageHtml) {
    const cinemaVendors: Record<string, string> = {};
    for (const [k, code] of Object.entries(compactVendors)) {
      const mime = k.endsWith('.css') ? 'text/css;charset=utf-8' : 'text/javascript;charset=utf-8';
      cinemaVendors[k] = `data:${mime};base64,${Buffer.from(code, 'utf8').toString('base64')}`;
    }
    const cinemaHtml = buildCinemaStandaloneHtml({
      title: project.title,
      defaultTheme: theme.isDark ? 'dark' : 'light',
      is3dStage: /\b(?:Cad3DViz|Cyber3DViz|ThreeViz)\s*\./.test(project.sharedStageHtml || ''),
      vendorToken: LMS_VENDOR_TOKEN,
      vendors: cinemaVendors,
      payload,
    });
    const fileName = `${slugifyTitle(project.title)}-presentation.html`;
    return {
      html: cinemaHtml,
      fileName,
      sizeBytes: Buffer.byteLength(cinemaHtml, 'utf8'),
      beatCount: project.beats.length,
      embeddedAudioCount,
      includesMath,
      includesSketch,
    };
  }

  // Authentic Lucide SVG Icons (100% inline offline — zero external CDN, stroke-width 1.9)
  const ICON = {
    shieldCheck: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>`,
    gradCap: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/></svg>`,
    play: `<svg class="ic" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><polygon points="6 3 20 12 6 21 6 3"/></svg>`,
    pause: `<svg class="ic" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/></svg>`,
    skipBack: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="19 20 9 12 19 4 19 20"/><line x1="5" x2="5" y1="19" y2="5"/></svg>`,
    skipForward: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 4 15 12 5 20 5 4"/><line x1="19" x2="19" y1="5" y2="19"/></svg>`,
    volume2: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/></svg>`,
    volumeX: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/></svg>`,
    monitor: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/></svg>`,
    smartphone: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/></svg>`,
    subtitles: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="14" x="3" y="5" rx="2" ry="2"/><path d="M7 15h4M15 15h2M7 11h2M13 11h4"/></svg>`,
    listVideo: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 12H3"/><path d="M16 6H3"/><path d="M12 18H3"/><path d="m16 12 5 3-5 3v-6Z"/></svg>`,
    maximize: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" x2="14" y1="3" y2="10"/><line x1="3" x2="10" y1="21" y2="14"/></svg>`,
    minimize: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" x2="21" y1="10" y2="3"/><line x1="3" x2="10" y1="21" y2="14"/></svg>`,
    gauge: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/></svg>`,
    share2: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"/><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"/></svg>`,
    check: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
    close: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`,
  };

  const bundledVendorGlobals = [
    'gsap',
    ...VENDOR_REGISTRY.filter((v) => v.jsFiles.every((f) => Boolean(compactVendors[f]))).map((v) => v.globalName),
  ];

  const html = `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0" />
<meta name="alv-offline-vendors" content="${bundledVendorGlobals.join(', ')}" />
<title>${project.title.replace(/</g, '&lt;').replace(/>/g, '&gt;')} — Bài giảng Tương tác HTML5 LMS</title>
<style>
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  :root {
    --glass-bg: rgba(20, 27, 45, 0.56);
    --glass-bg-hover: rgba(34, 46, 74, 0.72);
    --glass-border: rgba(255, 255, 255, 0.13);
    --glass-highlight: inset 0 1px 0 rgba(255, 255, 255, 0.16);
    --ink: #F8FAFC;
    --muted: rgba(226, 232, 240, 0.68);
    --accent: ${theme.accent};
  }
  html, body {
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: #060913;
    color: var(--ink);
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Be Vietnam Pro", "Segoe UI", Roboto, sans-serif;
    -webkit-font-smoothing: antialiased;
    user-select: none;
  }
  .ic {
    width: 15px;
    height: 15px;
    flex-shrink: 0;
    display: inline-block;
    vertical-align: middle;
  }
  .lms-shell {
    width: 100vw;
    height: 100vh;
    height: 100dvh;
    display: flex;
    flex-direction: column;
    position: relative;
    background:
      radial-gradient(62% 52% at 18% 8%, rgba(56, 189, 248, 0.13) 0%, transparent 65%),
      radial-gradient(54% 48% at 84% 92%, rgba(99, 102, 241, 0.12) 0%, transparent 68%),
      #050812;
  }

  /* Slim Cinema Top Bar (PC & Mobile) */
  .lms-topbar {
    height: 42px;
    padding: 0 14px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    background: rgba(9, 13, 24, 0.84);
    backdrop-filter: blur(18px) saturate(165%);
    -webkit-backdrop-filter: blur(18px) saturate(165%);
    border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    flex-shrink: 0;
    z-index: 35;
    transition: opacity 0.25s ease, transform 0.25s ease;
  }
  .lms-title {
    font-size: 13px;
    font-weight: 600;
    letter-spacing: -0.01em;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    color: rgba(248, 250, 252, 0.94);
  }
  .lms-title-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--accent);
    box-shadow: 0 0 8px var(--accent);
    flex-shrink: 0;
  }

  .lms-top-actions {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
  }
  /* Sleek Segmented Control */
  .seg-group {
    display: inline-flex;
    align-items: center;
    padding: 2px;
    border-radius: 9px;
    background: rgba(255, 255, 255, 0.06);
    border: 1px solid rgba(255, 255, 255, 0.09);
    gap: 2px;
  }
  .seg-btn {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    border: none;
    background: transparent;
    color: var(--muted);
    font-size: 11px;
    font-weight: 600;
    height: 24px;
    padding: 0 8px;
    border-radius: 7px;
    cursor: pointer;
    transition: all 0.16s cubic-bezier(0.22, 1, 0.36, 1);
  }
  .seg-btn .ic { width: 12px; height: 12px; }
  .seg-btn:hover { color: #FFFFFF; }
  .seg-btn.active {
    background: rgba(255, 255, 255, 0.18);
    color: #FFFFFF;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.24);
  }

  .glass-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    border: 1px solid rgba(255, 255, 255, 0.11);
    background: rgba(255, 255, 255, 0.06);
    color: rgba(248, 250, 252, 0.9);
    font-size: 11.5px;
    font-weight: 600;
    height: 28px;
    padding: 0 9px;
    border-radius: 8px;
    cursor: pointer;
    transition: all 0.16s cubic-bezier(0.22, 1, 0.36, 1);
    white-space: nowrap;
  }
  .glass-btn .ic { width: 14px; height: 14px; }
  .glass-btn:hover {
    background: rgba(255, 255, 255, 0.15);
    border-color: rgba(255, 255, 255, 0.22);
    color: #FFFFFF;
  }
  .glass-btn:active { transform: scale(0.96); }
  .glass-btn.active {
    background: rgba(56, 189, 248, 0.18);
    border-color: rgba(56, 189, 248, 0.36);
    color: #FFFFFF;
  }
  .glass-btn.copied {
    background: rgba(16, 185, 129, 0.22);
    border-color: rgba(52, 211, 153, 0.5);
    color: #6EE7B7;
  }
  .glass-icon-btn {
    width: 30px;
    height: 28px;
    padding: 0;
    border-radius: 8px;
  }
  .btn-fs-exit-top { display: none; }
  .share-toast {
    position: fixed;
    top: 50px;
    left: 50%;
    transform: translateX(-50%) translateY(-6px);
    z-index: 80;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 14px;
    border-radius: 999px;
    background: rgba(16, 185, 129, 0.95);
    color: #022C22;
    font-size: 11.5px;
    font-weight: 700;
    box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45);
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.2s ease, transform 0.2s ease;
  }
  .share-toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }
  .sub-menu-wrap {
    position: relative;
    display: inline-flex;
    align-items: center;
  }
  .sub-menu {
    position: absolute;
    top: calc(100% + 8px);
    right: 0;
    min-width: 192px;
    padding: 6px;
    border-radius: 13px;
    background: rgba(15, 23, 42, 0.92);
    backdrop-filter: blur(24px) saturate(180%);
    -webkit-backdrop-filter: blur(24px) saturate(180%);
    border: 1px solid rgba(255, 255, 255, 0.16);
    box-shadow: 0 16px 36px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.14);
    display: flex;
    flex-direction: column;
    gap: 2px;
    z-index: 60;
  }
  .sub-menu.hidden { display: none; }
  .sub-menu-hdr {
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: rgba(148, 163, 184, 0.85);
    padding: 4px 8px 5px 8px;
  }
  .sub-opt {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    width: 100%;
    border: none;
    background: transparent;
    color: rgba(248, 250, 252, 0.88);
    font-size: 12px;
    font-weight: 600;
    padding: 7px 9px;
    border-radius: 8px;
    cursor: pointer;
    text-align: left;
    transition: background 0.14s ease;
  }
  .sub-opt:hover { background: rgba(255, 255, 255, 0.11); color: #FFFFFF; }
  .sub-opt.active {
    background: rgba(56, 189, 248, 0.22);
    color: #FFFFFF;
  }
  .sub-opt .sub-tag {
    font-size: 10px;
    font-weight: 700;
    padding: 1px 6px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.10);
    color: rgba(226, 232, 240, 0.9);
  }
  .sub-opt.active .sub-tag {
    background: var(--accent);
    color: #FFFFFF;
  }

  .lms-body {
    flex: 1;
    min-height: 0;
    display: flex;
    position: relative;
    overflow: hidden;
  }
  .stage-viewport {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 8px 10px;
    position: relative;
    overflow: hidden;
  }
  .stage-frame {
    position: relative;
    border-radius: 12px;
    overflow: hidden;
    box-shadow:
      0 20px 54px rgba(0, 0, 0, 0.56),
      0 0 0 1px rgba(255, 255, 255, 0.10);
    background: ${theme.bgTop};
    flex-shrink: 0;
  }
  .stage-logical {
    position: absolute;
    top: 0;
    left: 0;
    transform-origin: top left;
    overflow: hidden;
  }
  .scene-layer {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    border: 0;
    visibility: hidden;
    opacity: 0;
    will-change: opacity, transform;
  }
  .scene-layer.active {
    visibility: visible;
    opacity: 1;
    z-index: 3;
  }
  .native-scene {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 6% 7% 15% 7%;
    text-align: center;
    background: linear-gradient(180deg, ${theme.bgTop} 0%, ${theme.bgMid} 58%, ${theme.bgBottom} 100%);
    color: ${theme.inkPrimary};
  }
  .native-scene .grid-bg {
    position: absolute;
    inset: 0;
    background-image:
      linear-gradient(${theme.gridColor} 1px, transparent 1px),
      linear-gradient(90deg, ${theme.gridColor} 1px, transparent 1px);
    background-size: 36px 36px;
    pointer-events: none;
  }
  .native-title-ring {
    width: 240px;
    height: 240px;
    border-radius: 50%;
    background: radial-gradient(circle, ${theme.accent}33 0%, transparent 72%);
    position: absolute;
    pointer-events: none;
  }
  .native-title-h1 {
    position: relative;
    font-size: 34px;
    font-weight: 800;
    line-height: 1.24;
    max-width: 82%;
    margin-bottom: 14px;
    color: ${theme.inkPrimary};
  }
  .native-title-sub {
    position: relative;
    font-size: 16px;
    font-weight: 500;
    color: ${theme.inkSecondary};
    max-width: 78%;
    line-height: 1.45;
  }
  .native-photo-img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    transition: transform 0.15s linear;
  }
  .top-progress {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 3px;
    background: rgba(255, 255, 255, 0.08);
    z-index: 15;
    pointer-events: none;
  }
  .top-progress-fill {
    height: 100%;
    width: 0%;
    background: var(--accent);
    box-shadow: 0 0 10px var(--accent);
  }
  .brand-kit {
    position: absolute;
    top: 14px;
    right: 14px;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 5px 10px;
    border-radius: 10px;
    background: rgba(15, 23, 42, 0.56);
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    border: 1px solid rgba(255, 255, 255, 0.14);
    color: #F8FAFC;
    font-size: 11px;
    z-index: 18;
    pointer-events: none;
  }
  .brand-kit.left { right: auto; left: 14px; }
  .brand-kit img { width: 24px; height: 24px; object-fit: contain; }

  .subtitle-overlay {
    position: absolute;
    left: 50%;
    transform: translateX(-50%);
    bottom: ${subtitleBottomPct}%;
    max-width: 86%;
    padding: 7px 16px;
    border-radius: 12px;
    text-align: center;
    z-index: 20;
    pointer-events: none;
    line-height: 1.3;
    transition: opacity 0.15s ease;
    ${subCss}
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    box-shadow: 0 10px 28px rgba(0,0,0,0.32);
  }
  .sub-w-box { background: #7C3AED; color: #FFFFFF; padding: 1px 6px; border-radius: 6px; display: inline-block; }
  .sub-w-gold { color: #FDE047; }
  .sub-w-dim { color: #CBD5E1; }
  .subtitle-primary { font-size: 17px; font-weight: 700; }
  .subtitle-secondary { font-size: 12px; font-weight: 500; opacity: 0.85; margin-top: 2px; }
  .stage-logical:not(.is-portrait) .subtitle-overlay.is-bilingual {
    bottom: ${Math.min(subtitleBottomPct, 2)}%;
    padding: 5px 14px;
    line-height: 1.24;
  }
  .stage-logical:not(.is-portrait) .subtitle-overlay.is-bilingual .subtitle-primary { font-size: 15px; }
  .stage-logical:not(.is-portrait) .subtitle-overlay.is-bilingual .subtitle-secondary { font-size: 11.5px; margin-top: 1px; }
  .stage-logical.is-portrait .subtitle-overlay {
    max-width: 92%;
    padding: 7px 14px;
    border-radius: 12px;
  }
  .stage-logical.is-portrait .subtitle-primary { font-size: 18px; }
  .stage-logical.is-portrait .subtitle-secondary { font-size: 13px; }

  /* macOS VisionOS Liquid Glass Play Overlay — dead-centered horizontally & vertically in both 16:9 and 9:16 */
  .big-play-overlay {
    /* Keep paused experiments clickable; only the compact Play controls
       should receive clicks, not an invisible viewport-sized hit area. */
    pointer-events: none;
    position: absolute;
    inset: 0;
    z-index: 30;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 0 14px;
    gap: 10px;
    background: radial-gradient(circle at 50% 50%, rgba(6, 10, 22, 0.28) 0%, rgba(6, 10, 22, 0.14) 55%, rgba(6, 10, 22, 0.24) 100%);
    cursor: pointer;
    transition: opacity 0.25s ease;
  }
  .big-play-overlay.hidden { opacity: 0; pointer-events: none; }
  .big-play-overlay.hidden .big-play-btn,
  .big-play-overlay.hidden .big-play-label { pointer-events: none; }
  .big-play-btn {
    pointer-events: auto;
    width: 54px;
    height: 54px;
    border-radius: 50%;
    border: 1.5px solid rgba(255, 255, 255, 0.42);
    background: linear-gradient(145deg, rgba(255, 255, 255, 0.26) 0%, rgba(255, 255, 255, 0.12) 100%);
    backdrop-filter: blur(22px) saturate(180%);
    -webkit-backdrop-filter: blur(22px) saturate(180%);
    color: #FFFFFF;
    display: flex;
    align-items: center;
    justify-content: center;
    padding-left: 3px;
    box-shadow:
      inset 0 1.5px 1px rgba(255, 255, 255, 0.45),
      0 14px 34px rgba(0, 0, 0, 0.42),
      0 0 24px rgba(56, 189, 248, 0.24);
    transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), background 0.2s ease, box-shadow 0.2s ease;
  }
  .big-play-btn .ic { width: 22px; height: 22px; filter: drop-shadow(0 2px 6px rgba(0,0,0,0.35)); }
  .big-play-overlay:hover .big-play-btn {
    transform: scale(1.08);
    background: linear-gradient(145deg, rgba(255, 255, 255, 0.34) 0%, rgba(255, 255, 255, 0.16) 100%);
    box-shadow:
      inset 0 1.5px 1px rgba(255, 255, 255, 0.55),
      0 22px 48px rgba(0, 0, 0, 0.52),
      0 0 36px rgba(56, 189, 248, 0.38);
  }
  .big-play-label {
    pointer-events: auto;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    max-width: 82%;
    text-align: center;
    font-size: 10.5px;
    font-weight: 600;
    letter-spacing: 0.01em;
    color: rgba(248, 250, 252, 0.9);
    background: rgba(15, 23, 42, 0.58);
    backdrop-filter: blur(16px) saturate(160%);
    -webkit-backdrop-filter: blur(16px) saturate(160%);
    border: 1px solid rgba(255, 255, 255, 0.14);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.15), 0 6px 18px rgba(0,0,0,0.32);
    padding: 3px 10px;
    border-radius: 999px;
  }
  .big-play-label .ic { width: 11px; height: 11px; flex-shrink: 0; color: var(--accent); }

  /* Floating macOS Glass Chapters Sidebar */
  .chapters-drawer {
    width: 292px;
    margin: 12px 14px 12px 0;
    border-radius: 16px;
    background: var(--glass-bg);
    backdrop-filter: blur(26px) saturate(185%);
    -webkit-backdrop-filter: blur(26px) saturate(185%);
    border: 1px solid var(--glass-border);
    box-shadow: var(--glass-highlight), 0 18px 44px rgba(0, 0, 0, 0.42);
    display: flex;
    flex-direction: column;
    overflow: hidden;
    flex-shrink: 0;
  }
  .chapters-drawer.closed { display: none; }
  .chapters-head {
    padding: 12px 12px 12px 14px;
    font-size: 12.5px;
    font-weight: 700;
    border-bottom: 1px solid rgba(255, 255, 255, 0.10);
    display: flex;
    justify-content: space-between;
    align-items: center;
    color: #F8FAFC;
  }
  .chapters-head-title {
    display: inline-flex;
    align-items: center;
    gap: 7px;
  }
  .chapters-head-title .ic { color: var(--accent); }
  .chapters-list {
    flex: 1;
    overflow-y: auto;
    padding: 8px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .chapters-list::-webkit-scrollbar { width: 5px; }
  .chapters-list::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.16); border-radius: 999px; }
  .chapter-item {
    text-align: left;
    border: 1px solid rgba(255, 255, 255, 0.08);
    background: rgba(255, 255, 255, 0.04);
    color: #E2E8F0;
    border-radius: 12px;
    padding: 9px 11px;
    cursor: pointer;
    transition: all 0.16s ease;
  }
  .chapter-item:hover {
    background: rgba(255, 255, 255, 0.10);
    border-color: rgba(255, 255, 255, 0.18);
  }
  .chapter-item.active {
    border-color: rgba(255, 255, 255, 0.28);
    background: linear-gradient(135deg, rgba(56, 189, 248, 0.22) 0%, rgba(255, 255, 255, 0.09) 100%);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.22);
  }
  .chapter-item .ch-row { display: flex; justify-content: space-between; align-items: center; font-size: 11.5px; font-weight: 700; gap: 6px; color: #F8FAFC; }
  .chapter-item .ch-dur { font-size: 10.5px; font-weight: 600; color: var(--muted); font-variant-numeric: tabular-nums; }
  .chapter-item .ch-nar { font-size: 10.5px; color: var(--muted); margin-top: 4px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; line-height: 1.4; }

  /* Slim Integrated Cinema Control Bar */
  .lms-controls {
    padding: 5px 14px 9px 14px;
    background: rgba(9, 13, 24, 0.88);
    backdrop-filter: blur(20px) saturate(170%);
    -webkit-backdrop-filter: blur(20px) saturate(170%);
    border-top: 1px solid rgba(255, 255, 255, 0.08);
    display: flex;
    flex-direction: column;
    gap: 6px;
    flex-shrink: 0;
    z-index: 35;
    transition: opacity 0.25s ease, transform 0.25s ease;
  }
  #lesson-explore:not([hidden]), #tone-lab:not([hidden]) {
    display:flex; align-items:center; gap:10px; color:#e2e8f0; font-size:13px;
  }
  #lesson-explore input, #tone-lab input { min-width:36px; flex:1; accent-color:#5eead4; }
  #tone-example { background:#fff; font:16px/1.4 sans-serif; padding:3px 10px; border-radius:4px; }
  @media(max-width:540px){ #tone-lab:not([hidden]) { flex-wrap:wrap; gap:4px; } }
  .scrubber-wrap {
    position: relative;
    height: 15px;
    display: flex;
    align-items: center;
    cursor: pointer;
  }
  .scrubber-track {
    position: relative;
    width: 100%;
    height: 4px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.16);
    transition: height 0.14s ease;
  }
  .scrubber-wrap:hover .scrubber-track { height: 6px; }
  .scrubber-fill {
    height: 100%;
    width: 0%;
    background: linear-gradient(90deg, var(--accent) 0%, #60A5FA 100%);
    border-radius: 999px;
    box-shadow: 0 0 10px rgba(56, 189, 248, 0.4);
    position: relative;
  }
  .scrubber-thumb {
    position: absolute;
    right: -6px;
    top: 50%;
    transform: translateY(-50%) scale(0.8);
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: #FFFFFF;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.5);
    transition: transform 0.15s ease;
    pointer-events: none;
  }
  .scrubber-wrap:hover .scrubber-thumb { transform: translateY(-50%) scale(1.1); }
  .scrubber-tick {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 2px;
    background: rgba(6, 10, 22, 0.72);
    pointer-events: none;
  }
  .controls-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: nowrap;
    min-width: 0;
  }
  .ctrl-group {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
  }
  .ctrl-group-right { flex-shrink: 0; }
  .btn-play {
    background: linear-gradient(135deg, var(--accent) 0%, #2563EB 100%);
    color: #FFFFFF;
    border: 1px solid rgba(255, 255, 255, 0.22);
    border-radius: 999px;
    height: 30px;
    padding: 0 13px;
    font-size: 11.5px;
    font-weight: 700;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    box-shadow: 0 4px 14px rgba(37, 99, 235, 0.3);
    transition: all 0.15s ease;
    flex-shrink: 0;
  }
  .btn-play:hover { filter: brightness(1.08); }
  .btn-play:active { transform: scale(0.96); }
  .btn-play .ic { width: 12px; height: 12px; }
  .time-label {
    font-family: ui-monospace, "SF Mono", SFMono-Regular, Menlo, monospace;
    font-size: 11px;
    font-weight: 600;
    color: rgba(248, 250, 252, 0.88);
    font-variant-numeric: tabular-nums;
    padding: 0 2px;
    white-space: nowrap;
    flex-shrink: 0;
  }
  .scene-indicator {
    font-size: 11px;
    color: var(--muted);
    font-weight: 500;
    max-width: 280px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    padding-left: 8px;
    border-left: 1px solid rgba(255, 255, 255, 0.12);
    min-width: 0;
  }

  /* Mobile Compact Mode (<= 640px): single clean row top & bottom, zero wrapping, zero truncation */
  @media (max-width: 640px) {
    .lms-topbar {
      height: 38px;
      padding: 0 8px;
      gap: 6px;
    }
    .lms-title { display: none; }
    .lms-top-actions {
      width: 100%;
      justify-content: space-between;
      gap: 5px;
    }
    .lms-top-right-group {
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }
    .btn-label-sm { display: none; }
    .stage-viewport { padding: 4px; }
    .stage-frame { border-radius: 10px; }
    .lms-controls {
      padding: 4px 10px 8px 10px;
      gap: 5px;
    }
    .btn-play {
      width: 30px;
      height: 30px;
      padding: 0;
    }
    .btn-play span { display: none; }
    .glass-btn {
      height: 28px;
      padding: 0 7px;
      font-size: 11px;
    }
    .glass-icon-btn { width: 28px; height: 28px; padding: 0; }
    #btn-speed .ic { display: none; }
    #btn-speed { padding: 0 7px; }
    .time-label { font-size: 10.5px; }
    .ctrl-group { gap: 4px; }
    .scene-indicator { display: none; }
    .chapters-drawer { position: absolute; right: 0; top: 0; bottom: 0; z-index: 45; width: 84vw; max-width: 300px; margin: 6px; }
  }

  /* True Edge-to-Edge Fullscreen Mode (PC & Mobile) — Minimal Auto-Hiding Floating Overlays */
  .lms-shell.is-fs {
    background: #000000;
  }
  .lms-shell.is-fs .lms-body {
    position: absolute;
    inset: 0;
    z-index: 1;
  }
  .lms-shell.is-fs .stage-viewport {
    padding: 0 !important;
  }
  .lms-shell.is-fs .stage-frame {
    border-radius: 0 !important;
    box-shadow: none !important;
  }
  .lms-shell.is-fs .lms-topbar {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 48px;
    padding: 6px 14px 10px;
    background: linear-gradient(180deg, rgba(3, 7, 16, 0.78) 0%, rgba(3, 7, 16, 0.28) 65%, transparent 100%);
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
    border-bottom: none;
  }
  .lms-shell.is-fs .lms-controls {
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    padding: 16px 14px 10px;
    background: linear-gradient(0deg, rgba(3, 7, 16, 0.86) 0%, rgba(3, 7, 16, 0.42) 68%, transparent 100%);
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
    border-top: none;
  }
  .lms-shell.is-fs .glass-btn {
    background: rgba(15, 23, 42, 0.52);
    border-color: rgba(255, 255, 255, 0.16);
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
  }
  .lms-shell.is-fs.fs-idle .lms-topbar,
  .lms-shell.is-fs.fs-idle .lms-controls {
    opacity: 0;
    pointer-events: none;
  }
  .lms-shell.is-fs.fs-idle { cursor: none; }

  /* Phone Fullscreen: ultra-clean minimal controls — hide ratio toggle, chapters & skip arrows so video fills screen cleanly */
  @media (max-width: 640px) {
    .lms-shell.is-fs .lms-topbar {
      height: auto;
      padding: max(10px, env(safe-area-inset-top)) 10px 14px;
    }
    .lms-shell.is-fs .seg-group,
    .lms-shell.is-fs #btn-evidence,
    .lms-shell.is-fs #btn-chapters,
    .lms-shell.is-fs #btn-prev,
    .lms-shell.is-fs #btn-next,
    .lms-shell.is-fs #btn-fs {
      display: none !important;
    }
    .lms-shell.is-fs .lms-top-actions {
      justify-content: flex-end;
    }
    .lms-shell.is-fs .btn-fs-exit-top {
      display: inline-flex;
    }
    .lms-shell.is-fs .glass-btn,
    .lms-shell.is-fs .glass-icon-btn {
      border-radius: 999px;
      height: 32px;
      min-width: 32px;
      background: rgba(10, 15, 28, 0.56);
    }
    .lms-shell.is-fs .lms-controls {
      padding: 14px 12px max(10px, env(safe-area-inset-bottom));
    }
  }
  .ev-body { flex: 1; overflow-y: auto; padding: 12px 14px; display: flex; flex-direction: column; gap: 10px; font-size: 12px; color: rgba(241, 245, 249, 0.9); }
  .ev-badge { display: inline-flex; align-items: center; gap: 6px; padding: 5px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; width: fit-content; }
  .ev-badge.ok { background: rgba(16, 185, 129, 0.16); color: #6ee7b7; border: 1px solid rgba(16, 185, 129, 0.35); }
  .ev-badge.note { background: rgba(245, 158, 11, 0.14); color: #fcd34d; border: 1px solid rgba(245, 158, 11, 0.32); }
  .ev-card { background: rgba(255, 255, 255, 0.04); border: 1px solid rgba(255, 255, 255, 0.09); border-radius: 10px; padding: 10px 11px; display: flex; flex-direction: column; gap: 6px; }
  .ev-label { font-size: 10px; font-weight: 800; letter-spacing: 0.06em; text-transform: uppercase; color: rgba(148, 163, 184, 0.85); }
  .ev-quote { font-size: 11.5px; line-height: 1.5; color: rgba(226, 232, 240, 0.88); border-left: 2px solid ${theme.accent}; padding-left: 8px; }
  .ev-list { margin: 0; padding-left: 16px; display: flex; flex-direction: column; gap: 4px; color: rgba(226, 232, 240, 0.86); line-height: 1.45; }
  .ev-list li { overflow-wrap: anywhere; word-break: break-word; }
</style>
</head>
<body>
<div class="lms-shell" id="lms-shell">
  <div class="share-toast" id="share-toast" role="status">${ICON.check}<span id="share-toast-text">Đã sao chép link chia sẻ!</span></div>
  <header class="lms-topbar">
    <div class="lms-title">
      <span class="lms-title-dot" aria-hidden="true"></span>
      <span id="hdr-title"></span>
    </div>
    <div class="lms-top-actions">
      <div class="seg-group" role="group" aria-label="Tỷ lệ khung hình">
        <button type="button" class="seg-btn" id="btn-ratio-169" title="Khung ngang 16:9">${ICON.monitor}<span>16:9</span></button>
        <button type="button" class="seg-btn" id="btn-ratio-916" title="Khung dọc 9:16">${ICON.smartphone}<span>9:16</span></button>
      </div>
      <div class="lms-top-right-group" style="display:inline-flex;align-items:center;gap:5px;">
        <button type="button" class="glass-btn" id="btn-share" title="Chia sẻ link bài giảng">${ICON.share2}<span class="btn-label-sm" id="btn-share-label">Chia sẻ</span></button>
        <div class="sub-menu-wrap" id="sub-menu-wrap">
          <button type="button" class="glass-btn active" id="btn-sub" title="Chọn ngôn ngữ hoặc Bật/Tắt phụ đề">${ICON.subtitles}<span class="btn-label-sm" id="btn-sub-label">Phụ đề</span></button>
          <div class="sub-menu hidden" id="sub-menu" role="menu" aria-label="Chọn ngôn ngữ phụ đề"></div>
        </div>
        <button type="button" class="glass-btn" id="btn-evidence" title="Xem nguồn tài liệu &amp; giả định mô hình">${ICON.shieldCheck}<span class="btn-label-sm">Nguồn</span></button>
        <button type="button" class="glass-btn" id="btn-chapters" title="Mở mục lục các cảnh">${ICON.listVideo}<span class="btn-label-sm">Mục lục</span></button>
        <button type="button" class="glass-btn glass-icon-btn btn-fs-exit-top" id="btn-fs-top" title="Thoát toàn màn hình">${ICON.minimize}</button>
      </div>
    </div>
  </header>

  <div class="lms-body">
    <div class="stage-viewport" id="stage-viewport">
      <div class="stage-frame" id="stage-frame">
        ${options?.preview ? '<div style="position:absolute;left:1%;top:1%;z-index:10000;background:#192437dd;color:#fff;font:600 12px sans-serif;padding:4px 8px;pointer-events:none">BẢN XEM TRƯỚC</div>' : ''}
        <div class="stage-logical" id="stage-logical">
          <div class="top-progress"><div class="top-progress-fill" id="top-progress-fill"></div></div>
          <div id="brand-kit-slot"></div>
          <div class="subtitle-overlay" id="subtitle-overlay">
            <div class="subtitle-primary" id="sub-primary"></div>
            <div class="subtitle-secondary" id="sub-secondary" style="display:none"></div>
          </div>
        </div>
        <div class="big-play-overlay" id="big-play-overlay">
          <div class="big-play-btn">${ICON.play}</div>
          <div class="big-play-label">${ICON.volume2}<span>Nhấn để phát có âm thanh</span></div>
        </div>
      </div>
    </div>

    <aside class="chapters-drawer closed" id="chapters-drawer">
      <div class="chapters-head">
        <span class="chapters-head-title">${ICON.listVideo}<span id="chapters-count">Mục lục bài giảng</span></span>
        <button type="button" class="glass-btn glass-icon-btn" id="btn-close-chapters" title="Đóng mục lục">${ICON.close}</button>
      </div>
      <div class="chapters-list" id="chapters-list"></div>
    </aside>

    <aside class="chapters-drawer closed" id="evidence-drawer" aria-label="Nguồn và giả định mô hình">
      <div class="chapters-head">
        <span class="chapters-head-title">${ICON.shieldCheck}<span>Nguồn &amp; Giả định</span></span>
        <button type="button" class="glass-btn glass-icon-btn" id="btn-close-evidence" title="Đóng bảng nguồn">${ICON.close}</button>
      </div>
      <div class="ev-body" id="evidence-body"></div>
    </aside>
  </div>

  <footer class="lms-controls">
    <div id="lesson-explore" hidden>
      <label for="local-phase">Tua trong cảnh</label>
      <input type="range" id="local-phase" min="0" max="1000" step="1" value="0">
      <button type="button" class="glass-btn" id="reset-phase">Từ đầu cảnh</button>
    </div>
    <div id="tone-lab" hidden>
      <label for="tone-slider">Thử màu chữ</label>
      <input type="range" id="tone-slider" min="0" max="255" step="1" value="128">
      <span id="tone-example">Chú thích</span>
      <output for="tone-slider" id="tone-result"></output>
      <button type="button" class="glass-btn" id="reset-tone">Đặt lại</button>
    </div>
    <div class="scrubber-wrap" id="scrubber-wrap">
      <div class="scrubber-track" id="scrubber-track">
        <div class="scrubber-fill" id="scrubber-fill"><div class="scrubber-thumb"></div></div>
      </div>
    </div>
    <div class="controls-row">
      <div class="ctrl-group">
        <button type="button" class="btn-play" id="btn-play" aria-label="Phát hoặc tạm dừng">${ICON.play}<span>Phát</span></button>
        <button type="button" class="glass-btn glass-icon-btn" id="btn-prev" title="Cảnh trước (←)">${ICON.skipBack}</button>
        <button type="button" class="glass-btn glass-icon-btn" id="btn-next" title="Cảnh tiếp theo (→)">${ICON.skipForward}</button>
        <span class="time-label" id="time-label">00:00 / 00:00</span>
        <span class="scene-indicator" id="scene-indicator"></span>
      </div>
      <div class="ctrl-group ctrl-group-right">
        <button type="button" class="glass-btn" id="btn-speed" title="Đổi tốc độ phát">${ICON.gauge}<span id="btn-speed-label">1.0x</span></button>
        <button type="button" class="glass-btn glass-icon-btn" id="btn-mute" title="Bật/Tắt âm thanh">${ICON.volume2}</button>
        <button type="button" class="glass-btn glass-icon-btn" id="btn-fs" title="Toàn màn hình (F)">${ICON.maximize}</button>
      </div>
    </div>
  </footer>
</div>

<audio id="lms-audio" preload="auto"></audio>

<script>
(function(){
  var DATA = ${safeInlineJson(payload)};
  var BUNDLE_GZ = ${JSON.stringify(bundleGz)};
  var SHARED_BLOCKS = {};
  var VENDORS = {};
  var VENDOR_TOKEN = ${JSON.stringify(LMS_VENDOR_TOKEN)};
  var ICONS = ${safeInlineJson({
    play: ICON.play,
    pause: ICON.pause,
    volume2: ICON.volume2,
    volumeX: ICON.volumeX,
    maximize: ICON.maximize,
    minimize: ICON.minimize,
    share2: ICON.share2,
    check: ICON.check,
  })};

  function utf8ToBase64(str) {
    var bytes = new TextEncoder().encode(str);
    var chunks = [];
    for (var i = 0; i < bytes.length; i += 0x8000) {
      chunks.push(String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)));
    }
    return btoa(chunks.join(''));
  }

  function inflateRuntimeBundle() {
    if (!BUNDLE_GZ || typeof DecompressionStream !== 'function') {
      return Promise.resolve();
    }
    var bin = atob(BUNDLE_GZ);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    var ds = new DecompressionStream('gzip');
    var stream = new Response(bytes).body.pipeThrough(ds);
    return new Response(stream).text().then(function(txt) {
      var parsed = JSON.parse(txt);
      SHARED_BLOCKS = parsed.sharedBlocks || {};
      var beatHtmls = parsed.beatHtmls || {};
      if (DATA && Array.isArray(DATA.beats)) {
        DATA.beats.forEach(function(b) {
          if (!b.h5Html && beatHtmls[b.id]) b.h5Html = beatHtmls[b.id];
        });
      }
      var rawV = parsed.vendors || {};
      Object.keys(rawV).forEach(function(k) {
        var mime = k.endsWith('.css') ? 'text/css;charset=utf-8' : 'text/javascript;charset=utf-8';
        VENDORS[k] = 'data:' + mime + ';base64,' + utf8ToBase64(rawV[k]);
      });
    });
  }

  // Expand deduplicated shared runtime blocks + replace __LMS_VENDOR__/<key> with pre-encoded data: URIs
  // (works 100% in sandbox="allow-scripts", file://, and Moodle/Canvas LMS!)
  function resolveH5VendorUrls(html) {
    var out = html;
    Object.keys(SHARED_BLOCKS).forEach(function(tok) {
      if (out.indexOf(tok) !== -1) {
        out = out.split(tok).join(SHARED_BLOCKS[tok]);
      }
    });
    Object.keys(VENDORS).forEach(function(key) {
      out = out.split(VENDOR_TOKEN + '/' + key).join(VENDORS[key]);
    });
    return out;
  }

  var state = {
    aspectRatio: DATA.aspectRatio || '16:9',
    playing: false,
    globalMs: 0,
    activeBeatIdx: -1,
    speed: 1.0,
    muted: false,
    showSub: true,
    subtitleMode: DATA.subtitleMode || 'vi',
    rafId: null,
    lastTs: 0,
  };

  var SPEEDS = [0.75, 1.0, 1.25, 1.5];
  var audioEl = document.getElementById('lms-audio');
  var viewportEl = document.getElementById('stage-viewport');
  var frameEl = document.getElementById('stage-frame');
  var logicalEl = document.getElementById('stage-logical');
  var subOverlay = document.getElementById('subtitle-overlay');
  var subPrimary = document.getElementById('sub-primary');
  var subSecondary = document.getElementById('sub-secondary');
  var topFill = document.getElementById('top-progress-fill');
  var scrubWrap = document.getElementById('scrubber-wrap');
  var scrubTrack = document.getElementById('scrubber-track');
  var scrubFill = document.getElementById('scrubber-fill');
  var timeLabel = document.getElementById('time-label');
  var sceneInd = document.getElementById('scene-indicator');
  var bigOverlay = document.getElementById('big-play-overlay');
  var btnPlay = document.getElementById('btn-play');
  var btnSpeed = document.getElementById('btn-speed');
  var btnSpeedLabel = document.getElementById('btn-speed-label');
  var btnMute = document.getElementById('btn-mute');
  var btnSub = document.getElementById('btn-sub');
  var btnSubLabel = document.getElementById('btn-sub-label');
  var subMenu = document.getElementById('sub-menu');
  var subMenuWrap = document.getElementById('sub-menu-wrap');
  var shellEl = document.getElementById('lms-shell');
  var btnChapters = document.getElementById('btn-chapters');
  var btnEvidence = document.getElementById('btn-evidence');
  var evidenceDrawer = document.getElementById('evidence-drawer');
  var evidenceBody = document.getElementById('evidence-body');
  var btnShare = document.getElementById('btn-share');
  var btnFs = document.getElementById('btn-fs');
  var btnFsTop = document.getElementById('btn-fs-top');
  var shareToast = document.getElementById('share-toast');
  var btn169 = document.getElementById('btn-ratio-169');
  var btn916 = document.getElementById('btn-ratio-916');
  var drawer = document.getElementById('chapters-drawer');

  document.getElementById('hdr-title').textContent = DATA.title;
  document.getElementById('chapters-count').textContent = 'Mục lục (' + DATA.beats.length + ' cảnh)';

  // Brand Kit
  if (DATA.brandKit && DATA.brandKit.enabled) {
    var bk = document.createElement('div');
    bk.className = 'brand-kit' + (DATA.brandKit.logoPosition === 'top-left' ? ' left' : '');
    if (DATA.brandKit.logoDataUrl) {
      var img = document.createElement('img');
      img.src = DATA.brandKit.logoDataUrl;
      bk.appendChild(img);
    }
    var meta = document.createElement('div');
    var line1 = document.createElement('div');
    line1.style.fontWeight = '700';
    line1.textContent = DATA.brandKit.facultyName || DATA.brandKit.schoolName || '';
    meta.appendChild(line1);
    if (DATA.brandKit.lecturerName) {
      var line2 = document.createElement('div');
      line2.style.fontSize = '9.5px';
      line2.style.opacity = '0.85';
      line2.textContent = 'GV: ' + DATA.brandKit.lecturerName;
      meta.appendChild(line2);
    }
    bk.appendChild(meta);
    document.getElementById('brand-kit-slot').appendChild(bk);
  }

  // Mount chapter ticks + list
  var chList = document.getElementById('chapters-list');
  var chButtons = [];
  DATA.beats.forEach(function(b, idx) {
    if (idx > 0 && DATA.totalDurationMs > 0) {
      var tick = document.createElement('div');
      tick.className = 'scrubber-tick';
      tick.style.left = ((b.startMs / DATA.totalDurationMs) * 100).toFixed(2) + '%';
      scrubTrack.appendChild(tick);
    }
    var item = document.createElement('button');
    item.type = 'button';
    item.className = 'chapter-item';
    item.innerHTML =
      '<div class="ch-row"><span>' + (idx + 1) + '. ' + b.title.replace(/</g, '&lt;') + '</span><span class="ch-dur">' + (b.durationMs / 1000).toFixed(1) + 's</span></div>' +
      '<div class="ch-nar">' + b.narration.replace(/</g, '&lt;') + '</div>';
    item.addEventListener('click', function() {
      seekGlobal(b.startMs + 20, true);
    });
    chList.appendChild(item);
    chButtons.push(item);
  });

  // Exact Studio-Parity Canvas 2D Renderer for title-card (3D rotating polyhedron + 12 orbiting particles + corner brackets), image-focus (Ken Burns + annotations) & diagram-2d!
  function easeOutCubic(t) {
    var c = Math.max(0, Math.min(1, t));
    return 1 - Math.pow(1 - c, 3);
  }
  ${pileRenderer}
  function drawRoundedRect(ctx, x, y, w, h, r) {
    var rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }
  function wrapTextLines(ctx, text, maxWidth, maxLines) {
    var words = String(text || '').trim().split(/\\s+/).filter(Boolean);
    if (!words.length) return [];
    var lines = [];
    var cur = words[0];
    for (var i = 1; i < words.length; i++) {
      var cand = cur + ' ' + words[i];
      if (ctx.measureText(cand).width <= maxWidth) {
        cur = cand;
      } else {
        lines.push(cur);
        cur = words[i];
        if (lines.length >= maxLines - 1) {
          var rest = [cur].concat(words.slice(i + 1)).join(' ');
          var clipped = rest;
          while (clipped.length > 4 && ctx.measureText(clipped + '…').width > maxWidth) {
            clipped = clipped.slice(0, -1).trimEnd();
          }
          lines.push(clipped === rest ? rest : clipped + '…');
          return lines;
        }
      }
    }
    lines.push(cur);
    return lines;
  }
  function drawPaperBg(ctx, width, height, theme) {
    var grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, theme.bgTop);
    grad.addColorStop(0.55, theme.bgMid);
    grad.addColorStop(1, theme.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    ctx.save();
    ctx.strokeStyle = theme.gridColor;
    ctx.lineWidth = 1;
    var step = Math.round(Math.min(width, height) / 14);
    for (var x = step; x < width; x += step) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
    }
    for (var y = step; y < height; y += step) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
    }
    ctx.restore();
  }
  function easeInOutQuad(t) {
    var c = Math.max(0, Math.min(1, t));
    return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
  }
  function inferPhotoOverlay(domain, title) {
    var hay = String((domain || '') + ' ' + (title || '')).toLowerCase();
    if (/nội thất|phối màu|60-30-10|indochine|vật liệu|phòng/.test(hay)) return 'color-palette-60-30-10';
    if (/nắng|gió|thông gió|giếng trời|lam chắn/.test(hay)) return 'sun-wind-analysis';
    if (/trước.*sau|cải tạo|before|after/.test(hay)) return 'before-after-split';
    if (/kiến trúc|quy hoạch|tỷ lệ|mặt tiền|công trình/.test(hay)) return 'golden-ratio';
    if (/du lịch|hội an|chùa cầu|di sản|tour|khách sạn|văn hóa/.test(hay)) return 'landmark-hud';
    if (/xây dựng|móng|kết cấu|y khoa|kỹ thuật|cơ khí/.test(hay)) return 'technical-scan';
    return 'clean-editorial';
  }
  function computePhotoRect(imgW, imgH, width, height, beat, zoom) {
    var imgRatio = Math.max(1, imgW) / Math.max(1, imgH);
    var canvasRatio = width / Math.max(1, height);
    var isVertical = height > width;
    var safeZoom = Math.max(1, zoom || 1);
    var fx = beat.focusX != null ? beat.focusX : 0.5;
    var fy = beat.focusY != null ? beat.focusY : 0.45;
    if (Math.abs(imgRatio - canvasRatio) <= 0.08) {
      var drawW = width, drawH = height;
      if (imgRatio > canvasRatio) { drawH = height; drawW = height * imgRatio; }
      else { drawW = width; drawH = width / imgRatio; }
      var scaledW = drawW * safeZoom;
      var scaledH = drawH * safeZoom;
      return {
        x: Math.max(width - scaledW, Math.min(0, width * 0.5 - scaledW * fx)),
        y: Math.max(height - scaledH, Math.min(0, height * 0.48 - scaledH * fy)),
        w: scaledW,
        h: scaledH,
        isLetterboxed: false
      };
    }
    var safeW = width * 0.94;
    var safeH = height * (isVertical ? 0.62 : 0.80);
    var baseW = safeW;
    var baseH = safeW / imgRatio;
    if (baseH > safeH) { baseH = safeH; baseW = safeH * imgRatio; }
    var sw = baseW * safeZoom;
    var sh = baseH * safeZoom;
    var panStrength = Math.min(1, (safeZoom - 1) / 0.25);
    var effFx = 0.5 + (fx - 0.5) * panStrength;
    var effFy = 0.5 + (fy - 0.5) * panStrength;
    var x = width * 0.5 - sw * effFx;
    var y = height * (isVertical ? 0.44 : 0.49) - sh * effFy;
    x = sw >= width ? Math.max(width - sw, Math.min(0, x)) : (width - sw) / 2;
    var minTop = height * (isVertical ? 0.08 : 0.085);
    var maxBottom = height * (isVertical ? 0.78 : 0.90);
    if (sh >= height) y = Math.max(height - sh, Math.min(0, y));
    else if (sh <= maxBottom - minTop) y = Math.max(minTop, Math.min(maxBottom - sh, y));
    else y = Math.max(height - sh, Math.min(0, y));
    return { x: x, y: y, w: sw, h: sh, isLetterboxed: sw < width - 2 || sh < height - 2 };
  }
  function drawFittedPhotoLms(ctx, img, width, height, beat, zoom) {
    var rect = computePhotoRect(img.naturalWidth, img.naturalHeight, width, height, beat, zoom);
    if (rect.isLetterboxed) {
      var imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
      ctx.save();
      ctx.globalAlpha = 0.28;
      var bgW = height * imgRatio;
      ctx.drawImage(img, (width - bgW) / 2, 0, bgW, height);
      ctx.restore();
    }
    ctx.drawImage(img, rect.x, rect.y, rect.w, rect.h);
    return rect;
  }
  var paletteMemo = new WeakMap();
  function extractPaletteLms(img) {
    var hit = paletteMemo.get(img);
    if (hit) return hit;
    var fb = ['#EAE0D0', '#7C5332', '#C98A2C'];
    try {
      var off = document.createElement('canvas');
      off.width = 32; off.height = 32;
      var octx = off.getContext('2d');
      if (!octx) return fb;
      octx.drawImage(img, 0, 0, 32, 32);
      var px = octx.getImageData(0, 0, 32, 32).data;
      var buckets = {};
      for (var i = 0; i < px.length; i += 4) {
        if (px[i + 3] < 180) continue;
        var key = (Math.round(px[i] / 28) * 28) + ',' + (Math.round(px[i + 1] / 28) * 28) + ',' + (Math.round(px[i + 2] / 28) * 28);
        if (!buckets[key]) buckets[key] = { c: 0, r: 0, g: 0, b: 0 };
        buckets[key].c++; buckets[key].r += px[i]; buckets[key].g += px[i + 1]; buckets[key].b += px[i + 2];
      }
      var arr = Object.keys(buckets).map(function(k) {
        var b = buckets[k];
        return { c: b.c, r: b.r / b.c, g: b.g / b.c, b: b.b / b.c };
      }).sort(function(a, b) { return b.c - a.c; });
      var chosen = [];
      for (var j = 0; j < arr.length && chosen.length < 3; j++) {
        var cand = arr[j];
        var ok = chosen.every(function(x) { return Math.hypot(x.r - cand.r, x.g - cand.g, x.b - cand.b) >= 58; });
        if (ok) chosen.push(cand);
      }
      while (chosen.length < 3 && arr.length > chosen.length) chosen.push(arr[chosen.length]);
      var toHex = function(o, d) {
        if (!o) return d;
        var h = function(n) { return Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0'); };
        return ('#' + h(o.r) + h(o.g) + h(o.b)).toUpperCase();
      };
      var res = [toHex(chosen[0], fb[0]), toHex(chosen[1], fb[1]), toHex(chosen[2], fb[2])];
      paletteMemo.set(img, res);
      return res;
    } catch (e) { return fb; }
  }
  function drawGoldenRatioLms(ctx, width, height, progress, minSide) {
    var enter = easeOutCubic(Math.min(1, progress * 1.9));
    var padX = width * 0.07, padY = height * 0.12;
    var boxW = width - padX * 2, boxH = height * 0.63;
    var vx1 = padX + boxW * 0.382, vx2 = padX + boxW * 0.618;
    var hy1 = padY + boxH * 0.382, hy2 = padY + boxH * 0.618;
    ctx.save();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.78)';
    ctx.lineWidth = Math.max(1.5, minSide * 0.0024);
    ctx.strokeRect(padX, padY, boxW, boxH);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(vx1, padY); ctx.lineTo(vx1, padY + boxH * enter);
    ctx.moveTo(vx2, padY); ctx.lineTo(vx2, padY + boxH * enter);
    ctx.moveTo(padX, hy1); ctx.lineTo(padX + boxW * enter, hy1);
    ctx.moveTo(padX, hy2); ctx.lineTo(padX + boxW * enter, hy2);
    ctx.stroke();
    ctx.setLineDash([]);
    var spProg = easeOutCubic(Math.max(0, Math.min(1, (progress - 0.15) * 1.45)));
    if (spProg > 0.02) {
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = Math.max(2.2, minSide * 0.0038);
      ctx.shadowColor = 'rgba(250, 204, 21, 0.45)';
      ctx.shadowBlur = 10;
      var r0 = Math.min(boxW * 0.58, boxH * 0.88);
      ctx.beginPath();
      var steps = Math.round(90 * spProg);
      var cx = vx2, cy = hy1 + boxH * 0.08;
      for (var i = 0; i <= steps; i++) {
        var t = i / 90, ang = Math.PI + t * Math.PI * 2.4, rad = r0 * Math.pow(0.618, t * 2.4);
        var px = cx + Math.cos(ang) * rad, py = cy + Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.shadowColor = 'transparent';
      ctx.beginPath(); ctx.arc(vx2, hy1, Math.max(5, minSide * 0.011), 0, Math.PI * 2);
      ctx.fillStyle = '#FDE047'; ctx.fill();
      ctx.strokeStyle = '#1E293B'; ctx.lineWidth = 2; ctx.stroke();
    }
    var bf = Math.round(minSide * 0.021);
    ctx.font = '800 ' + bf + 'px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    var badge = 'φ = 1.618 • LƯỚI TỶ LỆ VÀNG';
    var bw = ctx.measureText(badge).width + bf * 1.6, bh = bf * 1.9;
    drawRoundedRect(ctx, padX + 6, padY + 6, bw, bh, 8);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)'; ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.8)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = '#FDE047'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(badge, padX + 6 + bf * 0.8, padY + 6 + bh / 2 + 1);
    ctx.restore();
  }
  function drawSunWindLms(ctx, width, height, progress, minSide) {
    var enter = easeOutCubic(Math.min(1, progress * 2.0));
    ctx.save();
    var sunX = width * 0.84, sunY = height * 0.17, sunR = Math.max(16, minSide * 0.036);
    var glow = ctx.createRadialGradient(sunX, sunY, sunR * 0.2, sunX, sunY, sunR * 3.2);
    glow.addColorStop(0, 'rgba(250, 204, 21, 0.78)');
    glow.addColorStop(0.45, 'rgba(245, 158, 11, 0.28)');
    glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(sunX, sunY, sunR * 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    ctx.fillStyle = '#FDE047'; ctx.fill();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.82)';
    ctx.lineWidth = Math.max(2, minSide * 0.0035);
    ctx.setLineDash([10, 8]);
    ctx.lineDashOffset = -progress * 110;
    for (var i = -1; i <= 1; i++) {
      var sx = sunX - sunR * 0.9 + i * sunR * 0.65, sy = sunY + sunR * 0.85;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - width * 0.32 * enter, sy + height * 0.24 * enter); ctx.stroke();
    }
    ctx.setLineDash([]);
    var drawWind = function(yOff, phase) {
      var x0 = width * 0.08, y0 = height * (0.58 + yOff);
      var cx1 = width * 0.36, cy1 = height * (0.62 + yOff);
      var cx2 = width * 0.54, cy2 = height * (0.44 + yOff);
      var x1 = width * 0.62, y1 = height * (0.24 + yOff * 0.5);
      var wGrad = ctx.createLinearGradient(x0, y0, x1, y1);
      wGrad.addColorStop(0, 'rgba(56, 189, 248, 0.92)');
      wGrad.addColorStop(0.65, 'rgba(14, 165, 233, 0.85)');
      wGrad.addColorStop(1, 'rgba(249, 115, 22, 0.88)');
      ctx.strokeStyle = wGrad;
      ctx.lineWidth = Math.max(2.6, minSide * 0.005);
      ctx.lineCap = 'round';
      ctx.setLineDash([16, 12]);
      ctx.lineDashOffset = -(progress * 180 + phase * 40);
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.bezierCurveTo(cx1, cy1, cx2, cy2, x1, y1); ctx.stroke();
      ctx.setLineDash([]);
      var t = (progress * 1.15 + phase) % 1, mt = 1 - t;
      var bx = mt*mt*mt*x0 + 3*mt*mt*t*cx1 + 3*mt*t*t*cx2 + t*t*t*x1;
      var by = mt*mt*mt*y0 + 3*mt*mt*t*cy1 + 3*mt*t*t*cy2 + t*t*t*y1;
      ctx.beginPath(); ctx.arc(bx, by, Math.max(4.5, minSide * 0.009), 0, Math.PI * 2);
      ctx.fillStyle = t > 0.7 ? '#FB923C' : '#38BDF8'; ctx.fill();
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.5; ctx.stroke();
    };
    drawWind(0, 0);
    drawWind(0.06, 0.48);
    var f = Math.round(minSide * 0.021);
    ctx.font = '700 ' + f + 'px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    var label = '☀ Bức xạ nắng  •  〰 Đối lưu gió mát';
    var lw = ctx.measureText(label).width + f * 1.6, lh = f * 1.95;
    drawRoundedRect(ctx, width * 0.06, height * 0.12, lw, lh, 8);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)'; ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = '#F8FAFC'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(label, width * 0.06 + f * 0.8, height * 0.12 + lh / 2 + 1);
    ctx.restore();
  }
  function drawColorPaletteLms(ctx, width, height, progress, minSide, img) {
    var pal = extractPaletteLms(img);
    var enter = easeOutCubic(Math.min(1, progress * 2.1));
    ctx.save();
    var cardW = Math.min(width * 0.88, minSide * 0.92), cardH = Math.round(minSide * 0.19);
    var cardX = (width - cardW) / 2, cardY = height * 0.62 + (1 - enter) * 24;
    ctx.globalAlpha = enter;
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 14);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.5; ctx.stroke();
    var tf = Math.round(minSide * 0.02);
    ctx.font = '700 ' + tf + 'px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillStyle = '#E2E8F0'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText('BẢNG MÀU THỰC TẾ TRÍCH TỪ ẢNH (60 – 30 – 10)', cardX + 14, cardY + 10);
    var barX = cardX + 14, barY = cardY + tf + 18, barW = cardW - 28, barH = Math.max(14, Math.round(cardH * 0.22));
    ctx.fillStyle = pal[0]; drawRoundedRect(ctx, barX, barY, Math.max(4, barW * 0.6 * Math.min(1, progress * 2.4)), barH, 6); ctx.fill();
    ctx.fillStyle = pal[1]; ctx.fillRect(barX + barW * 0.6, barY, Math.max(0, barW * 0.3 * Math.max(0, Math.min(1, progress * 2.4 - 0.25))), barH);
    ctx.fillStyle = pal[2]; drawRoundedRect(ctx, barX + barW * 0.9, barY, Math.max(0, barW * 0.1 * Math.max(0, Math.min(1, progress * 2.4 - 0.5))), barH, 6); ctx.fill();
    var swatches = [{ c: pal[0], p: '60% Chủ đạo' }, { c: pal[1], p: '30% Thứ cấp' }, { c: pal[2], p: '10% Điểm nhấn' }];
    var swY = barY + barH + 10, swF = Math.round(minSide * 0.019), step = barW / 3;
    swatches.forEach(function(sw, idx) {
      var sx = barX + idx * step, dr = Math.max(7, minSide * 0.014);
      ctx.beginPath(); ctx.arc(sx + dr, swY + dr, dr, 0, Math.PI * 2);
      ctx.fillStyle = sw.c; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.font = '700 ' + swF + 'px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.fillStyle = '#FFFFFF'; ctx.textBaseline = 'top'; ctx.fillText(sw.p, sx + dr * 2 + 7, swY - 1);
      ctx.font = '600 ' + Math.round(swF * 0.9) + 'px monospace';
      ctx.fillStyle = '#CBD5E1'; ctx.fillText(sw.c, sx + dr * 2 + 7, swY + swF + 2);
    });
    ctx.restore();
  }
  function drawLandmarkHudLms(ctx, width, height, beat, progress, theme, minSide) {
    var enter = easeOutCubic(Math.min(1, progress * 2.0));
    ctx.save();
    var mx = width * 0.05, my = height * 0.08, bl = minSide * 0.045;
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = Math.max(2, minSide * 0.003);
    ctx.beginPath();
    ctx.moveTo(mx, my + bl); ctx.lineTo(mx, my); ctx.lineTo(mx + bl, my);
    ctx.moveTo(width - mx - bl, my); ctx.lineTo(width - mx, my); ctx.lineTo(width - mx, my + bl);
    ctx.stroke();
    var cardW = Math.min(width * 0.72, minSide * 0.76);
    var tags = (beat.diagramLabels || []).slice(0, 2);
    var titleF = Math.round(minSide * 0.025), subF = Math.round(minSide * 0.019);
    var cardH = titleF * 2.1 + (tags.length ? subF * 1.8 : 0) + 16;
    var cardX = width * 0.055, cardY = height * 0.65 - cardH * 0.35 + (1 - enter) * 18;
    ctx.globalAlpha = enter;
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 12);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)'; ctx.fill();
    drawRoundedRect(ctx, cardX, cardY, 5, cardH, 3);
    ctx.fillStyle = theme.accent; ctx.fill();
    ctx.font = '700 ' + titleF + 'px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText('📍 ' + String(beat.title || '').slice(0, 34), cardX + 16, cardY + 12, cardW - 28);
    if (tags.length) {
      ctx.font = '500 ' + subF + 'px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.fillStyle = '#CBD5E1';
      ctx.fillText(tags.join('  •  '), cardX + 16, cardY + 16 + titleF * 1.35, cardW - 28);
    }
    ctx.restore();
  }
  function drawCalloutPillLms(ctx, cx, cy, label, color, width, minSide) {
    var fontSize = Math.round(minSide * (width === minSide ? 0.042 : 0.03));
    ctx.font = '700 ' + fontSize + 'px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    var padX = fontSize * 0.72, padY = fontSize * 0.42;
    var textW = ctx.measureText(label).width;
    var w = Math.min(width * 0.84, textW + padX * 2);
    var h = fontSize + padY * 2;
    var clampedX = Math.max(16, Math.min(width - w - 16, cx - w / 2));
    var clampedY = Math.max(20, cy - h / 2);
    drawRoundedRect(ctx, clampedX, clampedY, w, h, 10);
    ctx.fillStyle = '#FFF9F0';
    ctx.shadowColor = 'rgba(0,0,0,0.14)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = color; ctx.lineWidth = Math.max(2, minSide * 0.003); ctx.stroke();
    ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, clampedX + w / 2, clampedY + h / 2 + 1, w - padX);
  }
  function drawStudioAnnotations(ctx, width, height, annotations, progress, theme, coordRect) {
    if (!annotations || !annotations.length) return;
    var minSide = Math.min(width, height);
    var anim = easeOutCubic(Math.min(1, progress * 2.0));
    var rx = coordRect ? coordRect.x : 0;
    var ry = coordRect ? coordRect.y : 0;
    var rw = coordRect ? coordRect.w : width;
    var rh = coordRect ? coordRect.h : height;
    var refMin = Math.min(rw, rh);
    annotations.forEach(function(ann) {
      var ax = rx + (ann.x != null ? ann.x : 0.5) * rw;
      var ay = ry + (ann.y != null ? ann.y : 0.5) * rh;
      var color = ann.color || '#C2410C';
      ctx.save();
      if (ann.type === 'spotlight' || ann.type === 'laserCursor') {
        var pulse = 1 + 0.1 * Math.sin(progress * Math.PI * 7);
        var rad = (ann.radius != null ? ann.radius : (ann.type === 'laserCursor' ? 0.034 : 0.095)) * refMin * pulse;
        ctx.beginPath(); ctx.arc(ax, ay, rad, 0, Math.PI * 2);
        ctx.fillStyle = ann.type === 'laserCursor' ? 'rgba(239, 68, 68, 0.34)' : 'rgba(249, 115, 22, 0.16)';
        ctx.fill();
        ctx.strokeStyle = color; ctx.lineWidth = Math.max(3.5, minSide * 0.005); ctx.stroke();
        if (ann.type === 'laserCursor') {
          ctx.beginPath(); ctx.arc(ax, ay, rad * 0.4, 0, Math.PI * 2);
          ctx.fillStyle = '#EF4444'; ctx.fill();
        }
        if (ann.label) drawCalloutPillLms(ctx, ax, ay - rad - 24, ann.label, color, width, minSide);
      } else if (ann.type === 'stressBulb') {
        var sPulse = 1 + 0.05 * Math.sin(progress * Math.PI * 6);
        var sr = (ann.radius || 0.12) * refMin * (0.7 + 0.3 * anim) * sPulse;
        for (var si = 3; si >= 1; si--) {
          ctx.beginPath(); ctx.ellipse(ax, ay, sr * (0.45 + si * 0.25), sr * (0.55 + si * 0.28), 0, 0, Math.PI * 2);
          ctx.fillStyle = si === 3 ? 'rgba(239,68,68,0.2)' : si === 2 ? 'rgba(234,88,12,0.28)' : 'rgba(185,28,28,0.36)';
          ctx.fill();
        }
        if (ann.label) drawCalloutPillLms(ctx, ax + sr * 0.85, ay, ann.label, color, width, minSide);
      } else if (ann.type === 'dashedBox') {
        var bw = (ann.w != null ? ann.w : 0.42) * rw;
        var bh = (ann.h != null ? ann.h : 0.28) * rh;
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(3.5, minSide * 0.005);
        ctx.setLineDash([16, 10]);
        ctx.lineDashOffset = -progress * 80;
        ctx.globalAlpha = anim;
        ctx.strokeRect(ax, ay, bw, bh);
        ctx.setLineDash([]);
        if (ann.label) drawCalloutPillLms(ctx, ax + bw / 2, Math.max(24, ay - 16), ann.label, color, width, minSide);
      } else if (ann.type === 'arrow') {
        var bx = rx + (ann.x2 != null ? ann.x2 : Math.min(0.88, (ann.x || 0.5) + 0.14)) * rw;
        var by = ry + (ann.y2 != null ? ann.y2 : Math.min(0.74, (ann.y || 0.5) + 0.12)) * rh;
        var curX = ax + (bx - ax) * anim;
        var curY = ay + (by - ay) * anim;
        ctx.strokeStyle = color; ctx.fillStyle = color;
        ctx.lineWidth = Math.max(4.5, minSide * 0.0075); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(curX, curY); ctx.stroke();
        var ang = Math.atan2(by - ay, bx - ax), hLen = Math.max(14, minSide * 0.024);
        ctx.beginPath();
        ctx.moveTo(curX, curY);
        ctx.lineTo(curX - hLen * Math.cos(ang - Math.PI / 6), curY - hLen * Math.sin(ang - Math.PI / 6));
        ctx.lineTo(curX - hLen * Math.cos(ang + Math.PI / 6), curY - hLen * Math.sin(ang + Math.PI / 6));
        ctx.closePath(); ctx.fill();
        if (ann.label) drawCalloutPillLms(ctx, ax, ay - 26, ann.label, color, width, minSide);
      } else if (ann.type === 'callout' && ann.label) {
        ctx.globalAlpha = anim;
        drawCalloutPillLms(ctx, ax, ay, ann.label, color, width, minSide);
      }
      ctx.restore();
    });
  }
  function drawNativeCanvasBeat(node, progress) {
    var canvas = node.el;
    var beat = node.beat;
    var isV = state.aspectRatio === '9:16';
    var width = isV ? 540 : 960;
    var height = isV ? 960 : 540;
    var dpr = 2;
    if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
      canvas.width = width * dpr;
      canvas.height = height * dpr;
    }
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var theme = DATA.theme;
    var minSide = Math.min(width, height);

    if (beat.visualMode === 'image-focus' && node.img && node.img.complete && node.img.naturalWidth > 0) {
      ctx.fillStyle = '#141418';
      ctx.fillRect(0, 0, width, height);
      var eased = easeInOutQuad(progress);
      var zoom = (beat.zoomFrom || 1) + ((beat.zoomTo || 1.14) - (beat.zoomFrom || 1)) * eased;
      var overlayMode = beat.photoOverlay || inferPhotoOverlay(DATA.domain, beat.title);
      var photoRect;

      var getLmsBullets = function(b, maxN) {
        var cleanL = (b.diagramLabels || []).map(function(s) { return String(s || '').trim(); }).filter(function(s) { return s.length > 2; });
        if (cleanL.length >= 2) return cleanL.slice(0, maxN);
        var parts = [];
        String(b.narration || '').split(/[.!?;]+/).forEach(function(sent) {
          var t = sent.trim();
          if (!t) return;
          if (t.length <= 78) {
            parts.push(t);
          } else {
            t.split(/,\s+/).forEach(function(cl) {
              var c = cl.trim();
              if (c) parts.push(c);
            });
          }
        });
        var fromNarr = parts
          .filter(function(s) { return s.length >= 10; })
          .map(function(s) { return s.length > 76 ? (s.slice(0, 73).trim() + '…') : s; })
          .slice(0, maxN);
        if (fromNarr.length >= 2) return fromNarr;
        if (cleanL.length > 0) return cleanL.slice(0, maxN);
        return [b.title || 'Trọng tâm bài học'];
      };

      var imgAspect = node.img ? (node.img.naturalWidth / Math.max(1, node.img.naturalHeight)) : 1.33;
      var isPdfFigure = /^asset_[a-z0-9]+_img_\d+$/i.test(String(beat.assetId || '')) ||
        (node.img && Math.max(node.img.naturalWidth, node.img.naturalHeight) < 420);
      if ((overlayMode === 'vox-spotlight' || overlayMode === 'blueprint-callout') && (isPdfFigure || imgAspect > 1.62)) {
        overlayMode = 'canva-split';
      }

      if (overlayMode === 'canva-split' || overlayMode === 'canva-split-right') {
        var mirrorSplit = overlayMode === 'canva-split-right';
        drawPaperBg(ctx, width, height, theme);
        var cEnter = easeOutCubic(Math.min(1, progress * 2.2));
        var kb = 1 + 0.07 * eased;
        var pBox = isV
          ? (mirrorSplit ? { x: width * 0.052, y: height * 0.455, w: width * 0.896, h: height * 0.365 } : { x: width * 0.052, y: height * 0.045, w: width * 0.896, h: height * 0.365 })
          : (mirrorSplit ? { x: width * 0.472, y: height * 0.078, w: width * 0.492, h: height * 0.735 } : { x: width * 0.036, y: height * 0.078, w: width * 0.492, h: height * 0.735 });
        var cBox = isV
          ? (mirrorSplit ? { x: width * 0.052, y: height * 0.045, w: width * 0.896, h: height * 0.39 } : { x: width * 0.052, y: height * 0.432, w: width * 0.896, h: height * 0.39 })
          : (mirrorSplit ? { x: width * 0.036, y: height * 0.078, w: width * 0.412, h: height * 0.735 } : { x: width * 0.552, y: height * 0.078, w: width * 0.412, h: height * 0.735 });
        var rad = Math.round(minSide * 0.032);
        ctx.save();
        drawRoundedRect(ctx, pBox.x, pBox.y, pBox.w, pBox.h, rad);
        ctx.clip();
        var iR = node.img.naturalWidth / Math.max(1, node.img.naturalHeight);
        var bR = pBox.w / Math.max(1, pBox.h);
        var isWideDiag = isPdfFigure || ((!beat.imageSource || beat.imageSource === 'upload') && iR > Math.max(1.62, bR * 1.35));
        var dX = pBox.x, dY = pBox.y, dW = pBox.w, dH = pBox.h;
        if (isWideDiag) {
          ctx.fillStyle = '#FFFFFF'; ctx.fillRect(pBox.x, pBox.y, pBox.w, pBox.h);
          var diagPad = Math.round(minSide * 0.028);
          var maxUp = Math.max(node.img.naturalWidth, node.img.naturalHeight) < 320 ? 1.85 : 10;
          var fitSc = Math.min((pBox.w - diagPad * 2) / Math.max(1, node.img.naturalWidth), (pBox.h - diagPad * 2) / Math.max(1, node.img.naturalHeight), maxUp);
          dW = node.img.naturalWidth * fitSc; dH = node.img.naturalHeight * fitSc;
          dX = pBox.x + (pBox.w - dW) * 0.5; dY = pBox.y + (pBox.h - dH) * 0.5;
          ctx.drawImage(node.img, dX, dY, dW, dH);
        } else {
          if (iR > bR) { dH = pBox.h * kb; dW = dH * iR; } else { dW = pBox.w * kb; dH = dW / iR; }
          dX = pBox.x + (pBox.w - dW) * 0.5; dY = pBox.y + (pBox.h - dH) * 0.5;
          ctx.drawImage(node.img, dX, dY, dW, dH);
          var pScrim = ctx.createLinearGradient(0, pBox.y + pBox.h * 0.72, 0, pBox.y + pBox.h);
          pScrim.addColorStop(0, 'rgba(0,0,0,0)'); pScrim.addColorStop(1, 'rgba(15,23,42,0.58)');
          ctx.fillStyle = pScrim; ctx.fillRect(pBox.x, pBox.y + pBox.h * 0.72, pBox.w, pBox.h * 0.28);
        }
        var tF = Math.round(minSide * 0.019);
        ctx.font = '600 ' + tF + 'px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
        var tTxt = isWideDiag ? 'Sơ đồ giáo trình gốc' : (beat.imageSource === 'ai-generated' ? 'Minh họa ý tưởng AI' : 'Ảnh thực tế');
        var tW = ctx.measureText(tTxt).width + tF * 1.4, tH = tF * 1.75;
        drawRoundedRect(ctx, pBox.x + 12, pBox.y + pBox.h - tH - 12, tW, tH, tH / 2);
        ctx.fillStyle = 'rgba(15,23,42,0.72)'; ctx.fill();
        ctx.fillStyle = '#F8FAFC'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(tTxt, pBox.x + 12 + tW / 2, pBox.y + pBox.h - tH / 2 - 11.5);
        ctx.restore();
        ctx.save();
        drawRoundedRect(ctx, pBox.x, pBox.y, pBox.w, pBox.h, rad);
        ctx.strokeStyle = theme.isDark ? 'rgba(148,163,184,0.26)' : 'rgba(15,23,42,0.12)'; ctx.lineWidth = 1.5; ctx.stroke();
        var sOff = (1 - cEnter) * 16;
        ctx.globalAlpha = 0.25 + 0.75 * cEnter;
        drawRoundedRect(ctx, cBox.x, cBox.y + sOff, cBox.w, cBox.h, rad);
        ctx.fillStyle = theme.isDark ? 'rgba(15,23,42,0.88)' : 'rgba(255,255,255,0.96)'; ctx.fill();
        ctx.strokeStyle = theme.isDark ? 'rgba(148,163,184,0.24)' : 'rgba(15,23,42,0.12)'; ctx.stroke();
        ctx.save();
        drawRoundedRect(ctx, cBox.x, cBox.y + sOff, cBox.w, cBox.h, rad); ctx.clip();
        ctx.fillStyle = theme.accent; ctx.fillRect(cBox.x, cBox.y + sOff, cBox.w, Math.max(4, minSide * 0.009));
        ctx.restore();
        var padX = cBox.w * 0.075, inW = cBox.w - padX * 2, curY = cBox.y + sOff + cBox.h * 0.085;
        var bdg = (DATA.domain && DATA.domain !== 'auto' ? DATA.domain : 'TRỌNG TÂM BÀI HỌC').slice(0, 26).toUpperCase();
        var bdgF = Math.round(minSide * 0.022);
        ctx.font = '800 ' + bdgF + 'px -apple-system, BlinkMacSystemFont, "Be Vietnam Pro", "Segoe UI", sans-serif';
        var bdgW = Math.min(inW, ctx.measureText(bdg).width + bdgF * 1.6), bdgH = bdgF * 1.85;
        drawRoundedRect(ctx, cBox.x + padX, curY, bdgW, bdgH, bdgH / 2);
        ctx.fillStyle = theme.accent + '22'; ctx.fill();
        ctx.fillStyle = theme.accent; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(bdg, cBox.x + padX + bdgF * 0.8, curY + bdgH / 2 + 0.5, bdgW - bdgF);
        curY += bdgH + cBox.h * 0.042;
        var hdF = Math.round(minSide * (isV ? 0.040 : 0.044));
        ctx.font = '800 ' + hdF + 'px -apple-system, BlinkMacSystemFont, "Be Vietnam Pro", "Segoe UI", sans-serif';
        ctx.fillStyle = theme.inkPrimary; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        var hdLines = wrapTextLines(ctx, beat.title || '', inW, 2);
        hdLines.forEach(function(ln, li) { ctx.fillText(ln, cBox.x + padX, curY + li * hdF * 1.22); });
        curY += hdLines.length * hdF * 1.22 + cBox.h * 0.036;
        ctx.strokeStyle = theme.isDark ? 'rgba(148,163,184,0.22)' : 'rgba(15,23,42,0.1)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(cBox.x + padX, curY); ctx.lineTo(cBox.x + cBox.w - padX, curY); ctx.stroke();
        curY += cBox.h * 0.045;
        var pts = getLmsBullets(beat, 3);
        var avH = cBox.y + sOff + cBox.h - curY - cBox.h * 0.055;
        var itF = Math.round(minSide * (isV ? 0.029 : 0.031)), rGap = Math.round(minSide * 0.020);
        var rBgH = Math.min(Math.round(minSide * 0.115), Math.max(itF * 2.4, (avH - rGap * (pts.length - 1)) / Math.max(1, pts.length)));
        var totRH = rBgH * pts.length + rGap * Math.max(0, pts.length - 1);
        var rTop = curY + Math.max(0, (avH - totRH) * 0.45);
        var nR = Math.max(12, Math.round(itF * 0.78));
        pts.forEach(function(pt, idx) {
          var iP = easeOutCubic(Math.max(0, Math.min(1, (progress - (0.05 + idx * 0.12)) * 2.8)));
          var rY = rTop + idx * (rBgH + rGap) + (1 - iP) * 10;
          ctx.save(); ctx.globalAlpha = Math.max(0.28, iP) * (0.25 + 0.75 * cEnter);
          drawRoundedRect(ctx, cBox.x + padX, rY, inW, rBgH, 12);
          ctx.fillStyle = theme.isDark ? 'rgba(30,41,59,0.78)' : 'rgba(248,250,252,0.96)'; ctx.fill();
          ctx.strokeStyle = idx === 0 ? (theme.accent + '55') : (theme.isDark ? 'rgba(148,163,184,0.18)' : 'rgba(15,23,42,0.09)'); ctx.lineWidth = 1.2; ctx.stroke();
          var nCx = cBox.x + padX + nR + 12, nCy = rY + rBgH / 2;
          ctx.beginPath(); ctx.arc(nCx, nCy, nR, 0, Math.PI * 2);
          ctx.fillStyle = idx === 0 ? theme.accent : idx === 1 ? theme.secondaryAccent : '#10B981'; ctx.fill();
          ctx.fillStyle = '#FFFFFF'; ctx.font = '800 ' + Math.round(nR * 1.05) + 'px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(idx + 1), nCx, nCy + 0.5);
          ctx.font = '700 ' + itF + 'px -apple-system, BlinkMacSystemFont, "Be Vietnam Pro", "Segoe UI", sans-serif';
          ctx.fillStyle = theme.inkPrimary; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
          var tx = nCx + nR + 14, tw2 = cBox.x + cBox.w - padX - tx - 12;
          var wls = wrapTextLines(ctx, String(pt), tw2, 2);
          wls.forEach(function(wl, wi) { ctx.fillText(wl, tx, nCy + (wi - (wls.length - 1) / 2) * itF * 1.24); });
          ctx.restore();
        });
        ctx.restore();
        photoRect = isWideDiag
          ? { x: dX, y: dY, w: dW, h: dH, isLetterboxed: true }
          : { x: pBox.x, y: pBox.y, w: pBox.w, h: pBox.h, isLetterboxed: true };
        drawStudioAnnotations(ctx, width, height, beat.annotations, progress, theme, photoRect);
        return;
      }

      if (overlayMode === 'vox-spotlight' || overlayMode === 'magazine-hero' || overlayMode === 'polaroid-collage' || overlayMode === 'cinema-letterbox' || overlayMode === 'blueprint-callout') {
        var drawCov = function(imgEl, bx, by, bw, bh, zm, fpx, fpy) {
          var ir2 = imgEl.naturalWidth / Math.max(1, imgEl.naturalHeight);
          var br2 = bw / Math.max(1, bh);
          var dw2 = bw, dh2 = bh;
          if (ir2 > br2) { dh2 = bh * zm; dw2 = dh2 * ir2; } else { dw2 = bw * zm; dh2 = dw2 / ir2; }
          ctx.drawImage(imgEl, bx + (bw - dw2) * fpx, by + (bh - dh2) * fpy, dw2, dh2);
        };
        var lmsPts = getLmsBullets(beat, 3);
        var lmsEnter = easeOutCubic(Math.min(1, progress * 2.3));
        if (overlayMode === 'vox-spotlight') {
          ctx.save(); ctx.filter = 'brightness(0.42) grayscale(52%)'; drawCov(node.img, 0, 0, width, height, 1.04 + 0.05 * eased, 0.5, 0.5); ctx.filter = 'none'; ctx.restore();
          var vfx = isV ? Math.max(0.26, Math.min(0.74, beat.focusX != null ? beat.focusX : 0.5)) : Math.max(0.22, Math.min(0.29, (beat.focusX != null ? beat.focusX : 0.34) * 0.72));
          var vfy = Math.max(0.26, Math.min(isV ? 0.32 : 0.52, beat.focusY != null ? beat.focusY : 0.45));
          var vcx = width * vfx, vcy = height * vfy, vR = minSide * (isV ? 0.245 : 0.27) * (0.88 + 0.12 * lmsEnter);
          ctx.save(); ctx.beginPath(); ctx.arc(vcx, vcy, vR, 0, Math.PI * 2); ctx.clip();
          var mZm = 1.5, mIr = node.img.naturalWidth / Math.max(1, node.img.naturalHeight), mBr = width / Math.max(1, height);
          var mW = width, mH = height;
          if (mIr > mBr) { mH = height * mZm; mW = mH * mIr; } else { mW = width * mZm; mH = mW / mIr; }
          ctx.drawImage(node.img, vcx - (beat.focusX != null ? beat.focusX : 0.5) * mW, vcy - vfy * mH, mW, mH);
          ctx.restore();
          ctx.save();
          ctx.beginPath(); ctx.arc(vcx, vcy, vR, 0, Math.PI * 2); ctx.strokeStyle = theme.accent; ctx.lineWidth = Math.max(3, minSide * 0.0065); ctx.stroke();
          ctx.beginPath(); ctx.setLineDash([10, 8]); ctx.lineDashOffset = -progress * 90; ctx.arc(vcx, vcy, vR + Math.max(8, minSide * 0.018), 0, Math.PI * 2); ctx.strokeStyle = 'rgba(248,250,252,0.58)'; ctx.lineWidth = 1.6; ctx.stroke();
          ctx.restore();

          // Content-hugged, vertically centered floating dark glass card (Studio parity!)
          var vCardW = isV ? width * 0.88 : width * 0.445;
          var vPadX = Math.round(vCardW * 0.068), vPadY = Math.round(minSide * 0.042);
          var vDom = String(DATA.domain && DATA.domain !== 'auto' ? 'TIÊU ĐIỂM · ' + DATA.domain : 'TIÊU ĐIỂM PHÂN TÍCH').toUpperCase();
          var vBf = Math.round(minSide * (isV ? 0.021 : 0.022));
          var vTf = Math.round(minSide * (isV ? 0.042 : 0.046));
          var vPf = Math.round(minSide * (isV ? 0.027 : 0.030));
          var vRowH = Math.round(minSide * (isV ? 0.078 : 0.092));
          var vRowGap = Math.round(minSide * 0.018);
          ctx.save();
          ctx.font = '800 ' + vTf + 'px -apple-system, BlinkMacSystemFont, "Be Vietnam Pro", "Segoe UI", sans-serif';
          var vTL = wrapTextLines(ctx, beat.title || '', vCardW - vPadX * 2, 2);
          var vHdrH = vBf * 1.9 + vTL.length * vTf * 1.22 + minSide * 0.032;
          var vRowsH = lmsPts.length * vRowH + Math.max(0, lmsPts.length - 1) * vRowGap;
          var vCardH = Math.min(height * (isV ? 0.42 : 0.70), vPadY * 2 + vHdrH + vRowsH);
          var vCard = isV
            ? { x: width * 0.06, y: Math.max(vcy + vR + 24, height * 0.46), w: vCardW, h: vCardH }
            : { x: width * 0.505, y: Math.max(height * 0.09, (height * 0.86 - vCardH) / 2), w: vCardW, h: vCardH };

          // Leader line from lens rim to card edge
          var vSx = isV ? vcx : vcx + vR + 6, vSy = isV ? vcy + vR + 6 : vcy;
          var vEx = isV ? vCard.x + vCard.w * 0.5 : vCard.x, vEy = isV ? vCard.y : vCard.y + vCard.h * 0.44;
          var vMx = isV ? vSx : vSx + (vEx - vSx) * 0.5;
          ctx.strokeStyle = theme.accent; ctx.lineWidth = Math.max(2.4, minSide * 0.0045);
          ctx.beginPath(); ctx.moveTo(vSx, vSy); ctx.lineTo(vMx, vEy); ctx.lineTo(vEx, vEy); ctx.stroke();
          ctx.beginPath(); ctx.arc(vSx, vSy, 5.5, 0, Math.PI * 2); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.stroke();

          ctx.shadowColor = 'rgba(2,6,23,0.45)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
          drawRoundedRect(ctx, vCard.x, vCard.y, vCard.w, vCard.h, 18); ctx.fillStyle = 'rgba(15,23,42,0.90)'; ctx.fill();
          ctx.shadowColor = 'transparent'; ctx.strokeStyle = theme.accent + 'CC'; ctx.lineWidth = 1.8; ctx.stroke();
          drawRoundedRect(ctx, vCard.x + vPadX, vCard.y, vCard.w * 0.28, 4, 2); ctx.fillStyle = theme.accent; ctx.fill();

          var vY = vCard.y + vPadY;
          ctx.font = '800 ' + vBf + 'px -apple-system, BlinkMacSystemFont, "Be Vietnam Pro", "Segoe UI", sans-serif';
          ctx.fillStyle = theme.accent; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
          ctx.fillText(vDom, vCard.x + vPadX, vY, vCard.w - vPadX * 2);
          vY += vBf * 1.9;

          ctx.font = '800 ' + vTf + 'px -apple-system, BlinkMacSystemFont, "Be Vietnam Pro", "Segoe UI", sans-serif'; ctx.fillStyle = '#FFFFFF';
          vTL.forEach(function(l, i) { ctx.fillText(l, vCard.x + vPadX, vY + i * vTf * 1.22); });
          vY += vTL.length * vTf * 1.22 + minSide * 0.032;

          var vNumF = Math.round(vPf * 0.88);
          lmsPts.forEach(function(pt, i) {
            var ry = vY + i * (vRowH + vRowGap);
            var barC = i === 0 ? theme.accent : theme.secondaryAccent;
            drawRoundedRect(ctx, vCard.x + vPadX, ry, vCard.w - vPadX * 2, vRowH, 10);
            ctx.fillStyle = 'rgba(30,41,59,0.78)'; ctx.fill();
            ctx.strokeStyle = i === 0 ? (theme.accent + '66') : 'rgba(148,163,184,0.22)'; ctx.lineWidth = 1.2; ctx.stroke();
            drawRoundedRect(ctx, vCard.x + vPadX + 3, ry + 7, 4, vRowH - 14, 2); ctx.fillStyle = barC; ctx.fill();
            ctx.font = '900 ' + vNumF + 'px ui-monospace, SFMono-Regular, monospace'; ctx.fillStyle = barC; ctx.textBaseline = 'middle';
            var nX = vCard.x + vPadX + 18;
            ctx.fillText('0' + (i + 1), nX, ry + vRowH / 2 + 0.5);
            var tX = nX + vNumF * 1.85;
            var tW = Math.max(80, vCard.x + vCard.w - vPadX - tX - 12);
            ctx.font = '700 ' + vPf + 'px -apple-system, BlinkMacSystemFont, "Be Vietnam Pro", "Segoe UI", sans-serif'; ctx.fillStyle = '#F1F5F9';
            var wls = wrapTextLines(ctx, String(pt), tW, 2);
            var ls = vPf * 1.22;
            var sy = ry + vRowH / 2 - ((wls.length - 1) * ls) / 2;
            wls.forEach(function(wl, wi) { ctx.fillText(wl, tX, sy + wi * ls); });
          });
          ctx.restore();
          return;
        }
        if (overlayMode === 'magazine-hero') {
          drawCov(node.img, 0, 0, width, height, 1.03 + 0.08 * eased, 0.62, 0.45);
          var mScrim = isV ? ctx.createLinearGradient(0, height * 0.25, 0, height) : ctx.createLinearGradient(0, 0, width * 0.78, 0);
          mScrim.addColorStop(0, isV ? 'rgba(2,6,23,0.08)' : 'rgba(2,6,23,0.88)'); mScrim.addColorStop(1, isV ? 'rgba(2,6,23,0.92)' : 'rgba(2,6,23,0.08)');
          ctx.fillStyle = mScrim; ctx.fillRect(0, 0, width, height);
          var mx0 = width * 0.055, mw0 = isV ? width * 0.89 : width * 0.52;
          var mTag = String(DATA.domain && DATA.domain !== 'auto' ? DATA.domain : 'CHUYÊN ĐỀ NỔI BẬT').toUpperCase();
          var mTagF = Math.round(minSide * 0.022), mTagH = mTagF * 1.95;
          var mhF = Math.round(minSide * (isV ? 0.056 : 0.062)), mpF = Math.round(minSide * (isV ? 0.028 : 0.031));
          var mChipH = Math.round(minSide * (isV ? 0.076 : 0.090)), mChipGap = Math.round(minSide * 0.020);
          ctx.save();
          ctx.font = '900 ' + mhF + 'px -apple-system, BlinkMacSystemFont, "Be Vietnam Pro", "Segoe UI", sans-serif';
          var mHL = wrapTextLines(ctx, beat.title || '', mw0, 2);
          var mStackH = mTagH + minSide * 0.032 + mHL.length * mhF * 1.18 + minSide * 0.062 + lmsPts.length * mChipH + Math.max(0, lmsPts.length - 1) * mChipGap;
          var my0 = isV ? Math.max(height * 0.28, (height * 0.82 - mStackH) * 0.65) : Math.max(height * 0.08, (height * 0.86 - mStackH) / 2);

          ctx.font = '800 ' + mTagF + 'px -apple-system, BlinkMacSystemFont, "Be Vietnam Pro", "Segoe UI", sans-serif';
          var mTagW = Math.min(mw0, ctx.measureText(mTag).width + mTagF * 1.8);
          drawRoundedRect(ctx, mx0, my0, mTagW, mTagH, 6); ctx.fillStyle = theme.accent; ctx.fill();
          ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
          ctx.fillText(mTag, mx0 + mTagF * 0.9, my0 + mTagH / 2 + 0.5, mTagW - mTagF);
          my0 += mTagH + minSide * 0.032;

          ctx.font = '900 ' + mhF + 'px -apple-system, BlinkMacSystemFont, "Be Vietnam Pro", "Segoe UI", sans-serif'; ctx.fillStyle = '#FFFFFF'; ctx.textBaseline = 'top';
          mHL.forEach(function(l, i) { ctx.fillText(l, mx0, my0 + i * mhF * 1.18); });
          my0 += mHL.length * mhF * 1.18 + minSide * 0.024;
          ctx.fillStyle = theme.accent; drawRoundedRect(ctx, mx0, my0, Math.max(24, mw0 * 0.38 * lmsEnter), 4, 2); ctx.fill();
          my0 += minSide * 0.038;

          var mNumF = Math.round(mpF * 0.88);
          lmsPts.forEach(function(pt, i) {
            var py = my0 + i * (mChipH + mChipGap);
            var barC = i === 0 ? theme.accent : i === 1 ? theme.secondaryAccent : '#34D399';
            drawRoundedRect(ctx, mx0, py, mw0, mChipH, 12); ctx.fillStyle = 'rgba(15,23,42,0.76)'; ctx.fill();
            ctx.strokeStyle = i === 0 ? (theme.accent + '88') : 'rgba(255,255,255,0.20)'; ctx.lineWidth = 1.2; ctx.stroke();
            drawRoundedRect(ctx, mx0 + 3, py + 7, 4.5, mChipH - 14, 2.5); ctx.fillStyle = barC; ctx.fill();
            ctx.font = '900 ' + mNumF + 'px ui-monospace, SFMono-Regular, monospace'; ctx.fillStyle = barC; ctx.textBaseline = 'middle';
            ctx.fillText('0' + (i + 1), mx0 + 18, py + mChipH / 2 + 0.5);
            var tX = mx0 + 18 + mNumF * 1.85;
            ctx.font = '700 ' + mpF + 'px -apple-system, BlinkMacSystemFont, "Be Vietnam Pro", "Segoe UI", sans-serif'; ctx.fillStyle = '#F8FAFC';
            ctx.fillText(String(pt), tX, py + mChipH / 2 + 0.5, mw0 - (tX - mx0) - 14);
          });
          ctx.restore();
          return;
        }
        if (overlayMode === 'cinema-letterbox') {
          ctx.fillStyle = '#05070B'; ctx.fillRect(0, 0, width, height);
          var cTop = isV ? height * 0.14 : height * 0.105, cBot = isV ? height * 0.22 : height * 0.155, cVH = height - cTop - cBot;
          ctx.save(); ctx.beginPath(); ctx.rect(0, cTop, width, cVH); ctx.clip();
          drawCov(node.img, 0, cTop, width, cVH, 1.03 + 0.08 * eased, 0.5, 0.45);
          var cLtF = Math.round(minSide * 0.034), cSubF = Math.round(minSide * 0.021), cLtH = cLtF * 1.45 + cSubF * 1.5 + 16;
          var cLtY = cTop + cVH - cLtH - 18, cLtW = isV ? width * 0.88 : width * 0.58;
          drawRoundedRect(ctx, width * 0.04, cLtY, cLtW, cLtH, 10); ctx.fillStyle = 'rgba(2,6,23,0.76)'; ctx.fill();
          ctx.fillStyle = theme.accent; ctx.fillRect(width * 0.04, cLtY + 6, 5, cLtH - 12);
          ctx.font = '800 ' + cLtF + 'px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'; ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
          ctx.fillText(String(beat.title || ''), width * 0.04 + 16, cLtY + 10, cLtW - 24);
          ctx.font = '500 ' + cSubF + 'px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'; ctx.fillStyle = '#CBD5E1';
          ctx.fillText(lmsPts.slice(0, 2).join('  •  '), width * 0.04 + 16, cLtY + 12 + cLtF * 1.28, cLtW - 24);
          ctx.restore();
          return;
        }
        // polaroid-collage & blueprint-callout clean LMS parity
        drawPaperBg(ctx, width, height, theme);
        var pb2 = isV ? { x: width * 0.06, y: height * 0.08, w: width * 0.88, h: height * 0.36 } : { x: width * 0.045, y: height * 0.12, w: width * 0.46, h: height * 0.66 };
        ctx.save();
        if (overlayMode === 'polaroid-collage') {
          ctx.translate(pb2.x + pb2.w / 2, pb2.y + pb2.h / 2); ctx.rotate(-0.036);
          drawRoundedRect(ctx, -pb2.w / 2, -pb2.h / 2, pb2.w, pb2.h, 8); ctx.fillStyle = '#FFFFFF'; ctx.fill();
          ctx.beginPath(); ctx.rect(-pb2.w / 2 + 12, -pb2.h / 2 + 12, pb2.w - 24, pb2.h - 46); ctx.clip();
          drawCov(node.img, -pb2.w / 2 + 12, -pb2.h / 2 + 12, pb2.w - 24, pb2.h - 46, 1.04, 0.5, 0.5);
        } else {
          drawRoundedRect(ctx, pb2.x, pb2.y, pb2.w, pb2.h, 14); ctx.clip();
          var bpR = node.img.naturalWidth / Math.max(1, node.img.naturalHeight);
          var bpBR = pb2.w / Math.max(1, pb2.h);
          if (bpR > Math.max(1.62, bpBR * 1.35)) {
            ctx.fillStyle = '#FFFFFF'; ctx.fillRect(pb2.x, pb2.y, pb2.w, pb2.h);
            var bPad = Math.round(minSide * 0.025);
            var bDw = pb2.w - bPad * 2, bDh = bDw / bpR;
            if (bDh > pb2.h - bPad * 2) { bDh = pb2.h - bPad * 2; bDw = bDh * bpR; }
            ctx.drawImage(node.img, pb2.x + (pb2.w - bDw) / 2, pb2.y + (pb2.h - bDh) / 2, bDw, bDh);
          } else {
            drawCov(node.img, pb2.x, pb2.y, pb2.w, pb2.h, 1.04, 0.5, 0.5);
          }
        }
        ctx.restore();
        var nb2 = isV ? { x: width * 0.06, y: height * 0.46, w: width * 0.88, h: height * 0.36 } : { x: width * 0.535, y: height * 0.09, w: width * 0.415, h: height * 0.72 };
        var nBf = Math.round(minSide * 0.022), nTf = Math.round(minSide * (isV ? 0.040 : 0.046)), nPf = Math.round(minSide * (isV ? 0.028 : 0.031));
        var nCh = Math.round(minSide * (isV ? 0.074 : 0.092)), nGap = Math.round(minSide * 0.020);
        ctx.save();
        ctx.font = '800 ' + nTf + 'px -apple-system, BlinkMacSystemFont, "Be Vietnam Pro", "Segoe UI", sans-serif';
        var nTL = wrapTextLines(ctx, beat.title || '', nb2.w, 2);
        var nStackH = nBf * 1.9 + nTL.length * nTf * 1.22 + minSide * 0.036 + lmsPts.length * nCh + Math.max(0, lmsPts.length - 1) * nGap;
        var nY = isV ? nb2.y : (nb2.y + Math.max(0, (nb2.h - nStackH) * 0.48));
        var nTag = String(DATA.domain && DATA.domain !== 'auto' ? 'HỒ SƠ · ' + DATA.domain : 'GHI CHÚ NGHIÊN CỨU').toUpperCase();
        ctx.font = '800 ' + nBf + 'px -apple-system, BlinkMacSystemFont, "Be Vietnam Pro", "Segoe UI", sans-serif';
        ctx.fillStyle = theme.accent; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.fillText(nTag, nb2.x, nY, nb2.w); nY += nBf * 1.9;
        ctx.font = '800 ' + nTf + 'px -apple-system, BlinkMacSystemFont, "Be Vietnam Pro", "Segoe UI", sans-serif'; ctx.fillStyle = theme.inkPrimary;
        nTL.forEach(function(l, i) { ctx.fillText(l, nb2.x, nY + i * nTf * 1.22); });
        nY += nTL.length * nTf * 1.22 + minSide * 0.036;
        var nNumF = Math.round(nPf * 0.9);
        lmsPts.forEach(function(pt, i) {
          var ry = nY + i * (nCh + nGap);
          var barC = i === 0 ? theme.accent : i === 1 ? theme.secondaryAccent : '#10B981';
          drawRoundedRect(ctx, nb2.x, ry, nb2.w, nCh, 11); ctx.fillStyle = theme.isDark ? 'rgba(30,41,59,0.88)' : '#FFFFFF'; ctx.fill();
          ctx.strokeStyle = i === 0 ? (theme.accent + '77') : (theme.isDark ? 'rgba(148,163,184,0.22)' : 'rgba(15,23,42,0.12)'); ctx.lineWidth = 1.2; ctx.stroke();
          drawRoundedRect(ctx, nb2.x + 2, ry + 7, 5, nCh - 14, 2.5); ctx.fillStyle = barC; ctx.fill();
          ctx.font = '900 ' + nNumF + 'px ui-monospace, SFMono-Regular, monospace'; ctx.fillStyle = barC; ctx.textBaseline = 'middle';
          ctx.fillText('0' + (i + 1), nb2.x + 18, ry + nCh / 2 + 0.5);
          var tX = nb2.x + 18 + nNumF * 1.85;
          ctx.font = '700 ' + nPf + 'px -apple-system, BlinkMacSystemFont, "Be Vietnam Pro", "Segoe UI", sans-serif'; ctx.fillStyle = theme.inkPrimary;
          ctx.fillText(String(pt), tX, ry + nCh / 2 + 0.5, nb2.x + nb2.w - tX - 12);
        });
        ctx.restore();
        return;
      }

      if (overlayMode === 'infographic-reveal') {
        drawPaperBg(ctx, width, height, theme);
        var padX = width * 0.04, padTop = height * 0.13, padBot = height * 0.15;
        var fW = width - padX * 2, fH = height - padTop - padBot;
        var imgR = node.img.naturalWidth / Math.max(1, node.img.naturalHeight);
        var boxR = fW / Math.max(1, fH);
        var dW = fW, dH = fH;
        if (imgR > boxR) { dW = fW; dH = fW / imgR; } else { dH = fH; dW = fH * imgR; }
        var dX = padX + (fW - dW) * 0.5, dY = padTop + (fH - dH) * 0.5;
        ctx.save();
        drawRoundedRect(ctx, padX, padTop, fW, fH, 16);
        ctx.clip();
        ctx.drawImage(node.img, dX, dY, dW, dH);
        ctx.restore();
        var hdF2 = Math.round(minSide * 0.036);
        ctx.font = '800 ' + hdF2 + 'px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
        ctx.fillStyle = theme.inkPrimary;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(beat.title || '').slice(0, 60), width / 2, padTop * 0.56);
        return;
      }

      if (overlayMode === 'before-after-split') {
        var splitX = width * (0.18 + eased * 0.64);
        ctx.save();
        ctx.beginPath(); ctx.rect(0, 0, splitX, height); ctx.clip();
        if (!node.compareImg || !node.compareImg.complete || !node.compareImg.naturalWidth) {
          ctx.filter = 'grayscale(78%) brightness(0.86) contrast(0.95)';
        }
        photoRect = drawFittedPhotoLms(ctx, node.img, width, height, beat, zoom);
        ctx.filter = 'none';
        ctx.restore();
        ctx.save();
        ctx.beginPath(); ctx.rect(splitX, 0, width - splitX, height); ctx.clip();
        var afterImg = (node.compareImg && node.compareImg.complete && node.compareImg.naturalWidth > 0) ? node.compareImg : node.img;
        drawFittedPhotoLms(ctx, afterImg, width, height, beat, zoom);
        ctx.restore();
        ctx.save();
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = Math.max(3, minSide * 0.005);
        ctx.beginPath(); ctx.moveTo(splitX, 0); ctx.lineTo(splitX, height * 0.8); ctx.stroke();
        var hr = Math.max(14, minSide * 0.028), hy = height * 0.45;
        ctx.beginPath(); ctx.arc(splitX, hy, hr, 0, Math.PI * 2);
        ctx.fillStyle = theme.accent; ctx.fill(); ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.fillStyle = '#FFFFFF'; ctx.font = '800 ' + Math.round(hr * 0.8) + 'px system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('↔', splitX, hy + 1);
        var pf = Math.round(minSide * 0.022);
        ctx.font = '800 ' + pf + 'px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
        var drawPill = function(lbl, px, bg) {
          var pw = ctx.measureText(lbl).width + pf * 1.4, ph = pf * 1.85;
          drawRoundedRect(ctx, px, height * 0.13, pw, ph, 7);
          ctx.fillStyle = bg; ctx.fill(); ctx.fillStyle = '#FFFFFF';
          ctx.fillText(lbl, px + pw / 2, height * 0.13 + ph / 2 + 1);
        };
        drawPill('TRƯỚC', width * 0.05, 'rgba(30,41,59,0.82)');
        drawPill('SAU', width * 0.95 - (ctx.measureText('SAU').width + pf * 1.4), theme.accent);
        ctx.restore();
      } else {
        photoRect = drawFittedPhotoLms(ctx, node.img, width, height, beat, zoom);
        if (overlayMode === 'golden-ratio') drawGoldenRatioLms(ctx, width, height, progress, minSide);
        else if (overlayMode === 'sun-wind-analysis') drawSunWindLms(ctx, width, height, progress, minSide);
        else if (overlayMode === 'color-palette-60-30-10') drawColorPaletteLms(ctx, width, height, progress, minSide, node.img);
        else if (overlayMode === 'landmark-hud') drawLandmarkHudLms(ctx, width, height, beat, progress, theme, minSide);
        else if (overlayMode === 'technical-scan') {
          var scanY = height * (0.12 + ((progress * 1.35) % 1) * 0.62);
          var sg = ctx.createLinearGradient(0, scanY - 22, 0, scanY + 22);
          sg.addColorStop(0, 'rgba(56,189,248,0)'); sg.addColorStop(0.5, 'rgba(56,189,248,0.2)'); sg.addColorStop(1, 'rgba(56,189,248,0)');
          ctx.fillStyle = sg; ctx.fillRect(0, scanY - 22, width, 44);
          ctx.strokeStyle = 'rgba(125,211,252,0.5)'; ctx.lineWidth = Math.max(1.5, minSide * 0.0022);
          ctx.beginPath(); ctx.moveTo(width * 0.06, scanY); ctx.lineTo(width * 0.94, scanY); ctx.stroke();
          var tx = width * (beat.focusX != null ? beat.focusX : 0.5);
          var ty = height * Math.min(0.68, Math.max(0.18, beat.focusY != null ? beat.focusY : 0.45));
          ctx.save(); ctx.strokeStyle = theme.accent; ctx.lineWidth = Math.max(2, minSide * 0.0036); ctx.globalAlpha = 0.72;
          ctx.setLineDash([8, 6]); ctx.lineDashOffset = -progress * 70;
          ctx.beginPath(); ctx.arc(tx, ty, minSide * (0.07 + 0.01 * Math.sin(progress * Math.PI * 6)), 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
      }

      if (overlayMode !== 'landmark-hud') {
        var bTxt = String(beat.title || '').slice(0, 42), bFont = Math.round(minSide * 0.02);
        ctx.font = '700 ' + bFont + 'px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
        var bW = Math.min(width * 0.62, ctx.measureText(bTxt).width + bFont * 1.8), bH = bFont * 1.8;
        var bx = Math.max(14, width * 0.022), by = Math.max(10, height * 0.022);
        drawRoundedRect(ctx, bx, by, bW, bH, bH / 2);
        ctx.fillStyle = 'rgba(15,23,42,0.78)'; ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = '#F8FAFC'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(bTxt, bx + bW / 2, by + bH / 2 + 0.5, bW - bFont * 1.1);
      }

      var vig = ctx.createLinearGradient(0, height * 0.66, 0, height);
      vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.48)');
      ctx.fillStyle = vig; ctx.fillRect(0, height * 0.66, width, height * 0.34);

      drawStudioAnnotations(ctx, width, height, beat.annotations, progress, theme, photoRect);
      return;
    }

    if (beat.nativePileDiagram) {
      drawPaperBg(ctx, width, height, theme);
      drawPileGroup(ctx, width, height, beat, progress, theme);
      drawStudioAnnotations(ctx, width, height, beat.annotations, progress, theme, null);
      return;
    }
    if (beat.visualMode === 'diagram-2d') {
      // NEVER render fake 3-box template diagrams when a beat failed AI generation or hasn't been drawn!
      drawPaperBg(ctx, width, height, theme);
      var isErrBeat = Boolean(beat.h5TemplateId && String(beat.h5TemplateId).indexOf('error:') === 0);
      var cardW = Math.min(width * 0.84, 720);
      var cardH = Math.min(height * 0.52, 280);
      var cardX = (width - cardW) / 2;
      var cardY = (height - cardH) / 2 - height * 0.03;
      var strokeCol = isErrBeat ? '#EF4444' : '#F59E0B';
      ctx.save();
      drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 16);
      ctx.fillStyle = theme.isDark
        ? (isErrBeat ? 'rgba(127,29,29,0.26)' : 'rgba(30,41,59,0.88)')
        : (isErrBeat ? 'rgba(254,226,226,0.92)' : 'rgba(255,251,235,0.94)');
      ctx.fill();
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = strokeCol;
      ctx.font = '800 ' + Math.max(12, Math.round(minSide * 0.024)) + 'px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.fillText(isErrBeat ? '⚠ CẢNH CHƯA VẼ ĐƯỢC DO LỖI KẾT NỐI AI' : '⏳ CẢNH ĐANG CHỜ AI VẼ HOẠT HÌNH H5', width * 0.5, cardY + cardH * 0.22);
      ctx.fillStyle = theme.inkPrimary;
      ctx.font = '800 ' + Math.max(16, Math.round(minSide * 0.038)) + 'px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      var tLines = wrapTextLines(ctx, beat.title || '', cardW - 56, 2);
      tLines.forEach(function(tl, ti) {
        ctx.fillText(tl, width * 0.5, cardY + cardH * 0.46 + ti * Math.round(minSide * 0.048));
      });
      ctx.fillStyle = theme.inkSecondary || '#94A3B8';
      ctx.font = '500 ' + Math.max(12, Math.round(minSide * 0.024)) + 'px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      var msgTxt = isErrBeat
        ? ('Chi tiết: ' + String(beat.h5TemplateId).slice(6) + ' — Vui lòng mở Studio bấm "Vẽ lại cảnh lỗi".')
        : 'Vui lòng mở Studio bấm "Vẽ H5 cảnh này" để AI tạo hình minh họa đầy đủ.';
      var mLines = wrapTextLines(ctx, msgTxt, cardW - 60, 3);
      mLines.forEach(function(ml, mi) {
        ctx.fillText(ml, width * 0.5, cardY + cardH * 0.72 + mi * Math.round(minSide * 0.034));
      });
      ctx.restore();
      return;
    }

    // === 8 PRO BIG-STUDIO OPENING LAYOUTS + TOPIC MOTIFS (LMS 1:1 PARITY!) ===
    var enter = easeOutCubic(Math.min(1, progress * 2.3));
    var cx = width * 0.5;
    var rawTitle = (DATA.title || beat.title || '').replace(/\\.\\.\\.$/, '').trim();
    var labels = (beat.diagramLabels && beat.diagramLabels.length ? beat.diagramLabels : [beat.title]).slice(0, 3);
    var tmPreset = beat.titleMotionPreset || 'apple-keynote-kinetic';
    var domLbl = (DATA.domain && DATA.domain !== 'auto' ? DATA.domain : 'BÀI GIẢNG CHUYÊN ĐỀ').toUpperCase();

    if (tmPreset === 'fireship-terminal') {
      drawPaperBg(ctx, width, height, theme);
      var lBox = isV ? { x: width * 0.06, y: height * 0.07, w: width * 0.88, h: height * 0.36 } : { x: width * 0.055, y: height * 0.14, w: width * 0.46, h: height * 0.64 };
      var tBox = isV ? { x: width * 0.06, y: height * 0.45, w: width * 0.88, h: height * 0.34 } : { x: width * 0.545, y: height * 0.15, w: width * 0.405, h: height * 0.60 };
      ctx.save();
      ctx.fillStyle = theme.accent; drawRoundedRect(ctx, lBox.x, lBox.y + 4, 5, Math.min(lBox.h * 0.65, minSide * 0.38) * enter, 3); ctx.fill();
      var tx0 = lBox.x + 18, tw0 = lBox.w - 20, ty0 = lBox.y + (1 - enter) * 14;
      var tF1 = Math.round(minSide * (rawTitle.length > 42 ? 0.048 : 0.056));
      ctx.font = '800 ' + Math.round(minSide * 0.02) + 'px ui-monospace, monospace'; ctx.fillStyle = theme.accent; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillText('> ' + domLbl, tx0, ty0, tw0); ty0 += minSide * 0.04;
      ctx.font = '900 ' + tF1 + 'px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'; ctx.fillStyle = theme.inkPrimary;
      wrapTextLines(ctx, rawTitle, tw0, 3).forEach(function(ln, i) { ctx.fillText(ln, tx0, ty0 + i * tF1 * 1.22); });
      drawRoundedRect(ctx, tBox.x, tBox.y, tBox.w, tBox.h, 14); ctx.fillStyle = '#0D1117'; ctx.fill();
      ctx.strokeStyle = 'rgba(148,163,184,0.28)'; ctx.lineWidth = 1.4; ctx.stroke();
      ['#FF5F56', '#FFBD2E', '#27C93F'].forEach(function(c, i) { ctx.beginPath(); ctx.arc(tBox.x + 16 + i * 16, tBox.y + 15, 4.5, 0, Math.PI * 2); ctx.fillStyle = c; ctx.fill(); });
      var mF = Math.max(10, Math.round(Math.min(tBox.w, tBox.h) * 0.055));
      ctx.font = '600 ' + mF + 'px ui-monospace, monospace'; ctx.fillStyle = theme.accent;
      ctx.fillText('$ init lecture --live ▌', tBox.x + 18, tBox.y + 42, tBox.w - 32);
      labels.forEach(function(lb, idx) {
        ctx.fillStyle = '#34D399'; ctx.fillText('[OK]', tBox.x + 18, tBox.y + 72 + idx * mF * 1.9);
        ctx.fillStyle = '#E2E8F0'; ctx.fillText(String(lb).slice(0, 26), tBox.x + 18 + mF * 3.1, tBox.y + 72 + idx * mF * 1.9, tBox.w - 36 - mF * 3.1);
      });
      ctx.restore();
      return;
    }

    if ((beat.index === DATA.beats.length - 1 && DATA.beats.length >= 3) || /tổng kết|kết luận|kết thúc|ghi nhớ|kêu gọi hành động|cảm ơn|outro|takeaway|summary/i.test(beat.title || '')) {
      drawPaperBg(ctx, width, height, theme);
      var cPadX = width * 0.055, cPadT = height * 0.08, cPadB = height * 0.165;
      var cSW = width - cPadX * 2, cSH = height - cPadT - cPadB;
      ctx.save();
      ctx.strokeStyle = theme.isDark ? 'rgba(148,163,184,0.24)' : 'rgba(15,23,42,0.16)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(cPadX, cPadT); ctx.lineTo(cPadX + cSW, cPadT); ctx.moveTo(cPadX, cPadT + cSH); ctx.lineTo(cPadX + cSW, cPadT + cSH); ctx.stroke();
      var cBf = Math.round(minSide * 0.022), cBdg = 'TỔNG KẾT BÀI GIẢNG  ·  ' + domLbl;
      ctx.font = '800 ' + cBf + 'px -apple-system, BlinkMacSystemFont, "Be Vietnam Pro", "Segoe UI", sans-serif';
      var cBw = Math.min(cSW * 0.86, ctx.measureText(cBdg).width + cBf * 2.0), cBh = cBf * 2.0;
      var cTf = Math.round(minSide * (isV ? 0.052 : 0.058));
      ctx.font = '900 ' + cTf + 'px -apple-system, BlinkMacSystemFont, "Be Vietnam Pro", "Segoe UI", sans-serif';
      var cHL = wrapTextLines(ctx, String(beat.title || rawTitle), cSW * 0.88, 2);
      var cN = Math.max(1, labels.length), cGap = Math.round(minSide * 0.026);
      var cAH = isV ? Math.min(cSH * 0.50, cN * minSide * 0.14) : Math.round(minSide * 0.235);
      var cTot = cBh + minSide * 0.032 + cHL.length * cTf * 1.2 + minSide * 0.048 + cAH + minSide * 0.06;
      var cY = cPadT + Math.max(minSide * 0.03, (cSH - cTot) * 0.46);
      drawRoundedRect(ctx, cx - cBw / 2, cY, cBw, cBh, cBh / 2); ctx.fillStyle = theme.accent; ctx.fill();
      ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '800 ' + cBf + 'px -apple-system, BlinkMacSystemFont, "Be Vietnam Pro", "Segoe UI", sans-serif';
      ctx.fillText(cBdg, cx, cY + cBh / 2 + 0.5, cBw - cBf); cY += cBh + minSide * 0.032;
      ctx.font = '900 ' + cTf + 'px -apple-system, BlinkMacSystemFont, "Be Vietnam Pro", "Segoe UI", sans-serif'; ctx.fillStyle = theme.inkPrimary; ctx.textBaseline = 'top';
      cHL.forEach(function(ln, i) { ctx.fillText(ln, cx, cY + i * cTf * 1.2); }); cY += cHL.length * cTf * 1.2 + minSide * 0.048;
      var cNF = Math.round(minSide * (isV ? 0.042 : 0.048)), cLF = Math.round(minSide * (isV ? 0.029 : 0.033));
      labels.forEach(function(lb, idx) {
        var bCol = idx === 0 ? theme.accent : idx === 1 ? theme.secondaryAccent : '#10B981';
        var cw = isV ? cSW : (cSW - cGap * (cN - 1)) / cN, ch = isV ? (cAH - cGap * (cN - 1)) / cN : cAH;
        var rx = isV ? cPadX : cPadX + idx * (cw + cGap), ry = isV ? cY + idx * (ch + cGap) : cY;
        ctx.save();
        drawRoundedRect(ctx, rx, ry, cw, ch, 14); ctx.fillStyle = theme.isDark ? 'rgba(15,23,42,0.88)' : '#FFFFFF'; ctx.fill();
        ctx.strokeStyle = idx === 0 ? (theme.accent + '99') : (theme.isDark ? 'rgba(148,163,184,0.24)' : 'rgba(15,23,42,0.14)'); ctx.lineWidth = idx === 0 ? 2 : 1.4; ctx.stroke();
        if (isV) {
          drawRoundedRect(ctx, rx + 3, ry + 10, 5, ch - 20, 3); ctx.fillStyle = bCol; ctx.fill();
          ctx.font = '900 ' + cNF + 'px ui-monospace, monospace'; ctx.fillStyle = bCol; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
          ctx.fillText('0' + (idx + 1), rx + 20, ry + ch / 2 + 1);
          ctx.font = '800 ' + cLF + 'px -apple-system, BlinkMacSystemFont, "Be Vietnam Pro", "Segoe UI", sans-serif'; ctx.fillStyle = theme.inkPrimary;
          ctx.fillText(String(lb), rx + 20 + cNF * 1.65, ry + ch / 2 + 1, cw - cNF * 2.2 - 24);
        } else {
          drawRoundedRect(ctx, rx + 16, ry + 3, cw - 32, 5, 3); ctx.fillStyle = bCol; ctx.fill();
          ctx.font = '900 ' + cNF + 'px ui-monospace, monospace'; ctx.fillStyle = bCol; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
          ctx.fillText('0' + (idx + 1), rx + 18, ry + 18);
          ctx.font = '800 ' + cLF + 'px -apple-system, BlinkMacSystemFont, "Be Vietnam Pro", "Segoe UI", sans-serif'; ctx.fillStyle = theme.inkPrimary;
          wrapTextLines(ctx, String(lb), cw - 36, 3).forEach(function(wl, wi) { ctx.fillText(wl, rx + 18, ry + 26 + cNF * 1.15 + wi * cLF * 1.28); });
        }
        ctx.restore();
      });
      ctx.font = '700 ' + Math.round(minSide * 0.022) + 'px -apple-system, BlinkMacSystemFont, "Be Vietnam Pro", "Segoe UI", sans-serif';
      ctx.fillStyle = theme.inkSecondary; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillText('ỨNG DỤNG NGAY VÀO THỰC TIỄN HỌC PHẦN  ·  CẢM ƠN ĐÃ THEO DÕI', cx, cY + cAH + minSide * 0.036, cSW);
      ctx.restore();
      return;
    }

    if (tmPreset === 'vox-editorial-split' || tmPreset === 'teded-story-poster' || tmPreset === 'arch-blueprint-sheet' || tmPreset === 'swiss-bauhaus-grid') {
      drawPaperBg(ctx, width, height, theme);
      var padX = width * 0.05, padTop = height * 0.075, padBot = height * 0.165;
      var gridW = width - padX * 2, gridH = height - padTop - padBot;
      var splitX = padX + gridW * 0.56;
      var lx = padX, lw = isV ? gridW : gridW * 0.52;
      ctx.save();
      if (tmPreset === 'arch-blueprint-sheet') {
        ctx.strokeStyle = theme.accent; ctx.lineWidth = 1.8; ctx.strokeRect(width * 0.04, height * 0.06, width * 0.92, height * 0.78);
      } else {
        ctx.strokeStyle = theme.isDark ? 'rgba(148,163,184,0.28)' : 'rgba(15,23,42,0.18)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(padX, padTop); ctx.lineTo(padX + gridW, padTop);
        ctx.moveTo(padX, padTop + gridH); ctx.lineTo(padX + gridW, padTop + gridH);
        if (!isV) { ctx.moveTo(splitX, padTop); ctx.lineTo(splitX, padTop + gridH); }
        ctx.stroke();
      }
      var vfTag = Math.round(minSide * (isV ? 0.024 : 0.025));
      var vtF = Math.round(minSide * (isV ? (rawTitle.length > 42 ? 0.056 : 0.066) : (rawTitle.length > 42 ? 0.064 : 0.076)));
      ctx.font = '900 ' + vtF + 'px -apple-system, BlinkMacSystemFont, "Be Vietnam Pro", "Segoe UI", sans-serif';
      var vLines = wrapTextLines(ctx, rawTitle, lw, 3);
      var titleBlockH = vLines.length * vtF * 1.18;
      var badgeH = vfTag * 2.0;
      var totalLeftH = badgeH + minSide * 0.042 + titleBlockH + minSide * 0.095;
      var ly = isV ? padTop + minSide * 0.045 : padTop + Math.max(minSide * 0.04, (gridH - totalLeftH) * 0.48);

      ctx.font = '800 ' + vfTag + 'px -apple-system, BlinkMacSystemFont, "Be Vietnam Pro", "Segoe UI", sans-serif';
      var vtW = Math.min(lw, ctx.measureText(domLbl).width + vfTag * 1.8);
      drawRoundedRect(ctx, lx, ly, vtW, badgeH, 6); ctx.fillStyle = theme.accent; ctx.fill();
      ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(domLbl, lx + vfTag * 0.9, ly + badgeH / 2 + 0.5, vtW - vfTag * 1.4);
      ly += badgeH + minSide * 0.042;

      ctx.font = '900 ' + vtF + 'px -apple-system, BlinkMacSystemFont, "Be Vietnam Pro", "Segoe UI", sans-serif'; ctx.textBaseline = 'top';
      if (tmPreset === 'vox-editorial-split' && vLines[0]) {
        ctx.fillStyle = theme.accent + '38';
        ctx.fillRect(lx - 4, ly + vtF * 0.52, Math.min(lw, ctx.measureText(vLines[0]).width + 14) * enter, vtF * 0.52);
      }
      ctx.fillStyle = theme.inkPrimary;
      vLines.forEach(function(ln, i) { ctx.fillText(ln, lx, ly + i * vtF * 1.18); });
      ly += titleBlockH + minSide * 0.048;

      var ruleW = Math.max(24, Math.min(lw * 0.42, minSide * 0.28) * Math.max(0.4, enter));
      ctx.fillStyle = theme.accent; drawRoundedRect(ctx, lx, ly, ruleW, 4, 2); ctx.fill();
      var metaF = Math.round(minSide * 0.022);
      ctx.font = '700 ' + metaF + 'px -apple-system, BlinkMacSystemFont, "Be Vietnam Pro", "Segoe UI", sans-serif';
      ctx.fillStyle = theme.inkSecondary;
      ctx.fillText('BÀI GIẢNG CHUYÊN ĐỀ  ·  ' + labels.length + ' TRỌNG TÂM', lx, ly + 14, lw);

      // Balanced Right Column (16:9) or Bottom Stack (9:16): 3 Bold Elevated 01 / 02 / 03 Cards
      var colX = isV ? padX : splitX + gridW * 0.035;
      var colW = isV ? gridW : gridW * 0.405;
      var cardGap = Math.round(minSide * 0.026);
      var nItems = Math.max(1, labels.length);
      var availH = isV ? gridH * 0.44 : gridH * 0.82;
      var cardH = Math.min(Math.round(minSide * (isV ? 0.13 : 0.205)), Math.floor((availH - cardGap * (nItems - 1)) / nItems));
      var stackH = cardH * nItems + cardGap * (nItems - 1);
      var colTop = isV ? (padTop + gridH * 0.52) : (padTop + (gridH - stackH) / 2);
      var numF = Math.round(minSide * (isV ? 0.044 : 0.056));
      var viF = Math.round(minSide * (isV ? 0.030 : 0.036));
      labels.forEach(function(lb, idx) {
        var ry = colTop + idx * (cardH + cardGap);
        var barCol = idx === 0 ? theme.accent : theme.secondaryAccent;
        ctx.save();
        ctx.shadowColor = theme.isDark ? 'rgba(0,0,0,0.32)' : 'rgba(15,23,42,0.08)';
        ctx.shadowBlur = 12; ctx.shadowOffsetY = 4;
        drawRoundedRect(ctx, colX, ry, colW, cardH, 12);
        ctx.fillStyle = theme.isDark ? 'rgba(15,23,42,0.82)' : 'rgba(255,255,255,0.92)';
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = idx === 0 ? (theme.accent + '99') : (theme.isDark ? 'rgba(148,163,184,0.28)' : 'rgba(15,23,42,0.16)');
        ctx.lineWidth = idx === 0 ? 2 : 1.4; ctx.stroke();
        drawRoundedRect(ctx, colX + 3, ry + 10, 5, cardH - 20, 3);
        ctx.fillStyle = barCol; ctx.fill();

        ctx.font = '900 ' + numF + 'px ui-monospace, SFMono-Regular, monospace';
        ctx.fillStyle = barCol; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        var numX = colX + 20;
        ctx.fillText('0' + (idx + 1), numX, ry + cardH / 2 + 1);

        var textX = numX + numF * 1.55;
        var textMaxW = Math.max(80, colX + colW - textX - 16);
        ctx.font = '800 ' + viF + 'px -apple-system, BlinkMacSystemFont, "Be Vietnam Pro", "Segoe UI", sans-serif';
        ctx.fillStyle = theme.inkPrimary;
        var wls = wrapTextLines(ctx, String(lb), textMaxW, 2);
        var lineH = viF * 1.24;
        var textStartY = ry + cardH / 2 - ((wls.length - 1) * lineH) / 2;
        wls.forEach(function(wl, wi) { ctx.fillText(wl, textX, textStartY + wi * lineH); });
        ctx.restore();
      });
      ctx.restore();
      return;
    }

    if (tmPreset === 'netflix-cinema-239') {
      ctx.fillStyle = '#05070B'; ctx.fillRect(0, 0, width, height);
      var nt = height * 0.115, nb = height * 0.16, nvH = height - nt - nb;
      var nBg = ctx.createRadialGradient(cx, nt + nvH * 0.5, 10, cx, nt + nvH * 0.5, width * 0.65);
      nBg.addColorStop(0, theme.accent + '36'); nBg.addColorStop(1, '#020617');
      ctx.fillStyle = nBg; ctx.fillRect(0, nt, width, nvH);
      var nTf = Math.round(minSide * 0.056);
      ctx.save(); ctx.font = '900 ' + nTf + 'px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      var nLs = wrapTextLines(ctx, rawTitle, width * 0.84, 3);
      nLs.forEach(function(ln, i) { ctx.fillText(ln, cx, nt + nvH * 0.44 + (i - (nLs.length - 1) / 2) * nTf * 1.25); });
      ctx.fillStyle = theme.accent; ctx.fillRect(cx - width * 0.22 * enter, nt + nvH * 0.64, width * 0.44 * enter, 2.5);
      ctx.font = '600 ' + Math.round(minSide * 0.023) + 'px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.fillStyle = '#CBD5E1'; ctx.fillText(labels.join('  •  '), cx, nt + nvH * 0.72, width * 0.84);
      ctx.restore();
      return;
    }

    // apple-keynote-kinetic & chalkboard-3b1b
    drawPaperBg(ctx, width, height, theme);
    ctx.save();
    var aOrb = ctx.createRadialGradient(cx, height * 0.4, 10, cx, height * 0.4, minSide * 0.55);
    aOrb.addColorStop(0, theme.accent + '30'); aOrb.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aOrb; ctx.fillRect(0, 0, width, height);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var titleFont = Math.round(minSide * (rawTitle.length > 44 ? 0.05 : 0.06));
    ctx.font = '900 ' + titleFont + 'px -apple-system, BlinkMacSystemFont, "Be Vietnam Pro", "Segoe UI", sans-serif';
    ctx.fillStyle = theme.inkPrimary;
    var titleLines = wrapTextLines(ctx, rawTitle, width * 0.82, 3);
    var lineStep = titleFont * 1.26;
    var startY = height * 0.39 - (titleLines.length * lineStep) / 2 + titleFont * 0.5 + (1 - enter) * 18;
    titleLines.forEach(function(line, idx) { ctx.fillText(line, cx, startY + idx * lineStep); });
    var barY = startY + titleLines.length * lineStep + 6;
    ctx.fillStyle = theme.accent; drawRoundedRect(ctx, cx - width * 0.14 * enter, barY, width * 0.28 * enter, 4, 2); ctx.fill();
    var tagFont = Math.round(minSide * 0.024);
    ctx.font = '600 ' + tagFont + 'px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillStyle = theme.inkSecondary;
    ctx.fillText(labels.join('  •  '), cx, barY + tagFont * 1.8, width * 0.82);
    ctx.restore();
  }

  // Mount scene DOM nodes (Single-Stage Simulation mounts 1 persistent iframe; Multi-scene mounts per-beat layers)
  var sceneNodes = [];
  var sharedStageNode = null;
  function mountSceneLayers() {
  if (DATA.isSingleStageSimulation && DATA.sharedStageHtml) {
    var sharedIfr = document.createElement('iframe');
    sharedIfr.className = 'scene-layer';
    sharedIfr.setAttribute('sandbox', 'allow-scripts');
    sharedIfr.title = DATA.title || 'Mô phỏng Động';
    sharedIfr.style.visibility = 'visible';
    sharedIfr.style.opacity = '1';
    sharedIfr.style.zIndex = '3';
    sharedStageNode = { kind: 'iframe', el: sharedIfr, beat: DATA.beats[0] };
    sharedIfr.addEventListener('load', function() {
      var gFrac = !state.playing && state.globalMs <= 40
        ? 0.85
        : Math.max(0, Math.min(1, state.globalMs / Math.max(1, DATA.totalDurationMs)));
      seekSceneNode(sharedStageNode, gFrac);
    });
    sharedIfr.srcdoc = resolveH5VendorUrls(DATA.sharedStageHtml);
    logicalEl.insertBefore(sharedIfr, logicalEl.firstChild);
    sceneNodes.push(sharedStageNode);
  } else {
  DATA.beats.forEach(function(b) {
    if (b.visualMode === 'h5-scene' && b.h5Html) {
      var ifr = document.createElement('iframe');
      ifr.className = 'scene-layer';
      ifr.setAttribute('sandbox', 'allow-scripts');
      ifr.title = b.title;
      var nodeEntry = { kind: 'iframe', el: ifr, beat: b };
      ifr.addEventListener('load', function() {
        var cur = resolveAt(state.globalMs);
        var targetFrac = (cur.beat && cur.beat.id === b.id)
          ? cur.frac
          : (b.index > cur.idx ? 0 : 1);
        seekSceneNode(nodeEntry, targetFrac);
      });
      ifr.srcdoc = resolveH5VendorUrls(b.h5Html);
      logicalEl.insertBefore(ifr, logicalEl.firstChild);
      sceneNodes.push(nodeEntry);
    } else {
      var cvs = document.createElement('canvas');
      cvs.className = 'scene-layer';
      logicalEl.insertBefore(cvs, logicalEl.firstChild);
      var imgEl = null;
      var compareImgEl = null;
      if (b.imageDataUrl) {
        imgEl = new Image();
        imgEl.onload = function() {
          if (sceneNodes[state.activeBeatIdx] && sceneNodes[state.activeBeatIdx].beat.id === b.id) {
            renderFrame(state.globalMs, false);
          }
        };
        imgEl.src = b.imageDataUrl;
      }
      if (b.compareImageDataUrl) {
        compareImgEl = new Image();
        compareImgEl.onload = function() {
          if (sceneNodes[state.activeBeatIdx] && sceneNodes[state.activeBeatIdx].beat.id === b.id) {
            renderFrame(state.globalMs, false);
          }
        };
        compareImgEl.src = b.compareImageDataUrl;
      }
      sceneNodes.push({ kind: 'canvas', el: cvs, beat: b, img: imgEl, compareImg: compareImgEl });
    }
  });
  }
  }

  function formatSec(ms) {
    var total = Math.max(0, Math.floor(ms / 1000));
    var m = String(Math.floor(total / 60)).padStart(2, '0');
    var s = String(total % 60).padStart(2, '0');
    return m + ':' + s;
  }

  function layoutStage() {
    var isV = state.aspectRatio === '9:16';
    var logicalW = isV ? 540 : 960;
    var logicalH = isV ? 960 : 540;
    var isFs = shellEl && shellEl.classList.contains('is-fs');
    var rect = viewportEl.getBoundingClientRect();
    var padX = isFs ? 0 : (window.innerWidth <= 640 ? 8 : 20);
    var padY = isFs ? 0 : (window.innerWidth <= 640 ? 8 : 16);
    var availW = Math.max(160, rect.width - padX);
    var availH = Math.max(160, rect.height - padY);
    var scale = Math.min(availW / logicalW, availH / logicalH);
    frameEl.style.width = Math.round(logicalW * scale) + 'px';
    frameEl.style.height = Math.round(logicalH * scale) + 'px';
    logicalEl.style.width = logicalW + 'px';
    logicalEl.style.height = logicalH + 'px';
    logicalEl.style.transform = 'scale(' + scale.toFixed(5) + ')';
    logicalEl.classList.toggle('is-portrait', isV);
    btn169.classList.toggle('active', !isV);
    btn916.classList.toggle('active', isV);
    // Refit all H5 iframes & redraw active Canvas beat to the new logical aspect ratio seamlessly!
    // Trigger both immediately and after Chromium commits the resized iframe layout (ensures @media max-aspect-ratio updates!)
    function refitAllIframes() {
      sceneNodes.forEach(function(n) {
        if (n.kind === 'iframe' && n.el.contentWindow) {
          try {
            n.el.contentWindow.postMessage({ type: 'studio-refit' }, '*');
          } catch (e) {}
        }
      });
    }
    refitAllIframes();
    requestAnimationFrame(refitAllIframes);
    setTimeout(refitAllIframes, 80);
    if (state.activeBeatIdx >= 0) {
      renderFrame(state.globalMs, false);
    }
  }

  function resolveAt(ms) {
    var clamped = Math.max(0, Math.min(DATA.totalDurationMs, ms));
    for (var i = 0; i < DATA.beats.length; i++) {
      var b = DATA.beats[i];
      if (clamped < b.startMs + b.durationMs || i === DATA.beats.length - 1) {
        var localMs = Math.max(0, Math.min(b.durationMs, clamped - b.startMs));
        return { beat: b, idx: i, localMs: localMs, frac: localMs / Math.max(1, b.durationMs) };
      }
    }
    return { beat: DATA.beats[0], idx: 0, localMs: 0, frac: 0 };
  }

  function syncAudioForBeat(beat, localMs, shouldPlay) {
    if (!beat.audioDataUrl) {
      audioEl.pause();
      audioEl.removeAttribute('src');
      return;
    }
    if (audioEl.dataset.beatId !== beat.id) {
      audioEl.dataset.beatId = beat.id;
      audioEl.src = beat.audioDataUrl;
      audioEl.playbackRate = state.speed;
      audioEl.muted = state.muted;
    }
    var targetSec = localMs / 1000;
    if (Math.abs((audioEl.currentTime || 0) - targetSec) > 0.25) {
      try { audioEl.currentTime = targetSec; } catch (e) {}
    }
    audioEl.playbackRate = state.speed;
    audioEl.muted = state.muted;
    if (shouldPlay && audioEl.paused) {
      var pr = audioEl.play();
      if (pr && typeof pr.catch === 'function') pr.catch(function(){});
    } else if (!shouldPlay && !audioEl.paused) {
      audioEl.pause();
    }
  }

  function seekSceneNode(node, frac) {
    if (!node) return;
    if (node.kind === 'iframe' && node.el.contentWindow) {
      try {
        node.el.contentWindow.postMessage({ type: 'seek', progress: frac }, '*');
      } catch (e) {}
    } else if (node.kind === 'canvas') {
      drawNativeCanvasBeat(node, frac);
    }
  }

  function renderFrame(ms, syncAudio) {
    var r = resolveAt(ms);
    var beatChanged = r.idx !== state.activeBeatIdx;
    state.activeBeatIdx = r.idx;
    updatePlayOverlay();

    var tStyle = DATA.transitionStyle || 'crossfade';
    var transMs = (tStyle === 'cut' || r.idx === 0) ? 0 : Math.min(560, Math.round((r.beat.durationMs || 4000) * 0.35));
    var inTrans = transMs > 0 && r.localMs < transMs && (state.playing || !r.beat.directed);
    var rawT = inTrans ? Math.max(0, Math.min(1, r.localMs / transMs)) : 1;
    var eased = 1 - Math.pow(1 - rawT, 3);

    if (sharedStageNode) {
      sharedStageNode.el.style.visibility = 'visible';
      sharedStageNode.el.style.opacity = '1';
      sharedStageNode.el.style.transform = 'translate3d(0, 0, 0) scale(1)';
      sharedStageNode.el.style.zIndex = '3';
      var globalSimFrac = !state.playing && ms <= 40
        ? 0.85
        : Math.max(0, Math.min(1, ms / Math.max(1, DATA.totalDurationMs)));
      seekSceneNode(sharedStageNode, globalSimFrac);
      if (beatChanged) {
        chButtons.forEach(function(btn, idx) {
          btn.classList.toggle('active', idx === r.idx);
        });
        sceneInd.textContent = 'Mốc ' + (r.idx + 1) + '/' + DATA.beats.length + ' · ' + r.beat.title;
      }
    } else {
    // Pre-seek upcoming scene to 0 while still hidden so entering it has ZERO 1st-frame flash
    if (r.idx + 1 < DATA.beats.length && (r.beat.durationMs - r.localMs) <= 1600 && state.preloadedIdx !== r.idx + 1) {
      state.preloadedIdx = r.idx + 1;
      seekSceneNode(sceneNodes[r.idx + 1], 0);
    }

    sceneNodes.forEach(function(n, idx) {
      if (idx === r.idx) {
        n.el.style.visibility = 'visible';
        n.el.style.zIndex = '3';
        if (inTrans) {
          if (tStyle === 'slide-fade') {
            n.el.style.opacity = String(Math.min(1, eased * 1.18));
            n.el.style.transform = 'translate3d(' + (6.0 * (1 - eased)).toFixed(3) + '%, 0, 0) scale(1)';
          } else if (tStyle === 'zoom-fade') {
            n.el.style.opacity = String(eased.toFixed(4));
            n.el.style.transform = 'translate3d(0, 0, 0) scale(' + (0.965 + 0.035 * eased).toFixed(4) + ')';
          } else {
            n.el.style.opacity = String(eased.toFixed(4));
            n.el.style.transform = 'translate3d(0, 0, 0) scale(' + (1.012 - 0.012 * eased).toFixed(4) + ')';
          }
        } else {
          n.el.style.opacity = '1';
          n.el.style.transform = 'translate3d(0, 0, 0) scale(1)';
        }
      } else if (inTrans && idx === r.idx - 1) {
        n.el.style.visibility = 'visible';
        n.el.style.zIndex = '2';
        if (tStyle === 'slide-fade') {
          n.el.style.opacity = String((1 - 0.35 * eased).toFixed(4));
          n.el.style.transform = 'translate3d(' + (-4.0 * eased).toFixed(3) + '%, 0, 0) scale(' + (1 - 0.015 * eased).toFixed(4) + ')';
        } else if (tStyle === 'zoom-fade') {
          n.el.style.opacity = String((1 - 0.45 * eased).toFixed(4));
          n.el.style.transform = 'translate3d(0, 0, 0) scale(' + (1 + 0.03 * eased).toFixed(4) + ')';
        } else {
          n.el.style.opacity = '1';
          n.el.style.transform = 'translate3d(0, 0, 0) scale(' + (1 - 0.01 * eased).toFixed(4) + ')';
        }
        seekSceneNode(n, 1);
      } else {
        n.el.style.visibility = 'hidden';
        n.el.style.opacity = '0';
        n.el.style.transform = 'translate3d(0, 0, 0) scale(1)';
        n.el.style.zIndex = '0';
      }
    });

    if (beatChanged) {
      chButtons.forEach(function(btn, idx) {
        btn.classList.toggle('active', idx === r.idx);
      });
      sceneInd.textContent = 'Cảnh ' + (r.idx + 1) + '/' + DATA.beats.length + ' · ' + r.beat.title;
    }

    var activeNode = sceneNodes[r.idx];
    if (activeNode) {
      var effectiveFrac = (r.beat.visualMode === 'title-card' && !state.playing && ms < 80) ? 0.22 : r.frac;
      seekSceneNode(activeNode, effectiveFrac);
      // Background iframes can miss layout while hidden. Refit on reveal
      // after seeking the correct frame, without restarting its timeline.
      if (beatChanged && activeNode.kind === 'iframe') {
        requestAnimationFrame(function() {
          if (state.activeBeatIdx === r.idx && activeNode.el.contentWindow) {
            activeNode.el.contentWindow.postMessage({type:'studio-refit'}, '*');
          }
        });
      }
    }
    }

    // Subtitles (supports VI, EN, JA, VI+EN bilingual, VI+JA bilingual + live Karaoke / Word Box / Pill!)
    if (state.showSub) {
      var pickCueObj = function(list, fallback) {
        if (!list || !list.length) return { t: fallback || '', s: 0, e: r.beat.durationMs || 5000 };
        var hit = list.find(function(c) { return r.localMs >= c.s && r.localMs <= c.e; }) || list[list.length - 1];
        return hit || { t: fallback || '', s: 0, e: r.beat.durationMs || 5000 };
      };
      var viObj = pickCueObj(r.beat.viCues, r.beat.narration);
      var enObj = r.beat.enCues && r.beat.enCues.length ? pickCueObj(r.beat.enCues, r.beat.narrationEn) : { t: '', s: 0, e: 1 };
      var jaObj = r.beat.jaCues && r.beat.jaCues.length ? pickCueObj(r.beat.jaCues, r.beat.narrationJa) : { t: '', s: 0, e: 1 };
      var zhObj = r.beat.zhCues && r.beat.zhCues.length ? pickCueObj(r.beat.zhCues, r.beat.narrationZh) : { t: '', s: 0, e: 1 };
      var mode = state.subtitleMode || 'vi';
      var activeObj = viObj;
      var secTxt = '';
      if (mode === 'en' && enObj.t) { activeObj = enObj; }
      else if (mode === 'ja' && jaObj.t) { activeObj = jaObj; }
      else if (mode === 'zh' && zhObj.t) { activeObj = zhObj; }
      else if (mode === 'bilingual' && enObj.t) { activeObj = viObj; secTxt = enObj.t; }
      else if (mode === 'bilingual-ja' && jaObj.t) { activeObj = viObj; secTxt = jaObj.t; }
      else if (mode === 'bilingual-zh' && zhObj.t) { activeObj = viObj; secTxt = zhObj.t; }

      var preset = DATA.subtitlePreset || 'classic';
      if (preset === 'word-box' || preset === 'karaoke-gold' || preset === 'pill') {
        var words = String(activeObj.t || '').split(/\\s+/).filter(Boolean);
        var cueDur = Math.max(300, (activeObj.e || 5000) - (activeObj.s || 0));
        var cFrac = Math.max(0, Math.min(1, (r.localMs - (activeObj.s || 0)) / cueDur));
        var wIdx = Math.min(Math.max(0, words.length - 1), Math.floor(cFrac * words.length));
        var esc = function(s) { return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); };
        subPrimary.innerHTML = words.map(function(w, i) {
          if (preset === 'word-box') return i === wIdx ? '<span class="sub-w-box">' + esc(w) + '</span>' : esc(w);
          if (preset === 'pill') return i === wIdx ? '<span class="sub-w-gold">' + esc(w) + '</span>' : esc(w);
          return '<span class="' + (i <= wIdx ? 'sub-w-gold' : 'sub-w-dim') + '">' + esc(w) + '</span>';
        }).join(' ');
      } else {
        subPrimary.textContent = activeObj.t || '';
      }
      if (secTxt) {
        subSecondary.textContent = secTxt;
        subSecondary.style.display = 'block';
        subOverlay.classList.add('is-bilingual');
      } else {
        subSecondary.style.display = 'none';
        subOverlay.classList.remove('is-bilingual');
      }
      subOverlay.style.opacity = '1';
    } else {
      subOverlay.style.opacity = '0';
    }

    var pct = DATA.totalDurationMs > 0 ? (ms / DATA.totalDurationMs) * 100 : 0;
    topFill.style.width = pct.toFixed(2) + '%';
    scrubFill.style.width = pct.toFixed(2) + '%';
    timeLabel.textContent = formatSec(ms) + ' / ' + formatSec(DATA.totalDurationMs);

    if (syncAudio || beatChanged) {
      syncAudioForBeat(r.beat, r.localMs, state.playing);
    }
  }

  function tick(ts) {
    if (!state.playing) return;
    if (!state.lastTs) state.lastTs = ts;
    var dt = Math.min(120, ts - state.lastTs) * state.speed;
    state.lastTs = ts;

    // Master Audio-Locked Clock: never cut off a slide before its embedded voiceover finishes speaking!
    var cur = resolveAt(state.globalMs);
    var curBeat = cur.beat;
    var beatEndMs = curBeat ? (curBeat.startMs + curBeat.durationMs) : DATA.totalDurationMs;
    var hasBeatAudio = !state.muted && curBeat && curBeat.audioDataUrl && audioEl.dataset.beatId === curBeat.id && !audioEl.error;

    if (hasBeatAudio) {
      if (audioEl.ended) {
        if (!state.audioEndedAt) state.audioEndedAt = ts;
        if (ts - state.audioEndedAt < 650) {
          state.globalMs = Math.min(beatEndMs - 16, state.globalMs + dt);
        } else {
          state.audioEndedAt = 0;
          state.globalMs = beatEndMs;
        }
      } else if (!audioEl.paused && audioEl.readyState >= 2) {
        state.audioEndedAt = 0;
        var audioMs = curBeat.startMs + audioEl.currentTime * 1000;
        var predicted = state.globalMs + dt;
        var drift = audioMs - predicted;
        var gain = Math.abs(drift) > 220 ? 0.42 : 0.14;
        var blended = Math.max(state.globalMs, Math.max(curBeat.startMs, predicted + drift * gain));
        state.globalMs = Math.min(beatEndMs - 16, blended);
      } else if (audioEl.readyState >= 2) {
        state.globalMs += dt;
      }
    } else {
      state.globalMs += dt;
    }

    if (state.globalMs >= DATA.totalDurationMs) {
      state.globalMs = DATA.totalDurationMs;
      renderFrame(state.globalMs, true);
      setPlaying(false);
      return;
    }
    renderFrame(state.globalMs, false);
    state.rafId = requestAnimationFrame(tick);
  }

  // Explore a single beat without resuming audio. Independent experiments never
  // overwrite authored examples or play back as part of the recorded timeline.
  var explore = document.getElementById('lesson-explore');
  var phase = document.getElementById('local-phase');
  var toneLab = document.getElementById('tone-lab');
  var tone = document.getElementById('tone-slider');
  function exploreAt(value) {
    var b = DATA.beats[state.activeBeatIdx];
    if (!b || state.playing || !b.directed) return;
    seekGlobal(b.startMs + Math.min(b.durationMs-1, value*b.durationMs/1000), false);
  }
  phase.oninput = function(){ exploreAt(Number(phase.value)); };
  document.getElementById('reset-phase').onclick = function(){ exploreAt(0); };
  function showTone() {
    var value = Number(tone.value);
    var hex = '#'+value.toString(16).padStart(2,'0').repeat(3).toUpperCase();
    var s = value/255;
    var luminance = s<=0.04045 ? s/12.92 : Math.pow((s+0.055)/1.055,2.4);
    var ratio = 1.05/(luminance+0.05);
    document.getElementById('tone-example').style.color=hex;
    document.getElementById('tone-result').textContent=hex+' / #FFFFFF · '+ratio.toFixed(2).replace('.',',')+':1 · '+(ratio>=4.5?'Đạt':'Chưa đạt')+' AA chữ thường';
  }
  tone.oninput=showTone;
  document.getElementById('reset-tone').onclick=function(){tone.value=tone.defaultValue; showTone();};
  showTone();
  function updatePlayOverlay() {
    var beat = DATA.beats[state.activeBeatIdx];
    var is3dOrbitable = Boolean(
      (DATA.isSingleStageSimulation && /Cad3DViz|Cyber3DViz|ThreeViz/i.test(DATA.sharedStageHtml || '')) ||
      (beat && beat.visualMode === 'h5-scene' && /Cad3DViz|Cyber3DViz/i.test(beat.h5Html || '')),
    );
    var exploring = Boolean(beat && beat.directed && !DATA.isSingleStageSimulation && !state.playing && (state.globalMs>0 || !explore.hidden));
    if (explore.hidden === exploring) explore.hidden = !exploring;
    var showLab = exploring && beat.contrastLab;
    if (toneLab.hidden === showLab) toneLab.hidden = !showLab;
    if (exploring) phase.value = Math.round((state.globalMs-beat.startMs)*1000/beat.durationMs);
    // Keep paused 3D simulations & experiment controls freely interactive (drag-to-orbit / click controls)
    bigOverlay.classList.toggle(
      'hidden',
      state.playing || exploring || Boolean(beat && beat.hasInteractiveControls) || is3dOrbitable,
    );
  }

  function setPlaying(next) {
    state.playing = next;
    btnPlay.innerHTML = (next ? ICONS.pause : ICONS.play) + '<span>' + (next ? 'Tạm dừng' : 'Phát') + '</span>';
    updatePlayOverlay();
    if (next) {
      if (state.globalMs >= DATA.totalDurationMs - 100) state.globalMs = 0;
      state.lastTs = 0;
      renderFrame(state.globalMs, true);
      state.rafId = requestAnimationFrame(tick);
      if (typeof scheduleFsIdleHide === 'function') scheduleFsIdleHide();
    } else {
      if (state.rafId) cancelAnimationFrame(state.rafId);
      audioEl.pause();
      if (typeof wakeFsControls === 'function') wakeFsControls();
    }
  }

  function seekGlobal(ms, autoPlay) {
    state.globalMs = Math.max(0, Math.min(DATA.totalDurationMs, ms));
    if (autoPlay && !state.playing) {
      setPlaying(true);
    } else {
      renderFrame(state.globalMs, true);
    }
  }

  // Controls
  btnPlay.addEventListener('click', function() { setPlaying(!state.playing); });
  bigOverlay.addEventListener('click', function() { setPlaying(true); });
  var pausedJumpOffset = function(b) {
    return state.playing ? 10 : Math.min(700, Math.round((b.durationMs || 4000) * 0.35));
  };
  document.getElementById('btn-prev').addEventListener('click', function() {
    var targetIdx = Math.max(0, state.activeBeatIdx - 1);
    seekGlobal(DATA.beats[targetIdx].startMs + pausedJumpOffset(DATA.beats[targetIdx]), state.playing);
  });
  document.getElementById('btn-next').addEventListener('click', function() {
    var targetIdx = Math.min(DATA.beats.length - 1, state.activeBeatIdx + 1);
    seekGlobal(DATA.beats[targetIdx].startMs + pausedJumpOffset(DATA.beats[targetIdx]), state.playing);
  });
  btnSpeed.addEventListener('click', function() {
    var nextIdx = (SPEEDS.indexOf(state.speed) + 1) % SPEEDS.length;
    state.speed = SPEEDS[nextIdx];
    btnSpeedLabel.textContent = state.speed.toFixed(state.speed === 1 ? 1 : 2).replace(/0$/, '') + 'x';
    audioEl.playbackRate = state.speed;
  });
  btnMute.addEventListener('click', function() {
    state.muted = !state.muted;
    audioEl.muted = state.muted;
    btnMute.innerHTML = state.muted ? ICONS.volumeX : ICONS.volume2;
    btnMute.classList.toggle('active', state.muted);
  });
  // Interactive YouTube-style CC Language Switcher (supports live VI / EN / JA / VI+EN / VI+JA / Off)
  var hasEnTrack = DATA.beats.some(function(b) { return (b.enCues && b.enCues.length > 0) || Boolean(b.narrationEn); });
  var hasJaTrack = DATA.beats.some(function(b) { return (b.jaCues && b.jaCues.length > 0) || Boolean(b.narrationJa); });
  var hasZhTrack = DATA.beats.some(function(b) { return (b.zhCues && b.zhCues.length > 0) || Boolean(b.narrationZh); });
  var hasMultiLangSub = hasEnTrack || hasJaTrack || hasZhTrack;

  var SUB_CHOICES = [{ id: 'vi', label: 'Tiếng Việt', tag: 'VI' }];
  if (hasEnTrack) {
    SUB_CHOICES.push({ id: 'en', label: 'English', tag: 'EN' });
    SUB_CHOICES.push({ id: 'bilingual', label: 'Song ngữ Việt + Anh', tag: 'VI+EN' });
  }
  if (hasZhTrack) {
    SUB_CHOICES.push({ id: 'zh', label: '中文 (Tiếng Trung)', tag: 'ZH' });
    SUB_CHOICES.push({ id: 'bilingual-zh', label: 'Song ngữ Việt + Trung', tag: 'VI+ZH' });
  }
  if (hasJaTrack) {
    SUB_CHOICES.push({ id: 'ja', label: '日本語 (Tiếng Nhật)', tag: 'JA' });
    SUB_CHOICES.push({ id: 'bilingual-ja', label: 'Song ngữ Việt + Nhật', tag: 'VI+JA' });
  }
  SUB_CHOICES.push({ id: 'off', label: 'Tắt phụ đề', tag: 'OFF' });

  function updateSubButtonUi() {
    if (!state.showSub) {
      btnSubLabel.textContent = 'Ẩn phụ đề';
      btnSub.classList.remove('active');
    } else {
      var activeItem = SUB_CHOICES.find(function(x) { return x.id === state.subtitleMode; }) || SUB_CHOICES[0];
      btnSubLabel.textContent = hasMultiLangSub ? ('Phụ đề · ' + activeItem.tag) : 'Phụ đề';
      btnSub.classList.add('active');
    }
    if (subMenu) {
      var opts = subMenu.querySelectorAll('.sub-opt');
      opts.forEach(function(el) {
        var id = el.getAttribute('data-sub-mode');
        var isSel = (!state.showSub && id === 'off') || (state.showSub && id === state.subtitleMode);
        el.classList.toggle('active', isSel);
      });
    }
  }

  function setSubtitleMode(mode) {
    if (mode === 'off') {
      state.showSub = false;
    } else {
      state.showSub = true;
      state.subtitleMode = mode || 'vi';
    }
    if (subMenu) subMenu.classList.add('hidden');
    updateSubButtonUi();
    renderFrame(state.globalMs, false);
  }

  if (subMenu && hasMultiLangSub) {
    subMenu.innerHTML = '<div class="sub-menu-hdr">Ngôn ngữ phụ đề</div>' + SUB_CHOICES.map(function(opt) {
      return '<button type="button" class="sub-opt" data-sub-mode="' + opt.id + '"><span>' + opt.label + '</span><span class="sub-tag">' + opt.tag + '</span></button>';
    }).join('');
    subMenu.querySelectorAll('.sub-opt').forEach(function(btn) {
      btn.addEventListener('click', function(e) {
        e.stopPropagation();
        setSubtitleMode(btn.getAttribute('data-sub-mode'));
      });
    });
  }
  updateSubButtonUi();

  btnSub.addEventListener('click', function(e) {
    e.stopPropagation();
    if (!hasMultiLangSub) {
      setSubtitleMode(state.showSub ? 'off' : 'vi');
      return;
    }
    subMenu.classList.toggle('hidden');
  });
  document.addEventListener('click', function(e) {
    if (subMenu && !subMenu.classList.contains('hidden') && subMenuWrap && !subMenuWrap.contains(e.target)) {
      subMenu.classList.add('hidden');
    }
  });
  btn169.addEventListener('click', function() {
    state.aspectRatio = '16:9';
    layoutStage();
  });
  btn916.addEventListener('click', function() {
    state.aspectRatio = '9:16';
    layoutStage();
  });
  btnChapters.addEventListener('click', function() {
    var willOpen = drawer.classList.contains('closed');
    if (willOpen && evidenceDrawer) {
      evidenceDrawer.classList.add('closed');
      if (btnEvidence) btnEvidence.classList.remove('active');
    }
    drawer.classList.toggle('closed');
    btnChapters.classList.toggle('active', willOpen);
    setTimeout(layoutStage, 20);
  });
  document.getElementById('btn-close-chapters').addEventListener('click', function() {
    drawer.classList.add('closed');
    btnChapters.classList.remove('active');
    setTimeout(layoutStage, 20);
  });

  function escHtml(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function renderEvidenceDrawer() {
    if (!evidenceBody) return;
    var ev = DATA.evidence || {};
    var curIdx = Math.max(0, state.activeBeatIdx);
    var curEv = (ev.beats && ev.beats[curIdx]) || null;
    var htmlParts = [];
    htmlParts.push(
      '<div class="ev-badge ' + (ev.reviewedByTeacher ? 'ok' : 'note') + '">' +
        (ev.reviewedByTeacher ? '✓ Giảng viên đã kiểm duyệt nội dung' : 'ℹ Đối chứng phạm vi mô hình') +
      '</div>',
    );
    if (curEv) {
      htmlParts.push(
        '<div class="ev-card">' +
          '<div class="ev-label">Mốc đang xem (' + curEv.index + '/' + DATA.beats.length + ')</div>' +
          '<div style="font-weight:700;color:#fff;">' + escHtml(curEv.title) + '</div>' +
          (curEv.engineHint ? '<div style="font-size:11px;color:#93c5fd;">Động cơ: ' + escHtml(curEv.engineHint) + '</div>' : '') +
          (curEv.sourceRef || curEv.sourceAnchor
            ? '<div style="font-size:11px;color:#cbd5e1;">Vị trí nguồn: ' + escHtml([curEv.sourceRef, curEv.sourceAnchor].filter(Boolean).join(' · ')) + '</div>'
            : '') +
          (curEv.sourceExcerpt ? '<div class="ev-quote">' + escHtml(curEv.sourceExcerpt) + '</div>' : '') +
        '</div>',
      );
    }
    if (Array.isArray(ev.assets) && ev.assets.length > 0) {
      htmlParts.push(
        '<div class="ev-card">' +
          '<div class="ev-label">Tài liệu gốc đính kèm (' + ev.assets.length + ')</div>' +
          '<ul class="ev-list">' +
          ev.assets.map(function(a) {
            return '<li>' + escHtml(a.name) + (a.pages ? ' (' + a.pages + ' trang)' : '') + '</li>';
          }).join('') +
          '</ul>' +
        '</div>',
      );
    }
    if (Array.isArray(ev.assumptions) && ev.assumptions.length > 0) {
      htmlParts.push(
        '<div class="ev-card">' +
          '<div class="ev-label">Phạm vi &amp; Giả định mô hình</div>' +
          '<ul class="ev-list">' +
          ev.assumptions.map(function(line) { return '<li>' + escHtml(line) + '</li>'; }).join('') +
          '</ul>' +
        '</div>',
      );
    }
    evidenceBody.innerHTML = htmlParts.join('');
  }
  function closeEvidenceDrawer() {
    if (!evidenceDrawer) return;
    evidenceDrawer.classList.add('closed');
    if (btnEvidence) btnEvidence.classList.remove('active');
    setTimeout(layoutStage, 20);
  }
  if (btnEvidence && evidenceDrawer) {
    btnEvidence.addEventListener('click', function() {
      var willOpen = evidenceDrawer.classList.contains('closed');
      if (willOpen) {
        if (state.playing) setPlaying(false);
        drawer.classList.add('closed');
        btnChapters.classList.remove('active');
        renderEvidenceDrawer();
        evidenceDrawer.classList.remove('closed');
        btnEvidence.classList.add('active');
      } else {
        closeEvidenceDrawer();
      }
      setTimeout(layoutStage, 20);
    });
    var btnCloseEv = document.getElementById('btn-close-evidence');
    if (btnCloseEv) btnCloseEv.addEventListener('click', closeEvidenceDrawer);
  }
  // Fullscreen + Auto-Hide Idle Controls + iPhone/Mobile Pseudo-Fullscreen Support
  var pseudoFs = false;
  var fsIdleTimer = null;
  function isInFullscreen() {
    return Boolean(document.fullscreenElement || document.webkitFullscreenElement || pseudoFs);
  }
  function scheduleFsIdleHide() {
    if (fsIdleTimer) { clearTimeout(fsIdleTimer); fsIdleTimer = null; }
    if (!shellEl) return;
    if (!isInFullscreen() || !state.playing) {
      shellEl.classList.remove('fs-idle');
      return;
    }
    fsIdleTimer = setTimeout(function() {
      if (isInFullscreen() && state.playing && (!subMenu || subMenu.classList.contains('hidden')) && drawer.classList.contains('closed')) {
        shellEl.classList.add('fs-idle');
      }
    }, 2600);
  }
  function wakeFsControls() {
    if (!shellEl) return;
    shellEl.classList.remove('fs-idle');
    scheduleFsIdleHide();
  }
  function applyFullscreenUi() {
    var active = isInFullscreen();
    if (shellEl) shellEl.classList.toggle('is-fs', active);
    if (!active && shellEl) shellEl.classList.remove('fs-idle');
    if (btnFs) btnFs.innerHTML = active ? ICONS.minimize : ICONS.maximize;
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: 'lms:fullscreen', active: active }, '*');
      }
    } catch (e) {}
    if (active) wakeFsControls();
    setTimeout(layoutStage, 40);
    setTimeout(layoutStage, 220);
  }
  function toggleFullscreen() {
    if (!isInFullscreen()) {
      // On narrow mobile screens inside an iframe modal, pseudo-fullscreen expands modal 100dvh reliably (even on iOS Safari!)
      var isMobileModal = window.innerWidth <= 640 && window.parent && window.parent !== window;
      var req = shellEl && (shellEl.requestFullscreen || shellEl.webkitRequestFullscreen);
      if (!isMobileModal && req) {
        try {
          var p = req.call(shellEl);
          if (p && typeof p.catch === 'function') {
            p.catch(function() {
              pseudoFs = true;
              applyFullscreenUi();
            });
          }
          return;
        } catch (e) {}
      }
      pseudoFs = true;
      applyFullscreenUi();
    } else {
      pseudoFs = false;
      var ex = document.exitFullscreen || document.webkitExitFullscreen;
      if ((document.fullscreenElement || document.webkitFullscreenElement) && ex) {
        try { ex.call(document); } catch (e) {}
      }
      applyFullscreenUi();
    }
  }
  if (btnFs) btnFs.addEventListener('click', toggleFullscreen);
  if (btnFsTop) btnFsTop.addEventListener('click', toggleFullscreen);
  document.addEventListener('fullscreenchange', function() {
    if (!document.fullscreenElement) pseudoFs = false;
    applyFullscreenUi();
  });
  document.addEventListener('webkitfullscreenchange', function() {
    if (!document.webkitFullscreenElement) pseudoFs = false;
    applyFullscreenUi();
  });
  if (shellEl) {
    shellEl.addEventListener('mousemove', function() {
      if (isInFullscreen()) wakeFsControls();
    });
    shellEl.addEventListener('touchstart', function() {
      if (isInFullscreen()) wakeFsControls();
    }, { passive: true });
  }
  if (viewportEl) {
    viewportEl.addEventListener('click', function(e) {
      if (!bigOverlay.classList.contains('hidden')) return;
      if (isInFullscreen()) {
        if (shellEl.classList.contains('fs-idle')) {
          wakeFsControls();
        } else if (state.playing) {
          shellEl.classList.add('fs-idle');
        }
      }
    });
  }

  // Share Link Button (works inside Home Hub modal via parent postMessage AND standalone!)
  var shareTimer = null;
  function flashShareCopied() {
    if (btnShare) {
      btnShare.classList.add('copied');
      btnShare.innerHTML = ICONS.check + '<span class="btn-label-sm">Đã copy</span>';
    }
    if (shareToast && (!window.parent || window.parent === window)) {
      shareToast.classList.add('show');
    }
    if (shareTimer) clearTimeout(shareTimer);
    shareTimer = setTimeout(function() {
      if (btnShare) {
        btnShare.classList.remove('copied');
        btnShare.innerHTML = ICONS.share2 + '<span class="btn-label-sm">Chia sẻ</span>';
      }
      if (shareToast) shareToast.classList.remove('show');
    }, 2200);
  }
  function triggerShareLink() {
    if (window.parent && window.parent !== window) {
      try {
        window.parent.postMessage({ type: 'lms:share-link', projectId: DATA.projectId, title: DATA.title }, '*');
        flashShareCopied();
        return;
      } catch (e) {}
    }
    var url = DATA.shareUrl || (window.location && /^https?:/.test(window.location.href) ? window.location.href : '');
    if (!url) {
      try {
        if (window.top && /^https?:/.test(window.top.location.origin) && DATA.projectId) {
          url = window.top.location.origin + '/embed/' + DATA.projectId;
        }
      } catch (e) {}
    }
    if (!url) url = DATA.title;
    var copied = false;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).catch(function(){});
      copied = true;
    }
    if (!copied) {
      try {
        var ta = document.createElement('textarea');
        ta.value = url;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      } catch (e) {}
    }
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches && typeof navigator.share === 'function' && /^https?:/.test(url)) {
      try { navigator.share({ title: DATA.title, url: url }).catch(function(){}); } catch (e) {}
    }
    flashShareCopied();
  }
  if (btnShare) btnShare.addEventListener('click', function(e) { e.stopPropagation(); triggerShareLink(); });
  window.addEventListener('message', function(e) {
    var d = e && e.data;
    if (!d || typeof d !== 'object') return;
    if (d.type === 'lms:share-copied') flashShareCopied();
    else if (d.type === 'lms:exit-fullscreen' && isInFullscreen()) toggleFullscreen();
  });

  // Scrubber drag (Mouse + Mobile Touch)
  var dragging = false;
  function scrubFromClientX(clientX) {
    var r = scrubTrack.getBoundingClientRect();
    var frac = Math.max(0, Math.min(1, (clientX - r.left) / Math.max(1, r.width)));
    seekGlobal(frac * DATA.totalDurationMs, false);
  }
  scrubWrap.addEventListener('mousedown', function(e) { dragging = true; scrubFromClientX(e.clientX); });
  window.addEventListener('mousemove', function(e) { if (dragging) scrubFromClientX(e.clientX); });
  window.addEventListener('mouseup', function() { dragging = false; });
  scrubWrap.addEventListener('touchstart', function(e) {
    if (e.touches && e.touches[0]) { dragging = true; scrubFromClientX(e.touches[0].clientX); }
  }, { passive: true });
  window.addEventListener('touchmove', function(e) {
    if (dragging && e.touches && e.touches[0]) scrubFromClientX(e.touches[0].clientX);
  }, { passive: true });
  window.addEventListener('touchend', function() { dragging = false; });

  // Keyboard shortcuts
  window.addEventListener('keydown', function(e) {
    if (explore.contains(e.target) || toneLab.contains(e.target)) return;
    if (e.code === 'Space') { e.preventDefault(); setPlaying(!state.playing); }
    else if (e.code === 'ArrowRight') {
      var ni = Math.min(DATA.beats.length - 1, state.activeBeatIdx + 1);
      seekGlobal(DATA.beats[ni].startMs + pausedJumpOffset(DATA.beats[ni]), state.playing);
    } else if (e.code === 'ArrowLeft') {
      var pi = Math.max(0, state.activeBeatIdx - 1);
      seekGlobal(DATA.beats[pi].startMs + pausedJumpOffset(DATA.beats[pi]), state.playing);
    } else if (e.key === 'Escape') {
      closeEvidenceDrawer();
      drawer.classList.add('closed');
      btnChapters.classList.remove('active');
    } else if (e.key === 'f' || e.key === 'F') {
      btnFs.click();
    }
  });

  window.addEventListener('resize', layoutStage);
  window.addEventListener('load', function() {
    layoutStage();
    setTimeout(layoutStage, 60);
    setTimeout(layoutStage, 220);
  });
  if (typeof ResizeObserver !== 'undefined' && viewportEl) {
    var vpRo = new ResizeObserver(function() { layoutStage(); });
    vpRo.observe(viewportEl);
  }
  inflateRuntimeBundle().then(function() {
    mountSceneLayers();
    layoutStage();
    renderFrame(0, false);
    var firstIfr = sceneNodes[0] && sceneNodes[0].kind === 'iframe' ? sceneNodes[0].el : null;
    var exposed = false;
    function exposePlayer() {
      if (exposed) return;
      exposed = true;
      window.__LMS_PLAYER__ = {
        seekGlobal: seekGlobal,
        setPlaying: setPlaying,
        setAspectRatio: function(r) { state.aspectRatio = r; layoutStage(); },
        setSubtitleMode: setSubtitleMode,
        getState: function() { return Object.assign({}, state, { beatCount: DATA.beats.length, availableSubModes: SUB_CHOICES.map(function(x) { return x.id; }) }); },
      };
    }
    if (firstIfr) {
      firstIfr.addEventListener('load', exposePlayer, { once: true });
      setTimeout(exposePlayer, 500);
    } else {
      exposePlayer();
    }
  });
})();
</script>
</body>
</html>`;

  const fileName = `${slugifyTitle(project.title)}-lms.html`;
  return {
    html,
    fileName,
    sizeBytes: Buffer.byteLength(html, 'utf8'),
    beatCount: project.beats.length,
    embeddedAudioCount,
    includesMath,
    includesSketch,
  };
}
