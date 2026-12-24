import { useMemo, useState } from 'react';
import { Activity, Pencil, Play, Plug, Plus, Route as RouteIcon, Trash2 } from 'lucide-react';
import { useCollection } from '@/hooks/useCollection';
import { useToast } from '@/contexts/ToastContext';
import type { Api, Endpoint, RequestLog } from '@/types';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader, StatCard } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { DataTable } from '@/components/ui/DataTable';
import { FormModal, type FieldDef } from '@/components/ui/FormModal';
import { EmptyState, IconButton, PageHeader, Toggle } from '@/components/ui/Misc';
import { Tabs } from '@/components/ui/Tabs';
import { callEndpoint } from '@/lib/checks';
import { confirmDelete } from '@/lib/prefs';
import { formatDate, joinUrl } from '@/lib/utils';

type Tab = 'apis' | 'endpoints' | 'monitor';
const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD'];

const apiFields: FieldDef[] = [
  { name: 'name', label: 'Nome', required: true },
  { name: 'base_url', label: 'URL base', required: true, placeholder: 'https://api.exemplo.com/v1' },
  { name: 'auth_type', label: 'Tipo de autenticação (apenas documentação)', type: 'select',
    options: [['nenhuma', 'Nenhuma'], ['bearer', 'Bearer token'], ['api_key', 'API key'], ['oauth2', 'OAuth 2'], ['basic', 'Basic']].map(([value, label]) => ({ value, label })),
    hint: 'Não armazene chaves aqui. Credenciais devem ficar no servidor.' },
  { name: 'description', label: 'Descrição', type: 'textarea' },
  { name: 'enabled', label: 'Integração ativa', type: 'checkbox' },
];

