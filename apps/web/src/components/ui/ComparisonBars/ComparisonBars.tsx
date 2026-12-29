import type { ComparisonMetric } from '@/types/comparison';

/**
 * Determines if a color value is a CSS color (hex, rgb, etc.) or a Tailwind class.
 * CSS colors typically start with #, rgb, hsl, or are named colors.
 */
function isCssColor(color: string): boolean {
  return (
    color.startsWith('#') ||
    color.startsWith('rgb') ||
    color.startsWith('hsl') ||
    /^[a-z]+$/i.test(color) // Named colors like 'red', 'blue'
  );
}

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
  /** Array of metrics to compare */
  metrics: ComparisonMetric[];
  /** Display name for entity A */
  nameA: string;
  /** Display name for entity B */
  nameB: string;
  /** Color for entity A - can be a CSS color (hex, rgb) or Tailwind class (default: 'bg-accent-9') */
  colorA?: string | null;
  /** Color for entity B - can be a CSS color (hex, rgb) or Tailwind class (default: 'bg-neutral-9') */
  colorB?: string | null;
  /** Tailwind width class for the name column (default: 'w-20') */
  nameColumnWidth?: string;
}

export function ComparisonBars({
  metrics,
  nameA,
  nameB,
  colorA,
  colorB,
  nameColumnWidth = 'w-20',
}: ComparisonBarsProps) {
  // Determine if colors are CSS colors (use inline style) or Tailwind classes
  const colorAIsCss = colorA && isCssColor(colorA);
  const colorBIsCss = colorB && isCssColor(colorB);

  // Default Tailwind classes when no color is provided
  const colorAClass = colorAIsCss ? '' : colorA || 'bg-accent-9';
  const colorBClass = colorBIsCss ? '' : colorB || 'bg-neutral-9';

  return (
    <div className="space-y-4" data-testid="district-comparison-chart">
      {metrics.map((metric) => {
        const max = Math.max(metric.valueA ?? 0, metric.valueB ?? 0, 1);
        const widthA = ((metric.valueA ?? 0) / max) * 100;
        const widthB = ((metric.valueB ?? 0) / max) * 100;

        return (
          <div key={metric.label} className="space-y-2" data-testid="chart-item">
            <div className="flex items-center justify-between text-sm">
              <span className="text-neutral-11">{metric.label}</span>
            </div>

            {/* Entity A Bar */}
            <div className="flex items-center gap-2">
              <div className={`${nameColumnWidth} text-right`}>
                <span className="text-sm font-medium text-neutral-12 truncate">{nameA}</span>
              </div>
              <div className="flex-1 h-6 bg-neutral-2 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${colorAClass}`}
                  style={{
                    width: `${widthA}%`,
                    ...(colorAIsCss ? { backgroundColor: colorA } : {}),
                  }}
                />
              </div>
              <div className="w-20 text-right">
                <span className="text-sm font-semibold text-neutral-12">
                  {formatMetricValue(metric.valueA, metric)}
                </span>
              </div>
            </div>

            {/* Entity B Bar */}
            <div className="flex items-center gap-2">
              <div className={`${nameColumnWidth} text-right`}>
                <span className="text-sm font-medium text-neutral-12 truncate">{nameB}</span>
              </div>
              <div className="flex-1 h-6 bg-neutral-2 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${colorBClass}`}
                  style={{
                    width: `${widthB}%`,
                    ...(colorBIsCss ? { backgroundColor: colorB } : {}),
                  }}
                />
              </div>
              <div className="w-20 text-right">
                <span className="text-sm font-semibold text-neutral-12">
                  {formatMetricValue(metric.valueB, metric)}
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
