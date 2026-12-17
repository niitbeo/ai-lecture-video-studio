/**
 * SceneAssets — University-Grade CAD & Editorial Vector Sprite Library + Kinematic Path Helpers.
 *
 * Offline, zero-dependency SVG sprite kit for realistic multi-discipline university lectures:
 *  - Transport / Civil Road & Bridge: truck-top, sedan-top, tractor-trailer-top, sedan-side,
 *    truck-side, tour-bus-side, excavator-side, bridge-girder-section
 *  - Architecture / Civil / Interior: tower-crane, building-elevation, tree-plan, tree-elevation,
 *    human-scale-side, sofa-plan, desk-plan
 *  - Electrical / Electronics: transformer-unit, electric-motor, solar-panel-array, oscilloscope-unit
 *  - Logistics / Supply Chain / Tourism: container-ship-side, warehouse-dock, forklift-side,
 *    airplane-top, hotel-resort
 *  - IT / Infrastructure: server-rack
 *
 * API:
 *  - SceneAssets.list() -> Array<{ id, category, label }>
 *  - SceneAssets.has(id) -> boolean
 *  - SceneAssets.mount(parentSvgOrGroup, spriteId, opts) -> SVGGElement
 *  - SceneAssets.setSteer(el, steerDeg) -> void
 *  - SceneAssets.placeOnPath(el, svgPathEl, t, opts) -> { x, y, angleDeg }
 *  - SceneAssets.placeOffTracking(el, frontPathEl, rearPathEl, t, opts) -> { x, y, angleDeg, steerDeg, front, rear }
 */
