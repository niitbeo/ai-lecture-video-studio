import os from 'node:os';
import { NextResponse } from 'next/server';
import { getAllQueueMetrics } from '@/server/concurrency-queue';
import { getBullMqMetrics } from '@/server/bullmq-runtime';
import { getPgPool, hasPostgresConfigured, pgCountProjects } from '@/server/postgres-db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const mem = process.memoryUsage();
  const queues = getAllQueueMetrics();
  const bullmq = await getBullMqMetrics();

  let postgres: {
    configured: boolean;
    totalCount?: number;
    idleCount?: number;
    waitingCount?: number;
    projectCount?: number;
  } = { configured: false };

  if (hasPostgresConfigured()) {
    try {
      const pool = getPgPool();
      const projectCount = await pgCountProjects();
      postgres = {
        configured: true,
        totalCount: pool.totalCount,
        idleCount: pool.idleCount,
        waitingCount: pool.waitingCount,
        projectCount,
      };
    } catch {
      postgres = { configured: true };
    }
  }

  return NextResponse.json({
    ok: true,
    timestamp: new Date().toISOString(),
    uptimeSec: Math.round(process.uptime()),
    cpuCores: os.cpus().length,
    memory: {
      rssMb: Math.round(mem.rss / (1024 * 1024)),
      heapUsedMb: Math.round(mem.heapUsed / (1024 * 1024)),
      heapTotalMb: Math.round(mem.heapTotal / (1024 * 1024)),
    },
    postgres,
    bullmq,
    queues,
  });
}
