import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Cloud, Cpu, Database, Workflow } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { Button } from '@/components/ui/Button';
import { NotConnected } from '@/components/ui/Badge';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { isSupabaseConfigured } from '@/lib/env';
import { errMsg } from '@/lib/utils';

export default function Login() {
  const { user, signIn, signUp, enterLocal } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [tab, setTab] = useState<'in' | 'up'>('in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (tab === 'in') { await signIn(email, password); navigate('/'); }
      else {
        const r = await signUp(email, password, name);
        if (r.needsConfirmation) toast('Conta criada. Confirme o e-mail para entrar.', 'success');
        else navigate('/');
      }
    } catch (err) { toast(errMsg(err), 'error'); }
    finally { setBusy(false); }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-gradient-to-br from-brand-950 via-brand-900 to-brand-800 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-24 -top-24 h-80 w-80 animate-float rounded-full bg-sun-400/20 blur-3xl" />
        <div className="absolute -bottom-24 left-10 h-72 w-72 animate-float rounded-full bg-brand-400/20 blur-3xl" />
        <Logo light size={46} />
        <div className="relative">
          <h1 className="font-display text-5xl font-bold leading-tight">Sua infraestrutura.<br /><span className="text-sun-400">Seu poder.</span><br />Seu universo.</h1>
          <p className="mt-6 max-w-md text-white/70">Central de gerenciamento de infraestrutura tecnológica e inteligência artificial.</p>
          <ul className="mt-8 grid max-w-md grid-cols-2 gap-3 text-sm">
            {[[Cpu, 'AI Center'], [Cloud, 'Cloud'], [Database, 'Database'], [Workflow, 'Automação']].map(([Icon, t]) => {
              const I = Icon as typeof Cpu;
              return <li key={t as string} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-3"><I className="h-4 w-4 text-sun-400" />{t as string}</li>;
            })}
          </ul>
        </div>
        <p className="relative text-xs text-white/40">Elemental Cloud</p>
      </div>

      <div className="grid place-items-center bg-grid p-6">
        <div className="w-full max-w-md animate-fade-up rounded-3xl border border-brand-100 bg-white p-8 shadow-card">
          <div className="mb-6 lg:hidden"><Logo /></div>
          <h2 className="text-2xl font-bold text-brand-950">{tab === 'in' ? 'Entrar' : 'Criar conta'}</h2>
          <p className="mb-6 text-sm text-slate-500">Acesse o painel Elemental Cloud.</p>

          {!isSupabaseConfigured && (
            <div className="mb-5 rounded-xl border border-sun-200 bg-sun-50 p-3 text-sm text-slate-700">
              <div className="mb-1 flex items-center gap-2 font-semibold">Supabase <NotConnected /></div>
              Defina <code className="rounded bg-white px-1">VITE_SUPABASE_URL</code> e <code className="rounded bg-white px-1">VITE_SUPABASE_ANON_KEY</code> para habilitar login. Você pode usar o modo local abaixo.
            </div>
          )}

          {isSupabaseConfigured && (
            <form onSubmit={submit} className="space-y-4">
              {tab === 'up' && (
                <label className="block"><span className="mb-1 block text-xs font-semibold text-brand-900">Nome</span>
                  <input className="input" value={name} onChange={(e) => setName(e.target.value)} required /></label>
              )}
              <label className="block"><span className="mb-1 block text-xs font-semibold text-brand-900">E-mail</span>
                <input className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
              <label className="block"><span className="mb-1 block text-xs font-semibold text-brand-900">Senha</span>
                <input className="input" type="password" minLength={6} autoComplete={tab === 'in' ? 'current-password' : 'new-password'} value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
              <Button type="submit" loading={busy} className="w-full">{tab === 'in' ? 'Entrar' : 'Criar conta'}</Button>
              <button type="button" className="w-full text-center text-sm font-medium text-brand-700 hover:underline" onClick={() => setTab(tab === 'in' ? 'up' : 'in')}>
                {tab === 'in' ? 'Não tem conta? Criar agora' : 'Já tem conta? Entrar'}
              </button>
            </form>
          )}

          <div className="my-6 flex items-center gap-3 text-xs text-slate-400"><span className="h-px flex-1 bg-brand-100" />ou<span className="h-px flex-1 bg-brand-100" /></div>
          <Button variant="secondary" className="w-full" onClick={() => { enterLocal(); navigate('/'); }}>Continuar em modo local</Button>
          <p className="mt-2 text-center text-xs text-slate-400">No modo local os dados ficam apenas neste navegador e o chat de IA fica indisponível.</p>
        </div>
      </div>
    </div>
  );
}
