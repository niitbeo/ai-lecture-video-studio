import { NextRequest } from 'next/server';
import type { IngestedAsset } from '@/core/video-dsl';
import { generationInputSchema, validateGenerationFiles } from '@/server/public-generation-input';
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

  const assets: IngestedAsset[] = [];
  let input;
  try {
    if ((req.headers.get('content-type') || '').includes('multipart/form-data')) {
      const form = await req.formData();
      const fields = Object.fromEntries([...form.entries()].filter(([key, value]) => key !== 'files' && typeof value === 'string' && value !== ''));
      input = generationInputSchema.parse(fields);
      for (const entry of validateGenerationFiles(form.getAll('files'))) {
        assets.push(...await ingestUploadedFile({ name: entry.name, mimeType: entry.type || 'application/octet-stream', buffer: Buffer.from(await entry.arrayBuffer()) }));
      }
      if (!input.prompt && assets.length) input.prompt = `Tạo bài giảng trực quan đầy đủ từ tài liệu: ${assets.map((a) => a.name).join(', ')}`;
    } else {
      input = generationInputSchema.parse(await req.json());
    }
  } catch (err) {
    return apiError('VALIDATION_ERROR', err instanceof Error ? err.message : 'Dữ liệu không hợp lệ.', 400, {
      req, allowedOrigins: auth.apiKey.allowedOrigins, rateLimit: auth.rateLimit, requestId: auth.requestId,
    });
  }
  const { prompt } = input;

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
    ...input,
    assets,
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
