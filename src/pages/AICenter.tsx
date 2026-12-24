import { useCallback, useEffect, useRef, useState } from 'react';
import { Bot, ExternalLink, History, MessageSquare, Pencil, Plus, RefreshCw, Send, Server, Sparkles, Trash2, User } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { useCollection, type Collection } from '@/hooks/useCollection';
import type { AiModel, AiProvider, ChatMessage, Conversation } from '@/types';
import { Button, buttonClass } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Badge, NotConnected } from '@/components/ui/Badge';
import { FormModal, type FieldDef } from '@/components/ui/FormModal';
import { EmptyState, IconButton, PageHeader, Spinner, Toggle } from '@/components/ui/Misc';
import { Tabs } from '@/components/ui/Tabs';
import { AI_PRESETS, checkSecret, sendChat } from '@/lib/ai';
import { confirmDelete } from '@/lib/prefs';
import { cn, errMsg, formatDate, timeAgo } from '@/lib/utils';

type Tab = 'chat' | 'catalog' | 'providers' | 'history';
type PStatus = 'checking' | 'connected' | 'disconnected';

function StatusBadge({ s }: { s?: PStatus }) {
  if (s === 'connected') return <Badge tone="green" dot>Chave configurada</Badge>;
  if (s === 'checking') return <Badge tone="gray">Verificando…</Badge>;
  return <NotConnected title="Secret ausente no Cloudflare, backend indisponível ou sem login Supabase" />;
}

export default function AICenter() {
  const { mode } = useAuth();
  const providers = useCollection<AiProvider>('ai_providers', { entity: 'Provedor de IA', label: (r) => r.name });
  const models = useCollection<AiModel>('ai_models', { entity: 'Modelo', label: (r) => r.label });
  const convs = useCollection<Conversation>('conversations');
  const [tab, setTab] = useState<Tab>('chat');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [modelRowId, setModelRowId] = useState('');
  const [status, setStatus] = useState<Record<string, PStatus>>({});

  const verify = useCallback(async (p: AiProvider) => {
    setStatus((s) => ({ ...s, [p.id]: 'checking' }));
    let ok = false;
    if (mode === 'cloud') { try { ok = await checkSecret(p.secret_name); } catch { ok = false; } }
    setStatus((s) => ({ ...s, [p.id]: ok ? 'connected' : 'disconnected' }));
  }, [mode]);

  const sig = providers.items.map((p) => p.id + p.secret_name).join('|');
  useEffect(() => { providers.items.forEach((p) => void verify(p)); /* eslint-disable-next-line */ }, [sig, verify]);

  const chatWith = (m: AiModel) => { setModelRowId(m.id); setActiveId(null); setTab('chat'); };

  return (
    <div>
      <PageHeader title="AI Center" subtitle="Modelos, provedores e conversas via API" icon={Sparkles} />
      <Tabs value={tab} onChange={setTab} tabs={[
        { key: 'chat', label: 'Conversar', icon: MessageSquare },
        { key: 'catalog', label: 'Catálogo', icon: Bot },
        { key: 'providers', label: 'Provedores', icon: Server },
        { key: 'history', label: 'Histórico', icon: History },
      ]} />

      {tab === 'chat' && <ChatPanel providers={providers.items} models={models.items} convs={convs} activeId={activeId} setActiveId={setActiveId}
        modelRowId={modelRowId} setModelRowId={setModelRowId} status={status} goto={setTab} mode={mode} />}
      {tab === 'catalog' && <CatalogPanel providers={providers.items} models={models} chatWith={chatWith} goto={setTab} />}
      {tab === 'providers' && <ProvidersPanel providers={providers} status={status} verify={verify} />}
      {tab === 'history' && <HistoryPanel convs={convs} providers={providers.items} models={models.items}
        open={(c) => { setActiveId(c.id); const m = models.items.find((x) => x.provider_id === c.provider_id && x.model_id === c.model_id); if (m) setModelRowId(m.id); setTab('chat'); }}
        fresh={() => { setActiveId(null); setTab('chat'); }} />}
    </div>
  );
}

