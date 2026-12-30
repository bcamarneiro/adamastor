import { describe, expect, it } from 'bun:test';
import { OTHER_THEME } from 'shared';
import agendaSample from './__fixtures__/agenda-sample.json';
import diplomasSample from './__fixtures__/diplomas.sample.json';
import initiativesSample from './__fixtures__/iniciativas-temas-sample.json';
import petitionsSample from './__fixtures__/peticoes-sample.json';
import type { ParliamentDiploma } from './diplomas-helpers.js';
import questionsSample from './questions.fixture.json';
import { type ThemesDbClient, transformThemes } from './themes.js';
import {
  classifyThemeItems,
  competentCommittees,
  type ThemeItemRow,
  type ThemeItemType,
} from './themes-helpers.js';

/** Real records of the XVII Legislature, cut down to the fields the rule reads. */
const SOURCES = {
  initiatives: initiativesSample,
  petitions: petitionsSample,
  questions: questionsSample,
  diplomas: diplomasSample as unknown as ParliamentDiploma[],
  agenda: agendaSample,
};

const themesOf = (rows: ThemeItemRow[], type: ThemeItemType, externalId: string) =>
  rows
    .filter((row) => row.item_type === type && row.external_id === externalId)
    .map((row) => row.theme);

describe('competentCommittees', () => {
  it('leaves out a committee that was only asked for an opinion', () => {
    expect(
      competentCommittees({
        IniEventos: [
          {
            Comissao: [
              { IdComissao: '8455', Nome: 'Comissão de Saúde', Competente: 'S' },
              { IdComissao: '8451', Nome: 'Comissão de Orçamento', Competente: 'N' },
              { IdComissao: '8455', Nome: 'Comissão de Saúde', Competente: 'S' },
            ],
          },
        ],
      })
    ).toEqual([{ id: '8455', name: 'Comissão de Saúde' }]);
  });

  it('accepts a single object, null and a missing list', () => {
    const single = { IdComissao: 8455, Nome: ' Comissão de Saúde ', Competente: 's' };
    expect(competentCommittees({ IniEventos: [{ Comissao: single }] })).toEqual([
      { id: '8455', name: 'Comissão de Saúde' },
    ]);
    expect(competentCommittees({ IniEventos: [{ Comissao: null }] })).toEqual([]);
    expect(competentCommittees({ IniEventos: null })).toEqual([]);
    expect(competentCommittees({})).toEqual([]);
  });
});

describe('classifyThemeItems — real XVII fixture cases', () => {
  const { rows, coverage } = classifyThemeItems(SOURCES);

  it('counts how each kind got its themes', () => {
    expect(coverage.initiative).toEqual({
      total: 13,
      official: 10,
      keywordOnly: 2,
      none: 1,
      multiple: 6,
    });
    expect(coverage.petition).toMatchObject({ total: 7, official: 7, none: 0 });
    expect(coverage.question).toEqual({
      total: 11,
      official: 11,
      keywordOnly: 0,
      none: 0,
      multiple: 4,
    });
    expect(coverage.diploma).toEqual({
      total: 21,
      official: 12,
      keywordOnly: 0,
      none: 9,
      multiple: 8,
    });
    expect(coverage.agenda).toMatchObject({ total: 8, official: 1, none: 7 });
  });

  it('a committee with one subject gives it; the title only adds what it names', () => {
    expect(themesOf(rows, 'initiative', '377368')).toEqual(['saude']);
    expect(rows.find((row) => row.external_id === '377368')).toMatchObject({
      official_signal: 'Comissão de Saúde',
      keyword: 'hospital',
    });
  });

  it('ambiguous: a tax bill about housing is filed under both', () => {
    expect(themesOf(rows, 'initiative', '315524')).toEqual(['habitacao', 'impostos']);
    const housing = rows.find((row) => row.external_id === '315524' && row.theme === 'habitacao');
    expect(housing).toMatchObject({ official_signal: null, keyword: 'habitação' });
  });

  it('in the housing and transport committee the title chooses', () => {
    expect(themesOf(rows, 'initiative', '315039')).toEqual(['habitacao']);
    expect(themesOf(rows, 'initiative', '356945')).toEqual(['transportes']);
  });

  it('an opinion-only committee does not count: only the title does', () => {
    expect(rows.filter((row) => row.external_id === '315629')).toEqual([
      {
        item_type: 'initiative',
        external_id: '315629',
        legislature: 17,
        theme: 'seguranca',
        official_signal: null,
        keyword: 'bombeiros',
      },
    ]);
  });

  it('nothing applies: one row under "outros", never dropped', () => {
    expect(rows.filter((row) => row.external_id === '377381')).toEqual([
      {
        item_type: 'initiative',
        external_id: '377381',
        legislature: 17,
        theme: OTHER_THEME,
        official_signal: null,
        keyword: null,
      },
    ]);
  });

  it('the State Budget goes to every committee, so it has every committee theme', () => {
    expect(themesOf(rows, 'initiative', '315671')).toHaveLength(15);
  });

  it('a petition follows the committees it was sent to', () => {
    expect(themesOf(rows, 'petition', '44365')).toEqual(['financas', 'habitacao']);
  });

  it('a question follows the member of Government it was addressed to', () => {
    expect(themesOf(rows, 'question', '187797')).toEqual(['ambiente']);
    expect(themesOf(rows, 'question', '231888')).toEqual([
      'agricultura',
      'transportes',
      'uniao-europeia',
    ]);
    // A plain "Requerimento" is not a question to the Government.
    expect(themesOf(rows, 'question', '231215')).toEqual([]);
  });

  it('a diploma keeps the themes of the initiatives it came from', () => {
    expect(themesOf(rows, 'diploma', '136071')).toEqual(['trabalho']);
    expect(themesOf(rows, 'diploma', '105164')).toEqual(['imigracao', 'justica']);
    expect(themesOf(rows, 'diploma', '105068')).toEqual([OTHER_THEME]);
  });

  it('a committee meeting takes the themes of its committee', () => {
    expect(themesOf(rows, 'agenda', '49042')).toEqual(['defesa']);
    expect(themesOf(rows, 'agenda', '49048')).toEqual([OTHER_THEME]);
  });

  it('every item has at least one row and no (item, theme) is repeated', () => {
    const keys = rows.map((row) => `${row.item_type}:${row.external_id}:${row.theme}`);
    expect(new Set(keys).size).toBe(keys.length);
    const totals = Object.values(coverage).reduce((sum, c) => sum + c.total, 0);
    expect(new Set(rows.map((row) => `${row.item_type}:${row.external_id}`)).size).toBe(totals);
  });

  it('leaves out a kind whose file is absent', () => {
    const partial = classifyThemeItems({ initiatives: initiativesSample, petitions: null });
    expect(Object.keys(partial.coverage)).toEqual(['initiative']);
  });
});

