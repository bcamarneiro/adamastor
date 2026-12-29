import type { DeputyListItem } from '../../lib/deputyIndicators';

/** A deputy as the lists and cards receive it. Neutral sample data. */
export function createMockDeputyListItem(overrides: Partial<DeputyListItem> = {}): DeputyListItem {
  return {
    id: 'deputy-1',
    name: 'Ana Maria Exemplo',
    short_name: 'Ana Exemplo',
    photo_url: null,
    party_id: 'party-a',
    party_acronym: 'PA',
    party_color: '#336699',
    district_id: 'district-lisboa',
    district_name: 'Lisboa',
    proposal_count: 17,
    attendance_rate: 92.4,
    meetings_total: 50,
    ...overrides,
  };
}
