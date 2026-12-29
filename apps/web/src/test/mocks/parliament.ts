import type {
  ParliamentDeputy,
  ParliamentDistrict,
  ParliamentParty,
  ParliamentStatusEntry,
  ParliamentSummary,
} from '@/services/parliament';

export function createMockParliamentParty(
  overrides: Partial<ParliamentParty> = {}
): ParliamentParty {
  return {
    id: 'party-ps',
    acronym: 'PS',
    name: 'Partido Socialista',
    color: '#FF66B2',
    ...overrides,
  };
}

export function createMockParliamentDistrict(
  overrides: Partial<ParliamentDistrict> = {}
): ParliamentDistrict {
  return {
    id: 'district-lisboa',
    name: 'Lisboa',
    slug: 'lisboa',
    ...overrides,
  };
}

export function createMockDeputyStatus(
  overrides: Partial<ParliamentStatusEntry> = {}
): ParliamentStatusEntry {
  return {
    status: 'Efetivo',
    start_date: '2025-06-03',
    end_date: null,
    ...overrides,
  };
}

export function createMockParliamentDeputy(
  overrides: Partial<ParliamentDeputy> = {}
): ParliamentDeputy {
  return {
    id: 'dep-uuid-1',
    external_id: '7001',
    name: 'João Manuel Silva Santos',
    short_name: 'João Silva',
    is_active: true,
    mandate_start: '2025-06-03',
    mandate_end: null,
    legislature: 17,
    parties: { id: 'party-ps', acronym: 'PS', color: '#FF66B2' },
    districts: { id: 'district-lisboa', name: 'Lisboa' },
    deputy_status_history: [createMockDeputyStatus()],
    ...overrides,
  };
}

export function createMockParliamentSummary(
  overrides: Partial<ParliamentSummary> = {}
): ParliamentSummary {
  return {
    parties: [
      createMockParliamentParty({
        id: 'party-il',
        acronym: 'IL',
        name: 'Iniciativa Liberal',
        color: '#00ADEF',
      }),
      createMockParliamentParty({
        id: 'party-ps',
        acronym: 'PS',
        name: 'Partido Socialista',
        color: '#FF66B2',
      }),
      createMockParliamentParty({
        id: 'party-psd',
        acronym: 'PSD',
        name: 'Partido Social Democrata',
        color: '#FF6600',
      }),
    ],
    districts: [
      createMockParliamentDistrict({ id: 'district-braga', name: 'Braga', slug: 'braga' }),
      createMockParliamentDistrict({ id: 'district-lisboa', name: 'Lisboa', slug: 'lisboa' }),
      createMockParliamentDistrict({ id: 'district-porto', name: 'Porto', slug: 'porto' }),
    ],
    totalDeputies: 250,
    ...overrides,
  };
}

export function createParliamentDeputiesList(count = 5): ParliamentDeputy[] {
  const parties = [
    { id: 'party-ps', acronym: 'PS', color: '#FF66B2' },
    { id: 'party-psd', acronym: 'PSD', color: '#FF6600' },
    { id: 'party-il', acronym: 'IL', color: '#00ADEF' },
  ];
  const districts = [
    { id: 'district-lisboa', name: 'Lisboa' },
    { id: 'district-porto', name: 'Porto' },
    { id: 'district-braga', name: 'Braga' },
  ];
  const names = [
    ['Ana Paula Ferreira', 'Ana Ferreira'],
    ['António José Lima', 'António Lima'],
    ['Carlos Alberto Santos', 'Carlos Santos'],
    ['João Manuel Silva', 'João Silva'],
    ['Maria Teresa Costa', 'Maria Costa'],
  ];

  return Array.from({ length: count }, (_, index) => {
    const [full, short] = names[index % names.length];
    const suffix = index >= names.length ? ` ${index + 1}` : '';
    return createMockParliamentDeputy({
      id: `dep-uuid-${index + 1}`,
      external_id: String(7000 + index + 1),
      name: `${full}${suffix}`,
      short_name: `${short}${suffix}`,
      parties: parties[index % parties.length],
      districts: districts[index % districts.length],
    });
  });
}
