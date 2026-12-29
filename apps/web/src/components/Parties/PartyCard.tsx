import { FileText, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { initiativesLabel } from '@/lib/deputyIndicators';
import type { PartyStats } from '@/lib/supabase';

interface PartyCardProps {
  party: PartyStats;
  onClick?: () => void;
  isSelected?: boolean;
}

export function PartyCard({ party, onClick, isSelected }: PartyCardProps) {
  const partySlug = party.acronym.toLowerCase();
  const partyUrl = `/partidos/${partySlug}`;
  const totalProposals = party.total_proposals ?? 0;

  const cardClassName = `
    block bg-neutral-1 rounded-xl p-4 border transition-all
    ${onClick ? 'cursor-pointer hover:border-accent-7 hover:shadow-md' : 'hover:border-accent-7 hover:shadow-md'}
    ${isSelected ? 'border-accent-9 ring-2 ring-accent-5' : 'border-neutral-5'}
  `;

  const cardContent = (
    <div className="flex items-start gap-4">
      {/* Party Color Indicator */}
      <div
        className="shrink-0 w-2 h-16 rounded-full"
        style={{ backgroundColor: party.color || '#888' }}
      />

      {/* Party Info */}
      <div className="flex-1 min-w-0">
        <div className="mb-1">
          <span className="font-bold text-lg text-neutral-12">{party.acronym}</span>
        </div>
        <p className="text-sm text-neutral-11 truncate mb-2">{party.name}</p>

        {/* Stats Row */}
        <div className="flex flex-wrap gap-3 text-xs text-neutral-10">
          <span className="flex items-center gap-1" data-testid="deputy-count">
            <Users className="w-3 h-3" />
            {party.deputy_count} {party.deputy_count === 1 ? 'deputado' : 'deputados'}
          </span>
          <span className="flex items-center gap-1" data-testid="total-initiatives">
            <FileText className="w-3 h-3" />
            {totalProposals} {initiativesLabel(totalProposals)}
          </span>
          {typeof party.avg_attendance_rate === 'number' && (
            <span data-testid="avg-attendance">
              Presenças (média): {party.avg_attendance_rate.toFixed(0)} %
            </span>
          )}
        </div>
      </div>
    </div>
  );

  // If onClick is provided (comparison page), use button with onClick
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={cardClassName} data-testid="party-card">
        {cardContent}
      </button>
    );
  }

  // Otherwise, use Link to party details page
  return (
    <Link to={partyUrl} className={cardClassName} data-testid="party-card">
      {cardContent}
    </Link>
  );
}
