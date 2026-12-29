import { ArrowLeft, CheckCircle, ExternalLink, FileText, MessageSquare, Users } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Footer from '@/components/Footer';
import { LegislatureBadge } from '@/components/LegislatureBadge';
import MainNav from '@/components/MainNav';
import { PartyDeputyList } from '@/components/ReportCard/PartyDeputyList';
import { SEO } from '@/components/SEO';
import { usePartyStats } from '@/services/parties';
import { useDeputiesByParty } from '@/services/reportCard';

export function PartyPage() {
  const navigate = useNavigate();
  const { partySlug } = useParams<{ partySlug: string }>();
  const { data: parties, isLoading, error } = usePartyStats();

  // Find party by slug (case-insensitive acronym match)
  const party = parties?.find((p) => p.acronym.toLowerCase() === partySlug?.toLowerCase());

  const { data: deputies = [], isLoading: deputiesLoading } = useDeputiesByParty(party?.id || null);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-neutral-2 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-accent-9" />
      </div>
    );
  }

  if (error || !party) {
    return (
      <div className="min-h-screen bg-neutral-2 flex flex-col">
        <MainNav scrollY={0} />
        <main className="flex-1 max-w-3xl mx-auto w-full px-4 pt-24 pb-8">
          <button
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-2 text-neutral-11 hover:text-neutral-12 mb-6"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Voltar</span>
          </button>
          <div className="bg-danger-3 text-danger-11 p-4 rounded-xl text-center">
            Partido não encontrado
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const avgAttendance =
    typeof party.avg_attendance_rate === 'number' ? party.avg_attendance_rate : null;

  return (
    <div className="min-h-screen bg-neutral-2 flex flex-col">
      <SEO
        title={`${party.acronym} - ${party.name}`}
        description={`O ${party.acronym} na Assembleia da República: ${party.deputy_count} deputados, ${party.total_proposals ?? 0} iniciativas. Dados oficiais do Parlamento.`}
        url={`/partidos/${partySlug}`}
      />
      <MainNav scrollY={0} />

      <main className="flex-1 max-w-3xl mx-auto w-full px-4 pt-24 pb-8">
        <button
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-2 text-neutral-11 hover:text-neutral-12 mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Voltar</span>
        </button>

        {/* Party Header */}
        <div className="mb-8">
          <div className="flex items-start gap-4 mb-4">
            <div
              className="w-3 h-24 rounded-full shrink-0"
              style={{ backgroundColor: party.color || '#888' }}
            />
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
                <h1 className="text-3xl font-bold text-neutral-12">{party.acronym}</h1>
                <LegislatureBadge />
              </div>
              <p className="text-lg text-neutral-11">{party.name}</p>
            </div>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-neutral-1 rounded-xl p-4 border border-neutral-5 text-center">
            <Users className="w-5 h-5 mx-auto mb-1 text-accent-9" />
            <div className="text-2xl font-bold text-neutral-12">{party.deputy_count}</div>
            <div className="text-sm text-neutral-11">Deputados</div>
          </div>
          <div className="bg-neutral-1 rounded-xl p-4 border border-neutral-5 text-center">
            <FileText className="w-5 h-5 mx-auto mb-1 text-accent-9" />
            <div className="text-2xl font-bold text-neutral-12">{party.total_proposals ?? 0}</div>
            <div className="text-sm text-neutral-11">Iniciativas</div>
          </div>
          <div className="bg-neutral-1 rounded-xl p-4 border border-neutral-5 text-center">
            <MessageSquare className="w-5 h-5 mx-auto mb-1 text-accent-9" />
            <div className="text-2xl font-bold text-neutral-12">
              {party.total_interventions ?? 0}
            </div>
            <div className="text-sm text-neutral-11">Intervenções</div>
          </div>
          <div
            className="bg-neutral-1 rounded-xl p-4 border border-neutral-5 text-center"
            data-testid="party-attendance"
          >
            <CheckCircle className="w-5 h-5 mx-auto mb-1 text-accent-9" />
            <div className="text-2xl font-bold text-neutral-12">
              {avgAttendance != null ? `${avgAttendance.toFixed(1)} %` : 'sem dados'}
            </div>
            <div className="text-sm text-neutral-11">Presenças em plenário (média)</div>
          </div>
        </div>

        {/* Cross-links */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
          <div className="bg-neutral-1 rounded-xl p-4 border border-neutral-5">
            <Link
              to="/initiatives"
              className="inline-flex items-center gap-2 text-accent-9 hover:text-accent-10 transition-colors font-medium"
            >
              <FileText className="w-4 h-4" />
              <span>Ver iniciativas do partido</span>
            </Link>
            <p className="text-sm text-neutral-11 mt-2">
              Pesquise pelo nome do partido para ver as suas propostas e intervenções
            </p>
          </div>

          <div className="bg-neutral-1 rounded-xl p-4 border border-neutral-5">
            <Link
              to="/lista"
              className="inline-flex items-center gap-2 text-accent-9 hover:text-accent-10 transition-colors font-medium"
            >
              <Users className="w-4 h-4" />
              <span>Ver todos os deputados</span>
            </Link>
            <p className="text-sm text-neutral-11 mt-2">
              Veja a lista completa de deputados e filtre por {party.acronym}
            </p>
          </div>
        </div>

        {/* Deputies List */}
        <PartyDeputyList
          partyAcronym={party.acronym}
          deputies={deputies}
          isLoading={deputiesLoading}
        />

        {/* Cross-links Section */}
        <div className="bg-neutral-1 rounded-xl p-6 border border-neutral-5 mt-8">
          <h2 className="text-xl font-semibold text-neutral-12 mb-4">Ver também</h2>
          <div className="space-y-3">
            <Link
              to="/initiatives"
              className="flex items-center justify-between p-4 bg-neutral-2 hover:bg-neutral-3 rounded-lg transition-colors group"
            >
              <div>
                <div className="text-neutral-12 font-medium">Iniciativas Legislativas</div>
                <div className="text-sm text-neutral-11">
                  Vê as propostas e iniciativas do {party.acronym}
                </div>
              </div>
              <ExternalLink className="w-5 h-5 text-neutral-11 group-hover:text-accent-9 transition-colors" />
            </Link>
            <Link
              to="/partidos/comparar"
              className="flex items-center justify-between p-4 bg-neutral-2 hover:bg-neutral-3 rounded-lg transition-colors group"
            >
              <div>
                <div className="text-neutral-12 font-medium">Comparar Partidos</div>
                <div className="text-sm text-neutral-11">
                  Vê os indicadores de dois partidos lado a lado
                </div>
              </div>
              <ExternalLink className="w-5 h-5 text-neutral-11 group-hover:text-accent-9 transition-colors" />
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default PartyPage;
