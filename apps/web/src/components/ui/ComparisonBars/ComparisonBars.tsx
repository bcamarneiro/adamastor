import { PartyMark } from '@/components/PartyMark';
import type { ComparisonMetric } from '@/types/comparison';

/**
 * Default value formatter: the metric says how many decimals and which suffix.
 * A missing value is written out, never shown as zero.
 */
export function formatMetricValue(value: number | null, metric: ComparisonMetric): string {
  if (value === null) return 'sem dados';
  const decimals = metric.decimals ?? 0;
  const formatted = value.toLocaleString('pt-PT', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `${formatted}${metric.suffix ?? ''}`;
}

export interface ComparisonBarsProps {
  metrics: ComparisonMetric[];
  nameA: string;
  nameB: string;
  /** Party colour, shown as a small sample by the name. The bars are always ink. */
  colorA?: string | null;
  colorB?: string | null;
}

function Bar({
  name,
  color,
  value,
  max,
  metric,
}: {
  name: string;
  color?: string | null;
  value: number | null;
  max: number;
  metric: ComparisonMetric;
}) {
  return (
    <div className="type-narrow grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 md:grid-cols-[11rem_1fr_7rem]">
      {color ? <PartyMark acronym={name} color={color} /> : <span>{name}</span>}
      <div
        aria-hidden="true"
        className="h-4 border-neutral-12 border-l-2 max-md:order-last max-md:col-span-2"
      >
        <div
          className="h-full bg-neutral-12"
          style={{ width: `${value === null ? 0 : (value / max) * 100}%` }}
        />
      </div>
      <span className="text-right font-semibold text-lg leading-tight">
        {formatMetricValue(value, metric)}
      </span>
    </div>
  );
}

/** Two entities, one figure at a time. Both bars look the same: neither one wins. */
export function ComparisonBars({ metrics, nameA, nameB, colorA, colorB }: ComparisonBarsProps) {
  return (
    <div className="space-y-7" data-testid="district-comparison-chart">
      {metrics.map((metric) => {
        const max = Math.max(metric.valueA ?? 0, metric.valueB ?? 0, 1);

        return (
          <div key={metric.label} data-testid="chart-item">
            <h3 className="mb-2">{metric.label}</h3>
            <div className="space-y-2">
              <Bar name={nameA} color={colorA} value={metric.valueA} max={max} metric={metric} />
              <Bar name={nameB} color={colorB} value={metric.valueB} max={max} metric={metric} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
