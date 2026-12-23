import { sceneDurationMs } from '@/core/lesson-timing';
import { interactionRequirement, isPrecisionSubjectEngine, requiredTeachingEngine, teachingSceneContent } from '@/core/teaching-design';
import { SceneBudget, SceneService, transientSceneError } from './scene-budget';
import { staleLesson } from './lesson-lineage';
import { findRenderedPresentationRepeat } from './presentation-render-audit';
import { resolveBeatSource, isGroundingDocument, resolveEffectiveGroundingMode } from '@/core/source-grounding';
import { findCandidateSvgRepeat } from '@/core/visual-composition';
import type { LectureVideoProject, TokenUsageRecord } from '@/core/video-dsl';
import { assertExportRevision, assertLectureReady } from '@/server/lecture-preflight';
import { enqueueDurableTask, startDurableTaskWorker, type TaskContext } from '@/server/durable-tasks';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  narrationForVoice,
  isSingleStageSimulation,
  resolveLectureDepthPlan,
  resolveSmartDefaultBackground,
  type AspectRatio,
  type IngestedAsset,
  type LectureDepthPreset,
  type VideoBeat,
  type VideoStylePreset,
  type VisualMixMode,
  type VoiceId,
} from '@/core/video-dsl';
import {
  extractUsedSimEngines,
  planEpisodeVisualVariety,
  redirectRepeatedLayout,
  renderedTeachingMetadata,
  type BeatVarietyPlan,
} from '@/core/episode-visual-variety';
import { resolveChannelDna } from '@/core/channel-dna';
import { readJsonStorage, writeJsonStorage } from '@/server/cloud-storage';
import { aiGenerationQueue } from '@/server/concurrency-queue';
import { generateH5SceneWithSettings, type GenerateH5Result } from '@/server/h5-generator';
import { generateStoryboardWithSettings } from '@/server/llm-storyboard-engine';
import { MP4_EXPORTS_DIR } from '@/server/bullmq-runtime';
import { renderProjectWithPlaywrightMp4 } from '@/server/playwright-mp4-renderer';
import {
  hasPostgresConfigured,
  pgGetApiJob,
  pgListApiJobs,
  pgUpsertApiJob,
  type PgApiJobRow,
} from '@/server/postgres-db';
import {
  createProject,
  getProjectById,
  listProjectsSummary,
  updateProjectFromSnapshot,
} from '@/server/project-repository';
import { hasConfiguredLiveAiProvider, readStudioSettings } from '@/server/studio-settings';
import { synthesizeBeatSpeech } from '@/server/tts-ffmpeg';
import { resolvePhotoWaterfall } from '@/server/visual-asset-resolver';
import { validateSafeProviderBaseUrl } from '@/server/security-guards';

export type PublicApiJobType = 'generate_lecture' | 'export_mp4';
export type PublicApiJobStatus = 'queued' | 'running' | 'completed' | 'failed';

