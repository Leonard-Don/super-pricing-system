export function pricingCurrencySymbol(symbol = ''): string {
  const ticker = symbol.trim().toUpperCase();
  if (/^(?:\d{6}(?:\.(?:SS|SH|SZ|BJ))?|(?:SH|SZ|BJ)\d{6})$/.test(ticker)) return '¥';
  if (ticker === '^HSI' || ticker.endsWith('.HK')) return 'HK$';
  return '$';
}

export function formatPricingCurrency(value: unknown, symbol?: string, digits = 2): string {
  if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return '—';
  const amount = Number(value);
  return Number.isFinite(amount) ? `${pricingCurrencySymbol(symbol)}${amount.toFixed(digits)}` : '—';
}
