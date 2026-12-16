/*
 * Clean-Room MIT Architectural, Fine-Arts & Graphic Design Hand-Sketch Engine (SketchViz)
 * Built on top of offline Rough.js (window.rough) + SVG 2D for 60fps window.__seek(progress) lectures.
 * Zero external CDNs. Deterministic seeds so strokes never jitter during video rendering.
 * Theme-aware (light Moleskine graphite ink <-> dark chalkboard ivory chalk) + pill-backed collision-free labels.
 */
(function (global) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';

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

  function detectDark(host) {
    try {
      var probes = [
        host && host.closest ? host.closest('.h5-stage') : null,
        typeof document !== 'undefined' ? document.querySelector('.h5-stage') : null,
        typeof document !== 'undefined' ? document.body : null,
        typeof document !== 'undefined' ? document.documentElement : null,
      ];
      for (var i = 0; i < probes.length; i++) {
        var el = probes[i];
        if (!el || typeof getComputedStyle !== 'function') continue;
        var cs = getComputedStyle(el);
        var m = (cs.backgroundColor || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/i);
        if (m && (m[4] === undefined || Number(m[4]) > 0.2)) {
          return (0.299 * +m[1] + 0.587 * +m[2] + 0.114 * +m[3]) < 130;
        }
      }
    } catch (_) {}
    return false;
  }

  var DARK_INK_REMAP = {
    '#0f172a': '#F8FAFC',
    '#1e293b': '#E2E8F0',
    '#334155': '#CBD5E1',
    '#475569': '#94A3B8',
    '#64748b': '#94A3B8',
    '#d97706': '#FBBF24',
    '#b45309': '#F59E0B',
    '#0284c7': '#38BDF8',
    '#0369a1': '#38BDF8',
    '#15803d': '#34D399',
    '#059669': '#34D399',
    '#78350f': '#D97706',
    'rgba(15, 23, 42, 0.35)': 'rgba(148, 163, 184, 0.28)',
    'rgba(15,23,42,0.35)': 'rgba(148, 163, 184, 0.28)',
  };

  function adaptColor(col, isDark) {
    if (!col || !isDark) return col;
    var k = String(col).trim().toLowerCase();
    return DARK_INK_REMAP[k] || col;
  }

  function svgEl(tag, attrs, parent) {
    var el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      var keys = Object.keys(attrs);
      for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        if (attrs[k] !== undefined && attrs[k] !== null) {
          el.setAttribute(k, String(attrs[k]));
        }
      }
    }
    var host = resolveEl(parent);
    if (host && typeof host.appendChild === 'function') host.appendChild(el);
    return el;
  }

  function resolveEl(target) {
    if (!target) return null;
    var el = target;
    if (typeof target === 'string') el = document.querySelector(target);
    else if (target.svg && typeof target.svg.appendChild === 'function') el = target.svg;
    if (!el) return null;
    if (el.namespaceURI === SVG_NS) return el;
    // Auto-mount a responsive sketchpad <svg> when caller passes an HTML <div> container like "#sim"
    var existing = el.querySelector && el.querySelector(':scope > svg.sketchviz-auto-svg');
    if (existing) return existing;
    var isDark = detectDark(el);
    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'sketchviz-auto-svg');
    svg.setAttribute('data-vendor-viz', 'sketchviz');
    svg.setAttribute('viewBox', '0 0 640 380');
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    svg.setAttribute(
      'style',
      'width:100%;height:100%;display:block;border-radius:12px;background:' +
        (isDark ? '#0B1324' : '#FFFDF9') +
        ';border:1px solid ' +
        (isDark ? 'rgba(148,163,184,0.24)' : '#CBD5E1') +
        ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    );
    if (typeof el.appendChild === 'function') el.appendChild(svg);
    return svg;
  }

  function findRootSvg(el) {
    var cur = el;
    while (cur && cur.tagName && cur.tagName.toLowerCase() !== 'svg') {
      cur = cur.parentElement;
    }
    return cur || el;
  }

  function maybeExpandAutoViewBox(svgNode, opts) {
    var rootSvg = findRootSvg(svgNode);
    if (!rootSvg || !rootSvg.classList || !rootSvg.classList.contains('sketchviz-auto-svg') || !opts) return;
    var maxX = Math.max(
      Number(opts.x) || 0,
      Number(opts.cx) || 0,
      Number(opts.x1) || 0,
      Number(opts.x2) || 0,
      Array.isArray(opts.vpRight) ? Number(opts.vpRight[0]) || 0 : 0,
      (Number(opts.x) || 0) + (Number(opts.width) || 0),
    );
    var maxY = Math.max(
      Number(opts.y) || 0,
      Number(opts.baseY) || 0,
      Number(opts.y1) || 0,
      Number(opts.y2) || 0,
      (Number(opts.y) || 0) + (Number(opts.height) || 0),
    );
    var current = readViewBox(rootSvg);
    if (maxX > current.w - 20 || maxY > current.h - 5) {
      rootSvg.setAttribute('viewBox', '0 0 ' + Math.max(960, current.w) + ' ' + Math.max(420, current.h));
    }
  }

  function clamp01(v) {
    if (!Number.isFinite(v)) return 0;
    return Math.max(0, Math.min(1, v));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function lineIntersect(p1, p2, p3, p4) {
    var d = (p1[0] - p2[0]) * (p3[1] - p4[1]) - (p1[1] - p2[1]) * (p3[0] - p4[0]);
    if (Math.abs(d) < 1e-6) return [lerp(p1[0], p2[0], 0.5), lerp(p1[1], p2[1], 0.5)];
    var a = p1[0] * p2[1] - p1[1] * p2[0];
    var b = p3[0] * p4[1] - p3[1] * p4[0];
    return [
      (a * (p3[0] - p4[0]) - (p1[0] - p2[0]) * b) / d,
      (a * (p3[1] - p4[1]) - (p1[1] - p2[1]) * b) / d,
    ];
  }

  function readViewBox(el) {
    var svg = findRootSvg(el);
    if (!svg || typeof svg.getAttribute !== 'function') return { x: 0, y: 0, w: 640, h: 380 };
    var vb = String(svg.getAttribute('viewBox') || '').trim();
    if (vb) {
      var parts = vb.split(/[\s,]+/).map(Number);
      if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
        return { x: parts[0], y: parts[1], w: parts[2], h: parts[3] };
      }
    }
    var cw = Number(svg.getAttribute('width')) || svg.clientWidth || 640;
    var ch = Number(svg.getAttribute('height')) || svg.clientHeight || 380;
    return { x: 0, y: 0, w: cw, h: ch };
  }

  function scaleFs(basePx640, vb) {
    var factor = Math.max(1, (vb && vb.w ? vb.w : 640) / 640);
    return Math.round(basePx640 * factor * 10) / 10;
  }

  function drawPillLabel(parent, text, x, y, opts) {
    var host = resolveEl(parent);
    if (!host || text === undefined || text === null || String(text).trim() === '') return null;
    var isDark = detectDark(host);
    var vb = readViewBox(host);
    var o = opts || {};
    var rawFs = Number(o.fontSize || o['font-size']) || scaleFs(11.5, vb);
    var fs = Math.max(scaleFs(9.5, vb), rawFs);
    var fw = o.fontWeight || o['font-weight'] || 800;
    var anchor = o.textAnchor || o['text-anchor'] || 'middle';
    var fill = adaptColor(o.fill || (isDark ? '#F8FAFC' : '#0F172A'), isDark);
    var str = String(text).trim();

    var estW = Math.max(fs * 2.1, str.length * fs * 0.65 + fs * 1.45);
    var estH = Math.round(fs * 1.66);
    var cx = anchor === 'start' ? x + estW / 2 - 6 : anchor === 'end' ? x - estW / 2 + 6 : x;
    // Clamp strictly inside viewBox margins so text NEVER overflows 4 borders
    var padX = Math.max(8, estW / 2 + 6);
    cx = Math.max(vb.x + padX, Math.min(vb.x + vb.w - padX, cx));
    var cy = Math.max(vb.y + estH * 0.82 + 4, Math.min(vb.y + vb.h - 8, y));
    var drawX = anchor === 'start' ? cx - estW / 2 + 6 : anchor === 'end' ? cx + estW / 2 - 6 : cx;

    var pillRect = null;
    if (o.noPill !== true) {
      pillRect = svgEl(
        'rect',
        {
          'data-sketch-pill': '1',
          x: (cx - estW / 2).toFixed(1),
          y: (cy - fs * 1.02).toFixed(1),
          width: estW.toFixed(1),
          height: estH.toFixed(1),
          rx: Math.round(estH * 0.32),
          fill: o.pillBg || (isDark ? 'rgba(11, 19, 36, 0.94)' : 'rgba(255, 253, 249, 0.96)'),
          stroke: o.pillBorder || 'none',
          'stroke-width': o.pillBorder ? '1' : '0',
        },
        host,
      );
    }
    var tx = svgEl(
      'text',
      {
        'data-sketch-text': '1',
        x: drawX.toFixed(1),
        y: cy.toFixed(1),
        'text-anchor': anchor,
        fill: fill,
        'font-size': fs,
        'font-weight': fw,
        'font-family': o.fontFamily || o['font-family'] || '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif',
      },
      host,
    );
    if (o.className || o.class) tx.setAttribute('class', o.className || o.class);
    if (o.opacity !== undefined) tx.setAttribute('opacity', String(o.opacity));
    tx.textContent = str;

    // If already mounted in live DOM, refine pill <rect> to exact browser-measured getBBox() + 10px/5px padding!
    try {
      var bb = typeof tx.getBBox === 'function' ? tx.getBBox() : null;
      if (bb && bb.width > 2 && bb.height > 2) {
        var shiftX = 0;
        if (bb.x < vb.x + 6) shiftX = (vb.x + 6) - bb.x;
        else if (bb.x + bb.width > vb.x + vb.w - 6) shiftX = (vb.x + vb.w - 6) - (bb.x + bb.width);
        if (Math.abs(shiftX) > 0.5) {
          tx.setAttribute('x', (drawX + shiftX).toFixed(1));
          bb = tx.getBBox();
        }
        if (pillRect && bb && bb.width > 2) {
          pillRect.setAttribute('x', (bb.x - 5).toFixed(1));
          pillRect.setAttribute('y', (bb.y - 2.5).toFixed(1));
          pillRect.setAttribute('width', (bb.width + 10).toFixed(1));
          pillRect.setAttribute('height', (bb.height + 5).toFixed(1));
        }
      }
    } catch (_) {}
    return tx;
  }

  function drawHeaderIfPresent(host, title, badgeRight) {
    if (!title || !String(title).trim()) return false;
    var rootSvg = findRootSvg(host);
    if (rootSvg && rootSvg.querySelector('[data-sketch-hdr="1"]')) return true;
    var vb = readViewBox(rootSvg);
    var isDark = detectDark(rootSvg);
    var g = svgEl('g', { 'data-sketch-hdr': '1' }, rootSvg);
    var ttlFs = scaleFs(12.2, vb);
    var bdgFs = scaleFs(10.2, vb);
    drawPillLabel(g, safeTrunc(title, 48), vb.x + 18, vb.y + Math.round(ttlFs * 1.65), {
      textAnchor: 'start',
      fontSize: ttlFs,
      fontWeight: 800,
      fill: isDark ? '#F8FAFC' : '#0F172A',
      noPill: true,
    });
    if (badgeRight) {
      drawPillLabel(g, badgeRight, vb.x + vb.w - 18, vb.y + Math.round(ttlFs * 1.65), {
        textAnchor: 'end',
        fontSize: bdgFs,
        fontWeight: 800,
        fill: isDark ? '#FBBF24' : '#D97706',
        noPill: true,
      });
    }
    return true;
  }

  function clear(container) {
    var el = resolveEl(container);
    if (!el) return;
    while (el.firstChild) el.removeChild(el.firstChild);
  }

  function createLayer(parent, idOrAttrs) {
    var host = resolveEl(parent);
    var attrs = {};
    if (typeof idOrAttrs === 'string') {
      attrs.id = idOrAttrs;
    } else if (idOrAttrs && typeof idOrAttrs === 'object') {
      attrs = idOrAttrs;
    }
    return svgEl('g', attrs, host);
  }

  function createText(parent, text, x, y, opts) {
    return drawPillLabel(parent, text, x, y, opts);
  }

  /**
   * Create a deterministic Rough.js SVG drawing wrapper.
   */
  function create(svgTarget, defaultOpts) {
    var svg = resolveEl(svgTarget);
    if (!svg) throw new Error('SketchViz.create: SVG element not found');
    var rootSvg = findRootSvg(svg);
    var isDark = detectDark(rootSvg);
    var baseOpts = Object.assign(
      {
        roughness: 1.35,
        bowing: 1.15,
        stroke: isDark ? '#E2E8F0' : '#1E293B',
        strokeWidth: 1.8,
        fillStyle: 'hachure',
        hachureGap: 6,
        hachureAngle: -41,
        seed: 101,
      },
      defaultOpts || {},
    );
    baseOpts.stroke = adaptColor(baseOpts.stroke, isDark);
    var seedCounter = baseOpts.seed || 101;
    var rc = global.rough && typeof global.rough.svg === 'function' ? global.rough.svg(rootSvg) : null;

    function mergeOpts(opts) {
      seedCounter += 1;
      var merged = Object.assign({}, baseOpts, opts || {}, {
        seed: opts && opts.seed !== undefined ? opts.seed : seedCounter,
      });
      merged.stroke = adaptColor(merged.stroke, isDark);
      if (merged.fill) merged.fill = adaptColor(merged.fill, isDark);
      return merged;
    }

    function append(node, target) {
      if (target) {
        var host = resolveEl(target);
        if (host && typeof host.appendChild === 'function') host.appendChild(node);
      }
      return node;
    }

    function fallbackPath(d, o) {
      return svgEl('path', {
        d: d,
        fill: o.fill || 'none',
        stroke: o.stroke || (isDark ? '#E2E8F0' : '#1E293B'),
        'stroke-width': o.strokeWidth || 1.8,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      });
    }

    return {
      raw: rc,
      svg: rootSvg,
      isDark: isDark,
      line: function (x1, y1, x2, y2, opts, target) {
        var o = mergeOpts(opts);
        var node = rc ? rc.line(x1, y1, x2, y2, o) : fallbackPath('M ' + x1 + ' ' + y1 + ' L ' + x2 + ' ' + y2, o);
        return append(node, target);
      },
      rectangle: function (x, y, w, h, opts, target) {
        var o = mergeOpts(opts);
        var node = rc
          ? rc.rectangle(x, y, w, h, o)
          : fallbackPath('M ' + x + ' ' + y + ' h ' + w + ' v ' + h + ' h ' + -w + ' Z', o);
        return append(node, target);
      },
      circle: function (cx, cy, diameter, opts, target) {
        var o = mergeOpts(opts);
        var node = rc
          ? rc.circle(cx, cy, diameter, o)
          : svgEl('circle', {
              cx: cx,
              cy: cy,
              r: diameter / 2,
              fill: o.fill || 'none',
              stroke: o.stroke || (isDark ? '#E2E8F0' : '#1E293B'),
              'stroke-width': o.strokeWidth || 1.8,
            });
        return append(node, target);
      },
      ellipse: function (cx, cy, w, h, opts, target) {
        var o = mergeOpts(opts);
        var node = rc
          ? rc.ellipse(cx, cy, w, h, o)
          : svgEl('ellipse', {
              cx: cx,
              cy: cy,
              rx: w / 2,
              ry: h / 2,
              fill: o.fill || 'none',
              stroke: o.stroke || (isDark ? '#E2E8F0' : '#1E293B'),
              'stroke-width': o.strokeWidth || 1.8,
            });
        return append(node, target);
      },
      polygon: function (points, opts, target) {
        var o = mergeOpts(opts);
        var node = rc
          ? rc.polygon(points, o)
          : fallbackPath(
              points
                .map(function (p, i) {
                  return (i === 0 ? 'M ' : 'L ') + p[0] + ' ' + p[1];
                })
                .join(' ') + ' Z',
              o,
            );
        return append(node, target);
      },
      linearPath: function (points, opts, target) {
        var o = mergeOpts(opts);
        var node = rc
          ? rc.linearPath(points, o)
          : fallbackPath(
              points
                .map(function (p, i) {
                  return (i === 0 ? 'M ' : 'L ') + p[0] + ' ' + p[1];
                })
                .join(' '),
              o,
            );
        return append(node, target);
      },
      curve: function (points, opts, target) {
        var o = mergeOpts(opts);
        var node = rc
          ? rc.curve(points, o)
          : fallbackPath(
              points
                .map(function (p, i) {
                  return (i === 0 ? 'M ' : 'L ') + p[0] + ' ' + p[1];
                })
                .join(' '),
              o,
            );
        return append(node, target);
      },
      arc: function (cx, cy, w, h, start, stop, closed, opts, target) {
        var o = mergeOpts(opts);
        var node = rc
          ? rc.arc(cx, cy, w, h, start, stop, Boolean(closed), o)
          : svgEl('circle', { cx: cx, cy: cy, r: w / 2, fill: 'none', stroke: o.stroke || '#1E293B' });
        return append(node, target);
      },
      path: function (d, opts, target) {
        var o = mergeOpts(opts);
        var node = rc ? rc.path(d, o) : fallbackPath(d, o);
        return append(node, target);
      },
    };
  }

  /**
   * Smoothly animates hand-drawn ink reveal for all Rough.js SVG strokes inside `target`
   * while fading pill-backed text labels cleanly without dashed pill borders.
   */
  function reveal(target, progress, opts) {
    var root = resolveEl(target);
    if (!root || typeof root.querySelectorAll !== 'function') return;
    var p = clamp01(progress);
    var stagger = opts && opts.stagger !== undefined ? opts.stagger : 0.45;
    var allShapes = root.tagName && root.tagName.toLowerCase() === 'path'
      ? [root]
      : Array.prototype.slice.call(root.querySelectorAll('path, line, polyline, polygon, circle, ellipse, rect'));
    var paths = allShapes.filter(function (el) {
      return el.getAttribute('data-sketch-pill') !== '1';
    });

    var total = paths.length;
    for (var i = 0; i < total; i++) {
      var el = paths[i];
      var len = Number(el.getAttribute('data-sketch-len'));
      if (!len || !Number.isFinite(len)) {
        try {
          len = typeof el.getTotalLength === 'function' ? el.getTotalLength() : 0;
        } catch (_) {
          len = 0;
        }
        if (len > 0) el.setAttribute('data-sketch-len', len.toFixed(1));
      }

      var start = total > 1 ? (i / total) * stagger : 0;
      var dur = Math.max(0.08, 1 - stagger);
      var local = clamp01((p - start) / dur);

      if (len > 1) {
        el.style.strokeDasharray = len.toFixed(1);
        el.style.strokeDashoffset = (len * (1 - local)).toFixed(1);
        el.style.opacity = local > 0.01 ? '1' : '0';
      } else {
        el.style.opacity = local.toFixed(3);
      }
    }

    var lblOp = clamp01((p - 0.12) / 0.42).toFixed(2);
    var labelEls = Array.prototype.slice.call(
      root.querySelectorAll('[data-sketch-pill="1"], [data-sketch-text="1"]'),
    );
    for (var k = 0; k < labelEls.length; k++) {
      if (!labelEls[k].closest('[data-sketch-hdr="1"]')) {
        labelEls[k].style.opacity = lblOp;
      }
    }
  }

  function makeRevealHandle(host, extra) {
    var fn = function (p) { reveal(host, p); };
    return Object.assign({ setProgress: fn, update: fn }, extra || {});
  }

  function resolveDrawArgs(arg1, arg2, arg3, arg4, arg5) {
    var isRc = Boolean(arg1 && typeof arg1 === 'object' && typeof arg1.rectangle === 'function' && arg1.svg);
    var isTarget = function (v) {
      return typeof v === 'string' || Boolean(v && typeof v === 'object' && (v.nodeType === 1 || v.svg));
    };
    var rc = null;
    var host = null;
    var opts = {};
    if (isRc) {
      rc = arg1;
      if (typeof arg2 === 'number' && typeof arg3 === 'number') {
        host = rc.svg;
        var extra = (typeof arg5 === 'object' && arg5) || (typeof arg4 === 'object' && arg4) || {};
        opts = Object.assign({}, extra, { x: arg2, y: arg3 });
        if (typeof arg4 === 'number') opts.width = arg4;
      } else if (isTarget(arg2)) {
        host = resolveEl(arg2) || rc.svg;
        opts = arg3 && typeof arg3 === 'object' ? arg3 : {};
      } else {
        host = rc.svg;
        opts = arg2 && typeof arg2 === 'object' ? arg2 : {};
      }
    } else if (isTarget(arg1)) {
      host = resolveEl(arg1);
      if (!host) return null;
      if (typeof arg2 === 'number' && typeof arg3 === 'number') {
        var extra2 = (typeof arg5 === 'object' && arg5) || (typeof arg4 === 'object' && arg4) || {};
        opts = Object.assign({}, extra2, { x: arg2, y: arg3 });
        if (typeof arg4 === 'number') opts.width = arg4;
      } else {
        opts = arg2 && typeof arg2 === 'object' ? arg2 : {};
      }
      maybeExpandAutoViewBox(host, opts);
      rc = create(host);
    }
    if (!rc || !host) return null;
    maybeExpandAutoViewBox(host, opts);
    return { rc: rc, host: host, opts: opts, vb: readViewBox(host), isDark: detectDark(host) };
  }

  function geometryViewBox(host, opts) {
    var svg = findRootSvg(host);
    if (svg.classList.contains('sketchviz-auto-svg') && !svg.firstElementChild &&
        svg.getAttribute('viewBox') === '0 0 640 380') {
      var bounds = svg.parentElement.getBoundingClientRect();
      if (bounds.width > 0 && bounds.height > bounds.width * 1.2) {
        svg.setAttribute('viewBox', '0 0 400 ' + Math.round(400 * Math.min(2, bounds.height / bounds.width)));
        maybeExpandAutoViewBox(svg, opts);
      }
    }
    return readViewBox(host);
  }

  function checkVanishingPoints(left, right) {
    if (![left, right].every(function (p) {
      return Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]);
    }) || left[0] >= right[0] || left[1] !== right[1]) {
      throw new RangeError('SketchViz: hai điểm tụ phải phân biệt, từ trái sang phải trên cùng đường chân trời.');
    }
  }

  /**
   * Architectural 2-Point Perspective Horizon & Vanishing Point Construction Grid
   */
  function drawPerspectiveGrid(rc, container, opts) {
    var norm = resolveDrawArgs(rc, container, opts);
    if (!norm) return null;
    rc = norm.rc;
    var host = norm.host;
    var vb = geometryViewBox(host, norm.opts);
    var isDark = norm.isDark;
    var hasHdr = drawHeaderIfPresent(host, norm.opts.title, 'KÝ HỌA PHỐI CẢNH');
    var defY = Math.round(vb.y + vb.h * (hasHdr ? 0.56 : 0.53));
    var cfg = Object.assign(
      {
        vpLeft: [Math.round(vb.x + vb.w * 0.09), defY],
        vpRight: [Math.round(vb.x + vb.w * 0.91), defY],
        color: isDark ? 'rgba(148, 163, 184, 0.35)' : 'rgba(100, 116, 139, 0.38)',
        accent: isDark ? '#FBBF24' : '#D97706',
        rayCount: 5,
        showLabels: undefined,
        seed: 201,
      },
      norm.opts,
    );
    var rootSvg = findRootSvg(host);
    var isAutoSvg = Boolean(rootSvg && rootSvg.classList && rootSvg.classList.contains('sketchviz-auto-svg'));
    var shouldShowLabels = cfg.showLabels !== undefined ? Boolean(cfg.showLabels) : isAutoSvg;

    checkVanishingPoints(cfg.vpLeft, cfg.vpRight);
    var g = svgEl('g', { class: 'sketch-perspective-grid' }, host);
    g.sketchVanishingPoints = [cfg.vpLeft.slice(), cfg.vpRight.slice()];
    var yH = cfg.vpLeft[1];
    // Horizon line (Đường chân trời HL)
    rc.line(
      Math.max(vb.x + 18, cfg.vpLeft[0] - 26),
      yH,
      Math.min(vb.x + vb.w - 18, cfg.vpRight[0] + 26),
      yH,
      { stroke: cfg.accent, strokeWidth: 1.6, roughness: 0.9, strokeLineDash: [8, 6], seed: cfg.seed },
      g,
    );

    var midX = (cfg.vpLeft[0] + cfg.vpRight[0]) / 2;
    var spanScale = vb.h / 400;
    var offsets = [-115 * spanScale, -58 * spanScale, 0, 68 * spanScale, 132 * spanScale];
    var reachX = vb.w * 0.19;
    for (var i = 0; i < Math.min(cfg.rayCount, offsets.length); i++) {
      var targetY = Math.max(vb.y + 3, Math.min(vb.y + vb.h - 3, yH + offsets[i]));
      if (offsets[i] === 0) continue;
      rc.line(
        cfg.vpLeft[0],
        cfg.vpLeft[1],
        midX + reachX,
        targetY,
        { stroke: cfg.color, strokeWidth: 0.9, roughness: 0.7, seed: cfg.seed + 10 + i },
        g,
      );
      rc.line(
        cfg.vpRight[0],
        cfg.vpRight[1],
        midX - reachX,
        targetY,
        { stroke: cfg.color, strokeWidth: 0.9, roughness: 0.7, seed: cfg.seed + 30 + i },
        g,
      );
    }

    var isLowHorizon = yH > vb.y + vb.h * 0.70;
    var isHighHorizon = yH < vb.y + vb.h * 0.36;
    [
      { pt: cfg.vpLeft, label: cfg.labelLeft || 'VP1 (Điểm tụ trái)' },
      { pt: cfg.vpRight, label: cfg.labelRight || 'VP2 (Điểm tụ phải)' },
    ].forEach(function (vp, idx) {
      rc.circle(
        vp.pt[0],
        vp.pt[1],
        12,
        { stroke: cfg.accent, fill: cfg.accent, fillStyle: 'solid', roughness: 1.0, seed: cfg.seed + 50 + idx },
        g,
      );
      if (shouldShowLabels) {
        var vpLblY = isLowHorizon ? (vp.pt[1] - scaleFs(16, vb)) : (vp.pt[1] + scaleFs(24, vb));
        drawPillLabel(g, vp.label, vp.pt[0], vpLblY, {
          textAnchor: idx === 0 ? 'start' : 'end',
          fontSize: scaleFs(10.2, vb),
          fill: cfg.accent,
        });
      }
    });

    if (shouldShowLabels) {
      var hlY = isLowHorizon
        ? Math.min(vb.y + vb.h - 10, yH + scaleFs(19, vb))
        : (isHighHorizon ? Math.max(vb.y + 42, yH - scaleFs(12, vb)) : (yH - scaleFs(15, vb)));
      drawPillLabel(g, cfg.horizonLabel || 'ĐƯỜNG CHÂN TRỜI (HL)', cfg.vpLeft[0] + 4, hlY, {
        textAnchor: 'start',
        fontSize: scaleFs(9.6, vb),
        fill: cfg.accent,
      });
    }

    return makeRevealHandle(rootSvg || host, { group: g });
  }

  /**
   * 1-Point Interior / Street Corridor Perspective Construction (VP at center of Horizon Line)
   */
  function drawOnePointPerspective(rc, host, vb, isDark, u) {
    var hasHdr = drawHeaderIfPresent(host, u.title, 'PHỐI CẢNH 1 ĐIỂM TỤ');
    var rootSvg = findRootSvg(host);
    var topY = vb.y + (hasHdr ? 44 : 24);
    var botY = vb.y + vb.h - 24;
    var leftX = vb.x + Math.round(vb.w * 0.10);
    var rightX = vb.x + Math.round(vb.w * 0.90);
    var vpX = typeof u.vpX === 'number' ? u.vpX : Math.round((leftX + rightX) * 0.5);
    var vpY = typeof u.vpY === 'number' ? u.vpY : Math.round(topY + (botY - topY) * 0.48);

    var stroke = adaptColor(u.stroke || (isDark ? '#E2E8F0' : '#1E293B'), isDark);
    var accent = adaptColor(u.accent || (isDark ? '#FBBF24' : '#D97706'), isDark);
    var rayCol = isDark ? 'rgba(148,163,184,0.34)' : 'rgba(100,116,139,0.38)';
    var g = svgEl('g', { class: 'sketch-one-point-perspective' }, host);

    // Outer picture plane frame
    rc.rectangle(leftX, topY, rightX - leftX, botY - topY, { stroke: stroke, strokeWidth: 2.0, roughness: 1.2, seed: 310 }, g);
    // Back end wall rectangle (centered on VP proportion)
    var depthT = 0.46;
    var bx0 = lerp(leftX, vpX, depthT), bx1 = lerp(rightX, vpX, depthT);
    var by0 = lerp(topY, vpY, depthT), by1 = lerp(botY, vpY, depthT);

    // Left & right receding walls + floor hachure
    rc.polygon([[leftX, topY], [bx0, by0], [bx0, by1], [leftX, botY]], {
      stroke: stroke, strokeWidth: 1.6, fill: isDark ? 'rgba(56,189,248,0.16)' : 'rgba(2,132,199,0.12)', fillStyle: 'hachure', hachureGap: 9, seed: 311,
    }, g);
    rc.polygon([[rightX, topY], [bx1, by0], [bx1, by1], [rightX, botY]], {
      stroke: stroke, strokeWidth: 1.6, fill: isDark ? 'rgba(148,163,184,0.18)' : 'rgba(15,23,42,0.12)', fillStyle: 'cross-hatch', hachureGap: 8, seed: 312,
    }, g);
    rc.polygon([[leftX, botY], [bx0, by1], [bx1, by1], [rightX, botY]], {
      stroke: stroke, strokeWidth: 1.5, fill: isDark ? 'rgba(251,191,36,0.10)' : 'rgba(245,158,11,0.10)', fillStyle: 'hachure', hachureAngle: 5, hachureGap: 10, seed: 313,
    }, g);
    rc.rectangle(bx0, by0, bx1 - bx0, by1 - by0, { stroke: stroke, strokeWidth: 2.1, roughness: 1.15, seed: 314 }, g);

    // Perspective floor & ceiling grid rays converging to single VP
    [0.25, 0.5, 0.75].forEach(function (fr, idx) {
      var fx = lerp(leftX, rightX, fr);
      rc.line(fx, botY, vpX, vpY, { stroke: rayCol, strokeWidth: 1.0, roughness: 0.8, seed: 320 + idx }, g);
      rc.line(fx, topY, vpX, vpY, { stroke: rayCol, strokeWidth: 0.9, roughness: 0.8, seed: 330 + idx }, g);
    });

    // Horizon line (HL) passing horizontally through VP
    rc.line(leftX - 18, vpY, rightX + 18, vpY, { stroke: accent, strokeWidth: 1.7, strokeLineDash: [7, 5], roughness: 0.85, seed: 340 }, g);
    rc.circle(vpX, vpY, 13, { stroke: accent, fill: accent, fillStyle: 'solid', seed: 341 }, g);

    drawPillLabel(g, u.horizonLabel || 'ĐƯỜNG CHÂN TRỜI (HL = Tầm mắt)', leftX + 10, vpY - scaleFs(15, vb), {
      textAnchor: 'start', fontSize: scaleFs(9.8, vb), fill: accent,
    });
    drawPillLabel(g, u.vpLabel || 'VP · Điểm tụ Trung tâm', vpX, vpY + scaleFs(24, vb), {
      textAnchor: 'middle', fontSize: scaleFs(10.6, vb), fill: accent,
    });
    drawPillLabel(g, 'Tia gióng chiều sâu hội tụ về 1 điểm duy nhất', Math.round((leftX + rightX) * 0.5), botY - scaleFs(10, vb), {
      textAnchor: 'middle', fontSize: scaleFs(10.2, vb), fill: isDark ? '#38BDF8' : '#0284C7',
    });

    reveal(rootSvg || host, 0.88);
    return makeRevealHandle(rootSvg || host, { group: g, vp: [vpX, vpY] });
  }

  /**
   * Fine-Arts 5-Value Chiaroscuro Form Shading Study (Highlight, Halftone, Core Shadow, Reflected Light, Cast Shadow)
   */
  function drawChiaroscuro(rc, container, opts) {
    var norm = resolveDrawArgs(rc, container, opts);
    if (!norm) return null;
    rc = norm.rc;
    var host = norm.host;
    var vb = norm.vb;
    var isDark = norm.isDark;
    var u = norm.opts;
    var rootSvg = findRootSvg(host);
    var hasHdr = drawHeaderIfPresent(host, u.title, 'HÌNH HỌA 5 SẮC ĐỘ · CHIAROSCURO');

    var stroke = adaptColor(u.stroke || (isDark ? '#E2E8F0' : '#1E293B'), isDark);
    var accent = adaptColor(u.accent || (isDark ? '#FBBF24' : '#D97706'), isDark);
    var cyan = isDark ? '#38BDF8' : '#0284C7';
    var g = svgEl('g', { class: 'sketch-chiaroscuro' }, host);

    var cx = Math.round(vb.x + vb.w * 0.31);
    var cy = Math.round(vb.y + vb.h * (hasHdr ? 0.54 : 0.50));
    var R = Math.round(Math.min(vb.w * 0.155, vb.h * 0.225));
    var tableY = cy + R + 4;

    // Studio table horizon plane
    rc.line(vb.x + 22, tableY, vb.x + vb.w * 0.56, tableY, {
      stroke: isDark ? '#64748B' : '#94A3B8', strokeWidth: 1.5, roughness: 0.9, seed: 801,
    }, g);

    // 5. Cast Shadow on table (drawn BEFORE sphere so sphere rests naturally on top)
    var castCx = cx + Math.round(R * 0.68);
    var castCy = tableY + Math.round(R * 0.08);
    rc.ellipse(castCx, castCy, R * 1.52, R * 0.36, {
      stroke: stroke,
      strokeWidth: 1.3,
      fill: isDark ? 'rgba(15,23,42,0.72)' : 'rgba(15,23,42,0.42)',
      fillStyle: 'cross-hatch',
      hachureGap: 3.8,
      hachureAngle: 12,
      roughness: 1.1,
      seed: 802,
    }, g);

    // Directional Key Light source (top-left 45°)
    var lx = Math.max(vb.x + 34, cx - Math.round(R * 1.48));
    var ly = Math.max(vb.y + (hasHdr ? 54 : 34), cy - Math.round(R * 1.15));
    rc.circle(lx, ly, 18, { stroke: accent, fill: accent, fillStyle: 'hachure', hachureGap: 3.5, seed: 803 }, g);
    [[-0.22, -0.55], [-0.55, -0.22], [-0.42, -0.42]].forEach(function (off, idx) {
      rc.line(lx + 11, ly + 9, cx + R * off[0] - 8, cy + R * off[1] - 8, {
        stroke: accent, strokeWidth: 1.2, strokeLineDash: [5, 4], roughness: 0.7, seed: 810 + idx,
      }, g);
    });

    // 2. Sphere outer contour + Halftone mid-value shading
    rc.circle(cx, cy, R * 2, {
      stroke: stroke,
      strokeWidth: 2.1,
      fill: isDark ? 'rgba(148,163,184,0.22)' : 'rgba(71,85,105,0.16)',
      fillStyle: 'hachure',
      hachureGap: 8.5,
      hachureAngle: -38,
      roughness: 1.05,
      seed: 804,
    }, g);

    // 3. Core Shadow terminator band (dense cross-hatch crescent across shadow hemisphere)
    rc.ellipse(cx + R * 0.17, cy + R * 0.14, R * 1.44, R * 0.92, {
      stroke: isDark ? 'rgba(226,232,240,0.45)' : 'rgba(30,41,59,0.45)',
      strokeWidth: 1.0,
      fill: isDark ? 'rgba(30,41,59,0.68)' : 'rgba(15,23,42,0.34)',
      fillStyle: 'cross-hatch',
      hachureGap: 4.2,
      hachureAngle: 48,
      roughness: 1.15,
      seed: 805,
    }, g);

    // 1. Highlight zone (clean bright specular spot facing key light)
    rc.ellipse(cx - R * 0.36, cy - R * 0.36, R * 0.56, R * 0.42, {
      stroke: accent,
      strokeWidth: 1.3,
      fill: isDark ? 'rgba(254,249,195,0.86)' : '#FFFBEB',
      fillStyle: 'solid',
      roughness: 0.9,
      seed: 806,
    }, g);

    // 4. Reflected bounce light rim along lower-right edge + bounce ray from table
    rc.ellipse(cx + R * 0.38, cy + R * 0.58, R * 0.68, R * 0.24, {
      stroke: cyan,
      strokeWidth: 1.3,
      fill: isDark ? 'rgba(56,189,248,0.28)' : 'rgba(186,230,253,0.72)',
      fillStyle: 'solid',
      roughness: 0.9,
      seed: 807,
    }, g);
    rc.line(cx + R * 0.72, tableY, cx + R * 0.52, cy + R * 0.66, {
      stroke: cyan, strokeWidth: 1.2, strokeLineDash: [4, 3], roughness: 0.6, seed: 808,
    }, g);

    // 5 Non-overlapping right-hand tonal callout pills
    var ruleX = Math.round(vb.x + vb.w * 0.55);
    var callouts = [
      { ax: cx - R * 0.16, ay: cy - R * 0.42, ty: cy - R * 0.82, txt: '1. Điểm sáng gắt (Highlight)', col: accent },
      { ax: cx + R * 0.08, ay: cy - R * 0.16, ty: cy - R * 0.36, txt: '2. Sắc độ trung gian (Halftone)', col: isDark ? '#E2E8F0' : '#334155' },
      { ax: cx + R * 0.56, ay: cy + R * 0.14, ty: cy + R * 0.10, txt: '3. Bóng tối bản thân (Core Shadow)', col: isDark ? '#F8FAFC' : '#0F172A' },
      { ax: cx + R * 0.60, ay: cy + R * 0.58, ty: cy + R * 0.54, txt: '4. Phản quang nền (Reflected Light)', col: cyan },
      { ax: castCx + R * 0.45, ay: castCy, ty: castCy + scaleFs(14, vb), txt: '5. Bóng đổ mặt sàn (Cast Shadow)', col: isDark ? '#94A3B8' : '#475569' },
    ];
    var minGap = scaleFs(24, vb);
    var prevY = vb.y + (hasHdr ? 44 : 20);
    var pillQueue = [];
    callouts.forEach(function (co, idx) {
      var ly = Math.max(prevY + (idx === 0 ? 0 : minGap), Math.min(vb.y + vb.h - 14, co.ty));
      prevY = ly;
      rc.line(co.ax, co.ay, ruleX - 6, ly - 3, {
        stroke: isDark ? 'rgba(148,163,184,0.48)' : 'rgba(100,116,139,0.52)',
        strokeWidth: 1.05,
        strokeLineDash: [4, 3],
        roughness: 0.65,
        seed: 820 + idx,
      }, g);
      pillQueue.push({ txt: co.txt, y: ly, col: co.col });
    });

    drawPillLabel(g, 'Nguồn sáng 45°', lx, ly - scaleFs(15, vb), {
      textAnchor: 'start', fontSize: scaleFs(9.5, vb), fill: accent,
    });
    pillQueue.forEach(function (pq) {
      drawPillLabel(g, pq.txt, ruleX, pq.y, {
        textAnchor: 'start', fontSize: scaleFs(9.8, vb), fill: pq.col,
      });
    });

    reveal(rootSvg || host, 0.88);
    return makeRevealHandle(rootSvg || host, { group: g });
  }

  /**
   * Mathematically true 1-Point, 2-Point (Eye-Level / Bird's-Eye / Worm's-Eye) or Chiaroscuro Sketch Volume
   */
  function drawPerspectiveBox(rc, container, opts) {
    var norm = resolveDrawArgs(rc, container, opts);
    if (!norm) return null;
    rc = norm.rc;
    var host = norm.host;
    var vb = geometryViewBox(host, norm.opts);
    var isDark = norm.isDark;
    var u = norm.opts;
    var rootSvg = findRootSvg(host);
    var mode = String(u.mode || u.perspective || u.type || '').trim().toLowerCase();
    var modeStr = /^(?:1-point|2-point|birds-eye|worms-eye|chiaroscuro)$/.test(mode)
      ? mode : mode + ' ' + String(u.title || '').toLowerCase();
    if (/chiaroscuro|5\s*(?:vùng\s*)?sắc\s*độ|sắc\s*độ\s*sáng\s*tối|bóng\s*bản\s*thân.*bóng\s*đổ|khối\s*cầu.*ánh\s*sáng/.test(modeStr)) {
      return drawChiaroscuro(rc, host, u);
    }
    if (/1-?point|one-?point|(?:^|\s)(?:1|một)\s*điểm\s*tụ/.test(modeStr) && !/2\s*điểm\s*tụ|hai\s*điểm\s*tụ/.test(modeStr)) {
      return drawOnePointPerspective(rc, host, vb, isDark, u);
    }

    var isBirdsEye = /bird'?s?-?eye|chim\s*bay|mắt\s*chim|nhìn\s*từ\s*trên\s*cao|phối\s*cảnh\s*trên\s*cao/.test(modeStr);
    var isWormsEye = !isBirdsEye && /worm'?s?-?eye|mắt\s*kiến|mắt\s*ếch|ngước\s*nhìn|từ\s*dưới\s*lên/.test(modeStr);
    var hdrBadge = isBirdsEye ? 'PHỐI CẢNH GÓC CHIM BAY' : (isWormsEye ? 'PHỐI CẢNH GÓC MẮT KIẾN' : 'PHỐI CẢNH 2 ĐIỂM TỤ');
    var hasHdr = drawHeaderIfPresent(host, u.title, hdrBadge);
    var isAutoSvg = Boolean(rootSvg && rootSvg.classList && rootSvg.classList.contains('sketchviz-auto-svg'));
    var defY = isBirdsEye
      ? Math.round(vb.y + vb.h * (hasHdr ? 0.30 : 0.25))
      : (isWormsEye ? Math.round(vb.y + vb.h * 0.79) : Math.round(vb.y + vb.h * (hasHdr ? 0.56 : 0.54)));
    var defTopY = isBirdsEye
      ? Math.round(vb.y + vb.h * 0.50)
      : (isWormsEye ? Math.round(vb.y + vb.h * (hasHdr ? 0.23 : 0.19)) : Math.round(vb.y + vb.h * (hasHdr ? 0.30 : 0.27)));
    var defBaseY = isBirdsEye
      ? Math.round(vb.y + vb.h * 0.85)
      : (isWormsEye ? Math.round(vb.y + vb.h * 0.76) : Math.round(vb.y + vb.h * 0.85));
    var cfg = Object.assign(
      {
        cx: Math.round(vb.x + vb.w * 0.5),
        topY: defTopY,
        baseY: defBaseY,
        vpLeft: [Math.round(vb.x + vb.w * 0.09), defY],
        vpRight: [Math.round(vb.x + vb.w * 0.91), defY],
        leftRatio: 0.34,
        rightRatio: 0.4,
        stroke: isDark ? '#E2E8F0' : '#1E293B',
        leftFill: isDark ? 'rgba(56, 189, 248, 0.24)' : 'rgba(2, 132, 199, 0.18)',
        rightFill: isDark ? 'rgba(148, 163, 184, 0.28)' : 'rgba(15, 23, 42, 0.28)',
        roofFill: isDark ? 'rgba(251, 191, 36, 0.26)' : 'rgba(245, 158, 11, 0.22)',
        leftFillStyle: 'hachure',
        rightFillStyle: 'cross-hatch',
        roughness: 1.4,
        strokeWidth: 2.1,
        seed: 301,
      },
      u,
    );

    var grid = host.querySelector('.sketch-perspective-grid');
    if (!grid && rootSvg && rootSvg !== host) {
      var grids = rootSvg.querySelectorAll('.sketch-perspective-grid');
      if (grids.length === 1) grid = grids[0];
    }
    if (grid && grid.sketchVanishingPoints) {
      var points = grid.sketchVanishingPoints;
      ['vpLeft', 'vpRight'].forEach(function (key, index) {
        var supplied = u[key];
        if (supplied !== undefined && (!Array.isArray(supplied) ||
            supplied[0] !== points[index][0] || supplied[1] !== points[index][1])) {
          throw new RangeError('SketchViz: điểm tụ của khối khác với lưới đang vẽ.');
        }
        cfg[key] = points[index];
      });
    }
    checkVanishingPoints(cfg.vpLeft, cfg.vpRight);
    if (![cfg.cx, cfg.topY, cfg.baseY, cfg.leftRatio, cfg.rightRatio].every(Number.isFinite) ||
        cfg.topY >= cfg.baseY || cfg.cx <= cfg.vpLeft[0] || cfg.cx >= cfg.vpRight[0] ||
        cfg.leftRatio <= 0 || cfg.leftRatio >= 1 || cfg.rightRatio <= 0 || cfg.rightRatio >= 1) {
      throw new RangeError('SketchViz: kiểm tra cạnh đứng và độ sâu của hai mặt khối.');
    }

    // If caller invoked drawPerspectiveBox standalone on an auto-SVG without drawPerspectiveGrid, auto-render the HL + VP1/VP2 grid first!
    if (isAutoSvg && u.autoGrid !== false && rootSvg && !grid) {
      drawPerspectiveGrid(rc, host, {
        vpLeft: cfg.vpLeft,
        vpRight: cfg.vpRight,
        horizonLabel: isBirdsEye ? 'HL · Chân trời cao (Thấy mặt mái)' : (isWormsEye ? 'HL · Chân trời thấp' : undefined),
        showLabels: true,
      });
    }

    var g = svgEl('g', { class: 'sketch-perspective-box' }, host);
    var frontTop = [cfg.cx, cfg.topY];
    var frontBot = [cfg.cx, cfg.baseY];

    var leftTop = [lerp(frontTop[0], cfg.vpLeft[0], cfg.leftRatio), lerp(frontTop[1], cfg.vpLeft[1], cfg.leftRatio)];
    var leftBot = [lerp(frontBot[0], cfg.vpLeft[0], cfg.leftRatio), lerp(frontBot[1], cfg.vpLeft[1], cfg.leftRatio)];
    var rightTop = [lerp(frontTop[0], cfg.vpRight[0], cfg.rightRatio), lerp(frontTop[1], cfg.vpRight[1], cfg.rightRatio)];
    var rightBot = [lerp(frontBot[0], cfg.vpRight[0], cfg.rightRatio), lerp(frontBot[1], cfg.vpRight[1], cfg.rightRatio)];

    var backTop = lineIntersect(leftTop, cfg.vpRight, rightTop, cfg.vpLeft);
    var showRoof = cfg.vpLeft[1] < cfg.topY;
    if (showRoof || cfg.vpLeft[1] > cfg.baseY) {
      rc.polygon(
        showRoof ? [frontTop, leftTop, backTop, rightTop] :
          [frontBot, leftBot, lineIntersect(leftBot, cfg.vpRight, rightBot, cfg.vpLeft), rightBot],
        {
          stroke: cfg.stroke,
          strokeWidth: cfg.strokeWidth * 0.9,
          fill: cfg.roofFill,
          fillStyle: 'hachure',
          hachureGap: 7,
          roughness: cfg.roughness,
          seed: cfg.seed + 1,
        },
        g,
      );
    }

    rc.polygon(
      [frontTop, leftTop, leftBot, frontBot],
      {
        stroke: cfg.stroke,
        strokeWidth: cfg.strokeWidth,
        fill: cfg.leftFill,
        fillStyle: cfg.leftFillStyle,
        hachureAngle: -45,
        hachureGap: 8,
        roughness: cfg.roughness,
        seed: cfg.seed + 2,
      },
      g,
    );

    rc.polygon(
      [frontTop, rightTop, rightBot, frontBot],
      {
        stroke: cfg.stroke,
        strokeWidth: cfg.strokeWidth,
        fill: cfg.rightFill,
        fillStyle: cfg.rightFillStyle,
        hachureAngle: 45,
        hachureGap: 6,
        roughness: cfg.roughness,
        seed: cfg.seed + 3,
      },
      g,
    );

    rc.line(
      frontTop[0],
      frontTop[1],
      frontBot[0],
      frontBot[1],
      { stroke: cfg.stroke, strokeWidth: cfg.strokeWidth + 0.8, roughness: cfg.roughness * 0.8, seed: cfg.seed + 4 },
      g,
    );

    if (isAutoSvg && u.showCornerLabel !== false) {
      drawPillLabel(g, u.cornerLabel || 'Cạnh đứng chính ⊥ Đường chân trời', frontBot[0], Math.min(vb.y + vb.h - 10, frontBot[1] + scaleFs(20, vb)), {
        textAnchor: 'middle',
        fontSize: scaleFs(10.2, vb),
        fill: isDark ? '#38BDF8' : '#0284C7',
      });
    }

    // Ensure any earlier grid pill labels sit above box polygons in SVG paint order
    if (rootSvg) {
      var gridEl = rootSvg.querySelector('.sketch-perspective-grid');
      if (gridEl) {
        var gridLabels = Array.prototype.slice.call(gridEl.querySelectorAll('[data-sketch-pill="1"], [data-sketch-text="1"]'));
        gridLabels.forEach(function (el) { g.appendChild(el); });
      }
    }

    if (isAutoSvg) reveal(rootSvg || host, 0.88);

    return makeRevealHandle(rootSvg || host, {
      group: g,
      vertices: { frontTop: frontTop, frontBot: frontBot, leftTop: leftTop, leftBot: leftBot, rightTop: rightTop, rightBot: rightBot, backTop: backTop },
    });
  }

  /**
   * Rule of Thirds (3x3 Composition Grid + 4 Power Intersections) & Dynamic Symmetry Diagonal Grid
   */
  function drawCompositionGridMode(rc, host, vb, isDark, u, isDiagonal) {
    var rootSvg = findRootSvg(host);
    var hasHdr = drawHeaderIfPresent(
      host,
      u.title,
      isDiagonal ? 'ĐỐI XỨNG ĐỘNG · DYNAMIC SYMMETRY' : 'QUY TẮC 1/3 · RULE OF THIRDS',
    );
    var topPad = hasHdr ? Math.round(scaleFs(36, vb)) : 20;
    var botPad = Math.round(scaleFs(36, vb));
    var sidePad = Math.max(22, Math.round(vb.w * 0.08));
    var maxW = Math.max(160, vb.w - sidePad * 2);
    var maxH = Math.max(100, vb.h - topPad - botPad);
    var portrait = vb.h > vb.w * 1.2;
    var aspect = portrait ? 1 / 1.618 : 1.618;
    var h = Math.min(maxH, maxW / aspect);
    var w = h * aspect;
    var x = Math.round(vb.x + (vb.w - w) / 2);
    var y = Math.round(vb.y + topPad + (maxH - h) / 2);

    var stroke = adaptColor(u.stroke || (isDark ? '#CBD5E1' : '#334155'), isDark);
    var accent = adaptColor(u.spiralColor || u.accent || (isDark ? '#FBBF24' : '#D97706'), isDark);
    var cyan = isDark ? '#38BDF8' : '#0284C7';
    var g = svgEl('g', { class: isDiagonal ? 'sketch-dynamic-symmetry' : 'sketch-rule-of-thirds' }, host);

    rc.rectangle(x, y, w, h, {
      stroke: stroke,
      strokeWidth: 2.0,
      fill: isDark ? 'rgba(30,41,59,0.22)' : 'rgba(248,250,252,0.45)',
      fillStyle: 'solid',
      roughness: 1.15,
      seed: 450,
    }, g);

    if (!isDiagonal) {
      var x1 = x + w / 3;
      var x2 = x + (2 * w) / 3;
      var y1 = y + h / 3;
      var y2 = y + (2 * h) / 3;

      // Landscape horizon on lower 1/3 + focal subject silhouette at right 2/3 power line
      rc.polygon([[x, y2], [x + w * 0.28, y2 - h * 0.14], [x + w * 0.54, y2], [x + w, y2], [x + w, y + h], [x, y + h]], {
        stroke: isDark ? '#64748B' : '#94A3B8',
        strokeWidth: 1.2,
        fill: isDark ? 'rgba(56,189,248,0.12)' : 'rgba(14,165,233,0.10)',
        fillStyle: 'hachure',
        hachureGap: 10,
        roughness: 1.1,
        seed: 451,
      }, g);
      // Focal sketched tree/subject locked onto the (x2, y1..y2) right-third power intersection
      rc.line(x2, y2 + h * 0.16, x2, y1 + h * 0.04, { stroke: stroke, strokeWidth: 2.6, roughness: 1.2, seed: 452 }, g);
      rc.circle(x2, y1, Math.round(h * 0.24), {
        stroke: isDark ? '#34D399' : '#15803D',
        fill: isDark ? 'rgba(52,211,153,0.20)' : 'rgba(34,197,94,0.18)',
        fillStyle: 'hachure',
        hachureGap: 6,
        roughness: 1.35,
        seed: 453,
      }, g);

      // 3x3 Thirds Grid lines
      rc.line(x1, y, x1, y + h, { stroke: cyan, strokeWidth: 1.4, strokeLineDash: [6, 5], roughness: 0.75, seed: 454 }, g);
      rc.line(x2, y, x2, y + h, { stroke: cyan, strokeWidth: 1.4, strokeLineDash: [6, 5], roughness: 0.75, seed: 455 }, g);
      rc.line(x, y1, x + w, y1, { stroke: cyan, strokeWidth: 1.4, strokeLineDash: [6, 5], roughness: 0.75, seed: 456 }, g);
      rc.line(x, y2, x + w, y2, { stroke: cyan, strokeWidth: 1.4, strokeLineDash: [6, 5], roughness: 0.75, seed: 457 }, g);

      // 4 Power Intersections
      var pts4 = [[x1, y1, 'P1'], [x2, y1, 'P2 · Chủ thể'], [x1, y2, 'P3'], [x2, y2, 'P4']];
      pts4.forEach(function (pt, idx) {
        rc.circle(pt[0], pt[1], idx === 1 ? 16 : 12, {
          stroke: accent, fill: accent, fillStyle: 'solid', roughness: 0.9, seed: 460 + idx,
        }, g);
      });

      drawPillLabel(g, 'P1 · Điểm mạnh', x1 - 12, y1 - scaleFs(15, vb), {
        textAnchor: 'end', fontSize: scaleFs(9.6, vb), fill: accent,
      });
      drawPillLabel(g, 'P2 · Chủ thể (2/3)', x2 + 12, y1 - scaleFs(15, vb), {
        textAnchor: 'start', fontSize: scaleFs(9.8, vb), fill: accent,
      });
      drawPillLabel(g, 'Chân trời mốc 2/3 dưới', x + 12, y2 + scaleFs(19, vb), {
        textAnchor: 'start', fontSize: scaleFs(9.5, vb), fill: cyan,
      });
      drawPillLabel(g, portrait ? '9 ô · Đặt chủ thể hoặc chân trời ở mốc 1/3, 2/3' : 'Lưới Quy tắc 1/3 (3×3 = 9 ô)  ·  Đặt chủ thể & đường chân trời trùng trục 1/3 – 2/3', x + w * 0.5, y + h + scaleFs(22, vb), {
        textAnchor: 'middle', fontSize: scaleFs(10.0, vb), fill: accent,
      });
    } else {
      // Dynamic Symmetry: Baroque Diagonal (bottom-left -> top-right) + Sinister Diagonal + 2 Orthogonal Reciprocals
      var ax = x, ay = y + h, bx = x + w, by = y;
      var dx = bx - ax, dy = by - ay;
      var len2 = dx * dx + dy * dy || 1;
      // Foot of perpendicular from Top-Left (x, y) onto Baroque diagonal AB
      var t1 = ((x - ax) * dx + (y - ay) * dy) / len2;
      var e1 = [ax + t1 * dx, ay + t1 * dy];
      // Foot of perpendicular from Bottom-Right (x+w, y+h) onto Baroque diagonal AB
      var t2 = ((x + w - ax) * dx + (y + h - ay) * dy) / len2;
      var e2 = [ax + t2 * dx, ay + t2 * dy];

      // Secondary sinister diagonal (subtle)
      rc.line(x, y, x + w, y + h, {
        stroke: isDark ? 'rgba(148,163,184,0.38)' : 'rgba(100,116,139,0.38)',
        strokeWidth: 1.2,
        strokeLineDash: [6, 5],
        roughness: 0.75,
        seed: 470,
      }, g);
      // Primary Baroque diagonal
      rc.line(ax, ay, bx, by, {
        stroke: accent, strokeWidth: 2.6, roughness: 0.85, seed: 471,
      }, g);
      // Two 90-degree Reciprocal Diagonals
      rc.line(x, y, e1[0], e1[1], {
        stroke: cyan, strokeWidth: 1.9, strokeLineDash: [6, 4], roughness: 0.8, seed: 472,
      }, g);
      rc.line(x + w, y + h, e2[0], e2[1], {
        stroke: cyan, strokeWidth: 1.9, strokeLineDash: [6, 4], roughness: 0.8, seed: 473,
      }, g);

      rc.circle(e1[0], e1[1], 14, { stroke: accent, fill: accent, fillStyle: 'solid', seed: 474 }, g);
      rc.circle(e2[0], e2[1], 14, { stroke: accent, fill: accent, fillStyle: 'solid', seed: 475 }, g);

      drawPillLabel(g, 'E1 · Mắt vuông góc 90°', e1[0] - 12, e1[1] - scaleFs(16, vb), {
        textAnchor: 'end', fontSize: scaleFs(9.8, vb), fill: cyan,
      });
      drawPillLabel(g, 'E2 · Mắt đối xứng động 90°', e2[0] + 12, e2[1] + scaleFs(22, vb), {
        textAnchor: 'start', fontSize: scaleFs(9.8, vb), fill: cyan,
      });
      drawPillLabel(g, 'Đường chéo chính Baroque', x + 14, y + scaleFs(22, vb), {
        textAnchor: 'start', fontSize: scaleFs(9.6, vb), fill: accent,
      });
      drawPillLabel(g, portrait ? 'Hai đường đối ứng vuông góc với đường chéo chính' : 'Đối xứng Động (Dynamic Symmetry)  ·  Đường chéo chính & 2 Đường chéo đối ứng vuông góc 90°', x + w * 0.5, y + h + scaleFs(22, vb), {
        textAnchor: 'middle', fontSize: scaleFs(10.0, vb), fill: accent,
      });
    }

    reveal(rootSvg || host, 0.88);
    return makeRevealHandle(rootSvg || host, { group: g, rect: { x: x, y: y, w: w, h: h } });
  }

  /**
   * Hand-sketched Golden Ratio (1.618) Rectangles & Fibonacci Spiral (+ Rule of Thirds / Dynamic Symmetry)
   */
  function drawGoldenRatio(rc, container, opts, arg4, arg5) {
    var norm = resolveDrawArgs(rc, container, opts, arg4, arg5);
    if (!norm) return null;
    rc = norm.rc;
    var host = norm.host;
    var vb = geometryViewBox(host, norm.opts);
    var isDark = norm.isDark;
    var u = norm.opts;
    var mode = String(u.mode || u.grid || u.type || '').trim().toLowerCase();
    var modeProbe = /^(?:golden|rule-of-thirds|diagonal|dynamic-symmetry)$/.test(mode)
      ? mode : mode + ' ' + String(u.title || '').toLowerCase();
    if (/rule[\s-]*of[\s-]*thirds|một\s*phần\s*ba|1\s*\/\s*3|lưới\s*3\s*[x×]\s*3/.test(modeProbe)) {
      return drawCompositionGridMode(rc, host, vb, isDark, u, false);
    }
    if (/^diagonal$|dynamic[\s-]*symmetry|đối\s*xứng\s*động|đường\s*chéo\s*(?:động|baroque|đối\s*ứng)|baroque\s*diagonal/.test(modeProbe)) {
      return drawCompositionGridMode(rc, host, vb, isDark, u, true);
    }
    var phi = (1 + Math.sqrt(5)) / 2;
    ['width', 'height', 'x', 'y'].forEach(function (key) {
      if (u[key] !== undefined && (!Number.isFinite(u[key]) ||
          ((key === 'width' || key === 'height') && u[key] <= 0))) {
        throw new RangeError('SketchViz.drawGoldenRatio: kích thước hoặc tọa độ không hợp lệ.');
      }
    });
    var steps = u.steps === undefined ? 6 : u.steps;
    if (typeof steps === 'string' && steps.trim()) steps = Number(steps);
    if (!Number.isSafeInteger(steps) || steps < 0) {
      throw new RangeError('SketchViz.drawGoldenRatio: số bước phải là số nguyên không âm.');
    }
    var rootSvg = findRootSvg(host);
    var isAutoSvg = Boolean(rootSvg && rootSvg.classList && rootSvg.classList.contains('sketchviz-auto-svg'));
    var hasHdr = drawHeaderIfPresent(host, u.title, 'TỶ LỆ VÀNG φ = 1,618');

    var topPad = hasHdr ? Math.round(scaleFs(36, vb)) : Math.max(16, Math.min(vb.w, vb.h) * 0.06);
    var botPad = isAutoSvg && u.showRatioCallout !== false ? Math.round(scaleFs(36, vb)) : Math.max(16, Math.min(vb.w, vb.h) * 0.06);
    var sidePad = Math.max(18, vb.w * 0.06);
    var maxW = Math.max(120, vb.w - sidePad * 2);
    var maxH = Math.max(80, vb.h - topPad - botPad);

    // Caller dimensions bound the drawing; each subdivision needs a golden rectangle.
    var h = Math.min(u.height || maxH, maxH, (u.width || maxW) / phi, maxW / phi);
    var w = h * phi;

    var x = typeof u.x === 'number' ? u.x : vb.x + (vb.w - w) / 2;
    var y = typeof u.y === 'number' ? u.y : vb.y + topPad + (maxH - h) / 2;
    if (x + w > vb.x + vb.w - 10 || x < vb.x + 8) x = vb.x + (vb.w - w) / 2;
    if (y + h > vb.y + vb.h - botPad + 4 || y < vb.y + topPad - 4) y = vb.y + topPad + (maxH - h) / 2;

    var cfg = Object.assign(
      {
        stroke: isDark ? '#CBD5E1' : '#475569',
        spiralColor: isDark ? '#FBBF24' : '#D97706',
        fill: isDark ? 'rgba(251, 191, 36, 0.09)' : 'rgba(245, 158, 11, 0.08)',
        steps: 6,
        showLabels: true,
        roughness: 1.25,
        seed: 401,
      },
      u,
    );
    var g = svgEl('g', { class: 'sketch-golden-ratio' }, host);

    rc.rectangle(
      x,
      y,
      w,
      h,
      { stroke: cfg.stroke, strokeWidth: 1.9, fill: cfg.fill, fillStyle: 'hachure', hachureGap: 14, roughness: cfg.roughness, seed: cfg.seed },
      g,
    );

    var rx = x, ry = y, rw = w, rh = h;
    var spiralD = '';
    var pendingLabels = [];

    for (var i = 0; i < steps; i++) {
      var dir = i % 4;
      var s = dir === 0 || dir === 2 ? rh : rw;
      if (s < 0.5) break; // Finer subdivisions are invisible at this viewBox scale.
      var sx = rx;
      var sy = ry;
      var arcStart, arcEnd;
      var sqNode;

      if (dir === 0) {
        sqNode = rc.rectangle(sx, sy, s, s, { stroke: cfg.stroke, strokeWidth: 1.35, roughness: cfg.roughness, seed: cfg.seed + 10 + i }, g);
        arcStart = [sx, sy + s];
        arcEnd = [sx + s, sy];
        rx += s;
        rw -= s;
      } else if (dir === 1) {
        sqNode = rc.rectangle(sx, sy, s, s, { stroke: cfg.stroke, strokeWidth: 1.35, roughness: cfg.roughness, seed: cfg.seed + 10 + i }, g);
        arcStart = [sx, sy];
        arcEnd = [sx + s, sy + s];
        ry += s;
        rh -= s;
      } else if (dir === 2) {
        sx = rx + rw - s;
        sqNode = rc.rectangle(sx, sy, s, s, { stroke: cfg.stroke, strokeWidth: 1.35, roughness: cfg.roughness, seed: cfg.seed + 10 + i }, g);
        arcStart = [sx + s, sy];
        arcEnd = [sx, sy + s];
        rw -= s;
      } else {
        sy = ry + rh - s;
        sqNode = rc.rectangle(sx, sy, s, s, { stroke: cfg.stroke, strokeWidth: 1.35, roughness: cfg.roughness, seed: cfg.seed + 10 + i }, g);
        arcStart = [sx + s, sy + s];
        arcEnd = [sx, sy];
        rh -= s;
      }
      if (sqNode && sqNode.setAttribute) {
        sqNode.setAttribute('class', 'fibo-sq fibo-sq-' + i);
      }
      if (cfg.showLabels !== false && s >= scaleFs(38, vb)) {
        pendingLabels.push({
          txt: i === 0 ? 'a' : (i === 1 ? 'a/φ' : 'a/φ' + String(i).replace(/\d/g, function (digit) { return '⁰¹²³⁴⁵⁶⁷⁸⁹'[digit]; })),
          cx: sx + s * 0.5,
          cy: sy + s * 0.54,
          fs: Math.max(scaleFs(10.5, vb), Math.min(scaleFs(18, vb), Math.round(s * 0.16))),
        });
      }

      if (i === 0) {
        spiralD += 'M ' + arcStart[0].toFixed(1) + ' ' + arcStart[1].toFixed(1) + ' ';
      }
      spiralD += 'A ' + s.toFixed(1) + ' ' + s.toFixed(1) + ' 0 0 1 ' + arcEnd[0].toFixed(1) + ' ' + arcEnd[1].toFixed(1) + ' ';
    }

    var spNode = spiralD && rc.path(
      spiralD,
      { stroke: cfg.spiralColor, strokeWidth: 3.3, roughness: 0.9, bowing: 0.7, seed: cfg.seed + 99 },
      g,
    );
    if (spNode && spNode.setAttribute) {
      spNode.setAttribute('class', 'golden-spiral-line');
    }

    // Paint Fibonacci square labels AFTER spiral & hachure strokes with opaque pills -> 100% legible, 0 line collision!
    pendingLabels.forEach(function (pl) {
      drawPillLabel(g, pl.txt, pl.cx, pl.cy, {
        textAnchor: 'middle',
        fontSize: pl.fs,
        fontWeight: 800,
        fill: isDark ? '#E2E8F0' : '#334155',
      });
    });

    var portraitLegend = isAutoSvg && vb.h > vb.w * 1.2 && !u.ratioLabel &&
      vb.y + vb.h - y - h > 100 && u.showRatioCallout !== false;
    if (portraitLegend) {
      var bandY = y + h + (vb.y + vb.h - y - h) * 0.38;
      var cut = x + h;
      rc.line(x, bandY, cut, bandY, {stroke: cfg.spiralColor, strokeWidth: 4}, g);
      rc.line(cut, bandY, x + w, bandY, {stroke: cfg.stroke, strokeWidth: 4}, g);
      drawPillLabel(g, 'a ≈ 61,8%', (x + cut) / 2, bandY - 12, {fontSize: 13});
      drawPillLabel(g, 'b ≈ 38,2%', (cut + x + w) / 2, bandY - 12, {fontSize: 13});
      drawPillLabel(g, 'φ = (a + b)/a ≈ 1,618', x + w / 2, bandY + 27, {fontSize: 14});
      drawPillLabel(g, 'Các cung tròn xấp xỉ xoắn ốc', x + w / 2, bandY + 49, {fontSize: 12});
    } else if (isAutoSvg && u.showRatioCallout !== false && y + h + scaleFs(24, vb) <= vb.y + vb.h) {
      drawPillLabel(
        g,
        u.ratioLabel || 'a ≈ 61,8% chiều dài  ·  φ = (a + b)/a  ·  Cung tròn xấp xỉ xoắn ốc',
        x + w * 0.5,
        y + h + scaleFs(22, vb),
        {
          textAnchor: 'middle',
          fontSize: scaleFs(10.2, vb),
          fill: cfg.spiralColor,
        },
      );
    }

    if (isAutoSvg) reveal(rootSvg || host, 0.88);
    return makeRevealHandle(rootSvg || host, { group: g, rect: { x: x, y: y, w: w, h: h } });
  }

  /**
   * Architectural Dimension Line with 45-degree slash ticks & pill-backed collision-free label
   */
  function drawDimensionLine(rc, container, opts) {
    var norm = resolveDrawArgs(rc, container, opts);
    if (!norm) return null;
    rc = norm.rc;
    var host = norm.host;
    var vb = norm.vb;
    var isDark = norm.isDark;
    var cfg = Object.assign(
      { x1: 100, y1: 340, x2: 360, y2: 340, label: '12.0 m', color: isDark ? '#FBBF24' : '#D97706', seed: 501 },
      norm.opts,
    );
    cfg.color = adaptColor(cfg.color, isDark);
    var g = svgEl('g', { class: 'sketch-dimension' }, host);
    var dx = cfg.x2 - cfg.x1;
    var dy = cfg.y2 - cfg.y1;
    var len = Math.hypot(dx, dy) || 1;
    var nx = -dy / len;
    var ny = dx / len;
    var tick = 7;

    rc.line(cfg.x1, cfg.y1, cfg.x2, cfg.y2, { stroke: cfg.color, strokeWidth: 1.5, roughness: 0.9, seed: cfg.seed }, g);
    rc.line(cfg.x1 - nx * tick, cfg.y1 - ny * tick, cfg.x1 + nx * tick, cfg.y1 + ny * tick, { stroke: cfg.color, strokeWidth: 1.3, roughness: 0.8, seed: cfg.seed + 1 }, g);
    rc.line(cfg.x2 - nx * tick, cfg.y2 - ny * tick, cfg.x2 + nx * tick, cfg.y2 + ny * tick, { stroke: cfg.color, strokeWidth: 1.3, roughness: 0.8, seed: cfg.seed + 2 }, g);
    rc.line(cfg.x1 - 5, cfg.y1 + 5, cfg.x1 + 5, cfg.y1 - 5, { stroke: cfg.color, strokeWidth: 2.0, roughness: 0.7, seed: cfg.seed + 3 }, g);
    rc.line(cfg.x2 - 5, cfg.y2 + 5, cfg.x2 + 5, cfg.y2 - 5, { stroke: cfg.color, strokeWidth: 2.0, roughness: 0.7, seed: cfg.seed + 4 }, g);

    if (cfg.label) {
      var isVert = Math.abs(dy) > Math.abs(dx);
      var lx = (cfg.x1 + cfg.x2) / 2 + (isVert ? (nx < 0 ? -12 : 12) : 0);
      var ly = (cfg.y1 + cfg.y2) / 2 + (isVert ? 4 : (cfg.y1 > vb.y + vb.h * 0.78 ? -12 : 16));
      drawPillLabel(g, cfg.label, lx, ly, {
        textAnchor: isVert ? (nx < 0 ? 'end' : 'start') : 'middle',
        fontSize: scaleFs(11.2, vb),
        fill: cfg.color,
      });
    }
    return makeRevealHandle(findRootSvg(host) || host, { group: g });
  }

  /**
   * Minimalist Architectural Hand-Sketched Tree (Elevation / Site Sketch)
   */
  function drawSketchTree(rc, container, opts) {
    var norm = resolveDrawArgs(rc, container, opts);
    if (!norm) return null;
    rc = norm.rc;
    var host = norm.host;
    var isDark = norm.isDark;
    var cfg = Object.assign(
      {
        cx: 180,
        baseY: 345,
        height: 95,
        stroke: isDark ? '#34D399' : '#15803D',
        fill: isDark ? 'rgba(52, 211, 153, 0.20)' : 'rgba(34, 197, 94, 0.22)',
        trunkColor: isDark ? '#D97706' : '#78350F',
        seed: 601,
      },
      norm.opts,
    );
    var g = svgEl('g', { class: 'sketch-tree' }, host);
    var r = cfg.height * 0.42;
    var canopyY = cfg.baseY - cfg.height * 0.62;
    rc.line(cfg.cx, cfg.baseY, cfg.cx, canopyY + r * 0.35, { stroke: cfg.trunkColor, strokeWidth: 2.4, roughness: 1.5, seed: cfg.seed }, g);
    rc.line(cfg.cx, canopyY + r * 0.65, cfg.cx - r * 0.35, canopyY + r * 0.2, { stroke: cfg.trunkColor, strokeWidth: 1.5, roughness: 1.4, seed: cfg.seed + 1 }, g);
    rc.line(cfg.cx, canopyY + r * 0.55, cfg.cx + r * 0.35, canopyY + r * 0.15, { stroke: cfg.trunkColor, strokeWidth: 1.5, roughness: 1.4, seed: cfg.seed + 2 }, g);
    rc.circle(cfg.cx, canopyY, r * 2, { stroke: cfg.stroke, fill: cfg.fill, fillStyle: 'hachure', hachureGap: 6, roughness: 2.0, strokeWidth: 1.7, seed: cfg.seed + 3 }, g);
    return makeRevealHandle(findRootSvg(host) || host, { group: g });
  }

  /**
   * Fine-Arts 8-Head Proportion Canon / Architectural Le Corbusier Modulor & Human Scale Figure
   */
  function drawHumanScale(rc, container, opts) {
    var norm = resolveDrawArgs(rc, container, opts);
    if (!norm) return null;
    rc = norm.rc;
    var host = norm.host;
    var vb = norm.vb;
    var isDark = norm.isDark;
    var u = norm.opts;
    var rootSvg = findRootSvg(host);
    var isAutoSvg = Boolean(rootSvg && rootSvg.classList && rootSvg.classList.contains('sketchviz-auto-svg'));

    var rawH = typeof u.height === 'number' ? u.height : Math.round(vb.h * 0.62);
    // Compact companion silhouette when height < 110 (e.g. small human next to a building elevation)
    var isCompanion = rawH < 110 && !u.mode && !u.title;
    var hasHdr = !isCompanion && drawHeaderIfPresent(host, u.title, 'TỶ LỆ CON NGƯỜI · NHÂN TRẮC');

    var modeProbe = (String(u.mode || u.canon || '') + ' ' + String(u.title || '')).toLowerCase();
    var isEightHeads = /8\s*đầu|tám\s*đầu|eight|canon|mỹ\s*thuật|giải\s*phẫu|vitruvian/.test(modeProbe);

    var defX = isCompanion ? Math.round(vb.x + vb.w * 0.45) : Math.round(vb.x + vb.w * 0.34);
    var defBaseY = isCompanion ? Math.round(vb.y + vb.h * 0.86) : Math.round(vb.y + vb.h - scaleFs(28, vb));
    var maxStandH = defBaseY - (vb.y + (hasHdr ? scaleFs(56, vb) : scaleFs(34, vb)));
    var figH = isCompanion ? rawH : Math.min(Math.max(rawH, Math.round(vb.h * 0.56)), maxStandH);

    var cfg = Object.assign(
      {
        x: defX,
        baseY: defBaseY,
        height: figH,
        color: isDark ? '#E2E8F0' : '#1E293B',
        accent: isDark ? '#FBBF24' : '#D97706',
        guideColor: isDark ? 'rgba(56,189,248,0.45)' : 'rgba(2,132,199,0.45)',
        seed: 701,
      },
      u,
    );
    cfg.height = figH;
    cfg.baseY = isCompanion ? (u.baseY || defBaseY) : defBaseY;
    cfg.color = adaptColor(cfg.color, isDark);

    var g = svgEl('g', { class: 'sketch-human' }, host);
    var h = cfg.height;
    var fx = cfg.x;
    var by = cfg.baseY;
    var headH = h / 8;
    var headR = headH * 0.48;
    var topY = by - h;
    var headCy = topY + headR;

    // Ground datum line under figure
    if (!isCompanion) {
      rc.line(vb.x + vb.w * 0.12, by, vb.x + vb.w * 0.88, by, {
        stroke: isDark ? '#64748B' : '#94A3B8', strokeWidth: 1.5, roughness: 0.9, seed: cfg.seed + 20,
      }, g);
    }

    // Sketched anatomical human figure (8-head proportioned head, shoulders, torso, pelvis, arms, legs)
    rc.circle(fx, headCy, headR * 2, { stroke: cfg.color, fill: cfg.color, fillStyle: isCompanion ? 'solid' : 'hachure', hachureGap: 4, roughness: 1.1, seed: cfg.seed }, g);
    // Neck + Torso + Pelvis (from 1.15 head down to 4.0 head = groin midpoint!)
    var shoulderY = topY + headH * 1.38;
    var waistY = topY + headH * 3.0;
    var hipY = topY + headH * 4.0;
    var kneeY = topY + headH * 6.0;
    var shHalf = h * 0.115;
    var waistHalf = h * 0.072;
    var hipHalf = h * 0.088;

    rc.polygon(
      [
        [fx - shHalf, shoulderY],
        [fx + shHalf, shoulderY],
        [fx + waistHalf, waistY],
        [fx + hipHalf, hipY],
        [fx - hipHalf, hipY],
        [fx - waistHalf, waistY],
      ],
      { stroke: cfg.color, fill: isDark ? 'rgba(226,232,240,0.18)' : 'rgba(30,41,59,0.14)', fillStyle: 'hachure', hachureGap: 4.5, roughness: 1.15, seed: cfg.seed + 1 },
      g,
    );
    // Left arm (relaxed down to mid-thigh ~4.7 heads)
    rc.linearPath([[fx - shHalf, shoulderY], [fx - shHalf * 1.18, waistY], [fx - shHalf * 1.05, topY + headH * 4.65]], {
      stroke: cfg.color, strokeWidth: 2.0, roughness: 1.05, seed: cfg.seed + 2,
    }, g);
    // Right arm (raised Modulor reach when !isCompanion && !isEightHeads, else relaxed symmetric)
    if (!isCompanion && !isEightHeads) {
      var reachTopY = Math.max(vb.y + (hasHdr ? scaleFs(38, vb) : 14), topY - headH * 1.45);
      rc.linearPath([[fx + shHalf, shoulderY], [fx + shHalf * 1.25, topY + headH * 0.35], [fx + shHalf * 0.95, reachTopY]], {
        stroke: cfg.accent, strokeWidth: 2.1, roughness: 1.05, seed: cfg.seed + 3,
      }, g);
    } else {
      rc.linearPath([[fx + shHalf, shoulderY], [fx + shHalf * 1.18, waistY], [fx + shHalf * 1.05, topY + headH * 4.65]], {
        stroke: cfg.color, strokeWidth: 2.0, roughness: 1.05, seed: cfg.seed + 3,
      }, g);
    }
    // Two legs (hip 4/8 -> knee 6/8 -> ankle/foot 8/8)
    rc.linearPath([[fx - hipHalf * 0.55, hipY], [fx - hipHalf * 0.62, kneeY], [fx - hipHalf * 0.68, by]], {
      stroke: cfg.color, strokeWidth: 2.1, roughness: 1.0, seed: cfg.seed + 4,
    }, g);
    rc.linearPath([[fx + hipHalf * 0.55, hipY], [fx + hipHalf * 0.62, kneeY], [fx + hipHalf * 0.68, by]], {
      stroke: cfg.color, strokeWidth: 2.1, roughness: 1.0, seed: cfg.seed + 5,
    }, g);

    // Rich Fine-Arts / Architectural Proportion Ruler on the right when standalone!
    if (!isCompanion && isAutoSvg && u.showGuides !== false) {
      var ruleX0 = fx + shHalf + scaleFs(24, vb);
      var ruleX1 = Math.min(vb.x + vb.w - scaleFs(172, vb), fx + vb.w * 0.22);
      var minPillGap = scaleFs(20, vb);
      var pendingRulerPills = [];
      var prevPillY = -1e9;
      if (isEightHeads) {
        var marks8 = [
          [0, '0 · Đỉnh đầu'],
          [1, '1 đầu · Cằm'],
          [2, '2 đầu · Ngực'],
          [3, '3 đầu · Rốn / Eo'],
          [4, '4 đầu · Trung điểm (1/2)'],
          [6, '6 đầu · Khớp gối'],
          [8, '8 đầu · Mặt đất'],
        ];
        marks8.forEach(function (mk, idx) {
          var my = topY + headH * mk[0];
          var ly = Math.max(prevPillY + minPillGap, my + 3);
          prevPillY = ly;
          rc.line(fx - shHalf - 10, my, ruleX1, my, {
            stroke: mk[0] === 4 ? cfg.accent : cfg.guideColor,
            strokeWidth: mk[0] === 4 ? 1.5 : 1.0,
            strokeLineDash: [5, 4],
            roughness: 0.75,
            seed: cfg.seed + 30 + idx,
          }, g);
          pendingRulerPills.push({
            txt: mk[1],
            y: ly,
            fs: scaleFs(9.6, vb),
            fill: mk[0] === 4 ? cfg.accent : (isDark ? '#CBD5E1' : '#334155'),
          });
        });
      } else {
        var reachY = Math.max(vb.y + (hasHdr ? scaleFs(38, vb) : 14), topY - headH * 1.55);
        var datums = [
          [reachY, 'Tầm tay với · 2,16 m', cfg.accent],
          [topY, 'Chiều cao đứng · 1,75 m', isDark ? '#38BDF8' : '#0284C7'],
          [topY + headH * 0.72, 'Tầm mắt nhìn · 1,60 m', isDark ? '#CBD5E1' : '#334155'],
          [waistY, 'Rốn Modulor · 1,13 m', cfg.accent],
          [topY + headH * 4.65, 'Mặt bàn / Bệ · 0,75 m', isDark ? '#34D399' : '#059669'],
        ];
        datums.forEach(function (dt, idx) {
          var ly = Math.max(prevPillY + minPillGap, dt[0] + 3);
          prevPillY = ly;
          rc.line(ruleX0 - 12, dt[0], ruleX1, dt[0], {
            stroke: cfg.guideColor, strokeWidth: 1.1, strokeLineDash: [5, 4], roughness: 0.75, seed: cfg.seed + 40 + idx,
          }, g);
          if (Math.abs(ly - 3 - dt[0]) > 2.5) {
            rc.line(ruleX1, dt[0], ruleX1 + 6, ly - 3, {
              stroke: cfg.guideColor, strokeWidth: 1.0, roughness: 0.5, seed: cfg.seed + 60 + idx,
            }, g);
          }
          pendingRulerPills.push({
            txt: dt[1],
            y: ly,
            fs: scaleFs(9.8, vb),
            fill: dt[2],
          });
        });
      }
      pendingRulerPills.forEach(function (pl) {
        drawPillLabel(g, pl.txt, ruleX1 + 8, pl.y, {
          textAnchor: 'start',
          fontSize: pl.fs,
          fill: pl.fill,
        });
      });
    }

    if (isAutoSvg && !isCompanion) reveal(rootSvg || host, 0.88);
    return makeRevealHandle(rootSvg || host, { group: g });
  }

  global.SketchViz = {
    clear: clear,
    create: create,
    createLayer: createLayer,
    createText: createText,
    reveal: reveal,
    drawPerspectiveGrid: drawPerspectiveGrid,
    drawPerspectiveBox: drawPerspectiveBox,
    drawChiaroscuro: drawChiaroscuro,
    drawGoldenRatio: drawGoldenRatio,
    drawDimensionLine: drawDimensionLine,
    drawSketchTree: drawSketchTree,
    drawHumanScale: drawHumanScale,
  };
})(typeof window !== 'undefined' ? window : globalThis);
