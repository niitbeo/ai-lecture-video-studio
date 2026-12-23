import {it,expect} from 'vitest';
import {checkPlaneAngles,factConflicts,stickIdentity} from '@/core/lesson-evidence';
import {narrationIssues} from '@/core/lesson-contract';
import {compileLessonScene} from './lesson-scene';
import type {GenerateH5Input} from './h5-generator';
import {verificationView} from './lesson-views';

it('distinguishes display luminance from measured reflectance',()=>{
  expect(narrationIssues('WCAG, tương phản chữ',['Xám #DDDDDD phản xạ khoảng 72% ánh sáng.'])).toHaveLength(1);
  expect(factConflicts('WCAG',['Độ chói tương đối khoảng 0,723.'])).toEqual([]);
  expect(factConflicts('Vật liệu',['Mẫu phản xạ 72% ánh sáng.'])).toEqual([]);
});
it('rejects invalid identities and swapped branch units without matching questions',()=>{
  const brief='Mạch song song 8 Ω và 4 Ω, nguồn 20 V.';
  expect(factConflicts(brief,['I₁ = 5 A','20 − 8 = 13'])).toHaveLength(2);
  expect(factConflicts(brief,['I₁ = 2,5 A','Ví dụ sai: I₂ = 2 A','I₁ bằng 5 A?'])).toEqual([]);
  expect(factConflicts('Dầm dài 9 m có gối khớp A, con lăn B, lực 18 kN hướng xuống cách A 3 m.',['Ay = 6 kN'])).toHaveLength(1);
});
it('checks the angle of actual segments, including a rotated right triangle',()=>{
  const rows=[['line',10,80,90,160],['line',90,160,170,80],['text',10,65,'A'],['text',90,180,'B'],['text',170,65,'C']];
  expect(()=>checkPlaneAngles('AB vuông góc với BC',rows)).not.toThrow();
  rows[1][4]=98;
  expect(()=>checkPlaneAngles('AB ⊥ BC',rows)).toThrow(/không vuông/);
  expect(()=>checkPlaneAngles('Tam giác ABC vuông tại B',rows)).toThrow();
  expect(()=>checkPlaneAngles('Hình chiếu phối cảnh. AB ⊥ BC',rows)).not.toThrow();
});
it('keeps the named group and its spoken color across scenes',()=>{
  const source='Hà có 3 bó và 7 que rời. Linh có 6 bó và 2 que rời.';
  expect(stickIdentity(62,source,['Que tính màu cam của Linh.'])).toEqual({name:'Linh',color:'#ea580c'});
  expect(stickIdentity(37,source,['Que tính màu xanh lam của Hà.'])?.color).toBe('#2563eb');
  expect(stickIdentity(27,source,[])).toBeUndefined();
});
it('compares drawing structure across captions and unrelated domains',()=>{
  const ctx={beat:{title:'Vị trí',narration:'Đánh dấu.'}} as GenerateH5Input;
  const scene={steps:['Quan sát'],layers:[[['line',10,20,30,40],['text',40,100,'A'],['circle',250,150,65],['rect',420,230,90,140]]]};
  const html=compileLessonScene(JSON.stringify(scene),ctx);
  scene.layers[0].reverse();
  const replay={...ctx,varietyPlan:{priorScenes:[{beatId:'one',html}]}} as GenerateH5Input;
  expect(()=>compileLessonScene(JSON.stringify(scene).replace('"A"','"B"'),replay)).toThrow(/Lặp bố cục/);
});
it('uses calculated values in complementary views',()=>{
  const circuit=verificationView('PhysicsViz.parallelCircuit',{volts:24,r1:6,r2:6,resistance:3,current:8},'Tương đương',false);
  expect(circuit).toContain('3 Ω');
  expect(circuit).toContain('8 A');
  expect(verificationView('PhysicsViz.vectorDiagram',{v1:80,v2:50,closingSpeed:30},'Vận tốc',false)).toContain('30 km/h');
  expect(verificationView('PhysicsViz.vectorDiagram',{},'Vận tốc',false)).toBeUndefined();
});

