import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { OfficialSource } from '@/components/DataSource';
import { DeputyListTable } from '@/components/DeputyList';
import { ErrorState, LoadingState } from '@/components/data';
import { LegislatureBadge } from '@/components/LegislatureBadge';
import { Page, PageHeader } from '@/components/layout';
import { SEO, SEO_CONFIGS } from '@/components/SEO';
import { useUrlFilters, useUrlText } from '@/hooks/useUrlFilters';
import {
  DEPUTY_SORT_OPTIONS,
  filterDeputies,
  filterOptions,
  sortDeputies,
  useActiveDeputies,
} from '@/services/deputyList';

const labelClass = 'mb-1 block font-semibold text-sm';

export function DeputyListPage() {
  const { data: deputies = [], isLoading, error, refetch } = useActiveDeputies();
  const { get, set } = useUrlFilters();
  const { input, setInput, value: query } = useUrlText('q');
  const party = get('partido');
  const district = get('circulo');
  const sortKey = DEPUTY_SORT_OPTIONS.find((o) => o.value === get('ordem'))?.value ?? 'name';

  const options = useMemo(() => filterOptions(deputies), [deputies]);
  const visible = useMemo(
    () => sortDeputies(filterDeputies(deputies, { query, party, district }), sortKey),
    [deputies, query, party, district, sortKey]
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
        <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="name-filter" className={labelClass}>
              Nome
            </label>
            <input
              id="name-filter"
              type="search"
              autoComplete="off"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className="field"
            />
          </div>

          <div>
            <label htmlFor="party-filter" className={labelClass}>
              Partido
            </label>
            <select
              id="party-filter"
              value={party}
              onChange={(e) => set({ partido: e.target.value })}
              className="field"
            >
              <option value="">Todos os partidos</option>
              {options.parties.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="district-filter" className={labelClass}>
              Círculo eleitoral
            </label>
            <select
              id="district-filter"
              value={district}
              onChange={(e) => set({ circulo: e.target.value })}
              className="field"
            >
              <option value="">Todos os círculos</option>
              {options.districts.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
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
              onChange={(e) => set({ ordem: e.target.value === 'name' ? null : e.target.value })}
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
          <ErrorState title="Erro ao carregar a lista de deputados" onRetry={() => refetch()} />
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
