import { describe, expect, it } from 'vitest';
import {
  buildSceneDslSystemPrompt,
  compileSceneDslToH5,
  parseAndValidateSceneDsl,
  resolveLayoutVariant,
  resolveSceneSkin,
  shouldUseStructuredDsl,
  type SceneDslSpec,
} from '@/core/scene-dsl-compiler';
import { auditH5SceneQuality } from '@/server/h5-generator';
import { applyThemeToH5Html, sanitizeH5Html } from '@/core/video-dsl';

const ALL_10_SPECS: SceneDslSpec[] = [
  {
    template: 'chart-waterfall',
    kicker: 'ĐỊNH GIÁ DỰ ÁN',
    title: 'Chiết khấu Dòng tiền & NPV',
    chartTitle: 'Thác Dòng tiền về Hiện tại (Tỷ VNĐ)',
    badge: 'r = 10%',
    labels: ['Vốn gốc', 'PV Năm 1', 'PV Năm 2', 'NPV Ròng'],
    values: [-100, 54.5, 66.1, 20.6],
    isTotal: [true, false, false, true],
    unit: 'tỷ',
    heroKpi: { label: 'NPV Ròng', value: '+20.6 Tỷ', desc: 'Dự án sinh lời vượt chi phí vốn.', tone: 'green' },
    summaryRows: [
      { label: 'Vốn gốc ban đầu', value: '-100 tỷ', tone: 'blue' },
      { label: 'NPV Ròng', value: '+20.6 tỷ', tone: 'green', bold: true },
    ],
  },
  {
    template: 'chart-line',
    kicker: 'TÀI CHÍNH',
    title: 'Lãi kép vs Lãi đơn',
    chartTitle: 'Tăng trưởng 10 năm (Triệu VNĐ)',
    labels: ['Năm 0', 'Năm 5', 'Năm 10'],
    datasets: [
      { label: 'Lãi kép', data: [100, 161.1, 259.4], fill: true },
      { label: 'Lãi đơn', data: [100, 150, 200] },
    ],
    heroKpi: { label: 'Chênh lệch', value: '+59.4 tr', tone: 'amber' },
  },
  {
    template: 'chart-bar',
    kicker: 'KẾ TOÁN',
    title: 'Dồn tích vs Tiền mặt',
    chartTitle: 'Thời điểm ghi nhận doanh thu (Triệu)',
    labels: ['Tháng 12', 'Tháng 1'],
    datasets: [
      { label: 'Dồn tích', data: [100, 0] },
      { label: 'Tiền mặt', data: [0, 100] },
    ],
    unit: 'tr',
    cards: [{ title: 'Chuẩn VAS/IFRS', body: 'Ghi nhận ngay khi chuyển giao rủi ro.', accent: 'blue' }],
  },
  {
    template: 'chart-donut',
    kicker: 'BẢNG CÂN ĐỐI',
    title: 'Cơ cấu Tổng Tài sản',
    chartTitle: 'Cơ cấu Tài sản (1.000 tỷ)',
    labels: ['TSCĐ', 'Tồn kho', 'Phải thu', 'Tiền mặt'],
    values: [380, 240, 200, 180],
    centerText: '1.000 tỷ',
    centerSub: 'Tổng Tài sản',
    banner: { title: 'Tài sản (1.000) = Nợ (420) + VCSH (580)' },
  },
  {
    template: 'architecture-flow',
    kicker: 'KIẾN TRÚC HỆ THỐNG',
    title: 'Load Balancer & Redis Cache',
    diagramTitle: 'Luồng request chịu tải 100k RPS',
    iconPack: 'tech',
    nodes: [
      { id: 'c', label: 'Client', sub: '100k users', icon: 'users', accent: 'cyan' },
      { id: 'lb', label: 'Nginx LB', sub: 'Round-robin', icon: 'load-balancer', accent: 'blue' },
      { id: 'rd', label: 'Redis Cache', sub: 'Hit 94%', icon: 'redis', accent: 'amber' },
      { id: 'db', label: 'PostgreSQL', sub: 'Primary DB', icon: 'database', accent: 'green' },
    ],
    edges: [
      { from: 'c', to: 'lb', label: 'HTTPS', accent: 'cyan' },
      { from: 'lb', to: 'rd', label: 'Lookup', accent: 'amber' },
      { from: 'rd', to: 'db', label: 'Miss 6%', accent: 'green', dashed: true },
    ],
    cards: [{ title: 'Giảm 94% tải DB', body: 'Redis hấp thụ truy vấn đọc nóng.', accent: 'amber' }],
  },
  {
    template: 'matrix-2x2',
    kicker: 'LOGISTICS',
    title: 'Ma trận Chi phí & Tốc độ Vận tải',
    xAxis: { label: 'TỐC ĐỘ GIAO HÀNG', low: 'Chậm', high: 'Nhanh' },
    yAxis: { low: 'Chi phí thấp', high: 'Chi phí cao' },
    quadrants: [
      { title: 'Vùng không tối ưu', body: 'Đắt & Chậm', muted: true },
      { title: 'Đường Hàng Không', badge: 'TỐC ĐỘ TỐI ĐA', body: 'Hàng giá trị cao.', footer: '1–3 ngày', icon: 'plane', accent: 'red' },
      { title: 'Đường Biển', badge: 'TỐI ƯU CHI PHÍ', body: 'Chiếm > 80% thương mại.', footer: '18–30 ngày', accent: 'blue' },
      { title: 'Đường Bộ', badge: 'LINH HOẠT', body: 'Door-to-door.', footer: '2–5 ngày', icon: 'compass', accent: 'amber' },
    ],
    footerKpi: { label: 'Nguyên tắc tối ưu:', value: 'Cân bằng Lead Time & Cước phí' },
  },
  {
    template: 't-account-ledger',
    kicker: 'GHI SỔ KÉP',
    title: 'Tài khoản Chữ T (TK 111)',
    accounts: [
      {
        name: 'Tiền mặt (TK 111)',
        debits: [{ label: 'Thu bán hàng', amount: '+150 tr' }],
        credits: [{ label: 'Mua thiết bị', amount: '-150 tr' }],
        totalDebit: '150 tr',
        totalCredit: '150 tr',
      },
    ],
    equation: {
      leftLabel: 'Tổng phát sinh Nợ',
      leftValue: '150 tr',
      rightLabel: 'Tổng phát sinh Có',
      rightValue: '150 tr',
      statusText: 'CÂN BẰNG TUYỆT ĐỐI',
    },
  },
  {
    template: 'geo-route',
    kicker: 'HÀNH LANG QUỐC GIA',
    title: 'Trục Bắc – Nam 3 Cửa ngõ Cảng biển',
    region: 'vietnam',
    stops: [
      { id: 'haiphong', label: 'Hải Phòng', title: 'Cảng Hải Phòng', desc: 'Cửa ngõ miền Bắc.' },
      { id: 'danang', label: 'Đà Nẵng', title: 'Cảng Đà Nẵng', desc: 'Trung chuyển miền Trung.' },
      { id: 'hcmc', label: 'TP.HCM', title: 'Cát Lái – Cái Mép', desc: 'Hơn 65% sản lượng container.' },
    ],
  },
  {
    template: 'comparison-vs',
    kicker: 'CHUYỂN ĐỔI SỐ',
    title: 'Chuỗi Truyền thống vs Chuỗi Số hóa',
    left: { title: 'Truyền thống', badge: 'Đứt gãy', accent: 'red', points: ['Dữ liệu trễ 1–2 tuần', 'Tồn kho dự phòng lớn'] },
    right: { title: 'Số hóa ERP + RFID', badge: 'Real-time', accent: 'green', points: ['Đồng bộ tức thì', 'Tồn kho tinh gọn JIT'] },
    tableRows: [{ criteria: 'Dữ liệu', leftVal: 'Excel rời rạc', rightVal: 'Thời gian thực' }],
  },
  {
    template: 'steps-checklist',
    kicker: 'TỔNG KẾT',
    title: 'Công thức EOQ & Quy trình 3 Bước',
    formula: { latex: 'Q^* = \\sqrt{\\frac{2DS}{H}}', caption: 'Sản lượng đặt hàng kinh tế tối ưu' },
    steps: [
      { num: '01', title: 'Xác định nhu cầu D', desc: 'Dự báo sản lượng tiêu thụ cả năm.' },
      { num: '02', title: 'Tính chi phí S & H', desc: 'Chi phí đặt hàng và lưu kho đơn vị.' },
      { num: '03', title: 'Thiết lập ROP', desc: 'Điểm đặt hàng lại theo Lead Time.' },
    ],
    takeaway: { label: 'Mục tiêu', text: 'Tối thiểu hóa tổng chi phí tồn kho' },
  },
  {
    template: 'funnel-filter',
    kicker: 'TNAIM · C3.1',
    title: 'Ba tiêu chí sàng lọc phần việc con người phải giữ',
    stages: [
      { label: 'Tiêu chí 1', title: 'Trách nhiệm pháp lý & đạo đức', desc: 'Kết luận, khuyến nghị, tuyên bố sự thật.', accent: 'blue' },
      { label: 'Tiêu chí 2', title: 'Phán đoán giá trị xung đột', desc: 'Cân nhắc khi hiệu quả xung đột với công bằng.', accent: 'amber' },
      { label: 'Tiêu chí 3', title: 'Kiểm chứng độc lập (Bước 4)', desc: 'Neo vào tài liệu, cơ sở dữ liệu, mã chạy được.', accent: 'green' },
    ],
    output: { label: 'Kết luận', title: 'CON NGƯỜI BẮT BUỘC GIỮ LẠI', accent: 'red' },
  },
  {
    template: 'swimlane-handoff',
    kicker: 'CỘNG TÁC NGƯỜI – AI',
    title: 'Sơ đồ làn trao gậy tiếp sức 6 bước',
    lanes: [
      {
        role: 'Người cầm lái (Mở đầu)',
        badge: 'Bước 1 & 2',
        accent: 'blue',
        steps: [
          { num: '1', title: 'Phân rã nhiệm vụ', sub: 'Tách rõ các việc con' },
          { num: '2', title: 'Quyết định ranh giới', sub: 'Xác định phần người giữ' },
        ],
      },
      {
        role: 'AI tăng tốc (Kỹ thuật)',
        badge: 'Bước 3 & 5',
        accent: 'green',
        steps: [
          { num: '3', title: 'Thực thi từ prompt', sub: 'Tạo nháp nhanh theo ràng buộc' },
          { num: '5', title: 'Tinh chỉnh bản nháp', sub: 'Tối ưu diễn đạt & cấu trúc' },
        ],
      },
      {
        role: 'Người khóa sổ (Kiểm soát)',
        badge: 'Bước 4 & 6',
        accent: 'amber',
        steps: [
          { num: '4', title: 'Kiểm chứng độc lập', sub: 'Đối chiếu nguồn gốc & số liệu' },
          { num: '6', title: 'Chịu trách nhiệm cuối', sub: 'Ký tên & công bố sản phẩm' },
        ],
      },
    ],
    handoffNote: 'Mỗi lần trao gậy đều kèm tiêu chí kiểm chứng rõ ràng.',
  },
  {
    template: 'pitfall-track',
    kicker: 'BẢNG 3.2',
    title: 'Hai hình mẫu sai lầm: Giao khoán & Từ chối',
    trackLabel: 'Trục 6 bước cộng tác chuẩn',
    arcLabel: 'NHẢY CÓC — BỎ QUA BƯỚC 2, 4, 6',
    steps: [
      { num: '1', label: 'Phân rã' },
      { num: '2', label: 'Ranh giới', skipped: true },
      { num: '3', label: 'Prompt' },
      { num: '4', label: 'Kiểm chứng', skipped: true },
      { num: '5', label: 'Tinh chỉnh' },
      { num: '6', label: 'Trách nhiệm', skipped: true },
    ],
    pitfalls: [
      {
        badge: 'Sai lầm 1',
        title: 'Giao khoán (Over-reliance)',
        behavior: 'Đưa cả nhiệm vụ cho AI, sửa chính tả rồi nộp ngay.',
        consequence: 'Để lọt sai lệch ngầm (số liệu sai, nguồn bịa).',
        accent: 'red',
      },
      {
        badge: 'Sai lầm 2',
        title: 'Từ chối (Under-utilization)',
        behavior: 'Hoàn toàn không dùng AI vì thiếu tin tưởng.',
        consequence: 'Lãng phí thời gian ở các tác vụ lặp lại.',
        accent: 'amber',
      },
    ],
  },
  {
    template: 'code-diff-terminal',
    kicker: 'KỸ THUẬT PROMPT',
    title: 'Nâng cấp Prompt từ v1.0 sang v1.1',
    fileName: 'prompt_v1.1.diff',
    lines: [
      { kind: 'del', text: 'Tóm tắt tài liệu này giúp tôi.' },
      { kind: 'add', text: 'Vai trò: Trợ lý học thuật phân tích giáo trình.' },
      { kind: 'add', text: 'Ràng buộc: Chỉ dùng số liệu có thật, trích rõ trang.' },
      { kind: 'ctx', text: 'Định dạng: Bảng 3 cột (Khái niệm | Nguồn | Lưu ý).' },
    ],
    consoleTitle: 'Kiểm chứng đầu ra',
    consoleLines: [
      { text: 'PASS: 100% khái niệm khớp trang 1–11', tone: 'ok' },
      { text: 'PASS: 0 công thức / số liệu bịa đặt', tone: 'ok' },
    ],
  },
  {
    template: 'concept-spotlight',
    kicker: 'NGUYÊN TẮC CỐT LÕI',
    title: 'Biên giới công nghệ lởm chởm',
    center: {
      badge: 'JAGGED FRONTIER',
      title: 'Năng lực AI không phải vòng tròn đều',
      subtitle: 'Hai nhiệm vụ trông khó ngang nhau nhưng AI làm rất giỏi việc này và sai nặng ở việc kia.',
      accent: 'cyan',
    },
    satellites: [
      { label: 'Trong biên', title: 'Sáng tạo & Viết nháp', desc: 'Tăng tốc độ hoàn thành và nâng chất lượng bản nháp.', accent: 'green' },
      { label: 'Ngoài biên', title: 'Suy luận & Đối chiếu', desc: 'Dễ bỏ sót ngữ cảnh và tạo sai lệch ngầm khó phát hiện.', accent: 'red' },
    ],
    footerNote: 'Luôn kiểm tra nhiệm vụ nằm trong hay ngoài biên trước khi giao AI.',
  },
  {
    template: 'takeaway-bridge',
    kicker: 'TỔNG KẾT TẬP C3.1',
    title: 'Chốt quy trình & Cầu nối tập tiếp theo',
    coreRule: {
      badge: 'NGUYÊN TẮC VÀNG',
      headline: 'Con người giữ quyền phân định ranh giới và kiểm chứng cuối cùng',
      detail: 'Vận hành đủ 6 bước cộng tác Người – AI giúp tận dụng tốc độ của máy mà vẫn giữ 100% độ chính xác học thuật.',
      accent: 'cyan',
    },
    keyPillars: [
      { title: '1. Ranh giới rõ', desc: 'Áp dụng 3 tiêu chí sàng lọc trước khi giao việc.', accent: 'blue' },
      { title: '2. Kiểm chứng độc lập', desc: 'Đối chiếu số liệu & nguồn gốc nguyên bản.', accent: 'green' },
    ],
    nextEpisode: {
      badge: 'TẬP TIẾP THEO · C3.2',
      title: 'Kỹ thuật Prompt và Nhật ký phiên bản',
      preview: 'Học 5 thành tố cấu trúc prompt chuẩn và cách ghi nhật ký tái lập được.',
    },
  },
];

