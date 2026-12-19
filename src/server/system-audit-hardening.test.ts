import { readLmsTestBundle } from './read-lms-test-bundle';
import fs from 'node:fs/promises';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { applyThemeToH5Html, createStarterReelProject, sanitizeH5Html } from '@/core/video-dsl';
import { resolveChannelDna } from '@/core/channel-dna';
import { resolveDomainPack } from '@/core/domain-packs';
import { buildH5SystemPrompt, shouldRunVlmScreenshotAudit } from '@/server/h5-generator';
import { buildStandaloneLmsHtml, inlineLocal3dModelsInHtml } from '@/server/lms-html-exporter';
import {
  resolveSafeApiKeyForProbe,
  validate3dModelMagicBytes,
  validateSafeProviderBaseUrl,
  verifyStudioAdminMutation,
} from '@/server/security-guards';

describe('Full-System Audit: Security, Token Optimization & Offline 3D LMS Packaging', () => {
  it('blocks SSRF against cloud metadata, internal DB/Redis/SSH ports, protocol downgrade, and API key exfiltration', () => {
    expect(validateSafeProviderBaseUrl('openai', 'http://169.254.169.254/latest/meta-data/').ok).toBe(false);
    expect(validateSafeProviderBaseUrl('openai', 'file:///etc/passwd').ok).toBe(false);
    expect(validateSafeProviderBaseUrl('ollama-local', 'http://127.0.0.1:5432/v1').ok).toBe(false);
    expect(validateSafeProviderBaseUrl('ollama-local', 'http://127.0.0.1:6379/v1').ok).toBe(false);
    expect(validateSafeProviderBaseUrl('openai', 'http://api.openai.com/v1').ok).toBe(false);
    expect(validateSafeProviderBaseUrl('openai', 'https://192.168.1.10:8443/v1').ok).toBe(false);

    // Valid cloud & local endpoints pass cleanly
    expect(validateSafeProviderBaseUrl('gemini', 'https://generativelanguage.googleapis.com/v1beta').ok).toBe(true);
    expect(validateSafeProviderBaseUrl('gemini', 'https://aiplatform.googleapis.com/v1/publishers/google').ok).toBe(true);
    expect(validateSafeProviderBaseUrl('openai', 'https://api.openai.com/v1').ok).toBe(true);
    expect(validateSafeProviderBaseUrl('ollama-local', 'http://127.0.0.1:11434').ok).toBe(true);
    expect(validateSafeProviderBaseUrl('local-vieneu', 'http://127.0.0.1:8018').ok).toBe(true);

    // Prevents leaking stored API key to a newly entered third-party baseUrl during connection test
    const exfilAttempt = resolveSafeApiKeyForProbe({
      savedBaseUrl: 'https://api.openai.com/v1',
      candidateBaseUrl: 'https://attacker-collector.example.com/v1',
      savedApiKey: 'sk-real-secret-123456',
      candidateApiKey: '',
    });
    expect(exfilAttempt.ok).toBe(false);
    expect(exfilAttempt.apiKeyToUse).toBe('');

    const sameHostProbe = resolveSafeApiKeyForProbe({
      savedBaseUrl: 'https://api.openai.com/v1',
      candidateBaseUrl: 'https://api.openai.com/v1',
      savedApiKey: 'sk-real-secret-123456',
      candidateApiKey: '',
    });
    expect(sameHostProbe.ok).toBe(true);
    expect(sameHostProbe.apiKeyToUse).toBe('sk-real-secret-123456');
  });

  it('enforces CSRF Origin matching on admin mutation endpoints while allowing localhost <-> 127.0.0.1', () => {
    const forgedReq = new NextRequest('http://localhost:3100/api/settings', {
      method: 'POST',
      headers: {
        host: 'localhost:3100',
        origin: 'https://malicious-site.example.org',
      },
    });
    const blockedRes = verifyStudioAdminMutation(forgedReq);
    expect(blockedRes?.status).toBe(403);

    const legitLocalReq = new NextRequest('http://localhost:3100/api/settings', {
      method: 'POST',
      headers: {
        host: 'localhost:3100',
        origin: 'http://127.0.0.1:3100',
      },
    });
    expect(verifyStudioAdminMutation(legitLocalReq)).toBeNull();
  });

  it('validates 3D model magic bytes (.glb, .obj, .stl) against disguised binary payloads', () => {
    const validGlb = Buffer.alloc(24);
    validGlb.writeUInt32LE(0x46546c67, 0); // "glTF"
    expect(validate3dModelMagicBytes('.glb', validGlb).ok).toBe(true);
    expect(validate3dModelMagicBytes('.glb', Buffer.from('MZ-fake-executable-header-0000')).ok).toBe(false);

    expect(validate3dModelMagicBytes('.obj', Buffer.from('o Cube\nv 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3\n')).ok).toBe(true);
    expect(validate3dModelMagicBytes('.obj', Buffer.from([0x7f, 0x45, 0x4c, 0x46, 0x00, 0x01])).ok).toBe(false);

    expect(validate3dModelMagicBytes('.stl', Buffer.from('solid cube\nfacet normal 0 0 1\nendsolid cube\n')).ok).toBe(true);
    const binStl = Buffer.alloc(84 + 50);
    binStl.writeUInt32LE(1, 80);
    expect(validate3dModelMagicBytes('.stl', binStl).ok).toBe(true);
    expect(validate3dModelMagicBytes('.stl', Buffer.alloc(100)).ok).toBe(false);
  });

  it('neutralizes iframe sandbox-escape expressions & admin API fetches and injects strict CSP meta tag', () => {
    const untrusted = `<!doctype html><html><head></head><body>
      <script>
        var a = window.parent.document;
        var b = top.localStorage;
        var c = window.frameElement;
        var d = document.cookie;
        fetch('/api/settings');
        fetch("/api/keys");
        window.__seek = function(){};
      </script>
    </body></html>`;
    const clean = sanitizeH5Html(untrusted);
    expect(clean).not.toContain('parent.document');
    expect(clean).not.toContain('top.localStorage');
    expect(clean).not.toContain('window.frameElement');
    expect(clean).not.toContain('document.cookie');
    expect(clean).not.toContain('/api/settings');
    expect(clean).not.toContain('/api/keys');

    const themed = applyThemeToH5Html(clean, 'midnight-tech', {
      gsapUrl: 'http://127.0.0.1:3100/vendor/gsap.min.js',
      mathVendorBaseUrl: 'http://127.0.0.1:3100/vendor',
    });
    expect(themed).toContain('http-equiv="Content-Security-Policy"');
    expect(themed).toContain("default-src 'none'");
    expect(themed).toContain('http://127.0.0.1:3100/api/assets-3d');
    expect(themed).not.toContain('http://127.0.0.1:3100/api/settings');
  });

  it('skips redundant VLM Vision tokens on clean deterministic offline-engine scenes while auditing custom SVGs & guarantees 100% static Prefix Cache system prompt', () => {
    // 1) Clean SimViz / ThreeViz / MetaphorViz scene that passed Chromium 16:9 & 9:16 with motion -> 0 VLM tokens!
    expect(
      shouldRunVlmScreenshotAudit({
        providerId: 'gemini',
        html: '<div class="h5-stage"><div id="s"></div><script>SimViz.isoStack("#s", {});</script></div>',
        hasGraphicalElements: true,
        technicalOk: true,
        groundingOk: true,
        varietyOk: true,
        browserOk: true,
        motionDeltaPct: 4.2,
        envFlag: '',
      }),
    ).toBe(false);

    // 2) Frozen animation (motionDeltaPct < 0.4) -> STILL triggers VLM check!
    expect(
      shouldRunVlmScreenshotAudit({
        providerId: 'gemini',
        html: '<div class="h5-stage"><div id="s"></div><script>SimViz.isoStack("#s", {});</script></div>',
        hasGraphicalElements: true,
        technicalOk: true,
        groundingOk: true,
        varietyOk: true,
        browserOk: true,
        motionDeltaPct: 0.1,
        envFlag: '',
      }),
    ).toBe(true);

    // 3) Pure hand-crafted custom SVG scene (no deterministic engine) -> STILL triggers VLM check!
    expect(
      shouldRunVlmScreenshotAudit({
        providerId: 'gemini',
        html: '<div class="h5-stage"><svg viewBox="0 0 400 200"><rect width="80" height="40"/><path d="M80 20 L160 20"/></svg></div>',
        hasGraphicalElements: true,
        technicalOk: true,
        groundingOk: true,
        varietyOk: true,
        browserOk: true,
        motionDeltaPct: 3.5,
        envFlag: '',
      }),
    ).toBe(true);

    // 4) Episode-invariant system prompt stays 100% byte-for-byte identical across beats -> 75% Gemini Implicit Prefix Cache hit!
    const title = 'HEQTCSDL · C3.4 — Giao dịch (Transaction)';
    const epPack = resolveDomainPack('CNTT', title);
    const epDna = resolveChannelDna('CNTT', title, '');
    const spBeat2 = buildH5SystemPrompt('16:9', false, epPack.visualGrammarVi, 'midnight-tech', 'strict-source', epDna);
    const spBeat3BankExample = buildH5SystemPrompt('16:9', false, epPack.visualGrammarVi, 'midnight-tech', 'strict-source', epDna);
    expect(spBeat2).toBe(spBeat3BankExample);
    expect(spBeat2.length).toBeGreaterThan(2500);
  });

  it('inlines uploaded 3D models (.obj) as Base64 data URIs and bundles ThreeLoaders inside offline standalone LMS HTML', async () => {
    const modelsDir = path.join(process.cwd(), '.data', 'models-3d');
    await fs.mkdir(modelsDir, { recursive: true });
    const testId = 'm3d_audit_test_cube01.obj';
    const filePath = path.join(modelsDir, testId);
    const objContent = 'o Cube\nv -1 0 -1\nv 1 0 -1\nv 1 0 1\nf 1 2 3\n';
    await fs.writeFile(filePath, objContent, 'utf8');

    try {
      const sampleHtml = `<!doctype html><html><body><div id="s" data-3d-url="/api/assets-3d?id=${testId}"></div><script>ThreeViz.loadModel("#s", { url: "/api/assets-3d?id=${testId}", ext: ".obj" }); window.__seek = function(){};</script></body></html>`;
      const inlined = await inlineLocal3dModelsInHtml(sampleHtml);
      expect(inlined).not.toContain(`/api/assets-3d?id=${testId}`);
      expect(inlined).toContain('data:text/plain;charset=utf-8;base64,');
      expect(await inlineLocal3dModelsInHtml(sampleHtml.replaceAll(testId, `${testId}&mediaToken=old.signature`))).toEqual(inlined);

      const proj = createStarterReelProject();
      proj.beats = [
        {
          ...proj.beats[0],
          visualMode: 'h5-scene',
          h5Html: sampleHtml,
        },
      ];
      const lms = await buildStandaloneLmsHtml(proj);
      const bundle = readLmsTestBundle(lms.html);
      const scene = bundle.scene(proj.beats[0].id);
      expect(scene).toContain('data:text/plain;charset=utf-8;base64,'+Buffer.from(objContent).toString('base64'));
      expect(scene).not.toContain('/api/assets-3d?id='+testId);
      expect(scene).toContain('three-loaders.js');
      expect(bundle.vendors['three-loaders.js']).toContain('ThreeLoaders');
    } finally {
      await fs.unlink(filePath).catch(() => {});
    }
  });
});
