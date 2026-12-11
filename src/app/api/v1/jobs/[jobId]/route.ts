import { NextRequest } from 'next/server';
import {
  apiError,
  apiOk,
  apiOptionsResponse,
  resolvePublicBaseUrl,
  verifyPublicApiRequest,
} from '@/server/public-api-auth';
import { getPublicApiJob, toPublicJobResponse } from '@/server/public-job-runner';

export function OPTIONS(req: NextRequest) {
  return apiOptionsResponse(req);
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ jobId: string }> },
) {
  const auth = await verifyPublicApiRequest(req, 'read');
  if (!auth.ok) return auth.response;

  const { jobId } = await context.params;
  const job = await getPublicApiJob(jobId);
  if (!job) {
    return apiError('NOT_FOUND', `Không tìm thấy tác vụ "${jobId}".`, 404, {
      req,
      allowedOrigins: auth.apiKey.allowedOrigins,
      rateLimit: auth.rateLimit,
      requestId: auth.requestId,
    });
  }

  const baseUrl = resolvePublicBaseUrl(req);
  return apiOk(toPublicJobResponse(job, baseUrl), {
    req,
    allowedOrigins: auth.apiKey.allowedOrigins,
    rateLimit: auth.rateLimit,
    requestId: auth.requestId,
  });
}
