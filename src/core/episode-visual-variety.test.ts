import { describe, expect, it } from 'vitest';
import {
  detectSceneVisualSignature,
  normalizeEngineHint,
  pickRotatedOpeningPresetForSeries,
  planEpisodeVisualVariety,
} from '@/core/episode-visual-variety';
import {
  auditH5SceneQuality,
  buildJustInTimeMicroRecipe,
} from '@/server/h5-generator';
import { resolveChannelDna } from '@/core/channel-dna';

describe('Episode Visual Variety Engine (Anti-Repetition Film Art Director)', () => {
  it('reserves a numeric axis for the dated task even if the introduction mentions the same years', () => {
    const common = {visualMode:'h5-scene', sceneKind:'concept-diagram'} as const;
    const axis = 'EditorialViz.timeline';
    const visualPlan = {
      domainPackId:'general-academic', lane:'creative-sandbox', visualPrimitive:axis, pedagogicalGoal:'mechanism',
      dataRequirements:{hasNumericData:true,hasExplicitCode:false,hasDiagramStructure:true},
    } as const;
    const intro = {...common,id:'intro',title:'Hai hồ sơ',narration:'Ba mốc sự kiện năm 1905, 1908 và 1912.'};
    const task = {...common,id:'task',title:'Trục năm tỷ lệ',narration:'Năm 1905 đến 1908 cách 3 năm, đến 1912 thêm 4 năm.',visualPlan};
    const rest = ['Đọc nhật ký','Kiểm chứng nguồn'].map(title=>({...common,id:title,title,narration:title}));
    const [opening,scale] = planEpisodeVisualVariety([intro,task,...rest]);
    expect(opening.preferredSimEngine).not.toBe(axis);
    expect(scale.preferredSimEngine).toBe(axis);
    expect(scale.forbiddenSimEngines).not.toContain(axis);
    const second = planEpisodeVisualVariety([intro,task,{...task,id:'follow-up'},...rest])[2];
    expect(second.preferredSimEngine).toBe(axis);
    expect(second.teachingDesign?.engine).toBeUndefined();
    expect(second.forbiddenSimEngines).not.toContain(axis);
    const unsupported = planEpisodeVisualVariety([{...task,narration:'Không có dữ liệu năm.'},...rest])[0];
    expect(unsupported.teachingDesign?.engine).not.toBe(axis);
  });
  const c34Beats = [
    { id: 'beat_1', title: 'Mở đầu & Kết nối bài cũ', narration: 'Chào các bạn...', visualMode: 'title-card' as const, sceneKind: 'concept-diagram' as const },
    { id: 'beat_2', title: 'Khái niệm Giao dịch', narration: 'Giao dịch là chuỗi hành động tương tác CSDL nguyên tố.', visualMode: 'h5-scene' as const, sceneKind: 'concept-diagram' as const },
    { id: 'beat_3', title: 'Ví dụ Chuyển khoản Ngân hàng', narration: 'Trừ tài khoản A số tiền M và cộng tài khoản B số tiền M.', visualMode: 'h5-scene' as const, sceneKind: 'architecture-flow' as const },
    { id: 'beat_4', title: 'Tính chất ACID - Nguyên tố & Nhất quán', narration: 'Tính nguyên tố Atomicity và tính nhất quán Consistency.', visualMode: 'h5-scene' as const, sceneKind: 'concept-diagram' as const },
    { id: 'beat_5', title: 'Tính chất ACID - Độc lập & Bền vững', narration: 'Tính độc lập Isolation giữa T và T phẩy, tính bền vững Durability ghi xuống đĩa cứng.', visualMode: 'h5-scene' as const, sceneKind: 'concept-diagram' as const },
    { id: 'beat_6', title: 'Minh họa Trạng thái Giao dịch T', narration: 'A=500, B=300, tổng 800, trừ A=450, cộng B=350, trạng thái trung gian không nhất quán.', visualMode: 'h5-scene' as const, sceneKind: 'simulation-math' as const },
    { id: 'beat_7', title: 'Cú pháp Bắt đầu & Kết thúc', narration: 'BEGIN TRAN, COMMIT TRAN và ROLLBACK TRAN trong SQL Server.', visualMode: 'h5-scene' as const, sceneKind: 'algo-code' as const },
    { id: 'beat_8', title: 'Kiểm soát lỗi với @@ERROR', narration: 'Kiểm tra biến @@ERROR <> 0 sau mỗi lệnh INSERT/UPDATE để rollback.', visualMode: 'h5-scene' as const, sceneKind: 'algo-code' as const },
    { id: 'beat_9', title: 'Cải tiến với TRY...CATCH', narration: 'So sánh cách cũ với cải tiến BEGIN TRY END TRY và BEGIN CATCH.', visualMode: 'h5-scene' as const, sceneKind: 'algo-code' as const },
    { id: 'beat_10', title: 'Hạn chế của TRY...CATCH', narration: 'Các hạn chế lớn: sai tên bảng, lỗi timeout, lỗi INSERT không nhảy vào CATCH.', visualMode: 'h5-scene' as const, sceneKind: 'concept-diagram' as const },
    { id: 'beat_11', title: 'Giải pháp XACT_ABORT', narration: 'Cấu hình SET XACT_ABORT ON tự động rollback toàn bộ giao dịch khi gặp lỗi.', visualMode: 'h5-scene' as const, sceneKind: 'algo-code' as const },
    { id: 'beat_12', title: 'Giao dịch lồng nhau', narration: 'BEGIN TRAN Cap1 lồng Cap2 lồng Cap3 tối đa 32 cấp với biến @@TRANCOUNT.', visualMode: 'h5-scene' as const, sceneKind: 'architecture-flow' as const },
    { id: 'beat_13', title: 'Cơ chế Rollback Giao dịch lồng', narration: 'COMMIT cấp trong giảm @@TRANCOUNT, ROLLBACK ở bất kỳ cấp nào hủy toàn bộ.', visualMode: 'h5-scene' as const, sceneKind: 'concept-diagram' as const },
    { id: 'beat_14', title: 'Điểm Savepoint trong Giao dịch', narration: 'SAVE TRAN vitri1 đánh dấu điểm lưu để ROLLBACK TRAN vitri1 chỉ hủy phần sau.', visualMode: 'h5-scene' as const, sceneKind: 'architecture-flow' as const },
    { id: 'beat_15', title: 'Tổng kết & Ứng dụng thực tế', narration: 'Tóm lược 4 tính chất ACID, Rollback và XACT_ABORT ON.', visualMode: 'h5-scene' as const, sceneKind: 'concept-diagram' as const },
    { id: 'beat_16', title: 'Kết thúc & Hướng đi tiếp theo', narration: 'Kết thúc chương giao dịch, tập sau học Hàm Function C3.5.', visualMode: 'h5-scene' as const, sceneKind: 'concept-diagram' as const },
  ];

  it('guarantees zero staging repeats within any 3-beat window and rich diversity across all 15 H5 beats of C3.4', () => {
    const plans = planEpisodeVisualVariety(c34Beats);
    expect(plans).toHaveLength(16);

    const h5Plans = plans.slice(1);
    for (let i = 1; i < h5Plans.length; i++) {
      expect(h5Plans[i].stagingId).not.toBe(h5Plans[i - 1].stagingId);
      if (i >= 2) {
        expect(h5Plans[i].stagingId).not.toBe(h5Plans[i - 2].stagingId);
      }
    }

    const uniqueStagings = new Set(h5Plans.map((p) => p.stagingId));
    expect(uniqueStagings.size).toBeGreaterThanOrEqual(7);

    // Every single staging appears at most 3 times across 15 scenes
    const counts = new Map<string, number>();
    for (const p of h5Plans) {
      counts.set(p.stagingId, (counts.get(p.stagingId) ?? 0) + 1);
    }
    for (const [, c] of counts) {
      expect(c).toBeLessThanOrEqual(3);
    }

    // Beat 15 and Beat 16 MUST NOT share staging OR reserved rescue template!
    expect(plans[14].stagingId).not.toBe(plans[15].stagingId);
    expect(plans[14].reservedRescueTemplate).not.toBe(plans[15].reservedRescueTemplate);
    expect(plans[15].reservedRescueTemplate).toBe('takeaway-bridge');
    expect(plans[14].reservedRescueTemplate).not.toBe('takeaway-bridge');

    // First 7 H5 beats receive 7 completely distinct reserved rescue templates (zero parallel collision, zero concept-spotlight/funnel-filter spam!)
    const firstSevenRescue = new Set(h5Plans.slice(0, 7).map((p) => p.reservedRescueTemplate));
    expect(firstSevenRescue.size).toBe(7);
    expect(firstSevenRescue.has('concept-spotlight')).toBe(false);
    expect(firstSevenRescue.has('funnel-filter')).toBe(false);

    // Parallel wave siblings MUST ban each other's reserved rescue templates!
    expect(plans[3].bannedDslTemplates).toContain(plans[1].reservedRescueTemplate);
    expect(plans[1].bannedDslTemplates).toContain(plans[3].reservedRescueTemplate);
  });

  it('detects existing visual signatures, bans already-used DSL templates, and enforces episode-wide anti-circle guard', () => {
    expect(detectSceneVisualSignature('<div></div>', 'dsl:concept-spotlight')).toContain('concept-spotlight');
    expect(
      detectSceneVisualSignature(
        '<div class="h5-split"><div class="mac-dot"></div><pre>BEGIN TRAN</pre><div>cards</div></div>',
        'ai-generated',
      ),
    ).toContain('cửa sổ code bên trái');

    const withUsed = c34Beats.map((b, idx) =>
      idx === 1
        ? { ...b, h5TemplateId: 'dsl:concept-spotlight', h5Html: '<div class="sp-wrap"></div>' }
        : idx === 5
          ? { ...b, h5TemplateId: 'dsl:steps-checklist', h5Html: '<div class="dsl-step-card"></div>' }
          : b,
    );

    const plans = planEpisodeVisualVariety(withUsed, ['dsl:swimlane-handoff']);
    expect(plans[3].bannedDslTemplates).toContain('concept-spotlight');
    expect(plans[3].bannedDslTemplates).toContain('steps-checklist');
    expect(plans[3].bannedDslTemplates).toContain('swimlane-handoff');
    expect(plans[3].reservedRescueTemplate).not.toBe('concept-spotlight');
    expect(plans[3].reservedRescueTemplate).not.toBe('steps-checklist');
    expect(plans[3].reservedRescueTemplate).not.toBe('swimlane-handoff');
    // Episode-wide anti-circle ban even 7 beats later (C6.1 beat_9 regression!)
    expect(plans[8].varietyPromptVi).toContain('CẤM TUYỆT ĐỐI VẼ HÌNH TRÒN LỚN');
  });

  it('permanently bans code-diff-terminal and IT/SQL jargon for non-tech disciplines (forbidTechBoxes: true)', () => {
    const cbdcBeats = [
      { id: 'beat_1', title: 'Mở đầu & Kết nối', narration: 'Chào các bạn...', visualMode: 'title-card' as const, sceneKind: 'concept-diagram' as const },
      { id: 'beat_2', title: 'Định nghĩa Tiền mặt Vật chất', narration: 'Tiền mặt vật chất là tiền giấy và tiền xu do NHTW phát hành.', visualMode: 'h5-scene' as const, sceneKind: 'concept-diagram' as const },
      { id: 'beat_3', title: 'Tiền trong Lưu thông', narration: 'Tiền bên ngoài NHTW do cư dân và không phải cư dân nắm giữ.', visualMode: 'h5-scene' as const, sceneKind: 'concept-diagram' as const },
      { id: 'beat_4', title: 'Phân loại Tiền gửi', narration: 'Tiền gửi có thể chuyển nhượng và tiền gửi khác tại NHTM.', visualMode: 'h5-scene' as const, sceneKind: 'concept-diagram' as const },
      { id: 'beat_5', title: 'Phân biệt Nghiệp vụ Phát hành', narration: 'Gia tăng tiền gửi của NHTM tại NHTW so với chuyển tiền in đúc vào kho.', visualMode: 'h5-scene' as const, sceneKind: 'comparison-vs' as const },
      { id: 'beat_6', title: 'Tính Ngang giá của Tiền gửi', narration: 'Tiền gửi chuyển đổi ngang giá 1:1 ra tiền mặt không bị phạt.', visualMode: 'h5-scene' as const, sceneKind: 'comparison-vs' as const },
      { id: 'beat_7', title: 'Hai Chức năng Cơ bản', narration: 'Trung gian trao đổi và dự trữ giá trị của tiền tệ.', visualMode: 'h5-scene' as const, sceneKind: 'concept-diagram' as const },
      { id: 'beat_8', title: 'Tổng kết & Cầu nối tập sau', narration: 'Tóm lược phân loại tiền tệ và chuẩn bị cho tập tiếp theo.', visualMode: 'h5-scene' as const, sceneKind: 'concept-diagram' as const },
    ];
    const plans = planEpisodeVisualVariety(cbdcBeats, [], { forbidTechBoxes: true });
    for (const p of plans) {
      expect(p.reservedRescueTemplate).not.toBe('code-diff-terminal');
      expect(p.bannedDslTemplates).toContain('code-diff-terminal');
      expect(p.varietyPromptVi).not.toMatch(/@@TRANCOUNT|Commit|Rollback|cửa sổ code macOS/i);
    }
  });

  it('preserves subject-specific learning tasks while retaining generic variety and cross-chapter rotation', () => {
    const ch1Plans = planEpisodeVisualVariety(c34Beats, [], {
      episodeOrdinal: 0,
    });
    const h5Ch1 = ch1Plans.slice(1);

    // Subject models may intentionally share a family; unrelated generic scenes still rotate.
    for (let i = 1; i < h5Ch1.length; i++) {
      if (!h5Ch1[i].teachingDesign?.engine && !h5Ch1[i-1].teachingDesign?.engine)
        expect(h5Ch1[i].simulationFamily).not.toBe(h5Ch1[i - 1].simulationFamily);
    }
    // Check actual learning representations instead of rewarding six unrelated family labels.
    expect(new Set(h5Ch1.map(p=>p.teachingDesign?.representation)).size).toBeGreaterThanOrEqual(6);
    expect(ch1Plans[6].teachingDesign?.operation).toBe('transaction-trace');
    expect(ch1Plans[11].teachingDesign?.operation).toBe('transaction-nesting');
    expect(ch1Plans[13].teachingDesign?.operation).toBe('transaction-checkpoint');

    // Hard Anti-Flowchart cap: live-flow-sankey <= 25% (max 3 of 15)
    const flowCount = h5Ch1.filter((p) => p.simulationFamily === 'live-flow-sankey').length;
    expect(flowCount).toBeLessThanOrEqual(3);

    // Every beat receives a teaching stageShell that pairs simulation + concise notes
    const uniqueShells = new Set(h5Ch1.map((p) => p.stageShell));
    expect(uniqueShells.size).toBeGreaterThanOrEqual(3);

    // Cross-chapter rotation: Chapter 2 shifts lead simulation families & accent mood away from Chapter 1
    const ch1LeadFams = h5Ch1.slice(0, 3).map((p) => p.simulationFamily);
    const ch2Plans = planEpisodeVisualVariety(c34Beats, [], {
      priorEpisodeFamilies: ch1LeadFams,
      episodeOrdinal: 1,
    });
    expect(ch2Plans[1].accentMoodVi).not.toBe(ch1Plans[1].accentMoodVi);
    const ch2LeadFams = ch2Plans.slice(1, 4).map((p) => p.simulationFamily);
    expect(ch2LeadFams).not.toEqual(ch1LeadFams);

    // Opening preset rotation never repeats the prior chapter's opening preset
    const open1 = pickRotatedOpeningPresetForSeries({ forbidTechBoxes: true, episodeOrdinal: 0 });
    const open2 = pickRotatedOpeningPresetForSeries({
      forbidTechBoxes: true,
      recentOpeningPresets: [open1],
      episodeOrdinal: 1,
    });
    expect(open2).not.toBe(open1);

    // Detects new MetaphorViz v2 visual signatures accurately
    expect(detectSceneVisualSignature('<script>MetaphorViz.nestedLayers("#s",{})</script>')).toContain('nestedLayers');
    expect(detectSceneVisualSignature('<script>MetaphorViz.gaugeMeter("#s",{})</script>')).toContain('gaugeMeter');
    expect(detectSceneVisualSignature('<script>MetaphorViz.splitArena("#s",{})</script>')).toContain('splitArena');
    expect(detectSceneVisualSignature('<script>MetaphorViz.entityFlow("#s",{})</script>')).toContain('entityFlow');

    // JIT Micro-Recipes stay discipline-pure (no SQL/code leakage for Banking/Economics)
    const financeDna = resolveChannelDna('Kinh tế & Tài chính', 'CBDC · C1.2 — Phân loại Tiền tệ');
    const cbdcPlans = planEpisodeVisualVariety(
      [
        { id: 'b1', title: 'Mở đầu', narration: 'Mở đầu bài giảng tiền tệ.', visualMode: 'title-card' },
        { id: 'b2', title: 'Phân tầng M0 M1 M2', narration: 'Tập con M0 nằm trong M1 nằm trong M2.', visualMode: 'h5-scene', simulationFamily: 'layered-cutaway' },
        { id: 'b3', title: 'Ngân hàng và Thanh khoản', narration: 'Mức độ thanh khoản tăng từ thấp lên cao.', visualMode: 'h5-scene', simulationFamily: 'metric-chart-gauge' },
        { id: 'b4', title: 'Nghiệp vụ tài khoản', narration: 'Ví dụ cụ thể chuyển đổi tiền gửi.', visualMode: 'h5-scene', simulationFamily: 'interactive-workbench' },
      ],
      [],
      { forbidTechBoxes: financeDna.forbidTechBoxes },
    );
    const rNested = buildJustInTimeMicroRecipe(cbdcPlans[1], financeDna, 'm0 m1 m2');
    const rGauge = buildJustInTimeMicroRecipe(cbdcPlans[2], financeDna, 'thanh khoản');
    const rWork = buildJustInTimeMicroRecipe(cbdcPlans[3], financeDna, 'nghiệp vụ tiền gửi');
    expect(cbdcPlans[1].teachingDesign?.representation).toBe('parts-in-context');
    expect(rNested).toContain('data-learning-model');
    expect(rNested).not.toMatch(/codeWalkthrough|query\.sql/i);
    expect(rGauge).toContain('MetaphorViz.gaugeMeter');
    expect(rWork).not.toMatch(/codeWalkthrough|tableSim|query\.sql/i);
  });

  it('wires SimViz & ThreeViz v2 Architecture 3D recipes into JIT micro-recipes and VENDOR_REGISTRY auto-detection', async () => {
    const { resolveRequiredVendorSpecs } = await import('@/core/vendor-registry');
    const { VISUAL_ART_STYLES, buildVisualArtStyleSkinCss } = await import('@/core/style-palettes');

    // Vendor auto-detection picks up SimViz & ThreeLoaders automatically
    const simVendors = resolveRequiredVendorSpecs('<script>SimViz.isoStack("#stage", {});</script>');
    expect(simVendors.map((v) => v.id)).toContain('sim');
    const loaderVendors = resolveRequiredVendorSpecs('<script>ThreeLoaders.parseOBJ(txt); ThreeViz.loadModel("#s", {});</script>');
    expect(loaderVendors.map((v) => v.id)).toContain('three');
    expect(loaderVendors.map((v) => v.id)).toContain('three-loaders');

    // New University of Architecture STYLE.md presets exist and emit surface CSS
    const styleIds = VISUAL_ART_STYLES.map((s) => s.id);
    expect(styleIds).toContain('edu-arch-massing');
    expect(styleIds).toContain('edu-chalkboard');
    expect(styleIds).toContain('edu-case-dossier');
    expect(buildVisualArtStyleSkinCss('edu-arch-massing')).toContain('#0B0D12');
    expect(buildVisualArtStyleSkinCss('edu-chalkboard')).toContain('#1B342B');
    expect(buildVisualArtStyleSkinCss('edu-case-dossier')).toContain('#0B0C0E');
    expect(buildVisualArtStyleSkinCss('isometric-3d')).toContain('#F2ECE0');

    // JIT Micro-Recipes inject SimViz & ThreeViz v2 for Architecture / Pipeline / Population topics
    const archDna = resolveChannelDna('Kiến trúc & Xây dựng', 'Quy hoạch Đô thị & Mặt cắt Nắng gió');
    const archPlans = planEpisodeVisualVariety(
      [
        { id: 'b1', title: 'Mở đầu', narration: 'Tổng quan quy hoạch.', visualMode: 'title-card' },
        { id: 'b2', title: 'Sa bàn Khối trắng & Nắng gió', narration: 'Nghiên cứu khối tích công trình và góc nắng đô thị.', visualMode: 'h5-scene', simulationFamily: 'layered-cutaway' },
        { id: 'b3', title: 'Tỷ lệ Dân số Đô thị', narration: 'So sánh phân bố dân số và tỷ lệ mật độ cư dân theo khu vực.', visualMode: 'h5-scene', simulationFamily: 'metric-chart-gauge' },
        { id: 'b4', title: 'Quy trình Tuyến Metro Đô thị', narration: 'Trạm tuyến quy trình di chuyển giữa các nhánh hạ tầng.', visualMode: 'h5-scene', simulationFamily: 'live-flow-sankey' },
      ],
      [],
      { forbidTechBoxes: archDna.forbidTechBoxes },
    );
    const rArch3d = buildJustInTimeMicroRecipe(archPlans[1], archDna, 'sa bàn khối trắng kiến trúc nắng mặt cắt 3d');
    const rPop = buildJustInTimeMicroRecipe(archPlans[2], archDna, 'tỷ lệ dân số mật độ cư dân');
    const rMetro = buildJustInTimeMicroRecipe(archPlans[3], archDna, 'tuyến metro trạm quy trình hạ tầng');
    expect(rArch3d).toContain('ThreeViz.whiteMassingStage');
    expect(rPop).toContain('SimViz.isotypeGrid');
    expect(rMetro).toContain('SimViz.metroMap');
  });

  it('eliminates A-B-A-B shell ping-pong (5-shell 3-beat window), fingerprints SimViz/ThreeViz engines, filters JIT recipes, and enforces post-gen anti-repetition guard', async () => {
    const {
      auditH5VarietyCompliance,
      enforceStageShellInHtml,
      extractUsedSimEngines,
    } = await import('@/core/episode-visual-variety');

    // 1) 16-beat lecture MUST achieve >= 4 distinct stage shells with ZERO adjacent shell repeats & ZERO A-B-A-B ping-pong!
    const plans = planEpisodeVisualVariety(c34Beats, [], { episodeOrdinal: 0 });
    const h5Plans = plans.slice(1);
    const uniqueShells = new Set(h5Plans.map((p) => p.stageShell));
    expect(uniqueShells.size).toBeGreaterThanOrEqual(4);
    expect(uniqueShells.has('notes-top-sim-bottom')).toBe(true);
    for (let i = 1; i < h5Plans.length; i++) {
      // A subject-specific working canvas can recur; the global shell quota must not
      // turn a transaction/savepoint into an unrelated gauge or metaphor.
      if (h5Plans[i].teachingDesign?.engine || h5Plans[i-1].teachingDesign?.engine) continue;
      expect(h5Plans[i].stageShell).not.toBe(h5Plans[i - 1].stageShell);
      if (i >= 2 && !h5Plans[i-2].teachingDesign?.engine && h5Plans[i].stageShell !== 'split-contrast-arena') {
        expect(h5Plans[i].stageShell).not.toBe(h5Plans[i - 2].stageShell);
      }
    }

    // 2) Engine fingerprinting recognizes SimViz, ThreeViz, WhiteboardViz, CivilViz + data-shell
    const isoHtml = '<div class="h5-stage" data-shell="sim-left-notes-right"><script>SimViz.isoStack("#s", {});</script></div>';
    expect(extractUsedSimEngines(isoHtml)).toEqual(['SimViz.isoStack']);
    expect(detectSceneVisualSignature(isoHtml)).toContain('SimViz.isoStack');
    expect(detectSceneVisualSignature(isoHtml)).toContain('sim-left-notes-right');
    expect(extractUsedSimEngines('<script>ThreeViz.whiteMassingStage("#s", {});</script>')).toEqual(['ThreeViz.whiteMassingStage']);
    expect(extractUsedSimEngines('<script>WhiteboardViz.sketchFlow("#s", {});</script>')).toEqual(['WhiteboardViz.sketchFlow']);

    // 3) Already-rendered beat using SimViz.isoStack forces subsequent beat's forbiddenSimEngines & strips it from JIT recipe!
    const withIsoUsed = [
      { id: 'b1', title: 'Mở đầu', narration: 'Intro', visualMode: 'title-card' as const },
      { id: 'b2', title: 'Phân tầng hệ thống', narration: 'Cấu trúc 3 tầng', visualMode: 'h5-scene' as const, simulationFamily: 'layered-cutaway' as const, h5Html: isoHtml },
      { id: 'b3', title: 'Phân tầng tiếp theo', narration: 'Lớp bảo vệ tiếp theo', visualMode: 'h5-scene' as const, simulationFamily: 'layered-cutaway' as const },
    ];
    const nextPlans = planEpisodeVisualVariety(withIsoUsed);
    expect(nextPlans[2].forbiddenSimEngines).toContain('SimViz.isoStack');
    expect(nextPlans[2].preferredSimEngine).not.toBe('SimViz.isoStack');
    const dna = resolveChannelDna('CNTT', 'Kiến trúc');
    const jit = buildJustInTimeMicroRecipe(nextPlans[2], dna, 'phân tầng lớp bảo vệ');
    expect(jit).not.toContain('const viz = SimViz.isoStack(');

    // 4) Zero-token enforceStageShellInHtml rewrites drifted data-shell deterministically
    const driftedHtml = '<div class="h5-stage" data-shell="sim-right-notes-left"><div class="h5-body"><div class="h5-sim-pane"></div><div class="h5-notes-pane"></div></div></div>';
    const fixedHtml = enforceStageShellInHtml(driftedHtml, { ...nextPlans[2], stageShell: 'notes-top-sim-bottom' });
    expect(fixedHtml).toContain('data-shell="notes-top-sim-bottom"');

    // 5) Zero-token auditH5VarietyCompliance catches disobedient duplicate engine calls & giant circles
    const dupRes = auditH5VarietyCompliance(isoHtml, nextPlans[2]);
    expect(dupRes.ok).toBe(false);
    expect(dupRes.violations[0]).toContain('SimViz.isoStack');
    const cleanRes = auditH5VarietyCompliance('<div class="h5-stage"><script>MetaphorViz.nestedLayers("#s", {});</script></div>', nextPlans[2]);
    expect(cleanRes.ok).toBe(true);
  });

  it('never collapses multi-node diagrams (2-tier CBDC flow, 4-lane Swimlane, ERD, Closed Loop, Decision Tree) into split-contrast-arena 2-box comparisons', () => {
    const diagramBeats = [
      {
        id: 'dg_cbdc',
        title: 'Sơ Đồ Lưu Thông CBDC Hai Tầng: Phát Hành, Phân Phối Ví & Đối Soát',
        narration: 'NHTW phát hành tiền số gốc qua NHTM định danh cấp ví cho công chúng và đối soát về sổ cái.',
        visualMode: 'diagram-2d' as const,
        sceneKind: 'concept-diagram' as const,
      },
      {
        id: 'dg_swim',
        title: 'Sơ Đồ Swimlane 4 Làn Bàn Giao: Đối Chiếu Ba Chiều PO – GRN – Hóa Đơn',
        narration: 'Bộ phận sử dụng lập PR, phòng thu mua phát hành PO, kho lập GRN và kế toán đối chiếu khớp ba chiều.',
        visualMode: 'diagram-2d' as const,
        sceneKind: 'swimlane-process' as const,
      },
      {
        id: 'dg_erd',
        title: 'Sơ Đồ Liên Bảng ERD & Rẽ Nhánh Trigger',
        narration: 'Trigger tự động đối chiếu sĩ số hiện tại; ngược lại nếu vượt trần thì Rollback.',
        visualMode: 'diagram-2d' as const,
        sceneKind: 'architecture-flow' as const,
      },
      {
        id: 'dg_loop',
        title: 'Sơ Đồ Vòng Lặp Khép Kín 5 Bước: Đường Huyết & Insulin',
        narration: 'Vòng lặp điều hòa ngược âm tính kéo đường huyết về chuẩn rồi khóa dòng tiết hormone.',
        visualMode: 'diagram-2d' as const,
        sceneKind: 'concept-diagram' as const,
      },
    ];
    for (const b of diagramBeats) {
      const [plan] = planEpisodeVisualVariety([b]);
      expect(plan.sceneArchetype, `Expected ${b.id} not to collapse into split-arena-contrast`).not.toBe('split-arena-contrast');
      expect(plan.stageShell, `Expected ${b.id} not to use split-contrast-arena`).not.toBe('split-contrast-arena');
      expect(plan.simulationFamily, `Expected ${b.id} not to use dramatic-split-contrast`).not.toBe('dramatic-split-contrast');
    }
  });

  it('routes 3D structural cutaways, 3D sun-shadow massing, 3D DNA helix, array sorting, and code stepping accurately without 2D hijack while blocking 3D on non-spatial beats', () => {
    // 1. 3D 4-story high-rise structural cutaway mentioning "BTCT" -> ThreeViz.explodedArch (NOT 2D single-beam CivilViz.rebarSection!)
    const [explodedPlan] = planEpisodeVisualVariety([
      {
        id: 'sim_arch',
        title: 'Bóc Tách Không Gian 3D Bốn Tầng Kết Cấu Chịu Lực Nhà Cao Tầng',
        narration: 'Tách rời 4 tầng kết cấu từ mái giàn không gian, sàn BTCT dự ứng lực nhịp 12 m, khung cột lõi vách xuống đài móng bè.',
        visualMode: 'h5-scene' as const,
        sceneKind: 'simulation-3d' as const,
        simulationFamily: 'layered-cutaway' as const,
      },
    ]);
    expect(explodedPlan.preferredSimEngine).toBe('ThreeViz.explodedArch');

    // 2. 3D urban sun-shadow white massing mentioning "khoảng lùi nắng" -> ThreeViz.whiteMassingStage (NOT 2D parcel InteriorViz.lotSetback!)
    const [sunPlan] = planEpisodeVisualVariety([
      {
        id: 'sim_sun',
        title: 'Mô Phỏng Sa Bàn Khối Trắng 3D: Quỹ Đạo Mặt Trời & Bóng Đổ Tổ Hợp Cao Ốc',
        narration: 'Vùng bóng đổ của tháp trung tâm quét qua sân trong từ 06:30 đến 17:30 giúp tối ưu khoảng lùi đón nắng.',
        visualMode: 'h5-scene' as const,
        sceneKind: 'simulation-3d' as const,
        simulationFamily: 'layered-cutaway' as const,
      },
    ]);
    expect(sunPlan.preferredSimEngine).toBe('ThreeViz.whiteMassingStage');

    // 3. 3D DNA double helix mentioning "phân tử ADN" -> ThreeViz.helixStructure (NOT 2D Benzene ChemViz.molecule!)
    const [dnaPlan] = planEpisodeVisualVariety([
      {
        id: 'sim_dna',
        title: 'Mô Phỏng Chuỗi Xoắn Kép 3D Phân Tử ADN & Cặp Bazơ A–T, G–X',
        narration: 'Phân tử ADN gồm hai mạch đường photphat xoắn kép ba chiều nối qua các bậc thang cặp bazơ A liên kết T và G liên kết X.',
        visualMode: 'h5-scene' as const,
        sceneKind: 'simulation-3d' as const,
        simulationFamily: 'causal-timeline' as const,
      },
    ]);
    expect(dnaPlan.preferredSimEngine).toBe('ThreeViz.helixStructure');

    // 4. Array sorting comparison & swap -> AlgoViz.arraySort, and step-by-step binary search -> AlgoViz.codeStepper
    const [sortPlan] = planEpisodeVisualVariety([
      {
        id: 'sim_sort',
        title: 'Mô Phỏng Từng Bước So Sánh Cặp Kề & Hoán Đổi Nghịch Thế Sắp Xếp Mảng',
        narration: 'Bật sáng hai phần tử kề nhau để so sánh và hoán đổi đưa mảng về thứ tự tăng dần.',
        visualMode: 'h5-scene' as const,
        sceneKind: 'algo-code' as const,
        simulationFamily: 'interactive-workbench' as const,
      },
    ]);
    expect(sortPlan.preferredSimEngine).toBe('AlgoViz.arraySort');

    const [stepperPlan] = planEpisodeVisualVariety([
      {
        id: 'sim_step',
        title: 'Chạy Từng Dòng binary_search & Theo Dõi Biến low, high, mid',
        narration: 'Thực thi từng dòng hàm tìm kiếm nhị phân và cập nhật bảng theo dõi biến.',
        visualMode: 'h5-scene' as const,
        sceneKind: 'algo-code' as const,
        simulationFamily: 'interactive-workbench' as const,
      },
    ]);
    expect(stepperPlan.preferredSimEngine).toBe('AlgoViz.codeStepper');

    // 5. Non-spatial topic (Pomodoro / Time Management) MUST still strictly ban all ThreeViz.* 3D engines!
    const [pomodoroPlan] = planEpisodeVisualVariety([
      {
        id: 'pomo',
        title: 'Phương Pháp Pomodoro: Chu Kỳ Tập Trung 25 Phút & Nghỉ Ngắn 5 Phút',
        narration: 'Chia thời gian làm việc thành các phiên 25 phút tập trung cao độ xen kẽ 5 phút nghỉ.',
        visualMode: 'h5-scene' as const,
        sceneKind: 'concept-diagram' as const,
      },
    ]);
    expect(pomodoroPlan.forbiddenSimEngines).toContain('ThreeViz.explodedArch');
    expect(pomodoroPlan.forbiddenSimEngines).toContain('ThreeViz.whiteMassingStage');
    expect(pomodoroPlan.forbiddenSimEngines).toContain('ThreeViz.helixStructure');

    // 6. auditH5SceneQuality rejects additive SVG <g transform="translate(X0, 0)"> + GSAP .to("#bar", { x: X1 }) double-offset bug!
    const badDoubleOffsetHtml = `<!DOCTYPE html><html><body>
      <div class="h5-stage"><svg viewBox="0 0 640 340">
        <g id="bar-0" transform="translate(95, 0)"><rect x="-32" y="150" width="64" height="110" fill="#1E293B"/></g>
        <g id="bar-1" transform="translate(205, 0)"><rect x="-32" y="200" width="64" height="60" fill="#1E293B"/></g>
      </svg></div>
      <script>
        const tl = gsap.timeline({ paused: true });
        tl.to("#bar-0", { x: 205, duration: 0.3 }).to("#bar-1", { x: 95, duration: 0.3 });
        window.__seek = function(p) { tl.progress(p); };
      </script></body></html>`;
    const qualityRes = auditH5SceneQuality(badDoubleOffsetHtml);
    expect(qualityRes.ok).toBe(false);
    expect(qualityRes.errors.some((e) => e.includes('cộng dồn tọa độ SVG + GSAP'))).toBe(true);
  });

  it('routes Batch 2 Sim3D domains (3D LEO/MEO satellites, 3D cable cutaway, 3D live section cut, BioMed synapse/membrane with "phân tử", Bohr atom, and multi-agent crowd sim) without hijacks', () => {
    // 1. Synapse & Cell Membrane mentioning "phân tử" MUST route to BioMedViz.synapse / BioMedViz.cellMembrane (NOT ChemViz.molecule!)
    const [synapsePlan] = planEpisodeVisualVariety([
      {
        id: 'sim_syn',
        title: 'Mô Phỏng Dẫn Truyền Xung Thần Kinh & Giải Phóng Túi Dopamine Qua Khe Synapse',
        narration: 'Túi xináp xuất bào giải phóng các phân tử chất dẫn truyền thần kinh Dopamine vượt qua khe Synapse gắn vào thụ thể.',
        visualMode: 'h5-scene',
        sceneKind: 'biomed-anatomy',
        simulationFamily: 'live-flow-sankey',
      },
    ]);
    expect(synapsePlan.preferredSimEngine).toBe('BioMedViz.synapse');

    const [membranePlan] = planEpisodeVisualVariety([
      {
        id: 'sim_mem',
        title: 'Mô Phỏng Màng Tế Bào Lớp Kép Phospholipid & Cổng Kênh Ion Xuyên Màng',
        narration: 'Phân tử nước và ion đi qua kênh protein xuyên màng mà không bị đuôi kỵ nước phospholipid cản trở.',
        visualMode: 'h5-scene',
        sceneKind: 'biomed-anatomy',
        simulationFamily: 'layered-cutaway',
      },
    ]);
    expect(membranePlan.preferredSimEngine).toBe('BioMedViz.cellMembrane');

    // 2. 3D LEO/MEO satellite constellation -> ThreeViz.orbitalSystem, 3D cable -> ThreeViz.cylinderCutaway, 3D section cut -> ThreeViz.sectionCut
    const [satPlan] = planEpisodeVisualVariety([
      {
        id: 'sim_sat',
        title: 'Mô Phỏng Không Gian 3D Chòm Sao Vệ Tinh Quỹ Đạo Thấp LEO & MEO',
        narration: 'Các vệ tinh quỹ đạo thấp LEO và quỹ đạo trung bình MEO quay quanh quả cầu Trái Đất.',
        visualMode: 'h5-scene',
        sceneKind: 'simulation-3d',
        simulationFamily: 'physical-metaphor',
      },
    ]);
    expect(satPlan.preferredSimEngine).toBe('ThreeViz.orbitalSystem');

    const [cablePlan] = planEpisodeVisualVariety([
      {
        id: 'sim_cab',
        title: 'Mặt Cắt Trụ Đồng Tâm 3D Cáp Quang Biển 4 Lớp Mở Góc 270°',
        narration: 'Cấu tạo bốn lớp đồng tâm của tuyến cáp quang biển từ lõi sợi quang đến vỏ HDPE.',
        visualMode: 'h5-scene',
        sceneKind: 'simulation-3d',
        simulationFamily: 'layered-cutaway',
      },
    ]);
    expect(cablePlan.preferredSimEngine).toBe('ThreeViz.cylinderCutaway');

    const [secPlan] = planEpisodeVisualVariety([
      {
        id: 'sim_sec',
        title: 'Mặt Cắt Sống 3D (Live Section Cut): Mặt Phẳng Cắt Quét Lộ Lõi Giao Thông',
        narration: 'Mặt phẳng cắt không gian 3D hạ dần bóc vỏ bao che lộ lõi giao thông đứng.',
        visualMode: 'h5-scene',
        sceneKind: 'simulation-3d',
        simulationFamily: 'layered-cutaway',
      },
    ]);
    expect(secPlan.preferredSimEngine).toBe('ThreeViz.sectionCut');

    // 3. Multi-Agent behavioral crowd simulation -> SimViz.agentSim
    const [agentPlan] = planEpisodeVisualVariety([
      {
        id: 'sim_ag',
        title: 'Mô Phỏng Đám Đông Tác Tử Chuyển Dịch Hành Vi Thanh Toán (Tiền Mặt → Ví Số)',
        narration: 'Tỷ trọng tiền mặt truyền thống giảm từ 72% xuống 22% khi quần thể tác tử chuyển sang Ví điện tử.',
        visualMode: 'h5-scene',
        sceneKind: 'simulation-math',
        simulationFamily: 'metric-chart-gauge',
      },
    ]);
    expect(agentPlan.preferredSimEngine).toBe('SimViz.agentSim');
  });

  it('routes all 6 PhysicsViz electronics & vector mechanics engines cleanly and never confuses Vietnamese "cầu hồi tiếp" with "cầu H"', () => {
    // 1. Non-Inverting Op-Amp mentioning "cầu hồi tiếp" MUST route to PhysicsViz.opAmp, NEVER PhysicsViz.hBridge!
    const [opAmpPlan] = planEpisodeVisualVariety([
      {
        id: 'phy_op',
        title: 'Mạch Khuếch Đại Op-Amp Không Đảo: V_in Vào Cửa (+), Cầu Hồi Tiếp R_f & R₁',
        narration: 'Cửa âm nhận hồi tiếp từ cầu hồi tiếp điện trở 30kΩ và 10kΩ cho hệ số khuếch đại đồng pha Av = 4.',
        visualMode: 'h5-scene',
        sceneKind: 'circuit-physics',
        simulationFamily: 'physical-metaphor',
      },
    ]);
    expect(opAmpPlan.preferredSimEngine).toBe('PhysicsViz.opAmp');
    expect(opAmpPlan.recommendedTools[0]).toBe('PhysicsViz.opAmp');

    // 2. Genuine H-Bridge motor reversal -> PhysicsViz.hBridge
    const [hbPlan] = planEpisodeVisualVariety([
      {
        id: 'phy_hb',
        title: 'Mạch Cầu H (H-Bridge) Đảo Chiều Quay Động Cơ Một Chiều',
        narration: 'Kích mở cặp van chéo Q1 và Q4 trên mạch cầu H 12V.',
        visualMode: 'h5-scene',
        sceneKind: 'circuit-physics',
        simulationFamily: 'physical-metaphor',
      },
    ]);
    expect(hbPlan.preferredSimEngine).toBe('PhysicsViz.hBridge');

    // 3. Buck Converter mentioning MOSFET PWM -> PhysicsViz.buckConverter (NOT mosfetSwitch!)
    const [buckPlan] = planEpisodeVisualVariety([
      {
        id: 'phy_buck',
        title: 'Mạch Nguồn Xung Hạ Áp DC–DC Buck Converter 24V → 5V',
        narration: 'Khóa bán dẫn MOSFET băm xung PWM kết hợp cuộn cảm L = 100μH và diode Schottky.',
        visualMode: 'h5-scene',
        sceneKind: 'circuit-physics',
        simulationFamily: 'physical-metaphor',
      },
    ]);
    expect(buckPlan.preferredSimEngine).toBe('PhysicsViz.buckConverter');

    // 4. Hyphenated Vietnamese "véc-tơ lực" & inclined plane -> PhysicsViz.vectorDiagram
    const [vecPlan] = planEpisodeVisualVariety([
      {
        id: 'phy_vec',
        title: 'Giản Đồ Véc-tơ Lực Vật Trượt Trên Mặt Phẳng Nghiêng Góc 30°',
        narration: 'Phân tích trọng lực P, phản lực pháp tuyến N và lực ma sát trượt.',
        visualMode: 'h5-scene',
        sceneKind: 'circuit-physics',
        simulationFamily: 'physical-metaphor',
      },
    ]);
    expect(vecPlan.preferredSimEngine).toBe('PhysicsViz.vectorDiagram');
  });

  it('routes Stage 2 Architecture, Civil Highway & Offline .OBJ/.STL/.GLB 3D CAD engines accurately without cross-hijacking', () => {
    // 1. Townhouse open-plan 1F floor plan mentioning "Sân trước" & "5m × 15m" MUST route to InteriorViz.floorPlan, NOT InteriorViz.lotSetback!
    const [fpTownhouse] = planEpisodeVisualVariety([
      {
        id: 'arc_fp1',
        title: 'Mặt Bằng Tổ Chức Không Gian Liên Hoàn Tầng 1 Nhà Phố 5m × 15m',
        narration: 'Từ sân trước đệm xanh qua phòng khách liên hoàn, lõi thang giếng trời giữa nhà tới khu bếp ăn và sân sau.',
        visualMode: 'h5-scene',
        sceneKind: 'swimlane-process',
        simulationFamily: 'layered-cutaway',
      },
    ]);
    expect(fpTownhouse.preferredSimEngine).toBe('InteriorViz.floorPlan');

    // 2. Living room 1:50 ergonomic layout mentioning "khoảng lùi ghế đơn" MUST route to InteriorViz.floorPlan, NOT InteriorViz.lotSetback!
    const [fpLiving] = planEpisodeVisualVariety([
      {
        id: 'arc_fp2',
        title: 'Bố Trí Mặt Bằng Phòng Khách Tỷ Lệ 1:50 & Khoảng Cách Nhân Trắc Học Sofa – Bàn Trà',
        narration: 'Khoảng lùi ghế đơn 760 mm và hành lang giao thông chính ≥ 900 mm.',
        visualMode: 'h5-scene',
        sceneKind: 'swimlane-process',
        simulationFamily: 'layered-cutaway',
      },
    ]);
    expect(fpLiving.preferredSimEngine).toBe('InteriorViz.floorPlan');

    // 3. Genuine parcel density & lot setback -> InteriorViz.lotSetback
    const [lotPlan] = planEpisodeVisualVariety([
      {
        id: 'arc_lot',
        title: 'Mật Độ Xây Dựng Tối Đa 80% & Khoảng Lùi Sân Thoáng Trên Lô Đất 5m × 15m = 75 m²',
        narration: 'Khối xây dựng chiếm 60 m², chừa thoáng 15 m² sân trước và sân sau.',
        visualMode: 'h5-scene',
        sceneKind: 'comparison-vs',
        simulationFamily: 'layered-cutaway',
      },
    ]);
    expect(lotPlan.preferredSimEngine).toBe('InteriorViz.lotSetback');

    // 4. Offline Wavefront .OBJ / .STL / .GLB CAD model -> ThreeViz.loadModel + alias normalization
    const [cadPlan] = planEpisodeVisualVariety([
      {
        id: 'arc_obj',
        title: 'Nạp Tệp Mô Hình CAD 3D Wavefront .OBJ Khung Thép Nhà Công Nghiệp Từ Revit',
        narration: 'Giữ nguyên các nhóm đối tượng hình học .OBJ để tự động chuẩn hóa tỷ lệ và bóc tách kiểm tra liên kết.',
        visualMode: 'h5-scene',
        sceneKind: 'architecture-flow',
        simulationFamily: 'layered-cutaway',
      },
    ]);
    expect(cadPlan.preferredSimEngine).toBe('ThreeViz.loadModel');
    for (const format of ['STL','OBJ','GLB']) {
      const [model] = planEpisodeVisualVariety([{id:'file',title:'Thể tích khối kín từ tệp '+format,
        narration:'Quan sát khối hộp và kiểm tra các mặt đã ghép kín.',visualMode:'h5-scene'}]);
      expect(model.preferredSimEngine).toBe('ThreeViz.loadModel');
    }
    const [cpp] = planEpisodeVisualVariety([{id:'cpp',title:'Thư viện STL trong C++',
      narration:'Duyệt vector bằng iterator.',visualMode:'h5-scene'}]);
    expect(cpp.preferredSimEngine).not.toBe('ThreeViz.loadModel');

    expect(normalizeEngineHint('ThreeLoaders.parseOBJ')).toBe('ThreeViz.loadModel');

    // 5. Mountain highway superelevation & LRV material moodboard -> CivilViz.roadSection & InteriorViz.materialBoard
    const [roadPlan] = planEpisodeVisualVariety([
      {
        id: 'arc_road',
        title: 'Mặt Cắt Ngang Áo Đường Ô Tô Miền Núi Bố Trí Độ Dốc Siêu Cao Một Mái e_sc = 6,0%',
        narration: 'Cân bằng lực trượt ly tâm và dẫn nước mặt bê tông nhựa về rãnh biên.',
        visualMode: 'h5-scene',
        sceneKind: 'architecture-flow',
        simulationFamily: 'layered-cutaway',
      },
    ]);
    expect(roadPlan.preferredSimEngine).toBe('CivilViz.roadSection');

    const [matPlan] = planEpisodeVisualVariety([
      {
        id: 'arc_mat',
        title: 'Bảng Phối Hợp Vật Liệu Nội Thất Japandi & Hệ Số Phản Xạ Sáng LRV',
        narration: 'Gỗ sồi mờ LRV 42%, đá terrazzo kem LRV 74% và vải linen thô tiêu âm.',
        visualMode: 'h5-scene',
        sceneKind: 'matrix-2x2',
        simulationFamily: 'layered-cutaway',
      },
    ]);
    expect(matPlan.preferredSimEngine).toBe('InteriorViz.materialBoard');
  });

  it('routes Stage 3 Fine Arts SketchViz & Graphic/UI DesignViz engines accurately without cross-hijacking', () => {
    // 1. 60-30-10 mentioning WCAG contrast MUST route to DesignViz.palette603010, NOT DesignViz.wcagContrast!
    const [p603010] = planEpisodeVisualVariety([
      {
        id: 'art_603010',
        title: 'Quy Tắc Phối Màu 60–30–10 Trong Giao Diện UI Design System',
        narration: '60% màu nền chủ đạo, 30% khung bổ trợ và 10% nút nhấn CTA đạt độ tương phản màu WCAG AA.',
        visualMode: 'h5-scene',
        sceneKind: 'matrix-2x2',
      },
    ]);
    expect(p603010.preferredSimEngine).toBe('DesignViz.palette603010');

    // 2. Modular Typography Scale mentioning 1,618 ratio MUST route to DesignViz.typeGrid, NOT SketchViz.drawGoldenRatio!
    const [pTypeGrid] = planEpisodeVisualVariety([
      {
        id: 'art_type',
        title: 'Thang Tỷ Lệ Chữ Modular Scale (1,618 & 1,250) Và Giải Phẫu Chữ Baseline',
        narration: 'Nhân cỡ gốc 16px theo thang tỷ lệ chữ nhất quán trên lưới cột.',
        visualMode: 'h5-scene',
        sceneKind: 'architecture-flow',
      },
    ]);
    expect(pTypeGrid.preferredSimEngine).toBe('DesignViz.typeGrid');

    // 3. Le Corbusier Modulor mentioning desk height 0,75m MUST route to SketchViz.drawHumanScale, NOT InteriorViz.floorPlan!
    const [pModulor] = planEpisodeVisualVariety([
      {
        id: 'art_modulor',
        title: 'Thước Tỷ Lệ Người Modulor Le Corbusier: Mốc Rốn 1,13 m, Đứng 1,75 m & Tầm Tay Với 2,16 m',
        narration: 'Quy chiếu cao độ mặt bàn 0,75 m và kệ tủ nhân trắc học theo tỷ lệ con người.',
        visualMode: 'h5-scene',
        sceneKind: 'architecture-flow',
      },
    ]);
    expect(pModulor.preferredSimEngine).toBe('SketchViz.drawHumanScale');

    // 4. Split-Complementary Color Wheel, WCAG Contrast, Golden Spiral & Perspective Box
    const [pWheel] = planEpisodeVisualVariety([
      {
        id: 'art_wheel',
        title: 'Hòa Sắc Bổ Túc Xen Kẽ Split-Complementary (150° & 210°) Trên Bánh Xe Màu 12 Cung',
        narration: 'Đối chiếu thông số RGB màn hình và mực in CMYK.',
        visualMode: 'h5-scene',
        sceneKind: 'comparison-vs',
      },
    ]);
    expect(pWheel.preferredSimEngine).toBe('DesignViz.colorWheel');

    const [pWcag] = planEpisodeVisualVariety([
      {
        id: 'art_wcag',
        title: 'Kiểm Định Tỷ Lệ Tương Phản Màu Chữ W3C WCAG 2.1 (AAA ≥ 7,0:1 & AA ≥ 4,5:1)',
        narration: 'Loại bỏ các cặp màu dưới 3,0:1 bị lỗi FAIL trên màn hình di động.',
        visualMode: 'h5-scene',
        sceneKind: 'comparison-vs',
      },
    ]);
    expect(pWcag.preferredSimEngine).toBe('DesignViz.wcagContrast');

    const [pGolden] = planEpisodeVisualVariety([
      {
        id: 'art_phi',
        title: 'Phác Thảo Bố Cục Tỷ Lệ Vàng φ = 1,618 & Dãy Ô Vuông Fibonacci',
        narration: 'Đường xoắn ốc vàng dẫn ánh nhìn hội tụ vào tâm điểm nghệ thuật.',
        visualMode: 'h5-scene',
        sceneKind: 'swimlane-process',
      },
    ]);
    expect(pGolden.preferredSimEngine).toBe('SketchViz.drawGoldenRatio');

    const [pPersp] = planEpisodeVisualVariety([
      {
        id: 'art_persp',
        title: 'Ký Họa Phối Cảnh Một Điểm Tụ (VP Trung Tâm Trên Đường Chân Trời HL)',
        narration: 'Toàn bộ tia gióng chiều sâu hội tụ về một điểm tụ duy nhất ngang tầm mắt.',
        visualMode: 'h5-scene',
        sceneKind: 'architecture-flow',
      },
    ]);
    expect(pPersp.preferredSimEngine).toBe('SketchViz.drawPerspectiveBox');
  });

  it('routes Stage 3B Advanced Fine-Arts, Chiaroscuro, Composition, S-Curve Bézier, CMF & 3D Studio Kelvin engines without cross-domain hijacking', () => {
    // 1. Cubic S-Curve Bézier MUST route to DesignViz.bezierLab, NOT ProjectViz.evmCurve ("đường cong chữ S")!
    const [pSCurve] = planEpisodeVisualVariety([
      {
        id: 'art3b_scurve',
        title: 'Đường Cong Chữ S Bézier Có Điểm Uốn & Kỹ Thuật Kéo Hai Tay Đòn Ngược Hướng Trong Thiết Kế Logo',
        narration: 'Đặt điểm neo cực trị để De Casteljau sinh điểm uốn mượt.',
        visualMode: 'h5-scene',
        sceneKind: 'swimlane-process',
      },
    ]);
    expect(pSCurve.preferredSimEngine).toBe('DesignViz.bezierLab');

    // 2. Pharmaceutical packaging WCAG mentioning "liều dùng" MUST route to DesignViz.wcagContrast, NOT BioMedViz.pkCurve!
    const [pPharmaWcag] = planEpisodeVisualVariety([
      {
        id: 'art3b_pharma',
        title: 'Kiểm Định Tương Phản Màu Chữ WCAG AAA Trên Nhãn Bao Bì Dược Phẩm: Chống Nhầm Lẫn Liều Dùng',
        narration: 'Đảm bảo tỷ lệ tương phản ≥ 7,0:1 cho người cao tuổi.',
        visualMode: 'h5-scene',
        sceneKind: 'comparison-vs',
      },
    ]);
    expect(pPharmaWcag.preferredSimEngine).toBe('DesignViz.wcagContrast');

    // 3. 3D Studio Kelvin Color-Temperature Lighting MUST route to InteriorViz.lighting3d, NOT DesignViz.colorWheel!
    const [pKelvin] = planEpisodeVisualVariety([
      {
        id: 'art3b_kelvin',
        title: 'Mô Phỏng 3D Nhiệt Độ Màu Chiếu Sáng Studio & Bảo Tàng (2700K ↔ 4000K ↔ 6500K · CRI ≥ 95)',
        narration: 'Quét nhiệt độ màu Kelvin và kiểm soát chỉ số hoàn màu CRI cho tranh trưng bày.',
        visualMode: 'h5-scene',
        sceneKind: 'swimlane-process',
      },
    ]);
    expect(pKelvin.preferredSimEngine).toBe('InteriorViz.lighting3d');

    // 4. Chiaroscuro 5-Value Shading, Rule of Thirds 3x3, Dynamic Symmetry & Industrial CMF Board
    const [pChiaro] = planEpisodeVisualVariety([
      {
        id: 'art3b_chiaro',
        title: 'Hình Họa 5 Vùng Sắc Độ Sáng Tối Chiaroscuro Trên Khối Cầu: Bóng Tối Bản Thân & Bóng Đổ',
        narration: 'Nguồn sáng 45 độ tách rõ Highlight, Halftone, Core Shadow, Reflected Light và Cast Shadow.',
        visualMode: 'h5-scene',
        sceneKind: 'architecture-flow',
      },
    ]);
    expect(pChiaro.preferredSimEngine).toBe('SketchViz.drawPerspectiveBox');
    expect(normalizeEngineHint('SketchViz.drawChiaroscuro')).toBe('SketchViz.drawPerspectiveBox');

    const [pThirds] = planEpisodeVisualVariety([
      {
        id: 'art3b_thirds',
        title: 'Bố Cục Quy Tắc Một Phần Ba (Lưới 3×3 Rule of Thirds) & 4 Giao Điểm Mạnh Thị Giác',
        narration: 'Đặt chủ thể tại trục 2/3 thay vì đặt cứng giữa tâm khung hình.',
        visualMode: 'h5-scene',
        sceneKind: 'swimlane-process',
      },
    ]);
    expect(pThirds.preferredSimEngine).toBe('SketchViz.drawGoldenRatio');

    const [pCmf] = planEpisodeVisualVariety([
      {
        id: 'art3b_cmf',
        title: 'Bảng Phối Chất Liệu CMF (Color · Material · Finish) & Độ Phản Xạ Sáng LRV Thiết Kế Công Nghiệp',
        narration: 'Nhôm anodize phun cát mịn kết hợp giấy cotton và da thuộc thảo mộc.',
        visualMode: 'h5-scene',
        sceneKind: 'matrix-2x2',
      },
    ]);
    expect(pCmf.preferredSimEngine).toBe('InteriorViz.materialBoard');
  });

  it('routes Stage 4 Foreign Languages (Hanzi/Tones/Ruby/Intonation/Syntax) & Hospitality/Tourism/Geo engines without cross-hijacking', () => {
    // 1. Tour Costing mentioning "Đà Nẵng – Hội An" & "20 PAX + 1 FOC" MUST route to HospitalityViz.tourCosting, NOT GeoViz.mount!
    const [pTour] = planEpisodeVisualVariety([
      {
        id: 'st4_tour',
        title: 'Chiết Tính Giá Thành Tour Đà Nẵng – Hội An 3N2Đ Đoàn 20 PAX + 1 FOC & Điểm Hòa Vốn',
        narration: 'Phân bổ định phí xe 29 chỗ, hướng dẫn viên và biến phí 1 suất FOC trước khi cộng lãi 15%.',
        visualMode: 'h5-scene',
        sceneKind: 'data-chart',
      },
    ]);
    expect(pTour.preferredSimEngine).toBe('HospitalityViz.tourCosting');

    // 2. 5-Star European & Asian Banquet Table Setting -> HospitalityViz.tableSetting
    const [pTable] = planEpisodeVisualVariety([
      {
        id: 'st4_table',
        title: 'Sơ Đồ Bài Trí Bàn Tiệc Á Đông 5 Sao: Chén Cơm Bên Trái, Đũa Trên Gác Đũa & Cụm Ly',
        narration: 'Đĩa định vị cách mép bàn 2,0 cm, chén cơm bên trái, đũa và muỗng sứ bên phải.',
        visualMode: 'h5-scene',
        sceneKind: 'architecture-flow',
      },
    ]);
    expect(pTable.preferredSimEngine).toBe('HospitalityViz.tableSetting');

    // 3. Hotel Revenue Management Occupancy / ADR / RevPAR -> HospitalityViz.revparKpi
    const [pRevpar] = planEpisodeVisualVariety([
      {
        id: 'st4_revpar',
        title: 'Quản Trị Doanh Thu Khách Sạn 5 Sao: Occupancy 82%, ADR 2.500.000 đ & RevPAR',
        narration: 'RevPAR bằng ADR nhân công suất buồng phòng khai thác.',
        visualMode: 'h5-scene',
        sceneKind: 'data-chart',
      },
    ]);
    expect(pRevpar.preferredSimEngine).toBe('HospitalityViz.revparKpi');

    // 4. Central Vietnam Heritage Map & Global Aviation Map -> GeoViz.mount
    const [pGeo] = planEpisodeVisualVariety([
      {
        id: 'st4_geo',
        title: 'Bản Đồ Tuyến Du Lịch Con Đường Di Sản Miền Trung (Phong Nha → Huế → Đà Nẵng → Hội An)',
        narration: 'Kết nối chuỗi di sản thế giới gắn liền Biển Đông, Hoàng Sa và Trường Sa.',
        visualMode: 'h5-scene',
        sceneKind: 'architecture-flow',
      },
    ]);
    expect(pGeo.preferredSimEngine).toBe('GeoViz.mount');

    // 5. Chinese Tianzige Stroke Order, Tone 3 Sandhi & HSK Ruby Grammar Sentence
    const [pHanzi] = planEpisodeVisualVariety([
      {
        id: 'st4_hz',
        title: 'Quy Tắc Bút Thuận Tập Viết Chữ Hán Trên Ô Điền Tự: 合作 (hé zuò)',
        narration: 'Viết từng nét theo quy tắc trên trước dưới sau, trái trước phải sau.',
        visualMode: 'h5-scene',
        sceneKind: 'swimlane-process',
      },
    ]);
    expect(pHanzi.preferredSimEngine).toBe('HanziViz.mount');

    const [pTone] = planEpisodeVisualVariety([
      {
        id: 'st4_tone',
        title: 'Quy Tắc Biến Điệu Thanh 3 Tiếng Trung Trên Thang Cao Độ 5 Bậc: 你好 (214+214 → 35+214)',
        narration: 'Âm tiết đầu biến điệu vút lên theo đường cong 35 của thanh hai.',
        visualMode: 'h5-scene',
        sceneKind: 'comparison-vs',
      },
    ]);
    expect(pTone.preferredSimEngine).toBe('HanziViz.toneCurve');

    const [pRuby] = planEpisodeVisualVariety([
      {
        id: 'st4_ruby',
        title: 'Cấu Trúc Ngữ Pháp Câu Tiếng Trung HSK Gắn Phiên Âm Ruby Pinyin: 我 明天 在 图书馆 学习 汉语',
        narration: 'Trạng ngữ thời gian và địa điểm đứng trước động từ chính.',
        visualMode: 'h5-scene',
        sceneKind: 'swimlane-process',
      },
    ]);
    expect(pRuby.preferredSimEngine).toBe('HanziViz.rubySentence');

    // 6. English Phonology Intonation & Constituency Syntax Tree
    const [pInton] = planEpisodeVisualVariety([
      {
        id: 'st4_inton',
        title: 'Ngữ Điệu Tiếng Anh Lên Giọng (Rising Intonation ↗) & Trọng Âm IPA Trong Câu Hỏi Yes/No',
        narration: 'Nhấn trọng âm từ nội dung và vút cao giọng ở âm tiết cuối câu.',
        visualMode: 'h5-scene',
        sceneKind: 'data-chart',
      },
    ]);
    expect(pInton.preferredSimEngine).toBe('EditorialViz.englishIntonation');

    const [pSyntax] = planEpisodeVisualVariety([
      {
        id: 'st4_syntax',
        title: 'Cây Phân Tích Cú Pháp Câu Tiếng Anh (Syntax Tree S → NP + VP)',
        narration: 'Phân rã thành cụm danh từ chủ ngữ NP và cụm động từ vị ngữ VP.',
        visualMode: 'h5-scene',
        sceneKind: 'architecture-flow',
      },
    ]);
    expect(pSyntax.preferredSimEngine).toBe('EditorialViz.syntaxTree');
  });

  it('prevents parallel-wave rescue collisions (Poincaré 3x conceptPin regression), HSK1 triptych hijack, and false-positive polyfill/dasharray rejections', async () => {
    const { sanitizeH5Html } = await import('@/core/video-dsl');

    // Scientific primitives may repeat; semantic models must not collapse into conceptPin.
    const poincareBeats = [
      { id: 'p1', title: 'Bí ẩn của Không gian 3 Chiều', narration: 'Giới thiệu giả thuyết Poincaré.', visualMode: 'title-card' as const, engineHint: 'custom-svg-metaphor' },
      { id: 'p2', title: 'Đề bài và Dữ kiện Đầu vào', narration: 'Khảo sát đồ thị hàm số và vòng dây trên mặt cầu.', visualMode: 'h5-scene' as const, sceneKind: 'simulation-math' as const, engineHint: 'MathViz.createAxes2D' },
      { id: 'p3', title: 'Sự Khác biệt với Bánh Donut', narration: 'Đối chiếu mặt cầu đơn liên thông với mặt xuyến Torus.', visualMode: 'h5-scene' as const, sceneKind: 'comparison-vs' as const, engineHint: 'MetaphorViz.splitArena' },
      { id: 'p4', title: 'Bước nhảy lên 3-Sphere', narration: 'Đa tạp ba chiều và khối đa diện không gian.', visualMode: 'h5-scene' as const, sceneKind: 'simulation-math' as const, engineHint: 'MathViz.drawPolyhedron' },
      { id: 'p5', title: 'Dòng chảy Ricci - Công cụ Đột phá', narration: 'Trường dòng chảy làm trơn độ cong không gian.', visualMode: 'h5-scene' as const, sceneKind: 'architecture-flow' as const, engineHint: 'SimViz.flowField' },
      { id: 'p6', title: 'Trở ngại Điểm Kỳ dị', narration: 'Hệ số góc tiếp tuyến dốc đứng tại điểm thắt cổ chai.', visualMode: 'h5-scene' as const, sceneKind: 'simulation-math' as const, engineHint: 'MathViz.plotTangent' },
      { id: 'p7', title: 'Giải pháp Phẫu thuật của Perelman', narration: 'Mặt cắt sống 3D cắt bỏ vùng kỳ dị và dán mũ cầu.', visualMode: 'h5-scene' as const, sceneKind: 'simulation-3d' as const, engineHint: 'ThreeViz.sectionCut' },
      { id: 'p8', title: 'Lưu ý các Lỗi hay mắc', narration: 'So sánh ngộ nhận phổ biến và bản chất hình học.', visualMode: 'h5-scene' as const, sceneKind: 'comparison-vs' as const, engineHint: 'MetaphorViz.xrayDiff' },
      { id: 'p9', title: 'Kết quả Cuối cùng', narration: 'Hội tụ toàn bộ các mảnh về mặt cầu chuẩn.', visualMode: 'h5-scene' as const, sceneKind: 'concept-diagram' as const, engineHint: 'MetaphorViz.nestedLayers' },
      { id: 'p10', title: 'Tóm tắt Phương pháp Chứng minh', narration: 'Tổng kết hành trình hơn một thế kỷ giải mã.', visualMode: 'h5-scene' as const, sceneKind: 'editorial-timeline' as const, engineHint: 'EditorialViz.timeline' },
    ];
    const pPlans = planEpisodeVisualVariety(poincareBeats);
    const contentPlans = pPlans.slice(1, 9);
    const reservedMotionSet = new Set(contentPlans.map((p) => p.reservedMotionEngine).filter(Boolean));
    expect(reservedMotionSet.has('WhiteboardViz.conceptPin')).toBe(false);
    expect(contentPlans.filter(p=>p.teachingDesign?.model).every(p=>p.teachingDesign?.preserveModel)).toBe(true);
    // Domain hints preserved in reservedMotionEngine instead of collapsing into conceptPin
    expect(pPlans[4].teachingDesign?.representation).toBe('directed-flow');
    expect(pPlans[4].preferredSimEngine).toBe('custom-svg-metaphor');
    expect(pPlans[5].reservedMotionEngine).toBe('MathViz.plotTangent');
    expect(pPlans[6].reservedMotionEngine).toBe('ThreeViz.sectionCut');

    // 2. HSK1 C1.2 regression: grammar comparison beat with CJK chars does NOT steal HanziViz.mount from the stroke-order Tianzige beat,
    //    and Beat 04 ("Nét bút chuẩn & Hán tự độc thể trong ô Điền tự cách") is NEVER hijacked into triptych-story-strip!
    const hskBeats = [
      { id: 'h1', title: 'Dấu cách âm Pinyin & Bước vào giao tiếp', narration: 'Quy tắc ghép âm Pinyin cơ bản.', visualMode: 'h5-scene' as const, sceneKind: 'language-studio' as const, engineHint: 'HanziViz.toneCurve' },
      { id: 'h2', title: 'Khối ghép câu hỏi 哪, sở hữu 的 và 呢', narration: 'Trật tự câu hỏi tiếng Trung HSK1.', visualMode: 'h5-scene' as const, sceneKind: 'language-studio' as const, engineHint: 'EditorialViz.syntaxTree' },
      { id: 'h3', title: 'Hỏi số lượng 几, số dưới 100 và 了 chỉ thay đổi', narration: 'So sánh cách dùng trợ từ và từ để hỏi số lượng.', visualMode: 'h5-scene' as const, sceneKind: 'comparison-vs' as const, engineHint: 'MetaphorViz.splitArena' },
      { id: 'h4', title: 'Nét bút chuẩn & Hán tự độc thể trong ô Điền tự cách', narration: 'Thực hành thứ tự nét chữ Hán độc thể trên ô điền tự.', visualMode: 'h5-scene' as const, sceneKind: 'language-studio' as const, engineHint: 'HanziViz.mount' },
      { id: 'h5', title: 'Hội thoại Bài 6: Động từ năng nguyện 会', narration: 'Mẫu câu hội thoại gắn phiên âm Pinyin: 我会说汉语。', visualMode: 'h5-scene' as const, sceneKind: 'language-studio' as const, engineHint: 'HanziViz.rubySentence' },
    ];
    const hPlans = planEpisodeVisualVariety(hskBeats);
    expect(hPlans[3].preferredSimEngine).toBe('HanziViz.mount');
    expect(hPlans[3].sceneArchetype).not.toBe('triptych-story-strip');
    expect(hPlans[3].stageShell).not.toBe('triptych-story-strip');

    // 3. sanitizeH5Html strips complex defensive vendor guards AND normalizes draw-in stroke-dasharray via SVG2 pathLength
    const rawCreativeHtml = `<!DOCTYPE html><html><body>
      <div class="h5-stage" data-archetype="frameless-canvas" data-shell="frameless-canvas">
        <div class="h5-body">
          <svg viewBox="0 0 540 320">
            <path id="curve1" d="M 30 250 C 180 40, 360 40, 510 250" fill="none" stroke="#2563EB" stroke-width="3" stroke-dasharray="260" stroke-dashoffset="260" />
          </svg>
        </div>
      </div>
      <script>
        if (typeof window === "undefined" || !window.MathViz) {
          window.MathViz = { renderTex: function(){} };
        }
        const ThreeViz = (typeof window !== "undefined" && window.ThreeViz) || { sectionCut: function(){} };
        const tl = gsap.timeline({ paused: true });
        tl.to("#curve1", { strokeDashoffset: 0, duration: 0.6 });
        window.__seek = function(p) { tl.progress(p); };
      </script></body></html>`;
    const cleaned = sanitizeH5Html(rawCreativeHtml);
    expect(cleaned).toContain('pathLength="260"');
    const q = auditH5SceneQuality(cleaned);
    expect(q.ok, q.errors.join(' | ')).toBe(true);
  });

  it('prioritizes semantic processes over decorative recipes while retaining applicable metaphors', () => {
    const routeSingle = (title: string, narration: string, sceneKind: any = 'concept-diagram') =>
      planEpisodeVisualVariety([
        {
          id: 's5',
          title,
          narration,
          visualMode: 'h5-scene',
          sceneKind,
          engineHint: undefined,
        },
      ])[0];

    expect(
      routeSingle(
        'Phác Thảo Bảng Trắng Chu Trình Cải Tiến Liên Tục PDCA 4 Bước Khép Kín',
        'Trên bảng trắng tư duy, chu trình Deming vận hành qua Plan, Do, Check, Act.',
      ).preferredSimEngine,
    ).toBe('custom-svg-metaphor');

    expect(
      routeSingle(
        'Lăng Kính Sàng Lọc Hồ Sơ Tín Dụng Qua Cổng Tiêu Chí CIC & Dòng Tiền',
        'Sàng lọc đầu vào qua hai cổng tiêu chí và tách luồng hồ sơ bị loại bỏ.',
      ).preferredSimEngine,
    ).toBe('custom-svg-metaphor');

    expect(
      routeSingle(
        'Soi Chiếu X-Ray Sửa Lỗi Điều Khoản Bất Khả Kháng Trước & Sau Rà Soát',
        'Máy quét X-Ray đối chiếu bản thảo mơ hồ với điều khoản chuẩn hóa pháp lý.',
        'comparison-vs',
      ).preferredSimEngine,
    ).toBe('MetaphorViz.xrayDiff');

    expect(
      routeSingle(
        'Hao Hụt Ngữ Cảnh Khoa Học Qua Từng Chặng Tóm Tắt Từ Báo Cáo Gốc',
        'Chuỗi biến đổi và hao hụt điều kiện biên qua từng chặng trích dẫn thứ cấp.',
      ).preferredSimEngine,
    ).toBe('MetaphorViz.documentErosion');

    expect(
      routeSingle(
        'Hiện Tượng Đứt Neo Ngữ Nghĩa & Trôi Nghĩa Ảo Giác Trong Hệ Thống RAG',
        'Mỏ neo trích dẫn giữ các mệnh đề bám chuẩn so với các nhận định trôi dạt tự do.',
      ).preferredSimEngine,
    ).toBe('MetaphorViz.anchorDrift');

    expect(
      routeSingle(
        'Ba Tập Con Lồng Nhau Của Cung Tiền Tệ Quốc Gia (M0 ⊂ M1 ⊂ M2)',
        'Cấu trúc tập con lồng nhau từ tiền mặt cơ sở M0 đến M1 và tổng phương tiện thanh toán M2.',
      ).preferredSimEngine,
    ).toBe('custom-svg-metaphor');

    expect(
      routeSingle(
        'Khối Phân Tầng Isometric 2.5D Bốn Lớp Phòng Thủ Zero-Trust',
        'Bóc tách bốn tầng bảo mật Isometric 2.5D theo trục Z kèm ghim chú thích.',
      ).preferredSimEngine,
    ).toBe('custom-svg-metaphor');

    expect(
      routeSingle(
        'Lưới Đếm Trực Quan Isotype So Sánh Năng Lực Chuyên Chở Hành Khách Đô Thị',
        'Biểu đồ đếm trực quan Isotype so sánh số lượng hành khách trên mỗi làn đường.',
      ).preferredSimEngine,
    ).toBe('SimViz.isotypeGrid');

    expect(
      routeSingle(
        'Mặt Cắt Dây Chuyền Bốn Buồng Xử Lý Nước Sạch Đô Thị',
        'Mặt cắt dây chuyền băng chuyền bốn trạm vận hành liên hoàn có bánh răng và đồng hồ áp.',
      ).preferredSimEngine,
    ).toBe('custom-svg-metaphor');

    expect(
      routeSingle(
        'Sơ Đồ Mạng Lưới Đa Tuyến Metro Chương Trình Đào Tạo Tín Chỉ & Học Phần Giao Thoa',
        'Bản đồ đa tuyến Metro 45 độ kết nối các trạm học phần trung chuyển liên ngành.',
      ).preferredSimEngine,
    ).toBe('custom-svg-metaphor');

    expect(
      routeSingle(
        'Đồng Hồ Đếm Ngược Pomodoro: Phiên Tập Trung 25 Phút & Nghỉ 5 Phút',
        'Quả cà chua Pomodoro đếm ngược 25 phút làm việc sâu và 5 phút phục hồi.',
      ).preferredSimEngine,
    ).toBe('custom-svg-metaphor');

    expect(
      routeSingle(
        'Tháp Nhu Cầu Maslow 5 Tầng Từ Sinh Lý Đến Tự Hiện Thực Hóa',
        'Mô hình tháp nhu cầu Maslow gồm 5 tầng động lực con người.',
      ).preferredSimEngine,
    ).toBe('custom-svg-metaphor');
  });

  it('autonomously routes all Stage 6 specialized engines (ChemViz, AlgoViz.singleNeuron, MathViz.renderTex, FinanceViz.tAccountLedger, EChartsViz.pie) with 0 engineHint', async () => {
    const { subjectEngineAllowed } = await import('@/core/teaching-design');
    const route0 = (title: string, narration: string, sourceExcerpt?: string) =>
      planEpisodeVisualVariety([
        {
          id: 's6',
          title,
          narration,
          sourceExcerpt,
          visualMode: 'h5-scene' as const,
        },
      ])[0];

    const benzene = route0(
      'Cấu Tạo Phân Tử Vòng Benzen (C6H6) Lục Giác Đều Góc 120°',
      'Phân tử Benzen C6H6 gồm 6 nguyên tử Carbon và 6 nguyên tử Hydro liên kết cộng hóa trị.',
    );
    expect(benzene.preferredSimEngine).toBe('ChemViz.molecule');

    const dna = route0(
      'Chuỗi Xoắn Kép Phân Tử ADN & Cặp Liên Kết Bazơ Bổ Sung A–T, G–C',
      'Hai mạch ADN liên kết qua các cặp bazơ Adenine ghép Thymine và Guanine ghép Cytosine.',
    );
    expect(dna.preferredSimEngine).toBe('ChemViz.dnaHelix');

    const reaction = route0(
      'Phản Ứng Hóa Học Trung Hòa Axit – Bazơ: HCl + NaOH → NaCl + H₂O',
      'Phản ứng hóa học giữa chất tham gia HCl và NaOH tạo sản phẩm phản ứng NaCl và H2O cân bằng pH = 7.',
    );
    expect(reaction.preferredSimEngine).toBe('ChemViz.reaction');

    const neuron = route0(
      'Mô Hình Nơ-ron Đơn Perceptron: Tổng Trọng Số Z & Hàm Kích Hoạt ReLU',
      'Nơ-ron Perceptron nhân x1 = 2 với w1 = 0.5, x2 = -1 với w2 = 0.8 và bias b = 0.3 qua hàm kích hoạt ReLU.',
    );
    expect(neuron.preferredSimEngine).toBe('AlgoViz.singleNeuron');

    const katexQuad = route0(
      'Chứng Minh Từng Bước Công Thức Nghiệm Phương Trình Bậc Hai Bằng Hoàn Thành Bình Phương',
      'Từ ax^2 + bx + c = 0, biến đổi hoàn thành bình phương rồi khai căn ra công thức nghiệm.',
    );
    expect(katexQuad.preferredSimEngine).toBe('MathViz.renderTex');
    expect(subjectEngineAllowed('MathViz.renderTex', `${katexQuad.varietyPromptVi} phương trình bậc hai`)).toBe(true);

    const katexBayes = route0(
      'Dẫn Giải Từng Bước Công Thức Định Lý Bayes Từ Định Nghĩa Xác Suất Có Điều Kiện',
      'Từ xác suất giao P(A giao B), biến đổi công thức từng bước suy ra định lý Bayes P(A|B).',
    );
    expect(katexBayes.preferredSimEngine).toBe('MathViz.renderTex');
    expect(subjectEngineAllowed('MathViz.renderTex', 'Dẫn giải công thức Định lý Bayes và xác suất có điều kiện')).toBe(true);

    const tAccount = route0(
      'Định Khoản Bút Toán Nợ – Có Trên Tài Khoản Chữ T: TK 112 & TK 511 (800 Triệu)',
      'Trên tài khoản chữ T, ghi Nợ TK 112 tám trăm triệu đối ứng Có TK 511 tám trăm triệu đồng.',
    );
    expect(tAccount.preferredSimEngine).toBe('FinanceViz.tAccountLedger');

    const pie = route0(
      'Biểu Đồ Vòng Tròn Donut Cơ Cấu Tỷ Trọng 3 Nguồn Phát Điện Quốc Gia (41% · 32% · 27%)',
      'Biểu đồ vòng tròn donut thể hiện cơ cấu tỷ trọng 100%: Nhiệt điện 41%, Thủy điện 32%, Tái tạo 27%.',
    );
    expect(pie.preferredSimEngine).toBe('EChartsViz.pie');
  });

  it('routes Foreign Language beats (English · Japanese · Chinese) to LangViz pedagogy stages and bans macOS terminal MetaphorViz.xrayDiff', () => {
    const [surgery] = planEpisodeVisualVariety([{
      id: 'l1',
      title: 'Lọc Cụm giới từ để tìm Chủ ngữ thật trong Tiếng Anh',
      narration: 'Bỏ cụm giới từ with the most extra credit để nhận diện chủ ngữ thật The student.',
      visualMode: 'h5-scene',
    }]);
    expect(surgery.preferredSimEngine).toBe('LangViz.sentenceSurgery');
    expect(surgery.forbiddenSimEngines).toContain('MetaphorViz.xrayDiff');

    const [lego] = planEpisodeVisualVariety([{
      id: 'l2',
      title: 'Sáu mẫu câu cơ bản Tiếng Anh: Ghép câu S – V – DO',
      narration: 'Trật tự từ chuẩn Subject + Verb + Direct Object trong câu thương mại.',
      visualMode: 'h5-scene',
    }]);
    expect(lego.preferredSimEngine).toBe('LangViz.legoSentence');

    const [dlg] = planEpisodeVisualVariety([{
      id: 'l3',
      title: 'Hội thoại mẫu: Gọi món tại nhà hàng bằng Tiếng Anh',
      narration: 'Khách và nhân viên đối thoại tự nhiên với mẫu câu Could I have...',
      visualMode: 'h5-scene',
    }]);
    expect(dlg.preferredSimEngine).toBe('LangViz.dialogueStage');

    const [jpPitch] = planEpisodeVisualVariety([{
      id: 'l4',
      title: 'Cao độ Pitch Accent Tiếng Nhật: Phân biệt 橋 (Cầu) và 箸 (Đũa)',
      narration: 'Tiếng Nhật dùng bậc cao độ Cao-Thấp (Odaka vs Atamadaka) cho はしが.',
      visualMode: 'h5-scene',
    }]);
    expect(jpPitch.preferredSimEngine).toBe('LangViz.jpPitchSkyline');

    const [radical] = planEpisodeVisualVariety([{
      id: 'l5',
      title: 'Tách bộ thủ Kanji 働 (Làm việc) trong Tiếng Nhật',
      narration: 'Phân tích cấu tạo chữ Kanji 働 gồm bộ Nhân 亻 và Động 動.',
      visualMode: 'h5-scene',
    }]);
    expect(radical.preferredSimEngine).toBe('LangViz.radicalBreakdown');

    const [tense] = planEpisodeVisualVariety([{
      id: 'l6',
      title: 'Phân biệt thì Past Simple và Present Perfect trong Tiếng Anh',
      narration: 'Trên trục thời gian thì, Past Simple chấm dứt quá khứ còn Present Perfect nối tới hiện tại.',
      visualMode: 'h5-scene',
    }]);
    expect(tense.preferredSimEngine).toBe('LangViz.tenseTimeline');

    // Single-tense conjugation ("ở thì hiện tại") must NOT hijack to tenseTimeline!
    const [conj] = planEpisodeVisualVariety([{
      id: 'l7',
      title: 'Động từ To Be ở thì hiện tại',
      narration: 'Động từ To Be có ba dạng am, are, is ở thì hiện tại theo ngôi thứ nhất, ngôi thứ hai và ngôi thứ ba.',
      visualMode: 'h5-scene',
    }]);
    expect(conj.preferredSimEngine).toBe('LangViz.conjugationBoard');

    const [trapS] = planEpisodeVisualVariety([{
      id: 'l8',
      title: 'Giải mã cái bẫy chữ -s',
      narration: 'Đa số động từ có quy tắc ở thì hiện tại thêm -s ở ngôi ba số ít, còn danh từ thêm -s là số nhiều.',
      visualMode: 'h5-scene',
    }]);
    expect(trapS.preferredSimEngine).toBe('LangViz.sentenceSurgery');
  });

  it('caps FinanceViz.incoterms at <= 2 beats per episode and never assigns it back-to-back or on misconception/closing slides', () => {
    const incotermsBeats = [
      { id: 'b1', title: 'Container rơi xuống biển: Ai trả tiền?', narration: 'Mở đầu Incoterms 2020.', visualMode: 'h5-scene' as const },
      { id: 'b2', title: 'Hành trình 5 chặng và 2 đường ranh giới', narration: 'Incoterms phân định chi phí và rủi ro qua 5 chặng.', visualMode: 'h5-scene' as const },
      { id: 'b3', title: 'EXW và FCA: Giao hàng tại nước xuất khẩu', narration: 'So sánh EXW và FCA khi giao hàng cho hãng vận tải.', visualMode: 'h5-scene' as const },
      { id: 'b4', title: 'FOB: Chuyển giao rủi ro trên boong tàu', narration: 'Điều kiện FOB chuyển giao rủi ro tại cảng xếp.', visualMode: 'h5-scene' as const },
      { id: 'b5', title: 'CIF: Chi phí đi xa hơn điểm rủi ro', narration: 'Điều kiện CIF tách điểm chi phí tới cảng đến và rủi ro tại cảng xếp.', visualMode: 'h5-scene' as const },
      { id: 'b6', title: 'DAP và DDP: Chặng cuối và thuế nhập khẩu', narration: 'So sánh DAP và DDP giao tận kho người mua.', visualMode: 'h5-scene' as const },
      { id: 'b7', title: 'Bẫy hiểu nhầm: Hàng hỏng giữa biển theo CIF?', narration: 'Hiểu nhầm phổ biến về CIF khi hàng hỏng trên biển.', visualMode: 'h5-scene' as const },
      { id: 'b8', title: 'Quy tắc chọn Incoterms 2020 an toàn', narration: 'Tổng kết cách chọn EXW, FCA, FOB, CIF, DAP, DDP.', visualMode: 'h5-scene' as const },
    ];
    const plans = planEpisodeVisualVariety(incotermsBeats, [], { domain: 'Logistics' });
    const assigned = plans.map((p) => p.teachingDesign?.engine || p.preferredSimEngine);
    const incotermsCount = assigned.filter((e) => e === 'FinanceViz.incoterms').length;
    expect(incotermsCount).toBeLessThanOrEqual(2);
    for (let i = 1; i < assigned.length; i++) {
      expect(assigned[i] === 'FinanceViz.incoterms' && assigned[i - 1] === 'FinanceViz.incoterms').toBe(false);
    }
    expect(assigned[6]).not.toBe('FinanceViz.incoterms');
    expect(assigned[7]).not.toBe('FinanceViz.incoterms');
  });
});

describe('Author task takes priority over a conflicting generated engine hint', () => {
  it.each([
    ['Thử tương phản chữ trên poster trắng', 'Tỷ lệ tương phản WCAG và ngưỡng AA', 'EChartsViz.bar', 'mẫu chữ'],
    ['Thử tương phản chữ trên poster trắng', 'Thứ bậc thị giác và ngưỡng WCAG', 'DesignViz.typeGrid', 'mẫu chữ'],
    ['Mạch điện mắc song song', 'Định luật Ohm và điện trở tương đương', 'PhysicsViz.circuit', 'hai nút'],
  ])('%s · %s', (lessonPrompt, title, engineHint, instruction) => {
    const beat = {id:'measure',title,narration:title,engineHint,visualMode:'h5-scene' as const,sceneKind:'concept-diagram' as const};
    const [, plan] = planEpisodeVisualVariety([{...beat,id:'intro',title:lessonPrompt},beat], [], {lessonPrompt});
    expect([plan.preferredSimEngine, plan.reservedMotionEngine, plan.teachingDesign?.engine, ...plan.recommendedTools]).not.toContain(engineHint);
    expect(plan.varietyPromptVi).toContain(instruction);
  });
});
