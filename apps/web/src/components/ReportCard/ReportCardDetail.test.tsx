import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import {
  createDeputyWithHighCounts,
  createDeputyWithLowCounts,
  createDeputyWithNoAttendance,
  createDeputyWithNoVotes,
  createDeputyWithZeroMeetings,
  createExtendedInfoWithMultipleRoles,
  createExtendedInfoWithPartyChanges,
  createExtendedInfoWithStatusChanges,
  createMinimalDeputy,
  createMockDeputyDetail,
  createMockDeputyPartyHistory,
  createMockDeputyRole,
  createMockDeputyStatusHistory,
  createMockExtendedInfo,
} from '../../test/mocks/deputies';
import { expectNoGradeLetter, expectNoScoreLanguage } from '../../test/scoreLanguage';
import { ReportCardDetail } from './ReportCardDetail';

// Helper function to render with router
// biome-ignore lint/suspicious/noExplicitAny: test helper
const renderWithRouter = (ui: any) => {
  return render(<MemoryRouter>{ui}</MemoryRouter>);
};

vi.mock('../../services/attendance/useAttendanceBreakdown', () => ({
  useAttendanceBreakdown: () => ({
    data: [
      { key: 'present', label: 'Presente', note: 'inclui presença noutro órgão', count: 7 },
      { key: 'mission', label: 'Em missão parlamentar', count: 2 },
      { key: 'justified', label: 'Falta justificada', count: 0 },
    ],
  }),
}));

