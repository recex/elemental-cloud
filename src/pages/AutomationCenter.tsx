import { useState } from 'react';
import { ExternalLink, History, Pencil, Play, Plus, Trash2, Workflow, Zap } from 'lucide-react';
import { useCollection } from '@/hooks/useCollection';
import { useToast } from '@/contexts/ToastContext';
import type { Automation, Execution } from '@/types';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Badge, NotConnected } from '@/components/ui/Badge';
import { DataTable } from '@/components/ui/DataTable';
import { FormModal, type FieldDef } from '@/components/ui/FormModal';
import { EmptyState, IconButton, PageHeader, Toggle } from '@/components/ui/Misc';
import { Tabs } from '@/components/ui/Tabs';
import { logActivity } from '@/lib/activity';
import { confirmDelete } from '@/lib/prefs';
import { formatDate } from '@/lib/utils';

type Tab = 'tasks' | 'history' | 'n8n';

const fields: FieldDef[] = [
  { name: 'name', label: 'Nome da tarefa', required: true },
  { name: 'description', label: 'Descrição', type: 'textarea' },
  { name: 'trigger', label: 'Gatilho', type: 'select', options: [{ value: 'manual', label: 'Manual' }, { value: 'webhook', label: 'Webhook' }, { value: 'agendado', label: 'Agendado (registro)' }] },
  { name: 'schedule', label: 'Agendamento', placeholder: 'ex.: 0 8 * * 1-5', hint: 'Apenas documentação: a execução agendada depende de um orquestrador (ex.: n8n).' },
  { name: 'webhook_url', label: 'URL do webhook (n8n ou outro)', placeholder: 'https://…', hint: 'Evite URLs com tokens secretos embutidos. Habilite CORS para a origem deste painel.' },
  { name: 'enabled', label: 'Automação ativa', type: 'checkbox' },
];

