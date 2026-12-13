import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import usePricingResearchData from '../usePricingResearchData';

const api = vi.hoisted(() => ({
  getGapAnalysis: vi.fn(),
  getPricingGapHistory: vi.fn(),
  getPricingPeerComparison: vi.fn(),
}));

vi.mock('@/services/api/pricing', () => api);
vi.mock('../usePricingSearch', () => ({
  default: () => ({ recordSearchHistory: vi.fn() }),
}));
vi.mock('../usePricingScreening', () => ({ default: () => ({}) }));

describe('usePricingResearchData', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    window.history.replaceState(null, '', '/');
    api.getPricingGapHistory.mockResolvedValue({});
    api.getPricingPeerComparison.mockResolvedValue({});
  });

  it('validates the symbol and lets the user retry when both models are unavailable', async () => {
    const { result } = renderHook(() => usePricingResearchData());
    await act(() => result.current.handleAnalyze('ZZZZINVALID777'));
    expect(result.current.error).toContain('1 至 12 个字符');
    expect(api.getGapAnalysis).not.toHaveBeenCalled();

    api.getGapAnalysis.mockResolvedValueOnce({
      symbol: 'AAPL',
      valuation: { error: '基本面暂不可用' },
      factor_model: { error: '无历史行情' },
    });
    await act(() => result.current.handleAnalyze('AAPL', '1y'));
    expect(result.current.error).toBe('基本面暂不可用；无历史行情');
    expect(result.current.data).toBeNull();
    expect(api.getPricingGapHistory).not.toHaveBeenCalled();

    api.getGapAnalysis.mockResolvedValueOnce({
      symbol: 'AAPL',
      valuation: { error: '基本面暂不可用' },
      factor_model: { capm: { beta: 0 } },
    });
    await act(() => result.current.handleAnalyze('AAPL', '1y'));
    expect(result.current.error).toBeNull();
    expect(result.current.analysisContext).toMatchObject({ symbol: 'AAPL', period: '1y' });

    act(() => {
      result.current.setSymbol('MSFT');
      result.current.setPeriod('2y');
    });
    expect(result.current.analysisContext).toMatchObject({ symbol: 'AAPL', period: '1y' });
    expect(api.getPricingGapHistory).toHaveBeenCalledExactlyOnceWith('AAPL', '1y', 72);
  });
});
