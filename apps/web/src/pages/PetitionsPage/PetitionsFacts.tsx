import { CURRENT_LEGISLATURE_LABEL } from 'shared';
import { Section } from '@/components/layout';
import { formatPortugueseDate } from '@/services/freshness/freshness';
import {
  formatDurationDays,
  formatSignatures,
  PETITIONS_OPEN_DATA_URL,
  type PetitionFacts,
} from '@/services/petitions';

interface PetitionsFactsProps {
  facts: PetitionFacts | null;
  dataDate: string | null;
  isLoading: boolean;
}

function formatDataDate(iso: string | null): string {
  if (!iso) return 'sem dados';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'sem dados';
  return formatPortugueseDate(parsed);
}

export function PetitionsFacts({ facts, dataDate, isLoading }: PetitionsFactsProps) {
  const formattedDate = formatDataDate(dataDate);

  return (
    <Section
      title="Em números"
      className="mt-12"
      note={
        <>
          Âmbito: {CURRENT_LEGISLATURE_LABEL}. Dados atualizados a {formattedDate}. Fonte:{' '}
          <a
            href={PETITIONS_OPEN_DATA_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="link"
          >
            parlamento.pt (Dados Abertos — Petições)
          </a>
          .
        </>
      }
    >
      {isLoading ? (
        <p className="text-neutral-10 text-sm">A carregar resumo…</p>
      ) : (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <dl className="grid gap-6 sm:grid-cols-2 lg:grid-cols-1">
            <div>
              <dt className="text-neutral-10 text-sm">Petições entradas</dt>
              <dd className="mt-1">
                <span
                  data-testid="petitions-total"
                  className="type-narrow block font-bold text-3xl leading-none"
                >
                  {facts ? formatSignatures(facts.total) : 'sem dados'}
                </span>
                <span className="mt-1 block text-neutral-10 text-sm">
                  Registadas na {CURRENT_LEGISLATURE_LABEL}.
                </span>
              </dd>
            </div>

            <div>
              <dt className="text-neutral-10 text-sm">Mediana da entrada ao arquivo</dt>
              <dd className="mt-1">
                <span
                  data-testid="petitions-median-days"
                  className="type-narrow block font-bold text-3xl leading-none"
                >
                  {facts ? formatDurationDays(facts.medianDaysToArchive) : 'sem dados'}
                </span>
                <span className="mt-1 block text-neutral-10 text-sm">
                  {facts && facts.archivedWithDatesCount > 0
                    ? `Calculada nas ${formatSignatures(facts.archivedWithDatesCount)} petições com data de entrada e data de arquivo em comissão.`
                    : 'Sem petições com data de entrada e data de arquivo registadas.'}
                </span>
              </dd>
            </div>
          </dl>

          <div>
            <h3 className="text-base">Por estado</h3>
            <p className="mt-0.5 text-neutral-10 text-sm">
              Estados publicados pela Assembleia da República, ordenados por fase de tramitação.
            </p>
            {facts && facts.byStatus.length > 0 ? (
              <ul className="mt-3 border-neutral-5 border-t">
                {facts.byStatus.map(({ status, count }) => (
                  <li
                    key={status}
                    className="type-narrow flex flex-wrap items-baseline justify-between gap-x-3 border-neutral-5 border-b py-2"
                  >
                    <span className="min-w-0 font-semibold">{status}</span>
                    <span className="leader max-sm:hidden" aria-hidden="true" />
                    <span className="shrink-0 font-bold text-lg">{formatSignatures(count)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-neutral-10">sem dados</p>
            )}
          </div>
        </div>
      )}
    </Section>
  );
}
