import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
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
  type BeatVarietyPlan,
} from '@/core/episode-visual-variety';
import { resolveChannelDna } from '@/core/channel-dna';
import { readJsonStorage, writeJsonStorage } from '@/server/cloud-storage';
import { aiGenerationQueue } from '@/server/concurrency-queue';
import { generateH5SceneWithSettings } from '@/server/h5-generator';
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
  updateProject,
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
    try {
      const row = await pgUpsertApiJob({
        id: job.id,
        apiKeyId: job.apiKeyId,
        type: job.type,
        status: job.status,
        pct: job.pct,
        stageVi: job.stageVi,
        projectId: job.projectId,
        webhookUrl: job.webhookUrl,
        webhookSecret: job.webhookSecret ?? null,
        webhookStatus: job.webhookStatus,
        resultJson: job.result,
        errorMessage: job.errorMessage,
      });
      return rowToJob(row);
    } catch {
      // Fallback to JSON
    }
  }
  const all = await readJobsJson();
  const idx = all.findIndex((j) => j.id === job.id);
  if (idx === -1) all.unshift(job);
  else all[idx] = job;
  await writeJsonStorage(JOBS_JSON_PATH, 'api-jobs', all.slice(0, 100));
  return job;
}

export async function getPublicApiJob(jobId: string): Promise<PublicApiJobRecord | null> {
  if (hasPostgresConfigured()) {
    try {
      const row = await pgGetApiJob(jobId);
      return row ? rowToJob(row) : null;
    } catch {
      // Fallback
    }
  }
  const all = await readJobsJson();
  return all.find((j) => j.id === jobId) ?? null;
}

