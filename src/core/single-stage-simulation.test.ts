import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  applyThemeToH5Html,
  computeSimulationPhaseStarts,
  isSingleStageSimulation,
  resolveSimulationGlobalFrac,
  SIMULATION_SURFACE_OPTIONS,
  simulationSurfaceToThemeId,
  themeIdToSimulationSurface,
  type LectureVideoProject,
} from './video-dsl';
import {
  matchCuratedSingleStageShowcase,
  resolveSingleStageEngine,
} from '../server/simulation-stage-generator';
import { SPECIALIZED_DOMAIN_RECIPE_CATALOG } from '../server/h5-generator';
import { interactionRequirement, subjectEngineAllowed } from './teaching-design';
import { buildStandaloneLmsHtml } from '../server/lms-html-exporter';

describe('Single-Stage Simulation Mode (Mô phỏng Động)', () => {
  it('computes exact phase starts and continuous globalFrac from real chapter MP3 durations', () => {
    const beats = [
      { durationMs: 5000 },
      { durationMs: 10000 },
      { durationMs: 5000 },
    ];
    const starts = computeSimulationPhaseStarts(beats);
    expect(starts).toEqual([0, 0.25, 0.75]);

    expect(resolveSimulationGlobalFrac(beats, 0, 0)).toBeCloseTo(0, 5);
    expect(resolveSimulationGlobalFrac(beats, 0, 0.5)).toBeCloseTo(0.125, 5);
    expect(resolveSimulationGlobalFrac(beats, 1, 0.5)).toBeCloseTo(0.5, 5);
    expect(resolveSimulationGlobalFrac(beats, 2, 1.0)).toBeCloseTo(1.0, 5);
  });

  it('injects window.__SIM_PHASE_STARTS__ idempotently into single-stage themed H5 HTML', () => {
    const raw = '<!doctype html><html><head></head><body><div class="h5-stage"><div id="sim"></div></div></body></html>';
    const themed = applyThemeToH5Html(raw, 'cream-editorial', {
      mathVendorBaseUrl: '/vendor',
      simPhaseStarts: [0, 0.28, 0.61, 0.82],
    });
    expect(themed).toContain('window.__SIM_PHASE_STARTS__=[0,0.28,0.61,0.82];');

    // Re-applying with updated MP3 timings cleanly replaces old phase starts without duplication
    const reThemed = applyThemeToH5Html(themed, 'midnight-tech', {
      mathVendorBaseUrl: '/vendor',
      simPhaseStarts: [0, 0.2, 0.5, 0.8],
    });
    expect(reThemed.match(/alv-sim-phases/g)?.length).toBe(1);
    expect(reThemed).toContain('window.__SIM_PHASE_STARTS__=[0,0.2,0.5,0.8];');
  });

  it('routes physical, tactile, and ALL major university disciplines to their specialized offline engines', () => {
    const cases: Array<[string, string]> = [
      // Mechanical / Fluid / Bridges / Physics / Electronics
      ['Mô phỏng mặt cắt 3D động cơ phản lực Turbofan', 'Cad3DViz.assemble'],
      ['Mô phỏng bình xịt Venturi hiệu ứng Bernoulli', 'Cad3DViz.assemble'],
      ['Mô phỏng 3D kết cấu cầu dây văng chịu tải xe chạy và truyền lực xuống trụ cầu', 'Cad3DViz.assemble'],
      ['Mô phỏng mạch cầu H đảo chiều động cơ DC', 'PhysicsViz.hBridge'],
      ['Mô phỏng mạch khuếch đại Op-Amp đảo với Rf=10kΩ', 'PhysicsViz.opAmp'],
      ['Mô phỏng phân tích véc-tơ lực ma sát trên mặt phẳng nghiêng', 'PhysicsViz.vectorDiagram'],
      // IT / Networking / AI / SQL (Cognitive Fit: 2D Motion for Sequential/Layered/Protocols + 3D Cyber3DViz for Spatial/Tensor Clusters)
      ['Mô phỏng cơ chế điều phối đa tác tử AI Multi-Agent Orchestration', 'Cyber3DViz.assemble'],
      ['Mô phỏng cơ chế Self-Attention trong kiến trúc Transformer', 'Cyber3DViz.assemble'],
      ['Mô phỏng bóc tách tầng 3D mô hình mạng OSI 7 tầng', 'TactileViz.layerFlow'],
      ['Mô phỏng cơ chế LRU Cache O(1) với HashMap', 'TactileViz.assemble'],
      ['Mô phỏng bắt tay 3 bước TCP Handshake giữa Client và Server', 'TactileViz.assemble'],
      ['Mô phỏng luồng xác thực OAuth 2.0 và JWT Token giữa Client và Auth Server', 'TactileViz.assemble'],
      ['Mô phỏng sơ đồ 2D cơ chế LRU Cache O(1)', 'TactileViz.assemble'],
      ['Mô phỏng bề mặt hàm mất mát 3D Loss Landscape và Gradient Descent', 'ThreeViz.surfacePlot3D'],
      ['Mô phỏng bóc tách kiến trúc tòa nhà 4 tầng mái sàn móng', 'ThreeViz.explodedArch'],
      ['Mô phỏng thuật toán sắp xếp nhanh QuickSort trên mảng số', 'AlgoViz.arraySort'],
      ['Mô phỏng giản đồ xung nhịp thời gian Clock CPU Pipeline', 'WaveViz.timing'],
      ['Mô phỏng thuật toán tìm đường ngắn nhất Dijkstra trên đồ thị', 'AlgoViz.treeGraph'],
      ['Mô phỏng lan truyền thuận mạng nơ-ron nhiều tầng và ReLU', 'AlgoViz.neuralNet'],
      ['Mô phỏng quan hệ khóa chính ngoại và JOIN giữa bảng SinhVien và bảng DangKy', 'FlowLayout.erdDiagram'],
      // Math / Chemistry / BioMed
      ['Mô phỏng tích phân xác định tổng Riemann diện tích dưới đường cong y = x^2', 'MathViz.plotRiemannSum'],
      ['Mô phỏng mặt yên ngựa 3D z = x^2 - y^2 và điểm cực trị', 'ThreeViz.surfacePlot3D'],
      ['Mô phỏng nguyên tử Carbon theo mô hình Bohr lớp vỏ electron', 'ChemViz.bohrAtom'],
      ['Mô phỏng phản ứng chuẩn độ axit-bazơ HCl và NaOH qua điểm tương đương pH = 7', 'ChemViz.reaction'],
      ['Mô phỏng màng tế bào kép phospholipid và kênh ion', 'BioMedViz.cellMembrane'],
      ['Mô phỏng điện tâm đồ ECG sóng P phức bộ QRS và sóng T', 'BioMedViz.ecgMonitor'],
      // Civil / Architecture / Urban / Design
      ['Mô phỏng mặt cắt ngang kết cấu áo đường mềm 4 làn xe TCVN 4054', 'CivilViz.roadSection'],
      ['Mô phỏng mặt bằng công năng và nhân trắc học nội thất căn hộ 2 phòng ngủ', 'InteriorViz.floorPlan'],
      ['Mô phỏng sa bàn khối kiến trúc 3D và nghiên cứu hướng nắng đổ bóng', 'ThreeViz.whiteMassingStage'],
      ['Mô phỏng bánh xe màu sắc 12 cung và phối màu bổ túc', 'DesignViz.colorWheel'],
      // Economics / Finance / Accounting / Marketing / Project Management
      ['Mô phỏng đường cung cầu thị trường điểm cân bằng và tác động giá trần', 'FinanceViz.supplyDemand'],
      ['Mô phỏng dòng tiền chiết khấu NPV lãi suất 10% vốn -1000 tỷ thu 400 tỷ trong 4 năm', 'FinanceViz.npvCashflow'],
      ['Mô phỏng định khoản sổ cái tài khoản chữ T chi 500 triệu mua thiết bị', 'FinanceViz.tAccountLedger'],
      ['Mô phỏng nguyên tắc ghi sổ kép Nợ - Có và cân bằng kế toán', 'MetaphorViz.balanceScale'],
      ['Mô phỏng phễu chuyển đổi khách hàng AIDA trong Marketing', 'MetaphorViz.prismFilter'],
      ['Mô phỏng sơ đồ đường găng CPM 5 công việc trong 12 tuần và biểu đồ Gantt', 'ProjectViz.cpmGantt'],
      // Law / Foreign Languages / Hospitality / Logistics
      ['Mô phỏng quy trình tố tụng hình sự từ khởi tố điều tra truy tố đến xét xử sơ thẩm', 'SimViz.metroMap'],
      ['Mô phỏng soi chiếu sửa lỗi điều khoản hợp đồng dân sự bất lợi', 'MetaphorViz.xrayDiff'],
      ['Mô phỏng ngữ điệu câu hỏi Tiếng Anh Rising Intonation và phiên âm IPA', 'EditorialViz.englishIntonation'],
      ['Mô phỏng bóc tách gốc từ tiền tố và hậu tố của từ vựng Proactive', 'WhiteboardViz.conceptPin'],
      ['Mô phỏng đường cong 4 thanh điệu tiếng Trung thang 5 bậc Chao', 'HanziViz.toneCurve'],
      ['Mô phỏng bài trí bàn tiệc Âu Fine-Dining 5 sao và khoảng cách dao nĩa', 'HospitalityViz.tableSetting'],
      ['Mô phỏng chuyển giao rủi ro và chi phí vận tải biển Incoterms FOB', 'FinanceViz.incoterms'],
    ];
    for (const [prompt, expectedEngine] of cases) {
      expect(resolveSingleStageEngine(prompt), `Prompt: ${prompt}`).toBe(expectedEngine);
      expect(SPECIALIZED_DOMAIN_RECIPE_CATALOG[expectedEngine], `Missing recipe: ${expectedEngine}`).toBeTruthy();
    }

    // Explicit dimensionMode overrides ('2d' / '3d') let teachers freely flip IT topics between 2D Motion & 3D Glass
    expect(resolveSingleStageEngine('Mô phỏng cơ chế LRU Cache O(1) với HashMap', '3d')).toBe('Cyber3DViz.assemble');
    expect(resolveSingleStageEngine('Mô phỏng bắt tay 3 bước TCP Handshake', '3d')).toBe('Cyber3DViz.assemble');
    expect(resolveSingleStageEngine('Mô phỏng cơ chế Self-Attention trong Transformer', '2d')).toBe('TactileViz.assemble');
    expect(resolveSingleStageEngine('Mô phỏng điều phối đa tác tử AI Multi-Agent', '2d')).toBe('TactileViz.assemble');
    expect(resolveSingleStageEngine('Mô hình mạng OSI 7 tầng & đóng gói dữ liệu', '2d')).toBe('TactileViz.layerFlow');
    expect(resolveSingleStageEngine('Mô hình mạng OSI 7 tầng & đóng gói dữ liệu', '3d')).toBe('Cyber3DViz.assemble');
  });

  it('produces complete 4-chapter single-stage showcases and bundles 1 persistent stage in Standalone HTML export', async () => {
    const turbofan = matchCuratedSingleStageShowcase('Mô phỏng động cơ phản lực Turbofan 3D', 1.0);
    const venturi = matchCuratedSingleStageShowcase('Mô phỏng bình xịt Venturi Bernoulli 3D', 1.0);
    const lru = matchCuratedSingleStageShowcase('Mô phỏng LRU Cache O(1)', 1.0);
    expect(turbofan?.beats.length).toBe(4);
    expect(turbofan?.sharedStageHtml).toContain('variants:');
    expect(turbofan?.sharedStageHtml).toContain('controls:');
    expect(venturi?.beats.length).toBe(4);
    expect(venturi?.sharedStageHtml).toContain('variants:');
    expect(lru?.beats.length).toBe(4);

    const simProject: LectureVideoProject = {
      id: 'proj_sim_test',
      title: lru!.title,
      domain: 'auto',
      prompt: 'Mô phỏng LRU Cache O(1)',
      projectMode: 'simulation',
      sharedStageHtml: lru!.sharedStageHtml,
      aspectRatio: '16:9',
      stylePreset: 'slide-lecture',
      themeId: 'midnight-tech',
      subtitlePreset: 'light-box',
      subtitleMode: 'vi',
      voiceId: 'vi-VN-NamMinhNeural',
      speechRate: 1.0,
      targetDurationSec: 40,
      assets: [],
      beats: lru!.beats,
      reviewedByTeacher: true,
      updatedAt: new Date().toISOString(),
    };

    expect(isSingleStageSimulation(simProject)).toBe(true);
    expect(isSingleStageSimulation({ ...simProject, projectMode: 'lecture' })).toBe(false);

    // Single-Stage Simulation exports directly into Frameless Cinema-Minimal Presentation HTML
    const exported = await buildStandaloneLmsHtml(simProject);
    expect(exported.fileName).toMatch(/-presentation\.html$/);
    expect(exported.html).toContain('"isSingleStageSimulation":true');
    expect(exported.html).toContain('sharedStageHtml');
    expect(exported.html).toContain('tactile-viz.js');
    expect(exported.html).toContain('window.__SIM_PHASE_STARTS__');
    expect(exported.html).toContain('window.__CINEMA_SHELL__=true');
    expect(exported.html).toContain('id="sd-steps"');
    expect(exported.html).toContain('id="sd-dock"');
    expect(exported.html).toContain('id="sd-theme-btn"');
    expect(exported.html).toContain('id="sd-evidence-btn"');
    expect(exported.html).toContain('id="sd-evidence"');
    expect(exported.html).toContain('Nguồn &amp; Giả định');

    // Standard multi-scene Video Lecture keeps classic LMS Video Shell unchanged
    const videoLectureExport = await buildStandaloneLmsHtml({ ...simProject, projectMode: 'lecture' });
    expect(videoLectureExport.fileName).toMatch(/-lms\.html$/);
    expect(videoLectureExport.html).toContain('id="lms-shell"');
    expect(videoLectureExport.html).toContain('id="btn-evidence"');
    expect(videoLectureExport.html).toContain('id="evidence-drawer"');
  });

  it('ships hardened Cad3DViz v2.0.0 (orbit + elbow callouts + live theme + PBR multi-layer 3D hardware + gauges + shockwaves) and AlgoViz.tactileFlow', () => {
    const cadBundle = readFileSync(join(process.cwd(), 'public/vendor/cad3d-viz.js'), 'utf8');
    expect(cadBundle).toContain('2.0.0');
    expect(cadBundle).toContain('statusGauge3D');
    expect(cadBundle).toContain('shockwaveRing3D');
    expect(cadBundle).toContain('studioFloorPlate3D');
    expect(cadBundle).toContain('crankSlider');
    expect(cadBundle).toContain('poppetValve');
    expect(cadBundle).toContain('bevelDifferential');
    expect(cadBundle).toContain('planetaryGearset');
    expect(cadBundle).toContain('venturiTube');
    expect(cadBundle).toContain('serverRack');
    expect(cadBundle).toContain('computePod3D');
    expect(cadBundle).toContain('keyStrip3D');
    expect(cadBundle).toContain('memoryRail3D');
    expect(cadBundle).toContain('vectorPlinth3D');
    expect(cadBundle).toContain('fiberCable3D');
    expect(cadBundle).toContain('labelPlate3D');
    expect(cadBundle).toContain('_autoFlows');
    expect(cadBundle).toContain('__SIM_PHASE_STARTS__');
    expect(cadBundle).toContain('__CINEMA_SHELL__');
    expect(cadBundle).toContain('sim:setTheme');
    expect(cadBundle).toContain('sim:setVariant');
    expect(cadBundle).toContain('sim:setParam');
    expect(cadBundle).toContain('sim:resetCamera');
    expect(cadBundle).toContain('data-cad3d-orbit-hint');
    const algoBundle = readFileSync(join(process.cwd(), 'public/vendor/algo-viz.js'), 'utf8');
    expect(algoBundle).toContain('tactileFlow: tactileFlow');
    const cadRecipe = SPECIALIZED_DOMAIN_RECIPE_CATALOG['Cad3DViz.assemble'] || '';
    expect(cadRecipe).toContain('airVolume({ x0, length, rInner, rOuter');
    expect(cadRecipe).toContain('crankSlider(');
    expect(cadRecipe).toContain('bevelDifferential(');
    expect(cadRecipe).toContain('planetaryGearset(');
    expect(cadRecipe).toContain('venturiTube(');
    expect(cadRecipe).toContain('Cyber3DViz.assemble');

    // Verify dedicated lightweight Cyber3DViz v1.0.0 bundle & recipe for IT/Network/Cloud/AI
    const cyberBundle = readFileSync(join(process.cwd(), 'public/vendor/cyber3d-viz.js'), 'utf8');
    expect(cyberBundle).toContain('1.0.0');
    expect(cyberBundle).toContain('glassTile');
    expect(cyberBundle).toContain('layerZone');
    expect(cyberBundle).toContain('dataLink');
    expect(cyberBundle).toContain('tokenSlab');
    expect(cyberBundle).toContain('tensorGrid');
    expect(cyberBundle).toContain('dataSlotRail');
    expect(cyberBundle).toContain('metricCard3D');
    expect(cyberBundle).toContain('neuralLayer');
    expect(cyberBundle).toContain('sim:setTheme');
    const cyberRecipe = SPECIALIZED_DOMAIN_RECIPE_CATALOG['Cyber3DViz.assemble'] || '';
    expect(cyberRecipe).toContain('Cyber3DViz.assemble("#sim"');
    expect(cyberRecipe).toContain('glassTile');
    expect(cyberRecipe).toContain('tensorGrid');
    expect(cyberRecipe).toContain('dataSlotRail');
    const flowRecipe = SPECIALIZED_DOMAIN_RECIPE_CATALOG['AlgoViz.tactileFlow'] || '';
    expect(flowRecipe).toContain('AlgoViz.tactileFlow("#sim"');

    // Verify all 5 mechanical curated showcases match cleanly on Cad3DViz
    expect(matchCuratedSingleStageShowcase('Động cơ đốt trong 4 kỳ chu trình Otto')?.sharedStageHtml).toContain('Cad.crankSlider');
    expect(matchCuratedSingleStageShowcase('Bộ vi sai bánh răng côn ô tô vào cua')?.sharedStageHtml).toContain('Cad.bevelDifferential');
    expect(matchCuratedSingleStageShowcase('Hộp số bánh răng hành tinh Willis')?.sharedStageHtml).toContain('Cad.planetaryGearset');
    expect(matchCuratedSingleStageShowcase('Bình xịt Venturi Bernoulli')?.sharedStageHtml).toContain('Cad.venturiTube');

    // Verify TactileViz v1.2.0 (Engine C 2D + Code-Sync + labeled flowPipe + LayerFlow) & Cyber3DViz v1.0.0 separation!
    const tactileBundle = readFileSync(join(process.cwd(), 'public/vendor/tactile-viz.js'), 'utf8');
    expect(tactileBundle).toContain('1.2.0');
    expect(tactileBundle).toContain('createLayerFlow');
    expect(tactileBundle).toContain('data-tactile-code-hud');
    expect(tactileBundle).toContain('ec-packet-pills');
    expect(tactileBundle).toContain('createEditorialStage');
    expect(tactileBundle).toContain('sim:setTheme');
    expect(tactileBundle).toContain('sim:setVariant');
    expect(tactileBundle).toContain('sim:setParam');
    const tactileRecipe = SPECIALIZED_DOMAIN_RECIPE_CATALOG['TactileViz.assemble'] || '';
    expect(tactileRecipe).toContain('stage.strip(');
    expect(tactileRecipe).toContain('stage.track(');
    expect(tactileRecipe).toContain('stage.arcLink(');
    expect(tactileRecipe).toContain('stage.flowPipe(');
    expect(tactileRecipe).toContain('packetLabel:');
    expect(tactileRecipe).toContain('codeLines:');
    const layerFlowRecipe = SPECIALIZED_DOMAIN_RECIPE_CATALOG['TactileViz.layerFlow'] || '';
    expect(layerFlowRecipe).toContain('TactileViz.layerFlow("#sim"');

    // Spatial/Tensor -> Cyber3DViz 3D Glass; OSI 7 Layers -> TactileViz.layerFlow 2D by default, Cyber3DViz on '3d';
    // Sequential/Pointer/Protocol -> TactileViz 2D by default, Cyber3DViz on '3d'!
    expect(matchCuratedSingleStageShowcase('Điều phối đa tác tử AI Multi-Agent')?.sharedStageHtml).toContain('Cyber.glassTile');
    expect(matchCuratedSingleStageShowcase('Cơ chế Self-Attention trong Transformer')?.sharedStageHtml).toContain('Cyber.tensorGrid');
    expect(matchCuratedSingleStageShowcase('Mô hình mạng OSI 7 tầng & đóng gói dữ liệu')?.sharedStageHtml).toContain('TactileViz.layerFlow');
    expect(matchCuratedSingleStageShowcase('Mô hình mạng OSI 7 tầng & đóng gói dữ liệu', 1.0, '3d')?.sharedStageHtml).toContain('Cyber.glassTile');
    expect(matchCuratedSingleStageShowcase('Mô hình mạng OSI 7 tầng & đóng gói dữ liệu')?.sharedStageHtml).not.toContain('ThreeViz.explodedArch');
    expect(matchCuratedSingleStageShowcase('Bắt tay 3 bước TCP Handshake và Fast Retransmit')?.sharedStageHtml).toContain('TactileViz.assemble');
    expect(matchCuratedSingleStageShowcase('Bắt tay 3 bước TCP Handshake và Fast Retransmit')?.sharedStageHtml).toContain('packetLabel:');
    expect(matchCuratedSingleStageShowcase('Bắt tay 3 bước TCP Handshake và Fast Retransmit', 1.0, '3d')?.sharedStageHtml).toContain('Cyber.layerZone');
    expect(matchCuratedSingleStageShowcase('Thuật toán bộ nhớ đệm LRU Cache O(1)')?.sharedStageHtml).toContain('TactileViz.assemble');
    expect(matchCuratedSingleStageShowcase('Thuật toán bộ nhớ đệm LRU Cache O(1)')?.sharedStageHtml).toContain('codeLines:');
    expect(matchCuratedSingleStageShowcase('Thuật toán bộ nhớ đệm LRU Cache O(1)', 1.0, '3d')?.sharedStageHtml).toContain('Cyber.dataSlotRail');
  });

  it('does not misclassify 2D tactile rail ("thanh trượt danh sách") as a manual range slider workbench', () => {
    expect(
      interactionRequirement({
        id: 'lru_sim', visualMode: 'h5-scene',
        title: 'LRU Cache O(1)',
        narration: 'Mô phỏng bộ nhớ đệm LRU Cache kết hợp HashMap và thanh trượt danh sách liên kết đôi.',
      }),
    ).toBe('none');
  });

  it('guards Engine C (TactileViz) against verifier false-positives and 9:16 HUD/callout clipping', () => {
    const verifierSrc = readFileSync(join(process.cwd(), 'src/server/browser-h5-verifier.ts'), 'utf8');
    expect(verifierSrc).toContain('svg.ec-svg');
    expect(verifierSrc).toContain('g.ec-strip-key');
    expect(verifierSrc).toContain('g.ec-track-slot');
    expect(verifierSrc).toContain('data-tactileviz-el');

    const tactileBundle = readFileSync(join(process.cwd(), 'public/vendor/tactile-viz.js'), 'utf8');
    expect(tactileBundle).toContain('data-tactileviz-el');
    expect(tactileBundle).toContain('flex-wrap:wrap');
    expect(tactileBundle).toContain('.h5-title');
    expect(tactileBundle).toContain('focused ? 1 : 0.45');
    expect(tactileBundle).toContain('normalizeAccentKey');
    expect(tactileBundle).toContain('safeSvgAttrVal');
    expect(tactileBundle).toContain('wrapPaletteSafely');
  });

  it('renders 3D and single-stage simulations on a single seamless studio surface without square-grid double backgrounds', () => {
    const lru = matchCuratedSingleStageShowcase('Mô phỏng 3D bộ nhớ đệm LRU Cache O(1)', 1.0)!;
    const creamThemed = applyThemeToH5Html(lru.sharedStageHtml, 'cream-editorial', {
      aspectRatio: '16:9',
      simPhaseStarts: [0, 0.25, 0.5, 0.75],
    });
    expect(creamThemed).toContain('id="alv-seamless-sim-canvas"');
    expect(creamThemed).toContain('background-color: #F6F5F0 !important');
    expect(creamThemed).toContain('background-image: none !important');
    expect(creamThemed).not.toContain('36px 36px, 36px 36px');

    const darkThemed = applyThemeToH5Html(lru.sharedStageHtml, 'midnight-tech', {
      aspectRatio: '16:9',
      simPhaseStarts: [0, 0.25, 0.5, 0.75],
    });
    expect(darkThemed).toContain('background-color: #0B1222 !important');
    expect(darkThemed).toContain('background-image: none !important');

    const cadBundle = readFileSync(join(process.cwd(), 'public/vendor/cad3d-viz.js'), 'utf8');
    expect(cadBundle).toContain('hasOuterTitle');
    expect(cadBundle).toContain('hudBar.offsetHeight');
  });

  it('recognizes subject evidence for ThreeViz.explodedArch (OSI 7 layers) and Cyber3DViz.assemble', () => {
    expect(subjectEngineAllowed('ThreeViz.explodedArch', 'Mô hình mạng OSI 7 tầng & Quá trình đóng gói dữ liệu')).toBe(true);
    expect(subjectEngineAllowed('ThreeViz.surfacePlot3D', 'Địa hình hàm mất mát và tối ưu Gradient Descent')).toBe(true);
    expect(subjectEngineAllowed('Cyber3DViz.assemble', 'Điều phối đa tác tử AI và luồng bắt tay TCP Handshake')).toBe(true);
    expect(subjectEngineAllowed('Cyber3DViz.assemble', 'Cơ chế Self-Attention và ma trận Softmax trong Transformer')).toBe(true);
  });

  it('standardizes Single-Stage Simulation strictly to 2 modes x 2 surfaces = 4 canonical surfaces (white, cream, dark, navy)', () => {
    expect(SIMULATION_SURFACE_OPTIONS.map((o) => o.id)).toEqual(['white', 'cream', 'dark', 'navy']);
    expect(SIMULATION_SURFACE_OPTIONS.map((o) => o.themeId)).toEqual([
      'slate-academic',
      'cream-editorial',
      'obsidian-dark',
      'midnight-tech',
    ]);
    // Bijective round-trip for all 4 standard surfaces
    for (const opt of SIMULATION_SURFACE_OPTIONS) {
      expect(simulationSurfaceToThemeId(opt.id)).toBe(opt.themeId);
      expect(themeIdToSimulationSurface(opt.themeId)).toBe(opt.id);
    }
    // Legacy themes normalize deterministically onto the 4 canonical surfaces
    expect(themeIdToSimulationSurface('emerald-science')).toBe('white');
    expect(themeIdToSimulationSurface('amber-gold')).toBe('cream');
    expect(themeIdToSimulationSurface('crimson-debate')).toBe('white');
    expect(themeIdToSimulationSurface(undefined)).toBe('white');
  });

  it('ships SimMotion offline motion toolkit and wires interactive Tune/What-if controls across all 6 Architecture & Urban engines', () => {
    const smBundle = readFileSync(join(process.cwd(), 'public/vendor/sim-motion.js'), 'utf8');
    expect(smBundle).toContain('stepSpring');
    expect(smBundle).toContain('buildSineWavePath');
    expect(smBundle).toContain('renderStreamParticles');
    expect(smBundle).toContain('renderImpactSpark');
    expect(smBundle).toContain('renderRadarPulse');
    expect(smBundle).toContain('createRafLoop');

    const interiorBundle = readFileSync(join(process.cwd(), 'public/vendor/interior-viz.js'), 'utf8');
    expect(interiorBundle).toContain("id: 'sunAngle'");
    expect(interiorBundle).toContain("name: 'closed-roof'");
    expect(interiorBundle).toContain("name: 'single'");
    expect(interiorBundle).toContain("id: 'stoveShift'");
    expect(interiorBundle).toContain("id: 'frontSetback'");

    const geoBundle = readFileSync(join(process.cwd(), 'public/vendor/geo-viz.js'), 'utf8');
    expect(geoBundle).toContain("id: 'walkSpeed'");
    expect(geoBundle).toContain('renderRadarPulse');

    const threeBundle = readFileSync(join(process.cwd(), 'public/vendor/three-viz.js'), 'utf8');
    expect(threeBundle).toContain("id: 'explodePct'");
    expect(threeBundle).toContain("name: 'overview'");
  });
});
