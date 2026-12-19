import { assertLectureReady, LectureNotReadyError } from '@/server/lecture-preflight';
import { NextRequest, NextResponse } from 'next/server';
import { getProjectById } from '@/server/project-repository';
import { buildStandaloneLmsHtml } from '@/server/lms-html-exporter';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { projectId?: string; shareUrl?: string; preview?: boolean };
    if (!body.projectId) {
      return NextResponse.json({ error: 'Thiếu projectId.' }, { status: 400 });
    }
    const project = await getProjectById(body.projectId);
    if (!project) {
      return NextResponse.json({ error: 'Không tìm thấy dự án.' }, { status: 404 });
    }
    const isPreview = body.preview === true;
    if (!isPreview) {
      await assertLectureReady(project);
    } else if (!project.beats.length) {
      return NextResponse.json({ error: 'Bài giảng chưa có cảnh nào để phát.' }, { status: 422 });
    }

    const result = await buildStandaloneLmsHtml(project, {
      preview: isPreview,
      requireAudio: !isPreview,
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
    if (err instanceof LectureNotReadyError) return NextResponse.json({error:err.message,code:'LECTURE_NOT_READY',issues:err.issues},{status:422});
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: `Lỗi xuất bài giảng HTML5 LMS: ${msg}` }, { status: 500 });
  }
}
