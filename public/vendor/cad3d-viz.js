/*!
 * Cad3DViz v1.0 — Offline 3D Physical CAD & Volumetric GLSL Engine for AI Lecture Video Studio
 * Adapted from github.com/Aaryan1524/Visualize (Engine A, MIT License © 2026 Aaryan).
 * Runs on local window.THREE (r149+), deterministic window.__seek(p), preserveDrawingBuffer:true.
 */
(() => {
  var __defProp = Object.defineProperty;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);

  // three-global:three
  var three_exports = {};
  __export(three_exports, {
    ACESFilmicToneMapping: () => ACESFilmicToneMapping,
    AdditiveBlending: () => AdditiveBlending,
    AmbientLight: () => AmbientLight,
    BackSide: () => BackSide,
    Box2: () => Box2,
    Box3: () => Box3,
    BoxGeometry: () => BoxGeometry,
    BufferAttribute: () => BufferAttribute,
    BufferGeometry: () => BufferGeometry,
    CanvasTexture: () => CanvasTexture,
    CatmullRomCurve3: () => CatmullRomCurve3,
    CircleGeometry: () => CircleGeometry,
    ClampToEdgeWrapping: () => ClampToEdgeWrapping,
    Color: () => Color,
    ConeGeometry: () => ConeGeometry,
    CubicBezierCurve3: () => CubicBezierCurve3,
    Curve: () => Curve,
    CylinderGeometry: () => CylinderGeometry,
    DataTexture: () => DataTexture,
    DirectionalLight: () => DirectionalLight,
    DoubleSide: () => DoubleSide,
    EdgesGeometry: () => EdgesGeometry,
    Euler: () => Euler,
    ExtrudeGeometry: () => ExtrudeGeometry,
    Float32BufferAttribute: () => Float32BufferAttribute,
    FrontSide: () => FrontSide,
    Group: () => Group,
    HalfFloatType: () => HalfFloatType,
    HemisphereLight: () => HemisphereLight,
    IcosahedronGeometry: () => IcosahedronGeometry,
    InstancedMesh: () => InstancedMesh,
    LatheGeometry: () => LatheGeometry,
    Line: () => Line,
    Line3: () => Line3,
    LineBasicMaterial: () => LineBasicMaterial,
    LineCurve3: () => LineCurve3,
    LineLoop: () => LineLoop,
    LineSegments: () => LineSegments,
    LinearFilter: () => LinearFilter,
    LinearMipmapLinearFilter: () => LinearMipmapLinearFilter,
    MathUtils: () => MathUtils,
    Matrix4: () => Matrix4,
    Mesh: () => Mesh,
    MeshBasicMaterial: () => MeshBasicMaterial,
    MeshPhysicalMaterial: () => MeshPhysicalMaterial,
    MeshStandardMaterial: () => MeshStandardMaterial,
    NearestFilter: () => NearestFilter,
    NormalBlending: () => NormalBlending,
    Object3D: () => Object3D,
    OrthographicCamera: () => OrthographicCamera,
    PCFSoftShadowMap: () => PCFSoftShadowMap,
    PMREMGenerator: () => PMREMGenerator,
    Path: () => Path,
    PerspectiveCamera: () => PerspectiveCamera,
    Plane: () => Plane,
    PlaneGeometry: () => PlaneGeometry,
    PointLight: () => PointLight,
    Points: () => Points,
    PointsMaterial: () => PointsMaterial,
    QuadraticBezierCurve3: () => QuadraticBezierCurve3,
    Quaternion: () => Quaternion,
    RGBAFormat: () => RGBAFormat,
    RepeatWrapping: () => RepeatWrapping,
    RingGeometry: () => RingGeometry,
    SRGBColorSpace: () => SRGBColorSpace,
    Scene: () => Scene,
    ShaderMaterial: () => ShaderMaterial,
    ShadowMaterial: () => ShadowMaterial,
    Shape: () => Shape,
    SphereGeometry: () => SphereGeometry,
    Spherical: () => Spherical,
    Sprite: () => Sprite,
    SpriteMaterial: () => SpriteMaterial,
    Texture: () => Texture,
    TorusGeometry: () => TorusGeometry,
    TubeGeometry: () => TubeGeometry,
    UnsignedByteType: () => UnsignedByteType,
    Vector2: () => Vector2,
    Vector3: () => Vector3,
    WebGLRenderTarget: () => WebGLRenderTarget,
    WebGLRenderer: () => WebGLRenderer,
    default: () => three_default,
    sRGBEncoding: () => sRGBEncoding
  });
  var T = (typeof window !== "undefined" ? window : globalThis).THREE;
  var three_default = T;
  var Scene = T.Scene;
  var Group = T.Group;
  var Object3D = T.Object3D;
  var Mesh = T.Mesh;
  var Sprite = T.Sprite;
  var Points = T.Points;
  var Line = T.Line;
  var LineLoop = T.LineLoop;
  var LineSegments = T.LineSegments;
  var InstancedMesh = T.InstancedMesh;
  var Box3 = T.Box3;
  var Box2 = T.Box2;
  var Euler = T.Euler;
  var MathUtils = T.MathUtils;
  var Spherical = T.Spherical;
  var Plane = T.Plane;
  var Line3 = T.Line3;
  var LineCurve3 = T.LineCurve3;
  var CubicBezierCurve3 = T.CubicBezierCurve3;
  var QuadraticBezierCurve3 = T.QuadraticBezierCurve3;
  var CircleGeometry = T.CircleGeometry;
  var RingGeometry = T.RingGeometry;
  var IcosahedronGeometry = T.IcosahedronGeometry;
  var Texture = T.Texture;
  var ClampToEdgeWrapping = T.ClampToEdgeWrapping;
  var NearestFilter = T.NearestFilter;
  var BufferGeometry = T.BufferGeometry;
  var BufferAttribute = T.BufferAttribute;
  var Float32BufferAttribute = T.Float32BufferAttribute;
  var BoxGeometry = T.BoxGeometry;
  var PlaneGeometry = T.PlaneGeometry;
  var SphereGeometry = T.SphereGeometry;
  var CylinderGeometry = T.CylinderGeometry;
  var ConeGeometry = T.ConeGeometry;
  var TorusGeometry = T.TorusGeometry;
  var TubeGeometry = T.TubeGeometry;
  var LatheGeometry = T.LatheGeometry;
  var ExtrudeGeometry = T.ExtrudeGeometry;
  var EdgesGeometry = T.EdgesGeometry;
  var Shape = T.Shape;
  var Path = T.Path;
  var CatmullRomCurve3 = T.CatmullRomCurve3;
  var Curve = T.Curve;
  var Vector2 = T.Vector2;
  var Vector3 = T.Vector3;
  var Matrix4 = T.Matrix4;
  var Quaternion = T.Quaternion;
  var Color = T.Color;
  var CanvasTexture = T.CanvasTexture;
  var DataTexture = T.DataTexture;
  var MeshStandardMaterial = T.MeshStandardMaterial;
  var MeshPhysicalMaterial = T.MeshPhysicalMaterial;
  var MeshBasicMaterial = T.MeshBasicMaterial;
  var LineBasicMaterial = T.LineBasicMaterial;
  var ShaderMaterial = T.ShaderMaterial;
  var ShadowMaterial = T.ShadowMaterial;
  var PointsMaterial = T.PointsMaterial;
  var SpriteMaterial = T.SpriteMaterial;
  var DirectionalLight = T.DirectionalLight;
  var HemisphereLight = T.HemisphereLight;
  var AmbientLight = T.AmbientLight;
  var PointLight = T.PointLight;
  var OrthographicCamera = T.OrthographicCamera;
  var PerspectiveCamera = T.PerspectiveCamera;
  var WebGLRenderer = T.WebGLRenderer;
  var WebGLRenderTarget = T.WebGLRenderTarget;
  var PMREMGenerator = T.PMREMGenerator;
  var FrontSide = T.FrontSide;
  var BackSide = T.BackSide;
  var DoubleSide = T.DoubleSide;
  var PCFSoftShadowMap = T.PCFSoftShadowMap;
  var ACESFilmicToneMapping = T.ACESFilmicToneMapping;
  var SRGBColorSpace = T.SRGBColorSpace;
  var sRGBEncoding = T.sRGBEncoding;
  var HalfFloatType = T.HalfFloatType;
  var RepeatWrapping = T.RepeatWrapping;
  var LinearFilter = T.LinearFilter;
  var LinearMipmapLinearFilter = T.LinearMipmapLinearFilter;
  var RGBAFormat = T.RGBAFormat;
  var UnsignedByteType = T.UnsignedByteType;
  var AdditiveBlending = T.AdditiveBlending;
  var NormalBlending = T.NormalBlending;

  // three-addon:OrbitControls
  var OrbitControls = class {
    constructor(camera, domElement) {
      this.camera = camera;
      this.domElement = domElement || null;
      this.target = new Vector3();
      this.enabled = true;
      this.enableDamping = true;
      this.dampingFactor = 0.14;
      this.enableRotate = true;
      this.enableZoom = true;
      this.enablePan = true;
      this.screenSpacePanning = true;
      this.rotateSpeed = 0.46;
      this.zoomSpeed = 1;
      this.panSpeed = 0.85;
      this.minZoom = 0.45;
      this.maxZoom = 4.2;
      this.minDistance = 1.5;
      this.maxDistance = 50;
      this.maxPolarAngle = Math.PI * 0.88;
      this.minPolarAngle = Math.PI * 0.06;
      this._listeners = { start: /* @__PURE__ */ new Set(), change: /* @__PURE__ */ new Set(), end: /* @__PURE__ */ new Set() };
      this._dragging = false;
      this._mode = "none";
      this._pointerId = null;
      this._lastX = 0;
      this._lastY = 0;
      this._dTheta = 0;
      this._dPhi = 0;
      this._dPan = new Vector3();
      this._dScale = 1;
      this._offset = new Vector3();
      this._spherical = new Spherical();
      this._onPointerDown = (e) => {
        if (!this.enabled || !this.domElement) return;
        if (e.pointerType === "mouse" && e.button !== 0 && e.button !== 2) return;
        this._dragging = true;
        this._pointerId = e.pointerId;
        this._lastX = e.clientX;
        this._lastY = e.clientY;
        this._mode = (e.button === 2 || e.shiftKey) && this.enablePan ? "pan" : "rotate";
        try {
          this.domElement.setPointerCapture?.(e.pointerId);
        } catch {
        }
        this._emit("start");
      };
      this._onPointerMove = (e) => {
        if (!this.enabled || !this._dragging) return;
        if (this._pointerId !== null && e.pointerId !== this._pointerId) return;
        const dx = e.clientX - this._lastX;
        const dy = e.clientY - this._lastY;
        this._lastX = e.clientX;
        this._lastY = e.clientY;
        if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return;
        const rect = this.domElement.getBoundingClientRect();
        const h = Math.max(120, rect.height || this.domElement.clientHeight || 400);
        if (this._mode === "rotate" && this.enableRotate) {
          this._dTheta -= 2 * Math.PI * dx / h * this.rotateSpeed;
          this._dPhi -= 2 * Math.PI * dy / h * this.rotateSpeed;
          this._emit("change");
        } else if (this._mode === "pan" && this.enablePan) {
          const dist = this.camera.position.distanceTo(this.target) || 10;
          const scale = this.camera.isOrthographicCamera ? (this.camera.top - this.camera.bottom) / Math.max(0.1, this.camera.zoom) / h : 2 * dist * Math.tan((this.camera.fov || 35) * Math.PI / 360) / h;
          const right = new Vector3().setFromMatrixColumn(this.camera.matrix, 0);
          const up = new Vector3().setFromMatrixColumn(this.camera.matrix, 1);
          this._dPan.addScaledVector(right, -dx * scale * this.panSpeed);
          this._dPan.addScaledVector(up, dy * scale * this.panSpeed);
          this._emit("change");
        }
      };
      this._onPointerUp = (e) => {
        if (!this._dragging) return;
        if (this._pointerId !== null && e.pointerId !== this._pointerId) return;
        try {
          this.domElement?.releasePointerCapture?.(e.pointerId);
        } catch {
        }
        this._dragging = false;
        this._mode = "none";
        this._pointerId = null;
        this._emit("end");
      };
      this._onWheel = (e) => {
        if (!this.enabled || !this.enableZoom) return;
        e.preventDefault();
        const factor = Math.pow(0.95, Math.sign(e.deltaY) * Math.min(3, Math.max(1, Math.abs(e.deltaY) / 80)) * this.zoomSpeed);
        this._dScale *= factor;
        this._emit("start");
        this._emit("change");
        this._emit("end");
      };
      this._onContextMenu = (e) => {
        if (this.enabled && this.enablePan) e.preventDefault();
      };
      if (this.domElement) {
        this.domElement.addEventListener("pointerdown", this._onPointerDown);
        window.addEventListener("pointermove", this._onPointerMove);
        window.addEventListener("pointerup", this._onPointerUp);
        window.addEventListener("pointercancel", this._onPointerUp);
        this.domElement.addEventListener("wheel", this._onWheel, { passive: false });
        this.domElement.addEventListener("contextmenu", this._onContextMenu);
      }
    }
    _emit(type) {
      const set = this._listeners[type];
      if (!set) return;
      for (const fn of set) {
        try {
          fn({ type, target: this });
        } catch {
        }
      }
    }
    addEventListener(type, fn) {
      if (this._listeners[type] && typeof fn === "function") this._listeners[type].add(fn);
    }
    removeEventListener(type, fn) {
      if (this._listeners[type]) this._listeners[type].delete(fn);
    }
    clearVelocity() {
      this._dTheta = 0;
      this._dPhi = 0;
      this._dPan.set(0, 0, 0);
      this._dScale = 1;
      this._dragging = false;
      this._mode = "none";
      this._pointerId = null;
    }
    update() {
      const k = this.enableDamping ? Math.max(0.08, Math.min(1, this.dampingFactor * 2.2)) : 1;
      const hasMotion = Math.abs(this._dTheta) > 1e-5 || Math.abs(this._dPhi) > 1e-5 || this._dPan.lengthSq() > 1e-7 || Math.abs(this._dScale - 1) > 1e-4;
      if (hasMotion) {
        if (this._dPan.lengthSq() > 1e-7) {
          const stepPan = this._dPan.clone().multiplyScalar(k);
          this.target.add(stepPan);
          this.camera.position.add(stepPan);
          this._dPan.multiplyScalar(1 - k);
          if (this._dPan.lengthSq() < 1e-7) this._dPan.set(0, 0, 0);
        }
        this._offset.copy(this.camera.position).sub(this.target);
        this._spherical.setFromVector3(this._offset);
        const stepTheta = this._dTheta * k;
        const stepPhi = this._dPhi * k;
        this._spherical.theta += stepTheta;
        this._spherical.phi = Math.max(
          this.minPolarAngle,
          Math.min(this.maxPolarAngle, this._spherical.phi + stepPhi)
        );
        this._spherical.makeSafe();
        if (Math.abs(this._dScale - 1) > 1e-4) {
          const stepScale = 1 + (this._dScale - 1) * k;
          if (this.camera.isOrthographicCamera) {
            this.camera.zoom = Math.max(this.minZoom, Math.min(this.maxZoom, this.camera.zoom * stepScale));
            this.camera.updateProjectionMatrix();
          } else {
            this._spherical.radius = Math.max(
              this.minDistance,
              Math.min(this.maxDistance, this._spherical.radius / Math.max(0.2, stepScale))
            );
          }
          this._dScale = 1 + (this._dScale - 1) * (1 - k);
          if (Math.abs(this._dScale - 1) < 1e-4) this._dScale = 1;
        }
        this._offset.setFromSpherical(this._spherical);
        this.camera.position.copy(this.target).add(this._offset);
        this._dTheta *= 1 - k;
        this._dPhi *= 1 - k;
        if (Math.abs(this._dTheta) < 1e-5) this._dTheta = 0;
        if (Math.abs(this._dPhi) < 1e-5) this._dPhi = 0;
      }
      this.camera.lookAt(this.target);
      this.camera.updateMatrixWorld(true);
      return hasMotion;
    }
    dispose() {
      if (this.domElement) {
        this.domElement.removeEventListener("pointerdown", this._onPointerDown);
        this.domElement.removeEventListener("wheel", this._onWheel);
        this.domElement.removeEventListener("contextmenu", this._onContextMenu);
      }
      window.removeEventListener("pointermove", this._onPointerMove);
      window.removeEventListener("pointerup", this._onPointerUp);
      window.removeEventListener("pointercancel", this._onPointerUp);
      this._listeners.start.clear();
      this._listeners.change.clear();
      this._listeners.end.clear();
    }
  };

  // three-addon:RoundedBoxGeometry
  var RoundedBoxGeometry = class extends ExtrudeGeometry {
    constructor(w = 1, h = 1, d = 1, segments = 3, radius = 0.05) {
      const r = Math.max(5e-4, Math.min(radius, Math.min(w, h, d) * 0.42));
      const iw = Math.max(1e-3, w - 2 * r);
      const ih = Math.max(1e-3, h - 2 * r);
      const id = Math.max(1e-3, d - 2 * r);
      const shape = new Shape();
      const hw = iw / 2, hh = ih / 2;
      shape.moveTo(-hw, -hh);
      shape.lineTo(hw, -hh);
      shape.lineTo(hw, hh);
      shape.lineTo(-hw, hh);
      shape.closePath();
      super(shape, {
        depth: id,
        bevelEnabled: true,
        bevelSegments: Math.max(1, Math.min(4, segments)),
        steps: 1,
        bevelSize: r,
        bevelThickness: r,
        curveSegments: Math.max(2, segments)
      });
      this.center();
      this.computeVertexNormals();
    }
  };

  // three-pp-stub:three/examples/jsm/postprocessing/EffectComposer.js
  var EffectComposer = class {
    addPass() {
    }
    setPixelRatio() {
    }
    setSize() {
    }
    render() {
    }
    dispose() {
    }
  };

  // three-pp-stub:three/examples/jsm/postprocessing/RenderPass.js
  var RenderPass = class {
  };

  // three-pp-stub:three/examples/jsm/postprocessing/GTAOPass.js
  var GTAOPass = class {
    updateGtaoMaterial() {
    }
    updatePdMaterial() {
    }
    dispose() {
    }
  };
  __publicField(GTAOPass, "OUTPUT", { Default: 0 });

  // three-pp-stub:three/examples/jsm/postprocessing/OutputPass.js
  var OutputPass = class {
    dispose() {
    }
  };

  // Users/nguyenletruong/.gemini/antigravity/brain/3de09570-ef25-4cd5-8e81-e093440a03f2/scratch/Aaryan1524-Visualize/src/studio/engine-a-detail.ts
  var rawBufferCache = /* @__PURE__ */ new Map();
  var textureCache = /* @__PURE__ */ new Map();
  function createByteTexture(data, size, repeatX, repeatY) {
    const tex = new DataTexture(data, size, size, RGBAFormat);
    tex.wrapS = RepeatWrapping;
    tex.wrapT = RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.magFilter = LinearFilter;
    tex.minFilter = LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;
    return tex;
  }
  function getOrSynthesizeRawBuffers(finish) {
    const existing = rawBufferCache.get(finish);
    if (existing) return existing;
    const size = 128;
    const bump = new Uint8Array(size * size * 4);
    const rough = new Uint8Array(size * size * 4);
    const writePx = (idx, bVal, rVal) => {
      const b = Math.max(0, Math.min(255, Math.round(bVal)));
      const r = Math.max(0, Math.min(255, Math.round(rVal)));
      const o = idx * 4;
      bump[o] = b;
      bump[o + 1] = b;
      bump[o + 2] = b;
      bump[o + 3] = 255;
      rough[o] = r;
      rough[o + 1] = r;
      rough[o + 2] = r;
      rough[o + 3] = 255;
    };
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = y * size + x;
        const u = x / size;
        const v = y / size;
        if (finish === "carbon") {
          const cell = 16;
          const cx = Math.floor(x / (cell / 2));
          const cy = Math.floor(y / (cell / 2));
          const fx = x % (cell / 2) / (cell / 2);
          const fy = y % (cell / 2) / (cell / 2);
          const phase = (cx + cy) % 4;
          const isWarp = phase < 2;
          const crown = isWarp ? Math.sin(fx * Math.PI) * (0.78 + 0.22 * Math.sin(fy * Math.PI)) : Math.sin(fy * Math.PI) * (0.78 + 0.22 * Math.sin(fx * Math.PI));
          const bVal = 70 + crown * 175;
          const rVal = isWarp ? 82 + (1 - crown) * 58 : 138 + (1 - crown) * 52;
          writePx(idx, bVal, rVal);
        } else if (finish === "brushed") {
          const rowHash = Math.sin(y * 12.9898 + 4.1414) * 43758.5453;
          const rowNoise = rowHash - Math.floor(rowHash);
          const fineWave = 0.5 + 0.5 * Math.sin(u * Math.PI * 6 + rowNoise * 6.28318);
          const streak = 0.65 * rowNoise + 0.35 * fineWave;
          writePx(idx, 108 + streak * 44, 96 + (1 - streak) * 62);
        } else if (finish === "hexMesh") {
          const cols = 8;
          const rows = 8;
          const gx = u * cols;
          const gy = v * rows;
          const row = Math.floor(gy);
          const lx = (gx + (row % 2 ? 0.5 : 0)) % 1 - 0.5;
          const ly = gy % 1 - 0.5;
          const dist = Math.max(Math.abs(lx) * 1.12, Math.abs(ly) * 0.96 + Math.abs(lx) * 0.54);
          const hole = dist < 0.34 ? 0 : Math.min(1, (dist - 0.34) / 0.1);
          writePx(idx, 36 + hole * 204, 215 - hole * 110);
        } else if (finish === "panelSeams") {
          const seamU = Math.min(u, 1 - u);
          const seamV = Math.min(v, 1 - v);
          const d = Math.min(seamU, seamV);
          const groove = d < 0.018 ? d / 0.018 : 1;
          const cornerD = Math.hypot(
            Math.min(Math.abs(u - 0.06), Math.abs(u - 0.94)),
            Math.min(Math.abs(v - 0.06), Math.abs(v - 0.94))
          );
          const rivet = cornerD < 0.018 ? 0.55 : 1;
          const h = groove * rivet;
          writePx(idx, 40 + h * 195, 195 - h * 75);
        } else if (finish === "woodGrain") {
          const ring = Math.sin((v * 26 + 0.14 * Math.sin(u * Math.PI * 4)) * Math.PI);
          const fineFiber = Math.sin(v * 112 + u * 6.28318) * 0.25;
          const grain = 0.5 + 0.36 * ring + 0.14 * fineFiber;
          writePx(idx, 92 + grain * 105, 132 + (1 - grain) * 66);
        } else if (finish === "lacquer") {
          const micro = 0.5 + 0.5 * Math.sin(u * 24 + v * 18);
          writePx(idx, 126 + micro * 4, 24 + micro * 10);
        } else if (finish === "felt") {
          const h1 = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
          const n1 = h1 - Math.floor(h1);
          const h2 = Math.sin((x + 31) * 39.346 + (y + 17) * 11.135) * 24634.6345;
          const n2 = h2 - Math.floor(h2);
          const tuft = 0.6 * n1 + 0.4 * n2;
          writePx(idx, 64 + tuft * 156, 224 + (1 - tuft) * 28);
        } else if (finish === "castBronze") {
          const h1 = Math.sin(x * 19.19 + y * 47.73) * 43758.5453;
          const grit = h1 - Math.floor(h1);
          const dimple = 0.5 + 0.5 * Math.sin(u * 38) * Math.cos(v * 38);
          const val = 0.7 * grit + 0.3 * dimple;
          writePx(idx, 96 + val * 96, 86 + (1 - val) * 62);
        } else {
          const ch1 = Math.abs(u - 0.28) < 0.042;
          const ch2 = Math.abs(u - 0.5) < 0.036;
          const ch3 = Math.abs(u - 0.72) < 0.042;
          const diag = (v * 10 + (u < 0.5 ? u : 1 - u) * 2.2) % 1;
          const sipe = diag < 0.14 && u > 0.08 && u < 0.92;
          const isGroove = ch1 || ch2 || ch3 || sipe;
          writePx(idx, isGroove ? 38 : 222, isGroove ? 235 : 178);
        }
      }
    }
    const pair = { bump, rough, size };
    rawBufferCache.set(finish, pair);
    return pair;
  }
  function getSurfaceTextures(finish, repeatX = 4, repeatY = 4) {
    const key = `${finish}:${repeatX.toFixed(2)}:${repeatY.toFixed(2)}`;
    const cached = textureCache.get(key);
    if (cached) return cached;
    const raw = getOrSynthesizeRawBuffers(finish);
    const pair = {
      bumpMap: createByteTexture(raw.bump, raw.size, repeatX, repeatY),
      roughnessMap: createByteTexture(raw.rough, raw.size, repeatX, repeatY)
    };
    textureCache.set(key, pair);
    return pair;
  }
  function createSurfaceMaterial(tone = "clayLight", opts = {}) {
    const isGlass = Boolean(opts.glass);
    const isInferred = Boolean(opts.inferred);
    const usePhysical = isGlass || (opts.clearcoat ?? 0) > 0;
    const hex = opts.tintHex ?? MONOCHROME_TOKENS[tone];
    const isGraphite = tone === "graphite";
    const baseRough = opts.roughness ?? (isGlass ? 0.08 : isGraphite ? 0.48 : 0.62);
    const roughness = isInferred ? Math.max(baseRough, 0.58) : baseRough;
    const metalness = opts.metalness ?? (isGlass || isInferred ? 0.05 : isGraphite ? 0.24 : 0.1);
    let bumpMap = null;
    let roughnessMap = null;
    if (opts.finish) {
      const [rx, ry] = opts.repeat ?? [4, 4];
      const pair = getSurfaceTextures(opts.finish, rx, ry);
      bumpMap = pair.bumpMap;
      roughnessMap = pair.roughnessMap;
    }
    const baseOpacity = isInferred ? opts.opacity ?? 0.5 : isGlass ? opts.opacity ?? 0.34 : opts.opacity ?? 1;
    const baseTransparent = isGlass || isInferred || baseOpacity < 0.995;
    const common = {
      color: hex,
      roughness,
      metalness,
      bumpMap,
      bumpScale: opts.bumpScale ?? (opts.finish === "tread" ? 0.018 : 8e-3),
      roughnessMap,
      side: opts.side ?? FrontSide,
      transparent: baseTransparent,
      opacity: baseOpacity,
      depthWrite: !isGlass && !isInferred,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1
    };
    const mat = usePhysical ? new MeshPhysicalMaterial({
      ...common,
      clearcoat: opts.clearcoat ?? (isGlass ? 1 : 0),
      clearcoatRoughness: opts.clearcoatRoughness ?? (isGlass ? 0.06 : 0.16),
      reflectivity: isGlass ? 0.92 : 0.72
    }) : new MeshStandardMaterial(common);
    mat.userData.baseColorHex = hex;
    mat.userData.baseOpacity = baseOpacity;
    mat.userData.baseTransparent = baseTransparent;
    mat.userData.tone = tone;
    if (isGlass) {
      mat.userData.isGlass = true;
    }
    if (isInferred) {
      mat.userData.isInferred = true;
    }
    if (opts.lockColor) {
      mat.userData.lockColor = true;
    }
    return mat;
  }
  function createStudioSoftboxScene() {
    const envScene = new Scene();
    envScene.background = new Color(2632498);
    const box = new Mesh(
      new BoxGeometry(24, 16, 24),
      new MeshBasicMaterial({
        color: 3488066,
        side: BackSide
      })
    );
    envScene.add(box);
    const floor = new Mesh(
      new PlaneGeometry(24, 24),
      new MeshBasicMaterial({ color: 4935512 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -7.8;
    envScene.add(floor);
    const addSoftbox = (w, h, pos, lookAt, colorHex, intensity) => {
      const c = new Color(colorHex).multiplyScalar(intensity);
      const panel = new Mesh(
        new PlaneGeometry(w, h),
        new MeshBasicMaterial({ color: c, side: DoubleSide })
      );
      panel.position.set(...pos);
      panel.lookAt(...lookAt);
      envScene.add(panel);
    };
    addSoftbox(14, 2.2, [0, 7.6, 1.8], [0, 0, 0], 16775922, 3.6);
    addSoftbox(12, 1.4, [0, 7.4, -4.6], [0, 0, 0], 15266047, 2.2);
    addSoftbox(7.5, 5, [8.5, 4.2, 7.2], [0, 0, 0], 16774372, 2.4);
    addSoftbox(8, 4.8, [-9.2, 3, 5.2], [0, 0, 0], 14477567, 1.45);
    addSoftbox(11, 1.8, [-1.5, 4.8, -9.2], [0, 0, 0], 16774112, 2.1);
    return envScene;
  }
  function catmullRom1D(p0, p1, p2, p3, t) {
    const t2 = t * t;
    const t3 = t2 * t;
    return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  }
  function buildLoftedShellGeometry(opts) {
    const raw = opts.stations;
    if (!raw || raw.length < 2) {
      throw new RangeError("loftedShell requires at least 2 stations");
    }
    const ringCount = raw[0].points.length;
    if (ringCount < 2) {
      throw new RangeError("loftedShell requires at least 2 points per station");
    }
    for (let i = 1; i < raw.length; i++) {
      if (raw[i].points.length !== ringCount) {
        throw new RangeError(
          `loftedShell station ${i} has ${raw[i].points.length} points; expected ${ringCount}`
        );
      }
    }
    const closed = Boolean(opts.closed);
    const subs = Math.max(1, Math.round(opts.subdivisions ?? 4));
    const thickness = Math.max(0, opts.wallThickness ?? 0.04);
    const capEnds = opts.capEnds ?? true;
    const rings = [];
    const nRaw = raw.length;
    for (let i = 0; i < nRaw - 1; i++) {
      const s0 = raw[Math.max(0, i - 1)];
      const s1 = raw[i];
      const s2 = raw[i + 1];
      const s3 = raw[Math.min(nRaw - 1, i + 2)];
      const steps = i === nRaw - 2 ? subs : subs - 1;
      for (let k = 0; k <= steps; k++) {
        const t = k / subs;
        const x = s1.x + (s2.x - s1.x) * t;
        const pts = [];
        for (let j = 0; j < ringCount; j++) {
          const y = catmullRom1D(
            s0.points[j][0],
            s1.points[j][0],
            s2.points[j][0],
            s3.points[j][0],
            t
          );
          const z = catmullRom1D(
            s0.points[j][1],
            s1.points[j][1],
            s2.points[j][1],
            s3.points[j][1],
            t
          );
          pts.push([y, z]);
        }
        rings.push({ x, pts });
      }
    }
    const nRings = rings.length;
    const cols = closed ? ringCount + 1 : ringCount;
    const xMin = rings[0].x;
    const xSpan = Math.max(1e-4, rings[nRings - 1].x - xMin);
    const outerPos = [];
    const outerNorm = [];
    for (let r = 0; r < nRings; r++) {
      const ring = rings[r];
      const row = [];
      for (let c = 0; c < cols; c++) {
        const p = ring.pts[c % ringCount];
        row.push(new Vector3(ring.x, p[0], p[1]));
      }
      outerPos.push(row);
    }
    for (let r = 0; r < nRings; r++) {
      const rowN = [];
      const rPrev = Math.max(0, r - 1);
      const rNext = Math.min(nRings - 1, r + 1);
      for (let c = 0; c < cols; c++) {
        const cPrev = closed ? (c - 1 + ringCount) % ringCount : Math.max(0, c - 1);
        const cNext = closed ? (c + 1) % ringCount : Math.min(cols - 1, c + 1);
        const dU = outerPos[rNext][c].clone().sub(outerPos[rPrev][c]);
        const dV = outerPos[r][cNext].clone().sub(outerPos[r][cPrev]);
        const n = new Vector3().crossVectors(dV, dU);
        if (n.lengthSq() < 1e-10) n.set(0, 1, 0);
        else n.normalize();
        rowN.push(n);
      }
      outerNorm.push(rowN);
    }
    let outwardDot = 0;
    for (let r = 0; r < nRings; r++) {
      let cy = 0;
      let cz = 0;
      for (let c = 0; c < ringCount; c++) {
        cy += outerPos[r][c].y;
        cz += outerPos[r][c].z;
      }
      cy /= ringCount;
      cz /= ringCount;
      for (let c = 0; c < ringCount; c++) {
        const p = outerPos[r][c];
        const n = outerNorm[r][c];
        outwardDot += (p.y - cy) * n.y + (p.z - cz) * n.z;
      }
    }
    const flipOuter = outwardDot < 0;
    if (flipOuter) {
      for (let r = 0; r < nRings; r++) {
        for (let c = 0; c < cols; c++) {
          outerNorm[r][c].negate();
        }
      }
    }
    const positions = [];
    const uvs = [];
    const indices = [];
    const pushV = (v, u, w) => {
      const id = positions.length / 3;
      positions.push(v.x, v.y, v.z);
      uvs.push(u, w);
      return id;
    };
    const pushQuad = (a, b, c, d, flip = false) => {
      if (flip) {
        indices.push(a, d, b, b, d, c);
      } else {
        indices.push(a, b, d, b, c, d);
      }
    };
    const outerGrid = [];
    for (let r = 0; r < nRings; r++) {
      const u = (rings[r].x - xMin) / xSpan;
      const row = [];
      for (let c = 0; c < cols; c++) {
        const w = c / Math.max(1, cols - 1);
        row.push(pushV(outerPos[r][c], u, w));
      }
      outerGrid.push(row);
    }
    for (let r = 0; r < nRings - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        pushQuad(
          outerGrid[r][c],
          outerGrid[r + 1][c],
          outerGrid[r + 1][c + 1],
          outerGrid[r][c + 1],
          !flipOuter
        );
      }
    }
    if (thickness > 1e-4) {
      const innerPos = [];
      const innerGrid = [];
      for (let r = 0; r < nRings; r++) {
        const u = (rings[r].x - xMin) / xSpan;
        const pRow = [];
        const iRow = [];
        for (let c = 0; c < cols; c++) {
          const p = outerPos[r][c].clone().addScaledVector(outerNorm[r][c], -thickness);
          pRow.push(p);
          iRow.push(pushV(p, u, c / Math.max(1, cols - 1)));
        }
        innerPos.push(pRow);
        innerGrid.push(iRow);
      }
      for (let r = 0; r < nRings - 1; r++) {
        for (let c = 0; c < cols - 1; c++) {
          pushQuad(
            innerGrid[r][c],
            innerGrid[r + 1][c],
            innerGrid[r + 1][c + 1],
            innerGrid[r][c + 1],
            flipOuter
          );
        }
      }
      if (!closed) {
        for (const edgeCol of [0, cols - 1]) {
          const isFirst = edgeCol === 0;
          const rimOut = [];
          const rimIn = [];
          for (let r = 0; r < nRings; r++) {
            const u = (rings[r].x - xMin) / xSpan;
            rimOut.push(pushV(outerPos[r][edgeCol], u, 0));
            rimIn.push(pushV(innerPos[r][edgeCol], u, 1));
          }
          for (let r = 0; r < nRings - 1; r++) {
            pushQuad(
              rimOut[r],
              rimOut[r + 1],
              rimIn[r + 1],
              rimIn[r],
              isFirst ? flipOuter : !flipOuter
            );
          }
        }
      }
      if (capEnds) {
        for (const endIdx of [0, nRings - 1]) {
          const isStart = endIdx === 0;
          const capOut = [];
          const capIn = [];
          for (let c = 0; c < cols; c++) {
            const w = c / Math.max(1, cols - 1);
            capOut.push(pushV(outerPos[endIdx][c], 0, w));
            capIn.push(pushV(innerPos[endIdx][c], 1, w));
          }
          for (let c = 0; c < cols - 1; c++) {
            pushQuad(
              capOut[c],
              capOut[c + 1],
              capIn[c + 1],
              capIn[c],
              isStart ? !flipOuter : flipOuter
            );
          }
        }
      }
    } else if (capEnds && closed) {
      for (const endIdx of [0, nRings - 1]) {
        const isStart = endIdx === 0;
        let cy = 0;
        let cz = 0;
        for (let c = 0; c < ringCount; c++) {
          cy += outerPos[endIdx][c].y;
          cz += outerPos[endIdx][c].z;
        }
        const centerIdx = pushV(
          new Vector3(rings[endIdx].x, cy / ringCount, cz / ringCount),
          0.5,
          0.5
        );
        const ringVerts = [];
        for (let c = 0; c < cols; c++) {
          ringVerts.push(pushV(outerPos[endIdx][c], 0, c / ringCount));
        }
        for (let c = 0; c < ringCount; c++) {
          if (isStart ? !flipOuter : flipOuter) {
            indices.push(centerIdx, ringVerts[c + 1], ringVerts[c]);
          } else {
            indices.push(centerIdx, ringVerts[c], ringVerts[c + 1]);
          }
        }
      }
    }
    const geo = new BufferGeometry();
    geo.setAttribute("position", new Float32BufferAttribute(positions, 3));
    geo.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }
  function loftedShell(opts) {
    const group = new Group();
    group.name = "lofted_shell";
    const geo = buildLoftedShellGeometry(opts);
    const mat = opts.material ?? createSurfaceMaterial(opts.tone ?? "clayLight", {
      finish: opts.finish,
      repeat: opts.repeat,
      roughness: opts.roughness,
      metalness: opts.metalness,
      clearcoat: opts.clearcoat,
      clearcoatRoughness: opts.clearcoatRoughness,
      glass: opts.glass,
      tintHex: opts.tintHex,
      opacity: opts.opacity,
      side: (opts.wallThickness ?? 0.04) <= 1e-4 ? DoubleSide : FrontSide
    });
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = !opts.glass;
    mesh.receiveShadow = !opts.glass;
    addArchitecturalEdges(mesh, opts.edgeThresholdDeg ?? 22);
    group.add(mesh);
    return group;
  }
  function sampleNaca4(naca, samplesPerSide) {
    const clean = /^\d{4}$/.test(naca) ? naca : "2412";
    const m = Number(clean[0]) / 100;
    const p = Number(clean[1]) / 10;
    const t = Number(clean.slice(2)) / 100;
    const upper = [];
    const lower = [];
    for (let i = 0; i <= samplesPerSide; i++) {
      const beta = i / samplesPerSide * Math.PI;
      const xc = 0.5 * (1 - Math.cos(beta));
      const yt = 5 * t * (0.2969 * Math.sqrt(xc) - 0.126 * xc - 0.3516 * xc * xc + 0.2843 * xc * xc * xc - 0.1036 * xc * xc * xc * xc);
      let yc = 0;
      let dyc = 0;
      if (m > 0 && p > 0) {
        if (xc < p) {
          yc = m / (p * p) * (2 * p * xc - xc * xc);
          dyc = 2 * m / (p * p) * (p - xc);
        } else {
          yc = m / ((1 - p) * (1 - p)) * (1 - 2 * p + 2 * p * xc - xc * xc);
          dyc = 2 * m / ((1 - p) * (1 - p)) * (p - xc);
        }
      }
      const theta = Math.atan(dyc);
      upper.push([xc - yt * Math.sin(theta), yc + yt * Math.cos(theta)]);
      lower.push([xc + yt * Math.sin(theta), yc - yt * Math.cos(theta)]);
    }
    const loop = [];
    for (let i = samplesPerSide; i >= 0; i--) loop.push(upper[i]);
    for (let i = 1; i < samplesPerSide; i++) loop.push(lower[i]);
    return loop;
  }
  function airfoilWing(opts) {
    const span = Math.max(0.05, opts.span);
    const rootC = Math.max(0.04, opts.rootChord);
    const tipC = Math.max(0.02, opts.tipChord ?? rootC);
    const sweep = opts.sweep ?? 0;
    const dihedral = opts.dihedral ?? 0;
    const twistRad = (opts.twistDeg ?? 0) * Math.PI / 180;
    const centered = opts.centered ?? true;
    const segs = Math.max(6, Math.round(opts.chordSegments ?? 12));
    const unitAirfoil = sampleNaca4(opts.naca ?? "2412", segs);
    const zStart = centered ? -span * 0.5 : 0;
    const zEnd = centered ? span * 0.5 : span;
    const zStops = centered ? [zStart, 0, zEnd] : [zStart, zEnd];
    const stations = zStops.map((zVal) => {
      const frac = centered ? Math.abs(zVal) / (span * 0.5) : zVal / span;
      const chord = rootC + (tipC - rootC) * frac;
      const dx = sweep * frac;
      const dy = dihedral * frac;
      const tw = twistRad * frac;
      const ct = Math.cos(tw);
      const st = Math.sin(tw);
      const pts = unitAirfoil.map(([ux, uy]) => {
        const cx = (ux - 0.25) * chord;
        const cy = uy * chord;
        const rx = cx * ct + cy * st + dx;
        const ry = -cx * st + cy * ct + dy;
        return [ry, -rx];
      });
      return { x: zVal, points: pts };
    });
    const group = new Group();
    group.name = "airfoil_wing";
    const geo = buildLoftedShellGeometry({
      stations,
      subdivisions: 2,
      closed: true,
      wallThickness: 0,
      capEnds: true
    });
    geo.rotateY(Math.PI / 2);
    const mat = createSurfaceMaterial(opts.tone ?? "clayLight", {
      finish: opts.finish,
      clearcoat: opts.clearcoat,
      roughness: opts.roughness ?? 0.52,
      metalness: opts.metalness ?? 0.18
    });
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    addArchitecturalEdges(mesh, opts.edgeThresholdDeg ?? 24);
    group.add(mesh);
    return group;
  }
  function fastenerRing(opts) {
    const group = new Group();
    group.name = "fastener_ring";
    const count = Math.max(3, Math.round(opts.count ?? 8));
    const rBolt = Math.max(4e-3, opts.boltRadius ?? 0.014);
    const hBolt = Math.max(4e-3, opts.boltHeight ?? 0.016);
    const hexGeo = new CylinderGeometry(rBolt, rBolt, hBolt, 6);
    const mat = createClayMaterial(opts.tone ?? "graphite", {
      roughness: 0.36,
      metalness: 0.58
    });
    const inst = new InstancedMesh(hexGeo, mat, count);
    const dummy = new Object3D();
    for (let i = 0; i < count; i++) {
      const a = i / count * Math.PI * 2;
      const ca = Math.cos(a) * opts.radius;
      const sa = Math.sin(a) * opts.radius;
      dummy.rotation.set(0, 0, 0);
      if (opts.axis === "x") {
        dummy.position.set(0, ca, sa);
        dummy.rotation.z = Math.PI / 2;
      } else if (opts.axis === "y") {
        dummy.position.set(ca, 0, sa);
      } else {
        dummy.position.set(ca, sa, 0);
        dummy.rotation.x = Math.PI / 2;
      }
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = true;
    inst.receiveShadow = true;
    group.add(inst);
    return group;
  }
  function finArray(opts) {
    const group = new Group();
    group.name = "fin_array";
    const count = Math.max(2, Math.round(opts.count));
    const geo = new BoxGeometry(opts.w, opts.h, opts.d);
    const mat = createSurfaceMaterial(opts.tone ?? "graphite", {
      finish: opts.finish,
      roughness: 0.44,
      metalness: 0.36
    });
    const inst = new InstancedMesh(geo, mat, count);
    const dummy = new Object3D();
    const half = (count - 1) * opts.spacing / 2;
    const tilt = opts.tiltRad ?? 0;
    for (let i = 0; i < count; i++) {
      const offset = i * opts.spacing - half;
      dummy.position.set(
        opts.axis === "x" || !opts.axis ? offset : 0,
        opts.axis === "y" ? offset : 0,
        opts.axis === "z" ? offset : 0
      );
      dummy.rotation.set(0, 0, tilt);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = true;
    inst.receiveShadow = true;
    group.add(inst);
    return group;
  }
  function forgedWheel(opts = {}) {
    const R = opts.radius ?? 0.38;
    const W = opts.width ?? 0.28;
    const halfW = W * 0.5;
    const rimR = R * 0.72;
    const face = opts.faceSign ?? 1;
    const spokes = Math.max(5, Math.round(opts.spokes ?? 5));
    const group = new Group();
    group.name = "forged_wheel";
    const spinGroup = new Group();
    spinGroup.name = "forged_wheel_spin";
    group.add(spinGroup);
    const tireProfile = [
      new Vector2(rimR * 0.96, -halfW * 0.84),
      new Vector2(rimR + (R - rimR) * 0.35, -halfW * 0.99),
      new Vector2(R * 0.955, -halfW * 0.96),
      new Vector2(R, -halfW * 0.78),
      new Vector2(R, halfW * 0.78),
      new Vector2(R * 0.955, halfW * 0.96),
      new Vector2(rimR + (R - rimR) * 0.35, halfW * 0.99),
      new Vector2(rimR * 0.96, halfW * 0.84),
      new Vector2(rimR * 0.92, halfW * 0.76),
      new Vector2(rimR * 0.92, -halfW * 0.76),
      new Vector2(rimR * 0.96, -halfW * 0.84)
    ];
    const tireGeo = new LatheGeometry(tireProfile, 40);
    tireGeo.rotateX(Math.PI / 2);
    const tireMat = createSurfaceMaterial("graphite", {
      finish: "tread",
      repeat: [2, 10],
      bumpScale: 0.014,
      roughness: 0.76,
      metalness: 0.08,
      tintHex: 3027256,
      lockColor: true
    });
    const tireMesh = new Mesh(tireGeo, tireMat);
    tireMesh.castShadow = true;
    tireMesh.receiveShadow = true;
    addArchitecturalEdges(tireMesh, 36, { opacity: 0.24 });
    spinGroup.add(tireMesh);
    const barrelProfile = [
      new Vector2(rimR * 0.95, -halfW * 0.8),
      new Vector2(rimR * 0.95, halfW * 0.8),
      new Vector2(rimR * 0.86, halfW * 0.82),
      new Vector2(rimR * 0.84, halfW * 0.54),
      new Vector2(rimR * 0.84, -halfW * 0.76),
      new Vector2(rimR * 0.95, -halfW * 0.8)
    ];
    const barrelGeo = new LatheGeometry(barrelProfile, 36);
    barrelGeo.rotateX(Math.PI / 2);
    const alloyMat = createSurfaceMaterial("clayLight", {
      finish: "brushed",
      repeat: [3, 3],
      roughness: 0.28,
      metalness: 0.64,
      clearcoat: 0.35
    });
    const barrelMesh = new Mesh(barrelGeo, alloyMat);
    barrelMesh.castShadow = true;
    barrelMesh.receiveShadow = true;
    addArchitecturalEdges(barrelMesh, 26, { opacity: 0.34 });
    spinGroup.add(barrelMesh);
    const spokeLen = rimR * 0.72;
    const spokeGeo = new BoxGeometry(spokeLen, R * 0.056, W * 0.09);
    const spokeInst = new InstancedMesh(spokeGeo, alloyMat, spokes * 2);
    const dummy = new Object3D();
    for (let i = 0; i < spokes; i++) {
      const baseAngle = i / spokes * Math.PI * 2;
      for (let s = 0; s < 2; s++) {
        const sign = s === 0 ? -1 : 1;
        const a = baseAngle + sign * 0.16;
        const midR = rimR * 0.46;
        dummy.position.set(
          Math.cos(a) * midR,
          Math.sin(a) * midR,
          face * halfW * 0.44
        );
        dummy.rotation.set(0, 0, baseAngle + sign * 0.24);
        dummy.updateMatrix();
        spokeInst.setMatrixAt(i * 2 + s, dummy.matrix);
      }
    }
    spokeInst.instanceMatrix.needsUpdate = true;
    spokeInst.castShadow = true;
    spinGroup.add(spokeInst);
    const hubGeo = new CylinderGeometry(rimR * 0.24, rimR * 0.28, W * 0.44, 24);
    hubGeo.rotateX(Math.PI / 2);
    const hubMesh = new Mesh(
      hubGeo,
      createClayMaterial("graphite", { roughness: 0.36, metalness: 0.56 })
    );
    hubMesh.position.z = face * halfW * 0.26;
    addArchitecturalEdges(hubMesh, 28);
    spinGroup.add(hubMesh);
    const lugs = fastenerRing({
      radius: rimR * 0.155,
      count: 5,
      boltRadius: R * 0.024,
      boltHeight: W * 0.14,
      axis: "z",
      tone: "clayLight"
    });
    lugs.position.z = face * halfW * 0.48;
    spinGroup.add(lugs);
    const rotorR = rimR * 0.78;
    const rotorGeo = new CylinderGeometry(rotorR, rotorR, W * 0.1, 32);
    rotorGeo.rotateX(Math.PI / 2);
    const rotorMat = createSurfaceMaterial("clayDark", {
      finish: "brushed",
      repeat: [4, 4],
      roughness: 0.34,
      metalness: 0.72,
      tintHex: 10791088
    });
    const rotorMesh = new Mesh(rotorGeo, rotorMat);
    rotorMesh.position.z = face * halfW * 0.04;
    addArchitecturalEdges(rotorMesh, 28, { opacity: 0.35 });
    spinGroup.add(rotorMesh);
    const holeCount = 24;
    const holeGeo = new CylinderGeometry(R * 0.013, R * 0.013, W * 0.115, 6);
    holeGeo.rotateX(Math.PI / 2);
    const holeInst = new InstancedMesh(
      holeGeo,
      createClayMaterial("graphite", { roughness: 0.85, metalness: 0.1 }),
      holeCount
    );
    for (let i = 0; i < holeCount; i++) {
      const a = i / holeCount * Math.PI * 2;
      const hr = rotorR * (i % 2 === 0 ? 0.68 : 0.84);
      dummy.position.set(Math.cos(a) * hr, Math.sin(a) * hr, face * halfW * 0.04);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      holeInst.setMatrixAt(i, dummy.matrix);
    }
    holeInst.instanceMatrix.needsUpdate = true;
    spinGroup.add(holeInst);
    const calAngle = opts.caliperAngleRad ?? Math.PI * 0.82;
    const calR = rotorR * 0.82;
    const calGeo = new BoxGeometry(R * 0.19, R * 0.36, W * 0.24);
    const calMat = createSurfaceMaterial("graphite", {
      roughness: 0.3,
      metalness: 0.4,
      clearcoat: 0.65,
      tintHex: opts.caliperAccent ? ACCENT_TOKENS[opts.caliperAccent] : 12071463,
      lockColor: true
    });
    const caliper = new Mesh(calGeo, calMat);
    caliper.position.set(
      Math.cos(calAngle) * calR,
      Math.sin(calAngle) * calR,
      face * halfW * 0.06
    );
    caliper.rotation.z = calAngle;
    addArchitecturalEdges(caliper, 22);
    group.add(caliper);
    return { group, spinGroup };
  }
  function strut(opts) {
    const rawFrom = Array.isArray(opts && opts.from) ? opts.from : (Array.isArray(opts && opts.start) ? opts.start : [0, 0, 0]);
    const rawTo = Array.isArray(opts && opts.to) ? opts.to : (Array.isArray(opts && opts.end) ? opts.end : [0, 1, 0]);
    const v0 = new Vector3(...rawFrom);
    const v1 = new Vector3(...rawTo);
    const dir = v1.clone().sub(v0);
    const len = Math.max(1e-3, dir.length());
    const geo = new CylinderGeometry(
      opts.r ?? 0.03,
      opts.r ?? 0.03,
      len,
      Math.max(6, opts.segments ?? 10)
    );
    const mat = createSurfaceMaterial(opts.tone ?? "clayMid", {
      finish: opts.finish ?? "brushed",
      roughness: 0.42,
      metalness: 0.46
    });
    const mesh = new Mesh(geo, mat);
    mesh.name = "strut";
    mesh.position.copy(v0).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), dir.normalize());
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    addArchitecturalEdges(mesh, 26);
    return mesh;
  }
  function strutBatch(opts) {
    const group = new Group();
    group.name = "strut_batch";
    const segs = opts.segments;
    if (!segs || segs.length === 0) return group;
    const baseR = Math.max(1e-3, opts.r ?? 0.025);
    const geo = new CylinderGeometry(
      1,
      1,
      1,
      Math.max(6, opts.radialSegments ?? 10)
    );
    const mat = createSurfaceMaterial(opts.tone ?? "clayMid", {
      finish: opts.finish ?? "brushed",
      roughness: 0.42,
      metalness: 0.46
    });
    const inst = new InstancedMesh(geo, mat, segs.length);
    const up = new Vector3(0, 1, 0);
    const v0 = new Vector3();
    const v1 = new Vector3();
    const dir = new Vector3();
    const mid = new Vector3();
    const quat = new Quaternion();
    const scale = new Vector3();
    const mtx = new Matrix4();
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i] || {};
      const rf = Array.isArray(s.from) ? s.from : (Array.isArray(s.start) ? s.start : (Array.isArray(s.p1) ? s.p1 : [0, 0, 0]));
      const rt = Array.isArray(s.to) ? s.to : (Array.isArray(s.end) ? s.end : (Array.isArray(s.p2) ? s.p2 : [0, 0.5, 0]));
      v0.set(rf[0] || 0, rf[1] || 0, rf[2] || 0);
      v1.set(rt[0] || 0, rt[1] || 0, rt[2] || 0);
      dir.copy(v1).sub(v0);
      const len = Math.max(1e-3, dir.length());
      mid.copy(v0).addScaledVector(dir, 0.5);
      quat.setFromUnitVectors(up, dir.divideScalar(len));
      const r = Math.max(1e-3, s.r ?? baseR);
      scale.set(r, len, r);
      mtx.compose(mid, quat, scale);
      inst.setMatrixAt(i, mtx);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = true;
    inst.receiveShadow = true;
    group.add(inst);
    return group;
  }
  function curvedRim(opts) {
    const group = new Group();
    group.name = "curved_rim";
    const raw = opts.contour;
    if (!raw || raw.length < 3) {
      throw new RangeError("curvedRim requires at least 3 contour points");
    }
    const closed = opts.closed ?? true;
    const height = Math.max(0.02, opts.height);
    const thick = Math.max(0.015, opts.wallThickness ?? 0.08);
    const y0 = opts.y0 ?? 0;
    const subs = Math.max(2, Math.round(opts.subdivisions ?? 6));
    const curvePts = raw.map(([x, z]) => new Vector3(x, 0, z));
    const curve = new CatmullRomCurve3(curvePts, closed, "centripetal", 0.5);
    const totalSamples = raw.length * subs;
    const nPts = closed ? totalSamples : totalSamples + 1;
    const outerPts2D = [];
    let cx = 0;
    let cz = 0;
    for (let i = 0; i < nPts; i++) {
      const t = i / totalSamples;
      const p = curve.getPoint(closed ? t % 1 : t);
      outerPts2D.push(new Vector2(p.x, p.z));
      cx += p.x;
      cz += p.z;
    }
    cx /= nPts;
    cz /= nPts;
    let area2 = 0;
    for (let i = 0; i < nPts; i++) {
      const a = outerPts2D[i];
      const b = outerPts2D[(i + 1) % nPts];
      if (!closed && i === nPts - 1) break;
      area2 += (a.x - cx) * (b.y - cz) - (b.x - cx) * (a.y - cz);
    }
    const inwardSign = area2 >= 0 ? 1 : -1;
    const innerPts2D = [];
    for (let i = 0; i < nPts; i++) {
      const prev = outerPts2D[i === 0 ? closed ? nPts - 1 : 0 : i - 1];
      const next = outerPts2D[i === nPts - 1 ? closed ? 0 : nPts - 1 : i + 1];
      const tx = next.x - prev.x;
      const tz = next.y - prev.y;
      const len = Math.hypot(tx, tz) || 1;
      const nx = -tz / len * inwardSign;
      const nz = tx / len * inwardSign;
      const cur = outerPts2D[i];
      innerPts2D.push(new Vector2(cur.x + nx * thick, cur.y + nz * thick));
    }
    const shape = new Shape();
    if (closed) {
      shape.moveTo(outerPts2D[0].x, -outerPts2D[0].y);
      for (let i = 1; i < nPts; i++) {
        shape.lineTo(outerPts2D[i].x, -outerPts2D[i].y);
      }
      shape.closePath();
      const hole = new Path();
      hole.moveTo(innerPts2D[0].x, -innerPts2D[0].y);
      for (let i = nPts - 1; i >= 1; i--) {
        hole.lineTo(innerPts2D[i].x, -innerPts2D[i].y);
      }
      hole.closePath();
      shape.holes.push(hole);
    } else {
      shape.moveTo(outerPts2D[0].x, -outerPts2D[0].y);
      for (let i = 1; i < nPts; i++) {
        shape.lineTo(outerPts2D[i].x, -outerPts2D[i].y);
      }
      for (let i = nPts - 1; i >= 0; i--) {
        shape.lineTo(innerPts2D[i].x, -innerPts2D[i].y);
      }
      shape.closePath();
    }
    const bevel = Math.min(thick * 0.22, height * 0.08, 0.016);
    const geo = new ExtrudeGeometry(shape, {
      depth: height,
      bevelEnabled: bevel > 2e-3,
      bevelThickness: bevel,
      bevelSize: bevel * 0.85,
      bevelSegments: 2,
      curveSegments: 12
    });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, y0, 0);
    const mat = opts.material ?? createSurfaceMaterial(opts.tone ?? "graphite", {
      finish: opts.finish ?? "lacquer",
      repeat: opts.repeat ?? [4, 2],
      roughness: opts.roughness ?? 0.14,
      metalness: opts.metalness ?? 0.12,
      clearcoat: opts.clearcoat ?? 0.92,
      clearcoatRoughness: opts.clearcoatRoughness ?? 0.06,
      tintHex: opts.tintHex,
      lockColor: opts.lockColor
    });
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    addArchitecturalEdges(mesh, opts.edgeThresholdDeg ?? 28, { opacity: 0.2 });
    group.add(mesh);
    return group;
  }
  function tunedStrings(opts) {
    const group = new Group();
    group.name = "tuned_strings";
    const specs = opts.strings;
    if (!specs || specs.length === 0) {
      return { group, update: () => {
      } };
    }
    const steelMat = createSurfaceMaterial("clayLight", {
      finish: "brushed",
      roughness: 0.22,
      metalness: 0.85,
      tintHex: 14212324,
      lockColor: true
    });
    const copperMat = createSurfaceMaterial("clayMid", {
      finish: "brushed",
      roughness: 0.26,
      metalness: 0.78,
      tintHex: 13139275,
      lockColor: true
    });
    const brassMat = createSurfaceMaterial("clayMid", {
      finish: "brushed",
      roughness: 0.24,
      metalness: 0.82,
      tintHex: 13938487,
      lockColor: true
    });
    const segsPerString = 20;
    const entries = [];
    const up = new Vector3(0, 1, 0);
    const showPins = opts.showPins !== false;
    const pinH = opts.pinHeight ?? 0.085;
    const pinGeo = new CylinderGeometry(0.011, 0.013, pinH, 8);
    const pinInst = showPins ? new InstancedMesh(pinGeo, brassMat, specs.length * 2) : null;
    const dummy = new Object3D();
    const unitCyl = new CylinderGeometry(1, 1, 1, 6);
    for (let i = 0; i < specs.length; i++) {
      const s = specs[i] || {};
      const rf = Array.isArray(s.from) ? s.from : (Array.isArray(s.start) ? s.start : [0, 0, 0]);
      const rt = Array.isArray(s.to) ? s.to : (Array.isArray(s.end) ? s.end : [0, 0.5, 0]);
      const v0 = new Vector3(rf[0] || 0, rf[1] || 0, rf[2] || 0);
      const v1 = new Vector3(rt[0] || 0, rt[1] || 0, rt[2] || 0);
      const dir = v1.clone().sub(v0);
      const len = Math.max(0.02, dir.length());
      const mid = v0.clone().addScaledVector(dir, 0.5);
      const quat = new Quaternion().setFromUnitVectors(
        up,
        dir.clone().divideScalar(len)
      );
      const rad = s.radius ?? (s.copper ? 0.01 : 6e-3);
      const mesh = new Mesh(unitCyl, s.copper ? copperMat : steelMat);
      mesh.position.copy(mid);
      mesh.quaternion.copy(quat);
      mesh.scale.set(rad, len, rad);
      mesh.castShadow = true;
      group.add(mesh);
      const pts = new Float32Array((segsPerString + 1) * 3);
      for (let k = 0; k <= segsPerString; k++) {
        const f = k / segsPerString;
        pts[k * 3] = v0.x + (v1.x - v0.x) * f;
        pts[k * 3 + 1] = v0.y + (v1.y - v0.y) * f;
        pts[k * 3 + 2] = v0.z + (v1.z - v0.z) * f;
      }
      const lineGeo = new BufferGeometry();
      lineGeo.setAttribute("position", new BufferAttribute(pts, 3));
      const lineMat = new LineBasicMaterial({
        color: s.copper ? 16096779 : 3718648,
        transparent: true,
        opacity: 0
      });
      const line = new Line(lineGeo, lineMat);
      group.add(line);
      entries.push({
        from: v0,
        to: v1,
        line,
        mesh,
        baseMid: mid,
        quat,
        len,
        radius: rad
      });
      if (pinInst) {
        dummy.rotation.set(0, 0, 0);
        dummy.position.set(v0.x, v0.y - pinH * 0.25, v0.z);
        dummy.updateMatrix();
        pinInst.setMatrixAt(i * 2, dummy.matrix);
        dummy.position.set(v1.x, v1.y - pinH * 0.25, v1.z);
        dummy.updateMatrix();
        pinInst.setMatrixAt(i * 2 + 1, dummy.matrix);
      }
    }
    if (pinInst) {
      pinInst.instanceMatrix.needsUpdate = true;
      pinInst.castShadow = true;
      group.add(pinInst);
    }
    let phase = 0;
    const update = (dt, uOpts = {}) => {
      const safeDt = Number.isFinite(dt) ? Math.max(0, Math.min(dt, 0.1)) : 0.016;
      const amp = Math.max(0, uOpts.amplitude ?? 0);
      const activeSet = new Set(uOpts.activeIndices ?? []);
      const omega = 28 + Math.min(32, (uOpts.freqHz ?? 440) * 0.04);
      phase += safeDt * omega;
      for (let i = 0; i < entries.length; i++) {
        const e = entries[i];
        const isAct = amp > 1e-3 && activeSet.has(i);
        const lMat = e.line.material;
        if (!isAct) {
          lMat.opacity = 0;
          e.mesh.position.copy(e.baseMid);
          continue;
        }
        lMat.opacity = Math.min(0.95, 0.35 + amp * 12);
        const attr = e.line.geometry.getAttribute("position");
        for (let k = 0; k <= segsPerString; k++) {
          const f = k / segsPerString;
          const disp = Math.sin(Math.PI * f) * Math.sin(phase + i * 0.7) * amp + 0.32 * Math.sin(2 * Math.PI * f) * Math.sin(phase * 2 + i) * amp;
          attr.setXYZ(
            k,
            e.from.x + (e.to.x - e.from.x) * f,
            e.from.y + (e.to.y - e.from.y) * f + disp,
            e.from.z + (e.to.z - e.from.z) * f + disp * 0.45
          );
        }
        attr.needsUpdate = true;
        e.mesh.position.set(
          e.baseMid.x,
          e.baseMid.y + Math.sin(phase + i) * amp * 0.35,
          e.baseMid.z
        );
      }
    };
    return { group, update };
  }

  // Users/nguyenletruong/.gemini/antigravity/brain/3de09570-ef25-4cd5-8e81-e093440a03f2/scratch/Aaryan1524-Visualize/src/studio/engine-a.ts
  var MONOCHROME_TOKENS = {
    clayLight: 15855850,
    clayMid: 14079180,
    clayDark: 10197393,
    graphite: 4935252
  };
  var ACCENT_TOKENS = {
    orange: 14703134,
    cobalt: 2450411,
    ember: 15680580,
    teal: 889992,
    gold: 14063140
  };
  var ARCHITECTURAL_EDGE_COLOR = 2961462;
  var ARCHITECTURAL_EDGE_OPACITY = 0.22;
  var ARCHITECTURAL_EDGE_DIM_OPACITY = 0.08;
  var ARCHITECTURAL_EDGE_FOCUS_OPACITY = 0.38;
  var DEG2RAD = Math.PI / 180;
  function createClayMaterial(tone = "clayLight", opts = {}) {
    const isGraphite = tone === "graphite";
    const roughness = opts.roughness ?? (isGraphite ? 0.56 : 0.78);
    const metalness = opts.metalness ?? (isGraphite ? 0.22 : 0.06);
    const hex = MONOCHROME_TOKENS[tone];
    const mat = new MeshStandardMaterial({
      color: hex,
      roughness,
      metalness,
      side: opts.side ?? FrontSide,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1
    });
    mat.userData.baseColorHex = hex;
    mat.userData.baseOpacity = 1;
    mat.userData.baseTransparent = false;
    mat.userData.tone = tone;
    return mat;
  }
  function addArchitecturalEdges(mesh, thresholdDeg = 18, opts = {}) {
    const edgeGeo = new EdgesGeometry(mesh.geometry, thresholdDeg);
    const baseOpacity = opts.opacity ?? ARCHITECTURAL_EDGE_OPACITY;
    const lineMat = new LineBasicMaterial({
      color: opts.color ?? ARCHITECTURAL_EDGE_COLOR,
      transparent: true,
      opacity: baseOpacity,
      depthWrite: false
    });
    lineMat.userData.isArchitecturalEdge = true;
    lineMat.userData.baseOpacity = baseOpacity;
    const lines = new LineSegments(edgeGeo, lineMat);
    lines.name = `${mesh.name || "solid"}_edges`;
    lines.userData.isArchitecturalEdge = true;
    lines.renderOrder = 2;
    mesh.add(lines);
    return lines;
  }
  function configureSolidMesh(mesh, thresholdDeg = 18) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    addArchitecturalEdges(mesh, thresholdDeg);
    return mesh;
  }
  function buildCutawayCylinderGeometry(opts) {
    const length = Math.max(1e-4, opts.length);
    const xA = opts.x0 ?? -length / 2;
    const xB = xA + length;
    const roA = Math.max(1e-4, opts.rOuter);
    const riA = Math.max(0, Math.min(roA - 1e-4, opts.rInner));
    const roB = Math.max(1e-4, opts.rOuterEnd ?? roA);
    const riB = Math.max(0, Math.min(roB - 1e-4, opts.rInnerEnd ?? riA));
    const openDeg = Math.max(0, Math.min(359, opts.openDeg ?? 135));
    const isCutaway = openDeg > 0.01;
    const sweepRad = (360 - openDeg) * DEG2RAD;
    const segs = Math.max(8, Math.round(opts.segments ?? 84));
    const thetaStart = opts.startDeg !== void 0 ? opts.startDeg * DEG2RAD : isCutaway ? (45 + openDeg / 2) * DEG2RAD : 0;
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];
    const pushVertex = (px, py, pz, nx, ny, nz, u, v) => {
      const idx = positions.length / 3;
      positions.push(px, py, pz);
      normals.push(nx, ny, nz);
      uvs.push(u, v);
      return idx;
    };
    const thetas = [];
    for (let i = 0; i <= segs; i++) {
      const frac = i / segs;
      thetas.push(
        isCutaway ? thetaStart + frac * sweepRad : thetaStart + (i === segs ? 0 : frac * Math.PI * 2)
      );
    }
    const outerSlopeX = -(roB - roA);
    const outerNormLen = Math.hypot(outerSlopeX, length) || 1;
    const outerNx = outerSlopeX / outerNormLen;
    const outerNr = length / outerNormLen;
    const innerSlopeX = riB - riA;
    const innerNormLen = Math.hypot(innerSlopeX, length) || 1;
    const innerNx = innerSlopeX / innerNormLen;
    const innerNr = -length / innerNormLen;
    const outerStartIdx = positions.length / 3;
    for (let i = 0; i <= segs; i++) {
      const t = thetas[i] ?? 0;
      const s = Math.sin(t);
      const c = Math.cos(t);
      const u = i / segs;
      pushVertex(xA, roA * s, roA * c, outerNx, outerNr * s, outerNr * c, u, 0);
      pushVertex(xB, roB * s, roB * c, outerNx, outerNr * s, outerNr * c, u, 1);
    }
    for (let i = 0; i < segs; i++) {
      const a = outerStartIdx + i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, d, a, d, c);
    }
    const innerStartIdx = positions.length / 3;
    for (let i = 0; i <= segs; i++) {
      const t = thetas[i] ?? 0;
      const s = Math.sin(t);
      const c = Math.cos(t);
      const u = i / segs;
      pushVertex(xA, riA * s, riA * c, innerNx, innerNr * s, innerNr * c, u, 0);
      pushVertex(xB, riB * s, riB * c, innerNx, innerNr * s, innerNr * c, u, 1);
    }
    for (let i = 0; i < segs; i++) {
      const a = innerStartIdx + i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, d, b, a, c, d);
    }
    const startRimIdx = positions.length / 3;
    for (let i = 0; i <= segs; i++) {
      const t = thetas[i] ?? 0;
      const s = Math.sin(t);
      const c = Math.cos(t);
      const u = i / segs;
      pushVertex(xA, riA * s, riA * c, -1, 0, 0, u, 0);
      pushVertex(xA, roA * s, roA * c, -1, 0, 0, u, 1);
    }
    for (let i = 0; i < segs; i++) {
      const in0 = startRimIdx + i * 2;
      const out0 = in0 + 1;
      const in1 = in0 + 2;
      const out1 = in0 + 3;
      indices.push(in0, out0, out1, in0, out1, in1);
    }
    const endRimIdx = positions.length / 3;
    for (let i = 0; i <= segs; i++) {
      const t = thetas[i] ?? 0;
      const s = Math.sin(t);
      const c = Math.cos(t);
      const u = i / segs;
      pushVertex(xB, riB * s, riB * c, 1, 0, 0, u, 0);
      pushVertex(xB, roB * s, roB * c, 1, 0, 0, u, 1);
    }
    for (let i = 0; i < segs; i++) {
      const in0 = endRimIdx + i * 2;
      const out0 = in0 + 1;
      const in1 = in0 + 2;
      const out1 = in0 + 3;
      indices.push(in0, out1, out0, in0, in1, out1);
    }
    if (isCutaway) {
      const t0 = thetas[0] ?? thetaStart;
      const s0 = Math.sin(t0);
      const c0 = Math.cos(t0);
      const f1aIn = pushVertex(xA, riA * s0, riA * c0, 0, -c0, s0, 0, 0);
      const f1bIn = pushVertex(xB, riB * s0, riB * c0, 0, -c0, s0, 1, 0);
      const f1bOut = pushVertex(xB, roB * s0, roB * c0, 0, -c0, s0, 1, 1);
      const f1aOut = pushVertex(xA, roA * s0, roA * c0, 0, -c0, s0, 0, 1);
      indices.push(f1aIn, f1bIn, f1bOut, f1aIn, f1bOut, f1aOut);
      const t1 = thetas[segs] ?? thetaStart + sweepRad;
      const s1 = Math.sin(t1);
      const c1 = Math.cos(t1);
      const f2aIn = pushVertex(xA, riA * s1, riA * c1, 0, c1, -s1, 0, 0);
      const f2bIn = pushVertex(xB, riB * s1, riB * c1, 0, c1, -s1, 1, 0);
      const f2bOut = pushVertex(xB, roB * s1, roB * c1, 0, c1, -s1, 1, 1);
      const f2aOut = pushVertex(xA, roA * s1, roA * c1, 0, c1, -s1, 0, 1);
      indices.push(f2aIn, f2bOut, f2bIn, f2aIn, f2aOut, f2bOut);
    }
    const geo = new BufferGeometry();
    geo.setAttribute("position", new Float32BufferAttribute(positions, 3));
    geo.setAttribute("normal", new Float32BufferAttribute(normals, 3));
    geo.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    const axis = opts.axis ?? "x";
    if (axis === "y") {
      geo.rotateZ(Math.PI / 2);
      geo.rotateY(Math.PI / 3);
    } else if (axis === "z") {
      geo.rotateY(-Math.PI / 2);
      geo.rotateZ(-Math.PI / 2);
    }
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    return geo;
  }
  function cutawayCylinder(opts) {
    const group = new Group();
    group.name = "cutawayCylinder";
    const geo = buildCutawayCylinderGeometry(opts);
    const mat = createClayMaterial(opts.tone ?? "clayLight", {
      metalness: opts.metalness,
      roughness: opts.roughness
    });
    const mesh = new Mesh(geo, mat);
    mesh.name = "cutawayCylinder_shell";
    configureSolidMesh(mesh, opts.edgeThresholdDeg ?? 26);
    group.add(mesh);
    group.userData.shellMesh = mesh;
    return group;
  }
  function buildTwistedAirfoilBladeGeometry(rRoot, rTip, chord, thick, pitchDeg, twistDeg) {
    const spanSteps = 8;
    const halfProfile = 7;
    const ringPts = halfProfile * 2;
    const profU = [];
    const profV = [];
    const nacaHalfThickness = (tNorm) => {
      const x = Math.max(0, Math.min(1, tNorm));
      return 5 * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x * x * x - 0.1015 * x * x * x * x);
    };
    const camberLine = (tNorm) => {
      const x = Math.max(0, Math.min(1, tNorm));
      return 0.065 * 4 * x * (1 - x);
    };
    for (let j = 0; j < halfProfile; j++) {
      const frac = j / halfProfile;
      const tNorm = 0.5 * (1 - Math.cos(Math.PI * frac));
      const halfT = Math.max(0.08, nacaHalfThickness(tNorm));
      profU.push(tNorm - 0.5);
      profV.push(camberLine(tNorm) + halfT * 0.5);
    }
    for (let j = 0; j < halfProfile; j++) {
      const frac = j / halfProfile;
      const tNorm = 0.5 * (1 + Math.cos(Math.PI * frac));
      const halfT = Math.max(0.08, nacaHalfThickness(tNorm));
      profU.push(tNorm - 0.5);
      profV.push(camberLine(tNorm) - halfT * 0.5);
    }
    const positions = [];
    const indices = [];
    const sampleStation = (u) => {
      const r = rRoot + (rTip - rRoot) * u;
      const localChord = chord * (0.86 + 0.2 * Math.sin(u * Math.PI) - 0.06 * u);
      const localThick = thick * (1.15 - 0.5 * u);
      const angle = (pitchDeg + twistDeg * u) * DEG2RAD;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const pts = [];
      for (let j = 0; j < ringPts; j++) {
        const lx = (profU[j] ?? 0) * localChord;
        const lz = (profV[j] ?? 0) * localThick;
        const wx = lx * cosA - lz * sinA;
        const wz = lx * sinA + lz * cosA;
        pts.push([wx, r, wz]);
      }
      return pts;
    };
    const rings = [];
    for (let i = 0; i <= spanSteps; i++) {
      const u = i / spanSteps;
      const pts = sampleStation(u);
      const row = [];
      for (const pt of pts) {
        row.push(positions.length / 3);
        positions.push(pt[0], pt[1], pt[2]);
      }
      rings.push(row);
    }
    for (let i = 0; i < spanSteps; i++) {
      const rowA = rings[i];
      const rowB = rings[i + 1];
      if (!rowA || !rowB) continue;
      for (let j = 0; j < ringPts; j++) {
        const jNext = (j + 1) % ringPts;
        const a = rowA[j];
        const b = rowA[jNext];
        const c = rowB[j];
        const d = rowB[jNext];
        indices.push(a, c, d, a, d, b);
      }
    }
    const rootPts = sampleStation(0);
    const rootCenterIdx = positions.length / 3;
    let rcx = 0;
    let rcz = 0;
    for (const pt of rootPts) {
      rcx += pt[0];
      rcz += pt[2];
    }
    positions.push(rcx / ringPts, rRoot, rcz / ringPts);
    const rootRingStart = positions.length / 3;
    for (const pt of rootPts) {
      positions.push(pt[0], pt[1], pt[2]);
    }
    for (let j = 0; j < ringPts; j++) {
      const jNext = (j + 1) % ringPts;
      indices.push(rootCenterIdx, rootRingStart + j, rootRingStart + jNext);
    }
    const tipPts = sampleStation(1);
    const tipCenterIdx = positions.length / 3;
    let tcx = 0;
    let tcz = 0;
    for (const pt of tipPts) {
      tcx += pt[0];
      tcz += pt[2];
    }
    positions.push(tcx / ringPts, rTip, tcz / ringPts);
    const tipRingStart = positions.length / 3;
    for (const pt of tipPts) {
      positions.push(pt[0], pt[1], pt[2]);
    }
    for (let j = 0; j < ringPts; j++) {
      const jNext = (j + 1) % ringPts;
      indices.push(tipCenterIdx, tipRingStart + jNext, tipRingStart + j);
    }
    const geo = new BufferGeometry();
    geo.setAttribute("position", new Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    return geo;
  }
  function bladeRing(opts) {
    const group = new Group();
    group.name = "bladeRing";
    group.position.x = opts.x ?? 0;
    const rHub = Math.max(0.04, opts.rHub);
    const rTip = Math.max(rHub + 0.05, opts.rTip);
    const bladeCount = Math.max(1, Math.round(opts.blades));
    const span = rTip - rHub;
    const chord = opts.chord ?? span * 0.42;
    const thick = opts.thick ?? chord * 0.14;
    const twistDeg = opts.twistDeg ?? 32;
    const pitchDeg = opts.pitchDeg ?? 22;
    const hubLength = opts.hubLength ?? chord * 1.15;
    const hubGeo = new CylinderGeometry(rHub, rHub, hubLength, 32);
    hubGeo.rotateZ(Math.PI / 2);
    const hubMat = createClayMaterial(opts.hubTone ?? "clayDark", {
      roughness: 0.52,
      metalness: 0.26
    });
    const hubMesh = new Mesh(hubGeo, hubMat);
    hubMesh.name = "bladeRing_hub";
    configureSolidMesh(hubMesh, 22);
    group.add(hubMesh);
    let spinnerMesh = null;
    if (opts.noseLen && opts.noseLen > 0) {
      const noseLen = opts.noseLen;
      const lathePts = [];
      const steps = 16;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const y = t * noseLen;
        const radius = rHub * Math.pow(t, 0.62);
        lathePts.push(new Vector2(Math.max(1e-3, radius), y));
      }
      const spinnerGeo = new LatheGeometry(lathePts, 32);
      spinnerGeo.rotateZ(-Math.PI / 2);
      spinnerGeo.translate(-hubLength / 2 - noseLen, 0, 0);
      spinnerGeo.computeVertexNormals();
      const spinnerMat = createClayMaterial(opts.hubTone ?? "clayDark", {
        roughness: 0.44,
        metalness: 0.3
      });
      spinnerMesh = new Mesh(spinnerGeo, spinnerMat);
      spinnerMesh.name = "bladeRing_spinner";
      configureSolidMesh(spinnerMesh, 24);
      group.add(spinnerMesh);
    }
    const bladeGeo = buildTwistedAirfoilBladeGeometry(
      rHub * 0.94,
      rTip,
      chord,
      thick,
      pitchDeg,
      twistDeg
    );
    const bladeMat = createClayMaterial(opts.tone ?? "clayLight", {
      roughness: 0.68,
      metalness: 0.14
    });
    const bladeMeshes = [];
    for (let i = 0; i < bladeCount; i++) {
      const blade = new Mesh(bladeGeo, bladeMat);
      blade.name = `bladeRing_blade_${i}`;
      blade.rotation.x = i / bladeCount * Math.PI * 2;
      configureSolidMesh(blade, 24);
      group.add(blade);
      bladeMeshes.push(blade);
    }
    group.userData.bladeMeshes = bladeMeshes;
    group.userData.hubMesh = hubMesh;
    group.userData.spinnerMesh = spinnerMesh;
    return group;
  }
  function shaft(opts) {
    const group = new Group();
    group.name = "shaft";
    const length = Math.max(1e-3, opts.length);
    const r = Math.max(1e-3, opts.r);
    const x0 = opts.x0 ?? -length / 2;
    const xCenter = x0 + length / 2;
    const mat = createClayMaterial(opts.tone ?? "graphite", {
      roughness: opts.roughness ?? 0.42,
      metalness: opts.metalness ?? 0.35
    });
    const barGeo = new CylinderGeometry(r, r, length, 28);
    barGeo.rotateZ(Math.PI / 2);
    barGeo.translate(xCenter, 0, 0);
    const barMesh = new Mesh(barGeo, mat);
    barMesh.name = "shaft_core";
    configureSolidMesh(barMesh, 20);
    group.add(barMesh);
    const collarCount = Math.max(0, Math.round(opts.collars ?? 2));
    if (collarCount > 0) {
      const collarR = r * 1.38;
      const collarW = Math.min(length * 0.08, r * 1.4);
      const bevel = collarW * 0.22;
      const profile = [
        new Vector2(r * 0.98, -collarW / 2),
        new Vector2(collarR - bevel, -collarW / 2),
        new Vector2(collarR, -collarW / 2 + bevel),
        new Vector2(collarR, collarW / 2 - bevel),
        new Vector2(collarR - bevel, collarW / 2),
        new Vector2(r * 0.98, collarW / 2)
      ];
      const collarGeo = new LatheGeometry(profile, 28);
      collarGeo.rotateZ(Math.PI / 2);
      const collarMat = createClayMaterial("clayDark", {
        roughness: 0.48,
        metalness: 0.32
      });
      for (let i = 0; i < collarCount; i++) {
        const frac = collarCount === 1 ? 0.5 : 0.14 + 0.72 * i / (collarCount - 1);
        const collar = new Mesh(collarGeo, collarMat);
        collar.name = `shaft_collar_${i}`;
        collar.position.x = x0 + length * frac;
        configureSolidMesh(collar, 20);
        group.add(collar);
      }
    }
    return group;
  }
  function pipe(opts) {
    const group = new Group();
    group.name = "pipe";
    if (opts.points.length < 2) {
      throw new Error("pipe() requires at least 2 control points.");
    }
    const r = Math.max(1e-3, opts.r);
    const vecs = opts.points.map(([x, y, z]) => new Vector3(x, y, z));
    const curve = new CatmullRomCurve3(vecs, false, "catmullrom", 0.35);
    const tubeGeo = new TubeGeometry(
      curve,
      Math.max(8, opts.tubularSegments ?? 48),
      r,
      Math.max(8, opts.radialSegments ?? 16),
      false
    );
    const mat = createClayMaterial(opts.tone ?? "clayMid", {
      roughness: opts.roughness ?? 0.52,
      metalness: opts.metalness ?? 0.24
    });
    const tubeMesh = new Mesh(tubeGeo, mat);
    tubeMesh.name = "pipe_tube";
    configureSolidMesh(tubeMesh, 28);
    group.add(tubeMesh);
    if (opts.flanges !== false) {
      const flangeGeo = new CylinderGeometry(r * 1.35, r * 1.35, r * 0.55, 16);
      const flangeMat = createClayMaterial("graphite", {
        roughness: 0.44,
        metalness: 0.34
      });
      const up = new Vector3(0, 1, 0);
      for (const [idx, t] of [
        [0, 0],
        [1, 1]
      ]) {
        const pt = curve.getPoint(t);
        const tangent = curve.getTangent(t).normalize();
        const flange = new Mesh(flangeGeo, flangeMat);
        flange.name = `pipe_flange_${idx}`;
        flange.position.copy(pt);
        flange.quaternion.setFromUnitVectors(up, tangent);
        configureSolidMesh(flange, 22);
        group.add(flange);
      }
    }
    return group;
  }
  var HelixCurve = class extends Curve {
    constructor(radius, length, turns) {
      super();
      __publicField(this, "radius");
      __publicField(this, "length");
      __publicField(this, "turns");
      this.radius = radius;
      this.length = length;
      this.turns = turns;
    }
    getPoint(t, optionalTarget = new Vector3()) {
      const angle = t * this.turns * Math.PI * 2;
      const y = (t - 0.5) * this.length;
      const x = Math.cos(angle) * this.radius;
      const z = Math.sin(angle) * this.radius;
      return optionalTarget.set(x, y, z);
    }
  };
  function spring(opts) {
    const group = new Group();
    group.name = "spring";
    const r = Math.max(1e-3, Number.isFinite(opts.r) ? opts.r : 0.08);
    const length = Math.max(1e-3, Number.isFinite(opts.length) ? opts.length : 0.4);
    const turns = Math.max(1, Number.isFinite(opts.turns) ? opts.turns : 5);
    const wireR = Number.isFinite(opts.wireR) ? Math.max(1e-3, opts.wireR) : Math.max(1e-3, Math.min(r * 0.16, length / (turns * 3.5)));
    const curve = new HelixCurve(r, length, turns);
    const tubularSegs = Math.max(32, opts.tubularSegments ?? Math.round(turns * 28));
    const radialSegs = Math.max(8, opts.radialSegments ?? 12);
    const geo = new TubeGeometry(curve, tubularSegs, wireR, radialSegs, false);
    const mat = createClayMaterial(opts.tone ?? "graphite", {
      roughness: 0.42,
      metalness: 0.35
    });
    const springGroup = new Group();
    const coilMesh = new Mesh(geo, mat);
    coilMesh.name = "spring_coil";
    configureSolidMesh(coilMesh, 32);
    springGroup.add(coilMesh);
    const capGeo = new SphereGeometry(wireR, radialSegs, 8);
    for (const [idx, t] of [
      [0, 0],
      [1, 1]
    ]) {
      const cap = new Mesh(capGeo, mat);
      cap.name = `spring_cap_${idx}`;
      cap.position.copy(curve.getPoint(t));
      cap.castShadow = true;
      cap.receiveShadow = true;
      springGroup.add(cap);
    }
    const axis = opts.axis ?? "y";
    if (axis === "x") {
      springGroup.rotation.z = -Math.PI / 2;
    } else if (axis === "z") {
      springGroup.rotation.x = Math.PI / 2;
    }
    group.add(springGroup);
    return group;
  }
  function gear(opts) {
    const group = new Group();
    group.name = "gear";
    const teeth = Math.max(6, Math.round(opts.teeth));
    const mod = Math.max(1e-3, opts.module);
    const thickness = Math.max(1e-3, opts.thickness);
    const rPitch = teeth * mod / 2;
    const rOut = rPitch + mod * 0.95;
    const rRoot = Math.max(mod * 0.8, rPitch - mod * 1.2);
    const boreR = opts.boreR ?? rRoot * 0.38;
    const shape = new Shape();
    const step = Math.PI * 2 / teeth;
    for (let i = 0; i < teeth; i++) {
      const a0 = i * step;
      const aRootStart = a0;
      const aFlankBotL = a0 + step * 0.16;
      const aPitchL = a0 + step * 0.24;
      const aTipL = a0 + step * 0.31;
      const aTipR = a0 + step * 0.49;
      const aPitchR = a0 + step * 0.56;
      const aFlankBotR = a0 + step * 0.64;
      const aRootEnd = a0 + step * 0.84;
      const pt = (r, a) => [
        Math.cos(a) * r,
        Math.sin(a) * r
      ];
      const p0 = pt(rRoot, aRootStart);
      if (i === 0) {
        shape.moveTo(p0[0], p0[1]);
      } else {
        shape.lineTo(p0[0], p0[1]);
      }
      const p1 = pt(rRoot, aFlankBotL);
      const p2 = pt(rPitch, aPitchL);
      const p3 = pt(rOut, aTipL);
      const p4 = pt(rOut, aTipR);
      const p5 = pt(rPitch, aPitchR);
      const p6 = pt(rRoot, aFlankBotR);
      const p7 = pt(rRoot, aRootEnd);
      shape.lineTo(p1[0], p1[1]);
      shape.lineTo(p2[0], p2[1]);
      shape.lineTo(p3[0], p3[1]);
      shape.lineTo(p4[0], p4[1]);
      shape.lineTo(p5[0], p5[1]);
      shape.lineTo(p6[0], p6[1]);
      shape.lineTo(p7[0], p7[1]);
    }
    shape.closePath();
    if (boreR > 1e-4 && boreR < rRoot * 0.9) {
      const hole = new Path();
      hole.absarc(0, 0, boreR, 0, Math.PI * 2, true);
      shape.holes.push(hole);
    }
    const bevelSize = Math.min(
      opts.bevel ?? Math.min(thickness * 0.12, mod * 0.14),
      thickness * 0.25,
      mod * 0.22
    );
    const depth = Math.max(1e-4, thickness - bevelSize * 2);
    const geo = new ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: bevelSize > 1e-5,
      bevelThickness: bevelSize,
      bevelSize,
      bevelSegments: 2,
      curveSegments: 16
    });
    geo.translate(0, 0, -depth / 2);
    const axis = opts.axis ?? "z";
    if (axis === "x") {
      geo.rotateY(Math.PI / 2);
    } else if (axis === "y") {
      geo.rotateX(Math.PI / 2);
    }
    geo.computeVertexNormals();
    const mat = createClayMaterial(opts.tone ?? "clayMid", {
      roughness: 0.52,
      metalness: 0.28
    });
    const mesh = new Mesh(geo, mat);
    mesh.name = "gear_body";
    configureSolidMesh(mesh, 18);
    group.add(mesh);
    return group;
  }
  function combustorRing(opts) {
    const group = new Group();
    group.name = "combustorRing";
    group.position.x = opts.x ?? 0;
    const rInner = Math.max(0.05, opts.rInner);
    const rOuter = Math.max(rInner + 0.08, opts.rOuter);
    const length = Math.max(0.1, opts.length);
    const cans = Math.max(1, Math.round(opts.cans ?? 8));
    const wallT = Math.max(0.02, (rOuter - rInner) * 0.14);
    const openDeg = opts.openDeg ?? 135;
    const outerLiner = cutawayCylinder({
      length,
      rOuter,
      rInner: Math.max(rInner + wallT, rOuter - wallT),
      openDeg,
      x0: -length / 2,
      tone: opts.tone ?? "clayDark",
      roughness: 0.62,
      metalness: 0.22,
      segments: 40
    });
    outerLiner.name = "combustor_outerLiner";
    group.add(outerLiner);
    const innerLiner = cutawayCylinder({
      length: length * 0.94,
      rOuter: Math.min(rOuter - wallT, rInner + wallT),
      rInner,
      openDeg,
      x0: -(length * 0.94) / 2,
      tone: "graphite",
      roughness: 0.56,
      metalness: 0.28,
      segments: 36
    });
    innerLiner.name = "combustor_innerLiner";
    group.add(innerLiner);
    const rMid = (rInner + rOuter) * 0.5;
    const annulusH = rOuter - rInner - wallT * 2;
    const nozzleR = Math.max(0.025, annulusH * 0.26);
    const flameR = Math.max(0.03, annulusH * 0.34);
    const flameLen = length * 0.68;
    const nozzleGeo = new CylinderGeometry(
      nozzleR * 0.72,
      nozzleR,
      length * 0.24,
      14
    );
    nozzleGeo.rotateZ(Math.PI / 2);
    const nozzleMat = createClayMaterial("graphite", {
      roughness: 0.42,
      metalness: 0.35
    });
    const flameProfile = [];
    const fSteps = 18;
    for (let i = 0; i <= fSteps; i++) {
      const t = i / fSteps;
      const rad = Math.max(
        2e-3,
        flameR * 1.28 * Math.sin(Math.pow(t, 0.52) * Math.PI)
      );
      flameProfile.push(new Vector2(rad, t * flameLen * 1.12));
    }
    const flameGeo = new LatheGeometry(flameProfile, 24);
    flameGeo.rotateZ(-Math.PI / 2);
    const flameVertexShader = (
      /* glsl */
      `
    varying vec2 vUv;
    varying vec3 vNormalView;
    varying vec3 vViewPos;
    uniform float uTime;
    uniform float uPhase;
    uniform float uIntensity;
    void main() {
      vUv = uv;
      vec3 displaced = position;
      float tip = smoothstep(0.12, 0.95, uv.y);
      float wobble = sin(uv.y * 14.0 - uTime * 11.0 + uPhase) * 0.018 * tip * uIntensity;
      float wobble2 = cos(uv.y * 9.5 - uTime * 8.0 + uPhase * 1.7) * 0.014 * tip * uIntensity;
      displaced.y += wobble;
      displaced.z += wobble2;
      vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
      vViewPos = -mvPos.xyz;
      vNormalView = normalize(normalMatrix * normal);
      gl_Position = projectionMatrix * mvPos;
    }
  `
    );
    const flameFragmentShader = (
      /* glsl */
      `
    varying vec2 vUv;
    varying vec3 vNormalView;
    varying vec3 vViewPos;
    uniform float uTime;
    uniform float uPhase;
    uniform float uIntensity;
    uniform float uOpacity;
    void main() {
      float axial = clamp(vUv.y, 0.0, 1.0);
      vec3 n = normalize(vNormalView);
      // Orthographic Fresnel edge falloff: incandescent white-gold heart, fiery amber body, feathered ember tail
      float coreMask = pow(clamp(abs(n.z), 0.0, 1.0), 0.92);
      float wisp = 0.76 + 0.24 * sin(axial * 20.0 - uTime * 14.0 + uPhase + vUv.x * 12.566);
      float wisp2 = 0.85 + 0.15 * cos(axial * 11.0 - uTime * 9.0 + uPhase * 2.1);

      // Physical jet-fuel flame thermal gradient: incandescent gold-white -> vivid jet amber -> deep crimson-ember tail
      vec3 cWhiteGold = vec3(1.0, 0.94, 0.72);
      vec3 cAmber = vec3(1.0, 0.44, 0.06);
      vec3 cEmber = vec3(0.88, 0.16, 0.04);
      vec3 col = mix(cWhiteGold, cAmber, smoothstep(0.05, 0.36, axial));
      col = mix(col, cEmber, smoothstep(0.36, 0.88, axial));
      // Incandescent heart only right at injector core center
      col = mix(col, cWhiteGold, pow(coreMask, 2.6) * (1.0 - smoothstep(0.08, 0.48, axial)) * 0.68);

      float headFade = smoothstep(0.0, 0.10, axial);
      float tailFade = 1.0 - smoothstep(0.56, 1.0, axial);
      float alpha = coreMask * headFade * tailFade * wisp * wisp2 * uOpacity * clamp(0.56 + 0.50 * uIntensity, 0.32, 1.25);
      if (alpha < 0.01) discard;
      gl_FragColor = vec4(col * (0.96 + 0.28 * uIntensity), clamp(alpha, 0.0, 0.96));
    }
  `
    );
    const flameMeshes = [];
    for (let i = 0; i < cans; i++) {
      const theta = i / cans * Math.PI * 2;
      const cy = Math.sin(theta) * rMid;
      const cz = Math.cos(theta) * rMid;
      const nozzle = new Mesh(nozzleGeo, nozzleMat);
      nozzle.name = `combustor_nozzle_${i}`;
      nozzle.position.set(-length * 0.36, cy, cz);
      configureSolidMesh(nozzle, 24);
      group.add(nozzle);
      const flameMat = new ShaderMaterial({
        vertexShader: flameVertexShader,
        fragmentShader: flameFragmentShader,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: i * 1.37 },
          uIntensity: { value: 1 },
          uOpacity: { value: 0.92 }
        },
        transparent: true,
        depthWrite: false,
        side: DoubleSide
      });
      flameMat.userData.isFlame = true;
      flameMat.userData.isShaderFlame = true;
      flameMat.userData.baseOpacity = 0.92;
      flameMat.userData.baseTransparent = true;
      const flame = new Mesh(flameGeo, flameMat);
      flame.name = `combustor_flame_${i}`;
      flame.position.set(-length * 0.25, cy, cz);
      flame.renderOrder = 5;
      flame.userData.isFlame = true;
      group.add(flame);
      flameMeshes.push(flame);
    }
    group.userData.flameMeshes = flameMeshes;
    return group;
  }
  function baseMount(opts) {
    const group = new Group();
    group.name = "baseMount";
    group.userData.isBaseMount = true;
    const radius = Math.max(0.5, opts.radius ?? 6);
    const planeSize = radius * 4.5;
    const shadowGeo = new PlaneGeometry(planeSize, planeSize);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new ShadowMaterial({
      color: 1711136,
      opacity: 0.04,
      depthWrite: false
    });
    const shadowPlane = new Mesh(shadowGeo, shadowMat);
    shadowPlane.name = "baseMount_shadowPlane";
    shadowPlane.position.y = opts.y;
    shadowPlane.receiveShadow = true;
    group.add(shadowPlane);
    const contactGeo = new PlaneGeometry(radius * 2.25, radius * 1.45);
    contactGeo.rotateX(-Math.PI / 2);
    const contactMat = new ShaderMaterial({
      uniforms: {
        uColor: { value: new Color(1579551) },
        uOpacity: { value: 0.2 }
      },
      vertexShader: (
        /* glsl */
        `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `
      ),
      fragmentShader: (
        /* glsl */
        `
      varying vec2 vUv;
      uniform vec3 uColor;
      uniform float uOpacity;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r2 = dot(p, p);
        float alpha = exp(-r2 * 3.8) * smoothstep(1.0, 0.15, sqrt(r2)) * uOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(uColor, alpha);
      }
    `
      ),
      transparent: true,
      depthWrite: false
    });
    const contactShadow = new Mesh(contactGeo, contactMat);
    contactShadow.name = "baseMount_contactShadow";
    contactShadow.position.y = opts.y + 1e-3;
    contactShadow.renderOrder = 1;
    group.add(contactShadow);
    const ringPts = [];
    const ringSegs = 96;
    for (let i = 0; i < ringSegs; i++) {
      const a = i / ringSegs * Math.PI * 2;
      ringPts.push(
        new Vector3(
          Math.cos(a) * radius,
          opts.y + 2e-3,
          Math.sin(a) * radius
        )
      );
    }
    const ringGeo = new BufferGeometry().setFromPoints(ringPts);
    const ringMat = new LineBasicMaterial({
      color: ARCHITECTURAL_EDGE_COLOR,
      transparent: true,
      opacity: 0.09,
      depthWrite: false
    });
    const ring = new LineLoop(ringGeo, ringMat);
    ring.name = "baseMount_ring";
    group.add(ring);
    group.userData.shadowMaterial = shadowMat;
    group.userData.contactMaterial = contactMat;
    group.userData.ringMaterial = ringMat;
    return group;
  }
  function resolveAccentHex(color) {
    return typeof color === "number" ? color : ACCENT_TOKENS[color];
  }
  function buildAirRibbonGeometry(curve, segments, halfWidth, curvePhase) {
    const segs = Math.max(12, Math.round(segments));
    const vertsPerStrip = (segs + 1) * 2;
    const totalVerts = vertsPerStrip * 2;
    const positions = new Float32Array(totalVerts * 3);
    const normals = new Float32Array(totalVerts * 3);
    const uvs = new Float32Array(totalVerts * 2);
    const phases = new Float32Array(totalVerts);
    const indices = [];
    const points = [];
    const tangents = [];
    const normA = [];
    const normB = [];
    const upRef = new Vector3(0, 1, 0);
    const altRef = new Vector3(1, 0, 0);
    const prevN = new Vector3();
    const curN = new Vector3();
    const curB = new Vector3();
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = curve.getPoint(t);
      const tan = curve.getTangent(t).normalize();
      points.push(p);
      tangents.push(tan);
      if (i === 0) {
        const ref = Math.abs(tan.dot(upRef)) > 0.9 ? altRef : upRef;
        prevN.crossVectors(tan, ref).normalize();
      } else {
        curN.copy(prevN).addScaledVector(tan, -prevN.dot(tan));
        if (curN.lengthSq() < 1e-8) {
          const ref = Math.abs(tan.dot(upRef)) > 0.9 ? altRef : upRef;
          curN.crossVectors(tan, ref);
        }
        curN.normalize();
        prevN.copy(curN);
      }
      curB.crossVectors(tan, prevN).normalize();
      normA.push(prevN.clone());
      normB.push(curB.clone());
    }
    for (let strip = 0; strip < 2; strip++) {
      const vOffset = strip * vertsPerStrip;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const p = points[i];
        const side = strip === 0 ? normA[i] : normB[i];
        const nrm = strip === 0 ? normB[i] : normA[i];
        const endTaper = 0.68 + 0.32 * Math.sin(t * Math.PI);
        const w = halfWidth * endTaper;
        const idx0 = vOffset + i * 2;
        const idx1 = idx0 + 1;
        positions[idx0 * 3] = p.x - side.x * w;
        positions[idx0 * 3 + 1] = p.y - side.y * w;
        positions[idx0 * 3 + 2] = p.z - side.z * w;
        positions[idx1 * 3] = p.x + side.x * w;
        positions[idx1 * 3 + 1] = p.y + side.y * w;
        positions[idx1 * 3 + 2] = p.z + side.z * w;
        normals[idx0 * 3] = nrm.x;
        normals[idx0 * 3 + 1] = nrm.y;
        normals[idx0 * 3 + 2] = nrm.z;
        normals[idx1 * 3] = nrm.x;
        normals[idx1 * 3 + 1] = nrm.y;
        normals[idx1 * 3 + 2] = nrm.z;
        uvs[idx0 * 2] = t;
        uvs[idx0 * 2 + 1] = 0;
        uvs[idx1 * 2] = t;
        uvs[idx1 * 2 + 1] = 1;
        phases[idx0] = curvePhase;
        phases[idx1] = curvePhase;
        if (i < segs) {
          const a = idx0;
          const b = idx1;
          const c = idx0 + 2;
          const d = idx1 + 2;
          indices.push(a, b, d, a, d, c);
        }
      }
    }
    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(positions, 3));
    geo.setAttribute("normal", new BufferAttribute(normals, 3));
    geo.setAttribute("uv", new BufferAttribute(uvs, 2));
    geo.setAttribute("aPhase", new BufferAttribute(phases, 1));
    geo.setIndex(indices);
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    return geo;
  }
  function flowRibbon(opts) {
    const group = new Group();
    group.name = "flowRibbon";
    group.userData.isFlowRibbon = true;
    if (opts.curves.length === 0) {
      throw new Error("flowRibbon() requires at least one 3D curve.");
    }
    const baseHex = resolveAccentHex(opts.color);
    const hasColorStops = Boolean(opts.colorStops);
    const stopStartHex = opts.colorStops ? resolveAccentHex(opts.colorStops.start) : baseHex;
    const stopMidHex = opts.colorStops?.mid !== void 0 ? resolveAccentHex(opts.colorStops.mid) : opts.colorStops ? stopStartHex : baseHex;
    const stopEndHex = opts.colorStops?.end !== void 0 ? resolveAccentHex(opts.colorStops.end) : baseHex;
    const midStop = Math.max(
      0.08,
      Math.min(0.92, opts.colorStops?.midAt ?? 0.5)
    );
    const baseRadius = Math.max(5e-3, opts.radius ?? 0.035);
    const baseSpeed = opts.speed ?? 0.55;
    const baseOpacity = opts.opacity ?? 0.28;
    const swirlAmp = opts.swirlAmp ?? baseRadius * 0.75;
    const swirlFreq = opts.swirlFreq ?? 3;
    const splineCurves = opts.curves.map((pts, i) => {
      if (pts.length < 2) {
        throw new Error(`flowRibbon() curve ${i} requires at least 2 points.`);
      }
      return new CatmullRomCurve3(
        pts.map(([x, y, z]) => new Vector3(x, y, z)),
        false,
        "catmullrom",
        0.4
      );
    });
    const cStart = new Color(stopStartHex);
    const cMid = new Color(stopMidHex);
    const cEnd = new Color(stopEndHex);
    const ribbonVertexShader = (
      /* glsl */
      `
    attribute float aPhase;
    varying vec2 vUv;
    varying float vPhase;
    void main() {
      vUv = uv;
      vPhase = aPhase;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `
    );
    const ribbonFragmentShader = (
      /* glsl */
      `
    varying vec2 vUv;
    varying float vPhase;
    uniform float uTime;
    uniform float uOpacity;
    uniform vec3 uColorStart;
    uniform vec3 uColorMid;
    uniform vec3 uColorEnd;
    uniform float uMidStop;
    void main() {
      float t = clamp(vUv.x, 0.0, 1.0);
      // Soft Gaussian cross-section: crisp airy core fading smoothly to invisible edges
      float across = abs(vUv.y - 0.5) * 2.0;
      float radial = exp(-across * across * 4.4);
      // Graceful axial intake & exhaust feathering
      float endFade = smoothstep(0.0, 0.14, t) * (1.0 - smoothstep(0.84, 1.0, t));

      // Multi-harmonic animated aerodynamic wind wisps
      float wisp1 = 0.52 + 0.48 * sin(t * 15.0 - uTime * 6.8 + vPhase * 6.28318);
      float wisp2 = 0.62 + 0.38 * sin(t * 27.0 - uTime * 10.6 - vPhase * 4.1);
      float streak = pow(max(0.0, wisp1 * wisp2), 0.72);
      float flowPattern = 0.30 + 0.70 * streak;

      // Smooth 3-stop axial thermal gradient: holds pure start color through intake,
      // warms cleanly through midStop, then shifts decisively into hot end color.
      float s1 = smoothstep(uMidStop * 0.52, uMidStop, t);
      float s2 = smoothstep(uMidStop, min(0.96, uMidStop + 0.22), t);
      vec3 col = mix(uColorStart, uColorMid, s1);
      col = mix(col, uColorEnd, s2);
      // Subtle luminous filament highlight right down the center of the air wisp
      col = mix(col, vec3(1.0), pow(radial, 2.8) * 0.24 * streak);

      float alpha = radial * endFade * flowPattern * uOpacity;
      if (alpha < 0.008) discard;
      gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.88));
    }
  `
    );
    const ribbonBaseOpacity = Math.min(0.88, baseOpacity * 1.95 + 0.12);
    const ribbonMat = new ShaderMaterial({
      vertexShader: ribbonVertexShader,
      fragmentShader: ribbonFragmentShader,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: ribbonBaseOpacity },
        uColorStart: { value: cStart.clone() },
        uColorMid: { value: cMid.clone() },
        uColorEnd: { value: cEnd.clone() },
        uMidStop: { value: midStop }
      },
      transparent: true,
      depthWrite: false,
      side: DoubleSide
    });
    ribbonMat.userData.isFlowRibbon = true;
    ribbonMat.userData.baseOpacity = ribbonBaseOpacity;
    ribbonMat.userData.baseTransparent = true;
    const ribbonHalfWidth = baseRadius * 2.55;
    const tubeMeshes = [];
    for (let i = 0; i < splineCurves.length; i++) {
      const curve = splineCurves[i];
      const ribbonGeo = buildAirRibbonGeometry(
        curve,
        84,
        ribbonHalfWidth,
        i * 0.6180339887 % 1
      );
      const ribbonMesh = new Mesh(ribbonGeo, ribbonMat);
      ribbonMesh.name = `flowRibbon_tube_${i}`;
      ribbonMesh.renderOrder = 3;
      ribbonMesh.userData.isFlowRibbon = true;
      group.add(ribbonMesh);
      tubeMeshes.push(ribbonMesh);
    }
    const totalParticles = Math.max(
      splineCurves.length,
      Math.round(opts.particleCount ?? splineCurves.length * 8)
    );
    const streakGeo = new SphereGeometry(baseRadius * 0.44, 8, 6);
    streakGeo.scale(0.45, 5.2, 0.45);
    const particleBaseOpacity = Math.min(0.76, baseOpacity * 1.65 + 0.16);
    const particleMat = new MeshBasicMaterial({
      color: 16777215,
      transparent: true,
      opacity: particleBaseOpacity,
      depthWrite: false
    });
    particleMat.userData.isFlowRibbon = true;
    particleMat.userData.baseOpacity = particleBaseOpacity;
    particleMat.userData.baseTransparent = true;
    const instanced = new InstancedMesh(
      streakGeo,
      particleMat,
      totalParticles
    );
    instanced.name = "flowRibbon_particles";
    instanced.renderOrder = 4;
    instanced.frustumCulled = false;
    instanced.userData.isFlowRibbon = true;
    group.add(instanced);
    const particles = [];
    for (let i = 0; i < totalParticles; i++) {
      const curveIndex = i % splineCurves.length;
      const indexInCurve = Math.floor(i / splineCurves.length);
      const countInCurve = Math.ceil(
        (totalParticles - curveIndex) / splineCurves.length
      );
      particles.push({
        curveIndex,
        phase: (indexInCurve + curveIndex * 0.37 % 1) / Math.max(1, countInCurve) % 1,
        swirlPhase: i * 2.399963229728653 % (Math.PI * 2),
        // golden angle
        radialScale: 0.45 + 0.55 * (i * 0.6180339887 % 1),
        sizeScale: 0.78 + 0.42 * ((i + 3) * 0.381966 % 1)
      });
    }
    const pos = new Vector3();
    const tan = new Vector3();
    const upVec = new Vector3(0, 1, 0);
    const altUp = new Vector3(1, 0, 0);
    const sideA = new Vector3();
    const sideB = new Vector3();
    const quat = new Quaternion();
    const scaleVec = new Vector3();
    const mat4 = new Matrix4();
    const instColor = new Color();
    let flowTime = 0;
    const smoothstep = (e0, e1, x) => {
      const t = Math.max(0, Math.min(1, (x - e0) / Math.max(1e-6, e1 - e0)));
      return t * t * (3 - 2 * t);
    };
    const update = (dt, updateOpts = {}) => {
      const safeDt = Number.isFinite(dt) ? Math.max(0, Math.min(dt, 0.25)) : 0;
      const speedScale = updateOpts.speedScale ?? 1;
      const opacityScale = Math.max(0, Math.min(2, updateOpts.opacityScale ?? 1));
      const radiusScale = Math.max(0.15, updateOpts.radiusScale ?? 1);
      flowTime += safeDt * baseSpeed * speedScale;
      ribbonMat.uniforms.uTime.value = flowTime;
      if (updateOpts.colorHex !== void 0) {
        if (hasColorStops) {
          cEnd.setHex(updateOpts.colorHex);
          ribbonMat.uniforms.uColorEnd.value.copy(cEnd);
        } else {
          cStart.setHex(updateOpts.colorHex);
          cMid.setHex(updateOpts.colorHex);
          cEnd.setHex(updateOpts.colorHex);
          ribbonMat.uniforms.uColorStart.value.copy(cStart);
          ribbonMat.uniforms.uColorMid.value.copy(cMid);
          ribbonMat.uniforms.uColorEnd.value.copy(cEnd);
        }
      }
      const focusOpacity = typeof group.userData.focusOpacityScale === "number" ? group.userData.focusOpacityScale : 1;
      const revealAlpha = typeof group.userData.revealAlpha === "number" ? group.userData.revealAlpha : 1;
      const effOpacity = opacityScale * focusOpacity * revealAlpha;
      ribbonMat.uniforms.uOpacity.value = Math.min(
        0.92,
        ribbonBaseOpacity * effOpacity
      );
      particleMat.opacity = Math.min(
        0.85,
        particleMat.userData.baseOpacity * effOpacity
      );
      const stretchZ = 0.85 + 0.5 * Math.min(2.5, Math.abs(speedScale));
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.phase = ((p.phase + safeDt * baseSpeed * speedScale) % 1 + 1) % 1;
        const curve = splineCurves[p.curveIndex];
        curve.getPoint(p.phase, pos);
        curve.getTangent(p.phase, tan).normalize();
        const refUp = Math.abs(tan.dot(upVec)) > 0.92 ? altUp : upVec;
        sideA.crossVectors(tan, refUp).normalize();
        sideB.crossVectors(tan, sideA).normalize();
        const swirlAngle = p.swirlPhase + p.phase * Math.PI * 2 * swirlFreq;
        const offsetR = swirlAmp * p.radialScale * radiusScale;
        pos.addScaledVector(sideA, Math.cos(swirlAngle) * offsetR);
        pos.addScaledVector(sideB, Math.sin(swirlAngle) * offsetR);
        const edgeTaper = Math.sin(p.phase * Math.PI);
        const s = p.sizeScale * radiusScale * (0.25 + 0.75 * edgeTaper);
        quat.setFromUnitVectors(upVec, tan);
        scaleVec.set(s, s * stretchZ, s);
        mat4.compose(pos, quat, scaleVec);
        instanced.setMatrixAt(i, mat4);
        const s1 = smoothstep(midStop * 0.52, midStop, p.phase);
        const s2 = smoothstep(midStop, Math.min(0.96, midStop + 0.22), p.phase);
        instColor.copy(cStart).lerp(cMid, s1).lerp(cEnd, s2);
        instanced.setColorAt(i, instColor);
      }
      instanced.instanceMatrix.needsUpdate = true;
      if (instanced.instanceColor) {
        instanced.instanceColor.needsUpdate = true;
      }
    };
    update(0);
    group.userData.tubeMeshes = tubeMeshes;
    group.userData.instancedMesh = instanced;
    return { group, update };
  }
  function buildGlassVesselGeometry(opts) {
    const height = Math.max(0.05, opts.height);
    const y0 = opts.y0 ?? 0;
    const rOuter = Math.max(0.04, opts.rOuter);
    const rInner = Math.max(0.01, Math.min(rOuter - 5e-3, opts.rInner));
    const rOuterTop = Math.max(0.04, opts.rOuterTop ?? rOuter);
    const rInnerTop = Math.max(0.01, Math.min(rOuterTop - 5e-3, opts.rInnerTop ?? rInner));
    const baseThick = Math.max(0.01, Math.min(height * 0.45, opts.baseThick ?? 0.14));
    const hasNeck = typeof opts.neckHeight === "number" && opts.neckHeight > 1e-3;
    const neckHeight = hasNeck ? opts.neckHeight : 0;
    const neckROuter = hasNeck ? Math.max(0.03, Math.min(rOuterTop, opts.neckROuter ?? rOuterTop * 0.42)) : rOuterTop;
    const neckRInner = hasNeck ? Math.max(
      0.01,
      Math.min(neckROuter - 5e-3, opts.neckRInner ?? neckROuter * 0.72)
    ) : rInnerTop;
    const openDeg = Math.max(0, Math.min(359, opts.openDeg ?? 125));
    const isCutaway = openDeg > 0.01;
    const sweepRad = (360 - openDeg) * DEG2RAD;
    const segs = Math.max(12, Math.round(opts.segments ?? 48));
    const thetaStart = opts.startDeg !== void 0 ? opts.startDeg * DEG2RAD : isCutaway ? (15 + openDeg / 2) * DEG2RAD : 0;
    const thetas = [];
    for (let i = 0; i <= segs; i++) {
      const frac = i / segs;
      thetas.push(
        isCutaway ? thetaStart + frac * sweepRad : thetaStart + (i === segs ? 0 : frac * Math.PI * 2)
      );
    }
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];
    const pushVertex = (px, py, pz, nx, ny, nz, u, v) => {
      const idx = positions.length / 3;
      positions.push(px, py, pz);
      normals.push(nx, ny, nz);
      uvs.push(u, v);
      return idx;
    };
    const addRevolvedStrip = (yA, rA, yB, rB, outward) => {
      const dy = yB - yA;
      const dr = rB - rA;
      const len = Math.hypot(dy, dr) || 1;
      const sign = outward ? 1 : -1;
      const nr = sign * dy / len;
      const ny = -sign * dr / len;
      const startIdx = positions.length / 3;
      for (let i = 0; i <= segs; i++) {
        const t = thetas[i] ?? 0;
        const s = Math.sin(t);
        const c = Math.cos(t);
        const u = i / segs;
        pushVertex(rA * s, yA, rA * c, nr * s, ny, nr * c, u, 0);
        pushVertex(rB * s, yB, rB * c, nr * s, ny, nr * c, u, 1);
      }
      for (let i = 0; i < segs; i++) {
        const a = startIdx + i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        if (outward) {
          indices.push(a, c, d, a, d, b);
        } else {
          indices.push(a, d, c, a, b, d);
        }
      }
    };
    const addSectorDisc = (y, rMax, normalY) => {
      const centerIdx = pushVertex(0, y, 0, 0, normalY, 0, 0.5, 0.5);
      const rimStart = positions.length / 3;
      for (let i = 0; i <= segs; i++) {
        const t = thetas[i] ?? 0;
        const s = Math.sin(t);
        const c = Math.cos(t);
        pushVertex(rMax * s, y, rMax * c, 0, normalY, 0, 0.5 + 0.5 * s, 0.5 + 0.5 * c);
      }
      for (let i = 0; i < segs; i++) {
        const r0 = rimStart + i;
        const r1 = rimStart + i + 1;
        if (normalY > 0) {
          indices.push(centerIdx, r0, r1);
        } else {
          indices.push(centerIdx, r1, r0);
        }
      }
    };
    const addAnnularRim = (y, rIn, rOut, normalY) => {
      const rimStart = positions.length / 3;
      for (let i = 0; i <= segs; i++) {
        const t = thetas[i] ?? 0;
        const s = Math.sin(t);
        const c = Math.cos(t);
        const u = i / segs;
        pushVertex(rIn * s, y, rIn * c, 0, normalY, 0, u, 0);
        pushVertex(rOut * s, y, rOut * c, 0, normalY, 0, u, 1);
      }
      for (let i = 0; i < segs; i++) {
        const in0 = rimStart + i * 2;
        const out0 = in0 + 1;
        const in1 = in0 + 2;
        const out1 = in0 + 3;
        if (normalY > 0) {
          indices.push(in0, out0, out1, in0, out1, in1);
        } else {
          indices.push(in0, out1, out0, in0, in1, out1);
        }
      }
    };
    const addCutQuad = (t, isStartFace, rA0, rA1, yA, rB0, rB1, yB) => {
      const s = Math.sin(t);
      const c = Math.cos(t);
      const nx = isStartFace ? -c : c;
      const nz = isStartFace ? s : -s;
      const v0 = pushVertex(rA0 * s, yA, rA0 * c, nx, 0, nz, 0, 0);
      const v1 = pushVertex(rA1 * s, yA, rA1 * c, nx, 0, nz, 1, 0);
      const v2 = pushVertex(rB1 * s, yB, rB1 * c, nx, 0, nz, 1, 1);
      const v3 = pushVertex(rB0 * s, yB, rB0 * c, nx, 0, nz, 0, 1);
      if (isStartFace) {
        indices.push(v0, v1, v2, v0, v2, v3);
      } else {
        indices.push(v0, v2, v1, v0, v3, v2);
      }
    };
    const addBaseCutFace = (t, isStartFace) => {
      const s = Math.sin(t);
      const c = Math.cos(t);
      const nx = isStartFace ? -c : c;
      const nz = isStartFace ? s : -s;
      const b0 = pushVertex(0, y0, 0, nx, 0, nz, 0, 0);
      const b1 = pushVertex(rOuter * s, y0, rOuter * c, nx, 0, nz, 1, 0);
      const tOut = pushVertex(rOuter * s, yBase, rOuter * c, nx, 0, nz, 1, 1);
      const tIn = pushVertex(rInner * s, yBase, rInner * c, nx, 0, nz, rInner / rOuter, 1);
      const t0 = pushVertex(0, yBase, 0, nx, 0, nz, 0, 1);
      if (isStartFace) {
        indices.push(b0, b1, tIn, b0, tIn, t0, b1, tOut, tIn);
      } else {
        indices.push(b0, tIn, b1, b0, t0, tIn, b1, tIn, tOut);
      }
    };
    const yBase = y0 + baseThick;
    const yBodyTop = y0 + height;
    const sections = [];
    if (hasNeck) {
      const availH = Math.max(0.05, yBodyTop - yBase);
      const defaultShoulderH = Math.max(0.16, (rOuterTop - neckROuter) * 0.48);
      const shoulderH = Math.min(
        availH * 0.34,
        Math.max(0.04, opts.shoulderHeight ?? defaultShoulderH)
      );
      const yShoulderStart = yBodyTop - shoulderH;
      sections.push({
        yA: yBase,
        yB: yShoulderStart,
        rInA: rInner,
        rInB: rInnerTop,
        rOutA: rOuter,
        rOutB: rOuterTop
      });
      sections.push({
        yA: yShoulderStart,
        yB: yBodyTop,
        rInA: rInnerTop,
        rInB: neckRInner,
        rOutA: rOuterTop,
        rOutB: neckROuter
      });
      sections.push({
        yA: yBodyTop,
        yB: yBodyTop + neckHeight,
        rInA: neckRInner,
        rInB: neckRInner,
        rOutA: neckROuter,
        rOutB: neckROuter
      });
    } else {
      sections.push({
        yA: yBase,
        yB: yBodyTop,
        rInA: rInner,
        rInB: rInnerTop,
        rOutA: rOuter,
        rOutB: rOuterTop
      });
    }
    addSectorDisc(y0, rOuter, -1);
    addRevolvedStrip(y0, rOuter, yBase, rOuter, true);
    addSectorDisc(yBase, rInner, 1);
    for (const sec of sections) {
      addRevolvedStrip(sec.yA, sec.rOutA, sec.yB, sec.rOutB, true);
      addRevolvedStrip(sec.yA, sec.rInA, sec.yB, sec.rInB, false);
    }
    const topSec = sections[sections.length - 1];
    addAnnularRim(topSec.yB, topSec.rInB, topSec.rOutB, 1);
    if (isCutaway) {
      const t0 = thetas[0] ?? thetaStart;
      const t1 = thetas[segs] ?? thetaStart + sweepRad;
      for (const [t, isStart] of [
        [t0, true],
        [t1, false]
      ]) {
        addBaseCutFace(t, isStart);
        for (const sec of sections) {
          addCutQuad(
            t,
            isStart,
            sec.rInA,
            sec.rOutA,
            sec.yA,
            sec.rInB,
            sec.rOutB,
            sec.yB
          );
        }
      }
    }
    const geo = new BufferGeometry();
    geo.setAttribute("position", new Float32BufferAttribute(positions, 3));
    geo.setAttribute("normal", new Float32BufferAttribute(normals, 3));
    geo.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    return geo;
  }
  function glassVessel(opts) {
    const group = new Group();
    group.name = "glassVessel";
    group.userData.isGlass = true;
    const opacity = opts.opacity ?? 0.34;
    const geo = buildGlassVesselGeometry(opts);
    const mat = new MeshStandardMaterial({
      color: opts.color ?? 15660022,
      roughness: 0.18,
      metalness: 0.08,
      transparent: true,
      opacity,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1
    });
    mat.userData.isGlass = true;
    mat.userData.baseColorHex = opts.color ?? 15660022;
    mat.userData.baseOpacity = opacity;
    mat.userData.baseTransparent = true;
    const mesh = new Mesh(geo, mat);
    mesh.name = "glassVessel_shell";
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.renderOrder = 5;
    mesh.userData.isGlass = true;
    addArchitecturalEdges(mesh, opts.edgeThresholdDeg ?? 20, { opacity: 0.44 });
    if (opts.axis === "x") {
      const orient = new Group();
      orient.name = "glassVessel_axisX";
      orient.rotation.z = -Math.PI / 2;
      orient.add(mesh);
      group.add(orient);
    } else {
      group.add(mesh);
    }
    group.userData.shellMesh = mesh;
    return group;
  }
  function buildLiquidVolumeGeometry(opts) {
    const height = Math.max(0.01, opts.height);
    const radius = Math.max(0.01, opts.radius);
    const y0 = opts.y0 ?? 0;
    const y1 = y0 + height;
    const openDeg = Math.max(0, Math.min(359, opts.openDeg ?? 125));
    const isCutaway = openDeg > 0.01;
    const sweepRad = (360 - openDeg) * DEG2RAD;
    const segs = Math.max(12, Math.round(opts.segments ?? 48));
    const thetaStart = opts.startDeg !== void 0 ? opts.startDeg * DEG2RAD : isCutaway ? (15 + openDeg / 2) * DEG2RAD : 0;
    const thetas = [];
    for (let i = 0; i <= segs; i++) {
      const frac = i / segs;
      thetas.push(
        isCutaway ? thetaStart + frac * sweepRad : thetaStart + (i === segs ? 0 : frac * Math.PI * 2)
      );
    }
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];
    const pushVertex = (px, py, pz, nx, ny, nz, u, v) => {
      const idx = positions.length / 3;
      positions.push(px, py, pz);
      normals.push(nx, ny, nz);
      uvs.push(u, v);
      return idx;
    };
    const wallStart = positions.length / 3;
    for (let i = 0; i <= segs; i++) {
      const t = thetas[i] ?? 0;
      const s = Math.sin(t);
      const c = Math.cos(t);
      const u = i / segs;
      pushVertex(radius * s, y0, radius * c, s, 0, c, u, 0);
      pushVertex(radius * s, y1, radius * c, s, 0, c, u, 1);
    }
    for (let i = 0; i < segs; i++) {
      const a = wallStart + i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, d, a, d, b);
    }
    const botCenter = pushVertex(0, y0, 0, 0, -1, 0, 0.5, 0.5);
    const botRim = positions.length / 3;
    for (let i = 0; i <= segs; i++) {
      const t = thetas[i] ?? 0;
      const s = Math.sin(t);
      const c = Math.cos(t);
      pushVertex(radius * s, y0, radius * c, 0, -1, 0, 0.5 + 0.5 * s, 0.5 + 0.5 * c);
    }
    for (let i = 0; i < segs; i++) {
      indices.push(botCenter, botRim + i + 1, botRim + i);
    }
    const topCenter = pushVertex(0, y1, 0, 0, 1, 0, 0.5, 0.5);
    const topRim = positions.length / 3;
    for (let i = 0; i <= segs; i++) {
      const t = thetas[i] ?? 0;
      const s = Math.sin(t);
      const c = Math.cos(t);
      pushVertex(radius * s, y1, radius * c, 0, 1, 0, 0.5 + 0.5 * s, 0.5 + 0.5 * c);
    }
    for (let i = 0; i < segs; i++) {
      indices.push(topCenter, topRim + i, topRim + i + 1);
    }
    if (isCutaway) {
      const t0 = thetas[0] ?? thetaStart;
      const s0 = Math.sin(t0);
      const c0 = Math.cos(t0);
      const f1a = pushVertex(0, y0, 0, -c0, 0, s0, 0, 0);
      const f1b = pushVertex(radius * s0, y0, radius * c0, -c0, 0, s0, 1, 0);
      const f1c = pushVertex(radius * s0, y1, radius * c0, -c0, 0, s0, 1, 1);
      const f1d = pushVertex(0, y1, 0, -c0, 0, s0, 0, 1);
      indices.push(f1a, f1b, f1c, f1a, f1c, f1d);
      const t1 = thetas[segs] ?? thetaStart + sweepRad;
      const s1 = Math.sin(t1);
      const c1 = Math.cos(t1);
      const f2a = pushVertex(0, y0, 0, c1, 0, -s1, 0, 0);
      const f2b = pushVertex(radius * s1, y0, radius * c1, c1, 0, -s1, 1, 0);
      const f2c = pushVertex(radius * s1, y1, radius * c1, c1, 0, -s1, 1, 1);
      const f2d = pushVertex(0, y1, 0, c1, 0, -s1, 0, 1);
      indices.push(f2a, f2c, f2b, f2a, f2d, f2c);
    }
    const geo = new BufferGeometry();
    geo.setAttribute("position", new Float32BufferAttribute(positions, 3));
    geo.setAttribute("normal", new Float32BufferAttribute(normals, 3));
    geo.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    return geo;
  }
  function liquidVolume(opts) {
    const group = new Group();
    group.name = "liquidVolume";
    group.userData.isLiquid = true;
    const baseHex = resolveAccentHex(opts.color ?? "gold");
    const opacity = opts.opacity ?? 0.72;
    const geo = buildLiquidVolumeGeometry(opts);
    const mat = new MeshStandardMaterial({
      color: baseHex,
      emissive: baseHex,
      emissiveIntensity: 0.16,
      roughness: 0.16,
      metalness: 0.04,
      transparent: true,
      opacity,
      depthWrite: false
    });
    mat.userData.isLiquid = true;
    mat.userData.baseColorHex = baseHex;
    mat.userData.baseOpacity = opacity;
    mat.userData.baseTransparent = true;
    const mesh = new Mesh(geo, mat);
    mesh.name = "liquidVolume_body";
    mesh.renderOrder = 3;
    mesh.userData.isLiquid = true;
    group.add(mesh);
    const yTop = (opts.y0 ?? 0) + Math.max(0.01, opts.height);
    const radius = Math.max(0.01, opts.radius);
    const openDeg = Math.max(0, Math.min(359, opts.openDeg ?? 125));
    const isCutaway = openDeg > 0.01;
    const sweepRad = (360 - openDeg) * DEG2RAD;
    const segs = Math.max(12, Math.round(opts.segments ?? 48));
    const thetaStart = opts.startDeg !== void 0 ? opts.startDeg * DEG2RAD : isCutaway ? (15 + openDeg / 2) * DEG2RAD : 0;
    const rimPts = [];
    if (isCutaway) {
      rimPts.push(new Vector3(0, yTop + 4e-3, 0));
    }
    for (let i = 0; i <= segs; i++) {
      const frac = i / segs;
      const t = isCutaway ? thetaStart + frac * sweepRad : thetaStart + frac * Math.PI * 2;
      rimPts.push(new Vector3(radius * Math.sin(t), yTop + 4e-3, radius * Math.cos(t)));
    }
    if (isCutaway) {
      rimPts.push(new Vector3(0, yTop + 4e-3, 0));
    }
    const meniscusGeo = new TubeGeometry(
      new CatmullRomCurve3(rimPts, false, "centripetal", 0.05),
      Math.max(24, segs + 8),
      Math.max(8e-3, radius * 0.015),
      8,
      false
    );
    const meniscusColor = new Color(baseHex).lerp(new Color(16777215), 0.45);
    const meniscusMat = new MeshStandardMaterial({
      color: meniscusColor,
      emissive: meniscusColor,
      emissiveIntensity: 0.35,
      roughness: 0.14,
      metalness: 0.06,
      transparent: true,
      opacity: Math.min(0.95, opacity + 0.16),
      depthWrite: false
    });
    meniscusMat.userData.isLiquid = true;
    meniscusMat.userData.baseColorHex = meniscusColor.getHex();
    meniscusMat.userData.baseOpacity = meniscusMat.opacity;
    meniscusMat.userData.baseTransparent = true;
    const meniscusMesh = new Mesh(meniscusGeo, meniscusMat);
    meniscusMesh.name = "liquidVolume_meniscus";
    meniscusMesh.renderOrder = 4;
    meniscusMesh.userData.isLiquid = true;
    group.add(meniscusMesh);
    group.userData.liquidMesh = mesh;
    group.userData.meniscusMesh = meniscusMesh;
    return group;
  }
  function pistonPlunger(opts) {
    const group = new Group();
    group.name = "pistonPlunger";
    const r = Math.max(0.04, opts.r);
    const headLength = Math.max(0.06, opts.headLength ?? r * 0.65);
    const rodLength = Math.max(0.25, opts.rodLength ?? r * 2);
    const springTurns = Math.max(2, Math.round(opts.springTurns ?? 6));
    const withSpring = opts.withSpring !== false;
    const tone = opts.tone ?? "clayDark";
    const rodTone = opts.rodTone ?? "graphite";
    const axisGroup = new Group();
    axisGroup.name = "pistonPlunger_axis";
    if (opts.axis === "y") {
      axisGroup.rotation.z = Math.PI / 2;
    }
    group.add(axisGroup);
    const movingGroup = new Group();
    movingGroup.name = "pistonPlunger_moving";
    axisGroup.add(movingGroup);
    const headGeo = new CylinderGeometry(r, r, headLength, 32);
    headGeo.rotateZ(Math.PI / 2);
    const headMat = createClayMaterial(tone, { roughness: 0.56, metalness: 0.2 });
    const headMesh = new Mesh(headGeo, headMat);
    headMesh.name = "pistonPlunger_head";
    configureSolidMesh(headMesh, 22);
    movingGroup.add(headMesh);
    const sealGeo = new CylinderGeometry(r * 1.035, r * 1.035, headLength * 0.14, 32);
    sealGeo.rotateZ(Math.PI / 2);
    const sealMat = createClayMaterial(rodTone, { roughness: 0.42, metalness: 0.34 });
    for (const [idx, sign] of [
      [0, -1],
      [1, 1]
    ]) {
      const seal = new Mesh(sealGeo, sealMat);
      seal.name = `pistonPlunger_seal_${idx}`;
      seal.position.x = sign * headLength * 0.27;
      configureSolidMesh(seal, 24);
      movingGroup.add(seal);
    }
    const crownGeo = new CylinderGeometry(r * 0.74, r * 0.88, headLength * 0.14, 28);
    crownGeo.rotateZ(Math.PI / 2);
    const crownMesh = new Mesh(crownGeo, headMat);
    crownMesh.name = "pistonPlunger_crown";
    crownMesh.position.x = headLength * 0.56;
    configureSolidMesh(crownMesh, 22);
    movingGroup.add(crownMesh);
    const rodR = Math.max(0.02, r * 0.2);
    const rodGeo = new CylinderGeometry(rodR, rodR, rodLength, 24);
    rodGeo.rotateZ(Math.PI / 2);
    const rodMat = createClayMaterial(rodTone, { roughness: 0.42, metalness: 0.36 });
    const rodMesh = new Mesh(rodGeo, rodMat);
    rodMesh.name = "pistonPlunger_rod";
    rodMesh.position.x = -headLength / 2 - rodLength / 2;
    configureSolidMesh(rodMesh, 22);
    movingGroup.add(rodMesh);
    let springObj = null;
    let springAnchorX = 0;
    let springRestLen = 1;
    if (withSpring) {
      const capThick = Math.max(0.05, r * 0.2);
      const capGeo = new CylinderGeometry(r * 0.64, r * 0.68, capThick, 28);
      capGeo.rotateZ(Math.PI / 2);
      const capMesh = new Mesh(capGeo, headMat);
      capMesh.name = "pistonPlunger_cap";
      capMesh.position.x = -headLength / 2 - rodLength - capThick * 0.4;
      configureSolidMesh(capMesh, 22);
      movingGroup.add(capMesh);
      const seatX = -headLength / 2 - rodLength * 0.22;
      const seatThick = Math.max(0.035, rodR * 0.55);
      const seatGeo = new CylinderGeometry(r * 0.56, r * 0.56, seatThick, 24);
      seatGeo.rotateZ(Math.PI / 2);
      const seatMesh = new Mesh(seatGeo, rodMat);
      seatMesh.name = "pistonPlunger_springSeat";
      seatMesh.position.x = seatX;
      configureSolidMesh(seatMesh, 22);
      axisGroup.add(seatMesh);
      springAnchorX = seatX - seatThick * 0.5;
      const capFaceX0 = -headLength / 2 - rodLength + capThick * 0.1;
      springRestLen = Math.max(0.14, springAnchorX - capFaceX0);
      springObj = spring({
        r: Math.max(rodR * 1.6, r * 0.44),
        length: springRestLen,
        turns: springTurns,
        wireR: Math.max(0.014, Math.min(r * 0.068, springRestLen / (springTurns * 3.8))),
        axis: "x",
        tone: rodTone
      });
      springObj.name = "pistonPlunger_spring";
      springObj.position.x = springAnchorX - springRestLen * 0.5;
      axisGroup.add(springObj);
    } else {
      const pinR = Math.max(rodR * 1.4, r * 0.28);
      const pinLen = Math.max(rodR * 2.2, r * 0.58);
      const pinGeo = new CylinderGeometry(pinR, pinR, pinLen, 24);
      pinGeo.rotateX(Math.PI / 2);
      const pinMesh = new Mesh(pinGeo, rodMat);
      pinMesh.name = "pistonPlunger_wristPin";
      pinMesh.position.x = -headLength / 2 - rodLength;
      configureSolidMesh(pinMesh, 22);
      movingGroup.add(pinMesh);
    }
    const setStroke = (offset) => {
      const safeOffset = Number.isFinite(offset) ? offset : 0;
      movingGroup.position.x = safeOffset;
      if (springObj) {
        const nextLen = Math.max(springRestLen * 0.22, springRestLen - safeOffset);
        springObj.scale.x = nextLen / springRestLen;
        springObj.position.x = springAnchorX - nextLen * 0.5;
      }
    };
    setStroke(0);
    group.userData.movingGroup = movingGroup;
    group.userData.springGroup = springObj;
    group.userData.setStroke = setStroke;
    return { group, setStroke };
  }
  function mistCone(opts) {
    const group = new Group();
    group.name = "mistCone";
    group.userData.isMistCone = true;
    const originVec = new Vector3(...opts.origin);
    const dirVec = new Vector3(...opts.direction ?? [1, 0, 0]);
    if (dirVec.lengthSq() < 1e-8) {
      dirVec.set(1, 0, 0);
    } else {
      dirVec.normalize();
    }
    const length = Math.max(0.1, opts.length);
    const startRadius = Math.max(5e-3, opts.startRadius ?? 0.04);
    const endRadius = Math.max(startRadius + 0.02, opts.endRadius ?? 0.95);
    const count = Math.max(4, Math.round(opts.count ?? 90));
    const baseHex = resolveAccentHex(opts.color ?? "gold");
    const baseSpeed = opts.speed ?? 0.9;
    const dropletRadius = Math.max(6e-3, opts.dropletRadius ?? 0.042);
    const baseOpacity = opts.opacity ?? 0.72;
    const refUp = Math.abs(dirVec.y) > 0.92 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0);
    const sideU = new Vector3().crossVectors(dirVec, refUp).normalize();
    const sideV = new Vector3().crossVectors(dirVec, sideU).normalize();
    const veilGeo = new CylinderGeometry(endRadius, startRadius, length, 28, 1, true);
    veilGeo.translate(0, length * 0.5, 0);
    const veilQuat = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dirVec);
    const veilMat = new MeshStandardMaterial({
      color: baseHex,
      emissive: baseHex,
      emissiveIntensity: 0.35,
      roughness: 0.35,
      metalness: 0,
      transparent: true,
      opacity: 0.065,
      depthWrite: false,
      side: DoubleSide
    });
    veilMat.userData.isMistCone = true;
    veilMat.userData.baseOpacity = 0.065;
    veilMat.userData.baseTransparent = true;
    const veilMesh = new Mesh(veilGeo, veilMat);
    veilMesh.name = "mistCone_veil";
    veilMesh.position.copy(originVec);
    veilMesh.quaternion.copy(veilQuat);
    veilMesh.renderOrder = 5;
    veilMesh.userData.isMistCone = true;
    group.add(veilMesh);
    const dropletGeo = new SphereGeometry(dropletRadius, 10, 8);
    const dropletMat = new MeshStandardMaterial({
      color: baseHex,
      emissive: baseHex,
      emissiveIntensity: 0.55,
      roughness: 0.22,
      metalness: 0.05,
      transparent: true,
      opacity: baseOpacity,
      depthWrite: false
    });
    dropletMat.userData.isMistCone = true;
    dropletMat.userData.baseOpacity = baseOpacity;
    dropletMat.userData.baseTransparent = true;
    const instanced = new InstancedMesh(dropletGeo, dropletMat, count);
    instanced.name = "mistCone_droplets";
    instanced.renderOrder = 6;
    instanced.frustumCulled = false;
    instanced.userData.isMistCone = true;
    group.add(instanced);
    const droplets = [];
    for (let i = 0; i < count; i++) {
      const h1 = (i + 0.5) * 0.61803398875 % 1;
      const h2 = (i + 1) * 0.38196601125 % 1;
      const h3 = (i + 7) * 0.75487766625 % 1;
      droplets.push({
        phase: (i / count + h1 * 0.15) % 1,
        angle: i * 2.399963229728653 % (Math.PI * 2),
        radialFrac: 0.14 + 0.86 * Math.sqrt(h2),
        speedJitter: 0.8 + 0.42 * h3,
        sizeJitter: 0.64 + 0.72 * (i * 0.56984029099 % 1),
        wobblePhase: i * 1.913 % (Math.PI * 2)
      });
    }
    const pos = new Vector3();
    const scaleVec = new Vector3();
    const mat4 = new Matrix4();
    const quat = new Quaternion().setFromUnitVectors(
      new Vector3(1, 0, 0),
      dirVec
    );
    let simTime = 0;
    const update = (dt, updateOpts = {}) => {
      const safeDt = Number.isFinite(dt) ? Math.max(0, Math.min(dt, 0.25)) : 0;
      simTime += safeDt;
      const speedScale = updateOpts.speedScale ?? 1;
      const dropletScale = Math.max(0.15, updateOpts.dropletScale ?? 1);
      const spreadScale = Math.max(0.15, updateOpts.spreadScale ?? 1);
      const opacityScale = Math.max(0, Math.min(2, updateOpts.opacityScale ?? 1));
      const gravitySag = updateOpts.gravitySag ?? 0;
      if (updateOpts.colorHex !== void 0) {
        dropletMat.color.setHex(updateOpts.colorHex);
        dropletMat.emissive.setHex(updateOpts.colorHex);
        veilMat.color.setHex(updateOpts.colorHex);
        veilMat.emissive.setHex(updateOpts.colorHex);
      }
      const focusOpacity = typeof group.userData.focusOpacityScale === "number" ? group.userData.focusOpacityScale : 1;
      const revealAlpha = typeof group.userData.revealAlpha === "number" ? group.userData.revealAlpha : 1;
      const effOpacity = opacityScale * focusOpacity * revealAlpha;
      dropletMat.opacity = Math.min(0.98, baseOpacity * effOpacity);
      veilMat.opacity = Math.min(0.22, 0.065 * effOpacity * Math.min(1.4, spreadScale));
      veilMesh.scale.set(spreadScale, 1, spreadScale);
      for (let i = 0; i < droplets.length; i++) {
        const p = droplets[i];
        p.phase = ((p.phase + safeDt * baseSpeed * speedScale * p.speedJitter) % 1 + 1) % 1;
        const t = p.phase;
        const dist = length * Math.pow(t, 0.88);
        const coneR = startRadius + (endRadius * spreadScale - startRadius) * Math.pow(t, 0.86);
        const radial = coneR * p.radialFrac;
        const swirl = p.angle + t * 0.65 + Math.sin(simTime * 2.2 + p.wobblePhase) * 0.08;
        pos.copy(originVec).addScaledVector(dirVec, dist);
        pos.addScaledVector(sideU, Math.cos(swirl) * radial);
        pos.addScaledVector(sideV, Math.sin(swirl) * radial);
        if (gravitySag !== 0) {
          pos.y -= gravitySag * t * t;
        }
        const birth = Math.min(1, t / 0.09);
        const fade = Math.pow(Math.max(1e-3, 1 - t), 0.42);
        const s = Math.max(0.08, p.sizeJitter * dropletScale * (0.18 + 0.82 * birth * fade));
        const stretch = t < 0.25 ? 1 + (1 - t / 0.25) * 0.65 : 1;
        scaleVec.set(s * stretch, s, s);
        mat4.compose(pos, quat, scaleVec);
        instanced.setMatrixAt(i, mat4);
      }
      instanced.instanceMatrix.needsUpdate = true;
    };
    update(0);
    group.userData.instancedMesh = instanced;
    group.userData.veilMesh = veilMesh;
    return { group, update };
  }
  function buildAnnularMistShellGeometry(x0, length, rStart, rEnd, intakeFlare, axialSegs = 64, radialSegs = 56) {
    const cols = radialSegs + 1;
    const rows = axialSegs + 1;
    const positions = new Float32Array(rows * cols * 3);
    const normals = new Float32Array(rows * cols * 3);
    const uvs = new Float32Array(rows * cols * 2);
    const angles = new Float32Array(rows * cols);
    const indices = [];
    for (let i = 0; i <= axialSegs; i++) {
      const t = i / axialSegs;
      const x = x0 + t * length;
      const intakeCurve = intakeFlare * Math.exp(-Math.pow(t / 0.14, 2));
      const midSwell = Math.sin(t * Math.PI) * 0.05 * rStart;
      const wakeSpread = Math.pow(Math.max(0, (t - 0.78) / 0.22), 1.6) * 0.14 * rEnd;
      const r = Math.max(0.02, rStart + (rEnd - rStart) * t + intakeCurve + midSwell + wakeSpread);
      for (let j = 0; j <= radialSegs; j++) {
        const u = j / radialSegs;
        const theta = u * Math.PI * 2;
        const sinT = Math.sin(theta);
        const cosT = Math.cos(theta);
        const idx = i * cols + j;
        positions[idx * 3] = x;
        positions[idx * 3 + 1] = sinT * r;
        positions[idx * 3 + 2] = cosT * r;
        normals[idx * 3] = 0;
        normals[idx * 3 + 1] = sinT;
        normals[idx * 3 + 2] = cosT;
        uvs[idx * 2] = t;
        uvs[idx * 2 + 1] = u;
        angles[idx] = theta;
      }
    }
    for (let i = 0; i < axialSegs; i++) {
      for (let j = 0; j < radialSegs; j++) {
        const a = i * cols + j;
        const b = a + 1;
        const c = (i + 1) * cols + j;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(positions, 3));
    geo.setAttribute("normal", new BufferAttribute(normals, 3));
    geo.setAttribute("uv", new BufferAttribute(uvs, 2));
    geo.setAttribute("aTheta", new BufferAttribute(angles, 1));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    return geo;
  }
  function airVolume(opts) {
    const group = new Group();
    group.name = "airVolume";
    group.userData.isAirVolume = true;
    group.userData.isFlowRibbon = true;
    const length = Math.max(0.2, opts.length);
    const rInner = Math.max(0.02, opts.rInner);
    const rOuter = Math.max(rInner + 0.04, opts.rOuter);
    const rInnerEnd = Math.max(0.02, opts.rInnerEnd ?? rInner);
    const rOuterEnd = Math.max(rInnerEnd + 0.04, opts.rOuterEnd ?? rOuter);
    const intakeFlare = opts.intakeFlare ?? (rOuter - rInner) * 0.28;
    const baseHex = resolveAccentHex(opts.color ?? "cobalt");
    const secHex = resolveAccentHex(opts.secondaryColor ?? 8246268);
    const baseOpacity = opts.opacity ?? 0.34;
    const baseSpeed = opts.speed ?? 0.72;
    const swirlStrength = opts.swirl ?? 0.85;
    const shellVert = (
      /* glsl */
      `
    attribute float aTheta;
    varying vec2 vUv;
    varying float vTheta;
    varying vec3 vNormalView;
    void main() {
      vUv = uv;
      vTheta = aTheta;
      vNormalView = normalize(normalMatrix * normal);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `
    );
    const shellFrag = (
      /* glsl */
      `
    varying vec2 vUv;
    varying float vTheta;
    varying vec3 vNormalView;
    uniform float uTime;
    uniform float uOpacity;
    uniform float uLayerPhase;
    uniform float uDarkMode;
    uniform float uSwirl;
    uniform vec3 uColor;
    uniform vec3 uSecondary;

    float hash3(vec3 p) {
      p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.23));
      p *= 17.0;
      return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
    }

    float noise3(vec3 x) {
      vec3 i = floor(x);
      vec3 f = fract(x);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(
          mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
          mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x),
          f.y
        ),
        mix(
          mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
          mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x),
          f.y
        ),
        f.z
      );
    }

    float fbm(vec3 p) {
      float v = 0.0;
      float a = 0.54;
      for (int i = 0; i < 4; i++) {
        v += a * noise3(p);
        p = p * 2.05 + vec3(1.7, 3.1, 2.3);
        a *= 0.5;
      }
      return v;
    }

    void main() {
      float t = clamp(vUv.x, 0.0, 1.0);
      float theta = vTheta + t * uSwirl;

      // Seamless 3D periodic cylindrical coordinates -> zero UV seam!
      vec3 coord = vec3(
        t * 3.4 - uTime * 1.15 + uLayerPhase * 2.1,
        sin(theta) * 1.65 + uLayerPhase,
        cos(theta) * 1.65 - uLayerPhase
      );
      // Domain warp for organic wind-tunnel smoke wisps
      float w1 = fbm(coord * 0.9);
      vec3 warped = coord + vec3(w1 * 0.65, (w1 - 0.5) * 0.75, (0.5 - w1) * 0.75);
      float mist = fbm(warped);
      // Elongated silk airflow streaks along flow axis
      float silk = fbm(vec3(t * 2.0 - uTime * 1.65, sin(theta) * 3.4, cos(theta) * 3.4));
      float density = smoothstep(0.24, 0.84, mist * 0.64 + silk * 0.44);

      // Optical volume thickness: thicker when grazing curved duct walls (top/bottom),
      // gossamer-clear looking straight through the front cutaway window!
      float nz = abs(normalize(vNormalView).z);
      float opticalDepth = mix(1.22, 0.28, pow(nz, 1.15));

      // Smooth axial feather at intake & trailing wake
      float endFade = smoothstep(0.0, 0.16, t) * (1.0 - smoothstep(0.74, 1.0, t));

      vec3 lightCol = mix(uColor, uSecondary, clamp(silk * 0.52, 0.0, 1.0));
      vec3 darkCol = mix(uColor, uSecondary, clamp(0.28 + silk * 0.68, 0.0, 1.0)) * 1.18;
      vec3 col = mix(lightCol, darkCol, uDarkMode);

      float alpha = density * opticalDepth * endFade * uOpacity * mix(1.0, 1.12, uDarkMode);
      if (alpha < 0.006) discard;
      gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.52));
    }
  `
    );
    const shellMaterials = [];
    const shellFracs = [0.22, 0.56, 0.88];
    const shellWeights = [0.42, 0.58, 0.48];
    for (let i = 0; i < shellFracs.length; i++) {
      const f = shellFracs[i];
      const rS = rInner + (rOuter - rInner) * f;
      const rE = rInnerEnd + (rOuterEnd - rInnerEnd) * f;
      const geo = buildAnnularMistShellGeometry(
        opts.x0,
        length,
        rS,
        rE,
        intakeFlare * (0.45 + 0.55 * f)
      );
      const mat = new ShaderMaterial({
        vertexShader: shellVert,
        fragmentShader: shellFrag,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: baseOpacity * shellWeights[i] },
          uLayerPhase: { value: i * 1.43 },
          uDarkMode: { value: 0 },
          uSwirl: { value: swirlStrength },
          uColor: { value: new Color(baseHex) },
          uSecondary: { value: new Color(secHex) }
        },
        transparent: true,
        depthWrite: false,
        side: DoubleSide
      });
      mat.userData.isAirVolume = true;
      mat.userData.layerWeight = shellWeights[i];
      shellMaterials.push(mat);
      const mesh = new Mesh(geo, mat);
      mesh.name = `airVolume_shell_${i}`;
      mesh.renderOrder = 3;
      mesh.userData.isAirVolume = true;
      group.add(mesh);
    }
    const puffCount = Math.max(16, Math.round(opts.puffCount ?? 150));
    const puffPositions = new Float32Array(puffCount * 3);
    const puffSizes = new Float32Array(puffCount);
    const puffAlphas = new Float32Array(puffCount);
    const puffs = [];
    for (let i = 0; i < puffCount; i++) {
      puffs.push({
        phase: i * 0.6180339887 % 1,
        angle: i * 2.399963229728653 % (Math.PI * 2),
        radialFrac: 0.14 + 0.78 * ((i * 7 + 3) * 0.381966 % 1),
        speedJitter: 0.78 + 0.44 * ((i * 11 + 5) * 0.271828 % 1),
        size: 46 + 44 * ((i * 13 + 2) * 0.414213 % 1),
        wobble: i * 1.73 % (Math.PI * 2)
      });
    }
    const puffGeo = new BufferGeometry();
    const posAttr = new BufferAttribute(puffPositions, 3);
    const sizeAttr = new BufferAttribute(puffSizes, 1);
    const alphaAttr = new BufferAttribute(puffAlphas, 1);
    puffGeo.setAttribute("position", posAttr);
    puffGeo.setAttribute("aSize", sizeAttr);
    puffGeo.setAttribute("aAlpha", alphaAttr);
    const puffVert = (
      /* glsl */
      `
    attribute float aSize;
    attribute float aAlpha;
    varying float vAlpha;
    uniform float uPixelRatio;
    void main() {
      vAlpha = aAlpha;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = clamp(aSize * uPixelRatio, 12.0, 150.0);
    }
  `
    );
    const puffFrag = (
      /* glsl */
      `
    varying float vAlpha;
    uniform float uOpacity;
    uniform float uDarkMode;
    uniform vec3 uColor;
    uniform vec3 uSecondary;
    void main() {
      // Wide, ultra-soft velocity-stretched Gaussian vapor wisp (zero blotchy dots)
      vec2 p = (gl_PointCoord - 0.5) * 2.0;
      p.x *= 0.62;
      p.y *= 1.18;
      float r2 = dot(p, p);
      if (r2 > 1.0) discard;
      float soft = exp(-r2 * 2.8) * pow(1.0 - r2, 1.5);
      vec3 col = mix(mix(uColor, uSecondary, 0.36), mix(uColor, uSecondary, 0.72) * 1.15, uDarkMode);
      float a = soft * vAlpha * uOpacity;
      if (a < 0.004) discard;
      gl_FragColor = vec4(col, clamp(a, 0.0, 0.16));
    }
  `
    );
    const puffMat = new ShaderMaterial({
      vertexShader: puffVert,
      fragmentShader: puffFrag,
      uniforms: {
        uPixelRatio: {
          value: typeof window !== "undefined" ? Math.min(2, window.devicePixelRatio || 1) : 1
        },
        uOpacity: { value: baseOpacity * 0.52 },
        uDarkMode: { value: 0 },
        uColor: { value: new Color(baseHex) },
        uSecondary: { value: new Color(secHex) }
      },
      transparent: true,
      depthWrite: false
    });
    puffMat.userData.isAirVolume = true;
    const points = new Points(puffGeo, puffMat);
    points.name = "airVolume_puffs";
    points.renderOrder = 4;
    points.frustumCulled = false;
    points.userData.isAirVolume = true;
    group.add(points);
    let simTime = 0;
    const update = (dt, updateOpts = {}) => {
      const safeDt = Number.isFinite(dt) ? Math.max(0, Math.min(dt, 0.25)) : 0;
      const speedScale = updateOpts.speedScale ?? 1;
      const opacityScale = Math.max(0, Math.min(2, updateOpts.opacityScale ?? 1));
      simTime += safeDt * baseSpeed * speedScale;
      if (updateOpts.colorHex !== void 0) {
        for (const sm of shellMaterials) {
          sm.uniforms.uColor.value.setHex(updateOpts.colorHex);
        }
        puffMat.uniforms.uColor.value.setHex(updateOpts.colorHex);
      }
      const darkFlag = typeof updateOpts.darkMode === "boolean" ? updateOpts.darkMode ? 1 : 0 : typeof group.userData.darkMode === "number" ? group.userData.darkMode : 0;
      const focusOpacity = typeof group.userData.focusOpacityScale === "number" ? group.userData.focusOpacityScale : 1;
      const revealAlpha = typeof group.userData.revealAlpha === "number" ? group.userData.revealAlpha : 1;
      const effOpacity = baseOpacity * opacityScale * focusOpacity * revealAlpha;
      for (const sm of shellMaterials) {
        sm.uniforms.uTime.value = simTime;
        sm.uniforms.uDarkMode.value = darkFlag;
        const w = sm.userData.layerWeight ?? 0.5;
        sm.uniforms.uOpacity.value = effOpacity * w;
      }
      puffMat.uniforms.uDarkMode.value = darkFlag;
      puffMat.uniforms.uOpacity.value = effOpacity * 0.28;
      for (let i = 0; i < puffs.length; i++) {
        const p = puffs[i];
        p.phase = ((p.phase + safeDt * baseSpeed * 0.58 * speedScale * p.speedJitter) % 1 + 1) % 1;
        const t = p.phase;
        const x = opts.x0 + t * length;
        const rIn = rInner + (rInnerEnd - rInner) * t;
        const rOut = rOuter + (rOuterEnd - rOuter) * t;
        const intakeC = intakeFlare * Math.exp(-Math.pow(t / 0.14, 2));
        const wakeS = Math.pow(Math.max(0, (t - 0.78) / 0.22), 1.6) * 0.18 * rOut;
        const r = rIn + (rOut - rIn) * p.radialFrac + intakeC * p.radialFrac + wakeS;
        const ang = p.angle + t * swirlStrength * 0.9 + Math.sin(simTime * 1.4 + p.wobble) * 0.08;
        puffPositions[i * 3] = x;
        puffPositions[i * 3 + 1] = Math.sin(ang) * r;
        puffPositions[i * 3 + 2] = Math.cos(ang) * r;
        const edgeFade = Math.sin(t * Math.PI);
        puffSizes[i] = p.size * (0.72 + 0.55 * t);
        puffAlphas[i] = Math.pow(Math.max(0, edgeFade), 0.75);
      }
      posAttr.needsUpdate = true;
      sizeAttr.needsUpdate = true;
      alphaAttr.needsUpdate = true;
      puffGeo.computeBoundingSphere();
    };
    update(0);
    group.userData.shellMaterials = shellMaterials;
    group.userData.puffMaterial = puffMat;
    group.userData.points = points;
    return { group, update };
  }
  function buildJetConeGeometry(length, rStart, rEnd, axialSegs = 56, radialSegs = 48) {
    const cols = radialSegs + 1;
    const rows = axialSegs + 1;
    const positions = new Float32Array(rows * cols * 3);
    const normals = new Float32Array(rows * cols * 3);
    const uvs = new Float32Array(rows * cols * 2);
    const angles = new Float32Array(rows * cols);
    const indices = [];
    for (let i = 0; i <= axialSegs; i++) {
      const t = i / axialSegs;
      const x = t * length;
      const bulge = Math.sin(Math.pow(t, 0.7) * Math.PI) * rStart * 0.14;
      const r = Math.max(8e-3, rStart + (rEnd - rStart) * Math.pow(t, 0.85) + bulge);
      for (let j = 0; j <= radialSegs; j++) {
        const u = j / radialSegs;
        const theta = u * Math.PI * 2;
        const sinT = Math.sin(theta);
        const cosT = Math.cos(theta);
        const idx = i * cols + j;
        positions[idx * 3] = x;
        positions[idx * 3 + 1] = sinT * r;
        positions[idx * 3 + 2] = cosT * r;
        normals[idx * 3] = 0;
        normals[idx * 3 + 1] = sinT;
        normals[idx * 3 + 2] = cosT;
        uvs[idx * 2] = t;
        uvs[idx * 2 + 1] = u;
        angles[idx] = theta;
      }
    }
    for (let i = 0; i < axialSegs; i++) {
      for (let j = 0; j < radialSegs; j++) {
        const a = i * cols + j;
        const b = a + 1;
        const c = (i + 1) * cols + j;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(positions, 3));
    geo.setAttribute("normal", new BufferAttribute(normals, 3));
    geo.setAttribute("uv", new BufferAttribute(uvs, 2));
    geo.setAttribute("aTheta", new BufferAttribute(angles, 1));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    return geo;
  }
  function jetPlume(opts) {
    const group = new Group();
    group.name = "jetPlume";
    group.position.x = opts.x0;
    group.userData.isJetPlume = true;
    group.userData.isFlowRibbon = true;
    const length = Math.max(0.4, opts.length);
    const rStart = Math.max(0.05, opts.rStart);
    const rEnd = Math.max(0.02, opts.rEnd ?? rStart * 0.45);
    const baseSpeed = opts.speed ?? 1.5;
    const baseIntensity = opts.intensity ?? 1;
    const baseOpacity = opts.opacity ?? 0.92;
    const machFreq = opts.machDiamonds ?? 4.5;
    const plumeContainer = new Group();
    plumeContainer.name = "jetPlume_shells";
    group.add(plumeContainer);
    const jetVert = (
      /* glsl */
      `
    attribute float aTheta;
    varying vec2 vUv;
    varying float vTheta;
    varying vec3 vNormalView;
    uniform float uTime;
    uniform float uIntensity;
    uniform float uFlutter;
    void main() {
      vUv = uv;
      vTheta = aTheta;
      vec3 pos = position;
      float t = uv.x;
      float turb = smoothstep(0.12, 0.95, t) * uFlutter * (0.65 + 0.55 * uIntensity);
      float w1 = sin(t * 16.0 - uTime * 15.0 + aTheta * 2.0);
      float w2 = cos(t * 24.0 - uTime * 21.0 - aTheta * 3.0);
      float radDisp = (w1 * 0.6 + w2 * 0.4) * turb;
      pos.y += sin(aTheta) * radDisp;
      pos.z += cos(aTheta) * radDisp;
      vNormalView = normalize(normalMatrix * normal);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    }
  `
    );
    const jetFrag = (
      /* glsl */
      `
    varying vec2 vUv;
    varying float vTheta;
    varying vec3 vNormalView;
    uniform float uTime;
    uniform float uIntensity;
    uniform float uOpacity;
    uniform float uIsCore;
    uniform float uMachFreq;
    uniform float uDarkMode;

    float hash3(vec3 p) {
      p = fract(p * 0.3183099 + vec3(0.13, 0.19, 0.29));
      p *= 17.0;
      return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
    }

    float noise3(vec3 x) {
      vec3 i = floor(x);
      vec3 f = fract(x);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(
          mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
          mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x),
          f.y
        ),
        mix(
          mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
          mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x),
          f.y
        ),
        f.z
      );
    }

    float fbm(vec3 p) {
      float v = 0.0;
      float a = 0.55;
      for (int i = 0; i < 3; i++) {
        v += a * noise3(p);
        p = p * 2.15 + vec3(2.3, 1.1, 3.7);
        a *= 0.5;
      }
      return v;
    }

    void main() {
      float t = clamp(vUv.x, 0.0, 1.0);
      float nz = abs(normalize(vNormalView).z);
      // Center-dense volumetric cylinder falloff: razor-hot core, feathered wispy fire edges
      float coreVol = pow(nz, mix(1.15, 1.65, uIsCore));

      vec3 nCoord = vec3(
        t * 5.5 - uTime * 5.2,
        sin(vTheta) * 2.2,
        cos(vTheta) * 2.2
      );
      float fire = fbm(nCoord);
      float fine = fbm(nCoord * 1.9 + vec3(-uTime * 3.4, 1.2, 2.4));
      float turbMask = mix(0.68, 1.28, fire * 0.65 + fine * 0.35);

      // Supersonic Mach shock-diamond compression cells
      float diamondWave = pow(max(0.0, sin(t * uMachFreq * 3.14159 - uTime * 2.6)), 2.6);
      float diamondEnv = smoothstep(0.04, 0.16, t) * (1.0 - smoothstep(0.45, 0.88, t));
      float shock = diamondWave * diamondEnv * clamp(uIntensity * 0.72, 0.15, 1.35);

      // Vivid fiery thermal palette: incandescent white-gold -> scorching orange -> deep crimson red
      vec3 cWhite = vec3(1.0, 0.96, 0.80);
      vec3 cOrange = vec3(1.0, 0.42, 0.06);
      vec3 cCrimson = vec3(0.86, 0.12, 0.05);
      vec3 cDarkRed = vec3(0.58, 0.07, 0.04);

      vec3 outerCol = mix(cOrange, cCrimson, smoothstep(0.06, 0.52, t));
      outerCol = mix(outerCol, cDarkRed, smoothstep(0.55, 0.96, t));
      outerCol = mix(outerCol, cWhite, shock * 0.38 * coreVol);

      vec3 innerCol = mix(cWhite, cOrange, smoothstep(0.05, 0.58, t));
      innerCol = mix(innerCol, cCrimson, smoothstep(0.54, 0.95, t));
      innerCol = mix(innerCol, cWhite, shock * 0.78);

      vec3 col = mix(outerCol, innerCol, uIsCore);
      // Slight luminous boost on Dark Mode while preserving rich saturated crimson on Light Mode
      col *= mix(1.0, 1.24, uDarkMode);

      float headFade = smoothstep(0.0, 0.08, t);
      float tailFade = pow(max(0.0, 1.0 - smoothstep(0.28, 1.0, t)), mix(1.05, 1.35, uIsCore));
      float baseA = coreVol * headFade * tailFade * turbMask * uOpacity * clamp(0.45 + 0.55 * uIntensity, 0.25, 1.45);
      float alpha = baseA + shock * coreVol * 0.28 * uOpacity;
      if (alpha < 0.008) discard;
      gl_FragColor = vec4(col, clamp(alpha, 0.0, mix(0.88, 0.96, uIsCore)));
    }
  `
    );
    const outerGeo = buildJetConeGeometry(length, rStart, rEnd * 1.18, 56, 48);
    const outerMat = new ShaderMaterial({
      vertexShader: jetVert,
      fragmentShader: jetFrag,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: baseIntensity },
        uOpacity: { value: baseOpacity * 0.62 },
        uIsCore: { value: 0 },
        uMachFreq: { value: machFreq },
        uDarkMode: { value: 0 },
        uFlutter: { value: rStart * 0.14 }
      },
      transparent: true,
      depthWrite: false,
      side: DoubleSide
    });
    outerMat.userData.isJetPlume = true;
    const outerMesh = new Mesh(outerGeo, outerMat);
    outerMesh.name = "jetPlume_outer";
    outerMesh.renderOrder = 5;
    outerMesh.userData.isJetPlume = true;
    plumeContainer.add(outerMesh);
    const innerGeo = buildJetConeGeometry(length * 0.86, rStart * 0.54, rEnd * 0.26, 48, 40);
    const innerMat = new ShaderMaterial({
      vertexShader: jetVert,
      fragmentShader: jetFrag,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: baseIntensity },
        uOpacity: { value: baseOpacity * 0.88 },
        uIsCore: { value: 1 },
        uMachFreq: { value: machFreq },
        uDarkMode: { value: 0 },
        uFlutter: { value: rStart * 0.06 }
      },
      transparent: true,
      depthWrite: false,
      side: DoubleSide
    });
    innerMat.userData.isJetPlume = true;
    const innerMesh = new Mesh(innerGeo, innerMat);
    innerMesh.name = "jetPlume_inner";
    innerMesh.renderOrder = 6;
    innerMesh.userData.isJetPlume = true;
    plumeContainer.add(innerMesh);
    const sparkCount = Math.max(12, Math.round(opts.sparkCount ?? 46));
    const sparkGeo = new SphereGeometry(Math.max(7e-3, rStart * 0.032), 6, 6);
    sparkGeo.scale(3.8, 0.38, 0.38);
    const sparkMat = new MeshBasicMaterial({
      color: 16777215,
      transparent: true,
      opacity: 0.68,
      depthWrite: false
    });
    sparkMat.userData.isJetPlume = true;
    const sparks = new InstancedMesh(sparkGeo, sparkMat, sparkCount);
    sparks.name = "jetPlume_sparks";
    sparks.renderOrder = 7;
    sparks.frustumCulled = false;
    sparks.userData.isJetPlume = true;
    plumeContainer.add(sparks);
    const sparkStates = [];
    for (let i = 0; i < sparkCount; i++) {
      sparkStates.push({
        phase: i * 0.6180339887 % 1,
        angle: i * 2.399963229728653 % (Math.PI * 2),
        radialFrac: 0.1 + 0.72 * ((i * 7 + 1) * 0.381966 % 1),
        speedJitter: 0.8 + 0.55 * ((i * 11 + 3) * 0.271828 % 1),
        sizeScale: 0.65 + 0.7 * ((i * 5 + 2) * 0.414213 % 1)
      });
    }
    const pos = new Vector3();
    const quat = new Quaternion();
    const scaleVec = new Vector3();
    const mat4 = new Matrix4();
    const sparkColor = new Color();
    const cHot = new Color(16773570);
    const cMid = new Color(16735764);
    const cTail = new Color(14427686);
    let simTime = 0;
    const update = (dt, updateOpts = {}) => {
      const safeDt = Number.isFinite(dt) ? Math.max(0, Math.min(dt, 0.25)) : 0;
      const speedScale = updateOpts.speedScale ?? 1;
      const intensity = Math.max(0.15, updateOpts.intensity ?? baseIntensity);
      const lengthScale = Math.max(0.35, Math.min(2.2, updateOpts.lengthScale ?? 1));
      const opacityScale = Math.max(0, Math.min(2, updateOpts.opacityScale ?? 1));
      simTime += safeDt * baseSpeed * speedScale;
      plumeContainer.scale.set(lengthScale, 0.88 + 0.18 * Math.min(1.6, intensity), 0.88 + 0.18 * Math.min(1.6, intensity));
      const darkFlag = typeof updateOpts.darkMode === "boolean" ? updateOpts.darkMode ? 1 : 0 : typeof group.userData.darkMode === "number" ? group.userData.darkMode : 0;
      const focusOpacity = typeof group.userData.focusOpacityScale === "number" ? group.userData.focusOpacityScale : 1;
      const revealAlpha = typeof group.userData.revealAlpha === "number" ? group.userData.revealAlpha : 1;
      const effOpacity = baseOpacity * opacityScale * focusOpacity * revealAlpha;
      for (const [sm, mult] of [
        [outerMat, 0.64],
        [innerMat, 0.88]
      ]) {
        sm.uniforms.uTime.value = simTime;
        sm.uniforms.uIntensity.value = intensity;
        sm.uniforms.uOpacity.value = effOpacity * mult;
        sm.uniforms.uDarkMode.value = darkFlag;
      }
      sparkMat.opacity = Math.min(0.76, effOpacity * 0.68);
      const streakStretch = 0.72 + 0.42 * Math.min(2, speedScale);
      for (let i = 0; i < sparkStates.length; i++) {
        const s = sparkStates[i];
        s.phase = ((s.phase + safeDt * baseSpeed * 0.92 * speedScale * s.speedJitter) % 1 + 1) % 1;
        const t = s.phase;
        const x = t * length * 0.82;
        const coneR = (rStart + (rEnd - rStart) * t) * 0.78;
        const rad = coneR * s.radialFrac;
        const ang = s.angle + t * 1.4;
        pos.set(x, Math.sin(ang) * rad, Math.cos(ang) * rad);
        const env = Math.sin(t * Math.PI) * Math.pow(Math.max(0, 1 - t), 0.7);
        const sz = Math.max(0.12, s.sizeScale * (0.2 + 0.8 * env));
        scaleVec.set(sz * streakStretch, sz, sz);
        mat4.compose(pos, quat, scaleVec);
        sparks.setMatrixAt(i, mat4);
        if (t < 0.35) {
          sparkColor.copy(cHot).lerp(cMid, t / 0.35);
        } else {
          sparkColor.copy(cMid).lerp(cTail, (t - 0.35) / 0.65);
        }
        sparks.setColorAt(i, sparkColor);
      }
      sparks.instanceMatrix.needsUpdate = true;
      if (sparks.instanceColor) sparks.instanceColor.needsUpdate = true;
    };
    update(0);
    group.userData.outerMesh = outerMesh;
    group.userData.innerMesh = innerMesh;
    group.userData.sparksMesh = sparks;
    return { group, update };
  }
  function boxPlate(opts) {
    const group = new Group();
    group.name = "boxPlate";
    const w = Math.max(1e-3, opts.w);
    const h = Math.max(1e-3, opts.h);
    const d = Math.max(1e-3, opts.d);
    const minDim = Math.min(w, h, d);
    const rawBevel = opts.bevel !== void 0 ? opts.bevel : Math.max(25e-4, Math.min(minDim * 0.095, 0.024));
    const bevelRadius = Math.max(0, Math.min(rawBevel, minDim * 0.42));
    const useBevel = bevelRadius > 5e-4;
    const geo = useBevel ? new RoundedBoxGeometry(
      w,
      h,
      d,
      Math.max(1, Math.round(opts.bevelSegments ?? 3)),
      bevelRadius
    ) : new BoxGeometry(w, h, d);
    const needsSurfaceMat = opts.finish !== void 0 || opts.clearcoat !== void 0 || opts.tintHex !== void 0 || opts.lockColor !== void 0;
    const mat = needsSurfaceMat ? createSurfaceMaterial(opts.tone ?? "clayMid", {
      finish: opts.finish,
      repeat: opts.repeat,
      roughness: opts.roughness,
      metalness: opts.metalness,
      clearcoat: opts.clearcoat,
      clearcoatRoughness: opts.clearcoatRoughness,
      tintHex: opts.tintHex,
      lockColor: opts.lockColor
    }) : createClayMaterial(opts.tone ?? "clayMid", {
      roughness: opts.roughness,
      metalness: opts.metalness
    });
    const mesh = new Mesh(geo, mat);
    mesh.name = "boxPlate_body";
    configureSolidMesh(mesh, opts.edgeThresholdDeg ?? (useBevel ? 28 : 18));
    group.add(mesh);
    group.userData.plateMesh = mesh;
    group.userData.bevelRadius = useBevel ? bevelRadius : 0;
    return group;
  }
  function gasVolume(opts) {
    const group = new Group();
    group.name = "gasVolume";
    group.userData.isGas = true;
    const initHeight = Math.max(0.01, opts.height);
    const radius = Math.max(0.01, opts.radius);
    const y0 = opts.y0 ?? 0;
    const openDeg = opts.openDeg ?? 132;
    const baseHex = resolveAccentHex(opts.color ?? "cobalt");
    const initOpacity = opts.opacity ?? 0.55;
    const geo = buildLiquidVolumeGeometry({
      height: 1,
      radius,
      y0: 0,
      openDeg,
      startDeg: opts.startDeg,
      segments: opts.segments
    });
    const mat = new MeshStandardMaterial({
      color: baseHex,
      emissive: baseHex,
      emissiveIntensity: 0.48,
      roughness: 0.24,
      metalness: 0.02,
      transparent: true,
      opacity: initOpacity,
      depthWrite: false
    });
    mat.userData.isGas = true;
    mat.userData.lockColor = true;
    mat.userData.baseColorHex = baseHex;
    mat.userData.baseOpacity = initOpacity;
    mat.userData.baseTransparent = true;
    const scaleGroup = new Group();
    scaleGroup.name = "gasVolume_scale";
    scaleGroup.position.y = y0;
    group.add(scaleGroup);
    const mesh = new Mesh(geo, mat);
    mesh.name = "gasVolume_body";
    mesh.renderOrder = 3;
    mesh.userData.isGas = true;
    scaleGroup.add(mesh);
    const setHeight = (h) => {
      const safeH = Number.isFinite(h) ? Math.max(0.01, h) : initHeight;
      scaleGroup.scale.y = safeH;
      group.userData.currentHeight = safeH;
    };
    const setColor = (hexOrAccent) => {
      const hex = resolveAccentHex(hexOrAccent);
      mat.color.setHex(hex);
      mat.emissive.setHex(hex);
      mat.userData.baseColorHex = hex;
    };
    const setOpacity = (o) => {
      const clamped = Number.isFinite(o) ? Math.max(0, Math.min(1, o)) : initOpacity;
      mat.userData.baseOpacity = clamped;
      mat.opacity = clamped;
    };
    setHeight(initHeight);
    group.userData.gasMesh = mesh;
    group.userData.scaleGroup = scaleGroup;
    group.userData.setHeight = setHeight;
    group.userData.setColor = setColor;
    group.userData.setOpacity = setOpacity;
    return { group, setHeight, setColor, setOpacity };
  }
  var _anchorProjVec = new Vector3();
  var _anchorTmpBox = new Box3();
  function projectObjectAnchor(object, anchor, camera, width, height, isRevealed = true) {
    object.updateWorldMatrix(true, false);
    camera.updateMatrixWorld(true);
    if (anchor) {
      _anchorProjVec.copy(anchor).applyMatrix4(object.matrixWorld);
    } else {
      _anchorTmpBox.setFromObject(object);
      if (_anchorTmpBox.isEmpty()) {
        object.getWorldPosition(_anchorProjVec);
      } else {
        _anchorTmpBox.getCenter(_anchorProjVec);
      }
    }
    _anchorProjVec.project(camera);
    const x = (_anchorProjVec.x * 0.5 + 0.5) * width;
    const y = (-_anchorProjVec.y * 0.5 + 0.5) * height;
    const visible = object.visible && isRevealed && _anchorProjVec.z >= -1 && _anchorProjVec.z <= 1 && x >= -48 && x <= width + 48 && y >= -48 && y <= height + 48;
    return { x, y, visible };
  }
  var DEFAULT_CAMERA_PRESETS = {
    hero: { position: [8.5, 4.8, 9.2], target: [0, 0, 0], zoom: 1 },
    iso: { position: [8.5, 4.8, 9.2], target: [0, 0, 0], zoom: 1 },
    side: { position: [0, 0.7, 12.5], target: [0, 0, 0], zoom: 1.05 },
    front: { position: [-11, 2.2, 5.5], target: [0, 0, 0], zoom: 1.05 },
    intake: { position: [-10.5, 2.6, 6.2], target: [-1.4, 0, 0], zoom: 1.25 },
    rear: { position: [11, 2.2, 5.5], target: [0, 0, 0], zoom: 1.05 },
    exhaust: { position: [10.5, 2.4, 6], target: [1.6, 0, 0], zoom: 1.25 },
    top: { position: [0, 12.5, 2.4], target: [0, 0, 0], zoom: 1 },
    closeup: { position: [2.4, 2.2, 7.2], target: [0, 0, 0], zoom: 1.45 }
  };
  function createStudioStage(canvas, opts = {}) {
    const frustumSize = opts.frustumSize ?? 7.5;
    const pixelRatioCap = opts.pixelRatioCap ?? 2;
    let currentTheme = opts.theme ?? "light";
    const presets = {
      ...DEFAULT_CAMERA_PRESETS,
      ...opts.cameraPresets ?? {}
    };
    const initialCameraName = opts.initialCamera ?? "hero";
    const scene = new Scene();
    const root = new Group();
    root.name = "studio_root";
    scene.add(root);
    const renderer = new WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
      preserveDrawingBuffer: true
    });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFSoftShadowMap;
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    if (SRGBColorSpace !== void 0 && "outputColorSpace" in renderer) {
      renderer.outputColorSpace = SRGBColorSpace;
    } else if (sRGBEncoding !== void 0) {
      renderer.outputEncoding = sRGBEncoding;
    }
    const glCtx = renderer.getContext();
    const dbgExt = glCtx?.getExtension("WEBGL_debug_renderer_info");
    const glRendererName = String(
      dbgExt ? glCtx.getParameter(dbgExt.UNMASKED_RENDERER_WEBGL) : glCtx?.getParameter(glCtx.RENDERER) ?? ""
    );
    const isSoftwareRenderer = /swiftshader|llvmpipe|softpipe|mesa offscreen|software/i.test(
      glRendererName
    );
    const pmrem = new PMREMGenerator(renderer);
    const softboxEnv = createStudioSoftboxScene();
    const prevShadow = renderer.shadowMap.enabled;
    renderer.shadowMap.enabled = false;
    const envTarget = pmrem.fromScene(softboxEnv, 0);
    renderer.shadowMap.enabled = prevShadow;
    scene.environment = envTarget.texture;
    softboxEnv.traverse((obj) => {
      if (obj instanceof Mesh) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) m.dispose();
      }
    });
    const keyLight = new DirectionalLight(16774890, 1.85);
    keyLight.position.set(7.5, 11.5, 8.5);
    keyLight.castShadow = true;
    const shadowSize = isSoftwareRenderer ? 512 : 2048;
    keyLight.shadow.mapSize.set(shadowSize, shadowSize);
    keyLight.shadow.bias = -4e-4;
    keyLight.shadow.normalBias = 0.02;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 36;
    keyLight.shadow.camera.left = -8.5;
    keyLight.shadow.camera.right = 8.5;
    keyLight.shadow.camera.top = 8.5;
    keyLight.shadow.camera.bottom = -8.5;
    scene.add(keyLight);
    const fillLight = new DirectionalLight(14477567, 0.75);
    fillLight.position.set(-9, 5.5, 6);
    scene.add(fillLight);
    const rimLight = new DirectionalLight(16773858, 0.55);
    rimLight.position.set(-4, 7.5, -10.5);
    scene.add(rimLight);
    const hemiLight = new HemisphereLight(16316402, 13157820, 0.68);
    scene.add(hemiLight);
    const getViewportSize = () => {
      const w = canvas.clientWidth || canvas.width || 800;
      const h = canvas.clientHeight || canvas.height || 600;
      return { width: Math.max(1, w), height: Math.max(1, h) };
    };
    const { width: initW, height: initH } = getViewportSize();
    const initAspect = initW / initH;
    const cameraMode = opts.cameraMode ?? "ortho";
    const camera = cameraMode === "telephoto" ? new PerspectiveCamera(opts.fov ?? 26, initAspect, 0.2, 120) : new OrthographicCamera(
      -frustumSize * initAspect / 2,
      frustumSize * initAspect / 2,
      frustumSize / 2,
      -frustumSize / 2,
      0.2,
      120
    );
    const lightGtaoIntensity = opts.gtaoIntensity ?? 0.54;
    const darkGtaoIntensity = Math.min(0.68, lightGtaoIntensity * 0.78);
    let composer = null;
    let composerTarget = null;
    let gtaoPass = null;
    let outputPass = null;
    if (opts.gtao !== false && renderer.capabilities.isWebGL2 && !isSoftwareRenderer) {
      composerTarget = new WebGLRenderTarget(initW, initH, {
        type: HalfFloatType,
        samples: 4
      });
      composer = new EffectComposer(renderer, composerTarget);
      const renderPass = new RenderPass(scene, camera);
      composer.addPass(renderPass);
      gtaoPass = new GTAOPass(scene, camera, initW, initH);
      gtaoPass.output = GTAOPass.OUTPUT.Default;
      gtaoPass.blendIntensity = currentTheme === "dark" ? darkGtaoIntensity : lightGtaoIntensity;
      gtaoPass.updateGtaoMaterial({
        radius: opts.gtaoRadius ?? 0.3,
        distanceExponent: 1.4,
        thickness: 0.9,
        scale: 1,
        samples: 16,
        distanceFallOff: 0.85,
        screenSpaceRadius: false
      });
      gtaoPass.updatePdMaterial({
        lumaPhi: 10,
        depthPhi: 2,
        normalPhi: 3,
        radius: 4,
        radiusExponent: 1.5,
        rings: 2,
        samples: 12
      });
      const gtaoInternal = gtaoPass;
      gtaoInternal._overrideVisibility = () => {
        const cache = gtaoInternal._visibilityCache;
        scene.traverse((obj) => {
          if (!obj.visible) return;
          const ud = obj.userData;
          if (ud.isBaseMount || ud.isFlowRibbon || ud.isAirVolume || ud.isJetPlume || ud.isMistCone || ud.isGlass || ud.isLiquid || ud.isGas || ud.isFlame) {
            obj.visible = false;
            cache.push(obj);
            return;
          }
          const anyObj = obj;
          if (anyObj.isPoints || anyObj.isLine || anyObj.isLine2) {
            obj.visible = false;
            cache.push(obj);
            return;
          }
          if (obj instanceof Mesh) {
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            const isTransparentOnly = mats.length > 0 && mats.every(
              (m) => m && (m.transparent === true || m.depthWrite === false)
            );
            if (isTransparentOnly) {
              obj.visible = false;
              cache.push(obj);
            }
          }
        });
      };
      composer.addPass(gtaoPass);
      outputPass = new OutputPass();
      composer.addPass(outputPass);
    }
    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = true;
    controls.screenSpacePanning = true;
    controls.minZoom = 0.45;
    controls.maxZoom = 4.2;
    if (camera instanceof PerspectiveCamera) {
      controls.minDistance = 2;
      controls.maxDistance = 42;
    }
    controls.maxPolarAngle = Math.PI * 0.88;
    controls.minPolarAngle = Math.PI * 0.06;
    let cameraTransition = null;
    const onControlStart = () => {
      cameraTransition = null;
    };
    controls.addEventListener("start", onControlStart);
    const initPreset = presets[initialCameraName] ?? DEFAULT_CAMERA_PRESETS.hero;
    camera.position.set(...initPreset.position);
    controls.target.set(...initPreset.target);
    camera.zoom = initPreset.zoom ?? 1;
    camera.updateProjectionMatrix();
    controls.update();
    const parts = /* @__PURE__ */ new Map();
    const claimedMaterials = /* @__PURE__ */ new Set();
    let focusedIds = null;
    let focusAccentOverrides = {};
    const tmpColor = new Color();
    const accentColor = new Color();
    const dimTargetLight = new Color(15131868);
    const dimTargetDark = new Color(7040888);
    const blackColor = new Color(0);
    const applyThemeToScene = (theme) => {
      currentTheme = theme;
      if (theme === "dark") {
        scene.background = new Color(1118999);
        scene.environmentIntensity = 0.55;
        keyLight.intensity = 2.15;
        fillLight.intensity = 0.62;
        rimLight.intensity = 1.05;
        hemiLight.color.setHex(14212584);
        hemiLight.groundColor.setHex(1974827);
        hemiLight.intensity = 0.42;
      } else {
        scene.background = new Color(16184816);
        scene.environmentIntensity = 0.72;
        keyLight.intensity = 1.85;
        fillLight.intensity = 0.75;
        rimLight.intensity = 0.52;
        hemiLight.color.setHex(16316402);
        hemiLight.groundColor.setHex(13157820);
        hemiLight.intensity = 0.68;
      }
      if (gtaoPass) {
        gtaoPass.blendIntensity = theme === "dark" ? darkGtaoIntensity : lightGtaoIntensity;
      }
      scene.traverse((obj) => {
        if (obj.userData.isAirVolume || obj.userData.isJetPlume) {
          obj.userData.darkMode = theme === "dark" ? 1 : 0;
        }
        if (obj.userData.isBaseMount) {
          const shadowMat = obj.userData.shadowMaterial;
          const contactMat = obj.userData.contactMaterial;
          const ringMat = obj.userData.ringMaterial;
          if (shadowMat) {
            shadowMat.opacity = theme === "dark" ? 0.12 : 0.04;
            shadowMat.color.setHex(theme === "dark" ? 329224 : 1579551);
          }
          if (contactMat && contactMat.uniforms) {
            const uColor = contactMat.uniforms.uColor;
            const uOpacity = contactMat.uniforms.uOpacity;
            if (uColor) uColor.value.setHex(theme === "dark" ? 263431 : 1579551);
            if (uOpacity) uOpacity.value = theme === "dark" ? 0.44 : 0.2;
          }
          if (ringMat) {
            ringMat.color.setHex(
              theme === "dark" ? 16777215 : ARCHITECTURAL_EDGE_COLOR
            );
            ringMat.opacity = theme === "dark" ? 0.12 : 0.09;
          }
        }
      });
    };
    applyThemeToScene(currentTheme);
    const resize = () => {
      const { width, height } = getViewportSize();
      const aspect = width / height;
      if (camera instanceof PerspectiveCamera) {
        camera.aspect = aspect;
      } else {
        camera.left = -frustumSize * aspect / 2;
        camera.right = frustumSize * aspect / 2;
        camera.top = frustumSize / 2;
        camera.bottom = -frustumSize / 2;
      }
      camera.updateProjectionMatrix();
      const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
      const clampedDpr = isSoftwareRenderer ? 1 : Math.min(dpr, pixelRatioCap);
      renderer.setPixelRatio(clampedDpr);
      renderer.setSize(width, height, false);
      if (composer) {
        composer.setPixelRatio(clampedDpr);
        composer.setSize(width, height);
      }
    };
    resize();
    const registerPart = (id, obj, partOpts = {}) => {
      if (!obj.parent) {
        root.add(obj);
      }
      const materialEntries = [];
      const shaderFlames = [];
      const edgeEntries = [];
      const dynamicSubgroups = [];
      const seenMat = /* @__PURE__ */ new Set();
      obj.traverse((child) => {
        if (child.userData.isFlowRibbon || child.userData.isMistCone || child.userData.isAirVolume || child.userData.isJetPlume) {
          if (child.userData.isAirVolume || child.userData.isJetPlume) {
            child.userData.darkMode = currentTheme === "dark" ? 1 : 0;
          }
          dynamicSubgroups.push(child);
        }
        if (child instanceof Mesh) {
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          const nextMats = mats.map((m) => {
            if (m instanceof ShaderMaterial && m.userData.isShaderFlame) {
              let targetShader = m;
              if (claimedMaterials.has(m)) {
                targetShader = m.clone();
                targetShader.userData = { ...m.userData };
              }
              claimedMaterials.add(targetShader);
              if (!seenMat.has(targetShader)) {
                seenMat.add(targetShader);
                shaderFlames.push(targetShader);
              }
              return targetShader;
            }
            if (!(m instanceof MeshStandardMaterial)) return m;
            let targetMat = m;
            if (claimedMaterials.has(m)) {
              targetMat = m.clone();
              targetMat.userData = { ...m.userData };
            }
            claimedMaterials.add(targetMat);
            const isInferredMat = Boolean(partOpts.inferred || targetMat.userData.isInferred);
            if (isInferredMat) {
              const infOp = Math.min(
                typeof targetMat.userData.baseOpacity === "number" ? targetMat.userData.baseOpacity : targetMat.opacity,
                0.52
              );
              targetMat.transparent = true;
              targetMat.opacity = infOp;
              targetMat.depthWrite = false;
              targetMat.roughness = Math.max(targetMat.roughness, 0.56);
              targetMat.userData.baseOpacity = infOp;
              targetMat.userData.baseTransparent = true;
              targetMat.userData.isInferred = true;
            }
            if (!seenMat.has(targetMat)) {
              seenMat.add(targetMat);
              materialEntries.push({
                material: targetMat,
                baseColor: targetMat.color.clone(),
                baseOpacity: typeof targetMat.userData.baseOpacity === "number" ? targetMat.userData.baseOpacity : targetMat.opacity,
                baseTransparent: typeof targetMat.userData.baseTransparent === "boolean" ? targetMat.userData.baseTransparent : targetMat.transparent,
                isFlame: Boolean(
                  child.userData.isFlame || targetMat.userData.isFlame
                ),
                isFlowRibbon: Boolean(
                  obj.userData.isFlowRibbon || child.userData.isFlowRibbon || targetMat.userData.isFlowRibbon
                ),
                isGlass: Boolean(
                  obj.userData.isGlass || child.userData.isGlass || targetMat.userData.isGlass
                ),
                isLiquid: Boolean(
                  obj.userData.isLiquid || child.userData.isLiquid || targetMat.userData.isLiquid
                ),
                isGas: Boolean(
                  obj.userData.isGas || child.userData.isGas || targetMat.userData.isGas
                ),
                isMistCone: Boolean(
                  obj.userData.isMistCone || child.userData.isMistCone || targetMat.userData.isMistCone
                ),
                lockColor: Boolean(
                  child.userData.lockColor || targetMat.userData.lockColor
                )
              });
            }
            return targetMat;
          });
          child.material = Array.isArray(child.material) ? nextMats : nextMats[0] ?? child.material;
        } else if (child instanceof LineSegments && child.userData.isArchitecturalEdge && child.material instanceof LineBasicMaterial) {
          let edgeMat = child.material;
          if (claimedMaterials.has(edgeMat)) {
            edgeMat = edgeMat.clone();
            edgeMat.userData = { ...child.material.userData };
            child.material = edgeMat;
          }
          claimedMaterials.add(edgeMat);
          if (partOpts.inferred) {
            edgeMat.color.setHex(5399676);
            edgeMat.userData.baseOpacity = Math.max(
              typeof edgeMat.userData.baseOpacity === "number" ? edgeMat.userData.baseOpacity : ARCHITECTURAL_EDGE_OPACITY,
              0.34
            );
          }
          edgeEntries.push({
            material: edgeMat,
            baseOpacity: typeof edgeMat.userData.baseOpacity === "number" ? edgeMat.userData.baseOpacity : ARCHITECTURAL_EDGE_OPACITY
          });
        }
      });
      const accent = partOpts.accent ?? "orange";
      const inferred = Boolean(
        partOpts.inferred || materialEntries.some((m) => Boolean(m.material.userData.isInferred))
      );
      const entry = {
        id,
        object: obj,
        anchor: partOpts.anchor ? new Vector3(...partOpts.anchor) : void 0,
        accent,
        inferred,
        baseScale: obj.scale.clone(),
        materials: materialEntries,
        shaderFlames,
        edges: edgeEntries,
        dynamicSubgroups,
        revealTarget: 1,
        revealAlpha: 1,
        wasRevealing: false,
        focusWeight: 0,
        dimWeight: 0,
        targetAccentHex: ACCENT_TOKENS[accent]
      };
      parts.set(id, entry);
    };
    const getRegisteredIds = () => Array.from(parts.keys());
    const getInferredIds = () => Array.from(parts.values()).filter((p) => p.inferred).map((p) => p.id);
    const getCameraPresets = () => Object.keys(presets);
    const _cornerVec = new Vector3();
    const getSubjectBounds = () => {
      root.updateMatrixWorld(true);
      camera.updateMatrixWorld(true);
      const { width, height } = getViewportSize();
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      let found = false;
      const walk = (node) => {
        if (!node.visible) return;
        if (node.userData.isAirVolume || node.userData.isFlowRibbon || node.userData.isJetPlume) return;
        if (node instanceof Mesh && node.geometry) {
          const geo = node.geometry;
          if (!geo.boundingBox) geo.computeBoundingBox();
          const bb = geo.boundingBox;
          if (bb && !bb.isEmpty()) {
            const xs = [bb.min.x, bb.max.x];
            const ys = [bb.min.y, bb.max.y];
            const zs = [bb.min.z, bb.max.z];
            for (const x of xs) {
              for (const y of ys) {
                for (const z of zs) {
                  _cornerVec.set(x, y, z).applyMatrix4(node.matrixWorld).project(camera);
                  if (_cornerVec.z < -1 || _cornerVec.z > 1) continue;
                  const sx = (_cornerVec.x * 0.5 + 0.5) * width;
                  const sy = (-_cornerVec.y * 0.5 + 0.5) * height;
                  if (sx < minX) minX = sx;
                  if (sx > maxX) maxX = sx;
                  if (sy < minY) minY = sy;
                  if (sy > maxY) maxY = sy;
                  found = true;
                }
              }
            }
          }
        }
        for (const child of node.children) walk(child);
      };
      for (const part of parts.values()) {
        if (!part.object.visible || part.revealAlpha <= 0.05) continue;
        walk(part.object);
      }
      if (!found || !Number.isFinite(minX) || !Number.isFinite(minY)) return null;
      const left = Math.round(minX);
      const right = Math.round(maxX);
      const top = Math.round(minY);
      const bottom = Math.round(maxY);
      return { x: left, y: top, w: Math.max(0, right - left), h: Math.max(0, bottom - top), left, right, top, bottom };
    };
    const setFocus = (ids, accentOverrides = {}) => {
      focusAccentOverrides = { ...accentOverrides };
      if (!ids || ids.length === 0) {
        focusedIds = null;
        return;
      }
      for (const id of ids) {
        if (!parts.has(id)) {
          console.error(`[engine-a] Unknown focus part id "${id}"`);
        }
      }
      focusedIds = new Set(ids);
      for (const part of parts.values()) {
        const override = focusAccentOverrides[part.id];
        const accentKey = override ?? part.accent;
        part.targetAccentHex = ACCENT_TOKENS[accentKey];
      }
    };
    const setReveal = (ids) => {
      if (ids === null) {
        for (const part of parts.values()) {
          part.revealTarget = 1;
        }
        return;
      }
      for (const id of ids) {
        if (!parts.has(id)) {
          console.error(`[engine-a] Unknown reveal part id "${id}"`);
        }
      }
      const revealed = new Set(ids);
      for (const part of parts.values()) {
        part.revealTarget = revealed.has(part.id) ? 1 : 0;
      }
    };
    const setCameraPreset = (name, config) => {
      presets[name] = config;
    };
    const goToCamera = (preset, zoom) => {
      if (!(preset in presets)) {
        console.error(`[engine-a] Unknown camera preset "${preset}"`);
      }
      const cfg = presets[preset] ?? presets.hero ?? DEFAULT_CAMERA_PRESETS.hero;
      cameraTransition = {
        targetPos: new Vector3(...cfg.position),
        targetLookAt: new Vector3(...cfg.target),
        targetZoom: zoom ?? cfg.zoom ?? 1
      };
    };
    const resetCamera = () => {
      goToCamera(initialCameraName);
    };
    const projectAnchor = (id) => {
      const part = parts.get(id);
      if (!part) return null;
      root.updateMatrixWorld(true);
      const { width, height } = getViewportSize();
      return projectObjectAnchor(
        part.object,
        part.anchor,
        camera,
        width,
        height,
        part.revealAlpha > 0.05
      );
    };
    const render = (dt) => {
      const safeDt = Number.isFinite(dt) ? Math.max(0, Math.min(dt, 0.1)) : 0.016;
      const ease = 1 - Math.exp(-safeDt * 8.5);
      const camEase = 1 - Math.exp(-safeDt * 6.5);
      if (cameraTransition) {
        camera.position.lerp(cameraTransition.targetPos, camEase);
        controls.target.lerp(cameraTransition.targetLookAt, camEase);
        camera.zoom += (cameraTransition.targetZoom - camera.zoom) * camEase;
        camera.updateProjectionMatrix();
        const posDone = camera.position.distanceToSquared(cameraTransition.targetPos) < 1e-4;
        const tgtDone = controls.target.distanceToSquared(cameraTransition.targetLookAt) < 1e-4;
        const zoomDone = Math.abs(camera.zoom - cameraTransition.targetZoom) < 2e-3;
        if (posDone && tgtDone && zoomDone) {
          camera.position.copy(cameraTransition.targetPos);
          controls.target.copy(cameraTransition.targetLookAt);
          camera.zoom = cameraTransition.targetZoom;
          camera.updateProjectionMatrix();
          cameraTransition = null;
        }
      }
      controls.update();
      const dimTint = currentTheme === "dark" ? dimTargetDark : dimTargetLight;
      for (const part of parts.values()) {
        part.revealAlpha += (part.revealTarget - part.revealAlpha) * ease;
        if (Math.abs(part.revealTarget - part.revealAlpha) < 4e-3) {
          part.revealAlpha = part.revealTarget;
        }
        const isVisible = part.revealAlpha > 0.01 && !part.object.userData.hiddenBySim;
        if (typeof part.object.__setRevealVisible === "function") {
          part.object.__setRevealVisible(isVisible);
        } else {
          part.object.visible = isVisible;
        }
        part.object.userData.revealAlpha = part.revealAlpha;
        if (part.revealAlpha < 0.999) {
          part.wasRevealing = true;
          const scaleMult = 0.88 + 0.12 * part.revealAlpha;
          part.object.scale.copy(part.baseScale).multiplyScalar(scaleMult);
        } else if (part.wasRevealing) {
          part.object.scale.copy(part.baseScale);
          part.wasRevealing = false;
        }
        const isFocusMode = focusedIds !== null && focusedIds.size > 0;
        const isFocused = isFocusMode && focusedIds.has(part.id);
        const targetFocus = isFocused ? 1 : 0;
        const targetDim = isFocusMode && !isFocused ? 1 : 0;
        part.focusWeight += (targetFocus - part.focusWeight) * ease;
        part.dimWeight += (targetDim - part.dimWeight) * ease;
        const focusOpacityScale = 1 - 0.72 * part.dimWeight;
        part.object.userData.focusOpacityScale = focusOpacityScale;
        for (const sub of part.dynamicSubgroups) {
          sub.userData.revealAlpha = part.revealAlpha;
          sub.userData.focusOpacityScale = focusOpacityScale;
        }
        for (const sm of part.shaderFlames) {
          const uTime = sm.uniforms.uTime;
          const uOpacity = sm.uniforms.uOpacity;
          if (uTime) uTime.value += safeDt;
          if (uOpacity) {
            const baseOp = typeof sm.userData.baseOpacity === "number" ? sm.userData.baseOpacity : 0.92;
            uOpacity.value = baseOp * part.revealAlpha * (1 - 0.65 * part.dimWeight);
          }
        }
        accentColor.setHex(part.targetAccentHex);
        for (const m of part.materials) {
          if (m.isFlame) {
            m.material.opacity = m.baseOpacity * part.revealAlpha * (1 - 0.65 * part.dimWeight);
            continue;
          }
          if (m.isFlowRibbon || m.isMistCone) {
            continue;
          }
          if (m.isGlass) {
            if (currentTheme === "dark" && typeof m.material.userData.darkTintHex === "number") {
              tmpColor.setHex(m.material.userData.darkTintHex);
            } else {
              tmpColor.copy(m.baseColor);
            }
            if (part.focusWeight > 1e-3) {
              tmpColor.lerp(accentColor, part.focusWeight * 0.24);
            }
            m.material.color.copy(tmpColor);
            m.material.emissive.copy(part.focusWeight > 1e-3 ? accentColor : blackColor);
            m.material.emissiveIntensity = part.focusWeight * 0.08;
            m.material.transparent = true;
            m.material.opacity = Math.min(
              0.85,
              m.baseOpacity * part.revealAlpha * (1 + 0.22 * part.focusWeight) * (1 - 0.45 * part.dimWeight)
            );
            continue;
          }
          if (m.isLiquid || m.isGas) {
            const effBaseOpacity = typeof m.material.userData.baseOpacity === "number" ? m.material.userData.baseOpacity : m.baseOpacity;
            m.material.transparent = true;
            m.material.opacity = Math.min(
              0.96,
              effBaseOpacity * part.revealAlpha * focusOpacityScale
            );
            continue;
          }
          if (currentTheme === "dark" && typeof m.material.userData.darkTintHex === "number") {
            tmpColor.setHex(m.material.userData.darkTintHex);
          } else {
            tmpColor.copy(m.baseColor);
          }
          if (part.dimWeight > 1e-3) {
            tmpColor.lerp(dimTint, part.dimWeight * (m.lockColor ? 0.34 : 0.56));
          }
          if (part.focusWeight > 1e-3 && !m.lockColor) {
            tmpColor.lerp(accentColor, part.focusWeight * 0.66);
          }
          m.material.color.copy(tmpColor);
          if (part.focusWeight > 1e-3 && !m.lockColor) {
            m.material.emissive.copy(accentColor);
            m.material.emissiveIntensity = part.focusWeight * 0.16;
          } else {
            m.material.emissive.copy(blackColor);
            m.material.emissiveIntensity = 0;
          }
          const finalOpacity = m.baseOpacity * part.revealAlpha;
          const needsTransparent = m.baseTransparent || finalOpacity < 0.995;
          if (m.material.transparent !== needsTransparent) {
            m.material.transparent = needsTransparent;
            m.material.needsUpdate = true;
          }
          m.material.opacity = finalOpacity;
        }
        for (const e of part.edges) {
          let targetEdgeOpacity = e.baseOpacity;
          if (part.focusWeight > 1e-3) {
            targetEdgeOpacity = e.baseOpacity + (ARCHITECTURAL_EDGE_FOCUS_OPACITY - e.baseOpacity) * part.focusWeight;
          }
          if (part.dimWeight > 1e-3) {
            targetEdgeOpacity = targetEdgeOpacity + (ARCHITECTURAL_EDGE_DIM_OPACITY - targetEdgeOpacity) * part.dimWeight;
          }
          e.material.opacity = targetEdgeOpacity * part.revealAlpha;
        }
      }
      if (canvas.__studioSkipDraw === true) {
        return;
      }
      if (composer) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
    };
    const dispose = () => {
      delete canvas.__studioStage;
      controls.removeEventListener("start", onControlStart);
      controls.dispose();
      if (gtaoPass) gtaoPass.dispose();
      if (outputPass) outputPass.dispose();
      if (composerTarget) composerTarget.dispose();
      if (composer) composer.dispose();
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
    };
    const api = {
      scene,
      camera,
      renderer,
      controls,
      root,
      registerPart,
      setFocus,
      setReveal,
      goToCamera,
      resetCamera,
      setCameraPreset,
      getRegisteredIds,
      getInferredIds,
      getCameraPresets,
      getSubjectBounds,
      projectAnchor,
      setTheme: applyThemeToScene,
      render,
      resize,
      dispose
    };
    canvas.__studioStage = api;
    return api;
  }

  // Users/nguyenletruong/.gemini/antigravity/brain/3de09570-ef25-4cd5-8e81-e093440a03f2/scratch/cad3d_mechanical.ts
  function configureMesh(mesh, edgeThresholdDeg = 20) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    addArchitecturalEdges(mesh, edgeThresholdDeg);
    return mesh;
  }
  function num(v, fallback) {
    const n = typeof v === "number" ? v : Number(v);
    return Number.isFinite(n) ? n : fallback;
  }
  function crankSlider(opts = {}) {
    const group = new Group();
    group.name = "crankSlider";
    const crankY = num(opts.crankY, -1.55);
    const R = Math.max(0.25, num(opts.crankRadius, 0.56));
    const L = Math.max(R * 2.25, num(opts.rodLength, R * 2.95));
    const pistonR = Math.max(0.32, num(opts.pistonRadius, 0.88));
    const pistonH = Math.max(0.34, num(opts.pistonHeight, 0.64));
    const crownOffset = pistonH * 0.52;
    const pistonMat = createClayMaterial(opts.tone ?? "clayMid", { roughness: 0.5, metalness: 0.28 });
    const ringMat = createClayMaterial("graphite", { roughness: 0.36, metalness: 0.45 });
    const rodMat = createClayMaterial(opts.rodTone ?? "clayDark", { roughness: 0.46, metalness: 0.36 });
    const crankMat = createClayMaterial(opts.crankTone ?? "graphite", { roughness: 0.42, metalness: 0.42 });
    const crankGroup = new Group();
    crankGroup.name = "crankSlider_crank";
    crankGroup.position.set(0, crankY, 0);
    group.add(crankGroup);
    const webGap = Math.max(0.22, pistonR * 0.36);
    const webThick = Math.max(0.11, pistonR * 0.16);
    const journalR = Math.max(0.12, R * 0.28);
    const journalLen = 0.52;
    for (const side of [-1, 1]) {
      const jGeo = new CylinderGeometry(journalR, journalR, journalLen, 24);
      jGeo.rotateX(Math.PI / 2);
      const jMesh = new Mesh(jGeo, crankMat);
      jMesh.position.z = side * (webGap * 0.5 + webThick + journalLen * 0.46);
      configureMesh(jMesh, 22);
      crankGroup.add(jMesh);
    }
    const webShape = new Shape();
    const pinBossR = Math.max(0.16, R * 0.34);
    const cwR = R * 1.12;
    webShape.absarc(0, R, pinBossR, 0, Math.PI, false);
    webShape.lineTo(-cwR * 0.85, -R * 0.12);
    webShape.absarc(0, -R * 0.12, cwR * 0.85, Math.PI, Math.PI * 2, false);
    webShape.closePath();
    const webGeo = new ExtrudeGeometry(webShape, {
      depth: webThick,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.025,
      bevelSegments: 2,
      curveSegments: 20
    });
    webGeo.translate(0, 0, -webThick * 0.5);
    for (const side of [-1, 1]) {
      const web = new Mesh(webGeo, crankMat);
      web.position.z = side * (webGap * 0.5 + webThick * 0.5);
      configureMesh(web, 20);
      crankGroup.add(web);
    }
    const pinR = Math.max(0.11, R * 0.25);
    const pinGeo = new CylinderGeometry(pinR, pinR, webGap + webThick * 0.3, 24);
    pinGeo.rotateX(Math.PI / 2);
    const pinMesh = new Mesh(pinGeo, rodMat);
    pinMesh.position.set(0, R, 0);
    configureMesh(pinMesh, 22);
    crankGroup.add(pinMesh);
    const rodGroup = new Group();
    rodGroup.name = "crankSlider_rod";
    group.add(rodGroup);
    const bigEndOuterR = pinR * 1.58;
    const smallEndOuterR = pinR * 1.18;
    const rodDepth = Math.max(0.12, webGap * 0.72);
    const bigEndGeo = new CylinderGeometry(bigEndOuterR, bigEndOuterR, rodDepth, 24);
    bigEndGeo.rotateX(Math.PI / 2);
    const bigEndMesh = new Mesh(bigEndGeo, rodMat);
    configureMesh(bigEndMesh, 22);
    rodGroup.add(bigEndMesh);
    const shankLen = Math.max(0.2, L - bigEndOuterR * 0.55 - smallEndOuterR * 0.55);
    const shankShape = new Shape();
    const wBot = bigEndOuterR * 0.58;
    const wTop = smallEndOuterR * 0.58;
    shankShape.moveTo(-wBot, 0);
    shankShape.lineTo(wBot, 0);
    shankShape.lineTo(wTop, shankLen);
    shankShape.lineTo(-wTop, shankLen);
    shankShape.closePath();
    const shankGeo = new ExtrudeGeometry(shankShape, {
      depth: rodDepth * 0.62,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.018,
      bevelSegments: 1
    });
    shankGeo.translate(0, bigEndOuterR * 0.45, -rodDepth * 0.31);
    const shankMesh = new Mesh(shankGeo, rodMat);
    configureMesh(shankMesh, 20);
    rodGroup.add(shankMesh);
    const smallEndGeo = new CylinderGeometry(smallEndOuterR, smallEndOuterR, rodDepth * 0.9, 20);
    smallEndGeo.rotateX(Math.PI / 2);
    const smallEndMesh = new Mesh(smallEndGeo, rodMat);
    smallEndMesh.position.set(0, L, 0);
    configureMesh(smallEndMesh, 22);
    rodGroup.add(smallEndMesh);
    const pistonGroup = new Group();
    pistonGroup.name = "crankSlider_piston";
    group.add(pistonGroup);
    const bodyGeo = new CylinderGeometry(pistonR, pistonR, pistonH, 36);
    const bodyMesh = new Mesh(bodyGeo, pistonMat);
    bodyMesh.position.y = crownOffset - pistonH * 0.5;
    configureMesh(bodyMesh, 22);
    pistonGroup.add(bodyMesh);
    const bowlGeo = new CylinderGeometry(pistonR * 0.72, pistonR * 0.82, 0.04, 28);
    const bowlMesh = new Mesh(bowlGeo, ringMat);
    bowlMesh.position.y = crownOffset + 5e-3;
    configureMesh(bowlMesh, 24);
    pistonGroup.add(bowlMesh);
    const ringGeo = new CylinderGeometry(pistonR * 1.018, pistonR * 1.018, pistonH * 0.065, 36);
    for (let i = 0; i < 3; i++) {
      const ring = new Mesh(ringGeo, ringMat);
      ring.position.y = crownOffset - pistonH * (0.14 + i * 0.13);
      configureMesh(ring, 26);
      pistonGroup.add(ring);
    }
    const gudgeonGeo = new CylinderGeometry(pinR * 0.82, pinR * 0.82, pistonR * 1.72, 20);
    gudgeonGeo.rotateX(Math.PI / 2);
    const gudgeonMesh = new Mesh(gudgeonGeo, crankMat);
    configureMesh(gudgeonMesh, 22);
    pistonGroup.add(gudgeonMesh);
    const tdcWristY = crankY + R + L;
    const bdcWristY = crankY - R + L;
    const tdcTopY = tdcWristY + crownOffset;
    const bdcTopY = bdcWristY + crownOffset;
    const setCrankAngle = (thetaRad) => {
      const theta = num(thetaRad, 0);
      crankGroup.rotation.z = -theta;
      const crankPinX = R * Math.sin(theta);
      const crankPinY = crankY + R * Math.cos(theta);
      const underRoot = Math.max(1e-5, L * L - crankPinX * crankPinX);
      const wristPinY = crankPinY + Math.sqrt(underRoot);
      pistonGroup.position.set(0, wristPinY, 0);
      const dx = -crankPinX;
      const dy = wristPinY - crankPinY;
      const rodAngleRad = Math.atan2(crankPinX, dy);
      rodGroup.position.set(crankPinX, crankPinY, 0);
      rodGroup.rotation.z = rodAngleRad;
      const pistonTopY = wristPinY + crownOffset;
      const downFraction = Math.max(0, Math.min(1, (tdcWristY - wristPinY) / (2 * R)));
      return {
        thetaRad: theta,
        crankPinX,
        crankPinY,
        wristPinY,
        pistonTopY,
        tdcTopY,
        bdcTopY,
        downFraction,
        rodAngleRad
      };
    };
    const setFourStrokeCycle = (p, phaseStarts) => {
      const t = Math.max(0, Math.min(1, num(p, 0)));
      const s = Array.isArray(phaseStarts) && phaseStarts.length === 4 ? phaseStarts : [0, 0.25, 0.5, 0.75];
      let strokeIndex = 0;
      let u = 0;
      if (t < s[1]) {
        strokeIndex = 0;
        u = (t - s[0]) / Math.max(1e-4, s[1] - s[0]);
      } else if (t < s[2]) {
        strokeIndex = 1;
        u = (t - s[1]) / Math.max(1e-4, s[2] - s[1]);
      } else if (t < s[3]) {
        strokeIndex = 2;
        u = (t - s[2]) / Math.max(1e-4, s[3] - s[2]);
      } else {
        strokeIndex = 3;
        u = (t - s[3]) / Math.max(1e-4, 1 - s[3]);
      }
      u = Math.max(0, Math.min(1, u));
      const theta = (strokeIndex + u) * Math.PI;
      const pose = setCrankAngle(theta);
      const names = [
        "intake",
        "compression",
        "power",
        "exhaust"
      ];
      const intakeLift = strokeIndex === 0 ? Math.sin(u * Math.PI) : 0;
      const exhaustLift = strokeIndex === 3 ? Math.sin(u * Math.PI) : 0;
      const sparkIntensity = strokeIndex === 2 && u < 0.26 ? Math.sin(u / 0.26 * Math.PI) : 0;
      const combustionHeat = strokeIndex === 2 ? Math.max(0.18, 1 - u * 0.78) : strokeIndex === 3 ? 0.22 * (1 - u) : 0;
      return {
        ...pose,
        strokeIndex,
        strokeName: names[strokeIndex],
        intakeLift,
        exhaustLift,
        sparkIntensity,
        combustionHeat
      };
    };
    setCrankAngle(0);
    return {
      group,
      crankGroup,
      rodGroup,
      pistonGroup,
      tdcTopY,
      bdcTopY,
      crankY,
      crankRadius: R,
      rodLength: L,
      setCrankAngle,
      setFourStrokeCycle
    };
  }
  function poppetValve(opts = {}) {
    const group = new Group();
    group.name = "poppetValve";
    const headR = Math.max(0.1, num(opts.headRadius, 0.26));
    const stemR = Math.max(0.025, num(opts.stemRadius, headR * 0.22));
    const stemLen = Math.max(0.45, num(opts.stemLength, 0.92));
    const maxLift = Math.max(0.08, num(opts.maxLift, 0.25));
    const turns = Math.max(3, Math.round(num(opts.springTurns, 5)));
    const valveMat = createClayMaterial(opts.tone ?? "graphite", { roughness: 0.36, metalness: 0.45 });
    const guideMat = createClayMaterial("clayMid", { roughness: 0.56, metalness: 0.22 });
    const seatGeo = new CylinderGeometry(headR * 1.12, headR * 1.06, 0.08, 24, 1, true);
    const seatMesh = new Mesh(seatGeo, guideMat);
    seatMesh.position.y = 0.04;
    configureMesh(seatMesh, 24);
    group.add(seatMesh);
    const guideH = stemLen * 0.34;
    const guideGeo = new CylinderGeometry(stemR * 1.85, stemR * 1.85, guideH, 20);
    const guideMesh = new Mesh(guideGeo, guideMat);
    guideMesh.position.y = 0.08 + guideH * 0.5;
    configureMesh(guideMesh, 22);
    group.add(guideMesh);
    const moving = new Group();
    moving.name = "poppetValve_moving";
    group.add(moving);
    const headPoints = [
      new Vector2(1e-3, -0.06),
      new Vector2(headR, -0.06),
      new Vector2(headR, -0.015),
      new Vector2(stemR * 1.45, 0.09),
      new Vector2(stemR, 0.14),
      new Vector2(stemR, stemLen),
      new Vector2(1e-3, stemLen)
    ];
    const valveGeo = new LatheGeometry(headPoints, 28);
    const valveMesh = new Mesh(valveGeo, valveMat);
    configureMesh(valveMesh, 22);
    moving.add(valveMesh);
    const retainerY = stemLen * 0.88;
    const retGeo = new CylinderGeometry(headR * 0.72, headR * 0.64, 0.06, 22);
    const retMesh = new Mesh(retGeo, valveMat);
    retMesh.position.y = retainerY;
    configureMesh(retMesh, 22);
    moving.add(retMesh);
    const springBottomY = 0.12;
    const springRestLen = Math.max(0.2, retainerY - 0.03 - springBottomY);
    const springObj = spring({
      r: Math.max(stemR * 2.1, headR * 0.54),
      length: springRestLen,
      turns,
      wireR: Math.max(0.014, headR * 0.085),
      axis: "y",
      tone: opts.springTone ?? "clayDark"
    });
    springObj.position.y = springBottomY + springRestLen * 0.5;
    group.add(springObj);
    const setLift = (lift01) => {
      const f = Math.max(0, Math.min(1, num(lift01, 0)));
      const drop = f * maxLift;
      moving.position.y = -drop;
      const curSpringLen = Math.max(springRestLen * 0.42, springRestLen - drop);
      springObj.scale.y = curSpringLen / springRestLen;
      springObj.position.y = springBottomY + curSpringLen * 0.5;
    };
    setLift(0);
    return {
      group,
      setLift,
      setOpen: setLift
    };
  }
  function sparkPlug(opts = {}) {
    const group = new Group();
    group.name = "sparkPlug";
    const sc = Math.max(0.4, num(opts.scale, 1));
    const ceramicMat = createClayMaterial("clayLight", { roughness: 0.34, metalness: 0.06 });
    const steelMat = createClayMaterial(opts.tone ?? "graphite", { roughness: 0.36, metalness: 0.5 });
    const threadGeo = new CylinderGeometry(0.11 * sc, 0.11 * sc, 0.26 * sc, 18);
    const threadMesh = new Mesh(threadGeo, steelMat);
    threadMesh.position.y = 0.13 * sc;
    configureMesh(threadMesh, 24);
    group.add(threadMesh);
    const hexGeo = new CylinderGeometry(0.16 * sc, 0.16 * sc, 0.18 * sc, 6);
    const hexMesh = new Mesh(hexGeo, steelMat);
    hexMesh.position.y = 0.35 * sc;
    configureMesh(hexMesh, 18);
    group.add(hexMesh);
    const insGeo = new CylinderGeometry(0.095 * sc, 0.11 * sc, 0.46 * sc, 20);
    const insMesh = new Mesh(insGeo, ceramicMat);
    insMesh.position.y = 0.67 * sc;
    configureMesh(insMesh, 22);
    group.add(insMesh);
    for (let i = 0; i < 3; i++) {
      const ribGeo = new TorusGeometry(0.105 * sc, 0.018 * sc, 8, 20);
      ribGeo.rotateX(Math.PI / 2);
      const rib = new Mesh(ribGeo, ceramicMat);
      rib.position.y = (0.54 + i * 0.1) * sc;
      group.add(rib);
    }
    const termGeo = new CylinderGeometry(0.045 * sc, 0.055 * sc, 0.12 * sc, 14);
    const termMesh = new Mesh(termGeo, steelMat);
    termMesh.position.y = 0.96 * sc;
    configureMesh(termMesh, 24);
    group.add(termMesh);
    const elecGeo = new CylinderGeometry(0.028 * sc, 0.022 * sc, 0.11 * sc, 12);
    const elecMesh = new Mesh(elecGeo, steelMat);
    elecMesh.position.y = -0.055 * sc;
    group.add(elecMesh);
    const jCurve = new CatmullRomCurve3([
      new Vector3(0.09 * sc, 0.01 * sc, 0),
      new Vector3(0.09 * sc, -0.14 * sc, 0),
      new Vector3(0.01 * sc, -0.15 * sc, 0)
    ]);
    const jGeo = new TubeGeometry(jCurve, 12, 0.016 * sc, 8, false);
    const jMesh = new Mesh(jGeo, steelMat);
    group.add(jMesh);
    const sparkGroup = new Group();
    sparkGroup.name = "sparkPlug_arc";
    sparkGroup.position.set(0, -0.12 * sc, 0);
    group.add(sparkGroup);
    const coreMat = new MeshBasicMaterial({
      color: 14742526,
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    coreMat.userData.lockColor = true;
    coreMat.userData.isFlame = true;
    const coreMesh = new Mesh(new SphereGeometry(0.14 * sc, 18, 14), coreMat);
    coreMesh.userData.isFlame = true;
    sparkGroup.add(coreMesh);
    const haloMat = new MeshBasicMaterial({
      color: 16738816,
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    haloMat.userData.lockColor = true;
    haloMat.userData.isFlame = true;
    const haloMesh = new Mesh(new SphereGeometry(0.36 * sc, 18, 14), haloMat);
    haloMesh.userData.isFlame = true;
    sparkGroup.add(haloMesh);
    const shockMat = new MeshBasicMaterial({
      color: 14427686,
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    shockMat.userData.lockColor = true;
    shockMat.userData.isFlame = true;
    const shockRing = new Mesh(new TorusGeometry(0.42 * sc, 0.045 * sc, 10, 28), shockMat);
    shockRing.rotation.x = Math.PI / 2;
    shockRing.position.y = -0.10 * sc;
    shockRing.userData.isFlame = true;
    sparkGroup.add(shockRing);
    const rayMat = new MeshBasicMaterial({
      color: 3718648,
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    rayMat.userData.lockColor = true;
    rayMat.userData.isFlame = true;
    const boltMat = new MeshBasicMaterial({
      color: 16436245,
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    boltMat.userData.lockColor = true;
    boltMat.userData.isFlame = true;
    for (let i = 0; i < 8; i++) {
      const ang = i * Math.PI * 2 / 8;
      const spikeGeo = new ConeGeometry(0.036 * sc, 0.48 * sc, 5);
      spikeGeo.translate(0, 0.24 * sc, 0);
      const spike = new Mesh(spikeGeo, i % 2 === 0 ? rayMat : boltMat);
      spike.rotation.z = ang;
      spike.rotation.x = (i % 2 === 0 ? 1 : -1) * 0.42;
      spike.userData.isFlame = true;
      sparkGroup.add(spike);
    }
    const setSpark = (intensity) => {
      const v = Math.max(0, Math.min(1, num(intensity, 0)));
      sparkGroup.visible = v > 0.02;
      coreMat.opacity = Math.min(1, v * 1.0);
      haloMat.opacity = Math.min(0.88, v * 0.85);
      shockMat.opacity = Math.min(0.82, v * 0.78);
      rayMat.opacity = Math.min(1, v * 0.96);
      boltMat.opacity = Math.min(1, v * 0.94);
      const pulse = 0.82 + 0.62 * v;
      sparkGroup.scale.setScalar(pulse);
      shockRing.scale.setScalar(0.65 + 0.85 * v);
    };
    setSpark(0);
    return {
      group,
      setSpark
    };
  }
  function bevelGear(opts = {}) {
    const group = new Group();
    group.name = "bevelGear";
    const teeth = Math.max(8, Math.round(num(opts.teeth, 16)));
    const m = Math.max(0.02, num(opts.module, 0.09));
    const deltaRad = Math.max(12, Math.min(78, num(opts.coneAngleDeg, 45))) * Math.PI / 180;
    const rOuterPitch = teeth * m * 0.5;
    const coneDist = rOuterPitch / Math.sin(deltaRad);
    const faceWidth = Math.max(m * 1.4, Math.min(coneDist * 0.48, num(opts.faceWidth, coneDist * 0.34)));
    const rInnerPitch = Math.max(rOuterPitch * 0.32, (coneDist - faceWidth) * Math.sin(deltaRad));
    const faceHeight = faceWidth * Math.cos(deltaRad);
    const backThick = Math.max(m * 1.1, faceHeight * 0.42);
    const boreR = Math.max(0, Math.min(rInnerPitch * 0.72, num(opts.boreR, rInnerPitch * 0.42)));
    const mat = createClayMaterial(opts.tone ?? "clayMid", { roughness: 0.48, metalness: 0.34 });
    const localGroup = new Group();
    const rootDrop = m * 0.85;
    const rBotRoot = Math.max(boreR + 0.04, rOuterPitch - rootDrop * Math.cos(deltaRad));
    const rTopRoot = Math.max(boreR + 0.03, rInnerPitch - rootDrop * 0.65 * Math.cos(deltaRad));
    const bodyPts = [
      new Vector2(Math.max(0.01, boreR), -backThick),
      new Vector2(rBotRoot, -backThick),
      new Vector2(rBotRoot, 0),
      new Vector2(rTopRoot, faceHeight),
      new Vector2(Math.max(0.01, boreR), faceHeight),
      new Vector2(Math.max(0.01, boreR), -backThick)
    ];
    const bodyGeo = new LatheGeometry(bodyPts, Math.max(24, teeth * 2));
    const bodyMesh = new Mesh(bodyGeo, mat);
    configureMesh(bodyMesh, 22);
    localGroup.add(bodyMesh);
    const toothHeightOuter = m * 1.65;
    const toothHeightInner = toothHeightOuter * (rInnerPitch / rOuterPitch);
    const toothWidthOuter = Math.PI * rOuterPitch / teeth * 0.56;
    const toothWidthInner = Math.PI * rInnerPitch / teeth * 0.56;
    const buildToothGeo = () => {
      const g = new BufferGeometry();
      const h0 = toothHeightOuter;
      const h1 = toothHeightInner;
      const w0b = toothWidthOuter * 0.55;
      const w0t = toothWidthOuter * 0.32;
      const w1b = toothWidthInner * 0.55;
      const w1t = toothWidthInner * 0.32;
      const fw = faceWidth;
      const verts = new Float32Array([
        -w0b,
        0,
        0,
        w0b,
        0,
        0,
        w0t,
        h0,
        0,
        -w0t,
        h0,
        0,
        -w1b,
        0,
        fw,
        w1b,
        0,
        fw,
        w1t,
        h1,
        fw,
        -w1t,
        h1,
        fw
      ]);
      const indices = [
        // Heel cap (z=0)
        0,
        2,
        1,
        0,
        3,
        2,
        // Toe cap (z=fw)
        4,
        5,
        6,
        4,
        6,
        7,
        // Top land
        3,
        7,
        6,
        3,
        6,
        2,
        // Left flank
        0,
        4,
        7,
        0,
        7,
        3,
        // Right flank
        1,
        2,
        6,
        1,
        6,
        5,
        // Bottom
        0,
        1,
        5,
        0,
        5,
        4
      ];
      g.setAttribute("position", new BufferAttribute(verts, 3));
      g.setIndex(indices);
      g.computeVertexNormals();
      return g;
    };
    const singleToothGeo = buildToothGeo();
    const dirZ = new Vector3();
    const normalY = new Vector3();
    const tangentX = new Vector3();
    const basisMat = new Matrix4();
    for (let i = 0; i < teeth; i++) {
      const phi = i * Math.PI * 2 / teeth;
      const cp = Math.cos(phi);
      const sp = Math.sin(phi);
      const heelPos = new Vector3(rBotRoot * cp, 0, rBotRoot * sp);
      const toePos = new Vector3(rTopRoot * cp, faceHeight, rTopRoot * sp);
      dirZ.subVectors(toePos, heelPos).normalize();
      tangentX.set(-sp, 0, cp).normalize();
      normalY.crossVectors(dirZ, tangentX).normalize();
      if (normalY.y < 0) normalY.negate();
      tangentX.crossVectors(normalY, dirZ).normalize();
      basisMat.makeBasis(tangentX, normalY, dirZ);
      const tMesh = new Mesh(singleToothGeo, mat);
      tMesh.position.copy(heelPos);
      tMesh.quaternion.setFromRotationMatrix(basisMat);
      tMesh.castShadow = true;
      tMesh.receiveShadow = true;
      localGroup.add(tMesh);
    }
    if (opts.facing === -1) {
      localGroup.rotation.x = Math.PI;
    }
    const axis = opts.axis ?? "y";
    const axisWrapper = new Group();
    axisWrapper.add(localGroup);
    if (axis === "x") {
      axisWrapper.rotation.z = -Math.PI / 2;
    } else if (axis === "z") {
      axisWrapper.rotation.x = Math.PI / 2;
    }
    group.add(axisWrapper);
    group.userData.pitchRadius = rOuterPitch;
    group.userData.coneDist = coneDist;
    group.userData.coneAngleDeg = deltaRad * 180 / Math.PI;
    return group;
  }
  function internalRingGear(opts = {}) {
    const group = new Group();
    group.name = "internalRingGear";
    const teeth = Math.max(18, Math.round(num(opts.teeth, 36)));
    const m = Math.max(0.02, num(opts.module, 0.08));
    const thickness = Math.max(0.08, num(opts.thickness, 0.36));
    const openDeg = Math.max(0, Math.min(220, num(opts.openDeg, 130)));
    const rPitch = teeth * m * 0.5;
    const rTip = rPitch - m * 0.92;
    const rRoot = rPitch + m * 1.15;
    const rOuter = rRoot + Math.max(m * 1.8, num(opts.wallThickness, m * 2.4));
    const mat = createClayMaterial(opts.tone ?? "clayMid", { roughness: 0.52, metalness: 0.28 });
    const openRad = openDeg * Math.PI / 180;
    const startAngle = openRad * 0.5;
    const endAngle = Math.PI * 2 - openRad * 0.5;
    const step = Math.PI * 2 / teeth;
    const shape = new Shape();
    if (openDeg < 2) {
      shape.absarc(0, 0, rOuter, 0, Math.PI * 2, false);
      const hole = new Path();
      for (let i = 0; i < teeth; i++) {
        const a0 = i * step;
        const pts = [
          [rRoot, a0],
          [rRoot, a0 + step * 0.16],
          [rPitch, a0 + step * 0.24],
          [rTip, a0 + step * 0.31],
          [rTip, a0 + step * 0.49],
          [rPitch, a0 + step * 0.56],
          [rRoot, a0 + step * 0.64],
          [rRoot, a0 + step * 0.84]
        ];
        for (let k = 0; k < pts.length; k++) {
          const [rr, aa] = pts[k];
          const x = Math.cos(aa) * rr;
          const y = Math.sin(aa) * rr;
          if (i === 0 && k === 0) hole.moveTo(x, y);
          else hole.lineTo(x, y);
        }
      }
      hole.closePath();
      shape.holes.push(hole);
    } else {
      const arcSegs = 48;
      for (let i = 0; i <= arcSegs; i++) {
        const a = startAngle + (endAngle - startAngle) * i / arcSegs;
        const x = Math.cos(a) * rOuter;
        const y = Math.sin(a) * rOuter;
        if (i === 0) shape.moveTo(x, y);
        else shape.lineTo(x, y);
      }
      const innerPts = [];
      for (let i = 0; i < teeth; i++) {
        const a0 = i * step;
        const toothProfile = [
          [rRoot, a0],
          [rRoot, a0 + step * 0.16],
          [rPitch, a0 + step * 0.24],
          [rTip, a0 + step * 0.31],
          [rTip, a0 + step * 0.49],
          [rPitch, a0 + step * 0.56],
          [rRoot, a0 + step * 0.64],
          [rRoot, a0 + step * 0.84]
        ];
        for (const [rr, aa] of toothProfile) {
          if (aa >= startAngle && aa <= endAngle) {
            innerPts.push([rr, aa]);
          }
        }
      }
      shape.lineTo(Math.cos(endAngle) * rRoot, Math.sin(endAngle) * rRoot);
      for (let i = innerPts.length - 1; i >= 0; i--) {
        const [rr, aa] = innerPts[i];
        shape.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr);
      }
      shape.lineTo(Math.cos(startAngle) * rRoot, Math.sin(startAngle) * rRoot);
      shape.closePath();
    }
    const bevelSize = Math.min(thickness * 0.08, m * 0.12);
    const depth = Math.max(0.02, thickness - bevelSize * 2);
    const geo = new ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: bevelSize > 1e-4,
      bevelThickness: bevelSize,
      bevelSize,
      bevelSegments: 2
    });
    geo.translate(0, 0, -depth * 0.5);
    const axis = opts.axis ?? "z";
    if (axis === "x") {
      geo.rotateY(Math.PI / 2);
    } else if (axis === "y") {
      geo.rotateX(Math.PI / 2);
    }
    geo.computeVertexNormals();
    const mesh = new Mesh(geo, mat);
    mesh.name = "internalRingGear_body";
    configureMesh(mesh, 20);
    group.add(mesh);
    group.userData.pitchRadius = rPitch;
    return group;
  }
  function planetaryGearset(opts = {}) {
    const group = new Group();
    group.name = "planetaryGearset";
    const zSun = Math.max(12, Math.round(num(opts.zSun, 18)));
    const zPlanet = Math.max(8, Math.round(num(opts.zPlanet, 9)));
    const zRing = zSun + 2 * zPlanet;
    let planetCount = Math.max(2, Math.min(4, Math.round(num(opts.planetCount, 3))));
    if ((zSun + zRing) % planetCount !== 0) {
      if ((zSun + zRing) % 3 === 0) planetCount = 3;
      else if ((zSun + zRing) % 2 === 0) planetCount = 2;
    }
    const m = Math.max(0.03, num(opts.module, 0.09));
    const thickness = Math.max(0.14, num(opts.thickness, 0.36));
    const axis = opts.axis ?? "z";
    const rSun = zSun * m * 0.5;
    const rPlanet = zPlanet * m * 0.5;
    const rOrbit = rSun + rPlanet;
    const sunPhase = 0.1 * (Math.PI * 2 / zSun);
    const planetBasePhase = Math.PI - 0.4 * (Math.PI * 2 / zPlanet);
    const ringPhase = (zPlanet % 2 === 1 ? -0.4 : 0.1) * (Math.PI * 2 / zRing);
    const sunGroup = new Group();
    sunGroup.name = "planetary_sun";
    const sunMesh = gear({ teeth: zSun, module: m, thickness: thickness * 1.05, axis, tone: "clayDark" });
    sunGroup.add(sunMesh);
    group.add(sunGroup);
    const carrierGroup = new Group();
    carrierGroup.name = "planetary_carrier";
    group.add(carrierGroup);
    const carrierMat = createClayMaterial("graphite", { roughness: 0.44, metalness: 0.36 });
    const planets = [];
    const planetsGroup = new Group();
    planetsGroup.name = "planetary_planets";
    carrierGroup.add(planetsGroup);
    const plateOffset = -thickness * 0.72;
    for (let i = 0; i < planetCount; i++) {
      const ang = i * Math.PI * 2 / planetCount;
      const pGear = gear({ teeth: zPlanet, module: m, thickness: thickness * 0.94, axis, tone: "clayLight" });
      const phase = ang + planetBasePhase;
      const pHolder = new Group();
      if (axis === "z") {
        pHolder.position.set(Math.cos(ang) * rOrbit, Math.sin(ang) * rOrbit, 0);
        pGear.rotation.z = phase;
      } else {
        pHolder.position.set(0, Math.cos(ang) * rOrbit, Math.sin(ang) * rOrbit);
        pGear.rotation.x = phase;
      }
      pHolder.add(pGear);
      planetsGroup.add(pHolder);
      planets.push({ mesh: pGear, phase });
      const pinGeo = new CylinderGeometry(rPlanet * 0.24, rPlanet * 0.24, thickness * 1.35, 16);
      const armGeo = new BoxGeometry(rOrbit, rPlanet * 0.28, thickness * 0.22);
      if (axis === "z") {
        pinGeo.rotateX(Math.PI / 2);
        const pin = new Mesh(pinGeo, carrierMat);
        pin.position.set(Math.cos(ang) * rOrbit, Math.sin(ang) * rOrbit, -thickness * 0.14);
        configureMesh(pin, 22);
        carrierGroup.add(pin);
        const arm = new Mesh(armGeo, carrierMat);
        arm.position.set(Math.cos(ang) * rOrbit * 0.5, Math.sin(ang) * rOrbit * 0.5, plateOffset);
        arm.rotation.z = ang;
        configureMesh(arm, 20);
        carrierGroup.add(arm);
      } else {
        pinGeo.rotateZ(Math.PI / 2);
        const pin = new Mesh(pinGeo, carrierMat);
        pin.position.set(-thickness * 0.14, Math.cos(ang) * rOrbit, Math.sin(ang) * rOrbit);
        configureMesh(pin, 22);
        carrierGroup.add(pin);
        const armBox = new BoxGeometry(thickness * 0.22, rOrbit, rPlanet * 0.28);
        const arm = new Mesh(armBox, carrierMat);
        arm.position.set(plateOffset, Math.cos(ang) * rOrbit * 0.5, Math.sin(ang) * rOrbit * 0.5);
        arm.rotation.x = ang;
        configureMesh(arm, 20);
        carrierGroup.add(arm);
      }
    }
    const ringGroup = internalRingGear({
      teeth: zRing,
      module: m,
      thickness: thickness * 1.12,
      openDeg: num(opts.openDeg, 125),
      axis,
      tone: "clayMid"
    });
    ringGroup.name = "planetary_ring";
    group.add(ringGroup);
    const setWillis = (state) => {
      let ts;
      let tr;
      let tc;
      if (state.thetaSun !== void 0 && state.thetaRing !== void 0) {
        ts = state.thetaSun;
        tr = state.thetaRing;
        tc = (zSun * ts + zRing * tr) / (zSun + zRing);
      } else if (state.thetaSun !== void 0 && state.thetaCarrier !== void 0) {
        ts = state.thetaSun;
        tc = state.thetaCarrier;
        tr = ((zSun + zRing) * tc - zSun * ts) / zRing;
      } else {
        tr = state.thetaRing ?? 0;
        tc = state.thetaCarrier ?? 0;
        ts = ((zSun + zRing) * tc - zRing * tr) / zSun;
      }
      const tpRel = -(zSun / zPlanet) * (ts - tc);
      if (axis === "z") {
        sunGroup.rotation.z = sunPhase + ts;
        carrierGroup.rotation.z = tc;
        ringGroup.rotation.z = ringPhase + tr;
        for (const p of planets) p.mesh.rotation.z = p.phase + tpRel;
      } else {
        sunGroup.rotation.x = sunPhase + ts;
        carrierGroup.rotation.x = tc;
        ringGroup.rotation.x = ringPhase + tr;
        for (const p of planets) p.mesh.rotation.x = p.phase + tpRel;
      }
      return { thetaSun: ts, thetaRing: tr, thetaCarrier: tc, thetaPlanetRel: tpRel, ratio: (zSun + zRing) / zSun };
    };
    setWillis({ thetaSun: 0, thetaRing: 0 });
    return {
      group,
      sunGroup,
      planetsGroup,
      carrierGroup,
      ringGroup,
      zSun,
      zPlanet,
      zRing,
      rOrbit,
      setWillis
    };
  }
  function bevelDifferential(opts = {}) {
    const group = new Group();
    group.name = "bevelDifferential";
    const sc = Math.max(0.5, num(opts.scale, 1));
    const mFinal = 0.115 * sc;
    const zPinion = 12;
    const zCrown = 30;
    const crownConeDeg = Math.atan2(zCrown, zPinion) * 180 / Math.PI;
    const pinionConeDeg = 90 - crownConeDeg;
    const rCrownPitch = zCrown * mFinal * 0.5;
    const rPinionPitch = zPinion * mFinal * 0.5;
    const crownX = -0.92 * sc;
    const apexX = crownX - rPinionPitch;
    const inputGroup = new Group();
    inputGroup.name = "diff_input";
    group.add(inputGroup);
    const pinionGear = bevelGear({
      teeth: zPinion,
      module: mFinal,
      coneAngleDeg: pinionConeDeg,
      axis: "y",
      facing: 1,
      tone: "clayDark"
    });
    pinionGear.position.set(apexX, -rCrownPitch, 0);
    inputGroup.add(pinionGear);
    const propshaft = shaft({
      x0: 0,
      length: 1.25 * sc,
      r: 0.2 * sc,
      collars: [0.35 * sc, 0.95 * sc],
      tone: "graphite"
    });
    propshaft.rotation.z = Math.PI / 2;
    propshaft.position.set(apexX, -rCrownPitch - 1.38 * sc, 0);
    inputGroup.add(propshaft);
    const carrierGroup = new Group();
    carrierGroup.name = "diff_carrier";
    group.add(carrierGroup);
    const crownGroup = new Group();
    crownGroup.name = "diff_crown";
    const crownMesh = bevelGear({
      teeth: zCrown,
      module: mFinal,
      coneAngleDeg: crownConeDeg,
      axis: "x",
      facing: -1,
      boreR: 0.96 * sc,
      tone: "clayMid"
    });
    crownMesh.position.set(crownX, 0, 0);
    crownGroup.add(crownMesh);
    carrierGroup.add(crownGroup);
    const cageGroup = new Group();
    cageGroup.name = "diff_cage";
    const cageMat = createClayMaterial("clayLight", { roughness: 0.54, metalness: 0.25 });
    const mDiff = 0.088 * sc;
    const zSide = 14;
    const zSpider = 14;
    const rDiffPitch = zSide * mDiff * 0.5;
    for (const side of [-1, 1]) {
      const flange = cutawayCylinder({
        x0: side < 0 ? -0.92 * sc : 0.78 * sc,
        length: 0.14 * sc,
        rOuter: 1.06 * sc,
        rInner: 0.34 * sc,
        openDeg: 0,
        tone: "clayLight"
      });
      cageGroup.add(flange);
    }
    for (const zSign of [-1, 1]) {
      const barGeo = new BoxGeometry(1.78 * sc, 0.2 * sc, 0.16 * sc);
      const bar = new Mesh(barGeo, cageMat);
      bar.position.set(-0.04 * sc, 0, zSign * 0.92 * sc);
      configureMesh(bar, 20);
      cageGroup.add(bar);
    }
    const crossPinGeo = new CylinderGeometry(0.11 * sc, 0.11 * sc, 1.92 * sc, 18);
    const crossPinMat = createClayMaterial("graphite", { roughness: 0.38, metalness: 0.46 });
    const crossPin = new Mesh(crossPinGeo, crossPinMat);
    configureMesh(crossPin, 22);
    cageGroup.add(crossPin);
    carrierGroup.add(cageGroup);
    const spidersGroup = new Group();
    spidersGroup.name = "diff_spiders";
    const topSpider = bevelGear({
      teeth: zSpider,
      module: mDiff,
      coneAngleDeg: 45,
      axis: "y",
      facing: -1,
      boreR: 0.13 * sc,
      tone: "clayDark"
    });
    topSpider.position.set(0, rDiffPitch, 0);
    topSpider.rotation.y = Math.PI / zSpider;
    const botSpider = bevelGear({
      teeth: zSpider,
      module: mDiff,
      coneAngleDeg: 45,
      axis: "y",
      facing: 1,
      boreR: 0.13 * sc,
      tone: "clayDark"
    });
    botSpider.position.set(0, -rDiffPitch, 0);
    botSpider.rotation.y = Math.PI / zSpider;
    spidersGroup.add(topSpider, botSpider);
    carrierGroup.add(spidersGroup);
    const leftAssembly = new Group();
    leftAssembly.name = "diff_leftAxle";
    const leftSideGear = bevelGear({
      teeth: zSide,
      module: mDiff,
      coneAngleDeg: 45,
      axis: "x",
      facing: 1,
      boreR: 0.2 * sc,
      tone: "clayMid"
    });
    leftSideGear.position.set(-rDiffPitch, 0, 0);
    const leftShaft = shaft({
      x0: -3.25 * sc,
      length: 2.65 * sc,
      r: 0.19 * sc,
      collars: [-2.75 * sc, -1.65 * sc],
      tone: "graphite"
    });
    const leftMarker = new Mesh(
      new BoxGeometry(0.18 * sc, 0.44 * sc, 0.08 * sc),
      createClayMaterial("clayLight", { roughness: 0.4, metalness: 0.2 })
    );
    leftMarker.position.set(-2.25 * sc, 0, 0);
    configureMesh(leftMarker, 20);
    leftAssembly.add(leftSideGear, leftShaft, leftMarker);
    group.add(leftAssembly);
    const rightAssembly = new Group();
    rightAssembly.name = "diff_rightAxle";
    const rightSideGear = bevelGear({
      teeth: zSide,
      module: mDiff,
      coneAngleDeg: 45,
      axis: "x",
      facing: -1,
      boreR: 0.2 * sc,
      tone: "clayMid"
    });
    rightSideGear.position.set(rDiffPitch, 0, 0);
    const rightShaft = shaft({
      x0: 0.6 * sc,
      length: 2.65 * sc,
      r: 0.19 * sc,
      collars: [1.65 * sc, 2.75 * sc],
      tone: "graphite"
    });
    const rightMarker = new Mesh(
      new BoxGeometry(0.18 * sc, 0.44 * sc, 0.08 * sc),
      createClayMaterial("clayLight", { roughness: 0.4, metalness: 0.2 })
    );
    rightMarker.position.set(2.25 * sc, 0, 0);
    configureMesh(rightMarker, 20);
    rightAssembly.add(rightSideGear, rightShaft, rightMarker);
    group.add(rightAssembly);
    const finalDriveRatio = zCrown / zPinion;
    const setDrive = (carrierAngleRad, turnBias = 0) => {
      const thetaC = num(carrierAngleRad, 0);
      const bias = Math.max(-0.85, Math.min(0.85, num(turnBias, 0)));
      pinionGear.rotation.y = thetaC * finalDriveRatio;
      propshaft.rotation.y = thetaC * finalDriveRatio;
      carrierGroup.rotation.x = thetaC;
      leftAssembly.rotation.x = thetaC * (1 - bias);
      rightAssembly.rotation.x = thetaC * (1 + bias);
      const spiderSpin = thetaC * bias * (zSide / zSpider);
      const phase = Math.PI / zSpider;
      topSpider.rotation.y = phase - spiderSpin;
      botSpider.rotation.y = phase + spiderSpin;
      return {
        leftPct: Math.round(100 * (1 - bias)),
        rightPct: Math.round(100 * (1 + bias)),
        spiderRpmRatio: Math.abs(bias),
        finalDriveRatio
      };
    };
    setDrive(0, 0);
    return {
      group,
      inputGroup,
      crownGroup,
      cageGroup,
      spidersGroup,
      leftAssembly,
      rightAssembly,
      finalDriveRatio,
      setDrive
    };
  }
  function venturiTube(opts = {}) {
    const group = new Group();
    group.name = "venturiTube";
    const x0 = num(opts.x0, -2.2);
    const inletLen = Math.max(0.3, num(opts.inletLen, 1.3));
    const convergeLen = Math.max(0.25, num(opts.convergeLen, 0.78));
    const throatLen = Math.max(0.25, num(opts.throatLen, 0.62));
    const divergeLen = Math.max(0.3, num(opts.divergeLen, 0.95));
    const rIn = Math.max(0.2, num(opts.rInlet, 0.56));
    const rTh = Math.max(0.08, Math.min(rIn * 0.75, num(opts.rThroat, 0.2)));
    const rOut = Math.max(rTh * 1.15, num(opts.rOutlet, 0.38));
    const wall = Math.max(0.04, num(opts.wall, 0.11));
    const openDeg = Math.max(0, Math.min(200, num(opts.openDeg, 145)));
    const x1 = x0 + inletLen;
    const x2 = x1 + convergeLen;
    const x3 = x2 + throatLen;
    const x4 = x3 + divergeLen;
    const throatCenterX = (x2 + x3) * 0.5;
    const sampleInnerR = (x) => {
      if (x <= x1) return rIn;
      if (x <= x2) {
        const u2 = (x - x1) / convergeLen;
        const smooth2 = 0.5 - 0.5 * Math.cos(u2 * Math.PI);
        return rIn + (rTh - rIn) * smooth2;
      }
      if (x <= x3) return rTh;
      const u = Math.min(1, (x - x3) / divergeLen);
      const smooth = 0.5 - 0.5 * Math.cos(u * Math.PI);
      return rTh + (rOut - rTh) * smooth;
    };
    const steps = 44;
    const profile = [];
    for (let i = 0; i <= steps; i++) {
      const x = x0 + (x4 - x0) * i / steps;
      profile.push(new Vector2(sampleInnerR(x) + wall, x));
    }
    for (let i = steps; i >= 0; i--) {
      const x = x0 + (x4 - x0) * i / steps;
      profile.push(new Vector2(sampleInnerR(x), x));
    }
    profile.push(profile[0].clone());
    const openRad = openDeg * Math.PI / 180;
    const phiLength = Math.PI * 2 - openRad;
    const phiStart = openRad * 0.5 - 0.22;
    const latheGeo = new LatheGeometry(profile, 44, phiStart, phiLength);
    latheGeo.rotateZ(-Math.PI / 2);
    latheGeo.computeVertexNormals();
    const mat = createClayMaterial(opts.tone ?? "clayLight", {
      roughness: 0.52,
      metalness: 0.18,
      side: DoubleSide
    });
    const shellMesh = new Mesh(latheGeo, mat);
    shellMesh.name = "venturiTube_shell";
    configureMesh(shellMesh, 24);
    group.add(shellMesh);
    if (openDeg > 2) {
      const buildCutWall = (phi) => {
        const positions = [];
        const indices = [];
        const cp = Math.cos(phi);
        const sp = Math.sin(phi);
        const mRot = new Matrix4().makeRotationZ(-Math.PI / 2);
        const vTmp = new Vector3();
        const n = steps + 1;
        for (let i = 0; i < n; i++) {
          const x = x0 + (x4 - x0) * i / steps;
          const rInner = sampleInnerR(x);
          const rOuter = rInner + wall;
          vTmp.set(rOuter * sp, x, rOuter * cp).applyMatrix4(mRot);
          positions.push(vTmp.x, vTmp.y, vTmp.z);
          vTmp.set(rInner * sp, x, rInner * cp).applyMatrix4(mRot);
          positions.push(vTmp.x, vTmp.y, vTmp.z);
        }
        for (let i = 0; i < n - 1; i++) {
          const a = i * 2;
          const b = a + 1;
          const c = a + 2;
          const d = a + 3;
          indices.push(a, b, d, a, d, c);
        }
        const g = new BufferGeometry();
        g.setAttribute("position", new Float32BufferAttribute(positions, 3));
        g.setIndex(indices);
        g.computeVertexNormals();
        return g;
      };
      const cutMat = createClayMaterial("clayMid", {
        roughness: 0.58,
        metalness: 0.14,
        side: DoubleSide
      });
      for (const edgePhi of [phiStart, phiStart + phiLength]) {
        const cap = new Mesh(buildCutWall(edgePhi), cutMat);
        cap.castShadow = true;
        cap.receiveShadow = true;
        group.add(cap);
      }
    }
    group.userData.throatX = throatCenterX;
    group.userData.outletX = x4;
    group.userData.inletX = x0;
    return group;
  }

  // Users/nguyenletruong/.gemini/antigravity/brain/3de09570-ef25-4cd5-8e81-e093440a03f2/scratch/cad3d_computing.ts
  function num2(v, fallback) {
    const n = typeof v === "number" ? v : Number(v);
    return Number.isFinite(n) ? n : fallback;
  }
  var COMPUTING_ACCENTS = {
    orange: 16347926,
    cobalt: 3900150,
    blue: 3900150,
    ember: 16007006,
    red: 16007006,
    teal: 1357990,
    emerald: 1096065,
    green: 1096065,
    gold: 16096779,
    amber: 16096779,
    purple: 9133302,
    violet: 9133302,
    cyan: 440020,
    slate: 6583435
  };
  function resolveComputingAccentHex(accent) {
    if (!accent) return COMPUTING_ACCENTS.cobalt;
    const k = String(accent).trim().toLowerCase();
    if (k in COMPUTING_ACCENTS) return COMPUTING_ACCENTS[k];
    if (k in ACCENT_TOKENS) return ACCENT_TOKENS[k];
    const hexM = k.match(/^#?([0-9a-f]{6})$/i);
    if (hexM) return parseInt(hexM[1], 16);
    return COMPUTING_ACCENTS.cobalt;
  }
  function hexToCss(hex) {
    return `#${hex.toString(16).padStart(6, "0")}`;
  }
  function preservePbrMat(mat) {
    mat.userData.isFlame = true;
    mat.userData.isPbrHardware = true;
    return mat;
  }
  function createHardwareMat(kind) {
    if (kind === "smokedGlass") {
      return preservePbrMat(
        new MeshPhysicalMaterial({
          color: 9684477,
          transparent: true,
          opacity: 0.22,
          roughness: 0.08,
          metalness: 0.14,
          depthWrite: false
        })
      );
    }
    const presets = {
      anodizedDark: { color: 2502462, roughness: 0.36, metalness: 0.56 },
      anodizedMid: { color: 3884892, roughness: 0.34, metalness: 0.52 },
      brushedSilver: { color: 13950441, roughness: 0.26, metalness: 0.72 },
      copperGold: { color: 14256694, roughness: 0.26, metalness: 0.78 },
      pcbDark: { color: 1254962, roughness: 0.52, metalness: 0.28 }
    };
    const p = presets[kind];
    return preservePbrMat(
      new MeshStandardMaterial({
        color: p.color,
        roughness: p.roughness,
        metalness: p.metalness
      })
    );
  }
  function configureMesh2(mesh, edgeDeg = 22, edgeColor = 9741240, edgeOpacity = 0.22) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (edgeDeg > 0) {
      const edges = addArchitecturalEdges(mesh, edgeDeg, { color: edgeColor, opacity: edgeOpacity });
      if (edges.material && !Array.isArray(edges.material)) {
        edges.material.userData.isFlame = true;
      }
      mesh.add(edges);
    }
    return mesh;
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
    const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    grad.addColorStop(0, "rgba(255,255,255,0.95)");
    grad.addColorStop(0.24, "rgba(255,255,255,0.58)");
    grad.addColorStop(0.55, "rgba(255,255,255,0.18)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new CanvasTexture(c);
    tex.needsUpdate = true;
    cachedGlowTex = tex;
    return tex;
  }
  function createGlowSprite(hex, scale = 0.65, opacity = 0.55) {
    const tex = getGlowTexture();
    const mat = preservePbrMat(
      new SpriteMaterial({
        map: tex ?? void 0,
        color: hex,
        transparent: true,
        opacity,
        blending: AdditiveBlending,
        depthWrite: false
      })
    );
    const sp = new Sprite(mat);
    sp.scale.set(scale, scale, 1);
    return sp;
  }
  function createLuminousMat(hex, emissiveIntensity = 0.65) {
    return preservePbrMat(
      new MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity,
        roughness: 0.22,
        metalness: 0.16
      })
    );
  }
  function studioFloorPlate3D(opts = {}) {
    const y = num2(opts.y, -1.15);
    const radius = Math.max(2.6, num2(opts.radius, 4.4));
    const group = new Group();
    group.name = "studio_floor_plate";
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
    const drawFloor = (dark) => {
      if (!ctx || !canvas || !tex) return;
      const W = canvas.width;
      const cx = W / 2;
      const rMax = W * 0.48;
      ctx.clearRect(0, 0, W, W);
      const bgGrad = ctx.createRadialGradient(cx, cx, rMax * 0.04, cx, cx, rMax);
      if (dark) {
        bgGrad.addColorStop(0, "rgba(56, 189, 248, 0.11)");
        bgGrad.addColorStop(0.45, "rgba(30, 41, 59, 0.18)");
        bgGrad.addColorStop(0.78, "rgba(15, 23, 42, 0.06)");
        bgGrad.addColorStop(1, "rgba(15, 23, 42, 0)");
      } else {
        bgGrad.addColorStop(0, "rgba(15, 23, 42, 0.085)");
        bgGrad.addColorStop(0.5, "rgba(30, 41, 59, 0.045)");
        bgGrad.addColorStop(0.82, "rgba(15, 23, 42, 0.015)");
        bgGrad.addColorStop(1, "rgba(15, 23, 42, 0)");
      }
      ctx.fillStyle = bgGrad;
      ctx.beginPath();
      ctx.arc(cx, cx, rMax, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cx, rMax * 0.78, 0, Math.PI * 2);
      ctx.clip();
      ctx.strokeStyle = dark ? "rgba(148, 163, 184, 0.12)" : "rgba(51, 65, 85, 0.08)";
      ctx.lineWidth = 1;
      const step = 32;
      for (let x = step; x < W; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, W);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, x);
        ctx.lineTo(W, x);
        ctx.stroke();
      }
      ctx.restore();
      const rings = [0.46, 0.78, 0.94];
      rings.forEach((f, idx) => {
        ctx.strokeStyle = dark ? idx === 1 ? "rgba(56, 189, 248, 0.24)" : "rgba(148, 163, 184, 0.16)" : idx === 1 ? "rgba(30, 41, 59, 0.18)" : "rgba(71, 85, 105, 0.12)";
        ctx.lineWidth = idx === 1 ? 1.5 : 1;
        ctx.beginPath();
        ctx.arc(cx, cx, rMax * f, 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.strokeStyle = dark ? "rgba(148, 163, 184, 0.28)" : "rgba(51, 65, 85, 0.22)";
      ctx.lineWidth = 1.5;
      for (let deg = 0; deg < 360; deg += 15) {
        const rad = deg * Math.PI / 180;
        const inner = deg % 45 === 0 ? rMax * 0.73 : rMax * 0.76;
        const outer = rMax * 0.8;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(rad) * inner, cx + Math.sin(rad) * inner);
        ctx.lineTo(cx + Math.cos(rad) * outer, cx + Math.sin(rad) * outer);
        ctx.stroke();
      }
      tex.needsUpdate = true;
    };
    drawFloor(Boolean(opts.isDark));
    if (tex) {
      const planeGeo = new PlaneGeometry(radius * 2.15, radius * 2.15);
      const planeMat = preservePbrMat(
        new MeshBasicMaterial({
          map: tex,
          transparent: true,
          depthWrite: false
        })
      );
      const disc = new Mesh(planeGeo, planeMat);
      disc.rotation.x = -Math.PI / 2;
      disc.position.y = y + 2e-3;
      group.add(disc);
    }
    const shadowMat = new ShadowMaterial({ opacity: opts.isDark ? 0.34 : 0.16 });
    const shadowDisc = new Mesh(new CircleGeometry(radius * 1.1, 48), shadowMat);
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = y + 4e-3;
    shadowDisc.receiveShadow = true;
    group.add(shadowDisc);
    group.userData.updateFloorTheme = (dark) => {
      drawFloor(dark);
      shadowMat.opacity = dark ? 0.34 : 0.16;
    };
    return group;
  }
  function labelPlate3D(opts) {
    const w = Math.max(0.42, num2(opts.width, 1.05));
    const h = Math.max(0.22, num2(opts.height, 0.56));
    const facing = opts.facing ?? "top";
    const canvas = typeof document !== "undefined" ? document.createElement("canvas") : null;
    if (canvas) {
      canvas.width = 512;
      canvas.height = Math.max(192, Math.round(512 * (h / w)));
    }
    const ctx = canvas ? canvas.getContext("2d") : null;
    const texture = canvas ? new CanvasTexture(canvas) : null;
    if (texture) {
      texture.anisotropy = 8;
      texture.generateMipmaps = true;
      texture.minFilter = LinearMipmapLinearFilter;
      texture.magFilter = LinearFilter;
    }
    const draw = (text, sub, accent) => {
      if (!ctx || !canvas || !texture) return;
      const W = canvas.width;
      const H = canvas.height;
      const accHex = resolveComputingAccentHex(accent ?? opts.accent);
      const accCss = hexToCss(accHex);
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, "#151D2B");
      grad.addColorStop(1, "#0B101A");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = accCss;
      ctx.fillRect(0, 0, W, Math.max(16, Math.round(H * 0.095)));
      ctx.strokeStyle = "rgba(226, 232, 240, 0.24)";
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, W - 6, H - 6);
      const mainText = String(text ?? "").trim();
      const subText = typeof sub === "string" ? sub.trim() : "";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const mainFontPx = Math.round(Math.min(H * (subText ? 0.34 : 0.44), 92));
      ctx.font = `800 ${mainFontPx}px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
      ctx.fillStyle = "#F8FAFC";
      ctx.fillText(mainText, W / 2, subText ? H * 0.46 : H * 0.56, W - 44);
      if (subText) {
        const subFontPx = Math.round(Math.min(H * 0.2, 44));
        ctx.font = `700 ${subFontPx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        ctx.fillStyle = accCss;
        ctx.fillText(subText, W / 2, H * 0.79, W - 44);
      }
      texture.needsUpdate = true;
    };
    draw(opts.text ?? "", opts.sub, opts.accent);
    const group = new Group();
    group.name = "labelPlate3D";
    const bezelH = 0.032;
    const bezelMat = createHardwareMat("brushedSilver");
    const bezelGeo = facing === "top" ? new BoxGeometry(w + 0.04, bezelH, h + 0.04) : new BoxGeometry(w + 0.04, h + 0.04, bezelH);
    const bezel = new Mesh(bezelGeo, bezelMat);
    if (facing === "top") bezel.position.y = bezelH * 0.5;
    else bezel.position.z = bezelH * 0.5;
    group.add(bezel);
    const geo = new PlaneGeometry(w, h);
    const mat = preservePbrMat(
      new MeshBasicMaterial({
        map: texture,
        toneMapped: false
      })
    );
    const mesh = new Mesh(geo, mat);
    if (facing === "top") {
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = bezelH + 4e-3;
    } else {
      mesh.position.z = bezelH + 4e-3;
    }
    group.add(mesh);
    return {
      group,
      mesh,
      setText(text, sub, accent) {
        draw(text, sub, accent);
      }
    };
  }
  function serverRack(opts = {}) {
    const units = Math.max(3, Math.min(7, Math.round(num2(opts.units, 4))));
    const w = Math.max(0.88, num2(opts.w, 1.36));
    const h = Math.max(1.25, num2(opts.h, 2.08));
    const d = Math.max(0.78, num2(opts.d, 1.18));
    const initHex = resolveComputingAccentHex(opts.accent ?? "teal");
    const group = new Group();
    group.name = opts.label ? String(opts.label) : "serverRack";
    if (opts.label) group.userData.partLabel = String(opts.label);
    const darkMat = createHardwareMat("anodizedDark");
    const midMat = createHardwareMat("anodizedMid");
    const silverMat = createHardwareMat("brushedSilver");
    const copperMat = createHardwareMat("copperGold");
    const glassMat = createHardwareMat("smokedGlass");
    const plinthH = 0.14;
    const plinth = configureMesh2(new Mesh(new BoxGeometry(w * 1.1, plinthH, d * 1.1), darkMat), 22, 9741240, 0.25);
    plinth.position.y = plinthH * 0.5;
    group.add(plinth);
    const baseRingMat = createLuminousMat(initHex, 0.55);
    const baseStrip = new Mesh(new BoxGeometry(w * 1.12, 0.028, d * 1.12), baseRingMat);
    baseStrip.position.y = plinthH + 0.012;
    group.add(baseStrip);
    const bodyH = h - plinthH;
    const body = configureMesh2(new Mesh(new BoxGeometry(w, bodyH, d), darkMat), 24, 6583435, 0.24);
    body.position.y = plinthH + bodyH * 0.5;
    group.add(body);
    const postGeo = new BoxGeometry(0.068, bodyH + 0.02, 0.068);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = new Mesh(postGeo, silverMat);
        post.position.set(sx * (w * 0.5 - 0.012), plinthH + bodyH * 0.5, sz * (d * 0.5 - 0.012));
        group.add(post);
      }
    }
    const crown = new Mesh(new BoxGeometry(w * 1.03, 0.055, d * 1.03), silverMat);
    crown.position.y = h - 0.026;
    group.add(crown);
    const bayW = w * 0.84;
    const bayH = bodyH * 0.82;
    const bay = new Mesh(new BoxGeometry(bayW, bayH, 0.05), createHardwareMat("pcbDark"));
    bay.position.set(0, plinthH + bodyH * 0.49, d * 0.5 - 0.01);
    group.add(bay);
    const leds = [];
    const unitPitch = (bayH - 0.1) / units;
    const bladeH = unitPitch * 0.76;
    for (let i = 0; i < units; i++) {
      const uy = plinthH + bodyH * 0.49 + bayH * 0.5 - 0.05 - (i + 0.5) * unitPitch;
      const blade = configureMesh2(new Mesh(new BoxGeometry(bayW * 0.92, bladeH, 0.08), midMat), 26, 13358561, 0.25);
      blade.position.set(0, uy, d * 0.5 + 0.028);
      group.add(blade);
      const handle = new Mesh(new BoxGeometry(0.045, bladeH * 0.62, 0.03), silverMat);
      handle.position.set(-bayW * 0.41, uy, d * 0.5 + 0.075);
      group.add(handle);
      for (let v = 0; v < 5; v++) {
        const vent = new Mesh(new BoxGeometry(0.032, bladeH * 0.52, 0.018), darkMat);
        vent.position.set(-bayW * 0.28 + v * 0.072, uy, d * 0.5 + 0.07);
        group.add(vent);
      }
      const ledMat = createLuminousMat(initHex, 0.72);
      leds.push(ledMat);
      const led = new Mesh(new SphereGeometry(0.042, 12, 12), ledMat);
      led.position.set(bayW * 0.34, uy, d * 0.5 + 0.072);
      group.add(led);
      const miniBar = new Mesh(new BoxGeometry(0.11, 0.024, 0.018), ledMat);
      miniBar.position.set(bayW * 0.19, uy, d * 0.5 + 0.07);
      group.add(miniBar);
    }
    const meterH = bodyH * 0.74;
    const meterX = w * 0.5 + 0.11;
    const meterY0 = plinthH + bodyH * 0.12;
    const meterTube = new Mesh(new BoxGeometry(0.11, meterH, 0.11), glassMat);
    meterTube.position.set(meterX, meterY0 + meterH * 0.5, d * 0.18);
    group.add(meterTube);
    const meterBarGeo = new BoxGeometry(0.072, 1, 0.072);
    meterBarGeo.translate(0, 0.5, 0);
    const meterBarMat = createLuminousMat(initHex, 0.75);
    const meterBar = new Mesh(meterBarGeo, meterBarMat);
    meterBar.position.set(meterX, meterY0 + 0.01, d * 0.18);
    meterBar.scale.y = meterH * 0.35;
    group.add(meterBar);
    const portGeo = new CylinderGeometry(0.08, 0.09, 0.13, 18);
    portGeo.rotateZ(Math.PI / 2);
    const leftPort = new Mesh(portGeo, copperMat);
    leftPort.position.set(-w * 0.5 - 0.04, plinthH + bodyH * 0.38, 0);
    group.add(leftPort);
    const rightPort = new Mesh(portGeo, copperMat);
    rightPort.position.set(w * 0.5 + 0.04, plinthH + bodyH * 0.38, -d * 0.18);
    group.add(rightPort);
    const haloMat = preservePbrMat(
      new MeshBasicMaterial({
        color: initHex,
        transparent: true,
        opacity: 0.25,
        side: DoubleSide,
        depthWrite: false
      })
    );
    const floorHalo = new Mesh(new RingGeometry(Math.max(w, d) * 0.64, Math.max(w, d) * 0.72, 36), haloMat);
    floorHalo.rotation.x = -Math.PI / 2;
    floorHalo.position.y = 0.01;
    group.add(floorHalo);
    let plaque = null;
    if (opts.label) {
      plaque = labelPlate3D({
        text: opts.label,
        sub: opts.sublabel,
        width: w * 0.9,
        height: d * 0.62,
        accent: opts.accent ?? "teal",
        facing: "top"
      });
      plaque.group.position.set(0, h + 4e-3, 0);
      group.add(plaque.group);
    }
    return {
      group,
      plaque,
      ports: {
        left: [-w * 0.5 - 0.09, plinthH + bodyH * 0.38, 0],
        right: [w * 0.5 + 0.09, plinthH + bodyH * 0.38, -d * 0.18],
        top: [0, h, 0]
      },
      setActivity(level, t = 0, accent, sublabel) {
        const hex = accent ? resolveComputingAccentHex(accent) : initHex;
        const clamped = Math.max(0.12, Math.min(1, Number(level) || 0));
        leds.forEach((m, idx) => {
          const wave = 0.55 + 0.45 * Math.sin(t * 4.4 + idx * 1.35);
          m.color.setHex(hex);
          m.emissive.setHex(hex);
          m.emissiveIntensity = 0.25 + clamped * (0.55 + 0.4 * wave);
        });
        baseRingMat.color.setHex(hex);
        baseRingMat.emissive.setHex(hex);
        baseRingMat.emissiveIntensity = 0.3 + clamped * 0.65;
        meterBarMat.color.setHex(hex);
        meterBarMat.emissive.setHex(hex);
        meterBarMat.emissiveIntensity = 0.45 + clamped * 0.55;
        meterBar.scale.y = Math.max(0.08, meterH * (0.12 + clamped * 0.85));
        haloMat.color.setHex(hex);
        const pulse = t * 0.9 % 1;
        floorHalo.scale.setScalar(1 + (clamped > 0.5 ? pulse * 0.26 : 0));
        haloMat.opacity = clamped > 0.5 ? (1 - pulse) * 0.42 * clamped : 0.12;
        if (plaque && sublabel !== void 0 && opts.label) {
          plaque.setText(opts.label, sublabel, accent ?? opts.accent);
        }
      }
    };
  }
  function computePod3D(opts = {}) {
    const shape = opts.shape ?? "studio";
    const w = Math.max(0.8, num2(opts.w, shape === "router" ? 1.58 : 1.28));
    const h = Math.max(0.46, num2(opts.h, shape === "router" ? 0.58 : shape === "cylinder" ? 1.35 : 0.98));
    const d = Math.max(0.8, num2(opts.d, shape === "router" ? 1.08 : 1.2));
    const initHex = resolveComputingAccentHex(opts.accent ?? "cobalt");
    const group = new Group();
    group.name = opts.label ? String(opts.label) : `computePod3D_${shape}`;
    if (opts.label) group.userData.partLabel = String(opts.label);
    const darkMat = createHardwareMat("anodizedDark");
    const midMat = createHardwareMat("anodizedMid");
    const silverMat = createHardwareMat("brushedSilver");
    const copperMat = createHardwareMat("copperGold");
    const glassMat = createHardwareMat("smokedGlass");
    const ringMat = createLuminousMat(initHex, 0.72);
    const coreGlow = createGlowSprite(initHex, Math.min(w, d) * 0.92, 0.52);
    const rotorGroup = new Group();
    const rotorSecondary = new Group();
    const segMats = [];
    const rfArcs = [];
    let floorHalo = null;
    let floorHaloMat = null;
    let topY = h;
    if (shape === "cylinder") {
      const r = Math.min(w, d) * 0.5;
      const plinth = configureMesh2(new Mesh(new CylinderGeometry(r * 1.08, r * 1.15, 0.14, 36), darkMat), 24, 9741240, 0.25);
      plinth.position.y = 0.07;
      group.add(plinth);
      const baseCollar = new Mesh(new TorusGeometry(r * 1.09, 0.025, 10, 36), copperMat);
      baseCollar.rotation.x = Math.PI / 2;
      baseCollar.position.y = 0.14;
      group.add(baseCollar);
      for (let i = 0; i < 4; i++) {
        const fin = configureMesh2(
          new Mesh(new CylinderGeometry(r * (0.98 - i * 0.015), r * (0.98 - i * 0.015), 0.085, 36), i % 2 === 0 ? midMat : silverMat),
          28,
          13358561,
          0.22
        );
        fin.position.y = 0.21 + i * 0.135;
        group.add(fin);
      }
      const chamberBaseY = 0.7;
      const chamberH = Math.max(0.46, h - 0.76);
      const chamberY = chamberBaseY + chamberH * 0.5;
      const glass = new Mesh(new CylinderGeometry(r * 0.88, r * 0.88, chamberH, 36), glassMat);
      glass.position.y = chamberY;
      group.add(glass);
      for (let s = 0; s < 3; s++) {
        const a = s * Math.PI * 2 / 3 + Math.PI / 6;
        const post = new Mesh(new CylinderGeometry(0.028, 0.028, chamberH + 0.04, 10), silverMat);
        post.position.set(Math.cos(a) * r * 0.91, chamberY, Math.sin(a) * r * 0.91);
        group.add(post);
      }
      rotorGroup.position.y = chamberY;
      const core = new Mesh(new IcosahedronGeometry(r * 0.34, 0), ringMat);
      rotorGroup.add(core);
      coreGlow.position.set(0, 0, 0);
      rotorGroup.add(coreGlow);
      const orbitRingA = new Mesh(new TorusGeometry(r * 0.62, 0.032, 12, 36), ringMat);
      orbitRingA.rotation.x = Math.PI / 2;
      rotorGroup.add(orbitRingA);
      rotorSecondary.position.y = chamberY;
      const orbitRingB = new Mesh(new TorusGeometry(r * 0.52, 0.024, 10, 32), copperMat);
      orbitRingB.rotation.z = Math.PI / 3;
      rotorSecondary.add(orbitRingB);
      for (let m = 0; m < 6; m++) {
        const ang = m * Math.PI * 2 / 6;
        const mote = new Mesh(new SphereGeometry(0.036, 10, 10), ringMat);
        mote.position.set(Math.cos(ang) * r * 0.64, Math.sin(ang * 2) * 0.14, Math.sin(ang) * r * 0.64);
        rotorSecondary.add(mote);
      }
      group.add(rotorGroup);
      group.add(rotorSecondary);
      const cap = configureMesh2(new Mesh(new CylinderGeometry(r * 0.96, r * 0.98, 0.1, 36), silverMat), 26, 9741240, 0.2);
      topY = chamberBaseY + chamberH + 0.1;
      cap.position.y = topY - 0.05;
      group.add(cap);
      floorHaloMat = preservePbrMat(
        new MeshBasicMaterial({ color: initHex, transparent: true, opacity: 0.32, side: DoubleSide, depthWrite: false })
      );
      floorHalo = new Mesh(new RingGeometry(r * 1.22, r * 1.34, 40), floorHaloMat);
      floorHalo.rotation.x = -Math.PI / 2;
      floorHalo.position.y = 0.012;
      group.add(floorHalo);
    } else if (shape === "router") {
      const foot = configureMesh2(new Mesh(new BoxGeometry(w * 0.98, 0.08, d * 0.94), darkMat));
      foot.position.y = 0.04;
      group.add(foot);
      const chassis = configureMesh2(new Mesh(new BoxGeometry(w, h - 0.12, d), midMat), 22, 13358561, 0.25);
      chassis.position.y = 0.08 + (h - 0.12) * 0.5;
      group.add(chassis);
      const topLid = new Mesh(new BoxGeometry(w * 1.01, 0.045, d * 1.01), silverMat);
      topLid.position.y = h - 0.022;
      group.add(topLid);
      for (const ax of [-0.4, 0, 0.4]) {
        const ant = new Mesh(new CylinderGeometry(0.032, 0.046, 0.92, 14), darkMat);
        ant.position.set(ax * w, h + 0.38, -d * 0.34);
        ant.rotation.z = -ax * 0.22;
        group.add(ant);
        const collar = new Mesh(new CylinderGeometry(0.055, 0.055, 0.06, 14), copperMat);
        collar.position.set(ax * w * 0.94, h + 0.03, -d * 0.34);
        group.add(collar);
        const tip = new Mesh(new SphereGeometry(0.056, 12, 12), ringMat);
        tip.position.set(ax * w + ax * 0.1, h + 0.84, -d * 0.34);
        group.add(tip);
      }
      for (let k = 0; k < 2; k++) {
        const arcMat = preservePbrMat(
          new MeshBasicMaterial({ color: initHex, transparent: true, opacity: 0.45, side: DoubleSide, depthWrite: false })
        );
        const arc = new Mesh(new TorusGeometry(0.28 + k * 0.18, 0.016, 8, 24, Math.PI * 0.72), arcMat);
        arc.position.set(0, h + 0.84, -d * 0.34);
        arc.rotation.z = Math.PI * 0.14;
        group.add(arc);
        rfArcs.push(arc);
      }
      for (let p = 0; p < 8; p++) {
        const lm = createLuminousMat(initHex, 0.65);
        segMats.push(lm);
        const led = new Mesh(new BoxGeometry(w * 0.065, 0.055, 0.03), lm);
        led.position.set(-w * 0.35 + p * (w * 0.1), 0.08 + (h - 0.12) * 0.48, d * 0.5 + 0.012);
        group.add(led);
      }
      rotorGroup.position.y = h * 0.5;
      group.add(rotorGroup);
    } else {
      const footH = 0.1;
      const foot = configureMesh2(new Mesh(new BoxGeometry(w * 0.96, footH, d * 0.96), darkMat));
      foot.position.y = footH * 0.5;
      group.add(foot);
      const lowerH = (h - footH) * 0.46;
      const lowerBody = configureMesh2(new Mesh(new BoxGeometry(w, lowerH, d), darkMat), 22, 9741240, 0.25);
      lowerBody.position.y = footH + lowerH * 0.5;
      group.add(lowerBody);
      const beltY = footH + lowerH + 0.025;
      const belt = new Mesh(new BoxGeometry(w * 1.03, 0.048, d * 1.03), ringMat);
      belt.position.y = beltY;
      group.add(belt);
      const chamberH = Math.max(0.28, (h - footH) * 0.44);
      const chamberY = beltY + 0.024 + chamberH * 0.5;
      const glassBox = new Mesh(new BoxGeometry(w * 0.92, chamberH, d * 0.92), glassMat);
      glassBox.position.y = chamberY;
      group.add(glassBox);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const strut2 = new Mesh(new BoxGeometry(0.062, chamberH + 0.03, 0.062), silverMat);
          strut2.position.set(sx * (w * 0.45), chamberY, sz * (d * 0.45));
          group.add(strut2);
        }
      }
      for (const side of [-1, 1]) {
        for (let f = 0; f < 4; f++) {
          const fin = new Mesh(new BoxGeometry(0.055, lowerH * 0.72, 0.05), silverMat);
          fin.position.set(side * (w * 0.5 + 0.022), footH + lowerH * 0.5, -d * 0.3 + f * (d * 0.2));
          group.add(fin);
        }
      }
      rotorGroup.position.y = chamberY;
      const coreScale = Math.min(w, d) * 0.21;
      const innerCore = new Mesh(new IcosahedronGeometry(coreScale, 0), ringMat);
      rotorGroup.add(innerCore);
      const innerOrbit = new Mesh(new TorusGeometry(coreScale * 1.65, 0.024, 10, 28), copperMat);
      innerOrbit.rotation.x = Math.PI / 2.2;
      rotorGroup.add(innerOrbit);
      coreGlow.scale.set(coreScale * 3.6, coreScale * 3.6, 1);
      rotorGroup.add(coreGlow);
      group.add(rotorGroup);
      const segCount = 5;
      const segW = w * 0.68 / segCount;
      for (let s = 0; s < segCount; s++) {
        const sm = createLuminousMat(initHex, 0.22);
        segMats.push(sm);
        const seg = new Mesh(new BoxGeometry(segW * 0.76, lowerH * 0.34, 0.03), sm);
        seg.position.set(
          -w * 0.34 + segW * 0.5 + s * segW,
          footH + lowerH * 0.52,
          d * 0.5 + 0.012
        );
        group.add(seg);
      }
      const roofH = 0.068;
      topY = beltY + 0.024 + chamberH + roofH;
      const roof = configureMesh2(new Mesh(new BoxGeometry(w * 1.02, roofH, d * 1.02), silverMat), 24, 9741240, 0.22);
      roof.position.y = topY - roofH * 0.5;
      group.add(roof);
      floorHaloMat = preservePbrMat(
        new MeshBasicMaterial({ color: initHex, transparent: true, opacity: 0.2, side: DoubleSide, depthWrite: false })
      );
      floorHalo = new Mesh(new RingGeometry(Math.max(w, d) * 0.56, Math.max(w, d) * 0.64, 32), floorHaloMat);
      floorHalo.rotation.x = -Math.PI / 2;
      floorHalo.position.y = 0.01;
      group.add(floorHalo);
    }
    let plaque = null;
    if (opts.label) {
      plaque = labelPlate3D({
        text: opts.label,
        sub: opts.sublabel,
        width: shape === "cylinder" ? Math.min(w, d) * 0.88 : w * 0.88,
        height: shape === "cylinder" ? Math.min(w, d) * 0.58 : d * 0.62,
        accent: opts.accent ?? "cobalt",
        facing: "top"
      });
      plaque.group.position.set(0, topY + 4e-3, 0);
      group.add(plaque.group);
    }
    return {
      group,
      rotorGroup,
      plaque,
      ports: {
        left: [-w * 0.5 - 0.06, h * 0.44, 0],
        right: [w * 0.5 + 0.06, h * 0.44, 0],
        front: [0, h * 0.44, d * 0.5 + 0.06],
        back: [0, h * 0.44, -d * 0.5 - 0.06],
        top: [0, topY, 0]
      },
      setActivity(level, t = 0, accent, sublabel) {
        const hex = accent ? resolveComputingAccentHex(accent) : initHex;
        const clamped = Math.max(0.08, Math.min(1, Number(level) || 0));
        ringMat.color.setHex(hex);
        ringMat.emissive.setHex(hex);
        ringMat.emissiveIntensity = 0.25 + clamped * (0.68 + 0.22 * Math.sin(t * 5.2));
        if (coreGlow.material instanceof SpriteMaterial) {
          coreGlow.material.color.setHex(hex);
          coreGlow.material.opacity = 0.2 + clamped * 0.58;
        }
        rotorGroup.rotation.y = t * (0.8 + clamped * 2.6);
        rotorSecondary.rotation.y = -t * (0.6 + clamped * 1.9);
        rotorSecondary.rotation.x = Math.sin(t * 1.4) * 0.22;
        if (segMats.length > 0) {
          const activeCount = Math.round(clamped * segMats.length);
          segMats.forEach((m, idx) => {
            const lit = shape === "router" ? Math.sin(t * 6.5 + idx * 1.4) > 1 - clamped * 1.7 : idx < Math.max(1, activeCount);
            m.color.setHex(lit ? hex : 3359061);
            m.emissive.setHex(lit ? hex : 988970);
            m.emissiveIntensity = lit ? 0.85 : 0.05;
          });
        }
        rfArcs.forEach((arc, k) => {
          const wave = (t * 1.1 + k * 0.5) % 1;
          arc.scale.setScalar(0.85 + wave * 0.55);
          if (arc.material instanceof MeshBasicMaterial) {
            arc.material.color.setHex(hex);
            arc.material.opacity = clamped > 0.35 ? (1 - wave) * 0.58 * clamped : 0.1;
          }
        });
        if (floorHalo && floorHaloMat) {
          floorHaloMat.color.setHex(hex);
          const pulse = t * 0.85 % 1;
          floorHalo.scale.setScalar(1 + (clamped > 0.45 ? pulse * 0.3 : 0));
          floorHaloMat.opacity = clamped > 0.45 ? (1 - pulse) * 0.46 * clamped : 0.1;
        }
        if (plaque && sublabel !== void 0 && opts.label) {
          plaque.setText(opts.label, sublabel, accent ?? opts.accent);
        }
      }
    };
  }
  function keyStrip3D(opts) {
    const keys = Array.isArray(opts.keys) && opts.keys.length > 0 ? opts.keys : [{ id: "k0", label: "A" }];
    const keyW = Math.max(0.46, num2(opts.keyW, 0.74));
    const keyD = Math.max(0.46, num2(opts.keyD, 0.7));
    const gap = Math.max(0.08, num2(opts.gap, 0.15));
    const group = new Group();
    group.name = opts.eyebrow ? String(opts.eyebrow) : "keyStrip3D";
    const totalW = keys.length * keyW + (keys.length - 1) * gap;
    const padX = 0.26;
    const padZ = 0.24;
    const trayH = 0.2;
    const darkMat = createHardwareMat("anodizedDark");
    const silverMat = createHardwareMat("brushedSilver");
    const copperMat = createHardwareMat("copperGold");
    const pcbMat = createHardwareMat("pcbDark");
    const midMat = createHardwareMat("anodizedMid");
    const tray = configureMesh2(new Mesh(new BoxGeometry(totalW + padX * 2, trayH, keyD + padZ * 2), darkMat), 22, 9741240, 0.25);
    tray.position.y = trayH * 0.5;
    group.add(tray);
    for (const side of [-1, 1]) {
      const rail = new Mesh(new BoxGeometry(totalW + padX * 2.04, 0.048, 0.058), silverMat);
      rail.position.set(0, trayH - 0.015, side * (keyD * 0.5 + padZ - 0.02));
      group.add(rail);
    }
    const pcb = new Mesh(new BoxGeometry(totalW + 0.12, 0.025, keyD + 0.1), pcbMat);
    pcb.position.y = trayH + 4e-3;
    group.add(pcb);
    const keyHandles = /* @__PURE__ */ new Map();
    keys.forEach((k, idx) => {
      const x = -totalW * 0.5 + idx * (keyW + gap) + keyW * 0.5;
      const well = new Mesh(new BoxGeometry(keyW * 0.98, 0.045, keyD * 0.98), copperMat);
      well.position.set(x, trayH + 0.014, 0);
      group.add(well);
      const ferrule = new Mesh(new CylinderGeometry(0.048, 0.055, 0.09, 14), copperMat);
      ferrule.rotation.x = Math.PI / 2;
      ferrule.position.set(x, trayH * 0.52, keyD * 0.5 + padZ + 0.02);
      group.add(ferrule);
      const capGroup = new Group();
      capGroup.position.set(x, trayH + 0.12, 0);
      const cap = configureMesh2(new Mesh(new BoxGeometry(keyW * 0.88, 0.17, keyD * 0.88), midMat), 24, 13950441, 0.25);
      capGroup.add(cap);
      const accHex = resolveComputingAccentHex(k.accent ?? "cobalt");
      const ledMat = createLuminousMat(accHex, 0.35);
      const ledRim = new Mesh(new BoxGeometry(keyW * 0.94, 0.052, keyD * 0.94), ledMat);
      ledRim.position.y = -0.066;
      capGroup.add(ledRim);
      const glow = createGlowSprite(accHex, keyW * 1.25, 0.16);
      glow.position.y = 0.04;
      capGroup.add(glow);
      const plaque = labelPlate3D({
        text: k.label,
        sub: k.sub,
        width: keyW * 0.82,
        height: keyD * 0.78,
        accent: k.accent ?? "cobalt",
        facing: "top"
      });
      plaque.group.position.y = 0.088;
      capGroup.add(plaque.group);
      group.add(capGroup);
      keyHandles.set(k.id, { capGroup, ledMat, glow, baseX: x, plaque });
    });
    return {
      group,
      width: totalW + padX * 2,
      getKeyAnchor(id) {
        const h = keyHandles.get(id);
        if (!h) return [0, trayH + 0.18, keyD * 0.5];
        return [h.baseX, trayH + 0.12, keyD * 0.5 + padZ * 0.6];
      },
      setActive(activeIds, accentOverrides) {
        const set = new Set(activeIds);
        for (const [id, h] of keyHandles.entries()) {
          const isAct = set.has(id);
          h.capGroup.position.y = trayH + (isAct ? 0.068 : 0.125);
          const ov = accentOverrides?.[id];
          if (ov) {
            const hex = resolveComputingAccentHex(ov);
            h.ledMat.color.setHex(hex);
            h.ledMat.emissive.setHex(hex);
            if (h.glow.material instanceof SpriteMaterial) h.glow.material.color.setHex(hex);
          }
          h.ledMat.emissiveIntensity = isAct ? 0.95 : 0.18;
          if (h.glow.material instanceof SpriteMaterial) {
            h.glow.material.opacity = isAct ? 0.45 : 0.06;
          }
        }
      }
    };
  }
  function memoryRail3D(opts = {}) {
    const maxSlots = Math.max(2, Math.min(6, Math.round(num2(opts.slots, 4))));
    const slotW = Math.max(0.64, num2(opts.slotW, 0.92));
    const slotD = Math.max(0.64, num2(opts.slotD, 0.9));
    const gap = Math.max(0.14, num2(opts.gap, 0.22));
    const group = new Group();
    group.name = "memoryRail3D";
    const darkMat = createHardwareMat("anodizedDark");
    const midMat = createHardwareMat("anodizedMid");
    const silverMat = createHardwareMat("brushedSilver");
    const copperMat = createHardwareMat("copperGold");
    const pcbMat = createHardwareMat("pcbDark");
    const totalW = maxSlots * slotW + (maxSlots - 1) * gap;
    const padX = 0.28;
    const padZ = 0.28;
    const trayH = 0.24;
    const bed = configureMesh2(new Mesh(new BoxGeometry(totalW + padX * 2, trayH, slotD + padZ * 2), darkMat), 22, 9741240, 0.25);
    bed.position.y = trayH * 0.5;
    group.add(bed);
    for (const side of [-1, 1]) {
      const lip = configureMesh2(
        new Mesh(new BoxGeometry(totalW + padX * 1.94, 0.13, 0.088), silverMat),
        26,
        9741240,
        0.22
      );
      lip.position.set(0, trayH + 0.065, side * (slotD * 0.5 + padZ * 0.66));
      group.add(lip);
    }
    const stopWall = configureMesh2(new Mesh(new BoxGeometry(0.12, 0.19, slotD + padZ * 1.45), copperMat), 24, 16639626, 0.25);
    stopWall.position.set(-totalW * 0.5 - padX * 0.72, trayH + 0.095, 0);
    group.add(stopWall);
    const frontTag = labelPlate3D({
      text: "MRU  \u25C0 \u2500\u2500\u2500\u2500\u2500\u2500\u2500 \u25B6  LRU",
      width: Math.min(totalW * 0.66, 2.8),
      height: 0.17,
      accent: "cobalt",
      facing: "front"
    });
    frontTag.group.position.set(0, trayH * 0.5, slotD * 0.5 + padZ + 2e-3);
    group.add(frontTag.group);
    const slotX = (i) => -totalW * 0.5 + i * (slotW + gap) + slotW * 0.5;
    const slotCavities = [];
    for (let i = 0; i < maxSlots; i++) {
      const cav = new Mesh(new BoxGeometry(slotW * 0.94, 0.04, slotD * 0.94), pcbMat);
      cav.position.set(slotX(i), trayH + 0.014, 0);
      group.add(cav);
      const pin = new Mesh(new CylinderGeometry(0.08, 0.08, 0.02, 16), copperMat);
      pin.position.set(slotX(i), trayH + 0.036, 0);
      group.add(pin);
      slotCavities.push(cav);
    }
    const makeCartridge = () => {
      const cg = new Group();
      const blockH = 0.38;
      const block = configureMesh2(new Mesh(new BoxGeometry(slotW * 0.86, blockH, slotD * 0.84), midMat), 22, 13358561, 0.24);
      block.position.y = blockH * 0.5;
      cg.add(block);
      const topRim = new Mesh(new BoxGeometry(slotW * 0.9, 0.045, slotD * 0.88), silverMat);
      topRim.position.y = blockH - 0.022;
      cg.add(topRim);
      const collarMat = createLuminousMat(COMPUTING_ACCENTS.cobalt, 0.55);
      const collar = new Mesh(new BoxGeometry(slotW * 0.91, 0.085, slotD * 0.89), collarMat);
      collar.position.y = 0.095;
      cg.add(collar);
      const glow = createGlowSprite(COMPUTING_ACCENTS.cobalt, slotW * 1.4, 0.22);
      glow.position.y = blockH * 0.55;
      cg.add(glow);
      const plaque = labelPlate3D({
        text: "",
        sub: "",
        width: slotW * 0.8,
        height: slotD * 0.74,
        accent: "cobalt",
        facing: "top"
      });
      plaque.group.position.y = blockH + 4e-3;
      cg.add(plaque.group);
      cg.visible = false;
      group.add(cg);
      return { group: cg, collarMat, glow, plaque };
    };
    const slotRigs = Array.from({ length: maxSlots }, makeCartridge);
    const evictRig = makeCartridge();
    return {
      group,
      width: totalW + padX * 2,
      getSlotAnchor(index) {
        const clamped = Math.max(0, Math.min(maxSlots - 1, Math.round(index)));
        return [slotX(clamped), trayH + 0.4, 0];
      },
      setState(state) {
        const activeIdxSet = Array.isArray(state.activeSlots) ? new Set(state.activeSlots.map((n) => Math.round(Number(n)))) : null;
        const visSlots = Array.isArray(state.activeSlots) ? maxSlots : Math.max(2, Math.min(maxSlots, Math.round(num2(state.activeSlots, maxSlots))));
        slotCavities.forEach((c, idx) => {
          c.visible = idx < visSlots;
        });
        const rawEntries = Array.isArray(state.entries) ? state.entries.slice(0, visSlots) : [];
        const hop = Math.max(0, Math.min(1, num2(state.hopProgress, 0)));
        const drop = Math.max(0, Math.min(1, num2(state.evictedDrop, 0.75)));
        const paletteCycle = ["cobalt", "teal", "gold", "orange", "ember"];
        const normalizeEntry = (raw, idx, totalLen, fallbackSub) => {
          if (raw === null || raw === void 0) return null;
          if (typeof raw === "string" || typeof raw === "number") {
            const keyStr = String(raw).trim();
            if (!keyStr) return null;
            const autoSub = fallbackSub ?? (idx === 0 ? "MRU" : idx === totalLen - 1 && totalLen > 1 ? "LRU" : `#${idx + 1}`);
            const isAct = activeIdxSet ? activeIdxSet.has(idx) : idx === 0;
            return {
              key: keyStr,
              sub: autoSub,
              accent: paletteCycle[idx % paletteCycle.length],
              state: isAct ? hop > 0.05 && idx === 0 ? "promoted" : "active" : "idle"
            };
          }
          if (typeof raw === "object") {
            const rec = raw;
            const keyStr = typeof rec.key === "string" ? rec.key : typeof rec.label === "string" ? rec.label : typeof rec.id === "string" ? rec.id : "";
            const subStr = typeof rec.sub === "string" ? rec.sub : typeof rec.sublabel === "string" ? rec.sublabel : typeof rec.value === "string" ? rec.value : fallbackSub;
            const st = rec.state === "promoted" || rec.state === "active" || rec.state === "evicting" || rec.state === "idle" ? rec.state : activeIdxSet?.has(idx) ? "active" : "idle";
            return {
              key: keyStr,
              sub: subStr,
              accent: typeof rec.accent === "string" ? rec.accent : void 0,
              state: st
            };
          }
          return null;
        };
        slotRigs.forEach((rig, idx) => {
          const entry = normalizeEntry(rawEntries[idx], idx, rawEntries.length);
          if (!entry) {
            rig.group.visible = false;
            return;
          }
          rig.group.visible = true;
          const acc = entry.accent ?? (entry.state === "promoted" ? "orange" : entry.state === "active" ? "cobalt" : "teal");
          const hex = resolveComputingAccentHex(acc);
          rig.collarMat.color.setHex(hex);
          rig.collarMat.emissive.setHex(hex);
          rig.collarMat.emissiveIntensity = entry.state === "promoted" ? 0.95 : entry.state === "active" ? 0.65 : 0.28;
          if (rig.glow.material instanceof SpriteMaterial) {
            rig.glow.material.color.setHex(hex);
            rig.glow.material.opacity = entry.state === "promoted" ? 0.56 : entry.state === "active" ? 0.34 : 0.08;
          }
          rig.plaque.setText(entry.key, entry.sub, acc);
          const liftY = entry.state === "promoted" ? Math.sin(hop * Math.PI) * 0.68 + 0.08 : entry.state === "active" ? 0.07 : 0;
          const tiltZ = entry.state === "promoted" ? Math.sin(hop * Math.PI) * 0.16 : 0;
          rig.group.position.set(slotX(idx), trayH + 0.02 + liftY, 0);
          rig.group.rotation.set(0, 0, tiltZ);
        });
        const evictedNorm = normalizeEntry(state.evicted, visSlots, visSlots + 1, "EVICT \u2198");
        if (evictedNorm) {
          evictRig.group.visible = true;
          const acc = evictedNorm.accent ?? "ember";
          const hex = resolveComputingAccentHex(acc);
          evictRig.collarMat.color.setHex(hex);
          evictRig.collarMat.emissive.setHex(hex);
          evictRig.collarMat.emissiveIntensity = 0.9;
          if (evictRig.glow.material instanceof SpriteMaterial) {
            evictRig.glow.material.color.setHex(hex);
            evictRig.glow.material.opacity = 0.52;
          }
          evictRig.plaque.setText(evictedNorm.key, evictedNorm.sub ?? "EVICT \u2198", acc);
          const edgeX = slotX(visSlots - 1) + slotW * 0.85 + drop * 0.44;
          evictRig.group.position.set(edgeX, trayH - 0.12 - drop * 0.36, 0.14);
          evictRig.group.rotation.set(0.14 * drop, 0, -0.36 * drop);
        } else {
          evictRig.group.visible = false;
        }
      }
    };
  }
  function vectorPlinth3D(opts) {
    const barCount = Math.max(1, Math.min(4, Math.round(num2(opts.barCount, 3))));
    const maxBarH = Math.max(0.55, num2(opts.maxBarHeight, 1.65));
    const w = Math.max(0.7, num2(opts.w, 0.98));
    const d = Math.max(0.7, num2(opts.d, 0.94));
    const initHex = resolveComputingAccentHex(opts.accent ?? "cobalt");
    const group = new Group();
    group.name = opts.label ? String(opts.label) : "vectorPlinth3D";
    if (opts.label) group.userData.partLabel = String(opts.label);
    const plinthH = 0.28;
    const darkMat = createHardwareMat("anodizedDark");
    const midMat = createHardwareMat("anodizedMid");
    const silverMat = createHardwareMat("brushedSilver");
    const copperMat = createHardwareMat("copperGold");
    const sleeveMat = createHardwareMat("smokedGlass");
    const foot = configureMesh2(new Mesh(new BoxGeometry(w * 1.06, 0.085, d * 1.06), darkMat));
    foot.position.y = 0.042;
    group.add(foot);
    const plinth = configureMesh2(new Mesh(new BoxGeometry(w, plinthH - 0.085, d), midMat), 22, 13358561, 0.26);
    plinth.position.y = 0.085 + (plinthH - 0.085) * 0.5;
    group.add(plinth);
    const topLip = new Mesh(new BoxGeometry(w * 1.02, 0.032, d * 1.02), silverMat);
    topLip.position.y = plinthH - 0.016;
    group.add(topLip);
    const rimMat = createLuminousMat(initHex, 0.4);
    const rimBand = new Mesh(new BoxGeometry(w * 1.07, 0.024, d * 1.07), rimMat);
    rimBand.position.y = 0.088;
    group.add(rimBand);
    const plaque = labelPlate3D({
      text: opts.label,
      sub: opts.sublabel,
      width: w * 0.88,
      height: d * 0.46,
      accent: opts.accent ?? "cobalt",
      facing: "top"
    });
    plaque.group.position.set(0, plinthH + 4e-3, d * 0.23);
    group.add(plaque.group);
    const barW = Math.min(0.24, w * 0.72 / barCount);
    const barGap = barCount > 1 ? (w * 0.76 - barCount * barW) / (barCount - 1) : 0;
    const barPalette = [
      COMPUTING_ACCENTS.cobalt,
      COMPUTING_ACCENTS.orange,
      COMPUTING_ACCENTS.teal,
      COMPUTING_ACCENTS.gold
    ];
    const bars = [];
    for (let i = 0; i < barCount; i++) {
      const bx = barCount === 1 ? 0 : -(w * 0.76) * 0.5 + barW * 0.5 + i * (barW + barGap);
      const bz = -d * 0.22;
      const sock = new Mesh(new BoxGeometry(barW * 1.24, 0.04, barW * 1.24), copperMat);
      sock.position.set(bx, plinthH + 0.02, bz);
      group.add(sock);
      const sleeve = new Mesh(new BoxGeometry(barW * 1.16, maxBarH, barW * 1.16), sleeveMat);
      sleeve.position.set(bx, plinthH + maxBarH * 0.5, bz);
      group.add(sleeve);
      const tickLineMat = preservePbrMat(
        new LineBasicMaterial({ color: 6583435, transparent: true, opacity: 0.34 })
      );
      for (const frac of [0.25, 0.5, 0.75, 1]) {
        const half = barW * 0.6;
        const ty = plinthH + maxBarH * frac;
        const pts = [
          new Vector3(bx - half, ty, bz - half),
          new Vector3(bx + half, ty, bz - half),
          new Vector3(bx + half, ty, bz + half),
          new Vector3(bx - half, ty, bz + half)
        ];
        const tickGeo = new BufferGeometry().setFromPoints(pts);
        group.add(new LineLoop(tickGeo, tickLineMat));
      }
      const bHex = barCount === 1 ? initHex : barPalette[i % barPalette.length];
      const bMat = createLuminousMat(bHex, 0.22);
      const bGeo = new BoxGeometry(barW * 0.94, 1, barW * 0.94);
      bGeo.translate(0, 0.5, 0);
      const bMesh = configureMesh2(new Mesh(bGeo, bMat), 26, 988970, 0.18);
      bMesh.position.set(bx, plinthH + 0.02, bz);
      bMesh.scale.y = 0.25;
      group.add(bMesh);
      const crown = createGlowSprite(bHex, barW * 2.8, 0.2);
      crown.position.set(bx, plinthH + 0.28, bz);
      group.add(crown);
      bars.push({ mesh: bMesh, mat: bMat, crown, bx, bz });
    }
    return {
      group,
      plaque,
      topAnchor: [0, plinthH + maxBarH * 0.76, -d * 0.22],
      portAnchor: [0, plinthH + 0.12, d * 0.5],
      setValues(values, optsUpdate) {
        const hl = Boolean(optsUpdate?.highlight);
        const ovHex = optsUpdate?.accent ? resolveComputingAccentHex(optsUpdate.accent) : null;
        if (ovHex !== null) {
          rimMat.color.setHex(ovHex);
          rimMat.emissive.setHex(ovHex);
        }
        rimMat.emissiveIntensity = hl ? 0.95 : 0.28;
        bars.forEach((b, idx) => {
          const v = Math.max(0.08, Math.min(1, Number(values[idx] ?? values[0] ?? 0.12)));
          const barH = v * maxBarH;
          b.mesh.scale.y = barH;
          if (ovHex !== null && barCount === 1) {
            b.mat.color.setHex(ovHex);
            b.mat.emissive.setHex(ovHex);
            if (b.crown.material instanceof SpriteMaterial) b.crown.material.color.setHex(ovHex);
          }
          b.mat.emissiveIntensity = hl ? 0.36 : 0.14;
          b.crown.position.set(b.bx, plinthH + 0.04 + barH, b.bz);
          if (b.crown.material instanceof SpriteMaterial) {
            b.crown.material.opacity = hl ? Math.min(0.62, 0.25 + v * 0.45) : v * 0.15;
          }
        });
        if (optsUpdate?.sublabel !== void 0) {
          plaque.setText(opts.label, optsUpdate.sublabel, optsUpdate.accent ?? opts.accent);
        }
      }
    };
  }
  function fiberCable3D(opts) {
    const from = new Vector3(...opts.from ?? [0, 0, 0]);
    const to = new Vector3(...opts.to ?? [2, 0, 0]);
    if (from.distanceTo(to) < 0.16) {
      to.x += 0.24;
      to.z += 0.14;
    }
    const mid = from.clone().lerp(to, 0.5);
    mid.y += num2(opts.arcY, 0.68);
    mid.z += num2(opts.arcZ, 0);
    const curve = new QuadraticBezierCurve3(from, mid, to);
    const radius = Math.max(0.02, num2(opts.radius, 0.04));
    const initHex = resolveComputingAccentHex(opts.accent ?? "cobalt");
    const group = new Group();
    group.name = "fiberCable3D";
    const tubeGeo = new TubeGeometry(curve, 36, radius, 12, false);
    const tubeMat = preservePbrMat(
      new MeshStandardMaterial({
        color: initHex,
        emissive: initHex,
        emissiveIntensity: 0.45,
        roughness: 0.25,
        metalness: 0.22,
        transparent: true,
        opacity: 0.86
      })
    );
    const tube = new Mesh(tubeGeo, tubeMat);
    group.add(tube);
    const copperMat = createHardwareMat("copperGold");
    for (const pt of [from, to]) {
      const plug = new Mesh(new SphereGeometry(radius * 2.15, 12, 12), copperMat);
      plug.position.copy(pt);
      group.add(plug);
    }
    const pCount = Math.max(1, Math.min(5, Math.round(num2(opts.packetCount, 3))));
    const trailLen = 3;
    const packetMat = createLuminousMat(initHex, 1);
    const tailMats = Array.from(
      { length: trailLen },
      (_, ti) => preservePbrMat(
        new MeshBasicMaterial({
          color: initHex,
          transparent: true,
          opacity: 0.65 - ti * 0.2,
          depthWrite: false
        })
      )
    );
    const packetRigs = [];
    for (let i = 0; i < pCount; i++) {
      const head = new Mesh(new SphereGeometry(radius * 2.55, 14, 14), packetMat);
      group.add(head);
      const glow = createGlowSprite(initHex, radius * 14, 0.72);
      group.add(glow);
      const tail = [];
      for (let ti = 0; ti < trailLen; ti++) {
        const bead = new Mesh(new SphereGeometry(radius * (1.85 - ti * 0.42), 10, 10), tailMats[ti]);
        group.add(bead);
        tail.push(bead);
      }
      packetRigs.push({ head, glow, tail });
    }
    const arrivalMat = preservePbrMat(
      new MeshBasicMaterial({
        color: initHex,
        transparent: true,
        opacity: 0,
        side: DoubleSide,
        depthWrite: false
      })
    );
    const arrivalRing = new Mesh(new RingGeometry(radius * 2.2, radius * 3.4, 24), arrivalMat);
    arrivalRing.position.copy(to);
    arrivalRing.rotation.x = -Math.PI / 2;
    group.add(arrivalRing);
    return {
      group,
      curve,
      setFlow(t, optsFlow = {}) {
        const active = optsFlow.active !== false;
        const speed = num2(optsFlow.speed, 1);
        const hex = optsFlow.accent ? resolveComputingAccentHex(optsFlow.accent) : initHex;
        const baseOp = optsFlow.opacity !== void 0 ? num2(optsFlow.opacity, 0.9) : active ? 0.92 : 0.26;
        const rev = Boolean(optsFlow.reverse);
        tubeMat.color.setHex(hex);
        tubeMat.emissive.setHex(hex);
        tubeMat.emissiveIntensity = active ? 0.65 : 0.14;
        tubeMat.opacity = Math.max(0.14, Math.min(1, baseOp));
        packetMat.color.setHex(hex);
        packetMat.emissive.setHex(hex);
        packetMat.emissiveIntensity = active ? 1.15 : 0.2;
        tailMats.forEach((tm, ti) => {
          tm.color.setHex(hex);
          tm.opacity = active ? 0.65 - ti * 0.2 : 0;
        });
        let nearestArrival = 1;
        packetRigs.forEach((pr, idx) => {
          pr.head.visible = active;
          pr.glow.visible = active;
          pr.tail.forEach((b) => {
            b.visible = active;
          });
          if (!active) return;
          const rawU = ((t * 0.38 * speed + idx / pCount) % 1 + 1) % 1;
          const u = rev ? 1 - rawU : rawU;
          const pt = curve.getPoint(u);
          pr.head.position.copy(pt);
          pr.glow.position.copy(pt);
          if (pr.glow.material instanceof SpriteMaterial) {
            pr.glow.material.color.setHex(hex);
            pr.glow.material.opacity = 0.72;
          }
          pr.tail.forEach((bead, ti) => {
            const step = (ti + 1) * 0.042;
            const tu = rev ? Math.min(1, u + step) : Math.max(0, u - step);
            bead.position.copy(curve.getPoint(tu));
          });
          nearestArrival = Math.min(nearestArrival, 1 - rawU);
        });
        arrivalMat.color.setHex(hex);
        if (active) {
          const burst = t * 0.38 * speed * pCount % 1;
          arrivalRing.position.copy(rev ? from : to);
          arrivalRing.scale.setScalar(0.8 + burst * 2.2);
          arrivalMat.opacity = (1 - burst) * 0.65;
        } else {
          arrivalMat.opacity = 0;
        }
      }
    };
  }
  function statusGauge3D(opts) {
    const w = Math.max(0.65, num2(opts.w, 0.96));
    const h = Math.max(1.1, num2(opts.h, 1.85));
    const d = Math.max(0.55, num2(opts.d, 0.74));
    const initHex = resolveComputingAccentHex(opts.accent ?? "orange");
    const group = new Group();
    group.name = opts.label ? String(opts.label) : "statusGauge3D";
    if (opts.label) group.userData.partLabel = String(opts.label);
    const darkMat = createHardwareMat("anodizedDark");
    const silverMat = createHardwareMat("brushedSilver");
    const copperMat = createHardwareMat("copperGold");
    const glassMat = createHardwareMat("smokedGlass");
    const baseH = 0.24;
    const base = configureMesh2(new Mesh(new BoxGeometry(w, baseH, d), darkMat));
    base.position.y = baseH * 0.5;
    group.add(base);
    const towerH = h - baseH - 0.14;
    const colW = w * 0.42;
    const sleeve = new Mesh(new BoxGeometry(colW * 1.24, towerH, colW * 1.24), glassMat);
    sleeve.position.set(0, baseH + towerH * 0.5, -d * 0.12);
    group.add(sleeve);
    for (const sx of [-1, 1]) {
      const rod = new Mesh(new CylinderGeometry(0.026, 0.026, towerH + 0.08, 12), silverMat);
      rod.position.set(sx * (colW * 0.78), baseH + towerH * 0.5, -d * 0.12);
      group.add(rod);
    }
    const gTickMat = preservePbrMat(
      new LineBasicMaterial({ color: 9741240, transparent: true, opacity: 0.45 })
    );
    for (const frac of [0.25, 0.5, 0.75, 1]) {
      const half = colW * 0.68;
      const ty = baseH + towerH * frac;
      const gz = -d * 0.12;
      const gPts = [
        new Vector3(-half, ty, gz - half),
        new Vector3(half, ty, gz - half),
        new Vector3(half, ty, gz + half),
        new Vector3(-half, ty, gz + half)
      ];
      group.add(new LineLoop(new BufferGeometry().setFromPoints(gPts), gTickMat));
    }
    const barMat = createLuminousMat(initHex, 0.8);
    const barGeo = new BoxGeometry(colW * 0.9, 1, colW * 0.9);
    barGeo.translate(0, 0.5, 0);
    const barMesh = new Mesh(barGeo, barMat);
    barMesh.position.set(0, baseH + 0.02, -d * 0.12);
    barMesh.scale.y = towerH * 0.5;
    group.add(barMesh);
    const crown = createGlowSprite(initHex, colW * 3.4, 0.58);
    crown.position.set(0, baseH + towerH * 0.52, -d * 0.12);
    group.add(crown);
    const plaque = labelPlate3D({
      text: opts.label,
      sub: opts.sublabel ?? "0%",
      width: w * 0.96,
      height: 0.42,
      accent: opts.accent ?? "orange",
      facing: "top"
    });
    plaque.group.position.set(0, baseH + 4e-3, d * 0.26);
    group.add(plaque.group);
    return {
      group,
      plaque,
      setValue(fraction, sublabel, accent) {
        const f = Math.max(0.05, Math.min(1, Number(fraction) || 0.05));
        const hex = accent ? resolveComputingAccentHex(accent) : initHex;
        barMat.color.setHex(hex);
        barMat.emissive.setHex(hex);
        barMat.emissiveIntensity = 0.22 + f * 0.26;
        barMesh.scale.y = f * towerH;
        crown.position.y = baseH + 0.04 + f * towerH;
        if (crown.material instanceof SpriteMaterial) {
          crown.material.color.setHex(hex);
          crown.material.opacity = 0.2 + f * 0.42;
        }
        if (sublabel !== void 0) {
          plaque.setText(opts.label, sublabel, accent ?? opts.accent);
        }
      }
    };
  }
  function shockwaveRing3D(opts = {}) {
    const r = Math.max(0.3, num2(opts.radius, 0.95));
    const thick = Math.max(0.03, num2(opts.thickness, 0.08));
    const initHex = resolveComputingAccentHex(opts.accent ?? "orange");
    const group = new Group();
    group.name = "shockwaveRing3D";
    const matA = preservePbrMat(
      new MeshBasicMaterial({ color: initHex, transparent: true, opacity: 0.55, side: DoubleSide, depthWrite: false })
    );
    const matB = preservePbrMat(
      new MeshBasicMaterial({ color: initHex, transparent: true, opacity: 0.35, side: DoubleSide, depthWrite: false })
    );
    const ringA = new Mesh(new RingGeometry(r, r + thick, 48), matA);
    ringA.rotation.x = -Math.PI / 2;
    group.add(ringA);
    const ringB = new Mesh(new RingGeometry(r * 0.72, r * 0.72 + thick * 0.7, 48), matB);
    ringB.rotation.x = -Math.PI / 2;
    group.add(ringB);
    return {
      group,
      setPulse(t, active = true, accent) {
        const hex = accent ? resolveComputingAccentHex(accent) : initHex;
        matA.color.setHex(hex);
        matB.color.setHex(hex);
        if (!active) {
          matA.opacity = 0;
          matB.opacity = 0;
          return;
        }
        const p1 = (t * 0.85 % 1 + 1) % 1;
        const p2 = ((t * 0.85 + 0.5) % 1 + 1) % 1;
        ringA.scale.setScalar(0.85 + p1 * 0.72);
        matA.opacity = (1 - p1) * 0.62;
        ringB.scale.setScalar(0.85 + p2 * 0.72);
        matB.opacity = (1 - p2) * 0.45;
      }
    };
  }

  // Users/nguyenletruong/.gemini/antigravity/brain/3de09570-ef25-4cd5-8e81-e093440a03f2/scratch/cad3d_entry.ts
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
  function resolveAccentCss(accent) {
    if (!accent) return "#E05A1E";
    const s = String(accent).trim().toLowerCase();
    const map = {
      orange: "#E05A1E",
      cobalt: "#2563EB",
      blue: "#2563EB",
      indigo: "#2563EB",
      purple: "#2563EB",
      slate: "#2563EB",
      ember: "#EF4444",
      red: "#EF4444",
      rose: "#EF4444",
      teal: "#0D9488",
      emerald: "#0D9488",
      green: "#0D9488",
      cyan: "#0D9488",
      gold: "#D69624",
      amber: "#D69624",
      yellow: "#D69624"
    };
    return map[s] || accent;
  }
  function createStage(containerOrSel, opts = {}) {
    const container = resolveContainer(containerOrSel);
    if (!container) return null;
    const isCanvasTarget = container.tagName.toLowerCase() === "canvas";
    const host = isCanvasTarget ? container.parentElement || document.body : container;
    const cs = window.getComputedStyle(host);
    if (!cs || cs.position === "static") host.style.position = "relative";
    host.style.overflow = "hidden";
    if (!host.clientWidth || host.clientWidth < 180) host.style.width = "100%";
    const curMinH = parseFloat(cs && cs.minHeight || "0") || 0;
    if (curMinH < 200 && host.clientHeight < 200) {
      host.style.minHeight = "300px";
    }
    const parent = host.parentElement;
    const singleCanvasBody = parent && parent.matches(".h5-stage > .h5-body") && Array.from(parent.children).every((el) => el === host || el.matches(".st-caption, .st-callouts"));
    if (singleCanvasBody) {
      host.setAttribute("data-threeviz-main", "");
      if (!document.getElementById("cad3dviz-portrait-stage")) {
        const style = document.createElement("style");
        style.id = "cad3dviz-portrait-stage";
        style.textContent = "@media(max-aspect-ratio:1/1){.h5-stage .h5-body>[data-threeviz-main]{min-height:min(54vh,108vw)!important}}";
        document.head.appendChild(style);
      }
    }
    let canvas;
    if (isCanvasTarget) {
      canvas = container;
      canvas.setAttribute("data-threeviz-el", "1");
    } else {
      Array.from(host.querySelectorAll('[data-threeviz-el="1"]')).forEach((el) => el.remove());
      canvas = document.createElement("canvas");
      canvas.setAttribute("data-threeviz-el", "1");
      canvas.setAttribute("data-cad3dviz", "1");
      canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;";
      host.appendChild(canvas);
    }
    const width = Math.max(240, host.clientWidth || 640);
    const height = Math.max(200, host.clientHeight || 360);
    canvas.width = width;
    canvas.height = height;
    let isDark = opts.theme === "dark" ? true : opts.theme === "light" ? false : detectDarkFromDom();
    const isCinemaShell = Boolean(
      typeof window !== "undefined" && window.__CINEMA_SHELL__
    );
    const baseFrustum = opts.frustumSize ?? 6.8;
    const rawStage = createStudioStage(canvas, {
      theme: isDark ? "dark" : "light",
      cameraMode: opts.cameraMode ?? "ortho",
      frustumSize: baseFrustum,
      fov: opts.fov ?? 26,
      gtao: false,
      // Clean 60fps & headless SwiftShader MP4 parity
      cameraPresets: opts.cameraPresets,
      initialCamera: opts.initialCamera ?? "hero",
      pixelRatioCap: opts.pixelRatioCap ?? 2
    });
    const studioRimCool = new DirectionalLight(8246268, isDark ? 1.05 : 0.52);
    studioRimCool.position.set(-7.2, 6.8, -8.5);
    rawStage.scene.add(studioRimCool);
    const studioRimWarm = new DirectionalLight(16771266, isDark ? 0.62 : 0.34);
    studioRimWarm.position.set(8.8, 4.4, -5.2);
    rawStage.scene.add(studioRimWarm);
    let currentBaseZoom = rawStage.camera.zoom || 1;
    const applyResponsiveZoom = () => {
      const w = Math.max(120, host.clientWidth || canvas.clientWidth || 640);
      const h = Math.max(120, host.clientHeight || canvas.clientHeight || 360);
      const asp = w / h;
      const portraitScale = asp < 1.2 ? Math.max(0.4, Math.min(1, asp / 1.75)) : 1;
      rawStage.camera.zoom = currentBaseZoom * portraitScale;
      rawStage.camera.updateProjectionMatrix();
    };
    applyResponsiveZoom();
    const hudBar = document.createElement("div");
    hudBar.setAttribute("data-threeviz-el", "1");
    hudBar.style.cssText = `position:absolute;top:0;left:0;right:0;padding:10px 14px;display:${isCinemaShell ? "none" : "flex"};align-items:flex-start;justify-content:space-between;gap:10px;pointer-events:none;z-index:4;`;
    host.appendChild(hudBar);
    const leftHud = document.createElement("div");
    leftHud.style.cssText = "display:flex;flex-direction:column;gap:2px;min-width:0;";
    const rightHud = document.createElement("div");
    rightHud.style.cssText = "display:flex;flex-wrap:wrap;justify-content:flex-end;gap:6px;flex-shrink:0;";
    hudBar.appendChild(leftHud);
    hudBar.appendChild(rightHud);
    const hasOuterTitle = Boolean(document.querySelector(".h5-title"));
    if (opts.title && !hasOuterTitle) {
      const tEl = document.createElement("div");
      tEl.style.cssText = `font-size:12px;font-weight:800;letter-spacing:0.02em;padding:3px 9px;border-radius:999px;background:${isDark ? "rgba(17,19,23,0.78)" : "rgba(255,255,255,0.86)"};color:${isDark ? "#F1F5F9" : "#18181B"};border:1px solid ${isDark ? "rgba(255,255,255,0.14)" : "rgba(24,24,27,0.12)"};width:fit-content;`;
      tEl.textContent = opts.title;
      leftHud.appendChild(tEl);
    }
    let inferredBadgeEl = null;
    const ensureInferredBadge = () => {
      if (inferredBadgeEl || rawStage.getInferredIds().length === 0) return;
      inferredBadgeEl = document.createElement("div");
      inferredBadgeEl.style.cssText = `font-size:10px;font-weight:600;padding:2px 8px;border-radius:999px;background:${isDark ? "rgba(17,19,23,0.72)" : "rgba(255,255,255,0.82)"};color:${isDark ? "#94A3B8" : "#64748B"};border:1px solid ${isDark ? "rgba(255,255,255,0.1)" : "rgba(15,23,42,0.1)"};width:fit-content;`;
      inferredBadgeEl.textContent = "Ph\u1EA7n k\xEDnh m\u1EDD: c\u1EA5u t\u1EA1o minh h\u1ECDa b\xEAn trong";
      leftHud.appendChild(inferredBadgeEl);
    };
    const overlaySvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    overlaySvg.setAttribute("data-threeviz-el", "1");
    overlaySvg.setAttribute("data-threeviz-overlay", "1");
    overlaySvg.setAttribute("preserveAspectRatio", "none");
    overlaySvg.style.cssText = "position:absolute!important;inset:0!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;pointer-events:none;z-index:3;overflow:visible;";
    host.appendChild(overlaySvg);
    const pillLayer = document.createElement("div");
    pillLayer.setAttribute("data-threeviz-el", "1");
    pillLayer.style.cssText = "position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:5;";
    host.appendChild(pillLayer);
    let activeCallouts = [];
    let lastTelemetryItems = [];
    const postToParent = (payload) => {
      try {
        if (window.parent && window.parent !== window) {
          window.parent.postMessage(payload, "*");
        }
      } catch {
      }
    };
    const setTelemetry = (items) => {
      const clean = Array.isArray(items) ? items.slice(0, 4).map((it) => ({ label: String(it.label ?? ""), value: String(it.value ?? "") })) : [];
      lastTelemetryItems = clean;
      if (isCinemaShell) {
        postToParent({ type: "sim:telemetry", items: clean });
        return;
      }
      rightHud.innerHTML = "";
      if (clean.length === 0) return;
      const strip = document.createElement("div");
      strip.style.cssText = `display:inline-flex;flex-wrap:wrap;align-items:center;gap:8px;padding:4px 10px;border-radius:999px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;background:${isDark ? "rgba(17,19,23,0.82)" : "rgba(255,255,255,0.88)"};color:${isDark ? "#E2E8F0" : "#18181B"};border:1px solid ${isDark ? "rgba(255,255,255,0.14)" : "rgba(24,24,27,0.12)"};box-shadow:0 2px 8px rgba(0,0,0,${isDark ? "0.28" : "0.06"});`;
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
      rightHud.appendChild(strip);
    };
    const setCallouts = (list) => {
      activeCallouts = Array.isArray(list) ? list.slice(0, 3) : [];
    };
    const partAnchorMeta = /* @__PURE__ */ new Map();
    const _projBox = new Box3();
    const _projCenter = new Vector3();
    const _projSize = new Vector3();
    const _projWorld = new Vector3();
    const projectStableAnchor = (partId) => {
      const meta = partAnchorMeta.get(partId);
      if (!meta) return rawStage.projectAnchor(partId);
      const { object, offsetFromCenter } = meta;
      if (!object.visible) return null;
      rawStage.root.updateMatrixWorld(true);
      rawStage.camera.updateMatrixWorld(true);
      _projBox.setFromObject(object);
      if (_projBox.isEmpty()) {
        object.getWorldPosition(_projWorld);
      } else {
        _projBox.getCenter(_projCenter);
        _projWorld.copy(_projCenter).add(offsetFromCenter);
        _projWorld.x = Math.max(_projBox.min.x - 0.14, Math.min(_projBox.max.x + 0.14, _projWorld.x));
        _projWorld.y = Math.max(_projBox.min.y - 0.14, Math.min(_projBox.max.y + 0.14, _projWorld.y));
        _projWorld.z = Math.max(_projBox.min.z - 0.14, Math.min(_projBox.max.z + 0.14, _projWorld.z));
      }
      _projWorld.project(rawStage.camera);
      const w = Math.max(200, host.clientWidth || canvas.clientWidth || 640);
      const h = Math.max(160, host.clientHeight || canvas.clientHeight || 360);
      const x = (_projWorld.x * 0.5 + 0.5) * w;
      const y = (-_projWorld.y * 0.5 + 0.5) * h;
      const visible = _projWorld.z >= -1 && _projWorld.z <= 1 && x >= -32 && x <= w + 32 && y >= -32 && y <= h + 32;
      return { x, y, visible };
    };
    const renderCallouts = () => {
      while (overlaySvg.firstChild) overlaySvg.removeChild(overlaySvg.firstChild);
      pillLayer.innerHTML = "";
      if (activeCallouts.length === 0) return;
      const w = Math.max(200, host.clientWidth || canvas.clientWidth || 640);
      const h = Math.max(160, host.clientHeight || canvas.clientHeight || 360);
      overlaySvg.setAttribute("viewBox", `0 0 ${w} ${h}`);
      const isNarrow = w < 560;
      const hudBottom = isCinemaShell ? 0 : Math.ceil(hudBar.offsetHeight || 0);
      const topSafe = isCinemaShell ? isNarrow ? 118 : 88 : Math.max(isNarrow ? 78 : 56, hudBottom + 16);
      const bottomSafe = isCinemaShell ? isNarrow ? 180 : 154 : 46;
      const sideSafe = 16;
      const items = [];
      for (let i = 0; i < activeCallouts.length; i++) {
        const spec = activeCallouts[i];
        const proj = projectStableAnchor(spec.partId);
        if (!proj || !proj.visible) continue;
        const ax = proj.x;
        const ay = proj.y;
        if (ax < 6 || ax > w - 6 || ay < 6 || ay > h - 6) continue;
        const labelTxt = String(spec.label || "").trim();
        if (!labelTxt) continue;
        const pill = document.createElement("div");
        const fontSz = isNarrow ? "11px" : "12px";
        pill.style.cssText = `position:absolute;left:0;top:0;visibility:hidden;padding:5px 11px;border-radius:999px;font-size:${fontSz}!important;line-height:1.25!important;font-weight:600;letter-spacing:-0.01em;white-space:nowrap;max-width:${Math.max(120, Math.floor(w - sideSafe * 2))}px;overflow:hidden;text-overflow:ellipsis;background:${isDark ? "rgba(24,28,35,0.88)" : "rgba(252,251,248,0.92)"};backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);color:${isDark ? "#F2F2EF" : "#16171A"};border:1px solid ${isDark ? "rgba(242,242,239,0.14)" : "rgba(22,23,26,0.12)"};box-shadow:${isDark ? "0 2px 8px rgba(0,0,0,0.3), 0 10px 24px -10px rgba(0,0,0,0.48)" : "0 1px 4px rgba(18,20,24,0.06), 0 8px 20px -10px rgba(18,20,24,0.12)"};`;
        pill.textContent = labelTxt;
        pillLayer.appendChild(pill);
        const pr = pill.getBoundingClientRect();
        const pw = Math.ceil(Math.max(pr.width || 0, pill.offsetWidth || 0, Math.min(w - sideSafe * 2, labelTxt.length * 8.2 + 24)));
        const ph = Math.ceil(Math.max(pr.height || 0, pill.offsetHeight || 0, 24));
        const preferTop = ay < h * 0.56;
        const preferLeft = ax < w * 0.46;
        const px = Math.max(
          sideSafe,
          Math.min(w - pw - sideSafe, preferLeft ? ax - pw * 0.65 - 12 : ax + 18)
        );
        const py = Math.max(
          topSafe,
          Math.min(h - ph - bottomSafe, preferTop ? ay - ph - 28 : ay + 28)
        );
        items.push({ x: px, y: py, pw, ph, ax, ay, spec, pill });
      }
      items.sort((a, b) => a.ax - b.ax);
      const padX = 12;
      const padY = 12;
      for (let iter = 0; iter < 18; iter++) {
        let moved = false;
        for (let i = 0; i < items.length; i++) {
          for (let j = i + 1; j < items.length; j++) {
            const a = items[i];
            const b = items[j];
            const ox = Math.min(a.x + a.pw, b.x + b.pw) - Math.max(a.x, b.x) + padX;
            const oy = Math.min(a.y + a.ph, b.y + b.ph) - Math.max(a.y, b.y) + padY;
            if (ox > 0 && oy > 0) {
              moved = true;
              const canPushLeft = a.x - sideSafe;
              const canPushRight = w - sideSafe - (b.x + b.pw);
              if (!isNarrow && canPushLeft + canPushRight >= ox + 8) {
                const dl = Math.min(canPushLeft, ox * 0.55);
                const dr = Math.min(canPushRight, ox - dl);
                a.x -= dl;
                b.x += dr;
              } else {
                if (a.y <= topSafe + 10 || a.ay <= b.ay) {
                  b.y = Math.min(h - b.ph - bottomSafe, a.y + a.ph + padY);
                  if (b.y < a.y + a.ph + padY - 1) {
                    a.y = Math.max(topSafe, b.y - a.ph - padY);
                  }
                } else {
                  a.y = Math.min(h - a.ph - bottomSafe, b.y + b.ph + padY);
                  if (a.y < b.y + b.ph + padY - 1) {
                    b.y = Math.max(topSafe, a.y - b.ph - padY);
                  }
                }
              }
              a.x = Math.max(sideSafe, Math.min(w - a.pw - sideSafe, a.x));
              b.x = Math.max(sideSafe, Math.min(w - b.pw - sideSafe, b.x));
              a.y = Math.max(topSafe, Math.min(h - a.ph - bottomSafe, a.y));
              b.y = Math.max(topSafe, Math.min(h - b.ph - bottomSafe, b.y));
            }
          }
        }
        if (!moved) break;
      }
      for (const item of items) {
        const col = resolveAccentCss(item.spec.accent);
        let ex = item.x + item.pw * 0.5;
        let ey = item.y + item.ph * 0.5;
        let elbowX = ex;
        if (item.ax < item.x) {
          ex = item.x;
          elbowX = Math.max(item.ax, item.x - 14);
        } else if (item.ax > item.x + item.pw) {
          ex = item.x + item.pw;
          elbowX = Math.min(item.ax, item.x + item.pw + 14);
        } else {
          ey = item.ay < item.y ? item.y : item.y + item.ph;
          elbowX = ex;
        }
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute("d", `M${item.ax.toFixed(1)},${item.ay.toFixed(1)} L${elbowX.toFixed(1)},${ey.toFixed(1)} L${ex.toFixed(1)},${ey.toFixed(1)}`);
        path.setAttribute("fill", "none");
        path.setAttribute("stroke", isDark ? "rgba(242,242,239,0.42)" : "rgba(22,23,26,0.38)");
        path.setAttribute("stroke-width", "1.15");
        overlaySvg.appendChild(path);
        const halo = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        halo.setAttribute("cx", item.ax.toFixed(1));
        halo.setAttribute("cy", item.ay.toFixed(1));
        halo.setAttribute("r", "5.5");
        halo.setAttribute("fill", isDark ? "rgba(17,19,23,0.9)" : "rgba(246,245,240,0.92)");
        overlaySvg.appendChild(halo);
        const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        dot.setAttribute("cx", item.ax.toFixed(1));
        dot.setAttribute("cy", item.ay.toFixed(1));
        dot.setAttribute("r", "3.2");
        dot.setAttribute("fill", col);
        overlaySvg.appendChild(dot);
        item.pill.style.left = `${Math.round(item.x)}px`;
        item.pill.style.top = `${Math.round(item.y)}px`;
        item.pill.style.visibility = "visible";
      }
    };
    const setCameraImmediate = (pos, target, zoom = 1) => {
      rawStage.controls.clearVelocity?.();
      rawStage.camera.position.set(pos[0], pos[1], pos[2]);
      rawStage.controls.target.set(target[0], target[1], target[2]);
      rawStage.camera.lookAt(target[0], target[1], target[2]);
      currentBaseZoom = zoom;
      applyResponsiveZoom();
      rawStage.camera.updateMatrixWorld(true);
    };
    const lerpCamera = (a, b, alpha) => {
      const k = Math.max(0, Math.min(1, alpha));
      const s = k * k * (3 - 2 * k);
      const pos = [
        a.position[0] + (b.position[0] - a.position[0]) * s,
        a.position[1] + (b.position[1] - a.position[1]) * s,
        a.position[2] + (b.position[2] - a.position[2]) * s
      ];
      const tgt = [
        a.target[0] + (b.target[0] - a.target[0]) * s,
        a.target[1] + (b.target[1] - a.target[1]) * s,
        a.target[2] + (b.target[2] - a.target[2]) * s
      ];
      const zA = a.zoom ?? 1;
      const zB = b.zoom ?? 1;
      setCameraImmediate(pos, tgt, zA + (zB - zA) * s);
    };
    const setShaderTime = (timeSec) => {
      rawStage.root.traverse((obj) => {
        if (obj instanceof Mesh || obj instanceof Points) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (m instanceof ShaderMaterial && m.uniforms && m.uniforms.uTime) {
              m.uniforms.uTime.value = timeSec;
            }
          }
        }
      });
    };
    let lastHostW = width;
    let lastHostH = height;
    const renderFrame = (dt = 0.016, settleSteps = 0) => {
      const cw = host.clientWidth || 0;
      const ch = host.clientHeight || 0;
      if (cw > 80 && ch > 80 && (Math.abs(cw - lastHostW) > 1 || Math.abs(ch - lastHostH) > 1)) {
        lastHostW = cw;
        lastHostH = ch;
        rawStage.resize();
        applyResponsiveZoom();
      }
      if (settleSteps > 0) {
        canvas.__studioSkipDraw = true;
        try {
          for (let s = 0; s < settleSteps; s++) {
            rawStage.render(0.25);
          }
        } finally {
          canvas.__studioSkipDraw = false;
        }
      }
      rawStage.render(dt);
      ensureInferredBadge();
      renderCallouts();
    };
    let userOrbiting = false;
    let orbitRafId = null;
    let orbitIdleFrames = 0;
    const isHeadlessMp4Render = (() => {
      try {
        if (window.__HEADLESS_RENDER__) return true;
        if (window.parent && window.parent !== window && /\/render\//.test(String(window.parent.location?.pathname || ""))) {
          return true;
        }
      } catch {
      }
      return false;
    })();
    if (isHeadlessMp4Render) {
      rawStage.controls.enabled = false;
    } else {
      canvas.style.cursor = "grab";
      canvas.style.touchAction = "none";
      if (!isCinemaShell) {
        const orbitHint = document.createElement("div");
        orbitHint.setAttribute("data-threeviz-el", "1");
        orbitHint.setAttribute("data-cad3d-orbit-hint", "1");
        orbitHint.style.cssText = `position:absolute;left:12px;bottom:10px;padding:3px 8px;border-radius:999px;font-size:10px;font-weight:600;pointer-events:none;z-index:4;opacity:0.78;background:${isDark ? "rgba(17,19,23,0.72)" : "rgba(255,255,255,0.82)"};color:${isDark ? "#CBD5E1" : "#475569"};border:1px solid ${isDark ? "rgba(255,255,255,0.12)" : "rgba(15,23,42,0.10)"};`;
        orbitHint.textContent = "K\xE9o xoay 3D \xB7 Cu\u1ED9n zoom";
        host.appendChild(orbitHint);
      }
      const tickOrbit = () => {
        if (!userOrbiting) {
          orbitRafId = null;
          return;
        }
        rawStage.render(0.016);
        renderCallouts();
        orbitIdleFrames++;
        if (orbitIdleFrames < 65) {
          orbitRafId = requestAnimationFrame(tickOrbit);
        } else {
          orbitRafId = null;
        }
      };
      const kickOrbitLoop = () => {
        orbitIdleFrames = 0;
        if (orbitRafId === null) {
          orbitRafId = requestAnimationFrame(tickOrbit);
        }
      };
      rawStage.controls.addEventListener("start", () => {
        userOrbiting = true;
        canvas.style.cursor = "grabbing";
        kickOrbitLoop();
      });
      rawStage.controls.addEventListener("change", () => {
        if (userOrbiting) kickOrbitLoop();
      });
      rawStage.controls.addEventListener("end", () => {
        canvas.style.cursor = "grab";
        if (userOrbiting) kickOrbitLoop();
      });
    }
    const isUserOrbiting = () => userOrbiting;
    const clearUserOrbit = () => {
      userOrbiting = false;
      rawStage.controls.clearVelocity?.();
      if (orbitRafId !== null) {
        cancelAnimationFrame(orbitRafId);
        orbitRafId = null;
      }
      if (!isHeadlessMp4Render) canvas.style.cursor = "grab";
    };
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(() => {
        rawStage.resize();
        applyResponsiveZoom();
        renderFrame(0.016, 0);
      });
      ro.observe(host);
    }
    const autoFlows = [];
    const registeredIdLookup = /* @__PURE__ */ new Map();
    const normPartKey = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");
    const rawRegisterPart = rawStage.registerPart.bind(rawStage);
    const safeRegisterPart = (id, obj, partOpts, extraOpts) => {
      if (!obj || typeof obj !== "object") return;
      const rec = obj;
      if (typeof rec.update === "function") {
        autoFlows.push(rec);
      }
      const targetObj = typeof rec.traverse === "function" ? obj : rec.group && typeof rec.group.traverse === "function" ? rec.group : null;
      if (!targetObj) return;
      const safeOpts = {
        ...partOpts && typeof partOpts === "object" ? partOpts : {},
        ...extraOpts && typeof extraOpts === "object" ? extraOpts : {}
      };
      if (safeOpts.anchor && !Array.isArray(safeOpts.anchor)) {
        const a = safeOpts.anchor;
        if (typeof a.x === "number") {
          safeOpts.anchor = [a.x || 0, a.y || 0, a.z || 0];
        } else {
          delete safeOpts.anchor;
        }
      }
      if (!Object.prototype.hasOwnProperty.call(targetObj, "__setRevealVisible")) {
        let simVisible = targetObj.visible !== false;
        let revealVisible = true;
        targetObj.userData.hiddenBySim = !simVisible;
        Object.defineProperty(targetObj, "__setRevealVisible", {
          value: (rv) => {
            revealVisible = Boolean(rv);
          },
          enumerable: false,
          configurable: true
        });
        Object.defineProperty(targetObj, "visible", {
          get: () => simVisible && revealVisible,
          set: (v) => {
            simVisible = Boolean(v);
            targetObj.userData.hiddenBySim = !simVisible;
          },
          enumerable: true,
          configurable: true
        });
      }
      const partIdStr = String(id || "part");
      registeredIdLookup.set(partIdStr, partIdStr);
      const nk = normPartKey(partIdStr);
      if (nk) registeredIdLookup.set(nk, partIdStr);
      rawRegisterPart(partIdStr, targetObj, safeOpts);
      try {
        rawStage.root.updateMatrixWorld(true);
        const initBox = new Box3().setFromObject(targetObj);
        if (!initBox.isEmpty()) {
          const center = initBox.getCenter(new Vector3());
          const size = initBox.getSize(new Vector3());
          let chosenWorld = new Vector3(center.x, initBox.max.y - size.y * 0.16, center.z + size.z * 0.18);
          if (Array.isArray(safeOpts.anchor) && safeOpts.anchor.length >= 3) {
            const rawVec = new Vector3(safeOpts.anchor[0], safeOpts.anchor[1], safeOpts.anchor[2]);
            const localToWorld = rawVec.clone().applyMatrix4(targetObj.matrixWorld);
            const distWorld = initBox.distanceToPoint(rawVec);
            const distLocal = initBox.distanceToPoint(localToWorld);
            chosenWorld = distWorld <= distLocal + 0.05 ? rawVec : localToWorld;
            chosenWorld.x = Math.max(initBox.min.x - 0.14, Math.min(initBox.max.x + 0.14, chosenWorld.x));
            chosenWorld.y = Math.max(initBox.min.y - 0.14, Math.min(initBox.max.y + 0.14, chosenWorld.y));
            chosenWorld.z = Math.max(initBox.min.z - 0.14, Math.min(initBox.max.z + 0.14, chosenWorld.z));
          }
          partAnchorMeta.set(partIdStr, {
            object: targetObj,
            offsetFromCenter: chosenWorld.clone().sub(center),
            clampRadius: Math.max(0.2, size.length() * 0.55)
          });
        }
      } catch {
      }
    };
    const rawSetTheme = rawStage.setTheme.bind(rawStage);
    const SURFACE_BG_HEX = {
      white: 16317180,
      light: 16317180,
      cream: 16184816,
      dark: 1118999,
      navy: 725538
    };
    const setThemeLive = (next, customBgHex) => {
      const nextDark2 = next === "dark" || next === "navy";
      isDark = nextDark2;
      try {
        rawSetTheme(nextDark2 ? "dark" : "light");
        const hexNum = typeof customBgHex === "string" && /^#?[0-9a-f]{6}$/i.test(customBgHex.trim()) ? parseInt(customBgHex.trim().replace(/^#/, ""), 16) : SURFACE_BG_HEX[next] ?? (nextDark2 ? 1118999 : 16317180);
        rawStage.scene.background = new Color(hexNum);
        studioRimCool.intensity = nextDark2 ? 1.05 : 0.52;
        studioRimWarm.intensity = nextDark2 ? 0.62 : 0.34;
        rawStage.root.traverse((obj) => {
          if (typeof obj.userData?.updateFloorTheme === "function") {
            obj.userData.updateFloorTheme(nextDark2);
          }
        });
      } catch {
      }
      if (lastTelemetryItems.length > 0 && !isCinemaShell) setTelemetry(lastTelemetryItems);
      renderFrame(0.016, 0);
    };
    if (!isCinemaShell) {
      try {
        const domBg = typeof document !== "undefined" ? window.getComputedStyle(document.body).backgroundColor || "" : "";
        const m = domBg.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/);
        if (m && (m[4] === void 0 || Number(m[4]) >= 0.5)) {
          const hexNum = (Number(m[1]) & 255) << 16 | (Number(m[2]) & 255) << 8 | Number(m[3]) & 255;
          rawStage.scene.background = new Color(hexNum);
          studioRimCool.intensity = nextDark ? 1.05 : 0.52;
          studioRimWarm.intensity = nextDark ? 0.62 : 0.34;
          rawStage.root.traverse((obj) => {
            if (typeof obj.userData?.updateFloorTheme === "function") {
              obj.userData.updateFloorTheme(nextDark);
            }
          });
        } else {
          rawStage.scene.background = new Color(isDark ? 1118999 : 16317180);
        }
      } catch {
      }
    }
    canvas.addEventListener("webglcontextrestored", () => {
      try {
        rawSetTheme(isDark ? "dark" : "light");
        renderFrame(0.016, 0);
      } catch {
      }
    });
    const rawSetFocus = rawStage.setFocus.bind(rawStage);
    let autoIdxSeq = 0;
    const safeAddObject = (obj, optionalId) => {
      if (!obj || typeof obj !== "object") return;
      const rec = obj;
      const targetObj = typeof rec.traverse === "function" ? obj : rec.group && typeof rec.group.traverse === "function" ? rec.group : null;
      if (!targetObj) return;
      const labelName = optionalId || typeof targetObj.userData?.partLabel === "string" && targetObj.userData.partLabel || (targetObj.name && !/^(?:Group|Object3D|Mesh)$/i.test(targetObj.name) ? targetObj.name : "") || `part_${++autoIdxSeq}`;
      safeRegisterPart(labelName, obj);
    };
    let autoIndexedSceneObjects = false;
    const ensureSceneObjectsIndexed = () => {
      if (autoIndexedSceneObjects) return;
      autoIndexedSceneObjects = true;
      const containers = [rawStage.root, rawStage.scene];
      for (const parent2 of containers) {
        const children = [...parent2.children];
        for (const ch of children) {
          if (!ch || !(ch instanceof Group)) continue;
          if (ch === rawStage.root) continue;
          const lbl = typeof ch.userData?.partLabel === "string" && ch.userData.partLabel || (ch.name && !/^(?:Group|Object3D|Mesh|studio_|mount|baseMount|labelPlate3D)/i.test(ch.name) ? ch.name : "");
          if (!lbl) continue;
          const nk = normPartKey(lbl);
          if (nk && !registeredIdLookup.has(nk)) {
            if (ch.parent === rawStage.scene) {
              rawStage.root.add(ch);
            }
            safeRegisterPart(lbl, ch);
          }
        }
      }
    };
    const safeSetFocus = (focusIds, accents) => {
      ensureSceneObjectsIndexed();
      const resolveId = (rawId) => {
        if (registeredIdLookup.has(rawId)) return registeredIdLookup.get(rawId);
        const nk = normPartKey(rawId);
        if (nk && registeredIdLookup.has(nk)) return registeredIdLookup.get(nk);
        return null;
      };
      const rawList = focusIds === null || focusIds === void 0 ? null : Array.isArray(focusIds) ? focusIds : [focusIds];
      const resolvedFocus = rawList ? rawList.map((id) => resolveId(String(id))).filter((id) => Boolean(id)) : null;
      const resolvedAccents = {};
      if (accents && typeof accents === "object") {
        for (const [k, v] of Object.entries(accents)) {
          const rk = resolveId(k);
          if (rk) resolvedAccents[rk] = v;
        }
      }
      rawSetFocus(resolvedFocus && resolvedFocus.length > 0 ? resolvedFocus : null, resolvedAccents);
    };
    return Object.assign(rawStage, {
      registerPart: safeRegisterPart,
      addPart: safeRegisterPart,
      add: safeAddObject,
      setFocus: safeSetFocus,
      _autoFlows: autoFlows,
      isUserOrbiting,
      clearUserOrbit,
      setTheme: setThemeLive,
      postToParent,
      isCinemaShell,
      host,
      canvas,
      get isDark() {
        return isDark;
      },
      setTelemetry,
      setCallouts,
      setCameraImmediate,
      lerpCamera,
      setShaderTime,
      renderFrame
    });
  }
  function num3(v, fallback) {
    const n = typeof v === "number" ? v : Number(v);
    return Number.isFinite(n) ? n : fallback;
  }
  function toVec3Tuple(v, fallback) {
    if (Array.isArray(v) && v.length >= 3) {
      return [num3(v[0], fallback[0]), num3(v[1], fallback[1]), num3(v[2], fallback[2])];
    }
    if (v && typeof v === "object") {
      const o = v;
      if (o.x !== void 0 || o.y !== void 0 || o.z !== void 0) {
        return [num3(o.x, fallback[0]), num3(o.y, fallback[1]), num3(o.z, fallback[2])];
      }
    }
    return fallback;
  }
  function toPointList(raw, fallback) {
    if (!Array.isArray(raw) || raw.length < 2) return fallback;
    const pts = [];
    for (const item of raw) {
      if (Array.isArray(item) && item.length >= 2) {
        pts.push([num3(item[0], 0), num3(item[1], 0), num3(item[2], 0)]);
      } else if (item && typeof item === "object") {
        const o = item;
        pts.push([num3(o.x, 0), num3(o.y, 0), num3(o.z, 0)]);
      }
    }
    return pts.length >= 2 ? pts : fallback;
  }
  function attachHandleToGroup(handle) {
    const g = handle.group;
    for (const key of Object.keys(handle)) {
      if (key === "group") continue;
      g[key] = handle[key];
    }
    if (!Object.prototype.hasOwnProperty.call(g, "group")) {
      Object.defineProperty(g, "group", {
        value: g,
        enumerable: false,
        configurable: true
      });
    }
    return g;
  }
  var safeCutawayCylinder = (raw = {}) => {
    const rOuter = Math.max(0.08, num3(raw.rOuter ?? raw.outerRadius ?? raw.radius ?? raw.r, 1));
    const rawInner = num3(raw.rInner ?? raw.innerRadius, Math.max(0.02, rOuter - 0.12));
    const rInner = Math.max(0.01, Math.min(rOuter - 0.01, rawInner));
    const rOuterEnd = raw.rOuterEnd !== void 0 ? Math.max(0.08, num3(raw.rOuterEnd, rOuter)) : void 0;
    const rInnerEnd = raw.rInnerEnd !== void 0 ? Math.max(0.01, Math.min((rOuterEnd ?? rOuter) - 0.01, num3(raw.rInnerEnd, rInner))) : void 0;
    return cutawayCylinder({
      ...raw,
      length: Math.max(0.05, num3(raw.length ?? raw.len ?? raw.height, 1.8)),
      rOuter,
      rInner,
      rOuterEnd,
      rInnerEnd
    });
  };
  var safeBladeRing = (raw = {}) => {
    const rTip = Math.max(0.15, num3(raw.rTip ?? raw.rOuter ?? raw.radius ?? raw.r, 1.2));
    const rHub = Math.max(0.05, Math.min(rTip - 0.06, num3(raw.rHub ?? raw.rInner, rTip * 0.28)));
    return bladeRing({
      ...raw,
      rHub,
      rTip,
      blades: Math.max(3, Math.round(num3(raw.blades ?? raw.count ?? raw.bladeCount, 16)))
    });
  };
  var safeShaft = (raw = {}) => shaft({
    ...raw,
    length: Math.max(0.1, num3(raw.length ?? raw.len, 3)),
    r: Math.max(0.02, num3(raw.r ?? raw.radius, 0.14))
  });
  var safePipe = (raw = {}) => {
    const fallbackPts = raw.from && raw.to ? [toVec3Tuple(raw.from, [0, 0, 0]), toVec3Tuple(raw.to, [1.5, 0, 0])] : raw.start && raw.end ? [toVec3Tuple(raw.start, [0, 0, 0]), toVec3Tuple(raw.end, [1.5, 0, 0])] : [
      [-1.2, 0, 0],
      [1.2, 0, 0]
    ];
    const points = toPointList(raw.points ?? raw.path ?? raw.pts, fallbackPts);
    return pipe({
      ...raw,
      points,
      r: Math.max(0.015, num3(raw.r ?? raw.radius, 0.1))
    });
  };
  var safeSpring = (raw = {}) => spring({
    ...raw,
    r: Math.max(0.04, num3(raw.r ?? raw.radius, 0.25)),
    length: Math.max(0.1, num3(raw.length ?? raw.len, 1)),
    turns: Math.max(2, Math.round(num3(raw.turns ?? raw.coils, 6)))
  });
  var safeGear = (raw = {}) => gear({
    ...raw,
    teeth: Math.max(6, Math.round(num3(raw.teeth ?? raw.count, 18))),
    module: Math.max(0.02, num3(raw.module ?? raw.m, 0.08)),
    thickness: Math.max(0.04, num3(raw.thickness ?? raw.depth ?? raw.width, 0.2))
  });
  var safeCombustorRing = (raw = {}) => {
    const rOuter = Math.max(0.15, num3(raw.rOuter ?? raw.radius, 0.65));
    const rInner = Math.max(0.05, Math.min(rOuter - 0.08, num3(raw.rInner, rOuter * 0.54)));
    return combustorRing({
      ...raw,
      rInner,
      rOuter,
      length: Math.max(0.15, num3(raw.length ?? raw.len, 0.7))
    });
  };
  var safeBaseMount = (raw = {}) => baseMount({
    y: num3(raw.y, -2.2),
    radius: Math.max(0.5, num3(raw.radius ?? raw.r, 3.8))
  });
  var safeFlowRibbon = (raw = {}) => {
    let curves = [];
    if (Array.isArray(raw.curves) && raw.curves.length > 0) {
      const first = raw.curves[0];
      if (Array.isArray(first) && first.length >= 2 && typeof first[0] === "number") {
        curves = [toPointList(raw.curves, [[-2, 0, 0], [0, 0.15, 0], [2, 0, 0]])];
      } else {
        for (const c of raw.curves) {
          const pts = toPointList(c, []);
          if (pts.length >= 2) curves.push(pts);
        }
      }
    } else if (Array.isArray(raw.points) || Array.isArray(raw.path) || Array.isArray(raw.pts)) {
      const pts = toPointList(raw.points ?? raw.path ?? raw.pts, []);
      if (pts.length >= 2) curves = [pts];
    } else if (raw.from && raw.to) {
      const a = toVec3Tuple(raw.from, [-2, 0, 0]);
      const b = toVec3Tuple(raw.to, [2, 0, 0]);
      curves = [[a, [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5], b]];
    }
    if (curves.length === 0) {
      const x0 = num3(raw.x0, -2.2);
      const len = Math.max(0.5, num3(raw.length ?? raw.len, 4.4));
      curves = [[[x0, 0, 0], [x0 + len * 0.5, 0.15, 0], [x0 + len, 0, 0]]];
    }
    const color = raw.color ?? "cobalt";
    return attachHandleToGroup(
      flowRibbon({
        ...raw,
        curves,
        color
      })
    );
  };
  var safeGlassVessel = (raw = {}) => {
    const rOuter = Math.max(0.12, num3(raw.rOuter ?? raw.radius ?? raw.r, 0.9));
    const rInner = Math.max(0.05, Math.min(rOuter - 0.02, num3(raw.rInner, rOuter - 0.07)));
    return glassVessel({
      ...raw,
      height: Math.max(0.2, num3(raw.height ?? raw.h ?? raw.length, 2.2)),
      rOuter,
      rInner
    });
  };
  var safeLiquidVolume = (raw = {}) => {
    const baseH = Math.max(0.01, num3(raw.height ?? raw.h ?? raw.length, 1.2));
    const y0 = num3(raw.y0, 0);
    const g = liquidVolume({
      ...raw,
      height: baseH,
      y0: 0,
      radius: Math.max(0.02, num3(raw.radius ?? raw.r ?? raw.rOuter, 0.78))
    });
    g.position.y = y0;
    const setHeight = (nextH) => {
      const h = Math.max(5e-3, num3(nextH, baseH));
      g.scale.y = h / baseH;
    };
    const setLevel = (level01, maxH = baseH) => {
      const f = Math.max(0, Math.min(1, num3(level01, 0)));
      const targetH = Math.max(5e-3, f * Math.max(0.02, num3(maxH, baseH)));
      g.scale.y = targetH / baseH;
    };
    return attachHandleToGroup({ group: g, setHeight, setLevel });
  };
  var safePistonPlunger = (raw = {}) => attachHandleToGroup(
    pistonPlunger({
      ...raw,
      r: Math.max(0.08, num3(raw.r ?? raw.radius, 0.45))
    })
  );
  var safeMistCone = (raw = {}) => attachHandleToGroup(
    mistCone({
      ...raw,
      origin: toVec3Tuple(raw.origin ?? raw.position ?? raw.from, [0, 0, 0]),
      length: Math.max(0.2, num3(raw.length ?? raw.len, 2))
    })
  );
  var safeAirVolume = (raw = {}) => {
    const rOuter = Math.max(0.15, num3(raw.rOuter ?? raw.radius ?? raw.r, 1.3));
    const rInner = Math.max(0.02, Math.min(rOuter - 0.05, num3(raw.rInner, rOuter * 0.5)));
    return attachHandleToGroup(
      airVolume({
        ...raw,
        x0: num3(raw.x0 ?? raw.x, -2.5),
        length: Math.max(0.3, num3(raw.length ?? raw.len, 5)),
        rInner,
        rOuter
      })
    );
  };
  var safeJetPlume = (raw = {}) => attachHandleToGroup(
    jetPlume({
      ...raw,
      x0: num3(raw.x0 ?? raw.x, 1.2),
      length: Math.max(0.4, num3(raw.length ?? raw.len, 2.4)),
      rStart: Math.max(0.08, num3(raw.rStart ?? raw.radius ?? raw.r, 0.48))
    })
  );
  var safeBoxPlate = (raw = {}) => boxPlate({
    ...raw,
    w: Math.max(0.04, num3(raw.w ?? raw.width, 1)),
    h: Math.max(0.04, num3(raw.h ?? raw.height, 0.2)),
    d: Math.max(0.04, num3(raw.d ?? raw.depth, 1))
  });
  var safeGasVolume = (raw = {}) => attachHandleToGroup(
    gasVolume({
      ...raw,
      height: Math.max(0.1, num3(raw.height ?? raw.h ?? raw.length, 1)),
      radius: Math.max(0.08, num3(raw.radius ?? raw.r ?? raw.rOuter, 0.6))
    })
  );
  var safeLoftedShell = (raw = {}) => {
    if (!Array.isArray(raw.stations) || raw.stations.length < 2) {
      return safeCutawayCylinder(raw);
    }
    return loftedShell(raw);
  };
  var safeAirfoilWing = (raw = {}) => airfoilWing({
    ...raw,
    span: Math.max(0.2, num3(raw.span ?? raw.length, 2.2)),
    rootChord: Math.max(0.1, num3(raw.rootChord ?? raw.chord, 0.7))
  });
  var safeFastenerRing = (raw = {}) => fastenerRing({
    ...raw,
    radius: Math.max(0.1, num3(raw.radius ?? raw.r, 0.8))
  });
  var safeFinArray = (raw = {}) => finArray({
    ...raw,
    count: Math.max(2, Math.round(num3(raw.count, 8))),
    spacing: Math.max(0.04, num3(raw.spacing, 0.18)),
    w: Math.max(0.05, num3(raw.w ?? raw.width, 0.8)),
    h: Math.max(0.05, num3(raw.h ?? raw.height, 0.5)),
    d: Math.max(0.01, num3(raw.d ?? raw.depth ?? raw.thickness, 0.04))
  });
  var safeStrut = (raw = {}) => strut({
    ...raw,
    from: toVec3Tuple(raw.from ?? raw.start, [0, 0, 0]),
    to: toVec3Tuple(raw.to ?? raw.end, [1, 0, 0])
  });
  var safeStrutBatch = (raw = {}) => {
    if (!Array.isArray(raw.segments) || raw.segments.length === 0) {
      return new Group();
    }
    return strutBatch(raw);
  };
  var safeCurvedRim = (raw = {}) => {
    if (!Array.isArray(raw.contour) || raw.contour.length < 3) {
      return safeCutawayCylinder(raw);
    }
    return curvedRim({
      ...raw,
      height: Math.max(0.08, num3(raw.height ?? raw.h, 0.6))
    });
  };
  var safeTunedStrings = (raw = {}) => {
    if (!Array.isArray(raw.strings) || raw.strings.length === 0) {
      return new Group();
    }
    return tunedStrings(raw);
  };
  var safeCrankSlider = (raw = {}) => attachHandleToGroup(crankSlider(raw));
  var safePoppetValve = (raw = {}) => attachHandleToGroup(poppetValve(raw));
  var safeSparkPlug = (raw = {}) => attachHandleToGroup(sparkPlug(raw));
  var safeBevelGear = (raw = {}) => bevelGear(raw);
  var safeInternalRingGear = (raw = {}) => internalRingGear(raw);
  var safePlanetaryGearset = (raw = {}) => attachHandleToGroup(planetaryGearset(raw));
  var safeBevelDifferential = (raw = {}) => attachHandleToGroup(bevelDifferential(raw));
  var safeVenturiTube = (raw = {}) => venturiTube(raw);
  function assemble(target, spec) {
    const safeSpec = spec || {};
    const cameras = safeSpec.cameras || {
      hero: { position: [-4.4, 3.2, 10.2], target: [0, -0.18, 0], zoom: 1 }
    };
    const stage = createStage(target, {
      title: safeSpec.title,
      theme: safeSpec.theme ?? "auto",
      cameraMode: safeSpec.cameraMode ?? "ortho",
      frustumSize: safeSpec.frustumSize ?? 6.4,
      fov: safeSpec.fov ?? 26,
      cameraPresets: cameras,
      initialCamera: Object.keys(cameras)[0] || "hero"
    });
    if (!stage) return { setProgress: () => {
    }, stage: null };
    if (safeSpec.mountY !== void 0) {
      stage.root.add(
        studioFloorPlate3D({
          y: safeSpec.mountY,
          radius: safeSpec.mountRadius ?? 4,
          isDark: stage.isDark
        })
      );
    }
    const normalizedVariants = Array.isArray(safeSpec.variants) ? safeSpec.variants.filter((v) => v && (v.name || v.label)).slice(0, 4).map((v, i) => ({
      name: String(v.name || `variant-${i + 1}`),
      label: String(v.label || v.name || `Ch\u1EBF \u0111\u1ED9 ${i + 1}`),
      defaults: v.defaults && typeof v.defaults === "object" ? { ...v.defaults } : {}
    })) : [];
    const normalizedControls = Array.isArray(safeSpec.controls) ? safeSpec.controls.filter((c) => c && (c.id || c.label)).slice(0, 4).map((c, i) => {
      const min = Number.isFinite(Number(c.min)) ? Number(c.min) : 0;
      const rawMax = Number.isFinite(Number(c.max)) ? Number(c.max) : min + 100;
      const max = rawMax > min ? rawMax : min + 1;
      const rawStep = Number(c.step);
      const step = Number.isFinite(rawStep) && rawStep > 0 ? rawStep : (max - min) / 20;
      const defVal = Number.isFinite(Number(c.defaultValue)) ? Math.max(min, Math.min(max, Number(c.defaultValue))) : (min + max) * 0.5;
      return {
        id: String(c.id || `ctrl-${i + 1}`),
        label: String(c.label || c.id || `Th\xF4ng s\u1ED1 ${i + 1}`),
        min,
        max,
        step,
        unit: String(c.unit || ""),
        defaultValue: defVal
      };
    }) : [];
    let activeVariant = normalizedVariants[0]?.name || "default";
    const params = {};
    for (const c of normalizedControls) {
      params[c.id] = c.defaultValue;
    }
    if (normalizedVariants[0]?.defaults) {
      Object.assign(params, normalizedVariants[0].defaults);
    }
    const built = typeof safeSpec.build === "function" ? safeSpec.build({ stage, THREE: three_exports, Cad: Cad3DVizApi }) : void 0;
    const flowSet = /* @__PURE__ */ new Set();
    if (built && Array.isArray(built.flows)) {
      for (const fl of built.flows) {
        if (fl && typeof fl.update === "function") flowSet.add(fl);
      }
    }
    if (Array.isArray(stage._autoFlows)) {
      for (const fl of stage._autoFlows) {
        if (fl && typeof fl.update === "function") flowSet.add(fl);
      }
    }
    const flows = Array.from(flowSet);
    const onSeek = built && typeof built.onSeek === "function" ? built.onSeek : null;
    const getTelemetryFn = typeof safeSpec.getTelemetry === "function" ? safeSpec.getTelemetry : null;
    const durationSec = Math.max(2, Number(safeSpec.durationSec) || 12);
    const rawPhaseList = Array.isArray(safeSpec.phases) ? safeSpec.phases : [];
    const rawPhases = rawPhaseList.map((ph, idx) => ({
      ...ph,
      at: Number.isFinite(ph?.at) ? Number(ph.at) : idx / Math.max(1, rawPhaseList.length),
      focus: typeof ph?.focus === "string" ? [ph.focus] : ph?.focus,
      callouts: Array.isArray(ph?.callouts) ? ph.callouts.map((c) => {
        const rec = c;
        return {
          partId: String(rec.partId || rec.id || rec.part || ""),
          label: String(rec.label || rec.text || ""),
          sub: rec.sub ? String(rec.sub) : void 0,
          accent: rec.accent
        };
      }) : void 0
    })).sort((a, b) => a.at - b.at);
    const syncedStarts = typeof window !== "undefined" && Array.isArray(window.__SIM_PHASE_STARTS__) ? window.__SIM_PHASE_STARTS__ : null;
    const phases = rawPhases.map((ph, idx) => ({
      ...ph,
      at: syncedStarts && syncedStarts.length === rawPhases.length && Number.isFinite(syncedStarts[idx]) ? syncedStarts[idx] : ph.at
    }));
    let lastTimeSec = 0;
    let lastAppliedP = -1;
    function applyProgress(p, forceDirectorCamera = false) {
      const t = Math.max(0, Math.min(1, Number(p) || 0));
      const progressChanged = forceDirectorCamera || lastAppliedP < 0 || Math.abs(t - lastAppliedP) > 2e-3;
      if (progressChanged && stage.isUserOrbiting()) {
        stage.clearUserOrbit();
      }
      lastAppliedP = t;
      const timeSec = t * durationSec;
      const dt = Math.max(0.016, Math.min(0.08, Math.abs(timeSec - lastTimeSec) || 0.033));
      lastTimeSec = timeSec;
      const keepUserCamera = !forceDirectorCamera && !progressChanged && stage.isUserOrbiting();
      if (phases.length > 0) {
        let curIdx = 0;
        for (let i = 0; i < phases.length; i++) {
          if (t >= phases[i].at) curIdx = i;
        }
        const cur = phases[curIdx];
        const prev = curIdx > 0 ? phases[curIdx - 1] : cur;
        stage.setFocus(cur.focus ?? null, cur.accents ?? {});
        if (cur.reveal !== void 0) stage.setReveal(cur.reveal);
        if (getTelemetryFn) {
          try {
            const dyn = getTelemetryFn({ ...params }, activeVariant, t);
            if (Array.isArray(dyn) && dyn.length > 0) stage.setTelemetry(dyn);
            else if (cur.telemetry) stage.setTelemetry(cur.telemetry);
          } catch {
            if (cur.telemetry) stage.setTelemetry(cur.telemetry);
          }
        } else if (cur.telemetry) {
          stage.setTelemetry(cur.telemetry);
        }
        if (cur.callouts) stage.setCallouts(cur.callouts);
        if (!keepUserCamera) {
          const camA = prev.camera && cameras[prev.camera] || cameras.hero || Object.values(cameras)[0];
          const camB = cur.camera && cameras[cur.camera] || camA;
          if (camA && camB) {
            const transSpan = 0.12;
            const alpha = curIdx === 0 ? 1 : Math.min(1, (t - cur.at) / transSpan);
            stage.lerpCamera(camA, camB, alpha);
          }
        }
      } else if (!keepUserCamera) {
        const hero = cameras.hero || Object.values(cameras)[0];
        if (hero) {
          const ang = (t - 0.5) * 0.34;
          const dx = hero.position[0] - hero.target[0];
          const dz = hero.position[2] - hero.target[2];
          const cos = Math.cos(ang), sin = Math.sin(ang);
          stage.setCameraImmediate(
            [hero.target[0] + dx * cos - dz * sin, hero.position[1], hero.target[2] + dx * sin + dz * cos],
            hero.target,
            hero.zoom ?? 1
          );
        }
      }
      if (onSeek) onSeek(t, timeSec, { ...params }, activeVariant);
      for (const fl of flows) {
        if (fl && typeof fl.update === "function") fl.update(dt);
      }
      stage.setShaderTime(timeSec);
      stage.renderFrame(0.016, 4);
    }
    function setProgress(p) {
      applyProgress(p, false);
    }
    function resetCamera() {
      stage.clearUserOrbit();
      applyProgress(lastAppliedP >= 0 ? lastAppliedP : 0.85, true);
    }
    function setVariant(name) {
      const found = normalizedVariants.find((v) => v.name === name);
      if (!found) return;
      activeVariant = found.name;
      if (found.defaults) Object.assign(params, found.defaults);
      applyProgress(lastAppliedP >= 0 ? lastAppliedP : 0.85, false);
      publishMeta();
    }
    function setParam(id, value) {
      params[id] = value;
      applyProgress(lastAppliedP >= 0 ? lastAppliedP : 0.85, false);
    }
    function setTheme(theme, bgHex) {
      stage.setTheme(theme, bgHex);
    }
    function getMeta() {
      return {
        is3d: true,
        title: safeSpec.title || "",
        theme: stage.isDark ? "dark" : "light",
        variants: normalizedVariants,
        activeVariant,
        controls: normalizedControls,
        params: { ...params },
        inferredCount: stage.getInferredIds().length
      };
    }
    function publishMeta() {
      stage.postToParent({ type: "sim:meta", ...getMeta() });
    }
    if (typeof window !== "undefined") {
      window.__SIM_CTRL__ = {
        setTheme,
        resetCamera,
        setVariant,
        setParam,
        getMeta
      };
      window.addEventListener("message", (ev) => {
        const msg = ev.data;
        if (!msg || typeof msg !== "object") return;
        if (msg.type === "sim:setTheme" && (msg.theme === "light" || msg.theme === "dark" || msg.theme === "white" || msg.theme === "navy" || msg.theme === "cream")) {
          setTheme(msg.theme, typeof msg.bgHex === "string" ? msg.bgHex : void 0);
        } else if (msg.type === "sim:resetCamera") {
          resetCamera();
        } else if (msg.type === "sim:setVariant" && typeof msg.variant === "string") {
          setVariant(msg.variant);
        } else if (msg.type === "sim:setParam" && typeof msg.id === "string") {
          setParam(msg.id, msg.value);
        } else if (msg.type === "sim:requestMeta") {
          publishMeta();
        }
      });
    }
    setProgress(0.85);
    publishMeta();
    return { stage, setProgress, update: setProgress, setTheme, resetCamera, setVariant, setParam, getMeta };
  }
  // Technical 3D Automobile Cutaway Assembly (Anti-Toy CAD Architecture: sculpted aerodynamic glass shell,
  // perimeter frame, I4 engine + radiator + exhaust, ribbed gearbox + spinning driveshaft + rear differential,
  // 4x helical coilover suspension + A-arm wishbones + steering rack, 4x forgedWheel + ventilated disc brakes + red calipers!)
  function automotiveChassis(opts = {}) {
    const sc = Math.max(0.5, num(opts.scale, 1));
    const root = new Group();
    root.name = "automotive_chassis_root";
    root.scale.setScalar(sc);

    const chassisGroup = new Group(); chassisGroup.name = "car_chassis";
    const engineGroup = new Group(); engineGroup.name = "car_engine";
    const drivetrainGroup = new Group(); drivetrainGroup.name = "car_drivetrain";
    const suspensionGroup = new Group(); suspensionGroup.name = "car_suspension";
    const wheelsGroup = new Group(); wheelsGroup.name = "car_wheels";
    const brakesGroup = new Group(); brakesGroup.name = "car_brakes";
    const brakeFocusGroup = new Group(); brakeFocusGroup.name = "car_brake_focus";
    const bodyShellGroup = new Group(); bodyShellGroup.name = "car_body_shell";
    root.add(chassisGroup, engineGroup, drivetrainGroup, suspensionGroup, wheelsGroup, brakesGroup, brakeFocusGroup, bodyShellGroup);

    const steelDark = createSurfaceMaterial("graphite", { roughness: 0.44, metalness: 0.58, tintHex: 0x334155, lockColor: true });
    const alumMat = createSurfaceMaterial("clayLight", { finish: "brushed", roughness: 0.32, metalness: 0.68, tintHex: 0xcbd5e1, lockColor: true });
    const castAlum = createSurfaceMaterial("clayMid", { roughness: 0.46, metalness: 0.52, tintHex: 0x94a3b8, lockColor: true });
    const copperCoil = createSurfaceMaterial("clayMid", { roughness: 0.34, metalness: 0.55, tintHex: 0xd97706, lockColor: true });
    const chromeMat = createSurfaceMaterial("clayLight", { roughness: 0.18, metalness: 0.85, tintHex: 0xe2e8f0, lockColor: true });
    const caliperRed = new MeshStandardMaterial({ color: 0xdc2626, emissive: 0x7f1d1d, emissiveIntensity: 0.25, roughness: 0.3, metalness: 0.25 });
    caliperRed.userData.lockColor = true;
    const springBlue = new MeshStandardMaterial({ color: 0x0284c7, roughness: 0.34, metalness: 0.35 });
    springBlue.userData.lockColor = true;

    const FRONT_X = -1.46;
    const REAR_X = 1.44;
    const TRACK_Z = 0.86;
    const WHEEL_R = 0.44;
    const AXLE_Y = WHEEL_R;

    // 1. Sculpted Perimeter Steel Chassis Frame (with kick-ups over front & rear axles + crossmembers + crash beam)
    [-0.50, 0.50].forEach((rz) => {
      const railCurve = new CatmullRomCurve3([
        new Vector3(-2.12, 0.46, rz),
        new Vector3(-1.52, 0.54, rz),
        new Vector3(-1.02, 0.36, rz),
        new Vector3(0.95, 0.36, rz),
        new Vector3(1.44, 0.54, rz),
        new Vector3(2.08, 0.48, rz),
      ]);
      const rail = new Mesh(new TubeGeometry(railCurve, 36, 0.055, 8, false), steelDark);
      configureMesh(rail, 26);
      chassisGroup.add(rail);
    });
    [-2.06, -1.46, -0.78, 0.08, 0.94, 1.44, 2.02].forEach((cx, ci) => {
      const cy = (ci === 0 || ci === 1 || ci === 5 || ci === 6) ? 0.47 : 0.36;
      const cm = new Mesh(new BoxGeometry(ci === 0 || ci === 6 ? 0.11 : 0.08, 0.075, ci === 0 || ci === 6 ? 1.38 : 1.04), steelDark);
      cm.position.set(cx, cy, 0);
      configureMesh(cm, 22);
      chassisGroup.add(cm);
    });
    // Low-profile stamped steel floorpan underbody
    const floorPan = new Mesh(new BoxGeometry(2.05, 0.032, 1.12), castAlum);
    floorPan.position.set(0.02, 0.34, 0);
    configureMesh(floorPan, 28);
    chassisGroup.add(floorPan);

    // 2. Front I4 DOHC Engine + Aluminum Radiator + Spinning Cooling Fan + Intake Manifold + Full Exhaust System
    // Radiator core & fan
    const radFrame = new Mesh(new BoxGeometry(0.11, 0.46, 0.88), steelDark);
    radFrame.position.set(-1.96, 0.68, 0);
    configureMesh(radFrame, 24);
    engineGroup.add(radFrame);
    const radCore = new Mesh(new BoxGeometry(0.125, 0.38, 0.78), alumMat);
    radCore.position.set(-1.96, 0.68, 0);
    engineGroup.add(radCore);
    const fanPivot = new Group();
    fanPivot.position.set(-1.86, 0.68, 0);
    const fanHub = new Mesh(new CylinderGeometry(0.055, 0.055, 0.04, 16), steelDark);
    fanHub.rotation.z = Math.PI / 2;
    fanPivot.add(fanHub);
    for (let fi = 0; fi < 6; fi++) {
      const blade = new Mesh(new BoxGeometry(0.015, 0.16, 0.045), steelDark);
      const ang = fi * Math.PI * 2 / 6;
      blade.position.set(0, Math.cos(ang) * 0.10, Math.sin(ang) * 0.10);
      blade.rotation.x = ang;
      blade.rotation.y = 0.32;
      fanPivot.add(blade);
    }
    engineGroup.add(fanPivot);

    // Engine Block + Cylinder Head + Valve Cover + 4 Ignition Coils + Belt Pulleys
    const engBlock = new Mesh(new BoxGeometry(0.76, 0.42, 0.44), castAlum);
    engBlock.position.set(-1.32, 0.64, 0);
    configureMesh(engBlock, 22);
    engineGroup.add(engBlock);
    const engHead = new Mesh(new BoxGeometry(0.78, 0.14, 0.46), alumMat);
    engHead.position.set(-1.32, 0.91, 0);
    configureMesh(engHead, 22);
    engineGroup.add(engHead);
    const valveCover = new Mesh(new BoxGeometry(0.74, 0.09, 0.38), copperCoil);
    valveCover.position.set(-1.32, 1.02, 0);
    configureMesh(valveCover, 22);
    engineGroup.add(valveCover);
    for (let ci = 0; ci < 4; ci++) {
      const cx = -1.58 + ci * 0.175;
      const coil = new Mesh(new CylinderGeometry(0.036, 0.042, 0.07, 14), steelDark);
      coil.position.set(cx, 1.09, 0);
      engineGroup.add(coil);
      // Curved silver intake runner on +Z side
      const inCurve = new CatmullRomCurve3([
        new Vector3(cx, 0.93, 0.21),
        new Vector3(cx, 0.96, 0.34),
        new Vector3(cx, 0.78, 0.38),
      ]);
      engineGroup.add(new Mesh(new TubeGeometry(inCurve, 12, 0.024, 8, false), alumMat));
      // Exhaust header runner on -Z side
      const exCurve = new CatmullRomCurve3([
        new Vector3(cx, 0.88, -0.22),
        new Vector3(cx, 0.72, -0.34),
        new Vector3(-1.02, 0.42, -0.30),
      ]);
      engineGroup.add(new Mesh(new TubeGeometry(exCurve, 12, 0.022, 8, false), chromeMat));
    }
    // Underbody exhaust pipe + catalytic converter + rear muffler
    const exPipeCurve = new CatmullRomCurve3([
      new Vector3(-1.02, 0.42, -0.30),
      new Vector3(0.05, 0.31, -0.28),
      new Vector3(1.15, 0.32, -0.32),
      new Vector3(1.92, 0.40, -0.36),
    ]);
    engineGroup.add(new Mesh(new TubeGeometry(exPipeCurve, 28, 0.032, 10, false), chromeMat));
    const muffler = new Mesh(new CylinderGeometry(0.095, 0.095, 0.46, 18), alumMat);
    muffler.rotation.z = Math.PI / 2;
    muffler.position.set(1.86, 0.39, -0.36);
    configureMesh(muffler, 24);
    engineGroup.add(muffler);

    // 3. Drivetrain: Ribbed 6-Speed Gearbox -> U-Joint -> Spinning Driveshaft -> Rear Differential -> Half-Shafts
    const bellHouse = new Mesh(new CylinderGeometry(0.18, 0.25, 0.28, 20), alumMat);
    bellHouse.rotation.z = Math.PI / 2;
    bellHouse.position.set(-0.80, 0.54, 0);
    configureMesh(bellHouse, 24);
    drivetrainGroup.add(bellHouse);
    const gearbox = new Mesh(new BoxGeometry(0.56, 0.30, 0.30), alumMat);
    gearbox.position.set(-0.42, 0.52, 0);
    configureMesh(gearbox, 22);
    drivetrainGroup.add(gearbox);
    // Gearbox cooling ribs
    for (let ri = 0; ri < 5; ri++) {
      const rib = new Mesh(new BoxGeometry(0.024, 0.32, 0.33), castAlum);
      rib.position.set(-0.62 + ri * 0.10, 0.52, 0);
      drivetrainGroup.add(rib);
    }
    // Spinning Driveshaft with phase collar stripes
    const driveshaftPivot = new Group();
    driveshaftPivot.position.set(0.56, 0.48, 0);
    const dShaft = new Mesh(new CylinderGeometry(0.044, 0.044, 1.46, 18), chromeMat);
    dShaft.rotation.z = Math.PI / 2;
    driveshaftPivot.add(dShaft);
    // Visible dark phase markers so rotation is unmistakable!
    for (let si = 0; si < 3; si++) {
      const stripe = new Mesh(new BoxGeometry(1.36, 0.018, 0.096), steelDark);
      stripe.rotation.x = si * Math.PI / 3;
      driveshaftPivot.add(stripe);
    }
    // U-joint yokes at both ends
    [-0.70, 0.70].forEach((ux) => {
      const uj = new Mesh(new CylinderGeometry(0.072, 0.072, 0.08, 12), steelDark);
      uj.rotation.z = Math.PI / 2;
      uj.position.x = ux;
      driveshaftPivot.add(uj);
    });
    drivetrainGroup.add(driveshaftPivot);

    // Rear Differential Pumpkin + Left & Right Half-Shafts to Rear Hubs
    const diffHousing = new Mesh(new SphereGeometry(0.18, 22, 18), castAlum);
    diffHousing.position.set(REAR_X, AXLE_Y, 0);
    configureMesh(diffHousing, 24);
    drivetrainGroup.add(diffHousing);
    const rearAxleTube = new Mesh(new CylinderGeometry(0.046, 0.046, TRACK_Z * 1.88, 16), steelDark);
    rearAxleTube.rotation.x = Math.PI / 2;
    rearAxleTube.position.set(REAR_X, AXLE_Y, 0);
    drivetrainGroup.add(rearAxleTube);

    // Glowing torque-flow particles streaming along Engine -> Gearbox -> Driveshaft -> Differential -> Rear Hubs!
    const torqueFlow = safeFlowRibbon({
      curves: [
        [[-1.32, 0.64, 0], [-0.42, 0.52, 0], [0.56, 0.48, 0], [REAR_X, AXLE_Y, 0], [REAR_X, AXLE_Y, TRACK_Z - 0.12]],
        [[-1.32, 0.64, 0], [-0.42, 0.52, 0], [0.56, 0.48, 0], [REAR_X, AXLE_Y, 0], [REAR_X, AXLE_Y, -(TRACK_Z - 0.12)]],
      ],
      color: "orange",
      radius: 0.026,
      speed: 1.05,
      particleCount: 22,
      opacity: 0.88,
    });
    drivetrainGroup.add(torqueFlow);

    // 4. Independent Suspension (4x Real Helical Coil Springs + Dampers + A-Arm Wishbones) + Front Steering Rack
    const steeringRack = new Mesh(new CylinderGeometry(0.032, 0.032, 1.38, 14), steelDark);
    steeringRack.rotation.x = Math.PI / 2;
    steeringRack.position.set(FRONT_X + 0.18, AXLE_Y + 0.02, 0);
    suspensionGroup.add(steeringRack);
    const steerCol = new Mesh(new CylinderGeometry(0.024, 0.024, 0.92, 12), steelDark);
    steerCol.position.set(FRONT_X + 0.56, 0.78, 0.34);
    steerCol.rotation.z = -0.78;
    suspensionGroup.add(steerCol);
    const steerWheel = new Mesh(new TorusGeometry(0.16, 0.022, 10, 24), steelDark);
    steerWheel.position.set(FRONT_X + 0.88, 1.09, 0.34);
    steerWheel.rotation.y = Math.PI / 2;
    steerWheel.rotation.x = 0.35;
    suspensionGroup.add(steerWheel);

    const coilRefs = [];
    const wheelSpins = [];
    const frontSteerPivots = [];
    const rotorMats = [];

    const corners = [
      { id: "FL", x: FRONT_X, z: TRACK_Z, isFront: true, faceSign: 1 },
      { id: "FR", x: FRONT_X, z: -TRACK_Z, isFront: true, faceSign: -1 },
      { id: "RL", x: REAR_X, z: TRACK_Z, isFront: false, faceSign: 1 },
      { id: "RR", x: REAR_X, z: -TRACK_Z, isFront: false, faceSign: -1 },
    ];

    corners.forEach((c) => {
      const zSign = c.z > 0 ? 1 : -1;
      // Lower A-arm wishbone linking chassis rail to hub knuckle
      const arm1 = safeStrut({ from: [c.x - 0.18, AXLE_Y - 0.06, zSign * 0.44], to: [c.x, AXLE_Y - 0.04, zSign * (TRACK_Z - 0.14)], r: 0.022, tone: "graphite" });
      const arm2 = safeStrut({ from: [c.x + 0.18, AXLE_Y - 0.06, zSign * 0.44], to: [c.x, AXLE_Y - 0.04, zSign * (TRACK_Z - 0.14)], r: 0.022, tone: "graphite" });
      suspensionGroup.add(arm1, arm2);
      // Hydraulic damper strut + real 3D helical coilover spring!
      const damperPivot = new Group();
      damperPivot.position.set(c.x, AXLE_Y + 0.04, zSign * (TRACK_Z - 0.22));
      const strutRod = new Mesh(new CylinderGeometry(0.024, 0.028, 0.56, 12), chromeMat);
      strutRod.position.y = 0.28;
      damperPivot.add(strutRod);
      const coil = safeSpring({ r: 0.072, length: 0.42, turns: 6, wireR: 0.014, tone: "cobalt" });
      coil.traverse((obj) => { if (obj.isMesh) obj.material = springBlue; });
      coil.position.y = 0.08;
      damperPivot.add(coil);
      const topMount = new Mesh(new CylinderGeometry(0.085, 0.085, 0.04, 16), steelDark);
      topMount.position.y = 0.55;
      damperPivot.add(topMount);
      suspensionGroup.add(damperPivot);
      coilRefs.push(damperPivot);

      // Steerable hub pivot for front wheels (fixed for rear)
      const wheelPivot = new Group();
      wheelPivot.position.set(c.x, AXLE_Y, c.z);
      wheelsGroup.add(wheelPivot);
      if (c.isFront) frontSteerPivots.push(wheelPivot);

      // High-precision Forged Wheel (treaded rubber tire + brushed 5-spoke metallic alloy rim!)
      const fw = forgedWheel({ radius: WHEEL_R, width: 0.28, spokes: 5, faceSign: c.faceSign });
      wheelPivot.add(fw.group);
      wheelSpins.push(fw.spinGroup);

      // Ventilated Steel Brake Rotor + Red Brembo Caliper right inside the rim!
      const rotorMat = new MeshStandardMaterial({ color: 0x94a3b8, emissive: 0xea580c, emissiveIntensity: 0.05, roughness: 0.28, metalness: 0.78 });
      rotorMat.userData.lockColor = true;
      rotorMats.push(rotorMat);

      const brakeUnit = new Group();
      brakeUnit.position.set(c.x, AXLE_Y, c.z - zSign * 0.04);
      const rotor = new Mesh(new CylinderGeometry(0.24, 0.24, 0.038, 28), rotorMat);
      rotor.rotation.x = Math.PI / 2;
      brakeUnit.add(rotor);
      const caliper = new Mesh(new BoxGeometry(0.14, 0.20, 0.095), caliperRed);
      caliper.position.set(c.isFront ? 0.16 : -0.16, 0.08, zSign * 0.02);
      configureMesh(caliper, 22);
      brakeUnit.add(caliper);

      if (c.id === "FL") {
        // Put Front-Left brake rotor + red caliper in dedicated focus group so callout pin points EXACTLY on the red caliper!
        brakeFocusGroup.add(brakeUnit);
      } else {
        brakesGroup.add(brakeUnit);
      }
    });

    // 5. Sculpted Aerodynamic Fastback Sedan Body Shell (ExtrudeGeometry curved profile — ZERO Lego boxes!)
    const bodyProfile = new Shape();
    bodyProfile.moveTo(-2.22, 0.42);
    bodyProfile.lineTo(-2.24, 0.68);
    bodyProfile.quadraticCurveTo(-2.14, 0.90, -1.78, 0.95); // Sloped aerodynamic nose
    bodyProfile.lineTo(-1.02, 1.00); // Hood line
    bodyProfile.lineTo(-0.34, 1.48); // Raked windshield
    bodyProfile.quadraticCurveTo(0.25, 1.54, 0.86, 1.44); // Curved roofline
    bodyProfile.lineTo(1.62, 1.04); // Fastback rear glass
    bodyProfile.lineTo(2.14, 0.98); // Trunk deck
    bodyProfile.quadraticCurveTo(2.24, 0.86, 2.20, 0.46); // Rear bumper
    bodyProfile.lineTo(1.86, 0.42);
    bodyProfile.absarc(REAR_X, 0.44, 0.49, 0.06, Math.PI - 0.06, false); // Rear wheel arch cutout!
    bodyProfile.lineTo(-0.96, 0.36);
    bodyProfile.absarc(FRONT_X, 0.44, 0.49, 0.06, Math.PI - 0.06, false); // Front wheel arch cutout!
    bodyProfile.closePath();

    const bodyGeo = new ExtrudeGeometry(bodyProfile, {
      depth: 1.72,
      bevelEnabled: true,
      bevelSegments: 3,
      steps: 1,
      bevelSize: 0.06,
      bevelThickness: 0.08,
    });
    bodyGeo.translate(0, 0, -0.86);
    const glassBodyMat = new MeshPhysicalMaterial({
      color: 0xbae6fd,
      roughness: 0.14,
      metalness: 0.06,
      transparent: true,
      opacity: 0.17,
      depthWrite: false,
      side: DoubleSide,
    });
    glassBodyMat.userData.lockColor = true;
    const bodyMesh = new Mesh(bodyGeo, glassBodyMat);
    addArchitecturalEdges(bodyMesh, 22, { opacity: 0.38, color: 0x475569 });
    bodyShellGroup.add(bodyMesh);

    // Sleek LED headlights (front) & crimson LED tail light bar (rear)
    [-0.64, 0.64].forEach((lz) => {
      const hl = new Mesh(new BoxGeometry(0.08, 0.07, 0.24), new MeshBasicMaterial({ color: 0xe0f2fe }));
      hl.position.set(-2.16, 0.78, lz);
      bodyShellGroup.add(hl);
      const tl = new Mesh(new BoxGeometry(0.06, 0.065, 0.28), new MeshBasicMaterial({ color: 0xef4444 }));
      tl.position.set(2.18, 0.84, lz);
      bodyShellGroup.add(tl);
    });

    const setDrive = (st = {}) => {
      const t = num(st.t, 0);
      const rpm = Math.max(0, num(st.speedRpm, 2200));
      const brakeVal = Math.max(0, Math.min(1, num(st.brakeIntensity, 0)));
      const exp = Math.max(0, Math.min(1, num(st.explode, 0)));
      const steerRad = (num(st.steerDeg, 0) * Math.PI) / 180;
      const bump = num(st.bump, 0);

      const spinRate = (rpm / 600) * (1 - brakeVal * 0.72);
      const wheelAng = -t * spinRate * 1.4;
      wheelSpins.forEach((sg) => { sg.rotation.z = wheelAng; });
      driveshaftPivot.rotation.x = t * spinRate * 3.8;
      fanPivot.rotation.x = t * (2.5 + spinRate * 2.2);
      frontSteerPivots.forEach((fp) => { fp.rotation.y = steerRad; });

      // Exploded view smoothly lifts the aerodynamic glass body shell clear above the powertrain!
      bodyShellGroup.position.y = exp * 1.45;
      glassBodyMat.opacity = 0.17 * (1 - exp * 0.25);

      // Suspension subtle road compression
      const compY = Math.sin(t * 4.5) * 0.035 * (0.35 + bump);
      coilRefs.forEach((cr, idx) => {
        const s = 1 - Math.sin(t * 4.5 + idx * 0.9) * 0.08 * (0.3 + bump);
        cr.scale.y = Math.max(0.76, Math.min(1.16, s));
      });
      chassisGroup.position.y = compY;
      engineGroup.position.y = compY;
      drivetrainGroup.position.y = compY;

      // Brake rotors heat up glowing ember-orange when braking!
      rotorMats.forEach((rm) => {
        rm.emissiveIntensity = 0.05 + brakeVal * 1.25;
      });
      caliperRed.emissiveIntensity = 0.22 + brakeVal * 0.95;
    };

    return {
      group: root,
      chassisGroup,
      engineGroup,
      drivetrainGroup,
      suspensionGroup,
      wheelsGroup,
      brakesGroup,
      brakeFocusGroup,
      bodyShellGroup,
      torqueFlow,
      setDrive,
    };
  }
  const safeAutomotiveChassis = (opts) => automotiveChassis(opts || {});
  var Cad3DVizApi = {
    version: "2.0.0",
    MONOCHROME_TOKENS,
    ACCENT_TOKENS,
    ARCHITECTURAL_EDGE_COLOR,
    createStage,
    assemble,
    createClayMaterial,
    createSurfaceMaterial,
    createStudioSoftboxScene,
    addArchitecturalEdges,
    buildCutawayCylinderGeometry,
    cutawayCylinder: safeCutawayCylinder,
    bladeRing: safeBladeRing,
    shaft: safeShaft,
    pipe: safePipe,
    spring: safeSpring,
    gear: safeGear,
    bevelGear: safeBevelGear,
    internalRingGear: safeInternalRingGear,
    planetaryGearset: safePlanetaryGearset,
    bevelDifferential: safeBevelDifferential,
    automotiveChassis: safeAutomotiveChassis,
    crankSlider: safeCrankSlider,
    poppetValve: safePoppetValve,
    sparkPlug: safeSparkPlug,
    venturiTube: safeVenturiTube,
    labelPlate3D,
    serverRack,
    computePod3D,
    keyStrip3D,
    memoryRail3D,
    vectorPlinth3D,
    fiberCable3D,
    statusGauge3D,
    shockwaveRing3D,
    studioFloorPlate3D,
    combustorRing: safeCombustorRing,
    baseMount: safeBaseMount,
    flowRibbon: safeFlowRibbon,
    buildGlassVesselGeometry,
    glassVessel: safeGlassVessel,
    buildLiquidVolumeGeometry,
    liquidVolume: safeLiquidVolume,
    pistonPlunger: safePistonPlunger,
    mistCone: safeMistCone,
    airVolume: safeAirVolume,
    jetPlume: safeJetPlume,
    boxPlate: safeBoxPlate,
    gasVolume: safeGasVolume,
    buildLoftedShellGeometry,
    loftedShell: safeLoftedShell,
    airfoilWing: safeAirfoilWing,
    fastenerRing: safeFastenerRing,
    finArray: safeFinArray,
    forgedWheel,
    strut: safeStrut,
    strutBatch: safeStrutBatch,
    curvedRim: safeCurvedRim,
    tunedStrings: safeTunedStrings,
    projectObjectAnchor
  };
  globalThis.Cad3DViz = Cad3DVizApi;
  var cad3d_entry_default = Cad3DVizApi;
})();
