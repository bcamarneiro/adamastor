import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingState } from '@/components/data';
import {
  Choice,
  ChoiceGroup,
  CountLine,
  FilterFields,
  ListFilters,
  ListRow,
  ListSource,
  LoadMore,
  SearchField,
  SelectField,
  useFocusFirstNew,
} from '@/components/ListPage';
import { Page, PageHeader } from '@/components/layout';
import { SEO } from '@/components/SEO';
import { useUrlFilters, useUrlText } from '@/hooks/useUrlFilters';
import { buildAgendaIcs, buildEventIcs, downloadIcs } from '@/lib/ics';
import { STATIC_PAGES } from '@/lib/share/previews';
import {
  AGENDA_OFFICIAL_URL,
  AGENDA_OPEN_DATA_URL,
  type AgendaEvent,
  type AgendaEventType,
  type AgendaInitiativeRef,
  eventTypeBadge,
  fetchAgendaEventFullSummary,
  fetchAgendaWeekForExport,
  formatEventTimeLisbon,
  formatLisbonCompactDate,
  formatLisbonDayHeading,
  getExportWeekBounds,
  groupAgendaByDay,
  officialAgendaUrl,
  officialInitiativeUrl,
  todayInLisbon,
  useAgendaCommittees,
  useAgendaEventSummary,
  useAgendaEvents,
  useAgendaFreshness,
  useAgendaInitiatives,
} from '@/services/agenda';
import { formatPortugueseDate } from '@/services/freshness/freshness';
import { THEMES_METHODOLOGY_PATH, useRowThemes } from '@/services/themes';

const TYPES: { value: AgendaEventType | null; param: string; label: string }[] = [
  { value: null, param: '', label: 'Todos' },
  { value: 'plenary', param: 'plenario', label: 'Plenário' },
  { value: 'committee', param: 'comissoes', label: 'Comissões' },
  { value: 'other', param: 'outros', label: 'Outros' },
];

