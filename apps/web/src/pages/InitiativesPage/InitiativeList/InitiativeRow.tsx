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

const toIso = (date: string | Date) => (typeof date === 'string' ? date : date.toISOString());

/**
 * InitiativeRow component - displays a single initiative row with expandable content
 * Supports both collapsed (summary) and expanded (detailed) states
 * The title is the button that opens it; its click area covers the whole row.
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
  const panelId = `iniciativa-${initiative.IniId}`;
  const Chevron = isExpanded ? ChevronDown : ChevronRight;

  return (
    <div>
      <div className="relative grid min-h-14 grid-cols-[1.25rem_minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-0.5 border-neutral-5 border-b px-1 py-2.5 hover:bg-neutral-3 md:grid-cols-[1.25rem_15rem_minmax(0,1fr)_5rem]">
        <h2 className="col-start-2 col-end-4 row-start-2 min-w-0 text-lg leading-snug md:col-start-3 md:col-end-4 md:row-start-1">
          <button
            type="button"
            aria-expanded={isExpanded}
            aria-controls={isExpanded ? panelId : undefined}
            onClick={() => onToggle(initiative.IniId)}
            className="w-full cursor-pointer break-words text-left font-semibold after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-current focus-visible:after:-outline-offset-4"
          >
            {initiative.IniTitulo}
          </button>
        </h2>
        <Chevron className="col-start-1 row-start-1 size-5 self-start" aria-hidden="true" />
        <div className="col-start-2 row-start-1 min-w-0 break-words text-sm">
          <p className="font-bold">
            {typeName(initiative)} n.º {initiative.IniNr}
          </p>
          <p>{initiative.latestEvent.Fase?.trim()}</p>
          {(hasVotingPhases || duration > 180) && (
            <p className="flex flex-wrap gap-x-3 text-neutral-10">
              {hasVotingPhases && <span title="Tem fases de votação">Com votação</span>}
              {duration > 180 && (
                <span title="Entre a primeira e a última fase registada">Mais de 180 dias</span>
              )}
            </p>
          )}
        </div>
        <Link
          to={`/initiatives/${initiative.IniId}/details`}
          className="link relative z-1 col-start-3 row-start-1 -my-2.5 inline-flex min-h-11 items-center justify-self-end text-sm md:col-start-4"
          aria-label={`Detalhes da iniciativa ${initiative.IniTitulo}`}
        >
          Detalhes
        </Link>
      </div>

      {isExpanded && (
        <div
          id={panelId}
          className="flex flex-col gap-6 border-neutral-12 border-b px-1 py-4 md:pl-9"
        >
          {/* Description Section */}
          {initiative.description && (
            <div>
              <h3 className="mb-1 text-base">Descrição</h3>
              <p className="max-w-[75ch] break-words">{initiative.description}</p>
            </div>
          )}

          {/* Timeline Progress */}
          <div>
            <h3 className="mb-1 text-base">Progresso no tempo</h3>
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
              <h3 className="mb-1 text-base">Informação de votação</h3>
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

          <dl className="grid grid-cols-2 gap-4 border-neutral-5 border-t pt-3 md:grid-cols-3">
            <div>
              <dt className="text-neutral-10 text-sm">Tipo</dt>
              <dd>{typeName(initiative)}</dd>
            </div>
            <div>
              <dt className="text-neutral-10 text-sm">Data da última fase registada</dt>
              <dd>{formatDate(toIso(initiative.latestEvent.DataFase))}</dd>
            </div>
            {initiative.latestEvent.Responsavel && (
              <div className="min-w-0 break-words">
                <dt className="text-neutral-10 text-sm">Responsável atual</dt>
                <dd>{initiative.latestEvent.Responsavel}</dd>
              </div>
            )}
          </dl>

          {/* Latest Observations */}
          {initiative.latestEvent.Observacoes && (
            <div>
              <h3 className="mb-1 text-base">Últimas observações</h3>
              <p className="max-w-[75ch] break-words">{initiative.latestEvent.Observacoes}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
});

export default InitiativeRow;
