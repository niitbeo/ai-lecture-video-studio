import { NextRequest, NextResponse } from 'next/server';
import { readStudioSettings } from '@/server/studio-settings';
import { getProjectById, updateProjectFromSnapshot } from '@/server/project-repository';
import { PROVIDER_PRESETS, type TokenUsageRecord } from '@/core/video-dsl';
import { callAgyCli, resolveFastAgyModel } from '@/server/agy-cli-bridge';

const VND_PER_USD = 25_500;

function resolveLocalTranslatorBaseUrl(ttsBaseUrl?: string): string {
  const envUrl = (process.env.LOCAL_TRANSLATOR_URL || process.env.LOCAL_TTS_URL || '').trim();
  if (envUrl) return envUrl.replace(/\/+$/, '');
  const candidate = (ttsBaseUrl || '').trim();
  if (candidate && /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?/i.test(candidate)) {
    return candidate.replace(/\/+$/, '');
  }
  return 'http://127.0.0.1:8018';
}

async function callLocalNllbTranslate(
  baseUrl: string,
  texts: string[],
  targetLang: 'eng_Latn' | 'jpn_Jpan' | 'zho_Hans',
): Promise<{ translations: string[]; elapsedMs: number; engine: string }> {
  const res = await fetch(`${baseUrl}/translate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(45_000),
    body: JSON.stringify({
      texts,
      sourceLang: 'vie_Latn',
      targetLang,
      beamSize: 2,
    }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`Local NLLB HTTP ${res.status}: ${detail.slice(0, 140)}`);
  }
  const data = (await res.json()) as {
    translations?: string[];
    elapsedMs?: number;
    engine?: string;
  };
  if (!Array.isArray(data.translations) || data.translations.length !== texts.length) {
    throw new Error('Local NLLB trả về số lượng câu không khớp.');
  }
  return {
    translations: data.translations,
    elapsedMs: data.elapsedMs ?? 0,
    engine: data.engine ?? 'nllb-200-distilled-600M-ct2-int8',
  };
}

function extractJsonArrayOrObject(raw: string): Record<string, string> | null {
  const cleaned = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```\s*$/i, '')
    .trim();
  const s = cleaned.indexOf('{');
  const e = cleaned.lastIndexOf('}');
  if (s === -1 || e === -1 || e <= s) return null;
  try {
    const parsed = JSON.parse(cleaned.slice(s, e + 1).replace(/,\s*([}\]])/g, '$1')) as Record<string, unknown>;
    const map: Record<string, string> = {};
    const target =
      parsed.translations && typeof parsed.translations === 'object'
        ? (parsed.translations as Record<string, unknown>)
        : parsed;
    for (const [k, v] of Object.entries(target)) {
      if (typeof v === 'string' && v.trim()) map[k] = v.trim();
    }
    return map;
  } catch {
    return null;
  }
}