export interface PublicApiJobRecord {
  id: string;
  apiKeyId: string | null;
  type: PublicApiJobType;
  status: PublicApiJobStatus;
  pct: number;
  stageVi: string;
  projectId: string | null;
  webhookUrl: string | null;
  webhookSecret?: string | null;
  webhookStatus: string | null;
  result: Record<string, unknown> | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

const JOBS_JSON_PATH = path.join(process.cwd(), 'data', 'api-jobs.json');

function rowToJob(row: PgApiJobRow): PublicApiJobRecord {
  return {
    id: row.id,
    apiKeyId: row.api_key_id,
    type: (row.type === 'export_mp4' ? 'export_mp4' : 'generate_lecture') as PublicApiJobType,
    status: (row.status as PublicApiJobStatus) || 'queued',
    pct: Number(row.pct) || 0,
    stageVi: row.stage_vi || '',
    projectId: row.project_id,
    webhookUrl: row.webhook_url,
    webhookSecret: row.webhook_secret,
    webhookStatus: row.webhook_status,
    result: row.result_json,
    errorMessage: row.error_message,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

export function toPublicJobResponse(job: PublicApiJobRecord, baseUrl: string): Record<string, unknown> {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const out: Record<string, unknown> = {
    id: job.id,
    type: job.type,
    status: job.status,
    pct: job.pct,
    stageVi: job.stageVi,
    projectId: job.projectId,
    webhookStatus: job.webhookStatus,
    error: job.errorMessage,
    result: job.result,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
    statusUrl: `${cleanBase}/api/v1/jobs/${job.id}`,
  };
  if (job.projectId) {
    out.embedUrl = `${cleanBase}/embed/${job.projectId}`;
    out.htmlExportUrl = `${cleanBase}/api/v1/projects/${job.projectId}/html`;
    out.subtitlesUrl = `${cleanBase}/api/v1/projects/${job.projectId}/subtitles?format=vtt`;
  }
  if (job.type === 'export_mp4' && job.status === 'completed') {
    out.downloadUrl = `${cleanBase}/api/v1/jobs/${job.id}/download`;
  }
  return out;
}

async function readJobsJson(): Promise<PublicApiJobRecord[]> {
  const stored = await readJsonStorage<PublicApiJobRecord[]>(JOBS_JSON_PATH, 'api-jobs');
  return Array.isArray(stored) ? stored : [];
}

async function saveJob(job: PublicApiJobRecord): Promise<PublicApiJobRecord> {
  job.updatedAt = new Date().toISOString();
  if (hasPostgresConfigured()) {
    return rowToJob(await pgUpsertApiJob({id:job.id,apiKeyId:job.apiKeyId,type:job.type,status:job.status,pct:job.pct,stageVi:job.stageVi,projectId:job.projectId,webhookUrl:job.webhookUrl,webhookSecret:job.webhookSecret,webhookStatus:job.webhookStatus,resultJson:job.result,errorMessage:job.errorMessage}));
  }
  await writeJsonStorage(path.join(process.cwd(),'data','api-jobs',`${job.id}.json`),`api-job-${job.id}`,job);
  return job;
}
export async function getPublicApiJob(jobId: string): Promise<PublicApiJobRecord | null> {
  if (!/^[a-zA-Z0-9_-]+$/.test(jobId)) return null;
  if (hasPostgresConfigured()) {const row=await pgGetApiJob(jobId);return row?rowToJob(row):null;}
  const stored=await readJsonStorage<PublicApiJobRecord>(path.join(process.cwd(),'data','api-jobs',`${jobId}.json`),`api-job-${jobId}`);
  return stored ?? (await readJobsJson()).find((j)=>j.id===jobId) ?? null;
}
export async function listPublicApiJobs(limit = 20): Promise<PublicApiJobRecord[]> {
  if(hasPostgresConfigured()) return (await pgListApiJobs(limit)).map(rowToJob);
  const names=await fs.readdir(path.join(process.cwd(),'data','api-jobs')).catch(()=>[] as string[]);
  const fresh=await Promise.all(names.filter((n)=>n.endsWith('.json')).map((n)=>getPublicApiJob(n.slice(0,-5))));
  const all=new Map((await readJobsJson()).map((j)=>[j.id,j]));
  for(const j of fresh) if(j)all.set(j.id,j);
  return [...all.values()].sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,limit);
}

export function signWebhookPayload(payloadStr: string, secret: string): string {
  return `sha256=${crypto.createHmac('sha256', secret).update(payloadStr).digest('hex')}`;
}

async function deliverWebhook(
  job: PublicApiJobRecord,
  eventName: string,
  baseUrl: string,
): Promise<string | null> {
  const url = (job.webhookUrl || '').trim();
  if (!url || !/^https?:\/\//i.test(url)) return null;
  const webhookCheck = validateSafeProviderBaseUrl('local-vieneu', url);
  if (!webhookCheck.ok) return `blocked (${webhookCheck.errorVi || 'unsafe webhook url'})`;
  const payload = {
    event: eventName,
    timestamp: new Date().toISOString(),
    data: toPublicJobResponse(job, baseUrl),
  };
  const bodyStr = JSON.stringify(payload);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'User-Agent': 'AI-Lecture-Video-Studio-Webhook/1.0',
    'X-ALV-Event': eventName,
    'X-ALV-Job-Id': job.id,
    'X-ALV-Event-Id': `${job.id}:${eventName}`,
  };
  if (job.webhookSecret?.trim()) {
    headers['X-ALV-Signature'] = signWebhookPayload(bodyStr, job.webhookSecret.trim());
  }
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: bodyStr,
      signal: AbortSignal.timeout(15_000),
    });
    return res.ok ? `delivered (${res.status})` : `failed (${res.status})`;
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'network error';
    return `failed (${msg.slice(0, 60)})`;
  }
}

export interface GenerateLectureJobInput {
  apiKeyId: string | null;
  baseUrl: string;
  prompt: string;
  domain?: string;
  aspectRatio?: AspectRatio;
  depthPreset?: LectureDepthPreset;
  targetDurationSec?: number;
  stylePreset?: VideoStylePreset;
  visualMixMode?: VisualMixMode;
  voiceId?: VoiceId;
  speechRate?: number;
  autoH5?: boolean;
  autoTts?: boolean;
  assets?: IngestedAsset[];
  webhookUrl?: string;
  webhookSecret?: string;
}

