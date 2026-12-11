/**
 * Pure-TypeScript Procedural Foley Synthesizer (48 kHz Stereo PCM WAV)
 * Distilled from lemomo-ai/lemo-opuscar (`core/audio/sfx.py` & `styles/whiteboard/demo/mix.py`).
 * Zero Python / numpy / scipy dependencies · < 15ms runtime · Deterministic PRNG.
 */

export const SFX_SAMPLE_RATE = 48000;

export type ProceduralSfxKind =
  | 'whooshSoft'
  | 'popSoft'
  | 'tickCrisp'
  | 'chimeInsight'
  | 'markerScratch'
  | 'chalkTap';

export interface SfxCueEvent {
  /** Event start time in seconds from start of video */
  timeSec: number;
  kind: ProceduralSfxKind;
  /** Linear gain multiplier (default 1.0) */
  gain?: number;
  /** Stereo pan in [-1, 1] (default 0.0) */
  pan?: number;
}

function createPrng(seed = 7): () => number {
  let a = seed | 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussNoise(len: number, rng: () => number): Float32Array {
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    // Fast central-limit approx of N(0, 1)
    const u = rng() + rng() + rng() + rng() - 2;
    out[i] = u * 0.85;
  }
  return out;
}

/** 2nd-order RBJ biquad filter (bandpass / lowpass / highpass) */
function biquadFilter(
  input: Float32Array,
  type: 'bandpass' | 'lowpass' | 'highpass',
  freqHz: number,
  q = 1.0,
  sr = SFX_SAMPLE_RATE,
): Float32Array {
  const f = Math.max(20, Math.min(sr * 0.45, freqHz));
  const w0 = (2 * Math.PI * f) / sr;
  const cosw = Math.cos(w0);
  const sinw = Math.sin(w0);
  const alpha = sinw / (2 * Math.max(0.2, q));

  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let a0 = 1;
  let a1 = 0;
  let a2 = 0;

  if (type === 'bandpass') {
    b0 = alpha;
    b1 = 0;
    b2 = -alpha;
    a0 = 1 + alpha;
    a1 = -2 * cosw;
    a2 = 1 - alpha;
  } else if (type === 'lowpass') {
    b0 = (1 - cosw) / 2;
    b1 = 1 - cosw;
    b2 = (1 - cosw) / 2;
    a0 = 1 + alpha;
    a1 = -2 * cosw;
    a2 = 1 - alpha;
  } else {
    b0 = (1 + cosw) / 2;
    b1 = -(1 + cosw);
    b2 = (1 + cosw) / 2;
    a0 = 1 + alpha;
    a1 = -2 * cosw;
    a2 = 1 - alpha;
  }

  const nb0 = b0 / a0;
  const nb1 = b1 / a0;
  const nb2 = b2 / a0;
  const na1 = a1 / a0;
  const na2 = a2 / a0;

  const out = new Float32Array(input.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < input.length; i++) {
    const x0 = input[i];
    const y0 = nb0 * x0 + nb1 * x1 + nb2 * x2 - na1 * y1 - na2 * y2;
    out[i] = y0;
    x2 = x1;
    x1 = x0;
    y2 = y1;
    y1 = y0;
  }
  return out;
}

function normalizePeak(buf: Float32Array, ceiling = 0.9): Float32Array {
  let peak = 0;
  for (let i = 0; i < buf.length; i++) {
    const a = Math.abs(buf[i]);
    if (a > peak) peak = a;
  }
  if (peak <= 1e-6) return buf;
  const scale = ceiling / peak;
  for (let i = 0; i < buf.length; i++) buf[i] *= scale;
  return buf;
}

