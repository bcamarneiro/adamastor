import { supabase } from '../supabase.js';
import {
  type TransformQuestionsResult,
  type UpsertTableClient,
  upsertGovernmentQuestions,
} from './questions-helpers.js';

export type { TransformQuestionsResult };

export async function transformGovernmentQuestions(
  rawRecords: unknown,
  deputyByCadastroId: Map<number, string>,
  asOfIso?: string
): Promise<TransformQuestionsResult> {
  return upsertGovernmentQuestions(
    rawRecords,
    deputyByCadastroId,
    supabase as unknown as UpsertTableClient,
    asOfIso
  );
}
