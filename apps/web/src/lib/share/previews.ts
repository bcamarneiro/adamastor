/**
 * The title and the fact sentence of each page, written once.
 *
 * The pages pass the result to the SEO component, and the functions in `api/` write
 * the same text into the HTML and the image that link previews read. Only what the
 * Parliament's records say goes in: the literal result, the groups on each side as
 * recorded, and «sem dados» where a field is empty. No counts of members are given
 * for a vote, because the records hold the position of each group and not a tally.
 */

import { formatIsoWeekRange, isValidIsoWeek } from './isoWeek.js';
import { DEFAULT_DESCRIPTION, DEFAULT_OG_IMAGE } from './site.js';

export const NO_DATA = 'sem dados';

export interface CardFact {
  label: string;
  value: string;
}

export interface SharePreview {
  /** The page's own title, without the site's name. */
  title: string;
  /** One or two plain sentences with the facts of the page. */
  description: string;
  /** Canonical path, starting with a slash. */
  path: string;
  /** Path of the image that shows the same facts. */
  image: string;
  type: 'website' | 'profile';
  /** What the image shows. */
  card: {
    section: string;
    title: string;
    facts: CardFact[];
  };
}

/** The image of a page lives at the page's own path, under /og (the home uses the site card). */
export function ogImagePath(path: string): string {
  return path === '/' ? DEFAULT_OG_IMAGE : `/og${path}`;
}

export function homePreview(): SharePreview {
  return {
    title: '',
    description: DEFAULT_DESCRIPTION,
    path: '/',
    image: DEFAULT_OG_IMAGE,
    type: 'website',
    card: {
      section: '',
      title: "O Parlamento debaixo d'olho",
      facts: [{ label: '', value: DEFAULT_DESCRIPTION }],
    },
  };
}

/** 2026-03-15 (or a timestamp that starts with it) becomes 15/03/2026. */
export function formatIsoDay(value: string | null | undefined): string {
  if (!value) return NO_DATA;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  return match ? `${match[3]}/${match[2]}/${match[1]}` : value;
}

function text(value: string | null | undefined): string | null {
  const trimmed = value?.replace(/\s+/g, ' ').trim();
  return trimmed || null;
}

function sentence(value: string): string {
  return /[.!?…]$/.test(value) ? value : `${value}.`;
}

// ---------------------------------------------------------------------------
// Votes
// ---------------------------------------------------------------------------

export interface VoteFacts {
  external_id: string;
  voted_at: string | null;
  result: string | null;
  is_unanimous: boolean | null;
  parties_favor: string[] | null;
  parties_against: string[] | null;
  parties_abstain: string[] | null;
  initiatives: {
    external_id?: string | null;
    number: string | null;
    type: string | null;
    title: string | null;
  } | null;
}

/** The words the site uses for the result of a vote. Unanimity only when the record says so. */
export function voteResultLabel(vote: {
  result: string | null;
  is_unanimous: boolean | null;
}): string {
  const base = vote.result === 'approved' ? 'Aprovado' : 'Rejeitado';
  return vote.is_unanimous ? `${base} por unanimidade` : base;
}

const NO_PARTY_RECORD = 'Os dados do Parlamento não dizem como votou cada partido.';

/** The groups of one side, in the order of the official record. */
function groups(parties: string[] | null | undefined): string[] {
  return (parties ?? []).map((party) => party.trim()).filter(Boolean);
}

