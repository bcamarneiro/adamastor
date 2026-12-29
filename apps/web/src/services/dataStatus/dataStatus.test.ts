import { describe, expect, it } from 'vitest';
import {
  buildDataGaps,
  buildDatasetStatuses,
  type DataStatusSummary,
  formatDateWithAge,
  formatFileSize,
  formatRelativeDays,
  isDatasetStale,
  type SyncStateRow,
} from './dataStatus';
import { PUBLIC_DOWNLOAD_TABLES } from './exportTables';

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
  latest_attendance_at: '2026-12-29T07:05:00Z',
  latest_biography_at: '2026-12-28T07:10:00Z',
  deputies_without_photo: 3,
  deputies_without_biography: 15,
  deputies_without_attendance: 4,
  initiatives_without_votes: 715,
  votes_without_party_detail: 351,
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

describe('isDatasetStale', () => {
  it('flags datasets unchecked for more than 48 hours', () => {
    expect(isDatasetStale('2026-12-27T17:59:59Z', NOW)).toBe(true);
    expect(isDatasetStale('2026-12-27T18:00:00Z', NOW)).toBe(false);
    expect(isDatasetStale('2026-12-29T07:00:00Z', NOW)).toBe(false);
    expect(isDatasetStale(null, NOW)).toBe(false);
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
  it('maps sync_state rows and summary counts, marking stale >48h datasets', () => {
    const statuses = buildDatasetStatuses(SAMPLE_SYNC, SAMPLE_SUMMARY, NOW);
    expect(statuses).toHaveLength(6);

    const infoBase = statuses.find((s) => s.id === 'informacao_base');
    expect(infoBase?.isStale).toBe(false);
    expect(infoBase?.recordsHeld).toContain('230 deputados em funções');

    const iniciativas = statuses.find((s) => s.id === 'iniciativas');
    expect(iniciativas?.isStale).toBe(true);
    expect(iniciativas?.recordsHeld).toContain('2525');
  });

  it('shows "sem dados" rather than zero when summary is null', () => {
    const statuses = buildDatasetStatuses([], null, NOW);
    for (const item of statuses) {
      expect(item.recordsHeld).toBe('sem dados');
      expect(item.lastCheckedAt).toBeNull();
    }

    const gaps = buildDataGaps(null);
    expect(gaps).toHaveLength(5);
    for (const gap of gaps) {
      expect(gap.missingCount).toBeNull();
      expect(gap.totalCount).toBeNull();
    }
  });

  it('builds all five counted gaps with scopes when summary is available', () => {
    const gaps = buildDataGaps(SAMPLE_SUMMARY);
    expect(gaps.map((g) => [g.id, g.missingCount, g.totalCount])).toEqual([
      ['deputies_without_photo', 3, 230],
      ['deputies_without_biography', 15, 230],
      ['deputies_without_attendance', 4, 230],
      ['initiatives_without_votes', 715, 2525],
      ['votes_without_party_detail', 351, 2540],
    ]);
  });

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
});
