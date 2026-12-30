import type { ReactNode } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { CURRENT_LEGISLATURE_LABEL } from 'shared';
import { OfficialSource } from '@/components/DataSource';
import { ErrorState, LoadingState } from '@/components/data';
import { LegislatureBadge } from '@/components/LegislatureBadge';
import { Page, PageHeader, Section, SeeAlso } from '@/components/layout';
import { PartyMark } from '@/components/PartyMark';
import { SEO } from '@/components/SEO';
import { SharePageButton } from '@/components/Share/SharePageButton';
import { VoteTeaser, voteKey } from '@/components/Votes/VoteTeaser';
import {
  formatCalendarRange,
  formatIsoWeekRange,
  isValidIsoWeek,
  nextIsoWeek,
  previousIsoWeek,
} from '@/lib/share/isoWeek';
import { staticPageSeo, weekDistrictPreview } from '@/lib/share/previews';
import { CircleFinder } from '@/pages/LandingPage/CircleFinder';
import {
  AGENDA_OFFICIAL_URL,
  eventTypeBadge,
  formatEventTimeLisbon,
  formatLisbonDate,
  groupAgendaByDay,
  officialAgendaUrl,
} from '@/services/agenda/agenda';
import { useCircleChoice } from '@/services/circle/savedDistrict';
import { initiativeDetailsPath } from '@/services/diplomas/diplomas';
import { formatPortugueseDate } from '@/services/freshness/freshness';
import { useDataFreshness } from '@/services/freshness/useDataFreshness';
import { initiativeTypeLabel } from '@/services/initiatives/initiatives';
import {
  formatWeekQuestionCode,
  MAX_WEEK_AGENDA_ITEMS,
  useWeekDigest,
  WEEK_VOTE_RULE_TEXT,
  WEEK_VOTE_SCOPE_NOTE,
  weekPath,
} from '@/services/week';

const CHOOSER_CRUMBS = [
  { label: 'Início', href: '/' },
  { label: 'O teu círculo', href: '/report-card' },
  { label: 'A tua semana' },
];

function formatDataDate(date: Date | null | undefined): string {
  return date ? formatPortugueseDate(date) : 'sem dados';
}

/** Shows the first item and folds the rest: a week can bring dozens of entries per deputy. */
function FoldedList({
  children,
  more,
}: {
  children: ReactNode[];
  more: (count: number) => string;
}) {
  const [first, ...rest] = children;
  return (
    <>
      <ul className="mt-1">{first}</ul>
      {rest.length > 0 && (
        <details className="mt-1">
          <summary className="link flex min-h-11 w-fit cursor-pointer items-center text-sm">
            {more(rest.length)}
          </summary>
          <ul className="space-y-2">{rest}</ul>
        </details>
      )}
    </>
  );
}

