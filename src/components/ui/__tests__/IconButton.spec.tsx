/// <reference types="@testing-library/jest-dom/vitest" />
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Trash2 } from 'lucide-react';
import { IconButton } from '../IconButton';

describe('IconButton', () => {
  it('renders the icon and uses label as aria-label', () => {
    render(<IconButton icon={<Trash2 size={15} />} label="Eliminar índice" onClick={() => {}} />);
    expect(screen.getByRole('button', { name: 'Eliminar índice' })).toBeInTheDocument();
  });
});
