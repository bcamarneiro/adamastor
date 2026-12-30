/**
 * Themes: the everyday subjects under which the site files what Parliament does.
 *
 * The rule is a table, not a judgement, and this file is the whole of it. The watcher
 * applies it to the official files and the web app prints it, so what a reader sees
 * under "Como classificamos" is exactly what ran.
 *
 * An item gets a theme in one of three ways:
 *
 * 1. Official signal. Parliament sent the initiative or petition to a committee
 *    ("comissão competente"), or a question was addressed to a ministry. A committee
 *    or ministry with one subject gives its theme to everything it receives.
 * 2. Official signal narrowed by the title. A committee or ministry with several
 *    subjects (housing and transport, say) offers its themes; the words in the title
 *    choose among them, and when none is found the item takes the one named `otherwise`.
 * 3. Title words alone. A title that contains one of a theme's published words gets
 *    that theme, whatever the committee.
 *
 * An item can have several themes. An item with none is recorded as "outros" and
 * counted, never dropped. No model, no score, no hand-picked item.
 */

export const OTHER_THEME = 'outros';
export const OTHER_THEME_NAME = 'Outros / sem tema atribuído';

export interface Theme {
  /** Stable identifier, used in the address `/temas/<id>` and in the database. */
  id: string;
  /** An everyday noun. Never a framing. */
  name: string;
  /** One line saying what is inside. */
  description: string;
  /**
   * Words and expressions looked for in titles: whole words, ignoring capitals and
   * accents. Plurals are listed, not guessed.
   */
  keywords: string[];
}

