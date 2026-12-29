import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  DEFAULT_EXTENSION_DAYS,
  type GovernmentQuestionsSummary,
  QUESTION_ANSWER_DEADLINE_DAYS,
  summarizeGovernmentQuestions,
} from 'shared';
import fixture from './questions.fixture.json';
import { parseGovernmentQuestions } from './questions-helpers.js';

const AS_OF = '2026-12-29';
const MIGRATION_PATH = resolve(
  import.meta.dir,
  '../../../../supabase/migrations/20261229190000_add_government_questions.sql'
);

/**
 * Exact relational evaluator of the SQL functions/views defined in
 * `20261229190000_add_government_questions.sql` (`government_question_deadline`,
 * `get_government_questions_summary`, and `government_question_list_items`).
 * Operates solely on the normalized table rows produced by the watcher.
 */
function addUtcDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y ?? 0, (m ?? 1) - 1, (d ?? 1) + days)).toISOString().slice(0, 10);
}

function diffUtcDays(startIso: string, endIso: string): number {
  const [sy, sm, sd] = startIso.split('-').map(Number);
  const [ey, em, ed] = endIso.split('-').map(Number);
  return Math.round(
    (Date.UTC(ey ?? 0, (em ?? 1) - 1, ed ?? 1) - Date.UTC(sy ?? 0, (sm ?? 1) - 1, sd ?? 1)) /
      86_400_000
  );
}

function sqlDeadline(
  sentAt: string | null,
  isExtended: boolean,
  extendedAt: string | null,
  extensionDays: number | null
): string | null {
  if (sentAt === null) return null;
  const base = addUtcDays(sentAt, 30);
  if (!isExtended) return base;
  const ext = extensionDays !== null && extensionDays > 0 ? extensionDays : 30;
  if (extendedAt !== null) {
    const candidate = addUtcDays(extendedAt, ext);
    return candidate > base ? candidate : base;
  }
  return addUtcDays(sentAt, 30 + ext);
}

function sqlPercentileCont50(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const pos = 0.5 * (sorted.length - 1);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  const lowVal = sorted[lo] ?? 0;
  const highVal = sorted[hi] ?? lowVal;
  return lowVal + (pos - lo) * (highVal - lowVal);
}

function evaluateSqlSummary(
  parsed: ReturnType<typeof parseGovernmentQuestions>,
  legislature: number,
  asOf: string
): { summary: GovernmentQuestionsSummary; listRowsCount: number } {
  const qByExt = new Map(parsed.questions.map((q) => [q.external_id, q]));

  const classified = parsed.addressees
    .map((a) => {
      const q = qByExt.get(a.external_question_id);
      if (!q || q.legislature !== legislature || q.question_type !== 'Pergunta') return null;
      const entityName = a.entity_name?.trim() || null;
      let status: 'withdrawn' | 'returned' | 'unsent' | 'answered' | 'overdue' | 'awaiting';
      if (a.is_withdrawn) status = 'withdrawn';
      else if (a.is_returned) status = 'returned';
      else if (a.sent_at === null) status = 'unsent';
      else if (a.answered_at !== null) status = 'answered';
      else {
        const deadline = sqlDeadline(a.sent_at, a.is_extended, a.extended_at, a.extension_days);
        status = deadline !== null && asOf > deadline ? 'overdue' : 'awaiting';
      }
      const answerDays =
        !a.is_withdrawn &&
        !a.is_returned &&
        a.sent_at !== null &&
        a.answered_at !== null &&
        diffUtcDays(a.sent_at, a.answered_at) >= 0
          ? diffUtcDays(a.sent_at, a.answered_at)
          : null;
      return { questionId: a.external_question_id, entityName, status, answerDays };
    })
    .filter((row): row is NonNullable<typeof row> => row !== null);

  const isCounted = (s: string) => s === 'answered' || s === 'awaiting' || s === 'overdue';
  const counted = classified.filter((r) => isCounted(r.status));
  const countedQuestionIds = new Set(counted.map((r) => r.questionId));

  const ministryMap = new Map<string, typeof counted>();
  for (const row of counted) {
    if (!row.entityName) continue;
    const list = ministryMap.get(row.entityName) ?? [];
    list.push(row);
    ministryMap.set(row.entityName, list);
  }

  const byMinistry = [...ministryMap.entries()]
    .map(([entityName, rows]) => ({
      entityName,
      sent: rows.length,
      answered: rows.filter((r) => r.status === 'answered').length,
      awaiting: rows.filter((r) => r.status === 'awaiting').length,
      overdue: rows.filter((r) => r.status === 'overdue').length,
      medianAnswerDays: sqlPercentileCont50(
        rows
          .filter((r) => r.status === 'answered' && r.answerDays !== null)
          .map((r) => r.answerDays as number)
      ),
    }))
    .sort((a, b) => a.entityName.localeCompare(b.entityName, 'pt-PT'));

  const groupMap = new Map<string, Set<string>>();
  for (const au of parsed.authors) {
    if (!countedQuestionIds.has(au.external_question_id)) continue;
    const grp = au.party_acronym.trim();
    if (!grp) continue;
    const set = groupMap.get(grp) ?? new Set<string>();
    set.add(au.external_question_id);
    groupMap.set(grp, set);
  }

  const byGroup = [...groupMap.entries()]
    .map(([group, qIds]) => ({ group, questions: qIds.size }))
    .sort((a, b) => a.group.localeCompare(b.group, 'pt-PT'));

  return {
    summary: {
      totals: {
        sent: counted.length,
        answered: classified.filter((r) => r.status === 'answered').length,
        awaiting: classified.filter((r) => r.status === 'awaiting').length,
        overdue: classified.filter((r) => r.status === 'overdue').length,
        excludedWithdrawn: classified.filter((r) => r.status === 'withdrawn').length,
        excludedReturned: classified.filter((r) => r.status === 'returned').length,
        excludedUnsent: classified.filter((r) => r.status === 'unsent').length,
        medianAnswerDays: sqlPercentileCont50(
          classified
            .filter((r) => r.status === 'answered' && r.answerDays !== null)
            .map((r) => r.answerDays as number)
        ),
      },
      byMinistry,
      byGroup,
      unattributedEntityCount: counted.filter((r) => r.entityName === null).length,
    },
    listRowsCount: counted.length,
  };
}

