import { NextRequest, NextResponse } from 'next/server';
import { compileProjectSubtitles } from '@/core/openapi-spec';
import type { SubtitleLanguageMode } from '@/core/video-dsl';
import { getProjectById } from '@/server/project-repository';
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
  const auth = await verifyPublicApiRequest(req, 'read');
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

  const fmtParam = (req.nextUrl.searchParams.get('format') || 'vtt').toLowerCase();
  const format: 'vtt' | 'srt' = fmtParam === 'srt' ? 'srt' : 'vtt';
  const langParam = (req.nextUrl.searchParams.get('lang') || 'vi').toLowerCase();
  const validLangs: SubtitleLanguageMode[] = ['vi', 'en', 'ja', 'zh', 'bilingual', 'bilingual-ja', 'bilingual-zh'];
  const lang: SubtitleLanguageMode = validLangs.includes(langParam as SubtitleLanguageMode)
    ? (langParam as SubtitleLanguageMode)
    : 'vi';

  const content = compileProjectSubtitles(project, format, lang);
  const contentType = format === 'vtt' ? 'text/vtt; charset=utf-8' : 'application/x-subrip; charset=utf-8';
  const asDownload = req.nextUrl.searchParams.get('download') === '1';

  const extra: Record<string, string> = {
    'Content-Type': contentType,
    'X-Request-Id': auth.requestId,
  };
  if (asDownload) {
    extra['Content-Disposition'] = `attachment; filename="${project.id}-${lang}.${format}"`;
  }

  return new NextResponse(content, {
    status: 200,
    headers: buildCorsHeaders(req, auth.apiKey.allowedOrigins, extra),
  });
}
