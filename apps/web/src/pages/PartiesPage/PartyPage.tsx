import { Link, useParams } from 'react-router-dom';
import { OfficialSource } from '@/components/DataSource';
import { ErrorState, LoadingState } from '@/components/data';
import { LegislatureBadge } from '@/components/LegislatureBadge';
import { BackButton, Page, PageHeader, SeeAlso } from '@/components/layout';
import { PartyMark } from '@/components/PartyMark';
import { PartyDeputyList } from '@/components/ReportCard/PartyDeputyList';
import { SEO } from '@/components/SEO';
import { SIGNATURES_NOTE } from '@/lib/deputyIndicators';
import { usePartyStats } from '@/services/parties';
import { useDeputiesByParty } from '@/services/reportCard';

function Fact({ label, value, testId }: { label: string; value: string; testId?: string }) {
  return (
    <div data-testid={testId} className="type-narrow flex items-baseline gap-2 py-1.5 text-lg">
      <dt className="flex grow items-baseline gap-2">
        {label}
        <span aria-hidden="true" className="leader" />
      </dt>
      <dd className="font-semibold text-xl">{value}</dd>
    </div>
  );
}

export function PartyPage() {
  const { partySlug } = useParams<{ partySlug: string }>();
  const { data: parties, isLoading, isFetching, isError, refetch } = usePartyStats();

  // Find party by slug (case-insensitive acronym match)
  const party = parties?.find((p) => p.acronym.toLowerCase() === partySlug?.toLowerCase());

  const { data: deputies = [], isLoading: deputiesLoading } = useDeputiesByParty(party?.id || null);

  if (isLoading || (!parties && isFetching)) {
    return (
      <Page cover={<PageHeader title="A carregar…" />}>
        <LoadingState />
      </Page>
    );
  }

  if (!parties && isError) {
    return (
      <>
        <SEO title="Partido" noindex />
        <Page cover={<PageHeader title="Partido" />}>
          <ErrorState
            title="Não foi possível carregar este partido"
            onRetry={() => refetch()}
            action={
              <Link to="/partidos" className="link">
                Ver todos os partidos
              </Link>
            }
          />
        </Page>
      </>
    );
  }

  if (!party) {
    return (
      <>
        <SEO title="Partido não encontrado" noindex />
        <Page
          cover={
            <PageHeader
              title="Partido não encontrado"
              description="O endereço não corresponde a nenhum partido com deputados em funções."
            />
          }
        >
          <Link to="/partidos" className="btn">
            Ver todos os partidos
          </Link>
        </Page>
      </>
    );
  }

  const attendance =
    typeof party.avg_attendance_rate === 'number'
      ? `${party.avg_attendance_rate.toFixed(1).replace('.', ',')} %`
      : 'sem dados';

  return (
    <>
      <SEO
        title={`${party.acronym} - ${party.name}`}
        description={`O ${party.acronym} na Assembleia da República: ${party.deputy_count} deputados, ${party.total_proposals ?? 0} assinaturas em iniciativas. Dados oficiais do Parlamento.`}
        url={`/partidos/${partySlug}`}
      />
      <Page
        cover={
          <PageHeader
            title={<PartyMark acronym={party.acronym} color={party.color} />}
            aside={<LegislatureBadge className="font-semibold text-lg" />}
            description={party.name}
            actions={<BackButton />}
          />
        }
      >
        <dl className="max-w-xl">
          <Fact label="Deputados" value={String(party.deputy_count)} />
          <Fact label="Assinaturas em iniciativas" value={String(party.total_proposals ?? 0)} />
          <Fact
            label="Intervenções"
            value={
              party.total_interventions === null ? 'sem dados' : String(party.total_interventions)
            }
          />
          <Fact
            label="Presenças em plenário (média)"
            value={attendance}
            testId="party-attendance"
          />
        </dl>
        <p className="mt-3 mb-12 max-w-[65ch] text-neutral-10 text-sm">
          {SIGNATURES_NOTE} <OfficialSource />
        </p>

        <PartyDeputyList
          partyAcronym={party.acronym}
          deputies={deputies}
          isLoading={deputiesLoading}
        />

        <SeeAlso
          links={[
            { to: '/partidos/comparar', label: 'Comparar partidos' },
            { to: '/votacoes', label: 'Votações' },
            { to: '/initiatives', label: 'Iniciativas' },
            { to: '/lista', label: 'Todos os deputados' },
          ]}
        />
      </Page>
    </>
  );
}

export default PartyPage;
