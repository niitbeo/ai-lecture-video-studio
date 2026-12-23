import {expect,it} from 'vitest';
import {createStarterReelProject} from '@/core/video-dsl';
import {SceneBudget,transientSceneError} from './scene-budget';
import {drawingReservations} from './lesson-plan';
import {compileLessonScene,plannedSceneData} from './lesson-scene';
import {verificationView} from './lesson-views';
import type {GenerateH5Input} from './h5-generator';
import {lessonIssues} from '@/core/lesson-contract';

it('limits combined initial, repair, and post-batch requests per target',()=>{
  const ledger=new SceneBudget();
  for(const stage of ['draw','review'] as const){
    ledger.take(stage);
    ledger.reject('x','sai đơn vị');
    ledger.take(stage);
    expect(()=>ledger.take(stage)).toThrow(/sai đơn vị/);
    expect(ledger.counts[stage]).toBe(2);
    expect(new SceneBudget().counts[stage]).toBe(0);
  }
  expect(transientSceneError('Hình rộng 500 px, cần 504 px')).toBe(false);
  expect(transientSceneError('API HTTP 503')).toBe(true);
});

it('coordinates concurrent workers without changing the storyboard',()=>{
  const seq=Array.from({length:5},(_,i)=>({...createStarterReelProject().beats[0],id:String(i),title:'So sánh',narration:'So sánh vị trí các nhánh qua thời gian.'}));
  const before=JSON.stringify(seq);
  const plan=drawingReservations(seq);
  expect(plan).toEqual(drawingReservations(seq));
  expect(new Set(plan).size).toBe(5);
  expect(JSON.stringify(seq)).toBe(before);
});

it('compiles recovered quantities once and refuses inconsistent labels',()=>{
  const input={beat:{title:'Dòng từng nhánh',narration:'Dòng qua từng điện trở.',diagramLabels:['20 V','8 Ω','4 Ω']},
    budget:new SceneBudget(),lessonPrompt:'Mạch song song 8 Ω và 4 Ω, nguồn 20 V.',groundingMode:'open-knowledge',
    openingEngine:'PhysicsViz.parallelCircuit',disableInteractiveControls:true} as GenerateH5Input;
  const data=plannedSceneData(input);
  expect(data).toBeTruthy();
  const html=compileLessonScene(data!,input);
  expect(html).toContain('2,5 A');
  expect(html).toContain('5 A');
  expect(plannedSceneData(input)).toBeUndefined();
  expect(input.budget?.counts.draw).toBe(0);
  expect(lessonIssues(input.lessonPrompt!,'Mạch','<div>I₁ = 5 A</div>')).not.toEqual([]);
  expect(plannedSceneData({...input,budget:new SceneBudget(),groundingMode:'strict-source'})).toBeUndefined();
});

it('uses complementary lever arms and opposite torque signs at B',()=>{
  const beam={span:9,at:3,load:18,Ay:12,By:6};
  const a=verificationView('CivilViz.pointLoadBeam',beam,'Mô men quanh A',false);
  const b=verificationView('CivilViz.pointLoadBeam',beam,'Mô men quanh B',false);
  expect(a).toContain('+54');
  expect(b).toContain('−108 kN·m');
  expect(b).toContain('+108 kN·m');
  expect(b).toContain('P × 6 m');
  expect(b).not.toEqual(a);
});

it('derives two different scale views without copying the benchmark dimensions',()=>{
  const input={lessonPrompt:'Phòng chữ nhật dài 9 m, rộng 6 m. Bản vẽ 1:100 và 1:50.',groundingMode:'open-knowledge',
    beat:{title:'Bản vẽ 1:100',narration:'Đổi đơn vị.',diagramLabels:['Dài','Rộng','Kết quả']},disableInteractiveControls:true} as GenerateH5Input;
  const a=JSON.parse(plannedSceneData(input)!);
  expect(a.layers[0]).toContainEqual(['text',300,28,'Cạnh dài · 9 cm','ink',26]);
  const b=JSON.parse(plannedSceneData({...input,beat:{...input.beat,title:'Vẽ cạnh ở tỷ lệ 1:50'},openingEngine:'SketchViz.drawDimensionLine'})!);
  expect(b.options.label).toBe('18 cm');
  const [, , ,w,h]=b.layers[0][0];
  expect(w/h).toBeCloseTo(1.5);
  expect(plannedSceneData({...input,beat:{...input.beat,title:'So sánh 1:50 và 1:100'}})).toBeUndefined();
});

