import { useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { legislatureToRoman } from 'shared';
import { OfficialSource } from '@/components/DataSource';
import { EmptyState, ErrorState, LoadingState } from '@/components/data';
import { Page, PageHeader } from '@/components/layout';
import { PartyMark } from '@/components/PartyMark';
import { useUrlFilters, useUrlText } from '@/hooks/useUrlFilters';
import { readableName } from '@/lib/names';
import { cn } from '@/lib/utils';
import { useCurrentLegislature } from '@/services/legislature';
import {
  deputyDisplayName,
  latestDeputyStatus,
  useParliamentDeputies,
  useParliamentSummary,
} from '@/services/parliament';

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

const ParliamentList = () => {
  const { get, set } = useUrlFilters();
  const { input, setInput, value: query } = useUrlText('q');
  const selectedDistrict = get('circulo');
  const selectedParty = get('partido');
  const includeFormer = get('mandato') === 'todos';

  const { data: activeLegislature, isPending: isLegislaturePending } = useCurrentLegislature();
  const legislatureNumber = activeLegislature?.number ?? null;

  const { data: summary, isLoading: isSummaryLoading } = useParliamentSummary(legislatureNumber, {
    enabled: !isLegislaturePending,
  });

  const {
    data,
    isLoading: isDeputiesLoading,
    isError,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useParliamentDeputies(
    {
      search: query,
      district: selectedDistrict || null,
      party: selectedParty || null,
      legislature: legislatureNumber,
      includeFormer,
    },
    { enabled: !isLegislaturePending }
  );

  const deputies = useMemo(() => data?.pages.flatMap((page) => page.items) ?? [], [data]);
  const totalCount = data?.pages[0]?.totalCount ?? null;
  const isLoading = isLegislaturePending || isDeputiesLoading;

  const legislatureRoman = useMemo(() => {
    if (activeLegislature?.roman) return activeLegislature.roman;
    const firstLegislature = deputies[0]?.legislature;
    return firstLegislature != null ? legislatureToRoman(firstLegislature) : null;
  }, [activeLegislature?.roman, deputies]);

  // «Ver mais» moves focus to the first newly appended deputy so keyboard users keep their place.
  const firstNew = useRef<number | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (firstNew.current === null || deputies.length <= firstNew.current) return;
    const links = listRef.current?.querySelectorAll<HTMLAnchorElement>('a[href^="/deputado/"]');
    links?.[firstNew.current]?.focus();
    firstNew.current = null;
  }, [deputies.length]);

  const parties = summary?.parties ?? [];
  const districts = summary?.districts ?? [];
  const hasSelectedDistrictOption =
    !selectedDistrict || districts.some((d) => d.name === selectedDistrict);
  const hasSelectedPartyOption = !selectedParty || parties.some((p) => p.acronym === selectedParty);

  const hasActiveFilters = Boolean(query || selectedDistrict || selectedParty || includeFormer);

  const clearFilters = () => {
    setInput('');
    set({ q: null, circulo: null, partido: null, mandato: null });
  };

  const cover = (
    <PageHeader
      title="Parlamento"
      aside={
        legislatureRoman ? (
          <span className="font-semibold text-lg">{legislatureRoman} Legislatura</span>
        ) : undefined
      }
      description="Os deputados em funções na Assembleia da República, por ordem alfabética, com opção para ver também quem ocupou lugar anteriormente nesta legislatura."
      breadcrumbs={[{ label: 'Início', href: '/' }, { label: 'Parlamento' }]}
    />
  );

  if (isError) {
    return (
      <Page cover={cover}>
        <ErrorState
          title="Erro ao carregar dados"
          message="A lista vem do Parlamento e não chegou. Tenta outra vez dentro de uns minutos."
          onRetry={() => refetch()}
        />
      </Page>
    );
  }

  const facts = [
    {
      label: 'Deputados em funções',
      value: summary?.totalDeputies != null ? String(summary.totalDeputies) : 'sem dados',
    },
    {
      label: 'Círculos eleitorais',
      value: summary ? String(districts.length) : 'sem dados',
    },
    {
      label: 'Partidos',
      value: summary ? String(parties.length) : 'sem dados',
    },
  ];

  const countStatus = (() => {
    if (isLoading) return 'A carregar deputados…';
    if (deputies.length === 0) return 'Nenhum deputado encontrado';
    const shown = deputies.length;
    const scopeSuffix = includeFormer ? ' (em funções e mandatos anteriores)' : ' em funções';
    if (hasNextPage) {
      return totalCount !== null
        ? `A mostrar ${shown} de ${totalCount} deputados${scopeSuffix}, por ordem alfabética`
        : `A mostrar ${shown} deputados${scopeSuffix}, por ordem alfabética`;
    }
    const total = totalCount ?? shown;
    return `${total} ${total === 1 ? 'deputado' : 'deputados'}${scopeSuffix}, por ordem alfabética`;
  })();

  return (
    <Page cover={cover}>
      {!isLoading && !isSummaryLoading && (
        <dl className="mb-10 flex flex-wrap gap-x-12 gap-y-3">
          {facts.map((fact) => (
            <div key={fact.label} className="flex items-baseline gap-2">
              <dt className="order-2">{fact.label}</dt>
              <dd className="font-bold text-2xl tabular-nums">{fact.value}</dd>
            </div>
          ))}
        </dl>
      )}

      <div className="mb-8 space-y-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="parliament-name" className={labelClass}>
              Nome
            </label>
            <input
              id="parliament-name"
              type="search"
              autoComplete="off"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setInput('');
              }}
              aria-describedby="parliament-name-hint"
              className="field"
            />
            <p id="parliament-name-hint" className="mt-1 text-neutral-10 text-sm">
              Procura pelo nome parlamentar ou completo, com ou sem acentos.
            </p>
          </div>
          <div>
            <label htmlFor="parliament-district" className={labelClass}>
              Círculo
            </label>
            <select
              id="parliament-district"
              value={selectedDistrict}
              onChange={(e) => set({ circulo: e.target.value })}
              className="field"
            >
              <option value="">Todos os círculos</option>
              {!hasSelectedDistrictOption && (
                <option value={selectedDistrict}>{readableName(selectedDistrict)}</option>
              )}
              {districts.map((district) => (
                <option key={district.id} value={district.name}>
                  {readableName(district.name)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="parliament-party" className={labelClass}>
              Partido
            </label>
            <select
              id="parliament-party"
              value={selectedParty}
              onChange={(e) => set({ partido: e.target.value })}
              className="field"
            >
              <option value="">Todos os partidos</option>
              {!hasSelectedPartyOption && <option value={selectedParty}>{selectedParty}</option>}
              {parties.map((party) => (
                <option key={party.id} value={party.acronym}>
                  {party.acronym}
                </option>
              ))}
            </select>
          </div>
        </div>

        <fieldset>
          <legend className="mb-1 font-semibold text-sm">Mandato</legend>
          <div className="flex flex-wrap gap-2">
            <Choice active={!includeFormer} onClick={() => set({ mandato: null })}>
              Em funções
            </Choice>
            <Choice
              active={includeFormer}
              onClick={() => set({ mandato: includeFormer ? null : 'todos' })}
            >
              Em funções e mandatos anteriores
            </Choice>
          </div>
          <p className="mt-1.5 max-w-[70ch] text-neutral-10 text-sm">
            «Em funções e mandatos anteriores» inclui quem ocupou lugar nesta legislatura (efetivo
            ou efetivo temporário) e já cessou ou suspendeu o mandato. Suplentes que nunca tomaram
            posse ficam de fora.
          </p>
        </fieldset>
      </div>

      <div className="mb-3 flex min-h-8 flex-wrap items-baseline gap-x-4 gap-y-1">
        <p role="status">{countStatus}</p>
        {hasActiveFilters && (
          <button type="button" onClick={clearFilters} className="link min-h-8">
            Limpar filtros
          </button>
        )}
      </div>

      {isLoading && <LoadingState count={16} />}

      {!isLoading && deputies.length === 0 && (
        <EmptyState
          title="Sem deputados"
          description={
            hasActiveFilters
              ? 'Nenhum deputado corresponde a estes filtros.'
              : 'Não há deputados em funções disponíveis para esta legislatura.'
          }
        />
      )}

      {!isLoading && deputies.length > 0 && (
        <ul
          ref={listRef}
          aria-label="Deputados do Parlamento"
          className="type-narrow gap-x-10 border-neutral-12 border-t-2 pt-1 md:columns-2"
        >
          {deputies.map((deputy) => {
            const displayName = deputyDisplayName(deputy);
            const fullName = readableName(deputy.name);
            const showFullName = fullName !== displayName;
            const status = latestDeputyStatus(deputy);
            const districtName = deputy.districts?.name
              ? readableName(deputy.districts.name)
              : 'sem dados';

            return (
              <li key={deputy.id} className="break-inside-avoid">
                <Link
                  to={`/deputado/${deputy.id}`}
                  className="group flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-1 py-1.5 hover:bg-yellow hover:text-ink"
                >
                  <span className="min-w-0">
                    <span className="block font-semibold text-lg leading-tight">{displayName}</span>
                    {showFullName && (
                      <span className="block text-neutral-10 text-sm leading-tight group-hover:text-current">
                        {fullName}
                      </span>
                    )}
                  </span>
                  <span className="flex flex-wrap items-baseline justify-end gap-x-2 text-right text-sm">
                    {status && status !== 'Efetivo' && <span className="italic">{status}</span>}
                    {deputy.parties?.acronym ? (
                      <PartyMark acronym={deputy.parties.acronym} color={deputy.parties.color} />
                    ) : (
                      <span>sem dados</span>
                    )}
                    <span>{districtName}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {!isLoading && hasNextPage && (
        <button
          type="button"
          onClick={() => {
            if (isFetchingNextPage) return;
            firstNew.current = deputies.length;
            fetchNextPage();
          }}
          aria-disabled={isFetchingNextPage}
          className="btn-outline mt-4 w-full"
        >
          {isFetchingNextPage ? 'A carregar…' : 'Ver mais deputados'}
        </button>
      )}

      <p className="mt-10 max-w-[75ch] text-neutral-10 text-sm">
        Registo de deputados
        {legislatureRoman ? ` da ${legislatureRoman} Legislatura` : ''}. Por omissão mostra apenas
        os deputados em funções; suplentes que nunca tomaram posse ficam de fora. Para ver presenças
        em plenário e iniciativas por deputado, consulta a{' '}
        <Link to="/lista" className="link">
          lista de deputados
        </Link>
        . <OfficialSource />
      </p>
    </Page>
  );
};

export default ParliamentList;
