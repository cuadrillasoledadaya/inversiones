import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FundLookupPanel } from '../FundLookupPanel';
import * as lookupClient from '@/lib/funds/lookup-client';

vi.mock('@/lib/funds/lookup-client', () => ({
  lookupFundClient: vi.fn(),
}));

const mockLookupFundClient = vi.mocked(lookupClient.lookupFundClient);

describe('FundLookupPanel (Tasks 6.5, 6.6, 6.7)', () => {
  const onApply = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('RED: renders search input and button', () => {
    render(<FundLookupPanel onApply={onApply} apiKeyConfigured={true} />);
    expect(screen.getByRole('textbox', { name: /nombre del fondo/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /buscar/i })).toBeInTheDocument();
  });

  it('RED: disables button when apiKeyConfigured is false', () => {
    render(<FundLookupPanel onApply={onApply} apiKeyConfigured={false} />);
    const button = screen.getByRole('button', { name: /buscar/i });
    expect(button).toBeDisabled();
    expect(screen.getByText(/clave no configurada/i)).toBeInTheDocument();
  });

  it('RED: disables button when input is empty', () => {
    render(<FundLookupPanel onApply={onApply} apiKeyConfigured={true} />);
    const button = screen.getByRole('button', { name: /buscar/i });
    expect(button).toBeDisabled();
  });

  it('RED: enables button when input has text and key is configured', async () => {
    const user = userEvent.setup();
    render(<FundLookupPanel onApply={onApply} apiKeyConfigured={true} />);
    const input = screen.getByRole('textbox', { name: /nombre del fondo/i });
    await user.type(input, 'Vanguard Global');
    const button = screen.getByRole('button', { name: /buscar/i });
    expect(button).not.toBeDisabled();
  });

  it('RED: debounces rapid clicks (1s window)', async () => {
    mockLookupFundClient.mockResolvedValue({
      ok: true,
      data: {
        encontrado: true,
        nombre_oficial: 'Test Fund',
        anio_inicio_datos: null,
        rentabilidad_media_anual: 8,
        fuente: 'Test',
        nota: '',
      },
    });

    const user = userEvent.setup();
    render(<FundLookupPanel onApply={onApply} apiKeyConfigured={true} />);
    const input = screen.getByRole('textbox', { name: /nombre del fondo/i });
    await user.type(input, 'Vanguard');
    const button = screen.getByRole('button', { name: /buscar/i });

    // Click rapidly 3 times
    await user.click(button);
    await user.click(button);
    await user.click(button);

    // Wait for the debounce window to pass + async processing
    await new Promise((resolve) => setTimeout(resolve, 1200));

    // Only one call should have been made (debounced)
    expect(mockLookupFundClient).toHaveBeenCalledTimes(1);
  });

  it('RED: shows toast error on api_error', async () => {
    mockLookupFundClient.mockResolvedValue({
      ok: false,
      code: 'api_error',
      message: 'No se pudo contactar con el servicio de análisis...',
    });

    const user = userEvent.setup();
    render(<FundLookupPanel onApply={onApply} apiKeyConfigured={true} />);
    const input = screen.getByRole('textbox', { name: /nombre del fondo/i });
    await user.type(input, 'Vanguard');
    const button = screen.getByRole('button', { name: /buscar/i });
    await user.click(button);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
    });
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent(/No se pudo contactar/);
  });

  it('RED: calls onApply with fund result on success', async () => {
    const fundResult = {
      ok: true as const,
      data: {
        encontrado: true,
        nombre_oficial: 'Vanguard Global Stock Index Fund',
        anio_inicio_datos: '2010-01-01',
        rentabilidad_media_anual: 8.5,
        fuente: 'Morningstar',
        nota: '',
      },
    };
    mockLookupFundClient.mockResolvedValue(fundResult);

    const user = userEvent.setup();
    render(<FundLookupPanel onApply={onApply} apiKeyConfigured={true} />);
    const input = screen.getByRole('textbox', { name: /nombre del fondo/i });
    await user.type(input, 'Vanguard');
    const button = screen.getByRole('button', { name: /buscar/i });
    await user.click(button);

    await waitFor(() => {
      expect(onApply).toHaveBeenCalledWith(fundResult.data);
    });
  });

  it('RED: shows retry button in toast that re-triggers lookup', async () => {
    mockLookupFundClient
      .mockResolvedValueOnce({
        ok: false,
        code: 'api_error',
        message: 'No se pudo contactar con el servicio de análisis...',
      })
      .mockResolvedValueOnce({
        ok: true,
        data: {
          encontrado: true,
          nombre_oficial: 'Vanguard',
          anio_inicio_datos: null,
          rentabilidad_media_anual: 8,
          fuente: 'Test',
          nota: '',
        },
      });

    const user = userEvent.setup();
    render(<FundLookupPanel onApply={onApply} apiKeyConfigured={true} />);
    const input = screen.getByRole('textbox', { name: /nombre del fondo/i });
    await user.type(input, 'Vanguard');
    const button = screen.getByRole('button', { name: /buscar/i });
    await user.click(button);

    // Wait for error toast
    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
    });

    // Wait for debounce window to pass before retry
    await new Promise((resolve) => setTimeout(resolve, 1200));

    // Click retry
    const retryButton = screen.getByRole('button', { name: /reintentar/i });
    await user.click(retryButton);

    await waitFor(() => {
      expect(mockLookupFundClient).toHaveBeenCalledTimes(2);
    });
  });
});