export function votePreview(vote: VoteFacts): SharePreview {
  const officialTitle = text(vote.initiatives?.title);
  const displayTitle = officialTitle ?? 'Sem título';
  const hasResult = vote.result === 'approved' || vote.result === 'rejected';
  const rawDate = text(vote.voted_at);
  const date = rawDate ? formatIsoDay(rawDate) : null;
  const voteLabel = date ? `Votação de ${date}` : 'Votação';
  const title = officialTitle ? `${voteLabel} — ${officialTitle}` : voteLabel;
  const outcome = hasResult
    ? [voteResultLabel(vote), date].filter(Boolean).join(' a ')
    : date
      ? `Votação a ${date}, resultado: ${NO_DATA}`
      : `Resultado: ${NO_DATA}`;
  const typeAndNumber = [text(vote.initiatives?.type), text(vote.initiatives?.number)]
    .filter(Boolean)
    .join(' ');
  const summary = [typeAndNumber, outcome].filter(Boolean).join(' — ');

  const sides = [
    { label: 'A favor', parties: groups(vote.parties_favor) },
    { label: 'Contra', parties: groups(vote.parties_against) },
    { label: 'Abstenção', parties: groups(vote.parties_abstain) },
  ];
  const hasRecord = sides.some((side) => side.parties.length > 0);
  const positions = hasRecord
    ? sides
        .filter((side) => side.parties.length > 0)
        .map((side) => `${side.label}: ${side.parties.join(', ')}.`)
        .join(' ')
    : NO_PARTY_RECORD;

  const path = `/votacoes/${encodeURIComponent(vote.external_id)}`;
  return {
    title,
    description: `${summary}. ${positions}`,
    path,
    image: ogImagePath(path),
    type: 'website',
    card: {
      section: typeAndNumber ? `Votação · ${typeAndNumber}` : 'Votação',
      title: displayTitle,
      facts: [
        { label: 'Resultado', value: hasResult ? voteResultLabel(vote) : NO_DATA },
        { label: 'Data', value: date ?? NO_DATA },
        ...(hasRecord
          ? sides.map((side) => ({
              label: side.label,
              value: side.parties.length > 0 ? side.parties.join(', ') : '—',
            }))
          : [{ label: 'Grupos parlamentares', value: NO_PARTY_RECORD }]),
      ],
    },
  };
}

// ---------------------------------------------------------------------------
// Initiatives
// ---------------------------------------------------------------------------

export interface InitiativeFacts {
  external_id: string;
  title: string;
  number: string | null;
  type: string | null;
  type_desc: string | null;
  status: string | null;
  submitted_at: string | null;
  legislature?: number | null;
  source_url?: string | null;
}

export function initiativePreview(initiative: InitiativeFacts): SharePreview {
  const rawType = text(initiative.type_desc) ?? text(initiative.type);
  const typeLabel = rawType ?? 'Iniciativa';
  const number = text(initiative.number);
  const status = text(initiative.status) ?? NO_DATA;
  const officialTitle = text(initiative.title);
  const displayTitle = officialTitle ?? 'Sem título';
  const typeAndNumber = `${typeLabel}${number ? ` n.º ${number}` : ''}`;
  const titlePrefix = rawType ? typeAndNumber : number ? `Iniciativa n.º ${number}` : null;
  const title =
    titlePrefix && officialTitle
      ? `${titlePrefix} — ${officialTitle}`
      : (titlePrefix ?? displayTitle);
  const path = `/initiatives/${encodeURIComponent(initiative.external_id)}/details`;

  return {
    title,
    description: `${typeAndNumber}. Última fase registada: ${status}.`,
    path,
    image: ogImagePath(path),
    type: 'website',
    card: {
      section: typeAndNumber,
      title: displayTitle,
      facts: [
        { label: 'Última fase registada', value: status },
        { label: 'Apresentada a', value: formatIsoDay(initiative.submitted_at) },
      ],
    },
  };
}

// ---------------------------------------------------------------------------
// Deputies
// ---------------------------------------------------------------------------

export interface DeputyFacts {
  id: string;
  name: string;
  short_name?: string | null;
  party_acronym: string | null;
  district_name: string | null;
  district_slug?: string | null;
  deputy_source_url?: string | null;
  legislature?: number | null;
  attendance_rate?: number | null;
  meetings_attended?: number | null;
  meetings_total?: number | null;
  proposal_count?: number | null;
}

