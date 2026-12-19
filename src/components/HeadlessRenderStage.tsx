'use client';

import { requestH5Frame } from '@/core/h5-frame-bridge';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  applyThemeToH5Html,
  computeSceneTransitionState,
  computeSimulationPhaseStarts,
  formatLayerTransformCss,
  isSingleStageSimulation,
  resolveActiveCaption,
  resolveEffectiveVideoTheme,
  resolveSimulationGlobalFrac,
  type LectureVideoProject,
  type SubtitleLanguageMode,
  type SubtitlePreset,
  type VideoBeat,
  type VideoThemeSpec,
} from '@/core/video-dsl';
import { renderExplainerFrame } from '@/components/ExplainerCanvasRenderer';
import { resolveChannelDna } from '@/core/channel-dna';

function resolveBeatAtTime(beats: VideoBeat[], globalMs: number) {
  let acc = 0;
  for (let i = 0; i < beats.length; i += 1) {
    const dur = Math.max(1000, beats[i].durationMs || 4000);
    if (globalMs < acc + dur || i === beats.length - 1) {
      const localMs = Math.max(0, Math.min(dur, globalMs - acc));
      return {
        beatIndex: i,
        beat: beats[i],
        localMs,
        localFrac: Math.max(0, Math.min(1, localMs / dur)),
      };
    }
    acc += dur;
  }
  return { beatIndex: 0, beat: beats[0], localMs: 0, localFrac: 0 };
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let line = words[0];
  for (let i = 1; i < words.length; i += 1) {
    const cand = `${line} ${words[i]}`;
    if (ctx.measureText(cand).width <= maxW) line = cand;
    else {
      lines.push(line);
      line = words[i];
    }
  }
  lines.push(line);
  return lines.slice(0, 2);
}

