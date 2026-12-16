import path from 'node:path';
import { PROVIDER_PRESETS, type ProviderId } from '@/core/video-dsl';
import { readJsonStorage, writeJsonStorage } from '@/server/cloud-storage';
import { hasPostgresConfigured, pgReadSetting, pgWriteSetting } from '@/server/postgres-db';
import { listAgyCliModels } from '@/server/agy-cli-bridge';
import { validateSafeProviderBaseUrl } from '@/server/security-guards';

export type TtsProviderId =
  | 'edge-free'
  | 'local-vieneu'
  | 'elevenlabs'
  | 'fpt-ai'
  | 'openai-tts'
  | 'gemini-tts';

export type SubtitleTranslatorMode = 'auto' | 'local-offline' | 'ai-cloud';

export interface StudioProviderSettings {
  providerId: ProviderId;
  baseUrl: string;
  model: string;
  apiKey: string;
  temperature: number;
  ttsProvider?: TtsProviderId;
  ttsApiKey?: string;
  ttsBaseUrl?: string;
  ttsVoice?: string;
  ttsModel?: string;
  subtitleTranslator?: SubtitleTranslatorMode;
  pexelsApiKey?: string;
  pixabayApiKey?: string;
  /** Toggle AI Infographic image generation (DistilBook-style). Default false = 100% original H5 behavior (0đ image cost). */
  enableAiInfographic?: boolean;
  /** Max beats per lecture auto-converted to AI Infographic when enabled (default 4 = cost-saving Hybrid). */
  infographicMaxBeats?: number;
  /** Preferred image generation model: 'auto' | 'gemini-2.5-flash-image' | 'gemini-2.0-flash-preview-image-generation' | 'gpt-image-1' */
  infographicImageModel?: string;
  updatedAt: string;
}

export interface PublicStudioSettings {
  providerId: ProviderId;
  baseUrl: string;
  model: string;
  hasApiKey: boolean;
  maskedApiKey: string;
  temperature: number;
  ttsProvider: TtsProviderId;
  hasTtsApiKey: boolean;
  maskedTtsApiKey: string;
  ttsBaseUrl: string;
  ttsVoice: string;
  ttsModel: string;
  subtitleTranslator: SubtitleTranslatorMode;
  hasPexelsApiKey: boolean;
  maskedPexelsApiKey: string;
  hasPixabayApiKey: boolean;
  maskedPixabayApiKey: string;
  enableAiInfographic: boolean;
  infographicMaxBeats: number;
  infographicImageModel: string;
  updatedAt: string;
}

const DATA_DIR = path.join(process.cwd(), 'data');
const SETTINGS_PATH = path.join(DATA_DIR, 'studio-settings.json');

export function hasConfiguredLiveAiProvider(settings: StudioProviderSettings): boolean {
  if (settings.providerId === 'demo') return false;
  if (
    settings.providerId === 'antigravity-cli' ||
    settings.providerId === 'ollama-local' ||
    settings.providerId === 'lmstudio-local' ||
    settings.providerId === 'vllm-local'
  ) {
    return true;
  }
  return settings.apiKey.trim().length > 0;
}

function defaultSettings(): StudioProviderSettings {
  const rawEnvKey = (
    process.env.STUDIO_GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
    ''
  ).trim();
  // Ignore Netlify AI Gateway auto-injected JWTs (eyJ...) when no real Google API key is configured,
  // so deployments never send an invalid JWT to generativelanguage.googleapis.com.
  const isRealGoogleKey =
    rawEnvKey.startsWith('AIza') ||
    rawEnvKey.startsWith('AQ.') ||
    (rawEnvKey.length > 0 && !rawEnvKey.startsWith('eyJ') && !process.env.GOOGLE_GEMINI_BASE_URL);
  if (isRealGoogleKey) {
    const gemini = PROVIDER_PRESETS.find((p) => p.id === 'gemini')!;
    const envBase = (process.env.STUDIO_GEMINI_BASE_URL || '').trim();
    const envModel = (process.env.STUDIO_GEMINI_MODEL || '').trim();
    return {
      providerId: 'gemini',
      baseUrl:
        envBase ||
        (rawEnvKey.startsWith('AQ.')
          ? 'https://aiplatform.googleapis.com/v1/publishers/google'
          : gemini.defaultBaseUrl),
      model: envModel || gemini.defaultModel,
      apiKey: rawEnvKey,
      temperature: 0.4,
      updatedAt: new Date().toISOString(),
    };
  }
  return {
    providerId: 'demo',
    baseUrl: '',
    model: 'local-storyboard-engine',
    apiKey: '',
    temperature: 0.4,
    updatedAt: new Date().toISOString(),
  };
}

