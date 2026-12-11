'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  CheckCircle2,
  Clapperboard,
  Code2,
  Coins,
  Copy,
  Crosshair,
  Download,
  ExternalLink,
  FileText,
  Film,
  Hand,
  Image as ImageIcon,
  KeyRound,
  Languages,
  Layers,
  Loader2,
  Lock,
  Moon,
  Music,
  Palette,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Ruler,
  Save,
  ShieldCheck,
  Shuffle,
  SkipBack,
  SkipForward,
  Sliders,
  Sparkles,
  Subtitles,
  Sun,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  Wand2,
  Zap,
} from 'lucide-react';
import {
  getCompatibleOpeningPresets,
  resolveChannelDna,
} from '@/core/channel-dna';
import {
  CONCRETE_TITLE_MOTION_PRESETS,
  DEFAULT_BRAND_KIT,
  PHOTO_OVERLAY_OPTIONS,
  PROVIDER_PRESETS,
  SUBTITLE_LANGUAGE_OPTIONS,
  TITLE_MOTION_OPTIONS,
  VIDEO_THEMES,
  VOICE_OPTIONS,
  applyThemeToH5Html,
  compileProjectSrt,
  createStarterReelProject,
  estimateVideoFinOps,
  estimateVietnameseDurationMs,
  getTotalDurationMs,
  getVideoTheme,
  getVisualArtStyle,
  normalizeOpeningPreset,
  resolveActiveCaption,
  resolveEffectiveVideoTheme,
  resolveLectureDepthPlan,
  resolveTitleMotionPreset,
  replaceLatexInH5Html,
  advanceSmoothAudioClock,
  BEAT_BREATHING_PAUSE_MS,
  computeSceneTransitionState,
  formatLayerTransformCss,
  stripOuterLatexDelimiters,
  summarizeProjectTokenUsage,
  type AnnotationType,
  type AspectRatio,
  type BeatVisualMode,
  type BgmTrackId,
  type BrandPaletteId,
  type DiagramPreset,
  type IngestedAsset,
  type LectureDepthPreset,
  type LectureVideoProject,
  type PhotoOverlayMode,
  type StudioBrandKit,
  type SubtitleLanguageMode,
  type SubtitlePreset,
  type TitleMotionPreset,
  type TransitionStyle,
  type UniversityFacultyId,
  type VectorAnnotation,
  type VideoBeat,
  type VideoStylePreset,
  type VideoThemeId,
  type VisualArtStyleId,
  type VisualMixMode,
  type VoiceId,
} from '@/core/video-dsl';
import { StylePalettePicker } from '@/components/StylePalettePicker';
import { StyledSubtitleOverlay } from '@/components/StyledSubtitleOverlay';
import { StageDirectEditOverlay, type ActiveLatexEditState } from '@/components/StageDirectEditOverlay';
import type { PublicStudioSettings } from '@/server/studio-settings';
import { ApiSettingsModal } from '@/components/ApiSettingsModal';
import { OpenMaicHomeHub } from '@/components/OpenMaicHomeHub';
import { DurationDepthDropdown } from '@/components/DurationDepthDropdown';
import {
  GenerationPipelineStage,
  type LivePipelineProgress,
  type LivePipelineScene,
  type PipelineMode,
} from '@/components/GenerationPipelineStage';
import {
  compressImageInBrowser,
  computePhotoRect,
  hitTestAnnotationHandle,
  renderExplainerFrame,
  type AnnotationHandlePart,
} from '@/components/ExplainerCanvasRenderer';

const ANNOTATION_COLOR_SWATCHES = [
  '#EA580C',
  '#DC2626',
  '#16A34A',
  '#2563EB',
  '#EAB308',
  '#0F172A',
] as const;

const DOMAINS = [
  'Xây dựng & Nền móng',
  'Kiến trúc & Kết cấu',
  'Khoa học & Vật lý',
  'Toán học & Kỹ thuật',
  'Y khoa & Sinh học',
  'CNTT & Trí tuệ nhân tạo',
  'Kinh tế & Tài chính',
  'Lịch sử & Xã hội',
];

type StudioTab = 1 | 2 | 3;

function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function resolveBeatAtTime(beats: VideoBeat[], globalMs: number): {
  beatIndex: number;
  beat: VideoBeat;
  beatStartMs: number;
  localMs: number;
  localFrac: number;
} {
  let acc = 0;
  for (let i = 0; i < beats.length; i += 1) {
    const dur = Math.max(1000, beats[i].durationMs || 4000);
    if (globalMs < acc + dur || i === beats.length - 1) {
      const localMs = Math.max(0, Math.min(dur, globalMs - acc));
      return {
        beatIndex: i,
        beat: beats[i],
        beatStartMs: acc,
        localMs,
        localFrac: Math.max(0, Math.min(1, localMs / dur)),
      };
    }
    acc += dur;
  }
  return {
    beatIndex: 0,
    beat: beats[0],
    beatStartMs: 0,
    localMs: 0,
    localFrac: 0,
  };
}

function getBeatStartMs(beats: VideoBeat[], targetIdx: number): number {
  let acc = 0;
  for (let i = 0; i < Math.min(targetIdx, beats.length); i += 1) {
    acc += Math.max(1000, beats[i].durationMs || 4000);
  }
  return acc;
}

