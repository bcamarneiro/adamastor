import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { District } from '../../lib/supabase';
import { DistrictDeputyList } from './DistrictDeputyList';

const district = { name: 'Lisboa' } as District;

describe('DistrictDeputyList', () => {
  it('should show the empty state in Portuguese with accents', () => {
    render(<DistrictDeputyList district={district} deputies={[]} isLoading={false} />);
    expect(
      screen.getByText('Não foram encontrados deputados ativos para este distrito.')
    ).toBeTruthy();
  });
});
