import { expect,it } from 'vitest';
import { candleExpectation, sourceCandles, scopedSourceCandles } from './ohlc-source';

const table = '| Phiên | Đóng | Cao | Mở | Thấp |\n|---|---|---|---|---|\n| A | 0 | 9 | 1 | -0,25 |\n| B | 6 | 8 | 7 | 5 |';
const prose = 'Theo thứ tự mở, cao, thấp, đóng: phiên A là 1, 9, -0,25, 0. Phiên B là 7, 8, 5, 6. Kết thúc.';
it('reads explicitly identified session prices, reordered columns and decimal commas',()=>{
  const expected = [{session:'a', prices:[1,9,-.25,0]}, {session:'b',prices:[7,8,5,6]}];
  expect(sourceCandles(prose)).toEqual(expected);
  expect(sourceCandles(table)).toEqual(expected);
  expect(sourceCandles(table.replaceAll('|','\t'))).toEqual(expected);
  expect(sourceCandles('Có các giá 1, 9, 0, 0.')).toBeUndefined();
  expect(sourceCandles(prose.replace('Phiên B là 7, 8, 5, 6','Phiên B là 7, 5'))).toBeUndefined();
  expect(sourceCandles(prose.replace('Phiên B là','Phiên A là'))).toBeUndefined();
  expect(sourceCandles(table.replace('0 | 9','? | 9'))).toBeUndefined();
  expect(sourceCandles(table+'\n\n'+table)).toBeUndefined();
  expect(scopedSourceCandles(prose.replace('Phiên B là','Phiên X là'),table)).toEqual(expected.slice(0,1));
  expect(scopedSourceCandles(prose.replace('7, 8, 5, 6','6, 8, 5, 7'),table)).toEqual(expected);
});

it('reads only an explicit unique moving-average window and prioritizes the cited page',()=>{
  expect(candleExpectation('Trung bình động ba giá đóng cửa')).toMatchObject({maPeriod:3});
  expect(candleExpectation('MA(5) trên đồ thị','Trong ví dụ dùng SMA(12)')).toMatchObject({maPeriod:12});
  expect(candleExpectation('So sánh MA(5) và MA(12)')).toBeUndefined();
  expect(candleExpectation('Ba phiên dao động')).toBeUndefined();
});
