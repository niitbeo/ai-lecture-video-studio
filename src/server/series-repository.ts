/**
 * Persistent Repository for Multi-Chapter Textbook Series & Cross-Episode AI Memory.
 * Stores in PostgreSQL (`textbook_series` table) when DATABASE_URL is configured,
 * with automatic local JSON fallback (`data/series.json`).
 */

import path from 'node:path';
import crypto from 'node:crypto';
import type { IngestedAsset, LectureVideoProject, VideoBeat } from '@/core/video-dsl';
import {
  buildEpisodeVideoTitle,
  deriveShortCode,
  findNextRecommendedSection,
  mergeTextbookSections,
  reconstructFullTextFromSeries,
  splitTextbookSection,
  type CompletedEpisodeMemory,
  type EpisodeVisualHistory,
  type OutlineMethod,
  type SeriesVisualDefaults,
  type TextbookSection,
  type TextbookSeries,
  type TextbookSeriesSummary,
} from '@/core/textbook-outline-parser';
import { parseTextbookOutlineHybrid } from '@/server/ai-textbook-outliner';
import { readStudioSettings } from '@/server/studio-settings';
import { readJsonStorage, writeJsonStorage } from '@/server/cloud-storage';
import { ensurePgSchema, getPgPool, hasPostgresConfigured } from '@/server/postgres-db';

const SERIES_JSON_PATH = path.join(process.cwd(), 'data', 'series.json');

interface SeriesStore {
  series: TextbookSeries[];
}

const gSeries = globalThis as unknown as {
  __seriesMutex?: Promise<void>;
};

async function withSeriesLock<T>(fn: () => Promise<T>): Promise<T> {
  const prev = gSeries.__seriesMutex ?? Promise.resolve();
  let release!: () => void;
  const next = new Promise<void>((r) => {
    release = r;
  });
  const tail = prev.then(() => next);
  gSeries.__seriesMutex = tail;
  await prev.catch(() => {});
  try {
    return await fn();
  } finally {
    release();
    if (gSeries.__seriesMutex === tail) {
      gSeries.__seriesMutex = undefined;
    }
  }
}

async function readAllSeriesJson(): Promise<TextbookSeries[]> {
  const data = await readJsonStorage<Partial<SeriesStore>>(SERIES_JSON_PATH, 'series-store');
  return Array.isArray(data?.series) ? data.series : [];
}

async function writeAllSeriesJson(list: TextbookSeries[]): Promise<void> {
  await writeJsonStorage(SERIES_JSON_PATH, 'series-store', { series: list });
}

export function toSeriesSummary(s: TextbookSeries): TextbookSeriesSummary {
  const allSections = s.chapters.flatMap((c) => c.sections);
  const completedSections = allSections.filter((sec) => sec.status === 'done').length;
  const next = findNextRecommendedSection(s);
  return {
    id: s.id,
    title: s.title,
    shortCode: s.shortCode,
    domain: s.domain,
    outlineMethod: s.outlineMethod,
    totalChapters: s.chapters.length,
    totalSections: allSections.length,
    completedSections,
    nextSection: next
      ? {
          id: next.id,
          episodeCode: next.episodeCode,
          title: next.title,
          pageRange:
            next.pageStart === next.pageEnd
              ? `tr. ${next.pageStart}`
              : `tr. ${next.pageStart}–${next.pageEnd}`,
        }
      : undefined,
    updatedAt: s.updatedAt,
  };
}

/** Slim payload for UI drawer (strips bulky rawTextSlice, rawFullText & base64 image blobs so browser stays snappy!) */
export function toClientSeries(s: TextbookSeries): Omit<TextbookSeries, 'imageAssets'> & {
  imageAssetsCount: number;
} {
  return {
    id: s.id,
    title: s.title,
    shortCode: s.shortCode,
    domain: s.domain,
    outlineMethod: s.outlineMethod,
    outlineWarning: s.outlineWarning,
    sources: (s.sources || []).map(({ rawFullText: _omit, ...rest }) => rest),
    chapters: s.chapters.map((ch) => ({
      ...ch,
      sections: ch.sections.map((sec) => ({
        ...sec,
        // Keep only a tiny preview excerpt for UI tooltip — full slice stays on server!
        rawTextSlice: sec.rawTextSlice.slice(0, 240),
      })),
    })),
    memory: s.memory,
    visualDefaults: s.visualDefaults,
    imageAssetsCount: s.imageAssets.length,
    createdAt: s.createdAt,
    updatedAt: s.updatedAt,
  };
}

