import { type ReactNode, useEffect, useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingState } from '@/components/data';
import FourOFour from '@/components/FourOFour/FourOFour';
import { LegislatureBadge } from '@/components/LegislatureBadge';
import { FeedLinks } from '@/components/ListPage';
import { Page, PageHeader, Section } from '@/components/layout';
import { pageLabel, TAXES_SITE } from '@/components/layout/siteMap';
import { SEO } from '@/components/SEO';
import { VoteOutcome } from '@/components/Votes/VoteOutcome';
import { useUrlFilters, useUrlText } from '@/hooks/useUrlFilters';
import { cn } from '@/lib/utils';
import { formatLisbonDate, officialAgendaUrl } from '@/services/agenda/agenda';
import { diplomaPath, formatDiplomaRef, initiativeDetailsPath } from '@/services/diplomas/diplomas';
import { initiativeTypeLabel } from '@/services/initiatives/initiatives';
import { formatPetitionCode, formatSignaturesLabel } from '@/services/petitions/petitions';
import {
  COUNTED_KINDS,
  countsOf,
  findThemeInfo,
  THEME_KINDS,
  THEMES_METHODOLOGY_PATH,
  type ThemeAgendaRow,
  type ThemeDiplomaRow,
  type ThemeInfo,
  type ThemeInitiativeRow,
  type ThemeKind,
  type ThemePetitionRow,
  type ThemeQuestionRow,
  type ThemeVoteRow,
  themePath,
  themeRule,
  useThemeCounts,
  useThemeList,
} from '@/services/themes';
import { type VoteResult, votePath } from '@/services/votes/votes';
import { formatDate } from '@/utils/dateUtils';
import { ThemeFigures, ThemeScopeNote } from './ThemeFigures';

function Choice({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'type-narrow min-h-11 border-2 border-neutral-12 px-3 font-semibold',
        active ? 'bg-neutral-12 text-neutral-1' : 'hover:bg-yellow hover:text-ink'
      )}
    >
      {children}
    </button>
  );
}

/** `param` is the word in the address, the same as on /votacoes. */
const RESULTS: { value: VoteResult | null; param: string; label: string }[] = [
  { value: null, param: '', label: 'Qualquer resultado' },
  { value: 'approved', param: 'aprovado', label: 'Aprovado' },
  { value: 'rejected', param: 'rejeitado', label: 'Rejeitado' },
];

/** The page of the site that lists each kind. The choice below uses that page's name. */
const KIND_PAGE: Record<ThemeKind, string> = {
  votes: '/votacoes',
  initiatives: '/initiatives',
  diplomas: '/diplomas',
  agenda: '/agenda',
  petitions: '/peticoes',
  questions: '/perguntas',
};

/** How each list is described: what it holds, its order, and what to say when it is empty. */
const LISTS: Record<
  ThemeKind,
  { title: string; one: string; many: string; order: string; empty: string; more: string }
> = {
  votes: {
    title: 'Últimas votações',
    one: 'votação',
    many: 'votações',
    order: 'da mais recente para a mais antiga',
    empty: 'Não há votações registadas sobre iniciativas deste tema.',
    more: 'Ver mais votações',
  },
  initiatives: {
    title: 'Iniciativas',
    one: 'iniciativa',
    many: 'iniciativas',
    order: 'da entrada mais recente para a mais antiga',
    empty: 'Não há iniciativas deste tema sem votação registada.',
    more: 'Ver mais iniciativas',
  },
  diplomas: {
    title: 'Diplomas publicados',
    one: 'diploma',
    many: 'diplomas',
    order: 'da publicação mais recente para a mais antiga',
    empty: 'Não há diplomas deste tema publicados em Diário da República.',
    more: 'Ver mais diplomas',
  },
  agenda: {
    title: 'Próximos pontos da agenda',
    one: 'ponto da agenda',
    many: 'pontos da agenda',
    order: 'do mais próximo para o mais distante',
    empty: 'Não há reuniões sobre este tema na agenda publicada a partir de hoje.',
    more: 'Ver mais pontos da agenda',
  },
  petitions: {
    title: 'Petições',
    one: 'petição',
    many: 'petições',
    order: 'da entrada mais recente para a mais antiga',
    empty: 'Não há petições deste tema.',
    more: 'Ver mais petições',
  },
  questions: {
    title: 'Perguntas ao Governo',
    one: 'pergunta',
    many: 'perguntas',
    order: 'da mais recente para a mais antiga',
    empty: 'Não há perguntas ao Governo deste tema.',
    more: 'Ver mais perguntas',
  },
};

