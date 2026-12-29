import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { DeputyListTable } from '@/components/DeputyList';
import Footer from '@/components/Footer';
import { LegislatureBadge } from '@/components/LegislatureBadge';
import PageHeader from '@/components/layout/PageHeader';
import Section from '@/components/layout/Section';
import MainNav from '@/components/MainNav';
import { SEO, SEO_CONFIGS } from '@/components/SEO';
import {
  DEPUTY_SORT_OPTIONS,
  type DeputySortKey,
  filterDeputies,
  filterOptions,
  sortDeputies,
  useActiveDeputies,
} from '@/services/deputyList';

const selectClass =
  'w-full h-12 px-4 bg-neutral-2 border border-neutral-6 rounded-full text-neutral-12 focus:ring-2 focus:ring-accent-7 focus:border-accent-7 transition-all';
const labelClass = 'block text-sm font-semibold text-neutral-12 mb-2';

export function DeputyListPage() {
  const { data: deputies = [], isLoading, error } = useActiveDeputies();
  const [partyId, setPartyId] = useState<string | null>(null);
  const [districtId, setDistrictId] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<DeputySortKey>('name');
  const [page, setPage] = useState(1);

  const options = useMemo(() => filterOptions(deputies), [deputies]);
  const visible = useMemo(
    () => sortDeputies(filterDeputies(deputies, { partyId, districtId }), sortKey),
    [deputies, partyId, districtId, sortKey]
  );

  // Any change of filter or order starts again from the first page.
  const fromFirstPage =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setPage(1);
    };
  const changeParty = fromFirstPage(setPartyId);
  const changeDistrict = fromFirstPage(setDistrictId);
  const changeSort = fromFirstPage(setSortKey);

  return (
    <div className="min-h-screen bg-neutral-2 flex flex-col">
      <SEO {...SEO_CONFIGS.deputyList} url="/lista" />
      <MainNav scrollY={0} />

      <PageHeader
        variant="dark"
        breadcrumbs={[{ label: 'Home', href: '/' }, { label: 'Lista' }]}
        title={
          <div className="flex flex-col gap-2">
            <span className="font-serif text-sm uppercase tracking-widest text-accent-11">
              Todos os deputados
            </span>
            <div className="flex items-center gap-3">
              <span>Lista de deputados</span>
              <LegislatureBadge />
            </div>
          </div>
        }
        description="Todos os deputados em funções, por ordem alfabética. Presenças e iniciativas são factos separados, com dados oficiais do Parlamento."
      />

      <Section variant="muted" size="md">
        <div className="max-w-4xl mx-auto">
          <div className="bg-neutral-1 rounded-2xl p-6 mb-6 border border-neutral-5 shadow-sm">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div>
                <label htmlFor="party-filter" className={labelClass}>
                  Partido
                </label>
                <select
                  id="party-filter"
                  value={partyId ?? ''}
                  onChange={(e) => changeParty(e.target.value || null)}
                  className={selectClass}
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
                  onChange={(e) => changeDistrict(e.target.value || null)}
                  className={selectClass}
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
                  onChange={(e) => changeSort(e.target.value as DeputySortKey)}
                  className={selectClass}
                >
                  {DEPUTY_SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {isLoading && (
            <div className="flex justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-accent-9" />
            </div>
          )}

          {error && (
            <div className="bg-danger-3 text-danger-11 p-4 rounded-xl text-center">
              Erro ao carregar a lista de deputados. Tenta novamente mais tarde.
            </div>
          )}

          {!isLoading && !error && (
            <DeputyListTable deputies={visible} page={page} onPageChange={setPage} />
          )}

          <div className="mt-10">
            <p className="text-sm text-neutral-11">
              Presenças: percentagem de reuniões plenárias com presença registada. Iniciativas:
              iniciativas legislativas em que o deputado é autor ou coautor. Nenhum destes números
              mede, sozinho, o trabalho de um deputado.{' '}
              <Link to="/metodologia" className="text-accent-11 underline">
                Ver o que cada indicador mede
              </Link>
              .
            </p>
          </div>
        </div>
      </Section>

      <Footer />
    </div>
  );
}

export default DeputyListPage;