function extractMultiLangTranslations(
  raw: string,
): Record<string, { en?: string; ja?: string; zh?: string }> | null {
  const cleaned = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```\s*$/i, '')
    .trim();
  const s = cleaned.indexOf('{');
  const e = cleaned.lastIndexOf('}');
  if (s === -1 || e === -1 || e <= s) return null;
  try {
    const parsed = JSON.parse(cleaned.slice(s, e + 1).replace(/,\s*([}\]])/g, '$1')) as Record<string, unknown>;
    const target =
      parsed.translations && typeof parsed.translations === 'object'
        ? (parsed.translations as Record<string, unknown>)
        : parsed;
    const map: Record<string, { en?: string; ja?: string; zh?: string }> = {};
    for (const [k, v] of Object.entries(target)) {
      if (v && typeof v === 'object') {
        const obj = v as { en?: unknown; ja?: unknown; zh?: unknown };
        const en = typeof obj.en === 'string' && obj.en.trim() ? obj.en.trim() : undefined;
        const ja = typeof obj.ja === 'string' && obj.ja.trim() ? obj.ja.trim() : undefined;
        const zh = typeof obj.zh === 'string' && obj.zh.trim() ? obj.zh.trim() : undefined;
        if (en || ja || zh) map[k] = { en, ja, zh };
      }
    }
    return map;
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    projectId?: string;
    targetMode?: 'en' | 'ja' | 'zh' | 'bilingual' | 'bilingual-ja' | 'bilingual-zh' | 'all';
    translatorOverride?: 'auto' | 'local-offline' | 'ai-cloud';
  };
  if (!body.projectId) {
    return NextResponse.json({ error: 'Thiếu projectId.' }, { status: 400 });
  }

  const project = await getProjectById(body.projectId);
  if (!project) {
    return NextResponse.json({ error: 'Không tìm thấy dự án.' }, { status: 404 });
  }

  const settings = await readStudioSettings();
  const requestedMode = body.targetMode ?? 'bilingual';
  const isAll = requestedMode === 'all';
  const isJapanese = requestedMode === 'ja' || requestedMode === 'bilingual-ja';
  const isChinese = requestedMode === 'zh' || requestedMode === 'bilingual-zh';
  const nextMode = isAll
    ? project.subtitleMode && project.subtitleMode !== 'vi'
      ? project.subtitleMode
      : 'bilingual'
    : requestedMode;

  const translatorMode = body.translatorOverride ?? settings.subtitleTranslator ?? 'auto';
  if (translatorMode === 'local-offline' || translatorMode === 'auto') {
    const localBase = resolveLocalTranslatorBaseUrl(settings.ttsBaseUrl);
    try {
      const sourceTexts = project.beats.map((b) => b.narration);
      let enList: string[] | null = null;
      let jaList: string[] | null = null;
      let zhList: string[] | null = null;
      let totalElapsedMs = 0;
      let engineName = 'nllb-200-distilled-600M-ct2-int8';

      if (isAll || (!isJapanese && !isChinese)) {
        const enRes = await callLocalNllbTranslate(localBase, sourceTexts, 'eng_Latn');
        enList = enRes.translations;
        totalElapsedMs += enRes.elapsedMs;
        engineName = enRes.engine;
      }
      if (isAll || isJapanese) {
        const jaRes = await callLocalNllbTranslate(localBase, sourceTexts, 'jpn_Jpan');
        jaList = jaRes.translations;
        totalElapsedMs += jaRes.elapsedMs;
        engineName = jaRes.engine;
      }
      if (isAll || isChinese) {
        const zhRes = await callLocalNllbTranslate(localBase, sourceTexts, 'zho_Hans');
        zhList = zhRes.translations;
        totalElapsedMs += zhRes.elapsedMs;
        engineName = zhRes.engine;
      }

      const updatedBeats = project.beats.map((b, idx) => ({
        ...b,
        narrationEn: enList?.[idx]?.trim() || b.narrationEn,
        narrationJa: jaList?.[idx]?.trim() || b.narrationJa,
        narrationZh: zhList?.[idx]?.trim() || b.narrationZh,
      }));

      const usage: TokenUsageRecord = {
        provider: 'ollama-local',
        model: engineName,
        inputTokens: 0,
        outputTokens: 0,
        totalTokens: 0,
        costUsd: 0,
        costVnd: 0,
        createdAt: new Date().toISOString(),
        note: isAll
          ? `Dịch Offline 0đ EN + Tiếng Trung + Tiếng Nhật (${project.beats.length} cảnh · ${(totalElapsedMs / 1000).toFixed(1)}s)`
          : isChinese
            ? `Dịch Offline 0đ Tiếng Trung (${project.beats.length} cảnh · ${(totalElapsedMs / 1000).toFixed(1)}s)`
            : isJapanese
              ? `Dịch Offline 0đ Tiếng Nhật (${project.beats.length} cảnh · ${(totalElapsedMs / 1000).toFixed(1)}s)`
              : `Dịch Offline 0đ Song ngữ Anh-Việt (${project.beats.length} cảnh · ${(totalElapsedMs / 1000).toFixed(1)}s)`,
      };

      const saved = await updateProjectFromSnapshot(
        project,
        { beats: updatedBeats, subtitleMode: nextMode },
        usage,
      );
      return NextResponse.json({
        project: saved,
        usage,
        engine: engineName,
        elapsedMs: totalElapsedMs,
        offline: true,
      });
    } catch (localErr) {
      if (translatorMode === 'local-offline') {
        const detail = localErr instanceof Error ? localErr.message : String(localErr);
        return NextResponse.json(
          {
            error: `Không kết nối được bộ dịch Offline tại ${localBase} (${detail}). Hãy bật server local-tts cổng 8018 hoặc chuyển sang chế độ Tự động / Cloud AI trong Cài đặt AI.`,
          },
          { status: 503 },
        );
      }
      // Auto mode: fall back cleanly to Cloud AI provider below
    }
  }

  if (settings.providerId === 'demo') {
    const updatedBeats = project.beats.map((b) =>
      isAll
        ? {
            ...b,
            narrationEn: b.narrationEn || `[EN] ${b.title}: ${b.narration.slice(0, 90)}`,
            narrationJa: b.narrationJa || `【日本語】${b.title}：${b.narration.slice(0, 72)}`,
            narrationZh: b.narrationZh || `【中文】${b.title}：${b.narration.slice(0, 72)}`,
          }
        : isChinese
          ? { ...b, narrationZh: b.narrationZh || `【中文】${b.title}：${b.narration.slice(0, 72)}` }
          : isJapanese
            ? { ...b, narrationJa: b.narrationJa || `【日本語】${b.title}：${b.narration.slice(0, 72)}` }
            : { ...b, narrationEn: b.narrationEn || `[EN] ${b.title}: ${b.narration.slice(0, 90)}` },
    );
    const saved = await updateProjectFromSnapshot(project, {
      beats: updatedBeats,
      subtitleMode: nextMode,
    });
    return NextResponse.json({ project: saved, tokenCost: 0 });
  }

  const payload = Object.fromEntries(project.beats.map((b) => [b.id, b.narration]));
  const systemPrompt = isAll
    ? 'You are an expert multilingual academic translator (Vietnamese -> concise natural English, Simplified Chinese, AND polite です・ます Japanese lecture subtitles). Return ONLY a valid JSON object: {"translations": {"beat_id": {"en": "English...", "zh": "简体中文字幕...", "ja": "日本語字幕..."}}}.'
    : isChinese
      ? 'You are an expert academic translator (Vietnamese -> concise, natural Simplified Chinese lecture subtitles). Return ONLY a valid JSON object: {"translations": {"beat_id": "简体中文字幕..."}}. Use clear Chinese punctuation (，。) so subtitles break naturally.'
      : isJapanese
        ? 'You are an expert academic translator (Vietnamese -> concise, natural Japanese in polite です・ます lecture style for educational video subtitles). Return ONLY a valid JSON object: {"translations": {"beat_id": "日本語字幕..."}}. Use clear Japanese punctuation (、。) so subtitles break naturally.'
        : 'You are an expert bilingual academic translator (Vietnamese -> concise, natural English for educational video subtitles). Return ONLY a valid JSON object: {"translations": {"beat_id": "English translation..."}}. Keep each English line crisp, accurate, and roughly matching the spoken length.';
  const userPrompt = isAll
    ? `Domain: ${project.domain}\nTranslate all Vietnamese lecture beat narrations into English ("en"), Simplified Chinese ("zh"), and Japanese ("ja") subtitles:\n${JSON.stringify(payload, null, 2)}`
    : isChinese
      ? `Domain: ${project.domain}\nTranslate all Vietnamese lecture beat narrations into natural Simplified Chinese subtitles:\n${JSON.stringify(payload, null, 2)}`
      : isJapanese
        ? `Domain: ${project.domain}\nTranslate all Vietnamese lecture beat narrations into natural Japanese subtitles:\n${JSON.stringify(payload, null, 2)}`
        : `Domain: ${project.domain}\nTranslate all beat narrations into natural English subtitles:\n${JSON.stringify(payload, null, 2)}`;

  try {
    let text = '';
    let inputTokens = 0;
    let outputTokens = 0;

    if (settings.providerId === 'antigravity-cli') {
      const agyRes = await callAgyCli({
        systemPrompt,
        userPrompt,
        model: resolveFastAgyModel(settings.model),
        binaryPath: settings.baseUrl,
        effort: 'low',
        timeoutMs: 60_000,
      });
      text = agyRes.text;
      inputTokens = agyRes.inputTokens;
      outputTokens = agyRes.outputTokens;
    } else if (settings.providerId === 'gemini') {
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
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: { temperature: 0.25, responseMimeType: 'application/json' },
        }),
      });
      if (!res.ok) {
        const err = await res.text().catch(() => '');
        throw new Error(`Gemini HTTP ${res.status}: ${err.slice(0, 160)}`);
      }
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
      };
      text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
      inputTokens = data.usageMetadata?.promptTokenCount ?? Math.round((systemPrompt.length + userPrompt.length) / 4);
      outputTokens = data.usageMetadata?.candidatesTokenCount ?? Math.round(text.length / 4);
    } else if (settings.providerId === 'ollama-local') {
      const ollamaHost =
        settings.baseUrl.replace(/\/+$/, '').replace(/\/v1$/i, '') || 'http://127.0.0.1:11434';
      const res = await fetch(`${ollamaHost}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(90_000),
        body: JSON.stringify({
          model: settings.model,
          stream: false,
          format: 'json',
          think: false,
          options: { temperature: 0.25, num_ctx: 4096 },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      });
      if (!res.ok) throw new Error(`ollama-local HTTP ${res.status}`);
      const data = (await res.json()) as {
        message?: { content?: string };
        prompt_eval_count?: number;
        eval_count?: number;
      };
      text = data.message?.content ?? '';
      inputTokens = data.prompt_eval_count ?? Math.round((systemPrompt.length + userPrompt.length) / 4);
      outputTokens = data.eval_count ?? Math.round(text.length / 4);
    } else {
      const base = settings.baseUrl.replace(/\/+$/, '');
      const endpoint = base.endsWith('/v1') ? `${base}/chat/completions` : `${base}/v1/chat/completions`;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (settings.apiKey) headers.Authorization = `Bearer ${settings.apiKey}`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: settings.model,
          temperature: 0.25,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      });
      if (!res.ok) throw new Error(`${settings.providerId} HTTP ${res.status}`);
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      };
      text = data.choices?.[0]?.message?.content ?? '';
      inputTokens = data.usage?.prompt_tokens ?? Math.round((systemPrompt.length + userPrompt.length) / 4);
      outputTokens = data.usage?.completion_tokens ?? Math.round(text.length / 4);
    }

    const multiTranslated = isAll ? extractMultiLangTranslations(text) : null;
    const translated = !isAll ? extractJsonArrayOrObject(text) : null;
    if (
      (isAll && (!multiTranslated || Object.keys(multiTranslated).length === 0)) ||
      (!isAll && (!translated || Object.keys(translated).length === 0))
    ) {
      throw new Error('Model không trả về bản dịch JSON hợp lệ.');
    }

    const preset = PROVIDER_PRESETS.find((p) => p.id === settings.providerId) ?? PROVIDER_PRESETS[0];
    const isFree = preset.category === 'localhost' || preset.category === 'demo';
    const costUsd = isFree
      ? 0
      : (inputTokens / 1_000_000) * preset.inputUsdPer1M +
        (outputTokens / 1_000_000) * preset.outputUsdPer1M;

    const usage: TokenUsageRecord = {
      provider: settings.providerId,
      model: settings.model,
      inputTokens,
      outputTokens,
      totalTokens: inputTokens + outputTokens,
      costUsd: Number(costUsd.toFixed(5)),
      costVnd: Math.round(costUsd * VND_PER_USD),
      createdAt: new Date().toISOString(),
      note: isAll
        ? `Dịch đủ phụ đề EN + Tiếng Trung + Tiếng Nhật (${project.beats.length} cảnh)`
        : isChinese
          ? `Dịch phụ đề Tiếng Trung (${project.beats.length} cảnh)`
          : isJapanese
            ? `Dịch phụ đề Tiếng Nhật (${project.beats.length} cảnh)`
            : `Dịch phụ đề Song ngữ Anh-Việt (${project.beats.length} cảnh)`,
    };

    const updatedBeats = project.beats.map((b) =>
      isAll
        ? {
            ...b,
            narrationEn: multiTranslated?.[b.id]?.en || b.narrationEn,
            narrationJa: multiTranslated?.[b.id]?.ja || b.narrationJa,
            narrationZh: multiTranslated?.[b.id]?.zh || b.narrationZh,
          }
        : isChinese
          ? { ...b, narrationZh: translated?.[b.id] || b.narrationZh }
          : isJapanese
            ? { ...b, narrationJa: translated?.[b.id] || b.narrationJa }
            : { ...b, narrationEn: translated?.[b.id] || b.narrationEn },
    );

    const saved = await updateProjectFromSnapshot(
      project,
      { beats: updatedBeats, subtitleMode: nextMode },
      usage,
    );

    return NextResponse.json({ project: saved, usage });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: `Lỗi dịch song ngữ: ${msg}` }, { status: 500 });
  }
}
