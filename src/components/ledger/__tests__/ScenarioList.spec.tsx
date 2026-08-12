import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { useScenarioStore } from '@/stores/scenario-store';
import { ScenarioList } from '../ScenarioList';

describe('ScenarioList', () => {
  beforeEach(() => {
    useScenarioStore.setState({
      scenarioName: 'Mi Escenario',
      years: 20,
      indices: [],
      inflation: [],
      avgRateInput: 2.8,
    });
  });

  it('renders the current scenario name', () => {
    render(<ScenarioList />);
    const input = screen.getByRole('textbox', { name: /nombre del escenario/i });
    expect(input).toHaveValue('Mi Escenario');
  });

  it('updates the scenario name', () => {
    render(<ScenarioList />);
    const input = screen.getByRole('textbox', { name: /nombre del escenario/i });
    fireEvent.change(input, { target: { value: 'Nuevo Escenario' } });
    expect(useScenarioStore.getState().scenarioName).toBe('Nuevo Escenario');
  });
});
