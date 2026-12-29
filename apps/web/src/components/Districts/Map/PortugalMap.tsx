import { useState } from 'react';
import { Link } from 'react-router-dom';
import { slugify } from '@/lib/slug';
import type { DistrictStats } from '@/lib/supabase';
import { MAINLAND_PATHS } from './mainlandPaths';

interface PortugalMapProps {
  districts: DistrictStats[];
  className?: string;
}

// Each constituency by slug. Those off the mainland are squares, to the left of it.
const districtPaths: Record<string, string> = {
  ...MAINLAND_PATHS,
  acores: 'M 0,80 L 30,80 L 30,110 L 0,110 Z',
  madeira: 'M 0,130 L 30,130 L 30,160 L 0,160 Z',
  europa: 'M 0,180 L 30,180 L 30,210 L 0,210 Z',
  'fora-da-europa': 'M 0,232 L 30,232 L 30,262 L 0,262 Z',
};

// The squares that stand for the constituencies off the mainland, and where their labels go.
const OFF_MAINLAND = [
  { label: 'Açores', y: 75 },
  { label: 'Madeira', y: 125 },
  { label: 'Europa', y: 175 },
  { label: 'Fora da Europa', y: 227 },
];

// Escalões do número de deputados em funções. Uma só cor, do claro para o
// escuro: o mapa mostra uma quantidade, não uma avaliação.
const DEPUTY_BANDS = [
  { min: 20, label: '20 ou mais', color: 'var(--map-deputies-4)' },
  { min: 10, label: '10 a 19', color: 'var(--map-deputies-3)' },
  { min: 4, label: '4 a 9', color: 'var(--map-deputies-2)' },
  { min: 1, label: '1 a 3', color: 'var(--map-deputies-1)' },
] as const;

const NO_DATA_COLOR = 'var(--map-deputies-null)';

export function getDeputyCountColor(count: number | null | undefined): string {
  if (typeof count !== 'number') return NO_DATA_COLOR;
  return DEPUTY_BANDS.find((band) => count >= band.min)?.color ?? NO_DATA_COLOR;
}

function deputiesLabel(count: number): string {
  return count === 1 ? '1 deputado' : `${count} deputados`;
}

export function PortugalMap({ districts, className }: PortugalMapProps) {
  const [active, setActive] = useState<DistrictStats | null>(null);
  const districtBySlug = new Map(districts.map((d) => [slugify(d.name), d]));

  return (
    <div className={className}>
      <svg viewBox="-2 8 226 298" className="h-auto w-full">
        <title>Mapa de Portugal: número de deputados por círculo</title>

        {OFF_MAINLAND.map(({ label, y }) => (
          <text key={label} x="0" y={y} className="fill-neutral-12 text-[8px]">
            {label}
          </text>
        ))}

        {Object.entries(districtPaths).map(([slug, path]) => {
          const district = districtBySlug.get(slug);

          return (
            <Link
              key={slug}
              to={`/distrito/${slug}`}
              aria-label={
                district ? `${district.name}, ${deputiesLabel(district.active_deputies)}` : slug
              }
              onFocus={() => setActive(district ?? null)}
              onBlur={() => setActive(null)}
              className="group outline-none"
            >
              {/* biome-ignore lint/a11y/noStaticElementInteractions: mouse handlers only name the constituency under the map; the Link is the interactive element */}
              <path
                d={path}
                fill={getDeputyCountColor(district?.active_deputies)}
                stroke="var(--map-stroke)"
                strokeWidth="1"
                strokeLinejoin="round"
                className="cursor-pointer hover:fill-ink group-focus-visible:fill-ink dark:group-focus-visible:fill-white dark:hover:fill-white"
                onMouseEnter={() => setActive(district ?? null)}
                onMouseLeave={() => setActive(null)}
              />
            </Link>
          );
        })}
      </svg>

      <div className="type-narrow mt-3 flex min-h-8 items-baseline gap-2 text-lg">
        {active && (
          <>
            <span className="font-semibold">{active.name}</span>
            <span className="leader" />
            <span>{deputiesLabel(active.active_deputies)}</span>
          </>
        )}
      </div>

      <div data-testid="map-legend" className="mt-2 text-sm">
        <p className="font-semibold">N.º de deputados</p>
        <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
          {[...DEPUTY_BANDS, { label: 'sem dados', color: NO_DATA_COLOR }].map((band) => (
            <li key={band.label} className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="size-3.5 outline outline-1 outline-neutral-12"
                style={{ backgroundColor: band.color }}
              />
              {band.label}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
