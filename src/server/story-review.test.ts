import {expect,it} from 'vitest';
import {readStoryReview} from './story-review';
import {narrationIssues} from '@/core/lesson-contract';

it('rejects missing reviews and duplicated scene IDs',()=>{
  for(const v of [null,{checks:[]},{checks:[{scene:1,issue:''},{scene:1,issue:''}]},
    {checks:[{scene:1,issue:''},{scene:2}]}])expect(()=>readStoryReview(v,2)).toThrow();
  expect(readStoryReview({checks:[{scene:1,issue:''},{scene:2,issue:'sai đơn vị'}]},2)).toEqual(['Cảnh 2 — sai đơn vị']);
});
it('distinguishes a profitable sample from the first profitable integer',()=>{
  const prompt='Hòa vốn. Chi phí cố định 900000 đồng. Giá bán 80000 đồng, biến phí 50000 đồng.';
  expect(narrationIssues(prompt,['Đến mức 36 sản phẩm, xưởng bắt đầu có lãi.'])[0]).toContain('31');
  expect(narrationIssues(prompt,['Từ 31 sản phẩm bắt đầu có lãi. Với 36 sản phẩm lãi 180.000 đồng.'])).toEqual([]);
  expect(narrationIssues(prompt.replace('900000','930000'),['Bắt đầu có lãi từ 32 sản phẩm.'])).toEqual([]);
  expect(narrationIssues('Hòa vốn.', ['Bắt đầu có lãi từ 36 sản phẩm.'])).toEqual([]);
});
it('catches ambiguous grouping and abbreviated Vietnamese hundreds',()=>{
  expect(narrationIssues('', ['Tính mid bằng 4 cộng 7 chia 2.','Một trăm bốn bốn.'])).toHaveLength(2);
  expect(narrationIssues('', ['Tính mid bằng cách lấy tổng 4 và 7 rồi chia 2.','Một trăm bốn mươi bốn.'])).toEqual([]);
});
