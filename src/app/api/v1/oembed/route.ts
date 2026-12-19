import { NextRequest, NextResponse } from 'next/server';
import { getProjectById } from '@/server/project-repository';
import {
  apiOptionsResponse,
  buildCorsHeaders,
  readEmbedPolicy,
  resolvePublicBaseUrl,
} from '@/server/public-api-auth';

export function OPTIONS(req: NextRequest) {
  return apiOptionsResponse(req);
}

/**
 * Standard oEmbed 1.0 discovery endpoint for WordPress, Notion, Moodle & CMS platforms.
 * Example: GET /api/v1/oembed?url=http://localhost:3100/embed/proj_8867c8061d&format=json
 */
export async function GET(req: NextRequest) {
  const targetUrl = (req.nextUrl.searchParams.get('url') || '').trim();
  if (!targetUrl) {
    return NextResponse.json(
      { error: 'Thiếu tham số url (ví dụ: ?url=http://localhost:3100/embed/proj_xxx)' },
      { status: 400, headers: buildCorsHeaders(req, ['*']) },
    );
  }

  const policy = await readEmbedPolicy();
  if (!policy.publicByLink) {
    return NextResponse.json(
      { error: 'Chế độ nhúng công khai đang tắt trong Cài đặt API.' },
      { status: 403, headers: buildCorsHeaders(req, ['*']) },
    );
  }

  const match = targetUrl.match(/\/(?:embed|render)\/([a-zA-Z0-9_-]+)/);
  const projectId = match?.[1] || req.nextUrl.searchParams.get('projectId') || '';
  if (!projectId) {
    return NextResponse.json(
      { error: 'Không nhận diện được mã bài giảng từ URL.' },
      { status: 400, headers: buildCorsHeaders(req, ['*']) },
    );
  }

  const project = await getProjectById(projectId);
  if (!project) {
    return NextResponse.json(
      { error: `Không tìm thấy bài giảng "${projectId}".` },
      { status: 404, headers: buildCorsHeaders(req, ['*']) },
    );
  }

  const maxWidth = Math.max(320, Math.min(1920, Number.parseInt(req.nextUrl.searchParams.get('maxwidth') || '960', 10) || 960));
  const maxHeight = Math.max(240, Math.min(1080, Number.parseInt(req.nextUrl.searchParams.get('maxheight') || '540', 10) || 540));
  const isVertical = project.aspectRatio === '9:16';
  const width = isVertical ? Math.min(maxWidth, 405) : maxWidth;
  const height = isVertical ? Math.min(maxHeight, 720) : Math.min(maxHeight, Math.round((width * 9) / 16));

  const baseUrl = resolvePublicBaseUrl(req);
  const version = targetUrl.match(/[?&]version=([a-zA-Z0-9_-]{43})(?:&|$)/)?.[1];
  const embedUrl = `${baseUrl}/embed/${project.id}${version ? '?version='+version : ''}`;
  const html = `<iframe src="${embedUrl}" title="${project.title.replace(/"/g, '&quot;')}" width="${width}" height="${height}" frameborder="0" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen style="border:0;border-radius:14px;overflow:hidden;"></iframe>`;

  return NextResponse.json(
    {
      version: '1.0',
      type: 'rich',
      provider_name: 'AI Lecture Video Studio',
      provider_url: baseUrl,
      title: project.title,
      author_name: project.domain || 'AI Lecture Video Studio',
      width,
      height,
      html,
      cache_age: 3600,
    },
    {
      status: 200,
      headers: buildCorsHeaders(req, ['*'], {
        'Content-Type': 'application/json+oembed; charset=utf-8',
      }),
    },
  );
}
