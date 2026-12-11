import { NextRequest } from 'next/server';
import type {
  AspectRatio,
  IngestedAsset,
  LectureDepthPreset,
  VideoStylePreset,
  VisualMixMode,
  VoiceId,
} from '@/core/video-dsl';
import { ingestUploadedFile } from '@/server/document-ingestor';
import {
  apiError,
  apiOk,
  apiOptionsResponse,
  resolvePublicBaseUrl,
  verifyPublicApiRequest,
} from '@/server/public-api-auth';
import { enqueueGenerateLectureJob, toPublicJobResponse } from '@/server/public-job-runner';
import { hasConfiguredLiveAiProvider, readStudioSettings } from '@/server/studio-settings';

export function OPTIONS(req: NextRequest) {
  return apiOptionsResponse(req);
}

export async function POST(req: NextRequest) {
  const auth = await verifyPublicApiRequest(req, 'generate');
  if (!auth.ok) return auth.response;

  const settings = await readStudioSettings();
  if (!hasConfiguredLiveAiProvider(settings)) {
    return apiError(
      'UNAVAILABLE',
      'Studio chưa gắn API Key AI (Gemini / OpenAI / Ollama). Vui lòng cấu hình trong Cài đặt AI của Studio trước khi gọi endpoint tạo bài giảng.',
      503,
      {
        req,
        allowedOrigins: auth.apiKey.allowedOrigins,
        rateLimit: auth.rateLimit,
        requestId: auth.requestId,
      },
    );
  }

  const contentType = req.headers.get('content-type') || '';
  let prompt = '';
  let domain: string | undefined;
  let aspectRatio: AspectRatio | undefined;
  let depthPreset: LectureDepthPreset | undefined;
  let targetDurationSec: number | undefined;
  let stylePreset: VideoStylePreset | undefined;
  let visualMixMode: VisualMixMode | undefined;
  let voiceId: VoiceId | undefined;
  let speechRate: number | undefined;
  let autoH5 = true;
  let autoTts = true;
  let webhookUrl: string | undefined;
  let webhookSecret: string | undefined;
  const assets: IngestedAsset[] = [];

  if (contentType.includes('multipart/form-data')) {
    const form = await req.formData();
    prompt = String(form.get('prompt') || '').trim();
    domain = String(form.get('domain') || '').trim() || undefined;
    const ar = String(form.get('aspectRatio') || '').trim();
    if (ar === '16:9' || ar === '9:16') aspectRatio = ar;
    const dp = String(form.get('depthPreset') || '').trim();
    if (dp) depthPreset = dp as LectureDepthPreset;
    const dur = Number(form.get('targetDurationSec'));
    if (Number.isFinite(dur) && dur > 0) targetDurationSec = dur;
    const voice = String(form.get('voiceId') || '').trim();
    if (voice) voiceId = voice as VoiceId;
    if (form.get('autoH5') === 'false' || form.get('autoH5') === '0') autoH5 = false;
    if (form.get('autoTts') === 'false' || form.get('autoTts') === '0') autoTts = false;
    webhookUrl = String(form.get('webhookUrl') || '').trim() || undefined;
    webhookSecret = String(form.get('webhookSecret') || '').trim() || undefined;

    const files = form.getAll('files');
    for (const entry of files) {
      if (!(entry instanceof File)) continue;
      const buf = Buffer.from(await entry.arrayBuffer());
      const parsed = await ingestUploadedFile({
        name: entry.name,
        mimeType: entry.type || 'application/octet-stream',
        buffer: buf,
      });
      assets.push(...parsed);
    }
    if (!prompt && assets.length > 0) {
      prompt = `Tạo bài giảng trực quan đầy đủ từ tài liệu: ${assets.map((a) => a.name).join(', ')}`;
    }
  } else {
    const body = (await req.json().catch(() => ({}))) as {
      prompt?: string;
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
      webhookUrl?: string;
      webhookSecret?: string;
    };
    prompt = (body.prompt || '').trim();
    domain = body.domain;
    aspectRatio = body.aspectRatio;
    depthPreset = body.depthPreset;
    targetDurationSec = body.targetDurationSec;
    stylePreset = body.stylePreset;
    visualMixMode = body.visualMixMode;
    voiceId = body.voiceId;
    speechRate = body.speechRate;
    if (typeof body.autoH5 === 'boolean') autoH5 = body.autoH5;
    if (typeof body.autoTts === 'boolean') autoTts = body.autoTts;
    webhookUrl = body.webhookUrl;
    webhookSecret = body.webhookSecret;
  }

  if (!prompt) {
    return apiError(
      'VALIDATION_ERROR',
      'Thiếu trường "prompt" (hoặc tệp tài liệu "files"). Vui lòng cung cấp chủ đề cần tạo bài giảng.',
      400,
      {
        req,
        allowedOrigins: auth.apiKey.allowedOrigins,
        rateLimit: auth.rateLimit,
        requestId: auth.requestId,
      },
    );
  }

  const baseUrl = resolvePublicBaseUrl(req);
  const job = await enqueueGenerateLectureJob({
    apiKeyId: auth.apiKey.id,
    baseUrl,
    prompt,
    domain,
    aspectRatio,
    depthPreset,
    targetDurationSec,
    stylePreset,
    visualMixMode,
    voiceId,
    speechRate,
    autoH5,
    autoTts,
    assets,
    webhookUrl,
    webhookSecret,
  });

  return apiOk(
    {
      jobId: job.id,
      ...toPublicJobResponse(job, baseUrl),
    },
    {
      req,
      status: 202,
      allowedOrigins: auth.apiKey.allowedOrigins,
      rateLimit: auth.rateLimit,
      requestId: auth.requestId,
    },
  );
}
