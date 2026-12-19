import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import { applyThemeToH5Html } from './video-dsl';
import { VENDOR_REGISTRY, resolveRequiredVendorSpecs } from './vendor-registry';
import { classifyPhysicalVsConceptualTopic } from './physical-topic-router';
import {
  auditH5VarietyCompliance,
  detectBeatDomainSimCandidates,
  isPhysical3dOrMechanicalBeat,
  MECHANICAL_OR_3D_ENGINES,
  planEpisodeVisualVariety,
} from './episode-visual-variety';
import { buildJustInTimeMicroRecipe } from '../server/h5-generator';
import { resolveChannelDna } from './channel-dna';

const VENDOR_DIR = path.resolve(process.cwd(), 'public/vendor');

describe('Cad3DViz & AlgoViz.tactileRail Enhancements (Aaryan1524/Visualize Adoption)', () => {
  it('registers cad3d in VENDOR_REGISTRY and lazy-injects three.min.js + cad3d-viz.js ONLY when Cad3DViz is used', () => {
    const cadSpec = VENDOR_REGISTRY.find((s) => s.id === 'cad3d');
    expect(cadSpec).toBeDefined();
    expect(cadSpec?.globalName).toBe('Cad3DViz');
    expect(cadSpec?.jsFiles).toEqual(['three.min.js', 'cad3d-viz.js']);

    // Plain 2D scene MUST NOT inject cad3d-viz.js or three.min.js
    const plain2d = '<!doctype html><html><head></head><body><div class="h5-stage"><div id="sim"></div><script>AlgoViz.tactileRail("#sim", {});</script></div></body></html>';
    const plainSpecs = resolveRequiredVendorSpecs(plain2d).map((s) => s.id);
    expect(plainSpecs).toContain('algo');
    expect(plainSpecs).not.toContain('cad3d');
    expect(plainSpecs).not.toContain('three');

    const themedPlain = applyThemeToH5Html(plain2d, 'cream-editorial', { mathVendorBaseUrl: '/vendor' });
    expect(themedPlain).toContain('algo-viz.js');
    expect(themedPlain).not.toContain('cad3d-viz.js');
    expect(themedPlain).not.toContain('three.min.js');

    // Cad3DViz scene MUST inject three.min.js before cad3d-viz.js
    const cad3dHtml = '<!doctype html><html><head></head><body><div class="h5-stage"><div id="sim"></div><script>Cad3DViz.assemble("#sim", {});</script></div></body></html>';
    const cadSpecs = resolveRequiredVendorSpecs(cad3dHtml).map((s) => s.id);
    expect(cadSpecs).toContain('cad3d');

    const themedCad = applyThemeToH5Html(cad3dHtml, 'cream-editorial', { mathVendorBaseUrl: '/vendor' });
    const threeIdx = themedCad.indexOf('three.min.js');
    const cadIdx = themedCad.indexOf('cad3d-viz.js');
    expect(threeIdx).toBeGreaterThan(-1);
    expect(cadIdx).toBeGreaterThan(threeIdx);
  });

  it('disambiguates Physical 3D CAD mechanisms vs Conceptual traps & Tactile 2D algorithms with 0 extra tokens', () => {
    const physicalCases = [
      'Cấu tạo và nguyên lý hoạt động của động cơ phản lực Turbofan 2 luồng',
      'Bình xịt Venturi và hiệu ứng Bernoulli tạo áp suất âm hút chất lỏng',
      'Chu trình 4 kỳ của động cơ đốt trong V6 piston xi-lanh và trục khuỷu',
      'Cơ chế mở khóa chốt cơ pin tumbler với chốt bi và lò xo',
      'Nguyên lý máy biến áp tăng áp với cuộn dây sơ cấp và thứ cấp',
      'Bộ vi sai ô tô giúp hai bánh xe quay khác tốc độ khi vào cua',
    ];
    for (const topic of physicalCases) {
      const res = classifyPhysicalVsConceptualTopic(topic);
      expect(res.route, topic).toBe('cad-3d-physical');
      expect(res.recommendedEngine, topic).toBe('Cad3DViz.assemble');
      expect(isPhysical3dOrMechanicalBeat(topic), topic).toBe(true);
      expect(detectBeatDomainSimCandidates(topic), topic).toContain('Cad3DViz.assemble');
    }

    const tactile2dCases = [
      'Cơ chế bộ nhớ đệm LRU Cache O(1) kết hợp HashMap và Doubly-Linked List',
      'Thuật toán thay thế bộ nhớ đệm LFU Cache và cache eviction khi đầy tải',
      'Cấu trúc Ring Buffer (bộ đệm vòng) và hàng đợi thông điệp Kafka',
      'Đường ống lệnh CPU Pipeline 5 tầng Fetch Decode Execute',
      'Điều phối tác tử Multi-Agent và hàng đợi phân bổ tác vụ',
    ];
    for (const topic of tactile2dCases) {
      const res = classifyPhysicalVsConceptualTopic(topic);
      expect(res.route, topic).toBe('tactile-2d-conceptual');
      expect(res.recommendedEngine, topic).toBe('AlgoViz.tactileRail');
      expect(isPhysical3dOrMechanicalBeat(topic), topic).toBe(false);
      expect(detectBeatDomainSimCandidates(topic), topic).toContain('AlgoViz.tactileRail');
    }

    const conceptualTraps = [
      'Phương pháp Pomodoro: Quản trị thời gian tập trung 25 phút nghỉ 5 phút',
      'Cơ chế khóa đồng bộ Mutex lock và hiện tượng Deadlock trong hệ điều hành',
      'Kiến trúc Transformer Self-Attention trong mô hình ngôn ngữ lớn LLM',
      'Giải phương trình vi phân bậc hai hệ số hằng trong toán cao cấp',
      'Giao thức đồng thuận phân tán Raft và Log Replication trên cụm máy chủ',
    ];
    for (const topic of conceptualTraps) {
      const res = classifyPhysicalVsConceptualTopic(topic);
      expect(res.route, topic).not.toBe('cad-3d-physical');
      expect(isPhysical3dOrMechanicalBeat(topic), topic).toBe(false);
    }
  });

  it('blocks Cad3DViz on non-physical conceptual beats and injects Cad3DViz/tactileRail recipes appropriately', () => {
    expect(MECHANICAL_OR_3D_ENGINES).toContain('Cad3DViz.assemble');
    expect(MECHANICAL_OR_3D_ENGINES).toContain('Cad3DViz.createStage');

    // Non-physical Pomodoro episode forbids Cad3DViz.assemble
    const pomoBeats = [
      { id: 'b1', title: 'Mở đầu', narration: 'Giới thiệu Pomodoro.', visualMode: 'title-card' as const },
      { id: 'b2', title: 'Chu kỳ 25 phút', narration: 'Phương pháp Pomodoro giúp quản trị thời gian hiệu quả.', visualMode: 'h5-scene' as const, simulationFamily: 'physical-metaphor' as const },
    ];
    const pomoPlans = planEpisodeVisualVariety(pomoBeats);
    expect(pomoPlans[1].forbiddenSimEngines).toContain('Cad3DViz.assemble');
    const rogue = auditH5VarietyCompliance(
      '<div class="h5-stage"><script>Cad3DViz.assemble("#sim", {});</script></div>',
      pomoPlans[1],
    );
    expect(rogue.ok).toBe(false);
    expect(rogue.violations[0]).toContain('LỖI SAI BẢN CHẤT CHỦ ĐỀ');

    // Physical Turbofan beat receives Cad3DViz.assemble recipe
    const jetBeats = [
      { id: 'j1', title: 'Mở đầu', narration: 'Động cơ phản lực.', visualMode: 'title-card' as const },
      { id: 'j2', title: 'Mặt cắt động cơ phản lực Turbofan', narration: 'Khí lạnh đi qua quạt hút và luồng lõi bị nén rồi đốt cháy trong buồng đốt.', visualMode: 'h5-scene' as const, simulationFamily: 'physical-metaphor' as const },
    ];
    const jetPlans = planEpisodeVisualVariety(jetBeats);
    const jetDna = resolveChannelDna('auto', 'Động cơ phản lực Turbofan');
    const jetJit = buildJustInTimeMicroRecipe(jetPlans[1], jetDna, `${jetBeats[1].title} ${jetBeats[1].narration}`);
    expect(jetJit).toContain('Cad3DViz.assemble');

    // LRU Cache beat receives AlgoViz.tactileRail recipe
    const lruBeats = [
      { id: 'l1', title: 'Mở đầu', narration: 'LRU Cache.', visualMode: 'title-card' as const },
      { id: 'l2', title: 'Cơ chế bộ nhớ đệm LRU Cache O(1)', narration: 'Tra cứu bảng băm HashMap và đẩy phần tử cũ nhất khi đầy bộ nhớ đệm.', visualMode: 'h5-scene' as const, simulationFamily: 'interactive-workbench' as const },
    ];
    const lruPlans = planEpisodeVisualVariety(lruBeats);
    const lruDna = resolveChannelDna('auto', 'LRU Cache');
    const lruJit = buildJustInTimeMicroRecipe(lruPlans[1], lruDna, `${lruBeats[1].title} ${lruBeats[1].narration}`);
    expect(lruJit).toContain('AlgoViz.tactileRail');
  });

  it('loads public/vendor/cad3d-viz.js cleanly on Three.js r149 and generates finite NaN-free CAD & volumetric geometries', () => {
    const threeSrc = fs.readFileSync(path.join(VENDOR_DIR, 'three.min.js'), 'utf8');
    const cadSrc = fs.readFileSync(path.join(VENDOR_DIR, 'cad3d-viz.js'), 'utf8');
    const algoSrc = fs.readFileSync(path.join(VENDOR_DIR, 'algo-viz.js'), 'utf8');

    // Verify MIT attribution preserved in vendor bundle
    expect(cadSrc).toContain('MIT License');

    const sandbox: Record<string, unknown> = {
      console,
      Math,
      Float32Array,
      Uint16Array,
      Uint32Array,
      Int32Array,
      ArrayBuffer,
      DataView,
      Map,
      Set,
      WeakMap,
      Promise,
      setTimeout,
      clearTimeout,
      performance: { now: () => 0 },
    };
    sandbox.window = sandbox;
    sandbox.self = sandbox;
    sandbox.globalThis = sandbox;

    vm.createContext(sandbox);
    vm.runInContext(threeSrc, sandbox, { filename: 'three.min.js' });
    vm.runInContext(cadSrc, sandbox, { filename: 'cad3d-viz.js' });
    vm.runInContext(algoSrc, sandbox, { filename: 'algo-viz.js' });

    const Cad3DViz = sandbox.Cad3DViz as Record<string, (...args: unknown[]) => unknown>;
    const AlgoViz = sandbox.AlgoViz as Record<string, unknown>;
    expect(Cad3DViz).toBeDefined();
    expect(typeof Cad3DViz.assemble).toBe('function');
    expect(typeof Cad3DViz.createStage).toBe('function');
    expect(typeof AlgoViz.tactileRail).toBe('function');

    const assertValidObject3D = (obj: unknown, label: string) => {
      expect(obj, label).toBeDefined();
      let meshCount = 0;
      let totalVerts = 0;
      const walk = (node: { isMesh?: boolean; isPoints?: boolean; geometry?: { attributes?: { position?: { array: ArrayLike<number>; count: number } } }; children?: unknown[] }) => {
        if ((node.isMesh || node.isPoints) && node.geometry?.attributes?.position) {
          meshCount += 1;
          const pos = node.geometry.attributes.position;
          totalVerts += pos.count;
          for (let i = 0; i < Math.min(pos.array.length, 300); i += 1) {
            expect(Number.isFinite(pos.array[i]), `${label} vertex[${i}] finite`).toBe(true);
          }
        }
        if (Array.isArray(node.children)) {
          for (const ch of node.children) walk(ch as typeof node);
        }
      };
      walk(obj as Parameters<typeof walk>[0]);
      expect(meshCount, `${label} meshCount`).toBeGreaterThan(0);
      expect(totalVerts, `${label} totalVerts`).toBeGreaterThanOrEqual(4);
    };

    assertValidObject3D(Cad3DViz.cutawayCylinder({ x0: -2, length: 2.4, rOuter: 1.4, rInner: 1.25, openDeg: 145 }), 'cutawayCylinder');
    assertValidObject3D(Cad3DViz.bladeRing({ x: -1.5, rHub: 0.35, rTip: 1.2, blades: 14, chord: 0.32 }), 'bladeRing');
    assertValidObject3D(Cad3DViz.combustorRing({ x: 0.6, rInner: 0.32, rOuter: 0.62, length: 0.7, cans: 8 }), 'combustorRing');
    assertValidObject3D(Cad3DViz.shaft({ x0: -2, length: 4, r: 0.14, collars: 3 }), 'shaft');
    assertValidObject3D(Cad3DViz.gear({ teeth: 16, module: 0.1, thickness: 0.2 }), 'gear');
    assertValidObject3D(Cad3DViz.spring({ length: 1.2, rCoil: 0.25, rWire: 0.035, turns: 6 }), 'spring');
    const plunger = Cad3DViz.pistonPlunger({ r: 0.42, headLength: 0.26, rodLength: 1.1 }) as { group: unknown };
    assertValidObject3D(plunger.group, 'pistonPlunger');
    assertValidObject3D(Cad3DViz.glassVessel({ y0: -2, height: 1.5, rOuter: 1.0, rInner: 0.88 }), 'glassVessel');
    assertValidObject3D(Cad3DViz.liquidVolume({ y0: -1.9, height: 0.9, radius: 0.85 }), 'liquidVolume');
    assertValidObject3D(Cad3DViz.airfoilWing({ span: 2.2, rootChord: 0.75, tipChord: 0.45 }), 'airfoilWing');
    assertValidObject3D(Cad3DViz.baseMount({ y: -2.2, radius: 3.5 }), 'baseMount');

    const air = Cad3DViz.airVolume({ x0: -2, length: 4, rInner: 0.7, rOuter: 1.2 }) as { group: unknown };
    assertValidObject3D(air.group, 'airVolume');
    const jet = Cad3DViz.jetPlume({ x0: 1.2, length: 2.4, rStart: 0.5, rEnd: 0.25 }) as { group: unknown };
    assertValidObject3D(jet.group, 'jetPlume');
    const mist = Cad3DViz.mistCone({ origin: [1.4, 0.5, 0], length: 1.8, startRadius: 0.1, endRadius: 0.85 }) as { group: unknown };
    assertValidObject3D(mist.group, 'mistCone');
  });

  it('keeps 3D callout overlay SVG full-bleed (never squashed to max-height 390px) and uses spin-invariant world-box anchors', () => {
    const cad3dHtml = '<!doctype html><html><head></head><body><div class="h5-stage"><div class="h5-body"><div id="sim"></div></div><script>Cad3DViz.createStage("#sim", {});</script></div></body></html>';

    const fixedHtml = applyThemeToH5Html(cad3dHtml, 'cream-editorial', { mathVendorBaseUrl: '/vendor' });
    expect(fixedHtml).toContain('svg[viewBox]:not([data-threeviz-overlay="1"])');
    expect(fixedHtml).not.toMatch(/\.h5-body\s+svg\[viewBox\]\s*\{[^}]*max-height:\s*390px/);

    const cinemaHtml = applyThemeToH5Html(cad3dHtml, 'cream-editorial', { mathVendorBaseUrl: '/vendor', cinemaShell: true });
    expect(cinemaHtml).toContain('svg[data-threeviz-overlay="1"]');
    expect(cinemaHtml).toContain('max-height: none !important');

    const cadSrc = fs.readFileSync(path.join(VENDOR_DIR, 'cad3d-viz.js'), 'utf8');
    expect(cadSrc).toContain('preserveAspectRatio');
    expect(cadSrc).toContain('projectStableAnchor');
    expect(cadSrc).toContain('partAnchorMeta');
  });

  it('verifies v1.4.0 mechanical CAD primitives and exact textbook kinematics (Otto 4-stroke, Willis planetary, 90° bevel differential, Venturi)', () => {
    const threeSrc = fs.readFileSync(path.join(VENDOR_DIR, 'three.min.js'), 'utf8');
    const cadSrc = fs.readFileSync(path.join(VENDOR_DIR, 'cad3d-viz.js'), 'utf8');

    const sandbox: Record<string, unknown> = {
      console,
      Math,
      Float32Array,
      Uint16Array,
      Uint32Array,
      Int32Array,
      ArrayBuffer,
      DataView,
      Map,
      Set,
      WeakMap,
      Promise,
      setTimeout,
      clearTimeout,
      performance: { now: () => 0 },
    };
    sandbox.window = sandbox;
    sandbox.self = sandbox;
    sandbox.globalThis = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(threeSrc, sandbox, { filename: 'three.min.js' });
    vm.runInContext(cadSrc, sandbox, { filename: 'cad3d-viz.js' });

    const Cad3DViz = sandbox.Cad3DViz as Record<string, (...args: unknown[]) => unknown>;
    expect(Cad3DViz.version).toBe('2.0.0');

    // 1. Crank-Slider analytical distance & exact 4-stroke Otto directions
    const cs = Cad3DViz.crankSlider({ crankY: -1.55, crankRadius: 0.55, rodLength: 1.68, pistonRadius: 0.9 }) as {
      rodLength: number;
      setCrankAngle: (rad: number) => { crankPinX: number; crankPinY: number; wristPinY: number; pistonTopY: number };
      setFourStrokeCycle: (p: number) => {
        strokeIndex: number;
        pistonTopY: number;
        intakeLift: number;
        exhaustLift: number;
        sparkIntensity: number;
      };
    };
    for (const deg of [0, 45, 90, 135, 180, 270, 360]) {
      const pose = cs.setCrankAngle((deg * Math.PI) / 180);
      const dist = Math.hypot(pose.crankPinX, pose.wristPinY - pose.crankPinY);
      expect(Math.abs(dist - cs.rodLength)).toBeLessThan(1e-5);
    }
    const intakeStart = cs.setFourStrokeCycle(0.05);
    const intakeEnd = cs.setFourStrokeCycle(0.20);
    expect(intakeEnd.pistonTopY).toBeLessThan(intakeStart.pistonTopY); // Intake moves DOWN!
    expect(intakeStart.intakeLift).toBeGreaterThan(0);
    expect(intakeStart.exhaustLift).toBe(0);

    const compStart = cs.setFourStrokeCycle(0.30);
    const compEnd = cs.setFourStrokeCycle(0.45);
    expect(compEnd.pistonTopY).toBeGreaterThan(compStart.pistonTopY); // Compression moves UP!
    expect(compStart.intakeLift).toBe(0);
    expect(compStart.exhaustLift).toBe(0);

    const powerStart = cs.setFourStrokeCycle(0.52);
    const powerEnd = cs.setFourStrokeCycle(0.70);
    expect(powerStart.sparkIntensity).toBeGreaterThan(0); // Spark fires at TDC!
    expect(powerEnd.pistonTopY).toBeLessThan(powerStart.pistonTopY); // Power moves DOWN!

    const exhStart = cs.setFourStrokeCycle(0.80);
    const exhEnd = cs.setFourStrokeCycle(0.95);
    expect(exhEnd.pistonTopY).toBeGreaterThan(exhStart.pistonTopY); // Exhaust moves UP!
    expect(exhStart.exhaustLift).toBeGreaterThan(0);

    // 2. Poppet valve & Spark plug
    const valve = Cad3DViz.poppetValve({ headRadius: 0.25 }) as { setLift: (v: number) => void; children: unknown[] };
    valve.setLift(0.8);
    expect(valve.children.length).toBeGreaterThanOrEqual(3);
    const plug = Cad3DViz.sparkPlug({ scale: 1.0 }) as { setSpark: (v: number) => void; children: unknown[] };
    plug.setSpark(1.0);
    expect(plug.children.length).toBeGreaterThanOrEqual(5);

    // 3. Planetary gearset exact meshing & Willis equation: zS*wS + zR*wR = (zS + zR)*wC
    const pg = Cad3DViz.planetaryGearset({ zSun: 18, zPlanet: 9, planetCount: 3, module: 0.095 }) as {
      zSun: number;
      zPlanet: number;
      zRing: number;
      planetsGroup: { children: unknown[] };
      setWillis: (s: { thetaSun?: number; thetaRing?: number }) => {
        thetaSun: number;
        thetaRing: number;
        thetaCarrier: number;
        ratio: number;
      };
    };
    expect(pg.zRing).toBe(pg.zSun + 2 * pg.zPlanet);
    expect(pg.planetsGroup.children.length).toBe(3);
    const wRes = pg.setWillis({ thetaSun: 2.6, thetaRing: 0 });
    expect(Math.abs(pg.zSun * wRes.thetaSun + pg.zRing * wRes.thetaRing - (pg.zSun + pg.zRing) * wRes.thetaCarrier)).toBeLessThan(1e-9);
    expect(wRes.ratio).toBeCloseTo(3.0, 5);

    // 4. 90° Bevel Differential exact speed split: leftPct + rightPct = 200
    const diff = Cad3DViz.bevelDifferential({ scale: 1.0 }) as {
      setDrive: (rad: number, bias: number) => { leftPct: number; rightPct: number; spiderRpmRatio: number };
    };
    const straight = diff.setDrive(1.2, 0);
    expect(straight.leftPct).toBe(100);
    expect(straight.rightPct).toBe(100);
    expect(straight.spiderRpmRatio).toBe(0);
    const corner = diff.setDrive(1.2, 0.4);
    expect(corner.leftPct).toBe(60);
    expect(corner.rightPct).toBe(140);
    expect(corner.leftPct + corner.rightPct).toBe(200);

    // 5. Seamless Venturi tube & liquidVolume small initial height support
    const vt = Cad3DViz.venturiTube({ x0: -2.2 }) as { userData: { throatX: number; outletX: number } };
    expect(Number.isFinite(vt.userData.throatX)).toBe(true);
    expect(vt.userData.outletX).toBeGreaterThan(vt.userData.throatX);

    const liq = Cad3DViz.liquidVolume({ height: 0.05, radius: 0.08, y0: -1.75 }) as {
      scale: { y: number };
      setLevel: (lvl: number, maxH: number) => void;
    };
    liq.setLevel(1, 1.95);
    expect(liq.scale.y).toBeCloseTo(39, 3);
  });
});