const ROW = 'border-neutral-5 border-t py-4 first:border-t-0 first:pt-0';
const TITLE = 'max-w-[65ch] text-lg leading-snug';
const TITLE_LINK = 'link inline-block max-w-full py-1 [overflow-wrap:anywhere]';
const META = 'type-narrow text-neutral-10 text-sm';

function ExternalTitle({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={TITLE_LINK}>
      {children}
      <span className="sr-only"> (abre o parlamento.pt noutro separador)</span>
    </a>
  );
}

function VoteRow({ vote }: { vote: ThemeVoteRow }) {
  return (
    <li
      data-testid="theme-vote-row"
      className={cn(ROW, 'grid gap-x-8 gap-y-3 md:grid-cols-[1fr_20rem]')}
    >
      <div className="min-w-0">
        <h3 tabIndex={-1} className={TITLE}>
          <Link to={votePath(vote.external_id)} className={TITLE_LINK}>
            {vote.initiative_title?.trim() || 'Sem título'}
          </Link>
        </h3>
        <p className={META}>
          Votação de {formatDate(vote.voted_at)}
          {vote.initiative_type ? `, ${vote.initiative_type}` : ''}
          {vote.initiative_number ? ` ${vote.initiative_number}` : ''}
        </p>
      </div>
      <VoteOutcome vote={vote} />
    </li>
  );
}

function InitiativeRow({ initiative }: { initiative: ThemeInitiativeRow }) {
  return (
    <li data-testid="theme-initiative-row" className={ROW}>
      <p className={META}>
        <span className="font-semibold text-neutral-12">
          {initiativeTypeLabel(initiative)}
          {initiative.number ? ` n.º ${initiative.number}` : ''}
        </span>
      </p>
      <h3 tabIndex={-1} className={TITLE}>
        <Link to={initiativeDetailsPath(initiative.external_id)} className={TITLE_LINK}>
          {initiative.title}
        </Link>
      </h3>
      <p className={META}>
        Entrada: {initiative.submitted_at ? formatDate(initiative.submitted_at) : 'sem dados'} ·
        Última fase registada: {initiative.status?.trim() || 'sem dados'} ·{' '}
        {initiative.has_vote ? 'Com votação registada' : 'Sem votação registada'}
      </p>
    </li>
  );
}

function DiplomaRow({ diploma }: { diploma: ThemeDiplomaRow }) {
  return (
    <li data-testid="theme-diploma-row" className={ROW}>
      <p className={META}>
        <span className="font-semibold text-neutral-12">{formatDiplomaRef(diploma)}</span>
      </p>
      <h3 tabIndex={-1} className={TITLE}>
        <Link to={diplomaPath(diploma.external_id)} className={TITLE_LINK}>
          {diploma.title}
        </Link>
      </h3>
      <p className={META}>
        Publicado em Diário da República:{' '}
        {diploma.published_at ? formatDate(diploma.published_at) : 'sem dados'}
      </p>
    </li>
  );
}

function AgendaRow({ event }: { event: ThemeAgendaRow }) {
  const time = event.all_day ? 'todo o dia' : event.start_time?.slice(0, 5) || 'sem hora marcada';
  const body = event.committee?.trim() || event.subtitle?.trim();
  return (
    <li data-testid="theme-agenda-row" className={ROW}>
      <p className={META}>
        <span className="font-semibold text-neutral-12">{formatLisbonDate(event.event_date)}</span>{' '}
        · {time} (hora de Lisboa)
      </p>
      <h3 tabIndex={-1} className={TITLE}>
        <ExternalTitle href={officialAgendaUrl(event)}>{event.title}</ExternalTitle>
      </h3>
      {body && body !== event.title && <p className={META}>{body}</p>}
    </li>
  );
}

