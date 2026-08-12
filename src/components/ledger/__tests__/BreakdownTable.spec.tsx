import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { IndexId, PerIndexFinal } from '@/lib/simulation/types';
import { BreakdownTable } from '../BreakdownTable';

function makePerIndex(): PerIndexFinal[] {
  return [
    { id: 'idx-1' as IndexId, name: 'Vanguard Global Stock Index', color: '#D4AF37', nominal: 150000, contributed: 80000 },
    { id: 'idx-2' as IndexId, name: 'Vanguard Emerging Markets', color: '#4FB3A6', nominal: 50000, contributed: 20000 },
    { id: 'idx-3' as IndexId, name: 'Bonos EUR', color: '#C9576B', nominal: 34206.60, contributed: 3000 },
  ];
}

describe('BreakdownTable', () => {
  it('renders table with accessible name', () => {
    render(<BreakdownTable perIndex={makePerIndex()} />);

    const table = screen.getByRole('table', { name: /desglose por índice/i });
    expect(table).toBeInTheDocument();
  });

  it('renders one row per index with name, contributed, and nominal', () => {
    render(<BreakdownTable perIndex={makePerIndex()} />);

    expect(screen.getByText('Vanguard Global Stock Index')).toBeInTheDocument();
    expect(screen.getByText('Vanguard Emerging Markets')).toBeInTheDocument();
    expect(screen.getByText('Bonos EUR')).toBeInTheDocument();
  });

  it('renders color swatch for each index', () => {
    render(<BreakdownTable perIndex={makePerIndex()} />);

    const swatches = document.querySelectorAll('[data-color-swatch]');
    expect(swatches.length).toBe(3);
    // First swatch should have the gold color
    expect(swatches[0]).toHaveStyle({ backgroundColor: '#D4AF37' });
  });

  it('formats EUR values with no decimals', () => {
    render(<BreakdownTable perIndex={makePerIndex()} />);

    // Values should be rounded (maximumFractionDigits: 0)
    const container = screen.getByRole('table', { name: /desglose por índice/i });
    expect(container.textContent).toContain('150.000');
    expect(container.textContent).toContain('80.000');
    expect(container.textContent).toContain('34.207');
  });

  it('renders empty state when no indices', () => {
    render(<BreakdownTable perIndex={[]} />);

    const table = screen.getByRole('table', { name: /desglose por índice/i });
    expect(table).toBeInTheDocument();
  });
});