export default function AutomationCenter() {
  const { toast } = useToast();
  const autos = useCollection<Automation>('automations', { entity: 'Automação', label: (r) => r.name });
  const execs = useCollection<Execution>('executions');
  const [tab, setTab] = useState<Tab>('tasks');
  const [form, setForm] = useState<{ row?: Automation } | null>(null);
  const [running, setRunning] = useState<string | null>(null);

  async function save(v: Record<string, any>) {
    const url = v.webhook_url.trim();
    if (url && !/^https?:\/\//i.test(url)) { toast('O webhook deve começar com http:// ou https://', 'error'); return false; }
    const data = { name: v.name.trim(), description: v.description, trigger: v.trigger, schedule: v.schedule.trim(), webhook_url: url, enabled: !!v.enabled };
    const res = form?.row ? await autos.update(form.row.id, data) : await autos.create(data);
    return res !== null;
  }

  async function run(a: Automation) {
    if (!a.enabled) return toast('Ative a automação antes de executar.', 'info');
    if (!a.webhook_url) { toast('Configure um webhook (ex.: n8n) para executar esta automação.', 'info'); setForm({ row: a }); return; }
    setRunning(a.id);
    const t0 = performance.now();
    let status: Execution['status'] = 'sucesso';
    let message = '';
    try {
      const res = await fetch(a.webhook_url, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source: 'elemental-cloud', automation: a.name, triggeredAt: new Date().toISOString() }),
      });
      status = res.ok ? 'sucesso' : 'falha';
      message = `HTTP ${res.status}`;
    } catch {
      status = 'falha';
      message = 'Falha de rede ou CORS — permita a origem deste painel no webhook.';
    }
    await execs.create({ automation_id: a.id, automation_name: a.name, status, message, duration_ms: Math.round(performance.now() - t0) });
    void logActivity('run', `Execução de “${a.name}”: ${status}`);
    setRunning(null);
    toast(`${a.name}: ${message}`, status === 'sucesso' ? 'success' : 'error');
  }

  return (
    <div>
      <PageHeader title="Automation Center" subtitle="Tarefas, execuções e integração com n8n" icon={Workflow}
        actions={<Button icon={Plus} onClick={() => setForm({})}>Nova automação</Button>} />

      <Tabs value={tab} onChange={setTab} tabs={[
        { key: 'tasks', label: 'Automações', icon: Zap },
        { key: 'history', label: 'Histórico', icon: History },
        { key: 'n8n', label: 'n8n', icon: Workflow },
      ]} />

      {tab === 'tasks' && (
        <Card>
          <CardHeader title="Tarefas" icon={Zap} />
          {autos.items.length === 0 ? <EmptyState icon={Workflow} title="Nenhuma automação criada" description="Crie tarefas e conecte-as a um webhook."
            action={<Button icon={Plus} onClick={() => setForm({})}>Nova automação</Button>} /> : (
            <DataTable rows={autos.items}
              columns={[
                { header: 'Tarefa', cell: (a) => <div><div className="font-semibold text-brand-950">{a.name}</div><div className="text-xs text-slate-500">{a.description || '—'}</div></div> },
                { header: 'Gatilho', cell: (a) => <Badge tone="yellow">{a.trigger}</Badge> },
                { header: 'Destino', cell: (a) => (a.webhook_url ? <Badge tone="green" dot>Webhook definido</Badge> : <NotConnected label="Sem webhook" />) },
                { header: 'Ativa', cell: (a) => <Toggle label={`Ativar ${a.name}`} checked={a.enabled} onChange={(v) => autos.update(a.id, { enabled: v })} /> },
              ]}
              actions={(a) => <>
                <IconButton label="Executar agora" icon={Play} loading={running === a.id} onClick={() => run(a)} />
                <IconButton label="Editar" icon={Pencil} onClick={() => setForm({ row: a })} />
                <IconButton label="Remover" icon={Trash2} tone="danger" onClick={() => confirmDelete(`Remover “${a.name}” e seu histórico?`) && autos.remove(a.id).then(() => execs.reload())} />
              </>} />
          )}
        </Card>
      )}

      {tab === 'history' && (
        <Card>
          <CardHeader title="Histórico de execuções" icon={History}
            action={<Button size="sm" variant="danger" disabled={execs.items.length === 0} onClick={() => confirmDelete('Limpar todo o histórico?') && execs.clear()}>Limpar</Button>} />
          {execs.items.length === 0 ? <EmptyState icon={History} title="Sem execuções" description="Execute uma automação para ver o histórico." /> : (
            <DataTable rows={execs.items.slice(0, 100)}
              columns={[
                { header: 'Quando', cell: (e) => <span className="text-xs text-slate-500">{formatDate(e.created_at)}</span> },
                { header: 'Automação', cell: (e) => e.automation_name },
                { header: 'Resultado', cell: (e) => <Badge tone={e.status === 'sucesso' ? 'green' : 'red'} dot>{e.status}</Badge> },
                { header: 'Detalhe', cell: (e) => <span className="text-xs text-slate-500">{e.message}</span> },
                { header: 'Duração', cell: (e) => `${e.duration_ms} ms` },
              ]} />
          )}
        </Card>
      )}

      {tab === 'n8n' && (
        <Card>
          <CardHeader title="Integração com n8n" subtitle="Integração nativa planejada" icon={Workflow} action={<NotConnected />} />
          <div className="space-y-4 p-5 text-sm text-slate-600">
            <p>A integração nativa (listar workflows, status de execuções, credenciais via servidor) ainda <b>não está disponível</b>. Hoje você já pode:</p>
            <ol className="list-decimal space-y-1 pl-5">
              <li>Criar um workflow no n8n com um nó <b>Webhook</b>.</li>
              <li>Permitir a origem deste painel no CORS do webhook.</li>
              <li>Colar a URL na automação e clicar em <b>Executar agora</b>.</li>
            </ol>
            <a className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline" href="https://docs.n8n.io/" target="_blank" rel="noreferrer noopener"><ExternalLink className="h-4 w-4" />Documentação do n8n</a>
          </div>
        </Card>
      )}

      {form && <FormModal title={form.row ? 'Editar automação' : 'Nova automação'} fields={fields} initial={form.row ?? { trigger: 'manual', enabled: true }} onSubmit={save} onClose={() => setForm(null)} />}
    </div>
  );
}
