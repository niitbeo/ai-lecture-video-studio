'use client';

import React, { useEffect, useState } from 'react';
import { Check, ChevronDown, Moon, Subtitles, Sun, Wand2, X } from 'lucide-react';
import {
  CORE_VISUAL_BACKGROUNDS,
  SUBTITLE_PRESET_OPTIONS,
  normalizeLectureTheme,
  type BrandPaletteId,
  type CoreVisualBackgroundSpec,
  type SubtitlePreset,
  type UniversityFacultyId,
  type UniversityFacultyPreset,
  type VideoThemeId,
  type VisualArtStyleId,
} from '@/core/video-dsl';

export interface StylePalettePickerProps {
  facultyId?: UniversityFacultyId;
  themeId?: VideoThemeId;
  artStyleId?: VisualArtStyleId;
  brandPaletteId?: BrandPaletteId;
  subtitlePreset?: SubtitlePreset;
  enableAiInfographic?: boolean;
  onSelectFaculty?: (preset: UniversityFacultyPreset | null) => void;
  onSelectThemeId?: (id: VideoThemeId) => void;
  onSelectArtStyle: (id: VisualArtStyleId) => void;
  onSelectBrandPalette: (id: BrandPaletteId) => void;
  onSelectSubtitlePreset?: (id: SubtitlePreset) => void;
  appearanceMode?: 'auto' | 'manual';
  autoDescription?: string;
  onSelectAutomatic?: () => void;
  compact?: boolean;
  extraRightSlot?: React.ReactNode;
}

const STREAMLINED_SUBTITLE_IDS: readonly SubtitlePreset[] = [
  'light-box',
  'classic',
  'reel-beige',
  'karaoke-gold',
  'word-box',
];

