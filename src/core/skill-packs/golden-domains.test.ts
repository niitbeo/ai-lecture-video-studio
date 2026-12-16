import { describe, expect, it } from 'vitest';
import {
  DOMAIN_SKILL_PACK_LIST,
  buildScopedH5DomainBrief,
  buildScopedStoryboardCatalog,
  isDslAllowedInPack,
  isEngineAllowedInPack,
  resolveDomainSkillPack,
  resolveSameFamilyFallback,
  sanitizeBeatVisualPlan,
  type DomainPackId,
} from '@/core/skill-packs';
import { planEpisodeVisualVariety } from '@/core/episode-visual-variety';
import {
  compileDecisionTreeToH5,
  compileEChartsCompareToH5,
  parseAndValidateDecisionTreeSpec,
  parseAndValidateEChartsCompareSpec,
} from '@/core/typed-scene-compilers';
import { sourceClaimIssues } from '@/core/source-validation';

describe('8-Faculty Golden Domain Skill-Pack Regression Suite', () => {
  const facultyCases: Array<{
    expectedPack: DomainPackId;
    domain: string;
    title: string;
    mustAllowEngine: string;
    mustForbidEngines: string[];
    mustForbidDsl: string[];
  }> = [
    {
      expectedPack: 'cs-ai',
      domain: 'CNTT',
      title: 'CNTT-AI · C1.2 — Các bài toán học máy và mô hình cây quyết định',
      mustAllowEngine: 'AlgoViz.treeGraph',
      mustForbidEngines: ['LangViz.dialogueStage', 'HanziViz.mount', 'MetaphorViz.balanceScale', 'BioMedViz.ecgMonitor'],
      mustForbidDsl: ['pitfall-track', 'matrix-2x2'],
    },
    {
      expectedPack: 'architecture-design',
      domain: 'Kiến trúc & Nội thất',
      title: 'Thông gió tự nhiên nhà ống & quy tắc phối màu 60-30-10',
      mustAllowEngine: 'InteriorViz.floorPlan',
      mustForbidEngines: ['LangViz.dialogueStage', 'AlgoViz.codeStepper', 'FinanceViz.tAccountLedger'],
      mustForbidDsl: ['live-code-sim', 'pitfall-track', 'decision-tree'],
    },
    {
      expectedPack: 'civil-construction',
      domain: 'Xây dựng Cầu đường',
      title: 'Thiết kế mặt cắt áo đường mềm & tiến độ đường găng CPM',
      mustAllowEngine: 'CivilViz.roadSection',
      mustForbidEngines: ['LangViz.sentenceSurgery', 'AlgoViz.memoryMap', 'FinanceViz.candlestick'],
      mustForbidDsl: ['live-code-sim', 'pitfall-track', 'decision-tree'],
    },
    {
      expectedPack: 'electrical-electronics',
      domain: 'Điện - Điện tử',
      title: 'Phân tích mạch RLC nối tiếp và giản đồ xung PWM trên Oscilloscope',
      mustAllowEngine: 'PhysicsViz.circuitSim',
      mustForbidEngines: ['LangViz.dialogueStage', 'InteriorViz.floorPlan', 'FinanceViz.tAccountLedger'],
      mustForbidDsl: ['pitfall-track', 'matrix-2x2', 'decision-tree'],
    },
    {
      expectedPack: 'finance-econ',
      domain: 'Kinh tế - Kế toán - Ngân hàng',
      title: 'Định khoản tài khoản chữ T và chính sách lãi suất ngân hàng trung ương',
      mustAllowEngine: 'FinanceViz.tAccountLedger',
      mustForbidEngines: ['LangViz.legoSentence', 'AlgoViz.treeGraph', 'CivilViz.roadSection'],
      mustForbidDsl: ['live-code-sim', 'code-diff-terminal', 'decision-tree'],
    },
    {
      expectedPack: 'foreign-language',
      domain: 'Ngoại ngữ',
      title: 'Tiếng Anh thương mại: Sự hòa hợp chủ ngữ và động từ',
      mustAllowEngine: 'LangViz.sentenceSurgery',
      mustForbidEngines: ['MetaphorViz.balanceScale', 'AlgoViz.treeGraph', 'FinanceViz.tAccountLedger'],
      mustForbidDsl: ['live-code-sim', 'elk-diagram', 'pitfall-track', 'matrix-2x2'],
    },
    {
      expectedPack: 'tourism-hospitality',
      domain: 'Du lịch - Khách sạn',
      title: 'Chiết tính giá tour trọn gói và quản trị chỉ số RevPAR khách sạn 5 sao',
      mustAllowEngine: 'HospitalityViz.tourCosting',
      mustForbidEngines: ['LangViz.dialogueStage', 'AlgoViz.codeStepper', 'CivilViz.rebarSection'],
      mustForbidDsl: ['live-code-sim', 'decision-tree', 'pitfall-track'],
    },
    {
      expectedPack: 'general-academic',
      domain: 'Đại cương',
      title: 'Phương pháp tư duy phản biện và xác suất cơ bản',
      mustAllowEngine: 'MathViz.functionPlot',
      mustForbidEngines: ['LangViz.dialogueStage', 'BioMedViz.ecgMonitor', 'Cad3DViz.assemble'],
      mustForbidDsl: ['live-code-sim', 'pitfall-track'],
    },
  ];

  it('resolves all 8 university faculties deterministically with 0% cross-domain bleed', () => {
    for (const c of facultyCases) {
      const pack = resolveDomainSkillPack({ domain: c.domain, projectTitle: c.title });
      expect(pack.id).toBe(c.expectedPack);
      expect(isEngineAllowedInPack(pack, c.mustAllowEngine)).toBe(true);
      for (const badEng of c.mustForbidEngines) {
        expect(isEngineAllowedInPack(pack, badEng), `${pack.id} must forbid ${badEng}`).toBe(false);
      }
      for (const badDsl of c.mustForbidDsl) {
        expect(isDslAllowedInPack(pack, badDsl), `${pack.id} must forbid DSL ${badDsl}`).toBe(false);
      }
    }
  });

  it('keeps scoped Storyboard prompts compact (< 2,400 chars) and free of Medical/Mechanical bloat', () => {
    for (const pack of DOMAIN_SKILL_PACK_LIST) {
      const catalog = buildScopedStoryboardCatalog(pack);
      const brief = buildScopedH5DomainBrief(pack);
      expect(catalog.length).toBeLessThan(2400);
      expect(brief.length).toBeLessThan(1200);
      expect(catalog).not.toContain('BioMedViz');
      expect(catalog).not.toContain('Cad3DViz');
    }
  });

  it('blocks polysemous Vietnamese traps via Semantic VisualPlan & Skill Pack Solver (zero regex hacks)', () => {
    const csPack = resolveDomainSkillPack({
      domain: 'CNTT',
      projectTitle: 'CNTT-AI · C1.2 — Cây quyết định',
    });

    // Trap 1: ML beat titled "cuộc hội thoại nhị phân" trying to inject LangViz.dialogueStage
    const sanitizedDialogueTrap = sanitizeBeatVisualPlan(
      {
        domainPackId: 'cs-ai',
        lane: 'typed-compiler',
        visualPrimitive: 'LangViz.dialogueStage',
        pedagogicalGoal: 'hierarchy',
        dataRequirements: { hasNumericData: false, hasExplicitCode: false, hasDiagramStructure: true },
      },
      csPack,
    );
    expect(sanitizedDialogueTrap?.visualPrimitive).toBe('decision-tree');
    expect(sanitizedDialogueTrap?.lane).toBe('typed-compiler');

    // Trap 2: ML beat without numbers trying to use SimViz.isotypeGrid
    const sanitizedIsotypeTrap = sanitizeBeatVisualPlan(
      {
        domainPackId: 'cs-ai',
        lane: 'creative-sandbox',
        visualPrimitive: 'SimViz.isotypeGrid',
        pedagogicalGoal: 'comparison',
        dataRequirements: { hasNumericData: false, hasExplicitCode: false, hasDiagramStructure: false },
      },
      csPack,
    );
    expect(sanitizedIsotypeTrap?.visualPrimitive).not.toBe('SimViz.isotypeGrid');

    // Trap 3: ML Figure 1.2 diagram beat with hasExplicitCode=false cannot trigger live-code-sim
    const plans = planEpisodeVisualVariety(
      [
        {
          id: 'b1',
          title: 'Mô hình Cây quyết định và cuộc hội thoại nhị phân',
          narration: 'Cây quyết định đặt chuỗi câu hỏi có hoặc không để phân loại dữ liệu.',
          visualMode: 'h5-scene',
          visualPlan: sanitizedDialogueTrap,
        },
        {
          id: 'b2',
          title: 'Cấu trúc Hình 1.2: Nút trong, Nút lá và Nhánh Trái Phải',
          narration: 'Nút trong hình chữ nhật hỏi đặc trưng, nhánh trái là no và nhánh phải là yes.',
          visualMode: 'h5-scene',
          h5TemplateId: 'dsl:live-code-sim',
          visualPlan: {
            domainPackId: 'cs-ai',
            lane: 'typed-compiler',
            visualPrimitive: 'decision-tree',
            pedagogicalGoal: 'hierarchy',
            dataRequirements: { hasNumericData: false, hasExplicitCode: false, hasDiagramStructure: true },
          },
        },
      ],
      [],
      { domain: 'CNTT', projectTitle: 'CNTT-AI · C1.2 — Cây quyết định' },
    );

    expect(plans[0].skillPackId).toBe('cs-ai');
    expect(plans[0].forbiddenSimEngines).toContain('LangViz.dialogueStage');
    expect(plans[0].bannedDslTemplates).toContain('pitfall-track');
    expect(plans[0].bannedDslTemplates).toContain('matrix-2x2');
    expect(plans[1].bannedDslTemplates).toContain('live-code-sim');
    expect(plans[1].preferredTypedCompiler).toBe('decision-tree');
    expect(plans[1].sameFamilyFallback).toBe('decision-tree');
  });

  it('provides Same-Family Fallback across every faculty without ever jumping to pitfall-track', () => {
    for (const pack of DOMAIN_SKILL_PACK_LIST) {
      const fb = resolveSameFamilyFallback(pack, 'data-evidence', { hasNumericData: true });
      expect(fb).not.toBe('pitfall-track');
    }
  });

  it('compiles Lane A typed decision-tree and echarts-compare specs deterministically', () => {
    const dtParsed = parseAndValidateDecisionTreeSpec(
      JSON.stringify({
        template: 'decision-tree',
        badge: 'HÌNH 1.2 · CÂY QUYẾT ĐỊNH',
        title: 'Nút trong, Nút lá và Nhánh Trái Phải',
        caption: 'Nhánh trái là no, nhánh phải là yes; nút lá chốt dự đoán.',
        nodes: [
          { id: 'r', kind: 'internal', label: 'isSystems?' },
          { id: 'm', kind: 'internal', label: 'morning?' },
          { id: 't', kind: 'internal', label: 'takenOtherSys?' },
          { id: 'l1', kind: 'leaf', label: 'like', tone: 'positive' },
          { id: 'l2', kind: 'leaf', label: 'nah', tone: 'negative' },
        ],
        edges: [
          { from: 'r', to: 'm', label: 'no', branch: 'left' },
          { from: 'r', to: 't', label: 'yes', branch: 'right' },
          { from: 'm', to: 'l1', label: 'no', branch: 'left' },
          { from: 'm', to: 'l2', label: 'yes', branch: 'right' },
        ],
      }),
    );
    expect(dtParsed.ok).toBe(true);
    if (dtParsed.ok) {
      const html = compileDecisionTreeToH5(dtParsed.spec, { themeId: 'slate-academic' });
      expect(html).toContain('data-dsl-skin="decision-tree"');
      expect(html).toContain('window.__seek');
      expect(html).toContain('isSystems?');
      expect(html).toContain('marker-end="url(#dt-arrow)"');
    }

    const ecParsed = parseAndValidateEChartsCompareSpec(
      JSON.stringify({
        template: 'echarts-compare',
        badge: 'HÌNH 1.3 · BIỂU ĐỒ TẦN SUẤT',
        title: 'Đặc trưng nào giúp phân tách nhãn tốt hơn?',
        caption: 'easy giữ nguyên 60%/40%, còn systems tách biệt rõ hai nhãn.',
        panels: [
          {
            title: 'Đặc trưng: easy',
            verdict: 'Không giúp ích',
            verdictTone: 'bad',
            categories: ['no', 'yes'],
            unit: '%',
            series: [
              { name: 'like', values: [60, 60] },
              { name: 'nah', values: [40, 40] },
            ],
          },
          {
            title: 'Đặc trưng: systems',
            verdict: 'Tách biệt rõ',
            verdictTone: 'good',
            categories: ['no', 'yes'],
            unit: '%',
            series: [
              { name: 'like', values: [100, 20] },
              { name: 'nah', values: [0, 80] },
            ],
          },
        ],
      }),
    );
    expect(ecParsed.ok).toBe(true);
    if (ecParsed.ok) {
      const html = compileEChartsCompareToH5(ecParsed.spec, { themeId: 'midnight-tech' });
      expect(html).toContain('data-dsl-skin="echarts-compare"');
      expect(html).toContain('window.EChartsViz');
      expect(html).toContain('window.__seek');
    }
  });

  it('keeps structured source grounding free of PDF caption & ratio false positives while catching real negation inversions', () => {
    const pdfSource = [
      'no Figure 1.3: A histogram of labels for (a) easy (no/yes) and (b) systems.',
      'Algorithm 1 DecisionTreeTrain: if all labels are no then return Leaf(no).',
      'Không được tự ý sửa dữ liệu gốc trước khi kiểm định.',
    ].join('\n');

    expect(sourceClaimIssues(pdfSource, 'Figure 1.3 · Histogram of labels')).toEqual([]);
    expect(sourceClaimIssues(pdfSource, 'Tỷ lệ 60%/40% của đặc trưng easy')).toEqual([]);
    expect(
      sourceClaimIssues(pdfSource, 'Được tự ý sửa dữ liệu gốc trước khi kiểm định.').some((s) =>
        s.startsWith('Cần đối chiếu phủ định'),
      ),
    ).toBe(true);
  });

  it('routes all 4 Economics & Business majors (Accounting, Business Admin, Finance-Banking, Logistics & SCM) to finance-econ', () => {
    const prompts = [
      'Bài giảng Nguyên lý Kế toán: Bảng cân đối kế toán và Định khoản Nợ – Có trên tài khoản chữ T',
      'Bài giảng Quản trị Chiến lược (QTKD): Mô hình 5 áp lực Porter và Ma trận SWOT',
      'Bài giảng Tài chính Doanh nghiệp: Giá trị thời gian của tiền NPV, IRR và chiết khấu WACC',
      'Bài giảng Logistics & Xuất nhập khẩu: Điều kiện Incoterms 2020 EXW, FOB, CIF, DDP',
      'Bài giảng Quản trị Logistics: Kho bãi Cross-docking và vận tải đa phương thức (đường bộ – đường biển – đường sắt)',
      'Bài giảng Quản lý Chuỗi cung ứng (SCM): Hiệu ứng Roi da (Bullwhip Effect) và mô hình tồn kho EOQ',
    ];
    for (const contentHint of prompts) {
      expect(resolveDomainSkillPack({ contentHint }).id, contentHint).toBe('finance-econ');
    }
  });
});
