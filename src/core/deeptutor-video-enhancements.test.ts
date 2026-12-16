import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { delimitBareLatex } from '@/core/latex-delimit';
import {
  isBlacklistedTextbookHeading,
  parseTextbookOutline,
  TEXTBOOK_COLUMN_BLACKLIST,
} from '@/core/textbook-outline-parser';
import { evidenceKey, excerptOccursInSource } from '@/core/source-grounding';
import { applyThemeToH5Html } from '@/core/video-dsl';
import { scoreH5CandidateSeverity } from '@/server/h5-generator';
import { verifyH5InBrowser } from '@/server/browser-h5-verifier';

function loadMathVizInVm() {
  const src = fs.readFileSync(
    path.join(process.cwd(), 'public', 'vendor', 'math-engine.js'),
    'utf8',
  );
  const sandbox: Record<string, unknown> = { window: {}, Math, Number, Array, Object, String, Boolean, RegExp, RangeError, setTimeout };
  sandbox.window = sandbox;
  vm.runInNewContext(src, sandbox);
  return (sandbox as { MathViz: Record<string, (...args: unknown[]) => unknown> }).MathViz;
}

describe('DeepTutor Video-First Enhancements (Unit Tests)', () => {
  describe('1. delimitBareLatex (PDF/OCR bare math recovery)', () => {
    it('wraps bare LaTeX commands, equations, and sub/superscripts idempotently', () => {
      const input = String.raw`Bất đẳng thức Cauchy: \frac{a+b}{2} \ge \sqrt{ab}, với đạo hàm của x^2 và dãy a_1 trong tiếng Việt.`;
      const once = delimitBareLatex(input);
      expect(once).toContain(String.raw`$\frac{a+b}{2}$`);
      expect(once).toContain(String.raw`$\ge$`);
      expect(once).toContain(String.raw`$\sqrt{ab}$`);
      expect(once).toContain('$x^2$');
      expect(once).toContain('$a_1$');
      // Strictly idempotent
      expect(delimitBareLatex(once)).toBe(once);
    });

    it('wraps full math-dominant equation runs cleanly', () => {
      const input = String.raw`(1) a + b = \overrightarrow{OA} + \overrightarrow{AB} = \overrightarrow{OB}`;
      const out = delimitBareLatex(input);
      expect(out).toBe(String.raw`$(1) a + b = \overrightarrow{OA} + \overrightarrow{AB} = \overrightarrow{OB}$`);
      expect(delimitBareLatex(out)).toBe(out);
    });

    it('strictly protects code spans, fenced blocks, URLs, currency prices, and asset IDs', () => {
      const input = [
        'Giá sách là $100 và giảm còn $85.50 tại https://example.com/a_1/b^2.',
        'Code inline: `x^2 + \\frac{1}{2}` và ảnh [Ảnh gốc: asset_abc12_img_1] với user_id.',
        '```sql\nSELECT a_1, b_2 FROM user_table WHERE price = $100;\n```',
        String.raw`Công thức sẵn có: $\frac{1}{2}$ và \(x^2 + y^2 = r^2\).`,
      ].join('\n');
      expect(delimitBareLatex(input)).toBe(input);
    });
  });

  describe('2. Textbook Outline COLUMN_BLACKLIST & TOC-vs-Body Deduplication', () => {
    it('filters recurring callout headings without blocking real chapters', () => {
      expect(TEXTBOOK_COLUMN_BLACKLIST.has('bài tập')).toBe(true);
      expect(TEXTBOOK_COLUMN_BLACKLIST.has('câu hỏi ôn tập')).toBe(true);
      expect(TEXTBOOK_COLUMN_BLACKLIST.has('exercises')).toBe(true);
      expect(isBlacklistedTextbookHeading('BÀI TẬP:')).toBe(true);
      expect(isBlacklistedTextbookHeading('Ví dụ 3')).toBe(true);
      expect(isBlacklistedTextbookHeading('Câu hỏi ôn tập')).toBe(true);
      expect(isBlacklistedTextbookHeading('Thiết kế Cơ sở dữ liệu Quan hệ')).toBe(false);
    });

    it('keeps body chapter hits over unskipped early TOC duplicates AND preserves running-header chapter starts', () => {
      const text = [
        // Unskipped compact TOC on page 1 (only 3 lines, no dots -> tests _dedupeKeepLast fallback!)
        '[Trang 1]\nChương 1: Tổng quan Hệ thống\nChương 2: Mô hình Dữ liệu\nChương 3: Tối ưu Truy vấn',
        // Real Chapter 1 on page 2, with running header repeated on page 3!
        '[Trang 2]\nChương 1: Tổng quan Hệ thống\nI. Khái niệm cơ bản\nNội dung chi tiết trang 2 về hệ thống thông tin và kiến trúc ba mức chuẩn hóa.',
        '[Trang 3]\nChương 1: Tổng quan Hệ thống\nTiếp theo chi tiết trang 3 về tính độc lập dữ liệu vật lý và logic.',
        // Real Chapter 2 on page 4
        '[Trang 4]\nChương 2: Mô hình Dữ liệu\nI. Mô hình thực thể liên kết\nNội dung chi tiết trang 4 về thực thể, thuộc tính và khóa chính.',
        // Real Chapter 3 on page 5
        '[Trang 5]\nChương 3: Tối ưu Truy vấn\nI. Chỉ mục B-Tree\nNội dung chi tiết trang 5 về cây B-Tree và kế hoạch thực thi.',
      ].join('\n\n');

      const parsed = parseTextbookOutline({
        sourceFileId: 'doc_toc',
        sourceFileName: 'GiaoTrinh.pdf',
        extractedText: text,
      });

      expect(parsed.chapters).toHaveLength(3);
      expect(parsed.chapters[0].pageStart).toBe(2); // Skipped TOC page 1, kept real start page 2 (not running header page 3!)
      expect(parsed.chapters[0].pageEnd).toBe(3);
      expect(parsed.chapters[1].pageStart).toBe(4);
      expect(parsed.chapters[2].pageStart).toBe(5);
    });
  });

  describe('3. Source Grounding evidenceKey (PDF line numbers & broken hyphens)', () => {
    it('matches quotes cleanly across PDF margin line numbers and soft/hard hyphens while keeping order', () => {
      const pdfSource =
        '1\nThuật toán tìm kiếm nhị phân giúp giảm độ phức-\n2\ntạp thời gian xuống còn O(log n).\n3\nKết luận quan trọng về hiệu năng.';
      expect(evidenceKey('DeepTu-\n4\ntor')).toBe('deeptutor');
      expect(
        excerptOccursInSource(
          'Thuật toán tìm kiếm nhị phân giúp giảm độ phức tạp thời gian xuống còn O(log n).\nKết luận quan trọng về hiệu năng.',
          pdfSource,
        ),
      ).toBe(true);
      // Out-of-order quotes MUST still fail!
      expect(
        excerptOccursInSource(
          'Kết luận quan trọng về hiệu năng.\nThuật toán tìm kiếm nhị phân giúp giảm độ phức tạp thời gian xuống còn O(log n).',
          pdfSource,
        ),
      ).toBe(false);
    });
  });

  describe('4. StageKit AutoFit + 9-Ramp Semantic SVG CSS injection', () => {
    it('injects autoFitSvg, 9-ramp semantic palette classes, and Light/Dark switch', () => {
      const raw = '<!DOCTYPE html><html><head></head><body><div class="h5-stage"><svg data-autofit="1" data-semantic-svg="1"><g class="c-blue"><rect class="st-box" width="120" height="44"/><text class="st-th" x="60" y="22">Test</text></g></svg></div></body></html>';
      const lightHtml = applyThemeToH5Html(raw, 'cream-editorial', { aspectRatio: '16:9' });
      const darkHtml = applyThemeToH5Html(raw, 'midnight-tech', { aspectRatio: '16:9' });

      expect(lightHtml).toContain('StageKit.autoFitSvg');
      expect(lightHtml).toContain('svg .c-blue');
      expect(lightHtml).toContain('#E6F1FB'); // Light 50-ramp fill
      expect(darkHtml).toContain('#1E3A5F');  // Dark ramp fill
      expect(darkHtml).toContain('#7DD3FC');  // Dark ramp stroke
    });
  });

  describe('5. Exact 2D Analytical Geometry Solvers (1e-6 precision)', () => {
    it('solves triangle a=5, b=6, c=7, altitude foot H, circumcircle O, and incircle I accurately', () => {
      const MathViz = loadMathVizInVm();
      const tri = MathViz.solveTriangleSides(5, 6, 7) as {
        C: [number, number];
        A: [number, number];
        B: [number, number];
        area: number;
      };
      const dist = (p: [number, number], q: [number, number]) =>
        Math.hypot(p[0] - q[0], p[1] - q[1]);

      expect(dist(tri.C, tri.B)).toBeCloseTo(5, 6);
      expect(dist(tri.C, tri.A)).toBeCloseTo(6, 6);
      expect(dist(tri.A, tri.B)).toBeCloseTo(7, 6);
      // Heron's formula: s = 9, Area = sqrt(9 * 4 * 3 * 2) = 6 * sqrt(6)
      expect(tri.area).toBeCloseTo(6 * Math.sqrt(6), 6);

      // Altitude foot H from B onto CA
      const foot = MathViz.footOfPerpendicular2D(tri.B, tri.C, tri.A) as {
        point: [number, number];
        distance: number;
      };
      // BH perpendicular to CA: dot(B - H, A - C) == 0
      const dot =
        (tri.B[0] - foot.point[0]) * (tri.A[0] - tri.C[0]) +
        (tri.B[1] - foot.point[1]) * (tri.A[1] - tri.C[1]);
      expect(Math.abs(dot)).toBeLessThan(1e-9);
      expect(foot.distance).toBeCloseTo((2 * tri.area) / 6, 6);

      // Circumcircle passes through ALL 3 vertices with exact radius R = abc / (4 * Area)
      const cc = MathViz.circumcircle2D(tri.A, tri.B, tri.C) as {
        center: [number, number];
        radius: number;
      };
      const expectedR = (5 * 6 * 7) / (4 * tri.area);
      expect(cc.radius).toBeCloseTo(expectedR, 6);
      expect(dist(cc.center, tri.A)).toBeCloseTo(cc.radius, 6);
      expect(dist(cc.center, tri.B)).toBeCloseTo(cc.radius, 6);
      expect(dist(cc.center, tri.C)).toBeCloseTo(cc.radius, 6);

      // Incircle exact radius r = Area / s
      const ic = MathViz.incircle2D(tri.A, tri.B, tri.C) as {
        center: [number, number];
        radius: number;
      };
      expect(ic.radius).toBeCloseTo(tri.area / 9, 6);
      // Distance from I to each side equals inradius r
      const dCA = (MathViz.footOfPerpendicular2D(ic.center, tri.C, tri.A) as { distance: number }).distance;
      const dCB = (MathViz.footOfPerpendicular2D(ic.center, tri.C, tri.B) as { distance: number }).distance;
      const dAB = (MathViz.footOfPerpendicular2D(ic.center, tri.A, tri.B) as { distance: number }).distance;
      expect(dCA).toBeCloseTo(ic.radius, 6);
      expect(dCB).toBeCloseTo(ic.radius, 6);
      expect(dAB).toBeCloseTo(ic.radius, 6);
    });
  });

  describe('6. Weighted bestCandidate Rollback Scoring', () => {
    it('strictly prefers a minor-issue candidate over a blank-canvas or runtime-crash retry', () => {
      const clean = scoreH5CandidateSeverity({ browserIssues: [] });
      const minorTight = scoreH5CandidateSeverity({
        browserIssues: [{ code: 'READING_TIME_TIGHT' }],
      });
      const layoutCollision = scoreH5CandidateSeverity({
        browserIssues: [{ code: 'OPAQUE_BOX_COVERING_TEXT' }],
      });
      const blankBroken = scoreH5CandidateSeverity({
        browserIssues: [{ code: 'BLANK_CANVAS' }],
      });
      const runtimeCrash = scoreH5CandidateSeverity({
        browserIssues: [{ code: 'JS_RUNTIME_ERROR' }],
      });

      expect(clean).toBe(0);
      expect(minorTight).toBeLessThan(layoutCollision);
      expect(layoutCollision).toBeLessThan(blankBroken);
      expect(blankBroken).toBeLessThan(runtimeCrash);
    });
  });

  describe('7. Real Headless Chromium Verifier: OPAQUE_BOX_COVERING_TEXT & STROKE_IN_CAPTION_BAND', () => {
    it('catches opaque box covering external text AND SVG stroke entering caption band', async () => {
      const brokenHtml = `<!DOCTYPE html>
<html lang="vi">
<head><meta charset="utf-8"/>
<style>
  .leak-wrap { position: relative; width: 100%; height: 340px; }
  .victim-text { position: absolute; left: 40px; top: 80px; font-size: 20px; font-weight: 700; color: #0F172A; z-index: 1; }
  .blocker-box { position: absolute; left: 20px; top: 65px; width: 320px; height: 70px; background: #FFFFFF; border: 2px solid #2563EB; padding: 12px; z-index: 5; }
  .bottom-svg { position: fixed; left: 120px; bottom: 0; width: 420px; height: 140px; pointer-events: none; }
</style>
</head>
<body data-stage-mode="fixed">
  <div class="h5-stage">
    <div class="h5-hdr"><h1 class="h5-title">Kiểm thử phát hiện lỗi che chữ và nét đè phụ đề</h1></div>
    <div class="h5-body">
      <div class="leak-wrap">
        <p class="victim-text">Dòng chữ bị hộp trắng che mất hoàn toàn</p>
        <div class="blocker-box">Hộp đè lên chữ</div>
      </div>
    </div>
  </div>
  <svg class="bottom-svg" viewBox="0 0 420 140">
    <path d="M 20 10 L 400 128" stroke="#DC2626" stroke-width="5" fill="none"/>
  </svg>
  <script>window.__seek = function(){};</script>
</body>
</html>`;

      const res = await verifyH5InBrowser({
        html: brokenHtml,
        themeId: 'cream-editorial',
        checkBothAspectRatios: false,
        forceRun: true,
      });

      expect(res.skipped).not.toBe(true);
      expect(res.ok).toBe(false);
      const codes = res.issues.map((i) => i.code);
      expect(codes).toContain('OPAQUE_BOX_COVERING_TEXT');
      expect(codes).toContain('STROKE_IN_CAPTION_BAND');
    }, 25_000);
  });
});
