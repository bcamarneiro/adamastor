import { ExternalLink } from 'lucide-react';
import { Fragment, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { CURRENT_LEGISLATURE_LABEL, PARLAMENTO_QUESTIONS_SOURCE_URL } from 'shared';
import { DataSourceBadge } from '@/components/DataSource';
import { EmptyState, ErrorState, LoadingState } from '@/components/data';
import {
  Choice,
  ChoiceGroup,
  CountLine,
  FeedLinks,
  FilterFields,
  ListFilters,
  ListRow,
  ListSource,
  LoadMore,
  SearchField,
  SelectField,
  useFocusFirstNew,
} from '@/components/ListPage';
import { Page, PageHeader, Section } from '@/components/layout';
import { PartyMark } from '@/components/PartyMark';
import { SEO } from '@/components/SEO';
import { useUrlFilters, useUrlText } from '@/hooks/useUrlFilters';
import { ministrySlug } from '@/lib/feeds/routes';
import { STATIC_PAGES } from '@/lib/share/previews';
import {
  formatDays,
  formatIsoDatePt,
  formatLongDatePt,
  formatQuestionReference,
  type GovernmentQuestionListItem,
  STATUS_LABEL,
  STATUS_OPTIONS,
  useGovernmentQuestionsList,
  useGovernmentQuestionsSummary,
  useQuestionAuthorLinks,
} from '@/services/questions';
import { THEMES_METHODOLOGY_PATH, useRowThemes } from '@/services/themes';
import { MinistrySummaryTable } from './MinistrySummaryTable';

/** Who signed, as the official source lists it; a name or a group is a link where the site has its page. */
function AuthorsLine({
  item,
  deputyIds,
  knownParties,
}: {
  item: GovernmentQuestionListItem;
  deputyIds: Record<string, string> | undefined;
  knownParties: Record<string, string | null>;
}) {
  if (!item.firstAuthorName || item.authorCount <= 0) return <>Autores: sem dados</>;

  const deputyId = deputyIds?.[item.firstAuthorName];
  const author = deputyId ? (
    <Link to={`/deputado/${deputyId}`} className="link">
      {item.firstAuthorName}
    </Link>
  ) : (
    item.firstAuthorName
  );
  const groupLink = (group: string) =>
    group in knownParties ? (
      <Link to={`/partidos/${group.toLowerCase()}`} className="link">
        {group}
      </Link>
    ) : (
      group
    );
  const extra = item.authorCount - 1;

  if (item.authorCount === 1) {
    return (
      <>
        Autor: {author}
        {item.firstAuthorGroup && <> ({groupLink(item.firstAuthorGroup)})</>}
      </>
    );
  }
  if (item.authorGroups.length > 1) {
    return (
      <>
        Autores: {author}
        {item.firstAuthorGroup && <> ({groupLink(item.firstAuthorGroup)})</>} e mais {extra} ·
        Grupos:{' '}
        {item.authorGroups.map((group, index) => (
          <Fragment key={group}>
            {index > 0 && ', '}
            {groupLink(group)}
          </Fragment>
        ))}
      </>
    );
  }
  const singleGroup = item.firstAuthorGroup ?? item.authorGroups[0] ?? null;
  return (
    <>
      Autores: {author} e mais {extra}
      {singleGroup && <> ({groupLink(singleGroup)})</>}
    </>
  );
}

function SummaryStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 border-neutral-12 border-t-2 pt-2">
      <dt className="text-neutral-10 text-sm">{label}</dt>
      <dd className="type-narrow mt-1 break-words font-bold text-2xl leading-tight md:text-3xl">
        {value}
      </dd>
    </div>
  );
}

