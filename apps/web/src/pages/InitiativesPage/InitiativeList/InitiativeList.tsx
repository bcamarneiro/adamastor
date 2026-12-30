import { useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { legislatureToRoman } from 'shared';
import { OfficialSource } from '@/components/DataSource';
import { EmptyState, ErrorState, LoadingState } from '@/components/data';
import {
  Choice,
  ChoiceGroup,
  CountLine,
  FilterFields,
  ListFilters,
  ListSource,
  LoadMore,
  readTheme,
  SearchField,
  SelectField,
  THEME_PARAM,
  ThemeSelect,
  useFocusFirstNew,
} from '@/components/ListPage';
import { Page, PageHeader } from '@/components/layout';
import { useUrlFilters, useUrlText } from '@/hooks/useUrlFilters';
import { PAGE_INTRO } from '@/lib/share/previews';
import { INITIATIVE_TYPES, useInitiatives } from '@/services/initiatives';
import { useCurrentLegislature } from '@/services/legislature';
import { THEMES_METHODOLOGY_PATH, useRowThemes, useThemeFilterReady } from '@/services/themes';
import InitiativeRow from './InitiativeRow';

const InitiativeList = () => {
  const { get, set } = useUrlFilters();
  const { input, setInput, value: query } = useUrlText('q');
  const selectedType = get('tipo');
  const phase = get('fase');
  const withVotes = get('votacao') === 'com';
  const theme = readTheme(get(THEME_PARAM));
  const themeReady = useThemeFilterReady('initiatives');

  const { data: activeLegislature, isPending: isLegislaturePending } = useCurrentLegislature();
  const legislatureNumber = activeLegislature?.number ?? null;

  const {
    data,
    isLoading: isInitiativesLoading,
    isError,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useInitiatives(
    {
      search: query,
      type: selectedType || null,
      status: phase || null,
      withVotes,
      legislature: legislatureNumber,
      theme,
    },
    { enabled: !isLegislaturePending }
  );

  const initiatives = useMemo(() => data?.pages.flatMap((page) => page.items) ?? [], [data]);
  const totalCount = data?.pages[0]?.totalCount ?? null;
  const isLoading = isLegislaturePending || isInitiativesLoading;

  const legislatureRoman = useMemo(() => {
    if (activeLegislature?.roman) return activeLegislature.roman;
    const firstLegislature = initiatives[0]?.legislature;
    return firstLegislature != null ? legislatureToRoman(firstLegislature) : null;
  }, [activeLegislature?.roman, initiatives]);

  const rowThemes = useRowThemes(
    'initiative',
    initiatives.map((initiative) => initiative.external_id)
  );

  const listRef = useRef<HTMLUListElement>(null);
  const rememberFirstNew = useFocusFirstNew(listRef, initiatives.length);

  const breadcrumbs = [{ label: 'Início', href: '/' }, { label: 'Iniciativas' }];

  const cover = (
    <PageHeader
      title={PAGE_INTRO['/initiatives'].title}
      aside={
        legislatureRoman ? (
          <span className="font-semibold text-lg">{legislatureRoman} Legislatura</span>
        ) : undefined
      }
      description={PAGE_INTRO['/initiatives'].description}
      breadcrumbs={breadcrumbs}
    />
  );

  if (isError) {
    return (
      <Page cover={cover}>
        <ErrorState title="Erro ao carregar as iniciativas" onRetry={() => refetch()} />
      </Page>
    );
  }

  const hasFilters = Boolean(query || selectedType || withVotes || phase || theme);
  const hasSelectedTypeOption =
    !selectedType || (INITIATIVE_TYPES as readonly string[]).includes(selectedType);

  const clearFilters = () => {
    setInput('');
    set({ q: null, tipo: null, votacao: null, fase: null, [THEME_PARAM]: null });
  };

  const countStatus = (() => {
    if (isLoading) return 'A carregar iniciativas…';
    if (initiatives.length === 0) return 'Nenhuma iniciativa encontrada';
    const shown = initiatives.length;
    if (hasNextPage) {
      return totalCount !== null
        ? `A mostrar ${shown} de ${totalCount} iniciativas, da mais recente para a mais antiga`
        : `A mostrar ${shown} iniciativas, da mais recente para a mais antiga`;
    }
    const total = totalCount ?? shown;
    return `${total} ${total === 1 ? 'iniciativa' : 'iniciativas'}, da mais recente para a mais antiga`;
  })();

  return (
    <Page cover={cover}>
      <ListFilters>
        <SearchField
          id="initiative-title"
          label="Pesquisar iniciativas"
          hint="Procura no título da iniciativa, com ou sem acentos."
          value={input}
          onChange={setInput}
        />
        <FilterFields>
          {(themeReady || theme) && (
            <ThemeSelect
              id="initiative-theme"
              value={theme}
              onChange={(next) => set({ [THEME_PARAM]: next })}
            />
          )}
          <SelectField
            id="initiative-type"
            label="Tipo"
            value={selectedType}
            onChange={(next) => set({ tipo: next })}
            options={[
              { value: '', label: 'Todos os tipos' },
              ...(hasSelectedTypeOption ? [] : [{ value: selectedType, label: selectedType }]),
              ...INITIATIVE_TYPES.map((typeName) => ({ value: typeName, label: typeName })),
            ]}
          />
        </FilterFields>

        <ChoiceGroup legend="Votações">
          <Choice active={!withVotes} onClick={() => set({ votacao: null })}>
            Todas
          </Choice>
          <Choice active={withVotes} onClick={() => set({ votacao: withVotes ? null : 'com' })}>
            Com votação registada
          </Choice>
        </ChoiceGroup>

        {phase && (
          <p className="flex flex-wrap items-center gap-x-4">
            <span>Só na fase «{phase}».</span>
            <button type="button" onClick={() => set({ fase: null })} className="link min-h-11">
              Mostrar todas as fases
            </button>
          </p>
        )}
      </ListFilters>

      <CountLine onClear={hasFilters ? clearFilters : null}>{countStatus}</CountLine>

      {isLoading && <LoadingState count={12} />}

      {!isLoading && initiatives.length === 0 && (
        <EmptyState
          title={
            hasFilters
              ? 'Não há iniciativas com esses critérios.'
              : 'Não há iniciativas disponíveis.'
          }
          description={hasFilters ? 'Tenta ajustar a pesquisa ou os filtros.' : undefined}
        />
      )}

      {!isLoading && initiatives.length > 0 && (
        <ul ref={listRef} aria-label="Iniciativas" data-testid="initiative-list">
          {initiatives.map((initiative) => (
            <li key={initiative.id}>
              <InitiativeRow
                initiative={initiative}
                themes={rowThemes.get(initiative.external_id)}
              />
            </li>
          ))}
        </ul>
      )}

      {!isLoading && hasNextPage && (
        <LoadMore
          label="Ver mais iniciativas"
          loading={isFetchingNextPage}
          onClick={() => {
            rememberFirstNew();
            fetchNextPage();
          }}
        />
      )}

      <ListSource>
        <p>
          Iniciativas legislativas{legislatureRoman ? ` da ${legislatureRoman} Legislatura` : ''}.
          Os votos são registados por grupo parlamentar. <OfficialSource />
        </p>
        <p>
          O tema vem da comissão que aprecia a iniciativa e das palavras do título.{' '}
          <Link to={THEMES_METHODOLOGY_PATH} className="link">
            Como classificamos por tema
          </Link>
          .
        </p>
      </ListSource>
    </Page>
  );
};

export default InitiativeList;