function drawOverlaySubtitleAndProgress(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  beat: VideoBeat,
  beatIndex: number,
  totalBeats: number,
  progress: number,
  preset: SubtitlePreset,
  theme: VideoThemeSpec,
  subtitleMode: SubtitleLanguageMode,
  subtitleBottomPct: number,
) {
  ctx.clearRect(0, 0, width, height);

  // Top progress bar
  const barH = Math.max(6, Math.round(height * 0.004));
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  ctx.fillRect(0, 0, width, barH);
  ctx.fillStyle = theme.accent;
  ctx.fillRect(0, 0, width * ((beatIndex + progress) / Math.max(1, totalBeats)), barH);

  const currentMs = progress * beat.durationMs;
  const resolved = resolveActiveCaption(beat, currentMs, subtitleMode, 6);
  if (!resolved.primary.trim()) return;

  const minSide = Math.min(width, height);
  const isVertical = height > width;
  const isBilingualLandscape = Boolean(resolved.secondary) && !isVertical;
  const fontSize = Math.round(minSide * (isVertical ? 0.030 : isBilingualLandscape ? 0.029 : 0.033));
  const secFontSize = Math.round(fontSize * 0.72);
  const maxTextW = width * (isVertical ? 0.86 : 0.84);

  const primaryText = preset === 'bold-pop' ? resolved.primary.toUpperCase() : resolved.primary;
  ctx.font = `${preset === 'bold-pop' ? 800 : 700} ${fontSize}px "Be Vietnam Pro", system-ui, sans-serif`;
  const lines = wrapLines(ctx, primaryText, maxTextW);
  const primaryMaxW = Math.max(...lines.map((l) => ctx.measureText(l).width));

  let secLines: string[] = [];
  let secMaxW = 0;
  if (resolved.secondary) {
    ctx.font = `500 ${secFontSize}px "Be Vietnam Pro", system-ui, sans-serif`;
    secLines = wrapLines(ctx, resolved.secondary, maxTextW);
    secMaxW = Math.max(...secLines.map((l) => ctx.measureText(l).width));
  }

  const lineH = fontSize * 1.24;
  const secLineH = secFontSize * 1.26;
  const padY = fontSize * (isVertical ? 0.28 : isBilingualLandscape ? 0.25 : 0.34);
  const gapSec = secLines.length > 0 ? fontSize * 0.14 : 0;

  const boxW = Math.min(width * 0.92, Math.max(primaryMaxW, secMaxW) + fontSize * (isVertical ? 1.05 : 1.25));
  const boxH = lines.length * lineH + gapSec + secLines.length * secLineH + padY * 2;
  const effectiveBottomPct = isBilingualLandscape && subtitleBottomPct <= 4 ? Math.min(subtitleBottomPct, 2.0) : subtitleBottomPct;
  const clampedBottom = Math.max(1.5, Math.min(24, effectiveBottomPct));
  const boxY = height * (1 - clampedBottom / 100) - boxH;
  const boxX = (width - boxW) / 2;
  const r = preset === 'karaoke-gold' ? 14 : 10;

  ctx.beginPath();
  ctx.moveTo(boxX + r, boxY);
  ctx.arcTo(boxX + boxW, boxY, boxX + boxW, boxY + boxH, r);
  ctx.arcTo(boxX + boxW, boxY + boxH, boxX, boxY + boxH, r);
  ctx.arcTo(boxX, boxY + boxH, boxX, boxY, r);
  ctx.arcTo(boxX, boxY, boxX + boxW, boxY, r);
  ctx.closePath();

  if (preset === 'reel-beige') {
    ctx.fillStyle = theme.subBg;
    ctx.fill();
    ctx.strokeStyle = theme.subBorder;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = theme.subText;
  } else if (preset === 'karaoke-gold') {
    ctx.fillStyle = 'rgba(18, 18, 22, 0.90)';
    ctx.fill();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#FDE047';
  } else if (preset === 'word-box') {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fill();
    ctx.strokeStyle = '#7C3AED';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
  } else if (preset === 'pill') {
    ctx.fillStyle = '#2F5BE0';
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
  } else if (preset === 'light-box' || preset === 'handwritten') {
    ctx.fillStyle = preset === 'handwritten' ? 'rgba(255, 248, 225, 0.96)' : 'rgba(255, 255, 255, 0.95)';
    ctx.fill();
    ctx.fillStyle = '#111827';
  } else if (preset === 'bold-pop' || preset === 'film-subtitle') {
    if (!theme.isDark) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
      ctx.fill();
    }
    ctx.fillStyle = preset === 'film-subtitle' ? '#FFE11A' : '#FFFFFF';
  } else {
    ctx.fillStyle = preset === 'classic' ? 'rgba(0, 0, 0, 0.78)' : 'rgba(15, 23, 42, 0.86)';
    ctx.fill();
    ctx.fillStyle = '#F8FAFC';
  }

  ctx.font = `${preset === 'bold-pop' ? 800 : 700} ${fontSize}px "Be Vietnam Pro", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((l, idx) => {
    const txt = preset === 'bold-pop' ? l.toUpperCase() : l;
    const ly = boxY + padY + (idx + 0.5) * lineH;
    if (preset === 'bold-pop' || preset === 'film-subtitle') {
      ctx.save();
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.92)';
      ctx.lineJoin = 'round';
      ctx.strokeText(txt, width / 2, ly);
      ctx.restore();
    }
    ctx.fillText(txt, width / 2, ly);
  });

  if (secLines.length > 0) {
    ctx.font = `500 ${secFontSize}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.fillStyle = preset === 'reel-beige' ? theme.subText : '#E2E8F0';
    ctx.globalAlpha = 0.86;
    const secStartY = boxY + padY + lines.length * lineH + gapSec;
    secLines.forEach((sLine, idx) => {
      ctx.fillText(sLine, width / 2, secStartY + (idx + 0.5) * secLineH);
    });
    ctx.globalAlpha = 1;
  }
}