export async function enqueueGenerateLectureJob(
  input: GenerateLectureJobInput,
): Promise<PublicApiJobRecord> {
  const jobId = `job_${crypto.randomBytes(6).toString('hex')}`;
  const now = new Date().toISOString();
  const initial: PublicApiJobRecord = {
    id: jobId,
    apiKeyId: input.apiKeyId,
    type: 'generate_lecture',
    status: 'queued',
    pct: 5,
    stageVi: 'Đã tiếp nhận yêu cầu tạo bài giảng...',
    projectId: null,
    webhookUrl: input.webhookUrl?.trim() || null,
    webhookSecret: input.webhookSecret?.trim() || null,
    webhookStatus: null,
    result: null,
    errorMessage: null,
    createdAt: now,
    updatedAt: now,
  };
  await saveJob(initial);

  await enqueueDurableTask(jobId, {kind:'generate',input,initial});
  startPublicJobWorker();


  return initial;
}

export async function enqueueExportMp4Job(params: {
  revision: number;
  apiKeyId: string | null;
  baseUrl: string;
  projectId: string;
  fps?: 24 | 30;
  webhookUrl?: string;
  webhookSecret?: string;
}): Promise<PublicApiJobRecord> {
  const jobId = `job_mp4_${crypto.randomBytes(6).toString('hex')}`;
  const now = new Date().toISOString();
  const initial: PublicApiJobRecord = {
    id: jobId,
    apiKeyId: params.apiKeyId,
    type: 'export_mp4',
    status: 'queued',
    pct: 5,
    stageVi: 'Đang chuẩn bị kết xuất Video MP4 1080p...',
    projectId: params.projectId,
    webhookUrl: params.webhookUrl?.trim() || null,
    webhookSecret: params.webhookSecret?.trim() || null,
    webhookStatus: null,
    result: null,
    errorMessage: null,
    createdAt: now,
    updatedAt: now,
  };
  await saveJob(initial);

  await enqueueDurableTask(jobId, {kind:'mp4',input:params,initial});
  startPublicJobWorker();


  return initial;
}

// JSONB may reorder object properties. Array order, including script order,
// is significant. Credentials, callback URLs and progress are not inputs.
function inputFingerprint(value:unknown) {
  return crypto.createHash('sha256').update(JSON.stringify(value,(_,v)=>
    v && typeof v==='object' && !Array.isArray(v)
      ? Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])) : v
  )).digest('hex');
}
function beatContent(b:VideoBeat){
  return [b.id,b.title,b.narration,b.diagramLabels,b.sourceRef,b.sourceAnchor,b.visualConcept,b.animationAction,b.visualPlan];
}
type SavedH5=GenerateH5Result & {inputKey?:string};

