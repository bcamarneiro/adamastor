import {
  type DecreeProcess,
  decreeLabel,
  hasDiplomaRecord,
  stepDescription,
} from '../decrees/decrees';
import {
  calendarDaysBetween,
  diplomaPath,
  formatDiplomaRef,
  initiativeDetailsPath,
  initiativeTypeName,
} from '../diplomas/diplomas';
import { formatPetitionCode } from '../petitions/petitions';
import { officialUrl, resultLabel, type VoteResult, votePath } from '../votes/votes';

/**
 * One proposal, one path: every dated step the official records hold for an
 * initiative, merged into a single chronological list. Nothing here guesses:
 * a step without a record is left out, and no "next step" is drawn.
 */

export interface PathVote {
  external_id?: string | null;
  session_number: number | null;
  voted_at: string | null;
  result: VoteResult;
  is_unanimous: boolean;
  parties_favor: string[] | null;
  parties_against: string[] | null;
  parties_abstain: string[] | null;
}

export interface PathInitiative {
  external_id: string;
  title: string | null;
  number: string | null;
  type: string | null;
  type_desc?: string | null;
  status: string | null;
  submitted_at: string | null;
  source_url?: string | null;
  votes: PathVote[];
}

/** What a diploma or petition record says about an initiative we may not hold. */
export interface PathInitiativeRef {
  initiative_external_id: string;
  initiative_number?: string | null;
  initiative_type?: string | null;
  initiative_text_url?: string | null;
}

export interface PathPetition {
  external_id: string;
  number: string;
  session: string | null;
  legislature_roman: string;
  subject: string;
  entered_at: string | null;
  originated_initiative_external_ids: string[];
}

export interface PathAgendaEvent {
  external_id: number;
  event_date: string;
  title: string;
  event_type: 'plenary' | 'committee' | 'other';
  committee: string | null;
  official_url: string | null;
  initiative_external_ids: string[];
}

export interface PathDiploma {
  external_id: string;
  type: string;
  number: string | null;
  civil_year: number | null;
  title: string;
  is_published_dr: boolean;
  published_at: string | null;
  dr_url: string | null;
  dar_published_at: string | null;
  dar_number: string | null;
  dar_url: string | null;
  decree_external_id: string | null;
  decree_number: string | null;
  decree_year: number | null;
  superseded_by_external_id: string | null;
  /** The initiatives the official record links this diploma to. */
  initiative_external_ids: string[];
}

export interface PathSources {
  /** The initiatives of the page, in the order of the official record. */
  initiativeIds: string[];
  initiatives: PathInitiative[];
  refs?: PathInitiativeRef[];
  petitions: PathPetition[];
  agenda: PathAgendaEvent[];
  decrees: DecreeProcess[];
  diplomas: PathDiploma[];
}

export interface PathOptions {
  /** Today in Lisbon, `YYYY-MM-DD`: what separates a scheduled item from a past one. */
  today: string;
  /** The address of the page showing the path: its own step is marked, not linked. */
  currentPath?: string;
}

export type PathStepKind = 'petition' | 'entry' | 'agenda' | 'vote' | 'decree' | 'publication';

export interface PathLink {
  href: string;
  label: string;
}

export interface PathStep {
  key: string;
  kind: PathStepKind;
  date: string | null;
  label: string;
  details: string[];
  /** The page of this step on the site; absent when it has none or is the page being read. */
  to?: string;
  current: boolean;
  /** Dated in the future, as the official agenda states it. */
  upcoming: boolean;
  /** Official records of the step, outside the site. */
  links: PathLink[];
  vote?: PathVote;
  /** Calendar days since the dated step before it; null for the first one. */
  daysSincePrevious: number | null;
}

export interface PathGroupInitiative {
  external_id: string;
  /** False when a record names the initiative but we do not hold it. */
  known: boolean;
  title: string;
  typeLabel: string;
  number: string | null;
  status: string | null;
  officialUrl: string;
}

export interface PathGroup {
  key: string;
  /** Null for records the official file links to no initiative. */
  initiative: PathGroupInitiative | null;
  steps: PathStep[];
  decrees: DecreeProcess[];
  /** Nothing is on record beyond the entry of the initiative. */
  onlyEntry: boolean;
}

