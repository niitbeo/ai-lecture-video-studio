import { photoSourceFromId } from '@/core/video-dsl';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import {
  getBrandPalette,
  getVisualArtStyle,
  type AspectRatio,
  type BrandPaletteId,
  type IngestedAsset,
  type VisualArtStyleId,
} from '@/core/video-dsl';
import type { StudioProviderSettings } from '@/server/studio-settings';

const VISUAL_CACHE_DIR = path.join(process.cwd(), 'data', 'visual-cache');

export type RealPhotoProviderLabel =
  | 'Pexels'
  | 'Pixabay'
  | 'Wikimedia Commons'
  | 'Openverse CC'
  | 'Gemini AI'
  | 'OpenAI Image';

export interface ResolvedVisualPhoto {
  asset: IngestedAsset;
  source: import('@/core/video-dsl').ResolvedPhotoSource;
  providerLabel?: RealPhotoProviderLabel;
  creditVi: string;
}

export interface StockPhotoApiKeys {
  pexelsApiKey?: string;
  pixabayApiKey?: string;
}

function hashQuery(q: string): string {
  return crypto.createHash('sha1').update(q.trim().toLowerCase()).digest('hex').slice(0, 16);
}

const NOISE_TITLE_RE =
  /\b(logo|icon|flag|coat[\s_-]of[\s_-]arms|emblem|seal|signature|map|diagram|chart|graph|scan|page[\s_-]?\d+|book|pdf|letter|document|manuscript|stamp|coin|banknote|plan[\s_-]?\d+|blueprint|schema|vector|portrait[\s_-]drawing|engraving|etching|woodcut|blank|stub)\b/i;

export function scoreRealPhotoCandidate(params: {
  title: string;
  query: string;
  width: number;
  height: number;
  mime?: string;
}): number {
  const { title, query, width, height, mime } = params;
  if (width < 520 || height < 340) return -100;
  if (mime && mime !== 'image/jpeg' && mime !== 'image/png' && mime !== 'image/webp') return -100;

  const ratio = width / Math.max(1, height);
  if (ratio < 0.55 || ratio > 2.5) return -100;
  if (NOISE_TITLE_RE.test(title)) return -60;

  let score = 20;
  // Prefer crisp landscape photography (1.25 .. 1.95) ideal for 16:9 & Canva Split cards
  if (ratio >= 1.2 && ratio <= 1.95) score += 25;
  else if (ratio >= 0.95 && ratio <= 2.15) score += 12;

  // Prefer JPEG photography over PNG screenshots/diagrams
  if (mime === 'image/jpeg') score += 14;
  if (width >= 900) score += 10;

  const titleLow = title.toLowerCase().replace(/[^a-z0-9\p{L}\s]/gu, ' ');
  const qTokens = query
    .toLowerCase()
    .replace(/[^a-z0-9\p{L}\s]/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3);
  let matched = 0;
  for (const tok of qTokens) {
    if (titleLow.includes(tok)) matched += 1;
  }
  score += Math.min(40, matched * 14);
  return score;
}

async function compressDownloadedPhoto(
  rawBuf: Buffer,
  fallbackMime: string,
): Promise<{ dataUrl: string; width: number; height: number; sizeBytes: number; mimeType: string }> {
  try {
    const out = await sharp(rawBuf, { failOn: 'none' })
      .rotate()
      .resize({ width: 1024, height: 1024, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 84, mozjpeg: true })
      .toBuffer({ resolveWithObject: true });
    return {
      dataUrl: `data:image/jpeg;base64,${out.data.toString('base64')}`,
      width: out.info.width || 1024,
      height: out.info.height || 680,
      sizeBytes: out.data.length,
      mimeType: 'image/jpeg',
    };
  } catch {
    return {
      dataUrl: `data:${fallbackMime};base64,${rawBuf.toString('base64')}`,
      width: 1024,
      height: 768,
      sizeBytes: rawBuf.length,
      mimeType: fallbackMime,
    };
  }
}

