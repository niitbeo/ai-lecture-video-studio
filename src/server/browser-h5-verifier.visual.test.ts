import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright-core';
import { afterAll, describe, expect, it } from 'vitest';
import { compileSceneDslToH5, type SceneDslSpec } from '@/core/scene-dsl-compiler';
import { compileElkDiagramToH5, type ElkDiagramSpec } from '@/core/elk-scene-compiler';
import { compileLiveCodeSimToH5 } from '@/core/live-sim-compiler';
import { applyThemeToH5Html } from '@/core/video-dsl';
import { closeBrowserH5Verifier, verifyH5InBrowser } from '@/server/browser-h5-verifier';

const RUN_VISUAL = process.env.H5_VISUAL_REGRESSION === '1';

const VISUAL_DSL_SPECS: SceneDslSpec[] = [
  {
    template: 'chart-waterfall',
    kicker: 'ĐỊNH GIÁ DỰ ÁN',
    title: 'Chiết khấu Dòng tiền & NPV',
    chartTitle: 'Thác Dòng tiền (Tỷ VNĐ)',
    labels: ['Vốn', 'N1', 'N2', 'NPV'],
    values: [-100, 45, 78, 23],
    isTotal: [false, false, false, true],
    unit: 'tỷ',
    heroKpi: { label: 'NPV', value: '+23 tỷ', tone: 'green' },
  },
  {
    template: 'chart-bar',
    kicker: 'NGHIÊN CỨU BCG',
    title: 'Hiệu suất cộng tác Người – AI',
    chartTitle: 'Mức cải thiện theo nghiên cứu BCG (%)',
    labels: ['Nhiệm vụ', 'Tốc độ', 'Chất lượng', 'Ngoài biên'],
    datasets: [{ label: 'Thay đổi (%)', data: [12.2, 25.1, 40, -19], color: '#38BDF8' }],
    unit: '%',
    horizontal: true,
  },
  {
    template: 'funnel-filter',
    kicker: 'TNAIM · C3.1',
    title: 'Ba tiêu chí sàng lọc phần việc con người phải giữ',
    stages: [
      { label: 'Tiêu chí 1', title: 'Trách nhiệm pháp lý & đạo đức', desc: 'Kết luận, khuyến nghị, tuyên bố sự thật.', accent: 'blue' },
      { label: 'Tiêu chí 2', title: 'Phán đoán giá trị xung đột', desc: 'Cân nhắc khi hiệu quả xung đột với công bằng.', accent: 'amber' },
      { label: 'Tiêu chí 3', title: 'Kiểm chứng độc lập', desc: 'Neo vào tài liệu, cơ sở dữ liệu, mã chạy được.', accent: 'green' },
    ],
    output: { title: 'CON NGƯỜI BẮT BUỘC GIỮ LẠI', accent: 'red' },
  },
  {
    template: 'swimlane-handoff',
    kicker: 'QUY TRÌNH 6 BƯỚC',
    title: 'Sơ đồ làn trao gậy tiếp sức Người – AI',
    lanes: [
      {
        role: 'Người cầm lái',
        badge: 'Bước 1–2',
        accent: 'blue',
        steps: [
          { num: '1', title: 'Phân rã nhiệm vụ', sub: 'Tách rõ các việc con' },
          { num: '2', title: 'Quyết định ranh giới', sub: 'Chọn việc người giữ' },
        ],
      },
      {
        role: 'AI tăng tốc',
        badge: 'Bước 3 & 5',
        accent: 'green',
        steps: [
          { num: '3', title: 'Thực thi từ prompt', sub: 'Tạo nháp nhanh' },
          { num: '5', title: 'Tinh chỉnh bản nháp', sub: 'Tối ưu cấu trúc' },
        ],
      },
      {
        role: 'Người khóa sổ',
        badge: 'Bước 4 & 6',
        accent: 'amber',
        steps: [
          { num: '4', title: 'Kiểm chứng độc lập', sub: 'Đối chiếu nguồn gốc' },
          { num: '6', title: 'Chịu trách nhiệm cuối', sub: 'Phê duyệt sản phẩm' },
        ],
      },
    ],
    handoffNote: 'Không bao giờ giao bước kiểm chứng cho chính AI.',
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
        behavior: 'Đưa cả nhiệm vụ cho AI rồi nộp ngay.',
        consequence: 'Để lọt sai lệch ngầm & nguồn bịa.',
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
    kicker: 'PROMPT DIFF',
    title: 'Nâng cấp Prompt v1.0 → v1.1',
    fileName: 'prompt_v1.1.diff',
    lines: [
      { kind: 'del', text: 'Tóm tắt tài liệu này.' },
      { kind: 'add', text: 'Vai trò: Giảng viên kiểm định học liệu.' },
      { kind: 'add', text: 'Ràng buộc: Chỉ dùng số liệu nguyên văn từ sách.' },
    ],
    consoleTitle: 'Kiểm chứng',
    consoleLines: [{ text: 'PASS: 0 bịa đặt, khớp 100% trang nguồn', tone: 'ok' }],
  },
  {
    template: 'concept-spotlight',
    kicker: 'TNAIM · C3.9',
    title: 'Năm Trường Hợp Biên Kinh Điển',
    center: {
      badge: 'MỤC 54',
      title: 'Năm trường hợp biên',
      subtitle: 'Các kịch bản kiểm thử dễ bị bỏ sót.',
      accent: 'red',
    },
    satellites: [
      { label: 'Biên 1', title: 'Danh sách rỗng', desc: 'Chưa có điểm dẫn đến lỗi chia cho 0.', accent: 'red' },
      { label: 'Biên 2', title: 'Ô trống / Chuỗi rỗng', desc: 'Thiếu điểm gây cộng chuỗi hoặc sụp.', accent: 'amber' },
      { label: 'Biên 3', title: 'Sai định dạng số', desc: 'Ghi dấu phẩy "7,5" thay vì "7.5".', accent: 'cyan' },
      { label: 'Biên 4', title: 'Trọng số lệch', desc: 'Tổng trọng số khác 100% sai âm thầm.', accent: 'purple' },
      { label: 'Biên 5', title: 'Điểm ngoài thang', desc: 'Số âm hoặc vượt quá 10 không báo lỗi.', accent: 'green' },
    ],
    footerNote: 'Mỗi dòng đoán được dạng hỏng: sụp, kết quả sai lặng lẽ, hoặc vô lý không báo.',
  },
  {
    template: 'takeaway-bridge',
    kicker: 'TỔNG KẾT TẬP C3.1',
    title: 'Chốt quy trình & Cầu nối tập tiếp theo',
    coreRule: {
      badge: 'NGUYÊN TẮC VÀNG',
      headline: 'Con người giữ quyền phân định ranh giới và kiểm chứng cuối cùng',
      detail: 'Vận hành đủ 6 bước giúp tối đa hiệu suất mà vẫn đảm bảo 100% độ chính xác.',
      accent: 'cyan',
    },
    keyPillars: [
      { title: 'Ranh giới rõ', desc: 'Áp dụng 3 tiêu chí sàng lọc.', accent: 'blue' },
      { title: 'Kiểm chứng độc lập', desc: 'Đối chiếu nguồn gốc & số liệu.', accent: 'green' },
    ],
    nextEpisode: {
      badge: 'TẬP TIẾP THEO · C3.2',
      title: 'Kỹ thuật Prompt và Nhật ký phiên bản',
      preview: 'Học 5 thành tố cấu trúc prompt và cách ghi nhật ký tái lập được.',
    },
  },
];

