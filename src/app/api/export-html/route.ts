import { NextRequest, NextResponse } from 'next/server';
import { getProjectById } from '@/server/project-repository';
import { buildStandaloneLmsHtml } from '@/server/lms-html-exporter';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { projectId?: string; shareUrl?: string };
    if (!body.projectId) {
      return NextResponse.json({ error: 'Thiếu projectId.' }, { status: 400 });
    }
    const project = await getProjectById(body.projectId);
    if (!project) {
      return NextResponse.json({ error: 'Không tìm thấy dự án.' }, { status: 404 });
    }

    const result = await buildStandaloneLmsHtml(project, {
      shareUrl: typeof body.shareUrl === 'string' ? body.shareUrl : undefined,
    });

    return new NextResponse(result.html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Disposition': `attachment; filename="${result.fileName}"`,
        'X-Lms-Size-Bytes': String(result.sizeBytes),
        'X-Lms-Audio-Count': String(result.embeddedAudioCount),
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: `Lỗi xuất bài giảng HTML5 LMS: ${msg}` }, { status: 500 });
  }
}
