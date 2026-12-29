import { ChevronDown, ChevronRight } from 'lucide-react';
import { memo } from 'react';
import { Link } from 'react-router-dom';
import { formatDate } from '../../../utils/dateUtils';

// Event type matching the structure from useInitiatives
type Event = {
  OevId: string;
  DataFase: string | Date;
  Observacoes?: string;
  Responsavel?: string;
  Estado?: string;
  DataPrevista?: string;
  CodigoFase: string;
  Fase: string;
};

// Initiative type matching the parsed structure from useInitiatives
export type InitiativeData = {
  IniId: string;
  IniNr: string;
  IniTitulo: string;
  description: string;
  IniTipo: string;
  IniDescTipo?: string;
  IniEventos: (Event & { DataFase: Date })[];
  latestEvent: Event;
};

export interface InitiativeRowProps {
  initiative: InitiativeData;
  isExpanded: boolean;
  onToggle: (initiativeId: string) => void;
}

/**
 * Calculate duration in days between two dates
 */
export const calcularDuracao = (inicio: string, fim?: string): number => {
  const startDate = new Date(inicio);
  const endDate = fim ? new Date(fim) : new Date();
  const diffTime = Math.abs(endDate.getTime() - startDate.getTime());
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
};

export const days = (n: number) => `${n} ${n === 1 ? 'dia' : 'dias'}`;

/** The official name of the type comes with the data; the letter alone says nothing. */
export const typeName = (i: { IniTipo: string; IniDescTipo?: string }) =>
  i.IniDescTipo ?? (i.IniTipo === 'P' ? 'Proposta de Lei' : i.IniTipo);

/** Columns shared with the list header. On narrow screens the phase and title stack. */
export const ROW_GRID =
  'grid grid-cols-[1.25rem_minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-0.5 px-1 md:grid-cols-[1.25rem_7rem_13rem_minmax(0,1fr)_5rem]';

const toIso = (date: string | Date) => (typeof date === 'string' ? date : date.toISOString());

/**
 * InitiativeRow component - displays a single initiative row with expandable content
 * Supports both collapsed (summary) and expanded (detailed) states
 * Uses div-based layout for virtualization compatibility
 */
