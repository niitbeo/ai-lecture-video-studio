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
  // KaTeX renders two trees. Size the visible formula as a unit so scripts
  // keep their baselines. Prevent inline fitting on its clipped accessibility
  // duplicate: the verifier compares that semantic tree to a fresh render.
  // The smallest fitted stage scale is .45, hence 32px * .45 > 14px.
  if (typeof document !== 'undefined' && document.head && !document.querySelector('style[data-math-typesetting]')) {
    var mathStyle = document.createElement('style');
    mathStyle.setAttribute('data-math-typesetting', '');
    mathStyle.textContent = [
      'html:has([data-lesson-typesetting]) .h5-body .katex:has(.msupsub,.mfrac){font-size:max(1.21em,22px)}',
      'html:has([data-lesson-typesetting]) .h5-body .katex .katex-mathml{font-size:32px}',
      'html:has([data-lesson-typesetting]) .h5-body .katex .katex-mathml math *{font-size:inherit}'
    ].join('');
    document.head.appendChild(mathStyle);
  }
  function renderTex(target, latex, opts) {
    var el = typeof target === 'string' ? document.querySelector(target) : target;
    if (!el) return;
    // Auto-heal common single-backslash JS string escape accidents (e.g. "\frac" -> "\x0Crac", "\to" -> "\x09o", "\right" -> "\x0Dight")
    var texStr = String(latex == null ? '' : latex)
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
  function invalidMath(method, detail) {
    var message = 'MathViz.' + method + ': ' + detail;
    (global.__H5_CONTRACT_ERRORS__ || (global.__H5_CONTRACT_ERRORS__ = [])).push(message);
    throw new RangeError(message);
  }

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

    // If the author supplies the full viewport dimensions, reserve space inside
    // that viewport for the axes and labels. Explicit plot origins stay in charge.
    var viewport = resolveSvgHost(container)?.viewBox?.baseVal;
    if (viewport && rawOpts.x == null && rawOpts.y == null &&
        rawOpts.width === viewport.width && rawOpts.height === viewport.height) {
      var margin = rawOpts.padding == null ? 32 : rawOpts.padding;
      if (!Number.isFinite(margin) || margin < 0 || margin * 2 >= Math.min(viewport.width, viewport.height))
        invalidMath('createAxes2D','Lề đồ thị không phù hợp với khung vẽ.');
      o.x = viewport.x + margin;
      o.y = viewport.y + margin;
      o.width = viewport.width - 2 * margin;
      o.height = viewport.height - 2 * margin;
    }

    var g = elSvg('g', { class: 'mathviz-axes-2d' }, container);
    var xMin = o.xRange[0];
    var xMax = o.xRange[1];
    var yMin = o.yRange[0];
    var yMax = o.yRange[1];

    if (![xMin,xMax,yMin,yMax].every(Number.isFinite) || xMax <= xMin || yMax <= yMin)
      invalidMath('createAxes2D','Miền trục phải hữu hạn và tăng dần.');
    function gridValues(lo,hi,step) {
      if (!(step > 0)) return [];
      var first = Math.ceil(lo/step-1e-12), last = Math.floor(hi/step+1e-12);
      if (!Number.isFinite(step) || !Number.isSafeInteger(first) || !Number.isSafeInteger(last) || last-first > 1024)
        invalidMath('createAxes2D','Khoảng chia tạo quá nhiều vạch hoặc vượt độ chính xác số.');
      return Array.from({length:Math.max(0,last-first+1)},function(_,i){return Number(((first+i)*step).toPrecision(12));});
    }
    var xs=gridValues(xMin,xMax,o.gridStepX), ys=gridValues(yMin,yMax,o.gridStepY);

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
      for (var gx of xs) {
        var sx = toX(gx);
        elSvg('line', { x1: sx, y1: o.y, x2: sx, y2: o.y + o.height, stroke: o.gridColor, 'stroke-width': 1 }, g);
      }
    }
    if (o.gridStepY > 0) {
      for (var gy of ys) {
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
      for (var txVal of (o.gridStepX > 0 ? xs : gridValues(xMin,xMax,1))) {
        if (txVal === 0) continue;
        var px = toX(txVal);
        elSvg('line', { x1: px, y1: oxY - 3, x2: px, y2: oxY + 3, stroke: o.axisColor, 'stroke-width': 1.2 }, g);
        var lbl = elSvg('text', { x: px, y: o.y + o.height + 15, fill: o.labelColor, 'font-size': 10, 'text-anchor': 'middle' }, g);
        lbl.textContent = String(txVal);
      }
      for (var tyVal of (o.gridStepY > 0 ? ys : gridValues(yMin,yMax,1))) {
        if (tyVal === 0) continue;
        var py = toY(tyVal);
        elSvg('line', { x1: oyX - 3, y1: py, x2: oyX + 3, y2: py, stroke: o.axisColor, 'stroke-width': 1.2 }, g);
        var lblY = elSvg('text', { x: o.x - 8, y: py + 3.5, fill: o.labelColor, 'font-size': 10, 'text-anchor': 'end' }, g);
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
    if (typeof fn !== 'function') invalidMath('plotFunction','Thiếu hàm số.');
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
    if (typeof fn !== 'function') invalidMath('plotRiemannSum','Thiếu hàm dưới dấu tích phân.');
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
    if (!Number.isFinite(o.a) || !Number.isFinite(o.b) || !Number.isSafeInteger(o.n) || o.n < 1 || o.n > 4096)
      invalidMath('plotRiemannSum','Cận cần hữu hạn và số lát phải là số nguyên từ 1 đến 4096.');
    if (o.mode === 'midpoint' || o.mode === 'middle') o.mode = 'mid';
    if (!['mid','left','right'].includes(o.mode)) invalidMath('plotRiemannSum','Quy tắc lấy mẫu chưa được hỗ trợ.');
    if (o.replace !== false && o.parent && typeof o.parent.querySelectorAll === 'function') {
      Array.prototype.slice.call(o.parent.querySelectorAll('.mathviz-riemann')).forEach(function (old) {
        if (old.parentNode) old.parentNode.removeChild(old);
      });
    }
    var g = elSvg('g', { class: 'mathviz-riemann' }, o.parent);
    var n = o.n;
    var dx = (o.b - o.a) / n;
    var y0 = axes.toY(0);
    var sum = 0;
    for (var i = 0; i < n; i++) {
      var xL = o.a + i * dx;
      var xSample = o.mode === 'left' ? xL : o.mode === 'right' ? xL + dx : xL + dx * 0.5;
      var val = fn(xSample);
      if (!Number.isFinite(val) || !Number.isFinite(sum + val*dx)) {
        g.remove();
        invalidMath('plotRiemannSum','Giá trị hoặc tổng không hữu hạn tại lát ' + (i+1) + '.');
      }
      sum += val * dx;
      var sx1 = axes.toX(xL);
      var sx2 = axes.toX(xL + dx);
      var syVal = axes.toY(val);
      elSvg(
        'rect',
        {
          x: Math.min(sx1, sx2).toFixed(2),
          y: Math.min(y0, syVal).toFixed(2),
          width: Math.abs(sx2 - sx1),
          height: Math.abs(syVal - y0),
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
    if (typeof fn !== 'function' || !Number.isFinite(x0)) invalidMath('plotTangent','Thiếu hàm số hoặc hoành độ tiếp điểm.');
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
    if (!Number.isFinite(o.h) || o.h <= 0 || x0 + o.h/2 === x0 || x0 - o.h/2 === x0)
      invalidMath('plotTangent','Bước sai phân không hợp lệ.');
    var right = (fn(x0 + o.h)-y0)/o.h, left = (y0-fn(x0-o.h))/o.h;
    var half = o.h/2, rightHalf = (fn(x0+half)-y0)/half, leftHalf = (y0-fn(x0-half))/half;
    var slope = (rightHalf+leftHalf)/2;
    // At an ordinary smooth extremum the one-sided difference shrinks with h.
    var gap = Math.abs(rightHalf-leftHalf);
    if (!Number.isFinite(y0) || !Number.isFinite(slope) ||
        (gap > 1e-6 * (1+Math.abs(slope)) && gap >= .9*Math.abs(right-left)))
      invalidMath('plotTangent','Không xác nhận được hệ số góc hữu hạn hai phía tại tiếp điểm.');
    if (o.replace !== false && o.parent && typeof o.parent.querySelectorAll === 'function') {
      Array.prototype.slice.call(o.parent.querySelectorAll('.mathviz-tangent')).forEach(function (old) {
        if (old.parentNode) old.parentNode.removeChild(old);
      });
    }
    var g = elSvg('g', { class: 'mathviz-tangent' }, o.parent);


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
    var viewport = !hasBox && resolveSvgHost(container)?.viewBox?.baseVal;
    if (viewport && viewport.width > 0 && viewport.height > 0) {
      box = {x:viewport.x+viewport.width/16, y:viewport.y+viewport.height/19,
        width:viewport.width*7/8, height:viewport.height*17/19};
    }
    var matrix2x2 = hasBox ? a2 : a1;
    if (!Array.isArray(matrix2x2) || matrix2x2.length !== 2 ||
        !Array.from(matrix2x2).every(function(row) {return Array.isArray(row) && row.length === 2 && Array.from(row).every(Number.isFinite);}))
      invalidMath('drawMatrixGrid','Cần ma trận 2×2 với bốn hệ số hữu hạn.');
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
    if (!Number.isFinite(o.range) || o.range <= 0 || o.range > 1024 || !Number.isFinite(t))
      invalidMath('drawMatrixGrid','Phạm vi lưới hoặc tiến độ không hợp lệ.');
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
    function finitePoint(v) {
      var xyz = Array.isArray(v) ? v : v && [v.x,v.y,v.z];
      return xyz && xyz.length === 3 && Array.from(xyz).every(Number.isFinite);
    }
    if (!cam || typeof cam.project !== 'function' || !Array.isArray(vertices) || !vertices.length ||
        !Array.from(vertices).every(finitePoint) || !Array.isArray(faces))
      invalidMath('drawPolyhedron','Cần camera, các đỉnh có đủ ba tọa độ hữu hạn và danh sách mặt hoặc đoạn.');
    if (o.altitude && (!finitePoint(o.altitude.from) || !finitePoint(o.altitude.to)))
      invalidMath('drawPolyhedron','Đường cao cần hai điểm có đủ ba tọa độ hữu hạn.');
    var proj = vertices.map(function (v) { return cam.project(v); });
    if (!proj.every(function(p){return Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.depth);}))
      invalidMath('drawPolyhedron','Phép chiếu có tọa độ không hữu hạn.');
    var lineSegments = [], faceData = [];
    var edgeCounts = new Map();
    Array.from(faces).forEach(function (rawFace, idx) {
      var f = Array.isArray(rawFace) ? rawFace : rawFace && rawFace.indices;
      if (Array.isArray(f) && f.length>=4 && f[0]===f[f.length-1]) f=f.slice(0,-1);
      if (!Array.isArray(f) || f.length < 2 || new Set(f).size !== f.length ||
          !Array.from(f).every(function(i){return Number.isInteger(i) && i>=0 && i<vertices.length;}))
        invalidMath('drawPolyhedron','Mặt hoặc đoạn thứ '+(idx+1)+' có chỉ số đỉnh sai hoặc lặp.');
      if (f.length === 2) { lineSegments.push({u:f[0],v:f[1]}); return; }
      var pa=proj[f[0]], pb=proj[f[1]], pc=proj[f[2]];
      var screenCross=(pb.x-pa.x)*(pc.y-pa.y)-(pb.y-pa.y)*(pc.x-pa.x);
      var depth=0;
      for(var i=0;i<f.length;i++) {
        var a=f[i], b=f[(i+1)%f.length], key=Math.min(a,b)+'_'+Math.max(a,b);
        edgeCounts.set(key,(edgeCounts.get(key)||0)+1);
        depth+=proj[a].depth;
      }
      faceData.push({indices:f,front:faces.length===1 || screenCross<0,depth:depth/f.length,isBase:idx===0});
    });

    // On a closed convex shell the other vertices lie on the interior side
    // of each face. Orient its normal from that fact, independent of winding.
    var co=cam.options || {};
    if (faceData.length>=4 && Array.from(edgeCounts.values()).every(function(n){return n===2;})) {
      var points=vertices.map(toVec3);
      var towardsEye=[-Math.sin(co.yaw)*Math.cos(co.pitch),-Math.cos(co.yaw)*Math.cos(co.pitch),Math.sin(co.pitch)];
      if(co.mode==='cabinet') towardsEye=[-Math.SQRT1_2/2,-1,-Math.SQRT1_2/2];
      faceData.forEach(function(face) {
        var ids=face.indices, at=points[ids[0]], normal=[0,0,0];
        for(var i=1;i+1<ids.length;i++)
          normal=vAdd(normal,vCross(vSub(points[ids[i]],at),vSub(points[ids[i+1]],at)));
        var distances=points.map(function(point){return vDot(vSub(point,at),normal);});
        var lo=Math.min.apply(null,distances), hi=Math.max.apply(null,distances);
        var tolerance=Math.max(Math.abs(lo),Math.abs(hi))*1e-9;
        if ((lo < -tolerance && hi > tolerance) || lo===hi) return;
        if(hi > tolerance) normal=vScale(normal,-1);
        var view=co.mode==='perspective' ? vSub(vScale(towardsEye,-co.fov),at) : towardsEye;
        face.front=vDot(normal,view)>0;
        if(co.mode==='orthographic' || co.mode==='isometric') face.depth=-face.depth;
      });
    }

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
        if (vLen(upDir) > 0 && vLen(baseDir) > 0 && Math.abs(vDot(upDir,baseDir)) <= 1e-9*vLen(upDir)*vLen(baseDir)) {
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
    var svgHost=resolveSvgHost(container);
    var labelSvg=svgHost && (svgHost.ownerSVGElement || svgHost);
    var labelWidth=labelSvg && labelSvg.getBoundingClientRect().width;
    var vertexFont=Number.isFinite(o.vertexFont) ? Math.min(30,Math.max(13,o.vertexFont)) : 13;
    if(global.innerHeight>global.innerWidth && labelWidth>global.innerWidth*.6 && vertices.length<=12 && labelSvg.viewBox?.baseVal.width>0)
      vertexFont=Math.max(vertexFont,Math.min(28,21*labelSvg.viewBox.baseVal.width/labelWidth));
    proj.forEach(function (p, idx) {
      elSvg('circle', { cx: p.x.toFixed(1), cy: p.y.toFixed(1), r: 3.8, fill: o.vertexColor }, container);
      if (o.vertexLabels && o.vertexLabels[idx]) {
        var dx = (p.x >= cam.options.cx ? 1 : -1)*(vertexFont+2);
        var dy = (p.y <= cam.options.cy ? -1 : 1)*vertexFont;
        labelItems.push({
          x: p.x + dx,
          y: p.y + dy,
          text: String(o.vertexLabels[idx]),
          color: o.labelColor,
          bg: pillBg,
          border: pillBorder,
          fontSize: vertexFont,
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
    function fail(detail) { invalidMath('drawSurface3D', detail); }
    if (typeof fnXY !== 'function' || !cam || typeof cam.project !== 'function')
      fail('Cần hàm độ cao và camera.');
    if (o.showAxes || o.highlightBoundary || o.highlightNegativeDomain)
      fail('Dựng trục bằng drawAxes3D và vẽ chú thích biên riêng. drawSurface3D chỉ dựng mặt.');
    for (var range of [o.xRange, o.yRange]) {
      if (!Array.isArray(range) || range.length !== 2 || !range.every(Number.isFinite) ||
          range[1] <= range[0] || !Number.isFinite(range[1] - range[0]))
        fail('Miền lấy mẫu phải có hai đầu mút hữu hạn và tăng dần.');
    }
    var n = o.steps;
    if (!Number.isInteger(n) || n < 1 || n > 128)
      fail('Số khoảng chia mỗi chiều phải là số nguyên từ 1 đến 128.');
    var grid = [];
    var minZ = Infinity;
    var maxZ = -Infinity;
    for (var i = 0; i <= n; i++) {
      grid[i] = [];
      var vx = o.xRange[0] + (i / n) * (o.xRange[1] - o.xRange[0]);
      for (var j = 0; j <= n; j++) {
        var vy = o.yRange[0] + (j / n) * (o.yRange[1] - o.yRange[0]);
        var vz;
        try { vz = fnXY(vx, vy); }
        catch (error) { fail('Hàm độ cao báo lỗi tại (' + vx + ', ' + vy + ').'); }
        if (typeof vz !== 'number') fail('Hàm độ cao phải trả về một số.');
        // A non-real or infinite sample has no vertex. Preserve true zeros on the boundary.
        if (!Number.isFinite(vz)) continue;
        var projected = cam.project(vx, vy, vz);
        if (!projected || ![projected.x, projected.y, projected.depth].every(Number.isFinite))
          fail('Không chiếu được điểm của mặt lên màn hình.');
        if (vz < minZ) minZ = vz;
        if (vz > maxZ) maxZ = vz;
        grid[i][j] = { p: projected, z: vz };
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
        if (!a || !b || !c || !d) continue;
        var avgDepth = (a.p.depth + b.p.depth + c.p.depth + d.p.depth) * 0.25;
        var normZ = ((a.z + b.z + c.z + d.z) * 0.25 - minZ) / zSpan;
        quads.push({ pts: [a.p, b.p, c.p, d.p], depth: avgDepth, normZ: normZ });
      }
    }
    if (!quads.length) fail('Miền và lưới đã chọn không có ô nào đủ bốn đỉnh hữu hạn.');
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
    var vx = Number(x);
    var vy = Number(y);
    var vz = Number(z);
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
  function vLen(a) { return Math.hypot(a[0], a[1], a[2]); }
  function finiteCoordinate(value) {
    return (typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')) && Number.isFinite(Number(value));
  }
  function geometryPoint(p) {
    var values = Array.isArray(p) ? [p[0], p[1], p[2]] : p && [p.x, p.y, p.z];
    if (!values || !values.every(finiteCoordinate)) throw new RangeError('MathViz: cần đủ ba tọa độ hữu hạn.');
    return makeVec3(values[0], values[1], values[2]);
  }
  function vNorm(a) {
    // Scale first: a direction is independent of the chosen length unit.
    var largest = Math.max(Math.abs(a[0]), Math.abs(a[1]), Math.abs(a[2]));
    if (!(largest > 0) || !Number.isFinite(largest)) throw new RangeError('MathViz: vectơ chỉ phương hoặc pháp tuyến không xác định.');
    var scaled = makeVec3(a[0]/largest, a[1]/largest, a[2]/largest);
    return vScale(scaled, 1/vLen(scaled));
  }
  function dotIsZero(a, b) {
    var roundoff = 8 * Number.EPSILON * (Math.abs(a[0]*b[0]) + Math.abs(a[1]*b[1]) + Math.abs(a[2]*b[2]));
    return Math.abs(vDot(a,b)) <= roundoff;
  }
  function crossDirection(a, b) {
    var cross = vCross(a,b);
    for (var i=0;i<3;i++) {
      var j=(i+1)%3, k=(i+2)%3;
      var roundoff=8*Number.EPSILON*(Math.abs(a[j]*b[k])+Math.abs(a[k]*b[j]));
      if (Math.abs(cross[i])>roundoff) return vNorm(cross);
    }
    return null;
  }
  function resolvePlane(planeOrPts) {
    if (Array.isArray(planeOrPts) && planeOrPts.length >= 3)
      return planeFromPoints(planeOrPts[0],planeOrPts[1],planeOrPts[2]);
    if (planeOrPts && planeOrPts.point && planeOrPts.normal)
      return {point:geometryPoint(planeOrPts.point),normal:vNorm(geometryPoint(planeOrPts.normal))};
    throw new RangeError('MathViz: cần ba điểm hoặc một điểm và pháp tuyến để xác định mặt phẳng.');
  }
  function planeFromPoints(p1, p2, p3) {
    var a=geometryPoint(p1), b=geometryPoint(p2), c=geometryPoint(p3);
    var normal=crossDirection(vNorm(vSub(b,a)),vNorm(vSub(c,a)));
    if (!normal) throw new RangeError('MathViz: ba điểm thẳng hàng không xác định một mặt phẳng duy nhất.');
    return {point:a,normal:normal};
  }
  function projectPointToPlane(pt, planeOrPts) {
    var p=geometryPoint(pt), pl=resolvePlane(planeOrPts);
    var delta=vSub(p,pl.point);
    if (dotIsZero(delta,pl.normal)) return p;
    return geometryPoint(vSub(p,vScale(pl.normal,vDot(delta,pl.normal))));
  }
  function intersectLinePlane(p0, p1, planeOrPts) {
    var a=geometryPoint(p0), b=geometryPoint(p1), pl=resolvePlane(planeOrPts);
    var d=vSub(b,a), direction=vNorm(d), delta=vSub(pl.point,a);
    if (dotIsZero(direction,pl.normal))
      return {parallel:true,coincident:dotIsZero(delta,pl.normal),t:null,point:null};
    if (dotIsZero(delta,pl.normal)) return {parallel:false,t:0,point:a};
    if (dotIsZero(vSub(pl.point,b),pl.normal)) return {parallel:false,t:1,point:b};
    var distance=vDot(delta,pl.normal)/vDot(direction,pl.normal);
    var t=distance/vLen(d);
    if (!Number.isFinite(t) || !Number.isFinite(distance)) throw new RangeError('MathViz: giao điểm ngoài miền số hữu hạn.');
    return {parallel:false,t:t,point:geometryPoint(vAdd(a,vScale(direction,distance)))};
  }
  function intersectPlanes(planeA, planeB) {
    var a=resolvePlane(planeA), b=resolvePlane(planeB),delta=vSub(b.point,a.point);
    var dir=crossDirection(a.normal,b.normal);
    if (!dir) return {parallel:true,coincident:dotIsZero(delta,a.normal),point:null,dir:null};
    // Starting on A, walk perpendicular to the line of intersection until reaching B.
    var across=vNorm(vCross(dir,a.normal));
    var distance=vDot(delta,b.normal)/vDot(across,b.normal);
    if (!Number.isFinite(distance)) throw new RangeError('MathViz: giao tuyến ngoài miền số hữu hạn.');
    return {parallel:false,point:geometryPoint(vAdd(a.point,vScale(across,distance))),dir:dir};
  }

  // Auto-fit camera so every 3D point fills viewBox cleanly with balanced margins (never tiny or clipped!)
  function fitCamera3D(points3D, opts) {
    if ((points3D != null && !Array.isArray(points3D)) ||
        (opts != null && (typeof opts !== 'object' || Array.isArray(opts))))
      invalidMath('fitCamera3D','Cần danh sách điểm và một đối tượng tùy chọn: fitCamera3D(points, {width,height,yaw,pitch}).');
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
      var pr = probeCam.project(geometryPoint(pts[i]));
      if (pr.x < minX) minX = pr.x;
      if (pr.x > maxX) maxX = pr.x;
      if (pr.y < minY) minY = pr.y;
      if (pr.y > maxY) maxY = pr.y;
    }
    var spanX=maxX-minX,spanY=maxY-minY;
    var padding=Math.min(Math.max(0,o.padding),.45*Math.min(o.width,o.height));
    var availW=o.width-2*padding,availH=o.height-2*padding;
    var scale = spanX===0 && spanY===0 ? 80 : Math.min(spanX ? availW/spanX : Infinity, spanY ? availH/spanY : Infinity);
    if(!(scale>0) || !Number.isFinite(scale))throw new RangeError('MathViz.fitCamera3D: miền tọa độ hoặc khung nhìn không hợp lệ.');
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
    var points=corners.map(geometryPoint);
    var origin=points[0],normal=null;
    var first=points.find(function(p){return vLen(vSub(p,origin))>0;});
    if(first){
      var direction=vNorm(vSub(first,origin));
      for(var i=1;i<points.length && !normal;i++){
        var edge=vSub(points[i],origin);
        if(vLen(edge)>0)normal=crossDirection(direction,vNorm(edge));
      }
    }
    if(!normal || points.some(function(p){return !dotIsZero(vSub(p,origin),normal);}))
      throw new RangeError('MathViz.drawPlane3D: đa giác cần các đỉnh đồng phẳng và có diện tích.');
    var pts = points.map(function (c) { return cam.project(c); });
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
    var a = cam.project(geometryPoint(p1));
    var b = cam.project(geometryPoint(p2));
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
    if (o.dashed || o.dashArray) attrs['stroke-dasharray'] = o.dashArray || (typeof o.dashed === 'string' ? o.dashed : '6 4');
    if (o.className) attrs['class']=String(o.className);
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
    var pl=resolvePlane(planeOrPts);
    var a=geometryPoint(p0), b=geometryPoint(p1);
    var hit=intersectLinePlane(a,b,pl);
    var co=cam.options || {};
    var eye=[-Math.sin(co.yaw || 0)*Math.cos(co.pitch || 0),-Math.cos(co.yaw || 0)*Math.cos(co.pitch || 0),Math.sin(co.pitch || 0)];
    if(co.mode==='cabinet')eye=[-Math.SQRT1_2/2,-1,-Math.SQRT1_2/2];
    if(co.mode==='perspective')eye=vSub(vScale(eye,-co.fov),pl.point);
    var eyeSide=vDot(eye,pl.normal);
    function part(from,to,side) {
      var hidden=!dotIsZero(eye,pl.normal) && side* Math.sign(eyeSide)<0;
      drawSegment3D(container,cam,from,to,{
        stroke:hidden?(o.occludedStroke || o.stroke):o.stroke,strokeWidth:o.strokeWidth,
        dashed:hidden?'6 5':false,opacity:hidden ? 0.72*o.opacity : o.opacity,
      });
    }
    var sideA=vDot(vSub(a,pl.point),pl.normal), sideB=vDot(vSub(b,pl.point),pl.normal);
    if(hit.parallel || hit.t<0 || hit.t>1) {
      part(a,b,hit.coincident?0:sideA);
      return hit;
    }
    if(hit.t>0)part(a,hit.point,sideA);
    if(hit.t<1)part(hit.point,b,sideB);
    var prK=cam.project(hit.point);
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
    var v=geometryPoint(vertex), aDir=vNorm(geometryPoint(dirA)), bDir=vNorm(geometryPoint(dirB));
    if (!dotIsZero(aDir,bDir)) return null;
    if (!finiteCoordinate(o.size) || Number(o.size)<=0) throw new RangeError('MathViz: kích thước dấu góc vuông phải dương.');
    var u1=vScale(aDir,Number(o.size)), u2=vScale(bDir,Number(o.size));
    var a = cam.project(vAdd(v, u1));
    var ab = cam.project(vAdd(vAdd(v, u1), u2));
    var b = cam.project(vAdd(v, u2));
    var dStr = 'M ' + a.x.toFixed(1) + ' ' + a.y.toFixed(1) + ' L ' + ab.x.toFixed(1) + ' ' + ab.y.toFixed(1) + ' L ' + b.x.toFixed(1) + ' ' + b.y.toFixed(1);
    return elSvg('path', { d: dStr, fill: 'none', stroke: o.stroke, 'stroke-width': o.strokeWidth, opacity: o.opacity }, container);
  }

  // Automatic 2D label collision avoidance & viewport clamping inside SVG
  function placeLabels(container, items, opts, cameraOptions) {
    // Also accept world-space labels from 3D scenes using the camera which drew the figure.
    if (items && typeof items.project==='function' && Array.isArray(opts)) {
      var cam=items;
      items=opts.map(function(item) {
        var at=cam.project(geometryPoint(item.point));
        return Object.assign({},item,{x:at.x,y:at.y,dx:item.dx ?? item.offset?.[0],dy:item.dy ?? item.offset?.[1]});
      });
      opts=cameraOptions;
    }
    if (!Array.isArray(items) || items.length === 0) return;
    var host=resolveSvgHost(container);
    var svg=host && (host.ownerSVGElement || host);
    var vb=svg && svg.viewBox && svg.viewBox.baseVal;
    var o = Object.assign({width:vb?.width || 520,height:vb?.height || 380,margin:16,fontSize:12.5,pill:true},opts || {});
    var left=vb?.x || 0, top=vb?.y || 0;
    var boxes = items.map(function (it) {
      var text = String(it.text || '');
      var fs = it.fontSize || o.fontSize;
      var w = Math.max(24, text.length * fs * 0.62 + 12);
      var h = fs + 8;
      if (!finiteCoordinate(it.x) || !finiteCoordinate(it.y)) throw new RangeError('MathViz.placeLabels: tọa độ nhãn không hợp lệ.');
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
        cur.x = Math.max(left + o.margin + cur.w * 0.5, Math.min(left + o.width - o.margin - cur.w * 0.5, cur.x));
        cur.y = Math.max(top + o.margin + cur.h * 0.5, Math.min(top + o.height - o.margin - cur.h * 0.5, cur.y));
      }
    }

    boxes.forEach(function (b) {
      var color = b.it.color || '#F8FAFC';
      var opacity = b.it.opacity !== undefined ? b.it.opacity : 1;
      if (o.pill && b.it.pill !== false) {
        var hx=b.w/2,hy=b.h/2,dx=Number(b.it.x)-b.x,dy=Number(b.it.y)-b.y;
        var ratio=Math.max(Math.abs(dx)/hx,Math.abs(dy)/hy);
        if(ratio>1.15)elSvg('line',{x1:b.it.x,y1:b.it.y,x2:b.x+dx/ratio,y2:b.y+dy/ratio,stroke:b.it.border || '#64748B','stroke-width':1,opacity:opacity},container);
        var rgb=/^#([0-9a-f]{6})$/i.exec(color);
        var bg='rgba(15, 23, 42, 0.92)';
        if(rgb){
          var linear=rgb[1].match(/../g).map(function(c){var n=parseInt(c,16)/255;return n<=.04045?n/12.92:Math.pow((n+.055)/1.055,2.4);});
          var luminance=.2126*linear[0]+.7152*linear[1]+.0722*linear[2];
          bg=(luminance+.05)/.05 >= 1.05/(luminance+.05) ? '#000000' : '#FFFFFF';
        }
        elSvg('rect', {
          x: (b.x - b.w * 0.5).toFixed(1),
          y: (b.y - b.h * 0.5).toFixed(1),
          width: b.w.toFixed(1),
          height: b.h.toFixed(1),
          rx: 5,
          fill: b.it.bg || bg,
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

  // Read delimited math in a single text node so surrounding prose and markup survive.
  function autoRenderInlineMath(root) {
    if (!global.katex || typeof document === 'undefined') return;
    var target = root || document.body;
    if (!target) return;
    var excluded = 'svg,math,code,pre,script,style,textarea,noscript,.katex,.katex-error,[data-alv-latex],[contenteditable="true"]';
    var nodes = [];
    var walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
    for (var node = walker.nextNode(); node; node = walker.nextNode()) {
      if (/[$\\]/.test(node.data) && node.parentElement && !node.parentElement.closest(excluded)) nodes.push(node);
    }
    nodes.forEach(function (textNode) {
      var text = textNode.data;
      var opening = /\\[\[(]|\$\$?/g;
      var fragment = document.createDocumentFragment();
      var last = 0, match;
      function escaped(pos) {
        var count = 0;
        while (pos > 0 && text[--pos] === '\\') count++;
        return count % 2 === 1;
      }
      while ((match = opening.exec(text))) {
        if (escaped(match.index)) continue;
        var left = match[0], begin = opening.lastIndex;
        var right = left === '\\[' ? '\\]' : left === '\\(' ? '\\)' : left;
        if (left === '$' && /\s/.test(text.charAt(begin))) continue;
        var end = text.indexOf(right, begin);
        while (end !== -1 && escaped(end)) end = text.indexOf(right, end + right.length);
        if (end < 0) continue;
        var tex = text.slice(begin, end);
        if (!tex.trim()) continue;
        if (left === '$') {
          if (/\s$|[\r\n]/.test(tex) || text.charAt(end+1) === '$') continue;
          // A price followed by another price or by prose is not an inline formula.
          // Keep the currency heuristic in sync with h5-formula-source. Unit labels
          // inside TeX commands are not prose separating two prices.
          if (/^\d/.test(tex) && (/\s\p{L}{2,}/u.test(tex.replace(/\\(?:text|mathrm|operatorname)\s*\{[^{}]*\}/g,'')) || /\d/.test(text.charAt(end+1)))) continue;
        }
        fragment.appendChild(document.createTextNode(text.slice(last, match.index)));
        var span = document.createElement('span');
        var display = left === '$$' || left === '\\[';
        span.dataset.alvDelimiter = left;
        renderTex(span, tex, {displayMode:display, trust:false});
        fragment.appendChild(span);
        last = end + right.length;
        opening.lastIndex = last;
      }
      if (!last) return;
      fragment.appendChild(document.createTextNode(text.slice(last)));
      textNode.replaceWith(fragment);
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

  // 12. Exact 2D Euclidean Analytical Solvers & Interactive Constructions (MathViz.geometry2D)
  function toVec2(p) {
    if (Array.isArray(p)) return [Number(p[0]), Number(p[1])];
    if (p && typeof p === 'object') return [Number(p.x), Number(p.y)];
    return [NaN, NaN];
  }

  function solveTriangleSides(a, b, c) {
    var sa = Number(a), sb = Number(b), sc = Number(c);
    if (![sa, sb, sc].every(Number.isFinite) || sa <= 0 || sb <= 0 || sc <= 0) {
      invalidMath('solveTriangleSides', 'Ba cạnh tam giác phải là số thực dương.');
    }
    if (sa + sb <= sc + 1e-9 || sa + sc <= sb + 1e-9 || sb + sc <= sa + 1e-9) {
      invalidMath('solveTriangleSides', 'Ba cạnh không thỏa mãn bất đẳng thức tam giác.');
    }
    // Exact textbook placement: C=(0,0), A=(b,0), B=(u,v) where |CA|=b, |CB|=a, |AB|=c
    var u = (sa * sa + sb * sb - sc * sc) / (2 * sb);
    var v = Math.sqrt(Math.max(0, sa * sa - u * u));
    return {
      C: [0, 0],
      A: [sb, 0],
      B: [u, v],
      a: sa,
      b: sb,
      c: sc,
      area: 0.5 * sb * v,
      perimeter: sa + sb + sc,
    };
  }

  function footOfPerpendicular2D(P, A, B) {
    var p = toVec2(P), a = toVec2(A), b = toVec2(B);
    var dx = b[0] - a[0], dy = b[1] - a[1];
    var len2 = dx * dx + dy * dy;
    if (!(len2 > 1e-12)) invalidMath('footOfPerpendicular2D', 'Hai điểm xác định đường thẳng bị trùng nhau.');
    var t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2;
    var fx = a[0] + t * dx;
    var fy = a[1] + t * dy;
    return {
      point: [fx, fy],
      t: t,
      distance: Math.hypot(p[0] - fx, p[1] - fy),
    };
  }

  function intersectLines2D(P1, P2, P3, P4) {
    var a = toVec2(P1), b = toVec2(P2), c = toVec2(P3), d = toVec2(P4);
    var x1 = a[0], y1 = a[1], x2 = b[0], y2 = b[1];
    var x3 = c[0], y3 = c[1], x4 = d[0], y4 = d[1];
    var denom = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
    if (Math.abs(denom) <= 1e-12) return { parallel: true, point: null };
    var det1 = x1 * y2 - y1 * x2;
    var det2 = x3 * y4 - y3 * x4;
    var px = (det1 * (x3 - x4) - (x1 - x2) * det2) / denom;
    var py = (det1 * (y3 - y4) - (y1 - y2) * det2) / denom;
    return { parallel: false, point: [px, py] };
  }

  function circumcircle2D(A, B, C) {
    var a = toVec2(A), b = toVec2(B), c = toVec2(C);
    var ax = a[0], ay = a[1], bx = b[0], by = b[1], cx = c[0], cy = c[1];
    var D = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
    if (Math.abs(D) <= 1e-12) invalidMath('circumcircle2D', 'Ba điểm thẳng hàng không xác định đường tròn ngoại tiếp.');
    var a2 = ax * ax + ay * ay;
    var b2 = bx * bx + by * by;
    var c2 = cx * cx + cy * cy;
    var ux = (a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by)) / D;
    var uy = (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / D;
    return { center: [ux, uy], radius: Math.hypot(ax - ux, ay - uy) };
  }

  function incircle2D(A, B, C) {
    var a = toVec2(A), b = toVec2(B), c = toVec2(C);
    var la = Math.hypot(b[0] - c[0], b[1] - c[1]);
    var lb = Math.hypot(c[0] - a[0], c[1] - a[1]);
    var lc = Math.hypot(a[0] - b[0], a[1] - b[1]);
    var perim = la + lb + lc;
    var area2 = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
    if (!(area2 > 1e-12) || !(perim > 1e-12)) {
      invalidMath('incircle2D', 'Ba điểm thẳng hàng không xác định đường tròn nội tiếp.');
    }
    var ix = (la * a[0] + lb * b[0] + lc * c[0]) / perim;
    var iy = (la * a[1] + lb * b[1] + lc * c[1]) / perim;
    return { center: [ix, iy], radius: area2 / perim };
  }

  function geometry2D(container, spec) {
    var s = spec || {};
    var isLight = detectIsLightTheme();
    var host = typeof container === 'string' ? document.querySelector(container) : container;
    if (!host) return null;

    var W = Number(s.width) || 640;
    var H = Number(s.height) || 380;
    var svg;
    if (host.namespaceURI === SVG_NS) {
      svg = host;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      svg.setAttribute('data-vendor-viz', 'geometry2D');
    } else {
      host.innerHTML = '';
      svg = document.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      svg.setAttribute('data-vendor-viz', 'geometry2D');
      svg.setAttribute('style', 'width:100%;height:100%;max-height:100%;display:block;overflow:visible');
      host.appendChild(svg);
    }

    var ink = isLight ? '#0F172A' : '#F1F5F9';
    var muted = isLight ? '#475569' : '#94A3B8';
    var baseEdge = s.edgeColor || (isLight ? '#1E3A8A' : '#60A5FA');
    var baseFill = s.fillColor || (isLight ? 'rgba(37,99,235,0.07)' : 'rgba(56,189,248,0.11)');
    var haloColor = isLight ? 'rgba(255,255,255,0.92)' : 'rgba(15,23,42,0.90)';

    var pts = {};
    var basePointNames = [];
    var triOrder = null;
    var triSideLabels = null;

    // 1. Register base triangle (exact analytical SSS solver)
    if (s.triangle) {
      var tr = s.triangle;
      var solved = solveTriangleSides(tr.a, tr.b, tr.c);
      var lbls = Array.isArray(tr.labels) && tr.labels.length >= 3 ? tr.labels : ['C', 'A', 'B'];
      pts[lbls[0]] = solved.C;
      pts[lbls[1]] = solved.A;
      pts[lbls[2]] = solved.B;
      triOrder = [lbls[0], lbls[1], lbls[2]];
      basePointNames.push(lbls[0], lbls[1], lbls[2]);
      if (Array.isArray(tr.sideLabels)) {
        // sideLabels: [side opposite A (=a, between C & B), side opposite B (=b, between C & A), side opposite C (=c, between A & B)]
        triSideLabels = [
          { from: lbls[0], to: lbls[2], text: tr.sideLabels[0] },
          { from: lbls[0], to: lbls[1], text: tr.sideLabels[1] },
          { from: lbls[1], to: lbls[2], text: tr.sideLabels[2] },
        ];
      }
    }

    // 2. Register explicit named points
    if (s.points && typeof s.points === 'object') {
      Object.keys(s.points).forEach(function (k) {
        var v = toVec2(s.points[k]);
        if (Number.isFinite(v[0]) && Number.isFinite(v[1])) {
          pts[k] = v;
          if (basePointNames.indexOf(k) < 0) basePointNames.push(k);
        }
      });
    }

    function getPt(ref) {
      if (typeof ref === 'string' && pts[ref]) return pts[ref];
      if (Array.isArray(ref) || (ref && typeof ref === 'object')) {
        var v = toVec2(ref);
        if (Number.isFinite(v[0]) && Number.isFinite(v[1])) return v;
      }
      return null;
    }

    // 3. Resolve constructions analytically before computing world bounding box
    var resolvedSteps = [];
    var lastCircum = null;
    var lastIncircle = null;
    var boundsPts = Object.keys(pts).map(function (k) { return pts[k]; });
    var rawSteps = Array.isArray(s.constructions) ? s.constructions : [];

    rawSteps.forEach(function (item) {
      if (!item || !item.type) return;
      var type = String(item.type);
      var itemName = item.name || item.id;
      if (type === 'midpoint') {
        var pair = item.of || [item.from, item.to];
        var p1 = getPt(pair[0]), p2 = getPt(pair[1]);
        if (!p1 || !p2) return;
        var mid = [(p1[0] + p2[0]) * 0.5, (p1[1] + p2[1]) * 0.5];
        if (itemName) pts[itemName] = mid;
        boundsPts.push(mid);
        resolvedSteps.push({ kind: 'midpoint', item: Object.assign({ name: itemName }, item), p1: p1, p2: p2, point: mid });
      } else if (type === 'foot' || type === 'altitude') {
        var fp = getPt(item.point || item.from);
        var linePair = item.toLine || item.on || (item.point ? [item.from, item.to] : [item.a, item.b]);
        var la = getPt(linePair[0]), lb = getPt(linePair[1]);
        if (!fp || !la || !lb) return;
        var res = footOfPerpendicular2D(fp, la, lb);
        if (itemName) pts[itemName] = res.point;
        boundsPts.push(res.point);
        resolvedSteps.push({ kind: 'foot', item: Object.assign({ name: itemName }, item), from: fp, foot: res.point, lineA: la, lineB: lb, t: res.t });
      } else if (type === 'intersect') {
        var l1 = item.line1 || [], l2 = item.line2 || [];
        var a1 = getPt(l1[0]), a2 = getPt(l1[1]), b1 = getPt(l2[0]), b2 = getPt(l2[1]);
        if (!a1 || !a2 || !b1 || !b2) return;
        var hit = intersectLines2D(a1, a2, b1, b2);
        if (hit.parallel || !hit.point) return;
        if (itemName) pts[itemName] = hit.point;
        boundsPts.push(hit.point);
        resolvedSteps.push({ kind: 'intersect', item: Object.assign({ name: itemName }, item), point: hit.point });
      } else if (type === 'circumcircle') {
        var triPts = (item.points || triOrder || []).map(getPt).filter(Boolean);
        if (triPts.length < 3) return;
        var cc = circumcircle2D(triPts[0], triPts[1], triPts[2]);
        lastCircum = cc;
        if (itemName) pts[itemName] = cc.center;
        boundsPts.push(
          [cc.center[0] - cc.radius, cc.center[1] - cc.radius],
          [cc.center[0] + cc.radius, cc.center[1] + cc.radius],
        );
        var radTarget = item.showRadiusTo ? getPt(item.showRadiusTo) : null;
        resolvedSteps.push({ kind: 'circle', item: Object.assign({ name: itemName }, item), center: cc.center, radius: cc.radius, radiusTarget: radTarget });
      } else if (type === 'incircle') {
        var inPts = (item.points || triOrder || []).map(getPt).filter(Boolean);
        if (inPts.length < 3) return;
        var ic = incircle2D(inPts[0], inPts[1], inPts[2]);
        lastIncircle = ic;
        if (itemName) pts[itemName] = ic.center;
        boundsPts.push(
          [ic.center[0] - ic.radius, ic.center[1] - ic.radius],
          [ic.center[0] + ic.radius, ic.center[1] + ic.radius],
        );
        resolvedSteps.push({ kind: 'circle', item: Object.assign({ name: itemName }, item), center: ic.center, radius: ic.radius, radiusTarget: null });
      } else if (type === 'circle') {
        var ctr = getPt(item.center);
        if (!ctr) return;
        var rad = Number(item.radius);
        var thru = item.through ? getPt(item.through) : null;
        if (!Number.isFinite(rad) && thru) rad = Math.hypot(thru[0] - ctr[0], thru[1] - ctr[1]);
        if (!(rad > 0)) return;
        boundsPts.push([ctr[0] - rad, ctr[1] - rad], [ctr[0] + rad, ctr[1] + rad]);
        resolvedSteps.push({ kind: 'circle', item: item, center: ctr, radius: rad, radiusTarget: thru });
      } else if (type === 'segment' || type === 'line' || type === 'ray') {
        var sp1 = getPt(item.from || (item.through && item.through[0]));
        var sp2 = getPt(item.to || (item.through && item.through[1]));
        if (!sp1 || !sp2) return;
        var ext = Number(item.extend != null ? item.extend : (type === 'segment' ? 0 : 0.28));
        var ddx = sp2[0] - sp1[0], ddy = sp2[1] - sp1[1];
        var e1 = type === 'line' ? [sp1[0] - ddx * ext, sp1[1] - ddy * ext] : sp1;
        var e2 = type === 'segment' ? sp2 : [sp2[0] + ddx * ext, sp2[1] + ddy * ext];
        boundsPts.push(e1, e2);
        resolvedSteps.push({ kind: 'segment', item: item, p1: e1, p2: e2 });
      } else if (type === 'rightAngle') {
        var rv = getPt(item.vertex), rp1 = getPt(item.p1), rp2 = getPt(item.p2);
        if (!rv || !rp1 || !rp2) return;
        resolvedSteps.push({ kind: 'rightAngle', item: item, vertex: rv, p1: rp1, p2: rp2 });
      } else if (type === 'angleArc') {
        var av = getPt(item.vertex), ap1 = getPt(item.p1), ap2 = getPt(item.p2);
        if (!av || !ap1 || !ap2) return;
        resolvedSteps.push({ kind: 'angleArc', item: item, vertex: av, p1: ap1, p2: ap2 });
      }
    });

    if (boundsPts.length === 0) return null;

    // 4. Isotropic World -> SVG viewport mapping (y-up math -> y-down SVG)
    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    boundsPts.forEach(function (p) {
      if (p[0] < minX) minX = p[0];
      if (p[0] > maxX) maxX = p[0];
      if (p[1] < minY) minY = p[1];
      if (p[1] > maxY) maxY = p[1];
    });
    var spanX = Math.max(0.5, maxX - minX);
    var spanY = Math.max(0.5, maxY - minY);
    var topPad = s.title ? 48 : 34;
    var padX = 56;
    var padBottom = 38;
    var availW = W - padX * 2;
    var availH = H - topPad - padBottom;
    var scale = Math.min(availW / spanX, availH / spanY);
    var cxWorld = (minX + maxX) * 0.5;
    var cyWorld = (minY + maxY) * 0.5;
    var cxScreen = W * 0.5;
    var cyScreen = topPad + availH * 0.5;

    function mapPt(w) {
      return [
        cxScreen + (w[0] - cxWorld) * scale,
        cyScreen - (w[1] - cyWorld) * scale,
      ];
    }

    var screenPts = {};
    Object.keys(pts).forEach(function (k) { screenPts[k] = mapPt(pts[k]); });

    // Compute base figure centroid in screen coordinates for smart outward label push
    var centroid = [cxScreen, cyScreen];
    if (basePointNames.length > 0) {
      var sx = 0, sy = 0;
      basePointNames.forEach(function (k) { sx += screenPts[k][0]; sy += screenPts[k][1]; });
      centroid = [sx / basePointNames.length, sy / basePointNames.length];
    }

    if (s.title) {
      var titleEl = elSvg('text', {
        x: (W * 0.5).toFixed(1),
        y: 24,
        fill: ink,
        'font-size': 14.5,
        'font-weight': 800,
        'text-anchor': 'middle',
      }, svg);
      titleEl.textContent = String(s.title);
    }

    var baseLayer = elSvg('g', { class: 'geo2d-base-givens' }, svg);
    var stepLayer = elSvg('g', { class: 'geo2d-constructions' }, svg);
    var labelLayer = elSvg('g', { class: 'geo2d-labels' }, svg);
    var placedLabels = [];

    function addSmartLabel(targetGroup, x, y, text, color, fontSize) {
      if (!text) return null;
      var fs = fontSize || 13.5;
      var estW = Math.max(18, String(text).length * fs * 0.62 + 8);
      var estH = fs + 6;
      var lx = Math.max(18 + estW * 0.5, Math.min(W - 18 - estW * 0.5, x));
      var ly = Math.max(topPad - 10 + estH * 0.5, Math.min(H - 14 - estH * 0.5, y));
      // Light iterative de-conflict against already placed labels
      for (var iter = 0; iter < 8; iter++) {
        var moved = false;
        for (var j = 0; j < placedLabels.length; j++) {
          var o = placedLabels[j];
          var ox = (estW + o.w) * 0.5 + 4 - Math.abs(lx - o.x);
          var oy = (estH + o.h) * 0.5 + 3 - Math.abs(ly - o.y);
          if (ox > 0 && oy > 0) {
            if (oy <= ox) ly += (ly >= o.y ? 1 : -1) * (oy + 2);
            else lx += (lx >= o.x ? 1 : -1) * (ox + 2);
            lx = Math.max(18 + estW * 0.5, Math.min(W - 18 - estW * 0.5, lx));
            ly = Math.max(topPad - 10 + estH * 0.5, Math.min(H - 14 - estH * 0.5, ly));
            moved = true;
          }
        }
        if (!moved) break;
      }
      placedLabels.push({ x: lx, y: ly, w: estW, h: estH });
      var tEl = elSvg('text', {
        x: lx.toFixed(1),
        y: (ly + fs * 0.35).toFixed(1),
        fill: color || ink,
        stroke: haloColor,
        'stroke-width': 4,
        'stroke-linejoin': 'round',
        'paint-order': 'stroke',
        'font-size': fs,
        'font-weight': 800,
        'text-anchor': 'middle',
      }, targetGroup);
      tEl.textContent = String(text);
      return tEl;
    }

    function drawRightAngleMark(group, vSc, p1Sc, p2Sc, color, sizePx) {
      var sz = sizePx || 12;
      var u1x = p1Sc[0] - vSc[0], u1y = p1Sc[1] - vSc[1];
      var l1 = Math.hypot(u1x, u1y) || 1;
      u1x = (u1x / l1) * sz; u1y = (u1y / l1) * sz;
      var u2x = p2Sc[0] - vSc[0], u2y = p2Sc[1] - vSc[1];
      var l2 = Math.hypot(u2x, u2y) || 1;
      u2x = (u2x / l2) * sz; u2y = (u2y / l2) * sz;
      var ax = vSc[0] + u1x, ay = vSc[1] + u1y;
      var bx = ax + u2x, by = ay + u2y;
      var cx = vSc[0] + u2x, cy = vSc[1] + u2y;
      return elSvg('path', {
        d: 'M ' + ax.toFixed(1) + ' ' + ay.toFixed(1) + ' L ' + bx.toFixed(1) + ' ' + by.toFixed(1) + ' L ' + cx.toFixed(1) + ' ' + cy.toFixed(1),
        fill: 'none',
        stroke: color || '#E11D48',
        'stroke-width': 1.8,
        'stroke-linejoin': 'miter',
      }, group);
    }

    // 5. Render Frame-0 Givens (immediately visible at p = 0!)
    if (triOrder) {
      var tp = triOrder.map(function (k) { return screenPts[k]; });
      elSvg('polygon', {
        points: tp.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' '),
        fill: baseFill,
        stroke: baseEdge,
        'stroke-width': 2.5,
        'stroke-linejoin': 'round',
      }, baseLayer);
      if (triSideLabels) {
        triSideLabels.forEach(function (sl) {
          if (!sl.text) return;
          var a = screenPts[sl.from], b = screenPts[sl.to];
          var mx = (a[0] + b[0]) * 0.5, my = (a[1] + b[1]) * 0.5;
          var ex = b[0] - a[0], ey = b[1] - a[1];
          var elen = Math.hypot(ex, ey) || 1;
          var nx = -ey / elen, ny = ex / elen;
          // Ensure normal points outward away from triangle centroid
          if ((mx + nx * 16 - centroid[0]) * (mx + nx * 16 - centroid[0]) + (my + ny * 16 - centroid[1]) * (my + ny * 16 - centroid[1]) <
              (mx - nx * 16 - centroid[0]) * (mx - nx * 16 - centroid[0]) + (my - ny * 16 - centroid[1]) * (my - ny * 16 - centroid[1])) {
            nx = -nx; ny = -ny;
          }
          addSmartLabel(labelLayer, mx + nx * 18, my + ny * 18, sl.text, muted, 12.5);
        });
      }
    }

    if (Array.isArray(s.polygons)) {
      s.polygons.forEach(function (poly) {
        var pp = (poly.points || []).map(function (k) { return getPt(k) ? mapPt(getPt(k)) : null; }).filter(Boolean);
        if (pp.length < 3) return;
        elSvg('polygon', {
          points: pp.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' '),
          fill: poly.fill || baseFill,
          stroke: poly.stroke || baseEdge,
          'stroke-width': poly.strokeWidth || 2.2,
          'stroke-linejoin': 'round',
        }, baseLayer);
      });
    }

    basePointNames.forEach(function (name) {
      var sp = screenPts[name];
      elSvg('circle', {
        cx: sp[0].toFixed(1),
        cy: sp[1].toFixed(1),
        r: 4.2,
        fill: baseEdge,
        stroke: haloColor,
        'stroke-width': 1.6,
      }, baseLayer);
      var dx = sp[0] - centroid[0], dy = sp[1] - centroid[1];
      var dlen = Math.hypot(dx, dy) || 1;
      addSmartLabel(labelLayer, sp[0] + (dx / dlen) * 18, sp[1] + (dy / dlen) * 18, name, ink, 14.5);
    });

    // 6. Build animated step groups (drawn progressively across p in [0.10 .. 0.86])
    var animatedGroups = [];
    var stepColors = ['#E11D48', '#0D9488', '#2563EB', '#D97706', '#7C3AED'];

    resolvedSteps.forEach(function (st, idx) {
      var g = elSvg('g', { 'data-geo-step': String(idx), opacity: '0' }, stepLayer);
      var col = st.item.color || stepColors[idx % stepColors.length];
      var drawables = [];

      function registerDrawable(el, approxLen, isDashed) {
        if (!el || isDashed) return;
        var len = approxLen;
        try { if (typeof el.getTotalLength === 'function') len = el.getTotalLength() || approxLen; } catch (_) {}
        if (len > 2) {
          el.setAttribute('stroke-dasharray', len.toFixed(1));
          el.setAttribute('stroke-dashoffset', len.toFixed(1));
          drawables.push({ el: el, len: len });
        }
      }

      if (st.kind === 'foot') {
        var fA = mapPt(st.from), fH = mapPt(st.foot);
        var lA = mapPt(st.lineA), lB = mapPt(st.lineB);
        // If foot lies outside segment [lA, lB], draw subtle dashed extension
        if (st.t < 0 || st.t > 1) {
          var nearEnd = st.t < 0 ? lA : lB;
          elSvg('line', {
            x1: nearEnd[0].toFixed(1), y1: nearEnd[1].toFixed(1),
            x2: fH[0].toFixed(1), y2: fH[1].toFixed(1),
            stroke: muted, 'stroke-width': 1.5, 'stroke-dasharray': '4 4',
          }, g);
        }
        if (st.item.drawAltitude !== false) {
          var altLine = elSvg('line', {
            x1: fA[0].toFixed(1), y1: fA[1].toFixed(1),
            x2: fH[0].toFixed(1), y2: fH[1].toFixed(1),
            stroke: col, 'stroke-width': 2.2,
            'stroke-dasharray': st.item.dashed ? '6 4' : undefined,
            'stroke-linecap': 'round',
          }, g);
          registerDrawable(altLine, Math.hypot(fH[0] - fA[0], fH[1] - fA[1]), Boolean(st.item.dashed));
        }
        if (st.item.rightAngle !== false) {
          var refLeg = Math.hypot(lB[0] - fH[0], lB[1] - fH[1]) > 8 ? lB : lA;
          drawRightAngleMark(g, fH, fA, refLeg, col, 11);
        }
        elSvg('circle', { cx: fH[0].toFixed(1), cy: fH[1].toFixed(1), r: 4, fill: col, stroke: haloColor, 'stroke-width': 1.4 }, g);
        if (st.item.name) {
          var pushX = fH[0] - fA[0], pushY = fH[1] - fA[1];
          var pl = Math.hypot(pushX, pushY) || 1;
          addSmartLabel(g, fH[0] + (pushX / pl) * 18, fH[1] + (pushY / pl) * 18, st.item.name, col, 13.5);
        }
        if (st.item.label) {
          var midX = (fA[0] + fH[0]) * 0.5, midY = (fA[1] + fH[1]) * 0.5;
          var pdx = fH[0] - fA[0], pdy = fH[1] - fA[1];
          var plen = Math.hypot(pdx, pdy) || 1;
          var nx = -pdy / plen, ny = pdx / plen;
          // Push altitude label toward the interior (toward centroid) so it clears nearby triangle edges!
          var dPlus = Math.hypot(midX + nx * 18 - centroid[0], midY + ny * 18 - centroid[1]);
          var dMinus = Math.hypot(midX - nx * 18 - centroid[0], midY - ny * 18 - centroid[1]);
          if (dMinus < dPlus) { nx = -nx; ny = -ny; }
          addSmartLabel(g, midX + nx * 18, midY + ny * 18, st.item.label, col, 12.5);
        }
      } else if (st.kind === 'midpoint' || st.kind === 'intersect') {
        var mp = mapPt(st.point);
        elSvg('circle', { cx: mp[0].toFixed(1), cy: mp[1].toFixed(1), r: 4.5, fill: col, stroke: haloColor, 'stroke-width': 1.5 }, g);
        if (st.item.name) {
          var mdx = mp[0] - centroid[0], mdy = mp[1] - centroid[1];
          var ml = Math.hypot(mdx, mdy) || 1;
          addSmartLabel(g, mp[0] + (mdx / ml) * 18, mp[1] + (mdy / ml) * 18, st.item.name, col, 13.5);
        }
      } else if (st.kind === 'circle') {
        var cSc = mapPt(st.center);
        var rPx = st.radius * scale;
        var circEl = elSvg('circle', {
          cx: cSc[0].toFixed(1),
          cy: cSc[1].toFixed(1),
          r: rPx.toFixed(1),
          fill: 'none',
          stroke: col,
          'stroke-width': 2.1,
          'stroke-dasharray': st.item.dashed ? '6 4' : undefined,
        }, g);
        registerDrawable(circEl, 2 * Math.PI * rPx, Boolean(st.item.dashed));
        elSvg('circle', { cx: cSc[0].toFixed(1), cy: cSc[1].toFixed(1), r: 3.6, fill: col }, g);
        if (st.item.name) {
          addSmartLabel(g, cSc[0] + 15, cSc[1] - 12, st.item.name, col, 13.5);
        }
        if (st.radiusTarget) {
          var rtSc = mapPt(st.radiusTarget);
          elSvg('line', {
            x1: cSc[0].toFixed(1), y1: cSc[1].toFixed(1),
            x2: rtSc[0].toFixed(1), y2: rtSc[1].toFixed(1),
            stroke: col, 'stroke-width': 1.6, 'stroke-dasharray': '4 3',
          }, g);
          if (st.item.label) {
            var rmx = (cSc[0] + rtSc[0]) * 0.5, rmy = (cSc[1] + rtSc[1]) * 0.5;
            var rdx = rtSc[0] - cSc[0], rdy = rtSc[1] - cSc[1];
            var rl = Math.hypot(rdx, rdy) || 1;
            var rnx = -rdy / rl, rny = rdx / rl;
            // Push radius label toward centroid so it clears adjacent outer chords!
            var rdPlus = Math.hypot(rmx + rnx * 16 - centroid[0], rmy + rny * 16 - centroid[1]);
            var rdMinus = Math.hypot(rmx - rnx * 16 - centroid[0], rmy - rny * 16 - centroid[1]);
            if (rdMinus < rdPlus) { rnx = -rnx; rny = -rny; }
            addSmartLabel(g, rmx + rnx * 16, rmy + rny * 16, st.item.label, col, 12.5);
          }
        } else if (st.item.label) {
          addSmartLabel(g, cSc[0] + rPx * 0.74 + 10, cSc[1] - rPx * 0.68, st.item.label, col, 12.5);
        }
      } else if (st.kind === 'segment') {
        var s1 = mapPt(st.p1), s2 = mapPt(st.p2);
        var segLine = elSvg('line', {
          x1: s1[0].toFixed(1), y1: s1[1].toFixed(1),
          x2: s2[0].toFixed(1), y2: s2[1].toFixed(1),
          stroke: col,
          'stroke-width': st.item.strokeWidth || 2.1,
          'stroke-dasharray': st.item.dashed ? '6 4' : undefined,
          'stroke-linecap': 'round',
        }, g);
        registerDrawable(segLine, Math.hypot(s2[0] - s1[0], s2[1] - s1[1]), Boolean(st.item.dashed));
        if (st.item.label) {
          var smx = (s1[0] + s2[0]) * 0.5, smy = (s1[1] + s2[1]) * 0.5;
          var sdx = s2[0] - s1[0], sdy = s2[1] - s1[1];
          var slen = Math.hypot(sdx, sdy) || 1;
          addSmartLabel(g, smx + (-sdy / slen) * 16, smy + (sdx / slen) * 16, st.item.label, col, 12.5);
        }
      } else if (st.kind === 'rightAngle') {
        drawRightAngleMark(g, mapPt(st.vertex), mapPt(st.p1), mapPt(st.p2), col, st.item.size || 12);
      } else if (st.kind === 'angleArc') {
        var avSc = mapPt(st.vertex), ap1Sc = mapPt(st.p1), ap2Sc = mapPt(st.p2);
        var a1 = Math.atan2(ap1Sc[1] - avSc[1], ap1Sc[0] - avSc[0]);
        var a2 = Math.atan2(ap2Sc[1] - avSc[1], ap2Sc[0] - avSc[0]);
        var diff = a2 - a1;
        while (diff <= -Math.PI) diff += 2 * Math.PI;
        while (diff > Math.PI) diff -= 2 * Math.PI;
        var arcR = st.item.radius || 24;
        var sx1 = avSc[0] + Math.cos(a1) * arcR, sy1 = avSc[1] + Math.sin(a1) * arcR;
        var sx2 = avSc[0] + Math.cos(a1 + diff) * arcR, sy2 = avSc[1] + Math.sin(a1 + diff) * arcR;
        var sweep = diff >= 0 ? 1 : 0;
        elSvg('path', {
          d: 'M ' + sx1.toFixed(1) + ' ' + sy1.toFixed(1) + ' A ' + arcR + ' ' + arcR + ' 0 0 ' + sweep + ' ' + sx2.toFixed(1) + ' ' + sy2.toFixed(1),
          fill: 'none',
          stroke: col,
          'stroke-width': 2,
        }, g);
        if (st.item.label) {
          var midAng = a1 + diff * 0.5;
          addSmartLabel(g, avSc[0] + Math.cos(midAng) * (arcR + 16), avSc[1] + Math.sin(midAng) * (arcR + 16), st.item.label, col, 12.5);
        }
      }

      animatedGroups.push({ g: g, drawables: drawables });
    });

    function setProgress(p) {
      var t = Math.max(0, Math.min(1, Number(p) || 0));
      var count = animatedGroups.length;
      if (count === 0) return;
      var startP = 0.08;
      var endP = 0.70;
      var slot = (endP - startP) / count;
      animatedGroups.forEach(function (ag, idx) {
        var s0 = startP + idx * slot;
        var local = Math.max(0, Math.min(1, (t - s0) / Math.max(0.08, slot * 0.90)));
        ag.g.setAttribute('opacity', local <= 0.01 ? '0' : Math.min(1, local * 2.4).toFixed(3));
        ag.drawables.forEach(function (d) {
          d.el.setAttribute('stroke-dashoffset', (d.len * (1 - local)).toFixed(1));
        });
      });
    }

    setProgress(0.92);

    return {
      svg: svg,
      points: pts,
      screenPoints: screenPts,
      circumcircle: lastCircum,
      incircle: lastIncircle,
      setProgress: setProgress,
    };
  }

  // 13. Exact Iterative Cobweb / Fixed-Point Staircase Plot (MathViz.cobweb)
  function cobweb(container, spec) {
    var s = spec || {};
    var isLight = detectIsLightTheme();
    var host = typeof container === 'string' ? document.querySelector(container) : container;
    if (!host) return null;
    if (typeof s.fn !== 'function') invalidMath('cobweb', 'Cần truyền hàm lặp fn(x).');

    var steps = Math.max(1, Math.min(18, Math.round(Number(s.steps) || 6)));
    var x0 = Number(s.x0 != null ? s.x0 : 0.4);
    if (!Number.isFinite(x0)) invalidMath('cobweb', 'Giá trị khởi đầu x0 phải hữu hạn.');

    // Compute exact iterative orbit
    var orbit = [{ x: x0, y: s.fn(x0) }];
    for (var k = 0; k < steps; k++) {
      var prevY = orbit[orbit.length - 1].y;
      if (!Number.isFinite(prevY)) break;
      var nextY = s.fn(prevY);
      if (!Number.isFinite(nextY)) break;
      orbit.push({ x: prevY, y: nextY });
    }

    var xDom = Array.isArray(s.xDomain) && s.xDomain.length === 2 ? s.xDomain : null;
    var yDom = Array.isArray(s.yDomain) && s.yDomain.length === 2 ? s.yDomain : null;
    if (!xDom || !yDom) {
      var minV = x0, maxV = x0;
      orbit.forEach(function (o) {
        if (o.x < minV) minV = o.x;
        if (o.x > maxV) maxV = o.x;
        if (o.y < minV) minV = o.y;
        if (o.y > maxV) maxV = o.y;
      });
      var pad = Math.max(0.4, (maxV - minV) * 0.28);
      var lo = Math.floor((Math.min(0, minV) - pad) * 2) / 2;
      var hi = Math.ceil((maxV + pad) * 2) / 2;
      if (!xDom) xDom = [lo, hi];
      if (!yDom) yDom = [lo, hi];
    }

    var W = Number(s.width) || 640;
    var H = Number(s.height) || 380;
    var svg;
    if (host.namespaceURI === SVG_NS) {
      svg = host;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      svg.setAttribute('data-vendor-viz', 'cobweb');
    } else {
      host.innerHTML = '';
      svg = document.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      svg.setAttribute('data-vendor-viz', 'cobweb');
      svg.setAttribute('style', 'width:100%;height:100%;max-height:100%;display:block;overflow:visible');
      host.appendChild(svg);
    }

    var ink = isLight ? '#0F172A' : '#F1F5F9';
    var haloColor = isLight ? 'rgba(255,255,255,0.92)' : 'rgba(15,23,42,0.92)';
    var curveColor = s.curveColor || (isLight ? '#2563EB' : '#38BDF8');
    var cobwebColor = s.cobwebColor || (isLight ? '#DC2626' : '#FB7185');
    var diagColor = s.diagColor || (isLight ? '#64748B' : '#94A3B8');
    var fpColor = s.fixedPointColor || (isLight ? '#0D9488' : '#2DD4BF');

    if (s.title) {
      var ttl = elSvg('text', {
        x: (W * 0.5).toFixed(1),
        y: 22,
        fill: ink,
        'font-size': 14.5,
        'font-weight': 800,
        'text-anchor': 'middle',
      }, svg);
      ttl.textContent = String(s.title);
    }

    var spanX = xDom[1] - xDom[0];
    var spanY = yDom[1] - yDom[0];
    var stepX = spanX <= 4 ? 0.5 : spanX <= 10 ? 1 : Math.ceil(spanX / 6);
    var stepY = spanY <= 4 ? 0.5 : spanY <= 10 ? 1 : Math.ceil(spanY / 6);
    var plotTop = s.title ? 40 : 26;
    var plotH = H - plotTop - 42;
    var plotW = Math.min(W - 140, plotH * 1.38);
    var plotX = Math.round((W - plotW) * 0.5);

    var axes = createAxes2D(svg, {
      x: plotX,
      y: plotTop,
      width: plotW,
      height: plotH,
      xRange: xDom,
      yRange: yDom,
      gridStepX: stepX,
      gridStepY: stepY,
      showTicks: true,
    });

    // Clip path for curve & diagonal inside plot box
    var clipId = 'cobweb-clip-' + Math.floor(Math.random() * 1e6);
    var defs = elSvg('defs', {}, svg);
    var cp = elSvg('clipPath', { id: clipId }, defs);
    elSvg('rect', { x: plotX, y: plotTop, width: plotW, height: plotH }, cp);
    var plotGroup = elSvg('g', { 'clip-path': 'url(#' + clipId + ')' }, svg);

    // Frame 0: Dashed diagonal y = x
    var diagLo = Math.max(xDom[0], yDom[0]);
    var diagHi = Math.min(xDom[1], yDom[1]);
    elSvg('line', {
      x1: axes.toX(diagLo).toFixed(1),
      y1: axes.toY(diagLo).toFixed(1),
      x2: axes.toX(diagHi).toFixed(1),
      y2: axes.toY(diagHi).toFixed(1),
      stroke: diagColor,
      'stroke-width': 1.8,
      'stroke-dasharray': '6 4',
    }, plotGroup);

    // Frame 0: Smooth curve y = fn(x)
    plotFunction(axes, s.fn, {
      color: curveColor,
      strokeWidth: 2.8,
      samples: 180,
      parent: plotGroup,
    });

    // Frame 0: Labels for y = x and y = f(x) placed cleanly inside top-right/left without overlapping
    var diagLblX = axes.toX(diagHi) - 24;
    var diagLblY = axes.toY(diagHi) + 18;
    var diagLbl = elSvg('text', {
      x: diagLblX.toFixed(1),
      y: diagLblY.toFixed(1),
      fill: diagColor,
      stroke: haloColor,
      'stroke-width': 3.5,
      'paint-order': 'stroke',
      'font-size': 12.5,
      'font-weight': 700,
      'text-anchor': 'end',
    }, svg);
    diagLbl.textContent = 'y = x';

    if (s.fnLabel) {
      var sampleLx = xDom[0] + spanX * 0.18;
      var sampleLy = s.fn(sampleLx);
      var sampleLyRight = s.fn(Math.min(xDom[1], sampleLx + spanX * 0.25));
      var topYVal = Number.isFinite(sampleLy) && Number.isFinite(sampleLyRight) ? Math.max(sampleLy, sampleLyRight) : sampleLy;
      var fxPx = axes.toX(sampleLx);
      var fyPx = Number.isFinite(topYVal) ? Math.max(plotTop + 18, Math.min(plotTop + plotH - 18, axes.toY(topYVal) - 16)) : plotTop + 26;
      var fnLbl = elSvg('text', {
        x: Math.max(plotX + 12, fxPx).toFixed(1),
        y: fyPx.toFixed(1),
        fill: curveColor,
        stroke: haloColor,
        'stroke-width': 4,
        'paint-order': 'stroke',
        'font-size': 13,
        'font-weight': 800,
        'text-anchor': 'start',
      }, svg);
      fnLbl.textContent = String(s.fnLabel);
    }

    // Starting point marker x0 on horizontal axis (visible from Frame 0!)
    var baseY = Math.max(yDom[0], Math.min(yDom[1], 0));
    var x0Px = axes.toX(x0);
    var baseYPx = axes.toY(baseY);
    elSvg('circle', {
      cx: x0Px.toFixed(1),
      cy: baseYPx.toFixed(1),
      r: 4.4,
      fill: cobwebColor,
      stroke: haloColor,
      'stroke-width': 1.5,
    }, svg);
    // Avoid colliding x0 label with nearby x-axis tick labels
    var nearestTick = Math.round(x0 / stepX) * stepX;
    var tickDistPx = Math.abs(x0Px - axes.toX(nearestTick));
    var x0LblShiftX = tickDistPx < 18 ? (x0Px <= axes.toX(nearestTick) ? -8 : 8) : 0;
    var x0Lbl = elSvg('text', {
      x: (x0Px + x0LblShiftX).toFixed(1),
      y: Math.min(H - 10, baseYPx + 17).toFixed(1),
      fill: cobwebColor,
      stroke: haloColor,
      'stroke-width': 3.5,
      'paint-order': 'stroke',
      'font-size': 12.5,
      'font-weight': 800,
      'text-anchor': 'middle',
    }, svg);
    x0Lbl.textContent = s.x0Label || 'x₀';

    // Animated Cobweb Staircase segments
    var segList = [];
    function addCobwebSegment(ax, ay, bx, by, showEndDot) {
      var p1x = axes.toX(ax), p1y = axes.toY(ay);
      var p2x = axes.toX(bx), p2y = axes.toY(by);
      var len = Math.hypot(p2x - p1x, p2y - p1y);
      if (!(len > 0.5)) return;
      var line = elSvg('line', {
        x1: p1x.toFixed(1),
        y1: p1y.toFixed(1),
        x2: p2x.toFixed(1),
        y2: p2y.toFixed(1),
        stroke: cobwebColor,
        'stroke-width': 2.2,
        'stroke-linecap': 'round',
        'stroke-dasharray': len.toFixed(1),
        'stroke-dashoffset': len.toFixed(1),
      }, plotGroup);
      var dot = showEndDot
        ? elSvg('circle', {
            cx: p2x.toFixed(1),
            cy: p2y.toFixed(1),
            r: 3.4,
            fill: cobwebColor,
            opacity: '0',
          }, plotGroup)
        : null;
      segList.push({ line: line, len: len, dot: dot, valX: bx, valY: by });
    }

    if (orbit.length > 0 && Number.isFinite(orbit[0].y)) {
      addCobwebSegment(x0, baseY, x0, orbit[0].y, true);
      for (var i = 0; i < orbit.length - 1; i++) {
        var cur = orbit[i];
        var nxt = orbit[i + 1];
        // Horizontal hop to diagonal (cur.x, cur.y) -> (cur.y, cur.y)
        addCobwebSegment(cur.x, cur.y, cur.y, cur.y, false);
        // Vertical hop to curve (cur.y, cur.y) -> (cur.y, nxt.y)
        addCobwebSegment(cur.y, cur.y, nxt.x, nxt.y, true);
      }
    }

    // Converged / Fixed point callout group (fades in after staircase completes)
    var lastPt = orbit[orbit.length - 1];
    var fpGroup = elSvg('g', { class: 'cobweb-fixed-point', opacity: '0' }, svg);
    var fpX = lastPt ? lastPt.y : x0;
    var fpPx = axes.toX(fpX);
    var fpPy = axes.toY(fpX);
    if (Number.isFinite(fpPx) && Number.isFinite(fpPy)) {
      elSvg('circle', {
        cx: fpPx.toFixed(1),
        cy: fpPy.toFixed(1),
        r: 10,
        fill: fpColor,
        'fill-opacity': 0.18,
        stroke: fpColor,
        'stroke-width': 2,
      }, fpGroup);
      elSvg('circle', {
        cx: fpPx.toFixed(1),
        cy: fpPy.toFixed(1),
        r: 4.4,
        fill: fpColor,
        stroke: haloColor,
        'stroke-width': 1.4,
      }, fpGroup);
      if (s.fixedPointLabel) {
        var lblOffX = fpPx > plotX + plotW * 0.65 ? -16 : 16;
        var lblOffY = fpPy < plotTop + 44 ? 22 : -14;
        var fpLbl = elSvg('text', {
          x: (fpPx + lblOffX).toFixed(1),
          y: (fpPy + lblOffY).toFixed(1),
          fill: fpColor,
          stroke: haloColor,
          'stroke-width': 4,
          'paint-order': 'stroke',
          'font-size': 13.5,
          'font-weight': 800,
          'text-anchor': lblOffX < 0 ? 'end' : 'start',
        }, fpGroup);
        fpLbl.textContent = String(s.fixedPointLabel);
      }
    }

    function setProgress(p) {
      var t = Math.max(0, Math.min(1, Number(p) || 0));
      var nSeg = segList.length;
      var stairEnd = 0.64;
      var stairStart = 0.06;
      if (nSeg > 0) {
        var scaled = Math.max(0, Math.min(1, (t - stairStart) / (stairEnd - stairStart))) * nSeg;
        for (var j = 0; j < nSeg; j++) {
          var seg = segList[j];
          var local = Math.max(0, Math.min(1, scaled - j));
          seg.line.setAttribute('stroke-dashoffset', (seg.len * (1 - local)).toFixed(1));
          if (seg.dot) seg.dot.setAttribute('opacity', local >= 0.85 ? '1' : '0');
        }
      }
      var fpOp = Math.max(0, Math.min(1, (t - 0.56) / 0.14));
      fpGroup.setAttribute('opacity', fpOp.toFixed(3));
    }

    setProgress(0.92);

    return {
      svg: svg,
      axes: axes,
      orbit: orbit,
      fixedPoint: [fpX, fpX],
      setProgress: setProgress,
    };
  }


  function countingSticks(target, {total, reveal=true}) {
    const el=typeof target==='string'?document.querySelector(target):target;
    if(!el || !Number.isInteger(total) || total<0 || total>100)throw new Error('Expected 0–100 sticks');
    const tens=Math.floor(total/10), units=total%10;
    const groups=[];
    const row=document.createElement('div'),label=document.createElement('div');
    row.setAttribute('data-keep-columns','');
    row.style.cssText='display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap';
    label.style.cssText='font:700 23px system-ui;text-align:center;margin-top:16px';
    // The ones are one place-value group, even when bundles wrap.
    const singles=document.createElement('div');
    singles.setAttribute('data-keep-columns','');
    singles.style.cssText='display:flex;gap:7px;flex:none';
    for(let i=0;i<tens+units;i++){
      const bundle=i<tens,g=document.createElement('div');
      g.setAttribute('data-keep-columns','');
      g.style.cssText='display:flex;position:relative;gap:1.5px;align-items:center';
      for(let j=0;j<(bundle?10:1);j++){
        const stick=document.createElement('span');
        stick.style.cssText='display:block;height:88px;border-radius:4px;width:4px;background:'+(bundle?'#0d9488':'#ea580c');
        g.append(stick);
      }
      if(bundle){
        const band=document.createElement('b');
        band.textContent='10';
        band.style.cssText='position:absolute;inset:auto 0;text-align:center;background:#075985;color:white;border-radius:5px;font:700 16px/24px system-ui';
        g.append(band);
      }
      groups.push(g);
      (bundle?row:singles).append(g);
    }
    const panel=document.createElement('div');
    panel.style.cssText='width:100%;min-width:0';
    if(units)row.append(singles);
    panel.dataset.stickTotal=String(total);
    if (!reveal) label.hidden=true;
    panel.append(row,label);
    el.replaceChildren(panel);
    function setProgress(p){
      groups.forEach((g,i)=>g.style.opacity=p*1.45*groups.length>=i+1?1:.2);
      label.textContent=!reveal?'':p<.72?'Đếm từng bó rồi đếm que rời':tens+' bó × 10 + '+units+' que rời = '+total+' que';
    }
    setProgress(0);
    return {setProgress,tens,units};
  }

  global.MathViz = {
    countingSticks: countingSticks,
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
    solveTriangleSides: solveTriangleSides,
    footOfPerpendicular2D: footOfPerpendicular2D,
    intersectLines2D: intersectLines2D,
    circumcircle2D: circumcircle2D,
    incircle2D: incircle2D,
    geometry2D: geometry2D,
    cobweb: cobweb,
  };
})(window);
