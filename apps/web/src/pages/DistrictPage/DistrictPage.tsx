import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { LoadingState } from '@/components/data';
import { LegislatureBadge } from '@/components/LegislatureBadge';
import { BackButton, Page, PageHeader, SeeAlso } from '@/components/layout';
import { DistrictDeputyList } from '@/components/ReportCard/DistrictDeputyList';
import { SEO } from '@/components/SEO';
import { type District, supabase } from '@/lib/supabase';
import { useDeputiesByDistrict } from '@/services/reportCard/useDeputiesByDistrict';

async function fetchDistrictBySlug(slug: string): Promise<District | null> {
  const { data, error } = await supabase.from('districts').select('*').eq('slug', slug).single();

  if (error) {
    console.error('Error fetching district:', error);
    return null;
  }
  return data;
}

export function DistrictPage() {
  const { districtSlug } = useParams<{ districtSlug: string }>();

  const { data: district, isLoading: districtLoading } = useQuery({
    queryKey: ['district', 'slug', districtSlug],
    queryFn: () => fetchDistrictBySlug(districtSlug as string),
    enabled: !!districtSlug,
  });

  const { data: deputies = [], isLoading: deputiesLoading } = useDeputiesByDistrict(
    district?.id || null
  );

  if (districtLoading) {
    return (
      <Page cover={<PageHeader title="A carregar..." />}>
        <LoadingState />
      </Page>
    );
  }

  if (!district) {
    return (
      <Page
        cover={
          <PageHeader
            title="Distrito não encontrado"
            description="O endereço não corresponde a nenhum círculo eleitoral."
          />
        }
      >
        <Link to="/" className="btn">
          Voltar ao início
        </Link>
      </Page>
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
            { to: '/distritos/comparar', label: 'Comparar Distritos' },
            { to: '/lista', label: 'Lista de todos os deputados' },
          ]}
        />
      </Page>
    </>
  );
}

export default DistrictPage;