const InitiativeRow = memo(function InitiativeRow({
  initiative,
  isExpanded,
  onToggle,
}: InitiativeRowProps) {
  const duration = calcularDuracao(
    typeof initiative.IniEventos[0].DataFase === 'string'
      ? initiative.IniEventos[0].DataFase
      : initiative.IniEventos[0].DataFase.toISOString(),
    typeof initiative.latestEvent.DataFase === 'string'
      ? initiative.latestEvent.DataFase
      : (initiative.latestEvent.DataFase as Date).toISOString()
  );

  const hasVotingPhases = initiative.IniEventos.some((event) =>
    event.Fase.toLowerCase().includes('votação')
  );

  const votingEvents = initiative.IniEventos.filter((event) =>
    event.Fase.toLowerCase().includes('votação')
  );
  const Chevron = isExpanded ? ChevronDown : ChevronRight;

  return (
    // biome-ignore lint/a11y/useSemanticElements: rowgroup role required for virtualized table structure
    <div role="rowgroup">
      {/* Main Row */}
      {/* biome-ignore lint/a11y/useSemanticElements: row role for grid-based accessible table */}
      <div
        role="row"
        className={`${ROW_GRID} min-h-14 cursor-pointer content-center border-neutral-5 border-b py-2.5 hover:bg-neutral-3 focus-visible:-outline-offset-4`}
        onClick={() => onToggle(initiative.IniId)}
        tabIndex={0}
        onKeyDown={(e) => {
          // Enter on the «Detalhes» link must follow the link, not toggle the row.
          if (e.target !== e.currentTarget) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onToggle(initiative.IniId);
          }
        }}
        aria-expanded={isExpanded}
      >
        {/* biome-ignore lint/a11y/useSemanticElements: cell role for table consistency */}
        <div role="cell" className="self-start pt-0.5">
          <Chevron className="size-5" aria-hidden="true" />
        </div>
        {/* biome-ignore lint/a11y/useSemanticElements: rowheader role for table structure */}
        {/* biome-ignore lint/a11y/useFocusableInteractive: header of a read-only role="table"; nothing to activate */}
        <div role="rowheader" className="min-w-0 break-words font-bold">
          {initiative.IniNr}
        </div>
        {/* biome-ignore lint/a11y/useSemanticElements: cell role for table consistency */}
        <div role="cell" className="col-start-2 col-end-4 min-w-0 md:col-auto">
          <span className="break-words">{initiative.latestEvent.Fase?.trim()}</span>
          {(hasVotingPhases || duration > 180) && (
            <span className="flex flex-wrap gap-x-3 text-neutral-10 text-sm">
              {hasVotingPhases && <span title="Tem fases de votação">Com votação</span>}
              {duration > 180 && (
                <span title="Entre a primeira e a última fase registada">Mais de 180 dias</span>
              )}
            </span>
          )}
        </div>
        {/* biome-ignore lint/a11y/useSemanticElements: cell role for table consistency */}
        <div
          role="cell"
          className="col-start-2 col-end-4 min-w-0 break-words font-semibold text-lg leading-snug md:col-auto"
        >
          {initiative.IniTitulo}
        </div>
        {/* biome-ignore lint/a11y/useSemanticElements: cell role for table consistency */}
        <div
          role="cell"
          className="col-start-3 row-start-1 justify-self-end md:col-auto md:row-auto"
        >
          <Link
            to={`/initiatives/${initiative.IniId}/details`}
            className="link -my-2.5 inline-flex min-h-11 items-center text-sm"
            aria-label={`Detalhes da iniciativa ${initiative.IniTitulo}`}
            onClick={(e) => e.stopPropagation()}
          >
            Detalhes
          </Link>
        </div>
      </div>

      {/* Expanded Content Row */}
      {isExpanded && (
        // biome-ignore lint/a11y/useSemanticElements: row role for expanded content in table
        // biome-ignore lint/a11y/useFocusableInteractive: Expanded content doesn't need independent focus
        <div role="row" className="border-neutral-12 border-b">
          {/* biome-ignore lint/a11y/useSemanticElements: cell role for table consistency */}
          <div role="cell" className="flex flex-col gap-6 px-1 py-4 md:pl-9">
            {/* Description Section */}
            {initiative.description && (
              <div>
                <h2 className="mb-1 text-base">Descrição</h2>
                <p className="max-w-[75ch] break-words">{initiative.description}</p>
              </div>
            )}

            {/* Timeline Progress */}
            <div>
              <h2 className="mb-1 text-base">Progresso no tempo</h2>
              <p className="mb-2">{days(duration)} entre a primeira e a última fase registada</p>
              <ol>
                {initiative.IniEventos.map((event) => (
                  <li
                    key={event.OevId}
                    className="grid gap-x-4 border-neutral-5 border-t py-2 sm:grid-cols-[6.5rem_minmax(0,1fr)]"
                  >
                    <p className="text-neutral-10">{formatDate(toIso(event.DataFase))}</p>
                    <div className="min-w-0 break-words">
                      <p className="font-semibold">{event.Fase}</p>
                      {event.Observacoes && (
                        <p className="text-neutral-10 text-sm">{event.Observacoes}</p>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            {/* Voting Information */}
            {hasVotingPhases && (
              <div>
                <h2 className="mb-1 text-base">Informação de votação</h2>
                <p className="mb-2 text-neutral-10 text-sm">Fases de votação</p>
                <ul>
                  {votingEvents.map((event) => (
                    <li
                      key={event.OevId}
                      className="grid gap-x-4 border-neutral-5 border-t py-2 sm:grid-cols-[6.5rem_minmax(0,1fr)]"
                    >
                      <p className="text-neutral-10">{formatDate(toIso(event.DataFase))}</p>
                      <div className="min-w-0 break-words">
                        <p className="font-semibold">{event.Fase}</p>
                        {event.Observacoes && (
                          <p className="text-neutral-10 text-sm">{event.Observacoes}</p>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Basic Information Grid */}
            <div className="grid grid-cols-2 gap-4 border-neutral-5 border-t pt-3 md:grid-cols-3">
              <div>
                <h2 className="text-neutral-10 text-sm">Tipo</h2>
                <p>{typeName(initiative)}</p>
              </div>
              <div>
                <h2 className="text-neutral-10 text-sm">Última fase registada</h2>
                <p>{formatDate(toIso(initiative.latestEvent.DataFase))}</p>
              </div>
              {initiative.latestEvent.Responsavel && (
                <div className="min-w-0 break-words">
                  <h2 className="text-neutral-10 text-sm">Responsável atual</h2>
                  <p>{initiative.latestEvent.Responsavel}</p>
                </div>
              )}
            </div>

            {/* Latest Observations */}
            {initiative.latestEvent.Observacoes && (
              <div>
                <h2 className="mb-1 text-base">Últimas observações</h2>
                <p className="max-w-[75ch] break-words">{initiative.latestEvent.Observacoes}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
});

export default InitiativeRow;
