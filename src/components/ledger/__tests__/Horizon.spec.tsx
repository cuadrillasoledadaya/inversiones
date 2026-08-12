import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { useScenarioStore } from '@/stores/scenario-store';
import { Horizon } from '../Horizon';

describe('Horizon', () => {
  beforeEach(() => {
    useScenarioStore.setState({ years: 20 });
  });

  it('renders the current years value from the store', () => {
    render(<Horizon />);
    expect(screen.getByRole('spinbutton', { name: /horizonte/i })).toHaveValue(20);
  });

  it('calls setYears when the input changes', () => {
    render(<Horizon />);
    const input = screen.getByRole('spinbutton', { name: /horizonte/i });
    fireEvent.change(input, { target: { value: '30' } });
    expect(useScenarioStore.getState().years).toBe(30);
  });

  it('clamps values above 60 to 60', () => {
    render(<Horizon />);
    const input = screen.getByRole('spinbutton', { name: /horizonte/i });
    fireEvent.change(input, { target: { value: '99' } });
    expect(useScenarioStore.getState().years).toBe(60);
  });

  it('clamps values below 1 to 1', () => {
    render(<Horizon />);
    const input = screen.getByRole('spinbutton', { name: /horizonte/i });
    fireEvent.change(input, { target: { value: '0' } });
    expect(useScenarioStore.getState().years).toBe(1);
  });
});
