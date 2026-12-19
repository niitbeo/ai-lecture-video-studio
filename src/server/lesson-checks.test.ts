import {expect,test} from 'vitest';
import {narrationIssues} from '../core/lesson-contract';
import {gridMismatch,contradictsUncertainty} from '../core/lesson-checks';

test('checks the scope of statements before accepting a storyboard',()=>{
  expect(narrationIssues('Tiếng Anh',['Hễ câu có did, động từ luôn ở nguyên mẫu.']).join(' ')).toContain('trợ động từ');
  expect(narrationIssues('Tiếng Anh',['Khi did là trợ động từ, động từ chính dùng nguyên mẫu.'])).toEqual([]);
  expect(narrationIssues('Điều tra',['Phân tầng bảo đảm đo chính xác tỷ lệ phản hồi.']).join(' ')).toContain('mẫu số');
});

test('checks measured counts and distinguishes uncertainty from disproof',()=>{
  const labels=[{text:'40 ô'},{text:'10 ô · 25%'}];
  expect(gridMismatch(labels,[[28,12]])).toBe(true);
  expect(gridMismatch(labels,[[30,10]])).toBe(false);
  expect(contradictsUncertainty('Chưa thể khẳng định 25% đồng ý.',[{text:'25% sai'}])).toBe(true);
  expect(contradictsUncertainty('Chưa thể khẳng định 25% đồng ý.',[{text:'25% chưa chắc chắn'}])).toBe(false);
});
