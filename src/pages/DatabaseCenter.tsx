import { useCallback, useEffect, useState } from 'react';
import { Database, ExternalLink, Pencil, Plus, RefreshCw, Table2, Trash2, Zap } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useCollection } from '@/hooks/useCollection';
import type { CheckStatus, Project } from '@/types';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Badge, CheckBadge, NotConnected } from '@/components/ui/Badge';
import { DataTable } from '@/components/ui/DataTable';
import { FormModal, type FieldDef } from '@/components/ui/FormModal';
import { EmptyState, IconButton, PageHeader } from '@/components/ui/Misc';
import { env, isSupabaseConfigured } from '@/lib/env';
import { supabase } from '@/lib/supabase';
import { TABLES, TABLE_LABELS, getRepo } from '@/lib/repo';
import { probe } from '@/lib/checks';
import { confirmDelete } from '@/lib/prefs';
import { errMsg, timeAgo } from '@/lib/utils';

const fields: FieldDef[] = [
  { name: 'name', label: 'Nome do projeto', required: true },
  { name: 'url', label: 'URL do projeto', placeholder: 'https://<ref>.supabase.co' },
  { name: 'engine', label: 'Banco', type: 'select', options: ['Supabase', 'PostgreSQL', 'MySQL', 'SQLite', 'Outro'].map((v) => ({ value: v, label: v })) },
  { name: 'region', label: 'Região' },
  { name: 'notes', label: 'Notas', type: 'textarea' },
];

function dashboardLink(p: Project): string | null {
  try {
    const host = new URL(/^https?:/.test(p.url) ? p.url : `https://${p.url}`).hostname;
    if (p.engine === 'Supabase' && host.endsWith('.supabase.co')) return `https://supabase.com/dashboard/project/${host.split('.')[0]}`;
  } catch { /* url inválida */ }
  return null;
}