/** Order of steps dated on the same day. Stated to the reader next to the list. */
const KIND_RANK: Record<PathStepKind, number> = {
  petition: 0,
  entry: 1,
  agenda: 2,
  vote: 3,
  decree: 4,
  publication: 5,
};

export const PATH_ORDER_NOTE =
  'Passos por ordem de data. No mesmo dia, por esta ordem: petição, entrada, agenda, votação, passos do decreto, publicação. Uma entrada sem data registada fica no início, a seguir à petição que lhe deu origem; qualquer outro passo sem data fica no fim.';

type RawStep = Omit<PathStep, 'current' | 'daysSincePrevious'> & { seq: number };

function day(value: string | null | undefined): string | null {
  const match = /^\d{4}-\d{2}-\d{2}/.exec(value?.trim() ?? '');
  return match ? match[0] : null;
}

export function petitionPath(externalId: string): string {
  return `/peticoes/${encodeURIComponent(externalId)}`;
}

function typeLabelOf(initiative: Pick<PathInitiative, 'type' | 'type_desc'>): string {
  return initiative.type_desc?.trim() || initiative.type?.trim() || 'Iniciativa';
}

function agendaLabel(event: PathAgendaEvent, upcoming: boolean): string {
  if (!upcoming) return 'Esteve na agenda de uma reunião plenária';
  if (event.event_type === 'plenary') return 'Agendada para reunião plenária';
  if (event.event_type === 'committee') return 'Agendada em comissão';
  return 'Agendada';
}

/** The name of the decree a law's DAR publication refers to, when the record gives it. */
function darEntryLabel(diploma: PathDiploma): string {
  if (diploma.decree_number && diploma.decree_year) {
    return `Decreto da Assembleia da República n.º ${diploma.decree_number}/${diploma.decree_year}`;
  }
  if (diploma.decree_number) {
    return `Decreto da Assembleia da República n.º ${diploma.decree_number}`;
  }
  return formatDiplomaRef(diploma);
}

function diplomaSteps(diploma: PathDiploma, nextSeq: () => number): RawStep[] {
  const steps: RawStep[] = [];
  const ref = formatDiplomaRef(diploma);

  if (day(diploma.dar_published_at)) {
    const target = diploma.decree_external_id ?? diploma.external_id;
    steps.push({
      key: `dar-${target}`,
      kind: 'publication',
      date: day(diploma.dar_published_at),
      label: 'Publicação no Diário da Assembleia da República',
      details: [
        darEntryLabel(diploma),
        ...(diploma.dar_number ? [`DAR II série A n.º ${diploma.dar_number}`] : []),
      ],
      to: diplomaPath(target),
      upcoming: false,
      links: diploma.dar_url
        ? [{ href: diploma.dar_url, label: 'Ver no Diário da Assembleia da República' }]
        : [],
      seq: nextSeq(),
    });
  }

  if (diploma.is_published_dr) {
    steps.push({
      key: `dr-${diploma.external_id}`,
      kind: 'publication',
      date: day(diploma.published_at),
      label: 'Publicação em Diário da República',
      details: [`${ref}: ${diploma.title}`],
      to: diplomaPath(diploma.external_id),
      upcoming: false,
      links: diploma.dr_url ? [{ href: diploma.dr_url, label: 'Ver no Diário da República' }] : [],
      seq: nextSeq(),
    });
  }

  if (steps.length === 0) {
    steps.push({
      key: `diploma-${diploma.external_id}`,
      kind: 'publication',
      date: null,
      label: 'Diploma aprovado',
      details: [`${ref}: ${diploma.title}`, 'Data de publicação: sem dados.'],
      to: diplomaPath(diploma.external_id),
      upcoming: false,
      links: [],
      seq: nextSeq(),
    });
  }

  return steps;
}

function decreeSteps(decree: DecreeProcess, nextSeq: () => number): RawStep[] {
  return decree.steps.map((step, index) => {
    const details = [stepDescription(step)].filter(Boolean);
    if (step.vote_result) details.push(`Resultado da votação: ${step.vote_result}`);
    if (step.court_ruling) details.push(`O registo refere: ${step.court_ruling}`);
    details.push(decreeLabel(decree, true));

    let to: string | undefined;
    if (step.kind === 'decree_published' && hasDiplomaRecord(decree.decree_external_id)) {
      to = diplomaPath(decree.decree_external_id);
    } else if (step.kind === 'law_published' && decree.law_external_id) {
      to = diplomaPath(decree.law_external_id);
    }

    return {
      key: `decree-${decree.decree_key}-${index}`,
      kind: 'decree' as const,
      date: day(step.date),
      label: step.phase,
      details,
      to,
      upcoming: false,
      links: step.url
        ? [{ href: step.url, label: 'Ver no Diário da Assembleia da República' }]
        : [],
      seq: nextSeq(),
    };
  });
}