/** Alphabetical by name. The site lists themes in this order and says so. */
export const THEMES = [
  {
    id: 'agricultura',
    name: 'Agricultura, florestas e pescas',
    description: 'Agricultura, floresta, pescas, mundo rural e animais.',
    keywords: [
      'agricultura',
      'agrícola',
      'agrícolas',
      'agricultor',
      'agricultores',
      'pesca',
      'pescas',
      'pescadores',
      'floresta',
      'florestas',
      'florestal',
      'florestais',
      'rural',
      'rurais',
      'pecuária',
      'animal',
      'animais',
    ],
  },
  {
    id: 'ambiente',
    name: 'Ambiente e energia',
    description: 'Ambiente, clima, água, resíduos e energia.',
    keywords: [
      'ambiente',
      'ambiental',
      'ambientais',
      'clima',
      'climática',
      'climático',
      'climáticas',
      'climáticos',
      'energia',
      'energias',
      'energética',
      'energético',
      'energéticas',
      'energéticos',
      'eletricidade',
      'renováveis',
      'combustíveis',
      'água',
      'águas',
      'resíduos',
      'poluição',
      'biodiversidade',
      'conservação da natureza',
    ],
  },
  {
    id: 'cultura',
    name: 'Cultura, juventude e desporto',
    description: 'Cultura, património, comunicação social, juventude e desporto.',
    keywords: [
      'cultura',
      'cultural',
      'culturais',
      'museu',
      'museus',
      'artes',
      'artistas',
      'cinema',
      'livro',
      'desporto',
      'desportiva',
      'desportivo',
      'desportivas',
      'desportivos',
      'comunicação social',
      'jornalistas',
      'jornalismo',
      'juventude',
    ],
  },
  {
    id: 'defesa',
    name: 'Defesa',
    description: 'Forças Armadas, defesa nacional e antigos combatentes.',
    keywords: [
      'defesa nacional',
      'forças armadas',
      'exército',
      'força aérea',
      'serviço militar',
      'programação militar',
      'antigos combatentes',
      'NATO',
    ],
  },
  {
    id: 'direitos',
    name: 'Direitos, liberdades e garantias',
    description: 'Direitos fundamentais, igualdade, Constituição e eleições.',
    keywords: [
      'igualdade',
      'discriminação',
      'violência doméstica',
      'direitos humanos',
      'direitos fundamentais',
      'liberdade de expressão',
      'dados pessoais',
      'proteção de dados',
      'revisão constitucional',
      'Constituição da República',
      'eleitoral',
      'eleitorais',
      'eleições',
      'referendo',
      'recenseamento',
    ],
  },
  {
    id: 'economia',
    name: 'Economia',
    description: 'Empresas, comércio, turismo, indústria e consumidores.',
    keywords: [
      'PME',
      'pequenas e médias empresas',
      'comércio',
      'turismo',
      'indústria',
      'consumidor',
      'consumidores',
      'concorrência',
      'coesão territorial',
    ],
  },
  {
    id: 'educacao',
    name: 'Educação e ciência',
    description: 'Creches, escolas, professores, ensino superior e ciência.',
    keywords: [
      'educação',
      'escola',
      'escolas',
      'escolar',
      'escolares',
      'ensino',
      'professor',
      'professores',
      'docente',
      'docentes',
      'aluno',
      'alunos',
      'estudante',
      'estudantes',
      'universidade',
      'universidades',
      'politécnico',
      'politécnicos',
      'propinas',
      'creche',
      'creches',
      'pré-escolar',
      'ciência',
      'investigação científica',
      'bolseiros',
    ],
  },
  {
    id: 'estado',
    name: 'Estado e autarquias',
    description: 'Organização do Estado, municípios e freguesias.',
    keywords: [
      'autarquia',
      'autarquias',
      'autárquica',
      'autárquico',
      'autárquicas',
      'autárquicos',
      'freguesia',
      'freguesias',
      'poder local',
      'eleitos locais',
      'descentralização',
      'regionalização',
      'reforma do Estado',
    ],
  },
  {
    id: 'financas',
    name: 'Finanças e administração pública',
    description: 'Orçamento do Estado, contas públicas, banca e funcionários públicos.',
    keywords: [
      'Orçamento do Estado',
      'orçamental',
      'orçamentais',
      'Conta Geral do Estado',
      'dívida pública',
      'finanças públicas',
      'administração pública',
      'função pública',
      'funções públicas',
      'funcionários públicos',
      'contratação pública',
      'banca',
      'bancos',
      'bancária',
      'bancário',
      'bancárias',
      'bancários',
      'Banco de Portugal',
      'Caixa Geral de Depósitos',
      'Tribunal de Contas',
    ],
  },
  {
    id: 'habitacao',
    name: 'Habitação',
    description: 'Casas, rendas, arrendamento, crédito à habitação e alojamento local.',
    keywords: [
      'habitação',
      'habitações',
      'habitacional',
      'habitacionais',
      'arrendamento',
      'arrendamentos',
      'arrendatário',
      'arrendatários',
      'inquilino',
      'inquilinos',
      'senhorio',
      'senhorios',
      'renda',
      'rendas',
      'despejo',
      'despejos',
      'alojamento local',
    ],
  },
  {
    id: 'imigracao',
    name: 'Imigração e nacionalidade',
    description: 'Entrada e permanência de estrangeiros, asilo e nacionalidade.',
    keywords: [
      'imigração',
      'imigrante',
      'imigrantes',
      'migrante',
      'migrantes',
      'migrações',
      'nacionalidade',
      'asilo',
      'refugiado',
      'refugiados',
      'apátrida',
      'apátridas',
      'AIMA',
      'autorização de residência',
      'autorizações de residência',
      'reagrupamento familiar',
      'cidadãos estrangeiros',
      'estrangeiros do território nacional',
    ],
  },
  {
    id: 'impostos',
    name: 'Impostos',
    description: 'IRS, IRC, IVA, IMI e os outros impostos.',
    keywords: [
      'imposto',
      'impostos',
      'IRS',
      'IRC',
      'IVA',
      'IMI',
      'IMT',
      'ISP',
      'IUC',
      'ISV',
      'tributação',
      'tributária',
      'tributário',
      'tributárias',
      'tributários',
      'fiscal',
      'fiscais',
    ],
  },
  {
    id: 'justica',
    name: 'Justiça',
    description: 'Tribunais, leis penais e civis, prisões e profissões da justiça.',
    keywords: [
      'justiça',
      'tribunal',
      'tribunais',
      'judicial',
      'judiciais',
      'judiciária',
      'judiciário',
      'Ministério Público',
      'Código Penal',
      'processo penal',
      'Código Civil',
      'processo civil',
      'crime',
      'crimes',
      'criminal',
      'criminaliza',
      'criminalização',
      'prisão',
      'prisional',
      'prisionais',
      'reclusos',
      'magistrados',
      'juízes',
      'advogados',
    ],
  },
  {
    id: 'relacoes-internacionais',
    name: 'Relações internacionais e comunidades portuguesas',
    description: 'Política externa, acordos internacionais e portugueses no estrangeiro.',
    keywords: [
      'negócios estrangeiros',
      'política externa',
      'relações internacionais',
      'comunidades portuguesas',
      'emigrantes',
      'emigração',
      'diáspora',
      'consular',
      'consulares',
      'consulado',
      'consulados',
      'embaixada',
      'embaixadas',
      'Nações Unidas',
      'CPLP',
    ],
  },
  {
    id: 'saude',
    name: 'Saúde',
    description: 'SNS, hospitais, centros de saúde, profissionais e medicamentos.',
    keywords: [
      'saúde',
      'SNS',
      'hospital',
      'hospitais',
      'hospitalar',
      'hospitalares',
      'enfermeiro',
      'enfermeiros',
      'medicamento',
      'medicamentos',
      'farmácia',
      'farmácias',
      'INEM',
      'vacina',
      'vacinas',
      'vacinação',
      'utentes',
      'doentes',
      'cuidados paliativos',
      'cuidados continuados',
    ],
  },
  {
    id: 'seguranca',
    name: 'Segurança e proteção civil',
    description: 'Polícias, bombeiros, incêndios e resposta a catástrofes.',
    keywords: [
      'polícia',
      'polícias',
      'policial',
      'policiais',
      'policiamento',
      'PSP',
      'GNR',
      'Guarda Nacional Republicana',
      'forças de segurança',
      'serviços de segurança',
      'segurança interna',
      'segurança privada',
      'bombeiro',
      'bombeiros',
      'proteção civil',
      'incêndio',
      'incêndios',
      'SIRESP',
      'catástrofe',
      'catástrofes',
      'calamidade',
      'sísmica',
      'sísmico',
    ],
  },
  {
    id: 'trabalho',
    name: 'Trabalho e segurança social',
    description: 'Emprego, salários, pensões, apoios sociais e inclusão.',
    keywords: [
      'trabalhador',
      'trabalhadores',
      'trabalhadora',
      'trabalhadoras',
      'laboral',
      'laborais',
      'Código do Trabalho',
      'horário de trabalho',
      'contrato de trabalho',
      'contratos de trabalho',
      'acidentes de trabalho',
      'teletrabalho',
      'salário',
      'salários',
      'salarial',
      'salariais',
      'emprego',
      'desemprego',
      'despedimento',
      'despedimentos',
      'greve',
      'pensões',
      'pensionistas',
      'aposentação',
      'segurança social',
      'abono de família',
      'licença parental',
      'parentalidade',
      'prestação social',
      'prestações sociais',
      'pobreza',
      'cuidador informal',
      'cuidadores informais',
      'pessoas com deficiência',
      'idosos',
      'pessoas idosas',
    ],
  },
  {
    id: 'transparencia',
    name: 'Transparência e cargos políticos',
    description: 'Regras para deputados e titulares de cargos, partidos e corrupção.',
    keywords: [
      'Estatuto dos Deputados',
      'incompatibilidades',
      'conflito de interesses',
      'conflitos de interesses',
      'representação de interesses',
      'lobbying',
      'cargos políticos',
      'cargos públicos',
      'corrupção',
      'enriquecimento',
      'partidos políticos',
      'financiamento partidário',
    ],
  },
  {
    id: 'transportes',
    name: 'Transportes e obras públicas',
    description: 'Comboios, estradas, portagens, aeroportos e outras infraestruturas.',
    keywords: [
      'transporte',
      'transportes',
      'ferrovia',
      'ferroviária',
      'ferroviário',
      'ferroviárias',
      'ferroviários',
      'comboio',
      'comboios',
      'metro',
      'autoestrada',
      'autoestradas',
      'portagem',
      'portagens',
      'estrada',
      'estradas',
      'rodoviária',
      'rodoviário',
      'rodoviárias',
      'rodoviários',
      'aeroporto',
      'aeroportos',
      'TAP',
      'ligação aérea',
      'ligações aéreas',
      'trânsito',
      'TVDE',
    ],
  },
  {
    id: 'uniao-europeia',
    name: 'União Europeia',
    description: 'Assuntos europeus e a posição de Portugal na União.',
    keywords: [
      'União Europeia',
      'Conselho Europeu',
      'Comissão Europeia',
      'Parlamento Europeu',
      'fundos europeus',
      'Quadro Financeiro Plurianual',
    ],
  },
] as const satisfies readonly Theme[];

