import { NextRequest, NextResponse } from 'next/server';
import { buildOpenApiSpec } from '@/core/openapi-spec';
import { apiOptionsResponse, buildCorsHeaders, resolvePublicBaseUrl } from '@/server/public-api-auth';

export function OPTIONS(req: NextRequest) {
  return apiOptionsResponse(req);
}

export async function GET(req: NextRequest) {
  const baseUrl = resolvePublicBaseUrl(req);
  const spec = buildOpenApiSpec(baseUrl);
  return NextResponse.json(spec, {
    status: 200,
    headers: buildCorsHeaders(req, ['*'], {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=60',
    }),
  });
}
