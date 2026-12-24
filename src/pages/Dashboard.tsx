import { Link } from 'react-router-dom';
import { Activity as ActivityIcon, AppWindow, Bot, Boxes, Database, HardDrive, Plug, Server, Sparkles, Workflow, Zap } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useCollection } from '@/hooks/useCollection';
import { useHealth, useStorageEstimate } from '@/hooks/useSystem';
import type { Activity, Api, App, AiModel, AiProvider, Automation, Project, Server as Srv } from '@/types';
import { Card, CardHeader, StatCard } from '@/components/ui/Card';
import { Badge, NotConnected } from '@/components/ui/Badge';
import { buttonClass } from '@/components/ui/Button';
import { EmptyState, ProgressBar, Spinner } from '@/components/ui/Misc';
import { isSupabaseConfigured } from '@/lib/env';
import { formatBytes, timeAgo } from '@/lib/utils';

export default function Dashboard() {
  const { user, mode } = useAuth();
  const projects = useCollection<Project>('projects');
  const servers = useCollection<Srv>('servers');
  const apps = useCollection<App>('applications');
  const apis = useCollection<Api>('apis');
  const automations = useCollection<Automation>('automations');
  const models = useCollection<AiModel>('ai_models');
  const providers = useCollection<AiProvider>('ai_providers');
  const activities = useCollection<Activity>('activities');
  const health = useHealth();
  const storage = useStorageEstimate();

  const monitored = [...servers.items, ...apps.items];
  const online = monitored.filter((m) => m.check_status === 'online').length;
  const offline = monitored.filter((m) => m.check_status === 'offline').length;
  const unknown = monitored.length - online - offline;

  const stats = [
    { label: 'Projetos', value: projects.items.length, icon: Database, to: '/database' },
    { label: 'Servidores', value: servers.items.length, icon: Server, to: '/cloud' },
    { label: 'Aplicações', value: apps.items.length, icon: AppWindow, to: '/cloud' },
    { label: 'APIs', value: apis.items.length, icon: Plug, to: '/api' },
    { label: 'Automações', value: automations.items.length, icon: Workflow, to: '/automation' },
    { label: 'Modelos de IA', value: models.items.length, icon: Bot, to: '/ai' },
  ];

  const services: { name: string; detail: string; ok: boolean; label?: string }[] = [
    { name: 'Supabase', detail: 'Autenticação e banco de dados', ok: mode === 'cloud' },
    { name: 'Cloudflare Functions', detail: 'Backend seguro (/api)', ok: health === 'connected', label: health === 'checking' ? 'Verificando…' : undefined },
    { name: 'Provedores de IA', detail: `${providers.items.length} cadastrado(s)`, ok: providers.items.length > 0 },
    { name: 'n8n', detail: 'Integração futura', ok: false },
  ];

  const resources = [
    { label: 'Provedores de IA ativos', on: providers.items.filter((p) => p.enabled).length, total: providers.items.length },
    { label: 'APIs ativas', on: apis.items.filter((a) => a.enabled).length, total: apis.items.length },
    { label: 'Automações ativas', on: automations.items.filter((a) => a.enabled).length, total: automations.items.length },
    { label: 'Aplicações ativas', on: apps.items.filter((a) => a.state === 'ativo').length, total: apps.items.length },
  ];

  const records = [
    ['Projetos', projects.items.length], ['Servidores', servers.items.length], ['Aplicações', apps.items.length],
    ['APIs', apis.items.length], ['Automações', automations.items.length], ['Modelos', models.items.length],
  ] as [string, number][];
  const totalRecords = records.reduce((s, r) => s + r[1], 0);
  const maxRec = Math.max(1, ...records.map((r) => r[1]));

  return (
    <div className="space-y-6">
      <section className="relative animate-fade-up overflow-hidden rounded-3xl bg-gradient-to-br from-brand-900 via-brand-800 to-brand-600 p-6 text-white shadow-glow sm:p-8">
        <div className="absolute -right-10 -top-10 h-56 w-56 animate-float rounded-full bg-sun-400/30 blur-3xl" />
        <p className="text-sm text-brand-200">Olá, {user?.name}</p>
        <h1 className="mt-1 font-display text-2xl font-bold sm:text-4xl">Visão geral da infraestrutura</h1>
        <p className="mt-2 max-w-xl text-sm text-white/75">Sua infraestrutura. Seu poder. Seu universo.</p>
        <div className="relative mt-6 flex flex-wrap gap-3">
          <Link to="/ai" className={buttonClass('accent')}><Sparkles className="h-4 w-4" />Conversar com IA</Link>
          <Link to="/cloud" className={buttonClass('secondary')}><Server className="h-4 w-4" />Cadastrar servidor</Link>
          <Link to="/automation" className={buttonClass('secondary')}><Zap className="h-4 w-4" />Nova automação</Link>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        {stats.map((s, i) => <StatCard key={s.label} {...s} delay={i * 60} />)}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Status dos serviços" subtitle="Integrações da plataforma" icon={ActivityIcon} />
          <ul className="divide-y divide-brand-50">
            {services.map((s) => (
              <li key={s.name} className="flex items-center justify-between gap-3 px-5 py-3.5">
                <div><div className="text-sm font-semibold text-brand-950">{s.name}</div><div className="text-xs text-slate-500">{s.detail}</div></div>
                {s.label ? <Badge tone="gray">{s.label}</Badge> : s.ok ? <Badge tone="green" dot>Conectado</Badge> : <NotConnected />}
              </li>
            ))}
          </ul>
          <div className="border-t border-brand-50 p-5">
            <div className="mb-2 flex justify-between text-sm"><span className="font-semibold text-brand-950">Disponibilidade (servidores + aplicações)</span><span className="text-slate-500">{monitored.length} item(ns)</span></div>
            {monitored.length === 0 ? <p className="text-sm text-slate-400">Nenhum item cadastrado em Cloud Infrastructure.</p> : (
              <>
                <div className="flex h-3 overflow-hidden rounded-full bg-slate-100">
                  <div className="bg-brand-500 transition-all" style={{ width: `${(online / monitored.length) * 100}%` }} />
                  <div className="bg-red-400 transition-all" style={{ width: `${(offline / monitored.length) * 100}%` }} />
                </div>
                <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-600">
                  <span>● Respondendo: {online}</span><span>● Sem resposta: {offline}</span><span>● Não verificados: {unknown}</span>
                </div>
              </>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Uso de armazenamento" icon={HardDrive} />
          <div className="space-y-5 p-5">
            <div>
              <div className="mb-1 flex justify-between text-sm"><span className="font-medium">Navegador (local)</span>
                <span className="text-slate-500">{storage ? `${formatBytes(storage.usage)} / ${formatBytes(storage.quota)}` : '—'}</span></div>
              <ProgressBar value={storage?.usage ?? 0} max={storage?.quota ?? 1} tone="yellow" />
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">Banco (Supabase)</span>
              {mode === 'cloud' ? <Badge tone="green" dot>Conectado</Badge> : <NotConnected />}
            </div>
            {mode === 'cloud' && <p className="text-xs text-slate-400">O uso real do banco é exibido no painel do Supabase (Reports → Database).</p>}
            <div>
              <div className="mb-2 text-sm font-medium">Registros ({totalRecords})</div>
              <ul className="space-y-2">
                {records.map(([k, v]) => (
                  <li key={k} className="grid grid-cols-[90px_1fr_24px] items-center gap-2 text-xs text-slate-600"><span>{k}</span><ProgressBar value={v} max={maxRec} /><span className="text-right font-semibold">{v}</span></li>
                ))}
              </ul>
            </div>
          </div>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader title="Recursos disponíveis" subtitle="Ativos / cadastrados" icon={Boxes} />
          <ul className="space-y-4 p-5">
            {resources.map((r) => (
              <li key={r.label}>
                <div className="mb-1 flex justify-between text-sm"><span>{r.label}</span><span className="font-semibold">{r.on}/{r.total}</span></div>
                <ProgressBar value={r.on} max={r.total} />
              </li>
            ))}
          </ul>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Atividades recentes" icon={ActivityIcon} />
          {activities.loading ? <div className="grid place-items-center p-10"><Spinner className="h-6 w-6 text-brand-600" /></div>
            : activities.items.length === 0 ? <EmptyState icon={ActivityIcon} title="Nenhuma atividade ainda" description="As ações realizadas na plataforma aparecerão aqui." />
            : (
              <ul className="divide-y divide-brand-50">
                {activities.items.slice(0, 8).map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                    <span className="flex items-center gap-3"><span className="h-2 w-2 rounded-full bg-sun-400" />{a.message}</span>
                    <span className="shrink-0 text-xs text-slate-400">{timeAgo(a.created_at)}</span>
                  </li>
                ))}
              </ul>
            )}
        </Card>
      </div>

      {!isSupabaseConfigured && (
        <p className="text-center text-xs text-slate-400">Supabase não configurado — exibindo apenas dados locais deste navegador.</p>
      )}
    </div>
  );
}
