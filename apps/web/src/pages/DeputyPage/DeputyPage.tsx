import { Link, useParams } from 'react-router-dom';
import { ErrorState, LoadingState } from '@/components/data';
import { BackButton } from '@/components/layout/BackButton';
import { Page } from '@/components/layout/Page';
import { PageHeader } from '@/components/layout/PageHeader';
import { Section } from '@/components/layout/Section';
import { DeputyQuestionsList } from '@/components/Questions/DeputyQuestionsList';
import { ReportCardDetail } from '@/components/ReportCard/ReportCardDetail';
import { ShareButton } from '@/components/ReportCard/ShareButton';
import { getDeputySchema, SEO } from '@/components/SEO';
import { PartyVotesList } from '@/components/Votes/PartyVotesList';
import { deputyPreview } from '@/lib/share/previews';
import { slugify } from '@/lib/slug';
import { useDeputyDetail } from '@/services/reportCard/useDeputyDetail';
import { useDeputyExtendedInfo } from '@/services/reportCard/useDeputyExtendedInfo';
import { useDeputyInterests } from '@/services/reportCard/useDeputyInterests';
import { DeputyInitiativesList } from './DeputyInitiativesList';

export function DeputyPage() {
  const { deputyId } = useParams<{ deputyId: string }>();

  const { data: deputy, isError, isFetching, refetch } = useDeputyDetail(deputyId || null);
  const { data: extendedInfo } = useDeputyExtendedInfo(deputy?.id || null);
  const {
    data: interests,
    isPending: isInterestsPending,
    refetch: refetchInterests,
  } = useDeputyInterests(deputy?.id || null);

  if (!deputy && isFetching) {
    return (
      <Page cover={<PageHeader title="A carregar…" />}>
        <LoadingState count={4} />
      </Page>
    );
  }

  if (!deputy && isError) {
    return (
      <>
        <SEO title="Deputado" noindex />
        <Page cover={<PageHeader title="Deputado" />}>
          <ErrorState
            title="Não foi possível carregar este deputado"
            onRetry={() => refetch()}
            action={
              <Link to="/lista" className="link">
                Ver todos os deputados
              </Link>
            }
          />
        </Page>
      </>
    );
  }

  if (!deputy) {
    return (
      <>
        <SEO title="Deputado não encontrado" noindex />
        <Page
          cover={
            <PageHeader
              title="Deputado não encontrado"
              description="A ligação pode estar errada, ou este deputado já não está na lista."
              actions={
                <Link to="/lista" className="btn">
                  Ver todos os deputados
                </Link>
              }
            />
          }
        />
      </>
    );
  }

  const deputySchema = getDeputySchema({
    name: deputy.name,
    party: deputy.party_acronym,
    district: deputy.district_name,
    photoUrl: deputy.photo_url,
  });

  const related = [
    deputy.party_acronym && {
      to: `/partidos/${deputy.party_acronym.toLowerCase()}`,
      label: `Partido ${deputy.party_acronym}`,
    },
    deputy.district_name && {
      to: `/distrito/${slugify(deputy.district_name)}`,
      label: `Deputados de ${deputy.district_name}`,
    },
  ].filter((item) => !!item);

  return (
    <>
      <SEO
        title={deputy.name}
        description={deputyPreview(deputy).description}
        url={`/deputado/${deputyId}`}
        type="profile"
        structuredData={deputySchema}
      />
      <Page
        cover={
          <ReportCardDetail
            deputy={deputy}
            extendedInfo={extendedInfo}
            interests={interests}
            interestsLoading={isInterestsPending && !interests}
            onRetryInterests={() => {
              void refetchInterests();
            }}
            toolbar={
              <>
                <BackButton />
                <ShareButton deputy={deputy} />
              </>
            }
            initiatives={<DeputyInitiativesList deputyId={deputy.id} />}
            votes={
              deputy.party_acronym ? (
                <PartyVotesList partyAcronym={deputy.party_acronym} />
              ) : undefined
            }
            questions={
              <DeputyQuestionsList
                deputyId={deputy.id}
                deputyName={deputy.short_name || deputy.name}
              />
            }
            related={
              related.length > 0 ? (
                <Section title="Do mesmo partido e círculo">
                  <ul>
                    {related.map((item) => (
                      <li key={item.to}>
                        <Link to={item.to} className="link inline-block py-2">
                          {item.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </Section>
              ) : undefined
            }
          />
        }
      />
    </>
  );
}

export default DeputyPage;
