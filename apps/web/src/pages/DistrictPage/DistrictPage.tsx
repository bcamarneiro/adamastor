import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { ErrorState, LoadingState } from '@/components/data';
import { LegislatureBadge } from '@/components/LegislatureBadge';
import { BackButton, Page, PageHeader, SeeAlso } from '@/components/layout';
import { DistrictDeputyList } from '@/components/ReportCard/DistrictDeputyList';
import { SEO } from '@/components/SEO';
import { type District, supabase } from '@/lib/supabase';
import { useDeputiesByDistrict } from '@/services/reportCard/useDeputiesByDistrict';

/** Null when no circle has this address. A failure throws, so it can be tried again. */
async function fetchDistrictBySlug(slug: string): Promise<District | null> {
  const { data, error } = await supabase
    .from('districts')
    .select('*')
    .eq('slug', slug)
    .maybeSingle();

  if (error) {
    console.error('Error fetching district:', error);
    throw new Error('Erro ao carregar o círculo');
  }
  return data;
}

export function DistrictPage() {
  const { districtSlug } = useParams<{ districtSlug: string }>();

  const {
    data: district,
    isFetching,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['district', 'slug', districtSlug],
    queryFn: () => fetchDistrictBySlug(districtSlug as string),
    enabled: !!districtSlug,
  });

  const { data: deputies = [], isLoading: deputiesLoading } = useDeputiesByDistrict(
    district?.id || null
  );

  if (!district && isFetching) {
    return (
      <Page cover={<PageHeader title="A carregar…" />}>
        <LoadingState />
      </Page>
    );
  }

  if (!district && isError) {
    return (
      <>
        <SEO title="Círculo eleitoral" noindex />
        <Page cover={<PageHeader title="Círculo eleitoral" />}>
          <ErrorState
            title="Não foi possível carregar este círculo"
            onRetry={() => refetch()}
            action={
              <Link to="/distritos" className="link">
                Ver todos os círculos
              </Link>
            }
          />
        </Page>
      </>
    );
  }

  if (!district) {
    return (
      <>
        <SEO title="Círculo não encontrado" noindex />
        <Page
          cover={
            <PageHeader
              title="Círculo não encontrado"
              description="O endereço não corresponde a nenhum círculo eleitoral."
            />
          }
        >
          <Link to="/distritos" className="btn">
            Ver todos os círculos
          </Link>
        </Page>
      </>
    );
  }

  return (
    <>
      <SEO
        title={`Deputados de ${district.name}`}
        description={`Lista de deputados eleitos pelo círculo eleitoral de ${district.name}. Vê as presenças e as iniciativas de cada deputado e descobre quem te representa.`}
        url={`/distrito/${districtSlug}`}
      />
      <Page
        cover={
          <PageHeader
            title={district.name}
            aside={<LegislatureBadge className="font-semibold text-lg" />}
            description="Quem este círculo elegeu para a Assembleia da República, com as presenças em plenário e as iniciativas de cada um."
            actions={<BackButton />}
          />
        }
      >
        <DistrictDeputyList district={district} deputies={deputies} isLoading={deputiesLoading} />
        <SeeAlso
          links={[
            { to: '/distritos', label: 'Todos os círculos' },
            { to: '/distritos/comparar', label: 'Comparar círculos' },
            { to: '/lista', label: 'Todos os deputados' },
          ]}
        />
      </Page>
    </>
  );
}

export default DistrictPage;
