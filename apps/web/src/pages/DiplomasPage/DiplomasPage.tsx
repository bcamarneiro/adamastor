import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { CURRENT_LEGISLATURE_LABEL } from 'shared';
import { EmptyState, ErrorState, LoadingState } from '@/components/data';
import { LegislatureBadge } from '@/components/LegislatureBadge';
import { Page, PageHeader, Section } from '@/components/layout';
import { SEO } from '@/components/SEO';
import { useUrlFilters, useUrlText } from '@/hooks/useUrlFilters';
import { cn } from '@/lib/utils';
import {
  DIPLOMA_TYPES,
  DIPLOMAS_OPEN_DATA_URL,
  type DiplomaListItem,
  type DiplomaPublicationFilter,
  diplomaPath,
  formatDaysLabel,
  formatDiplomaRef,
  useDiplomasList,
  useDiplomasSummary,
} from '@/services/diplomas';
import { formatPortugueseDate } from '@/services/freshness/freshness';
import { formatDate } from '@/utils/dateUtils';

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
        'type-narrow min-h-11 border-2 border-neutral-12 px-3 text-left font-semibold',
        active ? 'bg-neutral-12 text-neutral-1' : 'hover:bg-yellow hover:text-ink'
      )}
    >
      {children}
    </button>
  );
}

const PUBLICATION_STATES: {
  value: DiplomaPublicationFilter | null;
  param: string;
  label: string;
}[] = [
  { value: null, param: '', label: 'Todos' },
  { value: 'published', param: 'publicado', label: 'Publicados em DR' },
  { value: 'unpublished', param: 'por-publicar', label: 'Sem publicação em DR' },
];

function publicationLine(diploma: DiplomaListItem): string {
  if (diploma.is_published_dr) {
    const date = diploma.published_at ? formatDate(diploma.published_at) : 'sem dados';
    const ref = [diploma.dr_type, diploma.dr_number ? `n.º ${diploma.dr_number}` : null]
      .filter(Boolean)
      .join(' ');
    return `Publicado em ${ref || 'Diário da República'} a ${date}`;
  }
  if (diploma.type === 'Deliberação') {
    if (diploma.dar_published_at) {
      return `Publicado em DAR II série A a ${formatDate(diploma.dar_published_at)} (decisão interna, não vai a DR)`;
    }
    return 'Decisão interna — sem publicação em DAR registada';
  }
  if (diploma.dar_published_at) {
    return `Sem publicação em Diário da República registada (DAR II série A a ${formatDate(diploma.dar_published_at)})`;
  }
  return 'Sem publicação em Diário da República registada — data: sem dados';
}

function formatFactNumber(value: number | null | undefined, hasData: boolean): string {
  if (!hasData || value === null || value === undefined) return 'sem dados';
  return value.toLocaleString('pt-PT');
}

