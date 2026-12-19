import { describe, expect, it } from 'vitest';
import { exerciseContext, lessonIssues, narrationIssues } from './lesson-contract';
import { resolveDomainSkillPack } from './skill-packs';
import { subjectEngineAllowed } from './teaching-design';
import { DOMAIN_PACKS } from './domain-packs';

describe('lesson data preserved between storyboard and H5', () => {
  it.each([
    ['cs-general','Tìm kiếm nhị phân','cs-ai'],
    ['cs-general','Điện trở trong mạch điện','electrical-electronics'],
    ['physics-eng','Vận tốc đuổi kịp trên cao tốc','general-academic'],
  ])('routes the catalogue label %s using %s', (id,contentHint,expected)=>{
    const domain=DOMAIN_PACKS.find(p=>p.id===id)!.labelVi;
    expect(resolveDomainSkillPack({domain,contentHint}).id).toBe(expected);
  });
  it('checks real parameters, not the heading',()=>{
    const source='Dầm dài 8 m, lực 14 kN cách A 3 m';
    const html='PhysicsViz.beamStress("#sim",{span:8,loadKn:20})';
    expect(lessonIssues(source,'',html)).toHaveLength(2);
    expect(lessonIssues('Dầm dài 8 m, lực 20 kN cách A 4 m','',html)).toEqual([]);
    expect(exerciseContext('Kết cấu',source)).toContain(source);
  });
  it('checks parallel topology, counting, specimen color and drawing scale',()=>{
    expect(lessonIssues('Mắc song song','','PhysicsViz.circuit("#b",{title:"Song song"})')).toHaveLength(1);
    expect(lessonIssues('Mắc nối tiếp','','PhysicsViz.circuit("#b",{})')).toEqual([]);
    const bundle='10 que <script>function drawBundle(x){ const g={}; for(let i=0;i<5;i++){rect()}\n}</script>';
    expect(lessonIssues('Bó chục','Toán lớp 3',bundle)).toHaveLength(1);
    expect(lessonIssues('Bó chục','Toán lớp 3',bundle.replace('i<5','i<10'))).toEqual([]);
    const sample='<span style="color:#dddddd">chú thích</span> #DDDDDD';
    expect(lessonIssues('Tương phản','',sample)).toHaveLength(1);
    expect(lessonIssues('Tương phản','',sample.replace('span ','span data-wcag-specimen="1" '))).toEqual([]);
    expect(lessonIssues('Tỷ lệ bản vẽ 1:25','','InteriorViz.floorPlan()')).toHaveLength(1);
  });
  it('rejects non-progressing code without executing it',()=>{
    const code=['def binary_search(a,x):','  L, R = 0, len(a)-1','  while L <= R:', '    mid = (L+R)//2','    if a[mid] == x: return mid'];
    expect(lessonIssues('','',JSON.stringify({lines:code}))).toHaveLength(1);
    expect(lessonIssues('','',JSON.stringify({lines:[...code,'    if a[mid]<x: L = mid+1','    else: R = mid-1']}))).toEqual([]);
  });
  it('rejects incomplete Python in a labelled .py stepper and preserves the source array',()=>{
    const data={title:'lookup.py',lines:['a = [10, 12, 81]', 'if a[1] == x: return 1']};
    expect(lessonIssues('Tìm kiếm nhị phân [10, 12, 18]','',JSON.stringify(data))).toHaveLength(2);
    expect(lessonIssues('','',JSON.stringify({...data,title:'lookup.js'}))).toEqual([]);
    expect(lessonIssues('Điện trở','','SimViz.metroMap()')).toHaveLength(1);
    expect(lessonIssues('Bản đồ tàu điện','','SimViz.metroMap()')).toEqual([]);
    expect(narrationIssues('Hai điện trở 10 Ω và 5 Ω',['Nhánh thứ hai có điện trở nhỏ hơn một nửa.'])).toHaveLength(1);
    expect(narrationIssues('Hai điện trở 10 Ω và 4 Ω',['Nhánh thứ hai có điện trở nhỏ hơn một nửa.'])).toEqual([]);
  });
  it('checks misleading claims before rendering',()=>{
    expect(narrationIssues('hòa vốn, khảo sát, Pythagore, RevPAR, chỉ số từ 0',[
      'Chỉ sản xuất khi vượt hòa vốn.', '300 phiếu tự nguyện vẫn bị lệch.',
      'Định lý Pythagore sẽ mất hiệu lực.', 'RevPAR chia cho cả 15 phòng đang bỏ trống.',
      'Chỉ số ba. Ô thứ ba chứa đáp án.'
    ])).toHaveLength(5);
  });
});

