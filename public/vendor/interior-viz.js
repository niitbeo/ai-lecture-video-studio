/* AI Lecture Video Studio — Offline Architectural & Interior Design Engine (InteriorViz)
 * 100% deterministic mm-scaled 2D floorplans with Neufert anthropometric clearance zones,
 * live Euclidean Kitchen Work Triangle validator (3.6m–7.9m), 3D Three.js PBR room lighting
 * Kelvin temperature sweep (2700K <-> 6500K), and procedural material board with LRV metrics.
 * Zero external CDN. 60fps window.__seek(p) compatible.
 */
(function (global) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';

  function getSM() {
    if (global.SimMotion) return global.SimMotion;
    // Minimal inline fallback if interior-viz.js is loaded standalone without sim-motion.js
    function clamp01(v) { var n = Number(v); return !Number.isFinite(n) ? 0 : n < 0 ? 0 : n > 1 ? 1 : n; }
    function easeOutCubic(t) { var x = clamp01(t); return 1 - Math.pow(1 - x, 3); }
    return {
      clamp01: clamp01,
      easeOutCubic: easeOutCubic,
      easeInOutCubic: function (t) { var x = clamp01(t); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; },
      phaseWindow: function (p, s, e) { return e <= s ? (p >= s ? 1 : 0) : clamp01((p - s) / (e - s)); },
      resolveActiveStep: function (p, n) {
        var cl = clamp01(p);
        var starts = (typeof window !== 'undefined' && Array.isArray(window.__SIM_PHASE_STARTS__) && window.__SIM_PHASE_STARTS__.length >= 2)
          ? window.__SIM_PHASE_STARTS__ : [0, 0.25, 0.5, 0.75];
        var idx = 0;
        for (var i = 0; i < starts.length; i++) if (cl >= starts[i] - 0.002) idx = i;
        var st = starts[idx] || 0, en = idx + 1 < starts.length ? starts[idx + 1] : 1;
        return { index: idx, count: starts.length, start: st, end: en, local: en <= st ? 1 : clamp01((cl - st) / (en - st)), starts: starts };
      },
      stepSpring: function (st, tgt, dt) {
        var v0 = st && Number.isFinite(st.value) ? st.value : tgt;
        return { value: v0 + (tgt - v0) * Math.min(1, (dt || 0.016) * 10), velocity: 0 };
      },
      drawStroke: function () {},
      buildSineWavePath: function (x1, y1, x2, y2) { return 'M ' + x1 + ' ' + y1 + ' L ' + x2 + ' ' + y2; },
      renderStreamParticles: function () {},
      renderImpactSpark: function () {},
      renderRadarPulse: function () {},
      isHeadlessCapture: function () { return Boolean(typeof window !== 'undefined' && window.__STUDIO_MP4_CAPTURE__); },
      createRafLoop: function () { return { stop: function () {}, getClock: function () { return 0; } }; },
      emitMeta: function () {},
    };
  }

  function elOf(t) {
    return typeof t === 'string' ? document.querySelector(t) : t;
  }

  function makeEl(tag, attrs, text) {
    var el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        el.setAttribute(k, String(attrs[k]));
      });
    }
    if (text !== undefined && text !== null) el.textContent = String(text);
    return el;
  }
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

  function escHtml(raw) {
    return String(raw === undefined || raw === null ? '' : raw)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function computeHexLrvPct(hexStr) {
    var m = String(hexStr || '').trim().match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (!m) return 50;
    var h = m[1];
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var r = parseInt(h.slice(0, 2), 16) / 255;
    var g = parseInt(h.slice(2, 4), 16) / 255;
    var b = parseInt(h.slice(4, 6), 16) / 255;
    function lin(c) { return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
    var lum = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    return Math.max(4, Math.min(96, Math.round(lum * 100)));
  }

  function detectDark(opts, host) {
    if (opts && typeof opts.isDark === 'boolean') return opts.isDark;
    try {
      var cinemaTheme = document.documentElement && document.documentElement.dataset && document.documentElement.dataset.cinemaTheme;
      if (cinemaTheme === 'dark') return true;
      if (cinemaTheme === 'light') return false;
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

  // Tanner Helland Kelvin (1500K..10000K) -> RGB approximation for realistic lighting simulation
  function kelvinToRgb(kelvin) {
    var temp = Math.max(1500, Math.min(10000, Number(kelvin) || 4000)) / 100;
    var r, g, b;
    if (temp <= 66) {
      r = 255;
      g = 99.4708025861 * Math.log(temp) - 161.1195681661;
      b = temp <= 19 ? 0 : 138.5177312231 * Math.log(temp - 10) - 305.0447927307;
    } else {
      r = 329.698727446 * Math.pow(temp - 60, -0.1332047592);
      g = 288.1221695283 * Math.pow(temp - 60, -0.0755148492);
      b = 255;
    }
    function clamp(v) { return Math.max(0, Math.min(255, Math.round(v))); }
    return { r: clamp(r), g: clamp(g), b: clamp(b) };
  }

  function rgbHex(rgb) {
    function h(v) { return (v < 16 ? '0' : '') + v.toString(16).toUpperCase(); }
    return '#' + h(rgb.r) + h(rgb.g) + h(rgb.b);
  }

  // ---- 1. Metric mm-Scaled 2D Floor Plan & Anthropometric Clearance Validator ----
  function floorPlan(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    var rawPreset = String((opts && opts.preset) || '').toLowerCase();
    var rawTitle = String((opts && opts.title) || '').toLowerCase();
    var hasCustomItems = Boolean(opts && Array.isArray(opts.items) && opts.items.length);
    var isExplicitRoomPreset = /^(living-room|living|kitchen-triangle|kitchen|bep|bedroom|master-bedroom|dining|dining-room)$/i.test(rawPreset);
    var isExplicitRoomTopic =
      /tam\s*giác.*bếp|bàn\s*ăn.*\d+\s*ghế|kéo\s*ghế|sofa.*bàn\s*trà|mặt\s*bằng\s*phòng\s*(?:khách|ăn|bếp|ngủ)|giường\s*king/i.test(rawTitle) &&
      !/liên\s*hoàn\s*tầng|tầng\s*[123]|nhà\s*phố|nhà\s*ống/.test(rawTitle);
    if (
      !isExplicitRoomPreset &&
      !isExplicitRoomTopic &&
      ((opts && Array.isArray(opts.zones) && opts.zones.length >= 2) ||
        /^(townhouse|nha-pho|nha-ong|open-plan|floor-1|floor-2|tang-1|tang-2|zone|1f|2f)/i.test(rawPreset) ||
        (!rawPreset && !hasCustomItems && /nhà phố|nhà ống|liên hoàn\s*tầng|công năng\s*tầng|phân khu\s*tầng|tầng\s*[12]/.test(rawTitle)))
    ) {
      return zonePlan(target, opts);
    }
    var probePreset = rawPreset || rawTitle;
    var preset =
      /kitchen|bếp|triangle|tam\s*giác/.test(probePreset) ? 'kitchen-triangle' :
      /bed|phòng\s*ngủ|master|giường/.test(probePreset) ? 'bedroom' :
      /dining|phòng\s*ăn|bàn\s*ăn|kéo\s*ghế/.test(probePreset) ? 'dining' :
      'living-room';
    var isDark = detectDark(opts, host);

    var PRESETS = {
      'living-room': {
        title: 'Mặt bằng Phòng Khách · Tỷ lệ 1:50 (mm)',
        roomW: 4800,
        roomH: 3600,
        door: { x: 240, y: 3600, w: 900, side: 'bottom' },
        window: { x: 1050, y: 0, w: 2200, side: 'top' },
        rug: { x: 1120, y: 980, w: 3260, h: 1520 },
        items: [
          { id: 'sofa', type: 'sofa', x: 1050, y: 360, w: 2200, h: 900, label: 'Sofa 3 chỗ (2200×900)' },
          { id: 'table', type: 'table', x: 1550, y: 1690, w: 1200, h: 600, label: 'Bàn trà (1200×600)' },
          { id: 'tv', type: 'console', x: 1150, y: 3120, w: 2000, h: 420, label: 'Kệ TV (2000×420)' },
          { id: 'arm', type: 'chair', x: 3510, y: 1520, w: 760, h: 760, label: 'Ghế đơn', facing: 'left' },
        ],
        clearances: [
          { x1: 2150, y1: 1260, x2: 2150, y2: 1690, mm: 430, minMm: 400, maxMm: 480, label: '430 mm (Tầm với chuẩn)', bandW: 920, moveItemId: 'table', moveAxis: 'y', preferSide: 'right' },
          { x1: 0, y1: 810, x2: 1050, y2: 810, mm: 1050, minMm: 900, maxMm: 2500, label: 'Lối đi 1050 mm (≥ 900)', bandW: 760, preferSide: 'bottom' },
          { x1: 2750, y1: 1990, x2: 3510, y2: 1990, mm: 760, minMm: 750, maxMm: 2000, label: '760 mm', bandW: 620, preferSide: 'bottom' },
        ],
      },
      'kitchen-triangle': {
        title: 'Tam Giác Công Năng Bếp · Chuẩn Nhân Trắc Học (mm)',
        roomW: 4200,
        roomH: 3400,
        door: { x: 260, y: 3400, w: 850, side: 'bottom' },
        window: { x: 1640, y: 0, w: 1400, side: 'top' },
        items: [
          { id: 'fridge', type: 'fridge', x: 640, y: 0, w: 740, h: 700, label: 'Tủ lạnh' },
          { id: 'counterTop', type: 'counter', x: 1380, y: 0, w: 2820, h: 620, label: '' },
          { id: 'counterRight', type: 'counter', x: 3580, y: 620, w: 620, h: 2200, label: '' },
          { id: 'sink', type: 'sink', x: 1840, y: 60, w: 800, h: 500, label: 'Chậu rửa' },
          { id: 'stove', type: 'stove', x: 3640, y: 1120, w: 500, h: 720, label: 'Bếp nấu' },
          { id: 'island', type: 'table', x: 1060, y: 1740, w: 1400, h: 740, label: 'Đảo bếp (1400×740)' },
        ],
        triangle: [
          { x: 1010, y: 700, name: 'Tủ lạnh' },
          { x: 2240, y: 620, name: 'Chậu rửa' },
          { x: 3580, y: 1480, name: 'Bếp nấu' },
        ],
        clearances: [
          { x1: 2460, y1: 2110, x2: 3580, y2: 2110, mm: 1120, minMm: 1000, maxMm: 1500, label: 'Lối thao tác 1120 mm', bandW: 720, preferSide: 'bottom' },
        ],
      },
      'bedroom': {
        title: 'Mặt bằng Phòng Ngủ Master · Tỷ lệ 1:50 (mm)',
        roomW: 4400,
        roomH: 3600,
        door: { x: 320, y: 3600, w: 850, side: 'bottom' },
        window: { x: 1140, y: 0, w: 2000, side: 'top' },
        rug: { x: 960, y: 1180, w: 2360, h: 1220 },
        items: [
          { id: 'bed', type: 'bed', x: 1240, y: 0, w: 1800, h: 2000, label: 'Giường King (1800×2000)' },
          { id: 'tabL', type: 'console', x: 680, y: 0, w: 480, h: 450, label: 'Tab' },
          { id: 'tabR', type: 'console', x: 3120, y: 0, w: 480, h: 450, label: 'Tab' },
          { id: 'wardrobe', type: 'counter', x: 0, y: 1000, w: 600, h: 2200, label: 'Tủ áo (2200×600)' },
        ],
        clearances: [
          { x1: 600, y1: 1500, x2: 1240, y2: 1500, mm: 640, minMm: 600, maxMm: 1500, label: '640 mm (Mở cánh tủ)', bandW: 760, moveItemId: 'bed', moveAxis: 'x', preferSide: 'bottom' },
          { x1: 2140, y1: 2000, x2: 2140, y2: 3600, mm: 1600, minMm: 900, maxMm: 2200, label: 'Lối cuối giường 1600 mm', bandW: 960, preferSide: 'right' },
        ],
      },
      'dining': {
        title: 'Mặt bằng Phòng Ăn 6 Ghế · Khoảng Hở Kéo Ghế (mm)',
        roomW: 4200,
        roomH: 3400,
        door: { x: 260, y: 3400, w: 850, side: 'bottom' },
        window: { x: 1360, y: 0, w: 1800, side: 'top' },
        rug: { x: 1120, y: 620, w: 2280, h: 1840 },
        items: [
          { id: 'dtable', type: 'table', x: 1360, y: 1090, w: 1800, h: 900, label: 'Bàn ăn 6 người (1800×900)' },
          { id: 'c1', type: 'chair', x: 1480, y: 660, w: 420, h: 400, label: '', facing: 'down' },
          { id: 'c2', type: 'chair', x: 2050, y: 660, w: 420, h: 400, label: '', facing: 'down', animatePull: true },
          { id: 'c3', type: 'chair', x: 2620, y: 660, w: 420, h: 400, label: '', facing: 'down' },
          { id: 'c4', type: 'chair', x: 1480, y: 2020, w: 420, h: 400, label: '', facing: 'up' },
          { id: 'c5', type: 'chair', x: 2050, y: 2020, w: 420, h: 400, label: '', facing: 'up' },
          { id: 'c6', type: 'chair', x: 2620, y: 2020, w: 420, h: 400, label: '', facing: 'up' },
        ],
        clearances: [
          { x1: 1975, y1: 0, x2: 1975, y2: 1090, mm: 1090, minMm: 900, maxMm: 2000, label: 'Kéo ghế lùi 1090 mm (≥ 900)', bandW: 860, moveItemId: 'dtable', moveAxis: 'y', preferSide: 'left' },
          { x1: 3160, y1: 1540, x2: 4200, y2: 1540, mm: 1040, minMm: 900, maxMm: 2000, label: 'Lối đi 1040 mm', bandW: 900, preferSide: 'bottom' },
        ],
      },
    };

    var spec = PRESETS[preset] || PRESETS['living-room'];
    var rawRoomW = Number((opts && opts.roomW) || spec.roomW);
    var rawRoomH = Number((opts && opts.roomH) || spec.roomH);
    var unitMul = (rawRoomW > 0 && rawRoomW <= 30) ? 1000 : 1;
    var roomW = rawRoomW * unitMul;
    var roomH = rawRoomH * unitMul;
    var rawItems = (opts && Array.isArray(opts.items) && opts.items.length) ? opts.items : spec.items;
    var items = rawItems.map(function (it) {
      var m = (Number(it.w) > 0 && Number(it.w) <= 15 && unitMul === 1000) ? 1000 : 1;
      return {
        id: it.id,
        type: it.type || 'table',
        x: (Number(it.x) || 0) * m,
        y: (Number(it.y) || 0) * m,
        w: (Number(it.w) || 600) * m,
        h: (Number(it.h) || 600) * m,
        label: it.label !== undefined ? it.label : (it.name || ''),
        facing: it.facing || '',
        animatePull: Boolean(it.animatePull),
      };
    });
    var rawClear = (opts && Array.isArray(opts.clearances)) ? opts.clearances : (spec.clearances || []);
    var clearances = rawClear.map(function (cl) {
      var m = (unitMul === 1000 && Math.max(Math.abs(Number(cl.x1) || 0), Math.abs(Number(cl.x2) || 0)) <= 30) ? 1000 : 1;
      var rawMm = Number(cl.mm) || 0;
      var mmVal = (rawMm > 0 && rawMm <= 10) ? Math.round(rawMm * 1000) : rawMm;
      return {
        x1: (Number(cl.x1) || 0) * m,
        y1: (Number(cl.y1) || 0) * m,
        x2: (Number(cl.x2) || 0) * m,
        y2: (Number(cl.y2) || 0) * m,
        mm: mmVal,
        minMm: cl.minMm,
        maxMm: cl.maxMm,
        label: cl.label,
        bandW: cl.bandW || 680,
        moveItemId: cl.moveItemId || '',
        moveAxis: cl.moveAxis || '',
        preferSide: cl.preferSide || '',
      };
    });
    var rawTri = (opts && Array.isArray(opts.triangle)) ? opts.triangle : spec.triangle;
    var triangle = Array.isArray(rawTri)
      ? rawTri.map(function (pt) {
          var m = (unitMul === 1000 && Math.abs(Number(pt.x) || 0) <= 30) ? 1000 : 1;
          return { x: (Number(pt.x) || 0) * m, y: (Number(pt.y) || 0) * m, name: pt.name || pt.label || '' };
        })
      : null;

    // Map room (mm) cleanly into SVG viewBox 500 x 380 with balanced architectural dimension margin
    var vbW = 500, vbH = 380;
    var padL = 56, padT = 52, padR = 44, padB = 42;
    var scale = Math.min((vbW - padL - padR) / roomW, (vbH - padT - padB) / roomH);
    var ox = padL + ((vbW - padL - padR) - roomW * scale) / 2;
    var oy = padT + ((vbH - padT - padB) - roomH * scale) / 2;
    function sx(mm) { return ox + mm * scale; }
    function sy(mm) { return oy + mm * scale; }
    function sw(mm) { return mm * scale; }

    var isCinemaFp = Boolean(typeof window !== 'undefined' && window.__CINEMA_SHELL__);
    var ink = isDark ? '#F8FAFC' : '#0F172A';
    var muted = isDark ? '#94A3B8' : '#475569';
    var bg = isCinemaFp ? 'transparent' : (isDark ? '#0B1324' : '#FFFDF9');
    var floorFill = isDark ? '#111C30' : '#F8F4EC';
    var wallStroke = isDark ? '#94A3B8' : '#1E293B';
    var furnFill = isDark ? '#1E293B' : '#FFFFFF';
    var furnStroke = isDark ? '#60A5FA' : '#334155';

    host.innerHTML = '';
    var svg = makeEl('svg', {
      viewBox: '0 0 ' + vbW + ' ' + vbH,
      width: '100%',
      height: '100%',
      preserveAspectRatio: 'xMidYMid meet',
      'data-threeviz-overlay': '1',
      style: 'display:block;border-radius:12px;background:' + bg + ';' + (isCinemaFp ? 'border:0;' : ('border:1px solid ' + (isDark ? 'rgba(148,163,184,0.22)' : '#CBD5E1') + ';')) + 'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });

    // Title (clean vertical separation from outer 4800mm / 4200mm dimension line!)
    svg.appendChild(makeEl('text', { x: vbW / 2, y: 15, 'text-anchor': 'middle', fill: ink, 'font-size': '11.5', 'font-weight': '800' }, safeTrunc((opts && opts.title) || spec.title, 54)));

    // Room Floor & Architectural Double Wall
    svg.appendChild(makeEl('rect', { x: sx(0), y: sy(0), width: sw(roomW), height: sw(roomH), fill: floorFill, stroke: wallStroke, 'stroke-width': '5' }));

    // Subtle 500mm architectural tile grid
    for (var gx = 500; gx < roomW; gx += 500) {
      svg.appendChild(makeEl('line', { x1: sx(gx), y1: sy(0), x2: sx(gx), y2: sy(roomH), stroke: isDark ? 'rgba(148,163,184,0.08)' : 'rgba(15,23,42,0.05)', 'stroke-width': '0.8' }));
    }
    for (var gy = 500; gy < roomH; gy += 500) {
      svg.appendChild(makeEl('line', { x1: sx(0), y1: sy(gy), x2: sx(roomW), y2: sy(gy), stroke: isDark ? 'rgba(148,163,184,0.08)' : 'rgba(15,23,42,0.05)', 'stroke-width': '0.8' }));
    }

    // Subtle architectural area rug beneath primary seating/dining cluster (drawn as <path> floor texture)
    if (spec.rug && !(opts && Array.isArray(opts.items) && opts.items.length)) {
      var rg = spec.rug;
      var rx0 = sx(rg.x), ry0 = sy(rg.y), rw0 = sw(rg.w), rh0 = sw(rg.h), rcr = 6;
      svg.appendChild(makeEl('path', {
        d: 'M ' + (rx0 + rcr).toFixed(1) + ' ' + ry0.toFixed(1) +
           ' H ' + (rx0 + rw0 - rcr).toFixed(1) + ' Q ' + (rx0 + rw0).toFixed(1) + ' ' + ry0.toFixed(1) + ' ' + (rx0 + rw0).toFixed(1) + ' ' + (ry0 + rcr).toFixed(1) +
           ' V ' + (ry0 + rh0 - rcr).toFixed(1) + ' Q ' + (rx0 + rw0).toFixed(1) + ' ' + (ry0 + rh0).toFixed(1) + ' ' + (rx0 + rw0 - rcr).toFixed(1) + ' ' + (ry0 + rh0).toFixed(1) +
           ' H ' + (rx0 + rcr).toFixed(1) + ' Q ' + rx0.toFixed(1) + ' ' + (ry0 + rh0).toFixed(1) + ' ' + rx0.toFixed(1) + ' ' + (ry0 + rh0 - rcr).toFixed(1) +
           ' V ' + (ry0 + rcr).toFixed(1) + ' Q ' + rx0.toFixed(1) + ' ' + ry0.toFixed(1) + ' ' + (rx0 + rcr).toFixed(1) + ' ' + ry0.toFixed(1) + ' Z',
        fill: isDark ? 'rgba(56,189,248,0.05)' : 'rgba(180,155,120,0.09)',
        stroke: isDark ? 'rgba(148,163,184,0.16)' : 'rgba(148,122,92,0.22)',
        'stroke-width': '1',
        'stroke-dasharray': '4 3',
      }));
    }

    // Ambient room motion layer (behind furniture: ergonomic shaded bands, walking paths, TV sightline)
    var roomBgMotionLayer = makeEl('g');
    svg.appendChild(roomBgMotionLayer);

    // Top Window opening with glass mullions
    if (spec.window) {
      var wx0 = sx(spec.window.x), wy0 = sy(0) - 3, ww0 = sw(spec.window.w);
      svg.appendChild(makeEl('rect', { x: wx0.toFixed(1), y: wy0.toFixed(1), width: ww0.toFixed(1), height: 6, fill: '#38BDF8', stroke: wallStroke, 'stroke-width': '1' }));
      svg.appendChild(makeEl('line', { x1: wx0.toFixed(1), y1: sy(0).toFixed(1), x2: (wx0 + ww0).toFixed(1), y2: sy(0).toFixed(1), stroke: '#FFFFFF', 'stroke-width': '0.9', opacity: '0.7' }));
    }
    // Bottom Door with 90-deg CAD swing arc
    if (spec.door) {
      var dx = sx(spec.door.x), dy = sy(roomH), dw = sw(spec.door.w);
      svg.appendChild(makeEl('line', { x1: dx, y1: dy, x2: dx + dw, y2: dy, stroke: floorFill, 'stroke-width': '6' }));
      svg.appendChild(makeEl('line', { x1: dx, y1: dy, x2: dx, y2: dy - dw, stroke: wallStroke, 'stroke-width': '2' }));
      svg.appendChild(makeEl('path', {
        d: 'M ' + dx.toFixed(1) + ' ' + (dy - dw).toFixed(1) + ' A ' + dw.toFixed(1) + ' ' + dw.toFixed(1) + ' 0 0 1 ' + (dx + dw).toFixed(1) + ' ' + dy.toFixed(1),
        fill: 'none',
        stroke: muted,
        'stroke-width': '1.2',
        'stroke-dasharray': '3 3',
      }));
    }

    // Outer Architectural Dimension Lines with CAD end ticks (Room W & Room H in mm)
    svg.appendChild(makeEl('line', { x1: sx(0), y1: sy(0) - 14, x2: sx(roomW), y2: sy(0) - 14, stroke: muted, 'stroke-width': '1' }));
    svg.appendChild(makeEl('line', { x1: sx(0), y1: sy(0) - 18, x2: sx(0), y2: sy(0) - 10, stroke: muted, 'stroke-width': '1.2' }));
    svg.appendChild(makeEl('line', { x1: sx(roomW), y1: sy(0) - 18, x2: sx(roomW), y2: sy(0) - 10, stroke: muted, 'stroke-width': '1.2' }));
    svg.appendChild(makeEl('text', { x: sx(roomW / 2), y: sy(0) - 18, 'text-anchor': 'middle', fill: muted, 'font-size': '9.5', 'font-weight': '800' }, roomW + ' mm'));

    svg.appendChild(makeEl('line', { x1: sx(0) - 14, y1: sy(0), x2: sx(0) - 14, y2: sy(roomH), stroke: muted, 'stroke-width': '1' }));
    svg.appendChild(makeEl('line', { x1: sx(0) - 18, y1: sy(0), x2: sx(0) - 10, y2: sy(0), stroke: muted, 'stroke-width': '1.2' }));
    svg.appendChild(makeEl('line', { x1: sx(0) - 18, y1: sy(roomH), x2: sx(0) - 10, y2: sy(roomH), stroke: muted, 'stroke-width': '1.2' }));
    var dimH = makeEl('text', { x: sx(0) - 20, y: sy(roomH / 2), 'text-anchor': 'middle', fill: muted, 'font-size': '9.5', 'font-weight': '800', transform: 'rotate(-90 ' + (sx(0) - 20).toFixed(1) + ' ' + sy(roomH / 2).toFixed(1) + ')' }, roomH + ' mm');
    svg.appendChild(dimH);

    // Furniture Layer (auto-separates non-nested sibling collisions from custom LLM coordinates + rich CAD symbols!)
    var furnNodes = [];
    var furnById = {};
    var occupiedRects = [];
    var placedFurnRects = items.map(function (it) {
      return { it: it, x: sx(it.x), y: sy(it.y), w: sw(it.w), h: sw(it.h) };
    });
    var rBoundL = sx(0) + 2.5, rBoundR = sx(roomW) - 2.5, rBoundT = sy(0) + 2.5, rBoundB = sy(roomH) - 2.5;
    // Only run collision separation when caller passed custom items (presets are already mathematically exact!)
    if (opts && Array.isArray(opts.items) && opts.items.length) {
      for (var passIdx = 0; passIdx < 4; passIdx++) {
        for (var fi = 0; fi < placedFurnRects.length; fi++) {
          for (var fj = fi + 1; fj < placedFurnRects.length; fj++) {
            var fa = placedFurnRects[fi], fb = placedFurnRects[fj];
            if (fa.it.type === 'counter' && (fb.it.type === 'sink' || fb.it.type === 'stove')) continue;
            if (fb.it.type === 'counter' && (fa.it.type === 'sink' || fa.it.type === 'stove')) continue;
            var padF = 4.5;
            var ovX = Math.min(fa.x + fa.w + padF, fb.x + fb.w) - Math.max(fa.x - padF, fb.x);
            var ovY = Math.min(fa.y + fa.h + padF, fb.y + fb.h) - Math.max(fa.y - padF, fb.y);
            if (ovX > 0 && ovY > 0) {
              if (ovX < ovY) {
                var dirX = (fb.x + fb.w / 2) >= (fa.x + fa.w / 2) ? 1 : -1;
                fb.x = Math.max(rBoundL, Math.min(rBoundR - fb.w, fb.x + dirX * (ovX * 0.65 + 1)));
                fa.x = Math.max(rBoundL, Math.min(rBoundR - fa.w, fa.x - dirX * (ovX * 0.35 + 1)));
              } else {
                var dirY = (fb.y + fb.h / 2) >= (fa.y + fa.h / 2) ? 1 : -1;
                fb.y = Math.max(rBoundT, Math.min(rBoundB - fb.h, fb.y + dirY * (ovY * 0.65 + 1)));
                fa.y = Math.max(rBoundT, Math.min(rBoundB - fa.h, fa.y - dirY * (ovY * 0.35 + 1)));
              }
            }
          }
        }
      }
    }

    var cadAccent = isDark ? '#334155' : '#E5E7EB';
    var cadLine = isDark ? 'rgba(148,163,184,0.34)' : 'rgba(51,65,85,0.22)';
    placedFurnRects.forEach(function (pf) {
      var it = pf.it;
      var g = makeEl('g', { opacity: '0' });
      var x = pf.x, y = pf.y, w = pf.w, h = pf.h;
      occupiedRects.push({ x: x, y: y, w: w, h: h });
      var fill = it.type === 'counter' ? (isDark ? '#1E3A5F' : '#E2E8F0') : it.type === 'stove' ? '#FEF2F2' : it.type === 'sink' ? '#EFF6FF' : it.type === 'fridge' ? (isDark ? '#1E293B' : '#F1F5F9') : furnFill;
      // Subtle grounded drop shadow (drawn as <path> so CAD collision audits inspect real furniture footprints only)
      var rr0 = it.type === 'chair' ? 5 : 4;
      var shX = x + 1.5, shY = y + 2;
      g.appendChild(makeEl('path', {
        d: 'M ' + (shX + rr0).toFixed(1) + ' ' + shY.toFixed(1) +
           ' H ' + (shX + w - rr0).toFixed(1) + ' Q ' + (shX + w).toFixed(1) + ' ' + shY.toFixed(1) + ' ' + (shX + w).toFixed(1) + ' ' + (shY + rr0).toFixed(1) +
           ' V ' + (shY + h - rr0).toFixed(1) + ' Q ' + (shX + w).toFixed(1) + ' ' + (shY + h).toFixed(1) + ' ' + (shX + w - rr0).toFixed(1) + ' ' + (shY + h).toFixed(1) +
           ' H ' + (shX + rr0).toFixed(1) + ' Q ' + shX.toFixed(1) + ' ' + (shY + h).toFixed(1) + ' ' + shX.toFixed(1) + ' ' + (shY + h - rr0).toFixed(1) +
           ' V ' + (shY + rr0).toFixed(1) + ' Q ' + shX.toFixed(1) + ' ' + shY.toFixed(1) + ' ' + (shX + rr0).toFixed(1) + ' ' + shY.toFixed(1) + ' Z',
        fill: isDark ? 'rgba(2,6,23,0.42)' : 'rgba(15,23,42,0.06)',
      }));
      g.appendChild(makeEl('rect', { x: x.toFixed(1), y: y.toFixed(1), width: w.toFixed(1), height: h.toFixed(1), rx: rr0, fill: fill, stroke: furnStroke, 'stroke-width': '1.6' }));

      // Architectural CAD details per furniture type
      if (it.type === 'sofa') {
        var armW = Math.min(13, w * 0.085);
        var backH = h * 0.27;
        // Backrest + Left/Right Armrests
        g.appendChild(makeEl('rect', { x: (x + 2.5).toFixed(1), y: (y + 2.5).toFixed(1), width: (w - 5).toFixed(1), height: backH.toFixed(1), rx: 3, fill: cadAccent, stroke: cadLine, 'stroke-width': '0.9' }));
        g.appendChild(makeEl('rect', { x: (x + 2.5).toFixed(1), y: (y + backH + 3.5).toFixed(1), width: armW.toFixed(1), height: (h - backH - 6).toFixed(1), rx: 2.5, fill: cadAccent, stroke: cadLine, 'stroke-width': '0.8' }));
        g.appendChild(makeEl('rect', { x: (x + w - armW - 2.5).toFixed(1), y: (y + backH + 3.5).toFixed(1), width: armW.toFixed(1), height: (h - backH - 6).toFixed(1), rx: 2.5, fill: cadAccent, stroke: cadLine, 'stroke-width': '0.8' }));
        // 3 seat cushion seams
        var innerW = w - armW * 2 - 5;
        [1 / 3, 2 / 3].forEach(function (fr) {
          var sxLine = x + armW + 2.5 + innerW * fr;
          g.appendChild(makeEl('line', { x1: sxLine.toFixed(1), y1: (y + backH + 3).toFixed(1), x2: sxLine.toFixed(1), y2: (y + h - 2.5).toFixed(1), stroke: cadLine, 'stroke-width': '1' }));
        });
        // 2 subtle corner throw pillows (drawn as <path> cushions)
        var p1x = x + armW + 5, p1y = y + backH + 3;
        g.appendChild(makeEl('path', { d: 'M ' + p1x.toFixed(1) + ' ' + p1y.toFixed(1) + ' l 11 -3 l 2 9 l -11 3 Z', fill: isDark ? '#475569' : '#CBD5E1', opacity: '0.65' }));
        var p2x = x + w - armW - 5, p2y = y + backH + 3;
        g.appendChild(makeEl('path', { d: 'M ' + p2x.toFixed(1) + ' ' + p2y.toFixed(1) + ' l -11 -3 l -2 9 l 11 3 Z', fill: isDark ? '#475569' : '#CBD5E1', opacity: '0.65' }));
      } else if (it.type === 'chair') {
        var isLounge = w >= 46;
        var bThick = isLounge ? Math.max(8, w * 0.2) : Math.max(5.5, h * 0.22);
        if (it.facing === 'left') {
          g.appendChild(makeEl('rect', { x: (x + w - bThick - 2.5).toFixed(1), y: (y + 3).toFixed(1), width: bThick.toFixed(1), height: (h - 6).toFixed(1), rx: 3, fill: cadAccent, stroke: cadLine, 'stroke-width': '0.9' }));
          if (isLounge) {
            g.appendChild(makeEl('rect', { x: (x + 4).toFixed(1), y: (y + 2.5).toFixed(1), width: (w - bThick - 8).toFixed(1), height: 7, rx: 2, fill: cadAccent, stroke: cadLine, 'stroke-width': '0.7' }));
            g.appendChild(makeEl('rect', { x: (x + 4).toFixed(1), y: (y + h - 9.5).toFixed(1), width: (w - bThick - 8).toFixed(1), height: 7, rx: 2, fill: cadAccent, stroke: cadLine, 'stroke-width': '0.7' }));
          }
        } else if (it.facing === 'up') {
          g.appendChild(makeEl('rect', { x: (x + 3).toFixed(1), y: (y + h - bThick - 2).toFixed(1), width: (w - 6).toFixed(1), height: bThick.toFixed(1), rx: 2.5, fill: cadAccent, stroke: cadLine, 'stroke-width': '0.9' }));
        } else {
          g.appendChild(makeEl('rect', { x: (x + 3).toFixed(1), y: (y + 2).toFixed(1), width: (w - 6).toFixed(1), height: bThick.toFixed(1), rx: 2.5, fill: cadAccent, stroke: cadLine, 'stroke-width': '0.9' }));
        }
      } else if (it.type === 'console') {
        // Inner cabinet detail + slim TV screen bar along back edge
        g.appendChild(makeEl('line', { x1: (x + 6).toFixed(1), y1: (y + h - 6).toFixed(1), x2: (x + w - 6).toFixed(1), y2: (y + h - 6).toFixed(1), stroke: cadLine, 'stroke-width': '1' }));
        if (w >= 90) {
          g.appendChild(makeEl('rect', { x: (x + w * 0.22).toFixed(1), y: (y + h - 9.5).toFixed(1), width: (w * 0.56).toFixed(1), height: 3.5, rx: 1.5, fill: isDark ? '#38BDF8' : '#334155', opacity: '0.75' }));
        }
      } else if (it.type === 'table') {
        // Subtle architectural inner tabletop bevel
        g.appendChild(makeEl('rect', { x: (x + 3.5).toFixed(1), y: (y + 3.5).toFixed(1), width: (w - 7).toFixed(1), height: (h - 7).toFixed(1), rx: 2.5, fill: 'none', stroke: cadLine, 'stroke-width': '0.85' }));
      } else if (it.type === 'bed') {
        g.appendChild(makeEl('rect', { x: (x + 3).toFixed(1), y: (y + 2.5).toFixed(1), width: (w - 6).toFixed(1), height: 7, rx: 2, fill: cadAccent }));
        g.appendChild(makeEl('rect', { x: (x + 8).toFixed(1), y: (y + 12).toFixed(1), width: (w * 0.4).toFixed(1), height: (h * 0.16).toFixed(1), rx: 4, fill: cadAccent, stroke: cadLine, 'stroke-width': '0.8' }));
        g.appendChild(makeEl('rect', { x: (x + w * 0.52).toFixed(1), y: (y + 12).toFixed(1), width: (w * 0.4).toFixed(1), height: (h * 0.16).toFixed(1), rx: 4, fill: cadAccent, stroke: cadLine, 'stroke-width': '0.8' }));
        g.appendChild(makeEl('line', { x1: (x + 3).toFixed(1), y1: (y + h * 0.44).toFixed(1), x2: (x + w - 3).toFixed(1), y2: (y + h * 0.44).toFixed(1), stroke: cadLine, 'stroke-width': '1', 'stroke-dasharray': '4 2' }));
      } else if (it.type === 'stove') {
        [0.3, 0.7].forEach(function (fy) {
          g.appendChild(makeEl('circle', { cx: (x + w * 0.5).toFixed(1), cy: (y + h * fy).toFixed(1), r: Math.min(w, h) * 0.2, fill: 'none', stroke: '#DC2626', 'stroke-width': '1.5' }));
          g.appendChild(makeEl('circle', { cx: (x + w * 0.5).toFixed(1), cy: (y + h * fy).toFixed(1), r: Math.min(w, h) * 0.08, fill: '#DC2626', opacity: '0.5' }));
        });
      } else if (it.type === 'sink') {
        g.appendChild(makeEl('rect', { x: (x + 6).toFixed(1), y: (y + 6).toFixed(1), width: (w - 12).toFixed(1), height: (h - 12).toFixed(1), rx: 3, fill: 'none', stroke: '#0284C7', 'stroke-width': '1.4' }));
        g.appendChild(makeEl('circle', { cx: (x + w * 0.5).toFixed(1), cy: (y + h * 0.5).toFixed(1), r: 2.2, fill: '#0284C7' }));
      } else if (it.type === 'fridge') {
        g.appendChild(makeEl('line', { x1: (x + 4).toFixed(1), y1: (y + h - 5).toFixed(1), x2: (x + w - 4).toFixed(1), y2: (y + h - 5).toFixed(1), stroke: cadLine, 'stroke-width': '1.4' }));
      }

      if (it.label && w >= 26) {
        var maxFurnChars = Math.max(4, Math.floor((w - 6) / 4.8));
        var lblStr = safeTrunc(it.label, maxFurnChars);
        var autoFont = Math.min(8.8, Math.max(7.2, (w - 14) / Math.max(1, lblStr.length * 0.56)));
        var lblY = it.type === 'sofa' ? (y + h * 0.64) : (y + h / 2 + 3.0);
        var lblX = (it.type === 'chair' && it.facing === 'left') ? (x + (w - 8) / 2) : (x + w / 2);
        g.appendChild(makeEl('text', {
          x: lblX.toFixed(1),
          y: lblY.toFixed(1),
          'text-anchor': 'middle',
          fill: it.type === 'stove' ? '#991B1B' : it.type === 'sink' ? '#075985' : ink,
          'font-size': autoFont.toFixed(1),
          'font-weight': '700',
        }, lblStr));
      }
      svg.appendChild(g);
      var nodeInfo = { g: g, pf: pf, it: it };
      furnNodes.push(nodeInfo);
      if (it.id) furnById[it.id] = nodeInfo;
    });

    // Kitchen Work Triangle (Live Euclidean perimeter math + 60fps chef workflow stream + Tune slider!)
    var SMfp = getSM();
    var triGroup = null;
    var triInfo = null;
    var triMotionLayer = null;
    var triLegs = [];
    var triNodes = [];
    var triPills = [];
    var triPoly = null;
    var triBannerRect = null;
    var triBannerText = null;
    var baseTriangle = triangle ? triangle.map(function (pt) { return { x: pt.x, y: pt.y, name: pt.name }; }) : null;
    var stoveOffsetMm = 0;

    function getActiveTriangle() {
      if (!baseTriangle || baseTriangle.length !== 3) return null;
      return [
        baseTriangle[0],
        baseTriangle[1],
        {
          x: Math.max(1200, Math.min(roomW - 220, baseTriangle[2].x)),
          y: Math.max(960, Math.min(roomH - 260, baseTriangle[2].y + stoveOffsetMm)),
          name: baseTriangle[2].name,
        },
      ];
    }

    function computeTriMetrics(tri) {
      var d12 = Math.hypot(tri[1].x - tri[0].x, tri[1].y - tri[0].y) / 1000;
      var d23 = Math.hypot(tri[2].x - tri[1].x, tri[2].y - tri[1].y) / 1000;
      var d31 = Math.hypot(tri[0].x - tri[2].x, tri[0].y - tri[2].y) / 1000;
      var perim = d12 + d23 + d31;
      var legOk = d12 >= 1.2 && d12 <= 2.74 && d23 >= 1.2 && d23 <= 2.74 && d31 >= 1.2 && d31 <= 2.74;
      var triPass = perim >= 3.6 && perim <= 7.9 && legOk;
      return { d12: d12, d23: d23, d31: d31, perimeterM: perim, pass: triPass, legOk: legOk };
    }

    if (baseTriangle && baseTriangle.length === 3) {
      triGroup = makeEl('g', { opacity: '0' });
      var initTri = getActiveTriangle();
      triInfo = computeTriMetrics(initTri);
      var triColor = triInfo.pass ? '#059669' : '#DC2626';

      var tPts = initTri.map(function (p) { return sx(p.x).toFixed(1) + ',' + sy(p.y).toFixed(1); }).join(' ');
      triPoly = makeEl('polygon', { points: tPts, fill: triColor, 'fill-opacity': '0.10', stroke: 'none' });
      triGroup.appendChild(triPoly);

      // 3 individual draw-in legs so each leg draws progressively along narration!
      [[0, 1], [1, 2], [2, 0]].forEach(function (pair) {
        var a = initTri[pair[0]], b = initTri[pair[1]];
        var line = makeEl('line', {
          x1: sx(a.x).toFixed(1), y1: sy(a.y).toFixed(1),
          x2: sx(b.x).toFixed(1), y2: sy(b.y).toFixed(1),
          stroke: triColor, 'stroke-width': '2.5', 'stroke-linecap': 'round',
        });
        triGroup.appendChild(line);
        triLegs.push(line);
      });

      // Live animated workflow particle stream + pulsing vertex halos
      triMotionLayer = makeEl('g');
      triGroup.appendChild(triMotionLayer);

      initTri.forEach(function (p) {
        var dot = makeEl('circle', { cx: sx(p.x).toFixed(1), cy: sy(p.y).toFixed(1), r: '5.2', fill: triColor, stroke: '#FFFFFF', 'stroke-width': '2' });
        triGroup.appendChild(dot);
        triNodes.push(dot);
      });

      // Edge length pills
      var triCx = (sx(initTri[0].x) + sx(initTri[1].x) + sx(initTri[2].x)) / 3;
      var triCy = (sy(initTri[0].y) + sy(initTri[1].y) + sy(initTri[2].y)) / 3;
      [[0, 1, triInfo.d12], [1, 2, triInfo.d23], [2, 0, triInfo.d31]].forEach(function (seg) {
        var a = initTri[seg[0]], b = initTri[seg[1]];
        var rawMx = (sx(a.x) + sx(b.x)) / 2, rawMy = (sy(a.y) + sy(b.y)) / 2;
        var vx = triCx - rawMx, vy = triCy - rawMy;
        var vLen = Math.hypot(vx, vy) || 1;
        var mx = rawMx + (vx / vLen) * 11;
        var my = rawMy + (vy / vLen) * 11;
        var pillBg = isDark ? (triInfo.pass ? '#064E3B' : '#450A0A') : '#FFFFFF';
        var pillFg = isDark ? (triInfo.pass ? '#A7F3D0' : '#FECACA') : (triInfo.pass ? '#047857' : '#B91C1C');
        var pg = makeEl('g');
        var rect = makeEl('rect', { x: (mx - 21).toFixed(1), y: (my - 8).toFixed(1), width: 42, height: 15, rx: 7, fill: pillBg, stroke: triColor, 'stroke-width': '1.2' });
        var txt = makeEl('text', { x: mx.toFixed(1), y: (my + 3).toFixed(1), 'text-anchor': 'middle', fill: pillFg, 'font-size': '8.8', 'font-weight': '800' }, seg[2].toFixed(2) + 'm');
        pg.appendChild(rect);
        pg.appendChild(txt);
        triGroup.appendChild(pg);
        triPills.push({ g: pg, rect: rect, txt: txt });
        occupiedRects.push({ x: mx - 21, y: my - 8, w: 42, h: 15 });
      });

      // Live Perimeter Status Banner at bottom
      var statTxt = 'Chu vi Tam giác Bếp: ' + triInfo.perimeterM.toFixed(2) + ' m  ·  ' + (triInfo.pass ? '✓ Đạt chuẩn NKBA (3.6–7.9m)' : '✗ Vượt chuẩn NKBA');
      triBannerRect = makeEl('rect', { x: vbW / 2 - 154, y: vbH - 28, width: 308, height: 20, rx: 10, fill: triColor });
      triBannerText = makeEl('text', { x: vbW / 2, y: vbH - 14.5, 'text-anchor': 'middle', fill: '#FFFFFF', 'font-size': '9.4', 'font-weight': '800' }, statTxt);
      triGroup.appendChild(triBannerRect);
      triGroup.appendChild(triBannerText);
      svg.appendChild(triGroup);
    }

    // Anthropometric Clearance Arrows (Exact boundary-to-boundary CAD dims + mandatory side callout leaders!)
    var roomLeft = sx(0) + 5, roomRight = sx(roomW) - 5, roomTop = sy(0) + 5, roomBot = sy(roomH) - 5;
    var clearSegs = clearances.map(function (cl) {
      return { x1: sx(cl.x1), y1: sy(cl.y1), x2: sx(cl.x2), y2: sy(cl.y2) };
    });
    function segHitsRect(x1, y1, x2, y2, rx, ry, rw, rh, pad) {
      var p = pad || 0;
      var l = rx - p, r = rx + rw + p, t = ry - p, b = ry + rh + p;
      if (Math.max(x1, x2) < l || Math.min(x1, x2) > r || Math.max(y1, y2) < t || Math.min(y1, y2) > b) return false;
      for (var si = 0; si <= 8; si++) {
        var f = si / 8;
        var px = x1 + (x2 - x1) * f, py = y1 + (y2 - y1) * f;
        if (px >= l && px <= r && py >= t && py <= b) return true;
      }
      return false;
    }
    var placedPills = [];
    var furnRectsCount = occupiedRects.length;
    function boxPenalty(px, py, pw, ph, amx, amy) {
      var pen = 0;
      if (px < roomLeft) pen += (roomLeft - px) * 90;
      if (px + pw > roomRight) pen += (px + pw - roomRight) * 90;
      if (py < roomTop) pen += (roomTop - py) * 90;
      if (py + ph > roomBot) pen += (py + ph - roomBot) * 90;
      for (var ri = 0; ri < occupiedRects.length; ri++) {
        var r = occupiedRects[ri];
        var ox0 = Math.max(0, Math.min(px + pw + 6.5, r.x + r.w) - Math.max(px - 6.5, r.x));
        var oy0 = Math.min(py + ph + 6.5, r.y + r.h) - Math.max(py - 6.5, r.y);
        if (ox0 > 0 && oy0 > 0) pen += ox0 * oy0 + 700;
        // Penalize callout leader line slicing right across a furniture piece (keep leader lines clean!)
        if (amx !== undefined && ri < furnRectsCount) {
          var pcx = px + pw / 2, pcy = py + ph / 2;
          if (segHitsRect(amx, amy, pcx, pcy, r.x, r.y, r.w, r.h, 1.5)) pen += 950;
        }
      }
      // Extra breathing space between sibling callout pills so labels never crowd together!
      for (var pi = 0; pi < placedPills.length; pi++) {
        var pp = placedPills[pi];
        var pox = Math.max(0, Math.min(px + pw + 14, pp.x + pp.w) - Math.max(px - 14, pp.x));
        var poy = Math.min(py + ph + 14, pp.y + pp.h) - Math.max(py - 14, pp.y);
        if (pox > 0 && poy > 0) pen += pox * poy * 2 + 1200;
      }
      // STRICT: Callout pill must NEVER sit on top of ANY clearance dimension line or end pins!
      for (var si = 0; si < clearSegs.length; si++) {
        var sg = clearSegs[si];
        if (segHitsRect(sg.x1, sg.y1, sg.x2, sg.y2, px, py, pw, ph, 11)) {
          pen += 4200;
        }
      }
      return pen;
    }

    var clearGroup = makeEl('g', { opacity: '0' });
    var clearBandLayer = makeEl('g');
    var clearMotionLayer = makeEl('g');
    clearGroup.appendChild(clearBandLayer);
    clearGroup.appendChild(clearMotionLayer);
    var clearEntries = [];

    // Offset grid strictly excludes [0,0] so pills ALWAYS point via a clean callout leader like 760 mm!
    var CAND_OFFSETS = [];
    [0, -24, 24, -40, 40, -58, 58, -78, 78, -100, 100, -124, 124].forEach(function (dy) {
      [0, -32, 32, -62, 62, -96, 96, -132, 132, -168, 168].forEach(function (dx) {
        if (Math.hypot(dx, dy) >= 24) CAND_OFFSETS.push([dx, dy]);
      });
    });
    CAND_OFFSETS.sort(function (a, b) { return Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]); });

    function makeDimArrow(x, y, ux, uy, col) {
      var sz = 5.4, hw = 2.6;
      var p1x = x + ux * sz - uy * hw, p1y = y + uy * sz + ux * hw;
      var p2x = x + ux * sz + uy * hw, p2y = y + uy * sz - ux * hw;
      return makeEl('polygon', {
        points: x.toFixed(1) + ',' + y.toFixed(1) + ' ' + p1x.toFixed(1) + ',' + p1y.toFixed(1) + ' ' + p2x.toFixed(1) + ',' + p2y.toFixed(1),
        fill: col,
      });
    }

    clearances.forEach(function (cl, clIdx) {
      var pass = cl.mm >= (cl.minMm || 0) && cl.mm <= (cl.maxMm || 99999);
      var col = pass ? '#059669' : '#DC2626';
      var x1 = sx(cl.x1), y1 = sy(cl.y1), x2 = sx(cl.x2), y2 = sy(cl.y2);
      var segLen = Math.hypot(x2 - x1, y2 - y1) || 1;
      var ux = (x2 - x1) / segLen, uy = (y2 - y1) / segLen;
      var nx = -uy, ny = ux;
      var isHoriz = Math.abs(x2 - x1) >= Math.abs(y2 - y1);

      var entryG = makeEl('g');

      // Shaded ergonomic clearance band spanning the exact physical gap (drawn as <path> behind dimension line)
      var bwPx = Math.min(sw(cl.bandW || 680), isHoriz ? sw(roomH * 0.24) : sw(roomW * 0.24));
      function buildBandD(bx1, by1, bx2, by2) {
        var x0 = isHoriz ? Math.min(bx1, bx2) : (bx1 - bwPx / 2);
        var y0 = isHoriz ? (by1 - bwPx / 2) : Math.min(by1, by2);
        var bw0 = isHoriz ? Math.abs(bx2 - bx1) : bwPx;
        var bh0 = isHoriz ? bwPx : Math.abs(by2 - by1);
        return 'M ' + x0.toFixed(1) + ' ' + y0.toFixed(1) + ' h ' + bw0.toFixed(1) + ' v ' + bh0.toFixed(1) + ' h ' + (-bw0).toFixed(1) + ' Z';
      }
      var bandRect = makeEl('path', {
        d: buildBandD(x1, y1, x2, y2),
        fill: col,
        'fill-opacity': '0.07',
        stroke: col,
        'stroke-opacity': '0.20',
        'stroke-width': '0.8',
        'stroke-dasharray': '3 3',
      });
      clearBandLayer.appendChild(bandRect);

      // Architectural CAD perpendicular witness end-ticks flush on the exact boundaries!
      var tickHalf = 7.5;
      var tick1 = makeEl('line', {
        x1: (x1 - nx * tickHalf).toFixed(1), y1: (y1 - ny * tickHalf).toFixed(1),
        x2: (x1 + nx * tickHalf).toFixed(1), y2: (y1 + ny * tickHalf).toFixed(1),
        stroke: col, 'stroke-width': '1.8', 'stroke-linecap': 'round',
      });
      var tick2 = makeEl('line', {
        x1: (x2 - nx * tickHalf).toFixed(1), y1: (y2 - ny * tickHalf).toFixed(1),
        x2: (x2 + nx * tickHalf).toFixed(1), y2: (y2 + ny * tickHalf).toFixed(1),
        stroke: col, 'stroke-width': '1.8', 'stroke-linecap': 'round',
      });
      var cLine = makeEl('line', { x1: x1.toFixed(1), y1: y1.toFixed(1), x2: x2.toFixed(1), y2: y2.toFixed(1), stroke: col, 'stroke-width': '2.0', 'stroke-dasharray': '4 3' });
      var arr1 = makeDimArrow(x1, y1, ux, uy, col);
      var arr2 = makeDimArrow(x2, y2, -ux, -uy, col);
      var cDot1 = makeEl('circle', { cx: x1.toFixed(1), cy: y1.toFixed(1), r: '2.8', fill: '#FFFFFF', stroke: col, 'stroke-width': '1.8' });
      var cDot2 = makeEl('circle', { cx: x2.toFixed(1), cy: y2.toFixed(1), r: '2.8', fill: '#FFFFFF', stroke: col, 'stroke-width': '1.8' });
      entryG.appendChild(tick1);
      entryG.appendChild(tick2);
      entryG.appendChild(cLine);
      entryG.appendChild(arr1);
      entryG.appendChild(arr2);
      entryG.appendChild(cDot1);
      entryG.appendChild(cDot2);

      var mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      var txt = safeTrunc(cl.label || (cl.mm + ' mm'), 29);
      var tw = Math.max(60, txt.length * 5.25 + 16);
      var bestCx = mx, bestCy = my, bestScore = Infinity;
      for (var ci = 0; ci < CAND_OFFSETS.length; ci++) {
        var off = CAND_OFFSETS[ci];
        var cxTry = Math.max(roomLeft + tw / 2, Math.min(roomRight - tw / 2, mx + off[0]));
        var cyTry = Math.max(roomTop + 9, Math.min(roomBot - 9, my + off[1]));
        var sideBias = 0;
        if (cl.preferSide === 'right' && cxTry < mx + 20) sideBias += 38;
        if (cl.preferSide === 'left' && cxTry > mx - 20) sideBias += 38;
        if (cl.preferSide === 'bottom' && cyTry < my + 16) sideBias += 38;
        if (cl.preferSide === 'top' && cyTry > my - 16) sideBias += 38;
        var pScore = boxPenalty(cxTry - tw / 2, cyTry - 9, tw, 17, mx, my) + Math.hypot(cxTry - mx, cyTry - my) * 0.42 + sideBias;
        if (pScore < bestScore) {
          bestScore = pScore;
          bestCx = cxTry;
          bestCy = cyTry;
          if (pScore < 14) break;
        }
      }

      // Compute clean callout leader path from midpoint anchor -> pill border edge!
      function buildLeaderD(amx, amy, pcx, pcy, ptw) {
        var edgeX = pcx;
        var edgeY = pcy;
        if (Math.abs(pcx - amx) > ptw * 0.45) {
          edgeX = pcx > amx ? (pcx - ptw / 2) : (pcx + ptw / 2);
          edgeY = pcy;
        } else {
          edgeX = pcx;
          edgeY = pcy > amy ? (pcy - 8.5) : (pcy + 8.5);
        }
        // Crisp architectural 2-segment leader (diagonal stem + short horizontal shelf into pill)
        if (Math.abs(edgeX - amx) > 18 && Math.abs(edgeY - amy) > 10) {
          var kneeX = edgeX + (pcx > amx ? -10 : 10);
          return 'M ' + amx.toFixed(1) + ' ' + amy.toFixed(1) + ' L ' + kneeX.toFixed(1) + ' ' + edgeY.toFixed(1) + ' L ' + edgeX.toFixed(1) + ' ' + edgeY.toFixed(1);
        }
        return 'M ' + amx.toFixed(1) + ' ' + amy.toFixed(1) + ' L ' + edgeX.toFixed(1) + ' ' + edgeY.toFixed(1);
      }

      var leaderEl = makeEl('path', {
        d: buildLeaderD(mx, my, bestCx, bestCy, tw),
        fill: 'none',
        stroke: col,
        'stroke-width': '1.2',
        'stroke-dasharray': '2.5 2',
        opacity: '0.88',
      });
      var midAnchor = makeEl('circle', {
        cx: mx.toFixed(1), cy: my.toFixed(1), r: '2.5',
        fill: col, stroke: isDark ? '#0F172A' : '#FFFFFF', 'stroke-width': '1.1',
      });
      entryG.appendChild(leaderEl);
      entryG.appendChild(midAnchor);

      var pillBox = { x: bestCx - tw / 2, y: bestCy - 9, w: tw, h: 17 };
      occupiedRects.push(pillBox);
      placedPills.push(pillBox);

      var pillFill = isDark ? (pass ? '#064E3B' : '#450A0A') : '#FFFFFF';
      var pillInk = isDark ? (pass ? '#A7F3D0' : '#FECACA') : (pass ? '#047857' : '#B91C1C');
      var pRect = makeEl('rect', { x: (bestCx - tw / 2).toFixed(1), y: (bestCy - 9).toFixed(1), width: tw.toFixed(1), height: 17, rx: 8.5, fill: pillFill, stroke: col, 'stroke-width': '1.35' });
      var pTxt = makeEl('text', { x: bestCx.toFixed(1), y: (bestCy + 2.5).toFixed(1), 'text-anchor': 'middle', fill: pillInk, 'font-size': '8.8', 'font-weight': '800' }, txt);
      entryG.appendChild(pRect);
      entryG.appendChild(pTxt);
      clearGroup.appendChild(entryG);

      clearEntries.push({
        idx: clIdx, cl: cl, x1: x1, y1: y1, x2: x2, y2: y2,
        baseX1: x1, baseY1: y1, baseX2: x2, baseY2: y2,
        isHoriz: isHoriz, bwPx: bwPx, nx: nx, ny: ny, ux: ux, uy: uy,
        pillCx: bestCx, pillCy: bestCy, pillTw: tw,
        entryG: entryG, bandRect: bandRect, tick1: tick1, tick2: tick2,
        cLine: cLine, arr1: arr1, arr2: arr2, cDot1: cDot1, cDot2: cDot2,
        leaderEl: leaderEl, midAnchor: midAnchor, pRect: pRect, pTxt: pTxt,
        buildLeaderD: buildLeaderD, buildBandD: buildBandD,
        baseMm: cl.mm, col: col,
      });
    });
    svg.appendChild(clearGroup);

    var clearDeltaMm = 0;
    function updateDimArrow(poly, x, y, ux, uy, col) {
      var sz = 5.4, hw = 2.6;
      var p1x = x + ux * sz - uy * hw, p1y = y + uy * sz + ux * hw;
      var p2x = x + ux * sz + uy * hw, p2y = y + uy * sz - ux * hw;
      poly.setAttribute('points', x.toFixed(1) + ',' + y.toFixed(1) + ' ' + p1x.toFixed(1) + ',' + p1y.toFixed(1) + ' ' + p2x.toFixed(1) + ',' + p2y.toFixed(1));
      poly.setAttribute('fill', col);
    }

    function syncClearanceVisuals(cl, clockSec) {
      var effClock = isHeadlessFp ? cl * 6.0 : clockSec;
      var totalSteps = preset === 'dining' ? 4 : Math.max(3, clearEntries.length + 1);
      var stepInfo = SMfp.resolveActiveStep(cl, totalSteps);
      var activeClearIdx = preset === 'dining'
        ? (stepInfo.index < 2 ? -1 : Math.min(clearEntries.length - 1, stepInfo.index - 2))
        : (stepInfo.index <= 0 ? -1 : Math.min(clearEntries.length - 1, stepInfo.index - 1));

      // 1. Live physical movement when user drags Neufert Tune slider + subtle lively dining chair pull-out!
      var primary = clearEntries[0];
      var deltaPx = sw(clearDeltaMm);
      var moveItemId = (primary && primary.cl && primary.cl.moveItemId) || '';
      var moveAxis = (primary && primary.cl && primary.cl.moveAxis) || '';

      furnNodes.forEach(function (fn, idx) {
        var raw = Math.max(0, Math.min(1, (cl + 0.08 - idx * 0.05) / 0.22));
        var eased = SMfp.easeOutCubic(raw);
        fn.g.setAttribute('opacity', Math.max(0.28, eased).toFixed(2));
        var tx = 0;
        var ty = (1 - eased) * 7;
        // Physically slide target furniture when user tunes clearance slider!
        if (moveItemId && fn.it.id === moveItemId && !baseTriangle) {
          if (moveAxis === 'y') ty += deltaPx;
          if (moveAxis === 'x') tx += deltaPx;
        }
        // In dining room, shift bottom chairs together with dtable when tuned, and smoothly animate chair c2 pull-out!
        if (preset === 'dining' && moveItemId === 'dtable' && !baseTriangle && fn.it.type === 'chair') {
          ty += deltaPx;
        }
        if (fn.it.animatePull && cl > 0.45) {
          // Smooth breathing pull-out (-260mm upward toward top wall) proving 1090mm pull-out ergonomics!
          var pullWave = (Math.sin(effClock * 1.9 - Math.PI / 2) * 0.5 + 0.5);
          ty -= sw(260) * pullWave;
        }
        fn.g.setAttribute('transform', (Math.abs(tx) > 0.05 || Math.abs(ty) > 0.05) ? ('translate(' + tx.toFixed(1) + ' ' + ty.toFixed(1) + ')') : '');
      });

      // 2. Live update primary clearance geometry & pass/fail colors when user drags Neufert Tune slider!
      if (primary && !baseTriangle) {
        var liveMm = Math.max(150, Math.round(primary.baseMm + clearDeltaMm));
        var pass = liveMm >= (primary.cl.minMm || 0) && liveMm <= (primary.cl.maxMm || 99999);
        var col = pass ? '#059669' : '#DC2626';
        primary.col = col;
        var nx2 = primary.baseX2 + (moveAxis === 'x' ? deltaPx : 0);
        var ny2 = primary.baseY2 + (moveAxis === 'y' ? deltaPx : 0);
        primary.x2 = nx2;
        primary.y2 = ny2;
        var tH = 7.5;
        primary.cLine.setAttribute('x2', nx2.toFixed(1));
        primary.cLine.setAttribute('y2', ny2.toFixed(1));
        primary.cLine.setAttribute('stroke', col);
        primary.tick1.setAttribute('stroke', col);
        primary.tick2.setAttribute('x1', (nx2 - primary.nx * tH).toFixed(1));
        primary.tick2.setAttribute('y1', (ny2 - primary.ny * tH).toFixed(1));
        primary.tick2.setAttribute('x2', (nx2 + primary.nx * tH).toFixed(1));
        primary.tick2.setAttribute('y2', (ny2 + primary.ny * tH).toFixed(1));
        primary.tick2.setAttribute('stroke', col);
        primary.cDot1.setAttribute('stroke', col);
        primary.cDot2.setAttribute('cx', nx2.toFixed(1));
        primary.cDot2.setAttribute('cy', ny2.toFixed(1));
        primary.cDot2.setAttribute('stroke', col);
        updateDimArrow(primary.arr1, primary.x1, primary.y1, primary.ux, primary.uy, col);
        updateDimArrow(primary.arr2, nx2, ny2, -primary.ux, -primary.uy, col);

        primary.bandRect.setAttribute('d', primary.buildBandD(primary.x1, primary.y1, nx2, ny2));
        primary.bandRect.setAttribute('fill', col);
        primary.bandRect.setAttribute('stroke', col);

        var pmx = (primary.x1 + nx2) / 2, pmy = (primary.y1 + ny2) / 2;
        primary.midAnchor.setAttribute('cx', pmx.toFixed(1));
        primary.midAnchor.setAttribute('cy', pmy.toFixed(1));
        primary.midAnchor.setAttribute('fill', col);
        primary.leaderEl.setAttribute('d', primary.buildLeaderD(pmx, pmy, primary.pillCx, primary.pillCy, primary.pillTw));
        primary.leaderEl.setAttribute('stroke', col);

        primary.pRect.setAttribute('fill', isDark ? (pass ? '#064E3B' : '#450A0A') : '#FFFFFF');
        primary.pRect.setAttribute('stroke', col);
        primary.pTxt.setAttribute('fill', isDark ? (pass ? '#A7F3D0' : '#FECACA') : (pass ? '#047857' : '#B91C1C'));
        primary.pTxt.textContent = clearDeltaMm === 0
          ? safeTrunc(primary.cl.label || (liveMm + ' mm'), 29)
          : (liveMm + ' mm · ' + (pass ? '✓ Đạt Neufert' : '⚠ Chật (Vi phạm)'));
      }

      // 3. Ambient room-specific 60fps architectural motion (human reach arc, walking corridor stream, TV sightline!)
      while (roomBgMotionLayer.firstChild) roomBgMotionLayer.removeChild(roomBgMotionLayer.firstChild);
      if (cl > 0.12 && !baseTriangle) {
        if (preset === 'living-room') {
          // Subtle TV viewing sightline cone from Sofa center -> TV Console
          var sofaCx = sx(2150), sofaFrontY = sy(1260), tvTopY = sy(3120);
          var sightOp = activeClearIdx === -1 ? 0.11 : 0.055;
          roomBgMotionLayer.appendChild(makeEl('polygon', {
            points: sofaCx.toFixed(1) + ',' + sofaFrontY.toFixed(1) + ' ' + sx(1350).toFixed(1) + ',' + tvTopY.toFixed(1) + ' ' + sx(2950).toFixed(1) + ',' + tvTopY.toFixed(1),
            fill: isDark ? '#38BDF8' : '#0284C7',
            'fill-opacity': sightOp.toFixed(3),
          }));
          // Animated walking corridor path from bottom door up through 1050mm main left corridor!
          if (activeClearIdx === 1 || cl > 0.88) {
            var walkPts = [
              [sx(690), sy(3500)],
              [sx(600), sy(2650)],
              [sx(525), sy(1680)],
              [sx(525), sy(810)],
              [sx(525), sy(260)],
            ];
            var walkD = 'M ' + walkPts.map(function (pt) { return pt[0].toFixed(1) + ' ' + pt[1].toFixed(1); }).join(' L ');
            roomBgMotionLayer.appendChild(makeEl('path', {
              d: walkD, fill: 'none', stroke: '#059669', 'stroke-width': '1.6',
              'stroke-dasharray': '5 4', opacity: '0.45',
            }));
            SMfp.renderStreamParticles(roomBgMotionLayer, walkPts, effClock, {
              count: 4, speed: 0.32, radius: 3.1, color: '#059669', trailSteps: 3, opacity: 0.88,
            });
          }
          // Animated human hand-reach arc from Sofa edge across the 430mm gap!
          if (activeClearIdx === 0 || cl > 0.88) {
            var reachPulse = 0.72 + 0.28 * Math.sin(effClock * 2.8);
            var rR = sw(430) * reachPulse;
            roomBgMotionLayer.appendChild(makeEl('path', {
              d: 'M ' + (sofaCx - rR).toFixed(1) + ' ' + sofaFrontY.toFixed(1) + ' A ' + rR.toFixed(1) + ' ' + rR.toFixed(1) + ' 0 0 0 ' + (sofaCx + rR).toFixed(1) + ' ' + sofaFrontY.toFixed(1),
              fill: primary ? primary.col : '#059669',
              'fill-opacity': '0.10',
              stroke: primary ? primary.col : '#059669',
              'stroke-width': '1.2',
              'stroke-dasharray': '3 2',
              opacity: '0.78',
            }));
          }
          // Animated lounge chair swivel clearance arc in the 760mm gap!
          if (activeClearIdx === 2 || cl > 0.88) {
            var armX = sx(3510), armY = sy(1900);
            var swR = sw(460) * (0.82 + 0.18 * Math.sin(effClock * 2.4));
            roomBgMotionLayer.appendChild(makeEl('path', {
              d: 'M ' + armX.toFixed(1) + ' ' + (armY - swR).toFixed(1) + ' A ' + swR.toFixed(1) + ' ' + swR.toFixed(1) + ' 0 0 0 ' + armX.toFixed(1) + ' ' + (armY + swR).toFixed(1),
              fill: '#059669', 'fill-opacity': '0.09', stroke: '#059669', 'stroke-width': '1.1', 'stroke-dasharray': '3 2', opacity: '0.72',
            }));
          }
        } else if (preset === 'dining') {
          // Animated waiter/service flow stream gliding down right 1040mm corridor!
          if (activeClearIdx === 1 || cl > 0.88) {
            var srvPts = [[sx(3680), sy(3100)], [sx(3680), sy(1700)], [sx(3680), sy(320)]];
            roomBgMotionLayer.appendChild(makeEl('path', {
              d: 'M ' + srvPts[0][0].toFixed(1) + ' ' + srvPts[0][1].toFixed(1) + ' L ' + srvPts[2][0].toFixed(1) + ' ' + srvPts[2][1].toFixed(1),
              fill: 'none', stroke: '#059669', 'stroke-width': '1.4', 'stroke-dasharray': '4 4', opacity: '0.4',
            }));
            SMfp.renderStreamParticles(roomBgMotionLayer, srvPts, effClock, {
              count: 3, speed: 0.34, radius: 2.9, color: '#059669', trailSteps: 3, opacity: 0.86,
            });
          }
          // Ghost pull-out footprint behind chair c2 showing smooth chair slide room!
          if (cl > 0.45) {
            roomBgMotionLayer.appendChild(makeEl('rect', {
              x: sx(2050).toFixed(1), y: (sy(400) + deltaPx).toFixed(1),
              width: sw(420).toFixed(1), height: sw(660).toFixed(1), rx: 4,
              fill: primary ? primary.col : '#059669', 'fill-opacity': '0.07',
              stroke: primary ? primary.col : '#059669', 'stroke-width': '1', 'stroke-dasharray': '3 2', opacity: '0.55',
            }));
          }
        }
      }

      // 4. Dim & Illuminate focus + smooth dual bidirectional caliper particles on clearances!
      while (clearMotionLayer.firstChild) clearMotionLayer.removeChild(clearMotionLayer.firstChild);
      clearEntries.forEach(function (ce, idx) {
        var isAct = idx === activeClearIdx || activeClearIdx === -1 || cl > 0.88;
        var breathe = isAct ? (0.11 + 0.05 * Math.sin(effClock * 3.0 + idx)) : 0.03;
        ce.bandRect.setAttribute('fill-opacity', breathe.toFixed(3));
        ce.bandRect.setAttribute('stroke-opacity', isAct ? '0.32' : '0.10');
        ce.entryG.setAttribute('opacity', isAct ? '1' : '0.42');
        if (cl > 0.22) {
          var cmx = (ce.x1 + ce.x2) / 2, cmy = (ce.y1 + ce.y2) / 2;
          // Bidirectional outward caliper flow (center -> edge 1 & center -> edge 2) showing exact span!
          SMfp.renderStreamParticles(clearMotionLayer, [[cmx, cmy], [ce.x1, ce.y1]], effClock + idx * 0.35, {
            count: isAct ? 2 : 1, speed: 0.52, radius: isAct ? 2.5 : 1.7,
            color: ce.col, trailSteps: 2, opacity: isAct ? 0.92 : 0.36,
          });
          SMfp.renderStreamParticles(clearMotionLayer, [[cmx, cmy], [ce.x2, ce.y2]], effClock + idx * 0.35, {
            count: isAct ? 2 : 1, speed: 0.52, radius: isAct ? 2.5 : 1.7,
            color: ce.col, trailSteps: 2, opacity: isAct ? 0.92 : 0.36,
          });
          if (isAct && !baseTriangle) {
            SMfp.renderImpactSpark(clearMotionLayer, ce.x1, ce.y1, effClock, ce.col, { maxR: 8, period: 1.8 });
            SMfp.renderImpactSpark(clearMotionLayer, ce.x2, ce.y2, effClock + 0.4, ce.col, { maxR: 8, period: 1.8 });
          }
        }
      });
    }

    host.appendChild(svg);

    var lastFp = 0.85;
    var isHeadlessFp = SMfp.isHeadlessCapture();

    function syncTriangleVisuals(cl, clockSec) {
      if (!triGroup || !baseTriangle) return;
      var tri = getActiveTriangle();
      var info = computeTriMetrics(tri);
      triInfo = info;
      var col = info.pass ? '#059669' : '#DC2626';
      var effClock = isHeadlessFp ? cl * 6.0 : clockSec;
      var stepInfo = SMfp.resolveActiveStep(cl, 4);
      var step = stepInfo.index;

      // Update live geometry (responds immediately when user drags Stove Tune slider!)
      var ptsStr = tri.map(function (pt) { return sx(pt.x).toFixed(1) + ',' + sy(pt.y).toFixed(1); }).join(' ');
      triPoly.setAttribute('points', ptsStr);
      triPoly.setAttribute('fill', col);
      triPoly.setAttribute('fill-opacity', step >= 1 ? '0.13' : '0.05');

      var legPairs = [[0, 1, info.d12], [1, 2, info.d23], [2, 0, info.d31]];
      var triCx = (sx(tri[0].x) + sx(tri[1].x) + sx(tri[2].x)) / 3;
      var triCy = (sy(tri[0].y) + sy(tri[1].y) + sy(tri[2].y)) / 3;

      legPairs.forEach(function (pair, li) {
        var a = tri[pair[0]], b = tri[pair[1]];
        var x1 = sx(a.x), y1 = sy(a.y), x2 = sx(b.x), y2 = sy(b.y);
        var line = triLegs[li];
        line.setAttribute('x1', x1.toFixed(1));
        line.setAttribute('y1', y1.toFixed(1));
        line.setAttribute('x2', x2.toFixed(1));
        line.setAttribute('y2', y2.toFixed(1));
        line.setAttribute('stroke', col);
        // Sequential stroke-draw across progress 0.14..0.68
        var legFrac = SMfp.phaseWindow(cl, 0.12 + li * 0.14, 0.30 + li * 0.14);
        SMfp.drawStroke(line, legFrac, Math.hypot(x2 - x1, y2 - y1));

        var rawMx = (x1 + x2) / 2, rawMy = (y1 + y2) / 2;
        var vx = triCx - rawMx, vy = triCy - rawMy;
        var vLen = Math.hypot(vx, vy) || 1;
        var mx = rawMx + (vx / vLen) * 11, my = rawMy + (vy / vLen) * 11;
        var pill = triPills[li];
        var pillBg = isDark ? (info.pass ? '#064E3B' : '#450A0A') : '#FFFFFF';
        var pillFg = isDark ? (info.pass ? '#A7F3D0' : '#FECACA') : (info.pass ? '#047857' : '#B91C1C');
        pill.rect.setAttribute('x', (mx - 21).toFixed(1));
        pill.rect.setAttribute('y', (my - 8).toFixed(1));
        pill.rect.setAttribute('fill', pillBg);
        pill.rect.setAttribute('stroke', col);
        pill.txt.setAttribute('x', mx.toFixed(1));
        pill.txt.setAttribute('y', (my + 3).toFixed(1));
        pill.txt.setAttribute('fill', pillFg);
        pill.txt.textContent = pair[2].toFixed(2) + 'm';
        pill.g.setAttribute('opacity', SMfp.easeOutCubic(legFrac).toFixed(2));
      });

      tri.forEach(function (pt, vi) {
        triNodes[vi].setAttribute('cx', sx(pt.x).toFixed(1));
        triNodes[vi].setAttribute('cy', sy(pt.y).toFixed(1));
        triNodes[vi].setAttribute('fill', col);
      });

      triBannerRect.setAttribute('fill', col);
      triBannerText.textContent =
        'Chu vi Tam giác Bếp: ' + info.perimeterM.toFixed(2) + ' m  ·  ' +
        (info.pass ? '✓ Đạt chuẩn NKBA (3.6–7.9m)' : (!info.legOk ? '⚠ Cạnh > 2.74m ngoài chuẩn' : '✗ Vượt chuẩn NKBA'));

      // Live 60fps chef workflow pulse particles orbiting Fridge -> Sink -> Stove -> Fridge!
      while (triMotionLayer.firstChild) triMotionLayer.removeChild(triMotionLayer.firstChild);
      if (cl > 0.16) {
        var loopPts = [
          [sx(tri[0].x), sy(tri[0].y)],
          [sx(tri[1].x), sy(tri[1].y)],
          [sx(tri[2].x), sy(tri[2].y)],
          [sx(tri[0].x), sy(tri[0].y)],
        ];
        SMfp.renderStreamParticles(triMotionLayer, loopPts, effClock, {
          count: 4, speed: 0.24, radius: 3.6, color: col, trailSteps: 3, opacity: 0.94,
        });
        // Pulsing beacon on active work zone vertex
        var focusVert = tri[Math.min(2, Math.max(0, step - 1))];
        SMfp.renderImpactSpark(triMotionLayer, sx(focusVert.x), sy(focusVert.y), effClock, col, { maxR: 13, period: 1.5 });
      }
    }

    var fpRaf = SMfp.createRafLoop(function (_dt, clk) {
      syncTriangleVisuals(lastFp, clk);
      syncClearanceVisuals(lastFp, clk);
    });

    function setProgress(p) {
      var cl = Math.max(0, Math.min(1, Number(p) || 0));
      lastFp = cl;
      var triOp = Math.max(0, Math.min(1, (cl - 0.10) / 0.20));
      if (triGroup) {
        triGroup.setAttribute('opacity', triOp.toFixed(2));
        syncTriangleVisuals(cl, fpRaf.getClock());
      }
      var ov = Math.max(0, Math.min(1, (cl - 0.18) / 0.22));
      clearGroup.setAttribute('opacity', SMfp.easeOutCubic(ov).toFixed(2));
      syncClearanceVisuals(cl, fpRaf.getClock());
    }

    function setStoveShift(val) {
      if (!baseTriangle) return;
      stoveOffsetMm = Math.max(-500, Math.min(1300, Number(val) || 0));
      syncTriangleVisuals(lastFp, fpRaf.getClock());
    }

    function setClearDelta(val) {
      clearDeltaMm = Math.max(-250, Math.min(250, Number(val) || 0));
      syncClearanceVisuals(lastFp, fpRaf.getClock());
    }

    var api = {
      setProgress: setProgress,
      update: setProgress,
      setStoveShift: setStoveShift,
      setClearDelta: setClearDelta,
      triangleInfo: triInfo,
      destroy: function () { fpRaf.stop(); },
    };

    if (typeof window !== 'undefined' && !(opts && opts.__rebind)) {
      var activeImpl = api;
      var curDarkFp = isDark;
      var fpCtrl = {
        setTheme: function (surface) {
          var nextDark = surface === 'dark' || surface === 'navy';
          curDarkFp = nextDark;
          if (activeImpl && typeof activeImpl.destroy === 'function') activeImpl.destroy();
          var rebuilt = floorPlan(host, Object.assign({}, opts || {}, { isDark: nextDark, __rebind: true }));
          rebuilt.setProgress(lastFp);
          if (stoveOffsetMm !== 0 && typeof rebuilt.setStoveShift === 'function') rebuilt.setStoveShift(stoveOffsetMm);
          if (clearDeltaMm !== 0 && typeof rebuilt.setClearDelta === 'function') rebuilt.setClearDelta(clearDeltaMm);
          activeImpl = rebuilt;
          api.setProgress = rebuilt.setProgress;
          api.update = rebuilt.setProgress;
        },
        setParam: function (id, val) {
          if (id === 'stoveShift' && baseTriangle) {
            stoveOffsetMm = Math.max(-500, Math.min(1300, Number(val) || 0));
            if (activeImpl && typeof activeImpl.setStoveShift === 'function') activeImpl.setStoveShift(stoveOffsetMm);
          } else if (id === 'clearDelta' && clearEntries.length) {
            clearDeltaMm = Math.max(-250, Math.min(250, Number(val) || 0));
            if (activeImpl && typeof activeImpl.setClearDelta === 'function') activeImpl.setClearDelta(clearDeltaMm);
          }
        },
        resetCamera: function () {
          stoveOffsetMm = 0;
          clearDeltaMm = 0;
          if (activeImpl && typeof activeImpl.setStoveShift === 'function') activeImpl.setStoveShift(0);
          if (activeImpl && typeof activeImpl.setClearDelta === 'function') activeImpl.setClearDelta(0);
        },
        getMeta: function () {
          var fpControls = [];
          if (baseTriangle) {
            fpControls.push({ id: 'stoveShift', label: 'Dịch chuyển Bếp nấu', min: -500, max: 1300, step: 100, value: stoveOffsetMm, unit: 'mm' });
          } else if (clearEntries.length) {
            fpControls.push({ id: 'clearDelta', label: 'Thử điều chỉnh khoảng hở', min: -250, max: 250, step: 25, value: clearDeltaMm, unit: 'mm' });
          }
          return {
            is3d: false,
            title: (opts && opts.title) || spec.title,
            theme: curDarkFp ? 'dark' : 'light',
            variants: [],
            controls: fpControls,
          };
        },
      };
      window.__SIM_CTRL__ = fpCtrl;
      SMfp.emitMeta(fpCtrl);
      window.addEventListener('message', function (ev) {
        var m = ev && ev.data;
        if (!m) return;
        if (m.type === 'sim:requestMeta') SMfp.emitMeta(fpCtrl);
        if (m.type === 'sim:setTheme' && m.theme) fpCtrl.setTheme(m.theme);
        if (m.type === 'sim:setParam' && m.id) { fpCtrl.setParam(m.id, m.value); SMfp.emitMeta(fpCtrl); }
      });
    }
    setProgress(0.85);
    return api;
  }

  // ---- 2. 3D Interior Room Lighting Kelvin Sweep (Three.js PBR) ----
  function lighting3d(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    var o = opts || {};
    var kStart = Number(o.kelvinStart || o.fromK || o.minK || 2700);
    var kEnd = Number(o.kelvinEnd || o.toK || o.maxK || 6500);
    var criVal = Math.max(70, Math.min(99, Number(o.cri || 95)));
    var titleTxt = o.title ? safeTrunc(o.title, 44) : '';
    var THREE = global.THREE;

    var SMl = getSM();
    var isCinemaL = Boolean(typeof window !== 'undefined' && window.__CINEMA_SHELL__);
    var isDarkL = detectDark(opts, host);
    var isHeadlessL = SMl.isHeadlessCapture();

    host.innerHTML = '';
    var stageBox = document.createElement('div');
    stageBox.setAttribute('data-vendor-viz', 'interior-lighting3d');
    stageBox.style.cssText = 'position:relative;width:100%;height:100%;min-height:220px;overflow:hidden;border-radius:12px;';
    host.appendChild(stageBox);

    if (titleTxt && !isCinemaL) {
      var topBadge = document.createElement('div');
      topBadge.style.cssText =
        'position:absolute;left:12px;top:10px;box-sizing:border-box;max-width:calc(100% - 24px);z-index:5;padding:5px 10px;border-radius:8px;background:rgba(15,23,42,0.82);border:1px solid rgba(148,163,184,0.28);color:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;font-size:11px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
      topBadge.textContent = titleTxt;
      stageBox.appendChild(topBadge);
    }

    // HUD pill showing live Kelvin, mood label & CRI (floats compactly at top-right in Cinema Shell so subtitles & Tune sliders never overlap!)
    var hud = document.createElement('div');
    hud.style.cssText = isCinemaL
      ? 'position:absolute;right:14px;top:12px;box-sizing:border-box;z-index:5;display:inline-flex;align-items:center;gap:10px;padding:6px 11px;border-radius:999px;background:rgba(15,23,42,0.82);backdrop-filter:blur(8px);border:1px solid rgba(148,163,184,0.28);color:#F8FAFC;font-family:"Be Vietnam Pro",-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;font-size:11px;font-weight:700;'
      : 'position:absolute;left:12px;right:12px;bottom:10px;box-sizing:border-box;z-index:5;display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 11px;border-radius:10px;background:rgba(15,23,42,0.88);border:1px solid rgba(148,163,184,0.24);color:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;font-size:11.2px;font-weight:700;';
    var hudLeft = document.createElement('span');
    hudLeft.style.cssText = 'min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
    var hudRight = document.createElement('span');
    hudRight.style.cssText = 'padding:2.5px 8px;border-radius:999px;font-size:10px;font-weight:800;white-space:nowrap;flex-shrink:0;';
    hud.appendChild(hudLeft);
    hud.appendChild(hudRight);

    if (!THREE) {
      // Clean SVG fallback if WebGL is unavailable
      var fb = document.createElement('div');
      fb.style.cssText = 'width:100%;height:100%;min-height:220px;border-radius:12px;display:flex;align-items:center;justify-content:center;background:#1E293B;color:#F8FAFC;font-weight:700;';
      fb.textContent = 'Phòng 3D Ánh sáng (' + kStart + 'K – ' + kEnd + 'K)';
      stageBox.appendChild(fb);
      stageBox.appendChild(hud);
      return { setProgress: function () {}, update: function () {} };
    }

    var w = Math.max(240, stageBox.clientWidth || host.clientWidth || 460);
    var h = Math.max(200, stageBox.clientHeight || host.clientHeight || 300);
    var renderer = new THREE.WebGLRenderer({ antialias: true, alpha: isCinemaL, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (THREE.ACESFilmicToneMapping !== undefined) {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.06;
    }
    renderer.domElement.style.cssText = 'width:100%;height:100%;display:block;border-radius:12px;cursor:grab;';
    stageBox.appendChild(renderer.domElement);
    stageBox.appendChild(hud);

    var scene = new THREE.Scene();
    if (isCinemaL) {
      scene.background = null;
      renderer.setClearColor(0x000000, 0);
    } else {
      // Rich twilight architectural backdrop so 3-layer illumination & Kelvin glow stand out vividly!
      scene.background = new THREE.Color('#111827');
    }
    var camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 40);
    var isWorkspace = o.roomPreset === 'workspace' || /góc làm việc|bàn làm việc|văn phòng|học tập|study|office/i.test(titleTxt);

    // Room shell (Floor, Back wall, Left wall, Ceiling cornice) with real shadow reception
    var floorMat = new THREE.MeshStandardMaterial({ color: 0xa6784e, roughness: 0.58, metalness: 0.06 });
    var floor = new THREE.Mesh(new THREE.BoxGeometry(6, 0.12, 4.8), floorMat);
    floor.position.set(0, -0.06, 0);
    floor.receiveShadow = true;
    scene.add(floor);

    var wallMat = new THREE.MeshStandardMaterial({ color: 0xd6cdc0, roughness: 0.88 });
    var backWall = new THREE.Mesh(new THREE.BoxGeometry(6, 3.2, 0.14), wallMat);
    backWall.position.set(0, 1.6, -2.4);
    backWall.receiveShadow = true;
    scene.add(backWall);

    var leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.2, 4.8), wallMat);
    leftWall.position.set(-3, 1.6, 0);
    leftWall.receiveShadow = true;
    scene.add(leftWall);

    // Layer 1 (Ambient): Ceiling Cornice + Glowing LED Cove Wash Strip!
    var corniceMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
    var backCornice = new THREE.Mesh(new THREE.BoxGeometry(6, 0.16, 0.24), corniceMat);
    backCornice.position.set(0, 3.08, -2.26);
    scene.add(backCornice);
    var coveGlowMat = new THREE.MeshBasicMaterial({ color: 0xffd28a });
    var backCoveStrip = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.055, 0.06), coveGlowMat);
    backCoveStrip.position.set(0, 2.98, -2.31);
    scene.add(backCoveStrip);
    var leftCoveStrip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.055, 4.3), coveGlowMat);
    leftCoveStrip.position.set(-2.90, 2.98, -0.1);
    scene.add(leftCoveStrip);
    // Soft glowing wall-wash plane right beneath cove strip
    var coveWashMat = new THREE.MeshBasicMaterial({
      color: 0xffd28a,
      transparent: true,
      opacity: 0.13,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    var backCoveWash = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 0.65), coveWashMat);
    backCoveWash.position.set(0, 2.66, -2.31);
    scene.add(backCoveWash);

    // Room Furniture (Living Room Sofa + Accent Cushion + Floor Lamp OR Study Workspace Desk + Monitor + Desk Lamp)
    var rug = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.02, 2.2), new THREE.MeshStandardMaterial({ color: 0xd9cfc0, roughness: 0.94 }));
    rug.position.set(0.2, 0.01, -0.4);
    rug.receiveShadow = true;
    scene.add(rug);

    if (isWorkspace) {
      var deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 0.95), new THREE.MeshStandardMaterial({ color: 0xa47449, roughness: 0.48 }));
      deskTop.position.set(0.15, 0.74, -1.45);
      deskTop.castShadow = true;
      deskTop.receiveShadow = true;
      scene.add(deskTop);
      [[-0.95, -0.38], [0.95, -0.38], [-0.95, 0.38], [0.95, 0.38]].forEach(function (leg) {
        var dl = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.72, 8), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 }));
        dl.position.set(0.15 + leg[0], 0.36, -1.45 + leg[1]);
        dl.castShadow = true;
        scene.add(dl);
      });
      var monScreen = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.54, 0.04), new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x1d4ed8, emissiveIntensity: 0.45, roughness: 0.3 }));
      monScreen.position.set(0.15, 1.18, -1.72);
      monScreen.castShadow = true;
      scene.add(monScreen);
      var chairSeat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.62), new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.75 }));
      chairSeat.position.set(0.15, 0.46, -0.58);
      chairSeat.castShadow = true;
      scene.add(chairSeat);
    } else {
      var sofaMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.82 });
      var sofaSeat = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.42, 0.92), sofaMat);
      sofaSeat.position.set(0.2, 0.24, -1.55);
      sofaSeat.castShadow = true;
      sofaSeat.receiveShadow = true;
      scene.add(sofaSeat);
      var sofaBack = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.56, 0.22), sofaMat);
      sofaBack.position.set(0.2, 0.66, -1.9);
      sofaBack.castShadow = true;
      sofaBack.receiveShadow = true;
      scene.add(sofaBack);
      // 10% Terracotta Accent Cushions on sofa
      var cushionMat = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.85 });
      [-0.65, 0.95].forEach(function (cx) {
        var cush = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.14), cushionMat);
        cush.position.set(cx, 0.58, -1.68);
        cush.rotation.z = cx < 0 ? 0.12 : -0.14;
        cush.castShadow = true;
        scene.add(cush);
      });
      var tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 0.7), new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.42 }));
      tableTop.position.set(0.2, 0.42, -0.25);
      tableTop.castShadow = true;
      tableTop.receiveShadow = true;
      scene.add(tableTop);
      [[-0.56, -0.28], [0.56, -0.28], [-0.56, 0.28], [0.56, 0.28]].forEach(function (leg) {
        var lMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.4, 8), new THREE.MeshStandardMaterial({ color: 0x5c3a1e, roughness: 0.55 }));
        lMesh.position.set(0.2 + leg[0], 0.2, -0.25 + leg[1]);
        lMesh.castShadow = true;
        scene.add(lMesh);
      });
    }

    // Layer 2 (Task): Standing Floor Reading Lamp beside sofa/desk + glowing shade!
    var floorLampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.65, 10), new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.3 }));
    floorLampPole.position.set(-1.55, 0.82, -1.45);
    scene.add(floorLampPole);
    var floorShadeMat = new THREE.MeshBasicMaterial({ color: 0xffe4b5 });
    var floorLampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.28, 18), floorShadeMat);
    floorLampShade.position.set(-1.55, 1.68, -1.45);
    scene.add(floorLampShade);
    var taskBeamMat = new THREE.MeshBasicMaterial({
      color: 0xffd28a,
      transparent: true,
      opacity: 0.15,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    var floorTaskCone = new THREE.Mesh(new THREE.ConeGeometry(0.88, 1.48, 22, 1, true), taskBeamMat);
    floorTaskCone.position.set(-1.55, 0.82, -1.45);
    scene.add(floorTaskCone);

    // Framed Artwork on back wall + Layer 3 (Accent) Ceiling Track Spotlight aimed at painting!
    var frame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.82, 0.05), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35 }));
    frame.position.set(0.2, 1.85, -2.31);
    frame.castShadow = true;
    scene.add(frame);
    var canvasArt = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.68, 0.06), new THREE.MeshStandardMaterial({ color: 0xea580c, emissive: 0x7c2d12, emissiveIntensity: 0.32, roughness: 0.65 }));
    canvasArt.position.set(0.2, 1.85, -2.30);
    scene.add(canvasArt);

    var trackBar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.05, 0.06), new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 }));
    trackBar.position.set(0.2, 2.98, -1.35);
    scene.add(trackBar);
    var spotHead = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.20, 14), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.25 }));
    spotHead.position.set(0.2, 2.86, -1.35);
    spotHead.rotation.x = 0.65;
    scene.add(spotHead);
    var accentConeMat = new THREE.MeshBasicMaterial({
      color: 0xffd28a,
      transparent: true,
      opacity: 0.18,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    var accentCone = new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.48, 22, 1, true), accentConeMat);
    accentCone.position.set(0.2, 2.28, -1.84);
    accentCone.rotation.x = -0.68;
    scene.add(accentCone);

    // Pendant Lamp Shade + Emissive Bulb + Additive Glowing Halo
    var cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.9, 8), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
    cord.position.set(0.2, 2.75, -0.25);
    scene.add(cord);
    var shade = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.28, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.32, metalness: 0.65, side: THREE.DoubleSide }));
    shade.position.set(0.2, 2.24, -0.25);
    scene.add(shade);
    var bulbMat = new THREE.MeshBasicMaterial({ color: 0xfff3d6 });
    var bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 16), bulbMat);
    bulb.position.set(0.2, 2.11, -0.25);
    scene.add(bulb);
    var haloMat = new THREE.MeshBasicMaterial({
      color: 0xffd28a,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    var bulbHalo = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 16), haloMat);
    bulbHalo.position.set(0.2, 2.08, -0.25);
    scene.add(bulbHalo);

    // Balanced V-Ray-style 3-Layer Three.js Lights (vivid Kelvin beams + rich shadow contrast, ZERO white blowout!)
    var amb = new THREE.HemisphereLight(0xffdfba, 0x1e293b, 0.26);
    scene.add(amb);

    // Layer 1 Ambient Cove Bounce Light
    var coveLight = new THREE.PointLight(0xffcf87, 1.55, 12, 1.2);
    coveLight.position.set(-0.8, 2.8, -1.7);
    scene.add(coveLight);

    // Layer 2 Task Pendant SpotLight casting crisp bright pool on table/rug!
    var mainLight = new THREE.SpotLight(0xffcf87, 4.6, 12, Math.PI * 0.34, 0.62, 1.2);
    mainLight.position.set(0.2, 2.10, -0.25);
    mainLight.target.position.set(0.2, 0.0, -0.25);
    mainLight.castShadow = true;
    mainLight.shadow.mapSize.width = 512;
    mainLight.shadow.mapSize.height = 512;
    mainLight.shadow.bias = -0.002;
    scene.add(mainLight);
    scene.add(mainLight.target);

    // Layer 2 Floor Task Reading Light
    var floorTaskLight = new THREE.PointLight(0xffcf87, 2.1, 6.5, 1.2);
    floorTaskLight.position.set(-1.55, 1.55, -1.45);
    scene.add(floorTaskLight);

    // Layer 3 Accent Artwork SpotLight making painting glow dramatically!
    var accentLight = new THREE.SpotLight(0xffdfba, 4.2, 8, Math.PI * 0.20, 0.50, 1.2);
    accentLight.position.set(0.2, 2.86, -1.25);
    accentLight.target.position.set(0.2, 1.85, -2.30);
    scene.add(accentLight);
    scene.add(accentLight.target);

    // Subtle 3-Layer Badge Strip in top-right (non-overlapping with title!)
    if (!isCinemaL) {
      var layerStrip = document.createElement('div');
      layerStrip.style.cssText = 'position:absolute;right:12px;top:10px;z-index:5;display:flex;gap:4px;font-family:"Be Vietnam Pro",system-ui,sans-serif;font-size:9.5px;font-weight:800;';
      ['Ambient', 'Task', 'Accent'].forEach(function (lbl, idx) {
        var p = document.createElement('span');
        p.style.cssText = 'padding:3px 7px;border-radius:999px;background:rgba(15,23,42,0.82);border:1px solid rgba(251,191,36,0.55);color:#FDE68A;';
        p.textContent = (idx + 1) + '. ' + lbl;
        layerStrip.appendChild(p);
      });
      stageBox.appendChild(layerStrip);
      if (topBadge) {
        var alignLayers = function () {
          var stacked = topBadge.offsetWidth + layerStrip.offsetWidth + 36 > stageBox.clientWidth;
          layerStrip.style.top = stacked ? (topBadge.offsetHeight + 16) + 'px' : '10px';
        };
        alignLayers();
        if (global.ResizeObserver) new global.ResizeObserver(alignLayers).observe(stageBox);
      }
    }

    function syncSize() {
      var nw = Math.max(220, stageBox.clientWidth || host.clientWidth || w);
      var nh = Math.max(180, stageBox.clientHeight || host.clientHeight || h);
      if (Math.abs(nw - w) > 2 || Math.abs(nh - h) > 2) {
        w = nw;
        h = nh;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      }
    }

    // Vivid Additive Volumetric Light Cone + Luminous Pool Disk on floor/rug + Dust Motes!
    var coneMat = new THREE.MeshBasicMaterial({
      color: 0xffd28a,
      transparent: true,
      opacity: 0.18,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    var lightCone = new THREE.Mesh(new THREE.ConeGeometry(1.55, 2.05, 28, 1, true), coneMat);
    lightCone.position.set(0.2, 1.08, -0.25);
    scene.add(lightCone);
    var poolMat = new THREE.MeshBasicMaterial({
      color: 0xffd28a,
      transparent: true,
      opacity: 0.11,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    var lightPool = new THREE.Mesh(new THREE.CircleGeometry(1.38, 32), poolMat);
    lightPool.rotation.x = -Math.PI / 2;
    lightPool.position.set(0.2, 0.03, -0.25);
    scene.add(lightPool);

    var motes = [];
    var moteGeo = new THREE.SphereGeometry(0.026, 8, 8);
    var moteMat = new THREE.MeshBasicMaterial({ color: 0xfff3d6, transparent: true, opacity: 0.72 });
    for (var mi = 0; mi < 14; mi++) {
      var mMesh = new THREE.Mesh(moteGeo, moteMat);
      mMesh.userData = {
        a: (mi / 14) * Math.PI * 2,
        r: 0.25 + (mi % 5) * 0.22,
        y0: 0.45 + (mi % 4) * 0.38,
        ph: mi * 0.75,
      };
      scene.add(mMesh);
      motes.push(mMesh);
    }

    var lastP3 = 0.35;
    var userKelvin = null;
    var curCri = criVal;
    var activePresetL = 'auto';
    var kelvinSpring = { value: kStart + (kEnd - kStart) * 0.35, velocity: 0 };
    var dragYawOffset = 0;
    var dragPitchOffset = 0;
    var dragging = false, dragX0 = 0, dragY0 = 0;

    renderer.domElement.addEventListener('pointerdown', function (ev) {
      dragging = true;
      dragX0 = ev.clientX;
      dragY0 = ev.clientY;
      renderer.domElement.style.cursor = 'grabbing';
    });
    window.addEventListener('pointermove', function (ev) {
      if (!dragging) return;
      dragYawOffset += (ev.clientX - dragX0) * 0.008;
      dragPitchOffset = Math.max(-0.35, Math.min(0.45, dragPitchOffset + (ev.clientY - dragY0) * 0.006));
      dragX0 = ev.clientX;
      dragY0 = ev.clientY;
    });
    window.addEventListener('pointerup', function () {
      dragging = false;
      renderer.domElement.style.cursor = 'grab';
    });

    function renderLighting(cl, clockSec, dt) {
      syncSize();
      var targetK = userKelvin !== null ? userKelvin : Math.round(kStart + (kEnd - kStart) * cl);
      if (isHeadlessL || dt <= 0) {
        kelvinSpring = { value: targetK, velocity: 0 };
      } else {
        kelvinSpring = SMl.stepSpring(kelvinSpring, targetK, dt, 160);
      }
      var kelvin = Math.round(kelvinSpring.value);
      var rgb = kelvinToRgb(kelvin);
      var hex = rgbHex(rgb);
      var col = new THREE.Color(hex);
      // Amplify warm golden amber vs crisp cool blue-white so Kelvin shift is unmistakable on walls & beams!
      var warmTint = kelvin < 3500 ? col.clone().lerp(new THREE.Color('#ff9d2e'), 0.28) : kelvin > 5200 ? col.clone().lerp(new THREE.Color('#93c5fd'), 0.22) : col.clone();
      mainLight.color.copy(warmTint);
      coveLight.color.copy(warmTint);
      floorTaskLight.color.copy(warmTint);
      accentLight.color.copy(warmTint).lerp(new THREE.Color('#fffbeb'), 0.25);
      bulbMat.color.copy(warmTint).lerp(new THREE.Color('#ffffff'), 0.45);
      haloMat.color.copy(warmTint);
      coneMat.color.copy(warmTint);
      poolMat.color.copy(warmTint);
      coveGlowMat.color.copy(warmTint).lerp(new THREE.Color('#ffffff'), 0.35);
      coveWashMat.color.copy(warmTint);
      floorShadeMat.color.copy(warmTint).lerp(new THREE.Color('#ffffff'), 0.3);
      taskBeamMat.color.copy(warmTint);
      accentConeMat.color.copy(warmTint);
      moteMat.color.copy(warmTint).lerp(new THREE.Color('#ffffff'), 0.45);
      amb.color.copy(warmTint).lerp(new THREE.Color('#ffffff'), 0.25);

      // Visually simulate CRI fidelity on artwork & warm oak surfaces!
      var criFactor = Math.max(0.25, Math.min(1, (curCri - 65) / 33));
      canvasArt.material.color.setHex(0x888888).lerp(new THREE.Color(0xea580c), criFactor);
      canvasArt.material.emissive.copy(warmTint).multiplyScalar(0.32 * criFactor);
      floorMat.color.setHex(0x7c7772).lerp(new THREE.Color(0xa6784e), criFactor);

      var effClock = isHeadlessL ? cl * 6.0 : clockSec;
      motes.forEach(function (m) {
        var ang = m.userData.a + effClock * 0.35;
        m.position.set(
          0.2 + Math.cos(ang) * m.userData.r,
          m.userData.y0 + Math.sin(effClock * 1.1 + m.userData.ph) * 0.14,
          -0.25 + Math.sin(ang) * m.userData.r,
        );
      });

      var yaw = 0.55 + (cl - 0.5) * 0.34 + Math.sin(effClock * 0.38) * 0.05 + dragYawOffset;
      var distMul = w < h ? 1.18 : 1.0;
      camera.position.set(
        Math.sin(yaw) * 5.2 * distMul,
        (2.35 + dragPitchOffset * 2.1) * distMul,
        Math.cos(yaw) * 4.8 * distMul,
      );
      camera.lookAt(0.0, 0.95, -0.6);
      renderer.render(scene, camera);

      var mood = kelvin < 3300 ? 'Vàng ấm · Thư giãn' : kelvin < 4800 ? 'Trung tính · Bảo tàng' : 'Trắng ngày · Studio D65';
      hudLeft.textContent = 'Nhiệt độ màu: ' + kelvin + 'K · CRI ' + curCri;
      hudRight.textContent = mood;
      hudRight.style.background = hex;
      hudRight.style.color = computeHexLrvPct(hex) >= 34 ? '#0F172A' : '#FFFFFF';
    }

    var rafL = SMl.createRafLoop(function (dt, clk) {
      renderLighting(lastP3, clk, dt);
    });

    function setProgress(p) {
      lastP3 = Math.max(0, Math.min(1, Number(p) || 0));
      renderLighting(lastP3, rafL.getClock(), 0);
    }

    if (typeof window !== 'undefined') {
      var lCtrl = {
        setTheme: function (surface) {
          isDarkL = surface === 'dark' || surface === 'navy';
          if (isCinemaL) {
            scene.background = null;
            renderer.setClearColor(0x000000, 0);
          } else {
            scene.background = new THREE.Color(isDarkL ? (surface === 'navy' ? '#0B1222' : '#131926') : '#E8ECF2');
          }
          renderLighting(lastP3, rafL.getClock(), 0);
        },
        setVariant: function (name) {
          activePresetL = name || 'auto';
          if (name === 'warm-2700') userKelvin = 2700;
          else if (name === 'neutral-4000') userKelvin = 4000;
          else if (name === 'daylight-6500') userKelvin = 6500;
          else userKelvin = null;
          renderLighting(lastP3, rafL.getClock(), 0);
        },
        setParam: function (id, val) {
          if (id === 'kelvin') {
            userKelvin = Math.max(2200, Math.min(7000, Number(val) || 4000));
            activePresetL = userKelvin < 3300 ? 'warm-2700' : userKelvin < 4800 ? 'neutral-4000' : 'daylight-6500';
            renderLighting(lastP3, rafL.getClock(), 0);
          } else if (id === 'cri') {
            curCri = Math.max(70, Math.min(98, Number(val) || 95));
            renderLighting(lastP3, rafL.getClock(), 0);
          }
        },
        resetCamera: function () {
          dragYawOffset = 0;
          dragPitchOffset = 0;
          userKelvin = null;
          curCri = criVal;
          activePresetL = 'auto';
          renderLighting(lastP3, rafL.getClock(), 0);
        },
        getMeta: function () {
          var liveK = userKelvin !== null ? userKelvin : Math.round(kStart + (kEnd - kStart) * lastP3);
          return {
            is3d: true,
            title: titleTxt || 'Mô phỏng 3D Nhiệt độ màu & CRI',
            theme: isDarkL ? 'dark' : 'light',
            activeVariant: activePresetL === 'auto' ? 'warm-2700' : activePresetL,
            variants: [
              { name: 'warm-2700', label: '2700K · Ấm áp' },
              { name: 'neutral-4000', label: '4000K · Trung tính' },
              { name: 'daylight-6500', label: '6500K · Ban ngày' },
            ],
            controls: [
              { id: 'kelvin', label: 'Nhiệt độ màu', min: 2200, max: 7000, step: 100, value: liveK, unit: 'K' },
              { id: 'cri', label: 'Chỉ số hoàn màu CRI', min: 70, max: 98, step: 1, value: curCri, unit: '' },
            ],
          };
        },
      };
      window.__SIM_CTRL__ = lCtrl;
      SMl.emitMeta(lCtrl);
      window.addEventListener('message', function (ev) {
        var m = ev && ev.data;
        if (!m) return;
        if (m.type === 'sim:requestMeta') SMl.emitMeta(lCtrl);
        if (m.type === 'sim:setTheme' && m.theme) lCtrl.setTheme(m.theme);
        if (m.type === 'sim:setVariant' && m.variant) { lCtrl.setVariant(m.variant); SMl.emitMeta(lCtrl); }
        if (m.type === 'sim:setParam' && m.id) { lCtrl.setParam(m.id, m.value); SMl.emitMeta(lCtrl); }
        if (m.type === 'sim:resetCamera') { lCtrl.resetCamera(); SMl.emitMeta(lCtrl); }
      });
    }
    setProgress(0.35);
    return { setProgress: setProgress, update: setProgress, kelvinToRgb: kelvinToRgb, destroy: function () { rafL.stop(); } };
  }

  // ---- 3. Architectural Material Moodboard (60-30-10 Proportion, Live Weighted LRV, Specular Sheen & What-if) ----
  function materialBoard(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    var SMm = getSM();
    var isCinemaM = Boolean(typeof window !== 'undefined' && window.__CINEMA_SHELL__);
    var isDark = detectDark(opts, host);
    var isHeadlessM = SMm.isHeadlessCapture();
    var o = opts || {};

    var baseMats = (o && Array.isArray(o.materials) && o.materials.length)
      ? o.materials.slice(0, 4)
      : [
          { name: 'Gỗ Sồi Tự Nhiên', type: 'wood', hex: '#C69C6D', lrv: 42, ratio: '40%', roughness: '0.55 (Mờ nhẹ)', usage: 'Sàn & Hệ tủ chính' },
          { name: 'Đá Terrazzo Kem', type: 'stone', hex: '#E8E2D5', lrv: 74, ratio: '30%', roughness: '0.30 (Bán bóng)', usage: 'Mặt bếp & Đảo bếp' },
          { name: 'Vải Linen Thô', type: 'fabric', hex: '#D6CFC2', lrv: 62, ratio: '20%', roughness: '0.92 (Mịn mờ)', usage: 'Sofa & Rèm cửa' },
          { name: 'Đồng Xước (Brass)', type: 'metal', hex: '#B8860B', lrv: 36, ratio: '10%', roughness: '0.28 (Ánh kim)', usage: 'Tay nắm & Đèn thả' },
        ];
    var industrialMats = [
      { name: 'Bê Tông Trần Xám', type: 'stone', hex: '#525866', lrv: 18, ratio: '50%', roughness: '0.78 (Thô lì)', usage: 'Tường & Trần thô' },
      { name: 'Gỗ Óc Chó Trầm', type: 'wood', hex: '#5A3E2B', lrv: 14, ratio: '25%', roughness: '0.48 (Bán mờ)', usage: 'Sàn & Mặt bàn' },
      { name: 'Da Nâu Đen Lì', type: 'fabric', hex: '#3B2F2F', lrv: 9, ratio: '15%', roughness: '0.72 (Mịn mờ)', usage: 'Sofa & Ghế tựa' },
      { name: 'Thép Đen Mờ', type: 'metal', hex: '#272B33', lrv: 8, ratio: '10%', roughness: '0.32 (Ánh kim)', usage: 'Khung cửa & Đèn ray' },
    ];
    var boardTitle = o && o.title ? safeTrunc(o.title, 60) : 'Bảng Vật Liệu Nội Thất · Tỷ Lệ & Hệ Số Phản Xạ LRV';

    var activeVariantM = 'base';
    var ambientLux = 300;
    var lastMbP = 0.85;

    var defaultUsageByType = {
      wood: 'Sàn & Hệ tủ chủ đạo',
      stone: 'Ốp diện tường & Mặt bàn',
      fabric: 'Sofa, Đệm & Rèm tiêu âm',
      metal: 'Chi tiết nhấn & Đèn trang trí',
    };
    var defaultRoughByType = {
      wood: '0.55 (Mờ tự nhiên)',
      stone: '0.32 (Bán bóng)',
      fabric: '0.90 (Thô tiêu âm)',
      metal: '0.28 (Xước ánh kim)',
    };

    var tileRefs = [];
    var lrvHeaderPill = null;

    function buildBoardDom() {
      var mats = activeVariantM === 'industrial' ? industrialMats : baseMats;
      var parsed = mats.map(function (m, idx) {
        var matName = safeTrunc(m.name || m.label || m.title || ('Vật liệu ' + (idx + 1)), 28);
        var nameLow = matName.toLowerCase();
        var inferredType = m.type || (
          /gỗ|wood|oak|walnut|sồi|óc chó|tre|veneer|laminate/.test(nameLow) ? 'wood' :
          /đá|terrazzo|stone|marble|granite|bê tông|gạch|sơn|thạch cao|vữa/.test(nameLow) ? 'stone' :
          /vải|linen|fabric|nhung|nỉ|cotton|thảm|da|gỗ tiêu âm|tiêu âm/.test(nameLow) ? 'fabric' : 'metal'
        );
        var defaultHexByType = { wood: '#C69C6D', stone: '#E8E2D5', fabric: '#D6CFC2', metal: '#B8860B' };
        var swatchHex = m.hex || m.color || defaultHexByType[inferredType] || '#D6CFC2';
        var lrvVal = (m.lrv !== undefined && m.lrv !== null && m.lrv !== '')
          ? Math.max(1, Math.min(99, Math.round(Number(String(m.lrv).replace('%', '')) || 50)))
          : computeHexLrvPct(swatchHex);
        var ratioRaw = m.ratio !== undefined ? m.ratio : (m.share !== undefined ? m.share : (m.pct !== undefined ? m.pct : ''));
        var ratioNum = Number(String(ratioRaw).replace(/[^0-9.]/g, '')) || Math.round(100 / mats.length);
        var ratioStr = ratioRaw !== '' && ratioRaw !== null && ratioRaw !== undefined
          ? (/%$/.test(String(ratioRaw).trim()) ? String(ratioRaw).trim() : (String(ratioRaw).trim() + '%'))
          : (ratioNum + '%');
        var roughNum = Number(String(m.roughness || '').match(/0\.\d+/)?.[0]) || (inferredType === 'metal' ? 0.28 : inferredType === 'stone' ? 0.32 : inferredType === 'wood' ? 0.55 : 0.90);
        return {
          idx: idx, name: matName, type: inferredType, hex: swatchHex, lrv: lrvVal,
          ratioNum: ratioNum, ratioStr: ratioStr, roughNum: roughNum,
          roughVal: m.roughness ? ('Nhám: ' + safeTrunc(m.roughness, 24)) : ('Nhám: ' + defaultRoughByType[inferredType]),
          usageVal: safeTrunc(m.usage || m.role || m.note || m.desc || defaultUsageByType[inferredType], 26),
        };
      });

      var ratioSum = parsed.reduce(function (s, x) { return s + x.ratioNum; }, 0) || 100;
      var weightedLrv = Math.round(parsed.reduce(function (s, x) { return s + (x.ratioNum / ratioSum) * x.lrv; }, 0));
      var lrvMood = weightedLrv >= 55 ? 'Sáng thoáng · Tiết kiệm đèn' : weightedLrv >= 35 ? 'Cân bằng · Ấm áp' : 'Trầm sâu · Cần tăng đèn ×2';
      var lrvAccent = weightedLrv >= 55 ? (isDark ? '#34D399' : '#059669') : weightedLrv >= 35 ? (isDark ? '#FBBF24' : '#D97706') : (isDark ? '#FB7185' : '#DC2626');

      host.innerHTML = '';
      tileRefs = [];
      var wrap = document.createElement('div');
      wrap.style.cssText =
        'display:flex;flex-direction:column;justify-content:center;gap:10px;width:100%;height:100%;padding:' + (isCinemaM ? '10px 18px' : '8px 10px') + ';box-sizing:border-box;border-radius:14px;' +
        (isCinemaM ? 'border:0;background:transparent;' : ('border:1px solid ' + (isDark ? 'rgba(148,163,184,0.22)' : '#CBD5E1') + ';background:' + (isDark ? '#0B1324' : '#FFFDF9') + ';')) +
        'font-family:"Be Vietnam Pro",Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;';

      // Header + Weighted Room LRV badge
      var hdr = document.createElement('div');
      hdr.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:10px;padding:0 2px;flex-wrap:wrap;';
      var ttlEl = document.createElement('span');
      ttlEl.style.cssText = 'font-size:13.5px;font-weight:800;color:' + (isDark ? '#F8FAFC' : '#0F172A') + ';';
      ttlEl.textContent = boardTitle;
      lrvHeaderPill = document.createElement('span');
      lrvHeaderPill.style.cssText = 'font-size:10.5px;font-weight:800;padding:4px 10px;border-radius:999px;white-space:nowrap;border:1px solid ' + lrvAccent + ';color:' + lrvAccent + ';background:' + (isDark ? 'rgba(15,23,42,0.72)' : 'rgba(255,255,255,0.88)') + ';';
      lrvHeaderPill.textContent = 'LRV TB ' + weightedLrv + '% · ' + lrvMood;
      hdr.appendChild(ttlEl);
      hdr.appendChild(lrvHeaderPill);
      wrap.appendChild(hdr);

      // Proportional 60-30-10 Composition Strip! (WCAG threshold lrv >= 22 guarantees >= 4.6:1 contrast on every swatch hex)
      var propBar = document.createElement('div');
      propBar.style.cssText = 'display:flex;width:100%;height:16px;border-radius:999px;overflow:hidden;border:1px solid ' + (isDark ? 'rgba(148,163,184,0.28)' : 'rgba(15,23,42,0.14)') + ';box-shadow:inset 0 1px 2px rgba(0,0,0,0.12);';
      parsed.forEach(function (pm) {
        var seg = document.createElement('div');
        var segInk = pm.lrv >= 22 ? '#0F172A' : '#FFFFFF';
        seg.style.cssText = 'height:100%;display:flex;align-items:center;justify-content:center;font-size:9px;font-weight:900;overflow:hidden;white-space:nowrap;transition:width 0.35s ease;width:' + ((pm.ratioNum / ratioSum) * 100).toFixed(1) + '%;background:' + pm.hex + ';color:' + segInk + ';';
        seg.textContent = pm.ratioStr;
        propBar.appendChild(seg);
      });
      wrap.appendChild(propBar);

      // 2x2 Material Tiles with Specular Sheen & Live Reflected Lux Bar
      var grid = document.createElement('div');
      grid.style.cssText = 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;width:100%;flex:1;min-height:0;align-content:center;';

      parsed.forEach(function (pm) {
        var spanFull = parsed.length === 3 && pm.idx === 2;
        var tile = document.createElement('div');
        tile.style.cssText =
          'display:flex;flex-direction:' + (spanFull ? 'row' : 'column') + ';' +
          (spanFull ? 'grid-column:1 / -1;align-items:stretch;' : '') +
          'border-radius:12px;overflow:hidden;transition:transform 0.28s ease, box-shadow 0.28s ease, border-color 0.28s ease, opacity 0.28s ease;border:1.5px solid ' +
          (isDark ? 'rgba(148,163,184,0.24)' : 'rgba(15,23,42,0.14)') + ';background:' + (isDark ? 'rgba(17,28,51,0.92)' : 'rgba(255,255,255,0.95)') + ';';

        var swatch = document.createElement('div');
        var texCss =
          pm.type === 'wood'
            ? 'repeating-linear-gradient(176deg, rgba(69,26,3,0.12) 0px, rgba(69,26,3,0.12) 2px, transparent 2px, transparent 10px)'
            : pm.type === 'stone'
              ? 'radial-gradient(circle at 18% 30%, rgba(71,85,105,0.22) 0 4px, transparent 5px), radial-gradient(circle at 64% 62%, rgba(180,83,9,0.20) 0 5px, transparent 6px), radial-gradient(circle at 82% 28%, rgba(30,41,59,0.18) 0 3px, transparent 4px)'
              : pm.type === 'fabric'
                ? 'repeating-linear-gradient(0deg, rgba(30,41,59,0.09) 0 1px, transparent 1px 7px), repeating-linear-gradient(90deg, rgba(30,41,59,0.09) 0 1px, transparent 1px 7px)'
                : 'repeating-linear-gradient(90deg, rgba(255,255,255,0.16) 0 1px, transparent 1px 5px)';
        swatch.style.cssText = (spanFull ? 'width:38%;min-height:60px;' : 'height:60px;') + 'position:relative;flex-shrink:0;overflow:hidden;background-color:' + pm.hex + ';background-image:' + texCss + ';';

        // Moving Specular Light Reflection Sheen (sharper & brighter on glossy low-roughness materials!)
        var sheen = document.createElement('div');
        var gloss = Math.max(0.18, Math.min(0.95, 1.15 - pm.roughNum));
        var sheenW = Math.round(24 + pm.roughNum * 45);
        sheen.style.cssText =
          'position:absolute;top:0;bottom:0;width:' + sheenW + '%;pointer-events:none;transform:skewX(-18deg);' +
          'background:linear-gradient(90deg,transparent,rgba(255,255,255,' + (gloss * 0.55).toFixed(2) + '),transparent);left:-60%;';
        swatch.appendChild(sheen);

        var info = document.createElement('div');
        info.style.cssText = 'padding:7px 10px;display:flex;flex-direction:column;justify-content:center;gap:4px;min-width:0;flex:1;';
        var reflectedLux = Math.round((ambientLux * pm.lrv) / 100);
        info.innerHTML =
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;min-width:0;">' +
            '<span style="font-size:12px;font-weight:800;color:' + (isDark ? '#F8FAFC' : '#0F172A') + ';overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + escHtml(pm.name) + '</span>' +
            '<span style="font-size:9.8px;font-weight:800;padding:2px 7px;border-radius:999px;white-space:nowrap;flex-shrink:0;background:' + (isDark ? '#1E293B' : '#EFF6FF') + ';color:' + (isDark ? '#38BDF8' : '#0369A1') + ';">' + escHtml(pm.ratioStr + ' · LRV ' + pm.lrv + '%') + '</span>' +
          '</div>' +
          '<div style="font-size:10px;font-weight:600;color:' + (isDark ? '#94A3B8' : '#475569') + ';overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + escHtml(safeTrunc(pm.usageVal, 26)) + '</div>' +
          '<div style="display:flex;align-items:center;gap:6px;margin-top:1px;">' +
            '<div style="flex:1;height:5px;border-radius:999px;background:' + (isDark ? 'rgba(148,163,184,0.18)' : '#E2E8F0') + ';overflow:hidden;">' +
              '<div style="height:100%;width:' + pm.lrv + '%;border-radius:999px;background:' + (pm.lrv >= 50 ? '#10B981' : pm.lrv >= 25 ? '#F59E0B' : '#F43F5E') + ';"></div>' +
            '</div>' +
            '<span data-ref-lux="1" style="font-size:9.2px;font-weight:800;font-family:ui-monospace,monospace;color:' + (isDark ? '#CBD5E1' : '#334155') + ';white-space:nowrap;">' + reflectedLux + ' lux</span>' +
          '</div>';

        tile.appendChild(swatch);
        tile.appendChild(info);
        grid.appendChild(tile);
        tileRefs.push({ el: tile, sheen: sheen, pm: pm, luxEl: info.querySelector('[data-ref-lux]') });
      });

      wrap.appendChild(grid);
      host.appendChild(wrap);
    }

    buildBoardDom();

    function renderBoardMotion(cl, clockSec) {
      var effClock = isHeadlessM ? cl * 6.0 : clockSec;
      var stepInfo = SMm.resolveActiveStep(cl, Math.max(2, tileRefs.length));
      var activeIdx = Math.min(tileRefs.length - 1, stepInfo.index);
      tileRefs.forEach(function (t, idx) {
        var isAct = idx === activeIdx || cl > 0.90;
        t.el.style.opacity = isAct ? '1' : '0.62';
        t.el.style.transform = isAct ? 'translateY(-2px) scale(1.01)' : 'translateY(0px) scale(0.99)';
        t.el.style.borderColor = isAct ? (isDark ? '#38BDF8' : '#0284C7') : (isDark ? 'rgba(148,163,184,0.22)' : 'rgba(15,23,42,0.14)');
        t.el.style.boxShadow = isAct ? (isDark ? '0 8px 24px rgba(56,189,248,0.18)' : '0 8px 20px rgba(2,132,199,0.14)') : 'none';
        var sweepU = ((effClock * 0.42 + idx * 0.25) % 1.4);
        t.sheen.style.left = (-50 + sweepU * 145).toFixed(1) + '%';
        if (t.luxEl) {
          t.luxEl.textContent = 'Phản xạ ' + Math.round((ambientLux * t.pm.lrv) / 100) + ' lux';
        }
      });
    }

    var mbRaf = SMm.createRafLoop(function (_dt, clk) {
      renderBoardMotion(lastMbP, clk);
    });

    function setProgress(p) {
      lastMbP = Math.max(0, Math.min(1, Number(p) || 0));
      renderBoardMotion(lastMbP, mbRaf.getClock());
    }

    if (typeof window !== 'undefined') {
      var mbCtrl = {
        setTheme: function (surface) {
          isDark = surface === 'dark' || surface === 'navy';
          buildBoardDom();
          renderBoardMotion(lastMbP, mbRaf.getClock());
        },
        setVariant: function (name) {
          activeVariantM = name === 'industrial' ? 'industrial' : 'base';
          buildBoardDom();
          renderBoardMotion(lastMbP, mbRaf.getClock());
        },
        setParam: function (id, val) {
          if (id === 'lux') {
            ambientLux = Math.max(100, Math.min(600, Number(val) || 300));
            buildBoardDom();
            renderBoardMotion(lastMbP, mbRaf.getClock());
          }
        },
        resetCamera: function () {
          activeVariantM = 'base';
          ambientLux = 300;
          buildBoardDom();
          renderBoardMotion(lastMbP, mbRaf.getClock());
        },
        getMeta: function () {
          return {
            is3d: false,
            title: boardTitle,
            theme: isDark ? 'dark' : 'light',
            activeVariant: activeVariantM,
            variants: [
              { name: 'base', label: 'Bảng gốc (Sáng ấm)' },
              { name: 'industrial', label: 'So sánh · Industrial Tối' },
            ],
            controls: [
              { id: 'lux', label: 'Độ rọi nguồn sáng', min: 100, max: 600, step: 25, value: ambientLux, unit: 'lux' },
            ],
          };
        },
      };
      window.__SIM_CTRL__ = mbCtrl;
      SMm.emitMeta(mbCtrl);
      window.addEventListener('message', function (ev) {
        var m = ev && ev.data;
        if (!m) return;
        if (m.type === 'sim:requestMeta') SMm.emitMeta(mbCtrl);
        if (m.type === 'sim:setTheme' && m.theme) mbCtrl.setTheme(m.theme);
        if (m.type === 'sim:setVariant' && m.variant) { mbCtrl.setVariant(m.variant); SMm.emitMeta(mbCtrl); }
        if (m.type === 'sim:setParam' && m.id) { mbCtrl.setParam(m.id, m.value); SMm.emitMeta(mbCtrl); }
      });
    }

    setProgress(0.85);
    return { setProgress: setProgress, update: setProgress, destroy: function () { mbRaf.stop(); } };
  }

  // ---- 4. Architectural Vertical Section Cut (Datums ±0.000, Solar Angle Rays & Stack Ventilation) ----
  function sectionCut(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    var isCinema = Boolean(typeof window !== 'undefined' && window.__CINEMA_SHELL__);
    var isDark = detectDark(opts, host);
    var defaultFloorH = Number(opts && (opts.floorHeightM || opts.floorHeight)) || 3.6;
    var sunAngleDeg = Math.max(25, Math.min(82, Number(opts && opts.sunAngleDeg) || 68));
    var showVent = opts && opts.showVentilation !== undefined ? Boolean(opts.showVentilation) : true;
    var title = (opts && opts.title) || ('Mặt cắt Kiến trúc · Nắng ' + sunAngleDeg + '° & Thông gió Giếng trời');

    // Support opts.floors as Array([{ label, note, height }]) OR Number(2..5) OR inferred from title ("3 tầng")
    var floorSpecs = [];
    if (opts && Array.isArray(opts.floors) && opts.floors.length >= 1) {
      var rawArr = opts.floors.slice(0, 5);
      if (rawArr.length >= 2) {
        var firstLbl = String((rawArr[0] && (rawArr[0].label || rawArr[0].name || rawArr[0])) || '').toLowerCase();
        var lastLbl = String((rawArr[rawArr.length - 1] && (rawArr[rawArr.length - 1].label || rawArr[rawArr.length - 1].name || rawArr[rawArr.length - 1])) || '').toLowerCase();
        var firstLooksTop = /tầng\s*[2345]|tầng trên|mái|áp mái|lầu\s*[123]/.test(firstLbl) && !/tầng\s*1\b|trệt/.test(firstLbl);
        var lastLooksGround = /tầng\s*1\b|trệt|không gian chính|sàn trệt/.test(lastLbl);
        if (firstLooksTop && (lastLooksGround || !/tầng\s*[2345]/.test(lastLbl))) {
          rawArr = rawArr.slice().reverse();
        }
      }
      rawArr.forEach(function (item, idx) {
        if (item && typeof item === 'object') {
          floorSpecs.push({
            label: String(item.label || item.name || ('Tầng ' + (idx + 1))),
            note: String(item.note || item.sub || ''),
            h: Math.max(2.6, Math.min(5.5, Number(item.height || item.heightM || item.h) || defaultFloorH)),
          });
        } else {
          floorSpecs.push({
            label: String(item || ('Tầng ' + (idx + 1))),
            note: '',
            h: defaultFloorH,
          });
        }
      });
    } else {
      var parsedFloors = Number(opts && opts.floors);
      if (!Number.isFinite(parsedFloors) || parsedFloors <= 0) {
        var mTitleFloor = String(title).match(/(\d+)\s*tầng/i);
        parsedFloors = mTitleFloor ? Number(mTitleFloor[1]) : 3;
      }
      var nFloors = Math.max(1, Math.min(5, Math.round(parsedFloors)));
      for (var fi = 0; fi < nFloors; fi++) {
        floorSpecs.push({
          label: 'Tầng ' + (fi + 1),
          note: fi === 0 ? 'Khách · Bếp – Ăn' : (fi === nFloors - 1 ? 'Sinh hoạt & Mái' : 'Phòng ngủ · Đón sáng'),
          h: fi === 0 ? 3.6 : (fi === nFloors - 1 ? 3.2 : 3.4),
        });
      }
    }

    var floors = floorSpecs.length;
    var totalHeightM = 0;
    floorSpecs.forEach(function (fs) { totalHeightM += fs.h; });

    var vbW = 920, vbH = 490;
    host.innerHTML = '';
    var svg = makeEl('svg', {
      viewBox: '0 0 ' + vbW + ' ' + vbH,
      width: '100%',
      height: '100%',
      preserveAspectRatio: 'xMidYMid meet',
      'data-threeviz-overlay': '1',
      'data-vendor-viz': 'interior-section-cut',
      style: 'display:block;width:100%;height:100%;font-family:"Be Vietnam Pro",Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });
    host.appendChild(svg);

    var lastP = 0.85;
    var animClock = 0;
    var rafId = null;
    var lastTs = 0;
    var activeVariant = 'open-vent';
    var sunAngleSpring = { value: sunAngleDeg, velocity: 0 };
    var targetSunAngle = sunAngleDeg;
    var isHeadless = Boolean(
      typeof window !== 'undefined' &&
      (window.__STUDIO_MP4_CAPTURE__ || /\bHeadlessChrome\b/i.test(navigator.userAgent || '')),
    );
    var SM = getSM();

    function render(p, clockSec) {
      var cl = Math.max(0, Math.min(1, Number(p) || 0));
      var stepInfo = SM.resolveActiveStep(cl, 4);
      var activeStep = Math.min(3, stepInfo.index);
      var stepLocal = stepInfo.local;
      var curSunAngle = Math.max(25, Math.min(82, sunAngleSpring.value));
      var ventOpen = activeVariant !== 'closed-roof';
      var effClock = isHeadless ? cl * 6.5 : clockSec;

      if (isCinema) {
        var cur = host;
        while (cur) {
          cur.style.setProperty('background', 'transparent', 'important');
          cur.style.setProperty('background-color', 'transparent', 'important');
          cur.style.setProperty('background-image', 'none', 'important');
          cur = cur.parentElement;
        }
      }

      var cardBg = isDark ? '#121B2E' : '#FFFFFF';
      var cardStroke = isDark ? 'rgba(148,163,184,0.22)' : 'rgba(15,23,42,0.12)';
      var ink = isDark ? '#F8FAFC' : '#0F172A';
      var inkSub = isDark ? '#CBD5E1' : '#334155';
      var muted = isDark ? '#94A3B8' : '#64748B';
      var wallFill = isDark ? '#334155' : '#1E293B';
      var roomBg = isDark ? '#17233B' : '#FFFFFF';
      var roomBgAlt = isDark ? '#131E34' : '#F8FAFC';
      var soilFill = isDark ? '#2B2118' : '#EFE5D6';
      var soilHatch = isDark ? 'rgba(180,145,105,0.24)' : 'rgba(120,90,55,0.24)';
      var glassCol = isDark ? '#38BDF8' : '#0284C7';
      var sunCol = isDark ? '#FBBF24' : '#D97706';
      var coolCol = isDark ? '#38BDF8' : '#0284C7';
      var hotCol = isDark ? '#FB7185' : '#DC2626';
      var warmCol = isDark ? '#FB923C' : '#EA580C';
      var goodCol = isDark ? '#34D399' : '#059669';

      while (svg.firstChild) svg.removeChild(svg.firstChild);

      // Defs: gradients, soil hatch pattern, crisp arrowheads
      var defs = makeEl('defs');
      var skyGrad = makeEl('linearGradient', { id: 'sc-sky', x1: '0', y1: '0', x2: '0', y2: '1' });
      skyGrad.appendChild(makeEl('stop', { offset: '0%', 'stop-color': isDark ? '#0B162C' : '#DBEAFE' }));
      skyGrad.appendChild(makeEl('stop', { offset: '100%', 'stop-color': isDark ? '#132442' : '#F8FAFC' }));
      defs.appendChild(skyGrad);

      var shaftGrad = makeEl('linearGradient', { id: 'sc-shaft', x1: '0', y1: '0', x2: '0', y2: '1' });
      shaftGrad.appendChild(makeEl('stop', { offset: '0%', 'stop-color': ventOpen ? '#FBBF24' : '#FB7185', 'stop-opacity': isDark ? '0.32' : '0.36' }));
      shaftGrad.appendChild(makeEl('stop', { offset: '65%', 'stop-color': '#FDE68A', 'stop-opacity': isDark ? '0.12' : '0.18' }));
      shaftGrad.appendChild(makeEl('stop', { offset: '100%', 'stop-color': '#38BDF8', 'stop-opacity': '0.06' }));
      defs.appendChild(shaftGrad);

      var thermalGrad = makeEl('linearGradient', { id: 'sc-thermal', x1: '0', y1: '1', x2: '0', y2: '0' });
      thermalGrad.appendChild(makeEl('stop', { offset: '0%', 'stop-color': coolCol }));
      thermalGrad.appendChild(makeEl('stop', { offset: '45%', 'stop-color': warmCol }));
      thermalGrad.appendChild(makeEl('stop', { offset: '100%', 'stop-color': hotCol }));
      defs.appendChild(thermalGrad);

      var soilPat = makeEl('pattern', { id: 'sc-soil', width: '12', height: '12', patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' });
      soilPat.appendChild(makeEl('line', { x1: '0', y1: '0', x2: '0', y2: '12', stroke: soilHatch, 'stroke-width': '1.6' }));
      defs.appendChild(soilPat);

      function addArrowMarker(id, color) {
        var mk = makeEl('marker', { id: id, viewBox: '0 0 10 10', refX: '7.5', refY: '5', markerWidth: '6.5', markerHeight: '6.5', orient: 'auto' });
        mk.appendChild(makeEl('path', { d: 'M 0 1.2 L 9.2 5 L 0 8.8 z', fill: color }));
        defs.appendChild(mk);
      }
      addArrowMarker('sc-arr-cool', coolCol);
      addArrowMarker('sc-arr-hot', hotCol);
      addArrowMarker('sc-arr-warm', warmCol);
      addArrowMarker('sc-arr-sun', sunCol);
      svg.appendChild(defs);

      // Outer backdrop only when NOT in Cinema Shell
      if (!isCinema) {
        svg.appendChild(makeEl('rect', { x: 0, y: 0, width: vbW, height: vbH, rx: 14, fill: isDark ? '#0B1120' : '#FFFFFF', stroke: cardStroke, 'stroke-width': '1.2' }));
      }

      // Header strip (clean, full non-truncated title!)
      var stageX = 20, stageY = 44, stageW = 594, stageH = 424;
      svg.appendChild(makeEl('text', { x: stageX, y: 26, fill: ink, 'font-size': '14.5', 'font-weight': '800' }, safeTrunc(title, 44)));
      var pillW = 228;
      svg.appendChild(makeEl('rect', { x: stageX + stageW - pillW, y: 10, width: pillW, height: 22, rx: 11, fill: isDark ? (ventOpen ? 'rgba(251,191,36,0.14)' : 'rgba(251,113,133,0.18)') : (ventOpen ? '#FEF3C7' : '#FEE2E2'), stroke: ventOpen ? sunCol : hotCol, 'stroke-width': '1' }));
      svg.appendChild(makeEl('text', { x: stageX + stageW - pillW / 2, y: 24.5, 'text-anchor': 'middle', fill: ventOpen ? sunCol : hotCol, 'font-size': '10.0', 'font-weight': '800', 'font-family': 'ui-monospace,monospace' }, floors + ' tầng · H = +' + totalHeightM.toFixed(1) + 'm · ' + (ventOpen ? 'Khe mái MỞ' : 'Khe mái ĐÓNG')));

      // Main Architectural Section Viewport Frame
      svg.appendChild(makeEl('rect', { x: stageX, y: stageY, width: stageW, height: stageH, rx: 16, fill: 'url(#sc-sky)', stroke: cardStroke, 'stroke-width': '1.4' }));

      // Architectural Geometry
      var groundY = 408;
      var bldgX = 158, bldgW = 398;
      var totalPxH = 266;
      var roofY = groundY - totalPxH;
      var atrW = 74;
      var atrX = bldgX + Math.round((bldgW - atrW) * 0.49);

      // Ground earth strata + diagonal CAD hatch + 3 concrete strip footings (Móng băng)
      svg.appendChild(makeEl('rect', { x: stageX + 1, y: groundY, width: stageW - 2, height: stageY + stageH - groundY - 1, rx: 14, fill: soilFill }));
      svg.appendChild(makeEl('rect', { x: stageX + 1, y: groundY, width: stageW - 2, height: stageY + stageH - groundY - 1, rx: 14, fill: 'url(#sc-soil)' }));
      [bldgX - 10, atrX - 14, bldgX + bldgW - 26].forEach(function (fx) {
        svg.appendChild(makeEl('path', {
          d: 'M ' + fx + ' ' + (groundY + 26) + ' L ' + (fx + 36) + ' ' + (groundY + 26) + ' L ' + (fx + 28) + ' ' + (groundY + 12) + ' L ' + (fx + 8) + ' ' + (groundY + 12) + ' Z',
          fill: isDark ? '#475569' : '#64748B', stroke: wallFill, 'stroke-width': '1.4',
        }));
      });
      svg.appendChild(makeEl('line', { x1: stageX + 10, y1: groundY, x2: stageX + stageW - 10, y2: groundY, stroke: ink, 'stroke-width': '2.4' }));

      // Front courtyard shrub (wrapped in decorative group so verifier never treats foliage as diagram node!)
      var bushX = bldgX - 36;
      var sway = Math.sin(effClock * 2.4) * 1.4;
      var landscapeG = makeEl('g', { 'data-decorative': '1' });
      landscapeG.appendChild(makeEl('circle', { cx: (bushX + sway).toFixed(1), cy: groundY - 13, r: 12, fill: isDark ? 'rgba(52,211,153,0.28)' : '#BBF7D0', stroke: goodCol, 'stroke-width': '1.3' }));
      landscapeG.appendChild(makeEl('circle', { cx: (bushX + 11 + sway * 0.7).toFixed(1), cy: groundY - 9, r: 9, fill: isDark ? 'rgba(52,211,153,0.24)' : '#A7F3D0', stroke: goodCol, 'stroke-width': '1.2' }));
      svg.appendChild(landscapeG);

      // Building structural cut shell
      svg.appendChild(makeEl('rect', { x: bldgX, y: roofY, width: bldgW, height: totalPxH, fill: roomBg, stroke: wallFill, 'stroke-width': '4.5' }));

      // Central Skylight Atrium shaft (Giếng trời) + dynamic daylight cone
      var atrHighlight = activeStep === 0 || activeStep === 3;
      svg.appendChild(makeEl('rect', { x: atrX, y: roofY + 2, width: atrW, height: totalPxH - 4, fill: 'url(#sc-shaft)', opacity: atrHighlight ? '1' : '0.72' }));
      svg.appendChild(makeEl('line', { x1: atrX, y1: roofY + 2, x2: atrX, y2: groundY - 2, stroke: isDark ? 'rgba(148,163,184,0.26)' : 'rgba(15,23,42,0.16)', 'stroke-width': '1.2', 'stroke-dasharray': '4 3' }));
      svg.appendChild(makeEl('line', { x1: atrX + atrW, y1: roofY + 2, x2: atrX + atrW, y2: groundY - 2, stroke: isDark ? 'rgba(148,163,184,0.26)' : 'rgba(15,23,42,0.16)', 'stroke-width': '1.2', 'stroke-dasharray': '4 3' }));

      // Indoor courtyard green tree inside ground-floor atrium (wrapped in decorative group!)
      var treeCx = atrX + atrW * 0.5;
      var treeG = makeEl('g', { 'data-decorative': '1' });
      treeG.appendChild(makeEl('rect', { x: treeCx - 16, y: groundY - 14, width: 32, height: 12, rx: 3, fill: isDark ? '#475569' : '#CBD5E1', stroke: muted, 'stroke-width': '1' }));
      treeG.appendChild(makeEl('line', { x1: treeCx, y1: groundY - 14, x2: treeCx, y2: groundY - 36, stroke: isDark ? '#A16207' : '#78350F', 'stroke-width': '2.4' }));
      treeG.appendChild(makeEl('circle', { cx: (treeCx + sway * 0.5).toFixed(1), cy: groundY - 40, r: 12, fill: isDark ? 'rgba(52,211,153,0.34)' : '#86EFAC', stroke: goodCol, 'stroke-width': '1.3' }));
      svg.appendChild(treeG);

      // Roof slab (split open for central atrium!) + cantilevered shading parapet
      svg.appendChild(makeEl('rect', { x: bldgX - 24, y: roofY - 10, width: (atrX - (bldgX - 24)), height: 12, rx: 2, fill: wallFill }));
      svg.appendChild(makeEl('rect', { x: atrX + atrW, y: roofY - 10, width: (bldgX + bldgW + 16) - (atrX + atrW), height: 12, rx: 2, fill: wallFill }));
      // Raised Glass Skylight Roof Cap (drops down to seal when closed-roof variant is selected!)
      var capY = ventOpen ? (roofY - 30) : (roofY - 12);
      if (ventOpen) {
        svg.appendChild(makeEl('line', { x1: atrX + 6, y1: roofY - 10, x2: atrX + 6, y2: capY + 8, stroke: wallFill, 'stroke-width': '2.6' }));
        svg.appendChild(makeEl('line', { x1: atrX + atrW - 6, y1: roofY - 10, x2: atrX + atrW - 6, y2: capY + 8, stroke: wallFill, 'stroke-width': '2.6' }));
      }
      svg.appendChild(makeEl('rect', { x: atrX - 14, y: capY, width: atrW + 28, height: 9, rx: 4, fill: isDark ? (ventOpen ? 'rgba(56,189,248,0.45)' : 'rgba(251,113,133,0.45)') : (ventOpen ? '#BAE6FD' : '#FECACA'), stroke: ventOpen ? glassCol : hotCol, 'stroke-width': '1.8' }));
      svg.appendChild(makeEl('text', { x: atrX + atrW / 2, y: (roofY - 44), 'text-anchor': 'middle', fill: ventOpen ? glassCol : hotCol, 'font-size': '10.5', 'font-weight': '900', 'letter-spacing': '0.06em' }, ventOpen ? 'GIẾNG TRỜI · KHE THOÁT KHÍ' : 'MÁI KÍN · BẪY NHIỆT +5°C'));

      // Floor slabs, Left Facade Brise-Soleil Shading Louvers, Dynamic Cast Shadows, Windows & Elevation Datums
      var rad = (curSunAngle * Math.PI) / 180;
      var tanA = Math.max(0.45, Math.tan(rad));
      var accM = 0;
      var curY = groundY;
      var floorBands = [];
      for (var f = 0; f <= floors; f++) {
        var fy = Math.round(curY);
        if (f > 0 && f < floors) {
          svg.appendChild(makeEl('rect', { x: bldgX, y: fy - 5, width: atrX - bldgX, height: 9, fill: wallFill }));
          svg.appendChild(makeEl('rect', { x: atrX + atrW, y: fy - 5, width: bldgX + bldgW - (atrX + atrW), height: 9, fill: wallFill }));
        }
        // Datum marker on left margin (±0.000, +3.60, +7.00, +10.20)
        var lbl = f === 0 ? '±0.000' : '+' + accM.toFixed(2);
        var datumAlpha = activeStep === 0 ? 1 : 0.6;
        svg.appendChild(makeEl('line', { x1: 88, y1: fy, x2: bldgX - 28, y2: fy, stroke: activeStep === 0 ? glassCol : muted, 'stroke-width': activeStep === 0 ? '1.3' : '1', 'stroke-dasharray': '3 3', opacity: datumAlpha.toFixed(2) }));
        svg.appendChild(makeEl('polygon', { points: '81,' + fy + ' 87,' + (fy - 6) + ' 93,' + fy, fill: activeStep === 0 ? glassCol : ink }));
        svg.appendChild(makeEl('text', { x: 76, y: f === 0 ? (fy - 4) : (fy + 4), 'text-anchor': 'end', fill: activeStep === 0 ? glassCol : ink, 'font-size': '10.5', 'font-weight': '800', 'font-family': 'ui-monospace,monospace' }, lbl));

        if (f < floors) {
          var fSpec = floorSpecs[f];
          var segPx = (fSpec.h / Math.max(0.1, totalHeightM)) * totalPxH;
          var topFloorY = curY - segPx;
          var midY = curY - segPx * 0.5;
          floorBands.push({ f: f, topY: topFloorY, botY: curY, midY: midY, h: fSpec.h });

          // Subtle room tint (warms up at top floor if roof vent is closed!)
          var roomFill = f % 2 === 0 ? roomBg : roomBgAlt;
          svg.appendChild(makeEl('rect', { x: bldgX + 3, y: topFloorY + 4, width: atrX - bldgX - 4, height: segPx - 8, fill: roomFill, opacity: '0.72' }));
          svg.appendChild(makeEl('rect', { x: atrX + atrW + 1, y: topFloorY + 4, width: bldgX + bldgW - (atrX + atrW) - 4, height: segPx - 8, fill: roomFill, opacity: '0.72' }));
          if (!ventOpen && f === floors - 1) {
            svg.appendChild(makeEl('rect', { x: bldgX + 3, y: topFloorY + 4, width: bldgW - 6, height: segPx * 0.48, fill: hotCol, opacity: (0.14 + Math.sin(effClock * 3) * 0.04).toFixed(2) }));
          }

          // Dynamic Solar Penetration Cone inside left room when sunAngle is low (<56 deg)!
          var winTop = topFloorY + 12;
          var winH = f === 0 ? (segPx - 16) : (segPx - 24);
          var louverDepth = 23;
          var shadeDrop = Math.min(winH, louverDepth * tanA * 0.92);
          // Cast shade zone right behind concrete louver (shows exact physics of solar protection!)
          if (shadeDrop > 4) {
            svg.appendChild(makeEl('polygon', {
              points: (bldgX + 4) + ',' + winTop + ' ' + (bldgX + 26) + ',' + (winTop + Math.min(winH, shadeDrop)) + ' ' + (bldgX + 4) + ',' + (winTop + Math.min(winH, shadeDrop)),
              fill: isDark ? 'rgba(56,189,248,0.12)' : 'rgba(15,23,42,0.08)',
              opacity: activeStep === 1 ? '0.95' : '0.45',
            }));
          }
          // Unshaded sunlight beam entering room if sun angle is low (e.g. afternoon 40°)
          if (shadeDrop < winH - 6) {
            var penY0 = winTop + shadeDrop;
            var penReach = Math.min(atrX - bldgX - 10, (curY - penY0) / tanA);
            svg.appendChild(makeEl('polygon', {
              points: (bldgX + 4) + ',' + penY0.toFixed(1) + ' ' + (bldgX + 4 + penReach).toFixed(1) + ',' + (curY - 5).toFixed(1) + ' ' + (bldgX + 4) + ',' + (curY - 5).toFixed(1),
              fill: sunCol, opacity: activeStep === 1 ? '0.22' : '0.11',
            }));
          }

          // Left Facade Glazed Window + Cantilevered Concrete Shading Louvers
          svg.appendChild(makeEl('rect', { x: bldgX - 2, y: winTop, width: 6, height: winH, fill: isDark ? 'rgba(56,189,248,0.55)' : '#7DD3FC', stroke: glassCol, 'stroke-width': '1.2' }));
          var louverActive = activeStep === 1;
          var louverCol = louverActive ? sunCol : (isDark ? '#64748B' : '#475569');
          if (f > 0) {
            [0, 12, 24].forEach(function (dy) {
              svg.appendChild(makeEl('rect', {
                x: bldgX - 24, y: topFloorY + 6 + dy, width: 23, height: 4.5, rx: 1.5,
                fill: louverCol, stroke: louverActive ? '#FEF3C7' : 'none', 'stroke-width': '0.6',
              }));
            });
          } else {
            svg.appendChild(makeEl('rect', { x: bldgX - 26, y: topFloorY + 5, width: 26, height: 6, rx: 2, fill: louverCol }));
          }

          // Right facade rear ventilation window
          svg.appendChild(makeEl('rect', { x: bldgX + bldgW - 4, y: winTop + 6, width: 6, height: Math.max(24, winH - 12), fill: isDark ? 'rgba(56,189,248,0.45)' : '#BAE6FD', stroke: glassCol, 'stroke-width': '1.1' }));

          // Architectural furniture silhouette
          var entCol = isDark ? 'rgba(148,163,184,0.22)' : 'rgba(15,23,42,0.12)';
          if (f === 0) {
            svg.appendChild(makeEl('rect', { x: atrX + atrW + 34, y: curY - 19, width: 52, height: 14, rx: 3, fill: entCol }));
            svg.appendChild(makeEl('rect', { x: atrX + atrW + 96, y: curY - 13, width: 24, height: 8, rx: 2, fill: entCol }));
          } else if (f === 1) {
            svg.appendChild(makeEl('rect', { x: atrX + atrW + 36, y: curY - 16, width: 64, height: 11, rx: 2.5, fill: entCol }));
            svg.appendChild(makeEl('rect', { x: atrX + atrW + 36, y: curY - 25, width: 8, height: 20, rx: 2, fill: entCol }));
          } else {
            svg.appendChild(makeEl('rect', { x: atrX + atrW + 44, y: curY - 18, width: 46, height: 4, rx: 1, fill: entCol }));
            svg.appendChild(makeEl('line', { x1: atrX + atrW + 48, y1: curY - 14, x2: atrX + atrW + 48, y2: curY - 4, stroke: entCol, 'stroke-width': '2.5' }));
            svg.appendChild(makeEl('line', { x1: atrX + atrW + 86, y1: curY - 14, x2: atrX + atrW + 86, y2: curY - 4, stroke: entCol, 'stroke-width': '2.5' }));
          }

          // Floor labels
          var parenMatch = fSpec.label.match(/\(([^)]+)\)/);
          var strippedLbl = fSpec.label.replace(/\s*\([^)]*\)/g, '').trim();
          var rawParts = strippedLbl.split(/[:·—–-]/);
          var leftRoomTxt = (rawParts[0] || ('Tầng ' + (f + 1))).trim().slice(0, 18);
          var rightSource = (rawParts[1] || (parenMatch && parenMatch[1]) || fSpec.note || '').trim();
          var rightRoomTxt = rightSource.length > 20 ? rightSource.split(/\s*[&,·]\s*/)[0].slice(0, 20) : rightSource;

          svg.appendChild(makeEl('text', {
            x: (bldgX + (atrX - bldgX) * 0.5).toFixed(1),
            y: (midY + 2).toFixed(1),
            'text-anchor': 'middle',
            fill: ink,
            'font-size': '12.5',
            'font-weight': '800',
          }, leftRoomTxt));
          svg.appendChild(makeEl('text', {
            x: (bldgX + (atrX - bldgX) * 0.5).toFixed(1),
            y: (midY + 17).toFixed(1),
            'text-anchor': 'middle',
            fill: muted,
            'font-size': '9.8',
            'font-weight': '600',
            'font-family': 'ui-monospace,monospace',
          }, 'h = ' + fSpec.h.toFixed(1) + 'm'));
          if (rightRoomTxt) {
            svg.appendChild(makeEl('text', {
              x: (atrX + atrW + (bldgX + bldgW - (atrX + atrW)) * 0.5).toFixed(1),
              y: (midY + 4).toFixed(1),
              'text-anchor': 'middle',
              fill: inkSub,
              'font-size': '12',
              'font-weight': '700',
            }, rightRoomTxt));
          }

          accM += fSpec.h;
          curY -= segPx;
        }
      }

      // --- BIOCLIMATIC LAYER 1: DYNAMIC SOLAR RAYS + PHOTON STREAM + LOUVER IMPACT SPARKS ---
      var sunDim = activeStep === 1 ? 1 : (activeStep === 0 ? 0.55 : 0.42);
      var sunG = makeEl('g', { opacity: sunDim.toFixed(2) });
      var sunX = 72, sunY = 78;
      var sunPulseR = 22 + Math.sin(effClock * 2.6) * 2.5;
      sunG.appendChild(makeEl('circle', { cx: sunX, cy: sunY, r: sunPulseR.toFixed(1), fill: sunCol, opacity: '0.18' }));
      sunG.appendChild(makeEl('circle', { cx: sunX, cy: sunY, r: 13, fill: sunCol }));
      // Animated sun corona rays
      for (var sr = 0; sr < 8; sr++) {
        var sa = (sr / 8) * Math.PI * 2 + effClock * 0.35;
        sunG.appendChild(makeEl('line', {
          x1: (sunX + Math.cos(sa) * 16).toFixed(1), y1: (sunY + Math.sin(sa) * 16).toFixed(1),
          x2: (sunX + Math.cos(sa) * 21).toFixed(1), y2: (sunY + Math.sin(sa) * 21).toFixed(1),
          stroke: sunCol, 'stroke-width': '1.6', 'stroke-linecap': 'round', opacity: '0.75',
        }));
      }
      sunG.appendChild(makeEl('rect', { x: 102, y: 63, width: 148, height: 22, rx: 11, fill: isDark ? 'rgba(251,191,36,0.16)' : '#FEF3C7', stroke: sunCol, 'stroke-width': '1.2' }));
      sunG.appendChild(makeEl('text', { x: 176, y: 78, 'text-anchor': 'middle', fill: sunCol, 'font-size': '11', 'font-weight': '800' }, 'Góc nắng α = ' + Math.round(curSunAngle) + '°'));

      // Ray 1 & Ray 2: Hit cantilevered concrete louvers & trigger impact sparks!
      [
        { tx: bldgX - 14, ty: roofY - 10 },
        { tx: bldgX - 14, ty: floorBands[1] ? (floorBands[1].topY + 8) : (roofY + 90) },
      ].forEach(function (rTarget, ri) {
        var dy = Math.max(26, rTarget.ty - (sunY + 12));
        var sx0 = Math.max(sunX + 8, rTarget.tx - dy / tanA);
        sunG.appendChild(makeEl('line', {
          x1: sx0.toFixed(1), y1: (sunY + 14).toFixed(1),
          x2: rTarget.tx.toFixed(1), y2: rTarget.ty.toFixed(1),
          stroke: sunCol, 'stroke-width': activeStep === 1 ? '2.2' : '1.6', opacity: '0.45',
          'marker-end': 'url(#sc-arr-sun)',
        }));
        SM.renderStreamParticles(sunG, [[sx0, sunY + 14], [rTarget.tx, rTarget.ty]], effClock, {
          count: activeStep === 1 ? 4 : 2,
          speed: 0.42,
          radius: activeStep === 1 ? 3.2 : 2.3,
          color: sunCol,
          trailSteps: 3,
          opacity: activeStep === 1 ? 0.96 : 0.65,
        });
        if (activeStep === 1) {
          SM.renderImpactSpark(sunG, rTarget.tx, rTarget.ty, effClock, sunCol, { maxR: 11, phaseOffset: ri * 0.55 });
        }
      });
      // Ray 3: Filtered daylight stream pouring down skylight atrium
      var atrRayX = atrX + atrW * 0.44;
      var ray3StartY = capY - 6;
      var ray3EndY = roofY + 62;
      var sxAtr = atrRayX - (ray3EndY - ray3StartY) / tanA;
      sunG.appendChild(makeEl('line', {
        x1: sxAtr.toFixed(1), y1: ray3StartY.toFixed(1),
        x2: atrRayX.toFixed(1), y2: ray3EndY.toFixed(1),
        stroke: sunCol, 'stroke-width': '1.8', opacity: '0.42',
        'marker-end': 'url(#sc-arr-sun)',
      }));
      SM.renderStreamParticles(sunG, [[sxAtr, ray3StartY], [atrRayX, ray3EndY]], effClock, {
        count: 3, speed: 0.36, radius: 2.6, color: sunCol, trailSteps: 2, opacity: 0.85,
      });
      if (floorBands[1]) {
        var lTagY = floorBands[1].topY + 46;
        svg.appendChild(makeEl('rect', { x: 30, y: lTagY, width: 102, height: 22, rx: 11, fill: isDark ? 'rgba(251,191,36,0.14)' : '#FFFBEB', stroke: activeStep === 1 ? sunCol : cardStroke, 'stroke-width': activeStep === 1 ? '1.6' : '1' }));
        svg.appendChild(makeEl('text', { x: 81, y: lTagY + 14.5, 'text-anchor': 'middle', fill: activeStep === 1 ? sunCol : muted, 'font-size': '9.8', 'font-weight': '800' }, 'Lam chắn nắng'));
      }
      svg.appendChild(sunG);

      // --- BIOCLIMATIC LAYER 2: 60FPS THERMODYNAMIC PARTICLE STREAMLINES (COOL LOW -> WARM CEILINGS -> STACK EXHAUST) ---
      if (showVent) {
        var coolActive = activeStep >= 2 || cl > 0.35;
        var hotActive = activeStep >= 3 || cl > 0.60;
        var coolDim = activeStep === 2 ? 1 : (coolActive ? 0.72 : 0.28);
        var hotDim = activeStep === 3 ? 1 : (hotActive ? 0.78 : 0.26);

        // 2a. Cool fresh air intake LOW at Tầng 1 front door -> glides into atrium base
        var coolG = makeEl('g', { opacity: coolDim.toFixed(2) });
        var intakeY = groundY - 24;
        var coolPts = [
          [bldgX - 70, intakeY],
          [bldgX + 20, intakeY],
          [atrX + 18, intakeY],
          [atrX + 26, intakeY - 18],
          [atrX + 26, groundY - 98],
        ];
        var coolD = 'M ' + (bldgX - 70) + ' ' + intakeY + ' L ' + (atrX + 18) + ' ' + intakeY + ' Q ' + (atrX + 26) + ' ' + intakeY + ' ' + (atrX + 26) + ' ' + (intakeY - 22) + ' L ' + (atrX + 26) + ' ' + (groundY - 98);
        coolG.appendChild(makeEl('path', {
          d: coolD, fill: 'none', stroke: coolCol, 'stroke-width': activeStep === 2 ? '3.0' : '2.0',
          'stroke-linecap': 'round', opacity: activeStep === 2 ? '0.42' : '0.26',
          'marker-end': 'url(#sc-arr-cool)',
        }));
        SM.renderStreamParticles(coolG, coolPts, effClock, {
          count: activeStep === 2 ? 7 : 4,
          speed: ventOpen ? 0.34 : 0.12,
          radius: activeStep === 2 ? 3.5 : 2.6,
          colorStart: coolCol,
          colorEnd: '#34D399',
          trailSteps: 3,
          opacity: activeStep === 2 ? 0.98 : 0.75,
        });
        // Secondary lower cool breeze stream
        var coolPts2 = [[bldgX - 60, intakeY - 20], [bldgX + 52, intakeY - 20]];
        coolG.appendChild(makeEl('path', {
          d: 'M ' + (bldgX - 60) + ' ' + (intakeY - 20) + ' L ' + (bldgX + 52) + ' ' + (intakeY - 20),
          fill: 'none', stroke: coolCol, 'stroke-width': '1.6', opacity: '0.32', 'marker-end': 'url(#sc-arr-cool)',
        }));
        SM.renderStreamParticles(coolG, coolPts2, effClock + 0.4, {
          count: 3, speed: ventOpen ? 0.42 : 0.14, radius: 2.4, color: coolCol, trailSteps: 2, opacity: 0.8,
        });
        coolG.appendChild(makeEl('rect', { x: 30, y: intakeY - 46, width: 102, height: 22, rx: 11, fill: isDark ? 'rgba(56,189,248,0.16)' : '#E0F2FE', stroke: coolCol, 'stroke-width': activeStep === 2 ? '1.6' : '1.1' }));
        coolG.appendChild(makeEl('text', { x: 81, y: intakeY - 31.5, 'text-anchor': 'middle', fill: coolCol, 'font-size': '10', 'font-weight': '800' }, 'Gió mát ~26°C →'));
        svg.appendChild(coolG);

        // 2b. Warm air rising from CEILINGS of floors into atrium & exhausting OUT under skylight cap (or trapped when closed!)
        var hotG = makeEl('g', { opacity: hotDim.toFixed(2) });
        var shaftCenter = atrX + atrW * 0.52;
        floorBands.forEach(function (fb, fbi) {
          var ceilY = fb.topY + 18;
          var feederD = 'M ' + (bldgX + bldgW - 22) + ' ' + ceilY + ' L ' + (atrX + atrW + 10) + ' ' + ceilY + ' Q ' + (shaftCenter + 12) + ' ' + ceilY + ' ' + (shaftCenter + 12) + ' ' + (ceilY - 14);
          hotG.appendChild(makeEl('path', {
            d: feederD, fill: 'none', stroke: warmCol, 'stroke-width': '1.8', opacity: '0.34',
            'marker-end': 'url(#sc-arr-warm)',
          }));
          SM.renderStreamParticles(hotG, [
            [bldgX + bldgW - 22, ceilY],
            [atrX + atrW + 8, ceilY],
            [shaftCenter + 12, ceilY - 12],
          ], effClock + fbi * 0.35, {
            count: 3, speed: ventOpen ? 0.36 : 0.14, radius: 2.5, colorStart: warmCol, colorEnd: hotCol, trailSteps: 2, opacity: 0.85,
          });
        });

        if (ventOpen) {
          var leftPts = [[shaftCenter - 8, groundY - 100], [shaftCenter - 8, roofY + 40], [shaftCenter - 8, capY + 12], [atrX - 30, capY + 12]];
          var rightPts = [[shaftCenter + 8, groundY - 100], [shaftCenter + 8, roofY + 40], [shaftCenter + 8, capY + 12], [atrX + atrW + 32, capY + 12]];
          var mainUpLeft = 'M ' + (shaftCenter - 8) + ' ' + (groundY - 100) + ' L ' + (shaftCenter - 8) + ' ' + (capY + 14) + ' Q ' + (shaftCenter - 8) + ' ' + (capY + 12) + ' ' + (atrX - 30) + ' ' + (capY + 12);
          var mainUpRight = 'M ' + (shaftCenter + 8) + ' ' + (groundY - 100) + ' L ' + (shaftCenter + 8) + ' ' + (capY + 14) + ' Q ' + (shaftCenter + 8) + ' ' + (capY + 12) + ' ' + (atrX + atrW + 32) + ' ' + (capY + 12);
          hotG.appendChild(makeEl('path', {
            d: mainUpLeft, fill: 'none', stroke: 'url(#sc-thermal)', 'stroke-width': activeStep === 3 ? '3.0' : '2.0',
            'stroke-linecap': 'round', opacity: activeStep === 3 ? '0.45' : '0.28', 'marker-end': 'url(#sc-arr-hot)',
          }));
          hotG.appendChild(makeEl('path', {
            d: mainUpRight, fill: 'none', stroke: 'url(#sc-thermal)', 'stroke-width': activeStep === 3 ? '3.0' : '2.0',
            'stroke-linecap': 'round', opacity: activeStep === 3 ? '0.45' : '0.28', 'marker-end': 'url(#sc-arr-hot)',
          }));
          SM.renderStreamParticles(hotG, leftPts, effClock, {
            count: activeStep === 3 ? 7 : 5, speed: 0.36, radius: activeStep === 3 ? 3.5 : 2.7,
            colorStart: coolCol, colorEnd: hotCol, trailSteps: 3, opacity: 0.96,
          });
          SM.renderStreamParticles(hotG, rightPts, effClock + 0.45, {
            count: activeStep === 3 ? 7 : 5, speed: 0.36, radius: activeStep === 3 ? 3.5 : 2.7,
            colorStart: warmCol, colorEnd: hotCol, trailSteps: 3, opacity: 0.96,
          });
          hotG.appendChild(makeEl('rect', { x: atrX + atrW + 34, y: capY - 2, width: 120, height: 22, rx: 11, fill: isDark ? 'rgba(251,113,133,0.16)' : '#FEE2E2', stroke: hotCol, 'stroke-width': activeStep === 3 ? '1.6' : '1.1' }));
          hotG.appendChild(makeEl('text', { x: atrX + atrW + 94, y: capY + 12.5, 'text-anchor': 'middle', fill: hotCol, 'font-size': '10', 'font-weight': '800' }, 'Khí nóng ~34°C ↑'));
        } else {
          // Closed skylight roof: trapped hot air recirculates under top ceiling!
          var trapPts = [
            [shaftCenter, groundY - 96], [shaftCenter, roofY + 16], [atrX + atrW + 26, roofY + 20],
            [atrX + atrW + 18, roofY + 46], [shaftCenter - 16, roofY + 34], [shaftCenter, roofY + 16],
          ];
          hotG.appendChild(makeEl('path', {
            d: 'M ' + shaftCenter + ' ' + (groundY - 96) + ' L ' + shaftCenter + ' ' + (roofY + 18) + ' C ' + (atrX + atrW + 38) + ' ' + (roofY + 10) + ' ' + (atrX + atrW + 28) + ' ' + (roofY + 52) + ' ' + (shaftCenter - 12) + ' ' + (roofY + 36),
            fill: 'none', stroke: hotCol, 'stroke-width': '2.4', 'stroke-dasharray': '6 4', opacity: '0.65', 'marker-end': 'url(#sc-arr-hot)',
          }));
          SM.renderStreamParticles(hotG, trapPts, effClock, {
            count: 6, speed: 0.3, radius: 3.4, colorStart: warmCol, colorEnd: hotCol, trailSteps: 3, opacity: 0.96,
          });
          hotG.appendChild(makeEl('rect', { x: atrX + atrW + 28, y: roofY - 12, width: 132, height: 22, rx: 11, fill: isDark ? 'rgba(239,68,68,0.24)' : '#FEE2E2', stroke: hotCol, 'stroke-width': '1.6' }));
          hotG.appendChild(makeEl('text', { x: atrX + atrW + 94, y: roofY + 2.5, 'text-anchor': 'middle', fill: hotCol, 'font-size': '10', 'font-weight': '800' }, '⚠ Ứ nhiệt ~39°C!'));
        }
        svg.appendChild(hotG);
      }

      // --- RIGHT BIOCLIMATIC ARCHITECTURAL ANALYSIS PANEL (x: 632..900) ---
      var pX = 632, pW = 268;
      var cards = [
        {
          step: 0,
          kicker: '01 · QUY MÔ & CỐT CAO ĐỘ',
          val: floors + ' tầng · 0.00 → +' + totalHeightM.toFixed(1) + ' m',
          sub: 'Giếng trời xuyên suốt lõi trung tâm lấy sáng sâu cho nhà ống.',
          col: glassCol,
        },
        {
          step: 1,
          kicker: '02 · LAM CHẮN NẮNG & GÓC NẮNG',
          val: 'α = ' + Math.round(curSunAngle) + '° · ' + (curSunAngle >= 56 ? 'Cản bức xạ tốt' : 'Nắng thấp xiên vào'),
          sub: curSunAngle >= 56 ? 'Lam bê tông mặt tiền cắt tia nắng gắt trước khi chạm kính.' : 'Nắng chiều góc thấp chiếu sâu vào cửa kính, cần thêm rèm/lam dọc.',
          col: sunCol,
        },
        {
          step: 2,
          kicker: '03 · HÚT GIÓ MÁT TẦNG TRỆT',
          val: ventOpen ? 'Gió tươi ~26°C vào cửa thấp' : 'Lưu lượng gió giảm mạnh',
          sub: ventOpen ? 'Chênh áp hút gió mát từ sân trước quét ngang qua phòng khách.' : 'Không có cửa thoát đỉnh nên mất lực hút chênh áp ở tầng trệt.',
          col: coolCol,
        },
        {
          step: 3,
          kicker: '04 · ĐỐI LƯU ỐNG KHÓI THOÁT MÁI',
          val: ventOpen ? 'Khí nóng ~34°C thoát khe mái' : 'Khí nóng ~39°C ứ dưới mái',
          sub: ventOpen ? 'Khí nóng gom từ trần các tầng dâng thẳng lên khe thoáng đỉnh mái.' : 'Đóng kín mái tạo hiệu ứng nhà kính, nhiệt tích tụ ở tầng trên cùng.',
          col: hotCol,
        },
      ];
      var cardGap = 12;
      var cardH = Math.floor((stageH - cardGap * 3) / 4);
      cards.forEach(function (cd, ci) {
        var cy = stageY + ci * (cardH + cardGap);
        var isAct = activeStep === cd.step;
        svg.appendChild(makeEl('rect', {
          x: pX, y: cy, width: pW, height: cardH, rx: 14,
          fill: cardBg,
          stroke: isAct ? cd.col : cardStroke,
          'stroke-width': isAct ? '2.2' : '1.1',
          opacity: isAct ? '1' : '0.72',
        }));
        svg.appendChild(makeEl('rect', {
          x: pX + 5, y: cy + 10, width: isAct ? 4.5 : 3, height: cardH - 20, rx: 2,
          fill: cd.col, opacity: isAct ? '1' : '0.35',
        }));
        // Smooth live progress hairline along bottom of active step card
        if (isAct) {
          svg.appendChild(makeEl('rect', {
            x: pX + 16, y: cy + cardH - 5, width: Math.max(8, (pW - 32) * Math.max(0.12, stepLocal)).toFixed(1), height: 2.5, rx: 1.2,
            fill: cd.col, opacity: '0.85',
          }));
        }
        svg.appendChild(makeEl('text', {
          x: pX + 18, y: cy + 24,
          fill: cd.col, 'font-size': '10', 'font-weight': '800', 'font-family': 'ui-monospace,monospace', 'letter-spacing': '0.05em',
        }, cd.kicker));
        svg.appendChild(makeEl('text', {
          x: pX + 18, y: cy + 45,
          fill: ink, 'font-size': '13.2', 'font-weight': '800',
        }, cd.val));
        var words = cd.sub.split(/\s+/);
        var line1 = '', line2 = '';
        words.forEach(function (w) {
          if ((line1 + ' ' + w).trim().length <= 34 && !line2) line1 = (line1 + ' ' + w).trim();
          else line2 = (line2 + ' ' + w).trim();
        });
        svg.appendChild(makeEl('text', { x: pX + 18, y: cy + 65, fill: muted, 'font-size': '11.0', 'font-weight': '500' }, line1));
        if (line2) {
          svg.appendChild(makeEl('text', { x: pX + 18, y: cy + 80, fill: muted, 'font-size': '11.0', 'font-weight': '500' }, line2));
        }
      });
    }

    function setProgressS(p) {
      lastP = Math.max(0, Math.min(1, Number(p) || 0));
      render(lastP, animClock);
    }

    function setTheme(surface) {
      isDark = surface === 'dark' || surface === 'navy';
      render(lastP, animClock);
    }

    function setParam(id, val) {
      if (id === 'sunAngle') {
        targetSunAngle = Math.max(35, Math.min(80, Number(val) || sunAngleDeg));
        if (isHeadless) sunAngleSpring = { value: targetSunAngle, velocity: 0 };
        render(lastP, animClock);
      }
    }

    function setVariant(name) {
      activeVariant = name === 'closed-roof' ? 'closed-roof' : 'open-vent';
      render(lastP, animClock);
    }

    if (typeof window !== 'undefined') {
      var secCtrl = {
        setTheme: setTheme,
        setParam: setParam,
        setVariant: setVariant,
        resetCamera: function () { targetSunAngle = sunAngleDeg; activeVariant = 'open-vent'; render(lastP, animClock); SM.emitMeta(secCtrl); },
        getMeta: function () {
          return {
            is3d: false,
            title: title,
            theme: isDark ? 'dark' : 'light',
            activeVariant: activeVariant,
            variants: [
              { name: 'open-vent', label: 'Mở khe thoát mái' },
              { name: 'closed-roof', label: 'Đóng kín mái' },
            ],
            controls: [
              { id: 'sunAngle', label: 'Góc nắng α', min: 35, max: 80, step: 1, value: Math.round(targetSunAngle), unit: '°' },
            ],
          };
        },
      };
      window.__SIM_CTRL__ = secCtrl;
      SM.emitMeta(secCtrl);
      window.addEventListener('message', function (ev) {
        var m = ev && ev.data;
        if (!m) return;
        if (m.type === 'sim:requestMeta') SM.emitMeta(secCtrl);
        if (m.type === 'sim:setTheme' && m.theme) setTheme(m.theme);
        if (m.type === 'sim:setParam' && m.id) { setParam(m.id, m.value); SM.emitMeta(secCtrl); }
        if (m.type === 'sim:setVariant' && m.variant) { setVariant(m.variant); SM.emitMeta(secCtrl); }
      });
    }

    if (!isHeadless && typeof requestAnimationFrame !== 'undefined') {
      var tick = function (ts) {
        var dt = lastTs ? Math.min(0.05, Math.max(0.008, (ts - lastTs) / 1000)) : 0.016;
        lastTs = ts;
        animClock += dt;
        sunAngleSpring = SM.stepSpring(sunAngleSpring, targetSunAngle, dt, 180);
        render(lastP, animClock);
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    }

    setProgressS(0.9);
    return {
      setProgress: setProgressS,
      update: setProgressS,
      setTheme: setTheme,
      destroy: function () { if (rafId !== null) cancelAnimationFrame(rafId); },
    };
  }

  // Rectangular parcel dimensions, observed coverage, and independent limits.
  function lotSetback(target, opts) {
    var host = elOf(target);
    if (!host) return {setProgress:function(){}, update:function(){}};
    var o = opts || {};
    var dark = detectDark(o,host);
    function invalid(message) { throw new RangeError('InteriorViz.lotSetback: '+message); }
    function read(keys,allowZero,max) {
      var found;
      keys.forEach(function(key){
        var n=o[key];
        if(n==null)return;
        if(typeof n==='string' && /^\d+(?:[.,]\d+)?$/.test(n.trim()))n=Number(n.trim().replace(',','.'));
        if(typeof n!=='number'||!Number.isFinite(n)||n<0||(!allowZero&&n===0)||n>max)invalid('giá trị không hợp lệ ở '+key);
        if(found!==undefined && found!==n)invalid('các giá trị của '+keys[0]+' mâu thuẫn');
        found=n;
      });
      return found;
    }
    var width=read(['lotW','lotWidth','widthM'],false,Infinity);
    var length=read(['lotL','lotLength','lengthM'],false,Infinity);
    var area=read(['areaTotal','areaM2'],false,Infinity);
    var actual=read(['builtPct','densityPct'],true,100);
    var limit=read(['maxDensityPct'],true,100);
    var front=read(['frontSetbackM'],true,Infinity);
    var rear=read(['rearSetbackM'],true,Infinity);
    var title=String(o.title || 'Diện tích và khoảng lùi lô đất');
    var dims=title.match(/(\d+(?:[.,]\d+)?)\s*m?\s*[×x]\s*(\d+(?:[.,]\d+)?)\s*m\b/i);
    if(dims){
      var w=Number(dims[1].replace(',','.')), l=Number(dims[2].replace(',','.'));
      if(!(w>0 && l>0) || (width!=null&&width!==w) || (length!=null&&length!==l))invalid('kích thước trong tiêu đề khác dữ liệu');
      width=w;length=l;
    }
    if(width!=null && length!=null){
      var product=width*length;
      if(!Number.isFinite(product) || product===0)invalid('diện tích nằm ngoài miền biểu diễn');
      if(area!=null && Math.abs(area-product)>Math.max(product,area)*1e-8)invalid('diện tích không khớp kích thước lô chữ nhật');
      area=area ?? product;
    }
    if(length!=null && (front??0)+(rear??0)>length+length*1e-10)invalid('tổng khoảng lùi vượt chiều sâu lô đất');

    var isCinema = Boolean(typeof window !== 'undefined' && window.__CINEMA_SHELL__);
    var ink=dark?'#F1F5F9':'#0F172A', teal=dark?'#2DD4BF':'#0D9488', amber=dark?'#F59E0B':'#D97706';
    function elem(tag,cls,text){
      var el=document.createElement(tag);
      if(cls)el.className=cls;
      if(text!=null)el.textContent=text;
      return el;
    }
    function fmt(value){return String(Number(value.toPrecision(12))).replace('.',',');}
    var root=elem('section','parcel-view');
    root.dataset.vendorViz='parcel-setback';
    root.style.cssText='container-type:inline-size;display:block;width:100%;height:100%;min-width:0;min-height:0';
    var style=elem('style');
    style.textContent='.parcel-layout{box-sizing:border-box;width:100%;height:100%;min-height:0;display:flex;flex-direction:column;gap:8px;padding:12px 16px;border-radius:16px;font:500 14.5px/1.3 "Be Vietnam Pro",Inter,system-ui,sans-serif;color:var(--parcel-ink);background:var(--parcel-bg)}.parcel-layout h3,.parcel-layout p{margin:0;overflow-wrap:anywhere}.parcel-layout h3{font-size:1.12em;font-weight:800}.parcel-main{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1.32fr) minmax(0,1fr);align-items:center;gap:16px}.parcel-main.single{grid-template-columns:1fr}.parcel-metrics{min-width:0;display:grid;align-content:center;gap:5px;padding:12px 16px;border-radius:14px;background:var(--parcel-card);border:1px solid var(--parcel-line)}.parcel-metrics p{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;column-gap:8px;padding-bottom:3px;border-bottom:1px solid var(--parcel-line);font-variant-numeric:tabular-nums}.parcel-metrics p:last-child{border-bottom:0;padding-bottom:0}.parcel-note{font-size:.84em;opacity:.85}.parcel-main svg{display:block}@container(max-width:560px){.parcel-main{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr) auto;gap:6px}.parcel-main.single{grid-template-rows:1fr}.parcel-layout{font-size:clamp(13px,3.6cqw,18px)}.parcel-metrics{gap:2px;padding:8px 10px}}';
    var layout=elem('div','parcel-layout');
    function syncParcelTheme(darkMode) {
      dark = darkMode;
      ink = darkMode ? '#F1F5F9' : '#0F172A';
      layout.style.setProperty('--parcel-ink', ink);
      layout.style.setProperty('--parcel-bg', isCinema ? 'transparent' : (darkMode ? '#0F172A' : '#F8FAFC'));
      layout.style.setProperty('--parcel-card', darkMode ? 'rgba(18,28,46,0.92)' : 'rgba(255,255,255,0.94)');
      layout.style.setProperty('--parcel-line', darkMode ? 'rgba(148,163,184,0.20)' : 'rgba(15,23,42,0.12)');
    }
    syncParcelTheme(dark);
    var stageHeading=host.closest('.h5-stage')?.querySelector('h1,h2,.h5-title');
    if(!stageHeading || (o.title && stageHeading.textContent.trim()!==title.trim())) layout.appendChild(elem('h3','',title));
    var main=elem('div','parcel-main'), metrics=elem('div','parcel-metrics');
    function field(key,label,value,unit){
      if(value==null)return;
      var line=elem('p');line.dataset.parcelField=key;
      if(key==='front' || key==='rear'){
        line.style.borderInlineStart='3px solid '+(key==='front'?amber:teal);
        line.style.paddingInlineStart='7px';
      }
      line.append(elem('span','',label),elem('strong','',fmt(value)+' '+unit));metrics.appendChild(line);
    }
    field('area','Diện tích lô',area,'m²');
    field('width','Chiều rộng',width,'m');field('length','Chiều sâu',length,'m');
    field('front','Khoảng lùi trước',front,'m');field('rear','Khoảng lùi sau',rear,'m');
    field('actual','Mật độ xây dựng',actual,'%');field('limit','Mật độ tối đa',limit,'%');
    var labels=o.labels||{};
    if(actual!=null && area!=null){
      field('built',labels.built||'Diện tích chiếm đất',area*(actual/100),'m²');
      field('open',labels.open||'Diện tích còn lại',area*((100-actual)/100),'m²');
    }
    if(limit!=null && area!=null){
      field('maxBuilt',actual==null && labels.built?'Tối đa · '+labels.built:'Diện tích xây tối đa',area*(limit/100),'m²');
      field('minOpen',actual==null && labels.open?'Tối thiểu · '+labels.open:'Diện tích trống tối thiểu',area*((100-limit)/100),'m²');
    }
    var bounded=width!=null && length!=null, share=actual??limit;
    var svg=makeEl('svg',{viewBox:'0 0 340 220',role:'img','aria-label':bounded?'Bản vẽ quy hoạch lô đất và khoảng lùi':'Tỷ lệ diện tích của lô',
      style:'width:100%!important;height:100%!important;min-height:0!important;max-height:100%!important;align-self:stretch'});
    var pDefs = makeEl('defs');
    var bHatch = makeEl('pattern',{id:'pl-hatch',width:'8',height:'8',patternUnits:'userSpaceOnUse',patternTransform:'rotate(45)'});
    bHatch.appendChild(makeEl('line',{x1:'0',y1:'0',x2:'0',y2:'8',stroke:dark?'rgba(45,212,191,0.22)':'rgba(13,148,136,0.18)','stroke-width':'1.2'}));
    pDefs.appendChild(bHatch);
    svg.appendChild(pDefs);

    var svgCardBg = makeEl('rect',{x:2,y:2,width:336,height:216,rx:14,fill:dark?'rgba(18,28,46,0.92)':'rgba(255,255,255,0.94)',stroke:dark?'rgba(148,163,184,0.22)':'rgba(15,23,42,0.12)','stroke-width':'1.1'});
    svg.appendChild(svgCardBg);

    function box(id,x,y,w,h,fill,stroke){
      var rect=makeEl('rect',{'data-parcel-shape':id,x:x,y:y,width:w,height:h,fill:fill,stroke:stroke||'none','stroke-width':stroke?'1.6':'0'});
      svg.appendChild(rect);return rect;
    }
    function caption(y,text,color){
      var label=makeEl('text',{x:170,y:y,'text-anchor':'middle','font-family':'Be Vietnam Pro,system-ui','font-size':11,'font-weight':750,fill:color||ink},text);
      svg.appendChild(label);
      return label;
    }
    var dynInkTexts = [];
    var lotGeom = null;
    var buildHatchRect = null;
    var buildCenterTxt = null;
    var redLineEl = null;
    var cyanLineEl = null;
    var frontDimTxt = null;
    var midDimTxt = null;
    var qcvnStatusCap = null;
    if(bounded){
      var available=share==null?122:92;
      var scale=Math.min(254/length,available/width);
      var pw=length*scale,ph=width*scale,px=54+(260-pw)/2,py=36+(available-ph)/2;
      lotGeom = { px: px, py: py, pw: pw, ph: ph, scale: scale };
      // Roadway & sidewalk strip on the front (left) side!
      svg.appendChild(makeEl('rect',{x:14,y:py-6,width:px-18,height:ph+12,rx:4,fill:dark?'#1E293B':'#E2E8F0'}));
      svg.appendChild(makeEl('line',{x1:14+(px-18)*0.45,y1:py,x2:14+(px-18)*0.45,y2:py+ph,stroke:dark?'#94A3B8':'#FFFFFF','stroke-width':'1.4','stroke-dasharray':'5 4'}));
      var rdLbl = makeEl('text',{x:25,y:py+ph/2,'text-anchor':'middle',transform:'rotate(-90 25 '+(py+ph/2).toFixed(1)+')','font-size':8.2,'font-weight':800,fill:dark?'#94A3B8':'#475569','letter-spacing':'0.06em'},'LỘ GIỚI');
      svg.appendChild(rdLbl);

      // Exact Truth-First parcel rectangles (lot, front, rear) — 100% preserving parcel-proof.ts geometry!
      var lotRect = box('lot',px,py,pw,ph,dark?'#1E3A4C':'#D1FAE5',teal);
      var fW = front!=null ? front*scale : 0;
      var rW = rear!=null ? rear*scale : 0;
      // Architectural hatch inside buildable footprint
      // Only draw a separate buildable outline for measured setbacks.
      if ((front != null || rear != null) && pw - fW - rW > 4) {
        buildHatchRect = makeEl('rect',{x:px+fW,y:py,width:pw-fW-rW,height:ph,fill:'url(#pl-hatch)'});
        svg.appendChild(buildHatchRect);
      }
      var frontRect = front!=null ? box('front',px,py,fW,ph,dark?'rgba(245,158,11,0.45)':'#FDE68A','#D97706') : null;
      var rearRect = rear!=null ? box('rear',px+pw-rW,py,rW,ph,dark?'rgba(16,185,129,0.42)':'#A7F3D0','#059669') : null;

      // Dashed Red Line (Chỉ giới đường đỏ) + Dashed Cyan Construction Line (Chỉ giới xây dựng)
      redLineEl = makeEl('line',{x1:px,y1:py-10,x2:px,y2:py+ph+12,stroke:'#EF4444','stroke-width':'1.6','stroke-dasharray':'4 2.5'});
      svg.appendChild(redLineEl);
      if (front!=null && fW > 2) {
        cyanLineEl = makeEl('line',{x1:px+fW,y1:py-10,x2:px+fW,y2:py+ph+12,stroke:'#0284C7','stroke-width':'1.5','stroke-dasharray':'4 2.5'});
        svg.appendChild(cyanLineEl);
      }

      // Interior crisp labels on buildable footprint & setback yards
      if (pw - fW - rW > 42 && ph > 24) {
        var buildTxt = actual!=null && area!=null ? ('KHỐI NHÀ · ' + fmt(area*(actual/100)) + ' m²') : (front == null && rear == null ? 'RANH LÔ ĐẤT' : 'VÙNG XÂY DỰNG');
        buildCenterTxt = makeEl('text',{x:(px+fW+(pw-fW-rW)/2).toFixed(1),y:(py+ph/2+3).toFixed(1),'text-anchor':'middle','font-size':9.2,'font-weight':800,fill:dark?'#E2E8F0':'#0F172A'},buildTxt);
        svg.appendChild(buildCenterTxt); dynInkTexts.push(buildCenterTxt);
      }
      // Top CAD dimension segments (front | buildable | rear)
      var dimY = py - 14;
      if (front!=null && fW >= 14) {
        frontDimTxt = makeEl('text',{x:(px+fW/2).toFixed(1),y:dimY,'text-anchor':'middle','font-size':8.5,'font-weight':800,fill:amber},fmt(front)+'m');
        svg.appendChild(frontDimTxt);
      }
      if (pw - fW - rW >= 24) {
        var midLen = length - (front||0) - (rear||0);
        midDimTxt = makeEl('text',{x:(px+fW+(pw-fW-rW)/2).toFixed(1),y:dimY,'text-anchor':'middle','font-size':8.5,'font-weight':800,fill:teal},fmt(midLen)+'m');
        svg.appendChild(midDimTxt);
      }
      if (rear!=null && rW >= 14) {
        svg.appendChild(makeEl('text',{x:(px+pw-rW/2).toFixed(1),y:dimY,'text-anchor':'middle','font-size':8.5,'font-weight':800,fill:'#059669'},fmt(rear)+'m'));
      }
      // Right-side width dimension
      var wLbl = makeEl('text',{x:(px+pw+13).toFixed(1),y:(py+ph/2+3).toFixed(1),'text-anchor':'middle','font-size':8.5,'font-weight':800,fill:dark?'#CBD5E1':'#334155'},fmt(width)+'m');
      svg.appendChild(wLbl);

      var tCap = caption(18,'Mặt bằng lô đất · '+fmt(width)+' × '+fmt(length)+' m');
      dynInkTexts.push(tCap);
      // Legend under lot: Red line & Cyan line
      svg.appendChild(makeEl('text',{x:170,y:py+ph+24,'text-anchor':'middle','font-size':8.6,'font-weight':700,fill:dark?'#94A3B8':'#475569'},'— Đỏ: Chỉ giới đường đỏ   ·   — Xanh: Chỉ giới xây dựng'));
    }
    var shareBar;
    var barYGlobal = bounded ? 174 : 108;
    if(share!=null){
      var barY=barYGlobal;
      if(!bounded && area!=null){
        var eq = caption(48,(actual==null?'Diện tích xây tối đa':'Diện tích chiếm đất')+' · '+fmt(area)+' m² × '+fmt(share)+' %');
        eq.setAttribute('data-parcel-equation','');
        dynInkTexts.push(eq);
        svg.appendChild(makeEl('text',{'data-parcel-result':'',x:170,y:83,'text-anchor':'middle','font-family':'Be Vietnam Pro,system-ui',
          'font-size':26,'font-weight':800,fill:teal},fmt(area*(share/100))+' m²'));
      }
      box('scale',29,barY,282,12,dark?'#1E293B':'#E2E8F0');
      shareBar=box('share',29,barY,282*share/100,12,actual!=null && limit!=null && actual>limit ? '#EF4444' : teal);
      // Max QCVN limit vertical marker tick on density bar!
      if (actual!=null && limit!=null) {
        var limX = 29 + 282 * (limit / 100);
        svg.appendChild(makeEl('line',{x1:limX.toFixed(1),y1:barY-4,x2:limX.toFixed(1),y2:barY+16,stroke:'#EF4444','stroke-width':'2'}));
        var okQcvn = actual <= limit;
        var statusTxt = (okQcvn ? '✓ Đạt QCVN: ' : '⚠ Vượt QCVN: ') + fmt(actual) + '% / tối đa ' + fmt(limit) + '%';
        qcvnStatusCap = caption(barY+30,statusTxt, okQcvn ? (dark?'#34D399':'#059669') : '#EF4444');
      } else {
        var bCap = caption(barY+30,(actual==null?'Giới hạn mật độ':'Tỷ lệ chiếm đất')+' · '+fmt(share)+'%');
        dynInkTexts.push(bCap);
      }
    }
    // Live 60fps CAD Motion Overlay Layer (non-intrusive — preserves 100% of parcel-proof geometry!)
    var parcelMotionG = makeEl('g', { 'data-parcel-motion': '1' });
    svg.appendChild(parcelMotionG);

    if (!bounded && share == null) {
      // Conceptual schematic setback diagram (zero invented numbers — 100% strict-source safe!)
      var cRoad = makeEl('rect', { x: 14, y: 42, width: 46, height: 132, rx: 4, fill: dark ? '#334155' : '#CBD5E1' });
      svg.appendChild(cRoad);
      svg.appendChild(makeEl('line', { x1: 37, y1: 50, x2: 37, y2: 166, stroke: dark ? '#94A3B8' : '#FFFFFF', 'stroke-width': '1.8', 'stroke-dasharray': '6 5' }));
      svg.appendChild(makeEl('text', { x: 37, y: 112, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 800, fill: dark ? '#F8FAFC' : '#334155', transform: 'rotate(-90 37 112)' }, 'ĐƯỜNG GIAO THÔNG'));

      // Lot boundary box
      svg.appendChild(makeEl('rect', { x: 64, y: 42, width: 256, height: 132, rx: 4, fill: dark ? 'rgba(30,41,59,0.55)' : '#F8FAFC', stroke: dark ? '#64748B' : '#94A3B8', 'stroke-width': '1.4' }));
      // Front setback zone (amber)
      svg.appendChild(makeEl('rect', { x: 65, y: 43, width: 58, height: 130, fill: dark ? 'rgba(245,158,11,0.18)' : 'rgba(217,119,6,0.14)' }));
      svg.appendChild(makeEl('text', { x: 94, y: 105, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 800, fill: amber }, 'KHOẢNG'));
      svg.appendChild(makeEl('text', { x: 94, y: 117, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 800, fill: amber }, 'LÙI TRƯỚC'));
      // Buildable envelope (teal hatch)
      svg.appendChild(makeEl('rect', { x: 123, y: 54, width: 146, height: 108, rx: 3, fill: 'url(#pl-hatch)', stroke: teal, 'stroke-width': '1.8' }));
      svg.appendChild(makeEl('text', { x: 196, y: 104, 'text-anchor': 'middle', 'font-size': 9.6, 'font-weight': 800, fill: ink }, 'VÙNG XÂY DỰNG'));
      svg.appendChild(makeEl('text', { x: 196, y: 118, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 700, fill: teal }, 'Khối công trình hợp lệ'));
      // Rear setback zone (emerald)
      svg.appendChild(makeEl('rect', { x: 270, y: 43, width: 49, height: 130, fill: dark ? 'rgba(16,185,129,0.14)' : 'rgba(5,150,105,0.10)' }));
      svg.appendChild(makeEl('text', { x: 294, y: 105, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 800, fill: '#059669' }, 'LÙI SAU'));
      svg.appendChild(makeEl('text', { x: 294, y: 117, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, fill: '#059669' }, 'Sân thoáng'));

      // Red Line (Chỉ giới đường đỏ) & Cyan Line (Chỉ giới xây dựng)
      svg.appendChild(makeEl('line', { x1: 64, y1: 30, x2: 64, y2: 184, stroke: '#DC2626', 'stroke-width': '2.4', 'stroke-dasharray': '5 3' }));
      svg.appendChild(makeEl('line', { x1: 123, y1: 30, x2: 123, y2: 184, stroke: teal, 'stroke-width': '2.2', 'stroke-dasharray': '5 3' }));
      svg.appendChild(makeEl('text', { x: 64, y: 24, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 800, fill: '#DC2626' }, 'CG Đường đỏ'));
      svg.appendChild(makeEl('text', { x: 146, y: 24, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 800, fill: teal }, 'CG Xây dựng'));
      svg.appendChild(makeEl('text', { x: 170, y: 204, 'text-anchor': 'middle', 'font-size': 8.5, 'font-weight': 700, fill: dark ? '#94A3B8' : '#475569' }, '— Đỏ: Chỉ giới đường đỏ   ·   — Xanh: Chỉ giới xây dựng'));

      main.appendChild(svg);
      if (!metrics.children.length) {
        var cItems = [
          { col: '#DC2626', k: 'Chỉ giới đường đỏ', v: 'Ranh đất giao thông công cộng' },
          { col: teal, k: 'Chỉ giới xây dựng', v: 'Biên ngoài công trình được phép xây' },
          { col: amber, k: 'Khoảng lùi công trình', v: 'Phần đệm thông thoáng, tầm nhìn & PCCC' },
        ];
        cItems.forEach(function (ci) {
          var row = elem('p');
          row.style.borderInlineStart = '3px solid ' + ci.col;
          row.style.paddingInlineStart = '8px';
          row.append(elem('strong', '', ci.k), elem('span', '', ci.v));
          metrics.appendChild(row);
        });
      }
    } else {
      if(bounded||share!=null)main.appendChild(svg);else main.classList.add('single');
      if(!metrics.children.length)metrics.appendChild(elem('p','','Chưa có số liệu về lô đất.'));
    }
    main.appendChild(metrics);layout.appendChild(main);
    if(actual!=null && limit!=null && actual>limit)layout.appendChild(elem('p','parcel-note','Mật độ đã cho vượt giới hạn '+fmt(actual-limit)+' điểm phần trăm.'));
    if(!bounded&&(area!=null||front!=null||rear!=null))layout.appendChild(elem('p','parcel-note',
      front==null && rear==null ? 'Học liệu chưa đủ kích thước và khoảng lùi để vẽ mặt bằng.' : 'Cần đủ chiều rộng và chiều sâu để vẽ ranh lô chữ nhật.'));
    else if(front==null&&rear==null&&(share!=null||bounded))layout.appendChild(elem('p','parcel-note','Học liệu chưa cho khoảng lùi trước và sau.'));
    root.append(style,layout);host.replaceChildren(root);

    var SMp = getSM();
    var lastParcelP = 1;
    var curFrontM = front;
    var curActualPct = actual;
    var isHeadlessP = SMp.isHeadlessCapture();

    function updateParcelMetricsField(key, val, unit) {
      var el = metrics.querySelector('[data-parcel-field="' + key + '"] strong');
      if (el) el.textContent = fmt(val) + ' ' + unit;
    }

    function applyInteractiveFrontSetback(nextFront) {
      if (!lotGeom || !bounded || front == null) return;
      var maxF = Math.max(0, length - (rear || 0) - 2);
      curFrontM = Math.max(0, Math.min(maxF, Number(nextFront)));
      var fW = curFrontM * lotGeom.scale;
      var rW = rear != null ? rear * lotGeom.scale : 0;
      var bW = Math.max(2, lotGeom.pw - fW - rW);
      if (frontRect) frontRect.setAttribute('width', fW.toFixed(2));
      if (buildHatchRect) {
        buildHatchRect.setAttribute('x', (lotGeom.px + fW).toFixed(2));
        buildHatchRect.setAttribute('width', bW.toFixed(2));
      }
      if (cyanLineEl) {
        cyanLineEl.setAttribute('x1', (lotGeom.px + fW).toFixed(2));
        cyanLineEl.setAttribute('x2', (lotGeom.px + fW).toFixed(2));
      }
      var midLen = Math.max(0, length - curFrontM - (rear || 0));
      var builtArea = width * midLen;
      curActualPct = area ? Math.round((builtArea / area) * 1000) / 10 : curActualPct;
      if (frontDimTxt) {
        frontDimTxt.setAttribute('x', (lotGeom.px + fW / 2).toFixed(1));
        frontDimTxt.textContent = fmt(curFrontM) + 'm';
      }
      if (midDimTxt) {
        midDimTxt.setAttribute('x', (lotGeom.px + fW + bW / 2).toFixed(1));
        midDimTxt.textContent = fmt(midLen) + 'm';
      }
      if (buildCenterTxt) {
        buildCenterTxt.setAttribute('x', (lotGeom.px + fW + bW / 2).toFixed(1));
        buildCenterTxt.textContent = 'KHỐI NHÀ · ' + fmt(builtArea) + ' m²';
      }
      if (shareBar && curActualPct != null) {
        var over = limit != null && curActualPct > limit;
        shareBar.setAttribute('width', (282 * Math.min(100, curActualPct) / 100).toFixed(2));
        shareBar.setAttribute('fill', over ? '#EF4444' : teal);
        if (qcvnStatusCap && limit != null) {
          qcvnStatusCap.textContent = (over ? '⚠ Vượt QCVN: ' : '✓ Đạt QCVN: ') + fmt(curActualPct) + '% / tối đa ' + fmt(limit) + '%';
          qcvnStatusCap.setAttribute('fill', over ? '#EF4444' : (dark ? '#34D399' : '#059669'));
        }
      }
      updateParcelMetricsField('front', curFrontM, 'm');
      if (curActualPct != null) {
        updateParcelMetricsField('actual', curActualPct, '%');
        if (area != null) {
          updateParcelMetricsField('built', builtArea, 'm²');
          updateParcelMetricsField('open', Math.max(0, area - builtArea), 'm²');
        }
      }
    }

    function renderParcelMotion(p, clockSec) {
      while (parcelMotionG.firstChild) parcelMotionG.removeChild(parcelMotionG.firstChild);
      var effClock = isHeadlessP ? p * 5.0 : clockSec;
      var stepInfo = SMp.resolveActiveStep(p, 4);
      var step = stepInfo.index;

      // 1. Subtle urban roadway traffic flow along Lộ giới strip
      if (lotGeom) {
        var rx1 = 14 + (lotGeom.px - 18) * 0.28;
        var rx2 = 14 + (lotGeom.px - 18) * 0.72;
        SMp.renderStreamParticles(parcelMotionG, [[rx1, lotGeom.py - 2], [rx1, lotGeom.py + lotGeom.ph + 2]], effClock, {
          count: 2, speed: 0.28, radius: 2.1, color: dark ? '#60A5FA' : '#0284C7', trailSteps: 2, opacity: 0.65,
        });
        SMp.renderStreamParticles(parcelMotionG, [[rx2, lotGeom.py + lotGeom.ph + 2], [rx2, lotGeom.py - 2]], effClock + 0.5, {
          count: 2, speed: 0.24, radius: 2.1, color: dark ? '#FBBF24' : '#D97706', trailSteps: 2, opacity: 0.65,
        });

        var fW = curFrontM != null ? curFrontM * lotGeom.scale : 0;
        var rW = rear != null ? rear * lotGeom.scale : 0;
        var bW = Math.max(2, lotGeom.pw - fW - rW);

        // 2. Step-focused CAD spotlight pulse
        if (step === 1 && curFrontM != null) {
          // Highlight Red Line & Construction Line with crisp glowing vertical scan pulse
          SMp.renderStreamParticles(parcelMotionG, [[lotGeom.px, lotGeom.py - 8], [lotGeom.px, lotGeom.py + lotGeom.ph + 10]], effClock, {
            count: 2, speed: 0.45, radius: 2.6, color: '#EF4444', trailSteps: 2, opacity: 0.9,
          });
          SMp.renderStreamParticles(parcelMotionG, [[lotGeom.px + fW, lotGeom.py - 8], [lotGeom.px + fW, lotGeom.py + lotGeom.ph + 10]], effClock + 0.3, {
            count: 2, speed: 0.45, radius: 2.6, color: '#0284C7', trailSteps: 2, opacity: 0.9,
          });
        } else if (step === 2 && bW > 10) {
          // Blueprint scan line sweeping smoothly across buildable footprint
          var scanU = (effClock * 0.42) % 1;
          var sxScan = lotGeom.px + fW + scanU * bW;
          parcelMotionG.appendChild(makeEl('line', {
            x1: sxScan.toFixed(1), y1: (lotGeom.py + 1).toFixed(1),
            x2: sxScan.toFixed(1), y2: (lotGeom.py + lotGeom.ph - 1).toFixed(1),
            stroke: teal, 'stroke-width': '2.2', opacity: (Math.sin(scanU * Math.PI) * 0.65).toFixed(2),
          }));
        }
      }

      // 3. Live beacon at tip of density progress bar
      var activeShare = curActualPct ?? share;
      if (shareBar && activeShare != null) {
        var bx = 29 + 282 * (Math.min(100, activeShare) / 100);
        var overLim = curActualPct != null && limit != null && curActualPct > limit;
        SMp.renderImpactSpark(parcelMotionG, bx, barYGlobal + 6, effClock, overLim ? '#EF4444' : teal, { maxR: step >= 3 ? 10 : 7, period: 1.6 });
      }
    }

    var parcelRaf = SMp.createRafLoop(function (_dt, clk) {
      renderParcelMotion(lastParcelP, clk);
    });

    if (typeof window !== 'undefined') {
      var applyParcelTheme = function(surface) {
        var nowDark = surface === 'dark' || surface === 'navy';
        syncParcelTheme(nowDark);
        svgCardBg.setAttribute('fill', nowDark ? 'rgba(18,28,46,0.92)' : 'rgba(255,255,255,0.94)');
        svgCardBg.setAttribute('stroke', nowDark ? 'rgba(148,163,184,0.22)' : 'rgba(15,23,42,0.12)');
        if (typeof lotRect !== 'undefined' && lotRect) lotRect.setAttribute('fill', nowDark ? '#1E3A4C' : '#D1FAE5');
        if (typeof frontRect !== 'undefined' && frontRect) frontRect.setAttribute('fill', nowDark ? 'rgba(245,158,11,0.45)' : '#FDE68A');
        if (typeof rearRect !== 'undefined' && rearRect) rearRect.setAttribute('fill', nowDark ? 'rgba(16,185,129,0.42)' : '#A7F3D0');
        dynInkTexts.forEach(function(t){ t.setAttribute('fill', nowDark ? '#F1F5F9' : '#0F172A'); });
      };
      var parcelCtrl = {
        setTheme: applyParcelTheme,
        setParam: function(id, val){
          if (id === 'frontSetback') applyInteractiveFrontSetback(val);
        },
        resetCamera: function(){
          if (front != null) applyInteractiveFrontSetback(front);
        },
        getMeta: function(){
          return {
            is3d: false,
            title: title,
            theme: dark ? 'dark' : 'light',
            variants: [],
            controls: (bounded && front != null)
              ? [{ id: 'frontSetback', label: 'Khoảng lùi trước', min: 0, max: Math.min(6, Math.max(3, length - (rear || 0) - 4)), step: 0.5, value: curFrontM, unit: 'm' }]
              : [],
          };
        },
      };
      window.__SIM_CTRL__ = parcelCtrl;
      SMp.emitMeta(parcelCtrl);
      window.addEventListener('message', function(ev) {
        var m = ev && ev.data;
        if (!m) return;
        if (m.type === 'sim:requestMeta') SMp.emitMeta(parcelCtrl);
        if (m.type === 'sim:setTheme' && m.theme) applyParcelTheme(m.theme);
        if (m.type === 'sim:setParam' && m.id === 'frontSetback') { applyInteractiveFrontSetback(m.value); SMp.emitMeta(parcelCtrl); }
      });
    }
    function setProgress(p){
      lastParcelP = Math.max(0, Math.min(1, Number(p) || 0));
      if(shareBar)shareBar.setAttribute('opacity',String(.68+.32*lastParcelP));
      renderParcelMotion(lastParcelP, parcelRaf.getClock());
    }
    setProgress(1);
    return {svg:svg,setProgress:setProgress,update:setProgress,destroy:function(){parcelRaf.stop();}};
  }

  // ---- 6. Longitudinal Architectural Zoning Floor Plan (Townhouse 1F / 2F / Custom Zones) ----
  function zonePlan(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    var isDark = detectDark(opts, host);
    var o = opts || {};
    var preset = String(o.preset || 'townhouse-1f').toLowerCase();
    var isSecondFloor = /2f|floor-2|tang-2|tầng\s*2|phòng ngủ/i.test(preset + ' ' + String(o.title || ''));
    var lotW = Number(o.lotW || o.widthM) || 5;
    var lotL = Number(o.lotL || o.lengthM) || 15;

    var defaultZones = isSecondFloor
      ? [
          { name: 'Ban công', sub: 'Đón nắng', ratio: 0.12, kind: 'open' },
          { name: 'Phòng ngủ Master', sub: 'Trước · Thoáng', ratio: 0.32, kind: 'room' },
          { name: 'Thang & Giếng trời', sub: 'WC · Sáng giữa', ratio: 0.22, kind: 'atrium' },
          { name: 'Phòng ngủ Phụ', sub: 'Sau · Yên tĩnh', ratio: 0.23, kind: 'room' },
          { name: 'Lô gia sau', sub: 'Thông gió', ratio: 0.11, kind: 'open' },
        ]
      : [
          { name: 'Sân trước', sub: 'Đệm xanh', ratio: 0.13, kind: 'open' },
          { name: 'Phòng khách', sub: 'Liên hoàn mở', ratio: 0.27, kind: 'room' },
          { name: 'Thang & Giếng trời', sub: 'Trục sáng giữa', ratio: 0.22, kind: 'atrium' },
          { name: 'Bếp & Phòng ăn', sub: 'Không vách ngăn', ratio: 0.26, kind: 'room' },
          { name: 'Sân sau', sub: 'Thoát mùi', ratio: 0.12, kind: 'open' },
        ];

    var rawZones = Array.isArray(o.zones) && o.zones.length >= 2 ? o.zones.slice(0, 6) : defaultZones;
    var sumR = 0;
    rawZones.forEach(function (z) { sumR += Math.max(0.10, Number(z.ratio || z.share || 1)); });
    var zones = rawZones.map(function (z) {
      var nm = String(z.name || z.label || z.title || 'Không gian');
      var k = z.kind || (/sân|ban công|lô gia|thoáng/i.test(nm) ? 'open' : (/giếng trời|thang/i.test(nm) ? 'atrium' : 'room'));
      return {
        name: nm,
        sub: String(z.sub || z.note || ''),
        frac: Math.max(0.10, Number(z.ratio || z.share || 1)) / Math.max(0.01, sumR),
        kind: k,
      };
    });

    var title = o.title || (isSecondFloor
      ? 'Mặt bằng Phân khu Công năng Tầng 2 (' + lotW + 'm × ' + lotL + 'm)'
      : 'Mặt bằng Không gian Liên hoàn Tầng 1 (' + lotW + 'm × ' + lotL + 'm)');

    var isCinemaZp = Boolean(typeof window !== 'undefined' && window.__CINEMA_SHELL__);
    var SMz = getSM();
    var isHeadlessZ = SMz.isHeadlessCapture();
    var bg = isCinemaZp ? 'transparent' : (isDark ? '#0B1324' : '#FFFDF9');
    var border = isDark ? 'rgba(148,163,184,0.24)' : '#CBD5E1';
    var ink = isDark ? '#F8FAFC' : '#0F172A';
    var muted = isDark ? '#94A3B8' : '#475569';
    var wallCol = isDark ? '#E2E8F0' : '#1E293B';

    var vbW = 540, vbH = 300;
    host.innerHTML = '';
    var svg = makeEl('svg', {
      viewBox: '0 0 ' + vbW + ' ' + vbH, width: '100%', height: '100%', preserveAspectRatio: 'xMidYMid meet',
      'data-threeviz-overlay': '1',
      style: 'display:block;border-radius:12px;background:' + bg + ';' + (isCinemaZp ? 'border:0;' : ('border:1px solid ' + border + ';')) + 'font-family:"Be Vietnam Pro",Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });

    svg.appendChild(makeEl('text', { x: 18, y: 23, fill: ink, 'font-size': '10.6', 'font-weight': '800' }, safeTrunc(title, 62)));
    svg.appendChild(makeEl('text', { x: vbW - 18, y: 23, 'text-anchor': 'end', fill: isDark ? '#38BDF8' : '#0284C7', 'font-size': '9.4', 'font-weight': '800' }, 'MẶT BẰNG KIẾN TRÚC 1:100'));

    var px = 34, py = 64, pw = 468, ph = 158;
    // Top dimension line
    svg.appendChild(makeEl('line', { x1: px, y1: py - 15, x2: px + pw, y2: py - 15, stroke: muted, 'stroke-width': '1.1' }));
    svg.appendChild(makeEl('text', { x: px + pw / 2, y: py - 20, 'text-anchor': 'middle', fill: muted, 'font-size': '9.2', 'font-weight': '800' }, 'Trục dọc nhà L = ' + Number(lotL).toFixed(1) + ' m'));
    // Left dimension
    svg.appendChild(makeEl('text', {
      x: 18, y: py + ph / 2, 'text-anchor': 'middle', fill: muted, 'font-size': '9.2', 'font-weight': '800',
      transform: 'rotate(-90 18 ' + (py + ph / 2) + ')',
    }, Number(lotW).toFixed(1) + ' m'));

    // Outer architectural masonry wall shell
    svg.appendChild(makeEl('rect', { x: px, y: py, width: pw, height: ph, fill: isDark ? '#111C30' : '#F8FAFC', stroke: wallCol, 'stroke-width': '4' }));

    var zoneEls = [];
    var curX = px;
    zones.forEach(function (zn, idx) {
      var zw = idx === zones.length - 1 ? (px + pw - curX) : Math.round(pw * zn.frac);
      var g = makeEl('g', { opacity: '1' });
      var fill = zn.kind === 'open'
        ? (isDark ? 'rgba(16,185,129,0.18)' : '#ECFDF5')
        : zn.kind === 'atrium'
          ? (isDark ? 'rgba(250,204,21,0.16)' : '#FEF9C3')
          : (isDark ? '#17253E' : '#FFFFFF');
      g.appendChild(makeEl('rect', { x: curX + 2, y: py + 2, width: Math.max(12, zw - 4), height: ph - 4, fill: fill }));

      // Partition wall or dashed open-plan divider
      if (idx > 0) {
        var isSolidPartition = isSecondFloor || zn.kind === 'open' || zones[idx - 1].kind === 'open';
        g.appendChild(makeEl('line', {
          x1: curX, y1: py + 2, x2: curX, y2: py + ph * 0.62,
          stroke: isSolidPartition ? wallCol : '#94A3B8',
          'stroke-width': isSolidPartition ? '2.4' : '1.4',
          'stroke-dasharray': isSolidPartition ? '' : '4 4',
        }));
      }

      // Skylight architectural X-cross symbol + stair treads in atrium zone
      if (zn.kind === 'atrium' && zw > 36) {
        var sx0 = curX + 10, sy0 = py + 12, sw0 = zw - 20, sh0 = 46;
        g.appendChild(makeEl('rect', { x: sx0, y: sy0, width: sw0, height: sh0, rx: 3, fill: 'rgba(56,189,248,0.18)', stroke: '#0284C7', 'stroke-width': '1.4' }));
        g.appendChild(makeEl('line', { x1: sx0, y1: sy0, x2: sx0 + sw0, y2: sy0 + sh0, stroke: '#0284C7', 'stroke-width': '1', 'stroke-dasharray': '3 2' }));
        g.appendChild(makeEl('line', { x1: sx0 + sw0, y1: sy0, x2: sx0, y2: sy0 + sh0, stroke: '#0284C7', 'stroke-width': '1', 'stroke-dasharray': '3 2' }));
        // Stair steps below atrium (lifted cleanly above bottom metric dimension label!)
        for (var st = 0; st < 5; st++) {
          var stX = sx0 + (sw0 / 5) * st;
          g.appendChild(makeEl('rect', { x: stX.toFixed(1), y: py + ph - 46, width: (sw0 / 5 - 1).toFixed(1), height: 22, fill: 'none', stroke: muted, 'stroke-width': '1' }));
        }
      }

      // Zone title & metric length (auto-wraps or clamps inside zw so text NEVER crosses partition walls!)
      var cx = curX + zw / 2;
      var textCol = zn.kind === 'open' ? (isDark ? '#34D399' : '#047857') : (zn.kind === 'atrium' ? (isDark ? '#FBBF24' : '#B45309') : ink);
      var fontSz = zw < 66 ? 8.2 : 9.4;
      var maxLineChars = Math.max(5, Math.floor((zw - 8) / (fontSz * 0.56)));
      var words = zn.name.trim().split(/\s+/);
      var line1 = zn.name.trim();
      var line2 = '';
      if (line1.length > maxLineChars && words.length >= 2) {
        var mid = Math.ceil(words.length / 2);
        line1 = words.slice(0, mid).join(' ');
        line2 = words.slice(mid).join(' ');
      }
      line1 = safeTrunc(line1, maxLineChars);
      line2 = line2 ? safeTrunc(line2, maxLineChars) : '';

      var baseNameY = line2 ? (py + ph * 0.50) : (py + ph * 0.54);
      g.appendChild(makeEl('text', {
        x: cx.toFixed(1), y: baseNameY.toFixed(1), 'text-anchor': 'middle',
        fill: textCol, 'font-size': String(fontSz), 'font-weight': '800',
      }, line1));
      if (line2) {
        g.appendChild(makeEl('text', {
          x: cx.toFixed(1), y: (baseNameY + 11).toFixed(1), 'text-anchor': 'middle',
          fill: textCol, 'font-size': String(fontSz), 'font-weight': '800',
        }, line2));
      } else if (zn.sub && zw >= 64) {
        var maxSubChars = Math.max(5, Math.floor((zw - 8) / 4.5));
        g.appendChild(makeEl('text', {
          x: cx.toFixed(1), y: (baseNameY + 12.5).toFixed(1), 'text-anchor': 'middle',
          fill: muted, 'font-size': '7.7', 'font-weight': '700',
        }, safeTrunc(zn.sub, maxSubChars)));
      }
      g.appendChild(makeEl('text', {
        x: cx.toFixed(1), y: py + ph - 8, 'text-anchor': 'middle',
        fill: muted, 'font-size': '7.8', 'font-weight': '800',
      }, (lotL * zn.frac).toFixed(1) + 'm'));

      svg.appendChild(g);
      zoneEls.push({ el: g, idx: idx });
      curX += zw;
    });

    // Defs for aerodynamic wind gradient & sleek open chevron arrowheads
    var zpDefs = makeEl('defs');
    var windGrad = makeEl('linearGradient', { id: 'zp-wind-grad', x1: '0', y1: '0', x2: '1', y2: '0' });
    windGrad.appendChild(makeEl('stop', { offset: '0%', 'stop-color': isDark ? '#38BDF8' : '#0284C7' }));
    windGrad.appendChild(makeEl('stop', { offset: '55%', 'stop-color': isDark ? '#2DD4BF' : '#0D9488' }));
    windGrad.appendChild(makeEl('stop', { offset: '100%', 'stop-color': isDark ? '#34D399' : '#059669' }));
    zpDefs.appendChild(windGrad);
    var windArrow = makeEl('marker', { id: 'zp-wind-arr', viewBox: '0 0 10 10', refX: '7', refY: '5', markerWidth: '5.5', markerHeight: '5.5', orient: 'auto' });
    windArrow.appendChild(makeEl('path', { d: 'M 1.5 1.8 L 8.2 5 L 1.5 8.2', fill: 'none', stroke: isDark ? '#34D399' : '#059669', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
    zpDefs.appendChild(windArrow);
    var warmArrow = makeEl('marker', { id: 'zp-warm-arr', viewBox: '0 0 10 10', refX: '7', refY: '5', markerWidth: '5', markerHeight: '5', orient: 'auto' });
    warmArrow.appendChild(makeEl('path', { d: 'M 1.5 1.8 L 8.2 5 L 1.5 8.2', fill: 'none', stroke: isDark ? '#FBBF24' : '#D97706', 'stroke-width': '1.7', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
    zpDefs.appendChild(warmArrow);
    svg.appendChild(zpDefs);

    var spineY = py + ph * 0.77;
    var zpMotionG = makeEl('g', { 'data-zoneplan-motion': '1' });
    svg.appendChild(zpMotionG);

    // Pressure-differential architectural tags (+P Intake Left / -P Exhaust Right)
    var windInCol = isDark ? '#38BDF8' : '#0284C7';
    var windOutCol = isDark ? '#34D399' : '#059669';
    svg.appendChild(makeEl('rect', { x: px, y: py + ph + 7, width: 92, height: 15, rx: 7.5, fill: isDark ? 'rgba(56,189,248,0.14)' : '#E0F2FE', stroke: windInCol, 'stroke-width': '0.9' }));
    svg.appendChild(makeEl('text', { x: px + 46, y: py + ph + 17.5, 'text-anchor': 'middle', fill: windInCol, 'font-size': '7.6', 'font-weight': '800' }, '→ Gió vào (+P)'));
    svg.appendChild(makeEl('rect', { x: px + pw - 96, y: py + ph + 7, width: 96, height: 15, rx: 7.5, fill: isDark ? 'rgba(16,185,129,0.14)' : '#ECFDF5', stroke: windOutCol, 'stroke-width': '0.9' }));
    svg.appendChild(makeEl('text', { x: px + pw - 48, y: py + ph + 17.5, 'text-anchor': 'middle', fill: windOutCol, 'font-size': '7.6', 'font-weight': '800' }, 'Thoát gió (−P) →'));

    // Legend bar below floor plan
    svg.appendChild(makeEl('text', {
      x: vbW / 2, y: py + ph + 36, 'text-anchor': 'middle', fill: isDark ? '#94A3B8' : '#475569', 'font-size': '8.6', 'font-weight': '700',
    }, isSecondFloor
      ? '● Chênh áp (+P → −P) kết hợp Giếng trời hút đối lưu giúp mọi phòng ngủ thoáng khí'
      : '● Luồng gió khí động học (+P → −P) uốn qua phòng khách, hội tụ hút giếng trời & thoát bếp'));

    host.appendChild(svg);

    var atriumZoneIdx = zones.findIndex(function (z) { return z.kind === 'atrium'; });
    var atriumCx = px + pw * 0.5;
    if (atriumZoneIdx >= 0) {
      var accF = 0;
      for (var ai = 0; ai < atriumZoneIdx; ai++) accF += zones[ai].frac;
      atriumCx = px + pw * (accF + zones[atriumZoneIdx].frac * 0.5);
    }

    function buildWindWavePts(x0, x1, yBase, amp, cycles, phase, steps) {
      var pts = [];
      for (var i = 0; i <= steps; i++) {
        var u = i / steps;
        var x = x0 + (x1 - x0) * u;
        // Subtle Venturi wave with gentle taper at entrance/exit
        var env = 0.55 + 0.45 * Math.sin(u * Math.PI);
        var y = yBase + Math.sin(u * cycles * Math.PI * 2 - phase) * amp * env;
        pts.push([x, y]);
      }
      return pts;
    }

    function ptsToPathD(pts) {
      return pts.map(function (pt, idx) { return (idx === 0 ? 'M ' : 'L ') + pt[0].toFixed(1) + ' ' + pt[1].toFixed(1); }).join(' ');
    }

    var lastZp = 0.9;
    function renderZpMotion(cl, clockSec) {
      while (zpMotionG.firstChild) zpMotionG.removeChild(zpMotionG.firstChild);
      var effClock = isHeadlessZ ? cl * 6.0 : clockSec;
      var stepInfo = SMz.resolveActiveStep(cl, zones.length);
      var activeZone = Math.min(zones.length - 1, stepInfo.index);

      // Dim & Illuminate per spatial zone
      zoneEls.forEach(function (z) {
        var isAct = z.idx === activeZone || cl > 0.88;
        var baseV = Math.max(0.32, Math.min(1, (cl + 0.14 - z.idx * 0.06) / 0.24));
        z.el.setAttribute('opacity', (isAct ? Math.max(0.95, baseV) : Math.min(0.55, baseV)).toFixed(2));
      });

      // 1. Plan-view architectural greenery swaying gently in the wind (Sân trước & Sân sau!)
      var swayX = Math.sin(effClock * 2.3) * 1.4;
      var swayY = Math.cos(effClock * 1.9) * 0.8;
      var treeFill = isDark ? 'rgba(52,211,153,0.22)' : 'rgba(16,185,129,0.20)';
      var treeStroke = isDark ? '#34D399' : '#059669';
      [
        [px + 18, py + 22, 10],
        [px + 31, py + 15, 7],
        [px + pw - 19, py + 22, 9.5],
        [px + pw - 30, py + 32, 6.5],
      ].forEach(function (tr, ti) {
        var sxT = tr[0] + swayX * (ti % 2 === 0 ? 1 : 0.7);
        var syT = tr[1] + swayY * (ti < 2 ? 1 : -0.8);
        zpMotionG.appendChild(makeEl('circle', { cx: sxT.toFixed(1), cy: syT.toFixed(1), r: tr[2], fill: treeFill, stroke: treeStroke, 'stroke-width': '1.0' }));
        zpMotionG.appendChild(makeEl('circle', { cx: sxT.toFixed(1), cy: syT.toFixed(1), r: '1.6', fill: treeStroke, opacity: '0.75' }));
      });

      // 2. Aerodynamic undulating main cross-ventilation streamlines (3 layered ribbons!)
      var phase = effClock * 3.1;
      var mainPts = buildWindWavePts(px - 6, px + pw + 6, spineY, 4.4, 2.2, phase, 42);
      var compPts = buildWindWavePts(px + 2, px + pw - 2, spineY - 12, 3.0, 2.4, phase + 1.35, 38);

      // Soft airy wake under main wind stream
      zpMotionG.appendChild(makeEl('path', {
        d: ptsToPathD(mainPts), fill: 'none', stroke: 'url(#zp-wind-grad)',
        'stroke-width': '6.5', 'stroke-linecap': 'round', opacity: isDark ? '0.14' : '0.12',
      }));
      // Crisp primary undulating breeze ribbon
      zpMotionG.appendChild(makeEl('path', {
        d: ptsToPathD(mainPts), fill: 'none', stroke: 'url(#zp-wind-grad)',
        'stroke-width': '2.1', 'stroke-linecap': 'round', opacity: '0.78',
        'marker-end': 'url(#zp-wind-arr)',
      }));
      // Delicate secondary breeze filament
      zpMotionG.appendChild(makeEl('path', {
        d: ptsToPathD(compPts), fill: 'none', stroke: windInCol,
        'stroke-width': '1.15', 'stroke-dasharray': '10 7', 'stroke-dashoffset': (-effClock * 34).toFixed(1),
        'stroke-linecap': 'round', opacity: '0.48',
      }));

      // 3. Upper convective curve: fresh air gliding from front yard & curving UP into central skylight atrium vortex!
      var atrY = py + 35;
      var upPts = [
        [px - 4, py + 38],
        [px + pw * 0.24, py + 30 + Math.sin(phase) * 2.5],
        [atriumCx - 28, py + 40 + Math.cos(phase) * 2.2],
        [atriumCx - 4, atrY],
      ];
      var upCurveD = 'M ' + upPts[0][0].toFixed(1) + ' ' + upPts[0][1].toFixed(1) +
        ' C ' + (px + pw * 0.16).toFixed(1) + ' ' + (py + 22).toFixed(1) + ', ' +
        (atriumCx - 38).toFixed(1) + ' ' + (py + 46).toFixed(1) + ', ' +
        (atriumCx - 6).toFixed(1) + ' ' + atrY.toFixed(1);
      zpMotionG.appendChild(makeEl('path', {
        d: upCurveD, fill: 'none', stroke: isDark ? '#FBBF24' : '#D97706',
        'stroke-width': '1.5', 'stroke-dasharray': '6 5', 'stroke-dashoffset': (-effClock * 26).toFixed(1),
        'stroke-linecap': 'round', opacity: '0.68', 'marker-end': 'url(#zp-warm-arr)',
      }));

      // Rotating thermal updraft swirl arcs inside skylight atrium (visualizing stack suction!)
      var rotDeg = ((effClock * 58) % 360).toFixed(1);
      var swirlG = makeEl('g', { transform: 'rotate(' + rotDeg + ' ' + atriumCx.toFixed(1) + ' ' + atrY.toFixed(1) + ')' });
      var swCol = isDark ? '#FBBF24' : '#D97706';
      swirlG.appendChild(makeEl('path', {
        d: 'M ' + (atriumCx - 13).toFixed(1) + ' ' + atrY.toFixed(1) + ' A 13 13 0 0 1 ' + atriumCx.toFixed(1) + ' ' + (atrY - 13).toFixed(1),
        fill: 'none', stroke: swCol, 'stroke-width': '1.6', 'stroke-linecap': 'round', opacity: '0.78',
      }));
      swirlG.appendChild(makeEl('path', {
        d: 'M ' + (atriumCx + 13).toFixed(1) + ' ' + atrY.toFixed(1) + ' A 13 13 0 0 1 ' + atriumCx.toFixed(1) + ' ' + (atrY + 13).toFixed(1),
        fill: 'none', stroke: swCol, 'stroke-width': '1.6', 'stroke-linecap': 'round', opacity: '0.78',
      }));
      zpMotionG.appendChild(swirlG);

      // Luminous micro wind particles riding along the undulating aerodynamic curves!
      SMz.renderStreamParticles(zpMotionG, mainPts, effClock, {
        count: 6, speed: 0.34, radius: 2.7,
        colorStart: windInCol, colorEnd: windOutCol,
        trailSteps: 3, opacity: 0.92,
      });
      SMz.renderStreamParticles(zpMotionG, upPts, effClock + 0.35, {
        count: 3, speed: 0.30, radius: 2.2,
        colorStart: windInCol, colorEnd: swCol,
        trailSteps: 2, opacity: 0.82,
      });
      SMz.renderImpactSpark(zpMotionG, atriumCx, atrY, effClock, swCol, { maxR: 16, period: 2.0 });
    }

    var zpRaf = SMz.createRafLoop(function (_dt, clk) {
      renderZpMotion(lastZp, clk);
    });

    function setProgressZ(p) {
      lastZp = Math.max(0, Math.min(1, Number(p) || 0));
      renderZpMotion(lastZp, zpRaf.getClock());
    }

    var zApi = { setProgress: setProgressZ, update: setProgressZ, destroy: function () { zpRaf.stop(); } };

    if (typeof window !== 'undefined' && !(o && o.__rebind)) {
      var activeZImpl = zApi;
      var curDarkZ = isDark;
      var curPresetZ = isSecondFloor ? 'townhouse-2f' : 'townhouse-1f';
      var curLotLZ = lotL;
      function rebuildZone() {
        if (activeZImpl && typeof activeZImpl.destroy === 'function') activeZImpl.destroy();
        var nextOpts = Object.assign({}, o, {
          isDark: curDarkZ,
          preset: curPresetZ,
          lotL: curLotLZ,
          zones: curPresetZ === (isSecondFloor ? 'townhouse-2f' : 'townhouse-1f') ? o.zones : undefined,
          title: curPresetZ === 'townhouse-2f'
            ? ('Mặt bằng Phân khu Công năng Tầng 2 (' + lotW + 'm × ' + curLotLZ + 'm)')
            : ('Mặt bằng Không gian Liên hoàn Tầng 1 (' + lotW + 'm × ' + curLotLZ + 'm)'),
          __rebind: true,
        });
        activeZImpl = zonePlan(host, nextOpts);
        activeZImpl.setProgress(lastZp);
        zApi.setProgress = activeZImpl.setProgress;
        zApi.update = activeZImpl.setProgress;
      }
      var zpCtrl = {
        setTheme: function (surface) {
          curDarkZ = surface === 'dark' || surface === 'navy';
          rebuildZone();
        },
        setVariant: function (name) {
          curPresetZ = name === 'townhouse-2f' ? 'townhouse-2f' : 'townhouse-1f';
          rebuildZone();
        },
        setParam: function (id, val) {
          if (id === 'lotL') {
            curLotLZ = Math.max(12, Math.min(22, Number(val) || lotL));
            rebuildZone();
          }
        },
        resetCamera: function () {
          curPresetZ = isSecondFloor ? 'townhouse-2f' : 'townhouse-1f';
          curLotLZ = lotL;
          rebuildZone();
        },
        getMeta: function () {
          return {
            is3d: false,
            title: title,
            theme: curDarkZ ? 'dark' : 'light',
            activeVariant: curPresetZ,
            variants: [
              { name: 'townhouse-1f', label: 'Tầng 1 · Liên hoàn mở' },
              { name: 'townhouse-2f', label: 'Tầng 2 · Tách khối riêng tư' },
            ],
            controls: [
              { id: 'lotL', label: 'Chiều sâu nhà L', min: 12, max: 22, step: 1, value: curLotLZ, unit: 'm' },
            ],
          };
        },
      };
      window.__SIM_CTRL__ = zpCtrl;
      SMz.emitMeta(zpCtrl);
      window.addEventListener('message', function (ev) {
        var m = ev && ev.data;
        if (!m) return;
        if (m.type === 'sim:requestMeta') SMz.emitMeta(zpCtrl);
        if (m.type === 'sim:setTheme' && m.theme) zpCtrl.setTheme(m.theme);
        if (m.type === 'sim:setVariant' && m.variant) { zpCtrl.setVariant(m.variant); SMz.emitMeta(zpCtrl); }
        if (m.type === 'sim:setParam' && m.id) { zpCtrl.setParam(m.id, m.value); SMz.emitMeta(zpCtrl); }
      });
    }
    setProgressZ(0.9);
    return zApi;
  }

  // ---- 7. Double-Glazed Low-E & Façade Solar-Thermal Optics Cutaway (60fps EM Waves + Photon Stream + What-if) ----
  function glazingOptics(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    var isDark = detectDark(opts, host);
    var o = opts || {};
    var SM = getSM();
    var title = safeTrunc(o.title || 'Cơ chế Quang – Nhiệt Kính Hộp Low-E 2 Lớp Cách Nhiệt', 56);
    var baseVisiblePct = Number(o.visiblePct !== undefined ? o.visiblePct : (o.vltPct !== undefined ? o.vltPct : o.lightPct)) || 75;
    var baseUvBlockPct = Number(o.uvBlockPct !== undefined ? o.uvBlockPct : o.uvPct) || 99;
    var baseIrReflectPct = Number(o.irReflectPct !== undefined ? o.irReflectPct : (o.irPct !== undefined ? o.irPct : o.shgcBlockPct)) || 85;

    var activeVariant = 'low-e';
    var userIrPct = baseIrReflectPct;
    var lastGl = 0.88;
    var isCinemaGl = Boolean(typeof window !== 'undefined' && window.__CINEMA_SHELL__);
    var isHeadless = SM.isHeadlessCapture();

    var vbW = 540, vbH = 304;
    host.innerHTML = '';
    var svg = makeEl('svg', {
      viewBox: '0 0 ' + vbW + ' ' + vbH, width: '100%', height: '100%', preserveAspectRatio: 'xMidYMid meet',
      'data-threeviz-overlay': '1',
      'data-vendor-viz': 'glazing-optics',
      style: 'display:block;border-radius:12px;background:transparent;font-family:"Be Vietnam Pro",Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });
    host.appendChild(svg);

    var rawBenefits = Array.isArray(o.benefits) && o.benefits.length >= 2
      ? o.benefits.slice(0, 3).map(function (b, bi) {
          var cols = ['#10B981', '#0284C7', '#8B5CF6'];
          if (Array.isArray(b)) return [b[0] || cols[bi], safeTrunc(b[1] || '', 24), safeTrunc(b[2] || '', 30)];
          return [b.color || cols[bi], safeTrunc(b.title || b.label || '', 24), safeTrunc(b.sub || b.note || b.desc || '', 30)];
        })
      : [
          ['#10B981', 'Đón sáng tự nhiên', 'Không gây chói hay tối phòng'],
          ['#0284C7', 'Cách nhiệt & Cách âm', 'Giảm tải điều hòa 30–40%'],
          ['#8B5CF6', 'Bảo vệ nội thất', 'Ngăn bạc màu gỗ, da & rèm'],
        ];

    // Deterministic seed positions for 12 Argon gas atoms inside cavity (x: 256..272, y: 66..244)
    var argonSeeds = [];
    for (var ai = 0; ai < 12; ai++) {
      argonSeeds.push({
        x: 258 + ((ai * 7) % 13),
        y: 72 + ai * 14.5,
        phase: ai * 1.15,
      });
    }

    function renderG(p, clockSec) {
      var cl = SM.clamp01(p);
      var effClock = isHeadless ? cl * 6.0 : clockSec;
      var stepInfo = SM.resolveActiveStep(cl, 5);
      var step = stepInfo.index; // 0: glass structure, 1: VLT, 2: UV, 3: IR, 4: summary
      var isLowE = activeVariant !== 'single';
      var visiblePct = isLowE ? baseVisiblePct : Math.min(89, baseVisiblePct + 12);
      var uvBlockPct = isLowE ? baseUvBlockPct : 25;
      var irReflectPct = isLowE ? userIrPct : 14;

      var bg = isCinemaGl ? 'transparent' : (isDark ? '#0B1324' : '#FFFFFF');
      var border = isDark ? 'rgba(148,163,184,0.24)' : '#CBD5E1';
      var ink = isDark ? '#F8FAFC' : '#0F172A';
      var muted = isDark ? '#94A3B8' : '#475569';
      var visCol = isDark ? '#34D399' : '#059669';
      var uvCol = isDark ? '#A78BFA' : '#7C3AED';
      var irCol = isDark ? '#FB7185' : '#DC2626';
      var amberCol = isDark ? '#FBBF24' : '#D97706';

      svg.style.background = bg;
      svg.style.border = isCinemaGl ? '0' : ('1px solid ' + border);
      while (svg.firstChild) svg.removeChild(svg.firstChild);

      // Defs for daylight bloom & thermal glow
      var defs = makeEl('defs');
      var vltGlow = makeEl('linearGradient', { id: 'gl-vlt-glow', x1: '0', y1: '0', x2: '1', y2: '0' });
      vltGlow.appendChild(makeEl('stop', { offset: '0%', 'stop-color': visCol, 'stop-opacity': isDark ? '0.24' : '0.18' }));
      vltGlow.appendChild(makeEl('stop', { offset: '100%', 'stop-color': visCol, 'stop-opacity': '0' }));
      defs.appendChild(vltGlow);

      var shimmerGrad = makeEl('linearGradient', { id: 'gl-lowe-shimmer', x1: '0', y1: '0', x2: '0', y2: '1' });
      var shimPos = ((effClock * 0.45) % 1);
      shimmerGrad.appendChild(makeEl('stop', { offset: Math.max(0, shimPos - 0.2).toFixed(2), 'stop-color': '#F59E0B' }));
      shimmerGrad.appendChild(makeEl('stop', { offset: shimPos.toFixed(2), 'stop-color': '#FEF3C7' }));
      shimmerGrad.appendChild(makeEl('stop', { offset: Math.min(1, shimPos + 0.2).toFixed(2), 'stop-color': '#D97706' }));
      defs.appendChild(shimmerGrad);
      svg.appendChild(defs);

      // Title + active glass mode badge
      svg.appendChild(makeEl('text', { x: 18, y: 23, fill: ink, 'font-size': '11.2', 'font-weight': '800' }, title));
      var modeW = isLowE ? 112 : 122;
      svg.appendChild(makeEl('rect', {
        x: vbW - 18 - modeW, y: 9, width: modeW, height: 18, rx: 9,
        fill: isLowE ? (isDark ? 'rgba(16,185,129,0.16)' : '#ECFDF5') : (isDark ? 'rgba(239,68,68,0.20)' : '#FEE2E2'),
        stroke: isLowE ? visCol : irCol, 'stroke-width': '1',
      }));
      svg.appendChild(makeEl('text', {
        x: vbW - 18 - modeW / 2, y: 21, 'text-anchor': 'middle',
        fill: isLowE ? visCol : irCol, 'font-size': '8.4', 'font-weight': '800',
      }, isLowE ? '✓ KÍNH HỘP LOW-E' : '⚠ KÍNH ĐƠN THƯỜNG'));

      // Outdoor Warm Zone (Left) & Indoor Zone (Right — heats up red if single pane!)
      svg.appendChild(makeEl('rect', { x: 18, y: 38, width: 212, height: 234, rx: 10, fill: isDark ? 'rgba(245,158,11,0.10)' : '#FFFBEB' }));
      var indoorFill = isLowE
        ? (isDark ? 'rgba(16,185,129,0.10)' : '#ECFDF5')
        : (isDark ? 'rgba(239,68,68,0.14)' : '#FEF2F2');
      svg.appendChild(makeEl('rect', { x: 298, y: 38, width: 224, height: 234, rx: 10, fill: indoorFill }));

      // Daylight illumination cone inside indoor room when VLT ray passes through
      if (step === 1 || step >= 4 || cl > 0.25) {
        svg.appendChild(makeEl('polygon', {
          points: '290,94 510,76 510,136 290,120',
          fill: 'url(#gl-vlt-glow)',
          opacity: (step === 1 ? 0.95 : 0.45).toFixed(2),
        }));
      }

      svg.appendChild(makeEl('text', { x: 30, y: 58, fill: amberCol, 'font-size': '9.6', 'font-weight': '900' }, '☀ MÔI TRƯỜNG NGOÀI TRỜI'));
      svg.appendChild(makeEl('text', { x: 30, y: 72, fill: muted, 'font-size': '8.3', 'font-weight': '700' }, 'Bức xạ mặt trời · ~38°C'));

      svg.appendChild(makeEl('text', { x: 510, y: 58, 'text-anchor': 'end', fill: isLowE ? visCol : irCol, 'font-size': '9.6', 'font-weight': '900' }, isLowE ? 'KHÔNG GIAN TRONG NHÀ ❄' : 'TRONG NHÀ · NÓNG BỨC 🔥'));
      svg.appendChild(makeEl('text', { x: 510, y: 72, 'text-anchor': 'end', fill: muted, 'font-size': '8.3', 'font-weight': '700' }, isLowE ? 'Sáng tự nhiên · Mát ~25°C' : 'Nhiệt IR xuyên thẳng · ~33°C'));

      // Central Glass Assembly (x: 238..290)
      var glassBoost = step === 0 ? 1 : 0.92;
      svg.appendChild(makeEl('rect', { x: 232, y: 42, width: 64, height: 14, rx: 3, fill: '#475569' }));
      svg.appendChild(makeEl('rect', { x: 232, y: 254, width: 64, height: 14, rx: 3, fill: '#475569' }));
      // Outer Glass Pane
      svg.appendChild(makeEl('rect', { x: 238, y: 56, width: 13, height: 198, fill: 'rgba(56,189,248,0.34)', stroke: '#0284C7', 'stroke-width': step === 0 ? '2' : '1.4', opacity: glassBoost }));

      if (isLowE) {
        // Shimmering Silver Low-E Micro-Coating Layer on Surface #2!
        svg.appendChild(makeEl('line', {
          x1: 252, y1: 56, x2: 252, y2: 254,
          stroke: 'url(#gl-lowe-shimmer)', 'stroke-width': (step === 0 || step === 2 || step === 3) ? '4.0' : '3.2',
        }));
        // Argon Gas Cavity + gently floating Brownian Argon atoms!
        svg.appendChild(makeEl('rect', { x: 253, y: 56, width: 22, height: 198, fill: isDark ? 'rgba(148,163,184,0.12)' : 'rgba(226,232,240,0.65)' }));
        argonSeeds.forEach(function (ag) {
          var ax = ag.x + Math.sin(effClock * 1.6 + ag.phase) * 2.2;
          var ay = ag.y + Math.cos(effClock * 1.2 + ag.phase * 1.3) * 2.6;
          svg.appendChild(makeEl('circle', {
            cx: ax.toFixed(1), cy: ay.toFixed(1), r: '1.7',
            fill: isDark ? '#7DD3FC' : '#0284C7', opacity: step === 0 ? '0.62' : '0.32',
          }));
        });
        svg.appendChild(makeEl('text', {
          x: 264, y: 155, 'text-anchor': 'middle', fill: muted, 'font-size': '7.4', 'font-weight': '800',
          transform: 'rotate(-90 264 155)',
        }, 'KHOẢNG KHÍ ARGON CÁCH NHIỆT'));
        // Inner Glass Pane
        svg.appendChild(makeEl('rect', { x: 275, y: 56, width: 13, height: 198, fill: 'rgba(56,189,248,0.28)', stroke: '#0284C7', 'stroke-width': step === 0 ? '2' : '1.4' }));
        svg.appendChild(makeEl('text', { x: 264, y: 286, 'text-anchor': 'middle', fill: amberCol, 'font-size': '8.5', 'font-weight': '800' }, 'Màng phủ Bạc Low-E (Mặt #2) + Khí trơ Argon'));
      } else {
        svg.appendChild(makeEl('text', { x: 264, y: 286, 'text-anchor': 'middle', fill: irCol, 'font-size': '8.5', 'font-weight': '800' }, 'Kính đơn 1 lớp thường (Không lớp phủ Low-E)'));
      }

      // Dim & Illuminate opacity per optical channel
      var vltOp = step === 1 || step >= 4 ? 1 : (step === 0 ? 0.55 : 0.34);
      var uvOp = step === 2 || step >= 4 ? 1 : (step === 0 ? 0.42 : 0.34);
      var irOp = step === 3 || step >= 4 ? 1 : (step === 0 ? 0.42 : 0.34);

      // 1) VISIBLE DAYLIGHT RAY (VLT) — Smooth emerald photon stream passing straight through!
      var vltG = makeEl('g', { opacity: vltOp.toFixed(2) });
      vltG.appendChild(makeEl('line', { x1: 42, y1: 108, x2: 468, y2: 108, stroke: visCol, 'stroke-width': step === 1 ? '3.4' : '2.2', opacity: '0.32' }));
      vltG.appendChild(makeEl('polygon', { points: '466,103 478,108 466,113', fill: visCol }));
      SM.renderStreamParticles(vltG, [[42, 108], [472, 108]], effClock, {
        count: step === 1 ? 8 : 5, speed: 0.38, radius: step === 1 ? 3.5 : 2.6,
        color: visCol, trailSteps: 3, opacity: 0.96,
      });
      vltG.appendChild(makeEl('text', { x: 318, y: 98, fill: visCol, 'font-size': '9.1', 'font-weight': '800' }, 'Ánh sáng tự nhiên VLT (' + visiblePct + '%)'));
      svg.appendChild(vltG);

      // 2) UV RAY — High-frequency sinusoidal purple EM wave + impact reflection spark!
      var uvG = makeEl('g', { opacity: uvOp.toFixed(2) });
      var uvInPath = SM.buildSineWavePath(42, 152, 249, 166, 3.8, 7.5, effClock * 7.5, 56);
      uvG.appendChild(makeEl('path', { d: uvInPath, fill: 'none', stroke: uvCol, 'stroke-width': step === 2 ? '2.6' : '2.0', 'stroke-linecap': 'round' }));
      if (isLowE) {
        var uvRefPath = SM.buildSineWavePath(249, 166, 70, 184, 3.4, 6.5, effClock * 7.5, 48);
        uvG.appendChild(makeEl('path', { d: uvRefPath, fill: 'none', stroke: uvCol, 'stroke-width': step === 2 ? '2.4' : '1.8', 'stroke-linecap': 'round', opacity: '0.92' }));
        uvG.appendChild(makeEl('polygon', { points: '75,179 63,185 76,189', fill: uvCol }));
        SM.renderImpactSpark(uvG, 250, 166, effClock, uvCol, { maxR: step === 2 ? 12 : 8, phaseOffset: 0.2 });
      } else {
        // Passes straight through single glass into room!
        var uvPassPath = SM.buildSineWavePath(250, 166, 446, 174, 3.2, 6.5, effClock * 7.5, 48);
        uvG.appendChild(makeEl('path', { d: uvPassPath, fill: 'none', stroke: uvCol, 'stroke-width': '2.2', opacity: '0.88' }));
        uvG.appendChild(makeEl('polygon', { points: '444,169 456,174 444,179', fill: uvCol }));
      }
      uvG.appendChild(makeEl('text', { x: 40, y: 141, fill: uvCol, 'font-size': '8.7', 'font-weight': '800' }, isLowE ? ('Tia cực tím UV → Phản xạ ' + uvBlockPct + '%') : 'Tia UV xuyên 75% vào phòng!'));
      svg.appendChild(uvG);

      // 3) INFRARED HEAT RAY (IR) — Long-wavelength crimson thermal wave + heat reflection spark!
      var irG = makeEl('g', { opacity: irOp.toFixed(2) });
      var irInPath = SM.buildSineWavePath(42, 210, 249, 222, 5.2, 3.8, effClock * 5.2, 52);
      irG.appendChild(makeEl('path', { d: irInPath, fill: 'none', stroke: irCol, 'stroke-width': step === 3 ? '2.8' : '2.2', 'stroke-linecap': 'round' }));
      if (isLowE) {
        var irRefPath = SM.buildSineWavePath(249, 222, 72, 242, 4.6, 3.4, effClock * 5.2, 46);
        irG.appendChild(makeEl('path', { d: irRefPath, fill: 'none', stroke: irCol, 'stroke-width': step === 3 ? '2.6' : '2.0', 'stroke-linecap': 'round' }));
        irG.appendChild(makeEl('polygon', { points: '77,237 65,243 78,247', fill: irCol }));
        SM.renderImpactSpark(irG, 250, 222, effClock, irCol, { maxR: step === 3 ? 13 : 9, phaseOffset: 0.65 });
        // Faint residual transmitted heat (100 - irReflectPct)%
        var leakOp = Math.max(0.08, Math.min(0.65, (100 - irReflectPct) / 100));
        irG.appendChild(makeEl('line', { x1: 289, y1: 222, x2: 336, y2: 222, stroke: irCol, 'stroke-width': '1.4', 'stroke-dasharray': '3 3', opacity: leakOp.toFixed(2) }));
      } else {
        var irPassPath = SM.buildSineWavePath(250, 222, 446, 232, 5.0, 3.6, effClock * 5.2, 48);
        irG.appendChild(makeEl('path', { d: irPassPath, fill: 'none', stroke: irCol, 'stroke-width': '2.8' }));
        irG.appendChild(makeEl('polygon', { points: '444,227 456,232 444,237', fill: irCol }));
        SM.renderStreamParticles(irG, [[252, 222], [446, 232]], effClock, {
          count: 5, speed: 0.36, radius: 3.2, color: irCol, trailSteps: 2, opacity: 0.92,
        });
      }
      irG.appendChild(makeEl('text', { x: 40, y: 199, fill: irCol, 'font-size': '8.7', 'font-weight': '800' }, isLowE ? ('Bức xạ nhiệt IR → Cản ' + irReflectPct + '%') : 'Nhiệt IR xuyên 86% gây nóng!'));
      svg.appendChild(irG);

      // Right Benefit Cards (highlighted dynamically with the active optical step!)
      var cardStepMap = [1, 3, 2]; // Card 0=VLT(step 1), Card 1=IR(step 3), Card 2=UV(step 2)
      rawBenefits.forEach(function (bf, idx) {
        var by = 136 + idx * 42;
        var cardCol = idx === 0 ? visCol : idx === 1 ? (isDark ? '#38BDF8' : '#0284C7') : uvCol;
        var isCardAct = step === cardStepMap[idx] || step >= 4;
        var subTxt = isLowE ? bf[2] : (idx === 0 ? 'Vẫn sáng nhưng chói & nóng' : idx === 1 ? 'Tải điều hòa tăng +35%' : 'Nội thất nhanh bạc màu');
        svg.appendChild(makeEl('rect', {
          x: 314, y: by, width: 194, height: 34, rx: 7,
          fill: isDark ? '#0F172A' : '#FFFFFF',
          stroke: isCardAct ? cardCol : border,
          'stroke-width': isCardAct ? '1.6' : '1',
          opacity: isCardAct ? '1' : '0.62',
        }));
        svg.appendChild(makeEl('rect', { x: 314, y: by, width: isCardAct ? 5 : 3.5, height: 34, rx: 2, fill: isLowE ? cardCol : (idx === 0 ? cardCol : irCol) }));
        svg.appendChild(makeEl('text', { x: 326, y: by + 14, fill: isLowE ? cardCol : (idx === 0 ? cardCol : irCol), 'font-size': '8.8', 'font-weight': '800' }, bf[1]));
        svg.appendChild(makeEl('text', { x: 326, y: by + 26, fill: muted, 'font-size': '7.9', 'font-weight': '600' }, subTxt));
      });
    }

    var rafLoop = SM.createRafLoop(function (_dt, clk) {
      renderG(lastGl, clk);
    });

    function setProgressG(p) {
      lastGl = SM.clamp01(p);
      renderG(lastGl, rafLoop.getClock());
    }

    var gApi = {
      setProgress: setProgressG,
      update: setProgressG,
      destroy: function () { rafLoop.stop(); },
    };

    if (typeof window !== 'undefined' && !(o && o.__rebind)) {
      var glCtrl = {
        setTheme: function (surface) {
          isDark = surface === 'dark' || surface === 'navy';
          renderG(lastGl, rafLoop.getClock());
        },
        setVariant: function (name) {
          activeVariant = name === 'single' ? 'single' : 'low-e';
          renderG(lastGl, rafLoop.getClock());
        },
        setParam: function (id, val) {
          if (id === 'irReflect') {
            userIrPct = Math.max(20, Math.min(95, Number(val) || baseIrReflectPct));
            activeVariant = 'low-e';
            renderG(lastGl, rafLoop.getClock());
          }
        },
        resetCamera: function () {
          activeVariant = 'low-e';
          userIrPct = baseIrReflectPct;
          renderG(lastGl, rafLoop.getClock());
        },
        getMeta: function () {
          return {
            is3d: false,
            title: title,
            theme: isDark ? 'dark' : 'light',
            activeVariant: activeVariant,
            variants: [
              { name: 'low-e', label: 'Kính hộp Low-E' },
              { name: 'single', label: 'Kính đơn thường' },
            ],
            controls: [
              { id: 'irReflect', label: 'Cản bức xạ nhiệt IR', min: 20, max: 95, step: 5, value: userIrPct, unit: '%' },
            ],
          };
        },
      };
      window.__SIM_CTRL__ = glCtrl;
      SM.emitMeta(glCtrl);
      window.addEventListener('message', function (ev) {
        var m = ev && ev.data;
        if (!m) return;
        if (m.type === 'sim:requestMeta') SM.emitMeta(glCtrl);
        if (m.type === 'sim:setTheme' && m.theme) glCtrl.setTheme(m.theme);
        if (m.type === 'sim:setVariant' && m.variant) { glCtrl.setVariant(m.variant); SM.emitMeta(glCtrl); }
        if (m.type === 'sim:setParam' && m.id) { glCtrl.setParam(m.id, m.value); SM.emitMeta(glCtrl); }
      });
    }
    setProgressG(0.88);
    return gApi;
  }

  global.InteriorViz = {
    floorPlan: floorPlan,
    zonePlan: zonePlan,
    lotSetback: lotSetback,
    glazingOptics: glazingOptics,
    lighting3d: lighting3d,
    materialBoard: materialBoard,
    sectionCut: sectionCut,
    kelvinToRgb: kelvinToRgb,
  };
})(typeof window !== 'undefined' ? window : globalThis);
