import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import {
  auditH5TruthChecks,
  auditNarrationVisualSync,
  auditPercentageBreakdown,
  auditQuizConsistency,
  auditSlideArithmetic,
  auditTAccountTotals,
  buildProjectTruthAudit,
} from '@/core/truth-audit';
import { ingestUploadedFile } from '@/server/document-ingestor';
import {
  extractFactQueryKeywords,
  extractVerifiedQuantities,
  formatFactSheetPromptBlock,
} from '@/server/fact-sheet-grounder';
import { inspectLectureContent } from '@/server/lecture-preflight';
import { createStarterReelProject } from '@/core/video-dsl';

describe('Truth-First Teaching Engine (Layers 1, 2 & 3)', () => {
  it('checks complete counted areas without confusing a nearby step number with a multiplier', () => {
    for (const [input,expected] of [
      ['2 đoạn 6 m × 1,5 m = 18 m²',18],
      ['3 đoạn ngắn 5 cm &times; 2 cm = 30 cm²',30],
      ['Bước 2 · 6 m × 1,5 m = 9 m²',9],
    ] as const) {
      const result=auditSlideArithmetic(input);
      expect(result.issues).toEqual([]);
      expect(result.checks.map(c=>c.computed)).toEqual([expected]);
    }
    expect(auditSlideArithmetic('2 đoạn 6 m × 1,5 m = 9 m²').issues[0]?.code).toBe('MATH_MISMATCH');
  });

  it('Layer 1A: ingests Vietnamese semicolon CSV and binary XLSX spreadsheets with 100% exact numeric summaries', async () => {
    const csvBuf = Buffer.from(
      '\uFEFFTháng;Giá phòng ADR (triệu);Công suất (%);RevPAR (triệu)\nTháng 1;1,5;80;1,2\nTháng 2;2,0;75;1,5\nTháng 3;1,8;50;0,9\n',
      'utf8',
    );
    const csvAssets = await ingestUploadedFile({
      name: 'doanh_thu_khach_san_2026.csv',
      mimeType: 'text/csv',
      buffer: csvBuf,
    });
    expect(csvAssets).toHaveLength(1);
    expect(csvAssets[0].name).toContain('Bảng dữ liệu thật · 3 dòng');
    expect(csvAssets[0].extractedText).toContain('| Tháng 1 | 1,5 | 80 | 1,2 |');
    expect(csvAssets[0].extractedText).toContain('RevPAR (triệu): Tổng=3.6, TB=1.2, Min=0.9, Max=1.5');

    // Build a genuine minimal binary .xlsx workbook using JSZip (shared strings + sparse cell refs + numeric values)
    const zip = new JSZip();
    zip.file(
      'xl/workbook.xml',
      `<?xml version="1.0"?><workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="KhachSan" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    );
    zip.file(
      'xl/_rels/workbook.xml.rels',
      `<?xml version="1.0"?><Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>`,
    );
    zip.file(
      'xl/sharedStrings.xml',
      `<?xml version="1.0"?><sst><si><t>Chi nhánh</t></si><si><t>Số phòng</t></si><si><t>Hội An</t></si><si><t>Đà Nẵng</t></si></sst>`,
    );
    zip.file(
      'xl/worksheets/sheet1.xml',
      `<?xml version="1.0"?><worksheet><sheetData>
        <row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c></row>
        <row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2"><v>40</v></c></row>
        <row r="3"><c r="A3" t="s"><v>3</v></c><c r="B3"><v>60</v></c></row>
      </sheetData></worksheet>`,
    );
    const xlsxBuf = await zip.generateAsync({ type: 'nodebuffer' });
    const xlsxAssets = await ingestUploadedFile({
      name: 'he_thong_phong.xlsx',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer: xlsxBuf,
    });
    expect(xlsxAssets).toHaveLength(1);
    expect(xlsxAssets[0].name).toContain('Excel dữ liệu thật · 1 sheet · 2 dòng');
    expect(xlsxAssets[0].extractedText).toContain('Sheet "KhachSan"');
    expect(xlsxAssets[0].extractedText).toContain('| Hội An | 40 |');
    expect(xlsxAssets[0].extractedText).toContain('Số phòng: Tổng=100, TB=50, Min=40, Max=60');
  });

  it('Layer 1B: cleans query keywords and formats Verified Fact Sheet contract cleanly', () => {
    const q = extractFactQueryKeywords(
      'Soạn bài giảng ngắn gọn, sinh động về Di sản Phố cổ Hội An: kiến trúc nhà cổ và RevPAR',
      'Du lịch',
    );
    expect(q).toContain('Hội An');
    expect(q.toLowerCase()).not.toContain('soạn');

    const nums = extractVerifiedQuantities('Phố cổ Hội An được UNESCO công nhận năm 1999 với hơn 1.000 di tích và cách Đà Nẵng 30 km.');
    expect(nums).toContain('năm 1999');
    expect(nums).toContain('30 km');

    const block = formatFactSheetPromptBlock([
      {
        title: 'Phố cổ Hội An',
        url: 'https://vi.wikipedia.org/wiki/Ph%E1%BB%91_c%E1%BB%95_H%E1%BB%99i_An',
        lang: 'vi',
        summary: 'Đô thị cổ được UNESCO công nhận di sản thế giới năm 1999.',
        keyNumbers: ['năm 1999'],
        sourceLabel: 'Wikipedia (VI): Phố cổ Hội An',
      },
    ]);
    expect(block).toContain('TRUTH-FIRST DATA CONTRACT');
    expect(block).toContain('Ví dụ minh họa');
    expect(block).toContain('Wikipedia (VI): Phố cổ Hội An');
  });

  it('Layer 2A: catches wrong arithmetic on slides while respecting SI prefixes, Vietnamese decimals, and chained formulas', () => {
    const valid = auditSlideArithmetic(
      'Ví dụ minh họa: 1,5 triệu × 80% = 1,2 triệu/đêm. Mạch điện: 24 V / 12 kΩ = 2 mA. Làm tròn: 100 / 3 = 33,3%. Biểu thức nối tiếp: 1 + 2 × 3 = 7. Phương trình: 2x + 3y = 10.',
    );
    expect(valid.issues).toHaveLength(0);
    expect(valid.checks.length).toBeGreaterThanOrEqual(3);
    expect(valid.checks.every((c) => c.ok)).toBe(true);

    const broken = auditSlideArithmetic(
      'RevPAR tính sai: 1,5 triệu × 80% = 1,5 triệu/đêm. Định luật Ohm sai: 24 V / 12 Ω = 4 A. Cộng sai: 40 + 35 = 85.',
    );
    expect(broken.issues.filter((i) => i.code === 'MATH_MISMATCH')).toHaveLength(3);
  });

  it('Layer 2B: catches broken percentage pie charts, unbalanced T-accounts, and contradictory quiz answers', () => {
    const badPie = `<script>EChartsViz.pie('#c', { unit: '%', data: [{ name: 'A', value: 60 }, { name: 'B', value: 40 }, { name: 'C', value: 25 }] });</script>`;
    expect(auditPercentageBreakdown(badPie).some((i) => i.code === 'PERCENTAGE_SUM_MISMATCH')).toBe(true);

    const goodPie = `<script>EChartsViz.pie('#c', { unit: '%', data: [{ name: 'A', value: 50 }, { name: 'B', value: 30 }, { name: 'C', value: 20 }] });</script>`;
    expect(auditPercentageBreakdown(goodPie)).toHaveLength(0);

    const badLedger = `<script>FinanceViz.tAccountLedger('#t', { balanced: true, debits: [{ label: 'Tiền', amount: 120 }], credits: [{ label: 'Vốn', amount: 100 }] });</script>`;
    expect(auditTAccountTotals(badLedger).some((i) => i.code === 'LEDGER_IMBALANCE')).toBe(true);

    const badQuiz = `<div><button data-learning-choice data-correct="true">A. 1,2 triệu</button><button data-learning-choice>B. 1,5 triệu</button><div data-learning-answer>Đáp án đúng: B vì ADR = 1,5</div></div>`;
    expect(auditQuizConsistency(badQuiz).some((i) => i.code === 'QUIZ_ANSWER_MISMATCH')).toBe(true);

    const goodQuiz = `<div><button data-learning-choice data-correct="true">A. 1,2 triệu</button><button data-learning-choice>B. 1,5 triệu</button><div data-learning-answer>Đáp án đúng: A vì 1,5 × 80% = 1,2 triệu</div></div>`;
    expect(auditQuizConsistency(goodQuiz)).toHaveLength(0);
  });

  it('Layer 2C: catches 1-vs-1 TTS narration <-> H5 visual numeric contradictions without false positives on multi-value tables', () => {
    const mismatch = auditNarrationVisualSync(
      'Khách sạn đạt công suất phòng 80% trong mùa cao điểm.',
      'Công suất phòng hiện tại: 65%',
    );
    expect(mismatch.some((i) => i.code === 'NARRATION_VISUAL_MISMATCH')).toBe(true);

    // Multi-value table containing 80% among others must NOT false-positive
    const okTable = auditNarrationVisualSync(
      'Khách sạn đạt công suất phòng 80% trong mùa cao điểm.',
      'Tháng thấp điểm 45% · Tháng trung bình 65% · Mùa cao điểm 80%',
    );
    expect(okTable).toHaveLength(0);

    // Complement pair (80% occupied vs 20% vacant) must NOT false-positive
    const okComp = auditNarrationVisualSync('Tỷ lệ lấp đầy đạt 80%.', 'Phòng còn trống: 20%');
    expect(okComp).toHaveLength(0);
  });

  it('Layer 3: surfaces Teacher 3-Second Fact Check provenance and blocks preflight export on MATH_MISMATCH', () => {
    const base = createStarterReelProject();
    const project = {
      ...base,
      groundingMode: 'open-knowledge' as const,
      assets: [
        {
          id: 'factsheet_1',
          name: 'Nguồn tra cứu thực tế (Phố cổ Hội An)',
          kind: 'document' as const,
          mimeType: 'text/x-verified-factsheet',
          extractedText: '[Nguồn 1 · Wikipedia (VI): Phố cổ Hội An]\nCông nhận năm 1999.',
          sizeBytes: 90,
        },
      ],
      beats: [
        {
          ...base.beats[0],
          id: 'b1',
          title: 'Kiểm tra phép tính RevPAR',
          visualMode: 'h5-scene' as const,
          narration: 'Ví dụ minh họa: giá phòng 1,5 triệu nhân 80% bằng 1,2 triệu mỗi đêm.',
          h5Html: `<div class="h5-stage"><h1>Ví dụ minh họa</h1><p>1,5 triệu × 80% = 1,5 triệu/đêm</p></div>`,
        },
      ],
    };

    const summary = buildProjectTruthAudit(project);
    expect(summary.errorCount).toBe(1);
    expect(summary.beats[0].provenance).toBe('illustrative-example');
    expect(summary.beats[0].arithmeticChecks[0]?.ok).toBe(false);

    // Preflight MUST block export/review when MATH_MISMATCH exists (and stay in open-knowledge mode despite factsheet asset!)
    const preflightIssues = inspectLectureContent(project, false);
    expect(preflightIssues.some((i) => i.code === 'MATH_MISMATCH')).toBe(true);
    expect(preflightIssues.some((i) => i.code === 'SOURCE_REVIEW')).toBe(false);

    // Fixing arithmetic clears MATH_MISMATCH cleanly
    const fixedHtml = auditH5TruthChecks({
      html: `<div class="h5-stage"><h1>Ví dụ minh họa</h1><p>1,5 triệu × 80% = 1,2 triệu/đêm</p></div>`,
      narration: project.beats[0].narration,
    });
    expect(fixedHtml.issues).toHaveLength(0);
  });
});

it('normalizes length units before comparing drawings, physical lengths and ratios',()=>{
  for (const [expr,computed] of [
    ['16 cm × 50 = 8 m',8],['10 cm × 50 = 5 m',5],['8 m / 50 = 16 cm',16],
    ['2 m + 50 cm = 250 cm',250],['30 mm / 1 m = 3%',3],['2 × 5 cm = 100 mm',100],
  ] as const) {
    expect(auditSlideArithmetic(expr).checks).toMatchObject([{computed,ok:true}]);
  }
  for(const expr of ['16 cm × 50 = 800 m','10 cm × 50 = 50 m','2 m + 50 cm = 52 cm','30 mm / 1 m = 30%'])
    expect(auditSlideArithmetic(expr).issues).toMatchObject([{code:'MATH_MISMATCH'}]);
});

it('checks a complete scalar balance including the two minus spellings on diagram labels',()=>{
  for(const op of ['-', '−', '&minus;']){
    const expr='Kiểm tra quanh B: 12 × 4 '+op+' 8 × 6 = ';
    expect(auditSlideArithmetic(expr+'0 kN·m').checks).toMatchObject([{computed:0,ok:true}]);
    expect(auditSlideArithmetic(expr+'48 kN·m').issues).toMatchObject([{code:'MATH_MISMATCH'}]);
  }
  expect(auditSlideArithmetic('8 + 4 - 12 = 0 kN').checks).toMatchObject([{computed:0,ok:true}]);
  expect(auditSlideArithmetic('20 - 3 × 8 = -4').checks).toMatchObject([{computed:-4,ok:true}]);
  expect(auditSlideArithmetic('8 × 6 = 0').issues).toHaveLength(1);
});

it('compares complete expressions with a single numeric convention',()=>{
  for(const expr of ['169 + 7.056 = 7.225','0.125 + 1.125 = 1.25','0,125 + 1,125 = 1,25',
    '60 + 40 × 2 = 140 km','0.125 + 1.125 × 2 = 2.375','1,200.5 + 0.5 = 1,201'])
    expect(auditSlideArithmetic(expr).checks,expr).toMatchObject([{ok:true}]);
  for(const expr of ['169 + 7.056 = 7.226','169 + 7.056 = 7.500','0.125 + 1.125 = 1.5','40 × 2 = 140 km','60 + 40 × 2 = 80 km'])
    expect(auditSlideArithmetic(expr).issues,expr).toMatchObject([{code:'MATH_MISMATCH'}]);
});

it('preserves the initial offset before an annotated product in slide labels',()=>{
  expect(auditSlideArithmetic('Xe B: mốc 60 + đi 40×2 = 140 km').checks).toMatchObject([{computed:140,ok:true}]);
  expect(auditSlideArithmetic('Mốc 30 + đi thêm 15 × 3 = 45 km').checks).toMatchObject([{computed:75,ok:false}]);
  expect(auditSlideArithmetic('Mốc 60. Đi 40×2 = 140 km').issues).toHaveLength(1);
});
