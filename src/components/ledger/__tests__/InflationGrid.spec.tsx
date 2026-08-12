import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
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
    const inputs = screen.getAllByRole('spinbutton');
    expect(inputs).toHaveLength(5);
    inputs.forEach((input) => {
      expect(input).toHaveValue(2.8);
    });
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

  // --- Task 5.1: Inline edit per row → sets real=true ---

  it('renders numeric inputs for each inflation rate', () => {
    render(<InflationGrid />);
    const inputs = screen.getAllByRole('spinbutton');
    expect(inputs).toHaveLength(5);
  });

  it('edits a row and sets real=true on that entry', () => {
    render(<InflationGrid />);
    // Find the input for year 1 (aria-label includes the year)
    const input = screen.getByRole('spinbutton', { name: /Año 1/i });
    expect(input).toHaveValue(2.8);

    // Edit the value
    fireEvent.change(input, { target: { value: '3.5' } });

    // Assert real=true was set on that entry
    const state = useScenarioStore.getState();
    expect(state.inflation[0].real).toBe(true);
    expect(state.inflation[0].rate).toBe(3.5);
  });

  it('marks edited row with teal color (real indicator)', () => {
    // Pre-set one row as real
    useScenarioStore.setState({
      years: 3,
      inflation: [
        { year: 1, rate: 2.8, real: true },
        { year: 2, rate: 2.8, real: false },
        { year: 3, rate: 2.8, real: false },
      ],
    });
    render(<InflationGrid />);
    const input = screen.getByRole('spinbutton', { name: /Año 1/i });
    // The input for a real row should have a teal color class
    expect(input).toHaveClass('text-[var(--teal)]');
  });
});