export function deputyPreview(deputy: DeputyFacts): SharePreview {
  const name = text(deputy.name) ?? NO_DATA;
  const party = text(deputy.party_acronym) ?? NO_DATA;
  const district = text(deputy.district_name) ?? NO_DATA;
  const path = `/deputado/${encodeURIComponent(deputy.id)}`;

  return {
    title: name,
    description: `${name}. Partido: ${party}. Círculo eleitoral: ${district}. Presenças em plenário, iniciativas e votações do partido, com dados oficiais do Parlamento.`,
    path,
    image: ogImagePath(path),
    type: 'profile',
    card: {
      section: 'Deputados',
      title: text(deputy.short_name) ?? name,
      facts: [
        { label: 'Nome completo', value: name },
        { label: 'Partido', value: party },
        { label: 'Círculo eleitoral', value: district },
      ],
    },
  };
}

// ---------------------------------------------------------------------------
// Parties
// ---------------------------------------------------------------------------

export interface PartyFacts {
  acronym: string;
  name: string | null;
  deputy_count: number | null;
}

export function partyPreview(party: PartyFacts): SharePreview {
  const acronym = party.acronym.trim();
  const name = text(party.name);
  const count =
    typeof party.deputy_count === 'number'
      ? `${party.deputy_count} ${party.deputy_count === 1 ? 'deputado' : 'deputados'} em funções`
      : `deputados em funções: ${NO_DATA}`;
  const path = `/partidos/${encodeURIComponent(acronym.toLowerCase())}`;

  return {
    title: name ? `${acronym} - ${name}` : acronym,
    description: `${acronym} na Assembleia da República: ${count}. Deputados, assinaturas em iniciativas e presenças em plenário, com dados oficiais do Parlamento.`,
    path,
    image: ogImagePath(path),
    type: 'website',
    card: {
      section: 'Partidos',
      title: name ? `${acronym} — ${name}` : acronym,
      facts: [
        {
          label: 'Deputados em funções',
          value: typeof party.deputy_count === 'number' ? String(party.deputy_count) : NO_DATA,
        },
      ],
    },
  };
}

// ---------------------------------------------------------------------------
// Districts
// ---------------------------------------------------------------------------

export interface DistrictFacts {
  name: string;
  slug: string;
  deputy_count: number | null;
}

export function districtPreview(district: DistrictFacts): SharePreview {
  const name = text(district.name) ?? NO_DATA;
  const slug = district.slug.trim();
  const path = `/distrito/${encodeURIComponent(slug)}`;
  const count = typeof district.deputy_count === 'number' ? String(district.deputy_count) : NO_DATA;

  return {
    title: `Deputados de ${name}`,
    description: `Lista de deputados eleitos pelo círculo eleitoral de ${name}. Presenças em plenário e iniciativas de cada deputado, com dados oficiais do Parlamento.`,
    path,
    image: ogImagePath(path),
    type: 'website',
    card: {
      section: 'Círculo eleitoral',
      title: name,
      facts: [{ label: 'Deputados eleitos', value: count }],
    },
  };
}

/**
 * Weekly digest preview for a public district URL (`/semana/:districtSlug`, with optional
 * validated `?semana=YYYY-Www`). Never includes any postcode or browser-stored preference.
 */
