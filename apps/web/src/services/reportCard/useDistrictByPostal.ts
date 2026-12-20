import { useQuery } from '@tanstack/react-query';
import { type District, supabase } from '../../lib/supabase';

interface DistrictResult {
  district: District | null;
  error: string | null;
  ambiguous: boolean;
  alternativeDistrict?: string;
}

/**
 * CP4 codes that span two districts. The database maps each CP4 to only one
 * of them, and which one can differ between environments, so the choice is
 * offered whichever of the two the lookup returns.
 */
const AMBIGUOUS_CP4: Record<string, readonly [string, string]> = {
  '2100': ['Santarém', 'Setúbal'], // Coruche / Montijo
  '2495': ['Leiria', 'Santarém'], // Batalha, Leiria / Ourém
  '2890': ['Santarém', 'Setúbal'], // Benavente / Alcochete
  '2965': ['Setúbal', 'Évora'], // Palmela / Vendas Novas
  '3020': ['Aveiro', 'Coimbra'], // Mealhada / Coimbra
  '3640': ['Guarda', 'Viseu'], // Trancoso / Sernancelhe
  '4615': ['Braga', 'Porto'], // Celorico de Basto / Amarante, Felgueiras
  '4620': ['Braga', 'Porto'], // Vizela / Lousada
  '4815': ['Braga', 'Porto'], // Guimarães, Vizela / Felgueiras
  '4905': ['Braga', 'Viana do Castelo'], // Barcelos / Viana do Castelo
  '5040': ['Porto', 'Vila Real'], // Baião / Mesão Frio, Peso da Régua
  '6250': ['Castelo Branco', 'Guarda'], // Belmonte / Sabugal
  '6320': ['Castelo Branco', 'Guarda'], // Penamacor / Sabugal
};

/** The other district sharing this CP4, or undefined if the CP4 is not ambiguous. */
export function alternativeDistrictFor(
  postalPrefix: string,
  districtName: string
): string | undefined {
  const pair = AMBIGUOUS_CP4[postalPrefix];
  if (!pair || !pair.includes(districtName)) return undefined;
  return pair[0] === districtName ? pair[1] : pair[0];
}

async function findDistrictByPostal(postalCode: string): Promise<DistrictResult> {
  // Extract the first 4 digits from the postal code
  const postalPrefix = postalCode.replace(/\D/g, '').substring(0, 4);

  if (postalPrefix.length !== 4) {
    return { district: null, error: 'Código postal inválido', ambiguous: false };
  }

  // Find district ID by postal prefix using the RPC function
  const { data: districtId, error: rpcError } = await supabase.rpc('find_district_by_postal', {
    postal_code: postalPrefix,
  });

  if (rpcError) {
    console.error('Error finding district:', rpcError);
    return { district: null, error: 'Erro ao procurar distrito', ambiguous: false };
  }

  if (!districtId) {
    return {
      district: null,
      error: 'Distrito não encontrado para este código postal',
      ambiguous: false,
    };
  }

  // Fetch full district data
  const { data: district, error: fetchError } = await supabase
    .from('districts')
    .select('id, name, slug, postal_prefixes, deputy_count')
    .eq('id', districtId)
    .single();

  if (fetchError || !district) {
    console.error('Error fetching district:', fetchError);
    return { district: null, error: 'Erro ao carregar dados do distrito', ambiguous: false };
  }

  const ambiguousAlt = alternativeDistrictFor(postalPrefix, (district as District).name);
  const isAmbiguous = !!ambiguousAlt;

  return {
    district: district as District,
    error: null,
    ambiguous: isAmbiguous,
    alternativeDistrict: isAmbiguous ? ambiguousAlt : undefined,
  };
}

export function useDistrictByPostal(postalCode: string | null) {
  return useQuery({
    queryKey: ['district', postalCode],
    queryFn: () => findDistrictByPostal(postalCode as string),
    enabled: !!postalCode && postalCode.length >= 4,
    staleTime: 1000 * 60 * 60 * 24, // 24 hours - districts don't change
  });
}
