/* AI Lecture Video Studio — Offline Civil, Transport & Infrastructure Engine (CivilViz)
 * Deterministic 60fps SVG CAD simulations for:
 *   1. CivilViz.roadSection     — TCVN 4054 highway cross-section & multi-layer pavement stack
 *   2. CivilViz.rebarSection    — TCVN 5574 RC beam/column section with exact As (mm²) & μ (%)
 *   3. CivilViz.intersectionSim — 4-way signalized traffic intersection with phase clock & queues
 *   4. CivilViz.hydraulicNet    — EPANET water-supply pressure net & SWMM storm-drainage HGL profile
 * Zero external CDN. Zero AI arithmetic hallucination. 60fps window.__seek(p) compatible.
 */
(function (global) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';

  function elOf(t) { return typeof t === 'string' ? document.querySelector(t) : t; }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function safeTrunc(raw, maxLen) {
    var s = String(raw || '').trim();
    if (s.length <= maxLen) return s;
    var cut = s.slice(0, maxLen - 1);
    var op = cut.lastIndexOf('(');
    var cp = cut.lastIndexOf(')');
    if (op > cp && op > 4) {
      cut = cut.slice(0, op).trim();
    } else {
      var sp = cut.lastIndexOf(' ');
      if (sp > Math.floor(maxLen * 0.58)) cut = cut.slice(0, sp);
    }
    cut = cut.replace(/[\s·:—–\-+/×*=≈,;(→↔←]+$/, '').trim();
    return cut + '…';
  }
  function makeEl(tag, attrs, text) {
    var el = document.createElementNS(SVG_NS, tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { el.setAttribute(k, String(attrs[k])); });
    if (text !== undefined && text !== null) el.textContent = String(text);
    return el;
  }
  function detectDark(opts, host) {
    if (opts && typeof opts.isDark === 'boolean') return opts.isDark;
    try {
      var probes = [
        host && host.closest ? host.closest('.h5-stage') : null,
        document.querySelector('.h5-stage'),
        document.body,
        document.documentElement,
      ];
      for (var i = 0; i < probes.length; i++) {
        var el = probes[i];
        if (!el) continue;
        var cs = getComputedStyle(el);
        var m = (cs.backgroundColor || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/i);
        if (m && (m[4] === undefined || Number(m[4]) > 0.2)) {
          return (0.299 * +m[1] + 0.587 * +m[2] + 0.114 * +m[3]) < 130;
        }
      }
    } catch (_) {}
    return false;
  }

  function themeColors(isDark) {
    return {
      bg: isDark ? '#0B1324' : '#FFFFFF',
      panel: isDark ? '#111C33' : '#F8FAFC',
      border: isDark ? 'rgba(148,163,184,0.24)' : '#CBD5E1',
      ink: isDark ? '#F8FAFC' : '#0F172A',
      muted: isDark ? '#94A3B8' : '#475569',
      grid: isDark ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.07)',
      accent: isDark ? '#38BDF8' : '#0369A1',
      ok: '#059669',
      warn: '#D97706',
      bad: '#DC2626',
    };
  }

  function parseBarSpec(rawSpec, fallbackN, fallbackD) {
    if (rawSpec === undefined || rawSpec === null) return { n: fallbackN, d: fallbackD };
    if (typeof rawSpec === 'number') return { n: Math.max(0, Math.round(rawSpec)), d: fallbackD };
    if (typeof rawSpec === 'string') {
      var m = rawSpec.match(/(\d+)\s*[ØøΦφdD]\s*(\d+)/);
      if (m) return { n: Number(m[1]), d: Number(m[2]) };
      var numOnly = Number(rawSpec);
      if (Number.isFinite(numOnly)) return { n: Math.round(numOnly), d: fallbackD };
    }
    if (typeof rawSpec === 'object') {
      return {
        n: Number(rawSpec.n !== undefined ? rawSpec.n : (rawSpec.count !== undefined ? rawSpec.count : fallbackN)),
        d: Number(rawSpec.d !== undefined ? rawSpec.d : (rawSpec.dia !== undefined ? rawSpec.dia : (rawSpec.diameter !== undefined ? rawSpec.diameter : fallbackD))),
      };
    }
    return { n: fallbackN, d: fallbackD };
  }

  // ---- Pure deterministic RC section solver (TCVN 5574) ----
  function computeRebarMetrics(opts) {
    var o = opts || {};
    var rawB = Number(o.bMm !== undefined ? o.bMm : (o.b !== undefined ? o.b : (o.widthMm !== undefined ? o.widthMm : o.width))) || 300;
    var rawH = Number(o.hMm !== undefined ? o.hMm : (o.h !== undefined ? o.h : (o.heightMm !== undefined ? o.heightMm : o.height))) || 600;
    var bMm = Math.max(150, rawB <= 120 ? rawB * 10 : rawB);
    var hMm = Math.max(200, rawH <= 140 ? rawH * 10 : rawH);
    var coverMm = Math.max(15, Number(o.coverMm !== undefined ? o.coverMm : (o.cover !== undefined ? o.cover : o.aBv)) || 25);
    var stirrupD = Math.max(6, Number(o.stirrupD || o.stirrupDia) || 8);
    var defaultBarD = Number(o.barD || o.d || o.dia) || 20;
    var bot = parseBarSpec(o.bottomBars !== undefined ? o.bottomBars : o.bars, 4, defaultBarD);
    var top = parseBarSpec(o.topBars, 2, 16);
    var nBot = clamp(Math.round(Number(bot.n) || 4), 1, 8);
    var dBot = clamp(Number(bot.d) || defaultBarD, 8, 40);
    var nTop = clamp(Math.round(Number(top.n !== undefined ? top.n : 2)), 0, 6);
    var dTop = clamp(Number(top.d) || 16, 8, 36);
    var muMin = Number(o.muMinPct) || 0.10;
    var muMax = Number(o.muMaxPct) || 2.50;

    var asBot = nBot * Math.PI * dBot * dBot / 4;
    var asTop = nTop * Math.PI * dTop * dTop / 4;
    var aMm = coverMm + stirrupD + dBot / 2;
    var h0Mm = Math.max(50, hMm - aMm);
    var muPct = (asBot / (bMm * h0Mm)) * 100;
    var status = muPct < muMin ? 'LOW' : muPct > muMax ? 'HIGH' : 'OK';
    return {
      bMm: bMm, hMm: hMm, coverMm: coverMm, stirrupD: stirrupD,
      nBot: nBot, dBot: dBot, nTop: nTop, dTop: dTop,
      aMm: Math.round(aMm * 10) / 10,
      h0Mm: Math.round(h0Mm * 10) / 10,
      asBotMm2: Math.round(asBot * 10) / 10,
      asTopMm2: Math.round(asTop * 10) / 10,
      muPct: Math.round(muPct * 100) / 100,
      muMinPct: muMin,
      muMaxPct: muMax,
      status: status,
    };
  }

  // ---- 1. TCVN 4054 Road Cross-Section & Multi-Layer Pavement CAD ----
  function roadSection(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    var isDark = detectDark(opts, host);
    var c = themeColors(isDark);

    var lanes = Math.max(2, Math.min(6, Number(opts && opts.lanes) || 2));
    var laneWidthM = Number(opts && (opts.laneWidthM || opts.laneWidth)) || 3.5;
    var shoulderM = Number(opts && (opts.shoulderM || opts.shoulder)) || 1.5;
    var slopePct = Number(opts && (opts.slopePct || opts.crossSlopePct || opts.slope)) || 2.0;
    var superelev = Number(opts && (opts.superelevationPct !== undefined ? opts.superelevationPct : opts.superelevation)) || 0;
    var title = (opts && opts.title) || 'Mặt cắt Áo đường mềm · TCVN 4054';

    var DEFAULT_LAYER_COLS = ['#1E293B', '#334155', '#475569', '#64748B', '#94A3B8', '#B45309'];
    var rawLayers = (opts && Array.isArray(opts.layers) && opts.layers.length)
      ? opts.layers.slice(0, 6)
      : [
          { name: 'BTN hạt mịn C12.5', thickCm: 5, color: '#1E293B' },
          { name: 'BTN hạt thô C19', thickCm: 7, color: '#334155' },
          { name: 'CPĐD loại I (Dmax 25)', thickCm: 18, color: '#64748B' },
          { name: 'CPĐD loại II (Dmax 37.5)', thickCm: 25, color: '#94A3B8' },
          { name: 'Nền đất đắp K98', thickCm: 30, color: '#B45309' },
        ];
    var layers = rawLayers.map(function (ly, idx) {
      var tCm = Number(ly.thickCm !== undefined ? ly.thickCm : (ly.thickness !== undefined ? ly.thickness : (ly.thick !== undefined ? ly.thick : (ly.cm !== undefined ? ly.cm : 10)))) || 10;
      return {
        name: String(ly.name || ly.label || ly.title || ('Lớp kết cấu ' + (idx + 1))),
        thickCm: tCm,
        color: ly.color || DEFAULT_LAYER_COLS[idx % DEFAULT_LAYER_COLS.length],
      };
    });

    var totalCarriageM = lanes * laneWidthM;
    var totalRoadbedM = totalCarriageM + 2 * shoulderM;
    var totalThickCm = layers.reduce(function (s, l) { return s + (Number(l.thickCm) || 0); }, 0);

    var vbW = 540, vbH = 310;
    host.innerHTML = '';
    var svg = makeEl('svg', {
      viewBox: '0 0 ' + vbW + ' ' + vbH,
      width: '100%',
      height: '100%',
      preserveAspectRatio: 'xMidYMid meet',
      style: 'display:block;border-radius:12px;background:' + c.bg + ';border:1px solid ' + c.border + ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });

    // Technical 45-degree CAD section hatching patterns (ported from lemo-opuscar blueprint/draw.js)
    var hUid = Math.random().toString(36).slice(2, 7);
    var defs = makeEl('defs');
    var soilPat = makeEl('pattern', { id: 'cv-soil-' + hUid, width: 10, height: 10, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' });
    soilPat.appendChild(makeEl('line', { x1: 0, y1: 0, x2: 0, y2: 10, stroke: isDark ? 'rgba(226,232,240,0.22)' : 'rgba(120,90,58,0.28)', 'stroke-width': '1.1' }));
    soilPat.appendChild(makeEl('line', { x1: 5, y1: 0, x2: 5, y2: 10, stroke: isDark ? 'rgba(226,232,240,0.12)' : 'rgba(120,90,58,0.16)', 'stroke-width': '0.8', 'stroke-dasharray': '2 2' }));
    defs.appendChild(soilPat);
    var hatchPat = makeEl('pattern', { id: 'cv-hatch-' + hUid, width: 8, height: 8, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' });
    hatchPat.appendChild(makeEl('line', { x1: 0, y1: 0, x2: 0, y2: 8, stroke: isDark ? 'rgba(255,255,255,0.28)' : 'rgba(15,23,42,0.2)', 'stroke-width': '1' }));
    defs.appendChild(hatchPat);
    svg.appendChild(defs);

    // Header
    svg.appendChild(makeEl('text', { x: 16, y: 22, fill: c.ink, 'font-size': '11.5', 'font-weight': '800' }, safeTrunc(title, 38)));
    svg.appendChild(makeEl('text', { x: vbW - 16, y: 22, 'text-anchor': 'end', fill: c.accent, 'font-size': '10.2', 'font-weight': '800' },
      'B_n = ' + totalRoadbedM.toFixed(1) + 'm  ·  H_áo = ' + totalThickCm + 'cm'));

    // Left CAD Cross-Section (x: 16..340, y: 40..272)
    var cx = 178;
    var crownY = 104;
    var carriageHalfW = 102;
    var shoulderW = 30;
    var dropEdge = superelev > 0 ? 18 : Math.max(5, slopePct * 3.5);

    // Top surface Y at x relative to center
    function topY(x) {
      if (superelev > 0) {
        // Single-plane superelevation tilted right->left
        var t = (x - (cx - carriageHalfW - shoulderW)) / (2 * (carriageHalfW + shoulderW));
        return crownY + 12 - t * dropEdge;
      }
      var dist = Math.abs(x - cx) / (carriageHalfW + shoulderW);
      return crownY + dist * dropEdge;
    }

    // Natural ground & embankment taluy + trapezoidal drainage ditches
    var lSh = cx - carriageHalfW - shoulderW;
    var rSh = cx + carriageHalfW + shoulderW;
    var groundY = 232;

    var embankPath = [
      'M', (lSh - 34).toFixed(1), groundY,
      'L', (lSh - 22).toFixed(1), (groundY + 20).toFixed(1),
      'L', (lSh - 10).toFixed(1), (groundY + 20).toFixed(1),
      'L', lSh.toFixed(1), topY(lSh).toFixed(1),
      'L', cx.toFixed(1), topY(cx).toFixed(1),
      'L', rSh.toFixed(1), topY(rSh).toFixed(1),
      'L', (rSh + 10).toFixed(1), (groundY + 20).toFixed(1),
      'L', (rSh + 22).toFixed(1), (groundY + 20).toFixed(1),
      'L', (rSh + 34).toFixed(1), groundY,
      'L', (rSh + 40).toFixed(1), (groundY + 34).toFixed(1),
      'L', (lSh - 40).toFixed(1), (groundY + 34).toFixed(1), 'Z',
    ].join(' ');
    svg.appendChild(makeEl('path', { d: embankPath, fill: isDark ? '#3F2D1D' : '#EFE3D0', stroke: isDark ? '#785A3A' : '#B49A78', 'stroke-width': '1.2' }));
    svg.appendChild(makeEl('path', { d: embankPath, fill: 'url(#cv-soil-' + hUid + ')', opacity: '0.85' }));

    // Water in side drainage ditches
    svg.appendChild(makeEl('polygon', {
      points: (lSh - 26).toFixed(1) + ',' + (groundY + 11) + ' ' + (lSh - 6).toFixed(1) + ',' + (groundY + 11) + ' ' + (lSh - 10).toFixed(1) + ',' + (groundY + 20) + ' ' + (lSh - 22).toFixed(1) + ',' + (groundY + 20),
      fill: '#0284C7', opacity: '0.65',
    }));
    svg.appendChild(makeEl('polygon', {
      points: (rSh + 6).toFixed(1) + ',' + (groundY + 11) + ' ' + (rSh + 26).toFixed(1) + ',' + (groundY + 11) + ' ' + (rSh + 22).toFixed(1) + ',' + (groundY + 20) + ' ' + (rSh + 10).toFixed(1) + ',' + (groundY + 20),
      fill: '#0284C7', opacity: '0.65',
    }));
    svg.appendChild(makeEl('text', { x: (lSh - 16).toFixed(1), y: groundY + 32, 'text-anchor': 'middle', fill: '#0284C7', 'font-size': '8.2', 'font-weight': '700' }, 'Rãnh biên'));
    svg.appendChild(makeEl('text', { x: (rSh + 16).toFixed(1), y: groundY + 32, 'text-anchor': 'middle', fill: '#0284C7', 'font-size': '8.2', 'font-weight': '700' }, 'Rãnh biên'));

    // Structural pavement layers (animated bottom-up!)
    var maxStackPx = 114;
    var accCm = 0;
    var layerEls = [];
    // Compute visual heights proportional to sqrt/weighted thickness so thin asphalt layers stay clearly visible
    var weights = layers.map(function (l) { return Math.max(10, Math.pow(Number(l.thickCm) || 5, 0.72) * 4.5); });
    var sumW = weights.reduce(function (a, b) { return a + b; }, 0);
    var accPx = 0;

    layers.forEach(function (ly, idx) {
      var hPx = (weights[idx] / sumW) * maxStackPx;
      var y0 = accPx;
      var y1 = accPx + hPx;
      var isSubgrade = idx === layers.length - 1;
      var xL = isSubgrade ? lSh : (cx - carriageHalfW - (idx >= 2 ? 14 : 0));
      var xR = isSubgrade ? rSh : (cx + carriageHalfW + (idx >= 2 ? 14 : 0));

      var dStr = [
        'M', xL.toFixed(1), (topY(xL) + y0).toFixed(1),
        'L', cx.toFixed(1), (topY(cx) + y0).toFixed(1),
        'L', xR.toFixed(1), (topY(xR) + y0).toFixed(1),
        'L', xR.toFixed(1), (topY(xR) + y1).toFixed(1),
        'L', cx.toFixed(1), (topY(cx) + y1).toFixed(1),
        'L', xL.toFixed(1), (topY(xL) + y1).toFixed(1), 'Z',
      ].join(' ');

      var g = makeEl('g', { opacity: '0' });
      g.appendChild(makeEl('path', { d: dStr, fill: ly.color || '#475569', stroke: isDark ? '#0F172A' : '#FFFFFF', 'stroke-width': '1' }));
      g.appendChild(makeEl('path', { d: dStr, fill: 'url(#cv-hatch-' + hUid + ')', opacity: idx === 0 ? '0.28' : '0.45' }));

      // Right-side legend card + leader line (auto-compacts for 6-layer heavy highway pavements!)
      var isCompact = layers.length >= 6;
      var cardStep = isCompact ? 38 : 45;
      var cardH = isCompact ? 33 : 37;
      var cardY = (isCompact ? 42 : 48) + idx * cardStep;
      g.appendChild(makeEl('rect', { x: 354, y: cardY, width: 170, height: cardH, rx: 6, fill: c.panel, stroke: c.border, 'stroke-width': '1' }));
      g.appendChild(makeEl('rect', { x: 354, y: cardY, width: 6, height: cardH, rx: 2, fill: ly.color || '#475569' }));
      g.appendChild(makeEl('text', { x: 367, y: cardY + (isCompact ? 13.5 : 15), fill: c.ink, 'font-size': isCompact ? '9.1' : '9.4', 'font-weight': '800' }, safeTrunc(ly.name, 26)));
      g.appendChild(makeEl('text', { x: 367, y: cardY + (isCompact ? 26.5 : 29), fill: c.muted, 'font-size': isCompact ? '8.6' : '9', 'font-weight': '700' }, 'Bề dày: ' + ly.thickCm + ' cm'));

      // Leader connector
      var lyMidY = topY(xR) + (y0 + y1) / 2;
      var cardMidY = cardY + Math.round(cardH / 2);
      g.appendChild(makeEl('polyline', {
        points: xR.toFixed(1) + ',' + lyMidY.toFixed(1) + ' 342,' + cardMidY + ' 354,' + cardMidY,
        fill: 'none', stroke: ly.color || c.muted, 'stroke-width': '1.2', 'stroke-dasharray': '3 2', opacity: '0.85',
      }));

      svg.appendChild(g);
      layerEls.push({ el: g, order: layers.length - 1 - idx });
      accPx = y1;
      accCm += Number(ly.thickCm) || 0;
    });

    // Centerline (CL) drawn first in true drafting order!
    var clLine = makeEl('line', { x1: cx, y1: 52, x2: cx, y2: 256, stroke: '#EF4444', 'stroke-width': '1.2', 'stroke-dasharray': '7 3 2 3' });
    svg.appendChild(clLine);
    svg.appendChild(makeEl('text', { x: cx + 4, y: 60, fill: '#EF4444', 'font-size': '8.8', 'font-weight': '800' }, 'TIM ĐƯỜNG (CL)'));

    // Dimension lines with 45-degree architectural ticks (blueprint drafting style)
    var dimG = makeEl('g', { opacity: '0' });
    var dimY = 74;
    dimG.appendChild(makeEl('line', { x1: cx - carriageHalfW, y1: dimY, x2: cx + carriageHalfW, y2: dimY, stroke: c.accent, 'stroke-width': '1.4' }));
    dimG.appendChild(makeEl('line', { x1: cx - carriageHalfW - 4, y1: dimY + 4, x2: cx - carriageHalfW + 4, y2: dimY - 4, stroke: c.accent, 'stroke-width': '1.6' }));
    dimG.appendChild(makeEl('line', { x1: cx + carriageHalfW - 4, y1: dimY + 4, x2: cx + carriageHalfW + 4, y2: dimY - 4, stroke: c.accent, 'stroke-width': '1.6' }));
    dimG.appendChild(makeEl('line', { x1: cx - carriageHalfW, y1: dimY - 5, x2: cx - carriageHalfW, y2: topY(cx - carriageHalfW), stroke: c.accent, 'stroke-width': '0.9', 'stroke-dasharray': '2 2' }));
    dimG.appendChild(makeEl('line', { x1: cx + carriageHalfW, y1: dimY - 5, x2: cx + carriageHalfW, y2: topY(cx + carriageHalfW), stroke: c.accent, 'stroke-width': '0.9', 'stroke-dasharray': '2 2' }));
    dimG.appendChild(makeEl('rect', { x: cx - 52, y: dimY - 9, width: 104, height: 16, rx: 4, fill: c.bg }));
    dimG.appendChild(makeEl('text', { x: cx, y: dimY + 3, 'text-anchor': 'middle', fill: c.accent, 'font-size': '9.2', 'font-weight': '800' },
      lanes + ' làn × ' + laneWidthM + 'm = ' + totalCarriageM.toFixed(1) + 'm'));

    // Slope callouts (non-overlapping left/right of CL)
    var slopeText = superelev > 0 ? 'e_sc = ' + superelev.toFixed(1) + '%' : 'i_n = ' + slopePct.toFixed(1) + '%';
    dimG.appendChild(makeEl('text', { x: cx - 56, y: 94, 'text-anchor': 'middle', fill: c.ink, 'font-size': '9', 'font-weight': '800' }, '← ' + slopeText));
    if (superelev <= 0) {
      dimG.appendChild(makeEl('text', { x: cx + 56, y: 94, 'text-anchor': 'middle', fill: c.ink, 'font-size': '9', 'font-weight': '800' }, slopeText + ' →'));
    }

    // Footer summary bar
    dimG.appendChild(makeEl('text', { x: 16, y: vbH - 12, fill: c.muted, 'font-size': '9.2', 'font-weight': '700' },
      'Lề đường: 2 × ' + shoulderM.toFixed(1) + 'm  ·  Taluy 1:1.5  ·  Tổng kết cấu áo đường: ' + accCm + ' cm'));
    svg.appendChild(dimG);
    host.appendChild(svg);

    function setProgress(p) {
      var cl = clamp(Number(p) || 0, 0, 1);
      var n = layerEls.length;
      layerEls.forEach(function (item) {
        var start = (item.order / Math.max(1, n)) * 0.58;
        var loc = clamp((cl - start) / 0.22, 0, 1);
        item.el.setAttribute('opacity', loc.toFixed(2));
        item.el.setAttribute('transform', 'translate(0,' + ((1 - loc) * 10).toFixed(1) + ')');
      });
      var dLoc = clamp((cl - 0.62) / 0.22, 0, 1);
      dimG.setAttribute('opacity', dLoc.toFixed(2));
    }
    setProgress(0.9);
    return { setProgress: setProgress, update: setProgress, totalThickCm: accCm, totalRoadbedM: totalRoadbedM };
  }

  // ---- 2. TCVN 5574 Reinforced Concrete Beam/Column Section ----
  function rebarSection(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    var isDark = detectDark(opts, host);
    var c = themeColors(isDark);
    var m = computeRebarMetrics(opts);
    var concrete = (opts && opts.concrete) || 'B25';
    var steel = (opts && opts.steel) || 'CB400-V';
    var stirrupSpacing = Number(opts && opts.stirrupSpacingMm) || 150;
    var title = (opts && opts.title) || ('Mặt cắt Dầm BTCT ' + m.bMm + '×' + m.hMm + ' · TCVN 5574');

    var vbW = 540, vbH = 310;
    host.innerHTML = '';
    var svg = makeEl('svg', {
      viewBox: '0 0 ' + vbW + ' ' + vbH,
      width: '100%',
      height: '100%',
      preserveAspectRatio: 'xMidYMid meet',
      style: 'display:block;border-radius:12px;background:' + c.bg + ';border:1px solid ' + c.border + ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });

    // Technical 45-degree CAD section hatching patterns (ported from lemo-opuscar blueprint/draw.js)
    var hUid = Math.random().toString(36).slice(2, 7);
    var defs = makeEl('defs');
    var soilPat = makeEl('pattern', { id: 'cv-soil-' + hUid, width: 10, height: 10, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' });
    soilPat.appendChild(makeEl('line', { x1: 0, y1: 0, x2: 0, y2: 10, stroke: isDark ? 'rgba(226,232,240,0.22)' : 'rgba(120,90,58,0.28)', 'stroke-width': '1.1' }));
    soilPat.appendChild(makeEl('line', { x1: 5, y1: 0, x2: 5, y2: 10, stroke: isDark ? 'rgba(226,232,240,0.12)' : 'rgba(120,90,58,0.16)', 'stroke-width': '0.8', 'stroke-dasharray': '2 2' }));
    defs.appendChild(soilPat);
    var hatchPat = makeEl('pattern', { id: 'cv-hatch-' + hUid, width: 8, height: 8, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' });
    hatchPat.appendChild(makeEl('line', { x1: 0, y1: 0, x2: 0, y2: 8, stroke: isDark ? 'rgba(255,255,255,0.28)' : 'rgba(15,23,42,0.2)', 'stroke-width': '1' }));
    defs.appendChild(hatchPat);
    svg.appendChild(defs);

    svg.appendChild(makeEl('text', { x: 16, y: 22, fill: c.ink, 'font-size': '11.5', 'font-weight': '800' }, safeTrunc(title, 38)));
    svg.appendChild(makeEl('text', { x: vbW - 16, y: 22, 'text-anchor': 'end', fill: c.muted, 'font-size': '10', 'font-weight': '700' },
      'Bê tông ' + concrete + ' · Thép ' + steel));

    // Scaled concrete cross-section on left (area x: 46..238, y: 48..258)
    var maxW = 148, maxH = 196;
    var scale = Math.min(maxW / m.bMm, maxH / m.hMm);
    var drawW = m.bMm * scale;
    var drawH = m.hMm * scale;
    var rx = 142 - drawW / 2;
    var ry = 154 - drawH / 2;

    // Concrete section body with 45-degree technical hatching
    var rUid = Math.random().toString(36).slice(2, 7);
    var rDefs = makeEl('defs');
    var cPat = makeEl('pattern', { id: 'cv-conc-' + rUid, width: 9, height: 9, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' });
    cPat.appendChild(makeEl('line', { x1: 0, y1: 0, x2: 0, y2: 9, stroke: isDark ? 'rgba(148,163,184,0.22)' : 'rgba(15,23,42,0.14)', 'stroke-width': '1' }));
    rDefs.appendChild(cPat);
    svg.appendChild(rDefs);
    var concG = makeEl('g', { opacity: '1' });
    concG.appendChild(makeEl('rect', {
      x: rx.toFixed(1), y: ry.toFixed(1), width: drawW.toFixed(1), height: drawH.toFixed(1),
      fill: isDark ? '#1E293B' : '#E2E8F0', stroke: c.ink, 'stroke-width': '2',
    }));
    concG.appendChild(makeEl('rect', {
      x: rx.toFixed(1), y: ry.toFixed(1), width: drawW.toFixed(1), height: drawH.toFixed(1),
      fill: 'url(#cv-conc-' + rUid + ')',
    }));
    // Subtle aggregate dots inside concrete
    for (var ag = 0; ag < 18; ag++) {
      var ax = rx + 10 + ((ag * 37) % Math.max(12, Math.floor(drawW - 20)));
      var ay = ry + 12 + ((ag * 53) % Math.max(12, Math.floor(drawH - 24)));
      concG.appendChild(makeEl('circle', { cx: ax.toFixed(1), cy: ay.toFixed(1), r: '1.3', fill: c.muted, opacity: '0.35' }));
    }
    svg.appendChild(concG);

    // Closed stirrup (đai kín)
    var covPx = Math.max(7, m.coverMm * scale);
    var stX = rx + covPx, stY = ry + covPx;
    var stW = Math.max(16, drawW - 2 * covPx);
    var stH = Math.max(16, drawH - 2 * covPx);
    var stirrupG = makeEl('g', { opacity: '0' });
    stirrupG.appendChild(makeEl('rect', {
      x: stX.toFixed(1), y: stY.toFixed(1), width: stW.toFixed(1), height: stH.toFixed(1),
      rx: 6, fill: 'none', stroke: '#0D9488', 'stroke-width': '2.4',
    }));
    // 135-degree seismic hook at top-right corner
    stirrupG.appendChild(makeEl('line', {
      x1: (stX + stW - 3).toFixed(1), y1: (stY + 3).toFixed(1),
      x2: (stX + stW - 14).toFixed(1), y2: (stY + 14).toFixed(1),
      stroke: '#0D9488', 'stroke-width': '2.2', 'stroke-linecap': 'round',
    }));
    svg.appendChild(stirrupG);

    // Rebar circles (top compression + bottom tension)
    var barEls = [];
    var rBotPx = clamp((m.dBot / 2) * scale * 1.45, 4.5, 8.5);
    var rTopPx = clamp((m.dTop / 2) * scale * 1.45, 3.8, 7.2);

    function placeRow(n, rPx, yPos, color) {
      if (n <= 0) return;
      var pad = rPx + 4;
      var xStart = stX + pad;
      var xEnd = stX + stW - pad;
      for (var i = 0; i < n; i++) {
        var bx = n === 1 ? (xStart + xEnd) / 2 : xStart + (i / (n - 1)) * (xEnd - xStart);
        var circle = makeEl('circle', {
          cx: bx.toFixed(1), cy: yPos.toFixed(1), r: '0',
          fill: color, stroke: isDark ? '#0F172A' : '#FFFFFF', 'stroke-width': '1.2',
        });
        svg.appendChild(circle);
        barEls.push({ el: circle, r: rPx, idx: barEls.length });
      }
    }
    placeRow(m.nTop, rTopPx, stY + rTopPx + 3, '#2563EB');
    placeRow(m.nBot, rBotPx, stY + stH - rBotPx - 3, '#DC2626');

    // Dimension lines (b, h, h0)
    var dimG = makeEl('g', { opacity: '0' });
    // Bottom width b
    dimG.appendChild(makeEl('line', { x1: rx, y1: ry + drawH + 16, x2: rx + drawW, y2: ry + drawH + 16, stroke: c.muted, 'stroke-width': '1.2' }));
    dimG.appendChild(makeEl('text', { x: rx + drawW / 2, y: ry + drawH + 30, 'text-anchor': 'middle', fill: c.ink, 'font-size': '10', 'font-weight': '800' }, 'b = ' + m.bMm + ' mm'));
    // Left height h
    dimG.appendChild(makeEl('line', { x1: rx - 16, y1: ry, x2: rx - 16, y2: ry + drawH, stroke: c.muted, 'stroke-width': '1.2' }));
    dimG.appendChild(makeEl('text', {
      x: rx - 24, y: ry + drawH / 2, 'text-anchor': 'middle', fill: c.ink, 'font-size': '10', 'font-weight': '800',
      transform: 'rotate(-90 ' + (rx - 24).toFixed(1) + ' ' + (ry + drawH / 2).toFixed(1) + ')',
    }, 'h = ' + m.hMm + ' mm'));
    // Effective depth h0 indicator on right of section
    var botCenterY = stY + stH - rBotPx - 3;
    dimG.appendChild(makeEl('line', { x1: rx + drawW + 14, y1: ry, x2: rx + drawW + 14, y2: botCenterY, stroke: '#DC2626', 'stroke-width': '1.3' }));
    dimG.appendChild(makeEl('line', { x1: rx + drawW, y1: botCenterY, x2: rx + drawW + 18, y2: botCenterY, stroke: '#DC2626', 'stroke-width': '1', 'stroke-dasharray': '2 2' }));
    dimG.appendChild(makeEl('text', { x: rx + drawW + 20, y: (ry + botCenterY) / 2 + 3, fill: '#DC2626', 'font-size': '9.2', 'font-weight': '800' }, 'h₀=' + m.h0Mm));
    svg.appendChild(dimG);

    // Right Engineering Calculation Panel (x: 278..524)
    var panelG = makeEl('g', { opacity: '0' });
    panelG.appendChild(makeEl('rect', { x: 278, y: 42, width: 246, height: 248, rx: 10, fill: c.panel, stroke: c.border, 'stroke-width': '1' }));

    panelG.appendChild(makeEl('text', { x: 294, y: 64, fill: c.accent, 'font-size': '10', 'font-weight': '800' }, 'KIỂM TOÁN CỐT THÉP TỰ ĐỘNG'));

    var rows = [
      ['Thép chịu kéo (dưới):', m.nBot + 'Ø' + m.dBot + ' → As = ' + m.asBotMm2.toFixed(1) + ' mm²', '#DC2626'],
      ['Thép cấu tạo (trên):', m.nTop + 'Ø' + m.dTop + ' → A\'s = ' + m.asTopMm2.toFixed(1) + ' mm²', '#2563EB'],
      ['Cốt đai & Lớp bảo vệ:', 'Ø' + m.stirrupD + 'a' + stirrupSpacing + ' · a_bv = ' + m.coverMm + ' mm', '#0D9488'],
      ['Chiều cao làm việc h₀:', 'h - a = ' + m.h0Mm + ' mm', c.ink],
    ];
    rows.forEach(function (rw, idx) {
      var y = 88 + idx * 32;
      panelG.appendChild(makeEl('text', { x: 294, y: y, fill: c.muted, 'font-size': '9.2', 'font-weight': '700' }, rw[0]));
      panelG.appendChild(makeEl('text', { x: 294, y: y + 14, fill: rw[2], 'font-size': '10.6', 'font-weight': '800' }, rw[1]));
    });

    // Reinforcement ratio μ% gauge
    var gaugeY = 224;
    var gaugeW = 214;
    panelG.appendChild(makeEl('text', { x: 294, y: gaugeY - 6, fill: c.ink, 'font-size': '10.2', 'font-weight': '800' },
      'Hàm lượng thép μ = As/(b·h₀) = ' + m.muPct.toFixed(2) + '%'));
    panelG.appendChild(makeEl('rect', { x: 294, y: gaugeY, width: gaugeW, height: 12, rx: 6, fill: isDark ? '#1E293B' : '#E2E8F0' }));
    // Safe zone [muMin, muMax] mapped on 0..3.5% scale
    var maxScale = 3.5;
    var safeX = 294 + (m.muMinPct / maxScale) * gaugeW;
    var safeW = ((m.muMaxPct - m.muMinPct) / maxScale) * gaugeW;
    panelG.appendChild(makeEl('rect', { x: safeX.toFixed(1), y: gaugeY, width: safeW.toFixed(1), height: 12, rx: 4, fill: 'rgba(5,150,105,0.28)' }));

    var muColor = m.status === 'OK' ? c.ok : c.bad;
    var fillW = clamp(m.muPct / maxScale, 0.02, 1) * gaugeW;
    var muFillRect = makeEl('rect', { x: 294, y: gaugeY, width: '0', height: 12, rx: 6, fill: muColor });
    panelG.appendChild(muFillRect);

    var badgeText = m.status === 'OK'
      ? '✓ ĐẠT CHUẨN TCVN 5574 (' + m.muMinPct + '% ≤ μ ≤ ' + m.muMaxPct + '%)'
      : m.status === 'LOW'
        ? '⚠ THIẾU THÉP (μ < ' + m.muMinPct + '%) — NGUY CƠ PHÁ HOẠI DÒN'
        : '⚠ QUÁ THÉP (μ > ' + m.muMaxPct + '%) — NGUY CƠ VỠ NÉN BÊ TÔNG';
    panelG.appendChild(makeEl('rect', { x: 294, y: 250, width: 214, height: 26, rx: 6, fill: m.status === 'OK' ? 'rgba(5,150,105,0.14)' : 'rgba(220,38,38,0.14)', stroke: muColor, 'stroke-width': '1' }));
    panelG.appendChild(makeEl('text', { x: 401, y: 266.5, 'text-anchor': 'middle', fill: muColor, 'font-size': '8.8', 'font-weight': '800' }, badgeText));
    svg.appendChild(panelG);

    host.appendChild(svg);

    function setProgress(p) {
      var cl = clamp(Number(p) || 0, 0, 1);
      stirrupG.setAttribute('opacity', (0.35 + 0.65 * clamp(cl / 0.20, 0, 1)).toFixed(2));
      barEls.forEach(function (b) {
        var loc = clamp((cl + 0.10 - b.idx * 0.03) / 0.22, 0.25, 1);
        b.el.setAttribute('r', (b.r * loc).toFixed(1));
      });
      dimG.setAttribute('opacity', clamp((cl + 0.15) / 0.40, 0.2, 1).toFixed(2));
      var pLoc = clamp((cl + 0.10) / 0.45, 0.25, 1);
      panelG.setAttribute('opacity', pLoc.toFixed(2));
      muFillRect.setAttribute('width', (fillW * clamp((cl - 0.12) / 0.55, 0.05, 1)).toFixed(1));
    }
    setProgress(0.92);
    return { setProgress: setProgress, update: setProgress, metrics: m };
  }

  // ---- 3. Signalized 4-Way Traffic Intersection Simulator ----
  function intersectionSim(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    var isDark = detectDark(opts, host);
    var c = themeColors(isDark);

    var cycleSec = Math.max(20, Number(opts && opts.cycleSec) || 60);
    var yellowSec = Math.max(2, Number(opts && opts.yellowSec) || 4);
    var greenNS = Math.max(6, Number(opts && opts.greenNS) || Math.round((cycleSec - 2 * yellowSec) / 2));
    var greenEW = Math.max(6, Number(opts && opts.greenEW) || (cycleSec - greenNS - 2 * yellowSec));
    var flowNS = Number(opts && opts.flowNS) || 1280;
    var flowEW = Number(opts && opts.flowEW) || 960;
    var title = (opts && opts.title) || 'Mô phỏng Nút giao Đèn tín hiệu 2 Pha';

    var vbW = 540, vbH = 310;
    host.innerHTML = '';
    var svg = makeEl('svg', {
      viewBox: '0 0 ' + vbW + ' ' + vbH,
      width: '100%',
      height: '100%',
      preserveAspectRatio: 'xMidYMid meet',
      style: 'display:block;border-radius:12px;background:' + c.bg + ';border:1px solid ' + c.border + ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });

    // Technical 45-degree CAD section hatching patterns (ported from lemo-opuscar blueprint/draw.js)
    var hUid = Math.random().toString(36).slice(2, 7);
    var defs = makeEl('defs');
    var soilPat = makeEl('pattern', { id: 'cv-soil-' + hUid, width: 10, height: 10, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' });
    soilPat.appendChild(makeEl('line', { x1: 0, y1: 0, x2: 0, y2: 10, stroke: isDark ? 'rgba(226,232,240,0.22)' : 'rgba(120,90,58,0.28)', 'stroke-width': '1.1' }));
    soilPat.appendChild(makeEl('line', { x1: 5, y1: 0, x2: 5, y2: 10, stroke: isDark ? 'rgba(226,232,240,0.12)' : 'rgba(120,90,58,0.16)', 'stroke-width': '0.8', 'stroke-dasharray': '2 2' }));
    defs.appendChild(soilPat);
    var hatchPat = makeEl('pattern', { id: 'cv-hatch-' + hUid, width: 8, height: 8, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' });
    hatchPat.appendChild(makeEl('line', { x1: 0, y1: 0, x2: 0, y2: 8, stroke: isDark ? 'rgba(255,255,255,0.28)' : 'rgba(15,23,42,0.2)', 'stroke-width': '1' }));
    defs.appendChild(hatchPat);
    svg.appendChild(defs);

    svg.appendChild(makeEl('text', { x: 16, y: 22, fill: c.ink, 'font-size': '11.5', 'font-weight': '800' }, safeTrunc(title, 38)));
    var clockLbl = makeEl('text', { x: vbW - 16, y: 22, 'text-anchor': 'end', fill: c.accent, 'font-size': '10.5', 'font-weight': '800' }, 'Chu kỳ C = ' + cycleSec + 's');
    svg.appendChild(clockLbl);

    // Intersection square canvas on left (cx=170, cy=168, size=250x250)
    var ix = 170, iy = 168, roadW = 72;
    var clipId = 'int-clip-' + Math.floor(Math.random() * 1e6);
    var defs = makeEl('defs');
    var clip = makeEl('clipPath', { id: clipId });
    clip.appendChild(makeEl('rect', { x: 24, y: 38, width: 292, height: 256, rx: 10 }));
    defs.appendChild(clip);
    svg.appendChild(defs);

    var mapG = makeEl('g', { 'clip-path': 'url(#' + clipId + ')' });
    // Urban block background
    mapG.appendChild(makeEl('rect', { x: 24, y: 38, width: 292, height: 256, fill: isDark ? '#13211B' : '#DCFCE7' }));
    // Asphalt roads
    mapG.appendChild(makeEl('rect', { x: ix - roadW / 2, y: 38, width: roadW, height: 256, fill: '#334155' }));
    mapG.appendChild(makeEl('rect', { x: 24, y: iy - roadW / 2, width: 292, height: roadW, fill: '#334155' }));

    // Center dashed lane dividers
    mapG.appendChild(makeEl('line', { x1: ix, y1: 38, x2: ix, y2: iy - roadW / 2 - 14, stroke: '#FACC15', 'stroke-width': '1.6', 'stroke-dasharray': '7 5' }));
    mapG.appendChild(makeEl('line', { x1: ix, y1: iy + roadW / 2 + 14, x2: ix, y2: 294, stroke: '#FACC15', 'stroke-width': '1.6', 'stroke-dasharray': '7 5' }));
    mapG.appendChild(makeEl('line', { x1: 24, y1: iy, x2: ix - roadW / 2 - 14, y2: iy, stroke: '#FACC15', 'stroke-width': '1.6', 'stroke-dasharray': '7 5' }));
    mapG.appendChild(makeEl('line', { x1: ix + roadW / 2 + 14, y1: iy, x2: 316, y2: iy, stroke: '#FACC15', 'stroke-width': '1.6', 'stroke-dasharray': '7 5' }));

    // Stop lines
    mapG.appendChild(makeEl('line', { x1: ix - roadW / 2 + 2, y1: iy - roadW / 2 - 8, x2: ix - 2, y2: iy - roadW / 2 - 8, stroke: '#FFFFFF', 'stroke-width': '2.5' }));
    mapG.appendChild(makeEl('line', { x1: ix + 2, y1: iy + roadW / 2 + 8, x2: ix + roadW / 2 - 2, y2: iy + roadW / 2 + 8, stroke: '#FFFFFF', 'stroke-width': '2.5' }));
    mapG.appendChild(makeEl('line', { x1: ix - roadW / 2 - 8, y1: iy + 2, x2: ix - roadW / 2 - 8, y2: iy + roadW / 2 - 2, stroke: '#FFFFFF', 'stroke-width': '2.5' }));
    mapG.appendChild(makeEl('line', { x1: ix + roadW / 2 + 8, y1: iy - roadW / 2 + 2, x2: ix + roadW / 2 + 8, y2: iy - 2, stroke: '#FFFFFF', 'stroke-width': '2.5' }));

    // Vehicles (4 NS cars + 4 EW cars)
    function makeCar(w, h, color) {
      return makeEl('rect', { x: 0, y: 0, width: w, height: h, rx: 3, fill: color, stroke: '#0F172A', 'stroke-width': '0.9' });
    }
    var nsCars = [
      { el: makeCar(12, 22, '#38BDF8'), laneX: ix - 22, dir: 1, baseOffset: 0 },
      { el: makeCar(12, 22, '#60A5FA'), laneX: ix - 22, dir: 1, baseOffset: 34 },
      { el: makeCar(12, 22, '#22D3EE'), laneX: ix + 10, dir: -1, baseOffset: 8 },
      { el: makeCar(12, 26, '#F59E0B'), laneX: ix + 10, dir: -1, baseOffset: 44 },
    ];
    var ewCars = [
      { el: makeCar(22, 12, '#F472B6'), laneY: iy + 10, dir: 1, baseOffset: 4 },
      { el: makeCar(22, 12, '#FB7185'), laneY: iy + 10, dir: 1, baseOffset: 38 },
      { el: makeCar(22, 12, '#A78BFA'), laneY: iy - 22, dir: -1, baseOffset: 10 },
      { el: makeCar(26, 12, '#34D399'), laneY: iy - 22, dir: -1, baseOffset: 46 },
    ];
    nsCars.concat(ewCars).forEach(function (car) { mapG.appendChild(car.el); });

    // Traffic light indicators at 2 diagonal corners
    function makeSignalBox(x, y) {
      var g = makeEl('g');
      g.appendChild(makeEl('rect', { x: x, y: y, width: 14, height: 34, rx: 4, fill: '#0F172A', stroke: '#94A3B8', 'stroke-width': '1' }));
      var r = makeEl('circle', { cx: x + 7, cy: y + 7, r: 3.5, fill: '#334155' });
      var yel = makeEl('circle', { cx: x + 7, cy: y + 17, r: 3.5, fill: '#334155' });
      var gr = makeEl('circle', { cx: x + 7, cy: y + 27, r: 3.5, fill: '#334155' });
      g.appendChild(r); g.appendChild(yel); g.appendChild(gr);
      mapG.appendChild(g);
      return { r: r, y: yel, g: gr };
    }
    var sigNS = makeSignalBox(ix - roadW / 2 - 20, iy - roadW / 2 - 38);
    var sigEW = makeSignalBox(ix + roadW / 2 + 6, iy + roadW / 2 + 4);

    svg.appendChild(mapG);
    svg.appendChild(makeEl('rect', { x: 24, y: 38, width: 292, height: 256, rx: 10, fill: 'none', stroke: c.border, 'stroke-width': '1.2' }));

    // Right Telemetry Panel (x: 332..524)
    svg.appendChild(makeEl('rect', { x: 332, y: 38, width: 192, height: 256, rx: 10, fill: c.panel, stroke: c.border, 'stroke-width': '1' }));
    svg.appendChild(makeEl('text', { x: 346, y: 60, fill: c.accent, 'font-size': '10', 'font-weight': '800' }, 'ĐIỀU KHIỂN PHA ĐÈN'));

    var phaseBadge = makeEl('rect', { x: 346, y: 70, width: 164, height: 30, rx: 6, fill: 'rgba(5,150,105,0.16)', stroke: '#059669', 'stroke-width': '1.2' });
    var phaseText = makeEl('text', { x: 428, y: 89, 'text-anchor': 'middle', fill: '#059669', 'font-size': '10.2', 'font-weight': '800' }, 'PHA 1: BẮC–NAM XANH');
    svg.appendChild(phaseBadge);
    svg.appendChild(phaseText);

    // Phase timeline bar
    var barX = 346, barY = 114, barW = 164;
    var wG1 = (greenNS / cycleSec) * barW;
    var wY1 = (yellowSec / cycleSec) * barW;
    var wG2 = (greenEW / cycleSec) * barW;
    var wY2 = Math.max(4, barW - wG1 - wY1 - wG2);
    svg.appendChild(makeEl('rect', { x: barX, y: barY, width: wG1.toFixed(1), height: 10, rx: 2, fill: '#10B981' }));
    svg.appendChild(makeEl('rect', { x: (barX + wG1).toFixed(1), y: barY, width: wY1.toFixed(1), height: 10, fill: '#F59E0B' }));
    svg.appendChild(makeEl('rect', { x: (barX + wG1 + wY1).toFixed(1), y: barY, width: wG2.toFixed(1), height: 10, fill: '#3B82F6' }));
    svg.appendChild(makeEl('rect', { x: (barX + wG1 + wY1 + wG2).toFixed(1), y: barY, width: wY2.toFixed(1), height: 10, rx: 2, fill: '#F59E0B' }));
    var playhead = makeEl('line', { x1: barX, y1: barY - 4, x2: barX, y2: barY + 14, stroke: '#EF4444', 'stroke-width': '2.2' });
    svg.appendChild(playhead);

    var capNS = Math.round(1800 * (greenNS / cycleSec) * 2);
    var capEW = Math.round(1800 * (greenEW / cycleSec) * 2);
    var vcNS = flowNS / Math.max(1, capNS);
    var vcEW = flowEW / Math.max(1, capEW);

    var stats = [
      ['Trục Bắc–Nam (NS):', flowNS + ' PCU/h · Xanh ' + greenNS + 's'],
      ['Độ bão hòa v/c (NS):', vcNS.toFixed(2) + (vcNS < 0.85 ? ' (Thông thoáng)' : ' (Cận bão hòa)')],
      ['Trục Đông–Tây (EW):', flowEW + ' PCU/h · Xanh ' + greenEW + 's'],
      ['Độ bão hòa v/c (EW):', vcEW.toFixed(2) + (vcEW < 0.85 ? ' (Thông thoáng)' : ' (Cận bão hòa)')],
    ];
    stats.forEach(function (st, idx) {
      var y = 148 + idx * 34;
      svg.appendChild(makeEl('text', { x: 346, y: y, fill: c.muted, 'font-size': '9.2', 'font-weight': '700' }, st[0]));
      svg.appendChild(makeEl('text', { x: 346, y: y + 14, fill: c.ink, 'font-size': '10.2', 'font-weight': '800' }, st[1]));
    });

    host.appendChild(svg);

    function setLamp(sig, state) {
      sig.r.setAttribute('fill', state === 'red' ? '#EF4444' : '#334155');
      sig.y.setAttribute('fill', state === 'yellow' ? '#F59E0B' : '#334155');
      sig.g.setAttribute('fill', state === 'green' ? '#10B981' : '#334155');
    }

    function setProgress(p) {
      var cl = clamp(Number(p) || 0, 0, 1);
      var t = cl * cycleSec;
      var nsState = 'red', ewState = 'red';
      if (t < greenNS) {
        nsState = 'green'; ewState = 'red';
        phaseText.textContent = 'PHA 1: BẮC–NAM XANH';
        phaseText.setAttribute('fill', '#059669');
        phaseBadge.setAttribute('stroke', '#059669');
      } else if (t < greenNS + yellowSec) {
        nsState = 'yellow'; ewState = 'red';
        phaseText.textContent = 'PHA 1: CHUYỂN VÀNG';
        phaseText.setAttribute('fill', '#D97706');
        phaseBadge.setAttribute('stroke', '#D97706');
      } else if (t < greenNS + yellowSec + greenEW) {
        nsState = 'red'; ewState = 'green';
        phaseText.textContent = 'PHA 2: ĐÔNG–TÂY XANH';
        phaseText.setAttribute('fill', '#2563EB');
        phaseBadge.setAttribute('stroke', '#2563EB');
      } else {
        nsState = 'red'; ewState = 'yellow';
        phaseText.textContent = 'PHA 2: CHUYỂN VÀNG';
        phaseText.setAttribute('fill', '#D97706');
        phaseBadge.setAttribute('stroke', '#D97706');
      }
      setLamp(sigNS, nsState);
      setLamp(sigEW, ewState);
      clockLbl.textContent = 't = ' + t.toFixed(1) + 's / C = ' + cycleSec + 's';
      var px = barX + cl * barW;
      playhead.setAttribute('x1', px.toFixed(1));
      playhead.setAttribute('x2', px.toFixed(1));

      // Move cars on green axis; hold cars behind stop line on red axis
      var nsDrive = Math.min(t, greenNS + yellowSec * 0.5) * 8.5;
      var ewDrive = Math.max(0, t - greenNS - yellowSec) * 8.5;

      nsCars.forEach(function (car, idx) {
        var pos;
        if (car.dir === 1) {
          pos = nsState === 'red' ? (iy - roadW / 2 - 34 - idx * 30) : (42 + ((nsDrive + car.baseOffset * 2) % 244));
        } else {
          pos = nsState === 'red' ? (iy + roadW / 2 + 14 + (idx - 2) * 32) : (276 - ((nsDrive + car.baseOffset * 2) % 244));
        }
        car.el.setAttribute('x', car.laneX.toFixed(1));
        car.el.setAttribute('y', pos.toFixed(1));
      });
      ewCars.forEach(function (car, idx) {
        var pos;
        if (car.dir === 1) {
          pos = ewState === 'red' ? (ix - roadW / 2 - 36 - idx * 30) : (26 + ((ewDrive + car.baseOffset * 2) % 280));
        } else {
          pos = ewState === 'red' ? (ix + roadW / 2 + 14 + (idx - 2) * 32) : (292 - ((ewDrive + car.baseOffset * 2) % 280));
        }
        car.el.setAttribute('x', pos.toFixed(1));
        car.el.setAttribute('y', car.laneY.toFixed(1));
      });
    }
    setProgress(0.35);
    return { setProgress: setProgress, update: setProgress, metrics: { vcNS: vcNS, vcEW: vcEW } };
  }

  // ---- 4. Urban Hydraulic Network (Water Supply Pressure Net / Storm Drainage HGL) ----
  function hydraulicNet(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    var isDark = detectDark(opts, host);
    var c = themeColors(isDark);
    var mode = (opts && opts.mode) === 'drainage' ? 'drainage' : 'water-supply';

    var vbW = 540, vbH = 310;
    host.innerHTML = '';
    var svg = makeEl('svg', {
      viewBox: '0 0 ' + vbW + ' ' + vbH,
      width: '100%',
      height: '100%',
      preserveAspectRatio: 'xMidYMid meet',
      style: 'display:block;border-radius:12px;background:' + c.bg + ';border:1px solid ' + c.border + ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });

    // Technical 45-degree CAD section hatching patterns (ported from lemo-opuscar blueprint/draw.js)
    var hUid = Math.random().toString(36).slice(2, 7);
    var defs = makeEl('defs');
    var soilPat = makeEl('pattern', { id: 'cv-soil-' + hUid, width: 10, height: 10, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' });
    soilPat.appendChild(makeEl('line', { x1: 0, y1: 0, x2: 0, y2: 10, stroke: isDark ? 'rgba(226,232,240,0.22)' : 'rgba(120,90,58,0.28)', 'stroke-width': '1.1' }));
    soilPat.appendChild(makeEl('line', { x1: 5, y1: 0, x2: 5, y2: 10, stroke: isDark ? 'rgba(226,232,240,0.12)' : 'rgba(120,90,58,0.16)', 'stroke-width': '0.8', 'stroke-dasharray': '2 2' }));
    defs.appendChild(soilPat);
    var hatchPat = makeEl('pattern', { id: 'cv-hatch-' + hUid, width: 8, height: 8, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' });
    hatchPat.appendChild(makeEl('line', { x1: 0, y1: 0, x2: 0, y2: 8, stroke: isDark ? 'rgba(255,255,255,0.28)' : 'rgba(15,23,42,0.2)', 'stroke-width': '1' }));
    defs.appendChild(hatchPat);
    svg.appendChild(defs);

    if (mode === 'drainage') {
      var titleD = (opts && opts.title) || 'Trắc dọc Thoát nước Đô thị & Đường áp suất HGL (SWMM)';
      var rainMmH = Number(opts && opts.rainMmH) || 95;
      var rawManholes = (opts && Array.isArray(opts.manholes) && opts.manholes.length >= 2)
        ? opts.manholes.slice(0, 6)
        : [
            { id: 'HG-1', x: 74, groundM: 5.2, invertM: 2.8, hglM: 4.5, dn: 600 },
            { id: 'HG-2', x: 196, groundM: 4.9, invertM: 2.3, hglM: 5.1, dn: 800 },
            { id: 'HG-3', x: 326, groundM: 4.7, invertM: 1.8, hglM: 4.1, dn: 1000 },
            { id: 'Cửa xả', x: 462, groundM: 4.4, invertM: 1.3, hglM: 2.6, dn: 1200 },
          ];
      var manholes = rawManholes.map(function (mh, idx) {
        var rawX = Number(mh.x);
        var autoX = 74 + (idx / Math.max(1, rawManholes.length - 1)) * 388;
        var gM = Number(mh.groundM !== undefined ? mh.groundM : (mh.ground !== undefined ? mh.ground : 5.0 - idx * 0.25));
        var iM = Number(mh.invertM !== undefined ? mh.invertM : (mh.invert !== undefined ? mh.invert : gM - 2.4));
        var hM = Number(mh.hglM !== undefined ? mh.hglM : (mh.hgl !== undefined ? mh.hgl : gM - 0.5));
        return {
          id: safeTrunc(mh.id || mh.name || mh.label || ('HG-' + (idx + 1)), 12),
          x: Number.isFinite(rawX) && rawX >= 40 && rawX <= 500 ? rawX : autoX,
          groundM: gM,
          invertM: iM,
          hglM: hM,
          dn: Number(mh.dn || mh.diameter || (600 + idx * 200)),
        };
      });
      svg.appendChild(makeEl('text', { x: 16, y: 22, fill: c.ink, 'font-size': '11.2', 'font-weight': '800' }, safeTrunc(titleD, 38)));
      svg.appendChild(makeEl('text', { x: vbW - 16, y: 22, 'text-anchor': 'end', fill: isDark ? '#38BDF8' : '#0284C7', 'font-size': '10', 'font-weight': '800' }, 'Cường độ mưa I = ' + rainMmH + ' mm/h'));

      var maxElev = -Infinity, minElev = Infinity;
      manholes.forEach(function (mh) {
        maxElev = Math.max(maxElev, mh.groundM + 0.9, mh.hglM + 0.6);
        minElev = Math.min(minElev, mh.invertM - 0.9);
      });
      if (!Number.isFinite(maxElev) || !Number.isFinite(minElev) || maxElev - minElev < 2) {
        maxElev = 6.2; minElev = 0.4;
      }
      function ey(m) { return 260 - ((m - minElev) / (maxElev - minElev)) * 204; }

      // Ground surface line
      var gPts = manholes.map(function (mh) { return mh.x + ',' + ey(mh.groundM).toFixed(1); }).join(' ');
      svg.appendChild(makeEl('polyline', { points: gPts, fill: 'none', stroke: '#65A30D', 'stroke-width': '2.6' }));

      // Sewer pipes
      for (var i = 0; i < manholes.length - 1; i++) {
        var a = manholes[i], b = manholes[i + 1];
        var pH = 12 + i * 3;
        svg.appendChild(makeEl('polygon', {
          points: a.x + ',' + (ey(a.invertM) - pH).toFixed(1) + ' ' + b.x + ',' + (ey(b.invertM) - pH).toFixed(1) + ' ' + b.x + ',' + ey(b.invertM).toFixed(1) + ' ' + a.x + ',' + ey(a.invertM).toFixed(1),
          fill: isDark ? '#334155' : '#94A3B8', stroke: c.ink, 'stroke-width': '1.2',
        }));
        svg.appendChild(makeEl('text', {
          x: ((a.x + b.x) / 2).toFixed(1), y: (ey((a.invertM + b.invertM) / 2) + 15).toFixed(1),
          'text-anchor': 'middle', fill: c.muted, 'font-size': '9', 'font-weight': '800',
        }, 'D' + (a.dn || 800)));
      }

      // Manhole shafts & HGL water column
      var waterCols = [];
      manholes.forEach(function (mh) {
        var gy = ey(mh.groundM), iy = ey(mh.invertM);
        svg.appendChild(makeEl('rect', { x: mh.x - 10, y: gy.toFixed(1), width: 20, height: (iy - gy).toFixed(1), fill: c.panel, stroke: c.ink, 'stroke-width': '1.4' }));
        var flooded = mh.hglM > mh.groundM;
        var wRect = makeEl('rect', { x: mh.x - 8, y: iy.toFixed(1), width: 16, height: '0', fill: flooded ? '#EF4444' : '#0284C7', opacity: '0.78' });
        svg.appendChild(wRect);
        waterCols.push({ el: wRect, iy: iy, targetY: ey(Math.min(mh.hglM, mh.groundM + 0.35)), flooded: flooded, mh: mh });
        svg.appendChild(makeEl('text', { x: mh.x, y: gy - 8, 'text-anchor': 'middle', fill: flooded ? '#DC2626' : c.ink, 'font-size': '9.5', 'font-weight': '800' },
          mh.id + (flooded ? ' (NGẬP!)' : '')));
      });

      var hglPath = makeEl('polyline', { points: '', fill: 'none', stroke: '#0284C7', 'stroke-width': '2.4', 'stroke-dasharray': '5 3' });
      svg.appendChild(hglPath);
      svg.appendChild(makeEl('text', { x: 16, y: vbH - 12, fill: c.muted, 'font-size': '9.2', 'font-weight': '700' },
        'Đường nét đứt xanh: Đường mực nước áp lực HGL · Đỏ: Hố ga tràn mặt đường khi HGL > Cốt mặt đất'));
      host.appendChild(svg);

      function setProgressD(p) {
        var cl = clamp(Number(p) || 0, 0, 1);
        var rise = clamp(cl / 0.78, 0, 1);
        var pts = [];
        waterCols.forEach(function (wc) {
          var curY = wc.iy - (wc.iy - wc.targetY) * rise;
          wc.el.setAttribute('y', curY.toFixed(1));
          wc.el.setAttribute('height', Math.max(0, wc.iy - curY).toFixed(1));
          pts.push(wc.mh.x + ',' + curY.toFixed(1));
        });
        hglPath.setAttribute('points', pts.join(' '));
      }
      setProgressD(0.9);
      return { setProgress: setProgressD, update: setProgressD };
    }

    // Water-supply looped network (EPANET-style) — supports both numeric indices & string node IDs + dynamic updateNode()
    var titleW = (opts && opts.title) || 'Mạng lưới Cấp nước Đô thị & Áp lực Nút (EPANET)';
    var minP = Number(opts && opts.minPressureM) || 15;
    var rawNodes = (opts && Array.isArray(opts.nodes) && opts.nodes.length >= 2)
      ? opts.nodes
      : [
          { id: 'Trạm bơm', x: 64, y: 158, elevM: 4, headM: 44, isPump: true },
          { id: 'N1', x: 186, y: 86, elevM: 8, headM: 37 },
          { id: 'N2', x: 186, y: 230, elevM: 6, headM: 35 },
          { id: 'N3', x: 332, y: 86, elevM: 12, headM: 31 },
          { id: 'N4', x: 332, y: 230, elevM: 10, headM: 28 },
          { id: 'N5 (Cuối tuyến)', x: 462, y: 158, elevM: 16, headM: 28 },
        ];

    // Normalize node coordinates & aliases (elevation/elevM, head/headM, label/id, source/pump)
    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    var nodes = rawNodes.map(function (nd, idx) {
      var nx = Number(nd.x);
      var ny = Number(nd.y);
      if (!Number.isFinite(nx) || !Number.isFinite(ny)) {
        var col = Math.floor(idx / 2);
        var row = idx % 2;
        nx = 72 + col * 130;
        ny = idx === 0 ? 158 : (row === 1 ? 92 : 224);
      }
      minX = Math.min(minX, nx); maxX = Math.max(maxX, nx);
      minY = Math.min(minY, ny); maxY = Math.max(maxY, ny);
      var elevM = Number(nd.elevM !== undefined ? nd.elevM : (nd.elevation !== undefined ? nd.elevation : (nd.z !== undefined ? nd.z : 5)));
      var headM = Number(nd.headM !== undefined ? nd.headM : (nd.head !== undefined ? nd.head : (nd.h !== undefined ? nd.h : elevM + 20)));
      var isPump = Boolean(nd.isPump || nd.type === 'pump' || nd.type === 'source' || nd.type === 'tank' || nd.type === 'reservoir');
      return {
        id: String(nd.id !== undefined ? nd.id : ('N' + (idx + 1))),
        label: String(nd.label || nd.name || nd.id || ('N' + (idx + 1))),
        rawX: nx,
        rawY: ny,
        x: nx,
        y: ny,
        elevM: elevM,
        headM: headM,
        isPump: isPump,
      };
    });
    // Fit nicely across 540x310 plot zone (x: 58..480, y: 86..228)
    var spanX = Math.max(1, maxX - minX);
    var spanY = Math.max(1, maxY - minY);
    nodes.forEach(function (nd) {
      nd.x = nodes.length > 1 && spanX > 1 ? (58 + ((nd.rawX - minX) / spanX) * 422) : 270;
      nd.y = nodes.length > 1 && spanY > 1 ? (86 + ((nd.rawY - minY) / spanY) * 142) : 157;
    });

    var nodeById = {};
    nodes.forEach(function (nd) { nodeById[nd.id] = nd; });
    function resolveNode(ref) {
      if (typeof ref === 'number') return nodes[ref] || null;
      if (nodeById[String(ref)]) return nodeById[String(ref)];
      var idx = Number(ref);
      return Number.isFinite(idx) && nodes[idx] ? nodes[idx] : null;
    }

    var pipes = (opts && Array.isArray(opts.pipes) && opts.pipes.length)
      ? opts.pipes
      : [
          { from: 0, to: 1, dn: 300, q: 72 },
          { from: 0, to: 2, dn: 300, q: 64 },
          { from: 1, to: 2, dn: 200, q: 14 },
          { from: 1, to: 3, dn: 250, q: 48 },
          { from: 2, to: 4, dn: 250, q: 42 },
          { from: 3, to: 4, dn: 150, q: 11 },
          { from: 3, to: 5, dn: 200, q: 26 },
          { from: 4, to: 5, dn: 200, q: 22 },
        ];

    svg.appendChild(makeEl('text', { x: 16, y: 22, fill: c.ink, 'font-size': '11.2', 'font-weight': '800' }, safeTrunc(titleW, 35)));
    svg.appendChild(makeEl('text', { x: vbW - 16, y: 22, 'text-anchor': 'end', fill: c.accent, 'font-size': '10', 'font-weight': '800' }, 'Áp lực tối thiểu H_min = ' + minP + ' m'));

    var particles = [];
    var pipeWidgets = [];
    pipes.forEach(function (pp) {
      var n1 = resolveNode(pp.from), n2 = resolveNode(pp.to);
      if (!n1 || !n2) return;
      var dn = Number(pp.dn !== undefined ? pp.dn : (pp.diameter !== undefined ? pp.diameter : 200));
      var q = Number(pp.q !== undefined ? pp.q : (pp.flow !== undefined ? pp.flow : (pp.flowLs !== undefined ? pp.flowLs : 20)));
      var sw = clamp(dn / 50, 2.8, 6.2);
      var lineEl = makeEl('line', { x1: n1.x.toFixed(1), y1: n1.y.toFixed(1), x2: n2.x.toFixed(1), y2: n2.y.toFixed(1), stroke: isDark ? '#1E3A5F' : '#BAE6FD', 'stroke-width': sw.toFixed(1), 'stroke-linecap': 'round' });
      svg.appendChild(lineEl);

      var midX = (n1.x + n2.x) / 2;
      var midY = (n1.y + n2.y) / 2;
      var dx = Math.abs(n2.x - n1.x);
      var dy = Math.abs(n2.y - n1.y);
      var lx = midX, ly = midY - 8;
      var useBackingPill = false;
      if (dx <= 24) {
        // Vertical interior pipe -> center with opaque pill so pipe line never slices text
        lx = midX;
        ly = midY + 3;
        useBackingPill = true;
      } else if (dy <= 24) {
        // Horizontal top/bottom pipe -> push outward away from interior
        lx = midX;
        ly = midY < 157 ? (midY - 9) : (midY + 15);
      } else {
        // Diagonal pipe -> push outward perpendicular to diagonal away from node subtitles!
        lx = midX + (midX < 269 ? -6 : 6);
        ly = midY < 157 ? (midY - 14) : (midY + 18);
        useBackingPill = true;
      }
      var pTxt = 'DN' + dn + ' (' + q + ' L/s)';
      if (useBackingPill) {
        var pw = Math.round(pTxt.length * 4.8 + 10);
        svg.appendChild(makeEl('rect', {
          x: (lx - pw / 2).toFixed(1), y: (ly - 8.5).toFixed(1), width: pw, height: 12, rx: 4,
          fill: c.bg, opacity: '0.92',
        }));
      }
      var lblEl = makeEl('text', {
        x: lx.toFixed(1), y: ly.toFixed(1),
        'text-anchor': 'middle', fill: c.muted, 'font-size': '8.1', 'font-weight': '700',
      }, pTxt);
      svg.appendChild(lblEl);
      var dot = makeEl('circle', { cx: n1.x.toFixed(1), cy: n1.y.toFixed(1), r: '3.8', fill: '#0284C7' });
      svg.appendChild(dot);
      particles.push({ el: dot, x1: n1.x, y1: n1.y, x2: n2.x, y2: n2.y });
      pipeWidgets.push({ from: n1.id, to: n2.id, dn: dn, q: q, lineEl: lineEl, lblEl: lblEl });
    });

    var nodeEls = [];
    var nodeWidgetsById = {};
    nodes.forEach(function (nd, idx) {
      var g = makeEl('g', { opacity: '1' });
      var isTopRow = nd.y < 128;
      var circ = makeEl('circle', { cx: nd.x.toFixed(1), cy: nd.y.toFixed(1), r: nd.isPump ? '19' : '17', fill: '#0369A1', stroke: c.bg, 'stroke-width': '2.4' });
      var valTxt = makeEl('text', { x: nd.x.toFixed(1), y: (nd.y + 3.2).toFixed(1), 'text-anchor': 'middle', fill: '#FFFFFF', 'font-size': '8.8', 'font-weight': '800' }, '');
      var lblY = isTopRow ? (nd.y - 33) : (nd.y - 23);
      var subY = isTopRow ? (nd.y - 21.5) : (nd.y + 29);
      var lblTxt = makeEl('text', { x: nd.x.toFixed(1), y: lblY.toFixed(1), 'text-anchor': 'middle', fill: c.ink, 'font-size': '9.2', 'font-weight': '800' }, nd.label);
      var subTxt = makeEl('text', { x: nd.x.toFixed(1), y: subY.toFixed(1), 'text-anchor': 'middle', fill: c.muted, 'font-size': '8.2', 'font-weight': '700' }, '');
      g.appendChild(circ); g.appendChild(valTxt); g.appendChild(lblTxt); g.appendChild(subTxt);
      svg.appendChild(g);

      function renderNodeState() {
        lblTxt.textContent = nd.label;
        var pressure = Math.round((Number(nd.headM) - Number(nd.elevM)) * 10) / 10;
        var low = !nd.isPump && pressure < minP;
        var col = nd.isPump ? '#0369A1' : low ? '#DC2626' : '#059669';
        circ.setAttribute('fill', col);
        valTxt.textContent = (nd.isPump && pressure <= 0 ? ('H=' + nd.headM) : (pressure + 'm'));
        subTxt.setAttribute('fill', low ? '#DC2626' : c.muted);
        subTxt.textContent = low ? ('⚠ Tụt áp (<' + minP + 'm)') : ('Z=' + nd.elevM + 'm · H=' + nd.headM + 'm');
      }
      renderNodeState();

      var widget = { el: g, idx: idx, nd: nd, render: renderNodeState };
      nodeEls.push(widget);
      nodeWidgetsById[nd.id] = widget;
    });

    // Legend
    svg.appendChild(makeEl('circle', { cx: 22, cy: vbH - 14, r: 5, fill: '#059669' }));
    svg.appendChild(makeEl('text', { x: 32, y: vbH - 10.5, fill: c.muted, 'font-size': '9.2', 'font-weight': '700' }, 'Áp lực tự do P = H - Z ≥ ' + minP + 'm (Đạt)'));
    svg.appendChild(makeEl('circle', { cx: 268, cy: vbH - 14, r: 5, fill: '#DC2626' }));
    svg.appendChild(makeEl('text', { x: 278, y: vbH - 10.5, fill: c.muted, 'font-size': '9.2', 'font-weight': '700' }, 'Cảnh báo tụt áp (< ' + minP + 'm)'));

    host.appendChild(svg);

    function updateNode(idOrIdx, patch) {
      var w = typeof idOrIdx === 'number' ? nodeEls[idOrIdx] : nodeWidgetsById[String(idOrIdx)];
      if (!w || !patch) return;
      if (patch.headM !== undefined) w.nd.headM = Number(patch.headM);
      if (patch.head !== undefined) w.nd.headM = Number(patch.head);
      if (patch.elevM !== undefined) w.nd.elevM = Number(patch.elevM);
      if (patch.elevation !== undefined) w.nd.elevM = Number(patch.elevation);
      if (patch.pressure !== undefined) w.nd.headM = w.nd.elevM + Number(patch.pressure);
      if (patch.label !== undefined) w.nd.label = String(patch.label);
      w.render();
    }

    function updatePipe(fromRef, toRef, patch) {
      if (!patch) return;
      pipeWidgets.forEach(function (pw) {
        var match = (pw.from === String(fromRef) && pw.to === String(toRef)) ||
          (pw.from === String(toRef) && pw.to === String(fromRef));
        if (!match) return;
        if (patch.dn !== undefined) pw.dn = Number(patch.dn);
        if (patch.diameter !== undefined) pw.dn = Number(patch.diameter);
        if (patch.q !== undefined) pw.q = Number(patch.q);
        if (patch.flow !== undefined) pw.q = Number(patch.flow);
        pw.lineEl.setAttribute('stroke-width', clamp(pw.dn / 50, 2.8, 6.2).toFixed(1));
        pw.lblEl.textContent = 'DN' + pw.dn + ' (' + pw.q + ' L/s)';
      });
    }

    function setProgressW(p) {
      var cl = clamp(Number(p) || 0, 0, 1);
      nodeEls.forEach(function (n) {
        var loc = clamp((cl + 0.25 - n.idx * 0.06) / 0.28, 0.35, 1);
        n.el.setAttribute('opacity', loc.toFixed(2));
      });
      var flowPhase = (cl * 2.5) % 1;
      particles.forEach(function (pt, idx) {
        var t = (flowPhase + idx * 0.13) % 1;
        pt.el.setAttribute('cx', (pt.x1 + (pt.x2 - pt.x1) * t).toFixed(1));
        pt.el.setAttribute('cy', (pt.y1 + (pt.y2 - pt.y1) * t).toFixed(1));
      });
    }
    setProgressW(0.85);
    return { setProgress: setProgressW, update: setProgressW, updateNode: updateNode, updatePipe: updatePipe };
  }


  // Simple span, one downward point load. kN, m. Supports are not fixed ends.
  function pointLoadBeam(target, {length, load, at, view}) {
    const el = typeof target === 'string' ? document.querySelector(target) : target;
    if (!el || ![length,load,at].every(Number.isFinite) || load<=0 || at<=0 || at>=length)
      throw new Error('pointLoadBeam requires 0 < at < length and load > 0');
    const right = load * at / length, left = load - right;
    const x = 60 + 480*at/length;
    const fmt = n=>Number(n.toPrecision(4)).toLocaleString('vi-VN',{maximumSignificantDigits:4});
    const freeBody = view === 'freeBody';
    // Once the reactions are solved, a vertical force balance needs a
    // common force scale. Keep the support geometry for the earlier views.
    const title = el.closest('.h5-stage')?.querySelector('.h5-title, h1')?.textContent || '';
    // The structured board appends dimensions in beam coordinates. Only
    // infer a different view for free-standing diagrams.
    const standalone = !el.closest('[data-responsive-board]');
    if (standalone && (view === 'balance' || (!freeBody && view !== 'setup' &&
        /(?:cân bằng|tổng)\s+(?:các\s+)?lực\s+(?:theo\s+)?(?:phương\s+)?(?:thẳng\s+)?đứng|vertical force balance/iu.test(title)))) {
      const force = (cx, value, sign, name, color) => {
        const y=sign<0 ? 94 : 314;
        const span=220*value/load, end=y-sign*span;
        const head=Math.min(14,span*.45);
        return `<g ${sign<0?'data-force':'data-reaction'}>
          <text x="${cx}" y="62">${name}</text>
          <path d="M${cx} ${y}V${end}m${-head*.7} ${sign*head}l${head*.7} ${-sign*head}l${head*.7} ${sign*head}" fill="none" stroke="${color}" stroke-width="6" stroke-linejoin="round"/>
          <text x="${cx}" y="357">${fmt(value)} kN</text></g>`;
      };
      el.innerHTML=`<svg role="img" aria-label="Cân bằng lực theo phương đứng" viewBox="0 0 520 420"
        style="width:100%;height:100%;display:block;font:600 24px system-ui" fill="currentColor" text-anchor="middle">
        ${force(84,load,-1,'Tải','#ea580c')}
        ${force(260,left,1,'Ay','#0d9488')}
        ${force(436,right,1,'By','#0284c7')}
        <text data-equilibrium x="260" y="401">Ay + By − P = 0</text></svg>`;
      const stages=el.querySelectorAll('[data-reaction],[data-equilibrium]');
      const setProgress=p=>stages.forEach((part,i)=>{
        part.style.opacity=String(Math.max(0,Math.min(1,(p-[.34,.08,.60][i])*5)));
      });
      setProgress(0);
      return {left,right,setProgress};
    }
    // Reactions share the applied load's length scale once solved. In the
    // free-body view they denote unknowns, so label the assumed directions.
    const reaction = (x,n) => {
      const tip = freeBody ? 136 : 174;
      const span = freeBody ? 125 : 76*n/load;
      const head = Math.min(10, span*.48);
      return `<g data-reaction stroke="#0d9488" stroke-width="4" fill="none">
        <path d="M${x} ${tip+span}V${tip}l${-.7*head} ${head}m${.7*head} ${-head}l${.7*head} ${head}"/></g>
        <text x="${x}" y="285">${freeBody ? (x===60 ? 'V_A' : 'V_B') : fmt(n)+' kN'}</text>`;
    };
    el.innerHTML = `<svg role="img" aria-label="Dầm đơn giản chịu lực tập trung" viewBox="0 0 600 300"
      style="width:100%;height:100%;display:block;font:600 18px system-ui" fill="currentColor" text-anchor="middle">
      <rect x="60" y="122" width="480" height="12" rx="2"/>
      ${freeBody ? '' : `<path d="M60 134l-17 25h34Z M540 134l-17 25h34Z" fill="#64748b"/>
      <circle cx="531" cy="165" r="5"/><circle cx="549" cy="165" r="5"/>`}
      <text x="29" y="149">A</text><text x="573" y="149">B</text>
      <g data-force><path d="M${x} 40v76l-8 -12m8 12l8 -12" stroke="#ea580c" stroke-width="5" fill="none"/>
      <text x="${x}" y="27">${fmt(load)} kN</text></g>
      <path d="M68 195h464M${x} 188v14" stroke="currentColor" stroke-width="2"/>
      <text x="300" y="221">${fmt(length)} m</text>
      <g data-arm><path d="M60 94H${x}" stroke="#0284c7" stroke-width="4"/>
      <text x="${60+(x-60)/2}" y="80">${fmt(at)} m</text></g>
      <g data-reactions>${reaction(60,left)}${reaction(540,right)}
        ${freeBody ? `<path d="M4 128H56l-10 -7m10 7l-10 7" stroke="#0d9488" stroke-width="4" fill="none"/>
        <text x="29" y="111">H_A</text><text x="300" y="271" font-size="15">Chiều phản lực giả định</text>` : ''}
      </g></svg>`;
    function setProgress(p) {
      el.querySelector('[data-force]').setAttribute('transform','translate(0 '+(-8*Math.max(0,1-p*4))+')');
      el.querySelector('[data-arm]').style.opacity = p>.2 && x>145 ? 1 : 0;
      el.querySelector('[data-reactions]').style.opacity = view==='setup' ? 0 : Math.max(0,Math.min(1,(p-.45)*5));
    }
    setProgress(0);
    return {left, right, setProgress};
  }

  global.CivilViz = {
    pointLoadBeam: pointLoadBeam,
    roadSection: roadSection,
    rebarSection: rebarSection,
    intersectionSim: intersectionSim,
    hydraulicNet: hydraulicNet,
    computeRebarMetrics: computeRebarMetrics,
  };
})(typeof window !== 'undefined' ? window : globalThis);
