import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { supabase } from '../../lib/supabase';
import { todayInLisbon } from '../agenda/agenda';
import type { DecreeProcess } from '../decrees/decrees';
import { DECREE_COLUMNS } from '../decrees/useDecrees';
import { isMissingRelationError } from '../diplomas/diplomas';
import {
  buildProposalPath,
  type PathAgendaEvent,
  type PathDiploma,
  type PathGroup,
  type PathInitiative,
  type PathInitiativeRef,
  type PathPetition,
  type PathVote,
} from './proposalPath';

const STALE_TIME = 1000 * 60 * 30;

export const PATH_VOTE_COLUMNS =
  'external_id, session_number, voted_at, result, is_unanimous, parties_favor, parties_against, parties_abstain';
export const PATH_INITIATIVE_COLUMNS =
  'external_id, title, number, type, type_desc, status, submitted_at, source_url';
export const PATH_PETITION_COLUMNS =
  'external_id, number, session, legislature_roman, subject, entered_at, originated_initiative_external_ids';
export const PATH_AGENDA_COLUMNS =
  'external_id, event_date, title, event_type, committee, official_url, initiative_external_ids';
export const PATH_DIPLOMA_COLUMNS =
  'external_id, type, number, civil_year, title, is_published_dr, published_at, dr_url, dar_published_at, dar_number, dar_url, decree_external_id, decree_number, decree_year, superseded_by_external_id';

/** More agenda items than this for one proposal would not be read as a path. */
const AGENDA_LIMIT = 50;

/** PostgREST array literal, each value quoted so a comma or brace cannot break out. */
function arrayLiteral(values: string[]): string {
  return `{${values.map((value) => `"${value.replace(/[\\"]/g, '')}"`).join(',')}}`;
}

export async function fetchPathInitiatives(ids: string[]): Promise<PathInitiative[]> {
  const { data, error } = await supabase
    .from('initiatives')
    .select(`${PATH_INITIATIVE_COLUMNS}, party_votes(${PATH_VOTE_COLUMNS})`)
    .in('external_id', ids);
  if (error) throw error;
  type Row = Omit<PathInitiative, 'votes'> & { party_votes: PathVote[] | null };
  return ((data ?? []) as unknown as Row[]).map(({ party_votes, ...initiative }) => ({
    ...initiative,
    votes: party_votes ?? [],
  }));
}

export async function fetchPathPetitions(ids: string[]): Promise<PathPetition[]> {
  const { data, error } = await supabase
    .from('petitions')
    .select(PATH_PETITION_COLUMNS)
    .overlaps('originated_initiative_external_ids', ids);
  if (error) {
    if (isMissingRelationError(error)) return [];
    throw error;
  }
  return (data ?? []) as unknown as PathPetition[];
}

/** What is scheduled from today on, and what already went to a plenary sitting. */
export async function fetchPathAgenda(ids: string[], today: string): Promise<PathAgendaEvent[]> {
  const { data, error } = await supabase
    .from('agenda_events')
    .select(PATH_AGENDA_COLUMNS)
    .overlaps('initiative_external_ids', ids)
    .or(`event_date.gte.${today},event_type.eq.plenary`)
    .order('event_date', { ascending: true })
    .limit(AGENDA_LIMIT);
  if (error) {
    if (isMissingRelationError(error)) return [];
    throw error;
  }
  return (data ?? []) as unknown as PathAgendaEvent[];
}