export async function listTextbookSeries(): Promise<TextbookSeries[]> {
  if (hasPostgresConfigured()) {
    await ensurePgSchema();
    const res = await getPgPool().query<{ payload: TextbookSeries }>(
      'SELECT payload FROM textbook_series ORDER BY updated_at DESC',
    );
    return res.rows.map((r) => r.payload);
  }
  const list = await readAllSeriesJson();
  return list.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
}

export async function getTextbookSeriesById(id: string): Promise<TextbookSeries | null> {
  if (hasPostgresConfigured()) {
    await ensurePgSchema();
    const res = await getPgPool().query<{ payload: TextbookSeries }>(
      'SELECT payload FROM textbook_series WHERE id = $1',
      [id],
    );
    return res.rows[0]?.payload ?? null;
  }
  const list = await readAllSeriesJson();
  return list.find((s) => s.id === id) ?? null;
}

export async function saveTextbookSeries(series: TextbookSeries): Promise<TextbookSeries> {
  const stamped: TextbookSeries = {
    ...series,
    updatedAt: new Date().toISOString(),
  };
  if (hasPostgresConfigured()) {
    await ensurePgSchema();
    await getPgPool().query(
      `INSERT INTO textbook_series (id, title, short_code, domain, payload, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (id) DO UPDATE SET
         title = EXCLUDED.title,
         short_code = EXCLUDED.short_code,
         domain = EXCLUDED.domain,
         payload = EXCLUDED.payload,
         updated_at = EXCLUDED.updated_at`,
      [
        stamped.id,
        stamped.title,
        stamped.shortCode,
        stamped.domain || 'auto',
        JSON.stringify(stamped),
        stamped.updatedAt,
      ],
    );
    return stamped;
  }
  return withSeriesLock(async () => {
    const list = await readAllSeriesJson();
    const idx = list.findIndex((s) => s.id === stamped.id);
    if (idx === -1) list.unshift(stamped);
    else list[idx] = stamped;
    await writeAllSeriesJson(list);
    return stamped;
  });
}

export async function deleteTextbookSeries(id: string): Promise<void> {
  if (hasPostgresConfigured()) {
    await ensurePgSchema();
    await getPgPool().query('DELETE FROM textbook_series WHERE id = $1', [id]);
    return;
  }
  await withSeriesLock(async () => {
    const list = await readAllSeriesJson();
    await writeAllSeriesJson(list.filter((s) => s.id !== id));
  });
}

/**
 * Creates a brand-new TextbookSeries from ingested file assets (document + extracted images).
 */
