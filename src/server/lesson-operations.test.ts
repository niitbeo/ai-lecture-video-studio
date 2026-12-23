import {describe,it,expect} from 'vitest';
import {operationConflicts,sourceOperations} from '../core/lesson-operations';
import {relationConflicts,solvedRelations} from '../core/lesson-relations';
import {buildBeatTruthAudit} from '../core/truth-audit';
import {lessonProgram} from '../core/lesson-program';
import {planEpisodeVisualVariety} from '../core/episode-visual-variety';

describe('Dữ kiện, lời giảng và các bước trình diễn',()=>{
  const series='Mạch điện gồm hai điện trở R₁ = 6 Ω và R₂ = 9 Ω mắc nối tiếp vào nguồn 12 V.';
  it('không nhầm toán hạng cuối với tổng, kiểm tra cả hai số hạng và từng kết quả',()=>{
    expect(solvedRelations(series).circuit?.i).toBe(.8);
    for(const claim of ['U₁ + U₂ = 12 V. U₁ = 4,8 V.', 'U1 cộng U2 bằng 12 V','U₂ + U₁ = 7,2 V + 4,8 V = 12 V'])
      expect(relationConflicts(series,[claim])).toEqual([]);
    for(const claim of ['U₁ + U₂ = 11 V','U₁ + U₂ = 7 V + 5 V = 12 V','U₂ = 12 V','Dây nối trực tiếp hai cực nguồn.'])
      expect(relationConflicts(series,[claim]).length).toBeGreaterThan(0);
    expect(relationConflicts(series,['Không dùng dây nối trực tiếp hai cực nguồn.'])).toEqual([]);
  });
  it('ghi nhận số dải trong phép nhân đo diện tích',()=>{
    const audit=(label:string)=>buildBeatTruthAudit({id:'a',title:'Diện tích',diagramLabels:[label],narration:''} as Parameters<typeof buildBeatTruthAudit>[0],0).arithmeticChecks;
    expect(audit('2 dải dài 15 × 1,5 m = 45 m²')).toContainEqual(expect.objectContaining({computed:45,ok:true}));
    expect(audit('2 dải dài 15 × 1,5 m = 22,5 m²')).toContainEqual(expect.objectContaining({computed:45,ok:false}));
  });
  it('giới hạn kết luận theo nguồn gốc tài liệu',()=>{
    const s='Sổ mượn ghi lượt mượn ngày 3/9/1924. Báo năm 1940 dựa vào sổ này để gọi ngày đó là ngày khánh thành.';
    expect(operationConflicts(s,['Mốc ngày diễn ra lễ khánh thành năm 1924'])).toHaveLength(1);
    expect(operationConflicts(s,['Theo báo năm 1940, ngày khánh thành là 3/9/1924. Chưa đủ chứng cứ.'])).toEqual([]);
  });
  it('tính lại theo dữ kiện thay đổi và không chọn khi có nhiều bài toán',()=>{
    const s='Hộp chữ nhật AB = 3 cm, BC = 4 cm, chiều cao AA′ = 12 cm.';
    expect(sourceOperations(s).diagonal).toEqual({base:5,height:12,direct:13});
    expect(sourceOperations(s+s).diagonal).toBeUndefined();
    expect(operationConflicts(s,['AC′ = 17 cm'])).toHaveLength(1);
    const room='Một đêm có 10 phòng sẵn bán, bán 4 phòng đơn giá 600.000 đồng và 2 phòng đôi giá 900.000 đồng.';
    expect(sourceOperations(room).hotel).toMatchObject({adr:700000,revpar:420000});
    expect(operationConflicts(room,['RevPAR = 700.000 đ'])).toHaveLength(1);
    expect(sourceOperations(room+' Có phụ thu.').hotel).toBeUndefined();
  });
  it('tính giá trị kho và độ dời bằng phép tính độc lập',()=>{
    const inventory='Bình quân gia quyền. Tồn đầu 5 cuốn giá 10.000 đồng. Nhập thêm 5 cuốn giá 20.000 đồng. Xuất 4 cuốn. Không có biến động khác.';
    expect(sourceOperations(inventory).inventory).toMatchObject({price:15000,issued:60000,closing:90000});
    const motion='Chiều dương sang phải. Từ x = 3 m lúc t = 0, chạy sang phải 1 m/s trong 2 s, dừng 1 s, rồi sang trái 2 m/s trong 3 s.';
    expect(sourceOperations(motion).motion).toMatchObject({end:-1,distance:8,delta:-4,t:6});
    expect(operationConflicts(motion,['Độ dời là 8 m'])).toHaveLength(1);
  });
  it('dùng cùng công cụ cho bước chạy deque khi tắt điều khiển video',()=>{
    const s="Lập trình Python, deque ban đầu rỗng. append('P'), append('Q'), popleft().";
    expect(sourceOperations(s).deque).toMatchObject({queue:['Q'],out:['P']});
    expect(sourceOperations(s+' rotate(1)').deque).toBeUndefined();
    const beats=['Mở bài','Chạy thử Python truy vết deque','Kết quả'].map((title,i)=>({title,id:String(i),narration:s,visualMode:'diagram-2d' as const,durationMs:12000}));
    const shot=lessonProgram(s,beats).shots[1];
    expect(shot?.engine).toBe('AlgoViz.codeStepper');
    const plans=planEpisodeVisualVariety(beats,[],{lessonPrompt:s,domain:'CNTT, Tin học & Điện – Điện tử',disableInteractiveControls:true});
    expect(plans[1].teachingDesign).toMatchObject({engine:shot?.engine,interaction:'none'});
  });
});

