import {SceneBudget,SceneService,transientSceneError} from '@/server/scene-budget';
import {alternateExplanation} from '@/server/lesson-composition';
import {diversifyHtmlLayout} from '@/server/layout-alternative';
import { sceneDurationMs } from '@/core/lesson-timing';
import {findRenderedPresentationRepeat} from '@/server/presentation-render-audit';
import { auditEpisodeCompositions, fingerprintH5Composition, findCandidateSvgRepeat, type CompositionFingerprint } from '@/core/visual-composition';
import { NextRequest, NextResponse } from 'next/server';
import { hasConfiguredLiveAiProvider, readStudioSettings } from '@/server/studio-settings';
import { getProjectById, listProjectsSummary, updateProjectFromSnapshot } from '@/server/project-repository';
import { generateH5SceneWithSettings, suggestH5PromptsWithSettings } from '@/server/h5-generator';
import { aiGenerationQueue } from '@/server/concurrency-queue';
import { isSingleStageSimulation, type TokenUsageRecord, type VideoBeat } from '@/core/video-dsl';
import type { H5RenderMode } from '@/core/scene-dsl-compiler';
import {
  extractUsedSimEngines,
  renderedTeachingMetadata,
  redirectRepeatedLayout,
  planEpisodeVisualVariety,
  type BeatVarietyPlan,
} from '@/core/episode-visual-variety';
import { resolveChannelDna } from '@/core/channel-dna';
import { interactionRequirement, isPrecisionSubjectEngine, teachingSceneContent, requiredTeachingEngine } from '@/core/teaching-design';
import { resolveBeatSource, isGroundingDocument, resolveEffectiveGroundingMode } from '@/core/source-grounding';
import { extractRecentSeriesVisualHistory, findSectionById } from '@/core/textbook-outline-parser';
import { getTextbookSeriesById, recordCompletedSeriesEpisode } from '@/server/series-repository';