function questionTimingLine(item: GovernmentQuestionListItem): string {
  const { classification } = item;
  if (classification.status === 'answered') {
    const duration =
      classification.answerDays !== null ? ` (${formatDays(classification.answerDays)})` : '';
    return `Respondida em ${formatIsoDatePt(item.answeredAt)}${duration}`;
  }
  if (classification.status === 'overdue') {
    const overdue =
      classification.daysOverdue !== null ? ` há ${formatDays(classification.daysOverdue)}` : '';
    const deadline = classification.deadlineDate
      ? ` · prazo era ${formatIsoDatePt(classification.deadlineDate)}`
      : '';
    return `Prazo ultrapassado${overdue}${deadline}${item.isExtended ? ' (prorrogado)' : ''}`;
  }
  const waiting =
    classification.daysWaiting !== null ? ` há ${formatDays(classification.daysWaiting)}` : '';
  const deadline = classification.deadlineDate
    ? ` · prazo até ${formatIsoDatePt(classification.deadlineDate)}`
    : '';
  return `A aguardar${waiting}${deadline}${item.isExtended ? ' (prorrogado)' : ''}`;
}

export function QuestionsPage() {
  const { get, set } = useUrlFilters();
  const { input, setInput, value: search } = useUrlText('q');

  const statusParam = get('estado');
  const status = STATUS_OPTIONS.find((opt) => opt.param === statusParam)?.value ?? null;
  const entity = get('entidade') || null;
  const group = get('grupo') || null;
  const hasFilters = Boolean(status || entity || group || search);

  const {
    data: summaryData,
    isLoading: summaryLoading,
    error: summaryError,
    refetch: refetchSummary,
  } = useGovernmentQuestionsSummary();

  const {
    data: listData,
    isLoading: listLoading,
    error: listError,
    refetch: refetchList,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useGovernmentQuestionsList({ status, entity, group, search });

  const summary = summaryData?.summary;
  const totals = summary?.totals;
  const isSummaryUnavailable = Boolean(summaryData?.isUnavailable);
  const hasData = Boolean(summaryData && !isSummaryUnavailable && totals && totals.sent > 0);

  const entityOptions = useMemo(
    () => (summary?.byMinistry ?? []).map((m) => m.entityName),
    [summary]
  );
  const groupOptions = useMemo(() => (summary?.byGroup ?? []).map((g) => g.group), [summary]);

  const items = useMemo(
    () => (listData?.pages ?? []).flatMap((page) => page.items),
    [listData?.pages]
  );
  const listUnavailable = Boolean(listData?.pages[0]?.isUnavailable) || isSummaryUnavailable;
  const totalMatching = listData?.pages[0]?.totalCount ?? items.length;

  const rowThemes = useRowThemes(
    'question',
    items.map((item) => item.externalId)
  );
  const authorLinks = useQuestionAuthorLinks(items.map((item) => item.questionId));
  const knownParties = summaryData?.partyColors ?? {};

  const listRef = useRef<HTMLDivElement>(null);
  const rememberFirstNew = useFocusFirstNew(listRef, items.length);

  /** The tables under the list filter it: take the reader back up to see the result. */
  const filterByEntity = (next: string | null) => {
    set({ entidade: next });
    const field = document.getElementById('question-entity');
    field?.scrollIntoView({ block: 'center' });
    field?.focus({ preventScroll: true });
  };

  const clearFilters = () => {
    setInput('');
    set({ q: null, estado: null, entidade: null, grupo: null });
  };

  const countLabel = totalMatching === 1 ? '1 pergunta' : `${totalMatching} perguntas`;

  const dataDateLabel = summaryData?.dataDate
    ? formatLongDatePt(summaryData.dataDate)
    : 'sem dados';

  return (
    <>
      <SEO {...STATIC_PAGES['/perguntas']} url="/perguntas" />
      <Page
        cover={
          <PageHeader
            title="Perguntas ao Governo"
            description={`Perguntas escritas enviadas pelos deputados ao Governo (${CURRENT_LEGISLATURE_LABEL}): quantas foram enviadas, quantas têm resposta e quais ultrapassaram o prazo de 30 dias.`}
          />
        }
      >
        <div className="space-y-12">
          {/* Global counts (always neutral; shows "sem dados" when empty or unavailable) */}
          <section aria-labelledby="resumo-geral">
            <h2 id="resumo-geral" className="sr-only">
              Totais gerais
            </h2>
            {summaryLoading ? (
              <LoadingState count={3} />
            ) : summaryError ? (
              <ErrorState
                title="Não foi possível carregar as perguntas ao Governo."
                onRetry={() => refetchSummary()}
              />
            ) : (
              <>
                <dl className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
                  <SummaryStat
                    label="Perguntas enviadas"
                    value={hasData && totals ? String(totals.sent) : 'sem dados'}
                  />
                  <SummaryStat
                    label="Respondidas"
                    value={hasData && totals ? String(totals.answered) : 'sem dados'}
                  />
                  <SummaryStat
                    label="A aguardar no prazo"
                    value={hasData && totals ? String(totals.awaiting) : 'sem dados'}
                  />
                  <SummaryStat
                    label="Prazo ultrapassado"
                    value={hasData && totals ? String(totals.overdue) : 'sem dados'}
                  />
                  <SummaryStat
                    label="Mediana de resposta"
                    value={hasData && totals ? formatDays(totals.medianAnswerDays) : 'sem dados'}
                  />
                </dl>
                <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 text-neutral-10 text-sm">
                  <DataSourceBadge
                    label={`Fonte: parlamento.pt, dados abertos de Perguntas e Requerimentos (${CURRENT_LEGISLATURE_LABEL})`}
                    sourceUrl={PARLAMENTO_QUESTIONS_SOURCE_URL}
                  />
                  <p>Data dos dados: {dataDateLabel}</p>
                </div>
              </>
            )}
          </section>

          {/* Filterable questions list (paginated 30 at a time from the database) */}
          {!summaryLoading && !summaryError && (
            <Section title="Lista de perguntas" id="lista-perguntas">
              <ListFilters>
                <SearchField
                  id="question-search"
                  label="Pesquisar perguntas"
                  hint="Procura no assunto, número, entidade ou nome dos autores, com ou sem acentos."
                  value={input}
                  onChange={setInput}
                />

                {(entityOptions.length > 0 || entity) && (
                  <FilterFields>
                    <SelectField
                      id="question-entity"
                      label="Filtrar por entidade"
                      value={entity ?? ''}
                      onChange={(next) => set({ entidade: next || null })}
                      options={[
                        { value: '', label: 'Todas as entidades' },
                        ...(entity && !entityOptions.includes(entity)
                          ? [{ value: entity, label: entity }]
                          : []),
                        ...entityOptions.map((name) => ({ value: name, label: name })),
                      ]}
                    />
                  </FilterFields>
                )}

                <ChoiceGroup legend="Filtrar por estado">
                  {STATUS_OPTIONS.map((opt) => (
                    <Choice
                      key={opt.label}
                      active={status === opt.value}
                      onClick={() => set({ estado: opt.param || null })}
                    >
                      {opt.label}
                    </Choice>
                  ))}
                </ChoiceGroup>

                {groupOptions.length > 0 && (
                  <ChoiceGroup legend="Filtrar por grupo parlamentar dos autores">
                    <Choice active={group === null} onClick={() => set({ grupo: null })}>
                      Todos
                    </Choice>
                    {groupOptions.map((g) => (
                      <Choice
                        key={g}
                        active={group === g}
                        onClick={() => set({ grupo: group === g ? null : g })}
                      >
                        {g}
                      </Choice>
                    ))}
                  </ChoiceGroup>
                )}
              </ListFilters>

              <CountLine onClear={hasFilters ? clearFilters : null}>
                {listLoading
                  ? 'A carregar perguntas…'
                  : listError
                    ? 'Não foi possível carregar a lista de perguntas.'
                    : listUnavailable || !hasData
                      ? 'sem dados'
                      : items.length === 0
                        ? 'Nenhuma pergunta encontrada'
                        : `${hasNextPage ? `A mostrar ${items.length} de ` : ''}${countLabel}, da mais recente para a mais antiga`}
              </CountLine>

              {listLoading ? (
                <LoadingState count={6} />
              ) : listError ? (
                <ErrorState
                  title="Não foi possível carregar a lista de perguntas."
                  onRetry={() => refetchList()}
                />
              ) : listUnavailable || !hasData ? (
                <EmptyState
                  title="Sem dados de perguntas ao Governo."
                  description="Os registos de perguntas escritas ao Governo ainda não estão carregados."
                />
              ) : items.length === 0 ? (
                <EmptyState
                  title="Não há perguntas com estes filtros."
                  description="Experimenta outro estado, outra entidade, outro grupo parlamentar ou menos palavras."
                />
              ) : (
                <div ref={listRef}>
                  {items.map((item) => (
                    <ListRow
                      key={item.id}
                      data-testid="question-row"
                      level="h3"
                      title={item.subject}
                      date={`Enviada em ${formatIsoDatePt(item.sentAt)}`}
                      kind={formatQuestionReference(item)}
                      state={
                        <span className="font-semibold">
                          {STATUS_LABEL[item.classification.status]}
                        </span>
                      }
                      themes={rowThemes.get(item.externalId)}
                    >
                      <p className="mt-1 text-sm">
                        Destinatário:{' '}
                        {item.entityName ? (
                          <button
                            type="button"
                            aria-pressed={entity === item.entityName}
                            onClick={() =>
                              set({ entidade: entity === item.entityName ? null : item.entityName })
                            }
                            className="link text-left font-semibold"
                          >
                            {item.entityName}
                            <span className="sr-only">
                              {entity === item.entityName
                                ? ' (a filtrar a lista; carrega para mostrar todas)'
                                : ' (filtrar a lista por esta entidade)'}
                            </span>
                          </button>
                        ) : (
                          <span className="font-semibold">sem dados</span>
                        )}
                      </p>

                      <p className="mt-1 text-neutral-10 text-sm">{questionTimingLine(item)}</p>

                      <p className="mt-1 text-neutral-10 text-sm">
                        <AuthorsLine
                          item={item}
                          deputyIds={authorLinks.get(item.questionId)}
                          knownParties={knownParties}
                        />
                      </p>

                      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                        <a
                          href={item.officialUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="link inline-flex min-h-10 items-center gap-1"
                        >
                          Ver no parlamento.pt
                          <ExternalLink className="size-3.5" aria-hidden="true" />
                          <span className="sr-only">: {item.subject}</span>
                        </a>
                        {item.documentUrl && (
                          <a
                            href={item.documentUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="link inline-flex min-h-10 items-center gap-1"
                          >
                            Texto da pergunta (PDF)
                            <ExternalLink className="size-3.5" aria-hidden="true" />
                            <span className="sr-only">: {item.subject}</span>
                          </a>
                        )}
                        {item.answerUrl && (
                          <a
                            href={item.answerUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="link inline-flex min-h-10 items-center gap-1"
                          >
                            Resposta (PDF)
                            <ExternalLink className="size-3.5" aria-hidden="true" />
                            <span className="sr-only">: {item.subject}</span>
                          </a>
                        )}
                      </div>
                    </ListRow>
                  ))}
                </div>
              )}

              {hasNextPage && (
                <LoadMore
                  label="Ver mais perguntas"
                  loading={isFetchingNextPage}
                  onClick={() => {
                    rememberFirstNew();
                    fetchNextPage();
                  }}
                />
              )}
            </Section>
          )}

          {/* Summary by ministry */}
          {!summaryLoading && !summaryError && (
            <Section
              title="Resumo por entidade"
              note="Contagem por destinatário (apenas tipo «Pergunta»; retiradas e devolvidas excluídas)."
            >
              {!hasData || !summary || summary.byMinistry.length === 0 ? (
                <p className="text-neutral-10">
                  <span className="font-semibold text-neutral-12">sem dados</span> — ainda não há
                  perguntas ao Governo carregadas.
                </p>
              ) : (
                <MinistrySummaryTable
                  rows={summary.byMinistry}
                  selectedEntity={entity}
                  onSelectEntity={filterByEntity}
                  unattributedEntityCount={summary.unattributedEntityCount}
                />
              )}
            </Section>
          )}

          {/* Summary by parliamentary group */}
          {!summaryLoading && !summaryError && (
            <Section
              title="Perguntas por grupo parlamentar"
              note="Por ordem alfabética. Conta o número de perguntas com pelo menos um autor desse grupo parlamentar."
            >
              {!hasData || !summary || summary.byGroup.length === 0 ? (
                <p className="text-neutral-10">
                  <span className="font-semibold text-neutral-12">sem dados</span> — ainda não há
                  perguntas por grupo parlamentar.
                </p>
              ) : (
                <ul className="grid gap-x-10 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
                  {summary.byGroup.map((row) => (
                    <li
                      key={row.group}
                      className="type-narrow flex min-h-11 items-baseline gap-2 border-neutral-5 border-b py-1.5"
                    >
                      <span className="font-semibold">
                        {row.group in knownParties ? (
                          <Link to={`/partidos/${row.group.toLowerCase()}`} className="link">
                            <PartyMark acronym={row.group} color={knownParties[row.group]} />
                          </Link>
                        ) : (
                          <PartyMark acronym={row.group} color={null} />
                        )}
                      </span>
                      <span className="leader" aria-hidden="true" />
                      <span className="tabular-nums">
                        {row.questions} {row.questions === 1 ? 'pergunta' : 'perguntas'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          )}

          {/* Counting rules in plain European Portuguese */}
          <ListSource id="regras-contagem" className="">
            <ul className="list-square space-y-2 pl-5">
              <li>
                <strong>Apenas tipo «Pergunta»:</strong> entram só os registos publicados com o tipo
                «Pergunta» na {CURRENT_LEGISLATURE_LABEL}. Os «Requerimentos» ficam de fora.
              </li>
              <li>
                <strong>Contagem por destinatário:</strong> quando uma pergunta é enviada a mais de
                uma entidade, cada envio conta em separado.
              </li>
              <li>
                <strong>Retiradas e devolvidas excluídas:</strong> perguntas retiradas pelos autores
                ou devolvidas não entram nos totais de enviadas, respondidas nem em atraso
                {hasData && totals && (totals.excludedWithdrawn > 0 || totals.excludedReturned > 0)
                  ? ` (excluídas neste ficheiro: ${totals.excludedWithdrawn} retiradas e ${totals.excludedReturned} devolvidas)`
                  : ''}
                . Registos sem data de envio também ficam fora das contagens.
              </li>
              <li>
                <strong>Prazo ultrapassado:</strong> considera-se em atraso uma pergunta sem
                resposta há mais de 30 dias após a data de envio, ou após o fim do prazo prorrogado
                quando existe prorrogação registada.
              </li>
              <li>
                <strong>Conteúdo não avaliado:</strong> regista-se apenas se chegou resposta e em
                que data; não se avalia o conteúdo nem a qualidade da resposta.
              </li>
              <li>
                <strong>Autores e grupos parlamentares:</strong> os autores aparecem como a fonte
                oficial os publica. O total de cada grupo parlamentar conta o número de perguntas em
                que pelo menos um autor pertence a esse grupo (uma pergunta assinada por vários
                deputados do mesmo grupo conta uma vez).
              </li>
            </ul>

            <p>
              O tema de uma pergunta vem do ministério a que foi enviada e das palavras do assunto.{' '}
              <Link to={THEMES_METHODOLOGY_PATH} className="link">
                Como classificamos por tema
              </Link>
              .
            </p>

            <div className="pt-2">
              <DataSourceBadge
                label="Fonte oficial: Dados Abertos — Perguntas e Requerimentos (parlamento.pt)"
                sourceUrl={PARLAMENTO_QUESTIONS_SOURCE_URL}
              />
              <p className="mt-1 text-neutral-10">Data dos dados: {dataDateLabel}</p>
            </div>
            {entity && entityOptions.includes(entity) && (
              <FeedLinks
                feeds={[
                  {
                    href: `/feeds/perguntas/prazo-ultrapassado/${ministrySlug(entity)}`,
                    label: `Perguntas fora do prazo: ${entity}`,
                  },
                ]}
              />
            )}
          </ListSource>
        </div>
      </Page>
    </>
  );
}

export default QuestionsPage;
