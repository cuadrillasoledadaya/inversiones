import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ChartTooltip } from '../ChartTooltip';

interface TooltipEntry {
  dataKey?: string;
  value?: number | string;
  color?: string;
  name?: string;
}

function makePayload(): TooltipEntry[] {
  return [
    { dataKey: 'Nominal', value: 234206.60, color: '#D4AF37', name: 'Nominal' },
    { dataKey: 'Real', value: 134814.57, color: '#4FB3A6', name: 'Real' },
    { dataKey: 'Aportado', value: 103000, color: '#8A959E', name: 'Aportado' },
  ];
}

describe('ChartTooltip', () => {
  it('renders null when not active', () => {
    const { container } = render(
      <ChartTooltip active={false} payload={makePayload()} label={10} />,
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders null when payload is empty', () => {
    const { container } = render(
      <ChartTooltip active payload={[]} label={10} />,
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders year label and formatted EUR values', () => {
    render(
      <ChartTooltip active payload={makePayload()} label={10} />,
    );

    // Year label
    expect(screen.getByText(/Año 10/)).toBeInTheDocument();

    // EUR-formatted values
    expect(screen.getByText(/Nominal:/)).toBeInTheDocument();
    expect(screen.getByText(/Real:/)).toBeInTheDocument();
    expect(screen.getByText(/Aportado:/)).toBeInTheDocument();
  });

  it('formats values with es-ES locale (dot thousands separator, no decimals)', () => {
    render(
      <ChartTooltip active payload={makePayload()} label={5} />,
    );

    const container = screen.getByText(/Año 5/).parentElement;
    expect(container?.textContent).toContain('234.207');
    expect(container?.textContent).toContain('134.815');
    expect(container?.textContent).toContain('103.000');
  });
});
