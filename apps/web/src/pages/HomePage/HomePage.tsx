import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Page, PageHeader, Section } from '@/components/layout';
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
    <>
      <SEO {...SEO_CONFIGS.reportCard} url="/report-card" />
      <Page
        cover={
          <>
            <PageHeader
              title="Os deputados do teu círculo"
              description="Descobre quem te representa na Assembleia da República e vê o trabalho dos deputados eleitos pelo teu círculo."
            />
            <div className="bg-yellow pb-10 text-ink md:pb-14">
              <div className="page-width">
                <PostalCodeInput
                  onSubmit={handleSubmit}
                  isLoading={isLoading}
                  error={
                    data?.error ||
                    (error ? 'Não foi possível procurar o círculo. Tenta outra vez.' : null)
                  }
                />
                {data?.ambiguous && data.district && data.alternativeDistrict && (
                  <div className="max-w-md">
                    <AmbiguousPostalChoice
                      postalCode={postalCode || ''}
                      districtA={data.district}
                      alternativeDistrictName={data.alternativeDistrict}
                      onChoice={handleDistrictChoice}
                    />
                  </div>
                )}
                <p className="mt-4">
                  Votas no estrangeiro? Vai direto a{' '}
                  <Link to="/distrito/europa" className="link font-semibold">
                    Europa
                  </Link>{' '}
                  ou{' '}
                  <Link to="/distrito/fora-da-europa" className="link font-semibold">
                    Fora da Europa
                  </Link>
                  .
                </p>
              </div>
            </div>
          </>
        }
      >
        <Section title="O que encontras a seguir">
          <div className="max-w-[65ch] space-y-3">
            <p>
              O código postal indica o teu círculo eleitoral. A página do círculo lista, por ordem
              alfabética, os deputados que ele elegeu.
            </p>
            <p>
              Cada deputado tem uma página com as presenças em plenário e as iniciativas que
              assinou, com a fonte de cada número. Podes partilhá-la.
            </p>
            <p>
              <Link to="/metodologia" className="link font-semibold">
                O que mostram os indicadores?
              </Link>
            </p>
          </div>
        </Section>
      </Page>
    </>
  );
}

export default HomePage;