describe.skipIf(!RUN_VISUAL)('Headless Chromium Visual & Geometry Regression Suite (verify:visual)', () => {
  afterAll(async () => {
    await closeBrowserH5Verifier();
  });

  it('checks jump endpoints in screen coordinates after SVG group transforms',async()=>{
    for(const shift of [0,24]){
      const html='<!doctype html><html><body><main class="h5-stage"><h1>Bước nhảy</h1><svg viewBox="0 0 340 280"><circle cx="100" cy="70" r="6" data-jump="mid"/><g transform="translate('+shift+',0)"><circle cx="100" cy="180" r="6" data-jump="mid"/></g></svg></main><script>window.__seek=function(){};</script></body></html>';
      const result=await verifyH5InBrowser({html,themeId:'midnight-tech',checkBothAspectRatios:true,forceRun:true});
      expect(result.skipped).not.toBe(true);
      const errors=result.issues.filter(i=>i.messageVi.includes('đầu mỗi bước nhảy'));
      expect(errors.map(e=>e.viewport).sort()).toEqual(shift ? ['16:9','9:16'] : []);
    }
  },30000);

  it('verifies all new & core Scene DSL templates pass 0-error DOM/Pixel checks in BOTH 16:9 and 9:16', async () => {
    for (const spec of VISUAL_DSL_SPECS) {
      const html = compileSceneDslToH5(spec, {
        themeId: 'midnight-tech',
        domain: 'Công nghệ Thông tin',
        channelDnaId: 'tech-canvas',
      });
      const res = await verifyH5InBrowser({
        html,
        themeId: 'midnight-tech',
        channelDnaId: 'tech-canvas',
        checkBothAspectRatios: true,
        forceRun: true,
      });
      expect(res.skipped).not.toBe(true);
      expect(res.issues, `Template ${spec.template} had issues: ${JSON.stringify(res.issues)}`).toEqual([]);
      expect(res.ok).toBe(true);
    }
  }, 60_000);

  it('verifies clean Raw H5 using DiagramKit.connectBoxes passes 16:9 & 9:16 with 0 issues', async () => {
    const cleanDiagramKitHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      .h5-stage{display:flex;flex-direction:column;gap:12px;padding:18px 24px;height:100vh;box-sizing:border-box;}
      .h5-hdr{height:auto;} .h5-title{font-size:22px;font-weight:800;}
      .h5-body{flex:1;display:flex;align-items:center;justify-content:center;}
    </style></head><body>
      <div class="h5-stage">
        <div class="h5-hdr"><span class="h5-badge">DIAGRAMKIT</span><h1 class="h5-title">Luồng Neo Cạnh Tự Động</h1></div>
        <div class="h5-body">
          <svg id="dk-svg" viewBox="0 0 600 220" style="width:100%;max-height:300px;">
            <g id="b1"><rect x="30" y="75" width="150" height="60" rx="10" fill="#1E293B" stroke="#38BDF8" stroke-width="2"/><text x="105" y="110" text-anchor="middle" fill="#F8FAFC" font-size="14" font-weight="700">Phân rã</text></g>
            <g id="b2"><rect x="235" y="75" width="150" height="60" rx="10" fill="#1E293B" stroke="#34D399" stroke-width="2"/><text x="310" y="110" text-anchor="middle" fill="#F8FAFC" font-size="14" font-weight="700">Giao AI</text></g>
            <g id="b3"><rect x="440" y="75" width="140" height="60" rx="10" fill="#1E293B" stroke="#FBBF24" stroke-width="2"/><text x="510" y="110" text-anchor="middle" fill="#F8FAFC" font-size="14" font-weight="700">Kiểm chứng</text></g>
          </svg>
        </div>
      </div>
      <script>
        const dk = DiagramKit.connectBoxes("#dk-svg", [
          { from: "#b1", to: "#b2", color: "#38BDF8", label: "Prompt", startAt: 0.15, endAt: 0.45 },
          { from: "#b2", to: "#b3", color: "#34D399", label: "Đầu ra", startAt: 0.45, endAt: 0.75 }
        ]);
        const tl = gsap.timeline({ paused: true });
        tl.fromTo(["#b1","#b2","#b3"], { opacity: 0 }, { opacity: 1, stagger: 0.15, duration: 0.25 });
        window.__seek = function(p) { tl.progress(Math.min(1, p * 1.5)); dk.setProgress(p); };
        window.addEventListener("message", e => { if (e.data && e.data.type === "seek") window.__seek(e.data.progress); });
        window.__seek(0.85);
      </script>
    </body></html>`;

    const res = await verifyH5InBrowser({
      html: cleanDiagramKitHtml,
      themeId: 'midnight-tech',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(res.ok, JSON.stringify(res.issues)).toBe(true);
  }, 20_000);

  it('catches real SVG text overflow, rect-circle collision, and text-text collision via real DOM geometry', async () => {
    const brokenHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      .h5-stage{display:flex;flex-direction:column;gap:10px;padding:16px;height:100vh;box-sizing:border-box;}
      .h5-card{padding:10px;border:1px solid #334155;}
    </style></head><body>
      <div class="h5-stage">
        <div class="h5-card" id="c1">Card 1</div>
        <svg viewBox="0 0 360 200" style="width:420px;height:220px;">
          <g id="bad-box">
            <rect x="20" y="60" width="90" height="55" rx="6" fill="#991B1B"/>
            <text x="65" y="92" text-anchor="middle" fill="#FFF" font-size="13">Nộp ngay không kiểm chứng</text>
            <circle cx="112" cy="87" r="18" fill="#F59E0B"/>
          </g>
          <text x="240" y="150" text-anchor="middle" fill="#FFF" font-size="13">Nhãn thứ nhất đè nhau</text>
          <text x="244" y="152" text-anchor="middle" fill="#38BDF8" font-size="13">Nhãn thứ hai đè nhau</text>
        </svg>
      </div>
      <script>
        window.__seek = function() {};
        window.addEventListener("message", e => { if (e.data && e.data.type === "seek") window.__seek(e.data.progress); });
      </script>
    </body></html>`;

    const res = await verifyH5InBrowser({
      html: brokenHtml,
      themeId: 'midnight-tech',
      checkBothAspectRatios: false,
      aspectRatio: '16:9',
      forceRun: true,
    });
    expect(res.ok).toBe(false);
    const codes = res.issues.map((i) => i.code);
    expect(codes).toContain('SVG_TEXT_OVERFLOW');
    expect(codes).toContain('SVG_SHAPE_COLLISION');
    expect(codes).toContain('SVG_TEXT_COLLISION');
  }, 20_000);

  it('catches SVG connector cutting across text and giant empty half-screen panel imbalance', async () => {
    const connectorAndVoidHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      .h5-stage{display:flex;flex-direction:column;gap:10px;padding:16px;height:100vh;box-sizing:border-box;}
      .h5-split{display:grid;grid-template-columns:1fr 1fr;gap:14px;flex:1;min-height:0;}
      .empty-panel{padding:16px;background:#1E293B;border:1px solid #334155;min-height:360px;box-sizing:border-box;}
    </style></head><body>
      <div class="h5-stage">
        <div class="h5-split">
          <div class="h5-svg-box">
            <svg viewBox="0 0 360 240" style="width:100%;height:100%;">
              <defs><marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="#F87171"/></marker></defs>
              <text x="180" y="120" text-anchor="middle" fill="#F8FAFC" font-size="16" font-weight="700">Nghịch lý tự tin</text>
              <line x1="60" y1="115" x2="300" y2="115" stroke="#F87171" stroke-width="3" marker-end="url(#arr)"/>
            </svg>
          </div>
          <div class="empty-panel">
            <div style="font-size:15px;font-weight:700;">Chỉ có 1 dòng ngắn</div>
          </div>
        </div>
      </div>
      <script>
        window.__seek = function() {};
        window.addEventListener("message", e => { if (e.data && e.data.type === "seek") window.__seek(e.data.progress); });
      </script>
    </body></html>`;

    const res = await verifyH5InBrowser({
      html: connectorAndVoidHtml,
      themeId: 'midnight-tech',
      checkBothAspectRatios: false,
      aspectRatio: '16:9',
      forceRun: true,
    });
    expect(res.ok).toBe(false);
    const codes = res.issues.map((i) => i.code);
    expect(codes).toContain('SVG_CONNECTOR_COLLISION');
    expect(codes).toContain('LAYOUT_IMBALANCE');
  }, 20_000);

  it('verifies EChartsViz.gauge and EChartsViz.radar render crisp non-blank canvases with 0 errors in 16:9 & 9:16 + captureScreenshot169', async () => {
    const gaugeHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      .h5-stage{display:flex;flex-direction:column;gap:12px;padding:18px 24px;height:100vh;box-sizing:border-box;}
      .h5-hdr{height:auto;} .h5-title{font-size:22px;font-weight:800;}
      .h5-body{flex:1;min-height:0;display:flex;align-items:stretch;}
      #viz{width:100%;height:100%;min-height:280px;}
    </style></head><body>
      <div class="h5-stage">
        <div class="h5-hdr"><span class="h5-badge">BẢNG 3.11</span><h1 class="h5-title">Ranh giới Liêm chính Học thuật</h1></div>
        <div class="h5-body"><div id="viz"></div></div>
      </div>
      <script>
        const g = EChartsViz.gauge("#viz", {
          ticks: ["M1","M2","M3","M4","M5","M6","M7"],
          zones: [
            { to: 4, color: "#10B981", label: "M1-M4: Ý tưởng người học" },
            { to: 5, color: "#F59E0B", label: "M5: Hỗ trợ viết đoạn" },
            { to: 7, color: "#EF4444", label: "M6-M7: Vi phạm liêm chính" }
          ],
          value: 7,
          statusText: "Mức 7: Sinh toàn bộ bài (Vi phạm)"
        });
        window.__seek = function(p) { g.setProgress(p); };
        window.addEventListener("message", e => { if (e.data && e.data.type === "seek") window.__seek(e.data.progress); });
        window.__seek(0.85);
      </script>
    </body></html>`;

    const gaugeRes = await verifyH5InBrowser({
      html: gaugeHtml,
      themeId: 'midnight-tech',
      checkBothAspectRatios: true,
      captureScreenshot169: true,
      forceRun: true,
    });
    expect(gaugeRes.ok, JSON.stringify(gaugeRes.issues)).toBe(true);
    expect(gaugeRes.screenshot169Base64 && gaugeRes.screenshot169Base64.length > 2000).toBe(true);

    const radarHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      .h5-stage{display:flex;flex-direction:column;gap:12px;padding:18px 24px;height:100vh;box-sizing:border-box;}
      .h5-hdr{height:auto;} .h5-title{font-size:22px;font-weight:800;}
      .h5-body{flex:1;min-height:0;display:flex;align-items:stretch;}
      #viz{width:100%;height:100%;min-height:280px;}
    </style></head><body>
      <div class="h5-stage">
        <div class="h5-hdr"><span class="h5-badge">C3.3</span><h1 class="h5-title">Bốn Trục Trôi Nghĩa Khi Tóm Tắt</h1></div>
        <div class="h5-body"><div id="viz"></div></div>
      </div>
      <script>
        const rad = EChartsViz.radar("#viz", {
          axes: [
            { name: "Lượng (phạm vi mẫu)", value: 85, max: 100 },
            { name: "Cường độ khẳng định", value: 94, max: 100 },
            { name: "Phạm vi áp dụng", value: 78, max: 100 },
            { name: "Chủ thể hành động", value: 72, max: 100 }
          ]
        });
        window.__seek = function(p) { rad.setProgress(p); };
        window.addEventListener("message", e => { if (e.data && e.data.type === "seek") window.__seek(e.data.progress); });
        window.__seek(0.85);
      </script>
    </body></html>`;

    const radarRes = await verifyH5InBrowser({
      html: radarHtml,
      themeId: 'midnight-tech',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(radarRes.ok, JSON.stringify(radarRes.issues)).toBe(true);
  }, 30_000);

  it('verifies all 6 MetaphorViz storytelling engines + choreograph pass 0-error checks in BOTH 16:9 and 9:16', async () => {
    const snippets: Array<{ name: string; js: string }> = [
      {
        name: 'flowGraph-cycle',
        js: `const viz = MetaphorViz.flowGraph("#viz", {
          title: "Sơ đồ phân công trao gậy tiếp sức",
          layout: "cycle",
          nodes: [
            { id: "n1", badge: "NGƯỜI GIỮ", label: "Phân rã nhiệm vụ", sub: "Tách rõ mục tiêu", color: "red" },
            { id: "n2", badge: "NGƯỜI GIỮ", label: "Quyết định ranh giới", sub: "Áp dụng 3 tiêu chí", color: "amber" },
            { id: "n3", badge: "TIÊU CHÍ 1", label: "Chịu trách nhiệm", sub: "Pháp lý & đạo đức", color: "red" },
            { id: "n4", badge: "TIÊU CHÍ 3", label: "Kiểm chứng độc lập", sub: "Đối chiếu nguồn gốc", color: "green" }
          ],
          edges: [
            { from: "n1", to: "n2", label: "Bước 2", color: "blue" },
            { from: "n2", to: "n3", label: "AI nháp", color: "amber" },
            { from: "n3", to: "n4", label: "Rà soát", color: "green" },
            { from: "n4", to: "n1", label: "Chuẩn hóa", color: "blue", dashed: true }
          ]
        });`,
      },
      {
        name: 'xrayDiff',
        js: `const viz = MetaphorViz.xrayDiff("#viz", {
          windowTitle: "KIỂM CHỨNG X-RAY · ĐỐI CHIẾU NGUỒN",
          topLabel: "Tuyên bố AI sinh ra",
          topBadge: "CẦN KIỂM TRA",
          topTokens: [
            { text: "AI giúp", state: "normal" },
            { text: "chắc chắn tăng 100%", state: "removed" },
            { text: "chất lượng mọi bài báo.", state: "warn" }
          ],
          bottomLabel: "Nguyên văn tài liệu gốc",
          bottomBadge: "NGUỒN GỐC",
          bottomTokens: [
            { text: "Nghiên cứu gợi ý AI hỗ trợ", state: "match" },
            { text: "trong phạm vi bài tập mẫu", state: "added" },
            { text: "khi có con người kiểm chứng.", state: "match" }
          ],
          verdict: { label: "⚠ PHÁT HIỆN TRÔI NGHĨA", tone: "bad", detail: "Trượt cường độ từ 'gợi ý' thành 'chắc chắn'." }
        });`,
      },
      {
        name: 'documentErosion',
        js: `const viz = MetaphorViz.documentErosion("#viz", {
          stages: [
            { badge: "Bản gốc · 8.000 chữ", title: "Bài báo khoa học", lines: [{ text: "Mẫu n=120 sinh viên năm nhất", state: "keep" }, { text: "Chỉ đúng trong điều kiện có kiểm soát", state: "strike" }], callout: "Đủ điều kiện biên", color: "green" },
            { badge: "Tầng 1 · 1.500 chữ", title: "Bản tóm tắt ngắn", lines: [{ text: "Kết quả gợi ý hiệu quả tích cực", state: "fade" }, { text: "Đã lược bỏ điều kiện mẫu", state: "strike" }], callout: "Mất phạm vi áp dụng", color: "amber" },
            { badge: "Tầng 3 · 150 chữ", title: "Kết luận lệch nghĩa", lines: [{ text: "AI chứng minh hiệu quả tuyệt đối!", state: "distort" }], callout: "Trôi nghĩa nghiêm trọng", color: "red" }
          ]
        });`,
      },
      {
        name: 'anchorDrift',
        js: `const viz = MetaphorViz.anchorDrift("#viz", {
          anchor: { title: "Tài liệu gốc duy nhất", detail: "Điểm neo truy nguyên" },
          linkedItems: [
            { label: "Khẳng định 1: Đúng số liệu gốc", sub: "✓ Truy nguyên trực tiếp" },
            { label: "Khẳng định 2: Giữ đủ điều kiện", sub: "✓ Không trượt nghĩa" }
          ],
          driftingItems: [
            { label: "Tóm tắt tầng 3 tự suy diễn", sub: "Mất liên kết bản gốc" }
          ]
        });`,
      },
      {
        name: 'prismFilter',
        js: `const viz = MetaphorViz.prismFilter("#viz", {
          input: { label: "Nhiệm vụ phức tạp", sub: "Yêu cầu đầu vào" },
          stages: [
            { label: "Trách nhiệm pháp lý", sub: "Tiêu chí 1", lossTag: "Cấm giao AI", color: "red" },
            { label: "Giá trị xung đột", sub: "Tiêu chí 2", lossTag: "Cần phán đoán", color: "amber" },
            { label: "Kiểm chứng độc lập", sub: "Tiêu chí 3", lossTag: "Đối chiếu nguồn", color: "green" }
          ],
          output: { label: "Ranh giới an toàn", sub: "Người cầm lái", tone: "good" }
        });`,
      },
      {
        name: 'balanceScale',
        js: `const viz = MetaphorViz.balanceScale("#viz", {
          fulcrumLabel: "RANH GIỚI CỘNG TÁC NGƯỜI – AI",
          left: { badge: "OVER-RELIANCE", title: "Giao khoán toàn bộ", items: ["Bỏ qua bước 2, 4, 6", "Để lọt sai lệch ngầm"], color: "red" },
          right: { badge: "UNDER-UTILIZATION", title: "Từ chối dùng AI", items: ["Thiếu tin tưởng công cụ", "Lãng phí thời gian lặp"], color: "amber" },
          tiltDeg: -6
        });`,
      },
    ];

    for (const sn of snippets) {
      const html = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
        .h5-stage{display:flex;flex-direction:column;gap:12px;padding:18px 24px;height:100vh;box-sizing:border-box;}
        .h5-hdr{height:auto;} .h5-title{font-size:21px;font-weight:800;}
        .h5-body{flex:1;min-height:0;display:flex;align-items:stretch;}
        #viz{width:100%;height:100%;min-height:280px;}
      </style></head><body>
        <div class="h5-stage">
          <div class="h5-hdr"><span class="h5-badge">METAPHORVIZ</span><h1 class="h5-title">${sn.name}</h1></div>
          <div class="h5-body"><div id="viz"></div></div>
        </div>
        <script>
          ${sn.js}
          const ch = MetaphorViz.choreograph(".h5-stage", [{ at: 0.15, end: 0.5, target: "#viz", mode: "ring", color: "#38BDF8" }]);
          window.__seek = function(p) { viz.setProgress(p); ch.setProgress(p); };
          window.addEventListener("message", e => { if (e.data && e.data.type === "seek") window.__seek(e.data.progress); });
          window.__seek(0.85);
        </script>
      </body></html>`;

      const res = await verifyH5InBrowser({
        html,
        themeId: 'midnight-tech',
        checkBothAspectRatios: true,
        forceRun: true,
      });
      expect(res.ok, `${sn.name} issues: ${JSON.stringify(res.issues)}`).toBe(true);
    }
  }, 45_000);

  it('catches C3.8 regression defects: circle/line slicing text, vertical rect text overflow, late-painted arrow over box text, occluded HTML bar badge & watermark overlap', async () => {
    // 1. Circle ring + plain horizontal line slicing SVG text (C3.8 B3) + vertical rect border cut (C3.8 B15)
    const svgDefectsHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      .h5-stage{display:flex;flex-direction:column;gap:10px;padding:16px;height:100vh;box-sizing:border-box;}
    </style></head><body>
      <div class="h5-stage">
        <svg viewBox="0 0 420 260" style="width:420px;height:260px;">
          <circle cx="200" cy="130" r="115" fill="none" stroke="#F87171" stroke-width="2" stroke-dasharray="6,4" />
          <text x="200" y="20" fill="#F87171" font-size="13" font-weight="bold" text-anchor="middle">RÌA HỢP LỆ NHƯNG HIẾM GẶP</text>
          <text x="200" y="134" fill="#34D399" font-size="13" font-weight="bold" text-anchor="middle">Nhận 10/3, Trả 13/3</text>
          <line x1="85" y1="130" x2="315" y2="130" stroke="#F87171" stroke-width="2" />
          <g transform="translate(360, 200)">
            <rect x="-50" y="-70" width="100" height="55" rx="6" fill="#1E293B" stroke="#F87171" stroke-width="2" />
            <text x="0" y="-46" fill="#94A3B8" font-size="10" text-anchor="middle">LỢI THẾ CŨ</text>
            <text x="0" y="-12" fill="#EF4444" font-size="12" font-weight="700" text-anchor="middle">GIẢM XUỐNG</text>
          </g>
        </svg>
      </div>
      <script>
        window.__seek = function() {};
        window.addEventListener("message", e => { if (e.data && e.data.type === "seek") window.__seek(e.data.progress); });
      </script>
    </body></html>`;

    const svgRes = await verifyH5InBrowser({
      html: svgDefectsHtml,
      themeId: 'midnight-tech',
      checkBothAspectRatios: false,
      aspectRatio: '16:9',
      forceRun: true,
    });
    expect(svgRes.ok).toBe(false);
    expect(svgRes.issues.map((i) => i.code)).toContain('SVG_CONNECTOR_COLLISION');
    expect(svgRes.issues.map((i) => i.code)).toContain('SVG_TEXT_OVERFLOW');

    // 2. Late-painted arrow slicing box text (C3.8 B16) + HTML badge occluded by CSS bar (C3.8 B11) + watermark overlap (C3.8 B14)
    const htmlDefectsHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      .h5-stage{display:flex;gap:16px;padding:16px;height:100vh;box-sizing:border-box;}
      .card{position:relative;width:260px;height:140px;padding:14px;background:#1E293B;border:1px solid #334155;}
      .wm{position:absolute;top:10px;left:14px;font-size:32px;font-weight:900;color:rgba(148,163,184,0.22);}
      .title{font-size:16px;font-weight:700;color:#F8FAFC;}
      .bars{position:relative;width:260px;height:140px;background:#111827;overflow:hidden;}
      .badge{position:absolute;left:120px;top:60px;padding:4px 8px;background:#EF4444;color:#FFF;font-size:12px;z-index:1;}
      .bar{position:absolute;left:110px;top:40px;width:90px;height:80px;background:linear-gradient(#F87171,#DC2626);z-index:2;}
    </style></head><body>
      <div class="h5-stage">
        <svg viewBox="0 0 240 200" style="width:240px;height:200px;">
          <defs><marker id="a2" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="#FBBF24"/></marker></defs>
          <g id="n2" transform="translate(120,50)">
            <rect x="-60" y="-22" width="120" height="44" rx="6" fill="#1E293B" stroke="#38BDF8"/>
            <text x="0" y="4" fill="#F8FAFC" font-size="12" text-anchor="middle">Chọn công cụ</text>
          </g>
          <path d="M 120 35 L 120 170" fill="none" stroke="#FBBF24" stroke-width="2" marker-end="url(#a2)"/>
        </svg>
        <div class="card"><div class="wm">01</div><div class="title">Biết đường biên nằm ở đâu</div></div>
        <div class="bars"><div class="badge">-19 điểm %</div><div class="bar"></div></div>
      </div>
      <script>
        window.__seek = function() {};
        window.addEventListener("message", e => { if (e.data && e.data.type === "seek") window.__seek(e.data.progress); });
      </script>
    </body></html>`;

    const htmlRes = await verifyH5InBrowser({
      html: htmlDefectsHtml,
      themeId: 'midnight-tech',
      checkBothAspectRatios: false,
      aspectRatio: '16:9',
      forceRun: true,
    });
    expect(htmlRes.ok).toBe(false);
    expect(htmlRes.issues.map((i) => i.code)).toContain('SVG_CONNECTOR_COLLISION');
    expect(htmlRes.issues.map((i) => i.code)).toContain('SVG_TEXT_COLLISION');

    // 3. Negative horizontal EChartsViz.bar renders cleanly with 0 errors in 16:9 & 9:16
    const negBarHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      .h5-stage{display:flex;flex-direction:column;gap:12px;padding:18px 24px;height:100vh;box-sizing:border-box;}
      .h5-hdr{height:auto;} .h5-title{font-size:22px;font-weight:800;}
      .h5-body{flex:1;min-height:0;display:flex;} #viz{width:100%;height:100%;min-height:260px;}
    </style></head><body>
      <div class="h5-stage">
        <div class="h5-hdr"><span class="h5-badge">NOY & ZHANG</span><h1 class="h5-title">Tác động ChatGPT</h1></div>
        <div class="h5-body"><div id="viz"></div></div>
      </div>
      <script>
        const b = EChartsViz.bar("#viz", {
          labels: ["Thời gian hoàn thành", "Chất lượng đầu ra"],
          datasets: [{ label: "Thay đổi (%)", data: [-40, 18] }],
          unit: "%",
          horizontal: true
        });
        window.__seek = function(p) { b.setProgress(p); };
        window.addEventListener("message", e => { if (e.data && e.data.type === "seek") window.__seek(e.data.progress); });
        window.__seek(0.85);
      </script>
    </body></html>`;

    const negRes = await verifyH5InBrowser({
      html: negBarHtml,
      themeId: 'midnight-tech',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(negRes.ok, JSON.stringify(negRes.issues)).toBe(true);
  }, 30_000);

  it('catches C3.6 regression defects: vertical overflow:hidden code clip, late-hidden right column, and preserves mixed solid/dashed flowchart arrows + center-diagram footer', async () => {
    // 1. Clipped terminal code line inside overflow:hidden box MUST trigger SVG_TEXT_OVERFLOW
    const clippedTerminalHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      .h5-stage{display:flex;flex-direction:column;gap:10px;padding:18px 24px;height:100vh;box-sizing:border-box;}
      .h5-body{display:flex;gap:16px;}
      .terminal-box{height:68px;overflow:hidden;background:#090d16;padding:8px 12px;border:1px solid #334155;}
      .code-line{font-size:13px;line-height:22px;margin-bottom:8px;color:#e2e8f0;}
    </style></head><body>
      <div class="h5-stage">
        <div class="h5-hdr"><span class="h5-badge">C3.6</span><h1 class="h5-title">Test clipped code</h1></div>
        <div class="h5-body">
          <div class="terminal-box">
            <div class="code-line">ALTER TABLE HangHoa DISABLE TRIGGER ALL</div>
            <div class="code-line">ALTER TABLE HangHoa ENABLE TRIGGER trg_ThemHH_SLCon</div>
            <div class="code-line">ALTER TABLE HangHoa ENABLE TRIGGER ALL -- bị cắt đáy</div>
          </div>
        </div>
      </div>
      <script>
        window.__seek = function() {};
        window.addEventListener("message", e => { if (e.data && e.data.type === "seek") window.__seek(e.data.progress); });
      </script>
    </body></html>`;

    const clipRes = await verifyH5InBrowser({
      html: clippedTerminalHtml,
      themeId: 'midnight-tech',
      checkBothAspectRatios: false,
      aspectRatio: '16:9',
      forceRun: true,
    });
    expect(clipRes.ok).toBe(false);
    expect(clipRes.issues.map((i) => i.code)).toContain('SVG_TEXT_OVERFLOW');

    // 2. Mixed solid + dashed strokeDashoffset batch (beat_7 regression) + center-diagram footer (beat_12 regression) MUST pass 0 errors!
    const fixedMixedArrowsHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      .h5-stage{display:flex;flex-direction:column;gap:10px;padding:18px 24px;height:100vh;box-sizing:border-box;}
      .h5-body{flex:1;display:flex;flex-direction:column;gap:10px;}
      .canvas-container{flex:1;display:flex;justify-content:center;align-items:center;}
      .h5-footer{padding:8px 0;text-align:center;color:#94A3B8;font-size:13px;}
    </style></head><body>
      <div class="h5-stage">
        <div class="h5-hdr"><span class="h5-badge">C3.6</span><h1 class="h5-title">Mixed solid & dashed arrows</h1></div>
        <div class="h5-body">
          <div class="canvas-container">
            <svg viewBox="0 0 600 220" style="width:100%;height:220px;">
              <rect x="20" y="70" width="140" height="60" rx="8" fill="#1E293B" stroke="#38BDF8"/>
              <text x="90" y="105" text-anchor="middle" fill="#F8FAFC" font-size="13">BIẾN CỐ</text>
              <path id="p-solid" d="M 164 100 L 240 100" fill="none" stroke="#38BDF8" stroke-width="2"/>
              <rect x="244" y="70" width="140" height="60" rx="8" fill="#1E293B" stroke="#FBBF24"/>
              <text x="314" y="105" text-anchor="middle" fill="#F8FAFC" font-size="13">AFTER</text>
              <path id="p-dash" d="M 388 100 L 456 100" fill="none" stroke="#34D399" stroke-width="2" stroke-dasharray="4 4"/>
              <rect x="460" y="70" width="120" height="60" rx="8" fill="#1E293B" stroke="#34D399"/>
              <text x="520" y="105" text-anchor="middle" fill="#F8FAFC" font-size="13">HOÀN TẤT</text>
            </svg>
          </div>
          <div class="h5-footer">Footer nằm gọn phía dưới toàn chiều rộng khung 16:9</div>
        </div>
      </div>
      <script>
        const tl = gsap.timeline({ paused: true });
        gsap.set(["#p-solid", "#p-dash"], { strokeDasharray: 500, strokeDashoffset: 500 });
        tl.to("#p-solid", { strokeDashoffset: 0, duration: 0.4 })
          .to("#p-dash", { strokeDashoffset: 0, duration: 0.4 });
        window.__seek = function(p) { tl.progress(Math.min(1, p * 1.5)); };
        window.addEventListener("message", e => { if (e.data && e.data.type === "seek") window.__seek(e.data.progress); });
        window.__seek(0.85);
      </script>
    </body></html>`;

    const cleanRes = await verifyH5InBrowser({
      html: fixedMixedArrowsHtml,
      themeId: 'midnight-tech',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(cleanRes.ok, JSON.stringify(cleanRes.issues)).toBe(true);
  }, 30_000);

  it('suppresses SVG marker-end arrowheads until strokeDashoffset line actually reaches the destination (forward & backward scrub)', async () => {
    const arrowDrawHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      .h5-stage{display:flex;flex-direction:column;padding:18px;height:100vh;box-sizing:border-box;}
    </style></head><body>
      <div class="h5-stage">
        <svg viewBox="0 0 460 300" style="width:460px;height:300px;">
          <defs>
            <marker id="arrow" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#F87171"/>
            </marker>
          </defs>
          <path id="trigger-flow-1" d="M 180 95 L 260 205" fill="none" stroke="#F87171" stroke-width="2" stroke-dasharray="4" marker-end="url(#arrow)"/>
          <path id="trigger-flow-2" d="M 345 150 L 345 115" fill="none" stroke="#34D399" stroke-width="2" marker-end="url(#arrow)"/>
        </svg>
      </div>
      <script>
        const tl = gsap.timeline({ paused: true });
        gsap.set(["#trigger-flow-1", "#trigger-flow-2"], { strokeDashoffset: 100, strokeDasharray: 4 });
        tl.to(["#trigger-flow-1", "#trigger-flow-2"], { strokeDashoffset: 0, duration: 0.5, ease: "none" }, 0.4);
        window.__seek = function(p) { tl.progress(Math.max(0, Math.min(1, Number(p) || 0))); };
        window.addEventListener("message", e => { if (e.data && e.data.type === "seek") window.__seek(e.data.progress); });
        window.__seek(0.95);
      </script>
    </body></html>`;

    const gsapCode = fs.readFileSync(path.join(process.cwd(), 'public', 'vendor', 'gsap.min.js'), 'utf8');
    const themedHtml = applyThemeToH5Html(arrowDrawHtml, 'midnight-tech', {
      gsapUrl: 'https://local.studio/vendor/gsap.min.js',
    });
    const execCandidates = [
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
    ];
    const executablePath = execCandidates.find((p) => fs.existsSync(p));
    const browser = await chromium.launch({ headless: true, executablePath });
    try {
      const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
      await page.route('https://local.studio/vendor/gsap.min.js', (route) =>
        route.fulfill({ status: 200, contentType: 'application/javascript', body: gsapCode }),
      );
      await page.setContent(themedHtml, { waitUntil: 'load' });
      const readState = async (p: number) => {
        return page.evaluate((prog) => {
          const w = window as unknown as { __seek?: (v: number) => void };
          if (typeof w.__seek === 'function') w.__seek(prog);
          const p1 = document.getElementById('trigger-flow-1') as (HTMLElement & { __alvTipMarker?: { node?: HTMLElement } }) | null;
          const p2 = document.getElementById('trigger-flow-2') as (HTMLElement & { __alvTipMarker?: { node?: HTMLElement } }) | null;
          return {
            m1: p1 ? getComputedStyle(p1).markerEnd : '',
            m2: p2 ? getComputedStyle(p2).markerEnd : '',
            tip1: p1?.__alvTipMarker?.node ? p1.__alvTipMarker.node.style.display : 'missing',
            tip2: p2?.__alvTipMarker?.node ? p2.__alvTipMarker.node.style.display : 'missing',
            da1: p1 ? parseFloat(getComputedStyle(p1).strokeDasharray || '0') : -1,
            da2: p2 ? parseFloat(getComputedStyle(p2).strokeDasharray || '0') : -1,
            off1: p1 ? parseFloat(getComputedStyle(p1).strokeDashoffset || '0') : -1,
            off2: p2 ? parseFloat(getComputedStyle(p2).strokeDashoffset || '0') : -1,
          };
        }, p);
      };

      // At p=0.20 (before line starts drawing at t=0.4/0.9=0.444): BOTH native marker-end AND riding tips MUST be hidden!
      const sEarly = await readState(0.20);
      expect(sEarly.m1).toBe('none');
      expect(sEarly.m2).toBe('none');
      expect(sEarly.tip1).toBe('none');
      expect(sEarly.tip2).toBe('none');
      // Each arrow MUST keep its OWN exact dash length (~138px vs ~36px) so short arrows don't finish 4x early!
      expect(sEarly.da1).toBeGreaterThan(130);
      expect(sEarly.da2).toBeLessThan(50);

      // At p=0.70 (mid-draw: both arrows ~46% drawn): native marker-end stays hidden, riding tip arrowheads lead at the growing tips!
      const sMid = await readState(0.70);
      expect(sMid.m1).toBe('none');
      expect(sMid.m2).toBe('none');
      expect(sMid.tip1).toBe('');
      expect(sMid.tip2).toBe('');
      expect(sMid.off1).toBeGreaterThan(40);
      expect(sMid.off2).toBeGreaterThan(10);

      // At p=1.0 (line tips arrived at target): riding tips hide and native SVG marker-end locks cleanly on!
      const sEnd = await readState(1.0);
      expect(sEnd.m1).toContain('url(');
      expect(sEnd.m2).toContain('url(');
      expect(sEnd.tip1).toBe('none');
      expect(sEnd.tip2).toBe('none');
      expect(sEnd.off1).toBeLessThan(1);
      expect(sEnd.off2).toBeLessThan(1);

      // Scrubbing backward to p=0.20: BOTH native marker-end AND riding tips MUST hide again!
      const sRewind = await readState(0.20);
      expect(sRewind.m1).toBe('none');
      expect(sRewind.m2).toBe('none');
      expect(sRewind.tip1).toBe('none');
      expect(sRewind.tip2).toBe('none');
    } finally {
      await browser.close();
    }
  }, 20_000);

  it('verifies ELK server-side diagram + MotionKit live SQL simulator pass 0-error checks in 16:9 & 9:16 with 2x2 filmstrip & positive motionDeltaPct', async () => {
    const elkSpec: ElkDiagramSpec = {
      template: 'elk-diagram',
      kicker: 'C3.6 · ELK ENGINE',
      title: 'Luồng kiểm soát ràng buộc bằng Trigger',
      diagramLabel: 'KIẾN TRÚC XỬ LÝ TỰ ĐỘNG',
      direction: 'RIGHT',
      focusNodeId: 'chk',
      nodes: [
        { id: 'ev', kind: 'pill', title: 'INSERT', tone: 'amber', step: 1 },
        { id: 'tbl', kind: 'table', title: 'inserted', tone: 'blue', step: 1, rows: [{ badge: 'PK', text: 'MaDat = DH01', tone: 'cyan' }, { badge: 'NEW', text: 'NgayGiao = 15/10', tone: 'red' }] },
        { id: 'chk', kind: 'decision', title: 'NgayGiao < NgayDat?', tone: 'purple', step: 2 },
        { id: 'ok', kind: 'pill', title: 'COMMIT', tone: 'green', step: 3 },
        { id: 'rb', kind: 'pill', title: 'ROLLBACK', tone: 'red', step: 3 },
      ],
      edges: [
        { from: 'ev', to: 'tbl', label: 'Ghi tạm', tone: 'amber', step: 1 },
        { from: 'tbl', to: 'chk', label: 'So sánh', tone: 'blue', step: 2 },
        { from: 'chk', to: 'ok', label: 'Hợp lệ', tone: 'green', step: 3 },
        { from: 'chk', to: 'rb', label: 'Vi phạm', tone: 'red', step: 3 },
      ],
      notes: [
        { title: 'Định tuyến 0-overlap', body: 'ELK tự tính tọa độ tránh đè chữ và đè hộp.', tone: 'cyan', step: 2 },
      ],
    };
    const elkHtml = await compileElkDiagramToH5(elkSpec, { themeId: 'midnight-tech', aspectRatio: '16:9' });
    const elkRes = await verifyH5InBrowser({
      html: elkHtml,
      themeId: 'midnight-tech',
      checkBothAspectRatios: true,
      captureScreenshot169: true,
      forceRun: true,
    });
    expect(elkRes.ok, JSON.stringify(elkRes.issues)).toBe(true);
    expect(elkRes.filmstrip169Base64 && elkRes.filmstrip169Base64.length > 5000).toBe(true);
    expect((elkRes.motionDeltaPct ?? 0) > 1.5).toBe(true);

    const mkHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      *{box-sizing:border-box;margin:0;padding:0;}
      html,body{width:100%;height:100%;overflow:hidden;font-family:Inter,sans-serif;background:#0B1120;color:#F8FAFC;}
      .h5-stage{width:100%;height:100%;display:flex;flex-direction:column;padding:18px 26px 48px;gap:12px;}
      .h5-hdr{display:flex;flex-direction:column;align-items:flex-start;gap:5px;}
      .h5-badge{padding:3px 10px;border-radius:999px;font-size:10.5px;font-weight:800;color:#38BDF8;background:rgba(56,189,248,.12);border:1px solid rgba(56,189,248,.32);}
      .h5-title{font-size:23px;font-weight:800;color:#F8FAFC;}
      .mk-grid-2{flex:1;min-height:0;display:grid;grid-template-columns:1.1fr 0.9fr;gap:16px;align-items:start;}
    </style></head><body data-stage-mode="fixed">
      <div class="h5-stage">
        <div class="h5-hdr"><span class="h5-badge">MOTIONKIT</span><h1 class="h5-title" id="t">Mô phỏng thực thi Trigger</h1></div>
        <div class="mk-grid-2"><div id="c"></div><div id="tb"></div></div>
      </div>
      <script>
        const tl = gsap.timeline({ paused: true });
        MotionKit.kineticHeadline(tl, "#t", { mode: "word-blur", at: 0 });
        MotionKit.codeWalkthrough(tl, "#c", {
          filename: "trg.sql", lang: "T-SQL", at: 0.08,
          lines: ["IF @ng < @nd", "BEGIN", "  RAISERROR(N'Sai ngày giao', 16, 1)", "  ROLLBACK TRANSACTION", "END"],
          steps: [
            { lines: [1], label: "Kiểm tra điều kiện", tone: "amber", vars: { "@ng": "15/10" }, at: 0.35 },
            { lines: [3, 4], label: "Hủy giao dịch", tone: "red", vars: { "Status": "ROLLBACK" }, at: 0.85 }
          ]
        });
        MotionKit.tableSim(tl, "#tb", {
          title: "PhieuGiaoHang", columns: ["MaDat", "NgayGiao"], rows: [["DH00", "22/10"]], at: 0.1,
          ops: [
            { type: "insert", values: ["DH01", "15/10"], badge: "INSERT", tone: "amber", at: 0.35 },
            { type: "rollback", message: "ROLLBACK dòng DH01", at: 0.85 }
          ]
        });
        window.__seek = function(p) { tl.progress(Math.min(1, Math.max(0, Number(p)||0) / 0.8)); };
        window.addEventListener("message", e => { if (e.data && e.data.type === "seek") window.__seek(e.data.progress); });
        window.__seek(0.9);
      </script>
    </body></html>`;
    const mkRes = await verifyH5InBrowser({
      html: mkHtml,
      themeId: 'midnight-tech',
      checkBothAspectRatios: true,
      captureScreenshot169: true,
      forceRun: true,
    });
    expect(mkRes.ok, JSON.stringify(mkRes.issues)).toBe(true);
    expect((mkRes.motionDeltaPct ?? 0) > 2).toBe(true);
  }, 30_000);

  it('prevents C4.2 layout regressions: ELK full-width + intra-group edges, Comparison-VS full-width, Architecture-Flow z-order/gap, and dashed <path> collision detection', async () => {
    // 1. ELK diagram with empty notes + intra-group edges MUST span >= 85% viewport width & >= 55% height in 16:9
    const elkFullSpec: ElkDiagramSpec = {
      template: 'elk-diagram',
      kicker: 'HEQTCSDL · C4.2',
      title: 'Mức cô lập Read Committed',
      diagramLabel: 'CƠ CHẾ HOẠT ĐỘNG READ COMMITTED',
      direction: 'RIGHT',
      groups: [
        { id: 'tx', label: 'GIAO DỊCH (TRANSACTION)', tone: 'blue' },
        { id: 'res', label: 'KẾT QUẢ GIẢI QUYẾT LỖI', tone: 'purple' },
      ],
      nodes: [
        { id: 'rc', kind: 'card', title: 'Read Committed', subtitle: 'Mặc định SQL Server', group: 'tx', tone: 'blue', step: 1 },
        { id: 'slock', kind: 'pill', title: 'Tạo Slock khi đọc', group: 'tx', tone: 'cyan', step: 2 },
        { id: 'xlock', kind: 'pill', title: 'Tạo Xlock khi ghi', group: 'tx', tone: 'amber', step: 2 },
        { id: 'fix', kind: 'table', title: 'Đã giải quyết', group: 'res', tone: 'green', step: 3, rows: [{ badge: 'OK', text: 'Dirty Read', tone: 'green' }] },
      ],
      edges: [
        { from: 'rc', to: 'slock', label: 'Đọc dữ liệu', tone: 'cyan', step: 2 },
        { from: 'rc', to: 'xlock', label: 'Ghi dữ liệu', tone: 'amber', step: 2 },
        { from: 'slock', to: 'fix', label: 'Kết quả', tone: 'green', step: 3 },
      ],
      notes: [],
    };
    const elkRaw = await compileElkDiagramToH5(elkFullSpec, { themeId: 'midnight-tech', aspectRatio: '16:9' });
    const elkAudit = await verifyH5InBrowser({ html: elkRaw, themeId: 'midnight-tech', checkBothAspectRatios: true, forceRun: true });
    expect(elkAudit.ok, JSON.stringify(elkAudit.issues)).toBe(true);

    // 2. Comparison-VS MUST span >= 88% viewport width (aligned with header, zero skinny center squeeze)
    const vsHtml = compileSceneDslToH5(
      {
        template: 'comparison-vs',
        kicker: 'KỸ THUẬT KHÓA TRONG SQL SERVER',
        title: 'Các Cấp Độ Khóa Trực Tiếp (Lock Hints)',
        left: {
          title: 'ROWLOCK',
          badge: 'KHÓA DÒNG',
          subtitle: 'Mức độ chi tiết cao nhất',
          accent: 'green',
          points: ['Khóa chỉ những dòng cần thao tác', 'Tối ưu hóa hiệu năng đồng thời', 'Tránh hiện tượng nghẽn toàn bảng'],
        },
        right: {
          title: 'TABLOCK',
          badge: 'KHÓA BẢNG',
          subtitle: 'Mức độ bao quát toàn bộ',
          accent: 'red',
          points: ['Khóa toàn bộ bảng trong CSDL', 'Ngăn cản mọi cập nhật từ giao dịch khác', 'Giữ khóa cho đến khi hoàn tất'],
        },
        tableRows: [
          { criteria: 'Phạm vi khóa', leftVal: 'Chỉ dòng thao tác', rightVal: 'Toàn bộ bảng' },
          { criteria: 'Giao dịch khác', leftVal: 'Được phép truy cập dòng khác', rightVal: 'Không thể Insert/Delete/Update' },
        ],
      },
      { themeId: 'midnight-tech', domain: 'HEQTCSDL' },
    );
    const vsAudit = await verifyH5InBrowser({ html: vsHtml, themeId: 'midnight-tech', checkBothAspectRatios: true, forceRun: true });
    expect(vsAudit.ok, JSON.stringify(vsAudit.issues)).toBe(true);

    // 3. Architecture-Flow with vertical edge ("Khóa dòng") & 19-char label ("Không thể thiết lập")
    const archHtml = compileSceneDslToH5(
      {
        template: 'architecture-flow',
        kicker: 'HEQTCSDL · C4.2',
        title: 'Khóa Độc Quyền (Exclusive Lock - Xlock)',
        diagramTitle: 'CƠ CHẾ KHÓA ĐỘC QUYỀN XLOCK',
        nodes: [
          { id: 't1', label: 'Giao dịch 1', sub: 'Đang sửa đổi', accent: 'red', icon: 'cpu' },
          { id: 'xlock', label: 'Xlock (Write lock)', sub: 'Khóa độc quyền', accent: 'red', icon: 'shield' },
          { id: 'row', label: 'Dòng dữ liệu', sub: 'Insert/Update/Delete', accent: 'cyan', icon: 'database' },
          { id: 't2', label: 'Giao dịch khác', sub: 'Bị chặn truy cập', accent: 'amber', icon: 'users' },
        ],
        edges: [
          { from: 't1', to: 'xlock', label: 'Thiết lập', accent: 'red' },
          { from: 'xlock', to: 'row', label: 'Khóa dòng', accent: 'red' },
          { from: 't2', to: 'row', label: 'Không thể thiết lập', accent: 'amber', dashed: true, blocked: true },
        ],
        cards: [
          { title: 'Khóa độc quyền (Write lock)', badge: 'Cơ chế', body: 'Thiết lập khi thực hiện INSERT, UPDATE, DELETE.', accent: 'red' },
          { title: 'Chặn mọi giao dịch khác', badge: 'Cách ly', body: 'Không thể tạo thêm Slock hay Xlock lên dòng đang khóa.', accent: 'amber' },
        ],
      },
      { themeId: 'midnight-tech', domain: 'HEQTCSDL' },
    );
    const archAudit = await verifyH5InBrowser({ html: archHtml, themeId: 'midnight-tech', checkBothAspectRatios: true, forceRun: true });
    expect(archAudit.ok, JSON.stringify(archAudit.issues)).toBe(true);

    // Measure exact rendered widths & DOM layering in headless Chromium
    const execCandidates = [
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
    ];
    const executablePath = execCandidates.find((p) => fs.existsSync(p));
    const gsapCode = fs.readFileSync(path.join(process.cwd(), 'public', 'vendor', 'gsap.min.js'), 'utf8');
    const browser = await chromium.launch({ headless: true, executablePath });
    try {
      const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
      await page.route('https://local.studio/vendor/gsap.min.js', (route) =>
        route.fulfill({ status: 200, contentType: 'application/javascript', body: gsapCode }),
      );

      // Check ELK full-width + height in 16:9 AND verify 1280x720 fixed-stage scaling never clips footnote below 720px!
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.setContent(
        applyThemeToH5Html(elkRaw, 'midnight-tech', { aspectRatio: '16:9', gsapUrl: 'https://local.studio/vendor/gsap.min.js' }),
        { waitUntil: 'load' },
      );
      const elkBox = await page.evaluate(() => {
        const st = document.querySelector('.h5-stage')?.getBoundingClientRect();
        const el = document.querySelector('.elk-canvas-wrap')?.getBoundingClientRect();
        return el && st ? { sw: st.width, sh: st.height, w: el.width, h: el.height, bottom: el.bottom } : null;
      });
      expect(elkBox && elkBox.w >= 1280 * 0.85).toBe(true);
      expect(elkBox && elkBox.h >= 720 * 0.52).toBe(true);
      expect(elkBox && elkBox.sh <= 724 && elkBox.bottom <= 710).toBe(true);
      await page.setViewportSize({ width: 960, height: 540 });

      // Check Comparison-VS full-width in 16:9
      await page.setContent(
        applyThemeToH5Html(vsHtml, 'midnight-tech', { aspectRatio: '16:9', gsapUrl: 'https://local.studio/vendor/gsap.min.js' }),
        { waitUntil: 'load' },
      );
      const vsBoxes = await page.evaluate(() => {
        const grid = document.querySelector('.vs-grid')?.getBoundingClientRect();
        const tbl = document.querySelector('.vs-table-wrap')?.getBoundingClientRect();
        return { gw: grid?.width ?? 0, tw: tbl?.width ?? 0 };
      });
      expect(vsBoxes.gw).toBeGreaterThanOrEqual(960 * 0.88);
      expect(vsBoxes.tw).toBeGreaterThanOrEqual(960 * 0.88);

      // Check Architecture-Flow packet z-order (packets BEFORE edge-labels) + full label text without cut
      await page.setContent(
        applyThemeToH5Html(archHtml, 'midnight-tech', { aspectRatio: '16:9', gsapUrl: 'https://local.studio/vendor/gsap.min.js' }),
        { waitUntil: 'load' },
      );
      const archInfo = await page.evaluate(() => {
        const pkt = document.getElementById('dsl-packets');
        const lbl = document.getElementById('dsl-edge-labels');
        const pktBeforeLbl = Boolean(pkt && lbl && (pkt.compareDocumentPosition(lbl) & Node.DOCUMENT_POSITION_FOLLOWING));
        const allText = Array.from(document.querySelectorAll('#dsl-edge-labels text')).map((t) => t.textContent || '');
        return { pktBeforeLbl, allText };
      });
      expect(archInfo.pktBeforeLbl).toBe(true);
      expect(archInfo.allText).toContain('Không thể thiết lập');
      expect(archInfo.allText).toContain('Khóa dòng');
    } finally {
      await browser.close();
    }

    // 4. Open dashed <path fill="none"> WITHOUT marker-end slicing through text MUST trigger SVG_CONNECTOR_COLLISION (b02 regression)
    const dashedSliceHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      .h5-stage{display:flex;flex-direction:column;gap:10px;padding:16px 24px;height:100vh;box-sizing:border-box;}
      .h5-body{flex:1;display:flex;align-items:center;justify-content:center;}
    </style></head><body>
      <div class="h5-stage">
        <div class="h5-hdr"><span class="h5-badge">C4.2</span><h1 class="h5-title">Shared Lock</h1></div>
        <div class="h5-body">
          <svg viewBox="0 0 600 320" style="width:600px;height:320px;">
            <rect x="340" y="100" width="210" height="120" rx="12" fill="#0F172A" stroke="#38BDF8" stroke-width="2"/>
            <text x="445" y="165" text-anchor="middle" fill="#F8FAFC" font-size="16" font-weight="800">Dòng dữ liệu (Row)</text>
            <path d="M 80 160 C 200 160, 280 160, 520 160" fill="none" stroke="#38BDF8" stroke-width="2.5" stroke-dasharray="6 4"/>
          </svg>
        </div>
      </div>
      <script>window.__seek = function(){};</script>
    </body></html>`;
    const dashedAudit = await verifyH5InBrowser({
      html: dashedSliceHtml,
      themeId: 'midnight-tech',
      checkBothAspectRatios: false,
      aspectRatio: '16:9',
      forceRun: true,
    });
    expect(dashedAudit.ok).toBe(false);
    expect(dashedAudit.issues.map((i) => i.code)).toContain('SVG_CONNECTOR_COLLISION');

    // 5. Dangling / misdirected elbow arrow pointing into empty space (C5.1 beat_2 regression) MUST trigger SVG_DANGLING_ARROW!
    const danglingArrowHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      .h5-stage{display:flex;flex-direction:column;gap:10px;padding:16px 24px;height:100vh;box-sizing:border-box;}
      .h5-body{flex:1;display:flex;align-items:center;justify-content:center;}
    </style></head><body data-stage-mode="fixed">
      <div class="h5-stage">
        <div class="h5-hdr"><span class="h5-badge">C5.1</span><h1 class="h5-title">Nguyên tắc kiểm soát quyền</h1></div>
        <div class="h5-body">
          <svg viewBox="0 0 520 340" style="width:520px;height:340px;">
            <defs><marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 1 L 10 5 L 0 9 z" fill="#34D399"/></marker></defs>
            <rect x="322" y="128" width="116" height="84" rx="12" fill="#172554" stroke="#38BDF8" stroke-width="2"/>
            <text x="380" y="176" text-anchor="middle" fill="#F8FAFC" font-size="12">Quản trị viên</text>
            <rect x="340" y="20" width="160" height="62" rx="10" fill="#0F172A" stroke="#34D399" stroke-width="2"/>
            <text x="420" y="56" text-anchor="middle" fill="#34D399" font-size="12">Cấu trúc đối tượng</text>
            <path d="M 380 128 L 380 96 L 408 96" stroke="#34D399" stroke-width="2.5" fill="none" marker-end="url(#arr)"/>
          </svg>
        </div>
      </div>
      <script>window.__seek = function(){};</script>
    </body></html>`;
    const danglingAudit = await verifyH5InBrowser({
      html: danglingArrowHtml,
      themeId: 'midnight-tech',
      checkBothAspectRatios: false,
      aspectRatio: '16:9',
      forceRun: true,
    });
    expect(danglingAudit.ok).toBe(false);
    expect(danglingAudit.issues.map((i) => i.code)).toContain('SVG_DANGLING_ARROW');

    // Fixing the arrow to point straight UP into the bottom border of the target box MUST pass cleanly!
    const fixedArrowHtml = danglingArrowHtml.replace('d="M 380 128 L 380 96 L 408 96"', 'd="M 380 128 L 380 86"');
    const fixedAudit = await verifyH5InBrowser({
      html: fixedArrowHtml,
      themeId: 'midnight-tech',
      checkBothAspectRatios: false,
      aspectRatio: '16:9',
      forceRun: true,
    });
    expect(fixedAudit.ok, JSON.stringify(fixedAudit.issues)).toBe(true);
  }, 50_000);

  it('enforces full-width 9:16 portrait auto-stacking, readable font floors, nowrap MotionKit badges, and canonical 540x960 scaling at 350x622', async () => {
    // Regression for C5.1 9:16 portrait audit:
    // Fixed-stage slides with custom multi-column CSS grids + small 11px notes + MotionKit tableSim
    // MUST stretch full-width (>= 88% viewport width), auto-stack to 1 column, boost readable fonts (>= 13.5px),
    // keep status badges single-line (no "COMMI / T" split), and scale canonically at 350x622 without shrinking to a narrow tube!
    const portraitHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      *{box-sizing:border-box;margin:0;padding:0}
      body{background:#0B1120;color:#F8FAFC;font-family:system-ui,sans-serif;height:100vh;overflow:hidden}
      .h5-stage{width:100%;height:100%;padding:18px 26px 48px;display:flex;flex-direction:column;gap:12px}
      .h5-hdr{display:flex;align-items:center;gap:12px}
      .h5-badge{background:#1E293B;color:#38BDF8;border:1px solid #38BDF8;padding:4px 10px;border-radius:99px;font-size:12px;font-weight:700}
      .h5-title{font-size:22px;font-weight:800;color:#F8FAFC}
      .h5-body{flex:1;display:flex;flex-direction:column;gap:12px;min-height:0}
      .custom-two-col{display:grid;grid-template-columns:1fr 1fr;gap:14px}
      .custom-panel{background:#111827;border:1px solid #334155;border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:8px}
      .custom-note{font-size:11.5px;line-height:1.4;color:#CBD5E1;border-left:3px solid #38BDF8;padding-left:10px}
    </style></head><body data-stage-mode="fixed" data-dsl-skin="creative-h5">
      <div class="h5-stage">
        <div class="h5-hdr"><span class="h5-badge">C5.1</span><h1 class="h5-title" id="t">Kiểm thử bố cục dọc 9:16</h1></div>
        <div class="h5-body">
          <div class="custom-two-col" id="grid-wrap">
            <div class="custom-panel" id="p-left">
              <div class="custom-note" id="note-el">Quản trị viên cấp quyền truy cập bảng HANGHOA cho tài khoản user_AnhTuan.</div>
            </div>
            <div class="custom-panel" id="p-right">
              <div id="tbl-host"></div>
            </div>
          </div>
        </div>
      </div>
      <script>
        const tl = gsap.timeline({ paused: true });
        if (window.MotionKit) {
          MotionKit.tableSim(tl, "#tbl-host", {
            title: "NGUOIDUNG",
            columns: ["TenND", "MatKhau"],
            rows: [],
            ops: [
              { type: "insert", values: ["Hung", "0x0100...9A3F"], badge: "MÃ HÓA", at: 0.1 },
              { type: "commit", values: ["Nga", "0x0100...7B02"], badge: "COMMIT", at: 0.3 }
            ]
          });
        }
        window.__seek = function(p) { tl.progress(Math.min(1, (Number(p)||0) / 0.78)); };
        window.addEventListener("message", e => { if (e.data && e.data.type === "seek") window.__seek(e.data.progress); });
        window.__seek(0.92);
      </script>
    </body></html>`;

    const themed = applyThemeToH5Html(portraitHtml, 'midnight-tech', {
      aspectRatio: '9:16',
      gsapUrl: 'https://local.studio/vendor/gsap.min.js',
      mathVendorBaseUrl: 'https://local.studio/vendor',
    });

    const execCandidates = [
      process.env.CHROME_PATH,
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
    ].filter(Boolean) as string[];
    const executablePath = execCandidates.find((p) => fs.existsSync(p));
    const vendorDir = path.join(process.cwd(), 'public', 'vendor');
    const browser = await chromium.launch({ headless: true, executablePath });
    try {
      // 1. Canonical 540x960 Studio/MP4 portrait viewport
      const p540 = await browser.newPage({ viewport: { width: 540, height: 960 } });
      await p540.route('**/vendor/**', (route) => {
        const fn = path.basename(new URL(route.request().url()).pathname);
        const fp = path.join(vendorDir, fn);
        if (fs.existsSync(fp)) {
          return route.fulfill({
            status: 200,
            contentType: fn.endsWith('.css') ? 'text/css' : 'application/javascript',
            body: fs.readFileSync(fp, 'utf8'),
          });
        }
        return route.continue();
      });
      await p540.setContent(themed, { waitUntil: 'load' });
      await p540.evaluate(() => (window as unknown as { __seek?: (p: number) => void }).__seek?.(0.92));
      await p540.waitForTimeout(240);
      const m540 = await p540.evaluate(() => {
        const left = document.getElementById('p-left')?.getBoundingClientRect();
        const right = document.getElementById('p-right')?.getBoundingClientRect();
        const noteFs = parseFloat(getComputedStyle(document.getElementById('note-el')!).fontSize);
        const badges = Array.from(document.querySelectorAll('.mk-tbl-badge')).map((b) => ({
          text: (b.textContent || '').trim(),
          h: Math.round(b.getBoundingClientRect().height),
        }));
        return {
          leftW: Math.round(left?.width ?? 0),
          rightW: Math.round(right?.width ?? 0),
          stackedVertically: Boolean(left && right && right.top >= left.bottom - 2),
          noteFs,
          badges,
        };
      });
      expect(m540.stackedVertically, JSON.stringify(m540)).toBe(true);
      expect(m540.leftW, JSON.stringify(m540)).toBeGreaterThanOrEqual(480);
      expect(m540.rightW, JSON.stringify(m540)).toBeGreaterThanOrEqual(480);
      expect(m540.noteFs, JSON.stringify(m540)).toBeGreaterThanOrEqual(13.5);
      expect(m540.badges.length).toBeGreaterThanOrEqual(1);
      for (const b of m540.badges) {
        // Single-line badge height is ~18-24px; 2-line broken "COMMI / T" is >= 30px
        expect(b.h, JSON.stringify(b)).toBeLessThanOrEqual(27);
      }
      await p540.close();

      // 2. Narrow 350x622 EmbedPlayer/mobile viewport MUST scale canonical 540x960 cleanly (>= 88% width!)
      const p350 = await browser.newPage({ viewport: { width: 350, height: 622 } });
      await p350.route('**/vendor/**', (route) => {
        const fn = path.basename(new URL(route.request().url()).pathname);
        const fp = path.join(vendorDir, fn);
        if (fs.existsSync(fp)) {
          return route.fulfill({
            status: 200,
            contentType: fn.endsWith('.css') ? 'text/css' : 'application/javascript',
            body: fs.readFileSync(fp, 'utf8'),
          });
        }
        return route.continue();
      });
      await p350.setContent(themed, { waitUntil: 'load' });
      await p350.evaluate(() => (window as unknown as { __seek?: (p: number) => void }).__seek?.(0.92));
      await p350.waitForTimeout(240);
      const m350 = await p350.evaluate(() => {
        const left = document.getElementById('p-left')?.getBoundingClientRect();
        const right = document.getElementById('p-right')?.getBoundingClientRect();
        return {
          leftW: Math.round(left?.width ?? 0),
          rightW: Math.round(right?.width ?? 0),
          stackedVertically: Boolean(left && right && right.top >= left.bottom - 2),
        };
      });
      expect(m350.stackedVertically, JSON.stringify(m350)).toBe(true);
      // 350 * 0.88 = 308px (old bug shrunk dense slides down to ~231px skinny tubes!)
      expect(m350.leftW, JSON.stringify(m350)).toBeGreaterThanOrEqual(308);
      expect(m350.rightW, JSON.stringify(m350)).toBeGreaterThanOrEqual(308);
      await p350.close();
    } finally {
      await browser.close();
    }

    // 3. Automated PORTRAIT_READABILITY gate MUST reject ultra-wide 880x185 flat SVGs whose 9:16 text shrinks < 7.6px!
    const ultraWideSvgHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      *{box-sizing:border-box;margin:0;padding:0}
      body{background:#0B1120;color:#F8FAFC;font-family:system-ui,sans-serif;height:100vh;overflow:hidden}
      .h5-stage{width:100%;height:100%;padding:18px 26px 48px;display:flex;flex-direction:column;gap:12px}
      .h5-body{flex:1;display:flex;flex-direction:column;justify-content:center}
    </style></head><body data-stage-mode="fixed" data-dsl-skin="creative-h5">
      <div class="h5-stage">
        <div class="h5-hdr"><span class="h5-badge">C5.1</span><h1 class="h5-title">Test SVG siêu ngang</h1></div>
        <div class="h5-body">
          <svg viewBox="0 0 880 185" style="width:100%;height:auto">
            <rect x="10" y="20" width="200" height="140" rx="10" fill="#1E293B" stroke="#38BDF8" stroke-width="2"/>
            <text x="110" y="70" text-anchor="middle" fill="#F8FAFC" font-size="11">1. QUYỀN (PERMISSION)</text>
            <text x="110" y="100" text-anchor="middle" fill="#CBD5E1" font-size="11">SELECT · INSERT · UPDATE</text>
            <rect x="230" y="20" width="200" height="140" rx="10" fill="#1E293B" stroke="#34D399" stroke-width="2"/>
            <text x="330" y="70" text-anchor="middle" fill="#F8FAFC" font-size="11">2. ĐỐI TƯỢNG (ON)</text>
            <text x="330" y="100" text-anchor="middle" fill="#CBD5E1" font-size="11">Bảng / View / Thủ tục</text>
            <rect x="450" y="20" width="200" height="140" rx="10" fill="#1E293B" stroke="#FBBF24" stroke-width="2"/>
            <text x="550" y="70" text-anchor="middle" fill="#F8FAFC" font-size="11">3. NGƯỜI DÙNG (TO)</text>
            <text x="550" y="100" text-anchor="middle" fill="#CBD5E1" font-size="11">user_AnhTuan</text>
            <rect x="670" y="20" width="200" height="140" rx="10" fill="#1E293B" stroke="#FB7185" stroke-width="2"/>
            <text x="770" y="70" text-anchor="middle" fill="#F8FAFC" font-size="11">4. TÙY CHỌN MỞ RỘNG</text>
            <text x="770" y="100" text-anchor="middle" fill="#CBD5E1" font-size="11">with grant option</text>
          </svg>
        </div>
      </div>
      <script>window.__seek = function(){};</script>
    </body></html>`;
    const wideAudit = await verifyH5InBrowser({
      html: ultraWideSvgHtml,
      themeId: 'midnight-tech',
      checkBothAspectRatios: false,
      aspectRatio: '9:16',
      forceRun: true,
    });
    expect(wideAudit.ok).toBe(false);
    expect(wideAudit.issues.map((i) => i.code)).toContain('PORTRAIT_READABILITY');
  }, 40_000);

  it('preserves full-size 9:16 typography and SVG height across live 16:9 -> 9:16 switches and catches paint-order rect occlusion + table horizontal clip', async () => {
    // 1. Live 16:9 -> 9:16 switch on a data-stage-mode="fixed" scene with flex:1 SVG (exact C6.1 beat_3 LMS repro!)
    //    Old bug left width:960px;height:540px !important on .h5-stage -> scale(0.56) tiny text & 18px collapsed SVG!
    const fixedSwitchHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      *{box-sizing:border-box;margin:0;padding:0}
      body{background:#0B1120;color:#F8FAFC;font-family:system-ui,sans-serif;width:100vw;height:100vh;overflow:hidden}
      .h5-stage{width:100%;height:100%;padding:20px 30px 48px;display:flex;flex-direction:column;justify-content:space-between}
      .h5-hdr{display:flex;align-items:center;gap:12px;margin-bottom:10px}
      .h5-badge{background:rgba(56,189,248,.15);border:1px solid #38BDF8;color:#38BDF8;padding:3px 8px;border-radius:4px;font-size:11px;font-weight:700}
      .h5-title{font-size:18px;font-weight:700;color:#F8FAFC}
      .h5-body{flex:1;display:grid;grid-template-columns:42% 58%;gap:24px;align-items:center;min-height:0}
      .left-col{display:flex;flex-direction:column;gap:14px}
      .note-desc{font-size:13px;color:#94A3B8;line-height:1.4}
      .right-col{height:100%;min-height:0;display:flex;flex-direction:column}
      .viz-container{background:#111827;border:1px solid #334155;border-radius:8px;padding:14px;height:100%;display:flex;flex-direction:column;justify-content:space-between}
      .svg-stage{flex:1;width:100%;min-height:0}
    </style></head><body data-stage-mode="fixed" data-dsl-skin="creative-h5">
      <div class="h5-stage">
        <div class="h5-hdr"><span class="h5-badge">C6.1</span><h1 class="h5-title">Bùng nổ dữ liệu theo thời gian</h1></div>
        <div class="h5-body">
          <div class="left-col">
            <div class="note-desc" id="desc-1">Khi hệ thống đưa vào vận hành thực tế, dữ liệu tích lũy lớn dần làm bảng phình to nhanh chóng.</div>
            <div class="note-desc" id="desc-2">Việc quét tuần tự qua hàng triệu bản ghi làm phát sinh nghẽn I/O và giảm tốc độ truy xuất.</div>
          </div>
          <div class="right-col">
            <div class="viz-container">
              <div style="font-size:12px;color:#94A3B8">Mô phỏng Table Growth</div>
              <svg class="svg-stage" id="growth-svg" viewBox="0 0 500 280">
                <rect x="40" y="40" width="420" height="200" rx="10" fill="#1E293B" stroke="#38BDF8" stroke-width="2"/>
                <text x="250" y="145" text-anchor="middle" fill="#F8FAFC" font-size="16" font-weight="700">Tăng trưởng dữ liệu</text>
              </svg>
            </div>
          </div>
        </div>
      </div>
      <script>window.__seek = function(){};</script>
    </body></html>`;

    const themed = applyThemeToH5Html(fixedSwitchHtml, 'midnight-tech', {
      aspectRatio: '16:9',
      gsapUrl: 'https://local.studio/vendor/gsap.min.js',
      mathVendorBaseUrl: 'https://local.studio/vendor',
    });

    const execCandidates = [
      process.env.CHROME_PATH,
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
    ].filter(Boolean) as string[];
    const executablePath = execCandidates.find((p) => fs.existsSync(p));
    const browser = await chromium.launch({ headless: true, executablePath });
    try {
      const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
      await page.setContent(themed, { waitUntil: 'load' });
      await page.waitForTimeout(220);
      // Now simulate live LMS / Player switch from 16:9 (960x540) -> 9:16 (540x960) on the SAME iframe!
      await page.setViewportSize({ width: 540, height: 960 });
      await page.evaluate(() => (window as unknown as { __studioRefit?: () => void }).__studioRefit?.());
      await page.waitForTimeout(220);
      const afterSwitch = await page.evaluate(() => {
        const st = document.querySelector('.h5-stage') as HTMLElement;
        const sr = st.getBoundingClientRect();
        const effScale = sr.width / Math.max(1, st.offsetWidth);
        const titleFs = parseFloat(getComputedStyle(document.querySelector('.h5-title')!).fontSize) * effScale;
        const descFs = parseFloat(getComputedStyle(document.getElementById('desc-1')!).fontSize) * effScale;
        const svgR = document.getElementById('growth-svg')!.getBoundingClientRect();
        return {
          effScale: Number(effScale.toFixed(3)),
          stageW: Math.round(sr.width),
          titleFs: Number(titleFs.toFixed(1)),
          descFs: Number(descFs.toFixed(1)),
          svgW: Math.round(svgR.width),
          svgH: Math.round(svgR.height),
        };
      });
      expect(afterSwitch.effScale, JSON.stringify(afterSwitch)).toBeGreaterThanOrEqual(0.92);
      expect(afterSwitch.titleFs, JSON.stringify(afterSwitch)).toBeGreaterThanOrEqual(24);
      expect(afterSwitch.descFs, JSON.stringify(afterSwitch)).toBeGreaterThanOrEqual(15);
      expect(afterSwitch.svgH, JSON.stringify(afterSwitch)).toBeGreaterThanOrEqual(200);
      await page.close();
    } finally {
      await browser.close();
    }

    // 2. Paint-order aware SVG_SHAPE_COLLISION MUST catch opaque <rect> painted AFTER and covering an earlier <text>!
    const rectOverTextHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      *{box-sizing:border-box;margin:0;padding:0}
      body{background:#0B1120;color:#F8FAFC;font-family:system-ui,sans-serif;height:100vh;overflow:hidden}
      .h5-stage{width:100%;height:100%;padding:18px 26px 48px;display:flex;flex-direction:column;gap:10px}
      .h5-body{flex:1;display:flex;align-items:center;justify-content:center}
    </style></head><body data-stage-mode="fixed" data-dsl-skin="creative-h5">
      <div class="h5-stage">
        <div class="h5-hdr"><span class="h5-badge">C6.1</span><h1 class="h5-title">Test rect che chữ</h1></div>
        <div class="h5-body">
          <svg viewBox="0 0 500 280" style="width:100%;max-width:520px;height:auto">
            <g id="early-label">
              <text x="85" y="190" fill="#34D399" font-size="14" font-weight="700" text-anchor="middle">Mới vận hành</text>
            </g>
            <g id="later-block">
              <rect x="75" y="160" width="44" height="65" fill="#1E293B" stroke="#334155" rx="4"/>
            </g>
          </svg>
        </div>
      </div>
      <script>window.__seek = function(){};</script>
    </body></html>`;
    const occAudit = await verifyH5InBrowser({
      html: rectOverTextHtml,
      themeId: 'midnight-tech',
      checkBothAspectRatios: false,
      aspectRatio: '16:9',
      forceRun: true,
    });
    expect(occAudit.ok).toBe(false);
    expect(occAudit.issues.map((i) => i.code)).toContain('SVG_SHAPE_COLLISION');

    // 3. Horizontal table clipping inside overflow:hidden .mk-tbl-wrap MUST be caught as STAGE_CLIP!
    const clippedTableHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      *{box-sizing:border-box;margin:0;padding:0}
      body{background:#0B1120;color:#F8FAFC;font-family:system-ui,sans-serif;height:100vh;overflow:hidden}
      .h5-stage{width:100%;height:100%;padding:18px 26px 48px;display:flex;flex-direction:column;gap:10px}
      .h5-body{flex:1;display:flex;align-items:center}
      .mk-tbl-wrap{width:260px;overflow:hidden;border:1px solid #334155;border-radius:8px;background:#111827}
      .mk-tbl-wrap table{width:460px;border-collapse:collapse}
      .mk-tbl-wrap th,.mk-tbl-wrap td{padding:8px 10px;white-space:nowrap;font-size:13px;color:#F8FAFC}
    </style></head><body data-stage-mode="fixed" data-dsl-skin="creative-h5">
      <div class="h5-stage">
        <div class="h5-hdr"><span class="h5-badge">C6.1</span><h1 class="h5-title">Test bảng tràn ngang</h1></div>
        <div class="h5-body">
          <div class="mk-tbl-wrap">
            <table><thead><tr><th>LOAICAULENH</th><th>THOIGIANTHUCTHI</th><th>TRANGTHAI</th></tr></thead>
            <tbody><tr><td>SELECT</td><td>Rất chậm</td><td>NGHẼN</td></tr></tbody></table>
          </div>
        </div>
      </div>
      <script>window.__seek = function(){};</script>
    </body></html>`;
    const tblAudit = await verifyH5InBrowser({
      html: clippedTableHtml,
      themeId: 'midnight-tech',
      checkBothAspectRatios: false,
      aspectRatio: '16:9',
      forceRun: true,
    });
    expect(tblAudit.ok).toBe(false);
    expect(tblAudit.issues.map((i) => i.code)).toContain('STAGE_CLIP');
  }, 45_000);

  it('verifies all 4 new MetaphorViz v2 primitives + 4 Stage Shells pass 0-error Chromium checks on BOTH 16:9 and 9:16 with real active motion', async () => {
    const cases: Array<{
      name: string;
      themeId: 'cream-editorial' | 'midnight-tech';
      shell: 'sim-right-notes-left' | 'sim-left-notes-right' | 'sim-top-notes-bottom' | 'split-contrast-arena';
      notesHtml: string;
      js: string;
    }> = [
      {
        name: 'nestedLayers-cream',
        themeId: 'cream-editorial',
        shell: 'sim-left-notes-right',
        notesHtml: `
          <div class="note-item"><div class="note-k">Tiền cơ sở (M0)</div><div class="note-v">Tiền mặt vật chất trong lưu thông có tính thanh khoản cao nhất.</div></div>
          <div class="note-item"><div class="note-k">Tiền hẹp (M1)</div><div class="note-v">Bao gồm M0 cộng thêm tiền gửi có thể chuyển nhượng tại NHTM.</div></div>
          <div class="note-item"><div class="note-k">Tiền rộng (M2)</div><div class="note-v">Bao trùm M1 và các khoản tiền gửi tiết kiệm có kỳ hạn.</div></div>`,
        js: `const viz = MetaphorViz.nestedLayers("#sim", {
          title: "Cấu trúc phân tầng cung tiền (M0 ⊂ M1 ⊂ M2)",
          layers: [
            { badge: "M0", label: "Tiền mặt lưu thông", sub: "Tiền giấy và tiền xu ngoài NHTW", color: "blue" },
            { badge: "M1", label: "Tiền gửi chuyển nhượng", sub: "Thanh toán ngay không bị phạt", color: "green" },
            { badge: "M2", label: "Tiền gửi khác & tiết kiệm", sub: "Phạm vi mở rộng toàn hệ thống", color: "amber" }
          ]
        });`,
      },
      {
        name: 'gaugeMeter-dark',
        themeId: 'midnight-tech',
        shell: 'sim-right-notes-left',
        notesHtml: `
          <div class="note-item"><div class="note-k">Mới vận hành</div><div class="note-v">Bảng ít dữ liệu nên quét tuần tự vẫn phản hồi nhanh chóng.</div></div>
          <div class="note-item"><div class="note-k">Dữ liệu phình to</div><div class="note-v">Hàng triệu bản ghi gây nghẽn I/O đĩa cứng nếu thiếu tối ưu.</div></div>`,
        js: `const viz = MetaphorViz.gaugeMeter("#sim", {
          title: "Áp lực I/O khi bảng dữ liệu phình to",
          startValue: 16,
          endValue: 88,
          startLabel: "Phản hồi nhanh",
          endLabel: "Nghẽn cổ chai I/O",
          statusText: "Thiếu chỉ mục làm thời gian truy vấn tăng vọt",
          zones: [
            { label: "Nhanh", color: "green" },
            { label: "Chậm dần", color: "amber" },
            { label: "Quá tải", color: "red" }
          ]
        });`,
      },
      {
        name: 'entityFlow-cream',
        themeId: 'cream-editorial',
        shell: 'sim-top-notes-bottom',
        notesHtml: `
          <div class="note-item"><div class="note-k">Ngân hàng Trung ương</div><div class="note-v">Cơ quan độc quyền phát hành tiền giấy và tiền xu.</div></div>
          <div class="note-item"><div class="note-k">Trong lưu thông</div><div class="note-v">Gồm tiền do cư dân và người không phải cư dân nắm giữ ngoài NHTW.</div></div>`,
        js: `const viz = MetaphorViz.entityFlow("#sim", {
          title: "Dòng phát hành & Lưu thông tiền mặt",
          layout: "triangle",
          nodes: [
            { id: "cb", label: "Ngân hàng Trung ương", sub: "Phát hành tiền", icon: "bank", color: "blue" },
            { id: "res", label: "Cư dân trong nước", sub: "Thanh toán hằng ngày", icon: "users", color: "green" },
            { id: "non", label: "Không phải cư dân", sub: "Nắm giữ ngoài biên giới", icon: "globe", color: "amber" }
          ],
          edges: [
            { from: "cb", to: "res", label: "Phát hành", color: "blue" },
            { from: "cb", to: "non", label: "Lưu thông", color: "amber" },
            { from: "res", to: "non", label: "Trao đổi", color: "green" }
          ],
          boundary: { label: "Tiền trong lưu thông", nodeIds: ["res", "non"], color: "green" }
        });`,
      },
      {
        name: 'splitArena-cream',
        themeId: 'cream-editorial',
        shell: 'split-contrast-arena',
        notesHtml: `<div class="note-item"><div class="note-k">Nguyên tắc cốt lõi</div><div class="note-v">Cả hai loại tiền đều chuyển đổi ngang giá 1:1 để bảo đảm tính thống nhất của hệ thống tiền tệ.</div></div>`,
        js: `const viz = MetaphorViz.splitArena("#sim", {
          centerLabel: "1:1",
          left: {
            badge: "NGÂN HÀNG TRUNG ƯƠNG",
            title: "Tiền của NHTW",
            icon: "bank",
            color: "blue",
            metric: "Không rủi ro tín dụng",
            points: ["Tiền giấy và tiền xu lưu thông", "Tiền dự trữ của NHTM tại NHTW"]
          },
          right: {
            badge: "NGÂN HÀNG THƯƠNG MẠI",
            title: "Tiền gửi NHTM",
            icon: "wallet",
            color: "green",
            metric: "Chuyển đổi ngang giá 1:1",
            points: ["Tiền gửi có thể chuyển nhượng", "Thanh toán điện tử hằng ngày"]
          }
        });`,
      },
    ];

    for (const c of cases) {
      const isDark = c.themeId === 'midnight-tech';
      const ink = isDark ? '#F8FAFC' : '#0F172A';
      const sub = isDark ? '#CBD5E1' : '#334155';
      const accent = isDark ? '#38BDF8' : '#1D4ED8';
      const html = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
        *{box-sizing:border-box;margin:0;padding:0}
        body{font-family:'Be Vietnam Pro',system-ui,sans-serif;color:${ink}}
        .h5-stage{width:100%;height:100vh;padding:16px 24px 48px;display:flex;flex-direction:column;gap:12px}
        .h5-badge{display:inline-block;font-size:11px;font-weight:800;color:${accent};letter-spacing:0.06em;margin-bottom:3px}
        .h5-title{font-size:22px;font-weight:800;color:${ink};line-height:1.2}
        .note-item{border-left:3px solid ${accent};padding:4px 0 4px 12px}
        .note-k{font-size:14.5px;font-weight:800;color:${ink};margin-bottom:2px}
        .note-v{font-size:13.2px;line-height:1.42;color:${sub}}
        @media (max-aspect-ratio: 1/1){
          .h5-title{font-size:25px}
          .note-k{font-size:17.5px}
          .note-v{font-size:15.5px;line-height:1.45}
        }
      </style></head><body data-stage-mode="fixed">
        <div class="h5-stage" data-shell="${c.shell}">
          <div class="h5-hdr"><span class="h5-badge">MÔ PHỎNG V2</span><h1 class="h5-title">${c.name}</h1></div>
          <div class="h5-body">
            ${c.shell === 'sim-right-notes-left' ? `<div class="h5-notes-pane">${c.notesHtml}</div><div class="h5-sim-pane"><div id="sim"></div></div>` : `<div class="h5-sim-pane"><div id="sim"></div></div><div class="h5-notes-pane">${c.notesHtml}</div>`}
          </div>
        </div>
        <script>
          ${c.js}
          const tl = gsap.timeline({ paused: true });
          tl.from(".h5-title", { opacity: 0, y: 8, duration: 0.15 }, 0);
          tl.from(".note-item", { opacity: 0, y: 10, stagger: 0.12, duration: 0.3 }, 0.25);
          window.__seek = function(p) {
            const t = Math.max(0, Math.min(1, Number(p) || 0));
            tl.progress(Math.min(1, t / 0.78));
            if (viz && viz.setProgress) viz.setProgress(t);
          };
          window.addEventListener("message", e => { if (e.data && e.data.type === "seek") window.__seek(e.data.progress); });
          window.__seek(0.9);
        </script>
      </body></html>`;

      const res = await verifyH5InBrowser({
        html,
        themeId: c.themeId,
        checkBothAspectRatios: true,
        captureScreenshot169: true,
        forceRun: true,
      });
      expect(res.ok, `${c.name} issues: ${JSON.stringify(res.issues)}`).toBe(true);
      expect(res.motionDeltaPct ?? 0, `${c.name} motionDeltaPct`).toBeGreaterThan(0.2);

      // Extra strict arrow-timing regression guard on entityFlow: arrowheads MUST NEVER appear at destination before lines draw!
      if (c.name === 'entityFlow-cream') {
        const themedEntity = applyThemeToH5Html(html, c.themeId, {
          gsapUrl: 'http://h5-verifier.local/vendor/gsap.min.js',
          mathVendorBaseUrl: 'http://h5-verifier.local/vendor',
        });
        const browser = await chromium.launch({
          headless: true,
          executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
        });
        try {
          const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
          await page.route('**/*', async (route) => {
            const url = route.request().url();
            if (url === 'http://h5-verifier.local/scene.html') {
              return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: themedEntity });
            }
            const vm = url.match(/\/vendor\/(.+?)(?:\?.*)?$/);
            if (vm) {
              const fp = path.join(process.cwd(), 'public', 'vendor', vm[1]);
              if (fs.existsSync(fp)) {
                return route.fulfill({ status: 200, contentType: 'application/javascript; charset=utf-8', body: fs.readFileSync(fp) });
              }
            }
            return route.abort();
          });
          await page.goto('http://h5-verifier.local/scene.html', { waitUntil: 'load' });
          await page.evaluate(() => { (window as unknown as { __seek: (p: number) => void }).__seek(0.18); });
          const earlyMarkers = await page.evaluate(() => {
            let premature = 0;
            document.querySelectorAll('svg path[marker-end]').forEach((el) => {
              const cs = getComputedStyle(el);
              if (parseFloat(cs.opacity || '1') > 0.05 && cs.markerEnd !== 'none') premature++;
            });
            return premature;
          });
          expect(earlyMarkers).toBe(0);
          await page.evaluate(() => { (window as unknown as { __seek: (p: number) => void }).__seek(0.90); });
          const finalMarkers = await page.evaluate(() => {
            let shown = 0;
            document.querySelectorAll('svg path[marker-end]').forEach((el) => {
              const cs = getComputedStyle(el);
              if (parseFloat(cs.opacity || '1') > 0.9 && cs.markerEnd !== 'none') shown++;
            });
            return shown;
          });
          expect(finalMarkers).toBeGreaterThanOrEqual(3);
          await page.close();
        } finally {
          await browser.close();
        }
      }
    }
  }, 60_000);

  it('renders all 7 SimViz engines, ThreeViz v2 Architecture 3D + OBJ loader, WhiteboardViz v3 (0 premature markers), CivilViz hatching, InteriorViz shadows, STYLE.md skins, and READING_TIME_TIGHT guard', async () => {
    const buildSplitScene = (kicker: string, title: string, scriptBody: string) => `<!doctype html>
      <html><head><style>
        *{box-sizing:border-box;margin:0;padding:0}
        html,body{width:100%;height:100%;overflow:hidden;font-family:Inter,system-ui,sans-serif}
        .wrap{width:100%;height:100%;padding:28px 36px;display:flex;flex-direction:column;gap:14px}
        .kicker{font-size:12px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#38bdf8}
        h1{font-size:clamp(22px,2.4vw,34px);font-weight:800;line-height:1.18}
        .grid{flex:1;min-height:0;display:grid;grid-template-columns:1.35fr 0.65fr;gap:18px;align-items:stretch}
        .stage{position:relative;width:100%;height:100%;min-height:240px;border-radius:14px;overflow:hidden;border:1px solid rgba(148,163,184,0.22);display:flex;align-items:center;justify-content:center}
        .notes{display:flex;flex-direction:column;justify-content:center;gap:14px}
        .note{border-left:3px solid #38bdf8;padding-left:12px}
        .note b{display:block;font-size:15px;margin-bottom:4px}
        .note p{font-size:13px;line-height:1.45;opacity:.86}
        @media (max-aspect-ratio:1/1){
          .wrap{padding:24px 20px}
          .grid{grid-template-columns:1fr;grid-template-rows:1.18fr 0.82fr}
          .stage{min-height:360px}
          .note b{font-size:18px}
          .note p{font-size:15px}
        }
      </style></head><body>
        <div class="wrap">
          <div><div class="kicker">${kicker}</div><h1>${title}</h1></div>
          <div class="grid">
            <div class="stage" id="sim-stage"></div>
            <div class="notes">
              <div class="note"><b>Nguyên lý trực quan</b><p>Mô phỏng tiến triển mượt theo trục thời gian, rõ từng thành phần và thông số.</p></div>
              <div class="note"><b>Ứng dụng thực tế</b><p>Dùng trực tiếp cho bài giảng đại học đa ngành ở cả khung hình ngang và dọc.</p></div>
            </div>
          </div>
        </div>
        <script>
          ${scriptBody}
          window.__seek = function(p) {
            var t = Math.max(0, Math.min(1, Number(p) || 0));
            if (window.__viz && window.__viz.setProgress) window.__viz.setProgress(t);
          };
          window.addEventListener("message", function(e) { if (e.data && e.data.type === "seek") window.__seek(e.data.progress); });
          window.__seek(0.85);
        </script>
      </body></html>`;

    const cases: Array<{
      name: string;
      themeId: 'midnight-tech' | 'cream-editorial';
      artStyleId?: 'isometric-3d' | 'edu-arch-massing' | 'edu-chalkboard' | 'edu-case-dossier';
      html: string;
      minDelta?: number;
    }> = [
      {
        name: 'SimViz.isoStack',
        themeId: 'midnight-tech',
        artStyleId: 'isometric-3d',
        html: buildSplitScene(
          'SIMVIZ · ISO STACK',
          'Kiến trúc Phân tầng Hệ thống (Isometric)',
          `window.__viz = SimViz.isoStack('#sim-stage', {
            title: '4 Tầng Kiến trúc',
            layers: [
              { title: 'Giao diện Người dùng', sub: 'Web / Mobile Studio', metric: '60 fps' },
              { title: 'API & Điều phối', sub: 'REST + Streaming', metric: '12 ms' },
              { title: 'Động cơ Mô phỏng', sub: 'SVG + WebGL r149', metric: '0 token' },
              { title: 'Cơ sở Dữ liệu', sub: 'PostgreSQL 16 ACID', metric: '99.9%' }
            ]
          });`,
        ),
      },
      {
        name: 'SimViz.isoDiorama',
        themeId: 'cream-editorial',
        artStyleId: 'edu-arch-massing',
        html: buildSplitScene(
          'SIMVIZ · ISO DIORAMA',
          'Sa bàn Khối Đô thị & Luồng Kết nối',
          `window.__viz = SimViz.isoDiorama('#sim-stage', {
            title: 'Quy hoạch Phân khu Đại học',
            blocks: [
              { x: -1.4, y: -0.6, w: 1.0, d: 1.0, h: 1.7, label: 'Thư viện', accent: '#0EA5E9' },
              { x: 0.2, y: -0.2, w: 1.1, d: 1.1, h: 2.3, label: 'Giảng đường', accent: '#F59E0B' },
              { x: 1.5, y: 0.7, w: 0.9, d: 0.9, h: 1.2, label: 'Xưởng KTS', accent: '#10B981' }
            ],
            flows: [{ from: 0, to: 1 }, { from: 1, to: 2 }]
          });`,
        ),
      },
      {
        name: 'SimViz.isotypeGrid',
        themeId: 'cream-editorial',
        html: buildSplitScene(
          'SIMVIZ · ISOTYPE',
          'Phân bố Tỷ lệ Sử dụng Phương thức Thanh toán',
          `window.__viz = SimViz.isotypeGrid('#sim-stage', {
            title: 'Tỷ lệ theo nhóm dân cư',
            icon: 'person',
            groups: [
              { label: 'Chuyển khoản QR', count: 14, display: '70%', note: 'Đô thị trẻ' },
              { label: 'Tiền mặt truyền thống', count: 8, display: '40%', note: 'Giao dịch lẻ' },
              { label: 'Ví CBDC thí điểm', count: 5, display: '25%', note: 'Thanh toán tức thời' }
            ]
          });`,
        ),
      },
      {
        name: 'SimViz.flowField',
        themeId: 'midnight-tech',
        html: buildSplitScene(
          'SIMVIZ · RK2 FLOW FIELD',
          'Trường Gió Khí động học quanh Khối Công trình',
          `window.__viz = SimViz.flowField('#sim-stage', {
            mode: 'obstacle',
            title: 'Dòng gió qua công trình cao tầng',
            obstacles: [{ x: 0.46, y: 0.52, r: 0.11, label: 'Tháp chính' }]
          });`,
        ),
      },
      {
        name: 'SimViz.agentSim',
        themeId: 'midnight-tech',
        html: buildSplitScene(
          'SIMVIZ · AGENT SIM',
          'Lan truyền Trạng thái & Đồng bộ Biểu đồ SIR',
          `window.__viz = SimViz.agentSim('#sim-stage', {
            mode: 'epidemic',
            title: 'Minh họa hai phân bố bằng 36 chấm',
            groups: [{label:'A',startPct:75,endPct:25},{label:'B',startPct:25,endPct:75}],
            count: 36,
            seed: 42
          });`,
        ),
      },
      {
        name: 'SimViz.metroMap',
        themeId: 'cream-editorial',
        artStyleId: 'edu-case-dossier',
        html: buildSplitScene(
          'SIMVIZ · OCTILINEAR METRO',
          'Bản đồ Lộ trình Thiết kế & Thẩm định Đồ án',
          `window.__viz = SimViz.metroMap('#sim-stage', {
            title: 'Lộ trình 2 Nhánh Thẩm định',
            lines: [
              { name: 'Kiến trúc', color: '#0284C7', stations: [
                { id: 's1', x: 0.12, y: 0.36, label: 'Khảo sát đất' },
                { id: 's2', x: 0.38, y: 0.36, label: 'Ý tưởng khối', interchange: true },
                { id: 's3', x: 0.66, y: 0.24, label: 'Mặt cắt nắng' },
                { id: 's4', x: 0.88, y: 0.24, label: 'Hồ sơ KTS' }
              ]},
              { name: 'Kết cấu', color: '#EA580C', stations: [
                { id: 'k1', x: 0.12, y: 0.68, label: 'Địa chất nền' },
                { id: 's2', x: 0.38, y: 0.36, label: 'Ý tưởng khối', interchange: true },
                { id: 'k3', x: 0.66, y: 0.68, label: 'Tính tải gió' },
                { id: 'k4', x: 0.88, y: 0.68, label: 'Thẩm duyệt' }
              ]}
            ]
          });`,
        ),
      },
      {
        name: 'SimViz.cutawayLine',
        themeId: 'cream-editorial',
        artStyleId: 'edu-arch-massing',
        html: buildSplitScene(
          'SIMVIZ · FRITZ KAHN CUTAWAY',
          'Mặt cắt Cấu tạo Tường Bao che Hai lớp',
          `window.__viz = SimViz.cutawayLine('#sim-stage', {
            title: 'Cấu tạo 4 lớp vỏ công trình',
            layers: [
              { title: 'Tấm che nắng ngoài', spec: 'Nhôm đục lỗ 4mm' },
              { title: 'Khoang đệm khí đối lưu', spec: 'Dày 120mm · Thoát nhiệt' },
              { title: 'Lớp cách nhiệt bông khoáng', spec: 'Dày 80mm · λ = 0.036' },
              { title: 'Tường bê tông chịu lực', spec: 'Dày 200mm · M350' }
            ]
          });`,
        ),
      },
      {
        name: 'ThreeViz.whiteMassingStage',
        themeId: 'midnight-tech',
        artStyleId: 'edu-arch-massing',
        html: buildSplitScene(
          'THREEVIZ V2 · WHITE MASSING',
          'Sa bàn Khối trắng & Mô phỏng Nắng 6h → 18h',
          `window.__viz = ThreeViz.whiteMassingStage('#sim-stage', {
            title: 'Sa bàn Khối trắng · Sun Study',
            sunStudy: true,
            siteSpan: 'Lô đất 120m × 90m'
          });`,
        ),
        minDelta: 0.12,
      },
      {
        name: 'ThreeViz.explodedArch-lineArt',
        themeId: 'cream-editorial',
        artStyleId: 'edu-arch-massing',
        html: buildSplitScene(
          'THREEVIZ V2 · EXPLODED LINE-ART',
          'Phân tách Nổ Tầng Cấu tạo Nhà 4 Tầng',
          `window.__viz = ThreeViz.explodedArch('#sim-stage', {
            title: 'Phân tách Tầng · Nét Kỹ thuật',
            lineArt: true
          });`,
        ),
        minDelta: 0.12,
      },
      {
        name: 'ThreeViz.sectionCut',
        themeId: 'midnight-tech',
        html: buildSplitScene(
          'THREEVIZ V2 · SECTION CUT',
          'Mặt cắt Động Qua Không gian Nội thất 3D',
          `window.__viz = ThreeViz.sectionCut('#sim-stage', {
            title: 'Live Section Cut · Mặt cắt đứng'
          });`,
        ),
        minDelta: 0.12,
      },
      {
        name: 'ThreeViz.loadModel-OBJ',
        themeId: 'cream-editorial',
        html: buildSplitScene(
          'THREELOADERS · OFFLINE OBJ',
          'Nạp Mô hình 3D Kiến trúc (.OBJ) Trực tiếp',
          `var sampleObj = [
            'o Podium',
            'v -1.5 0 -1.2','v 1.5 0 -1.2','v 1.5 0 1.2','v -1.5 0 1.2',
            'v -1.5 0.6 -1.2','v 1.5 0.6 -1.2','v 1.5 0.6 1.2','v -1.5 0.6 1.2',
            'f 1 2 3 4','f 5 6 7 8','f 1 2 6 5','f 2 3 7 6','f 3 4 8 7','f 4 1 5 8',
            'o Tower',
            'v -0.6 0.6 -0.6','v 0.6 0.6 -0.6','v 0.6 0.6 0.6','v -0.6 0.6 0.6',
            'v -0.6 2.6 -0.6','v 0.6 2.6 -0.6','v 0.6 2.6 0.6','v -0.6 2.6 0.6',
            'f 9 10 11 12','f 13 14 15 16','f 9 10 14 13','f 10 11 15 14','f 11 12 16 15','f 12 9 13 16'
          ].join('\\n');
          var grp = ThreeLoaders.parseOBJ(sampleObj);
          window.__viz = ThreeViz.loadModel('#sim-stage', {
            group: grp,
            preset: 'line-art',
            title: 'Khối Đế & Tháp (.OBJ)'
          });`,
        ),
        minDelta: 0.1,
      },
      {
        name: 'WhiteboardViz-v3',
        themeId: 'cream-editorial',
        artStyleId: 'edu-chalkboard',
        html: buildSplitScene(
          'WHITEBOARD V3 · HAND SPEED',
          'Bảng trắng Giảng bài · Mũi tên Bút vẽ 2 Nét',
          `window.__viz = WhiteboardViz.sketchFlow('#sim-stage', {
            title: 'Quy trình Thiết kế Khái niệm',
            steps: [
              { title: 'Đề bài & Địa điểm', body: 'Phân tích nắng gió', color: '#2563EB' },
              { title: 'Tổ hợp Khối', body: 'Tối ưu thông gió tự nhiên', color: '#059669' },
              { title: 'Hồ sơ Mặt cắt', body: 'Triển khai chi tiết thi công', color: '#EA580C' }
            ]
          });`,
        ),
      },
      {
        name: 'CivilViz.roadSection-hatching',
        themeId: 'midnight-tech',
        html: buildSplitScene(
          'CIVILVIZ · 45° HATCHING',
          'Mặt cắt Ngang Kết cấu Áo đường Tiêu chuẩn',
          `window.__viz = CivilViz.roadSection('#sim-stage', {
            title: 'Mặt cắt Ngang Đường Đô thị (Hatch 45°)'
          });`,
        ),
        minDelta: 0.08,
      },
      {
        name: 'InteriorViz.lighting3d-shadows',
        themeId: 'midnight-tech',
        html: buildSplitScene(
          'INTERIORVIZ · PCF SHADOWS',
          'Chiếu sáng Nội thất 3D & Đổ bóng Mềm Thực tế',
          `window.__viz = InteriorViz.lighting3d('#sim-stage', {
            title: 'Phòng Học Studio · 3000K → 6500K'
          });`,
        ),
        minDelta: 0.08,
      },
    ];

    for (const c of cases) {
      const res = await verifyH5InBrowser({
        html: c.html,
        themeId: c.themeId,
        artStyleId: c.artStyleId,
        checkBothAspectRatios: true,
        captureScreenshot169: true,
        forceRun: true,
      });
      expect(res.ok, `${c.name} issues: ${JSON.stringify(res.issues)}`).toBe(true);
      expect(res.motionDeltaPct ?? 0, `${c.name} motionDeltaPct`).toBeGreaterThan(c.minDelta ?? 0.15);

      // Extra regression guard on WhiteboardViz v3: ZERO <path marker-end> anywhere in SVG DOM (pen-drawn barbs only!)
      if (c.name === 'WhiteboardViz-v3') {
        const themedWb = applyThemeToH5Html(c.html, c.themeId, {
          gsapUrl: 'http://h5-verifier.local/vendor/gsap.min.js',
          mathVendorBaseUrl: 'http://h5-verifier.local/vendor',
          artStyleId: c.artStyleId,
        });
        const browser = await chromium.launch({
          headless: true,
          executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
        });
        try {
          const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
          await page.route('**/*', async (route) => {
            const url = route.request().url();
            if (url === 'http://h5-verifier.local/scene.html') {
              return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: themedWb });
            }
            const vm = url.match(/\/vendor\/(.+?)(?:\?.*)?$/);
            if (vm) {
              const fp = path.join(process.cwd(), 'public', 'vendor', vm[1]);
              if (fs.existsSync(fp)) {
                return route.fulfill({ status: 200, contentType: 'application/javascript; charset=utf-8', body: fs.readFileSync(fp) });
              }
            }
            return route.abort();
          });
          await page.goto('http://h5-verifier.local/scene.html', { waitUntil: 'load' });
          await page.evaluate(() => { (window as unknown as { __seek: (p: number) => void }).__seek(0.15); });
          const markerEndCount = await page.evaluate(() => document.querySelectorAll('svg [marker-end]').length);
          expect(markerEndCount).toBe(0);
          await page.close();
        } finally {
          await browser.close();
        }
      }
    }

    // Verify readcheck.mjs READING_TIME_TIGHT guard flags an intentionally overstuffed 320-char slide with 5s beat duration
    const denseHtml = `<!doctype html><html><body style="margin:0;padding:40px;font-family:sans-serif;background:#0f172a;color:#f8fafc">
      <h1>Quá tải văn bản trên một khung hình ngắn</h1>
      <p style="font-size:18px;line-height:1.5;max-width:760px">
        Đoạn văn bản học thuật rất dài này chứa hơn ba trăm ký tự nhằm kiểm chứng thuật toán readcheck được chuyển thể từ lemo-opuscar giúp phát hiện kịp thời những cảnh bài giảng nhồi nhét quá nhiều chữ khiến sinh viên không thể đọc hết trong khoảng thời gian chỉ năm giây của một cảnh video ngắn.
      </p>
      <script>window.__seek = function(){};</script>
    </body></html>`;
    const readRes = await verifyH5InBrowser({
      html: denseHtml,
      themeId: 'midnight-tech',
      beatDurationMs: 5000,
      checkBothAspectRatios: false,
      forceRun: true,
    });
    expect(readRes.readingTimeCheck?.tight).toBe(true);
    expect(readRes.issues.some((i) => i.code === 'READING_TIME_TIGHT')).toBe(true);

    const responsiveHtml = denseHtml.replace('</body>',
      '<style>@media(min-aspect-ratio:1/1){.dense{display:none}}</style></body>').replace('<p style=', '<div class="dense"><p style=').replace('</p>', '</p></div>');
    const responsive = await verifyH5InBrowser({html:responsiveHtml,beatDurationMs:5000,forceRun:true,checkBothAspectRatios:true});
    expect(responsive.issues.filter(i=>i.code==='READING_TIME_TIGHT').map(i=>i.viewport)).toEqual(['9:16']);

    // Verify 5th teaching layout shell `notes-top-sim-bottom` renders cleanly on BOTH 16:9 and 9:16
    const notesTopHtml = `<!doctype html><html><body data-stage-mode="fixed">
      <div class="h5-stage" data-shell="notes-top-sim-bottom">
        <div class="h5-hdr"><span class="h5-badge">SHELL #5</span><h1 class="h5-title">Dải luận điểm ở trên &amp; Mô phỏng rộng bên dưới</h1></div>
        <div class="h5-body">
          <div class="h5-sim-pane"><div id="sim-top-test" style="width:100%;height:100%"></div></div>
          <div class="h5-notes-pane">
            <div style="border-left:3px solid #38bdf8;padding-left:10px"><b>Nhận định 1</b><div style="font-size:13px;opacity:.85">Đổi nhịp nhìn khỏi bố cục 2 cột trái-phải.</div></div>
            <div style="border-left:3px solid #10b981;padding-left:10px"><b>Nhận định 2</b><div style="font-size:13px;opacity:.85">Sân khấu mô phỏng bung rộng toàn ngang ở dưới.</div></div>
          </div>
        </div>
      </div>
      <script>
        var v = SimViz.metroMap('#sim-top-test', {
          title: 'Lộ trình đa tuyến 45°',
          lines: [
            { name: 'Nhánh A', stations: ['Khởi tạo', 'Kiểm định', 'Hoàn tất'] },
            { name: 'Nhánh B', stations: ['Phân tích', 'Kiểm định', 'Lưu trữ'] }
          ]
        });
        window.__seek = function(p){ v.setProgress(p); };
        window.addEventListener('message', function(e){ if(e.data && e.data.type==='seek') window.__seek(e.data.progress); });
        window.__seek(0.85);
      </script>
    </body></html>`;
    const shell5Res = await verifyH5InBrowser({
      html: notesTopHtml,
      themeId: 'midnight-tech',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(shell5Res.ok, `notes-top-sim-bottom issues: ${JSON.stringify(shell5Res.issues)}`).toBe(true);

    // Verify frameless-canvas StageKit + MathViz.plotRiemannSum + custom Ox/Oy coordinate axes pass 100% (0 SVG_DANGLING_ARROW!) on 16:9 & 9:16
    const riemannFramelessHtml = `<!doctype html><html><body data-stage-mode="fixed">
      <div class="h5-stage" data-archetype="frameless-canvas" data-shell="frameless-canvas">
        <div class="h5-hdr"><span class="h5-badge">GIẢI TÍCH</span><h1 class="h5-title">Chia nhỏ diện tích bằng Tổng Riemann</h1></div>
        <div class="h5-body">
          <div class="st-canvas" id="sim"></div>
          <div class="st-caption">Khi số lát cắt n tăng lên, tổng hình chữ nhật hội tụ về diện tích thực dưới đường cong.</div>
        </div>
      </div>
      <script>
        window.__seek = function(p) {
          MathViz.clear('#sim');
          var axes = MathViz.createAxes2D('#sim', { xRange: [0, 4], yRange: [0, 5] });
          var n = Math.max(3, Math.round(3 + p * 12));
          MathViz.plotRiemannSum('#sim', axes, function(x){ return 0.25 * x * x + 0.6; }, 0.4, 3.6, n, { method: 'mid' });
          MathViz.plotFunction('#sim', axes, function(x){ return 0.25 * x * x + 0.6; }, { xMin: 0.2, xMax: 3.8, strokeWidth: 3 });
        };
        window.__seek(0.85);
      </script>
    </body></html>`;
    const riemannRes = await verifyH5InBrowser({
      html: riemannFramelessHtml,
      themeId: 'cream-editorial',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(riemannRes.ok, `Riemann frameless-canvas issues: ${JSON.stringify(riemannRes.issues)}`).toBe(true);
    expect(riemannRes.issues.some((i) => i.code === 'SVG_DANGLING_ARROW')).toBe(false);

    // Verify hand-authored SVG coordinate plane Ox -> / Oy ^ with boxes passes 100% (0 false SVG_DANGLING_ARROW)
    const handAxesHtml = `<!doctype html><html><body data-stage-mode="fixed">
      <div class="h5-stage" data-archetype="triptych-story-strip" data-shell="triptych-story-strip">
        <div class="h5-hdr"><span class="h5-badge">3 CHẶNG BIẾN ĐỔI</span><h1 class="h5-title">Từ Rời rạc đến Giới hạn Tích phân</h1></div>
        <div class="h5-body">
          <div class="st-triptych">
            <div class="st-panel">
              <span class="st-panel-step">01 · RỜI RẠC</span>
              <div class="st-panel-viz">
                <svg viewBox="0 0 220 135">
                  <defs><marker id="ax" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><polygon points="0 0, 7 3.5, 0 7" fill="#475569"/></marker></defs>
                  <line x1="20" y1="112" x2="202" y2="112" stroke="#475569" stroke-width="2" marker-end="url(#ax)"/>
                  <line x1="28" y1="120" x2="28" y2="16" stroke="#475569" stroke-width="2" marker-end="url(#ax)"/>
                  <rect x="48" y="64" width="32" height="48" fill="#38bdf8" opacity="0.45"/>
                  <rect x="86" y="42" width="32" height="70" fill="#38bdf8" opacity="0.65"/>
                  <text x="196" y="128" font-size="14" fill="#1e293b">x</text>
                  <text x="12" y="24" font-size="14" fill="#1e293b">y</text>
                </svg>
              </div>
              <h3 class="st-panel-title">Chia lát Δx</h3>
              <p class="st-panel-sub">Xấp xỉ miền cong bằng các cột chữ nhật rời rạc.</p>
            </div>
            <div class="st-panel">
              <span class="st-panel-step">02 · MỊN HÓA</span>
              <div class="st-panel-viz">
                <svg viewBox="0 0 220 135">
                  <rect x="34" y="34" width="152" height="72" rx="12" fill="#059669" opacity="0.16" stroke="#059669" stroke-width="2"/>
                  <text x="110" y="76" text-anchor="middle" font-size="18" font-weight="700" fill="#065f46">n = 64 lát</text>
                </svg>
              </div>
              <h3 class="st-panel-title">Tăng số dải n</h3>
              <p class="st-panel-sub">Phần sai số bậc thang thu hẹp nhanh về không.</p>
            </div>
            <div class="st-panel">
              <span class="st-panel-step">03 · GIỚI HẠN</span>
              <div class="st-panel-viz">
                <svg viewBox="0 0 220 135">
                  <rect x="34" y="34" width="152" height="72" rx="12" fill="#d97706" opacity="0.16" stroke="#d97706" stroke-width="2"/>
                  <text x="110" y="76" text-anchor="middle" font-size="18" font-weight="700" fill="#92400e">Δx → 0</text>
                </svg>
              </div>
              <h3 class="st-panel-title">Hội tụ chính xác</h3>
              <p class="st-panel-sub">Thu được giá trị tích phân xác định chuẩn xác.</p>
            </div>
          </div>
        </div>
      </div>
      <script>window.__seek = function(){};</script>
    </body></html>`;
    const triptychRes = await verifyH5InBrowser({
      html: handAxesHtml,
      themeId: 'cream-editorial',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(triptychRes.ok, `Triptych + hand axes issues: ${JSON.stringify(triptychRes.issues)}`).toBe(true);
  }, 120_000);

  it('verifies EChartsViz.line({ series }), 5-step WhiteboardViz.sketchFlow, MetaphorViz.entityFlow({ layout: horizontal, nodes: [{ title, tone }] }), and catches empty ECharts series', async () => {
    // 1. Empty ECharts series MUST be flagged as BLANK_CANVAS even when X-axis tick labels render
    const emptyEchartsHtml = `<!doctype html><html lang="vi"><body>
      <div class="h5-stage" style="padding:20px;">
        <div id="sim" style="width:520px;height:260px;"></div>
      </div>
      <script>
        const chart = echarts.init(document.getElementById('sim'));
        chart.setOption({
          animation: false,
          xAxis: { type: 'category', data: ['T1', 'T2', 'T3', 'T4', 'T5', 'T6'] },
          yAxis: { type: 'value' },
          series: [{ name: 'Empty', type: 'line', data: [] }]
        });
        window.__seek = function(){};
      </script>
    </body></html>`;
    const emptyRes = await verifyH5InBrowser({
      html: emptyEchartsHtml,
      themeId: 'cream-editorial',
      checkBothAspectRatios: false,
      aspectRatio: '16:9',
      forceRun: true,
    });
    expect(emptyRes.ok).toBe(false);
    expect(emptyRes.issues.some((i) => i.code === 'BLANK_CANVAS')).toBe(true);

    // 2. EChartsViz.line with `series` + negative values passes 16:9 & 9:16 with non-empty data points
    const lineSeriesHtml = `<!doctype html><html lang="vi"><body data-stage-mode="fixed">
      <div class="h5-stage" data-archetype="hero-stat-spotlight" data-shell="hero-stat-spotlight">
        <div class="h5-hdr"><span class="h5-badge">BỐI CẢNH</span><h1 class="h5-title">Nghịch Lý Tăng Trưởng</h1></div>
        <div class="h5-body">
          <div class="st-hero-grid">
            <div class="st-hero-focus">
              <div class="st-hero-num">+40% / -22%</div>
              <p class="st-hero-thesis">Mở thêm 12 cửa hàng trong 6 tháng.</p>
            </div>
            <div class="st-hero-proof" style="background:#FFFDF9;border:1px solid #CBD5E1;border-radius:12px;padding:10px;">
              <div id="sim" style="width:100%;height:250px;"></div>
            </div>
          </div>
        </div>
      </div>
      <script>
        const viz = EChartsViz.line("#sim", {
          title: "Biến động 6 tháng (%)",
          labels: ["T1", "T2", "T3", "T4", "T5", "T6"],
          series: [
            { name: "Doanh thu (+40%)", data: [0, 8, 16, 25, 33, 40], color: "#0D9488" },
            { name: "Lợi nhuận ròng (-22%)", data: [0, 3, 4, -4, -13, -22], color: "#BE123C" }
          ]
        });
        window.__seek = function(p) { viz.setProgress(p); };
        window.__seek(0.9);
      </script>
    </body></html>`;
    const lineRes = await verifyH5InBrowser({
      html: lineSeriesHtml,
      themeId: 'cream-editorial',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(lineRes.ok, `EChartsViz.line({ series }) issues: ${JSON.stringify(lineRes.issues)}`).toBe(true);

    // 3. WhiteboardViz.sketchFlow with 5 steps (5 Whys) preserves all 5 steps & full badges cleanly
    const fiveWhysHtml = `<!doctype html><html lang="vi"><body data-stage-mode="fixed">
      <div class="h5-stage" data-archetype="journey-timeline" data-shell="journey-timeline">
        <div class="h5-hdr"><span class="h5-badge">5 WHYS</span><h1 class="h5-title">Truy Vết Chuỗi Nguyên Nhân</h1></div>
        <div class="h5-body"><div class="st-timeline" id="sim"></div></div>
      </div>
      <script>
        const viz = WhiteboardViz.sketchFlow("#sim", {
          title: "Chuỗi 5 Whys — Truy ngược từ hệ quả đến nguyên nhân gốc",
          steps: [
            { badge: "HỆ QUẢ", title: "Hủy đơn 18%", sub: "Khách rời bỏ trước khi nhận hàng", color: "#BE123C" },
            { badge: "WHY 1", title: "Chờ > 11 phút", sub: "Thời gian phản hồi vượt ngưỡng", color: "#4F46E5" },
            { badge: "WHY 2", title: "Quá tải cao điểm", sub: "Đơn dồn cục vào khung giờ vàng", color: "#4338CA" },
            { badge: "WHY 3", title: "Xếp ca cố định", sub: "Lịch trực đồng đều thiếu linh hoạt", color: "#0F766E" },
            { badge: "GỐC RỄ", title: "Thiếu dự báo giờ", sub: "Không có dữ liệu lưu lượng theo giờ", color: "#0D9488" }
          ]
        });
        window.__seek = function(p) {
          viz.setProgress(p);
          if (!document.body.textContent.includes("Thiếu dự báo giờ") || !document.body.textContent.includes("HỆ QUẢ")) {
            throw new Error("5th step or full badge missing in WhiteboardViz.sketchFlow");
          }
        };
        window.__seek(0.9);
      </script>
    </body></html>`;
    const whysRes = await verifyH5InBrowser({
      html: fiveWhysHtml,
      themeId: 'cream-editorial',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(whysRes.ok, `WhiteboardViz 5-Whys issues: ${JSON.stringify(whysRes.issues)}`).toBe(true);

    // 4. MetaphorViz.entityFlow with layout:'horizontal' & { title, tone } renders all 4 titles in 16:9 & 9:16
    const entityFlowHorizHtml = `<!doctype html><html lang="vi"><body data-stage-mode="fixed">
      <div class="h5-stage" data-archetype="editorial-takeaway" data-shell="editorial-takeaway">
        <div class="h5-hdr"><span class="h5-badge">TỔNG KẾT</span><h1 class="h5-title">Khung 4 Bước Giải Quyết Thực Tiễn</h1></div>
        <div class="h5-body">
          <div id="sim" style="width:100%;display:flex;justify-content:center;align-items:center;"></div>
        </div>
      </div>
      <script>
        const viz = MetaphorViz.entityFlow("#sim", {
          layout: "horizontal",
          nodes: [
            { id: "n1", title: "1. Bối cảnh", sub: "Số liệu thực", tone: "blue", icon: "compass" },
            { id: "n2", title: "2. Dữ kiện", sub: "Gốc rễ 80/20", tone: "amber", icon: "scale" },
            { id: "n3", title: "3. Đối chiếu", sub: "Khung quy định", tone: "slate", icon: "shield" },
            { id: "n4", title: "4. Thí điểm", sub: "Đo KPI nhỏ", tone: "green", icon: "target" }
          ],
          edges: [
            { from: "n1", to: "n2", label: "Lọc cảm tính", tone: "blue" },
            { from: "n2", to: "n3", label: "So chuẩn", tone: "amber" },
            { from: "n3", to: "n4", label: "Nhân rộng", tone: "green" }
          ]
        });
        window.__seek = function(p) {
          viz.setProgress(p);
          if (!document.body.textContent.includes("1. Bối cảnh") || !document.body.textContent.includes("4. Thí điểm")) {
            throw new Error("Node titles missing in MetaphorViz.entityFlow");
          }
        };
        window.__seek(0.9);
      </script>
    </body></html>`;
    const efRes = await verifyH5InBrowser({
      html: entityFlowHorizHtml,
      themeId: 'cream-editorial',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(efRes.ok, `MetaphorViz.entityFlow horizontal issues: ${JSON.stringify(efRes.issues)}`).toBe(true);

    // 5. Fail-Loud VendorContract catches missing mount selector, broken DiagramKit selector, and >6 sketchFlow truncation
    const brokenContractHtml = `<!doctype html><html lang="vi"><body>
      <div class="h5-stage" style="padding:20px;">
        <svg id="dk" viewBox="0 0 400 160" style="width:100%;height:160px;">
          <g id="real-node"><rect x="20" y="40" width="110" height="50" fill="#FFF" stroke="#0284C7"/><text x="75" y="70" text-anchor="middle">Nút 1</text></g>
        </svg>
      </div>
      <script>
        EChartsViz.bar("#missing-host", { labels: ["A"], data: [10] });
        DiagramKit.connectBoxes("#dk", [{ from: "#real-node", to: "#ghost-node" }]);
        window.__seek = function(){};
      </script>
    </body></html>`;
    const contractRes = await verifyH5InBrowser({
      html: brokenContractHtml,
      themeId: 'cream-editorial',
      checkBothAspectRatios: false,
      aspectRatio: '16:9',
      forceRun: true,
    });
    expect(contractRes.ok).toBe(false);
    expect(contractRes.issues.some((i) => i.code === 'VENDOR_CONTRACT_ERROR')).toBe(true);

    // 6. Clipped canvas inside overflow:hidden parent card is caught as STAGE_CLIP
    const clippedCanvasHtml = `<!doctype html><html lang="vi"><body>
      <div class="h5-stage" style="padding:20px;">
        <div style="width:420px;height:130px;overflow:hidden;border:1px solid #CBD5E1;">
          <canvas id="cv" width="420" height="240" style="width:420px;height:240px;display:block;"></canvas>
        </div>
      </div>
      <script>
        const ctx = document.getElementById('cv').getContext('2d');
        ctx.fillStyle = '#0284C7';
        ctx.fillRect(20, 20, 300, 180);
        window.__seek = function(){};
      </script>
    </body></html>`;
    const clipRes = await verifyH5InBrowser({
      html: clippedCanvasHtml,
      themeId: 'cream-editorial',
      checkBothAspectRatios: false,
      aspectRatio: '16:9',
      forceRun: true,
    });
    expect(clipRes.ok).toBe(false);
    expect(clipRes.issues.some((i) => i.code === 'STAGE_CLIP')).toBe(true);

    // 7. Specialized Chart Engines Regression Lock (EChartsViz.stackedBar 100% sum + legend colors, tuple-zone gauge, FinanceViz.supplyDemand, and empty-chart VendorContract guard)
    const multiChartLockHtml = `<!doctype html><html lang="vi"><body>
      <div class="h5-stage" data-archetype="sim-left-notes-right">
        <div class="h5-hdr"><span class="h5-badge">KIỂM ĐỊNH BIỂU ĐỒ</span><h1 class="h5-title">Cột Chồng 100% &amp; Cung – Cầu</h1></div>
        <div class="h5-body">
          <div class="st-split">
            <div id="stack-ch" style="width:100%;min-height:250px;"></div>
            <div id="sd-ch" style="width:100%;min-height:250px;"></div>
          </div>
        </div>
      </div>
      <script>
        const sb = EChartsViz.stackedBar("#stack-ch", {
          title: "Cơ cấu thu nhập (%)",
          labels: ["2023", "2024", "2025"],
          unit: "%",
          series: [
            { name: "Thu lãi", data: [65, 58, 52], color: "#0284C7" },
            { name: "Thu phí", data: [23, 28, 33], color: "#059669" },
            { name: "Ngoại hối", data: [12, 14, 15], color: "#D97706" }
          ]
        });
        const sd = FinanceViz.supplyDemand("#sd-ch", {
          title: "Đồ thị Cung – Cầu & Giá Trần",
          priceCeiling: { label: "P_max", shortageLabel: "THIẾU HỤT (Qd > Qs)" }
        });
        window.__seek = function(p) {
          sb.setProgress(p);
          sd.setProgress(p);
          const opt = sb.chart.getOption();
          if (opt.yAxis[0].max < 100) throw new Error("Stacked bar yAxis.max clipped below 100%: " + opt.yAxis[0].max);
          if (opt.series[0].color !== "#0284C7" || opt.series[1].color !== "#059669") {
            throw new Error("Legend series color mismatch");
          }
        };
        window.__seek(0.9);
      </script>
    </body></html>`;
    const mcRes = await verifyH5InBrowser({
      html: multiChartLockHtml,
      themeId: 'cream-editorial',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(mcRes.ok, `Multi-chart lock issues: ${JSON.stringify(mcRes.issues)}`).toBe(true);

    const emptyFunnelHtml = `<!doctype html><html lang="vi"><body>
      <div class="h5-stage"><div id="fn" style="width:100%;height:260px;"></div></div>
      <script>
        EChartsViz.funnel("#fn", { stages: [] });
        window.__seek = function(){};
      </script>
    </body></html>`;
    const emptyFnRes = await verifyH5InBrowser({
      html: emptyFunnelHtml,
      themeId: 'cream-editorial',
      checkBothAspectRatios: false,
      aspectRatio: '16:9',
      forceRun: true,
    });
    expect(emptyFnRes.ok).toBe(false);
    expect(emptyFnRes.issues.some((i) => i.code === 'VENDOR_CONTRACT_ERROR')).toBe(true);

    // 8. Mid-parenthesis .slice() truncation (e.g. "Lợi nhuận sau thuế (18,4") is permanently blocked as SVG_TEXT_OVERFLOW
    const truncatedParenHtml = `<!doctype html><html lang="vi"><body>
      <div class="h5-stage" style="padding:20px;">
        <svg viewBox="0 0 500 180" style="width:100%;height:180px;">
          <text x="40" y="90" font-size="13" font-weight="700" fill="#0F172A">Lợi nhuận sau thuế (18,4</text>
        </svg>
      </div>
      <script>window.__seek = function(){};</script>
    </body></html>`;
    const truncRes = await verifyH5InBrowser({
      html: truncatedParenHtml,
      themeId: 'cream-editorial',
      checkBothAspectRatios: false,
      aspectRatio: '16:9',
      forceRun: true,
    });
    expect(truncRes.ok).toBe(false);
    expect(truncRes.issues.some((i) => i.code === 'SVG_TEXT_OVERFLOW')).toBe(true);

    // 9. Sub-10px (e.g. 5px) 2-column SVG header collision is caught by tightened ox > 2.5 SVG_TEXT_COLLISION
    const subtleHeaderClashHtml = `<!doctype html><html lang="vi"><body>
      <div class="h5-stage" style="padding:16px;">
        <svg viewBox="0 0 540 120" style="width:540px;height:120px;">
          <text x="16" y="22" font-size="12" font-weight="800" fill="#0F172A">Tiêu đề biểu đồ nến Nhật khá dài chạm sát vào góc bên phải</text>
          <text x="366" y="22" font-size="12" font-weight="800" fill="#059669">Đóng cửa: 51.0 (+6.3%)</text>
        </svg>
      </div>
      <script>window.__seek = function(){};</script>
    </body></html>`;
    const clashRes = await verifyH5InBrowser({
      html: subtleHeaderClashHtml,
      themeId: 'cream-editorial',
      checkBothAspectRatios: false,
      aspectRatio: '16:9',
      forceRun: true,
    });
    expect(clashRes.ok).toBe(false);
    expect(clashRes.issues.some((i) => i.code === 'SVG_TEXT_COLLISION')).toBe(true);

    // 10. FinanceViz.candlestick without candles array is blocked by VendorContract (prevents leaking demo 92->124 stock prices)
    const missingCandlesHtml = `<!doctype html><html lang="vi"><body>
      <div class="h5-stage"><div id="cd" style="width:100%;height:260px;"></div></div>
      <script>
        FinanceViz.candlestick("#cd", { title: "Biểu đồ Nến Nhật" });
        window.__seek = function(){};
      </script>
    </body></html>`;
    const missingCandlesRes = await verifyH5InBrowser({
      html: missingCandlesHtml,
      themeId: 'cream-editorial',
      checkBothAspectRatios: false,
      aspectRatio: '16:9',
      forceRun: true,
    });
    expect(missingCandlesRes.ok).toBe(false);
    expect(missingCandlesRes.issues.some((i) => i.code === 'VENDOR_CONTRACT_ERROR')).toBe(true);

    // 11. HospitalityViz.revparKpi({ adr, occPct }) computes exact RevPAR (2.816.000 đ) + shields 80-char title + 9:16 6-stage Funnel wraps cleanly
    const revparAndFunnelHtml = `<!doctype html><html lang="vi"><head><style>
      .h5-stage{display:flex;flex-direction:column;gap:10px;padding:16px 20px;height:100vh;box-sizing:border-box;}
      .grid{flex:1;min-height:0;display:grid;grid-template-columns:1fr 1fr;gap:12px;}
      @media (max-aspect-ratio: 1/1) { .grid{grid-template-columns:1fr;grid-template-rows:1fr 1fr;} }
      .box{width:100%;height:100%;min-height:220px;}
    </style></head><body>
      <div class="h5-stage">
        <div class="grid">
          <div id="rv" class="box"></div>
          <div id="fn6" class="box"></div>
        </div>
      </div>
      <script>
        const rv = HospitalityViz.revparKpi("#rv", {
          title: "Quản trị Doanh thu Khách sạn 5 Sao Mùa Cao Điểm Quốc Tế — Chỉ số Công suất, Giá bình quân ADR và RevPAR",
          adr: 3200000,
          occPct: 88
        });
        if (rv.metrics.revpar !== 2816000 || rv.metrics.adr !== 3200000 || rv.metrics.occupancyPct !== 88) {
          throw new Error("RevPAR formula mismatch: " + JSON.stringify(rv.metrics));
        }
        const fn = EChartsViz.funnel("#fn6", {
          title: "Phễu chuyển đổi B2B SaaS 6 tầng",
          stages: [
            { label: "1. Truy cập Landing Page", value: 100000 },
            { label: "2. Đăng ký tài khoản Dùng thử", value: 18500 },
            { label: "3. Kích hoạt Workspace đầu tiên", value: 6200 },
            { label: "4. Mời từ 3 thành viên nhóm trở lên", value: 1950 },
            { label: "5. Nâng cấp gói Pro trả phí tháng", value: 780 },
            { label: "6. Ký hợp đồng Enterprise cả năm", value: 420 }
          ]
        });
        window.__seek = function(p) { rv.setProgress(p); fn.setProgress(p); };
        window.__seek(0.9);
      </script>
    </body></html>`;
    const rfRes = await verifyH5InBrowser({
      html: revparAndFunnelHtml,
      themeId: 'cream-editorial',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(rfRes.ok, `RevPAR & 9:16 Funnel issues: ${JSON.stringify(rfRes.issues)}`).toBe(true);

    // 12. ProjectViz.boqTable normalizes { vatRate: 0.08, items: [{ qty, price }] } AND blocks 0-price BOQ tables
    const boqAliasHtml = `<!doctype html><html lang="vi"><body>
      <div class="h5-stage"><div id="boq" style="width:100%;height:300px;"></div></div>
      <script>
        const b = ProjectViz.boqTable("#boq", {
          title: "Bảng Dự Toán Khối Lượng Hạng Mục Móng Bê Tông Cốt Thép",
          vatRate: 0.08,
          items: [
            { code: "AB.114", name: "Đào đất hố móng", unit: "m³", qty: 185, price: 95 },
            { code: "AF.112", name: "Bê tông đài móng", unit: "m³", qty: 64, price: 1480 }
          ]
        });
        if (!b.totals || b.totals.subtotal <= 0 || b.totals.vatAmount <= 0) {
          throw new Error("BOQ totals remained zero: " + JSON.stringify(b.totals));
        }
        window.__seek = function(p) { b.setProgress(p); };
        window.__seek(0.9);
      </script>
    </body></html>`;
    const boqAliasRes = await verifyH5InBrowser({
      html: boqAliasHtml,
      themeId: 'cream-editorial',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(boqAliasRes.ok, `BOQ alias issues: ${JSON.stringify(boqAliasRes.issues)}`).toBe(true);

    const boqZeroHtml = `<!doctype html><html lang="vi"><body>
      <div class="h5-stage"><div id="boq0" style="width:100%;height:300px;"></div></div>
      <script>
        ProjectViz.boqTable("#boq0", {
          items: [{ code: "AB.114", name: "Đào đất", unit: "m³", qty: 100 }]
        });
        window.__seek = function(){};
      </script>
    </body></html>`;
    const boqZeroRes = await verifyH5InBrowser({
      html: boqZeroHtml,
      themeId: 'cream-editorial',
      checkBothAspectRatios: false,
      aspectRatio: '16:9',
      forceRun: true,
    });
    expect(boqZeroRes.ok).toBe(false);
    expect(boqZeroRes.issues.some((i) => i.code === 'VENDOR_CONTRACT_ERROR')).toBe(true);

    // 13. Sibling / straddling node <rect> vs <rect> collision is permanently blocked as SVG_SHAPE_COLLISION
    const collidingPillsHtml = `<!doctype html><html lang="vi"><body>
      <div class="h5-stage" style="padding:20px;">
        <svg viewBox="0 0 540 160" style="width:540px;height:160px;">
          <g><rect x="60" y="50" width="120" height="36" rx="18" fill="#FFFFFF" stroke="#0284C7" stroke-width="2"/><text x="120" y="72" text-anchor="middle" font-size="12">Nút A</text></g>
          <g><rect x="166" y="50" width="120" height="36" rx="18" fill="#FFFFFF" stroke="#059669" stroke-width="2"/><text x="226" y="72" text-anchor="middle" font-size="12">Nút B đè cạnh</text></g>
        </svg>
      </div>
      <script>window.__seek = function(){};</script>
    </body></html>`;
    const pillClashRes = await verifyH5InBrowser({
      html: collidingPillsHtml,
      themeId: 'cream-editorial',
      checkBothAspectRatios: false,
      aspectRatio: '16:9',
      forceRun: true,
    });
    expect(pillClashRes.ok).toBe(false);
    expect(pillClashRes.issues.some((i) => i.code === 'SVG_SHAPE_COLLISION')).toBe(true);

    // 14. 6-leaf EditorialViz.syntaxTree, 7-region 3-circle EditorialViz.venn, 6-milestone EditorialViz.timeline & custom-coord SimViz.metroMap pass 16:9 & 9:16 with 0 issues
    const diagramSuiteHtml = `<!doctype html><html lang="vi"><head><style>
      .h5-stage{display:flex;flex-direction:column;gap:8px;padding:12px 16px;height:100vh;box-sizing:border-box;}
      .grid{flex:1;min-height:0;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:10px;}
      @media (max-aspect-ratio: 1/1) { .grid{grid-template-columns:1fr;grid-template-rows:repeat(4,1fr);} }
      .box{width:100%;height:100%;min-height:130px;overflow:hidden;}
    </style></head><body>
      <div class="h5-stage">
        <div class="grid">
          <div id="st6" class="box"></div>
          <div id="vn3" class="box"></div>
          <div id="tl6" class="box"></div>
          <div id="mm3" class="box"></div>
        </div>
      </div>
      <script>
        const st = EditorialViz.syntaxTree("#st6", {
          root: {
            label: "S", sub: "Sentence",
            children: [
              { label: "NP", sub: "Chủ ngữ", children: [{ label: "Det", word: "The" }, { label: "Adj", word: "autonomous" }, { label: "N", word: "agents" }] },
              { label: "VP", sub: "Vị ngữ", children: [{ label: "V", word: "solve" }, { label: "NP", word: "complex tasks" }, { label: "PP", word: "in real time" }] }
            ]
          }
        });
        const vn = EditorialViz.venn("#vn3", {
          sets: [
            { label: "Kinh tế Hiệu quả", color: "#1D4ED8", items: ["Tăng trưởng"] },
            { label: "Xã hội Công bằng", color: "#C2410C", items: ["Phúc lợi"] },
            { label: "Môi trường Bền vững", color: "#059669", items: ["Giảm phát thải"] }
          ],
          overlaps: [
            { pair: [0, 1], label: "Công bằng" },
            { pair: [0, 2], label: "Khả thi" },
            { pair: [1, 2], label: "Đáng sống" }
          ],
          overlap: "Phát triển Bền vững Toàn diện"
        });
        const tl = EditorialViz.timeline("#tl6", {
          events: [
            { year: "1784", title: "Hơi nước" },
            { year: "1870", title: "Điện khí" },
            { year: "1969", title: "Bán dẫn" },
            { year: "1995", title: "Internet" },
            { year: "2017", title: "Transformer" },
            { year: "2026", title: "Agentic AI" }
          ]
        });
        if (document.querySelectorAll("#tl6 .ev-tl-item").length !== 6) {
          throw new Error("EditorialViz.timeline dropped 6th milestone!");
        }
        const mm = SimViz.metroMap("#mm3", {
          lines: [
            { name: "Tuyến M1 · Bắc – Nam", color: "#DC2626", stations: [{ label: "Ga Bắc", x: 50, y: 16 }, { label: "Ga Tâm", x: 50, y: 50 }, { label: "Ga Nam", x: 50, y: 84 }] },
            { name: "Tuyến M2 · Đông – Tây", color: "#0284C7", stations: [{ label: "Sân bay", x: 14, y: 50 }, { label: "Ga Tâm", x: 50, y: 50 }, { label: "Công nghệ", x: 86, y: 50 }] },
            { name: "Tuyến M3 · Vành đai", color: "#D97706", stations: [{ label: "Vành Tây", x: 22, y: 80 }, { label: "Ga Tâm", x: 50, y: 50 }, { label: "Vành Đông", x: 84, y: 80 }] }
          ]
        });
        window.__seek = function(p) { st.setProgress(p); vn.setProgress(p); tl.setProgress(p); mm.setProgress(p); };
        window.__seek(0.88);
      </script>
    </body></html>`;
    const dgSuiteRes = await verifyH5InBrowser({
      html: diagramSuiteHtml,
      themeId: 'cream-editorial',
      checkBothAspectRatios: false,
      aspectRatio: '16:9',
      forceRun: true,
    });
    expect(dgSuiteRes.ok, `Diagram suite issues: ${JSON.stringify(dgSuiteRes.issues)}`).toBe(true);

    // 7. Catch diagonal Fishbone rib slicing through the tail end of a sub-cause label (`1.5px` edge sampling!)
    const fishboneRibSliceHtml = `<!DOCTYPE html><html><head><style>.h5-stage{width:100vw;height:100vh;display:flex;align-items:center;justify-content:center}</style></head>
    <body><div class="h5-stage"><svg viewBox="0 0 760 400" style="width:880px;height:460px">
      <defs><marker id="ar" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 1 L10 5 L0 9 z" fill="#475569"/></marker></defs>
      <path d="M 450 64 L 522 195" stroke="#475569" stroke-width="2.5" fill="none" marker-end="url(#ar)"/>
      <text x="430" y="118" text-anchor="middle" font-size="13.5" font-weight="600" fill="#1E293B">Kem thiếc oxy hóa</text>
    </svg></div><script>window.__seek = function(){};</script></body></html>`;
    const fbRes = await verifyH5InBrowser({
      html: fishboneRibSliceHtml,
      themeId: 'cream-editorial',
      checkBothAspectRatios: false,
      aspectRatio: '16:9',
      forceRun: true,
    });
    expect(fbRes.ok).toBe(false);
    expect(fbRes.issues.some((i) => i.code === 'SVG_CONNECTOR_COLLISION')).toBe(true);

    // 8. Verify Batch-20 diagram engine upgrades: tuple-edge AlgoViz.treeGraph, zones-alias SimViz.isoDiorama,
    //    multi-line/tone WhiteboardViz.conceptPin, auto-outer-first MetaphorViz.nestedLayers, and zero-collision CivilViz.hydraulicNet!
    const batch20EnginesHtml = `<!DOCTYPE html><html><head><style>
      .h5-stage{width:100vw;height:100vh;padding:12px 18px;box-sizing:border-box;display:grid;grid-template-columns:1fr 1fr 1fr;grid-template-rows:1fr 1fr;gap:10px}
      .cell{min-width:0;min-height:0;overflow:hidden}
    </style></head><body>
      <div class="h5-stage">
        <div id="bst" class="cell"></div>
        <div id="iso" class="cell"></div>
        <div id="pin" class="cell"></div>
        <div id="onion" class="cell"></div>
        <div id="hydro" class="cell"></div>
        <div id="cpm" class="cell"></div>
      </div>
      <script>
        const bst = AlgoViz.treeGraph("#bst", {
          title: "BST 7 Nút",
          nodes: [
            { id: "50", label: "50 (Gốc)", x: 0.50, y: 0.18 },
            { id: "30", label: "30 (<50)", x: 0.26, y: 0.50 },
            { id: "70", label: "70 (>50)", x: 0.74, y: 0.50 },
            { id: "20", label: "20", x: 0.14, y: 0.82 },
            { id: "40", label: "40", x: 0.38, y: 0.82 },
            { id: "60", label: "60", x: 0.62, y: 0.82 },
            { id: "85", label: "85", x: 0.86, y: 0.82 }
          ],
          edges: [["50","30"],["50","70"],["30","20"],["30","40"],["70","60"],["70","85"]]
        });
        if (document.querySelectorAll("#bst line").length < 6) throw new Error("BST tuple edges failed to render!");
        const iso = SimViz.isoDiorama("#iso", {
          title: "5 Phân khu Nhà máy",
          zones: [
            { id: "z1", label: "1. IoT", sub: "Cảm biến" },
            { id: "z2", label: "2. Edge AI", sub: "Xử lý biên" },
            { id: "z3", label: "3. Robot", sub: "Lắp ráp" },
            { id: "z4", label: "4. Kho AS/RS", sub: "Tự động" },
            { id: "z5", label: "5. Digital Twin", sub: "Điều hành" }
          ],
          links: [{ from: "z1", to: "z2" }, { from: "z2", to: "z3" }, { from: "z3", to: "z4" }, { from: "z4", to: "z5" }]
        });
        if (!document.querySelector("#iso") || !document.querySelector("#iso").textContent.includes("Digital Twin")) {
          throw new Error("SimViz.isoDiorama ignored zones[] alias!");
        }
        const pin = WhiteboardViz.conceptPin("#pin", {
          title: "Sư phạm Số",
          centerLabel: "Giảng viên Đại học\\nKỷ nguyên AI",
          callouts: [
            { label: "1. Thiết kế Học tập Chủ động", tone: "orange" },
            { label: "2. Kiểm chứng Nguồn Học thuật", tone: "blue" },
            { label: "3. Đổi mới Đánh giá Thực chất", tone: "emerald" },
            { label: "4. Dẫn dắt Đạo đức & Phản biện", tone: "violet" }
          ]
        });
        const onion = MetaphorViz.nestedLayers("#onion", {
          title: "Defense in Depth",
          layers: [
            { label: "Vành 1 (Ngoài): WAF", sub: "Chống DDoS", color: "#38BDF8" },
            { label: "Vành 2: Zero-Trust", sub: "Xác thực", color: "#34D399" },
            { label: "Vành 3: mTLS", sub: "Mã hóa dịch vụ", color: "#FBBF24" },
            { label: "Vành 4 (Lõi): AES-256", sub: "Khóa chặt lõi", color: "#F87171" }
          ]
        });
        const firstOnionRectTxt = document.querySelector("#onion svg g text");
        if (!firstOnionRectTxt || !firstOnionRectTxt.textContent.includes("Vành 1")) {
          throw new Error("MetaphorViz.nestedLayers failed to auto-order outer-first!");
        }
        const hydro = CivilViz.hydraulicNet("#hydro", { title: "Mạng cấp nước vòng" });
        const cpm = ProjectViz.cpmGantt("#cpm", { title: "Tiến độ 28 ngày", tasks: [{ id: "A", name: "Khảo sát & Định vị tim trục", dur: 3, deps: [] }, { id: "B", name: "Thi công móng cọc", dur: 7, deps: ["A"] }] });
        if (!document.querySelector("#cpm").textContent.includes("10 ngày")) {
          throw new Error("ProjectViz.cpmGantt failed to default to ngày!");
        }
        window.__seek = function(p) { bst.setProgress(p); iso.setProgress(p); pin.setProgress(p); onion.setProgress(p); hydro.setProgress(p); cpm.setProgress(p); };
        window.__seek(0.88);
      </script>
    </body></html>`;
    const b20Res = await verifyH5InBrowser({
      html: batch20EnginesHtml,
      themeId: 'cream-editorial',
      checkBothAspectRatios: false,
      aspectRatio: '16:9',
      forceRun: true,
    });
    expect(b20Res.ok, `Batch20 engines issues: ${JSON.stringify(b20Res.issues)}`).toBe(true);
  }, 60_000);

  it('verifies Sim3D WebGL (16:9 + 9:16 HUD & 3D pill solver), MathViz 3D polyhedron halo/foot, PID tracking sweep, and catches stacked same-width sibling SVG bars', async () => {
    // 1. 3D WebGL ThreeViz.helixStructure + MotionKit.kineticHeadline with decimal/clock punctuation MUST pass BOTH 16:9 AND 9:16!
    const threeHelixHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      body { margin: 0; background: #0B1120; color: #F8FAFC; font-family: system-ui, sans-serif; }
    </style></head><body data-stage-mode="fixed">
      <div class="h5-stage" data-archetype="frameless-canvas" data-shell="frameless-canvas">
        <div class="h5-hdr">
          <span class="h5-badge">SINH HỌC 3D · 06:30</span>
          <h1 class="h5-title" id="title">Chuỗi Xoắn Kép 3D ADN (Kp = 2,6 · 06:30)</h1>
        </div>
        <div class="h5-body">
          <div class="st-canvas" id="sim"></div>
          <div class="st-caption">Hai mạch khung đường–photphat xoắn đều quanh trục chung.</div>
        </div>
      </div>
      <script>
        const tl = gsap.timeline({ paused: true });
        MotionKit.kineticHeadline(tl, "#title", { mode: "clip-rise" });
        if (document.getElementById("title").textContent.includes("2, 6") || document.getElementById("title").textContent.includes("06: 30")) {
          throw new Error("MotionKit.kineticHeadline broke Vietnamese decimal comma or clock colon!");
        }
        const viz = ThreeViz.helixStructure("#sim", {
          title: "Cấu trúc xoắn kép 3D ADN (5'→3' & 3'→5')",
          strandA: { label: "Mạch 5'→3'", color: "#38BDF8" },
          strandB: { label: "Mạch 3'→5'", color: "#34D399" },
          rungs: [
            { label: "A = T (2 liên kết H)", color: "#F59E0B" },
            { label: "G ≡ X (3 liên kết H)", color: "#F43F5E" },
            { label: "T = A (2 liên kết H)", color: "#A78BFA" }
          ]
        });
        window.__seek = function(p) {
          tl.progress(Math.min(1, p / 0.78));
          viz.setProgress(p);
        };
        window.__seek(0.88);
      </script>
    </body></html>`;
    const helixRes = await verifyH5InBrowser({
      html: threeHelixHtml,
      themeId: 'midnight-tech',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(helixRes.ok, `ThreeViz.helixStructure 16:9+9:16 issues: ${JSON.stringify(helixRes.issues)}`).toBe(true);

    // 2. MathViz.drawPolyhedron (auto footLabel "O" + haloed "SO = 2a"), PhysicsViz.pidStepResponse, SimViz.flowField, & AlgoViz.arraySort
    const simEnginesHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      .h5-stage{width:100vw;height:100vh;padding:14px 20px;box-sizing:border-box;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:12px}
      .cell{min-width:0;min-height:0;overflow:hidden;position:relative}
    </style></head><body>
      <div class="h5-stage">
        <div id="poly" class="cell"></div>
        <div id="pid" class="cell"></div>
        <div id="flow" class="cell"></div>
        <div id="sort" class="cell"></div>
      </div>
      <script>
        const pid = PhysicsViz.pidStepResponse("#pid", { kp: 2.6, ki: 1.1, kd: 0.45 });
        const flow = SimViz.flowField("#flow", { mode: "obstacle", obstacles: [{ x: 0.44, y: 0.52, r: 0.11, label: "Tháp cao tầng trung tâm" }] });
        const sort = AlgoViz.arraySort("#sort", { values: [52, 28, 76, 42, 19] });
        window.__seek = function(p) {
          MathViz.clear("#poly");
          const cam = MathViz.createCamera3D({ cx: 220, cy: 135, scale: 58, yaw: 0.58 + p * 0.45, pitch: 0.38 });
          MathViz.drawPolyhedron("#poly", cam, [[-1,-1,0],[1,-1,0],[1,1,0],[-1,1,0],[0,0,2]], [[0,1,2,3],[0,1,4],[1,2,4],[2,3,4],[3,0,4]], {
            vertexLabels: ["A","B","C","D","S"],
            altitude: { from: [0,0,2], to: [0,0,0], label: "SO = 2a" }
          });
          if (!document.getElementById("poly").textContent.includes("O")) {
            throw new Error("MathViz.drawPolyhedron failed to auto-infer foot label O!");
          }
          pid.setProgress(p);
          flow.setProgress(p);
          sort.setProgress(p);
        };
        window.__seek(0.88);
      </script>
    </body></html>`;
    const simEnginesRes = await verifyH5InBrowser({
      html: simEnginesHtml,
      themeId: 'cream-editorial',
      checkBothAspectRatios: false,
      aspectRatio: '16:9',
      forceRun: true,
    });
    expect(simEnginesRes.ok, `Sim engines issues: ${JSON.stringify(simEnginesRes.issues)}`).toBe(true);

    // 3. Negative anti-recurrence check: two same-width sibling SVG bars stacked at the same X (Sim3D #8 regression) MUST fail with SVG_SHAPE_COLLISION!
    const stackedBarsHtml = `<!DOCTYPE html><html><head><style>.h5-stage{width:100vw;height:100vh;display:flex;align-items:center;justify-content:center}</style></head>
    <body><div class="h5-stage"><svg viewBox="0 0 640 340" style="width:640px;height:340px">
      <g id="b0" transform="translate(300, 0)"><rect x="-32" y="152" width="64" height="116" rx="8" fill="#1E293B" stroke="#475569" stroke-width="2"/></g>
      <g id="b1" transform="translate(300, 0)"><rect x="-32" y="204" width="64" height="64" rx="8" fill="#1E293B" stroke="#475569" stroke-width="2"/></g>
    </svg></div><script>window.__seek = function(){};</script></body></html>`;
    const stackedRes = await verifyH5InBrowser({
      html: stackedBarsHtml,
      themeId: 'midnight-tech',
      checkBothAspectRatios: false,
      aspectRatio: '16:9',
      forceRun: true,
    });
    expect(stackedRes.ok).toBe(false);
    expect(stackedRes.issues.some((i) => i.code === 'SVG_SHAPE_COLLISION')).toBe(true);
  }, 60_000);

  it('verifies Batch 2 Sim3D engines (DesignViz.bezierLab [0..1] coords, ThreeViz.cylinderCutaway, PhysicsViz.beamStress deflection & bodePlot sweep, SimViz.agentSim, 9:16 T-Account 2-col preservation, and 4-side SVG viewBox text clip guard)', async () => {
    // 1. DesignViz.bezierLab with normalized [0..1] 3-point Quadratic coords MUST render a true Q-curve with 0 issues in 16:9 AND 9:16!
    const bezierHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      body { margin: 0; background: #0B1120; color: #F8FAFC; font-family: system-ui, sans-serif; }
    </style></head><body data-stage-mode="fixed">
      <div class="h5-stage" data-archetype="frameless-canvas" data-shell="frameless-canvas">
        <div class="h5-hdr"><span class="h5-badge">ĐỒ HỌA VECTOR</span><h1 class="h5-title">Phòng Thí Nghiệm Đường Cong Bézier</h1></div>
        <div class="h5-body"><div class="st-canvas" id="sim"></div></div>
      </div>
      <script>
        const viz = DesignViz.bezierLab("#sim", {
          title: "Nội suy De Casteljau theo tham số t ∈ [0, 1]",
          p0: [0.12, 0.78],
          p1: [0.42, 0.16],
          p2: [0.88, 0.72]
        });
        const pathEl = document.querySelector("#sim svg path");
        if (!pathEl || !/\\bQ\\s/.test(pathEl.getAttribute("d") || "")) {
          throw new Error("DesignViz.bezierLab failed to render quadratic Q curve from 3 normalized points!");
        }
        window.__seek = function(p) { viz.setProgress(p); };
        window.__seek(0.88);
      </script></body></html>`;
    const bezierRes = await verifyH5InBrowser({
      html: bezierHtml,
      themeId: 'midnight-tech',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(bezierRes.skipped).not.toBe(true);
    expect(bezierRes.ok, `DesignViz.bezierLab issues: ${JSON.stringify(bezierRes.issues)}`).toBe(true);

    // 2a. ThreeViz.cylinderCutaway (ACES Filmic CAD shading + 35-char full Vietnamese callouts + 9:16 portrait zoom) MUST pass 16:9 AND 9:16!
    const cable3dHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      body { margin: 0; background: #0B1120; color: #F8FAFC; font-family: system-ui, sans-serif; }
    </style></head><body data-stage-mode="fixed">
      <div class="h5-stage" data-archetype="frameless-canvas" data-shell="frameless-canvas">
        <div class="h5-hdr"><span class="h5-badge">VIỄN THÔNG QUANG 3D</span><h1 class="h5-title">Giải Phẫu 3D Cáp Quang Biển Xuyên Đại Dương</h1></div>
        <div class="h5-body"><div class="st-canvas" id="sim"></div></div>
      </div>
      <script>
        const cab = ThreeViz.cylinderCutaway("#sim", {
          title: "Mặt cắt 4 lớp đồng tâm cáp quang biển",
          orientation: "horizontal",
          layers: [
            { title: "Lõi sợi thủy tinh thạch anh SiO₂", sub: "Truyền xung laser", color: "#38BDF8" },
            { title: "Ống đồng dẫn điện cao áp 10kV", sub: "Cấp nguồn bộ lặp", color: "#F59E0B" },
            { title: "Giáp sợi thép chịu lực kéo cao", sub: "Bảo vệ áp suất đáy biển", color: "#94A3B8" },
            { title: "Vỏ bọc Polyethylene cách điện", sub: "Chống ăn mòn nước mặn", color: "#1E293B" }
          ]
        });
        window.__seek = function(p) { cab.setProgress(p); };
        window.__seek(0.88);
      </script></body></html>`;
    const cable3dRes = await verifyH5InBrowser({
      html: cable3dHtml,
      themeId: 'midnight-tech',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(cable3dRes.ok, `ThreeViz.cylinderCutaway 16:9+9:16 issues: ${JSON.stringify(cable3dRes.issues)}`).toBe(true);

    // 2b. SimViz.agentSim (dynamic portrait rowPitchY & word-boundary clipText) MUST pass 16:9 AND 9:16 without overlapping upper trend box!
    const agentSimHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      body { margin: 0; background: #0B1120; color: #F8FAFC; font-family: system-ui, sans-serif; }
    </style></head><body data-stage-mode="fixed">
      <div class="h5-stage" data-archetype="frameless-canvas" data-shell="frameless-canvas">
        <div class="h5-hdr"><span class="h5-badge">MÔ HÌNH ĐA TÁC TỬ</span><h1 class="h5-title">Dịch Chuyển Hành Vi Thanh Toán Số</h1></div>
        <div class="h5-body"><div class="st-canvas" id="sim"></div></div>
      </div>
      <script>
        const ag = SimViz.agentSim("#sim", {
          title: "100 tác tử người tiêu dùng chuyển dịch kênh thanh toán",
          groups: [
            { label: "Tiền mặt truyền thống", startPct: 72, endPct: 22, color: "#94A3B8" },
            { label: "Ví số & QR không tiền mặt", startPct: 28, endPct: 78, color: "#38BDF8" }
          ]
        });
        window.__seek = function(p) { ag.setProgress(p); };
        window.__seek(0.88);
      </script></body></html>`;
    const agentSimRes = await verifyH5InBrowser({
      html: agentSimHtml,
      themeId: 'midnight-tech',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(agentSimRes.ok, `SimViz.agentSim 16:9+9:16 issues: ${JSON.stringify(agentSimRes.issues)}`).toBe(true);

    // 2c. PhysicsViz.beamStress (scaled elastic deflection shape) + PhysicsViz.bodePlot (dual-plot sweep cursor)
    const multiSimHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      .h5-stage{width:100vw;height:100vh;padding:16px 22px;box-sizing:border-box;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr;gap:16px}
      .cell{min-width:0;min-height:0;overflow:hidden;position:relative}
    </style></head><body>
      <div class="h5-stage">
        <div id="beam" class="cell"></div>
        <div id="bode" class="cell"></div>
      </div>
      <script>
        const beam = PhysicsViz.beamStress("#beam", { title: "Dầm đơn giản chịu tải", span: "L", loadKn: 24 });
        const bode = PhysicsViz.bodePlot("#bode", { title: "Đáp ứng tần số Bode", wn: 10, zeta: 0.35 });
        window.__seek = function(p) { beam.setProgress(p); bode.setProgress(p); };
        window.__seek(0.88);
        if (!document.getElementById("beam").textContent.includes("Võng minh họa")) {
          throw new Error("PhysicsViz.beamStress missing scaled deflection label!");
        }
      </script></body></html>`;
    const multiSimRes = await verifyH5InBrowser({
      html: multiSimHtml,
      themeId: 'midnight-tech',
      checkBothAspectRatios: false,
      aspectRatio: '16:9',
      forceRun: true,
    });
    expect(multiSimRes.ok, `Batch 2 PhysicsViz engines issues: ${JSON.stringify(multiSimRes.issues)}`).toBe(true);

    // 3. T-Account Ledger Scene DSL MUST preserve its 2-column "T" grid on 9:16 portrait AND pass 0 issues in 16:9 & 9:16!
    const tLedgerHtml = compileSceneDslToH5(
      {
        template: 't-account-ledger',
        kicker: 'KẾ TOÁN TÀI CHÍNH',
        title: 'Định Khoản Sổ Cái Tài Khoản Chữ T',
        accounts: [
          {
            name: 'TK 112 — Tiền gửi NH',
            debitHeader: 'Nợ',
            creditHeader: 'Có',
            debits: [{ label: 'NV1: Vay dài hạn', amount: '500 triệu' }],
            credits: [{ label: 'NV2: Mua thiết bị', amount: '180 triệu' }],
            totalDebit: '500 triệu',
            totalCredit: '180 triệu',
          },
        ],
        equation: {
          leftLabel: 'Tổng phát sinh Nợ',
          leftValue: '680 triệu',
          rightLabel: 'Tổng phát sinh Có',
          rightValue: '680 triệu',
          statusText: 'CÂN ĐỐI TUYỆT ĐỐI',
        },
      },
      { themeId: 'cream-editorial', domain: 'Kế toán Kiểm toán' },
    );
    const tLedgerRes = await verifyH5InBrowser({
      html: tLedgerHtml,
      themeId: 'cream-editorial',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(tLedgerRes.ok, `T-Account Ledger 16:9+9:16 issues: ${JSON.stringify(tLedgerRes.issues)}`).toBe(true);

    // 4. Negative anti-recurrence check: SVG <text> clipped off the TOP edge (y = -4) of viewBox MUST fail with SVG_TEXT_OVERFLOW!
    const topClippedSvgHtml = `<!DOCTYPE html><html><head><style>.h5-stage{width:100vw;height:100vh;display:flex;align-items:center;justify-content:center}</style></head>
    <body><div class="h5-stage"><svg viewBox="0 0 440 280" style="width:640px;height:340px">
      <text x="220" y="2" text-anchor="middle" fill="#F8FAFC" font-size="18" font-weight="800">Nhãn bị cắt sát mép trên viewBox</text>
    </svg></div><script>window.__seek = function(){};</script></body></html>`;
    const topClipRes = await verifyH5InBrowser({
      html: topClippedSvgHtml,
      themeId: 'midnight-tech',
      checkBothAspectRatios: false,
      aspectRatio: '16:9',
      forceRun: true,
    });
    expect(topClipRes.ok).toBe(false);
    expect(topClipRes.issues.some((i) => i.code === 'SVG_TEXT_OVERFLOW')).toBe(true);
  }, 60_000);

  it('verifies all 6 PhysicsViz electronics & vector mechanics engines (circuit V/R/L/C, non-inverting opAmp, PWM duty:75 oscilloscope, polar & inclined-plane vectorDiagram, mosfetSwitch, alternating hBridge, buckConverter) on light & dark themes and catches dangling math operators', async () => {
    // 1. Light-theme (cream-editorial) 16:9 + 9:16 check on Non-Inverting Op-Amp & Inclined-Plane VectorDiagram (verifies WCAG light-theme text contrast + polar coords + mass block repulsion!)
    const opAmpLightHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      body { margin: 0; font-family: system-ui, sans-serif; }
    </style></head><body data-stage-mode="fixed">
      <div class="h5-stage" data-archetype="frameless-canvas" data-shell="frameless-canvas">
        <div class="h5-hdr"><span class="h5-badge">ĐIỆN TỬ TƯƠNG TỰ</span><h1 class="h5-title">Mạch Khuếch Đại Op-Amp Không Đảo (Av = 4)</h1></div>
        <div class="h5-body"><div class="st-canvas" id="sim"></div></div>
      </div>
      <script>
        const op = PhysicsViz.opAmp("#sim", {
          title: "Cấu hình Không Đảo (Non-Inverting)",
          config: "non-inverting",
          vin: "V_in = +1,0V",
          rIn: "R₁ = 10kΩ",
          rF: "R_f = 30kΩ",
          vout: "V_out = +4,0V",
          gainLabel: "Av = 1 + Rf / R₁ = 4"
        });
        window.__seek = function(p) { op.setProgress(p); };
        window.__seek(0.88);
      </script></body></html>`;
    const opRes = await verifyH5InBrowser({
      html: opAmpLightHtml,
      themeId: 'cream-editorial',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(opRes.ok, `Non-inverting Op-Amp light theme 16:9+9:16 issues: ${JSON.stringify(opRes.issues)}`).toBe(true);

    const inclineLightHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      body { margin: 0; font-family: system-ui, sans-serif; }
    </style></head><body data-stage-mode="fixed">
      <div class="h5-stage" data-archetype="frameless-canvas" data-shell="frameless-canvas">
        <div class="h5-hdr"><span class="h5-badge">CƠ HỌC VÉC-TƠ</span><h1 class="h5-title">Phân Tích Lực Vật Trượt Mặt Phẳng Nghiêng α = 30°</h1></div>
        <div class="h5-body"><div class="st-canvas" id="sim"></div></div>
      </div>
      <script>
        const vec = PhysicsViz.vectorDiagram("#sim", {
          title: "Giải phóng liên kết mặt phẳng nghiêng α = 30°",
          inclineDeg: 30,
          vectors: [
            { label: "P = 40 N", angleDeg: -90, mag: 40, color: "#F43F5E" },
            { label: "N = 34,6 N", angleDeg: 60, mag: 34.6, color: "#38BDF8" },
            { label: "F_ms = 8 N", angleDeg: 150, mag: 8, color: "#34D399" }
          ]
        });
        const lines = document.querySelectorAll("#sim line");
        for (const ln of lines) {
          if (ln.getAttribute("x2") === "NaN" || ln.getAttribute("y2") === "NaN") {
            throw new Error("PhysicsViz.vectorDiagram produced NaN coordinates for polar vectors!");
          }
        }
        window.__seek = function(p) { vec.setProgress(p); };
        window.__seek(0.88);
      </script></body></html>`;
    const incRes = await verifyH5InBrowser({
      html: inclineLightHtml,
      themeId: 'cream-editorial',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(incRes.ok, `Inclined-plane vectorDiagram 16:9+9:16 issues: ${JSON.stringify(incRes.issues)}`).toBe(true);

    // 2. Circuit ("V"/"R"/"L"/"C" symbols + full denominator formula), PWM duty:75 Oscilloscope, & Buck Converter (no particle collision on Q1!)
    const rowA = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      .h5-stage{width:100vw;height:100vh;padding:14px 18px;box-sizing:border-box;display:grid;grid-template-columns:1fr 1fr 1fr;grid-template-rows:1fr;gap:12px}
      .cell{min-width:0;min-height:0;overflow:hidden;position:relative}
    </style></head><body>
      <div class="h5-stage">
        <div id="cir" class="cell"></div>
        <div id="osc" class="cell"></div>
        <div id="buck" class="cell"></div>
      </div>
      <script>
        const cir = PhysicsViz.circuit("#cir", {
          title: "Mạch RLC Cộng Hưởng",
          currentLabel: "I = E / (R₁ + R₂) = 2A",
          components: [{ type: "V", label: "E = 24V" }, { type: "R", label: "R = 12Ω" }, { type: "L", label: "L = 0,16H" }, { type: "C", label: "C = 63,6μF" }]
        });
        const osc = PhysicsViz.oscilloscope("#osc", {
          title: "Xung PWM 20 kHz",
          channels: [
            { label: "CH1 D=75%", type: "pwm", freq: 3, duty: 75, color: "#38BDF8" },
            { label: "CH2 Chỉnh lưu", type: "rectified", freq: 2, color: "#34D399" }
          ]
        });
        const buck = PhysicsViz.buckConverter("#buck", { title: "Buck 24V → 5V", vin: 24, vout: 5, dutyPct: 21 });
        window.__seek = function(p) { cir.setProgress(p); osc.setProgress(p); buck.setProgress(p); };
        window.__seek(0.88);
      </script></body></html>`;
    const rowARes = await verifyH5InBrowser({
      html: rowA,
      themeId: 'midnight-tech',
      checkBothAspectRatios: false,
      aspectRatio: '16:9',
      forceRun: true,
    });
    expect(rowARes.ok, `Circuit + Oscilloscope + Buck issues: ${JSON.stringify(rowARes.issues)}`).toBe(true);

    // 3. MOSFET Switch + Alternating H-Bridge (Dead-Time reversal)
    const rowB = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      .h5-stage{width:100vw;height:100vh;padding:14px 20px;box-sizing:border-box;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr;gap:16px}
      .cell{min-width:0;min-height:0;overflow:hidden;position:relative}
    </style></head><body>
      <div class="h5-stage">
        <div id="mos" class="cell"></div>
        <div id="hb" class="cell"></div>
      </div>
      <script>
        const mos = PhysicsViz.mosfetSwitch("#mos", { title: "Khóa N-MOSFET +24V", vcc: 24, rGate: 100 });
        const hb = PhysicsViz.hBridge("#hb", { title: "Đảo chiều Cầu H & Dead-Time", mode: "alternating", vcc: 12 });
        window.__seek = function(p) { mos.setProgress(p); hb.setProgress(p); };
        window.__seek(0.88);
      </script></body></html>`;
    const rowBRes = await verifyH5InBrowser({
      html: rowB,
      themeId: 'midnight-tech',
      checkBothAspectRatios: false,
      aspectRatio: '16:9',
      forceRun: true,
    });
    expect(rowBRes.ok, `MOSFET + H-Bridge issues: ${JSON.stringify(rowBRes.issues)}`).toBe(true);

    // 4. Negative anti-recurrence check: dangling math operator ("I = E /" or "cosφ = cos") MUST fail with SVG_TEXT_OVERFLOW!
    const danglingMathHtml = `<!DOCTYPE html><html><head><style>.h5-stage{width:100vw;height:100vh;display:flex;align-items:center;justify-content:center}</style></head>
    <body><div class="h5-stage"><svg viewBox="0 0 440 220" style="width:600px;height:300px">
      <text x="220" y="110" text-anchor="middle" fill="#F8FAFC" font-size="16" font-weight="800">I = E /</text>
    </svg></div><script>window.__seek = function(){};</script></body></html>`;
    const danglingRes = await verifyH5InBrowser({
      html: danglingMathHtml,
      themeId: 'midnight-tech',
      checkBothAspectRatios: false,
      aspectRatio: '16:9',
      forceRun: true,
    });
    expect(danglingRes.ok).toBe(false);
    expect(danglingRes.issues.some((i) => i.code === 'SVG_TEXT_OVERFLOW')).toBe(true);
  }, 60_000);

  it('verifies Stage 2 InteriorViz, CivilViz & ThreeViz.loadModel (.OBJ) engines pass 0-defect pixel verification across 16:9 & 9:16', async () => {
    // 1. InteriorViz.floorPlan (kitchen-triangle + living-room with tight custom clearances solved by 77-slot AABB solver)
    const fpHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      .h5-stage{width:100vw;height:100vh;padding:14px 18px;box-sizing:border-box;display:grid;grid-template-columns:1fr 1fr;gap:14px}
      .cell{min-width:0;min-height:0;overflow:hidden;position:relative}
    </style></head><body data-stage-mode="fixed">
      <div class="h5-stage" data-shell="frameless-canvas">
        <div id="kit" class="cell"></div>
        <div id="liv" class="cell"></div>
      </div>
      <script>
        const kit = InteriorViz.floorPlan("#kit", { preset: "kitchen-triangle", title: "Tam giác công năng Bếp (mm)" });
        const liv = InteriorViz.floorPlan("#liv", {
          preset: "living-room",
          title: "Phòng khách 1:50 · Chống đè AABB",
          clearances: [
            { x1: 2400, y1: 1320, x2: 2400, y2: 1750, mm: 430, minMm: 400, maxMm: 480, label: "430 mm (Tầm với)" },
            { x1: 3000, y1: 2050, x2: 3760, y2: 2050, mm: 760, minMm: 750, maxMm: 2000, label: "Khoảng lùi ghế ≥ 750 mm" },
            { x1: 0, y1: 2050, x2: 1800, y2: 2050, mm: 950, minMm: 900, maxMm: 2500, label: "Lối đi chính ≥ 900 mm" }
          ]
        });
        window.__seek = function(p) { kit.setProgress(p); liv.setProgress(p); };
        window.__seek(0.88);
      </script></body></html>`;
    const fpRes = await verifyH5InBrowser({
      html: fpHtml,
      themeId: 'cream-editorial',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(fpRes.ok, `floorPlan issues: ${JSON.stringify(fpRes.issues)}`).toBe(true);

    // 2. InteriorViz.lotSetback (80% narrow yard auto-rotation + split street centerline) + InteriorViz.sectionCut (3-story bioclimatic)
    const lotSecHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      .h5-stage{width:100vw;height:100vh;padding:14px 18px;box-sizing:border-box;display:grid;grid-template-columns:1fr 1fr;gap:14px}
      .cell{min-width:0;min-height:0;overflow:hidden;position:relative}
    </style></head><body data-stage-mode="fixed">
      <div class="h5-stage" data-shell="frameless-canvas">
        <div id="lot" class="cell"></div>
        <div id="sec" class="cell"></div>
      </div>
      <script>
        const lot = InteriorViz.lotSetback("#lot", { title: "Lô đất 5m × 15m (75 m²)", lotW: 5, lotL: 15, areaTotal: 75, maxDensityPct: 80 });
        const sec = InteriorViz.sectionCut("#sec", {
          title: "Mặt cắt Nhà ống 3 Tầng · Nắng 68°",
          sunAngleDeg: 68,
          floors: [{ label: "Tầng 1 · Khách", height: 3.6 }, { label: "Tầng 2 · Phòng ngủ", height: 3.4 }, { label: "Tầng 3 · Phòng học", height: 3.4 }]
        });
        window.__seek = function(p) { lot.setProgress(p); sec.setProgress(p); };
        window.__seek(0.88);
      </script></body></html>`;
    const lotSecRes = await verifyH5InBrowser({
      html: lotSecHtml,
      themeId: 'midnight-tech',
      artStyleId: 'edu-blueprint',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(lotSecRes.ok, `lotSetback + sectionCut issues: ${JSON.stringify(lotSecRes.issues)}`).toBe(true);

    // 3. InteriorViz.glazingOptics + InteriorViz.materialBoard (auto-LRV + ratio badges) + CivilViz.roadSection (6-layer expressway)
    const matRoadHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      .h5-stage{width:100vw;height:100vh;padding:14px 18px;box-sizing:border-box;display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px}
      .cell{min-width:0;min-height:0;overflow:hidden;position:relative}
    </style></head><body>
      <div class="h5-stage">
        <div id="glz" class="cell"></div>
        <div id="mat" class="cell"></div>
        <div id="rd" class="cell"></div>
      </div>
      <script>
        const glz = InteriorViz.glazingOptics("#glz", { title: "Kính hộp Low-E Argon", visiblePct: 75, uvBlockPct: 99, irReflectPct: 85 });
        const mat = InteriorViz.materialBoard("#mat", {
          title: "Moodboard Japandi · LRV",
          materials: [
            { name: "Gỗ Sồi Mờ", hex: "#C69C6D", ratio: "45%" },
            { name: "Đá Terrazzo", hex: "#E8E2D5", ratio: "35%" },
            { name: "Đồng Xước Brass", hex: "#B8860B", ratio: "20%" }
          ]
        });
        const rd = CivilViz.roadSection("#rd", {
          title: "Áo đường Cao tốc 6 Lớp",
          lanes: 4,
          superelevationPct: 6.0,
          layers: [
            { name: "BTN Polymer", thickness: 4 },
            { name: "BTN hạt mịn C12.5", thickness: 5 },
            { name: "BTN hạt thô C19", thickness: 7 },
            { name: "CPĐD gia cố XM", thickness: 16 },
            { name: "CPĐD loại I", thickness: 22 },
            { name: "Nền đất đắp K98", thickness: 30 }
          ]
        });
        window.__seek = function(p) { glz.setProgress(p); mat.setProgress(p); rd.setProgress(p); };
        window.__seek(0.88);
      </script></body></html>`;
    const matRoadRes = await verifyH5InBrowser({
      html: matRoadHtml,
      themeId: 'cream-editorial',
      checkBothAspectRatios: false,
      aspectRatio: '16:9',
      forceRun: true,
    });
    expect(matRoadRes.ok, `glazing + materialBoard + roadSection issues: ${JSON.stringify(matRoadRes.issues)}`).toBe(true);

    // 4. ThreeViz.loadModel built-in multi-group Wavefront .OBJ portal-truss exploded 3D across BOTH 16:9 and 9:16
    const cadObjHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      .h5-stage{width:100vw;height:100vh;padding:16px 20px;box-sizing:border-box;display:flex}
      #cad{flex:1;min-width:0;min-height:0;border-radius:14px;overflow:hidden;position:relative}
    </style></head><body data-stage-mode="fixed">
      <div class="h5-stage" data-shell="frameless-canvas"><div id="cad"></div></div>
      <script>
        const cad = ThreeViz.loadModel("#cad", {
          title: "Khung Thép Nhà Công Nghiệp (.OBJ)",
          cadModel: "portal-truss",
          preset: "exploded",
          callouts: [
            { index: "01", title: "Hệ Móng Đế", spec: "BTCT chịu tải" },
            { index: "02", title: "Cột Thép Biên", spec: "Vượt nhịp" },
            { index: "03", title: "Giàn Mái Dốc", spec: "Wavefront .OBJ" }
          ]
        });
        window.__seek = function(p) { cad.setProgress(p); };
        window.__seek(0.85);
      </script></body></html>`;
    const cadRes = await verifyH5InBrowser({
      html: cadObjHtml,
      themeId: 'midnight-tech',
      checkBothAspectRatios: true,
      captureScreenshot169: true,
      forceRun: true,
    });
    expect(cadRes.ok, `ThreeViz.loadModel .OBJ issues: ${JSON.stringify(cadRes.issues)}`).toBe(true);
    expect(cadRes.motionDeltaPct ?? 0).toBeGreaterThan(0.12);
  }, 60_000);

  it('verifies Stage 3 DesignViz & SketchViz engines pass 0-defect pixel verification across light/dark themes in 16:9 & 9:16', async () => {
    // 1. DesignViz.wcagContrast (with intentional FAIL < 3.0:1 specimen) + DesignViz.palette603010 (object {hex,label,pct} schema on dark FinTech UI)
    const wcagPaletteHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      .h5-stage{width:100vw;height:100vh;padding:14px 18px;box-sizing:border-box;display:grid;grid-template-columns:1fr 1fr;gap:14px}
      .cell{min-width:0;min-height:0;overflow:hidden;position:relative}
    </style></head><body data-stage-mode="fixed">
      <div class="h5-stage" data-shell="frameless-canvas">
        <div id="wcag" class="cell"></div>
        <div id="pal" class="cell"></div>
      </div>
      <script>
        const w = DesignViz.wcagContrast("#wcag", {
          title: "Kiểm định Tương phản WCAG 2.1",
          pairs: [
            { fg: "#F8FAFC", bg: "#0F172A", label: "Chuẩn AAA", sample: "Aa" },
            { fg: "#38BDF8", bg: "#0F172A", label: "Nhãn Cyan AA", sample: "Aa" },
            { fg: "#475569", bg: "#0F172A", label: "Lỗi FAIL chìm nền", sample: "FAIL" }
          ]
        });
        const p = DesignViz.palette603010("#pal", {
          title: "FinTech Dark UI 60–30–10",
          dominant: { hex: "#0B1120", label: "60% Nền Navy sâu", pct: 60 },
          secondary: { hex: "#1E293B", label: "30% Thẻ Slate", pct: 30 },
          accent: { hex: "#34D399", label: "10% Tín hiệu CTA", pct: 10 }
        });
        window.__seek = function(prog) { w.setProgress(prog); p.setProgress(prog); };
        window.__seek(0.88);
      </script></body></html>`;
    const wpRes = await verifyH5InBrowser({
      html: wcagPaletteHtml,
      themeId: 'midnight-tech',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(wpRes.ok, `wcagContrast + palette603010 issues: ${JSON.stringify(wpRes.issues)}`).toBe(true);

    // 2. DesignViz.colorWheel (tetradic 4-card stack + RGB/CMYK) + DesignViz.typeGrid (Swiss 12-col + Modular Scale)
    const wheelGridHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      .h5-stage{width:100vw;height:100vh;padding:14px 18px;box-sizing:border-box;display:grid;grid-template-columns:1fr 1fr;gap:14px}
      .cell{min-width:0;min-height:0;overflow:hidden;position:relative}
    </style></head><body data-stage-mode="fixed">
      <div class="h5-stage" data-shell="frameless-canvas">
        <div id="wh" class="cell"></div>
        <div id="tg" class="cell"></div>
      </div>
      <script>
        const wh = DesignViz.colorWheel("#wh", { title: "Hòa sắc Bộ Bốn Tetradic", baseColor: "#2563EB", harmony: "tetradic", showCmyk: true });
        const tg = DesignViz.typeGrid("#tg", { title: "Lưới Swiss 12 Cột · Scale 1.250", columns: 12, basePx: 16, ratio: 1.25, specimen: "Aa" });
        window.__seek = function(prog) { wh.setProgress(prog); tg.setProgress(prog); };
        window.__seek(0.88);
      </script></body></html>`;
    const wgRes = await verifyH5InBrowser({
      html: wheelGridHtml,
      themeId: 'cream-editorial',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(wgRes.ok, `colorWheel + typeGrid issues: ${JSON.stringify(wgRes.issues)}`).toBe(true);

    // 3. SketchViz on Dark Theme (DARK_INK_REMAP + pill-backed labels + progressive pencil reveal): Golden Ratio + 1-Point Perspective + Modulor Human Scale
    const sketchDarkHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      .h5-stage{width:100vw;height:100vh;padding:14px 18px;box-sizing:border-box;display:grid;grid-template-columns:1fr 1fr;gap:14px}
      .cell{min-width:0;min-height:0;overflow:hidden;position:relative}
    </style></head><body data-stage-mode="fixed">
      <div class="h5-stage" data-shell="frameless-canvas">
        <div id="phi" class="cell"></div>
        <div id="mod" class="cell"></div>
      </div>
      <script>
        const phi = SketchViz.drawGoldenRatio("#phi", { title: "Lưới Fibonacci & Xoắn Ốc Vàng φ = 1,618" });
        const mod = SketchViz.drawHumanScale("#mod", { title: "Thước Tỷ Lệ Người Modulor (2,16m)", mode: "modulor" });
        window.__seek = function(prog) { phi.setProgress(prog); mod.setProgress(prog); };
        window.__seek(0.88);
      </script></body></html>`;
    const skRes = await verifyH5InBrowser({
      html: sketchDarkHtml,
      themeId: 'midnight-tech',
      checkBothAspectRatios: true,
      captureScreenshot169: true,
      forceRun: true,
    });
    expect(skRes.ok, `SketchViz dark-theme issues: ${JSON.stringify(skRes.issues)}`).toBe(true);
    expect(skRes.motionDeltaPct ?? 0).toBeGreaterThan(0.1);

    // 4. SketchViz 1-Point & 2-Point Perspective Construction on Warm Paper across 16:9 & 9:16
    const perspHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      .h5-stage{width:100vw;height:100vh;padding:14px 18px;box-sizing:border-box;display:grid;grid-template-columns:1fr 1fr;gap:14px}
      .cell{min-width:0;min-height:0;overflow:hidden;position:relative}
    </style></head><body data-stage-mode="fixed">
      <div class="h5-stage" data-shell="frameless-canvas">
        <div id="p2" class="cell"></div>
        <div id="p1" class="cell"></div>
      </div>
      <script>
        const p2 = SketchViz.drawPerspectiveBox("#p2", { title: "Phối cảnh 2 Điểm tụ VP1 · VP2", mode: "2-point" });
        const p1 = SketchViz.drawPerspectiveBox("#p1", { title: "Phối cảnh 1 Điểm tụ Trung tâm VP", mode: "1-point" });
        window.__seek = function(prog) { p2.setProgress(prog); p1.setProgress(prog); };
        window.__seek(0.88);
      </script></body></html>`;
    const perspRes = await verifyH5InBrowser({
      html: perspHtml,
      themeId: 'cream-editorial',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(perspRes.ok, `SketchViz 1pt+2pt perspective issues: ${JSON.stringify(perspRes.issues)}`).toBe(true);
  }, 60_000);

  it('verifies Stage 3B Advanced Fine-Arts & Design modes (Chiaroscuro, Rule of Thirds, Dynamic Symmetry, Bird/Worm-Eye, S-Curve/Quadratic Bézier, Monochromatic/Warm-Cool Wheel & 3D Kelvin Lighting) pass 16:9 & 9:16', async () => {
    // 1. S-Curve Cubic Bézier + TrueType Quadratic Bézier (exterior half-plane labels -> 0 circle collisions!) + Monochromatic & Warm-Cool Wheels
    const bezWheelHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      .h5-stage{width:100vw;height:100vh;padding:14px 18px;box-sizing:border-box;display:grid;grid-template-columns:1fr 1fr;gap:14px}
      .cell{min-width:0;min-height:0;overflow:hidden;position:relative}
    </style></head><body data-stage-mode="fixed">
      <div class="h5-stage" data-shell="frameless-canvas">
        <div id="sc" class="cell"></div>
        <div id="mn" class="cell"></div>
      </div>
      <script>
        const sc = DesignViz.bezierLab("#sc", {
          title: "Đường cong chữ S (Inflection Bézier)",
          p0: [0.12, 0.78], p1: [0.35, 0.14], p2: [0.65, 0.86], p3: [0.88, 0.22]
        });
        const mn = DesignViz.colorWheel("#mn", {
          title: "Hòa sắc Đơn Sắc 3 Bậc Lightness",
          baseHue: 210,
          harmony: "monochromatic",
          showCmyk: true
        });
        window.__seek = function(p) { sc.setProgress(p); mn.setProgress(p); };
        window.__seek(0.88);
      </script></body></html>`;
    const bwRes = await verifyH5InBrowser({
      html: bezWheelHtml,
      themeId: 'midnight-tech',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(bwRes.ok, `S-Curve bezierLab + monochromatic wheel issues: ${JSON.stringify(bwRes.issues)}`).toBe(true);

    // 2. Rule of Thirds (3x3) + Dynamic Symmetry Baroque Diagonal (getBBox-backed exact pills -> 0 9:16 SVG_CONNECTOR_COLLISION!)
    const compGridHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      .h5-stage{width:100vw;height:100vh;padding:14px 18px;box-sizing:border-box;display:grid;grid-template-columns:1fr 1fr;gap:14px}
      .cell{min-width:0;min-height:0;overflow:hidden;position:relative}
    </style></head><body data-stage-mode="fixed">
      <div class="h5-stage" data-shell="frameless-canvas">
        <div id="rot" class="cell"></div>
        <div id="dyn" class="cell"></div>
      </div>
      <script>
        const rot = SketchViz.drawGoldenRatio("#rot", { title: "Quy Tắc 1/3 (Lưới 3×3 & 4 Điểm Mạnh)", mode: "rule-of-thirds" });
        const dyn = SketchViz.drawGoldenRatio("#dyn", { title: "Đối Xứng Động · Đường Chéo Baroque", mode: "diagonal" });
        window.__seek = function(p) { rot.setProgress(p); dyn.setProgress(p); };
        window.__seek(0.88);
      </script></body></html>`;
    const cgRes = await verifyH5InBrowser({
      html: compGridHtml,
      themeId: 'cream-editorial',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(cgRes.ok, `Rule of Thirds + Dynamic Symmetry issues: ${JSON.stringify(cgRes.issues)}`).toBe(true);

    // 3. 5-Value Chiaroscuro Shading + Bird's-Eye & Worm's-Eye 2-Point Perspective
    const chiaroPerspHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      .h5-stage{width:100vw;height:100vh;padding:14px 18px;box-sizing:border-box;display:grid;grid-template-columns:1fr 1fr;gap:14px}
      .cell{min-width:0;min-height:0;overflow:hidden;position:relative}
    </style></head><body data-stage-mode="fixed">
      <div class="h5-stage" data-shell="frameless-canvas">
        <div id="ch" class="cell"></div>
        <div id="be" class="cell"></div>
      </div>
      <script>
        const ch = SketchViz.drawChiaroscuro("#ch", { title: "5 Vùng Sắc Độ Chiaroscuro Khối Cầu" });
        const be = SketchViz.drawPerspectiveBox("#be", { title: "Phối Cảnh Góc Chim Bay (Thấy Mặt Mái)", mode: "birds-eye" });
        window.__seek = function(p) { ch.setProgress(p); be.setProgress(p); };
        window.__seek(0.88);
      </script></body></html>`;
    const cpRes = await verifyH5InBrowser({
      html: chiaroPerspHtml,
      themeId: 'cream-editorial',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(cpRes.ok, `Chiaroscuro + Bird's-Eye issues: ${JSON.stringify(cpRes.issues)}`).toBe(true);

    // 4. InteriorViz.lighting3d 3D PBR Studio Kelvin Color-Temperature Sweep (2700K -> 6500K, CRI >= 95) across BOTH 16:9 & 9:16
    const kelvinHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      .h5-stage{width:100vw;height:100vh;padding:16px 20px;box-sizing:border-box;display:flex}
      #lit{flex:1;min-width:0;min-height:0;border-radius:14px;overflow:hidden;position:relative}
    </style></head><body data-stage-mode="fixed">
      <div class="h5-stage" data-shell="frameless-canvas"><div id="lit"></div></div>
      <script>
        const lit = InteriorViz.lighting3d("#lit", { title: "Chiếu Sáng Bảo Tàng & Studio 2700K ↔ 6500K", kelvinStart: 2700, kelvinEnd: 6500, cri: 95 });
        window.__seek = function(p) { lit.setProgress(p); };
        window.__seek(0.85);
      </script></body></html>`;
    const kelRes = await verifyH5InBrowser({
      html: kelvinHtml,
      themeId: 'midnight-tech',
      checkBothAspectRatios: true,
      captureScreenshot169: true,
      forceRun: true,
    });
    expect(kelRes.ok, `InteriorViz.lighting3d issues: ${JSON.stringify(kelRes.issues)}`).toBe(true);
    expect(kelRes.motionDeltaPct ?? 0).toBeGreaterThan(0.1);
  }, 60_000);

  it('verifies Stage 4 Foreign Languages (Hanzi Tianzige, 4-Tone Chao Contours, Ruby Pinyin, English Intonation & Syntax Tree) and Hospitality/Geo (5-Star Table Setting, Tour Costing, RevPAR & Vietnam/World Maps) across 16:9 & 9:16', async () => {
    // 1. HanziViz.mount (offline MakeMeAHanzi stroke medians) + HanziViz.toneCurve (4-Tone Chao 5-Level Dashboard)
    const hanziHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      .h5-stage{width:100vw;height:100vh;padding:14px 18px;box-sizing:border-box;display:grid;grid-template-columns:1fr 1fr;gap:14px}
      .cell{min-width:0;min-height:0;overflow:hidden;position:relative}
    </style></head><body data-stage-mode="fixed">
      <div class="h5-stage" data-shell="frameless-canvas">
        <div id="hz" class="cell"></div>
        <div id="tc" class="cell"></div>
      </div>
      <script>
        const hz = HanziViz.mount("#hz", {
          title: "Cấu tạo Lục thư · Ô Điền Tự",
          chars: [
            { char: "休", pinyin: "xiū", meaning: "Nghỉ ngơi", radical: "亻+ 木" },
            { char: "河", pinyin: "hé", meaning: "Dòng sông", radical: "氵+ 可" }
          ]
        });
        const tc = HanziViz.toneCurve("#tc", {
          title: "4 Thanh điệu Tiếng Trung (55–35–214–51)"
        });
        window.__seek = function(p) { hz.setProgress(p); tc.setProgress(p); };
        window.__seek(0.88);
      </script></body></html>`;
    const hzRes = await verifyH5InBrowser({
      html: hanziHtml,
      themeId: 'cream-editorial',
      checkBothAspectRatios: true,
      captureScreenshot169: true,
      forceRun: true,
    });
    expect(hzRes.ok, `HanziViz mount+toneCurve issues: ${JSON.stringify(hzRes.issues)}`).toBe(true);
    expect(hzRes.motionDeltaPct ?? 0).toBeGreaterThan(0.15);

    // 2. HanziViz.rubySentence (4-color Pinyin + multi-syllable recipe tokens) + EditorialViz.englishIntonation & syntaxTree
    const langHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      .h5-stage{width:100vw;height:100vh;padding:14px 18px;box-sizing:border-box;display:grid;grid-template-columns:1fr 1fr;gap:14px}
      .cell{min-width:0;min-height:0;overflow:hidden;position:relative}
    </style></head><body data-stage-mode="fixed">
      <div class="h5-stage" data-shell="frameless-canvas">
        <div id="rb" class="cell"></div>
        <div id="en" class="cell"></div>
      </div>
      <script>
        const rb = HanziViz.rubySentence("#rb", {
          title: "Hội thoại Đón khách Sân bay",
          tokens: [
            { text: "欢迎", ruby: "huān yíng", meaning: "Chào mừng" },
            { text: "大家", ruby: "dà jiā", meaning: "Quý đoàn" },
            { text: "来到", ruby: "lái dào", meaning: "Đến với" },
            { text: "岘港", ruby: "Xiàn gǎng", meaning: "Đà Nẵng" }
          ],
          translation: "Nhiệt liệt chào mừng quý đoàn đến với Đà Nẵng!",
          grammarNote: "Cấu trúc: 欢迎 + Đối tượng + 来到 + Địa danh"
        });
        const en = EditorialViz.englishIntonation("#en", {
          title: "Ngữ điệu Câu hỏi Yes/No",
          sentence: "Could you clarify the implementation methodology?",
          ipa: "/kʊd juː ˈklær.ɪ.faɪ ðə ˌɪm.plɪ.menˈteɪ.ʃən ˌmeθ.əˈdɒl.ə.dʒi/",
          pattern: "rising"
        });
        window.__seek = function(p) { rb.setProgress(p); en.setProgress(p); };
        window.__seek(0.88);
      </script></body></html>`;
    const lgRes = await verifyH5InBrowser({
      html: langHtml,
      themeId: 'midnight-tech',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(lgRes.ok, `HanziViz.rubySentence + englishIntonation issues: ${JSON.stringify(lgRes.issues)}`).toBe(true);

    // 3. HospitalityViz.tableSetting (European Fine-Dining + Asian Banquet 5-Star blueprints)
    const tableHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      .h5-stage{width:100vw;height:100vh;padding:14px 18px;box-sizing:border-box;display:grid;grid-template-columns:1fr 1fr;gap:14px}
      .cell{min-width:0;min-height:0;overflow:hidden;position:relative}
    </style></head><body data-stage-mode="fixed">
      <div class="h5-stage" data-shell="frameless-canvas">
        <div id="eu" class="cell"></div>
        <div id="as" class="cell"></div>
      </div>
      <script>
        const eu = HospitalityViz.tableSetting("#eu", { title: "Bàn Tiệc Âu Fine-Dining 5★", style: "european" });
        const as = HospitalityViz.tableSetting("#as", { title: "Bàn Tiệc Á Đông 5★", style: "asian-banquet" });
        window.__seek = function(p) { eu.setProgress(p); as.setProgress(p); };
        window.__seek(0.88);
      </script></body></html>`;
    const tbRes = await verifyH5InBrowser({
      html: tableHtml,
      themeId: 'cream-editorial',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(tbRes.ok, `HospitalityViz.tableSetting EU+Asian issues: ${JSON.stringify(tbRes.issues)}`).toBe(true);

    // 4. HospitalityViz.tourCosting + HospitalityViz.revparKpi + GeoViz.mount (dense Central Vietnam cluster vs Hoàng Sa)
    const hospGeoHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      .h5-stage{width:100vw;height:100vh;padding:14px 18px;box-sizing:border-box;display:grid;grid-template-columns:1.15fr 0.85fr;gap:14px}
      .left-col{min-width:0;min-height:0;display:grid;grid-template-rows:1fr 1fr;gap:10px}
      .cell{min-width:0;min-height:0;overflow:hidden;position:relative;display:flex;align-items:center;justify-content:center}
      #gm > svg{max-height:100%;width:auto;max-width:100%}
    </style></head><body data-stage-mode="fixed">
      <div class="h5-stage" data-shell="frameless-canvas">
        <div class="left-col">
          <div id="tc" class="cell"></div>
          <div id="rv" class="cell"></div>
        </div>
        <div id="gm" class="cell"></div>
      </div>
      <script>
        const tc = HospitalityViz.tourCosting("#tc", { title: "Tour Đà Nẵng – Hội An (20 PAX + 1 FOC)", pax: 20, foc: 1, marginPct: 15 });
        const rv = HospitalityViz.revparKpi("#rv", { title: "Khách sạn 5★ · RevPAR", totalRooms: 150, occPct: 82, adr: 2500000 });
        const gm = GeoViz.mount("#gm", {
          title: "Con đường Di sản Miền Trung",
          region: "vietnam",
          stops: ["Phong Nha", "Huế", "Đà Nẵng", "Hội An", "TP. Hồ Chí Minh", "Phú Quốc"]
        });
        window.__seek = function(p) { tc.setProgress(p); rv.setProgress(p); gm.setProgress(p); };
        window.__seek(0.88);
      </script></body></html>`;
    const hgRes = await verifyH5InBrowser({
      html: hospGeoHtml,
      themeId: 'cream-editorial',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(hgRes.ok, `HospitalityViz + GeoViz.mount issues: ${JSON.stringify(hgRes.issues)}`).toBe(true);
  }, 60_000);

  it('verifies Stage 5 MetaphorViz schemas, WhiteboardViz/SimViz semantic color aliases & MathViz.toPx dual contract across 16:9 and 9:16', async () => {
    // 1. MetaphorViz.prismFilter ({ inputLabel, gates, kept, rejected } schema) + MetaphorViz.nestedLayers ({ title, detail } schema)
    const metaHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      .h5-stage{width:100vw;height:100vh;padding:14px 18px;box-sizing:border-box;display:grid;grid-template-columns:1fr 1fr;gap:14px}
      .cell{min-width:0;min-height:0;overflow:hidden;position:relative}
    </style></head><body data-stage-mode="fixed">
      <div class="h5-stage" data-shell="frameless-canvas">
        <div id="pf" class="cell"></div>
        <div id="nl" class="cell"></div>
      </div>
      <script>
        const pf = MetaphorViz.prismFilter("#pf", {
          inputLabel: "100 Hồ sơ vay vốn",
          gates: [
            { label: "Cổng 1 · Lịch sử CIC", color: "blue", lossTag: "Nợ xấu nhóm 3–5" },
            { label: "Cổng 2 · Dòng tiền DSCR", color: "amber", lossTag: "Thiếu nguồn trả nợ" }
          ],
          kept: ["Đạt chuẩn tín dụng", "Giải ngân hạn mức"],
          rejected: ["Loại hồ sơ rủi ro cao"]
        });
        const nl = MetaphorViz.nestedLayers("#nl", {
          title: "Cấu trúc Cung tiền M0 ⊂ M1 ⊂ M2",
          layers: [
            { badge: "M0", title: "Tiền mặt lưu thông", detail: "Thanh khoản tức thời", color: "blue" },
            { badge: "M1", title: "Tiền gửi không kỳ hạn", detail: "Thanh toán qua thẻ & QR", color: "emerald" },
            { badge: "M2", title: "Tổng phương tiện thanh toán", detail: "Bao gồm tiết kiệm có kỳ hạn", color: "amber" }
          ]
        });
        window.__seek = function(p) { pf.animate(p); nl.setProgress(p); };
        window.__seek(0.88);
      </script></body></html>`;
    const metaRes = await verifyH5InBrowser({
      html: metaHtml,
      themeId: 'cream-editorial',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(metaRes.ok, `MetaphorViz prismFilter + nestedLayers issues: ${JSON.stringify(metaRes.issues)}`).toBe(true);

    // 2. MetaphorViz.anchorDrift (string arrays!) + WhiteboardViz.sketchFlow (semantic color words like "rose", "emerald" + .animate(p))
    const wbDriftHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      .h5-stage{width:100vw;height:100vh;padding:14px 18px;box-sizing:border-box;display:grid;grid-template-columns:1fr 1fr;gap:14px}
      .cell{min-width:0;min-height:0;overflow:hidden;position:relative}
    </style></head><body data-stage-mode="fixed">
      <div class="h5-stage" data-shell="frameless-canvas">
        <div id="ad" class="cell"></div>
        <div id="wb" class="cell"></div>
      </div>
      <script>
        const ad = MetaphorViz.anchorDrift("#ad", {
          anchorLabel: "NGUỒN GIÁO TRÌNH RAG",
          anchorSub: "Trích dẫn có kiểm chứng",
          linkedItems: ["Định lý gốc trang 42", "Điều kiện biên xác thực"],
          driftingItems: ["Bịa số liệu ngoài nguồn", "Trôi nghĩa sang khái niệm khác"]
        });
        const wb = WhiteboardViz.sketchFlow("#wb", {
          title: "Chu trình Cải tiến Liên tục PDCA",
          steps: [
            { badge: "P", title: "Plan · Lập kế hoạch", sub: "Xác định mục tiêu chuẩn", color: "blue" },
            { badge: "D", title: "Do · Thực hiện", sub: "Triển khai thí điểm", color: "emerald" },
            { badge: "C", title: "Check · Kiểm tra", sub: "Đo lường sai lệch", color: "amber" },
            { badge: "A", title: "Act · Chuẩn hóa", sub: "Nhân rộng cải tiến", color: "rose" }
          ]
        });
        window.__seek = function(p) { ad.setProgress(p); wb.animate(p); };
        window.__seek(0.88);
      </script></body></html>`;
    const wbRes = await verifyH5InBrowser({
      html: wbDriftHtml,
      themeId: 'cream-editorial',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(wbRes.ok, `MetaphorViz.anchorDrift + WhiteboardViz.sketchFlow issues: ${JSON.stringify(wbRes.issues)}`).toBe(true);

    // 3. SimViz.isoStack (semantic color words "rose"/"emerald"/"indigo" -> zero invalid stroke="rose") + MathViz.createAxes2D().toPx(x, y) dual [x,y] & {x,y}
    const simMathHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      .h5-stage{width:100vw;height:100vh;padding:14px 18px;box-sizing:border-box;display:grid;grid-template-columns:1.1fr 0.9fr;gap:14px}
      .cell{min-width:0;min-height:0;overflow:hidden;position:relative;display:flex;align-items:center;justify-content:center}
    </style></head><body data-stage-mode="fixed">
      <div class="h5-stage" data-shell="frameless-canvas">
        <div id="iso" class="cell"></div>
        <div class="cell"><svg id="axsvg" viewBox="0 0 420 300" style="width:100%;height:auto;display:block"></svg></div>
      </div>
      <script>
        const iso = SimViz.isoStack("#iso", {
          title: "4 Lớp Phòng Thủ Zero-Trust 2.5D",
          layers: [
            { badge: "L4", label: "Xác thực Định danh", detail: "MFA & quyền tối thiểu", color: "indigo" },
            { badge: "L3", label: "Kiểm định Thiết bị", detail: "Chuẩn hóa đầu cuối", color: "emerald" },
            { badge: "L2", label: "Vi phân đoạn Mạng", detail: "Cô lập vùng nhạy cảm", color: "amber" },
            { badge: "L1", label: "Mã hóa Dữ liệu Lõi", detail: "AES-256 đầu cuối", color: "rose" }
          ]
        });
        const svg = document.getElementById("axsvg");
        const axes = MathViz.createAxes2D(svg, { xDomain: [0, 6], yDomain: [0, 4], width: 420, height: 300, xLabel: "x", yLabel: "f(x)" });
        // Test BOTH array destructuring [px, py] AND object .x / .y access on axes.toPx!
        const [x0, y0] = axes.toPx(1, 1.2);
        const pt2 = axes.toPx(4.8, 3.1);
        const NS = "http://www.w3.org/2000/svg";
        const line = document.createElementNS(NS, "line");
        line.setAttribute("x1", String(x0));
        line.setAttribute("y1", String(y0));
        line.setAttribute("x2", String(pt2.x));
        line.setAttribute("y2", String(pt2.y));
        line.setAttribute("stroke", "#2563EB");
        line.setAttribute("stroke-width", "3");
        svg.appendChild(line);
        const c1 = document.createElementNS(NS, "circle");
        c1.setAttribute("cx", String(x0)); c1.setAttribute("cy", String(y0)); c1.setAttribute("r", "5"); c1.setAttribute("fill", "#059669");
        svg.appendChild(c1);
        const c2 = document.createElementNS(NS, "circle");
        c2.setAttribute("cx", String(pt2.x)); c2.setAttribute("cy", String(pt2.y)); c2.setAttribute("r", "5"); c2.setAttribute("fill", "#DC2626");
        svg.appendChild(c2);
        window.__seek = function(p) { iso.animate(p); };
        window.__seek(0.88);
      </script></body></html>`;
    const smRes = await verifyH5InBrowser({
      html: simMathHtml,
      themeId: 'cream-editorial',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(smRes.ok, `SimViz.isoStack rose color + MathViz.toPx issues: ${JSON.stringify(smRes.issues)}`).toBe(true);
  }, 60_000);

  it('verifies Stage 6 engines (ChemViz light-theme CPK & string DNA pairs, AlgoViz.singleNeuron 9:16 float offsets, MathViz.renderTex, FinanceViz.tAccountLedger, EChartsViz.pie, live-code-sim, elk-diagram, and 5-node architecture-flow pill collision guard) across 16:9 & 9:16', async () => {
    // 1. ChemViz.{molecule, dnaHelix, reaction} on light theme (WCAG contrast on H atoms + string pairs ["A-T","G-C"])
    const chemHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      .h5-stage{width:100vw;height:100vh;padding:12px 16px;box-sizing:border-box;display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px}
      .cell{min-width:0;min-height:0;overflow:hidden;position:relative;display:flex;align-items:center;justify-content:center}
      @media(max-aspect-ratio:1/1){.h5-stage{grid-template-columns:1fr;grid-template-rows:1fr 1fr 1fr}}
    </style></head><body data-stage-mode="fixed">
      <div class="h5-stage" data-shell="frameless-canvas">
        <div id="mol" class="cell"></div>
        <div id="dna" class="cell"></div>
        <div id="rxn" class="cell"></div>
      </div>
      <script>
        const m = ChemViz.molecule("#mol", { preset: "ethanol", title: "Ethanol (C₂H₅OH)" });
        const d = ChemViz.dnaHelix("#dna", { title: "Xoắn kép ADN", pairs: ["A-T", "G-C", "T-A", "C-G", "A-T", "G-C"] });
        const r = ChemViz.reaction("#rxn", { equation: "HCl + NaOH → NaCl + H₂O", label: "Trung hòa pH = 7", liquidColor: "#10B981", bubbles: true });
        window.__seek = function(p) { m.animate(p); d.animate(p); r.animate(p); };
        window.__seek(0.88);
      </script></body></html>`;
    const chemRes = await verifyH5InBrowser({
      html: chemHtml,
      themeId: 'cream-editorial',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(chemRes.ok, `ChemViz Stage 6 issues: ${JSON.stringify(chemRes.issues)}`).toBe(true);

    // 2. AlgoViz.singleNeuron (Sigmoid with decimal input values 1.5 & 0.5 on 9:16) + MathViz.renderTex
    const neuronTexHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      .h5-stage{width:100vw;height:100vh;padding:16px 20px;box-sizing:border-box;display:grid;grid-template-columns:1.25fr 0.75fr;gap:16px;align-items:center}
      .cell{min-width:0;min-height:0;overflow:hidden;position:relative;height:100%;display:flex;flex-direction:column;justify-content:center;gap:12px}
      .eq{padding:12px 14px;border-radius:10px;background:#FFFFFF;border:1px solid rgba(15,23,42,0.14);font-size:18px;color:#0F172A}
      @media(max-aspect-ratio:1/1){.h5-stage{grid-template-columns:1fr;grid-template-rows:1.2fr 0.8fr}}
    </style></head><body data-stage-mode="fixed">
      <div class="h5-stage" data-shell="frameless-canvas">
        <div id="nrn" class="cell"></div>
        <div class="cell">
          <div id="eq1" class="eq"></div>
          <div id="eq2" class="eq"></div>
        </div>
      </div>
      <script>
        const nr = AlgoViz.singleNeuron("#nrn", {
          inputs: [{ label: "X₁", val: 1.5, w: 1.2 }, { label: "X₂", val: 0.5, w: -0.8 }],
          bias: -0.4,
          activation: "sigmoid"
        });
        MathViz.renderTex("#eq1", String.raw\`Z = w_1 x_1 + w_2 x_2 + b = 1\`, { displayMode: true });
        MathViz.renderTex("#eq2", String.raw\`\\sigma(Z) = \\frac{1}{1 + e^{-Z}} \\approx 0.731\`, { displayMode: true });
        window.__seek = function(p) { nr.setProgress(p); };
        window.__seek(0.88);
      </script></body></html>`;
    const ntRes = await verifyH5InBrowser({
      html: neuronTexHtml,
      themeId: 'cream-editorial',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(ntRes.ok, `AlgoViz.singleNeuron + MathViz.renderTex issues: ${JSON.stringify(ntRes.issues)}`).toBe(true);

    // 3. FinanceViz.tAccountLedger (clean "=" balance sign, zero "===") + EChartsViz.pie({ data: [{name,value}] })
    const finPieHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>
      .h5-stage{width:100vw;height:100vh;padding:14px 18px;box-sizing:border-box;display:grid;grid-template-columns:1.15fr 0.85fr;gap:14px}
      .cell{min-width:0;min-height:0;overflow:hidden;position:relative;height:100%;display:flex;align-items:center;justify-content:center}
      @media(max-aspect-ratio:1/1){.h5-stage{grid-template-columns:1fr;grid-template-rows:1.1fr 0.9fr}}
    </style></head><body data-stage-mode="fixed">
      <div class="h5-stage" data-shell="frameless-canvas">
        <div id="tacc" class="cell"></div>
        <div id="pie" class="cell"></div>
      </div>
      <script>
        const ld = FinanceViz.tAccountLedger("#tacc", {
          title: "Sổ Cái Chữ T",
          unit: "tr",
          accounts: [
            { code: "TK 112", name: "Tiền gửi", debits: [{ amount: 800, label: "Thu" }], credits: [] },
            { code: "TK 511", name: "Doanh thu", debits: [], credits: [{ amount: 800, label: "Bán" }] }
          ]
        });
        if ((document.getElementById("tacc").textContent || "").includes("===")) {
          throw new Error("tAccountLedger still leaked JS === operator into text!");
        }
        const pc = EChartsViz.pie("#pie", {
          title: "Cơ Cấu Điện Năng",
          unit: "%",
          donut: true,
          centerLabel: "100%",
          data: [
            { name: "Nhiệt điện", value: 41 },
            { name: "Thủy điện", value: 32 },
            { name: "Tái tạo", value: 27 }
          ]
        });
        window.__seek = function(p) { ld.animate(p); pc.animate(p); };
        window.__seek(0.9);
      </script></body></html>`;
    const fpRes = await verifyH5InBrowser({
      html: finPieHtml,
      themeId: 'cream-editorial',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(fpRes.ok, `FinanceViz.tAccountLedger + EChartsViz.pie issues: ${JSON.stringify(fpRes.issues)}`).toBe(true);

    // 4. Compiled live-code-sim (MotionKit.codeWalkthrough + MotionKit.tableSim) + 5-node architecture-flow pill collision guard + elk-diagram
    const liveSimHtml = compileLiveCodeSimToH5(
      {
        template: 'live-code-sim',
        kicker: 'T-SQL TRIGGER',
        title: 'Kiểm Tra SOLUONG & ROLLBACK TRANSACTION',
        filename: 'trg_CheckSoLuong.sql',
        lang: 'T-SQL',
        lines: [
          'CREATE TRIGGER trg_CheckSoLuong ON DONHANG',
          'AFTER INSERT AS BEGIN',
          '  IF EXISTS (SELECT * FROM inserted WHERE SOLUONG <= 0)',
          '  BEGIN',
          "    RAISERROR(N'SOLUONG <= 0', 16, 1);",
          '    ROLLBACK TRANSACTION;',
          '  END',
          'END',
        ],
        steps: [
          { lines: [1, 2], label: 'Kích hoạt sau lệnh INSERT', tone: 'blue' },
          { lines: [3], label: 'Đọc bảng inserted kiểm tra SOLUONG', tone: 'amber', vars: { SOLUONG: '-5' } },
          { lines: [5, 6], label: 'Báo lỗi & ROLLBACK hủy giao dịch', tone: 'red', vars: { STATE: 'ROLLED BACK' } },
        ],
        table: {
          title: 'Bảng: DONHANG',
          columns: ['MaDH', 'SoLuong'],
          rows: [['DH01', '10']],
          ops: [
            { type: 'insert', values: ['DH02', '-5'], badge: 'INSERT', tone: 'amber', step: 2 },
            { type: 'rollback', message: 'SOLUONG <= 0 → ROLLBACK khôi phục bảng', step: 3 },
          ],
        },
        notes: [{ title: 'Điểm mấu chốt', body: 'Bảng ảo inserted giữ dòng mới để kiểm tra trước khi chốt.', tone: 'green' }],
      },
      { themeId: 'midnight-tech', aspectRatio: '16:9' },
    );
    const lsRes = await verifyH5InBrowser({
      html: liveSimHtml,
      themeId: 'midnight-tech',
      beatDurationMs: 18_000,
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(lsRes.ok, `live-code-sim issues: ${JSON.stringify(lsRes.issues)}`).toBe(true);

    const archFlowHtml = compileSceneDslToH5(
      {
        template: 'architecture-flow',
        kicker: 'KIẾN TRÚC PHÂN TÁN',
        title: 'Hệ Thống Web Chịu Tải Cao 3 Tầng',
        iconPack: 'tech',
        nodes: [
          { id: 'c', label: 'Client', sub: 'Trình duyệt', icon: 'client', accent: 'blue' },
          { id: 'gw', label: 'API Gateway', sub: 'Xác thực', icon: 'shield', accent: 'cyan' },
          { id: 'lb', label: 'Load Balancer', sub: 'Phân tải', icon: 'router', accent: 'purple' },
          { id: 'rd', label: 'Redis Cache', sub: 'Bộ nhớ đệm', icon: 'cache', accent: 'amber' },
          { id: 'db', label: 'Primary DB', sub: 'CSDL chính', icon: 'database', accent: 'green' },
        ],
        edges: [
          { from: 'c', to: 'gw', label: 'HTTPS REST', accent: 'blue' },
          { from: 'gw', to: 'lb', label: 'JWT Hợp lệ', accent: 'cyan' },
          { from: 'lb', to: 'rd', label: 'Đọc Cache nhanh', accent: 'amber' },
          { from: 'lb', to: 'db', label: 'Ghi bền vững', accent: 'green' },
        ],
        cards: [
          { title: 'Điều phối & Bảo mật', body: 'API Gateway chặn truy cập trái phép trước khi phân tải.', accent: 'cyan' },
          { title: 'Tăng tốc truy xuất', body: 'Redis giảm tải đọc trực tiếp xuống Primary DB.', accent: 'amber' },
        ],
      },
      { themeId: 'midnight-tech', aspectRatio: '16:9' },
    );
    const afRes = await verifyH5InBrowser({
      html: archFlowHtml,
      themeId: 'midnight-tech',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(afRes.ok, `architecture-flow 5-node pill collision guard issues: ${JSON.stringify(afRes.issues)}`).toBe(true);

    const elkDeadlockSpec: ElkDiagramSpec = {
      template: 'elk-diagram',
      kicker: 'QUẢN LÝ TƯƠNG TRANH',
      title: 'Vòng Chờ Khóa Chết Deadlock T1 – T2',
      direction: 'RIGHT',
      nodes: [
        { id: 't1', title: 'Tiến trình T1', subtitle: 'Giữ A · Chờ B', tone: 'blue' },
        { id: 'ra', title: 'Tài khoản A', subtitle: 'X-Lock bởi T1', tone: 'amber' },
        { id: 't2', title: 'Tiến trình T2', subtitle: 'Giữ B · Chờ A', tone: 'purple' },
        { id: 'rb', title: 'Tài khoản B', subtitle: 'X-Lock bởi T2', tone: 'red' },
      ],
      edges: [
        { from: 't1', to: 'rb', label: 'Chờ X-Lock', tone: 'red' },
        { from: 'rb', to: 't2', label: 'Đang giữ', tone: 'purple' },
        { from: 't2', to: 'ra', label: 'Chờ X-Lock', tone: 'red' },
        { from: 'ra', to: 't1', label: 'Đang giữ', tone: 'blue' },
      ],
      notes: [{ title: 'Giải phóng khóa', body: 'DBMS chọn 1 nhánh nạn nhân để phá vòng chờ.', tone: 'amber' }],
    };
    const elkHtml = await compileElkDiagramToH5(elkDeadlockSpec, { themeId: 'midnight-tech', aspectRatio: '16:9' });
    const elkRes = await verifyH5InBrowser({
      html: elkHtml,
      themeId: 'midnight-tech',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(elkRes.ok, `elk-diagram Deadlock cycle issues: ${JSON.stringify(elkRes.issues)}`).toBe(true);
  }, 60_000);

  it('Truth-First Gate (#26): catches MATH_MISMATCH and NARRATION_VISUAL_MISMATCH in real Chromium DOM and passes verified slides', async () => {
    const buildRevparSlide = (formulaLine: string, occText: string) => `<!doctype html><html><body data-stage-mode="fixed">
      <div class="h5-stage">
        <div class="h5-hdr"><span class="h5-badge">VÍ DỤ MINH HỌA</span><h1 class="h5-title">Kiểm toán Công thức RevPAR</h1></div>
        <div class="h5-body" style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px">
          <div class="h5-card" style="max-width:560px;width:100%;text-align:center">
            <div class="h5-card-head">${formulaLine}</div>
            <div class="h5-card-sub">${occText}</div>
          </div>
          <svg viewBox="0 0 420 120" style="width:100%;max-width:420px;height:120px">
            <rect x="20" y="20" width="380" height="80" rx="12" fill="rgba(14,116,144,0.12)" stroke="#0e7490" stroke-width="2"/>
            <text x="210" y="66" text-anchor="middle" font-size="18" font-weight="700" fill="#0f172a">RevPAR = ADR × OCC</text>
          </svg>
        </div>
      </div>
      <script>window.__seek = function(){};</script>
    </body></html>`;

    const wrongMathRes = await verifyH5InBrowser({
      html: buildRevparSlide('1,5 triệu × 80% = 1,5 triệu/đêm', 'Công suất phòng đạt 80%'),
      narration: 'Ví dụ minh họa: giá phòng 1,5 triệu nhân 80% bằng 1,2 triệu mỗi đêm.',
      themeId: 'cream-editorial',
      checkBothAspectRatios: false,
      forceRun: true,
    });
    expect(wrongMathRes.ok).toBe(false);
    expect(wrongMathRes.issues.some((i) => i.code === 'MATH_MISMATCH')).toBe(true);

    const mismatchSyncRes = await verifyH5InBrowser({
      html: buildRevparSlide('Chỉ số công suất phòng thực tế', 'Công suất phòng: 65%'),
      narration: 'Trong mùa cao điểm, khách sạn đạt công suất phòng 80%.',
      themeId: 'cream-editorial',
      checkBothAspectRatios: false,
      forceRun: true,
    });
    expect(mismatchSyncRes.ok).toBe(false);
    expect(mismatchSyncRes.issues.some((i) => i.code === 'NARRATION_VISUAL_MISMATCH')).toBe(true);

    const verifiedRes = await verifyH5InBrowser({
      html: buildRevparSlide('1,5 triệu × 80% = 1,2 triệu/đêm', 'Công suất phòng: 80%'),
      narration: 'Ví dụ minh họa: giá phòng 1,5 triệu nhân công suất 80% bằng 1,2 triệu mỗi đêm.',
      themeId: 'cream-editorial',
      checkBothAspectRatios: true,
      forceRun: true,
    });
    expect(verifiedRes.ok, `Verified Truth-First slide issues: ${JSON.stringify(verifiedRes.issues)}`).toBe(true);
  }, 30_000);
});