async function downloadAndPackCandidate(params: {
  url: string;
  title: string;
  query: string;
  mime?: string;
  providerLabel: Exclude<RealPhotoProviderLabel, 'Gemini AI'>;
  idPrefix: 'wiki' | 'pexels' | 'pixabay' | 'openverse';
}): Promise<ResolvedVisualPhoto | null> {
  try {
    const imgRes = await fetch(params.url, {
      headers: {
        'User-Agent': 'AILectureVideoStudio/1.0 (Educational Clean-Room MIT)',
      },
      signal: AbortSignal.timeout(9000),
    });
    if (!imgRes.ok) return null;
    const rawBuf = Buffer.from(await imgRes.arrayBuffer());
    if (rawBuf.length < 6000 || rawBuf.length > 6_000_000) return null;

    const compressed = await compressDownloadedPhoto(rawBuf, params.mime || 'image/jpeg');
    const cleanTitle = params.title.replace(/^File:/i, '').replace(/\.[a-z0-9]{2,5}$/i, '').slice(0, 62);

    return {
      asset: {
        id: `${params.idPrefix}_${hashQuery(`${params.query}:${params.url}`)}_${Date.now().toString(36).slice(-3)}`,
        name: cleanTitle || params.query.slice(0, 48),
        kind: 'image',
        mimeType: compressed.mimeType,
        dataUrl: compressed.dataUrl,
        width: compressed.width,
        height: compressed.height,
        sizeBytes: compressed.sizeBytes,
      },
      source: params.idPrefix === 'wiki' ? 'wikimedia' : params.idPrefix,
      providerLabel: params.providerLabel,
      creditVi: `Nguồn ảnh (${params.providerLabel}): ${cleanTitle || params.query}`,
    };
  } catch {
    return null;
  }
}

/**
 * Tier 2A (0 token, 0đ): Smart-scored Wikimedia Commons real photography search.
 */
async function fetchWikimediaCandidateUrls(
  query: string,
  limit = 4,
): Promise<Array<{ url: string; title: string; mime: string; score: number }>> {
  const cleaned = query.trim();
  if (!cleaned) return [];

  const queryCandidates = [cleaned];
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length > 4) queryCandidates.push(words.slice(0, 4).join(' '));
  if (words.length > 2) queryCandidates.push(words.slice(0, 2).join(' '));

  const seenUrls = new Set<string>();
  const scored: Array<{ url: string; title: string; mime: string; score: number }> = [];

  for (const cand of queryCandidates) {
    try {
      const apiUrl =
        'https://commons.wikimedia.org/w/api.php?' +
        new URLSearchParams({
          action: 'query',
          generator: 'search',
          gsrnamespace: '6',
          gsrsearch: `${cand} filetype:bitmap`,
          gsrlimit: '14',
          prop: 'imageinfo',
          iiprop: 'url|mime|size',
          iiurlwidth: '1024',
          format: 'json',
        }).toString();

      const res = await fetch(apiUrl, {
        headers: {
          'User-Agent': 'AILectureVideoStudio/1.0 (Educational Clean-Room MIT)',
        },
        signal: AbortSignal.timeout(7000),
      });
      if (!res.ok) continue;

      const data = (await res.json()) as {
        query?: {
          pages?: Record<
            string,
            {
              title?: string;
              imageinfo?: Array<{
                url?: string;
                thumburl?: string;
                mime?: string;
                width?: number;
                height?: number;
              }>;
            }
          >;
        };
      };

      for (const p of Object.values(data.query?.pages ?? {})) {
        const info = p.imageinfo?.[0];
        const targetUrl = info?.thumburl || info?.url;
        if (!info || !targetUrl || seenUrls.has(targetUrl)) continue;
        const title = p.title ?? cand;
        const score = scoreRealPhotoCandidate({
          title,
          query: cleaned,
          width: info.width ?? 0,
          height: info.height ?? 0,
          mime: info.mime,
        });
        if (score >= 20) {
          seenUrls.add(targetUrl);
          scored.push({ url: targetUrl, title, mime: info.mime || 'image/jpeg', score });
        }
      }
      if (scored.length >= limit) break;
    } catch {
      // Try shorter candidate query
    }
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, limit);
}