export default function ApiCenter() {
  const { toast } = useToast();
  const apis = useCollection<Api>('apis', { entity: 'API', label: (r) => r.name });
  const endpoints = useCollection<Endpoint>('endpoints');
  const logs = useCollection<RequestLog>('request_logs');
  const [tab, setTab] = useState<Tab>('apis');
  const [apiForm, setApiForm] = useState<{ row?: Api } | null>(null);
  const [epForm, setEpForm] = useState<{ row?: Endpoint } | null>(null);
  const [filter, setFilter] = useState('');
  const [testing, setTesting] = useState<string | null>(null);

  const apiName = (id: string) => apis.items.find((a) => a.id === id)?.name ?? '—';
  const shownEndpoints = endpoints.items.filter((e) => !filter || e.api_id === filter);

  const stats = useMemo(() => {
    const total = logs.items.length;
    const ok = logs.items.filter((l) => l.ok).length;
    const avg = total ? Math.round(logs.items.reduce((s, l) => s + l.duration_ms, 0) / total) : 0;
    return { total, rate: total ? Math.round((ok / total) * 100) : null, avg };
  }, [logs.items]);

  async function saveApi(v: Record<string, any>) {
    const data = { name: v.name.trim(), base_url: v.base_url.trim(), auth_type: v.auth_type, description: v.description, enabled: !!v.enabled };
    const res = apiForm?.row ? await apis.update(apiForm.row.id, data) : await apis.create(data);
    return res !== null;
  }
  async function saveEndpoint(v: Record<string, any>) {
    const data = { api_id: v.api_id, method: v.method, path: v.path.trim() || '/', description: v.description };
    const res = epForm?.row ? await endpoints.update(epForm.row.id, data) : await endpoints.create(data);
    return res !== null;
  }

  async function testEndpoint(ep: Endpoint) {
    const api = apis.items.find((a) => a.id === ep.api_id);
    if (!api) return;
    if (!['GET', 'HEAD'].includes(ep.method) && !window.confirm(`Enviar uma requisição ${ep.method} real para ${api.base_url}${ep.path}?`)) return;
    const url = joinUrl(api.base_url, ep.path);
    setTesting(ep.id);
    const r = await callEndpoint(ep.method, url);
    await logs.create({ api_id: api.id, method: ep.method, url, status: r.status, ok: r.ok, duration_ms: r.duration, error: r.error });
    setTesting(null);
    toast(r.error ? `Falha: ${r.error}` : `HTTP ${r.status} em ${r.duration} ms`, r.ok ? 'success' : 'error');
  }

  const endpointFields: FieldDef[] = [
    { name: 'api_id', label: 'API', type: 'select', required: true, options: apis.items.map((a) => ({ value: a.id, label: a.name })) },
    { name: 'method', label: 'Método', type: 'select', options: METHODS.map((m) => ({ value: m, label: m })) },
    { name: 'path', label: 'Caminho', required: true, placeholder: '/recurso' },
    { name: 'description', label: 'Descrição', type: 'textarea' },
  ];

  const recent = logs.items.slice(0, 30).reverse();
  const maxDur = Math.max(1, ...recent.map((l) => l.duration_ms));

  return (
    <div>
      <PageHeader title="API Center" subtitle="APIs, integrações, endpoints e monitoramento de requisições" icon={Plug}
        actions={tab === 'endpoints'
          ? <Button icon={Plus} disabled={apis.items.length === 0} onClick={() => setEpForm({})}>Novo endpoint</Button>
          : <Button icon={Plus} onClick={() => setApiForm({})}>Nova API</Button>} />

      <Tabs value={tab} onChange={setTab} tabs={[
        { key: 'apis', label: 'APIs e integrações', icon: Plug },
        { key: 'endpoints', label: 'Endpoints', icon: RouteIcon },
        { key: 'monitor', label: 'Monitoramento', icon: Activity },
      ]} />

      {tab === 'apis' && (
        <Card>
          <CardHeader title="APIs cadastradas" icon={Plug} />
          {apis.items.length === 0 ? <EmptyState icon={Plug} title="Nenhuma API cadastrada" description="Cadastre APIs para gerenciar integrações e endpoints."
            action={<Button icon={Plus} onClick={() => setApiForm({})}>Nova API</Button>} /> : (
            <DataTable rows={apis.items}
              columns={[
                { header: 'Nome', cell: (a) => <div><div className="font-semibold text-brand-950">{a.name}</div><div className="text-xs text-slate-500">{a.base_url}</div></div> },
                { header: 'Auth', cell: (a) => <Badge tone="yellow">{a.auth_type}</Badge> },
                { header: 'Endpoints', cell: (a) => endpoints.items.filter((e) => e.api_id === a.id).length },
                { header: 'Ativa', cell: (a) => <Toggle label={`Ativar ${a.name}`} checked={a.enabled} onChange={(v) => apis.update(a.id, { enabled: v })} /> },
              ]}
              actions={(a) => <>
                <IconButton label="Ver endpoints" icon={RouteIcon} onClick={() => { setFilter(a.id); setTab('endpoints'); }} />
                <IconButton label="Editar" icon={Pencil} onClick={() => setApiForm({ row: a })} />
                <IconButton label="Remover" icon={Trash2} tone="danger" onClick={() => confirmDelete(`Remover a API “${a.name}” e seus endpoints/logs?`) && apis.remove(a.id).then(() => { void endpoints.reload(); void logs.reload(); })} />
              </>} />
          )}
        </Card>
      )}

      {tab === 'endpoints' && (
        <Card>
          <CardHeader title="Endpoints" subtitle="“Testar” envia uma requisição real, sem credenciais" icon={RouteIcon}
            action={<select className="input !w-auto" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filtrar por API">
              <option value="">Todas as APIs</option>{apis.items.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>} />
          {apis.items.length === 0 ? <EmptyState icon={Plug} title="Cadastre uma API primeiro" action={<Button onClick={() => setTab('apis')}>Ir para APIs</Button>} />
            : shownEndpoints.length === 0 ? <EmptyState icon={RouteIcon} title="Nenhum endpoint" description="Adicione endpoints para testar e monitorar."
              action={<Button icon={Plus} onClick={() => setEpForm({})}>Novo endpoint</Button>} /> : (
            <DataTable rows={shownEndpoints}
              columns={[
                { header: 'API', cell: (e) => apiName(e.api_id) },
                { header: 'Método', cell: (e) => <Badge tone={e.method === 'GET' ? 'green' : 'yellow'}>{e.method}</Badge> },
                { header: 'Caminho', cell: (e) => <code className="text-xs">{e.path}</code> },
                { header: 'Descrição', cell: (e) => <span className="text-slate-500">{e.description || '—'}</span> },
              ]}
              actions={(e) => <>
                <IconButton label="Testar endpoint" icon={Play} loading={testing === e.id} onClick={() => testEndpoint(e)} />
                <IconButton label="Editar" icon={Pencil} onClick={() => setEpForm({ row: e })} />
                <IconButton label="Remover" icon={Trash2} tone="danger" onClick={() => confirmDelete('Remover este endpoint?') && endpoints.remove(e.id)} />
              </>} />
          )}
        </Card>
      )}

      {tab === 'monitor' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard label="Requisições registradas" value={stats.total} icon={Activity} />
            <StatCard label="Taxa de sucesso" value={stats.rate === null ? '—' : `${stats.rate}%`} icon={Plug} />
            <StatCard label="Latência média" value={stats.total ? `${stats.avg} ms` : '—'} icon={RouteIcon} />
          </div>
          <Card>
            <CardHeader title="Requisições realizadas pelo painel" subtitle="Somente testes disparados aqui são registrados" icon={Activity}
              action={<Button size="sm" variant="danger" disabled={logs.items.length === 0} onClick={() => confirmDelete('Limpar todo o histórico de requisições?') && logs.clear()}>Limpar histórico</Button>} />
            {logs.items.length === 0 ? <EmptyState icon={Activity} title="Sem requisições registradas" description="Teste um endpoint para iniciar o monitoramento." /> : (
              <>
                <div className="flex h-24 items-end gap-1 px-5 pt-5" aria-label="Latência das últimas requisições">
                  {recent.map((l) => (
                    <div key={l.id} title={`${l.duration_ms} ms`} className={`flex-1 rounded-t transition-all ${l.ok ? 'bg-brand-500' : 'bg-red-400'}`} style={{ height: `${Math.max(6, (l.duration_ms / maxDur) * 100)}%` }} />
                  ))}
                </div>
                <DataTable rows={logs.items.slice(0, 50)}
                  columns={[
                    { header: 'Quando', cell: (l) => <span className="text-xs text-slate-500">{formatDate(l.created_at)}</span> },
                    { header: 'API', cell: (l) => apiName(l.api_id) },
                    { header: 'Requisição', cell: (l) => <span className="break-all text-xs"><b>{l.method}</b> {l.url}</span> },
                    { header: 'Resultado', cell: (l) => (l.error ? <Badge tone="red">{l.error}</Badge> : <Badge tone={l.ok ? 'green' : 'red'}>HTTP {l.status}</Badge>) },
                    { header: 'Tempo', cell: (l) => `${l.duration_ms} ms` },
                  ]} />
              </>
            )}
          </Card>
        </div>
      )}

      {apiForm && <FormModal title={apiForm.row ? 'Editar API' : 'Nova API'} fields={apiFields} initial={apiForm.row ?? { auth_type: 'nenhuma', enabled: true }} onSubmit={saveApi} onClose={() => setApiForm(null)} />}
      {epForm && <FormModal title={epForm.row ? 'Editar endpoint' : 'Novo endpoint'} fields={endpointFields} initial={epForm.row ?? { method: 'GET', api_id: filter || apis.items[0]?.id }} onSubmit={saveEndpoint} onClose={() => setEpForm(null)} />}
    </div>
  );
}
