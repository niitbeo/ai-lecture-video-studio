import { NextRequest, NextResponse } from 'next/server';
import {
  createApiKey,
  listApiKeys,
  readEmbedPolicy,
  revokeApiKey,
  saveEmbedPolicy,
  updateApiKeyConfig,
  type ApiKeyScope,
} from '@/server/public-api-auth';
import { verifyStudioAdminMutation } from '@/server/security-guards';

export async function GET() {
  const [keys, embedPolicy] = await Promise.all([listApiKeys(), readEmbedPolicy()]);
  return NextResponse.json({ keys, embedPolicy });
}

export async function POST(req: NextRequest) {
  const blocked = verifyStudioAdminMutation(req);
  if (blocked) return blocked;
  const body = (await req.json().catch(() => ({}))) as {
    name?: string;
    scopes?: ApiKeyScope[];
    allowedOrigins?: string[];
    rateLimitRpm?: number;
  };
  const name = (body.name || '').trim();
  if (!name) {
    return NextResponse.json({ error: 'Vui lòng nhập tên gợi nhớ cho API Key.' }, { status: 400 });
  }
  const created = await createApiKey({
    name,
    scopes: body.scopes,
    allowedOrigins: body.allowedOrigins,
    rateLimitRpm: body.rateLimitRpm,
  });
  return NextResponse.json(created, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const blocked = verifyStudioAdminMutation(req);
  if (blocked) return blocked;
  const body = (await req.json().catch(() => ({}))) as {
    id?: string;
    name?: string;
    scopes?: ApiKeyScope[];
    allowedOrigins?: string[];
    rateLimitRpm?: number;
    embedPolicy?: {
      publicByLink?: boolean;
      allowedFrameAncestors?: string[];
    };
  };

  if (body.embedPolicy) {
    const savedPolicy = await saveEmbedPolicy(body.embedPolicy);
    return NextResponse.json({ embedPolicy: savedPolicy });
  }

  if (!body.id) {
    return NextResponse.json({ error: 'Thiếu id của API Key.' }, { status: 400 });
  }
  const updated = await updateApiKeyConfig(body.id, {
    name: body.name,
    scopes: body.scopes,
    allowedOrigins: body.allowedOrigins,
    rateLimitRpm: body.rateLimitRpm,
  });
  if (!updated) {
    return NextResponse.json({ error: 'Không tìm thấy API Key.' }, { status: 404 });
  }
  return NextResponse.json({ key: updated });
}

export async function DELETE(req: NextRequest) {
  const blocked = verifyStudioAdminMutation(req);
  if (blocked) return blocked;
  const id = req.nextUrl.searchParams.get('id') || '';
  const hard = req.nextUrl.searchParams.get('hard') === '1';
  if (!id) {
    return NextResponse.json({ error: 'Thiếu id của API Key.' }, { status: 400 });
  }
  const ok = await revokeApiKey(id, hard);
  if (!ok) {
    return NextResponse.json({ error: 'Không tìm thấy API Key.' }, { status: 404 });
  }
  const keys = await listApiKeys();
  return NextResponse.json({ ok: true, keys });
}
