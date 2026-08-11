import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { useScenarioStore } from '@/stores/scenario-store';
import { createIndexId, createPhaseId } from '@/lib/simulation/types';
import { IndexCard } from '../IndexCard';

describe('IndexCard', () => {
  const indexId = createIndexId('test-idx');

  beforeEach(() => {
    useScenarioStore.setState({
      years: 20,
      indices: [
        {
          id: indexId,
          name: 'Test Index',
          color: '#D4AF37',
          initial: 5000,
          annualRate: 8,
          phases: [
            { id: createPhaseId('ph-1'), from: 1, to: 20, monthly: 200 },
          ],
        },
      ],
    });
  });

  it('renders the index name', () => {
    render(<IndexCard indexId={indexId} />);
    expect(screen.getByDisplayValue('Test Index')).toBeInTheDocument();
  });

  it('renders the initial capital input', () => {
    render(<IndexCard indexId={indexId} />);
    expect(screen.getByRole('spinbutton', { name: /capital inicial/i })).toHaveValue(5000);
  });

  it('renders the rate input', () => {
    render(<IndexCard indexId={indexId} />);
    expect(screen.getByRole('spinbutton', { name: /rentabilidad/i })).toHaveValue(8);
  });

  it('updates the index name', () => {
    render(<IndexCard indexId={indexId} />);
    const nameInput = screen.getByDisplayValue('Test Index');
    fireEvent.change(nameInput, { target: { value: 'New Name' } });
    const state = useScenarioStore.getState();
    expect(state.indices[0].name).toBe('New Name');
  });

  it('updates the initial capital', () => {
    render(<IndexCard indexId={indexId} />);
    const capitalInput = screen.getByRole('spinbutton', { name: /capital inicial/i });
    fireEvent.change(capitalInput, { target: { value: '10000' } });
    const state = useScenarioStore.getState();
    expect(state.indices[0].initial).toBe(10000);
  });

  it('updates the rate', () => {
    render(<IndexCard indexId={indexId} />);
    const rateInput = screen.getByRole('spinbutton', { name: /rentabilidad/i });
    fireEvent.change(rateInput, { target: { value: '12' } });
    const state = useScenarioStore.getState();
    expect(state.indices[0].annualRate).toBe(12);
  });

  it('renders rate preset chips', () => {
    render(<IndexCard indexId={indexId} />);
    expect(screen.getByRole('button', { name: /MSCI World/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /S&P 500/i })).toBeInTheDocument();
  });

  it('applies a rate preset when clicked', () => {
    render(<IndexCard indexId={indexId} />);
    fireEvent.click(screen.getByRole('button', { name: /MSCI World/i }));
    const state = useScenarioStore.getState();
    expect(state.indices[0].annualRate).toBe(8);
  });

  it('renders phase rows', () => {
    render(<IndexCard indexId={indexId} />);
    expect(screen.getByRole('spinbutton', { name: /desde/i })).toBeInTheDocument();
  });

  it('calls removeIndex when delete button is clicked', () => {
    render(<IndexCard indexId={indexId} />);
    const deleteBtn = screen.getByRole('button', { name: /eliminar índice/i });
    fireEvent.click(deleteBtn);
    const state = useScenarioStore.getState();
    expect(state.indices).toHaveLength(0);
  });
});
