import { ExternalLink } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { formatAttendanceRate } from '../../lib/deputyIndicators';
import { HELP_TEXTS } from '../../lib/helpTexts';
import type {
  DeputyDetail,
  DeputyInterestsData,
  DeputyPartyHistory,
  DeputyRole,
  DeputyStatusHistory,
} from '../../lib/supabase';
import { DataSourceBadge } from '../DataSource';
import { Section } from '../layout/Section';
import { PartyMark } from '../PartyMark';
import { AttendanceBreakdown } from './AttendanceBreakdown';
import { DeputyInterestsSection } from './DeputyInterestsSection';

interface ReportCardDetailProps {
  deputy: DeputyDetail;
  extendedInfo?: {
    roles: DeputyRole[];
    partyHistory: DeputyPartyHistory[];
    statusHistory: DeputyStatusHistory[];
  } | null;
  interests?: DeputyInterestsData | null;
  interestsLoading?: boolean;
  onRetryInterests?: () => void;
  /** Sits above the name, on the yellow cover. */
  toolbar?: ReactNode;
  /** The deputy's latest initiatives, each linked to its page. Follows the indicators. */
  initiatives?: ReactNode;
  /** Follows the initiatives, in the main column. */
  votes?: ReactNode;
  /** Written questions to the Government, in the main column. */
  questions?: ReactNode;
  /** Closes the side column. */
  related?: ReactNode;
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return 'hoje';
  const date = new Date(dateStr);
  return date.toLocaleDateString('pt-PT', { month: '2-digit', year: 'numeric' });
}

/** The official count puts parliamentary missions next to presences, so the sentence says so. */
function attendanceDetail({ meetings_attended, meetings_total }: DeputyDetail): string {
  if (meetings_attended === null) return `Registos de ${meetings_total} reuniões plenárias`;
  return `Presente ou em missão parlamentar em ${meetings_attended} de ${meetings_total} reuniões plenárias`;
}

/** One indicator of the deputy page: a title, a figure, what it means and where it comes from. */
function IndicatorBlock({
  testId,
  title,
  help,
  value,
  detail,
  source,
  children,
}: {
  testId: string;
  title: string;
  help: string;
  value: string;
  detail: string;
  source: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section
      data-testid={testId}
      className="flex flex-col gap-2 border-neutral-5 border-t py-5 first:border-t-0 first:pt-0"
    >
      <div className="flex items-baseline gap-3">
        <h3 className="text-lg">{title}</h3>
        <span className="leader" aria-hidden="true" />
        <div className="type-narrow whitespace-nowrap font-bold text-3xl leading-none md:text-4xl">
          {value}
        </div>
      </div>
      <p>{detail}</p>
      {children}
      <p className="max-w-[68ch] text-neutral-10 text-sm">{help}</p>
      {source}
    </section>
  );
}

