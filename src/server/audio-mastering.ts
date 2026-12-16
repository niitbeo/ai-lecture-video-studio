/**
 * Broadcast Audio Mastering Pipeline (ported from lemomo-ai/lemo-opuscar `core/render/mux.sh`)
 *
 * 1. Lossless 48 kHz Stereo PCM WAV concatenation (zero intermediate lossy MP3 double-compression).
 * 2. Pure-TS Procedural Foley mixing at subtle -18 dB under narration.
 * 3. Vocal-Carved BGM Auto-Ducking: carves 300 Hz – 4 kHz (-4 dB at 1.6 kHz) & high-passes < 65 Hz
 *    on the music bed BEFORE sidechain compression so the lecturer's voice stays razor-clear.
 * 4. Two-Pass EBU R128 `loudnorm` (-14 LUFS, TP -1.2, LRA 11, linear=true) + 192 kHz 4x oversampled
 *    look-ahead true-peak limiter (`alimiter=limit=-1.6dB:latency=1`) preventing AAC inter-sample clipping.
 * 5. Post-AAC `ebur128` verification with automatic ceiling clamp retry (`-c:v copy`, up to 3 attempts).
 */

import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { getTotalDurationMs, type LectureVideoProject } from '@/core/video-dsl';
import { TTS_CACHE_DIR } from '@/server/tts-ffmpeg';
import {
  renderSfxTrackWav,
  type ProceduralSfxKind,
  type SfxCueEvent,
} from '@/server/procedural-sfx';

const execFileAsync = promisify(execFile);

export interface LoudnormMeasurements {
  inputI: number;
  inputTp: number;
  inputLra: number;
  inputThresh: number;
  targetOffset: number;
}

export interface Ebur128Summary {
  integratedLufs: number | null;
  lra: number | null;
  truePeakDb: number | null;
}

export interface MasteredAudioResult {
  /** Final mastered 48 kHz stereo PCM WAV ready for AAC muxing */
  masterWavPath: string;
  /** Un-normalized mixed 48 kHz WAV kept for optional post-AAC limiter re-runs */
  preMasterWavPath: string;
  /** True when two-pass loudnorm was applied (false for truly silent tracks < -70 LUFS) */
  normalized: boolean;
  loudnormFilter: string;
  measured?: LoudnormMeasurements;
}

function dbToLinear(db: number): string {
  return Math.pow(10, db / 20).toFixed(4);
}

export function buildTruePeakLimiterFilter(ceilingDb = -1.6): string {
  return `aresample=192000,alimiter=limit=${dbToLinear(ceilingDb)}:attack=10:release=200:level=disabled:latency=1,aresample=48000`;
}

/** Measure integrated loudness, LRA, and true peak using FFmpeg `ebur128=peak=true`. */
export async function measureAudioLoudness(filePath: string): Promise<Ebur128Summary> {
  const { stderr } = await execFileAsync('ffmpeg', [
    '-hide_banner',
    '-nostats',
    '-i',
    filePath,
    '-vn',
    '-af',
    'ebur128=peak=true',
    '-f',
    'null',
    '-',
  ]);

  // Parse the Summary block at the end of ebur128 stderr
  const summaryIdx = stderr.lastIndexOf('Summary:');
  const block = summaryIdx >= 0 ? stderr.slice(summaryIdx) : stderr;
  const iMatch = block.match(/\bI:\s*(-?\d+(?:\.\d+)?)\s*LUFS/i);
  const lraMatch = block.match(/\bLRA:\s*(-?\d+(?:\.\d+)?)\s*LU\b/i);
  const peakMatch = block.match(/\bPeak:\s*(-?\d+(?:\.\d+)?)\s*dBFS/i);

  return {
    integratedLufs: iMatch ? parseFloat(iMatch[1]) : null,
    lra: lraMatch ? parseFloat(lraMatch[1]) : null,
    truePeakDb: peakMatch ? parseFloat(peakMatch[1]) : null,
  };
}