(function (root) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';

  function el(tag, attrs, parent) {
    var node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (var k in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, k) && attrs[k] !== undefined && attrs[k] !== null) {
          node.setAttribute(k, String(attrs[k]));
        }
      }
    }
    if (parent) parent.appendChild(node);
    return node;
  }

  function resolveParent(target) {
    if (!target) return null;
    if (typeof target === 'string') return document.querySelector(target);
    return target;
  }

  function shadeColor(hex, amt) {
    if (typeof hex !== 'string' || hex.charAt(0) !== '#' || (hex.length !== 7 && hex.length !== 4)) {
      return hex || '#1E3A8A';
    }
    var h = hex.length === 4
      ? '#' + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3]
      : hex;
    var r = Math.max(0, Math.min(255, parseInt(h.slice(1, 3), 16) + amt));
    var g = Math.max(0, Math.min(255, parseInt(h.slice(3, 5), 16) + amt));
    var b = Math.max(0, Math.min(255, parseInt(h.slice(5, 7), 16) + amt));
    return '#' + [r, g, b].map(function (c) { return c.toString(16).padStart(2, '0'); }).join('');
  }

  /**
   * Sprite builders — each receives (group, opts) and builds crisp multi-layered vector art.
   * Convention:
   *  - Top-view vehicles face +X (right), centered at (0, 0).
   *  - Side-view vehicles/structures face +X (right) with ground contact at y = 0 (extending into -Y).
   */
  var SPRITES = {
    'truck-top': {
      category: 'transport',
      label: 'Xe tải trục dài (nhìn từ trên)',
      meta: { frontAxleX: 30, rearAxleX: -27, length: 92, width: 34 },
      build: function (g, o) {
        var cab = o.color || '#1D4ED8';
        var cabDark = shadeColor(cab, -34);
        var cabLight = shadeColor(cab, 38);
        var cargo = o.accent || '#F8FAFC';
        var cargoBorder = shadeColor(cargo, -55);
        var steer = Number(o.steerDeg) || 0;

        // Soft road shadow
        el('rect', { x: -46, y: -15, width: 94, height: 34, rx: 7, fill: 'rgba(15,23,42,0.16)', transform: 'translate(2, 3)' }, g);

        // Steerable front wheels (left & right)
        var fwL = el('g', { 'data-wheel': 'front', 'data-wx': '30', 'data-wy': '-16', transform: 'translate(30,-16) rotate(' + steer + ')' }, g);
        el('rect', { x: -7, y: -3.2, width: 14, height: 6.4, rx: 2, fill: '#0F172A', stroke: '#334155', 'stroke-width': 0.8 }, fwL);
        var fwR = el('g', { 'data-wheel': 'front', 'data-wx': '30', 'data-wy': '16', transform: 'translate(30,16) rotate(' + steer + ')' }, g);
        el('rect', { x: -7, y: -3.2, width: 14, height: 6.4, rx: 2, fill: '#0F172A', stroke: '#334155', 'stroke-width': 0.8 }, fwR);

        // Dual rear wheels (rigid axle at x = -27)
        [-16.5, -12.5, 12.5, 16.5].forEach(function (wy) {
          el('rect', { x: -34.5, y: wy - 2.3, width: 15, height: 4.6, rx: 1.5, fill: '#0F172A' }, g);
        });

        // Under-chassis bridge between cargo & cab
        el('rect', { x: 10, y: -11, width: 12, height: 22, rx: 2, fill: '#334155' }, g);

        // Cargo bed / insulated freight box (x: -46 .. +13)
        el('rect', { x: -46, y: -15.5, width: 59, height: 31, rx: 3.5, fill: cargo, stroke: '#334155', 'stroke-width': 1.5 }, g);
        el('rect', { x: -43, y: -12.5, width: 53, height: 25, rx: 2, fill: 'none', stroke: cargoBorder, 'stroke-width': 0.9, opacity: 0.65 }, g);
        // Structural roof ribs
        [-35, -25, -15, -5, 5].forEach(function (rx) {
          el('line', { x1: rx, y1: -12.5, x2: rx, y2: 12.5, stroke: cargoBorder, 'stroke-width': 1.0, opacity: 0.5 }, g);
        });
        // Rear bumper + red taillights
        el('rect', { x: -47.5, y: -13, width: 2.5, height: 5.5, rx: 1, fill: '#DC2626' }, g);
        el('rect', { x: -47.5, y: 7.5, width: 2.5, height: 5.5, rx: 1, fill: '#DC2626' }, g);

        // Aerodynamic truck cab (x: +17 .. +46)
        el('path', {
          d: 'M 17 -14.5 L 38 -14.5 Q 45.5 -14 46 -7 L 46 7 Q 45.5 14 38 14.5 L 17 14.5 Q 15.5 14.5 15.5 12.5 L 15.5 -12.5 Q 15.5 -14.5 17 -14.5 Z',
          fill: cab, stroke: cabDark, 'stroke-width': 1.5,
        }, g);
        // Cab roof highlight panel
        el('rect', { x: 18.5, y: -10.5, width: 13.5, height: 21, rx: 3, fill: cabLight, opacity: 0.35 }, g);
        // Wrap-around dark tinted windshield
        el('path', {
          d: 'M 33.5 -12 Q 39.5 -11.5 40.5 -6 L 40.5 6 Q 39.5 11.5 33.5 12 L 32 -9.5 L 32 9.5 Z',
          fill: '#0F172A', opacity: 0.88,
        }, g);
        el('path', {
          d: 'M 33.5 -11.5 Q 39 -11 40 -5.5 L 40 5.5 Q 39 11 33.5 11.5 L 32.5 9.5 L 32.5 -9.5 Z',
          fill: '#1E293B', stroke: '#93C5FD', 'stroke-width': 0.8,
        }, g);
        // Windshield glare streak
        el('line', { x1: 35, y1: -8.5, x2: 38.5, y2: -2.5, stroke: '#E0F2FE', 'stroke-width': 1.3, 'stroke-linecap': 'round', opacity: 0.7 }, g);
        // Side rearview mirrors
        el('path', { d: 'M 36 -14.5 L 39 -19.5 L 35.5 -19.5 L 34 -14.5', fill: '#334155', stroke: '#0F172A', 'stroke-width': 0.8 }, g);
        el('path', { d: 'M 36 14.5 L 39 19.5 L 35.5 19.5 L 34 14.5', fill: '#334155', stroke: '#0F172A', 'stroke-width': 0.8 }, g);
        // Headlights + amber turn signals
        el('rect', { x: 43.8, y: -12, width: 2.6, height: 5.2, rx: 1.2, fill: '#FEF08A', stroke: '#CA8A04', 'stroke-width': 0.6 }, g);
        el('rect', { x: 43.8, y: 6.8, width: 2.6, height: 5.2, rx: 1.2, fill: '#FEF08A', stroke: '#CA8A04', 'stroke-width': 0.6 }, g);
        // Axle center markers (subtle engineering reference dots)
        el('circle', { cx: 30, cy: 0, r: 1.6, fill: '#93C5FD', opacity: 0.75 }, g);
        el('circle', { cx: -27, cy: 0, r: 1.6, fill: '#FB923C', opacity: 0.75 }, g);
      },
    },

    'sedan-top': {
      category: 'transport',
      label: 'Ô tô con Sedan (nhìn từ trên)',
      meta: { frontAxleX: 19, rearAxleX: -18, length: 66, width: 28 },
      build: function (g, o) {
        var body = o.color || '#475569';
        var dark = shadeColor(body, -36);
        var light = shadeColor(body, 42);
        var steer = Number(o.steerDeg) || 0;

        // Soft shadow
        el('rect', { x: -33, y: -13, width: 66, height: 28, rx: 10, fill: 'rgba(15,23,42,0.15)', transform: 'translate(2, 2.5)' }, g);

        // Front steerable wheels
        var fwL = el('g', { 'data-wheel': 'front', 'data-wx': '19', 'data-wy': '-13.5', transform: 'translate(19,-13.5) rotate(' + steer + ')' }, g);
        el('rect', { x: -5.5, y: -2.2, width: 11, height: 4.4, rx: 1.5, fill: '#0F172A' }, fwL);
        var fwR = el('g', { 'data-wheel': 'front', 'data-wx': '19', 'data-wy': '13.5', transform: 'translate(19,13.5) rotate(' + steer + ')' }, g);
        el('rect', { x: -5.5, y: -2.2, width: 11, height: 4.4, rx: 1.5, fill: '#0F172A' }, fwR);
        // Rear wheels
        el('rect', { x: -23.5, y: -15.5, width: 11, height: 4.2, rx: 1.5, fill: '#0F172A' }, g);
        el('rect', { x: -23.5, y: 11.3, width: 11, height: 4.2, rx: 1.5, fill: '#0F172A' }, g);

        // Sculpted sedan body contour
        el('path', {
          d: 'M -27 -12.5 Q -33 -11.5 -33 -5 L -33 5 Q -33 11.5 -27 12.5 L 22 12.8 Q 32.5 11.8 33 5 L 33 -5 Q 32.5 -11.8 22 -12.8 Z',
          fill: body, stroke: dark, 'stroke-width': 1.4,
        }, g);
        // Hood crease lines
        el('line', { x1: 14, y1: -8.5, x2: 29, y2: -6.5, stroke: light, 'stroke-width': 0.9, opacity: 0.55 }, g);
        el('line', { x1: 14, y1: 8.5, x2: 29, y2: 6.5, stroke: light, 'stroke-width': 0.9, opacity: 0.55 }, g);

        // Front windshield (swept)
        el('path', {
          d: 'M 5 -10.2 L 15 -9.2 Q 18.5 -5 18.5 0 Q 18.5 5 15 9.2 L 5 10.2 Q 7 5 7 0 Q 7 -5 5 -10.2 Z',
          fill: '#1E293B', stroke: '#CBD5E1', 'stroke-width': 0.7,
        }, g);
        el('line', { x1: 10, y1: -7.5, x2: 14, y2: -1.5, stroke: '#E0F2FE', 'stroke-width': 1.2, 'stroke-linecap': 'round', opacity: 0.65 }, g);

        // Rear windshield
        el('path', {
          d: 'M -23 -8.8 L -14 -10 Q -15.5 -5 -15.5 0 Q -15.5 5 -14 10 L -23 8.8 Q -25.5 4.5 -25.5 0 Q -25.5 -4.5 -23 -8.8 Z',
          fill: '#1E293B', stroke: '#CBD5E1', 'stroke-width': 0.7,
        }, g);

        // Cabin roof panel + subtle side windows
        el('rect', { x: -14.5, y: -9.4, width: 20, height: 18.8, rx: 4, fill: light, stroke: dark, 'stroke-width': 0.9, opacity: 0.9 }, g);

        // Side mirrors
        el('ellipse', { cx: 11, cy: -14.2, rx: 2.2, ry: 3.2, fill: body, stroke: dark, 'stroke-width': 0.9 }, g);
        el('ellipse', { cx: 11, cy: 14.2, rx: 2.2, ry: 3.2, fill: body, stroke: dark, 'stroke-width': 0.9 }, g);

        // Headlights & taillights
        el('path', { d: 'M 29.5 -10.5 Q 33 -9 33 -5.5 L 30 -6 Z', fill: '#FEF08A' }, g);
        el('path', { d: 'M 29.5 10.5 Q 33 9 33 5.5 L 30 6 Z', fill: '#FEF08A' }, g);
        el('rect', { x: -33.2, y: -10, width: 2.6, height: 4.5, rx: 1, fill: '#EF4444' }, g);
        el('rect', { x: -33.2, y: 5.5, width: 2.6, height: 4.5, rx: 1, fill: '#EF4444' }, g);
      },
    },

    'tractor-trailer-top': {
      category: 'transport',
      label: 'Xe đầu kéo container (nhìn từ trên)',
      meta: { frontAxleX: 52, rearAxleX: -54, length: 136, width: 34 },
      build: function (g, o) {
        var cab = o.color || '#0F766E';
        var cabDark = shadeColor(cab, -34);
        var trailerCol = o.accent || '#F1F5F9';
        var art = Number(o.articulationDeg) || 0;

        // Articulated rear trailer pivoted at fifth wheel (x = 18)
        var trG = el('g', { 'data-part': 'trailer', transform: 'translate(18,0) rotate(' + art + ') translate(-18,0)' }, g);
        el('rect', { x: -68, y: -15, width: 92, height: 32, rx: 3, fill: 'rgba(15,23,42,0.14)', transform: 'translate(2,3)' }, trG);
        // Tandem rear axles
        [-58, -44].forEach(function (ax) {
          [-16, 16].forEach(function (wy) {
            el('rect', { x: ax - 5.5, y: wy - 2.3, width: 11, height: 4.6, rx: 1.5, fill: '#0F172A' }, trG);
          });
        });
        el('rect', { x: -68, y: -15.5, width: 92, height: 31, rx: 3, fill: trailerCol, stroke: '#334155', 'stroke-width': 1.5 }, trG);
        for (var rx = -60; rx <= 16; rx += 9.5) {
          el('line', { x1: rx, y1: -13, x2: rx, y2: 13, stroke: '#94A3B8', 'stroke-width': 0.9, opacity: 0.65 }, trG);
        }
        el('rect', { x: -69.5, y: -13, width: 2.5, height: 5, rx: 1, fill: '#DC2626' }, trG);
        el('rect', { x: -69.5, y: 8, width: 2.5, height: 5, rx: 1, fill: '#DC2626' }, trG);

        // Tractor cab (x: 24..64)
        el('rect', { x: 24, y: -11, width: 12, height: 22, rx: 2, fill: '#334155' }, g);
        [-15.5, 15.5].forEach(function (wy) {
          el('rect', { x: 46, y: wy - 2.5, width: 12, height: 5, rx: 1.6, fill: '#0F172A' }, g);
        });
        el('path', {
          d: 'M 32 -14.5 L 57 -14.5 Q 64 -13.5 64.5 -6 L 64.5 6 Q 64 13.5 57 14.5 L 32 14.5 Z',
          fill: cab, stroke: cabDark, 'stroke-width': 1.5,
        }, g);
        el('path', { d: 'M 50 -11.5 Q 57 -11 58.5 -5.5 L 58.5 5.5 Q 57 11 50 11.5 L 49 9.5 L 49 -9.5 Z', fill: '#1E293B', stroke: '#99F6E4', 'stroke-width': 0.8 }, g);
        el('rect', { x: 62.5, y: -11.5, width: 2.4, height: 5, rx: 1, fill: '#FEF08A' }, g);
        el('rect', { x: 62.5, y: 6.5, width: 2.4, height: 5, rx: 1, fill: '#FEF08A' }, g);
      },
    },

    'sedan-side': {
      category: 'transport',
      label: 'Ô tô con (mặt cắt ngang — chuẩn tầm nhìn S1)',
      meta: { driverEye: { x: -2, y: -26 }, wheelRadius: 9, length: 92, height: 34 },
      build: function (g, o) {
        var body = o.color || '#2563EB';
        var dark = shadeColor(body, -34);
        var light = shadeColor(body, 48);

        // Ground shadow
        el('ellipse', { cx: 0, cy: 0, rx: 46, ry: 3.5, fill: 'rgba(15,23,42,0.18)' }, g);
        // Main fastback body shell (wheels sit at y = -9, ground y = 0)
        el('path', {
          d: 'M -43 -9 L -44 -17 Q -43 -22 -36 -23 L -22 -24 L -10 -34 Q -5 -36 4 -36 L 16 -34 L 27 -24 L 40 -21 Q 46 -19 46 -13 L 45 -8 L 36 -8 A 10 10 0 0 0 18 -8 L -18 -8 A 10 10 0 0 0 -36 -8 Z',
          fill: body, stroke: dark, 'stroke-width': 1.6, 'stroke-linejoin': 'round',
        }, g);
        // Cabin windows (front + rear)
        el('path', {
          d: 'M -17 -24 L -8 -32.5 L 2 -32.5 L 2 -23.5 Z',
          fill: '#1E293B', stroke: '#CBD5E1', 'stroke-width': 0.8,
        }, g);
        el('path', {
          d: 'M 5 -32.5 L 14 -31.5 L 23.5 -23.5 L 5 -23.5 Z',
          fill: '#1E293B', stroke: '#CBD5E1', 'stroke-width': 0.8,
        }, g);
        // Subtle driver head silhouette (eye level ~ y=-26)
        el('circle', { cx: 8, cy: -27, r: 2.8, fill: '#94A3B8' }, g);
        // Body crease line & door handle
        el('line', { x1: -34, y1: -18, x2: 34, y2: -17.5, stroke: light, 'stroke-width': 1.0, opacity: 0.55 }, g);
        el('rect', { x: 7, y: -21, width: 5, height: 1.8, rx: 0.9, fill: dark }, g);
        // Headlight & taillight
        el('path', { d: 'M 41 -20 L 45.8 -18.5 L 45.8 -14.5 L 41 -15 Z', fill: '#FEF08A', stroke: '#CA8A04', 'stroke-width': 0.7 }, g);
        el('rect', { x: -44.2, y: -20.5, width: 3.5, height: 5, rx: 1, fill: '#EF4444' }, g);
        // Front & rear tires with alloy rims
        [-27, 27].forEach(function (wx) {
          el('circle', { cx: wx, cy: -8.5, r: 8.5, fill: '#0F172A', stroke: '#334155', 'stroke-width': 1.2 }, g);
          el('circle', { cx: wx, cy: -8.5, r: 4.8, fill: '#CBD5E1', stroke: '#475569', 'stroke-width': 0.9 }, g);
          el('circle', { cx: wx, cy: -8.5, r: 1.8, fill: '#334155' }, g);
        });
      },
    },

    'truck-side': {
      category: 'transport',
      label: 'Xe tải thùng (mặt cắt ngang)',
      meta: { driverEye: { x: 40, y: -38 }, length: 112, height: 50 },
      build: function (g, o) {
        var cab = o.color || '#0284C7';
        var dark = shadeColor(cab, -34);
        var box = o.accent || '#F8FAFC';

        el('ellipse', { cx: 0, cy: 0, rx: 56, ry: 4, fill: 'rgba(15,23,42,0.16)' }, g);
        // Chassis rail
        el('rect', { x: -54, y: -14, width: 106, height: 5.5, rx: 1.5, fill: '#334155' }, g);
        // Cargo box
        el('rect', { x: -55, y: -50, width: 74, height: 37, rx: 3, fill: box, stroke: '#334155', 'stroke-width': 1.6 }, g);
        [-43, -31, -19, -7, 5].forEach(function (rx) {
          el('line', { x1: rx, y1: -47, x2: rx, y2: -16, stroke: '#CBD5E1', 'stroke-width': 1.1 }, g);
        });
        // Cab-over-engine front cab
        el('path', {
          d: 'M 22 -14 L 22 -44 Q 22 -47 26 -47 L 42 -47 Q 49 -46 52 -36 L 54 -22 L 54 -13 L 22 -13 Z',
          fill: cab, stroke: dark, 'stroke-width': 1.6,
        }, g);
        // Cab windshield
        el('path', { d: 'M 34 -43.5 L 43 -43.5 Q 47.5 -42 49.5 -33 L 34 -33 Z', fill: '#1E293B', stroke: '#BAE6FD', 'stroke-width': 0.9 }, g);
        // Headlight & grille
        el('rect', { x: 51, y: -21, width: 3.5, height: 4.5, rx: 1, fill: '#FEF08A' }, g);
        el('rect', { x: -56, y: -18, width: 2.5, height: 4.5, rx: 1, fill: '#EF4444' }, g);
        // Wheels (tandem rear + front)
        [-40, -22, 39].forEach(function (wx) {
          el('circle', { cx: wx, cy: -9.5, r: 9.5, fill: '#0F172A', stroke: '#334155', 'stroke-width': 1.2 }, g);
          el('circle', { cx: wx, cy: -9.5, r: 4.8, fill: '#CBD5E1' }, g);
          el('circle', { cx: wx, cy: -9.5, r: 2.0, fill: '#334155' }, g);
        });
      },
    },

    'tour-bus-side': {
      category: 'logistics',
      label: 'Xe khách du lịch 45 chỗ',
      meta: { length: 124, height: 44 },
      build: function (g, o) {
        var body = o.color || '#0D9488';
        var dark = shadeColor(body, -34);

        el('ellipse', { cx: 0, cy: 0, rx: 62, ry: 3.8, fill: 'rgba(15,23,42,0.16)' }, g);
        // Roof AC unit
        el('rect', { x: -24, y: -46.5, width: 38, height: 4.5, rx: 2, fill: '#E2E8F0', stroke: '#64748B', 'stroke-width': 1 }, g);
        // Coach shell
        el('path', {
          d: 'M -60 -9 L -60 -39 Q -60 -43 -54 -43 L 48 -43 Q 58 -42 61 -28 L 62 -12 Q 62 -9 58 -9 Z',
          fill: '#F8FAFC', stroke: '#334155', 'stroke-width': 1.6,
        }, g);
        // Accent livery stripe
        el('path', { d: 'M -59.5 -21 L 61 -21 L 61 -11 L -59.5 -11 Z', fill: body }, g);
        // Continuous panoramic tinted windows
        el('path', {
          d: 'M -55 -39 L 47 -39 Q 54 -38 56.5 -26 L -55 -26 Z',
          fill: '#1E293B', stroke: '#94A3B8', 'stroke-width': 0.8,
        }, g);
        [-38, -20, -2, 16, 34].forEach(function (px) {
          el('line', { x1: px, y1: -39, x2: px, y2: -26, stroke: '#475569', 'stroke-width': 1.2 }, g);
        });
        // Headlight
        el('rect', { x: 58.5, y: -17.5, width: 3.5, height: 4, rx: 1, fill: '#FEF08A' }, g);
        // Wheels
        [-39, 36].forEach(function (wx) {
          el('circle', { cx: wx, cy: -9, r: 9, fill: '#0F172A', stroke: '#334155', 'stroke-width': 1.2 }, g);
          el('circle', { cx: wx, cy: -9, r: 4.8, fill: '#E2E8F0', stroke: dark, 'stroke-width': 1 }, g);
        });
      },
    },

    'excavator-side': {
      category: 'transport',
      label: 'Máy xúc thi công công trình',
      meta: { length: 110, height: 64 },
      build: function (g, o) {
        var col = o.color || '#F59E0B';
        var dark = shadeColor(col, -45);

        // Crawler tracks
        el('rect', { x: -42, y: -13, width: 58, height: 13, rx: 6.5, fill: '#1E293B', stroke: '#0F172A', 'stroke-width': 1.6 }, g);
        [-34, -22, -10, 2, 10].forEach(function (rx) {
          el('circle', { cx: rx, cy: -6.5, r: 3.4, fill: '#64748B', stroke: '#94A3B8', 'stroke-width': 0.8 }, g);
        });
        // Turntable & counterweight house
        el('rect', { x: -42, y: -36, width: 48, height: 21, rx: 4, fill: col, stroke: dark, 'stroke-width': 1.5 }, g);
        el('rect', { x: -42, y: -23, width: 22, height: 6, fill: '#0F172A', opacity: 0.85 }, g);
        // Operator glass cab
        el('path', { d: 'M -14 -36 L -12 -52 L 5 -52 L 10 -36 Z', fill: col, stroke: dark, 'stroke-width': 1.5 }, g);
        el('path', { d: 'M -10 -38 L -8.5 -49 L 3.5 -49 L 7 -38 Z', fill: '#BAE6FD', stroke: '#0284C7', 'stroke-width': 1 }, g);
        // Articulated boom + stick + hydraulic cylinder
        el('path', { d: 'M 4 -28 L 28 -58 L 36 -56 L 12 -24 Z', fill: col, stroke: dark, 'stroke-width': 1.4 }, g);
        el('line', { x1: 12, y1: -34, x2: 24, y2: -51, stroke: '#94A3B8', 'stroke-width': 3 }, g);
        el('path', { d: 'M 30 -57 L 54 -30 L 49 -26 L 26 -52 Z', fill: col, stroke: dark, 'stroke-width': 1.4 }, g);
        // Toothed steel bucket
        el('path', { d: 'M 48 -28 L 62 -24 Q 65 -14 55 -10 L 43 -16 Z', fill: '#475569', stroke: '#0F172A', 'stroke-width': 1.5 }, g);
        el('circle', { cx: 31, cy: -55, r: 3, fill: '#334155' }, g);
        el('circle', { cx: 51, cy: -28, r: 2.8, fill: '#334155' }, g);
      },
    },

    'bridge-girder-section': {
      category: 'transport',
      label: 'Mặt cắt dầm cầu BTCT dự ứng lực',
      meta: { width: 160, height: 86 },
      build: function (g) {
        // Asphalt wearing course & concrete deck slab (top at y = 0)
        el('rect', { x: -78, y: 0, width: 156, height: 5, fill: '#334155' }, g);
        el('rect', { x: -80, y: 5, width: 160, height: 10, fill: '#CBD5E1', stroke: '#475569', 'stroke-width': 1.4 }, g);
        // Jersey barriers left & right
        el('path', { d: 'M -80 5 L -80 -10 L -74 -10 L -71 0 L -70 5 Z', fill: '#E2E8F0', stroke: '#475569', 'stroke-width': 1.2 }, g);
        el('path', { d: 'M 80 5 L 80 -10 L 74 -10 L 71 0 L 70 5 Z', fill: '#E2E8F0', stroke: '#475569', 'stroke-width': 1.2 }, g);
        // 3 Prestressed I-girders
        [-48, 0, 48].forEach(function (gx) {
          el('path', {
            d: 'M ' + (gx - 11) + ' 15 L ' + (gx + 11) + ' 15 L ' + (gx + 11) + ' 20 L ' + (gx + 4) + ' 24 L ' + (gx + 4) + ' 39 L ' + (gx + 12) + ' 43 L ' + (gx + 12) + ' 49 L ' + (gx - 12) + ' 49 L ' + (gx - 12) + ' 43 L ' + (gx - 4) + ' 39 L ' + (gx - 4) + ' 24 L ' + (gx - 11) + ' 20 Z',
            fill: '#94A3B8', stroke: '#334155', 'stroke-width': 1.3,
          }, g);
          // Elastomeric bearing pad
          el('rect', { x: gx - 8, y: 49, width: 16, height: 4, fill: '#0F172A' }, g);
        });
        // Pier cap beam + twin columns
        el('path', { d: 'M -64 53 L 64 53 L 54 67 L -54 67 Z', fill: '#CBD5E1', stroke: '#475569', 'stroke-width': 1.4 }, g);
        el('rect', { x: -38, y: 67, width: 18, height: 24, fill: '#94A3B8', stroke: '#475569', 'stroke-width': 1.4 }, g);
        el('rect', { x: 20, y: 67, width: 18, height: 24, fill: '#94A3B8', stroke: '#475569', 'stroke-width': 1.4 }, g);
      },
    },

    'tower-crane': {
      category: 'architecture',
      label: 'Cần trục tháp xây dựng',
      meta: { width: 140, height: 130 },
      build: function (g, o) {
        var col = o.color || '#D97706';
        // Concrete base
        el('rect', { x: -16, y: -8, width: 32, height: 8, rx: 1.5, fill: '#64748B', stroke: '#334155', 'stroke-width': 1.2 }, g);
        // Lattice mast
        el('rect', { x: -7, y: -110, width: 14, height: 102, fill: 'none', stroke: col, 'stroke-width': 2 }, g);
        for (var y = -10; y > -106; y -= 14) {
          el('line', { x1: -7, y1: y, x2: 7, y2: y - 14, stroke: col, 'stroke-width': 1.2 }, g);
          el('line', { x1: 7, y1: y, x2: -7, y2: y - 14, stroke: col, 'stroke-width': 1.2 }, g);
        }
        // Apex mast + stay cables
        el('path', { d: 'M -7 -110 L 0 -132 L 7 -110', fill: 'none', stroke: col, 'stroke-width': 2 }, g);
        el('line', { x1: 0, y1: -132, x2: -46, y2: -108, stroke: '#475569', 'stroke-width': 1.2 }, g);
        el('line', { x1: 0, y1: -132, x2: 76, y2: -108, stroke: '#475569', 'stroke-width': 1.2 }, g);
        // Jib + counter-jib
        el('rect', { x: -50, y: -110, width: 142, height: 9, fill: 'none', stroke: col, 'stroke-width': 1.8 }, g);
        // Counterweight blocks
        el('rect', { x: -48, y: -112, width: 16, height: 14, rx: 1.5, fill: '#475569' }, g);
        // Operator cab
        el('rect', { x: 8, y: -101, width: 11, height: 12, rx: 1.5, fill: '#BAE6FD', stroke: '#0F172A', 'stroke-width': 1.2 }, g);
        // Trolley + hoist line + hook
        el('rect', { x: 56, y: -101, width: 12, height: 5, fill: '#334155' }, g);
        el('line', { x1: 62, y1: -96, x2: 62, y2: -54, stroke: '#334155', 'stroke-width': 1.3 }, g);
        el('path', { d: 'M 62 -54 L 62 -47 Q 62 -43 58 -43 Q 55 -43 55 -46', fill: 'none', stroke: '#0F172A', 'stroke-width': 2, 'stroke-linecap': 'round' }, g);
      },
    },

    'building-elevation': {
      category: 'architecture',
      label: 'Mặt đứng công trình kiến trúc hiện đại',
      meta: { width: 116, height: 110 },
      build: function (g, o) {
        var accent = o.color || '#0F766E';
        // Main concrete/stone volume
        el('rect', { x: -54, y: -102, width: 108, height: 102, rx: 2, fill: '#F8FAFC', stroke: '#334155', 'stroke-width': 1.6 }, g);
        // Cantilever roof overhang
        el('rect', { x: -60, y: -107, width: 120, height: 6, rx: 1.5, fill: '#334155' }, g);
        // 3 upper glazed floors with sun-shading louvers
        [-92, -66, -40].forEach(function (fy) {
          el('rect', { x: -46, y: fy, width: 92, height: 18, rx: 1.5, fill: '#DBEAFE', stroke: '#1E40AF', 'stroke-width': 1 }, g);
          for (var mx = -28; mx <= 28; mx += 18) {
            el('line', { x1: mx, y1: fy, x2: mx, y2: fy + 18, stroke: '#64748B', 'stroke-width': 1 }, g);
          }
          // Horizontal brise-soleil shade fin
          el('line', { x1: -49, y1: fy, x2: 49, y2: fy, stroke: accent, 'stroke-width': 2.6 }, g);
        });
        // Ground-floor lobby colonnade
        el('rect', { x: -46, y: -16, width: 92, height: 16, fill: '#0F172A', opacity: 0.82 }, g);
        el('rect', { x: -12, y: -14, width: 24, height: 14, fill: '#FEF3C7', opacity: 0.85 }, g);
        [-34, 34].forEach(function (cx) {
          el('rect', { x: cx - 3, y: -18, width: 6, height: 18, fill: '#CBD5E1', stroke: '#475569', 'stroke-width': 1 }, g);
        });
      },
    },

    'tree-plan': {
      category: 'architecture',
      label: 'Cây xanh mặt bằng kiến trúc (nhìn từ trên)',
      meta: { radius: 22 },
      build: function (g, o) {
        var leaf = o.color || '#16A34A';
        el('circle', { cx: 3, cy: 3, r: 21, fill: 'rgba(15,23,42,0.12)' }, g);
        el('circle', { cx: 0, cy: 0, r: 21, fill: shadeColor(leaf, 45), stroke: shadeColor(leaf, -30), 'stroke-width': 1.4, opacity: 0.88 }, g);
        el('circle', { cx: -5, cy: -5, r: 12, fill: leaf, opacity: 0.35 }, g);
        el('circle', { cx: 6, cy: 4, r: 10, fill: shadeColor(leaf, -20), opacity: 0.25 }, g);
        el('circle', { cx: 0, cy: 0, r: 2.5, fill: '#78350F' }, g);
      },
    },

    'tree-elevation': {
      category: 'architecture',
      label: 'Cây xanh mặt đứng kiến trúc',
      meta: { width: 46, height: 66 },
      build: function (g, o) {
        var leaf = o.color || '#15803D';
        el('path', { d: 'M -3 0 L -2 -28 L 2 -28 L 3 0 Z', fill: '#78350F' }, g);
        el('line', { x1: 0, y1: -22, x2: -10, y2: -34, stroke: '#78350F', 'stroke-width': 2 }, g);
        el('line', { x1: 0, y1: -25, x2: 11, y2: -36, stroke: '#78350F', 'stroke-width': 2 }, g);
        el('circle', { cx: -11, cy: -38, r: 13, fill: leaf, opacity: 0.82 }, g);
        el('circle', { cx: 11, cy: -39, r: 12, fill: shadeColor(leaf, 20), opacity: 0.85 }, g);
        el('circle', { cx: 0, cy: -48, r: 15, fill: shadeColor(leaf, 35), opacity: 0.88 }, g);
      },
    },

    'human-scale-side': {
      category: 'architecture',
      label: 'Tỷ lệ người kiến trúc (1.70m)',
      meta: { height: 52 },
      build: function (g, o) {
        var col = o.color || '#334155';
        el('circle', { cx: 0, cy: -46.5, r: 4.5, fill: col }, g);
        el('path', {
          d: 'M -6 -39 Q 0 -41 6 -39 L 7 -22 L 4 -22 L 4 -2 L 1 -2 L 0 -18 L -1 -2 L -4 -2 L -4 -22 L -7 -22 Z',
          fill: col,
        }, g);
      },
    },

    'sofa-plan': {
      category: 'architecture',
      label: 'Sofa 3 chỗ (mặt bằng nội thất)',
      meta: { width: 84, height: 34 },
      build: function (g, o) {
        var col = o.color || '#E2E8F0';
        var st = '#475569';
        el('rect', { x: -42, y: -17, width: 84, height: 34, rx: 5, fill: col, stroke: st, 'stroke-width': 1.4 }, g);
        el('rect', { x: -42, y: -17, width: 10, height: 34, rx: 3, fill: shadeColor(col, -18), stroke: st, 'stroke-width': 1.2 }, g);
        el('rect', { x: 32, y: -17, width: 10, height: 34, rx: 3, fill: shadeColor(col, -18), stroke: st, 'stroke-width': 1.2 }, g);
        el('rect', { x: -32, y: -17, width: 64, height: 9, rx: 2, fill: shadeColor(col, -12), stroke: st, 'stroke-width': 1.1 }, g);
        [-11, 11].forEach(function (cx) {
          el('line', { x1: cx, y1: -8, x2: cx, y2: 17, stroke: st, 'stroke-width': 1 }, g);
        });
      },
    },

    'desk-plan': {
      category: 'architecture',
      label: 'Bàn làm việc & ghế xoay (mặt bằng)',
      meta: { width: 68, height: 50 },
      build: function (g, o) {
        var wood = o.color || '#FDE68A';
        el('rect', { x: -34, y: -22, width: 68, height: 28, rx: 3, fill: wood, stroke: '#92400E', 'stroke-width': 1.4 }, g);
        el('rect', { x: -14, y: -18, width: 28, height: 4, rx: 1, fill: '#1E293B' }, g);
        el('rect', { x: -11, y: -9, width: 22, height: 7, rx: 1.5, fill: '#E2E8F0', stroke: '#64748B', 'stroke-width': 0.9 }, g);
        // Swivel chair
        el('circle', { cx: 0, cy: 17, r: 10, fill: '#CBD5E1', stroke: '#334155', 'stroke-width': 1.3 }, g);
        el('path', { d: 'M -9 21 Q 0 28 9 21', fill: 'none', stroke: '#1E293B', 'stroke-width': 3, 'stroke-linecap': 'round' }, g);
      },
    },

    'transformer-unit': {
      category: 'electrical',
      label: 'Máy biến áp phân phối 3 pha',
      meta: { width: 78, height: 74 },
      build: function (g, o) {
        var col = o.color || '#64748B';
        // Concrete pad
        el('rect', { x: -38, y: -6, width: 76, height: 6, fill: '#94A3B8', stroke: '#334155', 'stroke-width': 1.2 }, g);
        // Cooling radiator tank
        el('rect', { x: -30, y: -50, width: 60, height: 44, rx: 3, fill: col, stroke: '#1E293B', 'stroke-width': 1.6 }, g);
        [-20, -10, 0, 10, 20].forEach(function (fx) {
          el('rect', { x: fx - 2, y: -46, width: 4, height: 36, rx: 1, fill: shadeColor(col, -25) }, g);
        });
        // 3 HV porcelain bushings on top
        [-18, 0, 18].forEach(function (bx) {
          el('rect', { x: bx - 3, y: -68, width: 6, height: 18, rx: 1.5, fill: '#B45309', stroke: '#451A03', 'stroke-width': 1 }, g);
          [-64, -59, -54].forEach(function (ry) {
            el('line', { x1: bx - 5.5, y1: ry, x2: bx + 5.5, y2: ry, stroke: '#78350F', 'stroke-width': 1.6 }, g);
          });
          el('circle', { cx: bx, cy: -70, r: 2.5, fill: '#F59E0B' }, g);
        });
        // Lightning bolt badge
        el('path', { d: 'M 2 -36 L -5 -26 L 0 -26 L -2 -18 L 6 -28 L 1 -28 Z', fill: '#FEF08A', stroke: '#B45309', 'stroke-width': 0.8 }, g);
      },
    },

    'electric-motor': {
      category: 'electrical',
      label: 'Động cơ không đồng bộ 3 pha',
      meta: { width: 92, height: 54 },
      build: function (g, o) {
        var col = o.color || '#0284C7';
        var dark = shadeColor(col, -36);
        // Mounting feet
        el('rect', { x: -28, y: -6, width: 52, height: 6, rx: 1.5, fill: '#334155' }, g);
        // Fan cowl (left)
        el('path', { d: 'M -36 -42 Q -46 -40 -46 -25 Q -46 -10 -36 -8 L -28 -8 L -28 -42 Z', fill: dark, stroke: '#0F172A', 'stroke-width': 1.4 }, g);
        // Finned stator frame
        el('rect', { x: -28, y: -44, width: 52, height: 38, rx: 4, fill: col, stroke: dark, 'stroke-width': 1.6 }, g);
        [-38, -32, -26, -20, -14].forEach(function (fy) {
          el('line', { x1: -24, y1: fy, x2: 20, y2: fy, stroke: dark, 'stroke-width': 1.6 }, g);
        });
        // Top terminal box
        el('rect', { x: -12, y: -54, width: 22, height: 10, rx: 2, fill: shadeColor(col, 24), stroke: dark, 'stroke-width': 1.3 }, g);
        // Drive end shield + steel rotor shaft
        el('path', { d: 'M 24 -42 L 32 -36 L 32 -14 L 24 -8 Z', fill: dark, stroke: '#0F172A', 'stroke-width': 1.3 }, g);
        el('rect', { x: 32, y: -29, width: 22, height: 8, rx: 1.5, fill: '#CBD5E1', stroke: '#475569', 'stroke-width': 1.2 }, g);
      },
    },

    'solar-panel-array': {
      category: 'electrical',
      label: 'Dàn pin quang điện (Solar PV)',
      meta: { width: 92, height: 56 },
      build: function (g) {
        // Support steel struts
        el('line', { x1: -24, y1: 0, x2: -14, y2: -24, stroke: '#475569', 'stroke-width': 3 }, g);
        el('line', { x1: 22, y1: 0, x2: 18, y2: -38, stroke: '#475569', 'stroke-width': 3 }, g);
        el('rect', { x: -34, y: -4, width: 68, height: 4, rx: 1, fill: '#64748B' }, g);
        // Tilted PV panel face
        el('polygon', { points: '-42,-20 34,-50 44,-44 -32,-14', fill: '#1E3A8A', stroke: '#CBD5E1', 'stroke-width': 2 }, g);
        // Cell grid lines
        [-22, -4, 14].forEach(function (x0, i) {
          var y0 = -28 - i * 7;
          el('line', { x1: x0, y1: y0, x2: x0 + 10, y2: y0 + 6, stroke: '#93C5FD', 'stroke-width': 1, opacity: 0.75 }, g);
        });
      },
    },

    'oscilloscope-unit': {
      category: 'electrical',
      label: 'Máy hiện sóng số (Oscilloscope)',
      meta: { width: 88, height: 54 },
      build: function (g) {
        el('rect', { x: -44, y: -27, width: 88, height: 54, rx: 6, fill: '#E2E8F0', stroke: '#334155', 'stroke-width': 1.6 }, g);
        // CRT/LCD screen
        el('rect', { x: -38, y: -21, width: 52, height: 38, rx: 3, fill: '#0F172A', stroke: '#475569', 'stroke-width': 1.2 }, g);
        // Waveform trace
        el('path', { d: 'M -35 -2 Q -28 -16 -21 -2 T -7 -2 T 7 -2', fill: 'none', stroke: '#22C55E', 'stroke-width': 2 }, g);
        // Rotary knobs
        [-14, 0, 12].forEach(function (ky) {
          el('circle', { cx: 28, cy: ky, r: 4.5, fill: '#64748B', stroke: '#1E293B', 'stroke-width': 1 }, g);
        });
      },
    },

    'container-ship-side': {
      category: 'logistics',
      label: 'Tàu chở container biển',
      meta: { width: 150, height: 56 },
      build: function (g) {
        // Hull (above waterline y = 0)
        el('path', {
          d: 'M -70 -16 L 62 -16 Q 74 -16 70 -4 L 62 0 L -64 0 L -70 -8 Z',
          fill: '#0F172A', stroke: '#1E293B', 'stroke-width': 1.4,
        }, g);
        // Red waterline antifouling stripe
        el('path', { d: 'M -67 -6 L 67 -6 L 62 0 L -64 0 Z', fill: '#B91C1C' }, g);
        // Stacked ISO shipping containers
        var cols = ['#0D9488', '#D97706', '#2563EB', '#DC2626', '#059669'];
        for (var c = 0; c < 5; c++) {
          var cx = -34 + c * 18;
          el('rect', { x: cx, y: -26, width: 16, height: 10, rx: 1, fill: cols[c % cols.length], stroke: '#0F172A', 'stroke-width': 0.9 }, g);
          if (c < 4) {
            el('rect', { x: cx + 2, y: -36, width: 16, height: 10, rx: 1, fill: cols[(c + 2) % cols.length], stroke: '#0F172A', 'stroke-width': 0.9 }, g);
          }
        }
        // White bridge superstructure + funnel (aft left)
        el('rect', { x: -64, y: -44, width: 22, height: 28, rx: 1.5, fill: '#F8FAFC', stroke: '#334155', 'stroke-width': 1.3 }, g);
        el('rect', { x: -62, y: -40, width: 18, height: 5, fill: '#1E293B' }, g);
        el('rect', { x: -58, y: -54, width: 8, height: 10, rx: 1, fill: '#EA580C', stroke: '#7C2D12', 'stroke-width': 1 }, g);
        // Water ripple line
        el('path', { d: 'M -74 2 Q -52 5 -30 2 T 14 2 T 58 2 T 78 2', fill: 'none', stroke: '#0284C7', 'stroke-width': 1.6, opacity: 0.7 }, g);
      },
    },

    'warehouse-dock': {
      category: 'logistics',
      label: 'Kho phân phối & cửa xuất nhập hàng',
      meta: { width: 118, height: 64 },
      build: function (g, o) {
        var accent = o.color || '#1D4ED8';
        el('path', { d: 'M -58 -46 L 0 -62 L 58 -46 L 58 0 L -58 0 Z', fill: '#F1F5F9', stroke: '#334155', 'stroke-width': 1.6 }, g);
        el('rect', { x: -58, y: -48, width: 116, height: 6, fill: accent }, g);
        // 3 Roll-up loading dock bays
        [-38, -8, 22].forEach(function (bx) {
          el('rect', { x: bx, y: -28, width: 22, height: 28, fill: '#334155', stroke: '#0F172A', 'stroke-width': 1.2 }, g);
          for (var ry = -24; ry < -2; ry += 5) {
            el('line', { x1: bx + 2, y1: ry, x2: bx + 20, y2: ry, stroke: '#94A3B8', 'stroke-width': 1 }, g);
          }
        });
      },
    },

    'forklift-side': {
      category: 'logistics',
      label: 'Xe nâng hàng kho vận',
      meta: { width: 76, height: 48 },
      build: function (g, o) {
        var col = o.color || '#F59E0B';
        // Mast + forks
        el('rect', { x: 10, y: -44, width: 4, height: 42, fill: '#334155' }, g);
        el('path', { d: 'M 14 -6 L 36 -6', stroke: '#334155', 'stroke-width': 3, 'stroke-linecap': 'round' }, g);
        // Palletized cargo box
        el('rect', { x: 16, y: -28, width: 20, height: 20, rx: 1.5, fill: '#D97706', stroke: '#78350F', 'stroke-width': 1.2 }, g);
        // Body + overhead guard cage
        el('path', { d: 'M -28 -6 L -28 -22 Q -28 -26 -22 -26 L 8 -26 L 10 -6 Z', fill: col, stroke: '#92400E', 'stroke-width': 1.4 }, g);
        el('path', { d: 'M -22 -26 L -18 -42 L 4 -42 L 8 -26', fill: 'none', stroke: '#1E293B', 'stroke-width': 2.2 }, g);
        // Wheels
        el('circle', { cx: -19, cy: -6, r: 6, fill: '#0F172A' }, g);
        el('circle', { cx: 3, cy: -7, r: 7, fill: '#0F172A' }, g);
        el('circle', { cx: -19, cy: -6, r: 2.5, fill: '#CBD5E1' }, g);
        el('circle', { cx: 3, cy: -7, r: 3, fill: '#CBD5E1' }, g);
      },
    },

    'airplane-top': {
      category: 'logistics',
      label: 'Máy bay thương mại / vận tải (nhìn từ trên)',
      meta: { length: 82, width: 78 },
      build: function (g, o) {
        var body = o.color || '#F8FAFC';
        var accent = o.accent || '#0284C7';
        // Swept main wings + engines
        el('path', { d: 'M 8 -5 L -12 -38 L -20 -38 L -6 -5 L -6 5 L -20 38 L -12 38 L 8 5 Z', fill: '#E2E8F0', stroke: '#475569', 'stroke-width': 1.3 }, g);
        el('rect', { x: -4, y: -20, width: 11, height: 5, rx: 2.5, fill: '#64748B' }, g);
        el('rect', { x: -4, y: 15, width: 11, height: 5, rx: 2.5, fill: '#64748B' }, g);
        // Tail stabilizers
        el('path', { d: 'M -28 -3 L -38 -15 L -41 -15 L -35 -3 L -35 3 L -41 15 L -38 15 L -28 3 Z', fill: accent, stroke: '#334155', 'stroke-width': 1.1 }, g);
        // Fuselage
        el('path', { d: 'M -40 0 Q -36 -5 -24 -5.5 L 26 -5.5 Q 40 -4.5 42 0 Q 40 4.5 26 5.5 L -24 5.5 Q -36 5 -40 0 Z', fill: body, stroke: '#334155', 'stroke-width': 1.4 }, g);
        // Cockpit windshield
        el('path', { d: 'M 31 -3.2 Q 36 -2.5 36.5 0 Q 36 2.5 31 3.2 Z', fill: '#0F172A' }, g);
      },
    },

    'hotel-resort': {
      category: 'logistics',
      label: 'Khách sạn & khu nghỉ dưỡng',
      meta: { width: 110, height: 84 },
      build: function (g, o) {
        var accent = o.color || '#B45309';
        el('rect', { x: -48, y: -76, width: 96, height: 76, rx: 3, fill: '#FFFBEB', stroke: '#78350F', 'stroke-width': 1.5 }, g);
        el('rect', { x: -52, y: -82, width: 104, height: 7, rx: 2, fill: accent }, g);
        for (var row = 0; row < 3; row++) {
          var wy = -68 + row * 17;
          for (var col = 0; col < 4; col++) {
            el('rect', { x: -38 + col * 21, y: wy, width: 13, height: 11, rx: 1.5, fill: '#BAE6FD', stroke: '#0369A1', 'stroke-width': 1 }, g);
          }
        }
        // Entrance canopy & lobby glass doors
        el('rect', { x: -22, y: -18, width: 44, height: 18, fill: '#FEF3C7', stroke: '#92400E', 'stroke-width': 1.2 }, g);
        el('rect', { x: -26, y: -21, width: 52, height: 4, rx: 1, fill: accent }, g);
      },
    },

    'server-rack': {
      category: 'tech',
      label: 'Tủ máy chủ Data Center 42U',
      meta: { width: 54, height: 92 },
      build: function (g, o) {
        var led = o.accent || '#22C55E';
        el('rect', { x: -26, y: -90, width: 52, height: 90, rx: 4, fill: '#0F172A', stroke: '#334155', 'stroke-width': 1.6 }, g);
        for (var i = 0; i < 5; i++) {
          var sy = -82 + i * 16;
          el('rect', { x: -21, y: sy, width: 42, height: 12, rx: 2, fill: '#1E293B', stroke: '#475569', 'stroke-width': 1 }, g);
          el('circle', { cx: -15, cy: sy + 6, r: 2, fill: led }, g);
          el('circle', { cx: -9, cy: sy + 6, r: 2, fill: '#38BDF8' }, g);
          el('line', { x1: -2, y1: sy + 6, x2: 16, y2: sy + 6, stroke: '#64748B', 'stroke-width': 2, 'stroke-dasharray': '3 2' }, g);
        }
      },
    },
  };

  function mount(parent, spriteId, opts) {
    var host = resolveParent(parent);
    if (!host) return null;
    var spec = SPRITES[spriteId] || SPRITES['sedan-top'];
    var o = opts || {};
    var g = el('g', {
      id: o.id || undefined,
      'class': o.className || ('sa-sprite sa-' + spriteId),
      'data-scene-asset': spriteId,
      opacity: o.opacity !== undefined ? o.opacity : undefined,
    });

    var inner = el('g', {}, g);
    spec.build(inner, o);

    var scale = Number(o.scale);
    if (!Number.isFinite(scale) || scale <= 0) scale = 1;
    var sx = o.flipX ? -scale : scale;
    var sy = scale;
    if (sx !== 1 || sy !== 1) {
      inner.setAttribute('transform', 'scale(' + sx + ',' + sy + ')');
    }

    var x = Number(o.x) || 0;
    var y = Number(o.y) || 0;
    var angle = Number(o.angle) || 0;
    g.setAttribute('transform', 'translate(' + x.toFixed(1) + ',' + y.toFixed(1) + ') rotate(' + angle.toFixed(1) + ')');
    g.__assetMeta = {
      id: spriteId,
      scale: scale,
      frontAxleX: (spec.meta && spec.meta.frontAxleX ? spec.meta.frontAxleX : 20) * scale,
      rearAxleX: (spec.meta && spec.meta.rearAxleX ? spec.meta.rearAxleX : -20) * scale,
      meta: spec.meta || {},
    };
    host.appendChild(g);
    return g;
  }

  function setSteer(spriteEl, steerDeg) {
    if (!spriteEl) return;
    var clamped = Math.max(-35, Math.min(35, Number(steerDeg) || 0));
    var wheels = spriteEl.querySelectorAll('[data-wheel="front"]');
    for (var i = 0; i < wheels.length; i++) {
      var w = wheels[i];
      var wx = w.getAttribute('data-wx') || '0';
      var wy = w.getAttribute('data-wy') || '0';
      w.setAttribute('transform', 'translate(' + wx + ',' + wy + ') rotate(' + clamped.toFixed(1) + ')');
    }
  }

  function samplePath(pathEl, dist) {
    var len = pathEl.getTotalLength();
    var d = Math.max(0, Math.min(len, dist));
    var eps = Math.min(3, Math.max(0.5, len * 0.005));
    var p0 = pathEl.getPointAtLength(Math.max(0, d - eps));
    var p1 = pathEl.getPointAtLength(Math.min(len, d + eps));
    var p = pathEl.getPointAtLength(d);
    var dx = p1.x - p0.x;
    var dy = p1.y - p0.y;
    var mag = Math.hypot(dx, dy) || 1;
    return { x: p.x, y: p.y, tx: dx / mag, ty: dy / mag, angleDeg: Math.atan2(dy, dx) * (180 / Math.PI) };
  }

  /**
   * Mathematically binds a sprite onto any SVG <path> at normalized progress t in [0, 1].
   * Guarantees zero floating / off-road misalignment!
   * opts: { lateralOffset?: number, reverse?: boolean }
   */
  function placeOnPath(spriteEl, pathEl, t, opts) {
    if (!spriteEl || !pathEl || typeof pathEl.getTotalLength !== 'function') return null;
    var o = opts || {};
    var len = pathEl.getTotalLength();
    var clampedT = Math.max(0, Math.min(1, Number(t) || 0));
    var s = samplePath(pathEl, clampedT * len);
    // Right-hand normal vector (-ty, tx)
    var nx = -s.ty;
    var ny = s.tx;
    var off = Number(o.lateralOffset) || 0;
    var px = s.x + nx * off;
    var py = s.y + ny * off;
    var ang = o.reverse ? s.angleDeg + 180 : s.angleDeg;
    spriteEl.setAttribute('transform', 'translate(' + px.toFixed(1) + ',' + py.toFixed(1) + ') rotate(' + ang.toFixed(1) + ')');
    return { x: px, y: py, angleDeg: ang };
  }

  /**
   * True highway-curve off-tracking kinematics:
   * Locks front axle onto frontPathEl and rear axle onto rearPathEl at exact wheelbase distance,
   * orienting chassis naturally and automatically steering the front wheels into the curve!
   */
  function placeOffTracking(spriteEl, frontPathEl, rearPathEl, t, opts) {
    if (!spriteEl || !frontPathEl || !rearPathEl) return null;
    var o = opts || {};
    var fLen = frontPathEl.getTotalLength();
    var rLen = rearPathEl.getTotalLength();
    var clampedT = Math.max(0, Math.min(1, Number(t) || 0));
    var meta = spriteEl.__assetMeta || { frontAxleX: 30, rearAxleX: -27 };
    var wheelbase = Math.max(20, Number(o.wheelbase) || Math.abs(meta.frontAxleX - meta.rearAxleX));

    var fDist = clampedT * fLen;
    var fSample = samplePath(frontPathEl, fDist);

    // Search rearPathEl behind front projection for the exact wheelbase distance
    var estRearDist = Math.max(0, Math.min(rLen, clampedT * rLen - wheelbase * 0.92));
    var bestR = samplePath(rearPathEl, estRearDist);
    var bestErr = Math.abs(Math.hypot(fSample.x - bestR.x, fSample.y - bestR.y) - wheelbase);
    var searchStart = Math.max(0, estRearDist - wheelbase * 0.65);
    var searchEnd = Math.min(rLen, estRearDist + wheelbase * 0.65);
    for (var s = searchStart; s <= searchEnd; s += 2.5) {
      var cand = samplePath(rearPathEl, s);
      // Rear axle must trail behind front along travel direction
      var dot = (fSample.x - cand.x) * fSample.tx + (fSample.y - cand.y) * fSample.ty;
      if (dot < wheelbase * 0.35) continue;
      var err = Math.abs(Math.hypot(fSample.x - cand.x, fSample.y - cand.y) - wheelbase);
      if (err < bestErr) {
        bestErr = err;
        bestR = cand;
      }
    }

    var cx = (fSample.x + bestR.x) * 0.5;
    var cy = (fSample.y + bestR.y) * 0.5;
    var chassisDeg = Math.atan2(fSample.y - bestR.y, fSample.x - bestR.x) * (180 / Math.PI);
    var steerDeg = fSample.angleDeg - chassisDeg;
    while (steerDeg > 180) steerDeg -= 360;
    while (steerDeg < -180) steerDeg += 360;

    spriteEl.setAttribute('transform', 'translate(' + cx.toFixed(1) + ',' + cy.toFixed(1) + ') rotate(' + chassisDeg.toFixed(1) + ')');
    setSteer(spriteEl, steerDeg * 1.45);
    return { x: cx, y: cy, angleDeg: chassisDeg, steerDeg: steerDeg, front: fSample, rear: bestR };
  }

  function list() {
    return Object.keys(SPRITES).map(function (id) {
      return { id: id, category: SPRITES[id].category, label: SPRITES[id].label };
    });
  }

  function has(id) {
    return Boolean(SPRITES[id]);
  }

  root.SceneAssets = {
    mount: mount,
    setSteer: setSteer,
    placeOnPath: placeOnPath,
    placeOffTracking: placeOffTracking,
    list: list,
    has: has,
  };
})(typeof window !== 'undefined' ? window : globalThis);
