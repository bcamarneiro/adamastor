import { Link } from 'react-router-dom';
import { OfficialSource } from '@/components/DataSource';
import { ErrorState, LoadingState } from '@/components/data';
import { Section } from '@/components/layout';
import { PartyMark } from '@/components/PartyMark';
import { slugify } from '@/lib/slug';
import type { SavedDistrict } from '@/services/circle/savedDistrict';
import { useDistrictStats } from '@/services/districts';
import { useDeputiesByDistrict } from '@/services/reportCard/useDeputiesByDistrict';

const SHOWN = 5;

/**
 * The deputies in office for the reader's circle: the first few, in the order of the
 * circle's own page, and the way to all of them.
 */
export function CircleDeputies({ district }: { district: SavedDistrict }) {
  const circles = useDistrictStats();
  const circle = circles.data?.find((item) => slugify(item.name) === district.slug);
  const { data: deputies, isLoading, error, refetch } = useDeputiesByDistrict(circle?.id ?? null);

  const page = `/distrito/${district.slug}`;
  const total = deputies?.length ?? 0;
  const failed = Boolean(circles.error || error);

  return (
    <Section
      className="border-t-0 pt-0"
      title={`Eleitos por ${district.name}`}
      note={
        total > 0 ? (
          <>
            {total > SHOWN
              ? `Os primeiros ${SHOWN} de ${total} deputados em funções, por ordem alfabética.`
              : `${total === 1 ? '1 deputado' : `${total} deputados`} em funções, por ordem alfabética.`}{' '}
            <OfficialSource />
          </>
        ) : undefined
      }
      aside={
        <Link to={page} className="link">
          {total > SHOWN
            ? `Ver os ${total} eleitos por ${district.name}`
            : `Ver a página de ${district.name}`}
        </Link>
      }
    >
      {!failed && (circles.isLoading || isLoading) && <LoadingState count={SHOWN} />}

      {failed && (
        <ErrorState
          title="Não foi possível carregar os deputados deste círculo."
          onRetry={() => {
            if (circles.error) circles.refetch();
            else refetch();
          }}
        />
      )}

      {!failed && circles.data && !circle && (
        <p>Sem dados para o círculo «{district.name}». Podes escolher outro no topo da página.</p>
      )}

      {!failed && deputies && total === 0 && (
        <p>Sem dados: não há deputados em funções registados neste círculo.</p>
      )}

      {!failed && deputies && total > 0 && (
        <ul className="type-narrow max-w-2xl text-lg">
          {deputies.slice(0, SHOWN).map((deputy) => (
            <li key={deputy.id}>
              <Link
                to={`/deputado/${deputy.id}`}
                className="flex min-h-11 items-baseline gap-1.5 py-2 hover:bg-yellow hover:text-ink"
              >
                <span className="min-w-0 break-words font-semibold">{deputy.short_name}</span>
                <span className="leader" />
                <PartyMark acronym={deputy.party_acronym} color={deputy.party_color} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