/** Run Pass 1 of FFmpeg `loudnorm` and extract JSON loudness telemetry. */
export async function measureLoudnormPass1(
  inputPath: string,
  preFilter = '',
): Promise<LoudnormMeasurements | null> {
  const af = `${preFilter}loudnorm=I=-14:TP=-1.2:LRA=11:print_format=json`;
  const { stderr } = await execFileAsync('ffmpeg', [
    '-hide_banner',
    '-nostats',
    '-i',
    inputPath,
    '-af',
    af,
    '-f',
    'null',
    '-',
  ]);
  const jsonMatch = stderr.match(/\{[\s\S]*?"input_i"[\s\S]*?\}/);
  if (!jsonMatch) return null;
  try {
    const parsed = JSON.parse(jsonMatch[0]) as Record<string, string>;
    const vals = {
      inputI: parseFloat(parsed.input_i),
      inputTp: parseFloat(parsed.input_tp),
      inputLra: parseFloat(parsed.input_lra),
      inputThresh: parseFloat(parsed.input_thresh),
      targetOffset: parseFloat(parsed.target_offset),
    };
    if (!Object.values(vals).every((v) => Number.isFinite(v))) {
      return null;
    }
    return vals;
  } catch {
    return null;
  }
}

/**
 * Apply Broadcast Two-Pass -14 LUFS Loudness Normalization + 192 kHz True-Peak Limiter
 * to any WAV/MP3 input file and output a clean 48 kHz stereo PCM WAV.
 */
export async function masterWavToBroadcastLufs(
  inputWavPath: string,
  outputWavPath: string,
  ceilingDb = -1.6,
): Promise<MasteredAudioResult> {
  let preFilter = '';
  let measured = await measureLoudnormPass1(inputWavPath);

  // Guard clipped mixes (> 0 LUFS) identically to lemo-opuscar mux.sh lines 78-86
  if (measured && measured.inputI > 0) {
    const attenDb = (measured.inputI + 14).toFixed(2);
    preFilter = `volume=-${attenDb}dB,`;
    measured = await measureLoudnormPass1(inputWavPath, preFilter);
  }

  // Silence / extremely quiet audio (< -70 LUFS) skips normalization gracefully
  if (!measured || measured.inputI <= -69.5) {
    await execFileAsync('ffmpeg', [
      '-y',
      '-loglevel',
      'error',
      '-i',
      inputWavPath,
      '-ar',
      '48000',
      '-ac',
      '2',
      '-c:a',
      'pcm_s16le',
      outputWavPath,
    ]);
    return {
      masterWavPath: outputWavPath,
      preMasterWavPath: inputWavPath,
      normalized: false,
      loudnormFilter: 'anull',
    };
  }

  const loudnormFilter =
    `${preFilter}loudnorm=I=-14:TP=-1.2:LRA=11:` +
    `measured_I=${measured.inputI}:measured_TP=${measured.inputTp}:` +
    `measured_LRA=${measured.inputLra}:measured_thresh=${measured.inputThresh}:` +
    `offset=${measured.targetOffset}:linear=true`;

  const fullChain = `${loudnormFilter},${buildTruePeakLimiterFilter(ceilingDb)}`;
  await execFileAsync('ffmpeg', [
    '-y',
    '-loglevel',
    'error',
    '-i',
    inputWavPath,
    '-af',
    fullChain,
    '-ar',
    '48000',
    '-ac',
    '2',
    '-c:a',
    'pcm_s16le',
    outputWavPath,
  ]);

  return {
    masterWavPath: outputWavPath,
    preMasterWavPath: inputWavPath,
    normalized: true,
    loudnormFilter,
    measured,
  };
}

function mapStyleDefaultRevealSfx(artStyleId?: string): ProceduralSfxKind {
  if (artStyleId === 'edu-whiteboard' || artStyleId === 'classic-whiteboard') return 'markerScratch';
  if (artStyleId === 'edu-chalkboard') return 'chalkTap';
  if (artStyleId === 'edu-blueprint' || artStyleId === 'edu-case-dossier') return 'tickCrisp';
  return 'popSoft';
}

/**
 * Builds the complete broadcast-ready 48 kHz stereo PCM WAV audio track for a project:
 * Voice (lossless 48kHz WAV concat) + Subtle Procedural Foley (-18 dB) + Optional Vocal-Carved BGM + Two-Pass -14 LUFS Mastering.
 */
