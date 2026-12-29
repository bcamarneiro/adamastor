import { Info } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Footer from '@/components/Footer';
import MainNav from '@/components/MainNav';
import { AmbiguousPostalChoice } from '@/components/ReportCard/AmbiguousPostalChoice';
import { PostalCodeInput } from '@/components/ReportCard/PostalCodeInput';
import { SEO, SEO_CONFIGS } from '@/components/SEO';
import { saveDistrict } from '@/services/circle/savedDistrict';
import { useDistrictByPostal } from '@/services/reportCard/useDistrictByPostal';

export function HomePage() {
  const navigate = useNavigate();
  const [postalCode, setPostalCode] = useState<string | null>(null);

  const { data, isLoading, error } = useDistrictByPostal(postalCode);

  // Navigate when district is found and NOT ambiguous
  // Use replace so back button returns to the page before HomePage
  useEffect(() => {
    if (data?.district && !data.ambiguous) {
      saveDistrict({ slug: data.district.slug, name: data.district.name });
      navigate(`/distrito/${data.district.slug}`, { replace: true });
      setPostalCode(null); // Reset so back navigation doesn't re-trigger
    }
  }, [data?.district, data?.ambiguous, navigate]);

  const handleSubmit = (code: string) => {
    setPostalCode(code);
  };

  const handleDistrictChoice = (slug: string) => {
    if (data?.district && data.alternativeDistrict) {
      saveDistrict({
        slug,
        name: slug === data.district.slug ? data.district.name : data.alternativeDistrict,
      });
    }
    setPostalCode(null);
    navigate(`/distrito/${slug}`, { replace: true });
  };

  return (
    <div className="min-h-screen bg-linear-to-b from-accent-2 to-neutral-1 flex flex-col">
      <SEO {...SEO_CONFIGS.reportCard} url="/report-card" />
      <MainNav scrollY={0} />

      <main className="flex-1 flex flex-col items-center justify-center px-4 py-16">
        <div className="max-w-2xl mx-auto text-center">
          <h1 className="text-4xl md:text-5xl font-bold text-neutral-12 mb-4">
            O Teu Deputado em Números
          </h1>
          <p className="text-xl text-neutral-11 mb-8">
            Descobre quem te representa na Assembleia da República e vê o trabalho dos deputados
            eleitos pelo teu círculo.
          </p>

          <div className="bg-neutral-1 p-8 rounded-xl shadow-lg">
            <h2 className="text-lg font-medium text-neutral-12 mb-4">Quem te representa?</h2>
            <PostalCodeInput
              onSubmit={handleSubmit}
              isLoading={isLoading}
              error={data?.error || (error ? 'Erro ao procurar distrito' : null)}
            />
            <p className="text-sm text-neutral-11 mt-4">
              Para ver círculos internacionais, navega directamente para{' '}
              <Link
                to="/distrito/europa"
                className="text-accent-11 hover:text-accent-12 font-medium underline"
              >
                Europa
              </Link>{' '}
              e{' '}
              <Link
                to="/distrito/fora-da-europa"
                className="text-accent-11 hover:text-accent-12 font-medium underline"
              >
                Fora da Europa
              </Link>
              .
            </p>
          </div>

          {/* Ambiguous postal code — show district choice */}
          {data?.ambiguous && data.district && data.alternativeDistrict && (
            <AmbiguousPostalChoice
              postalCode={postalCode || ''}
              districtA={data.district}
              alternativeDistrictName={data.alternativeDistrict}
              onChoice={handleDistrictChoice}
            />
          )}

          <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6 text-center">
            <div className="p-6">
              <div className="text-4xl mb-2">1</div>
              <h3 className="font-semibold text-neutral-12 mb-2">Código Postal</h3>
              <p className="text-sm text-neutral-11">
                Introduz o teu código postal para encontrar o teu círculo
              </p>
            </div>
            <div className="p-6">
              <div className="text-4xl mb-2">2</div>
              <h3 className="font-semibold text-neutral-12 mb-2">Deputados</h3>
              <p className="text-sm text-neutral-11">
                Vê a lista de deputados eleitos pelo teu distrito
              </p>
            </div>
            <div className="p-6">
              <div className="text-4xl mb-2">3</div>
              <h3 className="font-semibold text-neutral-12 mb-2">Report Card</h3>
              <p className="text-sm text-neutral-11">
                Consulta as presenças e as iniciativas de cada deputado e partilha
              </p>
            </div>
          </div>

          <div className="mt-12">
            <Link
              to="/metodologia"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-neutral-1 border border-neutral-6 text-neutral-11 hover:text-neutral-12 hover:border-neutral-8 transition-colors shadow-sm"
            >
              <Info className="w-4 h-4" />
              <span className="font-medium">O que mostram os indicadores?</span>
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default HomePage;
