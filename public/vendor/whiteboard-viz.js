/* AI Lecture Video Studio — Offline Whiteboard Marker Explainer Engine (WhiteboardViz v3)
 * Distilled from lemo-opuscar/styles/whiteboard/demo/engine/wb.js + Felo Whiteboard:
 *   - Authentic Hand-Speed Easing: u - sin(2πu)/(2π) * 0.8 (slow start, brisk middle, gentle land)
 *   - 4-stroke dry-erase box framing with organic bow & corner overshoot (not sterile uniform SVG)
 *   - Glossy diagonal window sheen + subtle ghost eraser marks on warm enamel board
 *   - ZERO premature `marker-end` arrowheads: the live marker pen draws both arrowhead barbs (h1, h2) itself!
 *   - Emits deterministic window.__SFX_CUES__ ('markerScratch', 'nibTap') for broadcast MP4 foley sync
 * 100% offline pure SVG, 60fps window.__seek(p) compatible, zero external CDN.
 */
(function (global) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var TAU = Math.PI * 2;
  var uidCounter = 0;

  function elOf(t) { return typeof t === 'string' ? document.querySelector(t) : t; }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function handSpeed(u) {
    var x = clamp(u, 0, 1);
    return x - (Math.sin(TAU * x) / TAU) * 0.78;
  }
  function makeEl(tag, attrs, text) {
    var el = document.createElementNS(SVG_NS, tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { el.setAttribute(k, String(attrs[k])); });
    if (text !== undefined && text !== null) el.textContent = String(text);
    return el;
  }

  function emitSfxCues(cues) {
    if (!Array.isArray(cues) || !cues.length) return;
    try {
      var list = Array.isArray(global.__SFX_CUES__) ? global.__SFX_CUES__ : [];
      cues.forEach(function (c) {
        list.push({ p: clamp(c.p, 0, 1), type: String(c.type || 'markerScratch'), pan: clamp(c.pan || 0, -0.7, 0.7) });
      });
      global.__SFX_CUES__ = list.slice(-24);
    } catch (_) {}
  }

  // Sleek dry-erase marker pen vector group whose chisel nib sits cleanly at local origin (0, 0)
  function createMarkerPen(accentColor) {
    var g = makeEl('g', { opacity: '0.96' });
    var scaled = makeEl('g', { transform: 'scale(0.76)' });
    scaled.appendChild(makeEl('ellipse', {
      cx: 26, cy: 28, rx: 16, ry: 4.5, fill: 'rgba(24,24,27,0.13)', transform: 'rotate(36 26 28)',
    }));
    var pen = makeEl('g', { transform: 'rotate(36)' });
    pen.appendChild(makeEl('circle', { cx: 0, cy: 0, r: 1.9, fill: accentColor || '#D96B43', opacity: '0.88' }));
    pen.appendChild(makeEl('polygon', { points: '0,0 8,-3.2 8,3.2', fill: '#18181B' }));
    pen.appendChild(makeEl('path', { d: 'M 8 -4 L 18 -6.5 L 18 6.5 L 8 4 Z', fill: '#3F3F46' }));
    pen.appendChild(makeEl('rect', { x: 18, y: -7.5, width: 52, height: 15, rx: 3.5, fill: '#FFFFFF', stroke: '#27272A', 'stroke-width': '1.5' }));
    pen.appendChild(makeEl('rect', { x: 25, y: -5, width: 22, height: 10, rx: 2, fill: accentColor || '#D96B43' }));
    pen.appendChild(makeEl('rect', { x: 53, y: -4.5, width: 9, height: 9, rx: 1.5, fill: '#18181B' }));
    pen.appendChild(makeEl('rect', { x: 70, y: -6.5, width: 8, height: 13, rx: 3, fill: '#18181B' }));
    scaled.appendChild(pen);
    g.appendChild(scaled);
    return g;
  }

  // Build 2 hand-drawn arrowhead barb paths at the tip of an SVG path (eliminates premature marker-end forever!)
  function createPenDrawnArrowBarbs(svg, shaftPath, color, barbLen) {
    var len = 40;
    try { len = Math.max(12, shaftPath.getTotalLength()); } catch (_) {}
    var tip = { x: 0, y: 0 };
    var prev = { x: -10, y: 0 };
    try {
      tip = shaftPath.getPointAtLength(len);
      prev = shaftPath.getPointAtLength(Math.max(0, len - 10));
    } catch (_) {
      return [];
    }
    var ang = Math.atan2(tip.y - prev.y, tip.x - prev.x);
    var hl = barbLen || 9.5;
    var x1 = tip.x + Math.cos(ang + 2.55) * hl;
    var y1 = tip.y + Math.sin(ang + 2.55) * hl;
    var x2 = tip.x + Math.cos(ang - 2.55) * hl;
    var y2 = tip.y + Math.sin(ang - 2.55) * hl;

    var barbD = 'M ' + x1.toFixed(1) + ' ' + y1.toFixed(1) + ' L ' + tip.x.toFixed(1) + ' ' + tip.y.toFixed(1) + ' L ' + x2.toFixed(1) + ' ' + y2.toFixed(1);
    var barbPath = makeEl('path', {
      d: barbD,
      fill: 'none',
      stroke: color,
      'stroke-width': '2.5',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      opacity: '0',
    });
    svg.appendChild(barbPath);
    var bLen = hl * 2;
    try { bLen = Math.max(10, barbPath.getTotalLength()); } catch (_) {}
    barbPath.setAttribute('stroke-dasharray', String(bLen));
    barbPath.setAttribute('stroke-dashoffset', String(bLen));
    return [{ path: barbPath, len: bLen, isBarb: true }];
  }

  function detectIsDark() {
    try {
      var bg = (global.getComputedStyle && document.body && global.getComputedStyle(document.body).backgroundColor) || '';
      var m = bg.match(/(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
      if (m) return (Number(m[1]) * 299 + Number(m[2]) * 587 + Number(m[3]) * 114) / 1000 < 125;
    } catch (_) {}
    return false;
  }

  // Glossy dry-erase board backdrop with diagonal window sheen & subtle ghost marks (from wb.js STYLE.md; dark-theme adaptive!)
  function createBoardSvg(vbW, vbH, title, subtitle, accent, isDark) {
    var gid = 'wb-sheen-' + (++uidCounter);
    var boardBg = isDark ? '#0F172A' : '#F8F8F4';
    var titleCol = isDark ? '#F8FAFC' : '#18181B';
    var svg = makeEl('svg', {
      viewBox: '0 0 ' + vbW + ' ' + vbH,
      width: '100%',
      height: '100%',
      preserveAspectRatio: 'xMidYMid meet',
      style: 'display:block;width:100%;height:100%;border-radius:10px;background:' + boardBg + ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });
    var defs = makeEl('defs');
    var sheenGrad = makeEl('linearGradient', { id: gid, x1: '0%', y1: '0%', x2: '100%', y2: '100%' });
    sheenGrad.appendChild(makeEl('stop', { offset: '0%', 'stop-color': '#FFFFFF', 'stop-opacity': '0' }));
    sheenGrad.appendChild(makeEl('stop', { offset: '42%', 'stop-color': '#FFFFFF', 'stop-opacity': isDark ? '0.04' : '0.52' }));
    sheenGrad.appendChild(makeEl('stop', { offset: '58%', 'stop-color': '#FFFFFF', 'stop-opacity': isDark ? '0.015' : '0.18' }));
    sheenGrad.appendChild(makeEl('stop', { offset: '100%', 'stop-color': '#FFFFFF', 'stop-opacity': '0' }));
    defs.appendChild(sheenGrad);
    svg.appendChild(defs);

    // Enamel / Slate ground
    svg.appendChild(makeEl('rect', { x: 0, y: 0, width: vbW, height: vbH, fill: boardBg }));
    // Faint ghost marks of earlier wiped lessons
    svg.appendChild(makeEl('path', { d: 'M 44 76 Q 110 72 162 78', fill: 'none', stroke: isDark ? 'rgba(148,163,184,0.06)' : 'rgba(42,92,179,0.05)', 'stroke-width': '6', 'stroke-linecap': 'round' }));
    svg.appendChild(makeEl('circle', { cx: 452, cy: 244, r: 22, fill: 'none', stroke: isDark ? 'rgba(148,163,184,0.05)' : 'rgba(24,24,27,0.04)', 'stroke-width': '3.5' }));
    svg.appendChild(makeEl('rect', { x: 332, y: 222, width: 136, height: 8, rx: 4, fill: isDark ? 'rgba(148,163,184,0.04)' : 'rgba(24,24,27,0.028)' }));
    // Diagonal glossy window sheen stripe
    svg.appendChild(makeEl('polygon', {
      points: (vbW * 0.14) + ',0 ' + (vbW * 0.44) + ',0 ' + (vbW * 0.18) + ',' + vbH + ' ' + (-vbW * 0.08) + ',' + vbH,
      fill: 'url(#' + gid + ')',
    }));

    // Top whiteboard header with hand-drawn coral underline
    svg.appendChild(makeEl('text', { x: 20, y: 24, fill: titleCol, 'font-size': '12.2', 'font-weight': '900' }, title));
    svg.appendChild(makeEl('path', {
      d: 'M 19 31 Q 112 28.2 226 31.8',
      fill: 'none', stroke: accent || '#D96B43', 'stroke-width': '2.5', 'stroke-linecap': 'round',
    }));
    if (subtitle) {
      svg.appendChild(makeEl('text', { x: vbW - 18, y: 24, 'text-anchor': 'end', fill: accent || '#D96B43', 'font-size': '9.6', 'font-weight': '800' }, subtitle));
    }
    return svg;
  }

  // 4-stroke dry-erase marker rectangle with subtle bow & corner overshoot (ported from wb.js rect())
  function buildOvershootBoxPath(b) {
    var ov = 3.2;
    return [
      'M', (b.x - ov).toFixed(1), b.y.toFixed(1),
      'Q', (b.x + b.w * 0.5).toFixed(1), (b.y - 1.6).toFixed(1), (b.x + b.w + ov).toFixed(1), b.y.toFixed(1),
      'M', (b.x + b.w).toFixed(1), (b.y - ov).toFixed(1),
      'Q', (b.x + b.w + 1.5).toFixed(1), (b.y + b.h * 0.5).toFixed(1), (b.x + b.w).toFixed(1), (b.y + b.h + ov).toFixed(1),
      'M', (b.x + b.w + ov).toFixed(1), (b.y + b.h).toFixed(1),
      'Q', (b.x + b.w * 0.5).toFixed(1), (b.y + b.h + 1.7).toFixed(1), (b.x - ov).toFixed(1), (b.y + b.h).toFixed(1),
      'M', b.x.toFixed(1), (b.y + b.h + ov).toFixed(1),
      'Q', (b.x - 1.5).toFixed(1), (b.y + b.h * 0.5).toFixed(1), b.x.toFixed(1), (b.y - ov).toFixed(1),
    ].join(' ');
  }

  function wrapMultiLines(text, maxChars, maxLines) {
    var words = String(text || '').trim().split(/\s+/).filter(Boolean);
    var lines = [];
    for (var i = 0; i < words.length; i++) {
      var w = words[i];
      if (!lines.length) {
        lines.push(w);
      } else {
        var last = lines[lines.length - 1];
        if (last.length + 1 + w.length <= maxChars) {
          lines[lines.length - 1] = last + ' ' + w;
        } else if (lines.length < maxLines) {
          lines.push(w);
        } else {
          if (last.length + 1 + w.length <= maxChars + 4) {
            lines[lines.length - 1] = last + ' ' + w;
          } else {
            var trimmed = last.replace(/[,;:(–—-\s]+$/, '');
            while ((trimmed.match(/\(/g) || []).length > (trimmed.match(/\)/g) || []).length) {
              var pIdx = trimmed.lastIndexOf('(');
              if (pIdx > 2) trimmed = trimmed.slice(0, pIdx).replace(/[,;:\s]+$/, '');
              else { trimmed = trimmed + ')'; break; }
            }
            lines[lines.length - 1] = trimmed + '…';
          }
          break;
        }
      }
    }
    return lines;
  }

  function wrapTwoLines(text, maxChars) {
    var res = wrapMultiLines(text, maxChars, 2);
    return [res[0] || '', res[1] || ''];
  }

  // ---- 1. Sequential Whiteboard Marker Step Flow (supports 2..6 steps + optional closed 4-step cycle for PDCA) ----
  function formatBadgeText(raw, idx) {
    var s = String(raw || ('0' + (idx + 1))).trim();
    if (!s) return '0' + (idx + 1);
    if (s.length <= 10) return s;
    var words = s.split(/\s+/);
    var acc = '';
    for (var i = 0; i < words.length; i++) {
      var next = acc ? acc + ' ' + words[i] : words[i];
      if (next.length <= 10) acc = next;
      else break;
    }
    return acc || s.slice(0, 9) + '…';
  }

  function resolveWbColor(raw, fallback) {
    if (!raw) return fallback || '#D96B43';
    var s = String(raw).trim();
    var low = s.toLowerCase();
    var named = {
      blue: '#1D4ED8',
      sky: '#0369A1',
      cyan: '#0E7490',
      teal: '#0F766E',
      green: '#047857',
      emerald: '#047857',
      amber: '#B45309',
      yellow: '#A16207',
      orange: '#C2410C',
      red: '#DC2626',
      rose: '#BE123C',
      pink: '#BE185D',
      purple: '#6D28D9',
      violet: '#6D28D9',
      indigo: '#4338CA',
      slate: '#334155',
      gray: '#475569',
      grey: '#475569',
    };
    if (named[low]) return named[low];
    if (low === '#0d9488' || low === '#059669' || low === '#10b981') return '#047857';
    if (low === '#d97706' || low === '#f59e0b' || low === '#ea580c') return '#B45309';
    if (low === '#0284c7' || low === '#0ea5e9') return '#0369A1';
    if (/^#[0-9a-fA-F]{3,8}$/.test(s) || /^rgba?\(/i.test(s)) return s;
    return fallback || '#D96B43';
  }

  function sketchFlow(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {}, animate: function () {} };
    var accent = resolveWbColor(opts && opts.accent, '#D96B43');
    var title = (opts && opts.title) || 'Giải thích Bảng Trắng · Từng bước';
    var subtitle = (opts && opts.subtitle !== undefined) ? opts.subtitle : 'Phác thảo Bút dạ';
    var rawSteps = (opts && Array.isArray(opts.steps) && opts.steps.length)
      ? opts.steps.slice(0, 6)
      : [
          { badge: 'P', label: 'Plan · Lập kế hoạch', note: 'Xác định chuẩn đầu ra & KPI' },
          { badge: 'D', label: 'Do · Triển khai', note: 'Giảng dạy & thí điểm học liệu' },
          { badge: 'C', label: 'Check · Kiểm tra', note: 'Đo lường kết quả học tập' },
          { badge: 'A', label: 'Act · Cải tiến', note: 'Chuẩn hóa & nâng cấp liên tục' },
        ];

    var n = rawSteps.length;
    var allStepText = title + ' ' + rawSteps.map(function (s) { return s.label || s.title || s.badge || ''; }).join(' ');
    var isLinearChain = /5\s*whys|why\s*1|nguyên nhân|truy vết|gốc rễ|lộ trình|giai đoạn/i.test(allStepText);
    var isCyclic = opts && typeof opts.cyclic === 'boolean'
      ? opts.cyclic
      : (n === 4 && !isLinearChain && /pdca|chu trình|vòng lặp|cycle|loop|khép kín/i.test(allStepText));

    var vbW = 540, vbH = 310;
    var isDark = detectIsDark();
    var cardFill = isDark ? '#1E293B' : '#FFFFFF';
    var inkStroke = isDark ? '#CBD5E1' : '#18181B';
    var inkTitle = isDark ? '#F8FAFC' : '#18181B';
    var inkBody1 = isDark ? '#E2E8F0' : '#3F3F46';
    var inkBody2 = isDark ? '#CBD5E1' : '#52525B';
    host.innerHTML = '';
    var svg = createBoardSvg(vbW, vbH, title, isCyclic ? 'Chu trình khép kín' : subtitle, accent, isDark);

    var coords = [];
    if (n <= 3) {
      var gap = 24;
      var boxW = Math.floor((vbW - 36 - gap * (n - 1)) / n);
      var boxH = 148;
      for (var i = 0; i < n; i++) {
        coords.push({ x: 18 + i * (boxW + gap), y: 82, w: boxW, h: boxH });
      }
    } else if (n === 4) {
      coords = [
        { x: 30, y: 50, w: 206, h: 98 },
        { x: 304, y: 50, w: 206, h: 98 },
        { x: 304, y: 186, w: 206, h: 98 },
        { x: 30, y: 186, w: 206, h: 98 },
      ];
    } else if (n === 5) {
      // 2-row serpentine layout: 0 → 1 → 2 (top row) ↓ 3 (bottom-right) ← 4 (bottom-left root cause)
      coords = [
        { x: 18, y: 46, w: 154, h: 102 },
        { x: 193, y: 46, w: 154, h: 102 },
        { x: 368, y: 46, w: 154, h: 102 },
        { x: 298, y: 186, w: 224, h: 102 },
        { x: 18, y: 186, w: 224, h: 102 },
      ];
    } else {
      // n === 6: 0 → 1 → 2 (top row) ↓ 3 → 4 → 5 (bottom row right-to-left serpentine)
      coords = [
        { x: 18, y: 46, w: 154, h: 102 },
        { x: 193, y: 46, w: 154, h: 102 },
        { x: 368, y: 46, w: 154, h: 102 },
        { x: 368, y: 186, w: 154, h: 102 },
        { x: 193, y: 186, w: 154, h: 102 },
        { x: 18, y: 186, w: 154, h: 102 },
      ];
    }

    var strokeQueue = [];
    var textGroups = [];
    var sfxCues = [];

    rawSteps.forEach(function (st, idx) {
      var b = coords[idx];
      var fillRect = makeEl('rect', { x: b.x + 1.5, y: b.y + 1.5, width: b.w - 3, height: b.h - 3, rx: 6, fill: cardFill, opacity: '0.92' });
      svg.appendChild(fillRect);
      var dBox = buildOvershootBoxPath(b);
      var outline = makeEl('path', {
        d: dBox, fill: 'none', stroke: inkStroke,
        'stroke-width': isDark ? '1.9' : '2.35', 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
        style: isDark ? '' : 'mix-blend-mode:multiply;',
      });
      svg.appendChild(outline);
      var len = 560;
      try { len = Math.max(80, outline.getTotalLength()); } catch (_) {}
      outline.setAttribute('stroke-dasharray', String(len));
      var boxSlotIdx = strokeQueue.length;
      strokeQueue.push({ path: outline, len: len, weight: 1.0 });

      var stepLabel = st.label || st.title || st.name || ('Bước ' + (idx + 1));
      var stepNote = st.note || st.body || st.desc || st.sub || st.detail || '';
      var stepAccent = resolveWbColor(st.color || st.tone, accent);
      var lowStep = String(stepAccent).trim().toLowerCase();
      var badgeInk = /^#(38bdf8|34d399|fbbf24|fcd34d|2dd4bf|a7f3d0|fde047)$/i.test(lowStep) ? '#0F172A' : '#FFFFFF';
      var badgeTxt = formatBadgeText(st.badge, idx);
      var badgeW = Math.max(26, Math.min(78, Math.round(badgeTxt.length * 6.4 + 12)));
      var tg = makeEl('g', { opacity: '0' });
      tg.appendChild(makeEl('rect', { x: b.x + 11, y: b.y + 10, width: badgeW, height: 18, rx: 5.5, fill: stepAccent }));
      tg.appendChild(makeEl('text', {
        x: (b.x + 11 + badgeW / 2).toFixed(1),
        y: b.y + 22.5,
        'text-anchor': 'middle',
        fill: badgeInk,
        'font-size': '9.4',
        'font-weight': '900',
      }, badgeTxt));

      if (n <= 3) {
        var titleLines = wrapTwoLines(stepLabel, 19);
        tg.appendChild(makeEl('text', { x: b.x + 12, y: b.y + 49, fill: inkTitle, 'font-size': '11.4', 'font-weight': '900' }, titleLines[0]));
        var noteStartY = b.y + 78;
        if (titleLines[1]) {
          tg.appendChild(makeEl('text', { x: b.x + 12, y: b.y + 64, fill: inkTitle, 'font-size': '11.4', 'font-weight': '900' }, titleLines[1]));
          noteStartY = b.y + 92;
        }
        var uY = titleLines[1] ? (b.y + 72) : (b.y + 57);
        tg.appendChild(makeEl('path', {
          d: 'M ' + (b.x + 12) + ' ' + uY + ' Q ' + (b.x + b.w * 0.45) + ' ' + (uY - 2) + ' ' + (b.x + b.w - 22) + ' ' + uY,
          fill: 'none', stroke: stepAccent, 'stroke-width': '2', 'stroke-linecap': 'round', opacity: '0.58',
        }));
        var nLines3 = wrapMultiLines(stepNote, 21, titleLines[1] ? 2 : 3);
        for (var nlIdx = 0; nlIdx < nLines3.length; nlIdx++) {
          tg.appendChild(makeEl('text', {
            x: b.x + 12,
            y: noteStartY + nlIdx * 14.5,
            fill: nlIdx === 0 ? inkBody1 : inkBody2,
            'font-size': nlIdx === 0 ? '9.8' : '9.4',
            'font-weight': nlIdx === 0 ? '700' : '600',
          }, nLines3[nlIdx]));
        }
      } else if (n === 4 && badgeW <= 38) {
        var titleX = b.x + 11 + badgeW + 8;
        var maxInlineChars = Math.max(14, Math.floor((b.w - (11 + badgeW + 18)) / 6.6));
        var inlineTitle = wrapMultiLines(stepLabel, maxInlineChars, 1)[0] || '';
        tg.appendChild(makeEl('text', { x: titleX, y: b.y + 23.5, fill: inkTitle, 'font-size': '11.2', 'font-weight': '900' }, inlineTitle));
        tg.appendChild(makeEl('path', {
          d: 'M ' + titleX + ' ' + (b.y + 32) + ' Q ' + (titleX + 46) + ' ' + (b.y + 30) + ' ' + (b.x + Math.min(b.w - 14, titleX - b.x + 110)) + ' ' + (b.y + 32),
          fill: 'none', stroke: stepAccent, 'stroke-width': '2', 'stroke-linecap': 'round', opacity: '0.58',
        }));
        var lines = wrapTwoLines(stepNote, 28);
        tg.appendChild(makeEl('text', { x: b.x + 12, y: b.y + 55, fill: inkBody1, 'font-size': '9.9', 'font-weight': '700' }, lines[0]));
        if (lines[1]) tg.appendChild(makeEl('text', { x: b.x + 12, y: b.y + 72, fill: inkBody2, 'font-size': '9.6', 'font-weight': '600' }, lines[1]));
      } else {
        // Clean stacked badge-above-title card anatomy for 5..6 steps (and 4-step flows with wide badges like "HỆ QUẢ" / "BƯỚC 1")
        var maxTitleCh = b.w >= 200 ? 27 : 20;
        var maxNoteCh = b.w >= 200 ? 31 : 22;
        var singleTitle = wrapMultiLines(stepLabel, maxTitleCh, 1)[0] || '';
        tg.appendChild(makeEl('text', { x: b.x + 11, y: b.y + 44, fill: inkTitle, 'font-size': '10.8', 'font-weight': '900' }, singleTitle));
        tg.appendChild(makeEl('path', {
          d: 'M ' + (b.x + 11) + ' ' + (b.y + 50.5) + ' Q ' + (b.x + b.w * 0.45) + ' ' + (b.y + 49) + ' ' + (b.x + Math.min(b.w - 14, 138)) + ' ' + (b.y + 50.5),
          fill: 'none', stroke: stepAccent, 'stroke-width': '1.8', 'stroke-linecap': 'round', opacity: '0.58',
        }));
        var sLines = wrapTwoLines(stepNote, maxNoteCh);
        tg.appendChild(makeEl('text', { x: b.x + 11, y: b.y + 67.5, fill: inkBody1, 'font-size': '9.3', 'font-weight': '700' }, sLines[0]));
        if (sLines[1]) tg.appendChild(makeEl('text', { x: b.x + 11, y: b.y + 81.5, fill: inkBody2, 'font-size': '9.1', 'font-weight': '600' }, sLines[1]));
      }
      svg.appendChild(tg);
      textGroups.push({ g: tg, fill: fillRect, slotIdx: boxSlotIdx });

      // Pen-drawn connector arrow (shaft + 2 hand-drawn arrowhead barbs — ZERO premature marker-end!)
      var drawArrow = idx < n - 1 || (isCyclic && n === 4 && idx === 3);
      if (drawArrow) {
        var next = coords[(idx + 1) % n];
        var dArrow = '';
        if (n <= 3) {
          dArrow = 'M ' + (b.x + b.w + 4) + ' ' + (b.y + b.h / 2) + ' Q ' + ((b.x + b.w + next.x) * 0.5) + ' ' + (b.y + b.h / 2 - 4) + ' ' + (next.x - 5) + ' ' + (next.y + next.h / 2);
        } else if (n === 4) {
          if (idx === 0) {
            dArrow = 'M ' + (b.x + b.w + 5) + ' ' + (b.y + b.h / 2) + ' Q 270 ' + (b.y + b.h / 2 - 14) + ' ' + (next.x - 6) + ' ' + (next.y + next.h / 2);
          } else if (idx === 1) {
            dArrow = 'M ' + (b.x + b.w / 2) + ' ' + (b.y + b.h + 5) + ' Q ' + (b.x + b.w / 2 + 12) + ' 168 ' + (next.x + next.w / 2) + ' ' + (next.y - 6);
          } else if (idx === 2) {
            dArrow = 'M ' + (b.x - 5) + ' ' + (b.y + b.h / 2) + ' Q 270 ' + (b.y + b.h / 2 + 14) + ' ' + (next.x + next.w + 6) + ' ' + (next.y + next.h / 2);
          } else if (idx === 3) {
            dArrow = 'M ' + (b.x + b.w / 2) + ' ' + (b.y - 5) + ' Q ' + (b.x + b.w / 2 - 12) + ' 168 ' + (next.x + next.w / 2) + ' ' + (next.y + next.h + 6);
          }
        } else {
          // Serpentine 5-step or 6-step: top row left->right (idx 0,1), drop down right side (idx 2), bottom row right->left (idx 3,4)
          if (idx < 2) {
            var midTopX = (b.x + b.w + next.x) * 0.5;
            dArrow = 'M ' + (b.x + b.w + 3.5) + ' ' + (b.y + b.h / 2) + ' Q ' + midTopX.toFixed(1) + ' ' + (b.y + b.h / 2 - 5) + ' ' + (next.x - 4.5) + ' ' + (next.y + next.h / 2);
          } else if (idx === 2) {
            var dropX = b.x + b.w / 2;
            dArrow = 'M ' + dropX.toFixed(1) + ' ' + (b.y + b.h + 4) + ' Q ' + (dropX + 8).toFixed(1) + ' 167 ' + dropX.toFixed(1) + ' ' + (next.y - 5);
          } else {
            var midBotX = (b.x + next.x + next.w) * 0.5;
            dArrow = 'M ' + (b.x - 4) + ' ' + (b.y + b.h / 2) + ' Q ' + midBotX.toFixed(1) + ' ' + (b.y + b.h / 2 + 6) + ' ' + (next.x + next.w + 5) + ' ' + (next.y + next.h / 2);
          }
        }
        var arrowP = makeEl('path', {
          d: dArrow, fill: 'none', stroke: accent, 'stroke-width': '2.5', 'stroke-linecap': 'round',
        });
        svg.appendChild(arrowP);
        var aLen = 64;
        try { aLen = Math.max(18, arrowP.getTotalLength()); } catch (_) {}
        arrowP.setAttribute('stroke-dasharray', String(aLen));
        strokeQueue.push({ path: arrowP, len: aLen, weight: 0.6 });
        var barbs = createPenDrawnArrowBarbs(svg, arrowP, accent, 8);
        barbs.forEach(function (bb) { strokeQueue.push({ path: bb.path, len: bb.len, weight: 0.25 }); });
      }
      sfxCues.push({ p: 0.06 + (idx / Math.max(1, n)) * 0.7, type: 'markerScratch', pan: (b.x + b.w / 2) / vbW * 1.2 - 0.6 });
    });

    if (isCyclic) {
      svg.appendChild(makeEl('rect', { x: 238, y: 155, width: 64, height: 22, rx: 11, fill: 'rgba(217,107,67,0.12)', stroke: accent, 'stroke-width': '1.2' }));
      svg.appendChild(makeEl('text', { x: 270, y: 169.5, 'text-anchor': 'middle', fill: accent, 'font-size': '8.8', 'font-weight': '900' }, 'CẢI TIẾN ↻'));
    }

    // Compute cumulative time slices weighted by stroke complexity
    var totalW = 0;
    strokeQueue.forEach(function (sq) {
      sq.w0 = totalW;
      totalW += sq.weight || 1;
      sq.w1 = totalW;
    });
    emitSfxCues(sfxCues);

    var marker = createMarkerPen(accent);
    svg.appendChild(marker);
    host.appendChild(svg);

    function setProgress(p) {
      var cl = clamp(Number(p) || 0, 0, 1);
      var activeW = clamp(cl / 0.66, 0, 1) * totalW;
      var penPt = { x: 486, y: 286 };
      var penVisible = cl > 0.02 && cl < 0.67;

      strokeQueue.forEach(function (sq) {
        var rawLoc = clamp((activeW - sq.w0) / Math.max(0.01, sq.w1 - sq.w0), 0, 1);
        var loc = handSpeed(rawLoc);
        sq.path.setAttribute('opacity', loc > 0.005 ? '1' : '0');
        sq.path.setAttribute('stroke-dashoffset', (sq.len * (1 - loc)).toFixed(1));
        if (rawLoc > 0 && rawLoc < 1) {
          try {
            var pt = sq.path.getPointAtLength(sq.len * loc);
            penPt = { x: pt.x, y: pt.y };
          } catch (_) {}
        }
      });

      textGroups.forEach(function (tg) {
        var sq = strokeQueue[tg.slotIdx];
        var vis = clamp((activeW - sq.w0 - 0.2) / 0.65, 0.2, 1);
        tg.g.setAttribute('opacity', vis.toFixed(2));
        tg.fill.setAttribute('opacity', (0.38 + 0.56 * vis).toFixed(2));
      });

      marker.setAttribute('transform', 'translate(' + penPt.x.toFixed(1) + ',' + penPt.y.toFixed(1) + ')');
      marker.setAttribute('opacity', penVisible ? '0.96' : '0');
    }
    setProgress(0.76);
    return { setProgress: setProgress, update: setProgress, animate: setProgress };
  }

  // ---- 2. Central 3D Coral Pin + Perimeter-Anchored Radial Whiteboard Concept Map ----
  function conceptPin(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    var accent = (opts && opts.accent) || '#D96B43';
    var centerObj = (opts && opts.center && typeof opts.center === 'object') ? opts.center : null;
    var centerLabel = String(
      (opts && (
        opts.centerLabel ||
        opts.centerTitle ||
        (centerObj && (centerObj.title || centerObj.label || centerObj.name || centerObj.word)) ||
        (typeof opts.center === 'string' ? opts.center : '')
      )) || 'TRỌNG TÂM'
    ).trim();
    var centerBadge = String(
      (opts && (
        opts.centerBadge ||
        opts.ipa ||
        (centerObj && (centerObj.badge || centerObj.ipa || centerObj.sub || centerObj.detail))
      )) || ''
    ).trim();
    var title = (opts && opts.title) || (centerLabel && centerLabel !== 'TRỌNG TÂM' ? ('Bóc tách Trọng tâm · ' + centerLabel) : 'Sơ đồ Tư duy Bảng Trắng');
    var rawCallouts =
      (opts && Array.isArray(opts.callouts) && opts.callouts.length && opts.callouts) ||
      (opts && Array.isArray(opts.branches) && opts.branches.length && opts.branches) ||
      (opts && Array.isArray(opts.nodes) && opts.nodes.length && opts.nodes) ||
      (opts && Array.isArray(opts.items) && opts.items.length && opts.items) ||
      null;
    function resolveWbTone(raw, fallbackCol) {
      var s = String(raw || '').trim();
      if (!s) return fallbackCol;
      var low = s.toLowerCase();
      if (low === 'orange' || low === 'coral') return '#EA580C';
      if (low === 'amber' || low === 'gold' || low === 'yellow') return '#D97706';
      if (low === 'blue' || low === 'cyan' || low === 'sky' || low === 'primary') return '#2563EB';
      if (low === 'emerald' || low === 'green' || low === 'teal' || low === 'mint') return '#059669';
      if (low === 'violet' || low === 'purple' || low === 'indigo') return '#7C3AED';
      if (low === 'red' || low === 'rose' || low === 'crimson' || low === 'danger') return '#DC2626';
      if (low === 'slate' || low === 'gray' || low === 'grey') return '#475569';
      return s;
    }

    var callouts = rawCallouts
      ? rawCallouts.slice(0, 4).map(function (co, idx) {
          if (typeof co === 'string') return { label: co, detail: '', color: '' };
          return {
            label: co.label || co.title || co.name || co.heading || ('Nhánh ' + (idx + 1)),
            detail: co.detail || co.sub || co.desc || co.note || co.body || co.text || '',
            color: resolveWbTone(co.color || co.accent || co.tone, ''),
          };
        })
      : [
          { label: 'Bản chất cốt lõi', detail: 'Khái niệm & định nghĩa chuẩn', color: '' },
          { label: 'Cơ chế vận hành', detail: 'Luồng tương tác chính', color: '' },
          { label: 'Ví dụ thực tiễn', detail: 'Ứng dụng trong chuyên ngành', color: '' },
          { label: 'Lưu ý sai lầm', detail: 'Lỗi hay gặp cần tránh', color: '' },
        ];

    // If centerLabel has a newline or exceeds 18 chars while centerBadge is empty, split cleanly across 2 pill lines!
    if (!centerBadge && centerLabel) {
      var clParts = centerLabel.split(/\r?\n/).map(function (p) { return p.trim(); }).filter(Boolean);
      if (clParts.length >= 2) {
        centerLabel = clParts[0];
        centerBadge = clParts.slice(1).join(' ');
      } else if (centerLabel.length > 18) {
        var wrappedCenter = wrapTwoLines(centerLabel, 19);
        if (wrappedCenter[1]) {
          centerLabel = wrappedCenter[0];
          centerBadge = wrappedCenter[1];
        }
      }
    }

    var vbW = 540, vbH = 310;
    var isDark = detectIsDark();
    var cardFill = isDark ? '#1E293B' : '#FFFFFF';
    var inkStroke = isDark ? '#CBD5E1' : '#18181B';
    var inkTitle = isDark ? '#F8FAFC' : '#18181B';
    var inkSub = isDark ? '#CBD5E1' : '#52525B';
    host.innerHTML = '';
    var svg = createBoardSvg(vbW, vbH, title.replace(/\s*\r?\n\s*/g, ' '), 'Bản đồ Tư duy', accent, isDark);

    var cx = 270, cy = centerBadge ? 156 : 166;
    var pinBottomOffset = centerBadge ? 50 : 40;
    svg.appendChild(makeEl('path', { d: 'M 36 ' + cy + ' Q 270 ' + (cy - 3) + ' 504 ' + cy, fill: 'none', stroke: inkStroke, 'stroke-width': '1.6', opacity: '0.16' }));
    svg.appendChild(makeEl('path', { d: 'M ' + cx + ' 44 Q ' + (cx + 3) + ' 166 ' + cx + ' 292', fill: 'none', stroke: inkStroke, 'stroke-width': '1.6', opacity: '0.16' }));
    svg.appendChild(makeEl('circle', { cx: cx, cy: cy, r: 24, fill: 'none', stroke: inkStroke, 'stroke-width': '1.6', 'stroke-dasharray': '4 3', opacity: '0.26' }));

    var slots;
    if (callouts.length === 2) {
      slots = [
        { x: 18, y: 122, sx: cx - 30, sy: cy, ax: 184, ay: 158, qx: 214, qy: 146 },
        { x: 358, y: 122, sx: cx + 30, sy: cy, ax: 356, ay: 158, qx: 326, qy: 146 },
      ];
    } else if (callouts.length === 3) {
      slots = [
        { x: 18, y: 50, sx: cx - 24, sy: cy - 12, ax: 184, ay: 86, qx: 216, qy: 98 },
        { x: 358, y: 50, sx: cx + 24, sy: cy - 12, ax: 356, ay: 86, qx: 324, qy: 98 },
        { x: 182, y: 222, sx: cx, sy: cy + pinBottomOffset, ax: cx, ay: 220, qx: cx + 8, qy: cy + pinBottomOffset + 9 },
      ];
    } else {
      slots = [
        { x: 20, y: 52, sx: cx - 24, sy: cy - 12, ax: 186, ay: 88, qx: 218, qy: 102 },
        { x: 356, y: 52, sx: cx + 24, sy: cy - 12, ax: 354, ay: 88, qx: 322, qy: 102 },
        { x: 20, y: 214, sx: cx - 42, sy: cy + pinBottomOffset - 6, ax: 186, ay: 244, qx: 214, qy: 238 },
        { x: 356, y: 214, sx: cx + 42, sy: cy + pinBottomOffset - 6, ax: 354, ay: 244, qx: 326, qy: 238 },
      ];
    }
    var strokeQueue = [];
    var cards = [];
    var sfxCues = [];

    callouts.forEach(function (co, idx) {
      var sl = slots[idx];
      var cardW = callouts.length === 3 && idx === 2 ? 176 : 164;
      var cardH = 74;
      var defaultPalette = ['#EA580C', '#2563EB', '#059669', '#7C3AED'];
      var branchAccent = co.color || (/^[≠!×]|không|sai\b|tránh|reactive/i.test(String(co.label || '')) ? '#DC2626' : defaultPalette[idx % defaultPalette.length]);
      var dArr = 'M ' + sl.sx + ' ' + sl.sy + ' Q ' + sl.qx + ' ' + sl.qy + ' ' + sl.ax + ' ' + sl.ay;
      var p = makeEl('path', { d: dArr, fill: 'none', stroke: inkStroke, 'stroke-width': '2.2', 'stroke-linecap': 'round' });
      svg.appendChild(p);
      var len = 100;
      try { len = Math.max(20, p.getTotalLength()); } catch (_) {}
      p.setAttribute('stroke-dasharray', String(len));
      var shaftIdx = strokeQueue.length;
      strokeQueue.push({ path: p, len: len, weight: 0.85 });
      var barbs = createPenDrawnArrowBarbs(svg, p, inkStroke, 7.5);
      barbs.forEach(function (bb) { strokeQueue.push({ path: bb.path, len: bb.len, weight: 0.25 }); });

      var cg = makeEl('g', { opacity: '0' });
      cg.appendChild(makeEl('rect', { x: sl.x, y: sl.y, width: cardW, height: cardH, rx: 8, fill: cardFill, stroke: inkStroke, 'stroke-width': isDark ? '1.6' : '2' }));
      cg.appendChild(makeEl('rect', { x: sl.x + 3, y: sl.y + 3, width: cardW - 6, height: 5, rx: 2.5, fill: branchAccent }));
      var cleanCoLbl = String(co.label || '').replace(/\s*\r?\n\s*/g, ' ').trim();
      var cleanCoDet = String(co.detail || '').replace(/\s*\r?\n\s*/g, ' ').trim();
      if (!cleanCoDet) {
        var titleOnlyLines = wrapMultiLines(cleanCoLbl, 22, 3);
        var startTy = titleOnlyLines.length === 1 ? (sl.y + 43) : (titleOnlyLines.length === 2 ? (sl.y + 35) : (sl.y + 27));
        titleOnlyLines.forEach(function (ln, li) {
          cg.appendChild(makeEl('text', { x: sl.x + 12, y: startTy + li * 15.5, fill: inkTitle, 'font-size': '11', 'font-weight': '800' }, ln));
        });
      } else {
        var tLines = wrapMultiLines(cleanCoLbl, 22, 2);
        cg.appendChild(makeEl('text', { x: sl.x + 12, y: sl.y + 24, fill: inkTitle, 'font-size': '10.6', 'font-weight': '900' }, tLines[0] || ''));
        if (tLines[1]) {
          cg.appendChild(makeEl('text', { x: sl.x + 12, y: sl.y + 37.5, fill: inkTitle, 'font-size': '10.4', 'font-weight': '800' }, tLines[1]));
          var oneDet = wrapMultiLines(cleanCoDet, 25, 1)[0] || '';
          if (oneDet) cg.appendChild(makeEl('text', { x: sl.x + 12, y: sl.y + 56.5, fill: inkSub, 'font-size': '9.2', 'font-weight': '600' }, oneDet));
        } else {
          var dLines = wrapTwoLines(cleanCoDet, 25);
          cg.appendChild(makeEl('text', { x: sl.x + 12, y: sl.y + 44, fill: inkSub, 'font-size': '9.4', 'font-weight': '600' }, dLines[0]));
          if (dLines[1]) cg.appendChild(makeEl('text', { x: sl.x + 12, y: sl.y + 58, fill: inkSub, 'font-size': '9.1', 'font-weight': '600' }, dLines[1]));
        }
      }
      svg.appendChild(cg);
      cards.push({ g: cg, slotIdx: shaftIdx });
      sfxCues.push({ p: 0.14 + idx * 0.16, type: 'markerScratch', pan: idx % 2 === 0 ? -0.35 : 0.35 });
    });

    var totalW = 0;
    strokeQueue.forEach(function (sq) { sq.w0 = totalW; totalW += sq.weight || 1; sq.w1 = totalW; });
    emitSfxCues(sfxCues);

    function safePinTrunc(s, m) {
      var str = String(s || '').trim();
      if (str.length <= m) return str;
      var ct = str.slice(0, m - 1);
      var op = ct.lastIndexOf('('), cp = ct.lastIndexOf(')');
      if (op > cp && op > 3) return ct.slice(0, op).trim();
      var sp = ct.lastIndexOf(' ');
      return (sp > Math.floor(m * 0.55) ? ct.slice(0, sp) : ct).trim() + '…';
    }
    var pillText = safePinTrunc(centerLabel, 22);
    var badgeText = safePinTrunc(centerBadge, 24);
    var pillW = Math.max(106, Math.min(176, Math.round(Math.max(pillText.length * 7.1, badgeText.length * 6.3) + 22)));
    var pillH = badgeText ? 34 : 23;
    var pinG = makeEl('g', { transform: 'translate(' + cx + ',' + cy + ')' });
    pinG.appendChild(makeEl('ellipse', { cx: 0, cy: 6, rx: 14, ry: 4.5, fill: 'rgba(24,24,27,0.16)' }));
    pinG.appendChild(makeEl('path', {
      d: 'M 0 5 C -13 -12 -22 -24 -22 -37 A 22 22 0 1 1 22 -37 C 22 -24 13 -12 0 5 Z',
      fill: accent, stroke: '#9A3412', 'stroke-width': '1.6',
    }));
    pinG.appendChild(makeEl('circle', { cx: 0, cy: -37, r: 8.5, fill: '#FFFFFF' }));
    pinG.appendChild(makeEl('rect', {
      x: -pillW / 2, y: 13, width: pillW, height: pillH, rx: 8,
      fill: '#18181B', stroke: isDark ? '#475569' : '#18181B', 'stroke-width': '1.5',
    }));
    if (badgeText) {
      pinG.appendChild(makeEl('text', { x: 0, y: 26.5, 'text-anchor': 'middle', fill: '#FFFFFF', 'font-size': '10', 'font-weight': '900' }, pillText));
      pinG.appendChild(makeEl('text', { x: 0, y: 40, 'text-anchor': 'middle', fill: '#FDBA74', 'font-size': '8.8', 'font-weight': '700' }, badgeText));
    } else {
      pinG.appendChild(makeEl('text', { x: 0, y: 28, 'text-anchor': 'middle', fill: '#FFFFFF', 'font-size': '9.8', 'font-weight': '900' }, pillText));
    }
    svg.appendChild(pinG);

    var marker = createMarkerPen(accent);
    svg.appendChild(marker);
    host.appendChild(svg);

    function setProgress(p) {
      var cl = clamp(Number(p) || 0, 0, 1);
      var dropY = cy - (1 - clamp(cl / 0.18, 0, 1)) * 22;
      pinG.setAttribute('transform', 'translate(' + cx + ',' + dropY.toFixed(1) + ')');

      var activeW = clamp((cl - 0.10) / 0.56, 0, 1) * totalW;
      var penPt = { x: cx + 28, y: cy + 28 };
      var penVis = cl > 0.10 && cl < 0.67;
      strokeQueue.forEach(function (sq) {
        var rawLoc = clamp((activeW - sq.w0) / Math.max(0.01, sq.w1 - sq.w0), 0, 1);
        var loc = handSpeed(rawLoc);
        sq.path.setAttribute('opacity', loc > 0.005 ? '1' : '0');
        sq.path.setAttribute('stroke-dashoffset', (sq.len * (1 - loc)).toFixed(1));
        if (rawLoc > 0 && rawLoc < 1) {
          try {
            var pt = sq.path.getPointAtLength(sq.len * loc);
            penPt = { x: pt.x, y: pt.y };
          } catch (_) {}
        }
      });
      cards.forEach(function (cd) {
        var sq = strokeQueue[cd.slotIdx];
        cd.g.setAttribute('opacity', clamp((activeW - sq.w0 - 0.35) / 0.5, 0.22, 1).toFixed(2));
      });
      marker.setAttribute('transform', 'translate(' + penPt.x.toFixed(1) + ',' + penPt.y.toFixed(1) + ')');
      marker.setAttribute('opacity', penVis ? '0.96' : '0');
    }
    setProgress(0.76);
    return { setProgress: setProgress, update: setProgress, animate: setProgress };
  }

  function withWbCtrlAliases(fn) {
    return function () {
      var res = fn.apply(this, arguments);
      if (res && typeof res.setProgress === 'function') {
        var sp = res.setProgress;
        res.update = sp;
        res.animate = function (arg) {
          if (arg && typeof arg === 'object' && typeof arg.to === 'function') {
            var proxy = { p: 0 };
            arg.to(
              proxy,
              {
                p: 1,
                duration: 0.78,
                ease: 'none',
                onUpdate: function () {
                  sp(proxy.p);
                },
              },
              0,
            );
            return arg;
          }
          return sp(arg);
        };
      }
      return res;
    };
  }

  global.WhiteboardViz = {
    sketchFlow: withWbCtrlAliases(sketchFlow),
    conceptPin: withWbCtrlAliases(conceptPin),
    board: withWbCtrlAliases(sketchFlow),
  };
})(typeof window !== 'undefined' ? window : globalThis);
