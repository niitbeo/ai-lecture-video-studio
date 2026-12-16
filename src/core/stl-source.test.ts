import {expect,it} from 'vitest';
import {statedStlVolumes,stlVolumeExpectation} from './stl-source';
const source='STL mô tả khối kín. V = 24 đơn vị khối.';
it('checks the source in coordinate units for a solid volume lesson',()=>{
  expect(stlVolumeExpectation('Thể tích',source)).toEqual({volume:24});
  expect(stlVolumeExpectation('Thể tích',source.replace('đơn vị khối','cm³'))).toEqual({});
  expect(stlVolumeExpectation('Diện tích bề mặt',source)).toBeUndefined();
  expect(stlVolumeExpectation('Vì sao lưới hở chưa xác định được thể tích?',source)).toBeUndefined();
  expect(statedStlVolumes('V = 2,4 đơn vị khối. Không phải V = 24 đơn vị khối.')).toEqual([2.4]);
});
