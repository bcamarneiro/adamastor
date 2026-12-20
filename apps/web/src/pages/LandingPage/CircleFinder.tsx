import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AmbiguousPostalChoice } from '@/components/ReportCard/AmbiguousPostalChoice';
import { PostalCodeInput } from '@/components/ReportCard/PostalCodeInput';
import {
  clearSavedDistrict,
  getSavedDistrict,
  type SavedDistrict,
  saveDistrict,
} from '@/services/circle/savedDistrict';
import { useDistrictByPostal } from '@/services/reportCard/useDistrictByPostal';

/**
 * Bloco de topo da landing: encontrar os deputados eleitos pelo círculo do cidadão.
 * Um código postal não corresponde a um deputado, por isso a linguagem é sempre "círculo".
 */
export function CircleFinder() {
  const navigate = useNavigate();
  const [saved, setSaved] = useState<SavedDistrict | null>(() => getSavedDistrict());
  const [postalCode, setPostalCode] = useState<string | null>(null);

  const { data, isLoading, error } = useDistrictByPostal(postalCode);

  useEffect(() => {
    if (data?.district && !data.ambiguous) {
      saveDistrict({ slug: data.district.slug, name: data.district.name });
      navigate(`/distrito/${data.district.slug}`);
      setPostalCode(null);
    }
  }, [data?.district, data?.ambiguous, navigate]);

  const handleChoice = (slug: string, name: string) => {
    saveDistrict({ slug, name });
    setPostalCode(null);
    navigate(`/distrito/${slug}`);
  };

  return (
    <section
      aria-labelledby="circle-finder-title"
      className="bg-accent-2 border-b border-accent-6 pt-24 pb-8 px-4"
    >
      <div className="mx-auto max-w-2xl text-center">
        <h2 id="circle-finder-title" className="text-2xl md:text-3xl font-bold text-neutral-12">
          Quem te representa no Parlamento?
        </h2>

        {saved ? (
          <div className="mt-4 flex flex-col items-center gap-3">
            <p className="text-neutral-11">
              O teu círculo: <strong className="text-neutral-12">{saved.name}</strong>
            </p>
            <div className="flex items-center gap-4">
              <Link
                to={`/distrito/${saved.slug}`}
                className="px-6 py-3 bg-accent-9 text-monochrome-white font-medium rounded-lg hover:bg-accent-10 transition-colors"
              >
                Ver os deputados eleitos
              </Link>
              <button
                type="button"
                onClick={() => {
                  clearSavedDistrict();
                  setSaved(null);
                }}
                className="text-sm text-accent-11 underline hover:text-accent-12"
              >
                mudar
              </button>
            </div>
          </div>
        ) : (
          <>
            <p className="mt-2 mb-4 text-neutral-11">
              Escreve o teu código postal e vê os deputados eleitos pelo teu círculo.
            </p>
            <PostalCodeInput
              onSubmit={setPostalCode}
              isLoading={isLoading}
              error={data?.error || (error ? 'Erro ao procurar distrito' : null)}
            />
            <p className="mt-3 text-sm text-neutral-11">
              ou{' '}
              <Link
                to="/distritos"
                className="text-accent-11 underline hover:text-accent-12 font-medium"
              >
                escolhe o distrito
              </Link>
            </p>
            {data?.ambiguous && data.district && data.alternativeDistrict && (
              <AmbiguousPostalChoice
                postalCode={postalCode || ''}
                districtA={data.district}
                alternativeDistrictName={data.alternativeDistrict}
                onChoice={(slug) =>
                  handleChoice(
                    slug,
                    slug === data.district?.slug
                      ? data.district.name
                      : (data.alternativeDistrict ?? '')
                  )
                }
              />
            )}
          </>
        )}
      </div>
    </section>
  );
}