export function maskSecret(key: string): string {
  const trimmed = key.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 8) return '••••••';
  return `${trimmed.slice(0, 5)}••••${trimmed.slice(-4)}`;
}

export async function readStudioSettings(): Promise<StudioProviderSettings> {
  try {
    let parsed: Partial<StudioProviderSettings> | null = null;
    if (hasPostgresConfigured()) {
      parsed = await pgReadSetting<Partial<StudioProviderSettings>>('studio-settings');
      if (!parsed) {
        const legacy = await readJsonStorage<Partial<StudioProviderSettings>>(
          SETTINGS_PATH,
          'studio-settings',
        );
        if (legacy) {
          parsed = legacy;
          await pgWriteSetting('studio-settings', legacy).catch(() => {});
        }
      }
    } else {
      parsed = await readJsonStorage<Partial<StudioProviderSettings>>(
        SETTINGS_PATH,
        'studio-settings',
      );
    }
    if (!parsed) return defaultSettings();
    const validId = PROVIDER_PRESETS.some((p) => p.id === parsed.providerId)
      ? (parsed.providerId as ProviderId)
      : 'demo';
    const preset = PROVIDER_PRESETS.find((p) => p.id === validId)!;
    const validTts: TtsProviderId =
      parsed.ttsProvider === 'local-vieneu' ||
      parsed.ttsProvider === 'elevenlabs' ||
      parsed.ttsProvider === 'fpt-ai' ||
      parsed.ttsProvider === 'openai-tts' ||
      parsed.ttsProvider === 'gemini-tts'
        ? parsed.ttsProvider
        : 'edge-free';
    return {
      providerId: validId,
      baseUrl: typeof parsed.baseUrl === 'string' && parsed.baseUrl.trim() ? parsed.baseUrl.trim() : preset.defaultBaseUrl,
      model: typeof parsed.model === 'string' && parsed.model.trim() ? parsed.model.trim() : preset.defaultModel,
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey.trim() : '',
      temperature: typeof parsed.temperature === 'number' ? Math.max(0, Math.min(1, parsed.temperature)) : 0.4,
      ttsProvider: validTts,
      ttsApiKey: typeof parsed.ttsApiKey === 'string' ? parsed.ttsApiKey.trim() : '',
      ttsBaseUrl: typeof parsed.ttsBaseUrl === 'string' ? parsed.ttsBaseUrl.trim() : '',
      ttsVoice: typeof parsed.ttsVoice === 'string' ? parsed.ttsVoice.trim() : '',
      ttsModel: typeof parsed.ttsModel === 'string' ? parsed.ttsModel.trim() : '',
      subtitleTranslator:
        parsed.subtitleTranslator === 'local-offline' ||
        parsed.subtitleTranslator === 'ai-cloud' ||
        parsed.subtitleTranslator === 'auto'
          ? parsed.subtitleTranslator
          : 'auto',
      pexelsApiKey: typeof parsed.pexelsApiKey === 'string' ? parsed.pexelsApiKey.trim() : '',
      pixabayApiKey: typeof parsed.pixabayApiKey === 'string' ? parsed.pixabayApiKey.trim() : '',
      enableAiInfographic: Boolean(parsed.enableAiInfographic),
      infographicMaxBeats:
        typeof parsed.infographicMaxBeats === 'number' && Number.isFinite(parsed.infographicMaxBeats)
          ? Math.max(1, Math.min(24, Math.round(parsed.infographicMaxBeats)))
          : 4,
      infographicImageModel:
        typeof parsed.infographicImageModel === 'string' && parsed.infographicImageModel.trim()
          ? parsed.infographicImageModel.trim()
          : 'auto',
      updatedAt: parsed.updatedAt || new Date().toISOString(),
    };
  } catch {
    return defaultSettings();
  }
}

