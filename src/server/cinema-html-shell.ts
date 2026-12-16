/**
 * Frameless Cinema-Minimal Standalone HTML Shell for Single-Stage Simulations.
 *
 * Inspired by Aaryan1524/Visualize (`director.mjs` + `director.css`), adapted for
 * AI Lecture Video Studio's 100% offline single-file HTML export with embedded
 * Neural TTS MP3 narration, bilingual subtitles, live 3D OrbitControls, What-if
 * variants, Tune parameter sliders, live Light/Dark switch, and Evidence modal.
 */

export interface CinemaStandaloneHtmlInput {
  title: string;
  defaultTheme: 'light' | 'dark';
  is3dStage: boolean;
  vendorToken: string;
  vendors: Record<string, string>;
  payload: {
    projectId: string;
    shareUrl: string;
    title: string;
    isSingleStageSimulation: boolean;
    sharedStageHtml: string | null;
    domain: string;
    subtitleMode: string;
    totalDurationMs: number;
    evidence: {
      reviewedByTeacher: boolean;
      hasSourceDocs: boolean;
      isSingleStageSimulation: boolean;
      domain: string;
      assets: Array<{ name: string; kind: string; pages: number | null }>;
      assumptions: string[];
      beats: Array<{
        index: number;
        title: string;
        sourceRef: string;
        sourceAnchor: string;
        sourceExcerpt: string;
        engineHint: string;
      }>;
    };
    beats: Array<{
      id: string;
      index: number;
      title: string;
      narration: string;
      narrationEn: string;
      narrationJa: string;
      narrationZh: string;
      durationMs: number;
      startMs: number;
      audioDataUrl: string | null;
      viCues: Array<{ s: number; e: number; t: string }>;
      enCues: Array<{ s: number; e: number; t: string }>;
      jaCues: Array<{ s: number; e: number; t: string }>;
      zhCues: Array<{ s: number; e: number; t: string }>;
    }>;
  };
}

