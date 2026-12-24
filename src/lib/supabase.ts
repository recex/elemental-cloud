import { createClient } from '@supabase/supabase-js';
import { env, isSupabaseConfigured } from './env';

// Somente a anon key (pública, protegida por RLS). Nunca use service_role aqui.
export const supabase = isSupabaseConfigured
  ? createClient(env.supabaseUrl!, env.supabaseAnonKey!, {
      auth: { persistSession: true, autoRefreshToken: true },
    })
  : null;
