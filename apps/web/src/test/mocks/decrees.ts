import type {
  DecreeProcess,
  DecreeProcessSummary,
  DecreeStep,
  DecreeStepKind,
} from '@/services/decrees/decrees';

const PHASE: Record<DecreeStepKind, [code: string, phase: string]> = {
  decree_published: ['350', 'Decreto (Publicação)'],
  sent: ['370', 'Envio para promulgação'],
  promulgated: ['380', 'Promulgação'],
  countersigned: ['390', 'Referenda'],
  veto_received: ['409', 'Veto (Receção)'],
  veto_read: ['410', 'Veto (Leitura)'],
  veto_published: ['415', 'Veto (Publicação)'],
  reexamined: ['441', 'Reapreciação do decreto'],
  new_decree_voted: ['511', 'Votação novo decreto'],
  confirmation_voted: ['512', 'Confirmação do decreto'],
  law_published: ['580', 'Lei (Publicação DR)'],
};

export function step(
  kind: DecreeStepKind,
  date: string,
  extra: Partial<DecreeStep> = {}
): DecreeStep {
  const [code, phase] = PHASE[kind];
  return { kind, code, phase, date, vote_result: null, court_ruling: null, url: null, ...extra };
}

export function createDecree(overrides: Partial<DecreeProcess> = {}): DecreeProcess {
  const steps = overrides.steps ?? [];
  return {
    decree_key: '900001',
    decree_external_id: '900001',
    legislature: 17,
    decree_number: '13',
    title: 'Altera o regime de exemplo',
    version: 1,
    previous_decree_key: null,
    next_decree_key: null,
    law_external_id: null,
    initiative_external_ids: ['315506'],
    is_vetoed: false,
    is_promulgated: false,
    is_awaiting_promulgation: false,
    is_confirmed_after_veto: false,
    first_step_at: steps[0]?.date ?? null,
    last_step_at: steps[steps.length - 1]?.date ?? null,
    ...overrides,
    steps,
  };
}

/** Sent, promulgated, countersigned and published. */
export const PROMULGATED_DECREE = createDecree({
  is_promulgated: true,
  law_external_id: '900002',
  steps: [
    step('decree_published', '2025-10-13', {
      url: 'https://debates.parlamento.pt/catalogo/r3/dar/s2a/17/01/020/2025-10-13',
    }),
    step('sent', '2025-10-15'),
    step('promulgated', '2025-10-17'),
    step('countersigned', '2025-10-22'),
    step('law_published', '2025-10-27'),
  ],
});

/** Vetoed with a Constitutional Court ruling named; a new decree followed. */
export const VETOED_DECREE = createDecree({
  decree_key: '900017',
  decree_external_id: '900017',
  decree_number: '17',
  title: 'Altera a lei de exemplo',
  initiative_external_ids: ['315160'],
  next_decree_key: '900048',
  is_vetoed: true,
  steps: [
    step('decree_published', '2025-10-30'),
    step('sent', '2025-11-06'),
    step('veto_received', '2025-12-17', {
      court_ruling: 'Acórdão do Tribunal Constitucional n.º 1133/2025',
    }),
    step('veto_read', '2025-12-17'),
    step('veto_published', '2025-12-19'),
    step('reexamined', '2026-04-01'),
    step('new_decree_voted', '2026-04-01', { vote_result: 'Aprovado' }),
  ],
});

/** The decree approved after that veto. */
export const SECOND_VERSION_DECREE = createDecree({
  decree_key: '900048',
  decree_external_id: '900048',
  decree_number: '48',
  title: 'Altera a lei de exemplo',
  version: 2,
  initiative_external_ids: ['315160'],
  previous_decree_key: '900017',
  law_external_id: '900050',
  is_promulgated: true,
  steps: [
    step('decree_published', '2026-04-10'),
    step('sent', '2026-04-16'),
    step('promulgated', '2026-05-03'),
    step('countersigned', '2026-05-06'),
    step('law_published', '2026-05-18'),
  ],
});

/** Vetoed, no ruling named, confirmation vote rejected. */
export const CONFIRMATION_REJECTED_DECREE = createDecree({
  decree_key: '900049',
  decree_external_id: '900049',
  decree_number: '49',
  title: 'Altera o código de exemplo',
  version: 2,
  initiative_external_ids: ['315160'],
  is_vetoed: true,
  steps: [
    step('decree_published', '2026-04-10'),
    step('sent', '2026-04-16'),
    step('veto_received', '2026-05-13'),
    step('veto_read', '2026-05-14'),
    step('veto_published', '2026-05-15'),
    step('reexamined', '2026-07-03'),
    step('confirmation_voted', '2026-07-03', { vote_result: 'Rejeitado' }),
  ],
});

/** Sent, with nothing recorded after. */
export const AWAITING_DECREE = createDecree({
  decree_key: '900122',
  decree_external_id: '900122',
  decree_number: '122',
  title: 'Aprova o regime de exemplo',
  initiative_external_ids: ['315518'],
  is_awaiting_promulgation: true,
  steps: [step('decree_published', '2026-12-04'), step('sent', '2026-12-11')],
});

/** The file gives neither the record nor the number of this decree. */
export const UNIDENTIFIED_DECREE = createDecree({
  decree_key: 'evento-1755369',
  decree_external_id: null,
  decree_number: null,
  title: null,
  initiative_external_ids: ['357056'],
  is_awaiting_promulgation: true,
  steps: [step('decree_published', '2026-12-18'), step('sent', '2026-12-18')],
});

/** Published as law with no promulgation or countersignature event in the file. */
export const LAW_WITHOUT_PROMULGATION_DECREE = createDecree({
  decree_key: '900119',
  decree_external_id: '900119',
  decree_number: '119',
  title: 'Segunda alteração de exemplo',
  initiative_external_ids: ['356278'],
  law_external_id: '900120',
  steps: [
    step('decree_published', '2026-11-05'),
    step('sent', '2026-11-12'),
    step('law_published', '2026-11-23'),
  ],
});

/** Totals computed from the official file of 2026-12-30. */
export const DECREE_SUMMARY: DecreeProcessSummary = {
  legislature: 17,
  total_decrees: 126,
  sent_count: 124,
  promulgated_count: 116,
  vetoed_count: 5,
  awaiting_promulgation_count: 3,
  confirmed_after_veto_count: 0,
  unidentified_count: 1,
  last_synced_at: '2026-12-30T07:00:00.000Z',
};
