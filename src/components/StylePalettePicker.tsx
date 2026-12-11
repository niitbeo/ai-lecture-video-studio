'use client';

import React, { useState } from 'react';
import { Check, Palette, Subtitles, Wand2, ChevronDown, X } from 'lucide-react';
import {
  BRAND_COLOR_PALETTES,
  CORE_VISUAL_BACKGROUNDS,
  SUBTITLE_PRESET_OPTIONS,
  getBrandPalette,
  getVideoTheme,
  getVisualArtStyle,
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
  compact?: boolean;
  extraRightSlot?: React.ReactNode;
}

function renderCoreBackgroundPreview(bg: CoreVisualBackgroundSpec) {
  switch (bg.artStyleId) {
    case 'editorial-flat-vector':
      return (
        <svg viewBox="0 0 160 88" className="w-full h-full block">
          <rect width="160" height="88" fill="#F9F6F0" />
          <rect x="14" y="12" width="76" height="6" rx="2" fill="#0F172A" />
          <line x1="14" y1="23" x2="146" y2="23" stroke="#E2DDD2" strokeWidth="1.2" />
          <rect x="14" y="30" width="78" height="46" rx="6" fill="#FFFFFF" stroke="#E2DDD2" strokeWidth="1.2" />
          <circle cx="38" cy="53" r="13" fill="rgba(30,58,138,0.12)" stroke="#1E3A8A" strokeWidth="1.6" />
          <path d="M51 53 H68" stroke="#D97706" strokeWidth="2" strokeLinecap="round" />
          <circle cx="74" cy="53" r="6" fill="#D97706" />
          <line x1="100" y1="34" x2="100" y2="48" stroke="#1E3A8A" strokeWidth="2.4" strokeLinecap="round" />
          <rect x="106" y="36" width="36" height="4" rx="1.5" fill="#0F172A" />
          <rect x="106" y="43" width="28" height="3" rx="1" fill="#64748B" />
          <line x1="100" y1="56" x2="100" y2="70" stroke="#D97706" strokeWidth="2.4" strokeLinecap="round" />
          <rect x="106" y="58" width="34" height="4" rx="1.5" fill="#0F172A" />
          <rect x="106" y="65" width="24" height="3" rx="1" fill="#64748B" />
        </svg>
      );
    case 'edu-whiteboard':
      return (
        <svg viewBox="0 0 160 88" className="w-full h-full block">
          <rect width="160" height="88" fill="#F7F7F5" />
          <line x1="16" y1="54" x2="144" y2="54" stroke="#27272A" strokeWidth="1.4" opacity="0.26" />
          <path d="M 78 52 C 70 42 66 36 66 29 A 12 12 0 1 1 90 29 C 90 36 86 42 78 52 Z" fill="#D96B43" />
          <circle cx="78" cy="29" r="4.5" fill="#FFFFFF" />
          <rect x="20" y="62" width="120" height="16" rx="5" fill="#FFFFFF" stroke="#27272A" strokeWidth="1.3" />
          <line x1="28" y1="70" x2="108" y2="70" stroke="#18181B" strokeWidth="2" strokeLinecap="round" />
          <g transform="translate(114,40) rotate(35)">
            <polygon points="0,0 5,-2 5,2" fill="#18181B" />
            <rect x="5" y="-3.5" width="24" height="7" rx="2" fill="#FFFFFF" stroke="#18181B" strokeWidth="1.2" />
            <rect x="10" y="-2.5" width="10" height="5" fill="#D96B43" />
          </g>
        </svg>
      );
    case 'edu-swiss-academic':
      return (
        <svg viewBox="0 0 160 88" className="w-full h-full block">
          <rect width="160" height="88" fill="#F2F2EF" />
          <path d="M0 29 H160 M0 58 H160 M53 0 V88 M106 0 V88" stroke="#0A0A0A" strokeWidth="0.6" opacity="0.12" />
          <rect x="14" y="12" width="46" height="64" fill="#FFFFFF" stroke="#0A0A0A" strokeWidth="1.4" />
          <rect x="14" y="12" width="5" height="64" fill="#D92D20" />
          <circle cx="96" cy="52" r="17" fill="#D92D20" />
          <rect x="68" y="14" width="76" height="11" fill="#0A0A0A" />
          <rect x="120" y="34" width="24" height="42" fill="#FFFFFF" stroke="#0A0A0A" strokeWidth="1.4" />
        </svg>
      );
    case 'classic-clean':
      return (
        <svg viewBox="0 0 160 88" className="w-full h-full block">
          <rect width="160" height="88" fill="#F3FAF7" />
          <rect x="14" y="14" width="82" height="60" rx="8" fill="#FFFFFF" stroke="#99F6E4" strokeWidth="1.4" />
          <circle cx="42" cy="44" r="14" fill="rgba(13,148,136,0.14)" stroke="#0D9488" strokeWidth="1.6" />
          <circle cx="72" cy="34" r="7" fill="rgba(37,99,235,0.16)" stroke="#2563EB" strokeWidth="1.4" />
          <circle cx="74" cy="55" r="6" fill="rgba(13,148,136,0.22)" stroke="#0D9488" strokeWidth="1.4" />
          <line x1="54" y1="39" x2="66" y2="35" stroke="#0D9488" strokeWidth="1.4" />
          <line x1="54" y1="49" x2="68" y2="54" stroke="#2563EB" strokeWidth="1.4" />
          <rect x="104" y="16" width="42" height="25" rx="6" fill="#FFFFFF" stroke="#CCFBF1" strokeWidth="1.2" />
          <rect x="104" y="48" width="42" height="25" rx="6" fill="#FFFFFF" stroke="#CCFBF1" strokeWidth="1.2" />
          <rect x="104" y="16" width="3.5" height="25" rx="1.5" fill="#0D9488" />
          <rect x="104" y="48" width="3.5" height="25" rx="1.5" fill="#2563EB" />
        </svg>
      );
    case 'edu-dark-keynote':
      return (
        <svg viewBox="0 0 160 88" className="w-full h-full block">
          <rect width="160" height="88" fill="#090B10" />
          <ellipse cx="80" cy="14" rx="68" ry="30" fill="#38BDF8" opacity="0.16" />
          <rect x="16" y="18" width="74" height="52" rx="7" fill="rgba(255,255,255,0.06)" stroke="rgba(56,189,248,0.45)" strokeWidth="1.2" />
          <ellipse cx="53" cy="44" rx="22" ry="9" fill="none" stroke="#38BDF8" strokeWidth="1.3" transform="rotate(-18 53 44)" />
          <circle cx="53" cy="44" r="8" fill="#F59E0B" />
          <circle cx="73" cy="38" r="3.5" fill="#38BDF8" />
          <rect x="98" y="18" width="46" height="23" rx="6" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
          <rect x="98" y="47" width="46" height="23" rx="6" fill="rgba(167,139,250,0.14)" stroke="rgba(167,139,250,0.45)" strokeWidth="1" />
        </svg>
      );
    case 'edu-chalkboard':
      return (
        <svg viewBox="0 0 160 88" className="w-full h-full block">
          <rect width="160" height="88" fill="#1B342B" />
          <path d="M 20 64 Q 52 18 84 46 T 140 24" fill="none" stroke="#F4F3EC" strokeWidth="2" strokeLinecap="round" />
          <line x1="20" y1="68" x2="142" y2="68" stroke="rgba(244,243,236,0.45)" strokeWidth="1.2" />
          <line x1="24" y1="16" x2="24" y2="72" stroke="rgba(244,243,236,0.45)" strokeWidth="1.2" />
          <circle cx="64" cy="36" r="4.5" fill="#F59E0B" />
          <rect x="86" y="50" width="52" height="14" rx="4" fill="rgba(20,40,33,0.8)" stroke="rgba(244,243,236,0.4)" strokeDasharray="3 2" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 160 88" className="w-full h-full block">
          <rect width="160" height="88" fill="#0D2448" />
          <path d="M0 22 H160 M0 44 H160 M0 66 H160 M32 0 V88 M64 0 V88 M96 0 V88 M128 0 V88" stroke="#7DD3FC" strokeWidth="0.6" opacity="0.25" />
          <rect x="20" y="18" width="76" height="48" fill="none" stroke="#7DD3FC" strokeWidth="1.4" />
          <line x1="20" y1="42" x2="96" y2="42" stroke="#38BDF8" strokeWidth="1" strokeDasharray="3 2" />
          <circle cx="58" cy="42" r="14" fill="none" stroke="#F0F9FF" strokeWidth="1.3" />
          <rect x="106" y="18" width="38" height="21" fill="rgba(56,189,248,0.14)" stroke="#38BDF8" strokeWidth="1" />
          <line x1="112" y1="27" x2="136" y2="27" stroke="#F59E0B" strokeWidth="2" />
          <rect x="106" y="45" width="38" height="21" fill="rgba(56,189,248,0.14)" stroke="#7DD3FC" strokeWidth="1" />
        </svg>
      );
  }
}

