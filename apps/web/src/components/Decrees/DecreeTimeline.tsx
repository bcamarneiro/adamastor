import { Link } from 'react-router-dom';
import {
  type DecreeProcess,
  decreeLabel,
  decreeStateLabel,
  hasDiplomaRecord,
  missingStepNames,
  stepDescription,
  stepsWithIntervals,
} from '@/services/decrees/decrees';
import {
  diplomaPath,
  formatDurationDays,
  initiativeDetailsPath,
} from '@/services/diplomas/diplomas';
import { officialUrl } from '@/services/votes/votes';
import { formatDate } from '@/utils/dateUtils';

interface DecreeTimelineProps {
  decree: DecreeProcess;
  /** The level of the decree's own heading, under the section that holds it. */
  heading?: 'h3' | 'h4';
  /** The page already is this diploma record: its name is not a link. */
  currentDiplomaId?: string;
  /** The page already is this initiative: only the official link is shown. */
  currentInitiativeId?: string;
  /** In a list of decrees the steps stay closed until asked for. */
  collapsed?: boolean;
}

function intervalLabel(days: number): string {
  return days === 0
    ? 'no mesmo dia do passo anterior'
    : `${formatDurationDays(days)} depois do passo anterior`;
}

/**
 * The dated steps of one decree after Parliament approved it, as the
 * initiatives dataset records them. Nothing is filled in: a phase the file
 * does not have is named as "sem dados".
 */
export function DecreeTimeline({
  decree,
  heading: Heading = 'h3',
  currentDiplomaId,
  currentInitiativeId,
  collapsed = false,
}: DecreeTimelineProps) {
  const label = decreeLabel(decree);
  const steps = stepsWithIntervals(decree.steps);
  const missing = missingStepNames(decree);
  const linksToRecord =
    hasDiplomaRecord(decree.decree_external_id) && decree.decree_external_id !== currentDiplomaId;

  const stepsBlock = (
    <>
      {steps.length > 0 ? (
        <ol className="mt-3">
          {steps.map((step) => (
            <li
              key={`${step.code}-${step.date}`}
              className="grid gap-x-6 gap-y-1 border-neutral-5 border-t py-3 sm:grid-cols-[9rem_minmax(0,1fr)]"
            >
              <div className="type-narrow text-neutral-10 text-sm">
                <p className="font-bold text-neutral-12">{formatDate(step.date)}</p>
                {step.daysSincePrevious !== null && <p>{intervalLabel(step.daysSincePrevious)}</p>}
              </div>
              <div className="min-w-0 break-words">
                <p className="font-semibold">{step.phase}</p>
                <p className="text-neutral-10 text-sm">{stepDescription(step)}</p>
                {step.vote_result && (
                  <p className="text-sm">Resultado da votação: {step.vote_result}</p>
                )}
                {step.court_ruling && (
                  <p className="text-sm">O registo refere: {step.court_ruling}</p>
                )}
                {step.url && (
                  <a
                    href={step.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="link inline-flex min-h-9 items-center text-sm"
                  >
                    Ver no Diário da Assembleia da República
                    <span className="sr-only">
                      : {step.phase}, {label}
                    </span>
                  </a>
                )}
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-3 text-neutral-10 text-sm">Passos depois da votação: sem dados.</p>
      )}

      {missing.length > 0 && (
        <p className="mt-2 text-neutral-10 text-sm" data-testid="decree-missing-steps">
          Sem dados no ficheiro oficial para: {missing.join(', ')}.
        </p>
      )}
    </>
  );

  return (
    <article data-testid="decree-process" className="border-neutral-12 border-t-2 py-5">
      <Heading tabIndex={-1} className="break-words text-lg leading-snug">
        {linksToRecord ? (
          <Link to={diplomaPath(decree.decree_external_id as string)} className="link">
            {label}
          </Link>
        ) : (
          label
        )}
      </Heading>
      {decree.title && <p className="mt-1 max-w-[65ch] break-words text-sm">{decree.title}</p>}
      <p className="type-narrow mt-1 font-semibold text-sm" data-testid="decree-state">
        {decreeStateLabel(decree)}
      </p>

      {(decree.previous_decree_key || decree.next_decree_key) && (
        <p className="mt-1 text-neutral-10 text-sm">
          {decree.previous_decree_key &&
            (hasDiplomaRecord(decree.previous_decree_key) ? (
              <>
                Aprovado depois do veto de outro decreto:{' '}
                <Link to={diplomaPath(decree.previous_decree_key)} className="link">
                  ver o decreto vetado
                  <span className="sr-only"> antes de {label}</span>
                </Link>
                .{' '}
              </>
            ) : (
              'Aprovado depois do veto de outro decreto. '
            ))}
          {decree.next_decree_key &&
            (hasDiplomaRecord(decree.next_decree_key) ? (
              <>
                Depois do veto foi aprovado outro decreto:{' '}
                <Link to={diplomaPath(decree.next_decree_key)} className="link">
                  ver o novo decreto
                  <span className="sr-only"> que se seguiu a {label}</span>
                </Link>
                .
              </>
            ) : (
              'Depois do veto foi aprovado outro decreto.'
            ))}
        </p>
      )}

      {collapsed && steps.length > 0 ? (
        <details className="mt-1">
          <summary className="link inline-flex min-h-11 cursor-pointer items-center font-semibold text-sm">
            {steps.length === 1 ? 'Ver o passo' : `Ver os ${steps.length} passos`}
            <span className="sr-only"> de {label}</span>
          </summary>
          {stepsBlock}
        </details>
      ) : (
        stepsBlock
      )}

      {decree.initiative_external_ids.length > 0 ? (
        <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
          {decree.initiative_external_ids.map((id) => (
            <li key={id} className="flex flex-wrap gap-x-4">
              {id !== currentInitiativeId && (
                <Link
                  to={initiativeDetailsPath(id)}
                  className="link inline-flex min-h-9 items-center"
                >
                  Ver iniciativa {id}
                  <span className="sr-only"> de {label}</span>
                </Link>
              )}
              <a
                href={officialUrl(id)}
                target="_blank"
                rel="noopener noreferrer"
                className="link inline-flex min-h-9 items-center"
              >
                Iniciativa {id} no parlamento.pt
                <span className="sr-only"> ({label})</span>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-neutral-10 text-sm">Iniciativa de origem: sem dados.</p>
      )}
    </article>
  );
}

export default DecreeTimeline;