export function DiplomasPage() {
  const { get, set } = useUrlFilters();
  const { input, setInput, value: search } = useUrlText('q');

  const selectedType = get('tipo') || null;
  const selectedStatus =
    PUBLICATION_STATES.find(({ param }) => param === get('estado'))?.value ?? null;
  const rawYear = get('ano');
  const parsedYear = rawYear ? Number.parseInt(rawYear, 10) : Number.NaN;
  const selectedYear = Number.isFinite(parsedYear) ? parsedYear : null;

  const hasFilters = Boolean(selectedType || selectedStatus || selectedYear || search);

  const { data: summary, isLoading: isSummaryLoading } = useDiplomasSummary();
  const { data, isLoading, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useDiplomasList({
      type: selectedType,
      status: selectedStatus,
      year: selectedYear,
      search,
    });

  const pages = data?.pages ?? [];
  const diplomas = pages.flatMap((page) => page.items);
  const totalCount = pages[0]?.totalCount ?? null;
  const tableUnavailable = pages[0]?.unavailable ?? false;

  const hasSummaryData = Boolean(summary && summary.total_canonical > 0);
  const syncDateLabel = summary?.last_synced_at
    ? formatPortugueseDate(new Date(summary.last_synced_at))
    : 'sem dados';

  const availableYears = (() => {
    const setYears = new Set<number>(summary?.available_years ?? []);
    if (selectedYear) setYears.add(selectedYear);
    return [...setYears].sort((a, b) => b - a);
  })();

  const availableTypes = (() => {
    const fromSummary = (summary?.by_type ?? []).map((item) => item.type);
    const ordered: string[] = [...DIPLOMA_TYPES];
    for (const t of fromSummary) {
      if (!ordered.includes(t)) ordered.push(t);
    }
    if (selectedType && !ordered.includes(selectedType)) ordered.push(selectedType);
    return ordered;
  })();

  const firstNew = useRef<number | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (firstNew.current === null || diplomas.length <= firstNew.current) return;
    listRef.current?.querySelectorAll('h3')[firstNew.current]?.focus();
    firstNew.current = null;
  }, [diplomas.length]);

  const clearFilters = () => {
    setInput('');
    set({ q: null, tipo: null, estado: null, ano: null });
  };

  const countLabel =
    totalCount !== null
      ? totalCount === 1
        ? '1 diploma'
        : `${diplomas.length} de ${totalCount.toLocaleString('pt-PT')} diplomas`
      : diplomas.length === 1
        ? '1 diploma'
        : `${diplomas.length} diplomas`;

  return (
    <>
      <SEO
        title="Do voto à lei — Diplomas aprovados"
        description="O que o Parlamento aprovou, o que já foi publicado em Diário da República e quanto tempo demorou cada passo, com dados oficiais."
        url="/diplomas"
      />
      <Page
        cover={
          <PageHeader
            title="Do voto à lei"
            description="O que o Parlamento aprovou, o que já chegou ao Diário da República e quanto tempo demorou da votação final à publicação."
            aside={<LegislatureBadge className="font-semibold text-base" />}
          />
        }
      >
        <div className="space-y-12">
          {/* Top block of facts with source, scope, and data date */}
          <Section
            title="Em números"
            aside={<LegislatureBadge className="text-neutral-10 text-sm" />}
            note={
              <>
                Âmbito: atos distintos aprovados na {CURRENT_LEGISLATURE_LABEL} (sem duplicar
                decretos ou resoluções já publicados em Diário da República). As deliberações são
                decisões internas publicadas apenas no Diário da Assembleia da República, pelo que
                não entram na contagem nem no filtro de atos sem publicação em Diário da República.
                Dados atualizados a {syncDateLabel}. Fonte:{' '}
                <a
                  href={DIPLOMAS_OPEN_DATA_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link"
                >
                  Diplomas Aprovados no parlamento.pt
                </a>
                .
              </>
            }
          >
            {isSummaryLoading ? (
              <LoadingState count={3} />
            ) : (
              <div className="space-y-8">
                <dl className="grid gap-6 border-neutral-12 border-b pb-6 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="min-w-0">
                    <dt className="text-neutral-10 text-sm">Diplomas aprovados (atos distintos)</dt>
                    <dd
                      data-testid="diplomas-total"
                      className="type-narrow mt-1 font-bold text-3xl"
                    >
                      {formatFactNumber(summary?.total_canonical, hasSummaryData)}
                    </dd>
                    {hasSummaryData && summary && summary.superseded_count > 0 && (
                      <dd className="mt-1 text-neutral-10 text-sm">
                        De {summary.total_raw.toLocaleString('pt-PT')} registos oficiais (
                        {summary.superseded_count.toLocaleString('pt-PT')} substituídos após
                        publicação ou nova aprovação).
                      </dd>
                    )}
                  </div>

                  <div className="min-w-0">
                    <dt className="text-neutral-10 text-sm">Publicados em Diário da República</dt>
                    <dd
                      data-testid="diplomas-published-dr"
                      className="type-narrow mt-1 font-bold text-3xl"
                    >
                      {formatFactNumber(summary?.published_dr_count, hasSummaryData)}
                    </dd>
                    <dd className="mt-1 text-neutral-10 text-sm">
                      Leis, leis orgânicas e resoluções da AR na 1.ª série do DR.
                    </dd>
                  </div>

                  <div className="min-w-0">
                    <dt className="text-neutral-10 text-sm">
                      Sem publicação em Diário da República registada
                    </dt>
                    <dd
                      data-testid="diplomas-not-published-dr"
                      className="type-narrow mt-1 font-bold text-3xl"
                    >
                      {formatFactNumber(summary?.not_published_dr_count, hasSummaryData)}
                    </dd>
                    {hasSummaryData && summary ? (
                      <dd className="mt-1 text-neutral-10 text-sm">
                        Decretos da AR e resoluções sem publicação em DR registada. Exclui{' '}
                        {summary.deliberacoes_count.toLocaleString('pt-PT')} deliberações internas
                        (publicadas apenas em DAR).
                      </dd>
                    ) : (
                      <dd className="mt-1 text-neutral-10 text-sm">Sem dados disponíveis.</dd>
                    )}
                  </div>

                  <div className="min-w-0">
                    <dt className="text-neutral-10 text-sm">
                      Mediana da votação final à publicação em DR
                    </dt>
                    <dd
                      data-testid="diplomas-median-days"
                      className="type-narrow mt-1 font-bold text-3xl"
                    >
                      {summary &&
                      summary.median_days_vote_to_dr !== null &&
                      summary.median_sample_count > 0
                        ? formatDaysLabel(summary.median_days_vote_to_dr)
                        : 'sem dados'}
                    </dd>
                    <dd className="mt-1 text-neutral-10 text-sm">
                      {summary &&
                      summary.median_days_vote_to_dr !== null &&
                      summary.median_sample_count > 0
                        ? `Calculada em ${summary.median_sample_count.toLocaleString('pt-PT')} ${summary.median_sample_count === 1 ? 'diploma' : 'diplomas'} com votação final em plenário e publicação em DR registadas.`
                        : 'Sem dados suficientes de votações finais ligadas a diplomas publicados.'}
                    </dd>
                  </div>
                </dl>

                {/* Breakdown by type */}
                <div>
                  <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                    <h3 className="text-lg">Diplomas aprovados por tipo</h3>
                    <p className="text-neutral-10 text-sm">
                      Do tipo com mais diplomas para o com menos (e por ordem alfabética quando têm
                      o mesmo número).
                    </p>
                  </div>
                  {hasSummaryData && summary && summary.by_type.length > 0 ? (
                    <ul className="grid gap-x-10 gap-y-1 md:grid-cols-2">
                      {summary.by_type.map((item) => (
                        <li
                          key={item.type}
                          className="type-narrow flex min-h-10 items-baseline gap-2 border-neutral-5 border-b py-1.5 text-lg"
                        >
                          <span className="min-w-0 break-words font-semibold">{item.type}</span>
                          <span className="leader max-sm:hidden" aria-hidden="true" />
                          <span className="ml-auto shrink-0 font-bold">
                            {item.count.toLocaleString('pt-PT')}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-neutral-10">sem dados</p>
                  )}
                </div>
              </div>
            )}
          </Section>

          {/* Filtered paginated list */}
          <Section
            title="Lista de diplomas"
            note="Cada linha mostra o ato no seu estado mais recente e liga ao texto oficial e à publicação. O filtro «Sem publicação em DR» exclui deliberações internas."
          >
            <div className="mb-8 space-y-5">
              <div className="max-w-xl">
                <label htmlFor="diploma-search" className="mb-1 block font-semibold text-sm">
                  Pesquisar diplomas
                </label>
                <input
                  id="diploma-search"
                  type="search"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  aria-describedby="diploma-search-hint"
                  className="field"
                />
                <p id="diploma-search-hint" className="mt-1 text-neutral-10 text-sm">
                  Procura no título do diploma, com ou sem acentos.
                </p>
              </div>

              <fieldset>
                <legend className="mb-1 font-semibold text-sm">Filtrar por tipo</legend>
                <div className="flex flex-wrap gap-2">
                  <Choice active={selectedType === null} onClick={() => set({ tipo: null })}>
                    Todos
                  </Choice>
                  {availableTypes.map((type) => (
                    <Choice
                      key={type}
                      active={selectedType === type}
                      onClick={() => set({ tipo: selectedType === type ? null : type })}
                    >
                      {type}
                    </Choice>
                  ))}
                </div>
              </fieldset>

              <fieldset>
                <legend className="mb-1 font-semibold text-sm">
                  Publicação em Diário da República
                </legend>
                <div className="flex flex-wrap gap-2">
                  {PUBLICATION_STATES.map(({ value, param, label }) => (
                    <Choice
                      key={label}
                      active={selectedStatus === value}
                      onClick={() => set({ estado: param })}
                    >
                      {label}
                    </Choice>
                  ))}
                </div>
              </fieldset>

              {availableYears.length > 0 && (
                <fieldset>
                  <legend className="mb-1 font-semibold text-sm">Filtrar por ano</legend>
                  <div className="flex flex-wrap gap-2">
                    <Choice active={selectedYear === null} onClick={() => set({ ano: null })}>
                      Todos
                    </Choice>
                    {availableYears.map((year) => (
                      <Choice
                        key={year}
                        active={selectedYear === year}
                        onClick={() => set({ ano: selectedYear === year ? null : String(year) })}
                      >
                        {String(year)}
                      </Choice>
                    ))}
                  </div>
                </fieldset>
              )}
            </div>

            <div className="mb-3 flex min-h-11 flex-wrap items-center gap-x-5 gap-y-2">
              <p role="status" className="font-semibold">
                {isLoading && 'A carregar diplomas…'}
                {!isLoading &&
                  !error &&
                  (tableUnavailable || (diplomas.length === 0 && !hasFilters)
                    ? 'Sem dados de diplomas disponíveis nesta base de dados.'
                    : diplomas.length === 0
                      ? 'Nenhum diploma encontrado com estes filtros.'
                      : `A mostrar ${countLabel}, da publicação mais recente para a mais antiga (sem data no fim)`)}
              </p>
              {hasFilters && (
                <button type="button" onClick={clearFilters} className="link min-h-11">
                  Limpar filtros
                </button>
              )}
            </div>

            {isLoading && <LoadingState count={8} />}
            {error && (
              <ErrorState
                title="Não foi possível carregar os diplomas."
                onRetry={() => refetch()}
              />
            )}
            {!isLoading && !error && diplomas.length === 0 && (
              <EmptyState
                title={
                  hasFilters
                    ? 'Não há diplomas com estes filtros.'
                    : 'Ainda não há diplomas carregados (sem dados).'
                }
                description={
                  hasFilters
                    ? 'Experimenta outro tipo, outro estado de publicação, outro ano ou menos palavras.'
                    : 'Quando os dados oficiais de diplomas aprovados forem sincronizados, aparecem aqui.'
                }
              />
            )}

            <div ref={listRef}>
              {diplomas.map((diploma) => (
                <article
                  key={diploma.external_id}
                  className="grid gap-x-8 gap-y-3 border-neutral-12 border-t-2 py-5 md:grid-cols-[minmax(0,1fr)_16rem]"
                >
                  <div className="min-w-0">
                    <h3 tabIndex={-1} className="max-w-[65ch] break-words text-lg leading-snug">
                      <Link to={diplomaPath(diploma.external_id)} className="link">
                        {diploma.title}
                      </Link>
                    </h3>
                    <p className="type-narrow mt-1 font-semibold text-sm">
                      {formatDiplomaRef(diploma)}
                    </p>
                    <p className="mt-1 text-neutral-10 text-sm">{publicationLine(diploma)}</p>
                  </div>

                  <div className="flex flex-col items-start gap-1 text-sm md:items-end">
                    <Link
                      to={diplomaPath(diploma.external_id)}
                      className="link inline-flex min-h-10 items-center font-semibold"
                    >
                      Ver percurso
                      <span className="sr-only">: {diploma.title}</span>
                    </Link>
                    {diploma.text_url ? (
                      <a
                        href={diploma.text_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="link inline-flex min-h-10 items-center"
                      >
                        Texto oficial
                        <span className="sr-only">: {diploma.title}</span>
                      </a>
                    ) : (
                      <span className="inline-flex min-h-10 items-center text-neutral-10">
                        Texto oficial: sem dados
                      </span>
                    )}
                    {diploma.dr_url ? (
                      <a
                        href={diploma.dr_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="link inline-flex min-h-10 items-center"
                      >
                        Diário da República
                        <span className="sr-only">: {diploma.title}</span>
                      </a>
                    ) : diploma.dar_url ? (
                      <a
                        href={diploma.dar_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="link inline-flex min-h-10 items-center"
                      >
                        Diário da Assembleia
                        <span className="sr-only">: {diploma.title}</span>
                      </a>
                    ) : (
                      <span className="inline-flex min-h-10 items-center text-neutral-10">
                        Diário da República: sem dados
                      </span>
                    )}
                  </div>
                </article>
              ))}
            </div>

            {hasNextPage && (
              <button
                type="button"
                onClick={() => {
                  if (isFetchingNextPage) return;
                  firstNew.current = diplomas.length;
                  fetchNextPage();
                }}
                aria-disabled={isFetchingNextPage}
                className="btn-outline mt-4 w-full"
              >
                {isFetchingNextPage ? 'A carregar…' : 'Ver mais diplomas'}
              </button>
            )}
          </Section>

          {/* Plain-Portuguese counting rules */}
          <Section
            title="Como contamos"
            note="Regras aplicadas aos dados abertos de Diplomas Aprovados da Assembleia da República."
          >
            <div className="max-w-[70ch] space-y-3 text-sm leading-relaxed">
              <p>
                No ficheiro oficial de diplomas aprovados do Parlamento, quase todos os atos
                aparecem em <strong>dois registos separados</strong> depois de chegarem ao Diário da
                República: primeiro como <em>Decreto da Assembleia da República</em> (ou{' '}
                <em>Resolução</em>, publicada no Diário da Assembleia da República, 2.ª série A) e
                depois como <em>Lei</em>, <em>Lei Orgânica</em> ou{' '}
                <em>Resolução da Assembleia da República</em> (publicada na 1.ª série do Diário da
                República).
              </p>
              <p>
                Para <strong>não contar duas vezes o mesmo ato</strong>, contamos cada diploma no
                seu estado mais recente: quando um decreto já foi promulgado e publicado como lei
                (ou uma resolução já foi publicada em Diário da República), contamos apenas o
                diploma publicado e preservamos a data de publicação no Diário da Assembleia da
                República e o número do decreto de origem no respetivo percurso. Quando um decreto é
                reaprovado após veto ou fiscalização constitucional, contamos apenas a versão mais
                recente.
              </p>
              <p>
                As <em>Deliberações</em> são decisões internas da Assembleia da República publicadas
                no Diário da Assembleia da República e não seguem para o Diário da República; por
                isso entram no total de diplomas aprovados, mas ficam de fora da contagem e do
                filtro de diplomas sem publicação em Diário da República.
              </p>
              <p>
                A <strong>mediana da votação final à publicação em Diário da República</strong>{' '}
                calcula o número de dias entre a última votação aprovada em plenário das iniciativas
                de origem (registada nas nossas votações por grupo parlamentar) e a primeira data de
                publicação em Diário da República. Diplomas sem votação final registada ou sem
                publicação em Diário da República ficam de fora do cálculo; se não houver dados
                suficientes, mostramos «sem dados».
              </p>
              <p>
                Fonte oficial:{' '}
                <a
                  href={DIPLOMAS_OPEN_DATA_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link"
                >
                  Assembleia da República — Dados Abertos (Diplomas Aprovados)
                </a>
                .
              </p>
            </div>
          </Section>
        </div>
      </Page>
    </>
  );
}

export default DiplomasPage;
