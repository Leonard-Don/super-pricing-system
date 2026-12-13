import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

// ---------------------------------------------------------------------------
// Mock runQuantValuationLab from quantLab API
// ---------------------------------------------------------------------------
const mockRunQuantValuationLab = vi.fn();
const mockCreateResearchTask = vi.fn();
vi.mock('@/services/api/quantLab', () => ({
  runQuantValuationLab: (...args: unknown[]) => mockRunQuantValuationLab(...args),
  queueQuantValuationLab: vi.fn(),
}));
vi.mock('@/services/api/core', async (importOriginal) => ({
  ...await importOriginal<typeof import('@/services/api/core')>(),
  default: { post: (_path: string, payload: unknown) => mockCreateResearchTask(payload) },
}));

// Minimal valuation result shape (enough for stat cards)
const MINIMAL_RESULT = {
  ensemble_valuation: {
    fair_value: 182.5,
    gap_pct: -0.087,
    models: [
      { model: 'DCF', value: 185.0, weight: 0.5 },
      { model: 'Comparable', value: 180.0, weight: 0.5 },
    ],
  },
  analysis: {
    valuation: {
      current_price: 168.0,
    },
  },
  valuation_history: [
    {
      timestamp: '2025-06-01T10:00:00Z',
      fair_value: 182.5,
      market_price: 168.0,
      gap_pct: -8.7,
    },
  ],
  peer_matrix: {
    sector: 'Technology',
    industry: 'Software',
    summary: {
      peer_count: 4,
      custom_peer_count: 2,
      median_peer_premium_discount: -3.5,
    },
    rows: [
      {
        symbol: 'MSFT',
        is_target: false,
        peer_source: 'auto',
        current_price: 320.0,
        fair_value: 310.0,
        premium_discount: 3.2,
        pe_ratio: 28.5,
        price_to_sales: 9.5,
        revenue_growth: 0.12,
        earnings_growth: 0.15,
        return_on_equity: 0.42,
        profit_margin: 0.36,
        value_score: 0.65,
        growth_score: 0.71,
        quality_score: 0.82,
      },
    ],
  },
};

import ValuationLabPage from '@/routes/pricing/ValuationLabPage';

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/pricing/valuation']}>
      <ValuationLabPage />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  mockRunQuantValuationLab.mockReset();
  mockCreateResearchTask.mockReset();
});

