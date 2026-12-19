/**
 * LangViz v1.0 — Dedicated Foreign-Language Pedagogy Visual Engine (English · Chinese · Japanese)
 * Inspired by BBC Learning English · Duolingo · HelloChinese · OJAD/NHK · WaniKani.
 * 100% deterministic window.__seek(progress: 0..1) compatible — zero external deps, 4-theme & 16:9/9:16 native.
 *
 * Exposes window.LangViz:
 *   - sentenceSurgery(target, opts)   : Live red-pen sentence surgery (strike/extract errors & slide fixes right in-line)
 *   - legoSentence(target, opts)      : Magnetic color-coded POS word blocks with physical word-order reordering (SVO <-> SOV / Q-inversion)
 *   - dialogueStage(target, opts)     : Native 2-role conversational stage with big target script + IPA/Pinyin/Furigana + gloss
 *   - jpPitchSkyline(target, opts)    : Authentic OJAD/NHK Japanese High-Low mora pitch skyline with accent-kernel drop & minimal-pair compare
 *   - radicalBreakdown(target, opts)  : X-Ray Kanji / Hanzi semantic-phonetic component explosion + mnemonic
 *   - tenseTimeline(target, opts)     : BBC-style Past <- NOW -> Future tense axis with stretching span/point/bridge bars
 */
