import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import WebSocket from 'ws';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { estimateVietnameseDurationMs, getVoiceOption } from '@/core/video-dsl';
import { readStudioSettings, type StudioProviderSettings, type TtsProviderId } from '@/server/studio-settings';
import { ttsSynthesisQueue } from '@/server/concurrency-queue';
import {
  enqueueTtsBullJob,
  hasRedisConfigured,
  registerTtsWorkerProcessor,
} from '@/server/bullmq-runtime';
import {
  readAudioBufferStorage,
  writeAudioBufferStorage,
} from '@/server/cloud-storage';

const execFileAsync = promisify(execFile);

export const TTS_CACHE_DIR = path.join(process.cwd(), 'data', 'tts-cache');

function escapeXml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function computeAudioHash(
  text: string,
  voiceId: string,
  rate: number,
  ttsTag = 'msedge96_v3',
): string {
  return crypto
    .createHash('sha256')
    .update(`${ttsTag}|${voiceId}|${rate.toFixed(2)}|${text.trim()}`)
    .digest('hex')
    .slice(0, 20);
}

export async function probeAudioDurationMs(filePath: string): Promise<number | null> {
  try {
    const { stdout } = await execFileAsync('ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'default=noprint_wrappers=1:nokey=1',
      filePath,
    ]);
    const seconds = Number.parseFloat(stdout.trim());
    if (Number.isFinite(seconds) && seconds > 0.2) {
      return Math.round(seconds * 1000);
    }
    return null;
  } catch {
    return null;
  }
}

const EDGE_TRUSTED_CLIENT_TOKEN = '6A5AA1D4EAFF4E9FB37E23D68491D6F4';
const EDGE_AUDIO_DELIM = Buffer.from('Path:audio\r\n');
const EDGE_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0';
let edgeClockOffsetMs = 0;

function formatSsmlRatePercent(rate: number): string {
  const pct = Math.round((rate - 1) * 100);
  return pct >= 0 ? `+${pct}%` : `${pct}%`;
}

function generateSecMsGecV1(offsetMs = 0): string {
  const ticks = Math.floor((Date.now() + offsetMs) / 1000) + 11644473600;
  const rounded = ticks - (ticks % 300);
  return crypto
    .createHash('sha256')
    .update(`${rounded * 10000000}${EDGE_TRUSTED_CLIENT_TOKEN}`)
    .digest('hex')
    .toUpperCase();
}

async function generateEdgeAuthParams(): Promise<{ secMsGec: string; gecVersion: string }> {
  try {
    const maybeGen = (MsEdgeTTS as unknown as {
      generateSecMsGec?: (token: string) => Promise<string>;
      _clockOffsetMs?: number;
    }).generateSecMsGec;
    if (typeof maybeGen === 'function') {
      if (edgeClockOffsetMs !== 0) {
        (MsEdgeTTS as unknown as { _clockOffsetMs?: number })._clockOffsetMs = edgeClockOffsetMs;
      }
      const gec = await maybeGen.call(MsEdgeTTS, EDGE_TRUSTED_CLIENT_TOKEN);
      if (gec) return { secMsGec: gec, gecVersion: '2-143.0.3650.96' };
    }
  } catch {
    // fall back to v1 hash below
  }
  return { secMsGec: generateSecMsGecV1(edgeClockOffsetMs), gecVersion: '1-143.0.3650.96' };
}

