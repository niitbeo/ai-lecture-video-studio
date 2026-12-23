import {it,expect} from 'vitest';
import {proofDraft} from './proof-drawing';
import type {GenerateH5Input} from './h5-generator';

function drawing(source:string,title:string,narration:string){
  const input={lessonPrompt:source,beat:{title,narration}} as GenerateH5Input;
  return proofDraft(input,['Đề bài','Phép tính','Đối chiếu'])!.layers;
}

it.each([
  [6,3,12,2,6,2,4],
  [8,8,24,4,6,3,3],
  [4,12,36,3,12,9,3],
])('shows the whole equivalent circuit at %d Ω, %d Ω and %d V',(r1,r2,u,r,i,a,b)=>{
  const layers=drawing('Mạch song song '+r1+' Ω và '+r2+' Ω, nguồn '+u+' V.',
    'Kiểm chứng ngược trên mạch tương đương',
    'Nối Rtđ '+r+' Ω vào nguồn '+u+' V. Lấy '+u+' chia '+r+' được '+i+' A, khớp tổng hai nhánh.');
  const labels=layers.flat().filter(m=>m[0]==='text').map(m=>m[3]);
  expect(labels).toEqual(expect.arrayContaining(['+','−','U = '+u+' V','Rtđ = '+r+' Ω','I = U / Rtđ',
    'I = '+u+' V / '+r+' Ω = '+i+' A','I₁ + I₂ = '+a+' A + '+b+' A = '+i+' A','Rtđ < R₁   và   Rtđ < R₂']));
  const base=layers[0];
  const [_,x,y,w,h]=base.find(m=>m[0]==='rect')!;
  const center=Number(x)+Number(w)/2;
  const segments=base.filter(m=>m[0]==='line');
  expect(segments.some(m=>m[3]===center&&m[4]===y)).toBe(true);
  expect(segments.some(m=>m[1]===center&&m[2]===Number(y)+Number(h))).toBe(true);
  const arrow=base.find(m=>m[0]==='arrow')!;
  // Conventional current enters the equivalent resistor from the positive rail.
  expect(arrow[2]).toBeLessThan(arrow[4] as number);
  expect(arrow.slice(1,5)).toEqual([center,arrow[2],center,y]);
  expect(segments.some(m=>m[3]===center&&m[4]===arrow[2]&&Number(m[1])<center)).toBe(true);
});

it('does not draw an equivalent resistor for the current through a single branch',()=>{
  const source='Mạch song song 6 Ω và 3 Ω, nguồn 12 V.';
  const layers=drawing(source,'Dòng nhánh 1','Lấy 12 V chia 6 Ω được 2 A qua R₁.');
  const labels=layers.flat().filter(m=>m[0]==='text').map(m=>m[3]);
  expect(labels).toContain('Dòng nhánh 1');
  expect(labels.join(' ')).not.toContain('Rtđ');
});
