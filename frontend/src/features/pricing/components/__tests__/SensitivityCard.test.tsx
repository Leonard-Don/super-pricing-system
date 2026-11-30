import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { SensitivityCard } from '../SensitivityCard';

it('displays fractional sensitivity assumptions and market-denominated scenario values', () => {
  render(<SensitivityCard
    symbol="600519.SS"
    sensitivity={{ sensitivity_matrix: [
      { growth: 0.001, cases: [{ wacc: 0.09, fair_value: null }, { wacc: 0.1, fair_value: 0 }] },
    ] }}
  />);

  expect(screen.getAllByText('0.1%')).toHaveLength(2);
  expect(screen.getByText('9.0%')).toBeInTheDocument();
  expect(screen.getByText('—')).toBeInTheDocument();
  expect(screen.getByText('¥0.00')).toBeInTheDocument();
});