describe('Structured Scene DSL Compiler (OpenMAIC Hybrid)', () => {
  it('compiles all 10 templates into valid, zero-bug, theme-ready H5 HTML passing auditH5SceneQuality', () => {
    for (const spec of ALL_10_SPECS) {
      const lightHtml = compileSceneDslToH5(spec, { themeId: 'cream-editorial', aspectRatio: '16:9' });
      const darkHtml = compileSceneDslToH5(spec, { themeId: 'midnight-tech', aspectRatio: '9:16', channelDnaId: 'tech-canvas' });

      expect(auditH5SceneQuality(lightHtml), `Light template ${spec.template}`).toEqual({ ok: true, errors: [] });
      expect(auditH5SceneQuality(darkHtml), `Dark template ${spec.template}`).toEqual({ ok: true, errors: [] });
      expect(lightHtml).toContain('@media (max-aspect-ratio: 1/1)');
      expect(lightHtml).toContain('window.__seek');
    }

    // Verify lazy injection triggers cleanly ONLY for what the compiled template uses
    const wfHtml = compileSceneDslToH5(ALL_10_SPECS[0], { themeId: 'cream-editorial' });
    const themedWf = applyThemeToH5Html(wfHtml, 'cream-editorial', {
      gsapUrl: '/vendor/gsap.min.js',
      mathVendorBaseUrl: 'http://localhost:3100/vendor',
    });
    expect(themedWf).toContain('chart-viz.js');
    expect(themedWf).not.toContain('geo-viz.js');
    expect(themedWf).not.toContain('tech-icons.js');
  });

  it('parses markdown-fenced JSON Scene DSL and rejects invalid payloads', () => {
    const wrapped = '```json\n' + JSON.stringify(ALL_10_SPECS[0]) + '\n```';
    const ok = parseAndValidateSceneDsl(wrapped);
    expect(ok.ok).toBe(true);
    if (ok.ok) expect(ok.spec.template).toBe('chart-waterfall');

    const badTpl = parseAndValidateSceneDsl('{"template":"unknown-foo","title":"Test"}');
    expect(badTpl.ok).toBe(false);

    const badWaterfall = parseAndValidateSceneDsl('{"template":"chart-waterfall","title":"X","labels":["A"],"values":[1]}');
    expect(badWaterfall.ok).toBe(false);

    expect(buildSceneDslSystemPrompt()).toContain('chart-waterfall');
  });

  it('auto-routes ONLY pure business/chart/map scenes to Structured DSL and keeps ALL algorithms/simulations in Creative Raw H5', () => {
    // Pure finance waterfall / tourism map / logistics matrix -> Structured DSL (0-bug, ~85% token saving!)
    expect(
      shouldUseStructuredDsl({
        renderMode: 'auto',
        domain: 'Tài chính - Ngân hàng',
        projectTitle: 'Định giá Dự án NPV',
        beatTitle: 'Thác dòng tiền chiết khấu NPV',
        narration: 'Dòng tiền năm 1 và năm 2 được chiết khấu về hiện tại...',
      }),
    ).toBe(true);

    expect(
      shouldUseStructuredDsl({
        renderMode: 'auto',
        domain: 'Quản trị dịch vụ du lịch và lữ hành',
        projectTitle: 'Hành trình Di sản Việt Nam',
        beatTitle: 'Bản đồ Hành trình Xuyên Việt',
        narration: 'Tuyến du lịch từ Hà Nội qua Hạ Long, Huế, Đà Nẵng đến TP.HCM.',
      }),
    ).toBe(true);

    // Algorithms, AI, Math, Simulations (e.g. Gradient Descent!) -> MUST stay Creative Raw H5!
    expect(
      shouldUseStructuredDsl({
        renderMode: 'auto',
        domain: 'auto',
        projectTitle: 'Gradient Descent: Thuật Toán Tối Ưu Hóa AI',
        beatTitle: 'Khái niệm Hàm Mất Mát',
        narration: 'Hàm mất mát L đo khoảng cách giữa dự đoán và thực tế trên đường cong parabol.',
      }),
    ).toBe(false);

    expect(
      shouldUseStructuredDsl({
        renderMode: 'auto',
        domain: 'Công nghệ thông tin',
        projectTitle: 'Thuật toán sắp xếp QuickSort',
        beatTitle: 'Minh họa chia mảng theo Pivot',
        narration: 'Các phần tử nhỏ hơn Pivot dời sang trái, lớn hơn dời sang phải.',
      }),
    ).toBe(false);

    // Bespoke electronics circuit / 3D WebGL -> Creative Raw H5
    expect(
      shouldUseStructuredDsl({
        renderMode: 'auto',
        domain: 'Công nghệ Kỹ thuật Điện - Điện tử',
        projectTitle: 'Điều khiển Động cơ DC',
        beatTitle: 'Mạch Cầu H 4 MOSFET & Sóng PWM',
        narration: 'Cặp MOSFET Q1 và Q4 dẫn dòng tạo chiều quay thuận trên dao động ký Oscilloscope.',
      }),
    ).toBe(false);

    expect(
      shouldUseStructuredDsl({
        renderMode: 'auto',
        domain: 'Toán học',
        projectTitle: 'Hình học không gian 3D',
        beatTitle: 'Giao tuyến mặt phẳng và hình nón',
        narration: 'Khối đặc 3D cắt bởi mặt phẳng nghiêng.',
      }),
    ).toBe(false);

    // Explicit overrides always win
    expect(
      shouldUseStructuredDsl({
        renderMode: 'creative',
        domain: 'Tài chính',
        projectTitle: 'NPV',
        beatTitle: 'Thác dòng tiền NPV',
        narration: 'NPV',
      }),
    ).toBe(false);

    expect(
      shouldUseStructuredDsl({
        renderMode: 'structured',
        domain: 'Điện tử',
        projectTitle: 'Mạch Cầu H',
        beatTitle: 'MOSFET',
        narration: 'MOSFET',
      }),
    ).toBe(true);
  });

  it('assigns distinct art-direction skins per major and varies layout compositions across beats', () => {
    const hotelSkin = resolveSceneSkin({ domain: 'Quản trị khách sạn', beatIndex: 0 });
    const tourismSkin = resolveSceneSkin({ domain: 'Quản trị dịch vụ du lịch và lữ hành', beatIndex: 0 });
    const langSkin = resolveSceneSkin({ domain: 'Ngôn ngữ Anh', beatIndex: 0 });
    const financeSkin = resolveSceneSkin({ domain: 'Tài chính - Ngân hàng', beatIndex: 0 });
    const logisticsSkin = resolveSceneSkin({ domain: 'Logistics và Quản lý chuỗi cung ứng', beatIndex: 0 });

    const distinctIds = new Set([hotelSkin.id, tourismSkin.id, langSkin.id, financeSkin.id, logisticsSkin.id]);
    expect(distinctIds.size).toBe(5);

    // Beat #5 (index 4) on chart-line activates dramatic cinema-spotlight dark contrast inside light courses
    const spotlightSkin = resolveSceneSkin({ domain: 'Quản trị khách sạn', beatIndex: 4, template: 'chart-line' });
    expect(spotlightSkin.id).toBe('cinema-spotlight');
    expect(spotlightSkin.isDark).toBe(true);

    // Layout variants alternate across beat indices so consecutive slides never feel repetitive
    const v0 = resolveLayoutVariant(ALL_10_SPECS[1], { beatIndex: 0 });
    const v1 = resolveLayoutVariant(ALL_10_SPECS[1], { beatIndex: 1 });
    expect(v0).not.toBe(v1);

    const html = compileSceneDslToH5(ALL_10_SPECS[3], { domain: 'Quản trị khách sạn', beatIndex: 1 });
    expect(html).toContain('data-dsl-skin="hotel-luxury"');
    expect(html).toContain('layout-split-right');
    expect(html).not.toContain('h5-top-rule');

    // Respects Storyboard Visual Director sceneKind classification FIRST
    expect(
      shouldUseStructuredDsl({
        renderMode: 'auto',
        sceneKind: 'chart-finance',
        domain: 'Tự động',
        projectTitle: 'Phân tích dự án',
        beatTitle: 'Dòng tiền',
        narration: 'Dòng tiền 5 năm.',
      }),
    ).toBe(true);

    expect(
      shouldUseStructuredDsl({
        renderMode: 'auto',
        sceneKind: 'algo-code',
        domain: 'Kinh tế',
        projectTitle: 'Python cho Tài chính',
        beatTitle: 'Vòng lặp tính NPV',
        narration: 'Mô phỏng code từng bước.',
      }),
    ).toBe(false);
  });

  it('routes conceptual database/system architecture diagrams to deterministic DSL while keeping SQL code steppers creative, and blocks SVG/GSAP pitfalls', () => {
    // Conceptual DB / Client-Server / Backup Encryption diagrams -> deterministic Scene DSL (0 SVG coordinate bugs!)
    expect(
      shouldUseStructuredDsl({
        renderMode: 'auto',
        domain: 'Hệ quản trị cơ sở dữ liệu',
        projectTitle: 'HEQTCSDL · C1.3 — Các hệ cơ sở dữ liệu',
        beatTitle: 'Hệ cơ sở dữ liệu cá nhân',
        narration: 'Toàn bộ CSDL lưu trữ tập trung trên một máy đơn, không trao đổi dữ liệu với máy khác.',
      }),
    ).toBe(true);

    expect(
      shouldUseStructuredDsl({
        renderMode: 'auto',
        domain: 'Hệ quản trị cơ sở dữ liệu',
        projectTitle: 'HEQTCSDL · C1.4 — Giới thiệu SQL Server',
        beatTitle: 'Tính năng Backup Encryption',
        narration: 'SQL Server tự động mã hóa bản sao lưu và giới hạn quyền khôi phục cho người dùng được chỉ định.',
      }),
    ).toBe(true);

    // Live SQL / T-SQL syntax & code stepper beats -> stay Creative Raw H5!
    expect(
      shouldUseStructuredDsl({
        renderMode: 'auto',
        domain: 'Hệ quản trị cơ sở dữ liệu',
        projectTitle: 'HEQTCSDL · C2.1 — Truy vấn SELECT',
        beatTitle: 'Cú pháp câu lệnh SELECT và JOIN',
        narration: 'Viết lệnh SELECT * FROM SINH_VIEN JOIN LOP để lọc dữ liệu mẫu.',
      }),
    ).toBe(false);

    // auditH5SceneQuality blocks banned GSAP motionPath:, <g> strokeWidth over text, and <rect> text overflow
    const badMotionPath = `<!DOCTYPE html><html><body><svg viewBox="0 0 400 200"><circle id="p" cx="10" cy="10" r="4"/></svg><script>gsap.to("#p",{motionPath:{path:"#l"}});window.__seek=function(p){};</script></body></html>`;
    const mpAudit = auditH5SceneQuality(badMotionPath);
    expect(mpAudit.ok).toBe(false);
    expect(mpAudit.errors.some((e) => e.includes('motionPath'))).toBe(true);

    const badGroupStroke = `<!DOCTYPE html><html><body><svg viewBox="0 0 400 200"><g id="node-db"><rect width="120" height="50"/><text x="60" y="25">CSDL</text></g></svg><script>gsap.to("#node-db",{stroke:"#34D399",strokeWidth:3});window.__seek=function(p){};</script></body></html>`;
    const gsAudit = auditH5SceneQuality(badGroupStroke);
    expect(gsAudit.ok).toBe(false);
    expect(gsAudit.errors.some((e) => e.includes('strokeWidth'))).toBe(true);

    const badBoxOverflow = `<!DOCTYPE html><html><body><svg viewBox="0 0 400 200"><g id="n1"><rect width="60" height="40"/><text x="30" y="24" font-size="13">Máy chủ SQL Server</text></g></svg><script>window.__seek=function(p){};</script></body></html>`;
    const ovAudit = auditH5SceneQuality(badBoxOverflow);
    expect(ovAudit.ok).toBe(false);
    expect(ovAudit.errors.some((e) => e.includes('tràn khỏi hộp'))).toBe(true);

    // auditH5SceneQuality blocks non-existent GSAP 3 timeline methods (.addClass / .addClassOpacity) & narrow 16:9 max-width caps
    const badAddClass = `<!DOCTYPE html><html><body><div class="h5-stage"><div class="h5-card" id="c1">Test</div></div><script>const tl=gsap.timeline({paused:true});tl.to("#c1",{opacity:1}).addClass("#c1","active");window.__seek=function(p){tl.progress(p);};</script></body></html>`;
    const acAudit = auditH5SceneQuality(badAddClass);
    expect(acAudit.ok).toBe(false);
    expect(acAudit.errors.some((e) => e.includes('addClass'))).toBe(true);

    const badAddClassOp = `<!DOCTYPE html><html><body><div class="h5-stage"><div class="h5-card" id="c1">Test</div></div><script>const tl=gsap.timeline({paused:true});tl.to("#c1",{opacity:1}).addClassOpacity("#c1",0.3);window.__seek=function(p){tl.progress(p);};</script></body></html>`;
    const acoAudit = auditH5SceneQuality(badAddClassOp);
    expect(acoAudit.ok).toBe(false);
    expect(acoAudit.errors.some((e) => e.includes('addClass'))).toBe(true);

    const badNarrow169 = `<!DOCTYPE html><html><head><style>.h5-body { max-width: 580px; margin: 0 auto; }</style></head><body><div class="h5-stage"><div class="h5-body"><div class="h5-card">Narrow</div></div></div><script>window.__seek=function(p){};</script></body></html>`;
    const nwAudit = auditH5SceneQuality(badNarrow169);
    expect(nwAudit.ok).toBe(false);
    expect(nwAudit.errors.some((e) => e.includes('max-width'))).toBe(true);

    const badShortDash = `<!DOCTYPE html><html><body><div class="h5-stage"><svg viewBox="0 0 400 300"><path id="p1" d="M 200 60 L 200 110 L 90 110 L 90 210" stroke="#F87171" stroke-dasharray="200" stroke-dashoffset="200" fill="none"/></svg></div><script>const tl=gsap.timeline({paused:true});tl.to("#p1",{strokeDashoffset:0});window.__seek=function(p){tl.progress(p);};</script></body></html>`;
    const sdAudit = auditH5SceneQuality(badShortDash);
    expect(sdAudit.ok).toBe(false);
    expect(sdAudit.errors.some((e) => e.includes('getTotalLength'))).toBe(true);

    // Pure non-marker curve/line draw-in is auto-healed by sanitizeH5Html via SVG2 `pathLength="200"` (eliminating floating tail bars!),
    // while exposed `marker-end` paths without `opacity="0"` MUST STILL be caught even AFTER sanitizeH5Html (__svgArcFlagShim's getTotalLength)!
    const sanitizedPureDash = sanitizeH5Html(badShortDash);
    expect(sanitizedPureDash).toContain('pathLength="200"');
    expect(auditH5SceneQuality(sanitizedPureDash).ok).toBe(true);

    const badMarkerDash = `<!DOCTYPE html><html><body><div class="h5-stage"><svg viewBox="0 0 400 300"><path id="p1" d="M 200 60 L 200 110 L 90 110 L 90 210" marker-end="url(#arr)" stroke="#F87171" stroke-dasharray="200" stroke-dashoffset="200" fill="none"/></svg></div><script>const tl=gsap.timeline({paused:true});tl.to("#p1",{strokeDashoffset:0});window.__seek=function(p){tl.progress(p);};</script></body></html>`;
    const sdAuditAfterSanitize = auditH5SceneQuality(sanitizeH5Html(badMarkerDash));
    expect(sdAuditAfterSanitize.ok).toBe(false);
    expect(sdAuditAfterSanitize.errors.some((e) => e.includes('getTotalLength'))).toBe(true);

    // Regression: static un-animated connector arrows (<path id="path-1-2" marker-end=...>) while
    // node boxes start hidden at opacity:0 (and only #path-1-2-active is animated) MUST be rejected!
    const badStaticArrows = `<!DOCTYPE html><html><body><div class="h5-stage"><svg viewBox="0 0 400 300"><path id="path-1-2" d="M 110 65 L 190 65" marker-end="url(#arrow)" fill="none"/><path id="path-2-3" d="M 290 65 L 290 135" marker-end="url(#arrow)" fill="none"/><g id="node-1"><rect width="100" height="50"/><text>Step 1</text></g><g id="node-2"><rect width="100" height="50"/><text>Step 2</text></g></svg></div><script>gsap.set(["#node-1","#node-2"],{opacity:0});const tl=gsap.timeline({paused:true});tl.to("#node-1",{opacity:1}).to("#path-1-2-active",{strokeDashoffset:0});window.__seek=function(p){tl.progress(p);};</script></body></html>`;
    const saAudit = auditH5SceneQuality(sanitizeH5Html(badStaticArrows));
    expect(saAudit.ok).toBe(false);
    expect(saAudit.errors.some((e) => e.includes('mũi tên/đường nối tĩnh'))).toBe(true);

    // Opaque course codes ("TNAIM · C3.1 — · 5.3") with light theme must use neutral universal-clean skin (NEVER finance-economist!)
    const neutralHtml = compileSceneDslToH5(
      {
        template: 'comparison-vs',
        kicker: 'TNAIM · C3.1',
        title: 'So sánh cách viết Prompt',
        left: { title: 'Prompt mơ hồ', points: ['Thiếu ngữ cảnh đầu vào'] },
        right: { title: 'Prompt chuẩn hóa', points: ['Định nghĩa rõ vai trò & đầu ra'] },
      },
      { themeId: 'cream-editorial', domain: 'auto', channelDnaId: 'universal-academic' },
    );
    expect(neutralHtml).toContain('data-dsl-skin="universal-clean"');
    expect(neutralHtml).not.toContain('data-dsl-skin="finance-economist"');

    // Mislabeled sceneKind="t-account" on non-accounting content must NOT force structured T-account template!
    expect(
      shouldUseStructuredDsl({
        renderMode: 'auto',
        sceneKind: 't-account',
        domain: 'auto',
        projectTitle: 'TNAIM · C3.1 — · 5.3',
        beatTitle: 'Thiết kế Prompt chuẩn hóa',
        narration: 'Một prompt chuẩn hóa cần định nghĩa rõ vai trò, bối cảnh và yêu cầu chi tiết.',
      }),
    ).toBe(false);

    // Closing/summary scenes & general comparison-vs MUST stay in Creative Visual Raw H5
    // (guarded by Chromium pixel verifier!) so explainer videos stay richly illustrated instead of text-card decks!
    expect(
      shouldUseStructuredDsl({
        renderMode: 'auto',
        isClosingScene: true,
        sceneKind: 'comparison-vs',
        domain: 'auto',
        projectTitle: 'TNAIM · C3.1 — · 5.3',
        beatTitle: 'Tổng kết & Cầu nối tập sau',
        narration: 'Tóm lại, việc kiểm chứng và ghi nhật ký prompt giúp tối ưu hóa hiệu suất cộng tác AI.',
      }),
    ).toBe(false);

    // Inline **bold** markdown inside comparison-vs points renders cleanly as <strong> (never literal asterisks)
    const mdHtml = compileSceneDslToH5(
      {
        template: 'comparison-vs',
        kicker: 'SQL',
        title: 'Kiểu dữ liệu',
        left: { title: 'Số', points: ['**INT**: Số nguyên 4 bytes'] },
        right: { title: 'Chuỗi', points: ['**NVARCHAR**: Chuỗi Unicode'] },
      },
      { themeId: 'midnight-tech', channelDnaId: 'tech-canvas' },
    );
    expect(mdHtml).toContain('<strong>INT</strong>');
    expect(mdHtml).not.toContain('**INT**');

    // Regression (CBDC C1.3): block deceptive `window.MetaphorViz = window.MetaphorViz || {...}` polyfills & empty `{}` configs
    const badPolyfill = `<!DOCTYPE html><html><body><div class="h5-stage"><div id="sim"></div></div><script>window.MetaphorViz = window.MetaphorViz || { balanceScale: function() {} }; const v = MetaphorViz.balanceScale("#sim", {}); window.__seek = function(p) { v.setProgress(p); };</script></body></html>`;
    const polyAudit = auditH5SceneQuality(badPolyfill);
    expect(polyAudit.ok).toBe(false);
    expect(polyAudit.errors.length).toBeGreaterThanOrEqual(2);

    const badEmptyMetaphor = `<!DOCTYPE html><html><body><div class="h5-stage"><div id="sim"></div></div><script>const v = MetaphorViz.balanceScale("#sim", {}); window.__seek = function(p) { v.setProgress(p); };</script></body></html>`;
    expect(auditH5SceneQuality(badEmptyMetaphor).ok).toBe(false);

    // Regression (CBDC C1.3): block FinanceViz.tAccountLedger missing `accounts: [{...}]` (prevents silent TK 112/511/156 retail demo leak!)
    const badWrongLedgerSchema = `<!DOCTYPE html><html><body><div class="h5-stage"><div id="sim"></div></div><script>const v = FinanceViz.tAccountLedger("#sim", { leftTitle: "Tài sản", leftRows: [] }); window.__seek = function(p) { v.setProgress(p); };</script></body></html>`;
    expect(auditH5SceneQuality(badWrongLedgerSchema).ok).toBe(false);

    // Regression (CBDC C1.3): qualitative balance-sheet beats (no amounts) stay Creative Raw H5; numeric accounting beats use DSL
    expect(
      shouldUseStructuredDsl({
        renderMode: 'auto',
        sceneKind: 't-account',
        domain: 'Tài chính - Ngân hàng',
        projectTitle: 'CBDC · C1.3 — Sự Vận hành của Tiền tệ',
        beatTitle: 'Bút toán Ngân hàng Trung ương',
        narration: 'Ngân hàng Trung ương ghi giảm tiền gửi của NHTM và ghi tăng tiền trong lưu thông trên bảng cân đối.',
      }),
    ).toBe(false);
    expect(
      shouldUseStructuredDsl({
        renderMode: 'auto',
        sceneKind: 't-account',
        domain: 'Kế toán',
        projectTitle: 'Kế toán Tài chính',
        beatTitle: 'Định khoản bán hàng thu chuyển khoản',
        narration: 'Ghi Nợ TK 112: 500 triệu đồng và ghi Có TK 511: 500 triệu đồng.',
      }),
    ).toBe(true);

    // Regression (CBDC C1.3): reject fake dummy "-1"/"1" unit amounts in t-account-ledger
    const fakeDummyLedger = parseAndValidateSceneDsl(
      JSON.stringify({
        template: 't-account-ledger',
        kicker: 'NHTW',
        title: 'Bút toán NHTW',
        accounts: [
          {
            name: 'NHTW',
            debits: [{ label: 'Tiền gửi', amount: '-1' }],
            credits: [{ label: 'Tiền lưu thông', amount: '1' }],
          },
        ],
      }),
    );
    expect(fakeDummyLedger.ok).toBe(false);
  });

  it('never hijacks specialized analytical charts (Funnel, Scatter, Radar, Gauge, Stacked Bar, Candlestick, Sankey, Supply-Demand, Gantt, EVM, Bode) into 4-template SceneDsl', () => {
    const specializedBeats = [
      { title: 'Phễu Chuyển Đổi 5 Tầng', narration: 'Từ 100% tiếp cận xuống 7% thanh toán và 3% mua lại.', sceneKind: 'data-chart' },
      { title: 'Tương Quan Giờ Đào Tạo & Năng Suất', narration: 'Biểu đồ phân tán 10 nhóm từ 15 giờ (55 điểm) lên 40 giờ (90 điểm).', sceneKind: 'data-chart' },
      { title: 'Ma Trận Radar 6 Trục', narration: 'So sánh Cloud LLM 95 điểm với Local On-Premise 90 điểm.', sceneKind: 'data-chart' },
      { title: 'Thang Đo Huyết Áp Tâm Thu', narration: 'Đồng hồ bán nguyệt từ 90 đến 180 mmHg, cảnh báo 164 mmHg.', sceneKind: 'data-chart' },
      { title: 'Biểu Đồ Cột Chồng 100% Cơ Cấu Thu Nhập', narration: 'Thu lãi 52%, thu phí 33%, ngoại hối 15%.', sceneKind: 'data-chart' },
      { title: 'Biểu Đồ Nến Nhật OHLC', narration: 'Giá đóng cửa tăng từ 118 lên 139 nghìn đồng.', sceneKind: 'chart-finance' },
      { title: 'Biểu Đồ Dòng Chảy Sankey', narration: 'Doanh thu 1000 tỷ chia thành giá vốn 560 tỷ và lãi ròng 184 tỷ.', sceneKind: 'chart-finance' },
      { title: 'Thẩm Định Dự Án NPV & IRR', narration: 'Chiết khấu dòng tiền WACC 10% với vốn -1000 tỷ.', sceneKind: 'chart-finance' },
      { title: 'Đồ Thị Cung – Cầu & Giá Trần', narration: 'Áp giá trần thấp hơn P* gây thiếu hụt hàng hóa.', sceneKind: 'chart-finance' },
      { title: 'Biểu Đồ Gantt & Đường Găng CPM', narration: 'Tổng tiến độ 16 tuần trên đường găng đỏ.', sceneKind: 'data-chart' },
      { title: 'Đường Cong S-Curve EVM', narration: 'PV 78 tỷ, EV 66 tỷ, AC 78 tỷ.', sceneKind: 'data-chart' },
      { title: 'Bảng Dự Toán Khối Lượng BOQ Móng Bê Tông', narration: 'Tổng dự toán 4 hạng mục gồm VAT 8%.', sceneKind: 'data-chart' },
      { title: 'Biểu Đồ Độ Nhạy Tornado NPV 6 Biến Số', narration: 'Giá bán thay đổi ±10% làm NPV dao động -180 đến +210 tỷ.', sceneKind: 'data-chart' },
      { title: 'Quản Trị Doanh Thu Khách Sạn RevPAR & ADR', narration: 'Công suất 88% với ADR 3,2 triệu đạt RevPAR 2,816 triệu.', sceneKind: 'data-chart' },
    ];
    for (const b of specializedBeats) {
      expect(
        shouldUseStructuredDsl({
          renderMode: 'auto',
          sceneKind: b.sceneKind,
          domain: 'Kinh tế & Quản trị',
          projectTitle: 'Phân Tích Số Liệu Chuyên Sâu',
          beatTitle: b.title,
          narration: b.narration,
        }),
        `Expected ${b.title} to stay in Creative H5`,
      ).toBe(false);
    }

    // 4-lane swimlane-handoff validates & compiles all 4 lanes cleanly, and swimlane-process routes to Structured DSL
    expect(
      shouldUseStructuredDsl({
        renderMode: 'auto',
        sceneKind: 'swimlane-process',
        domain: 'Kiểm soát Nội bộ',
        projectTitle: 'Chu Trình Mua Hàng',
        beatTitle: 'Sơ Đồ Swimlane 4 Làn Bàn Giao PO – GRN – Hóa Đơn',
        narration: 'Tách bạch 4 bộ phận độc lập đối chiếu ba chiều chứng từ.',
      }),
    ).toBe(true);
    const swim4 = parseAndValidateSceneDsl(
      JSON.stringify({
        template: 'swimlane-handoff',
        kicker: 'KIỂM SOÁT NỘI BỘ',
        title: 'Phân Quyền 4 Làn Mua Hàng & Thanh Toán',
        lanes: [
          { role: '1. Bộ phận Sử dụng', steps: [{ num: '1', title: 'Lập phiếu PR' }] },
          { role: '2. Phòng Thu mua', steps: [{ num: '2', title: 'Phát hành PO' }] },
          { role: '3. Bộ phận Kho', steps: [{ num: '3', title: 'Lập biên bản GRN' }] },
          { role: '4. Phòng Kế toán', steps: [{ num: '4', title: 'Khớp 3 chiều & Chi' }] },
        ],
      }),
    );
    expect(swim4.ok).toBe(true);
    if (swim4.ok) {
      const html4 = compileSceneDslToH5(swim4.spec, { themeId: 'slate-academic' });
      expect(html4).toContain('4. Phòng Kế toán');
      expect(auditH5SceneQuality(html4)).toEqual({ ok: true, errors: [] });
    }
  });

  it('decodes HTML entities (&amp;, &quot;) before checking SVG <rect> text overflow in auditH5SceneQuality', () => {
    const validAmpHtml = `<!DOCTYPE html><html><head><style>.h5-stage{display:flex;width:100vw;height:100vh}</style></head>
<body><div class="h5-stage"><div class="h5-sim"><svg viewBox="0 0 600 320">
  <g id="n1"><rect x="40" y="60" width="146" height="54" rx="10" fill="#1e293b"/><text x="113" y="90" text-anchor="middle" style="font-size: 13px">Định danh &amp; Cấp ví</text></g>
</svg></div></div><script>window.__seek = function(p){};</script></body></html>`;
    expect(auditH5SceneQuality(validAmpHtml)).toEqual({ ok: true, errors: [] });

    const genuineOverflowHtml = validAmpHtml.replace(
      'Định danh &amp; Cấp ví',
      'Hệ thống Định danh Điện tử Quốc gia &amp; Cấp phát Ví số NHTW',
    );
    const badRes = auditH5SceneQuality(genuineOverflowHtml);
    expect(badRes.ok).toBe(false);
    expect(badRes.errors.join(' ')).toContain('tràn khỏi hộp <rect width="146">');
  });

  it('keeps UML Sequence & FSM diagrams off horizontal DSL swimlanes and guards WaveViz/buckConverter routing', () => {
    expect(
      shouldUseStructuredDsl({
        renderMode: 'auto',
        sceneKind: 'architecture-flow',
        domain: 'An toàn Thông tin',
        projectTitle: 'OAuth 2.0 PKCE',
        beatTitle: 'Sơ Đồ Tuần Tự UML Sequence 4 Thực Thể Qua API Gateway',
        narration: '4 lifeline trao đổi code_challenge và JWT.',
      }),
    ).toBe(false);

    const wrongI2cHtml = `<!DOCTYPE html><html><body><div class="h5-stage" style="display:flex"><div id="sim"></div></div>
<script>const viz = PhysicsViz.oscilloscope("#sim", { title: "Giản đồ xung I2C SCL SDA 0x48 ACK", channels: [{ label: "SCL" }] }); window.__seek = function(p){ viz.setProgress(p); };</script></body></html>`;
    const i2cAudit = auditH5SceneQuality(wrongI2cHtml);
    expect(i2cAudit.ok).toBe(false);
    expect(i2cAudit.errors.join(' ')).toContain('WaveViz.timing');

    const wrongBuckHtml = `<!DOCTYPE html><html><body><div class="h5-stage" style="display:flex"><div id="sim"></div></div>
<script>const viz = PhysicsViz.mosfetSwitch("#sim", { title: "Mạch giảm áp Buck Converter 24V -> 12V", vcc: "24V" }); window.__seek = function(p){ viz.setProgress(p); };</script></body></html>`;
    const buckAudit = auditH5SceneQuality(wrongBuckHtml);
    expect(buckAudit.ok).toBe(false);
    expect(buckAudit.errors.join(' ')).toContain('PhysicsViz.buckConverter');
  });
});
