import { hasCurrentApproval, lectureContentHash } from '@/server/lecture-preflight';
import { authorizeProjectMedia, embedVersionKey } from '@/server/studio-access';
import React from 'react';
import type { AspectRatio, SubtitleLanguageMode } from '@/core/video-dsl';
import { getProjectById } from '@/server/project-repository';
import { findApiKeyByRaw, readEmbedPolicy } from '@/server/public-api-auth';
import EmbedLecturePlayer from '@/components/EmbedLecturePlayer';

export const dynamic = 'force-dynamic';

export default async function EmbedProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { projectId } = await params;
  const sp = await searchParams;
  const pick = (k: string) => {
    const v = sp[k];
    return Array.isArray(v) ? v[0] : v;
  };

  const policy = await readEmbedPolicy();
  if (!policy.publicByLink) {
    const token = pick('token') || pick('apiKey') || '';
    const keyRec = token ? await findApiKeyByRaw(token) : null;
    if (!keyRec || keyRec.revokedAt || !keyRec.scopes.includes('embed')) {
      return (
        <div
          style={{
            width: '100vw',
            height: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#070c18',
            color: '#f8fafc',
            fontFamily: 'system-ui, sans-serif',
            padding: 24,
            textAlign: 'center',
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>Bài giảng đang yêu cầu mã nhúng (API Key)</h2>
            <p style={{ marginTop: 8, color: '#94a3b8', fontSize: 13 }}>
              Quản trị viên đã tắt chế độ nhúng công khai theo link. Vui lòng truyền thêm{' '}
              <code>?apiKey=alv_live_...</code> có quyền <code>embed</code>.
            </p>
          </div>
        </div>
      );
    }
  }

  const project = await getProjectById(projectId);
  if (!project) {
    return (
      <div
        style={{
          width: '100vw',
          height: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#070c18',
          color: '#f8fafc',
          fontFamily: 'system-ui, sans-serif',
          padding: 24,
          textAlign: 'center',
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: 18 }}>Không tìm thấy bài giảng</h2>
          <p style={{ marginTop: 8, color: '#94a3b8', fontSize: 13 }}>
            Mã bài giảng <code>{projectId}</code> không tồn tại hoặc đã bị xóa.
          </p>
        </div>
      </div>
    );
  }

  const version = pick('version');
  if (version ? version !== await embedVersionKey(project.id, lectureContentHash(project)) : !hasCurrentApproval(project)) {
    return <main role="status">Liên kết không khớp bài hiện tại. Hãy lấy mã nhúng mới.</main>;
  }
  const ratioRaw = pick('ratio');
  const initialRatio: AspectRatio | undefined =
    ratioRaw === '16:9' || ratioRaw === '9:16' ? ratioRaw : undefined;

  const subRaw = pick('sub');
  const validSubs = ['vi', 'en', 'ja', 'zh', 'bilingual', 'bilingual-ja', 'bilingual-zh', 'off'];
  const initialSub =
    subRaw && validSubs.includes(subRaw)
      ? (subRaw as SubtitleLanguageMode | 'off')
      : undefined;

  const showControls = pick('controls') !== '0';
  const showBrand = pick('brand') !== '0';
  const startBeatIndex = Math.max(0, Number.parseInt(pick('startBeat') || '0', 10) || 0);

  return (
    <EmbedLecturePlayer
      project={await authorizeProjectMedia(project)}
      initialRatio={initialRatio}
      initialSub={initialSub}
      showControls={showControls}
      showBrand={showBrand}
      startBeatIndex={startBeatIndex}
    />
  );
}
