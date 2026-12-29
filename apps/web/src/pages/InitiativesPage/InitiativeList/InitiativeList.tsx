import { useVirtualizer } from '@tanstack/react-virtual';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingState } from '@/components/data';
import { Page, PageHeader } from '@/components/layout';
import { PastLegislatureNote } from '@/components/PastLegislatureNote';
import { useUrlFilters, useUrlText } from '@/hooks/useUrlFilters';
import { matchesQuery } from '@/lib/text';
import { useInitiatives } from '../../../services/initiatives/useInitiatives';
import InitiativeRow, { type InitiativeData } from './InitiativeRow';

// Estimated row heights for virtualization
const COLLAPSED_ROW_HEIGHT = 72;
const EXPANDED_ROW_HEIGHT = 400; // Estimated height for expanded rows

const labelClass = 'mb-1 block font-semibold text-sm';

const time = (event: { DataFase: string | Date }) => new Date(event.DataFase).getTime() || 0;

const InitiativeList = () => {
  const { initiatives, metadata, isLoading, isError, refetch } = useInitiatives();
  const { get, set } = useUrlFilters();
  const { input, setInput, value: query } = useUrlText('q');
  const phase = get('fase');
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());

  // Ref for the scroll container used by the virtualizer
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Most recent phase first, as the page says. The file comes in no stated order.
  const sortedInitiatives = useMemo(
    () => [...initiatives].sort((a, b) => time(b.latestEvent) - time(a.latestEvent)),
    [initiatives]
  );

  const filteredInitiatives = useMemo(
    () =>
      sortedInitiatives.filter(
        (initiative) =>
          matchesQuery(initiative.IniTitulo, query) &&
          (!phase || initiative.latestEvent.Fase?.trim() === phase)
      ),
    [sortedInitiatives, query, phase]
  );

  // Memoize toggle callback to prevent unnecessary re-renders in virtualized rows
  const toggleRow = useCallback((initiativeId: string) => {
    setExpandedRows((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(initiativeId)) {
        newSet.delete(initiativeId);
      } else {
        newSet.add(initiativeId);
      }
      return newSet;
    });
  }, []);

  const phases = useMemo(() => {
    const names = new Set(initiatives.map((i) => i.latestEvent.Fase?.trim()).filter(Boolean));
    return Array.from(names).sort((a, b) => a.localeCompare(b, 'pt'));
  }, [initiatives]);

  // Clear expanded rows that are no longer in filtered results
  // This prevents stale expanded state for filtered-out items
  useEffect(() => {
    setExpandedRows((prev) => {
      if (prev.size === 0) return prev;

      const filteredIds = new Set(filteredInitiatives.map((i) => i.IniId));
      const hasStaleExpanded = Array.from(prev).some((id) => !filteredIds.has(id));

      if (!hasStaleExpanded) return prev;

      const newSet = new Set<string>();
      for (const id of prev) {
        if (filteredIds.has(id)) {
          newSet.add(id);
        }
      }
      return newSet;
    });
    // Only depend on filteredInitiatives, not expandedRows (would cause infinite loop)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredInitiatives]);

  // A new filter starts reading from the top. Instant: a smooth scroll is cut short when
  // rows above get measured.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the filters change
  useEffect(() => {
    scrollContainerRef.current?.scrollTo?.({ top: 0 });
  }, [query, phase]);

  // Memoize virtualizer configuration functions to prevent unnecessary recreations
  const getScrollElement = useCallback(() => scrollContainerRef.current, []);

  const estimateSize = useCallback(
    (index: number) => {
      const initiative = filteredInitiatives[index];
      if (!initiative) return COLLAPSED_ROW_HEIGHT;
      return expandedRows.has(initiative.IniId) ? EXPANDED_ROW_HEIGHT : COLLAPSED_ROW_HEIGHT;
    },
    [filteredInitiatives, expandedRows]
  );

  const getItemKey = useCallback(
    (index: number) => filteredInitiatives[index]?.IniId ?? `fallback-${index}`,
    [filteredInitiatives]
  );

  // Set up the virtualizer for efficient rendering of large lists
  // Only enable when we have data to virtualize
  const virtualizer = useVirtualizer({
    count: filteredInitiatives.length,
    getScrollElement,
    estimateSize,
    getItemKey,
    overscan: 5, // Render 5 extra rows above/below viewport for smooth scrolling
    enabled: !isLoading && filteredInitiatives.length > 0,
  });

  const breadcrumbs = [{ label: 'Início', href: '/' }, { label: 'Iniciativas' }];

  // Keep the reading position when a row above the view changes height. Read the
  // position from the DOM: the virtualizer's own lags behind a jump to the top,
  // and correcting from the old one would scroll the reader back down.
  virtualizer.shouldAdjustScrollPositionOnItemSizeChange = (item) =>
    item.start < (scrollContainerRef.current?.scrollTop ?? 0);

  if (isError) {
    return (
      <Page cover={<PageHeader title="Iniciativas" breadcrumbs={breadcrumbs} />}>
        <ErrorState title="Erro ao carregar as iniciativas" onRetry={() => refetch()} />
      </Page>
    );
  }

  const clearFilters = () => {
    setInput('');
    set({ q: null, fase: null });
  };

  const phaseCounts = metadata.fasesList ? Object.entries(metadata.totalByFase ?? {}) : [];
  const hasFilters = Boolean(query || phase);

  return (
    <Page
      cover={
        <PageHeader
          title="Iniciativas"
          description="As iniciativas apresentadas na Assembleia da República, da que teve a fase mais recente para a mais antiga."
          breadcrumbs={breadcrumbs}
        />
      }
    >
      <PastLegislatureNote legislature={initiatives[0]?.IniLeg}>
        As votações da legislatura atual estão em{' '}
        <Link to="/votacoes" className="link">
          Votações
        </Link>
        .
      </PastLegislatureNote>
      {!isLoading && (
        <details className="mb-8 border-neutral-5 border-y">
          <summary className="min-h-11 cursor-pointer py-2.5 font-bold">Resumo por fase</summary>
          <p className="pb-3">
            Total de iniciativas: <strong className="tabular-nums">{metadata.total}</strong>
          </p>
          <ul className="type-narrow gap-x-10 pb-3 sm:columns-2 lg:columns-3">
            {phaseCounts.map(([key, value]) => (
              <li key={key} className="flex break-inside-avoid items-baseline gap-2 py-1">
                <span className="min-w-0">{metadata.fasesList?.[key]}</span>
                <span className="leader" aria-hidden="true" />
                <span className="font-bold">{value}</span>
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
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
            className="field"
          />
        </div>
        <div>
          <label htmlFor="initiative-phase" className={labelClass}>
            Última fase
          </label>
          <select
            id="initiative-phase"
            value={phase}
            onChange={(e) => set({ fase: e.target.value })}
            className="field"
          >
            <option value="">Todas as fases</option>
            {phases.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mb-3 flex min-h-8 flex-wrap items-baseline gap-x-4 gap-y-1">
        <p role="status">
          {isLoading
            ? 'A carregar iniciativas'
            : `${filteredInitiatives.length} ${filteredInitiatives.length === 1 ? 'iniciativa' : 'iniciativas'}`}
        </p>
        {hasFilters && (
          <button type="button" onClick={clearFilters} className="link min-h-8">
            Limpar filtros
          </button>
        )}
      </div>

      {isLoading && <LoadingState count={12} />}

      {!isLoading && filteredInitiatives.length === 0 && (
        <EmptyState
          title={
            hasFilters
              ? 'Não há iniciativas com esses critérios.'
              : 'Não há iniciativas disponíveis.'
          }
          description={hasFilters ? 'Tenta ajustar a pesquisa ou o filtro.' : undefined}
        />
      )}

      {!isLoading && filteredInitiatives.length > 0 && (
        // The height is bounded so that only the visible rows render.
        <div
          ref={scrollContainerRef}
          className="type-narrow max-h-[75dvh] overflow-y-auto border-neutral-12 border-y-2"
        >
          <ul
            aria-label="Iniciativas"
            className="relative w-full"
            style={{ height: `${virtualizer.getTotalSize()}px` }}
          >
            {virtualizer.getVirtualItems().map((virtualRow) => {
              const initiative = filteredInitiatives[virtualRow.index];
              // Undefined for a moment when the filters change quickly
              if (!initiative) return null;

              return (
                <li
                  key={virtualRow.key}
                  data-index={virtualRow.index}
                  ref={virtualizer.measureElement}
                  aria-setsize={filteredInitiatives.length}
                  aria-posinset={virtualRow.index + 1}
                  className="absolute top-0 left-0 w-full"
                  style={{ transform: `translateY(${virtualRow.start}px)` }}
                >
                  <InitiativeRow
                    initiative={initiative as InitiativeData}
                    isExpanded={expandedRows.has(initiative.IniId)}
                    onToggle={toggleRow}
                  />
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Page>
  );
};

export default InitiativeList;