export async function buildMasteredProjectAudioWav(
  project: LectureVideoProject,
  tmpDir: string,
  extraSceneCues: readonly SfxCueEvent[] = [],
): Promise<MasteredAudioResult> {
  const listLines: string[] = [];

  for (let i = 0; i < project.beats.length; i += 1) {
    const beat = project.beats[i];
    const segPath = path.join(tmpDir, `voice_${String(i).padStart(3, '0')}.wav`);
    const targetSec = (Math.max(1000, beat.durationMs) / 1000).toFixed(3);
    const cachedMp3 = beat.audioId ? path.join(TTS_CACHE_DIR, `${beat.audioId}.mp3`) : null;
    if (beat.narration?.trim() && (!cachedMp3 || !fsSync.existsSync(cachedMp3))) throw new Error(`${beat.title}: thiếu giọng đọc; không thay bằng đoạn im lặng khi xuất bài giảng.`);

    if (cachedMp3 && fsSync.existsSync(cachedMp3)) {
      await execFileAsync('ffmpeg', [
        '-y',
        '-loglevel',
        'error',
        '-i',
        cachedMp3,
        '-af',
        `apad=whole_dur=${targetSec}`,
        '-t',
        targetSec,
        '-ar',
        '48000',
        '-ac',
        '2',
        '-c:a',
        'pcm_s16le',
        segPath,
      ]);
    } else {
      await execFileAsync('ffmpeg', [
        '-y',
        '-loglevel',
        'error',
        '-f',
        'lavfi',
        '-i',
        'anullsrc=r=48000:cl=stereo',
        '-t',
        targetSec,
        '-c:a',
        'pcm_s16le',
        segPath,
      ]);
    }
    listLines.push(`file '${segPath.replace(/'/g, "'\\''")}'`);
  }

  const listPath = path.join(tmpDir, 'voice-list.txt');
  const voiceWavPath = path.join(tmpDir, 'voice-concat.wav');
  await fs.writeFile(listPath, listLines.join('\n'), 'utf8');
  await execFileAsync('ffmpeg', [
    '-y',
    '-loglevel',
    'error',
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    listPath,
    '-c',
    'copy',
    voiceWavPath,
  ]);

  let currentWavPath = voiceWavPath;
  const totalSec = Math.max(1.5, getTotalDurationMs(project.beats) / 1000);

  // Mix subtle Pure-TS Procedural Foley at beat boundaries & key animation reveals (-18 dB under voice)
  if (project.sfxEnabled !== false && project.beats.length > 0) {
    const sfxEvents: SfxCueEvent[] = [...extraSceneCues];
    const styleReveal = mapStyleDefaultRevealSfx(project.artStyleId);
    let cursorSec = 0;
    for (let i = 0; i < project.beats.length; i += 1) {
      const durSec = Math.max(1.0, project.beats[i].durationMs / 1000);
      if (i > 0) {
        sfxEvents.push({ timeSec: Math.max(0.05, cursorSec - 0.14), kind: 'whooshSoft', gain: 0.72, pan: 0 });
      }
      // Subtle style-matched accent near the primary visual reveal (~18% into beat)
      if (durSec >= 3.5 && extraSceneCues.length === 0) {
        sfxEvents.push({
          timeSec: cursorSec + Math.min(1.4, durSec * 0.2),
          kind: i === project.beats.length - 1 ? 'chimeInsight' : styleReveal,
          gain: i === project.beats.length - 1 ? 0.62 : 0.48,
          pan: i % 2 === 0 ? -0.18 : 0.18,
        });
      }
      cursorSec += durSec;
    }

    if (sfxEvents.length > 0) {
      try {
        const sfxWavPath = path.join(tmpDir, 'procedural-sfx.wav');
        const withSfxPath = path.join(tmpDir, 'mix-voice-sfx.wav');
        const rendered = renderSfxTrackWav(totalSec, sfxEvents);
        if (rendered.placedCount > 0) {
          await fs.writeFile(sfxWavPath, rendered.wavBuffer);
          await execFileAsync('ffmpeg', [
            '-y',
            '-loglevel',
            'error',
            '-i',
            currentWavPath,
            '-i',
            sfxWavPath,
            '-filter_complex',
            // -18 dB subtle bed (0.125 linear) so narration always dominates effortlessly
            '[1:a]volume=0.125[sfx];[0:a][sfx]amix=inputs=2:duration=first:normalize=0[out]',
            '-map',
            '[out]',
            '-ar',
            '48000',
            '-ac',
            '2',
            '-c:a',
            'pcm_s16le',
            withSfxPath,
          ]);
          currentWavPath = withSfxPath;
        }
      } catch {
        // Non-blocking fallback to clean voice track
      }
    }
  }

  // Mix optional local BGM with Vocal-Band Carve EQ (300 Hz - 4 kHz dipped) + Sidechain Auto-Ducking
  const bgmTrack = project.bgmTrack;
  if (bgmTrack && bgmTrack !== 'none') {
    const bgmFile = path.join(process.cwd(), 'public', 'bgm', `${bgmTrack}.mp3`);
    if (fsSync.existsSync(bgmFile)) {
      const mixedBgmPath = path.join(tmpDir, 'mix-with-bgm.wav');
      const fadeOutStart = Math.max(0.5, totalSec - 1.4).toFixed(2);
      try {
        await execFileAsync('ffmpeg', [
          '-y',
          '-loglevel',
          'error',
          '-i',
          currentWavPath,
          '-stream_loop',
          '-1',
          '-i',
          bgmFile,
          '-filter_complex',
          // Highpass <65Hz + carve 1.6kHz (-4dB vocal pocket) + gentle fade + sidechain duck under narration!
          `[0:a]asplit=2[voice][sc];[1:a]aformat=sample_rates=48000:channel_layouts=stereo,highpass=f=65,equalizer=f=1600:t=q:w=1.2:g=-4,volume=0.15,afade=t=in:d=0.8,afade=t=out:st=${fadeOutStart}:d=1.4[bgm];[bgm][sc]sidechaincompress=threshold=0.025:ratio=5:attack=35:release=450[ducked];[voice][ducked]amix=inputs=2:duration=first:normalize=0[out]`,
          '-map',
          '[out]',
          '-t',
          totalSec.toFixed(3),
          '-ar',
          '48000',
          '-ac',
          '2',
          '-c:a',
          'pcm_s16le',
          mixedBgmPath,
        ]);
        currentWavPath = mixedBgmPath;
      } catch {
        // Non-blocking fallback to voice+sfx track
      }
    }
  }

  const finalMasterWav = path.join(tmpDir, 'master-14lufs.wav');
  return masterWavToBroadcastLufs(currentWavPath, finalMasterWav, -1.6);
}

