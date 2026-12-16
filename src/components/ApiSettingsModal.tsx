'use client';

import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  Copy,
  Cpu,
  KeyRound,
  Loader2,
  PlugZap,
  Server,
  Sparkles,
  Terminal,
  X,
  Zap,
  AlertCircle,
} from 'lucide-react';
import {
  CHINESE_LOCAL_MODELS_GUIDE,
  PROVIDER_PRESETS,
  type ProviderId,
} from '@/core/video-dsl';
import type {
  PublicStudioSettings,
  SubtitleTranslatorMode,
  TtsProviderId,
} from '@/server/studio-settings';

interface Props {
  open: boolean;
  onClose: () => void;
  settings: PublicStudioSettings;
  onSaved: (next: PublicStudioSettings) => void;
}

export function ApiSettingsModal({ open, onClose, settings, onSaved }: Props) {
  const [providerId, setProviderId] = useState<ProviderId>(settings.providerId);
  const [baseUrl, setBaseUrl] = useState(settings.baseUrl);
  const [model, setModel] = useState(settings.model);
  const [apiKey, setApiKey] = useState('');
  const [ttsProvider, setTtsProvider] = useState<TtsProviderId>(settings.ttsProvider ?? 'edge-free');
  const [ttsApiKey, setTtsApiKey] = useState('');
  const [ttsBaseUrl, setTtsBaseUrl] = useState(settings.ttsBaseUrl ?? '');
  const [ttsVoice, setTtsVoice] = useState(settings.ttsVoice ?? '');
  const [ttsModel, setTtsModel] = useState(settings.ttsModel ?? '');
  const [subtitleTranslator, setSubtitleTranslator] = useState<SubtitleTranslatorMode>(
    settings.subtitleTranslator ?? 'auto',
  );
  const [pexelsApiKey, setPexelsApiKey] = useState('');
  const [pixabayApiKey, setPixabayApiKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [probeMsg, setProbeMsg] = useState<{ ok: boolean; text: string; models?: string[] } | null>(
    null,
  );
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !settings) return;
    setProviderId(settings.providerId);
    setBaseUrl(settings.baseUrl);
    setModel(settings.model);
    setTtsProvider(settings.ttsProvider ?? 'edge-free');
    setTtsBaseUrl(settings.ttsBaseUrl ?? '');
    setTtsVoice(settings.ttsVoice ?? '');
    setTtsModel(settings.ttsModel ?? '');
    setSubtitleTranslator(settings.subtitleTranslator ?? 'auto');
    setProbeMsg(null);
  }, [open, settings]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const activePreset =
    PROVIDER_PRESETS.find((p) => p.id === providerId) ?? PROVIDER_PRESETS[0];
  const isAgyCli = providerId === 'antigravity-cli';
  const isLocal = activePreset.category === 'localhost';
  const isDemo = activePreset.category === 'demo';

  const handleSelectProvider = (nextId: ProviderId) => {
    const preset = PROVIDER_PRESETS.find((p) => p.id === nextId)!;
    setProviderId(nextId);
    setBaseUrl(preset.defaultBaseUrl);
    setModel(preset.defaultModel);
    setProbeMsg(null);
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setProbeMsg(null);
    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          providerId,
          baseUrl,
          model,
          apiKey: apiKey.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        messageVi: string;
        discoveredModels?: string[];
      };
      setProbeMsg({
        ok: data.ok,
        text: data.messageVi,
        models: data.discoveredModels,
      });
    } catch (err) {
      setProbeMsg({
        ok: false,
        text: `Không kiểm tra được kết nối: ${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setProbeMsg(null);
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          providerId,
          baseUrl,
          model,
          apiKey: apiKey.trim() || undefined,
          ttsProvider,
          ttsApiKey: ttsApiKey.trim() || undefined,
          ttsBaseUrl,
          ttsVoice,
          ttsModel,
          subtitleTranslator,
          pexelsApiKey: pexelsApiKey.trim() || undefined,
          pixabayApiKey: pixabayApiKey.trim() || undefined,
          enableAiInfographic: false,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        settings?: PublicStudioSettings;
        error?: string;
      };
      if (!res.ok || !data.settings) {
        setProbeMsg({
          ok: false,
          text: data.error || `Không lưu được cấu hình (HTTP ${res.status}).`,
        });
        return;
      }
      onSaved(data.settings);
      setApiKey('');
      setTtsApiKey('');
      setPexelsApiKey('');
      setPixabayApiKey('');
      onClose();
    } catch (err) {
      setProbeMsg({
        ok: false,
        text: `Không kết nối được máy chủ: ${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      setSaving(false);
    }
  };

  const copyCommand = async (cmd: string) => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedCmd(cmd);
      setTimeout(() => setCopiedCmd(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
      style={{ background: 'rgba(10, 12, 18, 0.65)', backdropFilter: 'blur(4px)' }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Cài đặt API và Model Localhost"
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl border p-4 sm:p-6"
        style={{
          background: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
          boxShadow: 'var(--shadow-md)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b pb-3.5 sm:pb-4" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold flex items-start gap-2 leading-snug" style={{ color: 'var(--ink-primary)' }}>
              <KeyRound className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
              <span>Kết nối AI: Cloud API, Antigravity CLI hoặc Localhost</span>
            </h2>
            <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
              Chọn dùng trực tiếp Antigravity CLI (`agy`) đã đăng nhập trên máy, gắn API Key (Gemini / DeepSeek / OpenAI) hoặc trỏ về Ollama / LM Studio.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 border shrink-0 hover:opacity-80"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
            aria-label="Đóng"
            title="Đóng (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick 1-Click Mode Switcher: Cloud Vertex AI vs 100% Offline Mac Stack */}
        <div
          className="mt-4 rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
          style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
        >
          <span className="text-[11px] font-bold" style={{ color: 'var(--ink-secondary)' }}>
            Chuyển nhanh chế độ hoạt động:
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setProviderId('gemini');
                setBaseUrl('https://aiplatform.googleapis.com/v1/publishers/google');
                setModel('gemini-3.5-flash');
                setTtsProvider('edge-free');
                setSubtitleTranslator('ai-cloud');
                setProbeMsg(null);
              }}
              className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-lg border transition-colors"
              style={{
                background: providerId === 'gemini' ? 'var(--accent-soft)' : 'var(--bg-surface)',
                borderColor: providerId === 'gemini' ? 'var(--accent)' : 'var(--border-subtle)',
                color: 'var(--ink-primary)',
              }}
            >
              <Cloud className="w-3.5 h-3.5 shrink-0" />
              <span>Cloud Vertex AI (Gemini 3.5 · Credit $300)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setProviderId('ollama-local');
                setBaseUrl('http://127.0.0.1:11434/v1');
                setModel('qwen3.5:9b');
                setTtsProvider('local-vieneu');
                setTtsBaseUrl('http://127.0.0.1:8018');
                setSubtitleTranslator('ai-cloud');
                setProbeMsg(null);
              }}
              className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-lg border transition-colors"
              style={{
                background: providerId === 'ollama-local' ? 'var(--teal-soft)' : 'var(--bg-surface)',
                borderColor: providerId === 'ollama-local' ? 'var(--teal)' : 'var(--border-subtle)',
                color: 'var(--ink-primary)',
              }}
              title="Kịch bản + Vẽ H5 SVG/GSAP (Ollama Qwen3.5-9B) + Giọng đọc 48kHz (VieNeu-TTS) hoàn toàn 0đ trên máy"
            >
              <Zap className="w-3.5 h-3.5 shrink-0" />
              <span>100% Offline (Ollama Qwen3.5-9B + VieNeu-TTS · 0đ)</span>
            </button>
          </div>
        </div>

        {/* Provider Cards */}
        <div className="mt-4">
          <div className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: 'var(--ink-muted)' }}>
            1. Chọn Nguồn AI (Cloud API hoặc Localhost 0đ)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {PROVIDER_PRESETS.map((p) => {
              const selected = p.id === providerId;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelectProvider(p.id)}
                  className="text-left rounded-xl border p-3 transition-colors"
                  style={{
                    background: selected ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                    borderColor: selected ? 'var(--accent)' : 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold flex items-center gap-1.5" style={{ color: 'var(--ink-primary)' }}>
                      {p.id === 'antigravity-cli' ? (
                        <Terminal className="w-3.5 h-3.5" style={{ color: 'var(--teal)' }} />
                      ) : p.category === 'localhost' ? (
                        <Server className="w-3.5 h-3.5" style={{ color: 'var(--teal)' }} />
                      ) : p.category === 'demo' ? (
                        <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                      ) : (
                        <Cloud className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                      )}
                      {p.id === 'antigravity-cli'
                        ? 'Antigravity CLI'
                        : p.id === 'ollama-local'
                          ? 'Ollama Local'
                          : p.id === 'lmstudio-local'
                            ? 'LM Studio'
                            : p.id === 'vllm-local'
                              ? 'vLLM Server'
                              : p.id === 'gemini'
                                ? 'Google Gemini'
                                : p.id === 'deepseek'
                                  ? 'DeepSeek'
                                  : p.id === 'openai'
                                    ? 'OpenAI'
                                    : p.id === 'openrouter'
                                      ? 'OpenRouter'
                                      : 'Demo 0 Token'}
                    </span>
                    <span
                      className="text-[10px] font-semibold px-1.5 py-0.5 rounded"
                      style={{
                        background: p.category === 'localhost' || p.category === 'demo' ? 'var(--teal-soft)' : 'var(--bg-subtle)',
                        color: p.category === 'localhost' || p.category === 'demo' ? 'var(--teal)' : 'var(--ink-secondary)',
                      }}
                    >
                      {p.id === 'antigravity-cli'
                        ? 'CLI Local'
                        : p.category === 'localhost'
                          ? '0đ Local'
                          : p.category === 'demo'
                            ? '0đ Demo'
                            : p.supportsVision
                              ? 'Vision'
                              : 'Text'}
                    </span>
                  </div>
                  <p className="text-[11px] mt-1.5 line-clamp-2" style={{ color: 'var(--ink-muted)' }}>
                    {p.descriptionVi}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Configuration Fields */}
        {!isDemo && (
          <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4 rounded-xl border p-4" style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}>
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--ink-secondary)' }}>
                Model ID {isAgyCli ? '(bấm "Kiểm tra kết nối" để nạp từ agy models)' : isLocal ? '(tên model đã pull trong Localhost)' : ''}
              </label>
              <input
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm font-mono"
                style={{
                  background: 'var(--bg-surface)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--ink-primary)',
                }}
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {activePreset.recommendedModels.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setModel(m)}
                    className="text-[11px] font-mono px-2.5 py-1.5 sm:py-1 rounded-md border"
                    style={{
                      background: model === m ? 'var(--accent-soft)' : 'var(--bg-surface)',
                      borderColor: model === m ? 'var(--accent)' : 'var(--border-subtle)',
                      color: 'var(--ink-primary)',
                    }}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--ink-secondary)' }}>
                {isAgyCli ? 'Đường dẫn lệnh CLI (mặc định: agy)' : 'Endpoint Base URL'}
              </label>
              <input
                type="text"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder={isAgyCli ? 'agy hoặc ~/.local/bin/agy' : undefined}
                className="w-full rounded-lg border px-3 py-2 text-sm font-mono"
                style={{
                  background: 'var(--bg-surface)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--ink-primary)',
                }}
              />

              {providerId === 'gemini' && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setBaseUrl('https://aiplatform.googleapis.com/v1/publishers/google');
                      if (!model.includes('gemini-3')) setModel('gemini-3.5-flash');
                    }}
                    className="text-[11px] font-semibold px-2 py-0.5 rounded border"
                    style={{
                      background: baseUrl.includes('aiplatform.googleapis.com') ? 'var(--teal-soft)' : 'var(--bg-surface)',
                      borderColor: baseUrl.includes('aiplatform.googleapis.com') ? 'var(--teal)' : 'var(--border-subtle)',
                      color: 'var(--ink-primary)',
                    }}
                    title="Dùng cổng Vertex AI Express (trừ thẳng vào credit Google Cloud $300)"
                  >
                    Vertex AI Express (Credit $300)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBaseUrl('https://generativelanguage.googleapis.com/v1beta');
                      if (model.includes('gemini-3')) setModel('gemini-2.5-flash');
                    }}
                    className="text-[11px] font-semibold px-2 py-0.5 rounded border"
                    style={{
                      background: baseUrl.includes('generativelanguage.googleapis.com') ? 'var(--accent-soft)' : 'var(--bg-surface)',
                      borderColor: baseUrl.includes('generativelanguage.googleapis.com') ? 'var(--accent)' : 'var(--border-subtle)',
                      color: 'var(--ink-primary)',
                    }}
                    title="Dùng cổng Google AI Studio (Prepay / AIza key)"
                  >
                    Google AI Studio
                  </button>
                </div>
              )}

              {isAgyCli && (
                <div
                  className="mt-3 rounded-lg border px-3 py-2 text-[11px] leading-relaxed"
                  style={{
                    background: 'var(--teal-soft)',
                    borderColor: 'var(--teal)',
                    color: 'var(--ink-primary)',
                  }}
                >
                  Dùng trực tiếp tài khoản đã đăng nhập trong lệnh <code className="font-mono font-bold">agy</code> trên máy local — <strong>không cần nhập API Key rời</strong>. (Khi chạy trên hosting cloud, hãy chọn thẻ Gemini / OpenAI / DeepSeek API).
                </div>
              )}

              {!isLocal && (
                <div className="mt-3">
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--ink-secondary)' }}>
                    API Key {settings.hasApiKey && settings.providerId === providerId ? `(đang lưu: ${settings.maskedApiKey})` : ''}
                  </label>
                  <input
                    type="password"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder={
                      settings.hasApiKey && settings.providerId === providerId
                        ? 'Để trống để giữ key đang lưu, hoặc dán key mới...'
                        : 'Dán API Key trực tiếp tại đây (lưu cục bộ trên máy)'
                    }
                    className="w-full rounded-lg border px-3 py-2 text-sm font-mono"
                    style={{
                      background: 'var(--bg-surface)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--ink-primary)',
                    }}
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* Probe Result */}
        {probeMsg && (
          <div
            className="mt-3 rounded-xl border p-3 text-xs flex items-start gap-2"
            style={{
              background: probeMsg.ok ? 'var(--teal-soft)' : 'var(--danger-soft)',
              borderColor: probeMsg.ok ? 'var(--teal)' : 'var(--danger)',
              color: 'var(--ink-primary)',
            }}
          >
            {probeMsg.ok ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--teal)' }} />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--danger)' }} />
            )}
            <div className="flex-1">
              <div className="font-semibold">{probeMsg.text}</div>
              {probeMsg.models && probeMsg.models.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {probeMsg.models.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setModel(m)}
                      className="text-[11px] font-mono px-2 py-0.5 rounded border"
                      style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
                    >
                      Chọn: {m}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Chinese Localhost Model Cheat Sheet */}
        <div className="mt-5 rounded-xl border p-4" style={{ background: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}>
          <div className="flex items-center gap-2 text-xs font-bold mb-2.5" style={{ color: 'var(--ink-primary)' }}>
            <Cpu className="w-4 h-4" style={{ color: 'var(--teal)' }} />
            Model Localhost Trung Quốc khuyên dùng cho Video Bài giảng từ Ảnh/Slide (Chạy 0 VNĐ)
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {CHINESE_LOCAL_MODELS_GUIDE.map((item) => (
              <div
                key={item.name}
                className="rounded-lg border p-2.5 text-xs"
                style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold" style={{ color: 'var(--ink-primary)' }}>
                    {item.name}
                  </span>
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded" style={{ background: 'var(--teal-soft)', color: 'var(--teal)' }}>
                    {item.role}
                  </span>
                </div>
                <p className="text-[11px] mt-1" style={{ color: 'var(--ink-secondary)' }}>
                  {item.strengthVi}
                </p>
                <div className="flex items-center justify-between gap-2 mt-1.5 pt-1.5 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                  <span className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                    {item.vramOrRam}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyCommand(item.pullCommand)}
                    className="inline-flex items-center gap-1 text-[10.5px] font-mono px-2 py-1.5 sm:py-1 rounded-md border"
                    style={{ borderColor: 'var(--border-strong)', color: 'var(--ink-primary)' }}
                  >
                    <Copy className="w-3 h-3 shrink-0" />
                    {copiedCmd === item.pullCommand ? 'Đã chép' : item.pullCommand}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Studio TTS Provider Settings (Upgrade beyond free Edge-TTS anytime) */}
        <div className="mt-5 rounded-xl border p-4 flex flex-col gap-3" style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold" style={{ color: 'var(--ink-primary)' }}>
              Nguồn Giọng đọc (TTS Studio — Mặc định: Microsoft Edge Neural 96kbps + EQ ấm)
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--ink-secondary)' }}>
                Nhà cung cấp giọng đọc
              </label>
              <select
                value={ttsProvider}
                onChange={(e) => setTtsProvider(e.target.value as TtsProviderId)}
                className="w-full rounded-lg border px-3 py-2 text-xs font-medium"
                style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-strong)', color: 'var(--ink-primary)' }}
              >
                <option value="edge-free">Microsoft Edge Neural (Nam Minh / Hoài Mỹ — Miễn phí + EQ Studio)</option>
                <option value="local-vieneu">VieNeu-TTS Cục bộ trên máy (48kHz · Offline 0đ · 25 giọng Việt)</option>
                <option value="elevenlabs">ElevenLabs Studio (Giọng người thật / Clone giọng giảng viên)</option>
                <option value="fpt-ai">FPT.AI Giọng Việt Bản xứ (Lê Minh, Ban Mai, Minh Quang)</option>
                <option value="openai-tts">OpenAI TTS / AuraVoice / Custom (/v1/audio/speech)</option>
                <option value="gemini-tts">Google AI Studio Gemini 2.5 TTS (AIza Key)</option>
              </select>
            </div>
            {ttsProvider !== 'edge-free' && ttsProvider !== 'local-vieneu' && (
              <div>
                <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--ink-secondary)' }}>
                  TTS API Key {settings.hasTtsApiKey ? `(đang lưu: ${settings.maskedTtsApiKey})` : ''}
                </label>
                <input
                  type="password"
                  value={ttsApiKey}
                  onChange={(e) => setTtsApiKey(e.target.value)}
                  placeholder={settings.hasTtsApiKey ? 'Để trống giữ key cũ hoặc dán key mới...' : 'Dán TTS API Key...'}
                  className="w-full rounded-lg border px-3 py-2 text-xs font-mono"
                  style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-strong)', color: 'var(--ink-primary)' }}
                />
              </div>
            )}
            {ttsProvider === 'local-vieneu' && (
              <div>
                <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--ink-secondary)' }}>
                  Chọn giọng VieNeu-TTS cục bộ (Không cần API Key)
                </label>
                <select
                  value={ttsVoice}
                  onChange={(e) => setTtsVoice(e.target.value)}
                  className="w-full rounded-lg border px-3 py-2 text-xs font-medium"
                  style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-strong)', color: 'var(--ink-primary)' }}
                >
                  <option value="">Tự động theo Nam/Nữ bài giảng (Hải Đăng / Mai Anh)</option>
                  <option value="Hải Đăng">Hải Đăng — Nam · Bắc · Tự nhiên</option>
                  <option value="Thiện Minh">Thiện Minh — Nam · Bắc · Kể chuyện</option>
                  <option value="Minh Đức">Minh Đức — Nam · Bắc · Tin tức</option>
                  <option value="Minh Triết">Minh Triết — Nam · Nam · Tin tức</option>
                  <option value="Quang Sơn">Quang Sơn — Nam · Trung · Tự nhiên</option>
                  <option value="Mai Anh">Mai Anh — Nữ · Bắc · Tin tức</option>
                  <option value="Trúc Ly">Trúc Ly — Nữ · Bắc · Tự nhiên</option>
                  <option value="Ngọc Huyền">Ngọc Huyền — Nữ · Bắc · Giọng đọc tự nhiên</option>
                  <option value="Thùy Dung">Thùy Dung — Nữ · Nam · Tin tức</option>
                  <option value="Ngọc Trân">Ngọc Trân — Nữ · Trung · Tự nhiên</option>
                </select>
              </div>
            )}
          </div>
          {ttsProvider === 'local-vieneu' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 items-center">
              <input
                type="text"
                value={ttsBaseUrl}
                onChange={(e) => setTtsBaseUrl(e.target.value)}
                placeholder="URL Server cục bộ (mặc định: http://127.0.0.1:8018)"
                className="rounded-lg border px-2.5 py-1.5 text-xs font-mono"
                style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--ink-primary)' }}
              />
              <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                Chạy 100% offline trên máy bằng ONNX (<code className="font-mono">pnpm tts:local</code>). Nếu tắt server cục bộ, app tự dự phòng về Edge Neural.
              </span>
            </div>
          )}
          {ttsProvider !== 'edge-free' && ttsProvider !== 'local-vieneu' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              <input
                type="text"
                value={ttsVoice}
                onChange={(e) => setTtsVoice(e.target.value)}
                placeholder={
                  ttsProvider === 'fpt-ai'
                    ? 'Voice: leminh / banmai / minhquang'
                    : ttsProvider === 'elevenlabs'
                      ? 'ElevenLabs Voice ID'
                      : ttsProvider === 'gemini-tts'
                        ? 'Voice: Charon / Kore / Aoede'
                        : 'Voice: onyx / nova / shimmer'
                }
                className="rounded-lg border px-2.5 py-1.5 text-xs font-mono"
                style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--ink-primary)' }}
              />
              <input
                type="text"
                value={ttsModel}
                onChange={(e) => setTtsModel(e.target.value)}
                placeholder={
                  ttsProvider === 'elevenlabs'
                    ? 'Model: eleven_multilingual_v2'
                    : ttsProvider === 'openai-tts'
                      ? 'Model: gpt-4o-mini-tts'
                      : 'Model (tùy chọn)'
                }
                className="rounded-lg border px-2.5 py-1.5 text-xs font-mono"
                style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--ink-primary)' }}
              />
              {ttsProvider === 'openai-tts' && (
                <input
                  type="text"
                  value={ttsBaseUrl}
                  onChange={(e) => setTtsBaseUrl(e.target.value)}
                  placeholder="Base URL (VD: https://api.openai.com/v1)"
                  className="rounded-lg border px-2.5 py-1.5 text-xs font-mono"
                  style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--ink-primary)' }}
                />
              )}
            </div>
          )}
        </div>

        {/* Offline / Cloud Subtitle Translator Selector */}
        <div
          className="mt-4 rounded-xl border p-4 flex flex-col gap-2.5"
          style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold" style={{ color: 'var(--ink-primary)' }}>
              Bộ dịch phụ đề đa ngôn ngữ (VI → EN / 日本語)
            </span>
            <span className="text-[10.5px]" style={{ color: 'var(--teal)' }}>
              Tách riêng với AI vẽ H5 • Hỗ trợ Offline 0đ
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(
              [
                {
                  id: 'auto' as const,
                  title: 'Tự động (Khuyên dùng)',
                  desc: 'Ưu tiên NLLB-200 Offline 0đ trên máy, mất kết nối mới gọi Cloud AI.',
                },
                {
                  id: 'local-offline' as const,
                  title: '100% Offline (NLLB-200)',
                  desc: 'Chỉ dịch bằng model nhỏ ~600MB dưới máy (0đ, 0 API, dùng khi mất mạng).',
                },
                {
                  id: 'ai-cloud' as const,
                  title: 'Cloud AI (Gemini)',
                  desc: 'Dịch bằng model AI chính (văn phong sư phạm tự nhiên nhất, ~50đ/bài).',
                },
              ]
            ).map((opt) => {
              const active = subtitleTranslator === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSubtitleTranslator(opt.id)}
                  className="text-left rounded-lg border p-2.5 transition-all"
                  style={{
                    background: active ? 'var(--teal-soft)' : 'var(--bg-surface)',
                    borderColor: active ? 'var(--teal)' : 'var(--border-subtle)',
                  }}
                >
                  <div className="text-xs font-bold" style={{ color: 'var(--ink-primary)' }}>
                    {opt.title}
                  </div>
                  <div className="text-[10.5px] mt-0.5 leading-snug" style={{ color: 'var(--ink-muted)' }}>
                    {opt.desc}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Optional Free Stock Photo API Keys (Pexels + Pixabay in parallel with Wikimedia + Openverse) */}
        <div className="mt-4 rounded-xl border p-4 flex flex-col gap-2.5" style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold" style={{ color: 'var(--ink-primary)' }}>
              Kho ảnh thật chuẩn Canva (Tùy chọn — 0 token, 0 VNĐ)
            </span>
            <span className="text-[10.5px]" style={{ color: 'var(--ink-muted)' }}>
              Để trống vẫn tự tìm song song Wikimedia + Openverse miễn phí
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--ink-secondary)' }}>
                Pexels API Key {settings.hasPexelsApiKey ? `(đã lưu: ${settings.maskedPexelsApiKey})` : '(miễn phí tại pexels.com/api)'}
              </label>
              <input
                type="password"
                value={pexelsApiKey}
                onChange={(e) => setPexelsApiKey(e.target.value)}
                placeholder={settings.hasPexelsApiKey ? 'Để trống giữ key cũ hoặc dán key mới...' : 'Tùy chọn — dán Pexels API Key...'}
                className="w-full rounded-lg border px-3 py-2 text-xs font-mono"
                style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-strong)', color: 'var(--ink-primary)' }}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--ink-secondary)' }}>
                Pixabay API Key {settings.hasPixabayApiKey ? `(đã lưu: ${settings.maskedPixabayApiKey})` : '(miễn phí tại pixabay.com/api/docs)'}
              </label>
              <input
                type="password"
                value={pixabayApiKey}
                onChange={(e) => setPixabayApiKey(e.target.value)}
                placeholder={settings.hasPixabayApiKey ? 'Để trống giữ key cũ hoặc dán key mới...' : 'Tùy chọn — dán Pixabay API Key...'}
                className="w-full rounded-lg border px-3 py-2 text-xs font-mono"
                style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-strong)', color: 'var(--ink-primary)' }}
              />
            </div>
          </div>
          <p className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
            Khi gắn thêm key miễn phí, hệ thống tìm song song <strong>Pexels + Pixabay + Wikimedia + Openverse</strong>, chấm điểm độ khớp &amp; độ nét rồi tự chọn ảnh đẹp nhất (hoặc hiện 4 ứng viên trong tab Đồ họa).
          </p>
        </div>

        {/* Footer Actions */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-4 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <button
            type="button"
            onClick={handleTestConnection}
            disabled={testing}
            className="inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold"
            style={{
              background: 'var(--bg-elevated)',
              borderColor: 'var(--border-strong)',
              color: 'var(--ink-primary)',
            }}
          >
            {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <PlugZap className="w-3.5 h-3.5" />}
            {isLocal ? 'Quét & Test kết nối Localhost' : 'Test kết nối API'}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border px-4 py-2 text-xs font-semibold"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
            >
              Đóng
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg px-5 py-2 text-xs font-bold text-white"
              style={{ background: 'var(--accent)' }}
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Lưu cấu hình
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
