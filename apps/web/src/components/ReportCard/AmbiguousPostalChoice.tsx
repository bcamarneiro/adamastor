import { AlertTriangle } from 'lucide-react';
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
    <div className="mt-6 bg-warning-2 border border-warning-6 rounded-xl p-6 text-left">
      <div className="flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-warning-9 mt-0.5 flex-shrink-0" />
        <div className="flex-1">
          <h3 className="font-semibold text-warning-11 mb-2">
            O código postal {postalCode} abrange dois distritos
          </h3>
          <p className="text-sm text-neutral-11 mb-4">
            Este código postal inclui localidades de distritos diferentes. Escolhe o teu distrito:
          </p>
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              onClick={() => onChoice(districtA.slug)}
              className="flex-1 px-4 py-3 bg-accent-9 text-monochrome-white rounded-lg hover:bg-accent-10 transition-colors font-medium"
            >
              {districtA.name}
            </button>
            {altSlug && (
              <button
                onClick={() => onChoice(altSlug)}
                className="flex-1 px-4 py-3 bg-accent-9 text-monochrome-white rounded-lg hover:bg-accent-10 transition-colors font-medium"
              >
                {alternativeDistrictName}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