export function weekDistrictPreview(district: DistrictFacts, weekId?: string | null): SharePreview {
  const name = text(district.name) ?? NO_DATA;
  const slug = district.slug.trim();
  const validWeek = weekId && isValidIsoWeek(weekId) ? weekId.trim() : null;
  const weekRange = validWeek ? formatIsoWeekRange(validWeek) : null;
  const basePath = `/semana/${encodeURIComponent(slug)}`;
  const query = validWeek ? `?semana=${encodeURIComponent(validWeek)}` : '';
  const path = `${basePath}${query}`;
  const count = typeof district.deputy_count === 'number' ? String(district.deputy_count) : NO_DATA;

  const title = weekRange ? `A tua semana — ${name} (${weekRange})` : `A tua semana — ${name}`;
  const description = weekRange
    ? `Semana de ${weekRange} (${validWeek}): votações no Parlamento por grupo parlamentar, atividade dos deputados eleitos por ${name} e próximos eventos da agenda, com dados oficiais.`
    : `O que o Parlamento votou na última semana, o que fizeram os deputados eleitos por ${name} e o que vem na agenda, com dados oficiais.`;

  return {
    title,
    description,
    path,
    image: `${ogImagePath(basePath)}${query}`,
    type: 'website',
    card: {
      section: validWeek ? `A tua semana · ${validWeek}` : 'A tua semana',
      title: name,
      facts: [
        ...(weekRange ? [{ label: 'Semana', value: weekRange }] : []),
        { label: 'Círculo eleitoral', value: name },
        { label: 'Deputados eleitos', value: count },
      ],
    },
  };
}

// ---------------------------------------------------------------------------
// Diplomas
// ---------------------------------------------------------------------------

export interface DiplomaFacts {
  external_id: string;
  type: string;
  number: string | null;
  civil_year: number | null;
  title: string;
  is_published_dr: boolean;
  published_at: string | null;
  dr_number: string | null;
  dr_type: string | null;
  dar_published_at: string | null;
  legislature?: number | null;
  text_url?: string | null;
  dr_url?: string | null;
  dar_url?: string | null;
}

export function diplomaRef(diploma: Pick<DiplomaFacts, 'type' | 'number' | 'civil_year'>): string {
  if (diploma.number && diploma.civil_year) {
    return `${diploma.type} n.º ${diploma.number}/${diploma.civil_year}`;
  }
  if (diploma.number) {
    return `${diploma.type} n.º ${diploma.number}`;
  }
  if (diploma.civil_year) {
    return `${diploma.type} (${diploma.civil_year})`;
  }
  return diploma.type;
}

/** Where and when a diploma was published, in the words of the diplomas list. */
export function diplomaPublicationLine(
  diploma: Pick<
    DiplomaFacts,
    'type' | 'is_published_dr' | 'published_at' | 'dr_number' | 'dr_type' | 'dar_published_at'
  >
): string {
  if (diploma.is_published_dr) {
    const date = formatIsoDay(diploma.published_at);
    const ref = [diploma.dr_type, diploma.dr_number ? `n.º ${diploma.dr_number}` : null]
      .filter(Boolean)
      .join(' ');
    return `Publicado em ${ref || 'Diário da República'} a ${date}`;
  }
  if (diploma.type === 'Deliberação') {
    if (diploma.dar_published_at) {
      return `Publicado em DAR II série A a ${formatIsoDay(diploma.dar_published_at)} (decisão interna, não vai a DR)`;
    }
    return 'Decisão interna — sem publicação em DAR registada';
  }
  if (diploma.dar_published_at) {
    return `Sem publicação em Diário da República registada (DAR II série A a ${formatIsoDay(diploma.dar_published_at)})`;
  }
  return 'Sem publicação em Diário da República registada — data: sem dados';
}

export function diplomaPreview(diploma: DiplomaFacts): SharePreview {
  const ref = diplomaRef(diploma);
  const title = text(diploma.title) ?? 'Sem título';
  const publication = diplomaPublicationLine(diploma);
  const path = `/diplomas/${encodeURIComponent(diploma.external_id)}`;

  return {
    title: `${ref} — ${title}`,
    description: `${ref}. ${publication}. Percurso oficial: iniciativas de origem, votações em plenário e publicação.`,
    path,
    image: ogImagePath(path),
    type: 'website',
    card: {
      section: `Do voto à lei · ${ref}`,
      title,
      facts: [
        { label: 'Estado', value: publication },
        { label: 'Publicação em DAR', value: formatIsoDay(diploma.dar_published_at) },
      ],
    },
  };
}

