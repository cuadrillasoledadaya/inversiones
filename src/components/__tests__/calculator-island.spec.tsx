import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { useScenarioStore } from '@/stores/scenario-store';
import { createIndexId, createPhaseId } from '@/lib/simulation/types';
import { CalculatorIsland } from '../calculator-island';

// Mock hydrateStores
vi.mock('@/lib/persistence/hydrate', () => ({
  hydrateStores: vi.fn(() => Promise.resolve(() => {})),
}));

describe('CalculatorIsland', () => {
  beforeEach(() => {
    useScenarioStore.setState({
      scenarioName: 'Test Scenario',
      years: 20,
      indices: [
        {
          id: createIndexId('idx-1'),
          name: 'Test Index',
          color: '#D4AF37',
          initial: 5000,
          annualRate: 8,
          phases: [
            { id: createPhaseId('ph-1'), from: 1, to: 20, monthly: 200 },
          ],
        },
      ],
      inflation: Array.from({ length: 20 }, (_, i) => ({ year: i + 1, rate: 2.8, real: false })),
      avgRateInput: 2.8,
    });
  });

  it('renders the calculator layout with sidebar and main', async () => {
    render(<CalculatorIsland />);
    await waitFor(() => {
      expect(screen.getByRole('textbox', { name: /nombre del escenario/i })).toBeInTheDocument();
    });
    expect(screen.getByRole('spinbutton', { name: /horizonte/i })).toBeInTheDocument();
  });

  it('renders the index cards in the main area', async () => {
    render(<CalculatorIsland />);
    await waitFor(() => {
      expect(screen.getByDisplayValue('Test Index')).toBeInTheDocument();
    });
  });

  it('renders the inflation grid', async () => {
    render(<CalculatorIsland />);
    await waitFor(() => {
      expect(screen.getByText('Inflación estimada')).toBeInTheDocument();
    });
  });
});
