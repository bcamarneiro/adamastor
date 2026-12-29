import { Helmet } from 'react-helmet-async';

// TODO: Update to actual domain when acquired
const BASE_URL = 'https://debaixo-dolho.vercel.app';
const SITE_NAME = "Debaixo d'olho";
const DEFAULT_OG_IMAGE = '/og-image.png';

interface SEOProps {
  title?: string;
  description?: string;
  image?: string;
  url?: string;
  type?: 'website' | 'article' | 'profile';
  noindex?: boolean;
  children?: React.ReactNode;
  structuredData?: object;
}

/**
 * SEO Component for managing meta tags across all pages
 *
 * @example Basic usage
 * <SEO title="Deputados" description="Os deputados em funções" />
 *
 * @example With structured data
 * <SEO
 *   title="João Silva"
 *   description="Perfil do deputado João Silva"
 *   type="profile"
 *   structuredData={{
 *     "@context": "https://schema.org",
 *     "@type": "Person",
 *     "name": "João Silva"
 *   }}
 * />
 */
export function SEO({
  title,
  description = 'Presenças, votações e iniciativas dos deputados, com dados oficiais do Parlamento.',
  image = DEFAULT_OG_IMAGE,
  url,
  type = 'website',
  noindex = false,
  children,
  structuredData,
}: SEOProps) {
  const fullTitle = title
    ? `${title} | ${SITE_NAME}`
    : `${SITE_NAME} | Acompanha os teus deputados`;
  const fullUrl = url ? `${BASE_URL}${url}` : BASE_URL;
  const fullImage = image.startsWith('http') ? image : `${BASE_URL}${image}`;

  return (
    <Helmet>
      {/* Basic Meta Tags */}
      <title>{fullTitle}</title>
      <meta name="description" content={description} />
      {noindex && <meta name="robots" content="noindex, nofollow" />}

      {/* OpenGraph Tags */}
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:image" content={fullImage} />
      <meta property="og:url" content={fullUrl} />
      <meta property="og:type" content={type} />
      <meta property="og:site_name" content={SITE_NAME} />
      <meta property="og:locale" content="pt_PT" />

      {/* Twitter Card Tags */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={fullImage} />

      {/* Canonical URL */}
      <link rel="canonical" href={fullUrl} />

      {/* Structured Data */}
      {structuredData && (
        <script type="application/ld+json">{JSON.stringify(structuredData)}</script>
      )}

      {/* Additional meta tags passed as children */}
      {children}
    </Helmet>
  );
}

/**
 * Predefined SEO configurations for common pages
 */
export const SEO_CONFIGS = {
  landing: {
    title: undefined, // Uses default with site name
    description:
      'Presenças, votações e iniciativas dos deputados, com dados oficiais do Parlamento.',
  },
  deputyList: {
    title: 'Deputados',
    description:
      'Todos os deputados em funções, por ordem alfabética, com as presenças em plenário e as iniciativas de cada um. Filtra por partido ou círculo.',
  },
  parties: {
    title: 'Partidos',
    description:
      'Os partidos com assento parlamentar: número de deputados, assinaturas em iniciativas e presenças em plenário, com dados oficiais do Parlamento.',
  },
  districts: {
    title: 'Círculos eleitorais',
    description:
      'Os deputados de cada círculo eleitoral, com as suas presenças em plenário e iniciativas.',
  },
  about: {
    title: 'Sobre',
    description:
      "O Debaixo d'olho é uma plataforma independente que monitoriza o trabalho dos deputados portugueses usando dados públicos do Parlamento.",
  },
  mission: {
    title: 'A nossa missão',
    description:
      'Somos um projeto apartidário, open source, focado em tornar a informação parlamentar acessível a todos. Transparência, imparcialidade e factos.',
  },
  reportCard: {
    title: 'Descobre os deputados do teu círculo',
    description:
      'Introduz o teu código postal e descobre quem são os deputados eleitos pelo teu círculo eleitoral. Vê as presenças e as iniciativas de quem te representa.',
  },
  methodology: {
    title: 'Metodologia',
    description:
      'O que mostra cada indicador, de onde vêm os dados e o que eles não medem. O site não dá notas nem ordena deputados.',
  },
  dataStatus: {
    title: 'Estado dos dados',
    description:
      'De onde vem cada conjunto de dados do Parlamento, quando foi atualizado, o que falta nos registos, descarregamento em CSV e registo público de correções.',
  },
  privacidade: {
    title: 'Política de privacidade',
    description:
      "Como o Debaixo d'olho protege a tua privacidade. Explicação sobre que dados recolhemos, como os utilizamos, e os teus direitos.",
  },
  parliament: {
    title: 'Parlamento',
    description:
      'Acompanha a atividade do Parlamento português. Vê sessões, votações e o trabalho dos deputados.',
  },
  initiatives: {
    title: 'Iniciativas',
    description:
      'Consulta as iniciativas legislativas apresentadas no Parlamento português. Acompanha propostas, projetos de lei e o estado de cada iniciativa.',
  },
  notFound: {
    title: 'Página não encontrada',
    description: 'A página que procuras não existe ou foi movida.',
  },
} as const;

/**
 * Generate structured data for Organization (site-wide)
 */
export function getOrganizationSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE_NAME,
    url: BASE_URL,
    logo: `${BASE_URL}/debaixo-dolho-logo.svg`,
    description: 'Plataforma independente de monitorização do trabalho dos deputados portugueses',
    sameAs: [],
  };
}

/**
 * Generate structured data for a Deputy profile
 */
export function getDeputySchema(deputy: {
  name: string;
  party?: string | null;
  district?: string | null;
  photoUrl?: string | null;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: deputy.name,
    jobTitle: 'Deputado à Assembleia da República',
    affiliation: deputy.party
      ? {
          '@type': 'Organization',
          name: deputy.party,
        }
      : undefined,
    workLocation: {
      '@type': 'Place',
      name: 'Assembleia da República',
      address: {
        '@type': 'PostalAddress',
        addressCountry: 'PT',
        addressLocality: 'Lisboa',
      },
    },
    image: deputy.photoUrl,
  };
}

/**
 * Generate breadcrumb structured data
 */
export function getBreadcrumbSchema(items: Array<{ name: string; url: string }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: `${BASE_URL}${item.url}`,
    })),
  };
}

export default SEO;