/** Synthesize one mono float32 foley clip at 48 kHz */
export function synthesizeSfxMono(kind: ProceduralSfxKind, seed = 7): Float32Array {
  const rng = createPrng(seed);
  const sr = SFX_SAMPLE_RATE;

  switch (kind) {
    case 'whooshSoft': {
      const dur = 0.3;
      const n = Math.round(dur * sr);
      const raw = gaussNoise(n, rng);
      // Gentle breathy mid-band whoosh (avoids harsh consonant-band 3-6kHz hiss)
      const lo = biquadFilter(raw, 'bandpass', 520, 0.9, sr);
      const mid = biquadFilter(raw, 'bandpass', 1250, 1.1, sr);
      const out = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const u = i / n;
        const env = Math.pow(Math.sin(Math.PI * u), 2);
        const sweep = Math.sin(Math.PI * u);
        out[i] = (lo[i] * (1 - 0.35 * sweep) + mid[i] * 0.65 * sweep) * env;
      }
      return normalizePeak(out, 0.85);
    }

    case 'popSoft': {
      const dur = 0.13;
      const n = Math.round(dur * sr);
      const out = new Float32Array(n);
      let phase = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        const freq = 460 + 980 * (t / dur);
        phase += (2 * Math.PI * freq) / sr;
        const att = Math.min(1, t / 0.004);
        const env = att * Math.exp(-t / 0.032);
        out[i] = Math.sin(phase) * env;
      }
      return normalizePeak(out, 0.88);
    }

    case 'tickCrisp': {
      const dur = 0.055;
      const n = Math.round(dur * sr);
      const tr = biquadFilter(gaussNoise(n, rng), 'highpass', 2400, 0.8, sr);
      const out = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        const clickTr = tr[i] * Math.exp(-t / 0.0018) * 0.8;
        const res =
          0.6 * Math.sin(2 * Math.PI * 1450 * t) * Math.exp(-t / 0.014) +
          0.35 * Math.sin(2 * Math.PI * 2900 * t) * Math.exp(-t / 0.009) +
          0.4 * Math.sin(2 * Math.PI * 240 * t) * Math.exp(-t / 0.01);
        out[i] = clickTr + res;
      }
      return normalizePeak(out, 0.85);
    }

    case 'chimeInsight': {
      const dur = 0.72;
      const n = Math.round(dur * sr);
      const out = new Float32Array(n);
      const partials: Array<[number, number, number]> = [
        [880, 1.0, 0.28],
        [1318.5, 0.52, 0.22],
        [1760, 0.28, 0.14],
        [2637, 0.12, 0.08],
      ];
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        const att = Math.min(1, t / 0.006);
        let s = 0;
        for (let k = 0; k < partials.length; k++) {
          const [f, amp, tau] = partials[k];
          s += amp * Math.sin(2 * Math.PI * f * t) * Math.exp(-t / tau);
        }
        out[i] = s * att;
      }
      return normalizePeak(out, 0.82);
    }

    case 'markerScratch': {
      // Ported from lemo-opuscar/styles/whiteboard/demo/mix.py (felt on glossy enamel + hand speed!)
      const dur = 0.24;
      const n = Math.round(dur * sr);
      const raw = gaussNoise(n, rng);
      const hiss = biquadFilter(raw, 'bandpass', 3600, 0.9, sr);
      const body = biquadFilter(raw, 'bandpass', 950, 1.0, sr);
      const nib = biquadFilter(gaussNoise(Math.min(n, 240), rng), 'bandpass', 4200, 1.2, sr);
      const out = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const u = i / n;
        const t = i / sr;
        const handV = 1 - 0.75 * Math.cos(2 * Math.PI * u);
        const env = Math.pow(handV / 1.75, 0.8) * Math.min(1, t / 0.008) * Math.min(1, (dur - t) / 0.016);
        out[i] = (hiss[i] * 0.65 + body[i] * 0.45) * env;
        if (i < nib.length) out[i] += nib[i] * (1 - i / nib.length) * 0.9;
      }
      return normalizePeak(out, 0.8);
    }

    case 'chalkTap': {
      const dur = 0.12;
      const n = Math.round(dur * sr);
      const raw = gaussNoise(n, rng);
      const grit = biquadFilter(raw, 'bandpass', 2700, 1.1, sr);
      const out = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        const env = Math.min(1, t / 0.003) * Math.exp(-t / 0.026);
        const slateBody = Math.sin(2 * Math.PI * 230 * t) * Math.exp(-t / 0.018) * 0.42;
        out[i] = grit[i] * env + slateBody;
      }
      return normalizePeak(out, 0.82);
    }
  }
}