function EventCard({
  event,
  initiativesMap,
  themes,
}: {
  event: AgendaEvent;
  initiativesMap: Map<string, AgendaInitiativeRef>;
  themes?: readonly string[];
}) {
  const [expanded, setExpanded] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportingEvent, setExportingEvent] = useState(false);

  const {
    data: fullSummary,
    isLoading: loadingFullSummary,
    error: fullSummaryError,
  } = useAgendaEventSummary(event.external_id, expanded && event.has_more_summary);

  const details: string[] = [];
  if (event.subtitle) details.push(event.subtitle);
  if (event.committee && event.committee !== event.title) details.push(event.committee);
  if (event.location) details.push(event.location);
  if (
    event.section &&
    event.section !== event.title &&
    event.section !== event.committee &&
    event.event_type !== 'plenary'
  ) {
    details.push(event.section);
  }

  const heldInitiatives: AgendaInitiativeRef[] = [];
  const externalOnlyIds: string[] = [];
  for (const bid of event.initiative_external_ids ?? []) {
    const found = initiativesMap.get(String(bid));
    if (found) heldInitiatives.push(found);
    else externalOnlyIds.push(String(bid));
  }

  const visibleSummary =
    expanded && fullSummary ? fullSummary : (event.summary ?? event.summary_excerpt);

  const handleDownloadEvent = async () => {
    setExportError(null);
    let summaryForIcs = fullSummary ?? event.summary ?? event.summary_excerpt;

    if (event.has_more_summary && !fullSummary && !event.summary) {
      setExportingEvent(true);
      try {
        summaryForIcs = await fetchAgendaEventFullSummary(event.external_id);
      } catch {
        setExportError('Não foi possível preparar o ficheiro de calendário. Tenta novamente.');
        setExportingEvent(false);
        return;
      }
      setExportingEvent(false);
    }

    downloadIcs(
      buildEventIcs({ ...event, summary: summaryForIcs }),
      `agenda-parlamento-${event.external_id}.ics`
    );
  };

  return (
    <ListRow
      level="h3"
      data-testid="agenda-row"
      title={event.title}
      date={formatEventTimeLisbon(event)}
      kind={eventTypeBadge(event.event_type)}
      themes={themes}
    >
      {details.length > 0 && (
        <p className="mt-1 break-words text-neutral-10 text-sm">{details.join(' · ')}</p>
      )}

      {visibleSummary && (
        <div className="mt-2 max-w-[68ch]">
          <p className="whitespace-pre-line break-words text-neutral-11 text-sm leading-relaxed">
            {visibleSummary}
          </p>
          {event.has_more_summary && (
            <div className="mt-1">
              <button
                type="button"
                aria-expanded={expanded}
                onClick={() => setExpanded((prev) => !prev)}
                className="link inline-flex min-h-11 items-center text-sm font-semibold"
              >
                {expanded ? (loadingFullSummary ? 'A carregar…' : 'Mostrar menos') : 'Mostrar tudo'}
              </button>
              {expanded && fullSummaryError && (
                <p role="alert" className="text-danger-9 text-sm">
                  Não foi possível carregar o texto completo.
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {(heldInitiatives.length > 0 || externalOnlyIds.length > 0) && (
        <div className="mt-3">
          <p className="font-semibold text-neutral-10 text-xs uppercase tracking-wide">
            Iniciativas mencionadas
          </p>
          <ul className="mt-1 flex flex-col gap-1">
            {heldInitiatives.map((ini) => (
              <li key={ini.external_id} className="text-sm">
                <Link
                  to={`/initiatives/${encodeURIComponent(ini.external_id)}/details`}
                  className="link inline-flex min-h-10 items-center break-words"
                >
                  {ini.type ? `${ini.type}` : 'Iniciativa'}
                  {ini.number ? ` n.º ${ini.number}` : ''} — {ini.title}
                </Link>
              </li>
            ))}
            {externalOnlyIds.map((bid) => (
              <li key={bid} className="text-sm">
                <a
                  href={officialInitiativeUrl(bid)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link inline-flex min-h-10 items-center break-words"
                >
                  Iniciativa {bid} no parlamento.pt
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1">
        <a
          href={officialAgendaUrl(event)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Ver no parlamento.pt: ${event.title}`}
          className="link inline-flex min-h-11 items-center text-sm"
        >
          Ver no parlamento.pt
        </a>
        <button
          type="button"
          onClick={handleDownloadEvent}
          disabled={exportingEvent}
          aria-label={`Guardar no calendário: ${event.title}`}
          className="link inline-flex min-h-11 items-center text-sm"
        >
          {exportingEvent ? 'A preparar calendário…' : 'Guardar no calendário'}
        </button>
      </div>

      {exportError && (
        <p role="alert" className="mt-1 text-danger-9 text-sm">
          {exportError}
        </p>
      )}
    </ListRow>
  );
}

export function AgendaPage() {
  const { get, set } = useUrlFilters();
  const { input, setInput, value: search } = useUrlText('q');

  const mode: 'upcoming' | 'past' = get('vista') === 'anteriores' ? 'past' : 'upcoming';
  const type = TYPES.find(({ param }) => param === get('tipo'))?.value ?? null;
  const committee = get('comissao') || null;
  const hasFilters = Boolean(type || committee || search);

  const [exportingWeek, setExportingWeek] = useState(false);
  const [weekExportError, setWeekExportError] = useState<string | null>(null);

  const todayIso = useMemo(() => todayInLisbon(), []);

  const { data: committees = [] } = useAgendaCommittees();
  const { status: agendaFreshness } = useAgendaFreshness();
  const { data, isLoading, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useAgendaEvents({ mode, type, committee, search });

  const missingTable = Boolean(data?.pages.some((p) => p.missingTable));
  const events = useMemo(() => data?.pages.flatMap((p) => p.events) ?? [], [data]);
  const dayGroups = useMemo(
    () => groupAgendaByDay(events, mode === 'upcoming' ? 'asc' : 'desc'),
    [events, mode]
  );

  const referencedInitiativeIds = useMemo(
    () => events.flatMap((ev) => ev.initiative_external_ids ?? []),
    [events]
  );
  const { data: initiativesMap = new Map<string, AgendaInitiativeRef>() } =
    useAgendaInitiatives(referencedInitiativeIds);

  const exportWeek = useMemo(
    () => getExportWeekBounds(events, todayIso, mode),
    [events, todayIso, mode]
  );
  const exportWeekLabel = `${formatLisbonCompactDate(exportWeek.monday)} – ${formatLisbonCompactDate(exportWeek.sunday)}`;

  // Clear any prior week export error when filters change
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset error notice when query filters change
  useEffect(() => {
    setWeekExportError(null);
  }, [mode, type, committee, search]);

  const rowThemes = useRowThemes(
    'agenda',
    events.map((event) => event.external_id)
  );

  const listRef = useRef<HTMLDivElement>(null);
  const markFirstNew = useFocusFirstNew(listRef, events.length);

  const clearFilters = () => {
    setInput('');
    set({ q: null, tipo: null, comissao: null });
  };

  const handleDownloadWeek = async () => {
    if (exportingWeek) return;
    setWeekExportError(null);
    setExportingWeek(true);

    try {
      const fullWeekEvents = await fetchAgendaWeekForExport(
        { type, committee, search },
        exportWeek.monday,
        exportWeek.sunday
      );
      if (fullWeekEvents.length === 0) {
        setWeekExportError(`Não há eventos entre ${exportWeekLabel} com os filtros atuais.`);
        return;
      }
      const ics = buildAgendaIcs(
        fullWeekEvents,
        `Agenda da Assembleia da República (${exportWeekLabel})`
      );
      downloadIcs(ics, `agenda-parlamento-semana-${exportWeek.monday}.ics`);
    } catch {
      setWeekExportError(
        'Não foi possível exportar a semana completa para calendário. Nenhum ficheiro foi guardado; tenta novamente.'
      );
    } finally {
      setExportingWeek(false);
    }
  };

  const committeeOptions = [
    { value: '', label: 'Todas as comissões e órgãos' },
    ...(committee && !committees.includes(committee) ? [committee] : []).map((name) => ({
      value: name,
      label: name,
    })),
    ...committees.map((name) => ({ value: name, label: name })),
  ];

  const countText = events.length === 1 ? '1 evento' : `${events.length} eventos`;
  const orderText =
    mode === 'upcoming'
      ? 'por dia, dos mais próximos para os mais distantes; em cada dia, plenário primeiro e depois por hora (hora de Lisboa)'
      : 'por dia, dos mais recentes para os mais antigos; em cada dia, plenário primeiro e depois por hora (hora de Lisboa)';

  return (
    <>
      <SEO {...STATIC_PAGES['/agenda']} url="/agenda" />
      <Page
        cover={
          <PageHeader
            title="Agenda"
            description="O que a Assembleia da República vai debater e votar nos próximos dias. Todos os horários são apresentados em hora de Lisboa."
            actions={
              !missingTable && events.length > 0 ? (
                <button
                  type="button"
                  onClick={handleDownloadWeek}
                  disabled={exportingWeek}
                  className="btn"
                >
                  {exportingWeek
                    ? 'A preparar calendário…'
                    : `Guardar semana (${exportWeekLabel}) no calendário (.ics)`}
                </button>
              ) : undefined
            }
          />
        }
      >
        {weekExportError && (
          <div
            role="alert"
            data-testid="agenda-week-export-error"
            className="mb-8 border-2 border-danger-9 bg-danger-2 p-4 text-sm"
          >
            {weekExportError}
          </div>
        )}

        {agendaFreshness.isStale && (
          <div
            role="status"
            data-testid="agenda-stale-notice"
            className="mb-8 border-2 border-neutral-12 bg-neutral-3 p-4 text-sm"
          >
            <p className="font-bold">
              Ficheiro da agenda sem alterações há {agendaFreshness.unchangedDays}{' '}
              {agendaFreshness.unchangedDays === 1 ? 'dia' : 'dias'}.
            </p>
            <p className="mt-1 max-w-[70ch]">
              A última alteração no ficheiro de dados abertos da agenda do Parlamento foi a{' '}
              {agendaFreshness.lastChangedAt
                ? formatPortugueseDate(agendaFreshness.lastChangedAt)
                : 'sem dados'}
              . Os eventos mostrados podem estar desatualizados — confirma em{' '}
              <a
                href={AGENDA_OFFICIAL_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="link"
              >
                agenda.parlamento.pt
              </a>
              .
            </p>
          </div>
        )}

        <ListFilters>
          <FilterFields>
            <SearchField
              id="agenda-search"
              label="Pesquisar na agenda"
              hint="Procura no título, ordem do dia ou comissão, com ou sem acentos."
              value={input}
              onChange={setInput}
            />
            <SelectField
              id="agenda-committee"
              label="Filtrar por comissão ou órgão"
              value={committee ?? ''}
              onChange={(next) => set({ comissao: next || null })}
              options={committeeOptions}
            />
          </FilterFields>

          <ChoiceGroup legend="Período">
            <Choice active={mode === 'upcoming'} onClick={() => set({ vista: null })}>
              Próximos dias
            </Choice>
            <Choice active={mode === 'past'} onClick={() => set({ vista: 'anteriores' })}>
              Dias anteriores
            </Choice>
          </ChoiceGroup>

          <ChoiceGroup legend="Filtrar por tipo">
            {TYPES.map(({ value, param, label }) => (
              <Choice key={label} active={type === value} onClick={() => set({ tipo: param })}>
                {label}
              </Choice>
            ))}
          </ChoiceGroup>
        </ListFilters>

        <CountLine onClear={hasFilters ? clearFilters : undefined}>
          {isLoading && 'A carregar agenda…'}
          {!isLoading &&
            !error &&
            (missingTable
              ? 'Agenda indisponível (sem dados).'
              : events.length === 0
                ? hasFilters
                  ? 'Nenhum evento encontrado com estes filtros.'
                  : mode === 'upcoming'
                    ? 'Sem dados para os próximos dias.'
                    : 'Sem dados de dias anteriores.'
                : `${hasNextPage ? 'A mostrar ' : ''}${countText} — ${orderText}.`)}
        </CountLine>

        {isLoading && <LoadingState count={8} />}

        {error && (
          <ErrorState title="Não foi possível carregar a agenda." onRetry={() => refetch()} />
        )}

        {!isLoading && !error && missingTable && (
          <EmptyState
            title="Sem dados de agenda disponíveis"
            description={
              <>
                A tabela da agenda parlamentar ainda não está carregada neste ambiente. Podes
                consultar a programação oficial diretamente em{' '}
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
          />
        )}

        {!isLoading && !error && !missingTable && events.length === 0 && (
          <EmptyState
            title={
              hasFilters
                ? 'Nenhum evento encontrado com estes filtros.'
                : mode === 'upcoming'
                  ? 'Sem eventos agendados para os próximos dias'
                  : 'Sem eventos registados em dias anteriores'
            }
            description={
              hasFilters ? (
                'Experimenta outro tipo de evento, outra comissão ou menos palavras.'
              ) : mode === 'upcoming' ? (
                <>
                  Sem dados publicados a partir de hoje nos dados abertos do Parlamento. Podes ver{' '}
                  <button
                    type="button"
                    onClick={() => set({ vista: 'anteriores' })}
                    className="link"
                  >
                    dias anteriores
                  </button>{' '}
                  ou confirmar em{' '}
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
              ) : (
                'Os eventos passados são guardados à medida que o site sincroniza os dados da agenda.'
              )
            }
            action={
              hasFilters ? (
                <button type="button" onClick={clearFilters} className="btn-outline">
                  Limpar filtros
                </button>
              ) : undefined
            }
          />
        )}

        <div ref={listRef} className="space-y-10">
          {dayGroups.map((group) => {
            const headingId = `agenda-day-${group.date}`;
            return (
              <section key={group.date} aria-labelledby={headingId}>
                <h2
                  id={headingId}
                  className="border-neutral-12 border-b-2 pb-2 text-xl md:text-2xl"
                >
                  {formatLisbonDayHeading(group.date, todayIso)}
                </h2>
                <div className="[&>article:first-child]:border-t-0">
                  {group.events.map((event) => (
                    <EventCard
                      key={event.external_id}
                      event={event}
                      initiativesMap={initiativesMap}
                      themes={rowThemes.get(String(event.external_id))}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>

        {hasNextPage && (
          <LoadMore
            label="Ver mais eventos"
            loading={isFetchingNextPage}
            onClick={() => {
              markFirstNew();
              fetchNextPage();
            }}
          />
        )}

        <ListSource>
          <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            <div>
              <dt className="font-semibold text-neutral-10 text-sm">Fonte oficial</dt>
              <dd className="mt-1 text-sm">
                <a
                  href={AGENDA_OFFICIAL_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link"
                >
                  Agenda Parlamentar (agenda.parlamento.pt)
                </a>{' '}
                e{' '}
                <a
                  href={AGENDA_OPEN_DATA_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link"
                >
                  Dados Abertos da Assembleia da República
                </a>
                .
              </dd>
            </div>

            <div>
              <dt className="font-semibold text-neutral-10 text-sm">Âmbito e fuso horário</dt>
              <dd className="mt-1 text-sm">
                Sessões plenárias, reuniões de comissão, subcomissões, grupos de trabalho e outros
                eventos institucionais publicados pela Assembleia da República (XVII Legislatura).
                Todos os horários estão em hora de Lisboa (Europe/Lisbon).
              </dd>
            </div>

            <div>
              <dt className="font-semibold text-neutral-10 text-sm">Última verificação</dt>
              <dd className="mt-1 text-sm">
                {agendaFreshness.lastSyncedAt
                  ? formatPortugueseDate(agendaFreshness.lastSyncedAt)
                  : 'sem dados'}
              </dd>
            </div>

            <div>
              <dt className="font-semibold text-neutral-10 text-sm">
                Última alteração do ficheiro no Parlamento
              </dt>
              <dd className="mt-1 text-sm">
                {agendaFreshness.lastChangedAt
                  ? formatPortugueseDate(agendaFreshness.lastChangedAt)
                  : 'sem dados'}
              </dd>
            </div>
          </dl>
          <p>
            Os temas de cada evento são atribuídos a partir dos dados publicados pelo Parlamento.{' '}
            <Link to={THEMES_METHODOLOGY_PATH} className="link">
              Como classificamos por tema
            </Link>
            .
          </p>
          <p>
            A exportação para calendário (.ics) é gerada diretamente no teu navegador, sem conta,
            sem e-mail e sem registo.
          </p>
        </ListSource>
      </Page>
    </>
  );
}

export default AgendaPage;