it('uses observed increments for jumps and refuses a wrong intermediate sum',()=>{
  const input={lessonPrompt:'An có 6 bó que tính, 8 que rời. Lan có 7 bó và 3 que rời.',groundingMode:'open-knowledge',
    beat:{title:'Bước qua chục',narration:'Từ 68 thêm 2 được 70, thêm 3 được 73.',diagramLabels:['68','70','73']},disableInteractiveControls:true} as GenerateH5Input;
  expect(plannedSceneData(input)).toContain('68 + 5 = 73');
  expect(plannedSceneData({...input,beat:{...input.beat,narration:'Từ 68 thêm 1 được 70, thêm 3 được 73.'}})).toBeUndefined();
});

it('compares font color at one size and demonstrates type hierarchy separately',()=>{
  const input={lessonPrompt:'Tương phản chữ trên nền trắng. Tiêu đề đen, chú thích #666666.',groundingMode:'open-knowledge',
    beat:{title:'Phân cấp chữ',narration:'Tiêu đề đen lớn hơn, chú thích #666666 nhỏ hơn.',diagramLabels:['Tiêu đề','Chú thích']},disableInteractiveControls:true} as GenerateH5Input;
  expect(compileLessonScene(plannedSceneData(input)!,input)).toContain('class="proof-samples hierarchy"');
  const fixed={...input,beat:{...input.beat,narration:'Cùng cỡ chữ, tiêu đề đen và chú thích #666666.'}};
  expect(compileLessonScene(plannedSceneData(fixed)!,fixed)).not.toContain('class="proof-samples hierarchy"');
});

it('preserves full dialogue roles and supplies explicit avatar initials',()=>{
  const input={lessonPrompt:'Hỏi và đáp',beat:{title:'Hội thoại',narration:'Hỏi và đáp.'},
    openingEngine:'LangViz.dialogueStage',disableInteractiveControls:true} as GenerateH5Input;
  const html=compileLessonScene(JSON.stringify({steps:['Hỏi','Đáp'],options:{turns:[
    {speaker:'HỎI',text:'How are you?'},{speaker:'ĐÁP',text:'Fine.'},{speaker:'Lan',avatar:'L',text:'Thanks.'}
  ]}}),input);
  expect(html).toContain('"speaker":"HỎI","text":"How are you?","avatar":"Q"');
  expect(html).toContain('"speaker":"ĐÁP","text":"Fine.","avatar":"A"');
  expect(html).toContain('"speaker":"Lan","avatar":"L"');
});

it('draws an increasing array, the discarded range and the next probe from one search trace',()=>{
  const prompt='Tìm kiếm nhị phân, chỉ số từ 0, bao gồm cả hai đầu, làm tròn xuống. Tìm 7 trong [1, 2, 4, 7, 9].';
  const render=(title:string,narration:string)=>plannedSceneData({lessonPrompt:prompt,groundingMode:'open-knowledge',
    beat:{title,narration,diagramLabels:['Tìm 7','Chỉ số','Mảng tăng']},disableInteractiveControls:true} as GenerateH5Input);
  expect(render('Mở bài','low và high')).toContain('Giá trị tăng');
  expect(render('Bỏ nửa trái','Tìm 7, giá trị ở giữa là 4')).toContain('A[2] = 4 < 7');
  expect(render('Đổi low','Tìm 7')).toContain('A[3] = 7');
  expect(render('Đổi low','Tìm 8')).toBeUndefined();
});

it('does not invent a response rate without an invitation count',async()=>{
  const {factConflicts}=await import('@/core/lesson-evidence');
  const source='Một khoa có 500 sinh viên. 100 người tự nguyện trả lời, 20 người thích học trực tuyến.';
  expect(factConflicts(source,['Tỷ lệ phản hồi là 20%.']).join()).toMatch(/được mời/);
  expect(factConflicts(source,['100 trên 500 bằng 20%. Chưa biết tỷ lệ phản hồi.'])).toEqual([]);
});

it('never commissions a new draft when no fresh review is possible',()=>{
  const budget=new SceneBudget();
  budget.take('review');
  budget.take('draw');
  budget.take('review');
  expect(()=>budget.take('draw')).toThrow(/đối chiếu/);
  expect(budget.counts.draw).toBe(1);
});

it('distinguishes measured diagonals from the reverse construction',()=>{
  const input={lessonPrompt:'Hình hộp chữ nhật có đáy 6 cm × 8 cm và chiều cao 24 cm. So sánh hai đường chéo.',
    beat:{title:'So sánh AC và AC′',narration:'So sánh AC và AC′.',diagramLabels:['Đáy','Chiều cao','Không gian']},
    openingEngine:'MathViz.drawPolyhedron',groundingMode:'open-knowledge',disableInteractiveControls:true} as GenerateH5Input;
  const compare=compileLessonScene(plannedSceneData(input)!,input);
  expect(compare).toContain('AC = 10 cm');
  expect(compare).toContain('AC′ = 26 cm');
  const reverse={...input,beat:{...input.beat,title:'Kiểm chứng trên hình hộp'}};
  const proof=compileLessonScene(plannedSceneData(reverse)!,reverse);
  expect(proof).toContain('Mặt cắt vuông tại B');
  expect(proof).toContain('data-diagonal');
});