function renderThemePreview(bg: CoreVisualBackgroundSpec) {
  const isDark = bg.toneTagVi === 'Nền Tối';
  switch (bg.artStyleId) {
    case 'classic-clean':
      return (
        <svg viewBox="0 0 160 84" className="w-full h-full block">
          <rect width="160" height="84" fill="#F8F9FA" />
          <rect x="12" y="12" width="68" height="6" rx="3" fill="#1E293B" />
          <rect x="12" y="22" width="44" height="3.5" rx="1.75" fill="#94A3B8" />
          <rect x="12" y="32" width="84" height="40" rx="7" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.2" />
          <circle cx="38" cy="52" r="11" fill="rgba(37,99,235,0.12)" stroke="#2563EB" strokeWidth="1.6" />
          <path d="M51 52 H72" stroke="#2563EB" strokeWidth="2" strokeLinecap="round" />
          <rect x="74" y="45" width="14" height="14" rx="3" fill="#1E293B" />
          <rect x="104" y="32" width="44" height="17" rx="5" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.2" />
          <rect x="104" y="55" width="44" height="17" rx="5" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.2" />
        </svg>
      );
    case 'editorial-flat-vector':
      return (
        <svg viewBox="0 0 160 84" className="w-full h-full block">
          <rect width="160" height="84" fill="#FAF8F5" />
          <rect x="12" y="12" width="74" height="6" rx="2.5" fill="#1E293B" />
          <line x1="12" y1="23" x2="148" y2="23" stroke="#E5E0D5" strokeWidth="1.2" />
          <rect x="12" y="30" width="82" height="42" rx="7" fill="#FFFFFF" stroke="#E5E0D5" strokeWidth="1.2" />
          <circle cx="36" cy="51" r="12" fill="rgba(30,58,138,0.10)" stroke="#1E3A8A" strokeWidth="1.6" />
          <path d="M50 51 H68" stroke="#D97706" strokeWidth="2" strokeLinecap="round" />
          <circle cx="74" cy="51" r="6" fill="#D97706" />
          <line x1="102" y1="34" x2="102" y2="48" stroke="#1E3A8A" strokeWidth="2.4" strokeLinecap="round" />
          <rect x="108" y="36" width="38" height="4" rx="1.5" fill="#1E293B" />
          <rect x="108" y="43" width="28" height="3" rx="1" fill="#78716C" />
          <line x1="102" y1="54" x2="102" y2="68" stroke="#D97706" strokeWidth="2.4" strokeLinecap="round" />
          <rect x="108" y="56" width="34" height="4" rx="1.5" fill="#1E293B" />
          <rect x="108" y="63" width="24" height="3" rx="1" fill="#78716C" />
        </svg>
      );
    case 'edu-light-grid':
      return (
        <svg viewBox="0 0 160 84" className="w-full h-full block">
          <rect width="160" height="84" fill="#F8FAFC" />
          <path d="M0 16 H160 M0 32 H160 M0 48 H160 M0 64 H160 M24 0 V84 M48 0 V84 M72 0 V84 M96 0 V84 M120 0 V84 M144 0 V84" stroke="#CBD5E1" strokeWidth="0.65" opacity="0.65" />
          <rect x="14" y="14" width="66" height="5.5" rx="2.5" fill="#1E293B" />
          <rect x="14" y="28" width="84" height="44" rx="6" fill="rgba(255,255,255,0.92)" stroke="#CBD5E1" strokeWidth="1.2" />
          <path d="M26 56 L46 38 L66 52 L86 36" fill="none" stroke="#0284C7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="46" cy="38" r="3" fill="#0284C7" />
          <circle cx="86" cy="36" r="3" fill="#059669" />
          <rect x="106" y="28" width="40" height="19" rx="5" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.1" />
          <rect x="106" y="53" width="40" height="19" rx="5" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.1" />
        </svg>
      );
    case 'edu-mesh-sky':
      return (
        <svg viewBox="0 0 160 84" className="w-full h-full block">
          <defs>
            <linearGradient id="skyMeshG" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#E0F2FE" />
              <stop offset="50%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#E0F2FE" />
            </linearGradient>
          </defs>
          <rect width="160" height="84" fill="url(#skyMeshG)" />
          <rect x="14" y="13" width="74" height="6" rx="3" fill="#1E293B" />
          <rect x="14" y="29" width="132" height="42" rx="8" fill="rgba(255,255,255,0.88)" stroke="#BAE6FD" strokeWidth="1.2" />
          <rect x="24" y="40" width="32" height="20" rx="5" fill="#E0F2FE" stroke="#0284C7" strokeWidth="1.3" />
          <path d="M60 50 H76" stroke="#2563EB" strokeWidth="1.8" strokeLinecap="round" />
          <rect x="80" y="40" width="54" height="20" rx="5" fill="#F0F9FF" stroke="#38BDF8" strokeWidth="1.3" />
        </svg>
      );
    case 'edu-mesh-mint':
      return (
        <svg viewBox="0 0 160 84" className="w-full h-full block">
          <defs>
            <linearGradient id="mintMeshG" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ECFDF5" />
              <stop offset="52%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#FFFBEB" />
            </linearGradient>
          </defs>
          <rect width="160" height="84" fill="url(#mintMeshG)" />
          <rect x="14" y="13" width="70" height="6" rx="3" fill="#1E293B" />
          <rect x="14" y="29" width="62" height="42" rx="8" fill="rgba(255,255,255,0.9)" stroke="#A7F3D0" strokeWidth="1.2" />
          <circle cx="45" cy="50" r="12" fill="#ECFDF5" stroke="#059669" strokeWidth="1.5" />
          <rect x="84" y="29" width="62" height="42" rx="8" fill="rgba(255,255,255,0.9)" stroke="#FDE68A" strokeWidth="1.2" />
          <rect x="94" y="42" width="42" height="5" rx="2" fill="#047857" />
          <rect x="94" y="52" width="32" height="4" rx="2" fill="#D97706" />
        </svg>
      );
    case 'edu-dark-keynote':
      return (
        <svg viewBox="0 0 160 84" className="w-full h-full block">
          <rect width="160" height="84" fill="#0F172A" />
          <rect x="14" y="16" width="76" height="52" rx="7" fill="#1E293B" stroke="rgba(148,163,184,0.28)" strokeWidth="1.1" />
          <ellipse cx="52" cy="42" rx="22" ry="9" fill="none" stroke="#38BDF8" strokeWidth="1.3" transform="rotate(-18 52 42)" />
          <circle cx="52" cy="42" r="7.5" fill="#A78BFA" />
          <circle cx="72" cy="36" r="3.5" fill="#38BDF8" />
          <rect x="98" y="16" width="48" height="23" rx="6" fill="#1E293B" stroke="rgba(148,163,184,0.25)" strokeWidth="1" />
          <rect x="98" y="45" width="48" height="23" rx="6" fill="rgba(167,139,250,0.16)" stroke="rgba(167,139,250,0.42)" strokeWidth="1" />
        </svg>
      );
    case 'edu-charcoal-matte':
      return (
        <svg viewBox="0 0 160 84" className="w-full h-full block">
          <rect width="160" height="84" fill="#18181B" />
          <rect x="14" y="13" width="68" height="5.5" rx="2.5" fill="#F4F4F5" />
          <rect x="14" y="27" width="84" height="43" rx="7" fill="#27272A" stroke="rgba(244,244,245,0.16)" strokeWidth="1.1" />
          <rect x="24" y="38" width="22" height="22" rx="4" fill="#38BDF8" opacity="0.85" />
          <rect x="52" y="44" width="20" height="16" rx="4" fill="#34D399" opacity="0.85" />
          <rect x="78" y="34" width="12" height="26" rx="4" fill="#FBBF24" opacity="0.85" />
          <rect x="105" y="27" width="41" height="19" rx="5" fill="#27272A" stroke="rgba(244,244,245,0.14)" strokeWidth="1" />
          <rect x="105" y="51" width="41" height="19" rx="5" fill="#27272A" stroke="rgba(244,244,245,0.14)" strokeWidth="1" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 160 84" className="w-full h-full block">
          <rect width="160" height="84" fill={isDark ? '#1E3A5F' : '#F8FAFC'} />
          <path d="M0 21 H160 M0 42 H160 M0 63 H160 M32 0 V84 M64 0 V84 M96 0 V84 M128 0 V84" stroke="#FFFFFF" strokeWidth="0.6" opacity="0.16" />
          <rect x="16" y="16" width="76" height="50" rx="5" fill="rgba(15,28,52,0.78)" stroke="rgba(125,211,252,0.48)" strokeWidth="1.2" />
          <line x1="16" y1="41" x2="92" y2="41" stroke="#38BDF8" strokeWidth="1" strokeDasharray="3 2" />
          <circle cx="54" cy="41" r="14" fill="none" stroke="#F0F9FF" strokeWidth="1.3" />
          <rect x="102" y="16" width="42" height="22" rx="5" fill="rgba(56,189,248,0.14)" stroke="rgba(125,211,252,0.38)" strokeWidth="1" />
          <line x1="109" y1="27" x2="136" y2="27" stroke="#F59E0B" strokeWidth="2.2" strokeLinecap="round" />
          <rect x="102" y="44" width="42" height="22" rx="5" fill="rgba(56,189,248,0.12)" stroke="rgba(125,211,252,0.3)" strokeWidth="1" />
        </svg>
      );
  }
}

