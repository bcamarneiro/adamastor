import { describe, expect, it } from 'vitest';
import {
  buildDataGaps,
  buildDatasetStatuses,
  type DataStatusSummary,
  formatDateWithAge,
  formatFileSize,
  formatRelativeDays,
  isBiographyStale,
  isDatasetStale,
  type SyncStateRow,
} from './dataStatus';
import { FILTERED_VOTES_CSV_COLUMNS, PUBLIC_DOWNLOAD_TABLES } from './exportTables';

const NOW = new Date('2026-12-29T18:00:00Z');

const SAMPLE_SUMMARY: DataStatusSummary = {
  active_deputies_total: 230,
  deputies_total: 1446,
  parties_total: 10,
  districts_total: 22,
  initiatives_total: 2525,
  party_votes_total: 2540,
  plenary_meetings_total: 60,
  plenary_attendance_total: 13500,
  deputy_biographies_total: 215,
  deputy_roles_total: 42,
  deputy_party_history_total: 250,
  deputy_status_history_total: 410,
  latest_attendance_at: '2026-12-01T09:00:00Z',
  latest_biography_at: '2026-12-18T07:10:00Z',
  deputies_without_photo: 3,
  deputies_without_biography: 15,
  deputies_without_attendance: 4,
  initiatives_without_votes: 715,
  votes_without_party_detail: 4,
};

const ZERO_SUMMARY: DataStatusSummary = {
  active_deputies_total: 0,
  deputies_total: 0,
  parties_total: 0,
  districts_total: 0,
  initiatives_total: 0,
  party_votes_total: 0,
  plenary_meetings_total: 0,
  plenary_attendance_total: 0,
  deputy_biographies_total: 0,
  deputy_roles_total: 0,
  deputy_party_history_total: 0,
  deputy_status_history_total: 0,
  latest_attendance_at: null,
  latest_biography_at: null,
  deputies_without_photo: 0,
  deputies_without_biography: 0,
  deputies_without_attendance: 0,
  initiatives_without_votes: 0,
  votes_without_party_detail: 0,
};

const SAMPLE_SYNC: SyncStateRow[] = [
  {
    dataset: 'informacao_base',
    hash: 'abc123',
    file_size: 566117,
    last_synced_at: '2026-12-29T07:00:00Z',
    last_changed_at: '2026-12-28T07:00:00Z',
  },
  {
    dataset: 'iniciativas',
    hash: 'def456',
    file_size: 107347682,
    last_synced_at: '2026-12-26T07:00:00Z',
    last_changed_at: '2026-12-25T07:00:00Z',
  },
  {
    dataset: 'atividades',
    hash: 'ghi789',
    file_size: 1492369,
    last_synced_at: '2026-12-29T07:00:00Z',
    last_changed_at: '2026-12-27T07:00:00Z',
  },
  {
    dataset: 'agenda',
    hash: 'jkl012',
    file_size: 12973,
    last_synced_at: '2026-12-29T07:00:00Z',
    last_changed_at: '2026-12-29T07:00:00Z',
  },
];

describe('staleness checks', () => {
  it('flags open-data datasets unchecked for more than 48 hours', () => {
    expect(isDatasetStale('2026-12-27T17:59:59Z', NOW)).toBe(true);
    expect(isDatasetStale('2026-12-27T18:00:00Z', NOW)).toBe(false);
    expect(isDatasetStale('2026-12-29T07:00:00Z', NOW)).toBe(false);
    expect(isDatasetStale(null, NOW)).toBe(false);
  });

  it('flags biographies only when older than 10 days', () => {
    expect(isBiographyStale('2026-12-19T17:59:59Z', NOW)).toBe(true);
    expect(isBiographyStale('2026-12-19T18:00:00Z', NOW)).toBe(false);
    expect(isBiographyStale('2026-12-22T09:00:00Z', NOW)).toBe(false);
    expect(isBiographyStale(null, NOW)).toBe(false);
  });
});

describe('date and file size formatting', () => {
  it('formats relative days in European Portuguese', () => {
    expect(formatRelativeDays('2026-12-29T07:00:00Z', NOW)).toBe('há 0 dias');
    expect(formatRelativeDays('2026-12-28T07:00:00Z', NOW)).toBe('há 1 dia');
    expect(formatRelativeDays('2026-12-26T07:00:00Z', NOW)).toBe('há 3 dias');
    expect(formatRelativeDays(null, NOW)).toBeNull();
  });

  it('formats absolute date plus relative age, or "sem dados"', () => {
    expect(formatDateWithAge(null, NOW)).toBe('sem dados');
    expect(formatDateWithAge('invalid', NOW)).toBe('sem dados');
    const formatted = formatDateWithAge('2026-12-26T07:00:00Z', NOW);
    expect(formatted).toContain('26 de dezembro de 2026');
    expect(formatted).toContain('(há 3 dias)');
  });

  it('formats byte counts or "sem dados"', () => {
    expect(formatFileSize(null)).toBe('sem dados');
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(12973)).toContain('KB');
    expect(formatFileSize(107347682)).toContain('MB');
  });
});

