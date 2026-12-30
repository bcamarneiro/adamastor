import type React from 'react';
import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { legislatureToRoman } from 'shared';
import { OfficialSource } from '@/components/DataSource';
import { ErrorState, LoadingState } from '@/components/data';
import { Page, PageHeader, Section } from '@/components/layout';
import { PartyMark } from '@/components/PartyMark';
import { ProposalPath } from '@/components/ProposalPath';
import { SEO } from '@/components/SEO';
import { ThemeLabels } from '@/components/Themes/ThemeLabels';
import { readableName } from '@/lib/names';
import { initiativePreview } from '@/lib/share/previews';
import { initiativeDetailsPath } from '@/services/diplomas/diplomas';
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
  // The path below reuses the initiative and the votes this page already has.
  const pathIds = useMemo(() => (initiative ? [initiative.external_id] : []), [initiative]);
  const pathSeed = useMemo(
    () => (initiative ? [{ ...initiative, votes: initiative.party_votes }] : []),
    [initiative]
  );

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
        <div className="mb-10 flex flex-col gap-6">
          <ProposalPath
            initiativeIds={pathIds}
            seedInitiatives={pathSeed}
            currentPath={initiativeDetailsPath(initiative.external_id)}
            emptyText="Sem passos registados para esta iniciativa."
          />
          <ThemeLabels initiativeExternalId={initiative.external_id} />
        </div>

        <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)]">
          <div className="flex min-w-0 flex-col gap-10">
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
          </div>
        </div>
      </Page>
    </>
  );
};

export default InitiativeDetails;