function PetitionRow({ petition }: { petition: ThemePetitionRow }) {
  return (
    <li data-testid="theme-petition-row" className={ROW}>
      <p className={META}>
        <span className="font-semibold text-neutral-12">{formatPetitionCode(petition)}</span> ·{' '}
        {petition.status}
      </p>
      <h3 tabIndex={-1} className={TITLE}>
        <Link to={`/peticoes/${encodeURIComponent(petition.external_id)}`} className={TITLE_LINK}>
          {petition.subject}
        </Link>
      </h3>
      <p className={META}>
        Entrada: {petition.entered_at ? formatDate(petition.entered_at) : 'sem dados'} ·{' '}
        {formatSignaturesLabel(petition.signatures)}
      </p>
    </li>
  );
}

function QuestionRow({ question }: { question: ThemeQuestionRow }) {
  const reference = [question.number, question.legislature_roman, question.session]
    .filter(Boolean)
    .join('/');
  const entities = question.entity_names?.filter(Boolean) ?? [];
  return (
    <li data-testid="theme-question-row" className={ROW}>
      <p className={META}>
        <span className="font-semibold text-neutral-12">Pergunta n.º {reference}</span>
      </p>
      <h3 tabIndex={-1} className={TITLE}>
        <ExternalTitle href={question.official_url}>{question.subject}</ExternalTitle>
      </h3>
      <p className={META}>
        Entrada: {question.submitted_at ? formatDate(question.submitted_at) : 'sem dados'} ·
        Dirigida a: {entities.length > 0 ? entities.join('; ') : 'sem dados'}
      </p>
    </li>
  );
}

function HowWeClassify({ theme }: { theme: ThemeInfo }) {
  const { committees, portfolios, keywords } = themeRule(theme.id);
  const hasRule = committees.length + portfolios.length + keywords.length > 0;

  const source = (item: (typeof committees)[number]) => (
    <li key={item.name}>
      {item.name}
      {item.sharedWith.length > 0 && (
        <span className="text-neutral-10">
          {' '}
          — trata também de {item.sharedWith.join(', ')}:{' '}
          {item.isFallback
            ? 'conta para este tema quando o título tem uma das palavras abaixo, ou quando não tem palavras de nenhum desses temas.'
            : 'só conta para este tema quando o título tem uma das palavras abaixo.'}
        </span>
      )}
    </li>
  );

  return (
    <Section
      title="Como classificamos"
      id="como-classificamos"
      className="mt-12"
      note="A regra exata deste tema. É aplicada por um programa, igual para todos os partidos, sem escolhas à mão nem inteligência artificial."
    >
      <div className="max-w-[75ch] space-y-5" data-testid="theme-rule">
        {!hasRule && (
          <p>
            Fica aqui o que não foi enviado a uma comissão ou a um ministério com tema atribuído e
            cujo título não tem nenhuma das palavras das listas dos outros temas. Estes registos são
            contados e podem ser consultados, como os restantes.
          </p>
        )}
        {committees.length > 0 && (
          <div>
            <h3 className="text-base">Comissões parlamentares que dão este tema</h3>
            <p className="text-neutral-10 text-sm">
              Às iniciativas de que são a comissão competente, às petições que recebem e às suas
              reuniões na agenda.
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5">{committees.map(source)}</ul>
          </div>
        )}
        {portfolios.length > 0 && (
          <div>
            <h3 className="text-base">Pastas do Governo que dão este tema</h3>
            <p className="text-neutral-10 text-sm">
              Às perguntas dirigidas ao ministro ou a um secretário de Estado da pasta.
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5">{portfolios.map(source)}</ul>
          </div>
        )}
        {keywords.length > 0 && (
          <div>
            <h3 className="text-base">Palavras e expressões procuradas no título</h3>
            <p className="text-neutral-10 text-sm">
              Inteiras, sem distinguir maiúsculas nem acentos. Um título com uma delas recebe este
              tema, venha de que comissão vier.
            </p>
            <p className="mt-2 [overflow-wrap:anywhere]" data-testid="theme-keywords">
              {keywords.join(', ')}
            </p>
          </div>
        )}
        <p>
          Uma votação tem os temas da iniciativa votada e um diploma os das iniciativas que lhe
          deram origem.{' '}
          <Link to={THEMES_METHODOLOGY_PATH} className="link font-semibold">
            Ver a tabela completa na metodologia
          </Link>
        </p>
      </div>
    </Section>
  );
}