async function synthesizeViaApiMsEdgeServices(params: {
  safeText: string;
  edgeVoice: string;
  lang: string;
  ratePercent: string;
  pitch: string;
  outputFormat: string;
  retryClock?: boolean;
}): Promise<Buffer> {
  const { secMsGec, gecVersion } = await generateEdgeAuthParams();
  const connId = crypto.randomUUID().replace(/-/g, '');
  const url = `wss://api.msedgeservices.com/tts/cognitiveservices/websocket/v1?Ocp-Apim-Subscription-Key=${EDGE_TRUSTED_CLIENT_TOKEN}&Sec-MS-GEC=${secMsGec}&Sec-MS-GEC-Version=${gecVersion}&ConnectionId=${connId}`;

  return new Promise<Buffer>((resolve, reject) => {
    const ws = new WebSocket(url, {
      headers: {
        'User-Agent': EDGE_USER_AGENT,
        Origin: 'chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold',
      },
      handshakeTimeout: 10000,
    });

    const chunks: Buffer[] = [];
    let settled = false;
    const finish = (err: Error | null, buf?: Buffer) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        ws.close();
      } catch {
        // ignore
      }
      if (err) reject(err);
      else resolve(buf ?? Buffer.alloc(0));
    };

    const timer = setTimeout(() => {
      finish(new Error('Edge Neural TTS synthesis timed out'));
    }, 18000);

    ws.on('unexpected-response', (_req, res) => {
      const status = res.statusCode ?? 0;
      const serverDateHeader = res.headers.date;
      res.destroy();
      if (status === 403 && params.retryClock !== false && typeof serverDateHeader === 'string') {
        const parsed = Date.parse(serverDateHeader);
        if (Number.isFinite(parsed)) {
          edgeClockOffsetMs = parsed - Date.now();
          settled = true;
          clearTimeout(timer);
          synthesizeViaApiMsEdgeServices({ ...params, retryClock: false }).then(resolve, reject);
          return;
        }
      }
      const err = Object.assign(new Error(`Edge Neural TTS HTTP ${status}`), { statusCode: status });
      finish(err);
    });

    ws.on('open', () => {
      ws.send(
        `Content-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n{"context":{"synthesis":{"audio":{"metadataoptions":{"sentenceBoundaryEnabled":"false","wordBoundaryEnabled":"false"},"outputFormat":"${params.outputFormat}"}}}}`,
      );
      const reqId = crypto.randomUUID().replace(/-/g, '');
      const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${params.lang}"><voice name="${params.edgeVoice}"><prosody pitch="${params.pitch}" rate="${params.ratePercent}" volume="+0%">${params.safeText}</prosody></voice></speak>`;
      ws.send(`X-RequestId:${reqId}\r\nContent-Type:application/ssml+xml\r\nPath:ssml\r\n\r\n${ssml}`);
    });

    ws.on('message', (data, isBinary) => {
      if (isBinary) {
        const buf = Buffer.isBuffer(data) ? data : Buffer.from(data as ArrayBuffer);
        const idx = buf.indexOf(EDGE_AUDIO_DELIM);
        if (idx >= 0) {
          chunks.push(buf.subarray(idx + EDGE_AUDIO_DELIM.length));
        }
      } else {
        const msg = data.toString();
        if (msg.includes('Path:turn.end')) {
          const out = Buffer.concat(chunks);
          if (out.byteLength > 256) {
            finish(null, out);
          } else {
            finish(new Error('Edge Neural TTS returned empty audio stream'));
          }
        }
      }
    });

    ws.on('error', (err) => {
      finish(err instanceof Error ? err : new Error(String(err)));
    });

    ws.on('close', (code) => {
      if (!settled) {
        finish(new Error(`Edge Neural TTS closed (${code}) before turn.end`));
      }
    });
  });
}

