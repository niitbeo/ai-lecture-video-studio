import { expect, it } from 'vitest';
import { createStarterReelProject, sanitizeBeats } from '@/core/video-dsl';
import { inspectLectureContent } from './lecture-preflight';

it('checks the narration and slide against the cited page, even when the wrong values appear elsewhere', () => {
  const base = createStarterReelProject();
  const assets = [
    {
      id: 'manual', name: 'Bài tập điện', kind: 'document' as const, mimeType: 'application/pdf', sizeBytes: 250,
      extractedText: '[Trang 1]\nDùng điện áp 6 V. I = U / R.\n\n[Trang 2]\nDùng điện áp 12 V. P = U * I.',
    },
    {
      id: 'slides', name: 'Bài khác', kind: 'slide' as const, mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', sizeBytes: 200,
      extractedText: '[Slide 1]\nDùng điện áp 12 V. P = U * I.',
    },
  ];
  const beat = {
    ...base.beats[0], title: 'Dùng điện áp', sourceRef: 'Trang 1', sourceAnchor: 'điện áp',
    visualMode: 'h5-scene' as const, diagramLabels: [], narration: 'Dùng điện áp 6 V.',
    h5Html: '<p>Dùng điện áp 6 V.</p><p>\\(I = U / R\\)</p>',
  };
  const project = {...base, assets, beats: [beat], groundingMode: 'strict-source' as const};
  expect(inspectLectureContent(project, false)).toEqual([]);

  const wrongSlide = {...beat, h5Html: '<p>Dùng điện áp 12 V.</p><p>\\(P = U * I\\)</p>'};
  const slideIssues = inspectLectureContent({...project, beats:[wrongSlide]}, false);
  expect(slideIssues.some(issue => issue.code === 'SOURCE_CONTRADICTION' && issue.message.includes('12 v'))).toBe(true);
  expect(slideIssues.some(issue => issue.code === 'HALLUCINATED_FORMULA')).toBe(true);

  const wrongNarration = {...beat, narration: 'Dùng điện áp 12 V.'};
  expect(inspectLectureContent({...project, beats:[wrongNarration]}, false)).toEqual(expect.arrayContaining([
    expect.objectContaining({code:'SOURCE_REVIEW', message:expect.stringContaining('12 v')}),
  ]));
  const correctlyCited = {...wrongSlide, sourceRef:'Trang 2', narration:'Dùng điện áp 12 V.'};
  expect(inspectLectureContent({...project, beats:[correctlyCited]}, false)).toEqual([]);
});

import { scopeSourceAssets, sourceClaimIssues } from '@/core/source-validation';
import { excerptOccursInSource, resolveBeatSource } from '@/core/source-grounding';
import { observeTeachingOutput } from '@/core/teaching-design';

const document = (name: string, extractedText: string) => ({
  id:name, name, extractedText, kind:'document' as const, sizeBytes:100, mimeType:'application/pdf',
});
const books = [
  document('Cơ học 2026.pdf','[Trang 1]\nTốc độ trung bình. v = d / t.\n[Trang 2]\nChu vi.\n[Trang 3]\nĐộng lượng.'),
  document('Hình học.pdf','[Trang 1]\nDiện tích. S = a * b.\n[Trang 2]\nKhối lượng riêng.'),
];
it('preserves the association of each filename and its page list in narration, H5, and the prompt', () => {
  const sourceRef = 'Cơ học 2026.pdf (Trang 1, 3) và Hình học.pdf (Trang 2)';
  const beat = {...createStarterReelProject().beats[0], title:'Tốc độ trung bình', narration:'Tốc độ trung bình.', sourceAnchor:'Tốc độ trung bình',sourceRef, sourceExcerpt:'Diện tích. '.repeat(120), diagramLabels:[], visualMode:'h5-scene' as const};
  const expected = '[Trang 1]\nTốc độ trung bình. v = d / t.\n\n[Trang 3]\nĐộng lượng.\n\n[Trang 2]\nKhối lượng riêng.';
  expect(resolveBeatSource(books,beat)).toEqual({sourceExcerpt:expected,fullSourceText:expected,issues:[]});
  const base={...createStarterReelProject(), assets:books, groundingMode:'strict-source' as const};
  const inspect = (formula:string) => inspectLectureContent({...base,beats:[{...beat,sourceExcerpt:expected,h5Html:'<p>\\('+formula+'\\)</p>'}]}, false);
  expect(inspect('v = d / t')).toEqual([]);
  expect(inspect('S = a * b')).toEqual(expect.arrayContaining([expect.objectContaining({code:'HALLUCINATED_FORMULA'})]));
});
it('rejects a missing filename or ambiguous page and accepts a unique legacy page or slide', () => {
  for (const ref of ['Tệp nhầm.pdf (Trang 1)','Trang 1','Hình học.pdf (Trang 2) và Sai.pdf (Trang 1)','Cơ học 2026.pdf (Trang 15)']) {
    expect(scopeSourceAssets(books,ref).issues.length).toBeGreaterThan(0);
    expect(scopeSourceAssets(books,ref).text).toBe('');
  }
  for (const [display, ref, text, expected] of [
    ['Tài liệu.pdf (2 trang PDF)','Tài liệu.pdf (Trang 2)','[Trang 1] là một\n[Trang 2] là hai','[Trang 2] là hai'],
    ['Đề.pptx (2 slides)','Đề.pptx (Slide 1)','[Slide 1] mở đầu\n[Slide 2] ví dụ','[Slide 1] mở đầu'],
  ]) expect(scopeSourceAssets([document(display,text)],ref)).toEqual({text:expected,issues:[]});
  expect(scopeSourceAssets(books,'Trang 3').text).toContain('Động lượng');
  expect(scopeSourceAssets(books,'Trang 1 (Cơ học 2026.pdf)').text).toContain('Tốc độ');
  expect(scopeSourceAssets([...books,books[0]],'Cơ học 2026.pdf (Trang 1)').issues.length).toBe(1);
  expect(scopeSourceAssets([document('2.pdf','A')],'“Bài sai 2.pdf”').issues.length).toBe(1);
  expect(scopeSourceAssets(books,'Cơ học 2026.pdf (Trang 1–3)').text).toContain('Chu vi');
});
it('counts sentences inside each cited document and page independently', () => {
  const scoped=scopeSourceAssets(books,'Cơ học 2026.pdf (Trang 1, câu 2) và Hình học.pdf (Trang 1, câu 1)');
  expect(scoped.issues).toEqual([]);
  expect(scoped.text).toBe('v = d / t.\n\nDiện tích.');
  expect(scopeSourceAssets(books,'Câu 2').issues.length).toBe(1);
});
it('recognizes registered Python and icon calls in Studio wave history while ignoring plain lecture text', () => {
  expect(observeTeachingOutput('<p>CivilViz.beam()</p><script>PythonLab . mount("#p", {}); DomainIcons.render("code");</script>').engines)
    .toEqual(['PythonLab.mount','DomainIcons.render']);
});

