import {describe,it,expect} from 'vitest';
import {lessonProgram} from '../lesson-program';
import {lessonIssues,narrationIssues} from '../lesson-contract';
import {relationConflicts} from '../lesson-relations';
import {knowledgePlan} from './steps';
import {checkProjection} from './coverage';

describe('Teaching actions across domains',()=>{
  const beat=(narration:string)=>({title:'Minh họa',narration});
  const source='Bài A có 16 lượt tương tác trên 80 lượt hiển thị, bài B có 4 trên 120.';
  it('does not count a narrative direction as a solved relation',()=>{
    const program=lessonProgram('Đọc hồ sơ', [beat('So sánh các nguồn. Chưa đủ bằng chứng.')]);
    expect(program.directions[0].actions.map(a=>a.id)).toEqual(['limits','compare']);
    expect(program.shots[0]).toBeUndefined();
  });
  it('rejects a false partition independently in prose, labels and final SVG',()=>{
    const error='180 còn lại';
    expect(knowledgePlan(source,beat('Đọc dữ liệu.'),[error]).issues).not.toEqual([]);
    expect(narrationIssues(source,['180 lượt hiển thị không tương tác.'])).not.toEqual([]);
    expect(lessonIssues(source,'Đối chiếu','<svg><text>180 còn lại</text></svg>')).not.toEqual([]);
    expect(lessonIssues(source,'Tương tác','<svg><text>Hiển thị còn lại</text></svg>')).not.toEqual([]);
    expect(narrationIssues(source,['Không thể suy ra 180 lượt hiển thị không tương tác.'])).toEqual([]);
    expect(narrationIssues(source+' Mỗi lượt hiển thị có tối đa một tương tác.',[error])).toEqual([]);
  });
  it('computes pooled values only from source, with distinct units',()=>{
    const p=lessonProgram(source,[beat('Kiểm lại bằng cách nhân lượt hiển thị. Chưa biết số người.')]).shots[0]!;
    expect(p.steps.map(s=>s.value)).toEqual([20,200,.1,20]);
    expect(checkProjection(p,[]).length).toBeGreaterThan(0);
  });
  it('takes dimensions from a single interior border only',()=>{
    const s='Sân chữ nhật dài 18 m rộng 12 m, viền rộng 2 m bên trong cả bốn cạnh.';
    const b=beat('Trùng góc khi cắt dải.');
    expect(lessonProgram(s,[b]).shots[0]?.steps.map(x=>x.value)).toEqual([4,16,4,8]);
    for(const bad of [s+s,s.replace('bên trong','bên ngoài'),s.replace('rộng 2 m','rộng 6 m')])
      expect(lessonProgram(bad,[b]).shots[0]?.view).not.toBe('border-overlap');
  });
  it('checks power on each resistor, including swapped values',()=>{
    const s='Nguồn 18 V nối tiếp R1 = 3 Ω và R2 = 6 Ω.';
    expect(relationConflicts(s,['P1 = 24 W'])).not.toEqual([]);
    expect(relationConflicts(s,['P1 = 12 W','P2 = 24 W'])).toEqual([]);
    const p=lessonProgram(s,[beat('Công suất P1 và P2 tổng 36 W.')]).shots[0]!;
    expect(p.steps.map(x=>x.value)).toEqual([9,2,6,12,12,24,36,36]);
    const loop=lessonProgram(s,[beat('Dòng điện từ cực dương qua các điện trở về cực âm.')]).shots[0]!;
    expect(loop.required).toContain('loop');
    const rows=[['circle',50,20,3],['text',12,20,'Nút chung'],['line',30,20,49,20]];
    expect(checkProjection(loop,rows)).toHaveLength(1);
    expect(checkProjection(loop,[...rows,['text',1,1,'I'],['rect',0,10,20,20],['rect',0,50,20,20],['arrow',10,0,10,10],['arrow',10,30,10,50]])).toEqual([]);
  });
  it('requires the displayed program to implement the narrated loop and handler',()=>{
    const check=(lines:string[])=>lessonIssues('Python deque','Thử chạy','<script>'+JSON.stringify({lines})+'</script>','Chạy vòng while và bắt IndexError.');
    const ok=['while q: q.popleft()','try: q.popleft()','except IndexError: pass'];
    expect(check(ok)).toEqual([]);
    expect(check(ok.slice(1))).not.toEqual([]);
    expect(check(ok.slice(0,2))).not.toEqual([]);
    expect(check(ok.map(x=>'# '+x))).not.toEqual([]);
  });
});
