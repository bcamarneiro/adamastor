import { Link, useParams } from 'react-router-dom';
import { legislatureToRoman } from 'shared';
import { DecreeStepsSection } from '@/components/Decrees/DecreeStepsSection';
import { ErrorState, LoadingState } from '@/components/data';
import FourOFour from '@/components/FourOFour/FourOFour';
import { Page, PageHeader, Section, SeeAlso } from '@/components/layout';
import { SEO } from '@/components/SEO';
import { diplomaPreview } from '@/lib/share/previews';
import { useDecreeSummary, useDecreesByDiploma } from '@/services/decrees';
import {
  computeTimelineMetrics,
  DIPLOMAS_OPEN_DATA_URL,
  type DiplomaRelatedVote,
  diplomaPath,
  filterRelevantVotes,
  formatDaysLabel,
  formatDiplomaRef,
  formatDurationDays,
  initiativeDetailsPath,
  initiativeTypeName,
  useDiplomaDetail,
} from '@/services/diplomas';
import { formatPortugueseDate } from '@/services/freshness/freshness';
import { officialUrl, resultLabel, votePath } from '@/services/votes/votes';
import { formatDate } from '@/utils/dateUtils';

const CRUMBS = [
  { label: 'Início', href: '/' },
  { label: 'Do voto à lei', href: '/diplomas' },
  { label: 'Diploma' },
];

/** Acts that start as a decree sent for promulgation; resolutions and deliberations do not. */
const DECREE_BASED_TYPES = new Set(['Lei', 'Lei Orgânica', 'Decreto da Assembleia da República']);

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid gap-x-6 gap-y-1 border-neutral-5 border-t py-3 first:border-t-0 first:pt-0 sm:grid-cols-[9rem_minmax(0,1fr)]">
      <dt className="text-neutral-10 text-sm">{label}</dt>
      <dd className="min-w-0 break-words font-semibold">{value}</dd>
    </div>
  );
}

function formatVoteLinkLabel(vote: DiplomaRelatedVote, index: number, totalVotes: number): string {
  const base = `${formatDate(vote.voted_at)} — ${resultLabel(vote)}`;
  const sessionSuffix = vote.session_number ? ` (reunião n.º ${vote.session_number})` : '';
  if (totalVotes > 1) {
    return `${index + 1}.ª votação — ${base}${sessionSuffix}`;
  }
  return `${base}${sessionSuffix}`;
}

