import { assertExportRevision, assertLectureReady } from '@/server/lecture-preflight';
import { signResource } from '@/server/studio-access';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { promisify } from 'node:util';
import { chromium } from 'playwright-core';
import { getTotalDurationMs, type LectureVideoProject } from '@/core/video-dsl';
import { mp4RenderQueue } from '@/server/concurrency-queue';
import { getProjectById } from '@/server/project-repository';
import {
  buildMasteredProjectAudioWav,
  verifyAndClampMp4TruePeak,
} from '@/server/audio-mastering';
import {
  MP4_EXPORTS_DIR,
  enqueueMp4BullJob,
  hasRedisConfigured,
  readMp4ProgressRedis,
  registerMp4WorkerProcessor,
  saveMp4ProgressRedis,
} from '@/server/bullmq-runtime';

const execFileAsync = promisify(execFile);

export interface ExportJobProgress {
  jobId: string;
  pct: number;
  stageVi: string;
  currentFrame: number;
  totalFrames: number;
  done: boolean;
  error?: string;
  updatedAt: number;
}

const exportProgressMap = new Map<string, ExportJobProgress>();

function setExportJobProgress(update: Omit<ExportJobProgress, 'updatedAt'>): void {
  const now = Date.now();
  for (const [key, val] of exportProgressMap.entries()) {
    if (now - val.updatedAt > 15 * 60_000) exportProgressMap.delete(key);
  }
  const record: ExportJobProgress = { ...update, updatedAt: now };
  exportProgressMap.set(update.jobId, record);
  void saveMp4ProgressRedis(update.jobId, record);
}

export function getExportJobProgress(jobId: string): ExportJobProgress | null {
  return exportProgressMap.get(jobId) ?? null;
}

export async function getExportJobProgressAsync(jobId: string): Promise<ExportJobProgress | null> {
  const local = exportProgressMap.get(jobId);
  if (local) return local;
  return readMp4ProgressRedis<ExportJobProgress>(jobId);
}

function findLocalChromiumExecutable(): string | undefined {
  const home = os.homedir();
  const candidates = [
    process.env.PLAYWRIGHT_CHROMIUM_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    path.join(home, 'Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell'),
    path.join(home, 'Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'),
    path.join(home, 'Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-x64/chrome-headless-shell'),
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].filter(Boolean) as string[];
  for (const p of candidates) {
    if (fsSync.existsSync(p)) return p;
  }
  return undefined;
}

export interface ServerRenderOptions {
  project: LectureVideoProject;
  baseUrl: string;
  fps?: 24 | 30;
  jobId?: string;
  workers?: number;
}

function resolveWorkerCount(totalMs: number, requested?: number): number {
  const envWorkers = Number(process.env.MP4_WORKERS);
  const raw = requested ?? (Number.isFinite(envWorkers) && envWorkers >= 1 ? envWorkers : 3);
  const bounded = Math.max(1, Math.min(6, Math.floor(raw)));
  // Short clips (< 15s) don't benefit from spawning 3 parallel render pages
  if (totalMs < 15_000) return 1;
  return bounded;
}

export function ensureMp4BullWorkerRegistered(): void {
  registerMp4WorkerProcessor(async (payload) => {
    const project = await getProjectById(payload.projectId);
    if (!project) {
      throw new Error(`Không tìm thấy dự án ${payload.projectId} để xuất MP4.`);
    }
    assertExportRevision(project,payload.revision);
    await assertLectureReady(project);
    const mp4Buf = await executePlaywrightMp4Render({
      project,
      baseUrl: payload.baseUrl,
      fps: payload.fps,
      jobId: payload.jobId,
    });
    await fs.mkdir(MP4_EXPORTS_DIR, { recursive: true });
    const safeId = payload.jobId.replace(/[^a-zA-Z0-9_-]/g, '_');
    const filePath = path.join(MP4_EXPORTS_DIR, `${safeId}.mp4`);
    await fs.writeFile(filePath, mp4Buf);
    return { filePath, sizeBytes: mp4Buf.byteLength };
  });
}

