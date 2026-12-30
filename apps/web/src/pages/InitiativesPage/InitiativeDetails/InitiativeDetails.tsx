import type React from 'react';
import { Link, useParams } from 'react-router-dom';
import { legislatureToRoman } from 'shared';
import { OfficialSource } from '@/components/DataSource';
import { DecreeStepsSection } from '@/components/Decrees/DecreeStepsSection';
import { ErrorState, LoadingState } from '@/components/data';
import { Page, PageHeader, Section } from '@/components/layout';
import { PartyMark } from '@/components/PartyMark';
import { SEO } from '@/components/SEO';
import { ThemeLabels } from '@/components/Themes/ThemeLabels';
import { VoteOutcome } from '@/components/Votes/VoteOutcome';
import { readableName } from '@/lib/names';
import { initiativePreview } from '@/lib/share/previews';
import { useDecreeSummary, useDecreesByInitiative } from '@/services/decrees';
import { diplomaPath, formatDiplomaRef, useDiplomasByInitiative } from '@/services/diplomas';
import {
  initiativeOfficialUrl,
  initiativeTypeLabel,
  useInitiativeDetail,
} from '@/services/initiatives';
import { formatDate } from '@/utils/dateUtils';

const crumbs = [
  { label: 'Início', href: '/' },
  { label: 'Iniciativas', href: '/initiatives' },
  { label: 'Detalhes' },
];