export function VideoStudioApp() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [viewMode, setViewMode] = useState<'home' | 'editor'>('home');
  const [activeTab, setActiveTab] = useState<StudioTab>(2);
  const [projects, setProjects] = useState<LectureVideoProject[]>([]);
  const [activeId, setActiveId] = useState<string>('');
  const [settings, setSettings] = useState<PublicStudioSettings | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Timeline & playback UI state (synced smoothly from refs without tearing down RAF)
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [globalTimeMs, setGlobalTimeMs] = useState(1400);
  const [selectedBeatIdx, setSelectedBeatIdx] = useState(0);

  // Workflow action states
  const [ingesting, setIngesting] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [synthesizing, setSynthesizing] = useState(false);
  const [exportingMp4, setExportingMp4] = useState(false);
  const [exportingLmsHtml, setExportingLmsHtml] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [saveState, setSaveState] = useState<'idle' | 'dirty' | 'saving' | 'saved' | 'error'>('idle');
  const [h5InlineEditing, setH5InlineEditing] = useState(false);
  const [h5FormulaCount, setH5FormulaCount] = useState(0);
  const [activeLatexEdit, setActiveLatexEdit] = useState<ActiveLatexEditState | null>(null);
  const activeLatexElRef = useRef<HTMLElement | null>(null);
  const pendingLatexEditsRef = useRef<Array<{ origTex: string; nextTex: string; targetId?: string }>>([]);
  const [h5EditRev, setH5EditRev] = useState(0);
  const [exportProgress, setExportProgress] = useState<{ pct: number; label: string } | null>(null);
  const [exportedMp4Url, setExportedMp4Url] = useState<string | null>(null);
  const [exportedMp4SizeMb, setExportedMp4SizeMb] = useState<string | null>(null);
  const [rewritingBeat, setRewritingBeat] = useState(false);
  const [rewritePrompt, setRewritePrompt] = useState('');
  const [generatingH5, setGeneratingH5] = useState(false);
  const [photoSearchInput, setPhotoSearchInput] = useState('');
  const [searchingCandidates, setSearchingCandidates] = useState(false);
  const [photoCandidates, setPhotoCandidates] = useState<
    Array<{
      asset: IngestedAsset;
      source: 'wikimedia' | 'ai-generated';
      providerLabel?: string;
      creditVi: string;
    }>
  >([]);
  const [h5GenMode, setH5GenMode] = useState<'h5-single' | 'h5-batch'>('h5-single');
  const [liveProgress, setLiveProgress] = useState<LivePipelineProgress | null>(null);
  const [creatingProjectId, setCreatingProjectId] = useState<string | null>(null);
  const [translatingEn, setTranslatingEn] = useState(false);
  const [previewingVoice, setPreviewingVoice] = useState(false);
  const [h5Prompt, setH5Prompt] = useState('');
  const [h5RenderMode, setH5RenderMode] = useState<'auto' | 'structured' | 'creative'>('auto');
  const [introStyleNote, setIntroStyleNote] = useState('');
  const [suggestingH5Prompts, setSuggestingH5Prompts] = useState(false);
  const [h5Suggestions, setH5Suggestions] = useState<Array<{ label: string; prompt: string }>>([]);
  const [exportFps, setExportFps] = useState<24 | 30>(24);
  const [showAdvancedTools, setShowAdvancedTools] = useState(false);
  const [inspectorTab, setInspectorTab] = useState<'script' | 'visual'>('script');
  const [uploadingBeatPhoto, setUploadingBeatPhoto] = useState(false);
  const [uploadingBeat3d, setUploadingBeat3d] = useState(false);
  const [beat3dPreset, setBeat3dPreset] = useState<'white-sun' | 'section-cut' | 'exploded' | 'line-art'>('white-sun');
  const [dragOverBeatPhoto, setDragOverBeatPhoto] = useState(false);
  const [banner, setBanner] = useState<{ kind: 'info' | 'success' | 'warn'; text: string } | null>(
    null,
  );
  const [canvasTool, setCanvasTool] = useState<'select' | 'focus' | AnnotationType>('select');
  const [selectedAnnotationId, setSelectedAnnotationId] = useState<string | null>(null);
  const selectedAnnotationIdRef = useRef<string | null>(null);
  const canvasDragRef = useRef<{
    beatIdx: number;
    annId: string;
    part: AnnotationHandlePart;
    startNx: number;
    startNy: number;
    orig: VectorAnnotation;
  } | null>(null);
  const [clientOrigin, setClientOrigin] = useState<string>('');

  useEffect(() => {
    selectedAnnotationIdRef.current = selectedAnnotationId;
  }, [selectedAnnotationId]);

  useEffect(() => {
    setSelectedAnnotationId(null);
  }, [selectedBeatIdx, activeId]);

  useEffect(() => {
    setClientOrigin(window.location.origin);
  }, []);

  // Stable refs for 60fps zero-teardown playback loop
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const h5IframeMapRef = useRef<Map<string, HTMLIFrameElement>>(new Map());
  const h5LayerWrapMapRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const lastPreloadedBeatIdRef = useRef<string | null>(null);
  const audioEndedAtPerfRef = useRef<number | null>(null);
  const stageBoxRef = useRef<HTMLDivElement | null>(null);
  const [stageBox, setStageBox] = useState<{ w: number; h: number }>({ w: 500, h: 360 });
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const projectRef = useRef<LectureVideoProject | null>(null);
  const globalTimeMsRef = useRef<number>(1400);
  const isDefaultPreviewPosRef = useRef<boolean>(true);
  const audioWaitStartPerfRef = useRef<number>(0);
  const audioFetchingBeatIdRef = useRef<string | null>(null);
  const playingRef = useRef<boolean>(false);
  const mutedRef = useRef<boolean>(false);
  const rafRef = useRef<number | null>(null);
  const lastFramePerfRef = useRef<number>(0);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const activeAudioBeatIdRef = useRef<string | null>(null);
  const lastUiSyncRef = useRef<number>(0);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hydratedProjectIdsRef = useRef<Set<string>>(new Set());
  const timelineRef = useRef<HTMLDivElement | null>(null);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeId) ?? projects[0] ?? null,
    [projects, activeId],
  );

  // Pre-compute themed H5 srcDocs ONLY when clientOrigin, project beats, or themeId change (NEVER during 60fps playback!)
  const themedH5DocMap = useMemo(() => {
    const map = new Map<string, string>();
    if (!activeProject || !clientOrigin) return map;
    const gsapUrl = `${clientOrigin}/vendor/gsap.min.js`;
    const mathVendorBaseUrl = `${clientOrigin}/vendor`;
    const contentHint = activeProject.beats.map((b) => b.title).join(' ');
    const resolvedDnaId = resolveChannelDna(activeProject.domain, activeProject.title, contentHint).id;
    const lastBeatId = activeProject.beats[activeProject.beats.length - 1]?.id;
    const isStandaloneProject = !activeProject.seriesId;
    for (const b of activeProject.beats) {
      if (b.visualMode === 'h5-scene' && b.h5Html) {
        let rawHtml = b.h5Html;
        if (isStandaloneProject && b.id === lastBeatId) {
          rawHtml = rawHtml.replace(
            /<div[^>]*class=["'][^"']*\btb-bridge\b[^"']*["'][^>]*>[\s\S]*?<\/div>\s*<\/div>/gi,
            '',
          );
        }
        map.set(
          b.id,
          applyThemeToH5Html(rawHtml, activeProject.themeId, {
            gsapUrl,
            mathVendorBaseUrl,
            aspectRatio: activeProject.aspectRatio,
            subtitleBottomPct: activeProject.subtitleBottomPct ?? 3,
            brandPaletteId: activeProject.brandPaletteId,
            channelDnaId: resolvedDnaId,
            artStyleId: activeProject.artStyleId,
          }),
        );
      }
    }
    return map;
  }, [activeProject, clientOrigin]);

  // Keep refs updated
  useEffect(() => {
    projectRef.current = activeProject;
  }, [activeProject]);

  useEffect(() => {
    mutedRef.current = muted;
    if (audioElRef.current) {
      audioElRef.current.muted = muted;
    }
    if (muted && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, [muted]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const refreshProjectsSummary = useCallback(async () => {
    try {
      const projRes = await fetch('/api/projects?summary=1', { cache: 'no-store' });
      if (!projRes.ok) return;
      const projData = (await projRes.json()) as { projects?: LectureVideoProject[] };
      if (!Array.isArray(projData.projects)) return;
      const freshList = projData.projects;
      setProjects((prev) => {
        const prevMap = new Map(prev.map((p) => [p.id, p]));
        return freshList.map((summaryProj) => {
          const existing = prevMap.get(summaryProj.id);
          if (existing && existing.updatedAt !== summaryProj.updatedAt) {
            hydratedProjectIdsRef.current.delete(summaryProj.id);
          }
          if (
            existing &&
            existing.updatedAt === summaryProj.updatedAt &&
            hydratedProjectIdsRef.current.has(summaryProj.id)
          ) {
            return existing;
          }
          return summaryProj;
        });
      });
    } catch {
      // non-blocking refresh
    }
  }, []);

  // Initial data load (slim ?summary=1 payload saves 75–85% Home Hub bandwidth!)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [projRes, setRes] = await Promise.all([
          fetch('/api/projects?summary=1', { cache: 'no-store' }),
          fetch('/api/settings', { cache: 'no-store' }),
        ]);
        const projData = projRes.ok
          ? ((await projRes.json().catch(() => ({}))) as { projects?: LectureVideoProject[] })
          : {};
        const setData = setRes.ok
          ? ((await setRes.json().catch(() => ({}))) as { settings?: PublicStudioSettings })
          : {};
        if (cancelled) return;
        const safeProjects =
          Array.isArray(projData.projects) && projData.projects.length > 0
            ? projData.projects
            : [createStarterReelProject()];
        setProjects(safeProjects);
        if (safeProjects[0]) {
          setActiveId(safeProjects[0].id);
        }
        if (setData.settings && setData.settings.providerId) {
          setSettings(setData.settings);
        } else {
          setSettings({
            providerId: 'gemini',
            baseUrl: 'https://aiplatform.googleapis.com/v1/publishers/google',
            model: 'gemini-3.5-flash',
            hasApiKey: false,
            maskedApiKey: '',
            temperature: 0.4,
            ttsProvider: 'edge-free',
            hasTtsApiKey: false,
            maskedTtsApiKey: '',
            ttsBaseUrl: 'http://127.0.0.1:8018',
            ttsVoice: '',
            ttsModel: '',
            subtitleTranslator: 'auto',
            hasPexelsApiKey: false,
            maskedPexelsApiKey: '',
            hasPixabayApiKey: false,
            maskedPixabayApiKey: '',
            enableAiInfographic: false,
            infographicMaxBeats: 4,
            infographicImageModel: 'auto',
            updatedAt: new Date().toISOString(),
          });
        }
      } catch {
        if (cancelled) return;
        const fallbackProj = createStarterReelProject();
        setProjects([fallbackProj]);
        setActiveId(fallbackProj.id);
        setSettings((prev) =>
          prev ?? {
            providerId: 'gemini',
            baseUrl: 'https://aiplatform.googleapis.com/v1/publishers/google',
            model: 'gemini-3.5-flash',
            hasApiKey: false,
            maskedApiKey: '',
            temperature: 0.4,
            ttsProvider: 'edge-free',
            hasTtsApiKey: false,
            maskedTtsApiKey: '',
            ttsBaseUrl: 'http://127.0.0.1:8018',
            ttsVoice: '',
            ttsModel: '',
            subtitleTranslator: 'auto',
            hasPexelsApiKey: false,
            maskedPexelsApiKey: '',
            hasPixabayApiKey: false,
            maskedPixabayApiKey: '',
            enableAiInfographic: false,
            infographicMaxBeats: 4,
            infographicImageModel: 'auto',
            updatedAt: new Date().toISOString(),
          },
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Keep Home Hub video list synchronized when user switches back to this tab
  useEffect(() => {
    if (viewMode !== 'home') return;
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void refreshProjectsSummary();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [viewMode, refreshProjectsSummary]);

  // Lazy-hydrate full beats & assets from PostgreSQL only when opening a project in Studio Editor
  useEffect(() => {
    if (viewMode !== 'editor' || !activeId) return;
    if (hydratedProjectIdsRef.current.has(activeId)) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/projects?id=${encodeURIComponent(activeId)}`, {
          cache: 'no-store',
        });
        if (!res.ok) return;
        const data = (await res.json()) as { project?: LectureVideoProject };
        if (cancelled || !data.project) return;
        hydratedProjectIdsRef.current.add(activeId);
        projectRef.current = data.project;
        setProjects((prev) => prev.map((p) => (p.id === data.project!.id ? data.project! : p)));
      } catch {
        // non-blocking fallback
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [viewMode, activeId]);

  // Preload uploaded images into Image cache
  useEffect(() => {
    if (!activeProject) return;
    for (const asset of activeProject.assets) {
      if (asset.kind === 'image' && asset.dataUrl && !imageCacheRef.current.has(asset.id)) {
        const img = new Image();
        img.src = asset.dataUrl;
        imageCacheRef.current.set(asset.id, img);
      }
    }
  }, [activeProject]);

  const stopAllAudio = useCallback(() => {
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current = null;
    }
    activeAudioBeatIdRef.current = null;
    audioFetchingBeatIdRef.current = null;
    audioEndedAtPerfRef.current = null;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      stopAllAudio();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [stopAllAudio]);

  // Pure imperative frame renderer (drives BOTH Canvas 2D AND dual-layer H5 cinema transitions at 60fps!)
  const renderCanvasAtGlobalTime = useCallback((timeMs: number) => {
    const proj = projectRef.current;
    if (!proj || proj.beats.length === 0) return;

    const resolved = resolveBeatAtTime(proj.beats, timeMs);
    const trans = computeSceneTransitionState(
      proj.beats,
      timeMs,
      proj.transitionStyle ?? 'crossfade',
    );
    if (!trans) return;

    const seekH5 = (beatId: string, frac: number) => {
      const iframe = h5IframeMapRef.current.get(beatId);
      if (!iframe?.contentWindow) return;
      try {
        const cw = iframe.contentWindow as unknown as { __seek?: (p: number) => void };
        if (typeof cw.__seek === 'function') {
          cw.__seek(frac);
        } else {
          iframe.contentWindow.postMessage({ type: 'seek', progress: frac }, '*');
        }
      } catch {
        iframe.contentWindow.postMessage({ type: 'seek', progress: frac }, '*');
      }
    };

    // Pre-seek upcoming beat to 0 while still hidden so entering it has ZERO 1st-frame flash!
    if (trans.preloadNextBeatId && lastPreloadedBeatIdRef.current !== trans.preloadNextBeatId) {
      lastPreloadedBeatIdRef.current = trans.preloadNextBeatId;
      seekH5(trans.preloadNextBeatId, 0);
    }

    const activeBeatObj = proj.beats[trans.active.beatIndex];
    const outgoingBeatObj = trans.outgoing ? proj.beats[trans.outgoing.beatIndex] : null;
    const isActiveH5 = activeBeatObj?.visualMode === 'h5-scene' && Boolean(activeBeatObj.h5Html);
    const isOutgoingH5 =
      Boolean(outgoingBeatObj) &&
      outgoingBeatObj!.visualMode === 'h5-scene' &&
      Boolean(outgoingBeatObj!.h5Html);

    // Imperatively update every pre-mounted H5 layer wrapper at pure 60fps (GPU transform + opacity)
    for (const [bId, wrapEl] of h5LayerWrapMapRef.current.entries()) {
      if (isActiveH5 && bId === trans.active.beatId) {
        wrapEl.style.visibility = 'visible';
        wrapEl.style.opacity = String(trans.active.opacity);
        wrapEl.style.transform = formatLayerTransformCss(trans.active);
        wrapEl.style.zIndex = String(trans.active.zIndex);
        wrapEl.style.pointerEvents = 'auto';
        seekH5(bId, trans.active.seekFrac);
      } else if (isOutgoingH5 && trans.outgoing && bId === trans.outgoing.beatId) {
        wrapEl.style.visibility = 'visible';
        wrapEl.style.opacity = String(trans.outgoing.opacity);
        wrapEl.style.transform = formatLayerTransformCss(trans.outgoing);
        wrapEl.style.zIndex = String(trans.outgoing.zIndex);
        wrapEl.style.pointerEvents = 'none';
        seekH5(bId, trans.outgoing.seekFrac);
      } else {
        wrapEl.style.visibility = 'hidden';
        wrapEl.style.opacity = '0';
        wrapEl.style.transform = 'translate3d(0, 0, 0) scale(1)';
        wrapEl.style.zIndex = '0';
        wrapEl.style.pointerEvents = 'none';
      }
    }

    // Update Canvas 2D wrapper layer (active OR outgoing canvas beat during cross-mode transition)
    const canvasLayer = !isActiveH5
      ? { beat: activeBeatObj, layer: trans.active, frac: resolved.localFrac }
      : outgoingBeatObj && !isOutgoingH5 && trans.outgoing
        ? { beat: outgoingBeatObj, layer: trans.outgoing, frac: 1 }
        : null;

    if (canvasWrapRef.current) {
      if (canvasLayer) {
        canvasWrapRef.current.style.visibility = 'visible';
        canvasWrapRef.current.style.opacity = String(canvasLayer.layer.opacity);
        canvasWrapRef.current.style.transform = formatLayerTransformCss(canvasLayer.layer);
        canvasWrapRef.current.style.zIndex = String(canvasLayer.layer.zIndex);
        canvasWrapRef.current.style.pointerEvents = !isActiveH5 ? 'auto' : 'none';
      } else {
        canvasWrapRef.current.style.visibility = 'hidden';
        canvasWrapRef.current.style.opacity = '0';
        canvasWrapRef.current.style.transform = 'translate3d(0, 0, 0) scale(1)';
        canvasWrapRef.current.style.zIndex = '0';
        canvasWrapRef.current.style.pointerEvents = 'none';
      }
    }

    if (!canvasLayer) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const targetW = proj.aspectRatio === '9:16' ? 540 : 960;
    const targetH = proj.aspectRatio === '9:16' ? 960 : 540;
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const imgEl = canvasLayer.beat.assetId
      ? imageCacheRef.current.get(canvasLayer.beat.assetId) ?? null
      : null;
    const compareImgEl = canvasLayer.beat.compareAssetId
      ? imageCacheRef.current.get(canvasLayer.beat.compareAssetId) ?? null
      : null;

    renderExplainerFrame({
      ctx,
      width: targetW,
      height: targetH,
      beat: canvasLayer.beat,
      beatIndex: canvasLayer.layer.beatIndex,
      totalBeats: proj.beats.length,
      progress: canvasLayer.frac,
      aspectRatio: proj.aspectRatio,
      themeId: proj.themeId,
      brandPaletteId: proj.brandPaletteId,
      subtitlePreset: proj.subtitlePreset,
      subtitleMode: proj.subtitleMode ?? 'vi',
      subtitleBottomPct: proj.subtitleBottomPct ?? 3,
      imageElement: imgEl,
      compareImageElement: compareImgEl,
      projectId: proj.id,
      projectTitle: proj.title,
      domain: proj.domain,
      selectedAnnotationId: playingRef.current ? null : selectedAnnotationIdRef.current,
    });
  }, []);

  // Measure available Center Stage container so 9:16 (540x960) & 16:9 (960x540) lock 100% exact aspect ratio + WYSIWYG scale
  useEffect(() => {
    const el = stageBoxRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 40 && rect.height > 40) {
        setStageBox({ w: rect.width, h: rect.height });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [viewMode, activeTab]);

  // Re-draw canvas whenever edits or selection happen while paused or tab switches to Tab 2
  useEffect(() => {
    if (viewMode === 'editor' && activeTab === 2 && !playingRef.current) {
      renderCanvasAtGlobalTime(globalTimeMsRef.current);
    }
  }, [viewMode, activeTab, activeProject, globalTimeMs, selectedAnnotationId, renderCanvasAtGlobalTime]);

  const startAudioForBeat = useCallback((beat: VideoBeat, localMs: number, speechRate: number) => {
    if (activeAudioBeatIdRef.current === beat.id) return;
    stopAllAudio();
    activeAudioBeatIdRef.current = beat.id;

    if (mutedRef.current) return;

    const playUrl = (url: string, startOffsetMs: number) => {
      if (!playingRef.current || activeAudioBeatIdRef.current !== beat.id || mutedRef.current) return;
      const audio = new Audio(url);
      audio.muted = mutedRef.current;
      audioWaitStartPerfRef.current = performance.now();
      const targetSec = Math.max(0, startOffsetMs / 1000);
      const startPlayback = () => {
        if (!playingRef.current || activeAudioBeatIdRef.current !== beat.id || audioElRef.current !== audio) return;
        if (targetSec > 0.08) {
          try {
            const safeMax = Number.isFinite(audio.duration) && audio.duration > 0.2 ? audio.duration - 0.1 : targetSec;
            audio.currentTime = Math.min(targetSec, safeMax);
          } catch {
            // Ignore seek error before metadata
          }
        }
        void audio.play().catch(() => {
          // Autoplay policy fallback — visual animation continues smoothly
        });
      };
      audioElRef.current = audio;
      if (targetSec > 0.08 && audio.readyState < 1) {
        audio.addEventListener('loadedmetadata', startPlayback, { once: true });
        audio.load();
      } else {
        startPlayback();
      }
    };

    if (beat.audioUrl) {
      playUrl(beat.audioUrl, localMs);
    } else {
      // Synthesize this single beat on-the-fly with the EXACT selected Male/Female Neural voice (0 token!)
      const proj = projectRef.current;
      const voiceId = proj?.voiceId ?? 'vi-VN-HoaiMyNeural';
      const isEn = voiceId.startsWith('en-');
      const spokenText = isEn && beat.narrationEn?.trim() ? beat.narrationEn : beat.narration;

      audioFetchingBeatIdRef.current = beat.id;
      audioWaitStartPerfRef.current = performance.now();
      void fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'single-beat',
          text: spokenText,
          voiceId,
          speechRate,
        }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data: { audioUrl?: string; audioId?: string; durationMs?: number } | null) => {
          if (audioFetchingBeatIdRef.current === beat.id) {
            audioFetchingBeatIdRef.current = null;
          }
          if (data?.audioUrl) {
            // Cache audioUrl + exact measured durationMs in memory so captions & transitions stay 100% synced
            beat.audioUrl = data.audioUrl;
            beat.audioId = data.audioId;
            if (typeof data.durationMs === 'number' && data.durationMs >= 1000) {
              beat.durationMs = data.durationMs;
            }
            playUrl(data.audioUrl, 0);
          }
        })
        .catch(() => {
          if (audioFetchingBeatIdRef.current === beat.id) {
            audioFetchingBeatIdRef.current = null;
          }
        });
    }
  }, [stopAllAudio]);

  // ROCK-SOLID 60fps PLAYBACK LOOP — ZERO dependency on globalTimeMs or selectedBeatIdx!
  const togglePlayback = useCallback(
    (forceState?: boolean) => {
      const proj = projectRef.current;
      if (!proj || proj.beats.length === 0) return;

      const nextPlaying = forceState !== undefined ? forceState : !playingRef.current;
      playingRef.current = nextPlaying;
      setPlaying(nextPlaying);

      if (!nextPlaying) {
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
        stopAllAudio();
        setGlobalTimeMs(globalTimeMsRef.current);
        return;
      }

      const totalMs = getTotalDurationMs(proj.beats);
      // Rewind to 00:00 if playhead is at the end OR still sitting at the default static preview offset on Beat #1
      if (globalTimeMsRef.current >= totalMs - 150 || isDefaultPreviewPosRef.current) {
        isDefaultPreviewPosRef.current = false;
        globalTimeMsRef.current = 0;
        setGlobalTimeMs(0);
        setSelectedBeatIdx(0);
      }

      lastFramePerfRef.current = performance.now();
      lastUiSyncRef.current = 0;

      const initialResolved = resolveBeatAtTime(proj.beats, globalTimeMsRef.current);
      startAudioForBeat(initialResolved.beat, initialResolved.localMs, proj.speechRate);

      const loop = (now: number) => {
        if (!playingRef.current) return;
        const currentProj = projectRef.current;
        if (!currentProj || currentProj.beats.length === 0) {
          playingRef.current = false;
          setPlaying(false);
          return;
        }

        const dt = Math.min(100, Math.max(0, now - lastFramePerfRef.current));
        lastFramePerfRef.current = now;

        const maxMs = getTotalDurationMs(currentProj.beats);
        const curResolved = resolveBeatAtTime(currentProj.beats, globalTimeMsRef.current);
        const beatStartMs = curResolved.beatStartMs;
        const beatEndMs = beatStartMs + Math.max(1000, curResolved.beat.durationMs || 4000);
        const audio = audioElRef.current;

        // Master Audio-Locked Clock: keep captions & H5 animations 100% locked to the spoken voiceover
        // so Slide #1 (and every beat) NEVER cuts off mid-sentence before its MP3 finishes!
        let nextMs = globalTimeMsRef.current + dt;
        const hasLiveAudio =
          !mutedRef.current &&
          Boolean(audio) &&
          activeAudioBeatIdRef.current === curResolved.beat.id &&
          !audio?.error;

        const isFetchingBeatAudio =
          !mutedRef.current &&
          audioFetchingBeatIdRef.current === curResolved.beat.id &&
          now - audioWaitStartPerfRef.current < 4500;

        if (isFetchingBeatAudio) {
          // Hold playhead briefly while on-the-fly single-beat TTS returns so captions never race ahead
          nextMs = globalTimeMsRef.current;
        } else if (hasLiveAudio && audio) {
          if (audio.ended) {
            // Calm visual breathing pause (650ms) after voice finishes so viewers absorb the full slide before transitioning!
            if (audioEndedAtPerfRef.current === null) {
              audioEndedAtPerfRef.current = now;
            }
            const holdElapsed = now - audioEndedAtPerfRef.current;
            if (holdElapsed < BEAT_BREATHING_PAUSE_MS) {
              nextMs = Math.min(beatEndMs - 16, globalTimeMsRef.current + dt);
            } else {
              audioEndedAtPerfRef.current = null;
              nextMs = beatEndMs;
            }
          } else if (!audio.paused && audio.readyState >= 2) {
            audioEndedAtPerfRef.current = null;
            const audioMs = beatStartMs + audio.currentTime * 1000;
            // Silky 60fps Audio-Locked PLL clock: eliminates audio.currentTime ~25Hz step jitter!
            nextMs = advanceSmoothAudioClock({
              prevMs: globalTimeMsRef.current,
              dtMs: dt,
              audioMs,
              beatStartMs,
              beatEndMs,
            });
          } else if (audio.readyState < 2 && now - audioWaitStartPerfRef.current < 2500) {
            // Audio is still buffering initial bytes -> hold playhead so timer doesn't race ahead
            nextMs = globalTimeMsRef.current;
          }
        }

        if (nextMs >= maxMs) {
          globalTimeMsRef.current = maxMs;
          renderCanvasAtGlobalTime(maxMs);
          setGlobalTimeMs(maxMs);
          playingRef.current = false;
          setPlaying(false);
          stopAllAudio();
          return;
        }

        globalTimeMsRef.current = nextMs;
        renderCanvasAtGlobalTime(nextMs);

        const resolved = resolveBeatAtTime(currentProj.beats, nextMs);
        if (resolved.beat.id !== activeAudioBeatIdRef.current) {
          startAudioForBeat(resolved.beat, resolved.localMs, currentProj.speechRate);
          setSelectedBeatIdx(resolved.beatIndex);
        }

        // Throttle React playhead/caption state sync to ~11fps while Canvas + H5 __seek run at pure 60fps
        if (now - lastUiSyncRef.current >= 90) {
          lastUiSyncRef.current = now;
          setGlobalTimeMs(Math.round(nextMs));
          setSelectedBeatIdx(resolved.beatIndex);
        }

        rafRef.current = requestAnimationFrame(loop);
      };

      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(loop);
    },
    [renderCanvasAtGlobalTime, startAudioForBeat, stopAllAudio],
  );

  // Seek to an exact millisecond on the global timeline
  const seekToGlobalMs = useCallback(
    (targetMs: number) => {
      const proj = projectRef.current;
      if (!proj || proj.beats.length === 0) return;
      const totalMs = getTotalDurationMs(proj.beats);
      const clamped = Math.max(0, Math.min(totalMs, targetMs));
      isDefaultPreviewPosRef.current = false;
      lastPreloadedBeatIdRef.current = null;
      audioEndedAtPerfRef.current = null;
      globalTimeMsRef.current = clamped;
      setGlobalTimeMs(Math.round(clamped));

      const resolved = resolveBeatAtTime(proj.beats, clamped);
      setSelectedBeatIdx(resolved.beatIndex);
      renderCanvasAtGlobalTime(clamped);

      if (playingRef.current) {
        activeAudioBeatIdRef.current = null;
    audioFetchingBeatIdRef.current = null;
        startAudioForBeat(resolved.beat, resolved.localMs, proj.speechRate);
      }
    },
    [renderCanvasAtGlobalTime, startAudioForBeat],
  );

  const jumpToBeat = useCallback(
    (idx: number) => {
      const proj = projectRef.current;
      if (!proj || proj.beats.length === 0) return;
      const safeIdx = Math.max(0, Math.min(proj.beats.length - 1, idx));
      const beatStart = getBeatStartMs(proj.beats, safeIdx);
      const beatDur = proj.beats[safeIdx].durationMs || 4000;
      // Land at 78% into beat when paused so full H5 diagrams, connectors, charts & annotations are 100% revealed for editing (before outgoing transition)!
      const offset = playingRef.current
        ? 0
        : Math.max(800, Math.min(Math.max(800, beatDur - 550), Math.round(beatDur * 0.78)));
      seekToGlobalMs(beatStart + offset);
    },
    [seekToGlobalMs],
  );

  // Spacebar shortcut for Play/Pause in Tab 2
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (viewMode !== 'editor' || activeTab !== 2 || settingsOpen) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlayback();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, settingsOpen, togglePlayback]);

  // Explicit & auto-debounced zero-token server save (always persists style, palette, subtitle, script & edits!)
  const flushSaveProject = useCallback(
    async (explicitProj?: LectureVideoProject, showToast = false): Promise<boolean> => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      const target = explicitProj ?? projectRef.current;
      if (!target || !hydratedProjectIdsRef.current.has(target.id)) return false;
      setSaveState('saving');
      try {
        const res = await fetch('/api/projects', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: target.id, patch: target }),
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        setSaveState('saved');
        if (showToast) {
          setBanner({
            kind: 'success',
            text: `Đã lưu cấu hình màu sắc, phong cách, phụ đề & kịch bản của "${target.title}". Bạn có thể quay về Kho Video an toàn!`,
          });
        }
        return true;
      } catch (err) {
        setSaveState('error');
        if (showToast) {
          setBanner({
            kind: 'warn',
            text: `Lưu dự án chưa thành công (${err instanceof Error ? err.message : 'lỗi mạng'}). Hãy thử bấm Lưu lại.`,
          });
        }
        return false;
      }
    },
    [],
  );

  // Cmd+S / Ctrl+S shortcut to save immediately in Editor
  useEffect(() => {
    const onSaveKey = (e: KeyboardEvent) => {
      if (viewMode !== 'editor' || settingsOpen) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void flushSaveProject(undefined, true);
      }
    };
    window.addEventListener('keydown', onSaveKey);
    return () => window.removeEventListener('keydown', onSaveKey);
  }, [viewMode, settingsOpen, flushSaveProject]);

  const updateActiveProjectLocal = useCallback(
    (updater: (prev: LectureVideoProject) => LectureVideoProject, persist = true) => {
      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== activeId) return p;
          const next = updater(p);
          projectRef.current = next;
          if (persist && hydratedProjectIdsRef.current.has(next.id)) {
            setSaveState('dirty');
            if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
            saveTimerRef.current = setTimeout(() => {
              void flushSaveProject(next, false);
            }, 450);
          }
          return next;
        }),
      );
    },
    [activeId, flushSaveProject],
  );

  // Reset inline H5 text & LaTeX editing cleanly when beat, project, or playback changes
  useEffect(() => {
    setH5InlineEditing(false);
    setH5FormulaCount(0);
    setActiveLatexEdit(null);
    activeLatexElRef.current = null;
    pendingLatexEditsRef.current = [];
  }, [selectedBeatIdx, activeId, playing]);

  const handleStartH5InlineEdit = useCallback(() => {
    const proj = projectRef.current;
    if (!proj) return;
    const beat = proj.beats[Math.min(selectedBeatIdx, proj.beats.length - 1)];
    if (!beat) return;
    const iframe = h5IframeMapRef.current.get(beat.id);
    const doc = iframe?.contentDocument;
    if (!doc) {
      setBanner({ kind: 'warn', text: 'Slide H5 đang tải, vui lòng chờ 1 giây rồi bấm lại.' });
      return;
    }

    pendingLatexEditsRef.current = [];
    setActiveLatexEdit(null);
    activeLatexElRef.current = null;

    // 1. Detect KaTeX / MathViz.renderTex formula containers FIRST so we never mangle their spans!
    const formulaNodes: HTMLElement[] = [];
    const seenFormulaSet = new Set<HTMLElement>();
    const rawFormulaEls = Array.from(
      doc.querySelectorAll<HTMLElement>('[data-alv-latex], .katex-display, .katex'),
    );
    for (const fEl of rawFormulaEls) {
      const container =
        fEl.closest<HTMLElement>('[data-alv-latex]') ||
        fEl.closest<HTMLElement>('.katex-display') ||
        fEl.closest<HTMLElement>('.katex') ||
        fEl;
      if (seenFormulaSet.has(container)) continue;
      // Prefer parent wrapper if it has an id and only holds this formula (e.g., #formula-box)
      const host =
        container.parentElement &&
        container.parentElement.id &&
        container.parentElement.children.length === 1
          ? container.parentElement
          : container;
      if (seenFormulaSet.has(host)) continue;
      const annTex = host.querySelector('annotation[encoding="application/x-tex"]')?.textContent?.trim();
      const attrTex = host.getAttribute('data-alv-latex')?.trim() || container.getAttribute('data-alv-latex')?.trim();
      const origTex = attrTex || annTex || '';
      if (!origTex) continue;
      seenFormulaSet.add(container);
      seenFormulaSet.add(host);
      host.dataset.alvOrigLatex = origTex;
      host.dataset.alvCurrentLatex = origTex;
      host.style.outline = '2px dashed #A855F7';
      host.style.outlineOffset = '4px';
      host.style.borderRadius = '8px';
      host.style.cursor = 'pointer';
      host.title = 'Click để sửa hoặc dán mã LaTeX';
      host.onclick = (ev: MouseEvent) => {
        ev.preventDefault();
        ev.stopPropagation();
        activeLatexElRef.current = host;
        setActiveLatexEdit({
          origTex: host.dataset.alvOrigLatex || origTex,
          currentTex: host.dataset.alvCurrentLatex || origTex,
          targetId: host.id || undefined,
        });
      };
      formulaNodes.push(host);
    }

    // 2. Mark editable regular HTML text elements (excluding anything inside KaTeX/formula hosts!)
    const candidates = Array.from(
      doc.querySelectorAll<HTMLElement>(
        'h1, h2, h3, h4, p, li, td, th, span, div, .h5-title, .h5-badge, .h5-card-head, .h5-card-sub, .h5-pill',
      ),
    );
    let editableCount = 0;
    for (const el of candidates) {
      if (el.closest('svg, script, style, code, pre, .katex, .katex-display, [data-alv-orig-latex]')) continue;
      if (el.querySelector('.katex, .katex-display, [data-alv-orig-latex]')) continue;
      const hasChildBlocks = Array.from(el.children).some((ch) =>
        /^(DIV|P|H1|H2|H3|H4|UL|OL|LI|TABLE|SVG|SECTION|ARTICLE|PRE|CODE)$/i.test(ch.tagName),
      );
      if (hasChildBlocks) continue;
      const txt = (el.textContent || '').trim();
      if (txt.length < 2 || txt.length > 260) continue;
      if (el.children.length === 1 && (el.children[0].textContent || '').trim() === txt) continue;
      el.dataset.alvOrigText = txt;
      el.setAttribute('contenteditable', 'true');
      el.style.outline = '1.5px dashed #38BDF8';
      el.style.outlineOffset = '2px';
      el.style.borderRadius = '4px';
      el.style.cursor = 'text';
      editableCount += 1;
    }

    setH5FormulaCount(formulaNodes.length);
    if (editableCount === 0 && formulaNodes.length === 0) {
      setBanner({
        kind: 'info',
        text: 'Slide này vẽ chủ yếu bằng đồ thị SVG/3D nên không có ô chữ hoặc công thức KaTeX rời để sửa trực tiếp.',
      });
      return;
    }
    setH5InlineEditing(true);
  }, [selectedBeatIdx]);

  const renderLatexIntoHost = useCallback((host: HTMLElement | null, rawTex: string) => {
    if (!host) return;
    const cleanTex = stripOuterLatexDelimiters(rawTex);
    const win = host.ownerDocument.defaultView as unknown as {
      katex?: { render: (t: string, el: HTMLElement, opts?: Record<string, unknown>) => void };
    } | null;
    const displayMode = Boolean(host.classList.contains('katex-display') || host.querySelector('.katex-display'));
    try {
      if (win?.katex && typeof win.katex.render === 'function') {
        win.katex.render(cleanTex, host, { displayMode, throwOnError: false, strict: false });
        return;
      }
    } catch {
      // fallback below
    }
    host.textContent = cleanTex;
  }, []);

  const handleChangeLatexDraft = useCallback(
    (nextTex: string) => {
      setActiveLatexEdit((prev) => (prev ? { ...prev, currentTex: nextTex } : null));
      if (activeLatexElRef.current) {
        renderLatexIntoHost(activeLatexElRef.current, nextTex);
      }
    },
    [renderLatexIntoHost],
  );

  const handleCloseLatexEdit = useCallback(() => {
    if (activeLatexElRef.current && activeLatexEdit) {
      const committed = activeLatexElRef.current.dataset.alvCurrentLatex || activeLatexEdit.origTex;
      renderLatexIntoHost(activeLatexElRef.current, committed);
    }
    setActiveLatexEdit(null);
    activeLatexElRef.current = null;
  }, [activeLatexEdit, renderLatexIntoHost]);

  const handleApplyLatexEdit = useCallback(() => {
    if (!activeLatexEdit) return;
    const cleanNext = stripOuterLatexDelimiters(activeLatexEdit.currentTex);
    if (!cleanNext) {
      setActiveLatexEdit(null);
      return;
    }
    if (activeLatexElRef.current) {
      activeLatexElRef.current.dataset.alvCurrentLatex = cleanNext;
      renderLatexIntoHost(activeLatexElRef.current, cleanNext);
    }
    pendingLatexEditsRef.current = [
      ...pendingLatexEditsRef.current.filter((x) => x.origTex !== activeLatexEdit.origTex),
      {
        origTex: activeLatexEdit.origTex,
        nextTex: cleanNext,
        targetId: activeLatexEdit.targetId,
      },
    ];
    setActiveLatexEdit(null);
    activeLatexElRef.current = null;
  }, [activeLatexEdit, renderLatexIntoHost]);

  const handleCancelH5InlineEdit = useCallback(() => {
    const proj = projectRef.current;
    const beat = proj?.beats[Math.min(selectedBeatIdx, (proj?.beats.length ?? 1) - 1)];
    const doc = beat ? h5IframeMapRef.current.get(beat.id)?.contentDocument : null;
    if (doc) {
      doc.querySelectorAll<HTMLElement>('[data-alv-orig-text]').forEach((el) => {
        if (typeof el.dataset.alvOrigText === 'string') {
          el.textContent = el.dataset.alvOrigText;
        }
        el.removeAttribute('contenteditable');
        el.style.outline = '';
        el.style.outlineOffset = '';
        el.style.cursor = '';
        delete el.dataset.alvOrigText;
      });
      doc.querySelectorAll<HTMLElement>('[data-alv-orig-latex]').forEach((el) => {
        if (typeof el.dataset.alvOrigLatex === 'string') {
          renderLatexIntoHost(el, el.dataset.alvOrigLatex);
        }
        el.style.outline = '';
        el.style.outlineOffset = '';
        el.style.cursor = '';
        el.onclick = null;
        delete el.dataset.alvOrigLatex;
        delete el.dataset.alvCurrentLatex;
      });
    }
    pendingLatexEditsRef.current = [];
    activeLatexElRef.current = null;
    setActiveLatexEdit(null);
    setH5FormulaCount(0);
    setH5InlineEditing(false);
  }, [selectedBeatIdx, renderLatexIntoHost]);

  const handleSaveH5InlineEdit = useCallback(() => {
    const proj = projectRef.current;
    if (!proj) return;
    const beatIdx = Math.min(selectedBeatIdx, proj.beats.length - 1);
    const beat = proj.beats[beatIdx];
    if (!beat || !beat.h5Html) {
      setH5InlineEditing(false);
      return;
    }
    const doc = h5IframeMapRef.current.get(beat.id)?.contentDocument;
    if (!doc) {
      setH5InlineEditing(false);
      return;
    }

    // If user still has LaTeX popover open when clicking Lưu chữ, commit that draft too!
    if (activeLatexEdit) {
      const cleanDraft = stripOuterLatexDelimiters(activeLatexEdit.currentTex);
      if (cleanDraft && cleanDraft !== activeLatexEdit.origTex) {
        pendingLatexEditsRef.current = [
          ...pendingLatexEditsRef.current.filter((x) => x.origTex !== activeLatexEdit.origTex),
          { origTex: activeLatexEdit.origTex, nextTex: cleanDraft, targetId: activeLatexEdit.targetId },
        ];
      }
    }

    const escapeHtmlText = (s: string) =>
      s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const replacements: Array<{ orig: string; next: string }> = [];
    doc.querySelectorAll<HTMLElement>('[data-alv-orig-text]').forEach((el) => {
      const orig = el.dataset.alvOrigText ?? '';
      const next = (el.textContent || '').trim();
      if (orig && next && orig !== next) {
        replacements.push({ orig, next });
      }
      el.removeAttribute('contenteditable');
      el.style.outline = '';
      el.style.outlineOffset = '';
      el.style.cursor = '';
      delete el.dataset.alvOrigText;
    });
    doc.querySelectorAll<HTMLElement>('[data-alv-orig-latex]').forEach((el) => {
      el.style.outline = '';
      el.style.outlineOffset = '';
      el.style.cursor = '';
      el.onclick = null;
      delete el.dataset.alvOrigLatex;
      delete el.dataset.alvCurrentLatex;
    });

    const latexEdits = [...pendingLatexEditsRef.current];
    pendingLatexEditsRef.current = [];
    activeLatexElRef.current = null;
    setActiveLatexEdit(null);
    setH5FormulaCount(0);
    setH5InlineEditing(false);

    if (replacements.length === 0 && latexEdits.length === 0) return;

    let nextHtml = beat.h5Html;
    let appliedText = 0;
    let appliedLatex = 0;
    for (const { orig, next } of replacements) {
      const escapedOrig = escapeHtmlText(orig);
      const escapedNext = escapeHtmlText(next);
      if (nextHtml.includes(escapedOrig)) {
        nextHtml = nextHtml.replace(escapedOrig, escapedNext);
        appliedText += 1;
      } else if (nextHtml.includes(orig)) {
        nextHtml = nextHtml.replace(orig, escapedNext);
        appliedText += 1;
      }
    }
    for (const le of latexEdits) {
      const res = replaceLatexInH5Html(nextHtml, le.origTex, le.nextTex, le.targetId);
      if (res.replaced) {
        nextHtml = res.html;
        appliedLatex += 1;
      }
    }
    if (appliedText > 0 || appliedLatex > 0) {
      updateActiveProjectLocal((p) => ({
        ...p,
        beats: p.beats.map((item, i) => (i === beatIdx ? { ...item, h5Html: nextHtml } : item)),
      }));
      setH5EditRev((r) => r + 1);
      const parts: string[] = [];
      if (appliedText > 0) parts.push(`${appliedText} đoạn chữ`);
      if (appliedLatex > 0) parts.push(`${appliedLatex} công thức LaTeX`);
      setBanner({
        kind: 'success',
        text: `Đã cập nhật trực tiếp ${parts.join(' & ')} trên slide H5 Cảnh #${beatIdx + 1} (0 token)!`,
      });
    }
  }, [selectedBeatIdx, activeLatexEdit, updateActiveProjectLocal]);

  // Reset save badge cleanly when switching active project
  useEffect(() => {
    setSaveState('idle');
  }, [activeId]);

  const handleLeaveEditorToHome = useCallback(async () => {
    togglePlayback(false);
    if (saveTimerRef.current || saveState === 'dirty' || saveState === 'error') {
      await flushSaveProject();
    }
    setViewMode('home');
    void refreshProjectsSummary();
  }, [togglePlayback, saveState, flushSaveProject, refreshProjectsSummary]);

  // Upload Images (compressed <= 1024px) & Slides/Documents (local 0-token ingest)
  const handleFileUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || !activeProject) return;
    setIngesting(true);
    setBanner(null);

    try {
      const newAssets: IngestedAsset[] = [];
      const serverForm = new FormData();
      let hasServerFiles = false;

      for (const file of Array.from(fileList)) {
        if (file.type.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(file.name)) {
          const compressed = await compressImageInBrowser(file, 1024, 0.84);
          newAssets.push({
            id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            name: file.name,
            kind: 'image',
            mimeType: 'image/jpeg',
            dataUrl: compressed.dataUrl,
            width: compressed.width,
            height: compressed.height,
            sizeBytes: compressed.sizeBytes,
            savedVisionPct: compressed.savedVisionPct,
          });
        } else {
          serverForm.append('files', file);
          hasServerFiles = true;
        }
      }

      if (hasServerFiles) {
        const res = await fetch('/api/ingest', { method: 'POST', body: serverForm });
        const data = (await res.json()) as { assets?: IngestedAsset[]; error?: string };
        if (!res.ok) throw new Error(data.error || 'Lỗi bóc tài liệu');
        if (Array.isArray(data.assets)) newAssets.push(...data.assets);
      }

      updateActiveProjectLocal((p) => ({
        ...p,
        assets: [...p.assets, ...newAssets],
      }));

      const savedPct = newAssets.find((a) => (a.savedVisionPct ?? 0) > 0)?.savedVisionPct;
      setBanner({
        kind: 'success',
        text: `Đã tải lên ${newAssets.length} tệp thành công.`,
      });
    } catch (err) {
      setBanner({
        kind: 'warn',
        text: err instanceof Error ? err.message : 'Không thể đọc tệp tải lên.',
      });
    } finally {
      setIngesting(false);
    }
  };

  // Step 1 -> Step 2: 1-Shot Storyboard Generation
  const handleGenerateStoryboard = async () => {
    if (!activeProject) return;
    if (!activeProject.prompt.trim()) {
      setBanner({ kind: 'warn', text: 'Hãy nhập chủ đề hoặc yêu cầu tạo video trước.' });
      return;
    }
    togglePlayback(false);
    setGenerating(true);
    setBanner(null);

    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'full',
          projectId: activeProject.id,
          prompt: activeProject.prompt,
          domain: activeProject.domain,
          targetDurationSec: activeProject.targetDurationSec,
          depthPreset: activeProject.depthPreset,
          aspectRatio: activeProject.aspectRatio,
          stylePreset: activeProject.stylePreset,
          speechRate: activeProject.speechRate,
          visualMixMode: activeProject.visualMixMode ?? 'auto-hybrid',
          assets: activeProject.assets,
        }),
      });
      const data = (await res.json()) as {
        project?: LectureVideoProject;
        warningVi?: string;
        error?: string;
      };
      if (!res.ok || !data.project) {
        throw new Error(data.error || 'Lỗi sinh kịch bản');
      }
      projectRef.current = data.project;
      setProjects((prev) => prev.map((p) => (p.id === data.project!.id ? data.project! : p)));
      const syncedBeat = resolveBeatAtTime(data.project.beats, globalTimeMsRef.current);
      setSelectedBeatIdx(syncedBeat.beatIndex);
      globalTimeMsRef.current = 1200;
      isDefaultPreviewPosRef.current = true;
      setGlobalTimeMs(1200);
      setSelectedBeatIdx(0);
      setActiveTab(2); // Jump directly into NLE Editor for Hậu kiểm!
      setBanner({
        kind: data.warningVi ? 'warn' : 'success',
        text:
          data.warningVi ||
          `AI (${data.project.lastTokenUsage?.model ?? settings?.model}) đã tạo ${data.project.beats.length} cảnh — tốn ${data.project.lastTokenUsage?.totalTokens.toLocaleString('vi-VN') ?? 0} tokens (~${(data.project.lastTokenUsage?.costVnd ?? 0).toLocaleString('vi-VN')} VNĐ). Mời bạn hậu kiểm & bấm Play xem thử!`,
      });
    } catch (err) {
      setBanner({
        kind: 'warn',
        text: err instanceof Error ? err.message : 'Không thể sinh kịch bản.',
      });
    } finally {
      setGenerating(false);
    }
  };

  // Surgical 1-beat rewrite (~200 tokens)
  const handleRewriteSingleBeat = async () => {
    if (!activeProject) return;
    const beat = activeProject.beats[selectedBeatIdx];
    if (!beat) return;
    setRewritingBeat(true);
    setBanner(null);
    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'rewrite-beat',
          projectId: activeProject.id,
          beatId: beat.id,
          instruction: rewritePrompt.trim() || 'Viết ngắn gọn, rõ ý và cuốn hút hơn',
        }),
      });
      const data = (await res.json()) as {
        project?: LectureVideoProject;
        warningVi?: string;
        error?: string;
        needApiKey?: boolean;
      };
      if (!res.ok || !data.project) {
        if (data.needApiKey) setSettingsOpen(true);
        throw new Error(data.error || 'Không thể viết lại cảnh này. Vui lòng kiểm tra lại API Key.');
      }
      projectRef.current = data.project;
      setProjects((prev) => prev.map((p) => (p.id === data.project!.id ? data.project! : p)));
      setRewritePrompt('');
      setBanner({
        kind: data.warningVi ? 'warn' : 'success',
        text:
          data.warningVi ||
          `Đã viết lại riêng cảnh #${selectedBeatIdx + 1} (chỉ tốn ${data.project.lastTokenUsage?.totalTokens ?? 0} tokens).`,
      });
    } catch (err) {
      setBanner({
        kind: 'warn',
        text: err instanceof Error ? err.message : 'Lỗi khi nhờ AI viết lại cảnh.',
      });
    } finally {
      setRewritingBeat(false);
    }
  };

  const handlePreviewVoice = async (voiceId: VoiceId) => {
    setPreviewingVoice(true);
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'preview', voiceId, speechRate: activeProject?.speechRate ?? 1.0 }),
      });
      const data = (await res.json()) as { audioUrl?: string };
      if (data.audioUrl) {
        const audio = new Audio(data.audioUrl);
        await audio.play().catch(() => {});
      }
    } finally {
      setPreviewingVoice(false);
    }
  };

  // Serverless-safe chunked TTS (3 beats per request = ~2s each, NEVER hits 30s Netlify timeout!)
  const synthesizeProjectBeatsChunked = async (
    proj: LectureVideoProject,
    chosenVoice: VoiceId,
    speechRate: number,
    onProgress?: (updated: LectureVideoProject, doneCount: number, totalCount: number) => void,
  ): Promise<{ project: LectureVideoProject; synthesizedCount: number; cachedCount: number }> => {
    const isEnglishVoice = chosenVoice.startsWith('en-');
    const updatedBeats = [...proj.beats];
    let synthesizedCount = 0;
    let cachedCount = 0;
    const CHUNK_SIZE = 3;

    for (let i = 0; i < updatedBeats.length; i += CHUNK_SIZE) {
      const batch = updatedBeats.slice(i, i + CHUNK_SIZE).map((b, offset) => ({
        index: i + offset,
        text: isEnglishVoice && b.narrationEn?.trim() ? b.narrationEn : b.narration,
      }));
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'batch-beats',
          beats: batch,
          voiceId: chosenVoice,
          speechRate,
        }),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new Error(errText.slice(0, 140) || `Lỗi lồng tiếng nhóm cảnh ${i + 1}-${i + batch.length}`);
      }
      const data = (await res.json()) as {
        results?: Array<{
          index: number;
          audioId: string;
          audioUrl: string;
          durationMs: number;
          cached?: boolean;
        }>;
      };
      for (const item of data.results ?? []) {
        if (updatedBeats[item.index]) {
          updatedBeats[item.index] = {
            ...updatedBeats[item.index],
            audioId: item.audioId,
            audioUrl: item.audioUrl,
            durationMs: item.durationMs,
          };
          synthesizedCount += 1;
          if (item.cached) cachedCount += 1;
        }
      }
      const intermediate: LectureVideoProject = {
        ...proj,
        voiceId: chosenVoice,
        speechRate,
        beats: [...updatedBeats],
      };
      onProgress?.(intermediate, Math.min(i + CHUNK_SIZE, updatedBeats.length), updatedBeats.length);
    }

    const finalProj: LectureVideoProject = {
      ...proj,
      voiceId: chosenVoice,
      speechRate,
      beats: updatedBeats,
    };

    try {
      const saveRes = await fetch('/api/projects', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: proj.id, patch: finalProj }),
      });
      if (saveRes.ok) {
        const savedJson = (await saveRes.json()) as { project?: LectureVideoProject };
        if (savedJson.project) {
          return { project: savedJson.project, synthesizedCount, cachedCount };
        }
      }
    } catch {
      // keep client-synced project if persist fails transiently
    }

    return { project: finalProj, synthesizedCount, cachedCount };
  };

  // Step 3A: Synthesize all Vietnamese/English MP3s via Edge-TTS (0đ) in serverless-safe chunks of 3 beats
  const handleSynthesizeAllAudio = async (voiceOverride?: VoiceId): Promise<LectureVideoProject | null> => {
    if (!activeProject) return null;
    const chosenVoice = voiceOverride ?? activeProject.voiceId;
    togglePlayback(false);
    setSynthesizing(true);
    setBanner(null);
    try {
      const { project: savedProject, synthesizedCount, cachedCount } =
        await synthesizeProjectBeatsChunked(
          activeProject,
          chosenVoice,
          activeProject.speechRate,
          (partialProj, doneCount, totalCount) => {
            projectRef.current = partialProj;
            setProjects((prev) => prev.map((p) => (p.id === partialProj.id ? partialProj : p)));
            setBanner({
              kind: 'info',
              text: `Đang lồng tiếng giọng Neural: ${doneCount}/${totalCount} cảnh...`,
            });
          },
        );
      projectRef.current = savedProject;
      setProjects((prev) => prev.map((p) => (p.id === savedProject.id ? savedProject : p)));
      const syncedBeat = resolveBeatAtTime(savedProject.beats, globalTimeMsRef.current);
      setSelectedBeatIdx(syncedBeat.beatIndex);
      setBanner({
        kind: 'success',
        text: `Đã lồng tiếng xong ${synthesizedCount}/${savedProject.beats.length} cảnh (0 token — tái dùng cache ${cachedCount} cảnh)!`,
      });
      return savedProject;
    } catch (err) {
      setBanner({
        kind: 'warn',
        text: err instanceof Error ? err.message : 'Lỗi lồng tiếng Edge-TTS.',
      });
      return null;
    } finally {
      setSynthesizing(false);
    }
  };

  // Generate Multi-Domain H5 Animation (single beat, bespoke AI opening intro, or serverless-safe chunked batch)
  const handleGenerateH5 = async (
    mode: 'single' | 'opening-intro' | 'batch-diagrams',
    overrideInstruction?: string,
  ) => {
    if (!activeProject) return;
    if (
      !settings ||
      settings.providerId === 'demo' ||
      (!settings.hasApiKey &&
        settings.providerId !== 'antigravity-cli' &&
        settings.providerId !== 'ollama-local' &&
        settings.providerId !== 'lmstudio-local' &&
        settings.providerId !== 'vllm-local')
    ) {
      setBanner({
        kind: 'warn',
        text: 'Chưa gắn API Key AI (Gemini / OpenAI / DeepSeek). Vui lòng nhập API Key trong bảng Cài đặt để AI vẽ hoạt hình H5 mới!',
      });
      setSettingsOpen(true);
      return;
    }
    const beat = activeProject.beats[selectedBeatIdx];
    if ((mode === 'single' || mode === 'opening-intro') && !beat) return;
    togglePlayback(false);
    setH5GenMode(mode === 'batch-diagrams' ? 'h5-batch' : 'h5-single');
    setGeneratingH5(true);
    setBanner(null);

    try {
      await fetch('/api/projects', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: activeProject.id, patch: activeProject }),
      });

      if (mode === 'batch-diagrams') {
        const missingTargets = activeProject.beats.filter(
          (b) => b.visualMode === 'diagram-2d' || (b.visualMode === 'h5-scene' && !b.h5Html),
        );
        // If every scene already has H5, allow redrawing all non-title/non-photo scenes with the new instruction!
        const targets =
          missingTargets.length > 0
            ? missingTargets
            : activeProject.beats.filter(
                (b) => b.visualMode !== 'title-card' && b.visualMode !== 'image-focus',
              );
        if (targets.length === 0) {
          setBanner({ kind: 'info', text: 'Chưa có cảnh sơ đồ/H5 nào để vẽ (chỉ có thẻ mở đầu hoặc ảnh gốc).' });
          return;
        }
        const updatedBeats = [...activeProject.beats];
        const nextHistory = [...(activeProject.tokenHistory ?? [])];
        let totalTokens = 0;
        let totalVnd = 0;
        let totalGen = 0;
        const WAVE = settings.providerId === 'antigravity-cli' ? 4 : 3;
        const totalWaves = Math.max(1, Math.ceil(targets.length / WAVE));
        const buildWaveBeatStates = (excludeBeatId: string) =>
          updatedBeats
            .filter((x) => Boolean(x.h5Html && x.id !== excludeBeatId))
            .map((x) => ({
              beatId: x.id,
              h5TemplateId: x.h5TemplateId,
              simulationFamily: x.simulationFamily,
              stageShell: x.stageShell,
              usedEngines: Array.from(
                new Set(
                  x.h5Html?.match(
                    /\b(?:MathViz|SketchViz|ChartViz|EChartsViz|MetaphorViz|SimViz|ThreeViz|FlowLayout|DiagramKit|MotionKit|HanziViz|GeoViz|AlgoViz|PhysicsViz|ChemViz|BioMedViz|EditorialViz|DesignViz|InteriorViz|WaveViz|ProjectViz|CivilViz|FinanceViz|HospitalityViz|WhiteboardViz)\.[A-Za-z0-9_]+\b/g,
                  ) ?? [],
                ),
              ),
              hasGiantCircle: Boolean(
                x.h5Html && /sp-hub-svg|sp-conn-svg|<circle[^>]*\br=["'](?:[7-9]\d|[1-9]\d{2})/i.test(x.h5Html),
              ),
            }));
        const runSingleH5 = async (b: VideoBeat) => {
          const ctrl = new AbortController();
          const timer = window.setTimeout(() => ctrl.abort(), 110_000);
          try {
            const res = await fetch('/api/generate-h5', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              signal: ctrl.signal,
              body: JSON.stringify({
                projectId: activeProject.id,
                beatId: b.id,
                mode: 'single',
                renderMode: h5RenderMode,
                persist: false,
                customInstruction: h5Prompt.trim() || undefined,
                usedDslTemplates: updatedBeats
                  .map((x) => x.h5TemplateId)
                  .filter((t): t is string => Boolean(t && t.startsWith('dsl:'))),
                renderedBeatStates: buildWaveBeatStates(b.id),
              }),
            });
            const data = (await res.json().catch(() => ({}))) as {
              beatId?: string;
              h5Html?: string;
              h5TemplateId?: string;
              simulationFamily?: VideoBeat['simulationFamily'];
              stageShell?: VideoBeat['stageShell'];
              usage?: LectureVideoProject['lastTokenUsage'];
              needApiKey?: boolean;
              error?: string;
            };
            if (!res.ok || !data.h5Html) {
              if (data.needApiKey) setSettingsOpen(true);
              throw new Error(data.error || `Lỗi vẽ H5 cảnh ${b.title}`);
            }
            return data;
          } catch (err) {
            if (err instanceof DOMException && err.name === 'AbortError') {
              throw new Error(`Hết thời gian chờ (110s) khi vẽ H5 cảnh "${b.title}"`);
            }
            throw err;
          } finally {
            window.clearTimeout(timer);
          }
        };

        const allFailedBeats: Array<{ id: string; title: string; error: string }> = [];
        const isFatalAuthErr = (msg: string) =>
          /\b401\b|\b403\b|api key|invalid.*key|unauthorized|chưa kết nối api/i.test(msg);

        for (let i = 0; i < targets.length; i += WAVE) {
          const waveNum = Math.floor(i / WAVE) + 1;
          const slice = targets.slice(i, i + WAVE);
          setLiveProgress({
            pct: 12 + Math.round((i / Math.max(1, targets.length)) * 80),
            stepIdx: 1,
            statusLine: `Đang vẽ hoạt hình H5 (${i + 1}–${Math.min(i + WAVE, targets.length)} / ${targets.length} cảnh)...`,
            subDetail: `Đợt ${waveNum}/${totalWaves} · Đã xong ${totalGen}/${targets.length} cảnh`,
          });
          setBanner({
            kind: 'info',
            text: `AI đang vẽ hoạt hình H5 song song (Đợt ${waveNum}/${totalWaves}): ${i + 1}–${Math.min(i + WAVE, targets.length)}/${targets.length} cảnh...`,
          });
          const settled = await Promise.allSettled(slice.map((b) => runSingleH5(b)));
          let retryQueue: Array<{ beat: VideoBeat; err: string }> = [];
          settled.forEach((r, sIdx) => {
            if (r.status === 'fulfilled' && r.value.beatId && r.value.h5Html) {
              const idx = updatedBeats.findIndex((x) => x.id === r.value.beatId);
              if (idx !== -1) {
                updatedBeats[idx] = {
                  ...updatedBeats[idx],
                  visualMode: 'h5-scene',
                  h5Html: r.value.h5Html,
                  h5TemplateId: r.value.h5TemplateId || 'ai-generated',
                  simulationFamily: updatedBeats[idx].simulationFamily ?? r.value.simulationFamily,
                  stageShell: updatedBeats[idx].stageShell ?? r.value.stageShell,
                };
                totalGen += 1;
              }
              if (r.value.usage) {
                nextHistory.push(r.value.usage);
                totalTokens += r.value.usage.totalTokens ?? 0;
                totalVnd += r.value.usage.costVnd ?? 0;
              }
            } else if (r.status === 'rejected') {
              const msg = r.reason instanceof Error ? r.reason.message : String(r.reason);
              retryQueue.push({ beat: slice[sIdx], err: msg });
            }
          });
          if (retryQueue.length === slice.length && retryQueue.every((q) => isFatalAuthErr(q.err))) {
            throw new Error(retryQueue[0].err);
          }
          // Auto-retry transient failures 1x with backoff (server already runs internal self-heal + DSL rescue)
          for (let retryRound = 0; retryRound < 1 && retryQueue.length > 0; retryRound++) {
            await new Promise((resWait) => setTimeout(resWait, 1800));
            const retried = await Promise.allSettled(retryQueue.map((q) => runSingleH5(q.beat)));
            const stillFailed: Array<{ beat: VideoBeat; err: string }> = [];
            retried.forEach((rr, rIdx) => {
              if (rr.status === 'fulfilled' && rr.value.beatId && rr.value.h5Html) {
                const idx = updatedBeats.findIndex((x) => x.id === rr.value.beatId);
                if (idx !== -1) {
                  updatedBeats[idx] = {
                    ...updatedBeats[idx],
                    visualMode: 'h5-scene',
                    h5Html: rr.value.h5Html,
                    h5TemplateId: rr.value.h5TemplateId || 'ai-generated',
                    simulationFamily: updatedBeats[idx].simulationFamily ?? rr.value.simulationFamily,
                    stageShell: updatedBeats[idx].stageShell ?? rr.value.stageShell,
                  };
                  totalGen += 1;
                }
                if (rr.value.usage) {
                  nextHistory.push(rr.value.usage);
                  totalTokens += rr.value.usage.totalTokens ?? 0;
                  totalVnd += rr.value.usage.costVnd ?? 0;
                }
              } else if (rr.status === 'rejected') {
                const msg = rr.reason instanceof Error ? rr.reason.message : String(rr.reason);
                stillFailed.push({ beat: retryQueue[rIdx].beat, err: msg });
              }
            });
            retryQueue = stillFailed;
          }
          // Mark any beat still failing after retries with explicit error:... (NEVER pretend 3-box diagram-2d succeeded!)
          for (const f of retryQueue) {
            allFailedBeats.push({ id: f.beat.id, title: f.beat.title, error: f.err });
            const idx = updatedBeats.findIndex((x) => x.id === f.beat.id);
            if (idx !== -1 && !updatedBeats[idx].h5Html) {
              updatedBeats[idx] = {
                ...updatedBeats[idx],
                h5TemplateId: `error:${f.err.slice(0, 180)}`,
              };
            }
          }
          // Persist completed wave immediately to disk so partial progress & error markers are NEVER lost!
          const waveSave = await fetch('/api/projects', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              id: activeProject.id,
              patch: { beats: updatedBeats, tokenHistory: nextHistory },
            }),
          });
          if (waveSave.ok) {
            const savedJson = (await waveSave.json()) as { project?: LectureVideoProject };
            if (savedJson.project) {
              projectRef.current = savedJson.project;
              setProjects((prev) => prev.map((p) => (p.id === savedJson.project!.id ? savedJson.project! : p)));
            }
          } else {
            const partialProj: LectureVideoProject = {
              ...activeProject,
              beats: [...updatedBeats],
              tokenHistory: [...nextHistory],
            };
            projectRef.current = partialProj;
            setProjects((prev) => prev.map((p) => (p.id === partialProj.id ? partialProj : p)));
          }
        }
        setLiveProgress(null);
        setH5Prompt('');
        setBanner({
          kind: allFailedBeats.length > 0 || totalGen === 0 ? 'warn' : 'success',
          text:
            allFailedBeats.length > 0
              ? `Đã vẽ ${totalGen}/${targets.length} cảnh; còn ${allFailedBeats.length} cảnh lỗi AI (${allFailedBeats.map((f) => f.title).join(', ')}): ${allFailedBeats[0].error}. Bấm "Vẽ lại cảnh lỗi" để làm lại!`
              : totalGen > 0
                ? `AI đã vẽ xong hoạt hình H5 cho ${totalGen}/${targets.length} cảnh (${totalTokens.toLocaleString('vi-VN')} tokens ≈ ${totalVnd.toLocaleString('vi-VN')} VNĐ)!`
                : 'Lỗi AI — chưa vẽ được cảnh H5 nào. Vui lòng thử bấm Vẽ lại.',
        });
        return;
      }

      const effectiveInstruction = (overrideInstruction ?? h5Prompt).trim() || undefined;
      const res = await fetch('/api/generate-h5', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: activeProject.id,
          beatId: beat?.id,
          mode,
          renderMode: h5RenderMode,
          customInstruction: effectiveInstruction,
        }),
      });
      const data = (await res.json()) as {
        project?: LectureVideoProject;
        generatedCount?: number;
        compiledFromDsl?: string;
        usage?: { totalTokens: number; costVnd: number };
        warningVi?: string;
        needApiKey?: boolean;
        error?: string;
      };
      if (!res.ok || !data.project) {
        if (data.needApiKey) setSettingsOpen(true);
        throw new Error(data.error || 'Lỗi tạo hoạt hình H5');
      }
      projectRef.current = data.project;
      setProjects((prev) => prev.map((p) => (p.id === data.project!.id ? data.project! : p)));
      if (mode === 'opening-intro') {
        setIntroStyleNote('');
      } else {
        setH5Prompt('');
      }
      const modeTag = data.compiledFromDsl ? ` · Scene DSL (${data.compiledFromDsl})` : '';
      setBanner({
        kind: data.warningVi ? 'warn' : 'success',
        text:
          data.warningVi ||
          (mode === 'opening-intro'
            ? `AI đã thiết kế xong Intro Mở đầu độc bản cho bài giảng (${data.usage?.totalTokens.toLocaleString('vi-VN') ?? 0} tokens ≈ ${(data.usage?.costVnd ?? 0).toLocaleString('vi-VN')} VNĐ). Bấm Phát thử hoặc Sửa chữ ngay!`
            : `AI đã vẽ xong hoạt hình H5 cho Cảnh #${selectedBeatIdx + 1}${modeTag} (${data.usage?.totalTokens.toLocaleString('vi-VN') ?? 0} tokens ≈ ${(data.usage?.costVnd ?? 0).toLocaleString('vi-VN')} VNĐ). Bấm Phát thử để xem chuyển động!`),
      });
    } catch (err) {
      setBanner({
        kind: 'warn',
        text: err instanceof Error ? err.message : 'Không thể sinh mã H5.',
      });
    } finally {
      setGeneratingH5(false);
      setLiveProgress(null);
    }
  };

  // Clear per-beat AI prompt suggestions & photo candidates when switching to another scene
  useEffect(() => {
    setH5Suggestions([]);
    setPhotoCandidates([]);
    setPhotoSearchInput('');
  }, [selectedBeatIdx, activeId]);

  const handleSuggestH5Prompts = async () => {
    if (!activeProject) return;
    const beat = activeProject.beats[selectedBeatIdx];
    if (!beat) return;
    setSuggestingH5Prompts(true);
    try {
      const res = await fetch('/api/generate-h5', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: activeProject.id,
          beatId: beat.id,
          mode: 'suggest-prompts',
          customInstruction: h5Prompt.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {
        suggestions?: Array<{ label: string; prompt: string }>;
        error?: string;
      };
      if (res.ok && Array.isArray(data.suggestions) && data.suggestions.length > 0) {
        setH5Suggestions(data.suggestions);
      } else if (data.error) {
        setBanner({ kind: 'warn', text: data.error });
      }
    } catch {
      setBanner({ kind: 'warn', text: 'Không tải được gợi ý prompt AI lúc này.' });
    } finally {
      setSuggestingH5Prompts(false);
    }
  };

  const handleDownloadH5Html = async () => {
    if (!activeProject) return;
    const beat = activeProject.beats[selectedBeatIdx];
    if (!beat?.h5Html) return;
    let htmlOut = themedH5DocMap.get(beat.id) || beat.h5Html;
    // Inline local /vendor/*.js scripts so the downloaded .html works 100% offline on any computer!
    try {
      const origin = clientOrigin || window.location.origin;
      const cssRe = /<link\s+rel="stylesheet"\s+href="([^"]+\/vendor\/[^"]+)"\s*\/?>/gi;
      for (const cm of Array.from(htmlOut.matchAll(cssRe))) {
        const fullCssTag = cm[0];
        const cssUrl = cm[1].startsWith('http') ? cm[1] : `${origin}${cm[1]}`;
        try {
          const cr = await fetch(cssUrl);
          if (cr.ok) {
            const cssCode = (await cr.text()).replace(/<\/style/gi, '<\\/style');
            htmlOut = htmlOut.split(fullCssTag).join(`<style>${cssCode}</style>`);
          }
        } catch {
          // keep original tag if fetch fails
        }
      }
      const scriptRe = /<script\s+src="([^"]+\/vendor\/[^"]+)"><\/script>/gi;
      const matches = Array.from(htmlOut.matchAll(scriptRe));
      for (const m of matches) {
        const fullTag = m[0];
        const srcUrl = m[1].startsWith('http') ? m[1] : `${origin}${m[1]}`;
        try {
          const r = await fetch(srcUrl);
          if (r.ok) {
            const jsCode = (await r.text()).replace(/<\/script/gi, '<\\/script');
            htmlOut = htmlOut.split(fullTag).join(`<script>${jsCode}</script>`);
          }
        } catch {
          // keep original tag if fetch fails
        }
      }
      // Auto-play the GSAP timeline on standalone open if paused at progress(0)
      const autoPlaySnippet = `<script>window.addEventListener('load',function(){setTimeout(function(){if(window.tl&&typeof window.tl.play==='function'){window.tl.play(0);}else if(typeof window.__seek==='function'){var t0=performance.now();function step(now){var p=Math.min(1,(now-t0)/6500);window.__seek(p);if(p<1)requestAnimationFrame(step);}requestAnimationFrame(step);}},180);});</script>`;
      htmlOut = /<\/body>/i.test(htmlOut)
        ? htmlOut.replace(/<\/body>/i, `${autoPlaySnippet}</body>`)
        : `${htmlOut}${autoPlaySnippet}`;
    } catch {
      // fallback to themed html
    }
    const blob = new Blob([htmlOut], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${beat.id}-h5-animation.html`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  // 1-Click Per-Scene Custom Photo Upload / Drag-and-Drop (replaces current beat with teacher's real photo!)
  const handleUploadBeatPhoto = async (file: File | null) => {
    if (!file || !activeProject) return;
    if (!file.type.startsWith('image/') && !/\.(png|jpe?g|webp|gif)$/i.test(file.name)) {
      setBanner({ kind: 'warn', text: 'Vui lòng chọn tệp ảnh (.png, .jpg, .webp).' });
      return;
    }
    setUploadingBeatPhoto(true);
    try {
      const formData = new FormData();
      formData.append('files', file);
      const res = await fetch('/api/ingest', { method: 'POST', body: formData });
      const data = (await res.json()) as { assets?: IngestedAsset[]; error?: string };
      const uploaded = data.assets?.find((a) => a.kind === 'image' && a.dataUrl);
      if (!res.ok || !uploaded) {
        throw new Error(data.error || 'Không đọc được tệp ảnh.');
      }
      const beatIdx = Math.min(selectedBeatIdx, activeProject.beats.length - 1);
      updateActiveProjectLocal((p) => {
        const nextAssets = [uploaded, ...p.assets];
        const nextBeats = p.beats.map((b, i) =>
          i === beatIdx
            ? {
                ...b,
                visualMode: 'image-focus' as BeatVisualMode,
                assetId: uploaded.id,
                imageSource: 'upload' as const,
                photoOverlay: b.photoOverlay ?? 'clean-editorial',
              }
            : b,
        );
        return { ...p, assets: nextAssets, beats: nextBeats };
      });
      setBanner({
        kind: 'success',
        text: `Đã gắn ảnh "${file.name}" vào Cảnh #${beatIdx + 1}. Bạn có thể chọn thêm lớp phân tích 2D (Tỷ lệ vàng, Nắng–Gió, Bảng màu 60–30–10...) ngay bên dưới!`,
      });
    } catch (err) {
      setBanner({
        kind: 'warn',
        text: err instanceof Error ? err.message : 'Lỗi tải ảnh lên cảnh.',
      });
    } finally {
      setUploadingBeatPhoto(false);
    }
  };

  // 1-Click Architectural 3D Model Upload (.glb / .obj / .stl from SketchUp, Revit, Rhino, Blender, AutoCAD 3D)
  const buildUploaded3dModelH5Html = (params: {
    title: string;
    modelUrl: string;
    modelExt: string;
    preset: 'white-sun' | 'section-cut' | 'exploded' | 'line-art';
    notes: string[];
  }): string => {
    const safeTitle = params.title.replace(/[<>&"]/g, '');
    const noteItems = (params.notes.length ? params.notes : ['Xoay góc nhìn 3D tự động', 'Phân tích không gian & tỷ lệ công trình'])
      .slice(0, 3)
      .map(
        (n, idx) =>
          `<div class="note-item"><span class="note-idx">0${idx + 1}</span><span>${String(n).replace(/[<>&"]/g, '')}</span></div>`,
      )
      .join('');
    const isLight = params.preset === 'line-art';
    return `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"/><style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;background:${isLight ? '#F6F5F0' : '#0B0D12'};color:${isLight ? '#141414' : '#F1EFE9'};overflow:hidden}
.h5-stage{width:100vw;height:100vh;display:flex;flex-direction:column;padding:20px 26px 56px;gap:12px}
.h5-hdr h1{font-size:clamp(18px,2.4vw,26px);font-weight:900;letter-spacing:-0.02em}
.h5-body{flex:1;min-height:0;display:grid;grid-template-columns:1.55fr 1fr;gap:16px;align-items:stretch}
.h5-sim-pane{min-height:240px;border-radius:14px;overflow:hidden;border:1px solid ${isLight ? 'rgba(20,20,20,0.16)' : 'rgba(255,255,255,0.14)'}}
.h5-notes-pane{display:flex;flex-direction:column;justify-content:center;gap:12px;padding:6px 4px}
.note-item{display:flex;gap:10px;align-items:flex-start;padding-left:10px;border-left:3px solid ${isLight ? '#FF4D1A' : '#FFA13D'};font-size:clamp(13px,1.5vw,16px);line-height:1.45;font-weight:600}
.note-idx{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;font-weight:900;color:${isLight ? '#FF4D1A' : '#FFA13D'};padding-top:3px}
@media (max-aspect-ratio: 4/5){.h5-body{grid-template-columns:1fr;grid-template-rows:1.25fr auto}}
</style></head><body>
<div class="h5-stage" data-shell="sim-left-notes-right" data-3d-url="${params.modelUrl}" data-3d-ext="${params.modelExt}" data-3d-preset="${params.preset}">
  <div class="h5-hdr"><h1>${safeTitle}</h1></div>
  <div class="h5-body">
    <div id="sim-3d" class="h5-sim-pane"></div>
    <div class="h5-notes-pane">${noteItems}</div>
  </div>
</div>
<script>
(function(){
  var rawUrl = ${JSON.stringify(params.modelUrl)};
  var modelUrl = rawUrl;
  if (rawUrl.indexOf('data:') !== 0 && rawUrl.indexOf('http') !== 0) {
    var origin = window.__STUDIO_API_ORIGIN__ || (window.location && window.location.origin && window.location.origin !== 'null' ? window.location.origin : 'http://127.0.0.1:3100');
    modelUrl = origin.replace(/\\/+$/, '') + rawUrl;
  }
  var viz = window.ThreeViz && window.ThreeViz.loadModel ? window.ThreeViz.loadModel('#sim-3d', {
    title: ${JSON.stringify(safeTitle)},
    url: modelUrl,
    ext: ${JSON.stringify(params.modelExt)},
    preset: ${JSON.stringify(params.preset)}
  }) : { setProgress: function(){} };
  window.__seek = function(p){ if (viz && viz.setProgress) viz.setProgress(Math.max(0, Math.min(1, Number(p)||0))); };
  window.addEventListener('message', function(e){ if (e.data && e.data.type === 'seek') window.__seek(e.data.progress); });
  window.__seek(0.45);
})();
</script></body></html>`;
  };

  const handleUploadBeat3dModel = async (
    file: File | null,
    presetOverride?: 'white-sun' | 'section-cut' | 'exploded' | 'line-art',
  ) => {
    if (!file || !activeProject) return;
    if (!/\.(glb|obj|stl)$/i.test(file.name)) {
      setBanner({
        kind: 'warn',
        text: 'Hỗ trợ tệp 3D chuẩn Kiến trúc: .glb, .obj, .stl (xuất 1-click từ SketchUp, Revit, Rhino, Blender, AutoCAD 3D).',
      });
      return;
    }
    const preset = presetOverride || beat3dPreset;
    setUploadingBeat3d(true);
    try {
      const formData = new FormData();
      formData.append('model', file);
      const res = await fetch('/api/assets-3d', { method: 'POST', body: formData });
      const data = (await res.json()) as { id?: string; url?: string; ext?: string; error?: string };
      if (!res.ok || !data.url) {
        throw new Error(data.error || 'Không tải được tệp mô hình 3D.');
      }
      const beatIdx = Math.min(selectedBeatIdx, activeProject.beats.length - 1);
      const curBeat = activeProject.beats[beatIdx];
      const h5Html = buildUploaded3dModelH5Html({
        title: curBeat?.title || file.name.replace(/\.(glb|obj|stl)$/i, ''),
        modelUrl: data.url,
        modelExt: data.ext || '.glb',
        preset,
        notes: (curBeat?.diagramLabels && curBeat.diagramLabels.length ? curBeat.diagramLabels : [curBeat?.narration?.slice(0, 95) || '']).filter(Boolean),
      });
      updateActiveProjectLocal((p) => ({
        ...p,
        beats: p.beats.map((b, i) =>
          i === beatIdx
            ? {
                ...b,
                visualMode: 'h5-scene',
                h5Html,
                h5TemplateId: `arch-3d:${preset}`,
              }
            : b,
        ),
      }));
      setBanner({
        kind: 'success',
        text: `Đã nạp mô hình 3D "${file.name}" vào Cảnh #${beatIdx + 1} (chế độ ${preset}, 0 tốn token AI). Bạn có thể đổi nhanh 4 chế độ diễn họa ngay bên dưới!`,
      });
    } catch (err) {
      setBanner({
        kind: 'warn',
        text: err instanceof Error ? err.message : 'Lỗi nạp mô hình 3D.',
      });
    } finally {
      setUploadingBeat3d(false);
    }
  };

  const handleSwitchBeat3dPreset = (preset: 'white-sun' | 'section-cut' | 'exploded' | 'line-art') => {
    setBeat3dPreset(preset);
    if (!activeProject) return;
    const beatIdx = Math.min(selectedBeatIdx, activeProject.beats.length - 1);
    const curBeat = activeProject.beats[beatIdx];
    const html = curBeat?.h5Html || '';
    const urlM = html.match(/data-3d-url="([^"]+)"/);
    const extM = html.match(/data-3d-ext="([^"]+)"/);
    if (!urlM?.[1]) return;
    const nextHtml = buildUploaded3dModelH5Html({
      title: curBeat.title || 'Mô hình 3D Kiến trúc',
      modelUrl: urlM[1],
      modelExt: extM?.[1] || '.glb',
      preset,
      notes: (curBeat.diagramLabels && curBeat.diagramLabels.length ? curBeat.diagramLabels : [curBeat.narration?.slice(0, 95) || '']).filter(Boolean),
    });
    updateActiveProjectLocal((p) => ({
      ...p,
      beats: p.beats.map((b, i) =>
        i === beatIdx ? { ...b, visualMode: 'h5-scene', h5Html: nextHtml, h5TemplateId: `arch-3d:${preset}` } : b,
      ),
    }));
  };

  // Step 3B: Export real 1080p MP4 via Server-Side Playwright Chromium + FFmpeg image2pipe with live % polling!
  const handleExportMp4 = async () => {
    if (!activeProject || activeProject.beats.length === 0) return;
    if (generating || generatingH5 || synthesizing) {
      setBanner({
        kind: 'warn',
        text: 'Hệ thống đang hoàn thiện kịch bản / hoạt hình H5 / giọng đọc — vui lòng chờ đạt 100% rồi bấm Xuất MP4 để video không bị thiếu cảnh.',
      });
      return;
    }
    const missingH5Indices = activeProject.beats
      .map((b, idx) => ((b.visualMode === 'h5-scene' || b.visualMode === 'diagram-2d') && !b.h5Html ? idx + 1 : -1))
      .filter((n) => n > 0);
    if (missingH5Indices.length > 0) {
      const sampleList = missingH5Indices.slice(0, 6).map((n) => `Cảnh ${n}`).join(', ');
      setActiveTab(2);
      setBanner({
        kind: 'warn',
        text: `Còn ${missingH5Indices.length} cảnh chưa có hoạt hình H5 (${sampleList}${missingH5Indices.length > 6 ? '...' : ''}). Hãy bấm "Vẽ lại cảnh bằng AI" cho hoàn tất 100% trước khi xuất MP4!`,
      });
      return;
    }
    togglePlayback(false);
    setExportingMp4(true);
    setExportProgress({ pct: 4, label: 'Đang lưu dự án & kiểm tra giọng đọc MP3...' });

    try {
      let projectToRender = activeProject;
      await fetch('/api/projects', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: activeProject.id, patch: activeProject }),
      });

      if (projectToRender.beats.some((b) => !b.audioUrl)) {
        setExportProgress({ pct: 10, label: 'Đang tổng hợp giọng đọc Neural chuẩn...' });
        const synced = await handleSynthesizeAllAudio();
        if (synced) projectToRender = synced;
      }

      const jobId = `job_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
      const estSec = Math.round(getTotalDurationMs(projectToRender.beats) / 1000);
      setExportProgress({
        pct: 12,
        label: `Đang khởi chạy kết xuất ${projectToRender.aspectRatio === '9:16' ? '1080×1920' : '1920×1080'} (${estSec}s)...`,
      });

      // Poll real frame-by-frame server progress from Playwright + FFmpeg
      const progInterval = setInterval(() => {
        void fetch(`/api/export-mp4?jobId=${encodeURIComponent(jobId)}`)
          .then((r) => (r.ok ? r.json() : null))
          .then((prog: { pct?: number; stageVi?: string } | null) => {
            if (prog && typeof prog.pct === 'number' && prog.pct > 0) {
              setExportProgress({
                pct: prog.pct,
                label: prog.stageVi || `Đang xuất MP4 (${prog.pct}%)...`,
              });
            }
          })
          .catch(() => {});
      }, 750);

      let mp4Res: Response;
      try {
        mp4Res = await fetch('/api/export-mp4', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            projectId: projectToRender.id,
            fps: exportFps,
            jobId,
          }),
        });
      } finally {
        clearInterval(progInterval);
      }

      if (!mp4Res.ok) {
        const err = (await mp4Res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || 'Playwright + FFmpeg không xuất được MP4');
      }

      const mp4Blob = await mp4Res.blob();
      if (exportedMp4Url) URL.revokeObjectURL(exportedMp4Url);
      const nextUrl = URL.createObjectURL(mp4Blob);
      setExportedMp4Url(nextUrl);
      const sizeMb = (mp4Blob.size / (1024 * 1024)).toFixed(2);
      setExportedMp4SizeMb(sizeMb);

      const a = document.createElement('a');
      a.href = nextUrl;
      a.download = `${projectToRender.title.slice(0, 48).replace(/[^\p{L}\p{N}_-]+/gu, '-') || 'video-bai-giang'}.mp4`;
      a.click();

      setExportProgress({ pct: 100, label: `Xuất MP4 1080p hoàn tất (${sizeMb} MB)!` });
      setBanner({
        kind: 'success',
        text: `Playwright + FFmpeg đã xuất xong Video MP4 1080p (${sizeMb} MB, chuẩn H.264/AAC + âm thanh MP3 gốc). Xem kiểm tra ngay ở trình phát bên phải!`,
      });
    } catch (err) {
      setBanner({
        kind: 'warn',
        text: err instanceof Error ? err.message : 'Lỗi khi xuất video MP4.',
      });
    } finally {
      setExportingMp4(false);
    }
  };

  const handleExportLmsHtml = async () => {
    if (!activeProject) return;
    if (generating || generatingH5 || synthesizing) {
      setBanner({
        kind: 'warn',
        text: 'Đang tạo hoạt hình H5 / giọng đọc — vui lòng chờ hoàn tất 100% trước khi đóng gói HTML5 LMS.',
      });
      return;
    }
    togglePlayback(false);
    setExportingLmsHtml(true);
    setBanner(null);
    try {
      // Ensure latest project state & audio are persisted before building offline LMS HTML5 package
      let projectToExport = activeProject;
      const missingAudio = projectToExport.beats.some((b) => !b.audioUrl);
      if (missingAudio) {
        const synced = await handleSynthesizeAllAudio();
        if (synced) projectToExport = synced;
      }
      await fetch('/api/projects', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: projectToExport.id, patch: projectToExport }),
      });

      const res = await fetch('/api/export-html', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId: projectToExport.id }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || 'Không xuất được gói bài giảng HTML5 LMS');
      }
      const blob = await res.blob();
      const sizeKb = Math.round(blob.size / 1024);
      const sizeLabel = sizeKb >= 1024 ? `${(blob.size / (1024 * 1024)).toFixed(2)} MB` : `${sizeKb} KB`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${projectToExport.title.slice(0, 48).replace(/[^\p{L}\p{N}_-]+/gu, '-') || 'bai-giang-lms'}-lms.html`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);

      setBanner({
        kind: 'success',
        text: `Đã xuất xong Bài giảng Tương tác HTML5 cho LMS (${sizeLabel} — mở trực tiếp offline hoặc nhúng Moodle/Canvas, có đầy đủ Play/Tua, giọng đọc MP3, Mục lục & đổi tỷ lệ 16:9 ↔ 9:16)!`,
      });
    } catch (err) {
      setBanner({
        kind: 'warn',
        text: err instanceof Error ? err.message : 'Lỗi khi xuất gói HTML5 LMS.',
      });
    } finally {
      setExportingLmsHtml(false);
    }
  };

  const handleExportPdf = async () => {
    if (!activeProject) return;
    togglePlayback(false);
    setExportingPdf(true);
    setBanner(null);
    try {
      await fetch('/api/projects', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: activeProject.id, patch: activeProject }),
      });
      const res = await fetch('/api/export-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId: activeProject.id }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || 'Không xuất được bộ Slide PDF');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${activeProject.title.replace(/[^a-zA-Z0-9\u00C0-\u024F\u1E00-\u1EFF_-]+/g, '-').slice(0, 48) || 'lecture'}-slides.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setBanner({
        kind: 'success',
        text: `Đã xuất bộ Slide thuyết trình .PDF (${activeProject.beats.length} trang, ${(blob.size / (1024 * 1024)).toFixed(2)} MB)!`,
      });
    } catch (err) {
      setBanner({
        kind: 'warn',
        text: err instanceof Error ? err.message : 'Lỗi khi xuất Slide PDF.',
      });
    } finally {
      setExportingPdf(false);
    }
  };

  const handleTranslateBilingual = async (
    targetMode: 'en' | 'ja' | 'zh' | 'bilingual' | 'bilingual-ja' | 'bilingual-zh' | 'all' = 'bilingual',
  ) => {
    if (!activeProject) return;
    setTranslatingEn(true);
    setBanner(null);
    const langLabel =
      targetMode === 'all'
        ? 'đủ 4 ngôn ngữ VI + EN + 中文 + 日本語 (cho HTML5 LMS đổi trực tiếp)'
        : targetMode === 'zh'
          ? 'Tiếng Trung (中文)'
          : targetMode === 'bilingual-zh'
            ? 'Song ngữ Việt–Trung'
            : targetMode === 'ja'
              ? 'Tiếng Nhật (日本語)'
              : targetMode === 'bilingual-ja'
                ? 'Song ngữ Việt–Nhật'
                : targetMode === 'en'
                  ? 'Tiếng Anh (EN)'
                  : 'Song ngữ Việt–Anh';
    try {
      await fetch('/api/projects', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: activeProject.id, patch: activeProject }),
      });
      const res = await fetch('/api/translate-bilingual', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId: activeProject.id, targetMode }),
      });
      const data = (await res.json()) as {
        project?: LectureVideoProject;
        usage?: { totalTokens: number; costVnd: number };
        error?: string;
      };
      if (!res.ok || !data.project) throw new Error(data.error || `Lỗi dịch phụ đề ${langLabel}`);
      projectRef.current = data.project;
      setProjects((prev) => prev.map((p) => (p.id === data.project!.id ? data.project! : p)));
      setBanner({
        kind: 'success',
        text: `Đã dịch phụ đề ${langLabel} cho ${data.project.beats.length} cảnh (${data.usage?.totalTokens ?? 0} tokens ≈ ${data.usage?.costVnd ?? 0} VNĐ)!`,
      });
    } catch (err) {
      setBanner({
        kind: 'warn',
        text: err instanceof Error ? err.message : `Lỗi dịch phụ đề ${langLabel}.`,
      });
    } finally {
      setTranslatingEn(false);
    }
  };

  const handleDeleteProject = async (id: string) => {
    togglePlayback(false);
    const res = await fetch(`/api/projects?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    const data = (await res.json()) as { projects?: LectureVideoProject[] };
    if (Array.isArray(data.projects)) {
      setProjects(data.projects);
      if (activeId === id && data.projects[0]) {
        setActiveId(data.projects[0].id);
      }
    }
  };

  const handleQuickCreateAndGenerate = async (params: {
    prompt: string;
    domain: string;
    aspectRatio: AspectRatio;
    themeId: VideoThemeId;
    userPickedTheme?: boolean;
    facultyId?: UniversityFacultyId;
    artStyleId?: VisualArtStyleId;
    brandPaletteId?: BrandPaletteId;
    subtitlePreset?: SubtitlePreset;
    subtitleMode: SubtitleLanguageMode;
    voiceId: VoiceId;
    targetDurationSec: number;
    depthPreset: LectureDepthPreset;
    assets: IngestedAsset[];
    auto3dH5: boolean;
    allowAiImages: boolean;
    visualMixMode?: VisualMixMode;
    groundingMode?: 'open-knowledge' | 'strict-source' | 'guided-expand';
    seriesId?: string;
    seriesSectionId?: string;
    episodeTitle?: string;
  }) => {
    togglePlayback(false);
    setBanner(null);

    // Never generate bogus generic template videos when no real AI API key is configured!
    if (
      !settings ||
      settings.providerId === 'demo' ||
      (!settings.hasApiKey &&
        settings.providerId !== 'antigravity-cli' &&
        settings.providerId !== 'ollama-local' &&
        settings.providerId !== 'lmstudio-local' &&
        settings.providerId !== 'vllm-local')
    ) {
      setBanner({
        kind: 'warn',
        text: 'Chưa gắn API Key AI (Gemini / OpenAI / DeepSeek). Vui lòng nhập API Key để tạo bài giảng mới, hoặc mở 3 bài giảng mẫu đã dựng sẵn trong Kho Video!',
      });
      setSettingsOpen(true);
      return;
    }

    setLiveProgress({
      pct: 8,
      stepIdx: 0,
      statusLine: 'Đang viết kịch bản & chia phân cảnh bài giảng...',
      subDetail: params.prompt.slice(0, 88),
    });

    try {
    const createRes = await fetch('/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: params.episodeTitle?.trim() || params.prompt.slice(0, 56),
        domain: params.domain,
        prompt: params.prompt,
        aspectRatio: params.aspectRatio,
        themeId: params.themeId,
        facultyId: params.facultyId,
        artStyleId: params.artStyleId,
        brandPaletteId: params.brandPaletteId,
        subtitlePreset: params.subtitlePreset ?? 'classic',
        subtitleMode: params.subtitleMode,
        subtitleBottomPct: 3,
        voiceId: params.voiceId,
        targetDurationSec: params.targetDurationSec,
        depthPreset: params.depthPreset,
        visualMixMode: params.visualMixMode ?? 'auto-hybrid',
        groundingMode: params.groundingMode,
        seriesId: params.seriesId,
        seriesSectionId: params.seriesSectionId,
        bgmTrack: 'ambient-piano',
        transitionStyle: 'crossfade',
        assets: params.assets,
      }),
    });
    const { project: created } = (await createRes.json()) as { project: LectureVideoProject };
    setCreatingProjectId(created.id);

    setLiveProgress({
      pct: 16,
      stepIdx: 0,
      statusLine: 'Đang biên soạn kịch bản & bố cục từng cảnh...',
      subDetail: params.prompt.slice(0, 88),
    });

    const genRes = await fetch('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'full',
        projectId: created.id,
        prompt: params.prompt,
        domain: params.domain,
        targetDurationSec: params.targetDurationSec,
        depthPreset: params.depthPreset,
        aspectRatio: params.aspectRatio,
        stylePreset: params.aspectRatio === '16:9' ? 'slide-lecture' : 'reel-explainer',
        speechRate: 1.0,
        visualMixMode: params.visualMixMode ?? 'auto-hybrid',
        groundingMode: params.groundingMode,
        seriesId: params.seriesId,
        seriesSectionId: params.seriesSectionId,
        episodeTitle: params.episodeTitle,
        userPickedTheme: params.userPickedTheme,
        assets: params.assets,
      }),
    });
    const genData = (await genRes.json()) as {
      project?: LectureVideoProject;
      warningVi?: string;
      error?: string;
      needApiKey?: boolean;
    };
    if (!genRes.ok || !genData.project) {
      // Remove empty orphan project and alert user cleanly
      void fetch(`/api/projects?id=${encodeURIComponent(created.id)}`, { method: 'DELETE' }).catch(() => {});
      setBanner({
        kind: 'warn',
        text: genData.error || 'Không tạo được kịch bản AI. Vui lòng kiểm tra lại API Key.',
      });
      if (genData.needApiKey) setSettingsOpen(true);
      return;
    }
    let finalProj = genData.project;

    // Preserve discipline-matched themeId resolved by /api/generate unless the user explicitly picked a custom theme!
    const patchRes = await fetch('/api/projects', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: finalProj.id,
        patch: {
          themeId: params.userPickedTheme ? params.themeId : finalProj.themeId,
          facultyId: params.facultyId,
          artStyleId: params.userPickedTheme ? params.artStyleId : (finalProj.artStyleId ?? params.artStyleId),
          brandPaletteId: params.brandPaletteId,
          subtitlePreset: params.userPickedTheme
            ? (params.subtitlePreset ?? finalProj.subtitlePreset ?? 'classic')
            : (finalProj.subtitlePreset ?? params.subtitlePreset ?? 'classic'),
          subtitleMode: params.subtitleMode,
          subtitleBottomPct: 3,
          voiceId: params.voiceId,
          visualMixMode: params.visualMixMode ?? 'auto-hybrid',
          bgmTrack: 'ambient-piano',
          transitionStyle: finalProj.transitionStyle ?? 'crossfade',
        },
      }),
    });
    const patched = (await patchRes.json()) as { project?: LectureVideoProject };
    if (patched.project) finalProj = patched.project;

    // Auto-translate English / Japanese subtitles in 1 fast batch call if user selected EN/JA/Bilingual!
    if (params.subtitleMode !== 'vi') {
      try {
        setLiveProgress({
          pct: 20,
          stepIdx: 0,
          statusLine:
            params.subtitleMode === 'zh' || params.subtitleMode === 'bilingual-zh'
              ? 'Đang dịch phụ đề Tiếng Trung (中文)...'
              : params.subtitleMode === 'ja' || params.subtitleMode === 'bilingual-ja'
                ? 'Đang dịch phụ đề tiếng Nhật (日本語)...'
                : 'Đang dịch phụ đề tiếng Anh (EN)...',
          subDetail: finalProj.title,
        });
        const trRes = await fetch('/api/translate-bilingual', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ projectId: finalProj.id, targetMode: params.subtitleMode }),
        });
        const trData = (await trRes.json()) as { project?: LectureVideoProject };
        if (trData.project) finalProj = trData.project;
      } catch {
        // Non-blocking fallback
      }
    }

    // 1-Click Full Mode:
    // - If teacher uploaded ZERO images (and did not opt into AI images): 100% H5 SVG + GSAP (NEVER inject random stock photos!)
    // - If teacher uploaded images: keep their real images with Vision annotations + H5 SVG for diagram beats!
    let resolvedPhotosCount = 0;
    let generatedH5Count = 0;
    if (params.auto3dH5) {
      const buildSceneStates = (
        beatsList: VideoBeat[],
        activeIds: Set<string>,
      ): LivePipelineScene[] =>
        beatsList.map((b, idx) => {
          const isAlreadyVisualReady =
            b.visualMode === 'title-card' ||
            b.visualMode === 'image-focus' ||
            (b.visualMode === 'h5-scene' && Boolean(b.h5Html));
          return {
            id: b.id,
            index: idx + 1,
            title: b.title || `Cảnh ${idx + 1}`,
            status: isAlreadyVisualReady ? 'done' : activeIds.has(b.id) ? 'active' : 'pending',
          };
        });

      const hasUploadedImages = params.assets.some((a) => a.kind === 'image' && a.dataUrl);
      const hasPendingInternetPhotos = finalProj.beats.some(
        (b) => b.visualMode === 'image-focus' && !b.assetId,
      );
      if (!hasUploadedImages && (params.allowAiImages || hasPendingInternetPhotos)) {
        setLiveProgress({
          pct: 24,
          stepIdx: 1,
          statusLine: 'Đang tìm ảnh thật miễn phí (Wikimedia + Openverse)...',
          subDetail: `${finalProj.title} · 0 token`,
          scenes: buildSceneStates(finalProj.beats, new Set()),
        });
        try {
          const visRes = await fetch('/api/resolve-visuals', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              projectId: finalProj.id,
              allowAiImages: params.allowAiImages,
            }),
          });
          const visData = (await visRes.json()) as {
            project?: LectureVideoProject;
            resolvedCount?: number;
          };
          if (visData.project) {
            finalProj = visData.project;
            resolvedPhotosCount = visData.resolvedCount ?? 0;
          }
        } catch {
          // Non-blocking fallback
        }
      }

      // Fast parallel single-beat H5 waves with PER-WAVE disk persistence + 2x backoff retry + explicit error markers (NEVER silent 3-box fallback!)
      let h5FirstError = '';
      const failedH5BeatsCreate: Array<{ title: string; error: string }> = [];
      try {
        const h5Targets = finalProj.beats.filter(
          (b) => b.visualMode === 'diagram-2d' || (b.visualMode === 'h5-scene' && !b.h5Html),
        );
        const updatedBeats = [...finalProj.beats];
        const nextHistory = [...(finalProj.tokenHistory ?? [])];
        const waveSize = settings.providerId === 'antigravity-cli' ? 4 : 3;
        const totalWaves = Math.max(1, Math.ceil(h5Targets.length / waveSize));
        const isFatalAuthErr = (msg: string) =>
          /\b401\b|\b403\b|api key|invalid.*key|unauthorized|chưa kết nối api/i.test(msg);
        const buildCreateWaveBeatStates = (excludeBeatId: string) =>
          updatedBeats
            .filter((x) => Boolean(x.h5Html && x.id !== excludeBeatId))
            .map((x) => ({
              beatId: x.id,
              h5TemplateId: x.h5TemplateId,
              simulationFamily: x.simulationFamily,
              stageShell: x.stageShell,
              usedEngines: Array.from(
                new Set(
                  x.h5Html?.match(
                    /\b(?:MathViz|SketchViz|ChartViz|EChartsViz|MetaphorViz|SimViz|ThreeViz|FlowLayout|DiagramKit|MotionKit|HanziViz|GeoViz|AlgoViz|PhysicsViz|ChemViz|BioMedViz|EditorialViz|DesignViz|InteriorViz|WaveViz|ProjectViz|CivilViz|FinanceViz|HospitalityViz|WhiteboardViz)\.[A-Za-z0-9_]+\b/g,
                  ) ?? [],
                ),
              ),
              hasGiantCircle: Boolean(
                x.h5Html && /sp-hub-svg|sp-conn-svg|<circle[^>]*\br=["'](?:[7-9]\d|[1-9]\d{2})/i.test(x.h5Html),
              ),
            }));
        const runSingleH5 = async (b: VideoBeat) => {
          const ctrl = new AbortController();
          const timer = window.setTimeout(() => ctrl.abort(), 110_000);
          try {
            const h5Res = await fetch('/api/generate-h5', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              signal: ctrl.signal,
              body: JSON.stringify({
                projectId: finalProj.id,
                beatId: b.id,
                mode: 'single',
                persist: false,
                usedDslTemplates: updatedBeats
                  .map((x) => x.h5TemplateId)
                  .filter((t): t is string => Boolean(t && t.startsWith('dsl:'))),
                renderedBeatStates: buildCreateWaveBeatStates(b.id),
              }),
            });
            const bodyJson = (await h5Res.json().catch(() => ({}))) as {
              beatId?: string;
              h5Html?: string;
              h5TemplateId?: string;
              simulationFamily?: VideoBeat['simulationFamily'];
              stageShell?: VideoBeat['stageShell'];
              usage?: LectureVideoProject['lastTokenUsage'];
              error?: string;
            };
            if (!h5Res.ok || !bodyJson.h5Html) {
              throw new Error(bodyJson.error || `HTTP ${h5Res.status} khi vẽ H5`);
            }
            return bodyJson;
          } catch (err) {
            if (err instanceof DOMException && err.name === 'AbortError') {
              throw new Error(`Hết thời gian chờ (110s) khi vẽ H5 cảnh "${b.title}"`);
            }
            throw err;
          } finally {
            window.clearTimeout(timer);
          }
        };

        for (let i = 0; i < h5Targets.length; i += waveSize) {
          const waveNum = Math.floor(i / waveSize) + 1;
          const slice = h5Targets.slice(i, i + waveSize);
          const activeSet = new Set(slice.map((s) => s.id));
          setLiveProgress({
            pct: 26 + Math.round((generatedH5Count / Math.max(1, h5Targets.length)) * 58),
            stepIdx: 1,
            statusLine: `Đang vẽ hoạt hình H5 (Cảnh ${i + 1}–${Math.min(i + waveSize, h5Targets.length)} / ${h5Targets.length})...`,
            subDetail: `${finalProj.title} · Đợt ${waveNum}/${totalWaves}`,
            scenes: buildSceneStates(updatedBeats, activeSet),
          });
          const settled = await Promise.allSettled(slice.map((b) => runSingleH5(b)));
          let retryQueue: Array<{ beat: VideoBeat; err: string }> = [];
          settled.forEach((r, sIdx) => {
            if (r.status === 'fulfilled' && r.value?.beatId && r.value?.h5Html) {
              const idx = updatedBeats.findIndex((x) => x.id === r.value!.beatId);
              if (idx !== -1) {
                updatedBeats[idx] = {
                  ...updatedBeats[idx],
                  visualMode: 'h5-scene',
                  h5Html: r.value.h5Html,
                  h5TemplateId: r.value.h5TemplateId || 'ai-generated',
                  simulationFamily: updatedBeats[idx].simulationFamily ?? r.value.simulationFamily,
                  stageShell: updatedBeats[idx].stageShell ?? r.value.stageShell,
                };
                generatedH5Count += 1;
              }
              if (r.value.usage) nextHistory.push(r.value.usage);
            } else if (r.status === 'rejected') {
              const msg = r.reason instanceof Error ? r.reason.message : String(r.reason);
              if (!h5FirstError) h5FirstError = msg;
              retryQueue.push({ beat: slice[sIdx], err: msg });
            }
          });
          // Stop immediately ONLY on fatal API key / auth failure on wave 1
          if (i === 0 && generatedH5Count === 0 && retryQueue.length === slice.length && retryQueue.every((q) => isFatalAuthErr(q.err))) {
            for (const f of retryQueue) {
              failedH5BeatsCreate.push({ title: f.beat.title, error: f.err });
              const idx = updatedBeats.findIndex((x) => x.id === f.beat.id);
              if (idx !== -1) updatedBeats[idx] = { ...updatedBeats[idx], h5TemplateId: `error:${f.err.slice(0, 180)}` };
            }
            break;
          }
          // Auto-retry transient failures 1x with backoff (server already runs internal self-heal + DSL rescue)
          for (let retryRound = 0; retryRound < 1 && retryQueue.length > 0; retryRound++) {
            await new Promise((resWait) => setTimeout(resWait, 1800));
            const retried = await Promise.allSettled(retryQueue.map((q) => runSingleH5(q.beat)));
            const stillFailed: Array<{ beat: VideoBeat; err: string }> = [];
            retried.forEach((rr, rIdx) => {
              if (rr.status === 'fulfilled' && rr.value?.beatId && rr.value?.h5Html) {
                const idx = updatedBeats.findIndex((x) => x.id === rr.value!.beatId);
                if (idx !== -1) {
                  updatedBeats[idx] = {
                    ...updatedBeats[idx],
                    visualMode: 'h5-scene',
                    h5Html: rr.value.h5Html,
                    h5TemplateId: rr.value.h5TemplateId || 'ai-generated',
                    simulationFamily: updatedBeats[idx].simulationFamily ?? rr.value.simulationFamily,
                    stageShell: updatedBeats[idx].stageShell ?? rr.value.stageShell,
                  };
                  generatedH5Count += 1;
                }
                if (rr.value.usage) nextHistory.push(rr.value.usage);
              } else if (rr.status === 'rejected') {
                const msg = rr.reason instanceof Error ? rr.reason.message : String(rr.reason);
                stillFailed.push({ beat: retryQueue[rIdx].beat, err: msg });
              }
            });
            retryQueue = stillFailed;
          }
          for (const f of retryQueue) {
            failedH5BeatsCreate.push({ title: f.beat.title, error: f.err });
            const idx = updatedBeats.findIndex((x) => x.id === f.beat.id);
            if (idx !== -1 && !updatedBeats[idx].h5Html) {
              updatedBeats[idx] = { ...updatedBeats[idx], h5TemplateId: `error:${f.err.slice(0, 180)}` };
            }
          }
          // Persist EVERY completed wave (including error markers) to disk immediately for crash-safety,
          // WITHOUT adding the unfinished project to the Home library until 100% complete!
          if (generatedH5Count > 0 || failedH5BeatsCreate.length > 0) {
            const saveH5 = await fetch('/api/projects', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                id: finalProj.id,
                patch: { beats: updatedBeats, tokenHistory: nextHistory },
              }),
            });
            if (saveH5.ok) {
              const savedJson = (await saveH5.json()) as { project?: LectureVideoProject };
              if (savedJson.project) finalProj = savedJson.project;
            } else {
              finalProj = { ...finalProj, beats: [...updatedBeats], tokenHistory: [...nextHistory] };
            }
          }
        }
      } catch (err) {
        if (!h5FirstError) h5FirstError = err instanceof Error ? err.message : String(err);
      }
      if (failedH5BeatsCreate.length > 0) {
        genData.warningVi = `Lỗi AI / mất kết nối ở ${failedH5BeatsCreate.length} cảnh (${failedH5BeatsCreate.map((f) => f.title).join(', ')}): ${failedH5BeatsCreate[0].error}. Không tự điền mẫu 3 hộp — bấm nút "Vẽ lại cảnh lỗi" để làm lại!`;
      } else if (h5FirstError && generatedH5Count === 0) {
        genData.warningVi = `Lỗi API khi vẽ H5: ${h5FirstError}`;
      }

      // Auto-synthesize real Neural MP3s in serverless-safe chunks of 3 beats (0 token, zero 504 timeout!)
      setLiveProgress({
        pct: 88,
        stepIdx: 2,
        statusLine: `Đang lồng tiếng AI cho ${finalProj.beats.length} cảnh...`,
        subDetail: finalProj.title,
        scenes: finalProj.beats.map((b, idx) => ({
          id: b.id,
          index: idx + 1,
          title: b.title || `Cảnh ${idx + 1}`,
          status: 'done',
        })),
      });
      let ttsErrorMsg = '';
      for (let ttsAttempt = 1; ttsAttempt <= 2; ttsAttempt += 1) {
        try {
          const ttsOut = await synthesizeProjectBeatsChunked(
            finalProj,
            params.voiceId,
            1.0,
            (_intermediate, doneCount, totalCount) => {
              const ratio = doneCount / Math.max(1, totalCount);
              setLiveProgress({
                pct: Math.min(99, 88 + Math.round(ratio * 11)),
                stepIdx: 2,
                statusLine: `Đang lồng tiếng AI (${doneCount}/${totalCount} cảnh)...`,
                subDetail: finalProj.title,
                scenes: finalProj.beats.map((b, idx) => ({
                  id: b.id,
                  index: idx + 1,
                  title: b.title || `Cảnh ${idx + 1}`,
                  status: 'done',
                })),
              });
            },
          );
          finalProj = ttsOut.project;
          ttsErrorMsg = '';
          break;
        } catch (err) {
          ttsErrorMsg = err instanceof Error ? err.message : 'Lỗi kết nối máy chủ lồng tiếng';
          if (ttsAttempt < 2) {
            await new Promise((r) => setTimeout(r, 2000));
          }
        }
      }
      const audioReadyCount = finalProj.beats.filter((b) => Boolean(b.audioId || b.audioUrl)).length;
      if (audioReadyCount < finalProj.beats.length && !genData.warningVi) {
        genData.warningVi = `Đã dựng ${finalProj.beats.length} cảnh nhưng mới lồng tiếng được ${audioReadyCount}/${finalProj.beats.length} cảnh (${ttsErrorMsg || 'kết nối gián đoạn'}). Hãy bấm nút loa ở thanh dưới để lồng tiếng bù!`;
      }
    }

    setLiveProgress({
      pct: 100,
      stepIdx: 3,
      statusLine: 'Hoàn tất 100% — Video bài giảng đã sẵn sàng!',
      subDetail: finalProj.title,
    });
    hydratedProjectIdsRef.current.add(finalProj.id);
    projectRef.current = finalProj;
    setCreatingProjectId(null);
    setProjects((prev) => [finalProj, ...prev.filter((p) => p.id !== finalProj.id)]);
    setActiveId(finalProj.id);
    setSelectedBeatIdx(0);
    globalTimeMsRef.current = 1200;
    isDefaultPreviewPosRef.current = true;
    setGlobalTimeMs(1200);
    setViewMode('editor');
    setActiveTab(2);
    const finalAudioCount = finalProj.beats.filter((b) => Boolean(b.audioId || b.audioUrl)).length;
    setBanner({
      kind: genData.warningVi ? 'warn' : 'success',
      text:
        genData.warningVi ||
        (params.auto3dH5
          ? `Đã dựng trọn gói "${finalProj.title}" (${finalProj.beats.length} cảnh${resolvedPhotosCount > 0 ? ` • ${resolvedPhotosCount} ảnh thật` : ''}${generatedH5Count > 0 ? ` • ${generatedH5Count} hoạt hình H5 GSAP` : ''}${finalAudioCount === finalProj.beats.length ? ' • đã lồng tiếng đủ 100%' : ` • âm thanh ${finalAudioCount}/${finalProj.beats.length}`}).`
          : `Đã tạo Dàn ý "${finalProj.title}" (${finalProj.beats.length} cảnh — 0đ sửa chữ). Sau khi duyệt xong, bấm "Ảnh + H5 toàn bộ" ở cột phải!`),
    });
    } finally {
      setCreatingProjectId(null);
      setLiveProgress(null);
    }
  };

  const handleSearchPhotoCandidates = async (customQuery: string) => {
    const q = customQuery.trim();
    if (!q || searchingCandidates) return;
    setSearchingCandidates(true);
    setBanner(null);
    try {
      const res = await fetch('/api/resolve-visuals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'candidates',
          customQuery: q,
          limit: 4,
        }),
      });
      const data = (await res.json()) as {
        candidates?: Array<{
          asset: IngestedAsset;
          source: 'wikimedia' | 'ai-generated';
          providerLabel?: string;
          creditVi: string;
        }>;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Không tìm thấy ảnh phù hợp.');
      }
      const list = data.candidates ?? [];
      setPhotoCandidates(list);
      if (list.length === 0) {
        setBanner({
          kind: 'info',
          text: `Không tìm thấy ảnh thật khớp "${q}" trên Wikimedia/Openverse — thử từ khóa tiếng Anh ngắn hơn (VD: "Hoi An ancient town", "solar panels").`,
        });
      }
    } catch (err) {
      setBanner({
        kind: 'warn',
        text: err instanceof Error ? err.message : 'Lỗi tìm ảnh thật miễn phí.',
      });
    } finally {
      setSearchingCandidates(false);
    }
  };

  const handlePickPhotoCandidate = (cand: {
    asset: IngestedAsset;
    source: 'wikimedia' | 'ai-generated';
    providerLabel?: string;
    creditVi: string;
  }) => {
    if (!activeProject) return;
    const beatIdx = Math.min(selectedBeatIdx, activeProject.beats.length - 1);
    const chosenQuery = (photoSearchInput || activeProject.beats[beatIdx]?.imageQuery || '').trim();
    updateActiveProjectLocal((p) => {
      const exists = p.assets.some((a) => a.id === cand.asset.id);
      const nextAssets = exists ? p.assets : [cand.asset, ...p.assets];
      const nextBeats = p.beats.map((b, i) =>
        i === beatIdx
          ? {
              ...b,
              visualMode: 'image-focus' as BeatVisualMode,
              assetId: cand.asset.id,
              imageSource: cand.source,
              imageQuery: chosenQuery || b.imageQuery,
              photoOverlay: b.photoOverlay ?? 'canva-split',
            }
          : b,
      );
      return { ...p, assets: nextAssets, beats: nextBeats };
    });
    setPhotoCandidates([]);
    setBanner({
      kind: 'success',
      text: `Đã gắn ảnh thật (${cand.providerLabel || 'Wikimedia / Openverse'} · 0 token) vào Cảnh #${beatIdx + 1}!`,
    });
  };

  const handleUploadBrandLogo = async (file: File | null) => {
    if (!file || !activeProject) return;
    // Preserve full PNG/WebP alpha transparency (NEVER convert transparent logos to opaque JPEG!)
    const logoDataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Không đọc được logo'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => resolve(String(reader.result || ''));
        img.onload = () => {
          const maxSide = 256;
          const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const c = document.createElement('canvas');
          c.width = w;
          c.height = h;
          const ctx = c.getContext('2d');
          if (!ctx) {
            resolve(String(reader.result || ''));
            return;
          }
          ctx.clearRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          resolve(c.toDataURL('image/png'));
        };
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
    });
    updateActiveProjectLocal((p) => ({
      ...p,
      brandKit: {
        ...(p.brandKit ?? DEFAULT_BRAND_KIT),
        enabled: true,
        logoDataUrl,
      },
    }));
  };

  const handleDownloadSrt = () => {
    if (!activeProject) return;
    const srt = compileProjectSrt(activeProject.beats, 6, activeProject.subtitleMode ?? 'vi');
    const blob = new Blob([srt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeProject.id}.srt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  // Compute exact active coordinate box (PhotoRect for image-focus, full canvas otherwise)
  const getCanvasCoordContext = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    const proj = projectRef.current ?? activeProject;
    if (!canvas || !proj) return null;
    const rect = canvas.getBoundingClientRect();
    const targetW = proj.aspectRatio === '9:16' ? 540 : 960;
    const targetH = proj.aspectRatio === '9:16' ? 960 : 540;
    const px = ((clientX - rect.left) / Math.max(1, rect.width)) * targetW;
    const py = ((clientY - rect.top) / Math.max(1, rect.height)) * targetH;
    const resolved = resolveBeatAtTime(proj.beats, globalTimeMsRef.current);
    const beat = proj.beats[selectedBeatIdx] ?? resolved.beat;
    const frac = resolved.beatIndex === selectedBeatIdx ? resolved.localFrac : 0.55;
    let coordRect = { x: 0, y: 0, w: targetW, h: targetH };
    if (beat.visualMode === 'image-focus' && beat.assetId) {
      const imgEl = imageCacheRef.current.get(beat.assetId);
      if (imgEl && imgEl.complete && imgEl.naturalWidth > 0) {
        const c = Math.max(0, Math.min(1, frac));
        const eased = c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
        const zoom = beat.zoomFrom + (beat.zoomTo - beat.zoomFrom) * eased;
        coordRect = computePhotoRect(imgEl.naturalWidth, imgEl.naturalHeight, targetW, targetH, beat, zoom);
      }
    }
    const nx = Math.max(0.01, Math.min(0.99, (px - coordRect.x) / Math.max(1, coordRect.w)));
    const ny = Math.max(0.01, Math.min(0.99, (py - coordRect.y) / Math.max(1, coordRect.h)));
    return { targetW, targetH, px, py, nx, ny, coordRect, beat };
  };

  // Interactive Direct Manipulation on Canvas (Pointer Drag/Resize + Click-to-Place, 0 token, Mouse + Mobile Touch!)
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activeProject || !canvasRef.current) return;
    const info = getCanvasCoordContext(e.clientX, e.clientY);
    if (!info) return;
    const { targetW, targetH, px, py, nx, ny, coordRect, beat } = info;
    const minSide = Math.min(targetW, targetH);

    if (canvasTool === 'select') {
      const hit = hitTestAnnotationHandle(px, py, beat.annotations, coordRect, minSide);
      if (hit) {
        if (playingRef.current) togglePlayback(false);
        const orig = beat.annotations.find((a) => a.id === hit.id);
        if (orig) {
          setSelectedAnnotationId(hit.id);
          setInspectorTab('visual');
          canvasDragRef.current = {
            beatIdx: selectedBeatIdx,
            annId: hit.id,
            part: hit.part,
            startNx: nx,
            startNy: ny,
            orig: { ...orig },
          };
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
        }
      } else {
        setSelectedAnnotationId(null);
      }
      return;
    }

    if (canvasTool === 'focus') {
      const fx = Number(Math.max(0.08, Math.min(0.92, px / targetW)).toFixed(3));
      const fy = Number(Math.max(0.08, Math.min(0.88, py / targetH)).toFixed(3));
      updateBeatAt(selectedBeatIdx, { focusX: fx, focusY: fy });
      return;
    }

    // Create new annotation at exact PhotoRect-relative coordinates and switch straight to select/drag mode!
    const clampedX = Number(Math.max(0.04, Math.min(0.92, nx)).toFixed(3));
    const clampedY = Number(Math.max(0.05, Math.min(0.9, ny)).toFixed(3));
    const newId = `ann_${Date.now()}`;
    const newAnn: VectorAnnotation = {
      id: newId,
      type: canvasTool,
      x: canvasTool === 'dashedBox' ? Number(Math.max(0.03, clampedX - 0.16).toFixed(3)) : clampedX,
      y: canvasTool === 'dashedBox' ? Number(Math.max(0.04, clampedY - 0.1).toFixed(3)) : clampedY,
      x2: canvasTool === 'arrow' ? Number(Math.min(0.95, clampedX + 0.14).toFixed(3)) : undefined,
      y2: canvasTool === 'arrow' ? Number(Math.min(0.92, clampedY + 0.1).toFixed(3)) : undefined,
      w: canvasTool === 'dashedBox' ? 0.32 : undefined,
      h: canvasTool === 'dashedBox' ? 0.2 : undefined,
      radius: canvasTool === 'spotlight' || canvasTool === 'stressBulb' ? 0.1 : 0.036,
      label:
        canvasTool === 'callout'
          ? 'Điểm trọng tâm'
          : canvasTool === 'dashedBox'
            ? 'Vùng nhấn mạnh'
            : canvasTool === 'arrow'
              ? 'Chi tiết chính'
              : canvasTool === 'spotlight'
                ? 'Điểm cần lưu ý'
                : undefined,
      color: '#EA580C',
    };
    updateActiveProjectLocal((p) => ({
      ...p,
      beats: p.beats.map((b, idx) =>
        idx === selectedBeatIdx ? { ...b, annotations: [...b.annotations, newAnn] } : b,
      ),
    }));
    setSelectedAnnotationId(newId);
    setCanvasTool('select');
    setInspectorTab('visual');
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = canvasDragRef.current;
    if (!drag || !activeProject) return;
    const info = getCanvasCoordContext(e.clientX, e.clientY);
    if (!info) return;
    const { nx, ny, coordRect, px, py } = info;
    const dx = nx - drag.startNx;
    const dy = ny - drag.startNy;
    const o = drag.orig;
    const clamp = (v: number, lo = 0.02, hi = 0.98) => Number(Math.max(lo, Math.min(hi, v)).toFixed(3));

    const updated: VectorAnnotation = { ...o };
    if (drag.part === 'move') {
      if (o.type === 'dashedBox') {
        const w = o.w ?? 0.32;
        const h = o.h ?? 0.2;
        updated.x = clamp(o.x + dx, 0.01, Math.max(0.02, 0.99 - w));
        updated.y = clamp(o.y + dy, 0.01, Math.max(0.02, 0.99 - h));
      } else if (o.type === 'arrow') {
        const ox2 = o.x2 ?? Math.min(0.88, o.x + 0.14);
        const oy2 = o.y2 ?? Math.min(0.74, o.y + 0.12);
        updated.x = clamp(o.x + dx);
        updated.y = clamp(o.y + dy);
        updated.x2 = clamp(ox2 + dx);
        updated.y2 = clamp(oy2 + dy);
      } else {
        updated.x = clamp(o.x + dx);
        updated.y = clamp(o.y + dy);
      }
    } else if (drag.part === 'origin') {
      updated.x = clamp(nx);
      updated.y = clamp(ny);
    } else if (drag.part === 'tip') {
      updated.x2 = clamp(nx);
      updated.y2 = clamp(ny);
    } else if (drag.part === 'radius') {
      const cx = coordRect.x + o.x * coordRect.w;
      const cy = coordRect.y + o.y * coordRect.h;
      const refMin = Math.max(1, Math.min(coordRect.w, coordRect.h));
      const newR = Math.hypot(px - cx, py - cy) / refMin;
      updated.radius = clamp(newR, 0.025, 0.42);
    } else if (o.type === 'dashedBox') {
      const origW = o.w ?? 0.32;
      const origH = o.h ?? 0.2;
      const right = o.x + origW;
      const bottom = o.y + origH;
      const minBox = 0.06;
      if (drag.part === 'tl') {
        const nextX = clamp(nx, 0.01, right - minBox);
        const nextY = clamp(ny, 0.01, bottom - minBox);
        updated.x = nextX;
        updated.y = nextY;
        updated.w = clamp(right - nextX, minBox, 0.98);
        updated.h = clamp(bottom - nextY, minBox, 0.98);
      } else if (drag.part === 'tr') {
        const nextR = clamp(nx, o.x + minBox, 0.99);
        const nextY = clamp(ny, 0.01, bottom - minBox);
        updated.y = nextY;
        updated.w = clamp(nextR - o.x, minBox, 0.98);
        updated.h = clamp(bottom - nextY, minBox, 0.98);
      } else if (drag.part === 'bl') {
        const nextX = clamp(nx, 0.01, right - minBox);
        const nextB = clamp(ny, o.y + minBox, 0.99);
        updated.x = nextX;
        updated.w = clamp(right - nextX, minBox, 0.98);
        updated.h = clamp(nextB - o.y, minBox, 0.98);
      } else if (drag.part === 'br') {
        const nextR = clamp(nx, o.x + minBox, 0.99);
        const nextB = clamp(ny, o.y + minBox, 0.99);
        updated.w = clamp(nextR - o.x, minBox, 0.98);
        updated.h = clamp(nextB - o.y, minBox, 0.98);
      }
    }

    updateActiveProjectLocal((p) => ({
      ...p,
      beats: p.beats.map((b, idx) =>
        idx === drag.beatIdx
          ? { ...b, annotations: b.annotations.map((a) => (a.id === drag.annId ? updated : a)) }
          : b,
      ),
    }));
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (canvasDragRef.current) {
      canvasDragRef.current = null;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
  };

  const handleTimelineScrub = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!timelineRef.current || !activeProject) return;
    const rect = timelineRef.current.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const totalMs = getTotalDurationMs(activeProject.beats);
    seekToGlobalMs(frac * totalMs);
  };

  // Clean topbar: new projects are always created from Home Hub ("Kho Video")

  const updateBeatAt = (idx: number, patch: Partial<VideoBeat>) => {
    updateActiveProjectLocal((p) => ({
      ...p,
      beats: p.beats.map((b, i) => (i === idx ? { ...b, ...patch } : b)),
    }));
  };

  const moveBeat = (idx: number, dir: -1 | 1) => {
    if (!activeProject) return;
    const target = idx + dir;
    if (target < 0 || target >= activeProject.beats.length) return;
    updateActiveProjectLocal((p) => {
      const next = [...p.beats];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return { ...p, beats: next };
    });
    setSelectedBeatIdx(target);
  };

  const addManualBeat = () => {
    if (!activeProject) return;
    const nextIdx = activeProject.beats.length + 1;
    const firstImg = activeProject.assets.find((a) => a.kind === 'image')?.id;
    const newBeat: VideoBeat = {
      id: `beat_${Date.now()}`,
      title: `${nextIdx}. Cảnh bổ sung`,
      visualMode: firstImg ? 'image-focus' : 'diagram-2d',
      assetId: firstImg,
      diagramPreset: 'cause-effect-flow',
      diagramLabels: ['Ý chính 1', 'Ý chính 2', 'Kết luận'],
      diagramStage: 1,
      focusX: 0.5,
      focusY: 0.45,
      zoomFrom: 1.0,
      zoomTo: 1.15,
      narration: 'Nhập câu thuyết minh tiếng Việt của bạn cho cảnh này tại đây.',
      durationMs: 4800,
      annotations: [],
    };
    updateActiveProjectLocal((p) => ({ ...p, beats: [...p.beats, newBeat] }));
    setSelectedBeatIdx(activeProject.beats.length);
  };

  const deleteBeat = (idx: number) => {
    if (!activeProject || activeProject.beats.length <= 1) return;
    updateActiveProjectLocal((p) => ({
      ...p,
      beats: p.beats.filter((_, i) => i !== idx),
    }));
    setSelectedBeatIdx(Math.max(0, idx - 1));
  };

  const finOps = useMemo(() => {
    if (!activeProject) return null;
    const imageCount = activeProject.assets.filter((a) => a.kind === 'image').length;
    const docChars = activeProject.assets.reduce(
      (sum, a) => sum + (a.extractedText?.length ?? 0),
      0,
    );
    const depthPlan = resolveLectureDepthPlan({
      depthPreset: activeProject.depthPreset,
      targetDurationSec: activeProject.targetDurationSec,
      docChars,
      imageCount,
      promptChars: activeProject.prompt.length,
    });
    return estimateVideoFinOps({
      durationSec: depthPlan.effectiveDurationSec,
      imageCount,
      docChars,
      providerId: settings?.providerId ?? 'demo',
    });
  }, [activeProject, settings?.providerId]);

  if (!activeProject || !settings) {
    return (
      <div
        className="min-h-screen flex items-center justify-center gap-2 text-sm"
        style={{ color: 'var(--ink-secondary)' }}
      >
        <Loader2 className="w-5 h-5 animate-spin" style={{ color: 'var(--accent)' }} />
        Đang khởi động AI Lecture Video Studio...
      </div>
    );
  }

  const totalDurationMs = getTotalDurationMs(activeProject.beats);
  const playheadPct = Math.max(0, Math.min(100, (globalTimeMs / Math.max(1, totalDurationMs)) * 100));
  const safeBeatIdx = Math.min(selectedBeatIdx, activeProject.beats.length - 1);
  const activeBeat = activeProject.beats[safeBeatIdx] ?? activeProject.beats[0];
  const synthesizedCount = activeProject.beats.filter((b) => Boolean(b.audioUrl)).length;
  const totalWords = activeProject.beats.reduce(
    (sum, b) => sum + b.narration.trim().split(/\s+/).filter(Boolean).length,
    0,
  );
  const imageAssets = activeProject.assets.filter((a) => a.kind === 'image');
  const docAssets = activeProject.assets.filter((a) => a.kind !== 'image');
  const activeProviderPreset = PROVIDER_PRESETS.find((p) => p.id === settings.providerId);

  const activeTheme = resolveEffectiveVideoTheme(
    activeProject.themeId,
    activeProject.brandPaletteId,
  );
  const subtitleMode: SubtitleLanguageMode = activeProject.subtitleMode ?? 'vi';
  const tokenSummary = summarizeProjectTokenUsage(activeProject);
  const subtitleBottomPct = activeProject.subtitleBottomPct ?? 3;

  const activeCaption = (() => {
    const resolved = resolveBeatAtTime(activeProject.beats, globalTimeMs);
    return resolveActiveCaption(resolved.beat, resolved.localMs, subtitleMode, 6);
  })();
  const activeCaptionText = activeCaption.primary;

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden" style={{ background: 'var(--bg-app)' }}>
      {/* RESPONSIVE ZERO-OVERFLOW PRO STUDIO HEADER (1-row Desktop, compact 2-row Mobile) */}
      <header
        className="sticky top-0 z-30 border-b"
        style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="px-3 sm:px-4 h-12 sm:h-14 flex items-center justify-between gap-2 min-w-0">
          {/* Left: Brand & Home/Project Navigation */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => void handleLeaveEditorToHome()}
              className="flex items-center gap-2 shrink-0 text-left"
              title="Lưu & Về Trang chủ Kho Video"
            >
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center text-white shrink-0"
                style={{ background: 'var(--accent)' }}
              >
                <Clapperboard className="w-4 h-4" />
              </div>
              <span
                className="text-sm font-bold tracking-tight whitespace-nowrap"
                style={{ color: 'var(--ink-primary)' }}
              >
                AI Video Studio
              </span>
            </button>
          </div>

          {/* Center: 3 Interactive Step Tabs (Desktop lg+, Editor only — Home stays ultra-clean) */}
          {viewMode === 'editor' && (
            <nav className="hidden lg:flex items-center gap-1 p-1 rounded-xl border shrink-0" style={{ background: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}>
              {(
                [
                  { id: 1, label: '1. Nguồn & Prompt' },
                  { id: 2, label: '2. Dựng & Hậu kiểm Video' },
                  { id: 3, label: '3. Lồng tiếng & Xuất MP4' },
                ] as Array<{ id: StudioTab; label: string }>
              ).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      if (tab.id !== 2) togglePlayback(false);
                      setActiveTab(tab.id);
                    }}
                    className="px-3 py-1 rounded-lg text-xs font-bold transition-colors whitespace-nowrap"
                    style={{
                      background: active ? 'var(--bg-surface)' : 'transparent',
                      color: active ? 'var(--accent)' : 'var(--ink-secondary)',
                      boxShadow: active ? 'var(--shadow-sm)' : 'none',
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </nav>
          )}

          {/* Right: Clean Minimalist AI Settings Button (no raw model name) + Theme Toggle */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors hover:opacity-90"
              style={{
                background: 'var(--bg-elevated)',
                borderColor:
                  settings.providerId === 'demo'
                    ? 'var(--accent)'
                    : 'var(--border-subtle)',
                color:
                  settings.providerId === 'demo'
                    ? 'var(--accent)'
                    : 'var(--ink-secondary)',
              }}
              title="Cài đặt kết nối AI & giọng đọc"
              aria-label="Cài đặt AI"
            >
              <span className="relative inline-flex items-center">
                <KeyRound className="w-3.5 h-3.5 shrink-0" />
                <span
                  className="w-1.5 h-1.5 rounded-full absolute -top-0.5 -right-0.5"
                  style={{
                    background:
                      settings.providerId === 'demo' ? 'var(--accent)' : '#10B981',
                  }}
                />
              </span>
              <span className="hidden sm:inline">
                {settings.providerId === 'demo' ? 'Gắn API' : 'Cài đặt AI'}
              </span>
            </button>

            <a
              href="/api-docs"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold shrink-0 hover:opacity-90"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-secondary)',
              }}
              title="Tài liệu Public API v1, Quản lý API Key & Mã nhúng Website (iframe / JS SDK)"
            >
              <Code2 className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden md:inline">API & Nhúng</span>
            </a>

            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              className="rounded-lg border p-1.5 shrink-0"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
              aria-label="Đổi giao diện Sáng / Tối"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Compact Mobile/Tablet 3-Step Switcher Row (zero horizontal overflow!) */}
        {viewMode === 'editor' && (
          <nav
            className="lg:hidden grid grid-cols-3 gap-1 px-2.5 py-1.5 border-t"
            style={{ background: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
          >
            {(
              [
                { id: 1, label: '1. Nguồn' },
                { id: 2, label: '2. Dựng Video' },
                { id: 3, label: '3. Xuất MP4' },
              ] as Array<{ id: StudioTab; label: string }>
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    if (tab.id !== 2) togglePlayback(false);
                    setActiveTab(tab.id);
                  }}
                  className="py-1.5 px-2 rounded-lg text-[11px] font-bold transition-colors text-center truncate"
                  style={{
                    background: active ? 'var(--bg-surface)' : 'transparent',
                    color: active ? 'var(--accent)' : 'var(--ink-secondary)',
                    boxShadow: active ? 'var(--shadow-sm)' : 'none',
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        )}
      </header>

      {/* Clean Minimalist Sub-Header Breadcrumb (Editor only — keeps Topbar super airy!) */}
      {viewMode === 'editor' && (
        <div
          className="px-3 sm:px-4 py-1.5 border-b flex items-center gap-2 min-w-0"
          style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
        >
          <button
            type="button"
            onClick={() => void handleLeaveEditorToHome()}
            className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md border shrink-0 transition-colors hover:opacity-85"
            style={{
              borderColor: 'var(--border-strong)',
              color: 'var(--ink-secondary)',
              background: 'var(--bg-surface)',
            }}
          >
            <ArrowLeft className="w-3 h-3" /> Kho Video
          </button>
          <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>/</span>
          <span
            className="text-xs font-bold truncate"
            style={{ color: 'var(--ink-primary)' }}
            title={activeProject.title}
          >
            {activeProject.title}
          </span>
          <div className="ml-auto flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void flushSaveProject(undefined, true)}
              disabled={saveState === 'saving'}
              className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-lg border transition-all hover:opacity-90"
              style={{
                background:
                  saveState === 'dirty' || saveState === 'error'
                    ? 'var(--accent)'
                    : saveState === 'saved'
                      ? 'var(--teal-soft)'
                      : 'var(--bg-surface)',
                borderColor:
                  saveState === 'dirty' || saveState === 'error'
                    ? 'var(--accent)'
                    : saveState === 'saved'
                      ? 'var(--teal)'
                      : 'var(--border-strong)',
                color:
                  saveState === 'dirty' || saveState === 'error'
                    ? '#FFFFFF'
                    : saveState === 'saved'
                      ? 'var(--teal)'
                      : 'var(--ink-primary)',
              }}
              title="Lưu toàn bộ cấu hình màu sắc, phong cách, phụ đề & kịch bản vào dự án (Cmd/Ctrl + S)"
            >
              {saveState === 'saving' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : saveState === 'saved' ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>
                {saveState === 'saving'
                  ? 'Đang lưu...'
                  : saveState === 'saved'
                    ? 'Đã lưu cấu hình'
                    : saveState === 'dirty'
                      ? 'Lưu thay đổi'
                      : 'Lưu cấu hình'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Notification Strip */}
      {banner && (
        <div
          className="px-4 py-2 text-xs font-medium flex items-center justify-between gap-2 border-b"
          style={{
            background:
              banner.kind === 'success'
                ? 'var(--teal-soft)'
                : banner.kind === 'warn'
                  ? 'var(--accent-soft)'
                  : 'var(--bg-subtle)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--ink-primary)',
          }}
        >
          <span className="flex items-center gap-2">
            {banner.kind === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--teal)' }} />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
            )}
            {banner.text}
          </span>
          <button type="button" onClick={() => setBanner(null)} className="text-[11px] underline">
            Ẩn
          </button>
        </div>
      )}

      {/* Persistent AI-Failed / Un-drawn H5 Recovery Strip (NEVER silently substitute 3-box template!) */}
      {viewMode === 'editor' && !generating && !generatingH5 && activeProject && (() => {
        const incompleteBeats = activeProject.beats
          .map((b, idx) => ({ b, idx }))
          .filter(
            ({ b }) =>
              (b.h5TemplateId && b.h5TemplateId.startsWith('error:')) ||
              b.visualMode === 'diagram-2d' ||
              (b.visualMode === 'h5-scene' && !b.h5Html),
          );
        if (incompleteBeats.length === 0) return null;
        const hasErr = incompleteBeats.some(({ b }) => b.h5TemplateId?.startsWith('error:'));
        return (
          <div
            className="px-4 py-2 text-xs font-medium flex flex-wrap items-center justify-between gap-2 border-b"
            style={{
              background: hasErr ? 'rgba(239, 68, 68, 0.12)' : 'rgba(245, 158, 11, 0.12)',
              borderColor: hasErr ? 'rgba(239, 68, 68, 0.35)' : 'rgba(245, 158, 11, 0.35)',
              color: 'var(--ink-primary)',
            }}
          >
            <span className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" style={{ color: hasErr ? '#DC2626' : '#D97706' }} />
              <span>
                {hasErr
                  ? `Có ${incompleteBeats.length} cảnh bị lỗi AI / mất kết nối (${incompleteBeats.map(({ idx }) => `Cảnh ${idx + 1}`).join(', ')}) — hệ thống không tự chèn mẫu 3 hộp.`
                  : `Có ${incompleteBeats.length} cảnh chưa có hoạt hình H5 (${incompleteBeats.map(({ idx }) => `Cảnh ${idx + 1}`).join(', ')}).`}
              </span>
            </span>
            <button
              type="button"
              onClick={() => void handleGenerateH5('batch-diagrams')}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold text-white cursor-pointer"
              style={{ background: hasErr ? '#DC2626' : '#D97706' }}
            >
              <RefreshCw className="w-3.5 h-3.5 shrink-0" />
              <span>Vẽ lại {incompleteBeats.length} cảnh bằng AI</span>
            </button>
          </div>
        );
      })()}

      {/* Live OpenMAIC Pipeline Banner inside Editor when generating Storyboard / H5 / MP4 */}
      {viewMode === 'editor' && (generating || generatingH5 || exportingMp4) && (
        <div className="px-4 pt-3 max-w-[1680px] w-full mx-auto">
          <GenerationPipelineStage
            active
            compact
            mode={
              (generating
                ? 'storyboard'
                : generatingH5
                  ? h5GenMode
                  : 'mp4-export') as PipelineMode
            }
            topic={activeProject.title || activeProject.prompt}
            domain={activeProject.domain}
            modelName={settings.model}
            themeId={activeProject.themeId}
            bilingual={(activeProject.subtitleMode ?? 'vi') !== 'vi'}
            liveProgress={
              exportingMp4 && exportProgress
                ? {
                    pct: exportProgress.pct,
                    stepIdx: exportProgress.pct >= 85 ? 2 : exportProgress.pct >= 15 ? 1 : 0,
                    statusLine: exportProgress.label,
                  }
                : liveProgress
            }
          />
        </div>
      )}

      {/* ===================================================================== */}
      {/* HOME HUB: OPENMAIC-STYLE PROMPT COMPOSER + TEACHER VIDEO LIBRARY      */}
      {/* ===================================================================== */}
      {viewMode === 'home' && (
        <OpenMaicHomeHub
          projects={projects}
          providerId={settings.providerId}
          modelName={settings.model}
          ttsProvider={settings.ttsProvider}
          ttsVoice={settings.ttsVoice}
          enableAiInfographic={settings.enableAiInfographic}
          liveProgress={liveProgress}
          creatingProjectId={creatingProjectId}
          onRefreshProjects={() => {
            void refreshProjectsSummary();
          }}
          onOpenProject={(projId, tab = 2) => {
            togglePlayback(false);
            setActiveId(projId);
            setSelectedBeatIdx(0);
            globalTimeMsRef.current = 1200;
            isDefaultPreviewPosRef.current = true;
            setGlobalTimeMs(1200);
            setViewMode('editor');
            setActiveTab(tab);
          }}
          onDeleteProject={(projId) => void handleDeleteProject(projId)}
          onQuickCreateAndGenerate={handleQuickCreateAndGenerate}
        />
      )}

      {/* ===================================================================== */}
      {/* TAB 1: NẠP HỌC LIỆU (ẢNH / SLIDE / TÀI LIỆU) & GÕ PROMPT              */}
      {/* ===================================================================== */}
      {viewMode === 'editor' && activeTab === 1 && (
        <main className="flex-1 max-w-6xl w-full mx-auto p-3 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
          {/* Left: Material Ingestion Workspace */}
          <section
            className="lg:col-span-6 rounded-2xl border p-5 flex flex-col gap-4"
            style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--ink-primary)' }}>
                  <Upload className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                  Kho Học liệu Đầu vào (Ảnh, Slide PPTX, PDF, Word)
                </h2>
                <p className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                  Tải lên ảnh, slide PowerPoint, PDF hoặc Word để đưa trực tiếp vào video.
                </p>
              </div>
            </div>

            <label
              className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-7 text-center cursor-pointer"
              style={{ borderColor: 'var(--border-strong)', background: 'var(--bg-elevated)' }}
            >
              <input
                type="file"
                multiple
                accept="image/*,.pdf,.pptx,.docx,.txt,.md"
                className="hidden"
                onChange={(e) => {
                  void handleFileUpload(e.target.files);
                  e.target.value = '';
                }}
              />
              {ingesting ? (
                <div className="flex items-center gap-2 text-sm font-semibold" style={{ color: 'var(--accent)' }}>
                  <Loader2 className="w-5 h-5 animate-spin" /> Đang nén ảnh & bóc nội dung học liệu...
                </div>
              ) : (
                <>
                  <ImageIcon className="w-8 h-8 mb-2" style={{ color: 'var(--accent)' }} />
                  <div className="text-sm font-bold" style={{ color: 'var(--ink-primary)' }}>
                    Kéo thả hoặc nhấn chọn Ảnh, Slide (.pptx), PDF, Word (.docx)
                  </div>
                  <div className="text-xs mt-1" style={{ color: 'var(--ink-muted)' }}>
                    Hỗ trợ tải nhiều tệp cùng lúc • Tự động lấy hình ảnh nhúng bên trong file PowerPoint
                  </div>
                </>
              )}
            </label>

            {/* Uploaded Image Thumbnails */}
            <div>
              <div className="text-xs font-bold mb-2" style={{ color: 'var(--ink-secondary)' }}>
                Ảnh đã nạp ({imageAssets.length})
              </div>
              {imageAssets.length === 0 ? (
                <div
                  className="rounded-xl border p-4 text-xs text-center"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-muted)' }}
                >
                  Chưa có ảnh nào. Bạn vẫn có thể tạo video bằng Sơ đồ 2D nền kem hoặc tải ảnh công trình / biểu đồ / bài tập lên.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {imageAssets.map((img) => (
                    <div
                      key={img.id}
                      className="rounded-xl border overflow-hidden group relative"
                      style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-elevated)' }}
                    >
                      {img.dataUrl && (
                        <img
                          src={img.dataUrl}
                          alt={img.name}
                          className="w-full h-24 object-cover"
                        />
                      )}
                      <div className="p-2 flex items-center justify-between gap-1">
                        <span className="text-[11px] font-medium truncate" style={{ color: 'var(--ink-primary)' }}>
                          {img.name}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveProjectLocal((p) => ({
                              ...p,
                              assets: p.assets.filter((a) => a.id !== img.id),
                            }))
                          }
                          aria-label="Xóa ảnh"
                          style={{ color: 'var(--ink-muted)' }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Extracted Slide / Document Text Preview */}
            {docAssets.length > 0 && (
              <div>
                <div className="text-xs font-bold mb-2" style={{ color: 'var(--ink-secondary)' }}>
                  Slide & Tài liệu đã bóc chữ ({docAssets.length})
                </div>
                <div className="flex flex-col gap-2 max-h-48 overflow-y-auto">
                  {docAssets.map((doc) => (
                    <div
                      key={doc.id}
                      className="rounded-xl border p-3 text-xs"
                      style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                    >
                      <div className="flex items-center justify-between gap-2 font-bold">
                        <span className="flex items-center gap-1.5 truncate">
                          <FileText className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--teal)' }} />
                          <span className="truncate">{doc.name}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveProjectLocal((p) => ({
                              ...p,
                              assets: p.assets.filter((a) => a.id !== doc.id),
                            }))
                          }
                          style={{ color: 'var(--ink-muted)' }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      {doc.compressionStats && (
                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-[10px] font-semibold">
                          <span
                            className="px-1.5 py-0.5 rounded-md"
                            style={{ background: 'var(--teal-soft)', color: 'var(--teal)' }}
                          >
                            0 token bóc cục bộ
                          </span>
                          {doc.compressionStats.savedPct > 0 && (
                            <span
                              className="px-1.5 py-0.5 rounded-md"
                              style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
                            >
                              Lọc rác -{doc.compressionStats.savedPct}% ký tự
                            </span>
                          )}
                          {doc.compressionStats.extractedImages > 0 && (
                            <span
                              className="px-1.5 py-0.5 rounded-md"
                              style={{ background: 'var(--bg-surface)', color: 'var(--ink-secondary)' }}
                            >
                              Trích {doc.compressionStats.extractedImages} hình sạch
                              {doc.compressionStats.droppedNoiseImages > 0
                                ? ` (bỏ ${doc.compressionStats.droppedNoiseImages} logo/rác)`
                                : ''}
                            </span>
                          )}
                          {(doc.compressionStats.speakerNotesCount ?? 0) > 0 && (
                            <span
                              className="px-1.5 py-0.5 rounded-md"
                              style={{ background: 'var(--bg-surface)', color: 'var(--ink-secondary)' }}
                            >
                              +{doc.compressionStats.speakerNotesCount} ghi chú giảng viên
                            </span>
                          )}
                        </div>
                      )}
                      <p className="text-[11px] mt-1 line-clamp-3" style={{ color: 'var(--ink-muted)' }}>
                        {doc.extractedText}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Right: Prompt, Style, Duration & FinOps Launcher */}
          <section
            className="lg:col-span-6 rounded-2xl border p-5 flex flex-col gap-4"
            style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <h2 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--ink-primary)' }}>
              <Sparkles className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              Yêu cầu Bài giảng & Dự toán Token
            </h2>

            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--ink-secondary)' }}>
                Chọn định dạng & phong cách video
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(
                  [
                    {
                      id: 'reel-explainer',
                      ratio: '9:16' as AspectRatio,
                      title: 'Reels 9:16 + Sơ đồ 2D',
                      desc: 'Chuẩn mẫu Facebook nền kem + phụ đề hộp be',
                    },
                    {
                      id: 'slide-lecture',
                      ratio: '16:9' as AspectRatio,
                      title: 'Slide 16:9 Giảng đường',
                      desc: 'Con trỏ Laser chỉ điểm kiểu Paper2Video',
                    },
                    {
                      id: 'photo-breakdown',
                      ratio: '9:16' as AspectRatio,
                      title: 'Phân tích Ảnh thực tế',
                      desc: 'Zoom Ken Burns + khoanh vùng từng chi tiết',
                    },
                  ] as Array<{
                    id: VideoStylePreset;
                    ratio: AspectRatio;
                    title: string;
                    desc: string;
                  }>
                ).map((st) => {
                  const selected = activeProject.stylePreset === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() =>
                        updateActiveProjectLocal((p) => ({
                          ...p,
                          stylePreset: st.id,
                          aspectRatio: st.ratio,
                        }))
                      }
                      className="text-left rounded-xl border p-3"
                      style={{
                        background: selected ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                        borderColor: selected ? 'var(--accent)' : 'var(--border-subtle)',
                      }}
                    >
                      <div className="text-xs font-bold" style={{ color: 'var(--ink-primary)' }}>
                        {st.title}
                      </div>
                      <div className="text-[11px] mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                        {st.desc}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--ink-secondary)' }}>
                  Lĩnh vực chuyên môn
                </label>
                <select
                  value={activeProject.domain}
                  onChange={(e) =>
                    updateActiveProjectLocal((p) => ({ ...p, domain: e.target.value }))
                  }
                  className="w-full rounded-xl border px-3 py-2 text-xs"
                  style={{
                    background: 'var(--bg-elevated)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--ink-primary)',
                  }}
                >
                  {DOMAINS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <div className="flex items-center justify-between text-xs font-semibold mb-1">
                  <span style={{ color: 'var(--ink-secondary)' }}>Độ dài & mức độ sâu bài giảng</span>
                  <span className="font-mono text-[11px]" style={{ color: 'var(--accent)' }}>
                    ~{Math.round(
                      resolveLectureDepthPlan({
                        depthPreset: activeProject.depthPreset,
                        targetDurationSec: activeProject.targetDurationSec,
                        docChars: docAssets.reduce((s, a) => s + (a.extractedText?.length ?? 0), 0),
                        imageCount: imageAssets.length,
                        promptChars: activeProject.prompt.length,
                      }).targetWords,
                    )} từ
                  </span>
                </div>
                <DurationDepthDropdown
                  variant="field"
                  allowCustomSlider
                  align="right"
                  depthPreset={activeProject.depthPreset}
                  targetDurationSec={activeProject.targetDurationSec}
                  providerId={settings?.providerId ?? 'gemini'}
                  docChars={docAssets.reduce((s, a) => s + (a.extractedText?.length ?? 0), 0)}
                  imageCount={imageAssets.length}
                  onChange={(next) =>
                    updateActiveProjectLocal((p) => ({
                      ...p,
                      depthPreset: next.depthPreset,
                      targetDurationSec: next.targetDurationSec,
                    }))
                  }
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--ink-secondary)' }}>
                Prompt chỉ dẫn cho AI (Vấn đề cần giải thích & đối tượng người học)
              </label>
              <textarea
                rows={4}
                value={activeProject.prompt}
                onChange={(e) =>
                  updateActiveProjectLocal((p) => ({ ...p, prompt: e.target.value }))
                }
                placeholder="VD: Dựa vào bức ảnh công trình tôi vừa tải lên, giải thích dễ hiểu trong 2.5 phút vì sao cọc bố trí quá sát dưới 3D lại hình thành móng ảo gây lún lệch..."
                className="w-full rounded-xl border p-3 text-sm leading-relaxed"
                style={{
                  background: 'var(--bg-elevated)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--ink-primary)',
                }}
              />
            </div>

            {/* Live FinOps Cost Card */}
            {finOps && (
              <div
                className="rounded-xl border p-3.5 text-xs"
                style={{ background: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex items-center justify-between font-bold">
                  <span style={{ color: 'var(--ink-primary)' }}>
                    Dự toán 1-Shot ({settings.providerId.toUpperCase()} / {settings.model}):
                  </span>
                  <span
                    className="font-mono text-sm"
                    style={{ color: finOps.isFreeLocal ? 'var(--teal)' : 'var(--accent)' }}
                  >
                    {finOps.isFreeLocal
                      ? '0 VNĐ (Localhost / Demo)'
                      : `~${finOps.totalTokens.toLocaleString('vi-VN')} tokens (~${finOps.costVnd.toLocaleString('vi-VN')} VNĐ)`}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 mt-1.5 text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                  <span>
                    Input: {finOps.inputTokens.toLocaleString('vi-VN')} • Output: {finOps.outputTokens.toLocaleString('vi-VN')} • Sửa kịch bản / TTS / MP4: 0đ
                  </span>
                  <span className="font-semibold" style={{ color: 'var(--teal)' }}>
                    Tiết kiệm ~{Math.max(10, Math.round(finOps.pixelVideoComparisonVnd / Math.max(150, finOps.costVnd)))}× so với AI Pixel Video
                  </span>
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 mt-auto">
              <button
                type="button"
                onClick={handleGenerateStoryboard}
                disabled={generating}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl py-3 px-5 text-sm font-bold text-white"
                style={{ background: 'var(--accent)' }}
              >
                {generating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Đang gọi {settings.model} tạo kịch bản...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" /> Tạo Kịch bản Phân cảnh → Chuyển sang Hậu kiểm
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab(2)}
                className="rounded-xl border py-3 px-4 text-xs font-bold"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--ink-primary)' }}
              >
                Vào Editor ngay
              </button>
            </div>
          </section>
        </main>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: PRO 2-COLUMN NLE VIDEO EDITOR (LARGE STAGE + UNIFIED 2-TAB INSPECTOR + TIMELINE) */}
      {/* ===================================================================== */}
      {viewMode === 'editor' && activeTab === 2 && (
        <div className="flex-1 flex flex-col lg:overflow-hidden min-h-0">
          {/* Spacious 2-Column NLE Row (Stage FIRST on Mobile & 67% Left on Desktop!) */}
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-3 p-2.5 sm:p-3 min-h-0">
            {/* CENTER PANE (col-span-5): Live Stage Monitor + Interactive Annotation + Transport */}
            <section
              className="lg:col-span-8 rounded-2xl border p-3 flex flex-col items-center justify-between min-h-0"
              style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              {/* Top Stage Bar: Ratio, Color Theme Swatches, Bilingual Subtitle & Height */}
              <div className="w-full flex flex-col gap-1.5 mb-2">
                <div className="w-full flex flex-wrap items-center justify-between gap-1.5">
                  <div
                    className="inline-flex rounded-lg border p-0.5"
                    style={{ borderColor: 'var(--border-strong)', background: 'var(--bg-elevated)' }}
                  >
                    {(['9:16', '16:9'] as AspectRatio[]).map((ratio) => (
                      <button
                        key={ratio}
                        type="button"
                        onClick={() => updateActiveProjectLocal((p) => ({ ...p, aspectRatio: ratio }))}
                        className="px-2 py-0.5 rounded-md text-[11px] font-bold"
                        style={{
                          background:
                            activeProject.aspectRatio === ratio ? 'var(--accent)' : 'transparent',
                          color:
                            activeProject.aspectRatio === ratio ? '#FFFFFF' : 'var(--ink-secondary)',
                        }}
                      >
                        {ratio === '9:16' ? '9:16' : '16:9'}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {tokenSummary.totalTokens > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveTab(3)}
                        className="inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[10px] font-mono font-bold"
                        style={{
                          background: 'var(--bg-elevated)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--ink-secondary)',
                        }}
                        title={`Tổng chi phí AI trọn bộ video (${tokenSummary.callCount} lượt): ${tokenSummary.totalTokens.toLocaleString('vi-VN')} tokens ≈ ${tokenSummary.costVnd.toLocaleString('vi-VN')} VNĐ (bấm xem hóa đơn chi tiết)`}
                      >
                        <Coins className="w-3 h-3" style={{ color: 'var(--accent)' }} />
                        {(tokenSummary.totalTokens / 1000).toFixed(1)}k · {tokenSummary.costVnd.toLocaleString('vi-VN')}đ
                      </button>
                    )}
                    {/* Quick Subtitle Language Switcher (VI / EN / JA / VI+EN / VI+JA) */}
                    <div className="inline-flex items-center gap-1">
                      <select
                        value={subtitleMode}
                        onChange={(e) => {
                          const next = e.target.value as SubtitleLanguageMode;
                          updateActiveProjectLocal((p) => ({ ...p, subtitleMode: next }));
                          const needsEn =
                            (next === 'en' || next === 'bilingual') &&
                            !activeProject.beats.some((b) => Boolean(b.narrationEn?.trim()));
                          const needsJa =
                            (next === 'ja' || next === 'bilingual-ja') &&
                            !activeProject.beats.some((b) => Boolean(b.narrationJa?.trim()));
                          const needsZh =
                            (next === 'zh' || next === 'bilingual-zh') &&
                            !activeProject.beats.some((b) => Boolean(b.narrationZh?.trim()));
                          if (needsEn || needsJa || needsZh) {
                            void handleTranslateBilingual(
                              next as 'en' | 'ja' | 'zh' | 'bilingual' | 'bilingual-ja' | 'bilingual-zh',
                            );
                          }
                        }}
                        disabled={translatingEn}
                        aria-label="Ngôn ngữ phụ đề"
                        title="Đổi ngôn ngữ phụ đề (VI / EN / 中文 / 日本語 / Song ngữ — tự dịch 1 chạm 0đ nếu chưa có bản dịch)"
                        className="rounded-lg border px-1.5 py-0.5 text-[10px] font-bold"
                        style={{
                          background: subtitleMode !== 'vi' ? 'var(--teal-soft)' : 'var(--bg-elevated)',
                          borderColor: subtitleMode !== 'vi' ? 'var(--teal)' : 'var(--border-subtle)',
                          color: subtitleMode !== 'vi' ? 'var(--teal)' : 'var(--ink-secondary)',
                        }}
                      >
                        {SUBTITLE_LANGUAGE_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.shortLabel} · {opt.labelVi.split(' (')[0]}
                          </option>
                        ))}
                      </select>
                      {(() => {
                        const hasEnSaved = activeProject.beats.some((b) => Boolean(b.narrationEn?.trim()));
                        const hasJaSaved = activeProject.beats.some((b) => Boolean(b.narrationJa?.trim()));
                        const hasZhSaved = activeProject.beats.some((b) => Boolean(b.narrationZh?.trim()));
                        const allSaved = hasEnSaved && hasJaSaved && hasZhSaved;
                        return (
                          <button
                            type="button"
                            onClick={() =>
                              void handleTranslateBilingual(
                                allSaved
                                  ? subtitleMode !== 'vi'
                                    ? (subtitleMode as 'en' | 'ja' | 'zh' | 'bilingual' | 'bilingual-ja' | 'bilingual-zh')
                                    : 'all'
                                  : 'all',
                              )
                            }
                            disabled={translatingEn}
                            className="inline-flex items-center gap-0.5 rounded-lg border px-1.5 py-0.5 text-[10px] font-bold"
                            style={{
                              background: allSaved ? 'var(--teal-soft)' : 'var(--bg-elevated)',
                              borderColor: 'var(--teal)',
                              color: 'var(--teal)',
                            }}
                            title={
                              allSaved
                                ? 'Đã lưu đủ 4 phụ đề VI + EN + 中文 + 日本語 (xuất HTML5 LMS cho người xem tự đổi). Bấm để dịch lại.'
                                : 'Dịch & lưu phụ đề Tiếng Anh (EN) + Tiếng Trung (中文) + Tiếng Nhật (日本語) offline 0đ trong 1 chạm!'
                            }
                          >
                            {translatingEn ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : allSaved ? (
                              <Check className="w-3 h-3" />
                            ) : (
                              <Languages className="w-3 h-3" />
                            )}
                            {translatingEn
                              ? 'Dịch...'
                              : allSaved
                                ? 'EN+ZH+JA'
                                : '+ EN/ZH/JA'}
                          </button>
                        );
                      })()}
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowAdvancedTools((v) => !v)}
                      className="inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[10px] font-bold"
                      style={{
                        background: showAdvancedTools ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                        borderColor: showAdvancedTools ? 'var(--accent)' : 'var(--border-subtle)',
                        color: showAdvancedTools ? 'var(--accent)' : 'var(--ink-secondary)',
                      }}
                      title="Đổi 7 Tông Nền & Màu nhấn tức thì (0 token), chỉnh vị trí phụ đề và công cụ chú thích"
                    >
                      <span className="inline-flex items-center -space-x-1 shrink-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-white/70"
                          style={{ background: activeTheme.bgMid }}
                        />
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-white/70"
                          style={{ background: activeTheme.accent }}
                        />
                      </span>
                      <Sliders className="w-3 h-3" />
                      {showAdvancedTools ? 'Thu gọn' : 'Màu & Nền · Công cụ'}
                    </button>
                  </div>
                </div>

                {/* Collapsible Advanced Bar: Unified Style/Color/Subtitle + Height Slider + Annotations */}
                {showAdvancedTools && (
                  <div className="w-full flex flex-col gap-1.5 pt-1.5 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                    <StylePalettePicker
                      compact
                      themeId={activeProject.themeId}
                      artStyleId={activeProject.artStyleId}
                      brandPaletteId={activeProject.brandPaletteId}
                      subtitlePreset={activeProject.subtitlePreset}
                      enableAiInfographic={settings.enableAiInfographic}
                      onSelectThemeId={(thId) =>
                        updateActiveProjectLocal((p) => ({ ...p, themeId: thId }))
                      }
                      onSelectArtStyle={(stId) => {
                        const spec = getVisualArtStyle(stId);
                        updateActiveProjectLocal((p) => ({
                          ...p,
                          artStyleId: stId,
                          themeId: spec.defaultThemeId,
                        }));
                      }}
                      onSelectBrandPalette={(palId) =>
                        updateActiveProjectLocal((p) => ({ ...p, brandPaletteId: palId }))
                      }
                      onSelectSubtitlePreset={(sp) =>
                        updateActiveProjectLocal((p) => ({ ...p, subtitlePreset: sp }))
                      }
                      extraRightSlot={
                        <>
                          <div className="flex items-center gap-1.5 text-[10px]">
                            <span style={{ color: 'var(--ink-muted)' }}>
                              Đáy ({subtitleBottomPct % 1 === 0 ? subtitleBottomPct.toFixed(0) : subtitleBottomPct.toFixed(1)}%):
                            </span>
                            <input
                              type="range"
                              min={1.5}
                              max={20}
                              step={0.5}
                              value={subtitleBottomPct}
                              onChange={(e) =>
                                updateActiveProjectLocal((p) => ({
                                  ...p,
                                  subtitleBottomPct: Number(e.target.value),
                                }))
                              }
                              className="w-16 accent-orange-600"
                              title="Kéo để chỉnh độ cao phụ đề"
                            />
                          </div>
                        </>
                      }
                    />

                    {activeBeat.visualMode !== 'h5-scene' && (
                      <div className="w-full flex flex-wrap items-center justify-center gap-1 pt-0.5">
                        {(
                          [
                            { id: 'select', label: 'Kéo / Sửa' },
                            { id: 'focus', label: 'Tâm Zoom' },
                            { id: 'arrow', label: '+ Mũi tên' },
                            { id: 'spotlight', label: '+ Vòng sáng' },
                            { id: 'dashedBox', label: '+ Khung đứt' },
                            { id: 'callout', label: '+ Nhãn' },
                            { id: 'laserCursor', label: '+ Laser' },
                          ] as Array<{ id: 'select' | 'focus' | AnnotationType; label: string }>
                        ).map((tool) => (
                          <button
                            key={tool.id}
                            type="button"
                            onClick={() => setCanvasTool(tool.id)}
                            className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md border"
                            style={{
                              background:
                                canvasTool === tool.id ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                              borderColor:
                                canvasTool === tool.id ? 'var(--accent)' : 'var(--border-subtle)',
                              color: canvasTool === tool.id ? 'var(--accent)' : 'var(--ink-secondary)',
                            }}
                          >
                            {tool.id === 'select' && <Hand className="w-3 h-3 shrink-0" />}
                            {tool.id === 'focus' && <Crosshair className="w-3 h-3 shrink-0" />}
                            <span>{tool.label}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Cinema Hybrid Stage (Canvas 2D OR Sandboxed Live H5 Iframe + Subtitle Overlay — 100% WYSIWYG 9:16 / 16:9) */}
              {(() => {
                const logicalW = activeProject.aspectRatio === '9:16' ? 540 : 960;
                const logicalH = activeProject.aspectRatio === '9:16' ? 960 : 540;
                const availW = Math.max(200, stageBox.w - 16);
                const availH = Math.max(220, stageBox.h - 16);
                const stageScale = Math.min(availW / logicalW, availH / logicalH);
                const dispW = Math.round(logicalW * stageScale);
                const dispH = Math.round(logicalH * stageScale);
                return (
                  <div
                    ref={stageBoxRef}
                    className="w-full flex-1 rounded-xl flex items-center justify-center p-2 min-h-[240px] sm:min-h-[360px] lg:min-h-[460px] overflow-hidden"
                    style={{ background: 'var(--stage-bg)' }}
                  >
                    {(() => {
                      const isActiveH5 =
                        activeBeat.visualMode === 'h5-scene' && Boolean(activeBeat.h5Html);
                      const h5ProjectBeats = activeProject.beats.filter(
                        (b) => b.visualMode === 'h5-scene' && Boolean(b.h5Html),
                      );
                      const liveTrans = computeSceneTransitionState(
                        activeProject.beats,
                        playingRef.current ? globalTimeMsRef.current : globalTimeMs,
                        activeProject.transitionStyle ?? 'crossfade',
                      );
                      const outgoingBeatObj = liveTrans?.outgoing
                        ? activeProject.beats[liveTrans.outgoing.beatIndex]
                        : null;
                      const isOutgoingCanvas =
                        Boolean(outgoingBeatObj) &&
                        !(outgoingBeatObj!.visualMode === 'h5-scene' && Boolean(outgoingBeatObj!.h5Html));
                      const canvasLayerState = !isActiveH5
                        ? liveTrans?.active ?? null
                        : isOutgoingCanvas
                          ? liveTrans?.outgoing ?? null
                          : null;
                      return (
                        <div
                          className="relative rounded-lg overflow-hidden shadow-lg shrink-0"
                          style={{
                            width: `${dispW}px`,
                            height: `${dispH}px`,
                            background: activeTheme.bgTop,
                          }}
                        >
                          {/* Canvas 2D layer wrapped for smooth GPU crossfade/slide/zoom transitions */}
                          <div
                            ref={canvasWrapRef}
                            className="absolute inset-0"
                            style={{
                              visibility: canvasLayerState ? 'visible' : 'hidden',
                              opacity: canvasLayerState ? canvasLayerState.opacity : 0,
                              transform: canvasLayerState
                                ? formatLayerTransformCss(canvasLayerState)
                                : 'translate3d(0, 0, 0) scale(1)',
                              zIndex: canvasLayerState ? canvasLayerState.zIndex : 0,
                              pointerEvents: !isActiveH5 ? 'auto' : 'none',
                              willChange: 'opacity, transform',
                            }}
                          >
                            <canvas
                              ref={canvasRef}
                              onPointerDown={handleCanvasPointerDown}
                              onPointerMove={handleCanvasPointerMove}
                              onPointerUp={handleCanvasPointerUp}
                              onPointerCancel={handleCanvasPointerUp}
                              className={`${canvasTool === 'select' ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'} block absolute inset-0`}
                              style={{
                                width: `${dispW}px`,
                                height: `${dispH}px`,
                                touchAction: 'none',
                              }}
                            />
                          </div>
                          {/* Pre-mounted H5 Iframe Deck wrapped for true dual-layer overlapping cinema transitions */}
                          {clientOrigin && h5ProjectBeats.map((b) => {
                            const isAct = isActiveH5 && liveTrans?.active.beatId === b.id;
                            const isOut =
                              Boolean(liveTrans?.outgoing) && liveTrans!.outgoing!.beatId === b.id;
                            const layerState = isAct
                              ? liveTrans!.active
                              : isOut
                                ? liveTrans!.outgoing!
                                : null;
                            const visible = Boolean(layerState);
                            return (
                              <div
                                key={`${activeProject.id}_${b.id}_${b.h5Html!.length}_${h5EditRev}_${activeTheme.id}_${activeProject.brandPaletteId || 'style-default'}_${activeProject.aspectRatio}`}
                                ref={(el) => {
                                  if (el) h5LayerWrapMapRef.current.set(b.id, el);
                                  else h5LayerWrapMapRef.current.delete(b.id);
                                }}
                                className="absolute inset-0 overflow-hidden"
                                style={{
                                  visibility: visible ? 'visible' : 'hidden',
                                  opacity: layerState ? layerState.opacity : 0,
                                  transform: layerState
                                    ? formatLayerTransformCss(layerState)
                                    : 'translate3d(0, 0, 0) scale(1)',
                                  filter:
                                    layerState && layerState.blurPx && layerState.blurPx > 0.1
                                      ? `blur(${layerState.blurPx}px)`
                                      : undefined,
                                  zIndex: layerState ? layerState.zIndex : 0,
                                  pointerEvents: isAct ? 'auto' : 'none',
                                  willChange: 'opacity, transform',
                                }}
                              >
                                <iframe
                                  ref={(el) => {
                                    if (el) h5IframeMapRef.current.set(b.id, el);
                                    else h5IframeMapRef.current.delete(b.id);
                                  }}
                                  srcDoc={themedH5DocMap.get(b.id) || ''}
                                  sandbox="allow-scripts allow-same-origin"
                                  title={b.title}
                                  onLoad={(e) => {
                                    const resolved = resolveBeatAtTime(
                                      activeProject.beats,
                                      globalTimeMsRef.current,
                                    );
                                    const bIdx = activeProject.beats.findIndex((x) => x.id === b.id);
                                    // Non-active future slides start poised at 0 so entering them NEVER flashes 0.55!
                                    const targetFrac =
                                      resolved.beat.id === b.id
                                        ? resolved.localFrac
                                        : bIdx > resolved.beatIndex
                                          ? 0
                                          : 1;
                                    const cw = e.currentTarget.contentWindow as unknown as {
                                      __seek?: (p: number) => void;
                                      postMessage?: (msg: unknown, target: string) => void;
                                    } | null;
                                    try {
                                      if (cw && typeof cw.__seek === 'function') cw.__seek(targetFrac);
                                      else cw?.postMessage?.({ type: 'seek', progress: targetFrac }, '*');
                                    } catch {
                                      // ignore
                                    }
                                  }}
                                  className="border-0 block origin-top-left absolute top-0 left-0"
                                  style={{
                                    width: `${logicalW}px`,
                                    height: `${logicalH}px`,
                                    transform: `scale(${stageScale})`,
                                  }}
                                />
                              </div>
                            );
                          })}
                          {/* H5 Top Progress Bar + Brand Kit + Subtitle Overlay */}
                          {isActiveH5 && (
                            <>
                              <div className="pointer-events-none absolute top-0 left-0 right-0 h-1 bg-black/15 z-10">
                                <div
                                  className="h-full"
                                  style={{ width: `${playheadPct}%`, background: activeTheme.accent }}
                                />
                              </div>
                              {activeProject.brandKit?.enabled && (() => {
                                const isVertical = activeProject.aspectRatio === '9:16';
                                return (
                                  <div
                                    className={`pointer-events-none absolute z-10 flex items-center rounded-md backdrop-blur-sm ${
                                      isVertical ? 'top-1.5 gap-1 px-1 py-0.5' : 'top-2 gap-1.5 px-1.5 py-0.5'
                                    } ${
                                      activeProject.brandKit.logoPosition === 'top-left'
                                        ? isVertical ? 'left-1.5' : 'left-2'
                                        : isVertical ? 'right-1.5' : 'right-2'
                                    }`}
                                    style={{
                                      background: 'rgba(15, 23, 42, 0.58)',
                                      color: '#F8FAFC',
                                      fontSize: isVertical ? '6.5px' : '8.5px',
                                    }}
                                  >
                                    {activeProject.brandKit.logoDataUrl && (
                                      <img
                                        src={activeProject.brandKit.logoDataUrl}
                                        alt="Logo Khoa"
                                        className={`${isVertical ? 'w-3 h-3' : 'w-4 h-4'} object-contain shrink-0`}
                                      />
                                    )}
                                    <div className={`leading-tight font-bold truncate ${isVertical ? 'max-w-[74px]' : 'max-w-[110px]'}`}>
                                      {activeProject.brandKit.facultyName || activeProject.brandKit.schoolName}
                                      {activeProject.brandKit.lecturerName && (
                                        <div className="font-normal opacity-80 truncate">
                                          GV: {activeProject.brandKit.lecturerName}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                );
                              })()}
                              <StyledSubtitleOverlay
                                beat={activeBeat}
                                localMs={resolveBeatAtTime(activeProject.beats, globalTimeMs).localMs}
                                preset={activeProject.subtitlePreset}
                                subtitleMode={subtitleMode}
                                theme={activeTheme}
                                bottomPct={subtitleBottomPct}
                                fontSizePx={Math.max(9.5, Math.round((activeProject.aspectRatio === '9:16' ? 15.5 : 21) * stageScale))}
                                secondaryFontSizePx={Math.max(8, Math.round((activeProject.aspectRatio === '9:16' ? 12 : 16) * stageScale))}
                              />
                            </>
                          )}
                          {/* Canva-style Direct Click-to-Edit Overlay (Click Photo to swap / Click Text Card or H5 to edit inline!) */}
                          <StageDirectEditOverlay
                            beat={activeBeat}
                            beatIndex={safeBeatIdx}
                            aspectRatio={activeProject.aspectRatio}
                            isActiveH5={isActiveH5}
                            playing={playing}
                            canvasTool={canvasTool}
                            projectAssets={activeProject.assets}
                            photoSearchInput={photoSearchInput}
                            onPhotoSearchInputChange={setPhotoSearchInput}
                            searchingCandidates={searchingCandidates}
                            photoCandidates={photoCandidates}
                            uploadingBeatPhoto={uploadingBeatPhoto}
                            onUploadPhoto={handleUploadBeatPhoto}
                            onSearchPhotos={handleSearchPhotoCandidates}
                            onPickCandidate={handlePickPhotoCandidate}
                            onPickExistingAsset={(assetId) =>
                              updateBeatAt(safeBeatIdx, {
                                visualMode: 'image-focus',
                                assetId,
                              })
                            }
                            onUpdateBeat={(patch) => updateBeatAt(safeBeatIdx, patch)}
                            h5InlineEditing={h5InlineEditing}
                            h5FormulaCount={h5FormulaCount}
                            activeLatexEdit={activeLatexEdit}
                            onChangeLatexDraft={handleChangeLatexDraft}
                            onApplyLatexEdit={handleApplyLatexEdit}
                            onCloseLatexEdit={handleCloseLatexEdit}
                            onStartH5InlineEdit={handleStartH5InlineEdit}
                            onSaveH5InlineEdit={handleSaveH5InlineEdit}
                            onCancelH5InlineEdit={handleCancelH5InlineEdit}
                          />
                        </div>
                      );
                    })()}
                  </div>
                );
              })()}

              {/* Pro Video Transport Controls */}
              <div className="w-full mt-2 flex flex-wrap items-center justify-between gap-1.5 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => seekToGlobalMs(0)}
                    className="p-1 rounded-lg border"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
                    aria-label="Về đầu video"
                    title="Về đầu (00:00)"
                  >
                    <SkipBack className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => togglePlayback()}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold text-white whitespace-nowrap shrink-0"
                    style={{ background: 'var(--accent)' }}
                    aria-label={playing ? 'Tạm dừng' : 'Phát video'}
                  >
                    {playing ? (
                      <>
                        <Pause className="w-3.5 h-3.5" /> Dừng
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" /> Phát thử
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => jumpToBeat(safeBeatIdx + 1)}
                    disabled={safeBeatIdx >= activeProject.beats.length - 1}
                    className="p-1 rounded-lg border"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
                    aria-label="Cảnh tiếp theo"
                    title="Cảnh tiếp theo"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setMuted((m) => !m)}
                    className="p-1 rounded-lg border"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
                    aria-label={muted ? 'Bật tiếng' : 'Tắt tiếng'}
                  >
                    {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  </button>
                </div>

                <div className="text-[10px] font-mono font-bold whitespace-nowrap" style={{ color: 'var(--ink-primary)' }}>
                  {formatClock(globalTimeMs)}
                  <span style={{ color: 'var(--ink-muted)' }}>/{formatClock(totalDurationMs)}</span>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <select
                    value={activeProject.voiceId}
                    onChange={(e) => {
                      const nextVoice = e.target.value as VoiceId;
                      updateActiveProjectLocal((p) => ({ ...p, voiceId: nextVoice }));
                      void handleSynthesizeAllAudio(nextVoice);
                    }}
                    disabled={synthesizing}
                    aria-label="Đổi giọng đọc Nam hoặc Nữ"
                    title="Chọn giọng Edge Neural hoặc VieNeu-TTS cục bộ — tự động lồng tiếng lại ngay (0đ)"
                    className="rounded-lg border px-1 py-1 text-[10px] font-bold max-w-[116px]"
                    style={{
                      borderColor: 'var(--teal)',
                      color: 'var(--ink-primary)',
                      background: 'var(--bg-elevated)',
                    }}
                  >
                    <optgroup label="Edge Neural (Online)">
                      {VOICE_OPTIONS.filter((v) => v.engine !== 'local-vieneu').map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.labelVi.split('(')[0].trim()}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="VieNeu-TTS Cục bộ (48kHz)">
                      {VOICE_OPTIONS.filter((v) => v.engine === 'local-vieneu').map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.labelVi.split('(')[0].trim()}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                  <button
                    type="button"
                    onClick={() => void handleSynthesizeAllAudio()}
                    disabled={synthesizing}
                    className="inline-flex items-center gap-1 rounded-lg border px-1.5 py-1 text-[10px] font-bold whitespace-nowrap"
                    style={{
                      borderColor: 'var(--teal)',
                      color: 'var(--teal)',
                      background: 'var(--teal-soft)',
                    }}
                    title="Lồng tiếng toàn bộ các cảnh bằng giọng đang chọn (0đ)"
                  >
                    {synthesizing ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Volume2 className="w-3 h-3" />
                    )}
                    {synthesizedCount}/{activeProject.beats.length}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleExportLmsHtml()}
                    disabled={exportingLmsHtml || synthesizing || generating || generatingH5}
                    className="inline-flex items-center gap-1 rounded-lg border px-1.5 py-1 text-[10px] font-bold whitespace-nowrap disabled:opacity-50"
                    style={{
                      borderColor: 'var(--accent)',
                      color: 'var(--accent)',
                      background: 'var(--bg-elevated)',
                    }}
                    title="Xuất 1 file HTML5 tương tác siêu nhẹ cho LMS (Play/Tua + Giọng đọc + 16:9 ↔ 9:16)"
                  >
                    {exportingLmsHtml ? <Loader2 className="w-3 h-3 animate-spin" /> : <Code2 className="w-3 h-3" />} LMS
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      togglePlayback(false);
                      setActiveTab(3);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold text-white whitespace-nowrap"
                    style={{ background: 'var(--teal)' }}
                  >
                    <Film className="w-3 h-3" /> {exportingMp4 && exportProgress ? `${exportProgress.pct}%` : 'MP4'}
                  </button>
                </div>
              </div>

              {/* Live Server-Side MP4 Export Progress Bar (visible directly on Stage!) */}
              {exportingMp4 && exportProgress && (
                <div
                  className="w-full mt-2 rounded-xl border px-3 py-2 flex flex-col gap-1"
                  style={{ background: 'var(--bg-subtle)', borderColor: 'var(--border-strong)' }}
                >
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className="flex items-center gap-1.5 truncate" style={{ color: 'var(--ink-primary)' }}>
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" style={{ color: 'var(--accent)' }} />
                      <span className="truncate">{exportProgress.label}</span>
                    </span>
                    <span className="font-mono shrink-0 ml-2" style={{ color: 'var(--accent)' }}>
                      {exportProgress.pct}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--border-subtle)' }}>
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${Math.max(4, exportProgress.pct)}%`, background: 'var(--accent)' }}
                    />
                  </div>
                </div>
              )}
            </section>

            {/* RIGHT UNIFIED 2-TAB INSPECTOR (col-span-4): Kịch bản | Đồ họa & H5 */}
            <section
              className="lg:col-span-4 rounded-2xl border flex flex-col min-h-0 overflow-hidden lg:max-h-[calc(100vh-192px)]"
              style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              {/* Segmented 2-Tab Switcher */}
              <div
                className="p-2 border-b shrink-0"
                style={{ background: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="grid grid-cols-2 gap-1 p-0.5 rounded-xl border" style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}>
                  <button
                    type="button"
                    onClick={() => setInspectorTab('script')}
                    className="inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-bold transition-colors"
                    style={{
                      background: inspectorTab === 'script' ? 'var(--accent)' : 'transparent',
                      color: inspectorTab === 'script' ? '#FFFFFF' : 'var(--ink-secondary)',
                    }}
                  >
                    <FileText className="w-3.5 h-3.5 shrink-0" />
                    <span>Kịch bản ({activeProject.beats.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setInspectorTab('visual')}
                    className="inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-bold transition-colors"
                    style={{
                      background: inspectorTab === 'visual' ? 'var(--accent)' : 'transparent',
                      color: inspectorTab === 'visual' ? '#FFFFFF' : 'var(--ink-secondary)',
                    }}
                  >
                    <Sliders className="w-3.5 h-3.5 shrink-0" />
                    <span>Đồ họa · #{safeBeatIdx + 1}</span>
                  </button>
                </div>
              </div>

              {inspectorTab === 'script' ? (
                <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
                  <div
                className="px-3.5 py-2.5 border-b flex items-center justify-between gap-2 shrink-0"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div>
                  <h2 className="text-xs font-bold flex items-center gap-1.5" style={{ color: 'var(--ink-primary)' }}>
                    <FileText className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                    Kịch bản Lời nói ({activeProject.beats.length} cảnh • {totalWords} từ)
                  </h2>
                  <p className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                    Sửa chữ trực tiếp • Bấm vào cảnh để xem trước
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addManualBeat}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-1 rounded-lg border shrink-0"
                  style={{ borderColor: 'var(--border-strong)', color: 'var(--ink-primary)' }}
                >
                  <Plus className="w-3 h-3" /> Cảnh
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-2 max-h-[460px] lg:max-h-none">
                {activeProject.beats.map((b, idx) => {
                  const selected = idx === safeBeatIdx;
                  const words = b.narration.trim().split(/\s+/).filter(Boolean).length;
                  return (
                    <div
                      key={b.id}
                      onClick={() => jumpToBeat(idx)}
                      className="rounded-xl border p-2.5 cursor-pointer transition-colors"
                      style={{
                        background: selected ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                        borderColor: selected ? 'var(--accent)' : 'var(--border-subtle)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className="w-5 h-5 rounded-md text-[10px] font-bold flex items-center justify-center shrink-0"
                            style={{
                              background: selected ? 'var(--accent)' : 'var(--bg-subtle)',
                              color: selected ? '#FFFFFF' : 'var(--ink-secondary)',
                            }}
                          >
                            {idx + 1}
                          </span>
                          <input
                            type="text"
                            value={b.title}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => updateBeatAt(idx, { title: e.target.value })}
                            className="text-xs font-bold bg-transparent outline-none truncate w-full"
                            style={{ color: 'var(--ink-primary)' }}
                          />
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {b.audioUrl && (
                            <span
                              className="text-[9px] font-bold px-1.5 py-0.5 rounded"
                              style={{ background: 'var(--teal-soft)', color: 'var(--teal)' }}
                            >
                              MP3
                            </span>
                          )}
                          <span className="text-[10px] font-mono" style={{ color: 'var(--ink-muted)' }}>
                            {(b.durationMs / 1000).toFixed(1)}s
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              moveBeat(idx, -1);
                            }}
                            disabled={idx === 0}
                            aria-label="Lên trên"
                            className="p-0.5"
                            style={{ color: 'var(--ink-muted)' }}
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              moveBeat(idx, 1);
                            }}
                            disabled={idx === activeProject.beats.length - 1}
                            aria-label="Xuống dưới"
                            className="p-0.5"
                            style={{ color: 'var(--ink-muted)' }}
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          {activeProject.beats.length > 1 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteBeat(idx);
                              }}
                              aria-label="Xóa cảnh"
                              className="p-0.5"
                              style={{ color: 'var(--ink-muted)' }}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>

                      <textarea
                        rows={selected ? 3 : 2}
                        value={b.narration}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (selectedBeatIdx !== idx) jumpToBeat(idx);
                        }}
                        onChange={(e) => {
                          const txt = e.target.value;
                          updateBeatAt(idx, {
                            narration: txt,
                            durationMs: estimateVietnameseDurationMs(txt, activeProject.speechRate),
                            audioUrl: undefined,
                            audioId: undefined,
                          });
                        }}
                        className="w-full rounded-lg border px-2 py-1.5 text-xs leading-relaxed resize-none"
                        style={{
                          background: 'var(--bg-surface)',
                          borderColor: selected ? 'var(--accent)' : 'var(--border-subtle)',
                          color: 'var(--ink-primary)',
                        }}
                      />

                      {b.sourceRef && (
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span
                            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold"
                            style={{
                              background: 'rgba(5, 150, 105, 0.12)',
                              color: '#059669',
                            }}
                            title={b.sourceAnchor ? `Neo tài liệu: ${b.sourceAnchor}` : 'Trích xuất từ tài liệu giảng viên'}
                          >
                            <FileText className="w-3 h-3 shrink-0" />
                            <span>{b.sourceRef}</span>
                          </span>
                          {(() => {
                            const chk = activeProject.groundingReport?.beats?.find((x) => x.beatId === b.id);
                            if (!chk || chk.status === 'unverified') return null;
                            return chk.status === 'review' ? (
                              <span
                                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                                style={{ background: 'rgba(217, 119, 6, 0.14)', color: '#B45309' }}
                                title={`Chi tiết chưa thấy trong lát cắt nguồn: ${chk.unmatchedEntities.join(', ')}`}
                              >
                                <AlertTriangle className="w-3 h-3 shrink-0" />
                                <span>Cần soát ({chk.score}%)</span>
                              </span>
                            ) : (
                              <span
                                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                                style={{ background: 'var(--bg-elevated)', color: 'var(--ink-muted)' }}
                              >
                                <Lock className="w-3 h-3 shrink-0" />
                                <span>Khớp nguồn {chk.score}%</span>
                              </span>
                            );
                          })()}
                        </div>
                      )}

                      {selected && (subtitleMode === 'en' || subtitleMode === 'bilingual') && (
                        <div className="mt-1.5">
                          <label className="block text-[10px] font-semibold mb-0.5" style={{ color: 'var(--teal)' }}>
                            Phụ đề tiếng Anh (EN)
                          </label>
                          <input
                            type="text"
                            value={b.narrationEn ?? ''}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => updateBeatAt(idx, { narrationEn: e.target.value })}
                            placeholder="Nhập hoặc bấm Dịch AI ở thanh trên sân khấu..."
                            className="w-full rounded-md border px-2 py-1 text-[11px]"
                            style={{
                              background: 'var(--bg-surface)',
                              borderColor: 'var(--teal)',
                              color: 'var(--ink-primary)',
                            }}
                          />
                        </div>
                      )}
                      {selected && (subtitleMode === 'ja' || subtitleMode === 'bilingual-ja') && (
                        <div className="mt-1.5">
                          <label className="block text-[10px] font-semibold mb-0.5" style={{ color: 'var(--teal)' }}>
                            Phụ đề tiếng Nhật (日本語)
                          </label>
                          <input
                            type="text"
                            value={b.narrationJa ?? ''}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => updateBeatAt(idx, { narrationJa: e.target.value })}
                            placeholder="日本語字幕を入力、または上の「Dịch AI」を押してください..."
                            className="w-full rounded-md border px-2 py-1 text-[11px]"
                            style={{
                              background: 'var(--bg-surface)',
                              borderColor: 'var(--teal)',
                              color: 'var(--ink-primary)',
                            }}
                          />
                        </div>
                      )}
                      {selected && (subtitleMode === 'zh' || subtitleMode === 'bilingual-zh') && (
                        <div className="mt-1.5">
                          <label className="block text-[10px] font-semibold mb-0.5" style={{ color: 'var(--teal)' }}>
                            Phụ đề Tiếng Trung (中文 · 简体)
                          </label>
                          <input
                            type="text"
                            value={b.narrationZh ?? ''}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => updateBeatAt(idx, { narrationZh: e.target.value })}
                            placeholder="Nhập phụ đề tiếng Trung hoặc bấm nút + EN/ZH/JA ở trên để tự dịch 0đ..."
                            className="w-full rounded-md border px-2 py-1 text-[11px]"
                            style={{
                              background: 'var(--bg-surface)',
                              borderColor: 'var(--teal)',
                              color: 'var(--ink-primary)',
                            }}
                          />
                        </div>
                      )}

                      {selected && (
                        <div className="mt-2 flex items-center gap-1.5">
                          <input
                            type="text"
                            value={rewritePrompt}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => setRewritePrompt(e.target.value)}
                            placeholder="Nhờ AI viết lại cảnh này..."
                            className="flex-1 rounded-md border px-2 py-1 text-[11px]"
                            style={{
                              background: 'var(--bg-surface)',
                              borderColor: 'var(--border-strong)',
                              color: 'var(--ink-primary)',
                            }}
                          />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleRewriteSingleBeat();
                            }}
                            disabled={rewritingBeat}
                            className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold text-white shrink-0"
                            style={{ background: 'var(--accent)' }}
                          >
                            {rewritingBeat ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Wand2 className="w-3 h-3" />
                            )}
                            Sửa AI
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setInspectorTab('visual');
                            }}
                            className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-bold shrink-0"
                            style={{
                              borderColor: 'var(--border-strong)',
                              color: 'var(--ink-primary)',
                              background: 'var(--bg-surface)',
                            }}
                            title="Mở bảng Đồ họa & AI Vẽ H5 cho cảnh này"
                          >
                            <Sliders className="w-3 h-3" /> Hình
                          </button>
                          <span className="text-[10px] font-mono shrink-0" style={{ color: 'var(--ink-muted)' }}>
                            {words} từ
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-3 max-h-[540px] lg:max-h-none">
                  <div className="flex items-center justify-between gap-2 pb-1 border-b" style={{ borderColor: "var(--border-subtle)" }}>
                    <span className="text-[11px] font-bold truncate" style={{ color: "var(--ink-primary)" }}>
                      Cảnh #{safeBeatIdx + 1}: {activeBeat.title}
                    </span>
                    <span className="text-[10px] font-mono shrink-0" style={{ color: "var(--ink-muted)" }}>
                      {(activeBeat.durationMs / 1000).toFixed(1)}s
                    </span>
                  </div>

              <div>
                <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--ink-muted)' }}>
                  Loại khung hình
                </label>
                <select
                  value={activeBeat.visualMode}
                  onChange={(e) => {
                    const nextMode = e.target.value as BeatVisualMode;
                    if (nextMode === 'h5-scene' && !activeBeat.h5Html) {
                      updateBeatAt(safeBeatIdx, {
                        visualMode: 'h5-scene',
                        h5Html: undefined,
                        h5TemplateId: undefined,
                      });
                      setBanner({
                        kind: 'info',
                        text: `Đã chuyển Cảnh #${safeBeatIdx + 1} sang Hoạt hình H5. Hãy bấm "Vẽ H5 cảnh này" để AI tạo trực quan (không tự chèn mẫu 3 hộp).`,
                      });
                    } else {
                      updateBeatAt(safeBeatIdx, { visualMode: nextMode });
                    }
                  }}
                  className="w-full rounded-lg border px-2.5 py-1.5 text-xs"
                  style={{
                    background: 'var(--bg-elevated)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--ink-primary)',
                  }}
                >
                  <option value="h5-scene">Hoạt hình Tương tác H5 (AI vẽ theo nội dung)</option>
                  <option value="image-focus">Ảnh thực tế &amp; Bố cục Canva / Tạp chí / Điện ảnh</option>
                  <option value="title-card">Thẻ Tiêu đề Mở đầu (Intro)</option>
                  {activeBeat.visualMode === 'diagram-2d' && (
                    <option value="diagram-2d" disabled>Chưa có H5 (Chờ AI vẽ lại)</option>
                  )}
                </select>
              </div>

              {/* Dynamic Opening Title-Card Motion Backdrop Selector + Domain-Safe Randomizer + Bespoke AI Intro */}
              {(activeBeat.visualMode === 'title-card' ||
                (safeBeatIdx === 0 && activeBeat.h5TemplateId === 'ai-opening-intro')) && (() => {
                const isAiIntroActive =
                  activeBeat.visualMode === 'h5-scene' && activeBeat.h5TemplateId === 'ai-opening-intro';
                const compatiblePresets = getCompatibleOpeningPresets(
                  activeProject.domain,
                  activeProject.title || activeBeat.title,
                );
                const resolvedTitleMotion = normalizeOpeningPreset(
                  resolveTitleMotionPreset({
                    preset: activeBeat.titleMotionPreset,
                    domain: activeProject.domain,
                    title: activeProject.title || activeBeat.title,
                    seed: activeProject.id || activeBeat.id,
                  }),
                );
                const selectedOpeningValue =
                  activeBeat.titleMotionPreset && activeBeat.titleMotionPreset !== 'auto'
                    ? normalizeOpeningPreset(activeBeat.titleMotionPreset)
                    : 'auto';
                const resolvedLabel =
                  TITLE_MOTION_OPTIONS.find((o) => o.id === resolvedTitleMotion)?.labelVi ?? resolvedTitleMotion;
                return (
                  <div
                    className="rounded-xl border p-2.5 flex flex-col gap-2"
                    style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="flex items-center justify-between gap-1.5 flex-wrap">
                      <span className="text-[11px] font-bold flex items-center gap-1.5" style={{ color: 'var(--ink-primary)' }}>
                        <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                        Phong cách Mở đầu
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            const pool =
                              compatiblePresets.length > 1
                                ? compatiblePresets
                                : [...CONCRETE_TITLE_MOTION_PRESETS];
                            const others = pool.filter((p) => p !== resolvedTitleMotion);
                            const pick = others[Math.floor(Math.random() * others.length)] ?? pool[0] ?? 'vox-editorial-split';
                            updateBeatAt(safeBeatIdx, {
                              visualMode: 'title-card',
                              titleMotionPreset: pick,
                            });
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold transition-colors hover:opacity-90"
                          style={{
                            background: 'var(--bg-surface)',
                            borderColor: 'var(--border-strong)',
                            color: 'var(--ink-primary)',
                          }}
                          title="Đổi nhanh 0đ sang kiểu mở đầu khác phù hợp đúng khối ngành bài giảng"
                        >
                          <Shuffle className="w-3 h-3" />
                          {isAiIntroActive ? 'Mẫu 0đ' : 'Đổi kiểu khác'}
                        </button>
                        <button
                          type="button"
                          disabled={generatingH5}
                          onClick={() => void handleGenerateH5('opening-intro', introStyleNote)}
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold text-white transition-opacity hover:opacity-95 disabled:opacity-60"
                          style={{ background: 'var(--accent)' }}
                          title="AI tự đọc tiêu đề & khối ngành để thiết kế Poster Mở đầu H5 độc bản 60fps theo đúng gu giáo viên (~1 lượt H5)"
                        >
                          {generatingH5 ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Wand2 className="w-3 h-3" />
                          )}
                          {isAiIntroActive ? 'Vẽ lại Intro AI' : 'AI Vẽ Intro riêng'}
                        </button>
                      </div>
                    </div>

                    <input
                      type="text"
                      value={introStyleNote}
                      onChange={(e) => setIntroStyleNote(e.target.value)}
                      placeholder="Gu Intro riêng (VD: thư pháp đỏ vàng, bìa Economist... Để trống = AI tự vẽ đẹp)"
                      className="w-full rounded-lg border px-2.5 py-1.5 text-[11px]"
                      style={{
                        background: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--ink-primary)',
                      }}
                    />

                    {!isAiIntroActive ? (
                      <>
                        <select
                          aria-label="Phong cách Mở đầu (8 mẫu Ông lớn)"
                          value={selectedOpeningValue}
                          onChange={(e) =>
                            updateBeatAt(safeBeatIdx, {
                              titleMotionPreset: e.target.value as TitleMotionPreset,
                            })
                          }
                          className="w-full rounded-lg border px-2.5 py-1.5 text-xs font-medium"
                          style={{
                            background: 'var(--bg-surface)',
                            borderColor: 'var(--border-strong)',
                            color: 'var(--ink-primary)',
                          }}
                        >
                          {TITLE_MOTION_OPTIONS.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.labelVi}
                            </option>
                          ))}
                        </select>
                        <div className="text-[10.5px]" style={{ color: 'var(--ink-muted)' }}>
                          {(activeBeat.titleMotionPreset ?? 'auto') === 'auto'
                            ? `Tự động chọn theo chủ đề: ${resolvedLabel}`
                            : TITLE_MOTION_OPTIONS.find((o) => o.id === activeBeat.titleMotionPreset)?.hintVi}
                        </div>
                      </>
                    ) : (
                      <div className="inline-flex items-start gap-1.5 text-[10.5px] font-medium" style={{ color: 'var(--teal)' }}>
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>Đang dùng Intro H5 Độc bản do AI thiết kế (hỗ trợ bấm «Sửa chữ» trực tiếp hoặc đổi lại Mẫu 0đ bất cứ lúc nào).</span>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* 1-Click Drag & Drop / Upload Custom Photo for THIS Scene */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverBeatPhoto(true);
                }}
                onDragLeave={() => setDragOverBeatPhoto(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverBeatPhoto(false);
                  const dropped = e.dataTransfer.files?.[0] ?? null;
                  if (dropped) void handleUploadBeatPhoto(dropped);
                }}
                className="rounded-xl border border-dashed p-2.5 flex items-center justify-between gap-2 transition-colors"
                style={{
                  background: dragOverBeatPhoto ? 'var(--teal-soft)' : 'var(--bg-elevated)',
                  borderColor: dragOverBeatPhoto ? 'var(--teal)' : 'var(--border-strong)',
                }}
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-bold flex items-center gap-1" style={{ color: 'var(--ink-primary)' }}>
                    <ImageIcon className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--teal)' }} />
                    <span className="truncate">Đổi ảnh riêng cho Cảnh #{safeBeatIdx + 1}</span>
                  </div>
                  <div className="text-[10px] truncate" style={{ color: 'var(--ink-muted)' }}>
                    Kéo thả ảnh công trình / slide vào đây
                  </div>
                </div>
                <label
                  className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold cursor-pointer shrink-0"
                  style={{
                    background: 'var(--teal-soft)',
                    borderColor: 'var(--teal)',
                    color: 'var(--teal)',
                  }}
                >
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    disabled={uploadingBeatPhoto}
                    onChange={(e) => {
                      void handleUploadBeatPhoto(e.target.files?.[0] ?? null);
                      e.target.value = '';
                    }}
                  />
                  {uploadingBeatPhoto ? <Loader2 className="w-3 h-3 animate-spin" /> : <Upload className="w-3 h-3" />}
                  Tải ảnh
                </label>
              </div>

              {/* 1-Click Architectural 3D Model (.glb / .obj / .stl) Upload + 4 Rendering Presets (0 AI tokens) */}
              <div
                className="rounded-xl border border-dashed p-2.5 flex flex-col gap-2"
                style={{
                  background: 'var(--bg-elevated)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold flex items-center gap-1" style={{ color: 'var(--ink-primary)' }}>
                      <Layers className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                      <span className="truncate">Nạp mô hình 3D Kiến trúc (.glb / .obj / .stl)</span>
                    </div>
                    <div className="text-[10px] truncate" style={{ color: 'var(--ink-muted)' }}>
                      Xuất từ SketchUp · Revit · Rhino · Blender (0 token AI)
                    </div>
                  </div>
                  <label
                    className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold cursor-pointer shrink-0"
                    style={{
                      background: 'var(--accent-soft, rgba(234,88,12,0.1))',
                      borderColor: 'var(--accent)',
                      color: 'var(--accent)',
                    }}
                  >
                    <input
                      type="file"
                      accept=".glb,.obj,.stl"
                      className="hidden"
                      disabled={uploadingBeat3d}
                      onChange={(e) => {
                        void handleUploadBeat3dModel(e.target.files?.[0] ?? null);
                        e.target.value = '';
                      }}
                    />
                    {uploadingBeat3d ? <Loader2 className="w-3 h-3 animate-spin" /> : <Upload className="w-3 h-3" />}
                    Tải 3D
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {(
                    [
                      { id: 'white-sun', label: 'Sa bàn + Nắng đổ bóng' },
                      { id: 'section-cut', label: 'Quét Mặt cắt Sống' },
                      { id: 'exploded', label: 'Bóc tách Tầng 3D' },
                      { id: 'line-art', label: '3D Nét Kỹ thuật' },
                    ] as const
                  ).map((pr) => {
                    const active = beat3dPreset === pr.id;
                    return (
                      <button
                        key={pr.id}
                        type="button"
                        onClick={() => handleSwitchBeat3dPreset(pr.id)}
                        className="rounded-md border px-1.5 py-1 text-[10px] font-bold text-left truncate transition-colors"
                        style={{
                          background: active ? 'var(--accent)' : 'var(--bg-subtle)',
                          borderColor: active ? 'var(--accent)' : 'var(--border-strong)',
                          color: active ? '#FFFFFF' : 'var(--ink-secondary)',
                        }}
                      >
                        {pr.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Dedicated AI H5 Generator Card — Google AI Studio-style Prompt Helper */}
              <div
                className="rounded-xl border p-2.5 flex flex-col gap-2"
                style={{ background: 'var(--bg-subtle)', borderColor: 'var(--border-strong)' }}
              >
                <div className="flex items-center justify-between gap-1 text-[11px] font-bold">
                  <span className="flex items-center gap-1" style={{ color: 'var(--ink-primary)' }}>
                    <Code2 className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                    AI Vẽ Minh họa Động
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleSuggestH5Prompts()}
                    disabled={suggestingH5Prompts || generatingH5}
                    className="inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-bold"
                    style={{
                      background: 'var(--teal-soft)',
                      borderColor: 'var(--teal)',
                      color: 'var(--teal)',
                    }}
                    title="AI đọc lời thuyết minh cảnh này và đề xuất 3 ý tưởng prompt tối ưu"
                  >
                    {suggestingH5Prompts ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Wand2 className="w-3 h-3" />
                    )}
                    AI Gợi ý 3 ý tưởng
                  </button>
                </div>

                <textarea
                  rows={2}
                  value={h5Prompt}
                  onChange={(e) => setH5Prompt(e.target.value)}
                  placeholder="Mô tả cách bạn muốn AI vẽ cảnh này (VD: so sánh 2 cột, chạy mô phỏng từng bước, phóng to số liệu...)"
                  className="w-full rounded-lg border px-2 py-1.5 text-[11px] leading-snug resize-none"
                  style={{
                    background: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-primary)',
                  }}
                />

                {/* Channel DNA Badge + Faculty-Native Quick Prompt Chips */}
                {(() => {
                  const contentHint = activeProject.beats.map((b) => b.title).join(' ');
                  const dna = resolveChannelDna(activeProject.domain, activeProject.title, contentHint);
                  const chips = [
                    ...dna.h5QuickChips.map((c) => ({ label: c.label, text: c.prompt })),
                    {
                      label: '+ Ví dụ thực tế',
                      text: 'Minh họa bằng 1 ví dụ thực tế cụ thể có dữ liệu đầu vào, quá trình biến đổi và kết quả đầu ra dễ hiểu.',
                    },
                    {
                      label: '+ Thoáng & chữ to',
                      text: 'Giữ đúng nội dung nhưng sắp xếp bố cục thật thoáng rộng, tăng cỡ chữ rõ ràng và bỏ bớt chi tiết rối mắt.',
                    },
                  ];
                  return (
                    <>
                      <div className="text-[10px] font-semibold flex items-center justify-between gap-1" style={{ color: 'var(--ink-muted)' }}>
                        <span className="truncate">Bản sắc kênh: <strong style={{ color: 'var(--teal)' }}>{dna.shortLabelVi}</strong> ({dna.inspiredBy.split(' · ')[0]})</span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {chips.map((chip) => (
                          <button
                            key={chip.label}
                            type="button"
                            onClick={() => setH5Prompt(chip.text)}
                            className="rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-colors"
                            style={{
                              background: h5Prompt === chip.text ? 'var(--accent-soft)' : 'var(--bg-surface)',
                              borderColor: h5Prompt === chip.text ? 'var(--accent)' : 'var(--border-subtle)',
                              color: h5Prompt === chip.text ? 'var(--accent)' : 'var(--ink-secondary)',
                            }}
                            title={chip.text}
                          >
                            {chip.label}
                          </button>
                        ))}
                      </div>
                    </>
                  );
                })()}

                {/* 3 Tailored AI Suggestions for THIS Scene (Google AI Studio Style) */}
                {h5Suggestions.length > 0 && (
                  <div className="flex flex-col gap-1 pt-1 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                    <div className="text-[10px] font-bold flex items-center justify-between" style={{ color: 'var(--teal)' }}>
                      <span className="inline-flex items-center gap-1">
                        <Sparkles className="w-3 h-3 shrink-0" />
                        <span>3 Gợi ý Prompt riêng cho Cảnh #{safeBeatIdx + 1} (bấm để chọn):</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setH5Suggestions([])}
                        className="text-[9px] underline"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        Đóng
                      </button>
                    </div>
                    {h5Suggestions.map((item, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setH5Prompt(item.prompt)}
                        className="text-left rounded-lg border px-2 py-1.5 transition-colors"
                        style={{
                          background: h5Prompt === item.prompt ? 'var(--accent-soft)' : 'var(--bg-surface)',
                          borderColor: h5Prompt === item.prompt ? 'var(--accent)' : 'var(--border-subtle)',
                        }}
                      >
                        <div className="text-[10px] font-bold" style={{ color: 'var(--ink-primary)' }}>
                          {idx + 1}. {item.label}
                        </div>
                        <div className="text-[10px] leading-snug line-clamp-2 mt-0.5" style={{ color: 'var(--ink-secondary)' }}>
                          {item.prompt}
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {/* Hybrid OpenMAIC Scene DSL vs Raw H5 Creative Mode Toggle */}
                <div className="flex flex-col gap-1 pt-1 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-bold" style={{ color: 'var(--ink-secondary)' }}>
                      Chế độ biên dịch H5
                    </span>
                    {activeBeat.h5TemplateId?.startsWith('dsl:') && (
                      <span
                        className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-bold"
                        style={{ background: 'var(--teal-soft)', color: 'var(--teal)' }}
                      >
                        <Zap className="w-2.5 h-2.5 shrink-0" />
                        <span>{activeBeat.h5TemplateId.replace('dsl:', '')}</span>
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: 'auto', label: 'Tự động', tip: 'Chuẩn hóa 0 lỗi cho biểu đồ/sơ đồ (~70% ít token hơn), tự bật Raw H5 cho mô phỏng 3D/mạch điện' },
                        { id: 'structured', label: 'Chuẩn 0 lỗi', tip: 'Luôn biên dịch qua bộ khuôn Scene DSL (OpenMAIC) — 0 lỗi CSS/SVG & siêu tiết kiệm token' },
                        { id: 'creative', label: 'Raw H5', tip: 'Để AI tự viết HTML/SVG/GSAP tự do sáng tạo cho mô phỏng độc bản' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setH5RenderMode(opt.id)}
                        title={opt.tip}
                        className="inline-flex items-center justify-center gap-1 rounded-md border px-1.5 py-1 text-[10px] font-bold transition-colors"
                        style={{
                          background: h5RenderMode === opt.id ? 'var(--accent-soft)' : 'var(--bg-surface)',
                          borderColor: h5RenderMode === opt.id ? 'var(--accent)' : 'var(--border-subtle)',
                          color: h5RenderMode === opt.id ? 'var(--accent)' : 'var(--ink-secondary)',
                        }}
                      >
                        {opt.id === 'auto' && <Zap className="w-3 h-3 shrink-0" />}
                        {opt.id === 'structured' && <Ruler className="w-3 h-3 shrink-0" />}
                        {opt.id === 'creative' && <Palette className="w-3 h-3 shrink-0" />}
                        <span>{opt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleGenerateH5('single')}
                    disabled={generatingH5}
                    className="inline-flex items-center justify-center gap-1 rounded-lg py-1.5 px-2 text-[11px] font-bold text-white"
                    style={{ background: 'var(--accent)' }}
                  >
                    {generatingH5 ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Sparkles className="w-3 h-3" />
                    )}
                    Vẽ H5 cảnh này
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleGenerateH5('batch-diagrams')}
                    disabled={generatingH5}
                    className="inline-flex items-center justify-center gap-1 rounded-lg border py-1.5 px-2 text-[10px] font-bold"
                    style={{
                      background: 'var(--bg-surface)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--ink-primary)',
                    }}
                  >
                    <Sparkles className="w-3 h-3 shrink-0" />
                    <span>Vẽ H5 toàn bộ</span>
                  </button>
                </div>

                {activeBeat.visualMode === 'h5-scene' && activeBeat.h5Html && (
                  <button
                    type="button"
                    onClick={() => void handleDownloadH5Html()}
                    className="w-full inline-flex items-center justify-center gap-1 rounded-lg border py-1 text-[10px] font-semibold"
                    style={{ borderColor: 'var(--teal)', color: 'var(--teal)', background: 'var(--teal-soft)' }}
                  >
                    <Download className="w-3 h-3" /> Tải file H5 (.html) chiếu trực tiếp trên lớp
                  </button>
                )}
              </div>

              {activeBeat.visualMode === 'image-focus' ? (
                <>
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-semibold mb-1.5">
                      <span style={{ color: 'var(--ink-muted)' }}>Chọn ảnh hiển thị</span>
                      <button
                        type="button"
                        onClick={() => setActiveTab(1)}
                        className="text-[10px] underline"
                        style={{ color: 'var(--accent)' }}
                      >
                        + Tải thêm ảnh
                      </button>
                    </div>
                    {/* Quick Tier-2 0-Token 4-Photo Candidate Picker (Wikimedia + Openverse) */}
                    <div className="flex items-center gap-1 mb-2">
                      <input
                        type="text"
                        value={photoSearchInput || activeBeat.imageQuery || ''}
                        onChange={(e) => setPhotoSearchInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleSearchPhotoCandidates(
                              (photoSearchInput || activeBeat.imageQuery || activeBeat.title).trim(),
                            );
                          }
                        }}
                        placeholder="Từ khóa tìm ảnh thật (VD: Hoi An bridge, Indochine room)..."
                        className="flex-1 min-w-0 rounded-lg border px-2 py-1 text-[10px]"
                        style={{
                          background: 'var(--bg-surface)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--ink-primary)',
                        }}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          void handleSearchPhotoCandidates(
                            (photoSearchInput || activeBeat.imageQuery || activeBeat.title).trim(),
                          )
                        }
                        disabled={searchingCandidates}
                        className="rounded-lg border px-2 py-1 text-[10px] font-bold shrink-0"
                        style={{
                          background: 'var(--teal-soft)',
                          borderColor: 'var(--teal)',
                          color: 'var(--teal)',
                        }}
                        title="Tìm 4 ảnh thật miễn phí (Wikimedia + Openverse · 0 token) để tự chọn"
                      >
                        {searchingCandidates ? 'Đang tìm...' : 'Tìm ảnh'}
                      </button>
                    </div>
                    {photoCandidates.length > 0 && (
                      <div
                        className="rounded-xl border p-2 mb-2.5 flex flex-col gap-1.5"
                        style={{
                          background: 'var(--bg-surface)',
                          borderColor: 'var(--teal)',
                        }}
                      >
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="font-bold" style={{ color: 'var(--teal)' }}>
                            Chọn 1 ảnh thật ({photoCandidates.length} kết quả · 0 token)
                          </span>
                          <button
                            type="button"
                            onClick={() => setPhotoCandidates([])}
                            className="underline text-[10px]"
                            style={{ color: 'var(--ink-muted)' }}
                          >
                            Đóng
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {photoCandidates.map((cand) => (
                            <button
                              key={cand.asset.id}
                              type="button"
                              onClick={() => handlePickPhotoCandidate(cand)}
                              className="group relative rounded-lg border overflow-hidden text-left transition-all hover:scale-[1.01]"
                              style={{ borderColor: 'var(--border-subtle)' }}
                              title={`Nhấn để gắn ảnh này (${cand.creditVi})`}
                            >
                              {cand.asset.dataUrl && (
                                <img
                                  src={cand.asset.dataUrl}
                                  alt={cand.asset.name}
                                  className="w-full h-16 object-cover"
                                />
                              )}
                              <span
                                className="absolute top-1 left-1 rounded px-1 py-0.5 text-[8.5px] font-bold"
                                style={{
                                  background:
                                    cand.providerLabel === 'Pexels'
                                      ? 'rgba(5, 150, 105, 0.88)'
                                      : cand.providerLabel === 'Pixabay'
                                        ? 'rgba(2, 132, 199, 0.88)'
                                        : cand.providerLabel === 'Openverse CC'
                                          ? 'rgba(180, 83, 9, 0.88)'
                                          : 'rgba(15, 23, 42, 0.78)',
                                  color: '#F8FAFC',
                                }}
                              >
                                {cand.providerLabel === 'Pexels'
                                  ? 'Pexels'
                                  : cand.providerLabel === 'Pixabay'
                                    ? 'Pixabay'
                                    : cand.providerLabel === 'Openverse CC'
                                      ? 'Openverse'
                                      : 'Wikimedia'}
                              </span>
                              <div
                                className="px-1.5 py-1 text-[9.5px] truncate font-medium"
                                style={{ color: 'var(--ink-primary)' }}
                              >
                                {cand.asset.name}
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    {imageAssets.length === 0 ? (
                      <div
                        className="rounded-lg border p-2.5 text-[11px] text-center"
                        style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-muted)' }}
                      >
                        Chưa có ảnh — tải ở Bước 1 hoặc đổi sang Sơ đồ 2D.
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-1.5">
                        {imageAssets.map((img) => {
                          const active = activeBeat.assetId === img.id;
                          return (
                            <button
                              key={img.id}
                              type="button"
                              onClick={() => updateBeatAt(safeBeatIdx, { assetId: img.id })}
                              className="rounded-lg border overflow-hidden text-left"
                              style={{
                                borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                                boxShadow: active ? '0 0 0 2px var(--accent-soft)' : 'none',
                              }}
                            >
                              {img.dataUrl && (
                                <img src={img.dataUrl} alt={img.name} className="w-full h-14 object-cover" />
                              )}
                              <div className="px-1.5 py-1 text-[10px] truncate font-medium">
                                {img.name}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Editorial 2D Analytical Photo Overlay Selector */}
                  <div className="flex flex-col gap-1.5">
                    <label className="block text-[11px] font-semibold" style={{ color: 'var(--ink-muted)' }}>
                      Lớp phân tích chuyên sâu trên ảnh
                    </label>
                    <select
                      value={activeBeat.photoOverlay ?? 'clean-editorial'}
                      onChange={(e) =>
                        updateBeatAt(safeBeatIdx, { photoOverlay: e.target.value as PhotoOverlayMode })
                      }
                      aria-label="Lớp phân tích chuyên sâu trên ảnh"
                      className="w-full rounded-lg border px-2 py-1.5 text-[11px] font-medium"
                      style={{
                        background: 'var(--bg-elevated)',
                        borderColor: 'var(--border-strong)',
                        color: 'var(--ink-primary)',
                      }}
                    >
                      {PHOTO_OVERLAY_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.labelVi}
                        </option>
                      ))}
                    </select>
                    {activeBeat.photoOverlay === 'before-after-split' && imageAssets.length > 0 && (
                      <div>
                        <label className="block text-[10px] font-semibold mb-1" style={{ color: 'var(--ink-muted)' }}>
                          Ảnh &quot;Sau&quot; để trượt so sánh (tùy chọn)
                        </label>
                        <select
                          value={activeBeat.compareAssetId ?? ''}
                          onChange={(e) =>
                            updateBeatAt(safeBeatIdx, { compareAssetId: e.target.value || undefined })
                          }
                          className="w-full rounded-lg border px-2 py-1 text-[10px]"
                          style={{
                            background: 'var(--bg-surface)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--ink-primary)',
                          }}
                        >
                          <option value="">Tự so sánh ánh sáng gốc ↔ hoàn thiện</option>
                          {imageAssets.map((img) => (
                            <option key={img.id} value={img.id}>
                              {img.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold" style={{ color: 'var(--ink-muted)' }}>
                        Zoom đầu ({activeBeat.zoomFrom.toFixed(2)}×)
                      </label>
                      <input
                        type="range"
                        min={1}
                        max={2.2}
                        step={0.05}
                        value={activeBeat.zoomFrom}
                        onChange={(e) =>
                          updateBeatAt(safeBeatIdx, { zoomFrom: Number(e.target.value) })
                        }
                        className="w-full accent-orange-600"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold" style={{ color: 'var(--ink-muted)' }}>
                        Zoom cuối ({activeBeat.zoomTo.toFixed(2)}×)
                      </label>
                      <input
                        type="range"
                        min={1}
                        max={2.5}
                        step={0.05}
                        value={activeBeat.zoomTo}
                        onChange={(e) =>
                          updateBeatAt(safeBeatIdx, { zoomTo: Number(e.target.value) })
                        }
                        className="w-full accent-orange-600"
                      />
                    </div>
                  </div>
                </>
              ) : activeBeat.visualMode === 'h5-scene' ? null : (
                <>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--ink-muted)' }}>
                      Mẫu Sơ đồ 2D
                    </label>
                    <select
                      value={activeBeat.diagramPreset || 'pile-group-stress'}
                      onChange={(e) =>
                        updateBeatAt(safeBeatIdx, {
                          diagramPreset: e.target.value as DiagramPreset,
                        })
                      }
                      className="w-full rounded-lg border px-2 py-1.5 text-xs"
                      style={{
                        background: 'var(--bg-elevated)',
                        borderColor: 'var(--border-strong)',
                        color: 'var(--ink-primary)',
                      }}
                    >
                      <option value="pile-group-stress">Ứng suất cọc / Móng ảo (Mẫu Reel)</option>
                      <option value="cause-effect-flow">Sơ đồ Nhân – Quả / Luồng</option>
                      <option value="layered-cutaway">Mặt cắt phân lớp</option>
                      <option value="comparison-split">So sánh Lỗi vs Chuẩn</option>
                      <option value="step-timeline">Chuỗi bước thực hiện</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold mb-1" style={{ color: 'var(--ink-muted)' }}>
                      Cấp độ chuyển động ({activeBeat.diagramStage ?? 1}/3)
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={3}
                      step={1}
                      value={activeBeat.diagramStage ?? 1}
                      onChange={(e) =>
                        updateBeatAt(safeBeatIdx, { diagramStage: Number(e.target.value) })
                      }
                      className="w-full accent-orange-600"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold mb-1" style={{ color: 'var(--ink-muted)' }}>
                      Nhãn trên sơ đồ (ngăn cách dấu phẩy)
                    </label>
                    <input
                      type="text"
                      value={(activeBeat.diagramLabels ?? []).join(', ')}
                      onChange={(e) =>
                        updateBeatAt(safeBeatIdx, {
                          diagramLabels: e.target.value
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean),
                        })
                      }
                      className="w-full rounded-lg border px-2 py-1.5 text-xs"
                      style={{
                        background: 'var(--bg-elevated)',
                        borderColor: 'var(--border-strong)',
                        color: 'var(--ink-primary)',
                      }}
                    />
                  </div>
                </>
              )}

              {/* Vector Annotations Editor (direct drag/resize + color picker + inline quick add — 0 token!) */}
              {(activeBeat.visualMode !== 'h5-scene' || activeBeat.annotations.length > 0) && (
              <div className="border-t pt-2.5 flex flex-col gap-2" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="flex items-center justify-between gap-1">
                  <div className="text-[11px] font-bold flex items-center gap-1" style={{ color: 'var(--ink-primary)' }}>
                    <Crosshair className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                    Chú thích Vector ({activeBeat.annotations.length})
                  </div>
                  <span className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                    Kéo trực tiếp trên ảnh
                  </span>
                </div>

                {/* Inline Quick Tool Strip (no need to hunt inside Nâng cao!) */}
                {activeBeat.visualMode !== 'h5-scene' && (
                  <div className="flex flex-wrap gap-1">
                    {(
                      [
                        { id: 'select', label: 'Kéo/Sửa' },
                        { id: 'arrow', label: '+ Mũi tên' },
                        { id: 'dashedBox', label: '+ Khung' },
                        { id: 'spotlight', label: '+ Vòng' },
                        { id: 'callout', label: '+ Nhãn' },
                        { id: 'laserCursor', label: '+ Laser' },
                        { id: 'focus', label: 'Tâm Zoom' },
                      ] as Array<{ id: 'select' | 'focus' | AnnotationType; label: string }>
                    ).map((tool) => (
                      <button
                        key={tool.id}
                        type="button"
                        onClick={() => setCanvasTool(tool.id)}
                        className="text-[10px] font-semibold px-2 py-0.5 rounded-md border transition-colors"
                        style={{
                          background:
                            canvasTool === tool.id ? 'var(--accent)' : 'var(--bg-elevated)',
                          borderColor:
                            canvasTool === tool.id ? 'var(--accent)' : 'var(--border-subtle)',
                          color: canvasTool === tool.id ? '#FFFFFF' : 'var(--ink-secondary)',
                        }}
                      >
                        {tool.label}
                      </button>
                    ))}
                  </div>
                )}

                {activeBeat.annotations.length === 0 ? (
                  <p className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                    Chọn <strong>+ Mũi tên / + Khung / + Vòng</strong> ở trên rồi bấm vào ảnh để đặt chú thích (0 token).
                  </p>
                ) : (
                  <div className="flex flex-col gap-1.5">
                    {activeBeat.annotations.map((ann) => {
                      const isSel = selectedAnnotationId === ann.id;
                      const annColor = ann.color || '#EA580C';
                      return (
                        <div
                          key={ann.id}
                          onClick={() => {
                            setSelectedAnnotationId(ann.id);
                            setCanvasTool('select');
                          }}
                          className="rounded-lg border p-2 flex flex-col gap-1.5 cursor-pointer transition-colors"
                          style={{
                            background: isSel ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                            borderColor: isSel ? 'var(--accent)' : 'var(--border-subtle)',
                          }}
                        >
                          <div className="flex items-center gap-1.5 text-xs">
                            <span
                              className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded shrink-0 text-white"
                              style={{ background: annColor }}
                            >
                              {ann.type}
                            </span>
                            <input
                              type="text"
                              value={ann.label ?? ''}
                              placeholder="Nhập chữ nhãn..."
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedAnnotationId(ann.id);
                                setCanvasTool('select');
                              }}
                              onChange={(e) =>
                                updateBeatAt(safeBeatIdx, {
                                  annotations: activeBeat.annotations.map((a) =>
                                    a.id === ann.id ? { ...a, label: e.target.value } : a,
                                  ),
                                })
                              }
                              className="flex-1 bg-transparent text-xs font-medium outline-none min-w-0"
                              style={{ color: 'var(--ink-primary)' }}
                            />
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (selectedAnnotationId === ann.id) setSelectedAnnotationId(null);
                                updateBeatAt(safeBeatIdx, {
                                  annotations: activeBeat.annotations.filter((a) => a.id !== ann.id),
                                });
                              }}
                              aria-label="Xóa chú thích"
                              className="p-0.5 shrink-0"
                              style={{ color: 'var(--ink-muted)' }}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {isSel && (
                            <div
                              className="flex flex-col gap-1.5 pt-1 border-t"
                              style={{ borderColor: 'var(--border-subtle)' }}
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1">
                                  <span className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>Màu:</span>
                                  {ANNOTATION_COLOR_SWATCHES.map((hex) => (
                                    <button
                                      key={hex}
                                      type="button"
                                      onClick={() =>
                                        updateBeatAt(safeBeatIdx, {
                                          annotations: activeBeat.annotations.map((a) =>
                                            a.id === ann.id ? { ...a, color: hex } : a,
                                          ),
                                        })
                                      }
                                      className="w-4 h-4 rounded-full border-2"
                                      style={{
                                        background: hex,
                                        borderColor: annColor.toLowerCase() === hex.toLowerCase() ? '#FFFFFF' : 'rgba(0,0,0,0.2)',
                                        boxShadow: annColor.toLowerCase() === hex.toLowerCase() ? '0 0 0 1.5px var(--accent)' : 'none',
                                      }}
                                      aria-label={`Đổi màu ${hex}`}
                                    />
                                  ))}
                                </div>
                                <span className="text-[9.5px] font-medium" style={{ color: 'var(--accent)' }}>
                                  Đang chọn · Kéo chấm tròn trên ảnh
                                </span>
                              </div>

                              {ann.type === 'dashedBox' && (
                                <div className="grid grid-cols-2 gap-2 text-[10px]">
                                  <label className="flex flex-col gap-0.5" style={{ color: 'var(--ink-muted)' }}>
                                    Rộng ({Math.round((ann.w ?? 0.32) * 100)}%)
                                    <input
                                      type="range"
                                      min={0.08}
                                      max={0.92}
                                      step={0.02}
                                      value={ann.w ?? 0.32}
                                      onChange={(e) =>
                                        updateBeatAt(safeBeatIdx, {
                                          annotations: activeBeat.annotations.map((a) =>
                                            a.id === ann.id ? { ...a, w: Number(e.target.value) } : a,
                                          ),
                                        })
                                      }
                                      className="w-full accent-orange-600"
                                    />
                                  </label>
                                  <label className="flex flex-col gap-0.5" style={{ color: 'var(--ink-muted)' }}>
                                    Cao ({Math.round((ann.h ?? 0.2) * 100)}%)
                                    <input
                                      type="range"
                                      min={0.06}
                                      max={0.85}
                                      step={0.02}
                                      value={ann.h ?? 0.2}
                                      onChange={(e) =>
                                        updateBeatAt(safeBeatIdx, {
                                          annotations: activeBeat.annotations.map((a) =>
                                            a.id === ann.id ? { ...a, h: Number(e.target.value) } : a,
                                          ),
                                        })
                                      }
                                      className="w-full accent-orange-600"
                                    />
                                  </label>
                                </div>
                              )}

                              {(ann.type === 'spotlight' || ann.type === 'laserCursor' || ann.type === 'stressBulb') && (
                                <label className="flex items-center gap-2 text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                                  <span>Cỡ vòng ({Math.round((ann.radius ?? 0.1) * 100)}%):</span>
                                  <input
                                    type="range"
                                    min={0.03}
                                    max={0.38}
                                    step={0.01}
                                    value={ann.radius ?? 0.1}
                                    onChange={(e) =>
                                      updateBeatAt(safeBeatIdx, {
                                        annotations: activeBeat.annotations.map((a) =>
                                          a.id === ann.id ? { ...a, radius: Number(e.target.value) } : a,
                                        ),
                                      })
                                    }
                                    className="flex-1 accent-orange-600"
                                  />
                                </label>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
              )}
                </div>
              )}
            </section>
          </div>

                    {/* BOTTOM PRO FILMSTRIP TIMELINE (CapCut / Jianying Style!) */}
          <section
            className="border-t px-3 sm:px-4 py-2 shrink-0"
            style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] mb-1.5">
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <span className="font-bold flex items-center gap-1.5 shrink-0" style={{ color: 'var(--ink-primary)' }}>
                  <Layers className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                  <span className="hidden sm:inline">Thanh Thời gian (Filmstrip Timeline)</span>
                  <span className="sm:hidden">Timeline ({activeProject.beats.length} cảnh)</span>
                </span>
                <span className="hidden md:inline text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                  Click bất kỳ vị trí nào để tua nhanh • Nhấn <kbd className="px-1 py-0.5 rounded border font-mono">Space</kbd> để Phát/Dừng
                </span>
              </div>
              <span className="text-[11px] truncate max-w-[200px] sm:max-w-[420px] font-medium" style={{ color: 'var(--teal)' }}>
                &ldquo;{activeCaptionText}&rdquo;
              </span>
            </div>

            {/* Interactive Scrubbing Track Area (horizontally scrollable on mobile without page overflow!) */}
            <div className="w-full overflow-x-auto rounded-xl border" style={{ background: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}>
            <div
              ref={timelineRef}
              onClick={handleTimelineScrub}
              className="relative p-2 cursor-pointer select-none overflow-hidden min-w-[540px] md:min-w-0"
            >
              {/* Track 1: Video / Scene Clips */}
              <div className="flex items-stretch gap-1 h-10 mb-1.5">
                {activeProject.beats.map((b, idx) => {
                  const widthPct = (Math.max(1000, b.durationMs) / Math.max(1, totalDurationMs)) * 100;
                  const selected = idx === safeBeatIdx;
                  const bg =
                    b.visualMode === 'h5-scene'
                      ? 'rgba(79, 70, 229, 0.20)'
                      : b.visualMode === 'image-focus'
                        ? 'rgba(234, 88, 12, 0.20)'
                        : b.visualMode === 'title-card'
                          ? 'rgba(185, 28, 28, 0.16)'
                          : 'rgba(15, 118, 110, 0.18)';
                  const border = selected ? 'var(--accent)' : 'var(--border-strong)';
                  return (
                    <div
                      key={b.id}
                      style={{
                        width: `${widthPct}%`,
                        background: bg,
                        borderColor: border,
                      }}
                      className="rounded-lg border px-2 py-1 flex flex-col justify-between overflow-hidden min-w-[28px]"
                      title={`${idx + 1}. ${b.title} (${(b.durationMs / 1000).toFixed(1)}s)`}
                    >
                      <div className="text-[10px] font-bold truncate" style={{ color: 'var(--ink-primary)' }}>
                        {idx + 1}. {b.title}
                      </div>
                      <div className="text-[9px] font-mono truncate" style={{ color: 'var(--ink-secondary)' }}>
                        {(b.durationMs / 1000).toFixed(1)}s •{' '}
                        {b.visualMode === 'h5-scene'
                          ? 'H5'
                          : b.visualMode === 'image-focus'
                            ? 'Ảnh'
                            : b.visualMode === 'title-card'
                              ? 'Mở đầu'
                              : '2D'}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Track 2: Voiceover Audio Waveform Strip */}
              <div className="flex items-center gap-1 h-6">
                {activeProject.beats.map((b) => {
                  const widthPct = (Math.max(1000, b.durationMs) / Math.max(1, totalDurationMs)) * 100;
                  return (
                    <div
                      key={`${b.id}_audio`}
                      style={{
                        width: `${widthPct}%`,
                        background: b.audioUrl ? 'var(--teal-soft)' : 'var(--bg-surface)',
                        borderColor: b.audioUrl ? 'var(--teal)' : 'var(--border-subtle)',
                      }}
                      className="h-full rounded border px-1.5 flex items-center justify-between overflow-hidden min-w-[24px]"
                    >
                      <span
                        className="inline-flex items-center gap-1 text-[9px] font-mono font-semibold truncate"
                        style={{ color: b.audioUrl ? 'var(--teal)' : 'var(--ink-muted)' }}
                      >
                        {b.audioUrl ? (
                          <>
                            <Music className="w-2.5 h-2.5 shrink-0" />
                            <span>MP3 Neural</span>
                          </>
                        ) : (
                          'Chưa lồng tiếng'
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Live Sweeping Red Playhead Needle */}
              <div
                className="pointer-events-none absolute top-0 bottom-0 w-0.5 z-10"
                style={{
                  left: `${playheadPct}%`,
                  background: '#DC2626',
                }}
              >
                <div
                  className="w-3 h-3 rounded-full -ml-[5px] -mt-1 border-2 border-white"
                  style={{ background: '#DC2626' }}
                />
              </div>
            </div>
            </div>
          </section>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: CHỐT HẬU KIỂM, LỒNG TIẾNG NEURAL 0Đ & XUẤT VIDEO MP4 1080P     */}
      {/* ===================================================================== */}
      {viewMode === 'editor' && activeTab === 3 && (
        <main className="flex-1 max-w-6xl w-full mx-auto p-3 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
          {/* Left: Pre-Export Hậu kiểm & Voice Settings */}
          <section
            className="lg:col-span-6 rounded-2xl border p-5 flex flex-col gap-4"
            style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--ink-primary)' }}>
                <ShieldCheck className="w-4 h-4" style={{ color: 'var(--teal)' }} />
                Kiểm duyệt, Giọng đọc & Thương hiệu
              </h2>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-xl border p-3" style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}>
                <div className="text-lg font-bold font-mono" style={{ color: 'var(--ink-primary)' }}>
                  {activeProject.beats.length}
                </div>
                <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                  Số cảnh
                </div>
              </div>
              <div className="rounded-xl border p-3" style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}>
                <div className="text-lg font-bold font-mono" style={{ color: 'var(--accent)' }}>
                  {formatClock(totalDurationMs)}
                </div>
                <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                  Tổng thời lượng
                </div>
              </div>
              <div className="rounded-xl border p-3" style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}>
                <div className="text-lg font-bold font-mono" style={{ color: 'var(--teal)' }}>
                  {synthesizedCount}/{activeProject.beats.length}
                </div>
                <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                  Cảnh có MP3
                </div>
              </div>
            </div>

            <label
              className="flex items-start gap-2.5 rounded-xl border p-3.5 text-xs cursor-pointer"
              style={{
                background: activeProject.reviewedByTeacher ? 'var(--teal-soft)' : 'var(--bg-elevated)',
                borderColor: activeProject.reviewedByTeacher ? 'var(--teal)' : 'var(--border-strong)',
              }}
            >
              <input
                type="checkbox"
                checked={activeProject.reviewedByTeacher}
                onChange={(e) =>
                  updateActiveProjectLocal((p) => ({
                    ...p,
                    reviewedByTeacher: e.target.checked,
                  }))
                }
                className="mt-0.5 accent-teal-700"
              />
              <div>
                <div className="font-bold" style={{ color: 'var(--ink-primary)' }}>
                  Xác nhận giáo viên đã hậu kiểm nội dung nói & hình ảnh
                </div>
                <div className="text-[11px] mt-0.5" style={{ color: 'var(--ink-secondary)' }}>
                  Đảm bảo đúng thuật ngữ chuyên môn trước khi xuất MP4 để tránh phải chỉnh sửa nhiều lần.
                </div>
              </div>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--ink-secondary)' }}>
                  Giọng đọc (Nam / Nữ)
                </label>
                <div className="flex items-center gap-1.5">
                  <select
                    value={activeProject.voiceId}
                    onChange={(e) =>
                      updateActiveProjectLocal((p) => ({
                        ...p,
                        voiceId: e.target.value as VoiceId,
                      }))
                    }
                    className="flex-1 rounded-xl border px-3 py-2 text-xs min-w-0"
                    style={{
                      background: 'var(--bg-elevated)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--ink-primary)',
                    }}
                  >
                    <optgroup label="Microsoft Edge Neural (Online · 0đ)">
                      {VOICE_OPTIONS.filter((v) => v.engine !== 'local-vieneu').map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.labelVi}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="VieNeu-TTS Cục bộ trên máy (48kHz · Offline 0đ)">
                      {VOICE_OPTIONS.filter((v) => v.engine === 'local-vieneu').map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.labelVi}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                  <button
                    type="button"
                    onClick={() => void handlePreviewVoice(activeProject.voiceId)}
                    disabled={previewingVoice}
                    className="rounded-xl border p-2 shrink-0"
                    style={{ borderColor: 'var(--teal)', color: 'var(--teal)', background: 'var(--teal-soft)' }}
                    title="Nghe thử giọng đọc (0 token)"
                  >
                    {previewingVoice ? <Loader2 className="w-4 h-4 animate-spin" /> : <Volume2 className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--ink-secondary)' }}>
                  Tốc độ đọc ({activeProject.speechRate.toFixed(2)}×)
                </label>
                <input
                  type="range"
                  min={0.8}
                  max={1.35}
                  step={0.05}
                  value={activeProject.speechRate}
                  onChange={(e) =>
                    updateActiveProjectLocal((p) => ({
                      ...p,
                      speechRate: Number(e.target.value),
                    }))
                  }
                  className="w-full mt-2 accent-teal-700"
                />
              </div>
            </div>

            {/* Brand Kit (Logo Khoa/Trường, Chữ ký Giảng viên) + BGM Auto-Ducking + Crossfade */}
            <div
              className="rounded-xl border p-3.5 flex flex-col gap-2.5"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold" style={{ color: 'var(--ink-primary)' }}>
                  Nhạc nền & Chuyển cảnh
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-semibold mb-1" style={{ color: 'var(--ink-muted)' }}>
                    Nhạc nền tự hạ tiếng khi đọc
                  </label>
                  <select
                    value={activeProject.bgmTrack ?? 'ambient-piano'}
                    onChange={(e) =>
                      updateActiveProjectLocal((p) => ({ ...p, bgmTrack: e.target.value as BgmTrackId }))
                    }
                    className="w-full rounded-lg border px-2 py-1.5 text-[11px]"
                    style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--ink-primary)' }}
                  >
                    <option value="none">Không nhạc nền (Chỉ giọng đọc)</option>
                    <option value="ambient-piano">Piano Học thuật nhẹ (-22dB)</option>
                    <option value="tech-pulse">Nhịp Công nghệ / Khoa học</option>
                    <option value="travel-acoustic">Cảm hứng Du lịch / Nghệ thuật</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-semibold mb-1" style={{ color: 'var(--ink-muted)' }}>
                    Chuyển cảnh giữa các Beat
                  </label>
                  <select
                    value={activeProject.transitionStyle ?? 'crossfade'}
                    onChange={(e) =>
                      updateActiveProjectLocal((p) => ({
                        ...p,
                        transitionStyle: e.target.value as TransitionStyle,
                      }))
                    }
                    className="w-full rounded-lg border px-2 py-1.5 text-[11px]"
                    style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--ink-primary)' }}
                  >
                    <option value="crossfade">Mờ chồng điện ảnh mượt (Crossfade)</option>
                    <option value="slide-fade">Trượt ngang êm ái (Slide &amp; Fade)</option>
                    <option value="zoom-fade">Phóng êm hiện đại (Cinema Zoom)</option>
                    <option value="cut">Chuyển trực tiếp tức thì (Hard Cut)</option>
                  </select>
                </div>
                <label
                  className="sm:col-span-2 flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer"
                  style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--ink-primary)' }}
                >
                  <span>Hiệu ứng âm thanh chuyển cảnh nhẹ (Whoosh SFX)</span>
                  <input
                    type="checkbox"
                    checked={activeProject.sfxEnabled !== false}
                    onChange={(e) =>
                      updateActiveProjectLocal((p) => ({
                        ...p,
                        sfxEnabled: e.target.checked,
                      }))
                    }
                    className="accent-teal-700"
                  />
                </label>
              </div>

              <div className="pt-2 border-t flex flex-col gap-2" style={{ borderColor: 'var(--border-subtle)' }}>
                <label className="flex items-center justify-between text-xs font-bold cursor-pointer" style={{ color: 'var(--ink-primary)' }}>
                  <span>Bộ Nhận diện Khoa / Trường (Logo & Chữ ký GV)</span>
                  <input
                    type="checkbox"
                    checked={Boolean(activeProject.brandKit?.enabled)}
                    onChange={(e) =>
                      updateActiveProjectLocal((p) => ({
                        ...p,
                        brandKit: { ...(p.brandKit ?? DEFAULT_BRAND_KIT), enabled: e.target.checked },
                      }))
                    }
                    className="accent-teal-700"
                  />
                </label>
                {activeProject.brandKit?.enabled && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={activeProject.brandKit.facultyName}
                      onChange={(e) =>
                        updateActiveProjectLocal((p) => ({
                          ...p,
                          brandKit: { ...(p.brandKit ?? DEFAULT_BRAND_KIT), enabled: true, facultyName: e.target.value },
                        }))
                      }
                      placeholder="Tên Khoa / Trường (VD: Khoa Kiến trúc)"
                      className="rounded-lg border px-2 py-1 text-[11px]"
                      style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--ink-primary)' }}
                    />
                    <input
                      type="text"
                      value={activeProject.brandKit.lecturerName}
                      onChange={(e) =>
                        updateActiveProjectLocal((p) => ({
                          ...p,
                          brandKit: { ...(p.brandKit ?? DEFAULT_BRAND_KIT), enabled: true, lecturerName: e.target.value },
                        }))
                      }
                      placeholder="Tên Giảng viên (VD: ThS. Nguyễn Văn A)"
                      className="rounded-lg border px-2 py-1 text-[11px]"
                      style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--ink-primary)' }}
                    />
                    <label
                      className="inline-flex items-center justify-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold cursor-pointer"
                      style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-strong)', color: 'var(--ink-primary)' }}
                    >
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          void handleUploadBrandLogo(e.target.files?.[0] ?? null);
                          e.target.value = '';
                        }}
                      />
                      {activeProject.brandKit.logoDataUrl ? (
                        <>
                          <Check className="w-3 h-3 shrink-0" />
                          <span>Đổi Logo PNG</span>
                        </>
                      ) : (
                        <>
                          <Upload className="w-3 h-3 shrink-0" />
                          <span>Tải Logo Trường/Khoa</span>
                        </>
                      )}
                    </label>
                    <select
                      value={activeProject.brandKit.logoPosition}
                      onChange={(e) =>
                        updateActiveProjectLocal((p) => ({
                          ...p,
                          brandKit: {
                            ...(p.brandKit ?? DEFAULT_BRAND_KIT),
                            enabled: true,
                            logoPosition: e.target.value as StudioBrandKit['logoPosition'],
                          },
                        }))
                      }
                      className="rounded-lg border px-2 py-1 text-[10px]"
                      style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--ink-primary)' }}
                    >
                      <option value="top-right">Góc trên–phải</option>
                      <option value="top-left">Góc trên–trái</option>
                    </select>
                  </div>
                )}
              </div>
            </div>

            <div
              className="rounded-xl border p-3.5 text-xs flex flex-col gap-2"
              style={{ background: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="font-bold flex items-center gap-1.5" style={{ color: 'var(--ink-primary)' }}>
                  <Coins className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                  Hóa đơn Token & Chi phí trọn bộ Video
                </div>
                <span
                  className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                  style={{ background: 'var(--teal-soft)', color: 'var(--teal)' }}
                >
                  Tối ưu Google API Pro
                </span>
              </div>

              {tokenSummary.totalTokens > 0 ? (
                <>
                  <div className="flex flex-wrap items-baseline justify-between gap-2 pt-1">
                    <div className="text-base font-extrabold font-mono" style={{ color: 'var(--accent)' }}>
                      {tokenSummary.costVnd.toLocaleString('vi-VN')} VNĐ
                      <span className="text-[11px] font-normal ml-1.5" style={{ color: 'var(--ink-muted)' }}>
                        (${tokenSummary.costUsd.toFixed(4)})
                      </span>
                    </div>
                    <div className="text-[11px] font-mono" style={{ color: 'var(--ink-secondary)' }}>
                      {tokenSummary.totalTokens.toLocaleString('vi-VN')} tokens ({tokenSummary.callCount} lượt AI)
                    </div>
                  </div>
                  <div
                    className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1.5 border-t text-[10.5px]"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
                  >
                    <div>
                      Kịch bản: <strong className="font-mono">{tokenSummary.storyboardVnd.toLocaleString('vi-VN')}đ</strong>
                    </div>
                    <div>
                      Vẽ H5: <strong className="font-mono">{tokenSummary.h5Vnd.toLocaleString('vi-VN')}đ</strong>
                    </div>
                    {tokenSummary.otherVnd > 0 ? (
                      <div>
                        Bổ trợ/VLM: <strong className="font-mono">{tokenSummary.otherVnd.toLocaleString('vi-VN')}đ</strong>
                      </div>
                    ) : (
                      <div>
                        Giọng đọc MP3: <strong className="font-mono" style={{ color: 'var(--teal)' }}>0đ</strong>
                      </div>
                    )}
                    <div>
                      Xuất MP4/LMS: <strong className="font-mono" style={{ color: 'var(--teal)' }}>0đ</strong>
                    </div>
                  </div>
                  {(tokenSummary.cachedInputTokens > 0 || tokenSummary.thinkingTokens > 0 || tokenSummary.inputTokens > 0) && (
                    <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono pt-0.5" style={{ color: 'var(--ink-muted)' }}>
                      <span>
                        Input: {tokenSummary.inputTokens.toLocaleString('vi-VN')} · Output: {tokenSummary.outputTokens.toLocaleString('vi-VN')}
                        {tokenSummary.thinkingTokens > 0
                          ? ` · Thinking: ${tokenSummary.thinkingTokens.toLocaleString('vi-VN')}`
                          : ''}
                      </span>
                      {tokenSummary.cachedInputTokens > 0 && (
                        <span
                          className="inline-flex items-center px-1.5 py-0.5 rounded font-bold"
                          style={{ background: 'var(--teal-soft)', color: 'var(--teal)' }}
                        >
                          Cache -75%: {Math.round((tokenSummary.cachedInputTokens / Math.max(1, tokenSummary.inputTokens)) * 100)}% input ({tokenSummary.cachedInputTokens.toLocaleString('vi-VN')} tok)
                        </span>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                  Dự án chưa phát sinh chi phí token AI (0 VNĐ — chế độ Demo hoặc mẫu cục bộ).
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => void handleSynthesizeAllAudio()}
              disabled={synthesizing || exportingMp4}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border py-3 px-4 text-xs font-bold"
              style={{
                background: 'var(--teal-soft)',
                borderColor: 'var(--teal)',
                color: 'var(--teal)',
              }}
            >
              {synthesizing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
              Tạo & đồng bộ giọng đọc cho toàn bộ cảnh
            </button>
          </section>

          {/* Right: MP4 Export & Live Rendered Video Verification */}
          <section
            className="lg:col-span-6 rounded-2xl border p-5 flex flex-col gap-4"
            style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <h2 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--ink-primary)' }}>
              <Film className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              Xuất Video Thành phẩm MP4 1080p (FFmpeg H.264 + AAC)
            </h2>

            <div className="rounded-xl border p-3.5 text-xs flex flex-wrap items-center justify-between gap-2" style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}>
              <div>
                <div className="font-bold" style={{ color: 'var(--ink-primary)' }}>
                  Playwright Chromium + FFmpeg: {activeProject.aspectRatio === '9:16' ? '1080 × 1920' : '1920 × 1080'} @ {exportFps}fps
                </div>
                <div className="text-[11px] mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                  Render từng frame H5/SVG/Ảnh phía server (0 rớt khung hình) + ghép thẳng MP3 gốc (H.264 + AAC)
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-lg border p-0.5" style={{ borderColor: 'var(--border-strong)', background: 'var(--bg-surface)' }}>
                  {([24, 30] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setExportFps(f)}
                      className="px-2 py-0.5 rounded text-[11px] font-bold"
                      style={{
                        background: exportFps === f ? 'var(--accent)' : 'transparent',
                        color: exportFps === f ? '#FFFFFF' : 'var(--ink-secondary)',
                      }}
                    >
                      {f} fps
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab(2)}
                  className="text-xs font-semibold underline"
                  style={{ color: 'var(--accent)' }}
                >
                  Sửa cảnh
                </button>
              </div>
            </div>

            {exportProgress && (
              <div className="rounded-xl border p-3.5" style={{ background: 'var(--bg-subtle)', borderColor: 'var(--border-strong)' }}>
                <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                  <span>{exportProgress.label}</span>
                  <span className="font-mono">{exportProgress.pct}%</span>
                </div>
                <div className="w-full h-2.5 rounded-full overflow-hidden" style={{ background: 'var(--border-subtle)' }}>
                  <div
                    className="h-full transition-all"
                    style={{ width: `${exportProgress.pct}%`, background: 'var(--teal)' }}
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => void handleExportMp4()}
                disabled={exportingMp4 || synthesizing || generating || generatingH5}
                className="inline-flex items-center justify-center gap-2 rounded-xl py-3 px-4 text-xs font-bold text-white disabled:opacity-50"
                style={{ background: 'var(--accent)' }}
              >
                {exportingMp4 ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                Bước 3.2 — Xuất Video .MP4 1080p
              </button>

              <button
                type="button"
                onClick={() => void handleExportLmsHtml()}
                disabled={exportingLmsHtml || synthesizing || generating || generatingH5}
                className="inline-flex items-center justify-center gap-2 rounded-xl py-3 px-4 text-xs font-bold text-white disabled:opacity-50"
                style={{ background: 'var(--teal)' }}
                title="Đóng gói thành 1 file .html duy nhất (~1MB, chạy offline như MP4, có nút Play/Tua, giọng đọc MP3, Mục lục & đổi 16:9 ↔ 9:16 — nhúng thẳng Moodle/Canvas/LMS)"
              >
                {exportingLmsHtml ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Code2 className="w-4 h-4" />
                )}
                Xuất HTML5 LMS (Siêu nhẹ • Như MP4)
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleDownloadSrt}
                className="inline-flex items-center justify-center gap-2 rounded-xl border py-2 px-4 text-[11px] font-bold"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--ink-primary)' }}
              >
                <Subtitles className="w-3.5 h-3.5" /> Tải Phụ đề rời (.SRT)
              </button>
              <button
                type="button"
                onClick={() => void handleExportPdf()}
                disabled={exportingPdf}
                className="inline-flex items-center justify-center gap-2 rounded-xl border py-2 px-4 text-[11px] font-bold"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--ink-primary)' }}
                title="Chụp toàn bộ các cảnh bài giảng thành bộ Slide thuyết trình PDF sắc nét"
              >
                {exportingPdf ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileText className="w-3.5 h-3.5" />}
                Xuất Slide thuyết trình (.PDF)
              </button>
            </div>

            {/* 1-Click Website Embed & Public API Quick Box */}
            {activeProject && (
              <div
                className="rounded-xl border p-3 space-y-2"
                style={{
                  borderColor: 'var(--border-subtle)',
                  background: 'var(--bg-surface)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] font-bold flex items-center gap-1.5" style={{ color: 'var(--ink-primary)' }}>
                    <Code2 className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                    Nhúng trực tiếp vào Website / LMS khác
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3100';
                        const ratio = activeProject.aspectRatio === '9:16' ? '9:16' : '16:9';
                        const cssAspect = ratio === '9:16' ? '9/16' : '16/9';
                        const embedUrl = `${origin}/embed/${activeProject.id}?ratio=${ratio}&sub=${activeProject.subtitleMode || 'vi'}`;
                        const snippet = `<iframe src="${embedUrl}" title="${activeProject.title.replace(/"/g, '')}" style="width:100%;aspect-ratio:${cssAspect};border:0;border-radius:14px;overflow:hidden;" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
                        void navigator.clipboard?.writeText(snippet);
                        setBanner({
                          kind: 'success',
                          text: 'Đã sao chép mã nhúng <iframe>! Bạn chỉ cần dán trực tiếp vào mã HTML/LMS của website khác.',
                        });
                      }}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold text-white"
                      style={{ background: 'var(--accent)' }}
                    >
                      <Copy className="w-3 h-3" /> Copy &lt;iframe&gt;
                    </button>
                    <a
                      href={`/embed/${activeProject.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold"
                      style={{ borderColor: 'var(--border-strong)', color: 'var(--ink-primary)' }}
                    >
                      <ExternalLink className="w-3 h-3" /> Xem Embed
                    </a>
                    <a
                      href="/api-docs"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold"
                      style={{ borderColor: 'var(--border-strong)', color: 'var(--ink-secondary)' }}
                    >
                      API Docs
                    </a>
                  </div>
                </div>
                <div
                  className="text-[10.5px] font-mono truncate px-2.5 py-1.5 rounded-lg border"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-secondary)',
                    background: 'var(--bg-canvas)',
                  }}
                >
                  {`/embed/${activeProject.id}?ratio=${activeProject.aspectRatio}&sub=${activeProject.subtitleMode || 'vi'}`}
                </div>
              </div>
            )}

            {/* Embedded Real Rendered MP4 Preview Player */}
            <div
              className="flex-1 rounded-xl border p-3 flex flex-col items-center justify-center min-h-[260px]"
              style={{ background: 'var(--stage-bg)', borderColor: 'var(--border-subtle)' }}
            >
              {exportedMp4Url ? (
                <div className="w-full flex flex-col items-center gap-2">
                  <video
                    src={exportedMp4Url}
                    controls
                    className="rounded-lg max-h-[340px] max-w-full"
                  />
                  <div className="text-[11px] font-mono text-slate-300">
                    File MP4 thật vừa xuất ({exportedMp4SizeMb} MB) — Xem kiểm tra âm thanh & phụ đề trực tiếp tại đây
                  </div>
                </div>
              ) : (
                <div className="text-center text-xs text-slate-400 px-6">
                  <Film className="w-8 h-8 mx-auto mb-2 opacity-60" />
                  Bấm <strong>Xuất Video .MP4 1080p</strong> để hệ thống ghi hình + ghép âm thanh bằng FFmpeg và phát kiểm tra ngay tại khung này.
                </div>
              )}
            </div>
          </section>
        </main>
      )}

      {/* API Cloud & Localhost Settings Modal */}
      <ApiSettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onSaved={(next) => {
          if (!next || !next.providerId) return;
          setSettings(next);
          setBanner({
            kind: 'success',
            text: `Đã lưu cấu hình AI: ${next.providerId} (${next.model}).`,
          });
        }}
      />
    </div>
  );
}
