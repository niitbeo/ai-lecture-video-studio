/*!
 * ThreeViz — Offline 3D CAD & Spatial Geometry Helper for AI Lecture Video Studio
 * Built on local window.THREE (0 external CDN, deterministic window.__seek friendly,
 * preserveDrawingBuffer enabled for headless Playwright MP4 capture).
 */
(function (global) {
  'use strict';

  function num(v, fallback) {
    var n = Number(v);
    return Number.isFinite(n) ? n : (fallback || 0);
  }

  function toThreeVec(p, mathCoords) {
    var THREE = global.THREE;
    var x = 0, y = 0, z = 0;
    if (Array.isArray(p)) {
      x = num(p[0], 0);
      y = num(p[1], 0);
      z = num(p[2], 0);
    } else if (p && typeof p === 'object') {
      x = num(p.x, 0);
      y = num(p.y, 0);
      z = num(p.z, 0);
    }
    // Right-handed Math Oxyz (Z up) -> Three.js (Y up): (x, y, z)_math => (x, z, -y)_three
    if (mathCoords) {
      return new THREE.Vector3(x, z, -y);
    }
    return new THREE.Vector3(x, y, z);
  }

  function resolveContainer(target) {
    if (typeof target === 'string') return document.querySelector(target);
    return target;
  }

  function disposeObject(obj) {
    if (!obj) return;
    if (obj.geometry && typeof obj.geometry.dispose === 'function') {
      obj.geometry.dispose();
    }
    if (obj.material) {
      if (Array.isArray(obj.material)) {
        obj.material.forEach(function (m) { if (m && m.dispose) m.dispose(); });
      } else if (typeof obj.material.dispose === 'function') {
        obj.material.dispose();
      }
    }
  }

  function createStage(containerOrSel, opts) {
    var THREE = global.THREE;
    var container = resolveContainer(containerOrSel);
    if (!container || !THREE) {
      return null;
    }

    var o = Object.assign(
      {
        mathCoords: true,
        projection: 'perspective', // 'perspective' | 'orthographic'
        fov: 38,
        orthoSize: 4.5,
        background: null, // transparent by default so H5 theme bg shines through
        yaw: 0.72,
        pitch: 0.48,
        radius: 6.4,
        target: [0, 0, 0],
        pixelRatio: Math.min(global.devicePixelRatio || 1, 2),
      },
      opts || {},
    );

    // Ensure container is positioned & never collapses to 0px height if later reparented into #studio-fit-wrap
    var cs = global.getComputedStyle ? global.getComputedStyle(container) : null;
    if (!cs || cs.position === 'static') {
      container.style.position = 'relative';
    }
    container.style.overflow = 'hidden';
    if (!container.clientWidth || container.clientWidth < 180) {
      container.style.width = '100%';
    }
    var curMinH = parseFloat((cs && cs.minHeight) || '0') || 0;
    if (curMinH < 240) {
      var targetMinH = Math.max(280, Math.min(440, container.clientHeight || 340));
      container.style.minHeight = targetMinH + 'px';
    }

    // Remove previous stage canvas/overlay if re-created inside same container
    Array.from(container.querySelectorAll('[data-threeviz-el="1"]')).forEach(function (el) {
      el.remove();
    });

    var width = Math.max(240, container.clientWidth || 560);
    var height = Math.max(200, container.clientHeight || 380);

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: !o.background,
        preserveDrawingBuffer: true, // CRITICAL for Playwright/FFmpeg MP4 capture
        powerPreference: 'high-performance',
      });
    } catch (err) {
      var fallback = document.createElement('div');
      fallback.setAttribute('data-threeviz-el', '1');
      fallback.style.cssText = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#94A3B8;font-size:13px;padding:16px;text-align:center;';
      fallback.textContent = 'WebGL 3D không khả dụng trong trình duyệt này.';
      container.appendChild(fallback);
      return null;
    }

    renderer.setPixelRatio(o.pixelRatio);
    renderer.setSize(width, height, false);
    if (THREE.ACESFilmicToneMapping !== undefined) {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.96;
    }
    if (o.background) {
      renderer.setClearColor(new THREE.Color(o.background), 1);
    } else {
      renderer.setClearColor(0x000000, 0);
    }
    renderer.domElement.setAttribute('data-threeviz-el', '1');
    renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;';
    container.appendChild(renderer.domElement);

    var labelLayer = document.createElement('div');
    labelLayer.setAttribute('data-threeviz-el', '1');
    labelLayer.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:2;';
    container.appendChild(labelLayer);

    var scene = new THREE.Scene();
    var dynamicGroup = new THREE.Group();
    scene.add(dynamicGroup);

    // Studio 3-point CAD lighting balanced with ACES Filmic tone-mapping so colors stay rich & shaded (never blown out to flat white!)
    var hemi = new THREE.HemisphereLight(0xe0f2fe, 0x0f172a, 0.58);
    scene.add(hemi);
    var keyLight = new THREE.DirectionalLight(0xffffff, 0.85);
    keyLight.position.set(6, 10, 7);
    scene.add(keyLight);
    var rimLight = new THREE.DirectionalLight(0x38bdf8, 0.42);
    rimLight.position.set(-7, 4, -6);
    scene.add(rimLight);
    var ambient = new THREE.AmbientLight(0xffffff, 0.22);
    scene.add(ambient);

    var aspect = width / Math.max(1, height);
    var camera;
    if (o.projection === 'orthographic') {
      var halfH = o.orthoSize;
      var halfW = halfH * aspect;
      camera = new THREE.OrthographicCamera(-halfW, halfW, halfH, -halfH, 0.1, 100);
    } else {
      camera = new THREE.PerspectiveCamera(o.fov, aspect, 0.1, 100);
    }

    var labels = [];
    var currentOrbit = {
      yaw: o.yaw,
      pitch: o.pitch,
      radius: o.radius,
      target: o.target,
    };

    function applyOrbit(orbitOpts) {
      if (orbitOpts) {
        if (orbitOpts.yaw !== undefined) currentOrbit.yaw = num(orbitOpts.yaw, currentOrbit.yaw);
        if (orbitOpts.pitch !== undefined) currentOrbit.pitch = num(orbitOpts.pitch, currentOrbit.pitch);
        if (orbitOpts.radius !== undefined) currentOrbit.radius = Math.max(1.2, num(orbitOpts.radius, currentOrbit.radius));
        if (orbitOpts.target !== undefined) currentOrbit.target = orbitOpts.target;
      }
      var tgt = toThreeVec(currentOrbit.target, o.mathCoords);
      // Auto-adapt camera distance on narrow portrait containers (< 1.25 aspect) so wide horizontal 3D models never touch the top HUD or side callouts!
      var curAsp = width / Math.max(1, height);
      var portraitZoomFactor = curAsp < 1.32 ? Math.min(1.24, 1 + (1.32 - curAsp) * 0.45) : 1;
      var r = currentOrbit.radius * portraitZoomFactor;
      var cp = Math.cos(currentOrbit.pitch);
      var sp = Math.sin(currentOrbit.pitch);
      var cy = Math.cos(currentOrbit.yaw);
      var sy = Math.sin(currentOrbit.yaw);
      camera.position.set(
        tgt.x + r * cp * sy,
        tgt.y + r * sp,
        tgt.z + r * cp * cy,
      );
      camera.lookAt(tgt);
      camera.updateMatrixWorld();
      return stage;
    }

    function resize() {
      var w = Math.max(120, container.clientWidth || width);
      var h = Math.max(120, container.clientHeight || height);
      if (w === width && h === height) return;
      width = w;
      height = h;
      var asp = w / Math.max(1, h);
      if (camera.isOrthographicCamera) {
        var hh = o.orthoSize;
        var hw = hh * asp;
        camera.left = -hw;
        camera.right = hw;
        camera.top = hh;
        camera.bottom = -hh;
      } else {
        camera.aspect = asp;
      }
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    }

    if (typeof ResizeObserver !== 'undefined') {
      var ro = new ResizeObserver(function () {
        resize();
        render();
      });
      ro.observe(container);
    }

    function createGroup() {
      var g = new THREE.Group();
      dynamicGroup.add(g);
      return g;
    }

    function addLabel(pos3D, text, labelOpts, ownerGroup) {
      var lo = Object.assign(
        {
          color: '#F8FAFC',
          bg: 'rgba(15, 23, 42, 0.78)',
          border: 'rgba(148, 163, 184, 0.35)',
          fontSize: 12,
          offsetX: 0,
          offsetY: -10,
          tex: false,
        },
        labelOpts || {},
      );
      var el = document.createElement('div');
      el.style.cssText = [
        'position:absolute',
        'left:0',
        'top:0',
        'transform:translate(-50%, -50%)',
        'padding:2px 7px',
        'border-radius:6px',
        'font-weight:700',
        'white-space:nowrap',
        'line-height:1.25',
        'font-size:' + lo.fontSize + 'px',
        'color:' + lo.color,
        'background:' + lo.bg,
        'border:1px solid ' + lo.border,
        'box-shadow:0 2px 8px rgba(0,0,0,0.35)',
      ].join(';');
      if (lo.tex && global.katex) {
        try {
          global.katex.render(String(text), el, { throwOnError: false, displayMode: false });
        } catch (_) {
          el.textContent = String(text);
        }
      } else {
        el.textContent = String(text);
      }
      labelLayer.appendChild(el);
      var entry = {
        pos: toThreeVec(pos3D, o.mathCoords),
        el: el,
        offsetX: lo.offsetX,
        offsetY: lo.offsetY,
        ownerGroup: ownerGroup || null,
      };
      labels.push(entry);
      return entry;
    }

    function isGroupVisible(g) {
      var cur = g;
      while (cur) {
        if (cur.visible === false) return false;
        cur = cur.parent;
      }
      return true;
    }

    function updateLabels() {
      var w = width;
      var h = height;
      var boxes = [];
      for (var i = 0; i < labels.length; i++) {
        var item = labels[i];
        if (item.ownerGroup && !isGroupVisible(item.ownerGroup)) {
          item.el.style.display = 'none';
          continue;
        }
        var v = item.pos.clone().project(camera);
        if (!Number.isFinite(v.x) || !Number.isFinite(v.y) || v.z > 1.05) {
          item.el.style.display = 'none';
          continue;
        }
        item.el.style.display = 'block';
        var maxPillW = Math.max(120, w - 16);
        item.el.style.maxWidth = maxPillW + 'px';
        item.el.style.overflow = 'hidden';
        item.el.style.textOverflow = 'ellipsis';
        var lw = Math.min(maxPillW, Math.max(44, item.el.offsetWidth || ((item.el.textContent || '').length * 7.1 + 16)));
        var lh = Math.max(20, item.el.offsetHeight || 22);
        var sx = (v.x * 0.5 + 0.5) * w + item.offsetX;
        var sy = (-v.y * 0.5 + 0.5) * h + item.offsetY;
        var minX = lw * 0.5 + 6;
        var maxX = Math.max(minX, w - lw * 0.5 - 6);
        var minY = 44 + lh * 0.5;
        var maxY = Math.max(minY, h - lh * 0.5 - 8);
        sx = Math.max(minX, Math.min(maxX, sx));
        sy = Math.max(minY, Math.min(maxY, sy));
        boxes.push({ item: item, x: sx, y: sy, w: lw, h: lh, minX: minX, maxX: maxX, minY: minY, maxY: maxY });
      }
      // 8-pass 2D AABB repulsion using real pill widths & heights so wide 3D labels never overlap!
      for (var pass = 0; pass < 8; pass++) {
        for (var aIdx = 0; aIdx < boxes.length; aIdx++) {
          for (var bIdx = aIdx + 1; bIdx < boxes.length; bIdx++) {
            var a = boxes[aIdx];
            var b = boxes[bIdx];
            var ovX = (a.w + b.w) * 0.5 + 8 - Math.abs(a.x - b.x);
            var ovY = (a.h + b.h) * 0.5 + 6 - Math.abs(a.y - b.y);
            if (ovX > 0 && ovY > 0) {
              if (ovY <= ovX * 1.25) {
                var pushY = ovY * 0.56;
                if (a.y <= b.y) { a.y -= pushY; b.y += pushY; }
                else { a.y += pushY; b.y -= pushY; }
              } else {
                var pushX = ovX * 0.56;
                if (a.x <= b.x) { a.x -= pushX; b.x += pushX; }
                else { a.x += pushX; b.x -= pushX; }
              }
              a.x = Math.max(a.minX, Math.min(a.maxX, a.x));
              a.y = Math.max(a.minY, Math.min(a.maxY, a.y));
              b.x = Math.max(b.minX, Math.min(b.maxX, b.x));
              b.y = Math.max(b.minY, Math.min(b.maxY, b.y));
            }
          }
        }
      }
      for (var k = 0; k < boxes.length; k++) {
        boxes[k].item.el.style.left = boxes[k].x.toFixed(1) + 'px';
        boxes[k].item.el.style.top = boxes[k].y.toFixed(1) + 'px';
      }
    }

    function addGrid(gridOpts) {
      var go = Object.assign(
        {
          size: 6,
          divisions: 12,
          color: 0x334155,
          centerColor: 0x475569,
          z: 0,
          opacity: 0.42,
        },
        gridOpts || {},
      );
      var grid = new THREE.GridHelper(go.size, go.divisions, go.centerColor, go.color);
      grid.position.y = go.z;
      if (grid.material) {
        var mats = Array.isArray(grid.material) ? grid.material : [grid.material];
        mats.forEach(function (m) {
          m.transparent = true;
          m.opacity = go.opacity;
        });
      }
      dynamicGroup.add(grid);
      return grid;
    }

    function addAxes(axesOpts) {
      var ao = Object.assign(
        {
          size: 2.6,
          labels: ['x', 'y', 'z'],
          colors: ['#F87171', '#34D399', '#38BDF8'],
        },
        axesOpts || {},
      );
      var dirs = [
        [ao.size, 0, 0],
        [0, ao.size, 0],
        [0, 0, ao.size],
      ];
      for (var i = 0; i < 3; i++) {
        addSegment([0, 0, 0], dirs[i], {
          color: ao.colors[i],
          radius: 0.018,
          arrow: true,
        });
        if (ao.labels && ao.labels[i]) {
          var tip = [dirs[i][0] * 1.12, dirs[i][1] * 1.12, dirs[i][2] * 1.12];
          addLabel(tip, ao.labels[i], {
            color: ao.colors[i],
            bg: 'rgba(15,23,42,0.72)',
            fontSize: 12,
            offsetY: 0,
          });
        }
      }
      return stage;
    }

    function addSegment(p1, p2, segOpts, targetGroup) {
      var so = Object.assign(
        {
          color: '#38BDF8',
          radius: 0.025,
          dashed: false,
          dashSize: 0.14,
          gapSize: 0.09,
          arrow: false,
          dots: false,
          opacity: 1,
          label: '',
        },
        segOpts || {},
      );
      var parent = targetGroup || so.group || dynamicGroup;
      var a = toThreeVec(p1, o.mathCoords);
      var b = toThreeVec(p2, o.mathCoords);
      var dir = new THREE.Vector3().subVectors(b, a);
      var len = dir.length();
      if (len < 1e-5) return null;

      var group = new THREE.Group();
      var col = new THREE.Color(so.color);

      if (so.dashed) {
        var lineGeo = new THREE.BufferGeometry().setFromPoints([a, b]);
        var lineMat = new THREE.LineDashedMaterial({
          color: col,
          dashSize: so.dashSize,
          gapSize: so.gapSize,
          transparent: so.opacity < 1,
          opacity: so.opacity,
        });
        var line = new THREE.Line(lineGeo, lineMat);
        line.computeLineDistances();
        group.add(line);
      } else {
        var cylLen = so.arrow ? Math.max(0.05, len - 0.18) : len;
        var cylGeo = new THREE.CylinderGeometry(so.radius, so.radius, cylLen, 12);
        var cylMat = new THREE.MeshStandardMaterial({
          color: col,
          roughness: 0.35,
          metalness: 0.1,
          transparent: so.opacity < 1,
          opacity: so.opacity,
        });
        var cyl = new THREE.Mesh(cylGeo, cylMat);
        var mid = a.clone().addScaledVector(dir.clone().normalize(), cylLen * 0.5);
        cyl.position.copy(mid);
        cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
        group.add(cyl);

        if (so.arrow) {
          var coneGeo = new THREE.ConeGeometry(so.radius * 3.2, 0.2, 14);
          var cone = new THREE.Mesh(coneGeo, cylMat);
          cone.position.copy(a.clone().addScaledVector(dir.clone().normalize(), len - 0.1));
          cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
          group.add(cone);
        }
      }

      if (so.dots) {
        [a, b].forEach(function (pt) {
          var sGeo = new THREE.SphereGeometry(so.radius * 2.4, 14, 14);
          var sMat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.3 });
          var s = new THREE.Mesh(sGeo, sMat);
          s.position.copy(pt);
          group.add(s);
        });
      }

      parent.add(group);
      if (so.label) {
        var midMath = [
          (num(Array.isArray(p1) ? p1[0] : p1.x) + num(Array.isArray(p2) ? p2[0] : p2.x)) * 0.5,
          (num(Array.isArray(p1) ? p1[1] : p1.y) + num(Array.isArray(p2) ? p2[1] : p2.y)) * 0.5,
          (num(Array.isArray(p1) ? p1[2] : p1.z) + num(Array.isArray(p2) ? p2[2] : p2.z)) * 0.5,
        ];
        addLabel(midMath, so.label, { color: so.color, offsetY: -12 }, parent === dynamicGroup ? group : parent);
      }
      group.mesh = group;
      return group;
    }

    function addPoint(pos3D, ptOpts, targetGroup) {
      var po = Object.assign(
        {
          color: '#FBBF24',
          radius: 0.08,
          label: '',
          labelColor: null,
          offsetY: -14,
        },
        ptOpts || {},
      );
      var parent = targetGroup || po.group || dynamicGroup;
      var col = new THREE.Color(po.color);
      var geo = new THREE.SphereGeometry(po.radius, 18, 18);
      var mat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.45,
        roughness: 0.25,
      });
      var mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(toThreeVec(pos3D, o.mathCoords));
      parent.add(mesh);
      if (po.label) {
        addLabel(pos3D, po.label, {
          color: po.labelColor || po.color,
          offsetY: po.offsetY,
        }, parent === dynamicGroup ? mesh : parent);
      }
      mesh.mesh = mesh;
      return mesh;
    }

    function addPlane(planeOpts, targetGroup) {
      var po = Object.assign(
        {
          corners: null, // optional 4 math points [[x,y,z], ...]
          center: [0, 0, 0],
          normal: [0, 0, 1],
          width: 4.0,
          height: 3.2,
          color: '#38BDF8',
          edgeColor: null,
          opacity: 0.24,
          label: '',
          labelPos: null,
        },
        planeOpts || {},
      );
      var group = new THREE.Group();
      var col = new THREE.Color(po.color);
      var edgeCol = new THREE.Color(po.edgeColor || po.color);
      var geo;

      if (Array.isArray(po.corners) && po.corners.length >= 3) {
        var pts = po.corners.map(function (c) { return toThreeVec(c, o.mathCoords); });
        var positions = [];
        for (var i = 1; i < pts.length - 1; i++) {
          positions.push(
            pts[0].x, pts[0].y, pts[0].z,
            pts[i].x, pts[i].y, pts[i].z,
            pts[i + 1].x, pts[i + 1].y, pts[i + 1].z,
          );
        }
        geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.computeVertexNormals();
        var loopPts = pts.concat([pts[0]]);
        var borderGeo = new THREE.BufferGeometry().setFromPoints(loopPts);
        var borderLine = new THREE.Line(borderGeo, new THREE.LineBasicMaterial({ color: edgeCol }));
        group.add(borderLine);
      } else {
        geo = new THREE.PlaneGeometry(po.width, po.height);
        var nVec = toThreeVec(po.normal, o.mathCoords).normalize();
        var q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), nVec);
        var cVec = toThreeVec(po.center, o.mathCoords);
        group.position.copy(cVec);
        group.quaternion.copy(q);
        var edges = new THREE.EdgesGeometry(geo);
        group.add(new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: edgeCol })));
      }

      var mat = new THREE.MeshStandardMaterial({
        color: col,
        transparent: true,
        opacity: po.opacity,
        side: THREE.DoubleSide,
        depthWrite: false,
        roughness: 0.4,
      });
      var parent = targetGroup || po.group || dynamicGroup;
      group.add(new THREE.Mesh(geo, mat));
      parent.add(group);

      if (po.label) {
        var lp = po.labelPos || (Array.isArray(po.corners) && po.corners[0] ? po.corners[0] : po.center);
        addLabel(lp, po.label, { color: po.edgeColor || po.color, offsetY: -12 }, parent === dynamicGroup ? group : parent);
      }
      group.mesh = group;
      return group;
    }

    function addSolid(solidOpts, targetGroup) {
      var so = Object.assign(
        {
          type: 'cylinder', // 'cylinder' | 'cone' | 'sphere' | 'box' | 'torus' | 'prism' | 'pyramid'
          radius: 1.0,
          radiusTop: null,
          radiusBottom: null,
          height: 2.4,
          width: 1.8,
          depth: 1.8,
          tube: 0.35,
          radialSegments: 40,
          sides: 6,
          position: [0, 0, 0],
          rotation: [0, 0, 0], // Euler in radians (Three.js order)
          color: '#38BDF8',
          edgeColor: '#BAE6FD',
          opacity: 0.52,
          wireframe: false,
          showEdges: true,
          edgeThreshold: 22,
          label: '',
          labelPos: null,
        },
        solidOpts || {},
      );

      var geo;
      switch (so.type) {
        case 'cone':
          geo = new THREE.ConeGeometry(so.radius, so.height, so.radialSegments);
          break;
        case 'pyramid':
          geo = new THREE.ConeGeometry(so.radius, so.height, Math.max(3, so.sides || 4));
          break;
        case 'prism':
          geo = new THREE.CylinderGeometry(so.radius, so.radius, so.height, Math.max(3, so.sides || 6));
          break;
        case 'sphere':
          geo = new THREE.SphereGeometry(so.radius, 36, 28);
          break;
        case 'box':
          geo = new THREE.BoxGeometry(so.width, so.height, so.depth);
          break;
        case 'torus':
          geo = new THREE.TorusGeometry(so.radius, so.tube, 24, 48);
          break;
        case 'cylinder':
        default:
          geo = new THREE.CylinderGeometry(
            so.radiusTop !== null ? so.radiusTop : so.radius,
            so.radiusBottom !== null ? so.radiusBottom : so.radius,
            so.height,
            so.radialSegments,
          );
          break;
      }

      var group = new THREE.Group();
      var col = new THREE.Color(so.color);
      var mat = new THREE.MeshStandardMaterial({
        color: col,
        transparent: so.opacity < 0.99,
        opacity: so.opacity,
        roughness: 0.32,
        metalness: 0.12,
        side: THREE.DoubleSide,
        depthWrite: so.opacity >= 0.85,
        wireframe: Boolean(so.wireframe),
      });
      var mesh = new THREE.Mesh(geo, mat);
      group.add(mesh);

      if (so.showEdges && !so.wireframe) {
        var edgeGeo = new THREE.EdgesGeometry(geo, so.edgeThreshold);
        var edgeMat = new THREE.LineBasicMaterial({
          color: new THREE.Color(so.edgeColor || so.color),
          transparent: true,
          opacity: 0.85,
        });
        group.add(new THREE.LineSegments(edgeGeo, edgeMat));
      }

      group.position.copy(toThreeVec(so.position, o.mathCoords));
      if (Array.isArray(so.rotation) && so.rotation.length === 3) {
        group.rotation.set(num(so.rotation[0], 0), num(so.rotation[1], 0), num(so.rotation[2], 0));
      }
      var parent = targetGroup || so.group || dynamicGroup;
      parent.add(group);

      if (so.label) {
        addLabel(so.labelPos || so.position, so.label, { color: so.edgeColor || so.color }, parent === dynamicGroup ? group : parent);
      }
      group.mesh = group;
      return group;
    }

    function addCurve(points3D, curveOpts, targetGroup) {
      if (!Array.isArray(points3D) || points3D.length < 2) return null;
      var co = Object.assign(
        {
          color: '#FBBF24',
          radius: 0.042,
          closed: false,
          segments: 72,
          label: '',
          labelIndex: null,
        },
        curveOpts || {},
      );
      var vecs = points3D.map(function (p) { return toThreeVec(p, o.mathCoords); });
      var curve = new THREE.CatmullRomCurve3(vecs, Boolean(co.closed));
      var geo = new THREE.TubeGeometry(curve, co.segments, co.radius, 12, Boolean(co.closed));
      var col = new THREE.Color(co.color);
      var mat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.55,
        roughness: 0.2,
      });
      var mesh = new THREE.Mesh(geo, mat);
      var parent = targetGroup || co.group || dynamicGroup;
      parent.add(mesh);
      if (co.label) {
        var idx = co.labelIndex !== null ? co.labelIndex : Math.floor(points3D.length * 0.25);
        addLabel(points3D[Math.min(points3D.length - 1, Math.max(0, idx))], co.label, {
          color: co.color,
          offsetY: -16,
        }, parent === dynamicGroup ? mesh : parent);
      }
      mesh.mesh = mesh;
      return mesh;
    }

    // 2D Canvas overlay for architectural leader callouts (4-pass Y anti-overlap) & 45-deg tick 3D dimensions
    var archCanvas = document.createElement('canvas');
    archCanvas.setAttribute('data-threeviz-el', '1');
    archCanvas.setAttribute('data-threeviz-overlay', '1');
    archCanvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3;display:none;';
    container.appendChild(archCanvas);
    var archCallouts = [];
    var archDims = [];

    function project3D(vec) {
      var v = vec.clone().project(camera);
      return [(v.x + 1) * 0.5 * width, (1 - v.y) * 0.5 * height, v.z];
    }

    function addArchCallout(pos3D, calloutOpts) {
      var co = Object.assign(
        {
          index: '',
          title: '',
          spec: '',
          side: 'right', // 'right' | 'left'
          accent: '#FF6B3D',
          ink: null,
          visible: true,
        },
        calloutOpts || {},
      );
      var entry = {
        pos: toThreeVec(pos3D, o.mathCoords),
        opts: co,
        setPos: function (p3) { entry.pos.copy(toThreeVec(p3, o.mathCoords)); },
      };
      archCallouts.push(entry);
      return entry;
    }

    function addDimension3D(pointA, pointB, labelText, dimOpts) {
      var doOpts = Object.assign({ color: '#FF6B3D', ink: null, bg: null, visible: true }, dimOpts || {});
      var entry = {
        a: toThreeVec(pointA, o.mathCoords),
        b: toThreeVec(pointB, o.mathCoords),
        text: String(labelText || ''),
        opts: doOpts,
      };
      archDims.push(entry);
      return entry;
    }

    function drawArchOverlay() {
      if (!archCallouts.length && !archDims.length) {
        archCanvas.style.display = 'none';
        return;
      }
      archCanvas.style.display = 'block';
      var dpr = Math.min(global.devicePixelRatio || 1, 2);
      var cw = Math.max(1, Math.round(width * dpr));
      var ch = Math.max(1, Math.round(height * dpr));
      if (archCanvas.width !== cw || archCanvas.height !== ch) {
        archCanvas.width = cw;
        archCanvas.height = ch;
      }
      var g = archCanvas.getContext('2d');
      if (!g) return;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, width, height);

      var isLightBg = o.background && /^#[def]/i.test(String(o.background));
      var defaultInk = isLightBg ? '#141414' : '#F1EFE9';
      var defaultDim = isLightBg ? 'rgba(20,20,20,0.68)' : 'rgba(241,239,233,0.68)';
      var defaultBg = isLightBg ? 'rgba(246,245,240,0.88)' : 'rgba(14,15,17,0.78)';

      // 1. 3D architectural dimension lines with 45-degree diagonal ticks
      archDims.forEach(function (dm) {
        if (dm.opts.visible === false) return;
        var pa = project3D(dm.a);
        var pb = project3D(dm.b);
        if (pa[2] > 1 || pb[2] > 1) return;
        var mx = (pa[0] + pb[0]) * 0.5;
        var my = (pa[1] + pb[1]) * 0.5;
        var ang = Math.atan2(pb[1] - pa[1], pb[0] - pa[0]);
        g.save();
        g.strokeStyle = dm.opts.color || '#FF6B3D';
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(pa[0], pa[1]);
        g.lineTo(pb[0], pb[1]);
        g.stroke();
        [pa, pb].forEach(function (pt) {
          g.save();
          g.translate(pt[0], pt[1]);
          g.rotate(ang - Math.PI / 4);
          g.beginPath();
          g.moveTo(-6, 0);
          g.lineTo(6, 0);
          g.stroke();
          g.restore();
        });
        if (dm.text) {
          var ra = ang;
          if (ra > Math.PI / 2) ra -= Math.PI;
          if (ra < -Math.PI / 2) ra += Math.PI;
          g.save();
          g.translate(mx, my);
          g.rotate(ra);
          g.font = '700 11.5px ui-monospace, SFMono-Regular, Menlo, monospace';
          var tw = g.measureText(dm.text).width;
          g.fillStyle = dm.opts.bg || defaultBg;
          g.fillRect(-tw / 2 - 5, -18, tw + 10, 16);
          g.fillStyle = dm.opts.ink || defaultInk;
          g.textAlign = 'center';
          g.fillText(dm.text, 0, -6);
          g.restore();
        }
        g.restore();
      });

      // 2. Numbered architectural callout pins with 4-pass Y-collision relaxation (ported from teardown/overlay.js)
      ['right', 'left'].forEach(function (side) {
        var group = archCallouts.filter(function (c) { return c.opts.visible !== false && (c.opts.side || 'right') === side; });
        if (!group.length) return;
        var minCalloutY = 48;
        var maxCalloutY = Math.max(minCalloutY + 20, height - 24);
        var items = group.map(function (c) {
          var pt = project3D(c.pos);
          return { c: c, ax: pt[0], ay: pt[1], az: pt[2], ly: Math.max(minCalloutY, Math.min(maxCalloutY, pt[1])) };
        }).filter(function (it) { return it.az <= 1; });
        items.sort(function (a, b) { return a.ly - b.ly; });
        var minGap = height < 300 ? 34 : 42;
        for (var pass = 0; pass < 5; pass++) {
          for (var i = 1; i < items.length; i++) {
            if (items[i].ly - items[i - 1].ly < minGap) {
              var mid = (items[i].ly + items[i - 1].ly) * 0.5;
              items[i - 1].ly = Math.max(minCalloutY, mid - minGap * 0.5);
              items[i].ly = Math.min(maxCalloutY, mid + minGap * 0.5);
            }
          }
        }
        var colX = side === 'right' ? Math.max(width * 0.58, width - 234) : Math.min(width * 0.42, 234);
        var dir = side === 'right' ? 1 : -1;
        items.forEach(function (it) {
          var ink = it.c.opts.ink || defaultInk;
          var acc = it.c.opts.accent || '#FF6B3D';
          var elbowX = colX - dir * 20;
          g.save();
          // Anchor dot on 3D surface
          g.fillStyle = acc;
          g.beginPath(); g.arc(it.ax, it.ay, 3.2, 0, Math.PI * 2); g.fill();
          g.strokeStyle = ink;
          g.lineWidth = 1.1;
          g.globalAlpha = 0.72;
          g.beginPath(); g.arc(it.ax, it.ay, 6, 0, Math.PI * 2); g.stroke();
          // Leader polyline (high-contrast shadow casing + crisp stroke)
          g.strokeStyle = isLightBg ? 'rgba(246,245,240,0.85)' : 'rgba(11,13,18,0.85)';
          g.lineWidth = 3.0;
          g.globalAlpha = 0.85;
          g.beginPath();
          g.moveTo(it.ax, it.ay);
          g.lineTo(elbowX, it.ly);
          g.lineTo(colX - dir * 5, it.ly);
          g.stroke();
          g.strokeStyle = ink;
          g.lineWidth = 1.15;
          g.globalAlpha = 0.82;
          g.beginPath();
          g.moveTo(it.ax, it.ay);
          g.lineTo(elbowX, it.ly);
          g.lineTo(colX - dir * 5, it.ly);
          g.stroke();
          g.globalAlpha = 1;

          // Measure text & draw sleek translucent pill backdrop so labels stay 100% legible without mid-word clipping!
          function trimAtWord(str, maxChars) {
            var s = String(str || '').trim();
            if (s.length <= maxChars) return s;
            var cut = s.slice(0, maxChars);
            var sp = cut.lastIndexOf(' ');
            return (sp > maxChars * 0.55 ? cut.slice(0, sp) : cut).replace(/[.,;:\s]+$/, '') + '…';
          }
          var maxBoxW = Math.min(256, Math.max(166, Math.floor(width * 0.46)));
          var maxTitleChars = width < 420 ? 30 : 35;
          var maxSpecChars = width < 420 ? 28 : 36;
          var idxStr = it.c.opts.index ? String(it.c.opts.index) : '';
          var titleStr = trimAtWord(it.c.opts.title, maxTitleChars);
          var specStr = it.c.opts.spec ? trimAtWord(it.c.opts.spec, maxSpecChars) : '';
          var titleFs = titleStr.length > 26 ? 10.6 : 11.5;
          g.font = '800 ' + titleFs + 'px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
          var titleW = g.measureText(titleStr).width;
          g.font = '600 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
          var specW = specStr ? g.measureText(specStr).width : 0;
          var idxPad = idxStr ? 20 : 0;
          var boxW = Math.min(maxBoxW, Math.max(titleW + idxPad, specW) + 16);
          var boxH = specStr ? 30 : 20;
          var boxX = side === 'right' ? (colX - 6) : (colX + 6 - boxW);
          var boxY = it.ly - 11;
          boxX = Math.max(6, Math.min(width - boxW - 6, boxX));
          g.fillStyle = isLightBg ? 'rgba(246,245,240,0.92)' : 'rgba(11,13,18,0.86)';
          g.strokeStyle = isLightBg ? 'rgba(20,20,20,0.16)' : 'rgba(241,239,233,0.18)';
          g.lineWidth = 1;
          if (g.roundRect) {
            g.beginPath(); g.roundRect(boxX, boxY, boxW, boxH, 6); g.fill(); g.stroke();
          } else {
            g.fillRect(boxX, boxY, boxW, boxH);
          }

          g.textAlign = side === 'right' ? 'left' : 'right';
          var textX = side === 'right' ? (boxX + 7) : (boxX + boxW - 7);
          if (idxStr) {
            g.fillStyle = acc;
            g.font = '800 10px ui-monospace, SFMono-Regular, Menlo, monospace';
            g.fillText(idxStr, textX, it.ly + 1);
            textX += dir * 20;
          }
          g.fillStyle = ink;
          g.font = '800 ' + titleFs + 'px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
          g.fillText(titleStr, textX, it.ly + 2, Math.max(60, boxW - idxPad - 14));
          if (specStr) {
            g.fillStyle = defaultDim;
            g.font = '600 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
            g.fillText(specStr, (side === 'right' ? (boxX + 7) : (boxX + boxW - 7)), it.ly + 14, Math.max(70, boxW - 14));
          }
          g.restore();
        });
      });
    }

    function clear() {
      while (dynamicGroup.children.length > 0) {
        var child = dynamicGroup.children[0];
        child.traverse(disposeObject);
        dynamicGroup.remove(child);
      }
      labels.forEach(function (l) { if (l.el && l.el.parentNode) l.el.parentNode.removeChild(l.el); });
      labels = [];
      archCallouts = [];
      archDims = [];
      return stage;
    }

    function render() {
      resize();
      renderer.render(scene, camera);
      updateLabels();
      drawArchOverlay();
      return stage;
    }

    var stage = {
      THREE: THREE,
      scene: scene,
      camera: camera,
      renderer: renderer,
      group: dynamicGroup,
      createGroup: createGroup,
      orbit: applyOrbit,
      resize: resize,
      clear: clear,
      render: render,
      addGrid: addGrid,
      addAxes: addAxes,
      addPlane: addPlane,
      addSolid: addSolid,
      addSegment: addSegment,
      addPoint: addPoint,
      addCurve: addCurve,
      addLabel: addLabel,
      addArchCallout: addArchCallout,
      addDimension3D: addDimension3D,
      toVec3: function (p) { return toThreeVec(p, o.mathCoords); },
    };

    applyOrbit();
    render();
    return stage;
  }

  // =========================================================================
  // Architecture University 3D Presets (ported from white-model / teardown / hardcore-info)
  // =========================================================================
  function createHudBadge(container, dark) {
    var hud = document.createElement('div');
    hud.setAttribute('data-threeviz-el', '1');
    hud.style.cssText =
      'position:absolute;left:0;right:0;top:0;width:100%;box-sizing:border-box;padding:8px 10px;z-index:5;display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:nowrap;pointer-events:none;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;';
    var left = document.createElement('div');
    left.style.cssText = 'min-width:0;flex:0 1 auto;max-width:58%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:4px 9px;border-radius:8px;font-size:11px;font-weight:800;background:' +
      (dark ? 'rgba(11,13,18,0.82);color:#F1EFE9;border:1px solid rgba(255,255,255,0.14)' : 'rgba(246,245,240,0.92);color:#141414;border:1px solid rgba(20,20,20,0.16)') + ';';
    var right = document.createElement('div');
    right.style.cssText = 'flex:0 0 auto;max-width:40%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:4px 8px;border-radius:8px;font-size:10.5px;font-weight:800;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;background:' +
      (dark ? 'rgba(255,107,61,0.18);color:#FFA13D;border:1px solid rgba(255,161,61,0.35)' : 'rgba(255,77,26,0.12);color:#DC2626;border:1px solid rgba(220,38,38,0.28)') + ';';
    hud.appendChild(left);
    hud.appendChild(right);
    container.appendChild(hud);
    return { left: left, right: right };
  }

  // 1. White Massing Model + Real Sun Shadow Study (from lemo-opuscar/styles/white-model)
  function whiteMassingStage(target, opts) {
    var o = Object.assign(
      {
        title: 'Sa bàn Khối Trắng · Nghiên cứu Nắng & Bóng đổ',
        sunStudy: true,
        heightWash: false,
        buildings: [
          { x: 0, z: 0, w: 1.45, d: 1.15, h: 2.35, label: 'Khối Chính', spec: 'H = 24m', highlight: true },
          { x: -1.7, z: -0.5, w: 1.05, d: 1.3, h: 1.25, label: 'Khối Phụ Tây' },
          { x: 1.75, z: 0.45, w: 1.1, d: 0.95, h: 1.55, label: 'Khối Học thuật' },
          { x: -0.8, z: 1.55, w: 1.5, d: 0.78, h: 0.85, label: 'Sảnh & Sân trong' },
          { x: 1.35, z: -1.45, w: 1.15, d: 0.9, h: 1.1 },
        ],
      },
      opts || {},
    );
    var dark = o.dark !== undefined ? Boolean(o.dark) : isDarkBodyTheme();
    var stage = createStage(target, {
      mathCoords: false,
      background: dark ? '#0B0D12' : '#F6F5F0',
      yaw: 0.72,
      pitch: 0.60,
      radius: 9.2,
      target: [0, 0.55, 0],
    });
    if (!stage) return { setProgress: function () {}, update: function () {} };
    var THREE = stage.THREE;
    stage.renderer.shadowMap.enabled = true;
    stage.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (THREE.ACESFilmicToneMapping !== undefined) {
      stage.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      stage.renderer.toneMappingExposure = 1.02;
    }

    // Exhibition plinth + crisp matte white base plate
    var plinth = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 0.36, 6.0),
      new THREE.MeshStandardMaterial({ color: dark ? 0x171a21 : 0xdcd9cf, roughness: 0.78, metalness: 0.08 }),
    );
    plinth.position.set(0, -0.22, 0);
    plinth.receiveShadow = true;
    stage.group.add(plinth);

    var plate = new THREE.Mesh(
      new THREE.BoxGeometry(6.2, 0.08, 5.4),
      new THREE.MeshStandardMaterial({ color: 0xe6e4de, roughness: 0.92, metalness: 0.0 }),
    );
    plate.position.set(0, -0.04, 0);
    plate.receiveShadow = true;
    stage.group.add(plate);

    // Subtle urban grid lines on plate
    var grid = new THREE.GridHelper(5.4, 12, 0x94a3b8, 0xcbd5e1);
    grid.position.y = 0.005;
    grid.material.opacity = 0.32;
    grid.material.transparent = true;
    stage.group.add(grid);

    // Real directional sun light with shadow map!
    var sun = new THREE.DirectionalLight(0xfff1d6, 1.55);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 22;
    sun.shadow.camera.left = -4.5;
    sun.shadow.camera.right = 4.5;
    sun.shadow.camera.top = 4.5;
    sun.shadow.camera.bottom = -4.5;
    sun.shadow.bias = -0.0008;
    stage.scene.add(sun);

    var bMeshes = [];
    var calloutIdx = 1;
    (o.buildings || []).slice(0, 8).forEach(function (b) {
      var w = num(b.w, 1.1), d = num(b.d, 1.0), h = num(b.h, 1.4);
      var mat = new THREE.MeshStandardMaterial({
        color: b.highlight ? 0xfff8eb : 0xf3f3f1,
        emissive: b.highlight ? new THREE.Color(0xff9a3c) : new THREE.Color(0x000000),
        emissiveIntensity: b.highlight ? 0.16 : 0,
        roughness: 0.9,
        metalness: 0.02,
      });
      var geo = new THREE.BoxGeometry(w, h, d);
      var mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(num(b.x, 0), h * 0.5, num(b.z, 0));
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      var edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(geo, 15),
        new THREE.LineBasicMaterial({ color: b.highlight ? 0xffa13d : 0x64748b, transparent: true, opacity: b.highlight ? 0.85 : 0.32 }),
      );
      mesh.add(edges);
      stage.group.add(mesh);
      bMeshes.push({ mesh: mesh, mat: mat, b: b, h: h });

      if (b.label && calloutIdx <= 4) {
        stage.addArchCallout([num(b.x, 0), h, num(b.z, 0)], {
          index: '0' + calloutIdx,
          title: b.label,
          spec: b.spec || ('H ' + Math.round(h * 10) + 'm'),
          side: num(b.x, 0) < -0.3 ? 'left' : 'right',
          accent: b.highlight ? '#FFA13D' : '#38BDF8',
        });
        calloutIdx++;
      }
    });

    // Overall site dimension line on front edge
    stage.addDimension3D([-2.8, 0.02, 2.45], [2.8, 0.02, 2.45], o.siteSpan || 'Mặt bằng 1:1000', { color: '#FFA13D' });

    var container = resolveContainer(target);
    var hud = createHudBadge(container, dark);
    hud.left.textContent = o.title;

    function setProgress(p) {
      var cl = Math.max(0, Math.min(1, Number(p) || 0));
      // Orbit smoothly + sweep sun from 06:30 (east) to 17:30 (west)
      stage.orbit({ yaw: 0.42 + cl * 0.74, pitch: 0.58 + Math.sin(cl * Math.PI) * 0.12, radius: 9.2 - cl * 0.45 });
      if (o.sunStudy !== false) {
        var hour = 6.5 + cl * 11.0;
        var az = (cl - 0.5) * Math.PI * 0.92;
        var elev = Math.max(0.24, Math.sin(Math.max(0.08, Math.min(0.92, cl)) * Math.PI) * 1.15);
        sun.position.set(Math.sin(az) * 8.5, Math.sin(elev) * 9.5 + 1.5, Math.cos(az) * 5.2);
        var warmT = 1 - Math.sin(cl * Math.PI);
        sun.color.setRGB(1.0, 0.95 - warmT * 0.18, 0.88 - warmT * 0.34);
        var hh = Math.floor(hour);
        var mm = Math.floor((hour - hh) * 60);
        hud.right.textContent = 'SUN ' + (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm + ' · ' + Math.round(elev * 57.3) + '°';
      } else {
        hud.right.textContent = 'WHITE MODEL 1:1000';
      }
      if (o.heightWash) {
        var levelY = cl * 2.8;
        bMeshes.forEach(function (bm) {
          var lit = bm.h <= levelY + 0.35;
          bm.mat.emissive.setHex(lit ? 0x38bdf8 : 0x000000);
          bm.mat.emissiveIntensity = lit ? 0.25 : 0;
        });
      }
      stage.render();
    }
    setProgress(0.42);
    return { setProgress: setProgress, update: setProgress, stage: stage };
  }

  // 2. Exploded 3D Architectural Cutaway (from teardown + hardcore-info)
  function explodedArch(target, opts) {
    var o = Object.assign(
      {
        title: 'Bóc tách Cấu tạo 3D Kiến trúc',
        lineArt: false,
        layers: [
          { index: '01', title: 'Hệ Mái & Che nắng', spec: 'Kết cấu vượt nhịp', w: 2.8, d: 2.2, h: 0.28, color: '#F59E0B', shape: 'roof' },
          { index: '02', title: 'Sàn & Không gian Tầng 2', spec: 'Tường bao & cửa kính', w: 2.5, d: 1.95, h: 0.42, color: '#38BDF8' },
          { index: '03', title: 'Khung Cột – Dầm & Lõi', spec: 'Hệ chịu lực chính', w: 2.5, d: 1.95, h: 0.48, color: '#E2E8F0', shape: 'frame' },
          { index: '04', title: 'Hệ Móng & Nền đất', spec: 'Truyền tải trọng xuống đất', w: 3.1, d: 2.5, h: 0.32, color: '#64748B' },
        ],
      },
      opts || {},
    );
    var lineArt = Boolean(o.lineArt);
    var dark = o.dark !== undefined ? Boolean(o.dark) : (lineArt ? false : isDarkBodyTheme());
    var isLight = lineArt || !dark;
    var stage = createStage(target, {
      mathCoords: false,
      background: isLight ? '#F7F6F1' : '#11141B',
      yaw: 0.68,
      pitch: 0.42,
      radius: 7.4,
      target: [0.3, 1.35, 0],
    });
    if (!stage) return { setProgress: function () {}, update: function () {} };
    var THREE = stage.THREE;
    var layers = (o.layers || []).slice(0, 5);
    var n = layers.length;

    // Vertical dashed assembly axis line
    var guideGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -0.2, 0), new THREE.Vector3(0, 3.6, 0)]);
    var guideMat = new THREE.LineDashedMaterial({ color: isLight ? 0x64748b : 0x64748b, dashSize: 0.14, gapSize: 0.1 });
    var guideLine = new THREE.Line(guideGeo, guideMat);
    guideLine.computeLineDistances();
    stage.group.add(guideLine);

    var layerGroups = [];
    // Order bottom->top from layers[n-1] -> layers[0]
    for (var i = 0; i < n; i++) {
      var lDef = layers[n - 1 - i];
      var g = new THREE.Group();
      var w = num(lDef.w, 2.6), d = num(lDef.d, 1.95), h = num(lDef.h, 0.38);
      var fillCol = lineArt
        ? (i === n - 1 ? 0xededeb : 0xfbfbf9)
        : new THREE.Color(lDef.color || (isLight ? '#93C5FD' : '#CBD5E1'));
      var edgeCol = lineArt ? (i === n - 1 ? 0xff4d1a : 0x141414) : (isLight ? 0x1e293b : 0xf1efe9);
      var mat = new THREE.MeshStandardMaterial({ color: fillCol, roughness: isLight ? 0.82 : 0.65, metalness: lineArt ? 0 : 0.08 });

      if (lDef.shape === 'frame') {
        // 4 structural columns + floor slab
        var slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d), mat);
        slab.position.y = -h * 0.4;
        g.add(slab);
        g.add(new THREE.LineSegments(new THREE.EdgesGeometry(slab.geometry, 15), new THREE.LineBasicMaterial({ color: edgeCol, transparent: true, opacity: 0.8 })));
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) {
          var col = new THREE.Mesh(new THREE.BoxGeometry(0.18, h, 0.18), mat);
          col.position.set(c[0] * (w * 0.42), 0, c[1] * (d * 0.42));
          g.add(col);
          g.add(new THREE.LineSegments(new THREE.EdgesGeometry(col.geometry, 15), new THREE.LineBasicMaterial({ color: edgeCol, transparent: true, opacity: 0.85 })));
        });
      } else {
        // Architectural floor story with slab, low perimeter parapet & interior zoning partitions (not a blank flat brick!)
        var baseSlabGeo = new THREE.BoxGeometry(w, Math.max(0.1, h * 0.34), d);
        var baseSlab = new THREE.Mesh(baseSlabGeo, mat);
        baseSlab.position.y = -h * 0.28;
        g.add(baseSlab);
        g.add(new THREE.LineSegments(new THREE.EdgesGeometry(baseSlabGeo, 15), new THREE.LineBasicMaterial({ color: edgeCol, transparent: true, opacity: isLight ? 0.85 : 0.7 })));

        var wallH = Math.max(0.16, h * 0.62);
        var wallMat = new THREE.MeshStandardMaterial({
          color: isLight ? 0xffffff : 0xe2e8f0,
          roughness: 0.88,
          metalness: 0.04,
        });
        // Front & rear architectural room volumes flanking a central daylight atrium
        var zoneLeftGeo = new THREE.BoxGeometry(w * 0.38, wallH, d * 0.86);
        var zoneLeft = new THREE.Mesh(zoneLeftGeo, wallMat);
        zoneLeft.position.set(-w * 0.28, wallH * 0.5 - h * 0.11, 0);
        g.add(zoneLeft);
        g.add(new THREE.LineSegments(new THREE.EdgesGeometry(zoneLeftGeo, 15), new THREE.LineBasicMaterial({ color: edgeCol, transparent: true, opacity: 0.68 })).translateX(-w * 0.28).translateY(wallH * 0.5 - h * 0.11));

        var zoneRightGeo = new THREE.BoxGeometry(w * 0.34, wallH, d * 0.86);
        var zoneRight = new THREE.Mesh(zoneRightGeo, wallMat);
        zoneRight.position.set(w * 0.30, wallH * 0.5 - h * 0.11, 0);
        g.add(zoneRight);
        g.add(new THREE.LineSegments(new THREE.EdgesGeometry(zoneRightGeo, 15), new THREE.LineBasicMaterial({ color: edgeCol, transparent: true, opacity: 0.68 })).translateX(w * 0.30).translateY(wallH * 0.5 - h * 0.11));
      }
      stage.group.add(g);

      var callout = stage.addArchCallout([w * 0.52, 0, 0], {
        index: lDef.index || ('0' + (n - i)),
        title: lDef.title || lDef.label || ('Lớp ' + (n - i)),
        spec: lDef.spec || lDef.detail || '',
        side: 'right',
        accent: lineArt ? '#FF4D1A' : (lDef.color || '#2563EB'),
      });
      layerGroups.push({ g: g, baseY: i * 0.48, explodeY: i * 1.02, callout: callout, halfW: w * 0.52 });
    }

    var dimH = stage.addDimension3D([-1.85, 0, 0], [-1.85, (n - 1) * 1.02 + 0.35, 0], o.heightLabel || 'Trục phân tầng', { color: isLight ? '#D97706' : '#FF6B3D' });

    var container = resolveContainer(target);
    var hud = createHudBadge(container, !isLight);
    hud.left.textContent = o.title;
    hud.right.textContent = lineArt ? 'LINE-ART CUTAWAY' : 'EXPLODED 3D';

    function setProgress(p) {
      var cl = Math.max(0, Math.min(1, Number(p) || 0));
      var expT = Math.min(1, Math.max(0, (cl - 0.08) / 0.62));
      var ease = expT < 0.5 ? 4 * expT * expT * expT : 1 - Math.pow(-2 * expT + 2, 3) / 2;
      layerGroups.forEach(function (lg) {
        var y = lg.baseY + (lg.explodeY - lg.baseY) * ease;
        lg.g.position.y = y;
        lg.callout.setPos([lg.halfW, y, 0]);
        lg.callout.opts.visible = cl > 0.16;
      });
      var topY = layerGroups.length ? (layerGroups[layerGroups.length - 1].g.position.y + 0.25) : 2.5;
      dimH.b.set(-1.85, topY, 0);
      stage.orbit({ yaw: 0.52 + cl * 0.55, pitch: 0.36 + ease * 0.14, target: [0.35, topY * 0.5, 0] });
      stage.render();
    }
    setProgress(0.82);
    return { setProgress: setProgress, update: setProgress, stage: stage };
  }

  // 3. Live Section Cut with THREE.Plane clipping (from hardcore-info)
  function sectionCut(target, opts) {
    var o = Object.assign({ title: 'Mặt cắt Sống 3D (Live Section Cut)', axis: 'y', lineArt: true }, opts || {});
    var stage = createStage(target, {
      mathCoords: false,
      background: o.lineArt ? '#F6F5F0' : '#0F172A',
      yaw: 0.72,
      pitch: 0.5,
      radius: 6.4,
      target: [0, 0.9, 0],
    });
    if (!stage) return { setProgress: function () {}, update: function () {} };
    var THREE = stage.THREE;
    stage.renderer.localClippingEnabled = true;

    var clipPlane = o.axis === 'x' ? new THREE.Plane(new THREE.Vector3(-1, 0, 0), 2.5) : new THREE.Plane(new THREE.Vector3(0, -1, 0), 2.6);
    var outerMat = new THREE.MeshStandardMaterial({
      color: o.lineArt ? 0xededeb : 0xe2e8f0,
      roughness: 0.85,
      side: THREE.DoubleSide,
      clippingPlanes: [clipPlane],
    });
    var coreMat = new THREE.MeshStandardMaterial({
      color: 0xff4d1a,
      roughness: 0.65,
      side: THREE.DoubleSide,
      clippingPlanes: [clipPlane],
    });

    // Architectural shell + interior floor slabs + central elevator/stair core
    var shellGeo = new THREE.BoxGeometry(2.8, 2.2, 2.2);
    var shell = new THREE.Mesh(shellGeo, outerMat);
    shell.position.y = 1.1;
    stage.group.add(shell);
    stage.group.add(new THREE.LineSegments(new THREE.EdgesGeometry(shellGeo, 15), new THREE.LineBasicMaterial({ color: 0x141414, transparent: true, opacity: 0.75 })).translateY(1.1));

    var core = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.1, 0.75), coreMat);
    core.position.set(0, 1.06, 0);
    stage.group.add(core);

    var slab1 = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.08, 2.05), new THREE.MeshStandardMaterial({ color: 0x94a3b8, clippingPlanes: [clipPlane] }));
    slab1.position.y = 1.05;
    stage.group.add(slab1);

    // Translucent red cutting plane indicator frame
    var planeFrame = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.PlaneGeometry(3.4, 2.8)),
      new THREE.LineBasicMaterial({ color: 0xff4d1a }),
    );
    if (o.axis !== 'x') planeFrame.rotation.x = Math.PI / 2;
    else planeFrame.rotation.y = Math.PI / 2;
    stage.group.add(planeFrame);

    stage.addArchCallout([0.38, 1.1, 0], { index: '01', title: o.coreLabel || 'Lõi Giao thông Đứng', spec: 'Cắt ngang lộ cấu trúc', side: 'right', accent: '#FF4D1A' });
    stage.addArchCallout([-1.35, 1.05, 0], { index: '02', title: o.slabLabel || 'Sàn kết cấu giữa', spec: 'Dày 200 mm', side: 'left', accent: '#2563EB' });

    var container = resolveContainer(target);
    var hud = createHudBadge(container, !o.lineArt);
    hud.left.textContent = o.title;

    function setProgress(p) {
      var cl = Math.max(0, Math.min(1, Number(p) || 0));
      if (o.axis === 'x') {
        var cx = 1.75 - cl * 2.6;
        clipPlane.constant = cx;
        planeFrame.position.set(cx, 1.1, 0);
        hud.right.textContent = 'SECTION X = ' + cx.toFixed(2) + 'm';
      } else {
        var cy = 2.4 - cl * 1.65;
        clipPlane.constant = cy;
        planeFrame.position.set(0, cy, 0);
        hud.right.textContent = 'PLAN CUT Z = +' + Math.max(0, cy).toFixed(2) + 'm';
      }
      stage.orbit({ yaw: 0.55 + cl * 0.65, pitch: 0.48 + cl * 0.12 });
      stage.render();
    }
    setProgress(0.65);
    return { setProgress: setProgress, update: setProgress, stage: stage };
  }

  // Built-in offline Wavefront .OBJ multi-group architectural & structural CAD archetypes
  // so ThreeViz.loadModel + ThreeLoaders.parseOBJ works 100% offline with zero external CDN!
  function makeObjBox(name, x0, y0, z0, x1, y1, z1, baseIdx) {
    var v = [
      'o ' + name,
      'v ' + x0 + ' ' + y0 + ' ' + z0,
      'v ' + x1 + ' ' + y0 + ' ' + z0,
      'v ' + x1 + ' ' + y0 + ' ' + z1,
      'v ' + x0 + ' ' + y0 + ' ' + z1,
      'v ' + x0 + ' ' + y1 + ' ' + z0,
      'v ' + x1 + ' ' + y1 + ' ' + z0,
      'v ' + x1 + ' ' + y1 + ' ' + z1,
      'v ' + x0 + ' ' + y1 + ' ' + z1,
    ];
    var b = baseIdx;
    var f = [
      'f ' + (b + 1) + ' ' + (b + 4) + ' ' + (b + 3) + ' ' + (b + 2),
      'f ' + (b + 5) + ' ' + (b + 6) + ' ' + (b + 7) + ' ' + (b + 8),
      'f ' + (b + 1) + ' ' + (b + 2) + ' ' + (b + 6) + ' ' + (b + 5),
      'f ' + (b + 2) + ' ' + (b + 3) + ' ' + (b + 7) + ' ' + (b + 6),
      'f ' + (b + 3) + ' ' + (b + 4) + ' ' + (b + 8) + ' ' + (b + 7),
      'f ' + (b + 4) + ' ' + (b + 1) + ' ' + (b + 5) + ' ' + (b + 8),
    ];
    return { text: v.concat(f).join('\n'), nextIdx: b + 8 };
  }

  function makeObjGableRoof(name, x0, yBase, yRidge, z0, x1, z1, baseIdx) {
    var xm = ((x0 + x1) * 0.5).toFixed(3);
    var v = [
      'o ' + name,
      'v ' + x0 + ' ' + yBase + ' ' + z0,
      'v ' + x1 + ' ' + yBase + ' ' + z0,
      'v ' + x1 + ' ' + yBase + ' ' + z1,
      'v ' + x0 + ' ' + yBase + ' ' + z1,
      'v ' + xm + ' ' + yRidge + ' ' + z0,
      'v ' + xm + ' ' + yRidge + ' ' + z1,
    ];
    var b = baseIdx;
    var f = [
      'f ' + (b + 1) + ' ' + (b + 4) + ' ' + (b + 3) + ' ' + (b + 2),
      'f ' + (b + 1) + ' ' + (b + 2) + ' ' + (b + 5),
      'f ' + (b + 4) + ' ' + (b + 6) + ' ' + (b + 3),
      'f ' + (b + 1) + ' ' + (b + 5) + ' ' + (b + 6) + ' ' + (b + 4),
      'f ' + (b + 2) + ' ' + (b + 3) + ' ' + (b + 6) + ' ' + (b + 5),
    ];
    return { text: v.concat(f).join('\n'), nextIdx: b + 6 };
  }

  function buildBuiltinCadObj(cadKey) {
    var key = String(cadKey || 'podium-tower').toLowerCase();
    var parts = [];
    var idx = 0;
    function addB(nm, x0, y0, z0, x1, y1, z1) {
      var r = makeObjBox(nm, x0, y0, z0, x1, y1, z1, idx);
      parts.push(r.text);
      idx = r.nextIdx;
    }
    function addR(nm, x0, yb, yr, z0, x1, z1) {
      var r = makeObjGableRoof(nm, x0, yb, yr, z0, x1, z1, idx);
      parts.push(r.text);
      idx = r.nextIdx;
    }

    if (/truss|frame|portal|warehouse|nhà xưởng|khung thép|giàn mái/.test(key)) {
      addB('Foundation_Slab', -2.0, 0.0, -1.4, 2.0, 0.22, 1.4);
      addB('Steel_Columns', -1.75, 0.22, -1.15, -1.52, 1.65, 1.15);
      addB('Steel_Columns_R', 1.52, 0.22, -1.15, 1.75, 1.65, 1.15);
      addB('Tie_Beam_Deck', -1.8, 1.65, -1.2, 1.8, 1.84, 1.2);
      addR('Gable_Roof_Truss', -1.95, 1.84, 2.55, -1.3, 1.95, 1.3);
    } else if (/villa|house|pitched|biet-thu|biệt thự|nhà mái dốc/.test(key)) {
      addB('Ground_Plinth', -1.8, 0.0, -1.4, 1.8, 0.26, 1.4);
      addB('First_Floor_Body', -1.55, 0.26, -1.15, 1.45, 1.32, 1.15);
      addB('Second_Floor_Volume', -1.25, 1.32, -0.95, 1.15, 2.22, 1.05);
      addR('Pitched_Roof', -1.48, 2.22, 2.95, -1.15, 1.38, 1.22);
    } else if (/bridge|pier|trụ cầu|dầm cầu/.test(key)) {
      addB('Pile_Cap_Footing', -1.9, 0.0, -1.1, 1.9, 0.34, 1.1);
      addB('Twin_Pier_Shafts', -0.95, 0.34, -0.55, 0.95, 1.75, 0.55);
      addB('Hammerhead_Pier_Cap', -1.55, 1.75, -0.75, 1.55, 2.12, 0.75);
      addB('Box_Girder_Deck', -2.2, 2.12, -1.25, 2.2, 2.48, 1.25);
    } else {
      // 'podium-tower': Stepped architectural podium + courtyard + central tower + crown
      addB('Base_Podium_L1', -1.85, 0.0, -1.35, 1.85, 0.52, 1.35);
      addB('Terrace_Podium_L2', -1.42, 0.52, -1.05, 1.42, 0.98, 1.05);
      addB('Main_Tower_Shaft', -0.78, 0.98, -0.72, 0.78, 2.62, 0.72);
      addB('Roof_Crown_Core', -0.48, 2.62, -0.46, 0.48, 3.05, 0.46);
    }
    return parts.join('\n');
  }

  // 4. Universal Teacher 3D Model Stage (.glb / .obj / .stl) with 4 One-Click Presets
  function loadModel(target, opts) {
    var o = Object.assign(
      {
        title: 'Mô hình 3D Kiến trúc (.OBJ / .STL / .GLB)',
        preset: 'white-sun', // 'white-sun' | 'section-cut' | 'exploded' | 'line-art'
        url: '',
        ext: '',
        objText: '',
        stlText: '',
        cadModel: '',
        group: null,
        callouts: null,
        dimLabel: '',
      },
      opts || {},
    );
    var isLine = o.preset === 'line-art';
    var stage = createStage(target, {
      mathCoords: false,
      background: isLine ? '#F6F5F0' : '#0B0D12',
      yaw: 0.72,
      pitch: 0.46,
      radius: 6.5,
      target: [0, 1.05, 0],
    });
    if (!stage) return { setProgress: function () {}, update: function () {} };
    var THREE = stage.THREE;
    stage.renderer.shadowMap.enabled = true;
    stage.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    stage.renderer.localClippingEnabled = o.preset === 'section-cut';

    // Plinth
    var plinth = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 0.2, 5.2),
      new THREE.MeshStandardMaterial({ color: isLine ? 0xe5e3dc : 0x171a21, roughness: 0.85 }),
    );
    plinth.position.y = -0.1;
    plinth.receiveShadow = true;
    stage.group.add(plinth);

    var grid = new THREE.GridHelper(4.8, 10, isLine ? 0x94a3b8 : 0x334155, isLine ? 0xcbd5e1 : 0x1e293b);
    grid.position.y = 0.004;
    grid.material.opacity = isLine ? 0.35 : 0.42;
    grid.material.transparent = true;
    stage.group.add(grid);

    var sun = new THREE.DirectionalLight(0xfff1d6, 1.45);
    sun.position.set(6, 9, 5);
    sun.castShadow = true;
    stage.scene.add(sun);

    var clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 3.6);
    var planeFrame = null;
    if (o.preset === 'section-cut') {
      planeFrame = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.PlaneGeometry(4.0, 3.4)),
        new THREE.LineBasicMaterial({ color: 0xff4d1a }),
      );
      planeFrame.rotation.x = Math.PI / 2;
      stage.group.add(planeFrame);
    }

    var explodedParts = [];
    var modelHeight = 2.4;
    var lastP = 0.5;

    var container = resolveContainer(target);
    var hud = createHudBadge(container, !isLine);
    hud.left.textContent = o.title;
    var presetNames = {
      'white-sun': 'WHITE MODEL · SUN STUDY',
      'section-cut': 'LIVE SECTION CUT',
      exploded: 'AUTO EXPLODED 3D',
      'line-art': '3D LINE-ART CAD',
    };
    hud.right.textContent = presetNames[o.preset] || '3D CAD MODEL';

    var PART_PALETTE = ['#38BDF8', '#34D399', '#F59E0B', '#A78BFA', '#F43F5E'];

    function normalizeIfRaw(rawGrp) {
      if (!rawGrp) return null;
      rawGrp.updateMatrixWorld(true);
      var b = new THREE.Box3().setFromObject(rawGrp);
      var sz = new THREE.Vector3();
      var ct = new THREE.Vector3();
      b.getSize(sz);
      b.getCenter(ct);
      var maxD = Math.max(sz.x, sz.y, sz.z, 0.001);
      // If not yet normalized to ~3.4 world units sitting on y=0 plinth, normalize automatically!
      if (maxD > 4.6 || maxD < 1.2 || Math.abs(b.min.y) > 0.25 || Math.abs(ct.x) > 0.6 || Math.abs(ct.z) > 0.6) {
        if (global.ThreeLoaders && typeof global.ThreeLoaders.normalizeGroup === 'function') {
          return global.ThreeLoaders.normalizeGroup(rawGrp, 3.2);
        }
      }
      return rawGrp;
    }

    function attachGroup(rawGrp) {
      var grp = normalizeIfRaw(rawGrp);
      if (!grp) return;
      grp.updateMatrixWorld(true);
      var box = new THREE.Box3().setFromObject(grp);
      var sz = new THREE.Vector3();
      box.getSize(sz);
      modelHeight = Math.max(0.8, sz.y);

      var meshEntries = [];
      grp.traverse(function (ch) {
        if (ch.isMesh) {
          var mb = new THREE.Box3().setFromObject(ch);
          var mc = new THREE.Vector3();
          mb.getCenter(mc);
          var parentScale = new THREE.Vector3(1, 1, 1);
          if (ch.parent && ch.parent.getWorldScale) {
            ch.parent.getWorldScale(parentScale);
          }
          meshEntries.push({
            mesh: ch,
            centerY: mc.y,
            center: mc.clone(),
            box: mb.clone(),
            parentScaleY: Math.max(0.0001, Math.abs(parentScale.y) || 1),
          });
        }
      });
      // Sort bottom-to-top by world Y so exploded preset & callout badges follow true structural order!
      meshEntries.sort(function (a, b) { return a.centerY - b.centerY; });

      meshEntries.forEach(function (entry, idx) {
        var m = entry.mesh;
        m.castShadow = true;
        m.receiveShadow = true;
        var partCol = PART_PALETTE[idx % PART_PALETTE.length];
        if (o.preset === 'white-sun') {
          m.material = new THREE.MeshStandardMaterial({ color: 0xf3f3f1, roughness: 0.88, metalness: 0.03, side: THREE.DoubleSide });
          m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 24), new THREE.LineBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.32 })));
        } else if (o.preset === 'line-art') {
          m.material = new THREE.MeshStandardMaterial({ color: 0xfbfbf9, roughness: 0.95, metalness: 0, side: THREE.DoubleSide });
          m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 18), new THREE.LineBasicMaterial({ color: idx === meshEntries.length - 1 ? 0xff4d1a : 0x141414 })));
        } else if (o.preset === 'exploded') {
          m.material = new THREE.MeshStandardMaterial({
            color: new THREE.Color(partCol),
            roughness: 0.55,
            metalness: 0.12,
            side: THREE.DoubleSide,
          });
          m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 20), new THREE.LineBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.55 })));
        } else if (o.preset === 'section-cut') {
          var baseCol = idx === meshEntries.length - 1 ? 0xff6b3d : 0xe2e8f0;
          m.material = new THREE.MeshStandardMaterial({
            color: baseCol,
            roughness: 0.72,
            metalness: 0.06,
            side: THREE.DoubleSide,
            clippingPlanes: [clipPlane],
          });
        }
        explodedParts.push({
          obj: m,
          baseY: m.position.y,
          parentScaleY: entry.parentScaleY,
          worldCenter: entry.center,
          worldMaxX: entry.box.max.x,
          worldMinX: entry.box.min.x,
          idx: idx,
          callout: null,
        });
      });
      stage.group.add(grp);

      // Attach architectural callouts if provided in opts.callouts or opts.parts
      var rawCallouts = Array.isArray(o.callouts) && o.callouts.length
        ? o.callouts.slice(0, 4)
        : (Array.isArray(o.parts) && o.parts.length ? o.parts.slice(0, 4) : null);
      if (rawCallouts) {
        rawCallouts.forEach(function (co, cIdx) {
          var ep = explodedParts[Math.min(cIdx, Math.max(0, explodedParts.length - 1))];
          var side = co.side || (cIdx % 2 === 0 ? 'right' : 'left');
          var anchorPos = Array.isArray(co.pos) && co.pos.length === 3
            ? co.pos
            : ep
              ? [side === 'right' ? ep.worldMaxX * 0.92 : ep.worldMinX * 0.92, ep.worldCenter.y, 0]
              : [side === 'right' ? 1.1 : -1.1, 0.5 + cIdx * 0.6, 0];
          var cHandle = stage.addArchCallout(anchorPos, {
            index: co.index || ('0' + (cIdx + 1)),
            title: co.title || co.label || co.name || ('Khối ' + (cIdx + 1)),
            spec: co.spec || co.detail || co.note || '',
            side: side,
            accent: co.accent || co.color || (isLine ? '#FF4D1A' : PART_PALETTE[cIdx % PART_PALETTE.length]),
          });
          if (ep && !co.pos) {
            ep.callout = cHandle;
            ep.calloutSide = side;
          }
        });
      }

      stage.addDimension3D([-1.12, 0.06, 1.02], [1.12, 0.06, 1.02], o.dimLabel || 'Tỷ lệ CAD chuẩn hóa', { color: isLine ? '#FF4D1A' : '#FFA13D' });
      setProgress(lastP);
    }

    if (o.group) {
      attachGroup(o.group);
    } else if ((o.objText || o.obj) && global.ThreeLoaders && global.ThreeLoaders.parseOBJ) {
      attachGroup(global.ThreeLoaders.parseOBJ(o.objText || o.obj));
    } else if ((o.stlText || o.stl) && global.ThreeLoaders && global.ThreeLoaders.parseSTL) {
      var enc = new TextEncoder().encode(String(o.stlText || o.stl));
      attachGroup(global.ThreeLoaders.parseSTL(enc.buffer));
    } else if (o.url && global.ThreeLoaders && global.ThreeLoaders.loadUrl) {
      global.ThreeLoaders.loadUrl(o.url, o.ext).then(attachGroup).catch(function (err) {
        hud.right.textContent = 'LỖI NẠP 3D: ' + String(err && err.message ? err.message : err).slice(0, 28);
      });
    } else if (global.ThreeLoaders && global.ThreeLoaders.parseOBJ) {
      // Zero-CDN deterministic Wavefront .OBJ fallback / cadModel archetype!
      attachGroup(global.ThreeLoaders.parseOBJ(buildBuiltinCadObj(o.cadModel || o.model || o.title)));
    }

    function setProgress(p) {
      lastP = Math.max(0, Math.min(1, Number(p) || 0));
      var cl = lastP;
      var extraLift = 0;
      if (o.preset === 'white-sun') {
        var az = (cl - 0.5) * Math.PI * 0.9;
        var elv = Math.max(0.25, Math.sin(Math.max(0.08, Math.min(0.92, cl)) * Math.PI) * 1.1);
        sun.position.set(Math.sin(az) * 8, Math.sin(elv) * 9 + 1.5, Math.cos(az) * 5);
      } else if (o.preset === 'section-cut') {
        var cutY = modelHeight * (1.06 - cl * 0.72);
        clipPlane.constant = cutY;
        if (planeFrame) planeFrame.position.set(0, cutY, 0);
        hud.right.textContent = 'SECTION Y = +' + Math.max(0, cutY).toFixed(2) + 'm';
      } else if (o.preset === 'exploded' && explodedParts.length > 1) {
        var eT = Math.min(1, Math.max(0, (cl - 0.08) / 0.65));
        var ease = 1 - Math.pow(1 - eT, 3);
        explodedParts.forEach(function (ep, i) {
          var worldDeltaY = i * 0.42 * ease;
          ep.obj.position.y = ep.baseY + worldDeltaY / ep.parentScaleY;
          if (ep.callout) {
            var ax = ep.calloutSide === 'right' ? ep.worldMaxX * 0.92 : ep.worldMinX * 0.92;
            ep.callout.setPos([ax, ep.worldCenter.y + worldDeltaY, 0]);
          }
        });
        extraLift = (explodedParts.length - 1) * 0.21 * ease;
      }
      stage.orbit({
        yaw: 0.45 + cl * 1.12,
        pitch: 0.42 + Math.sin(cl * Math.PI) * 0.12,
        radius: o.preset === 'exploded' ? 7.2 : 6.5,
        target: [0, modelHeight * 0.46 + extraLift, 0],
      });
      stage.render();
    }

    setProgress(0.68);
    return { setProgress: setProgress, update: setProgress, stage: stage };
  }

  function isDarkBodyTheme() {
    try {
      var cs = global.getComputedStyle(document.body);
      var probe = ((cs && cs.backgroundColor) || '') + ' ' + ((cs && cs.backgroundImage) || '');
      var matches = probe.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([0-9.]+))?\s*\)/g) || [];
      for (var i = 0; i < matches.length; i++) {
        var m = matches[i].match(/(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([0-9.]+))?/);
        if (!m) continue;
        var alpha = m[4] !== undefined ? Number(m[4]) : 1;
        if (alpha < 0.15) continue;
        var lum = (Number(m[1]) * 0.299 + Number(m[2]) * 0.587 + Number(m[3]) * 0.114) / 255;
        return lum <= 0.55;
      }
    } catch (_) {}
    return true;
  }

  var PALETTE_3D = ['#38BDF8', '#34D399', '#F59E0B', '#A78BFA', '#F43F5E', '#22D3EE'];

  // 5. ThreeViz.orbitalSystem — 3D Glowing Core Sphere + Tilted Torus Orbital Rings + Revolving 3D Satellites
  function orbitalSystem(target, opts) {
    var o = Object.assign(
      {
        title: 'Mô hình Quỹ đạo & Hạt nhân 3D',
        core: { label: 'Lõi Trung tâm', spec: 'Hạt nhân điều phối', color: '#F59E0B', radius: 0.68 },
        rings: [
          {
            label: 'Vành đai 1',
            radius: 1.55,
            tiltX: 0.38,
            tiltZ: -0.22,
            color: '#38BDF8',
            satellites: [
              { label: 'Vệ tinh A1', color: '#38BDF8', size: 0.22 },
              { label: 'Vệ tinh A2', color: '#22D3EE', size: 0.19 },
            ],
          },
          {
            label: 'Vành đai 2',
            radius: 2.35,
            tiltX: -0.44,
            tiltZ: 0.32,
            color: '#34D399',
            satellites: [
              { label: 'Vệ tinh B1', color: '#34D399', size: 0.24 },
              { label: 'Vệ tinh B2', color: '#A78BFA', size: 0.21 },
            ],
          },
        ],
      },
      opts || {},
    );
    var dark = o.dark !== undefined ? Boolean(o.dark) : isDarkBodyTheme();
    var stage = createStage(target, {
      mathCoords: false,
      background: dark ? '#0B1120' : '#F8FAFC',
      yaw: 0.62,
      pitch: 0.42,
      radius: 6.8,
      target: [0, 0, 0],
    });
    if (!stage) return { setProgress: function () {}, update: function () {} };
    var THREE = stage.THREE;

    var coreCfg = (opts && (opts.core || opts.center || opts.planet)) || o.core || {};
    var coreCol = coreCfg.color || '#F59E0B';
    var coreLabel = coreCfg.label || coreCfg.name || coreCfg.title || 'Trái Đất / Hạt nhân';
    var rawCoreR = num(coreCfg.radius || coreCfg.r, 0.68);
    var coreR = rawCoreR > 1.35 || rawCoreR < 0.25 ? 0.68 : rawCoreR;
    var coreMesh = new THREE.Mesh(
      new THREE.SphereGeometry(coreR, 36, 28),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(coreCol),
        emissive: new THREE.Color(coreCol),
        emissiveIntensity: dark ? 0.28 : 0.14,
        roughness: 0.28,
        metalness: 0.25,
      }),
    );
    stage.group.add(coreMesh);

    var haloMesh = new THREE.Mesh(
      new THREE.SphereGeometry(coreR * 1.24, 28, 20),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(coreCol),
        transparent: true,
        opacity: dark ? 0.16 : 0.10,
      }),
    );
    stage.group.add(haloMesh);

    if (coreLabel) {
      stage.addLabel([0, coreR + 0.34, 0], coreLabel, {
        color: dark ? '#FEF3C7' : '#0F172A',
        bg: dark ? 'rgba(15,23,42,0.88)' : 'rgba(255,255,255,0.94)',
        border: coreCol,
        fontSize: 12,
      });
    }

    var passedRings = opts && (opts.rings || opts.orbits || opts.shells);
    var rawRings = Array.isArray(passedRings) && passedRings.length
      ? passedRings.slice(0, 4)
      : Array.isArray(o.rings) && o.rings.length
        ? o.rings.slice(0, 4)
        : [];
    var satTrackers = [];

    rawRings.forEach(function (rDef, rIdx) {
      var rCol = rDef.color || PALETTE_3D[rIdx % PALETTE_3D.length];
      var rawRad = num(rDef.radius || rDef.r, 1.48 + rIdx * 0.68);
      // Auto-normalize if author passed pixel/km values (e.g. 150px or 550km) instead of 3D world units (1.2..3.1)
      var rad = rawRad > 3.2 || rawRad < 1.05 ? 1.48 + rIdx * 0.68 : rawRad;
      var rawTiltX = num(rDef.tiltX !== undefined ? rDef.tiltX : (rDef.tilt !== undefined ? rDef.tilt : rDef.inclination), (rIdx % 2 === 0 ? 1 : -1) * (0.36 + rIdx * 0.14));
      var tiltX = Math.abs(rawTiltX) > Math.PI ? (rawTiltX * Math.PI) / 180 : rawTiltX;
      var rawTiltZ = num(rDef.tiltZ, (rIdx % 2 === 0 ? -1 : 1) * 0.24);
      var tiltZ = Math.abs(rawTiltZ) > Math.PI ? (rawTiltZ * Math.PI) / 180 : rawTiltZ;

      var ringPivot = new THREE.Group();
      ringPivot.rotation.x = tiltX;
      ringPivot.rotation.z = tiltZ;
      stage.group.add(ringPivot);

      var torus = new THREE.Mesh(
        new THREE.TorusGeometry(rad, 0.028, 16, 84),
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(rCol),
          emissive: new THREE.Color(rCol),
          emissiveIntensity: dark ? 0.32 : 0.12,
          roughness: 0.4,
          transparent: true,
          opacity: 0.85,
        }),
      );
      torus.rotation.x = Math.PI / 2;
      ringPivot.add(torus);

      var rawSats = rDef.satellites || rDef.nodes || rDef.items;
      var countSats = typeof rDef.count === 'number' && rDef.count > 0 ? Math.min(4, Math.round(rDef.count)) : 0;
      var sats = Array.isArray(rawSats) && rawSats.length
        ? rawSats.slice(0, 4)
        : countSats > 1
          ? Array.from({ length: countSats }, function (_, k) {
              return { label: k === 0 ? (rDef.label || rDef.name || ('Quỹ đạo ' + (rIdx + 1))) : '', color: rCol, size: 0.21 };
            })
          : [{ label: rDef.label || rDef.name || ('Quỹ đạo ' + (rIdx + 1)), color: rCol, size: 0.22 }];

      sats.forEach(function (sDef, sIdx) {
        var sObj = typeof sDef === 'string' ? { label: sDef } : (sDef || {});
        var sCol = sObj.color || rCol;
        var rawSR = num(sObj.size || sObj.radius || sObj.r, 0.21);
        var sR = rawSR > 0.45 || rawSR < 0.1 ? 0.21 : rawSR;
        var satMesh = new THREE.Mesh(
          new THREE.SphereGeometry(sR, 24, 18),
          new THREE.MeshStandardMaterial({
            color: new THREE.Color(sCol),
            emissive: new THREE.Color(sCol),
            emissiveIntensity: dark ? 0.22 : 0.08,
            roughness: 0.32,
            metalness: 0.2,
          }),
        );
        ringPivot.add(satMesh);
        var basePhase = (sIdx / Math.max(1, sats.length)) * Math.PI * 2 + rIdx * 0.85;
        var satText = sObj.label || sObj.name || (sIdx === 0 ? (rDef.label || rDef.name || '') : '');
        var lblEntry = satText
          ? stage.addLabel([rad, 0, 0], satText, {
              color: dark ? '#F8FAFC' : '#0F172A',
              bg: dark ? 'rgba(15,23,42,0.84)' : 'rgba(255,255,255,0.94)',
              border: sCol,
              fontSize: 11,
              offsetY: -14,
            })
          : null;
        satTrackers.push({
          mesh: satMesh,
          pivot: ringPivot,
          rad: rad,
          basePhase: basePhase,
          speed: (rIdx % 2 === 0 ? 1 : -0.82) * (1.35 - rIdx * 0.2),
          lbl: lblEntry,
        });
      });
    });

    var container = resolveContainer(target);
    var hud = createHudBadge(container, dark);
    hud.left.textContent = o.title;
    hud.right.textContent = '3D ORBITAL SYSTEM';

    var worldPos = new THREE.Vector3();
    function setProgress(p) {
      var cl = Math.max(0, Math.min(1, Number(p) || 0));
      var pulse = 1 + Math.sin(cl * Math.PI * 4) * 0.06;
      haloMesh.scale.set(pulse, pulse, pulse);
      satTrackers.forEach(function (st) {
        var ang = st.basePhase + cl * Math.PI * 1.65 * st.speed;
        st.mesh.position.set(Math.cos(ang) * st.rad, 0, Math.sin(ang) * st.rad);
        st.pivot.updateMatrixWorld(true);
        if (st.lbl) {
          st.mesh.getWorldPosition(worldPos);
          st.lbl.pos.copy(worldPos);
        }
      });
      stage.orbit({ yaw: 0.48 + cl * 0.72, pitch: 0.36 + Math.sin(cl * Math.PI) * 0.12 });
      stage.render();
    }
    setProgress(0.75);
    return { setProgress: setProgress, update: setProgress, stage: stage };
  }

  // 6. ThreeViz.cylinderCutaway — 3D 265°-Sliced Concentric Cylindrical / Core Strata Cutaway
  function cylinderCutaway(target, opts) {
    var o = Object.assign(
      {
        title: 'Mặt cắt Đồng tâm 3D (Concentric Cutaway)',
        orientation: 'vertical', // 'vertical' | 'horizontal'
        shells: [
          { label: 'Lõi Trong cùng', spec: ' Mật độ & áp suất cực đại', color: '#F43F5E' },
          { label: 'Lớp Trung gian', spec: 'Truyền dẫn & cách nhiệt', color: '#F59E0B' },
          { label: 'Áo Bảo vệ Ngoài', spec: 'Chịu lực & chống ăn mòn', color: '#38BDF8' },
        ],
      },
      opts || {},
    );
    var dark = o.dark !== undefined ? Boolean(o.dark) : isDarkBodyTheme();
    var stage = createStage(target, {
      mathCoords: false,
      background: dark ? '#0B1120' : '#F8FAFC',
      yaw: 0.68,
      pitch: 0.44,
      radius: 7.25,
      target: [0, 0.06, 0],
    });
    if (!stage) return { setProgress: function () {}, update: function () {} };
    var THREE = stage.THREE;

    var rawShells = Array.isArray(o.shells) && o.shells.length
      ? o.shells.slice(0, 5)
      : Array.isArray(o.layers) && o.layers.length
        ? o.layers.slice(0, 5)
        : [];
    var n = Math.max(2, rawShells.length);
    var assembly = new THREE.Group();
    if (o.orientation === 'horizontal') {
      assembly.rotation.z = -Math.PI / 2;
    }
    stage.group.add(assembly);

    var shellEntries = [];
    for (var i = 0; i < n; i++) {
      var sDef = rawShells[i] || { label: 'Lớp ' + (i + 1) };
      var col = sDef.color || PALETTE_3D[i % PALETTE_3D.length];
      var rOuter = 0.48 + i * (1.35 / Math.max(1, n - 1));
      var cylH = 2.65 - i * (0.42 / Math.max(1, n - 1));
      var thetaLen = i === 0 ? Math.PI * 2 : Math.PI * (1.38 + (n - 1 - i) * 0.12);
      var thetaStart = 0.35;

      var sGroup = new THREE.Group();
      var geo = new THREE.CylinderGeometry(rOuter, rOuter, cylH, 42, 1, false, thetaStart, thetaLen);
      var mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(col),
        roughness: 0.42,
        metalness: 0.18,
        side: THREE.DoubleSide,
      });
      var mesh = new THREE.Mesh(geo, mat);
      sGroup.add(mesh);

      // Add crisp cutaway cross-section radial planes for sliced outer shells so they look solid!
      if (i > 0) {
        var rInner = 0.48 + (i - 1) * (1.35 / Math.max(1, n - 1));
        var wallW = Math.max(0.08, rOuter - rInner);
        var midR = (rOuter + rInner) * 0.5;
        var capMat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(col).offsetHSL(0, 0, 0.1),
          roughness: 0.55,
          side: THREE.DoubleSide,
        });
        [thetaStart, thetaStart + thetaLen].forEach(function (ang) {
          var cap = new THREE.Mesh(new THREE.PlaneGeometry(wallW, cylH), capMat);
          cap.position.set(Math.sin(ang) * midR, 0, Math.cos(ang) * midR);
          cap.rotation.y = ang + Math.PI / 2;
          sGroup.add(cap);
        });
      }
      sGroup.add(
        new THREE.LineSegments(
          new THREE.EdgesGeometry(geo, 28),
          new THREE.LineBasicMaterial({ color: dark ? 0xffffff : 0x0f172a, transparent: true, opacity: 0.25 }),
        ),
      );
      assembly.add(sGroup);

      var lblY = (i - (n - 1) * 0.5) * 0.68;
      var callout = stage.addArchCallout([rOuter * 0.92, lblY, 0.2], {
        index: '0' + (i + 1),
        title: sDef.label || sDef.title || ('Lớp ' + (i + 1)),
        spec: sDef.spec || sDef.detail || '',
        side: i % 2 === 0 ? 'right' : 'left',
        accent: col,
      });
      shellEntries.push({ g: sGroup, idx: i, rOuter: rOuter, lblY: lblY, callout: callout });
    }

    var container = resolveContainer(target);
    var hud = createHudBadge(container, dark);
    hud.left.textContent = o.title;
    hud.right.textContent = '3D CYLINDER CUTAWAY';

    function setProgress(p) {
      var cl = Math.max(0, Math.min(1, Number(p) || 0));
      var slideT = Math.min(1, Math.max(0, (cl - 0.08) / 0.58));
      var ease = 1 - Math.pow(1 - slideT, 3);
      shellEntries.forEach(function (se) {
        // Telescopic axial reveal: inner core rises slightly so every concentric layer gleams clearly!
        var lift = (n - 1 - se.idx) * 0.28 * ease;
        se.g.position.y = lift;
        var sideSign = se.idx % 2 === 0 ? 1 : -1;
        if (o.orientation === 'horizontal') {
          se.callout.setPos([-lift, se.rOuter * 0.75 * sideSign, 0.2]);
        } else {
          se.callout.setPos([se.rOuter * 0.88 * sideSign, se.lblY + lift * 0.5, 0.2]);
        }
      });
      stage.orbit({ yaw: -0.35 + cl * 0.68, pitch: 0.38 + ease * 0.08 });
      stage.render();
    }
    setProgress(0.82);
    return { setProgress: setProgress, update: setProgress, stage: stage };
  }

  // 7. ThreeViz.helixStructure — 3D Double Helix / Coupled Spiral Strands + Cross-Bridge Rungs
  function helixStructure(target, opts) {
    var o = Object.assign(
      {
        title: 'Cấu trúc Xoắn kép & Liên kết 3D',
        strandA: { label: 'Chuỗi A', color: '#38BDF8' },
        strandB: { label: 'Chuỗi B', color: '#34D399' },
        rungs: [
          { label: 'Liên kết 1', color: '#F59E0B' },
          { label: 'Liên kết 2', color: '#A78BFA' },
          { label: 'Liên kết 3', color: '#F43F5E' },
          { label: 'Liên kết 4', color: '#38BDF8' },
        ],
      },
      opts || {},
    );
    var dark = o.dark !== undefined ? Boolean(o.dark) : isDarkBodyTheme();
    var stage = createStage(target, {
      mathCoords: false,
      background: dark ? '#0B1120' : '#F8FAFC',
      yaw: 0.45,
      pitch: 0.26,
      radius: 6.5,
      target: [0, 0, 0],
    });
    if (!stage) return { setProgress: function () {}, update: function () {} };
    var THREE = stage.THREE;

    var helixGroup = new THREE.Group();
    stage.group.add(helixGroup);

    var turns = 1.65;
    var rad = 1.08;
    var hSpan = 3.4;
    var ptsA = [];
    var ptsB = [];
    var samples = 64;
    for (var s = 0; s <= samples; s++) {
      var u = s / samples;
      var ang = u * Math.PI * 2 * turns;
      var y = (u - 0.5) * hSpan;
      ptsA.push(new THREE.Vector3(Math.cos(ang) * rad, y, Math.sin(ang) * rad));
      ptsB.push(new THREE.Vector3(Math.cos(ang + Math.PI) * rad, y, Math.sin(ang + Math.PI) * rad));
    }

    var colA = (o.strandA && o.strandA.color) || '#38BDF8';
    var colB = (o.strandB && o.strandB.color) || '#34D399';
    var tubeA = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ptsA), 72, 0.075, 14, false),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(colA), roughness: 0.32, metalness: 0.2 }),
    );
    var tubeB = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ptsB), 72, 0.075, 14, false),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(colB), roughness: 0.32, metalness: 0.2 }),
    );
    helixGroup.add(tubeA);
    helixGroup.add(tubeB);

    var rungDefs = Array.isArray(o.rungs) && o.rungs.length ? o.rungs.slice(0, 6) : [];
    var rungCount = Math.max(8, rungDefs.length * 2);
    var rungMeshes = [];
    for (var r = 0; r < rungCount; r++) {
      var ru = (r + 0.5) / rungCount;
      var rang = ru * Math.PI * 2 * turns;
      var ry = (ru - 0.5) * hSpan;
      var p1 = new THREE.Vector3(Math.cos(rang) * rad, ry, Math.sin(rang) * rad);
      var p2 = new THREE.Vector3(Math.cos(rang + Math.PI) * rad, ry, Math.sin(rang + Math.PI) * rad);
      var rDef = rungDefs[r % Math.max(1, rungDefs.length)] || {};
      var rCol = rDef.color || PALETTE_3D[(r + 2) % PALETTE_3D.length];

      var rg = new THREE.Group();
      var bar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.036, rad * 2, 12),
        new THREE.MeshStandardMaterial({ color: new THREE.Color(rCol), roughness: 0.38 }),
      );
      bar.position.set(0, ry, 0);
      bar.rotation.z = Math.PI / 2;
      bar.rotation.y = -rang;
      rg.add(bar);

      [p1, p2].forEach(function (pt, bi) {
        var node = new THREE.Mesh(
          new THREE.SphereGeometry(0.13, 16, 12),
          new THREE.MeshStandardMaterial({ color: new THREE.Color(bi === 0 ? colA : colB), roughness: 0.25 }),
        );
        node.position.copy(pt);
        rg.add(node);
      });
      helixGroup.add(rg);
      rungMeshes.push({ g: rg, u: ru });

      if (r < rungDefs.length && rungDefs[r].label) {
        stage.addLabel([Math.cos(rang) * (rad + 0.42), ry, Math.sin(rang) * (rad + 0.42)], rungDefs[r].label, {
          color: dark ? '#F8FAFC' : '#0F172A',
          bg: dark ? 'rgba(15,23,42,0.86)' : 'rgba(255,255,255,0.95)',
          border: rCol,
          fontSize: 11,
        });
      }
    }

    if (o.strandA && o.strandA.label) {
      stage.addLabel([-rad - 0.5, hSpan * 0.44, 0], o.strandA.label, { border: colA, fontSize: 11.5 });
    }
    if (o.strandB && o.strandB.label) {
      stage.addLabel([rad + 0.5, hSpan * 0.44, 0], o.strandB.label, { border: colB, fontSize: 11.5 });
    }

    var container = resolveContainer(target);
    var hud = createHudBadge(container, dark);
    hud.left.textContent = o.title;
    hud.right.textContent = '3D HELIX STRUCTURE';

    function setProgress(p) {
      var cl = Math.max(0, Math.min(1, Number(p) || 0));
      helixGroup.rotation.y = cl * Math.PI * 1.35;
      rungMeshes.forEach(function (rm) {
        var vis = Math.min(1, Math.max(0, (cl - rm.u * 0.45) / 0.22));
        rm.g.scale.setScalar(0.25 + 0.75 * vis);
        rm.g.visible = vis > 0.02;
      });
      stage.orbit({ yaw: 0.35 + cl * 0.35, pitch: 0.24 + Math.sin(cl * Math.PI) * 0.08 });
      stage.render();
    }
    setProgress(0.85);
    return { setProgress: setProgress, update: setProgress, stage: stage };
  }

  // 8. ThreeViz.surfacePlot3D — 3D Topographic Heightfield / Optimization & Wave Surface z = f(x, y)
  function surfacePlot3D(target, opts) {
    var o = Object.assign(
      {
        title: 'Mặt phẳng Tối ưu & Địa hình 3D z = f(x, y)',
        mode: 'peak', // 'peak' | 'valley' | 'saddle' | 'wave'
        xLabel: 'Trục X',
        yLabel: 'Trục Y',
        zLabel: 'Giá trị Z',
        optimumLabel: 'Điểm Tối ưu Toàn cục',
      },
      opts || {},
    );
    var dark = o.dark !== undefined ? Boolean(o.dark) : isDarkBodyTheme();
    var stage = createStage(target, {
      mathCoords: false,
      background: dark ? '#0B1120' : '#F8FAFC',
      yaw: 0.74,
      pitch: 0.52,
      radius: 6.8,
      target: [0, 0.25, 0],
    });
    if (!stage) return { setProgress: function () {}, update: function () {} };
    var THREE = stage.THREE;

    var surfaceMode = String(o.fn || o.mode || 'peak').toLowerCase();
    function evalSurface(nx, nz) {
      // nx, nz in [-1, 1]
      if (surfaceMode === 'valley') {
        return 1.35 * (nx * nx + nz * nz) * 0.65 - 0.55 + 0.14 * Math.cos(nx * 5) * Math.cos(nz * 5);
      }
      if (surfaceMode === 'saddle') {
        return (nx * nx - nz * nz) * 0.85 + 0.15;
      }
      if (surfaceMode === 'wave') {
        var d = Math.sqrt(nx * nx + nz * nz) * 5.2;
        return Math.cos(d) * Math.exp(-d * 0.24) * 1.15 + 0.15;
      }
      // Default 'peak': two Gaussian hills (global peak + local peak)
      var g1 = 1.45 * Math.exp(-((nx - 0.18) * (nx - 0.18) + (nz - 0.12) * (nz - 0.12)) / 0.28);
      var g2 = 0.78 * Math.exp(-((nx + 0.52) * (nx + 0.52) + (nz + 0.42) * (nz + 0.42)) / 0.22);
      return g1 + g2 - 0.35;
    }

    var span = 3.8;
    var segs = 40;
    var geo = new THREE.PlaneGeometry(span, span, segs, segs);
    geo.rotateX(-Math.PI / 2);
    var posAttr = geo.attributes.position;
    var colors = new Float32Array(posAttr.count * 3);
    var cLow = new THREE.Color('#0284C7');
    var cMid = new THREE.Color('#34D399');
    var cHigh = new THREE.Color('#F59E0B');
    var tmpC = new THREE.Color();

    for (var vi = 0; vi < posAttr.count; vi++) {
      var vx = posAttr.getX(vi);
      var vz = posAttr.getZ(vi);
      var nx = vx / (span * 0.5);
      var nz = vz / (span * 0.5);
      var vy = evalSurface(nx, nz);
      posAttr.setY(vi, vy);
      var normH = Math.max(0, Math.min(1, (vy + 0.55) / 1.85));
      if (normH < 0.5) tmpC.copy(cLow).lerp(cMid, normH * 2);
      else tmpC.copy(cMid).lerp(cHigh, (normH - 0.5) * 2);
      colors[vi * 3] = tmpC.r;
      colors[vi * 3 + 1] = tmpC.g;
      colors[vi * 3 + 2] = tmpC.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    var surfMesh = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.48,
        metalness: 0.1,
        side: THREE.DoubleSide,
      }),
    );
    stage.group.add(surfMesh);

    var wireMesh = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({
        color: dark ? 0xffffff : 0x0f172a,
        wireframe: true,
        transparent: true,
        opacity: 0.13,
      }),
    );
    stage.group.add(wireMesh);

    stage.addGrid({ size: 4.2, divisions: 10, z: -0.58, opacity: 0.35 });

    // Animated explorer / gradient trajectory sphere gliding toward optimum
    var markerSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 20, 16),
      new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xf43f5e, emissiveIntensity: 0.45, roughness: 0.2 }),
    );
    stage.group.add(markerSphere);

    var endNx = surfaceMode === 'valley' ? 0 : surfaceMode === 'saddle' ? 0 : 0.18;
    var endNz = surfaceMode === 'valley' ? 0 : surfaceMode === 'saddle' ? 0 : 0.12;
    var lblColor = dark ? '#F8FAFC' : '#0F172A';
    var lblBg = dark ? 'rgba(15,23,42,0.88)' : 'rgba(255,255,255,0.94)';
    var optLbl = stage.addLabel([endNx * 1.9, evalSurface(endNx, endNz) + 0.34, endNz * 1.9], o.optimumLabel, {
      color: lblColor,
      bg: lblBg,
      border: '#F43F5E',
      fontSize: 11.5,
    });
    stage.addLabel([2.05, -0.52, 0], o.xLabel, { color: lblColor, bg: lblBg, border: '#38BDF8', fontSize: 10.5 });
    stage.addLabel([0, -0.52, 2.05], o.yLabel, { color: lblColor, bg: lblBg, border: '#34D399', fontSize: 10.5 });

    var container = resolveContainer(target);
    var hud = createHudBadge(container, dark);
    hud.left.textContent = o.title;
    hud.right.textContent = '3D SURFACE TOPOGRAPHY';

    function setProgress(p) {
      var cl = Math.max(0, Math.min(1, Number(p) || 0));
      var tMove = Math.min(1, Math.max(0, (cl - 0.08) / 0.68));
      var ease = 1 - Math.pow(1 - tMove, 3);
      var curNx = -0.78 + (endNx - -0.78) * ease + Math.sin(ease * Math.PI) * 0.18;
      var curNz = -0.68 + (endNz - -0.68) * ease - Math.sin(ease * Math.PI) * 0.14;
      var curY = evalSurface(curNx, curNz) + 0.13;
      markerSphere.position.set(curNx * (span * 0.5), curY, curNz * (span * 0.5));
      optLbl.pos.set(markerSphere.position.x, curY + 0.28, markerSphere.position.z);
      stage.orbit({ yaw: 0.55 + cl * 0.62, pitch: 0.46 + Math.sin(cl * Math.PI) * 0.08 });
      stage.render();
    }
    setProgress(0.84);
    return { setProgress: setProgress, update: setProgress, stage: stage };
  }

  // 9. ThreeViz.customAssembly — Declarative Multi-Primitive 3D Mechanism & Scientific Apparatus Builder
  function customAssembly(target, opts) {
    var o = Object.assign(
      {
        title: 'Mô hình Lắp ráp Không gian 3D',
        showGrid: true,
        parts: [
          { id: 'base', shape: 'cylinder', pos: [0, -0.8, 0], size: [1.3, 1.5, 0.35], color: '#334155', label: 'Đế Chịu lực' },
          { id: 'shaft', shape: 'cylinder', pos: [0, 0.25, 0], size: [0.22, 0.22, 1.8], color: '#94A3B8' },
          { id: 'rotor', shape: 'torus', pos: [0, 0.45, 0], rot: [1.57, 0, 0], size: [0.95, 0.16], color: '#38BDF8', anim: 'spin', label: 'Vành Quay Chính' },
          { id: 'head', shape: 'cone', pos: [0, 1.35, 0], size: [0.55, 0.85], color: '#F59E0B', anim: 'piston', label: 'Đầu Định hướng' },
        ],
        links: [],
      },
      opts || {},
    );
    var dark = o.dark !== undefined ? Boolean(o.dark) : isDarkBodyTheme();
    var stage = createStage(target, {
      mathCoords: false,
      background: dark ? '#0B1120' : '#F8FAFC',
      yaw: 0.65,
      pitch: 0.44,
      radius: 6.6,
      target: [0, 0.2, 0],
    });
    if (!stage) return { setProgress: function () {}, update: function () {} };
    var THREE = stage.THREE;
    if (o.showGrid !== false) {
      stage.addGrid({ size: 5.2, divisions: 10, z: -1.05, opacity: 0.32 });
    }

    var partMap = {};
    var animEntries = [];
    var DEFAULT_ASSEMBLY_PARTS = [
      { id: 'base', shape: 'cylinder', pos: [0, -0.75, 0], size: [1.1, 0.35], color: '#334155', label: 'Nền tảng' },
      { id: 'shaft', shape: 'cylinder', pos: [0, 0.2, 0], size: [0.18, 1.7], color: '#94A3B8' },
      { id: 'rotor', shape: 'torus', pos: [0, 0.35, 0], rot: [1.57, 0, 0], size: [0.88, 0.14], color: '#38BDF8', anim: 'spin', label: 'Vành Điều phối' },
      { id: 'head', shape: 'cone', pos: [0, 1.25, 0], size: [0.5, 0.8], color: '#F59E0B', anim: 'piston', label: 'Đầu Tác động' },
    ];
    var parts = Array.isArray(o.parts) && o.parts.length > 0 ? o.parts.slice(0, 14) : DEFAULT_ASSEMBLY_PARTS;

    // Pre-scan part centers & radii so any outer housing/casing/shell automatically renders as an open X-Ray cutaway!
    function inferCylinderDims(sz) {
      if (sz.length === 2) {
        var r2 = num(sz[0], 0.5);
        return { rTop: r2, rBot: r2, h: num(sz[1], 1.2) };
      }
      var a = num(sz[0], 0.5);
      var b = num(sz[1], a);
      var c = num(sz[2], 1.1);
      // Detect [radius, height, radius] convention (e.g. [0.8, 2.2, 0.8] or [0.15, 2.4, 0.15]) vs [rTop, rBot, height]
      if (Math.abs(a - c) < 0.02 && b > a * 1.25) {
        return { rTop: a, rBot: c, h: b };
      }
      return { rTop: a, rBot: b, h: c };
    }

    var housingNameRe = /housing|casing|shell|outer|jacket|shroud|stator|enclosure|vỏ|buồng|ống bao|áo ngoài|thân vỏ/i;

    parts.forEach(function (pt, idx) {
      var col = pt.color || PALETTE_3D[idx % PALETTE_3D.length];
      var sz = Array.isArray(pt.size) ? pt.size : [0.8, 0.8, 0.8];
      var sh = String(pt.shape || 'sphere').toLowerCase();
      var pos = Array.isArray(pt.pos) ? pt.pos : [0, 0, 0];
      var rot = Array.isArray(pt.rot) ? pt.rot : [0, 0, 0];
      var px = num(pos[0], 0), py = num(pos[1], 0), pz = num(pos[2], 0);
      var idAndLabel = String(pt.id || '') + ' ' + String(pt.label || '');
      var isCutawayShell = Boolean(pt.cutaway) || housingNameRe.test(idAndLabel);

      var geo;
      var approxR = 0.5;
      if (sh === 'cylinder') {
        var cd = inferCylinderDims(sz);
        approxR = Math.max(cd.rTop, cd.rBot);
        // Also auto-detect outer shell if this cylinder wraps >= 2 smaller internal parts near the same axis
        if (!isCutawayShell && parts.length >= 3 && approxR >= 0.65) {
          var enclosedCount = 0;
          parts.forEach(function (other, oIdx) {
            if (oIdx === idx) return;
            var osz = Array.isArray(other.size) ? other.size : [0.4, 0.4, 0.4];
            var orad = num(osz[0], 0.4);
            var opos = Array.isArray(other.pos) ? other.pos : [0, 0, 0];
            var dist = Math.hypot(num(opos[0], 0) - px, num(opos[1], 0) - py, num(opos[2], 0) - pz);
            if (orad < approxR * 0.82 && dist <= cd.h * 0.65) enclosedCount++;
          });
          if (enclosedCount >= 2) isCutawayShell = true;
        }
        if (isCutawayShell && pt.opacity === undefined) {
          geo = new THREE.CylinderGeometry(cd.rTop, cd.rBot, cd.h, 36, 1, true, 0.42, Math.PI * 1.32);
        } else {
          geo = new THREE.CylinderGeometry(cd.rTop, cd.rBot, cd.h, 32);
        }
      } else if (sh === 'cone') {
        approxR = num(sz[0], 0.55);
        geo = new THREE.ConeGeometry(approxR, num(sz[1], 1.0), 32);
      } else if (sh === 'torus' || sh === 'ring') {
        approxR = num(sz[0], 0.85);
        geo = new THREE.TorusGeometry(approxR, num(sz[1], 0.14), 18, 56);
      } else if (sh === 'box' || sh === 'cube') {
        approxR = Math.max(num(sz[0], 0.9), num(sz[2], 0.9)) * 0.5;
        geo = new THREE.BoxGeometry(num(sz[0], 0.9), num(sz[1], 0.9), num(sz[2], 0.9));
      } else {
        approxR = num(sz[0], 0.52);
        geo = new THREE.SphereGeometry(approxR, 32, 24);
      }

      var useTrans = pt.opacity !== undefined || isCutawayShell;
      var effOpacity = pt.opacity !== undefined ? num(pt.opacity, 1) : (isCutawayShell ? 0.24 : 1);
      var mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(col),
        roughness: pt.metal ? 0.25 : (isCutawayShell ? 0.32 : 0.42),
        metalness: pt.metal ? 0.65 : 0.18,
        wireframe: Boolean(pt.wire),
        transparent: useTrans,
        opacity: effOpacity,
        depthWrite: !useTrans || effOpacity > 0.85,
        side: isCutawayShell ? THREE.DoubleSide : THREE.FrontSide,
      });
      var mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(px, py, pz);
      mesh.rotation.set(num(rot[0], 0), num(rot[1], 0), num(rot[2], 0));
      if (isCutawayShell) mesh.renderOrder = 4;
      stage.group.add(mesh);

      var pid = pt.id || ('p' + idx);
      partMap[pid] = mesh;

      if (pt.label) {
        var side = idx % 2 === 0 ? 'left' : 'right';
        var anchorY = py + (isCutawayShell ? approxR * 0.72 : Math.min(0.45, approxR * 0.55));
        var anchorZ = pz + (side === 'right' ? 0.16 : -0.16);
        stage.addArchCallout([px, anchorY, anchorZ], {
          index: String(idx + 1).padStart(2, '0'),
          title: String(pt.label),
          spec: pt.spec ? String(pt.spec) : '',
          side: side,
          accent: col,
        });
      }
      animEntries.push({
        mesh: mesh,
        basePos: mesh.position.clone(),
        baseRot: mesh.rotation.clone(),
        anim: String(pt.anim || '').toLowerCase(),
        idx: idx,
        isCutawayShell: isCutawayShell,
      });
    });

    var links = Array.isArray(o.links) ? o.links.slice(0, 12) : [];
    links.forEach(function (lk) {
      var a = partMap[lk.from];
      var b = partMap[lk.to];
      if (!a || !b) return;
      var curve = new THREE.LineCurve3(a.position.clone(), b.position.clone());
      var tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 8, 0.04, 10, false),
        new THREE.MeshStandardMaterial({ color: new THREE.Color(lk.color || '#64748B'), roughness: 0.4 }),
      );
      stage.group.add(tube);
    });

    var container = resolveContainer(target);
    var hud = createHudBadge(container, dark);
    hud.left.textContent = o.title;
    hud.right.textContent = '3D SPATIAL ASSEMBLY';

    function setProgress(p) {
      var cl = Math.max(0, Math.min(1, Number(p) || 0));
      animEntries.forEach(function (ae) {
        var reveal = Math.min(1, Math.max(0, (cl - ae.idx * 0.04) / 0.22));
        ae.mesh.scale.setScalar(0.2 + 0.8 * reveal);
        if (ae.anim === 'spin') {
          // Rotate smoothly around the torus/wheel's own symmetry axis
          if (Math.abs(ae.baseRot.y) > 1.0) {
            ae.mesh.rotation.x = ae.baseRot.x + cl * Math.PI * 3.2;
          } else {
            ae.mesh.rotation.z = ae.baseRot.z + cl * Math.PI * 3.2;
          }
        } else if (ae.anim === 'piston') {
          ae.mesh.position.y = ae.basePos.y + Math.sin(cl * Math.PI * 4) * 0.24;
        } else if (ae.anim === 'pulse') {
          ae.mesh.scale.multiplyScalar(1 + Math.sin(cl * Math.PI * 5) * 0.1);
        } else if (ae.anim === 'float') {
          ae.mesh.position.y = ae.basePos.y + Math.sin(cl * Math.PI * 2 + ae.idx) * 0.14;
        }
      });
      stage.orbit({ yaw: 0.48 + cl * 0.56, pitch: 0.36 + Math.sin(cl * Math.PI) * 0.07, radius: 5.4 });
      stage.render();
    }
    setProgress(0.8);
    return { setProgress: setProgress, update: setProgress, stage: stage };
  }

  global.ThreeViz = {
    createStage: createStage,
    toVec3: toThreeVec,
    whiteMassingStage: whiteMassingStage,
    explodedArch: explodedArch,
    sectionCut: sectionCut,
    loadModel: loadModel,
    orbitalSystem: orbitalSystem,
    cylinderCutaway: cylinderCutaway,
    helixStructure: helixStructure,
    surfacePlot3D: surfacePlot3D,
    customAssembly: customAssembly,
  };
})(window);
