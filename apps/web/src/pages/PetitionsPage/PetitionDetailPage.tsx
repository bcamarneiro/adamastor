import { Link, useParams } from 'react-router-dom';
import { ErrorState, LoadingState } from '@/components/data';
import { BackButton, Page, PageHeader, Section } from '@/components/layout';
import { SEO } from '@/components/SEO';
import { petitionPreview } from '@/lib/share/previews';
import {
  buildPetitionTimeline,
  daysBetweenIso,
  formatDurationDays,
  formatElapsedSincePrevious,
  formatPetitionCode,
  formatSignatures,
  officialPetitionUrl,
  SHOW_PETITION_AUTHOR,
  usePetitionDetail,
} from '@/services/petitions';
import { officialUrl as officialInitiativeUrl } from '@/services/votes/votes';
import { formatDate } from '@/utils/dateUtils';

export function PetitionDetailPage() {
  const { petitionId } = useParams<{ petitionId: string }>();
  const { data, isLoading, error, refetch } = usePetitionDetail(petitionId ?? null);

  const baseCrumbs = [
    { label: 'Início', href: '/' },
    { label: 'Petições', href: '/peticoes' },
  ];

  if (isLoading) {
    return (
      <Page cover={<PageHeader title="Petições" breadcrumbs={baseCrumbs} />}>
        <LoadingState count={6} />
      </Page>
    );
  }

  if (error) {
    return (
      <>
        <SEO title="Petição" noindex />
        <Page cover={<PageHeader title="Petição" breadcrumbs={baseCrumbs} />}>
          <ErrorState
            title="Não foi possível carregar esta petição."
            onRetry={() => refetch()}
            action={
              <Link to="/peticoes" className="link">
                Ver todas as petições
              </Link>
            }
          />
        </Page>
      </>
    );
  }

  if (!data) {
    return (
      <>
        <SEO title="Petição não encontrada" noindex />
        <Page
          cover={
            <PageHeader
              title="Petição não encontrada"
              description="O endereço pode estar errado, ou os dados das petições ainda não estão disponíveis."
              breadcrumbs={[...baseCrumbs, { label: 'Não encontrada' }]}
            />
          }
        >
          <Link to="/peticoes" className="btn">
            Ver todas as petições
          </Link>
        </Page>
      </>
    );
  }

  const { petition, steps, originatedInitiatives } = data;
  const code = formatPetitionCode(petition);
  const timeline = buildPetitionTimeline(petition, steps);
  const archiveDays = daysBetweenIso(petition.entered_at, petition.archived_at);
  const committees = [...new Set(steps.map((s) => s.committee_name).filter(Boolean))];
  const initiativesByExtId = new Map(originatedInitiatives.map((ini) => [ini.external_id, ini]));
  const matchedInitiatives = petition.originated_initiative_external_ids.flatMap((extId) => {
    const matched = initiativesByExtId.get(extId);
    return matched ? [matched] : [];
  });
  const unmatchedInitiativeIds = petition.originated_initiative_external_ids.filter(
    (extId) => !initiativesByExtId.has(extId)
  );

  const extraDocuments = (petition.documents ?? []).filter((doc) => doc.url !== petition.text_url);
  const links = petition.links ?? [];

  return (
    <>
      {/* Privacy: page title and meta description NEVER contain the petitioner's name. */}
      <SEO
        title={code}
        description={petitionPreview(petition).description}
        url={`/peticoes/${petition.external_id}`}
      />
      <Page
        cover={
          <PageHeader
            title={
              <span className="block break-words text-2xl md:text-4xl">{petition.subject}</span>
            }
            aside={<p className="font-semibold text-lg">{code}</p>}
            breadcrumbs={[...baseCrumbs, { label: code }]}
            actions={
              <a
                href={officialPetitionUrl(petition.external_id)}
                target="_blank"
                rel="noopener noreferrer"
                className="btn sm:whitespace-nowrap"
              >
                Ver no parlamento.pt
              </a>
            }
          />
        }
      >
        <div className="mb-6">
          <BackButton />
        </div>

        <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)]">
          <div className="flex min-w-0 flex-col gap-10">
            <Section
              title="Cronologia"
              note="Etapas registadas pela Assembleia da República, por ordem cronológica, com os dias decorridos entre cada passo."
            >
              {timeline.length > 0 ? (
                <ol data-testid="petition-timeline">
                  {timeline.map((event) => {
                    const elapsed = formatElapsedSincePrevious(event.daysSincePrevious);
                    return (
                      <li
                        key={event.id}
                        className="grid gap-x-6 gap-y-1 border-neutral-5 border-t py-3 first:border-t-0 first:pt-0 sm:grid-cols-[8.5rem_minmax(0,1fr)]"
                      >
                        <p className="type-narrow text-neutral-10">
                          {event.date ? formatDate(event.date) : 'sem data'}
                          {elapsed && <span className="block text-sm">{elapsed}</span>}
                        </p>
                        <div className="min-w-0 break-words">
                          <p className="font-bold">{event.label}</p>
                          {event.detail && (
                            <p className="mt-0.5 text-neutral-10 text-sm">{event.detail}</p>
                          )}
                          {event.url && (
                            <a
                              href={event.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="link mt-1 inline-flex min-h-10 items-center text-sm"
                            >
                              {event.urlLabel || 'Ver documento (PDF)'}
                            </a>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <p className="text-neutral-10">Sem datas registadas.</p>
              )}
            </Section>

            {petition.originated_initiative_external_ids.length > 0 && (
              <Section
                title="Iniciativas originadas"
                note="Iniciativas legislativas associadas a esta petição nos dados oficiais da Assembleia da República."
              >
                <ul data-testid="originated-initiatives">
                  {matchedInitiatives.map((matched) => (
                    <li
                      key={matched.external_id}
                      className="border-neutral-5 border-t py-3 first:border-t-0 first:pt-0"
                    >
                      <p className="font-semibold">
                        <Link
                          to={`/initiatives/${matched.external_id}/details`}
                          className="link break-words"
                        >
                          {matched.title || 'Iniciativa legislativa'}
                        </Link>
                      </p>
                      <p className="mt-0.5 text-neutral-10 text-sm">
                        {[
                          matched.type,
                          matched.number ? `n.º ${matched.number}` : null,
                          matched.status,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                      <a
                        href={officialInitiativeUrl(matched.external_id)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="link mt-1 inline-flex min-h-10 items-center text-sm"
                      >
                        Ver iniciativa no parlamento.pt
                      </a>
                    </li>
                  ))}
                  {unmatchedInitiativeIds.map((extId, idx) => (
                    <li
                      key={extId}
                      className="border-neutral-5 border-t py-2 first:border-t-0 first:pt-0"
                    >
                      <a
                        href={officialInitiativeUrl(extId)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="link inline-flex min-h-10 items-center"
                      >
                        {unmatchedInitiativeIds.length === 1
                          ? 'Consultar iniciativa originada no parlamento.pt'
                          : `Consultar iniciativa originada ${idx + 1} no parlamento.pt`}
                      </a>
                    </li>
                  ))}
                </ul>
              </Section>
            )}

            <Section title="Texto oficial e documentos">
              {petition.text_url ? (
                <p>
                  <a
                    href={petition.text_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-outline"
                  >
                    Ler texto oficial da petição (PDF)
                  </a>
                </p>
              ) : (
                <p className="text-neutral-10">
                  O ficheiro do texto oficial não está disponível nos dados abertos. Podes consultar
                  o registo completo no{' '}
                  <a
                    href={officialPetitionUrl(petition.external_id)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="link"
                  >
                    parlamento.pt
                  </a>
                  .
                </p>
              )}

              {(extraDocuments.length > 0 || links.length > 0) && (
                <ul className="mt-4 border-neutral-5 border-t">
                  {extraDocuments.map((doc) => (
                    <li key={doc.url} className="border-neutral-5 border-b py-2.5">
                      <a
                        href={doc.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="link inline-flex min-h-10 items-center break-words"
                      >
                        {doc.title}
                      </a>
                      {doc.date && (
                        <span className="ml-2 text-neutral-10 text-sm">
                          ({formatDate(doc.date)})
                        </span>
                      )}
                    </li>
                  ))}
                  {links.map((item) => (
                    <li key={item.url} className="border-neutral-5 border-b py-2.5">
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="link inline-flex min-h-10 items-center break-words"
                      >
                        {item.title}
                      </a>
                      {item.date && (
                        <span className="ml-2 text-neutral-10 text-sm">
                          ({formatDate(item.date)})
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          </div>

          <div className="flex min-w-0 flex-col gap-10">
            <Section title="Resumo">
              <dl className="space-y-4">
                <div>
                  <dt className="text-neutral-10 text-sm">Estado atual</dt>
                  <dd className="break-words font-bold text-lg">{petition.status}</dd>
                </div>

                <div>
                  <dt className="text-neutral-10 text-sm">Assinaturas</dt>
                  <dd>
                    <span className="type-narrow block font-bold text-lg">
                      {formatSignatures(petition.signatures)}
                    </span>
                    {petition.initial_signatures !== null && (
                      <span className="block text-neutral-10 text-sm">
                        Assinaturas iniciais: {formatSignatures(petition.initial_signatures)}
                      </span>
                    )}
                  </dd>
                </div>

                <div>
                  <dt className="text-neutral-10 text-sm">Data de entrada</dt>
                  <dd className="type-narrow font-bold text-lg">
                    {petition.entered_at ? formatDate(petition.entered_at) : 'sem dados'}
                  </dd>
                </div>

                <div>
                  <dt className="text-neutral-10 text-sm">Da entrada ao arquivo em comissão</dt>
                  <dd className="type-narrow font-bold text-lg">
                    {formatDurationDays(archiveDays)}
                  </dd>
                </div>

                {petition.debate_at && (
                  <div>
                    <dt className="text-neutral-10 text-sm">Debate em plenário</dt>
                    <dd className="type-narrow font-bold text-lg">
                      {formatDate(petition.debate_at)}
                    </dd>
                  </div>
                )}

                {SHOW_PETITION_AUTHOR && (
                  <div>
                    <dt className="text-neutral-10 text-sm">Peticionário</dt>
                    <dd>
                      <span
                        data-testid="petition-author"
                        className="block break-words font-semibold"
                      >
                        {petition.author ?? 'sem dados'}
                      </span>
                      <span className="block text-neutral-10 text-sm">
                        Mostrado tal como consta no registo oficial.
                      </span>
                    </dd>
                  </div>
                )}

                <div>
                  <dt className="text-neutral-10 text-sm">
                    {committees.length > 1 ? 'Comissões' : 'Comissão'}
                  </dt>
                  <dd className="break-words">
                    {committees.length > 0 ? committees.join('; ') : 'sem dados'}
                  </dd>
                </div>

                {petition.observations && (
                  <div>
                    <dt className="text-neutral-10 text-sm">Observações</dt>
                    <dd className="whitespace-pre-line break-words text-sm">
                      {petition.observations}
                    </dd>
                  </div>
                )}
              </dl>

              <p className="mt-6 border-neutral-5 border-t pt-4 text-neutral-10 text-sm">
                Âmbito: {petition.legislature_roman} Legislatura. Fonte:{' '}
                <a
                  href={officialPetitionUrl(petition.external_id)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link"
                >
                  parlamento.pt
                </a>
                .
              </p>
            </Section>
          </div>
        </div>
      </Page>
    </>
  );
}

export default PetitionDetailPage;