export function WeekPage() {
  const { districtSlug: routeDistrictSlug } = useParams<{ districtSlug?: string }>();
  const [searchParams] = useSearchParams();
  const circle = useCircleChoice();
  const { freshness } = useDataFreshness();

  const isPublicDistrictRoute = Boolean(routeDistrictSlug);
  const activeDistrictSlug = routeDistrictSlug
    ? routeDistrictSlug.trim()
    : circle.choice.kind === 'district'
      ? circle.choice.slug
      : null;

  const rawSemana = searchParams.get('semana');
  const requestedWeek = rawSemana && isValidIsoWeek(rawSemana) ? rawSemana.trim() : null;
  const hasInvalidWeekParam = Boolean(rawSemana && !requestedWeek);

  const {
    districtQuery,
    votesQuery,
    initiativesQuery,
    questionsQuery,
    agendaQuery,
    resolvedWeekId,
    comingBounds,
    activity,
  } = useWeekDigest(activeDistrictSlug, requestedWeek);

  const dataDateLabel = formatDataDate(freshness?.lastSyncedAt);

  // Without a saved district on `/semana`, show the existing district chooser.
  if (!activeDistrictSlug) {
    const chooserChoice =
      circle.choice.kind === 'district' ? circle.choice : { kind: 'unset' as const };
    return (
      <>
        <SEO {...staticPageSeo('/semana')} />
        <Page
          cover={
            <>
              <PageHeader
                breadcrumbs={CHOOSER_CRUMBS}
                title="A tua semana"
                description="Num minuto: o que o Parlamento votou na última semana, o que fizeram os deputados do teu círculo e o que vem na agenda."
              />
              <div className="bg-yellow pb-10 text-ink md:pb-14">
                <div className="page-width">
                  <CircleFinder {...circle} choice={chooserChoice} showSkip={false} />
                </div>
              </div>
            </>
          }
        >
          <Section title="O que vais encontrar">
            <div className="max-w-[65ch] space-y-3">
              <p>
                Escolhe o teu círculo eleitoral para ver o resumo semanal com as votações do
                Parlamento, as iniciativas assinadas e perguntas ao Governo dos deputados eleitos
                pelo teu círculo e os próximos eventos da agenda.
              </p>
              <p className="text-neutral-10 text-sm">{WEEK_VOTE_SCOPE_NOTE}</p>
            </div>
          </Section>
        </Page>
      </>
    );
  }

  // Loading initial district record.
  if (!districtQuery.data && districtQuery.isFetching) {
    return (
      <>
        <SEO
          {...(isPublicDistrictRoute
            ? { title: 'A tua semana', url: weekPath(routeDistrictSlug, requestedWeek) }
            : staticPageSeo('/semana'))}
        />
        <Page cover={<PageHeader breadcrumbs={CHOOSER_CRUMBS} title="A tua semana" />}>
          <LoadingState count={4} />
        </Page>
      </>
    );
  }

  // Failed to load district record.
  if (!districtQuery.data && districtQuery.isError) {
    return (
      <>
        <SEO title="A tua semana" noindex />
        <Page cover={<PageHeader breadcrumbs={CHOOSER_CRUMBS} title="A tua semana" />}>
          <ErrorState
            title="Não foi possível carregar o círculo eleitoral."
            onRetry={() => {
              districtQuery.refetch();
            }}
            action={
              <Link to="/distritos" className="link">
                Ver todos os círculos
              </Link>
            }
          />
        </Page>
      </>
    );
  }

  // Unknown district slug on `/semana/:districtSlug` (or stale saved slug).
  if (!districtQuery.data) {
    return (
      <>
        <SEO title="Círculo não encontrado" noindex />
        <Page
          cover={
            <PageHeader
              breadcrumbs={CHOOSER_CRUMBS}
              title="Círculo não encontrado"
              description="O endereço não corresponde a nenhum círculo eleitoral."
            />
          }
        >
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/distritos" className="btn">
              Ver todos os círculos
            </Link>
            {!isPublicDistrictRoute && (
              <button type="button" onClick={() => circle.forget()} className="btn-outline">
                Escolher outro círculo
              </button>
            )}
          </div>
        </Page>
      </>
    );
  }

  const district = districtQuery.data;
  const weekId = resolvedWeekId ?? requestedWeek;
  const weekRange = weekId ? formatIsoWeekRange(weekId) : null;
  const prevWeek = weekId ? previousIsoWeek(weekId) : null;
  const nextWeek = weekId ? nextIsoWeek(weekId) : null;
  const comingRange = comingBounds
    ? formatCalendarRange(comingBounds.monday, comingBounds.sunday)
    : null;

  const navSlug = isPublicDistrictRoute ? district.slug : null;
  const sharePath = weekPath(district.slug, weekId);
  const publicPreview = weekDistrictPreview(
    { name: district.name, slug: district.slug, deputy_count: district.deputies.length },
    requestedWeek
  );
  const sharePreview = weekDistrictPreview(
    { name: district.name, slug: district.slug, deputy_count: district.deputies.length },
    weekId
  );

  const crumbs = isPublicDistrictRoute
    ? [
        { label: 'Início', href: '/' },
        { label: 'A tua semana', href: '/semana' },
        { label: district.name },
      ]
    : CHOOSER_CRUMBS;

  const votes = votesQuery.data?.selectedVotes ?? [];
  const totalVotesInWeek = votesQuery.data?.totalVotesInWeek ?? null;

  const allAgendaEvents = agendaQuery.data?.items ?? [];
  const shownAgendaEvents = allAgendaEvents.slice(0, MAX_WEEK_AGENDA_ITEMS);
  const agendaByDay = groupAgendaByDay(shownAgendaEvents, 'asc');
  const hasMoreAgenda = allAgendaEvents.length > shownAgendaEvents.length;

  const activityLoading =
    votesQuery.isLoading ||
    (district.deputies.length > 0 && (initiativesQuery.isLoading || questionsQuery.isLoading));
  const activityFailed = Boolean(initiativesQuery.error && questionsQuery.error);

  return (
    <>
      {isPublicDistrictRoute ? (
        <SEO
          title={publicPreview.title}
          description={publicPreview.description}
          url={publicPreview.path}
          image={publicPreview.image}
        />
      ) : (
        <SEO {...staticPageSeo('/semana')} />
      )}

      <Page
        cover={
          <PageHeader
            breadcrumbs={crumbs}
            title={`A tua semana — ${district.name}`}
            aside={<LegislatureBadge className="font-semibold text-lg" />}
            description={
              weekRange
                ? `Semana de ${weekRange} (${weekId}, segunda a domingo, hora de Lisboa). O que o Parlamento votou, o que fizeram os deputados eleitos por ${district.name} e os próximos eventos da agenda.`
                : `O que o Parlamento votou, o que fizeram os deputados eleitos por ${district.name} e os próximos eventos da agenda.`
            }
            actions={
              <SharePageButton
                title={sharePreview.title}
                path={sharePath}
                note={
                  isPublicDistrictRoute
                    ? `O endereço partilhado inclui o círculo (${district.name})${weekId ? ` e a semana ${weekId}` : ''}.`
                    : `A ligação partilhada inclui o círculo (${district.name}), sem código postal.`
                }
              />
            }
          />
        }
      >
        <div className="space-y-12 md:space-y-16">
          {/* Week switcher & district controls */}
          <nav
            aria-label="Navegação entre semanas"
            data-testid="week-navigation"
            className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-neutral-12 border-b-2 pb-4"
          >
            <div className="flex flex-wrap items-center gap-3">
              {prevWeek && (
                <Link to={weekPath(navSlug, prevWeek)} className="btn-outline">
                  ← Semana anterior
                </Link>
              )}
              {nextWeek && (
                <Link to={weekPath(navSlug, nextWeek)} className="btn-outline">
                  Semana seguinte →
                </Link>
              )}
              {requestedWeek && (
                <Link to={weekPath(navSlug)} className="link inline-flex min-h-11 items-center">
                  Semana mais recente com votações
                </Link>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
              {weekRange && (
                <p className="type-narrow font-semibold" data-testid="week-range-label">
                  {weekRange} ({weekId})
                </p>
              )}
              {!isPublicDistrictRoute ? (
                <button
                  type="button"
                  onClick={() => circle.forget()}
                  className="link min-h-11 font-semibold"
                >
                  Mudar de círculo
                </button>
              ) : (
                <Link to="/distritos" className="link inline-flex min-h-11 items-center">
                  Outros círculos
                </Link>
              )}
            </div>
          </nav>

          {hasInvalidWeekParam && (
            <p
              role="status"
              data-testid="invalid-week-notice"
              className="border-2 border-neutral-12 bg-neutral-3 px-4 py-3 text-sm"
            >
              A semana indicada no endereço não é válida. A mostrar a semana mais recente com
              votações registadas.
            </p>
          )}

          {/* (a) Up to 5 votes of the week */}
          <Section
            id="votacoes"
            title="Votações da semana"
            note={
              <>
                {WEEK_VOTE_RULE_TEXT}{' '}
                {totalVotesInWeek !== null &&
                  totalVotesInWeek > votes.length &&
                  `A mostrar ${votes.length} de ${totalVotesInWeek} votações registadas nesta semana. `}
                {WEEK_VOTE_SCOPE_NOTE} {CURRENT_LEGISLATURE_LABEL} · Dados verificados a{' '}
                {dataDateLabel}. <OfficialSource />
              </>
            }
            aside={
              <Link to="/votacoes" className="link">
                Ver todas as votações
              </Link>
            }
          >
            {votesQuery.isLoading && <LoadingState count={3} />}
            {votesQuery.isError && (
              <ErrorState
                title="Não foi possível carregar as votações desta semana."
                onRetry={() => {
                  votesQuery.refetch();
                }}
              />
            )}
            {votesQuery.data && votes.length === 0 && (
              <p data-testid="week-votes-empty">
                Sem votações registadas na semana de {weekRange ?? weekId}. Dados verificados a{' '}
                {dataDateLabel}. O Parlamento pode publicar uma votação dias depois de ela
                acontecer.
              </p>
            )}
            {votesQuery.data && votes.length > 0 && (
              <ul data-testid="week-votes-list">
                {votes.map((vote) => (
                  <VoteTeaser key={voteKey(vote)} vote={vote} />
                ))}
              </ul>
            )}
          </Section>

          {/* (b) What deputies elected by this district did that week */}
          <Section
            id="circulo"
            title={`Eleitos por ${district.name} nesta semana`}
            note={
              <>
                Iniciativas assinadas e perguntas escritas enviadas ao Governo nesta semana pelos
                deputados em funções eleitos por {district.name}, por ordem alfabética. Não inclui
                presenças, intervenções em plenário nem trabalho em comissões.{' '}
                {CURRENT_LEGISLATURE_LABEL} · Dados verificados a {dataDateLabel}.{' '}
                <OfficialSource />
              </>
            }
            aside={
              <Link to={`/distrito/${encodeURIComponent(district.slug)}`} className="link">
                Ver todos os eleitos por {district.name}
              </Link>
            }
          >
            {activityLoading && <LoadingState count={3} />}

            {!activityLoading && activityFailed && (
              <ErrorState
                title="Não foi possível carregar a atividade dos deputados deste círculo."
                onRetry={() => {
                  initiativesQuery.refetch();
                  questionsQuery.refetch();
                }}
              />
            )}

            {!activityLoading && !activityFailed && (
              <>
                {initiativesQuery.isError && (
                  <p role="status" className="mb-4 text-neutral-10 text-sm">
                    Iniciativas assinadas: sem dados disponíveis de momento.
                  </p>
                )}
                {(questionsQuery.isError || questionsQuery.data?.unavailable) && (
                  <p role="status" className="mb-4 text-neutral-10 text-sm">
                    Perguntas ao Governo: sem dados disponíveis de momento.
                  </p>
                )}

                {district.deputies.length === 0 ? (
                  <p data-testid="week-activity-empty">
                    Sem dados de deputados em funções para o círculo de {district.name}. Dados
                    verificados a {dataDateLabel}.
                  </p>
                ) : activity.deputies.length === 0 ? (
                  <p data-testid="week-activity-empty">
                    Sem iniciativas assinadas nem perguntas enviadas ao Governo registadas na semana
                    de {weekRange ?? weekId} pelos deputados eleitos por {district.name}. Dados
                    verificados a {dataDateLabel}.
                  </p>
                ) : (
                  <ul
                    data-testid="week-activity-list"
                    className="divide-y-2 divide-neutral-12 border-neutral-12 border-t-2"
                  >
                    {activity.deputies.map(({ deputy, initiatives, questions }) => (
                      <li key={deputy.id} className="py-5">
                        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                          <h3 className="text-lg">
                            <Link to={`/deputado/${deputy.id}`} className="link">
                              {deputy.short_name}
                            </Link>
                          </h3>
                          <PartyMark acronym={deputy.party_acronym} color={deputy.party_color} />
                        </div>

                        {initiatives.length > 0 && (
                          <div className="mt-3">
                            <p className="font-semibold text-neutral-10 text-sm">
                              Iniciativas assinadas
                            </p>
                            <FoldedList
                              more={(count) =>
                                `Mais ${count} ${count === 1 ? 'iniciativa' : 'iniciativas'}`
                              }
                            >
                              {initiatives.map((ini) => {
                                const typeLabel = initiativeTypeLabel({
                                  type: ini.type,
                                  type_desc: ini.type_desc,
                                });
                                const ref = ini.number
                                  ? `${typeLabel} n.º ${ini.number}`
                                  : typeLabel;
                                return (
                                  <li key={ini.external_id} className="min-w-0">
                                    <Link
                                      to={initiativeDetailsPath(ini.external_id)}
                                      className="link break-words font-semibold"
                                    >
                                      {ini.title?.trim() || 'Sem título'}
                                    </Link>
                                    <p className="text-neutral-10 text-sm">
                                      {ref}
                                      {ini.submitted_at
                                        ? ` · Entrada a ${formatLisbonDate(ini.submitted_at)}`
                                        : ''}
                                    </p>
                                  </li>
                                );
                              })}
                            </FoldedList>
                          </div>
                        )}

                        {questions.length > 0 && (
                          <div className="mt-3">
                            <p className="font-semibold text-neutral-10 text-sm">
                              Perguntas enviadas ao Governo
                            </p>
                            <FoldedList
                              more={(count) =>
                                `Mais ${count} ${count === 1 ? 'pergunta' : 'perguntas'}`
                              }
                            >
                              {questions.map((question) => (
                                <li key={question.external_id} className="min-w-0">
                                  <a
                                    href={question.official_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="link break-words font-semibold"
                                  >
                                    {question.subject}
                                  </a>
                                  <p className="text-neutral-10 text-sm">
                                    {formatWeekQuestionCode(question)}
                                    {question.entities.length > 0
                                      ? ` · ${question.entities.join(', ')}`
                                      : ''}
                                    {question.sent_at
                                      ? ` · Enviada a ${formatLisbonDate(question.sent_at)}`
                                      : ''}
                                  </p>
                                </li>
                              ))}
                            </FoldedList>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </Section>

          {/* (c) Coming week agenda */}
          <Section
            id="agenda"
            title="O que vem a seguir na agenda"
            note={
              <>
                {comingRange
                  ? `Eventos marcados de ${comingRange} (hora de Lisboa), por data e hora, com sessões plenárias primeiro em cada dia.`
                  : 'Próximos eventos marcados (hora de Lisboa), por data e hora, com sessões plenárias primeiro em cada dia.'}{' '}
                Dados verificados a {dataDateLabel}. Fonte:{' '}
                <a
                  href={AGENDA_OFFICIAL_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link"
                >
                  agenda.parlamento.pt
                </a>
                .
              </>
            }
            aside={
              <Link to="/agenda" className="link">
                Ver toda a agenda
              </Link>
            }
          >
            {(votesQuery.isLoading || agendaQuery.isLoading) && <LoadingState count={3} />}

            {agendaQuery.isError && (
              <ErrorState
                title="Não foi possível carregar os próximos eventos da agenda."
                onRetry={() => {
                  agendaQuery.refetch();
                }}
              />
            )}

            {agendaQuery.data?.unavailable && (
              <p data-testid="week-agenda-empty">
                Agenda parlamentar: sem dados disponíveis de momento. Dados verificados a{' '}
                {dataDateLabel}.
              </p>
            )}

            {agendaQuery.data && !agendaQuery.data.unavailable && agendaByDay.length === 0 && (
              <p data-testid="week-agenda-empty">
                Sem eventos marcados na agenda{comingRange ? ` de ${comingRange}` : ''}. Dados
                verificados a {dataDateLabel}.
              </p>
            )}

            {agendaQuery.data && !agendaQuery.data.unavailable && agendaByDay.length > 0 && (
              <div data-testid="week-agenda-list" className="space-y-6">
                {agendaByDay.map((group) => (
                  <div key={group.date}>
                    <h3 className="mb-2 border-neutral-12 border-b-2 pb-1 text-base">
                      {formatLisbonDate(group.date)}
                    </h3>
                    <ul className="divide-y divide-neutral-5">
                      {group.events.map((event) => (
                        <li
                          key={event.external_id}
                          className="grid gap-x-8 gap-y-1 py-3 md:grid-cols-[14rem_minmax(0,1fr)]"
                        >
                          <div className="type-narrow text-sm">
                            <p className="font-semibold">{formatEventTimeLisbon(event)}</p>
                            <span className="mt-1 inline-block border border-neutral-8 px-2 py-0.5 font-semibold text-neutral-11 text-xs">
                              {eventTypeBadge(event.event_type)}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <p className="break-words font-bold text-base">
                              {event.title}
                              {event.subtitle ? ` — ${event.subtitle}` : ''}
                            </p>
                            {event.committee && (
                              <p className="mt-0.5 break-words text-neutral-10 text-sm">
                                {event.committee}
                              </p>
                            )}
                            <a
                              href={officialAgendaUrl(event)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="link mt-1 inline-flex min-h-10 items-center text-sm"
                            >
                              Ver no parlamento.pt
                              <span className="sr-only">
                                : {event.title} ({formatLisbonDate(event.event_date)})
                              </span>
                            </a>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}

                {hasMoreAgenda && (
                  <p className="text-neutral-10 text-sm">
                    A mostrar os primeiros {shownAgendaEvents.length} de {allAgendaEvents.length}{' '}
                    eventos marcados.{' '}
                    <Link to="/agenda" className="link font-semibold">
                      Ver toda a agenda
                    </Link>
                    .
                  </p>
                )}
              </div>
            )}
          </Section>

          <SeeAlso
            links={[
              {
                to: `/distrito/${encodeURIComponent(district.slug)}`,
                label: `Deputados de ${district.name}`,
              },
              { to: '/votacoes', label: 'Votações' },
              { to: '/perguntas', label: 'Perguntas ao Governo' },
              { to: '/agenda', label: 'Agenda' },
            ]}
          />
        </div>
      </Page>
    </>
  );
}

export default WeekPage;
