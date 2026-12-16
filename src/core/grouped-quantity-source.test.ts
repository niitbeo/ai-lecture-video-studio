import {describe,it,expect} from 'vitest';
import {groupedQuantitySource,groupEngineForScene} from './grouped-quantity-source';
describe('source tables for grouped quantities',()=>{
  it('keeps zero, unknown, decimal and original group order',()=>{
    const text='| Nhóm | Số lượng | Đơn vị |\n|---|---|---|\n| A | 0 | kg |\n| B | | kg |\n| C | 21,5 | kg |';
    const table=groupedQuantitySource(text);
    expect(table).toEqual({method:'isotypeGrid',groups:[{label:'A',count:0,unit:'kg'},{label:'B',count:null,unit:'kg'},{label:'C',count:21.5,unit:'kg'}]});
    expect(groupEngineForScene('Lưới đếm khối lượng','',table)).toBe('SimViz.isotypeGrid');
    expect(groupedQuantitySource(text+'\n\n'+text)).toBeUndefined();
    expect(groupedQuantitySource(text.replace('21,5','-1'))).toBeUndefined();
  });
  it('only accepts complete distributions with signed endpoints in range',()=>{
    const text='Nhóm\tĐầu kỳ (%)\tCuối kỳ (%)\nA\t0\t99,5\nB\t100\t0,5';
    expect(groupedQuantitySource(text)?.groups).toEqual([{label:'A',startPct:0,endPct:99.5},{label:'B',startPct:100,endPct:.5}]);
    expect(groupedQuantitySource(text.replace('100','90'))).toBeUndefined();
    expect(groupedQuantitySource(text.replace('99,5',''))).toBeUndefined();
  });
});