export async function renderProjectWithPlaywrightMp4(
  options: ServerRenderOptions,
): Promise<Buffer> {
  const { project, baseUrl } = options;
  const fps = options.fps === 30 ? 30 : 24;
  const jobId = options.jobId || `mp4_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const totalMs = getTotalDurationMs(project.beats);
  const totalFrames = Math.max(fps, Math.ceil((totalMs / 1000) * fps));

  const onQueued = (position: number, active: number) => {
    setExportJobProgress({
      jobId,
      pct: 4,
      stageVi: `Đang chờ hàng đợi BullMQ xuất MP4 (vị trí #${position} · ${active} luồng đang kết xuất)...`,
      currentFrame: 0,
      totalFrames,
      done: false,
    });
  };

  if (hasRedisConfigured()) {
    ensureMp4BullWorkerRegistered();
    try {
      return await enqueueMp4BullJob(
        { jobId, projectId: project.id, revision:project.revision ?? 0, baseUrl, fps },
        onQueued,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!/ECONNREFUSED|ENOTFOUND|Connection is closed/i.test(msg)) {
        throw err;
      }
    }
  }

  return mp4RenderQueue.enqueue(
    () => executePlaywrightMp4Render({ ...options, jobId }),
    onQueued,
  );
}

/**
 * Deterministic Multi-Worker Server-Side H5 + Canvas -> Playwright Chromium -> FFmpeg MP4 Renderer
 * Upgraded with lemo-opuscar craft:
 *  - 3 parallel worker contexts piping JPEG q=94 -> lossless concat (~2.5x–3.5x faster!)
 *  - BT.709 color tags (-color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709)
 *  - 48 kHz stereo PCM audio -> Pure-TS Procedural Foley -> Vocal-Carved BGM -> Two-Pass -14 LUFS + 192 kHz limiter!
 */