/**
 * A decree's "published" steps and a diploma's publication are the same fact
 * when they name the same record on the same day: keep the diploma's step and
 * the decree's official link. Different dates stay as two steps.
 */
function mergeSamePublication(steps: RawStep[]): RawStep[] {
  const publications = steps.filter((step) => step.kind === 'publication');
  return steps.filter((step) => {
    if (step.kind !== 'decree' || !step.to) return true;
    const twin = publications.find((pub) => pub.to === step.to && pub.date === step.date);
    if (!twin) return true;
    for (const link of step.links) {
      if (!twin.links.some((existing) => existing.href === link.href)) twin.links.push(link);
    }
    return false;
  });
}

/**
 * An entry without a date still opens the path; anything else undated closes it.
 * The petition that gave rise to the initiative comes before such an entry:
 * that order is what the record states, whatever dates are missing.
 */
function bucket(step: RawStep, entryUndated: boolean): number {
  if (entryUndated && step.kind === 'petition') return 0;
  if (step.date) return 2;
  return step.kind === 'entry' ? 1 : 3;
}

function compareSteps(a: RawStep, b: RawStep, entryUndated: boolean): number {
  const byBucket = bucket(a, entryUndated) - bucket(b, entryUndated);
  if (byBucket !== 0) return byBucket;
  // Undated steps of the same kind keep the order they came in, after the dated ones.
  if (a.date && b.date) {
    const byDate = a.date.localeCompare(b.date);
    if (byDate !== 0) return byDate;
  } else if (a.date || b.date) {
    return a.date ? -1 : 1;
  }
  const byKind = KIND_RANK[a.kind] - KIND_RANK[b.kind];
  return byKind !== 0 ? byKind : a.seq - b.seq;
}

function finishSteps(raw: RawStep[], options: PathOptions): PathStep[] {
  const seen = new Set<string>();
  const unique = raw.filter((step) => {
    if (seen.has(step.key)) return false;
    seen.add(step.key);
    return true;
  });
  const entryUndated = unique.some((step) => step.kind === 'entry' && !step.date);
  const ordered = mergeSamePublication(unique).sort((a, b) => compareSteps(a, b, entryUndated));

  // Two steps can share the page being read (a law's DAR and DR dates): the later one is it.
  let currentIndex = -1;
  if (options.currentPath) {
    ordered.forEach((step, index) => {
      if (step.to === options.currentPath) currentIndex = index;
    });
  }

  let previousDate: string | null = null;
  return ordered.map(({ seq: _seq, ...step }, index) => {
    const daysSincePrevious =
      step.date && previousDate && !step.upcoming
        ? calendarDaysBetween(previousDate, step.date)
        : null;
    if (step.date) previousDate = step.date;
    return {
      ...step,
      to: step.to === options.currentPath ? undefined : step.to,
      current: index === currentIndex,
      daysSincePrevious,
    };
  });
}

