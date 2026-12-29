import { memo } from 'react';
import { Link } from 'react-router-dom';
import { getPartyBadgeBackground } from '../../lib/colors';
import type { DeputyListItem } from '../../lib/deputyIndicators';
import { DeputyIndicators } from './DeputyIndicators';

interface DeputyCardProps {
  deputy: DeputyListItem;
}

export const DeputyCard = memo(function DeputyCard({ deputy }: DeputyCardProps) {
  return (
    <Link
      to={`/deputado/${deputy.id}`}
      data-testid="deputy-card"
      className="flex items-center gap-4 p-4 bg-neutral-1 rounded-lg shadow-sm border border-neutral-5 hover:shadow-md hover:border-accent-7 transition-all"
    >
      {/* Photo */}
      <div className="flex-shrink-0">
        {deputy.photo_url ? (
          <img
            src={deputy.photo_url}
            alt={deputy.short_name}
            loading="lazy"
            className="w-16 h-16 rounded-full object-cover bg-neutral-4"
            onError={(e) => {
              (e.target as HTMLImageElement).src = '/placeholder-avatar.svg';
            }}
          />
        ) : (
          <div className="w-16 h-16 rounded-full bg-neutral-5 flex items-center justify-center">
            <span className="text-neutral-9 text-xl">?</span>
          </div>
        )}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <h3 className="font-semibold text-neutral-12 truncate">{deputy.short_name}</h3>
        <div className="flex items-center gap-2 text-sm text-neutral-11">
          {deputy.party_acronym && (
            <span
              className="px-2 py-0.5 rounded-full text-xs font-medium"
              style={{
                backgroundColor: getPartyBadgeBackground(deputy.party_color),
                color: deputy.party_color || 'var(--color-neutral-11)',
              }}
            >
              {deputy.party_acronym}
            </span>
          )}
          {deputy.district_name && <span className="text-neutral-11">{deputy.district_name}</span>}
        </div>
      </div>

      <DeputyIndicators deputy={deputy} className="flex-shrink-0" />
    </Link>
  );
});
