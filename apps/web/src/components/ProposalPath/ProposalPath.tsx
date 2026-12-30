import { Link } from 'react-router-dom';
import { DecreeStepsSource } from '@/components/Decrees/DecreeStepsSection';
import { DecreeChainLinks } from '@/components/Decrees/DecreeTimeline';
import { Section } from '@/components/layout';
import { AGENDA_OPEN_DATA_URL } from '@/services/agenda/agenda';
import {
  type DecreeProcess,
  decreeLabel,
  decreeStateLabel,
  hasDiplomaRecord,
  INITIATIVES_OPEN_DATA_URL,
  missingStepNames,
} from '@/services/decrees/decrees';
import { useDecreeSummary } from '@/services/decrees/useDecrees';
import {
  DIPLOMAS_OPEN_DATA_URL,
  diplomaPath,
  formatDurationDays,
  initiativeDetailsPath,
} from '@/services/diplomas/diplomas';
import { PETITIONS_OPEN_DATA_URL } from '@/services/petitions/petitions';
import {
  PATH_ORDER_NOTE,
  type PathGroup,
  type PathStep,
} from '@/services/proposalPath/proposalPath';
import {
  type UseProposalPathInput,
  useProposalPath,
} from '@/services/proposalPath/useProposalPath';
import { useVoteParties } from '@/services/votes/useRecentVotes';
import { officialUrl } from '@/services/votes/votes';
import { formatDate } from '@/utils/dateUtils';
import { Timeline } from './Timeline';
import { VoteSides } from './VoteSides';

/** With more initiatives than this, the rest open on request. */
export const OPEN_GROUPS = 3;

export interface ProposalPathProps extends UseProposalPathInput {
  /** Said when the official record links this page to no initiative. */
  emptyText: string;
  /** Said where the steps after the vote would be, when the file has none for this act. */
  noDecreeText?: string;
}

function intervalLabel(days: number): string {
  return days === 0
    ? 'no mesmo dia do passo anterior'
    : `${formatDurationDays(days)} depois do passo anterior`;
}