export function StylePalettePicker({
  themeId,
  artStyleId,
  subtitlePreset,
  onSelectThemeId,
  onSelectArtStyle,
  onSelectBrandPalette,
  onSelectSubtitlePreset,
  appearanceMode,
  autoDescription,
  onSelectAutomatic,
  compact = false,
  extraRightSlot,
}: StylePalettePickerProps) {
  const [openDrawer, setOpenDrawer] = useState<'none' | 'appearance' | 'subtitles'>('none');

  useEffect(() => {
    if (openDrawer === 'none') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenDrawer('none');
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [openDrawer]);

  const activeCoreBg = normalizeLectureTheme({ themeId, artStyleId });
  const isDarkActive = activeCoreBg.toneTagVi === 'Nền Tối';
  const lightThemes = CORE_VISUAL_BACKGROUNDS.filter((b) => b.toneTagVi === 'Nền Sáng');
  const darkThemes = CORE_VISUAL_BACKGROUNDS.filter((b) => b.toneTagVi === 'Nền Tối');

  const subtitleChoices = SUBTITLE_PRESET_OPTIONS.filter((s) =>
    STREAMLINED_SUBTITLE_IDS.includes(s.id),
  );
  const activeSub =
    SUBTITLE_PRESET_OPTIONS.find((s) => s.id === subtitlePreset) ?? SUBTITLE_PRESET_OPTIONS[0];

  const handleSelectTheme = (bg: CoreVisualBackgroundSpec) => {
    onSelectArtStyle(bg.artStyleId);
    if (onSelectThemeId) onSelectThemeId(bg.themeId);
    onSelectBrandPalette('style-default');
    if (onSelectSubtitlePreset) onSelectSubtitlePreset(bg.subtitlePreset);
    setOpenDrawer('none');
  };

  return (
    <div className="space-y-2">
      {/* Single Clean Control Row */}
      <div className="flex flex-nowrap items-center justify-between gap-1.5 min-w-0">
        <div className="flex flex-nowrap items-center gap-1.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => setOpenDrawer((cur) => (cur === 'appearance' ? 'none' : 'appearance'))}
            className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition min-w-0 shrink"
            style={{
              background: openDrawer === 'appearance' ? 'var(--accent-soft)' : 'var(--bg-surface)',
              borderColor: openDrawer === 'appearance' ? 'var(--accent)' : 'var(--border-strong)',
              color: 'var(--ink-primary)',
            }}
            title="Chọn 1 trong 8 Hình nền chuẩn (5 Sáng · 3 Tối chống lóa, WCAG ≥ 4.5:1)"
          >
            <span
              className="w-3.5 h-3.5 rounded-full border shrink-0 shadow-xs"
              style={{
                background: activeCoreBg.previewBg,
                borderColor: isDarkActive ? '#64748B' : '#CBD5E1',
              }}
            />
            {isDarkActive ? (
              <Moon className="w-3 h-3 shrink-0 opacity-75" />
            ) : (
              <Sun className="w-3 h-3 shrink-0 opacity-75" />
            )}
            <span className="truncate max-w-[190px]">
              {compact ? activeCoreBg.nameVi : `${isDarkActive ? 'Tối' : 'Sáng'} · ${activeCoreBg.nameVi}`}
            </span>
            <ChevronDown className="w-3 h-3 opacity-60 shrink-0" />
          </button>

          {onSelectSubtitlePreset && (
            <button
              type="button"
              onClick={() => setOpenDrawer((cur) => (cur === 'subtitles' ? 'none' : 'subtitles'))}
              className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition min-w-0 shrink-0"
              style={{
                background: openDrawer === 'subtitles' ? 'var(--accent-soft)' : 'var(--bg-surface)',
                borderColor: openDrawer === 'subtitles' ? 'var(--accent)' : 'var(--border-strong)',
                color: 'var(--ink-primary)',
              }}
              title="Chọn kiểu hiển thị phụ đề"
            >
              <Subtitles className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
              <span className="truncate max-w-[120px] hidden sm:inline">
                {activeSub.labelVi.split(' (')[0]}
              </span>
              <ChevronDown className="w-3 h-3 opacity-60 shrink-0" />
            </button>
          )}
        </div>

        {extraRightSlot && (
          <div className="flex flex-nowrap items-center gap-1.5 shrink-0">{extraRightSlot}</div>
        )}
      </div>

      {/* Canonical 4-Theme Light/Dark Drawer (2 Sáng + 2 Tối — Zero CSS Clashes) */}
      {openDrawer === 'appearance' && (
        <div
          className="rounded-2xl border p-3 space-y-3 shadow-lg"
          style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-strong)' }}
        >
          <div
            className="flex items-center justify-between gap-2 pb-2 border-b"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-bold" style={{ color: 'var(--ink-primary)' }}>
                Hình nền Bài giảng (8 chuẩn chống lóa · 5 Sáng / 3 Tối)
              </span>
              {onSelectAutomatic && (
                <button
                  type="button"
                  onClick={() => {
                    onSelectAutomatic();
                    setOpenDrawer('none');
                  }}
                  className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold transition"
                  style={{
                    borderColor: appearanceMode === 'auto' ? 'var(--accent)' : 'var(--border-subtle)',
                    color: appearanceMode === 'auto' ? 'var(--accent)' : 'var(--ink-secondary)',
                    background: appearanceMode === 'auto' ? 'var(--accent-soft)' : 'var(--bg-surface)',
                  }}
                  title={autoDescription || 'Tự chọn giao diện Sáng/Tối phù hợp chủ đề bài giảng'}
                >
                  <Wand2 className="w-3 h-3 shrink-0" />
                  <span>{appearanceMode === 'auto' ? 'Tự động: Bật' : 'Dùng tự động'}</span>
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setOpenDrawer('none')}
              className="p-1 rounded-lg hover:opacity-75 shrink-0"
              style={{ color: 'var(--ink-muted)' }}
              aria-label="Đóng bảng chọn giao diện"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-3">
            {/* Light Group (5 anti-glare backgrounds) */}
            <div className="space-y-1.5">
              <div
                className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider px-0.5"
                style={{ color: 'var(--ink-muted)' }}
              >
                <Sun className="w-3 h-3" />
                <span>Nền Sáng chống chói ({lightThemes.length})</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {lightThemes.map((bg) => {
                  const active = activeCoreBg.artStyleId === bg.artStyleId;
                  return (
                    <button
                      key={bg.artStyleId}
                      type="button"
                      onClick={() => handleSelectTheme(bg)}
                      className="rounded-xl border p-2 text-left transition flex flex-col gap-1.5 hover:shadow-sm"
                      style={{
                        background: active ? 'var(--accent-soft)' : 'var(--bg-surface)',
                        borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                      }}
                    >
                      <div
                        className="aspect-video w-full rounded-lg border overflow-hidden relative"
                        style={{ background: bg.previewBg, borderColor: 'rgba(148,163,184,0.28)' }}
                      >
                        {renderThemePreview(bg)}
                        {active && (
                          <span
                            className="absolute top-1 right-1 rounded-full p-0.5 text-white shadow"
                            style={{ background: 'var(--accent)' }}
                          >
                            <Check className="w-2.5 h-2.5" />
                          </span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold truncate" style={{ color: 'var(--ink-primary)' }}>
                          {bg.nameVi}
                        </div>
                        <div className="text-[9.5px] leading-snug line-clamp-2 mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                          {bg.descVi}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Dark Group (3 anti-glare matte/blueprint backgrounds) */}
            <div className="space-y-1.5">
              <div
                className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider px-0.5"
                style={{ color: 'var(--ink-muted)' }}
              >
                <Moon className="w-3 h-3" />
                <span>Nền Tối chống lóa ({darkThemes.length})</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {darkThemes.map((bg) => {
                  const active = activeCoreBg.artStyleId === bg.artStyleId;
                  return (
                    <button
                      key={bg.artStyleId}
                      type="button"
                      onClick={() => handleSelectTheme(bg)}
                      className="rounded-xl border p-2 text-left transition flex flex-col gap-1.5 hover:shadow-sm"
                      style={{
                        background: active ? 'var(--accent-soft)' : 'var(--bg-surface)',
                        borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                      }}
                    >
                      <div
                        className="aspect-video w-full rounded-lg border overflow-hidden relative"
                        style={{ background: bg.previewBg, borderColor: 'rgba(148,163,184,0.28)' }}
                      >
                        {renderThemePreview(bg)}
                        {active && (
                          <span
                            className="absolute top-1 right-1 rounded-full p-0.5 text-white shadow"
                            style={{ background: 'var(--accent)' }}
                          >
                            <Check className="w-2.5 h-2.5" />
                          </span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold truncate" style={{ color: 'var(--ink-primary)' }}>
                          {bg.nameVi}
                        </div>
                        <div className="text-[9.5px] leading-snug line-clamp-2 mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                          {bg.descVi}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Clean Subtitle Style Drawer (5 curated styles) */}
      {openDrawer === 'subtitles' && onSelectSubtitlePreset && (
        <div
          className="rounded-2xl border p-3 space-y-2 shadow-lg"
          style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-strong)' }}
        >
          <div className="flex items-center justify-between">
            <div className="text-xs font-bold flex items-center gap-1.5" style={{ color: 'var(--ink-primary)' }}>
              <Subtitles className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
              Kiểu Phụ đề
            </div>
            <button
              type="button"
              onClick={() => setOpenDrawer('none')}
              className="p-1 rounded-lg"
              style={{ color: 'var(--ink-muted)' }}
              aria-label="Đóng bảng phụ đề"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
            {subtitleChoices.map((sp) => {
              const active = activeSub.id === sp.id;
              return (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => {
                    onSelectSubtitlePreset(sp.id);
                    setOpenDrawer('none');
                  }}
                  className="rounded-xl border p-1.5 text-left transition flex flex-col gap-1"
                  style={{
                    background: active ? 'var(--accent-soft)' : 'var(--bg-surface)',
                    borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                  }}
                >
                  <div
                    className="rounded px-1.5 py-1 text-center text-[10px] font-bold truncate"
                    style={{
                      background: sp.previewBg,
                      color: sp.previewText,
                      border: '1px solid rgba(148,163,184,0.22)',
                    }}
                  >
                    Ví dụ{' '}
                    <span
                      style={
                        sp.id === 'word-box'
                          ? { background: '#7C3AED', color: '#fff', padding: '0 3px', borderRadius: 3 }
                          : sp.previewHighlight
                            ? { color: sp.previewHighlight }
                            : undefined
                      }
                    >
                      nổi bật
                    </span>
                  </div>
                  <div className="text-[10.5px] font-bold truncate" style={{ color: 'var(--ink-primary)' }}>
                    {sp.labelVi.split(' (')[0]}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
