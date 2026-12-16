/* AI Lecture Video Studio — Offline Studio Motion Kit (SimMotion v1.0)
 * Shared micro-motion primitives inspired by Aaryan1524/Visualize (critically damped springs,
 * 60fps continuous ambient streams, Dim & Illuminate) & DeepTutor (beat-synchronized stroke draw).
 * Zero external CDN. Works in interactive 60fps Studio/Cinema & deterministic Headless MP4 capture.
 */
(function (global) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';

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

  function easeOutBack(t) {
    var x = clamp01(t);
    var c1 = 1.4;
    var c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  }

  function phaseWindow(p, start, end) {
    if (end <= start) return p >= start ? 1 : 0;
    return clamp01((p - start) / (end - start));
  }

  function getPhaseStarts(fallbackCount) {
    if (
      typeof window !== 'undefined' &&
      Array.isArray(window.__SIM_PHASE_STARTS__) &&
      window.__SIM_PHASE_STARTS__.length >= 2
    ) {
      return window.__SIM_PHASE_STARTS__;
    }
    var n = Math.max(2, Number(fallbackCount) || 4);
    var out = [];
    for (var i = 0; i < n; i++) out.push(i / n);
    return out;
  }

  function resolveActiveStep(p, fallbackCount) {
    var cl = clamp01(p);
    var starts = getPhaseStarts(fallbackCount);
    var idx = 0;
    for (var i = 0; i < starts.length; i++) {
      if (cl >= starts[i] - 0.002) idx = i;
    }
    var start = starts[idx] || 0;
    var end = idx + 1 < starts.length ? starts[idx + 1] : 1;
    var local = phaseWindow(cl, start, end);
    return { index: idx, count: starts.length, start: start, end: end, local: local, starts: starts };
  }

  /**
   * Exact closed-form damped harmonic spring integrator (critically damped by default).
   */
  function stepSpring(state, target, dt, stiffness, damping) {
    var safeTarget = Number.isFinite(target) ? target : 0;
    var val0 = state && Number.isFinite(state.value) ? state.value : safeTarget;
    var vel0 = state && Number.isFinite(state.velocity) ? state.velocity : 0;
    var safeDt = Number.isFinite(dt) ? Math.max(0, dt) : 0;
    if (safeDt === 0) return { value: val0, velocity: vel0 };

    var k = Number.isFinite(stiffness) && stiffness > 0 ? stiffness : 220;
    var omega = Math.sqrt(k);
    var c = Number.isFinite(damping) && damping >= 0 ? damping : 2 * omega;
    var zeta = c / (2 * omega);
    var x0 = val0 - safeTarget;
    var v0 = vel0;
    var x, v;

    if (Math.abs(zeta - 1) < 1e-4) {
      var exp1 = Math.exp(-omega * safeDt);
      var b1 = v0 + omega * x0;
      x = (x0 + b1 * safeDt) * exp1;
      v = (v0 - omega * b1 * safeDt) * exp1;
    } else if (zeta < 1) {
      var wd = omega * Math.sqrt(Math.max(1e-9, 1 - zeta * zeta));
      var exp2 = Math.exp(-zeta * omega * safeDt);
      var cos = Math.cos(wd * safeDt);
      var sin = Math.sin(wd * safeDt);
      var A = x0;
      var B = (v0 + zeta * omega * x0) / wd;
      x = exp2 * (A * cos + B * sin);
      v = exp2 * ((-zeta * omega * A + wd * B) * cos + (-zeta * omega * B - wd * A) * sin);
    } else {
      var s = omega * Math.sqrt(Math.max(1e-9, zeta * zeta - 1));
      var r1 = -zeta * omega + s;
      var r2 = -zeta * omega - s;
      var denom = r1 - r2;
      var c1 = (v0 - r2 * x0) / denom;
      var c2 = x0 - c1;
      var e1 = Math.exp(r1 * safeDt);
      var e2 = Math.exp(r2 * safeDt);
      x = c1 * e1 + c2 * e2;
      v = c1 * r1 * e1 + c2 * r2 * e2;
    }

    if (!Number.isFinite(x) || !Number.isFinite(v)) return { value: safeTarget, velocity: 0 };
    if (Math.abs(x) < 1e-4 && Math.abs(v) < 1e-4) return { value: safeTarget, velocity: 0 };
    return { value: safeTarget + x, velocity: v };
  }

  function svgEl(tag, attrs, text) {
    var el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      var keys = Object.keys(attrs);
      for (var i = 0; i < keys.length; i++) {
        if (attrs[keys[i]] !== undefined && attrs[keys[i]] !== null) {
          el.setAttribute(keys[i], String(attrs[keys[i]]));
        }
      }
    }
    if (text !== undefined && text !== null) el.textContent = String(text);
    return el;
  }

  function drawStroke(el, frac01, totalLenFallback) {
    if (!el) return;
    var f = easeOutCubic(clamp01(frac01));
    var len = totalLenFallback || 0;
    if (!len && typeof el.getTotalLength === 'function') {
      try {
        len = el.getTotalLength();
      } catch (_) {}
    }
    if (!len || !Number.isFinite(len)) len = 300;
    el.setAttribute('stroke-dasharray', len.toFixed(1));
    el.setAttribute('stroke-dashoffset', (len * (1 - f)).toFixed(1));
  }

  function buildSineWavePath(x1, y1, x2, y2, amp, cycles, phaseRad, samples) {
    var dx = x2 - x1;
    var dy = y2 - y1;
    var len = Math.hypot(dx, dy) || 1;
    var nx = -dy / len;
    var ny = dx / len;
    var steps = Math.max(16, Math.round(samples || 44));
    var pts = [];
    for (var i = 0; i <= steps; i++) {
      var u = i / steps;
      // Softly taper wave amplitude at start & end endpoints for clean optical connection
      var env = Math.sin(Math.min(1, u * 6) * (Math.PI / 2)) * Math.sin(Math.min(1, (1 - u) * 6) * (Math.PI / 2));
      var off = Math.sin(u * cycles * Math.PI * 2 - phaseRad) * amp * env;
      var px = x1 + dx * u + nx * off;
      var py = y1 + dy * u + ny * off;
      pts.push((i === 0 ? 'M ' : 'L ') + px.toFixed(1) + ' ' + py.toFixed(1));
    }
    return pts.join(' ');
  }

  function lerpColor(hexA, hexB, t) {
    var f = clamp01(t);
    function parseHex(h) {
      var m = String(h || '#FFFFFF').replace('#', '');
      if (m.length === 3) m = m[0] + m[0] + m[1] + m[1] + m[2] + m[2];
      return [
        parseInt(m.slice(0, 2), 16) || 0,
        parseInt(m.slice(2, 4), 16) || 0,
        parseInt(m.slice(4, 6), 16) || 0,
      ];
    }
    var a = parseHex(hexA);
    var b = parseHex(hexB);
    var r = Math.round(a[0] + (b[0] - a[0]) * f);
    var g = Math.round(a[1] + (b[1] - a[1]) * f);
    var bl = Math.round(a[2] + (b[2] - a[2]) * f);
    return 'rgb(' + r + ',' + g + ',' + bl + ')';
  }

  function samplePolyline(pts, frac01) {
    if (!pts || !pts.length) return { x: 0, y: 0, angle: 0 };
    if (pts.length === 1) return { x: pts[0][0], y: pts[0][1], angle: 0 };
    var segs = [];
    var total = 0;
    for (var i = 0; i < pts.length - 1; i++) {
      var d = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
      segs.push(d);
      total += d;
    }
    var target = clamp01(frac01) * (total || 1);
    var acc = 0;
    for (var j = 0; j < segs.length; j++) {
      if (acc + segs[j] >= target || j === segs.length - 1) {
        var u = segs[j] > 1e-6 ? (target - acc) / segs[j] : 0;
        var p0 = pts[j];
        var p1 = pts[j + 1];
        return {
          x: p0[0] + (p1[0] - p0[0]) * u,
          y: p0[1] + (p1[1] - p0[1]) * u,
          angle: Math.atan2(p1[1] - p0[1], p1[0] - p0[0]),
        };
      }
      acc += segs[j];
    }
    var last = pts[pts.length - 1];
    return { x: last[0], y: last[1], angle: 0 };
  }

  /**
   * Renders continuous glowing stream particles with soft comet tails along a polyline.
   */
  function renderStreamParticles(layer, pts, clockSec, opts) {
    if (!layer || !pts || pts.length < 2) return;
    var o = opts || {};
    var count = Math.max(1, Number(o.count) || 5);
    var speed = Number(o.speed) || 0.32;
    var radius = Number(o.radius) || 3.4;
    var colStart = o.colorStart || o.color || '#38BDF8';
    var colEnd = o.colorEnd || colStart;
    var opacity = o.opacity !== undefined ? Number(o.opacity) : 0.95;
    var maxFrac = o.maxFrac !== undefined ? clamp01(o.maxFrac) : 1;
    var trailSteps = Math.max(0, Number(o.trailSteps !== undefined ? o.trailSteps : 3));
    if (maxFrac <= 0.02) return;

    for (var i = 0; i < count; i++) {
      var uRaw = (clockSec * speed + i / count) % 1;
      if (uRaw < 0) uRaw += 1;
      if (uRaw > maxFrac) continue;
      // Smooth fade at birth & exit
      var edgeFade = Math.min(1, uRaw * 8) * Math.min(1, (1 - uRaw) * 8);
      var alpha = opacity * edgeFade;
      if (alpha < 0.04) continue;
      var col = colStart === colEnd ? colStart : lerpColor(colStart, colEnd, uRaw);

      for (var t = trailSteps; t >= 1; t--) {
        var tu = Math.max(0, uRaw - t * 0.022);
        var tp = samplePolyline(pts, tu);
        var tr = radius * (1 - t / (trailSteps + 1.4));
        layer.appendChild(
          svgEl('circle', {
            cx: tp.x.toFixed(1),
            cy: tp.y.toFixed(1),
            r: tr.toFixed(2),
            fill: col,
            opacity: (alpha * (0.42 - t * 0.09)).toFixed(2),
          }),
        );
      }

      var pt = samplePolyline(pts, uRaw);
      // Soft outer halo
      layer.appendChild(
        svgEl('circle', {
          cx: pt.x.toFixed(1),
          cy: pt.y.toFixed(1),
          r: (radius * 1.95).toFixed(2),
          fill: col,
          opacity: (alpha * 0.24).toFixed(2),
        }),
      );
      // Crisp luminous core
      layer.appendChild(
        svgEl('circle', {
          cx: pt.x.toFixed(1),
          cy: pt.y.toFixed(1),
          r: radius.toFixed(2),
          fill: col,
          opacity: alpha.toFixed(2),
        }),
      );
      // Pinpoint white specular highlight
      layer.appendChild(
        svgEl('circle', {
          cx: pt.x.toFixed(1),
          cy: pt.y.toFixed(1),
          r: (radius * 0.42).toFixed(2),
          fill: '#FFFFFF',
          opacity: (alpha * 0.85).toFixed(2),
        }),
      );
    }
  }

  function renderImpactSpark(layer, cx, cy, clockSec, color, opts) {
    if (!layer) return;
    var o = opts || {};
    var period = Number(o.period) || 1.35;
    var maxR = Number(o.maxR) || 14;
    var u = ((clockSec + (Number(o.phaseOffset) || 0)) / period) % 1;
    if (u < 0) u += 1;
    var r = 3 + easeOutCubic(u) * maxR;
    var alpha = (1 - u) * (o.opacity !== undefined ? Number(o.opacity) : 0.78);
    layer.appendChild(
      svgEl('circle', {
        cx: cx.toFixed(1),
        cy: cy.toFixed(1),
        r: r.toFixed(1),
        fill: 'none',
        stroke: color,
        'stroke-width': (2.2 * (1 - u * 0.5)).toFixed(2),
        opacity: alpha.toFixed(2),
      }),
    );
    var corePulse = 2.6 + Math.sin(clockSec * 7 + (Number(o.phaseOffset) || 0)) * 0.9;
    layer.appendChild(
      svgEl('circle', {
        cx: cx.toFixed(1),
        cy: cy.toFixed(1),
        r: corePulse.toFixed(2),
        fill: color,
        opacity: '0.92',
      }),
    );
  }

  function renderRadarPulse(layer, cx, cy, rMin, rMax, clockSec, color, count) {
    if (!layer) return;
    var n = Math.max(1, Number(count) || 2);
    for (var i = 0; i < n; i++) {
      var u = (clockSec * 0.34 + i / n) % 1;
      var r = rMin + easeOutCubic(u) * (rMax - rMin);
      var alpha = (1 - u) * 0.45;
      layer.appendChild(
        svgEl('circle', {
          cx: cx.toFixed(1),
          cy: cy.toFixed(1),
          r: r.toFixed(1),
          fill: 'none',
          stroke: color,
          'stroke-width': (1.8 * (1 - u * 0.4)).toFixed(2),
          opacity: alpha.toFixed(2),
        }),
      );
    }
  }

  function isHeadlessCapture() {
    if (typeof window === 'undefined') return true;
    return Boolean(window.__STUDIO_MP4_CAPTURE__);
  }

  function createRafLoop(onTick) {
    var rafId = null;
    var lastTs = 0;
    var clockSec = 0;
    var stopped = false;

    function start() {
      if (stopped || isHeadlessCapture() || typeof requestAnimationFrame === 'undefined') return;
      if (rafId !== null) return;
      var step = function (ts) {
        if (stopped) return;
        var dt = lastTs ? Math.min(0.05, Math.max(0.006, (ts - lastTs) / 1000)) : 0.016;
        lastTs = ts;
        clockSec += dt;
        try {
          onTick(dt, clockSec);
        } catch (_) {}
        rafId = requestAnimationFrame(step);
      };
      rafId = requestAnimationFrame(step);
    }

    function stop() {
      stopped = true;
      if (rafId !== null && typeof cancelAnimationFrame !== 'undefined') {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    start();
    return {
      stop: stop,
      getClock: function () {
        return clockSec;
      },
    };
  }

  function emitMeta(ctrl) {
    if (typeof window === 'undefined' || !ctrl || typeof ctrl.getMeta !== 'function') return;
    try {
      var meta = ctrl.getMeta() || {};
      var params = {};
      if (Array.isArray(meta.controls)) {
        meta.controls.forEach(function (c) {
          if (c && c.id) params[c.id] = c.value;
        });
      }
      var activeVariant = meta.activeVariant || (Array.isArray(meta.variants) && meta.variants[0] ? meta.variants[0].name : undefined);
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(
          {
            type: 'sim:meta',
            variants: meta.variants || [],
            activeVariant: activeVariant,
            controls: meta.controls || [],
            params: params,
          },
          '*',
        );
      }
    } catch (_) {}
  }

  /**
   * Renders a non-occluding architectural callout pill at (tx, ty) with a crisp 2-segment leader
   * line pointing cleanly to anchor point (ax, ay) — never covers dimension lines or active strokes!
   */
  function drawCalloutLeader(parent, opts) {
    if (!parent || !opts) return null;
    var ax = Number(opts.ax) || 0;
    var ay = Number(opts.ay) || 0;
    var tx = opts.tx !== undefined ? Number(opts.tx) : ax + 56;
    var ty = opts.ty !== undefined ? Number(opts.ty) : ay - 26;
    var text = String(opts.text || opts.label || '').trim();
    var col = opts.color || '#059669';
    var isDark = Boolean(opts.isDark);
    var fontSize = Number(opts.fontSize) || 8.8;
    var tw = Math.max(54, text.length * (fontSize * 0.6) + 16);
    var th = Math.max(16, fontSize + 8);
    var g = svgEl('g', { 'data-sim-callout': '1' });

    function buildLeaderPath(x0, y0, cx, cy, w, h) {
      var ex = cx;
      var ey = cy;
      if (Math.abs(cx - x0) > w * 0.45) {
        ex = cx > x0 ? cx - w / 2 : cx + w / 2;
      } else {
        ey = cy > y0 ? cy - h / 2 : cy + h / 2;
      }
      if (Math.abs(ex - x0) > 16 && Math.abs(ey - y0) > 8) {
        var kx = ex + (cx > x0 ? -10 : 10);
        return 'M ' + x0.toFixed(1) + ' ' + y0.toFixed(1) + ' L ' + kx.toFixed(1) + ' ' + ey.toFixed(1) + ' L ' + ex.toFixed(1) + ' ' + ey.toFixed(1);
      }
      return 'M ' + x0.toFixed(1) + ' ' + y0.toFixed(1) + ' L ' + ex.toFixed(1) + ' ' + ey.toFixed(1);
    }

    var leader = svgEl('path', {
      d: buildLeaderPath(ax, ay, tx, ty, tw, th),
      fill: 'none',
      stroke: col,
      'stroke-width': '1.2',
      'stroke-dasharray': opts.dashed === false ? '' : '2.5 2',
      opacity: '0.88',
    });
    var dot = svgEl('circle', {
      cx: ax.toFixed(1),
      cy: ay.toFixed(1),
      r: '2.5',
      fill: col,
      stroke: isDark ? '#0F172A' : '#FFFFFF',
      'stroke-width': '1.1',
    });
    var pillBg = opts.fill || (isDark ? '#0F172A' : '#FFFFFF');
    var pillInk = opts.textColor || (isDark ? '#F8FAFC' : col);
    var pillRect = svgEl('rect', {
      x: (tx - tw / 2).toFixed(1),
      y: (ty - th / 2).toFixed(1),
      width: tw.toFixed(1),
      height: th.toFixed(1),
      rx: (th / 2).toFixed(1),
      fill: pillBg,
      stroke: col,
      'stroke-width': '1.3',
    });
    var pillText = svgEl(
      'text',
      {
        x: tx.toFixed(1),
        y: (ty + fontSize * 0.34).toFixed(1),
        'text-anchor': 'middle',
        fill: pillInk,
        'font-size': String(fontSize),
        'font-weight': '800',
      },
      text,
    );
    g.appendChild(leader);
    g.appendChild(dot);
    g.appendChild(pillRect);
    g.appendChild(pillText);
    parent.appendChild(g);
    return {
      group: g,
      leader: leader,
      dot: dot,
      pillRect: pillRect,
      pillText: pillText,
      setText: function (nextText) {
        pillText.textContent = String(nextText || '');
      },
    };
  }

  /**
   * Renders an exact boundary-to-boundary CAD dimension between (x1, y1) and (x2, y2):
   * shaded ergonomic band + perpendicular witness ticks + anchor pins + offset leader callout
   * + optional 60fps bidirectional caliper particles!
   */
  function drawExactDim(parent, opts) {
    if (!parent || !opts) return null;
    var x1 = Number(opts.x1) || 0;
    var y1 = Number(opts.y1) || 0;
    var x2 = Number(opts.x2) || 0;
    var y2 = Number(opts.y2) || 0;
    var col = opts.color || '#059669';
    var isDark = Boolean(opts.isDark);
    var len = Math.hypot(x2 - x1, y2 - y1) || 1;
    var ux = (x2 - x1) / len;
    var uy = (y2 - y1) / len;
    var nx = -uy;
    var ny = ux;
    var mx = (x1 + x2) / 2;
    var my = (y1 + y2) / 2;
    var g = svgEl('g', { 'data-sim-exact-dim': '1' });

    if (opts.bandW && Number(opts.bandW) > 0) {
      var isHoriz = Math.abs(x2 - x1) >= Math.abs(y2 - y1);
      var bw = Number(opts.bandW);
      var bx = isHoriz ? Math.min(x1, x2) : x1 - bw / 2;
      var by = isHoriz ? y1 - bw / 2 : Math.min(y1, y2);
      var bwidth = isHoriz ? Math.abs(x2 - x1) : bw;
      var bheight = isHoriz ? bw : Math.abs(y2 - y1);
      g.appendChild(
        svgEl('path', {
          d: 'M ' + bx.toFixed(1) + ' ' + by.toFixed(1) + ' h ' + bwidth.toFixed(1) + ' v ' + bheight.toFixed(1) + ' h ' + (-bwidth).toFixed(1) + ' Z',
          fill: col,
          'fill-opacity': '0.09',
          stroke: col,
          'stroke-opacity': '0.24',
          'stroke-width': '0.8',
          'stroke-dasharray': '3 3',
        }),
      );
    }

    var tick = Number(opts.tickSize) || 7;
    g.appendChild(
      svgEl('line', {
        x1: (x1 - nx * tick).toFixed(1),
        y1: (y1 - ny * tick).toFixed(1),
        x2: (x1 + nx * tick).toFixed(1),
        y2: (y1 + ny * tick).toFixed(1),
        stroke: col,
        'stroke-width': '1.8',
        'stroke-linecap': 'round',
      }),
    );
    g.appendChild(
      svgEl('line', {
        x1: (x2 - nx * tick).toFixed(1),
        y1: (y2 - ny * tick).toFixed(1),
        x2: (x2 + nx * tick).toFixed(1),
        y2: (y2 + ny * tick).toFixed(1),
        stroke: col,
        'stroke-width': '1.8',
        'stroke-linecap': 'round',
      }),
    );
    var line = svgEl('line', {
      x1: x1.toFixed(1),
      y1: y1.toFixed(1),
      x2: x2.toFixed(1),
      y2: y2.toFixed(1),
      stroke: col,
      'stroke-width': '2',
      'stroke-dasharray': '4 3',
    });
    g.appendChild(line);
    g.appendChild(svgEl('circle', { cx: x1.toFixed(1), cy: y1.toFixed(1), r: '2.8', fill: '#FFFFFF', stroke: col, 'stroke-width': '1.8' }));
    g.appendChild(svgEl('circle', { cx: x2.toFixed(1), cy: y2.toFixed(1), r: '2.8', fill: '#FFFFFF', stroke: col, 'stroke-width': '1.8' }));

    if (opts.clockSec !== undefined) {
      var clk = Number(opts.clockSec) || 0;
      renderStreamParticles(g, [[mx, my], [x1, y1]], clk, { count: 2, speed: 0.5, radius: 2.3, color: col, trailSteps: 2, opacity: 0.9 });
      renderStreamParticles(g, [[mx, my], [x2, y2]], clk, { count: 2, speed: 0.5, radius: 2.3, color: col, trailSteps: 2, opacity: 0.9 });
    }

    var callout = null;
    if (opts.label) {
      var offX = opts.offsetX !== undefined ? Number(opts.offsetX) : nx * 42;
      var offY = opts.offsetY !== undefined ? Number(opts.offsetY) : ny * 34;
      if (Math.hypot(offX, offY) < 24) {
        offX = nx * 42;
        offY = ny * 34;
      }
      callout = drawCalloutLeader(g, {
        ax: mx,
        ay: my,
        tx: mx + offX,
        ty: my + offY,
        text: opts.label,
        color: col,
        isDark: isDark,
      });
    }
    parent.appendChild(g);
    return { group: g, line: line, callout: callout };
  }

  global.SimMotion = {
    version: '1.1.0',
    clamp01: clamp01,
    easeOutCubic: easeOutCubic,
    easeInOutCubic: easeInOutCubic,
    easeOutBack: easeOutBack,
    phaseWindow: phaseWindow,
    getPhaseStarts: getPhaseStarts,
    resolveActiveStep: resolveActiveStep,
    stepSpring: stepSpring,
    svgEl: svgEl,
    drawStroke: drawStroke,
    buildSineWavePath: buildSineWavePath,
    lerpColor: lerpColor,
    samplePolyline: samplePolyline,
    renderStreamParticles: renderStreamParticles,
    renderImpactSpark: renderImpactSpark,
    renderRadarPulse: renderRadarPulse,
    drawCalloutLeader: drawCalloutLeader,
    drawExactDim: drawExactDim,
    isHeadlessCapture: isHeadlessCapture,
    createRafLoop: createRafLoop,
    emitMeta: emitMeta,
  };
})(typeof window !== 'undefined' ? window : globalThis);