it('checks Python arrays declared independently from the widget configuration', () => {
  const code = 'const lines = ["while left <= right:", "    return mid"];';
  expect(lessonIssues('Python', 'search.py', code)).toContainEqual(expect.stringMatching(/ngoài hàm/));
});

describe('Mẫu chữ trong bài về độ tương phản', () => {
  const brief = 'Trên poster nền trắng, so sánh độ tương phản của chữ #DDDDDD và chữ đen cùng cỡ.';
  const sample = '<span data-wcag-specimen="1" style="background:#fff;color:#ddd">Ngày khai mạc</span>';
  for (const chart of ['EChartsViz.bar("#plot", {})', 'new Chart(ctx, {})', '<svg class="bar-chart"></svg>']) {
    it('loại biểu đồ thay chữ ' + chart, () => {
      expect(lessonIssues(brief, 'So màu bằng biểu đồ', chart)).toHaveLength(1);
      expect(lessonIssues(brief + ' Vẽ biểu đồ cột.', 'So màu', chart)).toEqual([]);
      expect(lessonIssues('So doanh số theo kỳ', 'So sánh', chart)).toEqual([]);
    });
  }
  it('cần mẫu đọc khi dạy ngưỡng WCAG', () => {
    expect(lessonIssues(brief, 'WCAG', '1,36:1')).toHaveLength(1);
    expect(lessonIssues(brief, 'WCAG', sample)).toEqual([]);
    expect(lessonIssues(brief, 'WCAG', 'DesignViz.wcagContrast(el, {pairs:colors})')).toEqual([]);
  });
});

it('separates live color readings from the AA minimum and respects explicit grid lessons', () => {
  const prompt = 'So độ tương phản của chú thích trên poster';
  const number = '<b>4,54:1</b><h2>Ngưỡng đạt chuẩn AA chữ thường</h2>';
  const grid = '<script>DesignViz.typeGrid("#grid", {})</script>';
  expect(lessonIssues(prompt, '', number)).toHaveLength(1);
  expect(lessonIssues(prompt, '', number.replace('4,54', '4,5'))).toEqual([]);
  expect(lessonIssues(prompt, '', grid)).toHaveLength(1);
  expect(lessonIssues(prompt + ' và phân tích lưới chữ', '', grid)).toEqual([]);
});

it('recognizes the second step of the space diagonal proof as geometry', () => {
  const text = 'CC′ vuông góc với cả mặt phẳng đáy ABCD.';
  for (const engine of ['MathViz.drawPolyhedron', 'MathViz.createCamera3D', 'MathViz.clear']) {
    expect(subjectEngineAllowed(engine, text)).toBe(true);
    expect(subjectEngineAllowed(engine, 'Tỷ lệ tương phản')).toBe(false);
  }
});

describe('cross-checking what the illustration actually says', () => {
  it('distinguishes adjacent years from an explicitly named reference year', () => {
    const check=(s:string)=>lessonIssues('Tư liệu lịch sử','Dòng thời gian',s);
    expect(check('1905 → 1908 (+3) → 1912 (+4) → 1950 (+42 năm)')).toContainEqual(expect.stringContaining('1912'));
    expect(check('1912 → 1950 (+38 năm). 42 năm sau 1908')).toEqual([]);
  });
  it('ends a Python search trace at the executed return', () => {
    const trace=(i:number)=>lessonIssues('Tìm kiếm nhị phân','Python',
      'AlgoViz.codeStepper("#host",{lines:["def find(a):","  while a:","    return 1"],steps:[{line:1},{line:2},{line:'+i+'}]})');
    expect(trace(1)).toContainEqual(expect.stringContaining('sau return'));
    expect(trace(0)).toEqual([]);
  });
  it('requires consistent units in countable dot arrays', () => {
    const draw=(rows:number)=>lessonIssues('Khảo sát','Mẫu số',
      '80 và 920 <script>fillDots("dots-80",10,4,0); fillDots("dots-920",10,'+rows+',0)</script>');
    expect(draw(4)).toContainEqual(expect.stringContaining('tỷ lệ'));
    expect(draw(46)).toEqual([]);
  });
});
