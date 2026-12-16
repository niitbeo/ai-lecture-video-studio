import { NextRequest, NextResponse } from 'next/server';
import { hasConfiguredLiveAiProvider, readStudioSettings } from '@/server/studio-settings';
import { getProjectById, updateProjectFromSnapshot } from '@/server/project-repository';
import {
  generateStoryboardWithSettings,
  isFullPagePdfScanAsset,
  rewriteSingleBeatWithSettings,
} from '@/server/llm-storyboard-engine';
import { aiGenerationQueue } from '@/server/concurrency-queue';
import type { AspectRatio, IngestedAsset, LectureDepthPreset, VideoBeat, VideoStylePreset, VisualMixMode } from '@/core/video-dsl';
import { resolveLectureDepthPlan } from '@/core/video-dsl';
import { resolveAutomaticAppearance } from '@/core/automatic-appearance';
import { resolveChannelDna } from '@/core/channel-dna';
import type { SourceGroundingMode } from '@/core/source-grounding';
import {
  buildSeriesContinuityBlock,
  extractRecentSeriesVisualHistory,
  findSectionById,
} from '@/core/textbook-outline-parser';
import { pickRotatedOpeningPresetForSeries } from '@/core/episode-visual-variety';
import {
  getTextbookSeriesById,
  recordCompletedSeriesEpisode,
} from '@/server/series-repository';
import { buildVerifiedFactSheet } from '@/server/fact-sheet-grounder';

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    mode?: 'full' | 'rewrite-beat';
    projectId?: string;
    prompt?: string;
    domain?: string;
    targetDurationSec?: number;
    depthPreset?: LectureDepthPreset;
    visualMixMode?: VisualMixMode;
    aspectRatio?: AspectRatio;
    stylePreset?: VideoStylePreset;
    speechRate?: number;
    assets?: IngestedAsset[];
    groundingMode?: SourceGroundingMode;
    seriesId?: string;
    seriesSectionId?: string;
    episodeTitle?: string;
    userPickedTheme?: boolean;
    beatId?: string;
    instruction?: string;
  };

  const settings = await readStudioSettings();

  if (!hasConfiguredLiveAiProvider(settings)) {
    return NextResponse.json(
      {
        error:
          'Chưa gắn API Key AI (Gemini / OpenAI / DeepSeek). Vui lòng bấm nút "Gắn API" ở góc trên phải để kết nối trước khi tạo bài giảng mới, hoặc xem các bài giảng đã soạn sẵn trong Kho Video.',
        needApiKey: true,
      },
      { status: 400 },
    );
  }

  if (body.mode === 'rewrite-beat') {
    if (!body.projectId || !body.beatId) {
      return NextResponse.json({ error: 'Thiếu projectId hoặc beatId.' }, { status: 400 });
    }
    const project = await getProjectById(body.projectId);
    if (!project) {
      return NextResponse.json({ error: 'Không tìm thấy dự án.' }, { status: 404 });
    }
    const targetBeat = project.beats.find((b) => b.id === body.beatId);
    if (!targetBeat) {
      return NextResponse.json({ error: 'Không tìm thấy cảnh cần viết lại.' }, { status: 404 });
    }

    const rewritten = await aiGenerationQueue.enqueue(() =>
      rewriteSingleBeatWithSettings(settings, {
        beat: targetBeat,
        instruction: body.instruction || 'Viết ngắn gọn, dễ hiểu và giàu hình ảnh hơn',
        domain: project.domain,
        speechRate: project.speechRate,
      }),
    );

    const nextBeats: VideoBeat[] = project.beats.map((b) =>
      b.id === targetBeat.id ? rewritten.beat : b,
    );
    const saved = await updateProjectFromSnapshot(
      project,
      { beats: nextBeats, reviewedByTeacher: false },
      rewritten.usage,
    );

    return NextResponse.json({
      project: saved,
      usage: rewritten.usage,
      warningVi: rewritten.warningVi,
    });
  }

  // Full 1-shot storyboard generation
  const prompt = (body.prompt || '').trim();
  if (!prompt) {
    return NextResponse.json({ error: 'Vui lòng nhập nội dung / prompt cần giải thích.' }, { status: 400 });
  }

  const project = body.projectId ? await getProjectById(body.projectId) : null;
  let assets = Array.isArray(body.assets) ? body.assets : project?.assets ?? [];
  const depthPreset = body.depthPreset ?? project?.depthPreset;
  const visualMixMode = body.visualMixMode ?? project?.visualMixMode ?? 'auto-hybrid';

  // If generating a specific Chapter/Section episode from a TextbookSeries:
  // slice ONLY that exact section's verbatim text & images (0 cross-chapter bleed!) + attach compact Series Memory (~200t).
  const activeSeriesId = body.seriesId ?? project?.seriesId;
  const activeSectionId = body.seriesSectionId ?? project?.seriesSectionId;
  let seriesContextBlock: string | undefined;
  let sourceLabel: string | undefined;
  let pageRangeLabel: string | undefined;
  let episodeCode: string | undefined;
  let overrideTitle: string | undefined = body.episodeTitle?.trim() || undefined;
  let rotatedSeriesOpeningPreset: ReturnType<typeof pickRotatedOpeningPresetForSeries> | undefined;

  if (activeSeriesId && activeSectionId) {
    const series = await getTextbookSeriesById(activeSeriesId);
    const found = series ? findSectionById(series, activeSectionId) : null;
    if (series && found) {
      const { section, nextSection } = found;
      episodeCode = section.episodeCode;
      sourceLabel = `${series.shortCode} · ${section.episodeCode} (${section.title})`;
      pageRangeLabel =
        section.pageStart === section.pageEnd
          ? `tr. ${section.pageStart}`
          : `tr. ${section.pageStart}–${section.pageEnd}`;
      overrideTitle = overrideTitle || section.suggestedVideoTitle;
      seriesContextBlock = buildSeriesContinuityBlock({
        series,
        currentSection: section,
        nextSection,
      });
      const recentVis = extractRecentSeriesVisualHistory(series, section.id);
      const seriesDna = resolveChannelDna(series.domain || body.domain || 'auto', overrideTitle, section.title);
      rotatedSeriesOpeningPreset = pickRotatedOpeningPresetForSeries({
        domain: series.domain || body.domain,
        forbidTechBoxes: seriesDna.forbidTechBoxes,
        recentOpeningPresets: recentVis.recentOpeningPresets,
        episodeOrdinal: recentVis.episodeOrdinal,
      });

      const sectionDocAsset: IngestedAsset = {
        id: `sec_slice_${section.id}`,
        name: `${series.title} — ${section.episodeCode}: ${section.title} (${pageRangeLabel})`,
        kind: 'document',
        mimeType: 'text/plain',
        extractedText: section.rawTextSlice,
        sizeBytes: Buffer.byteLength(section.rawTextSlice, 'utf8'),
      };
      const secImgIdSet = new Set(section.imageAssetIds);
      const sectionImages = series.imageAssets.filter((img) => secImgIdSet.has(img.id)).slice(0, 6);
      // Merge section slice + any extra manual assets the teacher attached for this specific episode
      const manualExtra = assets.filter((a) => !a.id.startsWith('sec_slice_'));
      assets = [sectionDocAsset, ...sectionImages, ...manualExtra];
    }
  }

  const docChars = assets.reduce((sum, a) => sum + (a.extractedText?.length ?? 0), 0);
  const imageCount = assets.filter((a) => a.kind === 'image' && a.dataUrl).length;
  const depthPlan = resolveLectureDepthPlan({
    depthPreset,
    targetDurationSec: body.targetDurationSec ?? project?.targetDurationSec ?? 225,
    docChars,
    imageCount,
    promptChars: prompt.length,
  });
  const targetDurationSec = Math.max(45, Math.min(600, depthPlan.effectiveDurationSec));
  const aspectRatio = body.aspectRatio ?? project?.aspectRatio ?? '9:16';
  const stylePreset = body.stylePreset ?? project?.stylePreset ?? 'reel-explainer';
  const speechRate = body.speechRate ?? project?.speechRate ?? 1.0;
  const domain = body.domain ?? project?.domain ?? 'auto';
  const requestedGroundingMode = body.groundingMode ?? project?.groundingMode;

  const hasUploadedTextDocs = assets.some(
    (a) => a.kind !== 'image' && a.mimeType !== 'text/x-verified-factsheet' && (a.extractedText?.trim().length ?? 0) > 0,
  );
  const factSheet =
    !hasUploadedTextDocs && (requestedGroundingMode === 'open-knowledge' || !requestedGroundingMode)
      ? await buildVerifiedFactSheet({ prompt, domain })
      : null;

  try {
    const result = await aiGenerationQueue.enqueue(() =>
      generateStoryboardWithSettings(settings, {
        prompt,
        domain,
        targetDurationSec,
        depthPreset: depthPlan.preset.id,
        visualMixMode,
        aspectRatio,
        stylePreset,
        speechRate,
        assets,
        groundingMode: requestedGroundingMode,
        sourceLabel,
        pageRangeLabel,
        seriesContextBlock,
        overrideTitle,
        verifiedFactSheetBlock: factSheet?.promptBlock,
      }),
    );

    if (project) {
      // Explicit false requests a fresh automatic choice. Omitted flag on an existing
      // lesson preserves its concrete saved appearance, including legacy projects.
      const keepAppearance = body.userPickedTheme ?? Boolean(project.themeId || project.artStyleId);
      const beatTitlesHint = result.beats.map((b) => b.title).join(' ');
      const dna = resolveChannelDna(domain, result.title, `${prompt.slice(0, 300)} ${beatTitlesHint}`);
      const smartBg = resolveAutomaticAppearance({domain,title:result.title,prompt:`${prompt.slice(0,1000)} ${beatTitlesHint}`});
      const beatsWithRotatedOpening =
        rotatedSeriesOpeningPreset && result.beats.length > 0 && result.beats[0].visualMode === 'title-card'
          ? result.beats.map((b, idx) =>
              idx === 0 && (!b.titleMotionPreset || b.titleMotionPreset === 'auto')
                ? { ...b, titleMotionPreset: rotatedSeriesOpeningPreset }
                : b,
            )
          : result.beats;
      const referencedAssetIds = new Set(
        beatsWithRotatedOpening.map((b) => b.assetId).filter((id): id is string => Boolean(id)),
      );
      const baseSavedAssets = assets.filter(
        (a) =>
          a.mimeType !== 'text/x-verified-factsheet' &&
          (a.kind !== 'image' || referencedAssetIds.has(a.id) || !isFullPagePdfScanAsset(a)),
      );
      const savedAssets = factSheet?.factSheetAsset
        ? [...baseSavedAssets, factSheet.factSheetAsset]
        : baseSavedAssets;
      const saved = await updateProjectFromSnapshot(
        project,
        {
          title: result.title,
          domain,
          prompt,
          targetDurationSec,
          depthPreset: depthPlan.preset.id,
          aspectRatio,
          stylePreset,
          themeId: keepAppearance ? project.themeId : smartBg.themeId,
          artStyleId: keepAppearance ? project.artStyleId : smartBg.artStyleId,
          brandPaletteId: keepAppearance ? project.brandPaletteId : smartBg.brandPaletteId,
          appearanceMode: keepAppearance ? (body.userPickedTheme === true ? 'manual' : project.appearanceMode ?? 'manual') : 'auto',
          subtitlePreset: keepAppearance
            ? (project.subtitlePreset ?? smartBg.subtitlePreset)
            : smartBg.subtitlePreset,
          transitionStyle: keepAppearance
            ? (project.transitionStyle ?? dna.defaultTransitionStyle)
            : dna.defaultTransitionStyle,
          assets: savedAssets,
          beats: beatsWithRotatedOpening,
          groundingMode: result.groundingMode,
          groundingReport: result.groundingReport,
          seriesId: activeSeriesId,
          seriesSectionId: activeSectionId,
          episodeCode,
          reviewedByTeacher: false,
        },
        result.usage,
      );

      // Automatically record progress & update Cross-Episode Series Memory (0 AI tokens!)
      if (saved && activeSeriesId && activeSectionId) {
        await recordCompletedSeriesEpisode({
          seriesId: activeSeriesId,
          sectionId: activeSectionId,
          project: saved,
        }).catch(() => {});
      }

      return NextResponse.json({
        project: saved,
        usage: result.usage,
        groundingMode: result.groundingMode,
        groundingReport: result.groundingReport,
        usedFallbackDemo: result.usedFallbackDemo,
        warningVi: result.warningVi,
      });
    }

    return NextResponse.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Lỗi gọi AI tạo kịch bản.';
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
