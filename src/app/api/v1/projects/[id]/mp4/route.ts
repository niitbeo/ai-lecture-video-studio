import { inspectLectureReadiness } from '@/server/lecture-preflight';
import { NextRequest } from 'next/server';
import { isServerlessRuntime } from '@/server/cloud-storage';
import { getProjectById } from '@/server/project-repository';
import {
  apiError,
  apiOk,
  apiOptionsResponse,
  resolvePublicBaseUrl,
  verifyPublicApiRequest,
} from '@/server/public-api-auth';
import { enqueueExportMp4Job, toPublicJobResponse } from '@/server/public-job-runner';

export function OPTIONS(req: NextRequest) {
  return apiOptionsResponse(req);
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await verifyPublicApiRequest(req, 'export');
  if (!auth.ok) return auth.response;

  if (isServerlessRuntime()) {
    return apiError(
      'UNAVAILABLE',
      'Môi trường serverless không hỗ trợ render MP4 bằng Playwright/FFmpeg. Hãy dùng GET /api/v1/projects/{id}/html hoặc chạy Studio local.',
      501,
      {
        req,
        allowedOrigins: auth.apiKey.allowedOrigins,
        rateLimit: auth.rateLimit,
        requestId: auth.requestId,
      },
    );
  }

  const { id } = await context.params;
  const project = await getProjectById(id);
  if (!project) {
    return apiError('NOT_FOUND', `Không tìm thấy bài giảng "${id}".`, 404, {
      req,
      allowedOrigins: auth.apiKey.allowedOrigins,
      rateLimit: auth.rateLimit,
      requestId: auth.requestId,
    });
  }

  const issues = await inspectLectureReadiness(project);
  if (issues.length) return apiError('VALIDATION_ERROR', issues.map(i => i.message).join('\n'), 422, {req, allowedOrigins:auth.apiKey.allowedOrigins, rateLimit:auth.rateLimit, requestId:auth.requestId});

  const body = (await req.json().catch(() => ({}))) as {
    fps?: 24 | 30;
    webhookUrl?: string;
    webhookSecret?: string;
  };
  const baseUrl = resolvePublicBaseUrl(req);
  const job = await enqueueExportMp4Job({
    apiKeyId: auth.apiKey.id,
    baseUrl,
    projectId: project.id,
    revision: project.revision ?? 0,
    fps: body.fps === 30 ? 30 : 24,
    webhookUrl: body.webhookUrl,
    webhookSecret: body.webhookSecret,
  });

  return apiOk(
    {
      jobId: job.id,
      ...toPublicJobResponse(job, baseUrl),
      downloadUrl: `${baseUrl}/api/v1/jobs/${job.id}/download`,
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
