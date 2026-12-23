import {expect,it} from 'vitest';
import {lessonFacts,bindLessonFacts} from '@/core/lesson-facts';
import {factConflicts} from '@/core/lesson-evidence';
import {prepareTeachingStage} from './lesson-stage';
import {applyStoryboardPatches} from './story-review';

it.each([
 ['Tỉ lệ bản vẽ','Đổi 720 chia 60 bằng 12 cm','Đổi 720 chia 60 bằng 120 cm'],
 ['Độ tương phản trên nền trắng','Chữ #666666. Tỷ lệ là 5,74 trên 1','Chữ #666666. Tỷ lệ là 4,54 trên 1'],
 ['Mảng [2, 6, 7, 17] có chỉ số từ 0','A[2] = 7','A[2] = 6'],
 ['Hình hộp chữ nhật có đáy 6 cm × 8 cm và chiều cao 24 cm.','AC′ bằng 26 cm','AC′ bằng 25 cm'],
 ['Giá bán 25000 đồng, biến phí 15000 đồng, định phí 100000 đồng, bán 20 sản phẩm','Còn lãi 100.000 đồng','Còn lãi 150.000 đồng'],
 ['40 phòng khả dụng, bán 20 phòng, thu 24000000 đồng tiền phòng một đêm','RevPAR bằng 600.000 đồng','RevPAR bằng 1.200.000 đồng'],
 ['Dầm dài 8 m, gối khớp A, con lăn B, tải 20 kN hướng xuống cách A 2 m.','Ay hướng lên bằng 15 kN','Ay hướng lên bằng 5 kN'],
 ['B quy định hoa đỏ trội hoàn toàn so với b quy định hoa vàng. Bb × Bb, giao tử có xác suất bằng nhau, kết hợp độc lập','Hoa vàng chiếm 25%','Hoa vàng chiếm 50%'],
 ['Khảo sát','Lấy 45 chia 60 người trả lời bằng 75%','Lấy 45 chia 60 người trả lời bằng 45%'],
 ['Hai xe chạy thẳng đều cùng chiều, mốc 0 km chạy 70 km/h và mốc 60 km chạy 40 km/h.','Thời gian gặp bằng 2 giờ','Thời gian gặp bằng 3 giờ'],
 ['The simple past','Sau did, động từ chính giữ nguyên mẫu.','Sau did, động từ chính thêm đuôi ed.'],
 ['Mạch điện','Chia 36 cho 12 ra 3 ôm','Chia 36 cho 12 ra 2 ôm'],
 ['Lịch sử năm 1899 và 1947.','Nhật ký năm 1899, hồi ký 1947 cách 48 năm.','Nhật ký năm 1899, hồi ký 1947 cách 49 năm.'],
 ['Tính hiệu','83 trừ 47 bằng 36','83 trừ 47 bằng 46'],
])('checks an independent good/bad pair for %s',(source,good,bad)=>{
  expect(factConflicts(source,[good])).toEqual([]);
  expect(factConflicts(source,[bad]).length).toBeGreaterThan(0);
  expect(factConflicts(source,['Ví dụ sai: '+bad])).toEqual([]);
});
it('binds source values to speech and visual actions before checking labels',()=>{
  const prompt='Hai điện trở 12 Ω và 6 Ω song song với nguồn 24 V.';
  const draft={narration:'Dòng tổng {{current}} A',diagramLabels:['{{resistance}} Ω'],animationAction:'Tô {{current}} A'};
  const result=prepareTeachingStage(prompt,[draft,{narration:'Dòng điện',diagramLabels:['I₁ = 9 A']}],true);
  expect(result.scenes[0]).toEqual({narration:'Dòng tổng 6 A',diagramLabels:['4 Ω'],animationAction:'Tô 6 A'});
  expect(result.errors).toHaveLength(1);
  expect(result.errors[0]).toMatch(/^Cảnh 2/);
  expect(prepareTeachingStage(prompt,[draft],false).errors.length).toBeGreaterThan(0);
  expect(prepareTeachingStage('',[draft],false,()=>prompt).errors).toEqual([]);
  expect(bindLessonFacts({title:'{{constructor}}'},lessonFacts(prompt)).missing).toEqual(['constructor']);
});
it('repairs only the flagged labels and does not accept a whole replacement',()=>{
  const before=[{diagramLabels:['A']},{diagramLabels:['B']}];
  expect(applyStoryboardPatches(before,{beats:before},[2])).toBeNull();
  const result=applyStoryboardPatches(before,{patches:[{scene:2,diagramLabels:['C']},{scene:1,diagramLabels:['D']}]},[2]);
  expect(result).toEqual([before[0],{diagramLabels:['C']}]);
  expect(before[1].diagramLabels).toEqual(['B']);
});
it('does not split compound operations into a spurious binary claim',()=>{
  expect(factConflicts('',['Lấy 50 cộng 3 nhân 4 bằng 62.','Nếu 83 trừ 47 bằng 46 thì sao?','20 chia 4 bằng 6?'])).toEqual([]);
});
it('uses the same room denominator in speech and on the drawing',()=>{
  const source='40 phòng khả dụng, bán 20 phòng, thu 24000000 đồng tiền phòng một đêm';
  expect(factConflicts(source,['ADR đạt 1,2 triệu đồng. RevPAR 600 000 đ.'])).toEqual([]);
  expect(factConflicts(source,['RevPAR là 1 200 nghìn đồng.'])).toHaveLength(1);
  expect(factConflicts(source,['ADR là 600.000 VND.'])).toHaveLength(1);
});
it('checks process roles and preserves case in theoretical genotype proportions',()=>{
  const src='R quy định hoa tím trội hoàn toàn so với r quy định hoa trắng. Rr × Rr, giao tử có xác suất bằng nhau, kết hợp độc lập.';
  expect(factConflicts(src,['Hạt phấn đến đầu nhụy. Rr chiếm 2 trên 4. rr chiếm 25 phần trăm. Hoa tím chiếm 75%.'])).toEqual([]);
  for(const wrong of ['Rr chiếm 25%.','RR bằng bao nhiêu? rr chiếm 3 trên 4.','Hoa tím chiếm 25 phần trăm.',
    'Mỗi hạt thụ phấn độc lập.','Hai giao tử xung khắc R và r.'])
    expect(factConflicts(src,[wrong]),wrong).toHaveLength(1);
});
it('checks equations written as separate positioned labels without joining axes',async()=>{
  const {visualEquations}=await import('@/core/lesson-evidence');
  const row=['8','+','5','=','85 que'].map((s,i)=>['text',30+i*65,180,s]);
  expect(factConflicts('',visualEquations(row))).toHaveLength(1);
  row[0][3]='80';
  expect(factConflicts('',visualEquations(row))).toEqual([]);
  row[0][2]=300;
  expect(visualEquations(row)).toEqual([]);
});
it('scopes local facts to the cited document even if a real quote came from the wrong file',async()=>{
  const {scopedTeachingFacts}=await import('./lesson-stage');
  const docs=[{name:'one.pdf',extractedText:'Hai điện trở 6 Ω và 3 Ω song song với nguồn 12 V.'},
    {name:'two.pdf',extractedText:'Hai điện trở 12 Ω và 6 Ω song song với nguồn 24 V.'}];
  const draft={sourceRef:'one.pdf',sourceExcerpt:docs[1].extractedText,narration:'Điện trở tương đương bằng {{resistance}} ôm.'};
  const actual=prepareTeachingStage('Chủ đề', [draft],false,b=>scopedTeachingFacts(docs,b));
  expect(actual.scenes[0].narration).toBe('Điện trở tương đương bằng 2 ôm.');
  expect(scopedTeachingFacts(docs,{...draft,sourceRef:'missing.pdf'})).toBe('');
});
it('checks spoken result variants and preserves negative signs',()=>{
  expect(factConflicts('',['3 trừ 8 bằng −5.'])).toEqual([]);
  expect(factConflicts('',['3 trừ 8 bằng −6.'])).toHaveLength(1);
  expect(factConflicts('',['48.000.000 chia 60, kết quả 900.000 đồng.'])).toHaveLength(1);
  expect(factConflicts('Mảng [1, 3, 5] có chỉ số từ 0.',['Ô 2 chứa 3.'])).toHaveLength(1);
  expect(factConflicts('Hình hộp chữ nhật có đáy 6 cm × 8 cm và chiều cao 24 cm.',['AC′ dài 24 cm.'])).toHaveLength(1);
});
it('distinguishes consent from the invitation mechanism',()=>{
  const source='Khoa có 500 sinh viên. Trong 40 người tự nguyện trả lời khảo sát, 30 người thích học qua video.';
  expect(factConflicts(source,['Đây là mẫu tự chọn.'])).toHaveLength(1);
  expect(factConflicts(source,['Chưa biết đây có phải là mẫu tự chọn.','Đây có thể là mẫu tự chọn.'])).toEqual([]);
});

it('rejects a misleading visual even if the spoken cross contains no error',()=>{
  const prompt='Di truyền học. Trong phép lai Aa × Aa, hai loại giao tử mỗi bên kết hợp độc lập.';
  const narration='Giao tử mang alen A hoặc a.';
  const bad=prepareTeachingStage(prompt,[{narration,visualConcept:'Giao tử A (hạt đỏ)'}],true);
  expect(bad.errors.join(' ')).toContain('tế bào giao tử');
  const good=prepareTeachingStage(prompt,[{narration,animationAction:'Giao tử mang alen a vào ô tương ứng.'}],true);
  expect(good.errors).toEqual([]);
});