export type ThemeId = (typeof THEMES)[number]['id'];

/**
 * What an official body gives. `themes` alone: every item gets them. With `otherwise`:
 * the title chooses among `themes`, and an item whose title names none gets `otherwise`.
 */
export interface OfficialRule {
  themes: ThemeId[];
  otherwise?: ThemeId;
}

export interface CommitteeRule extends OfficialRule {
  /** `IdComissao` in the files of the XVII legislature. */
  id: string;
  /** The committee's name, as Parliament writes it. */
  name: string;
}

/** The permanent committees of the XVII legislature, in the order of their numbers. */
export const COMMITTEE_RULES: CommitteeRule[] = [
  {
    id: '8447',
    name: 'Comissão de Assuntos Constitucionais, Direitos, Liberdades e Garantias',
    themes: ['justica', 'seguranca', 'imigracao', 'direitos'],
    otherwise: 'direitos',
  },
  {
    id: '8448',
    name: 'Comissão de Negócios Estrangeiros e Comunidades Portuguesas',
    themes: ['relacoes-internacionais'],
  },
  { id: '8449', name: 'Comissão de Defesa Nacional', themes: ['defesa'] },
  { id: '8450', name: 'Comissão de Assuntos Europeus', themes: ['uniao-europeia'] },
  {
    id: '8451',
    name: 'Comissão de Orçamento, Finanças e Administração Pública',
    themes: ['impostos', 'financas'],
    otherwise: 'financas',
  },
  { id: '8452', name: 'Comissão de Economia e Coesão Territorial', themes: ['economia'] },
  { id: '8453', name: 'Comissão de Agricultura e Pescas', themes: ['agricultura'] },
  { id: '8454', name: 'Comissão de Educação e Ciência', themes: ['educacao'] },
  { id: '8455', name: 'Comissão de Saúde', themes: ['saude'] },
  { id: '8456', name: 'Comissão de Trabalho, Segurança Social e Inclusão', themes: ['trabalho'] },
  { id: '8457', name: 'Comissão de Ambiente e Energia', themes: ['ambiente'] },
  {
    id: '8458',
    name: 'Comissão de Cultura, Comunicação, Juventude e Desporto',
    themes: ['cultura'],
  },
  { id: '8459', name: 'Comissão da Reforma do Estado e Poder Local', themes: ['estado'] },
  {
    id: '8460',
    name: 'Comissão de Infraestruturas, Mobilidade e Habitação',
    themes: ['habitacao', 'transportes'],
    otherwise: 'transportes',
  },
  {
    id: '8461',
    name: 'Comissão de Transparência e Estatuto dos Deputados',
    themes: ['transparencia'],
  },
];