/* ---------------- Chat ---------------- */
function ChatPanel({ providers, models, convs, activeId, setActiveId, modelRowId, setModelRowId, status, goto, mode }: {
  providers: AiProvider[]; models: AiModel[]; convs: Collection<Conversation>; activeId: string | null; setActiveId: (id: string | null) => void;
  modelRowId: string; setModelRowId: (id: string) => void; status: Record<string, PStatus>; goto: (t: Tab) => void; mode: string | null;
}) {
  const { toast } = useToast();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottom = useRef<HTMLDivElement>(null);

  const model = models.find((m) => m.id === modelRowId) ?? (models.length === 1 ? models[0] : undefined);
  const provider = providers.find((p) => p.id === model?.provider_id);
  const pStatus = provider ? status[provider.id] : undefined;

  useEffect(() => {
    const c = convs.items.find((x) => x.id === activeId);
    setMessages(c ? c.messages : []);
    setError(null);
    /* eslint-disable-next-line */
  }, [activeId]);
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, sending]);

  async function send() {
    const text = draft.trim();
    if (!text || !model || !provider || sending) return;
    const next: ChatMessage[] = [...messages, { role: 'user', content: text, at: new Date().toISOString() }];
    setMessages(next); setDraft(''); setSending(true); setError(null);
    try {
      const reply = await sendChat({
        baseUrl: provider.base_url, secretName: provider.secret_name, model: model.model_id,
        messages: next.map(({ role, content }) => ({ role, content })),
      });
      const done: ChatMessage[] = [...next, { role: 'assistant', content: reply, at: new Date().toISOString() }];
      setMessages(done);
      if (activeId) await convs.update(activeId, { messages: done, updated_at: new Date().toISOString() });
      else {
        const c = await convs.create({ title: text.slice(0, 60), provider_id: provider.id, model_id: model.model_id, messages: done, updated_at: new Date().toISOString() });
        if (c) setActiveId(c.id);
      }
    } catch (e) { setError(errMsg(e)); }
    finally { setSending(false); }
  }

  if (models.length === 0) {
    return <Card><EmptyState icon={Bot} title="Nenhum modelo cadastrado" description="Cadastre um provedor e um modelo para começar a conversar."
      action={<div className="flex gap-2"><Button variant="secondary" onClick={() => goto('providers')}>Provedores</Button><Button onClick={() => goto('catalog')}>Catálogo</Button></div>} /></Card>;
  }

  const canSend = mode === 'cloud' && pStatus === 'connected';

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-brand-50 px-5 py-4">
        <div className="flex flex-wrap items-center gap-3">
          <select className="input !w-auto min-w-[220px]" value={model?.id ?? ''} onChange={(e) => setModelRowId(e.target.value)} aria-label="Modelo">
            <option value="" disabled>Selecione um modelo…</option>
            {models.map((m) => <option key={m.id} value={m.id}>{m.label} · {providers.find((p) => p.id === m.provider_id)?.name ?? '?'}</option>)}
          </select>
          {provider && <StatusBadge s={pStatus} />}
        </div>
        <Button variant="secondary" size="sm" icon={Plus} onClick={() => setActiveId(null)}>Nova conversa</Button>
      </div>

      {mode !== 'cloud' && <div className="border-b border-sun-200 bg-sun-50 px-5 py-3 text-sm text-slate-700">O chat requer login com Supabase: a chave do provedor fica protegida no servidor e não pode ser usada no modo local.</div>}
      {mode === 'cloud' && provider && pStatus !== 'connected' && pStatus !== 'checking' && (
        <div className="border-b border-sun-200 bg-sun-50 px-5 py-3 text-sm text-slate-700">
          Provedor não conectado. Defina o secret <code className="rounded bg-white px-1">{provider.secret_name}</code> no Cloudflare Pages e clique em Verificar em <button className="font-semibold text-brand-700 underline" onClick={() => goto('providers')}>Provedores</button>.
        </div>
      )}

      <div className="h-[52vh] min-h-[320px] space-y-4 overflow-y-auto bg-brand-50/30 p-4 sm:p-5">
        {messages.length === 0 && !sending && (
          <div className="grid h-full place-items-center text-center text-sm text-slate-400"><div><Sparkles className="mx-auto mb-2 h-8 w-8 text-sun-400" />Envie uma mensagem para iniciar a conversa.</div></div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={cn('flex gap-3', m.role === 'user' && 'flex-row-reverse')}>
            <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-full', m.role === 'user' ? 'bg-sun-400 text-brand-950' : 'bg-brand-600 text-white')}>
              {m.role === 'user' ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
            </span>
            <div className={cn('max-w-[85%] animate-fade-up whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-sm shadow-sm',
              m.role === 'user' ? 'rounded-tr-sm bg-gradient-to-r from-brand-600 to-brand-500 text-white' : 'rounded-tl-sm border border-brand-100 bg-white text-slate-800')}>
              {m.content}
            </div>
          </div>
        ))}
        {sending && <div className="flex items-center gap-2 text-sm text-slate-500"><Spinner className="h-4 w-4 text-brand-600" />Aguardando resposta…</div>}
        {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
        <div ref={bottom} />
      </div>

      <form className="flex items-end gap-2 border-t border-brand-50 p-4" onSubmit={(e) => { e.preventDefault(); void send(); }}>
        <textarea className="input max-h-40 min-h-[44px] flex-1 resize-none" rows={1} value={draft} placeholder={canSend ? 'Digite sua mensagem… (Enter envia, Shift+Enter quebra linha)' : 'Conecte um provedor para conversar'}
          disabled={!canSend || sending} onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(); } }} />
        <Button type="submit" icon={Send} disabled={!canSend || !draft.trim()} loading={sending} onClick={() => !canSend && toast('Provedor não conectado.', 'info')}>Enviar</Button>
      </form>
    </Card>
  );
}