async function runGenerateLecture(input: GenerateLectureJobInput, initial: PublicApiJobRecord, ctx: TaskContext): Promise<void> {
    const job = await getPublicApiJob(initial.id) ?? { ...initial };
    if (job.status === 'completed' || job.status === 'failed') return;
    try {
      const settings = await readStudioSettings();
      if (!hasConfiguredLiveAiProvider(settings)) {
        throw new Error('Studio chưa cấu hình AI Provider (Gemini / OpenAI / Ollama).');
      }

      const assets = input.assets ?? [];
      const docChars = assets.reduce((sum, a) => sum + (a.extractedText?.length ?? 0), 0);
      const imageCount = assets.filter((a) => a.kind === 'image' && a.dataUrl).length;
      const depthPlan = resolveLectureDepthPlan({
        depthPreset: input.depthPreset,
        targetDurationSec: input.targetDurationSec ?? 150,
        docChars,
        imageCount,
        promptChars: input.prompt.length,
      });

      const domain = input.domain || 'auto';
      const aspectRatio: AspectRatio = input.aspectRatio === '9:16' ? '9:16' : '16:9';
      const stylePreset: VideoStylePreset = input.stylePreset ?? 'slide-lecture';
      const visualMixMode: VisualMixMode = input.visualMixMode ?? 'auto-hybrid';
      const voiceId: VoiceId = input.voiceId ?? 'vi-VN-NamMinhNeural';
      const speechRate = Math.max(0.75, Math.min(1.35, input.speechRate ?? 1.0));
      const initialBg = resolveSmartDefaultBackground(input.prompt.slice(0, 320));

      job.status = 'running';
      job.pct = 15;
      job.stageVi = 'Đang soạn kịch bản bài giảng bằng AI...';
      await saveJob(job);

      const stableProjectId = job.projectId || `proj_${job.id}`;
      const created = await getProjectById(stableProjectId) ?? await createProject({
        title: input.prompt.slice(0, 72),
        domain,
        prompt: input.prompt,
        aspectRatio,
        stylePreset,
        themeId: initialBg.themeId,
        artStyleId: initialBg.artStyleId,
        subtitlePreset: initialBg.subtitlePreset,
        depthPreset: depthPlan.preset.id,
        visualMixMode,
        voiceId,
        speechRate,
        targetDurationSec: depthPlan.effectiveDurationSec,
        assets,
      }, stableProjectId);
      job.projectId = created.id;
      await saveJob(job);

      const storyInput = {
          prompt: input.prompt,
          domain,
          targetDurationSec: depthPlan.effectiveDurationSec,
          depthPreset: depthPlan.preset.id,
          visualMixMode,
          aspectRatio,
          stylePreset,
          speechRate,
          assets,
      };
      const storyKey=inputFingerprint([created.id,storyInput]);
      if(ctx.checkpoint.storyKey && ctx.checkpoint.storyKey!==storyKey)
        throw new Error('Đề hoặc học liệu đã thay đổi. Không dùng lại kịch bản trong điểm tiếp tục.');
      const storyboard = (ctx.checkpoint.storyboard as Awaited<ReturnType<typeof generateStoryboardWithSettings>> | undefined) ?? await aiGenerationQueue.enqueue(() =>
        generateStoryboardWithSettings(settings,storyInput),
      );

      if(ctx.checkpoint.storyboardApplied && (created.prompt!==input.prompt ||
        inputFingerprint(created.assets.filter(isGroundingDocument))!==inputFingerprint(assets.filter(isGroundingDocument)) ||
        inputFingerprint(created.beats.map(beatContent))!==inputFingerprint(storyboard.beats.map(beatContent))))
        throw new Error('Kịch bản đã thay đổi trong Studio. Dừng tiếp tục để giữ bản đã sửa.');
      if (!ctx.checkpoint.storyKey) await ctx.saveCheckpoint({...ctx.checkpoint,storyboard,storyKey});
      let workingBeats: VideoBeat[] = [...(ctx.checkpoint.storyboardApplied ? created.beats : storyboard.beats)];
      const workingAssets: IngestedAsset[] = [...(ctx.checkpoint.storyboardApplied ? created.assets : assets)];

      const groundingMode = resolveEffectiveGroundingMode({requestedMode:storyboard.groundingMode, hasTextDocs:workingAssets.some(isGroundingDocument)});
      if(workingBeats.some(b=>b.h5Html && staleLesson(b.h5Html,b,groundingMode==='open-knowledge'?input.prompt:resolveBeatSource(workingAssets,b).fullSourceText)))
        throw new Error('Hình H5 lưu trước đó không còn khớp lời giảng hoặc đề bài.');
      let saveBase = structuredClone(created);
      const persistProject = async (_id: string, patch: Partial<LectureVideoProject>, usage?: TokenUsageRecord) => {
        const saved = await updateProjectFromSnapshot(saveBase, patch, usage);
        if (!saved) throw new Error('Dự án đã bị xóa.');
        saveBase = structuredClone(saved);
        return saved;
      };
      await persistProject(
        created.id,
        {
          title: storyboard.title,
          beats: workingBeats,
          assets: workingAssets,
          groundingMode,
          groundingReport: storyboard.groundingReport,
        },
        {...storyboard.usage,eventId:`${job.id}:storyboard`},
      );

      await ctx.saveCheckpoint({...ctx.checkpoint,storyboardApplied:true});

      // Step 2: Resolve Wikimedia/Openverse photos for image-focus beats (0 token)
      job.pct = 38;
      job.stageVi = `Đã soạn ${workingBeats.length} cảnh · Đang tìm ảnh minh họa & vẽ hoạt hình H5...`;
      await saveJob(job);

      for (let i = 0; i < workingBeats.length; i++) {
        const b = workingBeats[i];
        if (b.visualMode === 'image-focus' && !b.assetId) {
          const resolved = await resolvePhotoWaterfall(
            settings,
            b.imageQuery?.trim() || `${storyboard.title} ${b.title}`,
            false,
          ).catch(() => null);
          if (resolved) {
            workingAssets.push(resolved.asset);
            workingBeats[i] = {
              ...b,
              assetId: resolved.asset.id,
              photoOverlay: b.photoOverlay ?? 'canva-split',
              imageSource: resolved.source,
            };
          } else {
            workingBeats[i] = { ...b, visualMode: 'diagram-2d', assetId: undefined };
          }
        }
      }

      // Keep the same bounded transport and visual repair budget as Studio.
      const failedH5Beats: Array<{ title: string; error: string }> = [];
      let h5TargetTotal = 0;
      if (input.autoH5 !== false) {
        const h5Targets = workingBeats
          .map((b, idx) => ({ b, idx }))
          .filter(({ b }) => b.visualMode !== 'image-focus' && !b.h5Html);
        h5TargetTotal = h5Targets.length;
        const batchSize = ['ollama-local','lmstudio-local','vllm-local'].includes(settings.providerId) ? 1 : 4;
        const service=new SceneService();
        const budgets=new Map(h5Targets.map(({b})=>[b.id,new SceneBudget(created.id,service)]));
        const inputKeys=new Map<string,string>();
        const singleStage=isSingleStageSimulation(created);
        const jobDna = resolveChannelDna(
          domain,
          storyboard.title,
          workingBeats.map((b) => b.title).join(' '),
        );
        // Gather cross-project visual history from up to 3 recent projects so consecutive API jobs rotate engines & closing slides!
        let priorEpisodeEngines: string[] = [];
        let priorEpisodeFamilies: string[] = [];
        let episodeOrdinal = 0;
        try {
          const summary = await listProjectsSummary();
          const others = (summary.projects || []).filter((p) => p.id !== created.id);
          episodeOrdinal = others.length;
          const loaded = await Promise.all(
            others.slice(0, 3).map((p) => getProjectById(p.id).catch(() => null)),
          );
          for (const full of loaded) {
            if (!full) continue;
            const cBeats = (full.beats || []).filter((b) => b.visualMode !== 'title-card');
            for (const b of cBeats.slice(0, 4)) {
              if (b.simulationFamily) priorEpisodeFamilies.push(b.simulationFamily);
            }
            for (const b of cBeats) {
              priorEpisodeEngines.push(...extractUsedSimEngines(b.h5Html));
            }
          }
        } catch {
          // non-blocking fallback
        }
        const runOneWithRetry = async (
          b: typeof workingBeats[number],
          idx: number,
          varietyPlan?: BeatVarietyPlan,
          repair=false,
        ) => {
          const source = groundingMode === 'open-knowledge'
            ? {sourceExcerpt:b.sourceExcerpt, fullSourceText:undefined, issues:[]}
            : resolveBeatSource(workingAssets, b);
          if (source.issues.length) throw new Error(source.issues.join(' '));
          const budget=budgets.get(b.id)!;
          const disableInteractiveControls=!singleStage && interactionRequirement(b,input.prompt)==='none';
          const opening=disableInteractiveControls && idx===0 && workingBeats.length>=2;
          const engine=requiredTeachingEngine(varietyPlan?.teachingDesign);
          const openingEngine=opening && engine &&
            !(b.visualPlan?.visualPrimitive==='custom-svg-metaphor' && !b.sourceExcerpt) &&
            (engine.startsWith('WhiteboardViz.') || ((b.visualConcept || b.animationAction) &&
             isPrecisionSubjectEngine(engine,teachingSceneContent(b)))) ? engine : undefined;
          const design=varietyPlan?.teachingDesign;
          const plan=opening?undefined:varietyPlan && design && disableInteractiveControls && design.interaction!=='none'
            ? {...varietyPlan,teachingDesign:{...design,interaction:'none' as const,
              directiveVi:design.directiveVi.replace(/TƯƠNG TÁC THẬT \([^)]*\):[^\n]*/g,
                'Đây là hoạt hình giải thích trong video bài giảng, không cần điều khiển tương tác.')}}
            : varietyPlan;
          const inputKey=inputFingerprint(['h5-v1',storyKey,workingBeats.map(beatContent),idx,groundingMode,
            source.sourceExcerpt,source.fullSourceText,disableInteractiveControls,openingEngine,
            created.themeId,created.artStyleId,created.brandPaletteId]);
          inputKeys.set(b.id,inputKey);
          const cached = (ctx.checkpoint.h5 as Record<string, SavedH5> | undefined)?.[b.id];
          // A legacy checkpoint is only eligible for the exact saved storyboard.
          const compatible=cached?.inputKey ? cached.inputKey===inputFingerprint([inputKey,cached.h5Html]) :
            storyboard.beats[idx] && inputFingerprint(beatContent(storyboard.beats[idx]))===inputFingerprint(beatContent(b));
          if(!repair && compatible && cached?.h5Html && !staleLesson(cached.h5Html,b,groundingMode==='open-knowledge'?input.prompt:source.fullSourceText))
            return cached;
          let lastErr: unknown;
          for (let attempt = 0; attempt < 2; attempt++) {
            try {
              return await aiGenerationQueue.enqueue(() => {
                service.check();
                return generateH5SceneWithSettings(settings, {
                  budget,disableInteractiveControls,openingEngine,
                  h5Mode:opening?'opening-intro':'standard',
                  brandPaletteId:created.brandPaletteId,
                  domain,
                  projectTitle: storyboard.title,
                  aspectRatio,
                  themeId: created.themeId,
                  artStyleId: created.artStyleId,
                  beat: {...b, sourceExcerpt:source.sourceExcerpt},
                  groundingMode,
                  sourceExcerpt: source.sourceExcerpt,
                  lessonPrompt: groundingMode === 'open-knowledge' ? input.prompt : undefined,
                  fullSourceText: source.fullSourceText,
                  hasUploadedImages: workingAssets.some((a) => a.kind === 'image'),
                  sequence: workingBeats,
                  beatIndex: idx,
                  totalBeats: workingBeats.length,
                  varietyPlan:plan,
                  episodeOrdinal,
                  nextSeriesEpisode: null,
                });
              });
            } catch (err) {
              lastErr = err;
              const msg = err instanceof Error ? err.message : String(err);
              service.report(err);
              service.check();
              if (/\b401\b|\b403\b|api key|unauthorized/i.test(msg) || attempt===1 || !transientSceneError(msg)
                || budget.counts.draw>=2 || budget.counts.review>=2) break;
              await new Promise((r) => setTimeout(r, 1500));
            }
          }
          throw lastErr instanceof Error ? lastErr : new Error(String(lastErr || 'Lỗi AI vẽ H5'));
        };

        for (let i = 0; i < h5Targets.length; i += batchSize) {
          const slice = h5Targets.slice(i, i + batchSize);
          const wavePlans = planEpisodeVisualVariety(workingBeats, [], {
            forbidTechBoxes: jobDna.forbidTechBoxes,
            domain: created.domain,
            lessonPrompt: created.prompt, projectTitle: created.title,
            episodeOrdinal,
            priorEpisodeFamilies: priorEpisodeFamilies.length > 0 ? priorEpisodeFamilies : undefined,
            priorEpisodeEngines: priorEpisodeEngines.length > 0 ? priorEpisodeEngines : undefined,
          });
          const settled = await Promise.allSettled(
            slice.map(({ b, idx }) => runOneWithRetry(b, idx, wavePlans[idx])),
          );
          const completedH5 = {...(ctx.checkpoint.h5 as Record<string, SavedH5> || {})};
          for (const [offset, outcome] of settled.entries()) {
            const targetIdx = slice[offset].idx;
            if (outcome.status === 'fulfilled') {
              let res = outcome.value;
              const targetBeat = workingBeats[targetIdx];
              const freshPlan = planEpisodeVisualVariety(workingBeats,[],{forbidTechBoxes:jobDna.forbidTechBoxes,domain:created.domain,lessonPrompt: created.prompt, projectTitle:created.title,episodeOrdinal,regenerateBeatIndex:targetIdx,priorEpisodeFamilies,priorEpisodeEngines})[targetIdx];
              const repeated = async (html: string) => findCandidateSvgRepeat(workingBeats,{...targetBeat,h5Html:html}) ||
                (!process.env.VITEST && await findRenderedPresentationRepeat(html,freshPlan.priorScenes??[],created));
              if (await repeated(res.h5Html)) {
                await persistProject(created.id,{}, {...res.usage,eventId:`${job.id}:h5:${targetBeat.id}:repeat`});
                try {
                  res = await runOneWithRetry(targetBeat,targetIdx,redirectRepeatedLayout(freshPlan,res.h5Html),true);
                  if (await repeated(res.h5Html)) {
                    await persistProject(created.id,{}, {...res.usage,eventId:`${job.id}:h5:${targetBeat.id}:repeat-rejected`});
                    throw new Error('Bố cục vẫn lặp sau một lượt sửa. Hãy dựng lại cảnh.');
                  }
                } catch (error) {
                  const message=String(error);failedH5Beats.push({title:targetBeat.title,error:message});
                  workingBeats[targetIdx]={...targetBeat,h5TemplateId:`error:${message.slice(0,180)}`};
                  delete completedH5[targetBeat.id];continue;
                }
              }
              completedH5[targetBeat.id] = {...res,inputKey:inputFingerprint([inputKeys.get(targetBeat.id),res.h5Html])};
              workingBeats[targetIdx] = {
                ...workingBeats[targetIdx],
                sourceExcerpt: groundingMode === 'open-knowledge' ? targetBeat.sourceExcerpt : resolveBeatSource(workingAssets,targetBeat).sourceExcerpt,
                visualMode: 'h5-scene',
                h5Html: res.h5Html,
                durationMs: sceneDurationMs(targetBeat.durationMs,res.h5Html),
                h5TemplateId: res.compiledFromDsl ? `dsl:${res.compiledFromDsl}` : 'ai-generated',
                ...renderedTeachingMetadata(res.h5Html,res.compiledFromDsl ? `dsl:${res.compiledFromDsl}` : 'ai-generated'),
              };
              await persistProject(created.id, {beats:workingBeats,assets:workingAssets}, {...res.usage,eventId:`${job.id}:h5:${slice[offset].b.id}`});
            } else {
              delete completedH5[slice[offset].b.id];
              const errMsg = outcome.reason instanceof Error ? outcome.reason.message : String(outcome.reason);
              failedH5Beats.push({ title: workingBeats[targetIdx].title, error: errMsg });
              workingBeats[targetIdx] = {
                ...workingBeats[targetIdx],
                h5TemplateId: `error:${errMsg.slice(0, 180)}`,
              };
            }
          }
          await ctx.saveCheckpoint({...ctx.checkpoint,h5:completedH5});
          await persistProject(created.id, {beats:workingBeats,assets:workingAssets});
          const progressRatio = (i + slice.length) / Math.max(1, h5Targets.length);
          job.pct = Math.min(75, Math.round(40 + progressRatio * 35));
          job.stageVi = `Đang vẽ hoạt hình H5 (${Math.min(i + slice.length, h5Targets.length)}/${h5Targets.length} cảnh)...`;
          await saveJob(job);
        }

        if (h5TargetTotal > 0 && failedH5Beats.length === h5TargetTotal) {
          await persistProject(created.id, {
            title: storyboard.title,
            beats: workingBeats,
            assets: workingAssets,
          });
          throw new Error(
            `AI mất kết nối / lỗi vẽ toàn bộ ${h5TargetTotal} cảnh H5 (${failedH5Beats[0]?.error || 'Lỗi không xác định'}). Không tự điền mẫu 3 hộp — vui lòng thử lại!`,
          );
        }
      }

      // Step 4: Auto-synthesize Neural TTS audio if enabled (default true)
      let audioReadyCount = 0;
      if (input.autoTts !== false) {
        job.pct = 78;
        job.stageVi = `Đang lồng tiếng Neural TTS (${workingBeats.length} cảnh)...`;
        await saveJob(job);

        for (let i = 0; i < workingBeats.length; i += 3) {
          const slice = workingBeats.slice(i, i + 3);
          const ttsRes = await Promise.all(
            slice.map((b) =>
              (b.audioId && b.audioUrl ? Promise.resolve({audioId:b.audioId,audioUrl:b.audioUrl,durationMs:b.durationMs}) : synthesizeBeatSpeech({
                text: narrationForVoice(b, voiceId),
                voiceId,
                rate: speechRate,
              })).catch(() => null),
            ),
          );
          ttsRes.forEach((res, offset) => {
            if (!res) return;
            audioReadyCount += 1;
            const idx = i + offset;
            workingBeats[idx] = {
              ...workingBeats[idx],
              audioId: res.audioId,
              audioUrl: res.audioUrl,
              durationMs: sceneDurationMs(res.durationMs, workingBeats[idx].h5Html),
            };
          });
          await persistProject(created.id, {beats:workingBeats,assets:workingAssets});
          job.pct = Math.min(96, Math.round(78 + ((i + slice.length) / Math.max(1, workingBeats.length)) * 18));
          await saveJob(job);
        }
      }

      const finalSaved = await persistProject(created.id, {
        title: storyboard.title,
        beats: workingBeats,
        assets: workingAssets,
      });

      const totalDurationMs = workingBeats.reduce((sum, b) => sum + (b.durationMs || 5000), 0);
      await enqueueDurableTask(`${job.id}_webhook`, {kind:'webhook',jobId:job.id,baseUrl:input.baseUrl});
      job.status = 'completed';
      job.pct = 100;
      if (failedH5Beats.length > 0) {
        job.errorMessage = `Có ${failedH5Beats.length} cảnh lỗi AI chưa vẽ H5 (${failedH5Beats.map((f) => f.title).join(', ')}): ${failedH5Beats[0].error}`;
        job.stageVi = `Hoàn tất một phần — còn ${failedH5Beats.length} cảnh lỗi AI cần vẽ lại (${workingBeats.length} cảnh · ${audioReadyCount}/${workingBeats.length} âm thanh)`;
      } else {
        job.stageVi = `Đã tạo bài giảng (${workingBeats.length} cảnh · ${audioReadyCount}/${workingBeats.length} âm thanh)`;
      }
      job.result = {
        readiness: failedH5Beats.length || audioReadyCount !== workingBeats.length ? 'incomplete' : 'generated',
        projectId: finalSaved?.id ?? created.id,
        title: storyboard.title,
        beatCount: workingBeats.length,
        audioReadyCount,
        durationMs: totalDurationMs,
        embedUrl: `${input.baseUrl.replace(/\/+$/, '')}/embed/${created.id}`,
      };
      await saveJob(job);


    } catch (err) {
      job.status = 'failed';
      job.errorMessage = err instanceof Error ? err.message : String(err);
      job.stageVi = `Thất bại: ${job.errorMessage}`;
      await saveJob(job);
      await enqueueDurableTask(`${job.id}_webhook`, {kind:'webhook',jobId:job.id,baseUrl:input.baseUrl});
    }
}

