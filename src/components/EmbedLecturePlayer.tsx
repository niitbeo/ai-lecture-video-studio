'use client';

import {hasLearningControls} from '@/core/h5-learning-controls';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Maximize2,
  Minimize2,
  Monitor,
  Pause,
  Play,
  Share2,
  ShieldCheck,
  SkipBack,
  SkipForward,
  Smartphone,
  Subtitles,
  List,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { resolveChannelDna } from '@/core/channel-dna';
import {
  advanceSmoothAudioClock,
  applyThemeToH5Html,
  BEAT_BREATHING_PAUSE_MS,
  computeSceneTransitionState,
  computeSimulationPhaseStarts,
  formatLayerTransformCss,
  getTotalDurationMs,
  isSingleStageSimulation,
  resolveEffectiveVideoTheme,
  resolveSimulationGlobalFrac,
  type AspectRatio,
  type LectureVideoProject,
  type SubtitleLanguageMode,
  type VideoBeat,
} from '@/core/video-dsl';
import { renderExplainerFrame } from '@/components/ExplainerCanvasRenderer';
import { StyledSubtitleOverlay } from '@/components/StyledSubtitleOverlay';
import CinemaSimulationPlayer from '@/components/CinemaSimulationPlayer';

export interface EmbedLecturePlayerProps {
  project: LectureVideoProject;
  initialRatio?: AspectRatio;
  initialSub?: SubtitleLanguageMode | 'off';
  showControls?: boolean;
  showBrand?: boolean;
  startBeatIndex?: number;
}

