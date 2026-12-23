import {expect,it} from 'vitest';
import {scalarStep} from '@/core/lesson-scalar';
import {lessonProgram} from '@/core/lesson-program';
import {relationConflicts,relationView} from '@/core/lesson-relations';
import {boardLayout,portraitLayout} from './lesson-scene';
import {relationDrawing} from './lesson-relation-drawing';
import type {GenerateH5Input} from './h5-generator';

function drawing(lessonPrompt:string,narration:string){
  const beat={title:'Tính toán',narration};
  const view=relationView(lessonPrompt,beat);
  if(!view)return;
  return relationDrawing({beat,lessonPrompt} as GenerateH5Input,view);
}
it('uses the same arithmetic across domains, with evidence for both operands',()=>{
  for(const source of ['Hai kiện 18 kg và 7 kg.','Đo 18 kg, bổ sung 7 kg.']){
    const beat={title:'Tổng',narration:'Lấy 18 cộng 7 bằng 25 kg.'};
    expect(lessonProgram(source,[beat]).shots[0]?.view).toBe('scalar');
    expect(scalarStep(source,beat.narration)).toMatchObject({result:25,unit:'kg'});
    expect(scalarStep(source,'18 + 7 = 28 kg.')?.error).toBeTruthy();
    expect(scalarStep(source,'18 + 9 = 27 kg.')).toBeUndefined();
    expect(scalarStep(source,'18 + 7 = 25 kg. Khi thêm 3 kg thì sao?')).toBeUndefined();
    expect(scalarStep(source,'18 + 7 = 25 cm.')).toBeUndefined();
  }
  expect(scalarStep('7 bao. Soạn 6 cảnh.','7 + 6 = 13')).toBeUndefined();
  expect(scalarStep('5 và 0','5 / 0 = 0')).toBeUndefined();
});
it('derives reserve and rejects contradictory totals for different dimensions',()=>{
  const s='Sàn chữ nhật dài 8 m, rộng 5 m, dày 200 mm. Một lỗ mở xuyên hình chữ nhật 2 m × 1 m nằm hoàn toàn bên trong. Dự phòng thêm 5% trên thể tích thuần.';
  expect(JSON.stringify(drawing(s,'Dự phòng 5%, tính lượng đặt.'))).toContain('7,98 m³');
  expect(relationConflicts(s,['Lượng đặt là 8,4 m³.'])).toHaveLength(1);
  expect(relationConflicts(s,['Lượng đặt là 7,98 m³.'])).toEqual([]);
  expect(drawing(s+' Dự phòng thêm 2% trên thể tích thuần.','Dự phòng và lượng đặt.')).toBeUndefined();
});
it('computes opposite crop axes on a portrait target',()=>{
  const r=drawing('Ảnh gốc 1200 × 800 px, khung 400 × 400 px.','Đối chiếu phần cắt và phần trống.');
  expect(JSON.stringify(r)).toContain('Cắt chiều rộng');
  expect(JSON.stringify(r)).toContain('1/3');
});
it('does not confuse queue values with parts of words or evaluate arbitrary Python',()=>{
  const s="deque ban đầu rỗng. append('X'), append('Y'), popleft().";
  const b={title:'FIFO',narration:'append X rồi Y, popleft lấy X.'};
  expect(relationView(s,b)).toBe('queue-start');
  expect(relationView(s,{...b,narration:'append XYZ rồi popleft.'})).toBeUndefined();
  expect(relationView(s+' appendleft(4)',b)).toBeUndefined();
});
it('allocates six different placements across a lesson independent of rendering order',()=>{
  for(let e=0;e<6;e++){
    const scenes=[5,0,1,4,3,2].map(beatIndex=>({beatIndex,episodeOrdinal:e,sequence:Array(6)}) as unknown as GenerateH5Input);
    expect(new Set(scenes.map(boardLayout)).size).toBe(6);
    expect(new Set(scenes.map(input=>portraitLayout(input,['a','b','c'],false))).size).toBe(6);
  }
});
it('selects the last operation when a speaker derives two rates before taking the mean',()=>{
  const src='Bài A có 36 lượt tương tác trên 120 lượt hiển thị, bài B có 50 trên 250.';
  const beat={title:'Tỷ lệ từng bài',narration:'36 chia 120 và 50 chia 250.'};
  expect(relationView(src,beat)).toBe('separate-rates');
  expect(relationView(src,{...beat,narration:beat.narration+' Lấy trung bình cộng, chia 2.'})).toBe('equal-weights');
});
