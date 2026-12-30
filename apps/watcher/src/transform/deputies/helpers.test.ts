import { describe, expect, it } from 'bun:test';
import {
  deduplicateDeputies,
  getCurrentParty,
  getMandateDates,
  getPhotoUrl,
  isActiveDeputy,
  isParlamentoPhotoUrl,
  isStoredPhotoUrl,
  parseBiographyId,
  parseLegislature,
  resolveDeputyPhotoUrl,
} from './helpers.js';
import type { ParliamentDeputado } from './types.js';

// Helper to create a minimal deputy object for testing
function createDeputy(overrides: Partial<ParliamentDeputado> = {}): ParliamentDeputado {
  return {
    DepId: 1,
    DepCadId: 100,
    DepNomeCompleto: 'Test Deputy',
    DepNomeParlamentar: 'T. Deputy',
    DepCPId: 1,
    DepCPDes: 'Lisboa',
    DepGP: [],
    DepSituacao: [],
    DepCargo: null,
    LegDes: 'XVI',
    ...overrides,
  };
}

describe('parseLegislature', () => {
  it('should parse Roman numerals I-X correctly', () => {
    expect(parseLegislature('I')).toBe(1);
    expect(parseLegislature('V')).toBe(5);
    expect(parseLegislature('X')).toBe(10);
  });

  it('should parse Roman numerals XI-XX correctly', () => {
    expect(parseLegislature('XI')).toBe(11);
    expect(parseLegislature('XV')).toBe(15);
    expect(parseLegislature('XVI')).toBe(16);
    expect(parseLegislature('XVII')).toBe(17);
    expect(parseLegislature('XX')).toBe(20);
  });

  it('should return 17 for unknown legislature', () => {
    expect(parseLegislature('XXI')).toBe(17);
    expect(parseLegislature('')).toBe(17);
    expect(parseLegislature('invalid')).toBe(17);
  });
});

describe('parseBiographyId', () => {
  it('accepts positive integer numbers and digit strings', () => {
    expect(parseBiographyId(4405)).toBe(4405);
    expect(parseBiographyId('4405')).toBe(4405);
    expect(parseBiographyId(' 77 ')).toBe(77);
  });

  it('rejects null, undefined, zero, negative, non-integer, and non-numeric values', () => {
    expect(parseBiographyId(null)).toBeNull();
    expect(parseBiographyId(undefined)).toBeNull();
    expect(parseBiographyId(0)).toBeNull();
    expect(parseBiographyId(-5)).toBeNull();
    expect(parseBiographyId(44.5)).toBeNull();
    expect(parseBiographyId('abc')).toBeNull();
    expect(parseBiographyId('')).toBeNull();
  });
});

describe('getPhotoUrl', () => {
  it('should generate correct photo URL from a biography_id', () => {
    const url = getPhotoUrl(4405);
    expect(url).toBe('https://app.parlamento.pt/webutils/getimage.aspx?id=4405&type=deputado');
  });

  it('should return null when biography_id is missing or invalid', () => {
    expect(getPhotoUrl(null)).toBeNull();
    expect(getPhotoUrl(undefined)).toBeNull();
    expect(getPhotoUrl(0)).toBeNull();
    expect(getPhotoUrl(-1)).toBeNull();
  });
});

describe('photo URL classification and preservation', () => {
  it('distinguishes parlamento.pt fallback URLs from stored Supabase URLs', () => {
    const parlamentoUrl = 'https://app.parlamento.pt/webutils/getimage.aspx?id=4405&type=deputado';
    const storedUrl =
      'https://example.supabase.co/storage/v1/object/public/deputy-photos/16848.webp';

    expect(isParlamentoPhotoUrl(parlamentoUrl)).toBe(true);
    expect(isStoredPhotoUrl(parlamentoUrl)).toBe(false);

    expect(isParlamentoPhotoUrl(storedUrl)).toBe(false);
    expect(isStoredPhotoUrl(storedUrl)).toBe(true);

    expect(isStoredPhotoUrl(null)).toBe(false);
    expect(isStoredPhotoUrl('')).toBe(false);
  });

  it('preserves stored Supabase URL and never overwrites it with a parlamento.pt URL', () => {
    const storedUrl =
      'https://example.supabase.co/storage/v1/object/public/deputy-photos/16848.webp';
    expect(resolveDeputyPhotoUrl(storedUrl, 4405)).toBe(storedUrl);
    expect(resolveDeputyPhotoUrl(storedUrl, null)).toBe(storedUrl);
  });

  it('replaces legacy parlamento.pt URLs with the biography_id URL or null when unavailable', () => {
    const legacyExternalIdUrl =
      'https://app.parlamento.pt/webutils/getimage.aspx?id=16848&type=deputado';
    expect(resolveDeputyPhotoUrl(legacyExternalIdUrl, 4405)).toBe(
      'https://app.parlamento.pt/webutils/getimage.aspx?id=4405&type=deputado'
    );
    expect(resolveDeputyPhotoUrl(legacyExternalIdUrl, null)).toBeNull();
    expect(resolveDeputyPhotoUrl(null, 4405)).toBe(
      'https://app.parlamento.pt/webutils/getimage.aspx?id=4405&type=deputado'
    );
    expect(resolveDeputyPhotoUrl(null, null)).toBeNull();
  });
});

