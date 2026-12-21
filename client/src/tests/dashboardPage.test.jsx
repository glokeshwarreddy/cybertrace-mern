import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { DashboardPage } from '../pages/DashboardPage.jsx';

const mockStats = vi.fn();
const mockTrends = vi.fn();

vi.mock('../services/api.js', () => ({
  dashboardApi: {
    stats: (...args) => mockStats(...args),
    trends: (...args) => mockTrends(...args),
  },
}));

vi.mock('recharts', () => {
  const Stub = ({ children }) => <div data-testid="recharts-stub">{children}</div>;
  return {
    ResponsiveContainer: Stub,
    AreaChart: ({ children }) => <svg data-testid="area-chart">{children}</svg>,
    Area: () => null,
    BarChart: ({ children }) => <div data-testid="status-bar-chart">{children}</div>,
    Bar: () => null,
    PieChart: ({ children }) => <div data-testid="pie-chart">{children}</div>,
    Pie: ({ children }) => <div>{children}</div>,
    Cell: () => null,
    CartesianGrid: () => null,
    Tooltip: () => null,
    XAxis: () => null,
    YAxis: () => null,
  };
});

const buildStatsPayload = (statusDistribution) => ({
  data: {
    data: {
      summary: {
        totalIncidents: 0,
        openIncidents: 0,
        criticalIncidents: 0,
        investigatingIncidents: 0,
        resolvedIncidents: 0,
        totalEvidence: 0,
      },
      severityDistribution: [],
      statusDistribution,
      recentIncidents: [],
      recentActivity: [],
    },
  },
});

const buildTrendsPayload = () => ({
  data: {
    data: {
      days: 14,
      series: [{ date: '2026-12-21', label: 'Dec 21', incidents: 0, critical: 0 }],
    },
  },
});

describe('DashboardPage Accessibility & Empty States', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockTrends.mockResolvedValue(buildTrendsPayload());
  });

  it('sets aria-pressed and accessible labels on trend range buttons', async () => {
    const user = userEvent.setup();
    mockStats.mockResolvedValue(buildStatsPayload([]));

    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    );

    const btn7 = await screen.findByRole('button', {
      name: /show incident trend for the last 7 days/i,
    });
    const btn14 = screen.getByRole('button', {
      name: /show incident trend for the last 14 days/i,
    });
    const btn30 = screen.getByRole('button', {
      name: /show incident trend for the last 30 days/i,
    });

    expect(btn7).toHaveAttribute('aria-pressed', 'false');
    expect(btn14).toHaveAttribute('aria-pressed', 'true');
    expect(btn30).toHaveAttribute('aria-pressed', 'false');

    await user.click(btn7);
    await waitFor(() => {
      expect(btn7).toHaveAttribute('aria-pressed', 'true');
      expect(btn14).toHaveAttribute('aria-pressed', 'false');
      expect(mockTrends).toHaveBeenCalledWith(7);
    });
  });

  it('shows EmptyState for Status Distribution when array is empty', async () => {
    mockStats.mockResolvedValue(buildStatsPayload([]));

    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    );

    expect(await screen.findByText(/no status data yet/i)).toBeInTheDocument();
    expect(screen.queryByTestId('status-bar-chart')).not.toBeInTheDocument();
  });

  it('shows EmptyState for Status Distribution when all counts are zero', async () => {
    mockStats.mockResolvedValue(
      buildStatsPayload([
        { name: 'Open', count: 0 },
        { name: 'Investigating', count: 0 },
        { name: 'Closed', count: 0 },
      ])
    );

    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    );

    expect(await screen.findByText(/no status data yet/i)).toBeInTheDocument();
    expect(screen.queryByTestId('status-bar-chart')).not.toBeInTheDocument();
  });

  it('renders the status bar chart when non-zero status counts exist', async () => {
    mockStats.mockResolvedValue(
      buildStatsPayload([
        { name: 'Open', count: 2 },
        { name: 'Investigating', count: 1 },
      ])
    );

    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    );

    expect(await screen.findByTestId('status-bar-chart')).toBeInTheDocument();
    expect(screen.queryByText(/no status data yet/i)).not.toBeInTheDocument();
  });
});
