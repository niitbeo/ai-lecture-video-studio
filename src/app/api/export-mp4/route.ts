import { assertLectureReady, LectureNotReadyError } from '@/server/lecture-preflight';
import { NextRequest, NextResponse } from 'next/server';
import { getProjectById } from '@/server/project-repository';
import { getExportJobProgressAsync, renderProjectWithPlaywrightMp4 } from '@/server/playwright-mp4-renderer';
import { isServerlessRuntime } from '@/server/cloud-storage';

function sanitizeFileName(raw: string): string {
  return (
    raw
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'ai-lecture-video'
  );
}

export async function GET(req: NextRequest) {
  const jobId = req.nextUrl.searchParams.get('jobId') || '';
  if (!jobId) {
    return NextResponse.json({ error: 'Thiếu jobId' }, { status: 400 });
  }
  const progress = await getExportJobProgressAsync(jobId);
  if (!progress) {
    return NextResponse.json({
      jobId,
      pct: 5,
      stageVi: 'Đang chuẩn bị kết xuất...',
      currentFrame: 0,
      totalFrames: 0,
      done: false,
    });
  }
  return NextResponse.json(progress);
}

export async function POST(req: NextRequest) {
  try {
    if (isServerlessRuntime()) {
      return NextResponse.json(
        {
          error:
            'Bản chạy trên Netlify Serverless chưa hỗ trợ FFmpeg/Chromium để render MP4 trực tiếp. Hãy bấm nút "Xuất HTML5 LMS" bên cạnh (tức thì <1s, có đủ Play/Tua, giọng đọc MP3 và đổi 16:9 ↔ 9:16), hoặc chạy Studio cục bộ để xuất MP4 1080p.',
        },
        { status: 501 },
      );
    }
    const contentType = req.headers.get('content-type') || '';

    // Mode 1 (Recommended): Server-side deterministic Playwright + FFmpeg render (supports H5 + Canvas + original MP3!)
    if (contentType.includes('application/json')) {
      const body = (await req.json()) as {
        projectId?: string;
        fps?: 24 | 30;
        jobId?: string;
      };
      if (!body.projectId) {
        return NextResponse.json({ error: 'Thiếu projectId.' }, { status: 400 });
      }
      const project = await getProjectById(body.projectId);
      if (!project) {
        return NextResponse.json({ error: 'Không tìm thấy dự án.' }, { status: 404 });
      }
      await assertLectureReady(project);

      const origin = req.nextUrl.origin || 'http://127.0.0.1:3100';
      const mp4Buf = await renderProjectWithPlaywrightMp4({
        project,
        baseUrl: origin,
        fps: body.fps === 30 ? 30 : 24,
        jobId: body.jobId,
      });

      return new NextResponse(new Uint8Array(mp4Buf), {
        status: 200,
        headers: {
          'Content-Type': 'video/mp4',
          'Content-Disposition': `attachment; filename="${sanitizeFileName(project.title)}.mp4"`,
          'Content-Length': String(mp4Buf.byteLength),
        },
      });
    }

    return NextResponse.json({error:'Xuất bài giảng cần projectId và phiên bản đã duyệt. Hãy dùng xuất MP4 từ dự án.',code:'PROJECT_REQUIRED'},{status:400});
  } catch (err) {
    if (err instanceof LectureNotReadyError) return NextResponse.json({error:err.message,code:'LECTURE_NOT_READY',issues:err.issues},{status:422});
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: `Lỗi xuất MP4: ${msg}` }, { status: 500 });
  }
}
