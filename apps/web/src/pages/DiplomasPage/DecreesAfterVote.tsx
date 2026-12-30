import { useEffect, useRef } from 'react';
import { DecreeStepsSource } from '@/components/Decrees/DecreeStepsSection';
import { DecreeTimeline } from '@/components/Decrees/DecreeTimeline';
import { EmptyState, ErrorState, LoadingState } from '@/components/data';
import { Choice } from '@/components/ListPage';
import { Section } from '@/components/layout';
import { useUrlFilters } from '@/hooks/useUrlFilters';
import { DECREE_FILTERS, useDecreeSummary, useDecreesList } from '@/services/decrees';

function Fact({
  label,
  value,
  note,
  testId,
}: {
  label: string;
  value: number | null | undefined;
  note: string;
  testId: string;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-neutral-10 text-sm">{label}</dt>
      <dd data-testid={testId} className="type-narrow mt-1 font-bold text-3xl">
        {value === null || value === undefined ? 'sem dados' : value.toLocaleString('pt-PT')}
      </dd>
      <dd className="mt-1 text-neutral-10 text-sm">{note}</dd>
    </div>
  );
}

/** What happened to each decree after Parliament approved it: facts, filters and the list. */
export function DecreesAfterVote() {
  const { get, set } = useUrlFilters();
  const selected = DECREE_FILTERS.find(({ param }) => param && param === get('decreto')) ?? null;
  const filter = selected?.value ?? null;

  const { data: summary, isLoading: isSummaryLoading } = useDecreeSummary();
  const { data, isLoading, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useDecreesList(filter);

  const pages = data?.pages ?? [];
  const decrees = pages.flatMap((page) => page.items);
  const totalCount = pages[0]?.totalCount ?? null;
  const unavailable = pages[0]?.unavailable ?? false;

  // An empty table is a database that was never loaded, not a count of zero.
  const facts = summary && summary.total_decrees > 0 ? summary : null;

  const firstNew = useRef<number | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (firstNew.current === null || decrees.length <= firstNew.current) return;
    listRef.current?.querySelectorAll('h3')[firstNew.current]?.focus();
    firstNew.current = null;
  }, [decrees.length]);

  const countLabel =
    totalCount !== null && totalCount !== 1
      ? `${decrees.length} de ${totalCount.toLocaleString('pt-PT')} decretos`
      : decrees.length === 1
        ? '1 decreto'
        : `${decrees.length} decretos`;

  return (
    <Section
      id="depois-da-votacao"
      title="Depois da votação"
      note={
        <>
          O que o registo oficial diz que aconteceu a cada decreto depois de aprovado: envio para
          promulgação, promulgação, veto, reapreciação, confirmação, referenda e publicação. O
          estado é de cada decreto, não da iniciativa: um decreto aprovado de novo depois de um veto
          é outro decreto, com outro número.{' '}
          <DecreeStepsSource lastSyncedAt={summary?.last_synced_at} />
        </>
      }
    >
      {isSummaryLoading ? (
        <LoadingState count={3} />
      ) : (
        <dl className="grid gap-6 border-neutral-12 border-b pb-6 sm:grid-cols-2 lg:grid-cols-3">
          <Fact
            label="Decretos com passos registados"
            value={facts?.total_decrees}
            testId="decrees-total"
            note={
              facts && facts.unidentified_count > 0
                ? `Inclui ${facts.unidentified_count.toLocaleString('pt-PT')} ${facts.unidentified_count === 1 ? 'decreto cujo número o ficheiro não indica' : 'decretos cujo número o ficheiro não indica'}.`
                : 'Decretos publicados no Diário da Assembleia da República.'
            }
          />
          <Fact
            label="Enviados para promulgação"
            value={facts?.sent_count}
            testId="decrees-sent"
            note="Decretos com o passo «Envio para promulgação» no ficheiro."
          />
          <Fact
            label="Promulgados"
            value={facts?.promulgated_count}
            testId="decrees-promulgated"
            note="Decretos com o passo «Promulgação» no ficheiro."
          />
          <Fact
            label="Vetados"
            value={facts?.vetoed_count}
            testId="decrees-vetoed"
            note="Decretos com veto registado. O ficheiro não indica o tipo de veto."
          />
          <Fact
            label="À espera de promulgação"
            value={facts?.awaiting_promulgation_count}
            testId="decrees-awaiting"
            note="Enviados, sem promulgação, veto ou publicação como lei registados depois do envio."
          />
          <Fact
            label="Confirmados depois de veto"
            value={facts?.confirmed_after_veto_count}
            testId="decrees-confirmed"
            note="Decretos vetados cuja votação de confirmação o ficheiro regista como aprovada."
          />
        </dl>
      )}

      <fieldset className="mt-6 mb-5">
        <legend className="mb-1 font-semibold text-sm">Filtrar decretos</legend>
        <div className="flex flex-wrap gap-2">
          {DECREE_FILTERS.map(({ value, param, label }) => (
            <Choice key={label} active={filter === value} onClick={() => set({ decreto: param })}>
              {label}
            </Choice>
          ))}
        </div>
      </fieldset>

      <p role="status" className="mb-3 min-h-11 font-semibold">
        {isLoading && 'A carregar decretos…'}
        {!isLoading &&
          !error &&
          (unavailable || (decrees.length === 0 && !filter)
            ? 'Sem dados de decretos disponíveis nesta base de dados.'
            : decrees.length === 0
              ? 'Nenhum decreto com este filtro nos dados atuais.'
              : `A mostrar ${countLabel}, do passo mais recente para o mais antigo`)}
      </p>

      {isLoading && <LoadingState count={4} />}
      {error && (
        <ErrorState title="Não foi possível carregar os decretos." onRetry={() => refetch()} />
      )}
      {!isLoading && !error && decrees.length === 0 && (
        <EmptyState
          title={
            filter && !unavailable
              ? 'Não há decretos com este filtro.'
              : 'Ainda não há passos de decretos carregados (sem dados).'
          }
          description={
            filter && !unavailable
              ? 'O ficheiro oficial não regista nenhum decreto nesta situação à data dos dados.'
              : 'Quando os dados oficiais forem sincronizados, aparecem aqui.'
          }
        />
      )}

      <div ref={listRef}>
        {decrees.map((decree) => (
          <DecreeTimeline key={decree.decree_key} decree={decree} collapsed />
        ))}
      </div>

      {hasNextPage && (
        <button
          type="button"
          onClick={() => {
            if (isFetchingNextPage) return;
            firstNew.current = decrees.length;
            fetchNextPage();
          }}
          aria-disabled={isFetchingNextPage}
          className="btn-outline mt-4 w-full"
        >
          {isFetchingNextPage ? 'A carregar…' : 'Ver mais decretos'}
        </button>
      )}
    </Section>
  );
}

export default DecreesAfterVote;
