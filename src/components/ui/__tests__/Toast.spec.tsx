import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Toast, type ToastProps } from '../Toast';

describe('Toast (Task 6.5)', () => {
  it('RED: renders message and retry button', async () => {
    const onRetry = vi.fn();
    render(
      <Toast
        code="api_error"
        message="No se pudo contactar con el servicio de análisis..."
        onRetry={onRetry}
        onDismiss={vi.fn()}
      />,
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText(/No se pudo contactar/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reintentar/i })).toBeInTheDocument();
  });

  it('RED: calls onRetry when retry button is clicked', async () => {
    const onRetry = vi.fn();
    const user = userEvent.setup();
    render(
      <Toast
        code="api_error"
        message="Test error"
        onRetry={onRetry}
        onDismiss={vi.fn()}
      />,
    );

    await user.click(screen.getByRole('button', { name: /reintentar/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('RED: calls onDismiss when dismiss button is clicked', async () => {
    const onDismiss = vi.fn();
    const user = userEvent.setup();
    render(
      <Toast
        code="truncated"
        message="Test error"
        onRetry={vi.fn()}
        onDismiss={onDismiss}
      />,
    );

    await user.click(screen.getByRole('button', { name: /cerrar/i }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('RED: renders all 4 error codes with correct messages', () => {
    const codes: ToastProps['code'][] = ['truncated', 'no_json', 'bad_json', 'api_error'];
    const messages: Record<string, string> = {
      truncated: 'La búsqueda necesitó más pasos',
      no_json: 'No se ha podido interpretar',
      bad_json: 'La respuesta llegó incompleta',
      api_error: 'No se pudo contactar',
    };

    for (const code of codes) {
      const { container, unmount } = render(
        <Toast
          code={code}
          message={messages[code]}
          onRetry={vi.fn()}
          onDismiss={vi.fn()}
        />,
      );

      expect(container.querySelector('[role="alert"]')).toBeInTheDocument();
      expect(screen.getByText(new RegExp(messages[code]))).toBeInTheDocument();
      unmount();
    }
  });
});
