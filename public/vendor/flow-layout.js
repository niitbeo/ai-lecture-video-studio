/* AI Lecture Video Studio — Offline Responsive FlowLayout Connector Engine (16:9 <-> 9:16) */
(function (global) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';

  function elOf(selOrEl) {
    if (!selOrEl) return null;
    return typeof selOrEl === 'string' ? document.querySelector(selOrEl) : selOrEl;
  }

  function makeEl(tag, attrs) {
    var el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        el.setAttribute(k, String(attrs[k]));
      });
    }
    return el;
  }

  function computeCurve(a, b, baseRect) {
    var ax = a.left - baseRect.left + a.width / 2;
    var ay = a.top - baseRect.top + a.height / 2;
    var bx = b.left - baseRect.left + b.width / 2;
    var by = b.top - baseRect.top + b.height / 2;
    var dx = bx - ax;
    var dy = by - ay;

    var x1, y1, x2, y2, c1x, c1y, c2x, c2y;
    var horizontal = Math.abs(dx) >= Math.abs(dy) * 0.95;

    if (horizontal) {
      var rightwards = dx >= 0;
      x1 = rightwards ? a.right - baseRect.left : a.left - baseRect.left;
      y1 = ay;
      x2 = rightwards ? b.left - baseRect.left : b.right - baseRect.left;
      y2 = by;
      var bendX = Math.max(24, Math.abs(x2 - x1) * 0.45);
      c1x = rightwards ? x1 + bendX : x1 - bendX;
      c1y = y1;
      c2x = rightwards ? x2 - bendX : x2 + bendX;
      c2y = y2;
    } else {
      var downwards = dy >= 0;
      x1 = ax;
      y1 = downwards ? a.bottom - baseRect.top : a.top - baseRect.top;
      x2 = bx;
      y2 = downwards ? b.top - baseRect.top : b.bottom - baseRect.top;
      var bendY = Math.max(20, Math.abs(y2 - y1) * 0.45);
      c1x = x1;
      c1y = downwards ? y1 + bendY : y1 - bendY;
      c2x = x2;
      c2y = downwards ? y2 - bendY : y2 + bendY;
    }

    var d =
      'M ' + x1.toFixed(1) + ' ' + y1.toFixed(1) +
      ' C ' + c1x.toFixed(1) + ' ' + c1y.toFixed(1) +
      ', ' + c2x.toFixed(1) + ' ' + c2y.toFixed(1) +
      ', ' + x2.toFixed(1) + ' ' + y2.toFixed(1);

    return { d: d, x1: x1, y1: y1, x2: x2, y2: y2 };
  }

  /**
   * Connects HTML cards dynamically with animated glowing SVG Bezier arrows
   * that automatically re-route between 16:9 horizontal and 9:16 vertical layouts!
   */
  function connect(svgSel, pairs) {
    var svg = elOf(svgSel);
    if (!svg) {
      return { redraw: function () {}, setProgress: function () {} };
    }
    var list = Array.isArray(pairs) ? pairs : [];
    var items = [];
    var lastProgress = 1;

    function ensureOverlayStyle() {
      svg.style.position = 'absolute';
      svg.style.inset = '0';
      svg.style.width = '100%';
      svg.style.height = '100%';
      svg.style.pointerEvents = 'none';
      svg.style.overflow = 'visible';
    }

    function redraw() {
      ensureOverlayStyle();
      var baseRect = svg.getBoundingClientRect();
      if (baseRect.width < 10 || baseRect.height < 10) return;

      svg.setAttribute('viewBox', '0 0 ' + baseRect.width.toFixed(1) + ' ' + baseRect.height.toFixed(1));
      svg.innerHTML = '';
      items = [];

      var defs = makeEl('defs');
      svg.appendChild(defs);

      for (var i = 0; i < list.length; i++) {
        var spec = list[i];
        var fromEl = elOf(spec.from);
        var toEl = elOf(spec.to);
        if (!fromEl || !toEl) continue;

        var a = fromEl.getBoundingClientRect();
        var b = toEl.getBoundingClientRect();
        if (a.width < 2 || b.width < 2) continue;

        var color = spec.color || '#38BDF8';
        var markerId = 'fl_arr_' + i;
        var marker = makeEl('marker', {
          id: markerId,
          viewBox: '0 0 10 10',
          refX: '8',
          refY: '5',
          markerWidth: '6',
          markerHeight: '6',
          orient: 'auto-start-reverse',
        });
        marker.appendChild(makeEl('path', { d: 'M 0 1.5 L 8.5 5 L 0 8.5 z', fill: color }));
        defs.appendChild(marker);

        var curve = computeCurve(a, b, baseRect);
        var strokeW = Number(spec.width) || 2.6;
        // Soft outer glow rail for vivid ByteByteGo / Stripe Dev look
        var glowEl = makeEl('path', {
          d: curve.d,
          fill: 'none',
          stroke: color,
          'stroke-width': String((strokeW * 3.2).toFixed(1)),
          'stroke-linecap': 'round',
          opacity: '0.18',
        });
        svg.appendChild(glowEl);

        var pathEl = makeEl('path', {
          d: curve.d,
          fill: 'none',
          stroke: color,
          'stroke-width': String(strokeW),
          'stroke-linecap': 'round',
          'marker-end': 'url(#' + markerId + ')',
        });
        if (spec.dashed) {
          pathEl.setAttribute('stroke-dasharray', '8 6');
          pathEl.setAttribute('opacity', '0.92');
        }
        svg.appendChild(pathEl);

        var totalLen = 100;
        try {
          totalLen = Math.max(1, pathEl.getTotalLength());
        } catch (e) {}

        if (!spec.dashed) {
          pathEl.setAttribute('stroke-dasharray', String(totalLen));
          pathEl.setAttribute('stroke-dashoffset', String(totalLen));
        }

        // Luminous multi-packet data stream (outer glow halo + crisp white core)
        var packetCount = typeof spec.packets === 'number' ? Math.max(0, Math.min(5, spec.packets)) : 2;
        var packets = [];
        for (var k = 0; k < packetCount; k++) {
          var halo = makeEl('circle', { r: '6.8', fill: color, opacity: '0' });
          var core = makeEl('circle', { r: '3.2', fill: '#FFFFFF', stroke: color, 'stroke-width': '1.5', opacity: '0' });
          svg.appendChild(halo);
          svg.appendChild(core);
          packets.push({ halo: halo, core: core, phase: k / Math.max(1, packetCount) });
        }

        // Optional midpoint label pill or blocked (Circuit Breaker / Rate Limit) badge
        var midBadge = null;
        try {
          var mid = pathEl.getPointAtLength(totalLen * 0.5);
          if (spec.blocked) {
            var bgG = makeEl('g', { transform: 'translate(' + mid.x.toFixed(1) + ',' + mid.y.toFixed(1) + ')', opacity: '0' });
            bgG.appendChild(makeEl('circle', { r: '11', fill: '#DC2626', stroke: '#FEE2E2', 'stroke-width': '2' }));
            bgG.appendChild(makeEl('path', { d: 'M-4.5,-4.5 L4.5,4.5 M4.5,-4.5 L-4.5,4.5', stroke: '#FFFFFF', 'stroke-width': '2.4', 'stroke-linecap': 'round' }));
            svg.appendChild(bgG);
            midBadge = bgG;
          } else if (spec.label) {
            var lbl = String(spec.label);
            var pw = Math.max(46, lbl.length * 6.8 + 16);
            var lG = makeEl('g', { transform: 'translate(' + mid.x.toFixed(1) + ',' + (mid.y - 12).toFixed(1) + ')', opacity: '0' });
            lG.appendChild(makeEl('rect', {
              x: (-pw / 2).toFixed(1),
              y: '-10',
              width: pw.toFixed(1),
              height: '20',
              rx: '10',
              fill: '#0F172A',
              stroke: color,
              'stroke-width': '1.4',
            }));
            var tEl = makeEl('text', {
              x: '0',
              y: '3.5',
              'text-anchor': 'middle',
              fill: '#F8FAFC',
              'font-size': '10.5',
              'font-weight': '700',
              'font-family': 'system-ui, -apple-system, sans-serif',
            });
            tEl.textContent = lbl;
            lG.appendChild(tEl);
            svg.appendChild(lG);
            midBadge = lG;
          }
        } catch (e) {}

        items.push({
          spec: spec,
          glowEl: glowEl,
          pathEl: pathEl,
          packets: packets,
          midBadge: midBadge,
          totalLen: totalLen,
          dashed: Boolean(spec.dashed),
          blocked: Boolean(spec.blocked),
          cycles: typeof spec.cycles === 'number' ? spec.cycles : 2.2,
        });
      }
      applyProgress(lastProgress);
    }

    function applyProgress(p) {
      lastProgress = Math.max(0, Math.min(1, Number(p) || 0));
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        var start = typeof it.spec.start === 'number' ? it.spec.start : 0;
        var end = typeof it.spec.end === 'number' ? it.spec.end : 1;
        var local = end > start ? Math.max(0, Math.min(1, (lastProgress - start) / (end - start))) : lastProgress;
        var reveal = Math.min(1, local * 2.4);
        if (it.glowEl) {
          it.glowEl.setAttribute('opacity', String((0.18 * reveal).toFixed(3)));
        }
        if (it.dashed) {
          it.pathEl.setAttribute('opacity', String(Math.min(0.95, reveal)));
          it.pathEl.setAttribute('stroke-dashoffset', String((-lastProgress * 120).toFixed(1)));
        } else {
          it.pathEl.setAttribute('stroke-dashoffset', String((it.totalLen * (1 - reveal)).toFixed(1)));
        }
        if (it.midBadge) {
          it.midBadge.setAttribute('opacity', String(Math.min(1, Math.max(0, (local - 0.12) * 3.5)).toFixed(3)));
        }
        // Continuous glowing packet transmission along the curve (visible even in still frames!)
        for (var k = 0; k < it.packets.length; k++) {
          var pk = it.packets[k];
          if (reveal < 0.15) {
            pk.halo.setAttribute('opacity', '0');
            pk.core.setAttribute('opacity', '0');
            continue;
          }
          var rawPos = (lastProgress * it.cycles + pk.phase) % 1;
          var pos = it.blocked ? rawPos * 0.44 : rawPos;
          var edgeFade = it.blocked
            ? Math.min(1, pos * 6) * Math.min(1, (0.45 - pos) * 8)
            : Math.min(1, pos * 7) * Math.min(1, (1 - pos) * 7);
          var op = Math.max(0, Math.min(1, edgeFade * reveal));
          try {
            var pt = it.pathEl.getPointAtLength(it.totalLen * pos);
            pk.halo.setAttribute('cx', pt.x.toFixed(1));
            pk.halo.setAttribute('cy', pt.y.toFixed(1));
            pk.halo.setAttribute('opacity', String((op * 0.34).toFixed(3)));
            pk.core.setAttribute('cx', pt.x.toFixed(1));
            pk.core.setAttribute('cy', pt.y.toFixed(1));
            pk.core.setAttribute('opacity', String(op.toFixed(3)));
          } catch (e) {}
        }
      }
    }

    var resizeTimer = null;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(redraw, 50);
    });
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () {
        setTimeout(redraw, 30);
        setTimeout(redraw, 160);
      });
    } else {
      setTimeout(redraw, 20);
      setTimeout(redraw, 140);
    }

    return {
      redraw: redraw,
      setProgress: applyProgress,
    };
  }

  /**
   * Animates luminous glowing data packets along existing SVG <path> elements deterministically from progress (0..1).
   * Usage: const packets = FlowLayout.animateSvgPackets("#arch-svg", [{ path: "#p1", color: "#38BDF8", count: 3 }]);
   *        window.__seek = (p) => { tl.progress(p); packets.setProgress(p); };
   */
  function animateSvgPackets(svgSel, specs) {
    var svg = elOf(svgSel);
    if (!svg || !Array.isArray(specs)) {
      return { setProgress: function () {} };
    }
    var layer = makeEl('g', { 'class': 'fl-packet-layer', 'pointer-events': 'none' });
    svg.appendChild(layer);
    var streams = [];

    for (var i = 0; i < specs.length; i++) {
      var sp = specs[i] || {};
      var pathEl = typeof sp.path === 'string' ? (svg.querySelector(sp.path) || document.querySelector(sp.path)) : sp.path;
      if (!pathEl || typeof pathEl.getTotalLength !== 'function') continue;
      var color = sp.color || '#38BDF8';
      var count = typeof sp.count === 'number' ? Math.max(1, Math.min(5, sp.count)) : 2;
      var cycles = typeof sp.cycles === 'number' ? sp.cycles : 2.2;
      var blocked = Boolean(sp.blocked);
      var startAt = typeof sp.start === 'number' ? sp.start : 0;
      var totalLen = 100;
      try {
        totalLen = Math.max(1, pathEl.getTotalLength());
      } catch (e) {}

      var dots = [];
      for (var k = 0; k < count; k++) {
        var halo = makeEl('circle', { r: String(sp.haloRadius || 7.5), fill: color, opacity: '0' });
        var core = makeEl('circle', {
          r: String(sp.radius || 3.4),
          fill: '#FFFFFF',
          stroke: color,
          'stroke-width': '1.6',
          opacity: '0',
        });
        layer.appendChild(halo);
        layer.appendChild(core);
        dots.push({ halo: halo, core: core, phase: k / count });
      }
      streams.push({
        pathEl: pathEl,
        totalLen: totalLen,
        dots: dots,
        cycles: cycles,
        blocked: blocked,
        startAt: startAt,
        dashAnimate: sp.dashAnimate !== false,
      });
    }

    function setProgress(p) {
      var clamped = Math.max(0, Math.min(1, Number(p) || 0));
      for (var i = 0; i < streams.length; i++) {
        var st = streams[i];
        var active = clamped >= st.startAt;
        if (st.dashAnimate && st.pathEl.getAttribute('stroke-dasharray')) {
          st.pathEl.setAttribute('stroke-dashoffset', String((-clamped * 140).toFixed(1)));
        }
        var fadeIn = active ? Math.min(1, (clamped - st.startAt) * 5) : 0;
        for (var k = 0; k < st.dots.length; k++) {
          var d = st.dots[k];
          if (!active || fadeIn < 0.05) {
            d.halo.setAttribute('opacity', '0');
            d.core.setAttribute('opacity', '0');
            continue;
          }
          var raw = (clamped * st.cycles + d.phase) % 1;
          var pos = st.blocked ? raw * 0.44 : raw;
          var edge = st.blocked
            ? Math.min(1, pos * 6) * Math.min(1, (0.45 - pos) * 8)
            : Math.min(1, pos * 7) * Math.min(1, (1 - pos) * 7);
          var op = Math.max(0, Math.min(1, edge * fadeIn));
          try {
            var pt = st.pathEl.getPointAtLength(st.totalLen * pos);
            d.halo.setAttribute('cx', pt.x.toFixed(1));
            d.halo.setAttribute('cy', pt.y.toFixed(1));
            d.halo.setAttribute('opacity', String((op * 0.36).toFixed(3)));
            d.core.setAttribute('cx', pt.x.toFixed(1));
            d.core.setAttribute('cy', pt.y.toFixed(1));
            d.core.setAttribute('opacity', String(op.toFixed(3)));
          } catch (e) {}
        }
      }
    }

    return { setProgress: setProgress };
  }

  function isPortrait() {
    return (window.innerHeight || 540) > (window.innerWidth || 960) * 1.1;
  }

  function detectDarkBg() {
    try {
      var bg = getComputedStyle(document.body).backgroundColor || '';
      var m = bg.match(/\d+/g);
      if (m && m.length >= 3) {
        var lum = (0.299 * +m[0] + 0.587 * +m[1] + 0.114 * +m[2]) / 255;
        return lum < 0.5;
      }
    } catch (e) {}
    return true;
  }

  /**
   * Pin-Anchored System Architecture Diagram Engine (ByteByteGo / Stripe Dev style)
   * Guarantees mathematically centered TechIcons, exact node-edge-to-node-edge cubic Bezier wires,
   * zero floating/mid-air cables, zero missing labels, and 60fps deterministic packet streaming via setProgress(p).
   *
   * Usage:
   *   const arch = FlowLayout.archDiagram("#arch-box", {
   *     compact: false,
   *     shape: "card" | "circle",
   *     nodes: [{ id: "client", icon: "users", label: "Client", sublabel: "10k req/s", col: 0, row: 0, color: "#38BDF8" }],
   *     edges: [{ from: "client", to: "gw", color: "#38BDF8", packets: 3, label: "HTTPS", blocked: false }]
   *   });
   *   window.__seek = (p) => { tl.progress(p); arch.setProgress(p); };
   */
  function archDiagram(targetSel, opts) {
    var host = elOf(targetSel);
    if (!host) return { setProgress: function () {} };
    opts = opts || {};
    var nodesIn = Array.isArray(opts.nodes) ? opts.nodes : [];
    var edgesIn = Array.isArray(opts.edges) ? opts.edges : [];
    var dark = typeof opts.dark === 'boolean' ? opts.dark : detectDarkBg();
    var compact = Boolean(opts.compact);
    var shape = opts.shape === 'circle' ? 'circle' : 'card';

    var ink = dark ? '#F8FAFC' : '#0F172A';
    var muted = dark ? '#94A3B8' : '#475569';
    var cardBg = dark ? '#0F172A' : '#FFFFFF';
    var pillBg = dark ? '#0B1324' : '#F8FAFC';

    // Group nodes by column index (0..maxCol) and sort by row within each column
    var colMap = {};
    var colKeys = [];
    for (var i = 0; i < nodesIn.length; i++) {
      var n = nodesIn[i];
      var col = typeof n.col === 'number' ? n.col : i;
      if (!colMap[col]) {
        colMap[col] = [];
        colKeys.push(col);
      }
      colMap[col].push(n);
    }
    colKeys.sort(function (a, b) { return a - b; });
    var numCols = Math.max(1, colKeys.length);
    var maxRows = 1;
    for (var c = 0; c < colKeys.length; c++) {
      var list = colMap[colKeys[c]];
      list.sort(function (a, b) { return (a.row || 0) - (b.row || 0); });
      if (list.length > maxRows) maxRows = list.length;
    }

    var W = compact ? 440 : (numCols >= 4 ? 660 : 600);
    var H = compact ? (maxRows >= 2 ? 255 : 215) : (maxRows >= 3 ? 375 : (maxRows === 2 ? 340 : 275));
    var topPad = opts.title ? 44 : 22;
    var botPad = 24;
    var sidePad = compact ? 18 : 24;

    // Auto-compute generous card/circle sizes that comfortably hold Vietnamese labels + NEVER collide!
    var availW = W - sidePad * 2;
    var availH = H - topPad - botPad;
    var colPitch = numCols > 1 ? availW / numCols : availW;
    var cardW = shape === 'circle'
      ? Math.min(compact ? 78 : 94, Math.max(66, colPitch * 0.54))
      : Math.min(compact ? 116 : 150, Math.max(92, colPitch * 0.74));
    var cardH = shape === 'circle'
      ? cardW
      : Math.min(compact ? 88 : 100, Math.max(76, (availH / maxRows) * 0.74));
    var iconSize = Math.round(Math.min(cardW * 0.34, cardH * 0.42, compact ? 32 : 40));

    // Place every node at exact centered grid coordinates
    var nodeMap = {};
    for (var ci = 0; ci < colKeys.length; ci++) {
      var colList = colMap[colKeys[ci]];
      var cx = numCols === 1
        ? W / 2
        : sidePad + (cardW / 2) + (ci * (availW - cardW)) / (numCols - 1);
      var rCount = colList.length;
      for (var ri = 0; ri < rCount; ri++) {
        var nd = colList[ri];
        var cy = rCount === 1
          ? topPad + availH / 2
          : topPad + (cardH / 2) + (ri * (availH - cardH)) / (rCount - 1);
        nodeMap[nd.id] = {
          spec: nd,
          cx: cx,
          cy: cy,
          w: cardW,
          h: cardH,
          x: cx - cardW / 2,
          y: cy - cardH / 2,
          r: cardW / 2,
          colIdx: ci,
          rowIdx: ri,
          color: nd.color || (nd.status === 'error' ? '#F87171' : '#38BDF8'),
        };
      }
    }

    host.innerHTML = '';
    if (host.clientHeight < 120) {
      host.style.minHeight = compact ? '190px' : '250px';
    }
    var svg = makeEl('svg', {
      viewBox: '0 0 ' + W + ' ' + H,
      preserveAspectRatio: 'xMidYMid meet',
      style: 'width:100%;height:100%;display:block;overflow:visible;',
    });

    // Defs: sleek Figma/Stripe-style rounded arrowheads with base-anchored refX="3.0"
    // (path terminates cleanly inside the arrow body so stroke cap NEVER pokes past the tip!)
    var defs = makeEl('defs');
    var arrowIds = {};
    function ensureArrow(col) {
      if (arrowIds[col]) return arrowIds[col];
      var id = 'fl-arch-arr-' + Object.keys(arrowIds).length + '-' + Math.floor(Math.random() * 9999);
      var mk = makeEl('marker', {
        id: id, viewBox: '0 0 12 12', refX: '3.2', refY: '6',
        markerWidth: '11', markerHeight: '11',
        markerUnits: 'userSpaceOnUse',
        orient: 'auto',
      });
      mk.appendChild(makeEl('path', {
        d: 'M 2.2 2.2 L 9.8 6 L 2.2 9.8 Q 3.8 6 2.2 2.2 Z',
        fill: col,
        stroke: col,
        'stroke-width': '1.2',
        'stroke-linejoin': 'round',
      }));
      defs.appendChild(mk);
      arrowIds[col] = id;
      return id;
    }
    svg.appendChild(defs);

    if (opts.title) {
      var ttl = makeEl('text', {
        x: String(W / 2), y: '22', 'text-anchor': 'middle', fill: ink,
        'font-size': compact ? '12.5' : '14', 'font-weight': '800',
        'font-family': '"Be Vietnam Pro", system-ui, sans-serif',
      });
      ttl.textContent = opts.title;
      svg.appendChild(ttl);
    }

    var edgeLayer = makeEl('g', { 'class': 'fl-arch-edges' });
    var packetLayer = makeEl('g', { 'class': 'fl-arch-packets', 'pointer-events': 'none' });
    var nodeLayer = makeEl('g', { 'class': 'fl-arch-nodes' });
    var labelLayer = makeEl('g', { 'class': 'fl-arch-edge-labels' });
    svg.appendChild(edgeLayer);
    svg.appendChild(packetLayer);
    svg.appendChild(nodeLayer);
    svg.appendChild(labelLayer);

    // Build exact node-perimeter-to-node-perimeter edges
    var packetSpecs = [];
    for (var ei = 0; ei < edgesIn.length; ei++) {
      var e = edgesIn[ei] || {};
      var a = nodeMap[e.from];
      var b = nodeMap[e.to];
      if (!a || !b) continue;

      var eCol = e.color || (e.blocked ? '#F87171' : '#38BDF8');
      var blocked = Boolean(e.blocked);
      var x1, y1, x2, y2, dStr, mx, my;
      var pad = 4;
      var arrowBack = blocked ? 0 : 7.5; // base-anchored marker extends ~7px forward to kiss the node border cleanly!

      if (b.cx > a.cx + 12) {
        x1 = shape === 'circle' ? a.cx + a.r + pad : a.x + a.w + pad;
        y1 = a.cy;
        x2 = (shape === 'circle' ? b.cx - b.r - pad : b.x - pad) - arrowBack;
        y2 = b.cy;
        var spanX = Math.max(8, x2 - x1);
        var dy = Math.abs(y2 - y1);
        if (dy < 3) {
          dStr = 'M ' + x1.toFixed(1) + ' ' + y1.toFixed(1) + ' L ' + x2.toFixed(1) + ' ' + y2.toFixed(1);
        } else {
          // Straight horizontal start & landing stubs so the dashed line ALWAYS enters the dead center of the arrowhead at 0°!
          var stub = Math.min(11, spanX * 0.24);
          var sx = x1 + stub;
          var ex = x2 - stub;
          var midX = (sx + ex) / 2;
          dStr = 'M ' + x1.toFixed(1) + ' ' + y1.toFixed(1) +
                 ' L ' + sx.toFixed(1) + ' ' + y1.toFixed(1) +
                 ' C ' + midX.toFixed(1) + ' ' + y1.toFixed(1) + ', ' +
                 midX.toFixed(1) + ' ' + y2.toFixed(1) + ', ' +
                 ex.toFixed(1) + ' ' + y2.toFixed(1) +
                 ' L ' + x2.toFixed(1) + ' ' + y2.toFixed(1);
        }
        mx = (x1 + x2 + arrowBack) / 2;
        my = (y1 + y2) / 2;
      } else if (b.cx < a.cx - 12) {
        x1 = shape === 'circle' ? a.cx - a.r - pad : a.x - pad;
        y1 = a.cy;
        x2 = (shape === 'circle' ? b.cx + b.r + pad : b.x + b.w + pad) + arrowBack;
        y2 = b.cy;
        var spanX2 = Math.max(8, x1 - x2);
        var dy2 = Math.abs(y2 - y1);
        if (dy2 < 3) {
          dStr = 'M ' + x1.toFixed(1) + ' ' + y1.toFixed(1) + ' L ' + x2.toFixed(1) + ' ' + y2.toFixed(1);
        } else {
          var stub2 = Math.min(11, spanX2 * 0.24);
          var sx2 = x1 - stub2;
          var ex2 = x2 + stub2;
          var midX2 = (sx2 + ex2) / 2;
          dStr = 'M ' + x1.toFixed(1) + ' ' + y1.toFixed(1) +
                 ' L ' + sx2.toFixed(1) + ' ' + y1.toFixed(1) +
                 ' C ' + midX2.toFixed(1) + ' ' + y1.toFixed(1) + ', ' +
                 midX2.toFixed(1) + ' ' + y2.toFixed(1) + ', ' +
                 ex2.toFixed(1) + ' ' + y2.toFixed(1) +
                 ' L ' + x2.toFixed(1) + ' ' + y2.toFixed(1);
        }
        mx = (x1 + x2 - arrowBack) / 2;
        my = (y1 + y2) / 2;
      } else {
        var goingDown = b.cy >= a.cy;
        x1 = a.cx;
        y1 = goingDown ? (a.y + a.h + pad) : (a.y - pad);
        x2 = b.cx;
        y2 = goingDown ? (b.y - pad - arrowBack) : (b.y + b.h + pad + arrowBack);
        dStr = 'M ' + x1.toFixed(1) + ' ' + y1.toFixed(1) + ' L ' + x2.toFixed(1) + ' ' + y2.toFixed(1);
        mx = (x1 + x2) / 2;
        my = (y1 + y2 + (goingDown ? arrowBack : -arrowBack)) / 2;
      }

      var pid = 'fl-arch-p-' + ei + '-' + Math.floor(Math.random() * 99999);
      var pathAttrs = {
        id: pid,
        d: dStr,
        fill: 'none',
        stroke: eCol,
        'stroke-width': compact ? '2.2' : '2.6',
        'stroke-linecap': 'round',
        'stroke-opacity': blocked ? '0.68' : '0.82',
      };
      if (e.dashed !== false) {
        pathAttrs['stroke-dasharray'] = blocked ? '5 5' : '7 5';
      }
      if (!blocked) {
        pathAttrs['marker-end'] = 'url(#' + ensureArrow(eCol) + ')';
      }
      var pEl = makeEl('path', pathAttrs);
      edgeLayer.appendChild(pEl);

      // Anchor solder dots on source port
      edgeLayer.appendChild(makeEl('circle', { cx: x1.toFixed(1), cy: y1.toFixed(1), r: '2.8', fill: eCol }));

      if (blocked) {
        var bg = makeEl('g');
        bg.appendChild(makeEl('circle', {
          cx: mx.toFixed(1), cy: my.toFixed(1), r: compact ? '10' : '11.5',
          fill: '#DC2626', stroke: dark ? '#0F172A' : '#FFFFFF', 'stroke-width': '2',
        }));
        var ex = makeEl('text', {
          x: mx.toFixed(1), y: (my + 4).toFixed(1), 'text-anchor': 'middle',
          fill: '#FFFFFF', 'font-size': compact ? '11.5' : '13', 'font-weight': '900',
          'font-family': 'system-ui, sans-serif',
        });
        ex.textContent = '!';
        bg.appendChild(ex);
        labelLayer.appendChild(bg);
      } else if (e.label) {
        var lblW = Math.max(40, e.label.length * 6.5 + 14);
        var isVerticalEdge = Math.abs(b.cx - a.cx) <= 12;
        var lx = isVerticalEdge ? (mx + lblW / 2 + 12) : mx;
        var ly = isVerticalEdge ? my : Math.max(16, my - 13);
        // Clamp pill strictly inside SVG viewBox so top/right edge pills are NEVER clipped
        lx = Math.max(lblW / 2 + 8, Math.min(vbW - lblW / 2 - 8, lx));
        ly = Math.max(14, Math.min(vbH - 14, ly));
        labelLayer.appendChild(makeEl('rect', {
          x: (lx - lblW / 2).toFixed(1), y: (ly - 9).toFixed(1),
          width: lblW.toFixed(1), height: '18', rx: '9',
          fill: pillBg, stroke: eCol, 'stroke-width': '1.2', 'stroke-opacity': '0.8',
        }));
        var lt = makeEl('text', {
          x: lx.toFixed(1), y: (ly + 3.5).toFixed(1), 'text-anchor': 'middle',
          fill: eCol, 'font-size': '9.5', 'font-weight': '800',
          'font-family': '"Be Vietnam Pro", system-ui, sans-serif',
        });
        lt.textContent = e.label;
        labelLayer.appendChild(lt);
      }

      if (e.packets !== 0) {
        packetSpecs.push({
          path: pEl,
          color: eCol,
          count: typeof e.packets === 'number' ? e.packets : (blocked ? 2 : 2),
          cycles: typeof e.cycles === 'number' ? e.cycles : 2.2,
          blocked: blocked,
          radius: compact ? 3 : 3.5,
          haloRadius: compact ? 6.5 : 7.5,
        });
      }
    }

    // Draw every node card/circle with mathematically centered TechIcons + crisp bottom label (strictly fitted inside card!)
    var fitTargets = [];
    for (var ni = 0; ni < nodesIn.length; ni++) {
      var item = nodeMap[nodesIn[ni].id];
      if (!item) continue;
      var sp = item.spec;
      var ng = makeEl('g', { 'data-node-id': sp.id });

      if (shape === 'circle') {
        // Outer glow ring + crisp circle
        ng.appendChild(makeEl('circle', {
          cx: item.cx.toFixed(1), cy: item.cy.toFixed(1), r: (item.r + 4).toFixed(1),
          fill: item.color, 'fill-opacity': '0.12',
        }));
        ng.appendChild(makeEl('circle', {
          cx: item.cx.toFixed(1), cy: item.cy.toFixed(1), r: item.r.toFixed(1),
          fill: cardBg, stroke: item.color, 'stroke-width': '2.4',
        }));
        // Mount icon EXACTLY at circle center (cx, cy)!
        if (global.TechIcons && typeof global.TechIcons.mountSvg === 'function') {
          global.TechIcons.mountSvg(ng, sp.icon || 'server', {
            x: item.cx, y: item.cy, size: iconSize, centered: true,
          });
        }
        // Label cleanly BELOW circle (zero overlap!)
        var cLbl = makeEl('text', {
          x: item.cx.toFixed(1), y: (item.cy + item.r + 18).toFixed(1),
          'text-anchor': 'middle', fill: item.color,
          'font-size': compact ? '10.5' : '12', 'font-weight': '800',
          'font-family': '"Be Vietnam Pro", system-ui, sans-serif',
        });
        cLbl.textContent = sp.label || sp.id;
        ng.appendChild(cLbl);
        if (sp.sublabel) {
          var cSub = makeEl('text', {
            x: item.cx.toFixed(1), y: (item.cy + item.r + 32).toFixed(1),
            'text-anchor': 'middle', fill: muted,
            'font-size': '9.5', 'font-weight': '600',
            'font-family': 'ui-monospace, monospace',
          });
          cSub.textContent = sp.sublabel;
          ng.appendChild(cSub);
        }
      } else {
        // ByteByteGo / Stripe rounded architecture card
        ng.appendChild(makeEl('rect', {
          x: item.x.toFixed(1), y: item.y.toFixed(1),
          width: item.w.toFixed(1), height: item.h.toFixed(1), rx: '12',
          fill: cardBg, stroke: item.color,
          'stroke-width': sp.status === 'error' ? '2.4' : '1.9',
          'stroke-opacity': '0.92',
        }));
        var iconY = sp.sublabel ? (item.cy - 17) : (item.cy - 12);
        if (global.TechIcons && typeof global.TechIcons.mountSvg === 'function') {
          global.TechIcons.mountSvg(ng, sp.icon || 'server', {
            x: item.cx, y: iconY, size: iconSize, centered: true,
          });
        }
        var lblFs = compact ? 10.5 : 11.5;
        var nLbl = makeEl('text', {
          x: item.cx.toFixed(1),
          y: (item.y + item.h - (sp.sublabel ? 22 : 12)).toFixed(1),
          'text-anchor': 'middle', fill: ink,
          'font-size': String(lblFs), 'font-weight': '800',
          'font-family': '"Be Vietnam Pro", system-ui, sans-serif',
        });
        nLbl.textContent = sp.label || sp.id;
        ng.appendChild(nLbl);
        fitTargets.push({ el: nLbl, maxW: item.w - 10, baseFs: lblFs, minFs: 7.8 });

        if (sp.sublabel) {
          var subFs = 9;
          var nSub = makeEl('text', {
            x: item.cx.toFixed(1),
            y: (item.y + item.h - 8).toFixed(1),
            'text-anchor': 'middle',
            fill: sp.status === 'error' ? '#F87171' : item.color,
            'font-size': String(subFs), 'font-weight': '700',
            'font-family': 'ui-monospace, monospace',
          });
          nSub.textContent = sp.sublabel;
          ng.appendChild(nSub);
          fitTargets.push({ el: nSub, maxW: item.w - 10, baseFs: subFs, minFs: 7.2 });
        }
      }
      nodeLayer.appendChild(ng);
    }

    host.appendChild(svg);

    // Strictly fit every label & sublabel inside its card width (ZERO text ever crosses a card border!)
    for (var fi = 0; fi < fitTargets.length; fi++) {
      var ft = fitTargets[fi];
      try {
        var measured = typeof ft.el.getComputedTextLength === 'function' ? ft.el.getComputedTextLength() : 0;
        if (measured > ft.maxW && measured > 1) {
          var scaledFs = Math.max(ft.minFs, (ft.baseFs * ft.maxW) / measured);
          ft.el.setAttribute('font-size', scaledFs.toFixed(1));
          var after = ft.el.getComputedTextLength();
          if (after > ft.maxW) {
            ft.el.setAttribute('textLength', ft.maxW.toFixed(1));
            ft.el.setAttribute('lengthAdjust', 'spacingAndGlyphs');
          }
        }
      } catch (e) {}
    }

    // Wire deterministic glowing packets along the exact anchored edge paths!
    var pktCtrl = animateSvgPackets(svg, packetSpecs);
    pktCtrl.setProgress(0.75);

    return {
      svg: svg,
      setProgress: function (p) {
        pktCtrl.setProgress(p);
      },
      update: function (p) {
        pktCtrl.setProgress(p);
      },
    };
  }

  // ---- Database Entity-Relationship Diagram (ERD with PK/FK & Crow's Foot Cardinality) ----
  function erdDiagram(target, opts) {
    var host = typeof target === 'string' ? document.querySelector(target) : target;
    if (!host) return { setProgress: function () {}, update: function () {} };
    var NS = 'http://www.w3.org/2000/svg';
    function mk(tag, attrs, txt) {
      var e = document.createElementNS(NS, tag);
      if (attrs) Object.keys(attrs).forEach(function (k) { e.setAttribute(k, String(attrs[k])); });
      if (txt !== undefined && txt !== null) e.textContent = String(txt);
      return e;
    }
    var isDark = false;
    if (opts && typeof opts.isDark === 'boolean') isDark = opts.isDark;
    else {
      try {
        var m = (getComputedStyle(document.body).backgroundColor || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
        if (m) isDark = (0.299 * +m[1] + 0.587 * +m[2] + 0.114 * +m[3]) < 130;
      } catch (_) {}
    }

    var title = (opts && opts.title) || 'Sơ đồ Thực thể Quan hệ (ERD · Crow\'s Foot)';
    var tables = (opts && Array.isArray(opts.tables) && opts.tables.length)
      ? opts.tables.slice(0, 4)
      : [
          { id: 'users', name: 'USERS', cols: [{ name: 'user_id', type: 'UUID', key: 'PK' }, { name: 'email', type: 'VARCHAR' }, { name: 'full_name', type: 'VARCHAR' }] },
          { id: 'orders', name: 'ORDERS', cols: [{ name: 'order_id', type: 'UUID', key: 'PK' }, { name: 'user_id', type: 'UUID', key: 'FK' }, { name: 'total_vnd', type: 'DECIMAL' }, { name: 'created_at', type: 'TIMESTAMP' }] },
          { id: 'items', name: 'ORDER_ITEMS', cols: [{ name: 'item_id', type: 'UUID', key: 'PK' }, { name: 'order_id', type: 'UUID', key: 'FK' }, { name: 'qty', type: 'INT' }] },
        ];
    var relations = (opts && Array.isArray(opts.relations))
      ? opts.relations
      : [
          { from: 'users', to: 'orders', card: '1:N', label: 'đặt' },
          { from: 'orders', to: 'items', card: '1:N', label: 'gồm' },
        ];

    var bg = isDark ? '#0B1324' : '#FFFFFF';
    var cardBg = isDark ? '#111C33' : '#F8FAFC';
    var headBg = isDark ? '#1E3A5F' : '#0F172A';
    var border = isDark ? 'rgba(148,163,184,0.28)' : '#CBD5E1';
    var ink = isDark ? '#F8FAFC' : '#0F172A';
    var muted = isDark ? '#94A3B8' : '#64748B';

    // Spacious DataGrip / dbdiagram.io geometry so Crow's Foot forks & 1:N badges NEVER crowd or touch table walls!
    var n = tables.length;
    var isGrid2x2 = n >= 4;
    var vbW = isGrid2x2 ? 700 : n === 3 ? 820 : 650;
    var vbH = isGrid2x2 ? 372 : n === 3 ? 324 : 304;
    host.innerHTML = '';
    var svg = mk('svg', {
      viewBox: '0 0 ' + vbW + ' ' + vbH, width: '100%', height: '100%', preserveAspectRatio: 'xMidYMid meet',
      style: 'display:block;border-radius:12px;background:' + bg + ';border:1px solid ' + border + ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });

    svg.appendChild(mk('text', { x: 20, y: 24, fill: ink, 'font-size': '12.5', 'font-weight': '800' }, title));
    svg.appendChild(mk('text', { x: vbW - 20, y: 24, 'text-anchor': 'end', fill: '#0284C7', 'font-size': '10.6', 'font-weight': '800' }, 'PK: Khóa chính · FK: Khóa ngoại'));

    var padX = isGrid2x2 ? 26 : n === 3 ? 20 : 30;
    var gapX = isGrid2x2 ? 116 : n === 3 ? 114 : 134;
    var colsPerRow = isGrid2x2 ? 2 : Math.max(1, n);
    var tW = n === 1 ? 260 : Math.floor((vbW - padX * 2 - gapX * (colsPerRow - 1)) / colsPerRow);
    var boxMap = {};
    var tblEls = [];

    tables.forEach(function (tb, idx) {
      var colIdx = isGrid2x2 ? idx % 2 : idx;
      var rowIdx = isGrid2x2 ? Math.floor(idx / 2) : 0;
      var x = n === 1 ? Math.round((vbW - tW) / 2) : padX + colIdx * (tW + gapX);
      var maxCols = isGrid2x2 ? 3 : 5;
      var cols = (tb.cols || []).slice(0, maxCols);
      var rowH = isGrid2x2 ? 25 : 28;
      var headH = isGrid2x2 ? 26 : 30;
      var tH = headH + cols.length * rowH + 8;
      var y = isGrid2x2
        ? (rowIdx === 0 ? 44 : 204)
        : Math.round((vbH - tH) / 2) + 6;

      var pkRowY = null;
      var fkRows = [];
      var colRowYMap = {};
      cols.forEach(function (col, ci) {
        var cyRow = y + headH + ci * rowH + rowH * 0.5;
        var k = String(col.key || '').toUpperCase();
        var cName = String(col.name || '').toLowerCase();
        if (cName) colRowYMap[cName] = cyRow;
        if (k === 'PK' && pkRowY === null) pkRowY = cyRow;
        if (k === 'FK') fkRows.push({ name: cName, y: cyRow });
      });

      var info = {
        x: x, y: y, w: tW, h: tH, cy: y + tH / 2,
        pkName: '',
        pkY: pkRowY !== null ? pkRowY : y + headH + rowH * 0.5,
        fkRows: fkRows,
        colRowYMap: colRowYMap,
      };
      cols.forEach(function (col) {
        if (!info.pkName && String(col.key || '').toUpperCase() === 'PK') {
          info.pkName = String(col.name || '').toLowerCase();
        }
      });
      boxMap[String(tb.id || tb.name)] = info;
      if (tb.name) boxMap[String(tb.name)] = info;

      var g = mk('g', { opacity: '1' });
      g.appendChild(mk('rect', { x: x, y: y, width: tW, height: tH, rx: 9, fill: cardBg, stroke: border, 'stroke-width': '1.4' }));
      g.appendChild(mk('path', {
        d: 'M ' + (x + 9) + ' ' + y + ' H ' + (x + tW - 9) + ' Q ' + (x + tW) + ' ' + y + ' ' + (x + tW) + ' ' + (y + 9) + ' V ' + (y + headH) + ' H ' + x + ' V ' + (y + 9) + ' Q ' + x + ' ' + y + ' ' + (x + 9) + ' ' + y + ' Z',
        fill: headBg,
      }));
      g.appendChild(mk('text', { x: x + tW / 2, y: y + headH * 0.64, 'text-anchor': 'middle', fill: '#F8FAFC', 'font-size': '11.4', 'font-weight': '900', 'letter-spacing': '0.03em' }, String(tb.name || tb.id)));

      cols.forEach(function (col, ci) {
        var ry = y + headH + ci * rowH;
        if (ci > 0) g.appendChild(mk('line', { x1: x + 8, y1: ry, x2: x + tW - 8, y2: ry, stroke: border, 'stroke-width': '0.8' }));
        var key = String(col.key || '').toUpperCase();
        var nameX = x + 11;
        if (key === 'PK' || key === 'FK') {
          g.appendChild(mk('rect', { x: x + 9, y: ry + (rowH - 15) / 2, width: 24, height: 15, rx: 3.5, fill: key === 'PK' ? '#F59E0B' : '#0284C7' }));
          g.appendChild(mk('text', { x: x + 21, y: ry + rowH * 0.63, 'text-anchor': 'middle', fill: '#FFFFFF', 'font-size': '8.4', 'font-weight': '900' }, key));
          nameX = x + 38;
        }
        var rawType = String(col.type || '').trim();
        var dispType = rawType.length <= 10 ? rawType : rawType.replace(/\([^)]*\)/g, '').slice(0, 10);
        g.appendChild(mk('text', { x: nameX, y: ry + rowH * 0.64, fill: ink, 'font-size': '10.2', 'font-weight': key ? '800' : '600' }, String(col.name || '').slice(0, 14)));
        g.appendChild(mk('text', { x: x + tW - 9, y: ry + rowH * 0.64, 'text-anchor': 'end', fill: muted, 'font-size': '8.4', 'font-weight': '700' }, dispType));
      });

      svg.appendChild(g);
      tblEls.push({ el: g, idx: idx });
    });

    // Draw spacious PK -> FK Crow's Foot cardinality connectors (rendered behind or cleanly anchored to table walls)
    var relG = mk('g', { opacity: '1' });
    relations.forEach(function (rel, rIdx) {
      var a = boxMap[String(rel.from)];
      var b = boxMap[String(rel.to)];
      if (!a || !b || a === b) return;

      // Match exact PK row on parent -> FK row on child when available!
      var y1 = a.pkY || a.cy;
      var matchedFk = null;
      if (a.pkName && b.colRowYMap[a.pkName]) {
        matchedFk = b.colRowYMap[a.pkName];
      } else if (b.fkRows && b.fkRows.length > 0) {
        matchedFk = b.fkRows[Math.min(rIdx, b.fkRows.length - 1)].y;
      }
      var y2 = matchedFk !== null ? matchedFk : b.cy;

      var sameColumnStack = Math.abs(a.x - b.x) < 20;
      var card = String(rel.card || '1:N').toUpperCase();
      var cleanedLbl = rel.label ? String(rel.label).replace(/\s*\(\s*1\s*[-–:]\s*[nNmM1]\s*\)\s*$/i, '').trim() : '';
      var shortLbl = cleanedLbl && cleanedLbl.toUpperCase() !== card ? cleanedLbl.slice(0, 14) : '';

      if (sameColumnStack) {
        // Vertical corridor between top row & bottom row in 2x2 grid
        var vx = a.x + a.w * 0.5;
        var vy1 = a.y < b.y ? a.y + a.h : a.y;
        var vy2 = a.y < b.y ? b.y : b.y + b.h;
        var vdir = vy2 >= vy1 ? 1 : -1;
        relG.appendChild(mk('line', { x1: vx, y1: vy1, x2: vx, y2: vy2, stroke: '#2563EB', 'stroke-width': '2.1' }));
        relG.appendChild(mk('line', { x1: vx - 7, y1: vy1 + vdir * 9, x2: vx + 7, y2: vy1 + vdir * 9, stroke: '#2563EB', 'stroke-width': '2.1' }));
        if (card.indexOf('N') !== -1 || card.indexOf('M') !== -1) {
          relG.appendChild(mk('line', { x1: vx, y1: vy2 - vdir * 12, x2: vx - 8, y2: vy2 - vdir * 1, stroke: '#2563EB', 'stroke-width': '2.1' }));
          relG.appendChild(mk('line', { x1: vx, y1: vy2 - vdir * 12, x2: vx + 8, y2: vy2 - vdir * 1, stroke: '#2563EB', 'stroke-width': '2.1' }));
        }
        var vmy = (vy1 + vy2) / 2;
        relG.appendChild(mk('rect', { x: vx - 19, y: vmy - 8, width: 38, height: 16, rx: 8, fill: '#2563EB' }));
        relG.appendChild(mk('text', { x: vx, y: vmy + 3.2, 'text-anchor': 'middle', fill: '#FFFFFF', 'font-size': '8.8', 'font-weight': '800' }, card));
        return;
      }

      var dir = b.x >= a.x ? 1 : -1;
      var x1 = dir > 0 ? a.x + a.w : a.x;
      var x2 = dir > 0 ? b.x : b.x + b.w;
      var mx = (x1 + x2) / 2;
      var dy = y2 - y1;
      var pathD;
      if (Math.abs(dy) <= 4) {
        pathD = 'M ' + x1 + ' ' + y1.toFixed(1) + ' L ' + x2 + ' ' + y2.toFixed(1);
      } else {
        var r = Math.min(10, Math.abs(dy) * 0.45, Math.abs(x2 - x1) * 0.2);
        var sy = dy > 0 ? 1 : -1;
        pathD =
          'M ' + x1 + ' ' + y1.toFixed(1) +
          ' H ' + (mx - dir * r).toFixed(1) +
          ' Q ' + mx.toFixed(1) + ' ' + y1.toFixed(1) + ' ' + mx.toFixed(1) + ' ' + (y1 + sy * r).toFixed(1) +
          ' V ' + (y2 - sy * r).toFixed(1) +
          ' Q ' + mx.toFixed(1) + ' ' + y2.toFixed(1) + ' ' + (mx + dir * r).toFixed(1) + ' ' + y2.toFixed(1) +
          ' H ' + x2;
      }
      relG.appendChild(mk('path', { d: pathD, fill: 'none', stroke: '#2563EB', 'stroke-width': '2.1', 'stroke-linecap': 'round' }));

      // "1" tick bar cleanly spaced 10px from source table wall
      relG.appendChild(mk('line', { x1: x1 + dir * 10, y1: y1 - 7.5, x2: x1 + dir * 10, y2: y1 + 7.5, stroke: '#2563EB', 'stroke-width': '2.1' }));

      // Crow's Foot "N" 3-prong fork cleanly landing on destination FK row
      if (card.indexOf('N') !== -1 || card.indexOf('M') !== -1) {
        relG.appendChild(mk('line', { x1: x2 - dir * 13, y1: y2, x2: x2 - dir * 1, y2: y2 - 8.5, stroke: '#2563EB', 'stroke-width': '2.1', 'stroke-linecap': 'round' }));
        relG.appendChild(mk('line', { x1: x2 - dir * 13, y1: y2, x2: x2 - dir * 1, y2: y2 + 8.5, stroke: '#2563EB', 'stroke-width': '2.1', 'stroke-linecap': 'round' }));
      } else {
        relG.appendChild(mk('line', { x1: x2 - dir * 10, y1: y2 - 7.5, x2: x2 - dir * 10, y2: y2 + 7.5, stroke: '#2563EB', 'stroke-width': '2.1' }));
      }

      var my = (y1 + y2) / 2;
      var badgeY = Math.abs(dy) <= 14 ? my - 21 : my - 8;
      relG.appendChild(mk('rect', { x: mx - 20, y: badgeY, width: 40, height: 16.5, rx: 8, fill: '#2563EB', stroke: bg, 'stroke-width': '1.5' }));
      relG.appendChild(mk('text', { x: mx, y: badgeY + 11.4, 'text-anchor': 'middle', fill: '#FFFFFF', 'font-size': '8.8', 'font-weight': '800' }, card));
      if (shortLbl) {
        var lblY = Math.abs(dy) <= 14 ? my + 17 : Math.min(y1, y2) - 9;
        var lblW = Math.min(gapX - 18, Math.max(38, shortLbl.length * 5.8 + 10));
        relG.appendChild(mk('rect', { x: mx - lblW / 2, y: lblY - 10, width: lblW, height: 13.5, rx: 4, fill: bg, opacity: '0.94' }));
        relG.appendChild(mk('text', { x: mx, y: lblY, 'text-anchor': 'middle', fill: muted, 'font-size': '8.8', 'font-weight': '700' }, shortLbl));
      }
    });
    svg.appendChild(relG);

    svg.appendChild(mk('text', { x: 20, y: vbH - 12, fill: muted, 'font-size': '9.6', 'font-weight': '700' },
      'Crow\'s Foot: Vạch đứng = Một (1) · Ba nhánh chẽ = Nhiều (N) · Khóa ngoại FK tham chiếu PK'));
    host.appendChild(svg);

    function setProgressE(p) {
      var cl = Math.max(0, Math.min(1, Number(p) || 0));
      tblEls.forEach(function (t) {
        t.el.setAttribute('opacity', Math.max(0.25, Math.min(1, (cl + 0.18 - t.idx * 0.16) / 0.25)).toFixed(2));
      });
      relG.setAttribute('opacity', Math.max(0.2, Math.min(1, (cl - 0.35) / 0.28)).toFixed(2));
    }
    setProgressE(0.92);
    return { setProgress: setProgressE, update: setProgressE };
  }

  global.FlowLayout = {
    connect: connect,
    animateSvgPackets: animateSvgPackets,
    archDiagram: archDiagram,
    erdDiagram: erdDiagram,
    isPortrait: isPortrait,
  };
})(typeof window !== 'undefined' ? window : globalThis);
