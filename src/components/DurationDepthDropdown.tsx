'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Clock, SlidersHorizontal, Zap } from 'lucide-react';
import {
  LECTURE_DEPTH_PRESETS,
  estimateVideoFinOps,
  inferDepthPresetFromDuration,
  resolveLectureDepthPlan,
  type LectureDepthPreset,
  type ProviderId,
} from '@/core/video-dsl';

interface DurationDepthDropdownProps {
  depthPreset?: LectureDepthPreset;
  targetDurationSec: number;
  onChange: (next: { depthPreset: LectureDepthPreset; targetDurationSec: number }) => void;
  /** Compact pill style for Home composer action bar; default is full-width form field */
  variant?: 'pill' | 'field';
  /** Allow toggling exact second slider inside popover */
  allowCustomSlider?: boolean;
  /** Context used to show live FinOps estimate & dynamic Comprehensive preview */
  providerId?: ProviderId;
  docChars?: number;
  imageCount?: number;
  align?: 'left' | 'right';
}

function formatMinSec(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return s === 0 ? `${m} phút` : `${m}p${String(s).padStart(2, '0')}s`;
}

export function DurationDepthDropdown({
  depthPreset,
  targetDurationSec,
  onChange,
  variant = 'field',
  allowCustomSlider = false,
  providerId = 'gemini',
  docChars = 0,
  imageCount = 0,
  align = 'left',
}: DurationDepthDropdownProps) {
  const [open, setOpen] = useState(false);
  const [showCustom, setShowCustom] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const activePresetId: LectureDepthPreset =
    depthPreset ?? inferDepthPresetFromDuration(targetDurationSec);
  const activeSpec =
    LECTURE_DEPTH_PRESETS.find((p) => p.id === activePresetId) ?? LECTURE_DEPTH_PRESETS[1];

  const activePlan = resolveLectureDepthPlan({
    depthPreset: activePresetId,
    targetDurationSec,
    docChars,
    imageCount,
  });

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const isPill = variant === 'pill';

  return (
    <div ref={wrapRef} className={`relative ${isPill ? 'inline-flex min-w-0 shrink' : 'w-full'}`}>
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Chọn độ dài và mức độ sâu bài giảng"
        className={
          isPill
            ? 'inline-flex items-center gap-1 sm:gap-1.5 rounded-full border px-2 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold transition-colors hover:opacity-95 min-w-0 max-w-full'
            : 'w-full flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors hover:opacity-95'
        }
        style={{
          background: open ? 'var(--accent-soft)' : isPill ? 'var(--bg-elevated)' : 'var(--bg-elevated)',
          borderColor: open ? 'var(--accent)' : 'var(--border-subtle)',
          color: open ? 'var(--accent)' : 'var(--ink-primary)',
        }}
      >
        <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
          {activeSpec.isAutoBadge ? (
            <span
              className="inline-flex items-center justify-center w-4 h-4 rounded-md text-white shrink-0"
              style={{ background: 'linear-gradient(135deg, #6366F1, #8B5CF6)' }}
            >
              <Zap className="w-2.5 h-2.5 fill-current" />
            </span>
          ) : (
            <Clock className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
          )}
          <span className="truncate">
            {isPill ? (
              <>
                <span className="sm:hidden">{activeSpec.shortTagVi.replace(' · ', ' ')}</span>
                <span className="hidden sm:inline">{activeSpec.shortTagVi}</span>
              </>
            ) : (
              `${activeSpec.labelVi} ${activeSpec.rangeVi}`
            )}
          </span>
          {!isPill && (
            <span
              className="text-[10px] font-mono px-1.5 py-0.5 rounded-md shrink-0"
              style={{ background: 'var(--bg-surface)', color: 'var(--ink-muted)' }}
            >
              ~{activePlan.targetBeats} cảnh
            </span>
          )}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
          style={{ color: open ? 'var(--accent)' : 'var(--ink-muted)' }}
        />
      </button>

      {/* Sleek Floating Popover Menu (viewport-safe & strictly below trigger on mobile 390px & desktop!) */}
      {open && (
        <div
          role="listbox"
          aria-label="Mức độ dài bài giảng"
          className={`absolute top-full z-50 mt-2 w-[calc(100vw-2.5rem)] max-w-[310px] sm:w-[308px] rounded-2xl border p-1.5 shadow-2xl ${
            align === 'right'
              ? 'right-0'
              : isPill
                ? '-left-11 sm:left-0'
                : 'left-0'
          }`}
          style={{
            background: 'var(--bg-surface)',
            borderColor: 'var(--border-strong)',
            boxShadow: '0 18px 42px -12px rgba(15, 23, 42, 0.28)',
          }}
        >
          <div className="flex flex-col gap-0.5">
            {LECTURE_DEPTH_PRESETS.map((opt) => {
              const selected = opt.id === activePresetId;
              const plan = resolveLectureDepthPlan({
                depthPreset: opt.id,
                targetDurationSec: opt.id === activePresetId ? targetDurationSec : opt.defaultDurationSec,
                docChars,
                imageCount,
              });
              const finops = estimateVideoFinOps({
                durationSec: plan.effectiveDurationSec,
                imageCount,
                docChars,
                providerId,
              });

              return (
                <button
                  key={opt.id}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onChange({
                      depthPreset: opt.id,
                      targetDurationSec: plan.effectiveDurationSec,
                    });
                    setShowCustom(false);
                    setOpen(false);
                  }}
                  className="w-full text-left rounded-xl px-3 py-2.5 transition-all flex items-center justify-between gap-2.5"
                  style={{
                    background: selected
                      ? opt.isAutoBadge
                        ? 'rgba(99, 102, 241, 0.12)'
                        : 'var(--accent-soft)'
                      : 'transparent',
                  }}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="text-[13px] font-bold tracking-tight"
                        style={{
                          color: selected
                            ? opt.isAutoBadge
                              ? '#6366F1'
                              : 'var(--accent)'
                            : 'var(--ink-primary)',
                        }}
                      >
                        {opt.labelVi}
                      </span>
                      <span
                        className="text-[12px] font-semibold"
                        style={{
                          color: selected
                            ? opt.isAutoBadge
                              ? '#6366F1'
                              : 'var(--accent)'
                            : 'var(--ink-secondary)',
                        }}
                      >
                        {opt.rangeVi}
                      </span>
                    </div>
                    <div className="text-[10.5px] mt-0.5 leading-snug" style={{ color: 'var(--ink-muted)' }}>
                      {opt.isAutoBadge && (docChars > 0 || imageCount > 0)
                        ? `Tự tính từ học liệu: ~${formatMinSec(plan.effectiveDurationSec)} (${plan.targetBeats} cảnh)`
                        : opt.descriptionVi}
                    </div>
                  </div>

                  {/* Right side: Zap badge for Comprehensive, or Check + VND cost pill */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    {!finops.isFreeLocal && (
                      <span
                        className="text-[10px] font-mono px-1.5 py-0.5 rounded-md hidden sm:inline"
                        style={{
                          background: 'var(--bg-elevated)',
                          color: 'var(--ink-muted)',
                        }}
                        title="Ước tính chi phí kịch bản AI (VNĐ)"
                      >
                        ~{finops.costVnd}đ
                      </span>
                    )}
                    {opt.isAutoBadge ? (
                      <span
                        className="inline-flex items-center justify-center w-6 h-6 rounded-lg text-white shadow-sm"
                        style={{ background: 'linear-gradient(135deg, #6366F1, #8B5CF6)' }}
                        title="Tự động co giãn thông minh theo tài liệu"
                      >
                        <Zap className="w-3.5 h-3.5 fill-current" />
                      </span>
                    ) : selected ? (
                      <Check className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>

          {allowCustomSlider && (
            <div
              className="mt-1.5 pt-2 px-2.5 pb-1.5 border-t"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <button
                type="button"
                onClick={() => setShowCustom((v) => !v)}
                className="w-full flex items-center justify-between text-[11px] font-semibold"
                style={{ color: 'var(--ink-secondary)' }}
              >
                <span className="inline-flex items-center gap-1.5">
                  <SlidersHorizontal className="w-3 h-3" />
                  Tùy chỉnh thời lượng chính xác
                </span>
                <span className="font-mono" style={{ color: 'var(--accent)' }}>
                  {formatMinSec(activePlan.effectiveDurationSec)}
                </span>
              </button>
              {showCustom && (
                <div className="mt-2">
                  <input
                    type="range"
                    min={60}
                    max={540}
                    step={15}
                    value={Math.max(60, Math.min(540, activePlan.effectiveDurationSec))}
                    onChange={(e) => {
                      const sec = Number(e.target.value);
                      onChange({
                        depthPreset: inferDepthPresetFromDuration(sec),
                        targetDurationSec: sec,
                      });
                    }}
                    className="w-full accent-orange-600"
                  />
                  <div className="flex justify-between text-[10px] font-mono" style={{ color: 'var(--ink-muted)' }}>
                    <span>1 phút</span>
                    <span>5 phút</span>
                    <span>9 phút</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
