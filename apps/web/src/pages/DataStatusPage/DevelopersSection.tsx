import { Section } from '@/components/layout';
import { MAX_ROWS, MCP_URL, TOOLS, toolSummary } from '@/mcp/catalog';

const RULES = [
  'Só de leitura: nenhuma ferramenta altera dados.',
  'Cada resposta traz a fonte oficial, o âmbito, a data dos dados e a ligação à página do site onde podes confirmar.',
  'As votações vêm por grupo parlamentar. Nunca são atribuídas a um deputado, porque o Parlamento não publica votos individuais.',
  'Não há avaliações nem classificações de deputados ou partidos, nem percentagens de concordância, e cada ferramenta diz ao assistente para não as calcular.',
  'O que falta vem como «sem dados», nunca como zero.',
  'Dos deputados, só dados parlamentares públicos: nome, grupo parlamentar, círculo eleitoral, mandato e presenças em plenário. Sem data de nascimento, contactos ou família.',
  `Cada pedido devolve no máximo ${MAX_ROWS} resultados.`,
  'Sem conta e sem cookies. O site não regista o texto do que é perguntado.',
];

/** Where an AI assistant can read the same official data, and under which rules. */
export function DevelopersSection() {
  return (
    <Section
      id="programadores"
      title="Para programadores e assistentes de IA"
      note="Os mesmos dados oficiais que vês no site, num formato que um assistente de IA consegue ler para te responder com a ligação à página. Um assistente pode enganar-se: confirma sempre na página que ele indicar."
    >
      <dl className="grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="font-semibold text-neutral-10">
            Servidor MCP (Model Context Protocol), por HTTP
          </dt>
          <dd className="mt-0.5 break-all font-mono" data-testid="mcp-endpoint">
            {MCP_URL}
          </dd>
        </div>
        <div>
          <dt className="font-semibold text-neutral-10">
            Resumo do site para modelos de linguagem
          </dt>
          <dd className="mt-0.5">
            <a href="/llms.txt" className="link inline-flex min-h-11 items-center font-mono">
              /llms.txt
            </a>
          </dd>
        </div>
        <div>
          <dt className="font-semibold text-neutral-10">
            Feeds Atom de votações, temas, leis, vetos, perguntas e deputados
          </dt>
          <dd className="mt-0.5">
            <a
              href="/feeds/index.json"
              className="link inline-flex min-h-11 items-center break-all font-mono"
            >
              /feeds/index.json
            </a>
          </dd>
        </div>
      </dl>

      <p className="mt-2 max-w-[75ch] text-sm">
        Para o usares, junta o endereço acima ao teu assistente como servidor MCP remoto. Não pede
        conta nem chave.
      </p>

      <h3 className="mt-6 font-bold text-lg">Ferramentas</h3>
      <p className="mt-1 text-neutral-10 text-sm">
        Pela ordem em que o servidor as apresenta. Todas dizem respeito à XVII Legislatura.
      </p>
      <ul
        className="mt-2 divide-y divide-neutral-5 border-neutral-5 border-b"
        data-testid="mcp-tools"
      >
        {TOOLS.map((tool) => (
          <li key={tool.name} className="py-3">
            <p className="break-all font-mono font-semibold text-sm">{tool.name}</p>
            <p className="mt-0.5 max-w-[75ch] text-sm">{toolSummary(tool)}</p>
          </li>
        ))}
      </ul>

      <div className="mt-6 border-2 border-neutral-12 bg-neutral-2 p-4 text-sm">
        <h3 className="font-bold text-base">Regras</h3>
        <ul className="mt-2 max-w-[75ch] list-disc space-y-1 pl-5">
          {RULES.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
      </div>
    </Section>
  );
}
