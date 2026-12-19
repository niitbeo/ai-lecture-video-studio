import {describe,it,expect} from 'vitest';
import {lessonCalculations,calculateSteps} from '@/core/lesson-calculations';
import {narrationIssues} from '@/core/lesson-contract';
import {compileLessonScene,useLessonScene} from './lesson-scene';
import type {GenerateH5Input} from './h5-generator';

const input={beat:{title:'A & B',narration:'Chia 48 cho 3.'},disableInteractiveControls:true} as GenerateH5Input;
const scene={steps:['Kết quả {{n}}'],calc:[['n','/',48,3]],layers:[[['text',200,90,'{{n}}','ink',25],['rect',80,130,260,190,'teal']]]};
describe('Bộ dựng từ dữ liệu bài giảng',()=>{
  it('tính trước khi xuất và tái tạo cùng kết quả',()=>{
    const json=JSON.stringify(scene);
    const html=compileLessonScene(json,input);
    expect(html).toEqual(compileLessonScene(json,input));
    expect(html).toContain('Kết quả 16');
    expect(html).toContain('>16</text>');
    expect(html).toContain('A &amp; B');
    expect(useLessonScene(input)).toBe(true);
    expect(useLessonScene({...input,renderMode:'creative'})).toBe(false);
    expect(useLessonScene({...input,disableInteractiveControls:false})).toBe(false);
  });
  it('chặn markup, tham số ngoài miền, biến không có căn cứ và tên đặc biệt',()=>{
    for(const steps of [['<script>window.x=1</script>'],['{{unknown}}'],['<img src=x onerror=alert(1)>']])
      expect(()=>compileLessonScene(JSON.stringify({...scene,steps}),input)).toThrow();
    expect(()=>compileLessonScene('{"options":{"__proto__":{}}}',input)).toThrow(/Khóa/);
    for(const row of [['n','/',2,0],['n','eval',1,2],['n','parallel',0,1],['a','+',1,2],['n','+',48,1]])
      expect(()=>calculateSteps({a:3},[row],'')).toThrow();
  });
  it('từ chối dữ kiện mơ hồ và tính lại theo số mới',()=>{
    const text='Mạch song song 8 Ω và 4 Ω, nguồn 20 V.';
    expect(lessonCalculations(text).values).toMatchObject({current:7.5,i1:2.5,i2:5});
    expect(lessonCalculations(text+' Thêm 4 Ω.').values).toEqual({});
    expect(lessonCalculations(text.replace('song song','nối tiếp')).values).toEqual({});
    const html=compileLessonScene(JSON.stringify({steps:['Hai nhánh'],options:{r1:42,r2:15,volts:66}}),
      {...input,openingEngine:'PhysicsViz.parallelCircuit',lessonPrompt:text});
    expect(html).toContain('"r1":8');
    expect(html).not.toContain('"volts":66');
  });
  it('giữ nguyên mẫu số và phát hiện sai trong lời đọc',()=>{
    const t='Một đêm có 60 phòng khả dụng, bán 20 phòng, thu 24000000 đồng tiền phòng.';
    expect(lessonCalculations(t).values).toMatchObject({adr:1200000,revpar:400000});
    expect(narrationIssues(t,['RevPAR là 1.200.000 đồng.'])).toHaveLength(1);
    expect(narrationIssues(t,['ADR bằng 1.200.000 đồng. RevPAR là 400 nghìn đồng.'])).toEqual([]);
  });
  it('giữ tỷ lệ diện tích, quy ước tìm kiếm và phân biệt điều kiện',()=>{
    expect(lessonCalculations('Bản vẽ chữ nhật dài 7 m rộng 2 m, 1:50').values).toMatchObject({lengthCm_50:14,areaCm2_50:56});
    const t='Tìm kiếm nhị phân, chỉ số từ 0 bao gồm cả hai đầu, làm tròn xuống. Tìm 8 trong [1, 3, 6, 8, 9].';
    expect(lessonCalculations(t).values).toEqual({mid_8_1:2,mid_8_2:3});
    expect(lessonCalculations(t.replace('xuống','lên')).values).toEqual({});
  });
});
it('đọc mẫu chữ từ đề và lời, kể cả khi AI bỏ quên samples',()=>{
  const i={...input,lessonPrompt:'Đo tương phản của chữ trên nền trắng.',beat:{...input.beat,narration:'So sánh #000000 với #666666 ở cùng cỡ chữ.'}};
  const html=compileLessonScene(JSON.stringify({steps:['So sánh độ nổi']}),i);
  expect(html).toContain('#666666 · 5,74:1');
  expect(html).toContain('#000000 · 21,00:1');
  const nested={steps:['Đọc thử'],options:{samples:[{text:'Aa',fg:'#123456',bg:'#EEEEEE'}]}};
  const ctx={...input,lessonPrompt:'Đo tương phản chữ trên hai nền.'};
  expect(compileLessonScene(JSON.stringify(nested),ctx)).toContain('#123456');
  expect(()=>compileLessonScene('{"steps":["Kiểm tra"]}',ctx)).toThrow(/samples/);
});
it('nhận màu đọc thiếu dấu thăng, không lấy nhầm số tiền',()=>{
  const i={...input,lessonPrompt:'Tương phản chữ trên nền trắng.',beat:{...input.beat,narration:'Tiêu đề đen, dòng chữ xám DDDDDD đổi sang xám 666666, giá 300000 đồng.'}};
  const html=compileLessonScene('{"steps":["Đối chiếu"]}',i);
  expect(html).toContain('#666666 · 5,74:1');
  expect(html).toContain('#DDDDDD · 1,36:1');
  expect(html).not.toContain('#300000');
});
it('đối chiếu ví dụ với nhãn cùng vùng, cho phép so hai cột cạnh nhau',()=>{
  const rows=[['rect',30,20,180,160],['text',120,60,'be → was/were'],['text',120,100,'Did she run?']];
  const run=()=>compileLessonScene(JSON.stringify({steps:['Phân biệt'],layers:[rows]}),input);
  expect(run).toThrow(/was\/were/);
  rows[2][1]=405;
  expect(run).not.toThrow();
});
