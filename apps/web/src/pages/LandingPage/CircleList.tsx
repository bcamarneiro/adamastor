import { Link } from 'react-router-dom';
import { OfficialSource } from '@/components/DataSource';
import { Section } from '@/components/layout';
import { slugify } from '@/lib/slug';
import { useDistrictStats } from '@/services/districts';

/** Every circle and how many deputies sit for it now, set like a directory. */
export function CircleList() {
  const { data: circles, isLoading, error } = useDistrictStats();

  return (
    <Section
      className="border-t-0 pt-0"
      title="Círculos eleitorais"
      note={
        <>
          Por ordem alfabética, com o número de deputados em funções em cada um. <OfficialSource />
        </>
      }
      aside={
        <Link to="/distritos" className="link">
          Ver no mapa
        </Link>
      }
    >
      {error && (
        <p>
          Não foi possível carregar os círculos.{' '}
          <Link to="/distritos" className="link">
            Tenta na página dos distritos
          </Link>
          .
        </p>
      )}

      {isLoading && <div className="h-[58rem] sm:h-[30rem] lg:h-[21rem]" />}

      {circles && (
        <ul className="type-narrow gap-x-10 text-lg sm:columns-2 lg:columns-3">
          {circles.map((circle) => (
            <li key={circle.id} className="break-inside-avoid">
              <Link
                to={`/distrito/${slugify(circle.name)}`}
                className="group flex min-h-10 items-baseline gap-1.5 py-1.5 hover:bg-yellow hover:text-ink"
              >
                <span className="font-semibold">{circle.name}</span>
                <span className="leader" />
                <span className="font-semibold">
                  {circle.active_deputies}
                  <span className="sr-only">
                    {circle.active_deputies === 1 ? ' deputado' : ' deputados'}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
