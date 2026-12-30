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
    <section aria-labelledby="circle-finder-title" className="max-w-md">
      <h2 id="circle-finder-title" className="text-xl md:text-2xl">
        Quem te representa no Parlamento?
      </h2>

      {saved ? (
        <div className="mt-2">
          <p className="text-lg">
            O teu círculo: <strong>{saved.name}</strong>
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-5">
            <Link to={`/distrito/${saved.slug}`} className="btn">
              Ver os deputados eleitos
            </Link>
            <button
              type="button"
              onClick={() => {
                clearSavedDistrict();
                setSaved(null);
              }}
              className="link min-h-11"
            >
              Mudar de círculo
            </button>
          </div>
        </div>
      ) : (
        <>
          <p className="mt-1 mb-4">
            Vê os deputados eleitos pelo teu círculo, ou{' '}
            <Link to="/distritos" className="link font-semibold">
              escolhe-o na lista
            </Link>
            .
          </p>
          <PostalCodeInput
            onSubmit={setPostalCode}
            isLoading={isLoading}
            error={
              data?.error ||
              (error ? 'Não foi possível procurar o círculo. Tenta outra vez.' : null)
            }
          />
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
    </section>
  );
}
