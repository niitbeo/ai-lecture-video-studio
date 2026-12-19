/**
 * EditorialViz v1.0 — Offline Law, History, Linguistics & Humanities Visual Storytelling Engine
 * 100% deterministic window.__seek(progress: 0..1) compatible — zero external deps.
 * Exposes window.EditorialViz:
 *   - timeline(target, opts)   : Vox-style horizontal editorial milestone timeline (alternating cards)
 *   - venn(target, opts)       : 2- or 3-circle Venn diagram with clean non-overlapping region labels
 *   - syntaxTree(target, opts) : Linguistics / English grammar constituency tree + IPA/intonation bar
 */
(function (global) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';

  function clamp01(v) {
    var n = Number(v);
    if (!Number.isFinite(n)) return 0;
    return n < 0 ? 0 : n > 1 ? 1 : n;
  }

  function resolveEl(target) {
    if (!target) return null;
    if (typeof target === 'string') return document.querySelector(target);
    return target;
  }

  function detectDark(explicit, host) {
    if (typeof explicit === 'boolean') return explicit;
    try {
      var probes = [];
      if (host && host.closest) {
        var st = host.closest('.h5-stage');
        if (st) probes.push(st);
      }
      var qSt = document.querySelector('.h5-stage');
      if (qSt && probes.indexOf(qSt) === -1) probes.push(qSt);
      if (document.body) probes.push(document.body);
      for (var i = 0; i < probes.length; i++) {
        var bg = getComputedStyle(probes[i]).backgroundColor || '';
        var m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/);
        if (m && (m[4] === undefined || parseFloat(m[4]) > 0.18)) {
          return 0.299 * Number(m[1]) + 0.587 * Number(m[2]) + 0.114 * Number(m[3]) < 128;
        }
      }
    } catch (_) {}
    return false;
  }

  function svgEl(tag, attrs) {
    var el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (var k in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, k) && attrs[k] !== undefined) {
          el.setAttribute(k, String(attrs[k]));
        }
      }
    }
    return el;
  }
  function safeTrunc(raw, maxLen) {
    var s = String(raw || '').trim();
    if (s.length <= maxLen) return s;
    var cut = s.slice(0, maxLen - 1);
    var op = cut.lastIndexOf('(');
    var cp = cut.lastIndexOf(')');
    if (op > cp && op > 4) return cut.slice(0, op).trim();
    var sp = cut.lastIndexOf(' ');
    if (sp > Math.floor(maxLen * 0.6)) cut = cut.slice(0, sp);
    return cut.trim() + '…';
  }

  /**
   * 1. EditorialViz.timeline(target, opts)
   * Responsive HTML/CSS milestone timeline: horizontal animated progress rail in 16:9,
   * automatically stacking into a crisp vertical spine with phone-grade typography in 9:16!
   */
  function timeline(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {} };
    opts = opts || {};
    var dark = detectDark(opts.dark);
    var rawEvents =
      (Array.isArray(opts.events) && opts.events.length && opts.events) ||
      (Array.isArray(opts.items) && opts.items.length && opts.items) ||
      (Array.isArray(opts.steps) && opts.steps.length && opts.steps) ||
      (Array.isArray(opts.milestones) && opts.milestones.length && opts.milestones) ||
      null;
    var events = rawEvents
      ? rawEvents.slice(0, 8)
      : [
          { year: 'Bước 1', title: 'Đề nghị giao kết', desc: 'Xác lập ý chí rõ ràng' },
          { year: 'Bước 2', title: 'Thẩm định điều kiện', desc: 'Chủ thể & nội dung hợp pháp' },
          { year: 'Bước 3', title: 'Ký kết & Hiệu lực', desc: 'Phát sinh quyền & nghĩa vụ' },
          { year: 'Bước 4', title: 'Thực hiện & Nghiệm thu', desc: 'Hoàn tất cam kết pháp lý' },
        ];

    var ink = dark ? '#F8FAFC' : '#0F172A';
    var muted = dark ? '#CBD5E1' : '#475569';
    var cardBg = dark ? '#111C33' : '#FFFFFF';
    var cardBorder = dark ? 'rgba(148,163,184,0.28)' : '#CBD5E1';
    var trackBg = dark ? 'rgba(148,163,184,0.22)' : 'rgba(15,23,42,0.12)';
    var palette = dark
      ? ['#38BDF8', '#34D399', '#FBBF24', '#A78BFA', '#F87171', '#2DD4BF', '#FB923C', '#818CF8']
      : ['#0284C7', '#059669', '#D97706', '#7C3AED', '#DC2626', '#0D9488', '#EA580C', '#4F46E5'];

    function esc(s) {
      return String(s == null ? '' : s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    }

    if (!document.getElementById('ev-timeline-css')) {
      var st = document.createElement('style');
      st.id = 'ev-timeline-css';
      st.textContent =
        '.ev-tl-wrap{width:100%;font-family:"Be Vietnam Pro",system-ui,sans-serif;display:flex;flex-direction:column;gap:12px;}' +
        '.ev-tl-rail-wrap{position:relative;padding-top:14px;}' +
        '.ev-tl-track{position:absolute;top:21px;left:24px;right:24px;height:4px;border-radius:999px;overflow:hidden;}' +
        '.ev-tl-fill{height:100%;width:0%;border-radius:999px;}' +
        '.ev-tl-grid{position:relative;display:grid;gap:10px;align-items:stretch;}' +
        '.ev-tl-item{display:flex;flex-direction:column;align-items:stretch;gap:8px;min-width:0;position:relative;}' +
        '.ev-tl-dot{width:18px;height:18px;border-radius:999px;margin:0 auto;box-sizing:border-box;position:relative;z-index:2;}' +
        '.ev-tl-card{flex:1 1 auto;padding:10px 12px;border-radius:12px;display:flex;flex-direction:column;gap:4px;}' +
        '.ev-tl-scaled{padding-top:38px !important;}' +
        '.ev-tl-axis{position:absolute;top:21px;left:12%;right:12%;height:4px;}' +
        '.ev-tl-axis .ev-tl-track{display:block !important;inset:0;width:100%;height:100%;}' +
        '.ev-tl-axis .ev-tl-dot{display:block !important;position:absolute;left:var(--tick);top:50%;margin:0;transform:translate(-50%,-50%);}' +
        '@media (max-aspect-ratio: 1/1){' +
          '.ev-tl-rail-wrap{padding-top:0 !important;padding-left:22px;}' +
          '.ev-tl-track{display:block !important;top:14px;bottom:14px;left:8px;right:auto;width:4px;height:auto;}' +
          '.ev-tl-fill{width:100% !important;height:0%;}' +
          '.ev-tl-grid{grid-template-columns:1fr !important;gap:8px !important;}' +
          '.ev-tl-item{flex-direction:row;align-items:flex-start;gap:10px;}' +
          '.ev-tl-dot{display:block !important;position:absolute;left:-21px;margin:10px 0 0 0;flex-shrink:0;}' +
          '.ev-tl-scaled{padding-top:0 !important;padding-left:28px;}' +
          '.ev-tl-axis{left:8px;right:auto;width:4px;top:12%;bottom:12%;height:auto;}' +
          '.ev-tl-axis .ev-tl-dot{top:var(--tick);left:50%;}' +
          '.ev-tl-card{padding:8px 11px !important;}' +
          '.ev-tl-title{font-size:15px !important;}' +
          '.ev-tl-desc{font-size:13.5px !important;line-height:1.38 !important;}' +
        '}';
      document.head.appendChild(st);
    }

    host.innerHTML = '';
    var wrap = document.createElement('div');
    wrap.className = 'ev-tl-wrap';
    wrap.setAttribute('data-vendor-viz', 'editorial');

    if (opts.title) {
      var h = document.createElement('div');
      h.style.cssText = 'text-align:center;font-size:14px;font-weight:800;color:' + ink + ';';
      h.textContent = String(opts.title);
      wrap.appendChild(h);
    }

    var railWrap = document.createElement('div');
    railWrap.className = 'ev-tl-rail-wrap';

    var track = document.createElement('div');
    track.className = 'ev-tl-track';
    track.style.background = trackBg;
    var fill = document.createElement('div');
    fill.className = 'ev-tl-fill';
    fill.style.background = 'linear-gradient(90deg,' + palette[0] + ',' + palette[1] + ',' + palette[2] + ')';
    track.appendChild(fill);
    railWrap.appendChild(track);

    var isMultiRow169 = events.length >= 6;
    if (isMultiRow169) {
      railWrap.style.paddingTop = '4px';
      track.style.display = 'none';
    }

    var grid = document.createElement('div');
    grid.className = 'ev-tl-grid';
    var cols169 = isMultiRow169 ? Math.ceil(events.length / 2) : events.length;
    grid.style.gridTemplateColumns = 'repeat(' + cols169 + ', minmax(0, 1fr))';
    if (isMultiRow169) grid.style.gap = '12px';

    var items = events.map(function (ev, idx) {
      var col = ev.color || ev.tone || palette[idx % palette.length];
      var evYear = ev.year != null ? ev.year : (ev.badge || ev.step || ev.phase || ev.date || ev.time || ('Mốc ' + (idx + 1)));
      var evTitle = ev.title || ev.label || ev.name || ev.heading || '';
      var evDesc = ev.desc || ev.sub || ev.note || ev.detail || ev.body || '';
      var item = document.createElement('div');
      item.className = 'ev-tl-item';
      item.style.opacity = '0.28';

      var dot = document.createElement('div');
      dot.className = 'ev-tl-dot';
      dot.style.background = cardBg;
      dot.style.border = '3.5px solid ' + col;
      if (isMultiRow169) dot.style.display = 'none';
      item.appendChild(dot);

      var card = document.createElement('div');
      card.className = 'ev-tl-card';
      card.style.background = cardBg;
      card.style.border = '1.5px solid ' + cardBorder;
      card.style.borderTop = '3.5px solid ' + col;
      var stepTag = isMultiRow169 ? ('<span style="display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:999px;background:' + col + ';color:#FFF;font-size:10px;font-weight:900;margin-right:6px;">' + (idx + 1) + '</span>') : '';
      card.innerHTML =
        '<div style="display:flex;align-items:center;font-size:11px;font-weight:900;letter-spacing:0.05em;text-transform:uppercase;color:' + col + ';">' +
        stepTag + esc(evYear) + '</div>' +
        '<div class="ev-tl-title" style="font-size:13.5px;font-weight:800;color:' + ink + ';line-height:1.28;">' +
        esc(evTitle) + '</div>' +
        (evDesc
          ? '<div class="ev-tl-desc" style="font-size:12px;font-weight:500;color:' + muted + ';line-height:1.38;">' + esc(evDesc) + '</div>'
          : '');
      item.appendChild(card);
      grid.appendChild(item);
      return { el: item, dot: dot, col: col };
    });

    railWrap.appendChild(grid);
    // The rail represents elapsed time. Keep cards in a separate grid so that
    // unequal time intervals do not compress descriptions or move the ticks.
    // Numeric years have a measurable interval even without a planner hint.
    // Keep ordinal milestones and explicitly categorical sequences unchanged.
    var elapsed = events.some(function (ev, i) {
      return i >= 2 && Number(ev.year) - Number(events[i-1].year) !==
        Number(events[1].year) - Number(events[0].year);
    });
    if ((opts.proportional === true || (opts.proportional == null && elapsed)) && items.length >= 2) {
      var years = events.map(function (ev) {
        return /^-?\d+$/.test(String(ev.year).trim()) ? Number(ev.year) : NaN;
      });
      var start = opts.startYear == null ? years[0] : Number(opts.startYear);
      var end = opts.endYear == null ? years[years.length - 1] : Number(opts.endYear);
      if (Number.isFinite(start) && Number.isFinite(end) && end > start &&
          years.every(function (year, i) {
            return year >= start && year <= end && (!i || year > years[i - 1]);
          })) {
        railWrap.classList.add('ev-tl-scaled');
        var axis = document.createElement('div');
        axis.className = 'ev-tl-axis';
        railWrap.appendChild(axis);
        axis.appendChild(track);
        items.forEach(function (item, i) {
          var position = 100 * (years[i] - start) / (end - start);
          item.dot.style.setProperty('--tick', position + '%');
          item.dot.title = String(years[i]);
          axis.appendChild(item.dot);
        });
      }
    }
    wrap.appendChild(railWrap);
    host.appendChild(wrap);

    function setProgress(p) {
      var t = clamp01(p);
      var pct = (Math.min(1, t / 0.78) * 100).toFixed(1) + '%';
      var isPortrait = window.innerHeight > window.innerWidth;
      if (isPortrait) {
        fill.style.height = pct;
      } else {
        fill.style.width = pct;
      }
      var n = items.length;
      for (var i = 0; i < n; i++) {
        var threshold = (i / Math.max(1, n)) * 0.68;
        var a = clamp01((t - threshold) / 0.16);
        items[i].el.style.opacity = (0.22 + 0.78 * a).toFixed(3);
        items[i].el.style.transform = 'translateY(' + ((1 - a) * 8).toFixed(1) + 'px)';
        items[i].dot.style.background = a > 0.7 ? items[i].col : cardBg;
      }
    }

    setProgress(0.85);
    return { setProgress: setProgress };
  }

  /**
   * 2. EditorialViz.venn(target, opts)
   * Clean 2-circle or 3-circle Venn diagram with dynamic non-overlapping labels.
   */
  function venn(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {} };
    opts = opts || {};
    var dark = detectDark(opts.dark);
    var rawSets = Array.isArray(opts.sets) && opts.sets.length >= 2
      ? opts.sets.slice(0, 3)
      : [
          { title: 'Khái niệm A', points: ['Đặc điểm 1', 'Đặc điểm 2'], color: '#0284C7' },
          { title: 'Khái niệm B', points: ['Đặc điểm 3', 'Đặc điểm 4'], color: '#D97706' },
        ];
    var sets = rawSets.map(function (s, idx) {
      var defCols = ['#0284C7', '#D97706', '#7C3AED'];
      return {
        title: String(s.title || s.label || s.name || ('Tập ' + (idx + 1))),
        points: Array.isArray(s.points) ? s.points : Array.isArray(s.items) ? s.items : [],
        color: s.color || defCols[idx % 3],
      };
    });
    var overlapLabel = String(opts.overlapLabel || opts.overlap || opts.centerLabel || opts.intersection || 'Giao thoa');

    var isThree = sets.length === 3;
    var W = 680, H = isThree ? 378 : 336;
    var ink = dark ? '#F8FAFC' : '#0F172A';
    var muted = dark ? '#CBD5E1' : '#334155';

    host.innerHTML = '';
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, style: 'width:100%;height:100%;display:block;' });

    if (opts.title) {
      var ttl = svgEl('text', {
        x: W / 2, y: 22, 'text-anchor': 'middle', fill: ink,
        'font-size': 13.5, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
      });
      ttl.textContent = safeTrunc(opts.title, 54);
      svg.appendChild(ttl);
    }

    var groups = [];
    if (isThree) {
      var cxMid = W / 2;
      var centers = [
        { cx: cxMid, cy: 132, tx: cxMid, ty: 72 },
        { cx: cxMid - 84, cy: 238, tx: cxMid - 118, ty: 256 },
        { cx: cxMid + 84, cy: 238, tx: cxMid + 118, ty: 256 },
      ];
      sets.forEach(function (st, idx) {
        var c = centers[idx];
        var g = svgEl('g');
        g.appendChild(svgEl('circle', { cx: c.cx, cy: c.cy, r: 108, fill: st.color, 'fill-opacity': 0.17, stroke: st.color, 'stroke-width': 2.5 }));
        var tEl = svgEl('text', { x: c.tx, y: c.ty, 'text-anchor': 'middle', fill: st.color, 'font-size': 11.8, 'font-weight': 900, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif' });
        tEl.textContent = safeTrunc(st.title, 22);
        g.appendChild(tEl);
        (st.points || []).slice(0, 2).forEach(function (pt, pi) {
          var pEl = svgEl('text', { x: c.tx, y: c.ty + 16 + pi * 15, 'text-anchor': 'middle', fill: muted, 'font-size': 10.2, 'font-weight': 600, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif' });
          pEl.textContent = safeTrunc(pt, 22);
          g.appendChild(pEl);
        });
        svg.appendChild(g);
        groups.push(g);
      });

      // Optional pairwise lens labels (e.g. [0,1], [0,2], [1,2])
      var rawPairs = Array.isArray(opts.overlaps) ? opts.overlaps : Array.isArray(opts.intersections) ? opts.intersections : Array.isArray(opts.pairs) ? opts.pairs : [];
      var pairCoords = {
        '0-1': { x: cxMid - 64, y: 164 },
        '0-2': { x: cxMid + 64, y: 164 },
        '1-2': { x: cxMid, y: 274 },
      };
      rawPairs.slice(0, 3).forEach(function (pr, pIdx) {
        var key = Array.isArray(pr && pr.pair) && pr.pair.length === 2
          ? Math.min(pr.pair[0], pr.pair[1]) + '-' + Math.max(pr.pair[0], pr.pair[1])
          : (pIdx === 0 ? '0-1' : pIdx === 1 ? '0-2' : '1-2');
        var pc = pairCoords[key];
        var rawPl = String((pr && (pr.label || pr.title || pr.name)) || pr || '').replace(/\s*\([^)]*\)\s*$/, '').trim();
        if (!pc || !rawPl) return;
        var cleanPl = safeTrunc(rawPl, 14);
        var pw = Math.max(58, Math.min(96, cleanPl.length * 6.2 + 14));
        var pg = svgEl('g');
        pg.appendChild(svgEl('rect', {
          x: (pc.x - pw / 2).toFixed(1), y: (pc.y - 10).toFixed(1), width: pw.toFixed(1), height: 20, rx: 10,
          fill: dark ? 'rgba(15,23,42,0.88)' : 'rgba(255,255,255,0.92)', stroke: dark ? '#475569' : '#94A3B8', 'stroke-width': 1.2,
        }));
        var ptEl = svgEl('text', {
          x: pc.x, y: pc.y + 3.5, 'text-anchor': 'middle', fill: ink,
          'font-size': 9.8, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
        });
        ptEl.textContent = cleanPl;
        pg.appendChild(ptEl);
        svg.appendChild(pg);
        groups.push(pg);
      });
    } else {
      var cy = 182, r = 128;
      var c1x = 224, c2x = 456;
      [
        { st: sets[0], cx: c1x, tx: 176 },
        { st: sets[1], cx: c2x, tx: 504 },
      ].forEach(function (cfg) {
        var g = svgEl('g');
        g.appendChild(svgEl('circle', { cx: cfg.cx, cy: cy, r: r, fill: cfg.st.color, 'fill-opacity': 0.19, stroke: cfg.st.color, 'stroke-width': 2.6 }));
        var tEl = svgEl('text', { x: cfg.tx, y: cy - 32, 'text-anchor': 'middle', fill: cfg.st.color, 'font-size': 12.5, 'font-weight': 900, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif' });
        tEl.textContent = safeTrunc(cfg.st.title, 20);
        g.appendChild(tEl);
        (cfg.st.points || []).slice(0, 3).forEach(function (pt, pi) {
          var pEl = svgEl('text', { x: cfg.tx, y: cy - 4 + pi * 20, 'text-anchor': 'middle', fill: muted, 'font-size': 10.4, 'font-weight': 600, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif' });
          pEl.textContent = '• ' + safeTrunc(String(pt), 19);
          g.appendChild(pEl);
        });
        svg.appendChild(g);
        groups.push(g);
      });
    }

    var gMid = svgEl('g');
    var midCy = isThree ? 204 : 180;
    var ovWords = overlapLabel.trim().split(/\s+/).filter(Boolean);
    var ovLines = [];
    if (overlapLabel.length <= 18 || ovWords.length <= 2) {
      ovLines = [safeTrunc(overlapLabel, 22)];
    } else {
      var halfIdx = Math.ceil(ovWords.length / 2);
      ovLines = [safeTrunc(ovWords.slice(0, halfIdx).join(' '), 20), safeTrunc(ovWords.slice(halfIdx).join(' '), 20)];
    }
    var maxOvLen = Math.max.apply(null, ovLines.map(function (l) { return l.length; }));
    var badgeW = Math.max(96, Math.min(164, maxOvLen * 6.8 + 22));
    var badgeH = ovLines.length > 1 ? 38 : 30;
    var midBadge = svgEl('rect', {
      x: (W / 2 - badgeW / 2).toFixed(1), y: (midCy - badgeH / 2).toFixed(1), width: badgeW.toFixed(1), height: badgeH, rx: badgeH / 2,
      fill: dark ? '#0F172A' : '#FFFFFF', stroke: '#10B981', 'stroke-width': 2,
    });
    gMid.appendChild(midBadge);
    ovLines.forEach(function (lnTxt, li) {
      var ly = ovLines.length === 1 ? (midCy + 4) : (midCy - 3 + li * 13);
      var midTxt = svgEl('text', {
        x: W / 2, y: ly, 'text-anchor': 'middle', fill: '#10B981',
        'font-size': ovLines.length > 1 ? 10.4 : 11, 'font-weight': 900, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
      });
      midTxt.textContent = lnTxt;
      gMid.appendChild(midTxt);
    });
    svg.appendChild(gMid);

    host.appendChild(svg);

    function setProgress(p) {
      var prog = clamp01(p);
      var step = Math.min(0.11, 0.40 / Math.max(1, groups.length));
      groups.forEach(function (g, idx) {
        g.setAttribute('opacity', String(Math.min(1, Math.max(0.2, (prog - idx * step) / 0.24 + 0.15))));
      });
      gMid.setAttribute('opacity', String(Math.min(1, Math.max(0, (prog - 0.38) / 0.25))));
    }

    setProgress(0.85);
    return { setProgress: setProgress };
  }

  /**
   * 3. EditorialViz.syntaxTree(target, opts)
   * Linguistics / English grammar constituency tree with non-overlapping leaf layout.
   */
  function syntaxTree(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {} };
    opts = opts || {};
    var dark = detectDark(typeof opts.isDark === 'boolean' ? opts.isDark : opts.dark, host);
    var root = opts.root || opts.tree || {
      label: 'Complex Sentence',
      children: [
        { label: 'Main Clause', word: 'Students succeed', color: '#0284C7' },
        { label: 'Conjunction', word: 'because', color: '#D97706' },
        { label: 'Subordinate Clause', word: 'they practice daily', color: '#059669' },
      ],
    };

    // Measure leaves first for dynamic zero-overlap width & spacing
    var leaves = [];
    var nodesByDepth = [];
    function assignX(node, depth) {
      node._depth = depth;
      if (!nodesByDepth[depth]) nodesByDepth[depth] = [];
      nodesByDepth[depth].push(node);
      if (!node.children || !node.children.length) {
        node._leafIdx = leaves.length;
        leaves.push(node);
      } else {
        node.children.forEach(function (c) { assignX(c, depth + 1); });
      }
    }
    assignX(root, 0);

    var W = Math.max(660, leaves.length * 132);
    var H = 336;
    var ink = dark ? '#F8FAFC' : '#0F172A';
    var muted = dark ? '#94A3B8' : '#475569';
    var cardBg = dark ? '#111C33' : '#FFFFFF';
    var edgeCol = dark ? 'rgba(148,163,184,0.48)' : '#94A3B8';
    var leafPad = leaves.length >= 5 ? 66 : 104;
    var leafSpacing = leaves.length > 1 ? (W - leafPad * 2) / (leaves.length - 1) : 220;

    var maxDepth = 0;
    function calcCoords(node) {
      if (node._depth > maxDepth) maxDepth = node._depth;
      if (!node.children || !node.children.length) {
        var span = W - leafPad * 2;
        node._x = leaves.length === 1 ? W / 2 : leafPad + (span * node._leafIdx) / (leaves.length - 1);
      } else {
        node.children.forEach(calcCoords);
        var first = node.children[0]._x;
        var last = node.children[node.children.length - 1]._x;
        node._x = (first + last) / 2;
      }
    }
    calcCoords(root);

    // Compute nearest same-depth horizontal gap so sibling internal pills never collide
    var minGapByDepth = [];
    nodesByDepth.forEach(function (list, d) {
      var minG = W - 24;
      for (var i = 1; i < list.length; i++) {
        var dx = Math.abs(list[i]._x - list[i - 1]._x);
        if (dx > 1 && dx < minG) minG = dx;
      }
      minGapByDepth[d] = minG;
    });

    var hasHeader = Boolean(opts.title);
    var padTop = hasHeader ? 62 : 46;
    var padBot = opts.ipa ? 84 : 64;
    var dy = maxDepth > 0 ? (H - padTop - padBot) / maxDepth : 0;

    host.innerHTML = '';
    var svg = svgEl('svg', {
      'data-vendor-viz': 'editorial-syntax-tree',
      viewBox: '0 0 ' + W + ' ' + H,
      preserveAspectRatio: 'xMidYMid meet',
      style: 'width:100%;height:100%;display:block;',
    });
    if (hasHeader) {
      var stTitle = svgEl('text', {
        x: W / 2, y: 22, 'text-anchor': 'middle', fill: muted,
        'font-size': 12.5, 'font-weight': 700, 'font-style': 'italic', 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
      });
      stTitle.textContent = '"' + safeTrunc(opts.title, 68) + '"';
      svg.appendChild(stTitle);
    }
    var edgesMaster = svgEl('g');
    var nodesMaster = svgEl('g');
    svg.appendChild(edgesMaster);
    svg.appendChild(nodesMaster);
    var edgeLayersByDepth = [];
    var layersByDepth = [];

    var layoutNodes = [];
    var layoutEdges = [];
    var portraitMode;
    function renderNode(node) {
      var entry = { node: node, words: [], row: layoutNodes.length };
      layoutNodes.push(entry);
      var d = node._depth;
      var isInternal = Boolean(node.children && node.children.length);
      if (!edgeLayersByDepth[d]) {
        edgeLayersByDepth[d] = svgEl('g');
        edgesMaster.appendChild(edgeLayersByDepth[d]);
      }
      if (!layersByDepth[d]) {
        layersByDepth[d] = svgEl('g');
        nodesMaster.appendChild(layersByDepth[d]);
      }
      var ny = padTop + d * dy;
      var rawCol = node.color || (d === 0 ? (dark ? '#818CF8' : '#4F46E5') : (dark ? '#38BDF8' : '#0284C7'));
      var col = rawCol;

      if (isInternal) {
        node.children.forEach(function (c) {
          var cy = padTop + c._depth * dy;
          var edge = svgEl('path', {
            d: 'M ' + node._x.toFixed(1) + ' ' + (ny + 15) + ' C ' + node._x.toFixed(1) + ' ' + ((ny + cy) / 2).toFixed(1) + ', ' + c._x.toFixed(1) + ' ' + ((ny + cy) / 2).toFixed(1) + ', ' + c._x.toFixed(1) + ' ' + (cy - 15),
            fill: 'none', stroke: edgeCol, 'stroke-width': 2.2,
          });
          edgeLayersByDepth[d].appendChild(edge);
          layoutEdges.push({edge: edge, parent: node, child: c, original: edge.getAttribute('d')});
          renderNode(c);
        });
      }

      var baseLbl = String(node.label || node.title || node.name || '');
      var subHint = isInternal && node.sub ? String(node.sub).trim() : '';
      var rawPillLbl = subHint ? (baseLbl + ' · ' + safeTrunc(subHint, 14)) : baseLbl;
      var depthGapCap = Math.max(62, Math.floor((minGapByDepth[d] || 220) - 14));
      var maxPillW = isInternal
        ? Math.min(200, depthGapCap)
        : Math.max(58, Math.min(168, depthGapCap, Math.floor(leafSpacing - 16)));
      var maxPillChars = Math.max(6, Math.floor((maxPillW - 18) / 6.7));
      var pillLbl = safeTrunc(rawPillLbl, maxPillChars);
      var boxW = Math.max(isInternal ? 74 : 56, Math.min(maxPillW, pillLbl.length * 7.1 + 20));

      var nodeG = svgEl('g');
      entry.group = nodeG;
      nodeG.appendChild(svgEl('rect', {
        x: (node._x - boxW / 2).toFixed(1), y: ny - 15, width: boxW.toFixed(1), height: 30, rx: 15,
        fill: cardBg, stroke: col, 'stroke-width': 2.2,
      }));
      var txt = svgEl('text', {
        x: node._x.toFixed(1), y: ny + 4, 'text-anchor': 'middle', fill: col,
        'font-size': 11.0, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
      });
      txt.textContent = pillLbl;
      nodeG.appendChild(txt);
      layersByDepth[d].appendChild(nodeG);

      var leafWord = !isInternal ? String(node.word || node.sub || node.text || '').trim() : '';
      if (leafWord) {
        var maxCharsPerLine = leaves.length >= 5 ? Math.max(10, Math.floor((leafSpacing - 14) / 7.2)) : 22;
        var quoted = '"' + leafWord + '"';
        var wordLines = [quoted];
        if (quoted.length > maxCharsPerLine && leafWord.indexOf(' ') !== -1) {
          var wParts = leafWord.split(/\s+/);
          var midW = Math.ceil(wParts.length / 2);
          wordLines = ['"' + wParts.slice(0, midW).join(' '), wParts.slice(midW).join(' ') + '"'];
        }
        wordLines.forEach(function (wl, wi) {
          var wt = svgEl('text', {
            'data-syntax-leaf': node._leafIdx,
            x: node._x.toFixed(1), y: ny + 33 + wi * 14.5, 'text-anchor': 'middle', fill: ink,
            'font-size': leaves.length >= 6 ? 11.8 : 12.6, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
          });
          wt.textContent = wl;
          layersByDepth[d].appendChild(wt);
          entry.words.push(wt);
        });
      }
    }
    renderNode(root);

    if (opts.ipa) {
      var ipaEl = svgEl('text', {
        x: W / 2, y: H - 16, 'text-anchor': 'middle', fill: muted,
        'font-size': 12.5, 'font-weight': 700, 'font-family': 'ui-monospace, monospace',
      });
      ipaEl.textContent = 'IPA: ' + opts.ipa;
      svg.appendChild(ipaEl);
    }

    host.appendChild(svg);

    // Keep the same tree and reveal controller when a phone rotates or a player changes ratio.
    // A vertical outline gives each constituent its own row and preserves leaf order.
    function layoutForViewport() {
      var portrait = window.innerHeight > window.innerWidth;
      if (portrait === portraitMode) return;
      portraitMode = portrait;
      var top = hasHeader ? 48 : 26;
      var rowYs = [];
      var curY = top;
      layoutNodes.forEach(function(entry) {
        rowYs.push(curY);
        var wc = entry.words.length;
        curY += wc >= 2 ? 82 : wc === 1 ? 66 : 48;
      });
      var height = curY + (opts.ipa ? 40 : 12);
      svg.setAttribute('viewBox', portrait ? '0 0 340 ' + height : '0 0 ' + W + ' ' + H);
      svg.style.height = portrait ? 'auto' : '100%';
      if (hasHeader) stTitle.setAttribute('x', portrait ? 170 : W / 2);
      if (ipaEl) {
        ipaEl.setAttribute('x', portrait ? 170 : W / 2);
        ipaEl.setAttribute('y', portrait ? height - 14 : H - 16);
      }
      var positions = new Map();
      layoutNodes.forEach(function(entry, idx) {
        var n = entry.node;
        var x = 104 + Math.min(n._depth, 4) * 28;
        var y = rowYs[idx];
        var anchorY = padTop + n._depth * dy;
        positions.set(n, { x: x, y: y });
        if (portrait) {
          entry.group.setAttribute('transform', 'translate(' + x + ' ' + y + ') scale(1.12) translate(' + (-n._x) + ' ' + (-anchorY) + ')');
        } else entry.group.removeAttribute('transform');
        entry.words.forEach(function(word, line) {
          word.setAttribute('x', portrait ? x : n._x.toFixed(1));
          word.setAttribute('y', portrait ? y + 32 + line * 15 : anchorY + 33 + line * 14.5);
        });
      });
      layoutEdges.forEach(function(link) {
        var a = positions.get(link.parent), b = positions.get(link.child);
        var elbow = a.x - 60;
        link.edge.setAttribute('d', portrait ? 'M ' + a.x + ' ' + (a.y+17) +
          ' H ' + elbow + ' V ' + b.y + ' H ' + b.x : link.original);
      });
    }

    function setProgress(p) {
      layoutForViewport();
      var prog = clamp01(p);
      layersByDepth.forEach(function (g, idx) {
        var thr = idx / Math.max(1, layersByDepth.length);
        var op = String(prog >= thr - 0.1 ? 1 : 0.25);
        g.setAttribute('opacity', op);
        if (edgeLayersByDepth[idx]) edgeLayersByDepth[idx].setAttribute('opacity', op);
      });
    }

    setProgress(0.85);
    return { setProgress: setProgress, update: setProgress };
  }

  // ---- 4. English Phonology: Word Stress, IPA & Pitch Intonation Contour ----
  function englishIntonation(target, opts) {
    var host = typeof target === 'string' ? document.querySelector(target) : target;
    if (!host) return { setProgress: function () {}, update: function () {} };
    var NS = 'http://www.w3.org/2000/svg';
    function mk(tag, attrs, txt) {
      var e = document.createElementNS(NS, tag);
      if (attrs) Object.keys(attrs).forEach(function (k) { e.setAttribute(k, String(attrs[k])); });
      if (txt !== undefined && txt !== null) e.textContent = String(txt);
      return e;
    }
    var isDark = detectDark(opts && typeof opts.isDark === 'boolean' ? opts.isDark : (opts && opts.dark), host);

    var hasCustomSentence = Boolean(opts && opts.sentence);
    var sentence = String((opts && opts.sentence) || 'Are you ready for the presentation?');
    var words = sentence.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) words = ['Are', 'you', 'ready?'];
    var ipa = String(
      (opts && (opts.ipa || opts.phonetic || opts.pronunciation)) ||
      (hasCustomSentence ? ('/ ' + sentence + ' /') : '/ɑːr juː ˈred.i fɔːr ðə ˌprez.ənˈteɪ.ʃən/')
    );
    var rawContour = String((opts && (opts.contour || opts.pattern || opts.intonation)) || 'rising').toLowerCase();
    var contour = /rise[-_\s]*fall|fall[-_\s]*rise|contrast|choice/.test(rawContour)
      ? 'rise-fall'
      : /fall|down|wh|statement|declar/.test(rawContour)
        ? 'falling'
        : 'rising';
    var stresses = (opts && Array.isArray(opts.stresses) && opts.stresses.length)
      ? opts.stresses
      : words.map(function (w, i) {
          var cleanW = w.replace(/[^a-zA-Z]/g, '');
          if (i === words.length - 1) return 2;
          if (i === 0 && /^(?:what|where|when|why|how|who|which)$/i.test(cleanW)) return 2;
          if (cleanW.length >= 6) return 2;
          return i === 0 ? 1 : 0;
        });
    var note = String((opts && opts.note) || (contour === 'rising'
      ? 'Câu hỏi Yes/No & Xác nhận → Lên giọng ở âm tiết trọng âm cuối (↗ Rising Intonation)'
      : contour === 'falling'
        ? 'Câu trần thuật & Wh-Question → Xuống giọng dứt khoát ở cuối câu (↘ Falling Intonation)'
        : 'Nhấn mạnh đối lập / Liệt kê → Lên rồi xuống giọng ở từ trọng tâm (↗↘ Rise-Fall)'));
    var title = (opts && opts.title) || 'Ngữ âm Tiếng Anh · Trọng âm (Stress) & Ngữ điệu (Intonation)';

    var bg = isDark ? '#0B1324' : '#FFFFFF';
    var panel = isDark ? '#111C33' : '#F8FAFC';
    var border = isDark ? 'rgba(148,163,184,0.24)' : '#CBD5E1';
    var ink = isDark ? '#F8FAFC' : '#0F172A';
    var muted = isDark ? '#94A3B8' : '#475569';
    var stressRed = isDark ? '#F87171' : '#DC2626';
    var contourCol = contour === 'rising' ? (isDark ? '#34D399' : '#059669') : contour === 'falling' ? (isDark ? '#60A5FA' : '#2563EB') : (isDark ? '#FBBF24' : '#D97706');

    var vbW = 540, vbH = 310;
    host.innerHTML = '';
    var svg = mk('svg', {
      'data-vendor-viz': 'editorial-intonation',
      viewBox: '0 0 ' + vbW + ' ' + vbH, width: '100%', height: '100%', preserveAspectRatio: 'xMidYMid meet',
      style: 'display:block;border-radius:12px;background:' + bg + ';border:1px solid ' + border + ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });

    svg.appendChild(mk('text', { x: 16, y: 22, fill: ink, 'font-size': '11.4', 'font-weight': '800' }, safeTrunc(title, 40)));
    svg.appendChild(mk('text', { x: vbW - 16, y: 22, 'text-anchor': 'end', fill: contourCol, 'font-size': '10.2', 'font-weight': '800' },
      contour === 'rising' ? '↗ RISING' : contour === 'falling' ? '↘ FALLING' : '↗↘ RISE-FALL'));

    // Pitch stave box (y: 38..168)
    svg.appendChild(mk('rect', { x: 16, y: 38, width: vbW - 32, height: 130, rx: 10, fill: panel, stroke: border, 'stroke-width': '1' }));
    [66, 102, 138].forEach(function (gy, gi) {
      svg.appendChild(mk('line', { x1: 48, y1: gy, x2: vbW - 26, y2: gy, stroke: border, 'stroke-width': '0.9', 'stroke-dasharray': '4 3' }));
      svg.appendChild(mk('text', { x: 42, y: gy + 3, 'text-anchor': 'end', fill: muted, 'font-size': '7.8', 'font-weight': '700' }, gi === 0 ? 'Cao' : gi === 1 ? 'Vừa' : 'Thấp'));
    });

    // Character-length proportional X layout across [52..516] so long English words never collide or overflow
    var leftEdge = 52, rightEdge = vbW - 22;
    var usableW = rightEdge - leftEdge;
    var weights = words.map(function (w) { return Math.max(3.4, w.length + 1.8); });
    var totalWeight = 0;
    weights.forEach(function (wt) { totalWeight += wt; });
    var minFontCap = 12.4;
    var slotCenters = [];
    var cursorX = leftEdge;
    words.forEach(function (w, idx) {
      var slotW = usableW * (weights[idx] / Math.max(1, totalWeight));
      slotCenters.push(cursorX + slotW / 2);
      cursorX += slotW;
      var fitFs = (slotW - 6) / Math.max(1, w.length * 0.60);
      if (fitFs < minFontCap) minFontCap = fitFs;
    });
    var wordFs = Math.max(8.4, Math.min(12.4, minFontCap));
    var n = words.length;
    var pitchPts = [];

    words.forEach(function (w, i) {
      var x = n === 1 ? (leftEdge + rightEdge) / 2 : slotCenters[i];
      var st = Number(stresses[i]) || 0;
      var isLast = i === n - 1;
      var py = st >= 2 ? 78 : st === 1 ? 98 : 118;
      if (isLast) {
        py = contour === 'rising' ? 56 : contour === 'falling' ? 146 : 92;
      } else if (contour === 'rise-fall' && i === Math.max(0, n - 2)) {
        py = 58;
      }
      pitchPts.push({ x: x, y: py, st: st, word: w });
    });

    // Smooth continuous pitch contour path painted BEFORE stress dots so dots sit cleanly on top
    var dParts = [];
    pitchPts.forEach(function (pt, idx) {
      if (idx === 0) {
        dParts.push('M ' + pt.x.toFixed(1) + ' ' + pt.y.toFixed(1));
      } else {
        var prev = pitchPts[idx - 1];
        var mx = (prev.x + pt.x) / 2;
        dParts.push('C ' + mx.toFixed(1) + ' ' + prev.y.toFixed(1) + ' ' + mx.toFixed(1) + ' ' + pt.y.toFixed(1) + ' ' + pt.x.toFixed(1) + ' ' + pt.y.toFixed(1));
      }
    });
    var pitchPath = mk('path', { d: dParts.join(' '), fill: 'none', stroke: contourCol, 'stroke-width': '3', 'stroke-linecap': 'round' });
    svg.appendChild(pitchPath);
    var pLen = 500;
    try { pLen = Math.max(60, pitchPath.getTotalLength()); } catch (_) {}
    pitchPath.setAttribute('stroke-dasharray', String(pLen));

    var wordEls = [];
    pitchPts.forEach(function (pt, i) {
      var st = pt.st;
      var g = mk('g', { opacity: '1' });
      g.appendChild(mk('circle', {
        cx: pt.x.toFixed(1), cy: pt.y.toFixed(1), r: st >= 2 ? '7.6' : (st === 1 ? '5.4' : '3.8'),
        fill: st >= 2 ? stressRed : (st === 1 ? (isDark ? '#60A5FA' : '#2563EB') : muted),
        stroke: panel, 'stroke-width': '1.8',
      }));
      var wordY = (wordFs < 9.0 && n >= 10 && i % 2 === 1) ? 202 : 192;
      g.appendChild(mk('text', {
        x: pt.x.toFixed(1), y: wordY, 'text-anchor': 'middle',
        fill: st >= 2 ? stressRed : ink,
        'font-size': wordFs.toFixed(1),
        'font-weight': st >= 2 ? '900' : '700',
      }, pt.word));
      svg.appendChild(g);
      wordEls.push({ el: g, idx: i });
    });

    var bead = mk('circle', { cx: pitchPts[0].x.toFixed(1), cy: pitchPts[0].y.toFixed(1), r: '5.5', fill: '#F59E0B', stroke: '#FFFFFF', 'stroke-width': '1.6' });
    svg.appendChild(bead);

    // IPA transcription box & Grammar/Intonation note
    var cleanIpa = safeTrunc(ipa, 68);
    var ipaFs = cleanIpa.length > 54 ? '10.2' : cleanIpa.length > 42 ? '11.2' : '12.2';
    svg.appendChild(mk('rect', { x: 16, y: 212, width: vbW - 32, height: 34, rx: 8, fill: isDark ? '#172554' : '#EFF6FF', stroke: isDark ? '#3B82F6' : '#93C5FD', 'stroke-width': '1' }));
    svg.appendChild(mk('text', { x: vbW / 2, y: 233, 'text-anchor': 'middle', fill: isDark ? '#93C5FD' : '#1D4ED8', 'font-size': ipaFs, 'font-weight': '800' }, cleanIpa));

    var cleanNote = safeTrunc(note, 80);
    svg.appendChild(mk('text', { x: 16, y: 268, fill: ink, 'font-size': cleanNote.length > 68 ? '9.1' : '9.8', 'font-weight': '700' }, cleanNote));
    svg.appendChild(mk('circle', { cx: 22, cy: 290, r: 5, fill: stressRed }));
    svg.appendChild(mk('text', { x: 32, y: 293.5, fill: muted, 'font-size': '9', 'font-weight': '700' }, 'Trọng âm chính (Primary Stress ●)'));
    svg.appendChild(mk('circle', { cx: 232, cy: 290, r: 3.5, fill: muted }));
    svg.appendChild(mk('text', { x: 241, y: 293.5, fill: muted, 'font-size': '9', 'font-weight': '700' }, 'Âm không nhấn (Unstressed ○)'));

    host.appendChild(svg);

    function setProgressI(p) {
      var cl = Math.max(0.08, Math.min(1, Number(p) || 0));
      var g = Math.min(1, cl / 0.80);
      pitchPath.setAttribute('stroke-dashoffset', (pLen * (1 - g)).toFixed(1));
      try {
        var pt = pitchPath.getPointAtLength(pLen * g);
        bead.setAttribute('cx', pt.x.toFixed(1));
        bead.setAttribute('cy', pt.y.toFixed(1));
      } catch (_) {}
      wordEls.forEach(function (we) {
        var thr = (we.idx / Math.max(1, wordEls.length)) * 0.72;
        we.el.setAttribute('opacity', cl >= thr ? '1' : '0.3');
      });
    }
    setProgressI(0.92);
    return { setProgress: setProgressI, update: setProgressI };
  }

  global.EditorialViz = {
    timeline: timeline,
    venn: venn,
    syntaxTree: syntaxTree,
    englishIntonation: englishIntonation,
  };
})(typeof window !== 'undefined' ? window : globalThis);
