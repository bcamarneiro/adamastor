import { REPOSITORY_URL } from '../../components/layout/siteMap.js';
import { MAX_SEARCH_LENGTH, MIN_SEARCH_LENGTH } from '../feeds/routes.js';
import { BASE_URL, CURRENT_LEGISLATURE_LABEL } from '../share/site.js';
import type { RichText } from './richText.js';

/**
 * Single source for the editorial text, headings, links, example questions and fixed feeds
 * of `/jornalistas`, shared by `JournalistsPage` and the server HTML renderer.
 */

export const PARLIAMENT_OPEN_DATA_URL =
  'https://www.parlamento.pt/Cidadania/Paginas/DadosAbertos.aspx';
export const LICENSE_URL = `${REPOSITORY_URL}/blob/main/LICENSE`;
export const ISSUES_NEW_URL = `${REPOSITORY_URL}/issues/new`;

export interface JournalistSectionAnchor {
  readonly id: string;
  readonly title: string;
}

export const JOURNALIST_SECTIONS = {
  questions: {
    id: 'o-que-podes-encontrar',
    title: 'O que podes encontrar',
    note: 'Exemplos concretos que o site já responde hoje, ordenados por tipo de registo parlamentar. Cada ligação abre a lista já filtrada; quando há um exemplo de tema, usa-se o primeiro por ordem alfabética.',
  },
  feeds: {
    id: 'seguir-um-assunto',
    title: 'Seguir um assunto',
    note: 'O site publica feeds Atom que podes colar em qualquer leitor de notícias (como NetNewsWire, Feedly, Inoreader ou Thunderbird) para receber novos registos oficiais automaticamente. Os endereços montados nesta página são construídos apenas no teu navegador e nunca são enviados a ferramentas de medição ou de erro.',
  },
  cite: {
    id: 'citar',
    title: 'Citar',
    note: "Indica sempre a fonte oficial (Assembleia da República), a página do Debaixo d'olho onde o facto pode ser confirmado e a data dos dados.",
  },
  beforePublishing: {
    id: 'antes-de-publicares',
    title: 'Antes de publicares',
    note: 'Limites dos dados que deves ter em conta para evitar erros de leitura. A explicação completa está em Metodologia e em Estado dos dados.',
  },
  whoMakesThis: {
    id: 'quem-faz-isto',
    title: 'Quem faz isto',
  },
} as const;

export const JOURNALIST_TOC: readonly JournalistSectionAnchor[] = [
  JOURNALIST_SECTIONS.questions,
  JOURNALIST_SECTIONS.feeds,
  JOURNALIST_SECTIONS.cite,
  JOURNALIST_SECTIONS.beforePublishing,
  JOURNALIST_SECTIONS.whoMakesThis,
];

export interface JournalistQuestion {
  readonly id: string;
  readonly question: string;
  readonly detail: string;
  readonly to: string;
}

/**
 * Concrete questions the site answers today, each pointing to the exact filtered address
 * checked against the corresponding page component. Ordered by kind of parliamentary record;
 * where a theme example is needed, the first theme alphabetically is used.
 */
