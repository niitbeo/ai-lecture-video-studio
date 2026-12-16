import { NextRequest, NextResponse } from 'next/server';
import { verifyStudioAdminMutation } from '@/server/security-guards';
import { hasStudioCredential, mediaResource, verifyResource, frameAncestorsCsp } from '@/server/studio-access';
import { readEmbedPolicy } from '@/server/public-api-auth';

export async function middleware(req: NextRequest) {
  const p = req.nextUrl.pathname;
  if (p.startsWith('/embed/')) {
    const policy = await readEmbedPolicy();
    const res = NextResponse.next();
    res.headers.set('Content-Security-Policy',frameAncestorsCsp(policy.allowedFrameAncestors));
    res.headers.set('Cache-Control','private, no-store');
    return res;
  }
  if (p === '/api/studio-session' || p.startsWith('/api/v1/') || p.startsWith('/api/vendor/')) return NextResponse.next();
  const isMedia = /^\/api\/tts\/[^/]+$/.test(p) || (p === '/api/assets-3d' && req.method === 'GET');
  if (isMedia) {
    if ((await readEmbedPolicy()).publicByLink || hasStudioCredential(req) || await verifyResource(req.nextUrl.searchParams.get('mediaToken') || '',mediaResource(req))) return NextResponse.next();
    return NextResponse.json({error:'Tài nguyên yêu cầu quyền truy cập.'},{status:401});
  }
  if (p.startsWith('/render/') && await verifyResource(req.headers.get('x-studio-render-token') || '',p)) return NextResponse.next();
  if (!hasStudioCredential(req)) {
    if (p.startsWith('/api/') || p.startsWith('/render/')) return NextResponse.json({error:'Vui lòng đăng nhập Studio.'},{status:401});
    const login = new URL('/studio-login',req.url);
    login.searchParams.set('next',p);
    return NextResponse.redirect(login);
  }
  if (p.startsWith('/api/') && !['GET','HEAD','OPTIONS'].includes(req.method)) {
    const blocked = verifyStudioAdminMutation(req);
    if (blocked) return blocked;
  }
  return NextResponse.next();
}
export const config = {
  runtime: 'nodejs',
  matcher: ['/', '/api-docs/:path*', '/api/:path*', '/render/:path*', '/embed/:path*'],
};