export async function createSeriesFromAssets(params: {
  assets: IngestedAsset[];
  title?: string;
  shortCode?: string;
  domain?: string;
  visualDefaults?: SeriesVisualDefaults;
  outlineMode?: 'auto' | 'ai' | 'offline';
}): Promise<TextbookSeries> {
  const docAssets = params.assets.filter((a) => a.extractedText && a.extractedText.trim().length > 0);
  const imageAssets = params.assets.filter((a) => a.kind === 'image' && a.dataUrl);
  if (docAssets.length === 0) {
    throw new Error('Tài liệu chưa có nội dung văn bản để tách chương/phần.');
  }

  const primary = docAssets[0];
  const settings = await readStudioSettings();
  const { parsed, outlineMethod, outlineWarning } = await parseTextbookOutlineHybrid({
    sourceFileId: primary.id,
    sourceFileName: primary.name,
    extractedText: primary.extractedText || '',
    seriesShortCode: params.shortCode?.trim() || undefined,
    existingTitle: params.title?.trim() || undefined,
    mode: params.outlineMode ?? 'auto',
    settings,
  });

  const finalTitle = (params.title || parsed.detectedTitle).trim();
  const finalShortCode = (params.shortCode || parsed.shortCode || deriveShortCode(finalTitle)).trim().toUpperCase();

  // Re-apply custom shortCode to episode titles if user supplied one
  const chapters = parsed.chapters.map((ch) => ({
    ...ch,
    sections: ch.sections.map((sec) => ({
      ...sec,
      suggestedVideoTitle: buildEpisodeVideoTitle({
        shortCode: finalShortCode,
        episodeCode: sec.episodeCode,
        sectionTitle: sec.title,
      }),
    })),
  }));

  const now = new Date().toISOString();
  const series: TextbookSeries = {
    id: `series_${crypto.randomBytes(5).toString('hex')}`,
    title: finalTitle,
    shortCode: finalShortCode,
    domain: params.domain || 'auto',
    outlineMethod,
    outlineWarning,
    sources: docAssets.map((a) => ({
      id: a.id,
      name: a.name,
      mimeType: a.mimeType,
      totalUnits: a.compressionStats?.totalUnits ?? parsed.totalUnits,
      charCount: (a.extractedText || '').length,
      addedAt: now,
      rawFullText: a.extractedText || '',
    })),
    chapters,
    imageAssets,
    memory: {
      completedEpisodes: [],
      runningSchemas: parsed.runningSchemas,
      glossaryTerms: [],
      toneNote: 'Giảng giải mạch lạc, sư phạm, bám sát giáo trình và giữ nhất quán ví dụ giữa các tập.',
    },
    visualDefaults: params.visualDefaults ?? {},
    createdAt: now,
    updatedAt: now,
  };

  // If teacher uploaded multiple files at once (e.g. Chuong1.pdf + Chuong2.pdf), append remaining docs!
  let saved = await saveTextbookSeries(series);
  for (let i = 1; i < docAssets.length; i += 1) {
    saved = await appendAssetsToSeries(saved.id, [docAssets[i]], params.outlineMode);
  }
  return saved;
}

/**
 * Appends a new chapter/file uploaded on another day into an existing TextbookSeries
 * while preserving all completed episodes and Cross-Episode Memory!
 */
export async function appendAssetsToSeries(
  seriesId: string,
  newAssets: IngestedAsset[],
  outlineMode: 'auto' | 'ai' | 'offline' = 'auto',
): Promise<TextbookSeries> {
  const existing = await getTextbookSeriesById(seriesId);
  if (!existing) {
    throw new Error('Không tìm thấy chuỗi giáo trình.');
  }

  const docAssets = newAssets.filter((a) => a.extractedText && a.extractedText.trim().length > 0);
  const imageAssets = newAssets.filter((a) => a.kind === 'image' && a.dataUrl);
  if (docAssets.length === 0) {
    throw new Error('File thêm mới chưa có nội dung văn bản.');
  }

  const now = new Date().toISOString();
  const settings = await readStudioSettings();
  let nextChapterNum = existing.chapters.length + 1;
  const appendedChapters = [...existing.chapters];
  const appendedSources = [...existing.sources];
  const mergedSchemas = new Set(existing.memory.runningSchemas);
  let lastMethod: OutlineMethod = existing.outlineMethod ?? 'local-offline';
  let lastWarning = existing.outlineWarning;

  for (const doc of docAssets) {
    const { parsed, outlineMethod, outlineWarning } = await parseTextbookOutlineHybrid({
      sourceFileId: doc.id,
      sourceFileName: doc.name,
      extractedText: doc.extractedText || '',
      seriesShortCode: existing.shortCode,
      existingTitle: existing.title,
      mode: outlineMode,
      settings,
    });
    lastMethod = outlineMethod;
    lastWarning = outlineWarning;
    for (const sch of parsed.runningSchemas) mergedSchemas.add(sch);

    for (const ch of parsed.chapters) {
      const chIndex = nextChapterNum++;
      const chPrefix = `C${chIndex}`;
      const relabeledSections: TextbookSection[] = ch.sections.map((sec, sIdx) => {
        const epCode = `${chPrefix}.${sIdx + 1}`;
        return {
          ...sec,
          chapterIndex: chIndex,
          sectionIndex: sIdx + 1,
          episodeCode: epCode,
          suggestedVideoTitle: buildEpisodeVideoTitle({
            shortCode: existing.shortCode,
            episodeCode: epCode,
            sectionTitle: sec.title,
          }),
        };
      });
      appendedChapters.push({
        ...ch,
        index: chIndex,
        codeLabel: ch.codeLabel.startsWith('Phụ lục') ? ch.codeLabel : `Chương ${chIndex}`,
        sections: relabeledSections,
      });
    }

    appendedSources.push({
      id: doc.id,
      name: doc.name,
      mimeType: doc.mimeType,
      totalUnits: doc.compressionStats?.totalUnits ?? parsed.totalUnits,
      charCount: (doc.extractedText || '').length,
      addedAt: now,
      rawFullText: doc.extractedText || '',
    });
  }

  const existingImgIds = new Set(existing.imageAssets.map((a) => a.id));
  const mergedImages = [
    ...existing.imageAssets,
    ...imageAssets.filter((img) => !existingImgIds.has(img.id)),
  ].slice(0, 48);

  return saveTextbookSeries({
    ...existing,
    outlineMethod: lastMethod,
    outlineWarning: lastWarning,
    sources: appendedSources,
    chapters: appendedChapters,
    imageAssets: mergedImages,
    memory: {
      ...existing.memory,
      runningSchemas: Array.from(mergedSchemas).slice(0, 12),
    },
  });
}

