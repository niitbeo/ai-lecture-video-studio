import {it, expect} from 'vitest';
import {layoutDirection,openingDirection,openingIssue} from './lesson-presentation';
it('varies entry points reproducibly and honours explicit openings',()=>{
  const topic='Đồ thị chi phí';
  expect(openingDirection(topic)).toBe(openingDirection(topic.normalize('NFD')));
  expect(new Set(['Que tính','Mạch điện','Hình học','Chi phí','Python'].map(openingDirection)).size).toBeGreaterThan(2);
  expect(openingIssue(topic,'Sau bài này, chúng ta sẽ...')).toHaveLength(1);
  expect(openingIssue('Giữ nguyên văn','Sau bài này, chúng ta sẽ...')).toEqual([]);
  expect(openingIssue(topic,'Khi nào doanh thu đủ bù chi phí?')).toEqual([]);
});
it('turns the browser failure into a constrained repair',()=>{
  const repair=layoutDirection(8700,['SVG_TEXT_COLLISION','READING_TIME_TIGHT','PORTRAIT_READABILITY'],2);
  expect(repair).toContain('87 ký tự');
  expect(repair).toContain('minmax');
  expect(repair).toContain('dọc riêng');
});
