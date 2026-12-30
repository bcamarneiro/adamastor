import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/supabase', () => ({ supabase: {} }));

import { inIdOrder } from './themeIds';

describe('inIdOrder', () => {
  it('puts the rows in the order the theme view chose and drops rows it did not ask for', () => {
    const rows = [
      { external_id: 3, title: 'c' },
      { external_id: '1', title: 'a' },
      { external_id: 9, title: 'x' },
      { external_id: null, title: 'none' },
    ];
    expect(inIdOrder(['1', '2', '3'], rows, (row) => row.external_id).map((r) => r.title)).toEqual([
      'a',
      'c',
    ]);
  });
});
