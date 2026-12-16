import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import {
  auditH5Grounding,
  buildH5GroundingDirective,
  buildStoryboardGroundingContract,
  extractNormalizedPercentages,
  extractSourceExcerptForBeat,
  resolveEffectiveGroundingMode,
  verifyStoryboardGrounding,
} from '@/core/source-grounding';
import { buildSceneDslSystemPrompt } from '@/core/scene-dsl-compiler';
import { buildH5UserPrompt } from '@/server/h5-generator';
import {
  buildDocumentStructureMap,
  buildSeriesContinuityBlock,
  matchSectionFromPrompt,
  mergeTextbookSections,
  parseTextbookOutline,
  sliceTextbookBySemanticPlan,
  splitTextbookSection,
  type TextbookSeries,
} from '@/core/textbook-outline-parser';
import { ingestUploadedFile } from '@/server/document-ingestor';
import type { IngestedAsset, VideoBeat } from '@/core/video-dsl';

const REAL_SQL_PDF_PATH =
  '/Users/nguyenletruong/.gemini/antigravity/brain/3de09570-ef25-4cd5-8e81-e093440a03f2/.user_uploaded/media_1796693746053_be912983.pdf';

describe('Source Grounding Engine (3-Mode Faithfulness)', () => {
  it('auto-selects open-knowledge when NO documents exist and locks strict-source when docs exist', () => {
    expect(resolveEffectiveGroundingMode({ hasTextDocs: false })).toBe('open-knowledge');
    expect(resolveEffectiveGroundingMode({ hasTextDocs: false, requestedMode: 'strict-source' })).toBe(
      'strict-source',
    );
    expect(resolveEffectiveGroundingMode({ hasTextDocs: true })).toBe('strict-source');
    expect(resolveEffectiveGroundingMode({ hasTextDocs: true, requestedMode: 'guided-expand' })).toBe(
      'guided-expand',
    );
  });

  it('builds distinct storyboard & H5 contracts for strict-source vs open-knowledge', () => {
    const openContract = buildStoryboardGroundingContract({ mode: 'open-knowledge' });
    expect(openContract).toContain('TỰ DO');

    const strictContract = buildStoryboardGroundingContract({
      mode: 'strict-source',
      sourceLabel: 'HQTCSDL · C1.2',
      pageRangeLabel: 'tr. 11–13',
    });
    expect(strictContract).toContain('NGUỒN SỰ THẬT DUY NHẤT');
    expect(strictContract).toContain('sourceRef');
    expect(strictContract).toContain('HQTCSDL · C1.2');

    const h5Guard = buildH5GroundingDirective({
      mode: 'strict-source',
      sourceRef: 'Trang 26–28',
      sourceAnchor: 'QLSinhVien, SINHVIEN, MONHOC',
      sourceExcerpt: 'CREATE TABLE SINHVIEN (MaSV char(10), HoTen nvarchar(50), MaKhoa char(10))',
    });
    expect(h5Guard).toContain('KHÓA ĐỒ HỌA BÁM SÁT 100% GIÁO TRÌNH');
    expect(h5Guard).toContain('SINHVIEN');
    expect(buildH5GroundingDirective({ mode: 'open-knowledge', sourceExcerpt: 'abc' })).toBe('');
  });

  it('extracts page-aligned verbatim excerpts and catches hallucinated tables/stats at 0 tokens', () => {
    const docAsset: IngestedAsset = {
      id: 'doc_1',
      name: 'HQTCSDL_C2.pdf',
      kind: 'document',
      mimeType: 'application/pdf',
      sizeBytes: 1200,
      extractedText: [
        '[Trang 18]\nII. NGÔN NGỮ ĐỊNH NGHĨA DỮ LIỆU (DDL)\nCơ sở dữ liệu QLSinhVien gồm các bảng KHOA, SINHVIEN, MONHOC, KETQUA.\nLệnh CREATE TABLE SINHVIEN (MaSV char(10) PRIMARY KEY, HoTen nvarchar(50), MaKhoa char(10)).',
        '[Trang 19]\nRàng buộc khóa ngoại FOREIGN KEY (MaKhoa) REFERENCES KHOA(MaKhoa) đảm bảo toàn vẹn tham chiếu.',
      ].join('\n\n'),
    };

    const faithfulBeat: VideoBeat = {
      id: 'beat_1',
      title: 'Tạo bảng SINHVIEN bằng DDL',
      visualMode: 'diagram-2d',
      sourceRef: 'Trang 18',
      sourceAnchor: 'QLSinhVien, CREATE TABLE SINHVIEN',
      diagramLabels: ['QLSinhVien', 'SINHVIEN(MaSV, HoTen, MaKhoa)', 'PRIMARY KEY'],
      focusX: 0.5,
      focusY: 0.45,
      zoomFrom: 1,
      zoomTo: 1.1,
      narration:
        'Trong cơ sở dữ liệu QLSinhVien, ta dùng lệnh DDL CREATE TABLE SINHVIEN với khóa chính MaSV và các cột HoTen, MaKhoa.',
      durationMs: 6000,
      annotations: [],
    };

    const hallucinatedBeat: VideoBeat = {
      id: 'beat_2',
      title: 'Tối ưu 99.8% hiệu năng bảng Orders',
      visualMode: 'diagram-2d',
      diagramLabels: ['CustomerOrders', 'UserProfiles', '99.8%'],
      focusX: 0.5,
      focusY: 0.45,
      zoomFrom: 1,
      zoomTo: 1.1,
      narration:
        'Hệ thống CustomerOrders và UserProfiles giúp tăng tốc truy vấn lên 99.8% nhờ chuẩn hóa BCNF và RedisCache.',
      durationMs: 6000,
      annotations: [],
    };

    const excerpt = extractSourceExcerptForBeat({
      beat: faithfulBeat,
      sourceText: docAsset.extractedText!,
    });
    expect(excerpt).toContain('CREATE TABLE SINHVIEN');
    expect(excerpt).not.toContain('FOREIGN KEY');

    const report = verifyStoryboardGrounding({
      mode: 'strict-source',
      beats: [faithfulBeat, hallucinatedBeat],
      assets: [docAsset],
      sourceLabel: 'HQTCSDL · C2.2',
    });

    expect(report.beats[0].status).toBe('grounded');
    expect(report.beats[0].score).toBeGreaterThanOrEqual(80);
    expect(report.beats[1].status).toBe('review');
    expect(report.beats[1].unmatchedEntities).toEqual(
      expect.arrayContaining(['CustomerOrders', 'UserProfiles', '99.8%']),
    );
  });

  it('preserves full 8-subtask textbook lists (~1,900 chars) without chopping at 820 chars', () => {
    const longListDoc = [
      '[Trang 5]',
      'Bảng 3.1. Phân rã 8 việc con khi viết báo cáo nghiên cứu cộng tác Người – AI:',
      '1. Xác định câu hỏi nghiên cứu và phạm vi đề tài (Người chủ trì — quyết định hướng đi học thuật và tiêu chí đánh giá).',
      '2. Tìm kiếm từ khóa mở rộng và lập danh mục câu hỏi gợi mở ban đầu (AI gợi ý danh mục từ khóa — Người sàng lọc).',
      '3. Đọc bản gốc các bài báo khoa học cốt lõi và ghi chú luận điểm chính (Người trực tiếp kiểm tra dữ liệu nguồn gốc).',
      '4. Tóm tắt sơ bộ cấu trúc chương mục và gom nhóm các quan điểm tương đồng (AI hỗ trợ nháp cấu trúc — Người đối chiếu).',
      '5. Kiểm chứng toàn bộ trích dẫn, tác giả, năm xuất bản và số liệu thực nghiệm (Người bắt buộc xác minh trực tiếp).',
      '6. Viết đoạn nháp diễn giải phần mô tả bối cảnh chung không nhạy cảm (AI soạn nháp — Người biên tập lại giọng văn).',
      '7. Phân tích phản biện, so sánh mâu thuẫn và rút ra kết luận cá nhân của người học (Người chịu trách nhiệm 100%).',
      '8. Rà soát chính tả, định dạng trích dẫn và lập nhật ký công khai mức độ can thiệp của AI trước khi nộp bài.',
      '',
      '[Trang 6]',
      'Mục khác không liên quan đến Bảng 3.1: cấu hình máy chủ dự phòng và quản trị mạng nội bộ.',
    ].join('\n');

    const beat: VideoBeat = {
      id: 'beat_8sub',
      title: 'Phân rã 8 việc con trong cộng tác Người – AI',
      visualMode: 'diagram-2d',
      sourceRef: 'Trang 5',
      sourceAnchor: 'Bảng 3.1, 8 việc con',
      diagramLabels: ['Bảng 3.1', '8 việc con', 'Ranh giới Người – AI'],
      focusX: 0.5,
      focusY: 0.5,
      zoomFrom: 1,
      zoomTo: 1.1,
      narration: 'Hãy xem cách phân rã 8 việc con từ xác định câu hỏi nghiên cứu đến lập nhật ký công khai mức độ can thiệp AI.',
      durationMs: 9000,
      annotations: [],
    };

    const excerpt = extractSourceExcerptForBeat({ beat, sourceText: longListDoc });
    expect(excerpt.length).toBeGreaterThan(1000);
    expect(excerpt).toContain('1. Xác định câu hỏi nghiên cứu');
    expect(excerpt).toContain('8. Rà soát chính tả');
    expect(excerpt).not.toContain('quản trị mạng nội bộ');
  });

  it('auditH5Grounding blocks hallucinated formulas & % stats while passing real BCG stats and ignoring CSS %', () => {
    const pureTheorySource =
      'Quy trình cộng tác Người – AI gồm 6 bước: phân rã nhiệm vụ, phân định ranh giới con người và AI, chọn công cụ phù hợp, viết prompt chuẩn, kiểm chứng đầu ra và chịu trách nhiệm cuối cùng.';

    // 1. Hallucinated KaTeX formula on pure-theory page -> BLOCKED
    const fakeFormulaHtml = `<!DOCTYPE html><html><head><style>.box{width:100%;top:50%;}</style></head><body><div class="dsl-formula-box"><div id="dsl-tex"></div></div><script>MathViz.renderTex('#dsl-tex', "\\\\text{Hiệu suất} = f(\\\\text{Ranh giới} \\\\times \\\\text{Công cụ})", { displayMode: true });</script></body></html>`;
    const formulaAudit = auditH5Grounding({
      html: fakeFormulaHtml,
      dslSpec: {
        template: 'steps-checklist',
        formula: { latex: '\\text{Hiệu suất} = f(\\text{Ranh giới} \\times \\text{Công cụ})' },
      },
      sourceText: pureTheorySource,
      beatNarration: 'Quy trình sáu bước cộng tác người và AI.',
      mode: 'strict-source',
    });
    expect(formulaAudit.ok).toBe(false);
    expect(formulaAudit.violations.some((v) => v.code === 'HALLUCINATED_FORMULA')).toBe(true);

    // 2. Hallucinated visible % stats (65%, 92%) -> BLOCKED
    const fakeStatHtml = `<!DOCTYPE html><html><head><style>.bar{width:100%;opacity:50%;}</style></head><body><div class="h5-stage"><div class="h5-card">Tăng hiệu suất từ 65% lên 92%</div></div></body></html>`;
    const statAudit = auditH5Grounding({
      html: fakeStatHtml,
      sourceText: pureTheorySource,
      beatNarration: 'Quy trình sáu bước giúp làm việc rõ ràng hơn.',
      mode: 'strict-source',
    });
    expect(statAudit.ok).toBe(false);
    expect(statAudit.violations.filter((v) => v.code === 'HALLUCINATED_STAT').map((v) => v.offendingValue)).toEqual(
      expect.arrayContaining(['65%', '92%']),
    );

    // 3. CSS percentages ONLY (width: 100%, top: 50%, offset="100%", transformOrigin: "50% 50%") -> PASS
    const cssOnlyHtml = `<!DOCTYPE html><html><head><style>.stage{width:100%;height:100%;top:50%;left:50%;}</style></head><body><svg><defs><linearGradient><stop offset="0%"/><stop offset="100%"/></linearGradient></defs><text>Sáu bước cộng tác Người – AI</text></svg><script>gsap.to('#a',{transformOrigin:'50% 50%'});</script></body></html>`;
    const cssAudit = auditH5Grounding({
      html: cssOnlyHtml,
      sourceText: pureTheorySource,
      beatNarration: 'Sáu bước cộng tác Người – AI.',
      mode: 'strict-source',
    });
    expect(cssAudit.ok).toBe(true);
    expect(cssAudit.violations).toHaveLength(0);

    // 4. Real BCG stats (including Vietnamese spoken percentages) -> PASS (0 false positives!)
    const bcgSource =
      'Nghiên cứu BCG trên 758 chuyên gia tư vấn cho thấy trong ranh giới năng lực, nhóm dùng AI hoàn thành nhiều hơn 12,2% nhiệm vụ, nhanh hơn hai mươi lăm phẩy một phần trăm và chất lượng cao hơn 40%. Tuy nhiên ngoài ranh giới răng cưa, độ chính xác giảm 19%.';
    const parsedPercents = extractNormalizedPercentages(bcgSource);
    expect(parsedPercents.has('25.1')).toBe(true);
    expect(parsedPercents.has('12.2')).toBe(true);
    expect(parsedPercents.has('40')).toBe(true);
    expect(parsedPercents.has('-19')).toBe(true);

    const realBcgHtml = `<!DOCTYPE html><html><body><div class="h5-stage"><div class="h5-card">Nhanh hơn +25.1% · Chất lượng +40% · Ngoài ranh giới -19% · Nhiệm vụ +12.2%</div></div></body></html>`;
    const bcgAudit = auditH5Grounding({
      html: realBcgHtml,
      dslSpec: {
        template: 'chart-bar',
        unit: '%',
        datasets: [{ label: 'BCG', data: [12.2, 25.1, 40, -19] }],
      },
      sourceText: bcgSource,
      beatNarration: 'Nhóm dùng AI nhanh hơn 25,1 phần trăm và tăng chất lượng 40 phần trăm, nhưng ngoài ranh giới giảm 19 phần trăm.',
      mode: 'strict-source',
    });
    expect(bcgAudit.ok).toBe(true);
    expect(bcgAudit.violations).toHaveLength(0);

    // 4a. Percentage tables with "(%)" column headers and bare numeric cells (e.g. "NH5: (12.0, 1.9), NH8: (18.5, 1.5)") -> PASS (0 false-positive HALLUCINATED_STAT!)
    const pctTableSource =
      'DỮ LIỆU PHÂN TÁN 12 NGÂN HÀNG: TĂNG TRƯỞNG TÍN DỤNG X (%) VS NỢ XẤU NPL Y (%):\n' +
      'NH1: (-3.0, 4.4), NH5: (12.0, 1.9), NH8: (18.5, 1.5), NH12: (27.5, 4.6).';
    const pctTableParsed = extractNormalizedPercentages(pctTableSource);
    expect(pctTableParsed.has('-3')).toBe(true);
    expect(pctTableParsed.has('12')).toBe(true);
    expect(pctTableParsed.has('18.5')).toBe(true);
    expect(pctTableParsed.has('1.9')).toBe(true);
    const pctTableAudit = auditH5Grounding({
      html: '<!DOCTYPE html><html><body><div class="h5-stage"><div>Vùng lành mạnh 12% đến 18,5% giữ NPL từ 1,5% đến 1,9%</div></div></body></html>',
      sourceText: pctTableSource,
      beatNarration: 'Vùng tăng trưởng mười hai đến mười tám phần trăm giữ nợ xấu đáy một phẩy năm phần trăm.',
      mode: 'strict-source',
    });
    expect(pctTableAudit.ok).toBe(true);
    expect(pctTableAudit.violations).toHaveLength(0);

    // 4b. Synthetic baseline scores ("100 điểm" vs "81 điểm") invented when textbook only says "-19 điểm %" MUST be flagged
    const syntheticScoreAudit = auditH5Grounding({
      html: '<html><body><canvas></canvas></body></html>',
      dslSpec: {
        template: 'chart-bar',
        title: 'Cạm bẫy ngoài biên giới',
        chartTitle: 'Điểm số',
        labels: ['Không dùng AI', 'Dùng AI ngoài biên'],
        unit: 'điểm',
        datasets: [{ label: 'Điểm', data: [100, 81] }],
      },
      sourceText: bcgSource,
      beatNarration: 'Ngoài ranh giới, xác suất đúng giảm 19 điểm phần trăm so với nhóm không dùng AI.',
      mode: 'strict-source',
    });
    expect(syntheticScoreAudit.ok).toBe(false);
    expect(syntheticScoreAudit.violations.some((v) => v.code === 'HALLUCINATED_STAT')).toBe(true);

    // 5. Real math formula from textbook passes, while pseudo-formula on arithmetic page is still caught
    const mathSource = 'Chỉ số hiệu quả chi phí được tính bằng công thức CPI = EV / AC trong quản lý dự án.';
    const realFormulaHtml = `<!DOCTYPE html><html><body><div id="dsl-tex"></div><script>MathViz.renderTex('#dsl-tex', "CPI = \\\\frac{EV}{AC}", { displayMode: true });</script></body></html>`;
    expect(
      auditH5Grounding({
        html: realFormulaHtml,
        sourceText: mathSource,
        mode: 'strict-source',
      }).ok,
    ).toBe(true);

    const arithmeticOnlySource = 'Ví dụ lỗi tính toán: 1.200 × 32.000 = 38.400.000 đ.';
    expect(
      auditH5Grounding({
        html: fakeFormulaHtml,
        sourceText: arithmeticOnlySource,
        mode: 'strict-source',
      }).ok,
    ).toBe(false);
  });

  it('injects strict-source grounding guardrails into Scene DSL system prompt and Closing Outro user prompt', () => {
    const strictDslPrompt = buildSceneDslSystemPrompt('strict-source');
    expect(strictDslPrompt).toContain('KHÓA 100% NGUYÊN BẢN TÀI LIỆU');
    expect(strictDslPrompt).toContain('TUYỆT ĐỐI CẤM điền trường "formula"');

    const closingPrompt = buildH5UserPrompt({
      domain: 'Công nghệ Thông tin',
      projectTitle: 'TNAIM · C3.1 — Quy trình sáu bước cộng tác Người – AI',
      aspectRatio: '16:9',
      groundingMode: 'strict-source',
      sourceExcerpt: 'Sáu bước cộng tác Người – AI và nghiên cứu BCG 758 chuyên gia.',
      beatIndex: 15,
      totalBeats: 16,
      beat: {
        id: 'beat_16',
        title: 'Tổng kết và cầu nối sang Tập C3.2',
        visualMode: 'diagram-2d',
        sourceRef: 'Trang 1–11',
        sourceAnchor: '6 bước cộng tác, C3.2 Kỹ thuật Prompt',
        diagramLabels: ['6 bước', 'BCG', 'C3.2 Kỹ thuật Prompt'],
        focusX: 0.5,
        focusY: 0.5,
        zoomFrom: 1,
        zoomTo: 1.1,
        narration: 'Tóm lại hãy áp dụng đúng sáu bước cộng tác Người – AI và đón xem tập C3.2 Kỹ thuật Prompt.',
        durationMs: 7000,
        annotations: [],
      },
    });
    expect(closingPrompt).toContain('KHÓA ĐỒ HỌA BÁM SÁT 100% GIÁO TRÌNH');
    expect(closingPrompt).toContain('Sáu bước cộng tác Người – AI và nghiên cứu BCG 758 chuyên gia.');
  });
});

