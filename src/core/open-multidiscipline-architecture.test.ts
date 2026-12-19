import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CORE_VISUAL_BACKGROUNDS,
  buildVisualArtStyleSkinCss,
  resolveSmartDefaultBackground,
} from '@/core/style-palettes';
import { applyThemeToH5Html, sanitizeBeats, sanitizeH5Html } from '@/core/video-dsl';
import {
  isFullPagePdfScanAsset,
  rebalanceHybridPhotoBeats,
  shouldEnableInternetRealPhotos,
} from '@/server/llm-storyboard-engine';
import { resolveChannelDna } from '@/core/channel-dna';
import {
  auditH5VarietyCompliance,
  detectBeatDomainSimCandidates,
  enforceStageShellInHtml,
  extractStageShellFromHtml,
  extractUsedSimEngines,
  isBespokeSvgMetaphorBeat,
  isPhysical3dOrMechanicalBeat,
  normalizeEngineHint,
  planEpisodeVisualVariety,
} from '@/core/episode-visual-variety';
import {
  auditH5SceneQuality,
  buildH5SystemPrompt,
  buildH5UserPrompt,
  buildJustInTimeMicroRecipe,
  matchBeatSpecializedDomainRecipes,
  normalizeClosingTakeawaySpec,
} from '@/server/h5-generator';
import { buildClosingOutroDirective } from '@/core/h5-scene-blueprints';
import { buildStoryboardGroundingContract } from '@/core/source-grounding';
import { compileSceneDslToH5, type SceneDslSpec } from '@/core/scene-dsl-compiler';
import {
  buildSectionPedagogyDirectiveVi,
  buildSeriesContinuityBlock,
  detectSectionPedagogyKind,
  parseTextbookOutline,
  type TextbookSeries,
} from '@/core/textbook-outline-parser';

