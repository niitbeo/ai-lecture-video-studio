import {it,expect} from 'vitest';
import {relationConflicts,solvedRelations} from '@/core/lesson-relations';
import {visualClaimDrift} from '@/core/lesson-claims';
import {lessonProgram} from '@/core/lesson-program';
import {compileLessonScene,plannedSceneData} from './lesson-scene';
import {prepareTeachingStage} from './lesson-stage';
import type {GenerateH5Input} from './h5-generator';

const source='Hai điện trở R₁ = 3 Ω và R₂ = 7 Ω mắc nối tiếp vào nguồn 20 V.';
const beat={title:'Dòng điện',narration:'Theo định luật Ôm, dòng điện I bằng 2 A. I₁ = 2 A. I₂ = 2 A.'};
const input={lessonPrompt:source,beat,groundingMode:'open-knowledge',disableInteractiveControls:true} as GenerateH5Input;
it('derives series quantities, checks speech, labels and untrusted scene retries',()=>{
  expect(lessonProgram(source,[beat]).shots[0]?.view).toBe('series-current');
  expect(plannedSceneData(input)).toContain('20 / 10 = 2 A');
  const html=compileLessonScene(JSON.stringify({steps:['100 A'],layers:[[['text',50,50,'100 A']]]}),input);
  expect(html).toContain('I₁ = I₂ = 2 A');
  expect(html).not.toContain('100 A');
  expect(relationConflicts(source,['I = 2 A','U₁ = 6 V','U₂ = 14 V'])).toEqual([]);
  for(const narration of ['I₂ = 1 A','U₁ = 14 V','R bằng 3 Ω']){
    expect(prepareTeachingStage(source,[{narration}],true).errors.join()).toContain('Kiểm tra lại');
  }
  expect(solvedRelations(source.replace('nối tiếp','song song')).circuit).toBeUndefined();
  expect(solvedRelations(source+' Còn có nguồn 15 V.').circuit).toBeUndefined();
  expect(solvedRelations(source.replace('3 Ω','0 Ω')).circuit).toBeUndefined();
  expect(plannedSceneData({...input,groundingMode:'strict-source',sourceExcerpt:'Một đoạn không đủ dữ kiện.'})).toBeUndefined();
});
it('keeps per-group and pooled denominators distinct',()=>{
  const topic='Bài A có 20 lượt tương tác trên 100 lượt hiển thị, bài B có 30 trên 300.';
  expect(solvedRelations(topic).pool).toMatchObject({combined:12.5,mean:15,total:400});
  expect(relationConflicts(topic,['Tỷ lệ gộp là 15%'])).toHaveLength(1);
  expect(relationConflicts(topic,['Trung bình cộng là 15%. Tỷ lệ gộp bằng 12,5%'])).toEqual([]);
  expect(solvedRelations(topic.replace('trên 300','trên 0')).pool).toBeUndefined();
});
it('solves only a fully specified rectangular opening and converts thickness once',()=>{
  const src='Bản sàn chữ nhật dài 9 m, rộng 4 m dày đều 20 cm. Một lỗ mở xuyên hình chữ nhật 3 m × 2 m nằm hoàn toàn bên trong.';
  expect(solvedRelations(src).slab).toMatchObject({area:30,volume:6});
  expect(relationConflicts(src,['Thể tích thuần là 5 m³'])).toHaveLength(1);
  expect(relationConflicts(src,['Đổi chiều dày 20 cm về 0,2 m, diện tích thuần bằng 30 m².'])).toEqual([]);
  expect(relationConflicts(src,['Chiều dày 20 cm = 2 m, diện tích thuần bằng 31 m².'])).toHaveLength(2);
  expect(solvedRelations(src.replace('3 m ×','30 m ×')).slab).toBeUndefined();
});
it('derives the direction at the common vertex and conserves regrouped units',()=>{
  expect(solvedRelations('A(2, 3), B(12, 3), C(5, 7)').triangle).toMatchObject({dot:30,dx:3,dy:4,squared:25});
  const src='Trừ có nhớ. Lớp có 73 cuốn sách. Bạn mượn 19 cuốn.';
  expect(solvedRelations(src).regroup).toMatchObject({tens:6,ones:13});
  expect(relationConflicts(src,['Đổi một chục, biến 7 bó chục và 3 que rời thành 6 bó chục và 13 que rời.'])).toEqual([]);
  expect(relationConflicts(src,['Tháo một bó chục, còn 7 bó chục và 13 que rời.'])).toHaveLength(1);
});
it.each([
  ['Hai tài liệu cùng gốc, không độc lập.','2 nguồn SAI','Hai tài liệu cùng một nguồn'],
  ['Tính tỷ lệ gộp và trung bình cộng.','TB 20% SAI','Trung bình cộng 20%'],
  ['Năng lượng qua bậc tiêu thụ.','Mất nhiệt','Năng lượng không chuyển bậc'],
])('retains qualifiers on %s',(speech,bad,good)=>{
  expect(visualClaimDrift(speech,[bad])).toHaveLength(1);
  expect(visualClaimDrift(speech,[good])).toEqual([]);
});
it('requires complete, unique and ordered speech cues for a supplied drawing',()=>{
  const args={beat:{title:'Thử',narration:'Lúc đầu. Quan sát. Cuối cùng.'}} as GenerateH5Input;
  const compile=(cues:string[])=>compileLessonScene(JSON.stringify({steps:['Vị trí','Dịch chuyển'],cues,
    layers:[[['circle',80,50,30]],[['circle',270,150,40]]]}),args);
  expect(compile(['Lúc đầu','Cuối cùng'])).toContain('Cuối cùng');
  for(const invalid of [['Cuối cùng','Lúc đầu'],['Lúc đầu'],['Ban đầu','Cuối cùng']])
    expect(()=>compile(invalid)).toThrow();
});

it('keeps grammar guides outside model JSON and retains a speech cue for every example',()=>{
  const examples=['Lan is taller than Mai.','The bus is faster than the bike.','This bag is lighter than that bag.'];
  const data={...input,lessonPrompt:'Tiếng Anh so sánh hơn.',beat:{...input.beat,
    narration:'Cấu trúc so sánh hơn. '+examples.join(' '),diagramLabels:examples}} as GenerateH5Input;
  const draft=plannedSceneData(data)!;
  expect(JSON.parse(draft).cues).toEqual(examples);
  expect(JSON.parse(draft).foundation).toBeUndefined();
  expect(compileLessonScene(draft,data)).toContain('be   →   is');
  expect(()=>compileLessonScene(JSON.stringify({...JSON.parse(draft),foundation:[]}),data)).toThrow();
});
