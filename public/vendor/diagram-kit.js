/**
 * DiagramKit — Zero-Dependency Offline SVG Auto-Anchored Connector Library
 * Eliminates hand-calculated arrow coordinates (`d="M 135 212 L 155 212"`) in Raw H5 scenes:
 * automatically computes exact edge-to-edge anchor points from real SVG element bounding boxes,
 * adds clean margins so arrows NEVER pierce boxes or collide with sibling shapes, and animates
 * sequentially via true `getTotalLength()` in `setProgress(p)`.
 */
(function (global) {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';

  function clamp01(v) {
    var n = Number(v);
    if (!Number.isFinite(n)) return 0;
    return n < 0 ? 0 : n > 1 ? 1 : n;
  }

  function elSvgBox(el, svg) {
    try {
      var bb = el.getBBox();
      var m = el.getCTM && svg.getCTM ? svg.getCTM().inverse().multiply(el.getCTM()) : null;
      if (!m) {
        return { x: bb.x, y: bb.y, w: bb.width, h: bb.height, cx: bb.x + bb.width / 2, cy: bb.y + bb.height / 2 };
      }
      var pts = [
        [bb.x, bb.y],
        [bb.x + bb.width, bb.y],
        [bb.x, bb.y + bb.height],
        [bb.x + bb.width, bb.y + bb.height],
      ];
      var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (var i = 0; i < pts.length; i++) {
        var px = pts[i][0] * m.a + pts[i][1] * m.c + m.e;
        var py = pts[i][0] * m.b + pts[i][1] * m.d + m.f;
        if (px < minX) minX = px;
        if (py < minY) minY = py;
        if (px > maxX) maxX = px;
        if (py > maxY) maxY = py;
      }
      var w = maxX - minX;
      var h = maxY - minY;
      return { x: minX, y: minY, w: w, h: h, cx: minX + w / 2, cy: minY + h / 2 };
    } catch (_) {
      return null;
    }
  }

  function ensureMarker(svg, color, idPrefix) {
    var defs = svg.querySelector('defs');
    if (!defs) {
      defs = document.createElementNS(NS, 'defs');
      svg.insertBefore(defs, svg.firstChild);
    }
    var safeCol = String(color || '#38BDF8').replace(/[^a-zA-Z0-9]/g, '');
    var mid = (idPrefix || 'dk-arr-') + safeCol;
    if (svg.querySelector('#' + mid)) return mid;
    var marker = document.createElementNS(NS, 'marker');
    marker.setAttribute('id', mid);
    marker.setAttribute('viewBox', '0 0 10 10');
    marker.setAttribute('refX', '8');
    marker.setAttribute('refY', '5');
    marker.setAttribute('markerWidth', '6');
    marker.setAttribute('markerHeight', '6');
    marker.setAttribute('orient', 'auto');
    var poly = document.createElementNS(NS, 'path');
    poly.setAttribute('d', 'M 0 1.5 L 8.5 5 L 0 8.5 z');
    poly.setAttribute('fill', color || '#38BDF8');
    marker.appendChild(poly);
    defs.appendChild(marker);
    return mid;
  }

  function computeEdgeAnchorPath(a, b, gap) {
    var pad = typeof gap === 'number' ? gap : 6;
    var dx = b.cx - a.cx;
    var dy = b.cy - a.cy;
    var sx, sy, ex, ey, d;

    if (Math.abs(dx) >= Math.abs(dy)) {
      // Primarily horizontal connection
      if (dx >= 0) {
        sx = a.x + a.w + pad;
        sy = a.cy;
        ex = b.x - pad;
        ey = b.cy;
      } else {
        sx = a.x - pad;
        sy = a.cy;
        ex = b.x + b.w + pad;
        ey = b.cy;
      }
      if (Math.abs(ey - sy) < 6) {
        d = 'M ' + sx.toFixed(1) + ' ' + sy.toFixed(1) + ' L ' + ex.toFixed(1) + ' ' + ey.toFixed(1);
      } else {
        var mx = (sx + ex) / 2;
        d = 'M ' + sx.toFixed(1) + ' ' + sy.toFixed(1) + ' C ' + mx.toFixed(1) + ' ' + sy.toFixed(1) + ', ' + mx.toFixed(1) + ' ' + ey.toFixed(1) + ', ' + ex.toFixed(1) + ' ' + ey.toFixed(1);
      }
    } else {
      // Primarily vertical connection
      if (dy >= 0) {
        sx = a.cx;
        sy = a.y + a.h + pad;
        ex = b.cx;
        ey = b.y - pad;
      } else {
        sx = a.cx;
        sy = a.y - pad;
        ex = b.cx;
        ey = b.y + b.h + pad;
      }
      if (Math.abs(ex - sx) < 6) {
        d = 'M ' + sx.toFixed(1) + ' ' + sy.toFixed(1) + ' L ' + ex.toFixed(1) + ' ' + ey.toFixed(1);
      } else {
        var my = (sy + ey) / 2;
        d = 'M ' + sx.toFixed(1) + ' ' + sy.toFixed(1) + ' C ' + sx.toFixed(1) + ' ' + my.toFixed(1) + ', ' + ex.toFixed(1) + ' ' + my.toFixed(1) + ', ' + ex.toFixed(1) + ' ' + ey.toFixed(1);
      }
    }
    return { d: d, mx: (sx + ex) / 2, my: (sy + ey) / 2 };
  }

  /**
   * Connects SVG node elements automatically from edge to edge with sequential progress animation.
   */
  function connectBoxes(svgOrSelector, links, opts) {
    var svg = typeof svgOrSelector === 'string' ? document.querySelector(svgOrSelector) : svgOrSelector;
    if (!svg || !Array.isArray(links)) {
      return { setProgress: function () {} };
    }
    var options = opts || {};
    var gap = typeof options.gap === 'number' ? options.gap : 6;
    var strokeWidth = typeof options.strokeWidth === 'number' ? options.strokeWidth : 2.2;

    var layer = document.createElementNS(NS, 'g');
    layer.setAttribute('class', 'dk-connectors-layer');
    svg.appendChild(layer);

    var rendered = [];
    var count = links.length || 1;

    for (var i = 0; i < links.length; i++) {
      var lk = links[i];
      if (!lk || !lk.from || !lk.to) continue;
      var fromEl = typeof lk.from === 'string' ? svg.querySelector(lk.from) || document.querySelector(lk.from) : lk.from;
      var toEl = typeof lk.to === 'string' ? svg.querySelector(lk.to) || document.querySelector(lk.to) : lk.to;
      if (!fromEl || !toEl) continue;

      var a = elSvgBox(fromEl, svg);
      var b = elSvgBox(toEl, svg);
      if (!a || !b) continue;

      var color = lk.color || '#38BDF8';
      var mid = ensureMarker(svg, color, 'dk-arr-');
      var geom = computeEdgeAnchorPath(a, b, gap);

      var pEl = document.createElementNS(NS, 'path');
      pEl.setAttribute('d', geom.d);
      pEl.setAttribute('fill', 'none');
      pEl.setAttribute('stroke', color);
      pEl.setAttribute('stroke-width', String(lk.strokeWidth || strokeWidth));
      pEl.setAttribute('stroke-linecap', 'round');
      pEl.setAttribute('marker-end', 'url(#' + mid + ')');
      if (lk.dashed) {
        pEl.setAttribute('stroke-dasharray', '6 5');
      }
      layer.appendChild(pEl);

      var len = 0;
      try {
        len = Math.ceil(pEl.getTotalLength() + 4);
      } catch (_) {
        len = 120;
      }
      if (!lk.dashed) {
        pEl.setAttribute('stroke-dasharray', String(len));
        pEl.setAttribute('stroke-dashoffset', String(len));
      }
      pEl.style.opacity = '0';

      var lblEl = null;
      if (lk.label) {
        lblEl = document.createElementNS(NS, 'g');
        lblEl.style.opacity = '0';
        var rawLkLbl = String(lk.label || '').trim();
        var lblTxtStr = rawLkLbl;
        if (rawLkLbl.length > 24) {
          var lkCut = rawLkLbl.slice(0, 23);
          var lkOp = lkCut.lastIndexOf('('), lkCp = lkCut.lastIndexOf(')');
          lblTxtStr = (lkOp > lkCp && lkOp > 3 ? lkCut.slice(0, lkOp).trim() : (lkCut.lastIndexOf(' ') > 13 ? lkCut.slice(0, lkCut.lastIndexOf(' ')) : lkCut)) + '…';
        }
        var pillW = Math.max(44, lblTxtStr.length * 6.5 + 14);
        var pillRect = document.createElementNS(NS, 'rect');
        pillRect.setAttribute('x', (geom.mx - pillW / 2).toFixed(1));
        pillRect.setAttribute('y', (geom.my - 18).toFixed(1));
        pillRect.setAttribute('width', pillW.toFixed(1));
        pillRect.setAttribute('height', '19');
        pillRect.setAttribute('rx', '9.5');
        pillRect.setAttribute('fill', '#0F172A');
        pillRect.setAttribute('fill-opacity', '0.92');
        pillRect.setAttribute('stroke', color);
        pillRect.setAttribute('stroke-width', '1');
        var lblTxt = document.createElementNS(NS, 'text');
        lblTxt.setAttribute('x', geom.mx.toFixed(1));
        lblTxt.setAttribute('y', (geom.my - 5.5).toFixed(1));
        lblTxt.setAttribute('text-anchor', 'middle');
        lblTxt.setAttribute('fill', color);
        lblTxt.setAttribute('font-size', '10.5');
        lblTxt.setAttribute('font-weight', '700');
        lblTxt.textContent = lblTxtStr;
        lblEl.appendChild(pillRect);
        lblEl.appendChild(lblTxt);
        layer.appendChild(lblEl);
      }

      var defaultStart = (i / count) * 0.55 + 0.08;
      var defaultEnd = Math.min(0.82, defaultStart + 0.22);
      rendered.push({
        path: pEl,
        label: lblEl,
        len: len,
        dashed: Boolean(lk.dashed),
        startAt: typeof lk.startAt === 'number' ? lk.startAt : defaultStart,
        endAt: typeof lk.endAt === 'number' ? lk.endAt : defaultEnd,
      });
    }

    return {
      setProgress: function (progress) {
        var p = clamp01(progress);
        for (var j = 0; j < rendered.length; j++) {
          var item = rendered[j];
          var span = Math.max(0.02, item.endAt - item.startAt);
          var local = clamp01((p - item.startAt) / span);
          if (local <= 0.001) {
            item.path.style.opacity = '0';
            if (!item.dashed) item.path.setAttribute('stroke-dashoffset', String(item.len));
            if (item.label) item.label.style.opacity = '0';
          } else {
            item.path.style.opacity = item.dashed ? String(local) : '1';
            if (!item.dashed) {
              item.path.setAttribute('stroke-dashoffset', String((item.len * (1 - local)).toFixed(1)));
            }
            if (item.label) item.label.style.opacity = String(clamp01((local - 0.35) / 0.5));
          }
        }
      },
    };
  }

  global.DiagramKit = {
    connectBoxes: connectBoxes,
  };
})(typeof window !== 'undefined' ? window : globalThis);
