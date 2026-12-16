'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Copy,
  Film,
  Image as ImageIcon,
  Maximize2,
  Mic,
  Plus,
  Sparkles,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { VideoBeat } from '@/core/video-dsl';

export interface LectureTimelineProps {
  beats: VideoBeat[];
  currentTimeMs: number;
  activeBeatIdx: number;
  activeCaptionText?: string;
  isPlaying: boolean;
  onSeek: (timeMs: number) => void;
  onSelectBeat: (idx: number) => void;
  onAddBeat?: () => void;
  onDuplicateBeat?: (idx: number) => void;
  onDeleteBeat?: (idx: number) => void;
  onSynthesizeAudio?: () => void;
}

function formatTimecode(ms: number, withTenths = false): string {
  const clamped = Math.max(0, ms);
  const totalSec = clamped / 1000;
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  if (withTenths) {
    const tenths = Math.floor((clamped % 1000) / 100);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

/** Deterministic speech-cadence waveform heights (0.15..0.95) derived from beat id & narration */
function computeSpeechBars(beat: VideoBeat, barCount: number): number[] {
  const text = `${beat.id}:${beat.narration || beat.title || ''}`;
  let seed = 2166136261;
  for (let i = 0; i < text.length; i++) {
    seed ^= text.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  const words = (beat.narration || '').trim().split(/\s+/).filter(Boolean);
  const bars: number[] = [];
  for (let i = 0; i < barCount; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const rand = (seed % 1000) / 1000;
    // Slight natural pauses between clauses/sentences
    const frac = i / Math.max(1, barCount - 1);
    const wordIdx = Math.min(words.length - 1, Math.floor(frac * Math.max(1, words.length)));
    const w = words[wordIdx] || '';
    const isPause = /[,.;:!?]$/.test(w) && i % 4 === 3;
    const edgeTaper = i === 0 || i === barCount - 1 ? 0.45 : 1;
    const amp = isPause ? 0.16 + rand * 0.12 : (0.28 + rand * 0.68) * edgeTaper;
    bars.push(Math.max(0.14, Math.min(0.96, amp)));
  }
  return bars;
}

const ZOOM_LEVELS = [1, 1.5, 2.25, 3.25] as const;

export function LectureTimeline({
  beats,
  currentTimeMs,
  activeBeatIdx,
  activeCaptionText,
  isPlaying,
  onSeek,
  onSelectBeat,
  onAddBeat,
  onDuplicateBeat,
  onDeleteBeat,
  onSynthesizeAudio,
}: LectureTimelineProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const trackAreaRef = useRef<HTMLDivElement | null>(null);
  const [zoomIdx, setZoomIdx] = useState<number>(0);
  const [fitMode, setFitMode] = useState<boolean>(false);
  const [containerWidth, setContainerWidth] = useState<number>(960);
  const [isScrubbing, setIsScrubbing] = useState<boolean>(false);
  const [hoverTimeMs, setHoverTimeMs] = useState<number | null>(null);
  const [hoverX, setHoverX] = useState<number>(0);

  const timeline = useMemo(() => {
    let cursor = 0;
    const segments = beats.map((b) => {
      const durationMs = Math.max(1000, b.durationMs || 4000);
      const seg = { beatId: b.id, startMs: cursor, endMs: cursor + durationMs, durationMs };
      cursor += durationMs;
      return seg;
    });
    return { totalDurationMs: Math.max(1000, cursor), beats: segments };
  }, [beats]);

  const totalDurationMs = timeline.totalDurationMs;
  const totalSec = totalDurationMs / 1000;
  const zoomFactor = ZOOM_LEVELS[zoomIdx] ?? 1;

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const update = () => {
      const w = Math.max(320, el.clientWidth - 48);
      setContainerWidth(w);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Ensure every clip at 1x zoom has comfortable readable width (>= 116px average)
  const contentWidthPx = useMemo(() => {
    if (fitMode) return containerWidth;
    const minReadableWidth = Math.max(containerWidth, beats.length * 124);
    const timeBasedWidth = Math.max(minReadableWidth, totalSec * 14);
    return Math.round(timeBasedWidth * zoomFactor);
  }, [fitMode, containerWidth, beats.length, totalSec, zoomFactor]);

  const pxPerSec = contentWidthPx / Math.max(1, totalSec);

  // Pick clean timecode tick interval so major labels stay ~80-130px apart
  const majorTickSec = useMemo(() => {
    const candidates = [2, 5, 10, 15, 20, 30, 60];
    for (const step of candidates) {
      if (step * pxPerSec >= 78) return step;
    }
    return 60;
  }, [pxPerSec]);

  const rulerTicks = useMemo(() => {
    const ticks: Array<{ sec: number; x: number; major: boolean }> = [];
    const minorStep = majorTickSec >= 30 ? 5 : majorTickSec >= 10 ? 2 : 1;
    for (let s = 0; s <= Math.ceil(totalSec); s += minorStep) {
      if (s > totalSec + 0.05) break;
      ticks.push({
        sec: s,
        x: (s / totalSec) * contentWidthPx,
        major: s % majorTickSec === 0,
      });
    }
    return ticks;
  }, [totalSec, contentWidthPx, majorTickSec]);

  const playheadPct = Math.max(0, Math.min(1, currentTimeMs / totalDurationMs));
  const playheadX = playheadPct * contentWidthPx;

  // Reset horizontal scroll cleanly when entering Fit-to-width mode
  useEffect(() => {
    if (fitMode && scrollRef.current) {
      scrollRef.current.scrollLeft = 0;
    }
  }, [fitMode]);

  // Keep playhead gently in view during playback
  useEffect(() => {
    if (!isPlaying || fitMode) return;
    const scroller = scrollRef.current;
    if (!scroller) return;
    const visibleW = scroller.clientWidth - 48;
    const leftEdge = scroller.scrollLeft;
    const rightEdge = leftEdge + visibleW;
    if (playheadX > rightEdge - 48 || playheadX < leftEdge + 24) {
      scroller.scrollTo({
        left: Math.max(0, playheadX - visibleW * 0.25),
        behavior: 'smooth',
      });
    }
  }, [isPlaying, fitMode, playheadX]);

  const timeFromClientX = useCallback(
    (clientX: number): { timeMs: number; pct: number } => {
      const el = trackAreaRef.current;
      if (!el) return { timeMs: 0, pct: 0 };
      const rect = el.getBoundingClientRect();
      const localX = Math.max(0, Math.min(rect.width, clientX - rect.left));
      const frac = rect.width > 0 ? localX / rect.width : 0;
      return {
        timeMs: Math.round(frac * totalDurationMs),
        pct: frac * 100,
      };
    },
    [totalDurationMs],
  );

  const handleScrubPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsScrubbing(true);
    const { timeMs } = timeFromClientX(e.clientX);
    onSeek(timeMs);
  };

  const handleScrubPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const { timeMs, pct } = timeFromClientX(e.clientX);
    setHoverTimeMs(timeMs);
    setHoverX(pct);
    if (isScrubbing) {
      onSeek(timeMs);
    }
  };

  const handleScrubPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isScrubbing) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore if pointer already released
      }
      setIsScrubbing(false);
    }
  };

  const readyAudioCount = useMemo(() => beats.filter((b) => Boolean(b.audioId)).length, [beats]);

  return (
    <div
      className="border-t select-none shrink-0 flex flex-col"
      style={{
        background: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
      data-testid="pro-nle-timeline"
    >
      {/* Compact Pro NLE Header Bar */}
      <div
        className="px-3 py-1.5 flex items-center justify-between gap-2 border-b text-[11px]"
        style={{
          background: 'var(--bg-elevated)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="font-mono font-bold text-[11.5px] px-2 py-0.5 rounded-md border tabular-nums shrink-0"
            style={{
              background: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--ink-primary)',
            }}
          >
            {formatTimecode(currentTimeMs, true)}{' '}
            <span style={{ color: 'var(--ink-muted)' }}>/ {formatTimecode(totalDurationMs, true)}</span>
          </span>
          <span
            className="text-[10.5px] font-semibold px-1.5 py-0.5 rounded-md shrink-0"
            style={{
              background: 'var(--accent-soft)',
              color: 'var(--accent)',
            }}
          >
            Cảnh {Math.min(beats.length, activeBeatIdx + 1)}/{beats.length}
          </span>
          {activeCaptionText && (
            <span
              className="hidden md:inline truncate italic text-[11px] max-w-[360px]"
              style={{ color: 'var(--ink-secondary)' }}
              title={activeCaptionText}
            >
              “{activeCaptionText}”
            </span>
          )}
        </div>

        {/* Zoom + Fit + Quick Add Scene */}
        <div className="flex items-center gap-1 shrink-0">
          <div
            className="inline-flex items-center rounded-lg border p-0.5"
            style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <button
              type="button"
              onClick={() => {
                setFitMode(false);
                setZoomIdx((z) => Math.max(0, z - 1));
              }}
              disabled={!fitMode && zoomIdx === 0}
              className="p-1 rounded-md disabled:opacity-35 hover:opacity-80 transition"
              style={{ color: 'var(--ink-secondary)' }}
              title="Thu nhỏ Timeline"
              aria-label="Thu nhỏ Timeline"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span
              className="px-1.5 text-[10px] font-mono font-bold tabular-nums min-w-[34px] text-center"
              style={{ color: 'var(--ink-primary)' }}
            >
              {fitMode ? 'Fit' : `${zoomFactor}×`}
            </span>
            <button
              type="button"
              onClick={() => {
                setFitMode(false);
                setZoomIdx((z) => Math.min(ZOOM_LEVELS.length - 1, z + 1));
              }}
              disabled={!fitMode && zoomIdx === ZOOM_LEVELS.length - 1}
              className="p-1 rounded-md disabled:opacity-35 hover:opacity-80 transition"
              style={{ color: 'var(--ink-secondary)' }}
              title="Phóng to Timeline"
              aria-label="Phóng to Timeline"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setFitMode((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10.5px] font-semibold transition"
            style={{
              background: fitMode ? 'var(--accent-soft)' : 'var(--bg-surface)',
              borderColor: fitMode ? 'var(--accent)' : 'var(--border-subtle)',
              color: fitMode ? 'var(--accent)' : 'var(--ink-secondary)',
            }}
            title="Thu gọn toàn bộ video vừa khít khung nhìn"
          >
            <Maximize2 className="w-3 h-3" />
            <span className="hidden sm:inline">Vừa khung</span>
          </button>

          {onAddBeat && (
            <button
              type="button"
              onClick={onAddBeat}
              className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10.5px] font-bold transition hover:opacity-90"
              style={{
                background: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
                color: 'var(--ink-primary)',
              }}
              title="Thêm 1 cảnh mới vào cuối timeline"
            >
              <Plus className="w-3 h-3" />
              <span className="hidden sm:inline">Cảnh</span>
            </button>
          )}
        </div>
      </div>

      {/* Multi-Track Scrollable Timeline Surface */}
      <div
        ref={scrollRef}
        className={fitMode ? 'overflow-hidden relative' : 'overflow-x-auto overflow-y-hidden relative'}
        style={{ background: 'var(--bg-subtle)' }}
      >
        <div
          className="flex min-w-full"
          style={{ width: fitMode ? '100%' : `${contentWidthPx + 48}px` }}
        >
          {/* Sticky Left Track Labels (Ruler / V1 / A1) */}
          <div
            className="sticky left-0 z-20 w-12 shrink-0 border-r flex flex-col"
            style={{
              background: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div
              className="h-6 border-b flex items-center justify-center text-[9px] font-mono font-bold uppercase tracking-wider"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-muted)' }}
            >
              TIME
            </div>
            <div
              className="h-[54px] border-b flex flex-col items-center justify-center gap-0.5"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
              title="Track Hình ảnh / Slide (V1)"
            >
              <Film className="w-3 h-3 opacity-80" />
              <span className="text-[9px] font-mono font-bold">V1</span>
            </div>
            <div
              className="h-[30px] flex flex-col items-center justify-center gap-0.5"
              style={{ color: readyAudioCount > 0 ? 'var(--teal)' : 'var(--ink-muted)' }}
              title={`Track Giọng đọc (${readyAudioCount}/${beats.length} cảnh)`}
            >
              <Mic className="w-3 h-3 opacity-85" />
            </div>
          </div>

          {/* Interactive Scrubbable Track Canvas */}
          <div
            ref={trackAreaRef}
            className="relative flex-1 cursor-pointer min-w-0"
            style={fitMode ? undefined : { width: `${contentWidthPx}px` }}
            onPointerDown={handleScrubPointerDown}
            onPointerMove={handleScrubPointerMove}
            onPointerUp={handleScrubPointerUp}
            onPointerLeave={() => {
              if (!isScrubbing) setHoverTimeMs(null);
            }}
          >
            {/* 1) Timecode Ruler */}
            <div
              className="h-6 border-b relative overflow-hidden"
              style={{
                background: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              {rulerTicks.map((tick) => {
                const leftPct = (tick.sec / Math.max(0.1, totalSec)) * 100;
                return (
                <div
                  key={tick.sec}
                  className="absolute top-0 bottom-0 pointer-events-none"
                  style={{ left: `${leftPct}%` }}
                >
                  <div
                    className="w-px absolute bottom-0"
                    style={{
                      height: tick.major ? '10px' : '5px',
                      background: tick.major ? 'var(--border-strong)' : 'var(--border-subtle)',
                    }}
                  />
                  {tick.major && (
                    <span
                      className="absolute top-0.5 left-1 text-[9.5px] font-mono tabular-nums whitespace-nowrap"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      {formatTimecode(tick.sec * 1000)}
                    </span>
                  )}
                </div>
                );
              })}
            </div>

            {/* 2) Track V1: Video / Scene Clips */}
            <div
              className="h-[54px] border-b relative py-1"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              {beats.map((b, idx) => {
                const seg = timeline.beats[idx];
                const leftPct = seg ? (seg.startMs / totalDurationMs) * 100 : 0;
                const widthPct = seg ? (seg.durationMs / totalDurationMs) * 100 : 100 / Math.max(1, beats.length);
                const estWidthPx = (widthPct / 100) * contentWidthPx;
                const durSec = ((seg?.durationMs ?? 5000) / 1000).toFixed(1);
                const isActive = idx === activeBeatIdx;
                const isOpening = idx === 0 && beats.length >= 2;
                const isClosing = idx === beats.length - 1 && beats.length >= 3;
                const isPhoto = b.visualMode === 'image-focus';
                const hasVisualReady = isPhoto
                  ? Boolean(b.assetId)
                  : Boolean(b.h5Html) || b.visualMode === 'title-card';

                const accentColor = isOpening
                  ? '#EA580C'
                  : isClosing
                    ? '#D97706'
                    : isPhoto
                      ? '#059669'
                      : '#0D9488';

                const cardBg = isActive
                  ? 'var(--bg-surface)'
                  : 'var(--bg-elevated)';

                return (
                  <div
                    key={b.id}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      onSelectBeat(idx);
                      if (seg) onSeek(seg.startMs + 40);
                    }}
                    className="group absolute top-1 bottom-1 rounded-lg border overflow-hidden transition-shadow flex flex-col justify-between px-1.5 py-1"
                    style={{
                      left: `calc(${leftPct}% + 1px)`,
                      width: `calc(${widthPct}% - 2px)`,
                      background: cardBg,
                      borderColor: isActive ? 'var(--accent)' : 'var(--border-strong)',
                      boxShadow: isActive ? '0 0 0 1.5px var(--accent)' : 'none',
                    }}
                    title={`#${idx + 1} ${b.title} (${durSec}s)`}
                  >
                    {/* Left Role Color Strip */}
                    <span
                      className="absolute left-0 top-0 bottom-0 w-1"
                      style={{ background: accentColor }}
                    />

                    <div className="flex items-center justify-between gap-1 pl-1 min-w-0">
                      <div className="flex items-center gap-1 min-w-0">
                        <span
                          className="text-[9.5px] font-mono font-bold px-1 rounded shrink-0"
                          style={{
                            background: isActive ? 'var(--accent)' : 'var(--bg-subtle)',
                            color: isActive ? '#FFFFFF' : 'var(--ink-secondary)',
                          }}
                        >
                          {idx + 1}
                        </span>
                        <span
                          className="text-[11px] font-semibold truncate"
                          style={{ color: 'var(--ink-primary)' }}
                        >
                          {b.title}
                        </span>
                      </div>

                      {/* Subtle Hover Quick Actions */}
                      {estWidthPx >= 96 && (onDuplicateBeat || (onDeleteBeat && beats.length > 1)) && (
                        <div className="hidden group-hover:flex items-center gap-0.5 shrink-0 bg-[var(--bg-surface)] rounded pl-1">
                          {onDuplicateBeat && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDuplicateBeat(idx);
                              }}
                              className="p-0.5 rounded hover:opacity-75"
                              style={{ color: 'var(--ink-muted)' }}
                              title="Nhân đôi cảnh"
                            >
                              <Copy className="w-2.5 h-2.5" />
                            </button>
                          )}
                          {onDeleteBeat && beats.length > 1 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteBeat(idx);
                              }}
                              className="p-0.5 rounded hover:text-red-500"
                              style={{ color: 'var(--ink-muted)' }}
                              title="Xóa cảnh"
                            >
                              <Trash2 className="w-2.5 h-2.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-1 pl-1 text-[9.5px] font-mono">
                      <span
                        className="inline-flex items-center gap-1 truncate"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        {isPhoto ? (
                          <ImageIcon className="w-2.5 h-2.5 shrink-0" style={{ color: '#059669' }} />
                        ) : (
                          <Sparkles className="w-2.5 h-2.5 shrink-0" style={{ color: accentColor }} />
                        )}
                        <span className="truncate">
                          {isOpening ? 'Mở đầu' : isClosing ? 'Kết thúc' : isPhoto ? 'Ảnh' : 'AI H5'}
                        </span>
                        {!hasVisualReady && (
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ background: '#F59E0B' }}
                            title="Chưa sinh đồ họa cho cảnh này"
                          />
                        )}
                      </span>
                      <span className="tabular-nums shrink-0" style={{ color: 'var(--ink-muted)' }}>
                        {durSec}s
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 3) Track A1: Speech Waveform Lane */}
            <div className="h-[30px] relative py-1">
              {beats.map((b, idx) => {
                const seg = timeline.beats[idx];
                const leftPct = seg ? (seg.startMs / totalDurationMs) * 100 : 0;
                const widthPct = seg ? (seg.durationMs / totalDurationMs) * 100 : 100 / Math.max(1, beats.length);
                const estWidthPx = (widthPct / 100) * contentWidthPx;
                const hasAudio = Boolean(b.audioId);
                const barCount = Math.max(8, Math.min(54, Math.floor(estWidthPx / 4)));
                const bars = hasAudio ? computeSpeechBars(b, barCount) : [];

                return (
                  <div
                    key={`aud_${b.id}`}
                    onClick={(e) => {
                      if (!hasAudio && onSynthesizeAudio) {
                        e.stopPropagation();
                        onSynthesizeAudio();
                      }
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      onSelectBeat(idx);
                      if (seg) onSeek(seg.startMs + 40);
                    }}
                    className="absolute top-1 bottom-1 rounded-md border overflow-hidden flex items-center px-1"
                    style={{
                      left: `calc(${leftPct}% + 1px)`,
                      width: `calc(${widthPct}% - 2px)`,
                      background: hasAudio ? 'rgba(13, 148, 136, 0.08)' : 'transparent',
                      borderColor: hasAudio ? 'rgba(13, 148, 136, 0.28)' : 'var(--border-subtle)',
                      borderStyle: hasAudio ? 'solid' : 'dashed',
                    }}
                    title={
                      hasAudio
                        ? `Giọng đọc AI cảnh #${idx + 1} (${((seg?.durationMs ?? 0) / 1000).toFixed(1)}s)`
                        : 'Chưa có giọng đọc — bấm để tạo giọng Neural'
                    }
                  >
                    {hasAudio ? (
                      <svg
                        viewBox={`0 0 ${barCount * 4} 20`}
                        preserveAspectRatio="none"
                        className="w-full h-full block"
                      >
                        {bars.map((amp, bi) => {
                          const h = Math.max(3, amp * 16);
                          const y = (20 - h) / 2;
                          return (
                            <rect
                              key={bi}
                              x={bi * 4 + 1}
                              y={y}
                              width="2.2"
                              height={h}
                              rx="1.1"
                              fill="var(--teal)"
                              opacity={idx === activeBeatIdx ? 0.95 : 0.62}
                            />
                          );
                        })}
                      </svg>
                    ) : (
                      <span
                        className="text-[9px] truncate w-full text-center"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        {estWidthPx >= 72 ? 'Chưa có giọng' : '—'}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Hover Ghost Scrub Line + Floating Time Tooltip */}
            {hoverTimeMs !== null && !isScrubbing && (
              <div
                className="absolute top-0 bottom-0 w-px pointer-events-none z-10"
                style={{ left: `${hoverX}%`, background: 'rgba(148,163,184,0.55)' }}
              >
                <span
                  className="absolute top-0.5 -translate-x-1/2 rounded px-1 py-0.5 text-[9px] font-mono font-bold text-white shadow-sm whitespace-nowrap"
                  style={{ background: 'rgba(15,23,42,0.85)' }}
                >
                  {formatTimecode(hoverTimeMs)}
                </span>
              </div>
            )}

            {/* Active Precision Playhead Scrubber Needle */}
            <div
              className="absolute top-0 bottom-0 w-[2px] pointer-events-none z-20"
              style={{
                left: `${playheadPct * 100}%`,
                background: '#EF4444',
                boxShadow: '0 0 6px rgba(239,68,68,0.45)',
              }}
            >
              <div
                className="w-2.5 h-3 -ml-[4px] -mt-0.5 rounded-t-sm"
                style={{
                  background: '#EF4444',
                  clipPath: 'polygon(0 0, 100% 0, 100% 62%, 50% 100%, 0 62%)',
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
