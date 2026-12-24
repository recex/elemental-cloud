import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import type { CheckStatus } from '@/types';

type Tone = 'green' | 'yellow' | 'gray' | 'red';
const tones: Record<Tone, string> = {
  green: 'bg-brand-100 text-brand-800 ring-brand-200',
  yellow: 'bg-sun-100 text-sun-600 ring-sun-200',
  gray: 'bg-slate-100 text-slate-600 ring-slate-200',
  red: 'bg-red-50 text-red-700 ring-red-200',
};
const dots: Record<Tone, string> = { green: 'bg-brand-500', yellow: 'bg-sun-500', gray: 'bg-slate-400', red: 'bg-red-500' };

export function Badge({ tone = 'gray', dot, children, title }: { tone?: Tone; dot?: boolean; children: ReactNode; title?: string }) {
  return (
    <span title={title} className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset', tones[tone])}>
      {dot && <span className={cn('h-1.5 w-1.5 rounded-full', dots[tone], tone === 'green' && 'animate-pulse-dot')} />}
      {children}
    </span>
  );
}

export const NotConnected = ({ label = 'Não conectado', title }: { label?: string; title?: string }) => (
  <Badge tone="gray" dot title={title}>{label}</Badge>
);

export function CheckBadge({ status }: { status: CheckStatus }) {
  if (status === 'online') return <Badge tone="green" dot>Respondendo</Badge>;
  if (status === 'offline') return <Badge tone="red" dot>Sem resposta</Badge>;
  return <Badge tone="gray" dot>Não verificado</Badge>;
}