/** The decrees of these initiatives and, on a diploma's page, of that diploma record. */
export async function fetchPathDecrees(
  ids: string[],
  diplomaExternalId: string | null
): Promise<DecreeProcess[]> {
  let query = supabase.from('decree_processes').select(DECREE_COLUMNS);
  if (ids.length > 0 && diplomaExternalId) {
    query = query.or(
      `initiative_external_ids.ov.${arrayLiteral(ids)},related_diploma_external_ids.cs.${arrayLiteral([diplomaExternalId])}`
    );
  } else if (diplomaExternalId) {
    query = query.contains('related_diploma_external_ids', [diplomaExternalId]);
  } else {
    query = query.overlaps('initiative_external_ids', ids);
  }
  const { data, error } = await query
    .order('first_step_at', { ascending: true, nullsFirst: false })
    .order('decree_key', { ascending: true });
  if (error) {
    if (isMissingRelationError(error)) return [];
    throw error;
  }
  return ((data ?? []) as unknown as DecreeProcess[]).map((row) => ({
    ...row,
    steps: Array.isArray(row.steps) ? row.steps : [],
    initiative_external_ids: Array.isArray(row.initiative_external_ids)
      ? row.initiative_external_ids
      : [],
  }));
}

export interface PathDiplomasResult {
  diplomas: PathDiploma[];
  refs: PathInitiativeRef[];
}

type DiplomaRow = Omit<PathDiploma, 'initiative_external_ids'>;

/**
 * The diplomas these initiatives gave rise to. Asked from the side of the
 * diploma, so each record comes once however many initiatives it joins, with
 * only its links to the initiatives of this page. A record that gave way to
 * another (a decree that became a law) is shown as the one that replaced it,
 * which is fetched when the first answer does not already hold it.
 */
export async function fetchPathDiplomas(ids: string[]): Promise<PathDiplomasResult> {
  const { data, error } = await supabase
    .from('diplomas')
    .select(
      `${PATH_DIPLOMA_COLUMNS}, diploma_initiatives!inner(initiative_external_id, initiative_number, initiative_type, initiative_text_url)`
    )
    .in('diploma_initiatives.initiative_external_id', ids);
  if (error) {
    if (isMissingRelationError(error)) return { diplomas: [], refs: [] };
    throw error;
  }

  type Row = DiplomaRow & { diploma_initiatives: PathInitiativeRef[] | null };
  const rows = (data ?? []) as unknown as Row[];
  const refs = new Map<string, PathInitiativeRef>();
  const records = new Map<string, DiplomaRow>();
  const initiativesOf = new Map<string, Set<string>>();
  const link = (diplomaId: string, initiativeId: string) => {
    if (!initiativesOf.has(diplomaId)) initiativesOf.set(diplomaId, new Set());
    initiativesOf.get(diplomaId)?.add(initiativeId);
  };

  for (const { diploma_initiatives: links, ...diploma } of rows) {
    records.set(diploma.external_id, diploma);
    for (const ref of links ?? []) {
      const known = refs.get(ref.initiative_external_id);
      refs.set(ref.initiative_external_id, {
        ...ref,
        initiative_text_url: known?.initiative_text_url ?? ref.initiative_text_url,
      });
      link(diploma.superseded_by_external_id ?? diploma.external_id, ref.initiative_external_id);
    }
  }

  const missing = [...initiativesOf.keys()].filter((id) => !records.has(id));
  if (missing.length > 0) {
    const { data: targets, error: targetError } = await supabase
      .from('diplomas')
      .select(PATH_DIPLOMA_COLUMNS)
      .in('external_id', missing);
    if (targetError) throw targetError;
    for (const target of (targets ?? []) as unknown as DiplomaRow[]) {
      records.set(target.external_id, target);
    }
  }

  const diplomas: PathDiploma[] = [];
  for (const [diplomaId, initiativeIds] of initiativesOf) {
    const record = records.get(diplomaId);
    if (record) {
      diplomas.push({
        ...record,
        initiative_external_ids: ids.filter((id) => initiativeIds.has(id)),
      });
    }
  }
  // The order of the answer is not an order of the record: keep the one the page gave.
  return {
    diplomas,
    refs: ids.flatMap((id) => refs.get(id) ?? []),
  };
}

