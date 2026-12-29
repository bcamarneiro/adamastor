import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

/**
 * When a CP4 code spans two districts, let the user choose.
 */
export function AmbiguousPostalChoice({
  postalCode,
  districtA,
  alternativeDistrictName,
  onChoice,
}: {
  postalCode: string;
  districtA: { name: string; slug: string };
  alternativeDistrictName: string;
  onChoice: (slug: string) => void;
}) {
  const [altSlug, setAltSlug] = useState<string | null>(null);

  // Fetch the slug for the alternative district
  useEffect(() => {
    supabase
      .from('districts')
      .select('slug')
      .eq('name', alternativeDistrictName)
      .single()
      .then(({ data }) => {
        if (data?.slug) setAltSlug(data.slug);
      });
  }, [alternativeDistrictName]);

  return (
    <div role="alert" className="mt-5 border-2 border-ink bg-white p-5 text-ink">
      <h3 className="text-lg">O código postal {postalCode} abrange dois distritos</h3>
      <p className="mt-1 mb-4">Escolhe o teu:</p>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => onChoice(districtA.slug)} className="btn-outline">
          {districtA.name}
        </button>
        {altSlug && (
          <button type="button" onClick={() => onChoice(altSlug)} className="btn-outline">
            {alternativeDistrictName}
          </button>
        )}
      </div>
    </div>
  );
}
