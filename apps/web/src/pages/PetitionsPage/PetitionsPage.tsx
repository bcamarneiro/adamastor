import { useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { CURRENT_LEGISLATURE_LABEL } from 'shared';
import { EmptyState, ErrorState, LoadingState } from '@/components/data';
import { LegislatureBadge } from '@/components/LegislatureBadge';
import {
  Choice,
  ChoiceGroup,
  CountLine,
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
import { Page, PageHeader } from '@/components/layout';
import { SEO } from '@/components/SEO';
import { useUrlFilters, useUrlText } from '@/hooks/useUrlFilters';
import { STATIC_PAGES } from '@/lib/share/previews';
import {
  formatPetitionCode,
  formatSignaturesLabel,
  PETITION_STATUS_OPTIONS,
  PETITIONS_OPEN_DATA_URL,
  usePetitionFacts,
  usePetitionsList,
} from '@/services/petitions';
import { THEMES_METHODOLOGY_PATH, useRowThemes, useThemeFilterReady } from '@/services/themes';
import { formatDate } from '@/utils/dateUtils';
import { PetitionsFacts } from './PetitionsFacts';

export function PetitionsPage() {
  const { get, set } = useUrlFilters();
  const { input, setInput, value: search } = useUrlText('q');

  const statusParam = get('estado');
  const status = PETITION_STATUS_OPTIONS.find((o) => o.param === statusParam)?.value ?? null;

  const yearRaw = get('ano');
  const parsedYear = /^\d{4}$/.test(yearRaw) ? Number.parseInt(yearRaw, 10) : null;
  const year = parsedYear && parsedYear >= 1975 ? parsedYear : null;

  const theme = readTheme(get(THEME_PARAM));
  const themeReady = useThemeFilterReady('petitions');

  const hasFilters = Boolean(search || status || year || theme);

  const { data: factsResult, isLoading: factsLoading } = usePetitionFacts();
  const facts = factsResult?.facts ?? null;
  const dataDate = factsResult?.dataDate ?? null;

  const availableYears = useMemo(() => {
    const years = new Set<number>(facts?.years ?? []);
    if (year) years.add(year);
    return [...years].sort((a, b) => b - a);
  }, [facts?.years, year]);

  const { data, isLoading, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } =
    usePetitionsList({ search, status, year, theme });

  const petitions = data?.pages.flat() ?? [];
  const noDataAtAll = !isLoading && !error && !hasFilters && petitions.length === 0;

  const rowThemes = useRowThemes(
    'petition',
    petitions.map((petition) => petition.external_id)
  );

  const list = useRef<HTMLDivElement>(null);
  const rememberFirstNew = useFocusFirstNew(list, petitions.length);

  const clearFilters = () => {
    setInput('');
    set({ q: null, estado: null, ano: null, [THEME_PARAM]: null });
  };

  const countLabel = petitions.length === 1 ? '1 petição' : `${petitions.length} petições`;

  return (
    <>
      <SEO {...STATIC_PAGES['/peticoes']} url="/peticoes" />
      <Page
        cover={
          <PageHeader
            title="Petições"
            aside={<LegislatureBadge className="font-semibold text-lg" />}
            description="O que os cidadãos pediram à Assembleia da República e em que fase se encontra cada petição, a partir dos dados oficiais do Parlamento."
          />
        }
      >
        <ListFilters>
          <SearchField
            id="petition-search"
            label="Pesquisar petições"
            hint="Procura apenas no assunto da petição, com ou sem acentos. Os nomes dos peticionários não entram na pesquisa."
            value={input}
            onChange={setInput}
          />

          {(themeReady || theme) && (
            <FilterFields>
              <ThemeSelect
                id="petition-theme"
                value={theme}
                onChange={(next) => set({ [THEME_PARAM]: next })}
              />
            </FilterFields>
          )}

          <ChoiceGroup legend="Filtrar por estado">
            {PETITION_STATUS_OPTIONS.map((option) => (
              <Choice
                key={option.label}
                active={status === option.value}
                onClick={() => set({ estado: option.param })}
              >
                {option.label}
              </Choice>
            ))}
          </ChoiceGroup>

          {availableYears.length > 0 && (
            <ChoiceGroup legend="Filtrar por ano de entrada">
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
            </ChoiceGroup>
          )}
        </ListFilters>

        <CountLine onClear={hasFilters ? clearFilters : null}>
          {isLoading && 'A carregar petições…'}
          {!isLoading &&
            !error &&
            (noDataAtAll
              ? 'Sem dados de petições disponíveis'
              : petitions.length === 0
                ? 'Nenhuma petição encontrada'
                : `${hasNextPage ? 'A mostrar ' : ''}${countLabel}, da entrada mais recente para a mais antiga`)}
        </CountLine>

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
            description="Experimenta outro estado, outro ano, outro tema ou menos palavras no assunto."
          />
        )}

        <div ref={list}>
          {petitions.map((petition) => (
            <ListRow
              key={petition.external_id}
              data-testid="petition-row"
              title={petition.subject}
              to={`/peticoes/${petition.external_id}`}
              date={`Entrada: ${petition.entered_at ? formatDate(petition.entered_at) : 'sem dados'}`}
              kind={formatPetitionCode(petition)}
              state={petition.status}
              themes={rowThemes.get(String(petition.external_id))}
              aside={
                <div className="type-narrow">
                  <p className="font-semibold text-lg">
                    {formatSignaturesLabel(petition.signatures)}
                  </p>
                  <p className="text-neutral-10 text-sm">Segundo os dados da AR</p>
                </div>
              }
            >
              {(petition.debate_at || petition.archived_at) && (
                <p className="mt-1 text-neutral-10 text-sm">
                  {[
                    petition.debate_at
                      ? `Debate em plenário: ${formatDate(petition.debate_at)}`
                      : null,
                    petition.archived_at ? `Arquivo: ${formatDate(petition.archived_at)}` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
            </ListRow>
          ))}
        </div>

        {hasNextPage && (
          <LoadMore
            label="Ver mais petições"
            loading={isFetchingNextPage}
            onClick={() => {
              rememberFirstNew();
              fetchNextPage();
            }}
          />
        )}

        <PetitionsFacts facts={facts} dataDate={dataDate} isLoading={factsLoading} />

        <ListSource>
          <p>
            A lista tem as petições entradas na {CURRENT_LEGISLATURE_LABEL}, com o estado, as datas
            e o número de assinaturas que a Assembleia da República publica. O nome de quem assina
            não é pedido nem mostrado na lista. Fonte:{' '}
            <a
              href={PETITIONS_OPEN_DATA_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="link"
            >
              parlamento.pt (Dados Abertos — Petições)
            </a>
            .
          </p>
          <p>
            O tema vem da comissão que aprecia a petição e das palavras do assunto.{' '}
            <Link to={THEMES_METHODOLOGY_PATH} className="link">
              Como classificamos por tema
            </Link>
            .
          </p>
        </ListSource>
      </Page>
    </>
  );
}

export default PetitionsPage;
