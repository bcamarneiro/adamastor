import {
  ArrowLeftRight,
  Award,
  Briefcase,
  Clock,
  Database,
  ExternalLink,
  Globe,
  GraduationCap,
  Info,
  User,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { formatAttendanceRate } from '../../lib/deputyIndicators';
import type {
  DeputyDetail,
  DeputyPartyHistory,
  DeputyRole,
  DeputyStatusHistory,
} from '../../lib/supabase';
import { DataSourceBadge } from '../DataSource';
import { HELP_TEXTS, HelpTooltip } from '../ui/HelpTooltip';
import { AttendanceBreakdown } from './AttendanceBreakdown';

function SourceIndicator({
  sourceType,
  sourceUrl,
}: {
  sourceType?: 'api' | 'scraper' | null;
  sourceUrl?: string | null;
}) {
  const Icon = sourceType === 'api' ? Database : Globe;
  return (
    <span
      className="inline-flex items-center gap-1 text-xs text-neutral-9 ml-2"
      title={`Fonte: ${sourceType === 'api' ? 'API Parlamento' : 'Scraper'}`}
    >
      <Icon className="w-3 h-3" />
      {sourceUrl && (
        <a
          href={sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-neutral-11"
          onClick={(e) => e.stopPropagation()}
        >
          <ExternalLink className="w-3 h-3" />
        </a>
      )}
    </span>
  );
}

interface ReportCardDetailProps {
  deputy: DeputyDetail;
  extendedInfo?: {
    roles: DeputyRole[];
    partyHistory: DeputyPartyHistory[];
    statusHistory: DeputyStatusHistory[];
  } | null;
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return 'presente';
  const date = new Date(dateStr);
  return date.toLocaleDateString('pt-PT', { month: 'short', year: 'numeric' });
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
  help?: string;
  value: string;
  detail?: string;
  source: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section data-testid={testId} className="p-4 bg-neutral-2 rounded-lg border border-neutral-4">
      <h3 className="flex items-center gap-1 text-sm font-medium text-neutral-11 mb-1">
        {title}
        {help && <HelpTooltip content={help} />}
      </h3>
      <div className="text-3xl font-bold text-neutral-12">{value}</div>
      {detail && <p className="text-sm text-neutral-11 mt-1">{detail}</p>}
      {children}
      <div className="mt-3">{source}</div>
    </section>
  );
}

export function ReportCardDetail({ deputy, extendedInfo }: ReportCardDetailProps) {
  const attendanceRate = formatAttendanceRate(deputy);
  const officialUrl = deputy.biography_id
    ? `https://www.parlamento.pt/DeputadoGP/Paginas/Biografia.aspx?BID=${deputy.biography_id}`
    : null;

  return (
    <div className="bg-neutral-1 rounded-xl shadow-lg overflow-hidden">
      {/* Header */}
      <div className="p-6 bg-linear-to-r from-accent-9 to-accent-11">
        <div className="flex items-center gap-6">
          {deputy.photo_url ? (
            <img
              data-testid="deputy-photo"
              src={deputy.photo_url}
              alt={deputy.short_name}
              className="w-24 h-24 rounded-full object-cover border-4 border-monochrome-white shadow-lg bg-neutral-4"
              onError={(e) => {
                (e.target as HTMLImageElement).src = '/placeholder-avatar.svg';
              }}
            />
          ) : (
            <div className="w-24 h-24 rounded-full bg-neutral-5 border-4 border-monochrome-white shadow-lg flex items-center justify-center">
              <span className="text-neutral-9 text-3xl">?</span>
            </div>
          )}
          <div className="flex-1 text-monochrome-white">
            <h1 className="text-2xl font-bold">{deputy.short_name}</h1>
            <p className="text-accent-3">{deputy.name}</p>
            <div className="flex items-center gap-3 mt-2">
              {deputy.party_acronym && (
                <Link
                  to={`/partidos/${deputy.party_acronym.toLowerCase()}`}
                  data-testid="party-badge"
                  className="px-3 py-1 rounded-full text-sm font-medium bg-monochrome-white/20 hover:bg-monochrome-white/30 transition-colors"
                >
                  {deputy.party_acronym}
                </Link>
              )}
              {deputy.district_name && (
                <span className="text-accent-3">{deputy.district_name}</span>
              )}
            </div>
            {officialUrl && (
              <a
                href={officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="official-profile-link"
                className="inline-flex items-center gap-1 mt-3 text-sm underline hover:text-monochrome-white/80"
              >
                Ver perfil oficial no parlamento.pt
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
            {/* Biography badges */}
            {(deputy.profession || deputy.education) && (
              <div className="flex flex-wrap items-center gap-2 mt-3">
                {deputy.profession && (
                  <span className="flex items-center gap-1 px-2 py-1 rounded bg-monochrome-white/10 text-sm">
                    <Briefcase className="w-3 h-3" />
                    {deputy.profession}
                  </span>
                )}
                {deputy.education && (
                  <span className="flex items-center gap-1 px-2 py-1 rounded bg-monochrome-white/10 text-sm">
                    <GraduationCap className="w-3 h-3" />
                    {deputy.education}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Indicators: separate facts, each with its source. No grade, no position. */}
      <div className="p-6 space-y-4">
        <h2 className="text-lg font-semibold text-neutral-12">Atividade parlamentar</h2>

        <IndicatorBlock
          testId="attendance-metric"
          title="Presenças em plenário"
          help={HELP_TEXTS.attendance}
          value={attendanceRate ?? 'sem dados'}
          detail={
            attendanceRate
              ? `Presente em ${deputy.meetings_attended ?? 0} de ${deputy.meetings_total} reuniões plenárias`
              : 'Ainda não há registos de presenças para este deputado.'
          }
          source={
            <DataSourceBadge
              sourceType="scraper"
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
              sourceType="api"
              label="Fonte: parlamento.pt, dados abertos das iniciativas"
              sourceUrl={officialUrl}
            />
          }
        />

        <IndicatorBlock
          testId="party-votes-metric"
          title={`Votações do partido${deputy.party_acronym ? ` (${deputy.party_acronym})` : ''}`}
          help={HELP_TEXTS.partyVotes}
          value={deputy.party_total_votes > 0 ? String(deputy.party_total_votes) : 'sem dados'}
          detail={
            deputy.party_total_votes > 0
              ? `A favor: ${deputy.party_votes_favor} · Contra: ${deputy.party_votes_against} · Abstenção: ${deputy.party_votes_abstain}`
              : 'Ainda não há votações registadas para este partido.'
          }
          source={
            <DataSourceBadge
              sourceType="api"
              label="Fonte: parlamento.pt, votações por grupo parlamentar"
            />
          }
        />
      </div>

      {/* Extended Info Section */}
      {extendedInfo && (
        <>
          {/* Roles/Positions */}
          {extendedInfo.roles.length > 0 && (
            <div className="p-6 border-t border-neutral-5">
              <h2 className="text-lg font-semibold text-neutral-12 mb-4 flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-accent-9" />
                Cargos e Funcoes
              </h2>
              <div className="space-y-3">
                {extendedInfo.roles.map((role) => (
                  <div key={role.id} className="flex items-start gap-3 p-3 bg-neutral-2 rounded-lg">
                    <Award className="w-4 h-4 text-accent-9 mt-0.5 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-neutral-12">{role.role_name}</div>
                      <div className="text-sm text-neutral-11">
                        {formatDate(role.start_date)} - {formatDate(role.end_date)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Party History */}
          {extendedInfo.partyHistory.length > 1 && (
            <div className="p-6 border-t border-neutral-5">
              <h2 className="text-lg font-semibold text-neutral-12 mb-4 flex items-center gap-2">
                <ArrowLeftRight className="w-5 h-5 text-warning-9" />
                Histórico Partidário
              </h2>
              <div className="space-y-3">
                {extendedInfo.partyHistory.map((party) => (
                  <div
                    key={party.id}
                    className="flex items-center gap-3 p-3 bg-neutral-2 rounded-lg"
                  >
                    <span className="px-2 py-1 bg-accent-3 text-accent-11 rounded text-sm font-medium">
                      {party.party_acronym}
                    </span>
                    <div className="text-sm text-neutral-11">
                      {formatDate(party.start_date)} - {formatDate(party.end_date)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Status History */}
          {extendedInfo.statusHistory.length > 0 && (
            <div className="p-6 border-t border-neutral-5 bg-neutral-2">
              <h2 className="text-lg font-semibold text-neutral-12 mb-4 flex items-center gap-2">
                <Clock className="w-5 h-5 text-neutral-9" />
                Histórico de Situação
              </h2>
              <div className="space-y-2">
                {extendedInfo.statusHistory.map((status) => {
                  const isActive = status.status.toLowerCase().includes('efetivo');
                  const isSuspended = status.status.toLowerCase().includes('suspen');
                  return (
                    <div
                      key={status.id}
                      className="flex items-center gap-3 p-3 bg-neutral-1 rounded-lg"
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          isActive ? 'bg-success-9' : isSuspended ? 'bg-warning-9' : 'bg-neutral-9'
                        }`}
                      />
                      <div className="flex-1">
                        <span className="font-medium text-neutral-12">{status.status}</span>
                      </div>
                      <div className="text-sm text-neutral-11">
                        {formatDate(status.start_date)} - {formatDate(status.end_date)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      {/* Biography Section */}
      {deputy.bio_narrative && (
        <div className="p-6 border-t border-neutral-5">
          <h2 className="text-lg font-semibold text-neutral-12 mb-4 flex items-center gap-2">
            <User className="w-5 h-5 text-accent-9" />
            <span className="flex items-center">
              Biografia
              <SourceIndicator sourceType="scraper" sourceUrl={deputy.biography_source_url} />
            </span>
          </h2>
          <p className="text-neutral-11 text-sm leading-relaxed">{deputy.bio_narrative}</p>
        </div>
      )}

      {/* Data Sources Footer */}
      <div className="p-4 border-t border-neutral-5 bg-neutral-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-9">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1">
              <Database className="w-3 h-3" />
              API: Dados base, votos
            </span>
            <span className="flex items-center gap-1">
              <Globe className="w-3 h-3" />
              Scraper: Presença, biografia
            </span>
          </div>
          {deputy.last_synced_at && (
            <span className="flex items-center gap-1">
              <Info className="w-3 h-3" />
              Atualizado: {formatDate(deputy.last_synced_at)}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
