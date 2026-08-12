import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { LiveRegion } from '../LiveRegion';

describe('LiveRegion (Task 6.5)', () => {
  it('RED: renders children inside an aria-live polite region', () => {
    render(<LiveRegion>Test message</LiveRegion>);
    const region = screen.getByRole('status');
    expect(region).toBeInTheDocument();
    expect(region).toHaveAttribute('aria-live', 'polite');
    expect(region).toHaveAttribute('aria-atomic', 'true');
    expect(region).toHaveTextContent('Test message');
  });

  it('RED: supports assertive mode', () => {
    render(<LiveRegion mode="assertive">Urgent message</LiveRegion>);
    const region = screen.getByRole('status');
    expect(region).toHaveAttribute('aria-live', 'assertive');
  });

  it('RED: renders nothing when empty', () => {
    const { container } = render(<LiveRegion />);
    const region = container.querySelector('[aria-live]');
    expect(region).toBeInTheDocument();
    expect(region).toBeEmptyDOMElement();
  });
});
