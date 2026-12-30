import { ExternalLink, Rss } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CURRENT_LEGISLATURE_LABEL, OTHER_THEME, OTHER_THEME_NAME, THEMES } from 'shared';
import { LegislatureBadge } from '@/components/LegislatureBadge';
import { SelectField } from '@/components/ListPage';
import { Page, PageHeader, Section } from '@/components/layout';
import { REPOSITORY_URL } from '@/components/layout/siteMap';
import { SEO } from '@/components/SEO';
import { MAX_SEARCH_LENGTH, MIN_SEARCH_LENGTH } from '@/lib/feeds/routes';
import { STATIC_PAGES } from '@/lib/share/previews';
import { PARLIAMENT_OPEN_DATA_URL } from '@/services/dataStatus/dataStatus';
import { useGovernmentQuestionsSummary } from '@/services/questions';
import { useThemeCounts } from '@/services/themes';
import { CopyButton } from './CopyButton';
import {
  buildFixedFeedUrl,
  buildMinistryFeedUrl,
  buildSearchFeedUrl,
  buildThemeFeedUrl,
  CITATION_TEMPLATE,
  FIXED_FEEDS,
  JOURNALIST_QUESTIONS,
  sortMinistryNames,
} from './feedAddress';

const LICENSE_URL = `${REPOSITORY_URL}/blob/main/LICENSE`;
const ISSUES_NEW_URL = `${REPOSITORY_URL}/issues/new`;

const THEME_OPTIONS = [
  ...THEMES.map((theme) => ({ value: theme.id as string, label: theme.name as string })),
  { value: OTHER_THEME, label: OTHER_THEME_NAME },
];

const DEFAULT_THEME_ID = THEME_OPTIONS[0]?.value ?? OTHER_THEME;

function FeedAddressBox({
  url,
  copySubject,
  urlTestId,
  copyTestId,
}: {
  url: string;
  copySubject: string;
  urlTestId?: string;
  copyTestId?: string;
}) {
  return (
    <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p
        data-testid={urlTestId}
        className="min-w-0 flex-1 break-all border border-neutral-5 bg-neutral-2 px-3 py-2 font-mono text-sm"
      >
        {url}
      </p>
      <div className="shrink-0">
        <CopyButton
          kind="feed"
          text={url}
          label="Copiar endereço"
          subject={copySubject}
          testId={copyTestId}
        />
      </div>
    </div>
  );
}

