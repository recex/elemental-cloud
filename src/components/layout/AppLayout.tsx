import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Sparkles, Cloud, Database, Plug, Workflow, Settings, Menu, LogOut, X } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { Badge } from '@/components/ui/Badge';
import { useAuth } from '@/contexts/AuthContext';
import { isSupabaseConfigured } from '@/lib/env';
import { cn } from '@/lib/utils';

const NAV = [
  { to: '/', label: 'Painel', icon: LayoutDashboard, end: true },
  { to: '/ai', label: 'AI Center', icon: Sparkles },
  { to: '/cloud', label: 'Cloud Infrastructure', icon: Cloud },
  { to: '/database', label: 'Database Center', icon: Database },
  { to: '/api', label: 'API Center', icon: Plug },
  { to: '/automation', label: 'Automation Center', icon: Workflow },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function AppLayout() {
  const [open, setOpen] = useState(false);
  const { user, mode, signOut } = useAuth();
  const navigate = useNavigate();

  async function logout() { await signOut(); navigate('/login', { replace: true }); }

  return (
    <div className="min-h-screen bg-grid">
      {open && <div className="fixed inset-0 z-30 bg-brand-950/50 backdrop-blur-sm lg:hidden" onClick={() => setOpen(false)} />}

      <aside className={cn(
        'fixed inset-y-0 left-0 z-40 flex w-72 flex-col bg-gradient-to-b from-brand-950 via-brand-900 to-brand-950 text-white transition-transform duration-300 lg:translate-x-0',
        open ? 'translate-x-0' : '-translate-x-full',
      )}>
        <div className="flex items-center justify-between px-6 py-6">
          <Logo light />
          <button className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 lg:hidden" onClick={() => setOpen(false)} aria-label="Fechar menu"><X className="h-5 w-5" /></button>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} onClick={() => setOpen(false)}
              className={({ isActive }) => cn(
                'group relative flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all',
                isActive ? 'bg-white/10 text-white' : 'text-white/65 hover:bg-white/5 hover:text-white',
              )}>
              {({ isActive }) => (
                <>
                  {isActive && <span className="absolute left-0 top-2 h-[calc(100%-1rem)] w-1 rounded-r bg-sun-400" />}
                  <Icon className={cn('h-5 w-5 transition-colors', isActive ? 'text-sun-400' : 'group-hover:text-brand-300')} />
                  {label}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="m-4 rounded-2xl border border-white/10 bg-white/5 p-4">
          <p className="text-xs italic leading-relaxed text-white/70">“Sua infraestrutura. Seu poder. Seu universo.”</p>
        </div>
      </aside>

      <div className="lg:pl-72">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-brand-100 bg-white/80 px-4 py-3 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button className="rounded-xl border border-brand-200 p-2 text-brand-800 lg:hidden" onClick={() => setOpen(true)} aria-label="Abrir menu"><Menu className="h-5 w-5" /></button>
            <div className="lg:hidden"><Logo size={30} text={false} /></div>
          </div>
          <div className="flex items-center gap-3">
            {mode === 'cloud' ? <Badge tone="green" dot>Supabase conectado</Badge>
              : isSupabaseConfigured ? <Badge tone="yellow" dot>Modo local</Badge>
              : <Badge tone="gray" dot>Supabase: Não conectado</Badge>}
            <div className="hidden text-right sm:block">
              <div className="text-sm font-semibold text-brand-950">{user?.name}</div>
              <div className="max-w-[200px] truncate text-xs text-slate-500">{user?.email}</div>
            </div>
            <span className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-sun-400 font-bold text-white">{user?.name.charAt(0).toUpperCase()}</span>
            <button onClick={logout} title="Sair" aria-label="Sair" className="rounded-xl p-2 text-slate-500 transition hover:bg-brand-50 hover:text-brand-700"><LogOut className="h-5 w-5" /></button>
          </div>
        </header>
        <main className="mx-auto max-w-[1400px] p-4 sm:p-6 lg:p-8"><Outlet /></main>
      </div>
    </div>
  );
}
