import {describe,it,expect} from 'vitest';
import {columnCues,planCues} from '@/core/lesson/cues';
import {lessonProgram} from '@/core/lesson-program';
import {lessonIssues} from '@/core/lesson-contract';
import {calculationChain} from '@/core/lesson/calculation-chain';
import {sourceClaims} from '@/core/lesson/evidence';
import {checkProjection} from '@/core/lesson/coverage';
import {computation,knowledgePlan} from '@/core/lesson/steps';
import {prepareTeachingStage} from './lesson-stage';

describe('lesson planning before rendering',()=>{
  const source='Bình quân gia quyền. Tồn đầu 5 cuốn giá 10.000 đồng. Nhập thêm 5 cuốn giá 20.000 đồng. Xuất 4 cuốn. Không có biến động khác.';
  const b={title:'Đơn giá bình quân',narration:'Lấy tổng giá trị chia tổng số lượng.'};
  it('keeps the proof available after a previous use and binds both operands',()=>{
    for(const plan of lessonProgram(source,[b,b]).shots){
      expect(plan?.view).toBe('weighted-price');
      expect(plan?.steps.map(s=>s.value)).toEqual([50000,100000,150000,10,15000]);
      expect(plan?.steps.at(-1)?.dependsOn).toEqual(['total','quantity']);
    }
    expect(knowledgePlan(source,{...b,narration:'Đơn giá bình quân là 14.000 đồng.'},[]).issues).not.toEqual([]);
    expect(knowledgePlan(source,{...b,narration:'Đơn giá bình quân là 15.000 đồng.'},[]).issues).toEqual([]);
  });
  it('requires independent provenance, including across elements',()=>{
    const src='Sổ mượn có ghi ngày mở cửa.';
    expect(sourceClaims(src,['Nguyên văn “ngày mở cửa”']).claims[0].offset).toBe(15);
    expect(lessonIssues(src,'Tiếng Anh','<b>Chi tiết dễ sót trong câu gốc</b>')).toEqual([]);
    expect(lessonIssues(src,'Lịch sử','<b>Báo địa phương (CÂU GỐC)</b><i>“Ngày khánh thành”</i>')).not.toEqual([]);
    expect(lessonIssues(src,'Lịch sử','<b>Câu gốc</b><i>“Ngày khánh thành”</i>')).not.toEqual([]);
    const draft={title:'Câu gốc',narration:'Nguyên văn “Ngày khánh thành”',sourceExcerpt:'Ngày khánh thành'};
    expect(prepareTeachingStage('',[draft],false,()=>src).errors.join(' ')).toMatch(/trích dẫn/);
  });
  it('does not accept a disconnected or incorrect chain',()=>{
    const data='Có 20, 5 và 2 kg.';
    expect(calculationChain(data,'20 + 5 = 25. 25 × 2 = 50 kg.')?.steps?.[1]).toMatchObject({value:50,dependsOn:['op0'],unit:'kg'});
    expect(calculationChain(data,'20 + 5 = 25. 25 × 2 = 51 kg.')?.error).toBeTruthy();
    expect(calculationChain(data,'20 + 5 = 25. 20 × 2 = 40 kg.')).toBeUndefined();
    expect(calculationChain(data,'20 + 5 = 25. 25 × 3 = 75 kg.')).toBeUndefined();
    const c=computation();
    expect(()=>c.add('q',1,'÷',0,'')).toThrow();
    expect(()=>c.add('q','a','+',2,'')).toThrow();
  });
  it('uses ordered unique clauses when a sentence spans several steps',()=>{
    expect(columnCues('Đặt thẳng cột. Đổi 1 chục, được 13. 13 trừ 7 bằng 6, viết 6. 5 trừ 2 bằng 3.')).toEqual(
      ['Đặt thẳng cột.','Đổi 1 chục','13 trừ 7 bằng 6','5 trừ 2 bằng 3.']);
    expect(planCues('queue-start','Thêm A. Thêm A. Rút A.')).toBeUndefined();
  });
  it('detects a detached node leader',()=>{
    const plan={view:'series-loop',steps:[],engine:'custom-svg-metaphor',required:[],intent:'explain'} as const;
    for(const [end,count] of [[49,0],[44,1]]){
      expect(checkProjection({...plan,steps:[],required:[]},[['circle',50,20,3],['text',12,20,'Nút chung'],['line',30,20,end,20]])).toHaveLength(count);
    }
  });
});

