'use client';

import React from 'react';
import {
  resolveActiveCaption,
  splitVietnameseCaptions,
  type SubtitleLanguageMode,
  type SubtitlePreset,
  type VideoBeat,
  type VideoThemeSpec,
} from '@/core/video-dsl';

export interface StyledSubtitleOverlayProps {
  beat: VideoBeat;
  localMs: number;
  preset: SubtitlePreset;
  subtitleMode: SubtitleLanguageMode | 'off';
  theme: VideoThemeSpec;
  bottomPct?: number;
  fontSizePx?: number;
  secondaryFontSizePx?: number;
}

/**
 * Shared live word-by-word subtitle renderer for H5 stages (Studio Editor + /embed Player).
 * Mirrors Canvas `drawSubtitleBox` 1-to-1 across all 10 SubtitlePreset styles!
 */
export function StyledSubtitleOverlay({
  beat,
  localMs,
  preset,
  subtitleMode,
  theme,
  bottomPct = 3,
  fontSizePx,
  secondaryFontSizePx,
}: StyledSubtitleOverlayProps) {
  if (subtitleMode === 'off') return null;
  const resolved = resolveActiveCaption(beat, localMs, subtitleMode, 6);
  if (!resolved.primary.trim()) return null;

  const viCues = splitVietnameseCaptions(beat.id, beat.narration || beat.title, 0, Math.max(1000, beat.durationMs || 5000), 6);
  const activeCue =
    viCues.find((c) => localMs >= c.startMs && localMs <= c.endMs) ??
    viCues[viCues.length - 1];
  const cueDur = Math.max(300, (activeCue?.endMs ?? beat.durationMs) - (activeCue?.startMs ?? 0));
  const cueFrac = Math.max(0, Math.min(1, (localMs - (activeCue?.startMs ?? 0)) / cueDur));

  const words = resolved.primary.split(/\s+/).filter(Boolean);
  const activeWordIdx = Math.min(Math.max(0, words.length - 1), Math.floor(cueFrac * words.length));

  const isLight = preset === 'light-box' || preset === 'handwritten';
  const isTransparent = preset === 'bold-pop' || preset === 'film-subtitle';
  const isWordSynced = preset === 'karaoke-gold' || preset === 'word-box' || preset === 'pill';

  const boxStyle: React.CSSProperties = (() => {
    if (isTransparent) {
      if (!theme.isDark) {
        return {
          background: 'rgba(15, 23, 42, 0.86)',
          border: '1px solid rgba(255, 255, 255, 0.14)',
          borderRadius: 10,
          padding: '6px 16px',
          textShadow: '0 2px 6px rgba(0,0,0,0.92)',
          boxShadow: '0 8px 22px rgba(0,0,0,0.28)',
        };
      }
      return {
        background: 'transparent',
        border: 'none',
        padding: '4px 12px',
        textShadow: '0 2px 8px rgba(0,0,0,0.96), 0 0 4px #000, 0 0 2px #000',
        boxShadow: 'none',
      };
    }
    if (preset === 'pill') {
      return {
        background: '#2F5BE0',
        border: 'none',
        borderRadius: 999,
        padding: '6px 18px',
        boxShadow: '0 8px 24px rgba(47, 91, 224, 0.45)',
      };
    }
    if (preset === 'word-box') {
      return {
        background: 'rgba(15, 23, 42, 0.76)',
        border: '1px solid rgba(124, 58, 237, 0.45)',
        borderRadius: 12,
        padding: '6px 14px',
        boxShadow: '0 8px 24px rgba(0,0,0,0.42)',
      };
    }
    if (preset === 'karaoke-gold') {
      return {
        background: 'rgba(18, 18, 22, 0.90)',
        border: '2px solid #F59E0B',
        borderRadius: 12,
        padding: '6px 14px',
        boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
      };
    }
    if (preset === 'light-box') {
      return {
        background: 'rgba(255, 255, 255, 0.96)',
        border: '1px solid rgba(15, 23, 42, 0.16)',
        borderRadius: 8,
        padding: '6px 14px',
        boxShadow: '0 8px 22px rgba(0,0,0,0.22)',
      };
    }
    if (preset === 'handwritten') {
      return {
        background: 'rgba(255, 248, 225, 0.97)',
        border: '1.5px solid rgba(180, 145, 90, 0.50)',
        borderRadius: 12,
        padding: '6px 14px',
        boxShadow: '0 8px 22px rgba(0,0,0,0.20)',
      };
    }
    if (preset === 'reel-beige') {
      return {
        background: theme.subBg,
        border: `1.5px solid ${theme.subBorder}`,
        borderRadius: 10,
        padding: '6px 14px',
        boxShadow: '0 8px 22px rgba(0,0,0,0.25)',
      };
    }
    if (preset === 'classic') {
      return {
        background: 'rgba(0, 0, 0, 0.78)',
        border: '1px solid rgba(255,255,255,0.14)',
        borderRadius: 8,
        padding: '6px 14px',
        boxShadow: '0 8px 22px rgba(0,0,0,0.38)',
      };
    }
    return {
      background: 'rgba(15, 23, 42, 0.88)',
      border: `1px solid ${theme.subBorder}`,
      borderRadius: 12,
      padding: '6px 14px',
      boxShadow: '0 8px 22px rgba(0,0,0,0.38)',
    };
  })();

  const baseTextColor =
    preset === 'film-subtitle'
      ? '#FFE11A'
      : isLight
        ? '#111827'
        : preset === 'reel-beige'
          ? theme.subText
          : '#F8FAFC';

  return (
    <div
      style={{
        position: 'absolute',
        left: '4%',
        right: '4%',
        bottom: `${Math.max(1.5, Math.min(24, resolved.secondary && bottomPct <= 4 ? Math.min(bottomPct, 2) : bottomPct))}%`,
        zIndex: 12,
        display: 'flex',
        justifyContent: 'center',
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          ...boxStyle,
          ...(resolved.secondary ? { padding: '5px 12px', lineHeight: 1.24 } : {}),
          textAlign: 'center',
          maxWidth: '92%',
          lineHeight: resolved.secondary ? 1.24 : 1.32,
        }}
      >
        <div
          style={{
            fontSize: fontSizePx ? `${fontSizePx}px` : 'clamp(12px, 1.75vw, 18px)',
            fontWeight: preset === 'bold-pop' ? 800 : preset === 'handwritten' ? 600 : 700,
            fontFamily:
              preset === 'handwritten'
                ? '"Comic Sans MS", "Be Vietnam Pro", cursive'
                : '"Be Vietnam Pro", system-ui, sans-serif',
            textTransform: preset === 'bold-pop' ? 'uppercase' : undefined,
            letterSpacing: preset === 'bold-pop' ? '0.03em' : undefined,
            color: baseTextColor,
          }}
        >
          {isWordSynced
            ? words.map((w, idx) => {
                const isCurrent = idx === activeWordIdx;
                const spoken = idx <= activeWordIdx;
                if (preset === 'word-box') {
                  return (
                    <React.Fragment key={idx}>
                      <span
                        style={
                          isCurrent
                            ? {
                                background: '#7C3AED',
                                color: '#FFFFFF',
                                padding: '1px 6px',
                                borderRadius: 6,
                                display: 'inline-block',
                              }
                            : { color: '#F8FAFC' }
                        }
                      >
                        {w}
                      </span>
                      {idx < words.length - 1 ? ' ' : ''}
                    </React.Fragment>
                  );
                }
                if (preset === 'pill') {
                  return (
                    <React.Fragment key={idx}>
                      <span style={{ color: isCurrent ? '#FDE047' : '#FFFFFF' }}>{w}</span>
                      {idx < words.length - 1 ? ' ' : ''}
                    </React.Fragment>
                  );
                }
                // karaoke-gold
                return (
                  <React.Fragment key={idx}>
                    <span style={{ color: spoken ? '#FDE047' : '#CBD5E1' }}>{w}</span>
                    {idx < words.length - 1 ? ' ' : ''}
                  </React.Fragment>
                );
              })
            : resolved.primary}
        </div>
        {resolved.secondary && (
          <div
            style={{
              fontSize: secondaryFontSizePx ? `${secondaryFontSizePx}px` : 'clamp(10px, 1.25vw, 14px)',
              fontWeight: 500,
              color: isLight ? '#374151' : preset === 'reel-beige' ? theme.subText : '#CBD5E1',
              opacity: 0.9,
              marginTop: 2,
            }}
          >
            {resolved.secondary}
          </div>
        )}
      </div>
    </div>
  );
}
