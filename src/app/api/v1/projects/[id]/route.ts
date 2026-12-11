import { NextRequest } from 'next/server';
import { getTotalDurationMs } from '@/core/video-dsl';
import { getProjectById } from '@/server/project-repository';
import {
  apiError,
  apiOk,
  apiOptionsResponse,
  resolvePublicBaseUrl,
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

  const includeHtml = ['1', 'true'].includes(
    (req.nextUrl.searchParams.get('includeHtml') || '').toLowerCase(),
  );
  const baseUrl = resolvePublicBaseUrl(req);
  const audioReadyCount = project.beats.filter((b) => Boolean(b.audioId || b.audioUrl)).length;

  return apiOk(
    {
      id: project.id,
      title: project.title,
      domain: project.domain,
      prompt: project.prompt,
      aspectRatio: project.aspectRatio,
      themeId: project.themeId,
      voiceId: project.voiceId,
      speechRate: project.speechRate,
      subtitleMode: project.subtitleMode,
      durationMs: getTotalDurationMs(project.beats),
      beatCount: project.beats.length,
      audioReadyCount,
      embedUrl: `${baseUrl}/embed/${project.id}`,
      htmlExportUrl: `${baseUrl}/api/v1/projects/${project.id}/html`,
      subtitlesVttUrl: `${baseUrl}/api/v1/projects/${project.id}/subtitles?format=vtt`,
      subtitlesSrtUrl: `${baseUrl}/api/v1/projects/${project.id}/subtitles?format=srt`,
      updatedAt: project.updatedAt,
      beats: project.beats.map((b, index) => ({
        index,
        id: b.id,
        title: b.title,
        visualMode: b.visualMode,
        durationMs: b.durationMs,
        narration: b.narration,
        narrationEn: b.narrationEn ?? null,
        narrationJa: b.narrationJa ?? null,
        audioId: b.audioId ?? null,
        audioUrl: b.audioUrl
          ? b.audioUrl.startsWith('http')
            ? b.audioUrl
            : `${baseUrl}${b.audioUrl.startsWith('/') ? '' : '/'}${b.audioUrl}`
          : b.audioId
            ? `${baseUrl}/api/tts/${b.audioId}`
            : null,
        ...(includeHtml ? { h5Html: b.h5Html ?? null } : {}),
      })),
    },
    {
      req,
      allowedOrigins: auth.apiKey.allowedOrigins,
      rateLimit: auth.rateLimit,
      requestId: auth.requestId,
    },
  );
}
