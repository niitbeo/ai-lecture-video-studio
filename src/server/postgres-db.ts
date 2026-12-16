import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Pool, type PoolClient } from 'pg';
import type {
  AspectRatio,
  BeatVisualMode,
  BgmTrackId,
  BrandPaletteId,
  DiagramPreset,
  IngestedAsset,
  LectureDepthPreset,
  LectureVideoProject,
  PhotoOverlayMode,
  RevealAnimationPreset,
  StudioBrandKit,
  SubtitleLanguageMode,
  SubtitlePreset,
  TitleMotionPreset,
  TokenUsageRecord,
  TransitionStyle,
  UniversityFacultyId,
  VectorAnnotation,
  VideoBeat,
  VideoStylePreset,
  VideoThemeId,
  VisualArtStyleId,
  VisualMixMode,
  VoiceId,
} from '@/core/video-dsl';

const ASSETS_DIR = path.join(process.cwd(), 'data', 'assets');

const gPg = globalThis as unknown as {
  __studioPgPool?: Pool;
  __studioPgReady?: Promise<void>;
};

export function hasPostgresConfigured(): boolean {
  return Boolean((process.env.DATABASE_URL || '').trim());
}

export function getPgPool(): Pool {
  if (!gPg.__studioPgPool) {
    const connectionString = (process.env.DATABASE_URL || '').trim();
    const maxPool = Math.max(4, Number.parseInt(process.env.PG_POOL_MAX || '30', 10) || 30);
    gPg.__studioPgPool = new Pool({
      connectionString,
      max: maxPool,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
      statement_timeout: 15_000,
    });
    gPg.__studioPgPool.on('error', () => {
      // Prevent idle client socket disconnects from crashing Node.js process
    });
  }
  return gPg.__studioPgPool;
}

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS studio_tasks (
  id TEXT PRIMARY KEY,
  payload JSONB NOT NULL,
  done BOOLEAN NOT NULL DEFAULT false,
  ready_at BIGINT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_studio_tasks_pending ON studio_tasks (done, ready_at);

CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  domain TEXT NOT NULL DEFAULT 'auto',
  prompt TEXT NOT NULL DEFAULT '',
  aspect_ratio TEXT NOT NULL DEFAULT '16:9',
  style_preset TEXT NOT NULL DEFAULT 'slide-lecture',
  theme_id TEXT NOT NULL DEFAULT 'midnight-tech',
  subtitle_preset TEXT NOT NULL DEFAULT 'reel-beige',
  subtitle_mode TEXT NOT NULL DEFAULT 'vi',
  subtitle_bottom_pct DOUBLE PRECISION NOT NULL DEFAULT 3,
  voice_id TEXT NOT NULL DEFAULT 'vi-VN-NamMinhNeural',
  speech_rate DOUBLE PRECISION NOT NULL DEFAULT 1.0,
  target_duration_sec INTEGER NOT NULL DEFAULT 90,
  depth_preset TEXT,
  visual_mix_mode TEXT,
  bgm_track TEXT,
  transition_style TEXT,
  brand_kit JSONB,
  last_token_usage JSONB,
  token_history JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS project_beats (
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  beat_order INTEGER NOT NULL,
  beat_id TEXT NOT NULL,
  title TEXT NOT NULL,
  visual_mode TEXT NOT NULL DEFAULT 'diagram-2d',
  asset_id TEXT,
  compare_asset_id TEXT,
  photo_overlay TEXT,
  title_motion_preset TEXT,
  diagram_preset TEXT NOT NULL DEFAULT 'cause-effect-flow',
  diagram_labels JSONB NOT NULL DEFAULT '[]'::jsonb,
  diagram_stage INTEGER NOT NULL DEFAULT 0,
  h5_html TEXT,
  h5_template_id TEXT,
  image_query TEXT,
  image_source TEXT,
  archetype_id TEXT,
  focus_x DOUBLE PRECISION NOT NULL DEFAULT 0.5,
  focus_y DOUBLE PRECISION NOT NULL DEFAULT 0.45,
  zoom_from DOUBLE PRECISION NOT NULL DEFAULT 1.0,
  zoom_to DOUBLE PRECISION NOT NULL DEFAULT 1.12,
  narration TEXT NOT NULL DEFAULT '',
  narration_en TEXT,
  narration_ja TEXT,
  narration_zh TEXT,
  duration_ms INTEGER NOT NULL DEFAULT 5000,
  audio_url TEXT,
  audio_id TEXT,
  annotations JSONB NOT NULL DEFAULT '[]'::jsonb,
  PRIMARY KEY (project_id, beat_order)
);

CREATE TABLE IF NOT EXISTS project_assets (
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  asset_order INTEGER NOT NULL,
  asset_id TEXT NOT NULL,
  name TEXT NOT NULL,
  kind TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_path TEXT,
  data_url TEXT,
  extracted_text TEXT,
  width INTEGER,
  height INTEGER,
  size_bytes INTEGER,
  saved_vision_pct INTEGER,
  compression_stats JSONB,
  PRIMARY KEY (project_id, asset_order)
);

CREATE TABLE IF NOT EXISTS token_usage_ledger (
  id BIGSERIAL PRIMARY KEY,
  project_id TEXT,
  record JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE token_usage_ledger ADD COLUMN IF NOT EXISTS event_id TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_token_usage_event ON token_usage_ledger(event_id);

CREATE TABLE IF NOT EXISTS studio_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS api_keys (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  key_prefix TEXT NOT NULL,
  key_hash TEXT NOT NULL UNIQUE,
  scopes JSONB NOT NULL DEFAULT '["read","embed","export","generate"]'::jsonb,
  allowed_origins JSONB NOT NULL DEFAULT '["*"]'::jsonb,
  rate_limit_rpm INTEGER NOT NULL DEFAULT 60,
  request_count BIGINT NOT NULL DEFAULT 0,
  last_used_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS api_jobs (
  id TEXT PRIMARY KEY,
  api_key_id TEXT,
  type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued',
  pct INTEGER NOT NULL DEFAULT 0,
  stage_vi TEXT NOT NULL DEFAULT 'Đang xếp hàng xử lý...',
  project_id TEXT,
  webhook_url TEXT,
  webhook_secret TEXT,
  webhook_status TEXT,
  result_json JSONB,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS textbook_series (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  short_code TEXT NOT NULL,
  domain TEXT NOT NULL DEFAULT 'auto',
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS studio_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_projects_updated_at ON projects (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_beats_project ON project_beats (project_id, beat_order);
CREATE INDEX IF NOT EXISTS idx_assets_project ON project_assets (project_id, asset_order);
CREATE INDEX IF NOT EXISTS idx_token_ledger_created ON token_usage_ledger (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_api_keys_hash ON api_keys (key_hash);
CREATE INDEX IF NOT EXISTS idx_api_jobs_created ON api_jobs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_textbook_series_updated ON textbook_series (updated_at DESC);
ALTER TABLE projects ADD COLUMN IF NOT EXISTS revision INTEGER NOT NULL DEFAULT 0;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS faculty_id TEXT;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS art_style_id TEXT;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS brand_palette_id TEXT;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS reveal_animation TEXT;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS grounding_mode TEXT;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS grounding_report JSONB;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS series_id TEXT;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS series_section_id TEXT;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS episode_code TEXT;
ALTER TABLE project_beats ADD COLUMN IF NOT EXISTS narration_zh TEXT;
ALTER TABLE project_beats ADD COLUMN IF NOT EXISTS scene_kind TEXT;
ALTER TABLE project_beats ADD COLUMN IF NOT EXISTS layout_rhythm TEXT;
ALTER TABLE project_beats ADD COLUMN IF NOT EXISTS simulation_family TEXT;
ALTER TABLE project_beats ADD COLUMN IF NOT EXISTS stage_shell TEXT;
ALTER TABLE project_beats ADD COLUMN IF NOT EXISTS visual_concept TEXT;
ALTER TABLE project_beats ADD COLUMN IF NOT EXISTS animation_action TEXT;
ALTER TABLE project_beats ADD COLUMN IF NOT EXISTS engine_hint TEXT;
ALTER TABLE project_beats ADD COLUMN IF NOT EXISTS source_ref TEXT;
ALTER TABLE project_beats ADD COLUMN IF NOT EXISTS source_anchor TEXT;
ALTER TABLE project_beats ADD COLUMN IF NOT EXISTS source_excerpt TEXT;
ALTER TABLE project_beats ADD COLUMN IF NOT EXISTS visual_continuity JSONB;
ALTER TABLE project_beats ADD COLUMN IF NOT EXISTS visual_plan JSONB;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS appearance_mode TEXT;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS sfx_enabled BOOLEAN;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS reviewed_by_teacher BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS teacher_review JSONB;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS project_mode TEXT;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS shared_stage_html TEXT;
ALTER TABLE project_assets ADD COLUMN IF NOT EXISTS source_coverage JSONB;
`;

export async function ensurePgSchema(): Promise<void> {
  if (!gPg.__studioPgReady) {
    gPg.__studioPgReady = (async () => {
      const pool = getPgPool();
      await pool.query(SCHEMA_SQL);
    })().catch((err) => {
      gPg.__studioPgReady = undefined;
      throw err;
    });
  }
  await gPg.__studioPgReady;
}

function extFromMime(mime: string): string {
  const m = mime.toLowerCase();
  if (m.includes('png')) return 'png';
  if (m.includes('webp')) return 'webp';
  if (m.includes('gif')) return 'gif';
  if (m.includes('svg')) return 'svg';
  return 'jpg';
}

/**
 * Externalizes image base64 data URLs to deduplicated files under data/assets/
 * so PostgreSQL rows stay tiny, fast, and free of multi-MB base64 blobs.
 */
async function externalizeAssetDataUrl(
  dataUrl?: string,
): Promise<{ filePath: string | null; inlineDataUrl: string | null }> {
  if (!dataUrl || !dataUrl.startsWith('data:')) {
    return { filePath: null, inlineDataUrl: dataUrl ?? null };
  }
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) {
    return { filePath: null, inlineDataUrl: dataUrl };
  }
  const mime = match[1];
  const b64 = match[2];
  // Only externalize payloads > 4 KB (keeps tiny icons inline if any)
  if (b64.length < 5500) {
    return { filePath: null, inlineDataUrl: dataUrl };
  }
  try {
    const buf = Buffer.from(b64, 'base64');
    const hash = crypto.createHash('sha1').update(buf).digest('hex').slice(0, 20);
    const filename = `${hash}.${extFromMime(mime)}`;
    const fullPath = path.join(ASSETS_DIR, filename);
    await fs.mkdir(ASSETS_DIR, { recursive: true });
    try {
      await fs.access(fullPath);
    } catch {
      const tmpPath = `${fullPath}.${process.pid}.${Date.now()}.tmp`;
      await fs.writeFile(tmpPath, buf);
      await fs.rename(tmpPath, fullPath);
    }
    return { filePath: filename, inlineDataUrl: null };
  } catch {
    return { filePath: null, inlineDataUrl: dataUrl };
  }
}

async function hydrateAssetDataUrl(
  filePath: string | null,
  inlineDataUrl: string | null,
  mimeType: string,
): Promise<string | undefined> {
  if (inlineDataUrl) return inlineDataUrl;
  if (!filePath) return undefined;
  try {
    const safeName = path.basename(filePath);
    const buf = await fs.readFile(path.join(ASSETS_DIR, safeName));
    return `data:${mimeType || 'image/jpeg'};base64,${buf.toString('base64')}`;
  } catch {
    return undefined;
  }
}

interface ProjectRow {
  revision?: number;
  id: string;
  title: string;
  domain: string;
  prompt: string;
  aspect_ratio: string;
  style_preset: string;
  theme_id: string;
  faculty_id?: string | null;
  art_style_id?: string | null;
  brand_palette_id?: string | null;
  reveal_animation?: string | null;
  subtitle_preset: string;
  subtitle_mode: string;
  subtitle_bottom_pct: number;
  voice_id: string;
  speech_rate: number;
  target_duration_sec: number;
  depth_preset: string | null;
  visual_mix_mode: string | null;
  bgm_track: string | null;
  sfx_enabled?: boolean | null;
  appearance_mode?: string | null;
  reviewed_by_teacher?: boolean | null;
  teacher_review?: { contentHash: string; reviewedAt: string } | null;
  transition_style: string | null;
  brand_kit: StudioBrandKit | null;
  last_token_usage: TokenUsageRecord | null;
  token_history: TokenUsageRecord[] | null;
  grounding_mode?: string | null;
  grounding_report?: LectureVideoProject['groundingReport'] | null;
  series_id?: string | null;
  series_section_id?: string | null;
  episode_code?: string | null;
  project_mode?: string | null;
  shared_stage_html?: string | null;
  updated_at: Date | string;
}

interface BeatRow {
  project_id: string;
  beat_order: number;
  beat_id: string;
  title: string;
  visual_mode: string;
  asset_id: string | null;
  compare_asset_id: string | null;
  photo_overlay: string | null;
  title_motion_preset: string | null;
  diagram_preset: string;
  diagram_labels: string[] | null;
  diagram_stage: number;
  h5_html: string | null;
  h5_template_id: string | null;
  image_query: string | null;
  image_source: string | null;
  archetype_id: string | null;
  scene_kind?: string | null;
  layout_rhythm?: string | null;
  simulation_family?: string | null;
  stage_shell?: string | null;
  visual_concept?: string | null;
  animation_action?: string | null;
  engine_hint?: string | null;
  source_ref?: string | null;
  source_anchor?: string | null;
  source_excerpt?: string | null;
  visual_continuity?: VideoBeat['visualContinuity'] | null;
  visual_plan?: VideoBeat['visualPlan'] | null;
  focus_x: number;
  focus_y: number;
  zoom_from: number;
  zoom_to: number;
  narration: string;
  narration_en: string | null;
  narration_ja: string | null;
  narration_zh?: string | null;
  duration_ms: number;
  audio_url: string | null;
  audio_id: string | null;
  annotations: VectorAnnotation[] | null;
}

interface AssetRow {
  project_id: string;
  asset_order: number;
  asset_id: string;
  name: string;
  kind: string;
  mime_type: string;
  file_path: string | null;
  data_url: string | null;
  extracted_text: string | null;
  width: number | null;
  height: number | null;
  size_bytes: number | null;
  saved_vision_pct: number | null;
  compression_stats: IngestedAsset['compressionStats'] | null;
  source_coverage?: IngestedAsset['sourceCoverage'] | null;
}

function rowToBeat(r: BeatRow): VideoBeat {
  return {
    id: r.beat_id,
    title: r.title,
    visualMode: r.visual_mode as BeatVisualMode,
    assetId: r.asset_id ?? undefined,
    compareAssetId: r.compare_asset_id ?? undefined,
    photoOverlay: (r.photo_overlay as PhotoOverlayMode | null) ?? undefined,
    titleMotionPreset: (r.title_motion_preset as TitleMotionPreset | null) ?? undefined,
    diagramPreset: (r.diagram_preset || 'cause-effect-flow') as DiagramPreset,
    diagramLabels: Array.isArray(r.diagram_labels) ? r.diagram_labels : [],
    diagramStage: r.diagram_stage ?? 0,
    h5Html: r.h5_html ?? undefined,
    h5TemplateId: r.h5_template_id ?? undefined,
    imageQuery: r.image_query ?? undefined,
    imageSource: (r.image_source as VideoBeat['imageSource']) ?? undefined,
    archetypeId: r.archetype_id ?? undefined,
    sceneKind: (r.scene_kind as VideoBeat['sceneKind']) ?? undefined,
    layoutRhythm: (r.layout_rhythm as VideoBeat['layoutRhythm']) ?? undefined,
    simulationFamily: (r.simulation_family as VideoBeat['simulationFamily']) ?? undefined,
    stageShell: (r.stage_shell as VideoBeat['stageShell']) ?? undefined,
    visualConcept: r.visual_concept ?? undefined,
    animationAction: r.animation_action ?? undefined,
    engineHint: r.engine_hint ?? undefined,
    sourceRef: r.source_ref ?? undefined,
    sourceAnchor: r.source_anchor ?? undefined,
    sourceExcerpt: r.source_excerpt ?? undefined,
    visualContinuity: r.visual_continuity ?? undefined,
    visualPlan: r.visual_plan ?? undefined,
    focusX: r.focus_x ?? 0.5,
    focusY: r.focus_y ?? 0.45,
    zoomFrom: r.zoom_from ?? 1.0,
    zoomTo: r.zoom_to ?? 1.12,
    narration: r.narration ?? '',
    narrationEn: r.narration_en ?? undefined,
    narrationJa: r.narration_ja ?? undefined,
    narrationZh: r.narration_zh ?? undefined,
    durationMs: r.duration_ms ?? 5000,
    audioUrl: r.audio_url ?? undefined,
    audioId: r.audio_id ?? undefined,
    annotations: Array.isArray(r.annotations) ? r.annotations : [],
  };
}

async function rowToAsset(r: AssetRow): Promise<IngestedAsset> {
  const dataUrl = await hydrateAssetDataUrl(r.file_path, r.data_url, r.mime_type);
  return {
    id: r.asset_id,
    name: r.name,
    kind: r.kind as IngestedAsset['kind'],
    mimeType: r.mime_type,
    dataUrl,
    extractedText: r.extracted_text ?? undefined,
    width: r.width ?? undefined,
    height: r.height ?? undefined,
    sizeBytes: r.size_bytes ?? 0,
    savedVisionPct: r.saved_vision_pct ?? undefined,
    compressionStats: r.compression_stats ?? undefined,
    sourceCoverage: r.source_coverage ?? undefined,
  };
}

function assembleProject(
  p: ProjectRow,
  beats: VideoBeat[],
  assets: IngestedAsset[],
): LectureVideoProject {
  return {
    id: p.id,
    revision: p.revision ?? 0,
    title: p.title,
    domain: p.domain,
    prompt: p.prompt,
    aspectRatio: (p.aspect_ratio === '9:16' ? '9:16' : '16:9') as AspectRatio,
    stylePreset: (p.style_preset || 'slide-lecture') as VideoStylePreset,
    themeId: (p.theme_id || 'midnight-tech') as VideoThemeId,
    facultyId: (p.faculty_id as UniversityFacultyId | null) ?? undefined,
    artStyleId: (p.art_style_id as VisualArtStyleId | null) ?? undefined,
    brandPaletteId: (p.brand_palette_id as BrandPaletteId | null) ?? undefined,
    appearanceMode: (p.appearance_mode as LectureVideoProject['appearanceMode'] | null) ?? undefined,
    revealAnimation: (p.reveal_animation as RevealAnimationPreset | null) ?? undefined,
    subtitlePreset: (p.subtitle_preset || 'reel-beige') as SubtitlePreset,
    subtitleMode: (p.subtitle_mode || 'vi') as SubtitleLanguageMode,
    subtitleBottomPct: typeof p.subtitle_bottom_pct === 'number' ? p.subtitle_bottom_pct : 3,
    voiceId: (p.voice_id || 'vi-VN-NamMinhNeural') as VoiceId,
    speechRate: typeof p.speech_rate === 'number' ? p.speech_rate : 1.0,
    targetDurationSec: p.target_duration_sec ?? 90,
    depthPreset: (p.depth_preset as LectureDepthPreset | null) ?? undefined,
    visualMixMode: (p.visual_mix_mode as VisualMixMode | null) ?? undefined,
    bgmTrack: (p.bgm_track as BgmTrackId | null) ?? undefined,
    sfxEnabled: typeof p.sfx_enabled === 'boolean' ? p.sfx_enabled : undefined,
    transitionStyle: (p.transition_style as TransitionStyle | null) ?? undefined,
    brandKit: p.brand_kit ?? undefined,
    assets,
    beats,
    reviewedByTeacher: Boolean(p.reviewed_by_teacher),
    teacherReview: p.teacher_review ?? undefined,
    lastTokenUsage: p.last_token_usage ?? undefined,
    tokenHistory: Array.isArray(p.token_history) ? p.token_history : undefined,
    groundingMode: (p.grounding_mode as LectureVideoProject['groundingMode']) ?? undefined,
    groundingReport: p.grounding_report ?? undefined,
    seriesId: p.series_id ?? undefined,
    seriesSectionId: p.series_section_id ?? undefined,
    episodeCode: p.episode_code ?? undefined,
    projectMode: p.project_mode === 'simulation' ? 'simulation' : p.project_mode === 'lecture' ? 'lecture' : undefined,
    sharedStageHtml: p.shared_stage_html ?? undefined,
    updatedAt:
      p.updated_at instanceof Date ? p.updated_at.toISOString() : String(p.updated_at),
  };
}

export async function pgCountProjects(): Promise<number> {
  await ensurePgSchema();
  const res = await getPgPool().query<{ count: string }>('SELECT COUNT(*)::text AS count FROM projects');
  return Number.parseInt(res.rows[0]?.count ?? '0', 10) || 0;
}

export async function pgGetMeta(key: string): Promise<string | null> {
  await ensurePgSchema();
  const res = await getPgPool().query<{ value: string }>('SELECT value FROM studio_meta WHERE key = $1', [key]);
  return res.rows[0]?.value ?? null;
}

export async function pgSetMeta(key: string, value: string): Promise<void> {
  await ensurePgSchema();
  await getPgPool().query(
    `INSERT INTO studio_meta (key, value, updated_at)
     VALUES ($1, $2, NOW())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
    [key, value],
  );
}

export async function pgDeleteAllProjects(): Promise<number> {
  await ensurePgSchema();
  const pool = getPgPool();
  const res = await pool.query('DELETE FROM projects');
  await pgSetMeta('pg_bootstrapped', '1');
  return res.rowCount ?? 0;
}

export async function pgListProjects(): Promise<{
  projects: LectureVideoProject[];
  tokenHistory: TokenUsageRecord[];
}> {
  await ensurePgSchema();
  const pool = getPgPool();
  const [projRes, beatRes, assetRes, ledgerRes] = await Promise.all([
    pool.query<ProjectRow>('SELECT * FROM projects ORDER BY updated_at DESC'),
    pool.query<BeatRow>('SELECT * FROM project_beats ORDER BY project_id, beat_order ASC'),
    pool.query<AssetRow>('SELECT * FROM project_assets ORDER BY project_id, asset_order ASC'),
    pool.query<{ record: TokenUsageRecord }>(
      'SELECT record FROM token_usage_ledger ORDER BY created_at DESC LIMIT 100',
    ),
  ]);

  const beatsByProj = new Map<string, VideoBeat[]>();
  for (const br of beatRes.rows) {
    const arr = beatsByProj.get(br.project_id) ?? [];
    arr.push(rowToBeat(br));
    beatsByProj.set(br.project_id, arr);
  }

  const assetsByProj = new Map<string, IngestedAsset[]>();
  const hydratedAssets = await Promise.all(
    assetRes.rows.map(async (ar) => ({ projectId: ar.project_id, asset: await rowToAsset(ar) })),
  );
  for (const item of hydratedAssets) {
    const arr = assetsByProj.get(item.projectId) ?? [];
    arr.push(item.asset);
    assetsByProj.set(item.projectId, arr);
  }

  const projects = projRes.rows.map((p) =>
    assembleProject(p, beatsByProj.get(p.id) ?? [], assetsByProj.get(p.id) ?? []),
  );
  const tokenHistory = ledgerRes.rows.map((r) => r.record);
  return { projects, tokenHistory };
}

/**
 * Ultra-lightweight Home Hub listing query:
 * - Only loads h5_html & image binary for the SINGLE hero thumbnail beat per project!
 * - Strips heavy non-hero h5_html + extracted_text + unused image binaries (cuts bandwidth 70–85% for 400 users!).
 */
export async function pgListProjectsSummary(): Promise<{
  projects: LectureVideoProject[];
  tokenHistory: TokenUsageRecord[];
}> {
  await ensurePgSchema();
  const pool = getPgPool();
  const [projRes, beatMetaRes, assetMetaRes, ledgerRes] = await Promise.all([
    pool.query<ProjectRow>('SELECT * FROM projects ORDER BY updated_at DESC'),
    pool.query<Omit<BeatRow, 'h5_html'> & { has_h5: boolean }>(
      `SELECT project_id, beat_order, beat_id, title, visual_mode, asset_id, compare_asset_id,
              photo_overlay, title_motion_preset, diagram_preset, diagram_labels, diagram_stage,
              (h5_html IS NOT NULL AND length(h5_html) > 20) AS has_h5,
              h5_template_id, image_query, image_source, archetype_id, scene_kind, layout_rhythm,
              simulation_family, stage_shell, visual_concept, animation_action, engine_hint,
              source_ref, source_anchor, visual_continuity,
              focus_x, focus_y, zoom_from, zoom_to,
              narration, narration_en, narration_ja, narration_zh, duration_ms, audio_url, audio_id, annotations
       FROM project_beats ORDER BY project_id, beat_order ASC`,
    ),
    pool.query<Omit<AssetRow, 'extracted_text'>>(
      `SELECT project_id, asset_order, asset_id, name, kind, mime_type,
              file_path, data_url, width, height, size_bytes, saved_vision_pct, compression_stats, source_coverage
       FROM project_assets ORDER BY project_id, asset_order ASC`,
    ),
    pool.query<{ record: TokenUsageRecord }>(
      'SELECT record FROM token_usage_ledger ORDER BY created_at DESC LIMIT 50',
    ),
  ]);

  const beatsByProj = new Map<string, Array<Omit<BeatRow, 'h5_html'> & { has_h5: boolean }>>();
  for (const br of beatMetaRes.rows) {
    const arr = beatsByProj.get(br.project_id) ?? [];
    arr.push(br);
    beatsByProj.set(br.project_id, arr);
  }
  const assetsByProj = new Map<string, Array<Omit<AssetRow, 'extracted_text'>>>();
  for (const ar of assetMetaRes.rows) {
    const arr = assetsByProj.get(ar.project_id) ?? [];
    arr.push(ar);
    assetsByProj.set(ar.project_id, arr);
  }

  // Identify ONLY the 1 hero beat per project that needs h5_html or hero image binary
  const heroH5Pairs: Array<{ projectId: string; beatOrder: number }> = [];
  const heroAssetKeys = new Set<string>();

  for (const p of projRes.rows) {
    const pBeats = beatsByProj.get(p.id) ?? [];
    const pAssets = assetsByProj.get(p.id) ?? [];
    const firstBeat = pBeats[0];
    if (firstBeat && firstBeat.visual_mode === 'h5-scene' && firstBeat.has_h5) {
      heroH5Pairs.push({ projectId: p.id, beatOrder: firstBeat.beat_order });
      continue;
    }
    const imgAssetIds = new Set(
      pAssets.filter((a) => a.kind === 'image' && (a.file_path || a.data_url)).map((a) => a.asset_id),
    );
    const imgBeat = pBeats.find(
      (b) => b.visual_mode === 'image-focus' && b.asset_id && imgAssetIds.has(b.asset_id),
    );
    if (imgBeat && imgBeat.asset_id) {
      heroAssetKeys.add(`${p.id}::${imgBeat.asset_id}`);
      continue;
    }
    const h5Beat = pBeats.find((b) => b.visual_mode === 'h5-scene' && b.has_h5);
    if (h5Beat) {
      heroH5Pairs.push({ projectId: p.id, beatOrder: h5Beat.beat_order });
    }
  }

  // Fetch ONLY the hero beat's h5_html in 1 single query (instead of all 92+ beats!)
  const heroH5Map = new Map<string, string>();
  if (heroH5Pairs.length > 0) {
    const pids = heroH5Pairs.map((x) => x.projectId);
    const orders = heroH5Pairs.map((x) => x.beatOrder);
    const h5Res = await pool.query<{ project_id: string; beat_order: number; h5_html: string }>(
      `SELECT pb.project_id, pb.beat_order, pb.h5_html
       FROM project_beats pb
       INNER JOIN unnest($1::text[], $2::int[]) AS t(pid, ord)
         ON pb.project_id = t.pid AND pb.beat_order = t.ord`,
      [pids, orders],
    );
    for (const row of h5Res.rows) {
      if (row.h5_html) heroH5Map.set(`${row.project_id}::${row.beat_order}`, row.h5_html);
    }
  }

  const projects = await Promise.all(
    projRes.rows.map(async (p) => {
      const pBeats = (beatsByProj.get(p.id) ?? []).map((br) => {
        const heroHtml = heroH5Map.get(`${p.id}::${br.beat_order}`);
        const beat = rowToBeat({
          ...br,
          h5_html: heroHtml ?? null,
          h5_template_id: br.h5_template_id || (br.has_h5 ? 'ai-generated' : null),
        });
        return br.has_h5 ? { ...beat, hasH5: true } : beat;
      });
      const rawAssets = assetsByProj.get(p.id) ?? [];
      const pAssets = await Promise.all(
        rawAssets.map(async (ar) => {
          const isHero = heroAssetKeys.has(`${p.id}::${ar.asset_id}`);
          return rowToAsset({
            ...ar,
            file_path: isHero ? ar.file_path : null,
            data_url: isHero ? ar.data_url : null,
            extracted_text: null,
          });
        }),
      );
      return assembleProject(p, pBeats, pAssets);
    }),
  );

  return { projects, tokenHistory: ledgerRes.rows.map((r) => r.record) };
}

export async function pgGetProjectById(id: string, client?: PoolClient): Promise<LectureVideoProject | null> {
  await ensurePgSchema();
  const pool = client ?? getPgPool();
  const projRes = await pool.query<ProjectRow>('SELECT * FROM projects WHERE id = $1', [id]);
  const p = projRes.rows[0];
  if (!p) return null;

  const [beatRes, assetRes] = await Promise.all([
    pool.query<BeatRow>(
      'SELECT * FROM project_beats WHERE project_id = $1 ORDER BY beat_order ASC',
      [id],
    ),
    pool.query<AssetRow>(
      'SELECT * FROM project_assets WHERE project_id = $1 ORDER BY asset_order ASC',
      [id],
    ),
  ]);

  const beats = beatRes.rows.map(rowToBeat);
  const assets = await Promise.all(assetRes.rows.map(rowToAsset));
  return assembleProject(p, beats, assets);
}

async function upsertProjectWithClient(
  client: PoolClient,
  project: LectureVideoProject,
  usageRecord?: TokenUsageRecord,
): Promise<void> {
  const updatedAt = project.updatedAt || new Date().toISOString();
  await client.query(
    `INSERT INTO projects (
      id, title, domain, prompt, aspect_ratio, style_preset, theme_id,
      faculty_id, art_style_id, brand_palette_id, reveal_animation,
      subtitle_preset, subtitle_mode, subtitle_bottom_pct, voice_id, speech_rate,
      target_duration_sec, depth_preset, visual_mix_mode, bgm_track, transition_style,
      brand_kit, last_token_usage, token_history,
      grounding_mode, grounding_report, series_id, series_section_id, episode_code,
      appearance_mode, sfx_enabled, reviewed_by_teacher, teacher_review,
      project_mode, shared_stage_html, updated_at
    ) VALUES (
      $1,$2,$3,$4,$5,$6,$7,
      $8,$9,$10,$11,
      $12,$13,$14,$15,$16,
      $17,$18,$19,$20,$21,
      $22,$23,$24,
      $25,$26,$27,$28,$29,
      $30,$31,$32,$33,$34,$35,$36
    )
    ON CONFLICT (id) DO UPDATE SET
      title = EXCLUDED.title,
      domain = EXCLUDED.domain,
      prompt = EXCLUDED.prompt,
      aspect_ratio = EXCLUDED.aspect_ratio,
      style_preset = EXCLUDED.style_preset,
      theme_id = EXCLUDED.theme_id,
      faculty_id = EXCLUDED.faculty_id,
      art_style_id = EXCLUDED.art_style_id,
      brand_palette_id = EXCLUDED.brand_palette_id,
      reveal_animation = EXCLUDED.reveal_animation,
      subtitle_preset = EXCLUDED.subtitle_preset,
      subtitle_mode = EXCLUDED.subtitle_mode,
      subtitle_bottom_pct = EXCLUDED.subtitle_bottom_pct,
      voice_id = EXCLUDED.voice_id,
      speech_rate = EXCLUDED.speech_rate,
      target_duration_sec = EXCLUDED.target_duration_sec,
      depth_preset = EXCLUDED.depth_preset,
      visual_mix_mode = EXCLUDED.visual_mix_mode,
      bgm_track = EXCLUDED.bgm_track,
      transition_style = EXCLUDED.transition_style,
      brand_kit = EXCLUDED.brand_kit,
      last_token_usage = EXCLUDED.last_token_usage,
      token_history = EXCLUDED.token_history,
      grounding_mode = EXCLUDED.grounding_mode,
      grounding_report = EXCLUDED.grounding_report,
      series_id = EXCLUDED.series_id,
      series_section_id = EXCLUDED.series_section_id,
      episode_code = EXCLUDED.episode_code,
      appearance_mode = EXCLUDED.appearance_mode,
      sfx_enabled = EXCLUDED.sfx_enabled,
      reviewed_by_teacher = EXCLUDED.reviewed_by_teacher,
      teacher_review = EXCLUDED.teacher_review,
      project_mode = EXCLUDED.project_mode,
      shared_stage_html = EXCLUDED.shared_stage_html,
      updated_at = EXCLUDED.updated_at`,
    [
      project.id,
      project.title,
      project.domain || 'auto',
      project.prompt || '',
      project.aspectRatio || '16:9',
      project.stylePreset || 'slide-lecture',
      project.themeId || 'midnight-tech',
      project.facultyId ?? null,
      project.artStyleId ?? null,
      project.brandPaletteId ?? null,
      project.revealAnimation ?? null,
      project.subtitlePreset || 'reel-beige',
      project.subtitleMode || 'vi',
      project.subtitleBottomPct ?? 3,
      project.voiceId || 'vi-VN-NamMinhNeural',
      project.speechRate ?? 1.0,
      project.targetDurationSec ?? 90,
      project.depthPreset ?? null,
      project.visualMixMode ?? null,
      project.bgmTrack ?? null,
      project.transitionStyle ?? null,
      project.brandKit ? JSON.stringify(project.brandKit) : null,
      project.lastTokenUsage ? JSON.stringify(project.lastTokenUsage) : null,
      JSON.stringify(project.tokenHistory ?? []),
      project.groundingMode ?? null,
      project.groundingReport ? JSON.stringify(project.groundingReport) : null,
      project.seriesId ?? null,
      project.seriesSectionId ?? null,
      project.episodeCode ?? null,
      project.appearanceMode ?? null,
      typeof project.sfxEnabled === 'boolean' ? project.sfxEnabled : null,
      Boolean(project.reviewedByTeacher),
      project.teacherReview ? JSON.stringify(project.teacherReview) : null,
      project.projectMode ?? null,
      project.sharedStageHtml ?? null,
      updatedAt,
    ],
  );

  // Replace beats atomically inside transaction
  await client.query('DELETE FROM project_beats WHERE project_id = $1', [project.id]);
  for (let i = 0; i < project.beats.length; i += 1) {
    const b = project.beats[i];
    await client.query(
      `INSERT INTO project_beats (
        project_id, beat_order, beat_id, title, visual_mode, asset_id, compare_asset_id,
        photo_overlay, title_motion_preset, diagram_preset, diagram_labels, diagram_stage,
        h5_html, h5_template_id, image_query, image_source, archetype_id, scene_kind, layout_rhythm,
        simulation_family, stage_shell, visual_concept, animation_action, engine_hint,
        source_ref, source_anchor, source_excerpt, visual_continuity, visual_plan,
        focus_x, focus_y, zoom_from, zoom_to,
        narration, narration_en, narration_ja, narration_zh, duration_ms, audio_url, audio_id, annotations
      ) VALUES (
        $1,$2,$3,$4,$5,$6,$7,
        $8,$9,$10,$11,$12,
        $13,$14,$15,$16,$17,$18,$19,
        $20,$21,$22,$23,$24,
        $25,$26,$27,$28,$29,
        $30,$31,$32,$33,
        $34,$35,$36,$37,$38,$39,$40,$41
      )`,
      [
        project.id,
        i,
        b.id || `beat_${i + 1}`,
        b.title || `Cảnh ${i + 1}`,
        b.visualMode || 'diagram-2d',
        b.assetId ?? null,
        b.compareAssetId ?? null,
        b.photoOverlay ?? null,
        b.titleMotionPreset ?? null,
        b.diagramPreset || 'cause-effect-flow',
        JSON.stringify(b.diagramLabels ?? []),
        b.diagramStage ?? 0,
        b.h5Html ?? null,
        b.h5TemplateId ?? null,
        b.imageQuery ?? null,
        b.imageSource ?? null,
        b.archetypeId ?? null,
        b.sceneKind ?? null,
        b.layoutRhythm ?? null,
        b.simulationFamily ?? null,
        b.stageShell ?? null,
        b.visualConcept ?? null,
        b.animationAction ?? null,
        b.engineHint ?? null,
        b.sourceRef ?? null,
        b.sourceAnchor ?? null,
        b.sourceExcerpt ?? null,
        b.visualContinuity ? JSON.stringify(b.visualContinuity) : null,
        b.visualPlan ? JSON.stringify(b.visualPlan) : null,
        b.focusX ?? 0.5,
        b.focusY ?? 0.45,
        b.zoomFrom ?? 1.0,
        b.zoomTo ?? 1.12,
        b.narration ?? '',
        b.narrationEn ?? null,
        b.narrationJa ?? null,
        b.narrationZh ?? null,
        Math.round(b.durationMs ?? 5000),
        b.audioUrl ?? null,
        b.audioId ?? null,
        JSON.stringify(b.annotations ?? []),
      ],
    );
  }

  // Replace assets atomically (externalizing large image binaries to data/assets/)
  await client.query('DELETE FROM project_assets WHERE project_id = $1', [project.id]);
  for (let i = 0; i < project.assets.length; i += 1) {
    const a = project.assets[i];
    const { filePath, inlineDataUrl } = await externalizeAssetDataUrl(a.dataUrl);
    await client.query(
      `INSERT INTO project_assets (
        project_id, asset_order, asset_id, name, kind, mime_type,
        file_path, data_url, extracted_text, width, height, size_bytes,
        saved_vision_pct, compression_stats, source_coverage
      ) VALUES (
        $1,$2,$3,$4,$5,$6,
        $7,$8,$9,$10,$11,$12,
        $13,$14,$15
      )`,
      [
        project.id,
        i,
        a.id,
        a.name,
        a.kind,
        a.mimeType,
        filePath,
        inlineDataUrl,
        a.extractedText ?? null,
        a.width ?? null,
        a.height ?? null,
        a.sizeBytes ?? null,
        a.savedVisionPct ?? null,
        a.compressionStats ? JSON.stringify(a.compressionStats) : null,
        a.sourceCoverage ? JSON.stringify(a.sourceCoverage) : null,
      ],
    );
  }

  await client.query('UPDATE projects SET revision = $2 WHERE id = $1', [project.id, project.revision ?? 0]);

  if (usageRecord) {
    await client.query(
      'INSERT INTO token_usage_ledger (project_id, record, created_at, event_id) VALUES ($1, $2, $3, $4) ON CONFLICT (event_id) DO NOTHING',
      [project.id, JSON.stringify(usageRecord), usageRecord.createdAt || new Date().toISOString(), usageRecord.eventId ?? null],
    );
  }
}

export async function pgUpsertProject(
  project: LectureVideoProject,
  usageRecord?: TokenUsageRecord,
): Promise<void> {
  await ensurePgSchema();
  const client = await getPgPool().connect();
  try {
    await client.query('BEGIN');
    await upsertProjectWithClient(client, project, usageRecord);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function pgSeedBulkProjects(
  projects: LectureVideoProject[],
  tokenHistory: TokenUsageRecord[] = [],
): Promise<void> {
  await ensurePgSchema();
  const client = await getPgPool().connect();
  try {
    await client.query('BEGIN');
    for (const p of projects) {
      await upsertProjectWithClient(client, p);
    }
    for (const rec of tokenHistory.slice(0, 100)) {
      await client.query(
        'INSERT INTO token_usage_ledger (project_id, record, created_at, event_id) VALUES ($1, $2, $3, $4) ON CONFLICT (event_id) DO NOTHING',
        [null, JSON.stringify(rec), rec.createdAt || new Date().toISOString()],
      );
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function pgDeleteProject(id: string): Promise<boolean> {
  await ensurePgSchema();
  const res = await getPgPool().query('DELETE FROM projects WHERE id = $1', [id]);
  return (res.rowCount ?? 0) > 0;
}

export async function pgReadSetting<T>(key: string): Promise<T | null> {
  await ensurePgSchema();
  const res = await getPgPool().query<{ value: T }>(
    'SELECT value FROM studio_settings WHERE key = $1',
    [key],
  );
  return res.rows[0]?.value ?? null;
}

export async function pgWriteSetting(key: string, value: unknown): Promise<void> {
  await ensurePgSchema();
  await getPgPool().query(
    `INSERT INTO studio_settings (key, value, updated_at)
     VALUES ($1, $2, NOW())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
    [key, JSON.stringify(value)],
  );
}

// ---------------------------------------------------------------------------
// External Public API Keys & Async Jobs (PostgreSQL persistence)
// ---------------------------------------------------------------------------

export interface PgApiKeyRow {
  id: string;
  name: string;
  key_prefix: string;
  key_hash: string;
  scopes: string[];
  allowed_origins: string[];
  rate_limit_rpm: number;
  request_count: string | number;
  last_used_at: Date | string | null;
  revoked_at: Date | string | null;
  created_at: Date | string;
}

export interface PgApiJobRow {
  id: string;
  api_key_id: string | null;
  type: string;
  status: string;
  pct: number;
  stage_vi: string;
  project_id: string | null;
  webhook_url: string | null;
  webhook_secret: string | null;
  webhook_status: string | null;
  result_json: Record<string, unknown> | null;
  error_message: string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

export async function pgListApiKeys(): Promise<PgApiKeyRow[]> {
  await ensurePgSchema();
  const res = await getPgPool().query<PgApiKeyRow>(
    `SELECT id, name, key_prefix, key_hash, scopes, allowed_origins, rate_limit_rpm,
            request_count, last_used_at, revoked_at, created_at
     FROM api_keys
     ORDER BY created_at DESC`,
  );
  return res.rows;
}

export async function pgInsertApiKey(row: {
  id: string;
  name: string;
  keyPrefix: string;
  keyHash: string;
  scopes: string[];
  allowedOrigins: string[];
  rateLimitRpm: number;
}): Promise<PgApiKeyRow> {
  await ensurePgSchema();
  const res = await getPgPool().query<PgApiKeyRow>(
    `INSERT INTO api_keys (id, name, key_prefix, key_hash, scopes, allowed_origins, rate_limit_rpm)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id, name, key_prefix, key_hash, scopes, allowed_origins, rate_limit_rpm,
               request_count, last_used_at, revoked_at, created_at`,
    [
      row.id,
      row.name,
      row.keyPrefix,
      row.keyHash,
      JSON.stringify(row.scopes),
      JSON.stringify(row.allowedOrigins),
      row.rateLimitRpm,
    ],
  );
  return res.rows[0];
}

export async function pgFindApiKeyByHash(keyHash: string): Promise<PgApiKeyRow | null> {
  await ensurePgSchema();
  const res = await getPgPool().query<PgApiKeyRow>(
    `SELECT id, name, key_prefix, key_hash, scopes, allowed_origins, rate_limit_rpm,
            request_count, last_used_at, revoked_at, created_at
     FROM api_keys
     WHERE key_hash = $1
     LIMIT 1`,
    [keyHash],
  );
  return res.rows[0] ?? null;
}

export async function pgTouchApiKeyUsed(id: string): Promise<void> {
  await ensurePgSchema();
  await getPgPool().query(
    `UPDATE api_keys SET last_used_at = NOW(), request_count = request_count + 1 WHERE id = $1`,
    [id],
  );
}

export async function pgUpdateApiKey(
  id: string,
  patch: { name?: string; scopes?: string[]; allowedOrigins?: string[]; rateLimitRpm?: number },
): Promise<PgApiKeyRow | null> {
  await ensurePgSchema();
  const currentRes = await getPgPool().query<PgApiKeyRow>('SELECT * FROM api_keys WHERE id = $1', [id]);
  const current = currentRes.rows[0];
  if (!current) return null;
  const res = await getPgPool().query<PgApiKeyRow>(
    `UPDATE api_keys
     SET name = $2, scopes = $3, allowed_origins = $4, rate_limit_rpm = $5
     WHERE id = $1
     RETURNING id, name, key_prefix, key_hash, scopes, allowed_origins, rate_limit_rpm,
               request_count, last_used_at, revoked_at, created_at`,
    [
      id,
      patch.name ?? current.name,
      JSON.stringify(patch.scopes ?? current.scopes),
      JSON.stringify(patch.allowedOrigins ?? current.allowed_origins),
      patch.rateLimitRpm ?? current.rate_limit_rpm,
    ],
  );
  return res.rows[0] ?? null;
}

export async function pgRevokeApiKey(id: string): Promise<boolean> {
  await ensurePgSchema();
  const res = await getPgPool().query(
    `UPDATE api_keys SET revoked_at = COALESCE(revoked_at, NOW()) WHERE id = $1`,
    [id],
  );
  return (res.rowCount ?? 0) > 0;
}

export async function pgDeleteApiKey(id: string): Promise<boolean> {
  await ensurePgSchema();
  const res = await getPgPool().query('DELETE FROM api_keys WHERE id = $1', [id]);
  return (res.rowCount ?? 0) > 0;
}

export async function pgUpsertApiJob(job: {
  id: string;
  apiKeyId?: string | null;
  type: string;
  status: string;
  pct: number;
  stageVi: string;
  projectId?: string | null;
  webhookUrl?: string | null;
  webhookSecret?: string | null;
  webhookStatus?: string | null;
  resultJson?: Record<string, unknown> | null;
  errorMessage?: string | null;
}): Promise<PgApiJobRow> {
  await ensurePgSchema();
  const res = await getPgPool().query<PgApiJobRow>(
    `INSERT INTO api_jobs (
       id, api_key_id, type, status, pct, stage_vi, project_id,
       webhook_url, webhook_secret, webhook_status, result_json, error_message, updated_at
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,NOW())
     ON CONFLICT (id) DO UPDATE SET
       status = EXCLUDED.status,
       pct = EXCLUDED.pct,
       stage_vi = EXCLUDED.stage_vi,
       project_id = COALESCE(EXCLUDED.project_id, api_jobs.project_id),
       webhook_status = COALESCE(EXCLUDED.webhook_status, api_jobs.webhook_status),
       result_json = COALESCE(EXCLUDED.result_json, api_jobs.result_json),
       error_message = EXCLUDED.error_message,
       updated_at = NOW()
     RETURNING *`,
    [
      job.id,
      job.apiKeyId ?? null,
      job.type,
      job.status,
      job.pct,
      job.stageVi,
      job.projectId ?? null,
      job.webhookUrl ?? null,
      job.webhookSecret ?? null,
      job.webhookStatus ?? null,
      job.resultJson ? JSON.stringify(job.resultJson) : null,
      job.errorMessage ?? null,
    ],
  );
  return res.rows[0];
}

export async function pgGetApiJob(id: string): Promise<PgApiJobRow | null> {
  await ensurePgSchema();
  const res = await getPgPool().query<PgApiJobRow>('SELECT * FROM api_jobs WHERE id = $1 LIMIT 1', [id]);
  return res.rows[0] ?? null;
}

export async function pgListApiJobs(limit = 30): Promise<PgApiJobRow[]> {
  await ensurePgSchema();
  const res = await getPgPool().query<PgApiJobRow>(
    'SELECT * FROM api_jobs ORDER BY created_at DESC LIMIT $1',
    [Math.max(1, Math.min(100, limit))],
  );
  return res.rows;
}

/** The row lock covers read, merge, child replacement and ledger insertion across processes. */
export async function pgMutateProject(
  id: string,
  mutate: (current: LectureVideoProject) => LectureVideoProject,
  usageRecord?: TokenUsageRecord,
): Promise<LectureVideoProject | null> {
  await ensurePgSchema();
  const client = await getPgPool().connect();
  try {
    await client.query('BEGIN');
    const locked = await client.query('SELECT id FROM projects WHERE id = $1 FOR UPDATE', [id]);
    if (!locked.rowCount) { await client.query('COMMIT'); return null; }
    const existing = await pgGetProjectById(id, client);
    if (!existing) { await client.query('COMMIT'); return null; }
    const updated = mutate(existing);
    await upsertProjectWithClient(client, updated, usageRecord);
    await client.query('COMMIT');
    return updated;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally { client.release(); }
}
