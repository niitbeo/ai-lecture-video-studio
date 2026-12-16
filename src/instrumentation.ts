export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs' && process.env.NEXT_PHASE !== 'phase-production-build') {
    const { startPublicJobWorker } = await import('@/server/public-job-runner');
    startPublicJobWorker();
  }
}
