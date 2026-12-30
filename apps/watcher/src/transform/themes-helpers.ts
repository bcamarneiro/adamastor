/**
 * Themes of parliamentary items, from the published rule in `shared` (themes.ts):
 * the official committee or member of Government first, title keywords second.
 *
 * Pure functions over the raw open-data files, so the classification can be unit-tested
 * and measured against a real snapshot without a database.
 */

import { CURRENT_LEGISLATURE, classifyThemes, OTHER_THEME, type ThemeMatch } from 'shared';
import { normalizeAgendaEvents } from './agenda-helpers.js';
import { normalizeDiplomaRecords, type ParliamentDiploma } from './diplomas-helpers.js';
import { parseInitiativeLegislature } from './initiatives-helpers.js';
import { normalizePetition, type ParliamentPeticao } from './petitions-helpers.js';
import { parseGovernmentQuestions } from './questions-helpers.js';

export type ThemeItemType = 'initiative' | 'diploma' | 'petition' | 'question' | 'agenda';

export interface ThemeItemRow {
  item_type: ThemeItemType;
  external_id: string;
  theme: string;
  official_signal: string | null;
  keyword: string | null;
  legislature: number;
}

/** How many items of one kind got a theme, and how. Published so the rule can be checked. */
export interface ThemeCoverage {
  total: number;
  /** At least one theme given by a committee or a member of Government. */
  official: number;
  /** Themes given by title keywords only. */
  keywordOnly: number;
  /** No theme: filed under "outros". */
  none: number;
  /** More than one theme. */
  multiple: number;
}

export interface ThemeSources {
  initiatives?: unknown;
  petitions?: unknown;
  /** The `requerimentos` file; only records of type "Pergunta" are classified. */
  questions?: unknown;
  diplomas?: ParliamentDiploma[] | null;
  agenda?: unknown;
  legislature?: number;
}

export interface ThemeClassification {
  rows: ThemeItemRow[];
  coverage: Partial<Record<ThemeItemType, ThemeCoverage>>;
}

interface RawCommittee {
  IdComissao?: string | number | null;
  Nome?: string | null;
  Competente?: string | null;
}

interface RawInitiative {
  IniId?: string | number | null;
  IniTitulo?: string | null;
  IniLeg?: string | null;
  IniEventos?: { Comissao?: RawCommittee | RawCommittee[] | null }[] | null;
}

