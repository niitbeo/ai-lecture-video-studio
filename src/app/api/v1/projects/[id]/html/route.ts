import { NextRequest, NextResponse } from 'next/server';
import { getProjectById } from '@/server/project-repository';
import { buildStandaloneLmsHtml } from '@/server/lms-html-exporter';
import {
  apiError,
  apiOptionsResponse,
  buildCorsHeaders,
  verifyPublicApiRequest,
} from '@/server/public-api-auth';

export function OPTIONS(req: NextRequest) {
  return apiOptionsResponse(req);
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await verifyPublicApiRequest(req, 'export');
  if (!auth.ok) return auth.response;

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

  try {
    const result = await buildStandaloneLmsHtml(project);
    const asDownload = req.nextUrl.searchParams.get('download') === '1';
    const extra: Record<string, string> = {
      'Content-Type': 'text/html; charset=utf-8',
      'X-Request-Id': auth.requestId,
      'X-Lms-Size-Bytes': String(result.sizeBytes),
      'X-Lms-Audio-Count': String(result.embeddedAudioCount),
      'Content-Security-Policy': 'frame-ancestors *',
    };
    if (asDownload) {
      extra['Content-Disposition'] = `attachment; filename="${result.fileName}"`;
    }
    return new NextResponse(result.html, {
      status: 200,
      headers: buildCorsHeaders(req, auth.apiKey.allowedOrigins, extra),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return apiError('INTERNAL_ERROR', `Lỗi xuất bài giảng HTML5: ${msg}`, 500, {
      req,
      allowedOrigins: auth.apiKey.allowedOrigins,
      rateLimit: auth.rateLimit,
      requestId: auth.requestId,
    });
  }
}
