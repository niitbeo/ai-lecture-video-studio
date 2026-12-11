import { NextRequest, NextResponse } from 'next/server';
import { hasConfiguredLiveAiProvider, readStudioSettings } from '@/server/studio-settings';
import { getProjectById, listProjectsSummary, updateProject } from '@/server/project-repository';
import { generateH5SceneWithSettings, suggestH5PromptsWithSettings } from '@/server/h5-generator';
import { aiGenerationQueue } from '@/server/concurrency-queue';
import type { TokenUsageRecord, VideoBeat } from '@/core/video-dsl';
import type { H5RenderMode } from '@/core/scene-dsl-compiler';
import {
  extractUsedSimEngines,
  planEpisodeVisualVariety,
  type BeatVarietyPlan,
} from '@/core/episode-visual-variety';
import { resolveChannelDna } from '@/core/channel-dna';
import { extractSourceExcerptForBeat } from '@/core/source-grounding';
import { extractRecentSeriesVisualHistory, findSectionById } from '@/core/textbook-outline-parser';
import { getTextbookSeriesById, recordCompletedSeriesEpisode } from '@/server/series-repository';

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    projectId?: string;
    beatId?: string;
    beatIds?: string[];
    mode?: 'single' | 'opening-intro' | 'batch-diagrams' | 'batch-all' | 'suggest-prompts';
    renderMode?: H5RenderMode;
    customInstruction?: string;
    persist?: boolean;
    /** Optional list of already-used DSL templates across earlier parallel waves in this episode */
    usedDslTemplates?: string[];
    /** Live visual state of earlier `persist: false` parallel waves so Wave 2..N never repeat Wave 1's engines/shells */
    renderedBeatStates?: Array<{
      beatId: string;
      h5TemplateId?: string;
      simulationFamily?: VideoBeat['simulationFamily'];
      stageShell?: VideoBeat['stageShell'];
      usedEngines?: string[];
      hasGiantCircle?: boolean;
    }>;
  };

  if (!body.projectId) {
    return NextResponse.json({ error: 'Thiếu projectId.' }, { status: 400 });
  }
  const project = await getProjectById(body.projectId);
  if (!project) {
    return NextResponse.json({ error: 'Không tìm thấy dự án.' }, { status: 404 });
  }

  const settings = await readStudioSettings();

  if (body.mode !== 'suggest-prompts' && !hasConfiguredLiveAiProvider(settings)) {
    return NextResponse.json(
      {
        error:
          'Chưa gắn API Key AI (Gemini / OpenAI / DeepSeek). Vui lòng bấm nút "Gắn API" ở góc trên phải để kết nối trước khi vẽ hoạt hình H5 mới.',
        needApiKey: true,
      },
      { status: 400 },
    );
  }

  // Google AI Studio-style 3 smart H5 prompt suggestions for the currently selected beat
  if (body.mode === 'suggest-prompts') {
    const idx = Math.max(
      0,
      project.beats.findIndex((b) => b.id === body.beatId),
    );
    const targetBeat = project.beats[idx];
    if (!targetBeat) {
      return NextResponse.json({ error: 'Không tìm thấy cảnh cần gợi ý.' }, { status: 404 });
    }
    const result = await aiGenerationQueue.enqueue(() =>
      suggestH5PromptsWithSettings(settings, {
        domain: project.domain,
        projectTitle: project.title,
        aspectRatio: project.aspectRatio,
        beat: targetBeat,
        draftPrompt: body.customInstruction,
      }),
    );
    return NextResponse.json(result);
  }

  const uploadedImages = project.assets.filter((a) => a.kind === 'image' && a.dataUrl);
  const combinedSourceText = project.assets
    .map((a) => a.extractedText || '')
    .filter(Boolean)
    .join('\n\n');
  const resolveExcerptForBeat = (beat: VideoBeat): string | undefined => {
    if (!project.groundingMode || project.groundingMode === 'open-knowledge') return undefined;
    // Prefer fresh 1800-char semantic excerpt from full document when stored beat excerpt was old/short (< 850 chars)
    if (beat.sourceExcerpt?.trim() && beat.sourceExcerpt.trim().length >= 850) return beat.sourceExcerpt.slice(0, 1800);
    if (combinedSourceText) {
      return extractSourceExcerptForBeat({ beat, sourceText: combinedSourceText, maxChars: 1800 });
    }
    return beat.sourceExcerpt?.trim() || undefined;
  };
  const pickRefImageForBeat = (beat: VideoBeat) => {
    if (uploadedImages.length === 0) return undefined;
    // ONLY pass a reference image to H5 when this beat explicitly links to an assetId.
    // Never blind round-robin unrelated PDF diagrams into H5 beats (causes cross-topic diagram bleed!).
    if (!beat.assetId) return undefined;
    return uploadedImages.find((a) => a.id === beat.assetId);
  };

  const resolveCrossEpisodeVarietyOpts = async (): Promise<{
    priorEpisodeFamilies?: string[];
    priorEpisodeEngines?: string[];
    episodeOrdinal?: number;
    nextSeriesEpisode?: { episodeCode: string; title: string; keyEntities?: string[] } | null;
  }> => {
    const collectRecentProjectEnginesAndFamilies = async (
      excludeProjectId: string,
    ): Promise<{ engines: string[]; families: string[]; totalOtherCount: number }> => {
      try {
        const summary = await listProjectsSummary();
        const others = (summary.projects || []).filter((p) => p.id !== excludeProjectId);
        const recentSlice = others.slice(0, 3);
        const loaded = await Promise.all(recentSlice.map((p) => getProjectById(p.id).catch(() => null)));
        const engines: string[] = [];
        const families: string[] = [];
        for (const full of loaded) {
          if (!full) continue;
          const contentBeats = (full.beats || []).filter((b) => b.visualMode !== 'title-card');
          for (const b of contentBeats.slice(0, 4)) {
            if (b.simulationFamily) families.push(b.simulationFamily);
          }
          for (const b of contentBeats) {
            for (const eng of extractUsedSimEngines(b.h5Html)) {
              engines.push(eng);
            }
          }
        }
        return { engines, families, totalOtherCount: others.length };
      } catch {
        return { engines: [], families: [], totalOtherCount: 0 };
      }
    };

    const recentHistory = await collectRecentProjectEnginesAndFamilies(project.id);

    if (project.seriesId) {
      const ser = await getTextbookSeriesById(project.seriesId).catch(() => null);
      if (ser) {
        const rv = extractRecentSeriesVisualHistory(ser, project.seriesSectionId);
        const found = project.seriesSectionId ? findSectionById(ser, project.seriesSectionId) : null;
        const nextSeriesEpisode = found?.nextSection
          ? {
              episodeCode: found.nextSection.episodeCode,
              title: found.nextSection.title,
              keyEntities: found.nextSection.keyEntities,
            }
          : null;
        const mergedFamilies = Array.from(
          new Set([...(rv.recentLeadSimulationFamilies || []), ...recentHistory.families]),
        );
        return {
          priorEpisodeFamilies: mergedFamilies.length > 0 ? mergedFamilies : undefined,
          priorEpisodeEngines: recentHistory.engines.length > 0 ? recentHistory.engines : undefined,
          episodeOrdinal: rv.episodeOrdinal,
          nextSeriesEpisode,
        };
      }
    }
    // Standalone projects (outside a Series) rotate simulation families, `*Viz.*` engines, AND closing layouts across recent projects!
    return {
      episodeOrdinal: recentHistory.totalOtherCount,
      priorEpisodeFamilies: recentHistory.families.length > 0 ? recentHistory.families : undefined,
      priorEpisodeEngines: recentHistory.engines.length > 0 ? recentHistory.engines : undefined,
      nextSeriesEpisode: null,
    };
  };

  if (body.mode === 'batch-diagrams' || body.mode === 'batch-all') {
    const allowedIds = Array.isArray(body.beatIds) && body.beatIds.length > 0 ? new Set(body.beatIds) : null;
    const targets = project.beats.filter((b) => {
      if (allowedIds && !allowedIds.has(b.id)) return false;
      if (body.mode === 'batch-all') {
        return b.visualMode !== 'image-focus';
      }
      return b.visualMode === 'diagram-2d' || (b.visualMode === 'h5-scene' && !b.h5Html);
    });
    if (targets.length === 0) {
      return NextResponse.json({
        project,
        generatedCount: 0,
        messageVi: 'Tất cả các cảnh minh hoạ đều đã có hoạt hình 3D / H5.',
      });
    }

    let totalIn = 0;
    let totalOut = 0;
    let totalCachedIn = 0;
    let totalThinking = 0;
    let totalUsd = 0;
    let totalVnd = 0;
    const warnings: string[] = [];

    const generatedMap = new Map<
      string,
      {
        h5Html: string;
        h5TemplateId: string;
        simulationFamily?: VideoBeat['simulationFamily'];
        stageShell?: VideoBeat['stageShell'];
      }
    >();
    const failedBeats: Array<{ beatId: string; title: string; error: string }> = [];

    const isLocalModel =
      settings.providerId === 'ollama-local' ||
      settings.providerId === 'lmstudio-local' ||
      settings.providerId === 'vllm-local';
    const batchSize = isLocalModel ? 1 : 4;
    const isFatalAuthError = (msg: string) =>
      /\b401\b|\b403\b|api key|invalid.*key|unauthorized|chưa kết nối api/i.test(msg);

    const runBeatWithRetry = async (
      beat: VideoBeat,
      beatIndex: number,
      varietyPlan?: BeatVarietyPlan,
      nextSeriesEpisode?: { episodeCode: string; title: string; keyEntities?: string[] } | null,
    ) => {
      const refImg = pickRefImageForBeat(beat);
      const genInput = {
        domain: project.domain,
        projectTitle: project.title,
        aspectRatio: project.aspectRatio,
        themeId: project.themeId,
        artStyleId: project.artStyleId,
        brandPaletteId: project.brandPaletteId,
        beat,
        customInstruction: body.customInstruction,
        referenceImageDataUrl: refImg?.dataUrl,
        referenceImageName: refImg?.name,
        hasUploadedImages: uploadedImages.length > 0,
        groundingMode: project.groundingMode,
        sourceExcerpt: resolveExcerptForBeat(beat),
        fullSourceText: combinedSourceText || undefined,
        beatIndex,
        totalBeats: project.beats.length,
        renderMode: body.renderMode ?? 'auto',
        varietyPlan,
        episodeOrdinal: seriesVisOpts.episodeOrdinal,
        nextSeriesEpisode,
      };
      let lastErr: unknown;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          return await aiGenerationQueue.enqueue(() => generateH5SceneWithSettings(settings, genInput));
        } catch (err) {
          lastErr = err;
          const msg = err instanceof Error ? err.message : String(err);
          if (isFatalAuthError(msg) || attempt === 1) break;
          await new Promise((r) => setTimeout(r, 1500));
        }
      }
      throw lastErr instanceof Error ? lastErr : new Error(String(lastErr || 'Lỗi gọi AI vẽ H5'));
    };

    const episodeDna = resolveChannelDna(
      project.domain,
      project.title,
      project.beats.map((b) => b.title).join(' '),
    );
    const seriesVisOpts = await resolveCrossEpisodeVarietyOpts();
    const liveBeatsForVariety = project.beats.map((b) => ({ ...b }));
    for (let i = 0; i < targets.length; i += batchSize) {
      const slice = targets.slice(i, i + batchSize);
      const batchVarietyPlans = planEpisodeVisualVariety(liveBeatsForVariety, body.usedDslTemplates ?? [], {
        forbidTechBoxes: episodeDna.forbidTechBoxes,
        ...seriesVisOpts,
      });
      const settled = await Promise.allSettled(
        slice.map((beat, sliceIdx) => {
          const beatPos = project.beats.findIndex((b) => b.id === beat.id);
          const resolvedIdx = beatPos >= 0 ? beatPos : i + sliceIdx;
          const plan = batchVarietyPlans[resolvedIdx];
          return runBeatWithRetry(beat, resolvedIdx, plan, seriesVisOpts.nextSeriesEpisode).then((res) => ({
            res,
            plan,
          }));
        }),
      );
      settled.forEach((outcome, idx) => {
        const beat = slice[idx];
        if (outcome.status === 'fulfilled') {
          const { res, plan } = outcome.value;
          const tplId = res.compiledFromDsl ? `dsl:${res.compiledFromDsl}` : 'ai-generated';
          generatedMap.set(beat.id, {
            h5Html: res.h5Html,
            h5TemplateId: tplId,
            simulationFamily: beat.simulationFamily ?? plan?.simulationFamily,
            stageShell: beat.stageShell ?? plan?.stageShell,
          });
          const liveIdx = liveBeatsForVariety.findIndex((b) => b.id === beat.id);
          if (liveIdx !== -1) {
            liveBeatsForVariety[liveIdx] = {
              ...liveBeatsForVariety[liveIdx],
              h5Html: res.h5Html,
              h5TemplateId: tplId,
              simulationFamily: beat.simulationFamily ?? plan?.simulationFamily,
              stageShell: beat.stageShell ?? plan?.stageShell,
            };
          }
          totalIn += res.usage.inputTokens;
          totalOut += res.usage.outputTokens;
          totalCachedIn += res.usage.cachedInputTokens ?? 0;
          totalThinking += res.usage.thinkingTokens ?? 0;
          totalUsd += res.usage.costUsd;
          totalVnd += res.usage.costVnd;
          if (res.warningVi) warnings.push(res.warningVi);
        } else {
          const reason = outcome.reason instanceof Error ? outcome.reason.message : String(outcome.reason);
          failedBeats.push({ beatId: beat.id, title: beat.title || beat.id, error: reason });
        }
      });
    }

    const failedMap = new Map(failedBeats.map((f) => [f.beatId, f.error]));

    if (generatedMap.size === 0) {
      // Stamp real error state onto failed beats (never silently pretend 3-box diagram-2d succeeded!)
      const freshFailProj = (await getProjectById(project.id)) ?? project;
      const markedBeats = freshFailProj.beats.map((b) => {
        const errText = failedMap.get(b.id);
        return errText ? { ...b, h5TemplateId: `error:${errText.slice(0, 180)}` } : b;
      });
      await updateProject(project.id, { beats: markedBeats }).catch(() => {});
      return NextResponse.json(
        {
          error: `Lỗi AI / mất kết nối — không vẽ được cảnh H5 nào (${failedBeats.map((f) => f.title).join(', ')}): ${failedBeats[0]?.error || 'Vui lòng thử lại.'}`,
          failedBeats,
        },
        { status: 502 },
      );
    }

    if (failedBeats.length > 0) {
      warnings.unshift(
        `Đã vẽ ${generatedMap.size}/${targets.length} cảnh; còn ${failedBeats.length} cảnh lỗi AI (${failedBeats.map((f) => f.title).join(', ')}). Không tự điền mẫu 3 hộp — bấm "Thử vẽ lại cảnh lỗi" để làm lại!`,
      );
    }

    const aggUsage: TokenUsageRecord = {
      provider: settings.providerId,
      model: settings.model,
      inputTokens: totalIn,
      outputTokens: totalOut,
      cachedInputTokens: totalCachedIn > 0 ? totalCachedIn : undefined,
      thinkingTokens: totalThinking > 0 ? totalThinking : undefined,
      totalTokens: totalIn + totalOut + totalThinking,
      costUsd: Number(totalUsd.toFixed(5)),
      costVnd: totalVnd,
      stage: 'h5',
      createdAt: new Date().toISOString(),
      note: `Vẽ H5 hàng loạt (${generatedMap.size} cảnh)`,
    };

    // Race-safe merge: reload latest beats before saving so parallel opening-intro/single edits are NEVER overwritten!
    const freshProject = (await getProjectById(project.id)) ?? project;
    const mergedBeats = freshProject.beats.map((b) => {
      const gen = generatedMap.get(b.id);
      if (gen) {
        return {
          ...b,
          visualMode: 'h5-scene' as const,
          h5Html: gen.h5Html,
          h5TemplateId: gen.h5TemplateId,
          simulationFamily: b.simulationFamily ?? gen.simulationFamily,
          stageShell: b.stageShell ?? gen.stageShell,
        };
      }
      const errText = failedMap.get(b.id);
      if (errText) {
        return {
          ...b,
          h5TemplateId: `error:${errText.slice(0, 180)}`,
        };
      }
      return b;
    });

    const saved = await updateProject(project.id, { beats: mergedBeats }, aggUsage);
    if (saved && project.seriesId && project.seriesSectionId) {
      await recordCompletedSeriesEpisode({
        seriesId: project.seriesId,
        sectionId: project.seriesSectionId,
        project: saved,
      }).catch(() => {});
    }
    return NextResponse.json({
      project: saved,
      generatedCount: generatedMap.size,
      failedBeats,
      usage: aggUsage,
      warningVi: warnings[0],
    });
  }

  // Single-beat AI 3D H5 generation
  const beatIdx = Math.max(
    0,
    project.beats.findIndex((b) => b.id === body.beatId),
  );
  const beat = project.beats[beatIdx];
  if (!beat) {
    return NextResponse.json({ error: 'Không tìm thấy cảnh cần tạo H5.' }, { status: 404 });
  }

  try {
    const refImg = pickRefImageForBeat(beat);
    const episodeDna = resolveChannelDna(
      project.domain,
      project.title,
      project.beats.map((b) => b.title).join(' '),
    );
    const singleSeriesVisOpts = await resolveCrossEpisodeVarietyOpts();
    const stateMap = new Map((body.renderedBeatStates ?? []).map((s) => [s.beatId, s]));
    const mergedBeatsForVariety = project.beats.map((b) => {
      if (b.h5Html || !stateMap.has(b.id)) return b;
      const st = stateMap.get(b.id)!;
      const shellAttr = st.stageShell ? ` data-shell="${st.stageShell}"` : '';
      const engCalls = (st.usedEngines ?? []).map((e) => `${e}("#sim",{});`).join(' ');
      const circleStub = st.hasGiantCircle ? '<circle r="90" />' : '';
      const syntheticHtml = `<div class="h5-stage"${shellAttr}>${circleStub}<script>${engCalls}</script></div>`;
      return {
        ...b,
        h5Html: syntheticHtml,
        h5TemplateId: st.h5TemplateId ?? b.h5TemplateId,
        simulationFamily: st.simulationFamily ?? b.simulationFamily,
        stageShell: st.stageShell ?? b.stageShell,
      };
    });
    const episodeVarietyPlans = planEpisodeVisualVariety(mergedBeatsForVariety, body.usedDslTemplates ?? [], {
      forbidTechBoxes: episodeDna.forbidTechBoxes,
      regenerateBeatIndex: beatIdx,
      ...singleSeriesVisOpts,
    });
    const singleVarietyPlan = body.mode === 'opening-intro' ? undefined : episodeVarietyPlans[beatIdx];
    const singleInput = {
      domain: project.domain,
      projectTitle: project.title,
      aspectRatio: project.aspectRatio,
      themeId: project.themeId,
      artStyleId: project.artStyleId,
      brandPaletteId: project.brandPaletteId,
      beat,
      customInstruction: body.customInstruction,
      referenceImageDataUrl: refImg?.dataUrl,
      referenceImageName: refImg?.name,
      hasUploadedImages: uploadedImages.length > 0,
      groundingMode: project.groundingMode,
      sourceExcerpt: resolveExcerptForBeat(beat),
      fullSourceText: combinedSourceText || undefined,
      beatIndex: beatIdx,
      totalBeats: project.beats.length,
      h5Mode: (body.mode === 'opening-intro' ? 'opening-intro' : 'standard') as 'opening-intro' | 'standard',
      renderMode: body.renderMode ?? 'auto',
      varietyPlan: singleVarietyPlan,
      episodeOrdinal: singleSeriesVisOpts.episodeOrdinal,
      nextSeriesEpisode: singleSeriesVisOpts.nextSeriesEpisode,
    };
    let res;
    try {
      res = await aiGenerationQueue.enqueue(() => generateH5SceneWithSettings(settings, singleInput));
    } catch (firstErr) {
      const firstMsg = firstErr instanceof Error ? firstErr.message : String(firstErr);
      // Only retry at the HTTP route layer for genuine transient transport/rate-limit/5xx errors;
      // h5-generator.ts already handles internal self-heal + Scene DSL rescue!
      const isTransientTransportErr =
        /\b(?:429|500|502|503|504)\b|rate.?limit|overloaded|resource.?exhausted|econnreset|etimedout|fetch failed|socket/i.test(
          firstMsg,
        );
      if (!isTransientTransportErr) {
        throw firstErr;
      }
      await new Promise((r) => setTimeout(r, 1500));
      res = await aiGenerationQueue.enqueue(() => generateH5SceneWithSettings(settings, singleInput));
    }

    const templateTag =
      body.mode === 'opening-intro'
        ? 'ai-opening-intro'
        : res.compiledFromDsl
          ? `dsl:${res.compiledFromDsl}`
          : 'ai-generated';

    if (body.persist === false) {
      return NextResponse.json({
        beatId: beat.id,
        h5Html: res.h5Html,
        h5TemplateId: templateTag,
        compiledFromDsl: res.compiledFromDsl,
        simulationFamily: beat.simulationFamily ?? singleVarietyPlan?.simulationFamily,
        stageShell: beat.stageShell ?? singleVarietyPlan?.stageShell,
        groundingAudit: res.groundingAudit,
        browserAudit: res.browserAudit,
        usage: res.usage,
        usedFallback: res.usedFallback,
        warningVi: res.warningVi,
      });
    }

    // Race-safe merge: reload latest beats before saving single / opening-intro beat
    const freshProject = (await getProjectById(project.id)) ?? project;
    const nextBeats = freshProject.beats.map((b) =>
      b.id === beat.id
        ? {
            ...b,
            visualMode: 'h5-scene' as const,
            h5Html: res.h5Html,
            h5TemplateId: templateTag,
            simulationFamily: b.simulationFamily ?? singleVarietyPlan?.simulationFamily,
            stageShell: b.stageShell ?? singleVarietyPlan?.stageShell,
          }
        : b,
    );

    const saved = await updateProject(project.id, { beats: nextBeats }, res.usage);
    return NextResponse.json({
      project: saved,
      beatId: beat.id,
      h5Html: res.h5Html,
      h5TemplateId: templateTag,
      compiledFromDsl: res.compiledFromDsl,
      groundingAudit: res.groundingAudit,
      usage: res.usage,
      usedFallback: res.usedFallback,
      warningVi: res.warningVi,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Lỗi gọi AI vẽ hoạt hình H5.';
    if (body.persist !== false) {
      const freshFailProj = (await getProjectById(project.id)) ?? project;
      const markedBeats = freshFailProj.beats.map((b) =>
        b.id === beat.id && !b.h5Html ? { ...b, h5TemplateId: `error:${msg.slice(0, 180)}` } : b,
      );
      await updateProject(project.id, { beats: markedBeats }).catch(() => {});
    }
    return NextResponse.json({ error: msg, beatId: beat.id }, { status: 502 });
  }
}
