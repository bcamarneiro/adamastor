import { useMemo } from 'react';
import { Link } from 'react-router-dom';

import { EmptyState, ErrorState, LoadingState } from '@/components/data';
import { Page, PageHeader } from '@/components/layout';
import { PartyMark } from '@/components/PartyMark';
import { PastLegislatureNote } from '@/components/PastLegislatureNote';
import { useUrlFilters, useUrlText } from '@/hooks/useUrlFilters';
import { readableName } from '@/lib/names';
import { matchesQuery } from '@/lib/text';
import { PARTY_COLORS } from '@/services/parliament/constants';
import { useParliament } from '@/services/parliament/useParliament';
import { useDeputyIdMap } from '@/services/reportCard/useDeputyIdMap';

const labelClass = 'mb-1 block font-semibold text-sm';

const ParliamentList = () => {
  const { parliament, metadata, isLoading, isError, refetch } = useParliament();
  const { data: deputyIdMap } = useDeputyIdMap();
  const { get, set } = useUrlFilters();
  const { input, setInput, value: query } = useUrlText('q');
  const selectedDistrict = get('circulo');
  const selectedParty = get('partido');

  // Memoize filtered MPs
  const filteredMPs = useMemo(() => {
    if (!parliament?.Deputados) return [];
    return parliament.Deputados.filter((mp) => {
      const matchesSearch = matchesQuery(`${mp.DepNomeCompleto} ${mp.DepNomeParlamentar}`, query);
      const matchesDistrict = selectedDistrict ? mp.DepCPDes === selectedDistrict : true;
      const matchesParty = selectedParty
        ? mp.DepGP[mp.DepGP.length - 1]?.gpSigla === selectedParty
        : true;
      return matchesSearch && matchesDistrict && matchesParty;
    });
  }, [parliament?.Deputados, query, selectedDistrict, selectedParty]);

  // Get unique parties for filter
  const parties = useMemo(() => {
    if (!parliament?.Deputados) return [];
    const partySet = new Set<string>();
    for (const mp of parliament.Deputados) {
      const currentParty = mp.DepGP[mp.DepGP.length - 1]?.gpSigla;
      if (currentParty) {
        partySet.add(currentParty);
      }
    }
    return Array.from(partySet).sort();
  }, [parliament?.Deputados]);

  // Get districts for filter
  const districts = useMemo(() => {
    if (!parliament?.CirculosEleitorais) return [];
    return [...parliament.CirculosEleitorais].sort((a, b) => a.cpDes.localeCompare(b.cpDes, 'pt'));
  }, [parliament?.CirculosEleitorais]);

  // Check if any filters are active
  const hasActiveFilters = Boolean(query || selectedDistrict || selectedParty);

  // Clear all filters
  const clearFilters = () => {
    setInput('');
    set({ q: null, circulo: null, partido: null });
  };

  const cover = (
    <PageHeader
      title="Parlamento"
      description="Os 230 deputados eleitos para a Assembleia da República e quem os substituiu, com o círculo de cada um."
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
    { label: 'Deputados, contando quem substituiu e foi substituído', value: metadata?.total ?? 0 },
    { label: 'Círculos eleitorais', value: districts.length },
    { label: 'Partidos', value: parties.length },
  ];

  return (
    <Page cover={cover}>
      <PastLegislatureNote legislature={parliament?.legislature}>
        Os deputados em funções estão na{' '}
        <Link to="/lista" className="link">
          página dos deputados
        </Link>
        .
      </PastLegislatureNote>
      {!isLoading && (
        <dl className="mb-10 flex flex-wrap gap-x-12 gap-y-3">
          {facts.map((fact) => (
            <div key={fact.label} className="flex items-baseline gap-2">
              <dt className="order-2">{fact.label}</dt>
              <dd className="font-bold text-2xl tabular-nums">{fact.value}</dd>
            </div>
          ))}
        </dl>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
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
            className="field"
          />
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
            {districts.map((district) => (
              <option key={district.cpId} value={district.cpDes}>
                {readableName(district.cpDes)}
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
            {parties.map((party) => (
              <option key={party} value={party}>
                {party}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mb-3 flex min-h-8 flex-wrap items-baseline gap-x-4 gap-y-1">
        <p role="status">
          {isLoading
            ? 'A carregar deputados'
            : `${filteredMPs.length} ${filteredMPs.length === 1 ? 'deputado' : 'deputados'}`}
        </p>
        {hasActiveFilters && (
          <button type="button" onClick={clearFilters} className="link min-h-8">
            Limpar filtros
          </button>
        )}
      </div>

      {isLoading && <LoadingState count={16} />}

      {!isLoading && filteredMPs.length === 0 && (
        <EmptyState
          title="Sem deputados"
          description="Nenhum deputado corresponde a estes filtros."
        />
      )}

      {!isLoading && filteredMPs.length > 0 && (
        <ul className="type-narrow gap-x-10 border-neutral-12 border-t-2 pt-1 md:columns-2">
          {filteredMPs.map((mp) => {
            const party = mp.DepGP[mp.DepGP.length - 1]?.gpSigla;
            const status = mp.DepSituacao[mp.DepSituacao.length - 1]?.sioDes;
            const deputyId = deputyIdMap?.get(String(mp.DepId));

            const row = (
              <>
                <span className="min-w-0">
                  <span className="block font-semibold text-lg leading-tight">
                    {readableName(mp.DepNomeParlamentar)}
                  </span>
                  <span className="block text-neutral-10 text-sm leading-tight group-hover:text-current">
                    {readableName(mp.DepNomeCompleto)}
                  </span>
                </span>
                <span className="flex max-w-1/2 shrink-0 flex-wrap justify-end gap-x-2 text-right text-sm">
                  {status && status !== 'Efetivo' && <span className="italic">{status}</span>}
                  <PartyMark acronym={party} color={PARTY_COLORS[party]} />
                  <span>{readableName(mp.DepCPDes)}</span>
                </span>
              </>
            );
            const rowClass = 'flex min-h-14 items-center justify-between gap-4 py-1.5';

            return (
              <li key={mp.DepId} className="break-inside-avoid">
                {deputyId ? (
                  <Link
                    to={`/deputado/${deputyId}`}
                    className={`group hover:bg-yellow hover:text-ink ${rowClass}`}
                  >
                    {row}
                  </Link>
                ) : (
                  <div className={rowClass}>{row}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Page>
  );
};

export default ParliamentList;
