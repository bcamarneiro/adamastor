import { describe, expect, it, vi } from 'vitest';
import { alternativeDistrictFor } from './useDistrictByPostal';

vi.mock('@/lib/supabase', () => ({ supabase: {} }));

describe('alternativeDistrictFor', () => {
  it('offers the other district whichever one the lookup returns', () => {
    expect(alternativeDistrictFor('4620', 'Braga')).toBe('Porto');
    expect(alternativeDistrictFor('4620', 'Porto')).toBe('Braga');
  });

  it('is undefined for a CP4 that is not ambiguous', () => {
    expect(alternativeDistrictFor('1000', 'Lisboa')).toBeUndefined();
  });

  it('is undefined when the returned district is not one of the pair', () => {
    expect(alternativeDistrictFor('4620', 'Lisboa')).toBeUndefined();
  });
});