describe('ReportCardDetail', () => {
  describe('Header Section', () => {
    describe('Photo rendering', () => {
      it('should render deputy photo when photo_url is available', () => {
        const deputy = createMockDeputyDetail({
          photo_url: 'https://example.com/photo.jpg',
          short_name: 'João Silva',
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} />);

        const img = screen.getByRole('img');
        expect(img).toBeTruthy();
        expect(img.getAttribute('src')).toBe('https://example.com/photo.jpg');
        expect(img.getAttribute('alt')).toBe('João Silva');
      });

      it('should render placeholder when photo_url is null', () => {
        const deputy = createMockDeputyDetail({
          photo_url: null,
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} />);

        // Placeholder shows a "?" character
        expect(screen.getByText('?')).toBeTruthy();
        // Should not have an img element
        expect(screen.queryByRole('img')).toBeNull();
      });

      it('should render placeholder when photo_url is empty string', () => {
        const deputy = createMockDeputyDetail({
          photo_url: '',
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} />);

        // Empty string is falsy, so should show placeholder
        expect(screen.getByText('?')).toBeTruthy();
      });
    });

    describe('Name rendering', () => {
      it('should render deputy short_name as heading', () => {
        const deputy = createMockDeputyDetail({
          short_name: 'Maria Santos',
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} />);

        const heading = screen.getByRole('heading', { name: 'Maria Santos' });
        expect(heading).toBeTruthy();
        expect(heading.tagName).toBe('H1');
      });

      it('should render deputy full name below short_name', () => {
        const deputy = createMockDeputyDetail({
          name: 'Maria José Alves Santos',
          short_name: 'Maria Santos',
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} />);

        expect(screen.getByText('Maria José Alves Santos')).toBeTruthy();
      });
    });

    describe('Party badge', () => {
      it('should render party acronym badge when party_acronym is available', () => {
        const deputy = createMockDeputyDetail({
          party_acronym: 'PS',
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} />);

        expect(screen.getByText('PS')).toBeTruthy();
      });

      it('should not render party badge when party_acronym is null', () => {
        const deputy = createMockDeputyDetail({
          party_acronym: null,
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} />);

        // The party acronym should not appear in the header badge area
        // Note: party_acronym might still appear in other sections (Party Voting), so we check the header specifically
        const header = document.querySelector('.bg-linear-to-r');
        expect(header?.textContent).not.toContain('PS');
      });
    });

    describe('District rendering', () => {
      it('should render district name when district_name is available', () => {
        const deputy = createMockDeputyDetail({
          district_name: 'Lisboa',
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} />);

        expect(screen.getByText('Lisboa')).toBeTruthy();
      });

      it('should not render district when district_name is null', () => {
        const deputy = createMockDeputyDetail({
          district_name: null,
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} />);

        // Ensure no district text is rendered in header
        expect(screen.queryByText('Lisboa')).toBeNull();
      });
    });

    describe('Biography badges', () => {
      describe('Profession badge', () => {
        it('should render profession badge when profession is available', () => {
          const deputy = createMockDeputyDetail({
            profession: 'Advogado',
          });

          renderWithRouter(<ReportCardDetail deputy={deputy} />);

          expect(screen.getByText('Advogado')).toBeTruthy();
        });

        it('should not render profession badge when profession is null', () => {
          const deputy = createMockDeputyDetail({
            profession: null,
          });

          renderWithRouter(<ReportCardDetail deputy={deputy} />);

          expect(screen.queryByText('Advogado')).toBeNull();
        });
      });

      describe('Education badge', () => {
        it('should render education badge when education is available', () => {
          const deputy = createMockDeputyDetail({
            education: 'Licenciatura em Direito',
          });

          renderWithRouter(<ReportCardDetail deputy={deputy} />);

          expect(screen.getByText('Licenciatura em Direito')).toBeTruthy();
        });

        it('should not render education badge when education is null', () => {
          const deputy = createMockDeputyDetail({
            education: null,
          });

          renderWithRouter(<ReportCardDetail deputy={deputy} />);

          expect(screen.queryByText('Licenciatura em Direito')).toBeNull();
        });
      });

      it('should render both profession and education badges when both are available', () => {
        const deputy = createMockDeputyDetail({
          profession: 'Médico',
          education: 'Mestrado em Medicina',
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} />);

        expect(screen.getByText('Médico')).toBeTruthy();
        expect(screen.getByText('Mestrado em Medicina')).toBeTruthy();
      });

      it('should not render biography badges section when both profession and education are null', () => {
        const deputy = createMockDeputyDetail({
          profession: null,
          education: null,
        });

        const { container } = renderWithRouter(<ReportCardDetail deputy={deputy} />);

        // The biography badges wrapper should not exist
        const header = container.querySelector('.bg-linear-to-r');

        // The only flex-wrap in header should be for party/district, not biography badges
        // Biography badges have a specific mt-3 class
        const biographyBadges = header?.querySelector('.mt-3.flex.flex-wrap');
        expect(biographyBadges).toBeNull();
      });
    });

    describe('Minimal deputy (fallbacks)', () => {
      it('should render correctly with minimal data', () => {
        const deputy = createMinimalDeputy();

        renderWithRouter(<ReportCardDetail deputy={deputy} />);

        // Should show placeholder for photo
        expect(screen.getByText('?')).toBeTruthy();

        // Should still show name
        expect(screen.getByRole('heading', { name: deputy.short_name })).toBeTruthy();
        expect(screen.getByText(deputy.name)).toBeTruthy();
      });
    });
  });

  describe('Indicadores separados', () => {
    it('mostra presenças, iniciativas e votações do partido em blocos separados', () => {
      const deputy = createMockDeputyDetail({
        attendance_rate: 92.5,
        meetings_attended: 74,
        meetings_total: 80,
        proposal_count: 15,
      });

      renderWithRouter(<ReportCardDetail deputy={deputy} />);

      const attendance = screen.getByTestId('attendance-metric');
      expect(within(attendance).getByText('Presenças em plenário')).toBeTruthy();
      expect(within(attendance).getByText('93 %')).toBeTruthy();
      expect(within(attendance).getByText('Presente em 74 de 80 reuniões plenárias')).toBeTruthy();

      const proposals = screen.getByTestId('proposals-metric');
      expect(within(proposals).getByText('Iniciativas')).toBeTruthy();
      expect(within(proposals).getByText('15')).toBeTruthy();

      const votes = screen.getByTestId('party-votes-metric');
      expect(within(votes).getByText('Votações do partido (PS)')).toBeTruthy();
      expect(within(votes).getByText('145')).toBeTruthy();
      expect(within(votes).getByText('A favor: 120 · Contra: 15 · Abstenção: 10')).toBeTruthy();
    });

    it('dá a cada bloco uma linha com a fonte', () => {
      renderWithRouter(<ReportCardDetail deputy={createMockDeputyDetail()} />);

      for (const testId of ['attendance-metric', 'proposals-metric', 'party-votes-metric']) {
        expect(screen.getByTestId(testId).textContent).toContain('Fonte: parlamento.pt');
      }
    });

    it('não pinta os números de verde nem de vermelho', () => {
      for (const deputy of [createDeputyWithHighCounts(), createDeputyWithLowCounts()]) {
        const { container, unmount } = renderWithRouter(<ReportCardDetail deputy={deputy} />);
        for (const testId of ['attendance-metric', 'proposals-metric', 'party-votes-metric']) {
          const block = container.querySelector(`[data-testid="${testId}"]`);
          expect(block?.innerHTML).not.toMatch(/success|danger|warning|green|red/);
        }
        unmount();
      }
    });

    it('não mostra nota, pontos, posição, médias, intervenções nem perguntas', () => {
      const { container } = renderWithRouter(
        <ReportCardDetail deputy={createDeputyWithHighCounts()} />
      );

      expectNoScoreLanguage(container.textContent);
      expectNoGradeLetter(container);
      expect(screen.queryByTestId('grade-circle')).toBeNull();
      expect(screen.queryByTestId('interventions-metric')).toBeNull();
      expect(screen.queryByTestId('questions-metric')).toBeNull();
      expect(container.textContent).not.toMatch(/acima|abaixo|nacional|Intervenções|Perguntas/i);
      expect(screen.queryByRole('button', { name: /Ver como é calculada/ })).toBeNull();
    });

    it('diz «sem dados» nas presenças quando não há reuniões registadas, nunca 0 %', () => {
      renderWithRouter(<ReportCardDetail deputy={createDeputyWithZeroMeetings()} />);

      const attendance = screen.getByTestId('attendance-metric');
      expect(within(attendance).getByText('sem dados')).toBeTruthy();
      expect(attendance.textContent).not.toContain('0 %');
      expect(attendance.textContent).not.toContain('Presente em');
    });

    it('diz «sem dados» quando o total de reuniões é nulo', () => {
      renderWithRouter(<ReportCardDetail deputy={createDeputyWithNoAttendance()} />);

      expect(within(screen.getByTestId('attendance-metric')).getByText('sem dados')).toBeTruthy();
    });

    it('mostra 0 % quando há reuniões registadas e nenhuma presença', () => {
      const deputy = createMockDeputyDetail({
        attendance_rate: 0,
        meetings_attended: null,
        meetings_total: 80,
      });

      renderWithRouter(<ReportCardDetail deputy={deputy} />);

      const attendance = screen.getByTestId('attendance-metric');
      expect(within(attendance).getByText('0 %')).toBeTruthy();
      expect(within(attendance).getByText('Presente em 0 de 80 reuniões plenárias')).toBeTruthy();
    });

    it('mostra a presença em percentagem, sem a multiplicar por cem', () => {
      const deputy = createMockDeputyDetail({
        attendance_rate: 92,
        meetings_attended: 74,
        meetings_total: 80,
      });

      renderWithRouter(<ReportCardDetail deputy={deputy} />);

      expect(within(screen.getByTestId('attendance-metric')).getByText('92 %')).toBeTruthy();
      expect(screen.queryByText(/9200/)).toBeNull();
    });

    it('mostra zero iniciativas como zero', () => {
      renderWithRouter(<ReportCardDetail deputy={createDeputyWithLowCounts()} />);

      expect(within(screen.getByTestId('proposals-metric')).getByText('0')).toBeTruthy();
    });

    it('diz «sem dados» nas votações quando o partido não tem votações registadas', () => {
      renderWithRouter(<ReportCardDetail deputy={createDeputyWithNoVotes()} />);

      const votes = screen.getByTestId('party-votes-metric');
      expect(within(votes).getByText('sem dados')).toBeTruthy();
      expect(votes.textContent).not.toContain('A favor:');
    });
  });

  describe('Extended Info Section', () => {
    describe('Conditional rendering', () => {
      it('should NOT render extended info sections when extendedInfo is undefined', () => {
        const deputy = createMockDeputyDetail();

        renderWithRouter(<ReportCardDetail deputy={deputy} />);

        // None of the extended info sections should be rendered
        expect(screen.queryByText('Cargos e Funcoes')).toBeNull();
        expect(screen.queryByText('Histórico Partidário')).toBeNull();
        expect(screen.queryByText('Histórico de Situação')).toBeNull();
      });

      it('should NOT render extended info sections when extendedInfo is null', () => {
        const deputy = createMockDeputyDetail();

        renderWithRouter(<ReportCardDetail deputy={deputy} extendedInfo={null} />);

        // None of the extended info sections should be rendered
        expect(screen.queryByText('Cargos e Funcoes')).toBeNull();
        expect(screen.queryByText('Histórico Partidário')).toBeNull();
        expect(screen.queryByText('Histórico de Situação')).toBeNull();
      });
    });

    describe('Roles/Positions Section', () => {
      it('should render roles section when roles array has entries', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createMockExtendedInfo({
          roles: [createMockDeputyRole()],
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} extendedInfo={extendedInfo} />);

        expect(screen.getByText('Cargos e Funcoes')).toBeTruthy();
      });

      it('should NOT render roles section when roles array is empty', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createMockExtendedInfo({
          roles: [],
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} extendedInfo={extendedInfo} />);

        expect(screen.queryByText('Cargos e Funcoes')).toBeNull();
      });

      it('should display role name for each role', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createMockExtendedInfo({
          roles: [
            createMockDeputyRole({ role_name: 'Vice-Presidente da Comissão de Economia' }),
            createMockDeputyRole({ id: 'role-2', role_name: 'Membro da Comissão de Orçamento' }),
          ],
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} extendedInfo={extendedInfo} />);

        expect(screen.getByText('Vice-Presidente da Comissão de Economia')).toBeTruthy();
        expect(screen.getByText('Membro da Comissão de Orçamento')).toBeTruthy();
      });

      it('should display date range for roles', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createMockExtendedInfo({
          roles: [
            createMockDeputyRole({
              role_name: 'Secretário de Mesa',
              start_date: '2024-03-26',
              end_date: null,
            }),
          ],
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} extendedInfo={extendedInfo} />);

        // Node.js without full-icu formats dates as "03/2024" (may appear multiple times)
        expect(screen.getAllByText(/03\/2024 - presente/i).length).toBeGreaterThan(0);
      });

      it('should display closed date range for ended roles', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createMockExtendedInfo({
          roles: [
            createMockDeputyRole({
              role_name: 'Líder Parlamentar',
              start_date: '2022-03-01',
              end_date: '2024-03-26',
            }),
          ],
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} extendedInfo={extendedInfo} />);

        // Node.js without full-icu formats dates as "03/2022 - 03/2024"
        expect(screen.getByText(/03\/2022 - 03\/2024/i)).toBeTruthy();
      });

      it('should render multiple roles from createExtendedInfoWithMultipleRoles', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createExtendedInfoWithMultipleRoles();

        renderWithRouter(<ReportCardDetail deputy={deputy} extendedInfo={extendedInfo} />);

        expect(screen.getByText('Vice-Presidente da Comissão de Economia')).toBeTruthy();
        expect(screen.getByText('Membro da Comissão de Orçamento')).toBeTruthy();
      });
    });

    describe('Party History Section', () => {
      it('should NOT render party history section when partyHistory has only 1 entry', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createMockExtendedInfo({
          partyHistory: [createMockDeputyPartyHistory()],
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} extendedInfo={extendedInfo} />);

        // Party history should NOT show when there's only 1 entry
        expect(screen.queryByText('Histórico Partidário')).toBeNull();
      });

      it('should render party history section when partyHistory has more than 1 entry', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createExtendedInfoWithPartyChanges();

        renderWithRouter(<ReportCardDetail deputy={deputy} extendedInfo={extendedInfo} />);

        expect(screen.getByText('Histórico Partidário')).toBeTruthy();
      });

      it('should NOT render party history section when partyHistory is empty', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createMockExtendedInfo({
          partyHistory: [],
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} extendedInfo={extendedInfo} />);

        expect(screen.queryByText('Histórico Partidário')).toBeNull();
      });

      it('should display party acronyms for each party history entry', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createMockExtendedInfo({
          partyHistory: [
            createMockDeputyPartyHistory({ id: 'ph-1', party_acronym: 'PSD' }),
            createMockDeputyPartyHistory({ id: 'ph-2', party_acronym: 'IL' }),
          ],
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} extendedInfo={extendedInfo} />);

        expect(screen.getByText('PSD')).toBeTruthy();
        expect(screen.getByText('IL')).toBeTruthy();
      });

      it('should display date ranges for party history entries', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createMockExtendedInfo({
          partyHistory: [
            createMockDeputyPartyHistory({
              id: 'ph-1',
              party_acronym: 'PSD',
              start_date: '2020-10-25',
              end_date: '2022-06-15',
            }),
            createMockDeputyPartyHistory({
              id: 'ph-2',
              party_acronym: 'IL',
              start_date: '2022-06-16',
              end_date: null,
            }),
          ],
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} extendedInfo={extendedInfo} />);

        // Node.js without full-icu formats dates as "10/2020 - 06/2022"
        expect(screen.getByText(/10\/2020 - 06\/2022/i)).toBeTruthy();
        // Open date range for current party
        expect(screen.getByText(/06\/2022 - presente/i)).toBeTruthy();
      });

      it('should render party history from createExtendedInfoWithPartyChanges helper', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createExtendedInfoWithPartyChanges();

        renderWithRouter(<ReportCardDetail deputy={deputy} extendedInfo={extendedInfo} />);

        // Should show both party acronyms from the helper
        expect(screen.getByText('PSD')).toBeTruthy();
        expect(screen.getByText('IL')).toBeTruthy();
      });
    });

    describe('Status History Section', () => {
      it('should render status history section when statusHistory has entries', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createMockExtendedInfo({
          statusHistory: [createMockDeputyStatusHistory()],
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} extendedInfo={extendedInfo} />);

        expect(screen.getByText('Histórico de Situação')).toBeTruthy();
      });

      it('should NOT render status history section when statusHistory is empty', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createMockExtendedInfo({
          statusHistory: [],
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} extendedInfo={extendedInfo} />);

        expect(screen.queryByText('Histórico de Situação')).toBeNull();
      });

      it('should display status name for each status history entry', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createMockExtendedInfo({
          statusHistory: [
            createMockDeputyStatusHistory({ id: 'sh-1', status: 'Efetivo' }),
            createMockDeputyStatusHistory({ id: 'sh-2', status: 'Suspenso' }),
          ],
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} extendedInfo={extendedInfo} />);

        expect(screen.getByText('Efetivo')).toBeTruthy();
        expect(screen.getByText('Suspenso')).toBeTruthy();
      });

      it('should display date ranges for status history entries', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createMockExtendedInfo({
          statusHistory: [
            createMockDeputyStatusHistory({
              id: 'sh-1',
              status: 'Efetivo',
              start_date: '2024-03-26',
              end_date: null,
            }),
          ],
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} extendedInfo={extendedInfo} />);

        // Node.js without full-icu formats dates as "03/2024" (may appear multiple times)
        expect(screen.getAllByText(/03\/2024 - presente/i).length).toBeGreaterThan(0);
      });

      it('should render multiple status entries with varied dates', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createExtendedInfoWithStatusChanges();

        renderWithRouter(<ReportCardDetail deputy={deputy} extendedInfo={extendedInfo} />);

        // Should render all three status entries
        expect(screen.getAllByText('Efetivo').length).toBe(2);
        expect(screen.getByText('Suspenso')).toBeTruthy();
      });

      it('should apply correct color indicator for "Efetivo" status', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createMockExtendedInfo({
          statusHistory: [createMockDeputyStatusHistory({ status: 'Efetivo' })],
        });

        const { container } = renderWithRouter(
          <ReportCardDetail deputy={deputy} extendedInfo={extendedInfo} />
        );

        // The "Efetivo" status should have a green (success) indicator
        const statusIndicator = container.querySelector('.bg-success-9');
        expect(statusIndicator).toBeTruthy();
      });

      it('should apply correct color indicator for "Suspenso" status', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createMockExtendedInfo({
          statusHistory: [createMockDeputyStatusHistory({ status: 'Suspenso' })],
        });

        const { container } = renderWithRouter(
          <ReportCardDetail deputy={deputy} extendedInfo={extendedInfo} />
        );

        // The "Suspenso" status should have a yellow (warning) indicator
        const statusIndicator = container.querySelector('.bg-warning-9');
        expect(statusIndicator).toBeTruthy();
      });

      it('should apply neutral color indicator for other status types', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createMockExtendedInfo({
          statusHistory: [createMockDeputyStatusHistory({ status: 'Renunciou' })],
        });

        const { container } = renderWithRouter(
          <ReportCardDetail deputy={deputy} extendedInfo={extendedInfo} />
        );

        // Other statuses should have a neutral indicator
        const statusIndicator = container.querySelector('.bg-neutral-9');
        expect(statusIndicator).toBeTruthy();
      });

      it('should handle case-insensitive status matching for color indicators', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = createMockExtendedInfo({
          statusHistory: [
            createMockDeputyStatusHistory({ id: 'sh-1', status: 'EFETIVO' }),
            createMockDeputyStatusHistory({ id: 'sh-2', status: 'suspenso temporariamente' }),
          ],
        });

        const { container } = renderWithRouter(
          <ReportCardDetail deputy={deputy} extendedInfo={extendedInfo} />
        );

        // Both should use the correct color indicators despite case differences
        expect(container.querySelector('.bg-success-9')).toBeTruthy();
        expect(container.querySelector('.bg-warning-9')).toBeTruthy();
      });
    });

    describe('All extended info sections together', () => {
      it('should render all extended info sections when all have data', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = {
          roles: [createMockDeputyRole({ role_name: 'Presidente da Comissão' })],
          partyHistory: [
            createMockDeputyPartyHistory({ id: 'ph-1', party_acronym: 'PS' }),
            createMockDeputyPartyHistory({ id: 'ph-2', party_acronym: 'PSD' }),
          ],
          statusHistory: [createMockDeputyStatusHistory({ status: 'Efetivo' })],
        };

        renderWithRouter(<ReportCardDetail deputy={deputy} extendedInfo={extendedInfo} />);

        // All sections should be rendered
        expect(screen.getByText('Cargos e Funcoes')).toBeTruthy();
        expect(screen.getByText('Histórico Partidário')).toBeTruthy();
        expect(screen.getByText('Histórico de Situação')).toBeTruthy();

        // And their content (party acronyms may appear multiple times in different sections)
        expect(screen.getByText('Presidente da Comissão')).toBeTruthy();
        expect(screen.getAllByText('PS').length).toBeGreaterThan(0);
        expect(screen.getAllByText('PSD').length).toBeGreaterThan(0);
        expect(screen.getAllByText('Efetivo').length).toBeGreaterThan(0);
      });

      it('should only render sections with data, skipping empty ones', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = {
          roles: [], // Empty - should not render
          partyHistory: [
            createMockDeputyPartyHistory({ id: 'ph-1', party_acronym: 'PS' }),
            createMockDeputyPartyHistory({ id: 'ph-2', party_acronym: 'BE' }),
          ], // 2 entries - should render
          statusHistory: [], // Empty - should not render
        };

        renderWithRouter(<ReportCardDetail deputy={deputy} extendedInfo={extendedInfo} />);

        // Only party history should be rendered
        expect(screen.queryByText('Cargos e Funcoes')).toBeNull();
        expect(screen.getByText('Histórico Partidário')).toBeTruthy();
        expect(screen.queryByText('Histórico de Situação')).toBeNull();
      });

      it('should skip party history when only 1 entry exists but render other sections', () => {
        const deputy = createMockDeputyDetail();
        const extendedInfo = {
          roles: [createMockDeputyRole({ role_name: 'Secretário' })],
          partyHistory: [createMockDeputyPartyHistory({ party_acronym: 'PS' })], // Only 1 entry - should NOT render
          statusHistory: [createMockDeputyStatusHistory({ status: 'Efetivo' })],
        };

        renderWithRouter(<ReportCardDetail deputy={deputy} extendedInfo={extendedInfo} />);

        // Roles and status history should render, but not party history
        expect(screen.getByText('Cargos e Funcoes')).toBeTruthy();
        expect(screen.queryByText('Histórico Partidário')).toBeNull();
        expect(screen.getByText('Histórico de Situação')).toBeTruthy();
      });
    });
  });

  describe('Biography Section', () => {
    describe('Conditional rendering', () => {
      it('should render biography section when bio_narrative exists', () => {
        const deputy = createMockDeputyDetail({
          bio_narrative: 'Esta é uma biografia de teste do deputado.',
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} />);

        expect(screen.getByText('Biografia')).toBeTruthy();
      });

      it('should NOT render biography section when bio_narrative is null', () => {
        const deputy = createMockDeputyDetail({
          bio_narrative: null,
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} />);

        expect(screen.queryByText('Biografia')).toBeNull();
      });

      it('should NOT render biography section when bio_narrative is undefined', () => {
        const deputy = createMinimalDeputy();

        renderWithRouter(<ReportCardDetail deputy={deputy} />);

        expect(screen.queryByText('Biografia')).toBeNull();
      });

      it('should NOT render biography section when bio_narrative is empty string', () => {
        const deputy = createMockDeputyDetail({
          bio_narrative: '',
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} />);

        // Empty string is falsy, so should not render
        expect(screen.queryByText('Biografia')).toBeNull();
      });
    });

    describe('Biography content display', () => {
      it('should display the full bio_narrative text', () => {
        const bioText =
          'João Silva Santos é um deputado experiente com mais de 10 anos de carreira política.';
        const deputy = createMockDeputyDetail({
          bio_narrative: bioText,
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} />);

        expect(screen.getByText(bioText)).toBeTruthy();
      });

      it('should display long biography text correctly', () => {
        const longBio =
          'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.';
        const deputy = createMockDeputyDetail({
          bio_narrative: longBio,
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} />);

        expect(screen.getByText(longBio)).toBeTruthy();
      });
    });

    describe('Biography source indicator', () => {
      it('should display source indicator showing scraper as source type', () => {
        const deputy = createMockDeputyDetail({
          bio_narrative: 'Biografia do deputado.',
          biography_source_url: 'https://www.parlamento.pt/deputado/bio',
        });

        const { container } = renderWithRouter(<ReportCardDetail deputy={deputy} />);

        // Find the biography section and check for the Globe icon (scraper indicator)
        const biographySection = screen.getByText('Biografia').closest('div');
        expect(biographySection).toBeTruthy();

        // The source indicator should be present in the header
        const sourceIndicator = container.querySelector(
          'a[href="https://www.parlamento.pt/deputado/bio"]'
        );
        expect(sourceIndicator).toBeTruthy();
      });

      it('should render external link when biography_source_url is provided', () => {
        const deputy = createMockDeputyDetail({
          bio_narrative: 'Biografia do deputado.',
          biography_source_url: 'https://www.parlamento.pt/deputado/12345/bio',
        });

        const { container } = renderWithRouter(<ReportCardDetail deputy={deputy} />);

        // Check for external link in the biography section
        const externalLink = container.querySelector(
          'a[href="https://www.parlamento.pt/deputado/12345/bio"]'
        );
        expect(externalLink).toBeTruthy();
        expect(externalLink?.getAttribute('target')).toBe('_blank');
        expect(externalLink?.getAttribute('rel')).toBe('noopener noreferrer');
      });

      it('should NOT render external link when biography_source_url is null', () => {
        const deputy = createMockDeputyDetail({
          bio_narrative: 'Biografia do deputado.',
          biography_source_url: null,
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} />);

        // Find the biography section
        const biographyHeading = screen.getByText('Biografia');
        const biographyContainer = biographyHeading.closest('div');

        // Check that there is no external link in this section
        // The SourceIndicator should not render the <a> element when sourceUrl is null
        const sourceIndicatorSpan = biographyContainer?.querySelector('.text-xs.text-neutral-9');
        if (sourceIndicatorSpan) {
          // Should not have an anchor inside
          const anchor = sourceIndicatorSpan.querySelector('a');
          expect(anchor).toBeNull();
        }
      });
    });
  });

  describe('Data Sources Footer', () => {
    describe('Footer rendering', () => {
      it('should always render the data sources footer', () => {
        const deputy = createMockDeputyDetail();

        renderWithRouter(<ReportCardDetail deputy={deputy} />);

        // Footer should contain API source description
        expect(screen.getByText('API: Dados base, votos')).toBeTruthy();
        // Footer should contain Scraper source description
        expect(screen.getByText('Scraper: Presença, biografia')).toBeTruthy();
      });

      it('should render footer even for minimal deputy', () => {
        const deputy = createMinimalDeputy();

        renderWithRouter(<ReportCardDetail deputy={deputy} />);

        expect(screen.getByText('API: Dados base, votos')).toBeTruthy();
        expect(screen.getByText('Scraper: Presença, biografia')).toBeTruthy();
      });
    });

    describe('Last synced date display', () => {
      it('should display formatted last_synced_at date when available', () => {
        const deputy = createMockDeputyDetail({
          last_synced_at: '2024-10-15T08:00:00Z',
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} />);

        // Node.js without full-icu formats dates as "10/2024"
        expect(screen.getByText(/Atualizado:/)).toBeTruthy();
        expect(screen.getByText(/10\/2024/i)).toBeTruthy();
      });

      it('should NOT display Atualizado when last_synced_at is null', () => {
        const deputy = createMockDeputyDetail({
          last_synced_at: null,
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} />);

        // The "Atualizado:" text should not appear
        expect(screen.queryByText(/Atualizado:/)).toBeNull();
      });

      it('should display different date formats correctly', () => {
        const deputy = createMockDeputyDetail({
          last_synced_at: '2024-03-01T14:30:00Z',
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} />);

        // Node.js without full-icu formats dates as "03/2024"
        expect(screen.getByText(/03\/2024/i)).toBeTruthy();
      });

      it('should display date from earlier years correctly', () => {
        const deputy = createMockDeputyDetail({
          last_synced_at: '2023-12-25T10:00:00Z',
        });

        renderWithRouter(<ReportCardDetail deputy={deputy} />);

        // Node.js without full-icu formats dates as "12/2023"
        expect(screen.getByText(/12\/2023/i)).toBeTruthy();
      });
    });

    describe('Footer structure', () => {
      it('should have proper footer styling with bg-neutral-2', () => {
        const deputy = createMockDeputyDetail();

        const { container } = renderWithRouter(<ReportCardDetail deputy={deputy} />);

        // Find the footer element
        const footer = container.querySelector('.bg-neutral-2.p-4.border-t.border-neutral-5');
        expect(footer).toBeTruthy();
      });

      it('should contain both source icons (Database and Globe)', () => {
        const deputy = createMockDeputyDetail();

        const { container } = renderWithRouter(<ReportCardDetail deputy={deputy} />);

        // Find footer and check for both icon types (both Database and Globe should be present)
        const footer = container.querySelector('.p-4.border-t.border-neutral-5.bg-neutral-2');
        expect(footer).toBeTruthy();

        // Both icons should render as SVG elements with specific classes
        const svgIcons = footer?.querySelectorAll('svg');
        expect(svgIcons?.length).toBeGreaterThanOrEqual(2);
      });
    });

    describe('Integration with minimal deputy', () => {
      it('should render footer but without Atualizado for minimal deputy', () => {
        const deputy = createMinimalDeputy();

        renderWithRouter(<ReportCardDetail deputy={deputy} />);

        // Footer sources should still render
        expect(screen.getByText('API: Dados base, votos')).toBeTruthy();
        expect(screen.getByText('Scraper: Presença, biografia')).toBeTruthy();

        // But Atualizado should not render since last_synced_at is null
        expect(screen.queryByText(/Atualizado:/)).toBeNull();
      });
    });
  });

  describe('Official profile link and attendance breakdown', () => {
    it('shows the official link when biography_id is set', () => {
      renderWithRouter(<ReportCardDetail deputy={createMockDeputyDetail({ biography_id: 123 })} />);
      expect(screen.getByTestId('official-profile-link')).toHaveAttribute(
        'href',
        'https://www.parlamento.pt/DeputadoGP/Paginas/Biografia.aspx?BID=123'
      );
    });

    it('hides the official link when biography_id is null', () => {
      renderWithRouter(
        <ReportCardDetail deputy={createMockDeputyDetail({ biography_id: null })} />
      );
      expect(screen.queryByTestId('official-profile-link')).not.toBeInTheDocument();
    });

    it('shows only non-zero buckets and the note', () => {
      renderWithRouter(<ReportCardDetail deputy={createMockDeputyDetail()} />);
      expect(screen.getByText('Em missão parlamentar')).toBeInTheDocument();
      expect(screen.queryByText('Falta justificada')).not.toBeInTheDocument();
      expect(
        screen.getByText('Missão parlamentar e faltas justificadas são ausências autorizadas.')
      ).toBeInTheDocument();
    });
  });
});
