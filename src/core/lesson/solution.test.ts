import {describe,it,expect} from 'vitest';
import {lessonProgram} from '../lesson-program';
import {relationConflicts,solvedRelations} from '../lesson-relations';
import {checkProjection} from './coverage';
import {solvedDrawing} from '../../server/lesson-solved-drawing';
import {traceIssues} from './obligations';
import {planCues} from './cues';

const beat=(narration:string)=>({title:'Ví dụ',narration});
const source='Ảnh gốc 1200 × 800 px, khung 400 × 400 px. Tâm ảnh trùng tâm khung.';
describe('Teaching operation → calculation → projected evidence',()=>{
  it('computes the two bands on opposite axes, using the correct pixel spaces',()=>{
    const beats=['Phủ kín hệ số rộng và cao. Cắt mỗi mép mất 200 pixel gốc.',
      'Trọn ảnh, mỗi bên trống 66,67 pixel màn hình.',
      'Cắt hai dải ở mép. Cách trọn ảnh chừa hai dải trống.'].map(beat);
    const {shots}=lessonProgram(source,beats);
    expect(shots.map(x=>x?.view)).toEqual(['fit-cover','fit-contain','fit-both']);
    expect(shots[0]?.steps.at(-1)?.value).toBe(200);
    expect(shots[1]?.steps.at(-1)?.value).toBeCloseTo(200/3);
    for(const shot of shots){
      const rows=solvedDrawing(shot!,solvedRelations(source))!.layers.flat();
      expect(checkProjection(shot!,rows)).toEqual([]);
      const band=rows.filter(r=>r[0]==='rect')[1];
      band[1]=Number(band[1])+14;
      expect(checkProjection(shot!,rows).length).toBeGreaterThan(0);
    }
    expect(relationConflicts(source,['Mỗi mép mất 201 pixel gốc.'])).not.toEqual([]);
    expect(lessonProgram(source+source,beats).shots[0]?.view).not.toBe('fit-cover');
  });
  it('plans the requested operation rather than a circuit premise',()=>{
    const s='R1 = 4 Ω và R2 = 8 Ω nối tiếp vào nguồn 24 V.';
    const shots=lessonProgram(s,[beat('Vòng kín. Cộng điện trở tương đương.'),
      beat('So sánh công suất R1 và R2 tính theo oát.')]).shots;
    expect(shots.map(p=>p?.view)).toEqual(['series-sum','load-power']);
    expect(shots[1]?.steps.map(v=>v.value)).toEqual([12,2,8,16,16,32]);
    const rows=solvedDrawing(shots[1]!,solvedRelations(s))!.layers.flat();
    expect(checkProjection(shots[1]!,rows)).toEqual([]);
    rows.filter(r=>r[0]==='rect')[0][3]=490;
    expect(checkProjection(shots[1]!,rows)).not.toEqual([]);
  });
  it('requires the drain and handler when the operation is paraphrased',()=>{
    const spoken='Rút nốt X, Y rồi thử popleft, bắt bằng try...except IndexError.';
    const check=(lines:string[])=>traceIssues('deque',spoken,JSON.stringify({lines}));
    expect(check(['try: q.popleft()','except IndexError: pass'])).not.toEqual([]);
    expect(check(['while q: q.popleft()','try: q.popleft()','except IndexError: pass'])).toEqual([]);
  });
  it('anchors the second model at the second method, not a short intervening clause',()=>{
    const cues=planCues('fit-both','Phủ kín. Cắt mỗi mép. Kể cả bốn góc. Trọn ảnh thì chừa hai dải.');
    expect(cues?.at(-1)).toMatch(/^Trọn ảnh/);
  });
});

it('counts changed colours once and rejects missing and duplicated rods',async()=>{
  const {relationDrawing}=await import('../../server/lesson-relation-drawing');
  const lessonPrompt='Trừ có nhớ. Có 52 que. Bớt 27 que.';
  const b=beat('Tháo một bó chục thành 10 que rời.');
  const plan=lessonProgram(lessonPrompt,[b]).shots[0]!;
  expect(plan.view).toBe('exchange-ten');
  for(const history of [[],[{beatId:'previous',html:'data-projection="exchange-ten"'}]]){
    const input={lessonPrompt,beat:b,varietyPlan:{priorScenes:history}};
    const rows=relationDrawing(input as unknown as Parameters<typeof relationDrawing>[0],plan.view)!.layers.flat();
    expect(checkProjection(plan,rows)).toEqual([]);
    const i=rows.findIndex(r=>r[7]==='rod'&&r[5]==='accent');
    expect(i).toBeGreaterThan(0);
    expect(checkProjection(plan,rows.filter((_,j)=>j!==i))).not.toEqual([]);
    rows[i]=rows[i-1];
    expect(checkProjection(plan,rows)).not.toEqual([]);
  }
});