export const JOURNALIST_QUESTIONS: readonly JournalistQuestion[] = [
  {
    id: 'perguntas-prazo-ultrapassado',
    question: 'Que perguntas escritas ao Governo já ultrapassaram o prazo de 30 dias sem resposta?',
    detail:
      'Lista de perguntas sem resposta depois do prazo de 30 dias (ou prazo prorrogado), com o destinatário, a data de envio e a ligação oficial.',
    to: '/perguntas?estado=prazo-ultrapassado',
  },
  {
    id: 'decretos-vetados',
    question: 'Que decretos aprovados pelo Parlamento foram vetados pelo Presidente da República?',
    detail:
      'Decretos com veto registado na secção «Depois da votação», com as datas de envio, veto, reapreciação e eventual confirmação.',
    to: '/diplomas?decreto=vetados#depois-da-votacao',
  },
  {
    id: 'leis-publicadas',
    question: 'Que leis aprovadas na legislatura já foram publicadas em Diário da República?',
    detail:
      'Diplomas do tipo «Lei» com publicação em Diário da República registada, data de publicação e ligação ao texto oficial.',
    to: '/diplomas?tipo=Lei&estado=publicado',
  },
  {
    id: 'votacoes-aprovadas',
    question: 'Como votou cada grupo parlamentar nas propostas aprovadas em plenário?',
    detail:
      'Votações aprovadas em plenário, da mais recente para a mais antiga, com a posição de cada grupo parlamentar e ligação ao registo oficial.',
    to: '/votacoes?resultado=aprovado',
  },
  {
    id: 'votacoes-por-tema',
    question: 'Que votações houve sobre um tema específico?',
    detail:
      'Exemplo com o primeiro tema por ordem alfabética (Agricultura, florestas e pescas); podes escolher qualquer outro tema em /temas.',
    to: '/temas/agricultura?ver=votacoes',
  },
  {
    id: 'iniciativas-com-votacao',
    question: 'Que iniciativas legislativas já foram a votação em plenário?',
    detail:
      'Projetos e propostas que já têm votação registada, cada um com o percurso da proposta, autores e votações por grupo parlamentar.',
    to: '/initiatives?votacao=com',
  },
  {
    id: 'agenda-plenario',
    question: 'Que reuniões plenárias estão agendadas na Assembleia da República?',
    detail:
      'Próximas sessões plenárias marcadas na agenda oficial, em hora de Lisboa, com os pontos e as iniciativas ligadas.',
    to: '/agenda?tipo=plenario',
  },
];

export type FixedFeedKind = 'votes' | 'laws' | 'vetoes';

export interface FixedFeedInfo {
  readonly kind: FixedFeedKind;
  readonly title: string;
  readonly description: string;
  readonly path: string;
}

export const FIXED_FEEDS: readonly FixedFeedInfo[] = [
  {
    kind: 'votes',
    title: 'Votações em plenário',
    description: `Todas as votações em plenário da ${CURRENT_LEGISLATURE_LABEL}, com o resultado e a posição de cada grupo parlamentar.`,
    path: '/feeds/votacoes',
  },
  {
    kind: 'laws',
    title: 'Novas leis publicadas',
    description: `Leis e leis orgânicas da ${CURRENT_LEGISLATURE_LABEL} publicadas em Diário da República.`,
    path: '/feeds/leis',
  },
  {
    kind: 'vetoes',
    title: 'Vetos presidenciais',
    description: `Decretos da Assembleia da República vetados pelo Presidente da República na ${CURRENT_LEGISLATURE_LABEL}.`,
    path: '/feeds/vetos',
  },
];

/** Builds the canonical Atom feed URL for one of the three fixed feeds. */
export function buildFixedFeedUrl(kind: FixedFeedKind, baseUrl = BASE_URL): string {
  const base = baseUrl.replace(/\/+$/, '');
  const path = FIXED_FEEDS.find((feed) => feed.kind === kind)?.path ?? '/feeds/votacoes';
  return `${base}${path}`;
}