/** Parliament sends a single object where a list has one element, and null where it has none. */
function list<T>(value: T | T[] | null | undefined): T[] {
  if (value === null || value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

function clean(value: unknown): string | null {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const text = String(value).replace(/\s+/g, ' ').trim();
  return text || null;
}

/**
 * The committees responsible for an initiative. A committee that was only asked for an
 * opinion (`Competente` other than "S") does not give its theme.
 */
export function competentCommittees(initiative: RawInitiative): { id: string; name: string }[] {
  const found = new Map<string, { id: string; name: string }>();
  for (const event of list(initiative.IniEventos)) {
    for (const committee of list(event?.Comissao)) {
      if (clean(committee?.Competente)?.toUpperCase() !== 'S') continue;
      const id = clean(committee?.IdComissao);
      const name = clean(committee?.Nome);
      if (id && name && !found.has(id)) found.set(id, { id, name });
    }
  }
  return [...found.values()];
}

class Collector {
  rows: ThemeItemRow[] = [];
  coverage: Partial<Record<ThemeItemType, ThemeCoverage>> = {};
  private seen = new Set<string>();

  start(type: ThemeItemType): void {
    this.coverage[type] = { total: 0, official: 0, keywordOnly: 0, none: 0, multiple: 0 };
  }

  add(type: ThemeItemType, externalId: string, legislature: number, matches: ThemeMatch[]): void {
    const key = `${type}:${externalId}`;
    if (this.seen.has(key)) return;
    this.seen.add(key);

    const coverage = this.coverage[type];
    if (coverage) {
      coverage.total++;
      if (matches.length === 0) coverage.none++;
      else if (matches.some((match) => match.official)) coverage.official++;
      else coverage.keywordOnly++;
      if (matches.length > 1) coverage.multiple++;
    }

    const base = { item_type: type, external_id: externalId, legislature };
    if (matches.length === 0) {
      this.rows.push({ ...base, theme: OTHER_THEME, official_signal: null, keyword: null });
      return;
    }
    for (const match of matches) {
      this.rows.push({
        ...base,
        theme: match.theme,
        official_signal: match.official,
        keyword: match.keyword,
      });
    }
  }
}

/** The themes of the initiatives an item refers to, without repeating a theme. */
function inheritedFrom(
  initiativeIds: string[],
  byInitiative: Map<string, ThemeMatch[]>
): ThemeMatch[] {
  return initiativeIds.flatMap((id) => byInitiative.get(id) ?? []);
}

/**
 * Classify everything present in `sources`. A kind whose file is absent is left out of
 * `coverage`, so the caller does not touch what is already stored for it.
 */
export function classifyThemeItems(sources: ThemeSources): ThemeClassification {
  const fallback = sources.legislature ?? CURRENT_LEGISLATURE;
  const collector = new Collector();
  const byInitiative = new Map<string, ThemeMatch[]>();

  if (Array.isArray(sources.initiatives)) {
    collector.start('initiative');
    for (const initiative of sources.initiatives as RawInitiative[]) {
      const id = clean(initiative?.IniId);
      if (!id) continue;
      const matches = classifyThemes({
        title: clean(initiative.IniTitulo),
        committees: competentCommittees(initiative),
      });
      byInitiative.set(id, matches);
      collector.add(
        'initiative',
        id,
        parseInitiativeLegislature(initiative.IniLeg ?? undefined, fallback),
        matches
      );
    }
  }

  if (Array.isArray(sources.petitions)) {
    collector.start('petition');
    for (const raw of sources.petitions as ParliamentPeticao[]) {
      if (!raw || clean(raw.PetId) === null) continue;
      const { petition, committeeSteps } = normalizePetition(raw);
      collector.add(
        'petition',
        petition.external_id,
        petition.legislature,
        classifyThemes({
          title: petition.subject,
          committees: committeeSteps.map((step) => ({
            id: step.committee_external_id,
            name: step.committee_name,
          })),
        })
      );
    }
  }

  if (sources.questions !== null && sources.questions !== undefined) {
    collector.start('question');
    const { questions, addressees } = parseGovernmentQuestions(sources.questions, new Map());
    const entities = new Map<string, string[]>();
    for (const addressee of addressees) {
      if (!addressee.entity_name) continue;
      const names = entities.get(addressee.external_question_id) ?? [];
      names.push(addressee.entity_name);
      entities.set(addressee.external_question_id, names);
    }
    for (const question of questions) {
      collector.add(
        'question',
        question.external_id,
        question.legislature,
        classifyThemes({
          title: question.subject,
          entities: entities.get(question.external_id) ?? [],
        })
      );
    }
  }

  if (Array.isArray(sources.diplomas)) {
    collector.start('diploma');
    const { diplomas, initiativeLinks } = normalizeDiplomaRecords(sources.diplomas);
    const linked = new Map<string, string[]>();
    for (const link of initiativeLinks) {
      const ids = linked.get(link.diploma_external_id) ?? [];
      ids.push(link.initiative_external_id);
      linked.set(link.diploma_external_id, ids);
    }
    for (const diploma of diplomas) {
      collector.add(
        'diploma',
        diploma.external_id,
        diploma.legislature,
        classifyThemes({
          title: diploma.title,
          inherited: inheritedFrom(linked.get(diploma.external_id) ?? [], byInitiative),
        })
      );
    }
  }

  if (sources.agenda !== null && sources.agenda !== undefined) {
    collector.start('agenda');
    for (const event of normalizeAgendaEvents(sources.agenda)) {
      const inherited = inheritedFrom(event.initiative_external_ids, byInitiative);
      const isCommitteeMeeting = event.event_type === 'committee' && Boolean(event.committee);
      collector.add(
        'agenda',
        String(event.external_id),
        fallback,
        classifyThemes(
          isCommitteeMeeting
            ? { committees: [{ name: event.committee }], inherited, allOfficialThemes: true }
            : { title: event.title, inherited }
        )
      );
    }
  }

  return { rows: collector.rows, coverage: collector.coverage };
}
