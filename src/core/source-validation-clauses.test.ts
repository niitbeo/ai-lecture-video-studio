import {expect,it} from 'vitest';
import {sourceClaimIssues} from './source-validation';

it('keeps an affirmative instruction separate from the following prohibition',()=>{
 const source='Ví dụ: số sinh viên trong lớp chưa được cung cấp; phải ghi thiếu dữ liệu, không tự điền 40.';
 expect(sourceClaimIssues(source,'Phải ghi: thiếu dữ liệu')).toEqual([]);
 expect(sourceClaimIssues(source,'Không tự điền 40')).toEqual([]);
});
it('still flags negation removed or inserted within the same predicate',()=>{
 for(const [source,claim] of [
  ['Không được xuất bài giảng.','Được xuất bài giảng.'],
  ['Không tự điền số sinh viên trong lớp.','Tự điền số sinh viên trong lớp.'],
  ['Phải ghi thiếu dữ liệu, không tự điền số sinh viên trong lớp.','Tự điền số sinh viên trong lớp.'],
  ['Phải ghi thiếu dữ liệu.','Không phải ghi thiếu dữ liệu.'],
 ])expect(sourceClaimIssues(source,claim).some(s=>s.startsWith('Cần đối chiếu phủ định'))).toBe(true);
});

it('ignores PDF axis label "no" glued to Figure captions and percentage ratios like 60%/40%',()=>{
 const source='no Figure 1.3: A histogram of labels for (a) feature X (no/yes).';
 expect(sourceClaimIssues(source,'Figure 1.3 · Histogram of labels')).toEqual([]);
 expect(sourceClaimIssues(source,'Tỉ lệ 60%/40% trong biểu đồ')).toEqual([]);
});

it('only matches single-letter electrical SI units (V, A, W) when UPPERCASE, never lowercase array/variable identifiers like "1 a" or "2.2 a"',()=>{
 const csSource='ArrayStack stores elements in a backing array a of length 6. Section 2.2 describes ArrayQueue.';
 expect(sourceClaimIssues(csSource,'Chỉ số 1 a, 11 a, mục 2.2 a và biến 5 v trong mảng')).toEqual([]);
 const elecSource='Mạch điện nguồn 12 V với dòng 2 A và công suất 24 W.';
 expect(sourceClaimIssues(elecSource,'Mạch điện 12 V và 2 A')).toEqual([]);
 expect(sourceClaimIssues(elecSource,'Mạch điện 220 V và 6 A')).toEqual([
  'Số/đơn vị chưa khớp nguồn: 220 v',
  'Số/đơn vị chưa khớp nguồn: 6 a',
 ]);
});
