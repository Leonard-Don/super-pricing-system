/**
 * ValuationLabPage — /pricing/valuation
 *
 * QuantLab 估值历史面板. Form → run sync valuation → show:
 *   - 3 stat cards (fair_value / gap_pct / current_price)
 *   - model-weights table
 *   - valuation-history table
 *   - peer-matrix table
 *
 * Async queue (TODO P2): queueQuantValuationLab is not wired — sync-only.
 */

import * as React from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { DataTable } from '@/components/DataTable';
import {
  StatPanel,
  DataNumber,
  GlassPanel,
  SectionFrame,
  Reveal,
  MicroBar,
  Sparkline,
} from '@/components/command';
import useValuationLab, {
  type ValuationModel,
  type ValuationHistoryRow,
  type PeerRow,
} from '@/features/pricing/hooks/useValuationLab';
import { formatPercentage } from '@/utils/formatting';
import { formatPricingCurrency } from '@/features/pricing/lib/currency';
import { CredibilityPanel } from '@/features/credibility/components/CredibilityPanel';
import { fetchPricingCredibility } from '@/features/credibility/api';
import type { CredibilityResponse } from '@/features/credibility/types';
import { createResearchTask } from '@/services/api/research';

// ---------------------------------------------------------------------------
// Signed-percentage format helper
// ---------------------------------------------------------------------------
function formatSignedPct(v: number): string {
  // `gap_pct` from /quant-lab/valuation-lab is already in percentage points
  // (backend computes ((price - fair_value) / fair_value) * 100), so do NOT
  // re-scale by 100 here — that would render +1234% instead of +12.34%.
  const pct = v.toFixed(1);
  return v > 0 ? `+${pct}%` : `${pct}%`;
}

// ---------------------------------------------------------------------------
// Table column definitions
// ---------------------------------------------------------------------------

const buildModelColumns = (symbol?: string): ColumnDef<ValuationModel>[] => [
  { accessorKey: 'model', header: '模型' },
  {
    accessorKey: 'value',
    header: '估值',
    cell: ({ getValue }) => (
      <DataNumber value={formatPricingCurrency(getValue(), symbol)} />
    ),
  },
  {
    accessorKey: 'weight',
    header: '权重',
    cell: ({ getValue }) => {
      const w = Number(getValue() ?? 0);
      return (
        <div className="flex flex-col gap-1 min-w-[80px]">
          <DataNumber value={formatPercentage(w)} />
          <MicroBar value={w} max={1} tone="amber" />
        </div>
      );
    },
  },
];

const buildHistoryColumns = (symbol?: string): ColumnDef<ValuationHistoryRow>[] => [
  {
    accessorKey: 'timestamp',
    header: '时间',
    cell: ({ getValue }) =>
      String(getValue() ?? '').slice(0, 19).replace('T', ' '),
  },
  {
    accessorKey: 'fair_value',
    header: '综合公允价值',
    cell: ({ getValue }) => (
      <DataNumber value={formatPricingCurrency(getValue(), symbol)} />
    ),
  },
  {
    accessorKey: 'market_price',
    header: '现价',
    cell: ({ getValue }) => (
      <DataNumber value={formatPricingCurrency(getValue(), symbol)} />
    ),
  },
  {
    accessorKey: 'gap_pct',
    header: '偏离',
    cell: ({ getValue }) => {
      const gap = getValue<number | null | undefined>();
      if (gap == null) return <DataNumber value="—" />;
      const v = Number(gap);
      const label = formatSignedPct(v);
      return (
        <div className="flex flex-col gap-1 min-w-[80px]">
          <DataNumber
            value={label}
            tone={v > 0 ? 'pos' : v < 0 ? 'neg' : 'default'}
          />
          <MicroBar value={v} diverging max={30} tone={v > 0 ? 'pos' : 'neg'} />
        </div>
      );
    },
  },
];

