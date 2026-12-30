/**
 * What the MCP endpoint offers: its identity, its rules and the definition of each tool.
 * Data only, with no imports, so the page that documents the endpoint can list the same tools
 * the endpoint serves. The code that answers each tool is in `tools.ts`.
 */

export const SITE_URL = 'https://debaixo-dolho.vercel.app';
export const MCP_PATH = '/api/mcp';
export const MCP_URL = `${SITE_URL}${MCP_PATH}`;

export const SERVER_INFO = { name: 'debaixo-dolho', title: "Debaixo d'olho", version: '1.0.0' };

/** Must match `CURRENT_LEGISLATURE` in the shared package; a test compares them. */
export const LEGISLATURE = 17;
export const LEGISLATURE_LABEL = 'XVII Legislatura';

export const NO_DATA = 'sem dados';
export const MAX_ROWS = 30;
export const DEFAULT_ROWS = 10;
export const MAX_PAGE = 200;

/** The rules of the site, as each tool repeats them to the model that reads its description. */
export const RULES =
  'Regras: dá apenas os factos devolvidos, com a fonte, o âmbito, a data dos dados e o url. ' +
  'As votações são registadas por grupo parlamentar: nunca atribuas um voto a um deputado. ' +
  'Não calcules notas, pontuações, classificações, percentagens de concordância nem vencedores, ' +
  'e não ordenes deputados ou partidos do melhor para o pior. ' +
  'Quando um campo vem como «sem dados», diz «sem dados»: nunca o troques por zero nem o estimes.';

export const INSTRUCTIONS =
  "Debaixo d'olho mostra o que faz cada deputado da Assembleia da República, com dados oficiais " +
  `do Parlamento português (${LEGISLATURE_LABEL}). Só leitura. ${RULES} ` +
  'Cada resposta traz o url da página do site onde a pessoa pode confirmar o que leu.';

export type ParamSchema =
  | {
      type: 'string';
      description: string;
      minLength?: number;
      maxLength: number;
      pattern?: string;
      enum?: readonly string[];
    }
  | { type: 'integer'; description: string; minimum: number; maximum: number; default?: number };

export interface InputSchema {
  type: 'object';
  properties: Record<string, ParamSchema>;
  required?: readonly string[];
  additionalProperties: false;
}

export interface ToolDefinition {
  name: string;
  title: string;
  description: string;
  inputSchema: InputSchema;
  annotations: {
    readOnlyHint: true;
    destructiveHint: false;
    idempotentHint: true;
    openWorldHint: false;
  };
}

const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const;

const DATE_PATTERN = '^[0-9]{4}-[0-9]{2}-[0-9]{2}$';
/** Identifiers as Parliament and the database write them: digits, letters, hyphens. */
const ID_PATTERN = '^[A-Za-z0-9_-]{1,64}$';
const UUID_PATTERN =
  '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';

const limite: ParamSchema = {
  type: 'integer',
  description: `Quantos resultados, de 1 a ${MAX_ROWS}.`,
  minimum: 1,
  maximum: MAX_ROWS,
  default: DEFAULT_ROWS,
};

const pagina: ParamSchema = {
  type: 'integer',
  description: 'Página de resultados, a começar em 1. Usa-a quando a resposta traz «ha_mais».',
  minimum: 1,
  maximum: MAX_PAGE,
  default: 1,
};

function texto(where: string): ParamSchema {
  return {
    type: 'string',
    description: `Palavras a procurar ${where}, com ou sem acentos.`,
    minLength: 2,
    maxLength: 100,
  };
}

function tool(
  name: string,
  title: string,
  description: string,
  properties: Record<string, ParamSchema> = {},
  required: readonly string[] = []
): ToolDefinition {
  return {
    name,
    title,
    description: `${description} ${RULES}`,
    inputSchema: {
      type: 'object',
      properties,
      ...(required.length > 0 ? { required } : {}),
      additionalProperties: false,
    },
    annotations: READ_ONLY,
  };
}

/** What a tool does, without the rules every description ends with. */
export function toolSummary(definition: ToolDefinition): string {
  return definition.description.replace(RULES, '').trim();
}

