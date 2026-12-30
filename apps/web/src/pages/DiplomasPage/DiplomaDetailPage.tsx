import { type ReactNode, useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { legislatureToRoman } from 'shared';
import { ErrorState, LoadingState } from '@/components/data';
import FourOFour from '@/components/FourOFour/FourOFour';
import { Page, PageHeader, Section } from '@/components/layout';
import { ProposalPath } from '@/components/ProposalPath';
import { SEO } from '@/components/SEO';
import { ThemeLabels } from '@/components/Themes/ThemeLabels';
import { diplomaPreview } from '@/lib/share/previews';
import {
  computeTimelineMetrics,
  DIPLOMAS_OPEN_DATA_URL,
  type DiplomaPublication,
  type DiplomaTimelineData,
  diplomaPath,
  formatDaysLabel,
  formatDiplomaRef,
  formatDurationDays,
  useDiplomaDetail,
} from '@/services/diplomas';
import { formatPortugueseDate } from '@/services/freshness/freshness';
import type { PathDiploma, PathInitiative } from '@/services/proposalPath';
import { formatDate } from '@/utils/dateUtils';

const CRUMBS = [
  { label: 'Início', href: '/' },
  { label: 'Do voto à lei', href: '/diplomas' },
  { label: 'Diploma' },
];

/** Acts that start as a decree sent for promulgation; resolutions and deliberations do not. */
const DECREE_BASED_TYPES = new Set(['Lei', 'Lei Orgânica', 'Decreto da Assembleia da República']);

function DetailRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="grid gap-x-6 gap-y-1 border-neutral-5 border-t py-3 first:border-t-0 first:pt-0 sm:grid-cols-[9rem_minmax(0,1fr)]">
      <dt className="text-neutral-10 text-sm">{label}</dt>
      <dd className="min-w-0 break-words font-semibold">{value}</dd>
    </div>
  );
}

function PublicationList({
  publications,
  fallbackType,
}: {
  publications: DiplomaPublication[];
  fallbackType: string;
}) {
  return (
    <ul className="space-y-2 text-sm">
      {publications.map((pub, index) => {
        const label = `${pub.type ?? fallbackType}${pub.number ? ` n.º ${pub.number}` : ''}${pub.date ? ` (${formatDate(pub.date)})` : ''}`;
        return (
          <li key={`${pub.date ?? 'nodate'}-${pub.number ?? index}`}>
            {pub.url ? (
              <a
                href={pub.url}
                target="_blank"
                rel="noopener noreferrer"
                className="link inline-flex min-h-9 items-center"
              >
                {label}
              </a>
            ) : (
              <span>{label}</span>
            )}
            {pub.observations && <p className="text-neutral-10">{pub.observations}</p>}
          </li>
        );
      })}
    </ul>
  );
}

/** What the page already loaded, in the shape the path reads. */
function pathInput(data: DiplomaTimelineData | null | undefined) {
  if (!data) return { ids: [] as string[], seed: undefined, own: undefined };
  const { diploma } = data;
  const ids = diploma.diploma_initiatives.map((ref) => ref.initiative_external_id).filter(Boolean);
  const seed: PathInitiative[] = data.initiatives.map((initiative) => ({
    external_id: initiative.external_id,
    title: initiative.title,
    number: initiative.number,
    type: initiative.type,
    status: initiative.status,
    submitted_at: initiative.submitted_at,
    votes: data.votes.filter((vote) => vote.initiative_id === initiative.id),
  }));
  const own: PathDiploma = {
    external_id: diploma.external_id,
    type: diploma.type,
    number: diploma.number,
    civil_year: diploma.civil_year,
    title: diploma.title,
    is_published_dr: diploma.is_published_dr,
    published_at: diploma.published_at,
    dr_url: diploma.dr_url,
    dar_published_at: diploma.dar_published_at,
    dar_number: diploma.dar_number,
    dar_url: diploma.dar_url,
    decree_external_id: diploma.decree_external_id,
    decree_number: diploma.decree_number,
    decree_year: diploma.decree_year,
    superseded_by_external_id: diploma.superseded_by_external_id,
    initiative_external_ids: ids,
  };
  return { ids, seed, own };
}

