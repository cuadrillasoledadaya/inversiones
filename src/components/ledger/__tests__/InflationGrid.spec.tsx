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
    // Only count the year-specific inputs (not the avgRateInput)
    const yearInputs = [];
    for (let y = 1; y <= 5; y++) {
      yearInputs.push(screen.getByRole('spinbutton', { name: `Año ${y}` }));
    }
    expect(yearInputs).toHaveLength(5);
    yearInputs.forEach((input) => {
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
    // 5 year inputs + 1 avgRateInput = 6 spinbuttons total
    const inputs = screen.getAllByRole('spinbutton');
    expect(inputs).toHaveLength(6);
    // Verify the year-specific inputs exist
    for (let y = 1; y <= 5; y++) {
      expect(screen.getByRole('spinbutton', { name: `Año ${y}` })).toBeInTheDocument();
    }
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

  // --- Task 5.2: "Aplicar a años sin dato real" button ---

  it('renders the average rate input and apply button', () => {
    render(<InflationGrid />);
    expect(
      screen.getByRole('spinbutton', { name: /Tasa promedio/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Aplicar a años sin dato real/i }),
    ).toBeInTheDocument();
  });

  it('apply button fills non-real rows with avgRateInput, leaves real rows untouched', () => {
    useScenarioStore.setState({
      years: 4,
      avgRateInput: 3.2,
      inflation: [
        { year: 1, rate: 2.8, real: true },
        { year: 2, rate: 1.5, real: false },
        { year: 3, rate: 0.5, real: false },
        { year: 4, rate: 4.0, real: true },
      ],
    });
    render(<InflationGrid />);

    const btn = screen.getByRole('button', { name: /Aplicar a años sin dato real/i });
    btn.click();

    const state = useScenarioStore.getState();
    // Real rows untouched
    expect(state.inflation[0].rate).toBe(2.8);
    expect(state.inflation[0].real).toBe(true);
    expect(state.inflation[3].rate).toBe(4.0);
    expect(state.inflation[3].real).toBe(true);
    // Non-real rows filled with avgRateInput
    expect(state.inflation[1].rate).toBe(3.2);
    expect(state.inflation[2].rate).toBe(3.2);
  });

  // --- Task 5.3: Regression test for years-change path ---

  it('extending years via Horizon fills new rows with avgRateInput, NOT 0', () => {
    // Start with 20 years at avgRateInput=2.8
    useScenarioStore.setState({
      years: 20,
      avgRateInput: 2.8,
      inflation: Array.from({ length: 20 }, (_, i) => ({
        year: i + 1,
        rate: 2.8,
        real: false,
      })),
    });
    const { rerender } = render(<InflationGrid />);

    // Change years to 25 via the store (simulates Horizon component calling setYears)
    useScenarioStore.getState().setYears(25);
    rerender(<InflationGrid />);

    const state = useScenarioStore.getState();
    expect(state.years).toBe(25);
    expect(state.inflation).toHaveLength(25);

    // New rows (21-25) must use avgRateInput, NOT 0
    for (let i = 20; i < 25; i++) {
      expect(state.inflation[i].rate).toBe(2.8);
      expect(state.inflation[i].real).toBe(false);
    }

    // UI should show 25 year inputs
    const yearInputs = [];
    for (let y = 21; y <= 25; y++) {
      yearInputs.push(screen.getByRole('spinbutton', { name: `Año ${y}` }));
    }
    expect(yearInputs).toHaveLength(5);
    yearInputs.forEach((input) => {
      expect(input).toHaveValue(2.8);
    });
  });
});