/**
 * Re-parses an existing TextbookSeries from its lossless full source text using either
 * AI Semantic Outliner ('ai') or the hardened offline local parser ('offline'),
 * without requiring the teacher to re-upload the PDF/DOCX!
 */
export async function reparseSeriesOutline(
  seriesId: string,
  mode: 'ai' | 'offline',
): Promise<TextbookSeries> {
  const existing = await getTextbookSeriesById(seriesId);
  if (!existing) {
    throw new Error('Không tìm thấy chuỗi giáo trình.');
  }
  const reconstructed = reconstructFullTextFromSeries(existing);
  if (!reconstructed || reconstructed.extractedText.length < 60) {
    throw new Error('Không tìm thấy dữ liệu văn bản gốc để phân tích lại.');
  }

  const settings = await readStudioSettings();
  const { parsed, outlineMethod, outlineWarning } = await parseTextbookOutlineHybrid({
    sourceFileId: reconstructed.sourceFileId,
    sourceFileName: reconstructed.sourceFileName,
    extractedText: reconstructed.extractedText,
    seriesShortCode: existing.shortCode,
    existingTitle: existing.title,
    mode,
    settings,
  });

  // Preserve linked completed videos if an old section shares similar title/page range
  const oldDone = existing.chapters
    .flatMap((c) => c.sections)
    .filter((s) => s.status === 'done' && s.linkedProjectId);

  const mergedChapters = parsed.chapters.map((ch) => ({
    ...ch,
    sections: ch.sections.map((sec) => {
      const matched = oldDone.find(
        (old) =>
          old.title.toLowerCase() === sec.title.toLowerCase() ||
          (old.pageStart === sec.pageStart && old.pageEnd === sec.pageEnd && old.charCount >= 400),
      );
      return {
        ...sec,
        suggestedVideoTitle: buildEpisodeVideoTitle({
          shortCode: existing.shortCode,
          episodeCode: sec.episodeCode,
          sectionTitle: sec.title,
        }),
        status: matched ? ('done' as const) : ('todo' as const),
        linkedProjectId: matched?.linkedProjectId,
        linkedProjectTitle: matched?.linkedProjectTitle,
        completedAt: matched?.completedAt,
      };
    }),
  }));

  // Persist reconstructed rawFullText on sources[0] so future re-parses are always 100% lossless
  const nextSources =
    existing.sources.length > 0
      ? existing.sources.map((src, idx) =>
          idx === 0 && !src.rawFullText
            ? { ...src, rawFullText: reconstructed.extractedText, charCount: reconstructed.extractedText.length }
            : src,
        )
      : [
          {
            id: reconstructed.sourceFileId,
            name: reconstructed.sourceFileName,
            mimeType: 'text/plain',
            totalUnits: parsed.totalUnits,
            charCount: reconstructed.extractedText.length,
            addedAt: existing.createdAt,
            rawFullText: reconstructed.extractedText,
          },
        ];

  const mergedSchemas = Array.from(new Set([...existing.memory.runningSchemas, ...parsed.runningSchemas])).slice(0, 12);

  return saveTextbookSeries({
    ...existing,
    outlineMethod,
    outlineWarning,
    sources: nextSources,
    chapters: mergedChapters,
    memory: {
      ...existing.memory,
      runningSchemas: mergedSchemas,
    },
  });
}

