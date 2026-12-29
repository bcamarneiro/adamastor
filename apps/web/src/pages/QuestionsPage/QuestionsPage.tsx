import { ExternalLink } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CURRENT_LEGISLATURE_LABEL, PARLAMENTO_QUESTIONS_SOURCE_URL } from 'shared';
import { DataSourceBadge } from '@/components/DataSource';
import { EmptyState, ErrorState, LoadingState } from '@/components/data';
import { Page, PageHeader, Section } from '@/components/layout';
import { PartyMark } from '@/components/PartyMark';
import { SEO } from '@/components/SEO';
import { useUrlFilters, useUrlText } from '@/hooks/useUrlFilters';
import { cn } from '@/lib/utils';
import {
  filterGovernmentQuestions,
  formatDays,
  formatIsoDatePt,
  formatLongDatePt,
  formatQuestionReference,
  type GovernmentQuestionItem,
  STATUS_LABEL,
  STATUS_OPTIONS,
  useGovernmentQuestions,
} from '@/services/questions';
import { MinistrySummaryTable } from './MinistrySummaryTable';

const LIST_PAGE_SIZE = 30;
const VISIBLE_AUTHORS_DEFAULT = 5;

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
        'type-narrow min-h-11 max-w-full border-2 border-neutral-12 px-3 text-left font-semibold',
        active ? 'bg-neutral-12 text-neutral-1' : 'hover:bg-yellow hover:text-ink'
      )}
    >
      {children}
    </button>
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

