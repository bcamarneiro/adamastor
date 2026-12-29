import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import { EmptyState, ErrorState, LoadingState } from '@/components/data';
import { Page, PageHeader } from '@/components/layout';
import { PartyMark } from '@/components/PartyMark';
import { PastLegislatureNote } from '@/components/PastLegislatureNote';
import { readableName } from '@/lib/names';
import { PARTY_COLORS } from '@/services/parliament/constants';
import { useParliament } from '@/services/parliament/useParliament';
import { useDeputyIdMap } from '@/services/reportCard/useDeputyIdMap';

const ParliamentList = () => {
  const { parliament, metadata, isLoading, isError } = useParliament();
  const { data: deputyIdMap } = useDeputyIdMap();
  const [filterText, setFilterText] = useState('');
  const [selectedDistrict, setSelectedDistrict] = useState<string>('');
  const [selectedParty, setSelectedParty] = useState<string>('');

  // Memoize filtered MPs
  const filteredMPs = useMemo(() => {
    if (!parliament?.Deputados) return [];
    return parliament.Deputados.filter((mp) => {
      const matchesSearch =
        mp.DepNomeCompleto.toLowerCase().includes(filterText.toLowerCase()) ||
        mp.DepNomeParlamentar.toLowerCase().includes(filterText.toLowerCase());
      const matchesDistrict = selectedDistrict ? mp.DepCPDes === selectedDistrict : true;
      const matchesParty = selectedParty
        ? mp.DepGP[mp.DepGP.length - 1]?.gpSigla === selectedParty
        : true;
      return matchesSearch && matchesDistrict && matchesParty;
    });
  }, [parliament?.Deputados, filterText, selectedDistrict, selectedParty]);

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
  const hasActiveFilters = filterText || selectedDistrict || selectedParty;

  // Clear all filters
  const clearFilters = () => {
    setFilterText('');
    setSelectedDistrict('');
    setSelectedParty('');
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
        />
      </Page>
    );
  }

  const facts = [
    { label: 'Deputados', value: metadata?.total ?? 0 },
    { label: 'Círculos Eleitorais', value: districts.length },
    { label: 'Partidos', value: parties.length },
  ];

  return (
    <Page cover={cover}>
      <PastLegislatureNote legislature={parliament?.legislature}>
        Os deputados em funções estão na{' '}
        <Link to="/lista" className="link">
          Lista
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
        <input
          type="search"
          placeholder="Pesquisar deputados..."
          value={filterText}
          onChange={(e) => setFilterText(e.target.value)}
          className="field"
          aria-label="Pesquisar deputados"
        />
        <select
          value={selectedDistrict}
          onChange={(e) => setSelectedDistrict(e.target.value)}
          className="field"
          aria-label="Filtrar por círculo"
        >
          <option value="">Todos os círculos</option>
          {districts.map((district) => (
            <option key={district.cpId} value={district.cpDes}>
              {readableName(district.cpDes)}
            </option>
          ))}
        </select>
        <select
          value={selectedParty}
          onChange={(e) => setSelectedParty(e.target.value)}
          className="field"
          aria-label="Filtrar por partido"
        >
          <option value="">Todos os partidos</option>
          {parties.map((party) => (
            <option key={party} value={party}>
              {party}
            </option>
          ))}
        </select>
      </div>

      {isLoading && <LoadingState count={16} />}

      {!isLoading && (
        <div className="mb-3 flex min-h-8 flex-wrap items-baseline gap-x-4 gap-y-1">
          <p>
            {hasActiveFilters
              ? `${filteredMPs.length} ${filteredMPs.length === 1 ? 'deputado encontrado' : 'deputados encontrados'}`
              : `A mostrar ${filteredMPs.length} deputados`}
          </p>
          {hasActiveFilters && (
            <button type="button" onClick={clearFilters} className="link min-h-8">
              Limpar todos
            </button>
          )}
        </div>
      )}

      {!isLoading && filteredMPs.length === 0 && (
        <EmptyState
          title="Sem deputados"
          description="Nenhum deputado corresponde a estes filtros."
          action={
            hasActiveFilters && (
              <button type="button" className="btn" onClick={clearFilters}>
                Limpar filtros
              </button>
            )
          }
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
                <span className="flex shrink-0 flex-wrap justify-end gap-x-2 text-sm">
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
                    aria-label={`Ver perfil de ${readableName(mp.DepNomeParlamentar)}`}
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
