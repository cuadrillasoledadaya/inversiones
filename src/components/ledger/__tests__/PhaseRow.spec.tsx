import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { useScenarioStore } from '@/stores/scenario-store';
import { createIndexId, createPhaseId } from '@/lib/simulation/types';
import { PhaseRow } from '../PhaseRow';

describe('PhaseRow', () => {
  const indexId = createIndexId('test-idx');

  beforeEach(() => {
    useScenarioStore.setState({
      years: 20,
      indices: [
        {
          id: indexId,
          name: 'Test Index',
          initial: 5000,
          annualRate: 8,
          phases: [
            { id: createPhaseId('ph-1'), from: 1, to: 20, monthly: 200 },
          ],
        },
      ],
    });
  });

  it('renders phase from/to/monthly values', () => {
    render(<PhaseRow indexId={indexId} phaseId={createPhaseId('ph-1')} />);
    expect(screen.getByRole('spinbutton', { name: /desde/i })).toHaveValue(1);
    expect(screen.getByRole('spinbutton', { name: /hasta/i })).toHaveValue(20);
    expect(screen.getByRole('spinbutton', { name: /mensual/i })).toHaveValue(200);
  });

  it('updates phase from year', () => {
    render(<PhaseRow indexId={indexId} phaseId={createPhaseId('ph-1')} />);
    const fromInput = screen.getByRole('spinbutton', { name: /desde/i });
    fireEvent.change(fromInput, { target: { value: '5' } });
    const state = useScenarioStore.getState();
    const phase = state.indices[0].phases[0];
    expect(phase.from).toBe(5);
  });

  it('updates phase to year', () => {
    render(<PhaseRow indexId={indexId} phaseId={createPhaseId('ph-1')} />);
    const toInput = screen.getByRole('spinbutton', { name: /hasta/i });
    fireEvent.change(toInput, { target: { value: '15' } });
    const state = useScenarioStore.getState();
    const phase = state.indices[0].phases[0];
    expect(phase.to).toBe(15);
  });

  it('updates phase monthly amount', () => {
    render(<PhaseRow indexId={indexId} phaseId={createPhaseId('ph-1')} />);
    const monthlyInput = screen.getByRole('spinbutton', { name: /mensual/i });
    fireEvent.change(monthlyInput, { target: { value: '500' } });
    const state = useScenarioStore.getState();
    const phase = state.indices[0].phases[0];
    expect(phase.monthly).toBe(500);
  });

  it('calls removePhase when delete button is clicked', () => {
    render(<PhaseRow indexId={indexId} phaseId={createPhaseId('ph-1')} />);
    const deleteBtn = screen.getByRole('button', { name: /eliminar fase/i });
    fireEvent.click(deleteBtn);
    const state = useScenarioStore.getState();
    expect(state.indices[0].phases).toHaveLength(0);
  });
});
