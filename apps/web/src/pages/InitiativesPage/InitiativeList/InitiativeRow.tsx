import { ChevronDown, ChevronRight } from 'lucide-react';
import { memo } from 'react';
import { Link } from 'react-router-dom';
import { legislatureToRoman } from 'shared';
import { VoteOutcome } from '@/components/Votes/VoteOutcome';
import {
  type InitiativeRecord,
  initiativeOfficialUrl,
  initiativeTypeLabel,
} from '@/services/initiatives/initiatives';
import { formatDate } from '@/utils/dateUtils';

export interface InitiativeRowProps {
  initiative: InitiativeRecord;
  isExpanded: boolean;
  onToggle: (initiativeId: string) => void;
}

/**
 * InitiativeRow displays one initiative from the database with an expandable
 * summary panel. The title is the button that opens it; its click area covers
 * the whole row while keeping the "Detalhes" link separate.
 */
const InitiativeRow = memo(function InitiativeRow({
  initiative,
  isExpanded,
  onToggle,
}: InitiativeRowProps) {
  const typeLabel = initiativeTypeLabel(initiative);
  const votes = initiative.party_votes;
  const panelId = `iniciativa-${initiative.id}`;
  const Chevron = isExpanded ? ChevronDown : ChevronRight;
  const statusLabel = initiative.status?.trim() || 'sem dados';
  const submittedLabel = initiative.submitted_at
    ? formatDate(initiative.submitted_at)
    : 'sem dados';
  const legislatureRoman = legislatureToRoman(initiative.legislature);
  const detailPath = `/initiatives/${encodeURIComponent(initiative.external_id)}/details`;

  return (
    <div>
      <div className="relative grid min-h-14 grid-cols-[1.25rem_minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-0.5 border-neutral-5 border-b px-1 py-2.5 hover:bg-neutral-3 md:grid-cols-[1.25rem_15rem_minmax(0,1fr)_5rem]">
        <h2 className="col-start-2 col-end-4 row-start-2 min-w-0 text-lg leading-snug md:col-start-3 md:col-end-4 md:row-start-1">
          <button
            type="button"
            aria-expanded={isExpanded}
            aria-controls={isExpanded ? panelId : undefined}
            onClick={() => onToggle(initiative.id)}
            className="w-full cursor-pointer break-words text-left font-semibold after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-current focus-visible:after:-outline-offset-4"
          >
            {initiative.title}
          </button>
        </h2>
        <Chevron className="col-start-1 row-start-1 size-5 self-start" aria-hidden="true" />
        <div className="col-start-2 row-start-1 min-w-0 break-words text-sm">
          <p className="font-bold">
            {typeLabel}
            {initiative.number ? ` n.º ${initiative.number}` : ''}
          </p>
          <p>{statusLabel}</p>
          {(initiative.submitted_at || votes.length > 0) && (
            <p className="flex flex-wrap gap-x-3 text-neutral-10">
              {initiative.submitted_at && <span>{formatDate(initiative.submitted_at)}</span>}
              {votes.length > 0 && (
                <span>
                  {votes.length === 1
                    ? '1 votação registada'
                    : `${votes.length} votações registadas`}
                </span>
              )}
            </p>
          )}
        </div>
        <Link
          to={detailPath}
          className="link relative z-1 col-start-3 row-start-1 -my-2.5 inline-flex min-h-11 items-center justify-self-end text-sm md:col-start-4"
          aria-label={`Detalhes da iniciativa ${initiative.title}`}
        >
          Detalhes
        </Link>
      </div>

      {isExpanded && (
        <div
          id={panelId}
          className="flex flex-col gap-6 border-neutral-12 border-b px-1 py-4 md:pl-9"
        >
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="min-w-0 break-words">
              <dt className="text-neutral-10 text-sm">Tipo</dt>
              <dd>{typeLabel}</dd>
            </div>
            <div className="min-w-0 break-words">
              <dt className="text-neutral-10 text-sm">Última fase registada</dt>
              <dd>{statusLabel}</dd>
            </div>
            <div>
              <dt className="text-neutral-10 text-sm">Data de entrada</dt>
              <dd>{submittedLabel}</dd>
            </div>
            <div>
              <dt className="text-neutral-10 text-sm">Legislatura</dt>
              <dd>{legislatureRoman} Legislatura</dd>
            </div>
          </dl>

          {votes.length > 0 && (
            <div>
              <h3 className="mb-1 text-base">Votações registadas</h3>
              <p className="mb-2 text-neutral-10 text-sm">
                Os votos são registados por grupo parlamentar; o voto individual de cada deputado só
                é público em votações nominais.
              </p>
              <ul>
                {votes.map((vote) => (
                  <li
                    key={vote.id}
                    className="grid gap-x-4 gap-y-1 border-neutral-5 border-t py-3 sm:grid-cols-[6.5rem_minmax(0,1fr)]"
                  >
                    <p className="text-neutral-10 tabular-nums">{formatDate(vote.voted_at)}</p>
                    <VoteOutcome vote={vote} />
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <a
              href={initiativeOfficialUrl(initiative)}
              target="_blank"
              rel="noopener noreferrer"
              className="link inline-flex min-h-11 items-center text-sm"
            >
              Ver no parlamento.pt
              <span className="sr-only">: {initiative.title}</span>
            </a>
          </div>
        </div>
      )}
    </div>
  );
});

export default InitiativeRow;