function escHtml(v: string): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonScript(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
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

export function buildCinemaStandaloneHtml(input: CinemaStandaloneHtmlInput): string {
  const { title, defaultTheme, is3dStage, vendorToken, vendors, payload } = input;

  const ICONS = {
    prev: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="19 20 9 12 19 4 19 20"/><line x1="5" x2="5" y1="19" y2="5"/></svg>`,
    next: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 4 15 12 5 20 5 4"/><line x1="19" x2="19" y1="5" y2="19"/></svg>`,
    play: `<svg class="ic i-play" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="6 3 20 12 6 21 6 3"/></svg>`,
    pause: `<svg class="ic i-pause" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/></svg>`,
    tune: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/></svg>`,
    reset: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>`,
    shield: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>`,
    theme: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>`,
    sound: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path class="sd-sound-wave" d="M16 9a5 5 0 0 1 0 6"/><path class="sd-sound-wave" d="M19.364 18.364a9 9 0 0 0 0-12.728"/></svg>`,
    fs: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" x2="14" y1="3" y2="10"/><line x1="3" x2="10" y1="21" y2="14"/></svg>`,
    close: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`,
  };

  const stepPillsHtml = payload.beats
    .map(
      (b, idx) =>
        `<button type="button" class="sd-step" data-step="${idx}" title="${escHtml(b.title)}"${idx === 0 ? ' aria-current="step"' : ''}><span class="sd-step-num">${String(idx + 1).padStart(2, '0')}</span><span class="sd-step-name">${escHtml(shortStepTab(b.title, idx))}</span></button>`,
    )
    .join('');

  return `<!doctype html>
<html lang="vi" data-theme="${defaultTheme}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<title>${escHtml(title)} — Trình chiếu Mô phỏng Động</title>
<style>
  :root,
  html[data-theme="light"],
  body[data-theme="light"] {
    --canvas: #f8fafc;
    --canvas-bg: radial-gradient(ellipse 88% 82% at 50% 45%, #ffffff 0%, #f8fafc 60%, #eef2f6 100%);
    --ink: #0f172a;
    --ink-2: #475569;
    --ink-3: #64748b;
    --hair: rgba(15, 23, 42, 0.11);
    --hair-strong: rgba(15, 23, 42, 0.22);
    --glass: rgba(255, 255, 255, 0.84);
    --glass-strong: rgba(255, 255, 255, 0.94);
    --glass-hover: rgba(15, 23, 42, 0.06);
    --pill-active: #0f172a;
    --pill-active-ink: #ffffff;
    --accent: #d95a2b;
    --verified: #157a59;
    --verified-bg: rgba(21, 122, 89, 0.12);
    --verified-hair: rgba(21, 122, 89, 0.34);
    --shadow-soft: 0 2px 10px rgba(15, 23, 42, 0.05), 0 12px 32px -14px rgba(15, 23, 42, 0.14);
    --sans: "Be Vietnam Pro", "Inter", system-ui, -apple-system, "Segoe UI", sans-serif;
    --mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    color-scheme: light;
  }
  body[data-surface="cream"] {
    --canvas: #f6f5f0;
    --canvas-bg: radial-gradient(ellipse 88% 82% at 50% 45%, #faf9f5 0%, #f6f5f0 58%, #ecebe4 100%);
  }
  body[data-surface="navy"] {
    --canvas: #0b1222;
    --canvas-bg: radial-gradient(ellipse 88% 82% at 50% 45%, #132038 0%, #0b1222 60%, #070c17 100%);
  }
  html[data-theme="dark"],
  body[data-theme="dark"] {
    --canvas: #111317;
    --canvas-bg: radial-gradient(ellipse 88% 82% at 50% 45%, #191d24 0%, #111317 58%, #0b0d10 100%);
    --ink: #f2f2ef;
    --ink-2: #a0a4ad;
    --ink-3: #6e737e;
    --hair: rgba(242, 242, 239, 0.13);
    --hair-strong: rgba(242, 242, 239, 0.25);
    --glass: rgba(20, 23, 29, 0.74);
    --glass-strong: rgba(24, 28, 35, 0.9);
    --glass-hover: rgba(242, 242, 239, 0.09);
    --pill-active: #f2f2ef;
    --pill-active-ink: #111317;
    --accent: #f06d42;
    --verified: #52c79a;
    --verified-bg: rgba(82, 199, 154, 0.14);
    --verified-hair: rgba(82, 199, 154, 0.35);
    --shadow-soft: 0 2px 12px rgba(0, 0, 0, 0.34), 0 16px 40px -14px rgba(0, 0, 0, 0.62);
    color-scheme: dark;
  }
  *, *::before, *::after { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    width: 100vw;
    height: 100vh;
    overflow: hidden;
    background-color: var(--canvas);
    background-image: var(--canvas-bg);
    color: var(--ink);
    font-family: var(--sans);
    -webkit-font-smoothing: antialiased;
    user-select: none;
  }
  .ic { width: 14px; height: 14px; flex: 0 0 auto; display: block; }
  .sd-stage {
    position: fixed;
    inset: 0;
    width: 100vw;
    height: 100vh;
    z-index: 1;
  }
  #sd-stage-frame {
    width: 100%;
    height: 100%;
    border: 0;
    display: block;
    background: transparent;
  }
  .sd-top {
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
  .sd-brand {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    min-width: 0;
  }
  .sd-title {
    margin: 0;
    font: 700 17px/1.22 var(--sans);
    letter-spacing: -0.02em;
    color: var(--ink);
    max-width: 100%;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .sd-about {
    margin: 3px 0 0;
    font: 400 12px/1.35 var(--sans);
    color: var(--ink-2);
    max-width: 42ch;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .sd-hint {
    margin-top: 7px;
    display: inline-flex;
    align-items: center;
    padding: 3px 9px;
    border-radius: 999px;
    border: 1px solid var(--hair);
    background: var(--glass);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    font: 500 10.5px/1.2 var(--sans);
    color: var(--ink-3);
  }
  .sd-steps {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    padding: 4px;
    border-radius: 999px;
    border: 1px solid var(--hair);
    background: var(--glass);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    box-shadow: var(--shadow-soft);
    pointer-events: auto;
    max-width: min(560px, calc(100vw - 420px));
    overflow-x: auto;
    scrollbar-width: none;
  }
  .sd-steps::-webkit-scrollbar { display: none; }
  .sd-step {
    appearance: none;
    border: 0;
    background: transparent;
    color: var(--ink-2);
    border-radius: 999px;
    padding: 5px 10px;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    cursor: pointer;
    white-space: nowrap;
    font: 500 11.5px/1 var(--sans);
    transition: background-color 0.16s ease, color 0.16s ease;
  }
  .sd-step:hover { color: var(--ink); background: var(--glass-hover); }
  .sd-step-num { font: 600 11px/1 var(--mono); }
  .sd-step-name { display: none; }
  .sd-step[aria-current="step"] {
    background: var(--pill-active);
    color: var(--pill-active-ink);
    padding: 5px 12px;
  }
  .sd-step[aria-current="step"] .sd-step-name { display: inline; }
  .sd-right {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 7px;
    min-width: 0;
  }
  .sd-telemetry {
    display: inline-flex;
    align-items: center;
    flex-wrap: wrap;
    justify-content: flex-end;
    padding: 5px 11px;
    border-radius: 999px;
    border: 1px solid var(--hair);
    background: var(--glass);
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    font: 500 11px/1.2 var(--mono);
    font-variant-numeric: tabular-nums;
    color: var(--ink-2);
    pointer-events: auto;
  }
  .sd-telemetry:empty { display: none; }
  .sd-tel-item { display: inline-flex; align-items: baseline; gap: 4px; white-space: nowrap; }
  .sd-tel-item + .sd-tel-item::before { content: "·"; margin: 0 7px; color: var(--ink-3); }
  .sd-tel-label { text-transform: uppercase; font-size: 9.5px; color: var(--ink-3); }
  .sd-tel-val { color: var(--ink); font-weight: 600; }
  .sd-utils { display: inline-flex; align-items: center; gap: 5px; pointer-events: auto; }
  .sd-util-btn {
    appearance: none;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    height: 30px;
    padding: 0 10px;
    border-radius: 999px;
    border: 1px solid var(--hair);
    background: var(--glass);
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    color: var(--ink-2);
    font: 500 11.5px/1 var(--sans);
    cursor: pointer;
    transition: color 0.15s ease, border-color 0.15s ease, background-color 0.15s ease;
  }
  .sd-util-btn:hover { color: var(--ink); border-color: var(--hair-strong); background: var(--glass-strong); }
  .sd-util-btn.icon-only { width: 30px; padding: 0; justify-content: center; }
  .sd-util-btn[aria-pressed="false"] { color: var(--ink-3); }
  .sd-util-btn[aria-pressed="false"] .sd-sound-wave { opacity: 0.2; }
  .sd-subtitle-wrap {
    position: fixed;
    left: 50%;
    bottom: 76px;
    transform: translateX(-50%);
    z-index: 18;
    max-width: min(720px, calc(100vw - 36px));
    transition: bottom 0.22s ease;
  }
  body[data-controls-open="true"] .sd-subtitle-wrap { bottom: 142px; }
  .sd-subtitle {
    position: relative;
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;
    padding: 10px 18px 12px;
    border-radius: 14px;
    border: 1px solid var(--hair);
    background: var(--glass-strong);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    box-shadow: var(--shadow-soft);
    color: var(--ink);
    font: 400 13.5px/1.48 var(--sans);
    text-align: center;
    cursor: pointer;
    overflow: hidden;
    appearance: none;
    max-width: 100%;
    text-wrap: balance;
  }
  .sd-subtitle[data-collapsed="true"] {
    padding: 5px 12px;
    border-radius: 999px;
    font: 600 11px/1.2 var(--mono);
    color: var(--ink-2);
  }
  .sd-subtitle[data-collapsed="true"] .sd-subtitle-text,
  .sd-subtitle[data-collapsed="true"] .sd-subtitle-sec,
  .sd-subtitle[data-collapsed="true"] .sd-sub-progress { display: none; }
  .sd-subtitle-cc { display: none; }
  .sd-subtitle[data-collapsed="true"] .sd-subtitle-cc { display: inline; }
  .sd-subtitle-sec { font-size: 12px; color: var(--ink-2); }
  .sd-subtitle-sec:empty { display: none; }
  .sd-sub-progress {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 2.5px;
    background: var(--hair);
    pointer-events: none;
  }
  .sd-sub-progress > i {
    display: block;
    height: 100%;
    width: 0%;
    background: var(--accent);
    transition: width 0.08s linear;
  }
  .sd-tune {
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
    border: 1px solid var(--hair);
    background: var(--glass-strong);
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    box-shadow: var(--shadow-soft);
  }
  .sd-tune[hidden] { display: none; }
  .sd-control {
    display: inline-flex;
    align-items: center;
    gap: 9px;
    font: 500 11.5px/1 var(--sans);
    color: var(--ink-2);
  }
  .sd-control input[type="range"] { width: 112px; margin: 0; accent-color: var(--accent); cursor: pointer; }
  .sd-control-val {
    min-width: 44px;
    text-align: right;
    font: 600 11.5px/1 var(--mono);
    font-variant-numeric: tabular-nums;
    color: var(--ink);
  }
  .sd-dock {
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
    border: 1px solid var(--hair);
    background: var(--glass-strong);
    backdrop-filter: blur(18px);
    -webkit-backdrop-filter: blur(18px);
    box-shadow: var(--shadow-soft);
    overflow-x: auto;
    scrollbar-width: none;
  }
  .sd-dock::-webkit-scrollbar { display: none; }
  .sd-dock-group { display: inline-flex; align-items: center; gap: 4px; }
  .sd-divider { width: 1px; height: 20px; margin: 0 3px; background: var(--hair); flex: 0 0 auto; }
  .sd-divider[hidden] { display: none; }
  .sd-btn {
    appearance: none;
    border: 0;
    background: transparent;
    color: var(--ink);
    height: 34px;
    min-width: 34px;
    padding: 0 10px;
    border-radius: 999px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    font: 600 12px/1 var(--sans);
    cursor: pointer;
    white-space: nowrap;
    transition: background-color 0.15s ease, color 0.15s ease;
  }
  .sd-btn:hover { background: var(--glass-hover); }
  .sd-btn[hidden] { display: none; }
  .sd-btn-icon { width: 34px; padding: 0; }
  .sd-btn-play { background: var(--pill-active); color: var(--pill-active-ink); padding: 0 14px; }
  .sd-btn-play:hover { opacity: 0.9; background: var(--pill-active); }
  .sd-btn-play[data-playing="false"] .i-pause,
  .sd-btn-play[data-playing="true"] .i-play { display: none; }
  .sd-btn-toggle[aria-pressed="true"] { background: var(--pill-active); color: var(--pill-active-ink); }
  .sd-variants {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    padding: 2px;
    border-radius: 999px;
    background: var(--glass-hover);
  }
  .sd-variants[hidden] { display: none; }
  .sd-variant-btn {
    appearance: none;
    border: 0;
    background: transparent;
    color: var(--ink-2);
    height: 30px;
    padding: 0 11px;
    border-radius: 999px;
    font: 600 11.5px/1 var(--sans);
    cursor: pointer;
    white-space: nowrap;
  }
  .sd-variant-btn:hover { color: var(--ink); }
  .sd-variant-btn[aria-pressed="true"] { background: var(--pill-active); color: var(--pill-active-ink); }

  /* Evidence Dialog */
  #sd-evidence {
    width: min(440px, 94vw);
    max-height: 84dvh;
    margin: auto;
    padding: 20px 22px;
    border: 1px solid var(--hair);
    border-radius: 20px;
    background: var(--canvas);
    color: var(--ink);
    box-shadow: var(--shadow-soft);
    font: 400 13px/1.5 var(--sans);
    overflow-wrap: anywhere;
  }
  #sd-evidence::backdrop { background: rgba(0, 0, 0, 0.38); }
  .ev-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 12px; }
  .ev-title { margin: 0; display: inline-flex; align-items: center; gap: 8px; font-size: 15px; font-weight: 700; }
  .ev-stack { display: flex; flex-direction: column; gap: 10px; }
  .ev-badge { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 999px; font-size: 11.5px; font-weight: 700; width: fit-content; }
  .ev-badge.ok { background: var(--verified-bg); color: var(--verified); border: 1px solid var(--verified-hair); }
  .ev-badge.note { background: rgba(217, 90, 43, 0.12); color: var(--accent); border: 1px solid rgba(217, 90, 43, 0.3); }
  .ev-card { background: var(--glass); border: 1px solid var(--hair); border-radius: 12px; padding: 10px 12px; display: flex; flex-direction: column; gap: 5px; }
  .ev-label { font-size: 10px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--ink-3); }
  .ev-list { margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 4px; color: var(--ink-2); font-size: 12.5px; }
  .ev-list li { overflow-wrap: anywhere; word-break: break-word; }

  @media (max-width: 920px) {
    .sd-top { grid-template-columns: 1fr auto; padding: 12px 14px 0; gap: 8px; }
    .sd-steps { grid-column: 1 / -1; justify-self: center; max-width: calc(100vw - 24px); order: 3; }
    .sd-about, .sd-hint { display: none; }
  }
  @media (max-width: 680px) {
    .sd-top { display: flex; flex-direction: column; align-items: center; gap: 6px; padding-top: 8px; }
    .sd-brand { align-items: center; max-width: 92vw; }
    .sd-title { font-size: 14px; }
    .sd-right { justify-content: center; max-width: 96vw; }
    .sd-telemetry { font-size: 10px; padding: 4px 8px; }
    .sd-util-btn span { display: none; }
    .sd-subtitle-wrap { width: calc(100vw - 24px); }
    .sd-subtitle { font-size: 12.5px; padding: 8px 14px 10px; }
    .sd-dock { height: 42px; padding: 4px 6px; gap: 3px; bottom: 12px; }
    .sd-btn { height: 32px; padding: 0 8px; font-size: 11px; }
    .sd-btn-play { padding: 0 11px; }
    .sd-var-btn, .sd-variant-btn { height: 28px; padding: 0 8px; font-size: 10.5px; }
    body[data-controls-open="true"] .sd-subtitle-wrap { bottom: 180px; }
  }
</style>
</head>
<body data-theme="${defaultTheme}" data-controls-open="false">
  <main class="sd-stage" aria-label="${escHtml(title)}">
    <iframe id="sd-stage-frame" sandbox="allow-scripts" title="${escHtml(title)}"></iframe>
  </main>

  <header class="sd-top">
    <div class="sd-brand">
      <h1 class="sd-title">${escHtml(title)}</h1>
      <p class="sd-about" id="sd-about">${escHtml(payload.beats[0]?.title || '')}</p>
      ${is3dStage ? '<span class="sd-hint">Kéo xoay 3D · Cuộn zoom</span>' : ''}
    </div>
    <nav class="sd-steps" id="sd-steps" aria-label="Các mốc trình chiếu">${stepPillsHtml}</nav>
    <div class="sd-right">
      <div class="sd-telemetry" id="sd-telemetry" aria-live="polite"></div>
      <div class="sd-utils">
        <button type="button" class="sd-util-btn" id="sd-evidence-btn" title="Xem nguồn tài liệu &amp; giả định mô hình">${ICONS.shield}<span>Nguồn</span></button>
        <button type="button" class="sd-util-btn" id="sd-theme-btn" title="Đổi nền: Trắng · Tối · Xanh Đêm · Kem (phím T)">${ICONS.theme}<span id="sd-theme-label">${defaultTheme === 'dark' ? 'Nền Tối' : 'Nền Trắng'}</span></button>
        <button type="button" class="sd-util-btn" id="sd-sound-btn" aria-pressed="true" title="Bật/Tắt giọng đọc">${ICONS.sound}<span id="sd-sound-label">Âm thanh</span></button>
        <button type="button" class="sd-util-btn icon-only" id="sd-fs-btn" title="Toàn màn hình (phím F)">${ICONS.fs}</button>
      </div>
    </div>
  </header>

  <div class="sd-subtitle-wrap">
    <button type="button" class="sd-subtitle" id="sd-subtitle" data-collapsed="false" title="Bấm để thu gọn / mở phụ đề (phím C)">
      <span class="sd-subtitle-text" id="sd-subtitle-text">${escHtml(payload.beats[0]?.narration || '')}</span>
      <span class="sd-subtitle-sec" id="sd-subtitle-sec"></span>
      <span class="sd-subtitle-cc">CC</span>
      <span class="sd-sub-progress" aria-hidden="true"><i id="sd-sub-progress-fill"></i></span>
    </button>
  </div>

  <section class="sd-tune" id="sd-tune" aria-label="Tinh chỉnh thông số mô phỏng" hidden></section>

  <footer class="sd-dock" id="sd-dock" role="toolbar" aria-label="Điều khiển trình chiếu">
    <div class="sd-dock-group">
      <button type="button" class="sd-btn sd-btn-icon" id="sd-prev" aria-label="Mốc trước" title="Mốc trước (←)">${ICONS.prev}</button>
      <button type="button" class="sd-btn sd-btn-play" id="sd-play" data-playing="false" aria-label="Phát thuyết minh" title="Phát / Tạm dừng (Space)">${ICONS.play}${ICONS.pause}<span id="sd-play-label">Phát</span></button>
      <button type="button" class="sd-btn sd-btn-icon" id="sd-next" aria-label="Mốc tiếp theo" title="Mốc tiếp theo (→)">${ICONS.next}</button>
    </div>
    <div class="sd-divider" id="sd-var-div" hidden aria-hidden="true"></div>
    <div class="sd-variants" id="sd-variants" role="group" aria-label="So sánh kịch bản" hidden></div>
    <div class="sd-divider" id="sd-extra-div"${is3dStage ? '' : ' hidden'} aria-hidden="true"></div>
    <div class="sd-dock-group">
      <button type="button" class="sd-btn sd-btn-toggle" id="sd-tune-btn" aria-pressed="false" hidden title="Tinh chỉnh thông số">${ICONS.tune}<span>Thông số</span></button>
      <button type="button" class="sd-btn sd-btn-icon" id="sd-reset-btn"${is3dStage ? '' : ' hidden'} aria-label="Đặt lại góc nhìn 3D" title="Đặt lại góc nhìn 3D (phím R)">${ICONS.reset}</button>
    </div>
  </footer>

  <dialog id="sd-evidence" aria-labelledby="sd-ev-title">
    <div class="ev-head">
      <h2 class="ev-title" id="sd-ev-title">${ICONS.shield}<span>Nguồn &amp; Giả định</span></h2>
      <button type="button" class="sd-util-btn icon-only" id="sd-ev-close" aria-label="Đóng">${ICONS.close}</button>
    </div>
    <div class="ev-stack" id="sd-ev-body"></div>
  </dialog>

<script id="cinema-data" type="application/json">${safeJsonScript(payload)}</script>
<script id="cinema-vendors" type="application/json">${safeJsonScript(vendors)}</script>
<script>
(function() {
  var DATA = JSON.parse(document.getElementById('cinema-data').textContent || '{}');
  var VENDORS = JSON.parse(document.getElementById('cinema-vendors').textContent || '{}');
  var VENDOR_TOKEN = ${JSON.stringify(vendorToken)};
  var IS_3D = ${JSON.stringify(is3dStage)};

  function patchVendors(html) {
    var out = String(html || '');
    Object.keys(VENDORS).forEach(function(k) {
      out = out.split(VENDOR_TOKEN + '/' + k).join(VENDORS[k]);
    });
    return out;
  }

  var frame = document.getElementById('sd-stage-frame');
  var aboutEl = document.getElementById('sd-about');
  var stepsNav = document.getElementById('sd-steps');
  var telemetryEl = document.getElementById('sd-telemetry');
  var evBtn = document.getElementById('sd-evidence-btn');
  var evDialog = document.getElementById('sd-evidence');
  var evBody = document.getElementById('sd-ev-body');
  var evClose = document.getElementById('sd-ev-close');
  var themeBtn = document.getElementById('sd-theme-btn');
  var themeLbl = document.getElementById('sd-theme-label');
  var soundBtn = document.getElementById('sd-sound-btn');
  var soundLbl = document.getElementById('sd-sound-label');
  var fsBtn = document.getElementById('sd-fs-btn');
  var subBtn = document.getElementById('sd-subtitle');
  var subText = document.getElementById('sd-subtitle-text');
  var subSec = document.getElementById('sd-subtitle-sec');
  var subProg = document.getElementById('sd-sub-progress-fill');
  var tunePanel = document.getElementById('sd-tune');
  var tuneBtn = document.getElementById('sd-tune-btn');
  var varDiv = document.getElementById('sd-var-div');
  var varGroup = document.getElementById('sd-variants');
  var extraDiv = document.getElementById('sd-extra-div');
  var prevBtn = document.getElementById('sd-prev');
  var playBtn = document.getElementById('sd-play');
  var playLbl = document.getElementById('sd-play-label');
  var nextBtn = document.getElementById('sd-next');
  var resetBtn = document.getElementById('sd-reset-btn');

  var state = {
    theme: ${JSON.stringify(defaultTheme)},
    playing: false,
    soundOn: true,
    captionsCollapsed: false,
    controlsOpen: false,
    globalMs: 0,
    activeBeatIdx: 0,
    subMode: DATA.subtitleMode || 'vi',
    variants: [],
    activeVariant: 'default',
    controls: [],
    params: {},
    rafId: null,
    lastTs: 0,
  };

  var audio = null;
  var audioBeatIdx = -1;

  function postSim(msg) {
    try { if (frame && frame.contentWindow) frame.contentWindow.postMessage(msg, '*'); } catch (e) {}
  }

  function resolvePos(ms) {
    var clamped = Math.max(0, Math.min(DATA.totalDurationMs, ms));
    var idx = 0;
    for (var i = 0; i < DATA.beats.length; i++) {
      if (clamped >= DATA.beats[i].startMs) idx = i;
    }
    var b = DATA.beats[idx];
    var dur = Math.max(1000, (b && b.durationMs) || 5000);
    var localMs = Math.max(0, clamped - ((b && b.startMs) || 0));
    return { beatIndex: idx, beat: b, dur: dur, localMs: localMs, localFrac: Math.min(1, localMs / dur) };
  }

  function computeGlobalFrac(beatIndex, localFrac) {
    var b = DATA.beats[beatIndex];
    if (!b || !DATA.totalDurationMs) return 0;
    var cur = b.startMs + Math.max(0, Math.min(1, localFrac)) * Math.max(1000, b.durationMs || 5000);
    return Math.max(0, Math.min(1, cur / DATA.totalDurationMs));
  }

  function syncStepsUI(idx) {
    var btns = stepsNav.querySelectorAll('.sd-step');
    for (var i = 0; i < btns.length; i++) {
      if (i === idx) btns[i].setAttribute('aria-current', 'step');
      else btns[i].removeAttribute('aria-current');
    }
    var b = DATA.beats[idx];
    if (aboutEl && b) aboutEl.textContent = b.title || '';
  }

  function updateSubtitle(pos) {
    var b = pos.beat;
    if (!b) return;
    var primary = b.narration || '';
    var secondary = '';
    if (state.playing && Array.isArray(b.viCues) && b.viCues.length) {
      for (var i = 0; i < b.viCues.length; i++) {
        var c = b.viCues[i];
        if (pos.localMs >= c.s && pos.localMs <= c.e) { primary = c.t; break; }
      }
      if ((state.subMode === 'bilingual' || state.subMode === 'vi-en') && Array.isArray(b.enCues)) {
        for (var j = 0; j < b.enCues.length; j++) {
          if (pos.localMs >= b.enCues[j].s && pos.localMs <= b.enCues[j].e) { secondary = b.enCues[j].t; break; }
        }
      }
    } else if ((state.subMode === 'bilingual' || state.subMode === 'vi-en') && b.narrationEn) {
      secondary = b.narrationEn;
    }
    subText.textContent = primary;
    subSec.textContent = secondary;
    subProg.style.width = (pos.localFrac * 100).toFixed(1) + '%';
  }

  function stopAudio() {
    if (audio) {
      try { audio.pause(); audio.src = ''; } catch (e) {}
      audio = null;
    }
    audioBeatIdx = -1;
  }

  function syncAudio(beatIndex, localMs, shouldPlay) {
    var b = DATA.beats[beatIndex];
    if (!b || !b.audioDataUrl || !shouldPlay) { stopAudio(); return; }
    if (audioBeatIdx === beatIndex && audio) {
      audio.muted = !state.soundOn;
      if (audio.paused) audio.play().catch(function() {});
      return;
    }
    stopAudio();
    audio = new Audio(b.audioDataUrl);
    audio.muted = !state.soundOn;
    audioBeatIdx = beatIndex;
    var sec = Math.max(0, localMs / 1000);
    if (sec > 0.05) {
      audio.addEventListener('loadedmetadata', function() {
        try { audio.currentTime = Math.min(sec, Math.max(0, (audio.duration || sec) - 0.05)); } catch (e) {}
      }, { once: true });
    }
    audio.play().catch(function() {});
  }

  function renderAt(ms) {
    var pos = resolvePos(ms);
    state.globalMs = Math.max(0, Math.min(DATA.totalDurationMs, ms));
    if (pos.beatIndex !== state.activeBeatIdx) {
      state.activeBeatIdx = pos.beatIndex;
      syncStepsUI(pos.beatIndex);
      if (state.playing) syncAudio(pos.beatIndex, pos.localMs, true);
    }
    updateSubtitle(pos);
    var frac = computeGlobalFrac(pos.beatIndex, pos.localFrac);
    postSim({ type: 'seek', progress: frac });
  }

  function setPlaying(next) {
    state.playing = Boolean(next);
    playBtn.dataset.playing = String(state.playing);
    playLbl.textContent = state.playing ? 'Tạm dừng' : 'Phát';
    if (state.playing) {
      if (state.globalMs >= DATA.totalDurationMs - 100) state.globalMs = 0;
      state.lastTs = 0;
      var pos = resolvePos(state.globalMs);
      syncAudio(pos.beatIndex, pos.localMs, true);
      state.rafId = requestAnimationFrame(tick);
    } else {
      if (state.rafId !== null) { cancelAnimationFrame(state.rafId); state.rafId = null; }
      stopAudio();
    }
  }

  function tick(ts) {
    if (!state.playing) return;
    var dt = state.lastTs ? Math.min(80, Math.max(0, ts - state.lastTs)) : 16;
    state.lastTs = ts;
    var nextMs = state.globalMs + dt;
    if (audio && audioBeatIdx === state.activeBeatIdx && !audio.paused && Number.isFinite(audio.currentTime)) {
      var b = DATA.beats[state.activeBeatIdx];
      var targetMs = (b ? b.startMs : 0) + audio.currentTime * 1000;
      if (Math.abs(targetMs - nextMs) > 120) nextMs = nextMs + (targetMs - nextMs) * 0.25;
    }
    if (nextMs >= DATA.totalDurationMs) {
      renderAt(DATA.totalDurationMs);
      setPlaying(false);
      return;
    }
    renderAt(nextMs);
    state.rafId = requestAnimationFrame(tick);
  }

  function jumpToStep(idx) {
    var clamped = Math.max(0, Math.min(DATA.beats.length - 1, idx));
    var b = DATA.beats[clamped];
    if (!b) return;
    var offset = state.playing ? 0 : Math.min(400, Math.round((b.durationMs || 5000) * 0.16));
    state.activeBeatIdx = clamped;
    syncStepsUI(clamped);
    renderAt(b.startMs + offset);
    if (state.playing) syncAudio(clamped, 0, true);
    else stopAudio();
  }

  function setTheme(next) {
    var surf = (next === 'dark' || next === 'navy' || next === 'cream' || next === 'white')
      ? next
      : (next === 'light' ? 'white' : 'white');
    var dark = surf === 'dark' || surf === 'navy';
    state.surface = surf;
    state.theme = dark ? 'dark' : 'light';
    document.documentElement.dataset.theme = state.theme;
    document.body.dataset.theme = state.theme;
    document.body.dataset.surface = surf;
    themeLbl.textContent = surf === 'white' ? 'Nền Trắng' : surf === 'dark' ? 'Nền Tối' : surf === 'navy' ? 'Xanh Đêm' : 'Giấy Kem';
    postSim({ type: 'sim:setTheme', theme: surf });
  }

  function formatCtrlVal(c, v) {
    var n = Number(v);
    if (!Number.isFinite(n)) return '';
    var s = String(c.step || 1);
    var dec = s.indexOf('.') >= 0 ? s.split('.')[1].length : 0;
    var txt = dec > 0 ? n.toFixed(Math.min(dec, 2)).replace(/\.0+$/, '') : String(Math.round(n));
    return c.unit ? txt + c.unit : txt;
  }

  function renderVariantsAndControls() {
    if (state.variants.length > 1) {
      varGroup.innerHTML = '';
      state.variants.forEach(function(v) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'sd-variant-btn';
        btn.textContent = v.label || v.name;
        btn.setAttribute('aria-pressed', String(v.name === state.activeVariant));
        btn.addEventListener('click', function() {
          state.activeVariant = v.name;
          if (v.defaults) Object.assign(state.params, v.defaults);
          postSim({ type: 'sim:setVariant', variant: v.name });
          renderVariantsAndControls();
        });
        varGroup.appendChild(btn);
      });
      varDiv.hidden = false;
      varGroup.hidden = false;
    }
    if (state.controls.length > 0) {
      tunePanel.innerHTML = '';
      state.controls.forEach(function(c) {
        var lbl = document.createElement('label');
        lbl.className = 'sd-control';
        var name = document.createElement('span');
        name.textContent = c.label;
        var inp = document.createElement('input');
        inp.type = 'range';
        inp.min = String(c.min);
        inp.max = String(c.max);
        inp.step = String(c.step || 1);
        var cur = state.params[c.id] != null ? state.params[c.id] : c.defaultValue;
        inp.value = String(cur);
        var out = document.createElement('span');
        out.className = 'sd-control-val';
        out.textContent = formatCtrlVal(c, cur);
        inp.addEventListener('input', function() {
          var val = Number(inp.value);
          state.params[c.id] = val;
          out.textContent = formatCtrlVal(c, val);
          postSim({ type: 'sim:setParam', id: c.id, value: val });
        });
        lbl.append(name, inp, out);
        tunePanel.appendChild(lbl);
      });
      tuneBtn.hidden = false;
      extraDiv.hidden = false;
    }
  }

  function renderEvidence() {
    var ev = DATA.evidence || {};
    var b = DATA.beats[state.activeBeatIdx];
    var parts = [];
    parts.push('<div class="ev-badge ' + (ev.reviewedByTeacher ? 'ok' : 'note') + '">' +
      (ev.reviewedByTeacher ? '✓ Giảng viên đã kiểm duyệt nội dung' : 'Mô phỏng minh họa nguyên lý') + '</div>');
    if (b) {
      parts.push('<div class="ev-card"><div class="ev-label">Mốc đang trình chiếu (' + (state.activeBeatIdx + 1) + '/' + DATA.beats.length + ')</div><div><strong>' + (b.title || '') + '</strong></div></div>');
    }
    if (Array.isArray(ev.assets) && ev.assets.length) {
      var li = ev.assets.map(function(a) {
        return '<li>' + a.name + (a.pages ? ' (' + a.pages + ' trang)' : '') + '</li>';
      }).join('');
      parts.push('<div class="ev-card"><div class="ev-label">Tài liệu gốc đính kèm (' + ev.assets.length + ')</div><ul class="ev-list">' + li + '</ul></div>');
    }
    if (Array.isArray(ev.assumptions) && ev.assumptions.length) {
      var ali = ev.assumptions.map(function(x) { return '<li>' + x + '</li>'; }).join('');
      parts.push('<div class="ev-card"><div class="ev-label">Phạm vi &amp; Giả định mô hình</div><ul class="ev-list">' + ali + '</ul></div>');
    }
    parts.push('<div style="font-size:11px;color:var(--ink-3)">Phím tắt: <strong>Space</strong> Phát/Dừng · <strong>←/→</strong> Đổi mốc · <strong>1–9</strong> Nhảy mốc · <strong>C</strong> Phụ đề · <strong>T</strong> Sáng/Tối · <strong>R</strong> Đặt lại góc 3D · <strong>F</strong> Toàn màn hình.</div>');
    evBody.innerHTML = parts.join('');
  }

  window.addEventListener('message', function(ev) {
    var m = ev && ev.data;
    if (!m || typeof m !== 'object') return;
    if (m.type === 'sim:meta') {
      if (Array.isArray(m.variants)) state.variants = m.variants;
      if (typeof m.activeVariant === 'string') state.activeVariant = m.activeVariant;
      if (Array.isArray(m.controls)) state.controls = m.controls;
      if (m.params && typeof m.params === 'object') state.params = Object.assign({}, m.params);
      renderVariantsAndControls();
    } else if (m.type === 'sim:telemetry' && Array.isArray(m.items)) {
      telemetryEl.innerHTML = '';
      m.items.forEach(function(it) {
        var sp = document.createElement('span');
        sp.className = 'sd-tel-item';
        var l = document.createElement('span');
        l.className = 'sd-tel-label';
        l.textContent = it.label || '';
        var v = document.createElement('span');
        v.className = 'sd-tel-val';
        v.textContent = it.value || '';
        sp.append(l, v);
        telemetryEl.appendChild(sp);
      });
    } else if (m.type === 'sim:keydown' && (typeof m.key === 'string' || typeof m.code === 'string')) {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: m.key || '', code: m.code || '' }));
    }
  });

  stepsNav.addEventListener('click', function(e) {
    var btn = e.target && e.target.closest ? e.target.closest('.sd-step') : null;
    if (!btn) return;
    jumpToStep(Number(btn.dataset.step) || 0);
  });
  prevBtn.addEventListener('click', function() { jumpToStep(state.activeBeatIdx - 1); });
  nextBtn.addEventListener('click', function() { jumpToStep(state.activeBeatIdx + 1); });
  playBtn.addEventListener('click', function() { setPlaying(!state.playing); });
  resetBtn.addEventListener('click', function() { postSim({ type: 'sim:resetCamera' }); });
  var SURFACES = ['white', 'dark', 'navy', 'cream'];
  themeBtn.addEventListener('click', function() {
    var cur = state.surface || (state.theme === 'dark' ? 'dark' : 'white');
    var next = SURFACES[(SURFACES.indexOf(cur) + 1) % SURFACES.length];
    setTheme(next);
  });
  soundBtn.addEventListener('click', function() {
    state.soundOn = !state.soundOn;
    soundBtn.setAttribute('aria-pressed', String(state.soundOn));
    soundLbl.textContent = state.soundOn ? 'Âm thanh' : 'Tắt tiếng';
    if (audio) audio.muted = !state.soundOn;
  });
  subBtn.addEventListener('click', function() {
    state.captionsCollapsed = !state.captionsCollapsed;
    subBtn.dataset.collapsed = String(state.captionsCollapsed);
  });
  tuneBtn.addEventListener('click', function() {
    state.controlsOpen = !state.controlsOpen;
    tunePanel.hidden = !state.controlsOpen;
    tuneBtn.setAttribute('aria-pressed', String(state.controlsOpen));
    document.body.dataset.controlsOpen = String(state.controlsOpen);
  });
  evBtn.addEventListener('click', function() {
    renderEvidence();
    if (typeof evDialog.showModal === 'function') evDialog.showModal();
    else evDialog.setAttribute('open', 'open');
  });
  evClose.addEventListener('click', function() {
    if (typeof evDialog.close === 'function') evDialog.close();
    else evDialog.removeAttribute('open');
  });
  evDialog.addEventListener('click', function(e) {
    if (e.target === evDialog && typeof evDialog.close === 'function') evDialog.close();
  });
  fsBtn.addEventListener('click', function() {
    if (document.fullscreenElement) document.exitFullscreen && document.exitFullscreen();
    else document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
  });

  window.addEventListener('keydown', function(e) {
    var tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if (e.code === 'Space') { e.preventDefault(); setPlaying(!state.playing); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); jumpToStep(state.activeBeatIdx + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); jumpToStep(state.activeBeatIdx - 1); }
    else if (e.key >= '1' && e.key <= '9') {
      var k = Number(e.key) - 1;
      if (k < DATA.beats.length) { e.preventDefault(); jumpToStep(k); }
    }
    else if (e.key === 'c' || e.key === 'C') { subBtn.click(); }
    else if (e.key === 't' || e.key === 'T') { themeBtn.click(); }
    else if (e.key === 'r' || e.key === 'R') { postSim({ type: 'sim:resetCamera' }); }
    else if (e.key === 'f' || e.key === 'F') { fsBtn.click(); }
  });

  frame.addEventListener('load', function() {
    postSim({ type: 'sim:setTheme', theme: state.surface || (state.theme === 'dark' ? 'dark' : 'white') });
    postSim({ type: 'sim:requestMeta' });
    jumpToStep(0);
  });

  frame.srcdoc = patchVendors(DATA.sharedStageHtml || '');

  window.__CINEMA_PLAYER__ = {
    jumpToStep: jumpToStep,
    setTheme: setTheme,
    setPlaying: setPlaying,
    resetCamera: function() { postSim({ type: 'sim:resetCamera' }); },
    getState: function() { return Object.assign({}, state, { is3d: IS_3D, beatCount: DATA.beats.length }); },
  };
  window.__LMS_PLAYER__ = window.__CINEMA_PLAYER__;
})();
</script>
</body>
</html>`;
}
