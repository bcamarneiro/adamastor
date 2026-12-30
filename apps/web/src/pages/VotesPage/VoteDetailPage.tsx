import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CURRENT_LEGISLATURE_LABEL } from 'shared';
import { OfficialSource } from '@/components/DataSource';
import { ErrorState, LoadingState } from '@/components/data';
import FourOFour from '@/components/FourOFour/FourOFour';
import { LegislatureBadge } from '@/components/LegislatureBadge';
import { Page, PageHeader, Section } from '@/components/layout';
import { ProposalPath, VoteSides } from '@/components/ProposalPath';
import { SEO } from '@/components/SEO';
import { ThemeLabels } from '@/components/Themes/ThemeLabels';
import { votePreview } from '@/lib/share/previews';
import { initiativeDetailsPath } from '@/services/diplomas/diplomas';
import { officialUrl, resultLabel, useVote, useVoteParties, votePath } from '@/services/votes';
import { formatDate } from '@/utils/dateUtils';
import { VoteShareButton } from './VoteShareButton';

const CRUMBS = [
  { label: 'Início', href: '/' },
  { label: 'Votações', href: '/votacoes' },
  { label: 'Votação' },
];

export function VoteDetailPage() {
  const { voteId } = useParams<{ voteId: string }>();
  const { data: vote, isError, isFetching, refetch } = useVote(voteId);
  const { data: parties } = useVoteParties(Boolean(vote));
  const initiativeId = vote?.initiatives?.external_id ?? null;
  const pathIds = useMemo(() => (initiativeId ? [initiativeId] : []), [initiativeId]);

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
  const type = vote.initiatives?.type?.trim() || null;
  const number = vote.initiatives?.number?.trim() || null;
  const date = vote.voted_at ? formatDate(vote.voted_at) : 'sem dados';
  const result = resultLabel(vote);
  const canonicalPath = votePath(vote.external_id);
  const officialHref = initiativeId ? officialUrl(initiativeId) : null;
  const initiativeName = `${type ?? 'Iniciativa'}${number ? ` n.º ${number}` : ''}`;

  // The same title and sentence the server writes into the link preview of this address.
  const preview = votePreview(vote);

  return (
    <>
      <SEO title={preview.title} description={preview.description} url={canonicalPath} />
      <Page
        cover={
          <PageHeader
            breadcrumbs={CRUMBS}
            title={<span className="block break-words text-2xl md:text-4xl">{title}</span>}
            description={
              <span data-testid="vote-cover-facts">
                Votação de{' '}
                {initiativeId ? (
                  <Link to={initiativeDetailsPath(initiativeId)} className="link">
                    {initiativeName}
                  </Link>
                ) : (
                  'iniciativa sem registo nos dados oficiais'
                )}
                . {/* The name above already says both, unless the record lacks one. */}
                {!(initiativeId && type && number) &&
                  `Tipo: ${type ?? 'sem dados'}. Número: ${number ?? 'sem dados'}. `}
                Data: {date}. Resultado: {result}.
              </span>
            }
            actions={<VoteShareButton title={title} path={canonicalPath} />}
          />
        }
      >
        <div className="max-w-3xl space-y-10">
          <div className="flex flex-col gap-6">
            <ProposalPath
              initiativeIds={pathIds}
              currentPath={canonicalPath}
              emptyText="O registo oficial não liga esta votação a nenhuma iniciativa."
            />
            <ThemeLabels initiativeExternalId={initiativeId} />
          </div>

          <Section
            title="Como votou cada grupo parlamentar"
            aside={<LegislatureBadge className="text-neutral-10 text-sm" />}
            note="Os votos são registados por grupo parlamentar; o voto individual de cada deputado só é público em votações nominais."
          >
            <p className="mb-1 font-bold">{result}</p>
            <VoteSides vote={vote} parties={parties} />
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
      </Page>
    </>
  );
}

export default VoteDetailPage;
