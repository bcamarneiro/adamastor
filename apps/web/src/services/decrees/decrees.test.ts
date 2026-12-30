import { describe, expect, it } from 'vitest';
import {
  AWAITING_DECREE,
  CONFIRMATION_REJECTED_DECREE,
  createDecree,
  LAW_WITHOUT_PROMULGATION_DECREE,
  PROMULGATED_DECREE,
  SECOND_VERSION_DECREE,
  step,
  UNIDENTIFIED_DECREE,
  VETOED_DECREE,
} from '@/test/mocks/decrees';
import {
  DECREE_FILTERS,
  decreeLabel,
  decreeStateLabel,
  hasDiplomaRecord,
  missingStepNames,
  stepDescription,
  stepsWithIntervals,
} from './decrees';

describe('decreeLabel', () => {
  it('writes the official number with the legislature', () => {
    expect(decreeLabel(VETOED_DECREE)).toBe('Decreto da Assembleia da República n.º 17/XVII');
    expect(decreeLabel(VETOED_DECREE, true)).toBe('Decreto n.º 17/XVII');
  });

  it('says «sem dados» when the file gives no number', () => {
    expect(decreeLabel(UNIDENTIFIED_DECREE)).toBe(
      'Decreto da Assembleia da República (número: sem dados)'
    );
  });
});

describe('hasDiplomaRecord', () => {
  it('is false for a decree the file does not identify', () => {
    expect(hasDiplomaRecord('900017')).toBe(true);
    expect(hasDiplomaRecord('evento-1755369')).toBe(false);
    expect(hasDiplomaRecord(null)).toBe(false);
  });
});

describe('stepsWithIntervals', () => {
  it('counts calendar days from the step before, as a plain number', () => {
    expect(stepsWithIntervals(PROMULGATED_DECREE.steps).map((s) => s.daysSincePrevious)).toEqual([
      null,
      2,
      2,
      5,
      5,
    ]);
  });

  it('gives 0 for the same day and no number for an unreadable date', () => {
    const steps = [step('veto_received', '2025-12-17'), step('veto_read', '2025-12-17')];
    expect(stepsWithIntervals(steps)[1]?.daysSincePrevious).toBe(0);
    const broken = [step('sent', 'sem data'), step('promulgated', '2025-12-17')];
    expect(stepsWithIntervals(broken)[1]?.daysSincePrevious).toBeNull();
  });
});

describe('missingStepNames', () => {
  it('names nothing when every expected phase is in the file', () => {
    expect(missingStepNames(PROMULGATED_DECREE)).toEqual([]);
    expect(missingStepNames(AWAITING_DECREE)).toEqual([]);
    expect(missingStepNames(VETOED_DECREE)).toEqual([]);
  });

  it('names the phases a published law has no event for', () => {
    expect(missingStepNames(LAW_WITHOUT_PROMULGATION_DECREE)).toEqual(['Promulgação', 'Referenda']);
  });

  it('names the sending when a promulgation is recorded without it', () => {
    const decree = createDecree({
      steps: [step('decree_published', '2026-02-01'), step('promulgated', '2026-02-10')],
    });
    expect(missingStepNames(decree)).toEqual(['Envio para promulgação']);
  });
});

describe('decreeStateLabel', () => {
  it('describes each situation without a judgement', () => {
    expect(decreeStateLabel(PROMULGATED_DECREE)).toBe('Publicado como lei');
    expect(decreeStateLabel(SECOND_VERSION_DECREE)).toBe('Publicado como lei');
    expect(decreeStateLabel(VETOED_DECREE)).toBe('Vetado; seguiu-se um novo decreto');
    expect(decreeStateLabel(CONFIRMATION_REJECTED_DECREE)).toBe(
      'Vetado; reapreciado pela Assembleia da República'
    );
    expect(decreeStateLabel(AWAITING_DECREE)).toBe(
      'Enviado para promulgação; sem resposta registada'
    );
    expect(
      decreeStateLabel(
        createDecree({
          is_promulgated: true,
          steps: [step('sent', '2026-01-02'), step('promulgated', '2026-01-09')],
        })
      )
    ).toBe('Promulgado');
    expect(
      decreeStateLabel(createDecree({ steps: [step('decree_published', '2026-01-02')] }))
    ).toBe('Sem envio para promulgação registado');
  });

  it('separates a veto not yet re-examined from a confirmed decree', () => {
    const vetoed = createDecree({
      is_vetoed: true,
      steps: [step('sent', '2026-05-21'), step('veto_received', '2026-06-11')],
    });
    expect(decreeStateLabel(vetoed)).toBe('Vetado; sem reapreciação registada');
    expect(
      decreeStateLabel({
        ...CONFIRMATION_REJECTED_DECREE,
        is_confirmed_after_veto: true,
      })
    ).toBe('Vetado; confirmado pela Assembleia da República');
  });
});

describe('wording', () => {
  it('has a plain sentence for every kind of step', () => {
    for (const s of [...VETOED_DECREE.steps, ...PROMULGATED_DECREE.steps]) {
      expect(stepDescription(s).length).toBeGreaterThan(10);
    }
    expect(stepDescription(step('confirmation_voted', '2026-07-03'))).toBe(
      'A Assembleia da República votou a confirmação do decreto.'
    );
  });

  it('offers the three filters the page promises, and «Todos»', () => {
    expect(DECREE_FILTERS.map((f) => f.label)).toEqual([
      'Todos',
      'Vetados',
      'À espera de promulgação',
      'Confirmados depois de veto',
    ]);
  });
});
