import { legislatureToRoman } from 'shared';
import { calendarDaysBetween } from '../diplomas/diplomas';

/** The initiatives dataset, where Parliament publishes these steps. */
export const INITIATIVES_OPEN_DATA_URL =
  'https://www.parlamento.pt/Cidadania/Paginas/DAIniciativas.aspx';

export type DecreeStepKind =
  | 'decree_published'
  | 'sent'
  | 'promulgated'
  | 'countersigned'
  | 'veto_received'
  | 'veto_read'
  | 'veto_published'
  | 'reexamined'
  | 'new_decree_voted'
  | 'confirmation_voted'
  | 'law_published';

export interface DecreeStep {
  kind: DecreeStepKind;
  code: string;
  /** The name of the phase, as Parliament publishes it. */
  phase: string;
  date: string;
  /** Result of the vote held in this phase, when the file records one. */
  vote_result: string | null;
  /** Constitutional Court ruling named in the event, when the file names one. */
  court_ruling: string | null;
  /** Page of the Diário da Assembleia da República, when the file gives one. */
  url: string | null;
}

export interface DecreeProcess {
  decree_key: string;
  decree_external_id: string | null;
  legislature: number;
  decree_number: string | null;
  title: string | null;
  version: number;
  previous_decree_key: string | null;
  next_decree_key: string | null;
  law_external_id: string | null;
  initiative_external_ids: string[];
  steps: DecreeStep[];
  is_vetoed: boolean;
  is_promulgated: boolean;
  is_awaiting_promulgation: boolean;
  is_confirmed_after_veto: boolean;
  first_step_at: string | null;
  last_step_at: string | null;
}

export interface DecreeProcessSummary {
  legislature: number;
  total_decrees: number;
  sent_count: number;
  promulgated_count: number;
  vetoed_count: number;
  awaiting_promulgation_count: number;
  confirmed_after_veto_count: number;
  /** Decrees whose number the file does not give. */
  unidentified_count: number;
  last_synced_at: string | null;
}

export type DecreeFilter = 'vetoed' | 'awaiting' | 'confirmed';

export const DECREE_FILTERS: { value: DecreeFilter | null; param: string; label: string }[] = [
  { value: null, param: '', label: 'Todos' },
  { value: 'vetoed', param: 'vetados', label: 'Vetados' },
  { value: 'awaiting', param: 'a-espera', label: 'À espera de promulgação' },
  { value: 'confirmed', param: 'confirmados', label: 'Confirmados depois de veto' },
];

/**
 * What each phase is, in whole words. Says only what the phase itself is: who
 * acts in it follows from the Constitution, not from a reading of the case.
 */
const STEP_DESCRIPTIONS: Record<DecreeStepKind, string> = {
  decree_published: 'O decreto foi publicado no Diário da Assembleia da República.',
  sent: 'A Assembleia da República enviou o decreto ao Presidente da República para promulgação.',
  promulgated: 'O Presidente da República promulgou o decreto.',
  countersigned: 'O Governo referendou a promulgação.',
  veto_received: 'A Assembleia da República recebeu o veto do Presidente da República.',
  veto_read: 'A mensagem do veto foi lida em plenário.',
  veto_published: 'O veto foi publicado no Diário da Assembleia da República.',
  reexamined: 'A Assembleia da República reapreciou o decreto.',
  new_decree_voted: 'A Assembleia da República votou um novo decreto.',
  confirmation_voted: 'A Assembleia da República votou a confirmação do decreto.',
  law_published: 'A lei foi publicada no Diário da República.',
};

export function stepDescription(step: Pick<DecreeStep, 'kind'>): string {
  return STEP_DESCRIPTIONS[step.kind] ?? '';
}

/** "Decreto da Assembleia da República n.º 17/XVII", or without number when the file has none. */
export function decreeLabel(
  process: Pick<DecreeProcess, 'decree_number' | 'legislature'>,
  short = false
): string {
  const name = short ? 'Decreto' : 'Decreto da Assembleia da República';
  if (!process.decree_number) return `${name} (número: sem dados)`;
  return `${name} n.º ${process.decree_number}/${legislatureToRoman(process.legislature)}`;
}

/** True when the key is the record id of a decree in the diplomas dataset. */
export function hasDiplomaRecord(key: string | null | undefined): key is string {
  return Boolean(key) && !String(key).startsWith('evento-');
}

export interface DecreeStepWithInterval extends DecreeStep {
  /** Calendar days since the step before it; null for the first step. */
  daysSincePrevious: number | null;
}

/** Steps in the stored order, each with the days elapsed since the one before. */
export function stepsWithIntervals(steps: DecreeStep[]): DecreeStepWithInterval[] {
  return steps.map((step, index) => ({
    ...step,
    daysSincePrevious:
      index === 0 ? null : calendarDaysBetween(steps[index - 1]?.date ?? null, step.date),
  }));
}

/**
 * Phases the file does not record for this decree although a later one is
 * there (for example a law published with no promulgation event). They are
 * shown as "sem dados", never filled in.
 */
export function missingStepNames(process: Pick<DecreeProcess, 'steps'>): string[] {
  const kinds = new Set(process.steps.map((step) => step.kind));
  const missing: string[] = [];
  const afterSending =
    kinds.has('promulgated') ||
    kinds.has('countersigned') ||
    kinds.has('veto_received') ||
    kinds.has('law_published');
  if (!kinds.has('sent') && afterSending) missing.push('Envio para promulgação');
  if (!kinds.has('promulgated') && (kinds.has('countersigned') || kinds.has('law_published'))) {
    missing.push('Promulgação');
  }
  if (!kinds.has('countersigned') && kinds.has('law_published')) missing.push('Referenda');
  return missing;
}

/** Where the decree stands, in the words of the file's own phases. */
export function decreeStateLabel(
  process: Pick<
    DecreeProcess,
    | 'steps'
    | 'is_vetoed'
    | 'is_promulgated'
    | 'is_awaiting_promulgation'
    | 'is_confirmed_after_veto'
    | 'next_decree_key'
  >
): string {
  const kinds = new Set(process.steps.map((step) => step.kind));
  if (process.is_vetoed) {
    if (process.is_confirmed_after_veto) return 'Vetado; confirmado pela Assembleia da República';
    if (process.next_decree_key) return 'Vetado; seguiu-se um novo decreto';
    if (kinds.has('reexamined')) return 'Vetado; reapreciado pela Assembleia da República';
    return 'Vetado; sem reapreciação registada';
  }
  if (kinds.has('law_published')) return 'Publicado como lei';
  if (process.is_promulgated) return 'Promulgado';
  if (process.is_awaiting_promulgation) return 'Enviado para promulgação; sem resposta registada';
  return 'Sem envio para promulgação registado';
}