export const FEEDS_CONTENT = {
  readyHeading: 'Feeds prontos',
  readyIntro: [
    'Podes copiar um destes endereços diretamente, ou consultar o ',
    {
      kind: 'link',
      label: 'catálogo completo em JSON (/feeds/index.json)',
      href: '/feeds/index.json',
      mono: true,
    },
    '.',
  ] satisfies RichText,
  deputyFeed: {
    title: 'Iniciativas de um deputado',
    description: [
      `Cada deputado tem o seu próprio feed de iniciativas legislativas na ${CURRENT_LEGISLATURE_LABEL} (`,
      { kind: 'code', text: '/feeds/deputado/<id>/iniciativas' },
      '). Para obteres o endereço exato, abre a página do deputado a partir da ',
      { kind: 'link', label: 'lista de deputados', href: '/lista' },
      ' e copia a ligação «Seguir num leitor de notícias (Atom)» no fundo das iniciativas.',
    ] satisfies RichText,
  },
  builderHeading: 'Montar um endereço de feed',
  builderIntro:
    'Escolhe um tema, um ministério ou palavras de um título para gerar o endereço Atom pronto a colar no teu leitor.',
  builders: {
    theme: {
      heading: 'Votações e iniciativas de um tema',
      description: 'Acompanha votações em plenário e iniciativas classificadas num tema publicado.',
    },
    ministry: {
      heading: 'Perguntas a um ministério com prazo ultrapassado',
      description:
        'Acompanha perguntas escritas dirigidas a uma entidade do Governo sem resposta depois do prazo de 30 dias (ou prazo prorrogado).',
    },
    search: {
      heading: 'Palavras no título',
      description:
        'Acompanha votações, iniciativas, petições e perguntas ao Governo cujos títulos contêm as palavras que indicares, sem distinguir acentos.',
      hint: `Entre ${MIN_SEARCH_LENGTH} e ${MAX_SEARCH_LENGTH} caracteres. O endereço é gerado no teu navegador e o que escreves não é registado.`,
    },
  },
} as const;

export const CITATION_TEMPLATE = `Segundo os dados abertos da Assembleia da República (${CURRENT_LEGISLATURE_LABEL}), consultados no Debaixo d'olho (${BASE_URL}/<página>, dados de <data>).`;

export const CITATION_CONTENT = {
  readyHeading: 'Texto pronto a citar',
  readyIntro: [
    'O nome do site escreve-se ',
    { kind: 'strong', text: "«Debaixo d'olho»" },
    '. Substitui ',
    { kind: 'code', text: '<página>' },
    ' pelo endereço do registo e ',
    { kind: 'code', text: '<data>' },
    ' pela data indicada junto ao número ou em ',
    { kind: 'link', label: 'Estado dos dados', href: '/dados' },
    '.',
  ] satisfies RichText,
  linkingHeading: 'Como ligar uma página',
  linkingItems: [
    [
      'Cada votação, iniciativa, diploma, petição, deputado, partido, círculo eleitoral e tema tem um endereço próprio que podes ligar diretamente num artigo.',
    ],
    [
      'Os filtros das listas (como estado, resultado, tema ou entidade) ficam no próprio endereço da página — basta copiar o endereço da barra do navegador para ligar a uma vista filtrada.',
    ],
    [
      'Em cada registo encontras também a ligação direta ao documento oficial em ',
      { kind: 'code', text: 'parlamento.pt' },
      '.',
    ],
  ] satisfies readonly RichText[],
  csvHeading: 'Onde há descarregamento em CSV',
  csvIntro: [
    'Todos os CSV são gerados no navegador em UTF-8 com BOM, separador ponto e vírgula (',
    { kind: 'code', text: ';' },
    ') e datas em formato ISO.',
  ] satisfies RichText,
  csvDownloads: [
    {
      to: '/dados#descarregar',
      label: 'Estado dos dados — secção «Descarregar»',
      description:
        'Todas as tabelas públicas da base de dados (deputados, partidos, círculos, iniciativas, votações, reuniões plenárias, presenças em plenário, biografias, cargos, histórico de partidos, histórico de mandatos e estado de sincronização).',
    },
    {
      to: '/votacoes',
      label: 'Votações',
      description:
        'Descarrega em CSV apenas as votações que correspondem aos filtros escolhidos na página.',
    },
  ] as const,
  licensesHeading: 'Licenças',
  licensesParagraphs: [
    [
      { kind: 'strong', text: 'Dados parlamentares:' },
      ' os dados provêm dos ',
      {
        kind: 'link',
        label: 'Dados Abertos da Assembleia da República',
        href: PARLIAMENT_OPEN_DATA_URL,
        external: true,
      },
      ' e das páginas públicas de parlamento.pt. A sua reutilização segue os termos da Assembleia da República, devendo citar sempre a fonte oficial.',
    ],
    [
      { kind: 'strong', text: "Código e estrutura do Debaixo d'olho:" },
      ' distribuídos sob ',
      { kind: 'link', label: 'Licença MIT', href: LICENSE_URL, external: true },
      ', conforme o ficheiro ',
      { kind: 'code', text: 'LICENSE' },
      ' do repositório.',
    ],
  ] satisfies readonly RichText[],
} as const;

