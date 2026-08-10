import { type ButtonHTMLAttributes, type ReactNode } from 'react';

type Variant = 'primary' | 'ghost' | 'danger';
type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  children: ReactNode;
};

const styles: Record<Variant, string> = {
  primary: 'bg-[var(--gold)] text-[var(--bg-page)] hover:opacity-90',
  ghost: 'bg-transparent border border-dashed border-[#3A4650] text-[var(--muted)] hover:border-[var(--gold-focus)] hover:text-[var(--gold-focus)]',
  danger: 'bg-transparent text-[var(--red)] hover:opacity-80',
};

export function Button({ variant = 'primary', children, className = '', ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      className={`inline-flex items-center gap-2 rounded px-3 py-2 font-sans text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${styles[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
