import { FigureRow } from '@/components/data/FigureRow';
import { PartyMark } from '@/components/PartyMark';
import type { PartyStats } from '@/lib/supabase';

/** A party in the list of parties. */
export function PartyCard({ party }: { party: PartyStats }) {
  return (
    <FigureRow
      to={`/partidos/${party.acronym.toLowerCase()}`}
      testId="party-card"
      name={<PartyMark acronym={party.acronym} color={party.color} />}
      detail={party.name}
      deputies={party.deputy_count}
      deputiesLabel={party.deputy_count === 1 ? 'deputado' : 'deputados'}
      initiatives={party.total_proposals ?? 0}
      attendance={party.avg_attendance_rate ?? null}
    />
  );
}