export function JournalistsPage() {
  const [selectedTheme, setSelectedTheme] = useState<string>(DEFAULT_THEME_ID);
  const [selectedMinistry, setSelectedMinistry] = useState<string>('');
  const [searchInput, setSearchInput] = useState<string>('');

  const { data: themeCounts } = useThemeCounts();
  const {
    data: questionsSummary,
    isLoading: ministriesLoading,
    isError: ministriesError,
  } = useGovernmentQuestionsSummary();

  const ministryNames = useMemo(
    () => sortMinistryNames((questionsSummary?.summary.byMinistry ?? []).map((m) => m.entityName)),
    [questionsSummary]
  );

  const ministriesUnavailable =
    !ministriesLoading &&
    (ministriesError || questionsSummary?.isUnavailable || ministryNames.length === 0);

  const activeMinistry =
    selectedMinistry && ministryNames.includes(selectedMinistry)
      ? selectedMinistry
      : (ministryNames[0] ?? '');

  const ministryOptions = useMemo(
    () => ministryNames.map((name) => ({ value: name, label: name })),
    [ministryNames]
  );

  const themeFeedUrl = useMemo(() => buildThemeFeedUrl(selectedTheme), [selectedTheme]);
  const ministryFeedUrl = useMemo(
    () => (activeMinistry ? buildMinistryFeedUrl(activeMinistry) : null),
    [activeMinistry]
  );
  const searchResult = useMemo(() => buildSearchFeedUrl(searchInput), [searchInput]);

  const selectedThemeName =
    THEME_OPTIONS.find((option) => option.value === selectedTheme)?.label ?? selectedTheme;

  const searchErrorMessage =
    searchResult.status === 'too-short'
      ? `Escreve pelo menos ${MIN_SEARCH_LENGTH} caracteres (sem contar espaços extra).`
      : searchResult.status === 'too-long'
        ? `Usa no máximo ${MAX_SEARCH_LENGTH} caracteres (sem contar espaços extra).`
        : searchResult.status === 'invalid-chars'
          ? 'Retira caracteres de controlo do texto.'
          : null;

  return (
    <>
      <SEO {...STATIC_PAGES['/jornalistas']} url="/jornalistas" />
      <Page
        cover={
          <PageHeader
            title="Para jornalistas"
            aside={<LegislatureBadge className="font-semibold text-base" />}
            description="O que o site consegue responder hoje, como seguir um assunto sem voltar à página, como citar cada número e o que deves confirmar antes de publicar."
          />
        }
      >
        <nav aria-label="Secções desta página" className="mb-10">
          <ul className="type-narrow flex flex-wrap gap-x-5 gap-y-2 font-semibold text-base">
            <li>
              <a href="#o-que-podes-encontrar" className="link inline-flex min-h-11 items-center">
                O que podes encontrar
              </a>
            </li>
            <li>
              <a href="#seguir-um-assunto" className="link inline-flex min-h-11 items-center">
                Seguir um assunto
              </a>
            </li>
            <li>
              <a href="#citar" className="link inline-flex min-h-11 items-center">
                Citar
              </a>
            </li>
            <li>
              <a href="#antes-de-publicares" className="link inline-flex min-h-11 items-center">
                Antes de publicares
              </a>
            </li>
            <li>
              <a href="#quem-faz-isto" className="link inline-flex min-h-11 items-center">
                Quem faz isto
              </a>
            </li>
          </ul>
        </nav>

        <div className="space-y-14">
          {/* 1. O que podes encontrar */}
          <Section
            id="o-que-podes-encontrar"
            title="O que podes encontrar"
            note="Exemplos concretos que o site já responde hoje, ordenados por tipo de registo parlamentar. Cada ligação abre a lista já filtrada; quando há um exemplo de tema, usa-se o primeiro por ordem alfabética."
          >
            <ul
              className="divide-y divide-neutral-5 border-neutral-5 border-b"
              data-testid="journalist-questions"
            >
              {JOURNALIST_QUESTIONS.map((item) => (
                <li key={item.id} className="py-4">
                  <Link
                    to={item.to}
                    className="link inline-block min-h-11 py-1 font-bold text-lg leading-snug [overflow-wrap:anywhere]"
                  >
                    {item.question}
                  </Link>
                  <p className="mt-1 max-w-[75ch] text-neutral-10 text-sm">{item.detail}</p>
                  <p className="mt-1 break-all font-mono text-neutral-10 text-xs">{item.to}</p>
                </li>
              ))}
            </ul>
          </Section>

          {/* 2. Seguir um assunto */}
          <Section
            id="seguir-um-assunto"
            title="Seguir um assunto"
            note="O site publica feeds Atom que podes colar em qualquer leitor de notícias (como NetNewsWire, Feedly, Inoreader ou Thunderbird) para receber novos registos oficiais automaticamente. Os endereços montados nesta página são construídos apenas no teu navegador e nunca são enviados a ferramentas de medição ou de erro."
          >
            <div className="space-y-8">
              <div>
                <h3 className="font-bold text-lg">Feeds prontos</h3>
                <p className="mt-1 max-w-[75ch] text-neutral-10 text-sm">
                  Podes copiar um destes endereços diretamente, ou consultar o{' '}
                  <a
                    href="/feeds/index.json"
                    className="link inline-flex min-h-11 items-center font-mono"
                  >
                    catálogo completo em JSON (/feeds/index.json)
                  </a>
                  .
                </p>

                <ul className="mt-3 divide-y divide-neutral-5 border-neutral-5 border-b">
                  {FIXED_FEEDS.map((feed) => {
                    const url = buildFixedFeedUrl(feed.kind);
                    return (
                      <li key={feed.kind} className="py-4">
                        <p className="flex items-center gap-2 font-bold text-base">
                          <Rss className="size-4 shrink-0" aria-hidden="true" />
                          <span>{feed.title}</span>
                        </p>
                        <p className="mt-1 max-w-[75ch] text-neutral-10 text-sm">
                          {feed.description}
                        </p>
                        <FeedAddressBox
                          url={url}
                          copySubject={`feed ${feed.title}`}
                          urlTestId={`fixed-feed-url-${feed.kind}`}
                          copyTestId={`fixed-feed-copy-${feed.kind}`}
                        />
                      </li>
                    );
                  })}

                  <li className="py-4">
                    <p className="flex items-center gap-2 font-bold text-base">
                      <Rss className="size-4 shrink-0" aria-hidden="true" />
                      <span>Iniciativas de um deputado</span>
                    </p>
                    <p className="mt-1 max-w-[75ch] text-neutral-10 text-sm">
                      Cada deputado tem o seu próprio feed de iniciativas legislativas na{' '}
                      {CURRENT_LEGISLATURE_LABEL} (
                      <code className="break-all font-mono text-xs">
                        /feeds/deputado/&lt;id&gt;/iniciativas
                      </code>
                      ). Para obteres o endereço exato, abre a página do deputado a partir da{' '}
                      <Link to="/lista" className="link">
                        lista de deputados
                      </Link>{' '}
                      e copia a ligação «Seguir num leitor de notícias (Atom)» no fundo das
                      iniciativas.
                    </p>
                  </li>
                </ul>
              </div>

              <div className="space-y-6">
                <div>
                  <h3 className="font-bold text-lg">Montar um endereço de feed</h3>
                  <p className="mt-1 max-w-[75ch] text-neutral-10 text-sm">
                    Escolhe um tema, um ministério ou palavras de um título para gerar o endereço
                    Atom pronto a colar no teu leitor.
                  </p>
                </div>

                {/* Theme feed builder */}
                <div className="border-2 border-neutral-12 p-4" data-testid="theme-feed-builder">
                  <h4 className="font-bold text-base">Votações e iniciativas de um tema</h4>
                  <p className="mt-1 max-w-[75ch] text-neutral-10 text-sm">
                    Acompanha votações em plenário e iniciativas classificadas num tema publicado.
                  </p>
                  <div className="mt-4 max-w-xl">
                    <SelectField
                      id="journalist-theme-feed"
                      label="Tema"
                      value={selectedTheme}
                      onChange={setSelectedTheme}
                      options={THEME_OPTIONS}
                      hint={
                        themeCounts === null
                          ? 'Temas por ordem alfabética (classificação ainda sem dados publicados).'
                          : 'Temas por ordem alfabética, com «Outros / sem tema atribuído» no fim.'
                      }
                    />
                  </div>
                  {themeFeedUrl && (
                    <FeedAddressBox
                      url={themeFeedUrl}
                      copySubject={`feed do tema ${selectedThemeName}`}
                      urlTestId="theme-feed-url"
                      copyTestId="theme-feed-copy"
                    />
                  )}
                </div>

                {/* Ministry overdue questions feed builder */}
                <div className="border-2 border-neutral-12 p-4" data-testid="ministry-feed-builder">
                  <h4 className="font-bold text-base">
                    Perguntas a um ministério com prazo ultrapassado
                  </h4>
                  <p className="mt-1 max-w-[75ch] text-neutral-10 text-sm">
                    Acompanha perguntas escritas dirigidas a uma entidade do Governo sem resposta
                    depois do prazo de 30 dias (ou prazo prorrogado).
                  </p>

                  {ministriesLoading && (
                    <p role="status" className="mt-4 text-neutral-10 text-sm">
                      A carregar lista de ministérios…
                    </p>
                  )}

                  {ministriesUnavailable && (
                    <p
                      data-testid="ministry-feed-unavailable"
                      className="mt-4 text-neutral-10 text-sm"
                    >
                      <strong className="font-semibold text-neutral-12">sem dados</strong> — a lista
                      de ministérios das perguntas ao Governo não está disponível neste momento.
                    </p>
                  )}

                  {!ministriesLoading && !ministriesUnavailable && (
                    <>
                      <div className="mt-4 max-w-xl">
                        <SelectField
                          id="journalist-ministry-feed"
                          label="Ministério ou entidade do Governo"
                          value={activeMinistry}
                          onChange={setSelectedMinistry}
                          options={ministryOptions}
                          hint="Entidades por ordem alfabética."
                        />
                      </div>
                      {ministryFeedUrl && (
                        <FeedAddressBox
                          url={ministryFeedUrl}
                          copySubject={`feed de perguntas em atraso para ${activeMinistry}`}
                          urlTestId="ministry-feed-url"
                          copyTestId="ministry-feed-copy"
                        />
                      )}
                    </>
                  )}
                </div>

                {/* Word search feed builder */}
                <div className="border-2 border-neutral-12 p-4" data-testid="search-feed-builder">
                  <h4 className="font-bold text-base">Palavras no título</h4>
                  <p className="mt-1 max-w-[75ch] text-neutral-10 text-sm">
                    Acompanha votações, iniciativas, petições e perguntas ao Governo cujos títulos
                    contêm as palavras que indicares, sem distinguir acentos.
                  </p>

                  <div className="mt-4 max-w-xl">
                    <label
                      htmlFor="journalist-search-feed"
                      className="mb-1 block font-semibold text-sm"
                    >
                      Palavras a procurar
                    </label>
                    <input
                      id="journalist-search-feed"
                      type="text"
                      autoComplete="off"
                      value={searchInput}
                      onChange={(event) => setSearchInput(event.target.value)}
                      aria-invalid={searchErrorMessage ? true : undefined}
                      aria-describedby={
                        searchErrorMessage
                          ? 'journalist-search-feed-hint journalist-search-feed-error'
                          : 'journalist-search-feed-hint'
                      }
                      className={searchErrorMessage ? 'field border-danger-9' : 'field'}
                    />
                    <p id="journalist-search-feed-hint" className="mt-1 text-neutral-10 text-sm">
                      Entre {MIN_SEARCH_LENGTH} e {MAX_SEARCH_LENGTH} caracteres. O endereço é
                      gerado no teu navegador e o que escreves não é registado.
                    </p>
                    {searchErrorMessage && (
                      <p
                        id="journalist-search-feed-error"
                        role="alert"
                        className="mt-1 font-semibold text-danger-9 text-sm"
                      >
                        {searchErrorMessage}
                      </p>
                    )}
                  </div>

                  {searchResult.status === 'valid' ? (
                    <FeedAddressBox
                      url={searchResult.url}
                      copySubject="feed de pesquisa por palavras"
                      urlTestId="search-feed-url"
                      copyTestId="search-feed-copy"
                    />
                  ) : (
                    <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-neutral-10 text-sm">
                        Escreve entre {MIN_SEARCH_LENGTH} e {MAX_SEARCH_LENGTH} caracteres para
                        gerar o endereço.
                      </p>
                      <div className="shrink-0">
                        <CopyButton
                          kind="feed"
                          text=""
                          label="Copiar endereço"
                          subject="feed de pesquisa por palavras"
                          disabled
                          testId="search-feed-copy"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </Section>

          {/* 3. Citar */}
          <Section
            id="citar"
            title="Citar"
            note="Indica sempre a fonte oficial (Assembleia da República), a página do Debaixo d'olho onde o facto pode ser confirmado e a data dos dados."
          >
            <div className="space-y-8">
              <div>
                <h3 className="font-bold text-lg">Texto pronto a citar</h3>
                <p className="mt-1 max-w-[75ch] text-neutral-10 text-sm">
                  O nome do site escreve-se <strong>«Debaixo d&apos;olho»</strong>. Substitui{' '}
                  <code className="font-mono text-xs">&lt;página&gt;</code> pelo endereço do registo
                  e <code className="font-mono text-xs">&lt;data&gt;</code> pela data indicada junto
                  ao número ou em{' '}
                  <Link to="/dados" className="link">
                    Estado dos dados
                  </Link>
                  .
                </p>
                <div className="mt-3 border-2 border-neutral-12 bg-neutral-2 p-4">
                  <p
                    data-testid="citation-text"
                    className="max-w-[75ch] break-words text-base leading-relaxed"
                  >
                    {CITATION_TEMPLATE}
                  </p>
                  <div className="mt-4">
                    <CopyButton
                      kind="citação"
                      text={CITATION_TEMPLATE}
                      label="Copiar citação"
                      subject="texto de citação"
                      testId="citation-copy"
                    />
                  </div>
                </div>
              </div>

              <div>
                <h3 className="font-bold text-lg">Como ligar uma página</h3>
                <ul className="mt-2 max-w-[75ch] list-[square] space-y-2 pl-5 text-base">
                  <li>
                    Cada votação, iniciativa, diploma, petição, deputado, partido, círculo eleitoral
                    e tema tem um endereço próprio que podes ligar diretamente num artigo.
                  </li>
                  <li>
                    Os filtros das listas (como estado, resultado, tema ou entidade) ficam no
                    próprio endereço da página — basta copiar o endereço da barra do navegador para
                    ligar a uma vista filtrada.
                  </li>
                  <li>
                    Em cada registo encontras também a ligação direta ao documento oficial em{' '}
                    <code className="font-mono text-xs">parlamento.pt</code>.
                  </li>
                </ul>
              </div>

              <div>
                <h3 className="font-bold text-lg">Onde há descarregamento em CSV</h3>
                <p className="mt-1 max-w-[75ch] text-neutral-10 text-sm">
                  Todos os CSV são gerados no navegador em UTF-8 com BOM, separador ponto e vírgula
                  (<code className="font-mono text-xs">;</code>) e datas em formato ISO.
                </p>
                <ul className="mt-3 divide-y divide-neutral-5 border-neutral-5 border-b">
                  <li className="py-3">
                    <Link
                      to="/dados#descarregar"
                      className="link inline-flex min-h-11 items-center font-bold text-base"
                    >
                      Estado dos dados — secção «Descarregar»
                    </Link>
                    <p className="max-w-[75ch] text-neutral-10 text-sm">
                      Todas as tabelas públicas da base de dados (deputados, partidos, círculos,
                      iniciativas, votações, reuniões plenárias, presenças em plenário, biografias,
                      cargos, histórico de partidos, histórico de mandatos e estado de
                      sincronização).
                    </p>
                  </li>
                  <li className="py-3">
                    <Link
                      to="/votacoes"
                      className="link inline-flex min-h-11 items-center font-bold text-base"
                    >
                      Votações
                    </Link>
                    <p className="max-w-[75ch] text-neutral-10 text-sm">
                      Descarrega em CSV apenas as votações que correspondem aos filtros escolhidos
                      na página.
                    </p>
                  </li>
                </ul>
              </div>

              <div className="border-2 border-neutral-12 bg-neutral-2 p-4 text-sm">
                <h3 className="font-bold text-base">Licenças</h3>
                <p className="mt-2 max-w-[75ch]">
                  <strong>Dados parlamentares:</strong> os dados provêm dos{' '}
                  <a
                    href={PARLIAMENT_OPEN_DATA_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="link"
                  >
                    Dados Abertos da Assembleia da República
                    <ExternalLink className="ml-1 inline size-3.5" aria-hidden="true" />
                    <span className="sr-only"> (abre noutro separador)</span>
                  </a>{' '}
                  e das páginas públicas de parlamento.pt. A sua reutilização segue os termos da
                  Assembleia da República, devendo citar sempre a fonte oficial.
                </p>
                <p className="mt-2 max-w-[75ch]">
                  <strong>Código e estrutura do Debaixo d&apos;olho:</strong> distribuídos sob{' '}
                  <a href={LICENSE_URL} target="_blank" rel="noopener noreferrer" className="link">
                    Licença MIT
                    <ExternalLink className="ml-1 inline size-3.5" aria-hidden="true" />
                    <span className="sr-only"> (abre noutro separador)</span>
                  </a>
                  , conforme o ficheiro <code className="font-mono text-xs">LICENSE</code> do
                  repositório.
                </p>
              </div>
            </div>
          </Section>

          {/* 4. Antes de publicares */}
          <Section
            id="antes-de-publicares"
            title="Antes de publicares"
            note="Limites dos dados que deves ter em conta para evitar erros de leitura. A explicação completa está em Metodologia e em Estado dos dados."
          >
            <ul className="max-w-[75ch] list-[square] space-y-3 pl-5 text-base">
              <li>
                <strong>Votações são por grupo parlamentar.</strong> O Parlamento publica o sentido
                de voto de cada grupo parlamentar, não o voto individual de cada deputado (o voto
                individual só é público nas votações nominais, que são raras). Nunca atribuas o voto
                do grupo a um deputado em particular.
              </li>
              <li>
                <strong>Presenças são só em plenário.</strong> A percentagem de presenças conta
                reuniões plenárias em que o deputado esteve presente ou em missão parlamentar. Não
                mede trabalho em comissões, trabalho no círculo nem o motivo das faltas.
              </li>
              <li>
                <strong>Datas e âmbito.</strong> Os números dizem respeito à{' '}
                {CURRENT_LEGISLATURE_LABEL} e são atualizados diariamente a partir das fontes
                oficiais. Verifica sempre a data indicada junto ao registo e eventuais atrasos ou
                lacunas em{' '}
                <Link to="/dados" className="link">
                  Estado dos dados
                </Link>
                .
              </li>
              <li>
                <strong>«sem dados» não é zero.</strong> Quando um valor falta nas fontes oficiais
                ou ainda não foi recolhido, o site escreve «sem dados». Nunca o substituas por zero
                nem por uma estimativa.
              </li>
              <li>
                <strong>Sem notas, rankings nem estimativas.</strong> O site não dá notas nem ordena
                deputados ou partidos do melhor para o pior. As intervenções em debates só existem
                por partido (não dividimos esse total pelos deputados), e os totais de iniciativas
                por partido ou círculo somam coautorias, podendo contar a mesma iniciativa mais de
                uma vez.
              </li>
              <li>
                <strong>Confirma sempre no registo oficial.</strong> O Debaixo d&apos;olho não
                substitui os canais oficiais da Assembleia da República. Antes de publicares, abre a
                ligação para <code className="font-mono text-xs">parlamento.pt</code> junto ao
                registo e confirma o documento original.
              </li>
            </ul>

            <p className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm">
              <Link
                to="/metodologia"
                className="link inline-flex min-h-11 items-center font-semibold"
              >
                Ler a metodologia completa
              </Link>
              <Link to="/dados" className="link inline-flex min-h-11 items-center font-semibold">
                Ver estado dos dados e o que falta
              </Link>
            </p>
          </Section>

          {/* 5. Quem faz isto */}
          <Section id="quem-faz-isto" title="Quem faz isto">
            <div className="max-w-[75ch] space-y-4 text-base">
              <p>
                O Debaixo d&apos;olho é uma plataforma independente e um projeto{' '}
                <em>open source</em> que organiza e torna mais acessível a informação pública da
                Assembleia da República, usando dados oficiais do Parlamento. Podes ler mais na
                página{' '}
                <Link to="/about" className="link">
                  Sobre o Debaixo d&apos;olho
                </Link>{' '}
                e consultar todo o código no{' '}
                <a href={REPOSITORY_URL} target="_blank" rel="noopener noreferrer" className="link">
                  repositório no GitHub
                  <ExternalLink className="ml-1 inline size-3.5" aria-hidden="true" />
                  <span className="sr-only"> (abre noutro separador)</span>
                </a>
                .
              </p>

              <p>
                <strong>Correções e erros:</strong> se encontrares um erro nos dados ou na forma
                como são apresentados, reporta-o através da página{' '}
                <Link to="/contribuir" className="link">
                  Contribuir
                </Link>{' '}
                ou abre diretamente um{' '}
                <a href={ISSUES_NEW_URL} target="_blank" rel="noopener noreferrer" className="link">
                  novo registo no GitHub Issues
                  <ExternalLink className="ml-1 inline size-3.5" aria-hidden="true" />
                  <span className="sr-only"> (abre noutro separador)</span>
                </a>
                . As correções feitas ficam registadas publicamente em{' '}
                <Link to="/dados#correcoes" className="link">
                  Estado dos dados — Correções
                </Link>
                .
              </p>
            </div>
          </Section>
        </div>
      </Page>
    </>
  );
}

export default JournalistsPage;
