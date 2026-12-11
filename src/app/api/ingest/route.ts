import { NextRequest, NextResponse } from 'next/server';
import { ingestUploadedFile } from '@/server/document-ingestor';
import { verifyStudioAdminMutation } from '@/server/security-guards';

const MAX_FILES_PER_INGEST = 12;
const MAX_SINGLE_FILE_BYTES = 60 * 1024 * 1024; // 60 MB
const MAX_TOTAL_BATCH_BYTES = 120 * 1024 * 1024; // 120 MB

export async function POST(req: NextRequest) {
  const blocked = verifyStudioAdminMutation(req);
  if (blocked) return blocked;
  try {
    const formData = await req.formData();
    const files = formData.getAll('files').filter((f): f is File => f instanceof File);
    if (files.length === 0) {
      return NextResponse.json({ error: 'Chưa có tệp nào được tải lên.' }, { status: 400 });
    }
    if (files.length > MAX_FILES_PER_INGEST) {
      return NextResponse.json(
        { error: `Mỗi lượt chỉ nên tải lên tối đa ${MAX_FILES_PER_INGEST} tệp (bạn vừa chọn ${files.length} tệp).` },
        { status: 413 },
      );
    }

    let totalBytes = 0;
    for (const f of files) {
      if (f.size > MAX_SINGLE_FILE_BYTES) {
        return NextResponse.json(
          { error: `Tệp "${f.name}" vượt quá giới hạn ${Math.round(MAX_SINGLE_FILE_BYTES / (1024 * 1024))} MB.` },
          { status: 413 },
        );
      }
      totalBytes += f.size;
    }
    if (totalBytes > MAX_TOTAL_BATCH_BYTES) {
      return NextResponse.json(
        { error: `Tổng dung lượng tệp tải lên vượt quá ${Math.round(MAX_TOTAL_BATCH_BYTES / (1024 * 1024))} MB.` },
        { status: 413 },
      );
    }

    const ingested = [];
    for (const entry of files) {
      const arrayBuf = await entry.arrayBuffer();
      const assets = await ingestUploadedFile({
        name: entry.name,
        mimeType: entry.type || 'application/octet-stream',
        buffer: Buffer.from(arrayBuf),
      });
      ingested.push(...assets);
    }

    return NextResponse.json({
      assets: ingested,
      tokenCost: 0,
      messageVi: `Đã bóc cục bộ ${ingested.length} học liệu (0 token).`,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: `Lỗi đọc tài liệu: ${msg}` }, { status: 500 });
  }
}