export function toPublicSettings(settings: StudioProviderSettings): PublicStudioSettings {
  return {
    providerId: settings.providerId,
    baseUrl: settings.baseUrl,
    model: settings.model,
    hasApiKey: settings.apiKey.trim().length > 0,
    maskedApiKey: maskSecret(settings.apiKey),
    temperature: settings.temperature,
    ttsProvider: settings.ttsProvider ?? 'edge-free',
    hasTtsApiKey: (settings.ttsApiKey ?? '').trim().length > 0,
    maskedTtsApiKey: maskSecret(settings.ttsApiKey ?? ''),
    ttsBaseUrl: settings.ttsBaseUrl ?? '',
    ttsVoice: settings.ttsVoice ?? '',
    ttsModel: settings.ttsModel ?? '',
    subtitleTranslator: settings.subtitleTranslator ?? 'auto',
    hasPexelsApiKey: (settings.pexelsApiKey ?? '').trim().length > 0,
    maskedPexelsApiKey: maskSecret(settings.pexelsApiKey ?? ''),
    hasPixabayApiKey: (settings.pixabayApiKey ?? '').trim().length > 0,
    maskedPixabayApiKey: maskSecret(settings.pixabayApiKey ?? ''),
    enableAiInfographic: Boolean(settings.enableAiInfographic),
    infographicMaxBeats: settings.infographicMaxBeats ?? 4,
    infographicImageModel: settings.infographicImageModel || 'auto',
    updatedAt: settings.updatedAt,
  };
}

export async function saveStudioSettings(
  patch: Partial<StudioProviderSettings> & {
    clearApiKey?: boolean;
    clearTtsApiKey?: boolean;
    clearPexelsApiKey?: boolean;
    clearPixabayApiKey?: boolean;
  },
): Promise<StudioProviderSettings> {
  const current = await readStudioSettings();
  const nextProviderId =
    patch.providerId && PROVIDER_PRESETS.some((p) => p.id === patch.providerId)
      ? patch.providerId
      : current.providerId;
  const preset = PROVIDER_PRESETS.find((p) => p.id === nextProviderId)!;

  let nextApiKey = patch.clearApiKey
    ? ''
    : typeof patch.apiKey === 'string' && patch.apiKey.trim().length > 0
      ? patch.apiKey.trim()
      : current.apiKey;

  let nextTtsApiKey = patch.clearTtsApiKey
    ? ''
    : typeof patch.ttsApiKey === 'string' && patch.ttsApiKey.trim().length > 0
      ? patch.ttsApiKey.trim()
      : current.ttsApiKey ?? '';

  const nextPexelsApiKey = patch.clearPexelsApiKey
    ? ''
    : typeof patch.pexelsApiKey === 'string' && patch.pexelsApiKey.trim().length > 0
      ? patch.pexelsApiKey.trim()
      : current.pexelsApiKey ?? '';

  const nextPixabayApiKey = patch.clearPixabayApiKey
    ? ''
    : typeof patch.pixabayApiKey === 'string' && patch.pixabayApiKey.trim().length > 0
      ? patch.pixabayApiKey.trim()
      : current.pixabayApiKey ?? '';

  const candidateBaseUrl =
    typeof patch.baseUrl === 'string'
      ? patch.baseUrl.trim() || preset.defaultBaseUrl
      : patch.providerId && patch.providerId !== current.providerId
        ? preset.defaultBaseUrl
        : current.baseUrl;
  const sameEndpoint = (a: string, b: string) => {
    try { return new URL(a).origin === new URL(b).origin; } catch { return a === b; }
  };
  if (!patch.apiKey?.trim() && (nextProviderId !== current.providerId || !sameEndpoint(current.baseUrl, candidateBaseUrl))) {
    nextApiKey = '';
  }
  const baseCheck = validateSafeProviderBaseUrl(nextProviderId, candidateBaseUrl);
  if (!baseCheck.ok) {
    throw new Error(baseCheck.errorVi || 'Base URL không hợp lệ.');
  }

  const nextTtsProvider = patch.ttsProvider ?? current.ttsProvider ?? 'edge-free';
  const candidateTtsBaseUrl =
    patch.ttsBaseUrl !== undefined ? patch.ttsBaseUrl.trim() : current.ttsBaseUrl ?? '';
  if (!patch.ttsApiKey?.trim() && (nextTtsProvider !== current.ttsProvider || !sameEndpoint(current.ttsBaseUrl || '', candidateTtsBaseUrl))) {
    nextTtsApiKey = '';
  }
  if (candidateTtsBaseUrl) {
    // `ttsBaseUrl` stores the local VieNeu / OpenAI-compatible TTS endpoint (e.g. http://127.0.0.1:8018)
    // even while the user temporarily switches `ttsProvider` to `edge-free` / `gemini-tts` / `elevenlabs`.
    // Only enforce cloud-HTTPS-only restriction when `openai-tts` is actively paired with a secret cloud `ttsApiKey`.
    const effectiveTtsValidatorId =
      nextTtsProvider === 'openai-tts' && nextTtsApiKey.length > 0 ? 'openai-tts' : 'local-vieneu';
    const ttsBaseCheck = validateSafeProviderBaseUrl(effectiveTtsValidatorId, candidateTtsBaseUrl);
    if (!ttsBaseCheck.ok) {
      throw new Error(ttsBaseCheck.errorVi || 'TTS Base URL không hợp lệ.');
    }
  }

  const next: StudioProviderSettings = {
    providerId: nextProviderId,
    baseUrl: baseCheck.normalizedUrl || candidateBaseUrl,
    model:
      typeof patch.model === 'string' && patch.model.trim()
        ? patch.model.trim()
        : patch.providerId && patch.providerId !== current.providerId
          ? preset.defaultModel
          : current.model,
    apiKey: nextApiKey,
    temperature:
      typeof patch.temperature === 'number'
        ? Math.max(0, Math.min(1, patch.temperature))
        : current.temperature,
    ttsProvider: nextTtsProvider,
    ttsApiKey: nextTtsApiKey,
    ttsBaseUrl: candidateTtsBaseUrl,
    ttsVoice: patch.ttsVoice !== undefined ? patch.ttsVoice.trim() : current.ttsVoice ?? '',
    ttsModel: patch.ttsModel !== undefined ? patch.ttsModel.trim() : current.ttsModel ?? '',
    subtitleTranslator: patch.subtitleTranslator ?? current.subtitleTranslator ?? 'auto',
    pexelsApiKey: nextPexelsApiKey,
    pixabayApiKey: nextPixabayApiKey,
    enableAiInfographic:
      typeof patch.enableAiInfographic === 'boolean'
        ? patch.enableAiInfographic
        : Boolean(current.enableAiInfographic),
    infographicMaxBeats:
      typeof patch.infographicMaxBeats === 'number' && Number.isFinite(patch.infographicMaxBeats)
        ? Math.max(1, Math.min(24, Math.round(patch.infographicMaxBeats)))
        : current.infographicMaxBeats ?? 4,
    infographicImageModel:
      typeof patch.infographicImageModel === 'string' && patch.infographicImageModel.trim()
        ? patch.infographicImageModel.trim()
        : current.infographicImageModel || 'auto',
    updatedAt: new Date().toISOString(),
  };

  if (hasPostgresConfigured()) {
    await pgWriteSetting('studio-settings', next);
  } else {
    await writeJsonStorage(SETTINGS_PATH, 'studio-settings', next);
  }
  return next;
}

