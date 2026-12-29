import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { legislatureToRoman } from 'shared';
import { OfficialSource } from '@/components/DataSource';
import { EmptyState, ErrorState, LoadingState } from '@/components/data';
import { Page, PageHeader } from '@/components/layout';
import { useUrlFilters, useUrlText } from '@/hooks/useUrlFilters';
import { cn } from '@/lib/utils';
import { INITIATIVE_TYPES, useInitiatives } from '@/services/initiatives';
import { useCurrentLegislature } from '@/services/legislature';
import InitiativeRow from './InitiativeRow';

const labelClass = 'mb-1 block font-semibold text-sm';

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

const InitiativeList = () => {
  const { get, set } = useUrlFilters();
  const { input, setInput, value: query } = useUrlText('q');
  const selectedType = get('tipo');
  const phase = get('fase');
  const withVotes = get('votacao') === 'com';
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());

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

  // «Ver mais» moves focus to the first newly appended initiative so keyboard users keep their place.
  const firstNew = useRef<number | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (firstNew.current === null || initiatives.length <= firstNew.current) return;
    const buttons = listRef.current?.querySelectorAll<HTMLButtonElement>('h2 button');
    buttons?.[firstNew.current]?.focus();
    firstNew.current = null;
  }, [initiatives.length]);

  const toggleRow = useCallback((initiativeId: string) => {
    setExpandedRows((prev) => {
      const next = new Set(prev);
      if (next.has(initiativeId)) {
        next.delete(initiativeId);
      } else {
        next.add(initiativeId);
      }
      return next;
    });
  }, []);

  useEffect(() => {
    setExpandedRows((prev) => {
      if (prev.size === 0) return prev;
      const visibleIds = new Set(initiatives.map((i) => i.id));
      const hasStale = Array.from(prev).some((id) => !visibleIds.has(id));
      if (!hasStale) return prev;
      const next = new Set<string>();
      for (const id of prev) {
        if (visibleIds.has(id)) next.add(id);
      }
      return next;
    });
  }, [initiatives]);

  const breadcrumbs = [{ label: 'Início', href: '/' }, { label: 'Iniciativas' }];

  const cover = (
    <PageHeader
      title="Iniciativas"
      aside={
        legislatureRoman ? (
          <span className="font-semibold text-lg">{legislatureRoman} Legislatura</span>
        ) : undefined
      }
      description="As iniciativas apresentadas na Assembleia da República, da mais recente para a mais antiga."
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

  const hasFilters = Boolean(query || selectedType || withVotes || phase);
  const hasSelectedTypeOption =
    !selectedType || (INITIATIVE_TYPES as readonly string[]).includes(selectedType);

  const clearFilters = () => {
    setInput('');
    set({ q: null, tipo: null, votacao: null, fase: null });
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
      <div className="mb-8 space-y-5">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
          <div>
            <label htmlFor="initiative-title" className={labelClass}>
              Palavras do título
            </label>
            <input
              id="initiative-title"
              type="search"
              autoComplete="off"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setInput('');
              }}
              aria-describedby="initiative-title-hint"
              className="field"
            />
            <p id="initiative-title-hint" className="mt-1 text-neutral-10 text-sm">
              Procura no título da iniciativa, com ou sem acentos.
            </p>
          </div>
          <div>
            <label htmlFor="initiative-type" className={labelClass}>
              Tipo
            </label>
            <select
              id="initiative-type"
              value={selectedType}
              onChange={(e) => set({ tipo: e.target.value })}
              className="field"
            >
              <option value="">Todos os tipos</option>
              {!hasSelectedTypeOption && <option value={selectedType}>{selectedType}</option>}
              {INITIATIVE_TYPES.map((typeName) => (
                <option key={typeName} value={typeName}>
                  {typeName}
                </option>
              ))}
            </select>
          </div>
        </div>

        <fieldset>
          <legend className="mb-1 font-semibold text-sm">Votações</legend>
          <div className="flex flex-wrap gap-2">
            <Choice active={!withVotes} onClick={() => set({ votacao: null })}>
              Todas
            </Choice>
            <Choice active={withVotes} onClick={() => set({ votacao: withVotes ? null : 'com' })}>
              Com votação registada
            </Choice>
          </div>
        </fieldset>

        {phase && (
          <p className="flex flex-wrap items-center gap-x-4">
            <span>Só na fase «{phase}».</span>
            <button type="button" onClick={() => set({ fase: null })} className="link min-h-11">
              Mostrar todas as fases
            </button>
          </p>
        )}
      </div>

      <div className="mb-3 flex min-h-8 flex-wrap items-baseline gap-x-4 gap-y-1">
        <p role="status">{countStatus}</p>
        {hasFilters && (
          <button type="button" onClick={clearFilters} className="link min-h-8">
            Limpar filtros
          </button>
        )}
      </div>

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
        <ul
          ref={listRef}
          aria-label="Iniciativas"
          className="type-narrow border-neutral-12 border-t-2"
        >
          {initiatives.map((initiative) => (
            <li key={initiative.id}>
              <InitiativeRow
                initiative={initiative}
                isExpanded={expandedRows.has(initiative.id)}
                onToggle={toggleRow}
              />
            </li>
          ))}
        </ul>
      )}

      {!isLoading && hasNextPage && (
        <button
          type="button"
          onClick={() => {
            if (isFetchingNextPage) return;
            firstNew.current = initiatives.length;
            fetchNextPage();
          }}
          aria-disabled={isFetchingNextPage}
          className="btn-outline mt-4 w-full"
        >
          {isFetchingNextPage ? 'A carregar…' : 'Ver mais iniciativas'}
        </button>
      )}

      <p className="mt-10 max-w-[75ch] text-neutral-10 text-sm">
        Iniciativas legislativas{legislatureRoman ? ` da ${legislatureRoman} Legislatura` : ''}. Os
        votos são registados por grupo parlamentar. <OfficialSource />
      </p>
    </Page>
  );
};

export default InitiativeList;
