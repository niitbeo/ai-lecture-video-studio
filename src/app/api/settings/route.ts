import { NextRequest, NextResponse } from 'next/server';
import {
  probeProviderConnection,
  readStudioSettings,
  saveStudioSettings,
  toPublicSettings,
  type SubtitleTranslatorMode,
  type TtsProviderId,
} from '@/server/studio-settings';
import { CHINESE_LOCAL_MODELS_GUIDE, PROVIDER_PRESETS, type ProviderId } from '@/core/video-dsl';
import { resolveSafeApiKeyForProbe, verifyStudioAdminMutation } from '@/server/security-guards';

export async function GET() {
  const settings = await readStudioSettings();
  return NextResponse.json({
    settings: toPublicSettings(settings),
    presets: PROVIDER_PRESETS,
    chineseLocalModels: CHINESE_LOCAL_MODELS_GUIDE,
  });
}

export async function POST(req: NextRequest) {
  const blocked = verifyStudioAdminMutation(req);
  if (blocked) return blocked;
  const body = (await req.json()) as {
    providerId?: ProviderId;
    baseUrl?: string;
    model?: string;
    apiKey?: string;
    clearApiKey?: boolean;
    temperature?: number;
    ttsProvider?: TtsProviderId;
    ttsApiKey?: string;
    clearTtsApiKey?: boolean;
    ttsBaseUrl?: string;
    ttsVoice?: string;
    ttsModel?: string;
    subtitleTranslator?: SubtitleTranslatorMode;
    pexelsApiKey?: string;
    clearPexelsApiKey?: boolean;
    pixabayApiKey?: string;
    clearPixabayApiKey?: boolean;
    enableAiInfographic?: boolean;
    infographicMaxBeats?: number;
    infographicImageModel?: string;
  };
  try {
    const saved = await saveStudioSettings(body);
    return NextResponse.json({
      settings: toPublicSettings(saved),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

export async function PUT(req: NextRequest) {
  const blocked = verifyStudioAdminMutation(req);
  if (blocked) return blocked;
  const body = (await req.json().catch(() => ({}))) as {
    providerId?: ProviderId;
    baseUrl?: string;
    model?: string;
    apiKey?: string;
  };
  const current = await readStudioSettings();
  const nextProviderId = body.providerId ?? current.providerId;
  const preset = PROVIDER_PRESETS.find((p) => p.id === nextProviderId);
  const candidateBaseUrl = body.baseUrl !== undefined ? body.baseUrl : current.baseUrl;
  const keyGuard = resolveSafeApiKeyForProbe({
    savedBaseUrl: current.baseUrl,
    candidateBaseUrl,
    savedApiKey: nextProviderId === current.providerId ? current.apiKey : '',
    candidateApiKey: body.apiKey,
    defaultBaseUrl: preset?.defaultBaseUrl,
  });
  if (!keyGuard.ok) {
    return NextResponse.json({
      ok: false,
      providerId: nextProviderId,
      messageVi: keyGuard.errorVi || 'Vui lòng nhập API Key mới cho Base URL mới.',
      latencyMs: 0,
    });
  }
  const candidate = {
    ...current,
    providerId: nextProviderId,
    baseUrl: candidateBaseUrl,
    model: body.model !== undefined && body.model.trim() ? body.model.trim() : current.model,
    apiKey: keyGuard.apiKeyToUse,
  };
  const probe = await probeProviderConnection(candidate);
  return NextResponse.json(probe);
}
