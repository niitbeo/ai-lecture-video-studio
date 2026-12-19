import { canonicalLectureValue } from '@/core/lecture-review';
import { verifyStoryboardGrounding, isGroundingDocument, resolveEffectiveGroundingMode } from '@/core/source-grounding';
import { lectureContentHash } from '@/server/lecture-preflight';
import { stripProjectMediaTokens } from '@/server/studio-access';
import { withFileLock } from '@/server/file-lock';
import path from 'node:path';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import {
  createStarterReelProject,
  narrationForVoice,
  type LectureVideoProject,
  type TokenUsageRecord,
} from '@/core/video-dsl';
import {
  isServerlessRuntime,
  localFileExists,
  readJsonStorage,
  writeJsonStorage,
} from '@/server/cloud-storage';
import {
  hasPostgresConfigured,
  pgCountProjects,
  pgDeleteAllProjects,
  pgDeleteProject,
  pgGetMeta,
  pgGetProjectById,
  pgListProjects,
  pgListProjectsSummary,
  pgSeedBulkProjects,
  pgSetMeta,
  pgUpsertProject,
  pgMutateProject,
} from '@/server/postgres-db';
import seedDemoProjects from '@/server/seed-demo-projects.json';
import { unlinkProjectsFromAllSeries } from '@/server/series-repository';

interface ProjectsStore {
  projects: LectureVideoProject[];
  tokenHistory: TokenUsageRecord[];
}

const DATA_DIR = path.join(process.cwd(), 'data');
const PROJECTS_PATH = path.join(DATA_DIR, 'projects.json');

function getInitialProjects(): LectureVideoProject[] {
  const seeded = Array.isArray(seedDemoProjects)
    ? (seedDemoProjects as unknown as LectureVideoProject[])
    : [];
  return seeded.length > 0 ? seeded : [createStarterReelProject()];
}

const gRepo = globalThis as unknown as {
  __projectRepoMutex?: Promise<void>;
  __projectLocks?: Map<string, Promise<void>>;
  __pgBootstrapped?: Promise<void>;
};

async function withProjectLock<T>(projectId: string, fn: () => Promise<T>): Promise<T> {
  if (!gRepo.__projectLocks) gRepo.__projectLocks = new Map();
  const prev = gRepo.__projectLocks.get(projectId) ?? Promise.resolve();
  let release!: () => void;
  const next = new Promise<void>((r) => {
    release = r;
  });
  const tail = prev.then(() => next);
  gRepo.__projectLocks.set(projectId, tail);
  await prev.catch(() => {});
  try {
    return await fn();
  } finally {
    release();
    if (gRepo.__projectLocks.get(projectId) === tail) {
      gRepo.__projectLocks.delete(projectId);
    }
  }
}

async function ensurePgBootstrapped(): Promise<void> {
  if (!gRepo.__pgBootstrapped) {
    gRepo.__pgBootstrapped = (async () => {
      const alreadyBootstrapped = await pgGetMeta('pg_bootstrapped');
      if (alreadyBootstrapped === '1') return;
      const count = await pgCountProjects();
      if (count > 0) {
        await pgSetMeta('pg_bootstrapped', '1');
        return;
      }
      // One-time seamless auto-migration from legacy data/projects.json -> PostgreSQL!
      const legacy = await readJsonStorage<Partial<ProjectsStore>>(PROJECTS_PATH, 'projects-store');
      if (legacy && Array.isArray(legacy.projects) && legacy.projects.length > 0) {
        await pgSeedBulkProjects(
          legacy.projects,
          Array.isArray(legacy.tokenHistory) ? legacy.tokenHistory : [],
        );
        await pgSetMeta('pg_bootstrapped', '1');
        return;
      }
      await pgSeedBulkProjects(getInitialProjects(), []);
      await pgSetMeta('pg_bootstrapped', '1');
    })().catch((err) => {
      gRepo.__pgBootstrapped = undefined;
      throw err;
    });
  }
  await gRepo.__pgBootstrapped;
}

async function withRepoMutex<T>(fn: () => Promise<T>): Promise<T> {
  const prev = gRepo.__projectRepoMutex ?? Promise.resolve();
  let release!: () => void;
  const next = new Promise<void>((r) => {
    release = r;
  });
  const tail = prev.then(() => next);
  gRepo.__projectRepoMutex = tail;
  await prev.catch(() => {});
  try {
    return await withFileLock('projects-store',fn);
  } finally {
    release();
    if (gRepo.__projectRepoMutex === tail) {
      gRepo.__projectRepoMutex = undefined;
    }
  }
}