describe('Open Multi-Discipline Architecture (7 Core Skins + 24 Auto Sim Libraries + 4 Chapter Pedagogies)', () => {
  it('distinguishes an IP prefix from a word affix and assigns the syntax plugin for English negation', () => {
    expect(detectBeatDomainSimCandidates('Bảng tuyến R1 và tiền tố khớp dài nhất')).not.toContain('WhiteboardViz.conceptPin');
    expect(detectBeatDomainSimCandidates('Tiền tố un- và hậu tố -less')).toContain('WhiteboardViz.conceptPin');
    const plan=planEpisodeVisualVariety([{id:'syntax',title:'Cấu trúc phủ định trong tiếng Anh',
      narration:'I do not agree. Giữ đúng thứ tự của từng từ.',visualMode:'h5-scene'}])[0];
    expect(plan.teachingDesign?.engine).toBe('EditorialViz.syntaxTree');
  });
  it('exposes 8 canonical Light/Dark Core Visual Backgrounds with 0-token CSS skin switching and smart light default', () => {
    expect(CORE_VISUAL_BACKGROUNDS).toHaveLength(8);
    const ids = CORE_VISUAL_BACKGROUNDS.map((b) => b.artStyleId);
    expect(ids).toEqual([
      'classic-clean',
      'editorial-flat-vector',
      'edu-light-grid',
      'edu-mesh-sky',
      'edu-mesh-mint',
      'edu-dark-keynote',
      'edu-charcoal-matte',
      'edu-blueprint',
    ]);
    expect(CORE_VISUAL_BACKGROUNDS.filter((b) => b.toneTagVi === 'Nền Sáng')).toHaveLength(5);
    expect(CORE_VISUAL_BACKGROUNDS.filter((b) => b.toneTagVi === 'Nền Tối')).toHaveLength(3);

    for (const bg of CORE_VISUAL_BACKGROUNDS) {
      // Every core background MUST emit instant 0-token skin CSS in Edit Video
      const css = buildVisualArtStyleSkinCss(bg.artStyleId);
      expect(css.length).toBeGreaterThan(40);
      // Labels and hints stay 100% visual (never locking users to "Khối Khoa" / "CNTT" / "Y Dược" / "Kinh tế")
      expect(bg.nameVi).not.toMatch(/Khối Khoa|Khoa CNTT|Y Dược|Kinh tế|Luật/i);
    }

    // Smart Default: defaults to warm light paper ("Giấy Ấm Học Thuật") for general / multi-discipline lectures
    expect(resolveSmartDefaultBackground('Phân tích rủi ro hợp đồng thương mại quốc tế').artStyleId).toBe(
      'editorial-flat-vector',
    );
    expect(resolveSmartDefaultBackground('Sinh lý tuần hoàn tim mạch và huyết áp').artStyleId).toBe(
      'editorial-flat-vector',
    );
    expect(resolveSmartDefaultBackground('Quy hoạch giao thông đô thị bền vững').artStyleId).toBe(
      'editorial-flat-vector',
    );
    expect(resolveChannelDna('auto', 'Bài giảng Đại học Đa ngành').defaultThemeId).toBe('cream-editorial');

    // Auto-suggests dark keynote ONLY for explicit coding/SQL/terminal or deep-space astronomy
    expect(
      resolveSmartDefaultBackground('Lập trình bất đồng bộ trong Python và câu lệnh SQL Server').artStyleId,
    ).toBe('edu-dark-keynote');
    expect(resolveSmartDefaultBackground('Khám phá hố đen vũ trụ và thiên hà xa xôi').artStyleId).toBe(
      'edu-dark-keynote',
    );
  });

  it('automatically unlocks all specialized domain engines per beat across 12+ disciplines within a lean Top-4 recipe cap', () => {
    const cases: Array<{ discipline: string; beatText: string; hasNums?: boolean; expectedEngine: string }> = [
      { discipline: 'Điện tử công suất', beatText: 'Điều khiển đảo chiều động cơ DC bằng mạch Cầu H Q1-Q4', expectedEngine: 'PhysicsViz.hBridge' },
      { discipline: 'Điều khiển tự động', beatText: 'Phân tích độ vọt lố đáp ứng quá độ bộ điều khiển PID Kp Ki Kd', expectedEngine: 'PhysicsViz.pidStepResponse' },
      { discipline: 'Vi điều khiển số', beatText: 'Giản đồ xung số giao tiếp I2C giữa chân CLK và SDA', expectedEngine: 'WaveViz.timing' },
      { discipline: 'Hóa học', beatText: 'Mô phỏng phản ứng hóa học từ chất tham gia tạo kết tủa sản phẩm', expectedEngine: 'ChemViz.reaction' },
      { discipline: 'Y khoa lâm sàng', beatText: 'Phân tích sóng phức bộ QRS trên điện tâm đồ ECG và nhịp tim', expectedEngine: 'BioMedViz.ecgMonitor' },
      { discipline: 'Dược lý học', beatText: 'Đường cong dược động học hấp thu Cmax và cửa sổ điều trị', expectedEngine: 'BioMedViz.pkCurve' },
      { discipline: 'Xây dựng BTCT', beatText: 'Bố trí cốt thép chịu lực tiết diện dầm bê tông cốt thép theo TCVN 5574', expectedEngine: 'CivilViz.rebarSection' },
      { discipline: 'Quản lý dự án', beatText: 'Xác định đường găng CPM trên sơ đồ Gantt tiến độ thi công', expectedEngine: 'ProjectViz.cpmGantt' },
      { discipline: 'Thương mại quốc tế', beatText: 'Chuyển giao rủi ro giao hàng lên tàu theo điều kiện FOB Incoterms', expectedEngine: 'FinanceViz.incoterms' },
      { discipline: 'Tài chính doanh nghiệp', beatText: 'Tính hiện giá thuần NPV chiết khấu dòng tiền 10% qua 4 năm 350 tỷ', hasNums: true, expectedEngine: 'FinanceViz.npvCashflow' },
      { discipline: 'Du lịch & Địa lý', beatText: 'Bản đồ hành trình tuyến di sản miền Trung qua Huế và Hội An', expectedEngine: 'GeoViz.mount' },
      { discipline: 'Quản trị Khách sạn', beatText: 'Quy chuẩn bài trí bàn tiệc Âu fine-dining trong nhà hàng', expectedEngine: 'HospitalityViz.tableSetting' },
      { discipline: 'Tiếng Trung', beatText: 'Thứ tự nét viết chữ Hán 好 và phát âm chuẩn', expectedEngine: 'HanziViz.mount' },
      { discipline: 'Ngôn ngữ học', beatText: 'Phân tích cây cú pháp câu gồm cụm danh từ và cụm động từ', expectedEngine: 'EditorialViz.syntaxTree' },
      { discipline: 'Thiết kế Đồ họa', beatText: 'Kiểm tra tỷ lệ tương phản màu chữ chuẩn WCAG 4.5:1', expectedEngine: 'DesignViz.wcagContrast' },
      { discipline: 'Thiết kế Nội thất', beatText: 'Chuyển đổi nhiệt độ màu chiếu sáng nội thất từ 3000K sang 5500K Kelvin', expectedEngine: 'InteriorViz.lighting3d' },
      { discipline: 'Toán Giải tích Tiếp tuyến', beatText: 'Khảo sát đồ thị hàm số và tiếp tuyến đạo hàm trên mặt phẳng', expectedEngine: 'MathViz.plotTangent' },
      { discipline: 'Toán Giải tích Đồ thị', beatText: 'Khảo sát đồ thị hàm số bậc ba trên mặt phẳng tọa độ', expectedEngine: 'MathViz.createAxes2D' },
      { discipline: 'Trí tuệ Nhân tạo', beatText: 'Lan truyền tiến qua các tầng ẩn của mạng nơ-ron nhân tạo', expectedEngine: 'AlgoViz.neuralNet' },
    ];

    const neutralDna = resolveChannelDna('auto', 'Bài giảng Đa ngành');

    for (const c of cases) {
      const detected = detectBeatDomainSimCandidates(c.beatText, Boolean(c.hasNums));
      expect(detected, `Failed candidate detection for ${c.discipline}`).toContain(c.expectedEngine);

      const recipes = matchBeatSpecializedDomainRecipes(c.beatText, Boolean(c.hasNums));
      expect(recipes.map((r) => r.engine)).toContain(c.expectedEngine);

      const plans = planEpisodeVisualVariety([
        { id: 'b0', title: 'Mở đầu', narration: 'Giới thiệu', visualMode: 'title-card' },
        { id: 'b1', title: c.discipline, narration: c.beatText, visualMode: 'h5-scene' },
      ]);
      expect(plans[1].preferredSimEngine).toBe(c.expectedEngine);

      const jit = buildJustInTimeMicroRecipe(plans[1], neutralDna, c.beatText);
      expect(jit).toContain(c.expectedEngine);
      // Token-frugality guard: at most 4 bullet recipes injected per beat!
      const bulletCount = (jit.match(/^- /gm) || []).length;
      expect(bulletCount).toBeLessThanOrEqual(4);

      // Engine fingerprinting recognizes the specialized engine in rendered HTML
      expect(extractUsedSimEngines(`<script>const v = ${c.expectedEngine}("#sim", {});</script>`)).toContain(
        c.expectedEngine,
      );
    }

    // Non-coding slides in a neutral project MUST still ban code-diff-terminal rescue
    const theoryPlans = planEpisodeVisualVariety([
      { id: 'b0', title: 'Mở đầu', narration: 'Giới thiệu', visualMode: 'title-card' },
      { id: 'b1', title: 'Nguyên lý truyền nhiệt', narration: 'Đối lưu nhiệt trong không gian công trình xanh.', visualMode: 'h5-scene' },
    ]);
    expect(theoryPlans[1].bannedDslTemplates).toContain('code-diff-terminal');
    expect(theoryPlans[1].recommendedTools).not.toContain('MotionKit.codeWalkthrough');
  });

  it('classifies 4 textbook section pedagogy modes and extracts multi-discipline chapter entities at 0 tokens', () => {
    expect(
      detectSectionPedagogyKind({
        title: '1.1. Khái niệm và Bản chất của Hợp đồng Dân sự',
        headingLabel: '1.1. Khái niệm',
        rawTextSlice: 'Theo Điều 385 Bộ luật Dân sự, hợp đồng là sự thỏa thuận giữa các bên về việc xác lập quyền và nghĩa vụ.',
      }),
    ).toBe('concept-theory');

    expect(
      detectSectionPedagogyKind({
        title: '2.4. Ví dụ minh họa và Bài tập Định khoản Kế toán',
        headingLabel: '2.4. Bài tập thực hành',
        rawTextSlice: 'Ví dụ 1: Doanh nghiệp thu tiền mặt 150 triệu đồng. Lời giải: Ghi Nợ TK 111 và Có TK 511.',
      }),
    ).toBe('worked-exercise');

    expect(
      detectSectionPedagogyKind({
        title: '3.5. Phân tích Ca lâm sàng Suy tim Cấp',
        headingLabel: '3.5. Ca lâm sàng',
        rawTextSlice: 'Ca lâm sàng 1: Bệnh nhân nam 62 tuổi nhập viện với nhịp tim 118 lần/phút trên ECG.',
      }),
    ).toBe('case-analysis');

    expect(
      detectSectionPedagogyKind({
        title: '4.6. Tổng kết chương & Câu hỏi ôn tập',
        headingLabel: '4.6. Ôn tập chương 4',
        rawTextSlice: 'Hệ thống hóa các kiến thức trọng tâm đã học trong toàn bộ chương 4.',
      }),
    ).toBe('chapter-review');

    const lawAndFinanceBook = [
      '[Trang 1]\nCHƯƠNG 1: PHÁP LUẬT HỢP ĐỒNG VÀ TÀI CHÍNH DỰ ÁN\n1.1. Quy định về giao kết hợp đồng\nTheo Điều 385 và Nghị định 15, các bên giao hàng theo điều kiện FOB và đánh giá chỉ số NPV, IRR.\n' +
        'Hợp đồng thương mại đòi hỏi sự minh bạch về quyền và nghĩa vụ. '.repeat(25),
      '[Trang 4]\n1.2. Phân tích Tình huống Tranh chấp Hợp đồng Xuất khẩu\nTình huống 1: Lô hàng giao tại cảng theo chuẩn TCVN 5574 phát sinh tranh chấp thanh toán qua TK 112.\n' +
        'Phân tích lỗi vi phạm nghĩa vụ giao hàng và hướng giải quyết tại trọng tài. '.repeat(25),
    ].join('\n\n');

    const parsed = parseTextbookOutline({
      sourceFileId: 'src_multi',
      sourceFileName: 'Giao_trinh_Luat_Tai_Chinh.pdf',
      extractedText: lawAndFinanceBook,
    });
    expect(parsed.chapters).toHaveLength(1);
    expect(parsed.chapters[0].sections).toHaveLength(2);
    expect(parsed.chapters[0].sections[0].pedagogyKind).toBe('concept-theory');
    expect(parsed.chapters[0].sections[1].pedagogyKind).toBe('case-analysis');
    expect(parsed.runningSchemas).toEqual(
      expect.arrayContaining(['Điều 385', 'TCVN 5574', 'TK 112']),
    );

    const mockSeries: TextbookSeries = {
      id: 'ser_multi',
      title: parsed.detectedTitle,
      shortCode: parsed.shortCode,
      domain: 'auto',
      sources: [],
      chapters: parsed.chapters,
      imageAssets: [],
      memory: {
        completedEpisodes: [],
        runningSchemas: parsed.runningSchemas,
        glossaryTerms: [],
        toneNote: '',
      },
      visualDefaults: {},
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const block = buildSeriesContinuityBlock({
      series: mockSeries,
      currentSection: parsed.chapters[0].sections[1],
    });
    expect(block).toContain(buildSectionPedagogyDirectiveVi('case-analysis'));
    expect(block).toContain('Điều 385');
  });

  it('prevents 3D mechanical engines on Foreign Language beats and blocks empty-array (parts: []) & tiny (<150px) diagram bugs', () => {
    const langDna = resolveChannelDna('Ngoại ngữ', 'Làm Chủ Tiếng Anh Giao Tiếp');
    const langPlans = planEpisodeVisualVariety(
      [
        { id: 'b0', title: 'Mở đầu', narration: 'Rào cản ngôn ngữ', visualMode: 'title-card' },
        {
          id: 'b1',
          title: 'Từ vựng trọng tâm: Proactive',
          narration: 'Tiền tố Pro- kết hợp gốc từ Active trong tiếng Anh giao tiếp công sở.',
          visualMode: 'h5-scene',
          simulationFamily: 'physical-metaphor',
        },
      ],
      [],
      { forbidTechBoxes: langDna.forbidTechBoxes },
    );
    expect(langPlans[1].preferredSimEngine).not.toMatch(/^ThreeViz\./);
    expect(langPlans[1].recommendedTools.some((t) => t.startsWith('ThreeViz.'))).toBe(false);

    const jitLang = buildJustInTimeMicroRecipe(
      langPlans[1],
      langDna,
      'từ vựng trọng tâm proactive tiền tố pro và gốc từ active tiếng anh',
    );
    expect(jitLang).not.toContain('const viz = ThreeViz.');
    expect(jitLang).toContain('WhiteboardViz.conceptPin');

    // Empty-array payload (`parts: []`) MUST be rejected by auditH5SceneQuality!
    const emptyPartsHtml = `<!DOCTYPE html><html><body><div class="h5-stage"><div id="sim"></div></div><script>
      const viz = ThreeViz.customAssembly("#sim", { title: "Proactive", parts: [] });
      window.__seek = function(p){ viz.setProgress(p); };
    </script></body></html>`;
    const emptyAudit = auditH5SceneQuality(emptyPartsHtml);
    expect(emptyAudit.ok).toBe(false);
    expect(emptyAudit.errors.join(' ')).toContain('parts: []');

    // Cramped < 150px secondary diagram container MUST be rejected by auditH5SceneQuality!
    const tinyFlowHtml = `<!DOCTYPE html><html><head><style>#flow-sim { width: 100%; height: 64px; }</style></head><body><div class="h5-stage"><div id="flow-sim"></div></div><script>
      const viz = MetaphorViz.entityFlow("#flow-sim", { nodes: [{ id: "a", label: "A" }], edges: [] });
      window.__seek = function(p){ viz.setProgress(p); };
    </script></body></html>`;
    const tinyAudit = auditH5SceneQuality(tinyFlowHtml);
    expect(tinyAudit.ok).toBe(false);
    expect(tinyAudit.errors.join(' ')).toContain('150px');

    // Fixed-stage 16:9 fitStage script must reference defined `measureContentUnion(root)` (never undefined `measureContentBox`)
    const themedFixed = applyThemeToH5Html(
      '<!DOCTYPE html><html><body data-stage-mode="fixed"><div class="h5-stage"><h1 class="h5-title">Ghép Câu Hoàn Chỉnh</h1></div></body></html>',
      'cream-editorial',
      { aspectRatio: '16:9' },
    );
    expect(themedFixed).toContain('measureContentUnion(root)');
    expect(themedFixed).not.toContain('measureContentBox(');

    // Vendor runtime contract checks: WhiteboardViz.conceptPin supports { center, branches } & MotionKit uses CSS word spacing
    const wbSrc = fs.readFileSync(path.join(process.cwd(), 'public', 'vendor', 'whiteboard-viz.js'), 'utf8');
    expect(wbSrc).toContain('opts.branches');
    expect(wbSrc).toContain('opts.center');
    const mkSrc = fs.readFileSync(path.join(process.cwd(), 'public', 'vendor', 'motion-kit.js'), 'utf8');
    expect(mkSrc).toContain('.mk-word:not(:last-child)');
    const edSrc = fs.readFileSync(path.join(process.cwd(), 'public', 'vendor', 'editorial-viz.js'), 'utf8');
    expect(edSrc).toContain('opts.pattern');
  });

  it('forbids "BÀI HỌC TIẾP THEO" on standalone single lectures while locking true next chapter title on TextbookSeries episodes', () => {
    const rawHallucinatedSpec: SceneDslSpec = {
      template: 'takeaway-bridge',
      kicker: 'FLASHCARD TỔNG KẾT',
      title: 'Làm Chủ Từ Vựng & Phản Xạ Tự Nhiên',
      coreRule: {
        badge: 'TỪ KHÓA VÀNG',
        headline: 'PROACTIVE /proʊˈæktɪv/',
        detail: 'Chủ động giải quyết vấn đề trước khi nó xảy ra.',
      },
      keyPillars: [
        { title: 'Cấu trúc cốt lõi', desc: 'Be proactive in + V-ing (Chủ động làm gì)', accent: 'green' },
        { title: 'Thử thách phản xạ', desc: "Đặt 1 câu với 'proactive' ngay hôm nay", accent: 'amber' },
      ],
      nextEpisode: {
        badge: 'BÀI HỌC TIẾP THEO',
        title: 'Phản Xạ Tự Nhiên Không Cần Dịch Nhẩm',
        preview: 'Bí quyết tư duy trực tiếp bằng tiếng Anh trong 3 giây.',
      },
    };

    // 1. Standalone single lecture (no series / no chapters) -> MUST strip `nextEpisode` and render ZERO `.tb-bridge` card!
    const standaloneSpec = normalizeClosingTakeawaySpec(rawHallucinatedSpec, null);
    expect(standaloneSpec.template === 'takeaway-bridge' && standaloneSpec.nextEpisode).toBeUndefined();
    const standaloneHtml = compileSceneDslToH5(standaloneSpec, {
      themeId: 'cream-editorial',
      allowNextEpisodeBridge: false,
    });
    expect(standaloneHtml).not.toContain('BÀI HỌC TIẾP THEO');
    expect(standaloneHtml).not.toContain('Phản Xạ Tự Nhiên Không Cần Dịch Nhẩm');
    expect(standaloneHtml).not.toContain('<div class="tb-bridge');

    const standaloneOutro = buildClosingOutroDirective({
      domain: 'Ngoại ngữ',
      projectTitle: 'Làm Chủ Tiếng Anh Giao Tiếp',
      beat: { title: 'Tổng kết', narration: 'Hãy tập đặt một câu ngay.' },
      nextSeriesEpisode: null,
    });
    expect(standaloneOutro.directiveVi).toContain('TUYỆT ĐỐI CẤM vẽ khung/thẻ "BÀI HỌC TIẾP THEO"');

    // 2. Chapter-Series episode WITH a real next section -> renders `.tb-bridge` locked to the TRUE next chapter!
    const realNext = {
      episodeCode: 'C3.5',
      title: 'Bản ghi nhận nguồn và Phân loại bốn họ công cụ AI',
      keyEntities: ['AI tạo sinh', 'AI tìm kiếm'],
    };
    const seriesSpec = normalizeClosingTakeawaySpec(rawHallucinatedSpec, realNext);
    expect(seriesSpec.template === 'takeaway-bridge' && seriesSpec.nextEpisode?.badge).toBe(
      'BÀI HỌC TIẾP THEO · C3.5',
    );
    expect(seriesSpec.template === 'takeaway-bridge' && seriesSpec.nextEpisode?.title).toBe(
      'Bản ghi nhận nguồn và Phân loại bốn họ công cụ AI',
    );
    const seriesHtml = compileSceneDslToH5(seriesSpec, {
      themeId: 'cream-editorial',
      allowNextEpisodeBridge: true,
    });
    expect(seriesHtml).toContain('BÀI HỌC TIẾP THEO · C3.5');
    expect(seriesHtml).toContain('Bản ghi nhận nguồn và Phân loại bốn họ công cụ AI');
    expect(seriesHtml).not.toContain('Phản Xạ Tự Nhiên Không Cần Dịch Nhẩm');
  });

  it('routes Residential/Building Architecture accurately (Parcel Setback vs TOD Zoning, Floor Plan, Low-E Glazing, A-vs-B Contrast & Dynamic Floors)', () => {
    // 1. Residential parcel density (75m² townhouse) MUST route to InteriorViz.lotSetback — NEVER GeoViz.urbanZoning TOD!
    const parcelCandidates = detectBeatDomainSimCandidates(
      'Quy định mật độ xây dựng lô đất nhà phố 75m² (5m × 15m) xây 80% và chừa khoảng lùi sân trước sân sau 20%',
      true,
    );
    expect(parcelCandidates).toContain('InteriorViz.lotSetback');
    expect(parcelCandidates).not.toContain('GeoViz.urbanZoning');

    // Genuine urban/TOD regional planning MUST still route to GeoViz.urbanZoning
    const todCandidates = detectBeatDomainSimCandidates(
      'Quy hoạch phân khu đô thị và bán kính đi bộ quanh ga Metro TOD 5-15 phút',
      true,
    );
    expect(todCandidates).toContain('GeoViz.urbanZoning');

    // Anti-hijack guards: non-residential roof/auditorium plans, auditorium acoustic treatment,
    // urban planning overview/closing, and architectural studio checklists MUST NOT be hijacked into mismatched widgets!
    expect(
      detectBeatDomainSimCandidates('Mái bằng và độ dốc thoát nước 1.5–2% về phễu thu nước mái trên mặt bằng mái'),
    ).not.toContain('InteriorViz.floorPlan');
    expect(
      detectBeatDomainSimCandidates('Hình khối mặt bằng giảng đường hình quạt phản xạ sóng âm tới hàng ghế cuối'),
    ).not.toContain('InteriorViz.floorPlan');
    expect(
      detectBeatDomainSimCandidates('Trước và sau xử lý hội trường: giảm chói lóa và gắn tấm hút âm chống dội âm'),
    ).not.toContain('InteriorViz.lighting3d');
    expect(
      detectBeatDomainSimCandidates('Đô thị và bản chất quy hoạch đô thị trong phát triển bền vững'),
    ).not.toContain('GeoViz.urbanZoning');
    expect(
      detectBeatDomainSimCandidates('Ứng dụng vào đồ án kiến trúc: tổng kết phân tích lực và kiểm tra cấu tạo'),
    ).not.toContain('PhysicsViz.vectorDiagram');

    // 2. Floor functional zoning & Low-E glazing optics route to dedicated architectural engines
    expect(
      detectBeatDomainSimCandidates('Thiết kế liên hoàn tầng 1 phòng khách nối liền bếp ăn không vách ngăn'),
    ).toContain('InteriorViz.floorPlan');
    expect(
      detectBeatDomainSimCandidates('Vật liệu hiện đại kính hộp Low-E 2 lớp cản tia UV và phản xạ tia hồng ngoại'),
    ).toContain('InteriorViz.glazingOptics');

    // 3. Explicit A-vs-B comparison ("So sánh Có vs Không Giếng Trời") MUST prefer dramatic-split-contrast, NOT causal-timeline
    const archDna = resolveChannelDna('Kiến trúc & XD', 'Thiết kế Nhà Phố Hiện Đại 2 Tầng');
    const comparePlans = planEpisodeVisualVariety(
      [
        { id: 's0', title: 'Mở đầu', narration: 'Nhà phố 2 tầng', visualMode: 'title-card' },
        {
          id: 's1',
          title: 'So Sánh: Có vs Không Giếng Trời',
          narration: 'Đối chiếu trực diện nhà ống bít kín thiếu sáng với nhà phố có giếng trời trung tâm đối lưu gió.',
          visualMode: 'h5-scene',
        },
      ],
      [],
      { forbidTechBoxes: archDna.forbidTechBoxes },
    );
    expect(comparePlans[1].simulationFamily).toBe('dramatic-split-contrast');
    expect(comparePlans[1].simulationFamily).not.toBe('causal-timeline');

    // 4. Open-knowledge contract guards against fabricating mandatory QCVN/TCVN caps or defunct QCXDVN labels
    const openContract = buildStoryboardGroundingContract({ mode: 'open-knowledge' });
    expect(openContract).toContain('QCVN 01:2021/BXD');
    expect(openContract).toContain('QCXDVN');

    // 5. Vendor engine contracts: sectionCut supports Array(opts.floors), geo-viz has isParcelLotMode, three-viz explodedArch uses isDarkBodyTheme
    const interiorSrc = fs.readFileSync(path.join(process.cwd(), 'public', 'vendor', 'interior-viz.js'), 'utf8');
    expect(interiorSrc).toContain('Array.isArray(opts.floors)');
    expect(interiorSrc).toContain('lotSetback: lotSetback');
    expect(interiorSrc).toContain('glazingOptics: glazingOptics');
    const geoSrc = fs.readFileSync(path.join(process.cwd(), 'public', 'vendor', 'geo-viz.js'), 'utf8');
    expect(geoSrc).toContain('isParcelLotMode');
    const threeSrc = fs.readFileSync(path.join(process.cwd(), 'public', 'vendor', 'three-viz.js'), 'utf8');
    expect(threeSrc).toContain("var isLight = lineArt || !dark;");
  });

  it('prevents unwanted static stock-photo injection in default auto-hybrid mode and deduplicates scanned PDF page images', () => {
    // 1. Default auto-hybrid MUST NOT inject static Wikimedia stock photos into English, Chinese, Economics, Law, Medical, or CS lectures
    for (const [domain, prompt] of [
      ['Ngoại ngữ', 'Làm chủ Tiếng Anh giao tiếp: từ vựng proactive, ngữ pháp và phản xạ phỏng vấn'],
      ['auto', 'HSK 1 bài 1 phát âm Pinyin và hội thoại chào hỏi tiếng Trung'],
      ['Kinh tế', 'Phân loại tiền tệ M0 M1 M2 và vai trò Ngân hàng Trung ương'],
      ['Kiến trúc', 'Nguyên lý thông gió tự nhiên và giếng trời nhà ống hiện đại'],
      ['Y khoa', 'Cơ chế giải phẫu tuần hoàn máu qua tim và phổi'],
    ]) {
      expect(
        shouldEnableInternetRealPhotos({
          visualMixMode: 'auto-hybrid',
          domain,
          prompt,
          hasUploadedImages: false,
        }),
      ).toBe(false);
    }

    // Explicit photo-canva mode or explicit real-photo request in prompt STILL enables real photos
    expect(
      shouldEnableInternetRealPhotos({
        visualMixMode: 'photo-canva',
        domain: 'Du lịch',
        prompt: 'Phố cổ Hội An',
        hasUploadedImages: false,
      }),
    ).toBe(true);
    expect(
      shouldEnableInternetRealPhotos({
        visualMixMode: 'auto-hybrid',
        domain: 'Du lịch',
        prompt: 'Giới thiệu Phố cổ Hội An có chèn ảnh thật ngoài đời',
        hasUploadedImages: false,
      }),
    ).toBe(true);

    // Context-aware selective photo mode in auto-hybrid:
    // Real-world physical contexts (ports/logistics, retail business, hospitality/travel, interior spaces) allow 1–2 selective split photo slides,
    // while strict-source PDFs and abstract formulas/code/ledgers stay 100% H5!
    for (const [domain, prompt] of [
      ['Logistics', 'Giải mã trực quan Incoterms 2020: container từ cảng bốc lên tàu biển đến cảng dỡ'],
      ['Quản trị Kinh doanh', '5 áp lực Michael Porter và Ma trận SWOT cho doanh nghiệp bán lẻ siêu thị'],
      ['Du lịch - Khách sạn', 'Quy trình đón tiếp khách tại khách sạn 5 sao và hành trình du lịch di sản'],
    ]) {
      expect(
        shouldEnableInternetRealPhotos({
          visualMixMode: 'auto-hybrid',
          domain,
          prompt,
          hasUploadedImages: false,
        }),
      ).toBe(true);
    }
    expect(
      shouldEnableInternetRealPhotos({
        visualMixMode: 'auto-hybrid',
        domain: 'Logistics',
        prompt: 'Incoterms 2020 từ giáo trình PDF',
        hasUploadedImages: false,
        hasStrictSourceDocs: true,
      }),
    ).toBe(false);
    expect(
      shouldEnableInternetRealPhotos({
        visualMixMode: 'auto-hybrid',
        domain: 'Kế toán',
        prompt: 'Phương trình kế toán cơ bản và định khoản Nợ – Có trên tài khoản chữ T',
        hasUploadedImages: false,
      }),
    ).toBe(false);

    // 2. Full-page A4 scanned PDF pages (`— Trang X (Hình Y)` at ~566×800) are detected so raw page scans never flood slides
    expect(
      isFullPagePdfScanAsset({
        name: 'HSK 1 Workbook.pdf — Trang 8 (Hình 3)',
        width: 566,
        height: 800,
      }),
    ).toBe(true);
    expect(
      isFullPagePdfScanAsset({
        name: 'chart-revenue.png',
        width: 800,
        height: 450,
      }),
    ).toBe(false);

    // 3. rebalanceHybridPhotoBeats converts duplicate assetId repeats and back-to-back photos into living H5 scenes
    const raw = sanitizeBeats(
      Array.from({ length: 8 }, (_, idx) => ({
        title: `Cảnh ${idx + 1}`,
        narration: `Nội dung thuyết minh cảnh số ${idx + 1} giải thích bài học.`,
        visualMode: 'image-focus' as const,
        assetId: idx < 5 ? 'scan_p8' : 'scan_p12',
      })),
      'scan_p8',
      1.0,
      [
        { id: 'scan_p8', name: 'Fig 1' },
        { id: 'scan_p12', name: 'Fig 2' },
      ],
    );
    const balanced = rebalanceHybridPhotoBeats(raw, 'auto-hybrid');
    const photoBeats = balanced.filter((b) => b.visualMode === 'image-focus');
    expect(photoBeats.length).toBeLessThanOrEqual(2);
    // Zero duplicate assetIds across image-focus slides
    const photoAssetIds = photoBeats.map((b) => b.assetId);
    expect(new Set(photoAssetIds).size).toBe(photoAssetIds.length);

    // 4. MotionKit exposes choreograph bridge & auditH5SceneQuality blocks invalid jQuery :contains() selectors
    const motionKitSrc = fs.readFileSync(path.join(process.cwd(), 'public', 'vendor', 'motion-kit.js'), 'utf8');
    expect(motionKitSrc).toContain('choreograph: choreograph');
    const badContainsAudit = auditH5SceneQuality(
      `<div class="h5-stage" style="display:grid"><div>1</div><div>2</div><div>3</div><div>4</div></div>
       <script>
         const el = document.querySelectorAll("text:contains('mā')");
         window.__seek = function(p) {};
       </script>`,
    );
    expect(badContainsAudit.ok).toBe(false);
    expect(badContainsAudit.errors.join(' ')).toContain(':contains');
  });

  it('strictly whitelists 3D/mechanical engines for genuine spatial/machine beats and unlocks custom SVG creativity for Pomodoro & general topics', () => {
    // Non-spatial / productivity / humanities beats MUST NOT trigger 3D mechanical engines
    for (const nonSpatial of [
      'Phương pháp Pomodoro: Tập trung làm một việc trong 25 phút với đồng hồ đếm thời gian, nghỉ 5 phút',
      'Lặp lại chu kỳ 4 lượt Pomodoro rồi nghỉ dài 15 đến 30 phút để hồi phục trí lực',
      'Kỹ năng lãnh đạo, quản trị cảm xúc và giao tiếp thuyết phục nơi công sở',
      'Chính sách tiền tệ và lãi suất điều hành của Ngân hàng Trung ương',
    ]) {
      expect(isPhysical3dOrMechanicalBeat(nonSpatial)).toBe(false);
    }

    // Genuine 3D / mechanical / spatial / orbital / architectural beats MUST still unlock 3D WebGL
    for (const spatial3d of [
      'Giải mã cấu tạo động cơ V8 piston xi-lanh và trục quay chính',
      'Mặt cắt đồng tâm lõi và vỏ bọc thép cáp quang biển sâu',
      'Sa bàn khối trắng kiến trúc nghiên cứu góc nắng và bóng đổ công trình',
      'Vệ tinh quay trên quỹ đạo quanh Trái Đất và hệ Mặt Trời',
      'Cấu trúc chuỗi xoắn kép ADN trong sinh học phân tử',
    ]) {
      expect(isPhysical3dOrMechanicalBeat(spatial3d)).toBe(true);
    }

    // Episode planner for Pomodoro NEVER assigns ThreeViz.* and blocks rogue ThreeViz.cylinderCutaway in compliance audit
    const pomoBeats = [
      { id: 'p1', title: 'Bí quyết quả cà chua', narration: 'Khám phá phương pháp Pomodoro.', visualMode: 'title-card' as const },
      { id: 'p2', title: 'Chu kỳ 25 phút vàng', narration: 'Tập trung hoàn toàn 25 phút không điện thoại, dùng đồng hồ đếm ngược.', visualMode: 'h5-scene' as const, simulationFamily: 'layered-cutaway' as const },
      { id: 'p3', title: 'Quãng nghỉ 5 phút', narration: 'Đứng dậy vươn vai uống nước 5 phút.', visualMode: 'h5-scene' as const, simulationFamily: 'dramatic-split-contrast' as const },
      { id: 'p4', title: 'Nhịp điệu 4 lượt', narration: 'Sau 4 lượt tập trung thì nghỉ dài 15-30 phút.', visualMode: 'h5-scene' as const, simulationFamily: 'causal-timeline' as const },
    ];
    const pomoPlans = planEpisodeVisualVariety(pomoBeats);
    for (const pl of pomoPlans.slice(1)) {
      expect(pl.isPhysical3dBeat).toBe(false);
      expect(pl.preferredSimEngine || '').not.toMatch(/^ThreeViz\.|^SimViz\.(?:flowField|cutawayLine)$/);
      expect(pl.forbiddenSimEngines).toContain('ThreeViz.cylinderCutaway');
      expect(pl.forbiddenSimEngines).toContain('ThreeViz.customAssembly');
    }

    const neutralDna = resolveChannelDna('auto', 'Phương pháp Pomodoro: Nghệ thuật Quản trị Thời gian');
    const pomoJit = buildJustInTimeMicroRecipe(pomoPlans[1], neutralDna, pomoBeats[1].narration);
    expect(pomoJit).not.toContain('ThreeViz.cylinderCutaway');
    expect(pomoJit).not.toContain('ThreeViz.customAssembly');
    expect(pomoJit).toContain('data-learning-model="event-trace"');
    expect(pomoJit).toContain('window.__seek(p)');

    // If an LLM ever tries to emit ThreeViz.cylinderCutaway on Pomodoro, auditH5VarietyCompliance rejects it immediately
    const rogueCylinder = auditH5VarietyCompliance(
      '<div class="h5-stage"><script>ThreeViz.cylinderCutaway("#sim", { shells: [{ label: "A" }] });</script></div>',
      pomoPlans[1],
    );
    expect(rogueCylinder.ok).toBe(false);
    expect(rogueCylinder.violations[0]).toContain('LỖI SAI BẢN CHẤT CHỦ ĐỀ');
  });

  it('prevents splitArena repetition within & across lectures, forbids adjacent rescue template repeats, and persists 4 director columns in PostgreSQL', () => {
    // 1. Two comparison beats inside the same episode MUST receive 2 DIFFERENT engines (never erasing splitArena from forbiddenSimEngines!)
    const twoCompareBeats = [
      { id: 'c0', title: 'Mở đầu', narration: 'Giới thiệu', visualMode: 'title-card' as const },
      {
        id: 'c1',
        title: 'So sánh Cách cũ vs Cách mới',
        narration: 'Đối chiếu cách học thụ động với học chủ động.',
        visualMode: 'h5-scene' as const,
        simulationFamily: 'dramatic-split-contrast' as const,
      },
      {
        id: 'c2',
        title: 'Tiến trình áp dụng',
        narration: 'Lộ trình 3 giai đoạn rèn luyện phản xạ.',
        visualMode: 'h5-scene' as const,
        simulationFamily: 'causal-timeline' as const,
      },
      {
        id: 'c3',
        title: 'Đánh đổi Tốc độ vs Độ sâu',
        narration: 'So sánh sự cân bằng giữa tốc độ đọc và độ hiểu sâu.',
        visualMode: 'h5-scene' as const,
        simulationFamily: 'dramatic-split-contrast' as const,
      },
    ];
    const intraPlans = planEpisodeVisualVariety(twoCompareBeats, [], { forbidTechBoxes: true });
    expect(intraPlans[1].preferredSimEngine).toBeDefined();
    expect(intraPlans[3].preferredSimEngine).toBeDefined();
    expect(intraPlans[3].preferredSimEngine).not.toBe(intraPlans[1].preferredSimEngine);
    expect(intraPlans[3].forbiddenSimEngines).toContain(intraPlans[1].preferredSimEngine);

    // 2. Cross-project memory (`priorEpisodeEngines`): if recent projects already used splitArena & balanceScale,
    //    the next project automatically rotates its comparison beat to a fresh contrast engine (xrayDiff / venn / agentSim)!
    const crossPlans = planEpisodeVisualVariety(twoCompareBeats.slice(0, 2), [], {
      forbidTechBoxes: true,
      priorEpisodeEngines: ['MetaphorViz.splitArena', 'MetaphorViz.balanceScale'],
      episodeOrdinal: 2,
    });
    expect(crossPlans[1].preferredSimEngine).not.toBe('MetaphorViz.splitArena');
    expect(crossPlans[1].preferredSimEngine).not.toBe('MetaphorViz.balanceScale');

    // 3. Long 14-beat non-tech lecture NEVER repeats the same reservedRescueTemplate on 2 or 3 consecutive beats!
    const longNonTechBeats = Array.from({ length: 14 }, (_, idx) => ({
      id: `b_${idx + 1}`,
      title: idx === 0 ? 'Mở đầu' : idx === 13 ? 'Tổng kết bài học' : `Luồng trao đổi bước ${idx}`,
      narration: `Phân tích luồng trao đổi và giao tiếp giữa các bên ở chặng số ${idx}.`,
      visualMode: (idx === 0 ? 'title-card' : 'h5-scene') as 'title-card' | 'h5-scene',
    }));
    const longPlans = planEpisodeVisualVariety(longNonTechBeats, [], { forbidTechBoxes: true });
    for (let i = 2; i < longPlans.length - 1; i++) {
      expect(longPlans[i].reservedRescueTemplate).not.toBe(longPlans[i - 1].reservedRescueTemplate);
      if (i >= 3) {
        expect(longPlans[i].reservedRescueTemplate).not.toBe(longPlans[i - 2].reservedRescueTemplate);
      }
    }

    // 4. PostgreSQL schema & mappers persist all 5 Visual Director columns (`simulation_family`, `stage_shell`, `visual_concept`, `animation_action`, `engine_hint`)
    const pgSrc = fs.readFileSync(path.join(process.cwd(), 'src', 'server', 'postgres-db.ts'), 'utf8');
    for (const col of ['simulation_family', 'stage_shell', 'visual_concept', 'animation_action', 'engine_hint']) {
      expect(pgSrc).toContain(`ADD COLUMN IF NOT EXISTS ${col}`);
      expect(pgSrc).toContain(`r.${col}`);
    }
  });

  it('routes 32+ multi-discipline scenarios across all newly-awakened libraries, enforces 3-Tier engineHint + custom-svg-metaphor, and validates parameter schemas', () => {
    // 1. 32-Scenario Multi-Discipline Routing Matrix (including all 5 newly-awakened library groups!)
    const matrix: Array<{ topic: string; text: string; hasNumbers?: boolean; expected: string }> = [
      // Newly-awakened Group 1: SketchViz (Fine Arts, Perspective, Anthropometrics)
      { topic: 'Mỹ thuật Tỷ lệ vàng', text: 'Bố cục xoắn ốc tỷ lệ vàng Fibonacci 1:1.618 trong hội họa Phục Hưng', expected: 'SketchViz.drawGoldenRatio' },
      { topic: 'Ký họa Phối cảnh', text: 'Nguyên lý dựng lưới phối cảnh 2 điểm tụ trên đường chân trời kiến trúc', expected: 'SketchViz.drawPerspectiveBox' },
      { topic: 'Nhân trắc học Vitruvian', text: 'Thước đo tỷ lệ con người Modulor và nhân trắc học tỷ lệ 1.70m', expected: 'SketchViz.drawHumanScale' },
      // Newly-awakened Group 2: Advanced MathViz (Riemann, Derivative Tangent, Matrix Grid, Oxyz Dashed Polyhedron)
      { topic: 'Giải tích Tích phân Riemann', text: 'Bản chất tích phân xác định qua tổng Riemann xấp xỉ diện tích dưới đường cong', expected: 'MathViz.plotRiemannSum' },
      { topic: 'Giải tích Tiếp tuyến Đạo hàm', text: 'Ý nghĩa hình học hệ số góc tiếp tuyến của đạo hàm tại một điểm trên đồ thị', expected: 'MathViz.plotTangent' },
      { topic: 'Đại số tuyến tính Ma trận', text: 'Biến đổi tuyến tính không gian hai chiều qua ma trận biến đổi và định thức diện tích', expected: 'MathViz.drawMatrixGrid' },
      { topic: 'Hình học không gian Oxyz SGK', text: 'Tính thể tích hình chóp S.ABCD có cạnh bên SA vuông góc với mặt đáy và cạnh khuất nét đứt', expected: 'MathViz.drawPolyhedron' },
      // Newly-awakened Group 3: FlowLayout.erdDiagram (Database PK/FK & Crow's Foot 1:N)
      { topic: 'Thiết kế CSDL Quan hệ ERD', text: 'Thiết kế sơ đồ ERD quan hệ 1:N nối khóa chính PK và khóa ngoại FK giữa bảng SinhViên và Lớp', expected: 'FlowLayout.erdDiagram' },
      // Newly-awakened Group 4: EChartsViz (Radar, Funnel AIDA, Scatter Correlation, KPI Gauge)
      { topic: 'Quản trị Nhân sự Radar', text: 'Đánh giá đa chiều khung năng lực ứng viên trên 5 trục bằng biểu đồ radar', expected: 'EChartsViz.radar' },
      { topic: 'Marketing Phễu AIDA', text: 'Phân tích tỷ lệ rơi rụng khách hàng qua phễu chuyển đổi mô hình AIDA từ nhận biết đến mua hàng', expected: 'EChartsViz.funnel' },
      { topic: 'Kinh tế lượng Hồi quy', text: 'Biểu đồ phân tán scatter plot kiểm định tương quan và hồi quy tuyến tính giữa thu nhập và chi tiêu', expected: 'EChartsViz.scatter' },
      { topic: 'Quản trị Hiệu suất KPI', text: 'Theo dõi đồng hồ KPI mức độ hoàn thành mục tiêu doanh số quý đạt 86%', hasNumbers: true, expected: 'EChartsViz.gauge' },
      // Newly-awakened Group 5: MetaphorViz.anchorDrift (AI Hallucination & Semantic Drift)
      { topic: 'AI & Ngôn ngữ Trôi nghĩa', text: 'Hiện tượng trôi nghĩa semantic drift và ảo giác AI khi tóm tắt nhiều tầng đứt neo khỏi nguồn gốc', expected: 'MetaphorViz.anchorDrift' },
      // Cross-check 19 additional disciplines across all 14 specialized libraries
      { topic: 'Điện tử công suất MOSFET', text: 'Mạch khóa bán dẫn MOSFET điều khiển tải DC qua cực cổng R_gate', expected: 'PhysicsViz.mosfetSwitch' },
      { topic: 'Truyền động Cầu H', text: 'Mạch cầu H đảo chiều động cơ một chiều bằng 4 khóa bán dẫn', expected: 'PhysicsViz.hBridge' },
      { topic: 'Điều khiển tự động PID', text: 'Đáp ứng quá độ bộ điều khiển tự động PID giảm độ vọt lố overshoot', expected: 'PhysicsViz.pidStepResponse' },
      { topic: 'Hệ thống điện Cao áp', text: 'Sơ đồ đơn tuyến lưới điện trạm biến áp 220kV và trào lưu công suất', expected: 'PhysicsViz.powerGrid' },
      { topic: 'Sức bền vật liệu Dầm', text: 'Biểu đồ mô-men uốn và độ võng của dầm chịu tải tập trung giữa nhịp', expected: 'PhysicsViz.beamStress' },
      { topic: 'Vi điều khiển Giao thức I2C', text: 'Giản đồ xung số đồng bộ tín hiệu Clock và Data trên bus I2C', expected: 'WaveViz.timing' },
      { topic: 'Hóa hữu cơ Phân tử', text: 'Cấu tạo phân tử vòng benzen C6H6 và liên kết cộng hóa trị', expected: 'ChemViz.molecule' },
      { topic: 'Hóa đại cương Phản ứng', text: 'Phương trình phản ứng hóa học oxi hóa khử có chất xúc tác tạo kết tủa', expected: 'ChemViz.reaction' },
      { topic: 'Y khoa Lâm sàng ECG', text: 'Đọc sóng điện tâm đồ ECG nhịp xoang và phức bộ QRS ở bệnh nhân tim mạch', expected: 'BioMedViz.ecgMonitor' },
      { topic: 'Dược lý Dược động học', text: 'Đường cong dược động học nồng độ thuốc đỉnh Cmax, AUC và cửa sổ điều trị', expected: 'BioMedViz.pkCurve' },
      { topic: 'Thần kinh học Synapse', text: 'Cơ chế giải phóng chất dẫn truyền thần kinh Dopamine qua khe Synapse', expected: 'BioMedViz.synapse' },
      { topic: 'Xây dựng Kết cấu BTCT', text: 'Bố trí cốt thép chịu lực và thép đai tiết diện dầm bê tông cốt thép theo TCVN 5574', expected: 'CivilViz.rebarSection' },
      { topic: 'Quản lý Dự án Đường găng', text: 'Lập sơ đồ Gantt và tìm đường găng CPM cho tiến độ thi công công trình', expected: 'ProjectViz.cpmGantt' },
      { topic: 'Ngoại thương Incoterms', text: 'Ranh giới chuyển giao rủi ro điều kiện FOB giao hàng lên tàu tại cảng xếp', expected: 'FinanceViz.incoterms' },
      { topic: 'Tài chính Chứng khoán', text: 'Phân tích biểu đồ nến Nhật OHLC xác định vùng kháng cự và hỗ trợ giá', expected: 'FinanceViz.candlestick' },
      { topic: 'Kiến trúc Kính Low-E', text: 'Cơ chế kính Low-E hai lớp cản tia UV và phản xạ tia hồng ngoại cách nhiệt', expected: 'InteriorViz.glazingOptics' },
      { topic: 'Thiết kế UI/UX WCAG', text: 'Kiểm tra độ tương phản màu chữ theo tiêu chuẩn WCAG tỷ lệ tương phản 4.5:1', expected: 'DesignViz.wcagContrast' },
      { topic: 'Khách sạn Bàn tiệc Âu', text: 'Quy trình bài trí bàn tiệc fine-dining chuẩn tiệc Âu nhà hàng 5 sao', expected: 'HospitalityViz.tableSetting' },
      { topic: 'Hán ngữ HSK Thứ tự nét', text: 'Hướng dẫn tập viết chữ Hán 好 đúng thứ tự nét và bộ thủ', expected: 'HanziViz.mount' },
      { topic: 'Khoa học Máy tính Sắp xếp', text: 'Mô phỏng thuật toán sắp xếp QuickSort hoán đổi phần tử mảng', expected: 'AlgoViz.arraySort' },
    ];

    const neutralDna = resolveChannelDna('auto', 'Bài giảng Đại học Đa ngành');
    for (const item of matrix) {
      const candidates = detectBeatDomainSimCandidates(item.text, Boolean(item.hasNumbers));
      expect(candidates, `Failed routing for [${item.topic}]`).toContain(item.expected);
      const recipes = matchBeatSpecializedDomainRecipes(item.text, Boolean(item.hasNumbers));
      expect(recipes.some((r) => r.engine === item.expected), `Missing JIT recipe for [${item.expected}]`).toBe(true);
    }

    // 2. 3-Tier `engineHint` & `custom-svg-metaphor` Routing + Whitelist Safety Tests:
    // (a) sanitizeBeats preserves valid `engineHint` ("custom-svg-metaphor" & "EChartsViz.funnel") and strips malformed ones
    const sanitizedHints = sanitizeBeats([
      { title: 'Pomodoro', narration: 'Đồng hồ 25 phút tập trung sâu.', engineHint: 'custom-svg-metaphor' },
      { title: 'Hành trình khách hàng', narration: 'Từ chú ý đến quyết định mua.', engineHint: 'EChartsViz.funnel' },
      { title: 'Xấu', narration: 'Thử tiêm mã lạ.', engineHint: 'javascript:alert(1)' },
    ]);
    expect(sanitizedHints[0].engineHint).toBe('custom-svg-metaphor');
    expect(sanitizedHints[1].engineHint).toBe('EChartsViz.funnel');
    expect(sanitizedHints[2].engineHint).toBeUndefined();

    // (b) Semantic synonym without regex keyword ("4 bước chú ý -> thích thú -> khao khát -> hành động")
    //     routes directly to EChartsViz.funnel when Storyboard AI sets `engineHint: "EChartsViz.funnel"`,
    //     AND rogue `engineHint: "ThreeViz.cylinderCutaway"` on a Law/Soft-Skill beat is BLOCKED!
    //     AND Maslow / Pomodoro beats unlock Tier-2 `custom-svg-metaphor`!
    expect(isBespokeSvgMetaphorBeat('Tháp nhu cầu Maslow 5 tầng từ sinh lý đến tự hiện thực hóa')).toBe(true);
    const tierPlans = planEpisodeVisualVariety([
      { id: 't0', title: 'Mở đầu', narration: 'Giới thiệu bài học', visualMode: 'title-card' },
      {
        id: 't1',
        title: 'Bốn nấc thuyết phục khách hàng',
        narration: 'Khách hàng đi từ thu hút sự chú ý sang thích thú, mong muốn rồi ra quyết định mua.',
        visualMode: 'h5-scene',
        simulationFamily: 'metric-chart-gauge',
        engineHint: 'EChartsViz.funnel',
      },
      {
        id: 't2',
        title: 'Tháp nhu cầu Maslow',
        narration: 'Năm bậc động lực con người từ nhu cầu sinh lý đáy tháp lên đỉnh tự khẳng định.',
        visualMode: 'h5-scene',
        simulationFamily: 'layered-cutaway',
        engineHint: 'custom-svg-metaphor',
      },
      {
        id: 't3',
        title: 'Nguyên tắc giao kết hợp đồng dân sự',
        narration: 'Hai bên tự nguyện thỏa thuận quyền và nghĩa vụ bình đẳng trước pháp luật.',
        visualMode: 'h5-scene',
        simulationFamily: 'physical-metaphor',
        engineHint: 'ThreeViz.cylinderCutaway', // Rogue 3D hint on Law topic -> MUST be overridden!
      },
    ]);
    // A named chart hint does not supply measurements. Keep the learning process
    // rather than inventing funnel values just to honor a cosmetic engine quota.
    expect(tierPlans[1].preferredSimEngine).toBe('custom-svg-metaphor');
    expect(tierPlans[1].teachingDesign?.representation).toBe('condition-evaluation');
    const funnelJit = buildJustInTimeMicroRecipe(tierPlans[1], neutralDna, 'Khách hàng đi từ chú ý đến quyết định mua');
    expect(funnelJit).toContain('data-learning-role');
    expect(funnelJit).not.toContain('EChartsViz.funnel("#sim"');

    expect(tierPlans[2].preferredSimEngine).toBe('custom-svg-metaphor');
    const maslowJit = buildJustInTimeMicroRecipe(tierPlans[2], neutralDna, 'Năm bậc tháp nhu cầu Maslow');
    expect(maslowJit).toContain('custom-svg-metaphor');
    expect(maslowJit).toContain('bespoke-svg');

    expect(tierPlans[3].preferredSimEngine).not.toBe('ThreeViz.cylinderCutaway');
    expect(tierPlans[3].preferredSimEngine || '').not.toMatch(/^ThreeViz\./);

    // 3. Static `< 1ms` Parameter Schema Guards in `auditH5SceneQuality` for newly-awakened libraries:
    const badErdHtml = `<!DOCTYPE html><html><body><div class="h5-stage"><div id="sim"></div></div><script>
      const viz = FlowLayout.erdDiagram("#sim", { title: "Sơ đồ CSDL Sinh viên" });
      window.__seek = function(p){ viz.setProgress(p); };
    </script></body></html>`;
    expect(auditH5SceneQuality(badErdHtml).ok).toBe(false);
    expect(auditH5SceneQuality(badErdHtml).errors.join(' ')).toContain('FlowLayout.erdDiagram');

    const goodErdHtml = `<!DOCTYPE html><html><body><div class="h5-stage"><div id="sim"></div></div><script>
      const viz = FlowLayout.erdDiagram("#sim", {
        title: "Sơ đồ CSDL Sinh viên",
        tables: [{ id: "sv", name: "SINH_VIEN", cols: [{ name: "ma_sv", type: "CHAR(10)", key: "PK" }] }],
        relations: []
      });
      window.__seek = function(p){ viz.setProgress(p); };
    </script></body></html>`;
    expect(auditH5SceneQuality(goodErdHtml).ok).toBe(true);
    expect(extractUsedSimEngines(goodErdHtml)).toContain('FlowLayout.erdDiagram');

    const badRadarHtml = `<!DOCTYPE html><html><body><div class="h5-stage"><div id="sim"></div></div><script>
      const viz = EChartsViz.radar("#sim", { title: "Khung năng lực" });
      window.__seek = function(p){ viz.setProgress(p); };
    </script></body></html>`;
    expect(auditH5SceneQuality(badRadarHtml).ok).toBe(false);

    const badPolyHtml = `<!DOCTYPE html><html><body><div class="h5-stage"><div id="sim"></div></div><script>
      window.__seek = function(p){
        MathViz.drawPolyhedron("#sim", null, [[0,0,0],[1,0,0],[0,1,0],[0,0,1]], [[0,1,2],[0,1,3]]);
      };
    </script></body></html>`;
    expect(auditH5SceneQuality(badPolyHtml).ok).toBe(false);
    expect(auditH5SceneQuality(badPolyHtml).errors.join(' ')).toContain('createCamera3D');
  });

  it('normalizes LLM engineHint aliases, enforces Tier-1 Geometric Precision Guards, supports 16-char splitArena pill labels, and never leaks "Kế toán" onto auto-domain Marketing prompts', () => {
    // 1. Alias normalization for live Gemini Storyboard engineHints
    expect(normalizeEngineHint('ProjectViz.gantt')).toBe('ProjectViz.cpmGantt');
    expect(normalizeEngineHint('DesignViz.layoutGrid')).toBe('DesignViz.typeGrid');
    expect(normalizeEngineHint('DesignViz.drawPerspectiveBox')).toBe('SketchViz.drawPerspectiveBox');
    expect(normalizeEngineHint('InteriorViz.furnitureLayout')).toBe('InteriorViz.floorPlan');
    expect(normalizeEngineHint('CivilViz.structuralPlan')).toBe('CivilViz.rebarSection');
    expect(normalizeEngineHint('PhysicsViz.fluidSim')).toBe('SimViz.flowField');

    const aliasPlans = planEpisodeVisualVariety([
      { id: 'a0', title: 'Mở đầu', narration: 'Giới thiệu', visualMode: 'title-card' },
      {
        id: 'a1',
        title: 'Tiến độ dự án',
        narration: 'Lập biểu đồ các công việc song song và mốc kiểm soát trong quản lý dự án.',
        visualMode: 'h5-scene',
        engineHint: 'ProjectViz.gantt',
      },
      {
        id: 'a2',
        title: 'Tỷ lệ vàng φ = 1,618 và Xoắn ốc Fibonacci',
        narration: 'Dựng hình chữ nhật vàng và đường xoắn ốc Fibonacci trong bố cục hội họa.',
        visualMode: 'h5-scene',
      },
    ]);
    expect(aliasPlans[1].preferredSimEngine).toBe('ProjectViz.cpmGantt');
    expect(aliasPlans[2].preferredSimEngine).toBe('SketchViz.drawGoldenRatio');
    expect(aliasPlans[2].varietyPromptVi).toContain('BẮT BUỘC gọi hàm `SketchViz.drawGoldenRatio`');
    expect(aliasPlans[2].varietyPromptVi).not.toContain('hoặc tự vẽ `<svg');

    // 2. Geometric Precision Guards in auditH5SceneQuality (reject tangled hand-coded Golden Spiral arcs & all-dashed 3D pyramids)
    const handDrawnGoldenHtml = `<!DOCTYPE html><html><body><div class="h5-stage"><h1>Tỷ lệ vàng φ = 1,618</h1><svg viewBox="0 0 400 260"><path d="M 50 200 A 120 120 0 0 1 170 80 A 74 74 0 0 1 244 154" stroke="#d97706" fill="none"/></svg></div><script>window.__seek=function(){};</script></body></html>`;
    const goldenAudit = auditH5SceneQuality(handDrawnGoldenHtml);
    expect(goldenAudit.ok).toBe(false);
    expect(goldenAudit.errors.join(' ')).toContain('SketchViz.drawGoldenRatio');

    const handDrawnPyramidHtml = `<!DOCTYPE html><html><body><div class="h5-stage"><h1>Hình chóp S.ABCD có SA vuông góc đáy</h1><svg viewBox="0 0 400 280">
      <line x1="120" y1="60" x2="80" y2="210" stroke="#334155" stroke-dasharray="6,4"/>
      <line x1="120" y1="60" x2="260" y2="210" stroke="#334155" stroke-dasharray="6,4"/>
      <line x1="120" y1="60" x2="310" y2="165" stroke="#334155" stroke-dasharray="6,4"/>
      <line x1="80" y1="210" x2="170" y2="165" stroke="#334155" stroke-dasharray="6,4"/>
    </svg></div><script>window.__seek=function(){};</script></body></html>`;
    const pyramidAudit = auditH5SceneQuality(handDrawnPyramidHtml);
    expect(pyramidAudit.ok).toBe(false);
    expect(pyramidAudit.errors.join(' ')).toContain('MathViz.drawPolyhedron');

    // 3. Auto-domain Marketing prompt must NEVER leak "Kế toán"
    const mktDna = resolveChannelDna('auto', 'Tháp Maslow và Phễu AIDA trong Marketing');
    expect(mktDna.shortLabelVi).not.toContain('Kế toán');
    const mktUserPrompt = buildH5UserPrompt({
      domain: 'auto',
      projectTitle: 'Tháp Maslow và Phễu AIDA trong Marketing',
      aspectRatio: '16:9',
      beatIndex: 1,
      totalBeats: 9,
      beat: {
        id: 'b2',
        title: 'Tháp nhu cầu Maslow 5 tầng',
        narration: 'Năm tầng động lực từ sinh lý, an toàn, xã hội, tôn trọng đến tự khẳng định bản thân.',
        durationMs: 16000,
        visualMode: 'h5-scene',
        focusX: 0.5,
        focusY: 0.5,
        zoomFrom: 1,
        zoomTo: 1.05,
        annotations: [],
      },
    });
    expect(mktUserPrompt).not.toContain('Kế toán');

    // 4. MetaphorViz.splitArena supports up to 16-char centerLabel pills ("GIAO THOA" never truncated to 6 chars)
    const mvSrc = fs.readFileSync(path.join(process.cwd(), 'public', 'vendor', 'metaphor-viz.js'), 'utf8');
    expect(mvSrc).toContain('clipWords(rawCenter, 16)');
    expect(mvSrc).not.toContain("String(opts.centerLabel || '↔').slice(0, 6)");

    // 5. Stage shell CSS must NEVER force `flex-direction: column !important` on `.h5-sim-pane` (which glues side-by-side ERD tables at 0px gap!)
    const themedErdShell = applyThemeToH5Html(
      '<!DOCTYPE html><html><body><div class="h5-stage" data-shell="sim-right-notes-left"><div class="h5-body"><div class="h5-notes-pane"></div><div class="h5-sim-pane"><div class="t1">KHOA</div><div class="t2">SINH_VIEN</div></div></div></div></body></html>',
      'cream-editorial',
      { aspectRatio: '16:9' },
    );
    expect(themedErdShell).not.toMatch(/\.h5-stage\[data-shell="sim-right-notes-left"\]\s*\.h5-sim-pane\s*\{[^}]*flex-direction:\s*column\s*!important/);
    expect(themedErdShell).toContain(':where(.h5-sim-pane)');

    // 6. Warm cream editorial skin must use clean canonical surface tokens + radial background (NEVER horizontal 26px zebra stripes!)
    for (const bg of CORE_VISUAL_BACKGROUNDS) {
      const skinCss = buildVisualArtStyleSkinCss(bg.artStyleId);
      expect(skinCss).toContain('background-size:');
      expect(skinCss).not.toContain('100% 26px');
    }
    const editorialSkin = buildVisualArtStyleSkinCss('editorial-flat-vector');
    expect(editorialSkin).toContain('--bg: #F7F5F0');
    expect(editorialSkin).toContain('--st-bg: #F7F5F0');
  });

  it('enforces Motion-First & Zero-CSS-War 5-Pillar Architecture (7 Cinematic Archetypes >=30% frameless, @layer studio-stagekit 0 !important, defensive polyfill auto-strip, and single-beat regen freedom)', () => {
    // Pillar 1: 10-beat episode (9 H5 scenes) achieves >= 4 distinct Cinematic Archetypes, >= 30% frameless-canvas, and 0 adjacent archetype repeats
    const tenBeats = [
      { id: 'm0', title: 'Mở đầu Giải tích & Kinh tế', narration: 'Khám phá ý nghĩa hình học và ứng dụng thực tiễn.', visualMode: 'title-card' as const },
      { id: 'm1', title: 'Tổng diện tích Riemann dưới đường cong', narration: 'Chia miền diện tích dưới đồ thị thành các hình chữ nhật tổng Riemann xấp xỉ tích phân xác định.', visualMode: 'h5-scene' as const },
      { id: 'm2', title: 'Con số 86% hiệu suất hội tụ', narration: 'Khi tăng số lát cắt lên 64 dải, độ chính xác diện tích đạt 86% và tiến sát giới hạn thực.', visualMode: 'h5-scene' as const },
      { id: 'm3', title: 'Ba chặng tư duy Giải tích', narration: 'Ba bước cốt lõi từ rời rạc hóa miền tính, lập tổng hữu hạn đến lấy giới hạn vô cùng.', visualMode: 'h5-scene' as const },
      { id: 'm4', title: 'Hệ số góc tiếp tuyến đạo hàm', narration: 'Ý nghĩa hình học hệ số góc tiếp tuyến của đạo hàm tại một điểm trên đường cong.', visualMode: 'h5-scene' as const },
      { id: 'm5', title: 'Đối chiếu Sai phân hữu hạn vs Đạo hàm tức thời', narration: 'So sánh tốc độ biến thiên trung bình trên dây cung với đạo hàm tức thời tại điểm tiếp xúc.', visualMode: 'h5-scene' as const },
      { id: 'm6', title: 'Lộ trình lịch sử từ Newton đến Riemann', narration: 'Dòng thời gian tiến hóa các mốc giải tích từ thế kỷ 17 đến định nghĩa chặt chẽ của Riemann.', visualMode: 'h5-scene' as const },
      { id: 'm7', title: 'Biến đổi tuyến tính ma trận 2 chiều', narration: 'Biến đổi tuyến tính không gian hai chiều qua ma trận biến đổi và định thức diện tích.', visualMode: 'h5-scene' as const },
      { id: 'm8', title: 'Ứng dụng tính thặng dư tiêu dùng', narration: 'Cán cân đánh đổi lợi ích và chi phí biên trên đồ thị cung cầu thị trường.', visualMode: 'h5-scene' as const },
      { id: 'm9', title: 'Đúc kết cốt lõi Giải tích', narration: 'Tổng kết mối liên hệ nghịch đảo giữa đạo hàm và tích phân trong định lý cơ bản.', visualMode: 'h5-scene' as const },
    ];
    const episodePlans = planEpisodeVisualVariety(tenBeats);
    const h5Plans = episodePlans.slice(1);
    const archetypes = h5Plans.map((p) => p.sceneArchetype);
    const uniqueArchetypes = new Set(archetypes);
    const framelessCount = archetypes.filter((a) => a === 'frameless-canvas').length;

    expect(uniqueArchetypes.size).toBeGreaterThanOrEqual(4);
    expect(framelessCount / h5Plans.length).toBeGreaterThanOrEqual(0.3);
    expect(h5Plans.at(-1)?.teachingDesign?.phase).toBe('closing');
    expect(h5Plans.at(-1)?.sceneArchetype).not.toBe('editorial-takeaway');
    expect(h5Plans.at(-1)?.teachingDesign?.preserveModel).toBe(true);
    expect(h5Plans.every(p=>p.teachingDesign?.operation && p.teachingDesign?.representation)).toBe(true);

    // enforceStageShellInHtml preserves open StageKit DOM (.st-canvas) and stamps data-archetype cleanly
    const framelessPlan = h5Plans.find((p) => p.sceneArchetype === 'frameless-canvas')!;
    const enforcedFrameless = enforceStageShellInHtml(
      '<!DOCTYPE html><html><body data-stage-mode="fixed"><div class="h5-stage"><div class="h5-hdr"><h1 class="h5-title">Test</h1></div><div class="h5-body"><div class="st-canvas" id="sim"></div><div class="st-caption">Chốt</div></div></div></body></html>',
      framelessPlan,
    );
    expect(enforcedFrameless).toContain('data-archetype="frameless-canvas"');
    expect(extractStageShellFromHtml(enforcedFrameless)).toBe('frameless-canvas');

    // System Prompt teaches StageKit 7 Archetypes instead of mandating white .h5-sim-pane on every slide
    const sysPrompt = buildH5SystemPrompt('16:9', false, 'Đồ họa Toán học', 'cream-editorial');
    expect(sysPrompt).toContain('data-archetype="frameless-canvas"');
    expect(sysPrompt).toContain('data-archetype="hero-stat-spotlight"');
    expect(sysPrompt).toContain('data-archetype="triptych-story-strip"');
    expect(sysPrompt).toContain('@layer studio-stagekit');

    // Pillar 2: Unified :root --st-* tokens & @layer studio-stagekit with ZERO !important declarations inside the layer
    const themedStageKit = applyThemeToH5Html(enforcedFrameless, 'cream-editorial', { aspectRatio: '16:9' });
    expect(themedStageKit).toContain('--st-bg:');
    expect(themedStageKit).toContain('--st-surface:');
    expect(themedStageKit).toContain('--st-ink:');
    expect(themedStageKit).toContain('--st-accent:');
    const stageKitLayerMatch = themedStageKit.match(/@layer\s+studio-stagekit\s*\{([\s\S]*?)\n {2}\}\n {2}@media\s*\(max-aspect-ratio/);
    expect(stageKitLayerMatch).not.toBeNull();
    expect(stageKitLayerMatch![1]).not.toContain('!important');
    expect(themedStageKit).toContain('.h5-stage[data-archetype="frameless-canvas"] .h5-hdr');

    // Pillar 3a: Auto-strip defensive LLM polyfills (`if (!window.X)`, `typeof window.X === 'undefined'`, `||`, ternary) -> 100% PASS on Attempt 1
    const defensivePolyfillHtml = `<!DOCTYPE html><html><body data-stage-mode="fixed">
      <div class="h5-stage" data-archetype="frameless-canvas" data-shell="frameless-canvas">
        <div class="h5-hdr"><span class="h5-badge">TOÁN</span><h1 class="h5-title">Tỷ lệ vàng & Tích phân</h1></div>
        <div class="h5-body"><div class="st-canvas" id="sim"></div></div>
      </div>
      <script>
        if (!window.SketchViz) {
          window.SketchViz = { create: function(){ return {}; }, drawGoldenRatio: function(){} };
        }
        if (typeof window.MathViz === 'undefined') {
          window.MathViz = { plotRiemannSum: function(){} };
        }
        window.MetaphorViz = window.MetaphorViz || { splitArena: function(){} };
        const EditorialViz = typeof window.EditorialViz !== 'undefined' ? window.EditorialViz : { timeline: function(){} };
        const rc = SketchViz.create("#sim");
        SketchViz.drawGoldenRatio(rc, "#sim", { height: 260, steps: 6 });
        window.__seek = function(p) { SketchViz.reveal("#sim", p); };
      </script></body></html>`;
    const sanitizedPolyfill = sanitizeH5Html(defensivePolyfillHtml);
    const polyfillQuality = auditH5SceneQuality(sanitizedPolyfill);
    expect(polyfillQuality.ok, `Expected auto-stripped polyfill to pass, got: ${polyfillQuality.errors.join(' | ')}`).toBe(true);

    // Unconditional destructive mock override (`window.SketchViz = { ... }` without guard) MUST still be caught!
    const unconditionalMockHtml = sanitizeH5Html(`<!DOCTYPE html><html><body><div class="h5-stage"><div id="sim"></div></div><script>
      window.SketchViz = { create: function(){}, drawGoldenRatio: function(){} };
      window.__seek = function(){};
    </script></body></html>`);
    expect(auditH5SceneQuality(unconditionalMockHtml).ok).toBe(false);

    // Pillar 3b: Single-beat regeneration (`regenerateBeatIndex`) NEVER self-bans or locks onto its own prior draft
    const regenBeats = [
      { id: 'r0', title: 'Mở đầu', narration: 'Giới thiệu', visualMode: 'title-card' as const },
      {
        id: 'r1',
        title: 'Tổng Riemann tích phân xác định',
        narration: 'Bản chất tích phân xác định qua tổng Riemann xấp xỉ diện tích dưới đường cong.',
        visualMode: 'h5-scene' as const,
        // Pretend Beat 1 previously fell back to WhiteboardViz.conceptPin or already had MathViz.plotRiemannSum
        h5Html: '<div class="h5-stage"><script>WhiteboardViz.conceptPin("#sim", { center: { title: "Cũ" }, branches: [{ title: "A" }] });</script></div>',
      },
      {
        id: 'r2',
        title: 'Đối chiếu 2 phương pháp',
        narration: 'So sánh cách cũ và cách mới.',
        visualMode: 'h5-scene' as const,
        h5Html: '<div class="h5-stage"><script>MetaphorViz.splitArena("#sim", { left: { title: "A" }, right: { title: "B" } });</script></div>',
      },
    ];
    const regenPlans = planEpisodeVisualVariety(regenBeats, [], { regenerateBeatIndex: 1 });
    // Beat 1 re-Discovers its optimal Tier-1 MathViz.plotRiemannSum instead of locking onto old WhiteboardViz.conceptPin,
    // while still forbidding Beat 2's MetaphorViz.splitArena!
    expect(regenPlans[1].preferredSimEngine).toBe('MathViz.plotRiemannSum');
    expect(regenPlans[1].forbiddenSimEngines).not.toContain('MathViz.plotRiemannSum');
    expect(regenPlans[1].forbiddenSimEngines).toContain('MetaphorViz.splitArena');

    // Pillar 3c: Static Ox/Oy coordinate axes (<path/line marker-end>) with animated Riemann bars pass auditH5SceneQuality 100%!
    const calculusAxesHtml = `<!DOCTYPE html><html><body data-stage-mode="fixed"><div class="h5-stage" data-archetype="frameless-canvas">
      <div class="h5-hdr"><h1 class="h5-title">Tổng Riemann</h1></div>
      <div class="h5-body"><div class="st-canvas">
        <svg viewBox="0 0 600 340">
          <defs><marker id="arr" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><polygon points="0 0,6 3,0 6"/></marker></defs>
          <path d="M 40 290 L 560 290" stroke="#475569" stroke-width="2" marker-end="url(#arr)"/>
          <path d="M 60 310 L 60 30" stroke="#475569" stroke-width="2" marker-end="url(#arr)"/>
          <rect class="rbar" x="100" y="160" width="40" height="130" fill="#38bdf8"/>
          <rect class="rbar" x="145" y="120" width="40" height="170" fill="#38bdf8"/>
        </svg>
      </div></div></div>
      <script>
        const tl = gsap.timeline({ paused: true });
        gsap.set(".rbar", { opacity: 0 });
        tl.to(".rbar", { opacity: 1, stagger: 0.1 });
        window.__seek = function(p){ tl.progress(p); };
      </script></body></html>`;
    expect(auditH5SceneQuality(calculusAxesHtml)).toEqual({ ok: true, errors: [] });
  });
});
