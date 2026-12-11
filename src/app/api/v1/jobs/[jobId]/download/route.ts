import fs from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { MP4_EXPORTS_DIR } from '@/server/bullmq-runtime';
import {
  apiError,
  apiOptionsResponse,
  buildCorsHeaders,
  verifyPublicApiRequest,
} from '@/server/public-api-auth';
import { getPublicApiJob } from '@/server/public-job-runner';

export function OPTIONS(req: NextRequest) {
  return apiOptionsResponse(req);
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ jobId: string }> },
) {
  const auth = await verifyPublicApiRequest(req, 'export');
  if (!auth.ok) return auth.response;

  const { jobId } = await context.params;
  const job = await getPublicApiJob(jobId);
  if (!job || job.type !== 'export_mp4') {
    return apiError('NOT_FOUND', `Không tìm thấy file MP4 cho job "${jobId}".`, 404, {
      req,
      allowedOrigins: auth.apiKey.allowedOrigins,
      rateLimit: auth.rateLimit,
      requestId: auth.requestId,
    });
  }
  if (job.status !== 'completed') {
    return apiError(
      'VALIDATION_ERROR',
      `Tác vụ xuất MP4 chưa hoàn tất (trạng thái hiện tại: ${job.status}, ${job.pct}%).`,
      409,
      {
        req,
        allowedOrigins: auth.apiKey.allowedOrigins,
        rateLimit: auth.rateLimit,
        requestId: auth.requestId,
      },
    );
  }

  const safeId = path.basename(jobId);
  const filePath = path.join(MP4_EXPORTS_DIR, `${safeId}.mp4`);
  try {
    const buf = await fs.readFile(filePath);
    const fileName = `${job.projectId || safeId}.mp4`;
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: buildCorsHeaders(req, auth.apiKey.allowedOrigins, {
        'Content-Type': 'video/mp4',
        'Content-Disposition': `attachment; filename="${fileName}"`,
        'Content-Length': String(buf.byteLength),
        'X-Request-Id': auth.requestId,
      }),
    });
  } catch {
    return apiError('NOT_FOUND', 'File MP4 đã hết hạn hoặc bị xóa khỏi bộ nhớ tạm.', 404, {
      req,
      allowedOrigins: auth.apiKey.allowedOrigins,
      rateLimit: auth.rateLimit,
      requestId: auth.requestId,
    });
  }
}
