/**
 * MetaphorViz v2.0 — OpenMAIC-Grade Deterministic Visual Storytelling, Simulation & Choreography Engine
 * Zero external dependencies · 100% offline · 60fps deterministic window.__seek(p) compatible.
 *
 * Eliminates LLM raw-SVG geometry bugs (floating arrows, clipped labels, stacked absolute text,
 * broken pivot transforms, empty dead voids) by providing mathematically verified Kurzgesagt/Vox/OpenMAIC
 * visual components:
 *   1. MetaphorViz.flowGraph(target, opts)       — OpenMAIC 2-layer <g> + exact box-edge port arrows (horizontal/cycle/grid/branch)
 *   2. MetaphorViz.xrayDiff(target, opts)        — Two-tier non-overlapping X-Ray scanner / redline diff window
 *   3. MetaphorViz.documentErosion(target, opts) — Responsive multi-stage document compression & meaning-drift strip
 *   4. MetaphorViz.anchorDrift(target, opts)     — Physical Anchor Dock vs drifting untethered claims (reserved wire lanes)
 *   5. MetaphorViz.prismFilter(target, opts)     — Optical multi-gate filtration / compression prism with top ejection lane
 *   6. MetaphorViz.balanceScale(target, opts)    — Mathematically pivoted balance scale with always-horizontal hanging trays
 *   7. MetaphorViz.choreograph(root, cues)       — OpenMAIC-style Spotlight cutout & Laser pointer synced to setProgress(p)
 *   8. MetaphorViz.nestedLayers(target, opts)    — Animated expanding nested layers / subset cutaway (M0 ⊂ M1 ⊂ M2, OS/Security rings)
 *   9. MetaphorViz.gaugeMeter(target, opts)      — Qualitative/quantitative animated dial & pivoting needle (0-number safe!)
 *  10. MetaphorViz.splitArena(target, opts)      — Responsive Left ↔ Right contrasting stage with vector icons & sequential cues
 *  11. MetaphorViz.entityFlow(target, opts)      — Illustrated entity-to-entity value/signal flow with moving coins/packets & scope boundary
 */
