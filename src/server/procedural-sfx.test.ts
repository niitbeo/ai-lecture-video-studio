import { describe, expect, it } from 'vitest';
import {
  SFX_SAMPLE_RATE,
  encodeStereoWavPcm16,
  renderSfxTrackWav,
  synthesizeSfxMono,
  type ProceduralSfxKind,
} from '@/server/procedural-sfx';

describe('procedural-sfx (48 kHz Stereo PCM WAV)', () => {
  const kinds: ProceduralSfxKind[] = [
    'whooshSoft',
    'popSoft',
    'tickCrisp',
    'chimeInsight',
    'markerScratch',
    'chalkTap',
  ];

  it.each(kinds)('synthesizes bounded non-silent mono clip for %s', (kind) => {
    const clip = synthesizeSfxMono(kind, 11);
    expect(clip.length).toBeGreaterThan(SFX_SAMPLE_RATE * 0.04);
    let peak = 0;
    for (let i = 0; i < clip.length; i++) {
      const a = Math.abs(clip[i]);
      if (a > peak) peak = a;
    }
    expect(peak).toBeGreaterThan(0.2);
    expect(peak).toBeLessThanOrEqual(0.95);
  });

  it('encodes valid 48 kHz 16-bit stereo RIFF/WAVE header and mixes cues with throttling', () => {
    const { wavBuffer, placedCount, peak } = renderSfxTrackWav(4.0, [
      { timeSec: 0.2, kind: 'whooshSoft', gain: 0.7 },
      { timeSec: 0.8, kind: 'markerScratch', gain: 0.6, pan: -0.3 },
      { timeSec: 0.9, kind: 'popSoft', gain: 0.5 }, // throttled (< 0.42s after 0.8)
      { timeSec: 1.6, kind: 'chimeInsight', gain: 0.7, pan: 0.25 },
    ]);

    expect(placedCount).toBe(3);
    expect(peak).toBeGreaterThan(0.1);
    expect(peak).toBeLessThanOrEqual(0.99);
    expect(wavBuffer.subarray(0, 4).toString('ascii')).toBe('RIFF');
    expect(wavBuffer.subarray(8, 12).toString('ascii')).toBe('WAVE');
    expect(wavBuffer.readUInt16LE(22)).toBe(2); // stereo
    expect(wavBuffer.readUInt32LE(24)).toBe(SFX_SAMPLE_RATE);
    expect(wavBuffer.readUInt16LE(34)).toBe(16); // 16-bit PCM
  });

  it('encodeStereoWavPcm16 clamps out-of-range floats cleanly', () => {
    const l = new Float32Array([0, 1.5, -1.5, 0.5]);
    const r = new Float32Array([0, -1.5, 1.5, -0.5]);
    const buf = encodeStereoWavPcm16(l, r, 48000);
    expect(buf.byteLength).toBe(44 + 4 * 4);
    expect(buf.readInt16LE(44 + 4)).toBe(32767);
    expect(buf.readInt16LE(44 + 6)).toBe(-32767);
  });
});