export async function updateSectionInSeries(
  seriesId: string,
  sectionId: string,
  patch: { title?: string; rawTextSlice?: string },
): Promise<TextbookSeries> {
  const existing = await getTextbookSeriesById(seriesId);
  if (!existing) throw new Error('Không tìm thấy chuỗi giáo trình.');

  let found = false;
  const nextChapters = existing.chapters.map((ch) => ({
    ...ch,
    sections: ch.sections.map((sec) => {
      if (sec.id !== sectionId) return sec;
      found = true;
      const nextTitle = patch.title?.trim() ? patch.title.trim() : sec.title;
      const nextSlice = typeof patch.rawTextSlice === 'string' && patch.rawTextSlice.trim()
        ? patch.rawTextSlice.trim()
        : sec.rawTextSlice;
      return {
        ...sec,
        title: nextTitle,
        headingLabel: nextTitle,
        rawTextSlice: nextSlice,
        charCount: nextSlice.length,
        suggestedVideoTitle: buildEpisodeVideoTitle({
          shortCode: existing.shortCode,
          episodeCode: sec.episodeCode,
          sectionTitle: nextTitle,
        }),
      };
    }),
  }));
  if (!found) throw new Error('Không tìm thấy tập cần cập nhật.');

  return saveTextbookSeries({
    ...existing,
    outlineMethod: existing.outlineMethod ?? 'manual',
    chapters: nextChapters,
  });
}

export async function deleteSectionInSeries(
  seriesId: string,
  sectionId: string,
): Promise<TextbookSeries> {
  const existing = await getTextbookSeriesById(seriesId);
  if (!existing) throw new Error('Không tìm thấy chuỗi giáo trình.');

  const nextChapters = existing.chapters
    .map((ch) => {
      const filtered = ch.sections.filter((s) => s.id !== sectionId);
      const chPrefix = ch.codeLabel.startsWith('Phụ lục')
        ? `PL${ch.codeLabel.match(/\d+/)?.[0] || ch.index}`
        : `C${ch.codeLabel.match(/\d+/)?.[0] || ch.index}`;
      return {
        ...ch,
        sections: filtered.map((sec, idx) => {
          const epCode = `${chPrefix}.${idx + 1}`;
          return {
            ...sec,
            sectionIndex: idx + 1,
            episodeCode: epCode,
            suggestedVideoTitle: buildEpisodeVideoTitle({
              shortCode: existing.shortCode,
              episodeCode: epCode,
              sectionTitle: sec.title,
            }),
          };
        }),
      };
    })
    .filter((ch) => ch.sections.length > 0);

  if (nextChapters.length === 0) {
    throw new Error('Không thể xóa tập cuối cùng của giáo trình.');
  }

  return saveTextbookSeries({
    ...existing,
    chapters: nextChapters,
  });
}

/**
 * Splits a section in-place inside a TextbookSeries.
 */
export async function splitSectionInSeries(
  seriesId: string,
  sectionId: string,
): Promise<TextbookSeries> {
  const existing = await getTextbookSeriesById(seriesId);
  if (!existing) throw new Error('Không tìm thấy chuỗi giáo trình.');

  let didSplit = false;
  const nextChapters = existing.chapters.map((ch) => {
    const idx = ch.sections.findIndex((s) => s.id === sectionId);
    if (idx === -1) return ch;
    const pair = splitTextbookSection(ch.sections[idx], existing.shortCode);
    if (!pair) return ch;
    didSplit = true;
    const updated = [...ch.sections.slice(0, idx), pair[0], pair[1], ...ch.sections.slice(idx + 1)];
    return { ...ch, sections: updated };
  });

  if (!didSplit) {
    throw new Error('Phần này quá ngắn nên không cần tách nhỏ thêm.');
  }

  return saveTextbookSeries({ ...existing, chapters: nextChapters });
}

/**
 * Merges 2+ selected sections inside a TextbookSeries into 1 combined episode section.
 */
