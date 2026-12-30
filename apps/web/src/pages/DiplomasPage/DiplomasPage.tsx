import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CURRENT_LEGISLATURE_LABEL } from 'shared';
import { EmptyState, ErrorState, LoadingState } from '@/components/data';
import { LegislatureBadge } from '@/components/LegislatureBadge';
import {
  Choice,
  ChoiceGroup,
  CountLine,
  FeedLinks,
  FilterFields,
  ListFilters,
  ListRow,
  ListSource,
  LoadMore,
  readTheme,
  SearchField,
  THEME_PARAM,
  ThemeSelect,
  useFocusFirstNew,
} from '@/components/ListPage';
import { Page, PageHeader, Section } from '@/components/layout';
import { SEO } from '@/components/SEO';
import { useUrlFilters, useUrlText } from '@/hooks/useUrlFilters';
import { diplomaPublicationLine, STATIC_PAGES } from '@/lib/share/previews';
import {
  DIPLOMA_TYPES,
  DIPLOMAS_OPEN_DATA_URL,
  type DiplomaPublicationFilter,
  diplomaPath,
  formatDaysLabel,
  formatDiplomaRef,
  useDiplomasList,
  useDiplomasSummary,
} from '@/services/diplomas';
import { formatPortugueseDate } from '@/services/freshness/freshness';
import { THEMES_METHODOLOGY_PATH, useRowThemes, useThemeFilterReady } from '@/services/themes';
import { DecreesAfterVote } from './DecreesAfterVote';

const PUBLICATION_STATES: {
  value: DiplomaPublicationFilter | null;
  param: string;
  label: string;
}[] = [
  { value: null, param: '', label: 'Todos' },
  { value: 'published', param: 'publicado', label: 'Publicados em DR' },
  { value: 'unpublished', param: 'por-publicar', label: 'Sem publicação em DR' },
];