(function (global) {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';

  function clamp01(v) {
    var n = Number(v);
    if (!Number.isFinite(n)) return 0;
    return n < 0 ? 0 : n > 1 ? 1 : n;
  }

  function easeOutCubic(t) {
    var x = clamp01(t);
    return 1 - Math.pow(1 - x, 3);
  }

  function resolveEl(target) {
    if (!target) return null;
    return typeof target === 'string' ? document.querySelector(target) : target;
  }

  function detectDark(explicit) {
    if (typeof explicit === 'boolean') return explicit;
    try {
      var cs = getComputedStyle(document.body);
      var bg = cs.backgroundColor || '';
      var m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/i);
      if (m && (m[4] === undefined || Number(m[4]) > 0.2)) {
        var lum = (0.299 * Number(m[1]) + 0.587 * Number(m[2]) + 0.114 * Number(m[3])) / 255;
        return lum < 0.48;
      }
      var fg = cs.color || '';
      var fm = fg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
      if (fm) {
        var fgLum = (0.299 * Number(fm[1]) + 0.587 * Number(fm[2]) + 0.114 * Number(fm[3])) / 255;
        return fgLum > 0.58;
      }
    } catch (_) {}
    return true;
  }

  function tokens(opts) {
    var dark = detectDark(opts && opts.dark);
    return {
      dark: dark,
      ink: dark ? '#F8FAFC' : '#0F172A',
      sub: dark ? '#CBD5E1' : '#334155',
      muted: dark ? '#94A3B8' : '#64748B',
      cardBg: dark ? '#0F1A2E' : '#FFFFFF',
      cardBgAlt: dark ? '#162238' : '#F8FAFC',
      border: dark ? 'rgba(148,163,184,0.28)' : '#CBD5E1',
      pillBg: dark ? '#0B1324' : '#F1F5F9',
      good: dark ? '#34D399' : '#047857',
      warn: dark ? '#FBBF24' : '#B45309',
      bad: dark ? '#F87171' : '#DC2626',
      accent: dark ? '#38BDF8' : '#0369A1',
      purple: dark ? '#A78BFA' : '#7C3AED',
      palette: dark
        ? ['#38BDF8', '#34D399', '#FBBF24', '#A78BFA', '#F87171', '#2DD4BF']
        : ['#0369A1', '#047857', '#B45309', '#7C3AED', '#DC2626', '#0F766E'],
    };
  }

  function resolveColor(c, tk, fallbackIdx) {
    var fallback = tk.palette[(fallbackIdx || 0) % tk.palette.length];
    if (!c) return fallback;
    var raw = String(c).trim();
    var s = raw.toLowerCase();
    var map = {
      blue: tk.accent,
      sky: tk.accent,
      cyan: tk.accent,
      azure: tk.accent,
      green: tk.good,
      emerald: tk.good,
      lime: tk.good,
      good: tk.good,
      teal: tk.dark ? '#2DD4BF' : '#0D9488',
      mint: tk.dark ? '#2DD4BF' : '#0D9488',
      amber: tk.warn,
      yellow: tk.warn,
      gold: tk.warn,
      ochre: tk.warn,
      orange: tk.dark ? '#FB923C' : '#EA580C',
      warn: tk.warn,
      red: tk.bad,
      rose: tk.bad,
      crimson: tk.bad,
      coral: tk.bad,
      pink: tk.dark ? '#F472B6' : '#DB2777',
      bad: tk.bad,
      purple: tk.purple,
      violet: tk.purple,
      indigo: tk.dark ? '#818CF8' : '#4338CA',
      navy: tk.dark ? '#60A5FA' : '#1E3A8A',
      slate: tk.dark ? '#94A3B8' : '#334155',
      steel: tk.dark ? '#94A3B8' : '#475569',
      gray: tk.dark ? '#94A3B8' : '#475569',
      grey: tk.dark ? '#94A3B8' : '#475569',
      zinc: tk.dark ? '#A1A1AA' : '#52525B',
      neutral: tk.dark ? '#A3A3A3' : '#525252',
      stone: tk.dark ? '#A8A29E' : '#57534E',
      charcoal: tk.dark ? '#CBD5E1' : '#1E293B',
      ink: tk.ink,
      dark: tk.ink,
      muted: tk.muted,
    };
    if (map[s]) return map[s];
    // Allow genuine CSS color literals (#hex, rgb/rgba, hsl/hsla, var(--...)); NEVER leak invalid words like "slate" to SVG stroke/fill!
    if (/^#[0-9a-f]{3,8}$/i.test(raw) || /^(?:rgba?|hsla?)\([^)]+\)$/i.test(raw) || /^var\(--[^)]+\)$/i.test(raw)) {
      return raw;
    }
    return fallback;
  }

  function svgEl(tag, attrs, text) {
    var el = document.createElementNS(NS, tag);
    if (attrs) {
      for (var k in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, k) && attrs[k] !== undefined && attrs[k] !== null) {
          el.setAttribute(k, String(attrs[k]));
        }
      }
    }
    if (text !== undefined && text !== null) el.textContent = String(text);
    return el;
  }

  function balanceTrimParens(s) {
    var out = String(s || '');
    while ((out.match(/\(/g) || []).length > (out.match(/\)/g) || []).length) {
      var idx = out.lastIndexOf('(');
      if (idx > 2) out = out.slice(0, idx).replace(/[\s,;:(–—-]+$/, '');
      else { out = out + ')'; break; }
    }
    return out;
  }

  function clipWords(str, maxChars) {
    var s = String(str || '').trim();
    var limit = Math.max(8, maxChars || 24);
    if (s.length <= limit) return s;
    var words = s.split(/\s+/);
    var out = '';
    for (var i = 0; i < words.length; i++) {
      var next = out ? out + ' ' + words[i] : words[i];
      if (next.length <= limit - 1 || !out) {
        out = next;
      } else {
        break;
      }
    }
    if (out.length >= s.length) return out;
    var safe = balanceTrimParens(out.replace(/[,;:(–—-]+$/, ''));
    return safe + '…';
  }

  function wrapLines(str, maxChars, maxLines) {
    var s = String(str || '').trim();
    if (!s) return [];
    var limit = Math.max(8, maxChars || 18);
    var cap = maxLines || 2;
    var words = s.split(/\s+/);
    var lines = [];
    var cur = '';
    for (var i = 0; i < words.length; i++) {
      var w = words[i];
      var next = cur ? cur + ' ' + w : w;
      if (next.length <= limit || !cur) {
        cur = next;
      } else {
        lines.push(cur);
        cur = w;
        if (lines.length >= cap - 1) {
          var rest = words.slice(i).join(' ');
          cur = clipWords(rest, limit + 2);
          break;
        }
      }
    }
    if (cur && lines.length < cap) lines.push(cur);
    return lines;
  }

  function ensureMarker(svg, color, id) {
    var defs = svg.querySelector('defs');
    if (!defs) {
      defs = svgEl('defs');
      svg.insertBefore(defs, svg.firstChild);
    }
    if (svg.querySelector('#' + id)) return id;
    var m = svgEl('marker', {
      id: id,
      viewBox: '0 0 10 10',
      refX: 8.5,
      refY: 5,
      markerWidth: 6.5,
      markerHeight: 6.5,
      orient: 'auto',
    });
    m.appendChild(svgEl('path', { d: 'M 0 1.2 L 9 5 L 0 8.8 z', fill: color }));
    defs.appendChild(m);
    return id;
  }

  function escHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /**
   * 1. OpenMAIC-Grade Auto-Layout Node-Edge FlowGraph
   * Uses 2-layer <g> (outer translate = static position, inner .mv-node-body = animations)
   * and exact box-edge port anchors so arrows NEVER float in mid-air or pierce text!
   */
  function flowGraph(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {} };
    opts = opts || {};
    var tk = tokens(opts);
    var nodes = Array.isArray(opts.nodes) && opts.nodes.length ? opts.nodes.slice(0, 6) : [];
    var edges = Array.isArray(opts.edges) ? opts.edges : [];
    var layout = opts.layout || (nodes.length === 4 && edges.length >= 4 ? 'cycle' : nodes.length <= 4 ? 'horizontal' : 'grid');

    var W = 860;
    var H = layout === 'horizontal' ? 280 : 350;
    host.innerHTML = '';

    var svg = svgEl('svg', {
      'data-vendor-viz': 'metaphor',
      viewBox: '0 0 ' + W + ' ' + H,
      style: 'width:100%;height:100%;display:block;overflow:visible;',
    });
    host.appendChild(svg);

    var topOffset = 18;
    if (opts.title) {
      svg.appendChild(
        svgEl(
          'text',
          {
            x: W / 2,
            y: 22,
            'text-anchor': 'middle',
            fill: tk.accent,
            'font-size': 12.5,
            'font-weight': 800,
            'letter-spacing': '0.06em',
            'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
          },
          String(opts.title).toUpperCase(),
        ),
      );
      topOffset = 42;
    }

    // Compute deterministic, collision-free node boxes
    var boxes = {};
    var n = nodes.length;
    var availH = H - topOffset - 20;

    if (layout === 'cycle' && n === 4) {
      var cw = 250;
      var ch = 96;
      var gapX = 150;
      var gapY = 74;
      var sx = (W - (cw * 2 + gapX)) / 2;
      var sy = topOffset + Math.max(8, (availH - (ch * 2 + gapY)) / 2);
      var coords = [
        [sx, sy],
        [sx + cw + gapX, sy],
        [sx + cw + gapX, sy + ch + gapY],
        [sx, sy + ch + gapY],
      ];
      for (var ci = 0; ci < 4; ci++) {
        boxes[nodes[ci].id || 'n' + ci] = {
          node: nodes[ci],
          x: coords[ci][0],
          y: coords[ci][1],
          w: cw,
          h: ch,
          idx: ci,
        };
      }
    } else if (layout === 'branch' && n >= 3) {
      var leftW = 230;
      var rightW = 290;
      var rCount = n - 1;
      var rh = Math.min(82, Math.floor((availH - (rCount - 1) * 18) / rCount));
      var totalRH = rCount * rh + (rCount - 1) * 18;
      var startRY = topOffset + (availH - totalRH) / 2;
      boxes[nodes[0].id || 'n0'] = {
        node: nodes[0],
        x: 56,
        y: topOffset + (availH - 104) / 2,
        w: leftW,
        h: 104,
        idx: 0,
      };
      for (var bi = 1; bi < n; bi++) {
        boxes[nodes[bi].id || 'n' + bi] = {
          node: nodes[bi],
          x: W - 56 - rightW,
          y: startRY + (bi - 1) * (rh + 18),
          w: rightW,
          h: rh,
          idx: bi,
        };
      }
    } else if (layout === 'grid' && n >= 4) {
      var cols = n <= 4 ? 2 : 3;
      var rows = Math.ceil(n / cols);
      var gx = cols === 2 ? 120 : 64;
      var gy = 66;
      var gw = Math.min(260, Math.floor((W - 80 - (cols - 1) * gx) / cols));
      var gh = Math.min(98, Math.floor((availH - (rows - 1) * gy) / rows));
      var ox = (W - (cols * gw + (cols - 1) * gx)) / 2;
      var oy = topOffset + Math.max(8, (availH - (rows * gh + (rows - 1) * gy)) / 2);
      for (var gi = 0; gi < n; gi++) {
        var r = Math.floor(gi / cols);
        var c = gi % cols;
        boxes[nodes[gi].id || 'n' + gi] = {
          node: nodes[gi],
          x: ox + c * (gw + gx),
          y: oy + r * (gh + gy),
          w: gw,
          h: gh,
          idx: gi,
        };
      }
    } else {
      // Horizontal pipeline — generous arrow gap & compact height so edge labels NEVER collide with node borders!
      var padX = 20;
      var gap = n === 2 ? 120 : n === 3 ? 92 : 62;
      var nw = Math.min(245, Math.floor((W - padX * 2 - (n - 1) * gap) / Math.max(1, n)));
      var nh = 114;
      var totalW = n * nw + (n - 1) * gap;
      var startX = (W - totalW) / 2;
      var startY = topOffset + (availH - nh) / 2 + 8;
      for (var hi = 0; hi < n; hi++) {
        boxes[nodes[hi].id || 'n' + hi] = {
          node: nodes[hi],
          x: startX + hi * (nw + gap),
          y: startY,
          w: nw,
          h: nh,
          idx: hi,
        };
      }
    }

    // Auto-generate sequential edges if none provided
    if (edges.length === 0 && n > 1) {
      for (var ei = 0; ei < n - 1; ei++) {
        edges.push({ from: nodes[ei].id || 'n' + ei, to: nodes[ei + 1].id || 'n' + (ei + 1) });
      }
    }

    // Exact box-edge anchor computation (OpenMAIC getEdgePoints upgraded with port selection)
    function computePortPath(a, b) {
      var pad = 8;
      var acx = a.x + a.w / 2;
      var acy = a.y + a.h / 2;
      var bcx = b.x + b.w / 2;
      var bcy = b.y + b.h / 2;
      var dx = bcx - acx;
      var dy = bcy - acy;
      var sx, sy, ex, ey, d;

      if (Math.abs(dx) >= Math.abs(dy) * 0.9) {
        // Horizontal port pair
        if (dx >= 0) {
          sx = a.x + a.w + pad;
          sy = acy;
          ex = b.x - pad;
          ey = bcy;
        } else {
          sx = a.x - pad;
          sy = acy;
          ex = b.x + b.w + pad;
          ey = bcy;
        }
        if (Math.abs(ey - sy) < 8) {
          d = 'M ' + sx.toFixed(1) + ' ' + sy.toFixed(1) + ' L ' + ex.toFixed(1) + ' ' + ey.toFixed(1);
        } else {
          var mx = (sx + ex) / 2;
          d =
            'M ' +
            sx.toFixed(1) +
            ' ' +
            sy.toFixed(1) +
            ' C ' +
            mx.toFixed(1) +
            ' ' +
            sy.toFixed(1) +
            ', ' +
            mx.toFixed(1) +
            ' ' +
            ey.toFixed(1) +
            ', ' +
            ex.toFixed(1) +
            ' ' +
            ey.toFixed(1);
        }
      } else {
        // Vertical port pair
        if (dy >= 0) {
          sx = acx;
          sy = a.y + a.h + pad;
          ex = bcx;
          ey = b.y - pad;
        } else {
          sx = acx;
          sy = a.y - pad;
          ex = bcx;
          ey = b.y + b.h + pad;
        }
        if (Math.abs(ex - sx) < 8) {
          d = 'M ' + sx.toFixed(1) + ' ' + sy.toFixed(1) + ' L ' + ex.toFixed(1) + ' ' + ey.toFixed(1);
        } else {
          var my = (sy + ey) / 2;
          d =
            'M ' +
            sx.toFixed(1) +
            ' ' +
            sy.toFixed(1) +
            ' C ' +
            sx.toFixed(1) +
            ' ' +
            my.toFixed(1) +
            ', ' +
            ex.toFixed(1) +
            ' ' +
            my.toFixed(1) +
            ', ' +
            ex.toFixed(1) +
            ' ' +
            ey.toFixed(1);
        }
      }
      var clearGap = Math.abs(dx) >= Math.abs(dy) * 0.9 ? Math.abs(ex - sx) : Math.abs(ey - sy);
      return {
        d: d,
        mx: (sx + ex) / 2,
        my: (sy + ey) / 2,
        isHoriz: Math.abs(dx) >= Math.abs(dy) * 0.9,
        clearGap: clearGap,
        topOfBoxes: Math.min(a.y, b.y),
      };
    }

    var edgeLayer = svgEl('g', { class: 'mv-edges' });
    var nodeLayer = svgEl('g', { class: 'mv-nodes' });
    var labelLayer = svgEl('g', { class: 'mv-edge-labels' });
    svg.appendChild(edgeLayer);
    svg.appendChild(nodeLayer);
    svg.appendChild(labelLayer);

    // Draw edges with labels on TOP layer — if a horizontal label is wider than the gap, float it cleanly ABOVE the node row!
    var renderedEdges = [];
    for (var k = 0; k < edges.length; k++) {
      var e = edges[k];
      var ba = boxes[e.from];
      var bb = boxes[e.to];
      if (!ba || !bb) continue;
      var col = resolveColor(e.color || e.tone || ba.node.color || ba.node.tone, tk, k);
      var mid = ensureMarker(svg, col, 'mv-arr-' + k + '-' + col.replace(/[^a-zA-Z0-9]/g, ''));
      var geom = computePortPath(ba, bb);

      var pEl = svgEl('path', {
        d: geom.d,
        fill: 'none',
        stroke: col,
        'stroke-width': 2.6,
        'stroke-linecap': 'round',
        'marker-end': 'url(#' + mid + ')',
      });
      if (e.dashed) pEl.setAttribute('stroke-dasharray', '6 5');
      edgeLayer.appendChild(pEl);

      var len = 140;
      try {
        len = Math.ceil(pEl.getTotalLength() + 4);
      } catch (_) {}
      if (!e.dashed) {
        pEl.setAttribute('stroke-dasharray', String(len));
        pEl.setAttribute('stroke-dashoffset', String(len));
        pEl.style.markerEnd = 'none';
      }
      pEl.style.opacity = '0';

      // Riding-tip arrowhead that leads the growing stroke smoothly (ZERO premature floating marker-end!)
      var tipPoly = !e.dashed
        ? svgEl('polygon', { points: '-9,-4.5 1,0 -9,4.5', fill: col, style: 'display:none;' })
        : null;
      if (tipPoly) edgeLayer.appendChild(tipPoly);

      var lblGroup = null;
      if (e.label) {
        lblGroup = svgEl('g', { style: 'opacity:0;' });
        var txtStr = clipWords(e.label, 18);
        var pillW = Math.max(48, txtStr.length * 6.4 + 16);
        var needsLiftAboveNodes = geom.isHoriz && pillW > geom.clearGap - 8;
        var labelY = needsLiftAboveNodes
          ? Math.max(20, geom.topOfBoxes - 22)
          : geom.isHoriz
            ? geom.my - 24
            : geom.my;
        if (needsLiftAboveNodes) {
          lblGroup.appendChild(
            svgEl('line', {
              x1: geom.mx.toFixed(1),
              y1: (labelY + 11).toFixed(1),
              x2: geom.mx.toFixed(1),
              y2: (geom.my - 4).toFixed(1),
              stroke: col,
              'stroke-width': 1.2,
              'stroke-dasharray': '3 3',
              'stroke-opacity': 0.65,
            }),
          );
        }
        lblGroup.appendChild(
          svgEl('rect', {
            x: (geom.mx - pillW / 2).toFixed(1),
            y: (labelY - 11).toFixed(1),
            width: pillW.toFixed(1),
            height: 22,
            rx: 11,
            fill: tk.pillBg,
            stroke: col,
            'stroke-width': 1.2,
          }),
        );
        lblGroup.appendChild(
          svgEl(
            'text',
            {
              x: geom.mx.toFixed(1),
              y: (labelY + 3.5).toFixed(1),
              'text-anchor': 'middle',
              fill: col,
              'font-size': 10.5,
              'font-weight': 700,
              'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
            },
            txtStr,
          ),
        );
        labelLayer.appendChild(lblGroup);
      }

      renderedEdges.push({
        path: pEl,
        tip: tipPoly,
        lbl: lblGroup,
        len: len,
        dashed: Boolean(e.dashed),
        idx: k,
      });
    }

    // Draw nodes using STRICT OpenMAIC 2-layer <g> separation!
    var renderedNodes = [];
    for (var ni = 0; ni < n; ni++) {
      var id = nodes[ni].id || 'n' + ni;
      var b = boxes[id];
      var colN = resolveColor(b.node.color || b.node.tone, tk, ni);

      // Outer <g>: POSITION ONLY (never scaled/rotated!)
      var outerG = svgEl('g', {
        id: 'node-' + id,
        transform: 'translate(' + b.x.toFixed(1) + ', ' + b.y.toFixed(1) + ')',
      });
      // Inner <g>: ALL animation/opacity/highlight
      var innerG = svgEl('g', { class: 'mv-node-body', style: 'opacity:0;' });

      innerG.appendChild(
        svgEl('rect', {
          x: 0,
          y: 0,
          width: b.w,
          height: b.h,
          rx: 12,
          fill: tk.cardBg,
          stroke: colN,
          'stroke-width': 2,
        }),
      );
      // Top color accent strip
      innerG.appendChild(
        svgEl('rect', {
          x: 10,
          y: 0,
          width: Math.max(28, b.w - 20),
          height: 3.5,
          rx: 2,
          fill: colN,
        }),
      );

      var maxTitleChars = Math.max(12, Math.floor((b.w - 28) / 7.8));
      var maxSubChars = Math.max(14, Math.floor((b.w - 28) / 6.6));
      var badgeTxt = b.node.badge ? clipWords(b.node.badge, 18) : '';
      var titleLines = wrapLines(b.node.label || b.node.title || b.node.name || b.node.heading || '', maxTitleChars, 2);
      var subLines = wrapLines(b.node.sub || b.node.sublabel || b.node.desc || b.node.note || b.node.detail || '', maxSubChars, 2);

      var curY = badgeTxt ? 24 : 30;
      if (badgeTxt) {
        var bw = Math.min(b.w - 24, Math.max(46, badgeTxt.length * 6.5 + 16));
        innerG.appendChild(
          svgEl('rect', {
            x: ((b.w - bw) / 2).toFixed(1),
            y: 10,
            width: bw.toFixed(1),
            height: 19,
            rx: 9.5,
            fill: colN,
            'fill-opacity': tk.dark ? 0.2 : 0.14,
          }),
        );
        innerG.appendChild(
          svgEl(
            'text',
            {
              x: (b.w / 2).toFixed(1),
              y: 23,
              'text-anchor': 'middle',
              fill: colN,
              'font-size': 10,
              'font-weight': 800,
              'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
            },
            badgeTxt,
          ),
        );
        curY = 46;
      }

      for (var tl = 0; tl < titleLines.length; tl++) {
        innerG.appendChild(
          svgEl(
            'text',
            {
              x: (b.w / 2).toFixed(1),
              y: (curY + tl * 17).toFixed(1),
              'text-anchor': 'middle',
              fill: tk.ink,
              'font-size': 13,
              'font-weight': 800,
              'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
            },
            titleLines[tl],
          ),
        );
      }

      var subStart = curY + titleLines.length * 17 + 4;
      for (var sl = 0; sl < subLines.length && subStart + sl * 14 <= b.h - 10; sl++) {
        innerG.appendChild(
          svgEl(
            'text',
            {
              x: (b.w / 2).toFixed(1),
              y: (subStart + sl * 14).toFixed(1),
              'text-anchor': 'middle',
              fill: tk.muted,
              'font-size': 11,
              'font-weight': 600,
              'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
            },
            subLines[sl],
          ),
        );
      }

      outerG.appendChild(innerG);
      nodeLayer.appendChild(outerG);
      renderedNodes.push({ inner: innerG, idx: ni });
    }

    function setProgress(p) {
      var clamped = clamp01(p);
      var totalSteps = Math.max(1, renderedNodes.length);
      for (var i = 0; i < renderedNodes.length; i++) {
        var st = (i / totalSteps) * 0.42;
        var loc = easeOutCubic((clamped - st) / 0.16);
        renderedNodes[i].inner.style.opacity = String(loc);
      }
      var edgeCount = Math.max(1, renderedEdges.length);
      for (var j = 0; j < renderedEdges.length; j++) {
        var ed = renderedEdges[j];
        var est = 0.12 + (j / edgeCount) * 0.42;
        var eloc = easeOutCubic((clamped - est) / 0.18);
        if (eloc <= 0.01) {
          ed.path.style.opacity = '0';
          if (!ed.dashed) {
            ed.path.setAttribute('stroke-dashoffset', String(ed.len));
            ed.path.style.markerEnd = 'none';
            if (ed.tip) ed.tip.style.display = 'none';
          }
          if (ed.lbl) ed.lbl.style.opacity = '0';
        } else {
          ed.path.style.opacity = ed.dashed ? String(eloc) : '1';
          if (!ed.dashed) {
            var drawn = ed.len * eloc;
            ed.path.setAttribute('stroke-dashoffset', String((ed.len - drawn).toFixed(1)));
            if (eloc >= 0.96) {
              ed.path.style.markerEnd = '';
              if (ed.tip) ed.tip.style.display = 'none';
            } else {
              ed.path.style.markerEnd = 'none';
              if (ed.tip && typeof ed.path.getPointAtLength === 'function') {
                try {
                  var totalL = ed.path.getTotalLength() || ed.len;
                  var curL = Math.max(1, Math.min(totalL, totalL * eloc));
                  var pt = ed.path.getPointAtLength(curL);
                  var pA = ed.path.getPointAtLength(Math.max(0, curL - 1.2));
                  var pB = ed.path.getPointAtLength(Math.min(totalL, curL + 1.2));
                  var ang = (Math.atan2(pB.y - pA.y, pB.x - pA.x) * 180) / Math.PI;
                  ed.tip.setAttribute('transform', 'translate(' + pt.x.toFixed(1) + ',' + pt.y.toFixed(1) + ') rotate(' + ang.toFixed(1) + ')');
                  ed.tip.style.display = '';
                } catch (_) {
                  ed.tip.style.display = 'none';
                }
              }
            }
          }
          if (ed.lbl) ed.lbl.style.opacity = String(clamp01((eloc - 0.35) / 0.45));
        }
      }
    }

    setProgress(0.85);
    return { setProgress: setProgress };
  }

  /**
   * 2. Two-Tier X-Ray Scanner / Live Redline Verification Window
   * Strictly separated CSS Flex tiers — ZERO stacked position:absolute text overlap!
   */
  function xrayDiff(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {} };
    opts = opts || {};
    var tk = tokens(opts);

    var topTokens = Array.isArray(opts.topTokens) ? opts.topTokens : [];
    var bottomTokens = Array.isArray(opts.bottomTokens) ? opts.bottomTokens : [];
    var fallbackTopStr = opts.topText || opts.before || opts.oldText || opts.badText || opts.draft || '';
    var fallbackBotStr = opts.bottomText || opts.after || opts.newText || opts.goodText || opts.standard || '';
    if (!topTokens.length && Array.isArray(fallbackTopStr)) topTokens = fallbackTopStr;
    else if (!topTokens.length && fallbackTopStr) topTokens = [{ text: String(fallbackTopStr), state: 'bad' }];
    if (!bottomTokens.length && Array.isArray(fallbackBotStr)) bottomTokens = fallbackBotStr;
    else if (!bottomTokens.length && fallbackBotStr) bottomTokens = [{ text: String(fallbackBotStr), state: 'good' }];

    var verdict = opts.verdict || null;
    var verdictCol = verdict ? resolveColor(verdict.tone || verdict.color || 'warn', tk, 2) : tk.accent;

    host.innerHTML = '';
    var win = document.createElement('div');
    win.style.cssText =
      'position:relative;width:100%;height:100%;display:flex;flex-direction:column;border-radius:14px;overflow:hidden;' +
      'background:' + tk.cardBg + ';border:1.5px solid ' + tk.border + ';font-family:Be Vietnam Pro,system-ui,sans-serif;';

    // Header bar (title + verdict badge in dedicated non-overlapping header slot!)
    var hdr = document.createElement('div');
    hdr.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 14px;' +
      'background:' + tk.cardBgAlt + ';border-bottom:1px solid ' + tk.border + ';flex-shrink:0;';

    var leftHdr = document.createElement('div');
    leftHdr.style.cssText = 'display:flex;align-items:center;gap:8px;min-width:0;';
    leftHdr.innerHTML =
      '<span style="display:inline-flex;gap:5px;"><i style="width:9px;height:9px;border-radius:99px;background:#EF4444;display:inline-block;"></i>' +
      '<i style="width:9px;height:9px;border-radius:99px;background:#F59E0B;display:inline-block;"></i>' +
      '<i style="width:9px;height:9px;border-radius:99px;background:#10B981;display:inline-block;"></i></span>' +
      '<span style="font-size:12px;font-weight:700;color:' + tk.sub + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' +
      escHtml(opts.windowTitle || 'BẢNG ĐỐI CHIẾU X-RAY · KIỂM CHỨNG NGUỒN') +
      '</span>';
    hdr.appendChild(leftHdr);

    var verdictBadgeEl = null;
    if (verdict && verdict.label) {
      verdictBadgeEl = document.createElement('span');
      verdictBadgeEl.style.cssText =
        'padding:4px 10px;border-radius:999px;font-size:11px;font-weight:800;white-space:nowrap;flex-shrink:0;opacity:0;' +
        'color:' + verdictCol + ';border:1px solid ' + verdictCol + ';background:' + (tk.dark ? 'rgba(15,23,42,0.75)' : '#FFFFFF') + ';';
      verdictBadgeEl.textContent = verdict.label;
      hdr.appendChild(verdictBadgeEl);
    }
    win.appendChild(hdr);

    // Body containing 2 strictly separated tiers + clean vertical laser scan beam
    var body = document.createElement('div');
    body.style.cssText =
      'position:relative;flex:1 1 auto;display:flex;flex-direction:column;justify-content:center;gap:12px;padding:14px 16px;overflow:hidden;';

    var tokenEls = [];
    function buildTier(label, badge, list, accentColor) {
      var tier = document.createElement('div');
      tier.style.cssText =
        'position:relative;z-index:1;padding:12px 14px;border-radius:10px;background:' +
        tk.cardBgAlt + ';border:1px solid ' + tk.border + ';border-left:4px solid ' + accentColor + ';';

      var rowHdr = document.createElement('div');
      rowHdr.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:7px;';
      rowHdr.innerHTML =
        '<span style="font-size:11px;font-weight:800;letter-spacing:0.04em;text-transform:uppercase;color:' + accentColor + ';">' +
        escHtml(label) + '</span>' +
        (badge
          ? '<span style="font-size:10.5px;font-weight:700;padding:2px 8px;border-radius:99px;color:' +
            tk.sub + ';background:' + tk.pillBg + ';border:1px solid ' + tk.border + ';">' + escHtml(badge) + '</span>'
          : '');
      tier.appendChild(rowHdr);

      var p = document.createElement('div');
      p.style.cssText = 'font-size:14px;line-height:1.6;color:' + tk.ink + ';font-weight:500;word-break:break-word;';
      for (var i = 0; i < list.length; i++) {
        var tok = typeof list[i] === 'string' ? { text: list[i], state: 'normal' } : list[i];
        var span = document.createElement('span');
        span.textContent = String(tok.text || '');
        span.style.cssText = 'padding:1px 3px;border-radius:4px;transition:none;';
        p.appendChild(span);
        if (i < list.length - 1) p.appendChild(document.createTextNode(' '));
        tokenEls.push({
          el: span,
          state: tok.state || 'normal',
          frac: (i + 0.5) / Math.max(1, list.length),
        });
      }
      tier.appendChild(p);
      return tier;
    }

    body.appendChild(buildTier(opts.topLabel || 'Tầng 1 · Câu khẳng định AI', opts.topBadge, topTokens, resolveColor(opts.topColor || 'warn', tk, 2)));
    body.appendChild(buildTier(opts.bottomLabel || 'Tầng 2 · Nguyên văn tài liệu gốc', opts.bottomBadge, bottomTokens, resolveColor(opts.bottomColor || 'green', tk, 1)));

    // Laser beam (pure thin vertical light bar — NO overlapping text!)
    var beam = document.createElement('div');
    beam.style.cssText =
      'position:absolute;top:8px;bottom:8px;left:0%;width:3px;z-index:2;pointer-events:none;border-radius:3px;' +
      'background:linear-gradient(180deg,transparent,' + tk.accent + ',transparent);' +
      'box-shadow:0 0 14px 3px rgba(56,189,248,0.55);opacity:0;';
    body.appendChild(beam);
    win.appendChild(body);

    // Optional clean footer summary bar
    var footerEl = null;
    if (verdict && verdict.detail) {
      footerEl = document.createElement('div');
      footerEl.style.cssText =
        'padding:9px 14px;border-top:1px solid ' + tk.border + ';background:' + tk.cardBgAlt + ';' +
        'font-size:12.5px;font-weight:600;color:' + tk.sub + ';display:flex;align-items:center;gap:8px;opacity:0;';
      footerEl.innerHTML =
        '<span style="width:8px;height:8px;border-radius:99px;background:' + verdictCol + ';flex-shrink:0;"></span>' +
        '<span>' + escHtml(verdict.detail) + '</span>';
      win.appendChild(footerEl);
    }

    host.appendChild(win);

    function setProgress(p) {
      var clamped = clamp01(p);
      var scan = clamp01((clamped - 0.08) / 0.48);
      if (scan > 0.01 && scan < 0.99) {
        beam.style.opacity = '1';
        beam.style.left = (4 + scan * 92).toFixed(1) + '%';
      } else {
        beam.style.opacity = '0';
      }

      for (var i = 0; i < tokenEls.length; i++) {
        var t = tokenEls[i];
        var active = scan >= t.frac;
        if (!active || t.state === 'normal') {
          t.el.style.background = 'transparent';
          t.el.style.color = tk.ink;
          t.el.style.textDecoration = 'none';
          t.el.style.fontWeight = '500';
        } else if (t.state === 'removed' || t.state === 'bad') {
          t.el.style.background = tk.dark ? 'rgba(248,113,113,0.22)' : 'rgba(220,38,38,0.12)';
          t.el.style.color = tk.bad;
          t.el.style.textDecoration = 'line-through';
          t.el.style.fontWeight = '700';
        } else if (t.state === 'warn') {
          t.el.style.background = tk.dark ? 'rgba(251,191,36,0.22)' : 'rgba(217,119,6,0.14)';
          t.el.style.color = tk.warn;
          t.el.style.textDecoration = 'none';
          t.el.style.fontWeight = '700';
        } else if (t.state === 'added' || t.state === 'match' || t.state === 'good') {
          t.el.style.background = tk.dark ? 'rgba(52,211,153,0.22)' : 'rgba(5,150,105,0.14)';
          t.el.style.color = tk.good;
          t.el.style.textDecoration = 'none';
          t.el.style.fontWeight = '700';
        }
      }

      var vAlpha = easeOutCubic((clamped - 0.50) / 0.14);
      if (verdictBadgeEl) verdictBadgeEl.style.opacity = String(vAlpha);
      if (footerEl) footerEl.style.opacity = String(vAlpha);
    }

    setProgress(0.85);
    return { setProgress: setProgress };
  }

  /**
   * 3. Multi-Stage Document Compression / Meaning Erosion Strip (HTML/CSS Flex-Grid — 0 clipped text!)
   */
  function documentErosion(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {} };
    opts = opts || {};
    var tk = tokens(opts);
    var rawStages =
      Array.isArray(opts.stages) && opts.stages.length
        ? opts.stages
        : Array.isArray(opts.steps) && opts.steps.length
          ? opts.steps
          : Array.isArray(opts.items) && opts.items.length
            ? opts.items
            : [
                { badge: 'BƯỚC 1', title: 'Văn bản gốc', lines: [{ text: 'Đầy đủ ngữ cảnh & điều kiện', state: 'keep' }] },
                { badge: 'BƯỚC 2', title: 'Lược trích trung gian', lines: [{ text: 'Rút gọn mệnh đề phụ', state: 'fade' }] },
                { badge: 'BƯỚC 3', title: 'Đúc kết cốt lõi', lines: [{ text: 'Giữ nguyên bản chất chuẩn', state: 'good' }] },
              ];
    var stages = rawStages.slice(0, 4);

    host.innerHTML = '';
    var wrap = document.createElement('div');
    wrap.style.cssText =
      'width:100%;height:100%;display:flex;align-items:stretch;justify-content:center;gap:10px;' +
      'font-family:Be Vietnam Pro,system-ui,sans-serif;flex-wrap:wrap;';

    var cards = [];
    for (var i = 0; i < stages.length; i++) {
      var st = stages[i];
      var col = resolveColor(st.color || st.tone, tk, i);
      var card = document.createElement('div');
      card.style.cssText =
        'flex:1 1 200px;min-width:170px;display:flex;flex-direction:column;justify-content:space-between;gap:10px;' +
        'padding:14px 15px;border-radius:14px;background:' + tk.cardBg + ';border:1.5px solid ' + tk.border + ';' +
        'border-top:4px solid ' + col + ';opacity:0;';

      var top = document.createElement('div');
      top.innerHTML =
        (st.badge
          ? '<div style="display:inline-block;padding:3px 9px;border-radius:99px;font-size:10.5px;font-weight:800;margin-bottom:7px;color:' +
            col + ';background:' + tk.pillBg + ';border:1px solid ' + col + ';">' + escHtml(st.badge) + '</div>'
          : '') +
        '<div style="font-size:14.5px;font-weight:800;color:' + tk.ink + ';line-height:1.3;">' + escHtml(st.title || '') + '</div>';
      card.appendChild(top);

      var linesWrap = document.createElement('div');
      linesWrap.style.cssText = 'display:flex;flex-direction:column;gap:7px;flex:1 1 auto;';
      var lines = Array.isArray(st.lines)
        ? st.lines
        : st.text || st.sub || st.detail || st.desc
          ? [{ text: st.text || st.sub || st.detail || st.desc, state: st.state || 'keep' }]
          : [];
      var lineNodes = [];
      for (var li = 0; li < lines.length; li++) {
        var ln = typeof lines[li] === 'string' ? { text: lines[li], state: 'keep' } : lines[li];
        var row = document.createElement('div');
        row.style.cssText =
          'padding:7px 9px;border-radius:8px;font-size:12.5px;line-height:1.45;background:' +
          tk.cardBgAlt + ';border:1px solid ' + tk.border + ';color:' + tk.ink + ';';
        row.textContent = String(ln.text || '');
        linesWrap.appendChild(row);
        lineNodes.push({ el: row, state: ln.state || 'keep' });
      }
      card.appendChild(linesWrap);

      if (st.callout) {
        var note = document.createElement('div');
        note.style.cssText =
          'padding:6px 10px;border-radius:8px;font-size:11.5px;font-weight:700;color:' +
          col + ';background:' + tk.pillBg + ';border:1px dashed ' + col + ';';
        note.textContent = String(st.callout);
        card.appendChild(note);
      }

      wrap.appendChild(card);
      cards.push({ el: card, lineNodes: lineNodes, col: col });

      if (i < stages.length - 1) {
        var arr = document.createElement('div');
        arr.style.cssText =
          'display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:900;color:' +
          tk.accent + ';flex:0 0 18px;opacity:0;';
        arr.textContent = '→';
        wrap.appendChild(arr);
        cards[cards.length - 1].nextArrow = arr;
      }
    }

    host.appendChild(wrap);

    function setProgress(p) {
      var clamped = clamp01(p);
      var total = Math.max(1, cards.length);
      for (var i = 0; i < cards.length; i++) {
        var start = (i / total) * 0.44;
        var loc = easeOutCubic((clamped - start) / 0.18);
        cards[i].el.style.opacity = String(loc);
        cards[i].el.style.transform = 'translateY(' + ((1 - loc) * 12).toFixed(1) + 'px)';
        if (cards[i].nextArrow) {
          cards[i].nextArrow.style.opacity = String(clamp01((clamped - (start + 0.1)) / 0.12));
        }
        var fx = clamp01((clamped - (start + 0.12)) / 0.16);
        for (var j = 0; j < cards[i].lineNodes.length; j++) {
          var ln = cards[i].lineNodes[j];
          if (ln.state === 'strike' && fx > 0.4) {
            ln.el.style.textDecoration = 'line-through';
            ln.el.style.color = tk.bad;
            ln.el.style.borderColor = tk.bad;
            ln.el.style.opacity = '1';
          } else if (ln.state === 'fade' && fx > 0.4) {
            ln.el.style.opacity = '1';
            ln.el.style.borderStyle = 'dashed';
            ln.el.style.color = tk.dark ? '#CBD5E1' : '#475569';
          } else if (ln.state === 'distort' && fx > 0.4) {
            ln.el.style.color = tk.warn;
            ln.el.style.borderColor = tk.warn;
            ln.el.style.fontWeight = '700';
          } else if (ln.state === 'good' && fx > 0.4) {
            ln.el.style.color = tk.good;
            ln.el.style.borderColor = tk.good;
            ln.el.style.fontWeight = '700';
          } else {
            ln.el.style.textDecoration = 'none';
            ln.el.style.opacity = '1';
          }
        }
      }
    }

    setProgress(0.85);
    return { setProgress: setProgress };
  }

  /**
   * 4. Physical Anchor Dock vs Drifting Balloon Claims (Reserved Wire Corridors — 0 wire-over-text!)
   */
  function anchorDrift(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {} };
    opts = opts || {};
    var tk = tokens(opts);
    var rawAnchor = typeof opts.anchor === 'string' ? { badge: 'NEO GỐC', title: opts.anchor, detail: '' } : opts.anchor;
    var anchor = rawAnchor || { badge: 'NEO GỐC', title: 'Tài liệu gốc', detail: 'Nguồn kiểm chứng duy nhất' };
    var rawLinked = Array.isArray(opts.linkedItems) ? opts.linkedItems : Array.isArray(opts.linked) ? opts.linked : [];
    var rawDrifting = Array.isArray(opts.driftingItems) ? opts.driftingItems : Array.isArray(opts.drifting) ? opts.drifting : [];
    var linked = (rawLinked.length ? rawLinked : [{ label: 'Bám sát chuẩn gốc' }]).slice(0, 3).map(function (it) {
      return typeof it === 'string' ? { label: it } : (it || {});
    });
    var drifting = (rawDrifting.length ? rawDrifting : [{ label: ' Suy diễn lệch nguồn' }]).slice(0, 2).map(function (it) {
      return typeof it === 'string' ? { label: it } : (it || {});
    });

    var W = 860;
    var H = 350;
    host.innerHTML = '';
    var svg = svgEl('svg', { 'data-vendor-viz': 'metaphor', viewBox: '0 0 ' + W + ' ' + H, style: 'width:100%;height:100%;display:block;' });
    host.appendChild(svg);

    var wireLayer = svgEl('g');
    var nodeLayer = svgEl('g');
    svg.appendChild(wireLayer);
    svg.appendChild(nodeLayer);

    // Left column (x=18..228): Heavy Anchor Dock
    var ax = 18, ay = 80, aw = 210, ah = 190;
    var anchorG = svgEl('g', { style: 'opacity:0;' });
    anchorG.appendChild(
      svgEl('rect', {
        x: ax, y: ay, width: aw, height: ah, rx: 16,
        fill: tk.cardBg, stroke: tk.good, 'stroke-width': 2.5,
      }),
    );
    // Crisp anchor emblem inside top center of dock
    var emCx = ax + aw / 2;
    var emCy = ay + 46;
    anchorG.appendChild(svgEl('circle', { cx: emCx, cy: emCy - 14, r: 7, fill: 'none', stroke: tk.good, 'stroke-width': 2.6 }));
    anchorG.appendChild(svgEl('line', { x1: emCx, y1: emCy - 7, x2: emCx, y2: emCy + 18, stroke: tk.good, 'stroke-width': 2.8, 'stroke-linecap': 'round' }));
    anchorG.appendChild(svgEl('line', { x1: emCx - 13, y1: emCy + 1, x2: emCx + 13, y2: emCy + 1, stroke: tk.good, 'stroke-width': 2.5, 'stroke-linecap': 'round' }));
    anchorG.appendChild(svgEl('path', { d: 'M ' + (emCx - 16) + ' ' + (emCy + 10) + ' Q ' + emCx + ' ' + (emCy + 26) + ' ' + (emCx + 16) + ' ' + (emCy + 10), fill: 'none', stroke: tk.good, 'stroke-width': 2.6, 'stroke-linecap': 'round' }));

    var aLines = wrapLines(anchor.title || 'Bản gốc', 18, 2);
    for (var al = 0; al < aLines.length; al++) {
      anchorG.appendChild(svgEl('text', { x: emCx, y: ay + 102 + al * 18, 'text-anchor': 'middle', fill: tk.ink, 'font-size': 14, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif' }, aLines[al]));
    }
    var aSub = wrapLines(anchor.detail || anchor.badge || '', 22, 2);
    for (var as = 0; as < aSub.length; as++) {
      anchorG.appendChild(svgEl('text', { x: emCx, y: ay + 146 + as * 15, 'text-anchor': 'middle', fill: tk.good, 'font-size': 11, 'font-weight': 700, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif' }, aSub[as]));
    }
    nodeLayer.appendChild(anchorG);

    // Column 2 (x=330..560): Anchored Claims + dedicated wire corridor x=228..330
    var linkedCards = [];
    var lCount = Math.max(1, linked.length);
    var lh = 76;
    var lGap = 20;
    var lStartY = Math.max(24, (H - (lCount * lh + (lCount - 1) * lGap)) / 2);
    for (var i = 0; i < linked.length; i++) {
      var lx = 330;
      var ly = lStartY + i * (lh + lGap);
      var lw = 230;
      var colL = resolveColor(linked[i].color || 'green', tk, 1);

      var sx = ax + aw + 4;
      var sy = ay + ah / 2 + (i - (lCount - 1) / 2) * 28;
      var ex = lx - 6;
      var ey = ly + lh / 2;
      var mx = (sx + ex) / 2;
      var cable = svgEl('path', {
        d: 'M ' + sx + ' ' + sy + ' C ' + mx + ' ' + sy + ', ' + mx + ' ' + ey + ', ' + ex + ' ' + ey,
        fill: 'none',
        stroke: colL,
        'stroke-width': 2.6,
        'stroke-linecap': 'round',
      });
      wireLayer.appendChild(cable);
      var cLen = 180;
      try { cLen = Math.ceil(cable.getTotalLength() + 4); } catch (_) {}
      cable.setAttribute('stroke-dasharray', String(cLen));
      cable.setAttribute('stroke-dashoffset', String(cLen));

      var cg = svgEl('g', { transform: 'translate(' + lx + ',' + ly + ')' });
      var cBody = svgEl('g', { style: 'opacity:0;' });
      cBody.appendChild(svgEl('rect', { x: 0, y: 0, width: lw, height: lh, rx: 12, fill: tk.cardBg, stroke: colL, 'stroke-width': 1.8 }));
      var tLines = wrapLines(linked[i].label || linked[i].title || '', 23, 2);
      for (var tl = 0; tl < tLines.length; tl++) {
        cBody.appendChild(svgEl('text', { x: 14, y: 24 + tl * 15, fill: tk.ink, 'font-size': 12.2, 'font-weight': 700, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif' }, tLines[tl]));
      }
      if (linked[i].sub) {
        var sLines = wrapLines(linked[i].sub, 28, 2);
        var sBase = tLines.length > 1 ? 54 : 44;
        for (var sl = 0; sl < sLines.length && sBase + sl * 13 <= lh - 6; sl++) {
          cBody.appendChild(svgEl('text', { x: 14, y: sBase + sl * 13, fill: colL, 'font-size': 10.2, 'font-weight': 700, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif' }, sLines[sl]));
        }
      }
      cg.appendChild(cBody);
      nodeLayer.appendChild(cg);
      linkedCards.push({ cable: cable, len: cLen, body: cBody });
    }

    // Column 3 (x=632..842): Drifting Untethered Claims with severed dashed red cord (wire corridor x=560..632)
    var driftCards = [];
    var dCount = drifting.length;
    var dh = 104;
    var dGap = 24;
    var dStartY = Math.max(24, (H - (dCount * dh + Math.max(0, dCount - 1) * dGap)) / 2);
    for (var di = 0; di < dCount; di++) {
      var dx = 632;
      var dy = dStartY + di * (dh + dGap);
      var dw = 210;
      var cord = svgEl('path', {
        d: 'M 572 ' + (dy + dh / 2 + 12) + ' Q 598 ' + (dy + dh / 2 - 14) + ' ' + (dx - 8) + ' ' + (dy + dh / 2),
        fill: 'none',
        stroke: tk.bad,
        'stroke-width': 2.2,
        'stroke-dasharray': '5 5',
        style: 'opacity:0;',
      });
      wireLayer.appendChild(cord);

      var dg = svgEl('g', { transform: 'translate(' + dx + ',' + dy + ')' });
      var dBody = svgEl('g', { style: 'opacity:0;' });
      dBody.appendChild(svgEl('rect', { x: 0, y: 0, width: dw, height: dh, rx: 14, fill: tk.cardBg, stroke: tk.bad, 'stroke-width': 2, 'stroke-dasharray': '6 4' }));
      dBody.appendChild(svgEl('text', { x: dw / 2, y: 20, 'text-anchor': 'middle', fill: tk.bad, 'font-size': 10, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif' }, '✕ ĐỨT NEO · TRÔI NGHĨA'));
      var dLines = wrapLines(drifting[di].label || drifting[di].title || '', 21, 2);
      for (var dl = 0; dl < dLines.length; dl++) {
        dBody.appendChild(svgEl('text', { x: dw / 2, y: 42 + dl * 16, 'text-anchor': 'middle', fill: tk.ink, 'font-size': 12.2, 'font-weight': 700, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif' }, dLines[dl]));
      }
      if (drifting[di].sub) {
        var dsLines = wrapLines(drifting[di].sub, 25, 2);
        var dsBase = dLines.length > 1 ? 76 : 66;
        for (var dsl = 0; dsl < dsLines.length && dsBase + dsl * 13 <= dh - 6; dsl++) {
          dBody.appendChild(svgEl('text', { x: dw / 2, y: dsBase + dsl * 13, 'text-anchor': 'middle', fill: tk.muted, 'font-size': 10.2, 'font-weight': 600, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif' }, dsLines[dsl]));
        }
      }
      dg.appendChild(dBody);
      nodeLayer.appendChild(dg);
      driftCards.push({ cord: cord, body: dBody });
    }

    function setProgress(p) {
      var clamped = clamp01(p);
      anchorG.style.opacity = String(easeOutCubic(clamped / 0.16));
      for (var i = 0; i < linkedCards.length; i++) {
        var loc = easeOutCubic((clamped - (0.12 + i * 0.1)) / 0.2);
        linkedCards[i].cable.setAttribute('stroke-dashoffset', String((linkedCards[i].len * (1 - loc)).toFixed(1)));
        linkedCards[i].body.style.opacity = String(clamp01((loc - 0.25) / 0.6));
      }
      for (var j = 0; j < driftCards.length; j++) {
        var dloc = easeOutCubic((clamped - (0.36 + j * 0.1)) / 0.2);
        driftCards[j].cord.style.opacity = String(dloc);
        driftCards[j].body.style.opacity = String(dloc);
        driftCards[j].body.setAttribute('transform', 'translate(0, ' + (-(dloc * 8)).toFixed(1) + ')');
      }
    }

    setProgress(0.85);
    return { setProgress: setProgress };
  }

  /**
   * 5. Optical Prism / Multi-Gate Criteria Filter (Reserved Top Ejection Lane — 0 overlap!)
   */
  function prismFilter(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {} };
    opts = opts || {};
    var tk = tokens(opts);
    var input =
      typeof opts.input === 'string'
        ? { label: opts.input, sub: opts.inputSub || '' }
        : opts.input || { label: opts.inputLabel || 'Đầu vào', sub: opts.inputSub || 'Tập dữ liệu ban đầu' };
    var rawPrismStages =
      Array.isArray(opts.stages) && opts.stages.length
        ? opts.stages
        : Array.isArray(opts.gates) && opts.gates.length
          ? opts.gates
          : [
              { label: 'Tiêu chí 1', sub: 'Sàng lọc sơ bộ', color: 'blue' },
              { label: 'Tiêu chí 2', sub: 'Kiểm định chuẩn', color: 'amber' },
            ];
    var rejectedArr = Array.isArray(opts.rejected) ? opts.rejected : [];
    var stages = rawPrismStages.slice(0, 3).map(function (st, idx) {
      var obj = typeof st === 'string' ? { label: st } : Object.assign({}, st || {});
      if (!obj.label && obj.title) obj.label = obj.title;
      if (!obj.lossTag && rejectedArr[idx]) {
        obj.lossTag = typeof rejectedArr[idx] === 'string' ? rejectedArr[idx] : (rejectedArr[idx].label || rejectedArr[idx].text || '');
      }
      return obj;
    });
    var keptArr = Array.isArray(opts.kept) ? opts.kept.map(function (k) { return typeof k === 'string' ? k : (k && (k.label || k.title || k.text)) || ''; }).filter(Boolean) : [];
    var output =
      typeof opts.output === 'string'
        ? { label: opts.output, sub: '', tone: 'good' }
        : opts.output ||
          (keptArr.length
            ? { label: opts.outputLabel || keptArr[0], sub: keptArr.slice(1).join(' · ') || 'Đạt chuẩn kiểm định', tone: 'good' }
            : { label: opts.outputLabel || 'Đầu ra chuẩn', sub: 'Đã kiểm chứng', tone: 'good' });

    var W = 860, H = 340;
    host.innerHTML = '';
    var svg = svgEl('svg', { 'data-vendor-viz': 'metaphor', viewBox: '0 0 ' + W + ' ' + H, style: 'width:100%;height:100%;display:block;' });
    host.appendChild(svg);

    var beamY = 212;
    var inX = 18, inW = 152, inH = 112;
    var outW = 166, outH = 112, outX = W - 18 - outW;

    // Beam spine behind gates
    var beamBg = svgEl('line', { x1: inX + inW, y1: beamY, x2: outX, y2: beamY, stroke: tk.border, 'stroke-width': 6, 'stroke-linecap': 'round' });
    var beamFg = svgEl('line', { x1: inX + inW, y1: beamY, x2: inX + inW, y2: beamY, stroke: tk.accent, 'stroke-width': 6, 'stroke-linecap': 'round' });
    svg.appendChild(beamBg);
    svg.appendChild(beamFg);

    // Input box
    var inG = svgEl('g', { style: 'opacity:0;' });
    inG.appendChild(svgEl('rect', { x: inX, y: beamY - inH / 2, width: inW, height: inH, rx: 14, fill: tk.cardBg, stroke: tk.accent, 'stroke-width': 2 }));
    var inLines = wrapLines(input.label || '', 15, 2);
    for (var il = 0; il < inLines.length; il++) {
      inG.appendChild(svgEl('text', { x: inX + inW / 2, y: beamY - 8 + il * 17, 'text-anchor': 'middle', fill: tk.ink, 'font-size': 13, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif' }, inLines[il]));
    }
    if (input.sub) {
      var inSubLines = wrapLines(input.sub, 19, 2);
      for (var isl = 0; isl < inSubLines.length; isl++) {
        inG.appendChild(svgEl('text', { x: inX + inW / 2, y: beamY + 26 + isl * 13, 'text-anchor': 'middle', fill: tk.muted, 'font-size': 10.2, 'font-weight': 600, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif' }, inSubLines[isl]));
      }
    }
    svg.appendChild(inG);

    // Filter gates spaced evenly in center
    var gateCount = Math.max(1, stages.length);
    var spanStart = inX + inW + 34;
    var spanEnd = outX - 34;
    var gateW = Math.min(142, Math.floor((spanEnd - spanStart - (gateCount - 1) * 20) / gateCount));
    var totalGatesW = gateCount * gateW + (gateCount - 1) * 20;
    var gStartX = spanStart + (spanEnd - spanStart - totalGatesW) / 2;

    var gateItems = [];
    for (var i = 0; i < stages.length; i++) {
      var st = stages[i];
      var col = resolveColor(st.color, tk, i);
      var gx = gStartX + i * (gateW + 20);
      var gCx = gx + gateW / 2;
      var gateH = 134;

      var gg = svgEl('g', { style: 'opacity:0;' });
      // Tapered prism/lens silhouette
      var polyPts =
        (gx + 10) + ',' + (beamY - gateH / 2) + ' ' +
        (gx + gateW - 10) + ',' + (beamY - gateH / 2 + 8) + ' ' +
        (gx + gateW) + ',' + (beamY + gateH / 2) + ' ' +
        gx + ',' + (beamY + gateH / 2);
      gg.appendChild(svgEl('polygon', { points: polyPts, fill: tk.cardBg, stroke: col, 'stroke-width': 2.2 }));
      var gLines = wrapLines(st.label || '', 15, 2);
      for (var gl = 0; gl < gLines.length; gl++) {
        gg.appendChild(svgEl('text', { x: gCx, y: beamY - 14 + gl * 16, 'text-anchor': 'middle', fill: tk.ink, 'font-size': 11.8, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif' }, gLines[gl]));
      }
      if (st.sub) {
        var gsLines = wrapLines(st.sub, 17, 2);
        for (var gsl = 0; gsl < gsLines.length; gsl++) {
          gg.appendChild(svgEl('text', { x: gCx, y: beamY + 26 + gsl * 13, 'text-anchor': 'middle', fill: col, 'font-size': 9.8, 'font-weight': 700, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif' }, gsLines[gsl]));
        }
      }

      // Optional rejected/loss badge cleanly placed in reserved TOP margin (y=22..88)!
      var ejectG = null;
      if (st.lossTag) {
        var cleanLoss = clipWords(st.lossTag, 22);
        ejectG = svgEl('g', { style: 'opacity:0;' });
        ejectG.appendChild(svgEl('path', { d: 'M ' + gCx + ' ' + (beamY - gateH / 2 - 4) + ' L ' + gCx + ' 72', stroke: tk.bad, 'stroke-width': 1.8, 'stroke-dasharray': '4 4' }));
        var lw = Math.min(156, Math.max(82, cleanLoss.length * 6.5 + 16));
        ejectG.appendChild(svgEl('rect', { x: gCx - lw / 2, y: 36, width: lw, height: 28, rx: 14, fill: tk.pillBg, stroke: tk.bad, 'stroke-width': 1.4 }));
        ejectG.appendChild(svgEl('text', { x: gCx, y: 54, 'text-anchor': 'middle', fill: tk.bad, 'font-size': 10.5, 'font-weight': 700, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif' }, cleanLoss));
        svg.appendChild(ejectG);
      }

      svg.appendChild(gg);
      gateItems.push({ g: gg, eject: ejectG });
    }

    // Output Beacon
    var outCol = resolveColor(output.tone || output.color || 'good', tk, 1);
    var outG = svgEl('g', { style: 'opacity:0;' });
    outG.appendChild(svgEl('rect', { x: outX, y: beamY - outH / 2, width: outW, height: outH, rx: 14, fill: tk.cardBg, stroke: outCol, 'stroke-width': 2.5 }));
    var oLines = wrapLines(output.label || '', 17, 2);
    for (var ol = 0; ol < oLines.length; ol++) {
      outG.appendChild(svgEl('text', { x: outX + outW / 2, y: beamY - 12 + ol * 16, 'text-anchor': 'middle', fill: tk.ink, 'font-size': 12.8, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif' }, oLines[ol]));
    }
    if (output.sub) {
      var osLines = wrapLines(output.sub, 20, 2);
      for (var osl = 0; osl < osLines.length; osl++) {
        outG.appendChild(svgEl('text', { x: outX + outW / 2, y: beamY + 26 + osl * 13, 'text-anchor': 'middle', fill: outCol, 'font-size': 10.2, 'font-weight': 700, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif' }, osLines[osl]));
      }
    }
    svg.appendChild(outG);

    function setProgress(p) {
      var clamped = clamp01(p);
      inG.style.opacity = String(easeOutCubic(clamped / 0.14));
      var beamFrac = easeOutCubic((clamped - 0.08) / 0.48);
      var bx2 = inX + inW + (outX - (inX + inW)) * beamFrac;
      beamFg.setAttribute('x2', bx2.toFixed(1));

      for (var i = 0; i < gateItems.length; i++) {
        var st = 0.14 + (i / Math.max(1, gateItems.length)) * 0.34;
        var loc = easeOutCubic((clamped - st) / 0.16);
        gateItems[i].g.style.opacity = String(loc);
        if (gateItems[i].eject) {
          gateItems[i].eject.style.opacity = String(clamp01((clamped - (st + 0.08)) / 0.14));
        }
      }
      outG.style.opacity = String(easeOutCubic((clamped - 0.48) / 0.16));
    }

    setProgress(0.85);
    return { setProgress: setProgress };
  }

  /**
   * 6. Mathematically Pivoted Balance Scale (Always-Horizontal Hanging Trays — 0 tilted/clipped text!)
   */
  function balanceScale(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {} };
    opts = opts || {};
    var tk = tokens(opts);
    var left = opts.left || { title: 'Bên trái', items: [] };
    var right = opts.right || { title: 'Bên phải', items: [] };
    var targetTilt = typeof opts.tiltDeg === 'number' ? Math.max(-10, Math.min(10, opts.tiltDeg)) : 0;

    var W = 580, H = 350;
    var cx = W / 2;
    var pivotY = 84;
    var halfArm = 152;

    host.innerHTML = '';
    var svg = svgEl('svg', {
      'data-vendor-viz': 'metaphor',
      viewBox: '0 0 ' + W + ' ' + H,
      style: 'width:100%;height:100%;max-height:340px;display:block;flex:0 0 auto;',
    });
    host.appendChild(svg);

    // Fulcrum stand
    svg.appendChild(svgEl('line', { x1: cx, y1: pivotY, x2: cx, y2: 304, stroke: tk.border, 'stroke-width': 6, 'stroke-linecap': 'round' }));
    svg.appendChild(svgEl('polygon', { points: (cx - 42) + ',318 ' + (cx + 42) + ',318 ' + cx + ',286', fill: tk.cardBgAlt, stroke: tk.accent, 'stroke-width': 2 }));
    if (opts.fulcrumLabel) {
      svg.appendChild(svgEl('text', { x: cx, y: 339, 'text-anchor': 'middle', fill: tk.accent, 'font-size': 13, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif' }, String(opts.fulcrumLabel).slice(0, 32)));
    }

    var beamLine = svgEl('line', { x1: cx - halfArm, y1: pivotY, x2: cx + halfArm, y2: pivotY, stroke: tk.accent, 'stroke-width': 5, 'stroke-linecap': 'round' });
    var ropeL = svgEl('line', { stroke: tk.muted, 'stroke-width': 2, 'stroke-dasharray': '4 3' });
    var ropeR = svgEl('line', { stroke: tk.muted, 'stroke-width': 2, 'stroke-dasharray': '4 3' });
    svg.appendChild(ropeL);
    svg.appendChild(ropeR);
    svg.appendChild(beamLine);
    svg.appendChild(svgEl('circle', { cx: cx, cy: pivotY, r: 9, fill: tk.cardBg, stroke: tk.accent, 'stroke-width': 3 }));

    function buildPan(side, defaultColor) {
      var col = resolveColor(side.color, tk, defaultColor);
      var pw = 250, ph = 162;
      var g = svgEl('g');
      g.appendChild(svgEl('rect', { x: -pw / 2, y: 0, width: pw, height: ph, rx: 14, fill: tk.cardBg, stroke: col, 'stroke-width': 2.2 }));
      g.appendChild(svgEl('rect', { x: -pw / 2 + 12, y: 0, width: pw - 24, height: 4, rx: 2, fill: col }));
      if (side.badge) {
        g.appendChild(svgEl('text', { x: 0, y: 24, 'text-anchor': 'middle', fill: col, 'font-size': 11.8, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif' }, clipWords(String(side.badge).toUpperCase(), 24)));
      }
      g.appendChild(svgEl('text', { x: 0, y: side.badge ? 46 : 34, 'text-anchor': 'middle', fill: tk.ink, 'font-size': 14.8, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif' }, clipWords(side.title || '', 24)));
      var items = Array.isArray(side.items) ? side.items.slice(0, 3) : [];
      var curItemY = side.badge ? 70 : 58;
      for (var i = 0; i < items.length; i++) {
        var bLines = wrapLines('• ' + String(items[i] || ''), 28, 2);
        for (var bl = 0; bl < bLines.length && curItemY <= ph - 10; bl++) {
          g.appendChild(svgEl('text', { x: 0, y: curItemY, 'text-anchor': 'middle', fill: tk.sub, 'font-size': 12.6, 'font-weight': 600, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif' }, bLines[bl]));
          curItemY += 16;
        }
        curItemY += 6;
      }
      svg.appendChild(g);
      return g;
    }

    var panL = buildPan(left, 4);
    var panR = buildPan(right, 2);

    function setProgress(p) {
      var clamped = clamp01(p);
      var ease = easeOutCubic(Math.min(1, clamped / 0.6));
      var rad = ((targetTilt * ease) * Math.PI) / 180;
      var lx = cx - Math.cos(rad) * halfArm;
      var ly = pivotY - Math.sin(rad) * halfArm;
      var rx = cx + Math.cos(rad) * halfArm;
      var ry = pivotY + Math.sin(rad) * halfArm;

      beamLine.setAttribute('x1', lx.toFixed(1));
      beamLine.setAttribute('y1', ly.toFixed(1));
      beamLine.setAttribute('x2', rx.toFixed(1));
      beamLine.setAttribute('y2', ry.toFixed(1));

      var ropeLen = 36;
      ropeL.setAttribute('x1', lx.toFixed(1));
      ropeL.setAttribute('y1', ly.toFixed(1));
      ropeL.setAttribute('x2', lx.toFixed(1));
      ropeL.setAttribute('y2', (ly + ropeLen).toFixed(1));

      ropeR.setAttribute('x1', rx.toFixed(1));
      ropeR.setAttribute('y1', ry.toFixed(1));
      ropeR.setAttribute('x2', rx.toFixed(1));
      ropeR.setAttribute('y2', (ry + ropeLen).toFixed(1));

      panL.setAttribute('transform', 'translate(' + lx.toFixed(1) + ',' + (ly + ropeLen).toFixed(1) + ')');
      panR.setAttribute('transform', 'translate(' + rx.toFixed(1) + ',' + (ry + ropeLen).toFixed(1) + ')');
      panL.style.opacity = String(clamp01(clamped / 0.2));
      panR.style.opacity = String(clamp01((clamped - 0.08) / 0.2));
    }

    setProgress(0.85);
    return { setProgress: setProgress };
  }

  /**
   * 7. OpenMAIC-Style Choreography Overlay (Spotlight Cutout / Glowing Laser Pointer / Focus Ring)
   * Synchronized purely to window.__seek(p) — zero timers, 100% deterministic for MP4 rendering!
   *
   * Example:
   *   const ch = MetaphorViz.choreograph('.h5-stage', [
   *     { at: 0.15, end: 0.45, target: '#card-1', mode: 'ring', color: '#38BDF8' },
   *     { at: 0.48, end: 0.80, target: '#card-2', mode: 'laser', color: '#F87171' },
   *   ]);
   *   // inside window.__seek(p): ch.setProgress(p);
   */
  function choreograph(rootSelector, cues) {
    var root = resolveEl(rootSelector) || document.querySelector('.h5-stage') || document.body;
    if (!root || !Array.isArray(cues) || !cues.length) {
      return { setProgress: function () {} };
    }
    var prevPos = getComputedStyle(root).position;
    if (prevPos === 'static') root.style.position = 'relative';

    var overlay = document.createElement('div');
    overlay.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:40;overflow:hidden;';

    var ringEl = document.createElement('div');
    ringEl.style.cssText =
      'position:absolute;border-radius:12px;border:2.5px solid #38BDF8;' +
      'box-shadow:0 0 0 4px rgba(56,189,248,0.18), 0 0 18px rgba(56,189,248,0.45);opacity:0;pointer-events:none;';
    overlay.appendChild(ringEl);

    var laserEl = document.createElement('div');
    laserEl.style.cssText =
      'position:absolute;width:14px;height:14px;margin-left:-7px;margin-top:-7px;border-radius:999px;' +
      'background:#EF4444;box-shadow:0 0 0 5px rgba(239,68,68,0.28), 0 0 16px 4px rgba(239,68,68,0.75);opacity:0;pointer-events:none;';
    overlay.appendChild(laserEl);

    root.appendChild(overlay);

    function setProgress(p) {
      var t = clamp01(p);
      var activeCue = null;
      for (var i = 0; i < cues.length; i++) {
        var c = cues[i];
        var start = typeof c.at === 'number' ? c.at : i / cues.length;
        var end = typeof c.end === 'number' ? c.end : Math.min(0.95, start + 0.28);
        if (t >= start && t <= end) {
          activeCue = c;
          break;
        }
      }
      if (!activeCue) {
        ringEl.style.opacity = '0';
        laserEl.style.opacity = '0';
        return;
      }
      var targetEl = resolveEl(activeCue.target);
      if (!targetEl) {
        ringEl.style.opacity = '0';
        laserEl.style.opacity = '0';
        return;
      }
      var rr = root.getBoundingClientRect();
      var tr = targetEl.getBoundingClientRect();
      if (tr.width < 6 || tr.height < 6) {
        ringEl.style.opacity = '0';
        laserEl.style.opacity = '0';
        return;
      }
      var col = activeCue.color || (activeCue.mode === 'laser' ? '#EF4444' : '#38BDF8');
      if (activeCue.mode === 'laser') {
        ringEl.style.opacity = '0';
        laserEl.style.opacity = '1';
        laserEl.style.background = col;
        laserEl.style.left = (tr.left - rr.left + tr.width * 0.12).toFixed(1) + 'px';
        laserEl.style.top = (tr.top - rr.top + tr.height * 0.3).toFixed(1) + 'px';
      } else {
        laserEl.style.opacity = '0';
        ringEl.style.opacity = '1';
        ringEl.style.borderColor = col;
        ringEl.style.left = (tr.left - rr.left - 4).toFixed(1) + 'px';
        ringEl.style.top = (tr.top - rr.top - 4).toFixed(1) + 'px';
        ringEl.style.width = (tr.width + 8).toFixed(1) + 'px';
        ringEl.style.height = (tr.height + 8).toFixed(1) + 'px';
      }
    }

    setProgress(0);
    return { setProgress: setProgress };
  }

  /* ──────────────────────────────────────────────────────────────────────────
   * Built-in crisp 24×24 vector glyph paths (zero external asset deps, sharp at any DPI)
   * ────────────────────────────────────────────────────────────────────────── */
  var GLYPH_PATHS = {
    bank: '<path d="M3 10h18M5 10v8M9 10v8M15 10v8M19 10v8M2 20h20M12 3L2 8h20L12 3z"/>',
    building: '<path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 11h3a1 1 0 0 1 1 1v9M2 21h20M8 7h1M12 7h1M8 11h1M12 11h1M8 15h1M12 15h1"/>',
    coin: '<circle cx="12" cy="12" r="8"/><path d="M12 7v10M9.5 10a2.5 2.5 0 0 1 5 0c0 2-5 2-5 4a2.5 2.5 0 0 0 5 0"/>',
    wallet: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M16 12.5h5M3 9h18"/><circle cx="16.5" cy="12.5" r="1"/>',
    vault: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="12" cy="12" r="4"/><path d="M12 8v8M8 12h8"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-6 8-6s8 2 8 6"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M3 19c0-3.2 2.7-5 6-5s6 1.8 6 5"/><circle cx="16.5" cy="9" r="2.5"/><path d="M16.5 14c2.4 0 4.5 1.4 4.5 4"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18"/>',
    database: '<ellipse cx="12" cy="6" rx="7.5" ry="3"/><path d="M4.5 6v12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3V6M4.5 12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3"/>',
    server: '<rect x="3" y="4" width="18" height="6" rx="1.5"/><rect x="3" y="14" width="18" height="6" rx="1.5"/><circle cx="7" cy="7" r="1"/><circle cx="7" cy="17" r="1"/><path d="M11 7h6M11 17h6"/>',
    shield: '<path d="M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3z"/><path d="M9 12l2 2 4-4"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/><circle cx="12" cy="15.5" r="1.2"/>',
    key: '<circle cx="8" cy="12" r="4"/><path d="M12 12h9M17 12v3M20 12v2"/>',
    doc: '<path d="M6 3h8l5 5v13H6V3z"/><path d="M14 3v5h5M9 12h6M9 16h6"/>',
    chart: '<path d="M4 19h16M7 16v-5M12 16V8M17 16v-8"/>',
    scale: '<path d="M12 4v16M5 8h14M7 20h10M5 8l-2 5h4l-2-5zM19 8l-2 5h4l-2-5z"/>',
    cpu: '<rect x="7" y="7" width="10" height="10" rx="1.5"/><path d="M9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4"/>',
    network: '<circle cx="12" cy="5" r="2.5"/><circle cx="5" cy="18" r="2.5"/><circle cx="19" cy="18" r="2.5"/><path d="M10.8 7.2L6.2 15.8M13.2 7.2l4.6 8.6M7.5 18h9"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22V5.5z"/><path d="M4 18.5A2.5 2.5 0 0 1 6.5 16H20"/>',
    heart: '<path d="M12 20s-7.5-4.8-7.5-10A4.5 4.5 0 0 1 12 6.8 4.5 4.5 0 0 1 19.5 10c0 5.2-7.5 10-7.5 10z"/>',
    leaf: '<path d="M5 19c2-8 7-13 15-14-1 8-6 13-14 14z"/><path d="M5 19l7-7"/>',
    truck: '<rect x="2" y="7" width="12" height="9" rx="1"/><path d="M14 10h4l3 3v3h-7v-6z"/><circle cx="6.5" cy="17.5" r="2"/><circle cx="17.5" cy="17.5" r="2"/>',
    spark: '<path d="M12 3l2.2 6.2L20 11.5l-5.8 2.3L12 20l-2.2-6.2L4 11.5l5.8-2.3L12 3z"/>',
  };

  function resolveGlyphKey(name) {
    var s = String(name || '').trim().toLowerCase();
    if (GLYPH_PATHS[s]) return s;
    if (/ngân hàng|nhtw|central|bank|fed|ecb|nhnn/.test(s)) return 'bank';
    if (/tiền|coin|cash|cbdc|xu|currency|money/.test(s)) return 'coin';
    if (/ví|wallet|tài khoản|account|deposit|tiền gửi/.test(s)) return 'wallet';
    if (/kho|vault|dự trữ|reserve|safe/.test(s)) return 'vault';
    if (/dân|cư dân|citizen|person|khách|user/.test(s)) return 'users';
    if (/nước ngoài|ngoại|global|world|globe|quốc tế/.test(s)) return 'globe';
    if (/csdl|database|db|sql|bảng|table|storage/.test(s)) return 'database';
    if (/máy chủ|server|node|host|api/.test(s)) return 'server';
    if (/bảo mật|shield|an toàn|security|quyền|grant/.test(s)) return 'shield';
    if (/khóa|lock|mã hóa|encrypt|revoke/.test(s)) return 'lock';
    if (/chìa|key|pass|mật khẩu/.test(s)) return 'key';
    if (/biểu đồ|chart|tăng trưởng|metric|gdp|cpi/.test(s)) return 'chart';
    if (/luật|cân|scale|ngang giá|balance|parity/.test(s)) return 'scale';
    if (/mạng|network|cluster|phân tán/.test(s)) return 'network';
    if (/cpu|chip|xử lý|engine|tối ưu/.test(s)) return 'cpu';
    if (/sách|giáo trình|book|học/.test(s)) return 'book';
    if (/tim|y tế|heart|bệnh/.test(s)) return 'heart';
    if (/vận tải|truck|logistics|hàng/.test(s)) return 'truck';
    if (/tòa|doanh nghiệp|company|building|nhtm/.test(s)) return 'building';
    if (/văn bản|hợp đồng|doc|hồ sơ/.test(s)) return 'doc';
    return 'spark';
  }

  function renderGlyphSvgHtml(iconName, color, size) {
    var key = resolveGlyphKey(iconName);
    var sz = size || 22;
    return (
      '<svg width="' + sz + '" height="' + sz + '" viewBox="0 0 24 24" fill="none" ' +
      'stroke="' + color + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block;flex-shrink:0;">' +
      GLYPH_PATHS[key] +
      '</svg>'
    );
  }

  function appendGlyphToSvg(parentSvg, iconName, cx, cy, color, size) {
    var key = resolveGlyphKey(iconName);
    var sz = size || 22;
    var g = svgEl('g', {
      transform: 'translate(' + (cx - sz / 2).toFixed(1) + ',' + (cy - sz / 2).toFixed(1) + ') scale(' + (sz / 24).toFixed(3) + ')',
      fill: 'none',
      stroke: color,
      'stroke-width': 2.1,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    });
    g.innerHTML = GLYPH_PATHS[key];
    parentSvg.appendChild(g);
    return g;
  }

  function hexAlpha(hex, alpha) {
    var s = String(hex || '').trim();
    var m = s.match(/^#([0-9a-f]{6})$/i);
    if (!m) return 'rgba(56,189,248,' + alpha + ')';
    var n = parseInt(m[1], 16);
    var r = (n >> 16) & 255;
    var g = (n >> 8) & 255;
    var b = n & 255;
    return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
  }

  /**
   * 8. MetaphorViz.nestedLayers(target, opts)
   * Animated concentric cutaway trays for subset/hierarchy models (M0 ⊂ M1 ⊂ M2, security rings, OS layers).
   * Guaranteed ZERO text/border collision across 2..4 layers on both 16:9 and 9:16!
   *
   * opts: {
   *   title?: string,
   *   layers: [{ badge?, label, sub?, color? }], // ordered innermost -> outermost (or order:'outer-first')
   *   order?: 'inner-first' | 'outer-first',
   *   dark?: boolean
   * }
   */
  function nestedLayers(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {} };
    opts = opts || {};
    var tk = tokens(opts);
    var rawLayers = Array.isArray(opts.layers) && opts.layers.length
      ? opts.layers.slice(0, 4)
      : [
          { badge: 'Lõi 1', label: 'Thành phần cốt lõi', sub: 'Nền tảng thanh khoản cao nhất' },
          { badge: 'Tầng 2', label: 'Lớp mở rộng', sub: 'Bao gồm lõi và thành phần trung gian' },
          { badge: 'Tầng 3', label: 'Phạm vi toàn hệ thống', sub: 'Tổng hợp toàn bộ các lớp bên trong' },
        ];
    // Normalize internally so index 0 = outermost container, index n-1 = innermost core.
    // Auto-detect outer-first arrays when caller passes e.g. [Vành 1 (Ngoài)..., ..., Vành 4 (Lõi)...] without explicit opts.order!
    var firstTxt = rawLayers[0] ? ((rawLayers[0].badge || '') + ' ' + (rawLayers[0].label || '') + ' ' + (rawLayers[0].title || '')) : '';
    var lastTxt = rawLayers.length > 1 ? ((rawLayers[rawLayers.length - 1].badge || '') + ' ' + (rawLayers[rawLayers.length - 1].label || '') + ' ' + (rawLayers[rawLayers.length - 1].title || '')) : '';
    var firstLooksCore = /\blõi\b|\bcore\b|trong\s*cùng|\bm0\b|kernel/i.test(firstTxt);
    var autoOuterFirst = !firstLooksCore && (
      /\bngoài\b|mạng\s*biên|\bouter\b|perimeter|waf\b/i.test(firstTxt) ||
      /\blõi\b|\bcore\b|trong\s*cùng|trung\s*tâm/i.test(lastTxt)
    );
    var isOuterFirst = opts.order === 'outer-first' || (opts.order !== 'inner-first' && autoOuterFirst);
    var layers = isOuterFirst ? rawLayers.slice() : rawLayers.slice().reverse();
    var n = layers.length;

    var W = 540, H = 360;
    host.innerHTML = '';
    var svg = svgEl('svg', {
      'data-vendor-viz': 'metaphor',
      viewBox: '0 0 ' + W + ' ' + H,
      style: 'width:100%;height:auto;aspect-ratio:540/360;max-height:100%;display:block;flex:0 0 auto;',
    });
    host.appendChild(svg);

    var topStart = opts.title ? 34 : 14;
    if (opts.title) {
      svg.appendChild(svgEl('text', {
        x: W / 2, y: 21, 'text-anchor': 'middle', fill: tk.ink,
        'font-size': 13.5, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
      }, clipWords(opts.title, 46)));
    }

    // Geometry: each enclosing layer reserves a clean dedicated header band above the next inner tray!
    var stepX = n === 4 ? 22 : n === 3 ? 28 : 42;
    var stepY = n === 4 ? 58 : n === 3 ? 68 : 82;
    var padBottom = n === 4 ? 12 : 16;

    var layerGroups = [];
    for (var i = 0; i < n; i++) {
      var item = layers[i];
      var col = resolveColor(item.color, tk, n - 1 - i);
      var x = 14 + i * stepX;
      var y = topStart + i * stepY;
      var w = W - 28 - i * stepX * 2;
      var h = (H - 12 - topStart) - i * (stepY + padBottom);
      var cx = x + w / 2;
      var cy = y + h / 2;
      var isCore = i === n - 1;

      var g = svgEl('g', { style: 'opacity:0;transform-origin:' + cx.toFixed(1) + 'px ' + cy.toFixed(1) + 'px;' });
      var fillTint = tk.dark
        ? (isCore ? hexAlpha(col, 0.22) : hexAlpha(col, 0.09 + i * 0.03))
        : (isCore ? hexAlpha(col, 0.14) : hexAlpha(col, 0.06 + i * 0.025));

      var rect = svgEl('rect', {
        x: x, y: y, width: w, height: h, rx: 16 - i * 2,
        fill: fillTint, stroke: col, 'stroke-width': isCore ? 2.6 : 2,
      });
      g.appendChild(rect);

      // Subtle inner solid backing strip for crisp header legibility
      var badgeText = item.badge ? String(item.badge).trim() : '';
      var labelStartX = x + 16;
      if (badgeText) {
        var bw = Math.min(118, Math.max(46, badgeText.length * 7.6 + 18));
        g.appendChild(svgEl('rect', {
          x: x + 14, y: y + 12, width: bw, height: 22, rx: 11,
          fill: col,
        }));
        g.appendChild(svgEl('text', {
          x: x + 14 + bw / 2, y: y + 26.5, 'text-anchor': 'middle',
          fill: '#FFFFFF', 'font-size': 11, 'font-weight': 800,
          'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
        }, clipWords(badgeText, 14)));
        labelStartX = x + 22 + bw;
      }

      // Layer title in dedicated header band (or centered inside core)
      var itemLabel = item.label || item.title || item.name || '';
      var itemSub = item.sub || item.detail || item.desc || '';
      if (!isCore) {
        var availChars = Math.max(16, Math.floor((x + w - labelStartX - 24) / 7.8));
        g.appendChild(svgEl('text', {
          x: labelStartX, y: y + 27, 'text-anchor': 'start', fill: tk.ink,
          'font-size': 14, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
        }, clipWords(itemLabel, availChars)));

        if (itemSub) {
          var subChars = Math.max(22, Math.floor((w - 32) / 6.7));
          g.appendChild(svgEl('text', {
            x: x + 16, y: y + 48, 'text-anchor': 'start', fill: tk.sub,
            'font-size': 12.2, 'font-weight': 600, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
          }, clipWords(itemSub, subChars)));
        }
      } else {
        // Core layer: center vertically in remaining spacious interior
        var coreTopY = y + (badgeText ? 54 : 38);
        var coreTitleLines = wrapLines(itemLabel, Math.max(18, Math.floor((w - 36) / 8.2)), 2);
        for (var tl = 0; tl < coreTitleLines.length; tl++) {
          g.appendChild(svgEl('text', {
            x: cx, y: coreTopY + tl * 20, 'text-anchor': 'middle', fill: tk.ink,
            'font-size': 15.5, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
          }, coreTitleLines[tl]));
        }
        if (itemSub) {
          var subY = coreTopY + coreTitleLines.length * 20 + 6;
          var coreSubLines = wrapLines(itemSub, Math.max(24, Math.floor((w - 36) / 6.8)), 2);
          for (var sl = 0; sl < coreSubLines.length; sl++) {
            g.appendChild(svgEl('text', {
              x: cx, y: subY + sl * 17, 'text-anchor': 'middle', fill: tk.sub,
              'font-size': 12.8, 'font-weight': 600, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
            }, coreSubLines[sl]));
          }
        }
      }

      svg.appendChild(g);
      layerGroups.push({ g: g, rect: rect, col: col, idxFromCore: n - 1 - i, idxFromOuter: i });
    }

    var inward = opts.direction === 'inward';
    function setProgress(p) {
      var clamped = clamp01(p);
      for (var i = 0; i < layerGroups.length; i++) {
        var lg = layerGroups[i];
        var seqIdx = inward ? lg.idxFromOuter : lg.idxFromCore;
        var start = 0.06 + (seqIdx / Math.max(1, n)) * 0.48;
        var local = easeOutCubic((clamped - start) / 0.24);
        lg.g.style.opacity = local.toFixed(3);
        var sc = 0.92 + 0.08 * local;
        lg.g.style.transform = 'scale(' + sc.toFixed(4) + ')';
        var isActive = clamped >= start && clamped < start + 0.26;
        lg.rect.setAttribute('stroke-width', isActive ? '3.2' : (lg.idxFromCore === 0 ? '2.6' : '2'));
      }
    }

    setProgress(0.85);
    return { setProgress: setProgress };
  }

  /**
   * 9. MetaphorViz.gaugeMeter(target, opts)
   * Qualitative OR quantitative animated dial speedometer with colored zones, pivoting needle & live readout.
   * Works cleanly even in strict-source mode with ZERO invented numbers!
   *
   * opts: {
   *   title?: string,
   *   startValue?: number (0..100, default 18),
   *   endValue?: number (0..100, default 84),
   *   startLabel?: string,
   *   endLabel?: string,
   *   statusText?: string,
   *   zones?: [{ label, color }], // 3 zones from left to right
   *   dark?: boolean
   * }
   */
  function gaugeMeter(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {} };
    opts = opts || {};
    var tk = tokens(opts);

    var startVal = typeof opts.startValue === 'number' ? Math.max(4, Math.min(96, opts.startValue)) : 18;
    var endVal = typeof opts.endValue === 'number' ? Math.max(4, Math.min(96, opts.endValue)) : 84;
    var zones = Array.isArray(opts.zones) && opts.zones.length >= 2
      ? opts.zones.slice(0, 3)
      : [
          { label: 'Ổn định / Nhanh', color: 'green' },
          { label: 'Cảnh báo', color: 'amber' },
          { label: 'Quá tải / Rủi ro', color: 'red' },
        ];

    var W = 520, H = 340;
    var cx = W / 2, cy = 216, R = 136;

    host.innerHTML = '';
    var svg = svgEl('svg', {
      'data-vendor-viz': 'metaphor',
      viewBox: '0 0 ' + W + ' ' + H,
      style: 'width:100%;height:auto;aspect-ratio:520/340;max-height:100%;display:block;flex:0 0 auto;',
    });
    host.appendChild(svg);

    if (opts.title) {
      svg.appendChild(svgEl('text', {
        x: cx, y: 24, 'text-anchor': 'middle', fill: tk.ink,
        'font-size': 14, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
      }, clipWords(opts.title, 44)));
    }

    function polar(deg, radius) {
      var rad = (deg * Math.PI) / 180;
      return { x: cx + Math.cos(rad) * radius, y: cy + Math.sin(rad) * radius };
    }

    function arcPath(startDeg, endDeg, radius) {
      var p1 = polar(startDeg, radius);
      var p2 = polar(endDeg, radius);
      var largeArc = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
      return 'M ' + p1.x.toFixed(1) + ' ' + p1.y.toFixed(1) + ' A ' + radius + ' ' + radius + ' 0 ' + largeArc + ' 1 ' + p2.x.toFixed(1) + ' ' + p2.y.toFixed(1);
    }

    // Track backdrop arc
    svg.appendChild(svgEl('path', {
      d: arcPath(180, 360, R),
      fill: 'none', stroke: tk.border, 'stroke-width': 26, 'stroke-linecap': 'round', opacity: 0.35,
    }));

    // Colored zones across 180..360 deg
    var zCount = zones.length;
    var span = 180 / zCount;
    var zonePaths = [];
    for (var i = 0; i < zCount; i++) {
      var z = zones[i];
      var col = resolveColor(z.color, tk, i);
      var a1 = 180 + i * span + (i > 0 ? 2 : 0);
      var a2 = 180 + (i + 1) * span - (i < zCount - 1 ? 2 : 0);
      var pEl = svgEl('path', {
        d: arcPath(a1, a2, R),
        fill: 'none', stroke: col, 'stroke-width': 24, 'stroke-linecap': 'butt', opacity: 0.78,
      });
      svg.appendChild(pEl);
      zonePaths.push({ el: pEl, minVal: (i / zCount) * 100, maxVal: ((i + 1) / zCount) * 100, col: col, label: z.label || '' });

      // Outer zone label positioned cleanly around arc
      var midDeg = (a1 + a2) / 2;
      var lp = polar(midDeg, R + 32);
      var anchor = midDeg < 245 ? 'end' : midDeg > 295 ? 'start' : 'middle';
      var lx = Math.max(16, Math.min(W - 16, lp.x + (anchor === 'end' ? 14 : anchor === 'start' ? -14 : 0)));
      var ly = Math.max(46, Math.min(cy - 6, lp.y));
      svg.appendChild(svgEl('text', {
        x: lx.toFixed(1), y: ly.toFixed(1), 'text-anchor': anchor, fill: col,
        'font-size': 12.2, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
      }, clipWords(z.label || '', 18)));
    }

    // Precision tick marks inside arc
    for (var t = 0; t <= 10; t++) {
      var td = 180 + t * 18;
      var tp1 = polar(td, R - 18);
      var tp2 = polar(td, R - (t % 5 === 0 ? 28 : 23));
      svg.appendChild(svgEl('line', {
        x1: tp1.x.toFixed(1), y1: tp1.y.toFixed(1),
        x2: tp2.x.toFixed(1), y2: tp2.y.toFixed(1),
        stroke: tk.muted, 'stroke-width': t % 5 === 0 ? 2.2 : 1.2, opacity: 0.7,
      }));
    }

    // Pivoting sculpted needle
    var needleGroup = svgEl('g', { transform: 'rotate(-90 ' + cx + ' ' + cy + ')' });
    needleGroup.appendChild(svgEl('polygon', {
      points: (cx - 6) + ',' + (cy + 8) + ' ' + (cx + 6) + ',' + (cy + 8) + ' ' + cx + ',' + (cy - R + 18),
      fill: tk.ink,
    }));
    svg.appendChild(needleGroup);
    svg.appendChild(svgEl('circle', { cx: cx, cy: cy, r: 12, fill: tk.cardBg, stroke: tk.accent, 'stroke-width': 3.5 }));
    svg.appendChild(svgEl('circle', { cx: cx, cy: cy, r: 4.5, fill: tk.accent }));

    // Bottom live status readout box
    var boxX = 56, boxY = 246, boxW = W - 112, boxH = 80;
    var readoutBox = svgEl('rect', {
      x: boxX, y: boxY, width: boxW, height: boxH, rx: 14,
      fill: tk.cardBg, stroke: tk.border, 'stroke-width': 1.8,
    });
    svg.appendChild(readoutBox);

    var stateDot = svgEl('circle', { cx: boxX + 24, cy: boxY + 29, r: 6, fill: tk.good });
    svg.appendChild(stateDot);

    var mainReadout = svgEl('text', {
      x: boxX + 40, y: boxY + 34, 'text-anchor': 'start', fill: tk.ink,
      'font-size': 15, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
    }, clipWords(opts.startLabel || zones[0].label || '', 34));
    svg.appendChild(mainReadout);

    var subReadout = svgEl('text', {
      x: boxX + 40, y: boxY + 58, 'text-anchor': 'start', fill: tk.sub,
      'font-size': 12.5, 'font-weight': 600, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
    }, clipWords(opts.statusText || '', 44));
    svg.appendChild(subReadout);

    function setProgress(p) {
      var clamped = clamp01(p);
      var sweep = easeOutCubic((clamped - 0.14) / 0.56);
      var curVal = startVal + (endVal - startVal) * sweep;
      var deg = -90 + (curVal / 100) * 180;
      needleGroup.setAttribute('transform', 'rotate(' + deg.toFixed(1) + ' ' + cx + ' ' + cy + ')');

      var activeZone = zonePaths[0];
      for (var i = 0; i < zonePaths.length; i++) {
        var zp = zonePaths[i];
        var hit = curVal >= zp.minVal && (curVal <= zp.maxVal || i === zonePaths.length - 1);
        zp.el.setAttribute('opacity', hit ? '1' : '0.35');
        zp.el.setAttribute('stroke-width', hit ? '28' : '22');
        if (hit) activeZone = zp;
      }

      if (activeZone) {
        stateDot.setAttribute('fill', activeZone.col);
        readoutBox.setAttribute('stroke', activeZone.col);
      }

      var showEnd = sweep >= 0.52;
      var labelNow = showEnd
        ? (opts.endLabel || (activeZone && activeZone.label) || '')
        : (opts.startLabel || (activeZone && activeZone.label) || '');
      mainReadout.textContent = clipWords(labelNow, 34);
      if (opts.startLabel && opts.endLabel && !opts.statusText) {
        subReadout.textContent = clipWords(
          showEnd ? ('Chuyển từ: ' + opts.startLabel + ' → ' + opts.endLabel) : ('Trạng thái ban đầu: ' + opts.startLabel),
          46
        );
      }
    }

    setProgress(0.85);
    return { setProgress: setProgress };
  }

  /**
   * 10. MetaphorViz.splitArena(target, opts)
   * Responsive contrasting A ↔ B visual arena with vector icons, highlight pills & sequential reveals.
   * Auto-stacks cleanly in 9:16 portrait with crisp legible typography!
   */
  function splitArena(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {} };
    opts = opts || {};
    var tk = tokens(opts);
    var left = opts.left || { title: 'Trạng thái A', points: [] };
    var right = opts.right || { title: 'Trạng thái B', points: [] };
    var rawCenter = String(opts.centerLabel || '↔').trim() || '↔';
    var centerLabel = rawCenter.length <= 16 ? rawCenter : clipWords(rawCenter, 16);
    var isShortCenter = centerLabel.length <= 3;

    host.innerHTML = '';
    var wrap = document.createElement('div');
    wrap.setAttribute('data-vendor-viz', 'metaphor');
    wrap.className = 'mv-split-arena';
    wrap.style.cssText =
      'width:100%;display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:stretch;gap:12px;' +
      'font-family:Be Vietnam Pro,system-ui,sans-serif;';

    // Inject lightweight responsive style once for portrait stacking
    if (!document.getElementById('mv-split-arena-css')) {
      var st = document.createElement('style');
      st.id = 'mv-split-arena-css';
      st.textContent =
        '@media (max-aspect-ratio: 1/1){.mv-split-arena{grid-template-columns:1fr !important;gap:10px !important;}.mv-split-center{margin:0 auto !important;}}';
      document.head.appendChild(st);
    }

    var rowEls = [];
    function buildSide(side, fallbackIdx) {
      var col = resolveColor(side.color, tk, fallbackIdx);
      var box = document.createElement('div');
      box.style.cssText =
        'display:flex;flex-direction:column;gap:10px;padding:14px 16px;border-radius:14px;' +
        'background:' + tk.cardBg + ';border:1.5px solid ' + tk.border + ';border-top:4px solid ' + col + ';opacity:0;';

      var head = document.createElement('div');
      head.style.cssText = 'display:flex;align-items:center;gap:10px;';
      var iconWrap = document.createElement('div');
      iconWrap.style.cssText =
        'width:36px;height:36px;border-radius:10px;display:flex;align-items:center;justify-content:center;flex-shrink:0;' +
        'background:' + hexAlpha(col, tk.dark ? 0.18 : 0.12) + ';border:1px solid ' + hexAlpha(col, 0.35) + ';';
      iconWrap.innerHTML = renderGlyphSvgHtml(side.icon || side.title, col, 20);
      head.appendChild(iconWrap);

      var titleWrap = document.createElement('div');
      titleWrap.style.cssText = 'min-width:0;flex:1;';
      titleWrap.innerHTML =
        (side.badge
          ? '<div style="font-size:10.5px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:' + col + ';margin-bottom:2px;">' + escHtml(side.badge) + '</div>'
          : '') +
        '<div style="font-size:15.5px;font-weight:800;color:' + tk.ink + ';line-height:1.25;">' + escHtml(side.title || '') + '</div>';
      head.appendChild(titleWrap);
      box.appendChild(head);

      if (side.metric) {
        var met = document.createElement('div');
        met.style.cssText =
          'display:inline-flex;align-self:flex-start;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:800;' +
          'color:' + col + ';background:' + hexAlpha(col, tk.dark ? 0.16 : 0.1) + ';border:1px solid ' + hexAlpha(col, 0.32) + ';';
        met.textContent = String(side.metric);
        box.appendChild(met);
      }

      var list = document.createElement('div');
      list.style.cssText = 'display:flex;flex-direction:column;gap:8px;margin-top:2px;';
      var pts = Array.isArray(side.points) ? side.points.slice(0, 4) : [];
      for (var i = 0; i < pts.length; i++) {
        var row = document.createElement('div');
        row.style.cssText =
          'display:flex;align-items:flex-start;gap:8px;padding:7px 9px;border-radius:8px;opacity:0;' +
          'background:' + tk.cardBgAlt + ';border-left:3px solid ' + col + ';font-size:13.2px;line-height:1.42;color:' + tk.ink + ';font-weight:500;';
        row.innerHTML = '<span style="color:' + col + ';font-weight:800;flex-shrink:0;">•</span><span>' + escHtml(pts[i]) + '</span>';
        list.appendChild(row);
        rowEls.push({ el: row, side: fallbackIdx, idx: i });
      }
      box.appendChild(list);
      return box;
    }

    var leftBox = buildSide(left, 0);
    var centerBadge = document.createElement('div');
    centerBadge.className = 'mv-split-center';
    centerBadge.style.cssText =
      'align-self:center;border-radius:999px;display:flex;align-items:center;justify-content:center;' +
      (isShortCenter
        ? 'width:42px;height:42px;font-size:14px;'
        : 'min-width:42px;height:32px;padding:0 12px;white-space:nowrap;font-size:11.5px;letter-spacing:0.04em;') +
      'font-weight:900;color:' + (tk.dark ? '#0B1120' : '#FFFFFF') + ';background:' + tk.accent + ';' +
      'box-shadow:0 4px 14px ' + hexAlpha(tk.accent, 0.35) + ';opacity:0;flex-shrink:0;';
    centerBadge.textContent = centerLabel;
    var rightBox = buildSide(right, 1);

    wrap.appendChild(leftBox);
    wrap.appendChild(centerBadge);
    wrap.appendChild(rightBox);
    host.appendChild(wrap);

    function setProgress(p) {
      var clamped = clamp01(p);
      var lA = easeOutCubic((clamped - 0.04) / 0.22);
      leftBox.style.opacity = lA.toFixed(3);
      leftBox.style.transform = 'translateX(' + ((1 - lA) * -14).toFixed(1) + 'px)';

      var cA = easeOutCubic((clamped - 0.22) / 0.16);
      centerBadge.style.opacity = cA.toFixed(3);
      centerBadge.style.transform = 'scale(' + (0.65 + 0.35 * cA).toFixed(3) + ')';

      var rA = easeOutCubic((clamped - 0.30) / 0.22);
      rightBox.style.opacity = rA.toFixed(3);
      rightBox.style.transform = 'translateX(' + ((1 - rA) * 14).toFixed(1) + 'px)';

      for (var i = 0; i < rowEls.length; i++) {
        var r = rowEls[i];
        var base = r.side === 0 ? 0.14 : 0.40;
        var a = easeOutCubic((clamped - (base + r.idx * 0.09)) / 0.16);
        r.el.style.opacity = a.toFixed(3);
        r.el.style.transform = 'translateY(' + ((1 - a) * 8).toFixed(1) + 'px)';
      }
    }

    setProgress(0.85);
    return { setProgress: setProgress };
  }

  /**
   * 11. MetaphorViz.entityFlow(target, opts)
   * Illustrated entity-to-entity value/signal circulation using real vector icons, exact border-anchored
   * curved arrows, animated flowing coins/packets, and an optional dashed scope boundary!
   */
  function entityFlow(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {} };
    opts = opts || {};
    var tk = tokens(opts);

    var rawNodes = Array.isArray(opts.nodes) && opts.nodes.length
      ? opts.nodes.slice(0, 4)
      : [
          { id: 'a', label: 'Chủ thể phát hành', icon: 'bank', color: 'blue' },
          { id: 'b', label: 'Trung gian lưu thông', icon: 'building', color: 'amber' },
          { id: 'c', label: 'Người sử dụng', icon: 'users', color: 'green' },
        ];
    var rawEdges = Array.isArray(opts.edges) && opts.edges.length ? opts.edges.slice(0, 5) : [];
    var n = rawNodes.length;
    if (!rawEdges.length && n >= 2) {
      for (var ai = 0; ai < n - 1; ai++) {
        rawEdges.push({
          from: String(rawNodes[ai].id || ('n' + ai)),
          to: String(rawNodes[ai + 1].id || ('n' + (ai + 1))),
        });
      }
    }
    var requestedLayout = opts.layout || (n === 3 ? 'triangle' : n === 4 ? 'grid' : 'horizontal');
    host.style.width = host.style.width || '100%';

    var lastP = 0.85;
    var activeSetProgress = function () {};

    function checkIsPortrait() {
      try {
        if (typeof global.innerWidth === 'number' && typeof global.innerHeight === 'number' && global.innerWidth > 0) {
          return global.innerHeight > global.innerWidth;
        }
      } catch (_) {}
      return false;
    }

    function buildDiagram(isPortrait) {
      // On 16:9 landscape, honor layout:'horizontal' even for 4 nodes (wide 1x4 pipeline);
      // on 9:16 portrait, automatically fold 4-node horizontal pipelines into a readable 2x2 serpentine grid!
      var layout = requestedLayout === 'horizontal' && n === 4 && isPortrait ? 'serpentine' : requestedLayout;
      var isWideHoriz = layout === 'horizontal' && n >= 3;
      var W = layout === 'horizontal' && n === 4 ? 860 : isWideHoriz ? 700 : 560;
      var H = layout === 'horizontal' ? (opts.title ? 218 : 198) : 350;

      var capH = 0;
      try {
        var selfCs = global.getComputedStyle ? global.getComputedStyle(host) : null;
        var selfMaxH = selfCs ? parseFloat(selfCs.maxHeight) : NaN;
        var parEl = host.parentElement;
        var parCs = parEl && global.getComputedStyle ? global.getComputedStyle(parEl) : null;
        var parMaxH = parCs ? parseFloat(parCs.maxHeight) : NaN;
        if (Number.isFinite(selfMaxH) && selfMaxH > 60 && selfMaxH < 2000) {
          capH = selfMaxH - 6;
        } else if (Number.isFinite(parMaxH) && parMaxH > 60 && parMaxH < 2000) {
          var parPadV = parCs ? (parseFloat(parCs.paddingTop) || 0) + (parseFloat(parCs.paddingBottom) || 0) : 0;
          capH = Math.max(60, parMaxH - parPadV - 8);
        } else if (host.clientHeight > 70 && host.clientHeight < 1200) {
          capH = host.clientHeight - 4;
        }
      } catch (_) {}

      var maxHeightCss = capH > 60 ? capH.toFixed(0) + 'px' : '100%';
      var maxWidthCss = capH > 60 ? Math.round(capH * (W / H)) + 'px' : '100%';

      host.innerHTML = '';
      var svg = svgEl('svg', {
        'data-vendor-viz': 'metaphor',
        viewBox: '0 0 ' + W + ' ' + H,
        style:
          'width:100%;max-width:' +
          maxWidthCss +
          ';height:auto;aspect-ratio:' +
          W +
          '/' +
          H +
          ';max-height:' +
          maxHeightCss +
          ';display:block;flex:0 0 auto;margin:0 auto;',
      });
      host.appendChild(svg);

      var uid = 'ef_' + Math.random().toString(36).slice(2, 7);
      var defs = svgEl('defs');
      svg.appendChild(defs);

      function ensureLocalMarker(col, idx) {
        var mid = uid + '_m' + idx;
        var m = svgEl('marker', {
          id: mid, viewBox: '0 0 10 10', refX: 8.5, refY: 5,
          markerWidth: 6.5, markerHeight: 6.5, orient: 'auto-start-reverse',
        });
        m.appendChild(svgEl('path', { d: 'M 1 1.5 L 9 5 L 1 8.5 z', fill: col }));
        defs.appendChild(m);
        return mid;
      }

      if (opts.title) {
        svg.appendChild(svgEl('text', {
          x: W / 2, y: 20, 'text-anchor': 'middle', fill: tk.ink,
          'font-size': 13.5, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
        }, clipWords(opts.title, 54)));
      }

      // Compute clean, non-overlapping node positions
      var cardW = layout === 'horizontal' && n === 4 ? 158 : n === 4 ? 174 : n === 3 && layout === 'horizontal' ? 168 : 164;
      var cardH = layout === 'horizontal' ? 104 : n === 4 ? 96 : 102;
      var topOff = opts.title ? 16 : 0;
      var coords = [];
      if (n === 2) {
        var cy2 = layout === 'horizontal' ? 104 + topOff * 0.6 : 176 + topOff * 0.5;
        coords = [
          { cx: 118, cy: cy2 },
          { cx: W - 118, cy: cy2 },
        ];
      } else if (n === 3 && layout === 'horizontal') {
        var cy3 = 114 + topOff * 0.6;
        coords = [
          { cx: 108, cy: cy3 },
          { cx: W / 2, cy: cy3 },
          { cx: W - 108, cy: cy3 },
        ];
      } else if (n === 4 && layout === 'horizontal') {
        var cy4 = 118 + topOff * 0.65;
        coords = [
          { cx: 97, cy: cy4 },
          { cx: 319, cy: cy4 },
          { cx: 541, cy: cy4 },
          { cx: 763, cy: cy4 },
        ];
      } else if (n === 3) {
        // Triangle (spacious for circulation/issuance flows)
        coords = [
          { cx: 280, cy: 84 + topOff },
          { cx: 118, cy: 266 + topOff * 0.3 },
          { cx: 442, cy: 266 + topOff * 0.3 },
        ];
      } else if (layout === 'hub') {
        coords = [
          { cx: 280, cy: 178 + topOff * 0.4 },
          { cx: 280, cy: 66 + topOff },
          { cx: 102, cy: 274 },
          { cx: 458, cy: 274 },
        ];
      } else {
        // Check if edges link node[1] -> node[2] sequentially without branching node[0] -> node[2]:
        // if sequential (or layout === 'serpentine'), place node[2] at bottom-right & node[3] at bottom-left so arrows flow clockwise with ZERO diagonal crossing!
        var id0 = String(rawNodes[0].id || 'n0');
        var id1 = String(rawNodes[1].id || 'n1');
        var id2 = String(rawNodes[2].id || 'n2');
        var has1to2 = rawEdges.some(function (e) { return String(e.from) === id1 && String(e.to) === id2; });
        var has0to2 = rawEdges.some(function (e) { return String(e.from) === id0 && String(e.to) === id2; });
        var useSerpentine = layout === 'serpentine' || (has1to2 && !has0to2);
        coords = useSerpentine
          ? [
              { cx: 132, cy: 96 + topOff },
              { cx: 428, cy: 96 + topOff },
              { cx: 428, cy: 266 },
              { cx: 132, cy: 266 },
            ]
          : [
              { cx: 132, cy: 96 + topOff },
              { cx: 428, cy: 96 + topOff },
              { cx: 132, cy: 266 },
              { cx: 428, cy: 266 },
            ];
      }

      var nodeMap = {};
      var nodeGeoms = [];
      for (var i = 0; i < n; i++) {
        var nd = rawNodes[i];
        var pt = coords[i];
        var rawTone = nd.color || nd.tone;
        var col = resolveColor(rawTone, tk, i);
        var nodeTitle = nd.label || nd.title || nd.name || nd.heading || '';
        var nodeSub = nd.sub || nd.sublabel || nd.desc || nd.note || nd.detail || '';
        var geom = {
          id: String(nd.id || ('n' + i)),
          label: nodeTitle,
          sub: nodeSub,
          icon: nd.icon || nodeTitle || '',
          rawTone: rawTone,
          col: col,
          cx: pt.cx,
          cy: pt.cy,
          x: pt.cx - cardW / 2,
          y: pt.cy - cardH / 2,
          w: cardW,
          h: cardH,
        };
        nodeMap[geom.id] = geom;
        nodeGeoms.push(geom);
      }

      // Optional dashed scope boundary around selected nodeIds (drawn FIRST behind edges & nodes!)
      var boundaryGroup = null;
      if (opts.boundary && Array.isArray(opts.boundary.nodeIds) && opts.boundary.nodeIds.length) {
        var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (var bi = 0; bi < opts.boundary.nodeIds.length; bi++) {
          var bn = nodeMap[String(opts.boundary.nodeIds[bi])];
          if (!bn) continue;
          minX = Math.min(minX, bn.x);
          minY = Math.min(minY, bn.y);
          maxX = Math.max(maxX, bn.x + bn.w);
          maxY = Math.max(maxY, bn.y + bn.h);
        }
        if (minX < Infinity) {
          var bCol = resolveColor(opts.boundary.color || opts.boundary.tone || 'amber', tk, 2);
          var placeLabelBottom = minY > H * 0.38;
          var bx = Math.max(8, minX - 14);
          var by = Math.max(topOff + 14, minY - (placeLabelBottom ? 12 : 24));
          var bw = Math.min(W - 16 - bx, (maxX - minX) + 28);
          var bh = Math.min(H - 14 - by, (maxY - minY) + (placeLabelBottom ? 30 : 36));
          boundaryGroup = svgEl('g', { style: 'opacity:0;' });
          boundaryGroup.appendChild(svgEl('rect', {
            x: bx, y: by, width: bw, height: bh, rx: 16,
            fill: hexAlpha(bCol, tk.dark ? 0.07 : 0.05),
            stroke: bCol, 'stroke-width': 2, 'stroke-dasharray': '7 5',
          }));
          if (opts.boundary.label) {
            var blTxt = clipWords(opts.boundary.label, 28);
            var blW = Math.min(bw - 12, blTxt.length * 6.8 + 18);
            var pillX = placeLabelBottom ? (bx + bw / 2 - blW / 2) : (bx + 12);
            var pillY = placeLabelBottom ? (by + bh - 10) : (by - 10);
            boundaryGroup.appendChild(svgEl('rect', {
              x: pillX.toFixed(1), y: pillY.toFixed(1), width: blW.toFixed(1), height: 20, rx: 10, fill: bCol,
            }));
            boundaryGroup.appendChild(svgEl('text', {
              x: (pillX + blW / 2).toFixed(1), y: (pillY + 13.5).toFixed(1), 'text-anchor': 'middle', fill: '#FFFFFF',
              'font-size': 10.5, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
            }, blTxt));
          }
          svg.appendChild(boundaryGroup);
        }
      }

      // Exact rectangle-border intersection anchor so arrows NEVER dangle!
      function rectBorderPoint(box, tx, ty) {
        var dx = tx - box.cx;
        var dy = ty - box.cy;
        if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return { x: box.cx, y: box.cy };
        var hw = box.w / 2 + 2;
        var hh = box.h / 2 + 2;
        var sx = Math.abs(dx) > 0.01 ? hw / Math.abs(dx) : Infinity;
        var sy = Math.abs(dy) > 0.01 ? hh / Math.abs(dy) : Infinity;
        var s = Math.min(sx, sy);
        return { x: box.cx + dx * s, y: box.cy + dy * s };
      }

      function quadPt(p0, p1, p2, t) {
        var mt = 1 - t;
        return {
          x: mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x,
          y: mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y,
        };
      }

      // Draw edges + flowing particles layer
      var edgeLayer = svgEl('g');
      var edgeLabelLayer = svgEl('g');
      svg.appendChild(edgeLayer);
      var edgeRecs = [];
      for (var ei = 0; ei < rawEdges.length; ei++) {
        var ed = rawEdges[ei];
        var a = nodeMap[String(ed.from)];
        var b = nodeMap[String(ed.to)];
        if (!a || !b || a === b) continue;
        var eCol = resolveColor(ed.color || ed.tone || a.rawTone, tk, ei);
        var midId = ensureLocalMarker(eCol, ei);

        // Perpendicular curve offset (keeps parallel/reverse edges cleanly separated)
        var dx = b.cx - a.cx, dy = b.cy - a.cy;
        var dist = Math.hypot(dx, dy) || 1;
        var nx = -dy / dist, ny = dx / dist;
        var hasReverse = rawEdges.some(function (o, oi) {
          return oi !== ei && String(o.from) === String(ed.to) && String(o.to) === String(ed.from);
        });
        var isHorizPair = Math.abs(dy) < 12;
        var curveMag = hasReverse ? 28 : (isHorizPair ? (dx > 0 ? -12 : 12) : 14);
        var ctrl = {
          x: (a.cx + b.cx) / 2 + nx * curveMag,
          y: (a.cy + b.cy) / 2 + ny * curveMag,
        };
        var pStart = rectBorderPoint(a, ctrl.x, ctrl.y);
        var pEnd = rectBorderPoint(b, ctrl.x, ctrl.y);
        var dStr = 'M ' + pStart.x.toFixed(1) + ' ' + pStart.y.toFixed(1) + ' Q ' + ctrl.x.toFixed(1) + ' ' + ctrl.y.toFixed(1) + ' ' + pEnd.x.toFixed(1) + ' ' + pEnd.y.toFixed(1);

        var pathEl = svgEl('path', {
          d: dStr, fill: 'none', stroke: eCol, 'stroke-width': 2.6,
          'stroke-linecap': 'round', 'marker-end': 'url(#' + midId + ')',
        });
        if (ed.dashed) pathEl.setAttribute('stroke-dasharray', '6 5');
        edgeLayer.appendChild(pathEl);

        var approxLen = Math.hypot(pEnd.x - pStart.x, pEnd.y - pStart.y) * 1.15;
        try { approxLen = Math.max(20, pathEl.getTotalLength()); } catch (_) {}
        if (!ed.dashed) {
          pathEl.setAttribute('stroke-dasharray', approxLen.toFixed(1));
          pathEl.setAttribute('stroke-dashoffset', approxLen.toFixed(1));
          // Suppress native marker-end until the line physically reaches the destination (ZERO premature floating arrowheads!)
          pathEl.style.markerEnd = 'none';
          pathEl.style.opacity = '0';
        } else {
          pathEl.style.opacity = '0';
        }

        // Riding-tip arrowhead that leads the growing curve smoothly from source border to target border
        var tipArrow = !ed.dashed
          ? svgEl('polygon', { points: '-9,-4.6 1,0 -9,4.6', fill: eCol, style: 'display:none;' })
          : null;
        if (tipArrow) edgeLayer.appendChild(tipArrow);

        // Moving glowing coin/packet tokens
        var dot1 = svgEl('circle', { r: 4.8, fill: eCol, stroke: tk.cardBg, 'stroke-width': 1.5, opacity: 0 });
        var dot2 = svgEl('circle', { r: 3.4, fill: eCol, opacity: 0 });
        edgeLayer.appendChild(dot1);
        edgeLayer.appendChild(dot2);

        // Edge label pill — lifts cleanly ABOVE horizontal gaps when wider than inter-card clearance!
        var lblGroup = null;
        var liftAboveCards = false;
        if (ed.label) {
          var mp = quadPt(pStart, ctrl, pEnd, 0.5);
          var txt = clipWords(ed.label, 18);
          var pw = Math.max(54, txt.length * 6.8 + 16);
          var clearHorizGap = Math.abs(pEnd.x - pStart.x);
          liftAboveCards = isHorizPair && !hasReverse && pw > clearHorizGap - 10;
          var pillCy = liftAboveCards ? Math.max(18, Math.min(a.y, b.y) - 18) : mp.y;
          lblGroup = svgEl('g', { style: 'opacity:0;' });
          if (liftAboveCards) {
            lblGroup.appendChild(svgEl('line', {
              x1: mp.x.toFixed(1),
              y1: (pillCy + 11).toFixed(1),
              x2: mp.x.toFixed(1),
              y2: (mp.y - 3).toFixed(1),
              stroke: eCol,
              'stroke-width': 1.2,
              'stroke-dasharray': '3 3',
              'stroke-opacity': 0.65,
            }));
          }
          lblGroup.appendChild(svgEl('rect', {
            x: (mp.x - pw / 2).toFixed(1), y: (pillCy - 11).toFixed(1), width: pw.toFixed(1), height: 22, rx: 11,
            fill: tk.cardBg, stroke: eCol, 'stroke-width': 1.3,
          }));
          lblGroup.appendChild(svgEl('text', {
            x: mp.x.toFixed(1), y: (pillCy + 3.8).toFixed(1), 'text-anchor': 'middle', fill: eCol,
            'font-size': 10.8, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
          }, txt));
          edgeLabelLayer.appendChild(lblGroup);
        }

        edgeRecs.push({
          pathEl: pathEl, tipArrow: tipArrow, dashed: Boolean(ed.dashed), len: approxLen,
          p0: pStart, p1: ctrl, p2: pEnd, dot1: dot1, dot2: dot2, lblGroup: lblGroup,
          inlinePill: Boolean(ed.label && !liftAboveCards),
        });
      }

      // Draw illustrated entity nodes ON TOP of edge endpoints, then edge labels ON TOP of everything
      var nodeGroups = [];
      for (var ni = 0; ni < nodeGeoms.length; ni++) {
        var gNode = nodeGeoms[ni];
        var ng = svgEl('g', { style: 'opacity:0;transform-origin:' + gNode.cx + 'px ' + gNode.cy + 'px;' });
        ng.appendChild(svgEl('rect', {
          x: gNode.x, y: gNode.y, width: gNode.w, height: gNode.h, rx: 14,
          fill: tk.cardBg, stroke: gNode.col, 'stroke-width': 2.2,
        }));
        // Circular vector icon medallion
        var iconY = gNode.y + 25;
        ng.appendChild(svgEl('circle', {
          cx: gNode.cx, cy: iconY, r: 16.5,
          fill: hexAlpha(gNode.col, tk.dark ? 0.2 : 0.12),
          stroke: hexAlpha(gNode.col, 0.45), 'stroke-width': 1.3,
        }));
        appendGlyphToSvg(ng, gNode.icon, gNode.cx, iconY, gNode.col, 18.5);

        // Node title (1-2 clean lines)
        var titleLines = wrapLines(gNode.label, 19, 2);
        var ty = gNode.y + (titleLines.length === 1 && gNode.sub ? 61 : titleLines.length >= 2 && gNode.sub ? 56 : 63);
        for (var tl = 0; tl < titleLines.length; tl++) {
          ng.appendChild(svgEl('text', {
            x: gNode.cx, y: ty + tl * 15, 'text-anchor': 'middle', fill: tk.ink,
            'font-size': 12.8, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
          }, titleLines[tl]));
        }
        if (gNode.sub) {
          var subY = ty + Math.max(1, titleLines.length) * 15 + 2.5;
          if (subY <= gNode.y + gNode.h - 6) {
            ng.appendChild(svgEl('text', {
              x: gNode.cx, y: subY, 'text-anchor': 'middle', fill: tk.sub,
              'font-size': 10.8, 'font-weight': 600, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
            }, clipWords(gNode.sub, 22)));
          }
        }
        svg.appendChild(ng);
        nodeGroups.push(ng);
      }
      svg.appendChild(edgeLabelLayer);

      activeSetProgress = function (p) {
        var clamped = clamp01(p);
        lastP = clamped;
        // 1. Entities appear first (0.04..0.28)
        for (var i = 0; i < nodeGroups.length; i++) {
          var a = easeOutCubic((clamped - (0.04 + i * 0.06)) / 0.18);
          nodeGroups[i].style.opacity = a.toFixed(3);
          nodeGroups[i].style.transform = 'scale(' + (0.9 + 0.1 * a).toFixed(3) + ')';
        }
        // 2. Scope boundary fades in (0.20..0.36)
        if (boundaryGroup) {
          boundaryGroup.style.opacity = easeOutCubic((clamped - 0.20) / 0.16).toFixed(3);
        }
        // 3. Edges draw AFTER entities (0.26..0.54) with riding-tip arrowhead + flowing tokens (0.44..1.00)
        for (var ei = 0; ei < edgeRecs.length; ei++) {
          var er = edgeRecs[ei];
          var eStart = 0.26 + ei * 0.07;
          var draw = easeOutCubic((clamped - eStart) / 0.22);
          if (er.dashed) {
            er.pathEl.style.opacity = draw.toFixed(3);
          } else if (draw <= 0.02) {
            er.pathEl.style.opacity = '0';
            er.pathEl.style.markerEnd = 'none';
            er.pathEl.setAttribute('stroke-dashoffset', er.len.toFixed(1));
            if (er.tipArrow) er.tipArrow.style.display = 'none';
          } else {
            er.pathEl.style.opacity = '1';
            er.pathEl.setAttribute('stroke-dashoffset', (er.len * (1 - draw)).toFixed(1));
            if (draw >= 0.96) {
              // Arrived at target border: seamless handoff to native marker-end
              er.pathEl.style.markerEnd = '';
              if (er.tipArrow) er.tipArrow.style.display = 'none';
            } else {
              // Still drawing: keep native marker-end hidden & ride tip arrowhead right at the growing end!
              er.pathEl.style.markerEnd = 'none';
              if (er.tipArrow) {
                var tipPt = quadPt(er.p0, er.p1, er.p2, draw);
                var prevPt = quadPt(er.p0, er.p1, er.p2, Math.max(0, draw - 0.04));
                var nextPt = quadPt(er.p0, er.p1, er.p2, Math.min(1, draw + 0.02));
                var ang = (Math.atan2(nextPt.y - prevPt.y, nextPt.x - prevPt.x) * 180) / Math.PI;
                er.tipArrow.setAttribute('transform', 'translate(' + tipPt.x.toFixed(1) + ',' + tipPt.y.toFixed(1) + ') rotate(' + ang.toFixed(1) + ')');
                er.tipArrow.style.display = '';
              }
            }
          }
          if (er.lblGroup) {
            er.lblGroup.style.opacity = easeOutCubic((clamped - (eStart + 0.10)) / 0.16).toFixed(3);
          }
          var flowPhase = clamped - (eStart + 0.18);
          if (flowPhase > 0) {
            var t1 = (flowPhase * 1.9) % 1;
            var t2 = (flowPhase * 1.9 + 0.5) % 1;
            var q1 = quadPt(er.p0, er.p1, er.p2, t1);
            var q2 = quadPt(er.p0, er.p1, er.p2, t2);
            var hide1 = er.inlinePill && Math.abs(t1 - 0.5) < 0.22;
            var hide2 = er.inlinePill && Math.abs(t2 - 0.5) < 0.22;
            er.dot1.setAttribute('cx', q1.x.toFixed(1));
            er.dot1.setAttribute('cy', q1.y.toFixed(1));
            er.dot1.setAttribute('opacity', hide1 ? '0' : String(Math.min(1, flowPhase * 5)));
            er.dot2.setAttribute('cx', q2.x.toFixed(1));
            er.dot2.setAttribute('cy', q2.y.toFixed(1));
            er.dot2.setAttribute('opacity', hide2 ? '0' : String(Math.min(0.65, flowPhase * 4)));
          } else {
            er.dot1.setAttribute('opacity', '0');
            er.dot2.setAttribute('opacity', '0');
          }
        }
      };

      activeSetProgress(lastP);
    }

    var currentPortrait = checkIsPortrait();
    buildDiagram(currentPortrait);

    if (requestedLayout === 'horizontal' && n === 4 && typeof global.addEventListener === 'function') {
      global.addEventListener('resize', function () {
        var nextPortrait = checkIsPortrait();
        if (nextPortrait !== currentPortrait) {
          currentPortrait = nextPortrait;
          buildDiagram(currentPortrait);
        }
      });
    }

    return {
      setProgress: function (p) {
        activeSetProgress(p);
      },
    };
  }

  function withCtrlAliases(fn) {
    return function () {
      var res = fn.apply(this, arguments);
      if (res && typeof res.setProgress === 'function') {
        var sp = res.setProgress;
        res.update = sp;
        res.animate = function (arg) {
          if (arg && typeof arg === 'object' && typeof arg.to === 'function') {
            var proxy = { p: 0 };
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

  global.MetaphorViz = {
    flowGraph: withCtrlAliases(flowGraph),
    xrayDiff: withCtrlAliases(xrayDiff),
    documentErosion: withCtrlAliases(documentErosion),
    anchorDrift: withCtrlAliases(anchorDrift),
    prismFilter: withCtrlAliases(prismFilter),
    balanceScale: withCtrlAliases(balanceScale),
    choreograph: withCtrlAliases(choreograph),
    nestedLayers: withCtrlAliases(nestedLayers),
    gaugeMeter: withCtrlAliases(gaugeMeter),
    splitArena: withCtrlAliases(splitArena),
    entityFlow: withCtrlAliases(entityFlow),
  };
})(typeof window !== 'undefined' ? window : globalThis);
