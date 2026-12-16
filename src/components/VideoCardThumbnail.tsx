'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Code2, Play } from 'lucide-react';
import {
  applyThemeToH5Html,
  computeSimulationPhaseStarts,
  getTotalDurationMs,
  getVideoTheme,
  isSingleStageSimulation,
  type LectureVideoProject,
  type VideoBeat,
} from '@/core/video-dsl';
import { renderExplainerFrame } from '@/components/ExplainerCanvasRenderer';
import { resolveChannelDna } from '@/core/channel-dna';

function formatYouTubeClock(ms: number): string {
  const sec = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/**
 * Picks the most visually representative beat of a project for the YouTube thumbnail:
 * 1) First beat if already H5
 * 2) First beat with an uploaded photo (if image-focus)
 * 3) First H5 animation beat
 * 4) First 2D diagram beat
 * 5) First beat fallback
 */
function pickHeroThumbnailBeat(project: LectureVideoProject): { beat: VideoBeat; index: number } | null {
  if (project.beats.length === 0) return null;
  const firstBeat = project.beats[0];
  if (firstBeat && firstBeat.visualMode === 'h5-scene' && Boolean(firstBeat.h5Html)) {
    return { beat: firstBeat, index: 0 };
  }

  const imgIdx = project.beats.findIndex(
    (b) =>
      b.visualMode === 'image-focus' &&
      Boolean(b.assetId) &&
      project.assets.some((a) => a.id === b.assetId && Boolean(a.dataUrl)),
  );
  if (imgIdx !== -1) return { beat: project.beats[imgIdx], index: imgIdx };

  const h5Idx = project.beats.findIndex((b) => b.visualMode === 'h5-scene' && Boolean(b.h5Html));
  if (h5Idx !== -1) return { beat: project.beats[h5Idx], index: h5Idx };

  const diagIdx = project.beats.findIndex((b) => b.visualMode === 'diagram-2d');
  if (diagIdx !== -1) return { beat: project.beats[diagIdx], index: diagIdx };

  return { beat: project.beats[0], index: 0 };
}

interface Props {
  project: LectureVideoProject;
  onClick?: () => void;
}

export const VideoCardThumbnail = React.memo(
  function VideoCardThumbnailInner({ project, onClick }: Props) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const [boxWidth, setBoxWidth] = useState(340);
    // Sticky IntersectionObserver: mount heavy iframe/canvas only once card approaches viewport,
    // and keep it mounted so scrolling back up never reloads or flickers!
    const [inViewport, setInViewport] = useState(false);

    const hero = useMemo(() => pickHeroThumbnailBeat(project), [project]);
    const theme = useMemo(() => getVideoTheme(project.themeId), [project.themeId]);
    const totalMs = useMemo(() => getTotalDurationMs(project.beats), [project.beats]);
    const h5Count = useMemo(
      () => project.beats.filter((b) => b.visualMode === 'h5-scene' && Boolean(b.h5Html || b.h5TemplateId)).length,
      [project.beats],
    );

    const isH5Hero = Boolean(hero && hero.beat.visualMode === 'h5-scene' && hero.beat.h5Html);
    const isPortrait = project.aspectRatio === '9:16';

    const heroBeatId = hero?.beat.id ?? '';
    const heroBeatHtml = hero?.beat.h5Html ?? '';
    const heroBeatNarration = hero?.beat.narration ?? '';
    const heroBeatDurationMs = hero?.beat.durationMs ?? 5000;
    const heroBeatAssetId = hero?.beat.assetId ?? '';
    const heroAssetDataUrl = useMemo(
      () =>
        heroBeatAssetId
          ? project.assets.find((a) => a.id === heroBeatAssetId && a.dataUrl)?.dataUrl ?? ''
          : '',
      [heroBeatAssetId, project.assets],
    );

    const beatTitlesKey = useMemo(() => project.beats.map((b) => b.title).join(' '), [project.beats]);

    // Memoize heavy applyThemeToH5Html ONCE per card revision so typing or resizing NEVER recomputes srcDoc!
    const themedSrcDoc = useMemo(() => {
      if (!inViewport || !isH5Hero || !heroBeatHtml) return null;
      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      const simStarts = isSingleStageSimulation(project) ? computeSimulationPhaseStarts(project.beats) : undefined;
      return applyThemeToH5Html(heroBeatHtml, project.themeId, {
        narration: heroBeatNarration,
        beatDurationMs: heroBeatDurationMs,
        gsapUrl: origin ? `${origin}/vendor/gsap.min.js` : undefined,
        mathVendorBaseUrl: origin ? `${origin}/vendor` : undefined,
        aspectRatio: project.aspectRatio,
        subtitleBottomPct: project.subtitleBottomPct ?? 3,
        brandPaletteId: project.brandPaletteId,
        channelDnaId: resolveChannelDna(project.domain, project.title, beatTitlesKey).id,
        artStyleId: project.artStyleId,
        simPhaseStarts: simStarts,
      });
    }, [
      inViewport,
      isH5Hero,
      heroBeatHtml,
      heroBeatNarration,
      heroBeatDurationMs,
      project.projectMode,
      project.beats,
      project.themeId,
      project.aspectRatio,
      project.subtitleBottomPct,
      project.brandPaletteId,
      project.domain,
      project.title,
      beatTitlesKey,
      project.artStyleId,
    ]);

    useEffect(() => {
      const el = containerRef.current;
      if (!el) return;
      const measure = () => {
        const w = Math.round(el.getBoundingClientRect().width);
        if (w > 40) {
          setBoxWidth((prev) => (Math.abs(prev - w) >= 2 ? w : prev));
        }
      };
      measure();
      let ro: ResizeObserver | null = null;
      if (typeof ResizeObserver !== 'undefined') {
        ro = new ResizeObserver(measure);
        ro.observe(el);
      }

      let io: IntersectionObserver | null = null;
      if (typeof IntersectionObserver !== 'undefined') {
        io = new IntersectionObserver(
          (entries) => {
            if (entries.some((entry) => entry.isIntersecting)) {
              setInViewport(true);
              io?.disconnect();
            }
          },
          { rootMargin: '280px 0px' },
        );
        io.observe(el);
      } else {
        setInViewport(true);
      }

      return () => {
        ro?.disconnect();
        io?.disconnect();
      };
    }, []);

    // Stable canvas redraw key — prevents blank-flash redraws when unrelated state updates!
    const canvasRenderFingerprint = `${project.id}:${project.updatedAt}:${heroBeatId}:${heroAssetDataUrl.length}:${project.themeId}:${project.artStyleId ?? ''}:${project.brandPaletteId ?? ''}:${project.aspectRatio}:${project.title}`;

    useEffect(() => {
      if (!inViewport || !hero || isH5Hero || !canvasRef.current) return;
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = isPortrait ? 360 : 640;
      const h = isPortrait ? 640 : 360;
      // Only resize canvas when dimensions truly changed (reassigning canvas.width wipes pixels blank -> flicker!)
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;

      let cancelled = false;
      const draw = (imgEl?: HTMLImageElement | null) => {
        if (cancelled) return;
        renderExplainerFrame({
          ctx,
          width: w,
          height: h,
          beat: hero.beat,
          beatIndex: hero.index,
          totalBeats: project.beats.length,
          progress: 0.58,
          aspectRatio: project.aspectRatio,
          themeId: project.themeId,
          artStyleId: project.artStyleId,
          brandPaletteId: project.brandPaletteId,
          subtitlePreset: project.subtitlePreset,
          subtitleMode: project.subtitleMode ?? 'vi',
          subtitleBottomPct: project.subtitleBottomPct ?? 3,
          imageElement: imgEl ?? null,
          projectTitle: project.title,
          domain: project.domain,
        });
      };

      if (heroAssetDataUrl) {
        const img = new Image();
        img.onload = () => draw(img);
        img.onerror = () => draw(null);
        img.src = heroAssetDataUrl;
      } else {
        draw(null);
      }
      return () => {
        cancelled = true;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [inViewport, isH5Hero, isPortrait, canvasRenderFingerprint]);

    return (
      <div
        ref={containerRef}
        onClick={onClick}
        className="group relative w-full aspect-video overflow-hidden cursor-pointer select-none"
        style={{
          background: `radial-gradient(circle at 50% 45%, ${theme.bgMid} 0%, #111318 100%)`,
          contain: 'layout paint style',
        }}
      >
        {/* Subtle themed blurred backdrop for 9:16 Reels inside 16:9 YouTube frame */}
        {isPortrait && (
          <div
            className="absolute inset-0 opacity-35"
            style={{
              background: `linear-gradient(135deg, ${theme.bgTop}, ${theme.bgBottom})`,
            }}
          />
        )}

        {/* Actual Live Video Frame (H5 scaled iframe OR Canvas 2D frame) */}
        <div className="absolute inset-0 flex items-center justify-center">
          {isH5Hero && hero?.beat.h5Html ? (
            <div
              className="relative overflow-hidden shadow-lg"
              style={
                isPortrait
                  ? {
                      width: '126px',
                      height: '224px',
                      borderRadius: '8px',
                      background: theme.bgTop,
                    }
                  : {
                      width: '100%',
                      height: '100%',
                      background: theme.bgTop,
                    }
              }
            >
              {themedSrcDoc ? (
                <iframe
                  key={`${project.id}:${project.updatedAt}:${heroBeatId}:${heroBeatHtml.length}`}
                  srcDoc={themedSrcDoc}
                  sandbox="allow-scripts"
                  title={project.title}
                  tabIndex={-1}
                  className="pointer-events-none border-0 block origin-top-left"
                  style={
                    isPortrait
                      ? {
                          width: '540px',
                          height: '960px',
                          transform: 'scale(0.2333)',
                        }
                      : {
                          width: '960px',
                          height: '540px',
                          transform: `scale(${(boxWidth / 960).toFixed(4)})`,
                        }
                  }
                />
              ) : (
                <div
                  className="w-full h-full flex items-center justify-center px-4 text-center text-xs font-bold opacity-70"
                  style={{ color: theme.inkPrimary }}
                >
                  {project.title}
                </div>
              )}
            </div>
          ) : (
            <canvas
              ref={canvasRef}
              className={
                isPortrait
                  ? 'h-full w-auto block shadow-lg rounded-md'
                  : 'w-full h-full object-cover block'
              }
            />
          )}
        </div>

        {/* Subtle Bottom Gradient Scrim for crisp YouTube badges */}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-14"
          style={{
            background: 'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(10,12,18,0.68) 100%)',
          }}
        />

        {/* Top-Left Format Pill */}
        <div className="pointer-events-none absolute top-2.5 left-2.5 flex items-center gap-1.5">
          <span
            className="text-[10px] font-bold px-2 py-0.5 rounded-md shadow-sm"
            style={{
              background: theme.accent,
              color: theme.isDark ? '#0B1120' : '#FFFFFF',
            }}
          >
            {project.aspectRatio === '9:16' ? 'Shorts 9:16' : 'HD 16:9'}
          </span>
          {h5Count > 0 && (
            <span
              className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-md text-white shadow-sm"
              style={{ background: 'rgba(15, 23, 42, 0.78)' }}
            >
              <Code2 className="w-3 h-3 text-sky-400" /> {h5Count} H5
            </span>
          )}
        </div>

        {/* Center YouTube Hover Play Button */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200 bg-black/20">
          <div
            className="w-12 h-12 rounded-full flex items-center justify-center text-white shadow-xl"
            style={{ background: 'rgba(194, 65, 12, 0.92)' }}
          >
            <Play className="w-5 h-5 fill-white ml-0.5" />
          </div>
        </div>

        {/* Bottom-Right Classic YouTube Duration Badge */}
        <div
          className="pointer-events-none absolute bottom-2 right-2 px-1.5 py-0.5 rounded text-[11px] font-mono font-bold text-white"
          style={{ background: 'rgba(12, 12, 16, 0.86)' }}
        >
          {formatYouTubeClock(totalMs)}
        </div>
      </div>
    );
  },
  (prev, next) =>
    prev.onClick === next.onClick &&
    prev.project.id === next.project.id &&
    prev.project.updatedAt === next.project.updatedAt &&
    prev.project.themeId === next.project.themeId &&
    prev.project.artStyleId === next.project.artStyleId &&
    prev.project.brandPaletteId === next.project.brandPaletteId &&
    prev.project.aspectRatio === next.project.aspectRatio &&
    prev.project.title === next.project.title &&
    prev.project.beats === next.project.beats &&
    prev.project.assets === next.project.assets,
);
