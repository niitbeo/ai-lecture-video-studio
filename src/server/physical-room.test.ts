import {expect,it} from 'vitest';
import type {GenerateH5Input} from './h5-generator';
import {projectRelation} from './lesson-projections';
import {compileLessonScene,plannedSceneData} from './lesson-scene';

const beat={title:'Phòng thông thủy',narration:'Phòng thực dài 9 m, rộng 6 m. Trên bản vẽ tỉ lệ 1:100, hai cạnh dài bao nhiêu cm?',
  diagramLabels:['Dài 9 m','Rộng 6 m','Bản vẽ 1:100']};
const input={beat,lessonPrompt:'Phòng chữ nhật thông thủy dài 9 m, rộng 6 m. Trên bản vẽ tỉ lệ 1:100, hai cạnh dài bao nhiêu cm?',
  disableInteractiveControls:true,groundingMode:'open-knowledge',h5Mode:'opening-intro'} as GenerateH5Input;

it.each(['16:9','9:16'] as const)('compiles a 9 m × 6 m room without switching renderer at %s',aspectRatio=>{
  const scene={...input,aspectRatio};
  const draft=plannedSceneData(scene);
  expect(draft).toBeTruthy();
  const html=compileLessonScene(draft!,scene);
  expect(html).toContain('Phòng thực');
  expect(html).toContain('9 m');
  expect(html).toContain('6 m');
});

it.each([[9,6],[12,7],[6,9],[8,8],[15,1],[2,21],[10.5,6.75]])(
  'fits both axes of a %s × %s room without swapping its dimension labels',(lengthM,widthM)=>{
    const model=projectRelation(input,'physical-room',{lengthM,widthM},[])!;
    const [room,title,horizontal,vertical]=model.layers.flat();
    const x=Number(room[1]),y=Number(room[2]),w=Number(room[3]),h=Number(room[4]);
    expect(w/h).toBeCloseTo(lengthM/widthM,10);
    expect(x+w/2).toBeCloseTo(300);
    expect(w).toBeLessThanOrEqual(410.0001);
    expect(h).toBeLessThanOrEqual(267.0001);
    expect(horizontal[1]).toBeCloseTo(x+w/2);
    expect(horizontal[2]).toBeGreaterThan(y+h);
    expect(horizontal[2]).toBeLessThan(385);
    expect(horizontal[3]).toBe(lengthM.toLocaleString('vi-VN')+' m');
    expect(vertical[2]).toBeCloseTo(y+h/2);
    expect(vertical[1]).toBeGreaterThan(x+w);
    expect(vertical[3]).toBe(widthM.toLocaleString('vi-VN')+' m');
    expect(Number(vertical[1])+String(vertical[3]).length*25*.73/2).toBeLessThan(600);
    if(w<190||h<65)expect(Number(title[2])+16).toBeLessThan(y);
  });

it.each([[0,4],[5,-1],[NaN,7],[9,Infinity]])('refuses nonphysical dimensions %s × %s',(lengthM,widthM)=>{
  expect(projectRelation(input,'physical-room',{lengthM,widthM},[])).toBeUndefined();
});