/** An in-memory stand-in for the `theme_items` table. */
function fakeDb(failUpserts = false) {
  const stored = new Map<string, ThemeItemRow & { classified_at: string }>();
  const client: ThemesDbClient = {
    from: (table: string) => {
      expect(table).toBe('theme_items');
      return {
        upsert: async (
          batch: (ThemeItemRow & { classified_at: string })[],
          options: { onConflict: string }
        ) => {
          expect(options.onConflict).toBe('item_type,external_id,theme');
          if (failUpserts) return { error: { message: 'boom' } };
          for (const row of batch) {
            stored.set(`${row.item_type}:${row.external_id}:${row.theme}`, row);
          }
          return { error: null };
        },
        delete: () => {
          const filters: { type?: string; before?: string } = {};
          const chain = {
            eq: (_column: string, value: string) => {
              filters.type = value;
              return chain;
            },
            lt: async (_column: string, value: string) => {
              filters.before = value;
              let count = 0;
              for (const [key, row] of stored) {
                if (row.item_type === filters.type && row.classified_at < value) {
                  stored.delete(key);
                  count++;
                }
              }
              return { error: null, count };
            },
          };
          return chain;
        },
      };
    },
  };
  return { client, stored };
}

describe('transformThemes', () => {
  it('is idempotent: a second run stores the same rows', async () => {
    const { client, stored } = fakeDb();
    const first = await transformThemes(SOURCES, client, new Date('2026-12-30T08:00:00Z'));
    const keys = [...stored.keys()].sort();
    const second = await transformThemes(SOURCES, client, new Date('2026-12-31T08:00:00Z'));

    expect(first.failedBatches).toBe(0);
    expect(first.upserted).toBe(keys.length);
    expect(first.deletedStale).toBe(0);
    expect(second.upserted).toBe(first.upserted);
    expect(second.deletedStale).toBe(0);
    expect([...stored.keys()].sort()).toEqual(keys);
  });

  it('removes what the rule no longer produces, only for the kinds it classified', async () => {
    const { client, stored } = fakeDb();
    const stale = {
      external_id: '315524',
      theme: 'defesa',
      official_signal: null,
      keyword: null,
      legislature: 17,
      classified_at: '2026-12-01T08:00:00.000Z',
    };
    stored.set('initiative:315524:defesa', { ...stale, item_type: 'initiative' });
    stored.set('petition:1:defesa', { ...stale, item_type: 'petition', external_id: '1' });

    const result = await transformThemes({ initiatives: initiativesSample }, client);

    expect(result.deletedStale).toBe(1);
    expect(stored.has('initiative:315524:defesa')).toBe(false);
    expect(stored.has('initiative:315524:impostos')).toBe(true);
    expect(stored.has('petition:1:defesa')).toBe(true);
  });

  it('keeps the old rows when a batch fails', async () => {
    const { client } = fakeDb(true);
    const result = await transformThemes({ initiatives: initiativesSample }, client);
    expect(result).toMatchObject({ upserted: 0, deletedStale: 0, failedBatches: 1 });
  });
});
