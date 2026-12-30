import { ExternalLink, Rss } from 'lucide-react';
import { Fragment, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { OTHER_THEME, OTHER_THEME_NAME, THEMES } from 'shared';
import { LegislatureBadge } from '@/components/LegislatureBadge';
import { SelectField } from '@/components/ListPage';
import { Page, PageHeader, Section } from '@/components/layout';
import { SEO } from '@/components/SEO';
import {
  BEFORE_PUBLISHING_CONTENT,
  CITATION_CONTENT,
  CITATION_TEMPLATE,
  FEEDS_CONTENT,
  FIXED_FEEDS,
  JOURNALIST_QUESTIONS,
  JOURNALIST_SECTIONS,
  JOURNALIST_TOC,
  WHO_MAKES_THIS_CONTENT,
} from '@/lib/editorial/journalists';
import type { RichText } from '@/lib/editorial/richText';
import { MAX_SEARCH_LENGTH, MIN_SEARCH_LENGTH } from '@/lib/feeds/routes';
import { PAGE_INTRO, STATIC_PAGES } from '@/lib/share/previews';
import { useGovernmentQuestionsSummary } from '@/services/questions';
import { useThemeCounts } from '@/services/themes';
import { CopyButton } from './CopyButton';
import {
  buildFixedFeedUrl,
  buildMinistryFeedUrl,
  buildSearchFeedUrl,
  buildThemeFeedUrl,
  sortMinistryNames,
} from './feedAddress';

const THEME_OPTIONS = [
  ...THEMES.map((theme) => ({ value: theme.id as string, label: theme.name as string })),
  { value: OTHER_THEME, label: OTHER_THEME_NAME },
];

const DEFAULT_THEME_ID = THEME_OPTIONS[0]?.value ?? OTHER_THEME;

function runSignature(run: RichText[number]): string {
  if (typeof run === 'string') return `s:${run}`;
  if (run.kind === 'link') return `a:${run.href}:${run.label}`;
  return `${run.kind}:${run.text}`;
}

function richTextKey(runs: RichText): string {
  return runs.map(runSignature).join('|');
}

function RichRuns({ runs, breakCode = false }: { runs: RichText; breakCode?: boolean }) {
  const seen = new Map<string, number>();
  return (
    <>
      {runs.map((run) => {
        const sig = runSignature(run);
        const count = seen.get(sig) ?? 0;
        seen.set(sig, count + 1);
        const key = count === 0 ? sig : `${sig}#${count}`;

        if (typeof run === 'string') {
          return <Fragment key={key}>{run}</Fragment>;
        }
        switch (run.kind) {
          case 'strong':
            return <strong key={key}>{run.text}</strong>;
          case 'em':
            return <em key={key}>{run.text}</em>;
          case 'code':
            return (
              <code
                key={key}
                className={breakCode ? 'break-all font-mono text-xs' : 'font-mono text-xs'}
              >
                {run.text}
              </code>
            );
          case 'link':
            if (run.external) {
              return (
                <a
                  key={key}
                  href={run.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link"
                >
                  {run.label}
                  <ExternalLink className="ml-1 inline size-3.5" aria-hidden="true" />
                  <span className="sr-only"> (abre noutro separador)</span>
                </a>
              );
            }
            if (run.mono) {
              return (
                <a
                  key={key}
                  href={run.href}
                  className="link inline-flex min-h-11 items-center font-mono"
                >
                  {run.label}
                </a>
              );
            }
            return (
              <Link key={key} to={run.href} className="link">
                {run.label}
              </Link>
            );
          default:
            return null;
        }
      })}
    </>
  );
}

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
            title={PAGE_INTRO['/jornalistas'].title}
            aside={<LegislatureBadge className="font-semibold text-base" />}
            description={PAGE_INTRO['/jornalistas'].description}
          />
        }
      >
        <nav aria-label="Secções desta página" className="mb-10">
          <ul className="type-narrow flex flex-wrap gap-x-5 gap-y-2 font-semibold text-base">
            {JOURNALIST_TOC.map((section) => (
              <li key={section.id}>
                <a href={`#${section.id}`} className="link inline-flex min-h-11 items-center">
                  {section.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="space-y-14">
          {/* 1. O que podes encontrar */}
          <Section
            id={JOURNALIST_SECTIONS.questions.id}
            title={JOURNALIST_SECTIONS.questions.title}
            note={JOURNALIST_SECTIONS.questions.note}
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
            id={JOURNALIST_SECTIONS.feeds.id}
            title={JOURNALIST_SECTIONS.feeds.title}
            note={JOURNALIST_SECTIONS.feeds.note}
          >
            <div className="space-y-8">
              <div>
                <h3 className="font-bold text-lg">{FEEDS_CONTENT.readyHeading}</h3>
                <p className="mt-1 max-w-[75ch] text-neutral-10 text-sm">
                  <RichRuns runs={FEEDS_CONTENT.readyIntro} />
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
                      <span>{FEEDS_CONTENT.deputyFeed.title}</span>
                    </p>
                    <p className="mt-1 max-w-[75ch] text-neutral-10 text-sm">
                      <RichRuns runs={FEEDS_CONTENT.deputyFeed.description} breakCode />
                    </p>
                  </li>
                </ul>
              </div>

              <div className="space-y-6">
                <div>
                  <h3 className="font-bold text-lg">{FEEDS_CONTENT.builderHeading}</h3>
                  <p className="mt-1 max-w-[75ch] text-neutral-10 text-sm">
                    {FEEDS_CONTENT.builderIntro}
                  </p>
                </div>

                {/* Theme feed builder */}
                <div className="border-2 border-neutral-12 p-4" data-testid="theme-feed-builder">
                  <h4 className="font-bold text-base">{FEEDS_CONTENT.builders.theme.heading}</h4>
                  <p className="mt-1 max-w-[75ch] text-neutral-10 text-sm">
                    {FEEDS_CONTENT.builders.theme.description}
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
                  <h4 className="font-bold text-base">{FEEDS_CONTENT.builders.ministry.heading}</h4>
                  <p className="mt-1 max-w-[75ch] text-neutral-10 text-sm">
                    {FEEDS_CONTENT.builders.ministry.description}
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
                  <h4 className="font-bold text-base">{FEEDS_CONTENT.builders.search.heading}</h4>
                  <p className="mt-1 max-w-[75ch] text-neutral-10 text-sm">
                    {FEEDS_CONTENT.builders.search.description}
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
                      {FEEDS_CONTENT.builders.search.hint}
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
            id={JOURNALIST_SECTIONS.cite.id}
            title={JOURNALIST_SECTIONS.cite.title}
            note={JOURNALIST_SECTIONS.cite.note}
          >
            <div className="space-y-8">
              <div>
                <h3 className="font-bold text-lg">{CITATION_CONTENT.readyHeading}</h3>
                <p className="mt-1 max-w-[75ch] text-neutral-10 text-sm">
                  <RichRuns runs={CITATION_CONTENT.readyIntro} />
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
                <h3 className="font-bold text-lg">{CITATION_CONTENT.linkingHeading}</h3>
                <ul className="mt-2 max-w-[75ch] list-[square] space-y-2 pl-5 text-base">
                  {CITATION_CONTENT.linkingItems.map((item) => (
                    <li key={richTextKey(item)}>
                      <RichRuns runs={item} />
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="font-bold text-lg">{CITATION_CONTENT.csvHeading}</h3>
                <p className="mt-1 max-w-[75ch] text-neutral-10 text-sm">
                  <RichRuns runs={CITATION_CONTENT.csvIntro} />
                </p>
                <ul className="mt-3 divide-y divide-neutral-5 border-neutral-5 border-b">
                  {CITATION_CONTENT.csvDownloads.map((item) => (
                    <li key={item.to} className="py-3">
                      <Link
                        to={item.to}
                        className="link inline-flex min-h-11 items-center font-bold text-base"
                      >
                        {item.label}
                      </Link>
                      <p className="max-w-[75ch] text-neutral-10 text-sm">{item.description}</p>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="border-2 border-neutral-12 bg-neutral-2 p-4 text-sm">
                <h3 className="font-bold text-base">{CITATION_CONTENT.licensesHeading}</h3>
                {CITATION_CONTENT.licensesParagraphs.map((paragraph) => (
                  <p key={richTextKey(paragraph)} className="mt-2 max-w-[75ch]">
                    <RichRuns runs={paragraph} />
                  </p>
                ))}
              </div>
            </div>
          </Section>

          {/* 4. Antes de publicares */}
          <Section
            id={JOURNALIST_SECTIONS.beforePublishing.id}
            title={JOURNALIST_SECTIONS.beforePublishing.title}
            note={JOURNALIST_SECTIONS.beforePublishing.note}
          >
            <ul className="max-w-[75ch] list-[square] space-y-3 pl-5 text-base">
              {BEFORE_PUBLISHING_CONTENT.items.map((item) => (
                <li key={richTextKey(item)}>
                  <RichRuns runs={item} />
                </li>
              ))}
            </ul>

            <p className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm">
              {BEFORE_PUBLISHING_CONTENT.links.map((link) => (
                <Link
                  key={link.to}
                  to={link.to}
                  className="link inline-flex min-h-11 items-center font-semibold"
                >
                  {link.label}
                </Link>
              ))}
            </p>
          </Section>

          {/* 5. Quem faz isto */}
          <Section
            id={JOURNALIST_SECTIONS.whoMakesThis.id}
            title={JOURNALIST_SECTIONS.whoMakesThis.title}
          >
            <div className="max-w-[75ch] space-y-4 text-base">
              {WHO_MAKES_THIS_CONTENT.paragraphs.map((paragraph) => (
                <p key={richTextKey(paragraph)}>
                  <RichRuns runs={paragraph} />
                </p>
              ))}
            </div>
          </Section>
        </div>
      </Page>
    </>
  );
}

export default JournalistsPage;