(function (global) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var STYLE_ID = 'alv-lang-viz-styles';

  function clamp01(v) {
    var n = Number(v);
    if (!Number.isFinite(n)) return 0;
    return n < 0 ? 0 : n > 1 ? 1 : n;
  }

  function easeOutCubic(t) {
    var x = clamp01(t);
    return 1 - Math.pow(1 - x, 3);
  }

  function easeInOutCubic(t) {
    var x = clamp01(t);
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  }

  function subProgress(p, start, end) {
    if (end <= start) return p >= end ? 1 : 0;
    return clamp01((p - start) / (end - start));
  }

  function resolveEl(target) {
    if (!target) return null;
    if (typeof target === 'string') return document.querySelector(target);
    return target;
  }

  function detectDark(explicit, host) {
    if (typeof explicit === 'boolean') return explicit;
    try {
      var probes = [];
      if (host && host.closest) {
        var st = host.closest('.h5-stage');
        if (st) probes.push(st);
      }
      var qSt = document.querySelector('.h5-stage');
      if (qSt && probes.indexOf(qSt) === -1) probes.push(qSt);
      if (document.body) probes.push(document.body);
      for (var i = 0; i < probes.length; i++) {
        var bg = getComputedStyle(probes[i]).backgroundColor || '';
        var m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/);
        if (m && (m[4] === undefined || parseFloat(m[4]) > 0.18)) {
          return 0.299 * Number(m[1]) + 0.587 * Number(m[2]) + 0.114 * Number(m[3]) < 128;
        }
      }
    } catch (_) {}
    return false;
  }

  function escHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function svgEl(tag, attrs, text) {
    var el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (var k in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, k) && attrs[k] !== undefined) {
          el.setAttribute(k, String(attrs[k]));
        }
      }
    }
    if (text !== undefined) el.textContent = String(text);
    return el;
  }

  function isCompactHost(host) {
    try {
      var r = host.getBoundingClientRect();
      if (r && r.width > 0 && r.width < 520) return true;
      return window.innerWidth < 600 || (document.body && document.body.getAttribute('data-aspect-ratio') === '9:16');
    } catch (_) {
      return false;
    }
  }

  function ensureStyles() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = [
      '.lv-root{width:100%;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"PingFang SC","Hiragino Sans","Noto Sans JP",sans-serif;box-sizing:border-box;display:flex;flex-direction:column;gap:14px;padding:4px 2px;}',
      '.lv-root *{box-sizing:border-box;}',
      '.lv-card{border-radius:18px;padding:18px 22px;border:1.5px solid var(--lv-border);background:var(--lv-card);box-shadow:var(--lv-shadow);transition:border-color 0.2s;}',
      '.lv-compact .lv-card{padding:14px 15px;border-radius:14px;}',
      '.lv-dense{gap:8px;padding:2px 0;}',
      '.lv-dense .lv-card{padding:11px 15px;border-radius:14px;}',
      '.lv-dense .lv-surg-line{font-size:clamp(15px,1.8vw,20px);line-height:1.45;gap:4px 6px;}',
      '.lv-dense .lv-surg-fix-row{margin-top:8px;padding:8px 12px;}',
      '.lv-dense .lv-surg-fix-text{font-size:clamp(14px,1.65vw,18px);}',
      '.lv-dense .lv-rule-bar{padding:7px 11px;font-size:12.5px;}',
      '.lv-eyebrow{font-size:11.5px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:var(--lv-muted);margin-bottom:8px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;}',
      '.lv-pill{display:inline-flex;align-items:center;gap:5px;padding:3px 10px;border-radius:999px;font-size:11.5px;font-weight:700;border:1px solid transparent;line-height:1.25;max-width:100%;white-space:normal;word-break:break-word;text-align:left;}',
      /* Sentence Surgery */
      '.lv-surg-line{font-size:clamp(19px,2.4vw,29px);font-weight:700;line-height:1.65;color:var(--lv-ink);display:flex;flex-wrap:wrap;align-items:baseline;gap:6px 8px;}',
      '.lv-compact .lv-surg-line{font-size:clamp(16px,4.2vw,21px);line-height:1.55;gap:4px 6px;}',
      '.lv-seg{position:relative;display:inline-flex;flex-direction:column;align-items:center;vertical-align:baseline;border-radius:8px;padding:2px 6px;transition:none;}',
      '.lv-seg-word{position:relative;display:inline-block;}',
      '.lv-seg-tag{font-size:10.5px;font-weight:800;letter-spacing:0.03em;padding:1px 7px;border-radius:999px;margin-top:3px;line-height:1.35;white-space:nowrap;}',
      '.lv-strike-bar{position:absolute;left:-2px;right:-2px;top:52%;height:3px;border-radius:2px;transform-origin:left center;pointer-events:none;}',
      '.lv-surg-fix-row{margin-top:12px;padding:13px 16px;border-radius:14px;border:1.5px solid var(--lv-good-bd);background:var(--lv-good-bg);display:flex;flex-direction:column;gap:5px;}',
      '.lv-surg-fix-text{font-size:clamp(17px,2.05vw,24px);font-weight:800;color:var(--lv-ink);line-height:1.45;}',
      '.lv-compact .lv-surg-fix-text{font-size:clamp(15px,3.8vw,19px);}',
      '.lv-surg-fix-mark{display:inline-block;padding:1px 8px;border-radius:8px;font-weight:900;background:var(--lv-good-solid);color:#FFFFFF;margin:0 2px;}',
      '.lv-surg-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;width:100%;}',
      '.lv-compact:not(.lv-land-2col) .lv-surg-grid{grid-template-columns:1fr;gap:8px;}',
      '.lv-surg-mini{padding:11px 14px;border-radius:14px;border:1.5px solid var(--lv-border);background:var(--lv-card);box-shadow:var(--lv-shadow);display:flex;flex-direction:column;gap:6px;min-width:0;}',
      '.lv-surg-mini-line{font-size:clamp(14.5px,1.65vw,18px);font-weight:700;line-height:1.42;color:var(--lv-ink);display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 6px;}',
      '.lv-surg-mini-fix{padding:6px 10px;border-radius:10px;border:1.4px solid var(--lv-good-bd);background:var(--lv-good-bg);font-size:clamp(13.5px,1.5vw,16.5px);font-weight:800;color:var(--lv-ink);line-height:1.35;}',
      '.lv-surg-mini-note{font-size:12px;font-weight:600;color:var(--lv-ink-sub);line-height:1.3;}',
      '.lv-rule-bar{display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:12px;background:var(--lv-soft);border:1px solid var(--lv-border);font-size:13.5px;font-weight:600;color:var(--lv-ink-sub);line-height:1.45;}',
      /* Lego Sentence */
      '.lv-lego-stage{position:relative;display:flex;flex-direction:column;gap:14px;}',
      '.lv-lego-track{display:flex;flex-wrap:wrap;align-items:stretch;gap:10px;justify-content:center;padding:6px 2px;}',
      '.lv-compact .lv-lego-track{gap:7px;}',
      '.lv-block{position:relative;display:inline-flex;flex-direction:column;align-items:center;justify-content:center;min-width:74px;padding:10px 15px 9px;border-radius:14px;border:2px solid var(--blk-bd);background:var(--blk-bg);box-shadow:0 4px 0 var(--blk-lip);text-align:center;}',
      '.lv-compact .lv-block{min-width:60px;padding:8px 11px 7px;border-radius:12px;}',
      '.lv-block-word{font-size:clamp(16px,1.9vw,23px);font-weight:800;color:var(--lv-ink);line-height:1.25;}',
      '.lv-compact .lv-block-word{font-size:16px;}',
      '.lv-block-sub{font-size:11.5px;font-weight:600;color:var(--lv-ink-sub);margin-top:2px;line-height:1.2;}',
      '.lv-block-role{font-size:10.5px;font-weight:800;letter-spacing:0.04em;text-transform:uppercase;color:var(--blk-ink);margin-bottom:3px;}',
      '.lv-lego-arrow{display:flex;align-items:center;justify-content:center;gap:8px;font-size:12.5px;font-weight:800;color:var(--lv-accent);}',
      /* Dialogue Stage */
      '.lv-dlg-list{display:flex;flex-direction:column;gap:12px;width:100%;}',
      '.lv-dlg-row{display:flex;align-items:flex-end;gap:10px;width:100%;}',
      '.lv-dlg-row.lv-right{flex-direction:row-reverse;}',
      '.lv-avatar{width:42px;height:42px;border-radius:999px;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:14px;flex-shrink:0;border:2px solid var(--av-bd);background:var(--av-bg);color:var(--av-ink);}',
      '.lv-compact .lv-avatar{width:34px;height:34px;font-size:12px;}',
      '.lv-bubble{max-width:80%;padding:12px 16px;border-radius:18px;border:1.5px solid var(--bb-bd);background:var(--bb-bg);display:flex;flex-direction:column;gap:4px;box-shadow:var(--lv-shadow);}',
      '.lv-compact .lv-bubble{max-width:84%;padding:10px 13px;border-radius:15px;}',
      '.lv-dlg-row.lv-left .lv-bubble{border-bottom-left-radius:5px;}',
      '.lv-dlg-row.lv-right .lv-bubble{border-bottom-right-radius:5px;}',
      '.lv-speaker{font-size:11px;font-weight:800;letter-spacing:0.05em;text-transform:uppercase;color:var(--bb-spk);}',
      '.lv-dlg-native{font-size:clamp(16px,1.9vw,22px);font-weight:800;color:var(--lv-ink);line-height:1.38;}',
      '.lv-compact .lv-dlg-native{font-size:15.5px;}',
      '.lv-dlg-phonetic{font-size:13px;font-weight:600;color:var(--lv-accent);font-family:ui-monospace,SFMono-Regular,Menlo,monospace;line-height:1.3;}',
      '.lv-dlg-vi{font-size:13.5px;font-weight:500;color:var(--lv-ink-sub);line-height:1.35;}',
      '.lv-kw{padding:1px 6px;border-radius:6px;background:var(--lv-hl-bg);color:var(--lv-hl-ink);font-weight:900;}',
      /* Radical Breakdown */
      '.lv-rad-grid{display:grid;grid-template-columns:minmax(140px,0.9fr) auto minmax(220px,1.5fr);align-items:center;gap:14px;}',
      '.lv-compact .lv-rad-grid{grid-template-columns:1fr;justify-items:center;gap:10px;}',
      '.lv-rad-hero{display:flex;flex-direction:column;align-items:center;justify-content:center;padding:16px 20px;border-radius:18px;border:2px solid var(--lv-accent-bd);background:var(--lv-card);text-align:center;min-width:140px;}',
      '.lv-rad-glyph{font-size:clamp(54px,6vw,78px);font-weight:800;line-height:1.05;color:var(--lv-ink);}',
      '.lv-rad-parts{display:flex;flex-wrap:wrap;gap:10px;width:100%;justify-content:center;}',
      '.lv-rad-part{flex:1 1 130px;padding:12px 14px;border-radius:15px;border:1.8px solid var(--blk-bd);background:var(--blk-bg);display:flex;flex-direction:column;align-items:center;text-align:center;gap:4px;}',
      '.lv-rad-part-g{font-size:38px;font-weight:800;line-height:1.1;color:var(--blk-ink);}',
      /* Conjugation Board */
      '.lv-conj-list{display:flex;flex-direction:column;gap:9px;width:100%;}',
      '.lv-dense .lv-conj-list{gap:6px;}',
      '.lv-conj-row{display:grid;grid-template-columns:minmax(120px,1.05fr) auto minmax(90px,0.75fr) minmax(160px,1.5fr);align-items:center;gap:10px;padding:10px 14px;border-radius:14px;border:1.6px solid var(--blk-bd);background:var(--blk-bg);}',
      '.lv-dense .lv-conj-row{padding:7px 11px;gap:8px;}',
      '.lv-compact .lv-conj-row{grid-template-columns:1fr auto 1fr;gap:6px;padding:8px 10px;}',
      '.lv-compact .lv-conj-ex{grid-column:1 / -1;border-top:1px dashed var(--lv-border);padding-top:5px;margin-top:2px;}',
      '.lv-conj-subj{font-size:clamp(14.5px,1.6vw,17.5px);font-weight:800;color:var(--lv-ink);}',
      '.lv-conj-form{display:inline-flex;align-items:center;justify-content:center;padding:4px 12px;border-radius:10px;font-size:clamp(15px,1.75vw,19px);font-weight:900;background:var(--blk-bd);color:var(--conj-form-ink);}',
      '.lv-conj-ex{font-size:clamp(13.5px,1.45vw,16px);font-weight:700;color:var(--lv-ink);line-height:1.35;}',
      '.lv-conj-note{font-size:12px;font-weight:600;color:var(--lv-ink-sub);}',
      /* Keep the rule visible when the lesson font floor wraps the second track. */
      '@media (orientation:landscape){',
      'html:has([data-lesson-typesetting]) .lv-lego-stage{gap:7px;padding:8px 10px;}',
      'html:has([data-lesson-typesetting]) .lv-lego-stage .lv-eyebrow{margin:0;gap:4px;letter-spacing:normal;}',
      'html:has([data-lesson-typesetting]) .lv-lego-track{gap:7px;padding:2px 0;}',
      'html:has([data-lesson-typesetting]) .lv-lego-track .lv-block{padding:5px 7px;min-width:44px;}',
      'html:has([data-lesson-typesetting]) .lv-block-role{letter-spacing:normal;margin-bottom:1px;}',
      'html:has([data-lesson-typesetting]) .lv-lego-stage ~ .lv-rule-bar{padding:5px 10px;}',
      '}',
      /* Portrait 9:16 phone-native breathing room so cards spread gracefully across vertical screens */
      '@media (max-aspect-ratio: 1 / 1){',
      '.lv-root{gap:18px;padding:6px 2px;}',
      '.lv-compact .lv-card{padding:20px 18px;border-radius:18px;}',
      '.lv-conj-list{gap:14px;}',
      '.lv-compact .lv-conj-row{padding:13px 14px;gap:8px;}',
      '.lv-compact .lv-surg-grid{gap:14px;}',
      '.lv-surg-mini{padding:15px 16px;gap:8px;}',
      '.lv-dlg-list{gap:16px;}',
      '.lv-lego-stage{gap:18px;}',
      '.lv-rule-bar{padding:13px 16px;font-size:14.5px;}',
      '}'
    ].join('\n');
    document.head.appendChild(style);
  }

  function themeVars(isDark) {
    return isDark
      ? {
          ink: '#F8FAFC',
          inkSub: '#CBD5E1',
          muted: '#94A3B8',
          card: 'rgba(15, 23, 42, 0.88)',
          soft: 'rgba(30, 41, 59, 0.72)',
          border: 'rgba(148, 163, 184, 0.24)',
          shadow: '0 8px 24px rgba(0, 0, 0, 0.35)',
          accent: '#60A5FA',
          accentBd: 'rgba(96, 165, 250, 0.48)',
          goodBg: 'rgba(16, 53, 42, 0.88)',
          goodBd: 'rgba(52, 211, 153, 0.55)',
          goodInk: '#6EE7B7',
          goodSolid: '#059669',
          badBg: 'rgba(69, 26, 34, 0.88)',
          badBd: 'rgba(248, 113, 113, 0.58)',
          badInk: '#FCA5A5',
          badSolid: '#EF4444',
          warnBg: 'rgba(61, 46, 16, 0.88)',
          warnBd: 'rgba(251, 191, 36, 0.55)',
          warnInk: '#FDE68A',
          hlBg: 'rgba(56, 189, 248, 0.22)',
          hlInk: '#7DD3FC',
          roles: {
            subject:   { bg: 'rgba(23, 46, 82, 0.92)',  bd: '#38BDF8', lip: '#0369A1', ink: '#7DD3FC' },
            verb:      { bg: 'rgba(69, 26, 34, 0.92)',  bd: '#FB7185', lip: '#BE123C', ink: '#FDA4AF' },
            object:    { bg: 'rgba(16, 53, 42, 0.92)',  bd: '#34D399', lip: '#047857', ink: '#6EE7B7' },
            connector: { bg: 'rgba(61, 46, 16, 0.92)',  bd: '#FBBF24', lip: '#B45309', ink: '#FDE68A' },
            particle:  { bg: 'rgba(46, 26, 71, 0.92)',  bd: '#C084FC', lip: '#7E22CE', ink: '#E9D5FF' },
            modifier:  { bg: 'rgba(30, 41, 59, 0.92)',  bd: '#94A3B8', lip: '#475569', ink: '#CBD5E1' },
            aux:       { bg: 'rgba(67, 29, 16, 0.92)',  bd: '#FB923C', lip: '#C2410C', ink: '#FDBA74' },
          },
        }
      : {
          ink: '#0F172A',
          inkSub: '#334155',
          muted: '#64748B',
          card: 'rgba(255, 255, 255, 0.96)',
          soft: 'rgba(241, 245, 249, 0.92)',
          border: 'rgba(15, 23, 42, 0.13)',
          shadow: '0 6px 20px rgba(15, 23, 42, 0.06)',
          accent: '#1D4ED8',
          accentBd: 'rgba(29, 78, 216, 0.34)',
          goodBg: '#ECFDF5',
          goodBd: '#10B981',
          goodInk: '#047857',
          goodSolid: '#059669',
          badBg: '#FEF2F2',
          badBd: '#EF4444',
          badInk: '#B91C1C',
          badSolid: '#DC2626',
          warnBg: '#FFFBEB',
          warnBd: '#D97706',
          warnInk: '#92400E',
          hlBg: '#DBEAFE',
          hlInk: '#1E40AF',
          roles: {
            subject:   { bg: '#EFF6FF', bd: '#2563EB', lip: '#93C5FD', ink: '#1D4ED8' },
            verb:      { bg: '#FFF1F2', bd: '#E11D48', lip: '#FDA4AF', ink: '#BE123C' },
            object:    { bg: '#ECFDF5', bd: '#059669', lip: '#6EE7B7', ink: '#047857' },
            connector: { bg: '#FFFBEB', bd: '#D97706', lip: '#FCD34D', ink: '#B45309' },
            particle:  { bg: '#FAF5FF', bd: '#9333EA', lip: '#D8B4FE', ink: '#7E22CE' },
            modifier:  { bg: '#F8FAFC', bd: '#64748B', lip: '#CBD5E1', ink: '#334155' },
            aux:       { bg: '#FFF7ED', bd: '#EA580C', lip: '#FDBA74', ink: '#C2410C' },
          },
        };
  }

  function applyRootTheme(root, tv) {
    root.style.setProperty('--lv-ink', tv.ink);
    root.style.setProperty('--lv-ink-sub', tv.inkSub);
    root.style.setProperty('--lv-muted', tv.muted);
    root.style.setProperty('--lv-card', tv.card);
    root.style.setProperty('--lv-soft', tv.soft);
    root.style.setProperty('--lv-border', tv.border);
    root.style.setProperty('--lv-shadow', tv.shadow);
    root.style.setProperty('--lv-accent', tv.accent);
    root.style.setProperty('--lv-accent-bd', tv.accentBd);
    root.style.setProperty('--lv-good-bg', tv.goodBg);
    root.style.setProperty('--lv-good-bd', tv.goodBd);
    root.style.setProperty('--lv-good-ink', tv.goodInk);
    root.style.setProperty('--lv-good-solid', tv.goodSolid);
    root.style.setProperty('--lv-bad-bg', tv.badBg);
    root.style.setProperty('--lv-bad-bd', tv.badBd);
    root.style.setProperty('--lv-bad-ink', tv.badInk);
    root.style.setProperty('--lv-hl-bg', tv.hlBg);
    root.style.setProperty('--lv-hl-ink', tv.hlInk);
  }

  function pickRoleStyle(roleRaw, tv) {
    var r = String(roleRaw || 'modifier').toLowerCase();
    if (/subj|chủ ngữ|\bs\b|blue|primary/.test(r)) return tv.roles.subject;
    if (/verb|động từ|\bv\b|\blv\b|red|coral|rose|bad|error/.test(r)) return tv.roles.verb;
    if (/obj|tân ngữ|\bdo\b|\bio\b|green|emerald|good|teal/.test(r)) return tv.roles.object;
    if (/conn|conj|fanboys|dấu|comma|warn|amber|yellow|gold|prep|giới từ/.test(r)) return tv.roles.connector;
    if (/part|trợ từ|purple|violet|dep|phụ thuộc/.test(r)) return tv.roles.particle;
    if (/aux|trợ động|modal|orange|hv/.test(r)) return tv.roles.aux;
    return tv.roles.modifier;
  }

  function createHostRoot(target, opts) {
    ensureStyles();
    var host = resolveEl(target);
    if (!host) return null;
    host.innerHTML = '';
    var dark = detectDark(opts && opts.dark, host);
    var tv = themeVars(dark);
    var isLandscape = window.innerWidth > window.innerHeight;
    var hostW = 0;
    try { hostW = host.getBoundingClientRect().width || host.clientWidth || 0; } catch (_) {}
    var root = document.createElement('div');
    root.className = 'lv-root' + (isCompactHost(host) ? ' lv-compact' : '') + (isLandscape && hostW >= 370 ? ' lv-land-2col' : '');
    root.setAttribute('data-vendor-viz', 'LangViz');
    applyRootTheme(root, tv);
    host.appendChild(root);
    // Auto-switch to compact dense spacing + exact hard-ceiling zoom fit whenever stage content
    // (including multi-card, sibling .st-caption, .h5-notes-pane, or dense dialogue/timeline widgets)
    // would exceed the safe vertical band between .h5-hdr and the next sibling / bottom subtitle zone!
    var fitRootToStage = function () {
      try {
        var existingRoots = document.querySelectorAll('.lv-root');
        if (existingRoots.length >= 2) {
          for (var ri = 0; ri < existingRoots.length; ri++) {
            existingRoots[ri].classList.add('lv-dense');
          }
        }
        var isLandscape = window.innerWidth > window.innerHeight;
        if (!isLandscape) {
          root.style.zoom = '';
          return;
        }
        var hdr = document.querySelector('.h5-hdr, .h5-header');
        var hdrBottom = hdr ? Math.max(48, hdr.getBoundingClientRect().bottom) : 84;

        // Compute exact hard bottom boundary so .lv-root NEVER overlaps .st-caption, .h5-notes-pane, or subtitle band!
        var hardBottom = window.innerHeight - 86;
        var cap = document.querySelector('.st-caption, .h5-caption, .h5-footer');
        if (cap && !host.contains(cap) && !cap.contains(host)) {
          var capR = cap.getBoundingClientRect();
          if (capR.height > 4 && capR.top > hdrBottom + 80) {
            hardBottom = Math.min(hardBottom, capR.top - 10);
          }
        }
        var hostRect = host.getBoundingClientRect();
        var nextSib = host.nextElementSibling;
        while (nextSib && (nextSib.tagName === 'SCRIPT' || nextSib.tagName === 'STYLE')) {
          nextSib = nextSib.nextElementSibling;
        }
        if (nextSib && !nextSib.contains(host)) {
          var nsR = nextSib.getBoundingClientRect();
          // ONLY treat nextSib as a vertical bottom ceiling if it is ACTUALLY stacked below host (overlapping horizontally),
          // NEVER when it is a side-by-side column in a 2-column grid (e.g. .h5-notes-pane in sim-left-notes-right)!
          var horizOverlap = nsR.left < hostRect.right - 12 && nsR.right > hostRect.left + 12;
          if (horizOverlap && nsR.height > 4 && nsR.top > Math.max(hdrBottom + 80, hostRect.top + 40)) {
            hardBottom = Math.min(hardBottom, nsR.top - 10);
          }
        }
        var simPane = host.closest ? host.closest('.h5-sim-pane') : null;
        var paneMaxH = 0;
        if (simPane) {
          var pm = parseFloat(getComputedStyle(simPane).maxHeight || '');
          if (Number.isFinite(pm) && pm > 120) paneMaxH = pm;
          else if (simPane.clientHeight > 140) paneMaxH = simPane.clientHeight;
        }
        var topAnchor = Math.max(hdrBottom + 8, hostRect.top > hdrBottom ? hostRect.top : hdrBottom + 8);
        var winAvail = Math.max(120, hardBottom - topAnchor);

        // If host itself is a flex-bounded canvas/arena/pane with a sibling below, respect its allocated clientHeight too
        var hostAllocH = 0;
        if (host.matches && host.matches('.st-canvas, .st-arena, .st-timeline, .h5-sim-pane, .st-hero-proof') && host.clientHeight > 120) {
          hostAllocH = host.clientHeight - 8;
        }

        // Account for multiple .lv-root instances stacked vertically in the same stage!
        var stackedCount = 1;
        if (existingRoots.length >= 2) {
          var myRect0 = root.getBoundingClientRect();
          for (var si = 0; si < existingRoots.length; si++) {
            if (existingRoots[si] === root) continue;
            var oRect = existingRoots[si].getBoundingClientRect();
            if (Math.abs(oRect.top - myRect0.top) > 40) stackedCount++;
          }
        }
        var perRootAvail = stackedCount > 1
          ? Math.max(115, Math.floor((winAvail - (stackedCount - 1) * 12) / stackedCount))
          : winAvail;
        var availH = perRootAvail;
        if (paneMaxH > 120) availH = Math.min(availH, paneMaxH - 8);
        if (hostAllocH > 120 && stackedCount === 1) availH = Math.min(availH, hostAllocH);
        availH = Math.max(115, availH);

        root.style.zoom = '';
        var curH = Math.max(root.scrollHeight || 0, root.getBoundingClientRect().height || 0);
        if (curH > availH) {
          root.classList.add('lv-dense');
          curH = Math.max(root.scrollHeight || 0, root.getBoundingClientRect().height || 0);
        }
        // Also check total .h5-body overflow (catches sibling .chip-row / .st-note / extra cards sharing the body!)
        var stageBody = host.closest ? host.closest('.h5-body') : null;
        var bodyExcess = 0;
        if (stageBody) {
          var bodyAvail = Math.max(150, window.innerHeight - hdrBottom - 86);
          var bodyActual = stageBody.scrollHeight || stageBody.getBoundingClientRect().height || 0;
          if (bodyActual > bodyAvail + 4) {
            root.classList.add('lv-dense');
            curH = Math.max(root.scrollHeight || 0, root.getBoundingClientRect().height || 0);
            bodyActual = stageBody.scrollHeight || stageBody.getBoundingClientRect().height || 0;
            bodyExcess = Math.max(0, bodyActual - bodyAvail);
          }
        }
        var targetH = bodyExcess > 0 ? Math.min(availH, Math.max(110, curH - bodyExcess - 8)) : availH;
        var scale = 1;
        if (curH > targetH + 2) {
          scale = Math.max(0.52, Math.min(0.98, (targetH - 4) / curH));
          root.style.zoom = scale.toFixed(3);
        }
        // Post-zoom pixel verification passes (2 iterations to handle responsive SVG height reflow under zoom):
        // guarantee root.bottom stays strictly above hardBottom with comfortable breathing room!
        for (var pass = 0; pass < 2; pass++) {
          var lvRect = root.getBoundingClientRect();
          if (lvRect.height > 20 && lvRect.bottom > hardBottom - 2) {
            var allowedH = Math.max(96, hardBottom - lvRect.top - 8);
            scale = Math.max(0.48, scale * (allowedH / lvRect.height));
            root.style.zoom = scale.toFixed(3);
          } else {
            break;
          }
        }
      } catch (_) {}
    };
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(fitRootToStage);
    }
    setTimeout(fitRootToStage, 20);
    setTimeout(fitRootToStage, 120);
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('load', fitRootToStage, { once: true });
      window.addEventListener('resize', fitRootToStage);
    }
    if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
      document.fonts.ready.then(fitRootToStage).catch(function () {});
    }
    return { host: host, root: root, dark: dark, tv: tv, compact: isCompactHost(host), fit: fitRootToStage };
  }

  // =========================================================================
  // 1. LangViz.sentenceSurgery — BBC Learning English / Grammarly Live Edit
  // =========================================================================
  function sentenceSurgery(target, rawOpts) {
    var opts = rawOpts || {};
    var ctx = createHostRoot(target, opts);
    if (!ctx) return { setProgress: function () {} };
    var root = ctx.root, tv = ctx.tv;

    // Multi-item mode: accept opts.items (2-4 practice sentences rendered as a crisp 2-col grid on 16:9, 1-col on 9:16!)
    var multiItems = Array.isArray(opts.items) && opts.items.length ? opts.items.slice(0, 4) : null;
    if (multiItems && multiItems.length === 1) {
      var solo = multiItems[0] || {};
      opts = Object.assign({}, opts, solo, { items: undefined });
      multiItems = null;
    }
    if (multiItems && multiItems.length >= 2) {
      root.classList.add('lv-dense');
      var grid = document.createElement('div');
      grid.className = 'lv-surg-grid';
      var itemRefs = [];

      multiItems.forEach(function (it, idx) {
        var item = it || {};
        var card = document.createElement('div');
        card.className = 'lv-surg-mini';
        if (!ctx.compact && multiItems.length === 3 && idx === 2) {
          card.style.gridColumn = '1 / -1';
        }

        var lbl = String(item.label || item.badge || ('Câu ' + (idx + 1)));
        var eye = document.createElement('div');
        eye.className = 'lv-eyebrow';
        eye.style.marginBottom = '2px';
        eye.innerHTML = '<span class="lv-pill" style="background:' + tv.badBg + ';border-color:' + tv.badBd + ';color:' + tv.badInk + '">✦ ' + escHtml(lbl) + '</span>';
        card.appendChild(eye);

        var rawBefore = String(item.before || item.sentence || item.original || '');
        var wrongNeedle = String(item.wrong || item.strike || item.remove || item.error || item.filter || '');
        var rightNeedle = String(item.right || item.insert || item.fixToken || item.added || '');
        var rawAfter = String(item.after || item.fixed || item.corrected || '');
        // If AI passed full sentences in `wrong` / `right` without `before` / `after`, auto-diff the differing token!
        if (!rawBefore && wrongNeedle) {
          rawBefore = wrongNeedle;
          if (!rawAfter && rightNeedle) rawAfter = rightNeedle;
          if (rawBefore && rawAfter && rawBefore !== rawAfter) {
            var bToks = rawBefore.split(/\s+/);
            var aToks = rawAfter.split(/\s+/);
            var pre = 0;
            while (pre < bToks.length && pre < aToks.length && bToks[pre] === aToks[pre]) pre++;
            var suf = 0;
            while (
              suf < bToks.length - pre &&
              suf < aToks.length - pre &&
              bToks[bToks.length - 1 - suf] === aToks[aToks.length - 1 - suf]
            ) suf++;
            var diffW = bToks.slice(pre, bToks.length - suf).join(' ');
            var diffR = aToks.slice(pre, aToks.length - suf).join(' ');
            wrongNeedle = diffW || rawBefore;
            rightNeedle = diffR || '';
          }
        }
        if (!rawAfter && rawBefore && wrongNeedle && rightNeedle && rawBefore.indexOf(wrongNeedle) !== -1) {
          rawAfter = rawBefore.replace(wrongNeedle, rightNeedle);
        }

        var line = document.createElement('div');
        line.className = 'lv-surg-mini-line';
        var strikeBar = null;
        var badSpan = null;
        if (wrongNeedle && rawBefore.indexOf(wrongNeedle) !== -1) {
          var wIdx = rawBefore.indexOf(wrongNeedle);
          var preTxt = rawBefore.slice(0, wIdx).trim();
          var postTxt = rawBefore.slice(wIdx + wrongNeedle.length).trim();
          if (preTxt) {
            var spPre = document.createElement('span');
            spPre.textContent = preTxt;
            line.appendChild(spPre);
          }
          badSpan = document.createElement('span');
          badSpan.className = 'lv-seg';
          badSpan.style.padding = '1px 5px';
          var wWord = document.createElement('span');
          wWord.className = 'lv-seg-word';
          wWord.textContent = wrongNeedle;
          strikeBar = document.createElement('span');
          strikeBar.className = 'lv-strike-bar';
          strikeBar.style.background = tv.badSolid;
          strikeBar.style.transform = 'scaleX(0)';
          wWord.appendChild(strikeBar);
          badSpan.appendChild(wWord);
          line.appendChild(badSpan);
          if (postTxt) {
            var spPost = document.createElement('span');
            spPost.textContent = postTxt;
            line.appendChild(spPost);
          }
        } else {
          line.textContent = rawBefore;
        }
        card.appendChild(line);

        var fixBox = null;
        if (rawAfter) {
          fixBox = document.createElement('div');
          fixBox.className = 'lv-surg-mini-fix';
          if (rightNeedle && rawAfter.indexOf(rightNeedle) !== -1) {
            var rPos = rawAfter.indexOf(rightNeedle);
            fixBox.innerHTML =
              '<span style="color:' + tv.goodInk + ';margin-right:5px">✓</span>' +
              escHtml(rawAfter.slice(0, rPos)) +
              '<span class="lv-surg-fix-mark">' + escHtml(rightNeedle) + '</span>' +
              escHtml(rawAfter.slice(rPos + rightNeedle.length));
          } else {
            fixBox.innerHTML = '<span style="color:' + tv.goodInk + ';margin-right:5px">✓</span>' + escHtml(rawAfter);
          }
          card.appendChild(fixBox);
        }

        var noteEl = null;
        if (item.note || item.rule || item.explanation) {
          noteEl = document.createElement('div');
          noteEl.className = 'lv-surg-mini-note';
          noteEl.textContent = String(item.note || item.rule || item.explanation);
          card.appendChild(noteEl);
        }

        grid.appendChild(card);
        itemRefs.push({ card: card, badSpan: badSpan, strikeBar: strikeBar, fixBox: fixBox, noteEl: noteEl });
      });
      root.appendChild(grid);

      var multiRule = null;
      if (opts.rule || opts.note) {
        multiRule = document.createElement('div');
        multiRule.className = 'lv-rule-bar';
        multiRule.innerHTML = '<span style="color:' + tv.accent + ';font-weight:900">★</span><span>' + escHtml(opts.rule || opts.note) + '</span>';
        root.appendChild(multiRule);
      }

      function setMultiProgress(rawP) {
        var p = clamp01(rawP);
        var n = itemRefs.length;
        for (var i = 0; i < n; i++) {
          var r = itemRefs[i];
          var st = 0.03 + (i / Math.max(1, n)) * 0.52;
          var kCard = easeOutCubic(subProgress(p, st, st + 0.16));
          var kStrike = easeOutCubic(subProgress(p, st + 0.10, st + 0.24));
          var kFix = easeOutCubic(subProgress(p, st + 0.18, st + 0.34));
          r.card.style.opacity = String(kCard.toFixed(3));
          r.card.style.transform = 'translateY(' + ((1 - kCard) * 10).toFixed(1) + 'px)';
          if (r.badSpan) {
            r.badSpan.style.background = kStrike > 0.05 ? tv.badBg : 'transparent';
            r.badSpan.style.border = kStrike > 0.05 ? '1.3px dashed ' + tv.badBd : '1.3px solid transparent';
          }
          if (r.strikeBar) r.strikeBar.style.transform = 'scaleX(' + kStrike.toFixed(3) + ')';
          if (r.fixBox) {
            r.fixBox.style.opacity = String(kFix.toFixed(3));
            r.fixBox.style.transform = 'translateY(' + ((1 - kFix) * 6).toFixed(1) + 'px)';
          }
          if (r.noteEl) r.noteEl.style.opacity = String(kFix.toFixed(3));
        }
        if (multiRule) {
          multiRule.style.opacity = String(easeOutCubic(subProgress(p, 0.72, 0.88)).toFixed(3));
        }
      }

      setMultiProgress(0.9);
      if (ctx.fit) ctx.fit();
      return { setProgress: setMultiProgress };
    }

    var fallbackToDemo = false;
    // Normalize segments: accept opts.segments OR parse opts.before + opts.errorSpan/removeSpan/wrong + opts.insertText/right
    var segments = Array.isArray(opts.segments) && opts.segments.length ? opts.segments : null;
    if (!segments) {
      var suppliedBefore = opts.before || opts.sentence || opts.original || opts.wrong || '';
      if (!suppliedBefore && rawOpts && Object.keys(rawOpts).length > 0) fallbackToDemo = true;
      var rawBefore = String(suppliedBefore || 'The student with the most extra credit will win a homework pass.');
      var strikeNeedle = String(opts.strike || opts.wrong || opts.remove || opts.error || opts.filter || '');
      if (strikeNeedle && rawBefore.indexOf(strikeNeedle) !== -1) {
        var idx = rawBefore.indexOf(strikeNeedle);
        segments = [];
        if (idx > 0) segments.push({ text: rawBefore.slice(0, idx).trim(), state: 'keep' });
        segments.push({ text: strikeNeedle, state: 'strike', tag: opts.strikeLabel || 'Lọc / Lỗi' });
        var rest = rawBefore.slice(idx + strikeNeedle.length).trim();
        if (rest) segments.push({ text: rest, state: 'keep' });
      } else {
        segments = [{ text: rawBefore, state: 'keep' }];
      }
    }
    if (fallbackToDemo) root.setAttribute('data-vendor-fallback-demo', '1');

    var afterText = String(opts.after || opts.fixed || opts.corrected || '');
    var insertText = String(opts.insert || opts.right || opts.fixToken || opts.added || '');
    var badgeLabel = String(opts.badge || opts.label || 'Phẫu thuật câu trực tiếp');
    var fixLabel = String(opts.afterLabel || opts.fixedLabel || 'Câu chuẩn sau khi sửa');
    var ruleText = String(opts.rule || opts.note || opts.explanation || '');

    var card = document.createElement('div');
    card.className = 'lv-card';

    var eye = document.createElement('div');
    eye.className = 'lv-eyebrow';
    eye.innerHTML =
      '<span class="lv-pill" style="background:' + tv.badBg + ';border-color:' + tv.badBd + ';color:' + tv.badInk + '">✦ ' + escHtml(badgeLabel) + '</span>' +
      (opts.subBadge ? '<span class="lv-pill" style="background:' + tv.soft + ';border-color:' + tv.border + ';color:' + tv.inkSub + '">' + escHtml(opts.subBadge) + '</span>' : '');
    card.appendChild(eye);

    var line = document.createElement('div');
    line.className = 'lv-surg-line';

    var segRefs = [];
    segments.forEach(function (seg) {
      var s = typeof seg === 'string' ? { text: seg, state: 'keep' } : (seg || {});
      var st = String(s.state || s.kind || s.action || 'keep').toLowerCase();
      var isStrike = /strike|remove|cut|error|wrong|filter|drop|bad/.test(st);
      var isFocus = /focus|subject|verb|key|highlight|good|keep-hl|target/.test(st);
      var isInsert = /insert|add|fix/.test(st);

      var span = document.createElement('span');
      span.className = 'lv-seg';
      if (isInsert) {
        span.style.background = tv.goodBg;
        span.style.border = '1.8px solid ' + tv.goodBd;
        span.style.color = tv.goodInk;
      }

      var wordEl = document.createElement('span');
      wordEl.className = 'lv-seg-word';
      wordEl.textContent = String(s.text || '');
      span.appendChild(wordEl);

      var strikeBar = null;
      if (isStrike) {
        strikeBar = document.createElement('span');
        strikeBar.className = 'lv-strike-bar';
        strikeBar.style.background = tv.badSolid;
        strikeBar.style.transform = 'scaleX(0)';
        wordEl.appendChild(strikeBar);
      }

      var tagEl = null;
      if (s.tag || s.label) {
        tagEl = document.createElement('span');
        tagEl.className = 'lv-seg-tag';
        var roleC = isStrike ? { bg: tv.badBg, bd: tv.badBd, ink: tv.badInk }
          : isInsert ? { bg: tv.goodBg, bd: tv.goodBd, ink: tv.goodInk }
          : pickRoleStyle(s.tone || s.role || (isFocus ? 'subject' : 'modifier'), tv);
        tagEl.style.background = roleC.bg;
        tagEl.style.border = '1px solid ' + roleC.bd;
        tagEl.style.color = roleC.ink;
        tagEl.textContent = String(s.tag || s.label);
        span.appendChild(tagEl);
      }

      line.appendChild(span);
      segRefs.push({
        el: span,
        wordEl: wordEl,
        strikeBar: strikeBar,
        tagEl: tagEl,
        isStrike: isStrike,
        isFocus: isFocus,
        isInsert: isInsert,
        tone: s.tone || s.role || (isFocus ? 'subject' : 'modifier'),
      });
    });
    card.appendChild(line);

    // Optional corrected-sentence reveal box
    var fixRow = null;
    if (afterText) {
      fixRow = document.createElement('div');
      fixRow.className = 'lv-surg-fix-row';
      var fHead = document.createElement('div');
      fHead.className = 'lv-eyebrow';
      fHead.style.marginBottom = '2px';
      fHead.innerHTML = '<span style="color:' + tv.goodInk + '">✓ ' + escHtml(fixLabel) + '</span>';
      fixRow.appendChild(fHead);

      var fBody = document.createElement('div');
      fBody.className = 'lv-surg-fix-text';
      if (insertText && afterText.indexOf(insertText) !== -1) {
        var pos = afterText.indexOf(insertText);
        fBody.innerHTML =
          escHtml(afterText.slice(0, pos)) +
          '<span class="lv-surg-fix-mark">' + escHtml(insertText) + '</span>' +
          escHtml(afterText.slice(pos + insertText.length));
      } else {
        fBody.textContent = afterText;
      }
      fixRow.appendChild(fBody);
      card.appendChild(fixRow);
    }

    root.appendChild(card);

    var ruleBar = null;
    if (ruleText) {
      ruleBar = document.createElement('div');
      ruleBar.className = 'lv-rule-bar';
      ruleBar.innerHTML = '<span style="color:' + tv.accent + ';font-weight:900">★</span><span>' + escHtml(ruleText) + '</span>';
      root.appendChild(ruleBar);
    }

    function setProgress(rawP) {
      var p = clamp01(rawP);
      // Phase 1 (0.00 - 0.28): Original sentence arrives cleanly
      var p1 = easeOutCubic(subProgress(p, 0.0, 0.25));
      card.style.opacity = String(p1.toFixed(3));
      card.style.transform = 'translateY(' + ((1 - p1) * 10).toFixed(1) + 'px)';

      // Phase 2 (0.24 - 0.56): Strike/filter errors & highlight core S/V
      var pStrike = easeOutCubic(subProgress(p, 0.24, 0.52));
      var pInsert = easeOutCubic(subProgress(p, 0.44, 0.68));
      segRefs.forEach(function (sr) {
        if (sr.isStrike) {
          sr.el.style.background = pStrike > 0.05 ? tv.badBg : 'transparent';
          sr.el.style.border = pStrike > 0.05 ? '1.5px dashed ' + tv.badBd : '1.5px solid transparent';
          sr.wordEl.style.opacity = String((1 - pStrike * 0.45).toFixed(3));
          if (sr.strikeBar) sr.strikeBar.style.transform = 'scaleX(' + pStrike.toFixed(3) + ')';
          if (sr.tagEl) {
            sr.tagEl.style.opacity = String(pStrike.toFixed(3));
            sr.tagEl.style.transform = 'translateY(' + ((1 - pStrike) * 5).toFixed(1) + 'px)';
          }
        } else if (sr.isFocus) {
          var rc = pickRoleStyle(sr.tone, tv);
          sr.el.style.background = pStrike > 0.05 ? rc.bg : 'transparent';
          sr.el.style.border = pStrike > 0.05 ? '1.8px solid ' + rc.bd : '1.8px solid transparent';
          if (sr.tagEl) {
            sr.tagEl.style.opacity = String(pStrike.toFixed(3));
            sr.tagEl.style.transform = 'translateY(' + ((1 - pStrike) * 5).toFixed(1) + 'px)';
          }
        } else if (sr.isInsert) {
          sr.el.style.opacity = String(pInsert.toFixed(3));
          sr.el.style.transform = 'translateY(' + ((1 - pInsert) * -10).toFixed(1) + 'px) scale(' + (0.88 + 0.12 * pInsert).toFixed(3) + ')';
        } else if (sr.tagEl) {
          sr.tagEl.style.opacity = String(pStrike.toFixed(3));
        }
      });

      // Phase 3 (0.50 - 0.78): Fixed sentence box slides in cleanly
      if (fixRow) {
        var pFix = easeOutCubic(subProgress(p, 0.48, 0.74));
        fixRow.style.opacity = String(pFix.toFixed(3));
        fixRow.style.transform = 'translateY(' + ((1 - pFix) * 12).toFixed(1) + 'px)';
      }
      if (ruleBar) {
        var pRule = easeOutCubic(subProgress(p, 0.64, 0.84));
        ruleBar.style.opacity = String(pRule.toFixed(3));
        ruleBar.style.transform = 'translateY(' + ((1 - pRule) * 8).toFixed(1) + 'px)';
      }
    }

    setProgress(0.9);
    if (ctx.fit) ctx.fit();
    return { setProgress: setProgress };
  }

  // =========================================================================
  // 2. LangViz.legoSentence — Duolingo Color-Coded Word-Block Builder & Morph
  // =========================================================================
  function legoSentence(target, rawOpts) {
    var opts = rawOpts || {};
    var ctx = createHostRoot(target, opts);
    if (!ctx) return { setProgress: function () {} };
    var root = ctx.root, tv = ctx.tv;

    var blocksRaw = opts.blocks || opts.tokens || opts.words || opts.beforeBlocks || [];
    if (!Array.isArray(blocksRaw) || !blocksRaw.length) {
      if (rawOpts && Object.keys(rawOpts).length > 0) root.setAttribute('data-vendor-fallback-demo', '1');
      blocksRaw = [
        { text: 'The manager', role: 'Subject (S)', tone: 'subject' },
        { text: 'writes', role: 'Verb (V)', tone: 'verb' },
        { text: 'a clear report', role: 'Direct Object (DO)', tone: 'object' },
      ];
    }
    var afterBlocksRaw = Array.isArray(opts.afterBlocks) && opts.afterBlocks.length ? opts.afterBlocks : null;
    var transformLabel = String(opts.transformLabel || opts.arrowLabel || (afterBlocksRaw ? 'Biến đổi trật tự câu' : ''));
    var resultSentence = String(opts.result || opts.example || opts.translation || '');
    var ruleText = String(opts.rule || opts.note || '');

    var card = document.createElement('div');
    card.className = 'lv-card lv-lego-stage';

    if (opts.label || opts.pattern || opts.badge) {
      var eye = document.createElement('div');
      eye.className = 'lv-eyebrow';
      eye.innerHTML =
        '<span class="lv-pill" style="background:' + tv.roles.subject.bg + ';border-color:' + tv.roles.subject.bd + ';color:' + tv.roles.subject.ink + '">' +
        escHtml(opts.label || opts.pattern || opts.badge) + '</span>' +
        (opts.formula ? '<span class="lv-pill" style="background:' + tv.soft + ';border-color:' + tv.border + ';color:' + tv.ink + ';font-family:ui-monospace,monospace">' + escHtml(opts.formula) + '</span>' : '');
      card.appendChild(eye);
    }

    function buildTrack(arr) {
      var track = document.createElement('div');
      track.className = 'lv-lego-track';
      var refs = [];
      arr.forEach(function (item) {
        var b = typeof item === 'string' ? { text: item } : (item || {});
        var rc = pickRoleStyle(b.tone || b.role || b.pos || b.kind, tv);
        var el = document.createElement('div');
        el.className = 'lv-block';
        el.style.setProperty('--blk-bg', rc.bg);
        el.style.setProperty('--blk-bd', rc.bd);
        el.style.setProperty('--blk-lip', rc.lip);
        el.style.setProperty('--blk-ink', rc.ink);
        if (b.role || b.pos || b.tag) {
          var rEl = document.createElement('div');
          rEl.className = 'lv-block-role';
          rEl.textContent = String(b.role || b.pos || b.tag);
          el.appendChild(rEl);
        }
        var wEl = document.createElement('div');
        wEl.className = 'lv-block-word';
        wEl.textContent = String(b.text || b.word || '');
        el.appendChild(wEl);
        if (b.sub || b.phonetic || b.meaning) {
          var sEl = document.createElement('div');
          sEl.className = 'lv-block-sub';
          sEl.textContent = String(b.sub || b.phonetic || b.meaning);
          el.appendChild(sEl);
        }
        track.appendChild(el);
        refs.push(el);
      });
      return { track: track, refs: refs };
    }

    var topTrack = buildTrack(blocksRaw);
    card.appendChild(topTrack.track);

    var midArrow = null;
    var bottomTrack = null;
    if (afterBlocksRaw) {
      midArrow = document.createElement('div');
      midArrow.className = 'lv-lego-arrow';
      midArrow.innerHTML = '<span>↓</span><span>' + escHtml(transformLabel) + '</span><span>↓</span>';
      card.appendChild(midArrow);
      bottomTrack = buildTrack(afterBlocksRaw);
      card.appendChild(bottomTrack.track);
    }

    var resRow = null;
    if (resultSentence) {
      resRow = document.createElement('div');
      resRow.className = 'lv-surg-fix-row';
      resRow.style.marginTop = '4px';
      resRow.innerHTML =
        '<div class="lv-surg-fix-text" style="text-align:center">' + escHtml(resultSentence) + '</div>' +
        (opts.resultSub ? '<div style="text-align:center;font-size:13.5px;color:var(--lv-ink-sub);font-weight:600">' + escHtml(opts.resultSub) + '</div>' : '');
      card.appendChild(resRow);
    }

    root.appendChild(card);

    var ruleBar = null;
    if (ruleText) {
      ruleBar = document.createElement('div');
      ruleBar.className = 'lv-rule-bar';
      ruleBar.innerHTML = '<span style="color:' + tv.accent + ';font-weight:900">✦</span><span>' + escHtml(ruleText) + '</span>';
      root.appendChild(ruleBar);
    }

    function setProgress(rawP) {
      var p = clamp01(rawP);
      var n1 = topTrack.refs.length;
      for (var i = 0; i < n1; i++) {
        var st = 0.04 + (i / Math.max(1, n1)) * 0.34;
        var k = easeOutCubic(subProgress(p, st, st + 0.18));
        topTrack.refs[i].style.opacity = String(k.toFixed(3));
        topTrack.refs[i].style.transform = 'translateY(' + ((1 - k) * -14).toFixed(1) + 'px) scale(' + (0.9 + 0.1 * k).toFixed(3) + ')';
      }
      if (midArrow && bottomTrack) {
        var ka = easeOutCubic(subProgress(p, 0.36, 0.50));
        midArrow.style.opacity = String(ka.toFixed(3));
        var n2 = bottomTrack.refs.length;
        for (var j = 0; j < n2; j++) {
          var st2 = 0.44 + (j / Math.max(1, n2)) * 0.28;
          var k2 = easeOutCubic(subProgress(p, st2, st2 + 0.18));
          bottomTrack.refs[j].style.opacity = String(k2.toFixed(3));
          bottomTrack.refs[j].style.transform = 'translateY(' + ((1 - k2) * 14).toFixed(1) + 'px) scale(' + (0.9 + 0.1 * k2).toFixed(3) + ')';
        }
      }
      if (resRow) {
        var kr = easeOutCubic(subProgress(p, afterBlocksRaw ? 0.66 : 0.48, 0.82));
        resRow.style.opacity = String(kr.toFixed(3));
        resRow.style.transform = 'translateY(' + ((1 - kr) * 10).toFixed(1) + 'px)';
      }
      if (ruleBar) {
        var kRule = easeOutCubic(subProgress(p, 0.72, 0.88));
        ruleBar.style.opacity = String(kRule.toFixed(3));
      }
    }

    setProgress(0.9);
    if (ctx.fit) ctx.fit();
    return { setProgress: setProgress };
  }

  // =========================================================================
  // 3. LangViz.dialogueStage — Native 2-Role Conversational Stage
  // =========================================================================
  function dialogueStage(target, rawOpts) {
    var opts = rawOpts || {};
    var ctx = createHostRoot(target, opts);
    if (!ctx) return { setProgress: function () {} };
    var root = ctx.root, tv = ctx.tv;

    var turns = opts.turns || opts.lines || opts.messages || opts.dialogue || [];
    if (!Array.isArray(turns) || !turns.length) {
      if (rawOpts && Object.keys(rawOpts).length > 0) root.setAttribute('data-vendor-fallback-demo', '1');
      turns = [
        { side: 'left', speaker: 'Staff', text: 'Hi! Ready to order?', phonetic: '/haɪ ˈred.i tuː ˈɔːr.dər/', meaning: 'Xin chào! Bạn sẵn sàng gọi món chưa?' },
        { side: 'right', speaker: 'Guest', text: 'Could I have an iced latte, please?', phonetic: '/kʊd aɪ hæv ən aɪst ˈlɑː.teɪ pliːz/', highlight: 'Could I have', meaning: 'Cho tôi một ly latte đá nhé?' },
      ];
    }

    if (opts.scene || opts.context || opts.badge) {
      var eye = document.createElement('div');
      eye.className = 'lv-eyebrow';
      eye.style.justifyContent = 'center';
      eye.innerHTML = '<span class="lv-pill" style="background:' + tv.soft + ';border-color:' + tv.border + ';color:' + tv.inkSub + '">💬 ' + escHtml(opts.scene || opts.context || opts.badge) + '</span>';
      root.appendChild(eye);
    }

    var list = document.createElement('div');
    list.className = 'lv-dlg-list';
    var rowRefs = [];

    turns.slice(0, 5).forEach(function (t, idx) {
      var item = typeof t === 'string' ? { text: t } : (t || {});
      var isRight = item.side === 'right' || item.side === 'B' || (item.side === undefined && idx % 2 === 1);
      var roleCol = isRight ? tv.roles.object : tv.roles.subject;

      var row = document.createElement('div');
      row.className = 'lv-dlg-row ' + (isRight ? 'lv-right' : 'lv-left');

      var av = document.createElement('div');
      av.className = 'lv-avatar';
      av.style.setProperty('--av-bg', roleCol.bg);
      av.style.setProperty('--av-bd', roleCol.bd);
      av.style.setProperty('--av-ink', roleCol.ink);
      var spk = String(item.speaker || (isRight ? 'B' : 'A'));
      av.textContent = String(item.avatar || spk.slice(0, 2).toUpperCase());
      row.appendChild(av);

      var bb = document.createElement('div');
      bb.className = 'lv-bubble';
      bb.style.setProperty('--bb-bg', isRight ? roleCol.bg : tv.card);
      bb.style.setProperty('--bb-bd', isRight ? roleCol.bd : tv.border);
      bb.style.setProperty('--bb-spk', roleCol.ink);

      var spEl = document.createElement('div');
      spEl.className = 'lv-speaker';
      spEl.textContent = spk;
      bb.appendChild(spEl);

      var nat = document.createElement('div');
      nat.className = 'lv-dlg-native';
      var rawTxt = String(item.text || item.native || item.line || '');
      var hl = String(item.highlight || item.keyword || '');
      if (hl && rawTxt.indexOf(hl) !== -1) {
        var hp = rawTxt.indexOf(hl);
        nat.innerHTML = escHtml(rawTxt.slice(0, hp)) + '<span class="lv-kw">' + escHtml(hl) + '</span>' + escHtml(rawTxt.slice(hp + hl.length));
      } else {
        nat.textContent = rawTxt;
      }
      bb.appendChild(nat);

      if (item.phonetic || item.ipa || item.pinyin || item.furigana || item.romaji) {
        var ph = document.createElement('div');
        ph.className = 'lv-dlg-phonetic';
        ph.textContent = String(item.phonetic || item.ipa || item.pinyin || item.furigana || item.romaji);
        bb.appendChild(ph);
      }

      if (item.meaning || item.vi || item.translation) {
        var vi = document.createElement('div');
        vi.className = 'lv-dlg-vi';
        vi.textContent = String(item.meaning || item.vi || item.translation);
        bb.appendChild(vi);
      }

      row.appendChild(bb);
      list.appendChild(row);
      rowRefs.push({ el: row, isRight: isRight });
    });

    root.appendChild(list);

    var tipBar = null;
    if (opts.tip || opts.note) {
      tipBar = document.createElement('div');
      tipBar.className = 'lv-rule-bar';
      tipBar.innerHTML = '<span style="color:' + tv.accent + ';font-weight:900">★</span><span>' + escHtml(opts.tip || opts.note) + '</span>';
      root.appendChild(tipBar);
    }

    function setProgress(rawP) {
      var p = clamp01(rawP);
      var n = rowRefs.length;
      for (var i = 0; i < n; i++) {
        var start = 0.04 + (i / Math.max(1, n)) * 0.56;
        var k = easeOutCubic(subProgress(p, start, start + 0.22));
        var dir = rowRefs[i].isRight ? 18 : -18;
        rowRefs[i].el.style.opacity = String(k.toFixed(3));
        rowRefs[i].el.style.transform = 'translateX(' + ((1 - k) * dir).toFixed(1) + 'px)';
      }
      if (tipBar) {
        var kt = easeOutCubic(subProgress(p, 0.66, 0.84));
        tipBar.style.opacity = String(kt.toFixed(3));
      }
    }

    setProgress(0.9);
    if (ctx.fit) ctx.fit();
    return { setProgress: setProgress };
  }

  // =========================================================================
  // 4. LangViz.jpPitchSkyline — OJAD/NHK Japanese Binary High-Low Pitch Accent
  // =========================================================================
  function jpPitchSkyline(target, rawOpts) {
    var opts = rawOpts || {};
    var ctx = createHostRoot(target, opts);
    if (!ctx) return { setProgress: function () {} };
    var root = ctx.root, tv = ctx.tv, compact = ctx.compact;

    // Accept either opts.items = [{ word, moras, pitch, meaning, pattern }] OR single { word, moras, pitch, compare }
    var items = [];
    if (Array.isArray(opts.items) && opts.items.length) {
      items = opts.items.slice(0, 2);
    } else {
      items.push({
        word: opts.word || opts.kanji || '橋',
        moras: opts.moras || opts.syllables || ['は', 'し', 'が'],
        pitch: opts.pitch || opts.levels || [0, 1, 0],
        pattern: opts.pattern || 'Odaka / Nakadaka',
        meaning: opts.meaning || opts.vi || '',
        particleIndex: opts.particleIndex,
      });
      if (opts.compare && typeof opts.compare === 'object') {
        items.push(opts.compare);
      }
    }

    var pitchGrid = document.createElement('div');
    var sideBySide = !compact && items.length >= 2;
    pitchGrid.style.cssText = sideBySide
      ? 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;width:100%;'
      : 'display:flex;flex-direction:column;gap:12px;width:100%;';

    var cardRefs = [];
    items.forEach(function (it, itemIdx) {
      var moras = Array.isArray(it.moras) && it.moras.length ? it.moras : String(it.reading || 'はしが').split('');
      var levels = [];
      if (typeof it.pitch === 'string') {
        for (var c = 0; c < it.pitch.length; c++) levels.push(/[hH1↑]/.test(it.pitch[c]) ? 1 : 0);
      } else if (Array.isArray(it.pitch)) {
        levels = it.pitch.map(function (v) { return Number(v) > 0 || v === 'H' || v === 'h' ? 1 : 0; });
      }
      while (levels.length < moras.length) levels.push(levels.length === 0 ? 0 : 1);

      var card = document.createElement('div');
      card.className = 'lv-card';
      if (sideBySide) card.style.padding = '14px 16px';

      var head = document.createElement('div');
      head.className = 'lv-eyebrow';
      head.style.justifyContent = 'space-between';
      head.innerHTML =
        '<span style="font-size:' + (sideBySide ? '15px' : '16px') + ';font-weight:900;color:' + tv.ink + ';text-transform:none;letter-spacing:0">' +
        escHtml(it.word || '') + (it.meaning ? ' <span style="font-weight:600;color:' + tv.inkSub + '">— ' + escHtml(it.meaning) + '</span>' : '') + '</span>' +
        (it.pattern ? '<span class="lv-pill" style="background:' + tv.roles.particle.bg + ';border-color:' + tv.roles.particle.bd + ';color:' + tv.roles.particle.ink + '">' + escHtml(it.pattern) + '</span>' : '');
      card.appendChild(head);

      var vbW = (compact || sideBySide) ? 340 : 540;
      var vbH = 122;
      var svg = svgEl('svg', { viewBox: '0 0 ' + vbW + ' ' + vbH, style: 'width:100%;height:auto;display:block;overflow:visible;' });

      var n = moras.length;
      var padX = (compact || sideBySide) ? 46 : 66;
      var stepX = n > 1 ? (vbW - padX * 2) / (n - 1) : 0;
      var yHigh = 28;
      var yLow = 78;

      // Subtle High / Low guide rails
      svg.appendChild(svgEl('line', { x1: 24, y1: yHigh, x2: vbW - 16, y2: yHigh, stroke: tv.border, 'stroke-dasharray': '4 4', 'stroke-width': 1.2 }));
      svg.appendChild(svgEl('line', { x1: 24, y1: yLow, x2: vbW - 16, y2: yLow, stroke: tv.border, 'stroke-dasharray': '4 4', 'stroke-width': 1.2 }));
      svg.appendChild(svgEl('text', { x: 8, y: yHigh + 4, fill: tv.muted, 'font-size': 11, 'font-weight': 800 }, 'H'));
      svg.appendChild(svgEl('text', { x: 8, y: yLow + 4, fill: tv.muted, 'font-size': 11, 'font-weight': 800 }, 'L'));

      var pts = [];
      for (var i = 0; i < n; i++) {
        var cx = n === 1 ? vbW / 2 : padX + i * stepX;
        var cy = levels[i] ? yHigh : yLow;
        pts.push({ x: cx, y: cy, high: Boolean(levels[i]), mora: moras[i], isParticle: it.particleIndex === i || (i === n - 1 && /^(が|は|を|に)$/.test(String(moras[i]))) });
      }

      // Draw connecting skyline polyline
      var dParts = [];
      for (var j = 0; j < pts.length; j++) {
        dParts.push((j === 0 ? 'M' : 'L') + pts[j].x.toFixed(1) + ' ' + pts[j].y.toFixed(1));
      }
      var lineColor = itemIdx === 0 ? tv.roles.subject.bd : tv.roles.verb.bd;
      var skyPath = svgEl('path', {
        d: dParts.join(' '),
        fill: 'none',
        stroke: lineColor,
        'stroke-width': 3.5,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      });
      svg.appendChild(skyPath);

      // Highlight accent kernel drop (H -> L transition)
      var dropMarks = [];
      for (var k = 0; k < pts.length - 1; k++) {
        if (pts[k].high && !pts[k + 1].high) {
          var mx = (pts[k].x + pts[k + 1].x) * 0.5;
          var my = (pts[k].y + pts[k + 1].y) * 0.5;
          var dg = svgEl('g', { opacity: 0 });
          dg.appendChild(svgEl('circle', { cx: mx, cy: my, r: 10, fill: tv.badBg, stroke: tv.badBd, 'stroke-width': 1.8 }));
          dg.appendChild(svgEl('text', { x: mx, y: my + 4.5, 'text-anchor': 'middle', fill: tv.badInk, 'font-size': 13, 'font-weight': 900 }, '↓'));
          svg.appendChild(dg);
          dropMarks.push(dg);
        }
      }

      // Mora nodes & labels
      var nodeEls = [];
      pts.forEach(function (pt) {
        var g = svgEl('g', { opacity: 0 });
        var fillCol = pt.isParticle ? tv.card : (pt.high ? lineColor : tv.soft);
        var strokeCol = pt.isParticle ? tv.muted : lineColor;
        g.appendChild(svgEl('circle', {
          cx: pt.x, cy: pt.y, r: pt.isParticle ? 10 : 12,
          fill: fillCol, stroke: strokeCol, 'stroke-width': 2.5,
          'stroke-dasharray': pt.isParticle ? '3 2' : 'none',
        }));
        g.appendChild(svgEl('text', {
          x: pt.x, y: 116, 'text-anchor': 'middle',
          fill: pt.isParticle ? tv.muted : tv.ink,
          'font-size': compact ? 17 : 20, 'font-weight': pt.isParticle ? 600 : 800,
        }, pt.mora));
        svg.appendChild(g);
        nodeEls.push(g);
      });

      card.appendChild(svg);
      pitchGrid.appendChild(card);

      var totalLen = 200;
      try { totalLen = skyPath.getTotalLength() || 200; } catch (_) {}
      skyPath.setAttribute('stroke-dasharray', String(totalLen.toFixed(1)));
      cardRefs.push({ card: card, skyPath: skyPath, totalLen: totalLen, nodeEls: nodeEls, dropMarks: dropMarks });
    });
    root.appendChild(pitchGrid);

    var noteBar = null;
    if (opts.note || opts.rule) {
      noteBar = document.createElement('div');
      noteBar.className = 'lv-rule-bar';
      noteBar.innerHTML = '<span style="color:' + tv.accent + ';font-weight:900">♪</span><span>' + escHtml(opts.note || opts.rule) + '</span>';
      root.appendChild(noteBar);
    }

    function setProgress(rawP) {
      var p = clamp01(rawP);
      cardRefs.forEach(function (cr, idx) {
        var base = idx * 0.34;
        var kCard = easeOutCubic(subProgress(p, base, base + 0.16));
        cr.card.style.opacity = String(kCard.toFixed(3));
        var kLine = easeInOutCubic(subProgress(p, base + 0.08, base + 0.42));
        cr.skyPath.setAttribute('stroke-dashoffset', (cr.totalLen * (1 - kLine)).toFixed(1));
        cr.nodeEls.forEach(function (ne, ni) {
          var st = base + 0.06 + (ni / Math.max(1, cr.nodeEls.length)) * 0.28;
          ne.setAttribute('opacity', easeOutCubic(subProgress(p, st, st + 0.14)).toFixed(3));
        });
        var kDrop = easeOutCubic(subProgress(p, base + 0.32, base + 0.48));
        cr.dropMarks.forEach(function (dm) { dm.setAttribute('opacity', kDrop.toFixed(3)); });
      });
      if (noteBar) noteBar.style.opacity = String(easeOutCubic(subProgress(p, 0.68, 0.86)).toFixed(3));
    }

    setProgress(0.9);
    if (ctx.fit) ctx.fit();
    return { setProgress: setProgress };
  }

  // =========================================================================
  // 5. LangViz.radicalBreakdown — X-Ray Kanji / Hanzi Component Decomposition
  // =========================================================================
  function radicalBreakdown(target, rawOpts) {
    var opts = rawOpts || {};
    var ctx = createHostRoot(target, opts);
    if (!ctx) return { setProgress: function () {} };
    var root = ctx.root, tv = ctx.tv;

    var parts = opts.parts || opts.radicals || opts.components || [
      { glyph: '亻', name: 'Nhân (Người)', role: 'Bộ nghĩa', tone: 'subject' },
      { glyph: '動', name: 'Động (Chuyển động)', role: 'Bộ ý · âm', tone: 'connector' },
    ];

    var card = document.createElement('div');
    card.className = 'lv-card';

    var grid = document.createElement('div');
    grid.className = 'lv-rad-grid';

    var hero = document.createElement('div');
    hero.className = 'lv-rad-hero';
    hero.innerHTML =
      '<div class="lv-rad-glyph">' + escHtml(opts.char || opts.kanji || opts.hanzi || '働') + '</div>' +
      (opts.reading || opts.pinyin ? '<div style="font-size:14px;font-weight:700;color:' + tv.accent + ';margin-top:4px">' + escHtml(opts.reading || opts.pinyin) + '</div>' : '') +
      (opts.meaning || opts.vi ? '<div style="font-size:14.5px;font-weight:800;color:' + tv.ink + ';margin-top:2px">' + escHtml(opts.meaning || opts.vi) + '</div>' : '');
    grid.appendChild(hero);

    var eq = document.createElement('div');
    eq.style.cssText = 'font-size:26px;font-weight:900;color:' + tv.accent + ';text-align:center;';
    eq.textContent = '=';
    grid.appendChild(eq);

    var partsWrap = document.createElement('div');
    partsWrap.className = 'lv-rad-parts';
    var partEls = [];
    parts.forEach(function (pt, idx) {
      var pObj = typeof pt === 'string' ? { glyph: pt } : (pt || {});
      var rc = pickRoleStyle(pObj.tone || (idx === 0 ? 'subject' : idx === 1 ? 'connector' : 'object'), tv);
      var pe = document.createElement('div');
      pe.className = 'lv-rad-part';
      pe.style.setProperty('--blk-bg', rc.bg);
      pe.style.setProperty('--blk-bd', rc.bd);
      pe.style.setProperty('--blk-ink', rc.ink);
      pe.innerHTML =
        (pObj.role ? '<div class="lv-block-role">' + escHtml(pObj.role) + '</div>' : '') +
        '<div class="lv-rad-part-g">' + escHtml(pObj.glyph || pObj.char || '') + '</div>' +
        '<div style="font-size:14px;font-weight:800;color:' + tv.ink + '">' + escHtml(pObj.name || pObj.meaning || '') + '</div>' +
        (pObj.sub ? '<div style="font-size:12px;color:' + tv.inkSub + '">' + escHtml(pObj.sub) + '</div>' : '');
      partsWrap.appendChild(pe);
      partEls.push(pe);
    });
    grid.appendChild(partsWrap);
    card.appendChild(grid);
    root.appendChild(card);

    var mnBar = null;
    if (opts.mnemonic || opts.note || opts.story) {
      mnBar = document.createElement('div');
      mnBar.className = 'lv-rule-bar';
      mnBar.innerHTML = '<span style="color:' + tv.accent + ';font-weight:900">💡</span><span>' + escHtml(opts.mnemonic || opts.note || opts.story) + '</span>';
      root.appendChild(mnBar);
    }

    function setProgress(rawP) {
      var p = clamp01(rawP);
      var kH = easeOutCubic(subProgress(p, 0.0, 0.24));
      hero.style.opacity = String(kH.toFixed(3));
      hero.style.transform = 'scale(' + (0.88 + 0.12 * kH).toFixed(3) + ')';
      eq.style.opacity = String(easeOutCubic(subProgress(p, 0.18, 0.34)).toFixed(3));
      partEls.forEach(function (pe, i) {
        var st = 0.26 + i * 0.16;
        var k = easeOutCubic(subProgress(p, st, st + 0.22));
        pe.style.opacity = String(k.toFixed(3));
        pe.style.transform = 'translateX(' + ((1 - k) * -16).toFixed(1) + 'px)';
      });
      if (mnBar) mnBar.style.opacity = String(easeOutCubic(subProgress(p, 0.62, 0.82)).toFixed(3));
    }

    setProgress(0.9);
    if (ctx.fit) ctx.fit();
    return { setProgress: setProgress };
  }

  // =========================================================================
  // 6. LangViz.tenseTimeline — BBC Learning English Past <- NOW -> Future
  // =========================================================================
  function tenseTimeline(target, rawOpts) {
    var opts = rawOpts || {};
    var ctx = createHostRoot(target, opts);
    if (!ctx) return { setProgress: function () {} };
    var root = ctx.root, tv = ctx.tv, compact = ctx.compact;

    var hasExplicitTenses = Array.isArray(opts.tenses) && opts.tenses.length > 0;
    if (!hasExplicitTenses && !opts.sentence && !opts.label && rawOpts && Object.keys(rawOpts).length > 0) {
      root.setAttribute('data-vendor-fallback-demo', '1');
    }
    var tenses = hasExplicitTenses
      ? opts.tenses.slice(0, 3)
      : [{
          label: opts.label || 'Present Perfect',
          type: opts.type || 'bridge',
          start: opts.start !== undefined ? opts.start : 0.22,
          end: opts.end !== undefined ? opts.end : 0.52,
          sentence: opts.sentence || 'She has worked here since 2021.',
          highlight: opts.highlight || 'has worked',
          meaning: opts.meaning || 'Bắt đầu trong quá khứ và kéo dài tới hiện tại.',
          tone: opts.tone || 'object',
        }];

    var card = document.createElement('div');
    card.className = 'lv-card';

    var vbW = compact ? 360 : 620;
    var rowH = tenses.length >= 3 ? 48 : 56;
    var vbH = 48 + tenses.length * rowH;
    var svgStyle = compact
      ? 'width:100%;height:auto;display:block;'
      : 'width:100%;max-height:178px;height:auto;display:block;margin:0 auto;';
    var svg = svgEl('svg', { viewBox: '0 0 ' + vbW + ' ' + vbH, 'data-vendor-viz': 'LangViz', style: svgStyle });

    var padL = 24, padR = vbW - 24;
    var axisW = padR - padL;
    var nowX = padL + axisW * 0.54;

    // Main Past <- NOW -> Future header axis (generous top padding so text/stroke NEVER clip at y=0)
    svg.appendChild(svgEl('line', { x1: padL, y1: 30, x2: padR, y2: 30, stroke: tv.border, 'stroke-width': 2 }));
    // Draw the vertical NOW reference line in clean per-track segments that skip the text label strip
    // so long tense labels (e.g. "Simple Past · Black Sunday") NEVER get sliced by a vertical line!
    svg.appendChild(svgEl('line', { x1: nowX, y1: 24, x2: nowX, y2: 35, stroke: tv.accent, 'stroke-width': 2 }));
    svg.appendChild(svgEl('text', { x: padL, y: 18, fill: tv.muted, 'font-size': compact ? 10.5 : 11, 'font-weight': 800 }, 'PAST (Quá khứ)'));
    svg.appendChild(svgEl('text', { x: nowX, y: 16, 'text-anchor': 'middle', fill: tv.accent, 'font-size': compact ? 11 : 11.5, 'font-weight': 900 }, 'NOW'));
    svg.appendChild(svgEl('text', { x: padR, y: 18, 'text-anchor': 'end', fill: tv.muted, 'font-size': compact ? 10.5 : 11, 'font-weight': 800 }, 'FUTURE (Tương lai)'));

    var barRefs = [];
    tenses.forEach(function (ts, idx) {
      var rc = pickRoleStyle(ts.tone || (idx === 0 ? 'subject' : idx === 1 ? 'object' : 'connector'), tv);
      var y = 66 + idx * rowH;
      var sPos = Math.max(0.05, Math.min(0.92, Number(ts.start) || 0.2));
      var ePos = Math.max(sPos + 0.04, Math.min(0.95, Number(ts.end) || (sPos + 0.25)));
      var x1 = padL + axisW * sPos;
      var x2 = padL + axisW * ePos;

      // Vertical NOW tick ONLY inside this track band (strictly below the label strip y-26..y-10!)
      svg.appendChild(svgEl('line', { x1: nowX, y1: y - 9, x2: nowX, y2: y + 11, stroke: tv.accent, 'stroke-width': 2, 'stroke-dasharray': '4 3', opacity: 0.78 }));
      svg.appendChild(svgEl('line', { x1: padL, y1: y, x2: padR, y2: y, stroke: tv.border, 'stroke-width': 1.2 }));
      var lblStr = String(ts.label || '');
      var lblFont = compact ? 11 : 12.5;
      var estW = Math.min(axisW, Math.max(72, lblStr.length * (lblFont * 0.58) + 14));
      // Clean opaque pill halo behind tense label so it stays crisp and readable at any length
      svg.appendChild(svgEl('rect', { x: padL - 4, y: y - 26, width: estW, height: 15, rx: 4, fill: tv.card }));
      svg.appendChild(svgEl('text', { x: padL, y: y - 14.5, fill: rc.ink, 'font-size': lblFont, 'font-weight': 800 }, lblStr));

      var kind = String(ts.type || 'span').toLowerCase();
      var g = svgEl('g', {});
      var barRect = null;
      if (kind === 'point') {
        g.appendChild(svgEl('circle', { cx: x1, cy: y, r: 9, fill: rc.bd, stroke: tv.card, 'stroke-width': 2.5 }));
      } else if (kind === 'repeat') {
        for (var r = 0; r < 5; r++) {
          var rx = x1 + ((x2 - x1) * r) / 4;
          g.appendChild(svgEl('circle', { cx: rx, cy: y, r: 6.5, fill: rc.bd }));
        }
      } else {
        barRect = svgEl('rect', { x: x1, y: y - 7, width: Math.max(14, x2 - x1), height: 14, rx: 7, fill: rc.bd, opacity: 0.9 });
        g.appendChild(barRect);
        g.appendChild(svgEl('circle', { cx: x1, cy: y, r: 6, fill: tv.card, stroke: rc.bd, 'stroke-width': 2.5 }));
        g.appendChild(svgEl('circle', { cx: x2, cy: y, r: 6, fill: rc.bd }));
      }
      svg.appendChild(g);
      barRefs.push({ g: g, barRect: barRect, fullW: Math.max(14, x2 - x1), ts: ts, rc: rc });
    });
    card.appendChild(svg);

    // Example sentence cards right under the axis (side-by-side grid when 2-3 tenses on landscape so zero vertical overflow!)
    var exWrap = document.createElement('div');
    var useMultiCol = !compact && tenses.length >= 2;
    exWrap.style.cssText = useMultiCol
      ? 'display:grid;grid-template-columns:repeat(' + tenses.length + ',minmax(0,1fr));gap:10px;margin-top:8px;'
      : 'display:flex;flex-direction:column;gap:8px;margin-top:10px;';
    var exEls = [];
    tenses.forEach(function (ts, idx) {
      var rc = pickRoleStyle(ts.tone || (idx === 0 ? 'subject' : idx === 1 ? 'object' : 'connector'), tv);
      var ex = document.createElement('div');
      ex.style.cssText = 'padding:' + (useMultiCol ? '9px 11px' : '10px 14px') + ';border-radius:12px;border:1.5px solid ' + rc.bd + ';background:' + rc.bg + ';display:flex;flex-direction:column;gap:3px;';
      var rawS = String(ts.sentence || '');
      var hl = String(ts.highlight || '');
      var sHtml = (hl && rawS.indexOf(hl) !== -1)
        ? escHtml(rawS.slice(0, rawS.indexOf(hl))) + '<span style="padding:1px 7px;border-radius:6px;background:' + rc.bd + ';color:' + (ctx.dark ? '#0B1120' : '#FFFFFF') + ';font-weight:900">' + escHtml(hl) + '</span>' + escHtml(rawS.slice(rawS.indexOf(hl) + hl.length))
        : escHtml(rawS);
      ex.innerHTML =
        '<div style="font-size:' + (compact ? '15px' : (useMultiCol && tenses.length >= 3 ? '14.5px' : '16.5px')) + ';font-weight:800;color:' + tv.ink + ';line-height:1.35">' + sHtml + '</div>' +
        (ts.meaning ? '<div style="font-size:12.5px;color:' + tv.inkSub + ';font-weight:600;line-height:1.3">' + escHtml(ts.meaning) + '</div>' : '');
      exWrap.appendChild(ex);
      exEls.push(ex);
    });
    card.appendChild(exWrap);
    root.appendChild(card);
    if (ctx.fit) ctx.fit();

    function setProgress(rawP) {
      var p = clamp01(rawP);
      barRefs.forEach(function (br, i) {
        var st = 0.08 + i * 0.22;
        var k = easeOutCubic(subProgress(p, st, st + 0.28));
        br.g.setAttribute('opacity', k.toFixed(3));
        if (br.barRect) br.barRect.setAttribute('width', Math.max(8, br.fullW * k).toFixed(1));
        if (exEls[i]) {
          var ke = easeOutCubic(subProgress(p, st + 0.14, st + 0.34));
          exEls[i].style.opacity = String(ke.toFixed(3));
          exEls[i].style.transform = 'translateY(' + ((1 - ke) * 8).toFixed(1) + 'px)';
        }
      });
    }

    setProgress(0.9);
    if (ctx.fit) ctx.fit();
    return { setProgress: setProgress };
  }

  // =========================================================================
  // 7. LangViz.conjugationBoard — Subject–Verb Conjugation Board (Be/Have/Do & Irregulars)
  // =========================================================================
  function conjugationBoard(target, rawOpts) {
    var opts = rawOpts || {};
    var ctx = createHostRoot(target, opts);
    if (!ctx) return { setProgress: function () {} };
    var root = ctx.root, tv = ctx.tv;

    // Support opts.rows / opts.forms / opts.items / opts.verbs / opts.entries AND grouped irregular-verb opts.groups!
    var rawRows = opts.rows || opts.forms || opts.items || opts.verbs || opts.entries || null;
    var rows = null;
    if (Array.isArray(rawRows) && rawRows.length) {
      rows = rawRows.map(function (r) {
        if (typeof r === 'string') return { subject: r, form: '' };
        var it = r || {};
        if (!it.subject && (it.base || it.present || it.infinitive)) {
          return {
            subject: String(it.base || it.present || it.infinitive || ''),
            form: String(it.past || it.form || it.verb || ''),
            example: String(it.example || it.participle || ''),
            note: String(it.note || it.group || ''),
            tone: it.tone,
          };
        }
        return it;
      });
    } else if (Array.isArray(opts.groups) && opts.groups.length) {
      rows = opts.groups.slice(0, 5).map(function (g, gi) {
        var grp = g || {};
        var gItems = Array.isArray(grp.items || grp.verbs || grp.examples) ? (grp.items || grp.verbs || grp.examples) : [];
        var pairs = gItems.map(function (x) {
          if (typeof x === 'string') return x;
          var o = x || {};
          var left = o.base || o.present || o.subject || o.v1 || '';
          var right = o.past || o.form || o.v2 || '';
          var third = o.participle || o.v3 || '';
          if (left && right && third) return left + ' → ' + right + ' → ' + third;
          if (left && right) return left + ' → ' + right;
          return String(left || right || o.text || '');
        }).filter(Boolean);
        var leadForm = pairs.slice(0, 1).join(' · ');
        var restExamples = pairs.slice(1).join(' · ');
        return {
          subject: String(grp.label || grp.title || grp.name || ('Nhóm ' + (gi + 1))),
          form: leadForm || String(grp.pattern || grp.form || ''),
          example: restExamples || String(grp.example || grp.summary || ''),
          note: String(grp.note || grp.rule || (pairs.length ? (pairs.length + ' động từ') : '')),
          tone: grp.tone || (gi === 0 ? 'object' : gi === 1 ? 'subject' : gi === 2 ? 'connector' : 'verb'),
        };
      });
    }
    if (!rows || !rows.length) {
      if (rawOpts && Object.keys(rawOpts).length > 0) root.setAttribute('data-vendor-fallback-demo', '1');
      rows = [
        { subject: 'I', form: 'am', example: 'I am ready for the meeting.', note: 'Ngôi thứ nhất số ít', tone: 'subject' },
        { subject: 'You / We / They', form: 'are', example: 'They are in the conference room.', note: 'Ngôi 2 & Số nhiều', tone: 'object' },
        { subject: 'He / She / It', form: 'is', example: 'She is the project manager.', note: 'Ngôi thứ ba số ít', tone: 'verb' },
      ];
    }

    var card = document.createElement('div');
    card.className = 'lv-card';

    if (opts.verb || opts.title || opts.badge) {
      var eye = document.createElement('div');
      eye.className = 'lv-eyebrow';
      eye.innerHTML =
        '<span class="lv-pill" style="background:' + tv.roles.verb.bg + ';border-color:' + tv.roles.verb.bd + ';color:' + tv.roles.verb.ink + '">' +
        escHtml(opts.badge || opts.verb || opts.title) + '</span>' +
        (opts.tense ? '<span class="lv-pill" style="background:' + tv.soft + ';border-color:' + tv.border + ';color:' + tv.inkSub + '">' + escHtml(opts.tense) + '</span>' : '');
      card.appendChild(eye);
    }

    var list = document.createElement('div');
    list.className = 'lv-conj-list';
    var rowEls = [];
    rows.slice(0, 5).forEach(function (r, idx) {
      var item = typeof r === 'string' ? { subject: r, form: '' } : (r || {});
      var rc = pickRoleStyle(item.tone || (idx === 0 ? 'subject' : idx === 1 ? 'object' : idx === 2 ? 'verb' : 'connector'), tv);
      var el = document.createElement('div');
      el.className = 'lv-conj-row';
      el.style.setProperty('--blk-bg', rc.bg);
      el.style.setProperty('--blk-bd', rc.bd);
      el.style.setProperty('--conj-form-ink', ctx.dark ? '#0B1120' : '#FFFFFF');

      var subj = document.createElement('div');
      subj.className = 'lv-conj-subj';
      subj.innerHTML = escHtml(item.subject || '') + (item.note ? '<div class="lv-conj-note">' + escHtml(item.note) + '</div>' : '');
      el.appendChild(subj);

      var arr = document.createElement('div');
      arr.style.cssText = 'font-weight:900;color:' + rc.ink + ';font-size:16px;text-align:center;';
      arr.textContent = '→';
      el.appendChild(arr);

      var form = document.createElement('div');
      form.className = 'lv-conj-form';
      form.textContent = String(item.form || item.verb || '');
      el.appendChild(form);

      var ex = document.createElement('div');
      ex.className = 'lv-conj-ex';
      var rawEx = String(item.example || '');
      var formNeedle = String(item.highlight || item.form || '');
      if (formNeedle && rawEx) {
        var re = new RegExp('(\\b' + formNeedle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b)', 'i');
        var m = rawEx.match(re);
        if (m && m.index !== undefined) {
          ex.innerHTML = escHtml(rawEx.slice(0, m.index)) + '<span style="color:' + rc.ink + ';text-decoration:underline;text-underline-offset:3px;font-weight:900">' + escHtml(m[1]) + '</span>' + escHtml(rawEx.slice(m.index + m[1].length));
        } else {
          ex.textContent = rawEx;
        }
      } else {
        ex.textContent = rawEx;
      }
      el.appendChild(ex);

      list.appendChild(el);
      rowEls.push(el);
    });
    card.appendChild(list);
    root.appendChild(card);

    var ruleBar = null;
    if (opts.rule || opts.note) {
      ruleBar = document.createElement('div');
      ruleBar.className = 'lv-rule-bar';
      ruleBar.innerHTML = '<span style="color:' + tv.accent + ';font-weight:900">★</span><span>' + escHtml(opts.rule || opts.note) + '</span>';
      root.appendChild(ruleBar);
    }

    function setProgress(rawP) {
      var p = clamp01(rawP);
      var n = rowEls.length;
      for (var i = 0; i < n; i++) {
        var st = 0.04 + (i / Math.max(1, n)) * 0.56;
        var k = easeOutCubic(subProgress(p, st, st + 0.22));
        rowEls[i].style.opacity = String(k.toFixed(3));
        rowEls[i].style.transform = 'translateX(' + ((1 - k) * -14).toFixed(1) + 'px)';
      }
      if (ruleBar) ruleBar.style.opacity = String(easeOutCubic(subProgress(p, 0.66, 0.86)).toFixed(3));
    }

    setProgress(0.9);
    if (ctx.fit) ctx.fit();
    return { setProgress: setProgress };
  }

  global.LangViz = {
    sentenceSurgery: sentenceSurgery,
    legoSentence: legoSentence,
    dialogueStage: dialogueStage,
    jpPitchSkyline: jpPitchSkyline,
    radicalBreakdown: radicalBreakdown,
    tenseTimeline: tenseTimeline,
    conjugationBoard: conjugationBoard,
  };
})(typeof window !== 'undefined' ? window : globalThis);