describe('buildDatasetStatuses and buildDataGaps', () => {
  it('maps sync_state rows and summary counts, marking stale open-data (>48h) and biographies (>10d), never attendance', () => {
    const statuses = buildDatasetStatuses(SAMPLE_SYNC, SAMPLE_SUMMARY, NOW);
    expect(statuses).toHaveLength(6);

    const infoBase = statuses.find((s) => s.id === 'informacao_base');
    expect(infoBase?.isStale).toBe(false);
    expect(infoBase?.dateLabel).toBe('Última verificação');
    expect(infoBase?.recordsHeld).toContain('230 deputados em funções');

    const iniciativas = statuses.find((s) => s.id === 'iniciativas');
    expect(iniciativas?.isStale).toBe(true);
    expect(iniciativas?.recordsHeld).toContain('2525');

    // atividades and agenda have no standalone table count
    expect(statuses.find((s) => s.id === 'atividades')?.recordsHeld).toBe('sem contagem');
    expect(statuses.find((s) => s.id === 'agenda')?.recordsHeld).toBe('sem contagem');

    // Attendance shows "Último registo guardado", has no file change date, and never raises a stale warning
    const attendance = statuses.find((s) => s.id === 'presencas_plenarias');
    expect(attendance?.dateLabel).toBe('Último registo guardado');
    expect(attendance?.lastChangedAt).toBeNull();
    expect(attendance?.isStale).toBe(false);
    expect(attendance?.note).toContain('só muda quando há reuniões plenárias');

    // Biographies uses a 10-day threshold (11 days old in SAMPLE_SUMMARY -> stale)
    const biographies = statuses.find((s) => s.id === 'biografias');
    expect(biographies?.dateLabel).toBe('Último registo guardado');
    expect(biographies?.lastChangedAt).toBeNull();
    expect(biographies?.isStale).toBe(true);
  });

  it('shows "sem dados" (or "sem contagem") when summary is null or all totals are zero', () => {
    for (const summary of [null, ZERO_SUMMARY]) {
      const statuses = buildDatasetStatuses([], summary, NOW);
      for (const item of statuses) {
        if (item.id === 'atividades' || item.id === 'agenda') {
          expect(item.recordsHeld).toBe('sem contagem');
        } else {
          expect(item.recordsHeld).toBe('sem dados');
        }
      }

      const gaps = buildDataGaps(summary, []);
      expect(gaps).toHaveLength(5);
      for (const gap of gaps) {
        expect(gap.missingCount).toBeNull();
        expect(gap.totalCount).toBeNull();
      }
    }
  });

  it('builds all five counted gaps with each gap carrying its own dataset date', () => {
    const gaps = buildDataGaps(SAMPLE_SUMMARY, SAMPLE_SYNC);
    expect(gaps.map((g) => [g.id, g.missingCount, g.totalCount, g.dataDate])).toEqual([
      ['deputies_without_photo', 3, 230, '2026-12-29T07:00:00Z'],
      ['deputies_without_biography', 15, 230, '2026-12-18T07:10:00Z'],
      ['deputies_without_attendance', 4, 230, '2026-12-01T09:00:00Z'],
      ['initiatives_without_votes', 715, 2525, '2026-12-26T07:00:00Z'],
      ['votes_without_party_detail', 4, 2540, '2026-12-26T07:00:00Z'],
    ]);
  });
});

describe('export table guardrails (privacy, neutrality, uniqueness)', () => {
  it('never exports legacy score, grade, or rank columns in public CSV tables', () => {
    const forbidden = new Set(['work_score', 'grade', 'national_rank', 'district_rank']);
    for (const table of PUBLIC_DOWNLOAD_TABLES) {
      expect(table.table).not.toBe('rankings');
      expect(table.table).not.toBe('deputy_stats');
      for (const col of table.columns) {
        expect(forbidden.has(col.key)).toBe(false);
      }
    }
  });

  it('never includes private or sensitive columns in any export definition', () => {
    const forbiddenPrivate = new Set([
      'birth_date',
      'reason',
      'status_raw',
      'email',
      'phone',
      'address',
    ]);

    for (const table of PUBLIC_DOWNLOAD_TABLES) {
      for (const col of table.columns) {
        expect(forbiddenPrivate.has(col.key.toLowerCase())).toBe(false);
        expect(forbiddenPrivate.has(col.header.toLowerCase())).toBe(false);
      }
    }

    for (const col of FILTERED_VOTES_CSV_COLUMNS) {
      expect(forbiddenPrivate.has(col.header.toLowerCase())).toBe(false);
    }

    const bioTable = PUBLIC_DOWNLOAD_TABLES.find((t) => t.id === 'deputy_biographies');
    expect(bioTable?.description.toLowerCase()).not.toContain('nascimento');
  });

  it('omits is_unanimous from both vote CSV exports until the watcher populates it accurately', () => {
    const partyVotesTable = PUBLIC_DOWNLOAD_TABLES.find((t) => t.id === 'party_votes');
    expect(partyVotesTable?.columns.some((c) => c.key === 'is_unanimous')).toBe(false);
    expect(FILTERED_VOTES_CSV_COLUMNS.some((c) => c.header === 'is_unanimous')).toBe(false);
  });

  it('defines a unique tiebreaker key present in each export table columns', () => {
    for (const table of PUBLIC_DOWNLOAD_TABLES) {
      expect(table.uniqueKey.length).toBeGreaterThan(0);
      expect(table.columns.some((c) => c.key === table.uniqueKey)).toBe(true);
    }
  });
});