/**
 * Tier 2B (0 token, 0đ, zero API key): Openverse CC0/CC-BY real photography search
 * (covers modern interiors, workspaces, classrooms, nature, heritage from Flickr & museums).
 */
async function fetchOpenverseCandidateUrls(
  query: string,
  limit = 4,
): Promise<Array<{ url: string; title: string; mime: string; score: number }>> {
  const cleaned = query.trim();
  if (!cleaned) return [];

  try {
    const apiUrl =
      'https://api.openverse.org/v1/images/?' +
      new URLSearchParams({
        q: cleaned,
        page_size: '12',
        category: 'photograph',
        aspect_ratio: 'wide',
        mature: 'false',
      }).toString();

    const res = await fetch(apiUrl, {
      headers: {
        'User-Agent': 'AILectureVideoStudio/1.0 (Educational Clean-Room MIT)',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) return [];

    const data = (await res.json()) as {
      results?: Array<{
        title?: string;
        url?: string;
        thumbnail?: string;
        width?: number;
        height?: number;
        filetype?: string;
      }>;
    };

    const scored: Array<{ url: string; title: string; mime: string; score: number }> = [];
    const seen = new Set<string>();
    for (const item of data.results ?? []) {
      const targetUrl = item.thumbnail || item.url;
      if (!targetUrl || seen.has(targetUrl)) continue;
      const mime =
        item.filetype === 'png'
          ? 'image/png'
          : item.filetype === 'webp'
            ? 'image/webp'
            : 'image/jpeg';
      const score = scoreRealPhotoCandidate({
        title: item.title || cleaned,
        query: cleaned,
        width: item.width ?? 1024,
        height: item.height ?? 680,
        mime,
      });
      if (score >= 18) {
        seen.add(targetUrl);
        scored.push({
          url: targetUrl,
          title: item.title || cleaned,
          mime,
          score: score + 4, // Openverse photograph category tends to be crisp editorial photography
        });
      }
    }
    return scored.sort((a, b) => b.score - a.score).slice(0, limit);
  } catch {
    return [];
  }
}

async function fetchPexelsCandidateUrls(
  query: string,
  apiKey: string,
  limit = 4,
): Promise<Array<{ url: string; title: string; mime: string; score: number }>> {
  const key = apiKey.trim();
  const cleaned = query.trim();
  if (!key || !cleaned) return [];
  try {
    const url = `https://api.pexels.com/v1/search?query=${encodeURIComponent(cleaned)}&orientation=landscape&per_page=8`;
    const res = await fetch(url, {
      headers: {
        Authorization: key,
        'User-Agent': 'AI-Lecture-Video-Studio/1.0',
      },
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      photos?: Array<{
        alt?: string;
        photographer?: string;
        width?: number;
        height?: number;
        src?: { large?: string; large2x?: string; landscape?: string };
      }>;
    };
    const scored: Array<{ url: string; title: string; mime: string; score: number }> = [];
    for (const p of data.photos ?? []) {
      const targetUrl = p.src?.large || p.src?.landscape || p.src?.large2x;
      if (!targetUrl) continue;
      const title = (p.alt || cleaned).trim() || cleaned;
      const baseScore = scoreRealPhotoCandidate({
        title,
        query: cleaned,
        width: p.width ?? 1280,
        height: p.height ?? 853,
        mime: 'image/jpeg',
      });
      if (baseScore >= 16) {
        scored.push({
          url: targetUrl,
          title,
          mime: 'image/jpeg',
          score: baseScore + 12,
        });
      }
    }
    return scored.sort((a, b) => b.score - a.score).slice(0, limit);
  } catch {
    return [];
  }
}

async function fetchPixabayCandidateUrls(
  query: string,
  apiKey: string,
  limit = 4,
): Promise<Array<{ url: string; title: string; mime: string; score: number }>> {
  const key = apiKey.trim();
  const cleaned = query.trim();
  if (!key || !cleaned) return [];
  try {
    const url =
      `https://pixabay.com/api/?key=${encodeURIComponent(key)}` +
      `&q=${encodeURIComponent(cleaned.slice(0, 95))}` +
      `&image_type=photo&orientation=horizontal&safesearch=true&per_page=8`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'AI-Lecture-Video-Studio/1.0' },
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      hits?: Array<{
        tags?: string;
        webformatURL?: string;
        largeImageURL?: string;
        imageWidth?: number;
        imageHeight?: number;
      }>;
    };
    const scored: Array<{ url: string; title: string; mime: string; score: number }> = [];
    for (const h of data.hits ?? []) {
      const targetUrl = h.largeImageURL || h.webformatURL;
      if (!targetUrl) continue;
      const title = (h.tags || cleaned).trim() || cleaned;
      const baseScore = scoreRealPhotoCandidate({
        title,
        query: cleaned,
        width: h.imageWidth ?? 1280,
        height: h.imageHeight ?? 853,
        mime: 'image/jpeg',
      });
      if (baseScore >= 16) {
        scored.push({
          url: targetUrl,
          title,
          mime: 'image/jpeg',
          score: baseScore + 10,
        });
      }
    }
    return scored.sort((a, b) => b.score - a.score).slice(0, limit);
  } catch {
    return [];
  }
}

/**
 * Multi-source 0-token Real Photo Candidate Picker:
 * Runs Pexels (optional free key) + Pixabay (optional free key) + Wikimedia Commons + Openverse CC IN PARALLEL,
 * scores relevance & visual sharpness, compresses via sharp, and returns up to `limit` (default 4) diverse picks.
 */
export async function searchRealPhotoCandidates(
  query: string,
  limit = 4,
  keys?: StockPhotoApiKeys,
): Promise<ResolvedVisualPhoto[]> {
  const cleaned = query.trim();
  if (!cleaned) return [];

  const pexelsKey = (keys?.pexelsApiKey ?? '').trim();
  const pixabayKey = (keys?.pixabayApiKey ?? '').trim();
  const sourceSig = `${pexelsKey ? 'px' : ''}${pixabayKey ? 'pb' : ''}wo`;

  await fs.mkdir(VISUAL_CACHE_DIR, { recursive: true });
  const cachePath = path.join(VISUAL_CACHE_DIR, `cands_${sourceSig}_${hashQuery(cleaned)}_${limit}.json`);
  try {
    const raw = await fs.readFile(cachePath, 'utf8');
    const cached = JSON.parse(raw) as ResolvedVisualPhoto[];
    if (Array.isArray(cached) && cached.length > 0 && cached[0]?.asset?.dataUrl) {
      return cached.map(normalizeCachedPhoto);
    }
  } catch {
    // Cache miss
  }

  const [pexelsList, pixabayList, wikiList, openList] = await Promise.all([
    pexelsKey ? fetchPexelsCandidateUrls(cleaned, pexelsKey, limit) : Promise.resolve([]),
    pixabayKey ? fetchPixabayCandidateUrls(cleaned, pixabayKey, limit) : Promise.resolve([]),
    fetchWikimediaCandidateUrls(cleaned, limit),
    fetchOpenverseCandidateUrls(cleaned, limit),
  ]);

  const combined = [
    ...pexelsList.map((x) => ({ ...x, providerLabel: 'Pexels' as const, idPrefix: 'pexels' as const })),
    ...pixabayList.map((x) => ({ ...x, providerLabel: 'Pixabay' as const, idPrefix: 'pixabay' as const })),
    ...wikiList.map((x) => ({ ...x, providerLabel: 'Wikimedia Commons' as const, idPrefix: 'wiki' as const })),
    ...openList.map((x) => ({ ...x, providerLabel: 'Openverse CC' as const, idPrefix: 'openverse' as const })),
  ].sort((a, b) => b.score - a.score);

  const seenUrls = new Set<string>();
  const diverseBatch: typeof combined = [];
  const providerCounts = new Map<string, number>();
  for (const item of combined) {
    if (seenUrls.has(item.url)) continue;
    const count = providerCounts.get(item.providerLabel) ?? 0;
    if (count >= Math.max(2, Math.ceil(limit / 2)) && combined.length > limit * 2) continue;
    seenUrls.add(item.url);
    providerCounts.set(item.providerLabel, count + 1);
    diverseBatch.push(item);
    if (diverseBatch.length >= Math.min(8, limit * 2)) break;
  }

  const picked: ResolvedVisualPhoto[] = [];
  const settled = await Promise.allSettled(
    diverseBatch.map((c) =>
      downloadAndPackCandidate({
        url: c.url,
        title: c.title,
        query: cleaned,
        mime: c.mime,
        providerLabel: c.providerLabel,
        idPrefix: c.idPrefix,
      }),
    ),
  );
  for (const r of settled) {
    if (r.status === 'fulfilled' && r.value) {
      picked.push(r.value);
      if (picked.length >= limit) break;
    }
  }

  if (picked.length > 0) {
    await fs.writeFile(cachePath, JSON.stringify(picked), 'utf8').catch(() => {});
  }
  return picked;
}

/**
 * Tier 2 (0đ): Best single real photo from Pexels + Pixabay (optional free keys) + Wikimedia Commons + Openverse CC.
 */
export async function searchWikimediaPhoto(
  query: string,
  keys?: StockPhotoApiKeys,
): Promise<ResolvedVisualPhoto | null> {
  const cleaned = query.trim();
  if (!cleaned) return null;

  const sourceSig = `${keys?.pexelsApiKey?.trim() ? 'px' : ''}${keys?.pixabayApiKey?.trim() ? 'pb' : ''}wo`;
  await fs.mkdir(VISUAL_CACHE_DIR, { recursive: true });
  const cachePath = path.join(VISUAL_CACHE_DIR, `best_${sourceSig}_${hashQuery(cleaned)}.json`);
  try {
    const cachedRaw = await fs.readFile(cachePath, 'utf8');
    const cached = JSON.parse(cachedRaw) as ResolvedVisualPhoto;
    if (cached?.asset?.dataUrl) return normalizeCachedPhoto(cached);
  } catch {
    // Cache miss
  }

  const cands = await searchRealPhotoCandidates(cleaned, 3, keys);
  const best = cands[0] ?? null;
  if (best) {
    await fs.writeFile(cachePath, JSON.stringify(best), 'utf8').catch(() => {});
  }
  return best;
}

/**
 * Tier 3 (Optional Conceptual AI Image — ~750-1,100 VND/image): Uses Gemini Image Generation
 * ONLY when teacher explicitly opts in AND Tier 2 real photography had no match.
 */
export async function generateConceptualAiPhoto(
  settings: StudioProviderSettings,
  prompt: string,
): Promise<ResolvedVisualPhoto | null> {
  const hasGeminiKey =
    Boolean(settings.apiKey) &&
    (settings.providerId === 'gemini' ||
      settings.apiKey.startsWith('AIza') ||
      settings.apiKey.startsWith('AQ.'));
  if (!hasGeminiKey) return null;

  try {
    const base =
      (settings.providerId === 'gemini' ? settings.baseUrl.replace(/\/+$/, '') : '') ||
      (settings.apiKey.startsWith('AQ.')
        ? 'https://aiplatform.googleapis.com/v1/publishers/google'
        : 'https://generativelanguage.googleapis.com/v1beta');

    const imgModel = 'gemini-2.0-flash-preview-image-generation';
    const url = `${base}/models/${encodeURIComponent(imgModel)}:generateContent?key=${encodeURIComponent(settings.apiKey)}`;

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `Editorial educational photography, ultra clean architectural/design composition, natural lighting, no embedded text or watermarks: ${prompt}`,
              },
            ],
          },
        ],
        generationConfig: {
          responseModalities: ['IMAGE'],
        },
      }),
      signal: AbortSignal.timeout(18000),
    });

    if (!res.ok) return null;
    const data = (await res.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ inlineData?: { mimeType?: string; data?: string } }>;
        };
      }>;
    };

    const inline = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData;
    if (!inline?.data) return null;

    const mime = inline.mimeType || 'image/png';
    const dataUrl = `data:${mime};base64,${inline.data}`;
    return {
      asset: {
        id: `aiimg_${hashQuery(prompt)}_${Date.now().toString(36).slice(-4)}`,
        name: `AI: ${prompt.slice(0, 42)}`,
        kind: 'image',
        mimeType: mime,
        dataUrl,
        width: 1024,
        height: 1024,
        sizeBytes: Math.round((inline.data.length * 3) / 4),
      },
      source: 'ai-generated',
      providerLabel: 'Gemini AI',
      creditVi: `Ảnh minh hoạ AI (Gemini Image): ${prompt.slice(0, 48)}`,
    };
  } catch {
    return null;
  }
}

