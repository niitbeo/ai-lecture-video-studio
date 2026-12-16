import { NextRequest, NextResponse } from 'next/server';
import { hasStudioCredential } from '@/server/studio-access';
export async function POST(req: NextRequest) {
  const origin = req.headers.get('origin');
  if (origin && origin !== req.nextUrl.origin) return NextResponse.json({error:'Origin không hợp lệ.'},{status:403});
  const form = await req.formData();
  const token = String(form.get('token') || '').trim();
  const candidate = new NextRequest(req.url,{headers:{'x-studio-token':token}});
  if (!hasStudioCredential(candidate)) return NextResponse.redirect(new URL('/studio-login?error=1',req.url),303);
  const next = String(form.get('next') || '/');
  const destination = new URL(next.startsWith('/') ? next : '/', req.url);
  const res = NextResponse.redirect(destination.origin === req.nextUrl.origin ? destination : new URL('/', req.url),303);
  res.cookies.set('studio_token',token,{httpOnly:true,secure:req.nextUrl.protocol==='https:',sameSite:'lax',path:'/',maxAge:12*3600});
  return res;
}
