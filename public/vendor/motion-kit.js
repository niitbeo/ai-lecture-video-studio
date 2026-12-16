/**
 * MotionKit v1.0 — Offline HyperFrames-Grade Animation & Live Simulation Primitives
 *
 * 100% deterministic, zero external CDN, synced strictly to GSAP timelines & `window.__seek(p)`.
 * Gives every H5 lecture scene cinema-grade motion primitives beyond flat `opacity: 0 -> 1` fades:
 *  - `MotionKit.eases`          : role-based studio easing curves (`arrive`, `snap`, `camera`, `exit`, `sweep`)
 *  - `MotionKit.kineticHeadline`: HyperFrames `word-blur` / `clip-rise` / `ink-sweep` display headlines
 *  - `MotionKit.cameraFocus`    : smooth pan + punch-in zoom onto any HTML/SVG element + auto pull-back
 *  - `MotionKit.codeWalkthrough`: syntax-highlighted SQL/Python/JS code stepper with live line spotlight & watch values
 *  - `MotionKit.tableSim`       : live database/data table row INSERT / SCAN / COMMIT / ROLLBACK ejector
 *  - `MotionKit.packetFlow`     : glowing labeled data packets riding along any SVG `<path>`
 *  - `MotionKit.clipReveal`     : clean directional clip-path wipe (`left`, `right`, `up`, `circle`)
 */
