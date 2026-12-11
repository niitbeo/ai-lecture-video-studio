'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Globe,
  KeyRound,
  Layers,
  Play,
  Pause,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  SkipForward,
  Terminal,
  Trash2,
  Webhook,
} from 'lucide-react';
import { PUBLIC_API_ENDPOINTS, type PublicApiEndpointDoc } from '@/core/openapi-spec';
import type { ApiKeyScope, EmbedSecurityPolicy, PublicApiKeyInfo } from '@/server/public-api-auth';

export interface DocsProjectSummary {
  id: string;
  title: string;
  domain: string;
  aspectRatio: '16:9' | '9:16';
  beatCount: number;
  audioReadyCount: number;
  durationMs: number;
}

interface ApiDocsPortalProps {
  initialProjects: DocsProjectSummary[];
  initialKeys: PublicApiKeyInfo[];
  initialEmbedPolicy: EmbedSecurityPolicy;
}

type DocsTab = 'embed' | 'reference' | 'keys' | 'webhooks';
type CodeLang = 'curl' | 'js' | 'ts' | 'python' | 'php';

function buildCodeSnippet(
  ep: PublicApiEndpointDoc,
  lang: CodeLang,
  baseUrl: string,
  sampleProjectId: string,
  apiKeyPlaceholder: string,
): string {
  const resolvedPath = ep.path
    .replace('{id}', sampleProjectId || 'proj_8867c8061d')
    .replace('{jobId}', 'job_example_123');
  const qs =
    ep.id === 'oembed'
      ? `?url=${encodeURIComponent(`${baseUrl}/embed/${sampleProjectId || 'proj_8867c8061d'}`)}`
      : ep.id === 'export-subtitles'
        ? '?format=vtt&lang=vi'
        : ep.id === 'get-embed-code'
          ? '?ratio=16:9&sub=vi'
          : '';
  const url = `${baseUrl}${resolvedPath}${qs}`;
  const needsAuth = ep.scope !== 'public';
  const bodyJson = ep.requestBodyExample ? JSON.stringify(ep.requestBodyExample, null, 2) : null;

  if (lang === 'curl') {
    const lines = [`curl -X ${ep.method} "${url}"`];
    if (needsAuth) lines.push(`  -H "Authorization: Bearer ${apiKeyPlaceholder}"`);
    if (bodyJson) {
      lines.push(`  -H "Content-Type: application/json"`);
      lines.push(`  -d '${JSON.stringify(ep.requestBodyExample)}'`);
    }
    return lines.join(' \\\n');
  }

  if (lang === 'js' || lang === 'ts') {
    const headers: Record<string, string> = {};
    if (needsAuth) headers.Authorization = `Bearer ${apiKeyPlaceholder}`;
    if (bodyJson) headers['Content-Type'] = 'application/json';
    const isText = ep.responseContentType && !ep.responseContentType.includes('json');
    return `${lang === 'ts' ? '// TypeScript / Next.js / React\n' : ''}const res = await fetch('${url}', {
  method: '${ep.method}',${
      Object.keys(headers).length > 0
        ? `\n  headers: ${JSON.stringify(headers, null, 4).replace(/\n/g, '\n  ')},`
        : ''
    }${bodyJson ? `\n  body: JSON.stringify(${bodyJson.replace(/\n/g, '\n  ')}),` : ''}
});
const data = await res.${isText ? 'text()' : 'json()'};
console.log(data);`;
  }

  if (lang === 'python') {
    const isText = ep.responseContentType && !ep.responseContentType.includes('json');
    return `import requests

url = "${url}"
headers = ${needsAuth ? `{"Authorization": "Bearer ${apiKeyPlaceholder}"}` : '{}'}
${bodyJson ? `payload = ${bodyJson}\nres = requests.${ep.method.toLowerCase()}(url, headers=headers, json=payload)` : `res = requests.${ep.method.toLowerCase()}(url, headers=headers)`}
print(res.status_code, res.${isText ? 'text[:400]' : 'json()'})`;
  }

  // PHP
  return `<?php
$ch = curl_init("${url}");
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
curl_setopt($ch, CURLOPT_CUSTOMREQUEST, "${ep.method}");
curl_setopt($ch, CURLOPT_HTTPHEADER, [
  ${needsAuth ? `"Authorization: Bearer ${apiKeyPlaceholder}",` : ''}
  ${bodyJson ? `"Content-Type: application/json"` : ''}
]);
${bodyJson ? `curl_setopt($ch, CURLOPT_POSTFIELDS, '${JSON.stringify(ep.requestBodyExample)}');\n` : ''}$response = curl_exec($ch);
curl_close($ch);
echo $response;`;
}

