/**
 * SimViz v1.0 — Multi-Disciplinary Scientific & Architectural Simulation Engine
 * Distilled from lemomo-ai/lemo-opuscar core simulation algorithms.
 * Zero external dependencies · 100% offline · Deterministic window.__seek(p) · 16:9 & 9:16 safe.
 *
 * Exported API:
 *   1. SimViz.isoStack(target, opts)     — 2.5D true-isometric 3-tone exploded strata + leader pins
 *   2. SimViz.isoDiorama(target, opts)   — 2.5D floating isometric system blocks + routes + focus/context
 *   3. SimViz.isotypeGrid(target, opts)  — Otto Neurath Isotype icon grid with back-ease count-up
 *   4. SimViz.flowField(target, opts)    — RK2 streamline & velocity-comet field around obstacles
 *   5. SimViz.agentSim(target, opts)     — Deterministic agent-based crowd sim -> "Agents into Chart"
 *   6. SimViz.metroMap(target, opts)     — Octilinear 0/45/90 deg network + glowing pen + 8-dir labels
 *   7. SimViz.cutawayLine(target, opts)  — Fritz Kahn cutaway factory elevation with pipes, gears & cargo
 *   Utilities: SimViz.monotone(keys), SimViz.placeLabels8Dir(nodes, segs, bounds)
 */