(function (global) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var _packetRegistry = [];
  var _timelineRegistry = [];
  var _styleInjected = false;

  function registerTimeline(tl) {
    if (tl && typeof tl.progress === 'function' && _timelineRegistry.indexOf(tl) === -1) {
      _timelineRegistry.push(tl);
    }
  }

  var EASES = {
    arrive: 'expo.out',
    snap: 'back.out(1.35)',
    camera: 'power2.inOut',
    exit: 'power3.in',
    sweep: 'power4.out',
  };

  var TONES = {
    blue: { accent: '#38BDF8', soft: 'rgba(56,189,248,0.14)', border: 'rgba(56,189,248,0.45)', ink: '#7DD3FC' },
    cyan: { accent: '#22D3EE', soft: 'rgba(34,211,238,0.14)', border: 'rgba(34,211,238,0.45)', ink: '#67E8F9' },
    green: { accent: '#34D399', soft: 'rgba(16,185,129,0.15)', border: 'rgba(52,211,153,0.48)', ink: '#6EE7B7' },
    amber: { accent: '#FBBF24', soft: 'rgba(245,158,11,0.15)', border: 'rgba(251,191,36,0.48)', ink: '#FDE68A' },
    red: { accent: '#F87171', soft: 'rgba(239,68,68,0.16)', border: 'rgba(248,113,113,0.52)', ink: '#FCA5A5' },
    purple: { accent: '#A78BFA', soft: 'rgba(139,92,246,0.15)', border: 'rgba(167,139,250,0.48)', ink: '#DDD6FE' },
  };

  function getTone(tone) {
    return TONES[tone] || TONES.blue;
  }

  function isLightMode() {
    try {
      var bg = window.getComputedStyle(document.body).backgroundColor || '';
      var m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      if (m) {
        var lum = (Number(m[1]) * 299 + Number(m[2]) * 587 + Number(m[3]) * 114) / 1000;
        return lum > 155;
      }
    } catch (_) {}
    return false;
  }

  function ensureBaseCss() {
    if (_styleInjected || typeof document === 'undefined') return;
    _styleInjected = true;
    var st = document.createElement('style');
    st.id = 'motion-kit-base-css';
    st.textContent = [
      '.mk-word{display:inline-block;will-change:opacity,filter,transform;}',
      '.mk-word:not(:last-child),.mk-word-gap{margin-right:0.27em;}',
      '.mk-code-win{border-radius:12px;overflow:hidden;border:1px solid rgba(148,163,184,0.22);background:#0F172A;color:#E2E8F0;font-family:"Fira Code",Consolas,Monaco,monospace;display:flex;flex-direction:column;}',
      '.mk-code-hdr{display:flex;align-items:center;justify-content:space-between;padding:7px 12px;background:#1E293B;border-bottom:1px solid rgba(148,163,184,0.18);font-size:11px;font-weight:700;color:#94A3B8;}',
      '.mk-code-dots{display:inline-flex;gap:5px;align-items:center;margin-right:8px;}',
      '.mk-code-dots i{display:inline-block;width:8px;height:8px;border-radius:50%;}',
      '.mk-code-body{padding:8px 0;font-size:12px;line-height:1.52;}',
      '.mk-code-line{display:flex;align-items:baseline;padding:1.5px 12px;border-left:3px solid transparent;transition:background 0.15s;}',
      '.mk-code-ln{width:24px;flex:0 0 24px;color:#64748B;font-size:10.5px;user-select:none;text-align:right;margin-right:10px;}',
      '.mk-code-txt{white-space:pre;overflow-x:hidden;text-overflow:ellipsis;flex:1;min-width:0;}',
      '.mk-kw{color:#F472B6;font-weight:700;}.mk-fn{color:#38BDF8;}.mk-str{color:#34D399;}.mk-num{color:#FBBF24;}.mk-cm{color:#64748B;font-style:italic;}',
      '.mk-code-watch{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:7px 12px;background:rgba(15,23,42,0.92);border-top:1px solid rgba(148,163,184,0.18);font-size:11px;min-height:32px;}',
      '.mk-watch-badge{padding:2px 8px;border-radius:5px;font-weight:700;font-family:Inter,sans-serif;font-size:11px;}',
      '.mk-watch-var{padding:2px 7px;border-radius:4px;background:rgba(56,189,248,0.12);border:1px solid rgba(56,189,248,0.28);color:#7DD3FC;font-size:10.5px;}',
      '.mk-tbl-wrap{border-radius:12px;overflow:hidden;border:1px solid rgba(148,163,184,0.22);background:#0F172A;color:#F8FAFC;font-family:Inter,-apple-system,sans-serif;}',
      '.mk-tbl-hdr{display:flex;align-items:center;justify-content:space-between;padding:8px 12px;background:#1E293B;border-bottom:1px solid rgba(148,163,184,0.18);font-size:12px;font-weight:800;}',
      '.mk-tbl{width:100%;border-collapse:collapse;font-size:11px;table-layout:auto;}',
      '.mk-tbl th{text-align:left;padding:6px 8px;font-size:9.5px;text-transform:uppercase;letter-spacing:0.05em;color:#94A3B8;border-bottom:1px solid rgba(148,163,184,0.16);white-space:normal;overflow-wrap:break-word;word-break:normal;}',
      '.mk-tbl td{padding:6px 8px;border-bottom:1px solid rgba(148,163,184,0.1);font-family:"Fira Code",Consolas,monospace;font-size:10.5px;white-space:normal;overflow-wrap:break-word;word-break:normal;line-height:1.35;}',
      '.mk-tbl td:last-child,.mk-tbl th:last-child{white-space:nowrap;text-align:right;}',
      '.mk-tbl-row{position:relative;transform-origin:left center;}',
      '.mk-tbl-badge{display:inline-block;padding:1.5px 7px;border-radius:999px;font-size:9.5px;font-weight:800;font-family:Inter,sans-serif;letter-spacing:0.04em;white-space:nowrap;word-break:keep-all;}',
      '.mk-tbl-status{padding:7px 12px;font-size:11.5px;font-weight:700;border-top:1px solid rgba(148,163,184,0.14);min-height:31px;display:flex;align-items:center;gap:6px;}',
      '@media (max-aspect-ratio:1/1){.mk-grid-2,.sim-grid,.h5-body{grid-template-columns:1fr !important;flex-direction:column !important;}.mk-code-hdr{font-size:12.5px !important;padding:8px 12px !important;}.mk-code-body{font-size:14px !important;line-height:1.5 !important;}.mk-code-ln{font-size:12px !important;}.mk-code-txt{white-space:pre-wrap !important;word-break:break-word !important;overflow-x:visible !important;font-size:14px !important;}.mk-code-watch{font-size:12.5px !important;gap:6px !important;}.mk-watch-badge,.mk-watch-var{font-size:12px !important;}.mk-tbl-hdr{font-size:14px !important;padding:9px 12px !important;}.mk-tbl th{font-size:12px !important;padding:7px 8px !important;white-space:nowrap !important;word-break:normal !important;}.mk-tbl td{font-size:13.5px !important;padding:8px 8px !important;white-space:normal !important;overflow-wrap:break-word !important;word-break:normal !important;}.mk-tbl td:last-child{white-space:nowrap !important;}.mk-tbl-badge{font-size:11px !important;padding:2px 8px !important;white-space:nowrap !important;word-break:keep-all !important;}.mk-tbl-status{font-size:13px !important;}}',
    ].join('');
    document.head.appendChild(st);
  }

  function resolveEl(elOrSelector) {
    if (!elOrSelector) return null;
    if (typeof elOrSelector === 'string') return document.querySelector(elOrSelector);
    return elOrSelector;
  }

  function escHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function highlightCodeLine(line) {
    var escaped = escHtml(line);
    if (/^\s*(--|#|\/\/)/.test(line)) {
      return '<span class="mk-cm">' + escaped + '</span>';
    }
    // Single-pass tokenizer so emitted `<span class="...">` attributes can NEVER be re-matched by keywords like `class`!
    return escaped.replace(
      /(&#39;[^&#]*&#39;|'[^']*'|"[^"]*")|\b(CREATE|ALTER|DROP|TRIGGER|ON|AFTER|INSTEAD|OF|INSERT|UPDATE|DELETE|AS|BEGIN|END|IF|ELSE|SELECT|FROM|WHERE|SET|DECLARE|RETURN|ROLLBACK|COMMIT|TRANSACTION|RAISERROR|EXISTS|JOIN|AND|OR|NOT|IN|VALUES|INTO|TABLE|VIEW|PROCEDURE|EXEC|DEF|CLASS|IMPORT|ASYNC|AWAIT|CONST|LET|FUNCTION|FOR|WHILE)\b|\b(inserted|deleted|count|sum|avg|min|max|len|print|console)\b|\b(\d+(?:\.\d+)?)\b/gi,
      function (match, strTok, kwTok, fnTok, numTok) {
        if (strTok) return '<span class="mk-str">' + strTok + '</span>';
        if (kwTok) return '<span class="mk-kw">' + kwTok + '</span>';
        if (fnTok) return '<span class="mk-fn">' + fnTok + '</span>';
        if (numTok) return '<span class="mk-num">' + numTok + '</span>';
        return match;
      }
    );
  }

  /**
   * Snappy Kinetic Headline Entrance:
   * ALWAYS completes within ~0.14s of timeline time (~0.9s wall-clock) BEFORE body diagrams/cards arrive,
   * regardless of how many words a Vietnamese title has (uses `stagger: { amount }` cap!).
   * Modes: 'word-blur' | 'clip-rise' | 'ink-sweep'
   */
  function kineticHeadline(tl, selector, opts) {
    ensureBaseCss();
    registerTimeline(tl);
    opts = opts || {};
    var el = resolveEl(selector);
    if (!el || !global.gsap) return;
    var mode = opts.mode || 'word-blur';
    var at = opts.at !== undefined ? Math.min(0.04, opts.at) : 0;
    // Ensure inline child tags like `Hoàn<span>Chỉnh</span>` or `tâm:<span>Proactive</span>` don't glue words together
    var rawHtml = el.innerHTML || '';
    var normalizedText = rawHtml
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/([;!?])(?=[A-Za-zÀ-ỹ0-9])/g, '$1 ')
      .replace(/([:,])(?=[A-Za-zÀ-ỹ])/g, '$1 ')
      .replace(/(^|[^0-9])([:,])(?=[0-9])/g, '$1$2 ')
      .replace(/([^\s>])(<(?:span|strong|em|b|i|mark)\b[^>]*>)/gi, '$1 $2')
      .replace(/<\/(?:span|strong|em|b|i|mark)>(?=[^\s<.,;:!?)])/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"');
    var text = normalizedText.replace(/\s+/g, ' ').trim();
    if (!text) return;
    var words = text.split(/\s+/);
    // Use explicit CSS margin-right (0.27em) on every word except the last (zero reliance on fragile whitespace text nodes between inline-block spans!)
    el.innerHTML = words
      .map(function (w, idx) {
        var isNotLast = idx < words.length - 1;
        var gapCls = isNotLast ? ' mk-word-gap' : '';
        var gapStyle = isNotLast ? ' style="margin-right:0.27em;"' : '';
        return '<span class="mk-word' + gapCls + '"' + gapStyle + '>' + escHtml(w) + '</span>';
      })
      .join('');
    var wordEls = el.querySelectorAll('.mk-word');
    // Cap total duration + stagger spread so even 12-word titles snap crisp BEFORE body content arrives!
    var dur = Math.min(0.11, opts.duration || 0.095);
    var staggerAmt = Math.min(0.055, Math.max(0.018, words.length * 0.006));
    if (mode === 'clip-rise') {
      global.gsap.set(wordEls, { clipPath: 'inset(100% 0% 0% 0%)', y: 5, opacity: 0.1 });
      tl.to(wordEls, { clipPath: 'inset(0% 0% 0% 0%)', y: 0, opacity: 1, duration: dur, stagger: { amount: staggerAmt }, ease: EASES.arrive }, at);
    } else if (mode === 'ink-sweep') {
      var origColor = window.getComputedStyle(el).color || '#F8FAFC';
      global.gsap.set(wordEls, { opacity: 0.35 });
      tl.to(wordEls, { opacity: 1, color: origColor, duration: dur, stagger: { amount: staggerAmt }, ease: 'power2.out' }, at);
    } else {
      global.gsap.set(wordEls, { opacity: 0.15, filter: 'blur(3px)' });
      tl.to(wordEls, { opacity: 1, filter: 'blur(0px)', duration: dur, stagger: { amount: staggerAmt }, ease: 'power3.out' }, at);
    }
  }

  /**
   * Steady Focus Highlight (replaces dizzying whole-slide zoom by default!).
   * Keeps diagrams rock-steady at 1.0x while cleanly dimming non-focused siblings and spotlighting `targetSelector`.
   * Only zooms if caller explicitly passes `{ allowZoom: true }`.
   */
  function cameraFocus(tl, stageSelector, targetSelector, opts) {
    opts = opts || {};
    var stage = resolveEl(stageSelector);
    var target = resolveEl(targetSelector);
    if (!stage || !target || !global.gsap) return;
    var at = opts.at !== undefined ? opts.at : 0.45;
    var dur = opts.duration || 0.36;
    var hold = opts.hold !== undefined ? opts.hold : 0.48;
    var sr = stage.getBoundingClientRect();
    var tr = target.getBoundingClientRect();
    if (sr.width < 40 || tr.width < 10) return;

    var dimEls = opts.dimSelector
      ? Array.prototype.slice.call(document.querySelectorAll(opts.dimSelector)).filter(function (el) {
          return el !== target && !el.contains(target) && !target.contains(el);
        })
      : [];

    if (opts.allowZoom === true) {
      var scale = opts.scale || 1.16;
      var stageCx = sr.left + sr.width / 2;
      var stageCy = sr.top + sr.height / 2;
      var targetCx = tr.left + tr.width / 2;
      var targetCy = tr.top + tr.height / 2;
      var damp = opts.panStrength !== undefined ? opts.panStrength : 0.55;
      var tx = (stageCx - targetCx) * scale * damp;
      var ty = (stageCy - targetCy) * scale * damp;
      var maxPanX = sr.width * (scale - 1) * 0.45;
      var maxPanY = sr.height * (scale - 1) * 0.45;
      tx = Math.max(-maxPanX, Math.min(maxPanX, tx));
      ty = Math.max(-maxPanY, Math.min(maxPanY, ty));
      stage.style.transformOrigin = '50% 50%';
      tl.to(stage, { scale: scale, x: tx, y: ty, duration: dur, ease: EASES.camera }, at);
    }

    if (dimEls.length) {
      tl.to(dimEls, { opacity: opts.dimOpacity !== undefined ? opts.dimOpacity : 0.58, duration: dur * 0.75, ease: 'power2.out' }, at);
    }
    if (opts.pullBack !== false) {
      var backAt = at + dur + hold;
      if (opts.allowZoom === true) {
        tl.to(stage, { scale: 1, x: 0, y: 0, duration: dur, ease: EASES.camera }, backAt);
      }
      if (dimEls.length) {
        tl.to(dimEls, { opacity: 1, duration: dur * 0.75, ease: 'power2.out' }, backAt);
      }
    }
  }

  /**
   * Directional clip-path reveal (fast, non-destructive entrance so live simulation containers are 100% unclipped before p = 0.22!).
   */
  function clipReveal(tl, selector, opts) {
    opts = opts || {};
    if (!global.gsap) return;
    var dir = opts.direction || 'left';
    var at = opts.at !== undefined ? opts.at : 0.02;
    var dur = opts.duration !== undefined ? Math.min(0.24, opts.duration) : 0.18;
    var fromClip = dir === 'right'
      ? 'inset(0% 0% 0% 24%)'
      : dir === 'up'
        ? 'inset(24% 0% 0% 0%)'
        : dir === 'down'
          ? 'inset(0% 0% 24% 0%)'
          : dir === 'circle'
            ? 'circle(32% at 50% 50%)'
            : 'inset(0% 24% 0% 0%)';
    var toClip = dir === 'circle' ? 'circle(85% at 50% 50%)' : 'inset(0% 0% 0% 0%)';
    global.gsap.set(selector, { clipPath: fromClip, opacity: 0.35 });
    tl.to(selector, { clipPath: toClip, opacity: 1, duration: dur, stagger: opts.stagger || 0.04, ease: EASES.sweep }, at);
  }

  /**
   * Live Syntax-Highlighted Code Execution Walkthrough!
   * Dims inactive lines, glides a glowing accent spotlight onto active lines, and updates live variable watch pills.
   */
  function codeWalkthrough(tl, containerSelector, opts) {
    ensureBaseCss();
    opts = opts || {};
    var host = resolveEl(containerSelector);
    if (!host || !global.gsap) return null;
    var lines = Array.isArray(opts.lines) ? opts.lines : String(opts.code || '').split('\n');
    var steps = Array.isArray(opts.steps) ? opts.steps : [];
    var light = isLightMode();

    var linesHtml = lines.map(function (ln, idx) {
      return '<div class="mk-code-line" data-ln="' + (idx + 1) + '"><span class="mk-code-ln">' + (idx + 1) + '</span><span class="mk-code-txt">' + highlightCodeLine(ln) + '</span></div>';
    }).join('');

    host.innerHTML = [
      '<div class="mk-code-win" style="' + (light ? 'background:#0F172A;' : '') + '">',
      '  <div class="mk-code-hdr">',
      '    <div><span class="mk-code-dots"><i style="background:#EF4444"></i><i style="background:#F59E0B"></i><i style="background:#10B981"></i></span><span>' + escHtml(opts.filename || 'query.sql') + '</span></div>',
      '    <span style="color:#38BDF8;font-size:10px;">' + escHtml(opts.lang || 'T-SQL') + '</span>',
      '  </div>',
      '  <div class="mk-code-body">' + linesHtml + '</div>',
      '  <div class="mk-code-watch"><span class="mk-watch-badge" style="background:rgba(56,189,248,0.16);color:#7DD3FC;">' + escHtml(opts.initialLabel || 'Sẵn sàng thực thi') + '</span></div>',
      '</div>',
    ].join('');

    var lineEls = Array.prototype.slice.call(host.querySelectorAll('.mk-code-line'));
    var watchEl = host.querySelector('.mk-code-watch');

    function applyStepState(stepIndex) {
      if (stepIndex < 0 || !steps[stepIndex]) {
        lineEls.forEach(function (el) {
          el.style.opacity = '1';
          el.style.background = 'transparent';
          el.style.borderLeftColor = 'transparent';
        });
        if (watchEl) {
          watchEl.innerHTML = '<span class="mk-watch-badge" style="background:rgba(56,189,248,0.16);color:#7DD3FC;">' + escHtml(opts.initialLabel || 'Sẵn sàng thực thi') + '</span>';
        }
        return;
      }
      var st = steps[stepIndex];
      var pal = getTone(st.tone || 'cyan');
      var activeSet = {};
      (st.lines || []).forEach(function (n) { activeSet[Number(n)] = true; });
      lineEls.forEach(function (el) {
        var ln = Number(el.getAttribute('data-ln'));
        if (activeSet[ln]) {
          el.style.opacity = '1';
          el.style.background = pal.soft;
          el.style.borderLeftColor = pal.accent;
        } else {
          el.style.opacity = '0.38';
          el.style.background = 'transparent';
          el.style.borderLeftColor = 'transparent';
        }
      });
      if (watchEl) {
        var parts = ['<span class="mk-watch-badge" style="background:' + pal.soft + ';color:' + pal.ink + ';border:1px solid ' + pal.border + ';">' + escHtml(st.label || 'Bước ' + (stepIndex + 1)) + '</span>'];
        if (st.vars && typeof st.vars === 'object') {
          Object.keys(st.vars).forEach(function (k) {
            parts.push('<span class="mk-watch-var">' + escHtml(k) + ' = <strong>' + escHtml(st.vars[k]) + '</strong></span>');
          });
        }
        watchEl.innerHTML = parts.join('');
      }
    }

    // Scrub-safe timeline tracker via tweened numeric proxy!
    var stateProxy = { step: -1 };
    global.gsap.set(host, { opacity: 0, y: 10 });
    tl.to(host, { opacity: 1, y: 0, duration: 0.34, ease: EASES.arrive }, opts.at !== undefined ? opts.at : 0.05);
    steps.forEach(function (st, idx) {
      var stepAt = st.at !== undefined ? st.at : (0.28 + idx * 0.36);
      tl.to(stateProxy, {
        step: idx,
        duration: 0.01,
        onUpdate: function () { applyStepState(Math.round(stateProxy.step)); },
        onComplete: function () { applyStepState(idx); },
        onReverseComplete: function () { applyStepState(idx - 1); },
      }, stepAt);
    });

    return { applyStep: applyStepState };
  }

  /**
   * Live Database / Data Table Row Mutation Simulator (INSERT / SCAN / COMMIT / ROLLBACK)!
   * Physically slides new rows in, sweeps a condition scanner across the row, and either locks green (COMMIT)
   * or flashes red & ejects/strikes the invalid row (ROLLBACK).
   */
  function tableSim(tl, containerSelector, opts) {
    ensureBaseCss();
    opts = opts || {};
    var host = resolveEl(containerSelector);
    if (!host || !global.gsap) return null;
    var cols = opts.columns || [];
    var initialRows = opts.rows || [];
    var ops = opts.ops || [];
    var pal = getTone(opts.tone || 'blue');

    var thHtml = cols.map(function (c) { return '<th>' + escHtml(c) + '</th>'; }).join('') + '<th style="width:76px;text-align:right;">Trạng thái</th>';
    var bodyRows = initialRows.map(function (r, ri) {
      return '<tr class="mk-tbl-row" data-row="' + ri + '">' +
        r.map(function (cell) { return '<td>' + escHtml(cell) + '</td>'; }).join('') +
        '<td style="text-align:right;"><span class="mk-tbl-badge" style="background:rgba(148,163,184,0.16);color:#94A3B8;">Gốc</span></td></tr>';
    });

    // Pre-mount inserted rows hidden so scrubbing forward & backward is 100% deterministic!
    var insertMap = {};
    ops.forEach(function (op, oi) {
      if (op.type === 'insert' && Array.isArray(op.values)) {
        var rIdx = initialRows.length + oi;
        insertMap[oi] = rIdx;
        var bPal = getTone(op.tone || 'amber');
        bodyRows.push(
          '<tr class="mk-tbl-row mk-tbl-new" data-row="' + rIdx + '" data-op="' + oi + '" style="opacity:0;background:' + bPal.soft + ';">' +
          op.values.map(function (cell) { return '<td style="color:' + bPal.ink + ';font-weight:700;">' + escHtml(cell) + '</td>'; }).join('') +
          '<td style="text-align:right;"><span class="mk-tbl-badge mk-badge-cell" style="background:' + bPal.soft + ';color:' + bPal.ink + ';border:1px solid ' + bPal.border + ';">' + escHtml(op.badge || 'INSERT') + '</span></td></tr>'
        );
      }
    });

    host.innerHTML = [
      '<div class="mk-tbl-wrap" style="border-color:' + pal.border + ';">',
      '  <div class="mk-tbl-hdr"><span style="color:' + pal.ink + ';">' + escHtml(opts.title || 'Table') + '</span><span style="font-size:10px;color:#94A3B8;">' + escHtml(opts.subtitle || 'LIVE TABLE') + '</span></div>',
      '  <table class="mk-tbl"><thead><tr>' + thHtml + '</tr></thead><tbody>' + bodyRows.join('') + '</tbody></table>',
      '  <div class="mk-tbl-status" style="color:#94A3B8;">' + escHtml(opts.initialStatus || 'Trạng thái ban đầu') + '</div>',
      '</div>',
    ].join('');

    var statusEl = host.querySelector('.mk-tbl-status');
    var lastInsertedRow = host.querySelector('.mk-tbl-new');

    function setStatus(text, tone) {
      if (!statusEl) return;
      var tp = getTone(tone || 'blue');
      statusEl.style.color = tp.ink;
      statusEl.style.background = tp.soft;
      statusEl.textContent = text;
    }

    global.gsap.set(host, { opacity: 0, y: 10 });
    tl.to(host, { opacity: 1, y: 0, duration: 0.32, ease: EASES.arrive }, opts.at !== undefined ? opts.at : 0.08);

    ops.forEach(function (op, oi) {
      var opAt = op.at !== undefined ? op.at : (0.35 + oi * 0.42);
      if (op.type === 'insert') {
        var rowEl = host.querySelector('tr[data-op="' + oi + '"]');
        if (rowEl) {
          lastInsertedRow = rowEl;
          global.gsap.set(rowEl, { opacity: 0, x: -24 });
          tl.to(rowEl, {
            opacity: 1,
            x: 0,
            duration: 0.36,
            ease: EASES.arrive,
            onStart: function () { setStatus(op.message || 'Đang chèn dòng mới vào bảng...', op.tone || 'amber'); },
            onReverseComplete: function () {
              if (statusEl) { statusEl.style.background = 'transparent'; statusEl.style.color = '#94A3B8'; statusEl.textContent = opts.initialStatus || 'Trạng thái ban đầu'; }
            },
          }, opAt);
        }
      } else if (op.type === 'rollback') {
        var rbRow = op.rowIndex !== undefined ? host.querySelector('tr[data-row="' + op.rowIndex + '"]') : lastInsertedRow;
        if (rbRow) {
          var badgeCell = rbRow.querySelector('.mk-badge-cell');
          tl.to(rbRow, {
            backgroundColor: 'rgba(239,68,68,0.22)',
            x: 6,
            duration: 0.14,
            ease: 'power2.inOut',
            onStart: function () {
              setStatus(op.message || 'Vi phạm ràng buộc → ROLLBACK TRANSACTION', 'red');
              if (badgeCell) {
                badgeCell.textContent = 'ROLLBACK';
                badgeCell.style.color = '#FCA5A5';
                badgeCell.style.borderColor = 'rgba(248,113,113,0.6)';
              }
            },
            onReverseComplete: function () {
              if (badgeCell) { badgeCell.textContent = 'INSERT'; badgeCell.style.color = '#FDE68A'; }
            },
          }, opAt)
            .to(rbRow, { x: 0, opacity: 0.48, textDecoration: 'line-through', duration: 0.24, ease: EASES.exit }, opAt + 0.14);
        }
      } else if (op.type === 'commit') {
        var cmRow = op.rowIndex !== undefined ? host.querySelector('tr[data-row="' + op.rowIndex + '"]') : lastInsertedRow;
        if (cmRow) {
          var cBadge = cmRow.querySelector('.mk-badge-cell');
          tl.to(cmRow, {
            backgroundColor: 'rgba(16,185,129,0.18)',
            duration: 0.28,
            ease: 'power2.out',
            onStart: function () {
              setStatus(op.message || 'Hợp lệ → COMMIT thành công', 'green');
              if (cBadge) {
                cBadge.textContent = op.badge || 'COMMIT';
                cBadge.style.color = '#6EE7B7';
                cBadge.style.borderColor = 'rgba(52,211,153,0.6)';
              }
            },
          }, opAt);
        }
      }
    });

    return { setStatus: setStatus };
  }

  /**
   * Registers deterministic glowing data packets riding along any SVG `<path>`.
   * Call `MotionKit.sync(progress)` inside `window.__seek(p)`.
   */
  function packetFlow(svgOrSelector, pathSelector, opts) {
    opts = opts || {};
    var svg = resolveEl(svgOrSelector);
    if (!svg) return;
    var paths = svg.querySelectorAll(pathSelector);
    var pal = getTone(opts.tone || 'cyan');
    Array.prototype.forEach.call(paths, function (pEl, idx) {
      if (!pEl || typeof pEl.getTotalLength !== 'function' || !pEl.parentNode) return;
      var len = pEl.getTotalLength();
      // Skip short connector stubs (< 56 SVG units) so glowing beads NEVER crowd or sit on top of arrowheads!
      if (!Number.isFinite(len) || len < 56) return;
      var ownStroke = (pEl.getAttribute('stroke') || '').trim();
      var dotFill =
        opts.color ||
        (ownStroke && ownStroke !== 'none' && !/^url\(/i.test(ownStroke) ? ownStroke : pal.accent);
      var orb = document.createElementNS(SVG_NS, 'circle');
      orb.setAttribute('r', String(opts.radius || 3.2));
      orb.setAttribute('fill', dotFill);
      orb.setAttribute('stroke', '#0B1120');
      orb.setAttribute('stroke-width', '1.1');
      orb.setAttribute('opacity', '0');
      orb.setAttribute('pointer-events', 'none');
      orb.setAttribute('data-mk-packet-orb', '1');
      pEl.__alvPacketOrb = orb;
      pEl.parentNode.insertBefore(orb, pEl.nextSibling);
      _packetRegistry.push({
        svg: svg,
        path: pEl,
        orb: orb,
        len: len,
        startP: opts.startP !== undefined ? opts.startP : (0.38 + (idx % 3) * 0.06),
        speed: opts.speed || 1.7,
        textBoxes: null,
      });
    });
  }

  var _choreoRegistry = [];

  /**
   * Bridge for `MotionKit.choreograph(stageOrCues, cues?)`:
   * Delegates seamlessly to `MetaphorViz.choreograph` when loaded, or runs a built-in
   * deterministic highlight/spotlight choreographer synced via `setProgress(p)` and `MotionKit.sync(p)`.
   */
  function choreograph(stageOrCues, maybeCues, opts) {
    if (global.MetaphorViz && typeof global.MetaphorViz.choreograph === 'function') {
      var delegated = global.MetaphorViz.choreograph(stageOrCues, maybeCues, opts);
      if (delegated && typeof delegated.setProgress === 'function') {
        _choreoRegistry.push(delegated.setProgress);
      }
      return delegated;
    }
    var cues = Array.isArray(stageOrCues) ? stageOrCues : Array.isArray(maybeCues) ? maybeCues : [];
    var scope = Array.isArray(stageOrCues) ? document : (resolveEl(stageOrCues) || document);
    function setProgress(progress) {
      var p = Math.max(0, Math.min(1, Number(progress) || 0));
      for (var i = 0; i < cues.length; i += 1) {
        var cue = cues[i] || {};
        var sel = cue.target || cue.selector;
        if (!sel) continue;
        var el = null;
        try {
          el = typeof sel === 'string' ? scope.querySelector(sel) || document.querySelector(sel) : sel;
        } catch (_) {}
        if (!el || !el.style) continue;
        var at = cue.at !== undefined ? Number(cue.at) : i / Math.max(1, cues.length);
        var end = cue.end !== undefined ? Number(cue.end) : Math.min(1, at + 0.25);
        var active = p >= at && p <= end;
        el.style.outline = active ? '2px solid #F59E0B' : '';
        el.style.outlineOffset = active ? '3px' : '';
      }
    }
    _choreoRegistry.push(setProgress);
    return { setProgress: setProgress, update: setProgress };
  }

  /**
   * 7. MotionKit.penMark(target, opts)
   * Hand-drawn pedagogical pen emphasis (underline / circle / box) with deterministic
   * seeded wobble (zero Math.random flicker!), synced 60fps via window.__seek(p).
   * Works on BOTH HTML elements (creates a crisp SVG overlay) and SVG elements (appends inside ownerSVGElement).
   */
  function _penWobblePath(pts, seed, amp) {
    var s = Math.abs(Math.round(seed)) || 1337;
    function rnd() {
      s = (s * 9301 + 49297) % 233280;
      return (s / 233280 - 0.5) * amp;
    }
    var segs = [];
    for (var i = 0; i < pts.length; i += 1) {
      var x = pts[i][0] + rnd();
      var y = pts[i][1] + rnd();
      segs.push((i === 0 ? 'M' : 'L') + x.toFixed(1) + ' ' + y.toFixed(1));
    }
    return segs.join(' ');
  }

  function _penBuildPoints(x, y, w, h, kind, pad) {
    var pts = [];
    if (kind === 'underline') {
      for (var i = 0; i <= 8; i += 1) {
        pts.push([x + (w * i) / 8, y + h + pad + Math.sin(i * 0.9) * 1.6]);
      }
      return pts;
    }
    if (kind === 'box') {
      return [
        [x - pad, y - pad],
        [x + w + pad, y - pad * 0.75],
        [x + w + pad * 0.8, y + h + pad],
        [x - pad * 0.8, y + h + pad * 0.75],
        [x - pad, y - pad * 0.45],
      ];
    }
    // Default: hand-drawn circle / oval loop around the target
    var cx = x + w / 2;
    var cy = y + h / 2;
    var rx = w / 2 + pad * 1.45;
    var ry = h / 2 + pad * 1.25;
    for (var j = 0; j <= 32; j += 1) {
      var a = (j / 30) * 2 * Math.PI - 0.55;
      pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
    }
    return pts;
  }

  function penMark(targetOrSelector, opts) {
    var el = typeof targetOrSelector === 'string'
      ? document.querySelector(targetOrSelector)
      : targetOrSelector;
    if (!el) return { setProgress: function () {}, update: function () {} };
    var cfg = opts || {};
    var rawKind = cfg.kind || cfg.shape || cfg.type;
    var kind = rawKind === 'circle' || rawKind === 'box' ? rawKind : 'underline';
    var startP = typeof cfg.startP === 'number' ? cfg.startP : (typeof cfg.start === 'number' ? cfg.start : 0.45);
    var endP = typeof cfg.endP === 'number' ? cfg.endP : (typeof cfg.end === 'number' ? cfg.end : Math.min(0.82, startP + 0.22));
    var color = cfg.color || 'var(--st-accent, #C2410C)';
    var strokeWidth = typeof cfg.strokeWidth === 'number' ? cfg.strokeWidth : 3.2;
    var pad = typeof cfg.pad === 'number' ? cfg.pad : (kind === 'underline' ? 4 : 7);
    var isSvgEl = Boolean(el.ownerSVGElement);
    var NS = 'http://www.w3.org/2000/svg';
    var pathEl = document.createElementNS(NS, 'path');
    pathEl.setAttribute('fill', 'none');
    pathEl.setAttribute('stroke', color);
    pathEl.setAttribute('stroke-width', String(strokeWidth));
    pathEl.setAttribute('stroke-linecap', 'round');
    pathEl.setAttribute('stroke-linejoin', 'round');
    pathEl.setAttribute('pathLength', '1');
    pathEl.setAttribute('stroke-dasharray', '1');
    pathEl.setAttribute('stroke-dashoffset', '1');
    pathEl.setAttribute('data-motionkit-penmark', kind);
    pathEl.style.pointerEvents = 'none';

    var htmlOv = null;
    var lastW = 0;
    var lastH = 0;
    function syncHtmlOverlayGeometry() {
      var w = Math.max(16, el.offsetWidth || el.getBoundingClientRect().width || 80);
      var h = Math.max(12, el.offsetHeight || el.getBoundingClientRect().height || 24);
      if (htmlOv && Math.abs(w - lastW) < 1 && Math.abs(h - lastH) < 1) return;
      lastW = w;
      lastH = h;
      var margin = Math.ceil(pad * 2 + strokeWidth + 6);
      if (!htmlOv) {
        var cs = window.getComputedStyle(el);
        if (cs.position === 'static') el.style.position = 'relative';
        htmlOv = document.createElementNS(NS, 'svg');
        htmlOv.style.position = 'absolute';
        htmlOv.style.maxWidth = 'none';
        htmlOv.style.maxHeight = 'none';
        htmlOv.style.overflow = 'visible';
        htmlOv.style.pointerEvents = 'none';
        htmlOv.style.zIndex = '6';
        htmlOv.appendChild(pathEl);
        el.appendChild(htmlOv);
      }
      htmlOv.setAttribute('viewBox', -margin + ' ' + -margin + ' ' + (w + margin * 2) + ' ' + (h + margin * 2));
      htmlOv.style.left = -margin + 'px';
      htmlOv.style.top = -margin + 'px';
      htmlOv.style.width = (w + margin * 2) + 'px';
      htmlOv.style.height = (h + margin * 2) + 'px';
      var htmlPts = _penBuildPoints(0, 0, w, h, kind, pad);
      pathEl.setAttribute('d', _penWobblePath(htmlPts, w * 7 + h * 11 + 19, kind === 'underline' ? 1.8 : 3.0));
    }

    if (isSvgEl) {
      var svgRoot = el.ownerSVGElement;
      var bb = el.getBBox ? el.getBBox() : { x: 0, y: 0, width: 80, height: 24 };
      var svgPts = _penBuildPoints(bb.x, bb.y, bb.width, bb.height, kind, pad);
      pathEl.setAttribute('d', _penWobblePath(svgPts, bb.x * 7 + bb.y * 13 + 31, kind === 'underline' ? 1.8 : 3.2));
      (el.parentNode || svgRoot).appendChild(pathEl);
    } else {
      syncHtmlOverlayGeometry();
    }

    function setProgress(progress) {
      if (!isSvgEl) syncHtmlOverlayGeometry();
      var p = Math.max(0, Math.min(1, Number(progress) || 0));
      var span = Math.max(0.02, endP - startP);
      var local = Math.max(0, Math.min(1, (p - startP) / span));
      // Smooth cubic ease-out for crisp pen stroke feel
      var eased = 1 - Math.pow(1 - local, 3);
      pathEl.setAttribute('stroke-dashoffset', (1 - eased).toFixed(4));
      pathEl.setAttribute('opacity', local > 0.01 ? '1' : '0');
    }
    _choreoRegistry.push(setProgress);
    setProgress(0);
    return { setProgress: setProgress, update: setProgress, path: pathEl };
  }

  function sync(progress) {
    var p = Math.max(0, Math.min(1, Number(progress) || 0));
    for (var tli = 0; tli < _timelineRegistry.length; tli += 1) {
      try {
        var rtl = _timelineRegistry[tli];
        if (p > 0.02 && rtl.progress() === 0) {
          rtl.progress(Math.min(1, p / 0.78));
        }
      } catch (_) {}
    }
    for (var ci = 0; ci < _choreoRegistry.length; ci += 1) {
      try {
        _choreoRegistry[ci](p);
      } catch (_) {}
    }
    for (var i = 0; i < _packetRegistry.length; i += 1) {
      var item = _packetRegistry[i];
      if (p < item.startP || p > 0.99) {
        item.orb.setAttribute('opacity', '0');
        continue;
      }
      try {
        // Wait until strokeDashoffset arrow AND its parent group are 100% drawn & visible (never hidden!) before streaming packet beads!
        var cs = window.getComputedStyle(item.path);
        var curOff = Math.abs(parseFloat(cs.strokeDashoffset || '0') || 0);
        var curOp = parseFloat(cs.opacity || '1');
        var parentCs = item.path.parentNode && item.path.parentNode.nodeType === 1 ? window.getComputedStyle(item.path.parentNode) : null;
        var parentOp = parentCs ? parseFloat(parentCs.opacity || '1') : 1;
        var isHidden =
          cs.visibility === 'hidden' ||
          cs.display === 'none' ||
          item.path.style.visibility === 'hidden' ||
          (parentCs && (parentCs.visibility === 'hidden' || parentCs.display === 'none'));
        var isStaticDashed = Boolean(item.path.getAttribute('stroke-dasharray')) && curOff === 0 && p < 0.58;
        if (isHidden || curOff > 0.8 || curOp < 0.85 || parentOp < 0.85 || isStaticDashed) {
          item.orb.setAttribute('opacity', '0');
          continue;
        }
        // Keep bead strictly along the clean shaft [5px .. len - 15px] so it NEVER touches the arrowhead!
        var minDist = 5;
        var maxDist = Math.max(minDist + 4, item.len - 15);
        var frac = ((p - item.startP) * item.speed) % 1;
        var pt = item.path.getPointAtLength(minDist + frac * (maxDist - minDist));
        // Never draw a glowing packet orb on top of an SVG <text> label along the connector!
        if (!item.textBoxes && item.svg) {
          item.textBoxes = [];
          var tEls = item.svg.querySelectorAll('text');
          for (var ti = 0; ti < tEls.length; ti += 1) {
            try {
              var tb = tEls[ti].getBBox();
              if (tb && tb.width > 4 && tb.height > 4) {
                item.textBoxes.push({ x1: tb.x - 5, y1: tb.y - 5, x2: tb.x + tb.width + 5, y2: tb.y + tb.height + 5 });
              }
            } catch (_) {}
          }
        }
        var overText = false;
        if (item.textBoxes) {
          for (var bi = 0; bi < item.textBoxes.length; bi += 1) {
            var bx = item.textBoxes[bi];
            if (pt.x >= bx.x1 && pt.x <= bx.x2 && pt.y >= bx.y1 && pt.y <= bx.y2) {
              overText = true;
              break;
            }
          }
        }
        item.orb.setAttribute('cx', pt.x.toFixed(1));
        item.orb.setAttribute('cy', pt.y.toFixed(1));
        var fade = overText ? 0 : Math.min(1, frac * 6, (1 - frac) * 6);
        item.orb.setAttribute('opacity', (fade * 0.92).toFixed(2));
      } catch (_) {}
    }
  }

  global.MotionKit = {
    version: '1.1.0',
    eases: EASES,
    kineticHeadline: kineticHeadline,
    cameraFocus: cameraFocus,
    clipReveal: clipReveal,
    codeWalkthrough: codeWalkthrough,
    tableSim: tableSim,
    packetFlow: packetFlow,
    penMark: penMark,
    choreograph: choreograph,
    sync: sync,
  };
})(typeof window !== 'undefined' ? window : globalThis);