export function DiplomaDetailPage() {
  const { diplomaId } = useParams<{ diplomaId: string }>();
  const { data, isError, isFetching, refetch } = useDiplomaDetail(diplomaId);
  const { data: decrees, isLoading: isDecreesLoading } = useDecreesByDiploma(
    data?.diploma.external_id
  );
  const { data: decreeSummary } = useDecreeSummary();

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

  const { diploma, supersededBy, initiatives, lastSyncedAt } = data;
  const relevantVotes = filterRelevantVotes(data);
  const metrics = computeTimelineMetrics(data);
  const diplomaRef = formatDiplomaRef(diploma);
  const legislatureRoman = legislatureToRoman(diploma.legislature);
  const canonicalPath = diplomaPath(diploma.external_id);
  // The same title and sentence the server writes into the link preview of this address.
  const preview = diplomaPreview(diploma);
  const initiativesByExt = new Map(initiatives.map((ini) => [ini.external_id, ini]));
  const syncDateLabel = lastSyncedAt ? formatPortugueseDate(new Date(lastSyncedAt)) : 'sem dados';

  const drPublications = diploma.publications.filter((p) => p.is_dr);
  const darPublications = diploma.publications.filter((p) => p.is_dar);

  const darEntryLabel =
    diploma.decree_number && diploma.decree_year
      ? `Decreto da Assembleia da República n.º ${diploma.decree_number}/${diploma.decree_year}`
      : diploma.decree_number
        ? `Decreto da Assembleia da República n.º ${diploma.decree_number}`
        : diploma.type === 'Decreto da Assembleia da República' ||
            diploma.type === 'Resolução' ||
            diploma.type === 'Deliberação'
          ? diplomaRef
          : diploma.dar_published_at
            ? 'Texto publicado no DAR'
            : null;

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
              {/* Plain 4-step timeline */}
              <Section
                title="Percurso do voto à lei"
                note={
                  <>
                    Datas oficiais registadas na Assembleia da República e no Diário da República.
                    Passos sem data registada mostram «sem dados». Dados atualizados a{' '}
                    {syncDateLabel}. Fonte:{' '}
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
                <ol className="space-y-0">
                  {/* Step 1: Initiative submitted */}
                  <li className="grid gap-x-6 gap-y-2 border-neutral-12 border-t-2 py-5 first:border-t-0 first:pt-0 sm:grid-cols-[9rem_minmax(0,1fr)]">
                    <div className="type-narrow text-neutral-10 text-sm">
                      <p className="font-bold text-neutral-12">1. Iniciativa</p>
                      <p className="mt-1">
                        {metrics.submittedAt ? formatDate(metrics.submittedAt) : 'sem dados'}
                      </p>
                    </div>
                    <div className="min-w-0 space-y-2">
                      <h3 className="text-base">Iniciativa apresentada</h3>
                      {diploma.diploma_initiatives.length > 0 ? (
                        <ul className="space-y-2">
                          {diploma.diploma_initiatives.map((ref) => {
                            const matched = initiativesByExt.get(ref.initiative_external_id);
                            const label = matched?.title
                              ? matched.title
                              : `${initiativeTypeName(ref.initiative_type)}${ref.initiative_number ? ` n.º ${ref.initiative_number}` : ''} (ID ${ref.initiative_external_id})`;
                            return (
                              <li
                                key={ref.initiative_external_id}
                                className="border-neutral-5 border-t pt-2 first:border-t-0 first:pt-0"
                              >
                                <p className="break-words font-semibold">
                                  {matched ? (
                                    <Link
                                      to={initiativeDetailsPath(ref.initiative_external_id)}
                                      className="link"
                                    >
                                      {label}
                                    </Link>
                                  ) : (
                                    label
                                  )}
                                </p>
                                <p className="mt-0.5 text-neutral-10 text-sm">
                                  {matched?.type || initiativeTypeName(ref.initiative_type)}
                                  {ref.initiative_number ? ` n.º ${ref.initiative_number}` : ''}
                                  {' · '}
                                  Entrada:{' '}
                                  {matched?.submitted_at
                                    ? formatDate(matched.submitted_at)
                                    : 'sem dados'}
                                </p>
                                <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                                  {matched && (
                                    <Link
                                      to={initiativeDetailsPath(ref.initiative_external_id)}
                                      className="link inline-flex min-h-9 items-center"
                                    >
                                      Ver iniciativa
                                      <span className="sr-only">: {label}</span>
                                    </Link>
                                  )}
                                  <a
                                    href={officialUrl(ref.initiative_external_id)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="link inline-flex min-h-9 items-center"
                                  >
                                    Ver no parlamento.pt
                                    <span className="sr-only">: {label}</span>
                                  </a>
                                  {ref.initiative_text_url && (
                                    <a
                                      href={ref.initiative_text_url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="link inline-flex min-h-9 items-center"
                                    >
                                      Texto da iniciativa
                                      <span className="sr-only">: {label}</span>
                                    </a>
                                  )}
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      ) : (
                        <p className="text-neutral-10 text-sm">
                          sem dados (este diploma não tem iniciativa legislativa associada no
                          ficheiro oficial).
                        </p>
                      )}
                    </div>
                  </li>

                  {/* Step 2: Plenary votes */}
                  <li className="grid gap-x-6 gap-y-2 border-neutral-12 border-t-2 py-5 sm:grid-cols-[9rem_minmax(0,1fr)]">
                    <div className="type-narrow text-neutral-10 text-sm">
                      <p className="font-bold text-neutral-12">2. Votações</p>
                      <p className="mt-1">
                        {metrics.finalVoteAt ? formatDate(metrics.finalVoteAt) : 'sem dados'}
                      </p>
                      {metrics.daysSubmittedToVote !== null && (
                        <p className="mt-1">
                          {formatDurationDays(metrics.daysSubmittedToVote)} após a entrega
                        </p>
                      )}
                    </div>
                    <div className="min-w-0 space-y-2">
                      <h3 className="text-base">Votações em plenário</h3>
                      {relevantVotes.length > 0 ? (
                        <>
                          <ul className="space-y-2">
                            {relevantVotes.map((vote, index) => (
                              <li
                                key={vote.external_id}
                                className="border-neutral-5 border-t pt-2 first:border-t-0 first:pt-0"
                              >
                                <Link
                                  to={votePath(vote.external_id)}
                                  className="link inline-flex min-h-9 items-center font-semibold"
                                >
                                  {formatVoteLinkLabel(vote, index, relevantVotes.length)}
                                </Link>
                              </li>
                            ))}
                          </ul>
                          <p className="text-neutral-10 text-sm">
                            Os votos são registados por grupo parlamentar; o voto individual só é
                            público em votações nominais.
                          </p>
                        </>
                      ) : (
                        <p className="text-neutral-10 text-sm">
                          sem votações registadas (sem dados de votações em plenário associadas a
                          este diploma na nossa base de dados).
                        </p>
                      )}
                    </div>
                  </li>

                  {/* Step 3: Publication in Diário da Assembleia da República (DAR II série A) */}
                  <li className="grid gap-x-6 gap-y-2 border-neutral-12 border-t-2 py-5 sm:grid-cols-[9rem_minmax(0,1fr)]">
                    <div className="type-narrow text-neutral-10 text-sm">
                      <p className="font-bold text-neutral-12">3. Publicação no DAR</p>
                      <p className="mt-1">
                        {metrics.darPublishedAt ? formatDate(metrics.darPublishedAt) : 'sem dados'}
                      </p>
                      {metrics.daysVoteToDar !== null && (
                        <p className="mt-1">
                          {formatDurationDays(metrics.daysVoteToDar)} entre a votação final e o DAR
                        </p>
                      )}
                    </div>
                    <div className="min-w-0 space-y-2">
                      <h3 className="text-base">Publicação no Diário da Assembleia da República</h3>
                      {darEntryLabel ? (
                        <>
                          <p className="font-semibold">{darEntryLabel}</p>
                          <p className="text-neutral-10 text-sm">
                            {diploma.dar_published_at
                              ? `Publicado em DAR II série A${diploma.dar_number ? ` n.º ${diploma.dar_number}` : ''} a ${formatDate(diploma.dar_published_at)}.`
                              : 'Data de publicação no Diário da Assembleia da República: sem dados.'}
                          </p>
                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                            {diploma.dar_url && (
                              <a
                                href={diploma.dar_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="link inline-flex min-h-9 items-center"
                              >
                                Ver no Diário da Assembleia
                              </a>
                            )}
                            {diploma.decree_external_id &&
                              diploma.decree_external_id !== diploma.external_id && (
                                <Link
                                  to={diplomaPath(diploma.decree_external_id)}
                                  className="link inline-flex min-h-9 items-center"
                                >
                                  Ver registo do decreto/resolução
                                </Link>
                              )}
                          </div>
                        </>
                      ) : (
                        <p className="text-neutral-10 text-sm">sem dados</p>
                      )}
                    </div>
                  </li>

                  {/* Step 4: Published in Diário da República */}
                  <li className="grid gap-x-6 gap-y-2 border-neutral-12 border-t-2 py-5 sm:grid-cols-[9rem_minmax(0,1fr)]">
                    <div className="type-narrow text-neutral-10 text-sm">
                      <p className="font-bold text-neutral-12">4. Publicação em DR</p>
                      <p className="mt-1">
                        {metrics.publishedAt ? formatDate(metrics.publishedAt) : 'sem dados'}
                      </p>
                      {metrics.daysDarToDr !== null && (
                        <p className="mt-1">{formatDurationDays(metrics.daysDarToDr)} após o DAR</p>
                      )}
                      {metrics.darAfterDr && (
                        <p className="mt-1">
                          Intervalo DAR → DR: sem dados (o DAR foi publicado após o Diário da
                          República)
                        </p>
                      )}
                      {metrics.daysVoteToPublished !== null && (
                        <p className="mt-1 font-semibold text-neutral-12">
                          {formatDaysLabel(metrics.daysVoteToPublished)} desde a votação final
                        </p>
                      )}
                    </div>
                    <div className="min-w-0 space-y-2">
                      <h3 className="text-base">Publicado em Diário da República</h3>
                      {diploma.is_published_dr ? (
                        <>
                          <p className="font-semibold">
                            {diplomaRef}
                            {diploma.published_at ? `, a ${formatDate(diploma.published_at)}` : ''}
                          </p>
                          <p className="text-neutral-10 text-sm">
                            {[
                              diploma.dr_type,
                              diploma.dr_number ? `n.º ${diploma.dr_number}` : null,
                            ]
                              .filter(Boolean)
                              .join(' ') || 'Diário da República'}
                          </p>
                          {drPublications.length > 0 ? (
                            <ul className="space-y-1 text-sm">
                              {drPublications.map((pub, index) => (
                                <li
                                  key={`${pub.date ?? 'nodate'}-${pub.number ?? index}`}
                                  className="border-neutral-5 border-t pt-1.5 first:border-t-0 first:pt-0"
                                >
                                  {pub.url ? (
                                    <a
                                      href={pub.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="link inline-flex min-h-9 items-center font-semibold"
                                    >
                                      {pub.type ?? 'Diário da República'}
                                      {pub.number ? ` n.º ${pub.number}` : ''}
                                      {pub.date ? ` (${formatDate(pub.date)})` : ''}
                                    </a>
                                  ) : (
                                    <span>
                                      {pub.type ?? 'Diário da República'}
                                      {pub.number ? ` n.º ${pub.number}` : ''}
                                      {pub.date ? ` (${formatDate(pub.date)})` : ''}
                                    </span>
                                  )}
                                  {pub.observations && (
                                    <p className="text-neutral-10">{pub.observations}</p>
                                  )}
                                </li>
                              ))}
                            </ul>
                          ) : diploma.dr_url ? (
                            <a
                              href={diploma.dr_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="link inline-flex min-h-9 items-center text-sm"
                            >
                              Abrir no Diário da República
                            </a>
                          ) : null}
                        </>
                      ) : diploma.type === 'Deliberação' ? (
                        <p className="text-neutral-10 text-sm">
                          Não aplicável — as deliberações são decisões internas publicadas apenas no
                          Diário da Assembleia da República.
                        </p>
                      ) : (
                        <p className="text-neutral-10 text-sm">
                          Sem publicação em Diário da República registada (sem dados).
                        </p>
                      )}
                    </div>
                  </li>
                </ol>
              </Section>

              {!isDecreesLoading && (
                <DecreeStepsSection
                  decrees={decrees}
                  lastSyncedAt={decreeSummary?.last_synced_at}
                  currentDiplomaId={diploma.external_id}
                  emptyText={
                    DECREE_BASED_TYPES.has(diploma.type)
                      ? 'sem dados (o ficheiro oficial de iniciativas não regista passos depois da votação para este diploma).'
                      : undefined
                  }
                />
              )}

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
                  <DetailRow
                    label="Da votação final ao DR"
                    value={
                      metrics.daysVoteToPublished !== null
                        ? formatDaysLabel(metrics.daysVoteToPublished)
                        : 'sem dados'
                    }
                  />
                  <DetailRow label="Dados atualizados a" value={syncDateLabel} />
                </dl>

                {darPublications.length > 0 && (
                  <div className="mt-5 border-neutral-5 border-t pt-4">
                    <h3 className="mb-2 text-base">Publicações no DAR</h3>
                    <ul className="space-y-2 text-sm">
                      {darPublications.map((pub, index) => (
                        <li key={`${pub.date ?? 'nodate'}-${pub.number ?? index}`}>
                          {pub.url ? (
                            <a
                              href={pub.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="link inline-flex min-h-9 items-center"
                            >
                              {pub.type ?? 'DAR'}
                              {pub.number ? ` n.º ${pub.number}` : ''}
                              {pub.date ? ` (${formatDate(pub.date)})` : ''}
                            </a>
                          ) : (
                            <span>
                              {pub.type ?? 'DAR'}
                              {pub.number ? ` n.º ${pub.number}` : ''}
                              {pub.date ? ` (${formatDate(pub.date)})` : ''}
                            </span>
                          )}
                          {pub.observations && (
                            <p className="text-neutral-10">{pub.observations}</p>
                          )}
                        </li>
                      ))}
                    </ul>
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

        <SeeAlso
          links={[
            { to: '/diplomas', label: 'Todos os diplomas' },
            { to: '/votacoes', label: 'Votações' },
            { to: '/initiatives', label: 'Iniciativas' },
          ]}
        />
      </Page>
    </>
  );
}

export default DiplomaDetailPage;
