import {expect,it} from 'vitest';
import {lessonIssues} from './lesson-contract';
import {boxDiagonalIntroduction,readBoxDimensions} from './box-diagonal';
import {observationLabelIssue} from './observation-labels';

it('rejects the animation clock as empirical evidence, including aliases',()=>{
  const scene=(body:string)=>'<script>window.__seek=function(p){const t=Math.max(0,Math.min(1,Number(p)||0));'+body+'};</script>';
  expect(observationLabelIssue(scene('const pct=100-t*25;label.textContent="Thực tế: "+pct.toFixed(0)+"%";'))).toBeTruthy();
  expect(observationLabelIssue(scene('const u=t/.8; const a=(75+Math.sin(u*Math.PI)).toFixed(1);const b=100-parseFloat(a);count.textContent="Số cây: N = "+t; ratio.textContent=a+"% : "+b+"%";'))).toBeTruthy();
  expect(observationLabelIssue(scene('const pct=observations[Math.round(t*10)];label.textContent="Thực tế: "+pct+"%";'))).toBeUndefined();
  expect(observationLabelIssue(scene('label.textContent="Xác suất lý thuyết 75%";'))).toBeUndefined();
});

it('does not merge English interrogative and negative word order',()=>{
  const html=`[{text:"X",role:"S"},{text:"didn't / Did",role:"Aux"}]`;
  expect(lessonIssues('Câu hỏi Yes/No','Quá khứ',html)).toHaveLength(1);
  expect(lessonIssues('Câu hỏi Yes/No','Quá khứ',html.replace("didn't / Did","didn't"))).toEqual([]);
});

it('derives scale from a rectangular base and rejects mixed or ambiguous constraints',()=>{
  const q='Hình hộp chữ nhật có đáy 2,5 cm × 7 cm và chiều cao 6 cm. Tìm đường chéo.';
  expect(readBoxDimensions(q)?.edges).toEqual([2.5,7,6]);
  expect(readBoxDimensions(q.replace('6 cm','6 m'))).toBeUndefined();
  expect(readBoxDimensions(q+q)).toBeUndefined();
  expect(boxDiagonalIntroduction(q,'A < B','Đường chéo')).toContain('A &lt; B');
  expect(boxDiagonalIntroduction(q,'ABC','Đường chéo MN')).toBeUndefined();
});

it('does not replace a time scale with a concept map',()=>{
  expect(lessonIssues('', 'Trục năm tỷ lệ', '<script>WhiteboardViz.conceptPin()</script>')).toHaveLength(1);
});