export const BEFORE_PUBLISHING_CONTENT = {
  items: [
    [
      { kind: 'strong', text: 'Votações são por grupo parlamentar.' },
      ' O Parlamento publica o sentido de voto de cada grupo parlamentar, não o voto individual de cada deputado (o voto individual só é público nas votações nominais, que são raras). Nunca atribuas o voto do grupo a um deputado em particular.',
    ],
    [
      { kind: 'strong', text: 'Presenças são só em plenário.' },
      ' A percentagem de presenças conta reuniões plenárias em que o deputado esteve presente ou em missão parlamentar. Não mede trabalho em comissões, trabalho no círculo nem o motivo das faltas.',
    ],
    [
      { kind: 'strong', text: 'Datas e âmbito.' },
      ` Os números dizem respeito à ${CURRENT_LEGISLATURE_LABEL} e são atualizados diariamente a partir das fontes oficiais. Verifica sempre a data indicada junto ao registo e eventuais atrasos ou lacunas em `,
      { kind: 'link', label: 'Estado dos dados', href: '/dados' },
      '.',
    ],
    [
      { kind: 'strong', text: '«sem dados» não é zero.' },
      ' Quando um valor falta nas fontes oficiais ou ainda não foi recolhido, o site escreve «sem dados». Nunca o substituas por zero nem por uma estimativa.',
    ],
    [
      { kind: 'strong', text: 'Sem notas, rankings nem estimativas.' },
      ' O site não dá notas nem ordena deputados ou partidos do melhor para o pior. As intervenções em debates só existem por partido (não dividimos esse total pelos deputados), e os totais de iniciativas por partido ou círculo somam coautorias, podendo contar a mesma iniciativa mais de uma vez.',
    ],
    [
      { kind: 'strong', text: 'Confirma sempre no registo oficial.' },
      " O Debaixo d'olho não substitui os canais oficiais da Assembleia da República. Antes de publicares, abre a ligação para ",
      { kind: 'code', text: 'parlamento.pt' },
      ' junto ao registo e confirma o documento original.',
    ],
  ] satisfies readonly RichText[],
  links: [
    { to: '/metodologia', label: 'Ler a metodologia completa' },
    { to: '/dados', label: 'Ver estado dos dados e o que falta' },
  ] as const,
} as const;

export const WHO_MAKES_THIS_CONTENT = {
  paragraphs: [
    [
      "O Debaixo d'olho é uma plataforma independente e um projeto ",
      { kind: 'em', text: 'open source' },
      ' que organiza e torna mais acessível a informação pública da Assembleia da República, usando dados oficiais do Parlamento. Podes ler mais na página ',
      { kind: 'link', label: "Sobre o Debaixo d'olho", href: '/about' },
      ' e consultar todo o código no ',
      { kind: 'link', label: 'repositório no GitHub', href: REPOSITORY_URL, external: true },
      '.',
    ],
    [
      { kind: 'strong', text: 'Correções e erros:' },
      ' se encontrares um erro nos dados ou na forma como são apresentados, reporta-o através da página ',
      { kind: 'link', label: 'Contribuir', href: '/contribuir' },
      ' ou abre diretamente um ',
      {
        kind: 'link',
        label: 'novo registo no GitHub Issues',
        href: ISSUES_NEW_URL,
        external: true,
      },
      '. As correções feitas ficam registadas publicamente em ',
      { kind: 'link', label: 'Estado dos dados — Correções', href: '/dados#correcoes' },
      '.',
    ],
  ] satisfies readonly RichText[],
} as const;
