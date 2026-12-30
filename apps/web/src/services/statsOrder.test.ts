import { describe, expect, it, vi } from 'vitest';
import type { DistrictStats, PartyStats } from '@/lib/supabase';
import { buildDistrictStats, districtComparisonMetrics } from './districts';
import { buildPartyStats, partyComparisonMetrics, sortParties } from './parties';

// The hooks next to these pure functions create the client on import.
vi.mock('@/lib/supabase', () => ({ supabase: {} }));

function party(acronym: string, deputy_count: number, extra: Partial<PartyStats> = {}): PartyStats {
  return {
    id: acronym.toLowerCase(),
    acronym,
    name: `Partido ${acronym}`,
    color: null,
    deputy_count,
    avg_attendance_rate: 90,
    total_proposals: 10,
    total_interventions: 20,
    ...extra,
  };
}

describe('sortParties', () => {
  it('ordena por número de deputados e, em caso de igualdade, por ordem alfabética', () => {
    const sorted = sortParties([party('PC', 4), party('PB', 50), party('PA', 4), party('PD', 78)]);

    expect(sorted.map((p) => p.acronym)).toEqual(['PD', 'PB', 'PA', 'PC']);
  });

  it('não altera a lista recebida', () => {
    const input = [party('PB', 1), party('PA', 2)];
    sortParties(input);

    expect(input.map((p) => p.acronym)).toEqual(['PB', 'PA']);
  });
});

describe('buildDistrictStats', () => {
  const rows = [
    { id: 'porto', name: 'Porto', seat_count: 40, active_deputies: 40 },
    { id: 'evora', name: 'Évora', seat_count: 3, active_deputies: 3 },
    { id: 'aveiro', name: 'Aveiro', seat_count: 16, active_deputies: 16 },
  ];

  it('põe os distritos por ordem alfabética, com os acentos no sítio certo', () => {
    expect(buildDistrictStats(rows, []).map((d) => d.name)).toEqual(['Aveiro', 'Évora', 'Porto']);
  });

  it('soma as iniciativas dos deputados de cada distrito', () => {
    const stats = buildDistrictStats(rows, [
      { district_id: 'porto', proposal_count: 7, attendance_rate: null, meetings_total: 0 },
      { district_id: 'porto', proposal_count: 5, attendance_rate: null, meetings_total: 0 },
      { district_id: 'aveiro', proposal_count: null, attendance_rate: null, meetings_total: 0 },
      { district_id: 'aveiro', proposal_count: 2, attendance_rate: null, meetings_total: 0 },
      { district_id: null, proposal_count: 99, attendance_rate: null, meetings_total: 0 },
    ]);

    expect(Object.fromEntries(stats.map((d) => [d.id, d.total_proposals]))).toEqual({
      aveiro: 2,
      evora: 0,
      porto: 12,
    });
  });
});

describe('média das presenças', () => {
  // The database stores deputies without records as 0 % of 0 meetings.
  const deputies = [
    { attendance_rate: 90, meetings_total: 88 },
    { attendance_rate: 80, meetings_total: 88 },
    { attendance_rate: 0, meetings_total: 0 },
  ];

  it('deixa de fora os deputados sem registos, em vez de os contar como 0 %', () => {
    const { avg_attendance_rate: _a, ...pa } = party('PA', 3);
    const [stats] = buildPartyStats(
      [pa],
      deputies.map((d) => ({ ...d, party_id: 'pa' }))
    );
    const [district] = buildDistrictStats(
      [{ id: 'porto', name: 'Porto', seat_count: 40, active_deputies: 3 }],
      deputies.map((d) => ({ ...d, district_id: 'porto', proposal_count: 1 }))
    );

    expect(stats.avg_attendance_rate).toBe(85);
    expect(district.avg_attendance_rate).toBe(85);
  });

  it('não inventa uma média quando ninguém tem registos', () => {
    const { avg_attendance_rate: _a, ...pa } = party('PA', 1);

    expect(
      buildPartyStats([pa], [{ party_id: 'pa', attendance_rate: 0, meetings_total: 0 }])[0]
        .avg_attendance_rate
    ).toBeNull();
  });
});

describe('comparações sem vencedor', () => {
  it('compara partidos por indicadores, sem pontos nem perguntas', () => {
    const metrics = partyComparisonMetrics(
      party('PA', 10, { total_proposals: 25, avg_attendance_rate: null }),
      party('PB', 0, { total_proposals: 0 })
    );

    expect(metrics.map((m) => m.label)).toEqual([
      'Deputados',
      'Assinaturas em iniciativas',
      'Assinaturas por deputado',
      'Intervenções em plenário (total)',
      'Presenças (média)',
    ]);
    expect(metrics[2]).toMatchObject({ valueA: 2.5, valueB: null });
    expect(metrics[4]).toMatchObject({ valueA: null, valueB: 90 });
    for (const metric of metrics) {
      expect(Object.keys(metric)).not.toContain('winnerA');
      expect(Object.keys(metric)).not.toContain('tie');
    }
  });

  it('compara distritos por deputados, iniciativas e presenças', () => {
    const a: DistrictStats = {
      id: 'a',
      name: 'Aveiro',
      seat_count: 16,
      active_deputies: 16,
      avg_attendance_rate: 91,
      total_proposals: 40,
    };
    const b: DistrictStats = {
      ...a,
      id: 'b',
      name: 'Beja',
      active_deputies: 3,
      total_proposals: 4,
    };

    expect(districtComparisonMetrics(a, b)).toEqual([
      { label: 'Deputados ativos', valueA: 16, valueB: 3 },
      { label: 'Assinaturas em iniciativas', valueA: 40, valueB: 4 },
      { label: 'Presenças (média)', valueA: 91, valueB: 91, decimals: 1, suffix: ' %' },
    ]);
  });
});
