import { describe, expect, test } from 'bun:test';
import {
  COMMITTEE_RULES,
  classifyThemes,
  findCommitteeRule,
  findMinistryRule,
  foldThemeText,
  getTheme,
  MINISTRY_RULES,
  matchThemeKeywords,
  OTHER_THEME,
  THEMES,
  themeName,
} from './themes';

/** Committees of the XVII Legislature, as published in the initiatives file. */
const BUDGET = { id: '8451', name: 'Comissão de Orçamento, Finanças e Administração Pública' };
const HOUSING = { id: '8460', name: 'Comissão de Infraestruturas, Mobilidade e Habitação' };
const RIGHTS = {
  id: '8447',
  name: 'Comissão de Assuntos Constitucionais, Direitos, Liberdades e Garantias',
};
const HEALTH = { id: '8455', name: 'Comissão de Saúde' };

const ids = (matches: { theme: string }[]) => matches.map((match) => match.theme);

describe('the published tables', () => {
  test('themes are listed alphabetically by name, with unique ids', () => {
    const names = THEMES.map((theme) => theme.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'pt')));
    expect(new Set(THEMES.map((theme) => theme.id)).size).toBe(THEMES.length);
    expect(THEMES.some((theme) => theme.id === OTHER_THEME)).toBe(false);
  });

  test('every rule points at a theme that exists', () => {
    for (const rule of [...COMMITTEE_RULES, ...MINISTRY_RULES]) {
      for (const theme of rule.themes) expect(getTheme(theme)).toBeDefined();
      if (rule.otherwise) expect(rule.themes).toContain(rule.otherwise);
      else expect(rule.themes).toHaveLength(1);
    }
  });

  test('no keyword is listed under two themes', () => {
    const seen = new Map<string, string>();
    for (const theme of THEMES) {
      for (const keyword of theme.keywords) {
        const folded = foldThemeText(keyword);
        expect([folded, seen.get(folded)]).toEqual([folded, undefined]);
        seen.set(folded, theme.id);
      }
    }
  });

  test('names the catch-all', () => {
    expect(themeName(OTHER_THEME)).toBe('Outros / sem tema atribuído');
    expect(themeName('saude')).toBe('Saúde');
  });
});

describe('keywords', () => {
  test('match whole words, without accents or case', () => {
    expect(matchThemeKeywords('REFORÇO DA HABITACAO PÚBLICA').get('habitacao')).toBe('habitação');
    expect(matchThemeKeywords('Pela reabilitação urbana').has('habitacao')).toBe(false);
  });

  test('"grupo de trabalho" is not about work', () => {
    expect(
      matchThemeKeywords('Cria um grupo de trabalho para a revisão do regimento').has('trabalho')
    ).toBe(false);
  });

  test('a place name is not a subject', () => {
    const title =
      'Isenção de cobrança de portagens na A8 e na A17 nos concelhos de Leiria e Marinha Grande';
    expect(matchThemeKeywords(title).has('defesa')).toBe(false);
    expect(matchThemeKeywords(title).get('transportes')).toBe('portagens');
  });

  test('setting up a committee is not the Constitution', () => {
    expect(
      ids(
        classifyThemes({
          title:
            'Constituição de uma Comissão Parlamentar de Inquérito aos incêndios rurais de 2025',
        })
      )
    ).toEqual(['agricultura', 'seguranca']);
  });
});

describe('official bodies', () => {
  test('a committee is found by id, or by name when the id changes', () => {
    expect(findCommitteeRule({ id: '8455' })?.themes).toEqual(['saude']);
    expect(findCommitteeRule({ id: '1', name: 'Comissão de Saúde' })?.themes).toEqual(['saude']);
    expect(findCommitteeRule({ id: '1', name: 'Comissão Eventual' })).toBeUndefined();
  });

  test('a minister and a secretary of state share the portfolio rule', () => {
    expect(findMinistryRule('Ministra da Saúde')?.themes).toEqual(['saude']);
    expect(findMinistryRule('Secretário de Estado dos Assuntos Fiscais')?.themes).toEqual([
      'impostos',
    ]);
    expect(findMinistryRule('Ministro de Estado e das Finanças')?.otherwise).toBe('financas');
    expect(findMinistryRule('Ministro da Presidência')).toBeUndefined();
    expect(findMinistryRule(null)).toBeUndefined();
  });
});