export function buildProposalPath(sources: PathSources, options: PathOptions): PathGroup[] {
  const ids = [...new Set(sources.initiativeIds.map((id) => id.trim()).filter(Boolean))];
  const idSet = new Set(ids);
  const byId = new Map(sources.initiatives.map((ini) => [ini.external_id, ini]));
  const refById = new Map((sources.refs ?? []).map((ref) => [ref.initiative_external_id, ref]));
  const groups: PathGroup[] = [];

  for (const id of ids) {
    let seq = 0;
    const nextSeq = () => seq++;
    const raw: RawStep[] = [];
    const initiative = byId.get(id);
    const ref = refById.get(id);

    for (const petition of sources.petitions) {
      if (!petition.originated_initiative_external_ids.includes(id)) continue;
      raw.push({
        key: `petition-${petition.external_id}`,
        kind: 'petition',
        date: day(petition.entered_at),
        label: 'Petição que deu origem à iniciativa',
        details: [`${formatPetitionCode(petition)}: ${petition.subject}`],
        to: petitionPath(petition.external_id),
        upcoming: false,
        links: [],
        seq: nextSeq(),
      });
    }

    if (initiative) {
      const links: PathLink[] = [
        {
          href: initiative.source_url?.trim() || officialUrl(id),
          label: 'Iniciativa no parlamento.pt',
        },
      ];
      if (ref?.initiative_text_url) {
        links.push({ href: ref.initiative_text_url, label: 'Texto da iniciativa' });
      }
      raw.push({
        key: `entry-${id}`,
        kind: 'entry',
        date: day(initiative.submitted_at),
        label: 'Entrada na Assembleia da República',
        details: [
          `${typeLabelOf(initiative)}${initiative.number ? ` n.º ${initiative.number}` : ''}`,
        ],
        to: initiativeDetailsPath(id),
        upcoming: false,
        links,
        seq: nextSeq(),
      });
    }

    const votes = initiative?.votes ?? [];
    const voteDays = new Set(votes.map((vote) => day(vote.voted_at)).filter(Boolean));
    votes.forEach((vote, index) => {
      raw.push({
        key: `vote-${vote.external_id ?? `${id}-${index}`}`,
        kind: 'vote',
        date: day(vote.voted_at),
        label: `Votação: ${resultLabel(vote)}`,
        details: vote.session_number != null ? [`Reunião n.º ${vote.session_number}`] : [],
        to: vote.external_id ? votePath(vote.external_id) : undefined,
        upcoming: false,
        links: [],
        vote,
        seq: nextSeq(),
      });
    });

    for (const event of sources.agenda) {
      if (!event.initiative_external_ids.includes(id)) continue;
      const date = day(event.event_date);
      if (!date) continue;
      const upcoming = date >= options.today;
      // A past plenary item says something only when no vote of that day already does.
      if (!upcoming && (event.event_type !== 'plenary' || voteDays.has(date))) continue;
      raw.push({
        key: `agenda-${event.external_id}`,
        kind: 'agenda',
        date,
        label: agendaLabel(event, upcoming),
        details: [event.title, ...(event.committee ? [event.committee] : [])],
        to: upcoming ? '/agenda' : undefined,
        upcoming,
        links: event.official_url
          ? [{ href: event.official_url, label: 'Ver na agenda do parlamento.pt' }]
          : [],
        seq: nextSeq(),
      });
    }

    const decrees = sources.decrees.filter((decree) => decree.initiative_external_ids.includes(id));
    for (const decree of decrees) raw.push(...decreeSteps(decree, nextSeq));

    for (const diploma of sources.diplomas) {
      if (!diploma.initiative_external_ids.includes(id)) continue;
      raw.push(...diplomaSteps(diploma, nextSeq));
    }

    const steps = finishSteps(raw, options);
    groups.push({
      key: id,
      initiative: {
        external_id: id,
        known: Boolean(initiative),
        title:
          initiative?.title?.trim() ||
          `${initiativeTypeName(ref?.initiative_type)}${ref?.initiative_number ? ` n.º ${ref.initiative_number}` : ''} (ID ${id})`,
        typeLabel: initiative ? typeLabelOf(initiative) : initiativeTypeName(ref?.initiative_type),
        number: initiative?.number ?? ref?.initiative_number ?? null,
        status: initiative?.status?.trim() || null,
        officialUrl: initiative?.source_url?.trim() || officialUrl(id),
      },
      steps,
      decrees,
      onlyEntry: steps.length === 1 && steps[0]?.kind === 'entry',
    });
  }

  // Records the official file links to none of these initiatives keep their own list.
  let seq = 0;
  const nextSeq = () => seq++;
  const looseDecrees = sources.decrees.filter(
    (decree) => !decree.initiative_external_ids.some((id) => idSet.has(id))
  );
  const looseRaw: RawStep[] = looseDecrees.flatMap((decree) => decreeSteps(decree, nextSeq));
  for (const diploma of sources.diplomas) {
    if (diploma.initiative_external_ids.some((id) => idSet.has(id))) continue;
    looseRaw.push(...diplomaSteps(diploma, nextSeq));
  }
  if (looseRaw.length > 0) {
    groups.push({
      key: 'sem-iniciativa',
      initiative: null,
      steps: finishSteps(looseRaw, options),
      decrees: looseDecrees,
      onlyEntry: false,
    });
  }

  return groups;
}