it('derives the time axis from the meeting, without using a presumed one hour',()=>{
  const input={lessonPrompt:'Hai xe chuyển động thẳng đều cùng chiều. Xe A ở mốc 0 km chạy 80 km/h. Xe B ở mốc 60 km chạy 50 km/h.',
    beat:{title:'Đồ thị vị trí',narration:'Đọc giao điểm của hai đường.',diagramLabels:['A','B','Giao điểm']},
    openingEngine:'MathViz.plotFunction',groundingMode:'open-knowledge',disableInteractiveControls:true} as GenerateH5Input;
  const html=compileLessonScene(plannedSceneData(input)!,input);
  expect(html).toContain('(2; 160)');
  expect(html).toContain('stroke-dasharray');
  expect(html).toContain('id=\\"probe');
});

it('draws the actual number of centimetre cells on each axis when the lecture counts them',()=>{
  const input={lessonPrompt:'Phòng chữ nhật dài 9 m, rộng 6 m. Bản vẽ 1:100 và 1:50.',groundingMode:'open-knowledge',
    beat:{title:'Hình chữ nhật 1:100',narration:'Phủ lưới, mỗi ô 1 cm².',diagramLabels:['Đổi','Đếm','Kiểm tra']},
    openingEngine:'SketchViz.drawDimensionLine',disableInteractiveControls:true} as GenerateH5Input;
  const draft=plannedSceneData(input)!;
  const lines=JSON.parse(draft).layers[1] as (string|number)[][];
  expect(lines.filter(r=>r[1]===r[3])).toHaveLength(8);
  expect(lines.filter(r=>r[2]===r[4])).toHaveLength(5);
  expect(compileLessonScene(draft,input)).toContain('9 × 6 = 54 cm²');
  expect(plannedSceneData({...input,lessonPrompt:input.lessonPrompt!.replace('9 m','9,5 m')})).toBeUndefined();
});

it('keeps quoted strings on the correct swatches when type size is held constant',()=>{
  const lessonPrompt='Điểm nhấn bằng tương phản sáng tối. Poster có hai cấp chữ trên nền trắng.';
  const input={lessonPrompt,beat:{title:'Hai cấp chữ trên poster',
    narration:"Tiêu đề 'Ngày hội' màu #000000. Chú thích 'Thứ sáu' dùng #AAAAAA, cùng cỡ chữ."}} as GenerateH5Input;
  const html=compileLessonScene(JSON.stringify({steps:['Thử màu']}),input);
  expect(html).toContain('>Ngày hội</div>');
  expect(html).toContain('>Thứ sáu</div>');
});

it('does not reuse a torque diagram just because the summary mentions an earlier moment',()=>{
  const v={span:10,load:25,at:2,Ay:20,By:5};
  const render=(task:string)=>verificationView('CivilViz.pointLoadBeam',v,task,false);
  expect(render('Xét tổng mô-men tại A.')).toContain('ΣM(A)');
  expect(render('Tại A là 20 kN, tại B là 5 kN. Tổng phản lực 25 kN. Các mô-men đã kiểm tra.')).toContain('Phân tải');
});

it('recalls the unique comparison caption from earlier narration without borrowing a different lesson',()=>{
  const input:GenerateH5Input={domain:'Thiết kế',aspectRatio:'16:9',projectTitle:'Poster',lessonPrompt:'Điểm nhấn bằng tương phản sáng tối. Poster hai cấp chữ trên nền trắng.',beatIndex:1,
    sequence:[{...createStarterReelProject().beats[0],title:'Mẫu',narration:'Chú thích “Thứ năm” đi kèm tiêu đề.'}],
    beat:{...createStarterReelProject().beats[0],title:'Kiểm tra độ tương phản',narration:'Thử màu #777777 và #111111 cùng cỡ.'}};
  const html=compileLessonScene(JSON.stringify({steps:['Thử màu']}),input);
  expect(html.match(/>Thứ năm<\/div>/g)).toHaveLength(2);
});