describe('ValuationLabPage', () => {
  it('renders the page title', () => {
    renderPage();
    expect(screen.getByText(/估值历史/)).toBeInTheDocument();
  });

  it('renders the symbol input with default value', () => {
    renderPage();
    const input = screen.getByLabelText(/股票代码/);
    expect(input).toBeInTheDocument();
    expect((input as HTMLInputElement).value).toBe('AAPL');
  });

  it('renders the 运行估值 button', () => {
    renderPage();
    expect(screen.getByRole('button', { name: /运行估值/ })).toBeInTheDocument();
  });

  it('calls runQuantValuationLab when 运行估值 is clicked with a symbol', async () => {
    mockRunQuantValuationLab.mockResolvedValue(MINIMAL_RESULT);
    renderPage();

    // Symbol already pre-filled with AAPL
    const btn = screen.getByRole('button', { name: /运行估值/ });
    fireEvent.click(btn);

    await waitFor(() => {
      expect(mockRunQuantValuationLab).toHaveBeenCalledOnce();
    });

    const callArg = mockRunQuantValuationLab.mock.calls[0][0] as { symbol: string };
    expect(callArg.symbol).toBe('AAPL');
    expect(callArg).not.toHaveProperty('period');
    expect(screen.queryByLabelText('因子周期')).not.toBeInTheDocument();
  });

  it('renders 3 stat cards after a successful run', async () => {
    mockRunQuantValuationLab.mockResolvedValue(MINIMAL_RESULT);
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /运行估值/ }));

    // 综合公允价值 stat card (may also appear as table column header — use getAllBy)
    await waitFor(() => {
      expect(screen.getAllByText('综合公允价值').length).toBeGreaterThan(0);
    });

    // 市场偏离 stat card
    expect(screen.getByText('市场偏离')).toBeInTheDocument();

    // gap_pct (-8.7) is already percentage points → renders "-8.7%", NOT "-870%".
    // Guards against the double-scaling regression flagged in PR #90 review.
    expect(screen.getAllByText('-8.7%').length).toBeGreaterThan(0);
    expect(screen.queryByText(/-870/)).toBeNull();

    // 现价 stat card (may also appear as table column header)
    expect(screen.getByText('估值参考价')).toBeInTheDocument();
  });

  it('renders fair value from result', async () => {
    mockRunQuantValuationLab.mockResolvedValue(MINIMAL_RESULT);
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /运行估值/ }));

    await waitFor(() => {
      // $182.50 formatted — may appear in stat card and history table
      expect(screen.getAllByText(/182\.5/).length).toBeGreaterThan(0);
    });
  });

  it('renders current price from result', async () => {
    mockRunQuantValuationLab.mockResolvedValue(MINIMAL_RESULT);
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /运行估值/ }));

    await waitFor(() => {
      // $168.00 formatted — may appear in stat card and table
      expect(screen.getAllByText(/168/).length).toBeGreaterThan(0);
    });
  });

  it('uses the valuation market currency and keeps missing prices distinct from zero', async () => {
    mockRunQuantValuationLab.mockResolvedValue({
      ...MINIMAL_RESULT,
      symbol: '600519.SS',
      analysis: { valuation: { current_price: null } },
      valuation_history: [
        { timestamp: '2025-06-01T10:00:00Z', fair_value: 0, market_price: null, gap_pct: null },
      ],
    });
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /运行估值/ }));

    expect(await screen.findByText('¥182.50')).toBeInTheDocument();
    expect(screen.getByText('¥0.00')).toBeInTheDocument();
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(3);
    expect(screen.getByText('$320.00 / $310.00')).toBeInTheDocument();
  });

  it('shows error message when API call fails', async () => {
    mockRunQuantValuationLab.mockRejectedValue(new Error('服务器错误'));
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /运行估值/ }));

    await waitFor(() => {
      expect(screen.getByText(/服务器错误|估值失败/)).toBeInTheDocument();
    });
  });

  it('shows an upstream valuation failure and lets the user retry', async () => {
    mockRunQuantValuationLab.mockResolvedValueOnce({ valuation_error: '基本面取数超时' });
    mockRunQuantValuationLab.mockResolvedValueOnce(MINIMAL_RESULT);
    renderPage();

    fireEvent.change(screen.getByLabelText('股票代码'), { target: { value: 'AAPL' } });
    fireEvent.click(screen.getByRole('button', { name: '运行估值' }));

    expect(await screen.findByText('基本面取数超时')).toBeInTheDocument();
    expect(screen.queryByText('综合公允价值')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '重试估值' }));
    expect((await screen.findAllByText('综合公允价值')).length).toBeGreaterThan(0);
  });

  it('compares selected snapshots and leaves legacy assumptions unavailable', async () => {
    const legacy = MINIMAL_RESULT.valuation_history[0];
    const prior = {
      ...legacy,
      timestamp: '2025-07-01T10:00:00Z',
      dcf_assumptions: { wacc: 0.08, initial_growth: 0.05, terminal_growth: 0.02 },
    };
    mockRunQuantValuationLab.mockResolvedValue({
      ...MINIMAL_RESULT,
      symbol: 'AAPL',
      valuation_history: [{
        ...prior,
        timestamp: '2025-08-01T10:00:00Z',
        price_as_of: '2025-07-31',
        dcf_assumptions: { ...prior.dcf_assumptions, wacc: 0.09 },
      }, prior, legacy],
    });
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: /运行估值/ }));
    const baseline = await screen.findByRole('combobox', { name: '基准快照' });
    expect(screen.getByText('+1.00 个百分点')).toBeInTheDocument();
    expect(screen.getByText('2025-07-31')).toBeInTheDocument();

    fireEvent.change(baseline, { target: { value: legacy.timestamp } });
    const row = screen.getByRole('row', { name: /WACC/ });
    expect(within(row).getAllByText('—')).toHaveLength(2);

    mockCreateResearchTask.mockResolvedValue({ data: { success: true, data: { id: 'valuation-aapl' }, error: null } });
    fireEvent.click(screen.getByRole('button', { name: '保存对比到研究工作台' }));
    expect(await screen.findByText('已保存到研究工作台')).toBeInTheDocument();
    const link = screen.getByRole('link', { name: '打开已保存的对比' });
    expect(link.getAttribute('href')).toContain('valuation-aapl');
    expect(mockCreateResearchTask).toHaveBeenCalledWith(expect.objectContaining({
      symbol: 'AAPL',
      type: 'pricing',
      snapshot: expect.objectContaining({
        payload: {
          baseline: legacy,
          comparison: expect.objectContaining({ price_as_of: '2025-07-31' }),
        },
      }),
    }));
  });

  it('does not submit when symbol is empty', () => {
    renderPage();

    // Clear symbol input
    const input = screen.getByLabelText(/股票代码/);
    fireEvent.change(input, { target: { value: '' } });

    fireEvent.click(screen.getByRole('button', { name: /运行估值/ }));

    expect(mockRunQuantValuationLab).not.toHaveBeenCalled();
  });
});