/** Entries with a period: a post, a party, a status. */
function Periods({
  items,
}: {
  items: { id: string; label: string; start: string | null; end: string | null }[];
}) {
  return (
    <ul>
      {items.map((item) => (
        <li key={item.id} className="border-neutral-5 border-t py-2 first:border-t-0 first:pt-0">
          <div className="font-semibold">{item.label}</div>
          <div className="text-neutral-10 text-sm tabular-nums">
            {item.start ? `${formatDate(item.start)} a ` : 'Até '}
            {formatDate(item.end)}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function ReportCardDetail({
  deputy,
  extendedInfo,
  interests,
  interestsLoading,
  onRetryInterests,
  toolbar,
  initiatives,
  votes,
  questions,
  related,
}: ReportCardDetailProps) {
  const attendanceRate = formatAttendanceRate(deputy);
  const officialBid = deputy.biography_id ?? interests?.profile?.cadastro_id ?? null;
  const officialUrl = officialBid
    ? `https://www.parlamento.pt/DeputadoGP/Paginas/Biografia.aspx?BID=${officialBid}`
    : null;
  const hasStructuredPositions = Boolean(
    interests && !interests.positionsError && interests.positions.length > 0
  );

  return (
    <>
      <header data-testid="deputy-header" className="bg-yellow pt-4 pb-7 text-ink md:pt-6 md:pb-9">
        <div className="page-width flex flex-col gap-5">
          {toolbar && <div className="flex items-center justify-between gap-4">{toolbar}</div>}

          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:gap-8">
            {deputy.photo_url ? (
              <img
                data-testid="deputy-photo"
                src={deputy.photo_url}
                alt={deputy.short_name}
                className="aspect-[4/5] w-28 shrink-0 bg-ink/10 object-cover object-top md:w-40"
                onError={(e) => {
                  const img = e.target as HTMLImageElement;
                  if (!img.src.endsWith('/placeholder-avatar.svg')) {
                    img.src = '/placeholder-avatar.svg';
                  }
                }}
              />
            ) : (
              <div className="flex aspect-[4/5] w-28 shrink-0 items-center justify-center border-2 border-ink md:w-40">
                <span className="font-bold text-4xl">?</span>
              </div>
            )}

            <div className="flex min-w-0 flex-col gap-2">
              <h1 className="type-wide text-4xl md:text-6xl">{deputy.short_name}</h1>
              <p>{deputy.name}</p>
              <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-lg">
                {deputy.party_acronym && (
                  <Link
                    to={`/partidos/${deputy.party_acronym.toLowerCase()}`}
                    data-testid="party-badge"
                    className="link font-semibold"
                  >
                    <PartyMark acronym={deputy.party_acronym} color={deputy.party_color} />
                  </Link>
                )}
                {deputy.district_name && <span>{deputy.district_name}</span>}
              </p>
              {(deputy.profession || deputy.education) && (
                <p
                  data-testid="deputy-background"
                  className="flex flex-wrap gap-x-4 gap-y-0.5 text-sm"
                >
                  {deputy.profession && <span>{deputy.profession}</span>}
                  {deputy.education && <span>{deputy.education}</span>}
                </p>
              )}
              {officialUrl && (
                <a
                  href={officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="official-profile-link"
                  className="link inline-flex min-h-8 items-center gap-1 self-start text-sm"
                >
                  Ver perfil oficial no parlamento.pt
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="page-width grid gap-x-12 gap-y-10 pt-8 pb-16 md:pt-10 md:pb-24 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)]">
        {/* Separate facts, each with its source. No grade, no position. */}
        <div className="flex min-w-0 flex-col gap-10">
          <Section title="Atividade parlamentar">
            <div>
              <IndicatorBlock
                testId="attendance-metric"
                title="Presenças em plenário"
                help={HELP_TEXTS.attendance}
                value={attendanceRate ?? 'sem dados'}
                detail={
                  attendanceRate
                    ? attendanceDetail(deputy)
                    : 'Ainda não há registos de presenças para este deputado.'
                }
                source={
                  <DataSourceBadge
                    label="Fonte: parlamento.pt, registo de presenças nas reuniões plenárias"
                    sourceUrl={officialUrl}
                  />
                }
              >
                {attendanceRate && <AttendanceBreakdown deputyId={deputy.id} />}
              </IndicatorBlock>

              <IndicatorBlock
                testId="proposals-metric"
                title="Iniciativas"
                help={HELP_TEXTS.proposals}
                value={String(deputy.proposal_count)}
                detail="Iniciativas legislativas em que é autor ou coautor."
                source={
                  <DataSourceBadge
                    label="Fonte: parlamento.pt, dados abertos das iniciativas"
                    sourceUrl={officialUrl}
                  />
                }
              />

              <IndicatorBlock
                testId="party-votes-metric"
                title={`Votações do partido${deputy.party_acronym ? ` (${deputy.party_acronym})` : ''}`}
                help={HELP_TEXTS.partyVotes}
                value={
                  deputy.party_total_votes > 0 ? String(deputy.party_total_votes) : 'sem dados'
                }
                detail={
                  deputy.party_total_votes > 0
                    ? `A favor: ${deputy.party_votes_favor} · Contra: ${deputy.party_votes_against} · Abstenção: ${deputy.party_votes_abstain}`
                    : 'Ainda não há votações registadas para este partido.'
                }
                source={
                  <DataSourceBadge
                    label="Fonte: parlamento.pt, votações por grupo parlamentar"
                    sourceUrl="https://www.parlamento.pt/Cidadania/Paginas/DAIniciativas.aspx"
                  />
                }
              />
            </div>
          </Section>
          <DeputyInterestsSection
            interests={interests}
            isLoading={interestsLoading}
            onRetry={onRetryInterests}
            biographyId={officialBid}
          />
          {initiatives}
          {votes}
          {questions}
        </div>

        <div className="flex min-w-0 flex-col gap-10">
          {extendedInfo && extendedInfo.roles.length > 0 && (
            <Section title="Cargos e funções">
              <Periods
                items={extendedInfo.roles.map((r) => ({
                  id: r.id,
                  label: r.role_name,
                  start: r.start_date,
                  end: r.end_date,
                }))}
              />
            </Section>
          )}

          {extendedInfo && extendedInfo.partyHistory.length > 1 && (
            <Section title="Partidos por onde passou">
              <Periods
                items={extendedInfo.partyHistory.map((p) => ({
                  id: p.id,
                  label: p.party_acronym,
                  start: p.start_date,
                  end: p.end_date,
                }))}
              />
            </Section>
          )}

          {extendedInfo && extendedInfo.statusHistory.length > 0 && (
            <Section title="Situação do mandato">
              <Periods
                items={extendedInfo.statusHistory.map((s) => ({
                  id: s.id,
                  label: s.status,
                  start: s.start_date,
                  end: s.end_date,
                }))}
              />
            </Section>
          )}

          {!hasStructuredPositions && deputy.bio_narrative && (
            <Section title="Biografia">
              <p className="max-w-[70ch]">{deputy.bio_narrative}</p>
              {deputy.biography_source_url && (
                <div className="mt-3">
                  <DataSourceBadge
                    label="Biografia no parlamento.pt"
                    sourceUrl={deputy.biography_source_url}
                  />
                </div>
              )}
            </Section>
          )}

          {related}

          <div
            data-testid="data-sources"
            className="border-neutral-5 border-t pt-3 text-neutral-10 text-sm"
          >
            <p>Dados base e votações: dados abertos do Parlamento.</p>
            <p>Presenças e biografia: páginas do parlamento.pt.</p>
            {deputy.last_synced_at && <p>Atualizado: {formatDate(deputy.last_synced_at)}</p>}
          </div>
        </div>
      </div>
    </>
  );
}