// ---------------------------------------------------------------------------
// Petitions
// ---------------------------------------------------------------------------

/** Never the petitioner: a private citizen's name does not go into a preview. */
export interface PetitionFacts {
  external_id: string;
  number: string;
  session: string | null;
  legislature_roman: string;
  subject: string;
  status: string | null;
  entered_at: string | null;
}

export function petitionCode(
  petition: Pick<PetitionFacts, 'number' | 'legislature_roman' | 'session'>
): string {
  const base = `Petição n.º ${petition.number}/${petition.legislature_roman}`;
  return petition.session ? `${base}/${petition.session}` : base;
}

export function petitionPreview(petition: PetitionFacts): SharePreview {
  const code = petitionCode(petition);
  const subject = text(petition.subject) ?? 'Sem título';
  const status = text(petition.status) ?? NO_DATA;
  const path = `/peticoes/${encodeURIComponent(petition.external_id)}`;

  return {
    title: code,
    description: `${code}: ${sentence(subject)} Estado: ${status}. Entrada a ${formatIsoDay(petition.entered_at)}.`,
    path,
    image: ogImagePath(path),
    type: 'website',
    card: {
      section: code,
      title: subject,
      facts: [
        { label: 'Estado', value: status },
        { label: 'Entrada', value: formatIsoDay(petition.entered_at) },
      ],
    },
  };
}

// ---------------------------------------------------------------------------
// Pages whose text does not depend on the data
// ---------------------------------------------------------------------------