async function runExportMp4(params: Parameters<typeof enqueueExportMp4Job>[0], initial: PublicApiJobRecord): Promise<void> {
  const jobId = initial.id;
    const job = await getPublicApiJob(initial.id) ?? { ...initial };
    if (job.status === 'completed' || job.status === 'failed') return;
    try {
      const project = await getProjectById(params.projectId);
      if (!project) throw new Error('Không tìm thấy bài giảng.');
      assertExportRevision(project,params.revision);
      await assertLectureReady(project);
      job.status = 'running';
      job.pct = 15;
      job.stageVi = 'Đang render từng khung hình bằng Playwright + FFmpeg...';
      await saveJob(job);

      const mp4Buf = await renderProjectWithPlaywrightMp4({
        project,
        baseUrl: params.baseUrl || 'http://127.0.0.1:3100',
        fps: params.fps === 30 ? 30 : 24,
        jobId,
      });

      await fs.mkdir(MP4_EXPORTS_DIR, { recursive: true });
      const filePath = path.join(MP4_EXPORTS_DIR, `${jobId}.mp4`);
      await fs.writeFile(filePath, mp4Buf);

      job.status = 'completed';
      job.pct = 100;
      job.stageVi = 'Đã xuất xong Video MP4 1080p';
      job.result = {
        filePath,
        sizeBytes: mp4Buf.byteLength,
        fileName: `${project.id}.mp4`,
        downloadUrl: `${params.baseUrl.replace(/\/+$/, '')}/api/v1/jobs/${jobId}/download`,
      };
      await saveJob(job);

      await enqueueDurableTask(`${job.id}_webhook`, {kind:'webhook',jobId:job.id,baseUrl:params.baseUrl});
    } catch (err) {
      job.status = 'failed';
      job.errorMessage = err instanceof Error ? err.message : String(err);
      job.stageVi = `Lỗi xuất MP4: ${job.errorMessage}`;
      await saveJob(job);
      await enqueueDurableTask(`${job.id}_webhook`, {kind:'webhook',jobId:job.id,baseUrl:params.baseUrl});
    }
}