(function (global) {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  var C30 = Math.cos(Math.PI / 6);
  var S30 = 0.5;
  var TAU = Math.PI * 2;
  var _uid = 0;

  function uid(prefix) { return (prefix || 'sv') + '-' + (++_uid); }
  function clamp(v, lo, hi) {
    var n = Number(v);
    if (!Number.isFinite(n)) return lo;
    return n < lo ? lo : n > hi ? hi : n;
  }
  function clamp01(v) { return clamp(v, 0, 1); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function seg(t, a, b) { return clamp01((t - a) / ((b - a) || 1e-6)); }
  function ss(t) { t = clamp01(t); return t * t * (3 - 2 * t); }
  function eo(t) { return 1 - Math.pow(1 - clamp01(t), 3); }
  function eio(t) { t = clamp01(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function back(t, s) { var k = s === undefined ? 1.7 : s; t = clamp01(t) - 1; return 1 + t * t * ((k + 1) * t + k); }

  function mulberry(seed) {
    var a = (seed | 0) || 1337;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hash3(i, j, k) {
    var h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 2147483647);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }

  // Fritsch-Carlson monotone cubic interpolation (zero overshoot)
  function monotone(keys) {
    if (!Array.isArray(keys) || !keys.length) return function () { return 0; };
    if (keys.length === 1) return function () { return keys[0][1]; };
    var n = keys.length;
    var xs = keys.map(function (k) { return k[0]; });
    var ys = keys.map(function (k) { return k[1]; });
    var d = [];
    var m = new Array(n).fill(0);
    for (var i = 0; i < n - 1; i++) {
      d.push((ys[i + 1] - ys[i]) / ((xs[i + 1] - xs[i]) || 1e-6));
    }
    m[0] = d[0];
    m[n - 1] = d[n - 2];
    for (var j = 1; j < n - 1; j++) {
      m[j] = d[j - 1] * d[j] <= 0 ? 0 : (d[j - 1] + d[j]) / 2;
    }
    for (var k = 0; k < n - 1; k++) {
      if (d[k] === 0) { m[k] = m[k + 1] = 0; continue; }
      var a = m[k] / d[k], b = m[k + 1] / d[k], s = a * a + b * b;
      if (s > 9) { var f = 3 / Math.sqrt(s); m[k] = f * a * d[k]; m[k + 1] = f * b * d[k]; }
    }
    return function (t) {
      if (t <= xs[0]) return ys[0];
      if (t >= xs[n - 1]) return ys[n - 1];
      var idx = 0;
      while (idx < n - 2 && t > xs[idx + 1]) idx++;
      var h = (xs[idx + 1] - xs[idx]) || 1e-6;
      var u = (t - xs[idx]) / h, u2 = u * u, u3 = u2 * u;
      return (2 * u3 - 3 * u2 + 1) * ys[idx] +
        (u3 - 2 * u2 + u) * h * m[idx] +
        (-2 * u3 + 3 * u2) * ys[idx + 1] +
        (u3 - u2) * h * m[idx + 1];
    };
  }

  function resolveEl(target) {
    if (!target) return null;
    return typeof target === 'string' ? document.querySelector(target) : target;
  }

  function el(tag, attrs, text) {
    var node = document.createElementNS(NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (attrs[k] !== undefined && attrs[k] !== null) node.setAttribute(k, String(attrs[k]));
      });
    }
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function detectDark(explicit) {
    if (typeof explicit === 'boolean') return explicit;
    try {
      var cs = getComputedStyle(document.body);
      var bg = cs.backgroundColor || '';
      var m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/i);
      if (m && (m[4] === undefined || Number(m[4]) > 0.2)) {
        return (0.299 * +m[1] + 0.587 * +m[2] + 0.114 * +m[3]) < 126;
      }
      var fg = cs.color || '';
      var fm = fg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
      if (fm) return (0.299 * +fm[1] + 0.587 * +fm[2] + 0.114 * +fm[3]) > 148;
    } catch (_) {}
    return false;
  }

  function hexToRgb(hex) {
    var h = String(hex || '#3B82F6').replace('#', '').trim();
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (h.length !== 6) return [59, 130, 246];
    return [parseInt(h.slice(0, 2), 16) || 0, parseInt(h.slice(2, 4), 16) || 0, parseInt(h.slice(4, 6), 16) || 0];
  }

  function rgbToHex(r) {
    return '#' + r.map(function (v) {
      var c = Math.round(clamp(v, 0, 255));
      return (c < 16 ? '0' : '') + c.toString(16);
    }).join('');
  }

  function mixHex(a, b, t) {
    var ra = hexToRgb(a), rb = hexToRgb(b);
    return rgbToHex([lerp(ra[0], rb[0], t), lerp(ra[1], rb[1], t), lerp(ra[2], rb[2], t)]);
  }

  // Three fixed tones per isometric face (no outlines — pure face tone separation!)
  function triTone(baseHex, lift, drop) {
    var l = lift === undefined ? 0.22 : lift;
    var d = drop === undefined ? 0.24 : drop;
    return [mixHex(baseHex, '#FFF8EA', l), baseHex, mixHex(baseHex, '#231A2C', d)];
  }

  function themeTokens(opts) {
    var dark = detectDark(opts && opts.dark);
    return {
      dark: dark,
      bg: dark ? '#0D1526' : '#F6F3EC',
      panel: dark ? '#111E35' : '#FBF8F1',
      card: dark ? '#162440' : '#FFFFFF',
      border: dark ? 'rgba(148,163,184,0.24)' : '#D6CFC2',
      ink: dark ? '#F8FAFC' : '#1E242B',
      sub: dark ? '#CBD5E1' : '#475569',
      muted: dark ? '#94A3B8' : '#64748B',
      paperHalo: dark ? 'rgba(13,21,38,0.88)' : 'rgba(246,243,236,0.92)',
      palette: dark
        ? ['#38BDF8', '#34D399', '#F59E0B', '#A78BFA', '#F43F5E', '#2DD4BF']
        : ['#2563EB', '#0D9488', '#D97706', '#7C3AED', '#DC2626', '#0284C7'],
    };
  }

  function resolveSimColor(c, T, fallbackIdx) {
    var fallback = T.palette[(fallbackIdx || 0) % T.palette.length];
    if (!c) return fallback;
    var raw = String(c).trim();
    if (/^#[0-9a-fA-F]{3,8}$/.test(raw) || /^rgba?\(/i.test(raw)) return raw;
    var s = raw.toLowerCase();
    var map = {
      blue: T.dark ? '#38BDF8' : '#2563EB',
      sky: T.dark ? '#38BDF8' : '#0284C7',
      cyan: T.dark ? '#22D3EE' : '#0891B2',
      teal: T.dark ? '#2DD4BF' : '#0D9488',
      green: T.dark ? '#34D399' : '#059669',
      emerald: T.dark ? '#34D399' : '#047857',
      lime: T.dark ? '#A3E635' : '#4D7C0F',
      amber: T.dark ? '#FBBF24' : '#D97706',
      yellow: T.dark ? '#FACC15' : '#B45309',
      orange: T.dark ? '#FB923C' : '#EA580C',
      red: T.dark ? '#F87171' : '#DC2626',
      rose: T.dark ? '#FB7185' : '#E11D48',
      crimson: T.dark ? '#F87171' : '#BE123C',
      pink: T.dark ? '#F472B6' : '#DB2777',
      purple: T.dark ? '#A78BFA' : '#7C3AED',
      violet: T.dark ? '#A78BFA' : '#6D28D9',
      indigo: T.dark ? '#818CF8' : '#4338CA',
      slate: T.dark ? '#94A3B8' : '#475569',
      gray: T.dark ? '#94A3B8' : '#475569',
      grey: T.dark ? '#94A3B8' : '#475569',
    };
    return map[s] || fallback;
  }

  function emitSfxCues(cues) {
    if (!Array.isArray(cues) || !cues.length) return;
    try {
      var list = Array.isArray(global.__SFX_CUES__) ? global.__SFX_CUES__ : [];
      cues.forEach(function (c) {
        if (!c || typeof c.p !== 'number') return;
        list.push({ p: clamp01(c.p), type: String(c.type || 'pop'), pan: clamp(c.pan || 0, -0.7, 0.7) });
      });
      global.__SFX_CUES__ = list.slice(-24);
    } catch (_) {}
  }

  function clipText(str, max) {
    var s = String(str || '').replace(/\s+/g, ' ').trim();
    if (s.length <= max) return s;
    var cut = s.slice(0, max - 1);
    var sp = cut.lastIndexOf(' ');
    var out = (sp >= Math.max(4, Math.floor(max * 0.36)) ? cut.slice(0, sp) : cut).replace(/[.,;:(\s]+$/, '');
    while ((out.match(/\(/g) || []).length > (out.match(/\)/g) || []).length) {
      var idx = out.lastIndexOf('(');
      if (idx > 2) out = out.slice(0, idx).replace(/[.,;:\s]+$/, '');
      else { out = out + ')'; break; }
    }
    return out + '…';
  }

  function wrapLines(str, maxChars, maxLines) {
    var words = String(str || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
    var out = [], cur = '', lim = maxLines || 2;
    for (var i = 0; i < words.length; i++) {
      var w = words[i];
      if (!cur) cur = w;
      else if (cur.length + 1 + w.length <= maxChars) cur += ' ' + w;
      else {
        out.push(cur);
        if (out.length >= lim - 1) {
          cur = words.slice(i).join(' ');
          break;
        }
        cur = w;
      }
    }
    if (cur) out.push(clipText(cur, maxChars));
    return out.slice(0, lim);
  }

  // 8-direction zero-collision label placer (ported from lemo-opuscar transit-map)
  function placeLabels8Dir(nodes, segments, bounds) {
    var b = bounds || { x0: 12, y0: 40, x1: 568, y1: 348 };
    var placed = [];
    var results = {};
    var pts = [];
    (segments || []).forEach(function (sg) {
      var ax = sg[0], ay = sg[1], bx = sg[2], by = sg[3];
      var d = Math.hypot(bx - ax, by - ay);
      var steps = Math.max(2, Math.ceil(d / 14));
      for (var k = 0; k <= steps; k++) {
        pts.push([lerp(ax, bx, k / steps), lerp(ay, by, k / steps)]);
      }
    });

    nodes.forEach(function (n) {
      var w = n.w || Math.max(44, String(n.label || '').length * 6.4 + 10);
      var h = n.h || 20;
      var r = (n.r || 9) + 5;
      var cands = [
        { nm: 'e', x: n.x + r, y: n.y - h / 2, align: 'start', pen: 0 },
        { nm: 'w', x: n.x - r - w, y: n.y - h / 2, align: 'end', pen: 0.8 },
        { nm: 'ne', x: n.x + r * 0.65, y: n.y - r - h, align: 'start', pen: 1.2 },
        { nm: 'nw', x: n.x - r * 0.65 - w, y: n.y - r - h, align: 'end', pen: 1.4 },
        { nm: 'se', x: n.x + r * 0.65, y: n.y + r * 0.65, align: 'start', pen: 1.5 },
        { nm: 'sw', x: n.x - r * 0.65 - w, y: n.y + r * 0.65, align: 'end', pen: 1.7 },
        { nm: 'n', x: n.x - w / 2, y: n.y - r - h - 3, align: 'middle', pen: 1.9 },
        { nm: 's', x: n.x - w / 2, y: n.y + r + 3, align: 'middle', pen: 2.0 },
        { nm: 'w-far', x: n.x - r - w - 18, y: n.y - h - 4, align: 'end', pen: 2.6 },
        { nm: 'e-far', x: n.x + r + 18, y: n.y - h - 4, align: 'start', pen: 2.6 },
        { nm: 'n-far', x: n.x - w / 2, y: n.y - r - h - 22, align: 'middle', pen: 3.0 },
        { nm: 's-far', x: n.x - w / 2, y: n.y + r + 22, align: 'middle', pen: 3.0 },
      ];
      var best = null;
      cands.forEach(function (c) {
        var x0 = c.x, y0 = c.y, x1 = x0 + w, y1 = y0 + h;
        var sc = c.pen * 4;
        if (x0 < b.x0 || x1 > b.x1 || y0 < b.y0 || y1 > b.y1) sc += 450;
        var segHits = 0;
        for (var i = 0; i < pts.length; i++) {
          var q = pts[i];
          if (q[0] > x0 - 3 && q[0] < x1 + 3 && q[1] > y0 - 3 && q[1] < y1 + 3) segHits++;
        }
        sc += Math.min(56, segHits * 4);
        // Never cover any node's center/roof badge
        for (var m = 0; m < nodes.length; m++) {
          var oNode = nodes[m];
          var nr = (oNode.r || 9) + 2;
          if (x0 < oNode.x + nr && x1 > oNode.x - nr && y0 < oNode.y + nr && y1 > oNode.y - nr) {
            sc += 700;
          }
        }
        // Strictly forbid pill-on-pill collision!
        for (var j = 0; j < placed.length; j++) {
          var pb = placed[j];
          if (x0 < pb[2] && x1 > pb[0] && y0 < pb[3] && y1 > pb[1]) sc += 12000;
        }
        if (!best || sc < best.sc) best = { sc: sc, c: c, x0: x0, y0: y0, x1: x1, y1: y1 };
      });
      placed.push([best.x0 - 3, best.y0 - 3, best.x1 + 3, best.y1 + 3]);
      var anchorX = best.c.align === 'start' ? best.x0 : best.c.align === 'end' ? best.x1 : (best.x0 + best.x1) / 2;
      results[n.id] = {
        x: anchorX,
        y: best.y0 + 13,
        box: [best.x0, best.y0, best.x1, best.y1],
        align: best.c.align,
        dir: best.c.nm,
      };
    });
    return results;
  }

  // Helper: draw true-isometric 3-tone SVG box (no outline, 3 faces sorted properly)
  function isoBoxSvg(ox, oy, k, x, y, z, w, d, h, baseHex, opts) {
    var t3 = Array.isArray(baseHex) ? baseHex : triTone(baseHex);
    function P(px, py, pz) {
      return [ox + (px - py) * C30 * k, oy + ((px + py) * S30 - pz) * k];
    }
    function polyStr(arr) {
      return arr.map(function (pt) { return pt[0].toFixed(1) + ',' + pt[1].toFixed(1); }).join(' ');
    }
    var g = el('g', opts && opts.attrs ? opts.attrs : {});
    var X = x + w, Y = y + d, Z = z + h;
    // +y left face (mid)
    g.appendChild(el('polygon', { points: polyStr([P(x, Y, z), P(X, Y, z), P(X, Y, Z), P(x, Y, Z)]), fill: t3[1] }));
    // +x right face (dark)
    g.appendChild(el('polygon', { points: polyStr([P(X, y, z), P(X, Y, z), P(X, Y, Z), P(X, y, Z)]), fill: t3[2] }));
    // top face (light)
    g.appendChild(el('polygon', { points: polyStr([P(x, y, Z), P(X, y, Z), P(X, Y, Z), P(x, Y, Z)]), fill: t3[0] }));
    return { g: g, P: P };
  }

  function setupResponsiveCanvas(host, aspectW, aspectH) {
    host.innerHTML = '';
    host.style.position = 'relative';
    var wrap = document.createElement('div');
    wrap.style.cssText = 'position:relative;width:100%;height:100%;min-height:240px;display:flex;align-items:center;justify-content:center;overflow:hidden;border-radius:12px;';
    var canvas = document.createElement('canvas');
    canvas.style.cssText = 'width:100%;height:100%;display:block;border-radius:12px;';
    wrap.appendChild(canvas);
    host.appendChild(wrap);
    var dpr = Math.min(global.devicePixelRatio || 1, 2);
    var cw = Math.max(360, Math.round(host.clientWidth || aspectW));
    var ch = Math.max(240, Math.round(host.clientHeight || (cw * aspectH / aspectW)));
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    // Frame export repeatedly reads the bitmap. Pin the readback-friendly raster
    // path so Chrome cannot switch GPU/CPU antialiasing midway through a seek.
    var ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { canvas: canvas, ctx: ctx, w: cw, h: ch, dpr: dpr };
  }

  // =========================================================================
  // 1. SimViz.isoStack — 2.5D Isometric 3-Tone Exploded Strata + Leader Pins
  // =========================================================================
  function isoStack(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    var o = opts || {};
    var T = themeTokens(o);
    var raw = Array.isArray(o.layers) && o.layers.length ? o.layers
      : Array.isArray(o.items) && o.items.length ? o.items
      : [
          { label: 'Tầng Ứng dụng & Giao diện', detail: 'Người dùng tương tác trực tiếp', badge: 'L4' },
          { label: 'Tầng Nghiệp vụ & Điều phối', detail: 'Kiểm soát quy tắc và luồng xử lý', badge: 'L3' },
          { label: 'Tầng Lưu trữ & Chỉ mục', detail: 'Tổ chức dữ liệu cấu trúc an toàn', badge: 'L2' },
          { label: 'Tầng Hạ tầng Vật lý', detail: 'Nền tảng vận hành và bảo mật lõi', badge: 'L1' },
        ];
    var layers = raw.slice(0, 5);
    var n = layers.length;
    var title = typeof o.title === 'string' ? o.title : 'Kiến trúc Phân tầng Isometric 2.5D';
    var vbW = 580, vbH = 360;

    host.innerHTML = '';
    var svg = el('svg', {
      viewBox: '0 0 ' + vbW + ' ' + vbH,
      width: '100%', height: '100%',
      preserveAspectRatio: 'xMidYMid meet',
      style: 'display:block;width:100%;height:100%;border-radius:12px;background:' + T.bg + ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });

    // Subtle isometric dot lattice backdrop (from iso-infographic STYLE.md)
    var patId = uid('isodot');
    var defs = el('defs');
    var pat = el('pattern', { id: patId, width: 24, height: 14, patternUnits: 'userSpaceOnUse' });
    pat.appendChild(el('circle', { cx: 12, cy: 7, r: 0.95, fill: T.dark ? 'rgba(148,163,184,0.18)' : 'rgba(30,36,43,0.12)' }));
    defs.appendChild(pat);
    svg.appendChild(defs);
    svg.appendChild(el('rect', { x: 0, y: 0, width: vbW, height: vbH, fill: 'url(#' + patId + ')' }));

    // Header
    svg.appendChild(el('text', { x: 18, y: 26, fill: T.ink, 'font-size': '13', 'font-weight': '800' }, clipText(title, 48)));
    if (o.subtitle) {
      svg.appendChild(el('text', { x: vbW - 18, y: 25, 'text-anchor': 'end', fill: T.muted, 'font-size': '10.5', 'font-weight': '700' }, clipText(o.subtitle, 28)));
    }

    // Floating plinth contact shadow
    var ox = 162, oy = 278, k = 26;
    svg.appendChild(el('ellipse', {
      cx: ox, cy: oy + 46, rx: 102, ry: 30,
      fill: T.dark ? 'rgba(0,0,0,0.42)' : 'rgba(35,26,44,0.11)',
    }));

    // Vertical dashed assembly axis line (drawn progressively)
    var axisLine = el('line', {
      x1: ox, y1: oy + 18, x2: ox, y2: 46,
      stroke: T.muted, 'stroke-width': '1.4', 'stroke-dasharray': '5 4', opacity: '0.45',
    });
    svg.appendChild(axisLine);

    // Build slabs bottom -> top (painter order!) with crisp open daylight separation so slabs NEVER stick together
    var slabNodes = [];
    var pinNodes = [];
    var baseStep = 1.35;
    var explodeStep = n <= 3 ? 2.42 : n === 4 ? 1.86 : 1.46;
    var slabThick = n <= 4 ? 0.42 : 0.36;

    // Pre-solve right-hand label column Y coordinates with 4-pass anti-overlap
    var pinXs = 318;
    var labelYs = [];
    for (var i = 0; i < n; i++) {
      var revIdx = n - 1 - i; // 0 = top layer -> top label
      labelYs.push(68 + revIdx * Math.min(72, Math.floor(248 / Math.max(1, n - 1))));
    }
    if (n === 1) labelYs = [170];

    var sfx = [];
    for (var idx = n - 1; idx >= 0; idx--) {
      // layers[0] is TOP layer visually; layers[n-1] is BOTTOM layer
      var stackOrder = (n - 1) - idx; // 0 = bottom, n-1 = top
      var item = layers[idx];
      var col = resolveSimColor(item.color, T, idx);
      var t3 = triTone(col);
      var shrink = idx === 0 && o.taper ? 0.90 : 1;
      var sw = 2.75 * shrink, sd = 2.75 * shrink;

      var wrap = el('g', { opacity: '0' });
      var box = isoBoxSvg(ox, oy, k, -sw / 2, -sd / 2, 0, sw, sd, slabThick, t3);
      wrap.appendChild(box.g);

      // Subtle top badge etched on isometric top face (never chop words mid-syllable like "Piston" -> "Pist"!)
      var topCenter = box.P(0, 0, slabThick);
      var rawBdg = String(item.badge || '').trim();
      var bdgText = !rawBdg
        ? ('0' + (idx + 1))
        : rawBdg.length <= 6
          ? rawBdg
          : ('0' + (idx + 1));
      wrap.appendChild(el('text', {
        x: topCenter[0], y: topCenter[1] + 4,
        'text-anchor': 'middle', fill: '#FFFFFF',
        'font-size': bdgText.length >= 5 ? '10.2' : '11.5', 'font-weight': '900', opacity: '0.92',
      }, bdgText));

      svg.appendChild(wrap);

      // Right-hand infographic leader pin (dot on slab edge -> elbow -> horizontal rule -> title + detail)
      var pinG = el('g', { opacity: '0' });
      var targetY = 66 + idx * Math.min(68, Math.floor(236 / Math.max(1, n - 1)));
      var anchor = box.P(sw / 2, -sd * 0.15, slabThick * 0.55);
      var leaderPath = el('path', { fill: 'none', stroke: col, 'stroke-width': '1.8', 'stroke-linecap': 'round' });
      var dotOuter = el('circle', { r: '5', fill: T.bg, stroke: col, 'stroke-width': '1.8' });
      var dotInner = el('circle', { r: '2.2', fill: col });

      var textG = el('g');
      var pillW = Math.max(26, Math.round(bdgText.length * 6.6 + 10));
      var textOffsetX = pillW + 8;
      textG.appendChild(el('rect', { x: pinXs, y: targetY - 14, width: pillW, height: 18, rx: 4, fill: col }));
      textG.appendChild(el('text', {
        x: pinXs + pillW / 2, y: targetY - 1.5, 'text-anchor': 'middle',
        fill: '#FFFFFF', 'font-size': '9.5', 'font-weight': '900',
      }, bdgText));
      textG.appendChild(el('text', {
        x: pinXs + textOffsetX, y: targetY - 1, fill: T.ink, 'font-size': '12.5', 'font-weight': '800',
      }, clipText(item.label || item.title || item.name || ('Tầng ' + (idx + 1)), 27)));
      var detailStr = item.detail || item.note || item.sub || item.desc || '';
      if (detailStr) {
        var dLines = wrapLines(detailStr, 35, 2);
        dLines.forEach(function (dl, li) {
          textG.appendChild(el('text', {
            x: pinXs + textOffsetX, y: targetY + 15 + li * 13.5, fill: T.sub, 'font-size': '10.5', 'font-weight': '600',
          }, dl));
        });
      }
      pinG.appendChild(leaderPath);
      pinG.appendChild(dotOuter);
      pinG.appendChild(dotInner);
      pinG.appendChild(textG);
      svg.appendChild(pinG);

      slabNodes.push({
        g: wrap,
        stackOrder: stackOrder,
        idx: idx,
        anchorBase: anchor,
      });
      pinNodes.push({
        g: pinG,
        leader: leaderPath,
        dotOuter: dotOuter,
        dotInner: dotInner,
        targetY: targetY,
        stackOrder: stackOrder,
        idx: idx,
      });
      sfx.push({ p: 0.1 + stackOrder * (0.58 / Math.max(1, n)), type: 'pop', pan: -0.2 });
    }
    emitSfxCues(sfx);
    host.appendChild(svg);

    function setProgress(p) {
      var cl = clamp01(p);
      // Phase 1 (0..0.58): slabs appear bottom->top & explode upward along Z with full crisp opacity by p=0.58; Phase 2: hold crisp
      var expT = eio(seg(cl, 0.05, 0.56));
      var curStep = lerp(baseStep * 0.85, explodeStep, expT);

      slabNodes.forEach(function (sn, i) {
        var appearStart = 0.02 + sn.stackOrder * (0.30 / Math.max(1, n));
        var loc = eo(seg(cl, appearStart, appearStart + 0.16));
        var zUnits = sn.stackOrder * curStep;
        var liftPx = zUnits * k;
        var dropOffset = (1 - loc) * 20;
        sn.g.setAttribute('opacity', loc > 0.01 ? loc.toFixed(3) : '0');
        sn.g.setAttribute('transform', 'translate(0,' + (-liftPx - dropOffset).toFixed(1) + ')');

        var pn = pinNodes[i];
        var pinLoc = eo(seg(cl, appearStart + 0.08, appearStart + 0.24));
        var ax = sn.anchorBase[0];
        var ay = sn.anchorBase[1] - liftPx - dropOffset;
        var elbowX = 280;
        pn.g.setAttribute('opacity', pinLoc > 0.01 ? pinLoc.toFixed(3) : '0');
        pn.dotOuter.setAttribute('cx', ax.toFixed(1));
        pn.dotOuter.setAttribute('cy', ay.toFixed(1));
        pn.dotInner.setAttribute('cx', ax.toFixed(1));
        pn.dotInner.setAttribute('cy', ay.toFixed(1));
        var ex = lerp(ax, elbowX, clamp01(pinLoc * 1.4));
        var ey = lerp(ay, pn.targetY - 5, clamp01(pinLoc * 1.4));
        var fx = lerp(elbowX, pinXs - 8, seg(pinLoc, 0.45, 1));
        var d = 'M' + ax.toFixed(1) + ',' + ay.toFixed(1) +
          ' L' + ex.toFixed(1) + ',' + ey.toFixed(1) +
          (pinLoc > 0.45 ? ' L' + fx.toFixed(1) + ',' + (pn.targetY - 5).toFixed(1) : '');
        pn.leader.setAttribute('d', d);
      });
    }

    setProgress(0.85);
    return { setProgress: setProgress, update: setProgress, animate: setProgress };
  }

  // =========================================================================
  // 2. SimViz.isoDiorama — Floating Isometric Board + 3-Tone Blocks + Routes
  // =========================================================================
  function isoDiorama(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    var o = opts || {};
    var T = themeTokens(o);
    var rawNodes = Array.isArray(o.nodes) && o.nodes.length ? o.nodes
      : Array.isArray(o.blocks) && o.blocks.length ? o.blocks
      : Array.isArray(o.zones) && o.zones.length ? o.zones
      : Array.isArray(o.items) && o.items.length ? o.items
      : Array.isArray(o.buildings) && o.buildings.length ? o.buildings
      : Array.isArray(o.parts) && o.parts.length ? o.parts
      : Array.isArray(o.stages) && o.stages.length ? o.stages
      : Array.isArray(o.steps) && o.steps.length ? o.steps
      : Array.isArray(o.layers) && o.layers.length ? o.layers
      : [
          { id: 'n1', label: 'Trung tâm Phát hành', sub: 'Lõi điều phối', height: 1.6 },
          { id: 'n2', label: 'Mạng Trung gian', sub: 'Xác thực & truyền tải', height: 1.2 },
          { id: 'n3', label: 'Đầu cuối Người dùng', sub: 'Giao dịch tức thời', height: 1.0 },
        ];
    var nodes = rawNodes.slice(0, 5);
    var title = typeof o.title === 'string' ? o.title : 'Mô hình Hệ thống Isometric 2.5D';
    var vbW = 580, vbH = 360;

    host.innerHTML = '';
    var svg = el('svg', {
      viewBox: '0 0 ' + vbW + ' ' + vbH,
      width: '100%', height: '100%',
      preserveAspectRatio: 'xMidYMid meet',
      style: 'display:block;width:100%;height:100%;border-radius:12px;background:' + T.bg + ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });

    svg.appendChild(el('text', { x: 18, y: 26, fill: T.ink, 'font-size': '13', 'font-weight': '800' }, clipText(title, 48)));

    var ox = 290, oy = 178, k = 32;
    // Floating isometric plinth board with visible strata rim
    svg.appendChild(el('ellipse', {
      cx: ox, cy: oy + 114, rx: 192, ry: 54,
      fill: T.dark ? 'rgba(0,0,0,0.44)' : 'rgba(35,26,44,0.12)',
    }));
    var boardCol = T.dark ? ['#1E2E4A', '#152238', '#0D1729'] : ['#FBF6EC', '#EAE0CE', '#D4C6AF'];
    var plinth = isoBoxSvg(ox, oy, k, -4.4, -3.4, -0.55, 8.8, 6.8, 0.55, boardCol);
    svg.appendChild(plinth.g);

    // Deterministic isometric layout slots for 2..5 blocks (sorted back -> front by x+y)
    var slotTemplates = {
      2: [[-2.4, -0.8], [1.4, 0.4]],
      3: [[-2.8, -1.6], [0.0, -0.2], [2.4, 1.0]],
      4: [[-2.6, -1.8], [1.2, -1.8], [-2.2, 1.1], [1.8, 1.1]],
      5: [[-2.8, -1.8], [1.4, -1.8], [-0.4, -0.2], [-2.6, 1.3], [1.8, 1.3]],
    };
    var coords = slotTemplates[nodes.length] || slotTemplates[3];
    var placed = nodes.map(function (nd, idx) {
      var pos = coords[idx] || [0, 0];
      return {
        id: nd.id || ('b' + idx),
        idx: idx,
        label: nd.label || nd.title || nd.name || ('Khối ' + (idx + 1)),
        sub: nd.sub || nd.detail || nd.note || '',
        color: resolveSimColor(nd.color, T, idx),
        wx: pos[0],
        wy: pos[1],
        h: clamp(Number(nd.height) || (1.1 + (idx === 0 ? 0.5 : 0.25 * (idx % 2))), 0.7, 2.1),
      };
    });

    // Routes layer (drawn on top of plinth, under blocks)
    var rawEdgesList = Array.isArray(o.edges) && o.edges.length ? o.edges
      : Array.isArray(o.links) && o.links.length ? o.links
      : Array.isArray(o.flows) && o.flows.length ? o.flows
      : Array.isArray(o.routes) && o.routes.length ? o.routes
      : Array.isArray(o.connections) && o.connections.length ? o.connections
      : [];
    var edges = rawEdgesList.slice();
    if (!edges.length) {
      for (var ei = 0; ei < placed.length - 1; ei++) {
        edges.push({ from: placed[ei].id, to: placed[ei + 1].id });
      }
    }
    var routeLayer = el('g');
    svg.appendChild(routeLayer);

    var routeAnims = [];
    var labelSegs = [];
    edges.forEach(function (ed, eIdx) {
      var a = placed.find(function (p) { return p.id === ed.from; }) || placed[eIdx % placed.length];
      var b = placed.find(function (p) { return p.id === ed.to; }) || placed[(eIdx + 1) % placed.length];
      if (!a || !b || a === b) return;
      var p1 = plinth.P(a.wx, a.wy, 0.04);
      var pm = plinth.P(b.wx, a.wy, 0.04); // isometric 90-deg corner!
      var p2 = plinth.P(b.wx, b.wy, 0.04);
      var d = 'M' + p1[0].toFixed(1) + ',' + p1[1].toFixed(1) +
        ' L' + pm[0].toFixed(1) + ',' + pm[1].toFixed(1) +
        ' L' + p2[0].toFixed(1) + ',' + p2[1].toFixed(1);
      var routeCol = resolveSimColor(ed.color, T, eIdx) || a.color;
      var path = el('path', {
        d: d, fill: 'none', stroke: routeCol, 'stroke-width': '3.2',
        'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: '0.88',
      });
      routeLayer.appendChild(path);
      var len = 120;
      try { len = Math.max(20, path.getTotalLength()); } catch (_) {}
      path.setAttribute('stroke-dasharray', String(len));

      // Moving isometric signal dot + riding-tip arrow (NO premature marker-end!)
      var token = el('circle', { r: '4.5', fill: '#FFFFFF', stroke: routeCol, 'stroke-width': '2.4', opacity: '0' });
      routeLayer.appendChild(token);
      routeAnims.push({ path: path, len: len, token: token, idx: eIdx });
      labelSegs.push([p1[0], p1[1], pm[0], pm[1]], [pm[0], pm[1], p2[0], p2[1]]);
    });

    // Draw blocks in strict painter depth order (wx + wy ascending)
    var sorted = placed.slice().sort(function (a, b) { return (a.wx + a.wy) - (b.wx + b.wy); });
    var blockEls = [];
    var labelNodes = [];

    sorted.forEach(function (nd) {
      var bw = 1.45, bd = 1.45;
      var wrap = el('g', { opacity: '0' });
      var box = isoBoxSvg(ox, oy, k, nd.wx - bw / 2, nd.wy - bd / 2, 0.02, bw, bd, nd.h, nd.color);
      wrap.appendChild(box.g);
      var roofPt = box.P(nd.wx, nd.wy, nd.h + 0.02);
      wrap.appendChild(el('text', {
        x: roofPt[0], y: roofPt[1] + 4, 'text-anchor': 'middle',
        fill: '#FFFFFF', 'font-size': '11', 'font-weight': '900',
      }, String(nd.idx + 1)));
      svg.appendChild(wrap);

      blockEls.push({ g: wrap, nd: nd, roofPt: roofPt });
      labelNodes.push({
        id: nd.id,
        x: roofPt[0],
        y: roofPt[1] - 12,
        r: 18,
        w: Math.max(96, Math.min(148, clipText(nd.label, 20).length * 6.8 + 18)),
        h: nd.sub ? 30 : 19,
        label: nd.label,
      });
    });

    // Place floating callout tags with 8-dir anti-collision
    var lblPos = placeLabels8Dir(labelNodes, labelSegs, { x0: 14, y0: 40, x1: vbW - 14, y1: vbH - 14 });
    var tagLayer = el('g');
    svg.appendChild(tagLayer);
    var tagEls = [];
    placed.forEach(function (nd) {
      var lp = lblPos[nd.id];
      if (!lp) return;
      var tg = el('g', { opacity: '0' });
      var bx = lp.box[0], by = lp.box[1], bw = lp.box[2] - lp.box[0], bh = lp.box[3] - lp.box[1];
      tg.appendChild(el('rect', {
        x: bx, y: by, width: bw, height: bh, rx: 6,
        fill: T.card, stroke: nd.color, 'stroke-width': '1.4', opacity: '0.96',
      }));
      tg.appendChild(el('text', {
        x: bx + 8, y: by + 13.5, fill: T.ink, 'font-size': '10.6', 'font-weight': '800',
      }, clipText(nd.label, 20)));
      if (nd.sub) {
        tg.appendChild(el('text', {
          x: bx + 8, y: by + 25.5, fill: T.muted, 'font-size': '8.8', 'font-weight': '600',
        }, clipText(nd.sub, 24)));
      }
      tagLayer.appendChild(tg);
      tagEls.push({ g: tg, idx: nd.idx });
    });

    emitSfxCues(placed.map(function (_, i) { return { p: 0.08 + i * 0.14, type: 'pop' }; }));
    host.appendChild(svg);

    function setProgress(p) {
      var cl = clamp01(p);
      // Focus+Context spotlight index during middle beats (0.45..0.82), full color at end
      var focusIdx = (cl > 0.48 && cl < 0.84) ? Math.floor(((cl - 0.48) / 0.36) * placed.length) : -1;

      blockEls.forEach(function (be) {
        var st = 0.04 + be.nd.idx * 0.12;
        var loc = back(seg(cl, st, st + 0.22), 1.3);
        var vis = seg(cl, st, st + 0.14);
        var lift = (1 - clamp01(loc)) * -26;
        var dimmed = focusIdx >= 0 && focusIdx !== be.nd.idx;
        be.g.setAttribute('opacity', (vis * (dimmed ? 0.48 : 1)).toFixed(3));
        be.g.setAttribute('transform', 'translate(0,' + lift.toFixed(1) + ')');
      });

      tagEls.forEach(function (te) {
        var st = 0.12 + te.idx * 0.12;
        var vis = eo(seg(cl, st, st + 0.18));
        var dimmed = focusIdx >= 0 && focusIdx !== te.idx;
        te.g.setAttribute('opacity', (vis * (dimmed ? 0.78 : 1)).toFixed(3));
      });

      routeAnims.forEach(function (ra) {
        var st = 0.24 + ra.idx * 0.14;
        var draw = eo(seg(cl, st, st + 0.26));
        ra.path.setAttribute('opacity', draw > 0.01 ? '0.88' : '0');
        ra.path.setAttribute('stroke-dashoffset', (ra.len * (1 - draw)).toFixed(1));
        if (cl > st + 0.12) {
          var travel = ((cl - st) * 1.9) % 1;
          try {
            var pt = ra.path.getPointAtLength(ra.len * Math.min(draw, travel));
            ra.token.setAttribute('cx', pt.x.toFixed(1));
            ra.token.setAttribute('cy', pt.y.toFixed(1));
            ra.token.setAttribute('opacity', '1');
          } catch (_) {}
        } else {
          ra.token.setAttribute('opacity', '0');
        }
      });
    }

    setProgress(0.88);
    return { setProgress: setProgress, update: setProgress, animate: setProgress };
  }

  // =========================================================================
  // 3. SimViz.isotypeGrid — Otto Neurath Back-Ease Visual Counter Grid
  // =========================================================================
  var isotypeClipId = 0;
  function quantityError(message) {
    (global.__H5_CONTRACT_ERRORS__ || (global.__H5_CONTRACT_ERRORS__ = [])).push(message);
    return new Error(message);
  }
  function simNumber(raw) {
    if (typeof raw === 'number') return raw;
    return typeof raw === 'string' && /^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)(?:e[+-]?\d+)?$/i.test(raw.trim())
      ? Number(raw.trim().replace(',', '.')) : NaN;
  }
  function isotypeGrid(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    var o = opts || {};
    var T = themeTokens(o);
    var title = o.title || (host.closest('.h5-stage') ? '' : 'Biểu đồ đếm');
    var rawGroups = o.groups !== undefined ? o.groups : o.items;
    if (!Array.isArray(rawGroups)) throw quantityError('SimViz.isotypeGrid: thiếu danh sách nhóm trong dữ liệu.');
    var groups = rawGroups.map(function (group) {
      if (!group || typeof group !== 'object') throw quantityError('SimViz.isotypeGrid: nhóm không hợp lệ.');
      var raw = group.count !== undefined ? group.count : group.value !== undefined ? group.value : group.pct;
      var count = raw == null ? null : simNumber(raw);
      if (count !== null && (!Number.isFinite(count) || count < 0)) throw quantityError('SimViz.isotypeGrid: số lượng phải hữu hạn và không âm.');
      var unit = String(group.unit || (group.pct !== undefined ? '%' : ''));
      // Older scenes may specify a number of symbols plus a separately labelled quantity.
      // Keep the stated quantity and derive a common symbol scale for all rows.
      if (group.value != null && group.count != null) {
        count = simNumber(group.value);
        if (!Number.isFinite(count) || count < 0) throw quantityError('SimViz.isotypeGrid: giá trị hiển thị không hợp lệ.');
      }
      var numericLabel = String(group.display || '').trim().match(/^([+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+))\s*(.*)$/);
      if (numericLabel) {
        var stated = simNumber(numericLabel[1]);
        if (!unit && numericLabel[2] === '%' && group.value == null && group.pct == null && group.count != null) {
          unit = '%'; count = stated;
        } else if (stated === count && !unit) {
          unit = numericLabel[2];
        } else if (stated !== count || (numericLabel[2] && numericLabel[2] !== unit)) {
          throw quantityError('SimViz.isotypeGrid: nhãn số và giá trị của nhóm mâu thuẫn.');
        }
      }
      if ((unit === '%' && count > 100) || count < 0) throw quantityError('SimViz.isotypeGrid: giá trị nằm ngoài miền của đơn vị.');
      return {source:group, count:count, unit:unit, noteDisplay:numericLabel ? '' : group.display};
    });
    var largest = groups.reduce(function (max, gr) { return Math.max(max, gr.count || 0); }, 0);
    var perIcon = Math.max(1, Math.ceil(largest / 20));
    var iconKind = o.icon || 'cube';
    if (!['person','coin','cube'].includes(iconKind)) throw quantityError('SimViz.isotypeGrid: biểu tượng chưa hỗ trợ.');
    var units = new Set(groups.filter(function (row) { return row.count != null; }).map(function (row) { return row.unit; }));
    if (units.size > 1) throw quantityError('SimViz.isotypeGrid: các nhóm cần cùng đơn vị để dùng chung tỷ lệ biểu tượng.');
    var commonUnit = Array.from(units)[0] || '';
    var portrait = global.matchMedia('(max-aspect-ratio:1/1)').matches;
    var vbW = portrait ? 360 : 580;
    var svg = el('svg', {width:'100%',height:'100%',preserveAspectRatio:'xMidYMid meet',
      'data-vendor-viz':'isotype-grid','data-units-per-icon':perIcon,
      style:'display:block;width:100%;height:100%;border-radius:12px;background:' + T.bg + ';font-family:system-ui,sans-serif;'});
    host.replaceChildren(svg);
    var iconAnims = [], sfx = [];
    function lines(parent, text, x, y, width, size, color, bold) {
      if (!text) return y;
      var line = '', tx = el('text',{x:x,y:y,fill:color,'font-size':size,'font-weight':bold?750:500});
      parent.appendChild(tx);
      function appendLine(value) {
        tx.appendChild(el('tspan',{x:x,y:y},value));
        y += size * 1.32;
      }
      String(text).split(/\s+/).forEach(function (word) {
        var next = line ? line + ' ' + word : word;
        if (line && next.length * size * 0.61 > width) { appendLine(line); line = ''; }
        if (line) line += ' ';
        for (var ch of word) {
          if (line.length * size * 0.61 >= width) { appendLine(line); line = ''; }
          line += ch;
        }
      });
      if (line) appendLine(line);
      return y;
    }
    var y0 = lines(svg,title,18,24,vbW-36,15,T.ink,true);
    var scaleLabel = '1 biểu tượng = ' + perIcon + ' ' + (commonUnit || 'đơn vị');
    y0 = lines(svg,scaleLabel,18,y0+4,vbW-36,12,T.sub,false);
    y0 = lines(svg,o.legend,18,y0+2,vbW-36,12,T.sub,false) + 7;
    if (!groups.length) y0 = lines(svg,'Chưa có nhóm dữ liệu',18,y0+12,vbW-36,15,T.ink,true);

    function drawMiniIcon(cx, cy, s, col) {
      var g = el('g', { transform: 'translate(' + cx.toFixed(1) + ',' + cy.toFixed(1) + ')' });
      var inner = el('g', { transform: 'scale(0)' });
      var t3 = triTone(col);
      if (iconKind === 'person') {
        inner.appendChild(el('circle', { cx: 0, cy: -s * 0.34, r: s * 0.22, fill: t3[0] }));
        inner.appendChild(el('path', {
          d: 'M' + (-s * 0.3) + ',' + (s * 0.42) + ' L' + (-s * 0.2) + ',' + (-s * 0.05) +
            ' L' + (s * 0.2) + ',' + (-s * 0.05) + ' L' + (s * 0.3) + ',' + (s * 0.42) + ' Z',
          fill: t3[1],
        }));
      } else if (iconKind === 'coin') {
        inner.appendChild(el('ellipse', { cx: 0, cy: s * 0.14, rx: s * 0.38, ry: s * 0.22, fill: t3[2] }));
        inner.appendChild(el('ellipse', { cx: 0, cy: -s * 0.05, rx: s * 0.38, ry: s * 0.22, fill: t3[0] }));
      } else {
        // Mini 3-tone isometric cube (from iso-infographic ICON.box)
        var r = s * 0.42;
        var dx = r * C30, dy = r * S30;
        inner.appendChild(el('polygon', { points: '0,' + (-r) + ' ' + dx + ',' + (-dy) + ' 0,0 ' + (-dx) + ',' + (-dy), fill: t3[0] }));
        inner.appendChild(el('polygon', { points: (-dx) + ',' + (-dy) + ' 0,0 0,' + r + ' ' + (-dx) + ',' + dy, fill: t3[1] }));
        inner.appendChild(el('polygon', { points: dx + ',' + (-dy) + ' 0,0 0,' + r + ' ' + dx + ',' + dy, fill: t3[2] }));
      }
      g.appendChild(inner);
      return { g: g, inner: inner };
    }

    groups.forEach(function (entry, gIdx) {
      var gr = entry.source, count = entry.count;
      var col = resolveSimColor(gr.color, T, gIdx);
      var label = String(gr.label || gr.title || ('Nhóm ' + (gIdx + 1)));
      var row = el('g', {'data-isotype-row':label,'data-unit':entry.unit});
      svg.appendChild(row);
      var card = el('rect',{x:12,y:y0,width:vbW-24,rx:9,fill:T.card,stroke:T.border});
      row.appendChild(card);
      var textWidth = portrait ? vbW-52 : 176;
      var cy = lines(row,label,24,y0+20,textWidth,14,T.ink,true);
      cy = lines(row,gr.note || gr.detail,24,cy,textWidth,11,T.muted,false);
      var display = count === null ? 'Chưa có số liệu' : String(count) + (entry.unit ? ' ' + entry.unit : '');
      var value = el('text',{x:24,y:cy+1,fill:T.ink,'font-size':14,'font-weight':750,'data-isotype-value':''},display);
      row.appendChild(value);
      cy += 18;
      if (entry.noteDisplay && count !== null) cy = lines(row,entry.noteDisplay,24,cy,textWidth,12,T.sub,false);
      var symbolCount = count === null ? 0 : count / perIcon;
      var startX = portrait ? 26 : 218;
      var startY = portrait ? cy + 3 : y0 + 22;
      var iconSize = portrait ? 26 : 25;
      var pitch = portrait ? 30 : 32;
      for (var k = 0; k < Math.ceil(symbolCount); k++) {
        var fraction = Math.min(1, symbolCount - k);
        var ic = drawMiniIcon(startX + (k % 10) * pitch + iconSize/2, startY + Math.floor(k / 10) * pitch, iconSize, col);
        ic.g.setAttribute('data-icon-fraction', fraction);
        if (fraction < 1) {
          // Clip the painted width, including for coins and the narrower person glyph.
          var radius = iconSize * (iconKind === 'person' ? 0.30 : iconKind === 'coin' ? 0.38 : 0.42 * C30);
          var id = 'isotype-cut-' + (++isotypeClipId);
          var clip = el('clipPath',{id:id});
          clip.appendChild(el('rect',{x:-radius,y:-iconSize,width:2*radius*fraction,height:2*iconSize}));
          ic.g.insertBefore(clip,ic.inner);
          ic.inner.setAttribute('clip-path','url(#'+id+')');
        }
        row.appendChild(ic.g);
        iconAnims.push(ic.inner);
      }
      var bottom = Math.max(cy, symbolCount ? startY + (Math.ceil(symbolCount / 10)-1)*pitch + iconSize/2 : cy);
      card.setAttribute('height', bottom-y0+7);
      y0 = bottom + 15;
      sfx.push({p:0.08+gIdx*(0.62/groups.length),type:'tick'});
    });
    svg.setAttribute('viewBox','0 0 '+vbW+' '+Math.ceil(y0+4));
    emitSfxCues(sfx);
    function setProgress(p) {
      var cur = clamp01(p / 0.78) * iconAnims.length;
      iconAnims.forEach(function (inner,index) {
        var t = clamp01(cur-index);
        inner.setAttribute('transform','scale('+(t ? back(t,2.2) : 0).toFixed(3)+')');
      });
    }

    setProgress(0.88);
    return { setProgress: setProgress, update: setProgress, animate: setProgress };
  }

  // =========================================================================
  // 4. SimViz.flowField — RK2 Streamlines & Velocity Comets around Obstacles
  // =========================================================================
  function flowField(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    var o = opts || {};
    var T = themeTokens(o);
    var mode = String(o.mode || 'obstacle').toLowerCase(); // 'obstacle'|'wind'|'vortex'|'dipole'|'channel'
    var title = o.title || 'Mô phỏng Trường Dòng chảy & Vận tốc (RK2)';
    var subtitle = o.subtitle || (mode === 'vortex' ? 'Trường Xoáy' : mode === 'dipole' ? 'Nguồn → Đích' : mode === 'channel' ? 'Hiệu ứng Venturi' : 'Dòng khí động học quanh vật cản');
    var obstacles = Array.isArray(o.obstacles) && o.obstacles.length ? o.obstacles
      : mode === 'vortex' || mode === 'dipole' ? []
      : [{ x: 0.44, y: 0.52, r: 0.11, label: o.obstacleLabel || 'Khối công trình' }];
    var zones = Array.isArray(o.zones) ? o.zones : [];

    var cv = setupResponsiveCanvas(host, 580, 350);
    var ctx = cv.ctx, W = cv.w, H = cv.h;

    // Velocity ramp (from flow-field/STYLE.md: ink -> slate -> teal -> ochre -> vermilion)
    var ramp = T.dark
      ? [[56, 189, 248], [45, 212, 191], [250, 204, 21], [249, 115, 22], [244, 63, 94]]
      : [[38, 44, 56], [46, 108, 128], [158, 104, 40], [196, 108, 38], [200, 58, 36]];

    function rampColor(speedNorm, alpha) {
      var u = clamp01(speedNorm) * (ramp.length - 1);
      var i = Math.min(ramp.length - 2, Math.floor(u));
      var f = u - i;
      var c0 = ramp[i], c1 = ramp[i + 1];
      return 'rgba(' +
        Math.round(lerp(c0[0], c1[0], f)) + ',' +
        Math.round(lerp(c0[1], c1[1], f)) + ',' +
        Math.round(lerp(c0[2], c1[2], f)) + ',' + alpha.toFixed(3) + ')';
    }

    // Analytical physical vector field [vx, vy, speed] in normalized [0..1] coords
    function fieldAt(nx, ny) {
      var vx = 1.0, vy = 0.0;
      if (mode === 'vortex') {
        var dx = nx - 0.5, dy = ny - 0.52;
        var r = Math.hypot(dx, dy) + 0.03;
        var tang = 1.45 * (r / (r * r + 0.025));
        vx = -dy / r * tang - dx * 0.25;
        vy = dx / r * tang - dy * 0.25;
      } else if (mode === 'dipole') {
        var s1x = nx - 0.25, s1y = ny - 0.52, r1 = s1x * s1x + s1y * s1y + 0.008;
        var s2x = nx - 0.75, s2y = ny - 0.52, r2 = s2x * s2x + s2y * s2y + 0.008;
        vx = s1x / r1 - s2x / r2;
        vy = s1y / r1 - s2y / r2;
        var mag = Math.hypot(vx, vy) || 1;
        var sc = Math.min(2.2, mag * 0.14);
        vx = (vx / mag) * sc;
        vy = (vy / mag) * sc;
      } else if (mode === 'channel') {
        // Venturi constriction in middle
        var pinch = Math.exp(-Math.pow((nx - 0.5) / 0.18, 2));
        var halfH = 0.42 - 0.18 * pinch;
        var dyc = ny - 0.52;
        var speedBoost = 0.42 / Math.max(0.18, halfH);
        vx = speedBoost;
        vy = -dyc * (nx - 0.5) * 4.5 * pinch;
      } else {
        // Potential flow around circular/rectangular obstacles + leeward wake slowdown
        vx = 1.0; vy = 0.0;
        for (var k = 0; k < obstacles.length; k++) {
          var ob = obstacles[k];
          var ox = ob.x !== undefined ? ob.x : 0.44;
          var oy = ob.y !== undefined ? ob.y : 0.52;
          var R = ob.r !== undefined ? ob.r : 0.11;
          var ddx = nx - ox, ddy = ny - oy;
          var r2 = ddx * ddx + ddy * ddy + 1e-4;
          var R2 = R * R;
          // Doublet potential deflection around cylinder
          var factor = R2 / (r2 * r2);
          vx -= (ddx * ddx - ddy * ddy) * factor * R2 * 6.5;
          vy -= (2 * ddx * ddy) * factor * R2 * 6.5;
          // Gentle leeward recirculation wake behind obstacle
          if (ddx > 0 && ddx < R * 2.8 && Math.abs(ddy) < R * 1.15) {
            vx *= 0.48 + 0.52 * (ddx / (R * 2.8));
          }
        }
      }
      var spd = Math.hypot(vx, vy);
      return [vx, vy, spd];
    }

    // Pre-integrate fixed deterministic RK2 streamlines (flicker-free!)
    var streamlines = [];
    var cols = 14, rows = 9, NS = 16, step = 0.015;
    for (var j = 0; j < rows; j++) {
      for (var i = 0; i < cols; i++) {
        var sx = (i + 0.2 + 0.6 * hash3(i, j, 1)) / cols;
        var sy = 0.16 + ((j + 0.2 + 0.6 * hash3(j, i, 7)) / rows) * 0.78;
        var pts = [], spds = [], tofs = [];
        var px = sx, py = sy;
        // Backward half
        var backPts = [], backSpds = [];
        for (var b = 0; b < NS; b++) {
          var v1 = fieldAt(px, py);
          var s1 = v1[2] || 1e-5;
          var hm = step * Math.min(1, s1 / 0.45);
          var mx = px - (v1[0] / s1) * hm * 0.5, my = py - (v1[1] / s1) * hm * 0.5;
          var v2 = fieldAt(mx, my);
          var s2 = v2[2] || 1e-5;
          px -= (v2[0] / s2) * hm; py -= (v2[1] / s2) * hm;
          backPts.push([px, py]); backSpds.push(s2);
        }
        for (var r = backPts.length - 1; r >= 0; r--) { pts.push(backPts[r]); spds.push(backSpds[r]); }
        pts.push([sx, sy]); spds.push(fieldAt(sx, sy)[2]);
        px = sx; py = sy;
        for (var f = 0; f < NS; f++) {
          var fv1 = fieldAt(px, py);
          var fs1 = fv1[2] || 1e-5;
          var fhm = step * Math.min(1, fs1 / 0.45);
          var fmx = px + (fv1[0] / fs1) * fhm * 0.5, fmy = py + (fv1[1] / fs1) * fhm * 0.5;
          var fv2 = fieldAt(fmx, fmy);
          var fs2 = fv2[2] || 1e-5;
          px += (fv2[0] / fs2) * fhm; py += (fv2[1] / fs2) * fhm;
          pts.push([px, py]); spds.push(fs2);
        }
        var acc = 0;
        tofs.push(0);
        for (var t = 1; t < pts.length; t++) {
          var d = Math.hypot(pts[t][0] - pts[t - 1][0], pts[t][1] - pts[t - 1][1]);
          acc += d / Math.pow(Math.max(0.25, spds[t]), 0.65);
          tofs.push(acc);
        }
        streamlines.push({ pts: pts, spds: spds, tofs: tofs, phase: hash3(i, j, 77) });
      }
    }

    emitSfxCues([{ p: 0.08, type: 'whoosh' }]);

    function setProgress(p) {
      var cl = clamp01(p);
      var phi = cl * 2.4;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = T.bg;
      ctx.fillRect(0, 0, W, H);

      // Faint technical grid
      ctx.strokeStyle = T.dark ? 'rgba(148,163,184,0.08)' : 'rgba(30,36,43,0.06)';
      ctx.lineWidth = 1;
      for (var gx = 32; gx < W; gx += 32) { ctx.beginPath(); ctx.moveTo(gx, 40); ctx.lineTo(gx, H - 24); ctx.stroke(); }
      for (var gy = 48; gy < H - 20; gy += 32) { ctx.beginPath(); ctx.moveTo(16, gy); ctx.lineTo(W - 16, gy); ctx.stroke(); }

      // Venturi channel walls if channel mode
      if (mode === 'channel') {
        ctx.fillStyle = T.dark ? 'rgba(30,41,59,0.75)' : 'rgba(148,163,184,0.22)';
        ctx.beginPath();
        ctx.moveTo(0, 40);
        for (var xk = 0; xk <= 40; xk++) {
          var nx = xk / 40;
          var pinch = Math.exp(-Math.pow((nx - 0.5) / 0.18, 2));
          ctx.lineTo(nx * W, (0.52 - (0.42 - 0.18 * pinch)) * H);
        }
        ctx.lineTo(W, 40); ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (var xk2 = 0; xk2 <= 40; xk2++) {
          var nx2 = xk2 / 40;
          var pinch2 = Math.exp(-Math.pow((nx2 - 0.5) / 0.18, 2));
          ctx.lineTo(nx2 * W, (0.52 + (0.42 - 0.18 * pinch2)) * H);
        }
        ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
      }

      // Draw streamlines: engraved base line + animated velocity-comet head
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      var reveal = eo(seg(cl, 0, 0.28));
      for (var sIdx = 0; sIdx < streamlines.length; sIdx++) {
        var sl = streamlines[sIdx];
        var pts = sl.pts, spds = sl.spds, tofs = sl.tofs;
        var nPts = pts.length;
        for (var k = 0; k < nPts - 1; k++) {
          var sFrac = (k + 0.5) / (nPts - 1);
          var taper = Math.pow(Math.sin(Math.PI * sFrac), 0.75) * reveal;
          if (taper < 0.04) continue;
          var spdNorm = clamp01((spds[k] - 0.45) / 1.45);
          var x0 = pts[k][0] * W, y0 = pts[k][1] * H;
          var x1 = pts[k + 1][0] * W, y1 = pts[k + 1][1] * H;
          if (y0 < 40 || y1 < 40 || y0 > H - 22 || y1 > H - 22) continue;
          // Base engraved streamline
          ctx.strokeStyle = rampColor(spdNorm, 0.24 * taper);
          ctx.lineWidth = 1.1;
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
          // Comet pulse traveling at local speed
          var phase = ((tofs[k] * 2.8 - phi) + sl.phase) % 1;
          if (phase < 0) phase += 1;
          if (phase < 0.36) {
            var comet = Math.pow(phase / 0.36, 1.35) * taper;
            ctx.strokeStyle = rampColor(spdNorm, 0.86 * comet);
            ctx.lineWidth = 1.6 + 1.5 * (phase / 0.36);
            ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
          }
        }
      }

      // Draw obstacles cleanly on top of lines (architectural massing blocks / piers)
      obstacles.forEach(function (ob) {
        var ox = (ob.x !== undefined ? ob.x : 0.44) * W;
        var oy = (ob.y !== undefined ? ob.y : 0.52) * H;
        var R = (ob.r !== undefined ? ob.r : 0.11) * Math.min(W, H);
        ctx.save();
        ctx.fillStyle = T.dark ? '#1E293B' : '#FFFFFF';
        ctx.strokeStyle = T.ink;
        ctx.lineWidth = 2.2;
        if (ob.shape === 'circle') {
          ctx.beginPath(); ctx.arc(ox, oy, R, 0, TAU); ctx.fill(); ctx.stroke();
        } else {
          var rw = R * 1.75, rh = R * 1.45;
          ctx.fillRect(ox - rw / 2, oy - rh / 2, rw, rh);
          ctx.strokeRect(ox - rw / 2, oy - rh / 2, rw, rh);
          // 45-deg architectural section hatch inside obstacle
          ctx.save();
          ctx.beginPath(); ctx.rect(ox - rw / 2, oy - rh / 2, rw, rh); ctx.clip();
          ctx.strokeStyle = T.dark ? 'rgba(148,163,184,0.3)' : 'rgba(30,36,43,0.22)';
          ctx.lineWidth = 1;
          for (var hx = -rh; hx < rw + rh; hx += 8) {
            ctx.beginPath(); ctx.moveTo(ox - rw / 2 + hx, oy + rh / 2); ctx.lineTo(ox - rw / 2 + hx + rh, oy - rh / 2); ctx.stroke();
          }
          ctx.restore();
        }
        if (ob.label) {
          var obTxt = clipText(ob.label, 18);
          ctx.font = '800 10.5px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif';
          var obTw = ctx.measureText(obTxt).width + 14;
          ctx.fillStyle = T.dark ? 'rgba(15,23,42,0.92)' : 'rgba(255,255,255,0.95)';
          ctx.strokeStyle = T.border;
          ctx.lineWidth = 1.2;
          if (ctx.roundRect) {
            ctx.beginPath(); ctx.roundRect(ox - obTw / 2, oy - 10, obTw, 20, 5); ctx.fill(); ctx.stroke();
          } else {
            ctx.fillRect(ox - obTw / 2, oy - 10, obTw, 20);
          }
          ctx.fillStyle = T.ink;
          ctx.textAlign = 'center';
          ctx.fillText(obTxt, ox, oy + 3.5);
        }
        ctx.restore();
      });

      // Dipole source/sink poles if dipole mode
      if (mode === 'dipole') {
        [[0.25, 0.52, '+', T.palette[4]], [0.75, 0.52, '−', T.palette[0]]].forEach(function (pt) {
          ctx.beginPath(); ctx.arc(pt[0] * W, pt[1] * H, 15, 0, TAU);
          ctx.fillStyle = pt[3]; ctx.fill();
          ctx.fillStyle = '#FFFFFF'; ctx.font = '900 16px sans-serif'; ctx.textAlign = 'center';
          ctx.fillText(pt[2], pt[0] * W, pt[1] * H + 5.5);
        });
      }

      // Optional annotated zone callouts
      zones.slice(0, 3).forEach(function (z, zi) {
        var vis = eo(seg(cl, 0.25 + zi * 0.16, 0.45 + zi * 0.16));
        if (vis <= 0.02) return;
        var zx = (z.x !== undefined ? z.x : (0.28 + zi * 0.26)) * W;
        var zy = (z.y !== undefined ? z.y : 0.26) * H;
        ctx.save();
        ctx.globalAlpha = vis;
        ctx.font = '700 10.5px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif';
        var tw = ctx.measureText(clipText(z.label, 22)).width + 16;
        ctx.fillStyle = T.card;
        ctx.strokeStyle = T.border;
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.roundRect(zx - tw / 2, zy - 12, tw, 22, 6); ctx.fill(); ctx.stroke();
        ctx.fillStyle = T.ink; ctx.textAlign = 'center';
        ctx.fillText(clipText(z.label, 22), zx, zy + 3);
        ctx.restore();
      });

      // Header bar + legend ramp at bottom
      ctx.fillStyle = T.muted;
      ctx.font = '700 10px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif';
      ctx.textAlign = 'right';
      var subShown = clipText(subtitle, 28);
      var subW = subShown ? ctx.measureText(subShown).width : 0;
      ctx.fillText(subShown, W - 16, 23);

      ctx.fillStyle = T.ink;
      ctx.font = '800 12.5px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif';
      ctx.textAlign = 'left';
      var maxFlowTitlePx = Math.max(96, W - 44 - subW);
      var flowTitle = clipText(title, 44);
      while (flowTitle.length > 10 && ctx.measureText(flowTitle).width > maxFlowTitlePx) {
        flowTitle = clipText(title, flowTitle.length - 3);
      }
      ctx.fillText(flowTitle, 16, 24);

      // Legend ramp bar
      var lx = 16, ly = H - 15, lw = 110;
      ctx.fillStyle = T.muted; ctx.textAlign = 'left'; ctx.font = '700 9.5px sans-serif';
      var lowTxt = o.lowLabel || 'Chậm';
      ctx.fillText(lowTxt, lx, ly + 2);
      var barX = lx + ctx.measureText(lowTxt).width + 8;
      for (var ri = 0; ri < 22; ri++) {
        ctx.fillStyle = rampColor(ri / 21, 0.92);
        ctx.fillRect(barX + (ri / 22) * lw, ly - 4, lw / 22 + 0.8, 6);
      }
      ctx.fillStyle = T.muted; ctx.textAlign = 'left';
      ctx.fillText(o.highLabel || 'Nhanh / Áp suất cao', barX + lw + 8, ly + 2);
    }

    setProgress(0.75);
    return { setProgress: setProgress, update: setProgress };
  }

  // =========================================================================
  // 5. SimViz.agentSim — Deterministic Agent-Based Sim -> "Agents into Chart"
  // =========================================================================
  function agentSim(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    var o = opts || {};
    var T = themeTokens(o);
    var title = o.title || (host.closest('.h5-stage') ? '' : 'Phân bố đầu kỳ và cuối kỳ');
    if (!Array.isArray(o.groups) || !o.groups.length || o.groups.length > 4) {
      throw quantityError('SimViz.agentSim: cần từ 1 đến 4 nhóm có tỷ lệ đầu và cuối trong nguồn.');
    }
    var groups = o.groups.map(function (g, i) {
      var start = simNumber(g.startPct !== undefined ? g.startPct : g.start);
      var end = simNumber(g.endPct !== undefined ? g.endPct : g.end);
      if (![start,end].every(function (v) { return Number.isFinite(v) && v >= 0 && v <= 100; })) {
        throw quantityError('SimViz.agentSim: mỗi tỷ lệ phải nằm trong khoảng 0–100%.');
      }
      return {label:g.label || g.name || ('Nhóm ' + (i+1)),color:resolveSimColor(g.color,T,i),startW:start,endW:end};
    });
    var totalStart = groups.reduce(function (s, g) { return s + g.startW; }, 0);
    var totalEnd = groups.reduce(function (s, g) { return s + g.endW; }, 0);
    if (Math.abs(totalStart-100)>1e-8 || Math.abs(totalEnd-100)>1e-8) {
      throw quantityError('SimViz.agentSim: tổng tỷ lệ ở mỗi thời điểm phải bằng 100%.');
    }
    var N = o.count == null ? 44 : simNumber(o.count);
    if (!Number.isInteger(N) || N < 1 || N > 512) throw quantityError('SimViz.agentSim: hỗ trợ từ 1 đến 512 chấm minh họa.');
    var rng = mulberry(o.seed == null ? 42 : Number(o.seed));
    function allocate(field,total) {
      var shares = groups.map(function (group) { return N * group[field] / total; });
      var counts = shares.map(Math.floor);
      var remaining = N - counts.reduce(function (a,b) { return a+b; },0);
      var order = shares.map(function (s,i) { return {i:i,remainder:s-counts[i]}; })
        .sort(function (a,b) { return b.remainder-a.remainder || a.i-b.i; });
      for (var i=0; i<remaining; i++) counts[order[i].i]++;
      return counts;
    }
    var startCounts = allocate('startW', totalStart);
    var endCounts = allocate('endW', totalEnd);

    var startIds = [], endIds = [];
    startCounts.forEach(function (c, gi) { for (var k = 0; k < c; k++) startIds.push(gi); });
    endCounts.forEach(function (c, gi) { for (var k = 0; k < c; k++) endIds.push(gi); });

    // Pre-record 40 simulation ticks (pure deterministic trajectory from filmsim.js)
    var STEPS = 40;
    var agents = [];
    for (var i = 0; i < N; i++) {
      var x = 0.1 + rng() * 0.8;
      var y = 0.2 + rng() * 0.62;
      var ang = rng() * TAU;
      var spd = 0.012 + rng() * 0.014;
      var switchAt = startIds[i] !== endIds[i] ? (0.14 + rng() * 0.44) : 2.0;
      var traj = [[x, y]];
      for (var st = 1; st <= STEPS; st++) {
        ang += (rng() - 0.5) * 0.65;
        x += Math.cos(ang) * spd;
        y += Math.sin(ang) * spd;
        if (x < 0.08 || x > 0.92) { ang = Math.PI - ang; x = clamp(x, 0.08, 0.92); }
        if (y < 0.18 || y > 0.82) { ang = -ang; y = clamp(y, 0.18, 0.82); }
        traj.push([x, y]);
      }
      agents.push({ id: i, g0: startIds[i], g1: endIds[i], switchAt: switchAt, traj: traj, phase: rng() * TAU });
    }

    host.setAttribute('data-agent-distribution','');
    if (!document.querySelector('style[data-agent-layout]')) {
      var style = document.createElement('style');
      style.setAttribute('data-agent-layout','');
      style.textContent = '@media(max-aspect-ratio:1/1){body .h5-stage .h5-body>.st-canvas[data-agent-distribution]{height:52vh!important;min-height:52vh!important;max-height:58vh!important;flex-shrink:0}}';
      document.head.appendChild(style);
    }
    var cv = setupResponsiveCanvas(host, 580, 350);
    var ctx = cv.ctx;
    // The player renders a high-resolution iframe and scales it down on phones.
    var logicalWidth = global.matchMedia('(max-aspect-ratio:1/1)').matches ? 340 : 640;
    var zoom = Math.max(1, Math.min(cv.w / logicalWidth, cv.h / 250));
    var W = cv.w / zoom, H = cv.h / zoom;
    ctx.scale(zoom,zoom);

    // Assign final chart bar slots ("Pips into the Chart" — responsive row width & vertical pitch so 9:16 bins NEVER touch the upper trend box!)
    var colSlots = groups.map(function () { return 0; });
    var chartMarginX = 44, chartW = W - chartMarginX * 2;
    var colW = chartW / groups.length;
    var gy0 = title ? 70 : 48;
    var gh = Math.max(46, (H - gy0 - 55) * 0.46);
    var tsBoxBottom = gy0 + gh + 14;
    var baseChartY = H - 43;
    var availBinH = Math.max(26, baseChartY - tsBoxBottom - 38);
    var maxGroupCount = Math.max.apply(null, endCounts);
    var colRoom = Math.max(12,colW - 12);
    var perRow = Math.max(1, Math.min(maxGroupCount, Math.ceil(Math.sqrt(maxGroupCount * colRoom / availBinH))));
    var cell = Math.min(21, colRoom / perRow, availBinH / Math.ceil(maxGroupCount / perRow));
    var colPitchX = cell, rowPitchY = cell;
    var dotScale = Math.min(1.38, cell / 14);
    agents.forEach(function (ag) {
      var gi = ag.g1;
      var slotIdx = colSlots[gi]++;
      var c = slotIdx % perRow;
      var r = Math.floor(slotIdx / perRow);
      var colCenter = chartMarginX + gi * colW + colW / 2;
      ag.chartX = colCenter - ((perRow - 1) * colPitchX) / 2 + c * colPitchX;
      ag.chartY = baseChartY - 11 - r * rowPitchY;
    });

    // Precompute smooth percentage time-series over 24 samples so upper arena displays live evolution curves as agents form the chart!
    var TS_SAMPLES = 24;
    var tsHistory = [];
    for (var ts = 0; ts <= TS_SAMPLES; ts++) {
      var frac = (ts / TS_SAMPLES) * 0.64;
      var counts = groups.map(function () { return 0; });
      agents.forEach(function (ag) {
        counts[frac >= ag.switchAt ? ag.g1 : ag.g0]++;
      });
      tsHistory.push(counts.map(function (c) { return c / N; }));
    }

    emitSfxCues([{ p: 0.15, type: 'pop' }, { p: 0.66, type: 'whoosh' }, { p: 0.84, type: 'chime' }]);

    function setProgress(p) {
      var cl = clamp01(p);
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = T.bg;
      ctx.fillRect(0, 0, W, H);

      // Printed lab paper grid
      ctx.strokeStyle = T.dark ? 'rgba(148,163,184,0.09)' : 'rgba(30,36,43,0.065)';
      ctx.lineWidth = 1;
      for (var gx = 28; gx < W; gx += 28) { ctx.beginPath(); ctx.moveTo(gx, 40); ctx.lineTo(gx, H - 16); ctx.stroke(); }
      for (var gy = 40; gy < H - 16; gy += 28) { ctx.beginPath(); ctx.moveTo(16, gy); ctx.lineTo(W - 16, gy); ctx.stroke(); }

      // Phase transition into chart (cl: 0.64 -> 0.86)
      var chartT = eio(seg(cl, 0.64, 0.86));
      var simFrac = clamp01(cl / 0.66) * STEPS;
      var s0 = Math.min(STEPS - 1, Math.floor(simFrac));
      var sf = simFrac - s0;

      // Printed bar column frames + synchronized live time-series trend curve appear as chartT rises
      if (chartT > 0.02) {
        ctx.save();
        ctx.globalAlpha = chartT;

        // Upper synchronized evolution curve panel (sized proportionally to H so bottom bins stay cleanly separated on 16:9 & 9:16!)
        var gx0 = chartMarginX, gw = chartW;
        ctx.fillStyle = T.dark ? 'rgba(15,23,42,0.58)' : 'rgba(255,255,255,0.68)';
        ctx.strokeStyle = T.border;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.roundRect(gx0 - 8, gy0 - 4, gw + 16, gh + 18, 10); ctx.fill(); ctx.stroke();
        ctx.fillStyle = T.muted;
        ctx.font = '700 9.5px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('Diễn biến của ' + N + ' chấm minh họa', gx0 + 2, gy0 + 10, gw-4);
        // Horizontal guide lines (25%, 50%, 75%)
        [0.25, 0.5, 0.75].forEach(function (lv) {
          var ly = gy0 + gh - lv * (gh - 22);
          ctx.strokeStyle = T.dark ? 'rgba(148,163,184,0.12)' : 'rgba(30,36,43,0.09)';
          ctx.beginPath(); ctx.moveTo(gx0, ly); ctx.lineTo(gx0 + gw, ly); ctx.stroke();
        });
        var maxSample = Math.max(1, Math.round(TS_SAMPLES * clamp01(cl / 0.84)));
        groups.forEach(function (gr, gi) {
          ctx.strokeStyle = gr.color;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          for (var si = 0; si <= maxSample; si++) {
            var tx = gx0 + (si / TS_SAMPLES) * gw;
            var ty = gy0 + gh - tsHistory[si][gi] * (gh - 24);
            if (si === 0) ctx.moveTo(tx, ty); else ctx.lineTo(tx, ty);
          }
          ctx.stroke();
          var lastX = gx0 + (maxSample / TS_SAMPLES) * gw;
          var lastY = gy0 + gh - tsHistory[maxSample][gi] * (gh - 24);
          ctx.fillStyle = gr.color;
          ctx.beginPath(); ctx.arc(lastX, lastY, 3.6, 0, TAU); ctx.fill();
        });

        ctx.strokeStyle = T.border;
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(chartMarginX - 10, baseChartY); ctx.lineTo(W - chartMarginX + 10, baseChartY); ctx.stroke();
        groups.forEach(function (gr, gi) {
          var cx = chartMarginX + gi * colW + colW / 2;
          var rowsUsed = Math.ceil(endCounts[gi] / perRow);
          var bh = rowsUsed * rowPitchY + 13;
          var bw = perRow * colPitchX + 14;
          ctx.fillStyle = T.dark ? 'rgba(255,255,255,0.04)' : 'rgba(30,36,43,0.04)';
          ctx.strokeStyle = gr.color;
          ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.roundRect(cx - bw / 2, baseChartY - bh, bw, bh, 8); ctx.fill(); ctx.stroke();
          // Column label below baseline + computed % on top
          ctx.fillStyle = T.ink;
          ctx.font = '800 10.5px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(gr.label, cx, baseChartY + 14, colRoom);
          ctx.fillText(endCounts[gi] + '/' + N + ' chấm', cx, baseChartY + 29, colRoom);
          var pct = gr.endW;
          ctx.fillStyle = gr.color;
          ctx.font = '900 12px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif';
          ctx.fillText(gr.startW + '% → ' + pct + '%', cx, baseChartY - bh - 6, colRoom);
        });
        ctx.restore();
      }

      // Draw every Pip agent (with cute round body + eyes + contact shadow + smooth hop!)
      var liveCounts = groups.map(function () { return 0; });
      agents.forEach(function (ag) {
        var curGroup = cl >= ag.switchAt ? ag.g1 : ag.g0;
        liveCounts[curGroup]++;
        var col = groups[curGroup].color;
        var sx = lerp(ag.traj[s0][0], ag.traj[s0 + 1][0], sf) * W;
        var sy = lerp(ag.traj[s0][1], ag.traj[s0 + 1][1], sf) * H;
        var px = lerp(sx, ag.chartX, chartT);
        var py = lerp(sy, ag.chartY, chartT);
        var hop = (1 - chartT) * Math.abs(Math.sin(cl * 26 + ag.phase)) * 3.2;

        ctx.save();
        ctx.translate(px,py);
        var scale = lerp(1,dotScale,chartT);
        ctx.scale(scale,scale);
        px=0; py=0;
        // Ground contact shadow
        ctx.fillStyle = T.dark ? 'rgba(0,0,0,0.4)' : 'rgba(38,42,59,0.16)';
        ctx.beginPath(); ctx.ellipse(px, py + 5.5, 5.2, 2.2, 0, 0, TAU); ctx.fill();

        // Rounded "Pip" body
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(px, py - hop, 5.6, 0, TAU); ctx.fill();
        // Tiny highlight & ink eyes
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath(); ctx.arc(px - 1.8, py - hop - 2.2, 1.6, 0, TAU); ctx.fill();
        ctx.fillStyle = '#1E242B';
        ctx.beginPath(); ctx.arc(px - 1.7, py - hop - 0.3, 0.95, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(px + 1.7, py - hop - 0.3, 0.95, 0, TAU); ctx.fill();
        ctx.restore();
      });

      // Header + live legend pill counts (draw right-hand pills first, then fit left title dynamically so 16:9 & 9:16 never collide!)
      ctx.textAlign = 'center';
      ctx.font = '800 13px system-ui,sans-serif';
      ctx.fillStyle = T.ink;
      ctx.fillText(title,W/2,18,W-24);
      var slot = (W-20)/groups.length;
      groups.forEach(function (gr,gi) {
        var share = cl === 0 ? gr.startW + '%' : cl >= 0.64 ? gr.endW + '%' : liveCounts[gi] + '/' + N;
        var left = 10 + gi * slot;
        ctx.fillStyle = T.card;
        ctx.strokeStyle = gr.color;
        ctx.beginPath(); ctx.roundRect(left+2,title?29:7,slot-4,23,10); ctx.fill(); ctx.stroke();
        ctx.fillStyle = T.ink;
        ctx.font = '700 11px system-ui,sans-serif';
        ctx.fillText(gr.label + ': ' + share,left+slot/2,title?44:22,slot-12);
      });
    }

    setProgress(0.88);
    return { setProgress: setProgress, update: setProgress, animate: setProgress };
  }

  // =========================================================================
  // 6. SimViz.metroMap — Octilinear 0/45/90 Network + Glowing Pen + 8-Dir Labels
  // =========================================================================
  function metroMap(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    var o = opts || {};
    var T = themeTokens(o);
    var title = o.title || 'Sơ đồ Mạng lưới Đa tuyến (Octilinear 45°)';
    var rawLines = Array.isArray(o.lines) && o.lines.length ? o.lines
      : [
          { name: 'Tuyến Chính', stations: ['Khởi tạo', 'Xác thực', 'Trung tâm Xử lý', 'Hoàn tất'] },
          { name: 'Tuyến Bổ trợ', stations: ['Kiểm tra Rủi ro', 'Trung tâm Xử lý', 'Lưu trữ & Báo cáo'] },
        ];
    var lines = rawLines.slice(0, 3);
    var vbW = 580, vbH = 350;

    host.innerHTML = '';
    var svg = el('svg', {
      viewBox: '0 0 ' + vbW + ' ' + vbH,
      width: '100%', height: '100%',
      preserveAspectRatio: 'xMidYMid meet',
      style: 'display:block;width:100%;height:100%;border-radius:12px;background:' + T.bg + ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });

    svg.appendChild(el('text', { x: 18, y: 24, fill: T.ink, 'font-size': '13', 'font-weight': '800' }, clipText(title, 54)));

    // Build unified station registry (detect shared interchanges automatically by normalized name!)
    var stMap = {};
    var stList = [];
    function normKey(s) { return String(s || '').trim().toLowerCase(); }

    // Detect custom coordinate scale across all lines: unit (0..1), percentage (0..100), or viewBox pixels (>105)
    var maxRawCoord = 0;
    lines.forEach(function (ln) {
      var arr = Array.isArray(ln.stations) ? ln.stations : (Array.isArray(ln.stops) ? ln.stops : []);
      arr.slice(0, 6).forEach(function (st) {
        if (st && typeof st === 'object') {
          if (Number.isFinite(Number(st.x))) maxRawCoord = Math.max(maxRawCoord, Math.abs(Number(st.x)));
          if (Number.isFinite(Number(st.y))) maxRawCoord = Math.max(maxRawCoord, Math.abs(Number(st.y)));
        }
      });
    });
    var coordScale = maxRawCoord > 0 && maxRawCoord <= 1.5 ? 'unit' : (maxRawCoord <= 105 ? 'pct' : 'px');

    lines.forEach(function (ln, lIdx) {
      var arr = Array.isArray(ln.stations) ? ln.stations : (Array.isArray(ln.stops) ? ln.stops : []);
      var cnt = Math.max(2, arr.length);
      var yBase = lines.length === 1 ? 190 : lIdx === 0 ? 150 : lIdx === 1 ? 236 : 296;
      arr.slice(0, 6).forEach(function (st, sIdx) {
        var label = typeof st === 'string' ? st : (st.label || st.name || ('Trạm ' + (sIdx + 1)));
        var key = normKey(label);
        if (!stMap[key]) {
          var hasCustomX = st && typeof st === 'object' && Number.isFinite(Number(st.x));
          var hasCustomY = st && typeof st === 'object' && Number.isFinite(Number(st.y));
          var rawX = hasCustomX ? Number(st.x) : NaN;
          var rawY = hasCustomY ? Number(st.y) : NaN;
          var pctX = coordScale === 'unit' ? rawX * 100 : rawX;
          var pctY = coordScale === 'unit' ? rawY * 100 : rawY;
          var sx = hasCustomX
            ? (coordScale !== 'px' ? (64 + (clamp(pctX, 4, 96) / 100) * 452) : clamp(rawX, 54, vbW - 54))
            : (72 + (sIdx / Math.max(1, cnt - 1)) * 436);
          var sy = hasCustomY
            ? (coordScale !== 'px' ? (76 + (clamp(pctY, 6, 94) / 100) * 240) : clamp(rawY, 72, vbH - 28))
            : yBase;
          stMap[key] = { id: uid('st'), key: key, label: label, x: sx, y: sy, lines: [] };
          stList.push(stMap[key]);
        }
        if (stMap[key].lines.indexOf(lIdx) < 0) stMap[key].lines.push(lIdx);
      });
    });

    // Build octilinear (0/45/90 deg) rounded SVG path for each line
    function expandOctilinear(pts) {
      var out = [pts[0]];
      for (var i = 1; i < pts.length; i++) {
        var a = out[out.length - 1], b = pts[i];
        var dx = b[0] - a[0], dy = b[1] - a[1], ax = Math.abs(dx), ay = Math.abs(dy);
        if (ax > 2 && ay > 2 && Math.abs(ax - ay) > 2) {
          var d = Math.min(ax, ay);
          out.push([b[0] - Math.sign(dx) * d, b[1] - Math.sign(dy) * d]);
        }
        out.push(b);
      }
      return out;
    }

    function roundedPathD(pts, r) {
      if (pts.length < 2) return '';
      var d = 'M' + pts[0][0].toFixed(1) + ',' + pts[0][1].toFixed(1);
      for (var i = 1; i < pts.length - 1; i++) {
        var a = pts[i - 1], b = pts[i], c = pts[i + 1];
        var l1 = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        var l2 = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1;
        var rr = Math.min(r, l1 * 0.42, l2 * 0.42);
        var p1 = [b[0] - ((b[0] - a[0]) / l1) * rr, b[1] - ((b[1] - a[1]) / l1) * rr];
        var p2 = [b[0] + ((c[0] - b[0]) / l2) * rr, b[1] + ((c[1] - b[1]) / l2) * rr];
        d += ' L' + p1[0].toFixed(1) + ',' + p1[1].toFixed(1) + ' Q' + b[0].toFixed(1) + ',' + b[1].toFixed(1) + ' ' + p2[0].toFixed(1) + ',' + p2[1].toFixed(1);
      }
      var last = pts[pts.length - 1];
      return d + ' L' + last[0].toFixed(1) + ',' + last[1].toFixed(1);
    }

    var trackLayer = el('g');
    var stopLayer = el('g');
    var labelLayer = el('g');
    svg.appendChild(trackLayer);
    svg.appendChild(stopLayer);
    svg.appendChild(labelLayer);

    var lineAnims = [];
    var allSegs = [];
    var sfx = [];

    lines.forEach(function (ln, lIdx) {
      var col = resolveSimColor(ln.color, T, lIdx);
      var arr = Array.isArray(ln.stations) ? ln.stations : (Array.isArray(ln.stops) ? ln.stops : []);
      var rawPts = arr.slice(0, 6).map(function (st) {
        var s = stMap[normKey(typeof st === 'string' ? st : (st.label || st.name || ''))];
        return s ? [s.x, s.y] : [100, 180];
      });
      if (rawPts.length < 2) return;
      var octPts = expandOctilinear(rawPts);
      for (var si = 0; si < octPts.length - 1; si++) {
        allSegs.push([octPts[si][0], octPts[si][1], octPts[si + 1][0], octPts[si + 1][1]]);
      }
      var dStr = roundedPathD(octPts, 18);
      var path = el('path', {
        d: dStr, fill: 'none', stroke: col, 'stroke-width': '6.5',
        'stroke-linecap': 'round', 'stroke-linejoin': 'round',
      });
      trackLayer.appendChild(path);
      var len = 400;
      try { len = Math.max(40, path.getTotalLength()); } catch (_) {}
      path.setAttribute('stroke-dasharray', String(len));

      // Glowing pen tip + moving transit capsule
      var pen = el('g', { opacity: '0' });
      pen.appendChild(el('circle', { r: '12', fill: col, opacity: '0.28' }));
      pen.appendChild(el('circle', { r: '5.5', fill: '#FFFFFF', stroke: col, 'stroke-width': '2.5' }));
      trackLayer.appendChild(pen);

      var train = el('rect', { x: -8, y: -3.5, width: 16, height: 7, rx: 3.5, fill: '#FFFFFF', stroke: T.ink, 'stroke-width': '1.6', opacity: '0' });
      trackLayer.appendChild(train);

      lineAnims.push({ path: path, len: len, pen: pen, train: train, lIdx: lIdx, col: col });
      sfx.push({ p: 0.06 + lIdx * 0.24, type: 'whoosh' });

      // Legend badge row at y=44 below title (guaranteed >= 18px gap before next legend dot)
      var legX = 18 + lIdx * Math.floor(548 / Math.max(1, lines.length));
      var maxLegChars = lines.length >= 3 ? 27 : 38;
      svg.appendChild(el('circle', { cx: legX, cy: 43, r: 4.5, fill: col }));
      svg.appendChild(el('text', { x: legX + 9, y: 46.5, fill: T.sub, 'font-size': '9.8', 'font-weight': '800' }, clipText(ln.name || ('Tuyến ' + (lIdx + 1)), maxLegChars)));
    });

    // Place all station labels once with zero-collision 8-direction scorer
    var labelBoxes = placeLabels8Dir(
      stList.map(function (s) {
        return {
          id: s.id, x: s.x, y: s.y,
          r: s.lines.length > 1 ? 14 : 9,
          w: Math.max(66, Math.min(136, clipText(s.label, 18).length * 6.5 + 12)),
          h: 20,
          label: s.label,
        };
      }),
      allSegs,
      { x0: 12, y0: 42, x1: vbW - 12, y1: vbH - 12 }
    );

    var stopAnims = [];
    stList.forEach(function (st, idx) {
      var isHub = st.lines.length > 1;
      var col = resolveSimColor(lines[st.lines[0]] && lines[st.lines[0]].color, T, st.lines[0]);
      var sg = el('g', { transform: 'translate(' + st.x.toFixed(1) + ',' + st.y.toFixed(1) + ')' });
      var inner = el('g', { transform: 'scale(0)' });
      if (isHub) {
        // Interchange stadium capsule (black-outlined white pill)
        inner.appendChild(el('rect', { x: -13, y: -9, width: 26, height: 18, rx: 9, fill: '#FFFFFF', stroke: T.ink, 'stroke-width': '2.8' }));
        inner.appendChild(el('circle', { cx: -5, cy: 0, r: 3.2, fill: col }));
        inner.appendChild(el('circle', { cx: 5, cy: 0, r: 3.2, fill: T.palette[(st.lines[1] || 1) % T.palette.length] }));
      } else {
        inner.appendChild(el('circle', { r: 6.8, fill: '#FFFFFF', stroke: col, 'stroke-width': '3.2' }));
      }
      sg.appendChild(inner);
      stopLayer.appendChild(sg);

      var lp = labelBoxes[st.id];
      var lg = el('g', { opacity: '0' });
      if (lp) {
        lg.appendChild(el('rect', {
          x: lp.box[0], y: lp.box[1], width: lp.box[2] - lp.box[0], height: lp.box[3] - lp.box[1],
          rx: 5, fill: T.paperHalo,
        }));
        lg.appendChild(el('text', {
          x: lp.x, y: lp.y, 'text-anchor': lp.align,
          fill: T.ink, 'font-size': isHub ? '11.4' : '10.6', 'font-weight': isHub ? '900' : '700',
        }, clipText(st.label, 18)));
      }
      labelLayer.appendChild(lg);
      stopAnims.push({ inner: inner, lg: lg, tStart: 0.06 + (st.lines[0] * 0.14) + (idx / Math.max(1, stList.length)) * 0.24 });
    });

    emitSfxCues(sfx);
    host.appendChild(svg);

    function setProgress(p) {
      var cl = clamp01(p);
      lineAnims.forEach(function (la) {
        var st = 0.04 + la.lIdx * 0.24;
        var draw = eo(seg(cl, st, st + 0.42));
        la.path.setAttribute('opacity', draw > 0.005 ? '1' : '0');
        la.path.setAttribute('stroke-dashoffset', (la.len * (1 - draw)).toFixed(1));
        if (draw > 0.01 && draw < 0.995) {
          try {
            var pt = la.path.getPointAtLength(la.len * draw);
            la.pen.setAttribute('transform', 'translate(' + pt.x.toFixed(1) + ',' + pt.y.toFixed(1) + ')');
            la.pen.setAttribute('opacity', '1');
          } catch (_) {}
        } else {
          la.pen.setAttribute('opacity', '0');
        }
        // Moving capsule once line is mostly drawn
        if (draw >= 0.85) {
          var trFrac = 0.08 + (((cl - st) * 1.35) % 0.84);
          try {
            var tc = la.path.getPointAtLength(la.len * trFrac);
            var tp1 = la.path.getPointAtLength(Math.max(0, la.len * trFrac - 5));
            var tp2 = la.path.getPointAtLength(Math.min(la.len, la.len * trFrac + 5));
            var ang = Math.atan2(tp2.y - tp1.y, tp2.x - tp1.x) * (180 / Math.PI);
            la.train.setAttribute('transform', 'translate(' + tc.x.toFixed(1) + ',' + tc.y.toFixed(1) + ') rotate(' + ang.toFixed(1) + ')');
            la.train.setAttribute('opacity', '1');
          } catch (_) {}
        } else {
          la.train.setAttribute('opacity', '0');
        }
      });

      stopAnims.forEach(function (sa) {
        var loc = seg(cl, sa.tStart, sa.tStart + 0.16);
        var sc = loc <= 0 ? 0 : back(loc, 1.8);
        sa.inner.setAttribute('transform', 'scale(' + Math.max(0, sc).toFixed(3) + ')');
        sa.lg.setAttribute('opacity', eo(loc).toFixed(3));
      });
    }

    setProgress(0.88);
    return { setProgress: setProgress, update: setProgress, animate: setProgress };
  }

  // =========================================================================
  // 7. SimViz.cutawayLine — Fritz Kahn Cutaway Factory Elevation Pipeline
  // =========================================================================
  function cutawayLine(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    var o = opts || {};
    var T = themeTokens(o);
    var title = o.title || 'Mặt cắt Dây chuyền Vận hành Hệ thống';
    var rawStations = Array.isArray(o.stations) && o.stations.length ? o.stations
      : Array.isArray(o.steps) && o.steps.length ? o.steps
      : [
          { label: 'Tiếp nhận Đầu vào', sub: 'Lọc & phân loại', machine: 'gear' },
          { label: 'Buồng Xử lý Lõi', sub: 'Chuyển hóa trạng thái', machine: 'gauge' },
          { label: 'Kiểm định Chất lượng', sub: 'Đo chuẩn & điều tiết', machine: 'gear' },
          { label: 'Xuất Đầu ra', sub: 'Đóng gói & phân phối', machine: 'lamp' },
        ];
    var stations = rawStations.slice(0, 4);
    var n = stations.length;
    var vbW = 580, vbH = 350;

    host.innerHTML = '';
    var svg = el('svg', {
      viewBox: '0 0 ' + vbW + ' ' + vbH,
      width: '100%', height: '100%',
      preserveAspectRatio: 'xMidYMid meet',
      style: 'display:block;width:100%;height:100%;border-radius:12px;background:' + T.bg + ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });

    var ink = T.dark ? '#E2E8F0' : '#1D2030';
    var cavityBg = T.dark ? '#101B33' : '#24345A';
    var roomWall = T.dark ? '#172542' : '#FBF7EE';
    var roomFloor = T.dark ? '#233559' : '#E6DCC8';

    // Outer cutaway shell (Fritz Kahn silhouette cavity!)
    svg.appendChild(el('rect', { x: 14, y: 38, width: vbW - 28, height: vbH - 52, rx: 16, fill: cavityBg, stroke: ink, 'stroke-width': '2.6' }));
    svg.appendChild(el('text', { x: 18, y: 26, fill: T.ink, 'font-size': '13', 'font-weight': '800' }, clipText(title, 48)));

    // Conveyor belt + rollers along bottom of rooms (cleanly below roomBottom=238 so riding cargo y=248..268 never overlaps room frames!)
    var beltY = 274;
    svg.appendChild(el('line', { x1: 30, y1: beltY, x2: vbW - 30, y2: beltY, stroke: '#0F172A', 'stroke-width': '13', 'stroke-linecap': 'round' }));
    svg.appendChild(el('line', { x1: 30, y1: beltY, x2: vbW - 30, y2: beltY, stroke: '#475569', 'stroke-width': '8.5', 'stroke-linecap': 'round' }));
    for (var rx = 44; rx <= vbW - 44; rx += 26) {
      svg.appendChild(el('circle', { cx: rx, cy: beltY, r: 3.4, fill: '#E2E8F0', stroke: '#0F172A', 'stroke-width': '1.2' }));
    }

    // Highlighted color pipe running along top header (ink edge -> color -> masked highlight!)
    var pipeId = uid('pm');
    var defs = el('defs');
    var pipeD = 'M 36 80 L ' + (vbW - 36) + ' 80';
    var mask = el('mask', { id: pipeId });
    mask.appendChild(el('path', { d: pipeD, fill: 'none', stroke: '#FFFFFF', 'stroke-width': '9', 'stroke-linecap': 'round' }));
    defs.appendChild(mask);
    svg.appendChild(defs);
    svg.appendChild(el('path', { d: pipeD, fill: 'none', stroke: '#0F172A', 'stroke-width': '15', 'stroke-linecap': 'round' }));
    svg.appendChild(el('path', { d: pipeD, fill: 'none', stroke: '#2E8D87', 'stroke-width': '10.5', 'stroke-linecap': 'round' }));
    svg.appendChild(el('path', { d: pipeD, fill: 'none', stroke: '#A3D5CE', 'stroke-width': '2.4', transform: 'translate(0,-2.2)', mask: 'url(#' + pipeId + ')' }));

    var gap = 12;
    var roomW = Math.floor((vbW - 56 - gap * (n - 1)) / n);
    var roomY = 96, roomH = 140;
    var stationAnims = [];
    var sfx = [];

    function gearPath(r, teeth) {
      var d = '', total = teeth * 2;
      for (var i = 0; i <= total; i++) {
        var a = (i / total) * TAU;
        var rr = i % 2 ? r : r * 0.78;
        d += (i ? 'L' : 'M') + (Math.cos(a) * rr).toFixed(1) + ',' + (Math.sin(a) * rr).toFixed(1);
      }
      return d + 'Z';
    }

    stations.forEach(function (st, idx) {
      var x0 = 28 + idx * (roomW + gap);
      var col = resolveSimColor(st.color, T, idx);
      var cx = x0 + roomW / 2;

      // Vertical feed pipe from top header into room
      svg.appendChild(el('line', { x1: cx, y1: 80, x2: cx, y2: roomY + 4, stroke: '#0F172A', 'stroke-width': '9' }));
      svg.appendChild(el('line', { x1: cx, y1: 80, x2: cx, y2: roomY + 4, stroke: col, 'stroke-width': '5.5' }));

      // Holmes flat offset shadow + framed room wrapped in its own composite <g>
      var roomG = el('g');
      roomG.appendChild(el('rect', { x: x0 + 5, y: roomY + 5, width: roomW, height: roomH, rx: 8, fill: 'rgba(0,0,0,0.28)' }));
      roomG.appendChild(el('rect', { x: x0, y: roomY, width: roomW, height: roomH, rx: 8, fill: col, stroke: '#0F172A', 'stroke-width': '2' }));
      roomG.appendChild(el('rect', { x: x0 + 6, y: roomY + 6, width: roomW - 12, height: roomH - 12, rx: 5, fill: roomWall, stroke: '#0F172A', 'stroke-width': '1.2' }));
      roomG.appendChild(el('rect', { x: x0 + 6, y: roomY + roomH - 14, width: roomW - 12, height: 8, fill: roomFloor }));
      svg.appendChild(roomG);

      // Numbered station plaque circle
      var numCircle = el('circle', { cx: x0 + 18, cy: roomY + 20, r: 10.5, fill: roomWall, stroke: '#0F172A', 'stroke-width': '1.8' });
      var numText = el('text', { x: x0 + 18, y: roomY + 24, 'text-anchor': 'middle', fill: '#0F172A', 'font-size': '10', 'font-weight': '900' }, String(idx + 1));
      svg.appendChild(numCircle);
      svg.appendChild(numText);

      // Interactive machine element inside each room (spinning gear OR rising gauge)
      var machY = roomY + 68;
      var gearG = null, needleEl = null, lampGlow = null;
      if (st.machine === 'gauge' || (idx % 2 === 1 && st.machine !== 'gear')) {
        svg.appendChild(el('circle', { cx: cx, cy: machY, r: 22, fill: '#FFFFFF', stroke: '#0F172A', 'stroke-width': '2' }));
        svg.appendChild(el('path', {
          d: 'M ' + (cx - 14) + ' ' + (machY + 6) + ' A 16 16 0 1 1 ' + (cx + 14) + ' ' + (machY + 6),
          fill: 'none', stroke: col, 'stroke-width': '3.5', 'stroke-linecap': 'round',
        }));
        needleEl = el('line', { x1: cx, y1: machY, x2: cx - 12, y2: machY + 4, stroke: '#DC2626', 'stroke-width': '2.4', 'stroke-linecap': 'round' });
        svg.appendChild(needleEl);
        svg.appendChild(el('circle', { cx: cx, cy: machY, r: 3.2, fill: '#0F172A' }));
      } else {
        gearG = el('g', { transform: 'translate(' + cx.toFixed(1) + ',' + machY + ')' });
        gearG.appendChild(el('path', { d: gearPath(21, 8), fill: col, stroke: '#0F172A', 'stroke-width': '1.8' }));
        gearG.appendChild(el('circle', { r: 8, fill: roomWall, stroke: '#0F172A', 'stroke-width': '1.6' }));
        gearG.appendChild(el('circle', { r: 2.8, fill: '#0F172A' }));
        svg.appendChild(gearG);
      }

      // Status lamp glow
      lampGlow = el('circle', { cx: x0 + roomW - 16, cy: roomY + 18, r: 5, fill: '#94A3B8', stroke: '#0F172A', 'stroke-width': '1.2' });
      svg.appendChild(lampGlow);

      // Station title & sub inside lower half of room
      var titleLines = wrapLines(st.label || st.title || ('Trạm ' + (idx + 1)), n <= 3 ? 18 : 14, 2);
      titleLines.forEach(function (tl, li) {
        svg.appendChild(el('text', {
          x: cx, y: roomY + 102 + li * 12.5, 'text-anchor': 'middle',
          fill: T.dark ? '#F8FAFC' : '#1D2030', 'font-size': '10.2', 'font-weight': '800',
        }, tl));
      });
      if (st.sub || st.detail) {
        svg.appendChild(el('text', {
          x: cx, y: roomY + 124, 'text-anchor': 'middle',
          fill: T.muted, 'font-size': '8.6', 'font-weight': '600',
        }, clipText(st.sub || st.detail, n <= 3 ? 20 : 15)));
      }

      // Bottom plaque under belt
      svg.appendChild(el('text', {
        x: cx, y: 295, 'text-anchor': 'middle',
        fill: '#F8FAFC', 'font-size': '9.8', 'font-weight': '800',
      }, clipText(st.badge || ('TRẠM 0' + (idx + 1)), 14)));

      stationAnims.push({
        cx: cx, machY: machY, col: col,
        numCircle: numCircle, gearG: gearG, needleEl: needleEl, lampGlow: lampGlow,
        arriveP: 0.08 + (idx / Math.max(1, n - 1)) * 0.72,
      });
      sfx.push({ p: 0.08 + (idx / Math.max(1, n - 1)) * 0.72, type: 'click' });
    });

    // Animated cargo package riding along conveyor belt across stations
    var cargo = el('g');
    cargo.appendChild(el('rect', { x: -16, y: -24, width: 32, height: 20, rx: 5, fill: '#F59E0B', stroke: '#0F172A', 'stroke-width': '2' }));
    cargo.appendChild(el('line', { x1: -10, y1: -14, x2: 10, y2: -14, stroke: '#FFFFFF', 'stroke-width': '2.2', 'stroke-linecap': 'round' }));
    svg.appendChild(cargo);

    emitSfxCues(sfx);
    host.appendChild(svg);

    function setProgress(p) {
      var cl = clamp01(p);
      var firstX = stationAnims[0].cx;
      var lastX = stationAnims[stationAnims.length - 1].cx;
      var cargoX = lerp(firstX - 18, lastX + 18, eio(seg(cl, 0.04, 0.88)));
      var bob = Math.sin(cl * 32) * 1.4;
      cargo.setAttribute('transform', 'translate(' + cargoX.toFixed(1) + ',' + (beltY - 4 + bob).toFixed(1) + ')');

      stationAnims.forEach(function (sa) {
        var active = cl >= sa.arriveP - 0.04;
        var boost = active ? 1 : 0.25;
        sa.numCircle.setAttribute('fill', active ? '#F59E0B' : roomWall);
        sa.lampGlow.setAttribute('fill', active ? '#34D399' : '#94A3B8');
        if (sa.gearG) {
          var rot = cl * 360 * (0.4 + 1.1 * boost);
          sa.gearG.setAttribute('transform', 'translate(' + sa.cx.toFixed(1) + ',' + sa.machY + ') rotate(' + rot.toFixed(1) + ')');
        }
        if (sa.needleEl) {
          var v = active ? eo(seg(cl, sa.arriveP - 0.04, sa.arriveP + 0.18)) : 0.1;
          var ang = (-200 + 220 * v) * (Math.PI / 180);
          sa.needleEl.setAttribute('x2', (sa.cx + Math.cos(ang) * 14).toFixed(1));
          sa.needleEl.setAttribute('y2', (sa.machY + Math.sin(ang) * 14).toFixed(1));
        }
      });
    }

    setProgress(0.85);
    return { setProgress: setProgress, update: setProgress, animate: setProgress };
  }

  function withSimCtrlAliases(fn) {
    return function () {
      var res = fn.apply(this, arguments);
      if (res && typeof res.setProgress === 'function') {
        var sp = res.setProgress;
        res.update = sp;
        res.animate = function (arg) {
          if (arg && typeof arg === 'object' && typeof arg.to === 'function') {
            var proxy = { p: 0 };
            // GSAP does not emit onUpdate for an unchanged, paused zero playhead.
            sp(0);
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

  global.SimViz = {
    isoStack: withSimCtrlAliases(isoStack),
    isoDiorama: withSimCtrlAliases(isoDiorama),
    isotypeGrid: withSimCtrlAliases(isotypeGrid),
    flowField: withSimCtrlAliases(flowField),
    agentSim: withSimCtrlAliases(agentSim),
    metroMap: withSimCtrlAliases(metroMap),
    cutawayLine: withSimCtrlAliases(cutawayLine),
    monotone: monotone,
    placeLabels8Dir: placeLabels8Dir,
  };
})(typeof window !== 'undefined' ? window : globalThis);
