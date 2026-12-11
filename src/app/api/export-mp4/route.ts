import { NextRequest, NextResponse } from 'next/server';
import { getProjectById } from '@/server/project-repository';
import { getExportJobProgressAsync, renderProjectWithPlaywrightMp4 } from '@/server/playwright-mp4-renderer';
import { transcodeWebmToMp4 } from '@/server/tts-ffmpeg';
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

    // Mode 2 (Fallback): Client-captured WebM -> FFmpeg MP4 transcode
    const formData = await req.formData();
    const file = formData.get('video');
    const rawName = String(formData.get('filename') || 'ai-lecture-video');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Thiếu dữ liệu video để xuất MP4.' }, { status: 400 });
    }

    const inputBuf = Buffer.from(await file.arrayBuffer());
    if (inputBuf.byteLength < 1024) {
      return NextResponse.json({ error: 'Dữ liệu video quá nhỏ hoặc rỗng.' }, { status: 400 });
    }

    const mp4Buf = await transcodeWebmToMp4(inputBuf);
    return new NextResponse(new Uint8Array(mp4Buf), {
      status: 200,
      headers: {
        'Content-Type': 'video/mp4',
        'Content-Disposition': `attachment; filename="${sanitizeFileName(rawName)}.mp4"`,
        'Content-Length': String(mp4Buf.byteLength),
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: `Lỗi xuất MP4: ${msg}` }, { status: 500 });
  }
}
