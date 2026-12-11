export interface QueueStatsSnapshot {
  name: string;
  maxConcurrency: number;
  active: number;
  queued: number;
  completed: number;
  failed: number;
  peakActive: number;
  peakQueued: number;
  avgWaitMs: number;
  avgRunMs: number;
}

interface PendingTask {
  run: () => void;
  enqueuedAt: number;
  onPosition?: (pos: number, active: number) => void;
}

export class BoundedJobQueue {
  readonly name: string;
  readonly maxConcurrency: number;
  private active = 0;
  private queue: PendingTask[] = [];
  private completed = 0;
  private failed = 0;
  private peakActive = 0;
  private peakQueued = 0;
  private totalWaitMs = 0;
  private totalRunMs = 0;

  constructor(name: string, maxConcurrency: number) {
    this.name = name;
    this.maxConcurrency = Math.max(1, Math.floor(maxConcurrency));
  }

  enqueue<T>(
    fn: (meta: { waitedMs: number; queuePositionWas: number }) => Promise<T>,
    onQueued?: (position: number, active: number) => void,
  ): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const enqueuedAt = Date.now();
      const initialPos = this.active >= this.maxConcurrency ? this.queue.length + 1 : 0;

      const execute = () => {
        const waitedMs = Date.now() - enqueuedAt;
        this.active += 1;
        if (this.active > this.peakActive) this.peakActive = this.active;
        this.totalWaitMs += waitedMs;
        const startedAt = Date.now();

        Promise.resolve()
          .then(() => fn({ waitedMs, queuePositionWas: initialPos }))
          .then(
            (val) => {
              this.completed += 1;
              this.totalRunMs += Date.now() - startedAt;
              resolve(val);
            },
            (err) => {
              this.failed += 1;
              this.totalRunMs += Date.now() - startedAt;
              reject(err);
            },
          )
          .finally(() => {
            this.active = Math.max(0, this.active - 1);
            this.drain();
          });
      };

      if (this.active < this.maxConcurrency) {
        execute();
      } else {
        this.queue.push({ run: execute, enqueuedAt, onPosition: onQueued });
        if (this.queue.length > this.peakQueued) this.peakQueued = this.queue.length;
        if (onQueued) {
          try {
            onQueued(this.queue.length, this.active);
          } catch {
            // ignore callback errors
          }
        }
      }
    });
  }

  private drain(): void {
    while (this.active < this.maxConcurrency && this.queue.length > 0) {
      const next = this.queue.shift()!;
      // Notify remaining queued jobs of their updated position
      this.queue.forEach((item, idx) => {
        if (item.onPosition) {
          try {
            item.onPosition(idx + 1, this.active + 1);
          } catch {
            // ignore
          }
        }
      });
      next.run();
    }
  }

  getStats(): QueueStatsSnapshot {
    const done = this.completed + this.failed;
    return {
      name: this.name,
      maxConcurrency: this.maxConcurrency,
      active: this.active,
      queued: this.queue.length,
      completed: this.completed,
      failed: this.failed,
      peakActive: this.peakActive,
      peakQueued: this.peakQueued,
      avgWaitMs: done > 0 ? Math.round(this.totalWaitMs / done) : 0,
      avgRunMs: done > 0 ? Math.round(this.totalRunMs / done) : 0,
    };
  }
}

const gQueues = globalThis as unknown as {
  __studioQueues?: {
    mp4: BoundedJobQueue;
    ai: BoundedJobQueue;
    tts: BoundedJobQueue;
  };
};

if (!gQueues.__studioQueues) {
  const maxMp4 = Number.parseInt(process.env.MAX_CONCURRENT_MP4 || '2', 10) || 2;
  const maxAi = Number.parseInt(process.env.MAX_CONCURRENT_AI || '10', 10) || 10;
  const maxTts = Number.parseInt(process.env.MAX_CONCURRENT_TTS || '6', 10) || 6;
  gQueues.__studioQueues = {
    mp4: new BoundedJobQueue('mp4-render', maxMp4),
    ai: new BoundedJobQueue('ai-generation', maxAi),
    tts: new BoundedJobQueue('tts-synthesis', maxTts),
  };
}

export const mp4RenderQueue = gQueues.__studioQueues.mp4;
export const aiGenerationQueue = gQueues.__studioQueues.ai;
export const ttsSynthesisQueue = gQueues.__studioQueues.tts;

export function getAllQueueMetrics(): {
  mp4: QueueStatsSnapshot;
  ai: QueueStatsSnapshot;
  tts: QueueStatsSnapshot;
} {
  return {
    mp4: mp4RenderQueue.getStats(),
    ai: aiGenerationQueue.getStats(),
    tts: ttsSynthesisQueue.getStats(),
  };
}
