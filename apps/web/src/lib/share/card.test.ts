import { describe, expect, it } from 'vitest';
import { buildCard, type CardElement, formatLisbonDay, sourceLine } from './card';
import { OG_IMAGE_HEIGHT, OG_IMAGE_WIDTH } from './html';
import { deputyPreview, diplomaPreview, staticPagePreview, votePreview } from './previews';

/** Every piece of text in a card, in the order it is drawn. */
function texts(element: CardElement | string | null | undefined): string[] {
  if (element === null || element === undefined) return [];
  if (typeof element === 'string') return [element];
  const children = element.props.children;
  if (Array.isArray(children)) return children.flatMap((child) => texts(child));
  return texts(children as CardElement | string | undefined);
}

/** Every style value in a card. */
function styles(element: CardElement | string | null | undefined): string[] {
  if (!element || typeof element === 'string') return [];
  const own = Object.values(element.props.style ?? {}).map(String);
  const children = element.props.children;
  const nested = Array.isArray(children)
    ? children.flatMap((child) => styles(child))
    : styles(children as CardElement | string | undefined);
  return [...own, ...nested];
}

const VOTE = votePreview({
  external_id: 'V-420',
  voted_at: '2026-03-15',
  result: 'rejected',
  is_unanimous: false,
  parties_favor: ['PS', 'L'],
  parties_against: ['PSD', 'CH'],
  parties_abstain: [],
  initiatives: { number: '123/XVII', type: 'Projeto de Lei', title: 'Regime de exemplo' },
});

describe('sourceLine', () => {
  it('names the source and the day of the data, in Lisbon', () => {
    expect(sourceLine('2026-12-29T06:10:00+00:00')).toBe(
      'Fonte: Assembleia da República · Dados de 29/12/2026'
    );
    // 23:30 UTC in July is already the next day in Lisbon.
    expect(formatLisbonDay('2026-07-01T23:30:00Z')).toBe('02/07/2026');
  });

  it('says "sem dados" when the day is not known', () => {
    expect(sourceLine(null)).toBe('Fonte: Assembleia da República · Dados de data: sem dados');
    expect(sourceLine('not a date')).toBe(
      'Fonte: Assembleia da República · Dados de data: sem dados'
    );
  });
});

describe('buildCard', () => {
  it('is 1200 by 630', () => {
    const card = buildCard(VOTE, null);

    expect(card.props.style?.width).toBe(OG_IMAGE_WIDTH);
    expect(card.props.style?.height).toBe(OG_IMAGE_HEIGHT);
    expect([OG_IMAGE_WIDTH, OG_IMAGE_HEIGHT]).toEqual([1200, 630]);
  });

  it('shows the site, the title, the result, the groups of each side and the source of a vote', () => {
    const written = texts(buildCard(VOTE, '2026-12-29T06:10:00+00:00'));

    expect(written).toEqual([
      "Debaixo d'olho",
      'Votação · Projeto de Lei 123/XVII',
      'Regime de exemplo',
      'Resultado',
      'Rejeitado',
      'Data',
      '15/03/2026',
      'A favor',
      'PS, L',
      'Contra',
      'PSD, CH',
      'Abstenção',
      '—',
      'Fonte: Assembleia da República · Dados de 29/12/2026',
      'debaixo-dolho.vercel.app',
    ]);
  });

  it('shows the name, the group and the district of a deputy', () => {
    const written = texts(
      buildCard(
        deputyPreview({
          id: '11111111-2222-4333-8444-555555555555',
          name: 'Maria Exemplo da Silva',
          short_name: 'Maria Exemplo',
          party_acronym: 'PS',
          district_name: null,
        }),
        null
      )
    );

    expect(written).toContain('Maria Exemplo');
    expect(written.join('|')).toContain('Partido|PS');
    expect(written.join('|')).toContain('Círculo eleitoral|sem dados');
    expect(written).toContain('Fonte: Assembleia da República · Dados de data: sem dados');
  });

  it('shows the state and the dates of a diploma', () => {
    const written = texts(
      buildCard(
        diplomaPreview({
          external_id: 'D-900',
          type: 'Lei',
          number: '12',
          civil_year: 2026,
          title: 'Aprova o regime de exemplo',
          is_published_dr: true,
          published_at: '2026-04-02',
          dr_number: '65',
          dr_type: 'DR I série',
          dar_published_at: '2026-03-20',
        }),
        null
      )
    ).join('|');

    expect(written).toContain('Do voto à lei · Lei n.º 12/2026');
    expect(written).toContain('Estado|Publicado em DR I série n.º 65 a 02/04/2026');
    expect(written).toContain('Publicação em DAR|20/03/2026');
  });

  it('shows the sentence of a list page', () => {
    const written = texts(buildCard(staticPagePreview('/votacoes'), null));

    expect(written).toContain('Votações');
    expect(written).toContain(
      'Como votou cada partido nas propostas do Parlamento, com ligação à fonte oficial.'
    );
  });

  it('uses the same colours whatever the result and whoever voted: no red, no green, no party colour', () => {
    const approved = votePreview({
      external_id: 'V-1',
      voted_at: '2026-03-15',
      result: 'approved',
      is_unanimous: true,
      parties_favor: ['CH', 'PSD'],
      parties_against: [],
      parties_abstain: [],
      initiatives: null,
    });

    expect(styles(buildCard(approved, null)).filter((value) => value.startsWith('#'))).toEqual(
      styles(buildCard(VOTE, null)).filter((value) => value.startsWith('#'))
    );
  });

  it('has no image element: no photo of anyone', () => {
    const types = (element: CardElement | string): string[] =>
      typeof element === 'string'
        ? []
        : [
            element.type,
            ...(Array.isArray(element.props.children)
              ? element.props.children.flatMap((child) => types(child as CardElement | string))
              : []),
          ];

    expect(new Set(types(buildCard(VOTE, null)))).toEqual(new Set(['div']));
  });

  it('shortens a very long title instead of overflowing', () => {
    const long = votePreview({
      ...{
        external_id: 'V-2',
        voted_at: null,
        result: null,
        is_unanimous: null,
        parties_favor: null,
        parties_against: null,
        parties_abstain: null,
      },
      initiatives: { number: null, type: null, title: 'palavra '.repeat(80) },
    });

    const title = texts(buildCard(long, null))[2];
    expect(title.length).toBeLessThanOrEqual(150);
    expect(title.endsWith('…')).toBe(true);
  });
});
