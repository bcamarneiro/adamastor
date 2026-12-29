import { describe, expect, it } from 'vitest';
import { expectNoScoreLanguage } from '@/test/scoreLanguage';
import { HELP_TEXTS } from './HelpTooltip';

describe('HELP_TEXTS', () => {
  it('explica cada indicador que o site mostra', () => {
    expect(Object.keys(HELP_TEXTS).sort()).toEqual(['attendance', 'partyVotes', 'proposals']);
    expect(HELP_TEXTS.attendance).toContain('reuniões plenárias');
    expect(HELP_TEXTS.proposals).toContain('autor ou coautor');
    expect(HELP_TEXTS.partyVotes).toContain('Não é o voto individual');
  });

  it('não fala de notas, pontos nem posições', () => {
    const texts = Object.values(HELP_TEXTS).join(' ');
    expectNoScoreLanguage(texts);
    expect(texts).not.toMatch(/posição/i);
  });

  it('should not keep the unaccented forms in any help text', () => {
    const texts = Object.values(HELP_TEXTS).join(' ');
    expect(texts).not.toMatch(/\b(atribuida|pontuacao|media|circulo|intervencoes|nao|reunioes)\b/i);
  });
});
