import {expect,it} from 'vitest';
import {calculateSteps,lessonCalculations} from '@/core/lesson-calculations';
import {lessonFacts} from '@/core/lesson-facts';
import {factConflicts} from '@/core/lesson-evidence';
import {prepareTeachingStage,scopedTeachingFacts} from './lesson-stage';

const circuit='Mạch điện song song R₂ = 5 Ω và R₁ = 10 Ω, nguồn 20 V.';
it('only uses a unique anchored paragraph, including constraints after a quotation',()=>{
  const draft={sourceRef:'Bài.pdf',sourceExcerpt:circuit,narration:'Dòng tổng là 6 A.'};
  const material='Mở đầu. '.repeat(1100)+'\n\n'+circuit+' Có thêm điện trở trong của nguồn.';
  const read=(text:string)=>scopedTeachingFacts([{name:'Bài.pdf',extractedText:text}],draft);
  expect(read(material)).toContain('điện trở trong');
  expect(lessonFacts(read(material))).not.toHaveProperty('current');
  expect(read(material+'\n\n'+circuit)).toBe('');
  expect(prepareTeachingStage('',[draft],false,()=>'').errors.join()).toContain('đoạn nguồn');
});
it('preserves branch identity independent of the order printed in a question',()=>{
  const {values,models}=lessonCalculations(circuit);
  expect(values).toMatchObject({r1:10,r2:5,i1:2,i2:4,current:6});
  expect(models['PhysicsViz.parallelCircuit']).toMatchObject({r1:10,r2:5});
  expect(lessonCalculations(circuit.replace('R₁','R₂')).values).toEqual({});
  expect(factConflicts(circuit,['I₁ = 2 A','I₂ = 4 A','I tổng = 6000 mA','I₁ = 20 V / 10 Ω = 2 A'])).toEqual([]);
  for(const bad of ['I₁ = 4 A','I₂ = 2 A','I tổng = 6 V','I tổng = 6 mA'])
    expect(factConflicts(circuit,[bad]),bad).not.toEqual([]);
});
it('checks both pre-substitution unit errors and literal claims in drawing directions',()=>{
  const draft={narration:'Cường độ dòng điện là {{ current }} A.',visualConcept:'I₁ = 2 A'};
  const result=prepareTeachingStage(circuit,[draft],true);
  expect(result.errors).toEqual([]);
  expect(result.scenes[0].narration).toContain('6 A');
  for(const extra of [{animationAction:'I₁ = 8 A'},{visualConcept:'I₂ = 3 A'},{diagramLabels:['{{current}} Ω']},{title:'{{volts}} kN'}])
    expect(prepareTeachingStage(circuit,[{...draft,...extra}],true).errors).not.toEqual([]);
});
it('rejects incompatible units even for a derived result and does not guess unknown units',()=>{
  const {values}=lessonCalculations(circuit),facts=lessonFacts(circuit);
  const step=['i','/','volts','r1'];
  expect(calculateSteps(values,[step,['total','+','i','i2']],circuit,facts).total).toBe(6);
  for(const row of [['bad','+','i','volts'],['bad','parallel','i','r2'],['bad','%','volts','r2']])
    expect(()=>calculateSteps(values,[step,row],circuit,facts)).toThrow();
  expect(calculateSteps({},[['a','+',3,5]],'3 và 5')).toEqual({a:8});
});
it('handles grouped prices and counts without using trailing digits as separate inputs',()=>{
  const sales='Giá bán là 80.000 đồng, biến phí 50 000 VND và chi phí cố định: 600.000 đồng. Bán 23 sản phẩm.';
  expect(lessonCalculations(sales).values).toMatchObject({margin:30000,breakEven:20,profit:90000});
  expect(lessonCalculations(sales+' Giá bán là 60.000 đồng.').values).toEqual({});
  const rooms='Trong một đêm, khách sạn có 120 phòng khả dụng, bán được 80 phòng, thu 48.000.000 đồng tiền phòng.';
  expect(lessonCalculations(rooms).values).toMatchObject({adr:600000,revpar:400000});
  expect(()=>calculateSteps({},[['sum','+',48,1]],rooms)).toThrow();
  expect(calculateSteps({},[['a','/',48000000,80]],rooms)).toMatchObject({a:600000});
});
it('tracks the named denominator instead of accepting any percentage in a source',()=>{
  const s='Khoa có 1.200 sinh viên. Khảo sát 120 sinh viên đã trả lời, 66 người thích học qua video.';
  expect(lessonCalculations(s).values).toMatchObject({samplePct:55,respondentSharePct:10});
  expect(factConflicts(s,['55% người trả lời thích học qua video.','Chưa thể kết luận 55% toàn khoa thích cách này.'])).toEqual([]);
  for(const bad of ['10% người trả lời thích học qua video.', '55% toàn khoa thích học qua video.'])
    expect(factConflicts(s,[bad])).not.toEqual([]);
});
it.each([
  ['(8 − 3) × 16 = 80','(8 − 3) × 16 = 48'],
  ['5 + 6 × 4 = 29','5 + 6 × 4 = 44'],
  ['60 / (70 − 40) = 2 giờ','60 / (70 − 40) = 3 giờ'],
  ['48.000.000 / 80 = 600.000 đồng','48.000.000 / 80 = 600 đồng'],
  ['20 ÷ 4 = 5','20 ÷ 0 = 5'],
])('checks the entire equation %s',(good,bad)=>{
  expect(factConflicts('',[good,'Ví dụ sai: '+bad])).toEqual([]);
  expect(factConflicts('',[bad])).not.toEqual([]);
});
