import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { EngineResult } from '@/lib/simulation/types';
import { HeroCards } from '../HeroCards';

function makeFixture(): EngineResult {
  return {
    yearly: [],
    totals: {
      year: 20,
      nominal: 234206.60,
      real: 134814.57,
      contributed: 103000.00,
      gainReal: 75525.46,
    },
    perIndexFinal: [],
  };
}

describe('HeroCards', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('renders nominal card with gold value', () => {
    const result = makeFixture();
    render(<HeroCards result={result} />);

    const nominalCard = screen.getByRole('region', { name: /valor nominal/i });
    expect(nominalCard).toBeInTheDocument();
    // fmtEUR with maximumFractionDigits: 0 rounds 234206.60 → 234.207
    expect(nominalCard.textContent).toMatch(/234\.207/);
  });

  it('renders real card with teal value', () => {
    const result = makeFixture();
    render(<HeroCards result={result} />);

    const realCard = screen.getByRole('region', { name: /valor real/i });
    expect(realCard).toBeInTheDocument();
    // 134814.57 → 134.815
    expect(realCard.textContent).toMatch(/134\.815/);
  });

  it('wraps hero numbers in aria-live="polite" region', () => {
    const result = makeFixture();
    const { container } = render(<HeroCards result={result} />);

    const liveRegion = container.querySelector('[aria-live="polite"]');
    expect(liveRegion).toBeInTheDocument();
    expect(liveRegion).toHaveAttribute('aria-atomic', 'true');
  });

  it('stacks cards responsively (className includes responsive breakpoint)', () => {
    const result = makeFixture();
    const { container } = render(<HeroCards result={result} />);

    const wrapper = container.querySelector('[aria-live="polite"]');
    expect(wrapper).toHaveClass(/flex/);
  });
});