export interface UseProposalPathInput {
  /** External ids of the initiatives of this page, in the order of the official record. */
  initiativeIds: string[];
  /** Initiatives the page already loaded, with their votes: they are not asked for again. */
  seedInitiatives?: PathInitiative[];
  /** What the page's own record says about initiatives we may not hold. */
  seedRefs?: PathInitiativeRef[];
  /** The diploma of the page, shown even when the link table does not return it. */
  ownDiploma?: PathDiploma;
  currentPath?: string;
}

export interface ProposalPathResult {
  groups: PathGroup[];
  /** Still waiting for at least one of the records. */
  isLoading: boolean;
  /** The records that could not be read, in the reader's words. */
  failed: string[];
  hasDecrees: boolean;
}

export function useProposalPath({
  initiativeIds,
  seedInitiatives,
  seedRefs,
  ownDiploma,
  currentPath,
}: UseProposalPathInput): ProposalPathResult {
  const ids = useMemo(
    () => [...new Set(initiativeIds.map((id) => id.trim()).filter(Boolean))],
    [initiativeIds]
  );
  // The same proposal read from another of its pages reuses what was already fetched.
  const idsKey = [...ids].sort().join(',');
  const hasIds = ids.length > 0;
  const today = todayInLisbon();
  const diplomaId = ownDiploma?.external_id ?? null;
  const common = { staleTime: STALE_TIME, retry: 1 } as const;

  const initiatives = useQuery({
    queryKey: ['path-initiatives', idsKey],
    queryFn: () => fetchPathInitiatives(ids),
    enabled: hasIds && seedInitiatives === undefined,
    ...common,
  });
  const petitions = useQuery({
    queryKey: ['path-petitions', idsKey],
    queryFn: () => fetchPathPetitions(ids),
    enabled: hasIds,
    ...common,
  });
  const agenda = useQuery({
    queryKey: ['path-agenda', idsKey, today],
    queryFn: () => fetchPathAgenda(ids, today),
    enabled: hasIds,
    ...common,
  });
  const decrees = useQuery({
    queryKey: ['path-decrees', idsKey, diplomaId],
    queryFn: () => fetchPathDecrees(ids, diplomaId),
    enabled: hasIds || diplomaId !== null,
    ...common,
  });
  const diplomas = useQuery({
    queryKey: ['path-diplomas', idsKey],
    queryFn: () => fetchPathDiplomas(ids),
    enabled: hasIds,
    ...common,
  });

  const groups = useMemo(() => {
    const linked = diplomas.data?.diplomas ?? [];
    const ownIsMissing =
      ownDiploma !== undefined &&
      !linked.some(
        (diploma) =>
          diploma.external_id === ownDiploma.external_id ||
          diploma.decree_external_id === ownDiploma.external_id
      );
    return buildProposalPath(
      {
        initiativeIds: ids,
        initiatives: seedInitiatives ?? initiatives.data ?? [],
        refs: [...(seedRefs ?? []), ...(diplomas.data?.refs ?? [])],
        petitions: petitions.data ?? [],
        agenda: agenda.data ?? [],
        decrees: decrees.data ?? [],
        diplomas: ownIsMissing && ownDiploma ? [...linked, ownDiploma] : linked,
      },
      { today, currentPath }
    );
  }, [
    ids,
    seedInitiatives,
    seedRefs,
    ownDiploma,
    currentPath,
    today,
    initiatives.data,
    petitions.data,
    agenda.data,
    decrees.data,
    diplomas.data,
  ]);

  const queries = [
    { query: initiatives, name: 'iniciativa e votações' },
    { query: petitions, name: 'petições' },
    { query: agenda, name: 'agenda' },
    { query: decrees, name: 'passos do decreto' },
    { query: diplomas, name: 'diplomas' },
  ];

  return {
    groups,
    isLoading: queries.some(({ query }) => query.isLoading),
    failed: queries.filter(({ query }) => query.isError).map(({ name }) => name),
    hasDecrees: (decrees.data?.length ?? 0) > 0,
  };
}
