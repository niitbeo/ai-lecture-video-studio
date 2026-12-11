import React from 'react';
import { getTotalDurationMs } from '@/core/video-dsl';
import { listProjects } from '@/server/project-repository';
import { listApiKeys, readEmbedPolicy } from '@/server/public-api-auth';
import ApiDocsPortal, { type DocsProjectSummary } from '@/components/ApiDocsPortal';

export const dynamic = 'force-dynamic';

export default async function ApiDocsPage() {
  const [{ projects }, keys, embedPolicy] = await Promise.all([
    listProjects(),
    listApiKeys(),
    readEmbedPolicy(),
  ]);

  const initialProjects: DocsProjectSummary[] = projects.map((p) => ({
    id: p.id,
    title: p.title,
    domain: p.domain,
    aspectRatio: p.aspectRatio,
    beatCount: p.beats.length,
    audioReadyCount: p.beats.filter((b) => Boolean(b.audioId || b.audioUrl)).length,
    durationMs: getTotalDurationMs(p.beats),
  }));

  return (
    <ApiDocsPortal
      initialProjects={initialProjects}
      initialKeys={keys}
      initialEmbedPolicy={embedPolicy}
    />
  );
}