export function StylePalettePicker({
  themeId,
  artStyleId,
  brandPaletteId,
  subtitlePreset,
  onSelectThemeId,
  onSelectArtStyle,
  onSelectBrandPalette,
  onSelectSubtitlePreset,
  compact = false,
  extraRightSlot,
}: StylePalettePickerProps) {
  const [openDrawer, setOpenDrawer] = useState<'none' | 'appearance' | 'subtitles'>('none');
  const [appearanceTab, setAppearanceTab] = useState<'backgrounds' | 'palettes'>('backgrounds');

  const activeTheme = getVideoTheme(themeId);
  const activeStyle = getVisualArtStyle(artStyleId);
  const activePalette = getBrandPalette(brandPaletteId);
  const activeCoreBg =
    CORE_VISUAL_BACKGROUNDS.find((b) => b.artStyleId === artStyleId) ??
    CORE_VISUAL_BACKGROUNDS.find((b) => b.themeId === themeId) ??
    CORE_VISUAL_BACKGROUNDS[0];
  const activeSub =
    SUBTITLE_PRESET_OPTIONS.find((s) => s.id === subtitlePreset) ?? SUBTITLE_PRESET_OPTIONS[0];

  const displayStyleName =
    CORE_VISUAL_BACKGROUNDS.find((b) => b.artStyleId === artStyleId)?.nameVi ?? activeStyle.nameVi;
  const appearanceLabel =
    activePalette.id === 'style-default'
      ? displayStyleName
      : `${displayStyleName} · ${activePalette.nameVi}`;

  return (
    <div className="space-y-2">
      {/* Single Clean Bar — Always 1 single horizontal row on BOTH Mobile & Desktop! */}
      <div className="flex flex-nowrap items-center justify-between gap-1 sm:gap-1.5 min-w-0">
        <div className="flex flex-nowrap items-center gap-1 sm:gap-1.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => setOpenDrawer((cur) => (cur === 'appearance' ? 'none' : 'appearance'))}
            className="inline-flex items-center gap-1 sm:gap-1.5 rounded-lg border px-2 sm:px-2.5 py-1 text-[11px] font-semibold transition min-w-0 shrink"
            style={{
              background: openDrawer === 'appearance' ? 'rgba(14,165,233,0.12)' : 'var(--bg-surface)',
              borderColor: openDrawer === 'appearance' ? 'var(--accent)' : 'var(--border-strong)',
              color: 'var(--ink-primary)',
            }}
            title="Chọn Tông nền Slide (7 tông Sáng/Tối) & Màu nhấn (12 bảng màu) — áp dụng tự do cho mọi lĩnh vực"
          >
            <span className="inline-flex items-center -space-x-1 shrink-0">
              <span
                className="w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full border border-white/70"
                style={{
                  background:
                    activePalette.id === 'style-default' ? activeCoreBg.previewBg : activePalette.primary,
                }}
              />
              <span
                className="w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full border border-white/70"
                style={{
                  background:
                    activePalette.id === 'style-default' ? activeTheme.accent : activePalette.accent,
                }}
              />
            </span>
            <span className="truncate sm:hidden">{displayStyleName}</span>
            <span className="truncate max-w-[230px] hidden sm:inline">
              {compact ? `Màu & Nền: ${appearanceLabel}` : `Màu & Nền Slide: ${appearanceLabel}`}
            </span>
            <ChevronDown className="w-3 h-3 opacity-60 shrink-0" />
          </button>

          {onSelectSubtitlePreset && (
            <button
              type="button"
              onClick={() => setOpenDrawer((cur) => (cur === 'subtitles' ? 'none' : 'subtitles'))}
              className="inline-flex items-center gap-1 sm:gap-1.5 rounded-lg border px-2 sm:px-2.5 py-1 text-[11px] font-semibold transition min-w-0 shrink-0 max-w-[104px] sm:max-w-none"
              style={{
                background: openDrawer === 'subtitles' ? 'rgba(14,165,233,0.12)' : 'var(--bg-surface)',
                borderColor: openDrawer === 'subtitles' ? 'var(--accent)' : 'var(--border-strong)',
                color: 'var(--ink-primary)',
              }}
              title="Chọn kiểu hiển thị phụ đề"
            >
              <Subtitles className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
              <span className="truncate sm:hidden">{activeSub.labelVi.split(' (')[0]}</span>
              <span className="truncate max-w-[145px] hidden sm:inline">
                Phụ đề: {activeSub.labelVi.split(' (')[0]}
              </span>
              <ChevronDown className="w-3 h-3 opacity-60 shrink-0" />
            </button>
          )}
        </div>

        {extraRightSlot && <div className="flex flex-nowrap items-center gap-1 sm:gap-1.5 shrink-0">{extraRightSlot}</div>}
      </div>

      {/* Streamlined 2-Tab Appearance Popover: 7 Core Visual Backgrounds + 12 Accent Palettes */}
      {openDrawer === 'appearance' && (
        <div
          className="rounded-2xl border p-3 space-y-2.5 shadow-lg"
          style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-strong)' }}
        >
          <div
            className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div
              className="inline-flex items-center gap-1 rounded-xl p-0.5 border"
              style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <button
                type="button"
                onClick={() => setAppearanceTab('backgrounds')}
                className="rounded-lg px-2.5 py-1 text-[11px] font-bold transition"
                style={{
                  background: appearanceTab === 'backgrounds' ? 'var(--accent)' : 'transparent',
                  color: appearanceTab === 'backgrounds' ? '#ffffff' : 'var(--ink-secondary)',
                }}
              >
                1. Tông Nền Chủ Đạo ({CORE_VISUAL_BACKGROUNDS.length})
              </button>
              <button
                type="button"
                onClick={() => setAppearanceTab('palettes')}
                className="rounded-lg px-2.5 py-1 text-[11px] font-bold transition inline-flex items-center gap-1.5"
                style={{
                  background: appearanceTab === 'palettes' ? 'var(--accent)' : 'transparent',
                  color: appearanceTab === 'palettes' ? '#ffffff' : 'var(--ink-secondary)',
                }}
              >
                <Palette className="w-3 h-3" />
                2. Màu Nhấn ({BRAND_COLOR_PALETTES.length})
              </button>
            </div>
            <button
              type="button"
              onClick={() => setOpenDrawer('none')}
              className="p-1 rounded-lg hover:opacity-75"
              style={{ color: 'var(--ink-muted)' }}
              aria-label="Đóng bảng chọn màu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {appearanceTab === 'backgrounds' ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
              {CORE_VISUAL_BACKGROUNDS.map((bg) => {
                const active = artStyleId === bg.artStyleId;
                return (
                  <button
                    key={bg.artStyleId}
                    type="button"
                    onClick={() => {
                      onSelectArtStyle(bg.artStyleId);
                      if (onSelectThemeId) onSelectThemeId(bg.themeId);
                      if (onSelectSubtitlePreset) onSelectSubtitlePreset(bg.subtitlePreset);
                    }}
                    className="rounded-xl border p-2 text-left transition flex flex-col gap-1.5 hover:shadow-sm"
                    style={{
                      background: active ? 'rgba(14,165,233,0.12)' : 'var(--bg-surface)',
                      borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                    }}
                  >
                    <div
                      className="aspect-video w-full rounded-lg border overflow-hidden relative"
                      style={{ background: bg.previewBg, borderColor: 'rgba(148,163,184,0.28)' }}
                    >
                      {renderCoreBackgroundPreview(bg)}
                      <span
                        className="absolute top-1 left-1 rounded px-1.5 py-0.5 text-[8.5px] font-bold"
                        style={{
                          background: bg.toneTagVi === 'Nền Tối' ? 'rgba(15,23,42,0.82)' : 'rgba(255,255,255,0.88)',
                          color: bg.toneTagVi === 'Nền Tối' ? '#F8FAFC' : '#0F172A',
                          border: '1px solid rgba(148,163,184,0.28)',
                        }}
                      >
                        {bg.toneTagVi}
                      </span>
                      {active && (
                        <span
                          className="absolute top-1 right-1 rounded-full px-1.5 py-0.5 text-[9px] font-bold text-white shadow"
                          style={{ background: 'var(--accent)' }}
                        >
                          Đang dùng
                        </span>
                      )}
                    </div>
                    <div>
                      <div
                        className="text-[11px] font-bold leading-tight flex items-center justify-between gap-1"
                        style={{ color: 'var(--ink-primary)' }}
                      >
                        <span className="truncate">{bg.nameVi}</span>
                        {active && <Check className="w-3 h-3 shrink-0" style={{ color: 'var(--accent)' }} />}
                      </div>
                      <div
                        className="text-[9.5px] leading-snug mt-0.5 line-clamp-2"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        {bg.descVi}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5">
              {BRAND_COLOR_PALETTES.map((pal) => {
                const active = activePalette.id === pal.id;
                return (
                  <button
                    key={pal.id}
                    type="button"
                    onClick={() => onSelectBrandPalette(pal.id)}
                    className="rounded-xl border px-2.5 py-1.5 text-left transition flex items-center gap-2"
                    style={{
                      background: active ? 'rgba(14,165,233,0.12)' : 'var(--bg-surface)',
                      borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                    }}
                  >
                    <span className="inline-flex items-center -space-x-1 shrink-0">
                      <span
                        className="w-4 h-4 rounded-full border border-white/80 shadow-sm"
                        style={{ background: pal.primary }}
                      />
                      <span
                        className="w-4 h-4 rounded-full border border-white/80 shadow-sm"
                        style={{ background: pal.accent }}
                      />
                    </span>
                    <div className="min-w-0 flex-1 flex items-center justify-between gap-1">
                      <div className="text-[11px] font-bold truncate" style={{ color: 'var(--ink-primary)' }}>
                        {pal.nameVi}
                      </div>
                      {active && <Check className="w-3 h-3 shrink-0" style={{ color: 'var(--accent)' }} />}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Subtitle Appearance Drawer */}
      {openDrawer === 'subtitles' && onSelectSubtitlePreset && (
        <div
          className="rounded-2xl border p-3 space-y-2 shadow-lg"
          style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-strong)' }}
        >
          <div className="flex items-center justify-between">
            <div className="text-xs font-bold flex items-center gap-1.5" style={{ color: 'var(--ink-primary)' }}>
              <Wand2 className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
              Kiểu hiển thị Phụ đề (hỗ trợ Karaoke &amp; Word Box)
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
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-1.5">
            {SUBTITLE_PRESET_OPTIONS.map((sp) => {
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
                    background: active ? 'rgba(14,165,233,0.12)' : 'var(--bg-surface)',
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
