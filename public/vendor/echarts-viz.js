/**
 * EChartsViz v1.0 — OpenMAIC-Grade Offline Deterministic Data & Instrument Engine
 * Powered by Apache ECharts 6 (100% offline, 0 CDN, 60fps window.__seek(p) compatible).
 *
 * Eliminates LLM raw-SVG trigonometry bugs forever by rendering gauges, radars,
 * bars, lines, pies/donuts, funnels, and scatters with Apache ECharts' native
 * layout, label-avoidance, and crisp high-DPI canvas engine.
 *
 * Exposes window.EChartsViz:
 *   - gauge(target, opts)   : Precision semicircle/arc spectrum gauge with color zones, ticks & pivoting needle
 *   - radar(target, opts)   : Multi-axis analytical compass/radar with auto-wrapped Vietnamese labels
 *   - bar(target, opts)     : Vertical/horizontal/grouped bar with containLabel & clean value labels
 *   - line(target, opts)    : Smooth line/area chart with left-to-right progress reveal
 *   - pie(target, opts)     : Pie / donut ring with hideOverlap label layout & center readout
 *   - funnel(target, opts)  : Tapered multi-stage filtration funnel
 *   - scatter(target, opts) : Annotated correlation/quadrant scatter plot
 */
(function (global) {
  'use strict';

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

  function themeTokens(opts) {
    var isDark = detectDark(opts && opts.isDark);
    return {
      isDark: isDark,
      ink: isDark ? '#F8FAFC' : '#0F172A',
      subInk: isDark ? '#CBD5E1' : '#334155',
      muted: isDark ? '#94A3B8' : '#64748B',
      grid: isDark ? 'rgba(148,163,184,0.16)' : 'rgba(15,23,42,0.10)',
      ringBg: isDark ? 'rgba(30,41,59,0.55)' : 'rgba(241,245,249,0.7)',
      surface: isDark ? '#0F172A' : '#FFFFFF',
      border: isDark ? 'rgba(148,163,184,0.28)' : 'rgba(15,23,42,0.14)',
      colors: isDark
        ? ['#38BDF8', '#34D399', '#FBBF24', '#A78BFA', '#F87171', '#2DD4BF', '#FB923C']
        : ['#0284C7', '#059669', '#D97706', '#7C3AED', '#DC2626', '#0D9488', '#EA580C'],
    };
  }

  function wrapLabel(text, maxChars) {
    var s = String(text || '').trim();
    var limit = maxChars || 14;
    if (s.length <= limit) return s;
    var words = s.split(/\s+/);
    var lines = [];
    var cur = '';
    for (var i = 0; i < words.length; i++) {
      var next = cur ? cur + ' ' + words[i] : words[i];
      if (next.length <= limit || !cur) {
        cur = next;
      } else {
        lines.push(cur);
        cur = words[i];

      }
    }
    if (cur) lines.push(cur);
    return lines.join('\n');
  }

  function formatVal(v, unit) {
    var n = Number(v);
    if (!Number.isFinite(n)) return String(v || '');
    // Preserve the supplied measurement, even below 0.05 or above 1000.
    var txt = n.toLocaleString('vi-VN', { maximumSignificantDigits: 17 });
    if (!unit) return txt;
    var u = String(unit).trim();
    return u === '%' || u === '°' || u === 'đ' ? txt + u : txt + ' ' + u;
  }

  function chartError(method, detail) {
    var message = 'EChartsViz.' + method + ': ' + detail;
    (global.__H5_CONTRACT_ERRORS__ || (global.__H5_CONTRACT_ERRORS__ = [])).push(message);
    throw new RangeError(message);
  }

  function chartNumber(value, method) {
    if (typeof value === 'string' && /^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)(?:e[+-]?\d+)?$/i.test(value.trim())) {
      value = Number(value.trim().replace(',', '.'));
    }
    if (!Number.isFinite(value)) chartError(method, 'Thiếu số liệu hữu hạn.');
    return value;
  }

  function metricText(value, unit) {
    var suffix = String(unit || '').trim();
    return String(value).replace('.', ',') + (suffix && !/^[%°]/.test(suffix) ? ' ' : '') + suffix;
  }

  function mountHost(target, opts, hasLegendBar) {
    var host = resolveEl(target);
    if (!host || !global.echarts) return null;
    var cs = null;
    try {
      cs = global.getComputedStyle ? global.getComputedStyle(host) : null;
    } catch (_) {}
    var rect = host.getBoundingClientRect ? host.getBoundingClientRect() : { width: 0, height: 0 };
    var hasCssHeight =
      rect.height >= 80 ||
      Boolean(host.style.height) ||
      Boolean(cs && cs.height && cs.height !== 'auto' && parseFloat(cs.height) >= 80);

    host.innerHTML = '';
    host.style.boxSizing = 'border-box';
    host.style.display = 'flex';
    host.style.flexDirection = 'column';
    host.style.alignItems = 'stretch';
    host.style.justifyContent = 'space-between';
    host.style.overflow = 'hidden';
    host.style.width = host.style.width || '100%';
    if (!hasCssHeight && !host.style.minHeight) {
      host.style.minHeight = (opts && opts.minHeight) || '220px';
    }

    var chartBox = document.createElement('div');
    chartBox.style.position = 'relative';
    chartBox.style.flex = '1 1 0%';
    chartBox.style.width = '100%';
    chartBox.style.minHeight = hasLegendBar ? '165px' : '180px';
    chartBox.style.overflow = 'hidden';
    host.appendChild(chartBox);

    var dpr = Math.max(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);
    var chart = global.echarts.init(chartBox, null, {
      renderer: 'canvas',
      devicePixelRatio: dpr,
    });

    function syncSize() {
      try {
        var hostCs = global.getComputedStyle ? global.getComputedStyle(host) : null;
        var padV = hostCs ? (parseFloat(hostCs.paddingTop) || 0) + (parseFloat(hostCs.paddingBottom) || 0) : 0;
        var padH = hostCs ? (parseFloat(hostCs.paddingLeft) || 0) + (parseFloat(hostCs.paddingRight) || 0) : 0;
        var sibH = 0;
        for (var si = 0; si < host.children.length; si++) {
          if (host.children[si] !== chartBox) {
            sibH += (host.children[si].offsetHeight || 0) + 6;
          }
        }
        var availW = host.clientWidth > 10 ? Math.floor(host.clientWidth - padH) : chartBox.clientWidth;
        var availH = host.clientHeight > 10 ? Math.floor(host.clientHeight - padV - sibH) : chartBox.clientHeight;
        if (availW > 10 && availH > 10) {
          if (availH < 180) {
            chartBox.style.minHeight = '0px';
          }
          if (Math.abs(chartBox.clientHeight - availH) > 1) {
            chartBox.style.height = availH + 'px';
          }
          if (Math.abs(chart.getWidth() - availW) > 1 || Math.abs(chart.getHeight() - availH) > 1) {
            chart.resize({ width: availW, height: availH });
          }
        }
      } catch (_) {}
    }

    var ro = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(syncSize);
      ro.observe(host);
      ro.observe(chartBox);
    }
    if (typeof global.addEventListener === 'function') {
      global.addEventListener('resize', syncSize);
    }
    setTimeout(syncSize, 60);
    setTimeout(syncSize, 200);

    return {
      el: host,
      host: host,
      chartBox: chartBox,
      chart: chart,
      syncSize: syncSize,
      destroy: function () {
        if (ro) try { ro.disconnect(); } catch (_) {}
        if (typeof global.removeEventListener === 'function') {
          global.removeEventListener('resize', syncSize);
        }
        try { chart.dispose(); } catch (_) {}
      },
    };
  }

  function normalizeDatasets(opts, defaultLabel, method) {
    // ECharts accepts both primitive samples and per-point option objects.
    // Normalize before computing limits, stack totals, labels and animation.
    return readDatasets(opts, defaultLabel).map(function (series) {
      series.pointColors = series.data.map(function (point) {
        return point && point.itemStyle && point.itemStyle.color;
      });
      series.data = series.data.map(function (point) {
        return chartNumber(point && typeof point === 'object' ? point.value : point, method);
      });
      return series;
    });
  }

  function readDatasets(opts, defaultLabel) {
    var src =
      Array.isArray(opts.datasets) && opts.datasets.length
        ? opts.datasets
        : Array.isArray(opts.series) && opts.series.length
          ? opts.series
          : null;
    if (src) {
      return src.map(function (ds, i) {
        return {
          label: ds.label || ds.name || defaultLabel + ' ' + (i + 1),
          data: Array.isArray(ds.data) ? ds.data : Array.isArray(ds.values) ? ds.values : [],
          color:
            ds.color ||
            ds.colors ||
            (ds.lineStyle && ds.lineStyle.color) ||
            (ds.itemStyle && ds.itemStyle.color),
          area: Boolean(ds.area || ds.areaStyle || opts.area),
        };
      });
    }
    return [
      {
        label: opts.label || opts.name || defaultLabel,
        data: Array.isArray(opts.data) ? opts.data : Array.isArray(opts.values) ? opts.values : [],
        color: opts.colors || opts.color,
        area: Boolean(opts.area),
      },
    ];
  }

  /**
   * 1. Precision Semicircle / Spectrum Intensity Gauge
   * EChartsViz.gauge("#g", {
   *   ticks: ["M1","M2","M3","M4","M5","M6","M7"],
   *   zones: [
   *     { to: 4, color: "#10B981", label: "M1-M4: Ý tưởng của người học" },
   *     { to: 5, color: "#F59E0B", label: "M5: Hỗ trợ viết đoạn" },
   *     { to: 7, color: "#EF4444", label: "M6-M7: Ý tưởng của AI" }
   *   ],
   *   value: 7,
   *   statusText: "Mức 7: Sinh toàn bộ bài (Vi phạm)"
   * })
   */
  function gauge(target, opts) {
    opts = opts || {};
    var tk = themeTokens(opts);
    var ticks = Array.isArray(opts.ticks) && opts.ticks.length >= 2
      ? opts.ticks
      : Array.isArray(opts.labels) && opts.labels.length >= 2
        ? opts.labels
        : Array.isArray(opts.levels) && opts.levels.length >= 2
          ? opts.levels
          : null;

    var minVal = chartNumber(opts.min ?? (ticks ? 1 : 0), 'gauge');
    var maxVal = chartNumber(opts.max ?? (ticks ? ticks.length : 100), 'gauge');
    var targetVal = chartNumber(opts.value ?? opts.targetValue ?? opts.target, 'gauge');
    var startVal = chartNumber(opts.startValue ?? targetVal, 'gauge');
    if (maxVal <= minVal || Math.min(startVal,targetVal) < minVal || Math.max(startVal,targetVal) > maxVal) {
      chartError('gauge', 'Giá trị hoặc miền đo không hợp lệ.');
    }

    // Normalize zones into ECharts [[stopFraction, color], ...] (accepts BOTH [{ to, color, label }] AND [[stop, color, label]])
    var rawZones = Array.isArray(opts.zones) && opts.zones.length
      ? opts.zones
      : Array.isArray(opts.segments) && opts.segments.length
        ? opts.segments
        : Array.isArray(opts.stops) && opts.stops.length
          ? opts.stops
          : [{ to: 1, color: tk.colors[0] }];

    // Detect if zone `to` values are in domain scale (e.g. 120, 140, 180) or normalized 0..1
    var maxZoneTo = 0;
    for (var zi = 0; zi < rawZones.length; zi++) {
      var rz = rawZones[zi];
      var zt = Array.isArray(rz) ? Number(rz[0]) : Number(rz && (rz.to !== undefined ? rz.to : rz.max));
      if (Number.isFinite(zt) && zt > maxZoneTo) maxZoneTo = zt;
    }
    var zonesAreDomain = maxZoneTo > 1.01;
    var colorStops = [];
    for (var zj = 0; zj < rawZones.length; zj++) {
      var z = rawZones[zj];
      var rawTo = Array.isArray(z) ? Number(z[0]) : Number(z && (z.to !== undefined ? z.to : z.max));
      var zCol = Array.isArray(z) ? z[1] : (z && z.color);
      var frac;
      if (Number.isFinite(rawTo)) {
        frac = zonesAreDomain ? (rawTo - minVal) / (maxVal - minVal) : rawTo;
      } else {
        frac = (zj + 1) / rawZones.length;
      }
      frac = Math.max(0.02, Math.min(1, frac));
      colorStops.push([frac, zCol || tk.colors[zj % tk.colors.length]]);
    }
    if (colorStops.length && colorStops[colorStops.length - 1][0] < 0.999) {
      colorStops[colorStops.length - 1][0] = 1;
    }

    function colorAtValue(v) {
      var f = (v - minVal) / (maxVal - minVal);
      for (var k = 0; k < colorStops.length; k++) {
        if (f <= colorStops[k][0] + 0.001) return colorStops[k][1];
      }
      return colorStops.length ? colorStops[colorStops.length - 1][1] : tk.colors[0];
    }

    var legendItems = [];
    if (Array.isArray(opts.legend) && opts.legend.length) {
      legendItems = opts.legend;
    } else {
      for (var li = 0; li < rawZones.length; li++) {
        var zLbl = Array.isArray(rawZones[li]) ? rawZones[li][2] : (rawZones[li] && rawZones[li].label);
        var zClr = Array.isArray(rawZones[li]) ? rawZones[li][1] : (rawZones[li] && rawZones[li].color);
        if (zLbl) {
          legendItems.push({ color: zClr || colorStops[li][1], text: zLbl });
        }
      }
    }

    var mounted = mountHost(target, opts, legendItems.length > 0);
    if (!mounted) return { setProgress: function () {}, destroy: function () {} };
    mounted.host.setAttribute('data-metric-chart','gauge');

    if (legendItems.length > 0) {
      var legBar = document.createElement('div');
      legBar.style.display = 'flex';
      legBar.style.flexWrap = 'wrap';
      legBar.style.justifyContent = 'center';
      legBar.style.alignItems = 'center';
      legBar.style.gap = '8px 16px';
      legBar.style.padding = '6px 10px 4px';
      legBar.style.borderTop = '1px solid ' + tk.border;
      legBar.style.fontFamily = 'Be Vietnam Pro, system-ui, sans-serif';
      legBar.style.fontSize = '11.5px';
      legBar.style.fontWeight = '600';
      legBar.style.color = tk.subInk;
      for (var k = 0; k < legendItems.length; k++) {
        var it = legendItems[k];
        var itemEl = document.createElement('span');
        itemEl.style.display = 'inline-flex';
        itemEl.style.alignItems = 'center';
        itemEl.style.gap = '6px';
        var dot = document.createElement('span');
        dot.style.width = '9px';
        dot.style.height = '9px';
        dot.style.borderRadius = '999px';
        dot.style.background = it.color || tk.colors[k % tk.colors.length];
        dot.style.flexShrink = '0';
        var txt = document.createElement('span');
        txt.textContent = String(it.text || it.label || '');
        itemEl.appendChild(dot);
        itemEl.appendChild(txt);
        legBar.appendChild(itemEl);
      }
      mounted.host.appendChild(legBar);
    }

    var splitNum = ticks ? ticks.length - 1 : typeof opts.splitNumber === 'number' ? opts.splitNumber : 5;
    var unit = opts.unit || '';
    var statusText = opts.statusText || opts.subtitle || '';

    function buildOption(curVal, revealFrac) {
      var portrait = global.innerHeight > global.innerWidth && mounted.host.clientWidth >= global.innerWidth*.72;
      var activeColor = opts.statusColor || colorAtValue(curVal);
      var displayDetail = metricText(curVal, unit);
      if (statusText && revealFrac >= 0.45) displayDetail += '\n' + statusText;
      return {
        animation: false,
        title: opts.title
          ? {
              text: opts.title,
              left: 'center',
              top: 4,
              textStyle: {
                color: tk.subInk,
                fontSize: 15,
                fontWeight: 700,
                fontFamily: 'Be Vietnam Pro, system-ui, sans-serif',
              },
            }
          : undefined,
        series: [
          {
            type: 'gauge',
            startAngle: 192,
            endAngle: -12,
            center: ['50%', opts.title ? '67%' : '64%'],
            radius: opts.title ? '86%' : '92%',
            min: minVal,
            max: maxVal,
            splitNumber: splitNum,
            axisLine: {
              roundCap: colorStops.length <= 1,
              lineStyle: {
                width: typeof opts.axisLineWidth === 'number' ? opts.axisLineWidth : 22,
                color: colorStops,
              },
            },
            pointer: {
              show: true,
              icon: 'path://M -4 14 L -1.5 -100 L 1.5 -100 L 4 14 Z',
              length: '46%',
              width: 8,
              offsetCenter: [0, '0%'],
              itemStyle: {
                color: opts.pointerColor || (tk.isDark ? '#F8FAFC' : '#1E293B'),
                shadowBlur: 10,
                shadowColor: tk.isDark ? 'rgba(56,189,248,0.45)' : 'rgba(15,23,42,0.28)',
              },
            },
            anchor: {
              show: true,
              showAbove: true,
              size: 18,
              itemStyle: {
                color: tk.surface,
                borderColor: activeColor,
                borderWidth: 5,
                shadowBlur: 8,
                shadowColor: activeColor,
              },
            },
            axisTick: {
              show: !ticks,
              distance: -(typeof opts.axisLineWidth === 'number' ? opts.axisLineWidth : 22),
              length: 6,
              lineStyle: { color: tk.surface, width: 1.5 },
            },
            splitLine: {
              distance: -(typeof opts.axisLineWidth === 'number' ? opts.axisLineWidth : 22),
              length: typeof opts.axisLineWidth === 'number' ? opts.axisLineWidth : 22,
              lineStyle: { color: tk.surface, width: 2.5 },
            },
            axisLabel: {
              color: tk.subInk,
              distance: 24,
              fontSize: portrait ? 16 : 15,
              fontWeight: 700,
              fontFamily: 'Be Vietnam Pro, system-ui, sans-serif',
              formatter: function (v) {
                if (ticks) {
                  var idx = Math.round(((v - minVal) / (maxVal - minVal)) * (ticks.length - 1));
                  return ticks[idx] !== undefined ? ticks[idx] : '';
                }
                return metricText(Number(v.toPrecision(12)), '');
              },
            },
            title: { show: false },
            detail: {
              valueAnimation: false,
              offsetCenter: [0, '30%'],
              fontSize: portrait ? 20 : statusText && statusText.length > 24 ? 13.5 : 15,
              fontWeight: 800,
              fontFamily: 'Be Vietnam Pro, system-ui, sans-serif',
              color: activeColor,
              formatter: function () {
                return displayDetail;
              },
            },
            data: [{ value: curVal }],
          },
        ],
      };
    }

    function setProgress(p) {
      mounted.syncSize();
      var clamped = clamp01(p);
      var sweep = easeOutCubic(Math.min(1, Math.max(0, (clamped - 0.04) / 0.58)));
      var cur = sweep === 1 ? targetVal : Number((startVal + (targetVal - startVal) * sweep).toPrecision(12));
      mounted.chart.setOption(buildOption(cur, sweep), { notMerge: true, lazyUpdate: false });
    }

    setProgress(0.85);
    return { chart: mounted.chart, setProgress: setProgress, destroy: mounted.destroy };
  }

  /**
   * 2. Multi-Axis Analytical Radar / Compass
   * EChartsViz.radar("#rad", {
   *   axes: [
   *     { name: "Lượng (phạm vi mẫu)", value: 85, max: 100 },
   *     { name: "Cường độ khẳng định", value: 92, max: 100 },
   *     { name: "Phạm vi áp dụng", value: 78, max: 100 },
   *     { name: "Chủ thể hành động", value: 68, max: 100 }
   *   ]
   * })
   */
  function radar(target, opts) {
    opts = opts || {};
    var tk = themeTokens(opts);
    var rawAxes = Array.isArray(opts.axes) ? opts.axes : Array.isArray(opts.indicators) ? opts.indicators : [];
    if (rawAxes.length < 3) chartError('radar', 'Cần ít nhất ba trục có tên và số liệu.');
    var rawSeries = Array.isArray(opts.series) && opts.series.length ? opts.series : [{
      name: opts.seriesName || opts.label || 'Mức độ',
      values: opts.values ?? rawAxes.map(function (axis) { return axis && axis.value; }),
      color: opts.color || tk.colors[0],
    }];
    var seriesValues = rawSeries.map(function (s) {
      var values = s && (s.values ?? s.data);
      if (!Array.isArray(values) || values.length !== rawAxes.length) chartError('radar', 'Mỗi trục cần đúng một giá trị cho từng nhóm.');
      return Array.from(values, function (value) {return chartNumber(value,'radar');});
    });
    var autoMin = 0, autoMax = 0;
    seriesValues.forEach(function (series) {
      series.forEach(function (v) { autoMin = Math.min(autoMin,v); autoMax = Math.max(autoMax,v); });
    });
    var indicators = Array.from(rawAxes, function (axis, i) {
      var name = typeof axis === 'string' ? axis : axis && (axis.name || axis.label);
      if (typeof name !== 'string' || !name.trim()) chartError('radar', 'Thiếu nhãn trục.');
      var values = seriesValues.map(function (series) { return series[i]; });
      var min = chartNumber(axis.min ?? opts.min ?? autoMin,'radar');
      var max = chartNumber(axis.max ?? opts.max ?? autoMax,'radar');
      if (min === max && axis.max == null && opts.max == null) max = min + 1;
      if (min >= max || values.some(function (v) {return v < min || v > max;})) chartError('radar', 'Giá trị vượt miền trục ' + name + '.');
      return {name:wrapLabel(name.trim(),14),min:min,max:max};
    });

    var mounted = mountHost(target, opts, false);
    if (!mounted) return { setProgress: function () {}, destroy: function () {} };
    mounted.host.setAttribute('data-metric-chart','radar');

    function setProgress(p) {
      mounted.syncSize();
      var portrait = global.innerHeight > global.innerWidth && mounted.host.clientWidth >= global.innerWidth*.72;
      var compactH = mounted.el && mounted.el.clientHeight > 0 && mounted.el.clientHeight < 275;
      var sweep = easeOutCubic(Math.min(1, Math.max(0, (clamp01(p) - 0.04) / 0.56)));
      var seriesColors = [];
      var dataSeries = rawSeries.map(function (s, idx) {
        var col = s.color || tk.colors[idx % tk.colors.length];
        seriesColors.push(col);
        return {
          name: s.name || 'Nhóm ' + (idx + 1),
          value: seriesValues[idx],
          symbol: 'circle',
          symbolSize: 7,
          lineStyle: { width: 2.5, color: col },
          itemStyle: { color: col, borderColor: tk.surface, borderWidth: 2 },
          areaStyle: { color: col, opacity: 0.06 + 0.18*sweep },
        };
      });

      mounted.chart.setOption(
        {
          animation: false,
          color: seriesColors,
          legend: rawSeries.length > 1
            ? {
                bottom: 2,
                textStyle: { color: tk.subInk, fontSize: 15, fontWeight: 600 },
              }
            : undefined,
          radar: {
            shape: opts.shape || 'polygon',
            radius: rawSeries.length > 1 ? (compactH ? '45%' : '54%') : (compactH ? '50%' : '58%'),
            center: ['50%', rawSeries.length > 1 ? (compactH ? '44%' : '48%') : '52%'],
            splitNumber: opts.rings || 4,
            indicator: indicators,
            axisName: {
              formatter: function (name, indicator) {
                var index = indicators.findIndex(function (axis) {return axis.name === name;});
                if (index < 0 || rawSeries.length !== 1) return name;
                var cleanName = String(name || '').replace(/\s*\(\s*\d+(?:[.,]\d+)?\s*(?:\/\s*\d+)?\s*\)\s*$/g, '').trim();
                var unitStr = typeof opts.unit === 'string' ? opts.unit.trim() : '';
                if (/^\//.test(unitStr)) {
                  return cleanName + '\n' + metricText(seriesValues[0][index], unitStr);
                }
                return cleanName + '\n' + metricText(seriesValues[0][index], opts.unit) + ' / ' + metricText(indicator.max, opts.unit);
              },
              color: tk.ink,
              fontSize: portrait ? 17 : 15,
              fontWeight: 700,
              lineHeight: portrait ? 21 : 15,
              fontFamily: 'Be Vietnam Pro, system-ui, sans-serif',
            },
            axisNameGap: 10,
            splitLine: { lineStyle: { color: tk.grid } },
            splitArea: {
              areaStyle: {
                color: tk.isDark
                  ? ['rgba(56,189,248,0.03)', 'rgba(15,23,42,0.12)']
                  : ['rgba(2,132,199,0.03)', 'rgba(255,255,255,0.4)'],
              },
            },
            axisLine: { lineStyle: { color: tk.grid } },
          },
          series: [{ type: 'radar', data: dataSeries }],
        },
        { notMerge: true, lazyUpdate: false },
      );
    }

    setProgress(0.85);
    return { chart: mounted.chart, setProgress: setProgress, destroy: mounted.destroy };
  }

  // Authored charts may provide a flat category list or an ECharts axis config.
  function categoryLabels(opts) {
    var axis = opts.xAxis;
    var flat = Array.isArray(axis) && axis.every(function (v) {
      return typeof v === 'string' || typeof v === 'number';
    });
    var candidates = [opts.labels, opts.categories, flat ? axis : axis && axis.data];
    return candidates.find(function (v) { return Array.isArray(v) && v.length; }) || [];
  }

  /**
   * 3. Bar / Grouped Bar / Horizontal Bar (OpenMAIC chartOption parity)
   */
  function bar(target, opts) {
    opts = opts || {};
    var tk = themeTokens(opts);
    var labels = categoryLabels(opts);
    var horizontal = Boolean(opts.horizontal);
    var unit = opts.unit || '';
    var rawDs = normalizeDatasets(opts, 'Giá trị', 'bar');
    var isStacked = Boolean((opts.stack || opts.stacked) && rawDs.length > 1);
    var titleText = opts.title ? String(opts.title).trim() : '';

    var mounted = mountHost(target, opts, false);
    if (!mounted) return { setProgress: function () {}, destroy: function () {} };

    var minVal = 0;
    var maxVal = 0;
    if (isStacked) {
      var colCount = Math.max(
        labels.length,
        rawDs.reduce(function (m, ds) { return Math.max(m, (ds.data || []).length); }, 0),
      );
      for (var ci = 0; ci < colCount; ci++) {
        var posSum = 0;
        var negSum = 0;
        rawDs.forEach(function (ds) {
          var n = Number((ds.data || [])[ci]) || 0;
          if (n >= 0) posSum += n;
          else negSum += n;
        });
        if (posSum > maxVal) maxVal = posSum;
        if (negSum < minVal) minVal = negSum;
      }
    } else {
      rawDs.forEach(function (ds) {
        (ds.data || []).forEach(function (v) {
          var n = Number(v) || 0;
          if (n < minVal) minVal = n;
          if (n > maxVal) maxVal = n;
        });
      });
    }
    var hasNegative = minVal < 0;
    var hasPositive = maxVal > 0;
    var span = Math.max(1, maxVal - minVal);
    var isPct100Stack = isStacked && !hasNegative && Math.abs(maxVal - 100) <= 0.6;
    function niceStepFor(sp) {
      var rough = Math.max(0.5, sp / 5);
      var mag = Math.pow(10, Math.floor(Math.log10(rough)));
      var norm = rough / mag;
      var mult = norm <= 1.2 ? 1 : norm <= 2.4 ? 2 : norm <= 5.5 ? 5 : 10;
      return mult * mag;
    }
    var bStep = niceStepFor(span);
    var rawBarMin = hasNegative ? (minVal - Math.max(Math.abs(minVal) * 0.25, span * 0.16)) : 0;
    var rawBarMax = hasPositive ? (maxVal + Math.max(Math.abs(maxVal) * (isStacked ? 0.08 : 0.16), span * (isStacked ? 0.06 : 0.12))) : 0;
    var paddedMin = hasNegative ? Math.floor(rawBarMin / bStep) * bStep : 0;
    var paddedMax = isPct100Stack ? 100 : hasPositive ? Math.ceil(rawBarMax / bStep) * bStep : 0;

    function setProgress(p) {
      mounted.syncSize();
      var clamped = clamp01(p);
      var count = Math.max(1, labels.length);
      var seriesColors = [];
      var cw = (mounted.chart && mounted.chart.getWidth()) || (mounted.host && mounted.host.clientWidth) || 0;
      var narrowW = cw > 0 && cw < 560;
      var series = rawDs.map(function (ds, di) {
        var seriesColor = Array.isArray(ds.color)
          ? ds.color[0]
          : ds.color || tk.colors[di % tk.colors.length];
        seriesColors.push(seriesColor);
        var isLastStackLayer = isStacked && di === rawDs.length - 1;
        var vals = (ds.data || []).map(function (v, idx) {
          var start = (idx / count) * 0.25;
          var local = easeOutCubic((clamped - start) / 0.3);
          var num = v;
          var itemColor = ds.pointColors[idx] || (Array.isArray(ds.color)
            ? ds.color[idx % ds.color.length]
            : ds.color || (hasNegative && hasPositive && rawDs.length === 1 ? (num < 0 ? '#DC2626' : '#059669') : seriesColor));
          var radius = isStacked
            ? isLastStackLayer
              ? (horizontal ? [0, 6, 6, 0] : [6, 6, 0, 0])
              : [0, 0, 0, 0]
            : horizontal
              ? num < 0
                ? [6, 0, 0, 6]
                : [0, 6, 6, 0]
              : num < 0
                ? [0, 0, 6, 6]
                : [6, 6, 0, 0];
          return {
            value: num * local,
            _raw: num,
            itemStyle: { color: itemColor, borderRadius: radius },
            label: {
              show: local > 0.55 && (!isStacked || Math.abs(num) >= span * 0.065),
              position: isStacked ? 'inside' : horizontal ? (num < 0 ? 'left' : 'right') : num < 0 ? 'bottom' : 'top',
              distance: isStacked ? 0 : 6,
              color: isStacked ? '#FFFFFF' : tk.ink,
              textShadowColor: isStacked ? 'rgba(15, 23, 42, 0.55)' : undefined,
              textShadowBlur: isStacked ? 2 : 0,
              fontSize: 15,
              fontWeight: 700,
              formatter: function () {
                return formatVal(num, unit);
              },
            },
          };
        });
        return {
          name: ds.label || 'Series ' + (di + 1),
          type: 'bar',
          color: seriesColor,
          itemStyle: { color: seriesColor },
          barMaxWidth: isStacked ? (narrowW ? 36 : 52) : (narrowW ? 28 : 42),
          stack: isStacked ? 'total' : undefined,
          labelLayout: { hideOverlap: true },
          data: vals,
        };
      });

      var catWrapLen = horizontal ? (narrowW ? 15 : 18) : (narrowW && labels.length >= 5 ? 10 : 14);
      var catAxis = {
        type: 'category',
        data: labels.map(function (l) { return wrapLabel(l, catWrapLen); }),
        axisLine: { lineStyle: { color: tk.grid } },
        axisTick: { show: false },
        axisLabel: {
          color: tk.subInk,
          fontSize: 15,
          lineHeight: !horizontal && narrowW && labels.length >= 5 ? 12.5 : 14.5,
          fontWeight: 600,
          interval: 0,
        },
      };
      var valAxis = {
        type: 'value',
        min: paddedMin,
        max: paddedMax > paddedMin ? paddedMax : undefined,
        splitLine: { lineStyle: { color: tk.grid } },
        axisLabel: { color: tk.muted, fontSize: 15 },
      };

      var hasLegend = rawDs.length > 1;
      var gridTop = (titleText ? 22 : 0) + (hasLegend ? 34 : 24);

      mounted.chart.setOption(
        {
          animation: false,
          color: seriesColors,
          title: titleText
            ? {
                text: titleText,
                left: 'center',
                top: 0,
                textStyle: { color: tk.ink, fontSize: 15, fontWeight: 800 },
              }
            : undefined,
          legend: hasLegend
            ? { top: titleText ? 20 : 2, textStyle: { color: tk.subInk, fontSize: 15, fontWeight: 600 } }
            : undefined,
          grid: {
            left: horizontal && hasNegative ? 18 : 14,
            right: horizontal ? 56 : 16,
            top: gridTop,
            bottom: !horizontal && hasNegative ? 22 : 12,
            containLabel: true,
          },
          xAxis: horizontal ? valAxis : catAxis,
          yAxis: horizontal ? catAxis : valAxis,
          series: series,
        },
        { notMerge: true, lazyUpdate: false },
      );
    }

    setProgress(0.85);
    return { chart: mounted.chart, setProgress: setProgress, destroy: mounted.destroy };
  }

  /**
   * 4. Smooth Line / Area Chart
   */
  function line(target, opts) {
    opts = opts || {};
    var tk = themeTokens(opts);
    var labels = categoryLabels(opts);
    var unit = opts.unit || '';
    var rawDs = normalizeDatasets(opts, 'Xu hướng', 'line');
    var titleText = opts.title ? String(opts.title).trim() : '';

    if (!labels.length && rawDs[0] && Array.isArray(rawDs[0].data) && rawDs[0].data.length) {
      labels = rawDs[0].data.map(function (_, i) {
        return 'M' + (i + 1);
      });
    }

    var minVal = 0;
    var maxVal = 0;
    var hasAnyPoint = false;
    rawDs.forEach(function (ds) {
      (ds.data || []).forEach(function (v) {
        var n = Number(v);
        if (!Number.isFinite(n)) return;
        if (!hasAnyPoint) {
          minVal = n;
          maxVal = n;
          hasAnyPoint = true;
        } else {
          if (n < minVal) minVal = n;
          if (n > maxVal) maxVal = n;
        }
      });
    });
    var hasNegative = hasAnyPoint && minVal < 0;
    var hasPositive = hasAnyPoint && maxVal > 0;
    var span = Math.max(1, maxVal - minVal);
    var lRough = Math.max(0.5, span / 5);
    var lMag = Math.pow(10, Math.floor(Math.log10(lRough)));
    var lNorm = lRough / lMag;
    var lStep = (lNorm <= 1.2 ? 1 : lNorm <= 2.4 ? 2 : lNorm <= 5.5 ? 5 : 10) * lMag;
    var rawLineMin = minVal - Math.max(Math.abs(minVal) * 0.18, span * 0.14);
    var rawLineMax = maxVal + Math.max(Math.abs(maxVal) * 0.14, span * 0.12);
    var paddedMin = hasNegative ? Math.floor(rawLineMin / lStep) * lStep : undefined;
    var paddedMax = hasPositive ? Math.ceil(rawLineMax / lStep) * lStep : undefined;

    var mounted = mountHost(target, opts, false);
    if (!mounted) return { setProgress: function () {}, destroy: function () {} };

    function setProgress(p) {
      mounted.syncSize();
      var compactLineH = mounted.el && mounted.el.clientHeight > 0 && mounted.el.clientHeight < 265;
      var squeezeRatio = compactLineH ? 0.21 : 0.16;
      var frac = easeOutCubic(Math.min(1, clamp01(p) / 0.65));
      var totalCols = Math.max(
        labels.length,
        rawDs.reduce(function (m, ds) {
          return Math.max(m, (ds.data || []).length);
        }, 0),
      );
      var visibleCount = Math.max(1, Math.round(totalCols * frac));
      var seriesColors = [];
      var cw = (mounted.chart && mounted.chart.getWidth()) || (mounted.host && mounted.host.clientWidth) || 0;
      var narrowW = cw > 0 && cw < 560;
      var series = rawDs.map(function (ds, di) {
        var col = Array.isArray(ds.color) ? ds.color[0] : ds.color || tk.colors[di % tk.colors.length];
        seriesColors.push(col);
        var arr = (ds.data || []).map(function (v, idx) {
          if (idx >= visibleCount) return null;
          var num = v;
          var pos = num < 0 ? 'bottom' : 'top';
          var showLbl = true;
          var dist = 5;

          if (rawDs.length > 1) {
            var gapAbove = Infinity;
            var gapBelow = Infinity;
            var duplicateHigherIdx = false;
            rawDs.forEach(function (other, oi) {
              if (oi === di) return;
              var ov = Number((other.data || [])[idx]);
              if (!Number.isFinite(ov)) return;
              if (ov > num) {
                gapAbove = Math.min(gapAbove, ov - num);
              } else if (ov < num) {
                gapBelow = Math.min(gapBelow, num - ov);
              } else {
                if (oi < di) {
                  gapAbove = 0;
                  duplicateHigherIdx = true;
                } else {
                  gapBelow = 0;
                }
              }
            });

            if (duplicateHigherIdx && idx === 0) {
              showLbl = false;
            } else {
              var bestSide = gapAbove >= gapBelow ? 'top' : 'bottom';
              var bestGap = Math.max(gapAbove, gapBelow);
              pos = bestSide;

              // When squeezed tightly between upper & lower series (e.g. 3+ converging series)
              if (rawDs.length >= 3 && Number.isFinite(gapAbove) && Number.isFinite(gapBelow) && bestGap < span * squeezeRatio) {
                if (idx === totalCols - 1) {
                  pos = 'right';
                  dist = 6;
                } else if (idx === 0) {
                  pos = 'left';
                  dist = 6;
                } else {
                  showLbl = false;
                }
              } else if (!hasNegative && pos === 'bottom' && num >= 0 && num < span * 0.12) {
                // Prevent bottom label near y=0 from sitting right on the x-axis baseline
                if (idx === 0) {
                  pos = 'left';
                  dist = 6;
                } else if (idx === totalCols - 1) {
                  pos = 'right';
                  dist = 6;
                } else if (gapAbove >= span * 0.14) {
                  pos = 'top';
                }
              }
            }
          }

          return {
            value: num,
            label: {
              show: showLbl,
              position: pos,
              distance: dist,
              color: tk.ink,
              fontSize: 15,
              fontWeight: 700,
              formatter: function () { return formatVal(num, unit); },
            },
          };
        });
        return {
          name: ds.label || 'Series ' + (di + 1),
          type: 'line',
          color: col,
          smooth: opts.smooth !== false,
          symbolSize: 8,
          lineStyle: { width: 3, color: col },
          itemStyle: { color: col, borderColor: tk.surface, borderWidth: 2 },
          areaStyle: ds.area || opts.area ? { color: col, opacity: 0.14 } : undefined,
          labelLayout: { hideOverlap: true },
          markLine:
            di === 0 && hasNegative && hasPositive
              ? {
                  silent: true,
                  symbol: 'none',
                  label: { show: false },
                  lineStyle: { color: tk.muted, width: 1.3, type: 'dashed', opacity: 0.6 },
                  data: [{ yAxis: 0 }],
                }
              : undefined,
          data: arr,
        };
      });

      var hasLegend = rawDs.length > 1;
      var gridTop = (titleText ? 22 : 0) + (hasLegend ? 34 : 24);

      mounted.chart.setOption(
        {
          animation: false,
          color: seriesColors,
          title: titleText
            ? {
                text: titleText,
                left: 'center',
                top: 0,
                textStyle: { color: tk.ink, fontSize: 15, fontWeight: 800 },
              }
            : undefined,
          legend: hasLegend
            ? { top: titleText ? 20 : 2, textStyle: { color: tk.subInk, fontSize: 15, fontWeight: 600 } }
            : undefined,
          grid: { left: 16, right: 26, top: gridTop, bottom: 12, containLabel: true },
          xAxis: {
            type: 'category',
            data: labels,
            axisLine: { lineStyle: { color: tk.grid } },
            axisLabel: { color: tk.subInk, fontSize: 15, fontWeight: 600 },
          },
          yAxis: {
            type: 'value',
            min: paddedMin,
            max: paddedMax,
            splitLine: { lineStyle: { color: tk.grid } },
            axisLabel: { color: tk.muted, fontSize: 15 },
          },
          series: series,
        },
        { notMerge: true, lazyUpdate: false },
      );
    }

    setProgress(0.85);
    return { chart: mounted.chart, setProgress: setProgress, destroy: mounted.destroy };
  }

  /**
   * 5. Pie / Donut Ring Chart with hideOverlap
   */
  function pie(target, opts) {
    opts = opts || {};
    var tk = themeTokens(opts);
    var items = Array.isArray(opts.items) && opts.items.length
      ? opts.items
      : Array.isArray(opts.slices) && opts.slices.length
        ? opts.slices
        : Array.isArray(opts.data) && opts.data.length && opts.data[0] && typeof opts.data[0] === 'object'
          ? opts.data
          : Array.isArray(opts.series) && opts.series.length && Array.isArray(opts.series[0].data)
            ? opts.series[0].data
            : (opts.labels || []).map(function (l, i) {
                return { name: l, value: Number((opts.values || opts.data || [])[i]) || 0 };
              });
    var isDonut = opts.donut !== false;
    var mounted = mountHost(target, opts, false);
    if (!mounted) return { setProgress: function () {}, destroy: function () {} };

    function setProgress(p) {
      mounted.syncSize();
      var cw = (mounted.chart && mounted.chart.getWidth()) || (mounted.host && mounted.host.clientWidth) || 0;
      var narrowW = cw > 0 && cw < 560;
      var sweep = easeOutCubic(Math.min(1, clamp01(p) / 0.65));
      var visible = items.map(function (it, i) {
        return {
          name: it.name || it.label || '',
          value: (Number(it.value) || 0) * Math.max(0.02, sweep),
          itemStyle: { color: it.color || tk.colors[i % tk.colors.length] },
        };
      });

      mounted.chart.setOption(
        {
          animation: false,
          legend: { bottom: 2, textStyle: { color: tk.subInk, fontSize: narrowW ? 10 : 11, fontWeight: 600 } },
          title: opts.centerText && isDonut
            ? {
                text: opts.centerText,
                subtext: opts.centerSub || '',
                left: 'center',
                top: narrowW ? '35%' : '38%',
                textStyle: { color: tk.ink, fontSize: narrowW ? 15 : 18, fontWeight: 800 },
                subtextStyle: { color: tk.muted, fontSize: narrowW ? 10 : 11 },
              }
            : undefined,
          series: [
            {
              type: 'pie',
              radius: isDonut
                ? (narrowW ? (items.length >= 5 ? ['22%', '40%'] : ['28%', '48%']) : ['44%', '70%'])
                : (narrowW ? (items.length >= 5 ? '40%' : '48%') : '68%'),
              center: ['50%', narrowW ? (items.length >= 5 ? '35%' : '40%') : '45%'],
              padAngle: 2,
              itemStyle: { borderRadius: 5, borderColor: tk.surface, borderWidth: 2 },
              labelLine: narrowW
                ? { show: true, length: 10, length2: 8 }
                : { show: true },
              label: narrowW && items.length >= 5
                ? {
                    show: sweep > 0.35,
                    color: tk.subInk,
                    fontSize: 15,
                    fontWeight: 700,
                    formatter: '{d}%',
                  }
                : {
                    show: sweep > 0.35,
                    color: tk.subInk,
                    fontSize: narrowW ? 10.5 : 11,
                    lineHeight: narrowW ? 13 : 15,
                    fontWeight: 600,
                    width: narrowW ? 108 : 175,
                    overflow: 'break',
                    formatter: '{b}: {d}%',
                  },
              labelLayout: { hideOverlap: true },
              data: visible,
            },
          ],
        },
        { notMerge: true, lazyUpdate: false },
      );
    }

    setProgress(0.85);
    return { chart: mounted.chart, setProgress: setProgress, destroy: mounted.destroy };
  }

  /**
   * 6. Multi-Stage Funnel Chart
   */
  function funnel(target, opts) {
    opts = opts || {};
    var tk = themeTokens(opts);
    var rawStages = Array.isArray(opts.stages) && opts.stages.length
      ? opts.stages
      : Array.isArray(opts.items) && opts.items.length
        ? opts.items
        : Array.isArray(opts.data) && opts.data.length && typeof opts.data[0] === 'object'
          ? opts.data
          : Array.isArray(opts.series) && opts.series[0] && Array.isArray(opts.series[0].data)
            ? opts.series[0].data
            : Array.isArray(opts.labels) && opts.labels.length
              ? opts.labels.map(function (name, idx) {
                  var values = opts.values || opts.data || [];
                  if (values.length !== opts.labels.length) chartError('funnel','Số lượng nhãn và giá trị khác nhau.');
                  return {name:name,value:values[idx]};
                })
              : [];
    if (!rawStages.length) chartError('funnel','Cần các giai đoạn và số liệu từ học liệu.');
    var stages = Array.from(rawStages, function (st) {
      var name = st && (st.label || st.name || st.title);
      if (typeof name !== 'string' || !name.trim()) chartError('funnel','Thiếu tên giai đoạn.');
      var value = chartNumber(st.value ?? st.val,'funnel');
      if (value < 0) chartError('funnel','Giá trị giai đoạn phải không âm.');
      return {name:name.trim(),value:value,color:st.color};
    });
    var peak = stages.reduce(function (max, row) {return Math.max(max,row.value);},0);
    var titleText = opts.title ? String(opts.title).trim() : '';
    var unit = opts.unit !== undefined ? String(opts.unit) : '';
    var mounted = mountHost(target, opts, false);
    if (!mounted) return { setProgress: function () {}, destroy: function () {} };
    mounted.host.setAttribute('data-metric-chart','funnel');

    function setProgress(p) {
      mounted.syncSize();
      var cw = (mounted.chart && mounted.chart.getWidth()) || (mounted.host && mounted.host.clientWidth) || 0;
      var portrait = global.innerHeight > global.innerWidth && mounted.host.clientWidth >= global.innerWidth*.72;
      var narrowW = cw > 0 && cw < 560;
      var clamped = clamp01(p);
      var count = Math.max(1, rawStages.length);
      var shown = Math.max(1, Math.ceil(easeOutCubic(Math.min(1, clamped / 0.65)) * count));
      var data = stages.slice(0, shown).map(function (st, i) {
        return {
          name: st.name,
          value: st.value,
          itemStyle: { color: (st && st.color) || tk.colors[i % tk.colors.length], borderColor: tk.surface, borderWidth: 2 },
        };
      });

      mounted.chart.setOption(
        {
          animation: false,
          title: titleText
            ? {
                text: titleText,
                left: 'center',
                top: 0,
                textStyle: { color: tk.ink, fontSize: narrowW ? 11.5 : 12.5, fontWeight: 800 },
              }
            : undefined,
          series: [
            {
              type: 'funnel',
              sort: opts.sort || 'none',
              left: narrowW ? '3%' : '5%',
              right: narrowW ? '3%' : '5%',
              top: titleText ? 30 : 12,
              bottom: 12,
              min: 0, max: peak || 1, minSize: '0%',
              maxSize: narrowW ? '96%' : '95%',
              gap: 4,
              label: {
                show: true,
                position: 'inside',
                color: '#FFFFFF',
                fontSize: portrait ? 17 : narrowW ? 10.5 : 12,
                lineHeight: portrait ? 21 : narrowW ? 13.5 : 15,
                fontWeight: 700,
                backgroundColor: 'rgba(15, 23, 42, 0.42)',
                borderRadius: 5,
                padding: [2, 7],
                textShadowColor: 'rgba(15, 23, 42, 0.55)',
                textShadowBlur: 2,
                fontFamily: 'Be Vietnam Pro, system-ui, sans-serif',
                formatter: function (params) {
                  var nm = String(params.name || '');
                  var valStr = metricText(params.value, unit);
                  var full = nm + ' · ' + valStr;
                  return wrapLabel(full, narrowW ? 32 : 46);
                },
              },
              data: data,
            },
          ],
        },
        { notMerge: true, lazyUpdate: false },
      );
    }

    setProgress(0.85);
    return { chart: mounted.chart, setProgress: setProgress, destroy: mounted.destroy };
  }

  /**
   * 7. Annotated Correlation / Quadrant Scatter Plot
   */
  function scatter(target, opts) {
    opts = opts || {};
    var tk = themeTokens(opts);
    var rawPoints =
      Array.isArray(opts.points) && opts.points.length
        ? opts.points
        : Array.isArray(opts.data) && opts.data.length
          ? opts.data
          : Array.isArray(opts.series) && opts.series[0] && Array.isArray(opts.series[0].data)
            ? opts.series[0].data
            : [];
    var points = rawPoints.map(function (pt) {
      if (Array.isArray(pt)) {
        return { x: pt[0], y: pt[1], label: pt[2] || '' };
      }
      var valArr = pt && Array.isArray(pt.value) ? pt.value : null;
      return {
        x: pt && pt.x !== undefined ? pt.x : valArr ? valArr[0] : 0,
        y: pt && pt.y !== undefined ? pt.y : valArr ? valArr[1] : 0,
        label: (pt && (pt.label || pt.name)) || '',
        color: pt && (pt.color || (pt.itemStyle && pt.itemStyle.color)),
        size: pt && (pt.size || pt.symbolSize),
      };
    });
    var titleText = opts.title ? String(opts.title).trim() : '';
    var xLabel = opts.xLabel || (opts.xAxis && opts.xAxis.name) ? String(opts.xLabel || opts.xAxis.name).trim() : '';
    var yLabel = opts.yLabel || (opts.yAxis && opts.yAxis.name) ? String(opts.yLabel || opts.yAxis.name).trim() : '';
    var mounted = mountHost(target, opts, false);
    if (!mounted) return { setProgress: function () {}, destroy: function () {} };

    // Optional least-squares trendline when opts.trendline / opts.regression is requested
    var trendCoords = null;
    if ((opts.trendline || opts.regression) && points.length >= 3) {
      var nPt = points.length;
      var sx = 0, sy = 0, sxy = 0, sxx = 0;
      var minX = Infinity, maxX = -Infinity;
      points.forEach(function (pt) {
        var px = Number(pt.x) || 0;
        var py = Number(pt.y) || 0;
        sx += px; sy += py; sxy += px * py; sxx += px * px;
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
      });
      var denom = nPt * sxx - sx * sx;
      if (Math.abs(denom) > 1e-6 && maxX > minX) {
        var slope = (nPt * sxy - sx * sy) / denom;
        var intercept = (sy - slope * sx) / nPt;
        trendCoords = [
          [minX, Number((intercept + slope * minX).toFixed(2))],
          [maxX, Number((intercept + slope * maxX).toFixed(2))],
        ];
      }
    }

    function setProgress(p) {
      mounted.syncSize();
      var count = Math.max(1, points.length);
      var shown = Math.max(1, Math.ceil(easeOutCubic(Math.min(1, clamp01(p) / 0.65)) * count));
      var data = points.slice(0, shown).map(function (pt, i) {
        var col = pt.color || opts.color || tk.colors[i % tk.colors.length];
        return {
          value: [Number(pt.x) || 0, Number(pt.y) || 0],
          symbolSize: pt.size || opts.symbolSize || 14,
          itemStyle: { color: col, borderColor: tk.surface, borderWidth: 2 },
          label: pt.label
            ? {
                show: true,
                position: 'top',
                distance: 5,
                color: tk.ink,
                backgroundColor: tk.isDark ? 'rgba(15, 23, 42, 0.82)' : 'rgba(255, 255, 255, 0.86)',
                borderRadius: 3,
                padding: [1, 4],
                fontSize: 15,
                fontWeight: 700,
                formatter: String(pt.label),
              }
            : undefined,
        };
      });

      var gridTop = (titleText ? 22 : 0) + (yLabel ? 28 : 16);
      var seriesArr = [
        {
          type: 'scatter',
          z: 4,
          labelLayout: { moveOverlap: 'shiftY', hideOverlap: true },
          data: data,
        },
      ];
      if (trendCoords && shown >= Math.ceil(count * 0.7)) {
        seriesArr.push({
          type: 'line',
          z: 2,
          silent: true,
          symbol: 'none',
          lineStyle: { color: opts.trendColor || '#D97706', width: 2.2, type: 'dashed' },
          data: trendCoords,
        });
      }

      mounted.chart.setOption(
        {
          animation: false,
          title: titleText
            ? {
                text: titleText,
                left: 'center',
                top: 0,
                textStyle: { color: tk.ink, fontSize: 15, fontWeight: 800 },
              }
            : undefined,
          grid: {
            left: 16,
            right: 26,
            top: gridTop,
            bottom: xLabel ? 30 : 12,
            containLabel: true,
          },
          xAxis: {
            type: 'value',
            scale: opts.zeroOrigin ? false : true,
            min: typeof opts.xMin === 'number' ? opts.xMin : undefined,
            max: typeof opts.xMax === 'number' ? opts.xMax : undefined,
            name: xLabel,
            nameLocation: 'middle',
            nameGap: 21,
            nameTextStyle: { color: tk.subInk, fontSize: 15, fontWeight: 700 },
            splitLine: { lineStyle: { color: tk.grid } },
            axisLabel: { color: tk.muted, fontSize: 15 },
          },
          yAxis: {
            type: 'value',
            scale: opts.zeroOrigin ? false : true,
            min: typeof opts.yMin === 'number' ? opts.yMin : undefined,
            max: typeof opts.yMax === 'number' ? opts.yMax : undefined,
            name: yLabel,
            nameLocation: 'end',
            nameGap: 10,
            nameTextStyle: {
              color: tk.subInk,
              fontSize: 15,
              fontWeight: 700,
              align: 'left',
              padding: [0, 0, 0, -8],
            },
            splitLine: { lineStyle: { color: tk.grid } },
            axisLabel: { color: tk.muted, fontSize: 15 },
          },
          series: seriesArr,
        },
        { notMerge: true, lazyUpdate: false },
      );
    }

    setProgress(0.85);
    return { chart: mounted.chart, setProgress: setProgress, destroy: mounted.destroy };
  }

  function donut(target, opts) {
    var next = Object.assign({}, opts || {}, { donut: true });
    return pie(target, next);
  }

  function horizontalBar(target, opts) {
    var next = Object.assign({}, opts || {}, { horizontal: true });
    return bar(target, next);
  }

  /**
   * 8. Floating Financial Waterfall Bridge Chart
   */
  function waterfall(target, opts) {
    opts = opts || {};
    var tk = themeTokens(opts);
    var unit = opts.unit || '';
    var titleText = opts.title ? String(opts.title).trim() : '';
    var rawSteps = Array.isArray(opts.steps) && opts.steps.length
      ? opts.steps
      : Array.isArray(opts.items) && opts.items.length
        ? opts.items
        : (opts.labels || []).map(function (l, i) {
            var v = Number((opts.values || opts.data || [])[i]) || 0;
            var isLast = i === (opts.labels || []).length - 1 && opts.lastIsTotal !== false;
            return { label: l, value: v, isTotal: i === 0 || isLast };
          });

    var running = 0;
    var parsed = rawSteps.map(function (st, idx) {
      var val = Number(st.value !== undefined ? st.value : st.amount) || 0;
      var isTot = Boolean(st.isTotal || st.type === 'total' || idx === 0);
      var base = 0;
      var height = 0;
      if (isTot) {
        base = 0;
        height = Math.abs(val);
        running = val;
      } else {
        var nextRun = running + val;
        base = Math.min(running, nextRun);
        height = Math.abs(val);
        running = nextRun;
      }
      var col = st.color || (isTot ? (idx === 0 ? '#2563EB' : '#059669') : val >= 0 ? '#059669' : '#DC2626');
      return {
        label: String(st.label || st.name || ('B' + (idx + 1))),
        raw: val,
        isTotal: isTot,
        base: base,
        height: height,
        top: base + height,
        color: col,
      };
    });

    var maxTop = parsed.reduce(function (m, it) { return Math.max(m, it.top); }, 10);
    var mounted = mountHost(target, opts, false);
    if (!mounted) return { setProgress: function () {}, destroy: function () {} };

    function setProgress(p) {
      mounted.syncSize();
      var clamped = clamp01(p);
      var count = Math.max(1, parsed.length);
      var bases = [];
      var heights = [];
      parsed.forEach(function (it, idx) {
        var start = (idx / count) * 0.35;
        var loc = easeOutCubic(Math.min(1, Math.max(0, (clamped - start) / 0.28)));
        bases.push(it.base);
        heights.push({
          value: it.height * loc,
          itemStyle: { color: it.color, borderRadius: [6, 6, 4, 4] },
          label: {
            show: loc > 0.6,
            position: 'top',
            distance: 5,
            color: tk.ink,
            fontSize: 15,
            fontWeight: 800,
            formatter: function () {
              var prefix = !it.isTotal && it.raw > 0 ? '+' : '';
              return prefix + formatVal(it.raw, unit);
            },
          },
        });
      });

      mounted.chart.setOption(
        {
          animation: false,
          title: titleText
            ? {
                text: titleText,
                left: 'center',
                top: 0,
                textStyle: { color: tk.ink, fontSize: 15, fontWeight: 800 },
              }
            : undefined,
          grid: { left: 14, right: 16, top: titleText ? 44 : 26, bottom: 12, containLabel: true },
          xAxis: {
            type: 'category',
            data: parsed.map(function (it) { return wrapLabel(it.label, 14); }),
            axisLine: { lineStyle: { color: tk.grid } },
            axisTick: { show: false },
            axisLabel: { color: tk.subInk, fontSize: 15, fontWeight: 700, interval: 0 },
          },
          yAxis: {
            type: 'value',
            max: Math.ceil(maxTop * 1.18),
            splitLine: { lineStyle: { color: tk.grid } },
            axisLabel: { color: tk.muted, fontSize: 15 },
          },
          series: [
            {
              type: 'bar',
              stack: 'wf',
              silent: true,
              itemStyle: { borderColor: 'transparent', color: 'transparent' },
              emphasis: { itemStyle: { borderColor: 'transparent', color: 'transparent' } },
              data: bases,
            },
            {
              type: 'bar',
              stack: 'wf',
              barMaxWidth: 48,
              data: heights,
            },
          ],
        },
        { notMerge: true, lazyUpdate: false },
      );
    }

    setProgress(0.85);
    return { chart: mounted.chart, setProgress: setProgress, destroy: mounted.destroy };
  }

  function stackedBar(target, opts) {
    var next = Object.assign({}, opts || {}, { stack: true });
    return bar(target, next);
  }

  function withEcCtrlAliases(fn) {
    return function () {
      var res = fn.apply(this, arguments);
      if (res && typeof res.setProgress === 'function') {
        var sp = res.setProgress;
        if (!res.update) res.update = sp;
        if (!res.animate) {
          res.animate = function (arg) {
            if (arg && typeof arg === 'object' && typeof arg.to === 'function') {
              var proxy = { p: 0 };
              arg.to(proxy, { p: 1, duration: 0.78, ease: 'none', onUpdate: function () { sp(proxy.p); } }, 0);
              return arg;
            }
            return sp(arg);
          };
        }
      }
      return res;
    };
  }

  global.EChartsViz = {
    gauge: withEcCtrlAliases(gauge),
    radar: withEcCtrlAliases(radar),
    bar: withEcCtrlAliases(bar),
    stackedBar: withEcCtrlAliases(stackedBar),
    horizontalBar: withEcCtrlAliases(horizontalBar),
    waterfall: withEcCtrlAliases(waterfall),
    line: withEcCtrlAliases(line),
    pie: withEcCtrlAliases(pie),
    donut: withEcCtrlAliases(donut),
    funnel: withEcCtrlAliases(funnel),
    scatter: withEcCtrlAliases(scatter),
  };
})(typeof window !== 'undefined' ? window : globalThis);
