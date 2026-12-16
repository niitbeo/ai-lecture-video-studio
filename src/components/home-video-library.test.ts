import { describe, expect, it } from 'vitest';
import {
  buildPaginationSlots,
  DEFAULT_HOME_PAGE_SIZE,
  paginateProjects,
} from '@/components/HomeVideoLibrary';

describe('HomeVideoLibrary pagination & zero-flicker contract', () => {
  it('defaults to 9 videos per page (balanced 3x3 grid) and slices 133 videos cleanly into 15 pages', () => {
    expect(DEFAULT_HOME_PAGE_SIZE).toBe(9);
    const items = Array.from({ length: 133 }, (_, i) => `proj_${i + 1}`);

    const p1 = paginateProjects(items, 1, DEFAULT_HOME_PAGE_SIZE);
    expect(p1.page).toBe(1);
    expect(p1.totalPages).toBe(15);
    expect(p1.items).toHaveLength(9);
    expect(p1.items[0]).toBe('proj_1');
    expect(p1.items[8]).toBe('proj_9');
    expect(p1.startIndex).toBe(1);
    expect(p1.endIndex).toBe(9);

    const p15 = paginateProjects(items, 15, DEFAULT_HOME_PAGE_SIZE);
    expect(p15.page).toBe(15);
    expect(p15.items).toEqual(['proj_127', 'proj_128', 'proj_129', 'proj_130', 'proj_131', 'proj_132', 'proj_133']);
    expect(p15.startIndex).toBe(127);
    expect(p15.endIndex).toBe(133);

    // Clamps gracefully when deletions shrink totalPages below currentPage
    const clamped = paginateProjects(items, 99, DEFAULT_HOME_PAGE_SIZE);
    expect(clamped.page).toBe(15);
    expect(clamped.items).toHaveLength(7);

    // Empty search result
    const empty = paginateProjects([], 3, DEFAULT_HOME_PAGE_SIZE);
    expect(empty.page).toBe(1);
    expect(empty.totalPages).toBe(1);
    expect(empty.startIndex).toBe(0);
    expect(empty.endIndex).toBe(0);
    expect(empty.items).toEqual([]);
  });

  it('builds compact ellipsis pagination slots for small, start, middle, and end pages', () => {
    expect(buildPaginationSlots(2, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(buildPaginationSlots(1, 14)).toEqual([1, 2, 'ellipsis', 14]);
    expect(buildPaginationSlots(7, 14)).toEqual([1, 'ellipsis', 6, 7, 8, 'ellipsis', 14]);
    expect(buildPaginationSlots(14, 14)).toEqual([1, 'ellipsis', 13, 14]);
  });
});