const InitiativeDetails: React.FC = () => {
  const { selectedInitiativeId } = useParams<{
    selectedInitiativeId: string;
  }>();

  const {
    data: initiative,
    isLoading,
    isError,
    refetch,
  } = useInitiativeDetail(selectedInitiativeId);
  const { data: relatedDiplomas } = useDiplomasByInitiative(
    initiative?.external_id ?? selectedInitiativeId
  );

  const { data: decrees } = useDecreesByInitiative(initiative?.external_id);
  const { data: decreeSummary } = useDecreeSummary();

  if (isLoading) {
    return (
      <Page cover={<PageHeader title="Iniciativas" breadcrumbs={crumbs} />}>
        <LoadingState count={8} />
      </Page>
    );
  }

  if (isError) {
    return (
      <Page cover={<PageHeader title="Iniciativas" breadcrumbs={crumbs} />}>
        <ErrorState title="Erro ao carregar a iniciativa" onRetry={() => refetch()} />
      </Page>
    );
  }

  if (!initiative) {
    return (
      <>
        <SEO title="Iniciativa não encontrada" noindex />
        <Page
          cover={
            <PageHeader
              title="Iniciativa não encontrada"
              description="O endereço pode estar errado, ou a iniciativa não está nos dados atuais da Assembleia da República."
              breadcrumbs={crumbs}
            />
          }
        >
          <Link to="/initiatives" className="btn">
            Ver todas as iniciativas
          </Link>
        </Page>
      </>
    );
  }

  const typeLabel = initiativeTypeLabel(initiative);
  const statusLabel = initiative.status?.trim() || 'sem dados';
  const submittedLabel = initiative.submitted_at
    ? formatDate(initiative.submitted_at)
    : 'sem dados';
  const legislatureRoman = legislatureToRoman(initiative.legislature);
  const sourceHref = initiativeOfficialUrl(initiative);
  const authors = initiative.authors ?? [];
  // The same title and sentence the server writes into the link preview of this address.
  const preview = initiativePreview(initiative);

  return (
    <>
      <SEO title={preview.title} description={preview.description} url={preview.path} />
      <Page
        cover={
          <PageHeader
            title={
              // Legislative titles run to several lines: smaller than a section name.
              <span className="block break-words text-2xl md:text-4xl">{initiative.title}</span>
            }
            aside={
              <p className="font-semibold text-lg">
                {typeLabel}
                {initiative.number ? ` n.º ${initiative.number}` : ''}, {legislatureRoman}{' '}
                Legislatura
              </p>
            }
            breadcrumbs={crumbs}
            actions={
              <a href={sourceHref} target="_blank" rel="noopener noreferrer" className="btn">
                Ver no parlamento.pt
              </a>
            }
          />
        }
      >
        <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)]">
          <div className="flex min-w-0 flex-col gap-10">
            <ThemeLabels initiativeExternalId={initiative.external_id} />
            <Section title="Votações">
              {initiative.party_votes.length > 0 ? (
                <>
                  <p className="mb-4 max-w-[65ch] text-neutral-10 text-sm">
                    Os votos são registados por grupo parlamentar; o voto individual de cada
                    deputado só é público em votações nominais.
                  </p>
                  <ul>
                    {initiative.party_votes.map((vote) => (
                      <li
                        key={vote.id}
                        className="grid gap-x-6 gap-y-2 border-neutral-5 border-t py-4 first:border-t-0 first:pt-0 sm:grid-cols-[8rem_minmax(0,1fr)]"
                      >
                        <div className="text-neutral-10 text-sm tabular-nums">
                          <p className="font-semibold text-neutral-12">
                            {formatDate(vote.voted_at)}
                          </p>
                          {vote.session_number != null && <p>Reunião n.º {vote.session_number}</p>}
                        </div>
                        <VoteOutcome vote={vote} />
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="max-w-[65ch] text-neutral-10">
                  Sem votações registadas nos dados disponíveis. Consulta o registo completo no{' '}
                  <a href={sourceHref} target="_blank" rel="noopener noreferrer" className="link">
                    parlamento.pt
                  </a>
                  .
                </p>
              )}
            </Section>

            <DecreeStepsSection
              decrees={decrees}
              lastSyncedAt={decreeSummary?.last_synced_at}
              currentInitiativeId={initiative.external_id}
            />

            {authors.length > 0 && (
              <Section title="Autores">
                <ul className="type-narrow border-neutral-5 border-t">
                  {authors.map((author) => (
                    <li key={author.id} className="border-neutral-5 border-b">
                      <Link
                        to={`/deputado/${author.id}`}
                        className="flex min-h-11 flex-wrap items-center justify-between gap-2 py-2 hover:bg-yellow hover:text-ink"
                      >
                        <span className="font-semibold">
                          {readableName(author.short_name || author.name)}
                        </span>
                        {author.party_acronym && (
                          <PartyMark acronym={author.party_acronym} color={author.party_color} />
                        )}
                      </Link>
                    </li>
                  ))}
                </ul>
              </Section>
            )}
          </div>

          <div className="flex min-w-0 flex-col gap-10">
            <Section title="Resumo">
              <dl>
                <dt className="text-neutral-10 text-sm">Tipo</dt>
                <dd className="break-words font-bold text-lg">{typeLabel}</dd>
                <dt className="mt-3 text-neutral-10 text-sm">Número</dt>
                <dd className="font-bold text-lg tabular-nums">
                  {initiative.number?.trim() || 'sem dados'}
                </dd>
                <dt className="mt-3 text-neutral-10 text-sm">Última fase registada</dt>
                <dd className="break-words font-bold text-lg">{statusLabel}</dd>
                <dt className="mt-3 text-neutral-10 text-sm">Data de entrada</dt>
                <dd className="font-bold text-lg tabular-nums">{submittedLabel}</dd>
                <dt className="mt-3 text-neutral-10 text-sm">Legislatura</dt>
                <dd className="font-bold text-lg">{legislatureRoman} Legislatura</dd>
              </dl>
              <p className="mt-6 text-neutral-10 text-sm">
                <OfficialSource />
              </p>
            </Section>

            {relatedDiplomas && relatedDiplomas.length > 0 && (
              <Section title="Deu origem a">
                <ul className="space-y-3">
                  {relatedDiplomas.map((diploma) => (
                    <li
                      key={diploma.external_id}
                      className="border-neutral-5 border-t pt-3 first:border-t-0 first:pt-0"
                    >
                      <Link
                        to={diplomaPath(diploma.external_id)}
                        className="link block break-words font-bold"
                      >
                        {formatDiplomaRef(diploma)}
                      </Link>
                      <p className="mt-0.5 break-words text-sm">{diploma.title}</p>
                      <p className="mt-1 text-neutral-10 text-sm">
                        {diploma.is_published_dr && diploma.published_at
                          ? `Publicado em Diário da República a ${formatDate(diploma.published_at)}`
                          : diploma.dar_published_at
                            ? `Sem publicação em Diário da República registada (DAR a ${formatDate(diploma.dar_published_at)})`
                            : 'Sem publicação em Diário da República registada'}
                      </p>
                    </li>
                  ))}
                </ul>
              </Section>
            )}
          </div>
        </div>
      </Page>
    </>
  );
};

export default InitiativeDetails;
