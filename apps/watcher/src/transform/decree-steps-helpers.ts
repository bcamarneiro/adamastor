/**
 * Pure helpers that derive what happened to each Decreto da Assembleia da
 * República after Parliament approved it (sent for promulgation, promulgated,
 * vetoed, re-examined, confirmed, countersigned, published as law) from the
 * `IniEventos` of the initiatives dataset (`IniciativasXVII_json.txt`).
 *
 * How a decree is identified in the file:
 * - "Decreto (Publicação)" (350) and "Decreto (2ª versão) (Publicação)" (519)
 *   carry `TextosAprovados`, which is the `Id` of the decree's record in the
 *   diplomas dataset. That record holds the decree number and title.
 * - Later events name the decree in the free-text `ObsFase`
 *   ("Decreto n.º 17/XVII") only when the initiative produced several decrees.
 *   When there is no such label, an event is given to a decree only when
 *   exactly one decree of that initiative can take it; otherwise it is left
 *   unassigned and reported, never guessed.
 * - Initiatives discussed jointly repeat the same decree and the same events;
 *   they are merged on the decree's key.
 */

import { formatOfficialNumber, normalizeList, type ParliamentDiploma } from './diplomas-helpers.js';
import { parseInitiativeLegislature } from './initiatives-helpers.js';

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

/** `CodigoFase` values of the post-approval phases, including their "(2ª versão)" twins. */
export const DECREE_STEP_BY_CODE: Record<string, DecreeStepKind> = {
  '350': 'decree_published',
  '519': 'decree_published',
  '370': 'sent',
  '520': 'sent',
  '380': 'promulgated',
  '526': 'promulgated',
  '390': 'countersigned',
  '527': 'countersigned',
  '409': 'veto_received',
  '410': 'veto_read',
  '415': 'veto_published',
  '441': 'reexamined',
  '511': 'new_decree_voted',
  '512': 'confirmation_voted',
  '580': 'law_published',
};

/** Order of steps that share a date. */
const KIND_RANK: Record<DecreeStepKind, number> = {
  decree_published: 1,
  sent: 2,
  veto_received: 3,
  veto_read: 4,
  veto_published: 5,
  reexamined: 6,
  new_decree_voted: 7,
  confirmation_voted: 8,
  promulgated: 9,
  countersigned: 10,
  law_published: 11,
};

const VETO_KINDS: ReadonlySet<DecreeStepKind> = new Set([
  'veto_received',
  'veto_read',
  'veto_published',
]);

/** Steps that end the wait that starts with "Envio para promulgação". */
const AFTER_SENT_KINDS: ReadonlySet<DecreeStepKind> = new Set([
  'promulgated',
  'countersigned',
  'veto_received',
  'veto_read',
  'veto_published',
  'law_published',
]);

export interface DecreeEventVote {
  resultado?: string | null;
}

export interface DecreeEventPublication {
  URLDiario?: string | null;
}

export interface DecreeSourceEvent {
  OevId?: string | number | null;
  Fase?: string | null;
  CodigoFase?: string | null;
  DataFase?: string | null;
  ObsFase?: string | null;
  TextosAprovados?: string | number | null;
  Votacao?: DecreeEventVote | DecreeEventVote[] | null;
  PublicacaoFase?: DecreeEventPublication | DecreeEventPublication[] | null;
}

export interface DecreeSourceInitiative {
  IniId: number | string;
  IniLeg?: string;
  IniEventos?: DecreeSourceEvent[] | DecreeSourceEvent | null;
}

export interface DecreeStep {
  kind: DecreeStepKind;
  /** `CodigoFase` as published. */
  code: string;
  /** `Fase` as published, e.g. "Envio para promulgação (2ª versão)". */
  phase: string;
  date: string;
  /** Result of the vote attached to the event, as published ("Aprovado", "Rejeitado"). */
  vote_result: string | null;
  /** Constitutional Court ruling named in the event, as published. Never inferred. */
  court_ruling: string | null;
  /** Page of the Diário da Assembleia da República that records the step. */
  url: string | null;
}

export interface DbDecreeProcess {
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
  related_diploma_external_ids: string[];
  steps: DecreeStep[];
  is_vetoed: boolean;
  is_promulgated: boolean;
  is_awaiting_promulgation: boolean;
  is_confirmed_after_veto: boolean;
  first_step_at: string | null;
  last_step_at: string | null;
}

export interface UnassignedDecreeEvent {
  initiative_external_id: string;
  code: string;
  phase: string;
  date: string | null;
  reason: string;
}

