'use client';

import React, { useEffect, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import type { VideoThemeId } from '@/core/video-dsl';

export type PipelineMode = 'storyboard' | 'full-3d-video' | 'h5-single' | 'h5-batch' | 'mp4-export';

export interface LivePipelineScene {
  id: string;
  index: number;
  title: string;
  status: 'done' | 'active' | 'pending';
}

export interface LivePipelineProgress {
  pct: number;
  stepIdx: number;
  statusLine: string;
  subDetail?: string;
  scenes?: LivePipelineScene[];
}

interface StepItem {
  id: string;
  label: string;
  startSec: number;
}

const STEP_MAP: Record<PipelineMode, StepItem[]> = {
  'full-3d-video': [
    { id: 'script', label: 'Kịch bản', startSec: 0 },
    { id: 'h5', label: 'Đồ họa H5', startSec: 12 },
    { id: 'voice', label: 'Giọng đọc', startSec: 32 },
    { id: 'done', label: 'Hoàn tất', startSec: 999 },
  ],
  storyboard: [
    { id: 'analyze', label: 'Đọc học liệu', startSec: 0 },
    { id: 'script', label: 'Viết kịch bản', startSec: 3 },
    { id: 'done', label: 'Hoàn tất', startSec: 999 },
  ],
  'h5-single': [
    { id: 'design', label: 'Phân tích cảnh', startSec: 0 },
    { id: 'draw', label: 'Vẽ đồ họa H5', startSec: 3 },
    { id: 'done', label: 'Hoàn tất', startSec: 999 },
  ],
  'h5-batch': [
    { id: 'queue', label: 'Lập đợt vẽ', startSec: 0 },
    { id: 'draw', label: 'Vẽ H5 song song', startSec: 2 },
    { id: 'done', label: 'Lưu dự án', startSec: 999 },
  ],
  'mp4-export': [
    { id: 'audio', label: 'Ghép âm thanh', startSec: 0 },
    { id: 'frames', label: 'Kết xuất khung hình', startSec: 4 },
    { id: 'encode', label: 'Đóng gói MP4', startSec: 20 },
  ],
};

const DEFAULT_HEADLINE: Record<PipelineMode, string> = {
  'full-3d-video': 'Đang dựng video bài giảng...',
  storyboard: 'Đang biên soạn kịch bản bài giảng...',
  'h5-single': 'Đang vẽ hoạt hình H5 cho cảnh...',
  'h5-batch': 'Đang vẽ hoạt hình H5 song song...',
  'mp4-export': 'Đang kết xuất video MP4 1080p...',
};

function formatElapsedClock(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

interface Props {
  active: boolean;
  mode: PipelineMode;
  topic: string;
  domain: string;
  modelName: string;
  themeId?: VideoThemeId;
  bilingual?: boolean;
  compact?: boolean;
  liveProgress?: LivePipelineProgress | null;
}

export function GenerationPipelineStage({
  active,
  mode,
  topic,
  compact = false,
  liveProgress = null,
}: Props) {
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    if (!active) {
      setElapsedMs(0);
      return;
    }
    const started = performance.now();
    const timer = setInterval(() => {
      setElapsedMs(performance.now() - started);
    }, 250);
    return () => clearInterval(timer);
  }, [active, mode]);

  if (!active) return null;

  const elapsedSec = elapsedMs / 1000;
  const steps = STEP_MAP[mode];

  // Map liveProgress.stepIdx (0..3) cleanly onto current mode's stepper
  let currentStepIdx = 0;
  if (liveProgress) {
    currentStepIdx = Math.max(0, Math.min(steps.length - 1, liveProgress.stepIdx));
  } else {
    for (let i = 0; i < steps.length; i += 1) {
      if (elapsedSec >= steps[i].startSec) currentStepIdx = i;
    }
  }

  const expectedTotalSec =
    mode === 'full-3d-video' ? 95 : mode === 'h5-batch' ? 45 : mode === 'mp4-export' ? 40 : 18;
  const fallbackPct = Math.min(92, Math.round((1 - Math.exp(-elapsedSec / (expectedTotalSec * 0.6))) * 94));
  const pct = liveProgress
    ? Math.max(4, Math.min(99, Math.round(liveProgress.pct)))
    : fallbackPct;

  const headline = liveProgress?.statusLine?.trim() || DEFAULT_HEADLINE[mode];
  const subline = liveProgress?.subDetail?.trim() || topic.trim();
  const scenes = liveProgress?.scenes ?? [];
  const doneScenesCount = scenes.filter((s) => s.status === 'done').length;

  // COMPACT MODE (inside Studio Editor): sleek 1-row slim progress bar that never pushes the video stage down
  if (compact) {
    return (
      <div
        className="w-full rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-3"
        style={{
          background: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
          boxShadow: 'var(--shadow-sm)',
        }}
        role="status"
        aria-live="polite"
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <span
            className="w-6 h-6 rounded-full flex items-center justify-center shrink-0"
            style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
          >
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          </span>
          <span
            className="text-xs font-semibold truncate"
            style={{ color: 'var(--ink-primary)' }}
          >
            {headline}
          </span>
          {subline && subline !== headline && (
            <span
              className="hidden md:inline text-[11px] truncate max-w-[300px]"
              style={{ color: 'var(--ink-muted)' }}
            >
              · {subline}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div
            className="hidden sm:block w-28 h-1.5 rounded-full overflow-hidden"
            style={{ background: 'var(--bg-subtle)' }}
          >
            <div
              className="h-full rounded-full transition-[width] duration-500 ease-out studio-progress-sheen"
              style={{
                width: `${Math.max(6, pct)}%`,
                background: 'linear-gradient(90deg, var(--accent), var(--teal))',
              }}
            />
          </div>
          <span
            className="text-xs font-mono font-bold tabular-nums"
            style={{ color: 'var(--ink-primary)' }}
          >
            {pct}%
          </span>
          <span
            className="text-[11px] font-mono tabular-nums"
            style={{ color: 'var(--ink-muted)' }}
          >
            {formatElapsedClock(elapsedMs)}
          </span>
        </div>
      </div>
    );
  }

  // FULL MODE (Home Hub): ultra-clean Linear / Synthesia editorial studio card
  return (
    <div
      className="w-full rounded-3xl border px-4 sm:px-5 py-4 overflow-hidden transition-all"
      style={{
        background: 'var(--bg-surface)',
        borderColor: 'var(--border-strong)',
        boxShadow: 'var(--shadow-md)',
      }}
      role="status"
      aria-live="polite"
    >
      {/* Row 1: Single-Line Clean Header (Status on left, Tabular % + mm:ss on right — NEVER wraps) */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div
            className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
            style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
          >
            <Loader2 className="w-4 h-4 animate-spin" />
          </div>
          <div className="min-w-0 flex-1">
            <div
              className="text-[13.5px] font-bold leading-snug truncate"
              style={{ color: 'var(--ink-primary)' }}
            >
              {headline}
            </div>
            {subline && (
              <div
                className="text-[11.5px] leading-snug truncate mt-0.5"
                style={{ color: 'var(--ink-muted)' }}
              >
                {subline}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 font-mono tabular-nums">
          <span className="text-sm font-extrabold" style={{ color: 'var(--ink-primary)' }}>
            {pct}%
          </span>
          <span className="text-xs opacity-40" style={{ color: 'var(--ink-muted)' }}>
            ·
          </span>
          <span className="text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
            {formatElapsedClock(elapsedMs)}
          </span>
        </div>
      </div>

      {/* Row 2: Ultra-Slim Shimmer Progress Track */}
      <div
        className="w-full h-1.5 rounded-full overflow-hidden mt-3.5"
        style={{ background: 'var(--bg-subtle)' }}
      >
        <div
          className="h-full rounded-full transition-[width] duration-500 ease-out studio-progress-sheen"
          style={{
            width: `${Math.max(5, pct)}%`,
            background: 'linear-gradient(90deg, var(--accent), var(--teal))',
          }}
        />
      </div>

      {/* Row 3: Minimal 1-Line Horizontal Stepper (Fits cleanly on 390px Mobile & Desktop!) */}
      <div className="flex items-center justify-between gap-1 sm:gap-2 mt-3.5">
        {steps.map((st, idx) => {
          const isDone = idx < currentStepIdx;
          const isActive = idx === currentStepIdx;
          return (
            <React.Fragment key={st.id}>
              <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 shrink-0">
                <span
                  className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full flex items-center justify-center shrink-0 transition-colors"
                  style={{
                    background: isDone
                      ? 'var(--teal)'
                      : isActive
                        ? 'var(--accent-soft)'
                        : 'var(--bg-subtle)',
                    border: isActive ? '1.5px solid var(--accent)' : '1px solid transparent',
                    color: isDone ? '#FFFFFF' : isActive ? 'var(--accent)' : 'var(--ink-muted)',
                  }}
                >
                  {isDone ? (
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  ) : isActive ? (
                    <span
                      className="w-1.5 h-1.5 rounded-full animate-pulse"
                      style={{ background: 'var(--accent)' }}
                    />
                  ) : (
                    <span
                      className="w-1 h-1 rounded-full opacity-50"
                      style={{ background: 'var(--ink-muted)' }}
                    />
                  )}
                </span>
                <span
                  className="text-[10.5px] sm:text-xs whitespace-nowrap transition-colors"
                  style={{
                    color: isActive
                      ? 'var(--ink-primary)'
                      : isDone
                        ? 'var(--ink-secondary)'
                        : 'var(--ink-muted)',
                    fontWeight: isActive ? 700 : isDone ? 600 : 500,
                  }}
                >
                  {st.label}
                </span>
              </div>
              {idx < steps.length - 1 && (
                <div
                  className="flex-1 h-px min-w-[4px] transition-colors"
                  style={{
                    background: isDone ? 'var(--teal)' : 'var(--border-subtle)',
                    opacity: isDone ? 0.55 : 1,
                  }}
                />
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* Row 4: Real Live Scene Progress Grid (Appears automatically once real storyboard scenes exist!) */}
      {scenes.length > 0 && (
        <div className="mt-3.5 pt-3 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="flex items-center justify-between mb-2">
            <span
              className="text-[11px] font-semibold"
              style={{ color: 'var(--ink-muted)' }}
            >
              Phân cảnh bài giảng
            </span>
            <span
              className="text-[11px] font-mono font-semibold tabular-nums"
              style={{ color: 'var(--teal)' }}
            >
              {doneScenesCount}/{scenes.length} hoàn tất
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[192px] overflow-y-auto pr-0.5">
            {scenes.map((sc) => {
              const isDone = sc.status === 'done';
              const isActive = sc.status === 'active';
              return (
                <div
                  key={sc.id}
                  className="flex items-center gap-2 rounded-xl border px-2.5 py-1.5 transition-colors min-w-0"
                  style={{
                    background: isActive
                      ? 'var(--accent-soft)'
                      : isDone
                        ? 'var(--bg-elevated)'
                        : 'transparent',
                    borderColor: isActive
                      ? 'var(--accent)'
                      : isDone
                        ? 'var(--border-subtle)'
                        : 'var(--border-subtle)',
                    opacity: isDone || isActive ? 1 : 0.65,
                  }}
                >
                  <span className="w-4 h-4 flex items-center justify-center shrink-0">
                    {isDone ? (
                      <span
                        className="w-3.5 h-3.5 rounded-full flex items-center justify-center text-white"
                        style={{ background: 'var(--teal)' }}
                      >
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    ) : isActive ? (
                      <Loader2
                        className="w-3.5 h-3.5 animate-spin"
                        style={{ color: 'var(--accent)' }}
                      />
                    ) : (
                      <span
                        className="w-2 h-2 rounded-full border"
                        style={{ borderColor: 'var(--border-strong)' }}
                      />
                    )}
                  </span>
                  <span
                    className="text-[11px] font-mono tabular-nums shrink-0"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    {sc.index}.
                  </span>
                  <span
                    className="text-[11.5px] truncate"
                    style={{
                      color: isActive ? 'var(--ink-primary)' : 'var(--ink-secondary)',
                      fontWeight: isActive ? 600 : 500,
                    }}
                    title={sc.title}
                  >
                    {sc.title}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
