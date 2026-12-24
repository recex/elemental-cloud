import type { ReactNode } from 'react';
import { Loader2, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export const Spinner = ({ className }: { className?: string }) => <Loader2 className={cn('animate-spin', className)} />;

export function PageHeader({ title, subtitle, icon: Icon, actions }: { title: string; subtitle: string; icon: LucideIcon; actions?: ReactNode }) {
  return (
    <header className="mb-6 flex animate-fade-up flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-4">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-600 to-brand-500 text-white shadow-glow">
          <Icon className="h-6 w-6" />
        </span>
        <div>
          <h1 className="text-2xl font-bold text-brand-950">{title}</h1>
          <p className="text-sm text-slate-500">{subtitle}</p>
        </div>
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function EmptyState({ icon: Icon, title, description, action }: { icon: LucideIcon; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <span className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-sun-100 text-sun-600"><Icon className="h-7 w-7" /></span>
      <h3 className="font-semibold text-brand-950">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ProgressBar({ value, max, tone = 'green' }: { value: number; max: number; tone?: 'green' | 'yellow' }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-brand-50">
      <div className={cn('h-full rounded-full transition-all duration-700', tone === 'green' ? 'bg-gradient-to-r from-brand-500 to-brand-400' : 'bg-sun-400')} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function IconButton({ label, icon: Icon, onClick, tone = 'default', loading, disabled }: {
  label: string; icon: LucideIcon; onClick: () => void; tone?: 'default' | 'danger'; loading?: boolean; disabled?: boolean;
}) {
  return (
    <button
      type="button" title={label} aria-label={label} onClick={onClick} disabled={disabled || loading}
      className={cn('rounded-lg p-2 transition disabled:opacity-50', tone === 'danger' ? 'text-red-500 hover:bg-red-50' : 'text-brand-700 hover:bg-brand-50')}
    >
      {loading ? <Spinner className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
    </button>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
      className={cn('relative h-6 w-11 shrink-0 rounded-full transition-colors', checked ? 'bg-brand-500' : 'bg-slate-300')}
    >
      <span className={cn('absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform', checked && 'translate-x-5')} />
    </button>
  );
}

export function GroupBars({ title, data }: { title: string; data: [string, number][] }) {
  const max = Math.max(1, ...data.map((d) => d[1]));
  return (
    <div className="rounded-2xl border border-brand-100 bg-white p-5 shadow-card">
      <h3 className="mb-4 text-sm font-semibold text-brand-950">{title}</h3>
      {data.length === 0 ? <p className="text-sm text-slate-400">Sem dados cadastrados.</p> : (
        <ul className="space-y-3">
          {data.map(([k, v]) => (
            <li key={k}>
              <div className="mb-1 flex justify-between text-xs text-slate-600"><span>{k}</span><span className="font-semibold">{v}</span></div>
              <ProgressBar value={v} max={max} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