/* ---------------- Catálogo ---------------- */
function CatalogPanel({ providers, models, chatWith, goto }: { providers: AiProvider[]; models: Collection<AiModel>; chatWith: (m: AiModel) => void; goto: (t: Tab) => void }) {
  const [form, setForm] = useState<{ row?: AiModel } | null>(null);
  const fields: FieldDef[] = [
    { name: 'provider_id', label: 'Provedor', type: 'select', required: true, options: providers.map((p) => ({ value: p.id, label: p.name })) },
    { name: 'model_id', label: 'ID do modelo', required: true, placeholder: 'Identificador exato na API do provedor', hint: 'Consulte a documentação do provedor para o ID vigente.' },
    { name: 'label', label: 'Nome de exibição', required: true },
    { name: 'notes', label: 'Notas', type: 'textarea' },
  ];
  async function save(v: Record<string, any>) {
    const data = { provider_id: v.provider_id, model_id: v.model_id.trim(), label: v.label.trim(), notes: v.notes };
    const res = form?.row ? await models.update(form.row.id, data) : await models.create(data);
    return res !== null;
  }
  return (
    <>
      <div className="mb-4 flex justify-end">
        {providers.length === 0 ? <Button onClick={() => goto('providers')}>Cadastrar provedor primeiro</Button> : <Button icon={Plus} onClick={() => setForm({})}>Novo modelo</Button>}
      </div>
      {models.items.length === 0 ? (
        <Card><EmptyState icon={Bot} title="Catálogo vazio" description="O catálogo é montado por você, com os modelos disponíveis nos seus provedores." /></Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {models.items.map((m) => (
            <div key={m.id} className="animate-fade-up rounded-2xl border border-brand-100 bg-white p-5 shadow-card transition hover:border-brand-300 hover:shadow-glow">
              <div className="mb-3 flex items-start justify-between"><span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600"><Bot className="h-5 w-5" /></span>
                <Badge tone="yellow">{providers.find((p) => p.id === m.provider_id)?.name ?? '—'}</Badge></div>
              <h3 className="font-semibold text-brand-950">{m.label}</h3>
              <code className="break-all text-xs text-slate-500">{m.model_id}</code>
              {m.notes && <p className="mt-2 text-sm text-slate-500">{m.notes}</p>}
              <div className="mt-4 flex items-center gap-1">
                <Button size="sm" icon={MessageSquare} onClick={() => chatWith(m)}>Conversar</Button>
                <IconButton label="Editar" icon={Pencil} onClick={() => setForm({ row: m })} />
                <IconButton label="Remover" icon={Trash2} tone="danger" onClick={() => confirmDelete(`Remover o modelo “${m.label}”?`) && models.remove(m.id)} />
              </div>
            </div>
          ))}
        </div>
      )}
      {form && <FormModal title={form.row ? 'Editar modelo' : 'Novo modelo'} fields={fields} initial={form.row ?? { provider_id: providers[0]?.id }} onSubmit={save} onClose={() => setForm(null)} />}
    </>
  );
}

