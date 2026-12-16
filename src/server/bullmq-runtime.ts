import fs from 'node:fs/promises';
import path from 'node:path';
import Redis from 'ioredis';
import { Queue, QueueEvents, Worker, type ConnectionOptions, type Job } from 'bullmq';

export const MP4_EXPORTS_DIR = path.join(process.cwd(), 'data', 'mp4-exports');

export interface Mp4BullJobPayload {
  revision: number;
  jobId: string;
  projectId: string;
  baseUrl: string;
  fps: 24 | 30;
}

export interface Mp4BullJobResult {
  filePath: string;
  sizeBytes: number;
}

export interface TtsBullJobPayload {
  text: string;
  voiceId: string;
  rate: number;
}

export interface TtsBullJobResult {
  audioId: string;
  audioUrl: string;
  durationMs: number;
  cached: boolean;
  provider: 'edge-neural-tts' | 'local-vieneu' | 'elevenlabs' | 'fpt-ai' | 'openai-tts' | 'gemini-tts';
}

export interface BullQueueMetrics {
  name: string;
  concurrency: number;
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
}

export interface RedisBullMetricsSnapshot {
  enabled: boolean;
  backend: 'redis-bullmq' | 'in-memory';
  redisStatus: string;
  mp4?: BullQueueMetrics;
  tts?: BullQueueMetrics;
}

export function hasRedisConfigured(): boolean {
  return Boolean((process.env.REDIS_URL || '').trim());
}

export function getBullConnectionOptions(): ConnectionOptions {
  const raw = (process.env.REDIS_URL || 'redis://127.0.0.1:6379').trim();
  const parsed = new URL(raw);
  const dbNum = parsed.pathname && parsed.pathname.length > 1 ? Number.parseInt(parsed.pathname.slice(1), 10) : 0;
  return {
    host: parsed.hostname || '127.0.0.1',
    port: parsed.port ? Number.parseInt(parsed.port, 10) : 6379,
    username: parsed.username ? decodeURIComponent(parsed.username) : undefined,
    password: parsed.password ? decodeURIComponent(parsed.password) : undefined,
    db: Number.isFinite(dbNum) ? dbNum : 0,
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
  };
}

type Mp4ProcessorFn = (payload: Mp4BullJobPayload, job: Job<Mp4BullJobPayload, Mp4BullJobResult>) => Promise<Mp4BullJobResult>;
type TtsProcessorFn = (payload: TtsBullJobPayload, job: Job<TtsBullJobPayload, TtsBullJobResult>) => Promise<TtsBullJobResult>;

const gBull = globalThis as unknown as {
  __studioRedisClient?: Redis;
  __studioMp4Queue?: Queue<Mp4BullJobPayload, Mp4BullJobResult>;
  __studioMp4Events?: QueueEvents;
  __studioMp4Worker?: Worker<Mp4BullJobPayload, Mp4BullJobResult>;
  __studioMp4Handler?: Mp4ProcessorFn;
  __studioTtsQueue?: Queue<TtsBullJobPayload, TtsBullJobResult>;
  __studioTtsEvents?: QueueEvents;
  __studioTtsWorker?: Worker<TtsBullJobPayload, TtsBullJobResult>;
  __studioTtsHandler?: TtsProcessorFn;
};

function getRedisClient(): Redis {
  if (!gBull.__studioRedisClient) {
    const raw = (process.env.REDIS_URL || 'redis://127.0.0.1:6379').trim();
    gBull.__studioRedisClient = new Redis(raw, {
      maxRetriesPerRequest: 2,
      enableReadyCheck: false,
      lazyConnect: false,
    });
    gBull.__studioRedisClient.on('error', () => {
      // Handled gracefully by callers
    });
  }
  return gBull.__studioRedisClient;
}

export async function saveMp4ProgressRedis(jobId: string, progressObj: unknown): Promise<void> {
  if (!hasRedisConfigured() || !jobId) return;
  try {
    const redis = getRedisClient();
    await redis.set(`studio:mp4:progress:${jobId}`, JSON.stringify(progressObj), 'EX', 900);
  } catch {
    // Non-blocking
  }
}

