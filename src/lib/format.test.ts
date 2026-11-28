import { describe, expect, it } from 'vitest';
import { pluralizeRu, formatCrosses } from './format';

describe('Russian noun endings', () => {
  it.each([[1, '1 крестик'], [2, '2 крестика'], [5, '5 крестиков'], [11, '11 крестиков'], [21, '21 крестик'], [129, '129 крестиков']] as const)('uses the shared user-facing total for %i', (value, text) => expect(formatCrosses(value)).toBe(text));
  it.each([
    [0, 2], [1, 0], [2, 1], [3, 1], [4, 1], [5, 2], [10, 2],
    [11, 2], [12, 2], [13, 2], [14, 2], [20, 2], [21, 0], [22, 1],
    [25, 2], [100, 2], [101, 0], [111, 2], [112, 2], [113, 2], [114, 2], [-21, 0],
  ])('chooses the noun form for %i', (count, index) => {
    const stitches = ['крестик', 'крестика', 'крестиков'] as const;
    const reports = ['отчёт', 'отчёта', 'отчётов'] as const;
    expect(pluralizeRu(count, stitches)).toBe(stitches[index]);
    expect(pluralizeRu(count, reports)).toBe(reports[index]);
  });
});
