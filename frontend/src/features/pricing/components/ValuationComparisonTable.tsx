import type { ValuationHistoryRow } from '@/features/pricing/hooks/useValuationLab';
import { formatPricingCurrency } from '@/features/pricing/lib/currency';
import { getPriceSourceLabel } from '@/features/pricing/lib/pricingResearch';

interface ValuationComparisonTableProps {
  baseline: ValuationHistoryRow;
  comparison: ValuationHistoryRow;
  symbol?: string;
}

export default function ValuationComparisonTable({
  baseline, comparison, symbol,
}: ValuationComparisonTableProps) {
  const currency = (value: number) => formatPricingCurrency(value, symbol);
  const ratio = (value: number) => `${(value * 100).toFixed(2)}%`;
  const points = (value: number) => `${value.toFixed(2)} 个百分点`;
  const ratioDelta = (value: number) => points(value * 100);
  const methodLabels: Record<number, string> = { 2: '按可用模型加权' };
  const methodLabel = (version?: number) => version == null ? '历史口径' : methodLabels[version] ?? `版本 ${version}`;
  const beforeModels = Array.isArray(baseline.models) ? baseline.models : [];
  const afterModels = Array.isArray(comparison.models) ? comparison.models : [];
  const modelNames = new Set([...beforeModels, ...afterModels].map(({ model }) => model));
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
    ['估值时间', baseline.timestamp.replace('T', ' '), comparison.timestamp.replace('T', ' '), '—'],
    ['行情时间', baseline.price_as_of?.replace('T', ' ') ?? '—', comparison.price_as_of?.replace('T', ' ') ?? '—', '—'],
    ['行情来源', baseline.price_source ? getPriceSourceLabel(baseline.price_source) : '—', comparison.price_source ? getPriceSourceLabel(comparison.price_source) : '—', '—'],
    ['财报报告期', baseline.fundamentals_report_date ?? '—', comparison.fundamentals_report_date ?? '—', '—'],
    ['估值口径', methodLabel(baseline.method_version), methodLabel(comparison.method_version), '—'],
    ['DCF 输入说明', baseline.dcf_input_notes?.join(' ') || '—', comparison.dcf_input_notes?.join(' ') || '—', '—'],
    numericRow('综合公允价值', baseline.fair_value, comparison.fair_value, currency),
    numericRow('市场价格', baseline.market_price, comparison.market_price, currency),
    numericRow('市场偏离', baseline.gap_pct, comparison.gap_pct, (value) => `${value.toFixed(2)}%`, points),
    numericRow('WACC', baseline.dcf_assumptions?.wacc, comparison.dcf_assumptions?.wacc, ratio, ratioDelta),
    numericRow('初始增长率', baseline.dcf_assumptions?.initial_growth, comparison.dcf_assumptions?.initial_growth, ratio, ratioDelta),
    numericRow('永续增长率', baseline.dcf_assumptions?.terminal_growth, comparison.dcf_assumptions?.terminal_growth, ratio, ratioDelta),
    ...Array.from(modelNames, (model) => numericRow(
      model,
      beforeModels.find((item) => item.model === model)?.value,
      afterModels.find((item) => item.model === model)?.value,
      currency,
    )),
  ];

  return (
    <div className="overflow-x-auto">
      <table aria-label="估值快照对比" className="w-full text-sm">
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
  );
}