export async function readMp4ProgressRedis<T>(jobId: string): Promise<T | null> {
  if (!hasRedisConfigured() || !jobId) return null;
  try {
    const redis = getRedisClient();
    const raw = await redis.get(`studio:mp4:progress:${jobId}`);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function getMp4Concurrency(): number {
  return Math.max(1, Number.parseInt(process.env.MAX_CONCURRENT_MP4 || '2', 10) || 2);
}

function getTtsConcurrency(): number {
  return Math.max(1, Number.parseInt(process.env.MAX_CONCURRENT_TTS || '6', 10) || 6);
}

function ensureMp4QueueAndEvents() {
  const connection = getBullConnectionOptions();
  if (!gBull.__studioMp4Queue) {
    gBull.__studioMp4Queue = new Queue<Mp4BullJobPayload, Mp4BullJobResult>('studio-mp4-render', {
      connection,
      defaultJobOptions: {
        attempts: 2,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: { count: 100, age: 3600 },
        removeOnFail: { count: 50, age: 7200 },
      },
    });
  }
  if (!gBull.__studioMp4Events) {
    gBull.__studioMp4Events = new QueueEvents('studio-mp4-render', { connection });
  }
  return { queue: gBull.__studioMp4Queue, events: gBull.__studioMp4Events };
}

function ensureTtsQueueAndEvents() {
  const connection = getBullConnectionOptions();
  if (!gBull.__studioTtsQueue) {
    gBull.__studioTtsQueue = new Queue<TtsBullJobPayload, TtsBullJobResult>('studio-tts-synthesis', {
      connection,
      defaultJobOptions: {
        attempts: 2,
        backoff: { type: 'exponential', delay: 1000 },
        removeOnComplete: { count: 300, age: 1800 },
        removeOnFail: { count: 100, age: 3600 },
      },
    });
  }
  if (!gBull.__studioTtsEvents) {
    gBull.__studioTtsEvents = new QueueEvents('studio-tts-synthesis', { connection });
  }
  return { queue: gBull.__studioTtsQueue, events: gBull.__studioTtsEvents };
}

export function registerMp4WorkerProcessor(handler: Mp4ProcessorFn): void {
  gBull.__studioMp4Handler = handler;
  if (!hasRedisConfigured() || process.env.DISABLE_EMBEDDED_WORKERS === '1') return;
  if (!gBull.__studioMp4Worker) {
    gBull.__studioMp4Worker = new Worker<Mp4BullJobPayload, Mp4BullJobResult>(
      'studio-mp4-render',
      async (job) => {
        if (!gBull.__studioMp4Handler) {
          throw new Error('MP4 worker processor chưa được đăng ký.');
        }
        return gBull.__studioMp4Handler(job.data, job);
      },
      {
        connection: getBullConnectionOptions(),
        concurrency: getMp4Concurrency(),
        lockDuration: 180_000,
      },
    );
    gBull.__studioMp4Worker.on('error', () => {});
  }
}

export function registerTtsWorkerProcessor(handler: TtsProcessorFn): void {
  gBull.__studioTtsHandler = handler;
  if (!hasRedisConfigured() || process.env.DISABLE_EMBEDDED_WORKERS === '1') return;
  if (!gBull.__studioTtsWorker) {
    gBull.__studioTtsWorker = new Worker<TtsBullJobPayload, TtsBullJobResult>(
      'studio-tts-synthesis',
      async (job) => {
        if (!gBull.__studioTtsHandler) {
          throw new Error('TTS worker processor chưa được đăng ký.');
        }
        return gBull.__studioTtsHandler(job.data, job);
      },
      {
        connection: getBullConnectionOptions(),
        concurrency: getTtsConcurrency(),
        lockDuration: 90_000,
      },
    );
    gBull.__studioTtsWorker.on('error', () => {});
  }
}

export async function enqueueMp4BullJob(
  payload: Mp4BullJobPayload,
  onQueued?: (position: number, active: number) => void,
): Promise<Buffer> {
  await fs.mkdir(MP4_EXPORTS_DIR, { recursive: true });
  const { queue, events } = ensureMp4QueueAndEvents();
  await events.waitUntilReady();

  const countsBefore = await queue.getJobCounts('waiting', 'active');
  const maxConc = getMp4Concurrency();
  if ((countsBefore.active ?? 0) >= maxConc && onQueued) {
    onQueued((countsBefore.waiting ?? 0) + 1, countsBefore.active ?? maxConc);
  }

  const job = await queue.add(`mp4:${payload.projectId}`, payload, {
    jobId: payload.jobId,
  });
  const result = await job.waitUntilFinished(events, 240_000);
  const buf = await fs.readFile(result.filePath);
  // Remove transient MP4 artifact right after streaming into memory response
  await fs.unlink(result.filePath).catch(() => {});
  return buf;
}

export async function enqueueTtsBullJob(payload: TtsBullJobPayload): Promise<TtsBullJobResult> {
  const { queue, events } = ensureTtsQueueAndEvents();
  await events.waitUntilReady();
  const job = await queue.add('tts-beat', payload);
  return job.waitUntilFinished(events, 90_000);
}

export async function getBullMqMetrics(): Promise<RedisBullMetricsSnapshot> {
  if (!hasRedisConfigured()) {
    return {
      enabled: false,
      backend: 'in-memory',
      redisStatus: 'disabled',
    };
  }
  try {
    const redis = getRedisClient();
    const pong = await Promise.race([
      redis.ping(),
      new Promise<string>((_, rej) => setTimeout(() => rej(new Error('timeout')), 1500)),
    ]);
    const { queue: mp4Q } = ensureMp4QueueAndEvents();
    const { queue: ttsQ } = ensureTtsQueueAndEvents();
    const [mp4Counts, ttsCounts] = await Promise.all([
      mp4Q.getJobCounts('waiting', 'active', 'completed', 'failed', 'delayed'),
      ttsQ.getJobCounts('waiting', 'active', 'completed', 'failed', 'delayed'),
    ]);
    return {
      enabled: true,
      backend: 'redis-bullmq',
      redisStatus: pong === 'PONG' ? 'ready' : String(pong),
      mp4: {
        name: 'studio-mp4-render',
        concurrency: getMp4Concurrency(),
        waiting: mp4Counts.waiting ?? 0,
        active: mp4Counts.active ?? 0,
        completed: mp4Counts.completed ?? 0,
        failed: mp4Counts.failed ?? 0,
        delayed: mp4Counts.delayed ?? 0,
      },
      tts: {
        name: 'studio-tts-synthesis',
        concurrency: getTtsConcurrency(),
        waiting: ttsCounts.waiting ?? 0,
        active: ttsCounts.active ?? 0,
        completed: ttsCounts.completed ?? 0,
        failed: ttsCounts.failed ?? 0,
        delayed: ttsCounts.delayed ?? 0,
      },
    };
  } catch (err) {
    return {
      enabled: false,
      backend: 'in-memory',
      redisStatus: `error:${err instanceof Error ? err.message : 'unreachable'}`,
    };
  }
}
