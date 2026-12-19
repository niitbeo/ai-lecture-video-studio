import {expect,it} from 'vitest';
import {
  readStoryReview,
  extractFlaggedSceneNumbers,
  buildStoryboardPatchPrompt,
  applyStoryboardPatches,
} from './story-review';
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

it('extracts flagged scene numbers and surgically patches only flagged scenes', () => {
  const issues = [
    'Cảnh 4 — Sai luồng chọn maximum depth',
    'Cảnh 9 — Thiếu từ hạn định thường (typically)',
    'Cảnh 10 — Nhầm nhánh song song',
    'Cảnh 4 — Trùng số cảnh',
  ];
  const flagged = extractFlaggedSceneNumbers(issues, 10);
  expect(flagged).toEqual([4, 9, 10]);

  const beats = Array.from({ length: 10 }, (_, i) => ({
    title: `T${i + 1}`,
    narration: `N${i + 1}`,
    visualConcept: `V${i + 1}`,
    animationAction: `A${i + 1}`,
    engineHint: i === 3 ? 'AlgoViz.tree' : undefined,
  }));

  const prompt = buildStoryboardPatchPrompt(beats, issues, flagged);
  expect(prompt).toContain('Chỉ sửa đúng các cảnh: 4, 9, 10');
  expect(prompt).toContain('"patches"');

  const patched = applyStoryboardPatches(
    beats,
    {
      patches: [
        { scene: 1, narration: 'SHOULD BE IGNORED' },
        { scene: 4, narration: 'Dùng cả training và development để chọn maximum depth.' },
        { scene: 9, narration: 'Cây quyết định thường mọc sâu rồi mới cắt tỉa bớt.' },
      ],
    },
    flagged,
  );
  expect(patched).not.toBeNull();
  expect(patched![0].narration).toBe('N1');
  expect(patched![3].narration).toBe('Dùng cả training và development để chọn maximum depth.');
  expect(patched![3].engineHint).toBe('AlgoViz.tree');
  expect(patched![8].narration).toBe('Cây quyết định thường mọc sâu rồi mới cắt tỉa bớt.');
  expect(patched![9].narration).toBe('N10');
});
