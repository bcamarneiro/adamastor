/**
 * One indicator shown side by side for two entities (A and B).
 * There is no winner: the reader compares the figures.
 */
export interface ComparisonMetric {
  label: string;
  /** null means there is no data for this entity */
  valueA: number | null;
  valueB: number | null;
  /** Decimal places to show (default 0) */
  decimals?: number;
  /** Suffix shown after the value, e.g. ' %' */
  suffix?: string;
}
