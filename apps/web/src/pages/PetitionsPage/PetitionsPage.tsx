import { useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { CURRENT_LEGISLATURE_LABEL } from 'shared';
import { EmptyState, ErrorState, LoadingState } from '@/components/data';
import { LegislatureBadge } from '@/components/LegislatureBadge';
import { Page, PageHeader } from '@/components/layout';
import { SEO } from '@/components/SEO';
import { useUrlFilters, useUrlText } from '@/hooks/useUrlFilters';
import { cn } from '@/lib/utils';
import {
  formatPetitionCode,
  formatSignaturesLabel,
  PETITION_STATUS_OPTIONS,
  PETITIONS_OPEN_DATA_URL,
  usePetitionFacts,
  usePetitionsList,
} from '@/services/petitions';
import { formatDate } from '@/utils/dateUtils';
import { PetitionsFacts } from './PetitionsFacts';

function Choice({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'type-narrow min-h-11 border-2 border-neutral-12 px-3 font-semibold',
        active ? 'bg-neutral-12 text-neutral-1' : 'hover:bg-yellow hover:text-ink'
      )}
    >
      {children}
    </button>
  );
}

export function PetitionsPage() {
  const { get, set } = useUrlFilters();
  const { input, setInput, value: search } = useUrlText('q');

  const statusParam = get('estado');
  const status = PETITION_STATUS_OPTIONS.find((o) => o.param === statusParam)?.value ?? null;

  const yearRaw = get('ano');
  const parsedYear = /^\d{4}$/.test(yearRaw) ? Number.parseInt(yearRaw, 10) : null;
  const year = parsedYear && parsedYear >= 1975 ? parsedYear : null;

  const hasFilters = Boolean(search || status || year);

  const { data: factsResult, isLoading: factsLoading } = usePetitionFacts();
  const facts = factsResult?.facts ?? null;
  const dataDate = factsResult?.dataDate ?? null;

  const availableYears = useMemo(() => {
    const years = new Set<number>(facts?.years ?? []);
    if (year) years.add(year);
    return [...years].sort((a, b) => b - a);
  }, [facts?.years, year]);

  const { data, isLoading, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } =
    usePetitionsList({ search, status, year });

  const petitions = data?.pages.flat() ?? [];
  const noDataAtAll = !isLoading && !error && !hasFilters && petitions.length === 0;

  // Move focus to the first newly loaded item when "Ver mais" expands the list.
  const firstNew = useRef<number | null>(null);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (firstNew.current === null || petitions.length <= firstNew.current) return;
    list.current?.querySelectorAll('h2')[firstNew.current]?.focus();
    firstNew.current = null;
  }, [petitions.length]);

  const clearFilters = () => {
    setInput('');
    set({ q: null, estado: null, ano: null });
  };

  const countLabel = petitions.length === 1 ? '1 petição' : `${petitions.length} petições`;

  return (
    <>
      <SEO
        title="Petições"
        description="O que os cidadãos pediram ao Parlamento e em que fase se encontra cada petição, com dados oficiais da Assembleia da República."
        url="/peticoes"
      />
      <Page
        cover={
          <PageHeader
            title="Petições"
            aside={<LegislatureBadge className="font-semibold text-lg" />}
            description="O que os cidadãos pediram à Assembleia da República e em que fase se encontra cada petição, a partir dos dados oficiais do Parlamento."
          />
        }
      >
        <PetitionsFacts facts={facts} dataDate={dataDate} isLoading={factsLoading} />

        <div className="mb-10 space-y-5">
          <div className="max-w-xl">
            <label htmlFor="petition-search" className="mb-1 block font-semibold text-sm">
              Pesquisar por assunto
            </label>
            <input
              id="petition-search"
              type="search"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              aria-describedby="petition-search-hint"
              className="field"
            />
            <p id="petition-search-hint" className="mt-1 text-neutral-10 text-sm">
              Procura apenas no assunto da petição, com ou sem acentos. Os nomes dos peticionários
              não entram na pesquisa.
            </p>
          </div>

          <fieldset>
            <legend className="mb-1 font-semibold text-sm">Filtrar por estado</legend>
            <div className="flex flex-wrap gap-2">
              {PETITION_STATUS_OPTIONS.map((option) => (
                <Choice
                  key={option.label}
                  active={status === option.value}
                  onClick={() => set({ estado: option.param })}
                >
                  {option.label}
                </Choice>
              ))}
            </div>
          </fieldset>

          {availableYears.length > 0 && (
            <fieldset>
              <legend className="mb-1 font-semibold text-sm">Filtrar por ano de entrada</legend>
              <div className="flex flex-wrap gap-2">
                <Choice active={year === null} onClick={() => set({ ano: null })}>
                  Todos os anos
                </Choice>
                {availableYears.map((y) => (
                  <Choice
                    key={y}
                    active={year === y}
                    onClick={() => set({ ano: year === y ? null : String(y) })}
                  >
                    {String(y)}
                  </Choice>
                ))}
              </div>
            </fieldset>
          )}
        </div>

        <div className="mb-3 flex min-h-11 flex-wrap items-center gap-x-5">
          <p role="status" className="font-semibold">
            {isLoading && 'A carregar petições…'}
            {!isLoading &&
              !error &&
              (noDataAtAll
                ? 'Sem dados de petições disponíveis'
                : petitions.length === 0
                  ? 'Nenhuma petição encontrada'
                  : `${hasNextPage ? 'A mostrar ' : ''}${countLabel}, da entrada mais recente para a mais antiga`)}
          </p>
          {hasFilters && (
            <button type="button" onClick={clearFilters} className="link min-h-11">
              Limpar filtros
            </button>
          )}
        </div>

        {isLoading && <LoadingState count={10} />}
        {error && (
          <ErrorState title="Não foi possível carregar as petições." onRetry={() => refetch()} />
        )}
        {noDataAtAll && (
          <EmptyState
            title="Sem dados de petições de momento."
            description={
              <>
                Ainda não há registos de petições carregados para a {CURRENT_LEGISLATURE_LABEL}.
                Podes consultar diretamente os dados oficiais em{' '}
                <a
                  href={PETITIONS_OPEN_DATA_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link"
                >
                  parlamento.pt
                </a>
                .
              </>
            }
          />
        )}
        {!isLoading && !error && hasFilters && petitions.length === 0 && (
          <EmptyState
            title="Não há petições com estes filtros."
            description="Experimenta outro estado, outro ano ou menos palavras no assunto."
          />
        )}

        <div ref={list}>
          {petitions.map((petition) => (
            <article
              key={petition.external_id}
              data-testid="petition-row"
              className="grid gap-x-8 gap-y-2 border-neutral-12 border-t-2 py-5 md:grid-cols-[minmax(0,1fr)_14rem]"
            >
              <div className="min-w-0">
                <p className="type-narrow text-neutral-10 text-sm">
                  <span className="font-semibold text-neutral-12">
                    {formatPetitionCode(petition)}
                  </span>{' '}
                  · {petition.status}
                </p>
                <h2 tabIndex={-1} className="mt-1 max-w-[65ch] text-lg leading-snug">
                  <Link
                    to={`/peticoes/${petition.external_id}`}
                    className="link inline-block max-w-full py-1 [overflow-wrap:anywhere]"
                  >
                    {petition.subject}
                  </Link>
                </h2>
                <p className="mt-1 text-neutral-10 text-sm">
                  Entrada: {petition.entered_at ? formatDate(petition.entered_at) : 'sem dados'}
                  {petition.debate_at
                    ? ` · Debate em plenário: ${formatDate(petition.debate_at)}`
                    : ''}
                  {petition.archived_at ? ` · Arquivo: ${formatDate(petition.archived_at)}` : ''}
                </p>
              </div>

              <div className="type-narrow md:text-right">
                <p className="font-semibold text-lg">
                  {formatSignaturesLabel(petition.signatures)}
                </p>
                <p className="text-neutral-10 text-sm">Segundo os dados da AR</p>
              </div>
            </article>
          ))}
        </div>

        {hasNextPage && (
          <button
            type="button"
            onClick={() => {
              if (isFetchingNextPage) return;
              firstNew.current = petitions.length;
              fetchNextPage();
            }}
            aria-disabled={isFetchingNextPage}
            className="btn-outline mt-4 w-full"
          >
            {isFetchingNextPage ? 'A carregar…' : 'Ver mais petições'}
          </button>
        )}
      </Page>
    </>
  );
}

export default PetitionsPage;
