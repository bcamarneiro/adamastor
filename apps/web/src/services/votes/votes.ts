export type VoteResult = 'approved' | 'rejected';
export type VotePosition = 'favor' | 'contra' | 'abstenção' | 'sem registo';

export interface PartyVote {
  initiative_id: string;
  session_number: number | null;
  voted_at: string;
  result: VoteResult;
  is_unanimous: boolean;
  parties_favor: string[] | null;
  parties_against: string[] | null;
  parties_abstain: string[] | null;
  initiatives: {
    external_id: string;
    number: string | null;
    type: string | null;
    title: string | null;
  } | null;
}

type VoteLists = Pick<PartyVote, 'parties_favor' | 'parties_against' | 'parties_abstain'>;

export function positionOf(vote: VoteLists, party: string): VotePosition {
  if (vote.parties_favor?.includes(party)) return 'favor';
  if (vote.parties_against?.includes(party)) return 'contra';
  if (vote.parties_abstain?.includes(party)) return 'abstenção';
  return 'sem registo';
}

/** Some votes are published with the result only, without the parties. */
export function hasPartyRecord(vote: VoteLists): boolean {
  return [vote.parties_favor, vote.parties_against, vote.parties_abstain].some(
    (parties) => !!parties?.length
  );
}

export const POSITION_LABEL: Record<VotePosition, string> = {
  favor: 'A favor',
  contra: 'Contra',
  abstenção: 'Abstenção',
  'sem registo': 'Sem registo',
};

export function resultLabel(vote: Pick<PartyVote, 'result' | 'is_unanimous'>): string {
  const base = vote.result === 'approved' ? 'Aprovado' : 'Rejeitado';
  return vote.is_unanimous ? `${base} por unanimidade` : base;
}

export function officialUrl(externalId: string): string {
  return `https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=${encodeURIComponent(externalId)}`;
}

export function formatList(parties: string[] | null | undefined): string {
  return parties && parties.length > 0 ? parties.join(', ') : '—';
}

/** Escapes characters that would break PostgREST ilike patterns. */
export function ilikePattern(term: string): string {
  const clean = term
    .replace(/[%_\\,()*]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return `%${clean}%`;
}

export function partyFilterExpr(party: string): string {
  const p = `{"${party.replace(/"/g, '')}"}`;
  return `parties_favor.cs.${p},parties_against.cs.${p},parties_abstain.cs.${p}`;
}
