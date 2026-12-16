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
        lx = Math.max(lblW / 2 + 8, Math.min(W - lblW / 2 - 8, lx));
        ly = Math.max(14, Math.min(H - 14, ly));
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

    function mountNodeIcon(group, spec, x, y) {
      var options = { x: x, y: y, size: iconSize, centered: true, localCoordinates: true, skipUnknown: true };
      function mount(name) {
        return name && ((global.TechIcons && global.TechIcons.mountSvg(group, name, options)) ||
          (global.DomainIcons && global.DomainIcons.mountSvg(group, name, options)));
      }
      return mount(spec.label) || mount(spec.icon);
    }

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
        mountNodeIcon(ng, sp, item.cx, item.cy);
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
        mountNodeIcon(ng, sp, item.cx, iconY);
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
  var erdObservers = new WeakMap();
  function erdDiagram(target, opts) {
    var host = elOf(target);
    var view = drawErdSchema(host, opts);
    if (!host || !view.svg) return view;
    var previous = erdObservers.get(host);
    if (previous) previous.disconnect();
    var progress = 0;
    function sizeKey() {
      return host.clientWidth + '/' + window.innerWidth + '/' + window.innerHeight;
    }
    var size = sizeKey();
    function reflow() {
      if (!host.contains(view.svg) || host.clientWidth === 0 || sizeKey() === size) return;
      size = sizeKey();
      view = drawErdSchema(host, opts);
      view.setProgress(progress);
    }
    if (typeof ResizeObserver !== 'undefined') {
      var observer = new ResizeObserver(reflow);
      observer.observe(host);
      erdObservers.set(host, observer);
    }
    function seek(p) {
      progress = p;
      reflow();
      view.setProgress(p);
    }
    return { get svg() { return view.svg; }, setProgress:seek, update:seek };
  }

  function drawErdSchema(target, opts) {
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
        if (m && !/rgba\([^)]*,\s*0\s*\)/.test(getComputedStyle(document.body).backgroundColor)) isDark = (0.299 * +m[1] + 0.587 * +m[2] + 0.114 * +m[3]) < 130;
      } catch (_) {}
    }

    opts = opts || {};
    var tables = opts.tables;
    var relations = opts.relations === undefined ? [] : opts.relations;
    function invalid(message) { throw new Error('FlowLayout.erdDiagram: ' + message); }
    if (!Array.isArray(tables) || !tables.length) invalid('Thiếu bảng từ học liệu.');
    if (!Array.isArray(relations)) invalid('Danh sách quan hệ không hợp lệ.');

    // Resolve supplied identities before replacing the scene. Use table headers
    // as anchors when the lesson specifies a relationship only between entities.
    var byId = new Map();
    var byName = new Map();
    var entities = tables.map(function (table) {
      if (!table || !(table.id || table.name)) invalid('Bảng thiếu tên hoặc mã.');
      var id = String(table.id || table.name);
      var name = String(table.name || id);
      if (byId.has(id)) invalid('Trùng mã bảng ' + id);
      var cols = table.cols === undefined ? [] : table.cols;
      if (!Array.isArray(cols)) invalid('Các cột của ' + name + ' không hợp lệ.');
      var fields = new Map();
      cols.forEach(function (col, i) {
        if (!col || !col.name || fields.has(String(col.name))) invalid('Cột thiếu tên hoặc trùng trong ' + name);
        fields.set(String(col.name), i);
      });
      var entity = { id: id, name: name, cols: cols, fields: fields };
      byId.set(id, entity);
      byName.set(name, byName.has(name) ? null : entity);
      return entity;
    });
    function endpoint(rel, side) {
      var id = String(rel[side]);
      var entity = byId.get(id) || byName.get(id);
      if (!entity) invalid('Không xác định được bảng ' + id);
      var column = rel[side + 'Column'];
      var index = -1;
      if (column != null) {
        index = entity.fields.get(String(column));
        if (index === undefined) invalid('Thiếu cột ' + entity.name + '.' + column);
      }
      return { entity: entity, index: index };
    }
    var links = relations.map(function (rel) {
      if (!rel || rel.from == null || rel.to == null) invalid('Quan hệ thiếu bảng nguồn hoặc bảng đích.');
      return { from: endpoint(rel, 'from'), to: endpoint(rel, 'to'),
        label: String(rel.label || ''), card: String(rel.card || '').trim() };
    });

    var ink = isDark ? '#f8fafc' : '#132237';
    var surface = isDark ? '#172439' : '#ffffff';
    var bg = isDark ? '#0d1829' : '#f4f8fb';
    var muted = isDark ? '#c6d6e8' : '#40546c';
    var border = isDark ? '#425774' : '#b6c9d7';
    var palette = isDark ? ['#5eead4','#93c5fd','#fdba74','#d8b4fe'] : ['#00695c','#2254a2','#944400','#70409b'];
    var ctx = document.createElement('canvas').getContext('2d');
    function measure(value, size, weight) {
      ctx.font = weight + ' ' + size + 'px system-ui, sans-serif';
      return Math.ceil(ctx.measureText(String(value)).width);
    }
    function keyText(col) {
      return Array.isArray(col.key) ? col.key.join('/') : String(col.key || '');
    }
    var keyW = 0, nameW = 0, typeW = 0, tableW = 162;
    entities.forEach(function (table) {
      tableW = Math.max(tableW, measure(table.name, 14, 700) + 28);
      table.cols.forEach(function (col) {
        keyW = Math.max(keyW, measure(keyText(col), 10, 700));
        nameW = Math.max(nameW, measure(col.name, 13, 500));
        typeW = Math.max(typeW, measure(col.type || '', 12, 500));
      });
    });
    tableW = Math.max(tableW, keyW + nameW + typeW + 44);
    var head = 28, row = 23, left = 12;
    var corridor = links.length ? 38 + 15 * links.length : 12;
    // The Studio may render a 1080px iframe scaled down to a 360px phone.
    // Compute the layout in presentation units, then scale the assembled SVG.
    var unitScale = Math.max(1, window.innerWidth / (isPortrait() ? 300 : 760));
    var available = (host.clientWidth || 640) / unitScale;
    var stackedTypes = tableW + corridor + left > available;
    if (stackedTypes) {
      row = 38;
      tableW = keyW + Math.max(nameW,typeW) + 26;
      entities.forEach(function (table) { tableW = Math.max(tableW, measure(table.name,14,700)+20); });
    }
    var diagramW = left + tableW + corridor;
    var split = links.length > 0 && available >= diagramW + 250;
    var width = Math.max(diagramW, available);
    var legendX = split ? diagramW + 8 : left;
    var svg = mk('svg', { role: 'img', 'data-erd-schema':'', 'aria-label': opts.title || 'Sơ đồ thực thể và quan hệ',
      style: 'display:block;font-family:system-ui,sans-serif;background:' + bg });
    function put(parent, tag, attrs, value) {
      var node = mk(tag, attrs, value);
      parent.appendChild(node);
      return node;
    }
    function label(parent, x, y, value, size, weight, color, extra) {
      return put(parent, 'text', Object.assign({ x: x, y: y, fill: color, 'font-size': size, 'font-weight': weight }, extra), value);
    }
    function wrap(value, max, size, weight) {
      var lines = [''];
      String(value).split(/\s+/).forEach(function (word) {
        var last = lines.length - 1;
        var line = lines[last] ? lines[last] + ' ' + word : word;
        if (lines[last] && measure(line, size, weight) > max) lines.push(word);
        else lines[last] = line;
      });
      return lines;
    }
    var y = 22;
    wrap(opts.title || 'Sơ đồ thực thể và quan hệ', width - 24, 16, 700).forEach(function (line) {
      label(svg, left, y, line, 16, 700, ink);
      width = Math.max(width, left * 2 + measure(line, 16, 700));
      y += 20;
    });
    var start = y + 4;
    var edgeLayer = put(svg, 'g', {});
    entities.forEach(function (table) {
      table.y = y;
      var h = head + row * table.cols.length;
      var g = put(svg, 'g', { 'data-erd-table': table.id });
      table.element = g;
      put(g, 'rect', { x:left, y:y, width:tableW, height:h, rx:5, fill:surface, stroke:border });
      table.element = g;
      put(g, 'rect', { x:left, y:y, width:tableW, height:head, rx:5, fill:isDark?'#244562':'#203d56' });
      label(g,left+9,y+19,table.name,14,700,'#ffffff');
      table.cols.forEach(function (col, i) {
        var cy = y + head + row * (i + 0.5);
        if (i) put(g,'line',{x1:left+7,x2:left+tableW-7,y1:cy-row/2,y2:cy-row/2,stroke:border,'stroke-width':0.5});
        var baseline = cy + 4 - (stackedTypes ? 6 : 0);
        if (keyText(col)) label(g,left+8,baseline,keyText(col),10,700,palette[0]);
        label(g,left+keyW+16,baseline,col.name,13,500,ink,{'data-erd-column':col.name});
        label(g,stackedTypes ? left+keyW+16 : left+tableW-8,stackedTypes ? baseline+15 : baseline,col.type || '',12,500,muted,{'text-anchor':stackedTypes?'start':'end'});
      });
      y += h + 16;
    });
    var legendY = split ? start + 4 : y + 7;
    function anchor(end) {
      return end.entity.y + (end.index === -1 ? head / 2 : head + row * (end.index + 0.5) - (stackedTypes ? 6 : 0));
    }
    function endpointLabel(end) {
      return end.entity.name + (end.index === -1 ? '' : '.' + end.entity.cols[end.index].name);
    }
    function marker(g, x, cy, code, color) {
      if (!/^(1|N|M|\*)$/i.test(code)) return;
      var mark = put(g,'g',{'data-erd-marker':code,stroke:color,'stroke-width':1.7});
      if (code === '1') put(mark,'line',{x1:x+7,x2:x+7,y1:cy-5,y2:cy+5});
      else [-5,5].forEach(function (dy) {
        put(mark,'line',{x1:x+11,x2:x,y1:cy,y2:cy+dy});
      });
    }
    links.forEach(function (rel, i) {
      var x = left + tableW, lane = x + 25 + 15 * i;
      var a = anchor(rel.from), b = anchor(rel.to);
      if (a === b) { a -= 4; b += 4; }
      var color = palette[i % palette.length];
      var g = put(edgeLayer,'g',{'data-erd-edge':i});
      var path = 'M ' + x + ' ' + a + ' H ' + lane + ' V ' + b + ' H ' + x;
      put(g,'path',{d:path,stroke:color,fill:'none','stroke-width':1.7});
      // Unknown or optional cardinalities remain visible verbatim in the key.
      var sides = rel.card.split(/\s*[:\-–]\s*/);
      if (sides.length === 2) {
        marker(g,x,a,sides[0],color);
        marker(g,x,b,sides[1],color);
      }
      var mid = (a+b)/2;
      put(g,'circle',{cx:lane,cy:mid,r:7.5,fill:color});
      label(g,lane,mid+3.3,i+1,9,700,bg,{'text-anchor':'middle'});
      label(svg,legendX,legendY,i+1,12,700,color);
      var lines = [endpointLabel(rel.from) + ' → ' + endpointLabel(rel.to)];
      if (rel.label) lines.push(rel.label);
      if (rel.card) lines.push(rel.card);
      lines.forEach(function (line) {
        wrap(line, width-legendX-34, 12, 500).forEach(function (part) {
          label(svg,legendX+20,legendY,part,12,500,ink,rel.card && line === rel.card ? {'data-erd-card':i} : {});
          width=Math.max(width,legendX+32+measure(part,12,500));
          legendY += 17;
        });
      });
      legendY += 9;
    });
    var height = Math.max(y, legendY) + 8;
    var frame = document.createElement('div');
    frame.setAttribute('data-vendor-viz','erd');
    frame.style.cssText = 'width:100%;min-width:0;max-width:100%;height:100%;overflow:auto!important;contain:layout paint;background:'+bg;
    // The slide shell can give its content an auto height in portrait. Cap the
    // scrolling viewport there so the entire stage is not scaled to the tall SVG.
    frame.style.setProperty('max-height', Math.round((window.innerHeight || 540)*0.7)+'px', 'important');
    svg.setAttribute('viewBox','0 0 '+width+' '+height);
    // Keep text legible in a phone viewport. Playback visits the entire schema;
    // scrolling also allows independent inspection while paused.
    var fit = Math.min(available/width, (host.clientHeight || height)/(height*unitScale));
    var scale = unitScale * Math.min(1, Math.max(0.86,fit));
    svg.style.setProperty('max-width','none','important');
    svg.style.setProperty('max-height','none','important');
    svg.style.setProperty('width',Math.ceil(width*scale)+'px','important');
    svg.style.setProperty('height',Math.ceil(height*scale)+'px','important');
    svg.setAttribute('width',Math.ceil(width*scale));
    svg.setAttribute('height',Math.ceil(height*scale));
    frame.appendChild(svg);
    host.replaceChildren(frame);
    function setProgressE(value) {
      var p = Math.max(0,Math.min(1,Number(value)||0));
      var active = Math.min(entities.length - 1, Math.floor(p * entities.length));
      entities.forEach(function (table, i) {
        table.element.firstElementChild.setAttribute('stroke', i === active ? palette[0] : border);
        table.element.firstElementChild.setAttribute('stroke-width', i === active ? 2 : 1);
      });
      frame.scrollTop = p * Math.max(0,frame.scrollHeight-frame.clientHeight);
    }
    setProgressE(0);
    return { svg:svg, setProgress:setProgressE, update:setProgressE };
  }

  global.FlowLayout = {
    connect: connect,
    animateSvgPackets: animateSvgPackets,
    archDiagram: archDiagram,
    erdDiagram: erdDiagram,
    isPortrait: isPortrait,
  };
})(typeof window !== 'undefined' ? window : globalThis);