describe('Zero-Token Textbook Outline Parser & Series Continuity', () => {
  it('parses chapters, skips TOC pages, supports split/merge & prompt matching', () => {
    const sampleBook = [
      '[Trang 1]\nMỤC LỤC\nCHƯƠNG 1. GIỚI THIỆU CSDL 4\nI. CƠ SỞ DỮ LIỆU 4\nII. HỆ QUẢN TRỊ CSDL 6\nCHƯƠNG 2. NGÔN NGỮ SQL 8\nI. DDL 8\nII. DML 10',
      '[Trang 4]\nCHƯƠNG 1. GIỚI THIỆU VỀ HQTCSDL\nI. CƠ SỞ DỮ LIỆU (DATABASE)\nCơ sở dữ liệu là tập hợp các dữ liệu có liên quan với nhau và được lưu trữ có tổ chức.',
      '[Trang 5]\nVí dụ lược đồ QLSinhVien lưu thông tin sinh viên và môn học.',
      '[Trang 6]\nII. HỆ QUẢN TRỊ CSDL (DBMS)\nHệ quản trị CSDL cho phép định nghĩa, xây dựng và thao tác trên CSDL theo kiến trúc 3 mức ANSI-SPARC.',
      '[Trang 7]\nIII. GIỚI THIỆU SQL SERVER\nSQL Server là hệ quản trị CSDL quan hệ của Microsoft.',
      '[Trang 8]\nCHƯƠNG 2. NGÔN NGỮ TRUY VẤN DỮ LIỆU\nI. NGÔN NGỮ ĐỊNH NGHĨA DỮ LIỆU (DDL)\nDùng CREATE TABLE để tạo bảng SINHVIEN trong QLSinhVien.',
      '[Trang 10]\nII. NGÔN NGỮ THAO TÁC DỮ LIỆU (DML)\n1. Lệnh INSERT, UPDATE, DELETE\n' +
        'Thêm sửa xóa dòng dữ liệu trong bảng SINHVIEN. '.repeat(45),
      '[Trang 12]\n2. Câu lệnh SELECT và JOIN\n' +
        'Truy vấn dữ liệu từ QLSinhVien bằng SELECT, WHERE, GROUP BY, INNER JOIN. '.repeat(45),
    ].join('\n\n');

    const parsed = parseTextbookOutline({
      sourceFileId: 'src_1',
      sourceFileName: '1.Bai_giang_HE_QT_CSDL.pdf',
      extractedText: sampleBook,
    });

    expect(parsed.isMultiChapter).toBe(true);
    expect(parsed.skippedTocUnits).toBe(1);
    expect(parsed.chapters.length).toBe(2);
    expect(parsed.chapters[0].sections.length).toBe(3);
    expect(parsed.chapters[1].sections.length).toBe(2);
    expect(parsed.chapters[0].sections[0].rawTextSlice).toContain('QLSinhVien');
    expect(parsed.chapters[0].sections[0].rawTextSlice).not.toContain('CREATE TABLE');

    // Test Split on long DML section
    const dmlSec = parsed.chapters[1].sections[1];
    const splitPair = splitTextbookSection(dmlSec, parsed.shortCode);
    expect(splitPair).not.toBeNull();
    expect(splitPair![0].rawTextSlice).toContain('INSERT');
    expect(splitPair![1].rawTextSlice).toContain('SELECT');

    // Test Merge on 2 short Chapter 1 sections
    const merged = mergeTextbookSections(
      [parsed.chapters[0].sections[1], parsed.chapters[0].sections[2]],
      parsed.shortCode,
    );
    expect(merged).not.toBeNull();
    expect(merged!.rawTextSlice).toContain('ANSI-SPARC');
    expect(merged!.rawTextSlice).toContain('SQL Server');

    // Test Natural-Language Prompt Matching & Series Continuity Block
    const mockSeries: TextbookSeries = {
      id: 'ser_1',
      title: parsed.detectedTitle,
      shortCode: parsed.shortCode,
      domain: 'Công nghệ Thông tin',
      sources: [],
      chapters: parsed.chapters,
      imageAssets: [],
      memory: {
        completedEpisodes: [
          {
            sectionId: parsed.chapters[0].sections[0].id,
            episodeCode: 'C1.1',
            videoTitle: parsed.chapters[0].sections[0].suggestedVideoTitle,
            projectId: 'proj_1',
            pageRange: 'tr. 4–5',
            coveredConcepts: ['Khái niệm Cơ sở dữ liệu', 'Lược đồ QLSinhVien'],
            runningExamples: ['QLSinhVien'],
            completedAt: new Date().toISOString(),
          },
        ],
        runningSchemas: parsed.runningSchemas,
        glossaryTerms: [],
        toneNote: '',
      },
      visualDefaults: {},
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const matched = matchSectionFromPrompt(mockSeries, 'Làm tiếp Chương 2 phần SELECT và JOIN');
    expect(matched?.id).toBe(dmlSec.id);

    const continuity = buildSeriesContinuityBlock({
      series: mockSeries,
      currentSection: parsed.chapters[0].sections[1],
      nextSection: parsed.chapters[0].sections[2],
    });
    expect(continuity).toContain('C1.1');
    expect(continuity).toContain('QLSinhVien');
    expect(continuity).toContain('C1.3');
  });

  it('accurately parses the real 145-page SQL Server textbook PDF into 6 Chapters + Appendix 1', async () => {
    if (!fs.existsSync(REAL_SQL_PDF_PATH)) return;
    const buffer = fs.readFileSync(REAL_SQL_PDF_PATH);
    const assets = await ingestUploadedFile({
      name: '1.Bai_giang_HE_QT_CSDL-Cuong-v3.pdf',
      mimeType: 'application/pdf',
      buffer,
    });
    const doc = assets.find((a) => a.kind === 'document');
    expect(doc?.extractedText?.length).toBeGreaterThan(100_000);

    const parsed = parseTextbookOutline({
      sourceFileId: doc!.id,
      sourceFileName: doc!.name,
      extractedText: doc!.extractedText!,
    });

    expect(parsed.isMultiChapter).toBe(true);
    expect(parsed.skippedTocUnits).toBeGreaterThanOrEqual(6);
    // 6 Chapters + Phụ lục 1 = 7 chapters
    expect(parsed.chapters.length).toBe(7);
    expect(parsed.chapters[0].codeLabel).toBe('Chương 1');
    expect(parsed.chapters[0].sections.length).toBe(4);
    expect(parsed.chapters[2].codeLabel).toBe('Chương 3');
    expect(parsed.chapters[2].sections.length).toBe(6);
    expect(parsed.chapters[6].codeLabel).toBe('Phụ lục 1');

    // Verify Chapter 1 Part 1 slice stays strictly in pages 8–10 with ZERO bleed from Chapter 3 Trigger
    const c1p1 = parsed.chapters[0].sections[0];
    expect(c1p1.pageStart).toBe(8);
    expect(c1p1.pageEnd).toBeLessThanOrEqual(11);
    expect(c1p1.rawTextSlice).not.toContain('CREATE TRIGGER');

    // Verify shared-page image leakage prevention: C1.4 starts mid-page 15 below C1.3's figure, so C1.3 owns Page 15's figure and C1.4 gets 0 leaked images!
    const c1p3 = parsed.chapters[0].sections[2];
    const c1p4 = parsed.chapters[0].sections[3];
    expect(c1p4.imageAssetIds.every((id) => !c1p3.imageAssetIds.includes(id))).toBe(true);
  }, 20_000);

  it('rejects learning-outcome codes (3.1 · 5.3 MT3.3) and currency calculations (1.200 × 32.000 đ) and supports AI semantic anchor slicing', () => {
    const aiM3Sample = [
      '[Mục 1]\nCHƯƠNG 3: Cộng tác người – AI trong học tập, nghiên cứu và công việc\nBảng chuẩn đầu ra\n3.1 · 5.3\nMT3.3 Vận hành quy trình cộng tác người – AI có kiểm chứng\n3.2 · 5.3\nMT3.4 Phát hiện hiện tượng trôi nghĩa\n1.2 · 3.2\nMT3.5 Phân biệt các mức can thiệp AI',
      '[Mục 2]\nNguyên tắc cốt lõi khi cộng tác với AI.\n' + 'Con người chịu trách nhiệm cuối cùng về mọi sản phẩm nộp dưới tên mình. '.repeat(25),
      '[Mục 5]\n3.1. QUY TRÌNH CỘNG TÁC NGƯỜI – AI\n3.1.1. Sáu bước\n' + 'Phân rã nhiệm vụ và quyết định ranh giới con người – AI rõ ràng. '.repeat(35),
      '[Mục 12]\n3.2. KỸ THUẬT PROMPT\n3.2.1. Năm thành tố\n' + 'Một prompt tốt nêu rõ vai trò, ngữ cảnh, ràng buộc và định dạng đầu ra. '.repeat(25),
      '[Mục 15]\nVí dụ lỗi ảo giác tính toán:\n1.200 × 32.000 = 38.400.000 đ\nSai phép nhân dẫn đến lợi nhuận gộp sai.\n' + 'Kiểm chứng từng bước trung gian khi dùng AI tính toán. '.repeat(25),
      '[Mục 20]\n3.3. AI HỖ TRỢ ĐỌC VÀ TỔNG HỢP TÀI LIỆU\n' + 'Đọc đối chiếu nguồn gốc để phát hiện hiện tượng trôi nghĩa. '.repeat(30),
    ].join('\n\n');

    // 1. Hardened Offline Parser rejects all fake headings (3.1 · 5.3, 1.200 × 32.000 đ)
    const offline = parseTextbookOutline({
      sourceFileId: 'src_aim3',
      sourceFileName: 'TapBaiGiang_NangLucSo_AI_M3.docx',
      extractedText: aiM3Sample,
    });
    expect(offline.chapters.length).toBe(1);
    const titles = offline.chapters[0].sections.map((s) => s.title);
    expect(titles.some((t) => t.includes('5.3') || t.includes('32.000') || t.startsWith('·') || t.startsWith('×'))).toBe(false);
    expect(titles.some((t) => /Quy trình cộng tác/i.test(t))).toBe(true);
    expect(titles.some((t) => /Kỹ thuật prompt/i.test(t))).toBe(true);
    expect(titles.some((t) => /AI hỗ trợ đọc/i.test(t))).toBe(true);
    // Currency example stays INSIDE 3.2 Kỹ thuật prompt instead of splitting into a bogus section!
    const promptSec = offline.chapters[0].sections.find((s) => /Kỹ thuật prompt/i.test(s.title));
    expect(promptSec?.rawTextSlice).toContain('38.400.000');

    // 2. Structure map + AI Semantic Anchor Slicer extracts 100% verbatim text
    const struct = buildDocumentStructureMap(aiM3Sample);
    expect(struct.totalUnits).toBe(6);
    expect(struct.mapText).toContain('[Mục 5');
    expect(struct.mapText).toContain('3.1. QUY TRÌNH CỘNG TÁC NGƯỜI – AI');

    const aiSliced = sliceTextbookBySemanticPlan({
      sourceFileId: 'src_aim3',
      sourceFileName: 'TapBaiGiang_NangLucSo_AI_M3.docx',
      extractedText: aiM3Sample,
      plan: {
        detectedTitle: 'Năng Lực Số & Cộng Tác AI (M3)',
        shortCode: 'NLSAI',
        chapters: [
          {
            codeLabel: 'Chương 3',
            title: 'Cộng tác người – AI trong học tập, nghiên cứu và công việc',
            sections: [
              {
                episodeCode: 'C3.1',
                title: 'Quy trình cộng tác người – AI',
                pageStart: 5,
                pageEnd: 11,
                startAnchor: '3.1. QUY TRÌNH CỘNG TÁC NGƯỜI – AI',
              },
              {
                episodeCode: 'C3.2',
                title: 'Kỹ thuật Prompt và kiểm chứng tính toán',
                pageStart: 12,
                pageEnd: 19,
                startAnchor: '3.2. KỸ THUẬT PROMPT',
              },
              {
                episodeCode: 'C3.3',
                title: 'AI hỗ trợ đọc và tổng hợp tài liệu',
                pageStart: 20,
                pageEnd: 20,
                startAnchor: '3.3. AI HỖ TRỢ ĐỌC VÀ TỔNG HỢP TÀI LIỆU',
              },
            ],
          },
        ],
      },
    });
    expect(aiSliced.chapters[0].sections.length).toBe(3);
    expect(aiSliced.chapters[0].sections[0].rawTextSlice).toContain('3.1.1. Sáu bước');
    expect(aiSliced.chapters[0].sections[1].rawTextSlice).toContain('38.400.000');
    expect(aiSliced.chapters[0].sections[2].rawTextSlice).toContain('trôi nghĩa');
  });
});
