import { ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CURRENT_LEGISLATURE_LABEL, PARLAMENTO_QUESTIONS_SOURCE_URL } from 'shared';
import { DataSourceBadge } from '@/components/DataSource';
import { Section } from '@/components/layout/Section';
import {
  formatDays,
  formatIsoDatePt,
  formatQuestionReference,
  type GovernmentQuestionItem,
  STATUS_LABEL,
  useDeputyQuestions,
} from '@/services/questions';

interface DeputyQuestionsListProps {
  deputyId: string;
  deputyName: string;
  limit?: number;
}

function questionTimingDetail(item: GovernmentQuestionItem): string {
  const { classification } = item;
  if (classification.status === 'answered') {
    const duration =
      classification.answerDays !== null ? ` (${formatDays(classification.answerDays)})` : '';
    return `Respondida em ${formatIsoDatePt(item.answeredAt)}${duration}`;
  }
  if (classification.status === 'overdue') {
    const overdue =
      classification.daysOverdue !== null ? ` há ${formatDays(classification.daysOverdue)}` : '';
    return `Prazo ultrapassado${overdue}${item.isExtended ? ' (prazo prorrogado)' : ''}`;
  }
  if (classification.deadlineDate) {
    return `Prazo até ${formatIsoDatePt(classification.deadlineDate)}${item.isExtended ? ' (prorrogado)' : ''}`;
  }
  return 'A aguardar resposta';
}

export function DeputyQuestionsList({ deputyId, deputyName, limit = 5 }: DeputyQuestionsListProps) {
  const { data, isLoading, error } = useDeputyQuestions(deputyId);
  const items = data?.items ?? [];
  const totals = data?.summary.totals;
  const visible = items.slice(0, limit);

  return (
    <Section
      title="Perguntas ao Governo"
      note={`Perguntas escritas ao Governo (${CURRENT_LEGISLATURE_LABEL}) em que é autor ou coautor. Contagem por destinatário; retiradas e devolvidas excluídas.`}
    >
      {isLoading && <p className="text-neutral-10">A carregar perguntas ao Governo…</p>}
      {error && (
        <p className="text-danger-11">Não foi possível carregar as perguntas ao Governo.</p>
      )}
      {!isLoading && !error && data?.isUnavailable && (
        <p className="text-neutral-10">
          <span className="font-semibold text-neutral-12">sem dados</span> — os registos de
          perguntas ao Governo ainda não estão disponíveis.
        </p>
      )}
      {!isLoading && !error && data && !data.isUnavailable && items.length === 0 && (
        <p className="text-neutral-10">
          Sem perguntas ao Governo registadas para este deputado na {CURRENT_LEGISLATURE_LABEL}.
        </p>
      )}

      {!isLoading && !error && totals && items.length > 0 && (
        <>
          <p className="type-narrow mb-4 font-semibold text-sm">
            {totals.sent} {totals.sent === 1 ? 'enviada' : 'enviadas'} · {totals.answered}{' '}
            {totals.answered === 1 ? 'respondida' : 'respondidas'} · {totals.awaiting} no prazo ·{' '}
            {totals.overdue} com prazo ultrapassado
          </p>

          <ul>
            {visible.map((item) => (
              <li
                key={item.id}
                className="grid gap-x-6 gap-y-1 border-neutral-5 border-t py-3 first:border-t-0 first:pt-0 sm:grid-cols-[9rem_minmax(0,1fr)]"
              >
                <p className="type-narrow font-bold text-sm">
                  {STATUS_LABEL[item.classification.status]}
                </p>
                <div className="min-w-0">
                  <p className="break-words font-semibold leading-snug">{item.subject}</p>
                  <p className="mt-1 text-neutral-10 text-sm">
                    {formatQuestionReference(item)} · Destinatário: {item.entityName ?? 'sem dados'}
                  </p>
                  <p className="text-neutral-10 text-sm">
                    Enviada em {formatIsoDatePt(item.sentAt)} · {questionTimingDetail(item)}
                  </p>
                  <a
                    href={item.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="link inline-flex min-h-10 items-center gap-1 py-1 text-sm"
                  >
                    Ver no parlamento.pt
                    <ExternalLink className="size-3.5" aria-hidden="true" />
                    <span className="sr-only">: {item.subject}</span>
                  </a>
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-neutral-5 border-t pt-3">
            <Link
              to={`/perguntas?q=${encodeURIComponent(deputyName)}`}
              className="link inline-flex min-h-10 items-center font-semibold text-sm"
            >
              Ver todas as perguntas ao Governo
            </Link>
            <DataSourceBadge
              label="Fonte: parlamento.pt, Perguntas e Requerimentos"
              sourceUrl={PARLAMENTO_QUESTIONS_SOURCE_URL}
            />
          </div>
        </>
      )}
    </Section>
  );
}

export default DeputyQuestionsList;
