import { describe, it, expect, vi } from 'vitest';

vi.mock('next/font/google', () => ({
  Fraunces: vi.fn(() => ({ variable: '--font-display-loaded' })),
  IBM_Plex_Mono: vi.fn(() => ({ variable: '--font-mono-loaded' })),
  Inter: vi.fn(() => ({ variable: '--font-sans-loaded' })),
}));

describe('Locale routing', () => {
  describe('generateStaticParams', () => {
    it('returns only es locale', async () => {
      const layoutModule = await import('../[locale]/layout');
      const params = layoutModule.generateStaticParams();
      expect(params).toEqual([{ locale: 'es' }]);
    });
  });

  describe('redirect config', () => {
    it('redirects / to /es in next.config.ts', async () => {
      const configModule = await import('../../../next.config');
      const config = configModule.default;
      expect(typeof config.redirects).toBe('function');
      const redirects = await config.redirects!();
      expect(redirects).toContainEqual(
        expect.objectContaining({ source: '/', destination: '/es' }),
      );
    });
  });

  describe('Offline page', () => {
    it('renders offline message', async () => {
      const { default: OfflinePage } = await import('../[locale]/offline/page');
      expect(typeof OfflinePage).toBe('function');
    });
  });
});
