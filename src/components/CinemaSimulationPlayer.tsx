'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Share2,
  ShieldCheck,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sun,
  Volume2,
  VolumeX,
  X,
  Check,
  Languages,
  Target,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import {
  buildSimulationChallenges,
  evaluateLiveChallenge,
  type SimulationChallenge,
} from '@/core/simulation-challenges';
import { resolveChannelDna } from '@/core/channel-dna';
import {
  advanceSmoothAudioClock,
  applyThemeToH5Html,
  BEAT_BREATHING_PAUSE_MS,
  beatSubtitleEntries,
  computeSimulationPhaseStarts,
  getTotalDurationMs,
  resolveEffectiveVideoTheme,
  resolveSimulationGlobalFrac,
  SIMULATION_SURFACE_OPTIONS,
  simulationSurfaceToThemeId,
  themeIdToSimulationSurface,
  type AspectRatio,
  type LectureVideoProject,
  type SimulationSurfaceId,
  type SubtitleLanguageMode,
} from '@/core/video-dsl';

interface SimTelemetryItem {
  label: string;
  value: string;
}

interface SimVariant {
  name: string;
  label: string;
  defaults?: Record<string, number | string | boolean>;
}

interface SimControl {
  id: string;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  defaultValue: number;
}

export interface CinemaSimulationPlayerProps {
  project: LectureVideoProject;
  initialSub?: SubtitleLanguageMode | 'off';
  startBeatIndex?: number;
}

function shortStepTab(title: string, idx: number): string {
  const cleaned = String(title || '')
    .replace(/^\s*(?:mốc|bước|phần|cảnh)?\s*\d+\s*[.:–—-]\s*/i, '')
    .trim();
  if (!cleaned) return `Mốc ${idx + 1}`;
  if (cleaned.length <= 26) return cleaned;
  const cut = cleaned.slice(0, 25);
  const sp = cut.lastIndexOf(' ');
  return (sp > 10 ? cut.slice(0, sp) : cut).trim() + '…';
}

function formatCtrlVal(ctrl: SimControl, val: unknown): string {
  const n = Number(val);
  if (!Number.isFinite(n)) return '';
  const stepStr = String(ctrl.step || 1);
  const decimals = stepStr.includes('.') ? stepStr.split('.')[1].length : 0;
  const formatted =
    decimals > 0
      ? n.toFixed(Math.min(decimals, 2)).replace(/\.0+$/, '').replace(/(\.\d*[1-9])0+$/, '$1')
      : String(Math.round(n));
  return ctrl.unit ? `${formatted}${ctrl.unit}` : formatted;
}

function postParentEvent(type: string, detail: Record<string, unknown>) {
  if (typeof window === 'undefined' || window.parent === window) return;
  try {
    window.parent.postMessage({ source: 'alv-embed', type, ...detail }, '*');
  } catch {
    // cross-origin safe
  }
}

