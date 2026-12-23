import {expect,it} from 'vitest';
import {projectRelation} from './lesson-projections';
import type {GenerateH5Input} from './h5-generator';

it.each([
  [10,4,20,12,120,'12','Tải trọng'],
  [8,3,16,10,80,'10','Phản lực Ay'],
  [8,6,10,2.5,20,'2,5','Tải trọng'],
] as const)('anchors the solved reaction to support A, keeping the load at %s m span and %s m offset',(span,at,load,Ay,momentB,value,first)=>{
  const input={beat:{title:'Kiểm chứng mô-men tại B',narration:'Đối chiếu hai mô-men.'}} as GenerateH5Input;
  const rows=projectRelation(input,'pivot-check',{span,at,load,Ay,momentB},['B',first,'Đối chiếu'])!.layers.flat();
  const point=(s:string)=>rows.find(r=>r[0]==='text'&&r[3]===s)!;
  const a=Number(point('A')[1]),b=Number(point('B')[1]);
  const up=rows.find(r=>r[0]==='arrow'&&Number(r[4])<Number(r[2]))!;
  const down=rows.find(r=>r[0]==='arrow'&&Number(r[4])>Number(r[2]))!;
  expect(Number(up[1])).toBe(a);
  expect(Number(up[3])).toBe(a);
  expect((Number(down[1])-a)/(b-a)).toBeCloseTo(at/span);
  const label=point('Ay = '+value+' kN');
  expect(Number(label[1])).toBe(a);
  expect(Number(label[2])-Number(up[2])).toBeGreaterThan(12);
  expect(Number(label[2])-Number(up[2])).toBeLessThan(28);
  expect(rows.some(r=>r[0]==='text'&&String(r[3]).includes('−'+momentB+' kN·m'))).toBe(true);
  expect(rows.some(r=>r[0]==='text'&&String(r[3]).includes('+'+momentB+' kN·m'))).toBe(true);
});