it('requires each quoted line to exist on the cited page and in the saved order', () => {
  const source = 'Đầu bài.\nDòng giữa.\nLời giải.';
  expect(excerptOccursInSource('Đầu bài.\nLời giải.',source)).toBe(true);
  expect(excerptOccursInSource('Lời giải.\nĐầu bài.',source)).toBe(false);
  const base=createStarterReelProject();
  const beat={...base.beats[0],title:'Tốc độ trung bình',sourceAnchor:'Tốc độ',sourceRef:'Cơ học 2026.pdf (Trang 1)',sourceExcerpt:'Một trích dẫn chưa từng có trong bất kỳ tài liệu nào.',narration:'Tốc độ trung bình.',diagramLabels:[]};
  expect(inspectLectureContent({...base,assets:books,beats:[beat],groundingMode:'strict-source'},false)).toEqual(expect.arrayContaining([
    expect.objectContaining({code:'SOURCE_REVIEW',message:expect.stringContaining('Trích đoạn lưu')}),
  ]));
});

it('accepts a complete negated clause split across PDF lines while rejecting an inverted claim', () => {
  const text='Trong cụm động từ, do là trợ động từ, not\nbiểu thị phủ định và agree là động từ chính.';
  expect(sourceClaimIssues(text,text.replace('\n',' '))).toEqual([]);
  const negative='Không\nchấp nhận khoản thanh toán quá hạn.';
  expect(sourceClaimIssues(negative,'Chấp nhận khoản thanh toán quá hạn.').length).toBeGreaterThan(0);
});


it('requires a completed drawing for unrendered diagrams and retains explicit native pile scenes', () => {
  const project = createStarterReelProject();
  const [beat] = sanitizeBeats([{title:'Vòng lặp Python', narration:'Hàm range tạo dãy chỉ số.', visualMode:'diagram-2d'}]);
  expect(beat.diagramPreset).toBeUndefined();
  const check = (scene: typeof beat) => inspectLectureContent({...project, groundingMode:'open-knowledge', beats:[scene]}, false);
  expect(check(beat)).toEqual(expect.arrayContaining([expect.objectContaining({code:'VISUAL_MISSING'})]));
  expect(check({...beat, visualMode:'diagram-2d', diagramPreset:'step-timeline', h5Html:'<p>Lưu từ chế độ cũ</p>'})).toHaveLength(1);
  const native = project.beats[2];
  expect(check(native)).toEqual([]);
  expect(check({...native, h5TemplateId:'error:H5 bị ngắt'})).toEqual(expect.arrayContaining([expect.objectContaining({code:'VISUAL_MISSING'})]));
  expect(check({...native, visualMode:'h5-scene'})).toEqual(expect.arrayContaining([expect.objectContaining({code:'VISUAL_MISSING'})]));
});

it('checks dollar-delimited equations on the cited page and excludes protected code and prices',()=>{
  const source=String.raw`Trung bình cộng. Với a = -2 và b = 3 thì $m=\frac{1}{2}$.`;
  const base=createStarterReelProject();
  const withFormula=(expression:string)=>inspectLectureContent({...base,groundingMode:'strict-source',assets:[document('Toán.txt',source)],beats:[{
    ...base.beats[0],title:'Trung bình cộng',sourceRef:'Toán.txt',sourceExcerpt:source,narration:'Trung bình cộng.',diagramLabels:[],
    visualMode:'h5-scene',h5Html:'<p>'+expression+'</p><code>$z=99$</code><p>Giá $100 và $120.</p>'
  }]},false).filter(issue=>issue.code==='HALLUCINATED_FORMULA');
  expect(withFormula(String.raw`$m=\frac{1}{2}$`)).toEqual([]);
  expect(withFormula('$m=1$')).toHaveLength(1);
  for(const delimiter of ['$','$$'])
    expect(withFormula(delimiter+String.raw`m=\frac{7}{2}`+delimiter)).toHaveLength(1);
});