function SnapshotComparison({ rows, symbol }: { rows: ValuationHistoryRow[]; symbol?: string }) {
  const [baselineTime, setBaselineTime] = React.useState('');
  const [comparisonTime, setComparisonTime] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [savedPair, setSavedPair] = React.useState('');
  const [saveError, setSaveError] = React.useState(false);
  const baseline = rows.find((row) => row.timestamp === baselineTime) ?? rows[1];
  const comparison = rows.find((row) => row.timestamp === comparisonTime) ?? rows[0];
  const selectedPair = JSON.stringify([baseline.timestamp, comparison.timestamp]);

  async function saveComparison() {
    if (!symbol || saving || baseline === comparison || selectedPair === savedPair) return;
    setSaving(true);
    setSaveError(false);
    try {
      await createResearchTask({
        type: 'pricing',
        source: 'valuation_lab',
        status: 'new',
        symbol,
        template: '',
        note: '',
        title: `${symbol} 估值快照对比`,
        snapshot: {
          headline: `${symbol} 估值快照对比`,
          summary: `${baseline.timestamp} → ${comparison.timestamp}`,
          payload: { baseline, comparison },
          saved_at: '',
        },
      });
      setSavedPair(selectedPair);
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  }

  const currency = (value: number) => formatPricingCurrency(value, symbol);
  const ratio = (value: number) => `${(value * 100).toFixed(2)}%`;
  const points = (value: number) => `${(value * 100).toFixed(2)} 个百分点`;
  const modelNames = [...new Set([
    ...(baseline.models ?? []).map(({ model }) => model),
    ...(comparison.models ?? []).map(({ model }) => model),
  ])];
  const numericRow = (
    label: string,
    before: number | null | undefined,
    after: number | null | undefined,
    format: (value: number) => string,
    formatDelta = format,
  ) => [
    label,
    before == null ? '—' : format(before),
    after == null ? '—' : format(after),
    before == null || after == null ? '—' :
      `${after > before ? '+' : ''}${formatDelta(after - before)}`,
  ];
  const details = [
    ['行情日期', baseline.price_as_of ?? '—', comparison.price_as_of ?? '—', '—'],
    ['行情来源', baseline.price_source ?? '—', comparison.price_source ?? '—', '—'],
    ['财报报告期', baseline.fundamentals_report_date ?? '—', comparison.fundamentals_report_date ?? '—', '—'],
    numericRow('综合公允价值', baseline.fair_value, comparison.fair_value, currency),
    numericRow('市场价格', baseline.market_price, comparison.market_price, currency),
    numericRow('WACC', baseline.dcf_assumptions?.wacc, comparison.dcf_assumptions?.wacc, ratio, points),
    numericRow('初始增长率', baseline.dcf_assumptions?.initial_growth, comparison.dcf_assumptions?.initial_growth, ratio, points),
    numericRow('永续增长率', baseline.dcf_assumptions?.terminal_growth, comparison.dcf_assumptions?.terminal_growth, ratio, points),
    ...modelNames.map((model) => numericRow(
      model,
      baseline.models?.find((item) => item.model === model)?.value,
      comparison.models?.find((item) => item.model === model)?.value,
      currency,
    )),
  ];
  return (
    <div className="mt-4 space-y-3">
      <h3 className="text-sm font-semibold">估值快照对比</h3>
      <div className="flex flex-wrap gap-3">
        {([
          ['基准快照', baseline.timestamp, setBaselineTime],
          ['对比快照', comparison.timestamp, setComparisonTime],
        ] as const).map(([label, value, onChange]) => (
          <label key={label} className="flex flex-col gap-1 text-sm">
            {label}
            <select className="rounded-md border bg-background p-2" value={value} onChange={(event) => onChange(event.target.value)}>
              {rows.map((row) => (
                <option key={row.timestamp} value={row.timestamp}>
                  {row.timestamp.replace('T', ' ')}{row.period ? ` · ${row.period}` : ''}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      {symbol && (
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={saving || baseline === comparison || selectedPair === savedPair}
            onClick={() => void saveComparison()}
          >
            {saving ? '保存中…' : '保存对比到研究工作台'}
          </Button>
          {selectedPair === savedPair && <span role="status">已保存到研究工作台</span>}
          {saveError && <span role="alert">保存失败，请重试</span>}
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr>{['项目', '基准', '对比', '变化'].map((label) => <th key={label} scope="col" className="p-2 text-left">{label}</th>)}</tr>
          </thead>
          <tbody>
            {details.map(([label, before, after, delta]) => (
              <tr key={label} className="border-t">
                <th scope="row" className="whitespace-nowrap p-2 text-left font-medium">{label}</th>
                <td className="p-2">{before}</td>
                <td className="p-2">{after}</td>
                <td className="p-2">{delta}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const PEER_COLUMNS: ColumnDef<PeerRow>[] = [
  {
    accessorKey: 'symbol',
    header: '标的',
    cell: ({ row }) => {
      const { symbol, is_target, peer_source } = row.original;
      return (
        <span className="flex items-center gap-1.5 font-medium">
          {symbol}
          {is_target ? (
            <span className="rounded px-1 py-0.5 text-xs bg-primary/10 text-primary">
              当前
            </span>
          ) : (
            <span className="rounded px-1 py-0.5 text-xs bg-muted text-muted-foreground">
              {peer_source === 'custom' ? '自定义' : '自动'}
            </span>
          )}
        </span>
      );
    },
  },
  {
    id: 'price_fair',
    header: '现价 / 公允',
    cell: ({ row }) => {
      const { current_price, fair_value, symbol } = row.original;
      return (
        <DataNumber
          value={`${formatPricingCurrency(current_price, symbol)} / ${formatPricingCurrency(fair_value, symbol)}`}
        />
      );
    },
  },
  {
    accessorKey: 'premium_discount',
    header: '溢折价',
    cell: ({ getValue }) => {
      const v = getValue();
      if (v === null || v === undefined) return '--';
      const num = Number(v);
      const label = `${num > 0 ? '+' : ''}${num.toFixed(1)}%`;
      return (
        <div className="flex flex-col gap-1 min-w-[80px]">
          <DataNumber
            value={label}
            tone={num > 0 ? 'pos' : num < 0 ? 'neg' : 'default'}
          />
          <MicroBar value={num} diverging max={30} tone={num > 0 ? 'neg' : 'pos'} />
        </div>
      );
    },
  },
  {
    accessorKey: 'pe_ratio',
    header: 'P/E',
    cell: ({ getValue }) => {
      const v = getValue();
      return v ? <DataNumber value={Number(v).toFixed(1)} /> : '--';
    },
  },
  {
    accessorKey: 'price_to_sales',
    header: 'P/S',
    cell: ({ getValue }) => {
      const v = getValue();
      return v ? <DataNumber value={Number(v).toFixed(1)} /> : '--';
    },
  },
  {
    accessorKey: 'revenue_growth',
    header: '收入增速',
    cell: ({ getValue }) => {
      const v = getValue();
      return v === null || v === undefined ? '--' : (
        <DataNumber value={formatPercentage(Number(v))} />
      );
    },
  },
  {
    accessorKey: 'earnings_growth',
    header: '盈利增速',
    cell: ({ getValue }) => {
      const v = getValue();
      return v === null || v === undefined ? '--' : (
        <DataNumber value={formatPercentage(Number(v))} />
      );
    },
  },
  {
    accessorKey: 'return_on_equity',
    header: 'ROE',
    cell: ({ getValue }) => {
      const v = getValue();
      return v === null || v === undefined ? '--' : (
        <DataNumber value={formatPercentage(Number(v))} />
      );
    },
  },
  {
    accessorKey: 'profit_margin',
    header: '利润率',
    cell: ({ getValue }) => {
      const v = getValue();
      return v === null || v === undefined ? '--' : (
        <DataNumber value={formatPercentage(Number(v))} />
      );
    },
  },
  {
    accessorKey: 'value_score',
    header: '价值分',
    cell: ({ getValue }) => {
      const v = getValue();
      if (v === null || v === undefined) return '--';
      const n = Number(v);
      return (
        <div className="flex flex-col gap-1 min-w-[72px]">
          <DataNumber value={n.toFixed(3)} />
          <MicroBar value={n} max={1} tone="amber" />
        </div>
      );
    },
  },
  {
    accessorKey: 'growth_score',
    header: '成长分',
    cell: ({ getValue }) => {
      const v = getValue();
      if (v === null || v === undefined) return '--';
      const n = Number(v);
      return (
        <div className="flex flex-col gap-1 min-w-[72px]">
          <DataNumber value={n.toFixed(3)} />
          <MicroBar value={n} max={1} tone="pos" />
        </div>
      );
    },
  },
  {
    accessorKey: 'quality_score',
    header: '质量分',
    cell: ({ getValue }) => {
      const v = getValue();
      if (v === null || v === undefined) return '--';
      const n = Number(v);
      return (
        <div className="flex flex-col gap-1 min-w-[72px]">
          <DataNumber value={n.toFixed(3)} />
          <MicroBar value={n} max={1} tone="amber" />
        </div>
      );
    },
  },
];

// ---------------------------------------------------------------------------
// Page component
// ---------------------------------------------------------------------------

export default function ValuationLabPage(): React.JSX.Element {
  const { form, setForm, loading, error, result, handleSubmit } =
    useValuationLab();

  // ── Credibility state ───────────────────────────────────────────────────────
  const [pricingCred, setPricingCred] = React.useState<CredibilityResponse | undefined>(undefined);

  React.useEffect(() => {
    const sym = form.symbol.trim();
    if (!result || !sym) return;
    let cancelled = false;
    void (async () => {
      try {
        const resp = await fetchPricingCredibility(sym);
        if (!cancelled) setPricingCred(resp);
      } catch {
        // Silently ignore — panel stays in skeleton/empty state
      }
    })();
    return () => { cancelled = true; };
  }, [result, form.symbol]);

  const peerRows: PeerRow[] = React.useMemo(
    () =>
      Array.isArray(result?.peer_matrix?.rows)
        ? (result.peer_matrix!.rows as PeerRow[])
        : [],
    [result],
  );

  const modelRows: ValuationModel[] = React.useMemo(
    () => result?.ensemble_valuation?.models ?? [],
    [result],
  );

  const historyRows: ValuationHistoryRow[] = React.useMemo(
    () => result?.valuation_history ?? [],
    [result],
  );

  const handleRun = (e: React.FormEvent) => {
    e.preventDefault();
    void handleSubmit();
  };

  // Sparkline points: fair_value series from history (most recent last)
  const historyFairValuePoints: number[] = React.useMemo(
    () => historyRows.flatMap(({ fair_value }) => fair_value == null ? [] : [fair_value]),
    [historyRows],
  );

  return (
    <div className="space-y-6 p-6">
      {/* Page heading */}
      <Reveal delay={0}>
      <div>
        <h2 className="text-xl font-bold text-foreground">估值历史</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          QuantLab 多模型集成估值实验
        </p>
      </div>
      </Reveal>

      {/* Form — GlassPanel treatment */}
      <Reveal delay={60}>
      <GlassPanel className="p-5">
        <form onSubmit={handleRun} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
            {/* Symbol */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="val-symbol">股票代码</Label>
              <Input
                id="val-symbol"
                value={form.symbol}
                onChange={(e) =>
                  setForm((f) => ({ ...f, symbol: e.target.value }))
                }
                placeholder="如 AAPL"
              />
            </div>

            {/* Peer limit */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="val-peer-limit">同行数量</Label>
              <Input
                id="val-peer-limit"
                type="number"
                min={2}
                max={12}
                value={form.peer_limit}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    peer_limit: Math.max(
                      2,
                      Math.min(12, parseInt(e.target.value, 10) || 6),
                    ),
                  }))
                }
              />
            </div>

            {/* Peer symbols */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="val-peers">自定义 Peer 组</Label>
              <Input
                id="val-peers"
                value={form.peer_symbols}
                onChange={(e) =>
                  setForm((f) => ({ ...f, peer_symbols: e.target.value }))
                }
                placeholder="可选，如 MSFT, NVDA, GOOGL"
              />
            </div>
          </div>

          <div className="flex gap-2">
            <Button
              type="submit"
              disabled={loading || !form.symbol.trim()}
            >
              {loading ? '运行中…' : '运行估值'}
            </Button>
            {/* TODO (P2): wire queueQuantValuationLab for long-running async queue */}
          </div>
        </form>
      </GlassPanel>
      </Reveal>

      {/* Loading skeleton */}
      {loading && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-4">
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
          </div>
          <Skeleton className="h-40" />
        </div>
      )}

      {/* Error */}
      {!loading && error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Results */}
      {!loading && result && (
        <div className="space-y-6">
          {/* Stat row — focus hero: 综合公允价值; secondary: 市场偏离 + 现价 */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {/* 综合公允价值 — focus hero */}
            <Reveal delay={0}>
              <StatPanel
                label="综合公允价值"
                value={formatPricingCurrency(result.ensemble_valuation?.fair_value, result.symbol)}
                focus
                animate
                decimals={2}
                meta={
                  <span className="flex items-center gap-2">
                    <span className="text-[var(--cmd-ink3)]">FAIR VALUE</span>
                    {historyFairValuePoints.length >= 2 && (
                      <Sparkline points={historyFairValuePoints} tone="amber" width={56} height={16} />
                    )}
                  </span>
                }
              />
            </Reveal>

            {/* 市场偏离 — tone by sign (pos = gap>0 priced-above / neg = gap<0 priced-below) */}
            {(() => {
              const v = result.ensemble_valuation?.gap_pct;
              return (
                <Reveal delay={60}>
                  <StatPanel
                    label="市场偏离"
                    value={v == null ? '—' : formatSignedPct(v)}
                    tone={v == null || v === 0 ? 'default' : v > 0 ? 'pos' : 'neg'}
                    meta={<span className="text-[var(--cmd-ink3)]">DEVIATION</span>}
                  />
                </Reveal>
              );
            })()}

            {/* 现价 — secondary */}
            <Reveal delay={120}>
              <div className="flex flex-col gap-0.5 rounded-2xl border border-[var(--cmd-glass-border)] bg-[var(--cmd-glass)] p-4 backdrop-blur-md">
                <span className="text-[11px] uppercase tracking-wider text-[var(--cmd-ink3)]">现价</span>
                <DataNumber
                  value={formatPricingCurrency(result.analysis?.valuation?.current_price, result.symbol)}
                  className="text-2xl"
                />
              </div>
            </Reveal>
          </div>

          {/* Model weights table */}
          {modelRows.length > 0 && (
            <Reveal delay={180}>
              <div>
                <SectionFrame title="模型集成权重" latin="MODEL WEIGHTS" />
                <GlassPanel className="p-4">
                  <DataTable columns={buildModelColumns(result.symbol)} data={modelRows} />
                </GlassPanel>
              </div>
            </Reveal>
          )}

          {/* Valuation history table */}
          {historyRows.length > 0 && (
            <Reveal delay={240}>
              <div>
                <SectionFrame title="估值历史追踪" latin="HISTORY" />
                <GlassPanel className="p-4">
                  <DataTable columns={buildHistoryColumns(result.symbol)} data={historyRows} />
                  {historyRows.length >= 2 && (
                    <SnapshotComparison key={result.symbol} rows={historyRows} symbol={result.symbol} />
                  )}
                </GlassPanel>
              </div>
            </Reveal>
          )}

          {/* Peer matrix table */}
          {peerRows.length > 0 && (
            <Reveal delay={300}>
            <div>
              <SectionFrame title="同行对比矩阵" latin="PEER MATRIX" />
              <GlassPanel className="p-4">
                <div className="mb-3 flex flex-wrap gap-2 text-xs text-muted-foreground">
                  {result.peer_matrix?.sector && (
                    <span className="rounded bg-primary/10 px-1.5 py-0.5 text-primary">
                      {result.peer_matrix.sector}
                    </span>
                  )}
                  {result.peer_matrix?.industry && (
                    <span className="rounded bg-muted px-1.5 py-0.5">
                      {result.peer_matrix.industry}
                    </span>
                  )}
                  <span className="rounded bg-muted px-1.5 py-0.5">
                    {`同行 ${result.peer_matrix?.summary?.peer_count ?? 0} 家`}
                  </span>
                  <span className="rounded bg-muted px-1.5 py-0.5">
                    {`自定义 Peer ${result.peer_matrix?.summary?.custom_peer_count ?? 0} 家`}
                  </span>
                  {result.peer_matrix?.summary?.median_peer_premium_discount !==
                    null &&
                    result.peer_matrix?.summary
                      ?.median_peer_premium_discount !== undefined && (
                      <span className="rounded bg-muted px-1.5 py-0.5">
                        {`同行溢折价中位数 ${Number(
                          result.peer_matrix.summary
                            .median_peer_premium_discount,
                        ).toFixed(1)}%`}
                      </span>
                    )}
                </div>
                <DataTable columns={PEER_COLUMNS} data={peerRows} />
              </GlassPanel>
            </div>
            </Reveal>
          )}

          {/* Signal credibility — per-stock, appears once result is ready */}
          <Reveal delay={360}>
            <CredibilityPanel
              data={pricingCred}
              title="◢ 信号可信度 · SIGNAL CREDIBILITY"
            />
          </Reveal>
        </div>
      )}
    </div>
  );
}
