import { memo } from 'react';
import { ListRow } from '@/components/ListPage';
import {
  type InitiativeRecord,
  initiativeOfficialUrl,
  initiativeTypeLabel,
} from '@/services/initiatives/initiatives';
import { formatDate } from '@/utils/dateUtils';

export interface InitiativeRowProps {
  initiative: InitiativeRecord;
  /** Theme ids of this initiative, when it has been classified. */
  themes?: readonly string[];
}

/**
 * One initiative in the list. The title opens the page of the initiative, which has the
 * votes, the authors and the path; the row keeps what tells one initiative from another.
 */
const InitiativeRow = memo(function InitiativeRow({ initiative, themes }: InitiativeRowProps) {
  const votes = initiative.party_votes;

  return (
    <ListRow
      data-testid="initiative-row"
      title={initiative.title}
      to={`/initiatives/${encodeURIComponent(initiative.external_id)}/details`}
      date={
        initiative.submitted_at ? formatDate(initiative.submitted_at) : 'data de entrada: sem dados'
      }
      kind={`${initiativeTypeLabel(initiative)}${initiative.number ? ` n.º ${initiative.number}` : ''}`}
      state={initiative.status?.trim() || 'fase: sem dados'}
      themes={themes}
    >
      <p className="mt-1 flex flex-wrap items-center gap-x-4 text-sm">
        {votes.length > 0 && (
          <span>
            {votes.length === 1 ? '1 votação registada' : `${votes.length} votações registadas`}
          </span>
        )}
        <a
          href={initiativeOfficialUrl(initiative)}
          target="_blank"
          rel="noopener noreferrer"
          className="link inline-flex min-h-10 items-center"
        >
          Ver no parlamento.pt
          <span className="sr-only">: {initiative.title}</span>
        </a>
      </p>
    </ListRow>
  );
});

export default InitiativeRow;