export async function mergeSectionsInSeries(
  seriesId: string,
  sectionIds: string[],
): Promise<TextbookSeries> {
  if (sectionIds.length < 2) {
    throw new Error('Cần chọn ít nhất 2 phần để gộp thành 1 video.');
  }
  const existing = await getTextbookSeriesById(seriesId);
  if (!existing) throw new Error('Không tìm thấy chuỗi giáo trình.');

  const idSet = new Set(sectionIds);
  const orderedSelected: TextbookSection[] = [];
  for (const ch of existing.chapters) {
    for (const sec of ch.sections) {
      if (idSet.has(sec.id)) orderedSelected.push(sec);
    }
  }
  const merged = mergeTextbookSections(orderedSelected, existing.shortCode);
  if (!merged) {
    throw new Error('Không tìm thấy đủ 2 phần hợp lệ để gộp.');
  }

  let inserted = false;
  const nextChapters = existing.chapters
    .map((ch) => {
      const nextSecs: TextbookSection[] = [];
      for (const sec of ch.sections) {
        if (idSet.has(sec.id)) {
          if (!inserted) {
            nextSecs.push(merged);
            inserted = true;
          }
        } else {
          nextSecs.push(sec);
        }
      }
      return { ...ch, sections: nextSecs };
    })
    .filter((ch) => ch.sections.length > 0);

  return saveTextbookSeries({ ...existing, chapters: nextChapters });
}

/**
 * Records a completed episode into the series progress + Cross-Episode AI Memory (0 AI tokens!),
 * and captures Episode 1's visual defaults so future episodes inherit the exact same look & voice.
 */
export async function recordCompletedSeriesEpisode(params: {
  seriesId: string;
  sectionId: string;
  project: LectureVideoProject;
}): Promise<TextbookSeries | null> {
  const existing = await getTextbookSeriesById(params.seriesId);
  if (!existing) return null;

  let matchedSec: TextbookSection | null = null;
  const now = new Date().toISOString();

  const nextChapters = existing.chapters.map((ch) => ({
    ...ch,
    sections: ch.sections.map((sec) => {
      if (sec.id !== params.sectionId) return sec;
      matchedSec = sec;
      return {
        ...sec,
        status: 'done' as const,
        linkedProjectId: params.project.id,
        linkedProjectTitle: params.project.title,
        completedAt: now,
      };
    }),
  }));

  if (!matchedSec) return existing;
  const sec = matchedSec as TextbookSection;

  // Derive 3–4 concise concepts taught + compact visual variety history directly from beats (0 AI tokens!)
  const coveredConcepts = extractCoveredConceptsFromBeats(params.project.beats);
  const visualHistory = extractVisualHistoryFromProject(params.project, existing.memory.completedEpisodes.length);
  const pageRange =
    sec.pageStart === sec.pageEnd ? `tr. ${sec.pageStart}` : `tr. ${sec.pageStart}–${sec.pageEnd}`;

  const epMem: CompletedEpisodeMemory = {
    sectionId: sec.id,
    episodeCode: sec.episodeCode,
    videoTitle: params.project.title,
    projectId: params.project.id,
    pageRange,
    coveredConcepts,
    runningExamples: sec.keyEntities.slice(0, 4),
    visualHistory,
    completedAt: now,
  };

  const prevEpisodes = existing.memory.completedEpisodes.filter((e) => e.sectionId !== sec.id);
  const nextEpisodes = [...prevEpisodes, epMem];

  // Lock visual defaults from the very first completed episode (unless already set)
  const visualDefaults: SeriesVisualDefaults = {
    aspectRatio: existing.visualDefaults.aspectRatio ?? params.project.aspectRatio,
    themeId: existing.visualDefaults.themeId ?? params.project.themeId,
    artStyleId: existing.visualDefaults.artStyleId ?? params.project.artStyleId,
    brandPaletteId: existing.visualDefaults.brandPaletteId ?? params.project.brandPaletteId,
    subtitlePreset: existing.visualDefaults.subtitlePreset ?? params.project.subtitlePreset,
    subtitleMode: existing.visualDefaults.subtitleMode ?? params.project.subtitleMode,
    voiceId: existing.visualDefaults.voiceId ?? params.project.voiceId,
  };

  return saveTextbookSeries({
    ...existing,
    domain: existing.domain === 'auto' && params.project.domain ? params.project.domain : existing.domain,
    chapters: nextChapters,
    visualDefaults,
    memory: {
      ...existing.memory,
      completedEpisodes: nextEpisodes,
    },
  });
}

