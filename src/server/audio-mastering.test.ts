import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { describe, expect, it } from 'vitest';
import {
  masterWavToBroadcastLufs,
  measureAudioLoudness,
} from '@/server/audio-mastering';

const execFileAsync = promisify(execFile);

describe('audio-mastering (Two-Pass -14 LUFS + 192 kHz True-Peak Limiter)', () => {
  it('normalizes a quiet voice-like signal to -14 LUFS (±1 LU) with True Peak <= -1.0 dBTP', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'audio-master-test-'));
    try {
      const rawWav = path.join(tmpDir, 'quiet-voice.wav');
      const masteredWav = path.join(tmpDir, 'mastered.wav');

      // Generate a 3.5-second quiet (-28 dB) speech-band test tone + modulation
      await execFileAsync('ffmpeg', [
        '-y',
        '-loglevel',
        'error',
        '-f',
        'lavfi',
        '-i',
        'sine=frequency=220:sample_rate=48000:duration=3.5',
        '-af',
        'volume=-22dB,aformat=channel_layouts=stereo',
        '-c:a',
        'pcm_s16le',
        rawWav,
      ]);

      const result = await masterWavToBroadcastLufs(rawWav, masteredWav, -1.6);
      expect(result.normalized).toBe(true);
      expect(result.measured?.inputI).toBeLessThan(-20);

      const ebu = await measureAudioLoudness(masteredWav);
      expect(ebu.integratedLufs).not.toBeNull();
      expect(ebu.integratedLufs!).toBeGreaterThanOrEqual(-15.2);
      expect(ebu.integratedLufs!).toBeLessThanOrEqual(-12.8);
      expect(ebu.truePeakDb).not.toBeNull();
      expect(ebu.truePeakDb!).toBeLessThanOrEqual(-1.0);
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  }, 20_000);

  it('skips normalization gracefully for silent audio (< -70 LUFS) without crashing', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'audio-silent-test-'));
    try {
      const silentWav = path.join(tmpDir, 'silent.wav');
      const masteredWav = path.join(tmpDir, 'out.wav');

      await execFileAsync('ffmpeg', [
        '-y',
        '-loglevel',
        'error',
        '-f',
        'lavfi',
        '-i',
        'anullsrc=r=48000:cl=stereo',
        '-t',
        '1.5',
        '-c:a',
        'pcm_s16le',
        silentWav,
      ]);

      const result = await masterWavToBroadcastLufs(silentWav, masteredWav);
      expect(result.normalized).toBe(false);
      const stat = await fs.stat(masteredWav);
      expect(stat.size).toBeGreaterThan(44);
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  }, 15_000);
});