it('keeps each survey percentage bound to its own denominator',()=>{
  const line='60 trên 80 người chỉ phản ánh 8% toàn khoa.';
  expect(narrationIssues('Khảo sát',[line])[0]).toContain('mẫu số');
  expect(factConflicts('',['60/80 = 75%. 80/1000 = 8%.','1 trên 3 là 33,3%'])).toEqual([]);
});
it('checks the moment about the stated support',()=>{
  const values={Ay:8,By:4,span:6,load:12,at:2,momentA:24,momentB:48};
  expect(verificationView('PhysicsViz.vectorDiagram',values,'Dầm, kiểm tra quanh gối B',true)).toContain('ΣM(B) = 48 − 48');
  expect(verificationView('PhysicsViz.vectorDiagram',values,'Dầm, kiểm tra quanh gối A',true)).toContain('ΣM(A) = 24 − 24');
});

it('separates a current junction from its circuit with the same component values',()=>{
  const v={i1:3,i2:6,current:9,resistance:2,r1:6,r2:3,volts:18};
  const diagram=verificationView('PhysicsViz.parallelCircuit',v,'Quy tắc nút',false);
  expect(diagram).toContain('3 A + 6 A = 9 A');
  const rounded=verificationView('PhysicsViz.parallelCircuit',{...v,volts:1,i1:1/6,i2:1/3,current:.5},'Quy tắc nút',false);
  expect(rounded).toContain('0,16667 A + 0,33333 A ≈ 0,5 A');
  expect(diagram).toContain('stroke-width="6"');
  expect(diagram).toContain('stroke-width="12"');
  expect(verificationView('PhysicsViz.parallelCircuit',v,'Định luật Ôm',false)).toBeUndefined();
});
it('rejects incompatible timestamps for a single static pair of vehicles',()=>{
  const ctx={lessonPrompt:'Hai xe đi thẳng đều cùng chiều. Xe A ở mốc 0 km, chạy 60 km/h. Xe B ở phía trước tại mốc 20 km, chạy 40 km/h.',beat:{title:'Khoảng cách',narration:'Xe A đang đuổi xe B.'}} as GenerateH5Input;
  const raw=JSON.stringify({steps:['Hai xe'],layers:[[['text',100,50,'t = 0 h'],['rect',40,160,40,30],['rect',210,160,40,30],['text',340,280,'t = 0,3 h']]]});
  expect(()=>compileLessonScene(raw,ctx)).toThrow(/mốc thời gian/);
  expect(()=>compileLessonScene(raw.replace('t = 0,3 h','Lúc đầu'),ctx)).not.toThrow();
});

it('derives the missing swatch only when the brief determines it',()=>{
  const beat={title:'Tương phản',narration:'So ba mẫu cùng cỡ trên nền trắng. Đen #000000 và xám #666666.'};
  const build=(colors:string)=>compileLessonScene(JSON.stringify({steps:['Đối chiếu']}),{beat,lessonPrompt:'Tương phản màu chữ trên nền trắng, chú thích '+colors} as GenerateH5Input);
  expect(build('#DDDDDD').match(/data-wcag-specimen="1"/g)).toHaveLength(3);
  expect(()=>build('#EEEEEE hoặc #DDDDDD')).toThrow(/ba mẫu/);
});

it('computes each search independently and never resumes the loop after returning',async()=>{
  const {binarySearchReplay}=await import('@/core/lesson-calculations');
  const source='Tìm kiếm nhị phân, chỉ số từ 0, bao gồm cả hai đầu, làm tròn xuống. Mảng [1, 2, 5, 7, 9]. Tìm 5 rồi tìm 9 rồi tìm 6.';
  const trace=binarySearchReplay(source,'Tìm 5, 9 và 6')!;
  expect(trace.steps.filter(s=>'return' in s.vars).map(s=>s.vars.return)).toEqual([2,4,-1]);
  expect(trace.steps.filter(s=>s.line===3).map(s=>s.vars.mid)).toEqual([2,2,3,4,2,3]);
  expect(trace.steps.every((s,i)=>!('return' in s.vars)||i===trace.steps.length-1||trace.steps[i+1].line===1)).toBe(true);
  expect(binarySearchReplay(source.replace('1, 2','2, 1'),'Tìm 9')).toBeUndefined();
  expect(binarySearchReplay(source+' def f(): return 0','Tìm 9')).toBeUndefined();
});