export default function CinemaSimulationPlayer({
  project,
  initialSub,
  startBeatIndex = 0,
}: CinemaSimulationPlayerProps) {
  const beats = useMemo(() => project.beats ?? [], [project.beats]);
  const totalDurationMs = useMemo(() => Math.max(1000, getTotalDurationMs(beats)), [beats]);
  const effectiveTheme = useMemo(
    () => resolveEffectiveVideoTheme(project.themeId, project.brandPaletteId, project.artStyleId),
    [project.themeId, project.brandPaletteId, project.artStyleId],
  );

  const beatStarts = useMemo(() => {
    const arr: number[] = [];
    let acc = 0;
    for (const b of beats) {
      arr.push(acc);
      acc += Math.max(1000, b.durationMs || 5000);
    }
    return arr;
  }, [beats]);

  const simPhaseStarts = useMemo(() => computeSimulationPhaseStarts(beats), [beats]);
  const is3dStage = useMemo(
    () => /\b(?:Cad3DViz|Cyber3DViz|ThreeViz)\s*\./.test(project.sharedStageHtml || ''),
    [project.sharedStageHtml],
  );

  const clampedStartIdx = Math.max(0, Math.min(Math.max(0, beats.length - 1), startBeatIndex));
  type StudioSurface = SimulationSurfaceId;
  const [studioSurface, setStudioSurface] = useState<StudioSurface>(() =>
    themeIdToSimulationSurface(project.themeId),
  );
  useEffect(() => {
    setStudioSurface(themeIdToSimulationSurface(project.themeId));
  }, [project.id, project.themeId]);
  const [backdropMenuOpen, setBackdropMenuOpen] = useState(false);
  const cinemaTheme: 'light' | 'dark' = studioSurface === 'dark' || studioSurface === 'navy' ? 'dark' : 'light';
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentMs, setCurrentMs] = useState(() => beatStarts[clampedStartIdx] ?? 0);
  const [muted, setMuted] = useState(false);
  const [subMode, setSubMode] = useState<SubtitleLanguageMode | 'off'>(
    initialSub ?? project.subtitleMode ?? 'vi',
  );
  const [captionsCollapsed, setCaptionsCollapsed] = useState(false);
  const [controlsOpen, setControlsOpen] = useState(false);
  const [tryOpen, setTryOpen] = useState(false);
  const [tryIndex, setTryIndex] = useState(0);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [customChallenges, setCustomChallenges] = useState<SimulationChallenge[]>([]);
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);

  // Live metadata received from Cad3DViz v1.3.0 bridge inside the iframe
  const [telemetry, setTelemetry] = useState<SimTelemetryItem[]>([]);
  const [variants, setVariants] = useState<SimVariant[]>([]);
  const [activeVariant, setActiveVariant] = useState<string>('default');
  const [controls, setControls] = useState<SimControl[]>([]);
  const [params, setParams] = useState<Record<string, number | string | boolean>>({});

  const rootRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const currentAudioBeatRef = useRef<number>(-1);
  const playingRef = useRef(false);
  const currentMsRef = useRef(currentMs);
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef(0);
  const shareTimerRef = useRef<number | null>(null);

  const [clientOrigin, setClientOrigin] = useState('');
  useEffect(() => {
    setClientOrigin(window.location.origin);
  }, []);

  const stageSrcDoc = useMemo(() => {
    if (!project.sharedStageHtml || !clientOrigin) return '';
    const contentHint = beats.map((b) => b.title).join(' ');
    const dnaId = resolveChannelDna(project.domain, project.title, contentHint).id;
    const normalizedThemeId = simulationSurfaceToThemeId(themeIdToSimulationSurface(project.themeId));
    return applyThemeToH5Html(project.sharedStageHtml, normalizedThemeId, {
      narration: beats.map((b) => b.narration).join(' '),
      beatDurationMs: totalDurationMs,
      gsapUrl: `${clientOrigin}/vendor/gsap.min.js`,
      mathVendorBaseUrl: `${clientOrigin}/vendor`,
      aspectRatio: (project.aspectRatio || '16:9') as AspectRatio,
      subtitleBottomPct: project.subtitleBottomPct ?? 3,
      brandPaletteId: project.brandPaletteId,
      channelDnaId: dnaId,
      artStyleId: project.artStyleId,
      simPhaseStarts,
      cinemaShell: true,
    });
  }, [
    project.sharedStageHtml,
    project.themeId,
    project.domain,
    project.title,
    project.aspectRatio,
    project.subtitleBottomPct,
    project.brandPaletteId,
    project.artStyleId,
    beats,
    totalDurationMs,
    clientOrigin,
    simPhaseStarts,
  ]);

  const resolvePos = useCallback(
    (ms: number) => {
      const clamped = Math.max(0, Math.min(totalDurationMs, ms));
      let idx = 0;
      for (let i = 0; i < beats.length; i++) {
        if (clamped >= beatStarts[i]) idx = i;
      }
      const dur = Math.max(1000, beats[idx]?.durationMs || 5000);
      const localMs = Math.max(0, clamped - (beatStarts[idx] ?? 0));
      const localFrac = Math.min(1, localMs / dur);
      return { beatIndex: idx, localMs, dur, localFrac, clamped };
    },
    [beats, beatStarts, totalDurationMs],
  );

  const postToIframe = useCallback((msg: Record<string, unknown>) => {
    try {
      iframeRef.current?.contentWindow?.postMessage(msg, '*');
    } catch {
      // ignore
    }
  }, []);

  const seekIframe = useCallback(
    (ms: number) => {
      const r = resolvePos(ms);
      const frac = resolveSimulationGlobalFrac(beats, r.beatIndex, r.localFrac);
      const win = iframeRef.current?.contentWindow as
        | (Window & { __seek?: (p: number) => void })
        | null
        | undefined;
      if (!win) return;
      try {
        if (typeof win.__seek === 'function') {
          win.__seek(frac);
          return;
        }
      } catch {
        // opaque sandbox fallback
      }
      postToIframe({ type: 'seek', progress: frac });
    },
    [beats, postToIframe, resolvePos],
  );

  const stopAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current = null;
    }
    currentAudioBeatRef.current = -1;
  }, []);

  const syncBeatAudio = useCallback(
    (beatIndex: number, localMs: number, shouldPlay: boolean) => {
      const beat = beats[beatIndex];
      if (!beat?.audioUrl || !shouldPlay) {
        stopAudio();
        return;
      }
      if (currentAudioBeatRef.current === beatIndex && audioRef.current) {
        audioRef.current.muted = muted;
        const targetSec = Math.max(0, localMs / 1000);
        if (Math.abs((audioRef.current.currentTime || 0) - targetSec) > 0.35) {
          try {
            audioRef.current.currentTime = targetSec;
          } catch {
            // ignore
          }
        }
        if (audioRef.current.paused) void audioRef.current.play().catch(() => {});
        return;
      }
      stopAudio();
      const audio = new Audio(beat.audioUrl);
      audio.muted = muted;
      audioRef.current = audio;
      currentAudioBeatRef.current = beatIndex;
      const startSec = Math.max(0, localMs / 1000);
      if (startSec > 0.05) {
        audio.addEventListener(
          'loadedmetadata',
          () => {
            try {
              audio.currentTime = Math.min(startSec, Math.max(0, (audio.duration || startSec) - 0.05));
            } catch {
              // ignore
            }
          },
          { once: true },
        );
      }
      void audio.play().catch(() => {});
    },
    [beats, muted, stopAudio],
  );

  useEffect(() => {
    if (audioRef.current) audioRef.current.muted = muted;
  }, [muted]);

  // Listen to bridge messages from Cad3DViz inside the iframe
  useEffect(() => {
    const onMsg = (ev: MessageEvent) => {
      if (!iframeRef.current || ev.source !== iframeRef.current.contentWindow) return;
      const m = ev.data;
      if (!m || typeof m !== 'object') return;
      if (m.type === 'sim:meta') {
        if (Array.isArray(m.variants)) setVariants(m.variants);
        if (typeof m.activeVariant === 'string') setActiveVariant(m.activeVariant);
        if (Array.isArray(m.controls)) setControls(m.controls);
        if (m.params && typeof m.params === 'object') setParams({ ...m.params });
        if (Array.isArray(m.challenges)) setCustomChallenges(m.challenges as SimulationChallenge[]);
      } else if (m.type === 'sim:telemetry' && Array.isArray(m.items)) {
        setTelemetry(m.items);
      } else if (m.type === 'sim:keydown' && (typeof m.key === 'string' || typeof m.code === 'string')) {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: String(m.key || ''), code: String(m.code || '') }));
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, []);

  const handleIframeLoad = useCallback(() => {
    postToIframe({ type: 'sim:setTheme', theme: studioSurface });
    postToIframe({ type: 'sim:requestMeta' });
    // Land cleanly on the active step's hero frame (slightly into phase so transitions settle!)
    const r = resolvePos(currentMsRef.current);
    const previewMs =
      !playingRef.current && r.beatIndex === 0 && r.localMs < 200
        ? Math.min(beatStarts[0] + Math.round(r.dur * 0.2), totalDurationMs)
        : currentMsRef.current;
    seekIframe(previewMs);
  }, [beatStarts, postToIframe, resolvePos, seekIframe, studioSurface, totalDurationMs]);

  const stopPlayback = useCallback(() => {
    playingRef.current = false;
    setIsPlaying(false);
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    stopAudio();
    postParentEvent('pause', { currentMs: Math.round(currentMsRef.current) });
  }, [stopAudio]);

  const tick = useCallback(
    (ts: number) => {
      if (!playingRef.current) return;
      const dtMs = lastTsRef.current ? Math.min(80, Math.max(0, ts - lastTsRef.current)) : 16;
      lastTsRef.current = ts;

      const curRes = resolvePos(currentMsRef.current);
      const curBeat = beats[curRes.beatIndex];
      const audio = audioRef.current;
      let nextMs: number;
      if (
        audio &&
        currentAudioBeatRef.current === curRes.beatIndex &&
        !audio.paused &&
        Number.isFinite(audio.currentTime)
      ) {
        const beatStartMs = beatStarts[curRes.beatIndex] ?? 0;
        const audioMs = beatStartMs + audio.currentTime * 1000;
        const beatEndMs = beatStartMs + curRes.dur;
        nextMs = advanceSmoothAudioClock({
          prevMs: currentMsRef.current,
          dtMs,
          audioMs,
          beatStartMs,
          beatEndMs,
        });
        if (audio.ended && curRes.beatIndex < beats.length - 1) {
          nextMs = Math.max(nextMs, beatEndMs - BEAT_BREATHING_PAUSE_MS + dtMs);
        }
      } else {
        nextMs = currentMsRef.current + dtMs;
      }

      if (nextMs >= totalDurationMs) {
        currentMsRef.current = totalDurationMs;
        setCurrentMs(totalDurationMs);
        seekIframe(totalDurationMs);
        stopPlayback();
        postParentEvent('ended', { totalDurationMs });
        return;
      }

      currentMsRef.current = nextMs;
      setCurrentMs(nextMs);
      seekIframe(nextMs);

      const nextRes = resolvePos(nextMs);
      if (nextRes.beatIndex !== curRes.beatIndex) {
        syncBeatAudio(nextRes.beatIndex, nextRes.localMs, true);
        postParentEvent('sceneChange', { beatIndex: nextRes.beatIndex, title: beats[nextRes.beatIndex]?.title });
      } else if (!audio && curBeat?.audioUrl) {
        syncBeatAudio(nextRes.beatIndex, nextRes.localMs, true);
      }

      rafRef.current = requestAnimationFrame(tick);
    },
    [beatStarts, beats, resolvePos, seekIframe, stopPlayback, syncBeatAudio, totalDurationMs],
  );

  const startPlayback = useCallback(() => {
    if (beats.length === 0) return;
    if (currentMsRef.current >= totalDurationMs - 120) {
      currentMsRef.current = 0;
      setCurrentMs(0);
    }
    playingRef.current = true;
    setIsPlaying(true);
    lastTsRef.current = 0;
    const r = resolvePos(currentMsRef.current);
    syncBeatAudio(r.beatIndex, r.localMs, true);
    seekIframe(currentMsRef.current);
    rafRef.current = requestAnimationFrame(tick);
    postParentEvent('play', { currentMs: Math.round(currentMsRef.current) });
  }, [beats.length, resolvePos, seekIframe, syncBeatAudio, tick, totalDurationMs]);

  const togglePlay = useCallback(() => {
    if (playingRef.current) stopPlayback();
    else startPlayback();
  }, [startPlayback, stopPlayback]);

  const jumpToStep = useCallback(
    (stepIdx: number) => {
      if (beats.length === 0) return;
      const clamped = Math.max(0, Math.min(beats.length - 1, stepIdx));
      const targetMs = beatStarts[clamped] ?? 0;
      const dur = Math.max(1000, beats[clamped]?.durationMs || 5000);
      // Seek slightly past phase start (+280ms) when paused so camera & focus settle cleanly on this step
      const effectiveMs = playingRef.current ? targetMs : targetMs + Math.min(400, Math.round(dur * 0.16));
      currentMsRef.current = effectiveMs;
      setCurrentMs(effectiveMs);
      seekIframe(effectiveMs);
      if (playingRef.current) {
        syncBeatAudio(clamped, 0, true);
      } else {
        stopAudio();
      }
      postParentEvent('sceneChange', { beatIndex: clamped, title: beats[clamped]?.title });
    },
    [beatStarts, beats, seekIframe, stopAudio, syncBeatAudio],
  );

  const persistSurfaceToDb = useCallback(
    (next: StudioSurface) => {
      if (!project.id || typeof window === 'undefined') return;
      const nextThemeId = simulationSurfaceToThemeId(next);
      void fetch('/api/projects', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: project.id,
          patch: { themeId: nextThemeId, appearanceMode: 'manual' },
        }),
      }).catch(() => {
        // Public embed viewers without studio session silently switch locally without error
      });
    },
    [project.id],
  );

  const handleSelectSurface = useCallback(
    (next: StudioSurface) => {
      setStudioSurface(next);
      setBackdropMenuOpen(false);
      postToIframe({ type: 'sim:setTheme', theme: next });
      persistSurfaceToDb(next);
    },
    [persistSurfaceToDb, postToIframe],
  );

  const handleToggleTheme = useCallback(() => {
    setStudioSurface((prev) => {
      const next: StudioSurface = prev === 'dark' || prev === 'navy' ? 'white' : 'dark';
      postToIframe({ type: 'sim:setTheme', theme: next });
      persistSurfaceToDb(next);
      return next;
    });
  }, [persistSurfaceToDb, postToIframe]);

  const handleResetCamera = useCallback(() => {
    postToIframe({ type: 'sim:resetCamera' });
  }, [postToIframe]);

  const handleSelectVariant = useCallback(
    (variantName: string) => {
      const found = variants.find((v) => v.name === variantName);
      setActiveVariant(variantName);
      if (found?.defaults) {
        setParams((prev) => ({ ...prev, ...found.defaults }));
      }
      postToIframe({ type: 'sim:setVariant', variant: variantName });
    },
    [postToIframe, variants],
  );

  const handleParamChange = useCallback(
    (id: string, value: number) => {
      setParams((prev) => ({ ...prev, [id]: value }));
      postToIframe({ type: 'sim:setParam', id, value });
    },
    [postToIframe],
  );

  const toggleFullscreen = useCallback(() => {
    const el = rootRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => {});
    } else {
      void el.requestFullscreen?.().catch(() => {});
    }
  }, []);

  const handleShare = useCallback(() => {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    if (!url) return;
    void navigator.clipboard?.writeText(url).catch(() => {});
    setShareCopied(true);
    if (shareTimerRef.current) window.clearTimeout(shareTimerRef.current);
    shareTimerRef.current = window.setTimeout(() => setShareCopied(false), 2000);
  }, []);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      document.removeEventListener('fullscreenchange', onFs);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (shareTimerRef.current) window.clearTimeout(shareTimerRef.current);
      stopAudio();
    };
  }, [stopAudio]);

  // Classroom presenter keyboard shortcuts
  const activePos = resolvePos(currentMs);
  const activeBeat = beats[activePos.beatIndex];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        jumpToStep(activePos.beatIndex + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        jumpToStep(activePos.beatIndex - 1);
      } else if (e.key >= '1' && e.key <= '9') {
        const idx = Number(e.key) - 1;
        if (idx < beats.length) {
          e.preventDefault();
          jumpToStep(idx);
        }
      } else if (e.key === 'c' || e.key === 'C') {
        setCaptionsCollapsed((v) => !v);
      } else if (e.key === 't' || e.key === 'T') {
        handleToggleTheme();
      } else if (e.key === 'r' || e.key === 'R') {
        handleResetCamera();
      } else if (e.key === 'f' || e.key === 'F') {
        toggleFullscreen();
      } else if (e.key === 'n' || e.key === 'N') {
        setTryOpen((v) => !v);
      } else if (e.key === 'u' || e.key === 'U') {
        if (controls.length > 0) setControlsOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setEvidenceOpen(false);
        setControlsOpen(false);
        setTryOpen(false);
        setLangMenuOpen(false);
        setBackdropMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activePos.beatIndex, beats.length, controls.length, handleResetCamera, handleToggleTheme, jumpToStep, toggleFullscreen, togglePlay]);

  // Resolve current subtitle text (supports VI / EN / ZH / JA / Bilingual cleanly)
  const activeSubtitle = useMemo(() => {
    if (!activeBeat || subMode === 'off') return { primary: '', secondary: '' };
    if (!isPlaying) {
      if (subMode === 'en' && activeBeat.narrationEn) return { primary: activeBeat.narrationEn, secondary: '' };
      if (subMode === 'zh' && activeBeat.narrationZh) return { primary: activeBeat.narrationZh, secondary: '' };
      if (subMode === 'ja' && activeBeat.narrationJa) return { primary: activeBeat.narrationJa, secondary: '' };
      if (subMode === 'bilingual') return { primary: activeBeat.narration, secondary: activeBeat.narrationEn || '' };
      if (subMode === 'bilingual-zh') return { primary: activeBeat.narration, secondary: activeBeat.narrationZh || '' };
      if (subMode === 'bilingual-ja') return { primary: activeBeat.narration, secondary: activeBeat.narrationJa || '' };
      return { primary: activeBeat.narration, secondary: '' };
    }
    const entries = beatSubtitleEntries(activeBeat, 0, activePos.dur, subMode, 16);
    const hit =
      entries.find((c) => activePos.localMs >= c.startMs && activePos.localMs <= c.endMs) ||
      entries[entries.length - 1];
    const lines = String(hit?.text || activeBeat.narration || '').split('\n');
    return {
      primary: lines[0] || activeBeat.narration,
      secondary: lines.slice(1).join(' ').trim(),
    };
  }, [activeBeat, activePos.dur, activePos.localMs, isPlaying, subMode]);

  const availableLangOptions = useMemo(() => {
    const hasEn = beats.some((b) => Boolean(b.narrationEn?.trim()));
    const hasZh = beats.some((b) => Boolean(b.narrationZh?.trim()));
    const hasJa = beats.some((b) => Boolean(b.narrationJa?.trim()));
    const opts: Array<{ id: SubtitleLanguageMode; label: string }> = [{ id: 'vi', label: 'Tiếng Việt' }];
    if (hasEn) {
      opts.push({ id: 'en', label: 'English' }, { id: 'bilingual', label: 'Song ngữ VI + EN' });
    }
    if (hasZh) {
      opts.push({ id: 'zh', label: '中文' }, { id: 'bilingual-zh', label: 'Song ngữ VI + ZH' });
    }
    if (hasJa) {
      opts.push({ id: 'ja', label: '日本語' }, { id: 'bilingual-ja', label: 'Song ngữ VI + JA' });
    }
    return opts;
  }, [beats]);

  const isDark = cinemaTheme === 'dark';
  const stepPct = Math.max(0, Math.min(100, activePos.localFrac * 100));
  const hasSourceDocs = (project.assets || []).some((a) => Boolean(a.extractedText && a.extractedText.trim().length > 20));

  const challenges = useMemo(
    () =>
      buildSimulationChallenges({
        project,
        controls,
        variants,
        activeVariant: variants[0]?.name || 'default',
        customChallenges,
      }),
    [project, controls, variants, customChallenges],
  );

  const safeTryIndex = challenges.length > 0 ? Math.min(tryIndex, challenges.length - 1) : 0;
  const activeChallenge = challenges[safeTryIndex] || null;

  // Live completion tracking reading straight from simModel() params/variants + quiz answers
  const challengeStatuses = useMemo(() => {
    const map: Record<string, { passed: boolean; statusText: string; answered?: boolean }> = {};
    for (const ch of challenges) {
      if (ch.kind === 'quiz') {
        const picked = quizAnswers[ch.id];
        const answered = typeof picked === 'number';
        const passed = answered && picked === ch.correctIndex;
        map[ch.id] = {
          passed,
          answered,
          statusText: !answered
            ? 'Chọn 1 đáp án đúng nhất'
            : passed
              ? 'Chính xác!'
              : 'Chưa đúng — xem giải thích bên dưới',
        };
      } else {
        map[ch.id] = evaluateLiveChallenge(ch, { params, activeVariant });
      }
    }
    return map;
  }, [activeVariant, challenges, params, quizAnswers]);

  const completedChallengeCount = useMemo(
    () => challenges.filter((c) => challengeStatuses[c.id]?.passed).length,
    [challenges, challengeStatuses],
  );

  useEffect(() => {
    if (tryOpen && activeChallenge?.kind === 'tune' && controls.length > 0) {
      setControlsOpen(true);
    }
  }, [tryOpen, activeChallenge?.kind, controls.length]);

  return (
    <div
      ref={rootRef}
      className="cs-root"
      data-theme={cinemaTheme}
      data-surface={studioSurface}
      data-controls-open={String(controlsOpen && controls.length > 0)}
    >
      <style>{`
        .cs-root {
          --cs-bg: radial-gradient(ellipse 88% 82% at 50% 45%, #ffffff 0%, #f8fafc 60%, #eef2f6 100%);
          --cs-ink: #0f172a;
          --cs-ink-2: #475569;
          --cs-ink-3: #64748b;
          --cs-hair: rgba(15, 23, 42, 0.11);
          --cs-hair-strong: rgba(15, 23, 42, 0.22);
          --cs-glass: rgba(255, 255, 255, 0.84);
          --cs-glass-strong: rgba(255, 255, 255, 0.94);
          --cs-glass-hover: rgba(15, 23, 42, 0.06);
          --cs-pill-active: #0f172a;
          --cs-pill-active-ink: #ffffff;
          --cs-accent: #d95a2b;
          --cs-shadow: 0 2px 10px rgba(15, 23, 42, 0.05), 0 12px 32px -14px rgba(15, 23, 42, 0.14);
          position: fixed;
          inset: 0;
          width: 100vw;
          height: 100vh;
          overflow: hidden;
          background: var(--cs-bg);
          color: var(--cs-ink);
          font-family: "Be Vietnam Pro", "Inter", system-ui, -apple-system, sans-serif;
          user-select: none;
        }
        .cs-root[data-surface="cream"] {
          --cs-bg: radial-gradient(ellipse 88% 82% at 50% 45%, #faf9f5 0%, #f6f5f0 58%, #ecebe4 100%);
          --cs-glass: rgba(248, 247, 242, 0.8);
          --cs-glass-strong: rgba(252, 251, 248, 0.92);
        }
        .cs-root[data-theme="dark"] {
          --cs-bg: radial-gradient(ellipse 88% 82% at 50% 45%, #191d24 0%, #111317 58%, #0b0d10 100%);
          --cs-ink: #f2f2ef;
          --cs-ink-2: #a0a4ad;
          --cs-ink-3: #6e737e;
          --cs-hair: rgba(242, 242, 239, 0.13);
          --cs-hair-strong: rgba(242, 242, 239, 0.26);
          --cs-glass: rgba(20, 23, 29, 0.74);
          --cs-glass-strong: rgba(24, 28, 35, 0.9);
          --cs-glass-hover: rgba(242, 242, 239, 0.09);
          --cs-pill-active: #f2f2ef;
          --cs-pill-active-ink: #111317;
          --cs-accent: #f06d42;
          --cs-shadow: 0 2px 12px rgba(0, 0, 0, 0.34), 0 16px 40px -14px rgba(0, 0, 0, 0.62);
        }
        .cs-root[data-surface="navy"] {
          --cs-bg: radial-gradient(ellipse 88% 82% at 50% 45%, #132038 0%, #0b1222 60%, #070c17 100%);
          --cs-glass: rgba(15, 23, 42, 0.76);
          --cs-glass-strong: rgba(15, 23, 42, 0.92);
        }
        .cs-stage-frame {
          position: fixed;
          inset: 0;
          width: 100vw;
          height: 100vh;
          border: 0;
          background: transparent;
          z-index: 1;
        }
        .cs-top {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          z-index: 20;
          display: grid;
          grid-template-columns: minmax(190px, 1fr) auto minmax(190px, 1fr);
          align-items: start;
          gap: 14px;
          padding: 16px 22px 0;
          pointer-events: none;
        }
        .cs-brand {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          min-width: 0;
          pointer-events: none;
        }
        .cs-title {
          margin: 0;
          font-size: 17px;
          font-weight: 700;
          line-height: 1.22;
          letter-spacing: -0.02em;
          color: var(--cs-ink);
          max-width: 100%;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .cs-about {
          margin: 3px 0 0;
          font-size: 12px;
          line-height: 1.35;
          color: var(--cs-ink-2);
          max-width: 42ch;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .cs-hint {
          margin-top: 7px;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 3px 9px;
          border-radius: 999px;
          border: 1px solid var(--cs-hair);
          background: var(--cs-glass);
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
          font-size: 10.5px;
          font-weight: 500;
          color: var(--cs-ink-3);
        }
        .cs-steps {
          display: inline-flex;
          align-items: center;
          gap: 3px;
          padding: 4px;
          border-radius: 999px;
          border: 1px solid var(--cs-hair);
          background: var(--cs-glass);
          backdrop-filter: blur(14px);
          -webkit-backdrop-filter: blur(14px);
          box-shadow: var(--cs-shadow);
          pointer-events: auto;
          max-width: min(560px, calc(100vw - 420px));
          overflow-x: auto;
          scrollbar-width: none;
        }
        .cs-steps::-webkit-scrollbar { display: none; }
        .cs-step {
          appearance: none;
          border: 0;
          background: transparent;
          color: var(--cs-ink-2);
          border-radius: 999px;
          padding: 5px 10px;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          cursor: pointer;
          white-space: nowrap;
          font-size: 11.5px;
          font-weight: 500;
          transition: background-color 0.16s ease, color 0.16s ease;
        }
        .cs-step:hover { color: var(--cs-ink); background: var(--cs-glass-hover); }
        .cs-step-num {
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 11px;
          font-weight: 600;
        }
        .cs-step-name { display: none; }
        .cs-step[aria-current="step"] {
          background: var(--cs-pill-active);
          color: var(--cs-pill-active-ink);
          padding: 5px 12px;
        }
        .cs-step[aria-current="step"] .cs-step-name { display: inline; }
        .cs-right {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: flex-end;
          gap: 7px;
          min-width: 0;
          pointer-events: none;
        }
        .cs-telemetry {
          display: inline-flex;
          align-items: center;
          flex-wrap: wrap;
          justify-content: flex-end;
          padding: 5px 11px;
          border-radius: 999px;
          border: 1px solid var(--cs-hair);
          background: var(--cs-glass);
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 11px;
          font-variant-numeric: tabular-nums;
          color: var(--cs-ink-2);
          pointer-events: auto;
        }
        .cs-tel-item { display: inline-flex; align-items: baseline; gap: 4px; white-space: nowrap; }
        .cs-tel-item + .cs-tel-item::before { content: "·"; margin: 0 7px; color: var(--cs-ink-3); }
        .cs-tel-lbl { font-size: 9.5px; text-transform: uppercase; color: var(--cs-ink-3); }
        .cs-tel-val { color: var(--cs-ink); font-weight: 600; }
        .cs-utils {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          pointer-events: auto;
          position: relative;
        }
        .cs-util-btn {
          appearance: none;
          display: inline-flex;
          align-items: center;
          gap: 5px;
          height: 30px;
          padding: 0 10px;
          border-radius: 999px;
          border: 1px solid var(--cs-hair);
          background: var(--cs-glass);
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
          color: var(--cs-ink-2);
          font-size: 11.5px;
          font-weight: 500;
          cursor: pointer;
          transition: color 0.15s ease, border-color 0.15s ease, background-color 0.15s ease;
        }
        .cs-util-btn:hover { color: var(--cs-ink); border-color: var(--cs-hair-strong); background: var(--cs-glass-strong); }
        .cs-util-btn.icon-only { width: 30px; padding: 0; justify-content: center; }
        .cs-subtitle-wrap {
          position: fixed;
          left: 50%;
          bottom: 76px;
          transform: translateX(-50%);
          z-index: 18;
          max-width: min(720px, calc(100vw - 36px));
          transition: bottom 0.22s ease;
        }
        .cs-root[data-controls-open="true"] .cs-subtitle-wrap { bottom: 142px; }
        .cs-subtitle {
          position: relative;
          display: inline-flex;
          flex-direction: column;
          align-items: center;
          gap: 3px;
          padding: 10px 18px 12px;
          border-radius: 14px;
          border: 1px solid var(--cs-hair);
          background: var(--cs-glass-strong);
          backdrop-filter: blur(14px);
          -webkit-backdrop-filter: blur(14px);
          box-shadow: var(--cs-shadow);
          color: var(--cs-ink);
          font-size: 13.5px;
          line-height: 1.48;
          text-align: center;
          cursor: pointer;
          overflow: hidden;
          max-width: 100%;
          text-wrap: balance;
        }
        .cs-subtitle[data-collapsed="true"] {
          padding: 5px 12px;
          border-radius: 999px;
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 11px;
          font-weight: 600;
          color: var(--cs-ink-2);
        }
        .cs-sub-sec { font-size: 12px; color: var(--cs-ink-2); }
        .cs-sub-prog {
          position: absolute;
          left: 0;
          right: 0;
          bottom: 0;
          height: 2.5px;
          background: var(--cs-hair);
          pointer-events: none;
        }
        .cs-sub-prog > i {
          display: block;
          height: 100%;
          background: var(--cs-accent);
          transition: width 0.08s linear;
        }
        .cs-tune {
          position: fixed;
          left: 50%;
          bottom: 74px;
          transform: translateX(-50%);
          z-index: 23;
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: center;
          gap: 10px 18px;
          max-width: calc(100vw - 32px);
          padding: 10px 16px;
          border-radius: 16px;
          border: 1px solid var(--cs-hair);
          background: var(--cs-glass-strong);
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
          box-shadow: var(--cs-shadow);
        }
        .cs-ctrl {
          display: inline-flex;
          align-items: center;
          gap: 9px;
          font-size: 11.5px;
          font-weight: 500;
          color: var(--cs-ink-2);
        }
        .cs-ctrl input[type="range"] { width: 112px; accent-color: var(--cs-accent); cursor: pointer; }
        .cs-ctrl-val {
          min-width: 44px;
          text-align: right;
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 11.5px;
          font-weight: 600;
          color: var(--cs-ink);
        }
        .cs-dock {
          position: fixed;
          left: 50%;
          bottom: 18px;
          transform: translateX(-50%);
          z-index: 25;
          display: inline-flex;
          align-items: center;
          gap: 5px;
          max-width: calc(100vw - 24px);
          height: 46px;
          padding: 5px 8px;
          border-radius: 999px;
          border: 1px solid var(--cs-hair);
          background: var(--cs-glass-strong);
          backdrop-filter: blur(18px);
          -webkit-backdrop-filter: blur(18px);
          box-shadow: var(--cs-shadow);
          overflow-x: auto;
          scrollbar-width: none;
        }
        .cs-dock::-webkit-scrollbar { display: none; }
        .cs-divider { width: 1px; height: 20px; margin: 0 3px; background: var(--cs-hair); flex: 0 0 auto; }
        .cs-btn {
          appearance: none;
          border: 0;
          background: transparent;
          color: var(--cs-ink);
          height: 34px;
          min-width: 34px;
          padding: 0 10px;
          border-radius: 999px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
          white-space: nowrap;
          transition: background-color 0.15s ease, color 0.15s ease;
        }
        .cs-btn:hover { background: var(--cs-glass-hover); }
        .cs-btn.icon { width: 34px; padding: 0; }
        .cs-btn.play { background: var(--cs-pill-active); color: var(--cs-pill-active-ink); padding: 0 14px; }
        .cs-btn.play:hover { opacity: 0.9; background: var(--cs-pill-active); }
        .cs-btn.active { background: var(--cs-pill-active); color: var(--cs-pill-active-ink); }
        .cs-variants {
          display: inline-flex;
          align-items: center;
          gap: 2px;
          padding: 2px;
          border-radius: 999px;
          background: var(--cs-glass-hover);
        }
        .cs-var-btn {
          appearance: none;
          border: 0;
          background: transparent;
          color: var(--cs-ink-2);
          height: 30px;
          padding: 0 11px;
          border-radius: 999px;
          font-size: 11.5px;
          font-weight: 600;
          cursor: pointer;
          white-space: nowrap;
          transition: background-color 0.15s ease, color 0.15s ease;
        }
        .cs-var-btn:hover { color: var(--cs-ink); }
        .cs-var-btn[aria-pressed="true"] { background: var(--cs-pill-active); color: var(--cs-pill-active-ink); }
        .cs-evidence-backdrop {
          position: fixed;
          inset: 0;
          z-index: 40;
          background: rgba(0, 0, 0, 0.36);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 16px;
        }
        .cs-evidence-modal {
          width: min(440px, 94vw);
          max-height: 84vh;
          overflow-y: auto;
          padding: 20px 22px;
          border-radius: 20px;
          border: 1px solid var(--cs-hair);
          background: var(--cs-glass-strong);
          backdrop-filter: blur(22px);
          -webkit-backdrop-filter: blur(22px);
          box-shadow: var(--cs-shadow);
          color: var(--cs-ink);
          display: flex;
          flex-direction: column;
          gap: 12px;
          overflow-wrap: anywhere;
        }
        .cs-lang-menu {
          position: absolute;
          top: 36px;
          right: 0;
          z-index: 35;
          min-width: 158px;
          padding: 5px;
          border-radius: 12px;
          border: 1px solid var(--cs-hair);
          background: var(--cs-glass-strong);
          backdrop-filter: blur(18px);
          -webkit-backdrop-filter: blur(18px);
          box-shadow: var(--cs-shadow);
          display: flex;
          flex-direction: column;
          gap: 2px;
        }
        .cs-lang-item {
          appearance: none;
          border: 0;
          background: transparent;
          color: var(--cs-ink);
          text-align: left;
          padding: 6px 10px;
          border-radius: 8px;
          font-size: 12px;
          cursor: pointer;
        }
        .cs-lang-item:hover { background: var(--cs-glass-hover); }
        .cs-lang-item.active { background: var(--cs-pill-active); color: var(--cs-pill-active-ink); font-weight: 600; }
        .cs-try-card {
          position: fixed;
          right: 20px;
          bottom: 78px;
          z-index: 26;
          width: min(372px, calc(100vw - 28px));
          max-height: min(62vh, 470px);
          overflow-y: auto;
          padding: 14px 16px;
          border-radius: 18px;
          border: 1px solid var(--cs-hair);
          background: var(--cs-glass-strong);
          backdrop-filter: blur(20px);
          -webkit-backdrop-filter: blur(20px);
          box-shadow: var(--cs-shadow);
          color: var(--cs-ink);
          display: flex;
          flex-direction: column;
          gap: 10px;
          user-select: text;
        }
        .cs-try-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }
        .cs-try-badge {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 3px 9px;
          border-radius: 999px;
          font-size: 10.5px;
          font-weight: 700;
          letter-spacing: 0.03em;
          background: rgba(217, 90, 43, 0.14);
          color: var(--cs-accent);
        }
        .cs-try-badge.done {
          background: rgba(16, 185, 129, 0.16);
          color: #10b981;
        }
        .cs-try-prompt {
          margin: 0;
          font-size: 13px;
          font-weight: 600;
          line-height: 1.48;
          color: var(--cs-ink);
        }
        .cs-try-status {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          padding: 8px 11px;
          border-radius: 11px;
          border: 1px solid var(--cs-hair);
          background: var(--cs-glass-hover);
          font-size: 11.5px;
          font-weight: 600;
          color: var(--cs-ink-2);
        }
        .cs-try-status.passed {
          border-color: rgba(16, 185, 129, 0.45);
          background: rgba(16, 185, 129, 0.12);
          color: #10b981;
        }
        .cs-try-opts {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .cs-try-opt {
          appearance: none;
          width: 100%;
          text-align: left;
          padding: 8px 11px;
          border-radius: 11px;
          border: 1px solid var(--cs-hair);
          background: transparent;
          color: var(--cs-ink);
          font-size: 12px;
          line-height: 1.42;
          cursor: pointer;
          transition: border-color 0.15s ease, background-color 0.15s ease;
        }
        .cs-try-opt:hover { background: var(--cs-glass-hover); border-color: var(--cs-hair-strong); }
        .cs-try-opt.correct { border-color: rgba(16, 185, 129, 0.6); background: rgba(16, 185, 129, 0.13); font-weight: 600; }
        .cs-try-opt.wrong { border-color: rgba(239, 68, 68, 0.55); background: rgba(239, 68, 68, 0.11); }
        .cs-try-explain {
          padding: 9px 11px;
          border-radius: 11px;
          border: 1px solid var(--cs-hair);
          background: var(--cs-glass-hover);
          font-size: 11.5px;
          line-height: 1.5;
          color: var(--cs-ink-2);
        }
        .cs-try-foot {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          padding-top: 2px;
        }
        .cs-pill-mini {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-width: 18px;
          height: 18px;
          padding: 0 5px;
          border-radius: 999px;
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 10px;
          font-weight: 700;
          background: var(--cs-glass-hover);
          color: currentColor;
        }
        .cs-btn.active .cs-pill-mini { background: rgba(127, 127, 127, 0.25); }
        @media (max-width: 920px) {
          .cs-top { grid-template-columns: 1fr auto; padding: 12px 14px 0; gap: 8px; }
          .cs-steps { grid-column: 1 / -1; justify-self: center; max-width: calc(100vw - 24px); order: 3; }
          .cs-about, .cs-hint { display: none; }
        }
        @media (max-width: 680px) {
          .cs-top { display: flex; flex-direction: column; align-items: center; gap: 6px; padding-top: 8px; }
          .cs-brand { align-items: center; max-width: 92vw; }
          .cs-title { font-size: 14px; }
          .cs-right { justify-content: center; max-width: 96vw; }
          .cs-telemetry { font-size: 10px; padding: 4px 8px; }
          .cs-util-btn span { display: none; }
          .cs-subtitle-wrap { width: calc(100vw - 24px); }
          .cs-subtitle { font-size: 12.5px; padding: 8px 14px 10px; }
          .cs-dock { height: 42px; padding: 4px 6px; gap: 3px; bottom: 12px; }
          .cs-btn { height: 32px; padding: 0 8px; font-size: 11px; }
          .cs-btn.play { padding: 0 11px; }
          .cs-var-btn { height: 28px; padding: 0 8px; font-size: 10.5px; }
          .cs-root[data-controls-open="true"] .cs-subtitle-wrap { bottom: 180px; }
        }
      `}</style>

      {/* Full-Bleed Frameless Simulation Canvas */}
      {stageSrcDoc && (
        <iframe
          ref={iframeRef}
          title={project.title}
          srcDoc={stageSrcDoc}
          sandbox="allow-scripts allow-same-origin"
          onLoad={handleIframeLoad}
          className="cs-stage-frame"
        />
      )}

      {/* Floating Minimal Top Bar */}
      <header className="cs-top">
        <div className="cs-brand">
          <h1 className="cs-title">{project.title}</h1>
          {activeBeat?.title && <p className="cs-about">{activeBeat.title}</p>}
          {is3dStage && <span className="cs-hint">Kéo xoay 3D · Cuộn zoom</span>}
        </div>

        <nav className="cs-steps" aria-label="Các mốc trình chiếu">
          {beats.map((b, idx) => (
            <button
              key={b.id || idx}
              type="button"
              className="cs-step"
              aria-current={idx === activePos.beatIndex ? 'step' : undefined}
              title={b.title}
              onClick={() => jumpToStep(idx)}
            >
              <span className="cs-step-num">{String(idx + 1).padStart(2, '0')}</span>
              <span className="cs-step-name">{shortStepTab(b.title, idx)}</span>
            </button>
          ))}
        </nav>

        <div className="cs-right">
          {telemetry.length > 0 && (
            <div className="cs-telemetry" aria-live="polite">
              {telemetry.map((t, idx) => (
                <span key={`${t.label}-${idx}`} className="cs-tel-item">
                  <span className="cs-tel-lbl">{t.label}</span>
                  <span className="cs-tel-val">{t.value}</span>
                </span>
              ))}
            </div>
          )}

          <div className="cs-utils">
            <button
              type="button"
              className="cs-util-btn"
              onClick={() => setEvidenceOpen(true)}
              title="Xem nguồn tài liệu & giả định mô hình"
            >
              <ShieldCheck size={13} />
              <span>Nguồn</span>
            </button>

            <button
              type="button"
              className="cs-util-btn"
              onClick={() => {
                setLangMenuOpen(false);
                setBackdropMenuOpen((v) => !v);
              }}
              title="Chọn nền Studio: Trắng · Tối · Xanh Đêm · Kem (phím T đổi nhanh)"
            >
              {isDark ? <Moon size={13} /> : <Sun size={13} />}
              <span>
                {studioSurface === 'white'
                  ? 'Nền Trắng'
                  : studioSurface === 'dark'
                    ? 'Nền Tối'
                    : studioSurface === 'navy'
                      ? 'Xanh Đêm'
                      : 'Giấy Kem'}
              </span>
            </button>

            {backdropMenuOpen && (
              <div className="cs-lang-menu" style={{ right: 74, minWidth: 184 }} role="menu" aria-label="Chọn nền trình chiếu">
                {(['light', 'dark'] as const).map((grp) => (
                  <React.Fragment key={grp}>
                    <div
                      style={{
                        fontSize: 9.5,
                        fontWeight: 700,
                        letterSpacing: '0.07em',
                        textTransform: 'uppercase',
                        color: 'var(--cs-ink-3)',
                        padding: grp === 'light' ? '4px 10px 2px' : '7px 10px 2px',
                      }}
                    >
                      {grp === 'light' ? 'Giao diện Sáng' : 'Giao diện Tối'}
                    </div>
                    {SIMULATION_SURFACE_OPTIONS.filter((item) => item.mode === grp).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={`cs-lang-item ${studioSurface === item.id ? 'active' : ''}`}
                        style={{ display: 'flex', alignItems: 'center', gap: 8 }}
                        onClick={() => handleSelectSurface(item.id)}
                      >
                        <span
                          style={{
                            width: 12,
                            height: 12,
                            borderRadius: 999,
                            background: item.dot,
                            border: `1.5px solid ${item.border}`,
                            flexShrink: 0,
                          }}
                        />
                        <span>{item.label}</span>
                      </button>
                    ))}
                  </React.Fragment>
                ))}
              </div>
            )}

            <button
              type="button"
              className="cs-util-btn"
              onClick={() => setMuted((m) => !m)}
              aria-pressed={!muted}
              title={muted ? 'Bật giọng đọc' : 'Tắt giọng đọc'}
            >
              {muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
              <span>{muted ? 'Tắt tiếng' : 'Âm thanh'}</span>
            </button>

            {availableLangOptions.length > 1 && (
              <button
                type="button"
                className="cs-util-btn icon-only"
                onClick={() => setLangMenuOpen((v) => !v)}
                title="Chọn ngôn ngữ phụ đề"
              >
                <Languages size={13} />
              </button>
            )}

            <button
              type="button"
              className="cs-util-btn icon-only"
              onClick={handleShare}
              title="Sao chép liên kết trình chiếu"
            >
              {shareCopied ? <Check size={13} /> : <Share2 size={13} />}
            </button>

            <button
              type="button"
              className="cs-util-btn icon-only"
              onClick={toggleFullscreen}
              title="Toàn màn hình (phím F)"
            >
              {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
            </button>

            {langMenuOpen && (
              <div className="cs-lang-menu" role="menu">
                {availableLangOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`cs-lang-item ${subMode === opt.id ? 'active' : ''}`}
                    onClick={() => {
                      setSubMode(opt.id);
                      setCaptionsCollapsed(false);
                      setLangMenuOpen(false);
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Floating Cinema Subtitle Card */}
      {subMode !== 'off' && activeSubtitle.primary && (
        <div className="cs-subtitle-wrap">
          <button
            type="button"
            className="cs-subtitle"
            data-collapsed={String(captionsCollapsed)}
            onClick={() => setCaptionsCollapsed((v) => !v)}
            title="Bấm để thu gọn / mở phụ đề (phím C)"
          >
            {captionsCollapsed ? (
              <span>CC</span>
            ) : (
              <>
                <span>{activeSubtitle.primary}</span>
                {activeSubtitle.secondary && <span className="cs-sub-sec">{activeSubtitle.secondary}</span>}
                <span className="cs-sub-prog" aria-hidden="true">
                  <i style={{ width: `${stepPct.toFixed(1)}%` }} />
                </span>
              </>
            )}
          </button>
        </div>
      )}

      {/* Floating Now You Try Interactive Practice Card (reads live simModel() params & variants) */}
      {tryOpen && activeChallenge && (
        <aside className="cs-try-card" role="region" aria-label="Bài tập tương tác Thử ngay">
          <div className="cs-try-head">
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <span className={`cs-try-badge ${challengeStatuses[activeChallenge.id]?.passed ? 'done' : ''}`}>
                {challengeStatuses[activeChallenge.id]?.passed ? <CheckCircle2 size={12} /> : <Target size={12} />}
                <span>{activeChallenge.badge}</span>
              </span>
              <span
                style={{
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  fontSize: 10.5,
                  color: 'var(--cs-ink-3)',
                  fontWeight: 700,
                }}
              >
                {safeTryIndex + 1}/{challenges.length} · Đạt {completedChallengeCount}/{challenges.length}
              </span>
            </div>
            <button
              type="button"
              className="cs-util-btn icon-only"
              onClick={() => setTryOpen(false)}
              aria-label="Đóng Thử ngay"
            >
              <X size={13} />
            </button>
          </div>

          <p className="cs-try-prompt">{activeChallenge.prompt}</p>

          {activeChallenge.kind !== 'quiz' ? (
            <div className={`cs-try-status ${challengeStatuses[activeChallenge.id]?.passed ? 'passed' : ''}`}>
              <span>{challengeStatuses[activeChallenge.id]?.statusText}</span>
              {activeChallenge.kind === 'tune' && !controlsOpen && controls.length > 0 && (
                <button
                  type="button"
                  className="cs-util-btn"
                  style={{ height: 24, padding: '0 8px', fontSize: 10.5 }}
                  onClick={() => setControlsOpen(true)}
                >
                  Mở Tune
                </button>
              )}
              {activeChallenge.kind === 'variant' &&
                !challengeStatuses[activeChallenge.id]?.passed &&
                activeChallenge.targetVariantName && (
                  <button
                    type="button"
                    className="cs-util-btn"
                    style={{ height: 24, padding: '0 8px', fontSize: 10.5 }}
                    onClick={() => handleSelectVariant(activeChallenge.targetVariantName!)}
                  >
                    Chuyển ngay
                  </button>
                )}
            </div>
          ) : (
            <div className="cs-try-opts">
              {(activeChallenge.options || []).map((opt, idx) => {
                const picked = quizAnswers[activeChallenge.id];
                const answered = typeof picked === 'number';
                const isCorrect = idx === activeChallenge.correctIndex;
                const isWrongPick = answered && picked === idx && !isCorrect;
                const cls = answered
                  ? isCorrect
                    ? 'cs-try-opt correct'
                    : isWrongPick
                      ? 'cs-try-opt wrong'
                      : 'cs-try-opt'
                  : 'cs-try-opt';
                return (
                  <button
                    key={idx}
                    type="button"
                    className={cls}
                    onClick={() => setQuizAnswers((prev) => ({ ...prev, [activeChallenge.id]: idx }))}
                  >
                    <strong style={{ marginRight: 6, fontFamily: 'ui-monospace, monospace' }}>
                      {String.fromCharCode(65 + idx)}.
                    </strong>
                    {opt}
                  </button>
                );
              })}
            </div>
          )}

          {activeChallenge.hint &&
            !challengeStatuses[activeChallenge.id]?.passed &&
            !challengeStatuses[activeChallenge.id]?.answered && (
              <div style={{ fontSize: 11, color: 'var(--cs-ink-3)', lineHeight: 1.4 }}>
                Gợi ý: {activeChallenge.hint}
              </div>
            )}

          {(challengeStatuses[activeChallenge.id]?.passed || challengeStatuses[activeChallenge.id]?.answered) && (
            <div className="cs-try-explain">
              <strong style={{ color: 'var(--cs-ink)', display: 'block', marginBottom: 3 }}>
                {challengeStatuses[activeChallenge.id]?.passed ? 'Giải thích chuẩn học thuật:' : 'Kiến thức cần nhớ:'}
              </strong>
              {activeChallenge.explanation}
            </div>
          )}

          <div className="cs-try-foot">
            {typeof activeChallenge.relatedBeatIndex === 'number' ? (
              <button
                type="button"
                className="cs-util-btn"
                style={{ height: 28, fontSize: 11 }}
                onClick={() => jumpToStep(activeChallenge.relatedBeatIndex!)}
              >
                Xem mốc {String(activeChallenge.relatedBeatIndex + 1).padStart(2, '0')}
              </button>
            ) : (
              <span />
            )}

            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              {safeTryIndex > 0 && (
                <button
                  type="button"
                  className="cs-util-btn"
                  style={{ height: 28, fontSize: 11 }}
                  onClick={() => setTryIndex((i) => Math.max(0, i - 1))}
                >
                  Trước
                </button>
              )}
              {safeTryIndex < challenges.length - 1 ? (
                <button
                  type="button"
                  className="cs-util-btn"
                  style={{
                    height: 28,
                    fontSize: 11,
                    background: 'var(--cs-pill-active)',
                    color: 'var(--cs-pill-active-ink)',
                    borderColor: 'transparent',
                  }}
                  onClick={() => setTryIndex((i) => Math.min(challenges.length - 1, i + 1))}
                >
                  <span>Tiếp</span>
                  <ArrowRight size={12} />
                </button>
              ) : (
                <button
                  type="button"
                  className="cs-util-btn"
                  style={{ height: 28, fontSize: 11 }}
                  onClick={() => {
                    setQuizAnswers({});
                    setTryIndex(0);
                  }}
                >
                  Làm lại
                </button>
              )}
            </div>
          </div>
        </aside>
      )}

      {/* Floating Compact Tune Slider Strip */}
      {controlsOpen && controls.length > 0 && (
        <section className="cs-tune" aria-label="Tinh chỉnh thông số mô phỏng">
          {controls.map((c) => {
            const curVal = Number(params[c.id] ?? c.defaultValue);
            return (
              <label key={c.id} className="cs-ctrl">
                <span>{c.label}</span>
                <input
                  type="range"
                  min={c.min}
                  max={c.max}
                  step={c.step}
                  value={Number.isFinite(curVal) ? curVal : c.defaultValue}
                  onChange={(e) => handleParamChange(c.id, Number(e.target.value))}
                />
                <span className="cs-ctrl-val">{formatCtrlVal(c, curVal)}</span>
              </label>
            );
          })}
        </section>
      )}

      {/* Floating Bottom Frosted-Glass Pill Dock */}
      <footer className="cs-dock" role="toolbar" aria-label="Điều khiển trình chiếu">
        <button
          type="button"
          className="cs-btn icon"
          onClick={() => jumpToStep(activePos.beatIndex - 1)}
          disabled={activePos.beatIndex <= 0}
          aria-label="Mốc trước"
          title="Mốc trước (←)"
        >
          <SkipBack size={14} />
        </button>

        <button
          type="button"
          className="cs-btn play"
          onClick={togglePlay}
          aria-label={isPlaying ? 'Tạm dừng' : 'Phát thuyết minh'}
          title="Phát / Tạm dừng (Space)"
        >
          {isPlaying ? <Pause size={14} /> : <Play size={14} />}
          <span>{isPlaying ? 'Tạm dừng' : 'Phát'}</span>
        </button>

        <button
          type="button"
          className="cs-btn icon"
          onClick={() => jumpToStep(activePos.beatIndex + 1)}
          disabled={activePos.beatIndex >= beats.length - 1}
          aria-label="Mốc sau"
          title="Mốc tiếp theo (→)"
        >
          <SkipForward size={14} />
        </button>

        {variants.length > 1 && (
          <>
            <div className="cs-divider" aria-hidden="true" />
            <div className="cs-variants" role="group" aria-label="So sánh kịch bản What-if">
              {variants.map((v) => (
                <button
                  key={v.name}
                  type="button"
                  className="cs-var-btn"
                  aria-pressed={activeVariant === v.name}
                  onClick={() => handleSelectVariant(v.name)}
                >
                  {v.label}
                </button>
              ))}
            </div>
          </>
        )}

        {(controls.length > 0 || challenges.length > 0 || is3dStage) && <div className="cs-divider" aria-hidden="true" />}

        {controls.length > 0 && (
          <button
            type="button"
            className={`cs-btn ${controlsOpen ? 'active' : ''}`}
            aria-pressed={controlsOpen}
            onClick={() => setControlsOpen((v) => !v)}
            title="Chỉnh thông số mô phỏng trực tiếp từ simModel() (phím U)"
          >
            <SlidersHorizontal size={13} />
            <span>Tune</span>
            <span className="cs-pill-mini">{controls.length}</span>
          </button>
        )}

        {challenges.length > 0 && (
          <button
            type="button"
            className={`cs-btn ${tryOpen ? 'active' : ''}`}
            aria-pressed={tryOpen}
            onClick={() => setTryOpen((v) => !v)}
            title="Chế độ Thử ngay (Now You Try) — Thực hành thông số & kiểm tra nhanh (phím N)"
          >
            <Target size={13} />
            <span>Thử ngay</span>
            <span className="cs-pill-mini">
              {completedChallengeCount}/{challenges.length}
            </span>
          </button>
        )}

        {is3dStage && (
          <button
            type="button"
            className="cs-btn icon"
            onClick={handleResetCamera}
            aria-label="Đặt lại góc nhìn 3D"
            title="Đặt lại góc nhìn 3D (phím R)"
          >
            <RotateCcw size={14} />
          </button>
        )}
      </footer>

      {/* Evidence & Assumptions Modal */}
      {evidenceOpen && (
        <div className="cs-evidence-backdrop" onClick={() => setEvidenceOpen(false)}>
          <div
            className="cs-evidence-modal"
            role="dialog"
            aria-label="Nguồn và giả định mô hình"
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 15 }}>
                <ShieldCheck size={17} />
                <span>Nguồn &amp; Giả định</span>
              </div>
              <button
                type="button"
                className="cs-util-btn icon-only"
                onClick={() => setEvidenceOpen(false)}
                aria-label="Đóng"
              >
                <X size={14} />
              </button>
            </div>

            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                width: 'fit-content',
                padding: '4px 10px',
                borderRadius: 999,
                fontSize: 11.5,
                fontWeight: 700,
                background: project.reviewedByTeacher ? 'rgba(21, 122, 89, 0.14)' : 'rgba(217, 90, 43, 0.12)',
                color: project.reviewedByTeacher ? (isDark ? '#52c79a' : '#157a59') : 'var(--cs-accent)',
                border: `1px solid ${project.reviewedByTeacher ? 'rgba(21, 122, 89, 0.34)' : 'rgba(217, 90, 43, 0.3)'}`,
              }}
            >
              {project.reviewedByTeacher ? '✓ Giảng viên đã kiểm duyệt nội dung' : 'Mô phỏng minh họa nguyên lý'}
            </div>

            {activeBeat && (
              <div style={{ padding: '10px 12px', borderRadius: 12, border: '1px solid var(--cs-hair)', background: 'var(--cs-glass)' }}>
                <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--cs-ink-3)', marginBottom: 4 }}>
                  Mốc đang trình chiếu ({activePos.beatIndex + 1}/{beats.length})
                </div>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{activeBeat.title}</div>
              </div>
            )}

            {(project.assets?.length ?? 0) > 0 && (
              <div style={{ padding: '10px 12px', borderRadius: 12, border: '1px solid var(--cs-hair)', background: 'var(--cs-glass)' }}>
                <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--cs-ink-3)', marginBottom: 5 }}>
                  Tài liệu gốc đính kèm ({project.assets.length})
                </div>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, lineHeight: 1.5, color: 'var(--cs-ink-2)' }}>
                  {project.assets.map((a) => (
                    <li key={a.id} style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                      {a.name}
                      {a.sourceCoverage?.totalPages ? ` (${a.sourceCoverage.totalPages} trang)` : ''}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div style={{ padding: '10px 12px', borderRadius: 12, border: '1px solid var(--cs-hair)', background: 'var(--cs-glass)' }}>
              <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--cs-ink-3)', marginBottom: 5 }}>
                Phạm vi &amp; Giả định mô hình
              </div>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, lineHeight: 1.5, color: 'var(--cs-ink-2)' }}>
                <li>
                  {hasSourceDocs
                    ? 'Nội dung và thông số đối chứng trực tiếp từ tài liệu giảng viên đính kèm.'
                    : 'Mô phỏng trực quan hóa nguyên lý khoa học; số liệu chuẩn hóa phục vụ giảng dạy.'}
                </li>
                <li>1 sân khấu trình chiếu liên tục đồng bộ 0ms theo giọng đọc; hỗ trợ kéo xoay 3D tự do, đổi biến thể và tinh chỉnh thông số trực tiếp.</li>
              </ul>
            </div>

            <div style={{ fontSize: 11, color: 'var(--cs-ink-3)', lineHeight: 1.5 }}>
              Phím tắt giảng đường: <strong>Space</strong> Phát/Dừng · <strong>← / →</strong> Đổi mốc · <strong>1–9</strong> Nhảy mốc · <strong>C</strong> Phụ đề · <strong>T</strong> Sáng/Tối · <strong>R</strong> Đặt lại góc 3D · <strong>F</strong> Toàn màn hình.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