export const STATIC_PAGES = {
  '/lista': {
    title: 'Deputados',
    description:
      'Todos os deputados em funções, por ordem alfabética, com as presenças em plenário e as iniciativas de cada um. Filtra por partido ou círculo.',
  },
  '/partidos': {
    title: 'Partidos',
    description:
      'Os partidos com assento parlamentar: número de deputados, assinaturas em iniciativas e presenças em plenário, com dados oficiais do Parlamento.',
  },
  '/partidos/comparar': {
    title: 'Comparar partidos',
    description:
      'Põe dois partidos lado a lado: deputados, iniciativas, intervenções e presenças em plenário.',
  },
  '/distritos': {
    title: 'Círculos eleitorais',
    description:
      'Os círculos eleitorais portugueses: quantos deputados tem cada um, as assinaturas em iniciativas e as presenças em plenário.',
  },
  '/distritos/comparar': {
    title: 'Comparar círculos',
    description:
      'Põe dois círculos eleitorais lado a lado: deputados, iniciativas e presenças em plenário.',
  },
  '/votacoes': {
    title: 'Votações',
    description:
      'Como votou cada partido nas propostas do Parlamento, com ligação à fonte oficial.',
  },
  '/como-votavas': {
    title: 'E tu, como votavas?',
    description:
      'Escolhe primeiro a tua posição em propostas reais do Parlamento e vê só depois o resultado e como votou cada grupo parlamentar.',
  },
  '/agenda': {
    title: 'Agenda',
    description:
      'O que o Parlamento vai debater e votar nos próximos dias: sessões plenárias, reuniões de comissão e outros eventos oficiais, em hora de Lisboa.',
  },
  '/perguntas': {
    title: 'Perguntas ao Governo',
    description:
      'Perguntas escritas dos deputados ao Governo na XVII Legislatura: enviadas, respondidas e com prazo ultrapassado, com ligação aos documentos oficiais.',
  },
  '/peticoes': {
    title: 'Petições',
    description:
      'O que os cidadãos pediram ao Parlamento e em que fase se encontra cada petição, com dados oficiais da Assembleia da República.',
  },
  '/diplomas': {
    title: 'Do voto à lei — Diplomas aprovados',
    description:
      'O que o Parlamento aprovou, o que já foi publicado em Diário da República e quanto tempo demorou cada passo, com dados oficiais.',
  },
  '/initiatives': {
    title: 'Iniciativas',
    description:
      'Consulta as iniciativas legislativas apresentadas no Parlamento português. Acompanha propostas, projetos de lei e o estado de cada iniciativa.',
  },
  '/parliament': {
    title: 'Parlamento',
    description:
      'Acompanha a atividade do Parlamento português. Vê sessões, votações e o trabalho dos deputados.',
  },
  '/report-card': {
    title: 'Descobre os deputados do teu círculo',
    description:
      'Introduz o teu código postal e descobre quem são os deputados eleitos pelo teu círculo eleitoral. Vê as presenças e as iniciativas de quem te representa.',
  },
  '/semana': {
    title: 'A tua semana',
    description:
      'O que o Parlamento votou na última semana, o que fizeram os deputados do teu círculo e o que vem na agenda, com dados oficiais.',
  },
  '/temas': {
    title: 'Temas',
    description:
      'O que a Assembleia da República tem feito sobre habitação, impostos, saúde, educação, trabalho e outros assuntos: iniciativas, votações, diplomas, petições e perguntas ao Governo.',
  },
  '/dados': {
    title: 'Estado dos dados',
    description:
      'De onde vem cada conjunto de dados do Parlamento, quando foi atualizado, o que falta nos registos, descarregamento em CSV e registo público de correções.',
  },
  '/jornalistas': {
    title: 'Para jornalistas',
    description:
      "Guia rápido para usar o Debaixo d'olho em trabalho jornalístico: perguntas com filtros prontos, feeds Atom, como citar, ficheiros CSV e limites dos dados.",
  },
  '/metodologia': {
    title: 'Metodologia',
    description:
      'O que mostra cada indicador, de onde vêm os dados e o que eles não medem. O site não dá notas nem ordena deputados.',
  },
  '/missao': {
    title: 'A nossa missão',
    description:
      'Somos um projeto apartidário, open source, focado em tornar a informação parlamentar acessível a todos. Transparência, imparcialidade e factos.',
  },
  '/about': {
    title: 'Sobre',
    description:
      "O Debaixo d'olho é uma plataforma independente que monitoriza o trabalho dos deputados portugueses usando dados públicos do Parlamento.",
  },
  '/contribuir': {
    title: 'Contribuir',
    description:
      "Como podes ajudar o projeto Debaixo d'Olho. Reportar erros, validar correções, sugerir melhorias ou contribuir com código.",
  },
  '/privacidade': {
    title: 'Política de privacidade',
    description:
      "Como o Debaixo d'olho protege a tua privacidade. Explicação sobre que dados recolhemos, como os utilizamos, e os teus direitos.",
  },
} as const;

export type StaticPagePath = keyof typeof STATIC_PAGES;

/**
 * The title and the sentence at the top of the pages that open with a header. The page
 * and the HTML the server sends read the same words, so nothing changes under the reader
 * when the app starts.
 */