/**
 * 3-Tier Visual Waterfall:
 * 1) Teacher upload (checked by caller)
 * 2) Wikimedia Commons + Openverse CC free real photography (0 token, 0đ)
 * 3) Optional Gemini conceptual image generation (opt-in only)
 */
export async function resolvePhotoWaterfall(
  settings: StudioProviderSettings,
  query: string,
  allowAiImages = false,
): Promise<ResolvedVisualPhoto | null> {
  const realPhoto = await searchWikimediaPhoto(query, {
    pexelsApiKey: settings.pexelsApiKey,
    pixabayApiKey: settings.pixabayApiKey,
  });
  if (realPhoto) return realPhoto;

  if (allowAiImages) {
    return generateConceptualAiPhoto(settings, query);
  }
  return null;
}

export interface StyledInfographicInput {
  beatTitle: string;
  narration: string;
  domain: string;
  keyPoints?: string[];
  artStyleId?: VisualArtStyleId;
  brandPaletteId?: BrandPaletteId;
  aspectRatio?: AspectRatio;
}

/**
 * DistilBook-inspired Styled Infographic Generator (Opt-in via Settings `enableAiInfographic`).
 * - Supports Gemini Native Image (`gemini-2.5-flash-image` -> `gemini-2.0-flash-preview-image-generation`)
 *   and OpenAI (`gpt-image-1`).
 * - Compresses to crisp WebP (~70–120 KB) and caches locally by hash so regenerations cost 0đ!
 */