function fmtClock(ms: number): string {
  const sec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function postParentEvent(type: string, detail: Record<string, unknown>) {
  if (typeof window === 'undefined' || window.parent === window) return;
  try {
    window.parent.postMessage({ source: 'alv-embed', type, ...detail }, '*');
  } catch {
    // Cross-origin safe ignore
  }
}

export default function EmbedLecturePlayer(props: EmbedLecturePlayerProps) {
  if (isSingleStageSimulation(props.project)) {
    return (
      <CinemaSimulationPlayer
        project={props.project}
        initialSub={props.initialSub}
        startBeatIndex={props.startBeatIndex}
      />
    );
  }
  return <VideoEmbedLecturePlayer {...props} />;
}

function VideoEmbedLecturePlayer({
  project,
  initialRatio,
  initialSub,
  showControls = true,
  showBrand = true,
  startBeatIndex = 0,
}: EmbedLecturePlayerProps) {
  const beats = useMemo(() => project.beats ?? [], [project.beats]);
  const totalDurationMs = useMemo(() => Math.max(1000, getTotalDurationMs(beats)), [beats]);
  const theme = useMemo(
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

  const clampedStartIdx = Math.max(0, Math.min(beats.length - 1, startBeatIndex));
  const initialPreviewMs = useMemo(() => {
    if (beats.length === 0) return 0;
    const base = beatStarts[clampedStartIdx] ?? 0;
    const dur = Math.max(1000, beats[clampedStartIdx]?.durationMs || 5000);
    // Open at a lively mid-frame preview (1400ms) while marking rewind-to-0 on first Play
    return clampedStartIdx === 0 ? Math.min(1400, Math.round(dur * 0.25)) : base;
  }, [beats, beatStarts, clampedStartIdx]);

  const [ratio, setRatio] = useState<AspectRatio>(initialRatio ?? project.aspectRatio ?? '16:9');
  const [subMode, setSubMode] = useState<SubtitleLanguageMode | 'off'>(
    initialSub ?? project.subtitleMode ?? 'vi',
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentMs, setCurrentMs] = useState(initialPreviewMs);
  const [playbackRate, setPlaybackRate] = useState(1.0);
  const [muted, setMuted] = useState(false);
  const [showToc, setShowToc] = useState(false);
  const [showEvidence, setShowEvidence] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fsIdle, setFsIdle] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const fsIdleTimerRef = useRef<number | null>(null);
  const shareTimerRef = useRef<number | null>(null);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const stageWrapRef = useRef<HTMLDivElement | null>(null);
  const stageFrameRef = useRef<HTMLDivElement | null>(null);
  const [stageFrameSize, setStageFrameSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const h5IframeMapRef = useRef<Map<string, HTMLIFrameElement>>(new Map());
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const imgCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());

  const isPlayingRef = useRef(false);
  const currentMsRef = useRef(initialPreviewMs);
  const isDefaultPreviewRef = useRef(clampedStartIdx === 0);
  const activeBeatIndexRef = useRef(clampedStartIdx);
  const loadedAudioKeyRef = useRef<string>('');
  const audioEndedAtPerfRef = useRef<number | null>(null);
  const lastPreloadedBeatIdRef = useRef<string | null>(null);
  const playbackRateRef = useRef(1.0);
  const mutedRef = useRef(false);
  const lastProgressSentAtRef = useRef(0);

  const resolveAtMs = useCallback(
    (ms: number) => {
      const clamped = Math.max(0, Math.min(totalDurationMs, ms));
      for (let i = 0; i < beats.length; i += 1) {
        const start = beatStarts[i] ?? 0;
        const dur = Math.max(1000, beats[i].durationMs || 5000);
        if (clamped < start + dur || i === beats.length - 1) {
          const localMs = Math.max(0, Math.min(dur, clamped - start));
          return {
            beatIndex: i,
            beat: beats[i],
            beatStartMs: start,
            localMs,
            localFrac: Math.max(0, Math.min(1, localMs / dur)),
          };
        }
      }
      return {
        beatIndex: 0,
        beat: beats[0] as VideoBeat | undefined,
        beatStartMs: 0,
        localMs: 0,
        localFrac: 0,
      };
    },
    [beats, beatStarts, totalDurationMs],
  );

  const currentResolved = useMemo(() => resolveAtMs(currentMs), [resolveAtMs, currentMs]);
  const activeBeat = currentResolved.beat;
  const activeBeatIndex = currentResolved.beatIndex;
  const transitionState = useMemo(
    () => computeSceneTransitionState(beats, currentMs, project.transitionStyle ?? 'crossfade'),
    [beats, currentMs, project.transitionStyle],
  );

  // Pre-build themed H5 srcDocs for ALL H5 beats once clientOrigin is resolved (zero unmount/remount flicker & works inside opaque sandbox="allow-scripts" iframes!)
  const [clientOrigin, setClientOrigin] = useState<string>('');
  useEffect(() => {
    setClientOrigin(window.location.origin);
  }, []);

  const singleStageSim = isSingleStageSimulation(project);
  const simPhaseStarts = useMemo(
    () => (singleStageSim ? computeSimulationPhaseStarts(beats) : undefined),
    [singleStageSim, beats],
  );

  const h5Beats = useMemo(() => {
    if (singleStageSim && project.sharedStageHtml) {
      return [
        {
          ...(beats[0] || { id: '__sim_stage__', title: project.title, narration: '', durationMs: 10000 }),
          id: '__sim_stage__',
          visualMode: 'h5-scene' as const,
          h5Html: project.sharedStageHtml,
        } as VideoBeat,
      ];
    }
    return beats.filter((b) => b.visualMode === 'h5-scene' && Boolean(b.h5Html));
  }, [singleStageSim, project.sharedStageHtml, project.title, beats]);
  const themedH5DocMap = useMemo(() => {
    const map = new Map<string, string>();
    if (!clientOrigin) return map;
    const contentHint = beats.map((b) => b.title).join(' ');
    const dnaId = resolveChannelDna(project.domain, project.title, contentHint).id;
    const gsapUrl = `${clientOrigin}/vendor/gsap.min.js`;
    const mathVendorBaseUrl = `${clientOrigin}/vendor`;
    const lastBeatId = beats[beats.length - 1]?.id;
    const isStandaloneProject = !project.seriesId;
    for (const b of h5Beats) {
      let rawHtml = b.h5Html!;
      if (!singleStageSim && isStandaloneProject && b.id === lastBeatId) {
        rawHtml = rawHtml.replace(
          /<div[^>]*class=["'][^"']*\btb-bridge\b[^"']*["'][^>]*>[\s\S]*?<\/div>\s*<\/div>/gi,
          '',
        );
      }
      map.set(
        b.id,
        applyThemeToH5Html(rawHtml, project.themeId, {
          narration: b.narration,
          beatDurationMs: b.durationMs,
          gsapUrl,
          mathVendorBaseUrl,
          aspectRatio: ratio,
          brandPaletteId: project.brandPaletteId,
          channelDnaId: dnaId,
          artStyleId: project.artStyleId,
          simPhaseStarts: singleStageSim ? simPhaseStarts : undefined,
        }),
      );
    }
    return map;
  }, [h5Beats, singleStageSim, simPhaseStarts, beats, clientOrigin, project.seriesId, project.themeId, project.brandPaletteId, project.artStyleId, project.domain, project.title, ratio]);

  // Measure .emb-stage-wrap inner available space and compute exact 16:9 / 9:16 contained box
  // so .emb-stage-frame NEVER stretches wider than 16:9 (eliminating any blank right strip!)
  // and H5 iframes render edge-to-edge at canonical logical 960x540 (16:9) / 540x960 (9:16)!
  useEffect(() => {
    const wrapEl = stageWrapRef.current;
    if (!wrapEl) return;
    const syncSize = () => {
      const cs = window.getComputedStyle(wrapEl);
      const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
      const padY = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
      const availW = Math.max(0, wrapEl.clientWidth - padX);
      const availH = Math.max(0, wrapEl.clientHeight - padY);
      if (availW > 20 && availH > 20) {
        const targetAspect = ratio === '9:16' ? 9 / 16 : 16 / 9;
        const fitW = Math.max(20, Math.floor(Math.min(availW, availH * targetAspect)));
        const fitH = Math.max(20, Math.floor(fitW / targetAspect));
        setStageFrameSize((prev) => (prev.w === fitW && prev.h === fitH ? prev : { w: fitW, h: fitH }));
      }
    };
    syncSize();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(syncSize);
    ro.observe(wrapEl);
    return () => ro.disconnect();
  }, [ratio, isFullscreen]);

  // Preload project image assets once for canvas-rendered beats
  useEffect(() => {
    for (const asset of project.assets ?? []) {
      if (asset.kind === 'image' && asset.dataUrl && !imgCacheRef.current.has(asset.id)) {
        const img = new Image();
        img.src = asset.dataUrl;
        imgCacheRef.current.set(asset.id, img);
      }
    }
  }, [project.assets]);

  // Sync a specific pre-mounted iframe timeline progress
  const seekH5Iframe = useCallback((beatId: string, frac: number) => {
    const cw = h5IframeMapRef.current.get(beatId)?.contentWindow as (Window & {
      __seek?: (p: number) => void;
    }) | null;
    if (!cw) return;
    try {
      if (typeof cw.__seek === 'function') {
        cw.__seek(frac);
      } else {
        cw.postMessage({ type: 'seek', progress: frac }, '*');
      }
    } catch {
      cw.postMessage({ type: 'seek', progress: frac }, '*');
    }
  }, []);

  // Draw non-H5 beats on canvas AND seek active/outgoing/preloaded H5 iframes smoothly
  useEffect(() => {
    const resolved = resolveAtMs(currentMs);
    if (!resolved.beat) return;
    if (singleStageSim) {
      const globalFrac = resolveSimulationGlobalFrac(beats, resolved.beatIndex, resolved.localFrac);
      seekH5Iframe('__sim_stage__', globalFrac);
      return;
    }
    if (transitionState?.preloadNextBeatId && lastPreloadedBeatIdRef.current !== transitionState.preloadNextBeatId) {
      lastPreloadedBeatIdRef.current = transitionState.preloadNextBeatId;
      seekH5Iframe(transitionState.preloadNextBeatId, 0);
    }
    const outgoingBeatObj = transitionState?.outgoing ? beats[transitionState.outgoing.beatIndex] : null;
    if (outgoingBeatObj && outgoingBeatObj.visualMode === 'h5-scene' && outgoingBeatObj.h5Html) {
      seekH5Iframe(outgoingBeatObj.id, 1);
    }
    if (resolved.beat.visualMode === 'h5-scene' && resolved.beat.h5Html) {
      seekH5Iframe(resolved.beat.id, resolved.localFrac);
      if (!outgoingBeatObj || (outgoingBeatObj.visualMode === 'h5-scene' && outgoingBeatObj.h5Html)) {
        return;
      }
    }
    const canvasBeat =
      resolved.beat.visualMode !== 'h5-scene' || !resolved.beat.h5Html
        ? { beat: resolved.beat, idx: resolved.beatIndex, frac: resolved.localFrac }
        : outgoingBeatObj
          ? { beat: outgoingBeatObj, idx: transitionState!.outgoing!.beatIndex, frac: 1 }
          : null;
    if (!canvasBeat) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = ratio === '9:16' ? 720 : 1280;
    const h = ratio === '9:16' ? 1280 : 720;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const imgEl = canvasBeat.beat.assetId ? imgCacheRef.current.get(canvasBeat.beat.assetId) ?? null : null;
    const compareImgEl = canvasBeat.beat.compareAssetId
      ? imgCacheRef.current.get(canvasBeat.beat.compareAssetId) ?? null
      : null;
    renderExplainerFrame({
      ctx,
      width: w,
      height: h,
      beat: canvasBeat.beat,
      beatIndex: canvasBeat.idx,
      totalBeats: beats.length,
      progress: canvasBeat.frac,
      aspectRatio: ratio,
      themeId: project.themeId,
      artStyleId: project.artStyleId,
      brandPaletteId: project.brandPaletteId,
      subtitlePreset: project.subtitlePreset,
      subtitleMode: subMode === 'off' ? 'vi' : subMode,
      subtitleBottomPct: project.subtitleBottomPct ?? 4,
      imageElement: imgEl,
      compareImageElement: compareImgEl,
      projectId: project.id,
      projectTitle: project.title,
      domain: project.domain,
    });
  }, [currentMs, ratio, subMode, beats, project, resolveAtMs, seekH5Iframe, transitionState]);

  // Emit beatChange event to parent website whenever activeBeatIndex changes
  useEffect(() => {
    if (activeBeatIndexRef.current !== activeBeatIndex) {
      activeBeatIndexRef.current = activeBeatIndex;
      const b = beats[activeBeatIndex];
      if (b) {
        postParentEvent('alv:beatChange', {
          projectId: project.id,
          beatIndex: activeBeatIndex,
          beatId: b.id,
          title: b.title,
          totalBeats: beats.length,
        });
      }
    }
  }, [activeBeatIndex, beats, project.id]);

  // Emit alv:ready once mounted
  useEffect(() => {
    postParentEvent('alv:ready', {
      projectId: project.id,
      title: project.title,
      totalBeats: beats.length,
      durationMs: totalDurationMs,
      aspectRatio: ratio,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id]);

  // Helper to resolve beat audio URL
  const getBeatAudioUrl = useCallback((beat?: VideoBeat): string | null => {
    if (!beat) return null;
    if (beat.audioUrl) return beat.audioUrl;
    if (beat.audioId) return `/api/tts/${beat.audioId}`;
    return null;
  }, []);

  // Load & play beat audio synced to localOffsetMs
  const playBeatAudio = useCallback(
    (beatIndex: number, localOffsetMs: number) => {
      const audio = audioRef.current;
      if (!audio) return;
      const beat = beats[beatIndex];
      const url = getBeatAudioUrl(beat);
      if (!url) {
        audio.pause();
        loadedAudioKeyRef.current = '';
        return;
      }
      const audioKey = `${beatIndex}:${url}`;
      const targetSec = Math.max(0, localOffsetMs / 1000);
      audio.playbackRate = playbackRateRef.current;
      audio.muted = mutedRef.current;

      if (loadedAudioKeyRef.current !== audioKey) {
        loadedAudioKeyRef.current = audioKey;
        audio.src = url;
        const onLoaded = () => {
          audio.removeEventListener('loadedmetadata', onLoaded);
          if (targetSec > 0.05 && Number.isFinite(audio.duration)) {
            audio.currentTime = Math.min(targetSec, Math.max(0, audio.duration - 0.1));
          }
          if (isPlayingRef.current) {
            void audio.play().catch(() => {});
          }
        };
        audio.addEventListener('loadedmetadata', onLoaded);
        audio.load();
      } else {
        if (Math.abs(audio.currentTime - targetSec) > 0.25 && Number.isFinite(audio.duration)) {
          audio.currentTime = Math.min(targetSec, Math.max(0, audio.duration - 0.1));
        }
        if (isPlayingRef.current && audio.paused) {
          void audio.play().catch(() => {});
        }
      }
    },
    [beats, getBeatAudioUrl],
  );

  const stopPlayback = useCallback(() => {
    isPlayingRef.current = false;
    setIsPlaying(false);
    audioRef.current?.pause();
    postParentEvent('alv:pause', {
      projectId: project.id,
      currentMs: Math.round(currentMsRef.current),
      durationMs: totalDurationMs,
    });
  }, [project.id, totalDurationMs]);

  const startPlayback = useCallback(() => {
    if (beats.length === 0) return;
    let startMs = currentMsRef.current;
    // First Play from default preview position OR from end -> cleanly rewind to 00:00!
    if (isDefaultPreviewRef.current || startMs >= totalDurationMs - 200) {
      startMs = 0;
      isDefaultPreviewRef.current = false;
      currentMsRef.current = 0;
      setCurrentMs(0);
    }
    isPlayingRef.current = true;
    setIsPlaying(true);
    const resolved = resolveAtMs(startMs);
    playBeatAudio(resolved.beatIndex, resolved.localMs);
    postParentEvent('alv:play', {
      projectId: project.id,
      currentMs: Math.round(startMs),
      durationMs: totalDurationMs,
      beatIndex: resolved.beatIndex,
    });
  }, [beats.length, totalDurationMs, resolveAtMs, playBeatAudio, project.id]);

  const seekToMs = useCallback(
    (targetMs: number) => {
      const clamped = Math.max(0, Math.min(totalDurationMs, targetMs));
      isDefaultPreviewRef.current = false;
      audioEndedAtPerfRef.current = null;
      lastPreloadedBeatIdRef.current = null;
      currentMsRef.current = clamped;
      setCurrentMs(clamped);
      const resolved = resolveAtMs(clamped);
      if (isPlayingRef.current) {
        playBeatAudio(resolved.beatIndex, resolved.localMs);
      }
    },
    [totalDurationMs, resolveAtMs, playBeatAudio],
  );

  const goToBeat = useCallback(
    (index: number) => {
      const safeIdx = Math.max(0, Math.min(beats.length - 1, index));
      const ms = beatStarts[safeIdx] ?? 0;
      seekToMs(ms);
    },
    [beats.length, beatStarts, seekToMs],
  );

  // Master Audio-Locked 60fps Playback Loop
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      if (!isPlayingRef.current) return;
      const dt = Math.min(100, Math.max(0, now - lastTs));
      lastTs = now;

      const resolved = resolveAtMs(currentMsRef.current);
      const beat = resolved.beat;
      const beatDur = Math.max(1000, beat?.durationMs || 5000);
      const audio = audioRef.current;
      const hasAudio = Boolean(getBeatAudioUrl(beat));

      let nextMs = currentMsRef.current;

      if (hasAudio && audio && loadedAudioKeyRef.current.startsWith(`${resolved.beatIndex}:`)) {
        const beatEndMs = resolved.beatStartMs + beatDur;
        if (audio.ended) {
          // Calm 650ms breathing pause after voice ends so viewers absorb the full slide before transitioning
          if (audioEndedAtPerfRef.current === null) {
            audioEndedAtPerfRef.current = now;
          }
          const holdElapsed = now - audioEndedAtPerfRef.current;
          if (holdElapsed < BEAT_BREATHING_PAUSE_MS) {
            nextMs = Math.min(beatEndMs - 16, currentMsRef.current + dt * playbackRateRef.current);
          } else {
            audioEndedAtPerfRef.current = null;
            if (resolved.beatIndex + 1 < beats.length) {
              const nextBeatStart = beatStarts[resolved.beatIndex + 1] ?? totalDurationMs;
              nextMs = nextBeatStart;
              currentMsRef.current = nextMs;
              setCurrentMs(nextMs);
              playBeatAudio(resolved.beatIndex + 1, 0);
              rafId = requestAnimationFrame(tick);
              return;
            } else {
              currentMsRef.current = totalDurationMs;
              setCurrentMs(totalDurationMs);
              isPlayingRef.current = false;
              setIsPlaying(false);
              postParentEvent('alv:ended', {
                projectId: project.id,
                completed: true,
                durationMs: totalDurationMs,
              });
              return;
            }
          }
        } else if (!audio.paused && Number.isFinite(audio.currentTime)) {
          audioEndedAtPerfRef.current = null;
          // 60fps Audio-Smoothed PLL clock: eliminates audio.currentTime staircase stutter!
          const actualDurMs =
            Number.isFinite(audio.duration) && audio.duration > 0.3
              ? audio.duration * 1000
              : beatDur;
          const ratioInBeat = Math.min(0.998, (audio.currentTime * 1000) / Math.max(1000, actualDurMs));
          const targetAudioMs = resolved.beatStartMs + ratioInBeat * beatDur;
          nextMs = advanceSmoothAudioClock({
            prevMs: currentMsRef.current,
            dtMs: dt * playbackRateRef.current,
            audioMs: targetAudioMs,
            beatStartMs: resolved.beatStartMs,
            beatEndMs,
          });
        }
      } else {
        // Silent beat fallback: wall-clock advance
        nextMs = currentMsRef.current + dt * playbackRateRef.current;
        if (nextMs >= totalDurationMs) {
          currentMsRef.current = totalDurationMs;
          setCurrentMs(totalDurationMs);
          isPlayingRef.current = false;
          setIsPlaying(false);
          postParentEvent('alv:ended', {
            projectId: project.id,
            completed: true,
            durationMs: totalDurationMs,
          });
          return;
        }
        const nextResolved = resolveAtMs(nextMs);
        if (nextResolved.beatIndex !== resolved.beatIndex) {
          playBeatAudio(nextResolved.beatIndex, nextResolved.localMs);
        }
      }

      currentMsRef.current = nextMs;
      setCurrentMs(nextMs);

      if (now - lastProgressSentAtRef.current >= 500) {
        lastProgressSentAtRef.current = now;
        postParentEvent('alv:progress', {
          projectId: project.id,
          currentMs: Math.round(nextMs),
          durationMs: totalDurationMs,
          percent: Math.round((nextMs / totalDurationMs) * 100),
          beatIndex: resolved.beatIndex,
        });
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, beats, beatStarts, totalDurationMs, project.id, resolveAtMs, getBeatAudioUrl, playBeatAudio]);

  // Listen for inbound postMessage commands from host website / LMS
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      const data = e.data;
      if (!data || typeof data !== 'object' || typeof data.type !== 'string') return;
      switch (data.type) {
        case 'alv:play':
          startPlayback();
          break;
        case 'alv:pause':
          stopPlayback();
          break;
        case 'alv:seek':
          if (typeof data.ms === 'number') seekToMs(data.ms);
          break;
        case 'alv:goToBeat':
          if (typeof data.index === 'number') goToBeat(data.index);
          break;
        case 'alv:setSubtitle':
          if (['vi', 'en', 'ja', 'zh', 'bilingual', 'bilingual-ja', 'bilingual-zh', 'off'].includes(data.mode)) {
            setSubMode(data.mode);
          }
          break;
        case 'alv:setRate':
          if (typeof data.rate === 'number') {
            const clamped = Math.max(0.75, Math.min(1.5, data.rate));
            playbackRateRef.current = clamped;
            setPlaybackRate(clamped);
            if (audioRef.current) audioRef.current.playbackRate = clamped;
          }
          break;
        case 'alv:setRatio':
          if (data.ratio === '16:9' || data.ratio === '9:16') {
            setRatio(data.ratio);
          }
          break;
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [startPlayback, stopPlayback, seekToMs, goToBeat]);

  // Track fullscreen state + auto-hide idle overlay controls while playing in fullscreen
  useEffect(() => {
    const onFs = () => {
      const nativeActive = Boolean(
        document.fullscreenElement ||
          (document as Document & { webkitFullscreenElement?: Element | null }).webkitFullscreenElement,
      );
      setIsFullscreen(nativeActive);
      if (!nativeActive) setFsIdle(false);
    };
    document.addEventListener('fullscreenchange', onFs);
    document.addEventListener('webkitfullscreenchange', onFs);
    return () => {
      document.removeEventListener('fullscreenchange', onFs);
      document.removeEventListener('webkitfullscreenchange', onFs);
    };
  }, []);

  const scheduleFsIdle = useCallback(() => {
    if (fsIdleTimerRef.current) {
      window.clearTimeout(fsIdleTimerRef.current);
      fsIdleTimerRef.current = null;
    }
    if (!isFullscreen || !isPlaying || showToc) {
      setFsIdle(false);
      return;
    }
    fsIdleTimerRef.current = window.setTimeout(() => {
      setFsIdle(true);
    }, 2600);
  }, [isFullscreen, isPlaying, showToc]);

  const wakeFsControls = useCallback(() => {
    setFsIdle(false);
    scheduleFsIdle();
  }, [scheduleFsIdle]);

  useEffect(() => {
    scheduleFsIdle();
    return () => {
      if (fsIdleTimerRef.current) window.clearTimeout(fsIdleTimerRef.current);
    };
  }, [scheduleFsIdle]);

  const toggleFullscreen = () => {
    const docAny = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const rootAny = rootRef.current as (HTMLDivElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    }) | null;

    if (!isFullscreen) {
      const req = rootAny?.requestFullscreen || rootAny?.webkitRequestFullscreen;
      if (req && rootAny) {
        try {
          const p = req.call(rootAny);
          if (p && typeof (p as Promise<void>).catch === 'function') {
            (p as Promise<void>).catch(() => setIsFullscreen(true));
          }
          return;
        } catch {
          // Fallback to pseudo-fullscreen (e.g. iPhone Safari)
        }
      }
      setIsFullscreen(true);
    } else {
      setFsIdle(false);
      if (document.fullscreenElement || docAny.webkitFullscreenElement) {
        const ex = document.exitFullscreen || docAny.webkitExitFullscreen;
        if (ex) {
          try {
            void ex.call(document);
          } catch {
            // ignore
          }
        }
      }
      setIsFullscreen(false);
    }
  };

  const handleShareLink = async () => {
    if (typeof window === 'undefined') return;
    const shareUrl = `${window.location.origin}/embed/${project.id}`;
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) {
      try {
        const ta = document.createElement('textarea');
        ta.value = shareUrl;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        // ignore
      }
    }
    if (window.matchMedia?.('(pointer: coarse)').matches && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: project.title, url: shareUrl });
      } catch {
        // user cancelled native share
      }
    }
    setShareCopied(true);
    if (shareTimerRef.current) window.clearTimeout(shareTimerRef.current);
    shareTimerRef.current = window.setTimeout(() => setShareCopied(false), 2300);
  };

  const cycleSubMode = () => {
    const order: Array<SubtitleLanguageMode | 'off'> = ['vi', 'bilingual', 'en', 'ja', 'off'];
    const idx = order.indexOf(subMode);
    setSubMode(order[(idx + 1) % order.length]);
  };

  const cycleRate = () => {
    const rates = [0.85, 1.0, 1.15, 1.25, 1.5];
    const idx = rates.findIndex((r) => Math.abs(r - playbackRate) < 0.03);
    const next = rates[(idx + 1) % rates.length];
    playbackRateRef.current = next;
    setPlaybackRate(next);
    if (audioRef.current) audioRef.current.playbackRate = next;
  };

  const toggleMute = () => {
    const next = !muted;
    mutedRef.current = next;
    setMuted(next);
    if (audioRef.current) audioRef.current.muted = next;
  };

  const progressPct = Math.min(100, Math.max(0, (currentMs / totalDurationMs) * 100));

  return (
    <div
      ref={rootRef}
      className={`emb-shell${isFullscreen ? ' is-fs' : ''}${isFullscreen && fsIdle ? ' fs-idle' : ''}`}
      onMouseMove={() => {
        if (isFullscreen) wakeFsControls();
      }}
      onTouchStart={() => {
        if (isFullscreen) wakeFsControls();
      }}
    >
      <style>{`
        .emb-shell {
          width: 100vw;
          height: 100vh;
          height: 100dvh;
          background: #060913;
          color: #f8fafc;
          display: flex;
          flex-direction: column;
          position: relative;
          overflow: hidden;
          user-select: none;
          font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", Roboto, sans-serif;
        }
        .emb-topbar {
          height: 42px;
          padding: 0 14px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          background: rgba(9, 13, 24, 0.86);
          border-bottom: 1px solid rgba(255, 255, 255, 0.08);
          flex-shrink: 0;
          z-index: 30;
          transition: opacity 0.25s ease;
        }
        .emb-title-wrap {
          display: flex;
          align-items: center;
          gap: 8px;
          min-width: 0;
        }
        .emb-title-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: ${theme.accent};
          box-shadow: 0 0 8px ${theme.accent};
          flex-shrink: 0;
        }
        .emb-title {
          font-size: 13px;
          font-weight: 600;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          color: rgba(248, 250, 252, 0.94);
        }
        .emb-top-actions {
          display: flex;
          align-items: center;
          gap: 6px;
          flex-shrink: 0;
        }
        .emb-top-right {
          display: inline-flex;
          align-items: center;
          gap: 5px;
        }
        .emb-seg {
          display: inline-flex;
          align-items: center;
          padding: 2px;
          border-radius: 9px;
          background: rgba(255, 255, 255, 0.06);
          border: 1px solid rgba(255, 255, 255, 0.09);
          gap: 2px;
        }
        .emb-seg-btn {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          height: 24px;
          padding: 0 8px;
          border: 0;
          border-radius: 7px;
          background: transparent;
          color: rgba(226, 232, 240, 0.68);
          font-size: 11px;
          font-weight: 600;
          cursor: pointer;
        }
        .emb-seg-btn.active {
          background: rgba(255, 255, 255, 0.18);
          color: #ffffff;
        }
        .emb-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 5px;
          height: 28px;
          padding: 0 9px;
          border-radius: 8px;
          border: 1px solid rgba(255, 255, 255, 0.11);
          background: rgba(255, 255, 255, 0.06);
          color: rgba(248, 250, 252, 0.9);
          font-size: 11.5px;
          font-weight: 600;
          cursor: pointer;
          white-space: nowrap;
        }
        .emb-btn:hover { background: rgba(255, 255, 255, 0.14); color: #fff; }
        .emb-btn.active { background: rgba(56, 189, 248, 0.18); border-color: rgba(56, 189, 248, 0.36); color: #fff; }
        .emb-btn.copied { background: rgba(16, 185, 129, 0.22); border-color: rgba(52, 211, 153, 0.5); color: #6ee7b7; }
        .emb-icon-btn { width: 30px; height: 28px; padding: 0; }
        .emb-fs-exit-top { display: none; }
        .emb-stage-wrap {
          flex: 1;
          min-height: 0;
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 8px 10px;
          background: #060913;
        }
        .emb-stage-frame {
          position: relative;
          max-width: 100%;
          max-height: 100%;
          border-radius: 12px;
          overflow: hidden;
          background: ${theme.bgTop};
          box-shadow: 0 18px 46px rgba(0, 0, 0, 0.56);
        }
        .emb-controls {
          padding: 5px 14px 9px;
          background: rgba(9, 13, 24, 0.88);
          border-top: 1px solid rgba(255, 255, 255, 0.08);
          flex-shrink: 0;
          z-index: 30;
          transition: opacity 0.25s ease;
        }
        .emb-ctrl-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          flex-wrap: nowrap;
        }
        .emb-ctrl-left {
          display: flex;
          align-items: center;
          gap: 6px;
          min-width: 0;
        }
        .emb-ctrl-right {
          display: flex;
          align-items: center;
          gap: 6px;
          flex-shrink: 0;
        }
        .emb-play-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 5px;
          height: 30px;
          padding: 0 13px;
          border-radius: 999px;
          border: 1px solid rgba(255, 255, 255, 0.22);
          background: linear-gradient(135deg, ${theme.accent} 0%, #2563eb 100%);
          color: #fff;
          font-size: 11.5px;
          font-weight: 700;
          cursor: pointer;
          flex-shrink: 0;
        }
        .emb-time {
          font-size: 11px;
          color: #cbd5e1;
          font-variant-numeric: tabular-nums;
          white-space: nowrap;
          flex-shrink: 0;
        }
        .emb-scene-name {
          font-size: 11px;
          color: #94a3b8;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          padding-left: 8px;
          border-left: 1px solid rgba(255, 255, 255, 0.12);
        }
        .emb-share-toast {
          position: fixed;
          top: 48px;
          left: 50%;
          transform: translateX(-50%);
          z-index: 60;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 6px 14px;
          border-radius: 999px;
          background: rgba(16, 185, 129, 0.96);
          color: #022c22;
          font-size: 11.5px;
          font-weight: 700;
          box-shadow: 0 10px 26px rgba(0, 0, 0, 0.45);
        }
        @media (max-width: 640px) {
          .emb-topbar { height: 38px; padding: 0 8px; }
          .emb-title-wrap { display: none; }
          .emb-top-actions { width: 100%; justify-content: space-between; gap: 5px; }
          .emb-lbl-sm { display: none; }
          .emb-stage-wrap { padding: 4px; }
          .emb-stage-frame { border-radius: 10px; }
          .emb-controls { padding: 4px 10px 8px; }
          .emb-play-btn { width: 30px; height: 30px; padding: 0; }
          .emb-play-btn span { display: none; }
          .emb-btn { height: 28px; padding: 0 7px; font-size: 11px; }
          .emb-icon-btn { width: 28px; height: 28px; padding: 0; }
          .emb-time { font-size: 10.5px; }
          .emb-ctrl-left, .emb-ctrl-right { gap: 4px; }
          .emb-scene-name { display: none; }
        }
        .emb-shell.is-fs { background: #000; }
        .emb-shell.is-fs .emb-stage-wrap { position: absolute; inset: 0; padding: 0 !important; background: #000; }
        .emb-shell.is-fs .emb-stage-frame { border-radius: 0 !important; box-shadow: none !important; }
        .emb-shell.is-fs .emb-topbar {
          position: absolute; top: 0; left: 0; right: 0; height: 48px; padding: 6px 14px 10px;
          background: linear-gradient(180deg, rgba(3, 7, 16, 0.78) 0%, rgba(3, 7, 16, 0.25) 68%, transparent 100%);
          border-bottom: none;
        }
        .emb-shell.is-fs .emb-controls {
          position: absolute; bottom: 0; left: 0; right: 0; padding: 16px 14px 10px;
          background: linear-gradient(0deg, rgba(3, 7, 16, 0.86) 0%, rgba(3, 7, 16, 0.4) 68%, transparent 100%);
          border-top: none;
        }
        .emb-shell.is-fs .emb-btn { background: rgba(15, 23, 42, 0.54); border-color: rgba(255, 255, 255, 0.16); backdrop-filter: blur(12px); }
        .emb-shell.is-fs.fs-idle .emb-topbar,
        .emb-shell.is-fs.fs-idle .emb-controls { opacity: 0; pointer-events: none; }
        .emb-shell.is-fs.fs-idle { cursor: none; }
        @media (max-width: 640px) {
          .emb-shell.is-fs .emb-topbar { height: auto; padding: max(10px, env(safe-area-inset-top)) 10px 14px; }
          .emb-shell.is-fs .emb-seg,
          .emb-shell.is-fs .emb-chapters-btn,
          .emb-shell.is-fs .emb-skip-btn,
          .emb-shell.is-fs .emb-fs-bottom-btn { display: none !important; }
          .emb-shell.is-fs .emb-top-actions { justify-content: flex-end; }
          .emb-shell.is-fs .emb-fs-exit-top { display: inline-flex; }
          .emb-shell.is-fs .emb-btn, .emb-shell.is-fs .emb-icon-btn { border-radius: 999px; height: 32px; min-width: 32px; background: rgba(10, 15, 28, 0.58); }
          .emb-shell.is-fs .emb-controls { padding: 14px 12px max(10px, env(safe-area-inset-bottom)); }
        }
      `}</style>
      <audio ref={audioRef} preload="auto" />

      {shareCopied && (
        <div className="emb-share-toast" role="status">
          <Check size={14} />
          <span>Đã sao chép link chia sẻ!</span>
        </div>
      )}

      {/* Slim Top Bar */}
      {showBrand && (
        <div className="emb-topbar">
          <div className="emb-title-wrap">
            <span className="emb-title-dot" aria-hidden="true" />
            <span className="emb-title" title={project.title}>
              {project.title}
            </span>
          </div>

          <div className="emb-top-actions">
            <div className="emb-seg" role="group" aria-label="Tỷ lệ khung hình">
              <button
                type="button"
                onClick={() => setRatio('16:9')}
                className={`emb-seg-btn${ratio === '16:9' ? ' active' : ''}`}
                title="Khung ngang 16:9"
              >
                <Monitor size={12} />
                <span>16:9</span>
              </button>
              <button
                type="button"
                onClick={() => setRatio('9:16')}
                className={`emb-seg-btn${ratio === '9:16' ? ' active' : ''}`}
                title="Khung dọc 9:16"
              >
                <Smartphone size={12} />
                <span>9:16</span>
              </button>
            </div>
            <div className="emb-top-right">
              <button
                type="button"
                onClick={() => void handleShareLink()}
                className={`emb-btn${shareCopied ? ' copied' : ''}`}
                title="Chia sẻ link bài giảng"
              >
                {shareCopied ? <Check size={13} /> : <Share2 size={13} />}
                <span className="emb-lbl-sm">{shareCopied ? 'Đã copy' : 'Chia sẻ'}</span>
              </button>
              <button
                type="button"
                onClick={cycleSubMode}
                className={`emb-btn${subMode !== 'off' ? ' active' : ''}`}
                title="Đổi phụ đề"
              >
                <Subtitles size={13} />
                <span className="emb-lbl-sm">{subMode === 'off' ? 'Tắt' : subMode.toUpperCase()}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowEvidence((prev) => {
                    const next = !prev;
                    if (next) {
                      if (isPlaying) stopPlayback();
                      setShowToc(false);
                    }
                    return next;
                  });
                }}
                className={`emb-btn emb-chapters-btn${showEvidence ? ' active' : ''}`}
                title="Nguồn tài liệu & giả định mô hình"
              >
                <ShieldCheck size={13} />
                <span className="emb-lbl-sm">Nguồn</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowToc((v) => {
                    const next = !v;
                    if (next) setShowEvidence(false);
                    return next;
                  });
                }}
                className={`emb-btn emb-chapters-btn${showToc ? ' active' : ''}`}
                title="Mục lục các cảnh"
              >
                <List size={13} />
                <span className="emb-lbl-sm">Mục lục</span>
              </button>
              <button
                type="button"
                onClick={toggleFullscreen}
                className="emb-btn emb-icon-btn emb-fs-exit-top"
                title="Thoát toàn màn hình"
              >
                <Minimize2 size={14} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Stage */}
      <div
        ref={stageWrapRef}
        className="emb-stage-wrap"
        onClick={() => {
          if (!isFullscreen || !isPlaying) return;
          if (fsIdle) wakeFsControls();
          else setFsIdle(true);
        }}
      >
        <div
          ref={stageFrameRef}
          className="emb-stage-frame"
          style={
            stageFrameSize.w > 20 && stageFrameSize.h > 20
              ? {
                  width: `${stageFrameSize.w}px`,
                  height: `${stageFrameSize.h}px`,
                }
              : {
                  width: ratio === '16:9' ? '100%' : 'auto',
                  height: ratio === '9:16' ? '100%' : 'auto',
                  aspectRatio: ratio === '9:16' ? '9 / 16' : '16 / 9',
                }
          }
        >
          {(() => {
            const logicalW = ratio === '9:16' ? 540 : 960;
            const logicalH = ratio === '9:16' ? 960 : 540;
            const hasMeasuredFrame = stageFrameSize.w > 20 && stageFrameSize.h > 20;
            const iframeScale = hasMeasuredFrame
              ? Math.min(stageFrameSize.w / logicalW, stageFrameSize.h / logicalH)
              : 1;
            const iframeOffsetX = hasMeasuredFrame
              ? Math.round((stageFrameSize.w - logicalW * iframeScale) / 2)
              : 0;
            const iframeOffsetY = hasMeasuredFrame
              ? Math.round((stageFrameSize.h - logicalH * iframeScale) / 2)
              : 0;
            const isActH5 = activeBeat?.visualMode === 'h5-scene' && Boolean(activeBeat.h5Html);
            const outBeat = transitionState?.outgoing ? beats[transitionState.outgoing.beatIndex] : null;
            const isOutCanvas = Boolean(outBeat) && !(outBeat!.visualMode === 'h5-scene' && Boolean(outBeat!.h5Html));
            const canvasLayer = !isActH5
              ? transitionState?.active ?? null
              : isOutCanvas
                ? transitionState?.outgoing ?? null
                : null;
            return (
              <>
                <canvas
                  ref={canvasRef}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                    visibility: canvasLayer ? 'visible' : 'hidden',
                    opacity: canvasLayer ? canvasLayer.opacity : 0,
                    transform: canvasLayer ? formatLayerTransformCss(canvasLayer) : 'translate3d(0, 0, 0) scale(1)',
                    zIndex: canvasLayer ? canvasLayer.zIndex : 0,
                    willChange: 'opacity, transform',
                  }}
                />
                {h5Beats.map((b) => {
                  const isAct = singleStageSim || (isActH5 && transitionState?.active.beatId === b.id);
                  const isOut = !singleStageSim && Boolean(transitionState?.outgoing) && transitionState!.outgoing!.beatId === b.id;
                  const layer = singleStageSim
                    ? { opacity: 1, zIndex: 3 }
                    : isAct
                      ? transitionState!.active
                      : isOut
                        ? transitionState!.outgoing!
                        : null;
                  const bIdx = beats.findIndex((x) => x.id === b.id);
                  return (
                    <div
                      key={`${b.id}-${ratio}`}
                      style={{
                        position: 'absolute',
                        inset: 0,
                        overflow: 'hidden',
                        background: theme.bgTop,
                        visibility: layer ? 'visible' : 'hidden',
                        opacity: layer ? layer.opacity : 0,
                        transform: singleStageSim
                          ? 'translate3d(0, 0, 0) scale(1)'
                          : layer
                            ? formatLayerTransformCss(layer as Parameters<typeof formatLayerTransformCss>[0])
                            : 'translate3d(0, 0, 0) scale(1)',
                        zIndex: layer ? layer.zIndex : 0,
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
                        title={b.title || 'H5 Scene'}
                        sandbox="allow-scripts"
                        onLoad={() => {
                          const targetFrac = singleStageSim
                            ? resolveSimulationGlobalFrac(beats, activeBeatIndex, currentResolved.localFrac)
                            : b.id === activeBeat?.id
                              ? currentResolved.localFrac
                              : bIdx > activeBeatIndex
                                ? 0
                                : 1;
                          seekH5Iframe(b.id, targetFrac);
                        }}
                        style={
                          hasMeasuredFrame
                            ? {
                                position: 'absolute',
                                top: `${iframeOffsetY}px`,
                                left: `${iframeOffsetX}px`,
                                width: `${logicalW}px`,
                                height: `${logicalH}px`,
                                transform: `scale(${iframeScale})`,
                                transformOrigin: '0 0',
                                border: 0,
                                background: theme.bgTop,
                                display: 'block',
                              }
                            : {
                                position: 'absolute',
                                inset: 0,
                                width: '100%',
                                height: '100%',
                                border: 0,
                                background: theme.bgTop,
                                display: 'block',
                              }
                        }
                      />
                    </div>
                  );
                })}
              </>
            );
          })()}

          {/* Subtle top slide progress indicator */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: 3,
              background: 'rgba(255,255,255,0.1)',
              zIndex: 8,
              pointerEvents: 'none',
            }}
          >
            <div
              style={{
                height: '100%',
                width: `${progressPct}%`,
                background: theme.accent,
                transition: 'width 80ms linear',
              }}
            />
          </div>

          {/* Live word-by-word subtitle overlay for H5 scenes across all 10 presets */}
          {activeBeat && activeBeat.visualMode === 'h5-scene' && (
            <StyledSubtitleOverlay
              beat={activeBeat}
              localMs={currentResolved.localMs}
              preset={project.subtitlePreset}
              subtitleMode={subMode}
              theme={theme}
              bottomPct={project.subtitleBottomPct ?? 4}
            />
          )}

          {/* Keep paused 3D CAD simulations and experiment controls freely interactive (orbit/click). */}
          {!isPlaying &&
            !(singleStageSim && /Cad3DViz|Cyber3DViz|ThreeViz/i.test(project.sharedStageHtml || '')) &&
            !(activeBeat?.visualMode === 'h5-scene' && /Cad3DViz|Cyber3DViz/i.test(activeBeat.h5Html || '')) &&
            !(activeBeat?.visualMode === 'h5-scene' && hasLearningControls(activeBeat.h5Html || '')) && (
            <div
              onClick={startPlayback}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') startPlayback();
              }}
              style={{
                position: 'absolute',
                inset: 0,
                zIndex: 12,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                cursor: 'pointer',
                background: 'rgba(7, 12, 24, 0.16)',
              }}
            >
              <div
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 999,
                  background: 'rgba(15, 23, 42, 0.84)',
                  border: '2px solid rgba(56, 189, 248, 0.85)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 10px 28px rgba(0, 0, 0, 0.5)',
                }}
              >
                <Play size={24} fill="#38bdf8" color="#38bdf8" style={{ marginLeft: 3 }} />
              </div>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  padding: '3px 10px',
                  borderRadius: 999,
                  background: 'rgba(15, 23, 42, 0.85)',
                  border: '1px solid rgba(148, 163, 184, 0.28)',
                  color: '#e2e8f0',
                }}
              >
                Nhấn để phát có âm thanh
              </span>
            </div>
          )}

          {/* Slide-over Table of Contents */}
          {showToc && (
            <div
              style={{
                position: 'absolute',
                top: 8,
                right: 8,
                bottom: 8,
                width: Math.min(300, 280),
                maxWidth: '82%',
                zIndex: 20,
                background: 'rgba(10, 16, 30, 0.96)',
                border: '1px solid rgba(148, 163, 184, 0.22)',
                borderRadius: 12,
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
                backdropFilter: 'blur(12px)',
              }}
            >
              <div
                style={{
                  padding: '10px 12px',
                  borderBottom: '1px solid rgba(148,163,184,0.16)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                <span>Mục lục ({beats.length} cảnh)</span>
                <button
                  type="button"
                  onClick={() => setShowToc(false)}
                  style={{ background: 'none', border: 0, color: '#94a3b8', cursor: 'pointer' }}
                >
                  <X size={15} />
                </button>
              </div>
              <div style={{ flex: 1, overflowY: 'auto', padding: 6 }}>
                {beats.map((b, i) => {
                  const isCur = i === activeBeatIndex;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        goToBeat(i);
                        setShowToc(false);
                      }}
                      style={{
                        width: '100%',
                        textAlign: 'left',
                        padding: '8px 10px',
                        borderRadius: 8,
                        marginBottom: 4,
                        border: isCur ? '1px solid rgba(56,189,248,0.5)' : '1px solid transparent',
                        background: isCur ? 'rgba(56,189,248,0.16)' : 'transparent',
                        color: isCur ? '#f8fafc' : '#cbd5e1',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        fontSize: 12,
                      }}
                    >
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {i + 1}. {b.title}
                      </span>
                      <span style={{ fontSize: 10, color: '#94a3b8', flexShrink: 0 }}>
                        {fmtClock(beatStarts[i] ?? 0)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Slide-over Evidence & Assumptions Drawer */}
          {showEvidence && (
            <div
              style={{
                position: 'absolute',
                top: 8,
                right: 8,
                bottom: 8,
                width: Math.min(310, 295),
                maxWidth: '86%',
                zIndex: 21,
                background: 'rgba(10, 16, 30, 0.96)',
                border: '1px solid rgba(148, 163, 184, 0.24)',
                borderRadius: 12,
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
                backdropFilter: 'blur(12px)',
              }}
            >
              <div
                style={{
                  padding: '10px 12px',
                  borderBottom: '1px solid rgba(148,163,184,0.16)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <ShieldCheck size={14} color="#34d399" />
                  <span>Nguồn &amp; Giả định</span>
                </span>
                <button
                  type="button"
                  onClick={() => setShowEvidence(false)}
                  style={{ background: 'none', border: 0, color: '#94a3b8', cursor: 'pointer' }}
                >
                  <X size={15} />
                </button>
              </div>
              <div style={{ flex: 1, overflowY: 'auto', padding: 10, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 11.5 }}>
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '4px 9px',
                    borderRadius: 999,
                    fontSize: 10.5,
                    fontWeight: 700,
                    width: 'fit-content',
                    background: project.reviewedByTeacher ? 'rgba(16,185,129,0.16)' : 'rgba(245,158,11,0.14)',
                    color: project.reviewedByTeacher ? '#6ee7b7' : '#fcd34d',
                    border: project.reviewedByTeacher ? '1px solid rgba(16,185,129,0.34)' : '1px solid rgba(245,158,11,0.32)',
                  }}
                >
                  {project.reviewedByTeacher ? '✓ Giảng viên đã kiểm duyệt' : 'ℹ Bản xem trước mô hình'}
                </div>

                {activeBeat && (
                  <div style={{ padding: 9, borderRadius: 9, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
                    <div style={{ fontSize: 10, fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', marginBottom: 4 }}>
                      Mốc đang xem ({activeBeatIndex + 1}/{beats.length})
                    </div>
                    <div style={{ fontWeight: 700, color: '#f8fafc', marginBottom: 4 }}>{activeBeat.title}</div>
                    {activeBeat.engineHint && (
                      <div style={{ fontSize: 10.5, color: '#93c5fd', marginBottom: 3 }}>
                        Động cơ: {activeBeat.engineHint}
                      </div>
                    )}
                    {(activeBeat.sourceRef || activeBeat.sourceAnchor) && (
                      <div style={{ fontSize: 10.5, color: '#cbd5e1', marginBottom: 4 }}>
                        Vị trí nguồn: {[activeBeat.sourceRef, activeBeat.sourceAnchor].filter(Boolean).join(' · ')}
                      </div>
                    )}
                    {activeBeat.sourceExcerpt && (
                      <div style={{ fontSize: 11, color: '#e2e8f0', borderLeft: `2px solid ${theme.accent}`, paddingLeft: 7, lineHeight: 1.45 }}>
                        {activeBeat.sourceExcerpt.slice(0, 240)}
                      </div>
                    )}
                  </div>
                )}

                {(project.assets?.length ?? 0) > 0 && (
                  <div style={{ padding: 9, borderRadius: 9, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
                    <div style={{ fontSize: 10, fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', marginBottom: 4 }}>
                      Tài liệu gốc đính kèm ({project.assets.length})
                    </div>
                    <ul style={{ margin: 0, paddingLeft: 16, color: '#cbd5e1', lineHeight: 1.45 }}>
                      {project.assets.map((a) => (
                        <li key={a.id} style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                          {a.name}
                          {a.sourceCoverage?.totalPages ? ` (${a.sourceCoverage.totalPages} trang)` : ''}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div style={{ padding: 9, borderRadius: 9, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
                  <div style={{ fontSize: 10, fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', marginBottom: 4 }}>
                    Phạm vi &amp; Giả định mô hình
                  </div>
                  <ul style={{ margin: 0, paddingLeft: 16, color: '#cbd5e1', lineHeight: 1.45 }}>
                    <li>
                      {(project.assets || []).some((a) => Boolean(a.extractedText && a.extractedText.trim().length > 20))
                        ? 'Đối chứng trực tiếp từ học liệu gốc giảng viên đính kèm.'
                        : 'Mô phỏng nguyên lý khoa học — thông số chuẩn hóa phục vụ giảng dạy.'}
                    </li>
                    {singleStageSim && (
                      <li>1 sân khấu xuyên suốt đồng bộ 0ms theo thời lượng giọng đọc; hỗ trợ xoay 3D tự do khi tạm dừng.</li>
                    )}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Controls Bar */}
      {showControls && (
        <div className="emb-controls">
          {/* Scrubber with beat segments */}
          <div
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
              seekToMs(frac * totalDurationMs);
            }}
            style={{
              height: 12,
              display: 'flex',
              alignItems: 'center',
              cursor: 'pointer',
              marginBottom: 5,
            }}
          >
            <div
              style={{
                position: 'relative',
                width: '100%',
                height: 4,
                borderRadius: 999,
                background: 'rgba(255, 255, 255, 0.18)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  height: '100%',
                  width: `${progressPct}%`,
                  background: `linear-gradient(90deg, ${theme.accent}, #6366f1)`,
                }}
              />
            </div>
          </div>

          <div className="emb-ctrl-row">
            <div className="emb-ctrl-left">
              <button
                type="button"
                onClick={() => (isPlaying ? stopPlayback() : startPlayback())}
                className="emb-play-btn"
                aria-label={isPlaying ? 'Tạm dừng' : 'Phát'}
              >
                {isPlaying ? <Pause size={12} /> : <Play size={12} />}
                <span>{isPlaying ? 'Tạm dừng' : 'Phát'}</span>
              </button>
              <button
                type="button"
                onClick={() => goToBeat(activeBeatIndex - 1)}
                disabled={activeBeatIndex <= 0}
                className="emb-btn emb-icon-btn emb-skip-btn"
                style={{
                  opacity: activeBeatIndex <= 0 ? 0.45 : 1,
                  cursor: activeBeatIndex <= 0 ? 'not-allowed' : 'pointer',
                }}
                title="Cảnh trước"
              >
                <SkipBack size={13} />
              </button>
              <button
                type="button"
                onClick={() => goToBeat(activeBeatIndex + 1)}
                disabled={activeBeatIndex >= beats.length - 1}
                className="emb-btn emb-icon-btn emb-skip-btn"
                style={{
                  opacity: activeBeatIndex >= beats.length - 1 ? 0.45 : 1,
                  cursor: activeBeatIndex >= beats.length - 1 ? 'not-allowed' : 'pointer',
                }}
                title="Cảnh tiếp"
              >
                <SkipForward size={13} />
              </button>
              <span className="emb-time">
                {fmtClock(currentMs)} / {fmtClock(totalDurationMs)}
              </span>
              <span className="emb-scene-name">
                Cảnh {activeBeatIndex + 1}/{beats.length}
                {activeBeat?.title ? ` · ${activeBeat.title}` : ''}
              </span>
            </div>

            <div className="emb-ctrl-right">
              <button
                type="button"
                onClick={cycleRate}
                className="emb-btn"
                title="Tốc độ phát"
              >
                {playbackRate.toFixed(2).replace(/\.00$/, '.0')}x
              </button>
              <button
                type="button"
                onClick={toggleMute}
                className="emb-btn emb-icon-btn"
                style={{ color: muted ? '#f87171' : undefined }}
                title={muted ? 'Bật tiếng' : 'Tắt tiếng'}
              >
                {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
              </button>
              <button
                type="button"
                onClick={toggleFullscreen}
                className="emb-btn emb-icon-btn emb-fs-bottom-btn"
                title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
              >
                {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
