/**
 * useWatchlistReport — orchestrates:
 *   fetchWatchlistSymbols → runPricingScreener → buildWatchlistReportRows
 *   exposes generateAndPrint() (HTML + print window, CSV fallback on popup-block)
 *          downloadCsv()
 *          loading / error / isEmpty state
 */

import { useCallback, useState } from 'react';

import { fetchWatchlistSymbols } from '@/services/api/realtime';
import { runPricingScreener } from '@/services/api/pricing';
import { openPricingResearchPrintWindow } from '@/features/pricing/lib/report';
import type { ScreeningRow } from '@/features/pricing/lib/pricingResearch';
import {
  buildWatchlistReportRows,
  buildWatchlistReportHtml,
  buildWatchlistReportCsv,
} from '../lib/watchlistReport';

export interface UseWatchlistReportResult {
  generateAndPrint: () => Promise<void>;
  downloadCsv: () => Promise<void>;
  loading: boolean;
  error: string | null;
  isEmpty: boolean;
}

const SCREENER_BATCH_SIZE = 25;

export default function useWatchlistReport(): UseWatchlistReportResult {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isEmpty, setIsEmpty] = useState(false);

  /**
   * Fetch symbols + run screener, return shaped rows (or null on empty/error).
   */
  const fetchRows = useCallback(async () => {
    setLoading(true);
    setError(null);
    setIsEmpty(false);
    try {
      const symbols = await fetchWatchlistSymbols();
      if (!symbols.length) {
        setIsEmpty(true);
        return null;
      }

      const rows: ScreeningRow[] = [];
      const unavailable: string[] = [];
      let completedBatches = 0;
      let batchError: unknown;
      for (let offset = 0; offset < symbols.length; offset += SCREENER_BATCH_SIZE) {
        const batch = symbols.slice(offset, offset + SCREENER_BATCH_SIZE);
        try {
          const payload = await runPricingScreener(batch, '1y', batch.length, Math.min(6, batch.length), false);
          const result = payload as { results?: ScreeningRow[]; failures?: { symbol: string }[] };
          rows.push(...(result.results ?? []));
          unavailable.push(...(result.failures ?? []).map(({ symbol }) => symbol));
          completedBatches += 1;
        } catch (err) {
          batchError = err;
          unavailable.push(...batch);
        }
      }
      if (!completedBatches) throw batchError;

      return [
        ...buildWatchlistReportRows(rows),
        ...unavailable.map((symbol) => ({
          symbol, price: '—', fairValue: '—', gapPct: '—',
          direction: '未取得估值' as const, confidence: '—', score: '—',
        })),
      ];
    } catch (err) {
      const e = err as { userMessage?: string; message?: string } | undefined;
      setError(e?.userMessage ?? e?.message ?? '报告生成失败，请稍后重试');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const generateAndPrint = useCallback(async () => {
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.opener = null;
      printWindow.document.title = '自选股错价报告';
      printWindow.document.body.textContent = '正在生成报告…';
    }
    const rows = await fetchRows();
    if (!rows) {
      printWindow?.close();
      return;
    }

    const html = buildWatchlistReportHtml(rows, {
      generatedAt: new Date().toLocaleString('zh-CN'),
    });

    const opened = printWindow && !printWindow.closed && openPricingResearchPrintWindow(html, printWindow);
    if (!opened) {
      // Popup blocked — fall back to CSV download
      buildWatchlistReportCsv(rows);
    }
  }, [fetchRows]);

  const downloadCsv = useCallback(async () => {
    const rows = await fetchRows();
    if (!rows) return;
    buildWatchlistReportCsv(rows);
  }, [fetchRows]);

  return { generateAndPrint, downloadCsv, loading, error, isEmpty };
}