/* ---------------- Provedores ---------------- */
function ProvidersPanel({ providers, status, verify }: { providers: Collection<AiProvider>; status: Record<string, PStatus>; verify: (p: AiProvider) => Promise<void> }) {
  const [form, setForm] = useState<{ row?: AiProvider; preset?: string } | null>(null);
  const fields: FieldDef[] = [
    { name: 'preset', label: 'Modelo de provedor', type: 'select', options: AI_PRESETS.map((p) => ({ value: p.id, label: p.name })) },
    { name: 'name', label: 'Nome', required: true },
    { name: 'base_url', label: 'Base URL (HTTPS, compatível com OpenAI)', required: true },
    { name: 'secret_name', label: 'Nome do secret no Cloudflare', required: true, hint: 'Formato AI_KEY_NOME. Digite apenas o NOME — nunca a chave.' },
    { name: 'enabled', label: 'Provedor ativo', type: 'checkbox' },
  ];
  function onFieldChange(name: string, value: any) {
    if (name !== 'preset') return;
    const p = AI_PRESETS.find((x) => x.id === value);
    return p ? { name: p.id === 'custom' ? '' : p.name, base_url: p.baseUrl, secret_name: p.secret } : undefined;
  }
  async function save(v: Record<string, any>) {
    if (!/^AI_KEY_[A-Z0-9_]{1,48}$/.test(v.secret_name.trim())) { alert('Use o formato AI_KEY_NOME (maiúsculas, números e _). Não cole a chave aqui.'); return false; }
    if (!/^https:\/\//i.test(v.base_url.trim())) { alert('A Base URL deve usar HTTPS.'); return false; }
    const data = { name: v.name.trim(), preset: v.preset, base_url: v.base_url.trim(), secret_name: v.secret_name.trim(), enabled: !!v.enabled };
    const res = form?.row ? await providers.update(form.row.id, data) : await providers.create(data);
    return res !== null;
  }
  const initialFor = (id: string) => { const p = AI_PRESETS.find((x) => x.id === id)!; return { preset: p.id, name: p.id === 'custom' ? '' : p.name, base_url: p.baseUrl, secret_name: p.secret, enabled: true }; };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Provedores configurados" icon={Server} action={<Button icon={Plus} onClick={() => setForm({ preset: 'custom' })}>Novo provedor</Button>} />
        {providers.items.length === 0 ? <EmptyState icon={Server} title="Nenhum provedor" description="Escolha um modelo sugerido abaixo ou cadastre um personalizado." /> : (
          <ul className="divide-y divide-brand-50">
            {providers.items.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div className="min-w-0"><div className="font-semibold text-brand-950">{p.name}</div>
                  <div className="truncate text-xs text-slate-500">{p.base_url}</div>
                  <div className="mt-1 text-xs text-slate-400">Secret: <code>{p.secret_name}</code></div></div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge s={status[p.id]} />
                  <Toggle label={`Ativar ${p.name}`} checked={p.enabled} onChange={(v) => providers.update(p.id, { enabled: v })} />
                  <IconButton label="Verificar secret" icon={RefreshCw} loading={status[p.id] === 'checking'} onClick={() => verify(p)} />
                  <IconButton label="Editar" icon={Pencil} onClick={() => setForm({ row: p })} />
                  <IconButton label="Remover" icon={Trash2} tone="danger" onClick={() => confirmDelete(`Remover o provedor “${p.name}” e seus modelos?`) && providers.remove(p.id)} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <CardHeader title="Como conectar com segurança" icon={Sparkles} />
        <ol className="list-decimal space-y-1 p-5 pl-9 text-sm text-slate-600">
          <li>Cadastre o provedor acima (somente URL e o <b>nome</b> do secret).</li>
          <li>No Cloudflare: <i>Workers & Pages → seu projeto → Settings → Variables and Secrets</i> → crie o secret (tipo <b>Secret</b>) com o mesmo nome e a chave do provedor. Defina também <code>SUPABASE_URL</code> e <code>SUPABASE_ANON_KEY</code>.</li>
          <li>Faça um novo deploy e clique em <b>Verificar</b>. A chave nunca passa pelo navegador.</li>
        </ol>
      </Card>

      <div>
        <h3 className="mb-3 text-sm font-semibold text-brand-950">Modelos de provedor sugeridos</h3>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {AI_PRESETS.map((p) => (
            <div key={p.id} className="rounded-2xl border border-brand-100 bg-white p-5 shadow-card">
              <h4 className="font-semibold text-brand-950">{p.name}</h4>
              <p className="mt-1 min-h-[40px] text-sm text-slate-500">{p.note}</p>
              <div className="mt-3 flex items-center gap-2">
                <Button size="sm" variant="secondary" icon={Plus} onClick={() => setForm({ preset: p.id })}>Adicionar</Button>
                {p.docs && <a href={p.docs} target="_blank" rel="noreferrer noopener" className={buttonClass('ghost', 'sm')}><ExternalLink className="h-3.5 w-3.5" />Docs</a>}
              </div>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-slate-400">Condições de planos gratuitos mudam com frequência — confirme limites e termos no site de cada provedor.</p>
      </div>

      {form && <FormModal title={form.row ? 'Editar provedor' : 'Novo provedor'} fields={fields}
        initial={form.row ?? initialFor(form.preset ?? 'custom')} onFieldChange={onFieldChange} onSubmit={save} onClose={() => setForm(null)} />}
    </div>
  );
}

/* ---------------- Histórico ---------------- */
function HistoryPanel({ convs, providers, models, open, fresh }: { convs: Collection<Conversation>; providers: AiProvider[]; models: AiModel[]; open: (c: Conversation) => void; fresh: () => void }) {
  return (
    <Card>
      <CardHeader title="Histórico de conversas" icon={History} action={<Button size="sm" icon={Plus} onClick={fresh}>Nova conversa</Button>} />
      {convs.items.length === 0 ? <EmptyState icon={History} title="Nenhuma conversa salva" description="As conversas são salvas automaticamente após a primeira resposta." /> : (
        <ul className="divide-y divide-brand-50">
          {convs.items.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <div className="min-w-0">
                <div className="truncate font-semibold text-brand-950">{c.title}</div>
                <div className="text-xs text-slate-500">
                  {models.find((m) => m.provider_id === c.provider_id && m.model_id === c.model_id)?.label ?? c.model_id} · {providers.find((p) => p.id === c.provider_id)?.name ?? 'provedor removido'} · {c.messages.length} msg · {formatDate(c.updated_at)} ({timeAgo(c.updated_at)})
                </div>
              </div>
              <div className="flex gap-1">
                <Button size="sm" variant="secondary" onClick={() => open(c)}>Abrir</Button>
                <IconButton label="Excluir conversa" icon={Trash2} tone="danger" onClick={() => confirmDelete('Excluir esta conversa?') && convs.remove(c.id)} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
