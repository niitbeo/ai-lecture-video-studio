import {expect,it} from 'vitest';
import {actionSequence} from '@/core/lesson/action-sequence';
import {renderPlan} from '@/core/lesson/render-plan';
import {checkProjection} from '@/core/lesson/coverage';
import {relationConflicts,relationView,solvedRelations} from '@/core/lesson-relations';
import {actionDrawing,checkActions} from './lesson-action-drawing';
import {relationDrawing} from './lesson-relation-drawing';
import type {GenerateH5Input} from './h5-generator';

const rooms='Một đêm có 25 phòng sẵn bán, thuê 12 phòng đơn giá 500.000 đồng và 3 phòng đôi giá 900.000 đồng. Doanh thu đồ uống 400.000 đồng.';
const beat={title:'Phân loại',narration:'12 phòng đơn, 3 phòng đôi, đồ uống riêng. Cần tính ADR trên 25 phòng sẵn bán hay phòng đã bán?'};
it('keeps the count, category, per-room price and excluded revenue together',()=>{
  const seq=actionSequence(solvedRelations(rooms),beat)!;
  expect(seq.actions.map(a=>[a.name,a.result])).toEqual([
    ['12 phòng đơn','500.000 đ/phòng'],['3 phòng đôi','900.000 đ/phòng'],
    ['Đồ uống · tách riêng','400.000 đ'],['25 phòng sẵn bán','Công suất · ADR · RevPAR ?']]);
  expect(relationConflicts(rooms,[beat.narration])).toEqual([]);
  expect(relationConflicts(rooms,['3 phòng đơn giá 900.000 đồng'])).toHaveLength(2);
  const {layers,cues}=actionDrawing(seq,beat.narration);
  expect(cues).toHaveLength(4);
  expect(checkActions(seq,layers)).toEqual([]);
  const moved=structuredClone(layers);
  moved[0].filter(r=>r[0]==='text')[1][2]=350;
  expect(checkActions(seq,moved)).not.toEqual([]);
  const swapped=structuredClone(layers);
  [swapped[0][0][3],swapped[1][0][3]]=[swapped[1][0][3],swapped[0][0][3]];
  expect(checkActions(seq,swapped)).not.toEqual([]);
});
it('binds room groups in spoken order without disclosing prices from a later step',()=>{
  const seq=actionSequence(solvedRelations(rooms),{...beat,narration:'25 phòng sẵn bán, thuê 3 phòng đôi và 12 phòng đơn. Đồ uống 400.000 đồng ghi riêng.'})!;
  expect(seq.actions.map(a=>[a.name,a.result])).toEqual([
    ['Sẵn bán','25 phòng'],['Phòng đôi','3 phòng đã thuê'],['Phòng đơn','12 phòng đã thuê'],['Đồ uống · tách riêng','400.000 đ']]);
});
function solve(lessonPrompt:string,narration:string){
  const beat={title:'Minh họa',narration};
  const view=relationView(lessonPrompt,beat)!;
  const plan=renderPlan(solvedRelations(lessonPrompt),beat,view);
  const scene=relationDrawing({lessonPrompt,beat} as GenerateH5Input,view)!;
  const rows=scene.layers.flat();
  expect(checkProjection(plan,rows)).toEqual([]);
  return {plan,rows};
}
it('uses one displacement scale even on a return past the origin',()=>{
  const source='Chiều dương sang phải. Từ x = 3 m lúc t = 0, chạy sang phải 1 m/s trong 2 s, dừng 1 s, rồi sang trái 2 m/s trong 3 s.';
  const {plan,rows}=solve(source,source);
  const [first,last]=rows.filter(r=>r[0]==='arrow'&&r[5]!=='ink');
  expect(Number(last[1])-Number(last[3])).toBeCloseTo(3*(Number(first[3])-Number(first[1])));
  last[3]=first[1];
  expect(checkProjection(plan,rows)).toHaveLength(1);
});
it('rejects exchanged labels on correct rows of counting sticks',()=>{
  const src='Trừ có nhớ. Lớp có 73 cuốn sách. Bạn mượn 19 cuốn.';
  const {rows,plan}=solve(src,'Tháo một bó chục, còn 6 bó chục và 13 que rời.');
  const a=rows.find(r=>r[3]==='6 bó chục')!,b=rows.find(r=>r[3]==='13 que rời')!;
  [a[2],b[2]]=[b[2],a[2]];
  expect(checkProjection(plan,rows)).toHaveLength(1);
});
it('completes both comparisons when a clause also explains the verb',()=>{
  const src='So sánh hơn với than, tính từ fast và cheap.';
  const {rows}=solve(src,'A car is faster than a bus. Walking is cheaper than taking a taxi. Hai chủ ngữ số ít dùng is.');
  expect(rows.filter(r=>r[0]==='text').map(r=>r[3])).toEqual(expect.arrayContaining(['A car is faster','than a bus','Walking is cheaper','than taking a taxi']));
});
it('checks source power against the independent sum of the loads',()=>{
  const src='Mạch nối tiếp R₁ = 4 Ω và R₂ = 6 Ω mắc vào nguồn 20 V.';
  const {rows}=solve(src,'Kiểm tra nguồn bằng cách nhân. Tổng công suất là hai công suất cộng lại. So sánh sụt áp.');
  expect(rows.map(r=>r[3])).toEqual(expect.arrayContaining(['20 V × 2 A = 40 W','16 W + 24 W = 40 W','U₁ = 8 V < U₂ = 12 V']));
});
it('keeps exposure weights distinct from engagement weights',()=>{
  const source='Bài A có 20 lượt tương tác trên 100 lượt hiển thị, bài B có 30 trên 300.';
  const {rows}=solve(source,'Bài A góp 100, bài B góp 300 hiển thị. Tương tác là 20 và 30. Bài B chi phối mẫu số.');
  const bars=rows.filter(r=>r[0]==='rect');
  expect(bars.map(r=>r[3])).toEqual([129,387,206.4,309.6]);
  const pooled=solve(source,'Tỷ lệ gộp. Tổng tương tác là 50. Tổng hiển thị là 400. Lấy 50 chia 400.');
  expect(pooled.rows.some(r=>r[3]==='50 / 400 = 12,5%')).toBe(true);
});
it('unpacks then subtracts in the same scene, with the crosses anchored to the removed units',()=>{
  const source='Phép trừ có nhớ. Có 52 quả cam. Bán 27 quả.';
  const {plan,rows}=solve(source,'Tách một bó chục, còn 4 bó và 12 que rời. 12 trừ 7 còn 5. 4 bó trừ 2 bó còn 2.');
  expect(plan.view).toBe('exchange-remove');
  expect(plan.steps.at(-1)?.value).toBe(25);
  const cross=rows.find(r=>r[0]==='line'&&r[5]==='accent'&&r[1]!==r[3])!;
  cross[1]=Number(cross[1])+24;
  expect(checkProjection(plan,rows)).not.toEqual([]);
  expect(relationConflicts(source,['12 trừ 7 còn 4.'])).not.toEqual([]);
});
it('rejects swapped vertices and a misidentified base even when the other numbers are right',()=>{
  const source='Hình hộp chữ nhật AB = 5 cm, BC = 12 cm, AA′ = 7 cm.';
  const {plan,rows}=solve(source,'Tam giác ABC vuông tại B. Bình phương hai cạnh tính AC.');
  expect(plan.view).toBe('base-hypotenuse');
  expect(plan.steps.at(-1)?.value).toBe(13);
  const a=rows.find(r=>r[3]==='A')!,b=rows.find(r=>r[3]==='B')!;
  [a[3],b[3]]=['B','A'];
  expect(checkProjection(plan,rows)).not.toEqual([]);
  expect(relationConflicts(source,['AC bằng 12 cm.'])).not.toEqual([]);
});
it('does not turn unrelated historical dates into a library case',()=>{
  const model=solvedRelations('Sử liệu năm 1801, 1822, 1853.');
  const narration='Đề nghị 1801. Báo 1853 dựa vào sổ 1822, không độc lập.';
  expect(actionSequence(model,{...beat,narration})).toBeUndefined();
});

it('rejects dimensions moved from the inner area to the outer edge',()=>{
  const source='Sân hình chữ nhật dài 20 m, rộng 12 m. Lối đi rộng đều 2 m bên trong bốn cạnh.';
  const {plan,rows}=solve(source,'Diện tích lối đi bằng tổng diện tích trừ phần ở giữa.');
  expect(plan.view).toBe('border-difference');
  const dimensions=rows.find(r=>r[3]==='16 m × 8 m')!;
  dimensions[2]=305;
  expect(checkProjection(plan,rows)).not.toEqual([]);
});
it('distinguishes empty-queue guards from an actual dequeue',()=>{
  const source="Python deque ban đầu rỗng. append('A'), append('B'). Lấy đến khi rỗng.";
  const narration='Có hai cách. Kiểm tra if q trước khi gọi popleft. Hoặc bọc trong try và bắt ngoại lệ IndexError.';
  const {plan,rows}=solve(source,narration);
  expect(plan.view).toBe('fifo-guard');
  expect(rows.map(r=>r[3])).toContain('except IndexError: pass');
  expect(rows.map(r=>r[3])).not.toContain('Lấy A ở đầu');
});