describe('isActiveDeputy', () => {
  it('should return true for deputy with Efetivo status', () => {
    const dep = createDeputy({
      DepSituacao: [{ sioDes: 'Efetivo', sioDtInicio: '2024-01-01', sioDtFim: null }],
    });
    expect(isActiveDeputy(dep)).toBe(true);
  });

  it('should return true for deputy with efetivo in lowercase', () => {
    const dep = createDeputy({
      DepSituacao: [{ sioDes: 'efetivo', sioDtInicio: '2024-01-01', sioDtFim: null }],
    });
    expect(isActiveDeputy(dep)).toBe(true);
  });

  it('should return true for deputy with Efetivo in mixed case status', () => {
    const dep = createDeputy({
      DepSituacao: [{ sioDes: 'Deputado Efetivo', sioDtInicio: '2024-01-01', sioDtFim: null }],
    });
    expect(isActiveDeputy(dep)).toBe(true);
  });

  it('should return false for deputy without Efetivo status', () => {
    const dep = createDeputy({
      DepSituacao: [{ sioDes: 'Suspenso', sioDtInicio: '2024-01-01', sioDtFim: null }],
    });
    expect(isActiveDeputy(dep)).toBe(false);
  });

  it('should return false for deputy with empty situation array', () => {
    const dep = createDeputy({ DepSituacao: [] });
    expect(isActiveDeputy(dep)).toBe(false);
  });

  it('should return true if any status contains Efetivo', () => {
    const dep = createDeputy({
      DepSituacao: [
        { sioDes: 'Suspenso', sioDtInicio: '2023-01-01', sioDtFim: '2023-06-01' },
        { sioDes: 'Efetivo', sioDtInicio: '2023-06-02', sioDtFim: null },
      ],
    });
    expect(isActiveDeputy(dep)).toBe(true);
  });
});

describe('isActiveDeputy uses the current situation', () => {
  const TODAY = '2026-12-05';

  it('is false when sworn in and later suspended to join the Government', () => {
    const dep = createDeputy({
      DepSituacao: [
        { sioDes: 'Efetivo', sioDtInicio: '2025-06-03', sioDtFim: '2025-06-05' },
        { sioDes: 'Suspenso(Eleito)', sioDtInicio: '2025-06-06', sioDtFim: null },
      ],
    });
    expect(isActiveDeputy(dep, TODAY)).toBe(false);
  });

  it('is false when every situation has ended', () => {
    const dep = createDeputy({
      DepSituacao: [{ sioDes: 'Efetivo', sioDtInicio: '2025-06-03', sioDtFim: '2026-03-01' }],
    });
    expect(isActiveDeputy(dep, TODAY)).toBe(false);
  });

  it('is true for a substitute currently sitting', () => {
    const dep = createDeputy({
      DepSituacao: [
        { sioDes: 'Suplente', sioDtInicio: '2025-06-03', sioDtFim: '2025-06-05' },
        { sioDes: 'Efetivo Temporário', sioDtInicio: '2025-06-06', sioDtFim: null },
      ],
    });
    expect(isActiveDeputy(dep, TODAY)).toBe(true);
  });

  it('treats an end date of today as still open', () => {
    const dep = createDeputy({
      DepSituacao: [{ sioDes: 'Efetivo', sioDtInicio: '2025-06-03', sioDtFim: TODAY }],
    });
    expect(isActiveDeputy(dep, TODAY)).toBe(true);
  });
});

