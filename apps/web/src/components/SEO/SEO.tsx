import { Helmet } from 'react-helmet-async';
import { ogImagePath, STATIC_PAGES } from '@/lib/share/previews';
import { matchShareRoute, normalizePath } from '@/lib/share/routes';
import {
  BASE_URL,
  fullTitle as buildFullTitle,
  DEFAULT_DESCRIPTION,
  DEFAULT_OG_IMAGE,
  SITE_NAME,
} from '@/lib/share/site';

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
  description = DEFAULT_DESCRIPTION,
  image,
  url,
  type = 'website',
  noindex = false,
  children,
  structuredData,
}: SEOProps) {
  const fullTitle = buildFullTitle(title);
  const fullUrl = url ? `${BASE_URL}${url}` : BASE_URL;
  // A page with a link preview of its own points to the image the server draws for
  // it (api/og.ts), the same one the server writes into the HTML it sends.
  const ownImage = url && matchShareRoute(url) ? ogImagePath(normalizePath(url)) : null;
  const imagePath = image ?? ownImage ?? DEFAULT_OG_IMAGE;
  const fullImage = imagePath.startsWith('http') ? imagePath : `${BASE_URL}${imagePath}`;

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
    description: DEFAULT_DESCRIPTION,
  },
  // The text of these pages is in lib/share, where the server reads it too.
  deputyList: STATIC_PAGES['/lista'],
  parties: STATIC_PAGES['/partidos'],
  districts: {
    title: 'Círculos eleitorais',
    description:
      'Os deputados de cada círculo eleitoral, com as suas presenças em plenário e iniciativas.',
  },
  about: STATIC_PAGES['/about'],
  mission: STATIC_PAGES['/missao'],
  reportCard: STATIC_PAGES['/report-card'],
  methodology: STATIC_PAGES['/metodologia'],
  dataStatus: STATIC_PAGES['/dados'],
  privacidade: STATIC_PAGES['/privacidade'],
  parliament: STATIC_PAGES['/parliament'],
  initiatives: STATIC_PAGES['/initiatives'],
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