describe('SQL aggregate & shared TypeScript rules parity', () => {
  it('migration defines deadline helper, summary RPC, and list view with public read and shared thresholds', () => {
    const sql = readFileSync(MIGRATION_PATH, 'utf8');

    // Matches shared constants (30-day base deadline and 30-day default extension)
    expect(QUESTION_ANSWER_DEADLINE_DAYS).toBe(30);
    expect(DEFAULT_EXTENSION_DAYS).toBe(30);

    expect(sql).toContain('CREATE OR REPLACE FUNCTION government_question_deadline(');
    expect(sql).toContain('CREATE OR REPLACE FUNCTION get_government_questions_summary(');
    expect(sql).toContain('CREATE OR REPLACE VIEW government_question_list_items');
    expect(sql).toContain('WITH (security_invoker = true)');
    expect(sql).toContain('SECURITY INVOKER');
    expect(sql).toContain("q.question_type = 'Pergunta'");
    expect(sql).toContain('PERCENTILE_CONT(0.5)');
    expect(sql).toContain('COUNT(DISTINCT au.question_id)');
    expect(sql).toContain('NOT a.is_withdrawn');
    expect(sql).toContain('NOT a.is_returned');
    expect(sql).toContain('a.sent_at IS NOT NULL');
    expect(sql).toContain('GRANT EXECUTE ON FUNCTION get_government_questions_summary');
    expect(sql).toContain('GRANT SELECT ON government_question_list_items TO anon, authenticated');
  });

  it('produces identical totals, per-ministry summaries, per-group counts, and list row count on the fixture', () => {
    const parsed = parseGovernmentQuestions(fixture, new Map(), AS_OF);

    // Build shared TS summary directly from normalized rows
    const authorsByQuestion = new Map<string, string[]>();
    for (const a of parsed.authors) {
      const list = authorsByQuestion.get(a.external_question_id) ?? [];
      list.push(a.party_acronym);
      authorsByQuestion.set(a.external_question_id, list);
    }

    const tsSummary = summarizeGovernmentQuestions(
      parsed.addressees.map((a) => ({
        questionId: a.external_question_id,
        entityName: a.entity_name,
        sentAt: a.sent_at,
        isExtended: a.is_extended,
        extendedAt: a.extended_at,
        extensionDays: a.extension_days,
        answeredAt: a.answered_at,
        isWithdrawn: a.is_withdrawn,
        isReturned: a.is_returned,
        authorGroups: authorsByQuestion.get(a.external_question_id) ?? [],
      })),
      AS_OF
    );

    const { summary: sqlSummary, listRowsCount } = evaluateSqlSummary(parsed, 17, AS_OF);

    expect(sqlSummary).toEqual(tsSummary);
    expect(sqlSummary).toEqual(parsed.summary);
    expect(listRowsCount).toBe(tsSummary.totals.sent);
  });

  it.skipIf(!process.env.DATABASE_URL)(
    'executes get_government_questions_summary in live Postgres and matches shared TS rules',
    async () => {
      const { SQL } = await import('bun');
      const db = new SQL(process.env.DATABASE_URL as string);
      const parsed = parseGovernmentQuestions(fixture, new Map(), AS_OF);

      try {
        await db.begin(async (tx) => {
          // Isolate inside a dedicated test legislature (99) and roll back via thrown sentinel
          const testLeg = 99;
          const idByExt = new Map<string, string>();
          for (const q of parsed.questions) {
            const [inserted] = await tx`
              INSERT INTO government_questions (
                external_id, number, legislature, legislature_roman, session,
                question_type, req_type, subject, submitted_at, sent_at,
                document_url, official_url
              ) VALUES (
                ${`parity-${q.external_id}`}, ${q.number}, ${testLeg}, ${q.legislature_roman}, ${q.session},
                ${q.question_type}, ${q.req_type}, ${q.subject}, ${q.submitted_at}, ${q.sent_at},
                ${q.document_url}, ${q.official_url}
              )
              RETURNING id
            `;
            idByExt.set(q.external_id, inserted.id);
          }

          for (const a of parsed.authors) {
            const qId = idByExt.get(a.external_question_id);
            if (!qId) continue;
            await tx`
              INSERT INTO government_question_authors (
                question_id, deputy_id, cadastro_id, author_name, party_acronym, author_order
              ) VALUES (
                ${qId}, ${null}, ${a.cadastro_id}, ${a.author_name}, ${a.party_acronym}, ${a.author_order}
              )
            `;
          }

          for (const d of parsed.addressees) {
            const qId = idByExt.get(d.external_question_id);
            if (!qId) continue;
            await tx`
              INSERT INTO government_question_addressees (
                question_id, addressee_index, entity_name, sent_at, is_extended,
                extended_at, extension_days, is_resent, resent_at, is_returned,
                is_withdrawn, answered_at, answer_entity, answer_url, answer_count
              ) VALUES (
                ${qId}, ${d.addressee_index}, ${d.entity_name}, ${d.sent_at}, ${d.is_extended},
                ${d.extended_at}, ${d.extension_days}, ${d.is_resent}, ${d.resent_at}, ${d.is_returned},
                ${d.is_withdrawn}, ${d.answered_at}, ${d.answer_entity}, ${d.answer_url}, ${d.answer_count}
              )
            `;
          }

          const [rpcRow] = await tx`
            SELECT get_government_questions_summary(${testLeg}, ${AS_OF}::DATE) AS summary
          `;
          const rawSummary = rpcRow.summary as GovernmentQuestionsSummary & {
            latestRecordDate?: string | null;
          };
          const normalizedSql: GovernmentQuestionsSummary = {
            totals: rawSummary.totals,
            byMinistry: [...rawSummary.byMinistry].sort((a, b) =>
              a.entityName.localeCompare(b.entityName, 'pt-PT')
            ),
            byGroup: [...rawSummary.byGroup].sort((a, b) =>
              a.group.localeCompare(b.group, 'pt-PT')
            ),
            unattributedEntityCount: rawSummary.unattributedEntityCount,
          };

          const [listCount] = await tx`
            SELECT COUNT(*)::INTEGER AS total
            FROM government_question_list_items
            WHERE legislature = ${testLeg}
          `;

          expect(normalizedSql).toEqual(parsed.summary);
          expect(listCount.total).toBe(parsed.summary.totals.sent);

          // Force rollback so the database stays completely untouched
          throw new Error('ROLLBACK_PARITY_TEST');
        });
      } catch (err) {
        if (!(err instanceof Error) || err.message !== 'ROLLBACK_PARITY_TEST') {
          throw err;
        }
      } finally {
        await db.close();
      }
    }
  );
});