describe('getCurrentParty', () => {
  it('should return current party when no end date', () => {
    const dep = createDeputy({
      DepGP: [{ gpId: 1, gpSigla: 'PS', gpDtInicio: '2024-01-01', gpDtFim: null }],
    });
    expect(getCurrentParty(dep)).toBe('PS');
  });

  it('should return party with future end date', () => {
    const futureDate = new Date();
    futureDate.setFullYear(futureDate.getFullYear() + 1);
    const dep = createDeputy({
      DepGP: [
        { gpId: 1, gpSigla: 'PSD', gpDtInicio: '2024-01-01', gpDtFim: futureDate.toISOString() },
      ],
    });
    expect(getCurrentParty(dep)).toBe('PSD');
  });

  it('should return first party if all have past end dates', () => {
    const dep = createDeputy({
      DepGP: [
        { gpId: 1, gpSigla: 'BE', gpDtInicio: '2020-01-01', gpDtFim: '2022-12-31' },
        { gpId: 2, gpSigla: 'L', gpDtInicio: '2023-01-01', gpDtFim: '2023-12-31' },
      ],
    });
    expect(getCurrentParty(dep)).toBe('BE');
  });

  it('should return null for deputy with no parties', () => {
    const dep = createDeputy({ DepGP: [] });
    expect(getCurrentParty(dep)).toBeNull();
  });
});

describe('getMandateDates', () => {
  it('should return earliest start and latest end dates', () => {
    const dep = createDeputy({
      DepSituacao: [
        { sioDes: 'Efetivo', sioDtInicio: '2020-01-01', sioDtFim: '2022-12-31' },
        { sioDes: 'Efetivo', sioDtInicio: '2023-01-01', sioDtFim: '2024-12-31' },
      ],
    });
    const { start, end } = getMandateDates(dep);
    expect(start).toBe('2020-01-01');
    expect(end).toBe('2024-12-31');
  });

  it('should return null end date when current mandate has no end', () => {
    const dep = createDeputy({
      DepSituacao: [{ sioDes: 'Efetivo', sioDtInicio: '2024-01-01', sioDtFim: null }],
    });
    const { start, end } = getMandateDates(dep);
    expect(start).toBe('2024-01-01');
    expect(end).toBeNull();
  });

  it('should return null dates for empty situation array', () => {
    const dep = createDeputy({ DepSituacao: [] });
    const { start, end } = getMandateDates(dep);
    expect(start).toBeNull();
    expect(end).toBeNull();
  });
});

describe('deduplicateDeputies', () => {
  it('should return unique deputies by DepId', () => {
    const deputies = [
      createDeputy({ DepId: 1 }),
      createDeputy({ DepId: 2 }),
      createDeputy({ DepId: 3 }),
    ];
    const result = deduplicateDeputies(deputies);
    expect(result.size).toBe(3);
  });

  it('should keep the deputy with the most recent mandate start date', () => {
    const deputies = [
      createDeputy({
        DepId: 1,
        DepNomeParlamentar: 'Old Record',
        DepSituacao: [{ sioDes: 'Efetivo', sioDtInicio: '2020-01-01', sioDtFim: null }],
      }),
      createDeputy({
        DepId: 1,
        DepNomeParlamentar: 'New Record',
        DepSituacao: [{ sioDes: 'Efetivo', sioDtInicio: '2024-01-01', sioDtFim: null }],
      }),
    ];
    const result = deduplicateDeputies(deputies);
    expect(result.size).toBe(1);
    expect(result.get(1)?.DepNomeParlamentar).toBe('New Record');
  });

  it('should keep first deputy if both have same dates', () => {
    const deputies = [
      createDeputy({
        DepId: 1,
        DepNomeParlamentar: 'First',
        DepSituacao: [{ sioDes: 'Efetivo', sioDtInicio: '2024-01-01', sioDtFim: null }],
      }),
      createDeputy({
        DepId: 1,
        DepNomeParlamentar: 'Second',
        DepSituacao: [{ sioDes: 'Efetivo', sioDtInicio: '2024-01-01', sioDtFim: null }],
      }),
    ];
    const result = deduplicateDeputies(deputies);
    expect(result.size).toBe(1);
    expect(result.get(1)?.DepNomeParlamentar).toBe('First');
  });

  it('should handle empty array', () => {
    const result = deduplicateDeputies([]);
    expect(result.size).toBe(0);
  });

  it('should keep first when new has no start date', () => {
    const deputies = [
      createDeputy({
        DepId: 1,
        DepNomeParlamentar: 'Has Date',
        DepSituacao: [{ sioDes: 'Efetivo', sioDtInicio: '2024-01-01', sioDtFim: null }],
      }),
      createDeputy({
        DepId: 1,
        DepNomeParlamentar: 'No Date',
        DepSituacao: [],
      }),
    ];
    const result = deduplicateDeputies(deputies);
    expect(result.get(1)?.DepNomeParlamentar).toBe('Has Date');
  });
});