export interface MinistryRule extends OfficialRule {
  /**
   * The portfolio, as written after "Ministro/Ministra" or "Secretário/Secretária de
   * Estado" (and after "de Estado e", "Adjunto e"). The same portfolio keeps its theme
   * whoever holds it.
   */
  portfolio: string;
}

/** Government portfolios that receive written questions. Alphabetical. */
export const MINISTRY_RULES: MinistryRule[] = [
  { portfolio: 'Ação Social e da Inclusão', themes: ['trabalho'] },
  { portfolio: 'Administração Interna', themes: ['seguranca'] },
  { portfolio: 'Administração Local e Ordenamento do Território', themes: ['estado'] },
  { portfolio: 'Administração Pública', themes: ['financas'] },
  { portfolio: 'Agricultura e Mar', themes: ['agricultura'] },
  { portfolio: 'Agricultura e Pescas', themes: ['agricultura'] },
  { portfolio: 'Ambiente e Energia', themes: ['ambiente'] },
  { portfolio: 'Assuntos Fiscais', themes: ['impostos'] },
  { portfolio: 'Cultura, Juventude e Desporto', themes: ['cultura'] },
  { portfolio: 'Defesa Nacional', themes: ['defesa'] },
  { portfolio: 'Desporto', themes: ['cultura'] },
  { portfolio: 'Economia e da Coesão Territorial', themes: ['economia'] },
  { portfolio: 'Educação', themes: ['educacao'] },
  { portfolio: 'Educação, Ciência e Inovação', themes: ['educacao'] },
  { portfolio: 'Finanças', themes: ['impostos', 'financas'], otherwise: 'financas' },
  { portfolio: 'Florestas', themes: ['agricultura'] },
  { portfolio: 'Infraestruturas', themes: ['transportes'] },
  {
    portfolio: 'Infraestruturas e Habitação',
    themes: ['habitacao', 'transportes'],
    otherwise: 'transportes',
  },
  { portfolio: 'Justiça', themes: ['justica'] },
  { portfolio: 'Mobilidade', themes: ['transportes'] },
  { portfolio: 'Negócios Estrangeiros', themes: ['relacoes-internacionais'] },
  { portfolio: 'Negócios Estrangeiros e da Cooperação', themes: ['relacoes-internacionais'] },
  { portfolio: 'Pescas e do Mar', themes: ['agricultura'] },
  { portfolio: 'Reforma do Estado', themes: ['estado'] },
  { portfolio: 'Saúde', themes: ['saude'] },
  { portfolio: 'Segurança Social', themes: ['trabalho'] },
  { portfolio: 'Trabalho', themes: ['trabalho'] },
  { portfolio: 'Trabalho, Solidariedade e Segurança Social', themes: ['trabalho'] },
  { portfolio: 'Turismo, Comércio e Serviços', themes: ['economia'] },
];