async function loadStore(): Promise<ProjectsStore> {
  const parsed = await readJsonStorage<Partial<ProjectsStore>>(PROJECTS_PATH, 'projects-store');
  if (parsed && Array.isArray(parsed.projects)) {
    return {
      projects: parsed.projects.map((p) => ({ ...p, revision: p.revision ?? 0 })),
      tokenHistory: Array.isArray(parsed.tokenHistory) ? parsed.tokenHistory : [],
    };
  }
  const initial: ProjectsStore = {
    projects: getInitialProjects(),
    tokenHistory: [],
  };
  // NEVER destructively overwrite an existing non-empty projects.json on disk with seed demos!
  const alreadyExists =
    !isServerlessRuntime() &&
    ((await localFileExists(PROJECTS_PATH)) || (await localFileExists(`${PROJECTS_PATH}.backup.json`)));
  if (!alreadyExists) {
    await saveStore(initial).catch(() => {});
  }
  return initial;
}

async function saveStore(store: ProjectsStore): Promise<void> {
  await writeJsonStorage(PROJECTS_PATH, 'projects-store', store);
}

export async function listProjects(): Promise<{
  projects: LectureVideoProject[];
  tokenHistory: TokenUsageRecord[];
}> {
  if (hasPostgresConfigured()) {
    await ensurePgBootstrapped();
    return pgListProjects();
  }
  return loadStore();
}

export async function listProjectsSummary(): Promise<{
  projects: LectureVideoProject[];
  tokenHistory: TokenUsageRecord[];
}> {
  if (hasPostgresConfigured()) {
    await ensurePgBootstrapped();
    return pgListProjectsSummary();
  }
  return loadStore();
}

export async function getProjectById(id: string): Promise<LectureVideoProject | null> {
  if (hasPostgresConfigured()) {
    await ensurePgBootstrapped();
    return pgGetProjectById(id);
  }
  const store = await loadStore();
  return store.projects.find((p) => p.id === id) ?? null;
}

export async function createProject(
  partial: Partial<LectureVideoProject>,
  stableId?: string,
): Promise<LectureVideoProject> {
  const buildNewProject = (): LectureVideoProject => {
    const base = createStarterReelProject();
    const draft = stripProjectMediaTokens(partial);
    const safeTitle = partial.title?.trim() || 'Dự án Video Bài giảng mới';
    const defaultPlaceholderBeats =
      Array.isArray(draft.beats) && draft.beats.length > 0
        ? draft.beats
        : [
            {
              id: 'beat_1',
              title: safeTitle.slice(0, 60),
              visualMode: 'title-card' as const,
              diagramPreset: 'cause-effect-flow' as const,
              diagramLabels: ['Đang chuẩn bị nội dung bài giảng'],
              diagramStage: 0,
              focusX: 0.5,
              focusY: 0.45,
              zoomFrom: 1.0,
              zoomTo: 1.06,
              narration: partial.prompt?.trim()
                ? partial.prompt.trim().slice(0, 140)
                : 'Nhập chủ đề hoặc đính kèm tài liệu rồi bấm Tạo Kịch bản AI.',
              durationMs: 5000,
              annotations: [],
            },
          ];
    return {
      ...base,
      ...draft,
      prompt: draft.prompt ?? '',
      reviewedByTeacher: false,
      teacherReview: undefined,
      revision: 0,
      id: stableId ?? `proj_${crypto.randomBytes(5).toString('hex')}`,
      title: safeTitle,
      beats: defaultPlaceholderBeats,
      updatedAt: new Date().toISOString(),
    };
  };

  if (hasPostgresConfigured()) {
    await ensurePgBootstrapped();
    const project = buildNewProject();
    await pgUpsertProject(project);
    return project;
  }

  return withRepoMutex(async () => {
    const store = await loadStore();
    const project = buildNewProject();
    store.projects.unshift(project);
    await saveStore(store);
    return project;
  });
}

export class ProjectConflictError extends Error {
  constructor() { super('Dự án đã được cập nhật ở nơi khác. Hãy tải lại trước khi lưu để tránh mất thay đổi.'); }
}