/**
 * Unlinks deleted video projects from all saved TextbookSeries so episode completion counts
 * and "Mở video" links NEVER stay stale after deleting one or all projects.
 * Pass `deletedProjectIds` for targeted deletion, or omit it to unlink all projects (clearAllProjects).
 */
export async function unlinkProjectsFromAllSeries(deletedProjectIds?: string[]): Promise<number> {
  const clearAll = !deletedProjectIds;
  const idSet = deletedProjectIds ? new Set(deletedProjectIds) : null;
  if (idSet && idSet.size === 0) return 0;

  const allSeries = await listTextbookSeries();
  let updatedCount = 0;

  for (const series of allSeries) {
    let changed = false;
    const nextChapters = series.chapters.map((ch) => ({
      ...ch,
      sections: ch.sections.map((sec) => {
        const shouldReset =
          clearAll
            ? Boolean(sec.linkedProjectId || sec.status === 'done')
            : Boolean(sec.linkedProjectId && idSet!.has(sec.linkedProjectId));
        if (!shouldReset) return sec;
        changed = true;
        return {
          ...sec,
          status: 'todo' as const,
          linkedProjectId: undefined,
          linkedProjectTitle: undefined,
          completedAt: undefined,
        };
      }),
    }));

    const prevCompleted = series.memory?.completedEpisodes ?? [];
    const nextCompleted = clearAll
      ? []
      : prevCompleted.filter((ep) => !ep.projectId || !idSet!.has(ep.projectId));
    if (nextCompleted.length !== prevCompleted.length) {
      changed = true;
    }

    if (changed) {
      await saveTextbookSeries({
        ...series,
        chapters: nextChapters,
        memory: {
          ...series.memory,
          completedEpisodes: nextCompleted,
        },
      });
      updatedCount += 1;
    }
  }

  return updatedCount;
}

function extractCoveredConceptsFromBeats(beats: VideoBeat[]): string[] {
  const concepts: string[] = [];
  for (let i = 0; i < beats.length; i += 1) {
    const b = beats[i];
    if (i === 0 && b.visualMode === 'title-card') continue;
    const label = (b.title || '')
      .replace(/^\d+[.:)\-\s]+/, '')
      .trim();
    if (label && !/^(tổng kết|kết luận|mở đầu|giới thiệu chung)$/i.test(label)) {
      concepts.push(label.slice(0, 48));
    }
    if (concepts.length >= 4) break;
  }
  return concepts;
}

const ACCENT_MOOD_CYCLE = ['primary-navy', 'emerald-gold', 'amber-slate', 'indigo-teal'] as const;

function extractVisualHistoryFromProject(
  project: LectureVideoProject,
  priorEpisodeCount: number,
): EpisodeVisualHistory {
  const familyCounts = new Map<string, number>();
  const stageShells: string[] = [];
  const leadFamilies: string[] = [];

  for (let i = 0; i < project.beats.length; i += 1) {
    const b = project.beats[i];
    if (i === 0 && b.visualMode === 'title-card') continue;
    if (b.simulationFamily) {
      familyCounts.set(b.simulationFamily, (familyCounts.get(b.simulationFamily) || 0) + 1);
      if (leadFamilies.length < 3 && !leadFamilies.includes(b.simulationFamily)) {
        leadFamilies.push(b.simulationFamily);
      }
    }
    if (b.stageShell && stageShells.length < 4) {
      stageShells.push(b.stageShell);
    }
  }

  const topFamilies = Array.from(familyCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([fam]) => fam);
  const mergedFamilies = Array.from(new Set([...leadFamilies, ...topFamilies])).slice(0, 4);

  const openingPreset =
    project.beats[0]?.titleMotionPreset && project.beats[0].titleMotionPreset !== 'auto'
      ? project.beats[0].titleMotionPreset
      : undefined;

  return {
    openingPreset,
    accentMood: ACCENT_MOOD_CYCLE[priorEpisodeCount % ACCENT_MOOD_CYCLE.length],
    simulationFamilies: mergedFamilies,
    stageShells,
  };
}
