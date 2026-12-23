import {factConflicts} from '../core/lesson-evidence';
import {describe,expect,it} from 'vitest';
import {proofPlan} from '../core/lesson-proofs';
import {compileLessonScene,plannedSceneData} from './lesson-scene';
import type {GenerateH5Input} from './h5-generator';
import {renderTransfer} from './lesson-flow';
import {bindRenderedLesson,staleLesson} from './lesson-lineage';
import {drawProof} from './proof-drawing';

const shot=(narration:string)=>({title:'Đối chiếu',narration});
describe('source-bound teaching plans',()=>{
  it('substitutes unseen quantities and emits the same drawing on regeneration',()=>{
    const source='Có 450 sinh viên. Trong 150 người trả lời có 66 người thích đọc sách.';
    const beats=[shot('66 trong 150 người trả lời, tức 44%.'),shot('Tỷ lệ 44% trong 150 người trả lời là 66 người.')];
    const [one,two]=proofPlan(source,beats);
    expect(one?.proof).toMatchObject({kind:'operation',op:'%',inputs:[{key:'votes',value:66},{key:'respondents',value:150}],output:{value:44}});
    expect(two?.layout).not.toBe(one?.layout);
    expect(proofPlan(source,beats)).toEqual([one,two]);
    const draft=drawProof(one!)!;
    expect(draft[1][0][3]).toBeCloseTo(520*.44);
    expect(proofPlan(source.replace('66','90'),beats)).toEqual([undefined,undefined]);
  });
  it('refuses an invented result, absent operands and a negative example',()=>{
    for(const line of ['9 × 4 = 37','9 × 5 = 45','Sai: 9 × 4 = 36','9 × 4 = 36?','9 / 0 = 0'])
      expect(proofPlan('Hai số 9 và 4.',[shot(line)])[0]).toBeUndefined();
    expect(proofPlan('Hai số 9 và 4.',[shot('9 × 4 = 36')])[0]?.proof.kind).toBe('operation');
  });
  it('keeps actual units and uses a verbatim strict-source excerpt only',()=>{
    const source='Một khách sạn có 72 phòng khả dụng, bán 48 phòng trong một đêm, thu 36000000 đồng tiền phòng.';
    const input={beat:{title:'Đơn giá',narration:'RevPAR là 36.000.000 đồng chia 72 phòng khả dụng bằng 500.000 đồng mỗi phòng khả dụng.',
      diagramLabels:['36.000.000 đồng','72 phòng khả dụng','RevPAR 500.000 đồng']},
      groundingMode:'strict-source',sourceExcerpt:source,fullSourceText:source,disableInteractiveControls:true} as GenerateH5Input;
    expect(factConflicts(source,[input.beat.narration.replace('500.000','600.000')])).not.toEqual([]);
    expect(factConflicts(source,[input.beat.narration.replace('72 phòng','48 phòng')])).not.toEqual([]);
    const data=plannedSceneData(input);
    expect(data).toBeDefined();
    expect(compileLessonScene(data!,input)).toContain('500.000 đồng/phòng khả dụng');
    expect(plannedSceneData({...input,fullSourceText:'nguồn khác'})).toBeUndefined();
  });
  it('rejects swapped transfer endpoints, wrong clauses and negation',()=>{
    const data={from:'Máy A',to:'máy B',item:'gói',phrase:'gửi gói'};
    expect(renderTransfer(data,'Máy A gửi gói đến máy B.',[],s=>s)).toContain('data-transfer');
    for(const speech of ['máy B gửi gói đến Máy A.','Máy A không gửi gói đến máy B.','Máy A gửi gói đi. Bên kia có máy B.'])
      expect(()=>renderTransfer(data,speech,[],s=>s)).toThrow();
  });
  it('retains backward compatibility and invalidates only modified dependencies',()=>{
    const html='<html><body>lesson</body></html>', beat={...shot('Hộp có 12 bút.'),diagramLabels:['12 bút']};
    const stamped=bindRenderedLesson(html,beat,'Đề gốc');
    expect(bindRenderedLesson(stamped,beat,'Đề gốc')).toBe(stamped);
    expect(staleLesson(html,beat)).toBe(false);
    expect(staleLesson(stamped,beat,'Đề gốc')).toBe(false);
    expect(staleLesson(stamped,beat,'Đề mới')).toBe(true);
    for(const change of [{narration:'Hộp có 13 bút.'},{diagramLabels:['13 bút']},{sourceRef:'trang 5'}])
      expect(staleLesson(stamped,{...beat,...change},'Đề gốc')).toBe(true);
  });
});

it('checks a named measurement against the quantity rather than the measured device',()=>{
  const exercise='Hai điện trở 12 Ω và 6 Ω mắc song song vào nguồn một chiều 24 V.';
  expect(factConflicts(exercise,['U1 trên R1: 24 V','I₂ qua R₂ = 4 A'])).toEqual([]);
  for(const bad of ['U₁ trên R₁: 12 V','U1 trên R1: 24 Ω','R1: 24 V','I1 qua R2 = 2 A'])
    expect(factConflicts(exercise,[bad]),bad).not.toEqual([]);
});

it('keeps the percentage multiplier outside the denominator at the height of the fraction bar',()=>{
  const source='Một khoa có 200 sinh viên. Có 100 người tự nguyện trả lời khảo sát trực tuyến. Có 60 người thích xem video.';
  const make=(narration:string)=>({title:'Phân tích khảo sát',narration});
  const plan=proofPlan(source,[make('60 trong 100 người trả lời, tức 60%.'),
    make('Lấy 100 chia 200 rồi nhân 100, tỷ lệ tham gia trên tổng thể là 50%.')])[1]!;
  expect(plan.layout).toBe('fraction');
  const rows=drawProof(plan)!.flat();
  const bar=rows.find(r=>r[0]==='line')!;
  const factor=rows.find(r=>r[3]==='× 100%')!;
  expect(factor[2]).toBe(bar[2]);
  expect(factor[1]).toBeGreaterThan(bar[3] as number);
  expect(rows.some(r=>String(r[3]).startsWith('= 50'))).toBe(true);
});

it('distinguishes a profit cross-check from the break-even quantity in the same sentence',()=>{
  const source='Một xưởng chỉ sản xuất một loại sản phẩm. Chi phí cố định 600000 đồng. Giá bán 80000 đồng, biến phí 50000 đồng cho mỗi sản phẩm. Hòa vốn ở đâu và kết quả khi bán 25 sản phẩm là gì?';
  const verify=(n:number)=>proofPlan(source,[{title:'Kiểm tra ngược',narration:'Lấy 25 nhân 30.000 rồi trừ 600.000 đồng, ra lãi '+n+' đồng. Hòa vốn ở 20 sản phẩm.'}])[0];
  expect(verify(150000)?.proof).toMatchObject({kind:'net-check',quantity:25,margin:30000,fixed:600000,profit:150000});
  expect(verify(150001)?.proof.kind).not.toBe('net-check');
});