describe('classifyThemes', () => {
  test('a one-subject committee decides alone', () => {
    expect(
      classifyThemes({ title: 'Recomenda ao Governo o reforço de meios', committees: [HEALTH] })
    ).toEqual([{ theme: 'saude', official: HEALTH.name, keyword: null }]);
  });

  test('in a committee with several subjects the title chooses', () => {
    expect(
      classifyThemes({
        title: 'Limitação ao aumento de rendas em novos contratos de arrendamento habitacional',
        committees: [HOUSING],
      })
    ).toEqual([{ theme: 'habitacao', official: HOUSING.name, keyword: 'habitacional' }]);
    expect(
      ids(
        classifyThemes({
          title: 'Pela reativação e modernização da linha ferroviária do Corgo',
          committees: [HOUSING],
        })
      )
    ).toEqual(['transportes']);
  });

  test('and when the title says nothing, the stated fallback applies', () => {
    expect(
      classifyThemes({ title: 'Orçamento do Estado para 2026', committees: [BUDGET] })
    ).toEqual([{ theme: 'financas', official: BUDGET.name, keyword: 'Orçamento do Estado' }]);
    expect(
      classifyThemes({ title: 'Aprova as Grandes Opções para 2025-2029', committees: [BUDGET] })
    ).toEqual([{ theme: 'financas', official: BUDGET.name, keyword: null }]);
    expect(
      ids(classifyThemes({ title: 'Altera o regime jurídico aplicável', committees: [RIGHTS] }))
    ).toEqual(['direitos']);
  });

  test('ambiguous: a tax measure about housing gets both themes', () => {
    const matches = classifyThemes({
      title: 'Estabelece a redução do IVA na construção de habitação',
      committees: [BUDGET],
    });
    expect(matches).toEqual([
      { theme: 'habitacao', official: null, keyword: 'habitação' },
      { theme: 'impostos', official: BUDGET.name, keyword: 'IVA' },
    ]);
  });

  test('only keywords when there is no committee', () => {
    expect(
      classifyThemes({ title: 'Recomenda ao Governo a ampliação da pista do Aeroporto da Horta' })
    ).toEqual([{ theme: 'transportes', official: null, keyword: 'aeroporto' }]);
  });

  test('nothing applies: the caller files it under "outros"', () => {
    expect(
      classifyThemes({ title: 'Deslocação do Presidente da República a Madrid e Salamanca' })
    ).toEqual([]);
    expect(classifyThemes({ title: null })).toEqual([]);
  });

  test('a question follows who it was addressed to', () => {
    expect(
      ids(
        classifyThemes({
          title: 'Encerramento da urgência de obstetrícia',
          entities: ['Ministra da Saúde'],
        })
      )
    ).toEqual(['saude']);
    expect(
      ids(
        classifyThemes({
          title: 'Atrasos no reembolso do IRS',
          entities: ['Ministro de Estado e das Finanças'],
        })
      )
    ).toEqual(['impostos']);
  });

  test('a diploma keeps the themes of its initiatives', () => {
    const inherited = classifyThemes({ title: 'Regime do arrendamento', committees: [HOUSING] });
    expect(ids(classifyThemes({ title: 'Lei n.º 1/2026', inherited }))).toEqual(['habitacao']);
  });

  test('a committee meeting takes every theme of its committee', () => {
    expect(
      ids(
        classifyThemes({
          title: 'Reunião da Comissão',
          committees: [HOUSING],
          allOfficialThemes: true,
        })
      )
    ).toEqual(['habitacao', 'transportes']);
  });
});
