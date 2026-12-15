import { describe, expect, it } from 'vitest';
import { HELP_TEXTS } from './HelpTooltip';

describe('HELP_TEXTS', () => {
  it('should explain the work score with Portuguese accents', () => {
    expect(HELP_TEXTS.workScore).toBe(
      'Pontuação calculada com base em propostas (50%), intervenções (35%) e perguntas (15%). Quanto maior, melhor o desempenho.'
    );
  });

  it('should write the grade and district help with Portuguese accents', () => {
    expect(HELP_TEXTS.grade).toContain('Nota atribuída');
    expect(HELP_TEXTS.grade).toContain('A média nacional é 100.');
    expect(HELP_TEXTS.districtRanking).toContain('média de pontuação');
    expect(HELP_TEXTS.districtRanking).toContain('círculo eleitoral');
  });

  it('should not keep the unaccented forms in any help text', () => {
    const texts = Object.values(HELP_TEXTS).join(' ');
    expect(texts).not.toMatch(/\b(atribuida|pontuacao|media|circulo|intervencoes|nao)\b/i);
  });
});