export function HeadlessRenderStage({ project, hideSubtitles = false }: { project: LectureVideoProject; hideSubtitles?: boolean }) {
  const logicalW = project.aspectRatio === '9:16' ? 540 : 960;
  const logicalH = project.aspectRatio === '9:16' ? 960 : 540;
  const width = project.aspectRatio === '9:16' ? 1080 : 1920;
  const height = project.aspectRatio === '9:16' ? 1920 : 1080;
  const theme = resolveEffectiveVideoTheme(project.themeId, project.brandPaletteId, project.artStyleId);
  const subtitleMode = project.subtitleMode ?? 'vi';
  const subtitleBottomPct = project.subtitleBottomPct ?? 3;

  const mainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const iframeMapRef = useRef<Map<string, HTMLIFrameElement>>(new Map());
  const loadedIframesRef = useRef<Set<string>>(new Set());
  const imgMapRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const lastActiveBeatIdRef = useRef<string | null>(null);
  const [origin, setOrigin] = useState<string>('');

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const singleStageSim = isSingleStageSimulation(project);
  const simPhaseStarts = useMemo(
    () => (singleStageSim ? computeSimulationPhaseStarts(project.beats) : undefined),
    [singleStageSim, project.beats],
  );

  const h5Beats = useMemo(() => {
    if (singleStageSim && project.sharedStageHtml) {
      return [
        {
          ...(project.beats[0] || { id: '__sim_stage__', title: project.title, narration: '', durationMs: 10000 }),
          id: '__sim_stage__',
          visualMode: 'h5-scene' as const,
          h5Html: project.sharedStageHtml,
        } as VideoBeat,
      ];
    }
    return project.beats.filter((b) => b.visualMode === 'h5-scene' && Boolean(b.h5Html));
  }, [singleStageSim, project.sharedStageHtml, project.beats, project.title]);

  // Memoize themed srcDoc strings ONCE client origin is known so EVERY iframe receives http://.../vendor/gsap.min.js!
  const themedH5Docs = useMemo(() => {
    const map = new Map<string, string>();
    if (!origin) return map;
    const gsapUrl = `${origin}/vendor/gsap.min.js`;
    const mathVendorBaseUrl = `${origin}/vendor`;
    const contentHint = project.beats.map((b) => b.title).join(' ');
    const resolvedDnaId = resolveChannelDna(project.domain, project.title, contentHint).id;
    const lastBeatId = project.beats[project.beats.length - 1]?.id;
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
          aspectRatio: project.aspectRatio,
          subtitleBottomPct,
          brandPaletteId: project.brandPaletteId,
          channelDnaId: resolvedDnaId,
          artStyleId: project.artStyleId,
          simPhaseStarts: singleStageSim ? simPhaseStarts : undefined,
        }),
      );
    }
    return map;
  }, [h5Beats, singleStageSim, simPhaseStarts, project.beats, project.seriesId, project.themeId, project.brandPaletteId, project.artStyleId, project.domain, project.title, project.aspectRatio, subtitleBottomPct, origin]);

  useEffect(() => {
    if (!origin) return;
    let cancelled = false;
    const loadAssets = async () => {
      // 1. Preload all image assets
      await Promise.all(
        project.assets
          .filter((a) => a.kind === 'image' && a.dataUrl)
          .map(
            (a) =>
              new Promise<void>((resolve) => {
                const img = new Image();
                img.onload = () => {
                  imgMapRef.current.set(a.id, img);
                  resolve();
                };
                img.onerror = () => resolve();
                img.src = a.dataUrl!;
              }),
          ),
      );

      // 2. Wait for ALL visible-layout H5 iframes to finish loading GSAP + initial layout
      const waitDeadline = Date.now() + 8000;
      while (!cancelled && loadedIframesRef.current.size < h5Beats.length && Date.now() < waitDeadline) {
        await new Promise((r) => setTimeout(r, 40));
      }
      // Give GSAP, KaTeX, Contrast Guard, and Responsive Auto-Fit 240ms to settle with true bounding boxes
      await new Promise((r) => setTimeout(r, 240));
      if (cancelled) return;

      const win = window as unknown as {
        __RENDER_READY__?: boolean;
        __renderAtMs?: (ms: number) => Promise<void>;
      };

      // Pure imperative zero-React-rerender frame driver for rock-solid 24/30fps MP4 capture!
      win.__renderAtMs = async (ms: number) => {
        const resolved = resolveBeatAtTime(project.beats, ms);
        const trans = computeSceneTransitionState(
          project.beats,
          ms,
          project.transitionStyle ?? 'crossfade',
        );
        const isH5 = singleStageSim || (resolved.beat.visualMode === 'h5-scene' && Boolean(resolved.beat.h5Html));
        const outgoingBeatObj = !singleStageSim && trans?.outgoing ? project.beats[trans.outgoing.beatIndex] : null;
        const isOutgoingH5 =
          Boolean(outgoingBeatObj) &&
          outgoingBeatObj!.visualMode === 'h5-scene' &&
          Boolean(outgoingBeatObj!.h5Html);
        const beatChanged = lastActiveBeatIdRef.current !== resolved.beat.id;
        lastActiveBeatIdRef.current = resolved.beat.id;

        const seekTasks: Promise<unknown>[] = [];
        const seekIframe = (beatId: string, frac: number) => {
          const iframe = iframeMapRef.current.get(beatId);
          if (iframe) seekTasks.push(requestH5Frame(iframe, 'seek', {progress:frac}));
        };

        // True dual-layer overlapping cinema transition (ZERO dip-to-blank flicker in MP4 export!)
        const canvasLayer = !isH5
          ? { beat: resolved.beat, layer: trans?.active ?? null, frac: resolved.localFrac }
          : outgoingBeatObj && !isOutgoingH5 && trans?.outgoing
            ? { beat: outgoingBeatObj, layer: trans.outgoing, frac: 1 }
            : null;

        if (mainCanvasRef.current) {
          if (canvasLayer && canvasLayer.layer) {
            mainCanvasRef.current.style.visibility = 'visible';
            mainCanvasRef.current.style.opacity = String(canvasLayer.layer.opacity);
            mainCanvasRef.current.style.transform = formatLayerTransformCss(canvasLayer.layer);
            mainCanvasRef.current.style.zIndex = String(canvasLayer.layer.zIndex);
          } else {
            mainCanvasRef.current.style.visibility = 'hidden';
            mainCanvasRef.current.style.opacity = '0';
            mainCanvasRef.current.style.transform = 'translate3d(0, 0, 0) scale(1)';
            mainCanvasRef.current.style.zIndex = '0';
          }
        }
        if (overlayCanvasRef.current) {
          overlayCanvasRef.current.style.visibility = isH5 ? 'visible' : 'hidden';
        }
        if (singleStageSim) {
          const globalFrac = resolveSimulationGlobalFrac(project.beats, resolved.beatIndex, resolved.localFrac);
          for (const [bId, iframeEl] of iframeMapRef.current.entries()) {
            iframeEl.style.visibility = 'visible';
            iframeEl.style.opacity = '1';
            iframeEl.style.transform = 'translate3d(0, 0, 0) scale(1)';
            iframeEl.style.zIndex = '3';
            seekIframe(bId, globalFrac);
          }
        } else {
          for (const [bId, iframeEl] of iframeMapRef.current.entries()) {
            if (isH5 && trans && bId === trans.active.beatId) {
              iframeEl.style.visibility = 'visible';
              iframeEl.style.opacity = String(trans.active.opacity);
              iframeEl.style.transform = formatLayerTransformCss(trans.active);
              iframeEl.style.zIndex = String(trans.active.zIndex);
              seekIframe(bId, trans.active.seekFrac);
            } else if (isOutgoingH5 && trans?.outgoing && bId === trans.outgoing.beatId) {
              iframeEl.style.visibility = 'visible';
              iframeEl.style.opacity = String(trans.outgoing.opacity);
              iframeEl.style.transform = formatLayerTransformCss(trans.outgoing);
              iframeEl.style.zIndex = String(trans.outgoing.zIndex);
              seekIframe(bId, trans.outgoing.seekFrac);
            } else {
              iframeEl.style.visibility = 'hidden';
              iframeEl.style.opacity = '0';
              iframeEl.style.transform = 'translate3d(0, 0, 0) scale(1)';
              iframeEl.style.zIndex = '0';
            }
          }
        }

        if (isH5) {
          const ov = overlayCanvasRef.current?.getContext('2d');
          if (ov && !hideSubtitles) {
            drawOverlaySubtitleAndProgress(
              ov,
              width,
              height,
              resolved.beat,
              resolved.beatIndex,
              project.beats.length,
              resolved.localFrac,
              project.subtitlePreset,
              theme,
              subtitleMode,
              subtitleBottomPct,
            );
          }
        }

        if (canvasLayer && canvasLayer.layer) {
          const ctx = mainCanvasRef.current?.getContext('2d');
          if (ctx) {
            const imgEl = canvasLayer.beat.assetId
              ? imgMapRef.current.get(canvasLayer.beat.assetId) ?? null
              : null;
            const compareImgEl = canvasLayer.beat.compareAssetId
              ? imgMapRef.current.get(canvasLayer.beat.compareAssetId) ?? null
              : null;
            renderExplainerFrame({
              ctx,
              width,
              height,
              beat: canvasLayer.beat,
              beatIndex: canvasLayer.layer.beatIndex,
              totalBeats: project.beats.length,
              progress: canvasLayer.frac,
              aspectRatio: project.aspectRatio,
              themeId: project.themeId,
      artStyleId: project.artStyleId,
              brandPaletteId: project.brandPaletteId,
              subtitlePreset: project.subtitlePreset,
              subtitleMode,
              subtitleBottomPct,
              imageElement: imgEl,
              hideSubtitles,
              compareImageElement: compareImgEl,
              projectId: project.id,
              projectTitle: project.title,
              domain: project.domain,
            });
          }
          if (!isH5) {
            const ov = overlayCanvasRef.current?.getContext('2d');
            if (ov) ov.clearRect(0, 0, width, height);
          }
        }

        await Promise.all(seekTasks);

        // Wait 1 RAF (2 RAFs on beat switch) so Chromium flushes SVG/GSAP paint before screenshot!
        await new Promise((r) => requestAnimationFrame(() => r(undefined)));
        if (beatChanged) {
          await new Promise((r) => requestAnimationFrame(() => r(undefined)));
        }
      };

      await win.__renderAtMs(0);
      win.__RENDER_READY__ = true;
    };

    void loadAssets();
    return () => {
      cancelled = true;
    };
  }, [origin, project, h5Beats.length, width, height, theme, subtitleMode, subtitleBottomPct, hideSubtitles]);

  return (
    <div
      data-render-stage=""
      style={{
        position: 'relative',
        width: `${logicalW}px`,
        height: `${logicalH}px`,
        overflow: 'hidden',
        background: theme.bgTop,
      }}
    >
      <canvas
        ref={mainCanvasRef}
        width={width}
        height={height}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          zIndex: 2,
        }}
      />

      {/* Keep ALL H5 iframes laid out at full size once origin is mounted (NEVER display:none!) */}
      {origin && h5Beats.map((b) => (
        <iframe
          key={b.id}
          data-render-beat={b.id}
          ref={(el) => {
            if (el) iframeMapRef.current.set(b.id, el);
            else iframeMapRef.current.delete(b.id);
          }}
          srcDoc={themedH5Docs.get(b.id) || ''}
          onLoad={() => {
            loadedIframesRef.current.add(b.id);
          }}
          sandbox="allow-scripts"
          title={b.title}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            border: 'none',
            visibility: 'hidden',
            opacity: 0,
            zIndex: 0,
            pointerEvents: 'none',
          }}
        />
      ))}

      {/* Faculty Brand Kit Watermark (compact on 9:16, standard on 16:9, transparent PNG preserved!) */}
      {project.brandKit?.enabled && (() => {
        const isVertical = project.aspectRatio === '9:16';
        return (
          <div
            style={{
              position: 'absolute',
              top: isVertical ? '10px' : '16px',
              ...(project.brandKit.logoPosition === 'top-left'
                ? { left: isVertical ? '10px' : '16px' }
                : { right: isVertical ? '10px' : '16px' }),
              display: 'flex',
              alignItems: 'center',
              gap: isVertical ? '5px' : '8px',
              padding: isVertical ? '3px 7px' : '5px 10px',
              borderRadius: isVertical ? '8px' : '10px',
              background: 'rgba(15, 23, 42, 0.62)',
              color: '#F8FAFC',
              fontFamily: '"Be Vietnam Pro", system-ui, sans-serif',
              fontSize: isVertical ? '9.5px' : '12px',
              maxWidth: isVertical ? '185px' : '260px',
              zIndex: 20,
            }}
          >
            {project.brandKit.logoDataUrl && (
              <img
                src={project.brandKit.logoDataUrl}
                alt="Logo"
                style={{
                  width: isVertical ? '18px' : '26px',
                  height: isVertical ? '18px' : '26px',
                  objectFit: 'contain',
                  flexShrink: 0,
                }}
              />
            )}
            <div style={{ lineHeight: 1.2, minWidth: 0 }}>
              <div style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {project.brandKit.facultyName || project.brandKit.schoolName}
              </div>
              {project.brandKit.lecturerName && (
                <div style={{ fontSize: isVertical ? '8px' : '10.5px', opacity: 0.85, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  GV: {project.brandKit.lecturerName}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      <canvas
        ref={overlayCanvasRef}
        width={width}
        height={height}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
          visibility: 'hidden',
          zIndex: 10,
        }}
      />
    </div>
  );
}