function StepBody({ step, parties }: { step: PathStep; parties: string[] | undefined }) {
  return (
    <>
      {step.details.map((line) => (
        <p key={line} className="text-neutral-10 text-sm">
          {line}
        </p>
      ))}
      {step.upcoming && (
        <p className="text-neutral-10 text-sm">Data futura, como consta na agenda oficial.</p>
      )}
      {step.vote && !step.current && (
        <div className="mt-1 text-sm">
          <VoteSides vote={step.vote} parties={parties} />
        </div>
      )}
      {step.links.length > 0 && (
        <ul className="flex flex-wrap gap-x-5 text-sm">
          {step.links.map((link) => (
            <li key={link.href}>
              <a
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className="link inline-flex min-h-9 items-center"
              >
                {link.label}
                <span className="sr-only">
                  : {step.label}
                  {step.date ? `, ${formatDate(step.date)}` : ''}
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function StepTitle({ step }: { step: PathStep }) {
  if (step.current) {
    return (
      <>
        {step.label}{' '}
        <span className="type-narrow ml-1 border border-neutral-12 px-1.5 text-sm">
          Esta página
        </span>
      </>
    );
  }
  if (!step.to) return <>{step.label}</>;
  return (
    <Link to={step.to} className="link">
      {step.label}
      {step.date && <span className="sr-only">, {formatDate(step.date)}</span>}
    </Link>
  );
}

/** What the file says of one decree as a whole; its dated steps are in the list above. */
function DecreeFacts({
  decree,
  currentPath,
  loose,
}: {
  decree: DecreeProcess;
  currentPath?: string;
  /** The decree is of initiatives other than the ones listed on this page. */
  loose: boolean;
}) {
  const label = decreeLabel(decree);
  const recordPath = hasDiplomaRecord(decree.decree_external_id)
    ? diplomaPath(decree.decree_external_id)
    : null;
  const missing = missingStepNames(decree);

  return (
    <div data-testid="path-decree" className="mt-3 border-neutral-5 border-t pt-3 text-sm">
      <p className="font-semibold">
        {recordPath && recordPath !== currentPath ? (
          <Link to={recordPath} className="link">
            {label}
          </Link>
        ) : (
          label
        )}
        : <span data-testid="decree-state">{decreeStateLabel(decree)}</span>
      </p>
      {decree.steps.length === 0 && (
        <p className="text-neutral-10">Passos depois da votação: sem dados.</p>
      )}
      {missing.length > 0 && (
        <p className="text-neutral-10" data-testid="decree-missing-steps">
          Sem dados no ficheiro oficial para: {missing.join(', ')}.
        </p>
      )}
      {loose && decree.initiative_external_ids.length > 0 && (
        <ul className="flex flex-wrap gap-x-5">
          {decree.initiative_external_ids.map((id) => (
            <li key={id}>
              <a
                href={officialUrl(id)}
                target="_blank"
                rel="noopener noreferrer"
                className="link inline-flex min-h-9 items-center"
              >
                Iniciativa {id} no parlamento.pt
              </a>
            </li>
          ))}
        </ul>
      )}
      <DecreeChainLinks decree={decree} />
    </div>
  );
}

function PathGroupBlock({
  group,
  headed,
  parties,
  currentPath,
}: {
  group: PathGroup;
  headed: boolean;
  parties: string[] | undefined;
  currentPath?: string;
}) {
  const { initiative } = group;

  return (
    <div data-testid="path-group" className="py-4 first:pt-0">
      {headed && (
        <div className="mb-3">
          <h3 className="break-words text-lg leading-snug">
            {initiative
              ? initiative.title
              : 'Sem ligação a uma iniciativa desta página no registo oficial'}
          </h3>
          {initiative?.known && (
            <p className="text-neutral-10 text-sm">
              {initiative.typeLabel}
              {initiative.number ? ` n.º ${initiative.number}` : ''}. Última fase registada:{' '}
              {initiative.status ?? 'sem dados'}.
            </p>
          )}
          {initiative && !initiative.known && (
            <p className="text-neutral-10 text-sm">
              Sem registo desta iniciativa nos nossos dados.{' '}
              <a
                href={initiative.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="link"
              >
                Ver no parlamento.pt
                <span className="sr-only">: {initiative.title}</span>
              </a>
            </p>
          )}
        </div>
      )}

      {group.steps.length > 0 ? (
        <Timeline
          data-testid="path-steps"
          aria-label={initiative ? `Passos de: ${initiative.title}` : 'Passos sem iniciativa'}
          entries={group.steps.map((step) => ({
            key: step.key,
            date: step.date,
            dateNote: step.daysSincePrevious !== null && intervalLabel(step.daysSincePrevious),
            current: step.current,
            title: <StepTitle step={step} />,
            children: <StepBody step={step} parties={parties} />,
          }))}
        />
      ) : (
        <p className="text-neutral-10 text-sm">Sem passos com data no registo oficial.</p>
      )}

      {group.onlyEntry && initiative && (
        <p className="mt-3 max-w-[65ch] text-neutral-10 text-sm" data-testid="path-only-entry">
          Sem mais passos registados depois da entrada. Consulta o registo completo no{' '}
          <a
            href={initiative.officialUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="link"
          >
            parlamento.pt
          </a>
          .
        </p>
      )}

      {group.decrees.map((decree) => (
        <DecreeFacts
          key={decree.decree_key}
          decree={decree}
          currentPath={currentPath}
          loose={initiative === null}
        />
      ))}
    </div>
  );
}

/** Asks for the data date of the decree steps only when there is a decree to show. */
function DecreeNote() {
  const { data: summary } = useDecreeSummary();
  return (
    <p>
      O estado é de cada decreto, não da iniciativa. O ficheiro não indica o tipo de veto; quando o
      registo do veto refere um acórdão do Tribunal Constitucional, mostramos essa referência tal
      como está escrita. <DecreeStepsSource lastSyncedAt={summary?.last_synced_at} />
    </p>
  );
}

const SOURCES = [
  { href: INITIATIVES_OPEN_DATA_URL, label: 'Iniciativas' },
  { href: DIPLOMAS_OPEN_DATA_URL, label: 'Diplomas Aprovados' },
  { href: PETITIONS_OPEN_DATA_URL, label: 'Petições' },
  { href: AGENDA_OPEN_DATA_URL, label: 'Agenda' },
];

/**
 * "O percurso desta proposta": the same block on the page of an initiative, of
 * a vote, of a diploma and of a petition. One list per initiative, in the
 * order of the official record, with the step of the page being read marked.
 */
export function ProposalPath({ emptyText, noDecreeText, ...input }: ProposalPathProps) {
  const { groups, isLoading, failed, hasDecrees } = useProposalPath(input);
  const hasVotes = groups.some((group) => group.steps.some((step) => step.kind === 'vote'));
  const { data: parties } = useVoteParties(hasVotes);
  const saysNoDecree =
    Boolean(noDecreeText) && !hasDecrees && !isLoading && !failed.includes('passos do decreto');

  // The page of an initiative already names it in its title.
  const ownInitiative =
    groups.length === 1 &&
    groups[0]?.initiative &&
    input.currentPath === initiativeDetailsPath(groups[0].initiative.external_id);
  const open = groups.slice(0, OPEN_GROUPS);
  const rest = groups.slice(OPEN_GROUPS);
  const renderGroup = (group: PathGroup) => (
    <PathGroupBlock
      key={group.key}
      group={group}
      headed={!ownInitiative}
      parties={parties}
      currentPath={input.currentPath}
    />
  );

  return (
    <Section
      id="percurso"
      title="O percurso desta proposta"
      note="Os passos com data que o registo oficial tem, do mais antigo para o mais recente. Um passo sem registo não aparece, e não indicamos o que vem a seguir."
    >
      <div data-testid="proposal-path">
        {failed.length > 0 && (
          <p role="status" data-testid="path-incomplete" className="mb-4 font-semibold text-sm">
            Não foi possível carregar: {failed.join(', ')}. O percurso pode estar incompleto.
          </p>
        )}

        {groups.length > 0 ? (
          <div className="divide-y-2 divide-neutral-12">
            {open.map(renderGroup)}
            {rest.length > 0 && (
              <details className="py-2" data-testid="path-more-groups">
                <summary className="link inline-flex min-h-11 cursor-pointer items-center font-semibold">
                  {rest.length === 1
                    ? 'Ver o percurso de mais 1 iniciativa'
                    : `Ver o percurso de mais ${rest.length} iniciativas`}
                </summary>
                <div className="divide-y-2 divide-neutral-12">{rest.map(renderGroup)}</div>
              </details>
            )}
          </div>
        ) : (
          !isLoading && <p className="max-w-[65ch] text-neutral-10">{emptyText}</p>
        )}

        {saysNoDecree && (
          <p className="mt-3 max-w-[65ch] text-sm" data-testid="path-no-decree">
            Passos depois da votação: {noDecreeText}
          </p>
        )}

        {isLoading && (
          <p role="status" className="mt-3 text-neutral-10 text-sm">
            A carregar mais passos…
          </p>
        )}

        <div className="mt-4 max-w-[75ch] space-y-1 border-neutral-5 border-t pt-3 text-neutral-10 text-sm">
          <p>
            {PATH_ORDER_NOTE}
            {groups.length > 1 && ' As iniciativas estão pela ordem do registo oficial.'}
          </p>
          {hasVotes && (
            <p>
              Os votos são registados por grupo parlamentar; o voto individual de cada deputado só é
              público em votações nominais.
            </p>
          )}
          {(hasDecrees || saysNoDecree) && <DecreeNote />}
          <p>
            Fonte: dados abertos da Assembleia da República no parlamento.pt (
            {SOURCES.map((source, index) => (
              <span key={source.href}>
                {index > 0 && ', '}
                <a href={source.href} target="_blank" rel="noopener noreferrer" className="link">
                  {source.label}
                </a>
              </span>
            ))}
            ).
          </p>
        </div>
      </div>
    </Section>
  );
}

export default ProposalPath;