it('compares the magnitudes of solved reactions only when the vertical equation balances',()=>{
  const v={span:9,load:18,Ay:12,By:6};
  const view=verificationView('CivilViz.pointLoadBeam',v,'Cân bằng lực đứng',false);
  expect(view).toContain('width="280"');
  expect(view).toContain('width="140"');
  expect(view).toContain('Ay + By = 18 kN');
  expect(verificationView('CivilViz.pointLoadBeam',{...v,Ay:10},'Cân bằng lực đứng',false)).toBeFalsy();
  expect(verificationView('CivilViz.pointLoadBeam',v,'Giải phóng liên kết',false)).toBeFalsy();
});
it('reserves a different specimen arrangement without changing the text or measurements',()=>{
  const i={lessonPrompt:'Đo tương phản của chữ trên nền trắng.',beatIndex:1,
    beat:{title:'Độ nổi',narration:'Đặt cụm Ngày hội cùng cỡ trên nền trắng #FFFFFF. So sánh #000000 và #666666.'}} as GenerateH5Input;
  const raw=JSON.stringify({steps:['So độ nổi']});
  const first=compileLessonScene(raw,i);
  const second=compileLessonScene(raw,{...i,beatIndex:7,varietyPlan:{priorScenes:[{html:first}]}} as GenerateH5Input);
  expect(first).toContain('data-board-shape="type-1"');
  expect(second).toContain('data-board-shape="type-2"');
  for(const html of [first,second]){
    expect(html.split('>Ngày hội</div>')).toHaveLength(3);
    expect(html).toContain('#666666 · 5,74:1');
  }
});

it('distinguishes the invitation frame from voluntary participation',()=>{
  const brief='Khảo sát tự nguyện trong khoa.';
  expect(narrationIssues(brief,['Cách tự nguyện không kiểm soát ai được mời.'])).toHaveLength(1);
  expect(narrationIssues(brief,['Chọn ngẫu nhiên người được mời. Trả lời là tự nguyện.'])).toEqual([]);
  expect(narrationIssues(brief,['Tự nguyện không có nghĩa là không kiểm soát ai được mời.'])).toEqual([]);
});
it('checks the full reaction expression without assigning the sum to the last operand',()=>{
  const brief='Dầm dài 9 m có gối khớp A, con lăn B, lực 18 kN hướng xuống cách A 3 m.';
  expect(factConflicts(brief,['Ay + By = 18 kN','By cộng Ay bằng 18 kN','Ay − By = 6 kN'])).toEqual([]);
  expect(factConflicts(brief,['Ay + By = 6 kN'])).toHaveLength(1);
  expect(factConflicts(brief,['By = 18 kN'])).toHaveLength(1);
});
it('shows the opposite moments using the actual lever arms',()=>{
  const v={span:9,at:3,load:18,Ay:12,By:6};
  const view=verificationView('CivilViz.pointLoadBeam',v,'Mô-men quanh gối A',false);
  expect(view).toContain('+54');
  expect(view).toContain('−54');
  expect(view).toContain('6 kN');
  expect(verificationView('CivilViz.pointLoadBeam',{...v,By:8},'Mô-men quanh gối A',false)).toBeUndefined();
});

it('keeps numeric notation consistent across the whole equation and the spoken version',()=>{
  const prompt='Đường chéo của hình hộp chữ nhật';
  for(const equality of ['= 169 + 7.056 = 7.225','169 cộng 7.056 bằng 7.225','1.200.000 − 200.000 = 1.000.000','0.125 + 1.125 = 1.25','0,125 + 1,125 = 1,25','1.200,5 + 0,5 = 1.201'])
    expect(factConflicts(prompt,[equality]),equality).toEqual([]);
  for(const equality of ['169 + 7.056 = 7.226','169 cộng 7.056 bằng 7.226','1.200.000 − 200.000 = 1.100.000','0.125 + 1.125 = 1.35','1.000 + 2.000 = 3'])
    expect(factConflicts(prompt,[equality]).length,equality).toBeGreaterThan(0);
  expect(factConflicts('Dùng dấu chấm thập phân',['1.125 + 1 = 2.125'])).toEqual([]);
});
