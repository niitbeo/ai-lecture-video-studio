import { embedVersionKey } from '@/server/studio-access';
import { inspectLectureReadiness, lectureContentHash } from '@/server/lecture-preflight';
import { NextRequest } from 'next/server';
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

  const issues = await inspectLectureReadiness(project);
  if (issues.length) return apiError('VALIDATION_ERROR', issues.map(i => i.message).join('\n'), 422, {req, allowedOrigins:auth.apiKey.allowedOrigins, rateLimit:auth.rateLimit, requestId:auth.requestId});

  const ratioParam = req.nextUrl.searchParams.get('ratio') || project.aspectRatio || '16:9';
  const ratio = ratioParam === '9:16' || ratioParam === '16:9' ? ratioParam : '16:9';
  const sub = req.nextUrl.searchParams.get('sub') || project.subtitleMode || 'vi';
  const controls = req.nextUrl.searchParams.get('controls') === '0' ? '0' : '1';
  const startBeat = Math.max(0, Number.parseInt(req.nextUrl.searchParams.get('startBeat') || '0', 10) || 0);

  const baseUrl = resolvePublicBaseUrl(req);
  const version = await embedVersionKey(project.id, lectureContentHash(project));
  const qs = new URLSearchParams({ ratio, sub, controls, version });
  if (startBeat > 0) qs.set('startBeat', String(startBeat));

  const embedUrl = `${baseUrl}/embed/${project.id}?${qs.toString()}`;
  const cssAspect = ratio === '9:16' ? '9/16' : '16/9';
  const maxWidth = ratio === '9:16' ? '420px' : '100%';

  const iframeHtml = `<iframe\n  src="${embedUrl}"\n  title="${project.title.replace(/"/g, '&quot;')}"\n  style="width:100%;max-width:${maxWidth};aspect-ratio:${cssAspect};border:0;border-radius:14px;overflow:hidden;background:#0b1220;"\n  allow="autoplay; fullscreen; picture-in-picture"\n  allowfullscreen\n></iframe>`;

  const sdkHtml = `<div\n  data-alv-project="${project.id}" data-alv-version="${version}"\n  data-ratio="${ratio}"\n  data-sub="${sub}"\n  data-controls="${controls}"\n></div>\n<script src="${baseUrl}/sdk/lecture-embed.js" async></script>`;

  const reactJsx = `<iframe\n  src="${embedUrl}"\n  title="${project.title.replace(/"/g, '')}"\n  style={{ width: '100%', maxWidth: '${maxWidth}', aspectRatio: '${cssAspect}', border: 0, borderRadius: 14 }}\n  allow="autoplay; fullscreen; picture-in-picture"\n  allowFullScreen\n/>`;

  return apiOk(
    {
      projectId: project.id,
      title: project.title,
      ratio,
      sub,
      controls: controls === '1',
      embedUrl,
      oembedUrl: `${baseUrl}/api/v1/oembed?url=${encodeURIComponent(embedUrl)}`,
      sdkScriptUrl: `${baseUrl}/sdk/lecture-embed.js`,
      iframeHtml,
      sdkHtml,
      reactJsx,
    },
    {
      req,
      allowedOrigins: auth.apiKey.allowedOrigins,
      rateLimit: auth.rateLimit,
      requestId: auth.requestId,
    },
  );
}