export function DiplomaDetailPage() {
  const { diplomaId } = useParams<{ diplomaId: string }>();
  const { data, isError, isFetching, refetch } = useDiplomaDetail(diplomaId);
  const path = useMemo(() => pathInput(data), [data]);

  if (!data && isFetching) {
    return (
      <Page cover={<PageHeader title="A carregar…" breadcrumbs={CRUMBS} />}>
        <LoadingState count={6} />
      </Page>
    );
  }

  if (!data && isError) {
    return (
      <>
        <SEO title="Diploma" noindex />
        <Page cover={<PageHeader title="Diploma" breadcrumbs={CRUMBS} />}>
          <ErrorState
            title="Não foi possível carregar este diploma."
            onRetry={() => {
              refetch();
            }}
            action={
              <Link to="/diplomas" className="link">
                Ver todos os diplomas
              </Link>
            }
          />
        </Page>
      </>
    );
  }

  if (!data) {
    return <FourOFour />;
  }

  const { diploma, supersededBy, lastSyncedAt } = data;
  const metrics = computeTimelineMetrics(data);
  const diplomaRef = formatDiplomaRef(diploma);
  const legislatureRoman = legislatureToRoman(diploma.legislature);
  const canonicalPath = diplomaPath(diploma.external_id);
  // The same title and sentence the server writes into the link preview of this address.
  const preview = diplomaPreview(diploma);
  const syncDateLabel = lastSyncedAt ? formatPortugueseDate(new Date(lastSyncedAt)) : 'sem dados';

  const drPublications = diploma.publications.filter((p) => p.is_dr);
  const darPublications = diploma.publications.filter((p) => p.is_dar);
  const drIssue = [diploma.dr_type, diploma.dr_number ? `n.º ${diploma.dr_number}` : null]
    .filter(Boolean)
    .join(' ');
  const dateOrNoData = (value: string | null) => (value ? formatDate(value) : 'sem dados');
  const daysOrNoData = (value: number | null) =>
    value !== null ? formatDurationDays(value) : 'sem dados';

  return (
    <>
      <SEO title={preview.title} description={preview.description} url={canonicalPath} />
      <Page
        cover={
          <PageHeader
            breadcrumbs={CRUMBS}
            title={
              <span className="block wrap-anywhere text-xl sm:text-2xl md:text-4xl">
                {diploma.title}
              </span>
            }
            aside={
              <p className="font-semibold text-lg">
                {diplomaRef}, {legislatureRoman} Legislatura
              </p>
            }
            actions={
              <div className="flex flex-wrap gap-3">
                {diploma.text_url && (
                  <a
                    href={diploma.text_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn"
                  >
                    Texto oficial
                  </a>
                )}
                {diploma.dr_url && (
                  <a
                    href={diploma.dr_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-outline"
                  >
                    Diário da República
                  </a>
                )}
              </div>
            }
          />
        }
      >
        <div className="space-y-10">
          <div className="flex flex-col gap-6">
            <ProposalPath
              initiativeIds={path.ids}
              seedInitiatives={path.seed}
              seedRefs={diploma.diploma_initiatives}
              ownDiploma={path.own}
              currentPath={canonicalPath}
              emptyText="sem dados (este diploma não tem iniciativa legislativa associada no ficheiro oficial)."
              noDecreeText={
                DECREE_BASED_TYPES.has(diploma.type)
                  ? 'sem dados (o ficheiro oficial de iniciativas não regista passos depois da votação para este diploma).'
                  : undefined
              }
            />
            <ThemeLabels item={{ type: 'diploma', externalId: diploma.external_id }} />
          </div>

          {supersededBy && (
            <div className="border-2 border-neutral-12 bg-neutral-2 p-4">
              <p className="font-semibold">
                Este registo deu lugar a{' '}
                <Link to={diplomaPath(supersededBy.external_id)} className="link">
                  {formatDiplomaRef(supersededBy)}
                </Link>
                {supersededBy.is_published_dr && supersededBy.published_at
                  ? `, publicada em Diário da República a ${formatDate(supersededBy.published_at)}.`
                  : '.'}
              </p>
            </div>
          )}

          <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)]">
            <div className="min-w-0 space-y-10">
              <Section
                title="Datas e prazos deste diploma"
                note={
                  <>
                    Datas oficiais registadas na Assembleia da República e no Diário da República. A
                    votação final é a última votação aprovada antes da publicação. Dados atualizados
                    a {syncDateLabel}. Fonte:{' '}
                    <a
                      href={DIPLOMAS_OPEN_DATA_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="link"
                    >
                      Diplomas Aprovados no parlamento.pt
                    </a>
                    .
                  </>
                }
              >
                <dl data-testid="diploma-dates">
                  <DetailRow
                    label="Entrada da iniciativa"
                    value={dateOrNoData(metrics.submittedAt)}
                  />
                  <DetailRow
                    label="Votação final"
                    value={
                      metrics.finalVoteAt
                        ? formatDate(metrics.finalVoteAt)
                        : 'sem dados (sem votações em plenário associadas a este diploma na nossa base de dados)'
                    }
                  />
                  <DetailRow
                    label="Da entrada à votação final"
                    value={daysOrNoData(metrics.daysSubmittedToVote)}
                  />
                  <DetailRow
                    label="Publicação no Diário da Assembleia da República"
                    value={
                      metrics.darPublishedAt
                        ? `${formatDate(metrics.darPublishedAt)}${diploma.dar_number ? `, DAR II série A n.º ${diploma.dar_number}` : ''}`
                        : 'sem dados'
                    }
                  />
                  <DetailRow
                    label="Da votação final ao DAR"
                    value={daysOrNoData(metrics.daysVoteToDar)}
                  />
                  <DetailRow
                    label="Publicação em Diário da República"
                    value={
                      diploma.is_published_dr
                        ? `${dateOrNoData(metrics.publishedAt)}${drIssue ? `, ${drIssue}` : ''}`
                        : diploma.type === 'Deliberação'
                          ? 'Não aplicável: as deliberações são decisões internas publicadas apenas no Diário da Assembleia da República.'
                          : 'Sem publicação em Diário da República registada (sem dados).'
                    }
                  />
                  <DetailRow
                    label="Do DAR ao DR"
                    value={
                      metrics.darAfterDr
                        ? 'sem dados (o DAR foi publicado após o Diário da República)'
                        : daysOrNoData(metrics.daysDarToDr)
                    }
                  />
                  <DetailRow
                    label="Da votação final ao DR"
                    value={
                      metrics.daysVoteToPublished !== null
                        ? formatDaysLabel(metrics.daysVoteToPublished)
                        : 'sem dados'
                    }
                  />
                </dl>

                {drPublications.length > 0 && (
                  <div className="mt-5 border-neutral-5 border-t pt-4">
                    <h3 className="mb-2 text-base">Publicações em Diário da República</h3>
                    <PublicationList
                      publications={drPublications}
                      fallbackType="Diário da República"
                    />
                  </div>
                )}
              </Section>

              {diploma.observations && (
                <Section title="Observações oficiais">
                  <p className="max-w-[65ch] break-words">{diploma.observations}</p>
                </Section>
              )}
            </div>

            {/* Sidebar metadata */}
            <div className="min-w-0 space-y-10">
              <Section title="Dados do diploma">
                <dl>
                  <DetailRow label="Tipo" value={diploma.type} />
                  <DetailRow label="Número" value={diploma.number ?? 'sem dados'} />
                  <DetailRow
                    label="Ano civil"
                    value={diploma.civil_year ? String(diploma.civil_year) : 'sem dados'}
                  />
                  <DetailRow
                    label="Sessão legislativa"
                    value={diploma.session ? `${diploma.session}.ª sessão` : 'sem dados'}
                  />
                  <DetailRow label="Legislatura" value={`${legislatureRoman} Legislatura`} />
                  <DetailRow label="Dados atualizados a" value={syncDateLabel} />
                </dl>

                {darPublications.length > 0 && (
                  <div className="mt-5 border-neutral-5 border-t pt-4">
                    <h3 className="mb-2 text-base">Publicações no DAR</h3>
                    <PublicationList publications={darPublications} fallbackType="DAR" />
                  </div>
                )}

                <p className="mt-5 border-neutral-5 border-t pt-4 text-neutral-10 text-sm">
                  Dados atualizados a {syncDateLabel}. Fonte:{' '}
                  <a
                    href={DIPLOMAS_OPEN_DATA_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="link"
                  >
                    Diplomas Aprovados no parlamento.pt
                  </a>{' '}
                  (registo n.º {diploma.external_id}).
                </p>
              </Section>
            </div>
          </div>
        </div>
      </Page>
    </>
  );
}

export default DiplomaDetailPage;