export interface DecreeDerivation {
  decrees: DbDecreeProcess[];
  unassigned: UnassignedDecreeEvent[];
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}/;
const DECREE_NUMBER_RE =
  /Decretos?(?: da Assembleia da República)?(?: n\.º)?\s*(\d+(?:-[A-Z]+)?)\s*\/\s*[IVXLC]+/gi;
const COURT_RULING_RE = /Acórdão do Tribunal Constitucional n\.º\s*\d+(?:[/-]\d+)?/i;

function clean(value: string | number | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const trimmed = String(value).replace(/\s+/g, ' ').trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeForMatch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Decree numbers named in an event note, e.g. "Decreto n.º 17/XVII" -> ["17"]. */
export function decreeNumbersInNote(note: string | null | undefined): string[] {
  const text = clean(note);
  if (!text) return [];
  const found = new Set<string>();
  for (const match of text.matchAll(DECREE_NUMBER_RE)) {
    if (match[1]) found.add(match[1]);
  }
  return [...found];
}

/** The Constitutional Court ruling named in an event note, exactly as written. */
export function courtRulingInNote(note: string | null | undefined): string | null {
  const text = clean(note);
  if (!text) return null;
  return COURT_RULING_RE.exec(text)?.[0] ?? null;
}

function voteResult(event: DecreeSourceEvent): string | null {
  const results = new Set(
    normalizeList(event.Votacao)
      .map((vote) => clean(vote.resultado))
      .filter((result): result is string => result !== null)
  );
  // Several votes with different results cannot be reduced to one outcome.
  return results.size === 1 ? ([...results][0] ?? null) : null;
}

function publicationUrl(event: DecreeSourceEvent): string | null {
  for (const pub of normalizeList(event.PublicacaoFase)) {
    const url = clean(pub.URLDiario);
    if (url?.startsWith('https://')) return url;
  }
  return null;
}

interface Draft {
  key: string;
  externalId: string | null;
  number: string | null;
  title: string | null;
  version: number;
  publishedAt: string;
  previousKey: string | null;
  nextKey: string | null;
  lawExternalId: string | null;
  steps: DecreeStep[];
}

function has(draft: Draft, kind: DecreeStepKind): boolean {
  return draft.steps.some((step) => step.kind === kind);
}

function hasVeto(draft: Draft): boolean {
  return draft.steps.some((step) => VETO_KINDS.has(step.kind));
}

function vetoedAfterLastSend(draft: Draft): boolean {
  let lastSent = -1;
  draft.steps.forEach((step, index) => {
    if (step.kind === 'sent') lastSent = index;
  });
  return draft.steps.some((step, index) => index > lastSent && VETO_KINDS.has(step.kind));
}

/** Whether a decree could receive a step of this kind, given the steps it already has. */
function canTake(draft: Draft, kind: DecreeStepKind): boolean {
  switch (kind) {
    case 'sent':
      return !has(draft, 'sent');
    case 'promulgated':
    case 'countersigned':
    case 'law_published':
      return has(draft, 'sent') && !vetoedAfterLastSend(draft) && !has(draft, kind);
    case 'veto_received':
    case 'veto_read':
    case 'veto_published':
      return has(draft, 'sent') && !has(draft, 'promulgated') && !has(draft, kind);
    case 'reexamined':
    case 'new_decree_voted':
    case 'confirmation_voted':
      return hasVeto(draft) && !has(draft, kind);
    default:
      return false;
  }
}

interface SortedEvent {
  event: DecreeSourceEvent;
  kind: DecreeStepKind;
  code: string;
  date: string;
  index: number;
}

function deriveForInitiative(
  initiative: DecreeSourceInitiative,
  diplomasById: Map<string, ParliamentDiploma>,
  unassigned: UnassignedDecreeEvent[]
): Draft[] {
  const initiativeId = String(initiative.IniId);
  const events: SortedEvent[] = [];

  normalizeList(initiative.IniEventos).forEach((event, index) => {
    const code = clean(event.CodigoFase);
    const kind = code ? DECREE_STEP_BY_CODE[code] : undefined;
    if (!code || !kind) return;
    const rawDate = clean(event.DataFase);
    if (!rawDate || !ISO_DATE_RE.test(rawDate)) {
      unassigned.push({
        initiative_external_id: initiativeId,
        code,
        phase: clean(event.Fase) ?? code,
        date: null,
        reason: 'event has no valid date',
      });
      return;
    }
    events.push({ event, kind, code, date: rawDate.slice(0, 10), index });
  });

  events.sort(
    (a, b) =>
      a.date.localeCompare(b.date) || KIND_RANK[a.kind] - KIND_RANK[b.kind] || a.index - b.index
  );

  const drafts: Draft[] = [];
  const byKey = new Map<string, Draft>();

  // With a single decree there is nothing to tell apart: every step is its own,
  // even when the file dates one before the decree's publication.
  const publications = events.filter((item) => item.kind === 'decree_published');
  const onlyDecree = publications.length === 1 ? publications[0] : undefined;
  if (onlyDecree) {
    events.splice(events.indexOf(onlyDecree), 1);
    events.unshift(onlyDecree);
  }

  const toStep = ({ event, kind, code, date }: SortedEvent): DecreeStep => ({
    kind,
    code,
    phase: clean(event.Fase) ?? code,
    date,
    vote_result: voteResult(event),
    court_ruling: VETO_KINDS.has(kind) ? courtRulingInNote(event.ObsFase) : null,
    url: publicationUrl(event),
  });

  for (const item of events) {
    const { event, kind, code, date } = item;

    if (kind === 'decree_published') {
      const externalId = clean(event.TextosAprovados);
      const record = externalId ? diplomasById.get(externalId) : undefined;
      const key = externalId ?? `evento-${clean(event.OevId) ?? `${initiativeId}-${date}`}`;
      if (byKey.has(key)) continue;

      const draft: Draft = {
        key,
        externalId,
        number: record ? formatOfficialNumber(record.Numero, record.Numero2) : null,
        title: record ? clean(record.Titulo) : null,
        version: code === '519' ? 2 : 1,
        publishedAt: date,
        previousKey: null,
        nextKey: null,
        lawExternalId: null,
        steps: [toStep(item)],
      };

      if (draft.version === 2) {
        // The decree this one replaces: the only vetoed decree still without a
        // successor, or, when there are several, the one with the same title.
        let candidates = drafts.filter((other) => hasVeto(other) && other.nextKey === null);
        if (candidates.length > 1) {
          const title = draft.title ? normalizeForMatch(draft.title) : null;
          candidates = title
            ? candidates.filter((other) => other.title && normalizeForMatch(other.title) === title)
            : [];
        }
        const previous = candidates.length === 1 ? candidates[0] : undefined;
        if (previous) {
          draft.previousKey = previous.key;
          previous.nextKey = draft.key;
        }
      }

      drafts.push(draft);
      byKey.set(key, draft);
      continue;
    }

    const targets = pickDecrees(drafts, byKey, item, onlyDecree !== undefined);
    if (targets.length === 0) {
      unassigned.push({
        initiative_external_id: initiativeId,
        code,
        phase: clean(event.Fase) ?? code,
        date,
        reason:
          drafts.length === 0
            ? 'no decree publication event before this step'
            : 'the file does not say which decree this step belongs to',
      });
      continue;
    }

    for (const draft of targets) {
      if (kind === 'law_published') {
        draft.lawExternalId = clean(event.TextosAprovados) ?? draft.lawExternalId;
      }
      draft.steps.push(toStep(item));
    }
  }

  return drafts;
}

function pickDecrees(
  drafts: Draft[],
  byKey: Map<string, Draft>,
  item: SortedEvent,
  onlyDecree: boolean
): Draft[] {
  const { event, kind, date } = item;
  if (drafts.length === 0) return [];
  if (onlyDecree) return drafts;

  // 1. The event names its decree(s) by number.
  const numbers = decreeNumbersInNote(event.ObsFase);
  if (numbers.length > 0) {
    const named = drafts.filter((draft) => draft.number !== null && numbers.includes(draft.number));
    if (named.length > 0) return named;
  }

  // 2. Only one decree is open on that date: published, not replaced by a new
  //    version and not yet published as law.
  const open = drafts.filter((draft) => {
    if (draft.publishedAt > date) return false;
    if (has(draft, 'law_published')) return false;
    const next = draft.nextKey ? byKey.get(draft.nextKey) : undefined;
    return !next || next.publishedAt > date;
  });
  if (open.length === 1) return open;
  if (open.length === 0) return [];

  // 3. The event quotes one decree's title.
  const note = clean(event.ObsFase);
  if (note) {
    const normalizedNote = normalizeForMatch(note);
    const quoted = open.filter(
      (draft) => draft.title && normalizedNote.includes(normalizeForMatch(draft.title))
    );
    if (quoted.length === 1) return quoted;
  }

  // 4. Only one open decree can take a step of this kind.
  const able = open.filter((draft) => canTake(draft, kind));
  return able.length === 1 ? able : [];
}

function isApproved(result: string | null): boolean {
  return Boolean(result && /^aprovad/i.test(result.trim()));
}

/** Flags used by the list filters, read from a decree's ordered steps. */
export function decreeFlags(
  steps: DecreeStep[],
  replaced: boolean
): Pick<
  DbDecreeProcess,
  'is_vetoed' | 'is_promulgated' | 'is_awaiting_promulgation' | 'is_confirmed_after_veto'
> {
  const isVetoed = steps.some((step) => VETO_KINDS.has(step.kind));
  let lastSent = -1;
  steps.forEach((step, index) => {
    if (step.kind === 'sent') lastSent = index;
  });
  const answeredAfterSend = steps.some(
    (step, index) => index > lastSent && AFTER_SENT_KINDS.has(step.kind)
  );

  return {
    is_vetoed: isVetoed,
    is_promulgated: steps.some((step) => step.kind === 'promulgated'),
    is_awaiting_promulgation: lastSent >= 0 && !answeredAfterSend && !replaced,
    is_confirmed_after_veto:
      isVetoed &&
      steps.some((step) => step.kind === 'confirmation_voted' && isApproved(step.vote_result)),
  };
}

function stepSignature(step: DecreeStep): string {
  return `${step.code}|${step.date}`;
}

/**
 * Derives one row per decree from the initiatives dataset, using the diplomas
 * dataset only to read each decree's official number and title.
 */
export function deriveDecreeProcesses(
  initiatives: DecreeSourceInitiative[],
  diplomas: ParliamentDiploma[],
  defaultLegislature?: number
): DecreeDerivation {
  const diplomasById = new Map<string, ParliamentDiploma>();
  for (const diploma of diplomas) {
    const id = clean(diploma.Id);
    if (id) diplomasById.set(id, diploma);
  }

  const unassigned: UnassignedDecreeEvent[] = [];
  const merged = new Map<string, DbDecreeProcess>();

  for (const initiative of initiatives) {
    const initiativeId = String(initiative.IniId);
    const legislature = parseInitiativeLegislature(initiative.IniLeg, defaultLegislature);

    for (const draft of deriveForInitiative(initiative, diplomasById, unassigned)) {
      const existing = merged.get(draft.key);
      if (!existing) {
        merged.set(draft.key, {
          decree_key: draft.key,
          decree_external_id: draft.externalId,
          legislature,
          decree_number: draft.number,
          title: draft.title,
          version: draft.version,
          previous_decree_key: draft.previousKey,
          next_decree_key: draft.nextKey,
          law_external_id: draft.lawExternalId,
          initiative_external_ids: [initiativeId],
          related_diploma_external_ids: [],
          steps: [...draft.steps],
          is_vetoed: false,
          is_promulgated: false,
          is_awaiting_promulgation: false,
          is_confirmed_after_veto: false,
          first_step_at: null,
          last_step_at: null,
        });
        continue;
      }

      // The same decree seen through a jointly discussed initiative.
      if (!existing.initiative_external_ids.includes(initiativeId)) {
        existing.initiative_external_ids.push(initiativeId);
      }
      existing.previous_decree_key ??= draft.previousKey;
      existing.next_decree_key ??= draft.nextKey;
      existing.law_external_id ??= draft.lawExternalId;
      const seen = new Set(existing.steps.map(stepSignature));
      for (const step of draft.steps) {
        if (!seen.has(stepSignature(step))) {
          existing.steps.push(step);
          seen.add(stepSignature(step));
        }
      }
    }
  }

  const decrees = [...merged.values()];

  for (const decree of decrees) {
    decree.initiative_external_ids.sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
    decree.steps.sort(
      (a, b) => a.date.localeCompare(b.date) || KIND_RANK[a.kind] - KIND_RANK[b.kind]
    );
    Object.assign(decree, decreeFlags(decree.steps, decree.next_decree_key !== null));
    decree.first_step_at = decree.steps[0]?.date ?? null;
    decree.last_step_at = decree.steps[decree.steps.length - 1]?.date ?? null;
  }

  // Every record of the same chain (first decree, new version, resulting law),
  // so one lookup by any of those ids returns the whole chain.
  for (const decree of decrees) {
    const chain = new Set<DbDecreeProcess>([decree]);
    for (let prev = decree.previous_decree_key; prev; ) {
      const row = merged.get(prev);
      if (!row || chain.has(row)) break;
      chain.add(row);
      prev = row.previous_decree_key;
    }
    for (let next = decree.next_decree_key; next; ) {
      const row = merged.get(next);
      if (!row || chain.has(row)) break;
      chain.add(row);
      next = row.next_decree_key;
    }
    const ids = new Set<string>();
    for (const row of chain) {
      if (row.decree_external_id) ids.add(row.decree_external_id);
      if (row.law_external_id) ids.add(row.law_external_id);
    }
    decree.related_diploma_external_ids = [...ids].sort((a, b) =>
      a.localeCompare(b, 'en', { numeric: true })
    );
  }

  decrees.sort((a, b) => a.decree_key.localeCompare(b.decree_key, 'en', { numeric: true }));
  return { decrees, unassigned };
}