export function ThemeDetailPage() {
  const { tema } = useParams<{ tema: string }>();
  const theme = findThemeInfo(tema);

  const { get, set } = useUrlFilters();
  const { input, setInput, value: search } = useUrlText('q');
  const kind: ThemeKind = THEME_KINDS.find(({ param }) => param === get('ver'))?.id ?? 'votes';
  const result = RESULTS.find(({ param }) => param === get('resultado'))?.value ?? null;
  const includeVoted = get('iniciativas') === 'todas';
  const hasFilters = Boolean(
    search || (kind === 'votes' && result) || (kind === 'initiatives' && includeVoted)
  );

  const { data: summary } = useThemeCounts();
  const { data, isLoading, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useThemeList(kind, theme?.id, { search, result, includeVoted });
  const rows = data?.pages.flat() ?? [];

  // «Ver mais» takes the reader to the first of the new rows, as on the other lists.
  const firstNew = useRef<number | null>(null);
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (firstNew.current === null || rows.length <= firstNew.current) return;
    list.current?.querySelectorAll('h3')[firstNew.current]?.focus();
    firstNew.current = null;
  }, [rows.length]);

  if (!theme) return <FourOFour />;

  const copy = LISTS[kind];
  const description = `${theme.description} O que a Assembleia da República tem feito sobre este assunto, com dados oficiais.`;
  const clearFilters = () => {
    setInput('');
    set({ q: null, resultado: null, iniciativas: null });
  };
  // With nothing classified at all, an empty list means "unknown", not "none".
  const counted = COUNTED_KINDS.find((candidate) => candidate === kind);
  const noData =
    !hasFilters && (!summary || (counted && countsOf(summary, theme.id)[counted] === null));
  const countLabel = rows.length === 1 ? `1 ${copy.one}` : `${rows.length} ${copy.many}`;

  return (
    <>
      <SEO title={`${theme.name} — Temas`} description={description} url={themePath(theme.id)} />
      <Page
        cover={
          <PageHeader
            breadcrumbs={[
              { label: 'Início', href: '/' },
              { label: 'Temas', href: '/temas' },
              { label: theme.name },
            ]}
            title={<span className="block break-words text-3xl md:text-5xl">{theme.name}</span>}
            aside={<LegislatureBadge className="font-semibold text-lg" />}
            description={theme.description}
          />
        }
      >
        <Section
          title="Em números"
          className="mb-10"
          note={
            <>
              <ThemeScopeNote classifiedAt={summary?.classifiedAt} /> Um registo com vários temas
              conta em cada um.
            </>
          }
        >
          <ThemeFigures counts={countsOf(summary, theme.id)} detailed />
        </Section>

        <div className="mb-8 space-y-5">
          <fieldset>
            <legend className="mb-1 font-semibold text-sm">O que queres ver</legend>
            <div className="flex flex-wrap gap-2">
              {THEME_KINDS.map((option) => (
                <Choice
                  key={option.id}
                  active={kind === option.id}
                  onClick={() => set({ ver: option.id === 'votes' ? null : option.param })}
                >
                  {pageLabel(KIND_PAGE[option.id])}
                </Choice>
              ))}
            </div>
          </fieldset>

          <div className="max-w-xl">
            <label htmlFor="theme-search" className="mb-1 block font-semibold text-sm">
              Pesquisar no título
            </label>
            <input
              id="theme-search"
              type="search"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              aria-describedby="theme-search-hint"
              className="field"
            />
            <p id="theme-search-hint" className="mt-1 text-neutral-10 text-sm">
              Procura no título ou no assunto, com ou sem acentos, dentro deste tema.
            </p>
          </div>

          {kind === 'votes' && (
            <fieldset>
              <legend className="mb-1 font-semibold text-sm">Filtrar por resultado</legend>
              <div className="flex flex-wrap gap-2">
                {RESULTS.map((option) => (
                  <Choice
                    key={option.label}
                    active={result === option.value}
                    onClick={() => set({ resultado: option.param })}
                  >
                    {option.label}
                  </Choice>
                ))}
              </div>
            </fieldset>
          )}

          {kind === 'initiatives' && (
            <fieldset>
              <legend className="mb-1 font-semibold text-sm">Filtrar por votação</legend>
              <div className="flex flex-wrap gap-2">
                <Choice active={!includeVoted} onClick={() => set({ iniciativas: null })}>
                  Sem votação registada
                </Choice>
                <Choice active={includeVoted} onClick={() => set({ iniciativas: 'todas' })}>
                  Todas
                </Choice>
              </div>
            </fieldset>
          )}
        </div>

        <Section
          title={copy.title}
          aside={
            hasFilters ? (
              <button type="button" onClick={clearFilters} className="link min-h-11">
                Limpar filtros
              </button>
            ) : undefined
          }
        >
          <p role="status" className="mb-4 font-semibold">
            {isLoading && 'A carregar…'}
            {!isLoading &&
              !error &&
              (rows.length === 0
                ? noData
                  ? 'Sem dados de momento'
                  : 'Nenhum resultado'
                : `${hasNextPage ? 'A mostrar ' : ''}${countLabel}, ${copy.order}`)}
          </p>

          {isLoading && <LoadingState count={8} />}
          {error && (
            <ErrorState title="Não foi possível carregar esta lista." onRetry={() => refetch()} />
          )}
          {!isLoading && !error && rows.length === 0 && (
            <EmptyState
              title={
                noData
                  ? 'Sem dados de momento.'
                  : hasFilters
                    ? `Não há ${copy.many} com estes filtros.`
                    : copy.empty
              }
              description={
                noData
                  ? 'Os temas ainda não foram calculados. A regra deste tema já pode ser consultada mais abaixo.'
                  : hasFilters
                    ? 'Experimenta menos palavras ou outro filtro.'
                    : undefined
              }
              className="border-t-0 pt-0"
            />
          )}

          <ul ref={list}>
            {kind === 'votes' &&
              (rows as ThemeVoteRow[]).map((row) => <VoteRow key={row.external_id} vote={row} />)}
            {kind === 'initiatives' &&
              (rows as ThemeInitiativeRow[]).map((row) => (
                <InitiativeRow key={row.external_id} initiative={row} />
              ))}
            {kind === 'diplomas' &&
              (rows as ThemeDiplomaRow[]).map((row) => (
                <DiplomaRow key={row.external_id} diploma={row} />
              ))}
            {kind === 'agenda' &&
              (rows as ThemeAgendaRow[]).map((row) => (
                <AgendaRow key={row.external_id} event={row} />
              ))}
            {kind === 'petitions' &&
              (rows as ThemePetitionRow[]).map((row) => (
                <PetitionRow key={row.external_id} petition={row} />
              ))}
            {kind === 'questions' &&
              (rows as ThemeQuestionRow[]).map((row) => (
                <QuestionRow key={row.external_id} question={row} />
              ))}
          </ul>

          {hasNextPage && (
            <button
              type="button"
              onClick={() => {
                if (isFetchingNextPage) return;
                firstNew.current = rows.length;
                fetchNextPage();
              }}
              aria-disabled={isFetchingNextPage}
              className="btn-outline mt-4 w-full"
            >
              {isFetchingNextPage ? 'A carregar…' : copy.more}
            </button>
          )}
        </Section>

        {theme.id === 'impostos' && (
          <Section title="Quanto pagas de cada imposto" className="mt-12">
            <p className="max-w-[75ch]">
              O que é cada imposto, quanto custa e onde a lei o diz está em{' '}
              <a href={TAXES_SITE.path} className="link">
                {TAXES_SITE.label}
              </a>
              , outro site do mesmo autor.
            </p>
          </Section>
        )}

        <HowWeClassify theme={theme} />
        <FeedLinks
          feeds={[{ href: `/feeds/temas/${theme.id}`, label: `Novidades em ${theme.name}` }]}
        />
      </Page>
    </>
  );
}

export default ThemeDetailPage;