async function synthesizeWithEdgeTts(
  text: string,
  voiceId: string,
  rate: number,
): Promise<Buffer> {
  const safeText = escapeXml(text.trim());
  const voiceSpec = getVoiceOption(voiceId);
  const clampedRate = Number(
    Math.min(1.5, Math.max(0.7, rate + voiceSpec.rateOffset)).toFixed(2),
  );
  const ratePercent = formatSsmlRatePercent(clampedRate);
  const lang = voiceSpec.edgeVoice.slice(0, 5) || 'vi-VN';

  // Primary: Microsoft's modern fast Edge Neural endpoint (api.msedgeservices.com, 96kbps studio MP3)
  const formats = [
    'audio-24khz-96kbitrate-mono-mp3',
    'audio-24khz-96kbitrate-mono-mp3',
    'audio-24khz-48kbitrate-mono-mp3',
    'audio-24khz-48kbitrate-mono-mp3',
    'audio-24khz-48kbitrate-mono-mp3',
  ];
  const backoffMs = [0, 900, 1800, 3200, 5000];
  let lastErr: unknown;

  for (let i = 0; i < formats.length; i += 1) {
    if (backoffMs[i] > 0) await new Promise((r) => setTimeout(r, backoffMs[i]));
    try {
      const buf = await synthesizeViaApiMsEdgeServices({
        safeText,
        edgeVoice: voiceSpec.edgeVoice,
        lang,
        ratePercent,
        pitch: i < 2 ? voiceSpec.pitch : '+0Hz',
        outputFormat: formats[i],
      });
      if (buf.byteLength > 256) return buf;
    } catch (err) {
      lastErr = err;
    }
  }

  // Secondary Neural backup (same exact Microsoft Neural voice, NEVER macOS say -v Linh!)
  for (let i = 0; i < 2; i += 1) {
    await new Promise((r) => setTimeout(r, 1200 * (i + 1)));
    const tts = new MsEdgeTTS({ connectionTimeoutMs: 10000, synthesisTimeoutMs: 18000 });
    try {
      await tts.setMetadata(voiceSpec.edgeVoice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
      const { audioStream } = tts.toStream(safeText);
      const chunks: Buffer[] = [];
      for await (const chunk of audioStream) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      const buf = Buffer.concat(chunks);
      if (buf.byteLength > 256) return buf;
    } catch (err) {
      lastErr = err;
    } finally {
      try {
        tts.close();
      } catch {
        // ignore
      }
    }
  }

  throw lastErr instanceof Error ? lastErr : new Error('Edge Neural TTS failed');
}

async function applyBroadcastVocalPolish(rawMp3: Buffer): Promise<Buffer> {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ai-video-eq-'));
  const inPath = path.join(tmpDir, 'in.mp3');
  const outPath = path.join(tmpDir, 'out.mp3');
  try {
    await fs.writeFile(inPath, rawMp3);
    // Warm studio vocal chain: cut sub-rumble, warm chest 180Hz, soften robotic 3.2kHz harshness, gentle compression
    await execFileAsync('ffmpeg', [
      '-y',
      '-i',
      inPath,
      '-af',
      'highpass=f=80,equalizer=f=185:t=q:w=1.2:g=2.4,equalizer=f=3200:t=q:w=1.4:g=-1.8,acompressor=threshold=-18dB:ratio=2.4:attack=15:release=180,volume=1.08',
      '-ar',
      '24000',
      '-ac',
      '1',
      '-c:a',
      'libmp3lame',
      '-b:a',
      '48k',
      outPath,
    ]);
    return await fs.readFile(outPath);
  } catch {
    return rawMp3;
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}

// Spell out elementary coordinate equations for the Vietnamese voice only.
// Keep the original notation in the script, source evidence and subtitles.
export function vietnameseMathSpeech(text: string): string {
  const variableNames: Record<string, string> = { x: 'ích', y: 'i', z: 'dét' };
  const operators: Record<string, string> = { '=': 'bằng', '+': 'cộng', '−': 'trừ', '-': 'trừ' };
  return text
    .replace(/(?<![\p{L}\p{N}_/?&.])[xyz]\s*=\s*[−-]?(?:\d+(?:[.,]\d+)?[xyz]?|[xyz])(?:\s*[+−-]\s*(?:\d+(?:[.,]\d+)?[xyz]?|[xyz]))*(?![\p{L}\p{N}_])/gu, equation => {
      const parts = equation.match(/[xyz]|\d+(?:[.,]\d+)?|[=+−-]/g) ?? [];
      return parts.map((part, index) => {
        if ((part === '−' || part === '-') && parts[index - 1] === '=') return 'âm';
        if (variableNames[part] && /^\d/.test(parts[index - 1] ?? '')) return 'nhân ' + variableNames[part];
        return variableNames[part] ?? operators[part] ?? part;
      }).join(' ');
    })
    .replace(/(^\s*|[(:,;]\s*|(?<!\p{L})(?:từ|đến|bằng|là)\s+)−(?=\d)/giu, '$1âm ');
}

async function synthesizeWithStudioTtsProvider(
  settings: StudioProviderSettings,
  text: string,
  rate: number,
  voiceId = 'vi-VN-NamMinhNeural',
): Promise<{ buffer: Buffer; provider: Exclude<TtsProviderId, 'edge-free'> } | null> {
  const voiceSpec = getVoiceOption(voiceId);
  const directVieneu = voiceSpec.engine === 'local-vieneu';
  const provider: TtsProviderId = directVieneu
    ? 'local-vieneu'
    : (settings.ttsProvider ?? 'edge-free');
  const apiKey = (settings.ttsApiKey ?? '').trim();
  if (provider === 'edge-free') return null;

  try {
    if (provider === 'local-vieneu') {
      const base = (settings.ttsBaseUrl?.trim() || 'http://127.0.0.1:8018').replace(/\/+$/, '');
      const endpoint = base.endsWith('/tts') ? base : `${base}/tts`;
      const selectedVoice =
        voiceSpec.vieneuVoice ||
        settings.ttsVoice?.trim() ||
        (voiceSpec.gender === 'female' ? 'Mai Anh' : 'Hải Đăng');
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: voiceSpec.lang === 'vi' ? vietnameseMathSpeech(text.trim()) : text.trim(),
          voice: selectedVoice,
          denoise: true,
        }),
        signal: AbortSignal.timeout(45000),
      });
      if (!res.ok) return null;
      const wavBuf = Buffer.from(await res.arrayBuffer());
      if (wavBuf.byteLength <= 512) return null;

      // Convert 48kHz local WAV -> crisp 48kbps 24kHz mono speech MP3 (2.7x lighter server storage, identical vocal clarity)
      const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ai-video-vieneu-'));
      const wavPath = path.join(tmpDir, 'in.wav');
      const mp3Path = path.join(tmpDir, 'out.mp3');
      try {
        await fs.writeFile(wavPath, wavBuf);
        const clampedRate = Math.max(0.7, Math.min(1.5, rate));
        const filters = ['highpass=f=75', 'acompressor=threshold=-18dB:ratio=2.0:attack=15:release=160'];
        if (Math.abs(clampedRate - 1.0) > 0.03) {
          filters.push(`atempo=${clampedRate.toFixed(2)}`);
        }
        await execFileAsync('ffmpeg', [
          '-y',
          '-i',
          wavPath,
          '-af',
          filters.join(','),
          '-ar',
          '24000',
          '-ac',
          '1',
          '-c:a',
          'libmp3lame',
          '-b:a',
          '48k',
          mp3Path,
        ]);
        const mp3Buf = await fs.readFile(mp3Path);
        return mp3Buf.byteLength > 256 ? { buffer: mp3Buf, provider: 'local-vieneu' } : null;
      } finally {
        await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
      }
    }

    if (!apiKey) return null;
    if (provider === 'elevenlabs') {
      const voice = settings.ttsVoice?.trim() || 'pNInz6obpgDQGcFmaJgB';
      const model = settings.ttsModel?.trim() || 'eleven_multilingual_v2';
      const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}`, {
        method: 'POST',
        headers: {
          'xi-api-key': apiKey,
          'Content-Type': 'application/json',
          Accept: 'audio/mpeg',
        },
        body: JSON.stringify({
          text: text.trim(),
          model_id: model,
          voice_settings: { stability: 0.55, similarity_boost: 0.78, style: 0.25 },
        }),
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) return null;
      const buf = Buffer.from(await res.arrayBuffer());
      return buf.byteLength > 256 ? { buffer: buf, provider: 'elevenlabs' } : null;
    }

    if (provider === 'fpt-ai') {
      const voice = settings.ttsVoice?.trim() || 'leminh';
      const speed = Math.max(-3, Math.min(3, Math.round((rate - 1.0) * 6)));
      const res = await fetch('https://api.fpt.ai/hmi/tts/v5', {
        method: 'POST',
        headers: {
          'api-key': apiKey,
          voice,
          speed: String(speed),
          format: 'mp3',
        },
        body: text.trim(),
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as { async?: string };
      if (!data.async) return null;
      // Poll FPT async MP3 URL briefly (usually ready in ~1-3s)
      for (let attempt = 0; attempt < 8; attempt += 1) {
        await new Promise((r) => setTimeout(r, 700));
        const audioRes = await fetch(data.async, { signal: AbortSignal.timeout(8000) });
        if (audioRes.ok) {
          const buf = Buffer.from(await audioRes.arrayBuffer());
          if (buf.byteLength > 512) return { buffer: buf, provider: 'fpt-ai' };
        }
      }
      return null;
    }

    if (provider === 'openai-tts') {
      const base = (settings.ttsBaseUrl?.trim() || 'https://api.openai.com/v1').replace(/\/+$/, '');
      const endpoint = base.endsWith('/audio/speech') ? base : `${base}/audio/speech`;
      const model = settings.ttsModel?.trim() || 'gpt-4o-mini-tts';
      const voice = settings.ttsVoice?.trim() || 'onyx';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          voice,
          input: text.trim(),
          speed: Math.max(0.5, Math.min(2.0, rate)),
          response_format: 'mp3',
        }),
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) return null;
      const buf = Buffer.from(await res.arrayBuffer());
      return buf.byteLength > 256 ? { buffer: buf, provider: 'openai-tts' } : null;
    }

    if (provider === 'gemini-tts') {
      const model = settings.ttsModel?.trim() || 'gemini-2.5-flash-preview-tts';
      const voiceName = settings.ttsVoice?.trim() || 'Charon';
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: `Đọc tự nhiên như giảng viên đại học Việt Nam: ${text.trim()}` }] }],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } },
          },
        }),
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }> } }>;
      };
      const inline = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData;
      if (!inline?.data) return null;
      const pcmBuf = Buffer.from(inline.data, 'base64');
      // Convert Gemini 24kHz PCM16LE to standard MP3 via FFmpeg
      const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ai-video-gemtts-'));
      const pcmPath = path.join(tmpDir, 'in.pcm');
      const mp3Path = path.join(tmpDir, 'out.mp3');
      try {
        await fs.writeFile(pcmPath, pcmBuf);
        await execFileAsync('ffmpeg', ['-y', '-f', 's16le', '-ar', '24000', '-ac', '1', '-i', pcmPath, '-c:a', 'libmp3lame', '-b:a', '48k', mp3Path]);
        const buf = await fs.readFile(mp3Path);
        return buf.byteLength > 256 ? { buffer: buf, provider: 'gemini-tts' } : null;
      } finally {
        await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
      }
    }
  } catch {
    return null;
  }
  return null;
}

export interface SynthesizeBeatResult {
  audioId: string;
  audioUrl: string;
  durationMs: number;
  cached: boolean;
  provider: 'edge-neural-tts' | 'local-vieneu' | 'elevenlabs' | 'fpt-ai' | 'openai-tts' | 'gemini-tts';
}

async function executeUncachedBeatSpeech(params: {
  text: string;
  voiceId: string;
  rate: number;
}): Promise<SynthesizeBeatResult> {
  const settings = await readStudioSettings();
  const voiceSpec = getVoiceOption(params.voiceId);
  const isLocalVieneu =
    voiceSpec.engine === 'local-vieneu' || settings.ttsProvider === 'local-vieneu';
  const hasCloudTts =
    Boolean(settings.ttsProvider && settings.ttsProvider !== 'edge-free' && !isLocalVieneu && settings.ttsApiKey);
  const activeTtsTag = isLocalVieneu
    ? `local-vieneu-v3:${voiceSpec.vieneuVoice || settings.ttsVoice || 'auto'}`
    : hasCloudTts
      ? `${settings.ttsProvider}:${settings.ttsVoice || 'default'}`
      : 'msedge96_v3';

  const audioId = computeAudioHash(params.text, params.voiceId, params.rate, activeTtsTag);
  const withReadingPause = (rawMs: number) => Math.max(2600, Math.round(rawMs) + 650);

  let resolvedProvider: SynthesizeBeatResult['provider'] = 'edge-neural-tts';
  let mp3Buffer: Buffer | null = null;

  const studioRes = await synthesizeWithStudioTtsProvider(
    settings,
    params.text,
    params.rate,
    params.voiceId,
  );
  if (studioRes) {
    mp3Buffer = studioRes.buffer;
    resolvedProvider = studioRes.provider;
  }

  if (!mp3Buffer) {
    if (isLocalVieneu) {
      throw new Error('VieNeu cục bộ chưa tạo được âm thanh. Kiểm tra dịch vụ giọng đọc và thử lại.');
    }
    // NEVER silently fall back to macOS 'say -v Linh' (robotic female system voice)!
    const rawEdge = await synthesizeWithEdgeTts(params.text, params.voiceId, params.rate);
    mp3Buffer = await applyBroadcastVocalPolish(rawEdge);
    resolvedProvider = 'edge-neural-tts';
  }

  const savedPath = await writeAudioBufferStorage(TTS_CACHE_DIR, audioId, mp3Buffer);
  const probed = await probeAudioDurationMs(savedPath);
  const estFromBytes = Math.round((mp3Buffer.byteLength / (96000 / 8)) * 1000);

  const speechMs =
    probed ??
    (estFromBytes >= 1000 ? estFromBytes : estimateVietnameseDurationMs(params.text, params.rate));
  return {
    audioId,
    audioUrl: `/api/tts/${audioId}`,
    durationMs: withReadingPause(speechMs),
    cached: false,
    provider: resolvedProvider,
  };
}

export async function synthesizeBeatSpeech(params: {
  text: string;
  voiceId: string;
  rate: number;
}): Promise<SynthesizeBeatResult> {
  const settings = await readStudioSettings();
  const voiceSpec = getVoiceOption(params.voiceId);
  const isLocalVieneu =
    voiceSpec.engine === 'local-vieneu' || settings.ttsProvider === 'local-vieneu';
  const hasCloudTts =
    Boolean(settings.ttsProvider && settings.ttsProvider !== 'edge-free' && !isLocalVieneu && settings.ttsApiKey);
  const activeTtsTag = isLocalVieneu
    ? `local-vieneu-v3:${voiceSpec.vieneuVoice || settings.ttsVoice || 'auto'}`
    : hasCloudTts
      ? `${settings.ttsProvider}:${settings.ttsVoice || 'default'}`
      : 'msedge96_v3';

  const audioId = computeAudioHash(params.text, params.voiceId, params.rate, activeTtsTag);
  const cachedBuf = await readAudioBufferStorage(TTS_CACHE_DIR, audioId);

  const withReadingPause = (rawMs: number) => Math.max(2600, Math.round(rawMs) + 650);

  if (cachedBuf && cachedBuf.byteLength > 256) {
    const mp3Path = path.join(TTS_CACHE_DIR, `${audioId}.mp3`);
    const probed = await probeAudioDurationMs(mp3Path);
    const estFromBytes = Math.round((cachedBuf.byteLength / (96000 / 8)) * 1000);
    const speechMs =
      probed ??
      (estFromBytes >= 1000 ? estFromBytes : estimateVietnameseDurationMs(params.text, params.rate));
    return {
      audioId,
      audioUrl: `/api/tts/${audioId}`,
      durationMs: withReadingPause(speechMs),
      cached: true,
      provider:
        activeTtsTag.startsWith('edge') || activeTtsTag.startsWith('msedge')
          ? 'edge-neural-tts'
          : isLocalVieneu
            ? 'local-vieneu'
            : (settings.ttsProvider as SynthesizeBeatResult['provider']),
    };
  }

  if (hasRedisConfigured()) {
    registerTtsWorkerProcessor((payload) => executeUncachedBeatSpeech(payload));
    try {
      return await enqueueTtsBullJob(params);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!/ECONNREFUSED|ENOTFOUND|Connection is closed/i.test(msg)) {
        throw err;
      }
    }
  }

  return ttsSynthesisQueue.enqueue(() => executeUncachedBeatSpeech(params));
}

/**
 * Transcodes a browser-captured WebM stream (Canvas 1080p + Web Audio)
 * into a crisp, universally compatible MP4 (H.264 yuv420p + AAC + faststart)
 * ready for Facebook Reels, TikTok, YouTube Shorts, Zalo, and PowerPoint.
 */
export async function transcodeWebmToMp4(inputBuffer: Buffer): Promise<Buffer> {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ai-video-mp4-'));
  const inPath = path.join(tmpDir, 'input.webm');
  const outPath = path.join(tmpDir, 'output.mp4');

  try {
    await fs.writeFile(inPath, inputBuffer);
    await execFileAsync('ffmpeg', [
      '-y',
      '-i',
      inPath,
      '-c:v',
      'libx264',
      '-preset',
      'fast',
      '-crf',
      '20',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      '128k',
      '-movflags',
      '+faststart',
      outPath,
    ]);
    return await fs.readFile(outPath);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}

export function startTtsWorker(): void { registerTtsWorkerProcessor((payload) => executeUncachedBeatSpeech(payload)); }