export default function ApiDocsPortal({
  initialProjects,
  initialKeys,
  initialEmbedPolicy,
}: ApiDocsPortalProps) {
  const [activeTab, setActiveTab] = useState<DocsTab>('embed');
  const [baseUrl, setBaseUrl] = useState('http://localhost:3100');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Embed sandbox state
  const [selectedProjectId, setSelectedProjectId] = useState(
    initialProjects[0]?.id ?? 'proj_8867c8061d',
  );
  const [embedRatio, setEmbedRatio] = useState<'16:9' | '9:16'>('16:9');
  const [embedSub, setEmbedSub] = useState<'vi' | 'en' | 'ja' | 'bilingual' | 'off'>('vi');
  const [embedControls, setEmbedControls] = useState(true);
  const [embedBrand, setEmbedBrand] = useState(true);
  const [embedSnippetTab, setEmbedSnippetTab] = useState<'iframe' | 'sdk' | 'react' | 'oembed'>('iframe');
  const [eventLogs, setEventLogs] = useState<Array<{ ts: string; type: string; payload: string }>>([]);
  const previewIframeRef = useRef<HTMLIFrameElement | null>(null);

  // API Reference & Playground state
  const [selectedEndpointId, setSelectedEndpointId] = useState(PUBLIC_API_ENDPOINTS[0].id);
  const [codeLang, setCodeLang] = useState<CodeLang>('curl');
  const [playgroundKey, setPlaygroundKey] = useState('');
  const [playgroundPathId, setPlaygroundPathId] = useState(initialProjects[0]?.id ?? 'proj_8867c8061d');
  const [playgroundQuery, setPlaygroundQuery] = useState('');
  const [playgroundBody, setPlaygroundBody] = useState('');
  const [playgroundLoading, setPlaygroundLoading] = useState(false);
  const [playgroundRes, setPlaygroundRes] = useState<{
    status: number;
    durationMs: number;
    contentType: string;
    body: string;
  } | null>(null);

  // Keys & Embed Policy state
  const [keys, setKeys] = useState<PublicApiKeyInfo[]>(initialKeys);
  const [embedPolicy, setEmbedPolicy] = useState<EmbedSecurityPolicy>(initialEmbedPolicy);
  const [newKeyName, setNewKeyName] = useState('LMS / Website Đối Tác');
  const [newKeyOrigins, setNewKeyOrigins] = useState('*');
  const [newKeyRpm, setNewKeyRpm] = useState(60);
  const [newKeyScopes, setNewKeyScopes] = useState<ApiKeyScope[]>(['read', 'embed', 'export', 'generate']);
  const [creatingKey, setCreatingKey] = useState(false);
  const [justCreatedRawKey, setJustCreatedRawKey] = useState<string | null>(null);
  const [policySaving, setPolicySaving] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setBaseUrl(window.location.origin);
    }
  }, []);

  // Listen to live postMessage events from our preview embed iframe!
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.source !== previewIframeRef.current?.contentWindow) return;
      const msg = e.data;
      if (!msg || msg.source !== 'alv-embed') return;
      const now = new Date();
      const ts = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
      const { source: _s, type, ...rest } = msg;
      void _s;
      setEventLogs((prev) => [{ ts, type, payload: JSON.stringify(rest) }, ...prev].slice(0, 24));
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, []);

  const selectedEndpoint = useMemo(
    () => PUBLIC_API_ENDPOINTS.find((e) => e.id === selectedEndpointId) ?? PUBLIC_API_ENDPOINTS[0],
    [selectedEndpointId],
  );

  // Sync playground body/query defaults when endpoint changes
  useEffect(() => {
    setPlaygroundRes(null);
    if (selectedEndpoint.requestBodyExample) {
      setPlaygroundBody(JSON.stringify(selectedEndpoint.requestBodyExample, null, 2));
    } else {
      setPlaygroundBody('');
    }
    if (selectedEndpoint.id === 'oembed') {
      setPlaygroundQuery(`url=${encodeURIComponent(`${baseUrl}/embed/${playgroundPathId}`)}`);
    } else if (selectedEndpoint.id === 'export-subtitles') {
      setPlaygroundQuery('format=vtt&lang=vi');
    } else if (selectedEndpoint.id === 'get-embed-code') {
      setPlaygroundQuery('ratio=16:9&sub=vi');
    } else if (selectedEndpoint.id === 'list-projects') {
      setPlaygroundQuery('limit=10');
    } else {
      setPlaygroundQuery('');
    }
  }, [selectedEndpoint, baseUrl, playgroundPathId]);

  const copyText = useCallback(async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1800);
    } catch {
      // Fallback ignored
    }
  }, []);

  const embedUrl = useMemo(() => {
    const qs = new URLSearchParams({
      ratio: embedRatio,
      sub: embedSub,
      controls: embedControls ? '1' : '0',
      brand: embedBrand ? '1' : '0',
    });
    return `${baseUrl}/embed/${selectedProjectId}?${qs.toString()}`;
  }, [baseUrl, selectedProjectId, embedRatio, embedSub, embedControls, embedBrand]);

  const embedSnippets = useMemo(() => {
    const aspect = embedRatio === '9:16' ? '9/16' : '16/9';
    const maxW = embedRatio === '9:16' ? '400px' : '100%';
    return {
      iframe: `<iframe
  src="${embedUrl}"
  title="AI Lecture Video Player"
  style="width:100%;max-width:${maxW};aspect-ratio:${aspect};border:0;border-radius:14px;overflow:hidden;background:#070c18;"
  allow="autoplay; fullscreen; picture-in-picture"
  allowfullscreen
></iframe>`,
      sdk: `<!-- Cách 1: Dán trực tiếp vào HTML / WordPress / Moodle -->
<div
  data-alv-project="${selectedProjectId}"
  data-ratio="${embedRatio}"
  data-sub="${embedSub}"
  data-controls="${embedControls ? '1' : '0'}"
></div>
<script src="${baseUrl}/sdk/lecture-embed.js" async></script>

<!-- Cách 2: Khởi tạo bằng JS để chấm tiến độ học viên trên LMS -->
<script>
  const player = window.ALVEmbed.mount('#lesson-container', {
    projectId: '${selectedProjectId}',
    ratio: '${embedRatio}',
    sub: '${embedSub}',
    onBeatChange: (e) => console.log('Đang học cảnh:', e.beatIndex + 1, e.title),
    onProgress: (e) => console.log('Tiến độ:', e.percent + '%'),
    onEnded: () => console.log('Học viên đã hoàn thành 100% bài giảng!'),
  });
</script>`,
      react: `import { useEffect, useRef } from 'react';

export function EmbeddedLecture() {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.data?.source !== 'alv-embed') return;
      if (e.data.type === 'alv:progress') {
        console.log('Tiến độ:', e.data.percent, '%');
      }
      if (e.data.type === 'alv:ended') {
        console.log('Hoàn thành bài giảng:', e.data.projectId);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  return (
    <iframe
      ref={iframeRef}
      src="${embedUrl}"
      style={{ width: '100%', maxWidth: '${maxW}', aspectRatio: '${aspect}', border: 0, borderRadius: 14 }}
      allow="autoplay; fullscreen; picture-in-picture"
      allowFullScreen
    />
  );
}`,
      oembed: `GET ${baseUrl}/api/v1/oembed?url=${encodeURIComponent(embedUrl)}`,
    };
  }, [embedUrl, embedRatio, embedSub, embedControls, selectedProjectId, baseUrl]);

  const sendEmbedCommand = (type: string, extra?: Record<string, unknown>) => {
    previewIframeRef.current?.contentWindow?.postMessage({ type, ...(extra ?? {}) }, '*');
  };

  const handleRunPlayground = async () => {
    setPlaygroundLoading(true);
    const t0 = performance.now();
    try {
      const resolvedPath = selectedEndpoint.path
        .replace('{id}', encodeURIComponent(playgroundPathId.trim() || 'proj_8867c8061d'))
        .replace('{jobId}', encodeURIComponent(playgroundPathId.trim() || 'job_demo'));
      const fullUrl = `${baseUrl}${resolvedPath}${playgroundQuery.trim() ? `?${playgroundQuery.trim().replace(/^\?/, '')}` : ''}`;
      const headers: Record<string, string> = {};
      if (playgroundKey.trim()) {
        headers.Authorization = `Bearer ${playgroundKey.trim()}`;
      }
      if (selectedEndpoint.method !== 'GET' && playgroundBody.trim()) {
        headers['Content-Type'] = 'application/json';
      }
      const res = await fetch(fullUrl, {
        method: selectedEndpoint.method,
        headers,
        body: selectedEndpoint.method !== 'GET' && playgroundBody.trim() ? playgroundBody : undefined,
      });
      const ct = res.headers.get('content-type') || '';
      const rawText = await res.text();
      let formatted = rawText;
      if (ct.includes('json')) {
        try {
          formatted = JSON.stringify(JSON.parse(rawText), null, 2);
        } catch {
          // keep raw
        }
      } else if (rawText.length > 4000) {
        formatted = `${rawText.slice(0, 4000)}\n\n... [Đã cắt bớt, tổng ${rawText.length.toLocaleString()} ký tự]`;
      }
      setPlaygroundRes({
        status: res.status,
        durationMs: Math.round(performance.now() - t0),
        contentType: ct,
        body: formatted,
      });
    } catch (err) {
      setPlaygroundRes({
        status: 0,
        durationMs: Math.round(performance.now() - t0),
        contentType: 'text/plain',
        body: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setPlaygroundLoading(false);
    }
  };

  const handleCreateApiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyName.trim()) return;
    setCreatingKey(true);
    try {
      const origins = newKeyOrigins
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await fetch('/api/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newKeyName.trim(),
          scopes: newKeyScopes,
          allowedOrigins: origins.length > 0 ? origins : ['*'],
          rateLimitRpm: newKeyRpm,
        }),
      });
      const data = (await res.json()) as { key?: PublicApiKeyInfo; rawKey?: string };
      if (data.key && data.rawKey) {
        setKeys((prev) => [data.key!, ...prev]);
        setJustCreatedRawKey(data.rawKey);
        setPlaygroundKey(data.rawKey);
        setNewKeyName('');
      }
    } finally {
      setCreatingKey(false);
    }
  };

  const handleRevokeKey = async (id: string, hard = false) => {
    const res = await fetch(`/api/keys?id=${encodeURIComponent(id)}${hard ? '&hard=1' : ''}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      const data = (await res.json()) as { keys?: PublicApiKeyInfo[] };
      if (data.keys) setKeys(data.keys);
    }
  };

  const handleToggleEmbedPublic = async (publicByLink: boolean) => {
    setPolicySaving(true);
    try {
      const res = await fetch('/api/keys', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ embedPolicy: { publicByLink } }),
      });
      const data = (await res.json()) as { embedPolicy?: EmbedSecurityPolicy };
      if (data.embedPolicy) setEmbedPolicy(data.embedPolicy);
    } finally {
      setPolicySaving(false);
    }
  };

  const toggleScope = (scope: ApiKeyScope) => {
    setNewKeyScopes((prev) =>
      prev.includes(scope)
        ? prev.length > 1
          ? prev.filter((s) => s !== scope)
          : prev
        : [...prev, scope],
    );
  };

  const groupedEndpoints = useMemo(() => {
    const groups: Record<string, PublicApiEndpointDoc[]> = {};
    for (const ep of PUBLIC_API_ENDPOINTS) {
      if (!groups[ep.tag]) groups[ep.tag] = [];
      groups[ep.tag].push(ep);
    }
    return groups;
  }, []);

  const methodBadgeColor = (m: string) => {
    if (m === 'GET') return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
    if (m === 'POST') return 'bg-sky-500/15 text-sky-300 border-sky-500/30';
    if (m === 'PATCH') return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
    return 'bg-rose-500/15 text-rose-300 border-rose-500/30';
  };

  return (
    <div className="min-h-screen bg-[#080d1a] text-slate-100 flex flex-col">
      {/* Sticky Top Developer Portal Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#0b1222]/95 backdrop-blur px-5 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <a
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-800/70 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700/80"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Về Studio</span>
          </a>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-sky-500/15 border border-sky-400/30 text-sky-300">
              <Code2 className="w-4 h-4" />
            </span>
            <div>
              <div className="text-sm font-bold tracking-tight text-white">
                AI Lecture Video Studio · API & Embed Docs
              </div>
              <div className="text-[11px] text-slate-400 font-mono">
                Base URL: <span className="text-sky-300">{baseUrl}</span> · OpenAPI 3.1.0
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <a
            href="/api/v1/openapi.json"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-sky-500/50 hover:text-sky-200"
          >
            <Download className="w-3.5 h-3.5" />
            <span>OpenAPI 3.1 (.json)</span>
          </a>
          <button
            type="button"
            onClick={() => setActiveTab('keys')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 px-3 py-1.5 text-xs font-bold text-white"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Tạo API Key ({keys.filter((k) => !k.revokedAt).length})</span>
          </button>
        </div>
      </header>

      {/* Main 2-column Layout */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-6">
        {/* Left Sidebar */}
        <aside className="space-y-2 lg:sticky lg:top-20 lg:self-start">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 px-3 mb-1">
            Tích hợp & Tài liệu
          </div>
          {[
            { id: 'embed' as const, label: '1. Nhúng Website & SDK', icon: Globe, badge: 'Live' },
            { id: 'reference' as const, label: '2. REST API v1 & Test', icon: Terminal, badge: `${PUBLIC_API_ENDPOINTS.length}` },
            { id: 'keys' as const, label: '3. API Keys & CORS', icon: KeyRound, badge: `${keys.filter((k) => !k.revokedAt).length}` },
            { id: 'webhooks' as const, label: '4. Webhook & LMS Events', icon: Webhook, badge: 'HMAC' },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-left text-xs font-semibold transition border ${
                  active
                    ? 'bg-sky-500/15 text-sky-200 border-sky-500/40 shadow-sm'
                    : 'bg-slate-900/50 text-slate-300 border-slate-800/80 hover:bg-slate-800/60'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 shrink-0">
                  {item.badge}
                </span>
              </button>
            );
          })}

          {activeTab === 'reference' && (
            <div className="pt-4 space-y-3">
              {Object.entries(groupedEndpoints).map(([tag, eps]) => (
                <div key={tag}>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 px-3 mb-1">
                    {tag}
                  </div>
                  <div className="space-y-1">
                    {eps.map((ep) => (
                      <button
                        key={ep.id}
                        type="button"
                        onClick={() => setSelectedEndpointId(ep.id)}
                        className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left text-[11px] transition ${
                          selectedEndpointId === ep.id
                            ? 'bg-slate-800 text-white font-semibold'
                            : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                        }`}
                      >
                        <span
                          className={`text-[9px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${methodBadgeColor(ep.method)}`}
                        >
                          {ep.method}
                        </span>
                        <span className="truncate font-mono">{ep.path.replace('/api/v1', '')}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </aside>

        {/* Main Content Area */}
        <main className="min-w-0 space-y-6">
          {/* TAB 1: EMBED QUICKSTART & LIVE PREVIEW */}
          {activeTab === 'embed' && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-slate-800 bg-[#0d1526] p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h1 className="text-lg font-bold text-white">
                      Nhúng bài giảng tương tác vào bất kỳ Website / LMS nào
                    </h1>
                    <p className="text-xs text-slate-400 mt-1">
                      Chọn một bài giảng từ kho, tùy chỉnh khung hình & phụ đề, sao chép mã <code>&lt;iframe&gt;</code> hoặc JS SDK và kiểm tra tương tác trực tiếp ngay bên dưới.
                    </p>
                  </div>
                  <a
                    href={embedUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Mở trang /embed riêng</span>
                  </a>
                </div>

                {/* Config Controls */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-1">
                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Chọn bài giảng để nhúng
                    </label>
                    <select
                      value={selectedProjectId}
                      onChange={(e) => setSelectedProjectId(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                    >
                      {initialProjects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title} ({p.beatCount} cảnh · {p.audioReadyCount}/{p.beatCount} audio)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Tỷ lệ khung hình
                    </label>
                    <select
                      value={embedRatio}
                      onChange={(e) => setEmbedRatio(e.target.value as '16:9' | '9:16')}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                    >
                      <option value="16:9">16:9 Ngang (LMS / Web)</option>
                      <option value="9:16">9:16 Dọc (Mobile / Shorts)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Phụ đề mặc định
                    </label>
                    <select
                      value={embedSub}
                      onChange={(e) =>
                        setEmbedSub(e.target.value as 'vi' | 'en' | 'ja' | 'bilingual' | 'off')
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                    >
                      <option value="vi">Tiếng Việt (vi)</option>
                      <option value="bilingual">Song ngữ Anh–Việt</option>
                      <option value="en">Tiếng Anh (en)</option>
                      <option value="ja">Tiếng Nhật (ja)</option>
                      <option value="off">Ẩn phụ đề (off)</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={embedControls}
                      onChange={(e) => setEmbedControls(e.target.checked)}
                    />
                    <span>Hiện thanh điều khiển (controls=1)</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={embedBrand}
                      onChange={(e) => setEmbedBrand(e.target.checked)}
                    />
                    <span>Hiện thanh tiêu đề & Mục lục (brand=1)</span>
                  </label>
                </div>

                {/* Live Embedded Preview + postMessage Host Remote Control */}
                <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-4 pt-2">
                  <div className="rounded-xl border border-slate-800 bg-[#050912] p-3 flex flex-col items-center justify-center">
                    <iframe
                      ref={previewIframeRef}
                      key={embedUrl}
                      src={embedUrl}
                      title="Live Embed Preview"
                      allow="autoplay; fullscreen; picture-in-picture"
                      allowFullScreen
                      style={{
                        width: '100%',
                        maxWidth: embedRatio === '9:16' ? 320 : '100%',
                        aspectRatio: embedRatio === '9:16' ? '9 / 16' : '16 / 9',
                        border: 0,
                        borderRadius: 12,
                        background: '#070c18',
                      }}
                    />
                  </div>

                  {/* Host postMessage Inspector */}
                  <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 flex flex-col gap-3">
                    <div>
                      <div className="text-xs font-bold text-sky-300 flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5" />
                        <span>Điều khiển từ Web cha (postMessage)</span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Thử gửi lệnh từ website nhúng vào iframe bên trái:
                      </p>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        <button
                          type="button"
                          onClick={() => sendEmbedCommand('alv:play')}
                          className="inline-flex items-center gap-1 rounded-lg bg-sky-600 hover:bg-sky-500 px-2.5 py-1 text-[11px] font-semibold text-white"
                        >
                          <Play className="w-3 h-3" /> Play
                        </button>
                        <button
                          type="button"
                          onClick={() => sendEmbedCommand('alv:pause')}
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-[11px] font-semibold text-slate-200"
                        >
                          <Pause className="w-3 h-3" /> Pause
                        </button>
                        <button
                          type="button"
                          onClick={() => sendEmbedCommand('alv:goToBeat', { index: 2 })}
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-[11px] font-semibold text-slate-200"
                        >
                          <SkipForward className="w-3 h-3" /> Cảnh #3
                        </button>
                      </div>
                    </div>

                    <div className="flex-1 min-h-[180px] flex flex-col">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400 mb-1">
                        <span>Live Events từ Player</span>
                        <button
                          type="button"
                          onClick={() => setEventLogs([])}
                          className="text-[10px] text-slate-500 hover:text-slate-300"
                        >
                          Xóa log
                        </button>
                      </div>
                      <div className="flex-1 max-h-[260px] overflow-y-auto rounded-lg bg-[#04070f] border border-slate-800/90 p-2 font-mono text-[10.5px] space-y-1.5">
                        {eventLogs.length === 0 ? (
                          <div className="text-slate-500">
                            Đang chờ sự kiện (<code>alv:ready</code>, <code>alv:play</code>, <code>alv:beatChange</code>, <code>alv:progress</code>)...
                          </div>
                        ) : (
                          eventLogs.map((ev, idx) => (
                            <div key={idx} className="border-b border-slate-800/70 pb-1">
                              <span className="text-slate-500">[{ev.ts}]</span>{' '}
                              <span className="text-emerald-400 font-bold">{ev.type}</span>
                              <div className="text-slate-300 break-all">{ev.payload}</div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Copyable Embed Snippets */}
              <div className="rounded-2xl border border-slate-800 bg-[#0d1526] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {(
                      [
                        ['iframe', 'HTML <iframe>'],
                        ['sdk', 'JS Embed SDK'],
                        ['react', 'React / Next.js'],
                        ['oembed', 'oEmbed (WordPress)'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setEmbedSnippetTab(id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                          embedSnippetTab === id
                            ? 'bg-sky-500/20 text-sky-200 border border-sky-500/40'
                            : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-slate-200'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyText(`embed-${embedSnippetTab}`, embedSnippets[embedSnippetTab])}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                  >
                    {copiedId === `embed-${embedSnippetTab}` ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Đã sao chép</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Sao chép mã</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className="rounded-xl bg-[#050912] border border-slate-800 p-4 text-xs text-sky-100 overflow-x-auto font-mono leading-relaxed">
                  {embedSnippets[embedSnippetTab]}
                </pre>
              </div>
            </div>
          )}

          {/* TAB 2: INTERACTIVE API REFERENCE & TRY IT OUT PLAYGROUND */}
          {activeTab === 'reference' && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-slate-800 bg-[#0d1526] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span
                      className={`text-xs font-bold px-2.5 py-1 rounded-lg border ${methodBadgeColor(selectedEndpoint.method)}`}
                    >
                      {selectedEndpoint.method}
                    </span>
                    <code className="text-sm font-bold text-white font-mono">
                      {selectedEndpoint.path}
                    </code>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                      Scope: {selectedEndpoint.scope}
                    </span>
                  </div>
                </div>

                <div>
                  <h2 className="text-base font-bold text-white">{selectedEndpoint.summaryVi}</h2>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    {selectedEndpoint.descriptionVi}
                  </p>
                </div>

                {/* Parameters Table */}
                {((selectedEndpoint.pathParams && selectedEndpoint.pathParams.length > 0) ||
                  (selectedEndpoint.queryParams && selectedEndpoint.queryParams.length > 0)) && (
                  <div className="rounded-xl border border-slate-800 overflow-hidden">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-900/90 text-slate-400">
                        <tr>
                          <th className="px-3 py-2">Tham số</th>
                          <th className="px-3 py-2">Vị trí</th>
                          <th className="px-3 py-2">Kiểu</th>
                          <th className="px-3 py-2">Mô tả</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/80">
                        {(selectedEndpoint.pathParams ?? []).map((p) => (
                          <tr key={`p-${p.name}`}>
                            <td className="px-3 py-2 font-mono text-sky-300">{p.name}</td>
                            <td className="px-3 py-2 text-amber-300">path (bắt buộc)</td>
                            <td className="px-3 py-2 font-mono text-slate-400">{p.type}</td>
                            <td className="px-3 py-2 text-slate-300">{p.descriptionVi}</td>
                          </tr>
                        ))}
                        {(selectedEndpoint.queryParams ?? []).map((q) => (
                          <tr key={`q-${q.name}`}>
                            <td className="px-3 py-2 font-mono text-sky-300">{q.name}</td>
                            <td className="px-3 py-2 text-slate-400">
                              query {q.required ? '(bắt buộc)' : q.defaultVal ? `(mặc định: ${q.defaultVal})` : ''}
                            </td>
                            <td className="px-3 py-2 font-mono text-slate-400">{q.type}</td>
                            <td className="px-3 py-2 text-slate-300">{q.descriptionVi}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Multi-language Code Example */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {(
                        [
                          ['curl', 'cURL'],
                          ['js', 'JavaScript'],
                          ['ts', 'TypeScript'],
                          ['python', 'Python'],
                          ['php', 'PHP'],
                        ] as const
                      ).map(([langId, label]) => (
                        <button
                          key={langId}
                          type="button"
                          onClick={() => setCodeLang(langId)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                            codeLang === langId
                              ? 'bg-sky-500/20 text-sky-200 border border-sky-500/40'
                              : 'bg-slate-900 text-slate-400 border border-slate-800'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void copyText(
                          `code-${selectedEndpoint.id}-${codeLang}`,
                          buildCodeSnippet(
                            selectedEndpoint,
                            codeLang,
                            baseUrl,
                            playgroundPathId,
                            playgroundKey || 'alv_live_YOUR_API_KEY',
                          ),
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-200"
                    >
                      {copiedId === `code-${selectedEndpoint.id}-${codeLang}` ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>Sao chép</span>
                    </button>
                  </div>
                  <pre className="rounded-xl bg-[#050912] border border-slate-800 p-4 text-xs text-emerald-100 overflow-x-auto font-mono leading-relaxed">
                    {buildCodeSnippet(
                      selectedEndpoint,
                      codeLang,
                      baseUrl,
                      playgroundPathId,
                      playgroundKey || 'alv_live_YOUR_API_KEY',
                    )}
                  </pre>
                </div>
              </div>

              {/* Live Try-It-Out Playground */}
              <div className="rounded-2xl border border-sky-500/30 bg-[#0d1526] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <Send className="w-4 h-4 text-sky-400" />
                      <span>Thử gọi API trực tiếp (Live Playground)</span>
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Chạy thật vào server <code>{baseUrl}</code> để xem HTTP Status & JSON trả về.
                    </p>
                  </div>
                  {selectedEndpoint.scope !== 'public' && !playgroundKey && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('keys')}
                      className="text-xs font-semibold text-amber-300 underline"
                    >
                      Chưa có API Key? Bấm tạo ngay →
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Bearer API Key {selectedEndpoint.scope === 'public' ? '(không bắt buộc)' : '(bắt buộc)'}
                    </label>
                    <input
                      type="text"
                      value={playgroundKey}
                      onChange={(e) => setPlaygroundKey(e.target.value)}
                      placeholder="alv_live_..."
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-mono text-white"
                    />
                  </div>
                  {(selectedEndpoint.path.includes('{id}') || selectedEndpoint.path.includes('{jobId}')) && (
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                        {selectedEndpoint.path.includes('{jobId}') ? 'jobId' : 'projectId'}
                      </label>
                      <input
                        type="text"
                        value={playgroundPathId}
                        onChange={(e) => setPlaygroundPathId(e.target.value)}
                        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-mono text-white"
                      />
                    </div>
                  )}
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Query String (tùy chọn)
                    </label>
                    <input
                      type="text"
                      value={playgroundQuery}
                      onChange={(e) => setPlaygroundQuery(e.target.value)}
                      placeholder="limit=10"
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-mono text-white"
                    />
                  </div>
                </div>

                {selectedEndpoint.method !== 'GET' && (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Request Body (JSON)
                    </label>
                    <textarea
                      rows={6}
                      value={playgroundBody}
                      onChange={(e) => setPlaygroundBody(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-mono text-sky-100"
                    />
                  </div>
                )}

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void handleRunPlayground()}
                    disabled={playgroundLoading}
                    className="inline-flex items-center gap-2 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-60 px-4 py-2 text-xs font-bold text-white"
                  >
                    {playgroundLoading ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    <span>Gửi Request thật</span>
                  </button>
                  {playgroundRes && (
                    <span
                      className={`text-xs font-mono font-bold px-2.5 py-1 rounded-lg ${
                        playgroundRes.status >= 200 && playgroundRes.status < 300
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-rose-500/20 text-rose-300'
                      }`}
                    >
                      HTTP {playgroundRes.status} · {playgroundRes.durationMs}ms
                    </span>
                  )}
                </div>

                {playgroundRes && (
                  <pre className="rounded-xl bg-[#050912] border border-slate-800 p-4 text-xs text-slate-200 max-h-[380px] overflow-auto font-mono">
                    {playgroundRes.body}
                  </pre>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: API KEYS & CORS MANAGER */}
          {activeTab === 'keys' && (
            <div className="space-y-6">
              {/* Global Embed Policy */}
              <div className="rounded-2xl border border-slate-800 bg-[#0d1526] p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <h2 className="text-sm font-bold text-white">
                      Chính sách nhúng công khai theo đường dẫn (<code>/embed/[projectId]</code>)
                    </h2>
                    <p className="text-xs text-slate-400 mt-1">
                      Khi <strong>Bật</strong>, bất kỳ website/LMS nào dán link <code>/embed/[projectId]</code> đều xem được bài giảng ngay (giống YouTube Unlisted). Khi <strong>Tắt</strong>, bắt buộc phải truyền kèm <code>?apiKey=alv_live_...</code> có quyền <code>embed</code>.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={policySaving}
                  onClick={() => void handleToggleEmbedPublic(!embedPolicy.publicByLink)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold border transition ${
                    embedPolicy.publicByLink
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                      : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                  }`}
                >
                  {embedPolicy.publicByLink ? 'Đang MỞ theo link' : 'Đang KHÓA (Cần API Key)'}
                </button>
              </div>

              {/* Create New API Key Form */}
              <form
                onSubmit={(e) => void handleCreateApiKey(e)}
                className="rounded-2xl border border-slate-800 bg-[#0d1526] p-5 space-y-4"
              >
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <Plus className="w-4 h-4 text-sky-400" />
                  <span>Tạo API Key mới cho Website / LMS đối tác</span>
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Tên gợi nhớ
                    </label>
                    <input
                      type="text"
                      value={newKeyName}
                      onChange={(e) => setNewKeyName(e.target.value)}
                      placeholder="VD: Moodle Trường ĐH, Web React..."
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Domain được phép gọi CORS (cách nhau dấu phẩy)
                    </label>
                    <input
                      type="text"
                      value={newKeyOrigins}
                      onChange={(e) => setNewKeyOrigins(e.target.value)}
                      placeholder="* hoặc https://lms.truong.edu.vn"
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Giới hạn tốc độ (req/phút)
                    </label>
                    <input
                      type="number"
                      min={10}
                      max={1000}
                      value={newKeyRpm}
                      onChange={(e) => setNewKeyRpm(Number(e.target.value) || 60)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-mono text-white"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <span className="text-slate-400 font-semibold">Phân quyền (Scopes):</span>
                  {(['read', 'embed', 'export', 'generate'] as ApiKeyScope[]).map((sc) => (
                    <label
                      key={sc}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border cursor-pointer ${
                        newKeyScopes.includes(sc)
                          ? 'bg-sky-500/20 border-sky-500/40 text-sky-200'
                          : 'bg-slate-900 border-slate-800 text-slate-400'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={newKeyScopes.includes(sc)}
                        onChange={() => toggleScope(sc)}
                      />
                      <span className="font-mono">{sc}</span>
                    </label>
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={creatingKey}
                  className="inline-flex items-center gap-2 rounded-xl bg-sky-600 hover:bg-sky-500 px-4 py-2 text-xs font-bold text-white"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>{creatingKey ? 'Đang tạo...' : 'Sinh API Key mới'}</span>
                </button>

                {justCreatedRawKey && (
                  <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 space-y-2">
                    <div className="text-xs font-bold text-emerald-300">
                      Tạo API Key thành công! Hãy sao chép và lưu lại ngay (chìa khóa đầy đủ chỉ hiển thị 1 lần và đã tự điền sẵn vào Playground):
                    </div>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 rounded-lg bg-[#050912] border border-emerald-500/30 px-3 py-2 text-xs font-mono text-emerald-200 break-all">
                        {justCreatedRawKey}
                      </code>
                      <button
                        type="button"
                        onClick={() => void copyText('new-raw-key', justCreatedRawKey)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-2 text-xs font-bold text-white shrink-0"
                      >
                        {copiedId === 'new-raw-key' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>Copy</span>
                      </button>
                    </div>
                  </div>
                )}
              </form>

              {/* Existing Keys Table */}
              <div className="rounded-2xl border border-slate-800 bg-[#0d1526] overflow-hidden">
                <div className="px-5 py-3 border-b border-slate-800 flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white">Danh sách API Key đã cấp ({keys.length})</h3>
                </div>
                {keys.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">
                    Chưa có API Key nào. Hãy tạo khóa đầu tiên ở biểu mẫu phía trên để bắt đầu gọi <code>/api/v1/*</code>.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-900/80 text-slate-400">
                        <tr>
                          <th className="px-4 py-2.5">Tên & Khóa</th>
                          <th className="px-4 py-2.5">Scopes</th>
                          <th className="px-4 py-2.5">CORS Origins</th>
                          <th className="px-4 py-2.5">Lượt gọi</th>
                          <th className="px-4 py-2.5">Trạng thái</th>
                          <th className="px-4 py-2.5 text-right">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/80">
                        {keys.map((k) => (
                          <tr key={k.id}>
                            <td className="px-4 py-3">
                              <div className="font-semibold text-white">{k.name}</div>
                              <div className="font-mono text-[11px] text-slate-400">{k.keyPrefix}</div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex flex-wrap gap-1">
                                {k.scopes.map((sc) => (
                                  <span
                                    key={sc}
                                    className="px-1.5 py-0.5 rounded bg-slate-800 text-sky-300 font-mono text-[10px]"
                                  >
                                    {sc}
                                  </span>
                                ))}
                              </div>
                            </td>
                            <td className="px-4 py-3 font-mono text-[11px] text-slate-300">
                              {k.allowedOrigins.join(', ')}
                            </td>
                            <td className="px-4 py-3 font-mono text-slate-300">
                              {k.requestCount} ({k.rateLimitRpm}/phút)
                            </td>
                            <td className="px-4 py-3">
                              {k.revokedAt ? (
                                <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 text-[10px] font-bold">
                                  Đã thu hồi
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                                  Đang hoạt động
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => void handleRevokeKey(k.id, Boolean(k.revokedAt))}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 px-2.5 py-1 text-[11px] font-semibold text-rose-300"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>{k.revokedAt ? 'Xóa hẳn' : 'Thu hồi'}</span>
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: WEBHOOKS & POSTMESSAGE EVENTS */}
          {activeTab === 'webhooks' && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-slate-800 bg-[#0d1526] p-5 space-y-4">
                <h2 className="text-base font-bold text-white">
                  1. Giao thức <code>postMessage</code> hai chiều cho LMS / Tracking học viên
                </h2>
                <p className="text-xs text-slate-300">
                  Mọi sự kiện bắn ra từ <code>/embed/[projectId]</code> đều có định dạng{' '}
                  <code>{`{ source: 'alv-embed', type: 'alv:...', ... }`}</code>. Website cha có thể lắng nghe để lưu điểm danh, % hoàn thành bài giảng và điều khiển ngược lại trình phát.
                </p>

                <div className="rounded-xl border border-slate-800 overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-900/80 text-slate-400">
                      <tr>
                        <th className="px-3 py-2">Sự kiện / Lệnh</th>
                        <th className="px-3 py-2">Chiều</th>
                        <th className="px-3 py-2">Dữ liệu (Payload)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80 font-mono text-[11px]">
                      <tr>
                        <td className="px-3 py-2 text-emerald-300">alv:ready</td>
                        <td className="px-3 py-2 text-slate-400">Player → Web cha</td>
                        <td className="px-3 py-2 text-slate-300">{`{ projectId, title, totalBeats, durationMs }`}</td>
                      </tr>
                      <tr>
                        <td className="px-3 py-2 text-emerald-300">alv:beatChange</td>
                        <td className="px-3 py-2 text-slate-400">Player → Web cha</td>
                        <td className="px-3 py-2 text-slate-300">{`{ projectId, beatIndex, beatId, title, totalBeats }`}</td>
                      </tr>
                      <tr>
                        <td className="px-3 py-2 text-emerald-300">alv:progress</td>
                        <td className="px-3 py-2 text-slate-400">Player → Web cha (500ms)</td>
                        <td className="px-3 py-2 text-slate-300">{`{ projectId, currentMs, durationMs, percent, beatIndex }`}</td>
                      </tr>
                      <tr>
                        <td className="px-3 py-2 text-emerald-300">alv:ended</td>
                        <td className="px-3 py-2 text-slate-400">Player → Web cha</td>
                        <td className="px-3 py-2 text-slate-300">{`{ projectId, completed: true, durationMs }`}</td>
                      </tr>
                      <tr>
                        <td className="px-3 py-2 text-sky-300">alv:play / alv:pause</td>
                        <td className="px-3 py-2 text-slate-400">Web cha → Player</td>
                        <td className="px-3 py-2 text-slate-300">{`{ type: 'alv:play' }`}</td>
                      </tr>
                      <tr>
                        <td className="px-3 py-2 text-sky-300">alv:seek / alv:goToBeat</td>
                        <td className="px-3 py-2 text-slate-400">Web cha → Player</td>
                        <td className="px-3 py-2 text-slate-300">{`{ type: 'alv:seek', ms: 15000 } | { type: 'alv:goToBeat', index: 2 }`}</td>
                      </tr>
                      <tr>
                        <td className="px-3 py-2 text-sky-300">alv:setSubtitle / alv:setRate</td>
                        <td className="px-3 py-2 text-slate-400">Web cha → Player</td>
                        <td className="px-3 py-2 text-slate-300">{`{ type: 'alv:setSubtitle', mode: 'bilingual' } | { type: 'alv:setRate', rate: 1.25 }`}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-[#0d1526] p-5 space-y-3">
                <h2 className="text-base font-bold text-white">
                  2. Xác thực chữ ký Webhook (HMAC-SHA256)
                </h2>
                <p className="text-xs text-slate-300">
                  Khi gọi <code>POST /api/v1/lectures/generate</code> hoặc <code>POST /api/v1/projects/{'{id}'}/mp4</code> kèm <code>webhookUrl</code> & <code>webhookSecret</code>, server sẽ POST kết quả kèm header <code>X-ALV-Event</code> và <code>X-ALV-Signature: sha256=...</code>.
                </p>
                <pre className="rounded-xl bg-[#050912] border border-slate-800 p-4 text-xs text-sky-100 overflow-x-auto font-mono leading-relaxed">{`// Node.js / Express / Next.js Webhook Receiver
import crypto from 'node:crypto';

export async function POST(req: Request) {
  const rawBody = await req.text();
  const signature = req.headers.get('x-alv-signature') || '';
  const expected = 'sha256=' + crypto
    .createHmac('sha256', process.env.ALV_WEBHOOK_SECRET!)
    .update(rawBody)
    .digest('hex');

  if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
    return new Response('Invalid signature', { status: 401 });
  }

  const event = JSON.parse(rawBody);
  // event.event === 'lecture.generated' | 'lecture.failed' | 'mp4.exported'
  console.log('Bài giảng sẵn sàng nhúng:', event.data.embedUrl);
  return Response.json({ received: true });
}`}</pre>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
