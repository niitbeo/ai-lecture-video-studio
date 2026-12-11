/* AI Lecture Video Studio — Offline Architectural & Interior Design Engine (InteriorViz)
 * 100% deterministic mm-scaled 2D floorplans with Neufert anthropometric clearance zones,
 * live Euclidean Kitchen Work Triangle validator (3.6m–7.9m), 3D Three.js PBR room lighting
 * Kelvin temperature sweep (2700K <-> 6500K), and procedural material board with LRV metrics.
 * Zero external CDN. 60fps window.__seek(p) compatible.
 */
(function (global) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';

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
        door: { x: 400, y: 3600, w: 900, side: 'bottom' },
        window: { x: 1400, y: 0, w: 2000, side: 'top' },
        items: [
          { id: 'sofa', type: 'sofa', x: 1300, y: 420, w: 2200, h: 900, label: 'Sofa 3 chỗ (2200×900)' },
          { id: 'table', type: 'table', x: 1800, y: 1750, w: 1200, h: 600, label: 'Bàn trà (1200×600)' },
          { id: 'tv', type: 'console', x: 1400, y: 3080, w: 2000, h: 420, label: 'Kệ TV (2000×420)' },
          { id: 'arm', type: 'chair', x: 3760, y: 1450, w: 760, h: 760, label: 'Ghế đơn' },
        ],
        clearances: [
          { x1: 2400, y1: 1320, x2: 2400, y2: 1750, mm: 430, minMm: 400, maxMm: 480, label: '430 mm (Tầm với chuẩn)' },
          { x1: 3000, y1: 2050, x2: 3760, y2: 2050, mm: 760, minMm: 750, maxMm: 2000, label: '760 mm' },
          { x1: 420, y1: 1800, x2: 1300, y2: 1800, mm: 900, minMm: 900, maxMm: 2500, label: 'Lối đi chính ≥ 900 mm' },
        ],
      },
      'kitchen-triangle': {
        title: 'Tam Giác Công Năng Bếp · Chuẩn Nhân Trắc Học (mm)',
        roomW: 4200,
        roomH: 3400,
        door: { x: 300, y: 3400, w: 850, side: 'bottom' },
        window: { x: 1500, y: 0, w: 1400, side: 'top' },
        items: [
          { id: 'fridge', type: 'fridge', x: 160, y: 180, w: 720, h: 700, label: 'Tủ lạnh' },
          { id: 'counterTop', type: 'counter', x: 880, y: 160, w: 3160, h: 620, label: '' },
          { id: 'counterRight', type: 'counter', x: 3420, y: 780, w: 620, h: 2100, label: '' },
          { id: 'sink', type: 'sink', x: 1850, y: 220, w: 800, h: 500, label: 'Chậu rửa' },
          { id: 'stove', type: 'stove', x: 3480, y: 1580, w: 500, h: 720, label: 'Bếp nấu' },
          { id: 'island', type: 'table', x: 1200, y: 1760, w: 1400, h: 760, label: 'Đảo bếp (1400×760)' },
        ],
        triangle: [
          { x: 520, y: 880, name: 'Tủ lạnh' },
          { x: 2250, y: 780, name: 'Chậu rửa' },
          { x: 3420, y: 1940, name: 'Bếp nấu' },
        ],
        clearances: [
          { x1: 1200, y1: 2960, x2: 3340, y2: 2960, mm: 1120, minMm: 1000, maxMm: 1500, label: 'Lối thao tác 1120 mm' },
        ],
      },
      'bedroom': {
        title: 'Mặt bằng Phòng Ngủ Master · Tỷ lệ 1:50 (mm)',
        roomW: 4400,
        roomH: 3600,
        door: { x: 320, y: 3600, w: 850, side: 'bottom' },
        window: { x: 1200, y: 0, w: 2000, side: 'top' },
        items: [
          { id: 'bed', type: 'bed', x: 1400, y: 200, w: 1800, h: 2000, label: 'Giường King (1800×2000)' },
          { id: 'tabL', type: 'console', x: 850, y: 200, w: 480, h: 450, label: 'Tab' },
          { id: 'tabR', type: 'console', x: 3270, y: 200, w: 480, h: 450, label: 'Tab' },
          { id: 'wardrobe', type: 'counter', x: 160, y: 1000, w: 600, h: 2200, label: 'Tủ áo (2200×600)' },
        ],
        clearances: [
          { x1: 760, y1: 1500, x2: 1400, y2: 1500, mm: 640, minMm: 600, maxMm: 1500, label: '640 mm (Mở cánh tủ)' },
          { x1: 2300, y1: 2200, x2: 2300, y2: 3400, mm: 1200, minMm: 900, maxMm: 2000, label: 'Lối cuối giường 1200 mm' },
        ],
      },
      'dining': {
        title: 'Mặt bằng Phòng Ăn 6 Ghế · Khoảng Hở Kéo Ghế (mm)',
        roomW: 4200,
        roomH: 3400,
        door: { x: 300, y: 3400, w: 850, side: 'bottom' },
        window: { x: 1300, y: 0, w: 1600, side: 'top' },
        items: [
          { id: 'dtable', type: 'table', x: 1200, y: 1250, w: 1800, h: 900, label: 'Bàn ăn 6 người (1800×900)' },
          { id: 'c1', type: 'chair', x: 1320, y: 780, w: 420, h: 420, label: '' },
          { id: 'c2', type: 'chair', x: 1890, y: 780, w: 420, h: 420, label: '' },
          { id: 'c3', type: 'chair', x: 2460, y: 780, w: 420, h: 420, label: '' },
          { id: 'c4', type: 'chair', x: 1320, y: 2200, w: 420, h: 420, label: '' },
          { id: 'c5', type: 'chair', x: 1890, y: 2200, w: 420, h: 420, label: '' },
          { id: 'c6', type: 'chair', x: 2460, y: 2200, w: 420, h: 420, label: '' },
        ],
        clearances: [
          { x1: 2100, y1: 80, x2: 2100, y2: 740, mm: 1090, minMm: 900, maxMm: 2000, label: 'Kéo ghế lùi 1090 mm (≥ 900)' },
          { x1: 3040, y1: 1700, x2: 4080, y2: 1700, mm: 1040, minMm: 900, maxMm: 2000, label: 'Lối đi 1040 mm' },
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
      };
    });
    var rawTri = (opts && Array.isArray(opts.triangle)) ? opts.triangle : spec.triangle;
    var triangle = Array.isArray(rawTri)
      ? rawTri.map(function (pt) {
          var m = (unitMul === 1000 && Math.abs(Number(pt.x) || 0) <= 30) ? 1000 : 1;
          return { x: (Number(pt.x) || 0) * m, y: (Number(pt.y) || 0) * m, name: pt.name || pt.label || '' };
        })
      : null;

    // Map room (mm) cleanly into SVG viewBox 500 x 380 with dimension margin
    var vbW = 500, vbH = 380;
    var padL = 56, padT = 48, padR = 36, padB = 46;
    var scale = Math.min((vbW - padL - padR) / roomW, (vbH - padT - padB) / roomH);
    var ox = padL + ((vbW - padL - padR) - roomW * scale) / 2;
    var oy = padT + ((vbH - padT - padB) - roomH * scale) / 2;
    function sx(mm) { return ox + mm * scale; }
    function sy(mm) { return oy + mm * scale; }
    function sw(mm) { return mm * scale; }

    var ink = isDark ? '#F8FAFC' : '#0F172A';
    var muted = isDark ? '#94A3B8' : '#475569';
    var bg = isDark ? '#0B1324' : '#FFFDF9';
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
      style: 'display:block;border-radius:12px;background:' + bg + ';border:1px solid ' + (isDark ? 'rgba(148,163,184,0.22)' : '#CBD5E1') + ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });

    // Title
    svg.appendChild(makeEl('text', { x: vbW / 2, y: 20, 'text-anchor': 'middle', fill: ink, 'font-size': '11.5', 'font-weight': '800' }, safeTrunc((opts && opts.title) || spec.title, 54)));

    // Room Floor & Architectural Double Wall
    svg.appendChild(makeEl('rect', { x: sx(0), y: sy(0), width: sw(roomW), height: sw(roomH), fill: floorFill, stroke: wallStroke, 'stroke-width': '5' }));

    // Subtle 500mm architectural tile grid
    for (var gx = 500; gx < roomW; gx += 500) {
      svg.appendChild(makeEl('line', { x1: sx(gx), y1: sy(0), x2: sx(gx), y2: sy(roomH), stroke: isDark ? 'rgba(148,163,184,0.08)' : 'rgba(15,23,42,0.05)', 'stroke-width': '0.8' }));
    }
    for (var gy = 500; gy < roomH; gy += 500) {
      svg.appendChild(makeEl('line', { x1: sx(0), y1: sy(gy), x2: sx(roomW), y2: sy(gy), stroke: isDark ? 'rgba(148,163,184,0.08)' : 'rgba(15,23,42,0.05)', 'stroke-width': '0.8' }));
    }

    // Top Window opening
    if (spec.window) {
      svg.appendChild(makeEl('rect', { x: sx(spec.window.x), y: sy(0) - 3, width: sw(spec.window.w), height: 6, fill: '#38BDF8', stroke: wallStroke, 'stroke-width': '1' }));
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

    // Outer Architectural Dimension Lines (Room W & Room H in mm)
    svg.appendChild(makeEl('line', { x1: sx(0), y1: sy(0) - 14, x2: sx(roomW), y2: sy(0) - 14, stroke: muted, 'stroke-width': '1' }));
    svg.appendChild(makeEl('text', { x: sx(roomW / 2), y: sy(0) - 18, 'text-anchor': 'middle', fill: muted, 'font-size': '9.5', 'font-weight': '800' }, roomW + ' mm'));

    svg.appendChild(makeEl('line', { x1: sx(0) - 14, y1: sy(0), x2: sx(0) - 14, y2: sy(roomH), stroke: muted, 'stroke-width': '1' }));
    var dimH = makeEl('text', { x: sx(0) - 20, y: sy(roomH / 2), 'text-anchor': 'middle', fill: muted, 'font-size': '9.5', 'font-weight': '800', transform: 'rotate(-90 ' + (sx(0) - 20).toFixed(1) + ' ' + sy(roomH / 2).toFixed(1) + ')' }, roomH + ' mm');
    svg.appendChild(dimH);

    // Furniture Layer (auto-separates non-nested sibling collisions from custom LLM coordinates + tracks AABBs!)
    var furnNodes = [];
    var occupiedRects = [];
    var placedFurnRects = items.map(function (it) {
      return { it: it, x: sx(it.x), y: sy(it.y), w: sw(it.w), h: sw(it.h) };
    });
    var rBoundL = sx(0) + 4, rBoundR = sx(roomW) - 4, rBoundT = sy(0) + 4, rBoundB = sy(roomH) - 4;
    for (var passIdx = 0; passIdx < 4; passIdx++) {
      for (var fi = 0; fi < placedFurnRects.length; fi++) {
        for (var fj = fi + 1; fj < placedFurnRects.length; fj++) {
          var fa = placedFurnRects[fi], fb = placedFurnRects[fj];
          // Allow intentional appliance nesting (sink/stove inside counter)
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

    placedFurnRects.forEach(function (pf) {
      var it = pf.it;
      var g = makeEl('g', { opacity: '0' });
      var x = pf.x, y = pf.y, w = pf.w, h = pf.h;
      occupiedRects.push({ x: x, y: y, w: w, h: h });
      var fill = it.type === 'counter' ? (isDark ? '#1E3A5F' : '#E2E8F0') : it.type === 'stove' ? '#FEF2F2' : it.type === 'sink' ? '#EFF6FF' : furnFill;
      g.appendChild(makeEl('rect', { x: x.toFixed(1), y: y.toFixed(1), width: w.toFixed(1), height: h.toFixed(1), rx: it.type === 'chair' ? 5 : 4, fill: fill, stroke: furnStroke, 'stroke-width': '1.6' }));

      // Architectural details per furniture type
      if (it.type === 'sofa') {
        g.appendChild(makeEl('rect', { x: (x + 4).toFixed(1), y: (y + 4).toFixed(1), width: (w - 8).toFixed(1), height: (h * 0.28).toFixed(1), rx: 3, fill: isDark ? '#334155' : '#E2E8F0' }));
      } else if (it.type === 'bed') {
        g.appendChild(makeEl('rect', { x: (x + 8).toFixed(1), y: (y + 8).toFixed(1), width: (w * 0.4).toFixed(1), height: (h * 0.18).toFixed(1), rx: 4, fill: isDark ? '#334155' : '#E2E8F0' }));
        g.appendChild(makeEl('rect', { x: (x + w * 0.52).toFixed(1), y: (y + 8).toFixed(1), width: (w * 0.4).toFixed(1), height: (h * 0.18).toFixed(1), rx: 4, fill: isDark ? '#334155' : '#E2E8F0' }));
      } else if (it.type === 'stove') {
        [0.3, 0.7].forEach(function (fy) {
          g.appendChild(makeEl('circle', { cx: (x + w * 0.5).toFixed(1), cy: (y + h * fy).toFixed(1), r: Math.min(w, h) * 0.18, fill: 'none', stroke: '#DC2626', 'stroke-width': '1.6' }));
        });
      } else if (it.type === 'sink') {
        g.appendChild(makeEl('rect', { x: (x + 6).toFixed(1), y: (y + 6).toFixed(1), width: (w - 12).toFixed(1), height: (h - 12).toFixed(1), rx: 3, fill: 'none', stroke: '#0284C7', 'stroke-width': '1.4' }));
      }

      if (it.label && w >= 26) {
        var maxFurnChars = Math.max(4, Math.floor((w + 3) / 4.8));
        g.appendChild(makeEl('text', {
          x: (x + w / 2).toFixed(1),
          y: (y + h / 2 + 3.5).toFixed(1),
          'text-anchor': 'middle',
          fill: it.type === 'stove' ? '#991B1B' : it.type === 'sink' ? '#075985' : ink,
          'font-size': w < 58 ? '8' : '9.2',
          'font-weight': '700',
        }, safeTrunc(it.label, maxFurnChars)));
      }
      svg.appendChild(g);
      furnNodes.push(g);
    });

    // Kitchen Work Triangle (Live Euclidean perimeter math in meters!)
    var triGroup = null;
    var triInfo = null;
    if (triangle && triangle.length === 3) {
      triGroup = makeEl('g', { opacity: '0' });
      var d12 = Math.hypot(triangle[1].x - triangle[0].x, triangle[1].y - triangle[0].y) / 1000;
      var d23 = Math.hypot(triangle[2].x - triangle[1].x, triangle[2].y - triangle[1].y) / 1000;
      var d31 = Math.hypot(triangle[0].x - triangle[2].x, triangle[0].y - triangle[2].y) / 1000;
      var perim = d12 + d23 + d31;
      var triPass = perim >= 3.6 && perim <= 7.9;
      var triColor = triPass ? '#059669' : '#DC2626';
      triInfo = { d12: d12, d23: d23, d31: d31, perimeterM: perim, pass: triPass };

      var tPts = triangle.map(function (p) { return sx(p.x).toFixed(1) + ',' + sy(p.y).toFixed(1); }).join(' ');
      triGroup.appendChild(makeEl('polygon', { points: tPts, fill: triColor, 'fill-opacity': '0.12', stroke: triColor, 'stroke-width': '2.4', 'stroke-dasharray': '6 4' }));
      triangle.forEach(function (p) {
        triGroup.appendChild(makeEl('circle', { cx: sx(p.x).toFixed(1), cy: sy(p.y).toFixed(1), r: '5', fill: triColor, stroke: '#FFFFFF', 'stroke-width': '2' }));
      });
      // Edge lengths in meters (nudged slightly toward triangle centroid so pills never graze cabinet borders!)
      var triCx = (sx(triangle[0].x) + sx(triangle[1].x) + sx(triangle[2].x)) / 3;
      var triCy = (sy(triangle[0].y) + sy(triangle[1].y) + sy(triangle[2].y)) / 3;
      [[0, 1, d12], [1, 2, d23], [2, 0, d31]].forEach(function (seg) {
        var a = triangle[seg[0]], b = triangle[seg[1]];
        var rawMx = (sx(a.x) + sx(b.x)) / 2, rawMy = (sy(a.y) + sy(b.y)) / 2;
        var vx = triCx - rawMx, vy = triCy - rawMy;
        var vLen = Math.hypot(vx, vy) || 1;
        var mx = rawMx + (vx / vLen) * 11;
        var my = rawMy + (vy / vLen) * 11;
        var pillBg = isDark ? (triPass ? '#064E3B' : '#450A0A') : '#FFFFFF';
        var pillFg = isDark ? (triPass ? '#A7F3D0' : '#FECACA') : (triPass ? '#047857' : '#B91C1C');
        triGroup.appendChild(makeEl('rect', { x: (mx - 21).toFixed(1), y: (my - 8).toFixed(1), width: 42, height: 15, rx: 7, fill: pillBg, stroke: triColor, 'stroke-width': '1.1' }));
        triGroup.appendChild(makeEl('text', { x: mx.toFixed(1), y: (my + 3).toFixed(1), 'text-anchor': 'middle', fill: pillFg, 'font-size': '8.8', 'font-weight': '800' }, seg[2].toFixed(2) + 'm'));
        occupiedRects.push({ x: mx - 21, y: my - 8, w: 42, h: 15 });
      });
      // Live Perimeter Status Banner at bottom
      var statTxt = 'Chu vi Tam giác Bếp: ' + perim.toFixed(2) + ' m  ·  ' + (triPass ? '✓ Đạt chuẩn (3.6m–7.9m)' : '✗ Ngoài chuẩn');
      triGroup.appendChild(makeEl('rect', { x: vbW / 2 - 148, y: vbH - 28, width: 296, height: 20, rx: 10, fill: triColor }));
      triGroup.appendChild(makeEl('text', { x: vbW / 2, y: vbH - 14.5, 'text-anchor': 'middle', fill: '#FFFFFF', 'font-size': '9.5', 'font-weight': '800' }, statTxt));
      svg.appendChild(triGroup);
    }

    // Anthropometric Clearance Arrows (Green = ergonomic pass, Red = violation) with 77-slot stroke-aware AABB solver!
    var roomLeft = sx(0) + 6, roomRight = sx(roomW) - 6, roomTop = sy(0) + 6, roomBot = sy(roomH) - 6;
    function boxPenalty(px, py, pw, ph) {
      var pen = 0;
      if (px < roomLeft) pen += (roomLeft - px) * 80;
      if (px + pw > roomRight) pen += (px + pw - roomRight) * 80;
      if (py < roomTop) pen += (roomTop - py) * 80;
      if (py + ph > roomBot) pen += (py + ph - roomBot) * 80;
      for (var ri = 0; ri < occupiedRects.length; ri++) {
        var r = occupiedRects[ri];
        var ox0 = Math.max(0, Math.min(px + pw + 5.5, r.x + r.w) - Math.max(px - 5.5, r.x));
        var oy0 = Math.min(py + ph + 5.5, r.y + r.h) - Math.max(py - 5.5, r.y);
        if (ox0 > 0 && oy0 > 0) pen += ox0 * oy0 + 500;
      }
      return pen;
    }

    var clearGroup = makeEl('g', { opacity: '0' });
    var CAND_OFFSETS = [];
    [0, -20, 20, -36, 36, -52, 52, -70, 70, -90, 90].forEach(function (dy) {
      [0, -28, 28, -56, 56, -86, 86].forEach(function (dx) {
        CAND_OFFSETS.push([dx, dy]);
      });
    });
    CAND_OFFSETS.sort(function (a, b) { return Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]); });
    clearances.forEach(function (cl) {
      var pass = cl.mm >= (cl.minMm || 0) && cl.mm <= (cl.maxMm || 99999);
      var col = pass ? '#059669' : '#DC2626';
      var x1 = sx(cl.x1), y1 = sy(cl.y1), x2 = sx(cl.x2), y2 = sy(cl.y2);
      clearGroup.appendChild(makeEl('line', { x1: x1.toFixed(1), y1: y1.toFixed(1), x2: x2.toFixed(1), y2: y2.toFixed(1), stroke: col, 'stroke-width': '2', 'stroke-dasharray': '4 3' }));
      clearGroup.appendChild(makeEl('circle', { cx: x1.toFixed(1), cy: y1.toFixed(1), r: '3', fill: col }));
      clearGroup.appendChild(makeEl('circle', { cx: x2.toFixed(1), cy: y2.toFixed(1), r: '3', fill: col }));
      var mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      var txt = safeTrunc(cl.label || (cl.mm + ' mm'), 29);
      var tw = Math.max(52, txt.length * 5.25 + 11);
      var bestCx = mx, bestCy = my, bestScore = Infinity;
      for (var ci = 0; ci < CAND_OFFSETS.length; ci++) {
        var off = CAND_OFFSETS[ci];
        var cxTry = Math.max(roomLeft + tw / 2, Math.min(roomRight - tw / 2, mx + off[0]));
        var cyTry = Math.max(roomTop + 9, Math.min(roomBot - 7, my + off[1]));
        var pScore = boxPenalty(cxTry - tw / 2, cyTry - 9, tw, 16) + Math.hypot(cxTry - mx, cyTry - my) * 0.4;
        if (pScore < bestScore) {
          bestScore = pScore;
          bestCx = cxTry;
          bestCy = cyTry;
          if (pScore < 1) break;
        }
      }
      if (Math.hypot(bestCx - mx, bestCy - my) > 10) {
        clearGroup.appendChild(makeEl('line', {
          x1: mx.toFixed(1), y1: my.toFixed(1), x2: bestCx.toFixed(1), y2: (bestCy - 1).toFixed(1),
          stroke: col, 'stroke-width': '1', 'stroke-dasharray': '2 2', opacity: '0.75',
        }));
      }
      occupiedRects.push({ x: bestCx - tw / 2, y: bestCy - 9, w: tw, h: 16 });
      var pillFill = isDark ? (pass ? '#064E3B' : '#450A0A') : '#FFFFFF';
      var pillInk = isDark ? (pass ? '#A7F3D0' : '#FECACA') : (pass ? '#047857' : '#B91C1C');
      clearGroup.appendChild(makeEl('rect', { x: (bestCx - tw / 2).toFixed(1), y: (bestCy - 9).toFixed(1), width: tw.toFixed(1), height: 16, rx: 8, fill: pillFill, stroke: col, 'stroke-width': '1.2' }));
      clearGroup.appendChild(makeEl('text', { x: bestCx.toFixed(1), y: (bestCy + 2.5).toFixed(1), 'text-anchor': 'middle', fill: pillInk, 'font-size': '8.8', 'font-weight': '800' }, txt));
    });
    svg.appendChild(clearGroup);

    host.appendChild(svg);

    function setProgress(p) {
      var cl = Math.max(0, Math.min(1, Number(p) || 0));
      furnNodes.forEach(function (g, idx) {
        var v = Math.max(0, Math.min(1, (cl - idx * 0.06) / 0.25));
        g.setAttribute('opacity', v.toFixed(2));
      });
      var ov = Math.max(0, Math.min(1, (cl - 0.35) / 0.28));
      clearGroup.setAttribute('opacity', ov.toFixed(2));
      if (triGroup) triGroup.setAttribute('opacity', ov.toFixed(2));
    }
    setProgress(0.85);
    return { setProgress: setProgress, update: setProgress, triangleInfo: triInfo };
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

    host.innerHTML = '';
    var stageBox = document.createElement('div');
    stageBox.setAttribute('data-vendor-viz', 'interior-lighting3d');
    stageBox.style.cssText = 'position:relative;width:100%;height:100%;min-height:220px;overflow:hidden;border-radius:12px;';
    host.appendChild(stageBox);

    if (titleTxt) {
      var topBadge = document.createElement('div');
      topBadge.style.cssText =
        'position:absolute;left:12px;top:10px;box-sizing:border-box;max-width:calc(100% - 24px);z-index:5;padding:5px 10px;border-radius:8px;background:rgba(15,23,42,0.82);border:1px solid rgba(148,163,184,0.28);color:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;font-size:11px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
      topBadge.textContent = titleTxt;
      stageBox.appendChild(topBadge);
    }

    // HUD pill showing live Kelvin, mood label & CRI
    var hud = document.createElement('div');
    hud.style.cssText =
      'position:absolute;left:12px;right:12px;bottom:10px;box-sizing:border-box;z-index:5;display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 11px;border-radius:10px;background:rgba(15,23,42,0.88);border:1px solid rgba(148,163,184,0.24);color:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;font-size:11.2px;font-weight:700;';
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
    var renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (THREE.ACESFilmicToneMapping !== undefined) {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.06;
    }
    renderer.domElement.style.cssText = 'width:100%;height:100%;display:block;border-radius:12px;';
    stageBox.appendChild(renderer.domElement);
    stageBox.appendChild(hud);

    var scene = new THREE.Scene();
    scene.background = new THREE.Color('#131926');
    var camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 40);

    // Room shell (Floor, Back wall, Left wall) with real shadow reception
    var floorMat = new THREE.MeshStandardMaterial({ color: 0xb68b60, roughness: 0.65, metalness: 0.05 });
    var floor = new THREE.Mesh(new THREE.BoxGeometry(6, 0.12, 4.8), floorMat);
    floor.position.set(0, -0.06, 0);
    floor.receiveShadow = true;
    scene.add(floor);

    var wallMat = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.88 });
    var backWall = new THREE.Mesh(new THREE.BoxGeometry(6, 3.2, 0.14), wallMat);
    backWall.position.set(0, 1.6, -2.4);
    backWall.receiveShadow = true;
    scene.add(backWall);

    var leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.2, 4.8), wallMat);
    leftWall.position.set(-3, 1.6, 0);
    leftWall.receiveShadow = true;
    scene.add(leftWall);

    // Architectural Sofa (base + back + 2 armrests) casting real soft shadows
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

    // Warm Oak Coffee Table + Rug
    var rug = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.02, 2.1), new THREE.MeshStandardMaterial({ color: 0xe6dfd3, roughness: 0.95 }));
    rug.position.set(0.2, 0.01, -0.4);
    rug.receiveShadow = true;
    scene.add(rug);
    var tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 0.7), new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.45 }));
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

    // Framed Artwork on back wall
    var frame = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.78, 0.05), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 }));
    frame.position.set(0.2, 1.85, -2.31);
    frame.castShadow = true;
    scene.add(frame);
    var canvasArt = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.64, 0.06), new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.7 }));
    canvasArt.position.set(0.2, 1.85, -2.30);
    scene.add(canvasArt);

    // Pendant Lamp Shade + Emissive Bulb
    var cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.9, 8), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
    cord.position.set(0.2, 2.75, -0.25);
    scene.add(cord);
    var shade = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.28, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35, metalness: 0.6, side: THREE.DoubleSide }));
    shade.position.set(0.2, 2.24, -0.25);
    scene.add(shade);
    var bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd28a });
    var bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 16), bulbMat);
    bulb.position.set(0.2, 2.12, -0.25);
    scene.add(bulb);

    // Dynamic Kelvin Shadow-Casting SpotLight + Soft Ambient fill (real architectural shadow depth!)
    var amb = new THREE.AmbientLight(0xffffff, 0.24);
    scene.add(amb);
    var mainLight = new THREE.PointLight(0xffcf87, 1.45, 14, 1.4);
    mainLight.position.set(0.2, 1.98, -0.25);
    mainLight.castShadow = true;
    mainLight.shadow.mapSize.width = 512;
    mainLight.shadow.mapSize.height = 512;
    mainLight.shadow.bias = -0.002;
    scene.add(mainLight);
    var fillLight = new THREE.DirectionalLight(0xe0f2fe, 0.42);
    fillLight.position.set(3.5, 4.2, 3.5);
    fillLight.castShadow = true;
    fillLight.shadow.mapSize.width = 512;
    fillLight.shadow.mapSize.height = 512;
    scene.add(fillLight);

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

    function setProgress(p) {
      syncSize();
      var cl = Math.max(0, Math.min(1, Number(p) || 0));
      var kelvin = Math.round(kStart + (kEnd - kStart) * cl);
      var rgb = kelvinToRgb(kelvin);
      var hex = rgbHex(rgb);
      var col = new THREE.Color(hex);
      mainLight.color.copy(col);
      bulbMat.color.copy(col);
      amb.color.copy(col).lerp(new THREE.Color('#ffffff'), 0.45);

      var yaw = 0.55 + (cl - 0.5) * 0.36;
      var distMul = w < h ? 1.18 : 1.0;
      camera.position.set(Math.sin(yaw) * 5.2 * distMul, 2.35 * distMul, Math.cos(yaw) * 4.8 * distMul);
      camera.lookAt(0.0, 0.95, -0.6);
      renderer.render(scene, camera);

      var mood = kelvin < 3300 ? 'Vàng ấm · Thư giãn' : kelvin < 4800 ? 'Trung tính · Bảo tàng' : 'Trắng ngày · Studio D65';
      hudLeft.textContent = 'Nhiệt độ màu: ' + kelvin + 'K · CRI ≥ ' + criVal;
      hudRight.textContent = mood;
      hudRight.style.background = hex;
      hudRight.style.color = computeHexLrvPct(hex) >= 34 ? '#0F172A' : '#FFFFFF';
    }
    setProgress(0.35);
    return { setProgress: setProgress, update: setProgress, kelvinToRgb: kelvinToRgb };
  }

  // ---- 3. Architectural Material Moodboard (LRV, Ratio & Roughness specs) ----
  function materialBoard(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    var isDark = detectDark(opts, host);
    var rawMats = (opts && Array.isArray(opts.materials) && opts.materials.length)
      ? opts.materials
      : [
          { name: 'Gỗ Sồi Tự Nhiên', type: 'wood', hex: '#C69C6D', lrv: 42, ratio: '40%', roughness: '0.55 (Mờ nhẹ)', usage: 'Sàn & Hệ tủ chính' },
          { name: 'Đá Terrazzo Kem', type: 'stone', hex: '#E8E2D5', lrv: 74, ratio: '30%', roughness: '0.30 (Bán bóng)', usage: 'Mặt bếp & Đảo bếp' },
          { name: 'Vải Linen Thô', type: 'fabric', hex: '#D6CFC2', lrv: 62, ratio: '20%', roughness: '0.92 (Mịn mờ)', usage: 'Sofa & Rèm cửa' },
          { name: 'Đồng Xước (Brass)', type: 'metal', hex: '#B8860B', lrv: 36, ratio: '10%', roughness: '0.28 (Ánh kim)', usage: 'Tay nắm & Đèn thả' },
        ];
    var mats = rawMats.slice(0, 4);
    var boardTitle = opts && opts.title ? safeTrunc(opts.title, 54) : '';

    host.innerHTML = '';
    var wrap = document.createElement('div');
    wrap.style.cssText =
      'display:flex;flex-direction:column;justify-content:center;gap:8px;width:100%;height:100%;padding:8px 10px;box-sizing:border-box;border-radius:12px;border:1px solid ' +
      (isDark ? 'rgba(148,163,184,0.22)' : '#CBD5E1') + ';background:' + (isDark ? '#0B1324' : '#FFFDF9') +
      ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;';

    if (boardTitle) {
      var hdr = document.createElement('div');
      hdr.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;padding:0 2px;';
      hdr.innerHTML =
        '<span style="font-size:12px;font-weight:800;color:' + (isDark ? '#F8FAFC' : '#0F172A') + ';overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + escHtml(boardTitle) + '</span>' +
        '<span style="font-size:10px;font-weight:800;color:' + (isDark ? '#38BDF8' : '#0369A1') + ';white-space:nowrap;">MATERIAL SPEC · LRV</span>';
      wrap.appendChild(hdr);
    }

    var grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;width:100%;flex:1;min-height:0;align-content:center;';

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

    var tiles = [];
    mats.forEach(function (m, idx) {
      var matName = safeTrunc(m.name || m.label || m.title || ('Vật liệu ' + (idx + 1)), 26);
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
      var ratioStr = ratioRaw !== '' && ratioRaw !== null && ratioRaw !== undefined
        ? (/%$/.test(String(ratioRaw).trim()) ? String(ratioRaw).trim() : (String(ratioRaw).trim() + '%'))
        : '';
      var badgeStr = ratioStr ? (ratioStr + ' · LRV ' + lrvVal + '%') : ('LRV ' + lrvVal + '%');

      var roughVal = m.roughness ? ('Nhám: ' + safeTrunc(m.roughness, 26)) : ('Nhám: ' + defaultRoughByType[inferredType]);
      var usageVal = safeTrunc(m.usage || m.role || m.note || m.desc || defaultUsageByType[inferredType], 26);
      var subLine = [roughVal, usageVal].filter(Boolean).join(' · ');

      var spanFull = mats.length === 3 && idx === 2;
      var tile = document.createElement('div');
      tile.style.cssText =
        'display:flex;flex-direction:' + (spanFull ? 'row' : 'column') + ';' +
        (spanFull ? 'grid-column:1 / -1;align-items:stretch;' : '') +
        'border-radius:10px;overflow:hidden;border:1.2px solid ' +
        (isDark ? 'rgba(148,163,184,0.24)' : '#CBD5E1') + ';background:' + (isDark ? '#111C33' : '#FFFFFF') + ';';

      var swatch = document.createElement('div');
      swatch.style.cssText = (spanFull ? 'width:38%;min-height:54px;' : 'height:54px;') + 'position:relative;flex-shrink:0;background:' + swatchHex + ';';
      // Procedural SVG texture overlay by material type
      var texSvg = makeEl('svg', { viewBox: '0 0 200 60', width: '100%', height: '100%', preserveAspectRatio: 'none', style: 'display:block;opacity:0.38;' });
      if (inferredType === 'wood') {
        for (var y = 6; y < 60; y += 9) texSvg.appendChild(makeEl('path', { d: 'M0,' + y + ' Q60,' + (y + 4) + ' 120,' + (y - 2) + ' T200,' + y, fill: 'none', stroke: '#451A03', 'stroke-width': '1.2' }));
      } else if (inferredType === 'stone') {
        [[25, 18, 5, '#475569'], [78, 36, 6, '#B45309'], [134, 20, 4, '#1E293B'], [168, 42, 5, '#64748B'], [52, 46, 3.5, '#0F172A']].forEach(function (c) {
          texSvg.appendChild(makeEl('circle', { cx: c[0], cy: c[1], r: c[2], fill: c[3] }));
        });
      } else if (inferredType === 'fabric') {
        for (var x = 0; x < 200; x += 8) texSvg.appendChild(makeEl('line', { x1: x, y1: 0, x2: x, y2: 60, stroke: '#1E293B', 'stroke-width': '0.6' }));
        for (var fy = 0; fy < 60; fy += 8) texSvg.appendChild(makeEl('line', { x1: 0, y1: fy, x2: 200, y2: fy, stroke: '#1E293B', 'stroke-width': '0.6' }));
      } else {
        for (var my = 4; my < 60; my += 4) texSvg.appendChild(makeEl('line', { x1: 0, y1: my, x2: 200, y2: my, stroke: '#FFFFFF', 'stroke-width': '0.9' }));
      }
      swatch.appendChild(texSvg);

      var info = document.createElement('div');
      info.style.cssText = 'padding:7px 10px;display:flex;flex-direction:column;justify-content:center;gap:3px;min-width:0;flex:1;';
      info.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;min-width:0;">' +
          '<span style="font-size:11.5px;font-weight:800;color:' + (isDark ? '#F8FAFC' : '#0F172A') + ';overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + escHtml(matName) + '</span>' +
          '<span style="font-size:9.8px;font-weight:800;padding:1.5px 6px;border-radius:6px;white-space:nowrap;flex-shrink:0;background:' + (isDark ? '#1E293B' : '#EFF6FF') + ';color:' + (isDark ? '#38BDF8' : '#0369A1') + ';">' + escHtml(badgeStr) + '</span>' +
        '</div>' +
        '<div style="font-size:10px;font-weight:600;color:' + (isDark ? '#94A3B8' : '#475569') + ';overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + escHtml(subLine) + '</div>';

      tile.appendChild(swatch);
      tile.appendChild(info);
      grid.appendChild(tile);
      tiles.push({ el: tile, idx: idx });
    });

    wrap.appendChild(grid);
    host.appendChild(wrap);

    function setProgress(p) {
      var cl = Math.max(0, Math.min(1, Number(p) || 0));
      tiles.forEach(function (t) {
        var v = Math.max(0.2, Math.min(1, (cl + 0.08 - t.idx * 0.1) / 0.35));
        t.el.style.opacity = v.toFixed(2);
        t.el.style.transform = 'translateY(' + ((1 - v) * 10).toFixed(1) + 'px)';
      });
    }
    setProgress(0.85);
    return { setProgress: setProgress, update: setProgress };
  }

  // ---- 4. Architectural Vertical Section Cut (Datums ±0.000, Solar Angle Rays & Stack Ventilation) ----
  function sectionCut(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    var isDark = detectDark(opts, host);
    var defaultFloorH = Number(opts && (opts.floorHeightM || opts.floorHeight)) || 3.6;
    var sunAngleDeg = Math.max(25, Math.min(82, Number(opts && opts.sunAngleDeg) || 68));
    var showVent = opts && opts.showVentilation !== undefined ? Boolean(opts.showVentilation) : true;
    var title = (opts && opts.title) || ('Mặt cắt Kiến trúc · Nắng ' + sunAngleDeg + '° & Thông gió Giếng trời');

    // Support opts.floors as Array([{ label, note, height }]) OR Number(2..5) OR inferred from title ("2 tầng")
    var floorSpecs = [];
    if (opts && Array.isArray(opts.floors) && opts.floors.length >= 1) {
      var rawArr = opts.floors.slice(0, 5);
      // Detect top-to-bottom ordering (e.g. ["Tầng trên / Tầng 2", "Tầng 1 / Trệt"]) and normalize to bottom-to-top (ground -> roof)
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
        parsedFloors = mTitleFloor ? Number(mTitleFloor[1]) : 2;
      }
      var nFloors = Math.max(1, Math.min(5, Math.round(parsedFloors)));
      for (var fi = 0; fi < nFloors; fi++) {
        floorSpecs.push({
          label: 'Tầng ' + (fi + 1),
          note: fi === 0 ? 'Khách · Bếp – Ăn' : (fi === nFloors - 1 ? 'Phòng ngủ · Đón sáng' : 'Không gian sinh hoạt'),
          h: defaultFloorH,
        });
      }
    }

    var floors = floorSpecs.length;
    var totalHeightM = 0;
    floorSpecs.forEach(function (fs) { totalHeightM += fs.h; });

    var bg = isDark ? '#0B1324' : '#FFFFFF';
    var panel = isDark ? '#111C33' : '#F8FAFC';
    var border = isDark ? 'rgba(148,163,184,0.24)' : '#CBD5E1';
    var ink = isDark ? '#F8FAFC' : '#0F172A';
    var muted = isDark ? '#94A3B8' : '#475569';

    var vbW = 540, vbH = 310;
    host.innerHTML = '';
    var svg = makeEl('svg', {
      viewBox: '0 0 ' + vbW + ' ' + vbH, width: '100%', height: '100%', preserveAspectRatio: 'xMidYMid meet',
      style: 'display:block;border-radius:12px;background:' + bg + ';border:1px solid ' + border + ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });

    svg.appendChild(makeEl('text', { x: 16, y: 22, fill: ink, 'font-size': '11.2', 'font-weight': '800' }, safeTrunc(title, 38)));
    svg.appendChild(makeEl('text', { x: vbW - 16, y: 22, 'text-anchor': 'end', fill: '#D97706', 'font-size': '10', 'font-weight': '800' },
      floors + ' tầng · H = +' + totalHeightM.toFixed(1) + 'm'));

    // Ground line ±0.000
    var groundY = 258;
    var bldgX = 96, bldgW = 248;
    var totalPxH = 172;
    var roofY = groundY - totalPxH;

    // Sky / exterior backdrop & soil cut
    svg.appendChild(makeEl('rect', { x: 16, y: 36, width: 356, height: groundY - 36, rx: 8, fill: isDark ? '#0F1D36' : '#F0F9FF' }));
    svg.appendChild(makeEl('rect', { x: 16, y: groundY, width: 356, height: 34, rx: 4, fill: isDark ? '#3F2D1D' : '#E7D8C3', stroke: isDark ? '#785A3A' : '#B49A78', 'stroke-width': '1' }));
    svg.appendChild(makeEl('line', { x1: 16, y1: groundY, x2: 372, y2: groundY, stroke: ink, 'stroke-width': '2' }));

    // Building shell + slabs + central skylight atrium (Giếng trời)
    var atrX = bldgX + bldgW * 0.44, atrW = 42;
    svg.appendChild(makeEl('rect', { x: bldgX, y: roofY, width: bldgW, height: groundY - roofY, fill: isDark ? '#1E293B' : '#FFFFFF', stroke: ink, 'stroke-width': '2.4' }));
    // Roof overhang shading eave (Mái vươn che nắng)
    svg.appendChild(makeEl('rect', { x: bldgX - 24, y: roofY - 8, width: bldgW + 48, height: 10, rx: 2, fill: '#334155' }));
    // Skylight glass dome over atrium (label placed cleanly at y = roofY - 26 above exhaust arrow tips!)
    svg.appendChild(makeEl('rect', { x: atrX - 4, y: roofY - 16, width: atrW + 8, height: 10, rx: 3, fill: 'rgba(56,189,248,0.4)', stroke: '#0284C7', 'stroke-width': '1.6' }));
    svg.appendChild(makeEl('text', { x: atrX + atrW / 2, y: roofY - 26, 'text-anchor': 'middle', fill: isDark ? '#38BDF8' : '#0284C7', 'font-size': '8.2', 'font-weight': '800' }, 'GIẾNG TRỜI'));

    // Atrium vertical light shaft tint (drawn behind room labels & slabs)
    svg.appendChild(makeEl('rect', { x: atrX, y: roofY + 2, width: atrW, height: groundY - roofY - 4, fill: 'rgba(250,204,21,0.14)' }));

    // Floor slabs (cut open through the atrium!), Datum markers (±0.000, +3.60...) & Per-Floor Labels
    var accM = 0;
    var curY = groundY;
    for (var f = 0; f <= floors; f++) {
      var fy = Math.round(curY);
      if (f > 0 && f < floors) {
        svg.appendChild(makeEl('rect', { x: bldgX, y: fy - 3, width: atrX - bldgX, height: 6, fill: '#475569' }));
        svg.appendChild(makeEl('rect', { x: atrX + atrW, y: fy - 3, width: bldgX + bldgW - (atrX + atrW), height: 6, fill: '#475569' }));
      }
      var lbl = f === 0 ? '±0.000' : '+' + accM.toFixed(2);
      svg.appendChild(makeEl('line', { x1: 60, y1: fy, x2: bldgX - 4, y2: fy, stroke: muted, 'stroke-width': '0.9', 'stroke-dasharray': '3 2' }));
      svg.appendChild(makeEl('polygon', { points: '54,' + fy + ' 60,' + (fy - 5) + ' 66,' + fy, fill: ink }));
      svg.appendChild(makeEl('text', { x: 50, y: f === 0 ? (fy - 4) : (fy + 3), 'text-anchor': 'end', fill: ink, 'font-size': '8.2', 'font-weight': '800' }, lbl));

      if (f < floors) {
        var fSpec = floorSpecs[f];
        var segPx = (fSpec.h / Math.max(0.1, totalHeightM)) * totalPxH;
        var midY = curY - segPx * 0.5;
        var parenMatch = fSpec.label.match(/\(([^)]+)\)/);
        var strippedLbl = fSpec.label.replace(/\s*\([^)]*\)/g, '').trim();
        var rawParts = strippedLbl.split(/[:·—–-]/);
        var leftRoomTxt = (rawParts[0] || ('Tầng ' + (f + 1))).trim().slice(0, 18);
        var rightSource = (rawParts[1] || (parenMatch && parenMatch[1]) || fSpec.note || '').trim();
        var rightRoomTxt = rightSource.length > 18 ? rightSource.split(/\s*[&,·]\s*/)[0].slice(0, 18) : rightSource;
        svg.appendChild(makeEl('text', {
          x: (bldgX + (atrX - bldgX) * 0.5).toFixed(1),
          y: (midY + 3).toFixed(1),
          'text-anchor': 'middle',
          fill: ink,
          'font-size': '8.4',
          'font-weight': '800',
          opacity: '0.88',
        }, leftRoomTxt));
        if (rightRoomTxt) {
          svg.appendChild(makeEl('text', {
            x: (atrX + atrW + (bldgX + bldgW - (atrX + atrW)) * 0.5).toFixed(1),
            y: (midY + 3).toFixed(1),
            'text-anchor': 'middle',
            fill: muted,
            'font-size': '7.8',
            'font-weight': '700',
          }, rightRoomTxt));
        }
        accM += fSpec.h;
        curY -= segPx;
      }
    }

    // Solar rays at sunAngleDeg from top-left terminating cleanly on roof eave & skylight dome (never slicing room labels!)
    var sunG = makeEl('g', { opacity: '1' });
    var sunX = 42, sunY = 52;
    sunG.appendChild(makeEl('circle', { cx: sunX, cy: sunY, r: '10.5', fill: '#F59E0B' }));
    var rad = (sunAngleDeg * Math.PI) / 180;
    var tanA = Math.max(0.55, Math.tan(rad));
    var roofStopY = roofY - 10;
    [bldgX - 6, bldgX + 42, atrX + atrW * 0.5].forEach(function (targetX, rIdx) {
      var targetY = rIdx === 2 ? (roofY - 17) : roofStopY;
      var dyRay = Math.max(14, targetY - (sunY + 6));
      var sx0 = Math.max(sunX + 12, targetX - dyRay / tanA);
      sunG.appendChild(makeEl('line', {
        x1: sx0.toFixed(1), y1: (sunY + 6).toFixed(1),
        x2: targetX.toFixed(1), y2: targetY.toFixed(1),
        stroke: '#F59E0B', 'stroke-width': '1.8', 'stroke-dasharray': '5 3',
      }));
    });
    sunG.appendChild(makeEl('text', { x: sunX + 16, y: sunY - 2, fill: isDark ? '#FBBF24' : '#D97706', 'font-size': '8.6', 'font-weight': '800' }, 'Góc nắng α = ' + sunAngleDeg + '°'));
    svg.appendChild(sunG);

    // Stack-effect natural ventilation routed along ground-floor sill into central open atrium shaft (zero room-label collision!)
    var ventG = makeEl('g', { opacity: showVent ? '1' : '0' });
    var sillY = groundY - 9;
    var leftShaftX = (atrX + 12).toFixed(1);
    var rightShaftX = (atrX + atrW - 12).toFixed(1);
    var exhaustTopY = (roofY - 18).toFixed(1);
    var ventPath1 = makeEl('path', {
      d: 'M ' + (bldgX - 18) + ' ' + sillY + ' L ' + (atrX - 2).toFixed(1) + ' ' + sillY + ' Q ' + leftShaftX + ' ' + sillY + ' ' + leftShaftX + ' ' + (sillY - 14) + ' L ' + leftShaftX + ' ' + exhaustTopY,
      fill: 'none', stroke: '#0284C7', 'stroke-width': '2.3', 'stroke-linecap': 'round', 'stroke-dasharray': '7 4',
    });
    var ventPath2 = makeEl('path', {
      d: 'M ' + (bldgX + bldgW + 16) + ' ' + sillY + ' L ' + (atrX + atrW + 2).toFixed(1) + ' ' + sillY + ' Q ' + rightShaftX + ' ' + sillY + ' ' + rightShaftX + ' ' + (sillY - 14) + ' L ' + rightShaftX + ' ' + exhaustTopY,
      fill: 'none', stroke: '#EF4444', 'stroke-width': '2.2', 'stroke-linecap': 'round', 'stroke-dasharray': '7 4',
    });
    ventG.appendChild(ventPath1);
    ventG.appendChild(ventPath2);
    svg.appendChild(ventG);

    // Right Bioclimatic Engineering Analysis Panel (x: 384..524)
    svg.appendChild(makeEl('rect', { x: 384, y: 36, width: 140, height: 256, rx: 10, fill: panel, stroke: border, 'stroke-width': '1' }));
    svg.appendChild(makeEl('text', { x: 394, y: 56, fill: '#0284C7', 'font-size': '9.4', 'font-weight': '800' }, 'VI KHÍ HẬU KIẾN TRÚC'));
    var notes = [
      ['Quy mô & Cốt cao độ', floors + ' tầng (0.00 → +' + totalHeightM.toFixed(1) + 'm)', '', ink],
      ['Góc cao mặt trời', sunAngleDeg >= 60 ? (sunAngleDeg + '° · Chiếu cao') : (sunAngleDeg + '° · Chiếu xiên'), 'Giếng trời đưa sáng vào lõi', '#D97706'],
      ['Đối lưu ống khói', 'Gió tươi vào tầng dưới', 'Khí nóng thoát đỉnh mái', '#0284C7'],
      ['Vi khí hậu tự nhiên', 'Giảm bức bí & ẩm thấp', 'Tiết kiệm điện chiếu sáng', '#059669'],
    ];
    notes.forEach(function (nt, idx) {
      var ny = 80 + idx * 50;
      svg.appendChild(makeEl('text', { x: 394, y: ny, fill: muted, 'font-size': '8.4', 'font-weight': '800' }, nt[0]));
      svg.appendChild(makeEl('text', { x: 394, y: ny + 14, fill: nt[3], 'font-size': '8.8', 'font-weight': '700' }, nt[1]));
      if (nt[2]) {
        svg.appendChild(makeEl('text', { x: 394, y: ny + 26, fill: nt[3], 'font-size': '8.3', 'font-weight': '600' }, nt[2]));
      }
    });

    host.appendChild(svg);

    function setProgressS(p) {
      var cl = Math.max(0, Math.min(1, Number(p) || 0));
      sunG.setAttribute('opacity', Math.max(0.25, Math.min(1, (cl + 0.15) / 0.45)).toFixed(2));
      if (showVent) {
        ventG.setAttribute('opacity', Math.max(0.25, Math.min(1, (cl - 0.15) / 0.45)).toFixed(2));
        var dash = (-cl * 44).toFixed(1);
        ventPath1.setAttribute('stroke-dashoffset', dash);
        ventPath2.setAttribute('stroke-dashoffset', dash);
      }
    }
    setProgressS(0.9);
    return { setProgress: setProgressS, update: setProgressS };
  }

  // ---- 5. Architectural Parcel Footprint, Building Density & Setback Blueprint (5m x 15m, 75m², etc.) ----
  function lotSetback(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    var isDark = detectDark(opts, host);
    var o = opts || {};
    var builtPct = Math.max(20, Math.min(100, Number(o.maxDensityPct || o.builtPct || o.densityPct) || 80));
    var openPct = Math.max(0, Math.round((100 - builtPct) * 10) / 10);
    var lotW = Number(o.lotW || o.lotWidth || o.widthM) || 0;
    var lotL = Number(o.lotL || o.lotLength || o.lengthM) || 0;
    var areaTotal = Number(o.areaTotal || o.areaM2) || 0;

    if (!lotW || !lotL) {
      var dimMatch = String(o.title || '').match(/(\d+(?:[.,]\d+)?)\s*m?\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*m/i);
      if (dimMatch) {
        lotW = parseFloat(dimMatch[1].replace(',', '.'));
        lotL = parseFloat(dimMatch[2].replace(',', '.'));
      }
    }
    if (!lotW || !lotL) {
      if (areaTotal > 0) {
        if (Math.abs(areaTotal - 75) < 1) { lotW = 5; lotL = 15; }
        else if (Math.abs(areaTotal - 80) < 1) { lotW = 5; lotL = 16; }
        else if (Math.abs(areaTotal - 100) < 1) { lotW = 5; lotL = 20; }
        else {
          lotW = Math.max(4, Math.round(Math.sqrt(areaTotal / 3) * 10) / 10);
          lotL = Math.round((areaTotal / lotW) * 10) / 10;
        }
      } else {
        lotW = 5;
        lotL = 15;
      }
    }
    if (!areaTotal) areaTotal = Math.round(lotW * lotL * 10) / 10;
    var builtM2 = Math.round(areaTotal * builtPct) / 100;
    var openM2 = Math.max(0, Math.round((areaTotal - builtM2) * 10) / 10);

    var title = o.title || ('Sơ đồ Mật độ Xây dựng & Khoảng lùi Lô đất (' + lotW + 'm × ' + lotL + 'm = ' + areaTotal + 'm²)');
    var builtLabel = (o.labels && o.labels.built) || ('Khối xây dựng (' + builtM2 + 'm² · ' + builtPct + '%)');
    var openLabel = (o.labels && o.labels.open) || ('Khoảng lùi & Sân thoáng (' + openM2 + 'm² · ' + openPct + '%)');

    var bg = isDark ? '#0B1324' : '#FFFFFF';
    var panel = isDark ? '#111C33' : '#F8FAFC';
    var border = isDark ? 'rgba(148,163,184,0.24)' : '#CBD5E1';
    var ink = isDark ? '#F8FAFC' : '#0F172A';
    var muted = isDark ? '#94A3B8' : '#475569';

    var vbW = 540, vbH = 310;
    host.innerHTML = '';
    var svg = makeEl('svg', {
      viewBox: '0 0 ' + vbW + ' ' + vbH, width: '100%', height: '100%', preserveAspectRatio: 'xMidYMid meet',
      style: 'display:block;border-radius:12px;background:' + bg + ';border:1px solid ' + border + ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });

    svg.appendChild(makeEl('text', { x: 16, y: 22, fill: ink, 'font-size': '11', 'font-weight': '800' }, safeTrunc(title, 38)));
    svg.appendChild(makeEl('text', { x: vbW - 16, y: 22, 'text-anchor': 'end', fill: '#0284C7', 'font-size': '10', 'font-weight': '800' },
      'Lô ' + areaTotal + 'm² · Xây ' + builtPct + '% · Thoáng ' + openPct + '%'));

    // Left Street Roadway (x: 16..50) with split dashed lane markers above & below label so line NEVER crosses text!
    svg.appendChild(makeEl('rect', { x: 16, y: 46, width: 34, height: 226, rx: 6, fill: isDark ? '#1E293B' : '#E2E8F0' }));
    svg.appendChild(makeEl('line', { x1: 33, y1: 54, x2: 33, y2: 92, stroke: isDark ? '#64748B' : '#94A3B8', 'stroke-width': '1.6', 'stroke-dasharray': '6 4' }));
    svg.appendChild(makeEl('line', { x1: 33, y1: 226, x2: 33, y2: 264, stroke: isDark ? '#64748B' : '#94A3B8', 'stroke-width': '1.6', 'stroke-dasharray': '6 4' }));
    svg.appendChild(makeEl('text', {
      x: 36, y: 159, 'text-anchor': 'middle', fill: muted, 'font-size': '8.2', 'font-weight': '800',
      transform: 'rotate(-90 36 159)',
    }, 'MẶT TIỀN · LỘ GIỚI'));

    var px = 68, py = 74, pw = 282, ph = 148;
    // Red boundary setback line (Chỉ giới / Ranh lô đất)
    svg.appendChild(makeEl('rect', {
      x: px, y: py, width: pw, height: ph, rx: 4,
      fill: isDark ? '#0F2922' : '#ECFDF5',
      stroke: '#059669', 'stroke-width': '2', 'stroke-dasharray': '6 3',
    }));

    // Split open setback into Front Setback (60% of openPct) & Rear Setback (40% of openPct)
    var frontFrac = openPct > 0 ? (openPct / 100) * 0.62 : 0;
    var rearFrac = openPct > 0 ? (openPct / 100) * 0.38 : 0;
    var frontW = Math.round(pw * frontFrac);
    var rearW = Math.round(pw * rearFrac);
    var builtW = Math.max(60, pw - frontW - rearW);

    // Front Yard Setback (auto-rotates vertically when frontW < 48px so text never spills across parcel border or wall!)
    var yardInk = isDark ? '#34D399' : '#047857';
    if (frontW >= 48) {
      svg.appendChild(makeEl('text', {
        x: (px + frontW / 2).toFixed(1), y: py + ph / 2 - 4, 'text-anchor': 'middle',
        fill: yardInk, 'font-size': '8.4', 'font-weight': '800',
      }, 'SÂN TRƯỚC'));
      svg.appendChild(makeEl('text', {
        x: (px + frontW / 2).toFixed(1), y: py + ph / 2 + 9, 'text-anchor': 'middle',
        fill: yardInk, 'font-size': '8', 'font-weight': '700',
      }, (lotL * frontFrac).toFixed(1) + 'm'));
    } else if (frontW >= 14) {
      var fcx = (px + frontW / 2).toFixed(1);
      var fcy = (py + ph / 2).toFixed(1);
      svg.appendChild(makeEl('text', {
        x: fcx, y: fcy, 'text-anchor': 'middle',
        fill: yardInk, 'font-size': '7.8', 'font-weight': '800',
        transform: 'rotate(-90 ' + fcx + ' ' + fcy + ')',
      }, 'SÂN TRƯỚC · ' + (lotL * frontFrac).toFixed(1) + 'm'));
    }

    // Main Built Footprint Block
    var builtG = makeEl('g', { opacity: '1' });
    var bx = px + frontW;
    builtG.appendChild(makeEl('rect', {
      x: bx, y: py + 4, width: builtW, height: ph - 8, rx: 4,
      fill: isDark ? '#1E3A8A' : '#DBEAFE',
      stroke: '#2563EB', 'stroke-width': '2.4',
    }));
    // Subtle diagonal architectural hatch inside built footprint
    builtG.appendChild(makeEl('line', { x1: bx + 8, y1: py + ph - 12, x2: bx + 30, y2: py + 12, stroke: 'rgba(37,99,235,0.22)', 'stroke-width': '2' }));
    builtG.appendChild(makeEl('line', { x1: bx + 22, y1: py + ph - 12, x2: bx + 44, y2: py + 12, stroke: 'rgba(37,99,235,0.22)', 'stroke-width': '2' }));

    // Central mini skylight cue if openPct >= 12
    var skySize = 26;
    builtG.appendChild(makeEl('rect', {
      x: bx + builtW * 0.52 - skySize / 2, y: py + ph / 2 - 36, width: skySize, height: 22, rx: 3,
      fill: isDark ? '#064E3B' : '#D1FAE5', stroke: '#10B981', 'stroke-width': '1.4',
    }));
    builtG.appendChild(makeEl('text', {
      x: bx + builtW * 0.52, y: py + ph / 2 - 22, 'text-anchor': 'middle',
      fill: '#059669', 'font-size': '6.8', 'font-weight': '800',
    }, 'THOÁNG'));

    builtG.appendChild(makeEl('text', {
      x: bx + builtW / 2, y: py + ph / 2 + 8, 'text-anchor': 'middle',
      fill: isDark ? '#EFF6FF' : '#1E3A8A', 'font-size': '10.5', 'font-weight': '900',
    }, 'KHỐI XÂY DỰNG (' + builtPct + '%)'));
    builtG.appendChild(makeEl('text', {
      x: bx + builtW / 2, y: py + ph / 2 + 23, 'text-anchor': 'middle',
      fill: isDark ? '#93C5FD' : '#1D4ED8', 'font-size': '9.2', 'font-weight': '800',
    }, builtM2 + ' m² / ' + areaTotal + ' m²'));
    svg.appendChild(builtG);

    // Rear Ventilation Setback (auto-rotates vertically when rearW < 46px so text never collides with wall or dimension line!)
    if (rearW >= 46) {
      var rx0 = bx + builtW;
      svg.appendChild(makeEl('text', {
        x: (rx0 + rearW / 2).toFixed(1), y: py + ph / 2 - 3, 'text-anchor': 'middle',
        fill: yardInk, 'font-size': '8', 'font-weight': '800',
      }, 'SÂN SAU'));
      svg.appendChild(makeEl('text', {
        x: (rx0 + rearW / 2).toFixed(1), y: py + ph / 2 + 9, 'text-anchor': 'middle',
        fill: yardInk, 'font-size': '7.6', 'font-weight': '700',
      }, (lotL * rearFrac).toFixed(1) + 'm'));
    } else if (rearW >= 13) {
      var rx1 = bx + builtW;
      var rcx = (rx1 + rearW / 2).toFixed(1);
      var rcy = (py + ph / 2).toFixed(1);
      svg.appendChild(makeEl('text', {
        x: rcx, y: rcy, 'text-anchor': 'middle',
        fill: yardInk, 'font-size': '7.6', 'font-weight': '800',
        transform: 'rotate(-90 ' + rcx + ' ' + rcy + ')',
      }, 'SÂN SAU · ' + (lotL * rearFrac).toFixed(1) + 'm'));
    }

    // CAD Dimension Lines (Length lotL on top, Width lotW on right of parcel)
    svg.appendChild(makeEl('line', { x1: px, y1: py - 14, x2: px + pw, y2: py - 14, stroke: muted, 'stroke-width': '1.1' }));
    svg.appendChild(makeEl('line', { x1: px, y1: py - 19, x2: px, y2: py - 9, stroke: muted, 'stroke-width': '1.2' }));
    svg.appendChild(makeEl('line', { x1: px + pw, y1: py - 19, x2: px + pw, y2: py - 9, stroke: muted, 'stroke-width': '1.2' }));
    svg.appendChild(makeEl('text', { x: px + pw / 2, y: py - 19, 'text-anchor': 'middle', fill: ink, 'font-size': '9.4', 'font-weight': '800' }, 'Chiều sâu L = ' + lotL + ' m'));

    svg.appendChild(makeEl('line', { x1: px + pw + 11, y1: py, x2: px + pw + 11, y2: py + ph, stroke: muted, 'stroke-width': '1.1' }));
    svg.appendChild(makeEl('text', {
      x: px + pw + 22, y: py + ph / 2, 'text-anchor': 'middle', fill: ink, 'font-size': '9.2', 'font-weight': '800',
      transform: 'rotate(90 ' + (px + pw + 22) + ' ' + (py + ph / 2) + ')',
    }, 'Rộng ' + lotW + ' m'));

    // Cross-ventilation & daylight flow arrow underneath parcel
    var flowLine = makeEl('path', {
      d: 'M ' + (px - 6) + ' ' + (py + ph + 24) + ' L ' + (px + pw - 6) + ' ' + (py + ph + 24),
      fill: 'none', stroke: '#10B981', 'stroke-width': '2.4', 'stroke-dasharray': '7 4',
    });
    svg.appendChild(flowLine);
    svg.appendChild(makeEl('polygon', {
      points: (px + pw - 6) + ',' + (py + ph + 20) + ' ' + (px + pw + 4) + ',' + (py + ph + 24) + ' ' + (px + pw - 6) + ',' + (py + ph + 28),
      fill: '#10B981',
    }));
    svg.appendChild(makeEl('text', {
      x: px + pw / 2, y: py + ph + 40, 'text-anchor': 'middle', fill: '#059669', 'font-size': '8.8', 'font-weight': '800',
    }, 'Luồng gió xuyên phòng & lấy sáng tự nhiên 2 đầu'));

    // Right Architectural Metric Breakdown Card (x: 382..526)
    svg.appendChild(makeEl('rect', { x: 382, y: 42, width: 144, height: 244, rx: 10, fill: panel, stroke: border, 'stroke-width': '1' }));
    svg.appendChild(makeEl('text', { x: 392, y: 62, fill: '#0284C7', 'font-size': '9.4', 'font-weight': '800' }, 'CHỈ TIÊU SỬ DỤNG ĐẤT'));

    var kpis = [
      ['Tổng diện tích lô đất', areaTotal + ' m² (' + lotW + 'm × ' + lotL + 'm)', ink],
      ['Phần xây dựng (' + builtPct + '%)', builtM2 + ' m² sàn trệt', '#2563EB'],
      ['Phần chừa thoáng (' + openPct + '%)', openM2 + ' m² sân & lùi', '#059669'],
    ];
    kpis.forEach(function (kp, idx) {
      var ky = 84 + idx * 46;
      svg.appendChild(makeEl('text', { x: 392, y: ky, fill: muted, 'font-size': '8.2', 'font-weight': '700' }, kp[0]));
      svg.appendChild(makeEl('text', { x: 392, y: ky + 15, fill: kp[2], 'font-size': '10.2', 'font-weight': '900' }, kp[1]));
    });

    // Stacked horizontal density bar inside right panel
    var barX = 392, barY = 224, barW = 124;
    var barBuiltW = Math.round((barW * builtPct) / 100);
    svg.appendChild(makeEl('rect', { x: barX, y: barY, width: barW, height: 12, rx: 6, fill: isDark ? '#064E3B' : '#A7F3D0' }));
    var barFill = makeEl('rect', { x: barX, y: barY, width: barBuiltW, height: 12, rx: 6, fill: '#2563EB' });
    svg.appendChild(barFill);
    function safeBarTrunc(s, m) {
      var str = String(s || '').trim();
      if (str.length <= m) return str;
      var ct = str.slice(0, m - 1);
      var op = ct.lastIndexOf('('), cp = ct.lastIndexOf(')');
      if (op > cp && op > 4) return ct.slice(0, op).trim();
      var sp = ct.lastIndexOf(' ');
      return (sp > Math.floor(m * 0.55) ? ct.slice(0, sp) : ct).trim() + '…';
    }
    svg.appendChild(makeEl('text', { x: barX, y: barY + 28, fill: muted, 'font-size': '7.9', 'font-weight': '700' }, safeBarTrunc(builtLabel, 28)));
    svg.appendChild(makeEl('text', { x: barX, y: barY + 41, fill: '#059669', 'font-size': '7.9', 'font-weight': '700' }, safeBarTrunc(openLabel, 28)));

    host.appendChild(svg);

    function setProgressL(p) {
      var cl = Math.max(0, Math.min(1, Number(p) || 0));
      var rev = Math.max(0.25, Math.min(1, cl / 0.45));
      builtG.setAttribute('opacity', rev.toFixed(2));
      barFill.setAttribute('width', String(Math.round(barBuiltW * rev)));
      flowLine.setAttribute('stroke-dashoffset', (-cl * 36).toFixed(1));
    }
    setProgressL(0.9);
    return { setProgress: setProgressL, update: setProgressL };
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

    var bg = isDark ? '#0B1324' : '#FFFDF9';
    var border = isDark ? 'rgba(148,163,184,0.24)' : '#CBD5E1';
    var ink = isDark ? '#F8FAFC' : '#0F172A';
    var muted = isDark ? '#94A3B8' : '#475569';
    var wallCol = isDark ? '#E2E8F0' : '#1E293B';

    var vbW = 540, vbH = 300;
    host.innerHTML = '';
    var svg = makeEl('svg', {
      viewBox: '0 0 ' + vbW + ' ' + vbH, width: '100%', height: '100%', preserveAspectRatio: 'xMidYMid meet',
      style: 'display:block;border-radius:12px;background:' + bg + ';border:1px solid ' + border + ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });

    svg.appendChild(makeEl('text', { x: 18, y: 23, fill: ink, 'font-size': '11.2', 'font-weight': '800' }, safeTrunc(title, 42)));
    svg.appendChild(makeEl('text', { x: vbW - 18, y: 23, 'text-anchor': 'end', fill: isDark ? '#38BDF8' : '#0284C7', 'font-size': '9.8', 'font-weight': '800' }, 'MẶT BẰNG KIẾN TRÚC 1:100'));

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
        // Stair steps below atrium
        for (var st = 0; st < 5; st++) {
          var stX = sx0 + (sw0 / 5) * st;
          g.appendChild(makeEl('rect', { x: stX.toFixed(1), y: py + ph - 40, width: (sw0 / 5 - 1).toFixed(1), height: 26, fill: 'none', stroke: muted, 'stroke-width': '1' }));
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

    // Continuous Circulation & Cross-Ventilation Spine across Bottom Hallway
    var spineY = py + ph * 0.78;
    var spine = makeEl('line', {
      x1: px + 10, y1: spineY, x2: px + pw - 14, y2: spineY,
      stroke: '#0284C7', 'stroke-width': '2.4', 'stroke-dasharray': '8 4',
    });
    svg.appendChild(spine);
    svg.appendChild(makeEl('polygon', {
      points: (px + pw - 14) + ',' + (spineY - 4.5) + ' ' + (px + pw - 4) + ',' + spineY + ' ' + (px + pw - 14) + ',' + (spineY + 4.5),
      fill: '#0284C7',
    }));

    // Legend bar below floor plan (fits comfortably inside 540px viewBox with >45px side margin)
    svg.appendChild(makeEl('text', {
      x: vbW / 2, y: py + ph + 32, 'text-anchor': 'middle', fill: isDark ? '#38BDF8' : '#0284C7', 'font-size': '9.1', 'font-weight': '800',
    }, isSecondFloor
      ? '● Tách khối riêng tư qua Giếng trời giữa — mọi phòng ngủ đều đón gió & sáng'
      : '● Trục giao thông & thông gió xuyên suốt: Sân trước → Khách → Giếng trời → Bếp'));

    host.appendChild(svg);

    function setProgressZ(p) {
      var cl = Math.max(0, Math.min(1, Number(p) || 0));
      zoneEls.forEach(function (z) {
        var v = Math.max(0.25, Math.min(1, (cl + 0.12 - z.idx * 0.08) / 0.28));
        z.el.setAttribute('opacity', v.toFixed(2));
      });
      spine.setAttribute('stroke-dashoffset', (-cl * 42).toFixed(1));
    }
    setProgressZ(0.9);
    return { setProgress: setProgressZ, update: setProgressZ };
  }

  // ---- 7. Double-Glazed Low-E & Façade Solar-Thermal Optics Cutaway ----
  function glazingOptics(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    var isDark = detectDark(opts, host);
    var o = opts || {};
    var title = safeTrunc(o.title || 'Cơ chế Quang – Nhiệt Kính Hộp Low-E 2 Lớp Cách Nhiệt', 56);
    var visiblePct = Number(o.visiblePct !== undefined ? o.visiblePct : (o.vltPct !== undefined ? o.vltPct : o.lightPct)) || 75;
    var uvBlockPct = Number(o.uvBlockPct !== undefined ? o.uvBlockPct : o.uvPct) || 99;
    var irReflectPct = Number(o.irReflectPct !== undefined ? o.irReflectPct : (o.irPct !== undefined ? o.irPct : o.shgcBlockPct)) || 85;

    var bg = isDark ? '#0B1324' : '#FFFFFF';
    var border = isDark ? 'rgba(148,163,184,0.24)' : '#CBD5E1';
    var ink = isDark ? '#F8FAFC' : '#0F172A';
    var muted = isDark ? '#94A3B8' : '#475569';

    var vbW = 540, vbH = 300;
    host.innerHTML = '';
    var svg = makeEl('svg', {
      viewBox: '0 0 ' + vbW + ' ' + vbH, width: '100%', height: '100%', preserveAspectRatio: 'xMidYMid meet',
      style: 'display:block;border-radius:12px;background:' + bg + ';border:1px solid ' + border + ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });

    svg.appendChild(makeEl('text', { x: 18, y: 23, fill: ink, 'font-size': '11.2', 'font-weight': '800' }, title));

    // Outdoor Warm Zone (Left) & Indoor Cool Zone (Right)
    svg.appendChild(makeEl('rect', { x: 18, y: 40, width: 212, height: 232, rx: 10, fill: isDark ? 'rgba(245,158,11,0.10)' : '#FFFBEB' }));
    svg.appendChild(makeEl('rect', { x: 298, y: 40, width: 224, height: 232, rx: 10, fill: isDark ? 'rgba(16,185,129,0.10)' : '#ECFDF5' }));

    svg.appendChild(makeEl('text', { x: 30, y: 60, fill: '#D97706', 'font-size': '9.6', 'font-weight': '900' }, '☀ MÔI TRƯỜNG NGOÀI TRỜI'));
    svg.appendChild(makeEl('text', { x: 30, y: 74, fill: muted, 'font-size': '8.4', 'font-weight': '700' }, 'Bức xạ mặt trời & nhiệt độ cao'));

    svg.appendChild(makeEl('text', { x: 510, y: 60, 'text-anchor': 'end', fill: '#059669', 'font-size': '9.6', 'font-weight': '900' }, 'KHÔNG GIAN TRONG NHÀ ❄'));
    svg.appendChild(makeEl('text', { x: 510, y: 74, 'text-anchor': 'end', fill: muted, 'font-size': '8.4', 'font-weight': '700' }, 'Sáng tự nhiên · Giữ mát ổn định'));

    // Central Double-Glazed Low-E Assembly (x: 238..290)
    // Top & Bottom Aluminum Thermal-Break Frame Caps
    svg.appendChild(makeEl('rect', { x: 232, y: 44, width: 64, height: 14, rx: 3, fill: '#475569' }));
    svg.appendChild(makeEl('rect', { x: 232, y: 254, width: 64, height: 14, rx: 3, fill: '#475569' }));
    // Outer Glass Pane
    svg.appendChild(makeEl('rect', { x: 238, y: 58, width: 13, height: 196, fill: 'rgba(56,189,248,0.34)', stroke: '#0284C7', 'stroke-width': '1.5' }));
    // Silver Low-E Micro-Coating Layer on inner face of outer glass!
    svg.appendChild(makeEl('line', { x1: 252, y1: 58, x2: 252, y2: 254, stroke: '#F59E0B', 'stroke-width': '3.2', 'stroke-dasharray': '5 2' }));
    // Argon Gas Cavity
    svg.appendChild(makeEl('rect', { x: 253, y: 58, width: 22, height: 196, fill: isDark ? 'rgba(148,163,184,0.12)' : 'rgba(226,232,240,0.65)' }));
    svg.appendChild(makeEl('text', {
      x: 264, y: 156, 'text-anchor': 'middle', fill: muted, 'font-size': '7.6', 'font-weight': '800',
      transform: 'rotate(-90 264 156)',
    }, 'KHOẢNG KHÍ ARGON CÁCH NHIỆT'));
    // Inner Glass Pane
    svg.appendChild(makeEl('rect', { x: 275, y: 58, width: 13, height: 196, fill: 'rgba(56,189,248,0.28)', stroke: '#0284C7', 'stroke-width': '1.5' }));
    svg.appendChild(makeEl('text', { x: 264, y: 284, 'text-anchor': 'middle', fill: '#D97706', 'font-size': '8.6', 'font-weight': '800' }, 'Màng phủ Bạc Low-E + Khí trơ Argon'));

    // 1) Visible Daylight Ray (Passes straight through into indoor room!)
    var visRay = makeEl('path', {
      d: 'M 42 108 L 468 108',
      fill: 'none', stroke: '#10B981', 'stroke-width': '3.2', 'stroke-dasharray': '9 4',
    });
    svg.appendChild(visRay);
    svg.appendChild(makeEl('polygon', { points: '466,103 478,108 466,113', fill: '#10B981' }));
    svg.appendChild(makeEl('text', { x: 320, y: 100, fill: '#059669', 'font-size': '9.2', 'font-weight': '800' }, 'Ánh sáng tự nhiên xuyên qua (' + visiblePct + '%)'));

    // 2) UV Ray (Hits Low-E coating at x=251 and reflects sharply back outdoors!)
    var uvRay = makeEl('path', {
      d: 'M 42 152 L 250 166 L 72 184',
      fill: 'none', stroke: '#8B5CF6', 'stroke-width': '2.6', 'stroke-dasharray': '7 4',
    });
    svg.appendChild(uvRay);
    svg.appendChild(makeEl('polygon', { points: '75,179 63,185 76,189', fill: '#8B5CF6' }));
    svg.appendChild(makeEl('text', { x: 42, y: 144, fill: '#7C3AED', 'font-size': '8.8', 'font-weight': '800' }, 'Tia cực tím UV → Chặn & phản xạ ' + uvBlockPct + '%'));

    // 3) Infrared Heat Ray (Hits Low-E coating at x=251 and bounces back outdoors!)
    var irRay = makeEl('path', {
      d: 'M 42 210 L 250 222 L 74 242',
      fill: 'none', stroke: '#EF4444', 'stroke-width': '2.8', 'stroke-dasharray': '7 4',
    });
    svg.appendChild(irRay);
    svg.appendChild(makeEl('polygon', { points: '77,237 65,243 78,247', fill: '#EF4444' }));
    svg.appendChild(makeEl('text', { x: 42, y: 203, fill: '#DC2626', 'font-size': '8.8', 'font-weight': '800' }, 'Bức xạ nhiệt Hồng ngoại (IR) → Cản ' + irReflectPct + '%'));

    // Right Benefit Badges
    var rawBenefits = Array.isArray(o.benefits) && o.benefits.length >= 2
      ? o.benefits.slice(0, 3).map(function (b, bi) {
          var cols = [isDark ? '#34D399' : '#059669', isDark ? '#38BDF8' : '#0284C7', isDark ? '#A78BFA' : '#7C3AED'];
          if (Array.isArray(b)) return [b[0] || cols[bi], safeTrunc(b[1] || '', 24), safeTrunc(b[2] || '', 30)];
          return [b.color || cols[bi], safeTrunc(b.title || b.label || '', 24), safeTrunc(b.sub || b.note || b.desc || '', 30)];
        })
      : [
          [isDark ? '#34D399' : '#059669', 'Đón sáng tự nhiên', 'Không gây chói hay tối phòng'],
          [isDark ? '#38BDF8' : '#0284C7', 'Cách nhiệt & Cách âm', 'Giảm tải điều hòa 30–40%'],
          [isDark ? '#A78BFA' : '#7C3AED', 'Bảo vệ nội thất', 'Ngăn bạc màu gỗ, da & rèm'],
        ];
    rawBenefits.forEach(function (bf, idx) {
      var by = 136 + idx * 42;
      svg.appendChild(makeEl('rect', { x: 314, y: by, width: 194, height: 34, rx: 7, fill: isDark ? '#0F172A' : '#FFFFFF', stroke: border, 'stroke-width': '1' }));
      svg.appendChild(makeEl('rect', { x: 314, y: by, width: 4, height: 34, rx: 2, fill: bf[0] }));
      svg.appendChild(makeEl('text', { x: 325, y: by + 14, fill: bf[0], 'font-size': '8.8', 'font-weight': '800' }, bf[1]));
      svg.appendChild(makeEl('text', { x: 325, y: by + 26, fill: muted, 'font-size': '8', 'font-weight': '600' }, bf[2]));
    });

    host.appendChild(svg);

    function setProgressG(p) {
      var cl = Math.max(0, Math.min(1, Number(p) || 0));
      var off = (-cl * 48).toFixed(1);
      visRay.setAttribute('stroke-dashoffset', off);
      uvRay.setAttribute('stroke-dashoffset', off);
      irRay.setAttribute('stroke-dashoffset', off);
    }
    setProgressG(0.88);
    return { setProgress: setProgressG, update: setProgressG };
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
