import { useVirtualizer } from '@tanstack/react-virtual';
import debounce from 'lodash/debounce';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingState } from '@/components/data';
import { Page, PageHeader } from '@/components/layout';
import { PastLegislatureNote } from '@/components/PastLegislatureNote';
import { useInitiatives } from '../../../services/initiatives/useInitiatives';
import InitiativeRow, { type InitiativeData, ROW_GRID } from './InitiativeRow';

// Estimated row heights for virtualization
const COLLAPSED_ROW_HEIGHT = 56;
const EXPANDED_ROW_HEIGHT = 400; // Estimated height for expanded rows

const InitiativeList = () => {
  const { initiatives, metadata, isLoading, isError, error } = useInitiatives();
  const [filterText, setFilterText] = useState('');
  const [selectedPhase, setSelectedPhase] = useState<string>('');
  const [debouncedFilterText, setDebouncedFilterText] = useState('');
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());

  // Ref for the scroll container used by the virtualizer
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Debounce filter text updates
  const debouncedSetFilter = useMemo(
    () => debounce((value: string) => setDebouncedFilterText(value), 300),
    []
  );

  useEffect(() => {
    debouncedSetFilter(filterText);
    return () => {
      debouncedSetFilter.cancel();
    };
  }, [filterText, debouncedSetFilter]);

  // Memoize filtered initiatives
  const filteredInitiatives = useMemo(() => {
    return initiatives.filter((initiative) => {
      const matchesSearch = initiative.IniTitulo.toLowerCase().includes(
        debouncedFilterText.toLowerCase()
      );
      const matchesPhase = selectedPhase ? initiative.latestEvent.Fase === selectedPhase : true;
      return matchesSearch && matchesPhase;
    });
  }, [initiatives, debouncedFilterText, selectedPhase]);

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

  // Get unique phases for filter
  const phases = useMemo(() => {
    const phaseSet = new Set<string>();
    for (const initiative of initiatives) {
      if (initiative.latestEvent.Fase) {
        phaseSet.add(initiative.latestEvent.Fase);
      }
    }
    return Array.from(phaseSet);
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

  // Track previous filter values to detect meaningful changes
  const prevFilterRef = useRef({ filterText: debouncedFilterText, phase: selectedPhase });

  // Reset scroll position to top when filters change
  // This provides a consistent UX when searching or filtering
  useEffect(() => {
    const prevFilter = prevFilterRef.current;
    const filterChanged =
      prevFilter.filterText !== debouncedFilterText || prevFilter.phase !== selectedPhase;

    if (filterChanged && scrollContainerRef.current) {
      // Instant: a smooth scroll is cut short when rows above get measured
      scrollContainerRef.current.scrollTo({ top: 0 });
    }

    // Update the ref for next comparison
    prevFilterRef.current = { filterText: debouncedFilterText, phase: selectedPhase };
  }, [debouncedFilterText, selectedPhase]);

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
        <ErrorState
          title="Erro ao carregar as iniciativas"
          message={error instanceof Error ? error.message : 'Ocorreu um erro inesperado'}
        />
      </Page>
    );
  }

  const phaseCounts = metadata.fasesList ? Object.entries(metadata.totalByFase ?? {}) : [];
  const hasFilters = Boolean(debouncedFilterText || selectedPhase);

  return (
    <Page
      cover={
        <PageHeader
          title="Lista de Iniciativas"
          description="As iniciativas apresentadas na Assembleia da República, com a última fase registada de cada uma."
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
        <input
          type="search"
          placeholder="Pesquisar iniciativas..."
          value={filterText}
          onChange={(e) => setFilterText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setFilterText('');
            }
          }}
          className="field"
          aria-label="Pesquisar iniciativas"
        />
        <select
          value={selectedPhase}
          onChange={(e) => setSelectedPhase(e.target.value)}
          className="field"
          aria-label="Filtrar por fase"
        >
          <option value="">Todas as fases</option>
          {phases.map((phase) => (
            <option key={phase} value={phase}>
              {phase}
            </option>
          ))}
        </select>
      </div>

      {!isLoading && (
        <p className="mb-3">
          {hasFilters
            ? `${filteredInitiatives.length} ${filteredInitiatives.length === 1 ? 'iniciativa encontrada' : 'iniciativas encontradas'}`
            : `A mostrar ${filteredInitiatives.length} ${filteredInitiatives.length === 1 ? 'iniciativa' : 'iniciativas'}`}
        </p>
      )}

      {isLoading ? (
        <div role="status" aria-label="A carregar iniciativas">
          <LoadingState count={12} />
        </div>
      ) : (
        // biome-ignore lint/a11y/useSemanticElements: ARIA table roles on divs enable accessible virtualized grid layouts
        <div role="table" aria-label="Lista de iniciativas" className="type-narrow">
          {/* Column names, outside the scrolling body. Narrow screens stack each row. */}
          {/* biome-ignore lint/a11y/useSemanticElements: ARIA roles required for accessible virtualized table */}
          <div role="rowgroup" className="border-neutral-12 border-t-2 max-md:sr-only">
            {/* biome-ignore lint/a11y/useSemanticElements: ARIA row role for grid layout */}
            {/* biome-ignore lint/a11y/useFocusableInteractive: Header row doesn't need focus */}
            <div role="row" className={`${ROW_GRID} border-neutral-12 border-b py-2`}>
              {/* biome-ignore lint/a11y/useSemanticElements: columnheader role for grid-based table */}
              {/* biome-ignore lint/a11y/useFocusableInteractive: header of a read-only role="table"; nothing to activate */}
              <div role="columnheader" aria-label="Expandir/recolher">
                <span className="sr-only">Expandir</span>
              </div>
              {['#', 'Fase', 'Título', 'Ações'].map((column) => (
                // biome-ignore lint/a11y/useSemanticElements: columnheader role for grid-based table
                // biome-ignore lint/a11y/useFocusableInteractive: header of a read-only role="table"; nothing to activate
                <div key={column} role="columnheader" className="font-bold last:justify-self-end">
                  {column}
                </div>
              ))}
            </div>
          </div>

          {/* Virtualized Table Body. The height is bounded so that only visible rows render. */}
          {/* biome-ignore lint/a11y/useSemanticElements: rowgroup role for virtualized table body */}
          <div
            ref={scrollContainerRef}
            role="rowgroup"
            className="max-h-[75dvh] overflow-y-auto border-neutral-12 border-b-2 max-md:border-t-2"
          >
            {filteredInitiatives.length === 0 ? (
              // biome-ignore lint/a11y/useSemanticElements: row/cell roles for empty state in table
              // biome-ignore lint/a11y/useFocusableInteractive: Empty state row doesn't need focus
              <div role="row">
                {/* biome-ignore lint/a11y/useSemanticElements: cell role for table consistency */}
                <div role="cell">
                  <EmptyState
                    className="border-t-0"
                    title={
                      hasFilters
                        ? 'Não há iniciativas com esses critérios.'
                        : 'Não há iniciativas disponíveis.'
                    }
                    description={hasFilters ? 'Tenta ajustar a pesquisa ou o filtro.' : undefined}
                  />
                </div>
              </div>
            ) : (
              <div
                style={{
                  height: `${virtualizer.getTotalSize()}px`,
                  width: '100%',
                  position: 'relative',
                }}
              >
                {virtualizer.getVirtualItems().map((virtualRow) => {
                  const initiative = filteredInitiatives[virtualRow.index];
                  // Defensive check: skip rendering if initiative is undefined
                  // This can happen briefly during rapid filter changes
                  if (!initiative) return null;

                  const isExpanded = expandedRows.has(initiative.IniId);
                  return (
                    <div
                      key={virtualRow.key}
                      data-index={virtualRow.index}
                      ref={virtualizer.measureElement}
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '100%',
                        transform: `translateY(${virtualRow.start}px)`,
                      }}
                    >
                      <InitiativeRow
                        initiative={initiative as InitiativeData}
                        isExpanded={isExpanded}
                        onToggle={toggleRow}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </Page>
  );
};

export default InitiativeList;
