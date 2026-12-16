import {describe, expect, it} from 'vitest';
import {glbAreaExpectation, statedGlbAreas} from './glb-source';

describe('GLB surface area from a cited lesson', () => {
  const title = 'Tổng diện tích các tấm GLB';
  it('keeps an explicit total separate from unlabelled part measurements', () => {
    expect(glbAreaExpectation(title, 'Mỗi tấm rộng 4 m, diện tích 8 m². Tổng diện tích S = 16 m².')).toBe(16);
    expect(statedGlbAreas('S = 1,5 m²')).toEqual([1.5]);
  });

  it('leaves unrelated topics, volume and ambiguous totals unspecified', () => {
    expect(glbAreaExpectation('Tổng diện tích', 'Tổng diện tích S = 16 m²')).toBeUndefined();
    expect(glbAreaExpectation(title, 'Tổng diện tích chưa biết. V = 16 m³.')).toBeUndefined();
    expect(glbAreaExpectation(title, 'Tổng diện tích S = 16 m² hoặc S = 10 m².')).toBeUndefined();
  });
});