/** Encode stereo Float32Array channels into a valid 16-bit PCM RIFF/WAVE Buffer */
export function encodeStereoWavPcm16(
  left: Float32Array,
  right: Float32Array,
  sampleRate = SFX_SAMPLE_RATE,
): Buffer {
  const numSamples = Math.min(left.length, right.length);
  const numChannels = 2;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numSamples * blockAlign;
  const buf = Buffer.alloc(44 + dataSize);

  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); // PCM fmt chunk size
  buf.writeUInt16LE(1, 20); // PCM linear
  buf.writeUInt16LE(numChannels, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * blockAlign, 28);
  buf.writeUInt16LE(blockAlign, 32);
  buf.writeUInt16LE(16, 34); // bits per sample
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);

  let off = 44;
  for (let i = 0; i < numSamples; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    buf.writeInt16LE(Math.round(l * 32767), off);
    buf.writeInt16LE(Math.round(r * 32767), off + 2);
    off += 4;
  }
  return buf;
}

/**
 * Mixes a list of timed foley events into a full-duration 48 kHz stereo WAV Buffer.
 * Automatically enforces a minimum 0.42s gap between non-transition cues so lecture audio stays clean.
 */
export function renderSfxTrackWav(
  totalDurationSec: number,
  events: readonly SfxCueEvent[],
): { wavBuffer: Buffer; placedCount: number; peak: number } {
  const dur = Math.max(0.5, totalDurationSec);
  const totalSamples = Math.ceil(dur * SFX_SAMPLE_RATE);
  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);

  const clipCache = new Map<ProceduralSfxKind, Float32Array>();
  const getClip = (kind: ProceduralSfxKind) => {
    let c = clipCache.get(kind);
    if (!c) {
      c = synthesizeSfxMono(kind, 7 + kind.length * 13);
      clipCache.set(kind, c);
    }
    return c;
  };

  const sorted = [...events].sort((a, b) => a.timeSec - b.timeSec);
  let lastPlacedTime = -99;
  let placedCount = 0;

  for (const ev of sorted) {
    if (!Number.isFinite(ev.timeSec) || ev.timeSec < 0 || ev.timeSec >= dur - 0.05) continue;
    // Always honor whooshSoft transitions; throttle dense micro-cues to avoid ear fatigue
    if (ev.kind !== 'whooshSoft' && ev.timeSec - lastPlacedTime < 0.42) continue;
    const clip = getClip(ev.kind);
    const startIdx = Math.floor(ev.timeSec * SFX_SAMPLE_RATE);
    const gain = Math.max(0.05, Math.min(1.2, ev.gain ?? 0.85));
    const pan = Math.max(-0.85, Math.min(0.85, ev.pan ?? 0));
    const lGain = Math.cos(((pan + 1) * Math.PI) / 4) * gain;
    const rGain = Math.sin(((pan + 1) * Math.PI) / 4) * gain;

    const endIdx = Math.min(totalSamples, startIdx + clip.length);
    for (let i = startIdx; i < endIdx; i++) {
      const sample = clip[i - startIdx];
      left[i] += sample * lGain;
      right[i] += sample * rGain;
    }
    lastPlacedTime = ev.timeSec;
    placedCount++;
  }

  // Soft-clip safety guard so SFX track itself never clips
  let peak = 0;
  for (let i = 0; i < totalSamples; i++) {
    left[i] = Math.tanh(left[i]);
    right[i] = Math.tanh(right[i]);
    const a = Math.max(Math.abs(left[i]), Math.abs(right[i]));
    if (a > peak) peak = a;
  }

  return {
    wavBuffer: encodeStereoWavPcm16(left, right, SFX_SAMPLE_RATE),
    placedCount,
    peak,
  };
}
