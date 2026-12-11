/* AI Lecture Video Studio — Clean-Room MIT 2D & 3D Mathematical Geometry Engine (Offline) */
(function (global) {
  'use strict';
  if (global.MathViz) return;

  var SVG_NS = 'http://www.w3.org/2000/svg';

  function detectIsLightTheme() {
    try {
      var bg = (global.getComputedStyle && document.body && global.getComputedStyle(document.body).backgroundColor) || '';
      var m = bg.match(/(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
      if (m) return (Number(m[1]) * 299 + Number(m[2]) * 587 + Number(m[3]) * 114) / 1000 > 150;
    } catch (_) {}
    return false;
  }

  function resolveSvgHost(target) {
    if (!target) return null;
    var el = typeof target === 'string' ? document.querySelector(target) : target;
    if (!el) return null;
    if (el.namespaceURI === SVG_NS) return el;
    // Auto-mount a responsive <svg> when caller passes an HTML <div> container like "#sim"
    var existing = el.querySelector && el.querySelector(':scope > svg.mathviz-auto-svg');
    if (existing) return existing;
    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'mathviz-auto-svg');
    svg.setAttribute('viewBox', '0 0 640 380');
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    svg.setAttribute('style', 'width:100%;height:100%;display:block;overflow:visible');
    if (typeof el.appendChild === 'function') el.appendChild(svg);
    return svg;
  }

  function elSvg(tag, attrs, parent) {
    var node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (var k in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, k) && attrs[k] !== undefined && attrs[k] !== null) {
          node.setAttribute(k, String(attrs[k]));
        }
      }
    }
    var host = resolveSvgHost(parent);
    if (host && typeof host.appendChild === 'function') host.appendChild(node);
    return node;
  }

  function clearNode(node) {
    var host = resolveSvgHost(node);
    if (!host) return;
    while (host.firstChild) host.removeChild(host.firstChild);
  }

  // Patch global katex.render/renderToString defaults to strict:false so Vietnamese text inside formulas never spams console warnings
  if (global.katex && !global.katex.__viStrictPatched) {
    global.katex.__viStrictPatched = true;
    var origRender = global.katex.render;
    if (typeof origRender === 'function') {
      global.katex.render = function (tex, el, opts) {
        return origRender.call(this, tex, el, Object.assign({ throwOnError: false, strict: false }, opts || {}));
      };
    }
    var origRenderToString = global.katex.renderToString;
    if (typeof origRenderToString === 'function') {
      global.katex.renderToString = function (tex, opts) {
        return origRenderToString.call(this, tex, Object.assign({ throwOnError: false, strict: false }, opts || {}));
      };
    }
  }

  // 1. Safe KaTeX LaTeX Renderer (offline, zero throw)
  function renderTex(target, latex, opts) {
    var el = typeof target === 'string' ? document.querySelector(target) : target;
    if (!el) return;
    // Auto-heal common single-backslash JS string escape accidents (e.g. "\frac" -> "\x0Crac", "\to" -> "\x09o", "\right" -> "\x0Dight")
    var texStr = String(latex || '')
      .replace(/\x0Crac\b/g, '\\frac')
      .replace(/\x09(o|ext|heta|imes|an|au)\b/g, '\\t$1')
      .replace(/\x0D(ight|ho)\b/g, '\\r$1')
      .replace(/\x08(eta|ar|inom)\b/g, '\\b$1')
      .replace(/\x0A(abla|eq|u)\b/g, '\\n$1');
    try { el.setAttribute('data-alv-latex', texStr); } catch (e) {}
    var o = Object.assign({ displayMode: false, throwOnError: false, strict: false }, opts || {});
    try {
      if (global.katex && typeof global.katex.render === 'function') {
        global.katex.render(texStr, el, o);
        return;
      }
    } catch (e) {
      // graceful fallback below
    }
    el.textContent = texStr;
  }

  // 2. Exact 2D Coordinate Plane Oxy (3Blue1Brown / Textbook style)
  function createAxes2D(container, opts) {
    var isLight = detectIsLightTheme();
    var rawOpts = opts || {};
    var o = Object.assign(
      {
        x: 60,
        y: 30,
        width: 520,
        height: 320,
        xRange: rawOpts.xDomain || [-5, 5],
        yRange: rawOpts.yDomain || [-3, 3],
        gridStepX: 1,
        gridStepY: 1,
        gridColor: isLight ? 'rgba(100,116,139,0.18)' : 'rgba(148,163,184,0.18)',
        axisColor: isLight ? '#475569' : '#94A3B8',
        labelColor: isLight ? '#1E293B' : '#CBD5E1',
        showTicks: true,
      },
      rawOpts,
    );

    var g = elSvg('g', { class: 'mathviz-axes-2d' }, container);
    var xMin = o.xRange[0];
    var xMax = o.xRange[1];
    var yMin = o.yRange[0];
    var yMax = o.yRange[1];

    function toX(vx) {
      return o.x + ((vx - xMin) / (xMax - xMin)) * o.width;
    }
    function toY(vy) {
      return o.y + o.height - ((vy - yMin) / (yMax - yMin)) * o.height;
    }
    function pt(vx, vy) {
      return { x: toX(vx), y: toY(vy) };
    }
    // Dual-compatible coordinate mapper: supports BOTH `const [px, py] = axes.toPx(x, y)` AND `axes.toPx(x, y).x`!
    function toPx(vx, vy) {
      var px = toX(vx);
      var py = toY(vy);
      var pair = [px, py];
      pair.x = px;
      pair.y = py;
      return pair;
    }

    // Subtle coordinate grid
    if (o.gridStepX > 0) {
      for (var gx = Math.ceil(xMin / o.gridStepX) * o.gridStepX; gx <= xMax + 1e-6; gx += o.gridStepX) {
        var sx = toX(gx);
        elSvg('line', { x1: sx, y1: o.y, x2: sx, y2: o.y + o.height, stroke: o.gridColor, 'stroke-width': 1 }, g);
      }
    }
    if (o.gridStepY > 0) {
      for (var gy = Math.ceil(yMin / o.gridStepY) * o.gridStepY; gy <= yMax + 1e-6; gy += o.gridStepY) {
        var sy = toY(gy);
        elSvg('line', { x1: o.x, y1: sy, x2: o.x + o.width, y2: sy, stroke: o.gridColor, 'stroke-width': 1 }, g);
      }
    }

    // Main Ox & Oy axes
    var oxY = Math.max(o.y, Math.min(o.y + o.height, toY(0)));
    var oyX = Math.max(o.x, Math.min(o.x + o.width, toX(0)));
    elSvg('line', { x1: o.x, y1: oxY, x2: o.x + o.width + 8, y2: oxY, stroke: o.axisColor, 'stroke-width': 1.8 }, g);
    elSvg('polygon', {
      points: (o.x + o.width + 12) + ',' + oxY + ' ' + (o.x + o.width + 4) + ',' + (oxY - 4) + ' ' + (o.x + o.width + 4) + ',' + (oxY + 4),
      fill: o.axisColor,
    }, g);
    elSvg('line', { x1: oyX, y1: o.y + o.height, x2: oyX, y2: o.y - 8, stroke: o.axisColor, 'stroke-width': 1.8 }, g);
    elSvg('polygon', {
      points: oyX + ',' + (o.y - 12) + ' ' + (oyX - 4) + ',' + (o.y - 4) + ' ' + (oyX + 4) + ',' + (o.y - 4),
      fill: o.axisColor,
    }, g);

    var tx = elSvg('text', { x: o.x + o.width + 14, y: oxY + 5, fill: o.labelColor, 'font-size': 13, 'font-weight': 700, 'font-style': 'italic' }, g);
    tx.textContent = 'x';
    var ty = elSvg('text', { x: oyX + 8, y: o.y - 6, fill: o.labelColor, 'font-size': 13, 'font-weight': 700, 'font-style': 'italic' }, g);
    ty.textContent = 'y';

    if (o.showTicks) {
      for (var txVal = Math.ceil(xMin); txVal <= Math.floor(xMax); txVal += Math.max(1, Math.round(o.gridStepX))) {
        if (txVal === 0) continue;
        var px = toX(txVal);
        elSvg('line', { x1: px, y1: oxY - 3, x2: px, y2: oxY + 3, stroke: o.axisColor, 'stroke-width': 1.2 }, g);
        var lbl = elSvg('text', { x: px, y: oxY + 15, fill: o.labelColor, 'font-size': 10, 'text-anchor': 'middle' }, g);
        lbl.textContent = String(txVal);
      }
      for (var tyVal = Math.ceil(yMin); tyVal <= Math.floor(yMax); tyVal += Math.max(1, Math.round(o.gridStepY))) {
        if (tyVal === 0) continue;
        var py = toY(tyVal);
        elSvg('line', { x1: oyX - 3, y1: py, x2: oyX + 3, y2: py, stroke: o.axisColor, 'stroke-width': 1.2 }, g);
        var lblY = elSvg('text', { x: oyX - 8, y: py + 3.5, fill: o.labelColor, 'font-size': 10, 'text-anchor': 'end' }, g);
        lblY.textContent = String(tyVal);
      }
    }

    return {
      group: g,
      options: o,
      toX: toX,
      toY: toY,
      sx: toX,
      sy: toY,
      xScale: toX,
      yScale: toY,
      pt: pt,
      toPx: toPx,
      toPixel: pt,
      toScreen: pt,
    };
  }

  function isAxesObject(x) {
    return Boolean(x && typeof x === 'object' && typeof x.toX === 'function' && typeof x.toY === 'function');
  }

  // 3. Exact Function Plotter y = f(x) with Asymptote Safety (polymorphic: accepts (axes, fn, opts) OR (container, axes, fn, opts))
  function plotFunction(a0, a1, a2, a3) {
    var axes = isAxesObject(a0) ? a0 : isAxesObject(a1) ? a1 : createAxes2D(a0, {});
    var fn = isAxesObject(a0) ? a1 : a2;
    var opts = isAxesObject(a0) ? a2 : a3;
    if (typeof fn !== 'function') return null;
    var o = Object.assign(
      {
        xMin: axes.options.xRange[0],
        xMax: axes.options.xRange[1],
        samples: 180,
        color: '#38BDF8',
        strokeWidth: 2.8,
        dash: undefined,
        parent: axes.group,
      },
      opts || {},
    );
    var yMin = axes.options.yRange[0];
    var yMax = axes.options.yRange[1];
    var ySpan = yMax - yMin;
    var dParts = [];
    var penDown = false;
    var prevY = null;
    for (var i = 0; i <= o.samples; i++) {
      var vx = o.xMin + (i / o.samples) * (o.xMax - o.xMin);
      var vy;
      try {
        vy = fn(vx);
      } catch (e) {
        vy = NaN;
      }
      if (!Number.isFinite(vy) || vy < yMin - ySpan * 0.5 || vy > yMax + ySpan * 0.5) {
        penDown = false;
        prevY = null;
        continue;
      }
      if (prevY !== null && Math.abs(vy - prevY) > ySpan * 0.75) {
        penDown = false;
      }
      var sx = axes.toX(vx).toFixed(2);
      var sy = axes.toY(vy).toFixed(2);
      dParts.push((penDown ? 'L' : 'M') + sx + ',' + sy);
      penDown = true;
      prevY = vy;
    }
    return elSvg(
      'path',
      {
        d: dParts.join(' '),
        fill: 'none',
        stroke: o.color,
        'stroke-width': o.strokeWidth,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        'stroke-dasharray': o.dash,
      },
      o.parent,
    );
  }

  // 4. Exact Animated Riemann Sum (polymorphic: accepts (axes, fn, opts), (container, axes, fn, opts), (axes, fn, a, b, n, opts), OR (container, axes, fn, a, b, n, opts))
  function plotRiemannSum(a0, a1, a2, a3, a4, a5, a6) {
    var hasContainerArg = !isAxesObject(a0) && isAxesObject(a1);
    var axes = isAxesObject(a0) ? a0 : hasContainerArg ? a1 : createAxes2D(a0, {});
    var fn = hasContainerArg ? a2 : a1;
    var arg2 = hasContainerArg ? a3 : a2;
    var arg3 = hasContainerArg ? a4 : a3;
    var arg4 = hasContainerArg ? a5 : a4;
    var arg5 = hasContainerArg ? a6 : a5;
    if (typeof fn !== 'function') return { group: axes.group, area: 0 };
    var rawOpts = {};
    if (typeof arg2 === 'number') {
      rawOpts = Object.assign({}, typeof arg5 === 'object' && arg5 ? arg5 : {});
      rawOpts.a = arg2;
      if (typeof arg3 === 'number') rawOpts.b = arg3;
      if (typeof arg4 === 'number') rawOpts.n = arg4;
    } else if (arg2 && typeof arg2 === 'object') {
      rawOpts = Object.assign({}, arg2);
    }
    if (rawOpts.method && !rawOpts.mode) rawOpts.mode = rawOpts.method;
    var o = Object.assign(
      {
        a: 0,
        b: 3,
        n: 10,
        mode: 'mid',
        fill: 'rgba(56,189,248,0.28)',
        stroke: '#38BDF8',
        strokeWidth: 1.2,
        parent: axes.group,
      },
      rawOpts,
    );
    if (o.replace !== false && o.parent && typeof o.parent.querySelectorAll === 'function') {
      Array.prototype.slice.call(o.parent.querySelectorAll('.mathviz-riemann')).forEach(function (old) {
        if (old.parentNode) old.parentNode.removeChild(old);
      });
    }
    var g = elSvg('g', { class: 'mathviz-riemann' }, o.parent);
    var n = Math.max(1, Math.min(80, Math.round(o.n)));
    var dx = (o.b - o.a) / n;
    var y0 = axes.toY(0);
    var sum = 0;
    for (var i = 0; i < n; i++) {
      var xL = o.a + i * dx;
      var xSample = o.mode === 'left' ? xL : o.mode === 'right' ? xL + dx : xL + dx * 0.5;
      var val = fn(xSample);
      if (!Number.isFinite(val)) continue;
      sum += val * dx;
      var sx1 = axes.toX(xL);
      var sx2 = axes.toX(xL + dx);
      var syVal = axes.toY(val);
      elSvg(
        'rect',
        {
          x: Math.min(sx1, sx2).toFixed(2),
          y: Math.min(y0, syVal).toFixed(2),
          width: Math.max(0.5, Math.abs(sx2 - sx1)).toFixed(2),
          height: Math.max(0.5, Math.abs(syVal - y0)).toFixed(2),
          fill: o.fill,
          stroke: o.stroke,
          'stroke-width': o.strokeWidth,
        },
        g,
      );
    }
    return { group: g, area: sum };
  }

  // 5. Exact Sliding Tangent Line + Derivative Slope Triangle (polymorphic: accepts (axes, fn, x0, opts) OR (container, axes, fn, x0, opts))
  function plotTangent(a0, a1, a2, a3, a4) {
    var hasContainerArg = !isAxesObject(a0) && isAxesObject(a1);
    var axes = isAxesObject(a0) ? a0 : hasContainerArg ? a1 : createAxes2D(a0, {});
    var fn = hasContainerArg ? a2 : a1;
    var x0 = hasContainerArg ? a3 : a2;
    var opts = hasContainerArg ? a4 : a3;
    if (typeof fn !== 'function') return { group: axes.group, y0: 0, slope: 0 };
    if (typeof x0 !== 'number') x0 = 1;
    var o = Object.assign(
      {
        h: 0.001,
        halfSpan: 1.5,
        color: '#F59E0B',
        pointColor: '#FBBF24',
        showTriangle: true,
        parent: axes.group,
      },
      opts || {},
    );
    var y0 = fn(x0);
    var slope = (fn(x0 + o.h) - fn(x0 - o.h)) / (2 * o.h);
    if (o.replace !== false && o.parent && typeof o.parent.querySelectorAll === 'function') {
      Array.prototype.slice.call(o.parent.querySelectorAll('.mathviz-tangent')).forEach(function (old) {
        if (old.parentNode) old.parentNode.removeChild(old);
      });
    }
    var g = elSvg('g', { class: 'mathviz-tangent' }, o.parent);
    if (!Number.isFinite(y0) || !Number.isFinite(slope)) return { group: g, y0: 0, slope: 0 };

    var x1 = x0 - o.halfSpan;
    var y1 = y0 - slope * o.halfSpan;
    var x2 = x0 + o.halfSpan;
    var y2 = y0 + slope * o.halfSpan;

    elSvg(
      'line',
      {
        x1: axes.toX(x1),
        y1: axes.toY(y1),
        x2: axes.toX(x2),
        y2: axes.toY(y2),
        stroke: o.color,
        'stroke-width': 2.4,
        'stroke-linecap': 'round',
      },
      g,
    );

    if (o.showTriangle) {
      var step = Math.min(0.8, o.halfSpan * 0.55);
      var pA = axes.pt(x0, y0);
      var pB = axes.pt(x0 + step, y0);
      var pC = axes.pt(x0 + step, y0 + slope * step);
      elSvg('line', { x1: pA.x, y1: pA.y, x2: pB.x, y2: pB.y, stroke: '#34D399', 'stroke-width': 1.8, 'stroke-dasharray': '4 3' }, g);
      elSvg('line', { x1: pB.x, y1: pB.y, x2: pC.x, y2: pC.y, stroke: '#F87171', 'stroke-width': 1.8, 'stroke-dasharray': '4 3' }, g);
    }

    var p0 = axes.pt(x0, y0);
    elSvg('circle', { cx: p0.x, cy: p0.y, r: 5.5, fill: o.pointColor, stroke: '#0F172A', 'stroke-width': 1.8 }, g);
    return { group: g, y0: y0, slope: slope };
  }

  // 6. 3Blue1Brown 2x2 Linear Matrix Transformation Grid (interpolates I -> M at progress t in [0..1]; polymorphic if box is omitted)
  function drawMatrixGrid(container, a1, a2, a3, a4) {
    var hasBox = Boolean(a1 && !Array.isArray(a1) && typeof a1 === 'object' && typeof a1.width === 'number');
    var box = hasBox ? a1 : { x: 40, y: 20, width: 560, height: 340 };
    var matrix2x2 = hasBox ? a2 : Array.isArray(a1) ? a1 : [[1.4, 0.5], [0.2, 1.2]];
    var t = typeof (hasBox ? a3 : a2) === 'number' ? (hasBox ? a3 : a2) : 1;
    var opts = hasBox ? a4 : a3;
    var o = Object.assign(
      {
        range: 3,
        baseGridColor: 'rgba(148,163,184,0.16)',
        transformedColor: 'rgba(56,189,248,0.45)',
        iHatColor: '#34D399',
        jHatColor: '#F87171',
      },
      opts || {},
    );
    clearNode(container);
    var cx = box.x + box.width / 2;
    var cy = box.y + box.height / 2;
    var unit = Math.min(box.width, box.height) / (o.range * 2.4);
    var m00 = 1 + (matrix2x2[0][0] - 1) * t;
    var m01 = 0 + matrix2x2[0][1] * t;
    var m10 = 0 + matrix2x2[1][0] * t;
    var m11 = 1 + (matrix2x2[1][1] - 1) * t;

    function mapPt(vx, vy, transformed) {
      var tx = transformed ? m00 * vx + m01 * vy : vx;
      var ty = transformed ? m10 * vx + m11 * vy : vy;
      return { x: cx + tx * unit, y: cy - ty * unit };
    }

    for (var k = -o.range; k <= o.range; k++) {
      var a1 = mapPt(k, -o.range, false);
      var a2 = mapPt(k, o.range, false);
      elSvg('line', { x1: a1.x, y1: a1.y, x2: a2.x, y2: a2.y, stroke: o.baseGridColor, 'stroke-width': 1 }, container);
      var b1 = mapPt(-o.range, k, false);
      var b2 = mapPt(o.range, k, false);
      elSvg('line', { x1: b1.x, y1: b1.y, x2: b2.x, y2: b2.y, stroke: o.baseGridColor, 'stroke-width': 1 }, container);

      var ta1 = mapPt(k, -o.range, true);
      var ta2 = mapPt(k, o.range, true);
      elSvg('line', { x1: ta1.x, y1: ta1.y, x2: ta2.x, y2: ta2.y, stroke: o.transformedColor, 'stroke-width': k === 0 ? 2 : 1.2 }, container);
      var tb1 = mapPt(-o.range, k, true);
      var tb2 = mapPt(o.range, k, true);
      elSvg('line', { x1: tb1.x, y1: tb1.y, x2: tb2.x, y2: tb2.y, stroke: o.transformedColor, 'stroke-width': k === 0 ? 2 : 1.2 }, container);
    }

    // Unit square shaded area (= |det(M)|)
    var p00 = mapPt(0, 0, true);
    var p10 = mapPt(1, 0, true);
    var p11 = mapPt(1, 1, true);
    var p01 = mapPt(0, 1, true);
    elSvg('polygon', {
      points: [p00, p10, p11, p01].map(function (p) { return p.x.toFixed(1) + ',' + p.y.toFixed(1); }).join(' '),
      fill: 'rgba(251,191,36,0.22)',
      stroke: '#FBBF24',
      'stroke-width': 1.5,
    }, container);

    // Basis vectors i-hat and j-hat
    elSvg('line', { x1: p00.x, y1: p00.y, x2: p10.x, y2: p10.y, stroke: o.iHatColor, 'stroke-width': 3.2, 'stroke-linecap': 'round' }, container);
    elSvg('circle', { cx: p10.x, cy: p10.y, r: 4.5, fill: o.iHatColor }, container);
    elSvg('line', { x1: p00.x, y1: p00.y, x2: p01.x, y2: p01.y, stroke: o.jHatColor, 'stroke-width': 3.2, 'stroke-linecap': 'round' }, container);
    elSvg('circle', { cx: p01.x, cy: p01.y, r: 4.5, fill: o.jHatColor }, container);
    return { det: m00 * m11 - m01 * m10 };
  }

  // 7. Exact 3D Camera for Hình học Không gian (Oxyz), Hình học Họa hình & Surfaces z = f(x, y)
  // Supports mode: 'perspective' (default) | 'orthographic' | 'isometric' | 'cabinet'
  function createCamera3D(opts) {
    var raw = opts || {};
    var mode = raw.mode || 'perspective';
    var defaultYaw = mode === 'isometric' ? Math.PI / 4 : 0.65;
    var defaultPitch = mode === 'isometric' ? Math.atan(1 / Math.sqrt(2)) : 0.42;
    var o = Object.assign(
      {
        mode: mode,
        cx: 320,
        cy: 220,
        scale: 78,
        yaw: defaultYaw,
        pitch: defaultPitch,
        fov: 7.5,
      },
      raw,
    );
    var cosY = Math.cos(o.yaw);
    var sinY = Math.sin(o.yaw);
    var cosP = Math.cos(o.pitch);
    var sinP = Math.sin(o.pitch);

    // Right-handed math Oxyz: x forward-left, y right, z vertical UP
    // Supports cam.project(x, y, z), cam.project([x, y, z]), and cam.project({ x, y, z })
    function project(x, y, z) {
      if (Array.isArray(x)) {
        z = Number(x[2]) || 0;
        y = Number(x[1]) || 0;
        x = Number(x[0]) || 0;
      } else if (x && typeof x === 'object') {
        z = Number(x.z) || 0;
        y = Number(x.y) || 0;
        x = Number(x.x) || 0;
      } else {
        x = Number(x) || 0;
        y = Number(y) || 0;
        z = Number(z) || 0;
      }

      var screenX, screenY, depth, factor;
      if (o.mode === 'cabinet') {
        // Classic textbook oblique cabinet projection (XZ plane true-shape, Y recedes at 45 deg * 0.5)
        var k = 0.5 * Math.SQRT1_2;
        factor = 1;
        depth = -y;
        screenX = o.cx + (x - y * k) * o.scale;
        screenY = o.cy - (z - y * k) * o.scale;
      } else {
        var rx = x * cosY - y * sinY;
        var ry = x * sinY + y * cosY;
        var rz = z;
        var py = ry * cosP - rz * sinP;
        var pz = ry * sinP + rz * cosP;
        depth = py;
        if (o.mode === 'orthographic' || o.mode === 'isometric') {
          factor = 1;
        } else {
          var dist = Math.max(1.2, o.fov - py);
          factor = o.fov / dist;
        }
        screenX = o.cx + rx * o.scale * factor;
        screenY = o.cy - pz * o.scale * factor;
      }

      // Hybrid Array + Object: supports pt.x/pt.y, pt[0]/pt[1], and pt.join(',') simultaneously
      var out = [screenX, screenY];
      out.x = screenX;
      out.y = screenY;
      out.depth = depth;
      out.scale = factor;
      return out;
    }

    return { options: o, project: project };
  }

  // 8. 3D Coordinate Axes Ox, Oy, Oz
  function drawAxes3D(container, cam, opts) {
    var o = Object.assign({ size: 2.2, color: '#64748B', labelColor: '#CBD5E1' }, opts || {});
    var origin = cam.project(0, 0, 0);
    var ends = [
      { p: cam.project(o.size, 0, 0), label: 'x', color: '#F87171' },
      { p: cam.project(0, o.size, 0), label: 'y', color: '#34D399' },
      { p: cam.project(0, 0, o.size), label: 'z', color: '#38BDF8' },
    ];
    for (var i = 0; i < ends.length; i++) {
      var e = ends[i];
      elSvg('line', {
        x1: origin.x.toFixed(1),
        y1: origin.y.toFixed(1),
        x2: e.p.x.toFixed(1),
        y2: e.p.y.toFixed(1),
        stroke: e.color,
        'stroke-width': 1.8,
        'stroke-dasharray': '4 3',
        opacity: 0.78,
      }, container);
      var lbl = elSvg('text', {
        x: (e.p.x + (e.p.x >= origin.x ? 8 : -10)).toFixed(1),
        y: (e.p.y + (e.p.y >= origin.y ? 12 : -6)).toFixed(1),
        fill: e.color,
        'font-size': 13,
        'font-weight': 700,
        'font-style': 'italic',
      }, container);
      lbl.textContent = e.label;
    }
  }

  // 9. Exact 3D Spatial Geometry Polyhedron (Hình chóp S.ABCD, Lăng trụ, Lập phương)
  // Automatically renders back/occluded edges as textbook dashed lines (nét đứt chuẩn hình học không gian!)
  function drawPolyhedron(container, cam, vertices, faces, opts) {
    var isLight = detectIsLightTheme();
    var rawOpts = opts || {};
    var o = Object.assign(
      {
        faceFill: rawOpts.fill || (isLight ? 'rgba(37,99,235,0.12)' : 'rgba(56,189,248,0.16)'),
        baseFill: rawOpts.fill || (isLight ? 'rgba(100,116,139,0.14)' : 'rgba(148,163,184,0.18)'),
        edgeColor: rawOpts.stroke || (isLight ? '#0F172A' : '#E2E8F0'),
        edgeWidth: Number(rawOpts.strokeWidth) || 2.2,
        edgeDash: rawOpts.strokeDasharray || '',
        hiddenEdgeColor: rawOpts.stroke || (isLight ? 'rgba(71,85,105,0.72)' : 'rgba(148,163,184,0.62)'),
        vertexColor: isLight ? '#D97706' : '#FBBF24',
        labelColor: isLight ? '#0F172A' : '#F8FAFC',
        vertexLabels: [],
        altitude: null, // Optional [topIdx, footPoint3D, label] e.g. SH perp (ABCD)
      },
      rawOpts,
    );
    if (!Array.isArray(vertices) || vertices.length === 0 || !Array.isArray(faces)) return;

    var proj = vertices.map(function (v) { return cam.project(v); });

    // Support both polygon faces (>= 3 vertices) and 3D ray/line segments (2 vertices like [[0, 1]])
    var lineSegments = [];
    var faceData = [];
    faces.forEach(function (rawFace, idx) {
      var f = Array.isArray(rawFace)
        ? rawFace
        : (rawFace && Array.isArray(rawFace.indices) ? rawFace.indices : []);
      var valid = f.filter(function (vi) { return proj[vi] && Number.isFinite(proj[vi].x) && Number.isFinite(proj[vi].y); });
      if (valid.length === 2) {
        lineSegments.push({ u: valid[0], v: valid[1] });
        return;
      }
      if (valid.length < 3) return;
      var p0 = proj[valid[0]];
      var p1 = proj[valid[1]];
      var p2 = proj[valid[2]];
      var cross = (p1.x - p0.x) * (p2.y - p0.y) - (p1.y - p0.y) * (p2.x - p0.x);
      var depth = 0;
      for (var k = 0; k < valid.length; k++) depth += proj[valid[k]].depth;
      depth /= valid.length;
      // Single-face planes (e.g., faces.length === 1) should always draw visible edges cleanly
      faceData.push({ indices: valid, front: faces.length === 1 ? true : cross < 0, depth: depth, isBase: idx === 0 });
    });

    // Render 2-vertex 3D line segments / projection rays cleanly without crashing
    lineSegments.forEach(function (seg) {
      var attrs = {
        x1: proj[seg.u].x.toFixed(1),
        y1: proj[seg.u].y.toFixed(1),
        x2: proj[seg.v].x.toFixed(1),
        y2: proj[seg.v].y.toFixed(1),
        stroke: o.edgeColor,
        'stroke-width': o.edgeWidth,
        'stroke-linecap': 'round',
      };
      if (o.edgeDash) attrs['stroke-dasharray'] = o.edgeDash;
      elSvg('line', attrs, container);
    });
    if (faceData.length === 0 && lineSegments.length > 0 && (!o.vertexLabels || o.vertexLabels.length === 0)) {
      return;
    }

    // Determine visible vs hidden edges: an edge is visible if at least one adjacent face is front-facing
    var edgeMap = {};
    faceData.forEach(function (fd) {
      var arr = fd.indices;
      for (var i = 0; i < arr.length; i++) {
        var u = arr[i];
        var v = arr[(i + 1) % arr.length];
        var key = u < v ? u + '_' + v : v + '_' + u;
        if (!edgeMap[key]) edgeMap[key] = { u: u, v: v, visible: false };
        if (fd.front) edgeMap[key].visible = true;
      }
    });

    // Painter's sort faces far -> near
    faceData.sort(function (a, b) { return a.depth - b.depth; });
    faceData.forEach(function (fd) {
      var pts = fd.indices.map(function (i) { return proj[i].x.toFixed(1) + ',' + proj[i].y.toFixed(1); }).join(' ');
      elSvg('polygon', {
        points: pts,
        fill: fd.isBase ? o.baseFill : o.faceFill,
        stroke: 'none',
      }, container);
    });

    // Draw hidden edges first (textbook dashed lines!) then visible solid edges
    var keys = Object.keys(edgeMap);
    keys.forEach(function (k) {
      var e = edgeMap[k];
      if (e.visible) return;
      elSvg('line', {
        x1: proj[e.u].x.toFixed(1),
        y1: proj[e.u].y.toFixed(1),
        x2: proj[e.v].x.toFixed(1),
        y2: proj[e.v].y.toFixed(1),
        stroke: o.hiddenEdgeColor,
        'stroke-width': 1.6,
        'stroke-dasharray': '5 4',
      }, container);
    });

    // Optional altitude drop line (e.g., SO / SH perpendicular to base) — draw line & right-angle mark BEFORE solid edges, label AFTER solid edges!
    var altitudeLabelInfo = null;
    if (o.altitude && o.altitude.from && o.altitude.to) {
      var pf = cam.project(o.altitude.from);
      var ptFoot = cam.project(o.altitude.to);
      var altColor = isLight ? '#DC2626' : '#F59E0B';
      elSvg('line', {
        x1: pf.x.toFixed(1),
        y1: pf.y.toFixed(1),
        x2: ptFoot.x.toFixed(1),
        y2: ptFoot.y.toFixed(1),
        stroke: altColor,
        'stroke-width': 2.2,
        'stroke-dasharray': '5 3',
      }, container);
      // Textbook 3D right-angle square mark at altitude foot
      try {
        var footV = toVec3(o.altitude.to);
        var topV = toVec3(o.altitude.from);
        var upDir = vSub(topV, footV);
        var baseDir = vertices.length > 0 ? vSub(toVec3(vertices[0]), footV) : [1, 0, 0];
        if (vLen(upDir) > 0.1 && vLen(baseDir) > 0.1) {
          drawRightAngle3D(container, cam, footV, baseDir, upDir, {
            size: Math.min(0.26, vLen(upDir) * 0.14),
            stroke: altColor,
            strokeWidth: 1.5,
          });
        }
      } catch (_) {}
      elSvg('circle', { cx: ptFoot.x.toFixed(1), cy: ptFoot.y.toFixed(1), r: 3.6, fill: altColor }, container);
      var inferredFoot = o.altitude.footLabel || '';
      if (!inferredFoot && o.altitude.label) {
        var mFoot = String(o.altitude.label).trim().match(/^([A-Z])([A-Z])\b/);
        if (mFoot && Array.isArray(o.vertexLabels) && o.vertexLabels.indexOf(mFoot[1]) >= 0 && o.vertexLabels.indexOf(mFoot[2]) < 0) {
          inferredFoot = mFoot[2];
        }
      }
      altitudeLabelInfo = {
        midX: pf.x * 0.44 + ptFoot.x * 0.56,
        midY: pf.y * 0.44 + ptFoot.y * 0.56,
        footX: ptFoot.x,
        footY: ptFoot.y,
        label: o.altitude.label || '',
        footLabel: inferredFoot,
        color: isLight ? '#B91C1C' : '#FBBF24',
      };
    }

    keys.forEach(function (k) {
      var e = edgeMap[k];
      if (!e.visible) return;
      var visAttrs = {
        x1: proj[e.u].x.toFixed(1),
        y1: proj[e.u].y.toFixed(1),
        x2: proj[e.v].x.toFixed(1),
        y2: proj[e.v].y.toFixed(1),
        stroke: o.edgeColor,
        'stroke-width': o.edgeWidth,
        'stroke-linecap': 'round',
      };
      if (o.edgeDash) visAttrs['stroke-dasharray'] = o.edgeDash;
      elSvg('line', visAttrs, container);
    });

    // Vertices + Collision-Free Haloed Labels (painted AFTER all solid edges so no edge ever slices across text!)
    var labelItems = [];
    var pillBg = isLight ? 'rgba(255, 255, 255, 0.92)' : 'rgba(15, 23, 42, 0.88)';
    var pillBorder = isLight ? 'rgba(15, 23, 42, 0.18)' : 'rgba(148, 163, 184, 0.30)';
    proj.forEach(function (p, idx) {
      elSvg('circle', { cx: p.x.toFixed(1), cy: p.y.toFixed(1), r: 3.8, fill: o.vertexColor }, container);
      if (o.vertexLabels && o.vertexLabels[idx]) {
        var dx = p.x >= cam.options.cx ? 15 : -15;
        var dy = p.y <= cam.options.cy ? -13 : 15;
        labelItems.push({
          x: p.x + dx,
          y: p.y + dy,
          text: String(o.vertexLabels[idx]),
          color: o.labelColor,
          bg: pillBg,
          border: pillBorder,
          fontSize: 13,
          fontWeight: 800,
        });
      }
    });
    if (altitudeLabelInfo) {
      if (altitudeLabelInfo.label) {
        labelItems.push({
          x: altitudeLabelInfo.midX + 26,
          y: altitudeLabelInfo.midY - 4,
          text: String(altitudeLabelInfo.label),
          color: altitudeLabelInfo.color,
          bg: pillBg,
          border: isLight ? 'rgba(220, 38, 38, 0.32)' : 'rgba(245, 158, 11, 0.42)',
          fontSize: 12.5,
          fontWeight: 800,
        });
      }
      if (altitudeLabelInfo.footLabel) {
        labelItems.push({
          x: altitudeLabelInfo.footX - 14,
          y: altitudeLabelInfo.footY + 14,
          text: String(altitudeLabelInfo.footLabel),
          color: altitudeLabelInfo.color,
          bg: pillBg,
          border: pillBorder,
          fontSize: 12.5,
          fontWeight: 800,
        });
      }
    }
    if (labelItems.length > 0) {
      var svgNode = resolveSvgHost(container);
      var svgRoot = svgNode && svgNode.ownerSVGElement ? svgNode.ownerSVGElement : svgNode;
      var vb = svgRoot && svgRoot.viewBox && svgRoot.viewBox.baseVal;
      var boxW = (vb && vb.width > 0) ? vb.width : Math.max(420, (cam.options.cx || 260) * 2);
      var boxH = (vb && vb.height > 0) ? vb.height : Math.max(300, (cam.options.cy || 180) * 2);
      placeLabels(container, labelItems, { width: boxW, height: boxH, margin: 14, pill: true });
    }
  }

  // 10. Exact 3D Mathematical Surface z = f(x, y) (Painter's Algorithm Shaded Quads)
  function drawSurface3D(container, cam, fnXY, opts) {
    var o = Object.assign(
      {
        xRange: [-2, 2],
        yRange: [-2, 2],
        steps: 14,
        stroke: 'rgba(56,189,248,0.45)',
      },
      opts || {},
    );
    var n = Math.max(6, Math.min(22, o.steps));
    var grid = [];
    var minZ = Infinity;
    var maxZ = -Infinity;
    for (var i = 0; i <= n; i++) {
      grid[i] = [];
      var vx = o.xRange[0] + (i / n) * (o.xRange[1] - o.xRange[0]);
      for (var j = 0; j <= n; j++) {
        var vy = o.yRange[0] + (j / n) * (o.yRange[1] - o.yRange[0]);
        var vz = fnXY(vx, vy);
        if (!Number.isFinite(vz)) vz = 0;
        if (vz < minZ) minZ = vz;
        if (vz > maxZ) maxZ = vz;
        grid[i][j] = { p: cam.project(vx, vy, vz), z: vz };
      }
    }
    var quads = [];
    var zSpan = Math.max(0.001, maxZ - minZ);
    for (var qi = 0; qi < n; qi++) {
      for (var qj = 0; qj < n; qj++) {
        var a = grid[qi][qj];
        var b = grid[qi + 1][qj];
        var c = grid[qi + 1][qj + 1];
        var d = grid[qi][qj + 1];
        var avgDepth = (a.p.depth + b.p.depth + c.p.depth + d.p.depth) * 0.25;
        var normZ = ((a.z + b.z + c.z + d.z) * 0.25 - minZ) / zSpan;
        quads.push({ pts: [a.p, b.p, c.p, d.p], depth: avgDepth, normZ: normZ });
      }
    }
    quads.sort(function (u, v) { return u.depth - v.depth; });
    quads.forEach(function (q) {
      var hue = Math.round(215 - q.normZ * 170); // blue (low) -> teal -> amber (high)
      var ptsStr = q.pts.map(function (p) { return p.x.toFixed(1) + ',' + p.y.toFixed(1); }).join(' ');
      elSvg('polygon', {
        points: ptsStr,
        fill: 'hsla(' + hue + ', 82%, 52%, 0.42)',
        stroke: o.stroke,
        'stroke-width': 0.8,
      }, container);
    });
  }

  // 11. MathViz v2 — Exact 3D Analytic Geometry Solvers & Textbook Drawing Primitives
  // Hybrid 3D vector: works simultaneously as [x, y, z] AND { x, y, z }!
  function makeVec3(x, y, z) {
    var vx = Number(x) || 0;
    var vy = Number(y) || 0;
    var vz = Number(z) || 0;
    var out = [vx, vy, vz];
    out.x = vx;
    out.y = vy;
    out.z = vz;
    return out;
  }
  function toVec3(p) {
    if (Array.isArray(p)) return makeVec3(p[0], p[1], p[2]);
    if (p && typeof p === 'object') return makeVec3(p.x, p.y, p.z);
    return makeVec3(0, 0, 0);
  }
  function vSub(a, b) { return makeVec3(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }
  function vAdd(a, b) { return makeVec3(a[0] + b[0], a[1] + b[1], a[2] + b[2]); }
  function vScale(a, s) { return makeVec3(a[0] * s, a[1] * s, a[2] * s); }
  function vDot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function vCross(a, b) {
    return makeVec3(
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    );
  }
  function vLen(a) { return Math.sqrt(vDot(a, a)); }
  function vNorm(a) {
    var l = vLen(a);
    return l > 1e-9 ? makeVec3(a[0] / l, a[1] / l, a[2] / l) : makeVec3(0, 0, 1);
  }

  function resolvePlane(planeOrPts) {
    if (Array.isArray(planeOrPts) && planeOrPts.length >= 3 && Array.isArray(planeOrPts[0])) {
      return planeFromPoints(planeOrPts[0], planeOrPts[1], planeOrPts[2]);
    }
    if (planeOrPts && planeOrPts.point && planeOrPts.normal) {
      return { point: toVec3(planeOrPts.point), normal: vNorm(toVec3(planeOrPts.normal)) };
    }
    return { point: [0, 0, 0], normal: [0, 0, 1] };
  }

  function planeFromPoints(p1, p2, p3) {
    var a = toVec3(p1);
    var b = toVec3(p2);
    var c = toVec3(p3);
    var n = vNorm(vCross(vSub(b, a), vSub(c, a)));
    return { point: a, normal: n };
  }

  function projectPointToPlane(pt, planeOrPts) {
    var p = toVec3(pt);
    var pl = resolvePlane(planeOrPts);
    var dist = vDot(vSub(p, pl.point), pl.normal);
    return vSub(p, vScale(pl.normal, dist));
  }

  function intersectLinePlane(p0, p1, planeOrPts) {
    var a = toVec3(p0);
    var b = toVec3(p1);
    var d = vSub(b, a);
    var pl = resolvePlane(planeOrPts);
    var denom = vDot(d, pl.normal);
    if (Math.abs(denom) < 1e-9) {
      return { parallel: true, t: null, point: null };
    }
    var t = vDot(vSub(pl.point, a), pl.normal) / denom;
    return { parallel: false, t: t, point: vAdd(a, vScale(d, t)) };
  }

  function intersectPlanes(planeA, planeB) {
    var p1 = resolvePlane(planeA);
    var p2 = resolvePlane(planeB);
    var dir = vCross(p1.normal, p2.normal);
    var denom = vDot(dir, dir);
    if (denom < 1e-9) {
      return { parallel: true, point: null, dir: null };
    }
    var d1 = vDot(p1.normal, p1.point);
    var d2 = vDot(p2.normal, p2.point);
    var term1 = vCross(vScale(p2.normal, d1), dir);
    var term2 = vCross(dir, vScale(p1.normal, d2));
    var pt = vScale(vAdd(term1, term2), 1 / denom);
    return { parallel: false, point: pt, dir: vNorm(dir) };
  }

  // Auto-fit camera so every 3D point fills viewBox cleanly with balanced margins (never tiny or clipped!)
  function fitCamera3D(points3D, opts) {
    var o = Object.assign(
      {
        mode: 'orthographic',
        width: 520,
        height: 380,
        padding: 46,
        yaw: 0.68,
        pitch: 0.42,
        fov: 7.5,
      },
      opts || {},
    );
    var probeCam = createCamera3D({
      mode: o.mode,
      cx: 0,
      cy: 0,
      scale: 1,
      yaw: o.yaw,
      pitch: o.pitch,
      fov: o.fov,
    });
    var pts = Array.isArray(points3D) ? points3D : [];
    if (pts.length === 0) {
      return createCamera3D({ mode: o.mode, cx: o.width / 2, cy: o.height / 2, scale: 80, yaw: o.yaw, pitch: o.pitch, fov: o.fov });
    }
    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (var i = 0; i < pts.length; i++) {
      var pr = probeCam.project(pts[i]);
      if (pr.x < minX) minX = pr.x;
      if (pr.x > maxX) maxX = pr.x;
      if (pr.y < minY) minY = pr.y;
      if (pr.y > maxY) maxY = pr.y;
    }
    var spanX = Math.max(0.25, maxX - minX);
    var spanY = Math.max(0.25, maxY - minY);
    var availW = Math.max(80, o.width - o.padding * 2);
    var availH = Math.max(80, o.height - o.padding * 2);
    var scale = Math.min(availW / spanX, availH / spanY);
    var midX = (minX + maxX) * 0.5;
    var midY = (minY + maxY) * 0.5;
    return createCamera3D({
      mode: o.mode,
      cx: o.width * 0.5 - midX * scale,
      cy: o.height * 0.5 - midY * scale,
      scale: scale,
      yaw: o.yaw,
      pitch: o.pitch,
      fov: o.fov,
    });
  }

  function drawPlane3D(container, cam, corners, opts) {
    if (!Array.isArray(corners) || corners.length < 3) return null;
    var o = Object.assign(
      {
        fill: 'rgba(56, 189, 248, 0.14)',
        stroke: '#38BDF8',
        strokeWidth: 2,
        dashed: false,
        opacity: 1,
      },
      opts || {},
    );
    var pts = corners.map(function (c) { return cam.project(c); });
    var ptsStr = pts.map(function (p) { return p.x.toFixed(1) + ',' + p.y.toFixed(1); }).join(' ');
    var attrs = {
      points: ptsStr,
      fill: o.fill,
      stroke: o.stroke,
      'stroke-width': o.strokeWidth,
      'stroke-linejoin': 'round',
      opacity: o.opacity,
    };
    if (o.dashed) attrs['stroke-dasharray'] = typeof o.dashed === 'string' ? o.dashed : '6 4';
    return elSvg('polygon', attrs, container);
  }

  function drawSegment3D(container, cam, p1, p2, opts) {
    var o = Object.assign(
      {
        stroke: '#60A5FA',
        strokeWidth: 2.5,
        dashed: false,
        opacity: 1,
        startDot: false,
        endDot: false,
        dotRadius: 4,
      },
      opts || {},
    );
    var a = cam.project(p1);
    var b = cam.project(p2);
    var attrs = {
      x1: a.x.toFixed(1),
      y1: a.y.toFixed(1),
      x2: b.x.toFixed(1),
      y2: b.y.toFixed(1),
      stroke: o.stroke,
      'stroke-width': o.strokeWidth,
      'stroke-linecap': 'round',
      opacity: o.opacity,
    };
    if (o.dashed) attrs['stroke-dasharray'] = typeof o.dashed === 'string' ? o.dashed : '6 4';
    var line = elSvg('line', attrs, container);
    if (o.startDot) elSvg('circle', { cx: a.x.toFixed(1), cy: a.y.toFixed(1), r: o.dotRadius, fill: o.stroke, opacity: o.opacity }, container);
    if (o.endDot) elSvg('circle', { cx: b.x.toFixed(1), cy: b.y.toFixed(1), r: o.dotRadius, fill: o.stroke, opacity: o.opacity }, container);
    return line;
  }

  // Draws line segment d piercing plane P: solid on camera-visible side, glowing dot at exact K = d ∩ P, textbook dashed on occluded side
  function drawSegmentWithPlaneOcclusion(container, cam, p0, p1, planeOrPts, opts) {
    var o = Object.assign(
      {
        stroke: '#60A5FA',
        occludedStroke: null,
        strokeWidth: 2.8,
        dotColor: '#FBBF24',
        dotRadius: 5.5,
        opacity: 1,
      },
      opts || {},
    );
    var hit = intersectLinePlane(p0, p1, planeOrPts);
    if (hit.parallel || !hit.point || hit.t <= 0.01 || hit.t >= 0.99) {
      drawSegment3D(container, cam, p0, p1, { stroke: o.stroke, strokeWidth: o.strokeWidth, opacity: o.opacity });
      return hit;
    }
    var prK = cam.project(hit.point);
    // Exact 3D camera-side visibility test against plane normal:
    // screenRight = [cosY, -sinY, 0], screenUp = [sinY*sinP, cosY*sinP, cosP]
    // => camera view vector (toward viewer) = screenRight x screenUp = [-sinY*cosP, -cosY*cosP, sinP]
    var co = cam.options || {};
    var camEyeDir = co.mode === 'cabinet'
      ? [0.35, -1, 0.35]
      : [-Math.sin(co.yaw || 0) * Math.cos(co.pitch || 0), -Math.cos(co.yaw || 0) * Math.cos(co.pitch || 0), Math.sin(co.pitch || 0)];
    var pl = resolvePlane(planeOrPts);
    var camSide = vDot(camEyeDir, pl.normal);
    var p0Side = vDot(vSub(toVec3(p0), hit.point), pl.normal);
    var p0InFront = camSide * p0Side >= 0;
    var frontPt = p0InFront ? p0 : p1;
    var backPt = p0InFront ? p1 : p0;

    // Occluded behind plane: textbook dashed line
    drawSegment3D(container, cam, hit.point, backPt, {
      stroke: o.occludedStroke || o.stroke,
      strokeWidth: o.strokeWidth,
      dashed: '6 5',
      opacity: o.opacity * 0.72,
    });
    // Visible in front of plane: crisp solid line
    drawSegment3D(container, cam, frontPt, hit.point, {
      stroke: o.stroke,
      strokeWidth: o.strokeWidth,
      opacity: o.opacity,
    });
    // Glowing intersection dot K
    elSvg('circle', {
      cx: prK.x.toFixed(1),
      cy: prK.y.toFixed(1),
      r: o.dotRadius + 3,
      fill: o.dotColor,
      opacity: 0.25 * o.opacity,
    }, container);
    elSvg('circle', {
      cx: prK.x.toFixed(1),
      cy: prK.y.toFixed(1),
      r: o.dotRadius,
      fill: o.dotColor,
      stroke: '#0F172A',
      'stroke-width': 1.5,
      opacity: o.opacity,
    }, container);
    return hit;
  }

  // Exact textbook 3D right-angle square mark (ký hiệu góc vuông 3D)
  function drawRightAngle3D(container, cam, vertex, dirA, dirB, opts) {
    var o = Object.assign({ size: 0.28, stroke: '#FBBF24', strokeWidth: 1.6, opacity: 0.92 }, opts || {});
    var v = toVec3(vertex);
    var u1 = vScale(vNorm(toVec3(dirA)), o.size);
    var u2 = vScale(vNorm(toVec3(dirB)), o.size);
    var a = cam.project(vAdd(v, u1));
    var ab = cam.project(vAdd(vAdd(v, u1), u2));
    var b = cam.project(vAdd(v, u2));
    var dStr = 'M ' + a.x.toFixed(1) + ' ' + a.y.toFixed(1) + ' L ' + ab.x.toFixed(1) + ' ' + ab.y.toFixed(1) + ' L ' + b.x.toFixed(1) + ' ' + b.y.toFixed(1);
    return elSvg('path', { d: dStr, fill: 'none', stroke: o.stroke, 'stroke-width': o.strokeWidth, opacity: o.opacity }, container);
  }

  // Automatic 2D label collision avoidance & viewport clamping inside SVG
  function placeLabels(container, items, opts) {
    if (!Array.isArray(items) || items.length === 0) return;
    var o = Object.assign({ width: 520, height: 380, margin: 16, fontSize: 12.5, pill: true }, opts || {});
    var boxes = items.map(function (it) {
      var text = String(it.text || '');
      var fs = it.fontSize || o.fontSize;
      var w = Math.max(24, text.length * fs * 0.62 + 12);
      var h = fs + 8;
      var x = Number(it.x) + (Number(it.dx) || 0);
      var y = Number(it.y) + (Number(it.dy) || 0);
      return { it: it, text: text, fs: fs, w: w, h: h, x: x, y: y };
    });

    // 10 iterations of pairwise repulsion + viewBox clamping
    for (var iter = 0; iter < 10; iter++) {
      for (var i = 0; i < boxes.length; i++) {
        for (var j = i + 1; j < boxes.length; j++) {
          var a = boxes[i];
          var b = boxes[j];
          var overlapX = (a.w + b.w) * 0.5 + 6 - Math.abs(a.x - b.x);
          var overlapY = (a.h + b.h) * 0.5 + 4 - Math.abs(a.y - b.y);
          if (overlapX > 0 && overlapY > 0) {
            if (overlapY <= overlapX) {
              var pushY = overlapY * 0.55;
              if (a.y <= b.y) { a.y -= pushY; b.y += pushY; } else { a.y += pushY; b.y -= pushY; }
            } else {
              var pushX = overlapX * 0.55;
              if (a.x <= b.x) { a.x -= pushX; b.x += pushX; } else { a.x += pushX; b.x -= pushX; }
            }
          }
        }
        var cur = boxes[i];
        cur.x = Math.max(o.margin + cur.w * 0.5, Math.min(o.width - o.margin - cur.w * 0.5, cur.x));
        cur.y = Math.max(o.margin + cur.h * 0.5, Math.min(o.height - o.margin - cur.h * 0.5, cur.y));
      }
    }

    boxes.forEach(function (b) {
      var color = b.it.color || '#F8FAFC';
      var opacity = b.it.opacity !== undefined ? b.it.opacity : 1;
      if (o.pill && b.it.pill !== false) {
        elSvg('rect', {
          x: (b.x - b.w * 0.5).toFixed(1),
          y: (b.y - b.h * 0.5).toFixed(1),
          width: b.w.toFixed(1),
          height: b.h.toFixed(1),
          rx: 5,
          fill: b.it.bg || 'rgba(15, 23, 42, 0.82)',
          stroke: b.it.border || 'rgba(148, 163, 184, 0.25)',
          'stroke-width': 1,
          opacity: opacity,
        }, container);
      }
      var t = elSvg('text', {
        x: b.x.toFixed(1),
        y: (b.y + b.fs * 0.35).toFixed(1),
        fill: color,
        'font-size': b.fs,
        'font-weight': b.it.fontWeight || 700,
        'text-anchor': 'middle',
        opacity: opacity,
      }, container);
      t.textContent = b.text;
    });
  }

  // 12. Lightweight auto-render for inline $...$ LaTeX in text cards (never touches currency like $100 or SVG/code)
  function autoRenderInlineMath(root) {
    if (!global.katex || typeof document === 'undefined') return;
    var target = root || document.body;
    if (!target) return;
    var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, SVG: 1, CODE: 1, PRE: 1, TEXTAREA: 1, NOSCRIPT: 1 };
    var mathRegex = /(^|[^\\$])\$(?!\s)([A-Za-z\\(\[][^$\n]{0,60}?(?<!\s))\$(?!\$)/g;
    var textNodes = [];
    var walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT, null);
    var node;
    while ((node = walker.nextNode())) {
      if (!node.nodeValue || node.nodeValue.indexOf('$') === -1) continue;
      var parent = node.parentElement;
      if (!parent) continue;
      if (SKIP_TAGS[parent.tagName]) continue;
      if (parent.closest && parent.closest('svg, .katex, code, pre, script, style')) continue;
      textNodes.push(node);
    }
    textNodes.forEach(function (tn) {
      var text = tn.nodeValue;
      mathRegex.lastIndex = 0;
      if (!mathRegex.test(text)) return;
      mathRegex.lastIndex = 0;
      var frag = document.createDocumentFragment();
      var lastIdx = 0;
      var m;
      while ((m = mathRegex.exec(text)) !== null) {
        var prefix = m[1] || '';
        var tex = m[2];
        var matchStart = m.index + prefix.length;
        if (matchStart > lastIdx) {
          frag.appendChild(document.createTextNode(text.slice(lastIdx, matchStart)));
        }
        var span = document.createElement('span');
        try {
          global.katex.render(tex, span, { throwOnError: false, displayMode: false });
        } catch (_) {
          span.textContent = tex;
        }
        frag.appendChild(span);
        lastIdx = m.index + m[0].length;
      }
      if (lastIdx < text.length) {
        frag.appendChild(document.createTextNode(text.slice(lastIdx)));
      }
      if (tn.parentNode) tn.parentNode.replaceChild(frag, tn);
    });
  }

  if (typeof document !== 'undefined') {
    var runAutoMath = function () {
      try { autoRenderInlineMath(document.body); } catch (_) {}
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', runAutoMath);
    } else {
      setTimeout(runAutoMath, 0);
    }
  }

  global.MathViz = {
    clear: clearNode,
    renderTex: renderTex,
    autoRenderInlineMath: autoRenderInlineMath,
    createAxes2D: createAxes2D,
    plotFunction: plotFunction,
    plotRiemannSum: plotRiemannSum,
    plotTangent: plotTangent,
    drawMatrixGrid: drawMatrixGrid,
    createCamera3D: createCamera3D,
    fitCamera3D: fitCamera3D,
    planeFromPoints: planeFromPoints,
    projectPointToPlane: projectPointToPlane,
    intersectLinePlane: intersectLinePlane,
    intersectPlanes: intersectPlanes,
    drawAxes3D: drawAxes3D,
    drawPolyhedron: drawPolyhedron,
    drawSurface3D: drawSurface3D,
    drawPlane3D: drawPlane3D,
    drawSegment3D: drawSegment3D,
    drawSegmentWithPlaneOcclusion: drawSegmentWithPlaneOcclusion,
    drawRightAngle3D: drawRightAngle3D,
    placeLabels: placeLabels,
  };
})(window);