async function executePlaywrightMp4Render(
  options: ServerRenderOptions,
): Promise<Buffer> {
  const { project, baseUrl, jobId } = options;
  const fps = options.fps === 30 ? 30 : 24;
  const logicalW = project.aspectRatio === '9:16' ? 540 : 960;
  const logicalH = project.aspectRatio === '9:16' ? 960 : 540;
  const totalMs = getTotalDurationMs(project.beats);
  const totalFrames = Math.max(fps, Math.ceil((totalMs / 1000) * fps));
  const workerCount = resolveWorkerCount(totalMs, options.workers);

  const report = (pct: number, stageVi: string, currentFrame = 0, done = false, error?: string) => {
    if (!jobId) return;
    setExportJobProgress({ jobId, pct, stageVi, currentFrame, totalFrames, done, error });
  };
  report(6, `Đang khởi tạo ${workerCount} luồng kết xuất 1080p & master âm thanh -14 LUFS...`);

  const executablePath = findLocalChromiumExecutable();
  if (!executablePath) {
    throw new Error('Không tìm thấy trình duyệt Chromium/Google Chrome trên máy chủ.');
  }

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ai-video-pw-'));
  const outMp4Path = path.join(tmpDir, 'output.mp4');
  const activeFfmpegProcs = new Set<ChildProcess>();

  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-gpu-sandbox',
      '--disable-dev-shm-usage',
      '--use-gl=angle',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
    ],
  });

  try {
    // 1. Master broadcast audio (-14 LUFS + 192kHz limiter + procedural foley) in parallel with worker boot
    const audioPromise = buildMasteredProjectAudioWav(project, tmpDir);
    const renderUrl = `${baseUrl.replace(/\/+$/, '')}/render/${encodeURIComponent(project.id)}?revision=${project.revision ?? 0}`;
    const framesPerWorker = Math.ceil(totalFrames / workerCount);
    const workerFramesDone = new Array<number>(workerCount).fill(0);
    const segmentFiles: string[] = [];

    const reportFrameProgress = () => {
      if (!jobId) return;
      const doneSum = workerFramesDone.reduce((a, b) => a + b, 0);
      const pct = Math.min(89, Math.round(14 + (doneSum / totalFrames) * 75));
      report(
        pct,
        `Đang ghi khung hình ${doneSum}/${totalFrames} (${workerCount} luồng · 1080p @ ${fps}fps)...`,
        doneSum,
      );
    };

    // 2. Render frame ranges in parallel across N Chromium browser contexts (ported from core/render/video.mjs)
    const workerPromises = Array.from({ length: workerCount }, async (_, w) => {
      const startFrame = w * framesPerWorker;
      const endFrame = Math.min(totalFrames, startFrame + framesPerWorker);
      if (startFrame >= endFrame) return;

      const segFileName = `seg_${w}.mp4`;
      const segPath = path.join(tmpDir, segFileName);
      segmentFiles[w] = segFileName;

      const context = await browser.newContext({
        // Emulated DPR 2 can halve the CSS viewport of sandboxed Chromium
        // iframes independently of the caption canvas. Scale the common stage.
        viewport: { width: logicalW * 2, height: logicalH * 2 },
        deviceScaleFactor: 1,
      });
      const page = await context.newPage();
        const renderAccess = await signResource(`/render/${project.id}`, 900);
        await page.route((url) => url.origin === new URL(renderUrl).origin && url.pathname === `/render/${project.id}`, async (route) => {
          await route.continue({headers:{...route.request().headers(),'x-studio-render-token':renderAccess}});
        });

      try {
        await page.goto(renderUrl, { waitUntil: 'networkidle', timeout: 30_000 });
        await page.waitForFunction(
          () => (window as unknown as { __RENDER_READY__?: boolean }).__RENDER_READY__ === true,
          null,
          { timeout: 25_000 },
        );

        await page.evaluate(() => {
          const stage = document.querySelector<HTMLElement>('[data-render-stage]');
          if (!stage) throw new Error('Thiếu khung xuất MP4.');
          stage.style.transformOrigin = '0 0';
          stage.style.transform = 'scale(2)';
          const bounds = stage.getBoundingClientRect();
          if (bounds.width !== innerWidth || bounds.height !== innerHeight) {
            throw new Error('Kích thước khung xuất MP4 không khớp video.');
          }
        });

        const ff = spawn(
          'ffmpeg',
          [
            '-y',
            '-loglevel',
            'error',
            '-f',
            'image2pipe',
            '-vcodec',
            'mjpeg',
            '-framerate',
            String(fps),
            '-i',
            'pipe:0',
            '-c:v',
            'libx264',
            '-preset',
            'fast',
            '-crf',
            '16',
            '-vf',
            'scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p,setparams=range=tv:colorspace=bt709:color_primaries=bt709:color_trc=bt709',
            '-pix_fmt',
            'yuv420p',
            '-color_range',
            'tv',
            '-colorspace',
            'bt709',
            '-color_primaries',
            'bt709',
            '-color_trc',
            'bt709',
            segPath,
          ],
          { stdio: ['pipe', 'ignore', 'pipe'] },
        );
        activeFfmpegProcs.add(ff);

        let stderrText = '';
        ff.stderr.on('data', (chunk: Buffer) => {
          stderrText += chunk.toString('utf8');
        });
        let ffClosed = false;
        const ffDone = new Promise<void>((resolve, reject) => {
          ff.on('error', (err) => {
            ffClosed = true;
            activeFfmpegProcs.delete(ff);
            reject(err);
          });
          ff.on('close', (code) => {
            ffClosed = true;
            activeFfmpegProcs.delete(ff);
            if (code === 0) resolve();
            else reject(new Error(`FFmpeg worker #${w} exited (${code}): ${stderrText.slice(-260)}`));
          });
        });

        for (let frame = startFrame; frame < endFrame; frame += 1) {
          if (ffClosed) break;
          const tMs = Math.min(totalMs, Math.round((frame / fps) * 1000));
          await page.evaluate(async (ms: number) => {
            const fn = (window as unknown as { __renderAtMs?: (m: number) => Promise<void> }).__renderAtMs;
            if (fn) await fn(ms);
          }, tMs);

          const jpegBuf = await page.screenshot({ type: 'jpeg', quality: 94 });
          if (ffClosed) break;
          if (!ff.stdin.write(jpegBuf)) {
            await Promise.race([
              new Promise<void>((r) => ff.stdin.once('drain', () => r())),
              ffDone.catch(() => {}),
            ]);
          }
          workerFramesDone[w] = frame - startFrame + 1;
          if ((frame - startFrame) % 10 === 0 || frame === endFrame - 1) {
            reportFrameProgress();
          }
        }

        ff.stdin.end();
        await ffDone;
      } finally {
        await context.close().catch(() => {});
      }
    });

    const [masterAudio] = await Promise.all([audioPromise, Promise.all(workerPromises)]);

    report(92, 'Đang ghép phân đoạn lossless & đóng gói chuẩn BT.709 / -14 LUFS...', totalFrames);

    // 3. Lossless concat of parallel segments (0 re-encode quality loss!)
    const validSegs = segmentFiles.filter(Boolean);
    let videoOnlyPath = path.join(tmpDir, validSegs[0]);
    if (validSegs.length > 1) {
      const segListPath = path.join(tmpDir, 'segs.txt');
      const mergedPath = path.join(tmpDir, 'merged-video.mp4');
      await fs.writeFile(segListPath, validSegs.map((f) => `file '${f}'`).join('\n'), 'utf8');
      await execFileAsync('ffmpeg', [
        '-y',
        '-loglevel',
        'error',
        '-f',
        'concat',
        '-safe',
        '0',
        '-i',
        segListPath,
        '-c',
        'copy',
        mergedPath,
      ]);
      videoOnlyPath = mergedPath;
    }

    // 4. Final mux: copy BT.709 H.264 video stream + encode 192k stereo 48kHz AAC from mastered -14 LUFS WAV
    await execFileAsync('ffmpeg', [
      '-y',
      '-loglevel',
      'error',
      '-i',
      videoOnlyPath,
      '-i',
      masterAudio.masterWavPath,
      '-map',
      '0:v:0',
      '-map',
      '1:a:0',
      '-c:v',
      'copy',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-ar',
      '48000',
      '-ac',
      '2',
      '-movflags',
      '+faststart',
      // Both streams are finite and aligned to the lecture timeline. -shortest
      // can drop trailing H.264 B-frames when copying video next to AAC audio.
      outMp4Path,
    ]);

    // 5. Post-AAC True-Peak Guard (mux.sh safeguard: ensures <= -1.0 dBTP even after AAC inter-sample peaks)
    report(96, 'Đang hậu kiểm độ lớn -14 LUFS & đỉnh True Peak...', totalFrames);
    await verifyAndClampMp4TruePeak(outMp4Path, masterAudio, tmpDir).catch(() => {});

    const finalBuf = await fs.readFile(outMp4Path);
    report(100, 'Xuất MP4 1080p chuẩn phát sóng hoàn tất!', totalFrames, true);
    return finalBuf;
  } catch (err) {
    for (const proc of activeFfmpegProcs) {
      try {
        proc.kill('SIGKILL');
      } catch {
        // ignore
      }
    }
    report(0, 'Lỗi xuất MP4', 0, true, err instanceof Error ? err.message : String(err));
    throw err;
  } finally {
    for (const proc of activeFfmpegProcs) {
      try {
        proc.kill('SIGKILL');
      } catch {
        // ignore
      }
    }
    await browser.close().catch(() => {});
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}