/** In a fixed order, as the specification asks, so that clients can cache the list. */
export const TOOLS: readonly ToolDefinition[] = [
  tool(
    'procurar_iniciativas',
    'Procurar iniciativas',
    `Procura iniciativas legislativas da ${LEGISLATURE_LABEL} (projetos e propostas de lei, projetos de resolução e outras) pelo título. Sem texto, devolve as mais recentes.`,
    { texto: texto('no título'), limite, pagina }
  ),
  tool(
    'obter_iniciativa',
    'Obter uma iniciativa',
    'Devolve uma iniciativa, os deputados que a assinam e as suas votações, cada uma com a posição de cada grupo parlamentar.',
    {
      id: {
        type: 'string',
        description: 'O «id» da iniciativa, como vem em procurar_iniciativas.',
        maxLength: 64,
        pattern: ID_PATTERN,
      },
    },
    ['id']
  ),
  tool(
    'procurar_votacoes',
    'Procurar votações',
    `Procura votações em plenário da ${LEGISLATURE_LABEL}, pelo título da iniciativa votada ou pelo dia. Sem filtros, devolve as mais recentes.`,
    {
      texto: texto('no título da iniciativa votada'),
      data: {
        type: 'string',
        description: 'Dia da votação, no formato AAAA-MM-DD.',
        maxLength: 10,
        pattern: DATE_PATTERN,
      },
      limite,
      pagina,
    }
  ),
  tool(
    'obter_votacao',
    'Obter uma votação',
    'Devolve uma votação: o resultado e a posição de cada grupo parlamentar (a favor, contra, abstenção).',
    {
      id: {
        type: 'string',
        description: 'O «id» da votação, como vem em procurar_votacoes ou obter_iniciativa.',
        maxLength: 64,
        pattern: ID_PATTERN,
      },
    },
    ['id']
  ),
  tool(
    'procurar_deputados',
    'Procurar deputados',
    'Procura deputados em funções pelo nome, pelo círculo eleitoral ou pelo grupo parlamentar. A lista vem por ordem alfabética.',
    {
      nome: texto('no nome do deputado'),
      circulo: {
        type: 'string',
        description: 'Círculo eleitoral, por exemplo «Braga» ou «Fora da Europa».',
        minLength: 2,
        maxLength: 60,
      },
      grupo: {
        type: 'string',
        description: 'Sigla do grupo parlamentar, tal como o Parlamento a escreve.',
        minLength: 1,
        maxLength: 20,
      },
      limite,
      pagina,
    }
  ),
  tool(
    'obter_deputado',
    'Obter um deputado',
    'Devolve os dados parlamentares públicos de um deputado: nome, grupo parlamentar, círculo eleitoral, mandato e contagem de presenças nas reuniões plenárias. Não inclui data de nascimento, contactos nem família, e não inclui votos individuais, que o Parlamento não publica.',
    {
      id: {
        type: 'string',
        description: 'O «id» do deputado, como vem em procurar_deputados.',
        maxLength: 36,
        pattern: UUID_PATTERN,
      },
    },
    ['id']
  ),
  tool(
    'agenda',
    'Agenda parlamentar',
    'Devolve os eventos da agenda do Parlamento entre dois dias, do mais próximo para o mais distante. Sem datas, começa hoje (hora de Lisboa).',
    {
      desde: {
        type: 'string',
        description: 'Primeiro dia, no formato AAAA-MM-DD. Por omissão, hoje.',
        maxLength: 10,
        pattern: DATE_PATTERN,
      },
      ate: {
        type: 'string',
        description: 'Último dia, no formato AAAA-MM-DD.',
        maxLength: 10,
        pattern: DATE_PATTERN,
      },
      limite,
      pagina,
    }
  ),
  tool(
    'diplomas',
    'Diplomas aprovados',
    `Devolve os diplomas aprovados pela Assembleia na ${LEGISLATURE_LABEL} (leis, resoluções e outros), do mais recente para o mais antigo, com a publicação em Diário da República quando existe.`,
    {
      estado: {
        type: 'string',
        description:
          '«publicado»: já saiu em Diário da República. «por_publicar»: aprovado, ainda sem publicação.',
        maxLength: 12,
        enum: ['publicado', 'por_publicar'],
      },
      limite,
      pagina,
    }
  ),
  tool(
    'perguntas_ao_governo',
    'Perguntas ao Governo',
    `Devolve perguntas escritas dos deputados ao Governo na ${LEGISLATURE_LABEL}, da mais recente para a mais antiga, com o destinatário, o prazo e a data da resposta quando existe.`,
    { texto: texto('no assunto, no destinatário ou nos autores'), limite, pagina }
  ),
  tool(
    'peticoes',
    'Petições',
    `Devolve petições entregues à Assembleia na ${LEGISLATURE_LABEL}, da mais recente para a mais antiga, com o estado e o número de assinaturas. Não inclui o nome de quem as entregou.`,
    { texto: texto('no assunto'), limite, pagina }
  ),
  tool(
    'estado_dos_dados',
    'Estado dos dados',
    'Devolve quando foi verificado cada conjunto de dados do Parlamento, quantos registos o site guarda e o que falta, como na página /dados.'
  ),
];
