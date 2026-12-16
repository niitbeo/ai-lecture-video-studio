(() => {
  var __defProp = Object.defineProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };

  // three-global:three
  var three_exports = {};
  __export(three_exports, {
    ACESFilmicToneMapping: () => ACESFilmicToneMapping,
    AdditiveBlending: () => AdditiveBlending,
    Box3: () => Box3,
    BoxGeometry: () => BoxGeometry,
    BufferGeometry: () => BufferGeometry,
    CanvasTexture: () => CanvasTexture,
    Color: () => Color,
    DirectionalLight: () => DirectionalLight,
    DoubleSide: () => DoubleSide,
    EdgesGeometry: () => EdgesGeometry,
    Group: () => Group,
    HemisphereLight: () => HemisphereLight,
    LineBasicMaterial: () => LineBasicMaterial,
    LineLoop: () => LineLoop,
    LineSegments: () => LineSegments,
    LinearFilter: () => LinearFilter,
    LinearMipmapLinearFilter: () => LinearMipmapLinearFilter,
    Mesh: () => Mesh,
    MeshBasicMaterial: () => MeshBasicMaterial,
    MeshStandardMaterial: () => MeshStandardMaterial,
    Object3D: () => Object3D,
    OrthographicCamera: () => OrthographicCamera,
    PerspectiveCamera: () => PerspectiveCamera,
    PlaneGeometry: () => PlaneGeometry,
    QuadraticBezierCurve3: () => QuadraticBezierCurve3,
    RingGeometry: () => RingGeometry,
    Scene: () => Scene,
    SphereGeometry: () => SphereGeometry,
    Spherical: () => Spherical,
    Sprite: () => Sprite,
    SpriteMaterial: () => SpriteMaterial,
    TubeGeometry: () => TubeGeometry,
    Vector3: () => Vector3,
    WebGLRenderer: () => WebGLRenderer,
    default: () => three_default
  });
  var T = (typeof window !== "undefined" ? window : globalThis).THREE;
  var three_default = T;
  var Scene = T.Scene;
  var Group = T.Group;
  var Object3D = T.Object3D;
  var Mesh = T.Mesh;
  var Sprite = T.Sprite;
  var LineSegments = T.LineSegments;
  var LineLoop = T.LineLoop;
  var Box3 = T.Box3;
  var Spherical = T.Spherical;
  var Vector3 = T.Vector3;
  var Color = T.Color;
  var QuadraticBezierCurve3 = T.QuadraticBezierCurve3;
  var BufferGeometry = T.BufferGeometry;
  var BoxGeometry = T.BoxGeometry;
  var PlaneGeometry = T.PlaneGeometry;
  var SphereGeometry = T.SphereGeometry;
  var TubeGeometry = T.TubeGeometry;
  var RingGeometry = T.RingGeometry;
  var EdgesGeometry = T.EdgesGeometry;
  var CanvasTexture = T.CanvasTexture;
  var MeshStandardMaterial = T.MeshStandardMaterial;
  var MeshBasicMaterial = T.MeshBasicMaterial;
  var LineBasicMaterial = T.LineBasicMaterial;
  var SpriteMaterial = T.SpriteMaterial;
  var DirectionalLight = T.DirectionalLight;
  var HemisphereLight = T.HemisphereLight;
  var OrthographicCamera = T.OrthographicCamera;
  var PerspectiveCamera = T.PerspectiveCamera;
  var WebGLRenderer = T.WebGLRenderer;
  var DoubleSide = T.DoubleSide;
  var ACESFilmicToneMapping = T.ACESFilmicToneMapping;
  var LinearFilter = T.LinearFilter;
  var LinearMipmapLinearFilter = T.LinearMipmapLinearFilter;
  var AdditiveBlending = T.AdditiveBlending;

  // Users/nguyenletruong/.gemini/antigravity/brain/3de09570-ef25-4cd5-8e81-e093440a03f2/scratch/cyber3d_entry.ts
  var ACCENT_HEX = {
    cobalt: 2450411,
    blue: 3900150,
    teal: 889992,
    emerald: 1096065,
    green: 1096065,
    cyan: 440020,
    violet: 8141549,
    purple: 9133302,
    orange: 15357964,
    amber: 14251782,
    gold: 15381256,
    rose: 14753096,
    ember: 15680580,
    red: 15680580,
    slate: 6583435
  };
  function num(v, fallback) {
    const n = typeof v === "number" ? v : Number(v);
    return Number.isFinite(n) ? n : fallback;
  }
  function resolveAccentHex(accent) {
    if (!accent) return ACCENT_HEX.cobalt;
    const k = String(accent).trim().toLowerCase();
    if (k in ACCENT_HEX) return ACCENT_HEX[k];
    const m = k.match(/^#?([0-9a-f]{6})$/i);
    if (m) return parseInt(m[1], 16);
    return ACCENT_HEX.cobalt;
  }
  function hexToCss(hex) {
    return `#${hex.toString(16).padStart(6, "0")}`;
  }
  function rgbaFromHex(hex, alpha) {
    const r = hex >> 16 & 255;
    const g = hex >> 8 & 255;
    const b = hex & 255;
    return `rgba(${r},${g},${b},${alpha})`;
  }
  function resolveContainer(target) {
    if (!target) return null;
    if (typeof target === "string") return document.querySelector(target);
    return target;
  }
  function detectDarkFromDom() {
    try {
      for (const el of [document.body, document.documentElement]) {
        if (!el) continue;
        const bg = window.getComputedStyle(el).backgroundColor || "";
        const m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/);
        if (m) {
          const a = m[4] !== void 0 ? Number(m[4]) : 1;
          if (a < 0.05) continue;
          const lum = 0.299 * Number(m[1]) + 0.587 * Number(m[2]) + 0.114 * Number(m[3]);
          return lum < 135;
        }
      }
    } catch {
    }
    return false;
  }
  function readExactDomBgHex(fallbackDark) {
    try {
      const bg = typeof document !== "undefined" ? window.getComputedStyle(document.body).backgroundColor || "" : "";
      const m = bg.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/);
      if (m && (m[4] === void 0 || Number(m[4]) >= 0.5)) {
        return (Number(m[1]) & 255) << 16 | (Number(m[2]) & 255) << 8 | Number(m[3]) & 255;
      }
    } catch {
    }
    return fallbackDark ? 725538 : 16317180;
  }
  var cachedGlowTex = null;
  function getGlowTexture() {
    if (cachedGlowTex) return cachedGlowTex;
    if (typeof document === "undefined") return null;
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext("2d");
    if (!ctx) return null;
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    g.addColorStop(0, "rgba(255,255,255,0.95)");
    g.addColorStop(0.28, "rgba(255,255,255,0.52)");
    g.addColorStop(0.6, "rgba(255,255,255,0.14)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    cachedGlowTex = new CanvasTexture(c);
    cachedGlowTex.needsUpdate = true;
    return cachedGlowTex;
  }
  var cachedShadowTex = null;
  function getSoftShadowTexture() {
    if (cachedShadowTex) return cachedShadowTex;
    if (typeof document === "undefined") return null;
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext("2d");
    if (!ctx) return null;
    const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
    g.addColorStop(0, "rgba(15,23,42,0.28)");
    g.addColorStop(0.55, "rgba(15,23,42,0.12)");
    g.addColorStop(1, "rgba(15,23,42,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    cachedShadowTex = new CanvasTexture(c);
    cachedShadowTex.needsUpdate = true;
    return cachedShadowTex;
  }
  function roundRectPath(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }
  function drawTechIcon(ctx, icon, cx, cy, r, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = Math.max(3, r * 0.14);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const k = (icon || "server").toLowerCase();
    if (k === "client" || k === "laptop" || k === "browser") {
      roundRectPath(ctx, cx - r * 0.85, cy - r * 0.62, r * 1.7, r * 1.08, r * 0.14);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - r * 1.05, cy + r * 0.62);
      ctx.lineTo(cx + r * 1.05, cy + r * 0.62);
      ctx.stroke();
      if (k === "browser") {
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.82, cy - r * 0.25);
        ctx.lineTo(cx + r * 0.82, cy - r * 0.25);
        ctx.stroke();
      }
    } else if (k === "router" || k === "nat" || k === "gateway") {
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.8, 0, Math.PI * 2);
      ctx.stroke();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, -1], [0, 1]]) {
        ctx.beginPath();
        ctx.moveTo(cx + dx * r * 0.16, cy + dy * r * 0.16);
        ctx.lineTo(cx + dx * r * 0.56, cy + dy * r * 0.56);
        ctx.stroke();
      }
    } else if (k === "firewall" || k === "shield" || k === "lock" || k === "auth") {
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.86);
      ctx.lineTo(cx + r * 0.72, cy - r * 0.52);
      ctx.lineTo(cx + r * 0.66, cy + r * 0.18);
      ctx.quadraticCurveTo(cx + r * 0.45, cy + r * 0.72, cx, cy + r * 0.92);
      ctx.quadraticCurveTo(cx - r * 0.45, cy + r * 0.72, cx - r * 0.66, cy + r * 0.18);
      ctx.lineTo(cx - r * 0.72, cy - r * 0.52);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.28, cy + r * 0.02);
      ctx.lineTo(cx - r * 0.04, cy + r * 0.26);
      ctx.lineTo(cx + r * 0.34, cy - r * 0.22);
      ctx.stroke();
    } else if (k === "database" || k === "db" || k === "storage") {
      ctx.beginPath();
      ctx.ellipse(cx, cy - r * 0.52, r * 0.74, r * 0.26, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.74, cy - r * 0.52);
      ctx.lineTo(cx - r * 0.74, cy + r * 0.52);
      ctx.ellipse(cx, cy + r * 0.52, r * 0.74, r * 0.26, 0, Math.PI, 0, true);
      ctx.lineTo(cx + r * 0.74, cy - r * 0.52);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 0.74, r * 0.24, 0, 0, Math.PI);
      ctx.stroke();
    } else if (k === "brain" || k === "ai" || k === "agent" || k === "orchestrator") {
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.34, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3;
        const x1 = cx + Math.cos(a) * r * 0.36;
        const y1 = cy + Math.sin(a) * r * 0.36;
        const x2 = cx + Math.cos(a) * r * 0.78;
        const y2 = cy + Math.sin(a) * r * 0.78;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x2, y2, r * 0.12, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (k === "cpu" || k === "worker" || k === "chip") {
      roundRectPath(ctx, cx - r * 0.54, cy - r * 0.54, r * 1.08, r * 1.08, r * 0.14);
      ctx.stroke();
      roundRectPath(ctx, cx - r * 0.24, cy - r * 0.24, r * 0.48, r * 0.48, r * 0.06);
      ctx.fill();
      for (const off of [-0.28, 0, 0.28]) {
        ctx.beginPath();
        ctx.moveTo(cx + off * r, cy - r * 0.54);
        ctx.lineTo(cx + off * r, cy - r * 0.86);
        ctx.moveTo(cx + off * r, cy + r * 0.54);
        ctx.lineTo(cx + off * r, cy + r * 0.86);
        ctx.moveTo(cx - r * 0.54, cy + off * r);
        ctx.lineTo(cx - r * 0.86, cy + off * r);
        ctx.moveTo(cx + r * 0.54, cy + off * r);
        ctx.lineTo(cx + r * 0.86, cy + off * r);
        ctx.stroke();
      }
    } else if (k === "merge" || k === "hub" || k === "loadbalancer") {
      for (const dy of [-0.55, 0, 0.55]) {
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.82, cy + dy * r);
        ctx.quadraticCurveTo(cx - r * 0.1, cy + dy * r, cx + r * 0.28, cy);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.28, cy);
      ctx.lineTo(cx + r * 0.82, cy);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + r * 0.72, cy, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
    } else if (k === "cloud") {
      ctx.beginPath();
      ctx.arc(cx - r * 0.34, cy + r * 0.12, r * 0.42, Math.PI * 0.5, Math.PI * 1.55);
      ctx.arc(cx + r * 0.02, cy - r * 0.16, r * 0.48, Math.PI * 1.05, Math.PI * 1.95);
      ctx.arc(cx + r * 0.44, cy + r * 0.12, r * 0.36, Math.PI * 1.5, Math.PI * 0.5);
      ctx.closePath();
      ctx.stroke();
    } else if (k === "api" || k === "code") {
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.38, cy - r * 0.46);
      ctx.lineTo(cx - r * 0.82, cy);
      ctx.lineTo(cx - r * 0.38, cy + r * 0.46);
      ctx.moveTo(cx + r * 0.38, cy - r * 0.46);
      ctx.lineTo(cx + r * 0.82, cy);
      ctx.lineTo(cx + r * 0.38, cy + r * 0.46);
      ctx.moveTo(cx + r * 0.14, cy - r * 0.56);
      ctx.lineTo(cx - r * 0.14, cy + r * 0.56);
      ctx.stroke();
    } else if (k === "cache" || k === "memory" || k === "queue") {
      for (const dy of [-0.48, 0, 0.48]) {
        roundRectPath(ctx, cx - r * 0.78, cy + dy * r - r * 0.18, r * 1.56, r * 0.36, r * 0.1);
        ctx.stroke();
      }
    } else {
      for (const dy of [-0.46, 0, 0.46]) {
        roundRectPath(ctx, cx - r * 0.78, cy + dy * r - r * 0.18, r * 1.56, r * 0.36, r * 0.09);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx + r * 0.48, cy + dy * r, r * 0.08, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
  function createMicroDotFloor(y, radius, isDark) {
    const group = new Group();
    group.name = "cyber_floor";
    const canvas = typeof document !== "undefined" ? document.createElement("canvas") : null;
    if (canvas) {
      canvas.width = 512;
      canvas.height = 512;
    }
    const ctx = canvas ? canvas.getContext("2d") : null;
    const tex = canvas ? new CanvasTexture(canvas) : null;
    if (tex) {
      tex.anisotropy = 4;
      tex.minFilter = LinearMipmapLinearFilter;
      tex.generateMipmaps = true;
    }
    const draw = (dark) => {
      if (!ctx || !canvas || !tex) return;
      const W = canvas.width;
      const cx = W / 2;
      const rMax = W * 0.47;
      ctx.clearRect(0, 0, W, W);
      const pool = ctx.createRadialGradient(cx, cx, rMax * 0.05, cx, cx, rMax);
      if (dark) {
        pool.addColorStop(0, "rgba(56, 189, 248, 0.08)");
        pool.addColorStop(0.55, "rgba(37, 99, 235, 0.04)");
        pool.addColorStop(1, "rgba(15, 23, 42, 0)");
      } else {
        pool.addColorStop(0, "rgba(37, 99, 235, 0.035)");
        pool.addColorStop(0.65, "rgba(15, 23, 42, 0.015)");
        pool.addColorStop(1, "rgba(15, 23, 42, 0)");
      }
      ctx.fillStyle = pool;
      ctx.beginPath();
      ctx.arc(cx, cx, rMax, 0, Math.PI * 2);
      ctx.fill();
      const step = 22;
      for (let x = step; x < W; x += step) {
        for (let z = step; z < W; z += step) {
          const dist = Math.hypot(x - cx, z - cx) / rMax;
          if (dist > 0.94) continue;
          const fade = Math.max(0, 1 - Math.pow(dist / 0.94, 2.2));
          ctx.fillStyle = dark ? `rgba(148, 163, 184, ${(0.32 * fade).toFixed(3)})` : `rgba(100, 116, 139, ${(0.28 * fade).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(x, z, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      tex.needsUpdate = true;
    };
    draw(isDark);
    if (tex) {
      const plane = new Mesh(
        new PlaneGeometry(radius * 2.25, radius * 2.25),
        new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
      );
      plane.rotation.x = -Math.PI / 2;
      plane.position.y = y;
      group.add(plane);
    }
    return { group, setDark: draw };
  }
  function createPrimitives(getIsDark, onThemeChange) {
    function glassTile(opts) {
      const w = Math.max(0.9, num(opts.w, 1.65));
      const d = Math.max(0.72, num(opts.d, 1.28));
      const h = Math.max(0.08, num(opts.h, 0.14));
      let curAccent = opts.accent ?? "cobalt";
      let curSub = opts.sublabel ?? "";
      let curBadge = opts.badge ?? "";
      let curActive = false;
      let curDim = false;
      let baseY = 0;
      let hasBaseY = false;
      const group = new Group();
      group.name = opts.label || "glassTile";
      group.userData.partLabel = opts.label;
      const shadowTex = getSoftShadowTexture();
      const shadowMat = new MeshBasicMaterial({
        map: shadowTex ?? void 0,
        transparent: true,
        opacity: getIsDark() ? 0.45 : 0.34,
        depthWrite: false
      });
      const shadowPlane = new Mesh(new PlaneGeometry(w * 1.32, d * 1.32), shadowMat);
      shadowPlane.rotation.x = -Math.PI / 2;
      shadowPlane.position.y = -0.18;
      group.add(shadowPlane);
      const slabMat = new MeshStandardMaterial({
        color: getIsDark() ? 1581621 : 16317180,
        roughness: 0.25,
        metalness: 0.12,
        transparent: true,
        opacity: getIsDark() ? 0.92 : 0.96
      });
      const slab = new Mesh(new BoxGeometry(w, h, d), slabMat);
      slab.position.y = h * 0.5;
      group.add(slab);
      const accHexInit = resolveAccentHex(curAccent);
      const rimMat = new MeshStandardMaterial({
        color: accHexInit,
        emissive: accHexInit,
        emissiveIntensity: 0.45,
        roughness: 0.25,
        metalness: 0.2
      });
      const rimEdges = new LineSegments(
        new EdgesGeometry(new BoxGeometry(w + 0.014, h + 8e-3, d + 0.014)),
        new LineBasicMaterial({ color: accHexInit, transparent: true, opacity: 0.72 })
      );
      rimEdges.position.y = h * 0.5;
      group.add(rimEdges);
      const bottomTrim = new Mesh(new BoxGeometry(w * 0.92, 0.022, d * 0.92), rimMat);
      bottomTrim.position.y = 5e-3;
      group.add(bottomTrim);
      const canvas = typeof document !== "undefined" ? document.createElement("canvas") : null;
      if (canvas) {
        canvas.width = 512;
        canvas.height = Math.max(256, Math.round(512 * (d / w)));
      }
      const ctx = canvas ? canvas.getContext("2d") : null;
      const tex = canvas ? new CanvasTexture(canvas) : null;
      if (tex) {
        tex.anisotropy = 8;
        tex.minFilter = LinearMipmapLinearFilter;
        tex.generateMipmaps = true;
      }
      const redraw = (dark) => {
        if (!ctx || !canvas || !tex) return;
        const W = canvas.width;
        const H = canvas.height;
        const accHex = resolveAccentHex(curAccent);
        const accCss = hexToCss(accHex);
        ctx.clearRect(0, 0, W, H);
        const grad = ctx.createLinearGradient(0, 0, W, H);
        if (dark) {
          grad.addColorStop(0, curActive ? "#1D2A42" : "#151D2E");
          grad.addColorStop(1, curActive ? "#142038" : "#0F1624");
        } else {
          grad.addColorStop(0, "#FFFFFF");
          grad.addColorStop(1, curActive ? rgbaFromHex(accHex, 0.08) : "#F8FAFC");
        }
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = curActive ? accCss : dark ? "rgba(148, 163, 184, 0.25)" : "rgba(148, 163, 184, 0.35)";
        ctx.lineWidth = curActive ? 10 : 5;
        ctx.strokeRect(5, 5, W - 10, H - 10);
        ctx.fillStyle = accCss;
        ctx.fillRect(0, 0, W, curActive ? 14 : 9);
        const iconR = Math.min(H * 0.17, 54);
        const iconCx = W * 0.5;
        const iconCy = curBadge ? H * 0.34 : H * 0.31;
        ctx.fillStyle = rgbaFromHex(accHex, dark ? 0.18 : 0.11);
        ctx.beginPath();
        ctx.arc(iconCx, iconCy, iconR * 1.15, 0, Math.PI * 2);
        ctx.fill();
        drawTechIcon(ctx, opts.icon ?? "server", iconCx, iconCy, iconR * 0.72, accCss);
        if (curBadge) {
          ctx.font = `700 24px ui-monospace, SFMono-Regular, Menlo, monospace`;
          const bw = Math.min(W * 0.44, ctx.measureText(curBadge).width + 26);
          const bx = W - bw - 18;
          const by = 22;
          roundRectPath(ctx, bx, by, bw, 36, 18);
          ctx.fillStyle = rgbaFromHex(accHex, dark ? 0.28 : 0.14);
          ctx.fill();
          ctx.fillStyle = dark ? "#F8FAFC" : accCss;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(curBadge, bx + bw / 2, by + 18, bw - 14);
        }
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const titlePx = Math.round(Math.min(H * 0.165, 52));
        ctx.font = `800 ${titlePx}px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
        ctx.fillStyle = dark ? "#F8FAFC" : "#0F172A";
        ctx.fillText(opts.label, W / 2, curSub ? H * 0.67 : H * 0.72, W - 40);
        if (curSub) {
          const subPx = Math.round(Math.min(H * 0.115, 34));
          ctx.font = `600 ${subPx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
          ctx.fillStyle = curActive ? accCss : dark ? "#94A3B8" : "#475569";
          ctx.fillText(curSub, W / 2, H * 0.85, W - 40);
        }
        slabMat.color.setHex(dark ? 1581621 : 15857145);
        slabMat.opacity = curDim ? 0.42 : dark ? 0.92 : 0.96;
        rimMat.color.setHex(accHex);
        rimMat.emissive.setHex(accHex);
        rimMat.emissiveIntensity = curActive ? 0.95 : curDim ? 0.12 : 0.38;
        if (rimEdges.material instanceof LineBasicMaterial) {
          rimEdges.material.color.setHex(accHex);
          rimEdges.material.opacity = curActive ? 0.95 : curDim ? 0.2 : 0.55;
        }
        shadowMat.opacity = dark ? 0.42 : 0.3;
        tex.needsUpdate = true;
      };
      redraw(getIsDark());
      onThemeChange(redraw);
      if (tex) {
        const topPlane = new Mesh(
          new PlaneGeometry(w * 0.985, d * 0.985),
          new MeshBasicMaterial({ map: tex, toneMapped: false, transparent: true })
        );
        topPlane.rotation.x = -Math.PI / 2;
        topPlane.position.y = h + 3e-3;
        group.add(topPlane);
      }
      const api = {
        group,
        setState(st) {
          if (!hasBaseY) {
            baseY = group.position.y;
            hasBaseY = true;
          }
          curActive = Boolean(st?.active);
          curDim = Boolean(st?.dim);
          if (st?.accent !== void 0) curAccent = st.accent;
          if (st?.sublabel !== void 0) curSub = st.sublabel;
          if (st?.badge !== void 0) curBadge = st.badge;
          const liftY = st?.lift !== void 0 ? num(st.lift, 0) : curActive ? 0.14 : 0;
          group.position.y = baseY + liftY;
          shadowPlane.position.y = -0.18 - liftY;
          shadowPlane.scale.setScalar(1 + liftY * 0.4);
          redraw(getIsDark());
        },
        setActivity(activity, _t, accent, sublabel) {
          const isOn = typeof activity === "boolean" ? activity : Number(activity) > 0.15;
          api.setState({ active: isOn, dim: !isOn, accent, sublabel });
        },
        setActive(active, accent, sublabel) {
          api.setState({ active: Boolean(active), dim: !active, accent, sublabel });
        }
      };
      return api;
    }
    function layerZone(opts) {
      const w = Math.max(1.4, num(opts.w, 4.2));
      const d = Math.max(1.2, num(opts.d, 2.8));
      let curAccHex = resolveAccentHex(opts.accent ?? "cobalt");
      let curActive = false;
      const group = new Group();
      group.name = `zone_${opts.label}`;
      const canvas = typeof document !== "undefined" ? document.createElement("canvas") : null;
      if (canvas) {
        canvas.width = 512;
        canvas.height = Math.max(256, Math.round(512 * (d / w)));
      }
      const ctx = canvas ? canvas.getContext("2d") : null;
      const tex = canvas ? new CanvasTexture(canvas) : null;
      if (tex) {
        tex.anisotropy = 4;
        tex.minFilter = LinearMipmapLinearFilter;
        tex.generateMipmaps = true;
      }
      const redraw = (dark) => {
        if (!ctx || !canvas || !tex) return;
        const W = canvas.width;
        const H = canvas.height;
        ctx.clearRect(0, 0, W, H);
        roundRectPath(ctx, 8, 8, W - 16, H - 16, 28);
        ctx.fillStyle = rgbaFromHex(curAccHex, curActive ? dark ? 0.16 : 0.1 : dark ? 0.08 : 0.045);
        ctx.fill();
        ctx.setLineDash([14, 10]);
        ctx.strokeStyle = rgbaFromHex(curAccHex, curActive ? dark ? 0.85 : 0.72 : dark ? 0.45 : 0.36);
        ctx.lineWidth = curActive ? 5 : 4;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = `700 24px ui-monospace, SFMono-Regular, Menlo, monospace`;
        const lbl = String(opts.label || "").toUpperCase();
        const tw = Math.min(W - 48, ctx.measureText(lbl).width + 28);
        roundRectPath(ctx, 22, 20, tw, 36, 10);
        ctx.fillStyle = dark ? "rgba(15,23,42,0.82)" : "rgba(255,255,255,0.9)";
        ctx.fill();
        ctx.strokeStyle = rgbaFromHex(curAccHex, curActive ? 0.9 : 0.55);
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = dark ? "#E2E8F0" : hexToCss(curAccHex);
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(lbl, 36, 38, tw - 24);
        tex.needsUpdate = true;
      };
      redraw(getIsDark());
      onThemeChange(redraw);
      if (tex) {
        const plane = new Mesh(
          new PlaneGeometry(w, d),
          new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
        );
        plane.rotation.x = -Math.PI / 2;
        plane.position.y = 5e-3;
        group.add(plane);
      }
      const setActive = (active, accent) => {
        curActive = Boolean(active);
        if (accent !== void 0) curAccHex = resolveAccentHex(accent);
        redraw(getIsDark());
      };
      return {
        group,
        setActive,
        setState(st) {
          setActive(st?.active, st?.accent);
        }
      };
    }
    function dataLink(opts) {
      const from = new Vector3(...opts.from ?? [0, 0, 0]);
      const to = new Vector3(...opts.to ?? [2, 0, 0]);
      if (from.distanceTo(to) < 0.16) {
        to.x += 0.25;
        to.z += 0.12;
      }
      const mid = from.clone().lerp(to, 0.5);
      mid.y += num(opts.arcY, 0.65);
      mid.z += num(opts.arcZ, 0);
      const curve = new QuadraticBezierCurve3(from, mid, to);
      const radius = Math.max(0.014, num(opts.radius, 0.022));
      let curAccent = opts.accent ?? "cobalt";
      let curLabel = opts.packetLabel ?? opts.label ?? "";
      const basePhaseOffset = num(opts.phaseOffset, 0);
      const group = new Group();
      group.name = "dataLink";
      const initHex = resolveAccentHex(curAccent);
      const tubeMat = new MeshBasicMaterial({
        color: initHex,
        transparent: true,
        opacity: 0.75
      });
      const tube = new Mesh(new TubeGeometry(curve, 36, radius, 10, false), tubeMat);
      group.add(tube);
      const pinMat = new MeshBasicMaterial({ color: initHex });
      for (const pt of [from, to]) {
        const pin = new Mesh(new SphereGeometry(radius * 2.1, 10, 10), pinMat);
        pin.position.copy(pt);
        group.add(pin);
      }
      const pCount = Math.max(1, Math.min(4, Math.round(num(opts.packetCount, 2))));
      const glowTex = getGlowTexture();
      const photons = [];
      const beadMat = new MeshBasicMaterial({ color: 16777215 });
      for (let i = 0; i < pCount; i++) {
        const bead = new Mesh(new SphereGeometry(radius * 2.4, 10, 10), beadMat);
        const halo = new Sprite(
          new SpriteMaterial({
            map: glowTex ?? void 0,
            color: initHex,
            transparent: true,
            opacity: 0.7,
            blending: AdditiveBlending,
            depthWrite: false
          })
        );
        halo.scale.set(radius * 16, radius * 16, 1);
        group.add(bead, halo);
        photons.push({ bead, halo });
      }
      const pillCanvas = typeof document !== "undefined" ? document.createElement("canvas") : null;
      if (pillCanvas) {
        pillCanvas.width = 256;
        pillCanvas.height = 76;
      }
      const pCtx = pillCanvas ? pillCanvas.getContext("2d") : null;
      const pTex = pillCanvas ? new CanvasTexture(pillCanvas) : null;
      if (pTex) {
        pTex.anisotropy = 4;
        pTex.minFilter = LinearFilter;
      }
      const pillMat = new SpriteMaterial({ map: pTex ?? void 0, transparent: true, depthTest: false, toneMapped: false });
      const pillSprite = new Sprite(pillMat);
      pillSprite.scale.set(0.96, 0.28, 1);
      pillSprite.visible = false;
      group.add(pillSprite);
      const drawPill = (label, accent, dark) => {
        if (!pCtx || !pillCanvas || !pTex || !label) return;
        const W = pillCanvas.width;
        const H = pillCanvas.height;
        const hex = resolveAccentHex(accent);
        pCtx.clearRect(0, 0, W, H);
        roundRectPath(pCtx, 6, 6, W - 12, H - 12, (H - 12) / 2);
        pCtx.fillStyle = dark ? "#0F172A" : "#FFFFFF";
        pCtx.fill();
        pCtx.strokeStyle = hexToCss(hex);
        pCtx.lineWidth = 6;
        pCtx.stroke();
        pCtx.fillStyle = dark ? "#F8FAFC" : hexToCss(hex);
        pCtx.font = `800 30px ui-monospace, SFMono-Regular, Menlo, monospace`;
        pCtx.textAlign = "center";
        pCtx.textBaseline = "middle";
        pCtx.fillText(label, W / 2, H / 2 + 1, W - 32);
        pTex.needsUpdate = true;
      };
      if (curLabel) drawPill(curLabel, curAccent, getIsDark());
      onThemeChange((dark) => {
        if (curLabel) drawPill(curLabel, curAccent, dark);
      });
      const rippleMat = new MeshBasicMaterial({
        color: initHex,
        transparent: true,
        opacity: 0,
        side: DoubleSide,
        depthWrite: false
      });
      const ripple = new Mesh(new RingGeometry(radius * 2.6, radius * 4.2, 24), rippleMat);
      ripple.rotation.x = -Math.PI / 2;
      ripple.position.copy(to);
      group.add(ripple);
      return {
        group,
        curve,
        setFlow(t, st = {}) {
          const active = st.active !== false;
          const speed = num(st.speed, 0.9);
          const rev = Boolean(st.reverse);
          if (st.accent) curAccent = st.accent;
          const nextLbl = st.packetLabel !== void 0 ? st.packetLabel : st.label;
          if (nextLbl !== void 0 && nextLbl !== curLabel) {
            curLabel = nextLbl;
            if (curLabel) drawPill(curLabel, curAccent, getIsDark());
          }
          const hex = resolveAccentHex(curAccent);
          tubeMat.color.setHex(hex);
          tubeMat.opacity = st.opacity !== void 0 ? num(st.opacity, 0.75) : active ? 0.85 : 0.2;
          pinMat.color.setHex(hex);
          photons.forEach((ph, idx) => {
            ph.bead.visible = active;
            ph.halo.visible = active;
            if (!active) return;
            const rawU = ((t * 0.38 * speed + basePhaseOffset + idx / pCount) % 1 + 1) % 1;
            const u = rev ? 1 - rawU : rawU;
            const pt = curve.getPoint(u);
            ph.bead.position.copy(pt);
            ph.halo.position.copy(pt);
            if (ph.halo.material instanceof SpriteMaterial) {
              ph.halo.material.color.setHex(hex);
            }
            if (idx === 0 && curLabel) {
              pillSprite.visible = true;
              pillSprite.position.set(pt.x, pt.y + 0.3, pt.z);
            }
          });
          if (!active || !curLabel) pillSprite.visible = false;
          rippleMat.color.setHex(hex);
          if (active) {
            const burst = (t * 0.38 * speed * pCount % 1 + 1) % 1;
            ripple.position.copy(rev ? from : to);
            ripple.scale.setScalar(0.8 + burst * 2);
            rippleMat.opacity = (1 - burst) * 0.55;
          } else {
            rippleMat.opacity = 0;
          }
        }
      };
    }
    function tokenSlab(opts) {
      const w = Math.max(0.68, num(opts.w, 0.96));
      const d = Math.max(0.68, num(opts.d, 0.92));
      const maxH = Math.max(0.7, num(opts.maxSpireHeight, 1.85));
      let curAccent = opts.accent ?? "cobalt";
      let curSub = opts.sublabel ?? "";
      let curHighlight = false;
      const group = new Group();
      group.name = opts.token || "tokenSlab";
      group.userData.partLabel = opts.token;
      const cardH = 0.1;
      const cardMat = new MeshStandardMaterial({
        color: getIsDark() ? 1450035 : 16777215,
        roughness: 0.22,
        metalness: 0.08,
        transparent: true,
        opacity: 0.94
      });
      const card = new Mesh(new BoxGeometry(w, cardH, d), cardMat);
      card.position.y = cardH * 0.5;
      group.add(card);
      const accHexInit = resolveAccentHex(curAccent);
      const borderLines = new LineSegments(
        new EdgesGeometry(new BoxGeometry(w + 0.01, cardH + 8e-3, d + 0.01)),
        new LineBasicMaterial({ color: accHexInit, transparent: true, opacity: 0.65 })
      );
      borderLines.position.y = cardH * 0.5;
      group.add(borderLines);
      const canvas = typeof document !== "undefined" ? document.createElement("canvas") : null;
      if (canvas) {
        canvas.width = 256;
        canvas.height = 192;
      }
      const ctx = canvas ? canvas.getContext("2d") : null;
      const tex = canvas ? new CanvasTexture(canvas) : null;
      if (tex) {
        tex.anisotropy = 8;
        tex.minFilter = LinearMipmapLinearFilter;
        tex.generateMipmaps = true;
      }
      const redrawCard = (dark) => {
        if (!ctx || !canvas || !tex) return;
        const W = canvas.width;
        const H = canvas.height;
        const hex = resolveAccentHex(curAccent);
        const css = hexToCss(hex);
        ctx.clearRect(0, 0, W, H);
        ctx.fillStyle = dark ? curHighlight ? "#1E2C47" : "#141D2E" : "#FFFFFF";
        ctx.fillRect(0, 0, W, H);
        if (!dark && curHighlight) {
          ctx.fillStyle = rgbaFromHex(hex, 0.11);
          ctx.fillRect(0, 0, W, H);
        }
        ctx.fillStyle = css;
        ctx.fillRect(0, 0, W, curHighlight ? 14 : 8);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = `800 54px Inter, -apple-system, sans-serif`;
        ctx.fillStyle = dark ? "#F8FAFC" : "#0F172A";
        ctx.fillText(opts.token, W / 2, curSub ? H * 0.48 : H * 0.56, W - 24);
        if (curSub) {
          ctx.font = `700 32px ui-monospace, SFMono-Regular, Menlo, monospace`;
          ctx.fillStyle = css;
          ctx.fillText(curSub, W / 2, H * 0.8, W - 24);
        }
        cardMat.color.setHex(dark ? 1450035 : 16317180);
        if (borderLines.material instanceof LineBasicMaterial) {
          borderLines.material.color.setHex(hex);
          borderLines.material.opacity = curHighlight ? 0.95 : 0.45;
        }
        tex.needsUpdate = true;
      };
      redrawCard(getIsDark());
      onThemeChange(redrawCard);
      if (tex) {
        const top = new Mesh(
          new PlaneGeometry(w * 0.96, d * 0.62),
          new MeshBasicMaterial({ map: tex, toneMapped: false })
        );
        top.rotation.x = -Math.PI / 2;
        top.position.set(0, cardH + 3e-3, d * 0.16);
        group.add(top);
      }
      const spireW = Math.min(0.24, w * 0.28);
      const spireMat = new MeshStandardMaterial({
        color: accHexInit,
        emissive: accHexInit,
        emissiveIntensity: 0.28,
        roughness: 0.18,
        metalness: 0.1,
        transparent: true,
        opacity: 0.88
      });
      const spireGeo = new BoxGeometry(spireW, 1, spireW);
      spireGeo.translate(0, 0.5, 0);
      const spire = new Mesh(spireGeo, spireMat);
      spire.position.set(0, cardH + 5e-3, -d * 0.25);
      spire.scale.y = 0.22;
      group.add(spire);
      const crown = new Sprite(
        new SpriteMaterial({
          map: getGlowTexture() ?? void 0,
          color: accHexInit,
          transparent: true,
          opacity: 0.35,
          blending: AdditiveBlending,
          depthWrite: false
        })
      );
      crown.scale.set(0.55, 0.55, 1);
      crown.position.set(0, cardH + 0.26, -d * 0.25);
      group.add(crown);
      const setWeight = (weight, st = {}) => {
        const wClamped = Math.max(0.05, Math.min(1, Number(weight) || 0.05));
        curHighlight = Boolean(st.highlight);
        if (st.accent) curAccent = st.accent;
        if (st.sublabel !== void 0) curSub = st.sublabel;
        const hex = resolveAccentHex(curAccent);
        const hVal = wClamped * maxH;
        spire.scale.y = hVal;
        spireMat.color.setHex(hex);
        spireMat.emissive.setHex(hex);
        spireMat.emissiveIntensity = curHighlight ? 0.45 : 0.18;
        spireMat.opacity = curHighlight ? 0.94 : 0.72;
        crown.position.set(0, cardH + hVal + 0.04, -d * 0.25);
        if (crown.material instanceof SpriteMaterial) {
          crown.material.color.setHex(hex);
          crown.material.opacity = curHighlight ? 0.72 : wClamped * 0.25;
        }
        redrawCard(getIsDark());
      };
      return {
        group,
        topAnchor: [0, cardH + maxH * 0.65, -d * 0.25],
        setWeight,
        setValues(vals, st = {}) {
          const wNum = Array.isArray(vals) ? Math.max(...vals.map((v) => Number(v) || 0), 0.05) : Number(vals) || 0.05;
          setWeight(wNum, st);
        }
      };
    }
    function tensorGrid(opts) {
      const rows = Math.max(1, Math.min(8, Math.round(num(opts.rows, 4))));
      const cols = Math.max(1, Math.min(8, Math.round(num(opts.cols, 4))));
      const cellSize = Math.max(0.14, num(opts.cellSize, 0.26));
      const gap = Math.max(0.03, num(opts.gap, 0.06));
      let curAccent = opts.accent ?? "violet";
      const group = new Group();
      group.name = opts.label || "tensorGrid";
      if (opts.label) group.userData.partLabel = opts.label;
      const totalW = cols * cellSize + (cols - 1) * gap;
      const totalH = rows * cellSize + (rows - 1) * gap;
      const frameMat = new MeshBasicMaterial({
        color: getIsDark() ? 1976635 : 14870768,
        transparent: true,
        opacity: getIsDark() ? 0.35 : 0.45,
        side: DoubleSide,
        depthWrite: false
      });
      const frame = new Mesh(new PlaneGeometry(totalW + 0.26, totalH + 0.26), frameMat);
      frame.position.z = -0.05;
      group.add(frame);
      const frameBorder = new LineSegments(
        new EdgesGeometry(new BoxGeometry(totalW + 0.26, totalH + 0.26, 0.04)),
        new LineBasicMaterial({ color: resolveAccentHex(curAccent), transparent: true, opacity: 0.55 })
      );
      frameBorder.position.z = -0.04;
      group.add(frameBorder);
      const cells = [];
      const cellGeo = new BoxGeometry(cellSize, cellSize, cellSize * 0.45);
      const initHex = resolveAccentHex(curAccent);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const mat = new MeshStandardMaterial({
            color: initHex,
            emissive: initHex,
            emissiveIntensity: 0.2,
            roughness: 0.22,
            transparent: true,
            opacity: 0.45
          });
          const mesh = new Mesh(cellGeo, mat);
          mesh.position.set(
            -totalW * 0.5 + cellSize * 0.5 + c * (cellSize + gap),
            totalH * 0.5 - cellSize * 0.5 - r * (cellSize + gap),
            0
          );
          group.add(mesh);
          cells.push({ mesh, mat });
        }
      }
      onThemeChange((dark) => {
        frameMat.color.setHex(dark ? 1976635 : 14870768);
      });
      const setValues = (values, st = {}) => {
        if (st.accent) curAccent = st.accent;
        const hex = resolveAccentHex(curAccent);
        const hiHex = resolveAccentHex("orange");
        cells.forEach((cell, idx) => {
          const v = Math.max(0.05, Math.min(1, Number(values[idx] ?? 0.2)));
          const isHi = st.highlightIdx === idx;
          cell.mat.color.setHex(isHi ? hiHex : hex);
          cell.mat.emissive.setHex(isHi ? hiHex : hex);
          cell.mat.emissiveIntensity = isHi ? 0.65 : 0.1 + v * 0.38;
          cell.mat.opacity = 0.2 + v * 0.75;
          cell.mesh.scale.z = 0.5 + v * 1.9;
        });
      };
      return {
        group,
        setValues,
        setMatrix(matrix, activeRowOrOpts) {
          const flat = Array.isArray(matrix) ? Array.isArray(matrix[0]) ? matrix.flat() : matrix : [];
          if (typeof activeRowOrOpts === "number" && activeRowOrOpts >= 0) {
            const rowStart = activeRowOrOpts * cols;
            let bestIdx = rowStart;
            let bestVal = -1;
            for (let c = 0; c < cols; c++) {
              const v = Number(flat[rowStart + c] ?? 0);
              if (v > bestVal) {
                bestVal = v;
                bestIdx = rowStart + c;
              }
            }
            setValues(flat, { highlightIdx: bestIdx });
          } else {
            setValues(flat, typeof activeRowOrOpts === "object" && activeRowOrOpts ? activeRowOrOpts : {});
          }
        }
      };
    }
    function dataSlotRail(opts) {
      const maxSlots = Math.max(2, Math.min(6, Math.round(num(opts.slots, 4))));
      const slotW = Math.max(0.66, num(opts.slotW, 0.96));
      const slotD = Math.max(0.64, num(opts.slotD, 0.88));
      const gap = Math.max(0.14, num(opts.gap, 0.2));
      const totalW = maxSlots * slotW + (maxSlots - 1) * gap;
      const accHexInit = resolveAccentHex(opts.accent ?? "cobalt");
      const group = new Group();
      group.name = "dataSlotRail";
      group.userData.partLabel = "Recency Rail";
      const trackH = 0.06;
      const trackMat = new MeshStandardMaterial({
        color: getIsDark() ? 1450035 : 15857145,
        roughness: 0.25,
        transparent: true,
        opacity: getIsDark() ? 0.72 : 0.85
      });
      const track = new Mesh(new BoxGeometry(totalW + 0.44, trackH, slotD + 0.36), trackMat);
      track.position.y = trackH * 0.5;
      group.add(track);
      const trackBorder = new LineSegments(
        new EdgesGeometry(new BoxGeometry(totalW + 0.44, trackH + 6e-3, slotD + 0.36)),
        new LineBasicMaterial({ color: accHexInit, transparent: true, opacity: 0.42 })
      );
      trackBorder.position.y = trackH * 0.5;
      group.add(trackBorder);
      const dirCanvas = typeof document !== "undefined" ? document.createElement("canvas") : null;
      if (dirCanvas) {
        dirCanvas.width = 1024;
        dirCanvas.height = 64;
      }
      const dCtx = dirCanvas ? dirCanvas.getContext("2d") : null;
      const dTex = dirCanvas ? new CanvasTexture(dirCanvas) : null;
      const drawDir = (dark) => {
        if (!dCtx || !dirCanvas || !dTex) return;
        dCtx.clearRect(0, 0, 1024, 64);
        dCtx.font = `700 28px Inter, -apple-system, system-ui, sans-serif`;
        dCtx.fillStyle = dark ? "#94A3B8" : "#475569";
        dCtx.textAlign = "left";
        dCtx.textBaseline = "middle";
        dCtx.fillText(`\u25C0 ${opts.labelLeft ?? opts.leftLabel ?? "MRU (M\u1EDBi nh\u1EA5t)"}`, 12, 32, 460);
        dCtx.textAlign = "right";
        dCtx.fillText(`${opts.labelRight ?? opts.rightLabel ?? "LRU (C\u0169 nh\u1EA5t)"} \u25B6`, 1012, 32, 460);
        trackMat.color.setHex(dark ? 1450035 : 15857145);
        dTex.needsUpdate = true;
      };
      drawDir(getIsDark());
      onThemeChange(drawDir);
      if (dTex) {
        const dirPlane = new Mesh(
          new PlaneGeometry(totalW + 0.32, 0.26),
          new MeshBasicMaterial({ map: dTex, transparent: true, depthWrite: false, toneMapped: false })
        );
        dirPlane.rotation.x = -Math.PI / 2;
        dirPlane.position.set(0, 0.01, slotD * 0.5 + 0.34);
        group.add(dirPlane);
      }
      const slotX = (i) => -totalW * 0.5 + i * (slotW + gap) + slotW * 0.5;
      const slotOutlines = [];
      for (let i = 0; i < maxSlots; i++) {
        const outline = new LineSegments(
          new EdgesGeometry(new BoxGeometry(slotW * 0.92, 0.01, slotD * 0.9)),
          new LineBasicMaterial({ color: 9741240, transparent: true, opacity: 0.32 })
        );
        outline.position.set(slotX(i), trackH + 8e-3, 0);
        group.add(outline);
        slotOutlines.push(outline);
      }
      const makeCard = () => {
        const cg = new Group();
        const cardH = 0.13;
        const bodyMat = new MeshStandardMaterial({
          color: getIsDark() ? 1713467 : 16777215,
          roughness: 0.2,
          transparent: true,
          opacity: 0.94
        });
        const body = new Mesh(new BoxGeometry(slotW * 0.86, cardH, slotD * 0.84), bodyMat);
        body.position.y = cardH * 0.5;
        cg.add(body);
        const border = new LineSegments(
          new EdgesGeometry(new BoxGeometry(slotW * 0.88, cardH + 8e-3, slotD * 0.86)),
          new LineBasicMaterial({ color: accHexInit, transparent: true, opacity: 0.8 })
        );
        border.position.y = cardH * 0.5;
        cg.add(border);
        const c = typeof document !== "undefined" ? document.createElement("canvas") : null;
        if (c) {
          c.width = 256;
          c.height = 224;
        }
        const cCtx = c ? c.getContext("2d") : null;
        const cTex = c ? new CanvasTexture(c) : null;
        if (cTex) {
          cTex.anisotropy = 8;
          cTex.minFilter = LinearMipmapLinearFilter;
          cTex.generateMipmaps = true;
        }
        if (cTex) {
          const top = new Mesh(
            new PlaneGeometry(slotW * 0.84, slotD * 0.82),
            new MeshBasicMaterial({ map: cTex, toneMapped: false })
          );
          top.rotation.x = -Math.PI / 2;
          top.position.y = cardH + 4e-3;
          cg.add(top);
        }
        const last = { key: "", sub: "", accent: "cobalt", active: false };
        const redraw = (key, sub, accent, active, dark) => {
          last.key = key;
          last.sub = sub;
          last.accent = accent;
          last.active = active;
          if (!cCtx || !c || !cTex) return;
          const hex = resolveAccentHex(accent);
          const css = hexToCss(hex);
          cCtx.clearRect(0, 0, c.width, c.height);
          cCtx.fillStyle = dark ? active ? "#1E2D4A" : "#151F32" : "#FFFFFF";
          cCtx.fillRect(0, 0, c.width, c.height);
          if (!dark && active) {
            cCtx.fillStyle = rgbaFromHex(hex, 0.11);
            cCtx.fillRect(0, 0, c.width, c.height);
          }
          cCtx.fillStyle = css;
          cCtx.fillRect(0, 0, c.width, active ? 16 : 10);
          cCtx.textAlign = "center";
          cCtx.textBaseline = "middle";
          cCtx.font = `800 72px Inter, -apple-system, sans-serif`;
          cCtx.fillStyle = dark ? "#F8FAFC" : "#0F172A";
          cCtx.fillText(key, c.width / 2, sub ? c.height * 0.48 : c.height * 0.54, c.width - 24);
          if (sub) {
            cCtx.font = `700 32px ui-monospace, SFMono-Regular, Menlo, monospace`;
            cCtx.fillStyle = css;
            cCtx.fillText(sub, c.width / 2, c.height * 0.81, c.width - 24);
          }
          bodyMat.color.setHex(dark ? 1713467 : 16317180);
          if (border.material instanceof LineBasicMaterial) {
            border.material.color.setHex(hex);
            border.material.opacity = active ? 1 : 0.55;
          }
          cTex.needsUpdate = true;
        };
        onThemeChange((dark) => {
          if (cg.visible) redraw(last.key, last.sub, last.accent, last.active, dark);
        });
        cg.visible = false;
        group.add(cg);
        return { group: cg, border, redraw, last };
      };
      const rigs = Array.from({ length: maxSlots }, makeCard);
      const evictRig = makeCard();
      return {
        group,
        getSlotAnchor(index) {
          const clamped = Math.max(0, Math.min(maxSlots - 1, Math.round(index)));
          return [slotX(clamped), trackH + 0.16, 0];
        },
        setState(st) {
          const visSlots = Math.max(2, Math.min(maxSlots, Math.round(num(st.activeSlots, maxSlots))));
          slotOutlines.forEach((o, i) => {
            o.visible = i < visSlots;
          });
          const list = Array.isArray(st.entries) ? st.entries.slice(0, visSlots) : [];
          const hop = Math.max(0, Math.min(1, num(st.hopProgress, 0)));
          const drop = Math.max(0, Math.min(1, num(st.evictedDrop, 0.7)));
          const cycle = ["cobalt", "teal", "violet", "orange", "rose"];
          const dark = getIsDark();
          rigs.forEach((rig, idx) => {
            const raw = list[idx];
            if (raw === void 0 || raw === null) {
              rig.group.visible = false;
              return;
            }
            rig.group.visible = true;
            const isStr = typeof raw === "string" || typeof raw === "number";
            const key = isStr ? String(raw) : String(raw.key ?? raw.label ?? "");
            const sub = isStr ? idx === 0 ? "MRU" : idx === list.length - 1 ? "LRU" : `#${idx + 1}` : typeof raw.sub === "string" ? raw.sub : "";
            const state = isStr ? idx === 0 ? "active" : "idle" : String(raw.state ?? "idle");
            const accent = isStr ? cycle[idx % cycle.length] : raw.accent ?? (state === "promoted" ? "orange" : "cobalt");
            const isAct = state === "promoted" || state === "active";
            rig.redraw(key, sub, accent, isAct, dark);
            const lift = state === "promoted" ? Math.sin(hop * Math.PI) * 0.65 + 0.12 : isAct ? 0.08 : 0.02;
            const tilt = state === "promoted" ? Math.sin(hop * Math.PI) * 0.15 : 0;
            rig.group.position.set(slotX(idx), trackH + lift, 0);
            rig.group.rotation.set(0, 0, tilt);
          });
          if (st.evicted) {
            evictRig.group.visible = true;
            const isStr = typeof st.evicted === "string";
            const key = isStr ? st.evicted : String(st.evicted.key ?? st.evicted.label ?? "");
            const sub = isStr ? "EVICT \u2198" : typeof st.evicted.sub === "string" ? st.evicted.sub : "EVICT \u2198";
            evictRig.redraw(key, sub, "rose", true, dark);
            evictRig.group.position.set(slotX(visSlots - 1) + slotW * 0.88 + drop * 0.42, trackH - 0.1 - drop * 0.32, 0.16);
            evictRig.group.rotation.set(0.14 * drop, 0, -0.32 * drop);
          } else {
            evictRig.group.visible = false;
          }
        }
      };
    }
    function metricCard3D(opts) {
      const w = Math.max(1, num(opts.w, 1.75));
      const h = Math.max(0.65, num(opts.h, 1.05));
      let curVal = opts.value ?? "";
      let curSub = opts.sub ?? opts.sublabel ?? "";
      let curAcc = opts.accent ?? "orange";
      const group = new Group();
      group.name = opts.label || "metricCard3D";
      group.userData.partLabel = opts.label;
      const canvas = typeof document !== "undefined" ? document.createElement("canvas") : null;
      if (canvas) {
        canvas.width = 512;
        canvas.height = Math.round(512 * (h / w));
      }
      const ctx = canvas ? canvas.getContext("2d") : null;
      const tex = canvas ? new CanvasTexture(canvas) : null;
      if (tex) {
        tex.anisotropy = 8;
        tex.minFilter = LinearMipmapLinearFilter;
        tex.generateMipmaps = true;
      }
      const redraw = (dark) => {
        if (!ctx || !canvas || !tex) return;
        const W = canvas.width;
        const H = canvas.height;
        const hex = resolveAccentHex(curAcc);
        const css = hexToCss(hex);
        ctx.clearRect(0, 0, W, H);
        roundRectPath(ctx, 8, 8, W - 16, H - 16, 26);
        ctx.fillStyle = dark ? "rgba(18, 26, 43, 0.92)" : "rgba(255, 255, 255, 0.95)";
        ctx.fill();
        ctx.strokeStyle = css;
        ctx.lineWidth = 6;
        ctx.stroke();
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = `700 28px ui-monospace, SFMono-Regular, Menlo, monospace`;
        ctx.fillStyle = dark ? "#94A3B8" : "#64748B";
        ctx.fillText(opts.label.toUpperCase(), W / 2, H * 0.24, W - 40);
        ctx.font = `900 76px Inter, -apple-system, sans-serif`;
        ctx.fillStyle = css;
        ctx.fillText(curVal, W / 2, H * 0.56, W - 36);
        if (curSub) {
          ctx.font = `600 28px Inter, -apple-system, sans-serif`;
          ctx.fillStyle = dark ? "#CBD5E1" : "#334155";
          ctx.fillText(curSub, W / 2, H * 0.82, W - 40);
        }
        tex.needsUpdate = true;
      };
      redraw(getIsDark());
      onThemeChange(redraw);
      if (tex) {
        const mesh = new Mesh(
          new PlaneGeometry(w, h),
          new MeshBasicMaterial({ map: tex, transparent: true, side: DoubleSide, toneMapped: false })
        );
        mesh.position.y = h * 0.5 + 0.14;
        group.add(mesh);
      }
      const setMetric = (value, sub, accent) => {
        curVal = value;
        if (sub !== void 0) curSub = sub;
        if (accent !== void 0) curAcc = accent;
        redraw(getIsDark());
      };
      return {
        group,
        setMetric,
        setValue: setMetric
      };
    }
    function neuralLayer(opts) {
      const count = Math.max(2, Math.min(8, Math.round(num(opts.nodes, 4))));
      const spacing = Math.max(0.32, num(opts.spacing, 0.56));
      let curAcc = opts.accent ?? "cobalt";
      const group = new Group();
      group.name = opts.label || "neuralLayer";
      if (opts.label) group.userData.partLabel = opts.label;
      const totalH = (count - 1) * spacing;
      const planeMat = new MeshBasicMaterial({
        color: resolveAccentHex(curAcc),
        transparent: true,
        opacity: 0.08,
        side: DoubleSide,
        depthWrite: false
      });
      const back = new Mesh(new PlaneGeometry(0.9, totalH + 0.7), planeMat);
      back.rotation.y = Math.PI / 2;
      group.add(back);
      const glowTex = getGlowTexture();
      const spheres = [];
      const initHex = resolveAccentHex(curAcc);
      for (let i = 0; i < count; i++) {
        const y = totalH * 0.5 - i * spacing;
        const mat = new MeshStandardMaterial({
          color: initHex,
          emissive: initHex,
          emissiveIntensity: 0.35,
          roughness: 0.2
        });
        const mesh = new Mesh(new SphereGeometry(0.13, 16, 16), mat);
        mesh.position.set(0, y, 0);
        const halo = new Sprite(
          new SpriteMaterial({
            map: glowTex ?? void 0,
            color: initHex,
            transparent: true,
            opacity: 0.45,
            blending: AdditiveBlending,
            depthWrite: false
          })
        );
        halo.scale.set(0.55, 0.55, 1);
        halo.position.set(0, y, 0);
        group.add(mesh, halo);
        spheres.push({ mesh, mat, halo, localPos: [0, y, 0] });
      }
      return {
        group,
        nodeOffsets: spheres.map((s) => s.localPos),
        setActivations(vals, accent) {
          if (accent) curAcc = accent;
          const hex = resolveAccentHex(curAcc);
          spheres.forEach((s, i) => {
            const v = Math.max(0.05, Math.min(1, Number(vals[i] ?? 0.2)));
            s.mat.color.setHex(hex);
            s.mat.emissive.setHex(hex);
            s.mat.emissiveIntensity = 0.12 + v * 0.72;
            s.mesh.scale.setScalar(0.72 + v * 0.55);
            if (s.halo.material instanceof SpriteMaterial) {
              s.halo.material.color.setHex(hex);
              s.halo.material.opacity = 0.1 + v * 0.65;
            }
          });
        }
      };
    }
    return {
      glassTile,
      layerZone,
      dataLink,
      tokenSlab,
      tensorGrid,
      dataSlotRail,
      metricCard3D,
      neuralLayer
    };
  }
  function assemble(target, spec) {
    const container = resolveContainer(target);
    if (!container) return { setProgress: () => {
    } };
    const host = container;
    if (getComputedStyle(host).position === "static") host.style.position = "relative";
    host.style.overflow = "hidden";
    Array.from(host.querySelectorAll('[data-threeviz-el="1"]')).forEach((el) => el.remove());
    const canvas = document.createElement("canvas");
    canvas.setAttribute("data-threeviz-el", "1");
    canvas.setAttribute("data-cyber3dviz", "1");
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;";
    host.appendChild(canvas);
    const initW = Math.max(240, host.clientWidth || 640);
    const initH = Math.max(200, host.clientHeight || 360);
    canvas.width = initW;
    canvas.height = initH;
    let isDark = spec.theme === "dark" ? true : spec.theme === "light" ? false : detectDarkFromDom();
    const isCinemaShell = Boolean(
      typeof window !== "undefined" && window.__CINEMA_SHELL__
    );
    const postToParent = (payload) => {
      try {
        if (typeof window !== "undefined" && window.parent && window.parent !== window) {
          window.parent.postMessage(payload, "*");
        }
      } catch {
      }
    };
    const renderer = new WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: "high-performance"
    });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(initW, initH, false);
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    const scene = new Scene();
    const initBgHex = isCinemaShell ? isDark ? 1118999 : 16317180 : readExactDomBgHex(isDark);
    scene.background = new Color(initBgHex);
    const root = new Group();
    root.name = "cyber_root";
    scene.add(root);
    const hemi = new HemisphereLight(16777215, 9741240, isDark ? 0.85 : 1.05);
    scene.add(hemi);
    const keyLight = new DirectionalLight(16777215, isDark ? 1.15 : 1.05);
    keyLight.position.set(6.5, 10, 8);
    scene.add(keyLight);
    const rimLight = new DirectionalLight(8246268, isDark ? 0.85 : 0.45);
    rimLight.position.set(-7, 6, -8);
    scene.add(rimLight);
    const cameraMode = spec.cameraMode ?? "perspective";
    const baseFrustum = spec.frustumSize ?? 6.4;
    const baseFov = spec.fov ?? 30;
    const camera = cameraMode === "ortho" ? new OrthographicCamera(
      -baseFrustum * (initW / initH) / 2,
      baseFrustum * (initW / initH) / 2,
      baseFrustum / 2,
      -baseFrustum / 2,
      0.1,
      120
    ) : new PerspectiveCamera(baseFov, initW / initH, 0.1, 120);
    const cameras = spec.cameras || {
      hero: { position: [5.4, 5.2, 8.6], target: [0, 0, 0], zoom: 1 }
    };
    const camTarget = new Vector3(0, 0, 0);
    let currentBaseZoom = 1;
    const updateProjection = () => {
      const w = Math.max(120, host.clientWidth || initW);
      const h = Math.max(120, host.clientHeight || initH);
      const asp = w / h;
      renderer.setSize(w, h, false);
      const portraitScale = asp < 1.2 ? Math.max(0.46, Math.min(1, asp / 1.55)) : 1;
      if (camera instanceof OrthographicCamera) {
        camera.left = -baseFrustum * asp / 2;
        camera.right = baseFrustum * asp / 2;
        camera.top = baseFrustum / 2;
        camera.bottom = -baseFrustum / 2;
        camera.zoom = currentBaseZoom * portraitScale;
      } else {
        camera.aspect = asp;
        camera.zoom = currentBaseZoom * portraitScale;
      }
      camera.updateProjectionMatrix();
    };
    const floor = createMicroDotFloor(spec.floorY ?? -0.45, spec.floorRadius ?? 5, isDark);
    root.add(floor.group);
    const themeListeners = [(dark) => floor.setDark(dark)];
    const primitives = createPrimitives(
      () => isDark,
      (fn) => themeListeners.push(fn)
    );
    const partMap = /* @__PURE__ */ new Map();
    const registerPart = (id, obj, opts) => {
      if (!obj || typeof obj !== "object") return;
      const rec = obj;
      const targetObj = typeof rec.traverse === "function" ? obj : rec.group && typeof rec.group.traverse === "function" ? rec.group : null;
      if (!targetObj) return;
      if (!targetObj.parent) root.add(targetObj);
      partMap.set(String(id), { object: targetObj, anchor: opts?.anchor });
    };
    let autoPartIdx = 0;
    const addObj = (obj, id) => {
      if (!obj || typeof obj !== "object") return;
      const rec = obj;
      const targetObj = typeof rec.traverse === "function" ? obj : rec.group && typeof rec.group.traverse === "function" ? rec.group : null;
      if (!targetObj) return;
      if (!targetObj.parent) root.add(targetObj);
      const key = id || (typeof targetObj.userData?.partLabel === "string" ? targetObj.userData.partLabel : `node_${++autoPartIdx}`);
      partMap.set(key, { object: targetObj });
    };
    const hudBar = document.createElement("div");
    hudBar.setAttribute("data-threeviz-el", "1");
    hudBar.style.cssText = `position:absolute;top:0;left:0;right:0;padding:10px 14px;display:${isCinemaShell ? "none" : "flex"};align-items:flex-start;justify-content:flex-end;gap:10px;pointer-events:none;z-index:4;`;
    host.appendChild(hudBar);
    let lastTelemetry = [];
    const setTelemetry = (items) => {
      const clean = (items || []).filter((x) => x && x.label && x.value).slice(0, 4);
      lastTelemetry = clean;
      if (isCinemaShell) {
        postToParent({ type: "sim:telemetry", items: clean });
        return;
      }
      hudBar.innerHTML = "";
      if (!clean.length) return;
      const strip = document.createElement("div");
      strip.style.cssText = `display:inline-flex;flex-wrap:wrap;align-items:center;gap:8px;padding:4px 11px;border-radius:999px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;background:${isDark ? "rgba(15,23,42,0.82)" : "rgba(255,255,255,0.9)"};color:${isDark ? "#E2E8F0" : "#0F172A"};border:1px solid ${isDark ? "rgba(255,255,255,0.14)" : "rgba(15,23,42,0.12)"};box-shadow:0 2px 10px rgba(0,0,0,${isDark ? "0.26" : "0.06"});`;
      clean.forEach((it, idx) => {
        if (idx > 0) {
          const dot = document.createElement("span");
          dot.style.opacity = "0.35";
          dot.textContent = "\xB7";
          strip.appendChild(dot);
        }
        const sp = document.createElement("span");
        sp.innerHTML = `<span style="opacity:0.65;font-size:10px;text-transform:uppercase;margin-right:4px">${it.label}</span><strong>${it.value}</strong>`;
        strip.appendChild(sp);
      });
      hudBar.appendChild(strip);
    };
    let codeEl = null;
    let codeRows = [];
    let codeNoteEl = null;
    const applyCodeTheme = () => {
      if (!codeEl) return;
      codeEl.style.background = isDark ? "rgba(15, 23, 42, 0.84)" : "rgba(255, 255, 255, 0.90)";
      codeEl.style.borderColor = isDark ? "rgba(148, 163, 184, 0.22)" : "rgba(15, 23, 42, 0.12)";
      codeEl.style.color = isDark ? "#E2E8F0" : "#1E293B";
    };
    const normalizedCodeLines = Array.isArray(spec.codeLines) ? { title: spec.codeTitle || "CODE", lines: spec.codeLines } : spec.codeLines && Array.isArray(spec.codeLines.lines) ? spec.codeLines : null;
    if (normalizedCodeLines && normalizedCodeLines.lines.length > 0) {
      codeEl = document.createElement("div");
      codeEl.setAttribute("data-threeviz-el", "1");
      codeEl.setAttribute("data-cyber-code-hud", "1");
      codeEl.style.cssText = `position:absolute;left:14px;bottom:${isCinemaShell ? "96px" : "42px"};max-width:300px;padding:8px 10px;border-radius:12px;border:1px solid;backdrop-filter:blur(10px);font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:10.5px;line-height:1.45;pointer-events:none;z-index:4;box-shadow:0 8px 24px rgba(0,0,0,0.12);`;
      if (normalizedCodeLines.title) {
        const hdr = document.createElement("div");
        hdr.style.cssText = "font-size:9.5px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;opacity:0.62;margin-bottom:4px;";
        hdr.textContent = normalizedCodeLines.title;
        codeEl.appendChild(hdr);
      }
      codeRows = normalizedCodeLines.lines.slice(0, 7).map((ln, idx) => {
        const row = document.createElement("div");
        row.style.cssText = "padding:1.5px 6px;border-radius:5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:background 0.15s;";
        row.textContent = `${idx + 1}. ${ln}`;
        codeEl.appendChild(row);
        return row;
      });
      codeNoteEl = document.createElement("div");
      codeNoteEl.style.cssText = "margin-top:4px;font-size:10px;font-weight:700;color:#2563EB;display:none;";
      codeEl.appendChild(codeNoteEl);
      applyCodeTheme();
      host.appendChild(codeEl);
    }
    const setCodeLine = (idx, note) => {
      if (!codeEl) return;
      codeEl.style.display = (host.clientWidth || 640) < 580 ? "none" : "block";
      codeRows.forEach((row, i) => {
        const act = i === idx;
        row.style.background = act ? isDark ? "rgba(59,130,246,0.28)" : "rgba(37,99,235,0.12)" : "transparent";
        row.style.fontWeight = act ? "800" : "500";
        row.style.opacity = act ? "1" : "0.68";
      });
      if (codeNoteEl) {
        if (note) {
          codeNoteEl.textContent = `\u2192 ${note}`;
          codeNoteEl.style.display = "block";
          codeNoteEl.style.color = isDark ? "#60A5FA" : "#2563EB";
        } else {
          codeNoteEl.style.display = "none";
        }
      }
    };
    const overlaySvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    overlaySvg.setAttribute("data-threeviz-el", "1");
    overlaySvg.setAttribute("data-threeviz-overlay", "1");
    overlaySvg.setAttribute("preserveAspectRatio", "none");
    overlaySvg.style.cssText = "position:absolute;inset:0;width:100%;height:100%;max-width:none;max-height:none;pointer-events:none;z-index:3;overflow:visible;";
    host.appendChild(overlaySvg);
    const labelLayer = document.createElement("div");
    labelLayer.setAttribute("data-threeviz-el", "1");
    labelLayer.style.cssText = "position:absolute;inset:0;pointer-events:none;z-index:4;";
    host.appendChild(labelLayer);
    let activeCallouts = [];
    const _box = new Box3();
    const _vec = new Vector3();
    const renderCallouts = () => {
      overlaySvg.innerHTML = "";
      labelLayer.innerHTML = "";
      if (!activeCallouts.length) return;
      const w = host.clientWidth || initW;
      const h = host.clientHeight || initH;
      overlaySvg.setAttribute("viewBox", `0 0 ${w} ${h}`);
      root.updateMatrixWorld(true);
      camera.updateMatrixWorld(true);
      const isNarrow = w < 620;
      const sideSafe = 14;
      const topSafe = isCinemaShell ? 76 : Math.max(isNarrow ? 64 : 50, (hudBar.offsetHeight || 0) + 12);
      const bottomSafe = isCinemaShell ? 112 : 44;
      const items = [];
      for (const c of activeCallouts.slice(0, 2)) {
        const entry = partMap.get(c.partId);
        if (!entry) continue;
        if (entry.anchor) {
          _vec.set(entry.anchor[0], entry.anchor[1], entry.anchor[2]);
        } else {
          _box.setFromObject(entry.object);
          if (_box.isEmpty()) continue;
          _box.getCenter(_vec);
          _vec.y = _box.max.y;
        }
        _vec.project(camera);
        if (_vec.z < -1 || _vec.z > 1) continue;
        const ax = (_vec.x * 0.5 + 0.5) * w;
        const ay = (-_vec.y * 0.5 + 0.5) * h;
        const maxPillW = Math.max(120, Math.round(w - sideSafe * 2 - 4));
        const pill = document.createElement("div");
        pill.style.cssText = `position:absolute;padding:5px 11px;border-radius:999px;font-family:Inter,system-ui,sans-serif;font-size:${isNarrow ? 10.5 : 12}px;font-weight:700;white-space:nowrap;max-width:${maxPillW}px;overflow:hidden;text-overflow:ellipsis;box-sizing:border-box;background:${isDark ? "rgba(15,23,42,0.92)" : "rgba(255,255,255,0.96)"};color:${isDark ? "#F8FAFC" : "#0F172A"};border:1px solid ${isDark ? "rgba(255,255,255,0.16)" : "rgba(15,23,42,0.12)"};box-shadow:0 6px 20px rgba(0,0,0,${isDark ? "0.38" : "0.10"});visibility:hidden;`;
        pill.textContent = c.label;
        labelLayer.appendChild(pill);
        const rect = pill.getBoundingClientRect();
        const pw = Math.min(maxPillW, Math.ceil(rect.width || pill.offsetWidth || 130));
        const ph = Math.ceil(rect.height || pill.offsetHeight || 28);
        const onLeft = ax > w * 0.56;
        const x = Math.max(sideSafe, Math.min(w - pw - sideSafe - 2, onLeft ? ax - pw - 24 : ax + 24));
        const y = Math.max(topSafe, Math.min(h - ph - bottomSafe, ay - ph - 24));
        items.push({ ax, ay, x, y, pw, ph, spec: c, pill });
      }
      for (let i = 0; i < items.length; i++) {
        for (let j = i + 1; j < items.length; j++) {
          const a = items[i];
          const b = items[j];
          const ox = Math.min(a.x + a.pw, b.x + b.pw) - Math.max(a.x, b.x) + 12;
          const oy = Math.min(a.y + a.ph, b.y + b.ph) - Math.max(a.y, b.y) + 12;
          if (ox > 0 && oy > 0) {
            b.y = Math.min(h - b.ph - bottomSafe, a.y + a.ph + 12);
          }
        }
      }
      for (const item of items) {
        const col = hexToCss(resolveAccentHex(item.spec.accent));
        const ex = item.ax < item.x ? item.x : item.ax > item.x + item.pw ? item.x + item.pw : item.x + item.pw * 0.5;
        const ey = item.y + item.ph * 0.5;
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute("d", `M${item.ax.toFixed(1)},${item.ay.toFixed(1)} L${ex.toFixed(1)},${ey.toFixed(1)}`);
        path.setAttribute("fill", "none");
        path.setAttribute("stroke", isDark ? "rgba(226,232,240,0.45)" : "rgba(15,23,42,0.35)");
        path.setAttribute("stroke-width", "1.3");
        overlaySvg.appendChild(path);
        const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        dot.setAttribute("cx", item.ax.toFixed(1));
        dot.setAttribute("cy", item.ay.toFixed(1));
        dot.setAttribute("r", "3.8");
        dot.setAttribute("fill", col);
        overlaySvg.appendChild(dot);
        item.pill.style.left = `${Math.round(item.x)}px`;
        item.pill.style.top = `${Math.round(item.y)}px`;
        item.pill.style.visibility = "visible";
      }
    };
    let userOrbiting = false;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    const spherical = new Spherical();
    const offset = new Vector3();
    const renderNow = () => {
      renderer.render(scene, camera);
      renderCallouts();
    };
    if (!isCinemaShell) {
      const hint = document.createElement("div");
      hint.setAttribute("data-threeviz-el", "1");
      hint.setAttribute("data-cad3d-orbit-hint", "1");
      hint.style.cssText = `position:absolute;left:12px;bottom:10px;padding:3px 8px;border-radius:999px;font-size:10px;font-weight:600;pointer-events:none;z-index:4;opacity:0.76;background:${isDark ? "rgba(15,23,42,0.72)" : "rgba(255,255,255,0.86)"};color:${isDark ? "#CBD5E1" : "#475569"};border:1px solid ${isDark ? "rgba(255,255,255,0.12)" : "rgba(15,23,42,0.10)"};`;
      hint.textContent = "K\xE9o xoay 3D \xB7 Cu\u1ED9n zoom";
      host.appendChild(hint);
    }
    canvas.style.cursor = "grab";
    canvas.style.touchAction = "none";
    canvas.addEventListener("pointerdown", (e) => {
      dragging = true;
      userOrbiting = true;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.style.cursor = "grabbing";
      canvas.setPointerCapture?.(e.pointerId);
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      offset.copy(camera.position).sub(camTarget);
      spherical.setFromVector3(offset);
      spherical.theta -= dx * 7e-3;
      spherical.phi = Math.max(0.22, Math.min(Math.PI * 0.48, spherical.phi - dy * 7e-3));
      offset.setFromSpherical(spherical);
      camera.position.copy(camTarget).add(offset);
      camera.lookAt(camTarget);
      renderNow();
    });
    canvas.addEventListener("pointerup", () => {
      dragging = false;
      canvas.style.cursor = "grab";
    });
    canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        userOrbiting = true;
        currentBaseZoom = Math.max(0.55, Math.min(2.2, currentBaseZoom * (e.deltaY > 0 ? 0.93 : 1.07)));
        updateProjection();
        renderNow();
      },
      { passive: false }
    );
    const built = typeof spec.build === "function" ? spec.build({
      stage: { scene, root, registerPart, addPart: registerPart, add: addObj, setCodeLine },
      THREE: three_exports,
      Cyber: primitives
    }) : void 0;
    const normalizedVariants = Array.isArray(spec.variants) ? spec.variants.slice(0, 4).map((v, i) => ({
      name: String(v.name || `v${i + 1}`),
      label: String(v.label || v.name || `Ch\u1EBF \u0111\u1ED9 ${i + 1}`),
      defaults: v.defaults && typeof v.defaults === "object" ? { ...v.defaults } : {}
    })) : [];
    const normalizedControls = Array.isArray(spec.controls) ? spec.controls.slice(0, 4).map((c, i) => ({
      id: String(c.id || `c${i + 1}`),
      label: String(c.label || c.id || `Th\xF4ng s\u1ED1 ${i + 1}`),
      min: num(c.min, 0),
      max: num(c.max, 100),
      step: num(c.step, 1),
      unit: String(c.unit || ""),
      defaultValue: num(c.defaultValue, 50)
    })) : [];
    let activeVariant = normalizedVariants[0]?.name || "default";
    const params = {};
    for (const c of normalizedControls) params[c.id] = c.defaultValue;
    if (normalizedVariants[0]?.defaults) Object.assign(params, normalizedVariants[0].defaults);
    const durationSec = Math.max(4, num(spec.durationSec, 14));
    const rawPhases = Array.isArray(spec.phases) ? spec.phases : [];
    const syncedStarts = typeof window !== "undefined" && Array.isArray(window.__SIM_PHASE_STARTS__) ? window.__SIM_PHASE_STARTS__ : null;
    const phases = rawPhases.map((ph, idx) => ({
      ...ph,
      at: syncedStarts && syncedStarts.length === rawPhases.length && Number.isFinite(syncedStarts[idx]) ? syncedStarts[idx] : num(ph.at, idx / Math.max(1, rawPhases.length))
    }));
    const setCameraImmediate = (pos, tgt, zoom = 1) => {
      camera.position.set(pos[0], pos[1], pos[2]);
      camTarget.set(tgt[0], tgt[1], tgt[2]);
      camera.lookAt(camTarget);
      currentBaseZoom = zoom;
      updateProjection();
    };
    let lastAppliedP = -1;
    const applyProgress = (p, forceCam = false) => {
      const t = Math.max(0, Math.min(1, Number(p) || 0));
      const changed = forceCam || lastAppliedP < 0 || Math.abs(t - lastAppliedP) > 2e-3;
      if (changed) userOrbiting = false;
      lastAppliedP = t;
      const timeSec = t * durationSec;
      if (phases.length > 0) {
        let idx = 0;
        for (let i = 0; i < phases.length; i++) if (t >= phases[i].at) idx = i;
        const cur = phases[idx];
        const prev = idx > 0 ? phases[idx - 1] : cur;
        if (spec.getTelemetry) {
          const dyn = spec.getTelemetry({ ...params }, activeVariant, t);
          if (Array.isArray(dyn) && dyn.length) setTelemetry(dyn);
        } else if (cur.telemetry) {
          setTelemetry(cur.telemetry);
        }
        if (cur.callouts) activeCallouts = cur.callouts;
        if (cur.codeLine !== void 0) setCodeLine(cur.codeLine, cur.codeNote);
        if (!userOrbiting) {
          const camA = prev.camera && cameras[prev.camera] || cameras.hero || Object.values(cameras)[0];
          const camB = cur.camera && cameras[cur.camera] || camA;
          const alpha = idx === 0 ? 1 : Math.min(1, (t - cur.at) / 0.12);
          const s = alpha * alpha * (3 - 2 * alpha);
          setCameraImmediate(
            [
              camA.position[0] + (camB.position[0] - camA.position[0]) * s,
              camA.position[1] + (camB.position[1] - camA.position[1]) * s,
              camA.position[2] + (camB.position[2] - camA.position[2]) * s
            ],
            [
              camA.target[0] + (camB.target[0] - camA.target[0]) * s,
              camA.target[1] + (camB.target[1] - camA.target[1]) * s,
              camA.target[2] + (camB.target[2] - camA.target[2]) * s
            ],
            (camA.zoom ?? 1) + ((camB.zoom ?? 1) - (camA.zoom ?? 1)) * s
          );
        }
      } else if (!userOrbiting) {
        const hero = cameras.hero || Object.values(cameras)[0];
        setCameraImmediate(hero.position, hero.target, hero.zoom ?? 1);
      }
      if (built && typeof built.onSeek === "function") {
        built.onSeek(t, timeSec, { ...params }, activeVariant);
      }
      renderNow();
    };
    const SURFACE_BG_HEX = {
      white: 16317180,
      light: 16317180,
      cream: 16184816,
      dark: 1118999,
      navy: 725538
    };
    const setTheme = (next, customBgHex) => {
      isDark = next === "dark" || next === "navy";
      const hexNum = typeof customBgHex === "string" && /^#?[0-9a-f]{6}$/i.test(customBgHex.trim()) ? parseInt(customBgHex.trim().replace(/^#/, ""), 16) : SURFACE_BG_HEX[next] ?? (isDark ? 1118999 : 16317180);
      scene.background = new Color(hexNum);
      hemi.intensity = isDark ? 0.85 : 1.05;
      rimLight.intensity = isDark ? 0.85 : 0.45;
      for (const fn of themeListeners) fn(isDark);
      applyCodeTheme();
      if (lastTelemetry.length && !isCinemaShell) setTelemetry(lastTelemetry);
      renderNow();
    };
    const getMeta = () => ({
      is3d: true,
      title: spec.title || "",
      theme: isDark ? "dark" : "light",
      variants: normalizedVariants,
      activeVariant,
      controls: normalizedControls,
      params: { ...params },
      inferredCount: 0
    });
    const publishMeta = () => postToParent({ type: "sim:meta", ...getMeta() });
    if (typeof ResizeObserver !== "undefined") {
      new ResizeObserver(() => {
        updateProjection();
        renderNow();
      }).observe(host);
    }
    if (typeof window !== "undefined") {
      window.__SIM_CTRL__ = {
        setTheme,
        resetCamera: () => {
          userOrbiting = false;
          applyProgress(lastAppliedP >= 0 ? lastAppliedP : 0.85, true);
        },
        setVariant: (name) => {
          const found = normalizedVariants.find((v) => v.name === name);
          if (!found) return;
          activeVariant = found.name;
          if (found.defaults) Object.assign(params, found.defaults);
          applyProgress(lastAppliedP >= 0 ? lastAppliedP : 0.85, false);
          publishMeta();
        },
        setParam: (id, value) => {
          params[id] = value;
          applyProgress(lastAppliedP >= 0 ? lastAppliedP : 0.85, false);
        },
        getMeta
      };
      window.addEventListener("message", (ev) => {
        const msg = ev.data;
        if (!msg || typeof msg !== "object") return;
        if (msg.type === "sim:setTheme" && (msg.theme === "light" || msg.theme === "dark" || msg.theme === "white" || msg.theme === "navy" || msg.theme === "cream")) {
          setTheme(msg.theme, typeof msg.bgHex === "string" ? msg.bgHex : void 0);
        } else if (msg.type === "sim:resetCamera") {
          userOrbiting = false;
          applyProgress(lastAppliedP >= 0 ? lastAppliedP : 0.85, true);
        } else if (msg.type === "sim:setVariant" && typeof msg.variant === "string") {
          const found = normalizedVariants.find((v) => v.name === msg.variant);
          if (found) {
            activeVariant = found.name;
            if (found.defaults) Object.assign(params, found.defaults);
            applyProgress(lastAppliedP >= 0 ? lastAppliedP : 0.85, false);
            publishMeta();
          }
        } else if (msg.type === "sim:setParam" && typeof msg.id === "string") {
          params[msg.id] = msg.value;
          applyProgress(lastAppliedP >= 0 ? lastAppliedP : 0.85, false);
        } else if (msg.type === "sim:requestMeta") {
          publishMeta();
        }
      });
    }
    updateProjection();
    applyProgress(0.85, true);
    publishMeta();
    return { setProgress: (p) => applyProgress(p, false), setTheme, getMeta };
  }
  var Cyber3DVizApi = {
    version: "1.0.0",
    ACCENT_HEX,
    assemble
  };
  globalThis.Cyber3DViz = Cyber3DVizApi;
  var cyber3d_entry_default = Cyber3DVizApi;
})();
