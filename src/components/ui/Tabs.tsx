import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Tabs<K extends string>({ tabs, value, onChange }: {
  tabs: { key: K; label: string; icon?: LucideIcon }[]; value: K; onChange: (k: K) => void;
}) {
  return (
    <div className="-mx-1 mb-6 overflow-x-auto px-1">
      <div className="inline-flex gap-1 rounded-2xl border border-brand-100 bg-white p-1 shadow-card" role="tablist">
        {tabs.map(({ key, label, icon: Icon }) => (
          <button
            key={key} role="tab" aria-selected={value === key} onClick={() => onChange(key)}
            className={cn(
              'flex items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold transition-all',
              value === key ? 'bg-gradient-to-r from-brand-600 to-brand-500 text-white shadow-sm' : 'text-slate-600 hover:bg-brand-50',
            )}
          >
            {Icon && <Icon className="h-4 w-4" />}{label}
          </button>
        ))}
      </div>
    </div>
  );
}