export interface ConnectionProbeResult {
  ok: boolean;
  providerId: ProviderId;
  messageVi: string;
  discoveredModels?: string[];
  latencyMs: number;
}

export async function probeProviderConnection(
  settings: StudioProviderSettings,
): Promise<ConnectionProbeResult> {
  const started = Date.now();

  if (settings.providerId === 'demo') {
    return {
      ok: true,
      providerId: 'demo',
      messageVi: 'Chế độ Demo 0 token sẵn sàng hoạt động offline.',
      discoveredModels: ['local-storyboard-engine'],
      latencyMs: Date.now() - started,
    };
  }

  const urlSafety = validateSafeProviderBaseUrl(settings.providerId, settings.baseUrl);
  if (!urlSafety.ok) {
    return {
      ok: false,
      providerId: settings.providerId,
      messageVi: urlSafety.errorVi || 'Base URL bị chặn bởi bộ lọc bảo mật SSRF.',
      latencyMs: Date.now() - started,
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    // 0. Antigravity CLI (`agy`) running locally with user's authenticated session
    if (settings.providerId === 'antigravity-cli') {
      clearTimeout(timer);
      const { binaryPath, models } = await listAgyCliModels(settings.baseUrl);
      return {
        ok: true,
        providerId: 'antigravity-cli',
        messageVi:
          models.length > 0
            ? `Kết nối Antigravity CLI thành công (${binaryPath} • ${models.length} model sẵn sàng — không cần API Key rời).`
            : `Đã tìm thấy Antigravity CLI (${binaryPath}). Hãy chắc chắn bạn đã đăng nhập trong lệnh \`agy\`.`,
        discoveredModels: models.slice(0, 20),
        latencyMs: Date.now() - started,
      };
    }

    // 1. Localhost providers (Ollama / LM Studio / vLLM)
    if (
      settings.providerId === 'ollama-local' ||
      settings.providerId === 'lmstudio-local' ||
      settings.providerId === 'vllm-local'
    ) {
      const base = settings.baseUrl.replace(/\/+$/, '');
      const modelsUrl = base.endsWith('/v1') ? `${base}/models` : `${base}/v1/models`;
      const res = await fetch(modelsUrl, { signal: controller.signal });
      if (!res.ok) {
        return {
          ok: false,
          providerId: settings.providerId,
          messageVi: `Máy chủ Localhost trả mã lỗi HTTP ${res.status}. Kiểm tra lại cổng ${base}.`,
          latencyMs: Date.now() - started,
        };
      }
      const data = (await res.json()) as { data?: Array<{ id?: string }> };
      const models = (data.data ?? []).map((m) => m.id).filter((x): x is string => Boolean(x));
      return {
        ok: true,
        providerId: settings.providerId,
        messageVi:
          models.length > 0
            ? `Kết nối Localhost thành công (${models.length} model đang sẵn sàng — 0 VNĐ/token).`
            : 'Kết nối Localhost thành công, hãy tải thêm model (VD: ollama pull qwen2.5vl:7b).',
        discoveredModels: models.slice(0, 20),
        latencyMs: Date.now() - started,
      };
    }

    // 2. Google Gemini / Vertex AI Express
    if (settings.providerId === 'gemini') {
      if (!settings.apiKey) {
        return {
          ok: false,
          providerId: 'gemini',
          messageVi: 'Vui lòng nhập Gemini API Key hoặc Vertex AI Express API Key.',
          latencyMs: Date.now() - started,
        };
      }
      const base =
        settings.baseUrl.replace(/\/+$/, '') ||
        (settings.apiKey.startsWith('AQ.')
          ? 'https://aiplatform.googleapis.com/v1/publishers/google'
          : 'https://generativelanguage.googleapis.com/v1beta');
      const url = `${base}/models/${encodeURIComponent(settings.model)}:generateContent?key=${encodeURIComponent(settings.apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: 'Reply OK' }] }],
          generationConfig: { maxOutputTokens: 8 },
        }),
        signal: controller.signal,
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        return {
          ok: false,
          providerId: 'gemini',
          messageVi: `Gemini báo lỗi HTTP ${res.status}: ${errText.slice(0, 140)}`,
          latencyMs: Date.now() - started,
        };
      }
      return {
        ok: true,
        providerId: 'gemini',
        messageVi: `Kết nối Gemini (${settings.model}) thành công! Sẵn sàng đọc ảnh & tạo kịch bản.`,
        latencyMs: Date.now() - started,
      };
    }

    // 3. OpenAI-compatible Cloud (DeepSeek / OpenAI / OpenRouter)
    if (!settings.apiKey) {
      return {
        ok: false,
        providerId: settings.providerId,
        messageVi: 'Vui lòng nhập API Key để kết nối.',
        latencyMs: Date.now() - started,
      };
    }
    const base = settings.baseUrl.replace(/\/+$/, '');
    const res = await fetch(`${base}/models`, {
      headers: { Authorization: `Bearer ${settings.apiKey}` },
      signal: controller.signal,
    });
    if (!res.ok) {
      return {
        ok: false,
        providerId: settings.providerId,
        messageVi: `API trả lỗi HTTP ${res.status}. Kiểm tra lại API Key hoặc Base URL.`,
        latencyMs: Date.now() - started,
      };
    }
    return {
      ok: true,
      providerId: settings.providerId,
      messageVi: `Kết nối ${settings.providerId} (${settings.model}) thành công!`,
      latencyMs: Date.now() - started,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const isLocal = settings.providerId.endsWith('-local');
    return {
      ok: false,
      providerId: settings.providerId,
      messageVi: isLocal
        ? `Không kết nối được Localhost (${settings.baseUrl}). Hãy bật Ollama / LM Studio trước (${msg}).`
        : `Lỗi kết nối mạng: ${msg}`,
      latencyMs: Date.now() - started,
    };
  } finally {
    clearTimeout(timer);
  }
}
