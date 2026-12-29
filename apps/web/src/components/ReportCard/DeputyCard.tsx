import { memo } from 'react';
import { Link } from 'react-router-dom';
import { PartyMark } from '@/components/PartyMark';
import type { DeputyListItem } from '../../lib/deputyIndicators';
import { DeputyIndicators } from './DeputyIndicators';

interface DeputyCardProps {
  deputy: DeputyListItem;
}

/** A deputy with a face, for the lists of one constituency or one party. */
export const DeputyCard = memo(function DeputyCard({ deputy }: DeputyCardProps) {
  return (
    <Link
      to={`/deputado/${deputy.id}`}
      data-testid="deputy-card"
      className="type-narrow flex break-inside-avoid flex-wrap items-center gap-3 py-2 leading-tight hover:bg-yellow hover:text-ink"
    >
      <img
        src={deputy.photo_url || '/placeholder-avatar.svg'}
        alt=""
        loading="lazy"
        className="h-16 w-13 shrink-0 bg-neutral-4 object-cover object-top"
        onError={(e) => {
          (e.target as HTMLImageElement).src = '/placeholder-avatar.svg';
        }}
      />
      <div className="flex min-w-28 flex-1 items-baseline gap-2">
        <div className="min-w-0">
          <h3 className="text-lg leading-tight">{deputy.short_name}</h3>
          <div className="flex flex-wrap gap-x-2 text-sm">
            <PartyMark acronym={deputy.party_acronym} color={deputy.party_color} />
            {deputy.district_name && <span>{deputy.district_name}</span>}
          </div>
        </div>
        <span className="leader max-sm:hidden" />
      </div>
      <DeputyIndicators deputy={deputy} className="ml-auto" />
    </Link>
  );
});
