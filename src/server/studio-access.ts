import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { NextRequest } from 'next/server';
import type { LectureVideoProject } from '@/core/video-dsl';

export function hasStudioCredential(req: NextRequest): boolean {
  const required = (process.env.STUDIO_ACCESS_TOKEN || '').trim();
  if (!required) return true;
  const candidates = [req.headers.get('x-studio-token'), req.cookies.get('studio_token')?.value];
  return candidates.some((candidate) => {
    const a = Buffer.from(candidate || ''); const b = Buffer.from(required);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  });
}

async function signingSecret(): Promise<string> {
  if (process.env.STUDIO_SIGNING_SECRET) return process.env.STUDIO_SIGNING_SECRET;
  if (process.env.STUDIO_ACCESS_TOKEN) return process.env.STUDIO_ACCESS_TOKEN;
  const file = path.join(process.cwd(), '.data', 'signing-secret');
  await fs.mkdir(path.dirname(file), {recursive:true});
  try { await fs.writeFile(file, crypto.randomBytes(32).toString('hex'), {flag:'wx',mode:0o600}); }
  catch (err) { if ((err as NodeJS.ErrnoException).code !== 'EEXIST') throw err; }
  return fs.readFile(file,'utf8');
}
export async function embedVersionKey(id: string, contentHash: string): Promise<string> {
  return crypto.createHmac('sha256', await signingSecret()).update(JSON.stringify(['embed',id,contentHash])).digest('base64url');
}

export async function signResource(resource: string, lifetimeSec = 3600): Promise<string> {
  const payload = Buffer.from(JSON.stringify({resource,exp:Math.floor(Date.now()/1000)+lifetimeSec})).toString('base64url');
  return `${payload}.${crypto.createHmac('sha256', await signingSecret()).update(payload).digest('base64url')}`;
}
export async function verifyResource(token: string, resource: string): Promise<boolean> {
  try {
    const [payload, signature] = token.split('.');
    const expected = crypto.createHmac('sha256',await signingSecret()).update(payload).digest();
    const actual = Buffer.from(signature || '', 'base64url');
    if (actual.length !== expected.length || !crypto.timingSafeEqual(actual,expected)) return false;
    const value = JSON.parse(Buffer.from(payload,'base64url').toString());
    return value.resource === resource && Number.isFinite(value.exp) && value.exp > Date.now()/1000;
  } catch { return false; }
}
export function mediaResource(req: NextRequest): string {
  return req.nextUrl.pathname === '/api/assets-3d' ? `/api/assets-3d?id=${req.nextUrl.searchParams.get('id') || ''}` : req.nextUrl.pathname;
}
export function stripProjectMediaTokens<T extends Partial<LectureVideoProject>>(project: T): T {
  if (!project.beats) return project;
  return {...project, beats: project.beats.map((beat) => ({...beat,
    audioUrl: beat.audioUrl?.replace(/([?&])mediaToken=[A-Za-z0-9_.-]+/g, ''),
    h5Html: beat.h5Html?.replace(/(\/api\/assets-3d\?id=[a-zA-Z0-9_.-]+)(?:&(?:amp;)?mediaToken=[A-Za-z0-9_.-]+)+/g, '$1'),
  }))};
}

export async function authorizeProjectMedia(project: LectureVideoProject): Promise<LectureVideoProject> {
  project = stripProjectMediaTokens(project);
  return {...project, beats: await Promise.all(project.beats.map(async (beat) => {
    const audioPath = beat.audioId ? `/api/tts/${beat.audioId}` : beat.audioUrl?.split('?')[0];
    let h5Html = beat.h5Html;
    if (h5Html) {
      const urls = [...new Set(h5Html.match(/\/api\/assets-3d\?id=[a-zA-Z0-9_.-]+/g) || [])];
      for (const url of urls) h5Html = h5Html.split(url).join(`${url}&mediaToken=${await signResource(url)}`);
    }
    return {...beat,h5Html,audioUrl:audioPath?.startsWith('/api/tts/') ? `${audioPath}?mediaToken=${await signResource(audioPath)}` : beat.audioUrl};
  }))};
}

export function frameAncestorsCsp(origins: string[]): string {
  const safe = origins.filter((o) => o === '*' || o === "'self'" || /^https?:\/\/[^\s;"'<>]+$/.test(o));
  return `frame-ancestors ${safe.length ? safe.join(' ') : "'none'"}`;
}