function questionTimingLine(item: GovernmentQuestionItem): string {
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

function AuthorsLine({ item }: { item: GovernmentQuestionItem }) {
  if (item.authors.length === 0) {
    return <p className="mt-1 text-neutral-10 text-sm">Autores: sem dados</p>;
  }

  const formatAuthor = (a: GovernmentQuestionItem['authors'][number]) =>
    `${a.author_name} (${a.party_acronym})`;

  if (item.authors.length <= VISIBLE_AUTHORS_DEFAULT) {
    return (
      <p className="mt-1 text-neutral-10 text-sm">
        Autores: {item.authors.map(formatAuthor).join(', ')}
      </p>
    );
  }

  const head = item.authors.slice(0, VISIBLE_AUTHORS_DEFAULT).map(formatAuthor).join(', ');
  const rest = item.authors.slice(VISIBLE_AUTHORS_DEFAULT);

  return (
    <details className="mt-1 text-neutral-10 text-sm">
      <summary className="cursor-pointer py-1">
        Autores: {head} e mais {rest.length}
      </summary>
      <p className="mt-1 pl-3">{rest.map(formatAuthor).join(', ')}</p>
    </details>
  );
}

export function QuestionsPage() {
  const { get, set } = useUrlFilters();
  const { input, setInput, value: search } = useUrlText('q');

  const statusParam = get('estado');
  const status = STATUS_OPTIONS.find((opt) => opt.param === statusParam)?.value ?? null;
  const entity = get('entidade') || null;
  const group = get('grupo') || null;
  const hasFilters = Boolean(status || entity || group || search);

  const [visibleCount, setVisibleCount] = useState(LIST_PAGE_SIZE);

  const { data, isLoading, error, refetch } = useGovernmentQuestions();
  const isUnavailable = Boolean(data?.isUnavailable);
  const summary = data?.summary;
  const totals = summary?.totals;
  const hasData = Boolean(data && !isUnavailable && totals && totals.sent > 0);

  const entityOptions = useMemo(
    () => (summary?.byMinistry ?? []).map((m) => m.entityName),
    [summary]
  );
  const groupOptions = useMemo(() => (summary?.byGroup ?? []).map((g) => g.group), [summary]);

  const filtered = useMemo(() => {
    if (!data) return [];
    return filterGovernmentQuestions(data.items, { status, entity, group, search });
  }, [data, status, entity, group, search]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset pagination whenever active filters change
  useEffect(() => {
    setVisibleCount(LIST_PAGE_SIZE);
  }, [status, entity, group, search]);

  const visibleItems = filtered.slice(0, visibleCount);
  const hasMore = visibleItems.length < filtered.length;

  // Move focus to the first newly revealed heading when loading more items.
  const firstNew = useRef<number | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (firstNew.current === null || visibleItems.length <= firstNew.current) return;
    listRef.current?.querySelectorAll('h3')[firstNew.current]?.focus();
    firstNew.current = null;
  }, [visibleItems.length]);

  const clearFilters = () => {
    setInput('');
    set({ q: null, estado: null, entidade: null, grupo: null });
  };

  const countLabel = filtered.length === 1 ? '1 pergunta' : `${filtered.length} perguntas`;

  const dataDateLabel = data?.dataDate ? formatLongDatePt(data.dataDate) : 'sem dados';

  return (
    <>
      <SEO
        title="Perguntas ao Governo"
        description="Perguntas escritas dos deputados ao Governo na XVII Legislatura: enviadas, respondidas e com prazo ultrapassado, com ligação aos documentos oficiais."
        url="/perguntas"
      />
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
            {isLoading ? (
              <LoadingState count={3} />
            ) : error ? (
              <ErrorState
                title="Não foi possível carregar as perguntas ao Governo."
                onRetry={() => refetch()}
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

          {/* Summary by ministry */}
          {!isLoading && !error && (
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
                  onSelectEntity={(next) => set({ entidade: next })}
                  unattributedEntityCount={summary.unattributedEntityCount}
                />
              )}
            </Section>
          )}

          {/* Summary by parliamentary group */}
          {!isLoading && !error && (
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
                        <PartyMark
                          acronym={row.group}
                          color={data?.partyColors[row.group] ?? null}
                        />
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

          {/* Filterable questions list */}
          {!isLoading && !error && (
            <Section title="Lista de perguntas" id="lista-perguntas">
              <div className="mb-8 space-y-5">
                <div className="max-w-xl">
                  <label htmlFor="question-search" className="mb-1 block font-semibold text-sm">
                    Pesquisar perguntas
                  </label>
                  <input
                    id="question-search"
                    type="search"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    aria-describedby="question-search-hint"
                    className="field"
                  />
                  <p id="question-search-hint" className="mt-1 text-neutral-10 text-sm">
                    Procura no assunto, número, entidade ou nome dos autores, com ou sem acentos.
                  </p>
                </div>

                <fieldset>
                  <legend className="mb-1 font-semibold text-sm">Filtrar por estado</legend>
                  <div className="flex flex-wrap gap-2">
                    {STATUS_OPTIONS.map((opt) => (
                      <Choice
                        key={opt.label}
                        active={status === opt.value}
                        onClick={() => set({ estado: opt.param || null })}
                      >
                        {opt.label}
                      </Choice>
                    ))}
                  </div>
                </fieldset>

                {entityOptions.length > 0 && (
                  <div className="max-w-xl">
                    <label htmlFor="question-entity" className="mb-1 block font-semibold text-sm">
                      Filtrar por entidade
                    </label>
                    <select
                      id="question-entity"
                      value={entity ?? ''}
                      onChange={(e) => set({ entidade: e.target.value || null })}
                      className="field"
                    >
                      <option value="">Todas as entidades</option>
                      {entityOptions.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {groupOptions.length > 0 && (
                  <fieldset>
                    <legend className="mb-1 font-semibold text-sm">
                      Filtrar por grupo parlamentar dos autores
                    </legend>
                    <div className="flex flex-wrap gap-2">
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
                    </div>
                  </fieldset>
                )}
              </div>

              <div className="mb-3 flex min-h-11 flex-wrap items-center gap-x-5 gap-y-2">
                <p role="status" className="font-semibold">
                  {!hasData
                    ? 'sem dados'
                    : filtered.length === 0
                      ? 'Nenhuma pergunta encontrada'
                      : `${hasMore ? `A mostrar ${visibleItems.length} de ` : ''}${countLabel}, da mais recente para a mais antiga`}
                </p>
                {hasFilters && (
                  <button type="button" onClick={clearFilters} className="link min-h-11">
                    Limpar filtros
                  </button>
                )}
              </div>

              {!hasData ? (
                <EmptyState
                  title="Sem dados de perguntas ao Governo."
                  description="Os registos de perguntas escritas ao Governo ainda não estão carregados."
                />
              ) : filtered.length === 0 ? (
                <EmptyState
                  title="Não há perguntas com estes filtros."
                  description="Experimenta outro estado, outra entidade, outro grupo parlamentar ou menos palavras."
                />
              ) : (
                <div ref={listRef}>
                  {visibleItems.map((item) => (
                    <article key={item.id} className="border-neutral-12 border-t-2 py-5">
                      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                        <h3 tabIndex={-1} className="max-w-[65ch] text-lg leading-snug">
                          {item.subject}
                        </h3>
                        <span className="type-narrow shrink-0 border-2 border-neutral-12 px-2 py-0.5 font-semibold text-sm">
                          {STATUS_LABEL[item.classification.status]}
                        </span>
                      </div>

                      <p className="mt-2 text-sm">
                        {formatQuestionReference(item)} · Destinatário:{' '}
                        <span className="font-semibold">{item.entityName ?? 'sem dados'}</span>
                      </p>

                      <p className="mt-1 text-neutral-10 text-sm">
                        Enviada em {formatIsoDatePt(item.sentAt)} · {questionTimingLine(item)}
                      </p>

                      <AuthorsLine item={item} />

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
                    </article>
                  ))}
                </div>
              )}

              {hasMore && (
                <button
                  type="button"
                  onClick={() => {
                    firstNew.current = visibleItems.length;
                    setVisibleCount((c) => c + LIST_PAGE_SIZE);
                  }}
                  className="btn-outline mt-4 w-full"
                >
                  Ver mais perguntas
                </button>
              )}
            </Section>
          )}

          {/* Counting rules in plain European Portuguese */}
          <Section title="Como estes números são contados" id="regras-contagem">
            <div className="max-w-[70ch] space-y-3 text-sm leading-relaxed">
              <ul className="list-square space-y-2 pl-5">
                <li>
                  <strong>Apenas tipo «Pergunta»:</strong> entram só os registos publicados com o
                  tipo «Pergunta» na {CURRENT_LEGISLATURE_LABEL}. Os «Requerimentos» ficam de fora.
                </li>
                <li>
                  <strong>Contagem por destinatário:</strong> quando uma pergunta é enviada a mais
                  de uma entidade, cada envio conta em separado.
                </li>
                <li>
                  <strong>Retiradas e devolvidas excluídas:</strong> perguntas retiradas pelos
                  autores ou devolvidas não entram nos totais de enviadas, respondidas nem em atraso
                  {hasData &&
                  totals &&
                  (totals.excludedWithdrawn > 0 || totals.excludedReturned > 0)
                    ? ` (excluídas neste ficheiro: ${totals.excludedWithdrawn} retiradas e ${totals.excludedReturned} devolvidas)`
                    : ''}
                  . Registos sem data de envio também ficam fora das contagens.
                </li>
                <li>
                  <strong>Prazo ultrapassado:</strong> considera-se em atraso uma pergunta sem
                  resposta há mais de 30 dias após a data de envio, ou após o fim do prazo
                  prorrogado quando existe prorrogação registada.
                </li>
                <li>
                  <strong>Conteúdo não avaliado:</strong> regista-se apenas se chegou resposta e em
                  que data; não se avalia o conteúdo nem a qualidade da resposta.
                </li>
                <li>
                  <strong>Autores e grupos parlamentares:</strong> os autores aparecem como a fonte
                  oficial os publica. O total de cada grupo parlamentar conta o número de perguntas
                  em que pelo menos um autor pertence a esse grupo (uma pergunta assinada por vários
                  deputados do mesmo grupo conta uma vez).
                </li>
              </ul>

              <div className="pt-2">
                <DataSourceBadge
                  label="Fonte oficial: Dados Abertos — Perguntas e Requerimentos (parlamento.pt)"
                  sourceUrl={PARLAMENTO_QUESTIONS_SOURCE_URL}
                />
                <p className="mt-1 text-neutral-10">Data dos dados: {dataDateLabel}</p>
              </div>
            </div>
          </Section>
        </div>
      </Page>
    </>
  );
}

export default QuestionsPage;