export async function generateStyledInfographicImage(
  settings: StudioProviderSettings,
  input: StyledInfographicInput,
): Promise<{ photo: ResolvedVisualPhoto | null; errorVi?: string }> {
  const style = getVisualArtStyle(input.artStyleId);
  const palette =
    input.brandPaletteId && input.brandPaletteId !== 'style-default'
      ? getBrandPalette(input.brandPaletteId)
      : { primary: style.previewPrimary, accent: style.previewAccent, nameVi: style.nameVi };

  const aspect = input.aspectRatio === '9:16' ? '9:16 vertical portrait' : '16:9 widescreen landscape';
  const points = (input.keyPoints ?? []).filter(Boolean).slice(0, 4);
  const conceptSummary = `${input.beatTitle}. ${points.length > 0 ? `Key concepts: ${points.join('; ')}.` : input.narration.slice(0, 220)}`;

  const fullPrompt = [
    `${style.infographicPromptEn}`,
    `Wide ${aspect} full-bleed educational infographic filling the entire frame edge to edge.`,
    `Color mood: use primary ${palette.primary} and accent ${palette.accent} on a clean ${style.previewBg} canvas.`,
    `Academic field: ${input.domain && input.domain !== 'auto' ? input.domain : 'Education & Science'}.`,
    `Concept to illustrate visually: ${conceptSummary}`,
    `CRITICAL VISUAL RULES: Compose 3–4 clear visual stages arranged cleanly left-to-right (or top-to-bottom for 9:16) connected by crisp arrows so progressive reveal looks like a studio motion graphic. Use rich editorial flat vector icons and metaphors. NEVER print hex color codes (like #F9F6F0), watermarks, long paragraphs, or garbled Vietnamese text inside the illustration.`,
  ].join(' ');

  const cacheKey = hashQuery(`infographic_v2:${style.id}:${palette.primary}:${palette.accent}:${aspect}:${conceptSummary}`);
  const cachePath = path.join(VISUAL_CACHE_DIR, `info_${cacheKey}.json`);
  try {
    await fs.mkdir(VISUAL_CACHE_DIR, { recursive: true });
    const raw = await fs.readFile(cachePath, 'utf8');
    const cached = JSON.parse(raw) as ResolvedVisualPhoto;
    if (cached?.asset?.dataUrl) {
      return { photo: cached };
    }
  } catch {
    // Cache miss
  }

  const preferred = (settings.infographicImageModel || 'auto').trim();
  const hasGeminiKey =
    Boolean(settings.apiKey) &&
    (settings.providerId === 'gemini' ||
      settings.apiKey.startsWith('AIza') ||
      settings.apiKey.startsWith('AQ.'));
  const hasOpenAiKey =
    Boolean(settings.apiKey) &&
    (settings.providerId === 'openai' || settings.apiKey.startsWith('sk-'));

  let rawImageBuf: Buffer | null = null;
  let providerLabel: 'Gemini AI' | 'OpenAI Image' = 'Gemini AI';
  let lastErr = '';

  // Route 1: OpenAI gpt-image-1 when explicitly requested or OpenAI provider is active without Gemini key
  const tryOpenAi =
    hasOpenAiKey && (preferred === 'gpt-image-1' || (!hasGeminiKey && preferred === 'auto'));

  if (tryOpenAi) {
    try {
      const base =
        settings.providerId === 'openai' && settings.baseUrl
          ? settings.baseUrl.replace(/\/+$/, '')
          : 'https://api.openai.com/v1';
      const endpoint = base.endsWith('/v1') ? `${base}/images/generations` : `${base}/v1/images/generations`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${settings.apiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-image-1',
          prompt: fullPrompt,
          size: input.aspectRatio === '9:16' ? '1024x1536' : '1536x1024',
          quality: 'medium',
        }),
        signal: AbortSignal.timeout(45_000),
      });
      if (res.ok) {
        const data = (await res.json()) as { data?: Array<{ b64_json?: string; url?: string }> };
        const first = data.data?.[0];
        if (first?.b64_json) {
          rawImageBuf = Buffer.from(first.b64_json, 'base64');
          providerLabel = 'OpenAI Image';
        } else if (first?.url) {
          const dl = await fetch(first.url, { signal: AbortSignal.timeout(15_000) });
          if (dl.ok) {
            rawImageBuf = Buffer.from(await dl.arrayBuffer());
            providerLabel = 'OpenAI Image';
          }
        }
      } else {
        lastErr = `OpenAI Image HTTP ${res.status}: ${(await res.text().catch(() => '')).slice(0, 140)}`;
      }
    } catch (err) {
      lastErr = err instanceof Error ? err.message : String(err);
    }
  }

  // Route 2: Gemini Native Image (supports Vertex Express AQ.* with automatic locations/global discovery AND Google AI Studio AIza*)
  if (!rawImageBuf && hasGeminiKey) {
    const rawBase =
      (settings.providerId === 'gemini' ? settings.baseUrl.replace(/\/+$/, '') : '') ||
      (settings.apiKey.startsWith('AQ.')
        ? 'https://aiplatform.googleapis.com/v1/publishers/google'
        : 'https://generativelanguage.googleapis.com/v1beta');

    const globalCache = ((globalThis as unknown as { __vertexGlobalImgBase?: Map<string, string> })
      .__vertexGlobalImgBase ??= new Map());
    const keyHash = hashQuery(settings.apiKey);
    const cachedGlobalBase = globalCache.get(keyHash);

    const candidateModels =
      preferred !== 'auto' && preferred !== 'gpt-image-1'
        ? [preferred, 'gemini-2.5-flash-image', 'gemini-2.0-flash-preview-image-generation']
        : ['gemini-2.5-flash-image', 'gemini-2.0-flash-preview-image-generation'];
    const uniqueModels = Array.from(new Set(candidateModels));

    const tryGeminiImageCall = async (apiBase: string, imgModel: string): Promise<{ buf: Buffer | null; errText: string; status: number }> => {
      const url = `${apiBase}/models/${encodeURIComponent(imgModel)}:generateContent?key=${encodeURIComponent(settings.apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: fullPrompt }] }],
          generationConfig: {
            responseModalities: ['IMAGE', 'TEXT'],
            imageConfig: {
              aspectRatio: input.aspectRatio === '9:16' ? '9:16' : '16:9',
            },
          },
        }),
        signal: AbortSignal.timeout(40_000),
      });
      if (!res.ok) {
        return { buf: null, errText: await res.text().catch(() => ''), status: res.status };
      }
      const data = (await res.json()) as {
        candidates?: Array<{
          content?: {
            parts?: Array<{ inlineData?: { mimeType?: string; data?: string } }>;
          };
        }>;
      };
      const inline = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData;
      if (inline?.data) {
        return { buf: Buffer.from(inline.data, 'base64'), errText: '', status: 200 };
      }
      return { buf: null, errText: 'No inlineData returned', status: 200 };
    };

    for (const imgModel of uniqueModels) {
      try {
        const firstBase = cachedGlobalBase || rawBase;
        let attempt = await tryGeminiImageCall(firstBase, imgModel);

        // Vertex AI Express routes default /v1/publishers/google to regional asia-southeast1 which returns 404 for image models.
        // Automatically extract project number from the 404 error and retry cleanly on locations/global!
        if (!attempt.buf && attempt.status === 404 && firstBase.includes('aiplatform.googleapis.com')) {
          const projMatch = attempt.errText.match(/projects\/(\d+)\/locations\/[^/]+\/publishers\/google/);
          if (projMatch?.[1]) {
            const globalBase = `https://aiplatform.googleapis.com/v1/projects/${projMatch[1]}/locations/global/publishers/google`;
            globalCache.set(keyHash, globalBase);
            attempt = await tryGeminiImageCall(globalBase, imgModel);
          }
        }

        if (attempt.buf) {
          rawImageBuf = attempt.buf;
          providerLabel = 'Gemini AI';
          break;
        }
        lastErr = `${imgModel} HTTP ${attempt.status}: ${attempt.errText.slice(0, 140)}`;
      } catch (err) {
        lastErr = err instanceof Error ? err.message : String(err);
      }
    }
  }

  if (!rawImageBuf) {
    return {
      photo: null,
      errorVi: !hasGeminiKey && !hasOpenAiKey
        ? 'Cần gắn API Key Gemini hoặc OpenAI trong Cài đặt AI để sinh tranh Infographic.'
        : `Không sinh được ảnh Infographic (${lastErr || 'Model ảnh không trả dữ liệu'}).`,
    };
  }

  // Compress to ultra-light crisp WebP (~70–120 KB) so HTML5 LMS stays fast & lightweight!
  const targetW = input.aspectRatio === '9:16' ? 768 : 1280;
  const targetH = input.aspectRatio === '9:16' ? 1365 : 720;
  let webpBuf = rawImageBuf;
  let finalMime = 'image/webp';
  let width = targetW;
  let height = targetH;
  try {
    const out = await sharp(rawImageBuf, { failOn: 'none' })
      .resize({ width: targetW, height: targetH, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 84 })
      .toBuffer({ resolveWithObject: true });
    webpBuf = out.data;
    width = out.info.width || targetW;
    height = out.info.height || targetH;
  } catch {
    finalMime = 'image/png';
  }

  const dataUrl = `data:${finalMime};base64,${webpBuf.toString('base64')}`;
  const resolved: ResolvedVisualPhoto = {
    asset: {
      id: `info_${cacheKey}_${Date.now().toString(36).slice(-3)}`,
      name: `Infographic (${style.nameVi}): ${input.beatTitle.slice(0, 36)}`,
      kind: 'image',
      mimeType: finalMime,
      dataUrl,
      width,
      height,
      sizeBytes: webpBuf.byteLength,
    },
    source: 'ai-generated',
    providerLabel,
    creditVi: `Infographic AI · ${style.nameVi} (${providerLabel})`,
  };

  await fs.writeFile(cachePath, JSON.stringify(resolved), 'utf8').catch(() => {});
  return { photo: resolved };
}

function normalizeCachedPhoto(photo: ResolvedVisualPhoto): ResolvedVisualPhoto {
  const source = photoSourceFromId(photo.asset?.id, photo.source);
  return {
    ...photo,
    source: source && source !== 'upload' ? source : photo.source,
    creditVi: photo.creditVi?.replace('Ảnh thật miễn phí bản quyền (', 'Nguồn ảnh ('),
  };
}
