import { describe, expect, it } from 'vitest';
import { HELP_TEXTS } from './HelpTooltip';

describe('HELP_TEXTS', () => {
  it('should explain the work score with Portuguese accents', () => {
    expect(HELP_TEXTS.workScore).toBe(
      'Pontuação calculada com base em propostas (50%), intervenções (35%) e perguntas (15%). Quanto maior, melhor o desempenho.'
    );
  });
});