export default function DatabaseCenter() {
  const { mode } = useAuth();
  const projects = useCollection<Project>('projects', { entity: 'Projeto', label: (r) => r.name });
  const [form, setForm] = useState<{ row?: Project } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [test, setTest] = useState<{ state: 'idle' | 'running' | 'ok' | 'fail'; latency?: number; message?: string }>({ state: 'idle' });
  const [counts, setCounts] = useState<Record<string, number>>({});

  const loadCounts = useCallback(async () => {
    const entries = await Promise.all(TABLES.map(async (t) => [t, await getRepo(t).count().catch(() => 0)] as const));
    setCounts(Object.fromEntries(entries));
  }, []);
  useEffect(() => { void loadCounts(); }, [loadCounts, mode]);

  async function testConnection() {
    if (!supabase) return;
    setTest({ state: 'running' });
    const t0 = performance.now();
    try {
      const { error } = await supabase.from('projects').select('id', { count: 'exact', head: true });
      if (error) throw error;
      setTest({ state: 'ok', latency: Math.round(performance.now() - t0) });
    } catch (e) {
      setTest({ state: 'fail', message: errMsg(e) + ' — verifique se o schema.sql foi executado.' });
    }
  }

  async function checkProject(p: Project) {
    setBusy(p.id);
    const r = await probe(p.url);
    await projects.update(p.id, { check_status: (r.ok ? 'online' : 'offline') as CheckStatus, last_check_at: new Date().toISOString() });
    setBusy(null);
  }

  async function save(v: Record<string, any>) {
    const data = { name: v.name.trim(), url: v.url.trim(), engine: v.engine, region: v.region.trim(), notes: v.notes };
    const res = form?.row ? await projects.update(form.row.id, data) : await projects.create({ ...data, check_status: 'unknown', last_check_at: null });
    return res !== null;
  }

  const host = env.supabaseUrl ? new URL(env.supabaseUrl).host : null;

  return (
    <div className="space-y-6">
      <PageHeader title="Database Center" subtitle="Integração com Supabase, projetos e status das conexões" icon={Database}
        actions={<Button icon={Plus} onClick={() => setForm({})}>Novo projeto</Button>} />

      <Card>
        <CardHeader title="Conexão da plataforma (Supabase)" subtitle="Autenticação e armazenamento deste painel" icon={Zap}
          action={mode === 'cloud' ? <Badge tone="green" dot>Conectado</Badge> : isSupabaseConfigured ? <Badge tone="yellow" dot>Configurado · sem login</Badge> : <NotConnected />} />
        <div className="grid gap-4 p-5 md:grid-cols-2">
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-slate-500">Host</dt><dd className="font-medium">{host ?? <NotConnected />}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-slate-500">Variáveis de ambiente</dt><dd>{isSupabaseConfigured ? <Badge tone="green">Definidas</Badge> : <NotConnected label="Ausentes" />}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-slate-500">Sessão</dt><dd>{mode === 'cloud' ? 'Autenticada' : mode === 'local' ? 'Modo local' : '—'}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-slate-500">Teste de consulta</dt>
              <dd>{test.state === 'idle' ? '—' : test.state === 'running' ? 'Testando…' : test.state === 'ok' ? <Badge tone="green" dot>OK · {test.latency} ms</Badge> : <Badge tone="red" dot>Falhou</Badge>}</dd></div>
            {test.state === 'fail' && <p className="rounded-lg bg-red-50 p-2 text-xs text-red-700">{test.message}</p>}
          </dl>
          <div className="flex flex-col justify-center gap-3">
            <Button icon={RefreshCw} loading={test.state === 'running'} disabled={mode !== 'cloud'} onClick={testConnection}>Testar conexão</Button>
            {mode !== 'cloud' && <p className="text-xs text-slate-500">{isSupabaseConfigured ? 'Entre com sua conta para testar a conexão.' : 'Configure as variáveis VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY e rode o supabase/schema.sql.'}</p>}
            <a className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline" href="https://supabase.com/dashboard" target="_blank" rel="noreferrer noopener"><ExternalLink className="h-4 w-4" />Abrir painel do Supabase</a>
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader title="Projetos de banco de dados" subtitle="O teste verifica se a URL responde (não valida credenciais)" icon={Database} />
        {projects.items.length === 0 ? (
          <EmptyState icon={Database} title="Nenhum projeto cadastrado" description="Cadastre seus projetos Supabase ou outros bancos para acompanhar o status."
            action={<Button icon={Plus} onClick={() => setForm({})}>Novo projeto</Button>} />
        ) : (
          <DataTable rows={projects.items}
            columns={[
              { header: 'Projeto', cell: (p) => <div><div className="font-semibold text-brand-950">{p.name}</div><div className="text-xs text-slate-500">{p.url || '—'}</div></div> },
              { header: 'Banco', cell: (p) => <Badge tone="yellow">{p.engine}</Badge> },
              { header: 'Região', cell: (p) => p.region || '—' },
              { header: 'Conexão', cell: (p) => (p.url ? <CheckBadge status={p.check_status} /> : <NotConnected label="Sem URL" />) },
              { header: 'Última verif.', cell: (p) => <span className="text-xs text-slate-500">{timeAgo(p.last_check_at)}</span> },
            ]}
            actions={(p) => <>
              {p.url && <IconButton label="Verificar conexão" icon={RefreshCw} loading={busy === p.id} onClick={() => checkProject(p)} />}
              {dashboardLink(p) && <a href={dashboardLink(p)!} target="_blank" rel="noreferrer noopener" title="Abrir no Supabase" className="rounded-lg p-2 text-brand-700 hover:bg-brand-50"><ExternalLink className="h-4 w-4" /></a>}
              <IconButton label="Editar" icon={Pencil} onClick={() => setForm({ row: p })} />
              <IconButton label="Remover" icon={Trash2} tone="danger" onClick={() => confirmDelete(`Remover o projeto “${p.name}”?`) && projects.remove(p.id)} />
            </>} />
        )}
      </Card>

      <Card>
        <CardHeader title="Tabelas da plataforma" subtitle={mode === 'cloud' ? 'Contagem real no Supabase' : 'Contagem no armazenamento local'} icon={Table2} />
        <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3">
          {TABLES.map((t) => (
            <div key={t} className="flex items-center justify-between rounded-xl border border-brand-100 px-4 py-3 text-sm">
              <div><div className="font-medium text-brand-950">{TABLE_LABELS[t]}</div><div className="font-mono text-xs text-slate-400">public.{t}</div></div>
              <span className="font-display text-xl font-bold text-brand-700">{counts[t] ?? 0}</span>
            </div>
          ))}
        </div>
      </Card>

      {form && <FormModal title={form.row ? 'Editar projeto' : 'Novo projeto'} fields={fields} initial={form.row ?? { engine: 'Supabase' }} onSubmit={save} onClose={() => setForm(null)} />}
    </div>
  );
}