/** How an item came to a theme. One row of the database per item and theme. */
export interface ThemeMatch {
  theme: ThemeId;
  /** The committee or ministry that gave the theme, as Parliament writes it; null when only the title did. */
  official: string | null;
  /** The published word found in the title; null when the official signal alone decided. */
  keyword: string | null;
}

/** No accents, no capitals, single spaces. */
export function foldThemeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

const escapeRegExp = (text: string) => text.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');

const THEME_PATTERNS: { theme: Theme; patterns: { keyword: string; pattern: RegExp }[] }[] =
  THEMES.map((theme) => ({
    theme,
    patterns: theme.keywords.map((keyword) => ({
      keyword,
      pattern: new RegExp(`(?<![a-z0-9])${escapeRegExp(foldThemeText(keyword))}(?![a-z0-9])`),
    })),
  }));

const THEME_BY_ID = new Map<string, Theme>(THEMES.map((theme) => [theme.id, theme]));

export function getTheme(id: string | null | undefined): Theme | undefined {
  return id ? THEME_BY_ID.get(id) : undefined;
}

/** The name to print for a stored theme id, "outros" included. */
export function themeName(id: string): string {
  return id === OTHER_THEME ? OTHER_THEME_NAME : (THEME_BY_ID.get(id)?.name ?? id);
}

/** The first published word of each theme found in the title. */
export function matchThemeKeywords(title: string | null | undefined): Map<ThemeId, string> {
  const found = new Map<ThemeId, string>();
  if (!title) return found;
  const text = foldThemeText(title);
  for (const { theme, patterns } of THEME_PATTERNS) {
    const hit = patterns.find(({ pattern }) => pattern.test(text));
    if (hit) found.set(theme.id as ThemeId, hit.keyword);
  }
  return found;
}

