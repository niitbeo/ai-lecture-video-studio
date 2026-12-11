import path from 'node:path';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import {
  createStarterReelProject,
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
  pgDeleteProject,
  pgGetProjectById,
  pgListProjects,
  pgListProjectsSummary,
  pgSeedBulkProjects,
  pgUpsertProject,
} from '@/server/postgres-db';
import seedDemoProjects from '@/server/seed-demo-projects.json';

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
      const count = await pgCountProjects();
      if (count > 0) return;
      // One-time seamless auto-migration from legacy data/projects.json -> PostgreSQL!
      const legacy = await readJsonStorage<Partial<ProjectsStore>>(PROJECTS_PATH, 'projects-store');
      if (legacy && Array.isArray(legacy.projects) && legacy.projects.length > 0) {
        await pgSeedBulkProjects(
          legacy.projects,
          Array.isArray(legacy.tokenHistory) ? legacy.tokenHistory : [],
        );
        return;
      }
      await pgSeedBulkProjects(getInitialProjects(), []);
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
    return await fn();
  } finally {
    release();
    if (gRepo.__projectRepoMutex === tail) {
      gRepo.__projectRepoMutex = undefined;
    }
  }
}

async function loadStore(): Promise<ProjectsStore> {
  const parsed = await readJsonStorage<Partial<ProjectsStore>>(PROJECTS_PATH, 'projects-store');
  if (parsed && Array.isArray(parsed.projects) && parsed.projects.length > 0) {
    return {
      projects: parsed.projects,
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
): Promise<LectureVideoProject> {
  const buildNewProject = (): LectureVideoProject => {
    const base = createStarterReelProject();
    const safeTitle = partial.title?.trim() || 'Dự án Video Bài giảng mới';
    const defaultPlaceholderBeats =
      Array.isArray(partial.beats) && partial.beats.length > 0
        ? partial.beats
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
      ...partial,
      id: `proj_${crypto.randomBytes(5).toString('hex')}`,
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

export async function updateProject(
  id: string,
  patch: Partial<LectureVideoProject>,
  usageRecord?: TokenUsageRecord,
): Promise<LectureVideoProject | null> {
  if (hasPostgresConfigured()) {
    await ensurePgBootstrapped();
    return withProjectLock(id, async () => {
      const existing = await pgGetProjectById(id);
      if (!existing) return null;
      const updated: LectureVideoProject = {
        ...existing,
        ...patch,
        id,
        updatedAt: new Date().toISOString(),
      };
      if (usageRecord) {
        updated.lastTokenUsage = usageRecord;
        const prevProjHistory = Array.isArray(existing.tokenHistory)
          ? existing.tokenHistory
          : existing.lastTokenUsage
            ? [existing.lastTokenUsage]
            : [];
        updated.tokenHistory = [...prevProjHistory, usageRecord].slice(-50);
      }
      await pgUpsertProject(updated, usageRecord);
      return updated;
    });
  }

  return withRepoMutex(async () => {
    const store = await loadStore();
    const idx = store.projects.findIndex((p) => p.id === id);
    if (idx === -1) return null;

    const updated: LectureVideoProject = {
      ...store.projects[idx],
      ...patch,
      id,
      updatedAt: new Date().toISOString(),
    };
    if (usageRecord) {
      updated.lastTokenUsage = usageRecord;
      const prevProjHistory = Array.isArray(store.projects[idx].tokenHistory)
        ? store.projects[idx].tokenHistory!
        : store.projects[idx].lastTokenUsage
          ? [store.projects[idx].lastTokenUsage!]
          : [];
      updated.tokenHistory = [...prevProjHistory, usageRecord].slice(-50);
      store.tokenHistory.unshift(usageRecord);
      store.tokenHistory = store.tokenHistory.slice(0, 100);
    }
    store.projects[idx] = updated;
    await saveStore(store);
    return updated;
  });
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
      if (store.projects.length === 0) {
        store.projects.push(createStarterReelProject());
      }
      await saveStore(store);
      return store.projects.length < before;
    });
  }

  if (deleted && candidate3dIds.length > 0) {
    await cleanupOrphan3dModels(candidate3dIds);
  }
  return deleted;
}
