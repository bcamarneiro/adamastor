import { Link, useNavigate, useParams } from 'react-router-dom';
import { LoadingState } from '@/components/data/LoadingState';
import { BackButton } from '@/components/layout/BackButton';
import { Page } from '@/components/layout/Page';
import { PageHeader } from '@/components/layout/PageHeader';
import { Section } from '@/components/layout/Section';
import { ReportCardDetail } from '@/components/ReportCard/ReportCardDetail';
import { ShareButton } from '@/components/ReportCard/ShareButton';
import { getDeputySchema, SEO } from '@/components/SEO';
import { PartyVotesList } from '@/components/Votes/PartyVotesList';
import { slugify } from '@/lib/slug';
import { useDeputyDetail } from '@/services/reportCard/useDeputyDetail';
import { useDeputyExtendedInfo } from '@/services/reportCard/useDeputyExtendedInfo';

export function DeputyPage() {
  const { deputyId } = useParams<{ deputyId: string }>();
  const navigate = useNavigate();

  const {
    data: deputy,
    isLoading: deputyLoading,
    error: deputyError,
  } = useDeputyDetail(deputyId || null);
  const { data: extendedInfo } = useDeputyExtendedInfo(deputy?.id || null);

  if (deputyLoading) {
    return (
      <Page>
        <p>A carregar...</p>
        <LoadingState count={4} className="mt-6" />
      </Page>
    );
  }

  if (deputyError || !deputy) {
    return (
      <Page
        cover={
          <PageHeader
            title="Deputado não encontrado"
            description="A ligação pode estar errada, ou este deputado já não está na lista."
            actions={
              <button type="button" onClick={() => navigate(-1)} className="btn">
                Voltar ao início
              </button>
            }
          />
        }
      />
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
    { to: '/initiatives', label: 'Todas as iniciativas legislativas' },
  ].filter((item) => !!item);

  return (
    <>
      <SEO
        title={deputy.name}
        description={`Perfil do deputado ${deputy.name} (${deputy.party_acronym || 'Independente'}). Presenças, iniciativas e votações do partido, com dados oficiais do Parlamento.`}
        url={`/deputado/${deputyId}`}
        type="profile"
        structuredData={deputySchema}
      />
      <Page
        cover={
          <ReportCardDetail
            deputy={deputy}
            extendedInfo={extendedInfo}
            toolbar={
              <>
                <BackButton />
                <ShareButton deputy={deputy} />
              </>
            }
            votes={
              deputy.party_acronym ? (
                <PartyVotesList partyAcronym={deputy.party_acronym} />
              ) : undefined
            }
            related={
              <Section title="Ver também">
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
            }
          />
        }
      />
    </>
  );
}

export default DeputyPage;
