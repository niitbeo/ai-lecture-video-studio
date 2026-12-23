import {expect,it} from 'vitest';
import {proofPlan} from './lesson-proofs';
import {lessonFacts} from './lesson-facts';

const source='Hai điện trở 6 Ω và 3 Ω mắc song song vào nguồn một chiều 12 V.';
const check={
  title:'Kiểm chứng ngược trên mạch tương đương',
  narration:'Kiểm tra ngược bằng Rtđ 2 Ω nối nguồn 12 V. Lấy 12 chia 2 được 6 A, khớp tổng hai nhánh.',
  diagramLabels:['Rtđ = 2 Ω, U = 12 V','12 V chia 2 Ω','Khớp quy tắc nút: 6 A'],
};

it('binds the exact target, not just a matching set of operand values',()=>{
  const [total,first,node]=proofPlan(source,[check,
    {title:'Dòng nhánh 1',narration:'Qua R1, lấy 12 V chia 6 Ω được 2 A.'},
    {title:'Quy tắc nút',narration:'Tổng hai nhánh, lấy 2 A cộng 4 A được 6 A.'},
  ]);
  expect(total?.proof).toMatchObject({kind:'operation',op:'/',
    inputs:[{key:'volts',value:12,unit:'V'},{key:'resistance',value:2,unit:'Ω'}],
    output:{key:'current',value:6,unit:'A',basis:'volts / resistance'}});
  expect(first?.proof).toMatchObject({op:'/',inputs:[{key:'volts'},{key:'r1'}],output:{key:'i1',value:2}});
  expect(node?.proof).toMatchObject({op:'+',inputs:[{key:'i1'},{key:'i2'}],output:{key:'current',value:6}});
});

it.each([
  [8,8,24,4,6],
  [12,6,24,4,6],
  [4,12,36,3,12],
])('verifies changed operands for %d Ω, %d Ω, %d V',(a,b,v,r,i)=>{
  const src='Mạch song song '+a+' Ω và '+b+' Ω, nguồn '+v+' V.';
  const [plan]=proofPlan(src,[{title:'Mạch tương đương',narration:v+' V / '+r+' Ω = '+i+' A.'}]);
  expect(plan?.proof).toMatchObject({op:'/',inputs:[{key:'volts',value:v},{key:'resistance',value:r}],
    output:{key:'current',value:i}});
});

it('distinguishes a node sum from a cross-check when the speaker mentions both',()=>{
  const narration='Dòng tổng là 2 A cộng 4 A được 6 A. Dùng Rtđ, lấy 12 V chia 2 Ω được 6 A.';
  const run=(title:string)=>proofPlan(source,[{title,narration}])[0]?.proof;
  expect(run('Mạch tương đương')).toMatchObject({op:'/'});
  expect(run('Quy tắc nút')).toMatchObject({op:'+'});
  expect(run('Đối chiếu')).toBeUndefined();
});

it('rejects contradictory roles, units, missing source, and an unrelated cached ledger',()=>{
  for(const narration of [
    'Lấy 12 V chia 6 Ω được 2 A.',
    'Lấy 2 Ω chia 12 V được 6 A.',
    'Lấy 12 Ω chia 2 V được 6 A.',
    'Lấy 12 V chia 2 Ω được 6 Ω.',
    'Ví dụ sai: 12 V / 2 Ω = 6 A.',
  ])expect(proofPlan(source,[{...check,narration}])[0],narration).toBeUndefined();
  expect(proofPlan('Mạch điện',[check],lessonFacts(source))[0]).toBeUndefined();
  expect(proofPlan(source.replace('12 V','36 V'),[check],lessonFacts(source))[0]).toBeUndefined();
  expect(proofPlan(source,[{title:'Nhiệt độ',narration:'Đọc 12, 2 và 6.'}])[0]).toBeUndefined();
});

it('keeps roles and unit families outside circuit exercises',()=>{
  const scope='Khoa có 500 sinh viên. Trong 100 người trả lời, 60 người thích sách.';
  const [good,bad]=proofPlan(scope,[
    {title:'Tỷ lệ',narration:'60 trong 100 người trả lời, tức 60%.'},
    {title:'Tỷ lệ',narration:'60 trong 100 người trả lời, tức 60 V.'},
  ]);
  expect(good?.proof).toMatchObject({op:'%',output:{key:'samplePct',value:60}});
  expect(bad).toBeUndefined();
});
