import { NextRequest } from 'next/server';
import { getTotalDurationMs } from '@/core/video-dsl';
import { listProjects } from '@/server/project-repository';
import {
  apiOk,
  apiOptionsResponse,
  resolvePublicBaseUrl,
  verifyPublicApiRequest,
} from '@/server/public-api-auth';

export function OPTIONS(req: NextRequest) {
  return apiOptionsResponse(req);
}

export async function GET(req: NextRequest) {
  const auth = await verifyPublicApiRequest(req, 'read');
  if (!auth.ok) return auth.response;

  const q = (req.nextUrl.searchParams.get('q') || '').trim().toLowerCase();
  const limit = Math.max(1, Math.min(100, Number.parseInt(req.nextUrl.searchParams.get('limit') || '20', 10) || 20));
  const offset = Math.max(0, Number.parseInt(req.nextUrl.searchParams.get('offset') || '0', 10) || 0);

  const { projects } = await listProjects();
  const filtered = q
    ? projects.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.domain.toLowerCase().includes(q) ||
          p.prompt.toLowerCase().includes(q),
      )
    : projects;

  const baseUrl = resolvePublicBaseUrl(req);
  const page = filtered.slice(offset, offset + limit).map((p) => {
    const audioReadyCount = p.beats.filter((b) => Boolean(b.audioId || b.audioUrl)).length;
    const h5ReadyCount = p.beats.filter((b) => b.visualMode === 'h5-scene' && Boolean(b.h5Html)).length;
    return {
      id: p.id,
      title: p.title,
      domain: p.domain,
      aspectRatio: p.aspectRatio,
      themeId: p.themeId,
      voiceId: p.voiceId,
      beatCount: p.beats.length,
      h5ReadyCount,
      audioReadyCount,
      durationMs: getTotalDurationMs(p.beats),
      embedUrl: `${baseUrl}/embed/${p.id}`,
      embedCodeUrl: `${baseUrl}/api/v1/projects/${p.id}/embed-code`,
      htmlExportUrl: `${baseUrl}/api/v1/projects/${p.id}/html`,
      subtitlesUrl: `${baseUrl}/api/v1/projects/${p.id}/subtitles?format=vtt`,
      updatedAt: p.updatedAt,
    };
  });

  return apiOk(
    {
      items: page,
      total: filtered.length,
      limit,
      offset,
    },
    {
      req,
      allowedOrigins: auth.apiKey.allowedOrigins,
      rateLimit: auth.rateLimit,
      requestId: auth.requestId,
    },
  );
}
