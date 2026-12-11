import crypto from 'node:crypto';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import Redis from 'ioredis';
import { readJsonStorage, writeJsonStorage } from '@/server/cloud-storage';
import {
  hasPostgresConfigured,
  pgDeleteApiKey,
  pgFindApiKeyByHash,
  pgInsertApiKey,
  pgListApiKeys,
  pgReadSetting,
  pgRevokeApiKey,
  pgTouchApiKeyUsed,
  pgUpdateApiKey,
  pgWriteSetting,
  type PgApiKeyRow,
} from '@/server/postgres-db';

export type ApiKeyScope = 'read' | 'generate' | 'export' | 'embed';

export const ALL_API_KEY_SCOPES: readonly ApiKeyScope[] = [
  'read',
  'generate',
  'export',
  'embed',
] as const;

export interface ApiKeyRecord {
  id: string;
  name: string;
  keyPrefix: string;
  keyHash: string;
  scopes: ApiKeyScope[];
  allowedOrigins: string[];
  rateLimitRpm: number;
  requestCount: number;
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export type PublicApiKeyInfo = Omit<ApiKeyRecord, 'keyHash'>;

export interface EmbedSecurityPolicy {
  publicByLink: boolean;
  allowedFrameAncestors: string[];
  updatedAt: string;
}

const DATA_DIR = path.join(process.cwd(), 'data');
const KEYS_JSON_PATH = path.join(DATA_DIR, 'api-keys.json');
const EMBED_POLICY_PATH = path.join(DATA_DIR, 'embed-policy.json');

interface RateLimitState {
  limit: number;
  remaining: number;
  resetAtUnix: number;
  allowed: boolean;
}

const gApi = globalThis as unknown as {
  __alvRateLimitRedis?: Redis;
  __alvRateLimitMem?: Map<string, { count: number; resetAtMs: number }>;
};

function getRateLimitMem(): Map<string, { count: number; resetAtMs: number }> {
  if (!gApi.__alvRateLimitMem) {
    gApi.__alvRateLimitMem = new Map();
  }
  return gApi.__alvRateLimitMem;
}

function getRateLimitRedis(): Redis | null {
  const url = (process.env.REDIS_URL || '').trim();
  if (!url) return null;
  if (!gApi.__alvRateLimitRedis) {
    gApi.__alvRateLimitRedis = new Redis(url, {
      maxRetriesPerRequest: 1,
      enableReadyCheck: false,
      lazyConnect: false,
    });
    gApi.__alvRateLimitRedis.on('error', () => {
      // Fall back to in-memory limiter silently
    });
  }
  return gApi.__alvRateLimitRedis;
}

export function hashApiKey(rawKey: string): string {
  return crypto.createHash('sha256').update(rawKey.trim()).digest('hex');
}

export function generateRawApiKey(): { rawKey: string; keyPrefix: string; keyHash: string } {
  const secret = crypto.randomBytes(24).toString('hex');
  const rawKey = `alv_live_${secret}`;
  return {
    rawKey,
    keyPrefix: `${rawKey.slice(0, 14)}…${rawKey.slice(-4)}`,
    keyHash: hashApiKey(rawKey),
  };
}

export function normalizeScopes(input?: unknown): ApiKeyScope[] {
  if (!Array.isArray(input) || input.length === 0) {
    return ['read', 'embed', 'export', 'generate'];
  }
  const set = new Set<ApiKeyScope>();
  for (const item of input) {
    if (typeof item === 'string' && (ALL_API_KEY_SCOPES as readonly string[]).includes(item)) {
      set.add(item as ApiKeyScope);
    }
  }
  return set.size > 0 ? Array.from(set) : ['read', 'embed'];
}

export function normalizeOrigins(input?: unknown): string[] {
  if (!Array.isArray(input)) return ['*'];
  const cleaned = input
    .map((v) => (typeof v === 'string' ? v.trim().replace(/\/+$/, '') : ''))
    .filter(Boolean);
  return cleaned.length > 0 ? Array.from(new Set(cleaned)) : ['*'];
}

export function isOriginAllowed(origin: string | null, allowedOrigins: string[]): boolean {
  if (!origin) return true; // Non-browser server-to-server requests (curl, Python, Node)
  if (allowedOrigins.includes('*')) return true;
  const cleanOrigin = origin.trim().replace(/\/+$/, '').toLowerCase();
  for (const rule of allowedOrigins) {
    const r = rule.trim().replace(/\/+$/, '').toLowerCase();
    if (!r) continue;
    if (r === cleanOrigin) return true;
    // Wildcard subdomain support: https://*.school.edu.vn
    if (r.includes('*.')) {
      const escaped = r
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        .replace(/\\\*\\\./g, '([a-z0-9-]+\\.)+');
      if (new RegExp(`^${escaped}$`, 'i').test(cleanOrigin)) return true;
    }
  }
  return false;
}

function rowToRecord(row: PgApiKeyRow): ApiKeyRecord {
  return {
    id: row.id,
    name: row.name,
    keyPrefix: row.key_prefix,
    keyHash: row.key_hash,
    scopes: normalizeScopes(row.scopes),
    allowedOrigins: normalizeOrigins(row.allowed_origins),
    rateLimitRpm: Number(row.rate_limit_rpm) || 60,
    requestCount: Number(row.request_count) || 0,
    lastUsedAt: row.last_used_at ? new Date(row.last_used_at).toISOString() : null,
    revokedAt: row.revoked_at ? new Date(row.revoked_at).toISOString() : null,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

export function toPublicKeyInfo(rec: ApiKeyRecord): PublicApiKeyInfo {
  const { keyHash: _ignored, ...rest } = rec;
  void _ignored;
  return rest;
}

async function readKeysJson(): Promise<ApiKeyRecord[]> {
  const stored = await readJsonStorage<ApiKeyRecord[]>(KEYS_JSON_PATH, 'api-keys');
  return Array.isArray(stored) ? stored : [];
}

async function writeKeysJson(keys: ApiKeyRecord[]): Promise<void> {
  await writeJsonStorage(KEYS_JSON_PATH, 'api-keys', keys);
}

export async function listApiKeys(): Promise<PublicApiKeyInfo[]> {
  if (hasPostgresConfigured()) {
    try {
      const rows = await pgListApiKeys();
      return rows.map((r) => toPublicKeyInfo(rowToRecord(r)));
    } catch {
      // Fallback to JSON storage
    }
  }
  const keys = await readKeysJson();
  return keys.map(toPublicKeyInfo);
}

export async function createApiKey(params: {
  name: string;
  scopes?: ApiKeyScope[];
  allowedOrigins?: string[];
  rateLimitRpm?: number;
}): Promise<{ key: PublicApiKeyInfo; rawKey: string }> {
  const id = `key_${crypto.randomBytes(6).toString('hex')}`;
  const name = (params.name || 'Website Integration Key').trim().slice(0, 80);
  const scopes = normalizeScopes(params.scopes);
  const allowedOrigins = normalizeOrigins(params.allowedOrigins);
  const rateLimitRpm = Math.max(10, Math.min(1000, Math.round(params.rateLimitRpm ?? 60)));
  const { rawKey, keyPrefix, keyHash } = generateRawApiKey();

  if (hasPostgresConfigured()) {
    try {
      const row = await pgInsertApiKey({
        id,
        name,
        keyPrefix,
        keyHash,
        scopes,
        allowedOrigins,
        rateLimitRpm,
      });
      return { key: toPublicKeyInfo(rowToRecord(row)), rawKey };
    } catch {
      // Fallback to JSON storage
    }
  }

  const record: ApiKeyRecord = {
    id,
    name,
    keyPrefix,
    keyHash,
    scopes,
    allowedOrigins,
    rateLimitRpm,
    requestCount: 0,
    lastUsedAt: null,
    revokedAt: null,
    createdAt: new Date().toISOString(),
  };
  const keys = await readKeysJson();
  keys.unshift(record);
  await writeKeysJson(keys);
  return { key: toPublicKeyInfo(record), rawKey };
}

export async function updateApiKeyConfig(
  id: string,
  patch: {
    name?: string;
    scopes?: ApiKeyScope[];
    allowedOrigins?: string[];
    rateLimitRpm?: number;
  },
): Promise<PublicApiKeyInfo | null> {
  const cleanPatch = {
    name: patch.name !== undefined ? patch.name.trim().slice(0, 80) : undefined,
    scopes: patch.scopes !== undefined ? normalizeScopes(patch.scopes) : undefined,
    allowedOrigins: patch.allowedOrigins !== undefined ? normalizeOrigins(patch.allowedOrigins) : undefined,
    rateLimitRpm:
      patch.rateLimitRpm !== undefined
        ? Math.max(10, Math.min(1000, Math.round(patch.rateLimitRpm)))
        : undefined,
  };

  if (hasPostgresConfigured()) {
    try {
      const row = await pgUpdateApiKey(id, cleanPatch);
      return row ? toPublicKeyInfo(rowToRecord(row)) : null;
    } catch {
      // Fallback
    }
  }

  const keys = await readKeysJson();
  const idx = keys.findIndex((k) => k.id === id);
  if (idx === -1) return null;
  keys[idx] = {
    ...keys[idx],
    name: cleanPatch.name ?? keys[idx].name,
    scopes: cleanPatch.scopes ?? keys[idx].scopes,
    allowedOrigins: cleanPatch.allowedOrigins ?? keys[idx].allowedOrigins,
    rateLimitRpm: cleanPatch.rateLimitRpm ?? keys[idx].rateLimitRpm,
  };
  await writeKeysJson(keys);
  return toPublicKeyInfo(keys[idx]);
}

export async function revokeApiKey(id: string, hardDelete = false): Promise<boolean> {
  if (hasPostgresConfigured()) {
    try {
      return hardDelete ? await pgDeleteApiKey(id) : await pgRevokeApiKey(id);
    } catch {
      // Fallback
    }
  }
  const keys = await readKeysJson();
  if (hardDelete) {
    const filtered = keys.filter((k) => k.id !== id);
    if (filtered.length === keys.length) return false;
    await writeKeysJson(filtered);
    return true;
  }
  const target = keys.find((k) => k.id === id);
  if (!target) return false;
  target.revokedAt = target.revokedAt || new Date().toISOString();
  await writeKeysJson(keys);
  return true;
}

export async function findApiKeyByRaw(rawKey: string): Promise<ApiKeyRecord | null> {
  const trimmed = rawKey.trim();
  if (!trimmed) return null;
  const keyHash = hashApiKey(trimmed);

  if (hasPostgresConfigured()) {
    try {
      const row = await pgFindApiKeyByHash(keyHash);
      return row ? rowToRecord(row) : null;
    } catch {
      // Fallback
    }
  }
  const keys = await readKeysJson();
  return keys.find((k) => k.keyHash === keyHash) ?? null;
}

async function touchApiKeyUsage(id: string): Promise<void> {
  if (hasPostgresConfigured()) {
    try {
      await pgTouchApiKeyUsed(id);
      return;
    } catch {
      // Non-blocking
    }
  }
  try {
    const keys = await readKeysJson();
    const target = keys.find((k) => k.id === id);
    if (target) {
      target.lastUsedAt = new Date().toISOString();
      target.requestCount = (target.requestCount || 0) + 1;
      await writeKeysJson(keys);
    }
  } catch {
    // Non-blocking
  }
}

export async function readEmbedPolicy(): Promise<EmbedSecurityPolicy> {
  const fallback: EmbedSecurityPolicy = {
    publicByLink: true,
    allowedFrameAncestors: ['*'],
    updatedAt: new Date().toISOString(),
  };
  if (hasPostgresConfigured()) {
    try {
      const stored = await pgReadSetting<EmbedSecurityPolicy>('public_embed_policy');
      if (stored && typeof stored.publicByLink === 'boolean') {
        return {
          publicByLink: stored.publicByLink,
          allowedFrameAncestors: normalizeOrigins(stored.allowedFrameAncestors),
          updatedAt: stored.updatedAt || fallback.updatedAt,
        };
      }
    } catch {
      // Fallback
    }
  }
  const stored = await readJsonStorage<EmbedSecurityPolicy>(EMBED_POLICY_PATH, 'embed-policy');
  if (stored && typeof stored.publicByLink === 'boolean') {
    return {
      publicByLink: stored.publicByLink,
      allowedFrameAncestors: normalizeOrigins(stored.allowedFrameAncestors),
      updatedAt: stored.updatedAt || fallback.updatedAt,
    };
  }
  return fallback;
}

export async function saveEmbedPolicy(
  patch: Partial<Pick<EmbedSecurityPolicy, 'publicByLink' | 'allowedFrameAncestors'>>,
): Promise<EmbedSecurityPolicy> {
  const current = await readEmbedPolicy();
  const next: EmbedSecurityPolicy = {
    publicByLink: patch.publicByLink ?? current.publicByLink,
    allowedFrameAncestors:
      patch.allowedFrameAncestors !== undefined
        ? normalizeOrigins(patch.allowedFrameAncestors)
        : current.allowedFrameAncestors,
    updatedAt: new Date().toISOString(),
  };
  if (hasPostgresConfigured()) {
    try {
      await pgWriteSetting('public_embed_policy', next);
      return next;
    } catch {
      // Fallback
    }
  }
  await writeJsonStorage(EMBED_POLICY_PATH, 'embed-policy', next);
  return next;
}

export async function checkRateLimit(keyId: string, limitRpm: number): Promise<RateLimitState> {
  const windowSec = 60;
  const nowSec = Math.floor(Date.now() / 1000);
  const bucket = Math.floor(nowSec / windowSec);
  const resetAtUnix = (bucket + 1) * windowSec;
  const redis = getRateLimitRedis();

  if (redis && redis.status === 'ready') {
    try {
      const rKey = `alv:ratelimit:${keyId}:${bucket}`;
      const count = await redis.incr(rKey);
      if (count === 1) {
        await redis.expire(rKey, windowSec + 5);
      }
      return {
        limit: limitRpm,
        remaining: Math.max(0, limitRpm - count),
        resetAtUnix,
        allowed: count <= limitRpm,
      };
    } catch {
      // Fall back to in-memory
    }
  }

  const mem = getRateLimitMem();
  const mKey = `${keyId}:${bucket}`;
  const nowMs = Date.now();
  const existing = mem.get(mKey);
  if (!existing || existing.resetAtMs <= nowMs) {
    mem.set(mKey, { count: 1, resetAtMs: resetAtUnix * 1000 });
    // Prune stale buckets occasionally
    if (mem.size > 500) {
      for (const [k, v] of mem.entries()) {
        if (v.resetAtMs <= nowMs) mem.delete(k);
      }
    }
    return { limit: limitRpm, remaining: Math.max(0, limitRpm - 1), resetAtUnix, allowed: true };
  }
  existing.count += 1;
  return {
    limit: limitRpm,
    remaining: Math.max(0, limitRpm - existing.count),
    resetAtUnix,
    allowed: existing.count <= limitRpm,
  };
}

export function extractApiKeyFromRequest(req: NextRequest): string {
  const auth = req.headers.get('authorization') || '';
  if (/^bearer\s+/i.test(auth)) {
    return auth.replace(/^bearer\s+/i, '').trim();
  }
  const headerKey = req.headers.get('x-api-key') || '';
  if (headerKey.trim()) return headerKey.trim();
  const queryKey = req.nextUrl.searchParams.get('apiKey') || '';
  return queryKey.trim();
}

export function resolvePublicBaseUrl(req: NextRequest): string {
  const proto = req.headers.get('x-forwarded-proto') || req.nextUrl.protocol.replace(/:$/, '') || 'http';
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || req.nextUrl.host || 'localhost:3100';
  return `${proto}://${host}`.replace(/\/+$/, '');
}

export function buildCorsHeaders(
  req: NextRequest,
  allowedOrigins: string[] = ['*'],
  extra?: Record<string, string>,
): Record<string, string> {
  const origin = req.headers.get('origin');
  let allowOrigin = '*';
  if (origin && !allowedOrigins.includes('*')) {
    allowOrigin = isOriginAllowed(origin, allowedOrigins) ? origin : 'null';
  } else if (origin && allowedOrigins.includes('*')) {
    allowOrigin = origin;
  }
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-API-Key, X-Requested-With',
    'Access-Control-Allow-Private-Network': 'true',
    'Access-Control-Expose-Headers':
      'X-Request-Id, X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset, Content-Disposition',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
    ...extra,
  };
}

export function apiOptionsResponse(req: NextRequest): NextResponse {
  return new NextResponse(null, {
    status: 204,
    headers: buildCorsHeaders(req, ['*']),
  });
}

export interface ApiResponseOptions {
  req: NextRequest;
  status?: number;
  allowedOrigins?: string[];
  rateLimit?: RateLimitState;
  requestId?: string;
  meta?: Record<string, unknown>;
}

export function apiOk<T>(data: T, opts: ApiResponseOptions): NextResponse {
  const requestId = opts.requestId || `req_${crypto.randomBytes(6).toString('hex')}`;
  const extraHeaders: Record<string, string> = {
    'X-Request-Id': requestId,
    'Cache-Control': 'no-store',
  };
  if (opts.rateLimit) {
    extraHeaders['X-RateLimit-Limit'] = String(opts.rateLimit.limit);
    extraHeaders['X-RateLimit-Remaining'] = String(opts.rateLimit.remaining);
    extraHeaders['X-RateLimit-Reset'] = String(opts.rateLimit.resetAtUnix);
  }
  return NextResponse.json(
    {
      ok: true,
      data,
      meta: {
        requestId,
        timestamp: new Date().toISOString(),
        ...(opts.meta ?? {}),
      },
    },
    {
      status: opts.status ?? 200,
      headers: buildCorsHeaders(opts.req, opts.allowedOrigins ?? ['*'], extraHeaders),
    },
  );
}

export function apiError(
  code:
    | 'UNAUTHORIZED'
    | 'FORBIDDEN'
    | 'NOT_FOUND'
    | 'VALIDATION_ERROR'
    | 'RATE_LIMITED'
    | 'INTERNAL_ERROR'
    | 'UNAVAILABLE',
  message: string,
  status: number,
  opts: ApiResponseOptions,
): NextResponse {
  const requestId = opts.requestId || `req_${crypto.randomBytes(6).toString('hex')}`;
  const extraHeaders: Record<string, string> = {
    'X-Request-Id': requestId,
    'Cache-Control': 'no-store',
  };
  if (opts.rateLimit) {
    extraHeaders['X-RateLimit-Limit'] = String(opts.rateLimit.limit);
    extraHeaders['X-RateLimit-Remaining'] = String(opts.rateLimit.remaining);
    extraHeaders['X-RateLimit-Reset'] = String(opts.rateLimit.resetAtUnix);
    if (!opts.rateLimit.allowed) {
      extraHeaders['Retry-After'] = String(
        Math.max(1, opts.rateLimit.resetAtUnix - Math.floor(Date.now() / 1000)),
      );
    }
  }
  return NextResponse.json(
    {
      ok: false,
      error: { code, message },
      meta: {
        requestId,
        timestamp: new Date().toISOString(),
      },
    },
    {
      status,
      headers: buildCorsHeaders(opts.req, opts.allowedOrigins ?? ['*'], extraHeaders),
    },
  );
}

export type AuthVerifyResult =
  | {
      ok: true;
      apiKey: ApiKeyRecord;
      rateLimit: RateLimitState;
      requestId: string;
    }
  | {
      ok: false;
      response: NextResponse;
    };

export async function verifyPublicApiRequest(
  req: NextRequest,
  requiredScope: ApiKeyScope,
): Promise<AuthVerifyResult> {
  const requestId = `req_${crypto.randomBytes(6).toString('hex')}`;
  const rawKey = extractApiKeyFromRequest(req);
  if (!rawKey) {
    return {
      ok: false,
      response: apiError(
        'UNAUTHORIZED',
        'Thiếu API Key. Vui lòng gửi header "Authorization: Bearer alv_live_..." hoặc "X-API-Key". Tạo khóa mới tại /api-docs.',
        401,
        { req, requestId },
      ),
    };
  }

  const keyRec = await findApiKeyByRaw(rawKey);
  if (!keyRec) {
    return {
      ok: false,
      response: apiError('UNAUTHORIZED', 'API Key không hợp lệ.', 401, { req, requestId }),
    };
  }
  if (keyRec.revokedAt) {
    return {
      ok: false,
      response: apiError('UNAUTHORIZED', 'API Key này đã bị thu hồi.', 401, { req, requestId }),
    };
  }
  if (!keyRec.scopes.includes(requiredScope)) {
    return {
      ok: false,
      response: apiError(
        'FORBIDDEN',
        `API Key không có quyền "${requiredScope}". Các quyền hiện có: ${keyRec.scopes.join(', ')}.`,
        403,
        { req, requestId, allowedOrigins: keyRec.allowedOrigins },
      ),
    };
  }

  const origin = req.headers.get('origin');
  if (origin && !isOriginAllowed(origin, keyRec.allowedOrigins)) {
    return {
      ok: false,
      response: apiError(
        'FORBIDDEN',
        `Domain "${origin}" không nằm trong danh sách allowedOrigins của API Key này.`,
        403,
        { req, requestId, allowedOrigins: keyRec.allowedOrigins },
      ),
    };
  }

  const rateLimit = await checkRateLimit(keyRec.id, keyRec.rateLimitRpm);
  if (!rateLimit.allowed) {
    return {
      ok: false,
      response: apiError(
        'RATE_LIMITED',
        `Vượt giới hạn ${rateLimit.limit} lượt gọi/phút. Vui lòng thử lại sau giây lát.`,
        429,
        { req, requestId, allowedOrigins: keyRec.allowedOrigins, rateLimit },
      ),
    };
  }

  void touchApiKeyUsage(keyRec.id);
  return { ok: true, apiKey: keyRec, rateLimit, requestId };
}