const COMMITTEE_BY_ID = new Map(COMMITTEE_RULES.map((rule) => [rule.id, rule]));
const COMMITTEE_BY_NAME = new Map(COMMITTEE_RULES.map((rule) => [foldThemeText(rule.name), rule]));
const MINISTRY_BY_PORTFOLIO = new Map(
  MINISTRY_RULES.map((rule) => [foldThemeText(rule.portfolio), rule])
);

/** The rule of a committee, found by its number and, failing that, by its exact name. */
export function findCommitteeRule(committee: {
  id?: string | null;
  name?: string | null;
}): CommitteeRule | undefined {
  return (
    (committee.id ? COMMITTEE_BY_ID.get(String(committee.id).trim()) : undefined) ??
    (committee.name ? COMMITTEE_BY_NAME.get(foldThemeText(committee.name)) : undefined)
  );
}

const OFFICE_PREFIX =
  /^(ministr[oa]|secretari[oa] de estado)( de estado e)?( adjunt[oa] e)? d[aeo]s? /;

/** "Ministro de Estado e das Finanças" is the portfolio "Finanças". */
export function findMinistryRule(entity: string | null | undefined): MinistryRule | undefined {
  if (!entity) return undefined;
  const folded = foldThemeText(entity);
  if (!OFFICE_PREFIX.test(folded)) return undefined;
  return MINISTRY_BY_PORTFOLIO.get(folded.replace(OFFICE_PREFIX, ''));
}

export interface ThemeSignals {
  title?: string | null;
  /** Committees the item was sent to. For an initiative, the competent ones. */
  committees?: { id?: string | null; name?: string | null }[];
  /** Who a question was addressed to. */
  entities?: (string | null | undefined)[];
  /** Themes of the initiatives a diploma or agenda item is about; they carry over. */
  inherited?: ThemeMatch[];
  /**
   * A committee meeting has no title of its own, so it takes every theme of its
   * committee instead of letting words choose.
   */
  allOfficialThemes?: boolean;
}

/**
 * The themes of one item, in the order of `THEMES`. Empty when nothing applies:
 * the caller records it as `OTHER_THEME`.
 */
export function classifyThemes(signals: ThemeSignals): ThemeMatch[] {
  const keywords = signals.allOfficialThemes
    ? new Map<ThemeId, string>()
    : matchThemeKeywords(signals.title);
  const matches = new Map<ThemeId, ThemeMatch>();

  const addOfficial = (theme: ThemeId, official: string, keyword: string | null) => {
    const current = matches.get(theme);
    if (!current) matches.set(theme, { theme, official, keyword });
    else if (!current.official) matches.set(theme, { ...current, official });
  };

  const applyRule = (rule: OfficialRule, official: string) => {
    if (!rule.otherwise || signals.allOfficialThemes) {
      for (const theme of rule.themes) addOfficial(theme, official, keywords.get(theme) ?? null);
      return;
    }
    const chosen = rule.themes.filter((theme) => keywords.has(theme));
    if (chosen.length === 0) addOfficial(rule.otherwise, official, null);
    for (const theme of chosen) addOfficial(theme, official, keywords.get(theme) ?? null);
  };

  for (const committee of signals.committees ?? []) {
    const rule = findCommitteeRule(committee);
    if (rule) applyRule(rule, rule.name);
  }
  for (const entity of signals.entities ?? []) {
    const rule = findMinistryRule(entity);
    if (rule && entity) applyRule(rule, entity.replace(/\s+/g, ' ').trim());
  }
  for (const inherited of signals.inherited ?? []) {
    if (!matches.has(inherited.theme)) matches.set(inherited.theme, { ...inherited });
  }
  for (const [theme, keyword] of keywords) {
    const current = matches.get(theme);
    if (!current) matches.set(theme, { theme, official: null, keyword });
    else if (!current.keyword) matches.set(theme, { ...current, keyword });
  }

  return THEMES.map((theme) => matches.get(theme.id)).filter(
    (match): match is ThemeMatch => match !== undefined
  );
}
