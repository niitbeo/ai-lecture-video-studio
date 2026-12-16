import { signResource } from '@/server/studio-access';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { validate3dModelMagicBytes, verifyStudioAdminMutation } from '@/server/security-guards';

const MODELS_DIR = path.join(process.cwd(), '.data', 'models-3d');
const MAX_MODEL_BYTES = 25 * 1024 * 1024; // 25 MB limit
const ALLOWED_EXTS = new Set(['.glb', '.obj', '.stl']);

function safeModelId(raw: string): string | null {
  const clean = raw.trim();
  if (!/^[a-zA-Z0-9_-]{8,64}\.(?:glb|obj|stl)$/i.test(clean)) return null;
  return clean;
}

function contentTypeForExt(ext: string): string {
  if (ext === '.glb') return 'model/gltf-binary';
  if (ext === '.obj') return 'text/plain; charset=utf-8';
  return 'application/octet-stream';
}

export async function GET(req: NextRequest) {
  const id = safeModelId(req.nextUrl.searchParams.get('id') || '');
  if (!id) {
    return NextResponse.json({ error: 'Thiếu hoặc sai định dạng mã mô hình 3D.' }, { status: 400 });
  }
  const filePath = path.join(MODELS_DIR, id);
  if (!fsSync.existsSync(filePath)) {
    return NextResponse.json({ error: 'Không tìm thấy tệp mô hình 3D.' }, { status: 404 });
  }
  const buf = await fs.readFile(filePath);
  const ext = path.extname(id).toLowerCase();
  return new NextResponse(new Uint8Array(buf), {
    status: 200,
    headers: {
      'Content-Type': contentTypeForExt(ext),
      'Cache-Control': 'private, no-store',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Private-Network': 'true',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export async function POST(req: NextRequest) {
  const blocked = verifyStudioAdminMutation(req);
  if (blocked) return blocked;
  try {
    const formData = await req.formData();
    const file = formData.get('model') || formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Vui lòng chọn tệp mô hình 3D (.glb, .obj hoặc .stl).' }, { status: 400 });
    }
    const ext = path.extname(file.name || '').toLowerCase();
    if (!ALLOWED_EXTS.has(ext)) {
      return NextResponse.json(
        { error: `Định dạng "${ext || 'không rõ'}" chưa hỗ trợ. Hãy xuất .glb, .obj hoặc .stl từ SketchUp, Revit, Rhino, Blender hoặc AutoCAD 3D.` },
        { status: 400 },
      );
    }
    const buf = Buffer.from(await file.arrayBuffer());
    if (buf.byteLength < 16 || buf.byteLength > MAX_MODEL_BYTES) {
      return NextResponse.json(
        { error: `Kích thước tệp 3D không hợp lệ (tối đa ${Math.round(MAX_MODEL_BYTES / (1024 * 1024))} MB).` },
        { status: 400 },
      );
    }
    const magicCheck = validate3dModelMagicBytes(ext, buf);
    if (!magicCheck.ok) {
      return NextResponse.json({ error: magicCheck.errorVi }, { status: 400 });
    }
    await fs.mkdir(MODELS_DIR, { recursive: true });
    const id = `m3d_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}${ext}`;
    await fs.writeFile(path.join(MODELS_DIR, id), buf);
    return NextResponse.json({
      id,
      name: file.name,
      ext,
      sizeBytes: buf.byteLength,
      url: `/api/assets-3d?id=${encodeURIComponent(id)}&mediaToken=${await signResource(`/api/assets-3d?id=${id}`)}`,
    });
  } catch (err) {
    return NextResponse.json(
      { error: `Lỗi lưu mô hình 3D: ${err instanceof Error ? err.message : String(err)}` },
      { status: 500 },
    );
  }
}
