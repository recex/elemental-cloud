import { useState } from 'react';
import { AppWindow, Cloud, Cpu, ExternalLink, Pencil, Plus, RefreshCw, Server as ServerIcon, Trash2 } from 'lucide-react';
import { useCollection } from '@/hooks/useCollection';
import type { App, CheckStatus, Server } from '@/types';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader, StatCard } from '@/components/ui/Card';
import { CheckBadge, Badge, NotConnected } from '@/components/ui/Badge';
import { DataTable } from '@/components/ui/DataTable';
import { FormModal, type FieldDef } from '@/components/ui/FormModal';
import { EmptyState, GroupBars, IconButton, PageHeader, ProgressBar } from '@/components/ui/Misc';
import { Tabs } from '@/components/ui/Tabs';
import { probe } from '@/lib/checks';
import { logActivity } from '@/lib/activity';
import { confirmDelete } from '@/lib/prefs';
import { countBy, timeAgo } from '@/lib/utils';

type Tab = 'servers' | 'apps' | 'resources';
type FormState = { kind: 'server' | 'app'; row?: Server | App } | null;

const serverFields: FieldDef[] = [
  { name: 'name', label: 'Nome', required: true, placeholder: 'Identificação do servidor' },
  { name: 'host', label: 'Host ou URL', required: true, placeholder: 'https://meu-host.exemplo.com', hint: 'Usado na verificação de disponibilidade.' },
  { name: 'provider', label: 'Provedor', placeholder: 'Onde o servidor está hospedado' },
  { name: 'region', label: 'Região' },
  { name: 'kind', label: 'Tipo', type: 'select', options: [
    { value: 'vps', label: 'VPS' }, { value: 'dedicado', label: 'Dedicado' }, { value: 'container', label: 'Container' },
    { value: 'serverless', label: 'Serverless' }, { value: 'outro', label: 'Outro' } ] },
  { name: 'notes', label: 'Notas', type: 'textarea' },
];

