create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null, url text not null default '', engine text not null default 'Supabase',
  region text not null default '', notes text not null default '',
  check_status text not null default 'unknown', last_check_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.servers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null, host text not null, provider text not null default '', region text not null default '',
  kind text not null default 'vps', notes text not null default '',
  check_status text not null default 'unknown', last_check_at timestamptz, latency_ms int,
  created_at timestamptz not null default now()
);
create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null, url text not null default '', repo text not null default '',
  server_id uuid references public.servers(id) on delete set null,
  environment text not null default 'producao', stack text not null default '', state text not null default 'ativo',
  check_status text not null default 'unknown', last_check_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.apis (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null, base_url text not null, auth_type text not null default 'nenhuma',
  description text not null default '', enabled boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.endpoints (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  api_id uuid not null references public.apis(id) on delete cascade,
  method text not null default 'GET', path text not null default '/', description text not null default '',
  created_at timestamptz not null default now()
);
create table if not exists public.request_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  api_id uuid not null references public.apis(id) on delete cascade,
  method text not null, url text not null, status int, ok boolean not null default false,
  duration_ms int not null default 0, error text,
  created_at timestamptz not null default now()
);
create table if not exists public.automations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null, description text not null default '', trigger text not null default 'manual',
  schedule text not null default '', webhook_url text not null default '', enabled boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.executions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  automation_id uuid not null references public.automations(id) on delete cascade,
  automation_name text not null, status text not null, message text not null default '', duration_ms int not null default 0,
  created_at timestamptz not null default now()
);
create table if not exists public.ai_providers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null, preset text not null default 'custom', base_url text not null,
  secret_name text not null, enabled boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.ai_models (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  provider_id uuid not null references public.ai_providers(id) on delete cascade,
  model_id text not null, label text not null, notes text not null default '',
  created_at timestamptz not null default now()
);
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null, provider_id uuid references public.ai_providers(id) on delete set null,
  model_id text not null default '', messages jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(), created_at timestamptz not null default now()
);
create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null, message text not null,
  created_at timestamptz not null default now()
);

-- RLS: cada usuário acessa somente seus registros
do $$
declare t text;
begin
  foreach t in array array['projects','servers','applications','apis','endpoints','request_logs',
    'automations','executions','ai_providers','ai_models','conversations','activities']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "owner_all" on public.%I', t);
    execute format('create policy "owner_all" on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('create index if not exists %I on public.%I (user_id, created_at desc)', t || '_user_idx', t);
  end loop;
end $$;