export async function listPublicApiJobs(limit = 20): Promise<PublicApiJobRecord[]> {
  if (hasPostgresConfigured()) {
    try {
      const rows = await pgListApiJobs(limit);
      return rows.map(rowToJob);
    } catch {
      // Fallback
    }
  }
  const all = await readJobsJson();
  return all.slice(0, limit);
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

  // Run full pipeline asynchronously so external callers never hit HTTP timeout
  void (async () => {
    const job = { ...initial };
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

      const created = await createProject({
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
      });
      job.projectId = created.id;

      const storyboard = await aiGenerationQueue.enqueue(() =>
        generateStoryboardWithSettings(settings, {
          prompt: input.prompt,
          domain,
          targetDurationSec: depthPlan.effectiveDurationSec,
          depthPreset: depthPlan.preset.id,
          visualMixMode,
          aspectRatio,
          stylePreset,
          speechRate,
          assets,
        }),
      );

      let workingBeats: VideoBeat[] = [...storyboard.beats];
      const workingAssets: IngestedAsset[] = [...assets];

      await updateProject(
        created.id,
        {
          title: storyboard.title,
          beats: workingBeats,
          assets: workingAssets,
        },
        storyboard.usage,
      );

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

      // Step 3: Auto-generate H5 scenes if enabled (default true) — with 2x retry & explicit failure reporting (NEVER silently leave 3-box diagram-2d!)
      const failedH5Beats: Array<{ title: string; error: string }> = [];
      let h5TargetTotal = 0;
      if (input.autoH5 !== false) {
        const h5Targets = workingBeats
          .map((b, idx) => ({ b, idx }))
          .filter(({ b }) => b.visualMode !== 'image-focus' && !b.h5Html);
        h5TargetTotal = h5Targets.length;
        const batchSize = settings.providerId === 'ollama-local' ? 1 : 4;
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
        ) => {
          let lastErr: unknown;
          for (let attempt = 0; attempt < 3; attempt++) {
            try {
              return await aiGenerationQueue.enqueue(() =>
                generateH5SceneWithSettings(settings, {
                  domain,
                  projectTitle: storyboard.title,
                  aspectRatio,
                  themeId: created.themeId,
                  artStyleId: created.artStyleId,
                  beat: b,
                  hasUploadedImages: workingAssets.some((a) => a.kind === 'image'),
                  beatIndex: idx,
                  totalBeats: workingBeats.length,
                  varietyPlan,
                  episodeOrdinal,
                  nextSeriesEpisode: null,
                }),
              );
            } catch (err) {
              lastErr = err;
              const msg = err instanceof Error ? err.message : String(err);
              if (/\b401\b|\b403\b|api key|unauthorized/i.test(msg) || attempt === 2) break;
              await new Promise((r) => setTimeout(r, attempt === 0 ? 1200 : 2500));
            }
          }
          throw lastErr instanceof Error ? lastErr : new Error(String(lastErr || 'Lỗi AI vẽ H5'));
        };

        for (let i = 0; i < h5Targets.length; i += batchSize) {
          const slice = h5Targets.slice(i, i + batchSize);
          const wavePlans = planEpisodeVisualVariety(workingBeats, [], {
            forbidTechBoxes: jobDna.forbidTechBoxes,
            episodeOrdinal,
            priorEpisodeFamilies: priorEpisodeFamilies.length > 0 ? priorEpisodeFamilies : undefined,
            priorEpisodeEngines: priorEpisodeEngines.length > 0 ? priorEpisodeEngines : undefined,
          });
          const settled = await Promise.allSettled(
            slice.map(({ b, idx }) => runOneWithRetry(b, idx, wavePlans[idx])),
          );
          settled.forEach((outcome, offset) => {
            const targetIdx = slice[offset].idx;
            if (outcome.status === 'fulfilled') {
              const res = outcome.value;
              const pl = wavePlans[targetIdx];
              workingBeats[targetIdx] = {
                ...workingBeats[targetIdx],
                visualMode: 'h5-scene',
                h5Html: res.h5Html,
                h5TemplateId: res.compiledFromDsl ? `dsl:${res.compiledFromDsl}` : 'ai-generated',
                simulationFamily: workingBeats[targetIdx].simulationFamily ?? pl?.simulationFamily,
                stageShell: workingBeats[targetIdx].stageShell ?? pl?.stageShell,
              };
            } else {
              const errMsg = outcome.reason instanceof Error ? outcome.reason.message : String(outcome.reason);
              failedH5Beats.push({ title: workingBeats[targetIdx].title, error: errMsg });
              workingBeats[targetIdx] = {
                ...workingBeats[targetIdx],
                h5TemplateId: `error:${errMsg.slice(0, 180)}`,
              };
            }
          });
          const progressRatio = (i + slice.length) / Math.max(1, h5Targets.length);
          job.pct = Math.min(75, Math.round(40 + progressRatio * 35));
          job.stageVi = `Đang vẽ hoạt hình H5 (${Math.min(i + slice.length, h5Targets.length)}/${h5Targets.length} cảnh)...`;
          await saveJob(job);
        }

        if (h5TargetTotal > 0 && failedH5Beats.length === h5TargetTotal) {
          await updateProject(created.id, {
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
              synthesizeBeatSpeech({
                text: b.narration,
                voiceId,
                rate: speechRate,
              }).catch(() => null),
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
              durationMs: res.durationMs,
            };
          });
          job.pct = Math.min(96, Math.round(78 + ((i + slice.length) / Math.max(1, workingBeats.length)) * 18));
          await saveJob(job);
        }
      }

      const finalSaved = await updateProject(created.id, {
        title: storyboard.title,
        beats: workingBeats,
        assets: workingAssets,
      });

      const totalDurationMs = workingBeats.reduce((sum, b) => sum + (b.durationMs || 5000), 0);
      job.status = 'completed';
      job.pct = 100;
      if (failedH5Beats.length > 0) {
        job.errorMessage = `Có ${failedH5Beats.length} cảnh lỗi AI chưa vẽ H5 (${failedH5Beats.map((f) => f.title).join(', ')}): ${failedH5Beats[0].error}`;
        job.stageVi = `Hoàn tất một phần — còn ${failedH5Beats.length} cảnh lỗi AI cần vẽ lại (${workingBeats.length} cảnh · ${audioReadyCount}/${workingBeats.length} âm thanh)`;
      } else {
        job.stageVi = `Hoàn tất bài giảng (${workingBeats.length} cảnh · ${audioReadyCount}/${workingBeats.length} âm thanh)`;
      }
      job.result = {
        projectId: finalSaved?.id ?? created.id,
        title: storyboard.title,
        beatCount: workingBeats.length,
        audioReadyCount,
        durationMs: totalDurationMs,
        embedUrl: `${input.baseUrl.replace(/\/+$/, '')}/embed/${created.id}`,
      };
      await saveJob(job);

      const whStatus = await deliverWebhook(job, 'lecture.generated', input.baseUrl);
      if (whStatus) {
        job.webhookStatus = whStatus;
        await saveJob(job);
      }
    } catch (err) {
      job.status = 'failed';
      job.errorMessage = err instanceof Error ? err.message : String(err);
      job.stageVi = `Thất bại: ${job.errorMessage}`;
      await saveJob(job);
      const whStatus = await deliverWebhook(job, 'lecture.failed', input.baseUrl);
      if (whStatus) {
        job.webhookStatus = whStatus;
        await saveJob(job);
      }
    }
  })();

  return initial;
}

export async function enqueueExportMp4Job(params: {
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

  void (async () => {
    const job = { ...initial };
    try {
      const project = await getProjectById(params.projectId);
      if (!project) throw new Error('Không tìm thấy bài giảng.');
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

      const whStatus = await deliverWebhook(job, 'mp4.exported', params.baseUrl);
      if (whStatus) {
        job.webhookStatus = whStatus;
        await saveJob(job);
      }
    } catch (err) {
      job.status = 'failed';
      job.errorMessage = err instanceof Error ? err.message : String(err);
      job.stageVi = `Lỗi xuất MP4: ${job.errorMessage}`;
      await saveJob(job);
      const whStatus = await deliverWebhook(job, 'mp4.failed', params.baseUrl);
      if (whStatus) {
        job.webhookStatus = whStatus;
        await saveJob(job);
      }
    }
  })();

  return initial;
}