export default function CloudInfra() {
  const servers = useCollection<Server>('servers', { entity: 'Servidor', label: (r) => r.name });
  const apps = useCollection<App>('applications', { entity: 'Aplicação', label: (r) => r.name });
  const [tab, setTab] = useState<Tab>('servers');
  const [form, setForm] = useState<FormState>(null);
  const [busy, setBusy] = useState<Set<string>>(new Set());

  async function runCheck(kind: 'server' | 'app', row: Server | App) {
    setBusy((p) => new Set(p).add(row.id));
    const r = await probe(kind === 'server' ? (row as Server).host : (row as App).url);
    const common = { check_status: (r.ok ? 'online' : 'offline') as CheckStatus, last_check_at: new Date().toISOString() };
    if (kind === 'server') await servers.update(row.id, { ...common, latency_ms: r.ok ? r.latency : null });
    else await apps.update(row.id, common);
    void logActivity('check', `Verificação de ${row.name}: ${r.ok ? 'respondeu' : 'sem resposta'}`);
    setBusy((p) => { const n = new Set(p); n.delete(row.id); return n; });
  }

  async function checkAll() {
    await Promise.all([
      ...servers.items.filter((s) => s.host).map((s) => runCheck('server', s)),
      ...apps.items.filter((a) => a.url).map((a) => runCheck('app', a)),
    ]);
  }

  async function saveServer(v: Record<string, any>) {
    const data = { name: v.name.trim(), host: v.host.trim(), provider: v.provider.trim(), region: v.region.trim(), kind: v.kind, notes: v.notes };
    const editing = form?.row as Server | undefined;
    const res = editing ? await servers.update(editing.id, data) : await servers.create({ ...data, check_status: 'unknown', last_check_at: null, latency_ms: null });
    return res !== null;
  }
  async function saveApp(v: Record<string, any>) {
    const data = { name: v.name.trim(), url: v.url.trim(), repo: v.repo.trim(), server_id: v.server_id || null, environment: v.environment, stack: v.stack.trim(), state: v.state };
    const editing = form?.row as App | undefined;
    const res = editing ? await apps.update(editing.id, data) : await apps.create({ ...data, check_status: 'unknown', last_check_at: null });
    return res !== null;
  }

  const appFields: FieldDef[] = [
    { name: 'name', label: 'Nome', required: true },
    { name: 'url', label: 'URL da aplicação', placeholder: 'https://app.exemplo.com' },
    { name: 'repo', label: 'Repositório', placeholder: 'https://github.com/usuario/repo' },
    { name: 'server_id', label: 'Servidor', type: 'select', options: [{ value: '', label: '— Nenhum —' }, ...servers.items.map((s) => ({ value: s.id, label: s.name }))] },
    { name: 'environment', label: 'Ambiente', type: 'select', options: [{ value: 'producao', label: 'Produção' }, { value: 'homologacao', label: 'Homologação' }, { value: 'desenvolvimento', label: 'Desenvolvimento' }] },
    { name: 'stack', label: 'Stack', placeholder: 'ex.: React, Node…' },
    { name: 'state', label: 'Estado', type: 'select', options: [{ value: 'ativo', label: 'Ativo' }, { value: 'pausado', label: 'Pausado' }, { value: 'arquivado', label: 'Arquivado' }] },
  ];

  const all = [...servers.items, ...apps.items];
  const withLatency = servers.items.filter((s) => s.latency_ms !== null);
  const maxLat = Math.max(1, ...withLatency.map((s) => s.latency_ms ?? 0));

  return (
    <div>
      <PageHeader title="Cloud Infrastructure" subtitle="Servidores, aplicações e disponibilidade" icon={Cloud}
        actions={<>
          <Button variant="secondary" icon={RefreshCw} onClick={checkAll} disabled={all.length === 0}>Verificar todos</Button>
          {tab === 'apps'
            ? <Button icon={Plus} onClick={() => setForm({ kind: 'app' })}>Nova aplicação</Button>
            : <Button icon={Plus} onClick={() => setForm({ kind: 'server' })}>Novo servidor</Button>}
        </>} />

      <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard label="Servidores" value={servers.items.length} icon={ServerIcon} />
        <StatCard label="Aplicações" value={apps.items.length} icon={AppWindow} />
        <StatCard label="Respondendo" value={all.filter((a) => a.check_status === 'online').length} icon={Cloud} />
        <StatCard label="Sem resposta" value={all.filter((a) => a.check_status === 'offline').length} icon={Cpu} />
      </div>

      <Tabs value={tab} onChange={setTab} tabs={[
        { key: 'servers', label: 'Servidores', icon: ServerIcon },
        { key: 'apps', label: 'Aplicações', icon: AppWindow },
        { key: 'resources', label: 'Recursos', icon: Cpu },
      ]} />

      {tab === 'servers' && (
        <Card>
          <CardHeader title="Servidores cadastrados" subtitle="A verificação testa o alcance do host a partir do seu navegador" icon={ServerIcon} />
          {servers.items.length === 0 ? (
            <EmptyState icon={ServerIcon} title="Nenhum servidor cadastrado" description="Cadastre um servidor para monitorar sua disponibilidade."
              action={<Button icon={Plus} onClick={() => setForm({ kind: 'server' })}>Novo servidor</Button>} />
          ) : (
            <DataTable rows={servers.items}
              columns={[
                { header: 'Nome', cell: (s) => <div><div className="font-semibold text-brand-950">{s.name}</div><div className="text-xs text-slate-500">{s.host}</div></div> },
                { header: 'Provedor / Região', cell: (s) => <span>{s.provider || '—'}{s.region && ` · ${s.region}`}</span> },
                { header: 'Tipo', cell: (s) => <Badge tone="yellow">{s.kind}</Badge> },
                { header: 'Status', cell: (s) => <CheckBadge status={s.check_status} /> },
                { header: 'Latência', cell: (s) => (s.latency_ms !== null ? `${s.latency_ms} ms` : '—') },
                { header: 'Última verif.', cell: (s) => <span className="text-xs text-slate-500">{timeAgo(s.last_check_at)}</span> },
              ]}
              actions={(s) => <>
                <IconButton label="Verificar disponibilidade" icon={RefreshCw} loading={busy.has(s.id)} onClick={() => runCheck('server', s)} />
                <IconButton label="Editar" icon={Pencil} onClick={() => setForm({ kind: 'server', row: s })} />
                <IconButton label="Remover" icon={Trash2} tone="danger" onClick={() => confirmDelete(`Remover o servidor “${s.name}”?`) && servers.remove(s.id)} />
              </>} />
          )}
        </Card>
      )}

      {tab === 'apps' && (
        <Card>
          <CardHeader title="Aplicações" icon={AppWindow} />
          {apps.items.length === 0 ? (
            <EmptyState icon={AppWindow} title="Nenhuma aplicação cadastrada" description="Registre as aplicações que rodam na sua infraestrutura."
              action={<Button icon={Plus} onClick={() => setForm({ kind: 'app' })}>Nova aplicação</Button>} />
          ) : (
            <DataTable rows={apps.items}
              columns={[
                { header: 'Nome', cell: (a) => <div><div className="font-semibold text-brand-950">{a.name}</div><div className="text-xs text-slate-500">{a.stack || '—'}</div></div> },
                { header: 'Servidor', cell: (a) => servers.items.find((s) => s.id === a.server_id)?.name ?? '—' },
                { header: 'Ambiente', cell: (a) => <Badge tone="yellow">{a.environment}</Badge> },
                { header: 'Estado', cell: (a) => <Badge tone={a.state === 'ativo' ? 'green' : 'gray'}>{a.state}</Badge> },
                { header: 'Disponibilidade', cell: (a) => (a.url ? <CheckBadge status={a.check_status} /> : <NotConnected label="Sem URL" />) },
              ]}
              actions={(a) => <>
                {a.url && <IconButton label="Verificar disponibilidade" icon={RefreshCw} loading={busy.has(a.id)} onClick={() => runCheck('app', a)} />}
                {a.url && <a href={/^https?:/.test(a.url) ? a.url : `https://${a.url}`} target="_blank" rel="noreferrer noopener" title="Abrir" className="rounded-lg p-2 text-brand-700 hover:bg-brand-50"><ExternalLink className="h-4 w-4" /></a>}
                <IconButton label="Editar" icon={Pencil} onClick={() => setForm({ kind: 'app', row: a })} />
                <IconButton label="Remover" icon={Trash2} tone="danger" onClick={() => confirmDelete(`Remover a aplicação “${a.name}”?`) && apps.remove(a.id)} />
              </>} />
          )}
        </Card>
      )}

      {tab === 'resources' && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <GroupBars title="Servidores por provedor" data={countBy(servers.items, (s) => s.provider || 'Não informado')} />
          <GroupBars title="Servidores por região" data={countBy(servers.items, (s) => s.region || 'Não informada')} />
          <GroupBars title="Aplicações por ambiente" data={countBy(apps.items, (a) => a.environment)} />
          <div className="rounded-2xl border border-brand-100 bg-white p-5 shadow-card md:col-span-2">
            <h3 className="mb-4 text-sm font-semibold text-brand-950">Latência da última verificação</h3>
            {withLatency.length === 0 ? <p className="text-sm text-slate-400">Execute uma verificação para ver a latência.</p> : (
              <ul className="space-y-3">{withLatency.map((s) => (
                <li key={s.id}><div className="mb-1 flex justify-between text-xs text-slate-600"><span>{s.name}</span><span className="font-semibold">{s.latency_ms} ms</span></div>
                  <ProgressBar value={s.latency_ms ?? 0} max={maxLat} tone="yellow" /></li>
              ))}</ul>
            )}
          </div>
          <div className="rounded-2xl border border-dashed border-brand-200 bg-white p-5">
            <h3 className="mb-2 text-sm font-semibold text-brand-950">CPU, memória e disco</h3>
            <NotConnected />
            <p className="mt-3 text-xs text-slate-500">Métricas internas exigem um agente de monitoramento instalado no servidor. Nenhum valor é simulado.</p>
          </div>
        </div>
      )}

      {form?.kind === 'server' && (
        <FormModal title={form.row ? 'Editar servidor' : 'Novo servidor'} fields={serverFields} initial={form.row ?? { kind: 'vps' }} onSubmit={saveServer} onClose={() => setForm(null)} />
      )}
      {form?.kind === 'app' && (
        <FormModal title={form.row ? 'Editar aplicação' : 'Nova aplicação'} fields={appFields}
          initial={form.row ?? { environment: 'producao', state: 'ativo' }} onSubmit={saveApp} onClose={() => setForm(null)} />
      )}
    </div>
  );
}