export const PAGE_INTRO = {
  '/votacoes': {
    title: 'Votações',
    description:
      'Como votou cada partido nas propostas do Parlamento. Os votos são registados por grupo parlamentar; o voto individual de cada deputado só é público em votações nominais.',
  },
  '/lista': {
    title: 'Lista de deputados',
    description:
      'Todos os deputados em funções, por ordem alfabética, com as presenças em plenário e as iniciativas de cada um.',
  },
  '/diplomas': {
    title: 'Do voto à lei',
    description:
      'O que o Parlamento aprovou, o que já chegou ao Diário da República e quanto tempo demorou da votação final à publicação.',
  },
  '/partidos': {
    title: 'Partidos',
    description:
      'Deputados, assinaturas em iniciativas e presenças de cada partido com assento parlamentar',
  },
  '/partidos/comparar': {
    title: 'Comparar partidos',
    description: 'Dois partidos, os mesmos indicadores, lado a lado.',
  },
  '/distritos': {
    title: 'Círculos eleitorais',
    description: 'Deputados, assinaturas em iniciativas e presenças de cada círculo eleitoral',
  },
  '/distritos/comparar': {
    title: 'Comparar círculos',
    description: 'Dois círculos eleitorais, os mesmos indicadores, lado a lado.',
  },
  '/jornalistas': {
    title: 'Para jornalistas',
    description:
      'O que o site consegue responder hoje, como seguir um assunto sem voltar à página, como citar cada número e o que deves confirmar antes de publicar.',
  },
  '/agenda': {
    title: 'Agenda',
    description:
      'O que a Assembleia da República vai debater e votar nos próximos dias. Todos os horários são apresentados em hora de Lisboa.',
  },
  '/peticoes': {
    title: 'Petições',
    description:
      'O que os cidadãos pediram à Assembleia da República e em que fase se encontra cada petição, a partir dos dados oficiais do Parlamento.',
  },
  '/perguntas': {
    title: 'Perguntas ao Governo',
    description:
      'Perguntas escritas enviadas pelos deputados ao Governo (XVII Legislatura): quantas foram enviadas, quantas têm resposta e quais ultrapassaram o prazo de 30 dias.',
  },
  '/dados': {
    title: 'Estado dos dados',
    description:
      'De onde vem cada número que o site mostra, quando foi verificado pela última vez, o que ainda falta nos registos e como podes descarregar tudo para conferir por ti.',
  },
  '/initiatives': {
    title: 'Iniciativas',
    description:
      'As iniciativas apresentadas na Assembleia da República, da mais recente para a mais antiga.',
  },
  '/parliament': {
    title: 'Parlamento',
    description:
      'Os deputados em funções na Assembleia da República, por ordem alfabética, com opção para ver também quem ocupou lugar anteriormente nesta legislatura.',
  },
  '/como-votavas': {
    title: 'E tu, como votavas?',
    description:
      'Lê cada proposta e escolhe primeiro a tua posição. Só depois mostramos o resultado e como votou cada grupo parlamentar.',
  },
  '/semana': {
    title: 'A tua semana',
    description:
      'Num minuto: o que o Parlamento votou na última semana, o que fizeram os deputados do teu círculo e o que vem na agenda.',
  },
  '/report-card': {
    title: 'Os deputados do teu círculo',
    description:
      'Descobre quem te representa na Assembleia da República e vê o trabalho dos deputados eleitos pelo teu círculo.',
  },
  '/about': {
    title: "Sobre o Debaixo d'olho",
    description:
      "O Debaixo d'olho é uma plataforma independente que monitoriza o trabalho dos deputados portugueses usando dados públicos do Parlamento.",
  },
} as const satisfies Partial<Record<StaticPagePath, { title: string; description: string }>>;

export function isStaticPagePath(path: string): path is StaticPagePath {
  return Object.keys(STATIC_PAGES).includes(path);
}

export function staticPagePreview(path: StaticPagePath): SharePreview {
  const page = STATIC_PAGES[path];
  return {
    title: page.title,
    description: page.description,
    path,
    image: ogImagePath(path),
    type: 'website',
    card: { section: '', title: page.title, facts: [{ label: '', value: page.description }] },
  };
}

/** What the SEO component needs for a page of fixed text. */
export function staticPageSeo(path: StaticPagePath) {
  const { title, description, image } = staticPagePreview(path);
  return { title, description, url: path, image };
}

/**
 * The themes of `packages/shared/src/themes.ts`, name and line only. Copied because the
 * functions in `api/` do not load the workspace package; a test keeps the two equal.
 */
