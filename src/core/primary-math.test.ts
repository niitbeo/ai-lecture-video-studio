import {describe,expect,it} from 'vitest';
import {isPrimaryMath,primaryModel,primaryRepresentationIssue} from './primary-math';

describe('học cụ Toán tiểu học',()=>{
  it('nhận diện tên giáo trình và liên kết, phân biệt bậc học',()=>{
    for(const s of ['Toán 2: Ôn tập các số đến 100','Bài 1 Toán lớp 2','/toan-2-ket-noi']) expect(isPrimaryMath(s)).toBe(true);
    for(const s of ['Kinh tế học','Toán lớp 12','Toán cao cấp']) expect(isPrimaryMath(s)).toBe(false);
  });
  it('lấy mốc của chính cảnh và giữ lưới mười cột',()=>{
    expect(primaryModel({title:'Quy luật bảng 100 số',visualConcept:'10 hàng, từ 1 đến 100',animationAction:'từ 34 sang 35'})).toEqual({kind:'board',start:34});
    expect(primaryModel({title:'Tia số',visualConcept:'Từ 70 đến 76, điểm mốc 73'})).toEqual({kind:'line',first:70,last:76,center:73});
    expect(primaryModel({title:'Tia số'})).toBeUndefined();
  });
  it('trả bài không đủ dữ kiện về đường sinh có hướng dẫn, không bịa toán hạng',()=>{
    expect(primaryModel({title:'So sánh',diagramLabels:['45 > 49']})).toBeUndefined();
    expect(primaryModel({title:'Thử thách điền số',diagramLabels:['Dãy số: 78, 80, 81']})).toBeUndefined();
    expect(primaryModel({title:'Cấu tạo chục và đơn vị',diagramLabels:['72 = 70 + 2']})).toMatchObject({kind:'bundles',total:72});
  });
  it('phát hiện hai đầu ra lạc đề trong bài đã lưu',()=>{
    expect(primaryRepresentationIssue('Quy luật bảng 100 số','WhiteboardViz.conceptPin("#sim", spec)')).toBeTruthy();
    expect(primaryRepresentationIssue('Tia số, liền trước và liền sau','EditorialViz.venn("#sim", spec)')).toBeTruthy();
    expect(primaryRepresentationIssue('Giao hai tập hợp','EditorialViz.venn("#sim", spec)')).toBeUndefined();
  });
});
