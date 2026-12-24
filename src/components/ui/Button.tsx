import type { ButtonHTMLAttributes, ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export type Variant = 'primary' | 'accent' | 'secondary' | 'ghost' | 'danger';
export type Size = 'sm' | 'md';

const variants: Record<Variant, string> = {
  primary: 'bg-gradient-to-r from-brand-600 to-brand-500 text-white shadow-sm hover:from-brand-700 hover:to-brand-600 hover:shadow-glow',
  accent: 'bg-sun-400 text-brand-950 shadow-sm hover:bg-sun-300',
  secondary: 'border border-brand-200 bg-white text-brand-800 hover:bg-brand-50',
  ghost: 'text-brand-800 hover:bg-brand-50',
  danger: 'border border-red-200 bg-white text-red-600 hover:bg-red-50',
};
const sizes: Record<Size, string> = { sm: 'px-3 py-1.5 text-xs', md: 'px-4 py-2 text-sm' };

export const buttonClass = (variant: Variant = 'primary', size: Size = 'md', extra?: string) =>
  cn(
    'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-200',
    'focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
    'active:scale-[.98] disabled:pointer-events-none disabled:opacity-50',
    variants[variant], sizes[size], extra,
  );

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant; size?: Size; icon?: LucideIcon; loading?: boolean; children?: ReactNode;
}

export function Button({ variant = 'primary', size = 'md', icon: Icon, loading, children, className, disabled, type = 'button', ...rest }: Props) {
  return (
    <button type={type} disabled={disabled || loading} className={buttonClass(variant, size, className)} {...rest}>
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : Icon ? <Icon className="h-4 w-4" /> : null}
      {children}
    </button>
  );
}