export const THEME_TEXT: Record<string, { name: string; description: string }> = {
  agricultura: {
    name: 'Agricultura, florestas e pescas',
    description: 'Agricultura, floresta, pescas, mundo rural e animais.',
  },
  ambiente: {
    name: 'Ambiente e energia',
    description: 'Ambiente, clima, água, resíduos e energia.',
  },
  cultura: {
    name: 'Cultura, juventude e desporto',
    description: 'Cultura, património, comunicação social, juventude e desporto.',
  },
  defesa: {
    name: 'Defesa',
    description: 'Forças Armadas, defesa nacional e antigos combatentes.',
  },
  direitos: {
    name: 'Direitos, liberdades e garantias',
    description: 'Direitos fundamentais, igualdade, Constituição e eleições.',
  },
  economia: {
    name: 'Economia',
    description: 'Empresas, comércio, turismo, indústria e consumidores.',
  },
  educacao: {
    name: 'Educação e ciência',
    description: 'Creches, escolas, professores, ensino superior e ciência.',
  },
  estado: {
    name: 'Estado e autarquias',
    description: 'Organização do Estado, municípios e freguesias.',
  },
  financas: {
    name: 'Finanças e administração pública',
    description: 'Orçamento do Estado, contas públicas, banca e funcionários públicos.',
  },
  habitacao: {
    name: 'Habitação',
    description: 'Casas, rendas, arrendamento, crédito à habitação e alojamento local.',
  },
  imigracao: {
    name: 'Imigração e nacionalidade',
    description: 'Entrada e permanência de estrangeiros, asilo e nacionalidade.',
  },
  impostos: {
    name: 'Impostos',
    description: 'IRS, IRC, IVA, IMI e os outros impostos.',
  },
  justica: {
    name: 'Justiça',
    description: 'Tribunais, leis penais e civis, prisões e profissões da justiça.',
  },
  'relacoes-internacionais': {
    name: 'Relações internacionais e comunidades portuguesas',
    description: 'Política externa, acordos internacionais e portugueses no estrangeiro.',
  },
  saude: {
    name: 'Saúde',
    description: 'SNS, hospitais, centros de saúde, profissionais e medicamentos.',
  },
  seguranca: {
    name: 'Segurança e proteção civil',
    description: 'Polícias, bombeiros, incêndios e resposta a catástrofes.',
  },
  trabalho: {
    name: 'Trabalho e segurança social',
    description: 'Emprego, salários, pensões, apoios sociais e inclusão.',
  },
  transparencia: {
    name: 'Transparência e cargos políticos',
    description: 'Regras para deputados e titulares de cargos, partidos e corrupção.',
  },
  transportes: {
    name: 'Transportes e obras públicas',
    description: 'Comboios, estradas, portagens, aeroportos e outras infraestruturas.',
  },
  'uniao-europeia': {
    name: 'União Europeia',
    description: 'Assuntos europeus e a posição de Portugal na União.',
  },
};

/** Records no rule gives a theme to. Kept apart: it is not one of the published themes. */
export const OTHER_THEME_ID = 'outros';
export const OTHER_THEME_TEXT = {
  name: 'Outros / sem tema atribuído',
  description:
    'Registos que não foram enviados a uma comissão ou ministério com tema atribuído e cujo título não tem nenhuma das palavras das listas.',
};

/** The name and the line of a theme page, «outros» included, or null when there is none. */
export function themeText(id: string): { name: string; description: string } | null {
  if (id === OTHER_THEME_ID) return OTHER_THEME_TEXT;
  return Object.keys(THEME_TEXT).includes(id) ? THEME_TEXT[id] : null;
}

export function isThemeId(id: string): boolean {
  return themeText(id) !== null;
}

export function themePreview(id: string): SharePreview {
  const theme = themeText(id) ?? OTHER_THEME_TEXT;
  const path = `/temas/${id}`;
  return {
    title: `${theme.name} — Temas`,
    description: `${theme.description} O que a Assembleia da República tem feito sobre este assunto, com dados oficiais.`,
    path,
    image: ogImagePath(path),
    type: 'website',
    card: { section: 'Tema', title: theme.name, facts: [{ label: '', value: theme.description }] },
  };
}