const publicationLine = diplomaPublicationLine;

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

  const theme = readTheme(get(THEME_PARAM));
  const themeReady = useThemeFilterReady('diplomas');

  const hasFilters = Boolean(selectedType || selectedStatus || selectedYear || search || theme);

  const { data: summary, isLoading: isSummaryLoading } = useDiplomasSummary();
  const { data, isLoading, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useDiplomasList({
      type: selectedType,
      status: selectedStatus,
      year: selectedYear,
      search,
      theme,
    });

  // The decrees sit below the list, so an address that points at them waits until the list has its
  // height; the router does not scroll to a hash by itself.
  const { hash } = useLocation();
  const isSettled = !isLoading && !isSummaryLoading;
  useEffect(() => {
    if (!hash || !isSettled) return;
    const timer = setTimeout(() => {
      document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView();
    }, 0);
    return () => clearTimeout(timer);
  }, [hash, isSettled]);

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

  const rowThemes = useRowThemes(
    'diploma',
    diplomas.map((diploma) => diploma.external_id)
  );

  const listRef = useRef<HTMLDivElement>(null);
  const rememberFirstNew = useFocusFirstNew(listRef, diplomas.length);

  const clearFilters = () => {
    setInput('');
    set({ q: null, tipo: null, estado: null, ano: null, [THEME_PARAM]: null });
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
      <SEO {...STATIC_PAGES['/diplomas']} url="/diplomas" />
      <Page
        cover={
          <PageHeader
            title="Do voto à lei"
            description="O que o Parlamento aprovou, o que já chegou ao Diário da República e quanto tempo demorou da votação final à publicação."
            aside={<LegislatureBadge className="font-semibold text-base" />}
            actions={
              <a href="#depois-da-votacao" className="link font-semibold">
                Depois da votação: promulgações e vetos
              </a>
            }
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
                Âmbito: atos distintos aprovados na {CURRENT_LEGISLATURE_LABEL}, cada um contado uma
                só vez (
                <a href="#como-contamos" className="link">
                  como contamos
                </a>
                ). Dados atualizados a {syncDateLabel}. Fonte:{' '}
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
              <dl className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                <div className="min-w-0">
                  <dt className="text-neutral-10 text-sm">Diplomas aprovados (atos distintos)</dt>
                  <dd data-testid="diplomas-total" className="type-narrow mt-1 font-bold text-3xl">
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
            )}
          </Section>

          {/* Filtered paginated list */}
          <Section
            title="Lista de diplomas"
            note="Cada linha mostra o ato no seu estado mais recente e liga ao texto oficial e à publicação. O filtro «Sem publicação em DR» exclui deliberações internas."
          >
            <ListFilters>
              <SearchField
                id="diploma-search"
                label="Pesquisar diplomas"
                hint="Procura no título do diploma, com ou sem acentos."
                value={input}
                onChange={setInput}
              />

              {(themeReady || theme) && (
                <FilterFields>
                  <ThemeSelect
                    id="diploma-theme"
                    value={theme}
                    onChange={(next) => set({ [THEME_PARAM]: next })}
                  />
                </FilterFields>
              )}

              <ChoiceGroup legend="Filtrar por tipo">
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
              </ChoiceGroup>

              <ChoiceGroup legend="Publicação em Diário da República">
                {PUBLICATION_STATES.map(({ value, param, label }) => (
                  <Choice
                    key={label}
                    active={selectedStatus === value}
                    onClick={() => set({ estado: param })}
                  >
                    {label}
                  </Choice>
                ))}
              </ChoiceGroup>

              {availableYears.length > 0 && (
                <ChoiceGroup legend="Filtrar por ano">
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
                </ChoiceGroup>
              )}
            </ListFilters>

            <CountLine onClear={hasFilters ? clearFilters : null}>
              {isLoading && 'A carregar diplomas…'}
              {!isLoading &&
                !error &&
                (tableUnavailable || (diplomas.length === 0 && !hasFilters)
                  ? 'Sem dados de diplomas disponíveis nesta base de dados.'
                  : diplomas.length === 0
                    ? 'Nenhum diploma encontrado com estes filtros.'
                    : `A mostrar ${countLabel}, da publicação mais recente para a mais antiga (sem data no fim)`)}
            </CountLine>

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
                    ? 'Experimenta outro tipo, outro estado de publicação, outro ano, outro tema ou menos palavras.'
                    : 'Quando os dados oficiais de diplomas aprovados forem sincronizados, aparecem aqui.'
                }
              />
            )}

            <div ref={listRef}>
              {diplomas.map((diploma) => (
                <ListRow
                  key={diploma.external_id}
                  data-testid="diploma-row"
                  level="h3"
                  title={diploma.title}
                  to={diplomaPath(diploma.external_id)}
                  kind={formatDiplomaRef(diploma)}
                  state={publicationLine(diploma)}
                  themes={rowThemes.get(String(diploma.external_id))}
                >
                  <p className="mt-1 flex flex-wrap items-center gap-x-5 text-sm">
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
                  </p>
                </ListRow>
              ))}
            </div>

            {hasNextPage && (
              <LoadMore
                label="Ver mais diplomas"
                loading={isFetchingNextPage}
                onClick={() => {
                  rememberFirstNew();
                  fetchNextPage();
                }}
              />
            )}
          </Section>

          <Section
            title="Diplomas aprovados por tipo"
            note="Do tipo com mais diplomas para o com menos (e por ordem alfabética quando têm o mesmo número). Mesmo âmbito e mesma fonte dos números do topo da página."
          >
            {isSummaryLoading ? (
              <LoadingState count={3} />
            ) : hasSummaryData && summary && summary.by_type.length > 0 ? (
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
          </Section>

          <DecreesAfterVote />

          {/* Plain-Portuguese counting rules */}
          <ListSource id="como-contamos" className="scroll-mt-24">
            <p>
              Regras aplicadas aos dados abertos de Diplomas Aprovados da Assembleia da República.
            </p>
            <p>
              No ficheiro oficial de diplomas aprovados do Parlamento, quase todos os atos aparecem
              em <strong>dois registos separados</strong> depois de chegarem ao Diário da República:
              primeiro como <em>Decreto da Assembleia da República</em> (ou <em>Resolução</em>,
              publicada no Diário da Assembleia da República, 2.ª série A) e depois como{' '}
              <em>Lei</em>, <em>Lei Orgânica</em> ou <em>Resolução da Assembleia da República</em>{' '}
              (publicada na 1.ª série do Diário da República).
            </p>
            <p>
              Para <strong>não contar duas vezes o mesmo ato</strong>, contamos cada diploma no seu
              estado mais recente: quando um decreto já foi promulgado e publicado como lei (ou uma
              resolução já foi publicada em Diário da República), contamos apenas o diploma
              publicado e preservamos a data de publicação no Diário da Assembleia da República e o
              número do decreto de origem no respetivo percurso. Quando um decreto é reaprovado após
              veto ou fiscalização constitucional, contamos apenas a versão mais recente.
            </p>
            <p>
              As <em>Deliberações</em> são decisões internas da Assembleia da República publicadas
              no Diário da Assembleia da República e não seguem para o Diário da República; por isso
              entram no total de diplomas aprovados, mas ficam de fora da contagem e do filtro de
              diplomas sem publicação em Diário da República.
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
            <p>
              O tema de um diploma vem das iniciativas que lhe deram origem e das palavras do
              título.{' '}
              <Link to={THEMES_METHODOLOGY_PATH} className="link">
                Como classificamos por tema
              </Link>
              .
            </p>
            <FeedLinks
              feeds={[
                { href: '/feeds/leis', label: 'Novas leis' },
                { href: '/feeds/vetos', label: 'Vetos do Presidente da República' },
              ]}
            />
          </ListSource>
        </div>
      </Page>
    </>
  );
}

export default DiplomasPage;