/**
 * Post-AAC True-Peak Guard (ported from lemo-opuscar `mux.sh` lines 128-140):
 * AAC encoding can create inter-sample peaks slightly above -1 dBTP. If detected, re-encodes
 * ONLY the audio stream (`-c:v copy`, <1s) with a lowered 192 kHz limiter ceiling (up to 3 retries).
 */
export async function verifyAndClampMp4TruePeak(
  mp4Path: string,
  masterInfo: MasteredAudioResult,
  tmpDir: string,
): Promise<Ebur128Summary> {
  let summary = await measureAudioLoudness(mp4Path);
  if (!masterInfo.normalized) return summary;

  let ceilDb = -1.6;
  for (let retry = 0; retry < 3; retry++) {
    if (summary.truePeakDb === null || summary.truePeakDb <= -1.0) break;
    ceilDb = Number((ceilDb - (summary.truePeakDb + 1.3)).toFixed(2));
    const clampedMp4 = path.join(tmpDir, `clamped_${retry}.mp4`);
    const audioFilter = `${masterInfo.loudnormFilter},${buildTruePeakLimiterFilter(ceilDb)}`;
    await execFileAsync('ffmpeg', [
      '-y',
      '-loglevel',
      'error',
      '-i',
      mp4Path,
      '-i',
      masterInfo.preMasterWavPath,
      '-filter_complex',
      `[1:a]${audioFilter}[a]`,
      '-map',
      '0:v:0',
      '-map',
      '[a]',
      '-c:v',
      'copy',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-movflags',
      '+faststart',
      // Preserve every already-rendered video packet during audio re-mastering.
      clampedMp4,
    ]);
    await fs.rename(clampedMp4, mp4Path);
    summary = await measureAudioLoudness(mp4Path);
  }
  return summary;
}
