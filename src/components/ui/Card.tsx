import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cn('rounded-2xl border border-brand-100 bg-white shadow-card', className)}>{children}</section>;
}

export function CardHeader({ title, subtitle, icon: Icon, action }: { title: string; subtitle?: string; icon?: LucideIcon; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-brand-50 px-5 py-4">
      <div className="flex items-center gap-3">
        {Icon && <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-50 text-brand-600"><Icon className="h-5 w-5" /></span>}
        <div>
          <h2 className="text-base font-semibold text-brand-950">{title}</h2>
          {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

export function StatCard({ label, value, icon: Icon, to, hint, delay = 0 }: {
  label: string; value: ReactNode; icon: LucideIcon; to?: string; hint?: string; delay?: number;
}) {
  const body = (
    <>
      <div className="flex items-start justify-between">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-600 text-white shadow-sm">
          <Icon className="h-5 w-5" />
        </span>
        <span className="h-2 w-2 rounded-full bg-sun-400" />
      </div>
      <div className="mt-4 font-display text-3xl font-bold text-brand-950">{value}</div>
      <div className="text-sm font-medium text-slate-600">{label}</div>
      {hint && <div className="mt-1 text-xs text-slate-400">{hint}</div>}
    </>
  );
  const cls = 'block animate-fade-up rounded-2xl border border-brand-100 bg-white p-5 shadow-card transition-all duration-300';
  const style = { animationDelay: `${delay}ms` };
  return to ? (
    <Link to={to} style={style} className={cn(cls, 'hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-glow')}>{body}</Link>
  ) : (
    <div style={style} className={cls}>{body}</div>
  );
}