export async function executePublicTask(payload: Record<string, unknown>, ctx: TaskContext): Promise<void> {
  if (payload.kind === 'generate' || payload.kind === 'mp4') {
    const initial=payload.initial as PublicApiJobRecord;
    await enqueueDurableTask(`${initial.id}_webhook`, {kind:'webhook',jobId:initial.id,baseUrl:(payload.input as {baseUrl:string}).baseUrl});
  }
  if (payload.kind === 'generate') return runGenerateLecture(payload.input as GenerateLectureJobInput, payload.initial as PublicApiJobRecord, ctx);
  if (payload.kind === 'mp4') return runExportMp4(payload.input as Parameters<typeof enqueueExportMp4Job>[0], payload.initial as PublicApiJobRecord);
  if (payload.kind === 'webhook') {
    const job = await getPublicApiJob(String(payload.jobId));
    if (!job) throw new Error('Job webhook chưa sẵn sàng.');
    if (job.status !== 'completed' && job.status !== 'failed') throw new Error('Job chưa hoàn tất.');
    if (job.webhookStatus?.startsWith('delivered') || !job.webhookUrl) return;
    const event = job.type === 'generate_lecture' ? (job.status === 'completed' ? 'lecture.generated' : 'lecture.failed') : (job.status === 'completed' ? 'mp4.exported' : 'mp4.failed');
    const status = await deliverWebhook(job,event,String(payload.baseUrl));
    job.webhookStatus = status; await saveJob(job);
    if (status?.startsWith('failed')) throw new Error(status);
  }
}
export function startPublicJobWorker(force = false): void { startDurableTaskWorker(executePublicTask,force); }