export async function updateProject(
  id: string,
  patchOrMutator: Partial<LectureVideoProject> | ((project: LectureVideoProject) => Partial<LectureVideoProject>),
  usageRecord?: TokenUsageRecord,
  reviewHash?: string,
): Promise<LectureVideoProject | null> {
  const merge = (existing: LectureVideoProject): LectureVideoProject => {
    const patch = typeof patchOrMutator === 'function' ? patchOrMutator(existing) : patchOrMutator;
    if (typeof patchOrMutator !== 'function' && (patch.beats || patch.assets) && patch.revision === undefined) throw new ProjectConflictError();
    if (patch.revision !== undefined && patch.revision !== (existing.revision ?? 0)) throw new ProjectConflictError();
    const mergedTokenHistory: TokenUsageRecord[] = [
      ...(existing.tokenHistory ?? (existing.lastTokenUsage ? [existing.lastTokenUsage] : [])),
    ];
    if (Array.isArray(patch.tokenHistory) && patch.tokenHistory.length > 0) {
      const seenKeys = new Set(
        mergedTokenHistory.map(
          (u) => u.eventId || `${u.createdAt ?? ''}|${u.stage}|${u.totalTokens}|${u.note ?? ''}`,
        ),
      );
      for (const rec of patch.tokenHistory) {
        if (!rec || typeof rec.totalTokens !== 'number') continue;
        const key = rec.eventId || `${rec.createdAt ?? ''}|${rec.stage}|${rec.totalTokens}|${rec.note ?? ''}`;
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          mergedTokenHistory.push(rec);
        }
      }
    }
    const trimmedHistory = mergedTokenHistory.slice(-50);
    const updated = {
      ...existing,
      ...stripProjectMediaTokens(patch),
      tokenHistory: trimmedHistory,
      lastTokenUsage: trimmedHistory[trimmedHistory.length - 1] ?? existing.lastTokenUsage,
      id,
      revision: (existing.revision ?? 0) + 1,
      updatedAt: new Date().toISOString(),
    };
    // A retained audio ID belongs to the old spoken script/voice; never approve it for edited speech.
    // Subtitle-only translations (e.g. adding narrationEn/Ja/Zh while voiceId is Vietnamese) keep valid spoken audio intact.
    const oldVoice = existing.voiceId ?? 'vi-VN-NamMinhNeural';
    const nextVoice = updated.voiceId ?? 'vi-VN-NamMinhNeural';
    updated.beats = (updated.beats ?? []).map(beat => {
      const old = existing.beats?.find(b => b.id === beat.id);
      const speechChanged = Boolean(
        old &&
          (narrationForVoice(old, oldVoice) !== narrationForVoice(beat, nextVoice) ||
            oldVoice !== nextVoice ||
            existing.speechRate !== updated.speechRate),
      );
      return speechChanged && beat.audioId === old!.audioId ? { ...beat, audioId: undefined, audioUrl: undefined } : beat;
    });
    const changed = lectureContentHash(existing) !== lectureContentHash(updated);
    updated.teacherReview = changed || patch.reviewedByTeacher === false ? undefined : existing.teacherReview;
    updated.reviewedByTeacher = Boolean(updated.teacherReview && updated.teacherReview.contentHash === lectureContentHash(updated));
    if (changed) updated.groundingReport = verifyStoryboardGrounding({mode:resolveEffectiveGroundingMode({requestedMode:updated.groundingMode,hasTextDocs:updated.assets?.some(isGroundingDocument) ?? false}), beats:updated.beats ?? [], assets:updated.assets ?? []});
    if (reviewHash) {
      if (reviewHash !== lectureContentHash(updated)) throw new ProjectConflictError();
      updated.teacherReview = {contentHash: reviewHash, reviewedAt: new Date().toISOString()};
      updated.reviewedByTeacher = true;
    }
    if (usageRecord && (!usageRecord.eventId || !(existing.tokenHistory ?? []).some((u) => u.eventId === usageRecord.eventId))) {
      updated.lastTokenUsage = usageRecord;
      updated.tokenHistory = [...(existing.tokenHistory ?? (existing.lastTokenUsage ? [existing.lastTokenUsage] : [])), usageRecord].slice(-50);
    }
    return updated;
  };
  if (hasPostgresConfigured()) {
    await ensurePgBootstrapped();
    return pgMutateProject(id, merge, usageRecord);
  }
  return withRepoMutex(async () => {
    const store = await loadStore();
    const idx = store.projects.findIndex((p) => p.id === id);
    if (idx === -1) return null;
    const updated = merge(store.projects[idx]);
    store.projects[idx] = updated;
    if (usageRecord && (!usageRecord.eventId || !store.tokenHistory.some((u) => u.eventId === usageRecord.eventId))) store.tokenHistory = [usageRecord, ...store.tokenHistory].slice(0, 100);
    await saveStore(store);
    return updated;
  });
}

