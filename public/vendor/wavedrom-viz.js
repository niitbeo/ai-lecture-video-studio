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
    var signals = opts && (opts.signals ?? opts.signal);
    if (signals == null || (Array.isArray(signals) && !signals.length)) {
      host.textContent = 'Chưa có dữ liệu tín hiệu.';
      return { setProgress: function () {}, update: function () {} };
    }
    if (!Array.isArray(signals)) throw new Error('WaveViz.timing: signals phải là một danh sách.');
    signals.forEach(function (sig) {
      if (!sig || typeof sig.wave !== 'string' || !/^[01xzZpPnN=2-9][01xzZpPnN=2-9.]*$/.test(sig.wave)) {
        throw new Error('WaveViz.timing: thiếu dạng xung hoặc có ký hiệu chưa hỗ trợ.');
      }
      if (sig.period != null && !(Number.isFinite(sig.period) && sig.period > 0)) {
        throw new Error('WaveViz.timing: chu kỳ phải lớn hơn 0.');
      }
      if (sig.phase != null && sig.phase !== 0) throw new Error('WaveViz.timing: chưa hỗ trợ dịch pha.');
      var labels = busLabels(sig);
      if (labels.length > (sig.wave.match(/[=2-9]/g) || []).length ||
          labels.some(function (v) { return v != null && !['string','number','boolean'].includes(typeof v); })) {
        throw new Error('WaveViz.timing: nhãn bus không khớp các đoạn dữ liệu.');
      }
    });
    function busLabels(sig) {
      if (sig.data == null) return [];
      if (typeof sig.data === 'string') return sig.data.trim() ? sig.data.trim().split(/\s+/) : [];
      if (!Array.isArray(sig.data)) throw new Error('WaveViz.timing: data phải là danh sách hoặc chuỗi.');
      return sig.data;
    }

    var maxCycles = 0;
    var maxSigNameLen = 4;
    signals.forEach(function (s) {
      maxCycles = Math.max(maxCycles, s.wave.length * (s.period || 1));
      maxSigNameLen = Math.max(maxSigNameLen, String(s.name || '').trim().length);
    });

    maxCycles = Math.ceil(maxCycles);
    var labelW = Math.max(92, Math.min(164, Math.round(maxSigNameLen * 9.6 + 22)));
    var rowH = 44;
    var topPad = 28;
    var botPad = 22;
    // Use the available width of a landscape panel. Keep logical cycle positions uniform.
    var panelRatio = host.clientHeight > 0 ? host.clientWidth / host.clientHeight : 1;
    var panelWidth = Math.max(360, panelRatio * (topPad + signals.length * rowH + botPad + 30));
    var cellW = Math.max(42, Math.min(168, Math.floor((panelWidth-labelW-24)/maxCycles)));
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
        svg.appendChild(makeEl('text', { x: gx + cellW / 2, y: vbH - 7, 'text-anchor': 'middle', fill: muted, 'font-size': '13', 'font-weight': '700' }, 'T' + c));
      }
    }

    var legend = [];
    function fitLabel(label, available, fontSize) {
      var capacity = Math.max(2, Math.floor(available / (fontSize * .64)));
      if (Array.from(label).length <= capacity) return label;
      legend.push(label);
      return '#' + legend.length;
    }
    signals.forEach(function (sig, ri) {
      var yTop = topPad + ri * rowH + 8;
      var yBot = topPad + ri * rowH + rowH - 10;
      var yMid = (yTop + yBot) / 2;
      var g = makeEl('g', {'data-wave-lane':ri});

      var name = String(sig.name || ('SIG' + ri));
      var shortName = fitLabel(name, labelW-14, 15);
      svg.appendChild(makeEl('text', { 'data-wave-name':ri, 'data-wave-ref':shortName === name ? '' : shortName, x: labelW - 10, y: yMid + 4, 'text-anchor': 'end', fill: ink, 'font-size': '15', 'font-weight': '800' }, shortName));

      var wave = String(sig.wave || '');
      var dataArr = busLabels(sig);
      var laneCell = cellW * (sig.period || 1);
      var dataIdx = 0;
      var prev = '';
      var i = 0;
      while (i < wave.length) {
        var ch = wave[i];
        var span = 1;
        while (i + span < wave.length && wave[i + span] === '.') span++;
        var x0 = labelW + i * laneCell;
        var x1 = x0 + span * laneCell;

        if (ch === 'p' || ch === 'P' || ch === 'n' || ch === 'N') {
          var riseFirst = (ch === 'p' || ch === 'P');
          for (var k = 0; k < span; k++) {
            var cx0 = x0 + k * laneCell;
            var cxM = cx0 + laneCell / 2;
            var cx1 = cx0 + laneCell;
            var dClk = riseFirst
              ? ('M ' + cx0 + ' ' + yBot + ' L ' + cx0 + ' ' + yTop + ' L ' + cxM + ' ' + yTop + ' L ' + cxM + ' ' + yBot + ' L ' + cx1 + ' ' + yBot)
              : ('M ' + cx0 + ' ' + yTop + ' L ' + cx0 + ' ' + yBot + ' L ' + cxM + ' ' + yBot + ' L ' + cxM + ' ' + yTop + ' L ' + cx1 + ' ' + yTop);
            g.appendChild(makeEl('path', { d: dClk, fill: 'none', stroke: clkColor, 'stroke-width': '2.2', 'stroke-linejoin': 'round' }));
            if (ch === 'P' || ch === 'N') {
              var direction = riseFirst ? 1 : -1;
              g.appendChild(makeEl('polygon', { points: cx0 + ',' + (yMid - 4 * direction) + ' ' + (cx0 - 3.5) + ',' + (yMid + 3 * direction) + ' ' + (cx0 + 3.5) + ',' + (yMid + 3 * direction), fill: clkColor }));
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
        } else if (/[=2-9x]/.test(ch)) {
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
          var label = ch === 'x' ? 'X' : String(dataArr[dataIdx++] ?? '');
          if (label) {
            var shortLabel = fitLabel(label,x1-x0-8,15);
            // Keep the time cursor visible above and below the bus label.
            var labelWidth = Math.min(x1-x0-2, Array.from(shortLabel).length*9.6 + 5);
            g.appendChild(makeEl('rect', {x:(x0+x1-labelWidth)/2, y:yMid-10, width:labelWidth, height:20, rx:2, fill:bg}));
            var text = makeEl('text', { 'data-wave-ref':shortLabel === label ? '' : shortLabel, x: (x0 + x1) / 2, y: yMid + 5, 'text-anchor': 'middle', fill: ink, 'font-size': '15', 'font-weight': '800' }, shortLabel);
            g.appendChild(text);
          }
        }
        prev = /[pP]/.test(ch) ? '0' : /[nN]/.test(ch) ? '1' : ch;
        i += span;
      }
      svg.appendChild(g);
    });

    var legendY = vbH;
    var capacity = Math.max(10, Math.floor((vbW - 30) / 9));
    legend.forEach(function (label, index) {
      var chars = Array.from('#' + (index+1) + ' ' + label);
      var item = makeEl('text', {x:12, fill:ink, 'font-size':14, 'data-wave-legend':index+1});
      for (var n=0; n<chars.length; n+=capacity) {
        legendY += 20;
        item.appendChild(makeEl('tspan', {x:12, y:legendY}, chars.slice(n,n+capacity).join('')));
      }
      svg.appendChild(item);
    });
    if (legend.length) svg.setAttribute('viewBox','0 0 '+vbW+' '+(legendY+10));

    // Animated time scanline cursor synced to progress
    var cursor = makeEl('line', { 'data-wave-cursor':'', x1: labelW, y1: topPad - 6, x2: labelW, y2: vbH - botPad + 2, stroke: '#EF4444', 'stroke-width': '2', opacity: '0.85' });
    svg.insertBefore(cursor,svg.querySelector('text[data-wave-name]'));
    host.appendChild(svg);

    function setProgress(p) {
      var cl = Math.max(0, Math.min(1, Number(p) || 0));
      var curX = labelW + cl * (maxCycles * cellW);
      cursor.setAttribute('x1', curX.toFixed(1));
      cursor.setAttribute('x2', curX.toFixed(1));
    }
    setProgress(0);
    return { setProgress: setProgress, update: setProgress };
  }

  global.WaveViz = {
    timing: timing,
  };
})(typeof window !== 'undefined' ? window : globalThis);
