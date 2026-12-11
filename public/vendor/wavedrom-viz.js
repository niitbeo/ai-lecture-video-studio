/* AI Lecture Video Studio — Offline Digital Timing Diagram Engine (WaveViz)
 * WaveJSON (WaveDrom-compatible) deterministic SVG renderer for CLK, I2C, SPI, UART, PWM,
 * logic states (0/1/x/z), data buses (=), rising/falling clock edges (p/P/n/N) & live scan cursor.
 * Zero external CDN. 60fps window.__seek(p) compatible.
 */
(function (global) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';

  function elOf(t) { return typeof t === 'string' ? document.querySelector(t) : t; }
  function makeEl(tag, attrs, text) {
    var el = document.createElementNS(SVG_NS, tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { el.setAttribute(k, String(attrs[k])); });
    if (text !== undefined && text !== null) el.textContent = String(text);
    return el;
  }
  function detectDark(opts) {
    if (opts && typeof opts.isDark === 'boolean') return opts.isDark;
    try {
      var cs = getComputedStyle(document.body);
      var m = (cs.backgroundColor || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/i);
      if (m && (m[4] === undefined || Number(m[4]) > 0.2)) return (0.299 * +m[1] + 0.587 * +m[2] + 0.114 * +m[3]) < 130;
    } catch (_) {}
    return false;
  }

  function timing(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {} };
    var isDark = detectDark(opts);
    var signals = (opts && Array.isArray(opts.signals) && opts.signals.length)
      ? opts.signals
      : [
          { name: 'CLK', wave: 'P.......' },
          { name: 'CS_N', wave: '10.....1' },
          { name: 'MOSI', wave: 'x.=..=.x', data: ['ADDR 0x48', 'DATA 0xA5'] },
          { name: 'ACK', wave: '0....10.' },
        ];

    var maxCycles = 1;
    var maxSigNameLen = 4;
    signals.forEach(function (s) {
      maxCycles = Math.max(maxCycles, String(s.wave || '').length);
      maxSigNameLen = Math.max(maxSigNameLen, String(s.name || '').trim().length);
    });

    var labelW = Math.max(92, Math.min(164, Math.round(maxSigNameLen * 7.4 + 22)));
    var rowH = 44;
    var topPad = 28;
    var botPad = 22;
    var cellW = Math.max(34, Math.min(54, Math.floor(420 / Math.max(4, maxCycles))));
    var vbW = labelW + maxCycles * cellW + 24;
    var vbH = topPad + signals.length * rowH + botPad;

    var bg = isDark ? '#0B1324' : '#FFFFFF';
    var ink = isDark ? '#F8FAFC' : '#0F172A';
    var muted = isDark ? '#64748B' : '#94A3B8';
    var gridStroke = isDark ? 'rgba(148,163,184,0.14)' : 'rgba(15,23,42,0.09)';
    var wireColor = isDark ? '#38BDF8' : '#0284C7';
    var clkColor = isDark ? '#F59E0B' : '#D97706';
    var busFill = isDark ? 'rgba(56,189,248,0.18)' : 'rgba(2,132,199,0.11)';

    host.innerHTML = '';
    var svg = makeEl('svg', {
      viewBox: '0 0 ' + vbW + ' ' + vbH,
      width: '100%',
      height: '100%',
      preserveAspectRatio: 'xMidYMid meet',
      style: 'display:block;border-radius:12px;background:' + bg + ';border:1px solid ' + (isDark ? 'rgba(148,163,184,0.22)' : '#CBD5E1') + ';font-family:ui-monospace,SFMono-Regular,Menlo,monospace;',
    });

    if (opts && opts.title) {
      svg.appendChild(makeEl('text', { x: 14, y: 18, fill: ink, 'font-size': '11', 'font-weight': '800' }, opts.title));
    }

    // Vertical cycle gridlines + cycle indices
    for (var c = 0; c <= maxCycles; c++) {
      var gx = labelW + c * cellW;
      svg.appendChild(makeEl('line', { x1: gx, y1: topPad - 4, x2: gx, y2: vbH - botPad, stroke: gridStroke, 'stroke-width': '1', 'stroke-dasharray': '3 3' }));
      if (c < maxCycles) {
        svg.appendChild(makeEl('text', { x: gx + cellW / 2, y: vbH - 7, 'text-anchor': 'middle', fill: muted, 'font-size': '9', 'font-weight': '700' }, 'T' + c));
      }
    }

    var rowGroups = [];
    signals.forEach(function (sig, ri) {
      var yTop = topPad + ri * rowH + 8;
      var yBot = topPad + ri * rowH + rowH - 10;
      var yMid = (yTop + yBot) / 2;
      var g = makeEl('g');

      svg.appendChild(makeEl('text', { x: labelW - 10, y: yMid + 4, 'text-anchor': 'end', fill: ink, 'font-size': '11', 'font-weight': '800' }, sig.name || ('SIG' + ri)));

      var wave = String(sig.wave || '');
      var dataArr = Array.isArray(sig.data) ? sig.data : [];
      var dataIdx = 0;
      var prev = '';
      var i = 0;
      while (i < wave.length) {
        var ch = wave[i];
        var span = 1;
        while (i + span < wave.length && wave[i + span] === '.') span++;
        var x0 = labelW + i * cellW;
        var x1 = x0 + span * cellW;

        if (ch === 'p' || ch === 'P' || ch === 'n' || ch === 'N') {
          var riseFirst = (ch === 'p' || ch === 'P');
          for (var k = 0; k < span; k++) {
            var cx0 = x0 + k * cellW;
            var cxM = cx0 + cellW / 2;
            var cx1 = cx0 + cellW;
            var dClk = riseFirst
              ? ('M ' + cx0 + ' ' + yBot + ' L ' + cx0 + ' ' + yTop + ' L ' + cxM + ' ' + yTop + ' L ' + cxM + ' ' + yBot + ' L ' + cx1 + ' ' + yBot)
              : ('M ' + cx0 + ' ' + yTop + ' L ' + cx0 + ' ' + yBot + ' L ' + cxM + ' ' + yBot + ' L ' + cxM + ' ' + yTop + ' L ' + cx1 + ' ' + yTop);
            g.appendChild(makeEl('path', { d: dClk, fill: 'none', stroke: clkColor, 'stroke-width': '2.2', 'stroke-linejoin': 'round' }));
            if (ch === 'P') {
              g.appendChild(makeEl('polygon', { points: cx0 + ',' + (yMid - 4) + ' ' + (cx0 - 3.5) + ',' + (yMid + 3) + ' ' + (cx0 + 3.5) + ',' + (yMid + 3), fill: clkColor }));
            }
          }
        } else if (ch === '0' || ch === '1') {
          var yVal = ch === '1' ? yTop : yBot;
          if ((prev === '0' && ch === '1') || (prev === '1' && ch === '0')) {
            g.appendChild(makeEl('line', { x1: x0, y1: prev === '1' ? yTop : yBot, x2: x0, y2: yVal, stroke: wireColor, 'stroke-width': '2.2' }));
          }
          g.appendChild(makeEl('line', { x1: x0, y1: yVal, x2: x1, y2: yVal, stroke: wireColor, 'stroke-width': '2.2' }));
        } else if (ch === 'z' || ch === 'Z') {
          g.appendChild(makeEl('line', { x1: x0, y1: yMid, x2: x1, y2: yMid, stroke: muted, 'stroke-width': '1.8', 'stroke-dasharray': '4 3' }));
        } else if (ch === '=' || ch === '2' || ch === '3' || ch === '4' || ch === '5' || ch === 'x') {
          var bev = 5;
          var pts = [
            x0 + ',' + yMid,
            (x0 + bev) + ',' + yTop,
            (x1 - bev) + ',' + yTop,
            x1 + ',' + yMid,
            (x1 - bev) + ',' + yBot,
            (x0 + bev) + ',' + yBot,
          ].join(' ');
          var fill = ch === 'x' ? (isDark ? 'rgba(148,163,184,0.16)' : 'rgba(148,163,184,0.22)') : busFill;
          g.appendChild(makeEl('polygon', { points: pts, fill: fill, stroke: ch === 'x' ? muted : wireColor, 'stroke-width': '1.8' }));
          if (ch !== 'x') {
            var lbl = String(dataArr[dataIdx++] || '').trim();
            if (lbl) {
              var maxBusChars = Math.max(2, Math.floor((x1 - x0 - 10) / 6.3));
              var fitLbl = lbl.length > maxBusChars
                ? (maxBusChars <= 3 ? lbl.slice(0, maxBusChars) : (lbl.slice(0, maxBusChars - 1).trim() + '…'))
                : lbl;
              g.appendChild(makeEl('text', { x: (x0 + x1) / 2, y: yMid + 3.5, 'text-anchor': 'middle', fill: ink, 'font-size': '9.5', 'font-weight': '800' }, fitLbl));
            }
          }
        }
        prev = ch;
        i += span;
      }
      svg.appendChild(g);
      rowGroups.push(g);
    });

    // Animated time scanline cursor synced to progress
    var cursor = makeEl('line', { x1: labelW, y1: topPad - 6, x2: labelW, y2: vbH - botPad + 2, stroke: '#EF4444', 'stroke-width': '2', opacity: '0.85' });
    svg.appendChild(cursor);
    host.appendChild(svg);

    function setProgress(p) {
      var cl = Math.max(0, Math.min(1, Number(p) || 0));
      var curX = labelW + cl * (maxCycles * cellW);
      cursor.setAttribute('x1', curX.toFixed(1));
      cursor.setAttribute('x2', curX.toFixed(1));
      rowGroups.forEach(function (g, idx) {
        var v = Math.max(0.15, Math.min(1, (cl - idx * 0.05) / 0.25));
        g.setAttribute('opacity', v.toFixed(2));
      });
    }
    setProgress(0.82);
    return { setProgress: setProgress, update: setProgress };
  }

  global.WaveViz = {
    timing: timing,
  };
})(typeof window !== 'undefined' ? window : globalThis);
