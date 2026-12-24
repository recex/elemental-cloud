import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { setDataMode } from '@/lib/repo';

export interface AppUser { id: string; email: string; name: string }
type Mode = 'cloud' | 'local' | null;

interface AuthValue {
  user: AppUser | null;
  mode: Mode;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, name: string) => Promise<{ needsConfirmation: boolean }>;
  signOut: () => Promise<void>;
  enterLocal: () => void;
  updateName: (name: string) => Promise<void>;
}

const Ctx = createContext<AuthValue | null>(null);
const LOCAL_FLAG = 'ec:local-mode';
const LOCAL_NAME = 'ec:local-name';

const toUser = (u: User): AppUser => ({
  id: u.id,
  email: u.email ?? '',
  name: (u.user_metadata?.display_name as string) || u.email?.split('@')[0] || 'Usuário',
});
const localUser = (): AppUser => ({ id: 'local', email: 'Modo local (sem login)', name: localStorage.getItem(LOCAL_NAME) || 'Operador local' });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [mode, setMode] = useState<Mode>(null);
  const [loading, setLoading] = useState(true);

  setDataMode(mode === 'cloud' ? 'cloud' : 'local');

  const applyLocalOrNone = useCallback(() => {
    if (localStorage.getItem(LOCAL_FLAG)) { setUser(localUser()); setMode('local'); }
    else { setUser(null); setMode(null); }
  }, []);

  useEffect(() => {
    if (!supabase) { applyLocalOrNone(); setLoading(false); return; }
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) { setUser(toUser(data.session.user)); setMode('cloud'); }
      else applyLocalOrNone();
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      if (session) { setUser(toUser(session.user)); setMode('cloud'); }
      else applyLocalOrNone();
    });
    return () => sub.subscription.unsubscribe();
  }, [applyLocalOrNone]);

  const value = useMemo<AuthValue>(() => ({
    user, mode, loading,
    async signIn(email, password) {
      if (!supabase) throw new Error('Supabase: Não conectado');
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      localStorage.removeItem(LOCAL_FLAG);
    },
    async signUp(email, password, name) {
      if (!supabase) throw new Error('Supabase: Não conectado');
      const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { display_name: name } } });
      if (error) throw error;
      localStorage.removeItem(LOCAL_FLAG);
      return { needsConfirmation: !data.session };
    },
    async signOut() {
      localStorage.removeItem(LOCAL_FLAG);
      if (supabase) await supabase.auth.signOut();
      setUser(null); setMode(null);
    },
    enterLocal() {
      localStorage.setItem(LOCAL_FLAG, '1');
      setUser(localUser()); setMode('local');
    },
    async updateName(name) {
      if (mode === 'cloud' && supabase) {
        const { data, error } = await supabase.auth.updateUser({ data: { display_name: name } });
        if (error) throw error;
        if (data.user) setUser(toUser(data.user));
      } else {
        localStorage.setItem(LOCAL_NAME, name);
        setUser(localUser());
      }
    },
  }), [user, mode, loading]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth fora do AuthProvider');
  return c;
}
