import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { OfficialSource } from '@/components/DataSource';
import { DeputyListTable } from '@/components/DeputyList';
import { ErrorState, LoadingState } from '@/components/data';
import { LegislatureBadge } from '@/components/LegislatureBadge';
import { Page, PageHeader } from '@/components/layout';
import { SEO, SEO_CONFIGS } from '@/components/SEO';
import {
  DEPUTY_SORT_OPTIONS,
  type DeputySortKey,
  filterDeputies,
  filterOptions,
  sortDeputies,
  useActiveDeputies,
} from '@/services/deputyList';

const labelClass = 'mb-1 block font-semibold text-sm';

export function DeputyListPage() {
  const { data: deputies = [], isLoading, error } = useActiveDeputies();
  const [partyId, setPartyId] = useState<string | null>(null);
  const [districtId, setDistrictId] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<DeputySortKey>('name');

  const options = useMemo(() => filterOptions(deputies), [deputies]);
  const visible = useMemo(
    () => sortDeputies(filterDeputies(deputies, { partyId, districtId }), sortKey),
    [deputies, partyId, districtId, sortKey]
  );

  return (
    <>
      <SEO {...SEO_CONFIGS.deputyList} url="/lista" />
      <Page
        cover={
          <PageHeader
            title="Lista de deputados"
            aside={<LegislatureBadge className="font-semibold text-lg" />}
            description="Todos os deputados em funções, por ordem alfabética, com as presenças em plenário e as iniciativas de cada um."
          />
        }
      >
        <div className="mb-8 grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="party-filter" className={labelClass}>
              Partido
            </label>
            <select
              id="party-filter"
              value={partyId ?? ''}
              onChange={(e) => setPartyId(e.target.value || null)}
              className="field"
            >
              <option value="">Todos os partidos</option>
              {options.parties.map((party) => (
                <option key={party.id} value={party.id}>
                  {party.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="district-filter" className={labelClass}>
              Distrito
            </label>
            <select
              id="district-filter"
              value={districtId ?? ''}
              onChange={(e) => setDistrictId(e.target.value || null)}
              className="field"
            >
              <option value="">Todos os distritos</option>
              {options.districts.map((district) => (
                <option key={district.id} value={district.id}>
                  {district.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="sort-order" className={labelClass}>
              Ordenar por
            </label>
            <select
              id="sort-order"
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as DeputySortKey)}
              className="field"
            >
              {DEPUTY_SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {isLoading && <LoadingState count={16} />}

        {error && (
          <ErrorState
            title="Erro ao carregar a lista de deputados"
            message="Tenta novamente mais tarde."
          />
        )}

        {!isLoading && !error && <DeputyListTable deputies={visible} byName={sortKey === 'name'} />}

        <p className="mt-10 max-w-[75ch] text-neutral-10 text-sm">
          Presenças: percentagem de reuniões plenárias com presença registada. Iniciativas:
          iniciativas legislativas em que o deputado é autor ou coautor. Nenhum destes números mede,
          sozinho, o trabalho de um deputado.{' '}
          <Link to="/metodologia" className="link">
            Ver o que cada indicador mede
          </Link>
          . <OfficialSource />
        </p>
      </Page>
    </>
  );
}

export default DeputyListPage;
