import type React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ErrorState, LoadingState } from '@/components/data';
import { Page, PageHeader, Section } from '@/components/layout';
import { SEO } from '@/components/SEO';
import { diplomaPath, formatDiplomaRef, useDiplomasByInitiative } from '@/services/diplomas';
import { type Initiative, useInitiatives } from '@/services/initiatives/useInitiatives';
import { officialUrl } from '@/services/votes/votes';
import { formatDate } from '@/utils/dateUtils';
import { days, typeName } from '../InitiativeList/InitiativeRow';

/**
 * Calculates the duration in days between two dates
 * @param inicio - Start date string in ISO format
 * @param fim - End date string in ISO format (optional, defaults to current date)
 * @returns Number of days between the dates
 */
const calcularDuracao = (inicio: string, fim?: string): number => {
  try {
    const dataInicio = new Date(inicio);

    // Check if the start date is valid
    if (Number.isNaN(dataInicio.getTime())) {
      console.error('Data de início inválida:', inicio);
      return 0;
    }

    const dataFim = fim ? new Date(fim) : new Date();

    // Check if the end date is valid
    if (Number.isNaN(dataFim.getTime())) {
      console.error('Data de fim inválida:', fim);
      return 0;
    }

    const diferencaTempo = Math.abs(dataFim.getTime() - dataInicio.getTime());
    const diferencaDias = Math.ceil(diferencaTempo / (1000 * 60 * 60 * 24));

    return diferencaDias;
  } catch (error) {
    console.error('Erro ao calcular duração:', error);
    return 0;
  }
};

const toIso = (date: string | Date) => (typeof date === 'string' ? date : date.toISOString());

const crumbs = [
  { label: 'Início', href: '/' },
  { label: 'Iniciativas', href: '/initiatives' },
  { label: 'Detalhes' },
];

const InitiativeDetails: React.FC = () => {
  const { selectedInitiativeId } = useParams<{
    selectedInitiativeId: string;
  }>();

  const { initiatives, isLoading, isError, refetch } = useInitiatives();
  const { data: relatedDiplomas } = useDiplomasByInitiative(selectedInitiativeId);
  const initiative = initiatives.find(
    (initiative: Initiative) => initiative.IniId === selectedInitiativeId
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
              description="O endereço pode estar errado, ou a iniciativa não está na lista que o Parlamento publica."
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

  const currentPhase = initiative.latestEvent.Fase;
  const totalDuration = calcularDuracao(
    toIso(initiative.IniEventos[0].DataFase),
    toIso(initiative.latestEvent.DataFase)
  );

  // Get voting phases
  const votingPhases = initiative.IniEventos.filter((event) =>
    event.Fase.toLowerCase().includes('votação')
  );

  return (
    <>
      <SEO
        title={initiative.IniTitulo}
        description={`${typeName(initiative)} n.º ${initiative.IniNr}. Última fase registada: ${currentPhase}.`}
        url={`/initiatives/${initiative.IniId}/details`}
      />
      <Page
        cover={
          <PageHeader
            title={
              // Legislative titles run to several lines: smaller than a section name.
              <span className="block break-words text-2xl md:text-4xl">{initiative.IniTitulo}</span>
            }
            aside={
              <p className="font-semibold text-lg">
                {typeName(initiative)} n.º {initiative.IniNr}
                {initiative.IniLeg && `, ${initiative.IniLeg} Legislatura`}
              </p>
            }
            description={initiative.description || undefined}
            breadcrumbs={crumbs}
            actions={
              <a
                href={officialUrl(initiative.IniId)}
                target="_blank"
                rel="noopener noreferrer"
                className="btn whitespace-nowrap"
              >
                Ver no parlamento.pt
              </a>
            }
          />
        }
      >
        <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)]">
          <div className="flex min-w-0 flex-col gap-10">
            {votingPhases.length > 0 && (
              <Section title="Informação de votação">
                <ul>
                  {votingPhases.map((phase) => (
                    <li
                      key={phase.OevId}
                      className="grid gap-x-6 gap-y-1 border-neutral-5 border-t py-3 first:border-t-0 first:pt-0 sm:grid-cols-[6.5rem_minmax(0,1fr)]"
                    >
                      <p className="text-neutral-10 tabular-nums">
                        {formatDate(toIso(phase.DataFase))}
                      </p>
                      <div className="min-w-0 break-words">
                        <h3 className="text-base">{phase.Fase}</h3>
                        {phase.Observacoes && <p>{phase.Observacoes}</p>}
                      </div>
                    </li>
                  ))}
                </ul>
              </Section>
            )}

            <Section title="Cronologia">
              <ol>
                {initiative.IniEventos.map((event, index) => {
                  const prevEvent = index > 0 ? initiative.IniEventos[index - 1] : null;
                  const duration = prevEvent
                    ? calcularDuracao(toIso(prevEvent.DataFase), toIso(event.DataFase))
                    : 0;

                  return (
                    <li
                      key={event.OevId}
                      className="grid gap-x-6 gap-y-1 border-neutral-5 border-t py-3 first:border-t-0 first:pt-0 sm:grid-cols-[6.5rem_minmax(0,1fr)]"
                    >
                      <p className="type-narrow text-neutral-10">
                        {formatDate(toIso(event.DataFase))}
                        {duration > 0 && (
                          <span className="block text-sm">({days(duration)} depois)</span>
                        )}
                      </p>
                      <div className="min-w-0 break-words">
                        <p className="font-bold">{event.Fase}</p>
                        {event.Observacoes && <p>{event.Observacoes}</p>}
                        <div className="text-neutral-10 text-sm">
                          {event.Responsavel && <p>Responsável: {event.Responsavel}</p>}
                          {event.Estado && <p>Estado: {event.Estado}</p>}
                          {event.DataPrevista && (
                            <p>Data prevista: {formatDate(event.DataPrevista)}</p>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </Section>
          </div>

          <div className="flex min-w-0 flex-col gap-10">
            <Section title="Resumo">
              <dl>
                <dt className="text-neutral-10 text-sm">Última fase registada</dt>
                <dd className="break-words font-bold text-lg">{currentPhase}</dd>
                <dt className="mt-3 text-neutral-10 text-sm">Da primeira à última fase</dt>
                <dd className="font-bold text-lg tabular-nums">{days(totalDuration)}</dd>
              </dl>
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
