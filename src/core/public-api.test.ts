import { describe, expect, it } from 'vitest';
import { buildOpenApiSpec, compileProjectSubtitles, PUBLIC_API_ENDPOINTS } from '@/core/openapi-spec';
import { createStarterReelProject } from '@/core/video-dsl';
import {
  generateRawApiKey,
  hashApiKey,
  isOriginAllowed,
  normalizeScopes,
} from '@/server/public-api-auth';
import { signWebhookPayload } from '@/server/public-job-runner';

describe('Public API v1 — OpenAPI 3.1, Subtitles, Auth & Webhook', () => {
  it('builds a valid OpenAPI 3.1.0 spec with all endpoints and security schemes', () => {
    const spec = buildOpenApiSpec('http://localhost:3100') as {
      openapi: string;
      paths: Record<string, unknown>;
      components: { securitySchemes: Record<string, unknown> };
    };
    expect(spec.openapi).toBe('3.1.0');
    expect(Object.keys(spec.paths).length).toBe(PUBLIC_API_ENDPOINTS.length);
    expect(spec.paths['/api/v1/projects']).toBeDefined();
    expect(spec.paths['/api/v1/projects/{id}/embed-code']).toBeDefined();
    expect(spec.paths['/api/v1/lectures/generate']).toBeDefined();
    expect(spec.paths['/api/v1/oembed']).toBeDefined();
    expect(spec.components.securitySchemes.BearerAuth).toBeDefined();
    expect(spec.components.securitySchemes.ApiKeyHeader).toBeDefined();
  });

  it('generates prefixed API keys and deterministic SHA-256 hashes', () => {
    const k1 = generateRawApiKey();
    const k2 = generateRawApiKey();
    expect(k1.rawKey.startsWith('alv_live_')).toBe(true);
    expect(k1.rawKey.length).toBeGreaterThan(40);
    expect(k1.rawKey).not.toBe(k2.rawKey);
    expect(hashApiKey(k1.rawKey)).toBe(k1.keyHash);
    expect(k1.keyPrefix).toContain('alv_live_');
  });

  it('validates CORS allowedOrigins accurately including wildcard subdomains', () => {
    expect(isOriginAllowed(null, ['https://lms.edu.vn'])).toBe(true);
    expect(isOriginAllowed('https://any-site.com', ['*'])).toBe(true);
    expect(isOriginAllowed('https://lms.edu.vn', ['https://lms.edu.vn'])).toBe(true);
    expect(isOriginAllowed('https://lms.edu.vn/', ['https://lms.edu.vn'])).toBe(true);
    expect(isOriginAllowed('https://evil.com', ['https://lms.edu.vn'])).toBe(false);
    expect(isOriginAllowed('https://portal.school.edu.vn', ['https://*.school.edu.vn'])).toBe(true);
    expect(isOriginAllowed('https://evil-school.edu.vn', ['https://*.school.edu.vn'])).toBe(false);
  });

  it('normalizes scopes safely and rejects unknown scopes', () => {
    expect(normalizeScopes(['read', 'invalid', 'embed'])).toEqual(['read', 'embed']);
    expect(normalizeScopes([])).toEqual(['read', 'embed', 'export', 'generate']);
  });

  it('compiles WebVTT (.vtt) and SRT (.srt) subtitles accurately', () => {
    const proj = createStarterReelProject();
    const vtt = compileProjectSubtitles(proj, 'vtt', 'vi');
    expect(vtt.startsWith('WEBVTT')).toBe(true);
    expect(vtt).toMatch(/\d{2}:\d{2}:\d{2}\.\d{3} --> \d{2}:\d{2}:\d{2}\.\d{3}/);

    const srt = compileProjectSubtitles(proj, 'srt', 'vi');
    expect(srt.startsWith('1\n')).toBe(true);
    expect(srt).toMatch(/\d{2}:\d{2}:\d{2},\d{3} --> \d{2}:\d{2}:\d{2},\d{3}/);
  });

  it('produces deterministic HMAC-SHA256 webhook signatures', () => {
    const sig1 = signWebhookPayload('{"event":"lecture.generated"}', 'whsec_test_123');
    const sig2 = signWebhookPayload('{"event":"lecture.generated"}', 'whsec_test_123');
    const sig3 = signWebhookPayload('{"event":"lecture.generated"}', 'whsec_other');
    expect(sig1.startsWith('sha256=')).toBe(true);
    expect(sig1).toBe(sig2);
    expect(sig1).not.toBe(sig3);
  });
});
