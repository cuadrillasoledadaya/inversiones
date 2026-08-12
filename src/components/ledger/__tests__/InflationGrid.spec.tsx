import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { useScenarioStore } from '@/stores/scenario-store';
import { InflationGrid } from '../InflationGrid';

describe('InflationGrid', () => {
  beforeEach(() => {
    useScenarioStore.setState({
      years: 5,
      inflation: [
        { year: 1, rate: 2.8, real: false },
        { year: 2, rate: 2.8, real: false },
        { year: 3, rate: 2.8, real: false },
        { year: 4, rate: 2.8, real: false },
        { year: 5, rate: 2.8, real: false },
      ],
    });
  });

  it('renders the inflation grid header', () => {
    render(<InflationGrid />);
    expect(screen.getByText('Inflación estimada')).toBeInTheDocument();
  });

  it('renders one row per year', () => {
    render(<InflationGrid />);
    const rows = screen.getAllByRole('row');
    // header row + 5 data rows
    expect(rows).toHaveLength(6);
  });

  it('displays each year and its inflation rate', () => {
    render(<InflationGrid />);
    expect(screen.getByText('Año 1')).toBeInTheDocument();
    expect(screen.getAllByText('2.8%')).toHaveLength(5);
  });

  it('updates when years change', () => {
    useScenarioStore.setState({
      years: 3,
      inflation: [
        { year: 1, rate: 2.8, real: false },
        { year: 2, rate: 2.8, real: false },
        { year: 3, rate: 2.8, real: false },
      ],
    });
    render(<InflationGrid />);
    const rows = screen.getAllByRole('row');
    expect(rows).toHaveLength(4); // header + 3 data rows
  });
});
