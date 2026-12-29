import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Footer from '@/components/Footer';
import MainNav from '@/components/MainNav';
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
  const navigate = useNavigate();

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
      <div className="min-h-screen bg-neutral-2 flex flex-col">
        <MainNav scrollY={0} />
        <main className="flex-1 flex items-center justify-center">
          <div className="animate-pulse text-neutral-9">A carregar...</div>
        </main>
      </div>
    );
  }

  if (!district) {
    return (
      <div className="min-h-screen bg-neutral-2 flex flex-col">
        <MainNav scrollY={0} />
        <main className="flex-1 flex flex-col items-center justify-center p-4">
          <h1 className="text-2xl font-bold text-neutral-12 mb-4">Distrito não encontrado</h1>
          <Link to="/" className="text-accent-9 hover:underline">
            Voltar ao início
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-2 flex flex-col">
      <SEO
        title={`Deputados de ${district.name}`}
        description={`Lista de deputados eleitos pelo círculo eleitoral de ${district.name}. Vê as presenças e as iniciativas de cada deputado e descobre quem te representa.`}
        url={`/distrito/${districtSlug}`}
      />
      <MainNav scrollY={0} />

      <main className="flex-1 max-w-3xl mx-auto w-full px-4 pt-24 pb-8">
        <button
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-2 text-neutral-11 hover:text-neutral-12 mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Voltar</span>
        </button>

        <DistrictDeputyList district={district} deputies={deputies} isLoading={deputiesLoading} />

        {/* Cross-links Section */}
        <div className="mt-8 bg-neutral-1 rounded-xl p-6 border border-neutral-5">
          <h2 className="text-lg font-semibold text-neutral-12 mb-4">Ver também</h2>
          <div className="space-y-3">
            <Link
              to="/distritos/comparar"
              className="flex items-center justify-between p-3 bg-neutral-2 hover:bg-neutral-3 rounded-lg transition-colors group"
            >
              <span className="text-neutral-12">
                <strong>Comparar Distritos</strong>
              </span>
              <ExternalLink className="w-4 h-4 text-neutral-11 group-hover:text-accent-9 transition-colors" />
            </Link>
            <Link
              to="/initiatives"
              className="flex items-center justify-between p-3 bg-neutral-2 hover:bg-neutral-3 rounded-lg transition-colors group"
            >
              <span className="text-neutral-12">
                <strong>Iniciativas Legislativas</strong>
              </span>
              <ExternalLink className="w-4 h-4 text-neutral-11 group-hover:text-accent-9 transition-colors" />
            </Link>
            <Link
              to="/lista"
              className="flex items-center justify-between p-3 bg-neutral-2 hover:bg-neutral-3 rounded-lg transition-colors group"
            >
              <span className="text-neutral-12">
                <strong>Lista de todos os deputados</strong>
              </span>
              <ExternalLink className="w-4 h-4 text-neutral-11 group-hover:text-accent-9 transition-colors" />
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default DistrictPage;
