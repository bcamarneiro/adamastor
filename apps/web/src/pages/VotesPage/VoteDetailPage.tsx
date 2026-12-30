import { Link, useParams } from 'react-router-dom';
import { CURRENT_LEGISLATURE_LABEL } from 'shared';
import { OfficialSource } from '@/components/DataSource';
import { ErrorState, LoadingState } from '@/components/data';
import FourOFour from '@/components/FourOFour/FourOFour';
import { LegislatureBadge } from '@/components/LegislatureBadge';
import { Page, PageHeader, Section, SeeAlso } from '@/components/layout';
import { SEO } from '@/components/SEO';
import { ThemeLabels } from '@/components/Themes/ThemeLabels';
import { VoteOutcome } from '@/components/Votes/VoteOutcome';
import { officialUrl, resultLabel, useVote, votePath } from '@/services/votes';
import { formatDate } from '@/utils/dateUtils';
import { VoteShareButton } from './VoteShareButton';

const CRUMBS = [
  { label: 'Início', href: '/' },
  { label: 'Votações', href: '/votacoes' },
  { label: 'Votação' },
];

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid gap-x-6 gap-y-1 border-neutral-5 border-t py-3 first:border-t-0 first:pt-0 sm:grid-cols-[9rem_minmax(0,1fr)]">
      <dt className="text-neutral-10 text-sm">{label}</dt>
      <dd className="min-w-0 break-words font-semibold">{value}</dd>
    </div>
  );
}

export function VoteDetailPage() {
  const { voteId } = useParams<{ voteId: string }>();
  const { data: vote, isError, isFetching, refetch } = useVote(voteId);

  if (!vote && isFetching) {
    return (
      <Page cover={<PageHeader title="A carregar…" breadcrumbs={CRUMBS} />}>
        <LoadingState count={4} />
      </Page>
    );
  }

  if (!vote && isError) {
    return (
      <>
        <SEO title="Votação" noindex />
        <Page cover={<PageHeader title="Votação" breadcrumbs={CRUMBS} />}>
          <ErrorState
            title="Não foi possível carregar esta votação."
            onRetry={() => {
              refetch();
            }}
            action={
              <Link to="/votacoes" className="link">
                Ver todas as votações
              </Link>
            }
          />
        </Page>
      </>
    );
  }

  if (!vote) {
    return <FourOFour />;
  }

  const title = vote.initiatives?.title?.trim() || 'Sem título';
  const type = vote.initiatives?.type?.trim() || 'sem dados';
  const number = vote.initiatives?.number?.trim() || 'sem dados';
  const date = vote.voted_at ? formatDate(vote.voted_at) : 'sem dados';
  const result = resultLabel(vote);
  const canonicalPath = votePath(vote.external_id);
  const officialHref = vote.initiatives?.external_id
    ? officialUrl(vote.initiatives.external_id)
    : null;

  const typeAndNumber = [vote.initiatives?.type?.trim(), vote.initiatives?.number?.trim()]
    .filter(Boolean)
    .join(' ');
  const summary = [typeAndNumber, vote.voted_at ? `${result} a ${date}` : result]
    .filter(Boolean)
    .join(' — ');
  const description = `${summary}. Como votou cada grupo parlamentar, com dados oficiais do Parlamento.`;

  return (
    <>
      <SEO title={title} description={description} url={canonicalPath} />
      <Page
        cover={
          <PageHeader
            breadcrumbs={CRUMBS}
            title={<span className="block break-words text-2xl md:text-4xl">{title}</span>}
            actions={<VoteShareButton title={title} path={canonicalPath} />}
          />
        }
      >
        <div className="max-w-3xl space-y-10">
          <Section
            title="Dados da votação"
            aside={<LegislatureBadge className="text-neutral-10 text-sm" />}
          >
            <dl>
              <DetailRow label="Tipo" value={type} />
              <DetailRow label="Número" value={number} />
              <DetailRow label="Data" value={date} />
              <DetailRow label="Resultado" value={result} />
            </dl>
            <div className="mt-4 empty:hidden">
              <ThemeLabels initiativeExternalId={vote.initiatives?.external_id} />
            </div>
          </Section>

          <Section
            title="Como votou cada grupo parlamentar"
            note="Os votos são registados por grupo parlamentar; o voto individual de cada deputado só é público em votações nominais."
          >
            <VoteOutcome vote={vote} />
            <p className="mt-4 max-w-[65ch] text-neutral-10 text-sm">
              «A favor» apoia a proposta, «contra» rejeita-a e «abstenção» significa não votar nem a
              favor nem contra.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
              {officialHref ? (
                <a href={officialHref} target="_blank" rel="noopener noreferrer" className="btn">
                  Ver no parlamento.pt
                </a>
              ) : (
                <p className="text-neutral-10 text-sm">
                  <OfficialSource />
                </p>
              )}
              <p className="text-neutral-10 text-sm">
                Registo oficial da {CURRENT_LEGISLATURE_LABEL} no parlamento.pt.
              </p>
            </div>
          </Section>
        </div>

        <SeeAlso
          links={[
            { to: '/votacoes', label: 'Todas as votações' },
            { to: '/partidos', label: 'Partidos' },
            { to: '/initiatives', label: 'Iniciativas' },
          ]}
        />
      </Page>
    </>
  );
}

export default VoteDetailPage;
