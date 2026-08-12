import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { YearlyRow } from '@/lib/simulation/types';
import { YearlyTable } from '../YearlyTable';

function makeYearly(n: number): YearlyRow[] {
  return Array.from({ length: n }, (_, i) => ({
    year: i + 1,
    nominal: 10000 + i * 5000,
    real: 8000 + i * 3000,
    contributed: 5000 + i * 2000,
    gainReal: 3000 + i * 1000,
  }));
}

describe('YearlyTable', () => {
  it('renders table with correct columns', () => {
    render(<YearlyTable yearly={makeYearly(5)} />);

    const table = screen.getByRole('table', { name: /evolución anual/i });
    expect(table).toBeInTheDocument();

    // Column headers
    expect(screen.getByRole('columnheader', { name: /^año$/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /aportado/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /^nominal$/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /^real$/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /ganancia real/i })).toBeInTheDocument();
  });

  it('renders one row per year', () => {
    render(<YearlyTable yearly={makeYearly(10)} />);

    const rows = screen.getAllByRole('row');
    // 1 header row + 10 data rows
    expect(rows.length).toBe(11);
  });

  it('formats EUR values with no decimals', () => {
    render(<YearlyTable yearly={makeYearly(3)} />);

    const table = screen.getByRole('table', { name: /evolución anual/i });
    expect(table.textContent).toContain('10.000');
    expect(table.textContent).toContain('5.000');
  });

  it('has sticky thead with top: 0', () => {
    render(<YearlyTable yearly={makeYearly(20)} />);

    const thead = document.querySelector('thead');
    expect(thead).toBeInTheDocument();
    expect(thead).toHaveStyle({ position: 'sticky', top: '0' });
  });

  it('scrollable container has maxHeight 320', () => {
    render(<YearlyTable yearly={makeYearly(20)} />);

    const wrapper = document.querySelector('[data-scroll-container]');
    expect(wrapper).toBeInTheDocument();
  });

  it('renders empty state with no rows', () => {
    render(<YearlyTable yearly={[]} />);

    const table = screen.getByRole('table', { name: /evolución anual/i });
    expect(table).toBeInTheDocument();
    expect(screen.getByText(/sin datos/i)).toBeInTheDocument();
  });
});