it('prevents unrelated default examples and a future marker for the simple past',()=>{
  const sentence='They left yesterday.';
  const input={openingEngine:'LangViz.tenseTimeline',lessonPrompt:'Simple past',beat:{title:'Mốc',narration:sentence}} as GenerateH5Input;
  const render=(start:number)=>compileLessonScene(JSON.stringify({steps:['Mốc'],options:{tenses:[
    {label:'Simple past',sentence,type:'point',start,highlight:'left'}]}}),input);
  expect(()=>render(.7)).toThrow(/NOW/);
  expect(render(.25)).toContain('They left yesterday.');
  expect(()=>compileLessonScene('{"steps":["Test"]}',input)).toThrow();
});

it('computes the base in the plane even for a tall solid',()=>{
  const input={openingEngine:'MathViz.renderTex',lessonPrompt:'Hình hộp chữ nhật có đáy 8 cm × 15 cm và chiều cao 60 cm. Tìm các đường chéo.',
    beat:{title:'Tính đường chéo đáy',narration:'Dùng tam giác ABC vuông tại B.'}} as GenerateH5Input;
  const html=compileLessonScene('{"steps":["Hai cạnh"]}',input);
  expect(html).toContain('Mặt cắt vuông tại B');
  expect(html).toContain('8^2+15^2}=17');
});

it('changes from array lookup to the verified midpoint or exhausted interval',()=>{
  const input={lessonPrompt:'Tìm kiếm nhị phân. Mảng [1, 5, 8, 10, 16]. Tìm 8. Chỉ số từ 0, bao gồm cả hai đầu, làm tròn xuống.',
    groundingMode:'open-knowledge',openingEngine:'AlgoViz.binarySearch',disableInteractiveControls:true,
    beat:{title:'Tìm 8',narration:'Chỉ số giữa bằng 2.',diagramLabels:['Mốc đầu','Giữa','Dừng']}} as GenerateH5Input;
  const hit=compileLessonScene(plannedSceneData(input)!,input);
  expect(hit).toContain('AlgoViz.binarySearch');
  expect(hit).toContain('A[2] = 8 · Khớp');
  const stop={...input,beat:{...input.beat,title:'Điều kiện dừng',narration:'Tìm 7, khi đầu vượt cuối thì không tìm thấy.'}};
  const miss=compileLessonScene(plannedSceneData(stop)!,stop);
  expect(miss).toContain('low = 2 &gt; high = 1');
  expect(miss).toContain('Không tìm thấy 7');
});

it('derives the shared speed scale and both revenue products without drawing inference',()=>{
  const draft=(lessonPrompt:string,title:string,narration:string)=>JSON.parse(plannedSceneData({
    lessonPrompt,disableInteractiveControls:true,groundingMode:'open-knowledge',beat:{title,narration,diagramLabels:[title]},
  } as GenerateH5Input)!).layers.flat() as [string,number,number,number|string][];
  const bars=draft('Hai xe chuyển động thẳng đều cùng chiều trên một đường. Lúc bắt đầu, xe A ở mốc 0 km, chạy 70 km/h. Xe B ở phía trước tại mốc 60 km, chạy 40 km/h.',
    'Tốc độ rút ngắn khoảng cách','Hai xe cùng chiều, lấy 70 trừ 40 được 30 km/h.').filter(v=>v[0]==='rect');
  expect(bars).toHaveLength(3);
  expect(Number(bars[0][3])/Number(bars[1][3])).toBeCloseTo(7/4);
  expect(Number(bars[2][3])/Number(bars[0][3])).toBeCloseTo(3/7);
  const labels=draft('Một khách sạn có 80 phòng khả dụng, bán 60 phòng trong một đêm, thu 54000000 đồng tiền phòng. Tính công suất phòng, ADR và RevPAR.',
    'Kiểm chứng doanh thu','900.000 nhân 60 và 675.000 nhân 80 đều là 54.000.000 đồng.').map(v=>v[3]);
  expect(labels).toEqual(expect.arrayContaining(['900.000 × 60','675.000 × 80','54.000.000 đồng']));
});

it('separates the square sum from the angle proof and preserves a readable offline formula',()=>{
  const input={openingEngine:'MathViz.renderTex',lessonPrompt:'Hình hộp chữ nhật có đáy 8 cm × 15 cm và chiều cao 60 cm. Tìm các đường chéo.',
    beat:{title:'Tính đường chéo đáy AC',narration:'Tính tổng bình phương hai cạnh đáy.'}} as GenerateH5Input;
  const html=compileLessonScene('{"steps":["Tổng bình phương"]}',input);
  expect(html).toContain('AC² = 289 cm²');
  expect(html).toContain('AC = √(8² + 15²) = 17 cm');
  expect(html).toContain('MathViz.renderTex');
});