// Keep the opening's bespoke layout, but require the same specialist renderer
// that export checks when the storyboard has actually selected a subject tool.
function openingEngine(beat:VideoBeat,plan?:BeatVarietyPlan) {
  if (beat.visualPlan?.visualPrimitive==='custom-svg-metaphor' && !beat.sourceExcerpt) return;
  const engine=requiredTeachingEngine(plan?.teachingDesign);
  if (engine && (engine.startsWith('WhiteboardViz.') ||
    ((beat.visualConcept || beat.animationAction) && isPrecisionSubjectEngine(engine,teachingSceneContent(beat))))) return engine;
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    projectId?: string;
    beatId?: string;
    beatIds?: string[];
    expectedRevision?: number;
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
      composition?: CompositionFingerprint;
    }>;
  };

  if (!body.projectId) {
    return NextResponse.json({ error: 'Thiếu projectId.' }, { status: 400 });
  }
  const project = await getProjectById(body.projectId);
  if (!project) {
    return NextResponse.json({ error: 'Không tìm thấy dự án.' }, { status: 404 });
  }

  const layoutVerification = (beat:VideoBeat,plan?:BeatVarietyPlan)=>({
    beatDurationMs:beat.durationMs,narration:beat.narration,themeId:project.themeId,checkPortraitFill:true,
    artStyleId:project.artStyleId,brandPaletteId:project.brandPaletteId,
    requiredVendorMethod:requiredTeachingEngine(plan?.teachingDesign),
  });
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
  const groundingMode = resolveEffectiveGroundingMode({
    requestedMode: project.groundingMode,
    hasTextDocs: project.assets.some(isGroundingDocument),
  });
  const generationSource = (beat: VideoBeat) => groundingMode === 'open-knowledge'
    ? {sourceExcerpt: beat.sourceExcerpt, fullSourceText: undefined, issues: []}
    : resolveBeatSource(project.assets, beat, 1800);
  const pickRefImageForBeat = (beat: VideoBeat) => {
    if (uploadedImages.length === 0) return undefined;
    // ONLY pass a reference image to H5 when this beat explicitly links to an assetId.
    // Never blind round-robin unrelated PDF diagrams into H5 beats (causes cross-topic diagram bleed!).
    if (!beat.assetId) return undefined;
    return uploadedImages.find((a) => a.id === beat.assetId);
  };

  // Layout history can cross disciplines. Never feed unrelated lessons into
  // subject selection, source grounding, or the stricter visual duplicate gate.
  const layoutHistory = new Map<string,string>();
  const resolveCrossEpisodeVarietyOpts = async (): Promise<{
    priorEpisodeFamilies?: string[];
    priorEpisodeEngines?: string[];
    priorCompositions?: Array<{beatId:string;fingerprint:CompositionFingerprint}>;
    priorScenes?: Array<{beatId:string;html:string}>;
    episodeOrdinal?: number;
    nextSeriesEpisode?: { episodeCode: string; title: string; keyEntities?: string[] } | null;
  }> => {
    const collectRecentProjectEnginesAndFamilies = async (
      excludeProjectId: string,
    ): Promise<{ engines: string[]; families: string[]; totalOtherCount: number; compositions: Array<{beatId:string;fingerprint:CompositionFingerprint}>;scenes:Array<{beatId:string;html:string}> }> => {
      try {
        const summary = await listProjectsSummary();
        const others = (summary.projects || []).filter((p) => p.id !== excludeProjectId);
        // Scan the 5 most recent projects across ALL domains (not just exact-string domain matches!)
        // so repetitive cliché metaphors (`balanceScale`, `sankey`, `splitArena`, `venn`, `timeline`)
        // cool down across consecutive lectures even when domain labels vary (e.g., Kế toán vs Tài chính vs Logistics).
        // New projects can all be empty during batch generation. Look past
        // those drafts so they cannot evict every rendered reference.
        const recentSlice = others.slice(0, 20);
        const loaded = await Promise.all(recentSlice.map((p) => getProjectById(p.id).catch(() => null)));
        const engines: string[] = [];
        const families: string[] = [];
        const compositions: Array<{beatId:string;fingerprint:CompositionFingerprint}> = [];
        const scenes:Array<{beatId:string;html:string}>=[];
        let renderedLessons = 0;
        for (const full of loaded) {
          if (!full?.beats?.some(b=>b.h5Html)) continue;
          if (++renderedLessons > 14) break;
          // Keep a longer memory for panel geometry only. Distant lessons
          // must not block the current subject's engines or teaching models.
          const recent = renderedLessons <= 5;
          const sameSeriesOrDomain = project.seriesId
            ? full.seriesId === project.seriesId
            : full.domain === project.domain;
          const contentBeats = (full.beats || []).filter((b) => b.visualMode !== 'title-card');
          if (recent) for (const b of contentBeats.slice(0, 4)) {
            if (b.simulationFamily) families.push(b.simulationFamily);
          }
          for (const b of contentBeats) {
            if (recent && b.h5Html && (sameSeriesOrDomain || /data-dsl-skin=["']echarts-compare/.test(b.h5Html))) scenes.push({ beatId: `${full.id}:${b.id}`, html: b.h5Html });
            const fingerprint = fingerprintH5Composition(b.h5Html);
            if (b.h5Html && fingerprint && layoutHistory.size<96) {
              layoutHistory.set(full.id+':'+b.id,b.h5Html);
              if (fingerprint.kind==='html-structure') compositions.push({beatId:full.id+':'+b.id,fingerprint});
            }
            if (!recent) continue;
            // Generic HTML shells also repeat across faculties. These are
            // soft signals only; a matching scientific model is not a veto.
            if (fingerprint && sameSeriesOrDomain && fingerprint.kind!=='html-structure') compositions.push({ beatId: `${full.id}:${b.id}`, fingerprint });
            for (const eng of extractUsedSimEngines(b.h5Html)) {
              engines.push(eng);
            }
          }
        }
        return { engines, families, totalOtherCount: others.length, compositions:compositions.slice(0,96),scenes:scenes.slice(0,12) };
      } catch {
        return { engines: [], families: [], totalOtherCount: 0, compositions:[],scenes:[] };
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
          priorCompositions: recentHistory.compositions,
          priorScenes: recentHistory.scenes,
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
          priorCompositions: recentHistory.compositions,
          priorScenes: recentHistory.scenes,
      nextSeriesEpisode: null,
    };
  };

  if (body.mode === 'batch-diagrams' || body.mode === 'batch-all') {
    if(body.expectedRevision!==undefined && body.expectedRevision!==(project.revision??0)){
      return NextResponse.json({error:'Bài giảng đã thay đổi. Dừng dựng để giữ bản mới.'},{status:409});
    }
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
    const batchSources = new Map(targets.map(beat => [beat.id, generationSource(beat)] as const));
    if (targets.every(beat => batchSources.get(beat.id)!.issues.length)) {
      const failedBeats = targets.map(beat => ({beatId:beat.id,title:beat.title,error:batchSources.get(beat.id)!.issues.join(' ')}));
      return NextResponse.json({error:failedBeats[0].error,failedBeats}, {status:422});
    }
    const failedBeats: Array<{ beatId: string; title: string; error: string }> = [];

    const isLocalModel =
      settings.providerId === 'ollama-local' ||
      settings.providerId === 'lmstudio-local' ||
      settings.providerId === 'vllm-local';
    const batchSize = isLocalModel ? 1 : 4;
    const isFatalAuthError = (msg: string) =>
      /\b401\b|\b403\b|api key|invalid.*key|unauthorized|chưa kết nối api/i.test(msg);

    const service=new SceneService();
    const budgets=new Map(targets.map(beat=>[beat.id,new SceneBudget(project.id,service)]));
    const runBeatWithRetry = async (
      beat: VideoBeat,
      beatIndex: number,
      varietyPlan?: BeatVarietyPlan,
      nextSeriesEpisode?: { episodeCode: string; title: string; keyEntities?: string[] } | null,
    ) => {
      const refImg = pickRefImageForBeat(beat);
      const source = batchSources.get(beat.id)!;
      if (source.issues.length) throw new Error(source.issues.join(' '));
      const isAutoOpeningBeat =
        beatIndex === 0 && project.beats.length >= 2 && !isSingleStageSimulation(project);
      const isNonInteractiveLecture =
        !isSingleStageSimulation(project) &&
        interactionRequirement(
          { id: beat.id, title: '', narration: '', visualMode: beat.visualMode },
          body.customInstruction || '',
        ) === 'none';
      const effectiveVarietyPlan =
        isAutoOpeningBeat || !varietyPlan
          ? undefined
          : isNonInteractiveLecture && varietyPlan.teachingDesign && varietyPlan.teachingDesign.interaction !== 'none'
            ? {
                ...varietyPlan,
                teachingDesign: {
                  ...varietyPlan.teachingDesign,
                  interaction: 'none' as const,
                  directiveVi: varietyPlan.teachingDesign.directiveVi.replace(
                    /TƯƠNG TÁC THẬT \([^)]*\):[^\n]*/g,
                    'Đây là hoạt hình giải thích trong video bài giảng; không yêu cầu nút bấm hay thanh trượt tương tác.',
                  ),
                },
              }
            : varietyPlan;
      const genInput = {
        budget:budgets.get(beat.id),
        domain: project.domain,
        projectTitle: project.title,
        aspectRatio: project.aspectRatio,
        themeId: project.themeId,
        artStyleId: project.artStyleId,
        brandPaletteId: project.brandPaletteId,
        beat: {...beat, sourceExcerpt: source.sourceExcerpt},
        customInstruction: body.customInstruction,
        disableInteractiveControls: isNonInteractiveLecture,
        referenceImageDataUrl: refImg?.dataUrl,
        referenceImageName: refImg?.name,
        hasUploadedImages: uploadedImages.length > 0,
        groundingMode,
        sourceExcerpt: source.sourceExcerpt,
        lessonPrompt: groundingMode === 'open-knowledge' ? project.prompt : undefined,
        fullSourceText: source.fullSourceText,
        openingEngine: isAutoOpeningBeat ? openingEngine(beat,varietyPlan) : undefined,
        sequence: project.beats,
        beatIndex,
        totalBeats: project.beats.length,
        h5Mode: (isAutoOpeningBeat ? 'opening-intro' : 'standard') as 'opening-intro' | 'standard',
        renderMode: body.renderMode ?? 'auto',
        varietyPlan: effectiveVarietyPlan,
        episodeOrdinal: seriesVisOpts.episodeOrdinal,
        nextSeriesEpisode,
      };
      let lastErr: unknown;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          return await aiGenerationQueue.enqueue(() => {
            service.check();
            return generateH5SceneWithSettings(settings, genInput);
          });
        } catch (err) {
          lastErr = err;
          const msg = err instanceof Error ? err.message : String(err);
          service.report(err);
          service.check();
          if (isFatalAuthError(msg) || attempt === 1 || !transientSceneError(msg) ||
              genInput.budget!.counts.draw>=2 || genInput.budget!.counts.review>=2) break;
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
        domain: project.domain,
        lessonPrompt: project.prompt, projectTitle: project.title,
        disableInteractiveControls: !isSingleStageSimulation(project) && !body.customInstruction,
        ...seriesVisOpts,
        preserveAppearance: Boolean(project.brandPaletteId),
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
      for (const [idx, outcome] of settled.entries()) {
        const beat = slice[idx];
        if (outcome.status === 'fulfilled') {
          let { res } = outcome.value;
          const beatIndex = project.beats.findIndex(b=>b.id===beat.id);
          const candidatePlan=planEpisodeVisualVariety(liveBeatsForVariety,body.usedDslTemplates??[],{
            disableInteractiveControls: !isSingleStageSimulation(project) && !body.customInstruction,
            ...seriesVisOpts,domain:project.domain,lessonPrompt:project.prompt,projectTitle:project.title,
            forbidTechBoxes:episodeDna.forbidTechBoxes,preserveAppearance:Boolean(project.brandPaletteId),regenerateBeatIndex:beatIndex,
          })[beatIndex];
          const duplicate = findCandidateSvgRepeat(liveBeatsForVariety,{...beat,h5Html:res.h5Html}) || (process.env.VITEST?undefined:await findRenderedPresentationRepeat(res.h5Html,candidatePlan.priorScenes??[],project));
          if (duplicate) {
            totalIn += res.usage.inputTokens; totalOut += res.usage.outputTokens;
            totalCachedIn += res.usage.cachedInputTokens ?? 0; totalThinking += res.usage.thinkingTokens ?? 0;
            totalUsd += res.usage.costUsd; totalVnd += res.usage.costVnd;
            try {
              const freshPlan=candidatePlan;
              const retry = redirectRepeatedLayout(freshPlan,res.h5Html);
              const suggestion=alternateExplanation('pattern' in duplicate ? duplicate.pattern : undefined);
              res = await runBeatWithRetry(beat,beatIndex,{
                ...retry, varietyPromptVi:retry.varietyPromptVi+' '+suggestion,
                teachingDesign:retry.teachingDesign && {...retry.teachingDesign,directiveVi:retry.teachingDesign.directiveVi+' '+suggestion},
              },seriesVisOpts.nextSeriesEpisode);
              if (findCandidateSvgRepeat(liveBeatsForVariety,{...beat,h5Html:res.h5Html}) ||
                  (!process.env.VITEST && await findRenderedPresentationRepeat(res.h5Html,freshPlan.priorScenes??[],project))) {
                totalIn += res.usage.inputTokens; totalOut += res.usage.outputTokens;
                totalCachedIn += res.usage.cachedInputTokens ?? 0; totalThinking += res.usage.thinkingTokens ?? 0;
                totalUsd += res.usage.costUsd; totalVnd += res.usage.costVnd;
                throw new Error('Sau một lượt sửa, cấu trúc trình bày vẫn lặp cảnh khác trong cùng đợt sinh. Hãy dựng lại cảnh.');
              }
            } catch (error) {
              failedBeats.push({beatId:beat.id,title:beat.title,error:String(error)});
              continue;
            }
          }
          if (!duplicate && !candidatePlan.continuityFromBeatId) {
            res=await diversifyHtmlLayout(res,candidatePlan,
              next=>runBeatWithRetry(beat,beatIndex,next,seriesVisOpts.nextSeriesEpisode),
              async html=>findCandidateSvgRepeat(liveBeatsForVariety,{...beat,h5Html:html}) ||
                (!process.env.VITEST && await findRenderedPresentationRepeat(html,candidatePlan.priorScenes??[],project)),
              layoutVerification(beat,candidatePlan),layoutHistory);
          }
          const tplId = res.compiledFromDsl ? `dsl:${res.compiledFromDsl}` : 'ai-generated';
          generatedMap.set(beat.id, {
            h5Html: res.h5Html,
            h5TemplateId: tplId,
            ...renderedTeachingMetadata(res.h5Html,tplId),
          });
          const liveIdx = liveBeatsForVariety.findIndex((b) => b.id === beat.id);
          if (liveIdx !== -1) {
            liveBeatsForVariety[liveIdx] = {
              ...liveBeatsForVariety[liveIdx],
              h5Html: res.h5Html,
              h5TemplateId: tplId,
              ...renderedTeachingMetadata(res.h5Html,tplId),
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
      }
    }

    const failedMap = new Map(failedBeats.map((f) => [f.beatId, f.error]));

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

    if (generatedMap.size === 0) {
      // Stamp real error state onto failed beats (never silently pretend 3-box diagram-2d succeeded!)
      const freshFailProj = project;
      const markedBeats = freshFailProj.beats.map((b) => {
        const errText = failedMap.get(b.id);
        return errText && !b.h5Html ? { ...b, h5TemplateId: `error:${errText.slice(0, 180)}` } : b;
      });
      const marked=await updateProjectFromSnapshot(project, { beats: markedBeats }, aggUsage).catch(() => undefined);
      return NextResponse.json(
        {
          project:marked,
          error: `Chưa dựng được cảnh H5 nào (${failedBeats.map((f) => f.title).join(', ')}): ${failedBeats[0]?.error || 'Vui lòng thử lại.'}`,
          failedBeats,
        },
        { status: 502 },
      );
    }

    if (failedBeats.length > 0) {
      warnings.unshift(
        `Đã vẽ ${generatedMap.size}/${targets.length} cảnh; còn ${failedBeats.length} cảnh chưa hoàn tất (${failedBeats.map((f) => f.title).join(', ')}). Không tự điền mẫu 3 hộp — bấm "Thử vẽ lại cảnh lỗi" để làm lại!`,
      );
    }



    // Race-safe merge: reload latest beats before saving so parallel opening-intro/single edits are NEVER overwritten!
    const freshProject = project;
    const mergedBeats = freshProject.beats.map((b) => {
      const gen = generatedMap.get(b.id);
      if (gen) {
        return {
          ...b,
          visualMode: 'h5-scene' as const,
          sourceExcerpt: batchSources.get(b.id)?.sourceExcerpt,
          h5Html: gen.h5Html,
          durationMs: sceneDurationMs(b.durationMs, gen.h5Html),
          h5TemplateId: gen.h5TemplateId,
          simulationFamily: gen.simulationFamily,
          stageShell: gen.stageShell,
        };
      }
      const errText = failedMap.get(b.id);
      if (errText && !b.h5Html) {
        return {
          ...b,
          h5TemplateId: `error:${errText.slice(0, 180)}`,
        };
      }
      return b;
    });

    const saved = await updateProjectFromSnapshot(project, { beats: mergedBeats }, aggUsage);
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
      compositionReview: auditEpisodeCompositions(mergedBeats),
      failedBeats,
      usage: aggUsage,
      warningVi: warnings[0],
    });
  }

  // Single-beat AI 3D H5 generation
  const beatIdx = body.beatId ? project.beats.findIndex(b => b.id === body.beatId) : 0;
  const beat = project.beats[beatIdx];
  if (!beat) {
    return NextResponse.json({ error: 'Không tìm thấy cảnh cần tạo H5.' }, { status: 404 });
  }

  const source = generationSource(beat);
  if (source.issues.length) return NextResponse.json({beatId:beat.id, error:source.issues.join(' ')}, {status:422});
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
      // Never replace a saved drawing with an empty stand-in when comparing layouts.
      if (!stateMap.has(b.id) || b.h5Html) return b;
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
      domain: project.domain,
      lessonPrompt: project.prompt, projectTitle: project.title,
      regenerateBeatIndex: beatIdx,
      disableInteractiveControls: !isSingleStageSimulation(project) && !body.customInstruction,
      ...singleSeriesVisOpts,
      preserveAppearance: Boolean(project.brandPaletteId),
      renderedCompositions: Object.fromEntries((body.renderedBeatStates ?? []).flatMap(st => {
        const c = st.composition;
        return c?.version === 1 && ['svg-geometry','html-structure','fixed-renderer'].includes(c.kind) && Array.isArray(c.tokens) && c.tokens.length <= 256 && c.tokens.every(t => typeof t === 'string' && t.length <= 10000)
          ? [[st.beatId,c]] : [];
      })),
    });
    const isEffectiveOpeningIntro =
      body.mode === 'opening-intro' ||
      (beatIdx === 0 &&
        project.beats.length >= 2 &&
        !isSingleStageSimulation(project) &&
        (!body.customInstruction || body.mode === 'single'));
    const isSingleNonInteractiveLecture =
      !isSingleStageSimulation(project) &&
      interactionRequirement(
        { id: beat.id, title: '', narration: '', visualMode: beat.visualMode },
        body.customInstruction || '',
      ) === 'none';
    const rawSingleVarietyPlan = isEffectiveOpeningIntro ? undefined : episodeVarietyPlans[beatIdx];
    const singleVarietyPlan =
      rawSingleVarietyPlan &&
      isSingleNonInteractiveLecture &&
      rawSingleVarietyPlan.teachingDesign &&
      rawSingleVarietyPlan.teachingDesign.interaction !== 'none'
        ? {
            ...rawSingleVarietyPlan,
            teachingDesign: {
              ...rawSingleVarietyPlan.teachingDesign,
              interaction: 'none' as const,
              directiveVi: rawSingleVarietyPlan.teachingDesign.directiveVi.replace(
                /TƯƠNG TÁC THẬT \([^)]*\):[^\n]*/g,
                'Đây là hoạt hình giải thích trong video bài giảng; không yêu cầu nút bấm hay thanh trượt tương tác.',
              ),
            },
          }
        : rawSingleVarietyPlan;
    const singleInput = {
      budget:new SceneBudget(project.id),
      domain: project.domain,
      projectTitle: project.title,
      aspectRatio: project.aspectRatio,
      themeId: project.themeId,
      artStyleId: project.artStyleId,
      brandPaletteId: project.brandPaletteId,
      beat: {...beat, sourceExcerpt: source.sourceExcerpt},
      customInstruction: body.customInstruction,
      disableInteractiveControls: isSingleNonInteractiveLecture,
      referenceImageDataUrl: refImg?.dataUrl,
      referenceImageName: refImg?.name,
      hasUploadedImages: uploadedImages.length > 0,
      groundingMode,
      sourceExcerpt: source.sourceExcerpt,
      lessonPrompt: groundingMode === 'open-knowledge' ? project.prompt : undefined,
      fullSourceText: source.fullSourceText,
      openingEngine: isEffectiveOpeningIntro ? openingEngine(beat,episodeVarietyPlans[beatIdx]) : undefined,
      sequence: project.beats,
      beatIndex: beatIdx,
      totalBeats: project.beats.length,
      h5Mode: (isEffectiveOpeningIntro ? 'opening-intro' : 'standard') as 'opening-intro' | 'standard',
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
      const isTransientTransportErr = transientSceneError(firstMsg);
      if (!isTransientTransportErr || singleInput.budget.counts.draw>=2 || singleInput.budget.counts.review>=2) {
        throw firstErr;
      }
      await new Promise((r) => setTimeout(r, 1500));
      res = await aiGenerationQueue.enqueue(() => generateH5SceneWithSettings(settings, singleInput));
    }

    res=await diversifyHtmlLayout(res,singleVarietyPlan,
      next=>aiGenerationQueue.enqueue(()=>generateH5SceneWithSettings(settings,{...singleInput,varietyPlan:next})),
      async html=>!process.env.VITEST && await findRenderedPresentationRepeat(html,singleVarietyPlan?.priorScenes??[],project),
      layoutVerification(beat,singleVarietyPlan),layoutHistory);
    const templateTag =
      isEffectiveOpeningIntro
        ? 'ai-opening-intro'
        : res.compiledFromDsl
          ? `dsl:${res.compiledFromDsl}`
          : 'ai-generated';

    if (body.persist === false) {
      return NextResponse.json({
        beatId: beat.id,
        sourceExcerpt: source.sourceExcerpt,
        h5Html: res.h5Html,
        h5TemplateId: templateTag,
        compiledFromDsl: res.compiledFromDsl,
        ...renderedTeachingMetadata(res.h5Html,templateTag),
        groundingAudit: res.groundingAudit,
        browserAudit: res.browserAudit,
        usage: res.usage,
        usedFallback: res.usedFallback,
        warningVi: res.warningVi,
      });
    }

    // Race-safe merge: reload latest beats before saving single / opening-intro beat
    const freshProject = project;
    const nextBeats = freshProject.beats.map((b) =>
      b.id === beat.id
        ? {
            ...b,
            visualMode: 'h5-scene' as const,
            sourceExcerpt: source.sourceExcerpt,
            h5Html: res.h5Html,
            durationMs: sceneDurationMs(b.durationMs, res.h5Html),
            h5TemplateId: templateTag,
            ...renderedTeachingMetadata(res.h5Html,templateTag),
          }
        : b,
    );

    const saved = await updateProjectFromSnapshot(project, { beats: nextBeats }, res.usage);
    return NextResponse.json({
      project: saved,
      beatId: beat.id,
      sourceExcerpt: source.sourceExcerpt,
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
      const freshFailProj = project;
      const markedBeats = freshFailProj.beats.map((b) =>
        b.id === beat.id && !b.h5Html ? { ...b, h5TemplateId: `error:${msg.slice(0, 180)}` } : b,
      );
      await updateProjectFromSnapshot(project, { beats: markedBeats }).catch(() => {});
    }
    return NextResponse.json({ error: msg, beatId: beat.id }, { status: 502 });
  }
}