/** Apply only changes relative to a known snapshot under the storage transaction. */
export async function updateProjectFromSnapshot(
  base: LectureVideoProject, patch: Partial<LectureVideoProject>, usage?: TokenUsageRecord,
): Promise<LectureVideoProject | null> {
  const equal = (a: unknown, b: unknown) => JSON.stringify(canonicalLectureValue(a)) === JSON.stringify(canonicalLectureValue(b));
  return updateProject(base.id, current => {
    const changes: Partial<LectureVideoProject> = {};
    for (const key of Object.keys(patch) as (keyof LectureVideoProject)[]) {
      if (key === 'revision' || key === 'teacherReview') continue;
      const value = patch[key];
      if (equal(base[key], value)) continue;
      if (key === 'beats' || key === 'assets') {
        const before = base[key] ?? [], proposed = (value ?? []) as typeof before, now = current[key] ?? [];
        const removed = before.filter(b => !proposed.some(n => n.id === b.id));
        const additions = proposed.filter(b => !before.some(n => n.id === b.id));
        const changed = proposed.filter(b => {const old = before.find(n => n.id === b.id); return old && !equal(old,b);});
        for (const old of [...removed, ...changed.map(b => before.find(n => n.id === b.id)!)]) {
          const live = now.find(n => n.id === old.id), next = proposed.find(n => n.id === old.id);
          if (!equal(live, old) && !equal(live, next)) throw new ProjectConflictError();
        }
        for (const added of additions) { const live = now.find(n => n.id === added.id); if (live && !equal(live, added)) throw new ProjectConflictError(); }
        const orderChanged = !equal(before.filter(b => proposed.some(n => n.id === b.id)).map(b => b.id), proposed.filter(b => before.some(n => n.id === b.id)).map(b => b.id));
        if (orderChanged && !equal(now.map(b => b.id), before.map(b => b.id)) && !equal(now.map(b => b.id), proposed.map(b => b.id))) throw new ProjectConflictError();
        let merged = now.filter(b => !removed.some(n => n.id === b.id)).map(b => changed.find(n => n.id === b.id) ?? b);
        merged = [...merged, ...additions.filter(b => !merged.some(n => n.id === b.id))];
        if (orderChanged) merged.sort((a,b) => proposed.findIndex(n => n.id === a.id) - proposed.findIndex(n => n.id === b.id));
        Object.assign(changes, {[key]:merged});
      } else {
        if (!equal(current[key], base[key]) && !equal(current[key], value)) throw new ProjectConflictError();
        Object.assign(changes, {[key]:value});
      }
    }
    return changes;
  }, usage);
}

export async function approveProject(id: string, revision: number, contentHash: string): Promise<LectureVideoProject | null> {
  return updateProject(id, {revision}, undefined, contentHash);
}

const MODELS_3D_DIR = path.join(process.cwd(), '.data', 'models-3d');

function extract3dModelIdsFromProject(proj?: LectureVideoProject | null): string[] {
  if (!proj || !Array.isArray(proj.beats)) return [];
  const ids = new Set<string>();
  const re = /\/api\/assets-3d\?id=([a-zA-Z0-9_-]{8,64}\.(?:glb|obj|stl))/gi;
  for (const b of proj.beats) {
    if (!b.h5Html) continue;
    for (const m of b.h5Html.matchAll(re)) {
      if (m[1]) ids.add(m[1]);
    }
  }
  return Array.from(ids);
}

async function cleanupOrphan3dModels(candidateIds: string[]): Promise<void> {
  if (candidateIds.length === 0 || isServerlessRuntime()) return;
  try {
    const remaining = await listProjects();
    const stillUsed = new Set<string>();
    for (const p of remaining.projects) {
      for (const id of extract3dModelIdsFromProject(p)) {
        stillUsed.add(id);
      }
    }
    for (const id of candidateIds) {
      if (stillUsed.has(id)) continue;
      if (!/^[a-zA-Z0-9_-]{8,64}\.(?:glb|obj|stl)$/i.test(id)) continue;
      await fs.unlink(path.join(MODELS_3D_DIR, id)).catch(() => {});
    }
  } catch {
    // non-fatal cleanup
  }
}

export async function deleteProject(id: string): Promise<boolean> {
  const target = await getProjectById(id).catch(() => null);
  const candidate3dIds = extract3dModelIdsFromProject(target);

  let deleted = false;
  if (hasPostgresConfigured()) {
    await ensurePgBootstrapped();
    deleted = await pgDeleteProject(id);
  } else {
    deleted = await withRepoMutex(async () => {
      const store = await loadStore();
      const before = store.projects.length;
      store.projects = store.projects.filter((p) => p.id !== id);
      await saveStore(store);
      return store.projects.length < before;
    });
  }

  if (deleted) {
    if (candidate3dIds.length > 0) {
      await cleanupOrphan3dModels(candidate3dIds);
    }
    await unlinkProjectsFromAllSeries([id]).catch(() => {});
  }
  return deleted;
}

export async function clearAllProjects(): Promise<number> {
  let deletedCount = 0;
  if (hasPostgresConfigured()) {
    gRepo.__pgBootstrapped = Promise.resolve();
    deletedCount = await pgDeleteAllProjects();
  } else {
    deletedCount = await withRepoMutex(async () => {
      const store = await loadStore();
      const count = store.projects.length;
      store.projects = [];
      await saveStore(store);
      return count;
    });
  }
  await unlinkProjectsFromAllSeries().catch(() => {});
  return deletedCount;
}
