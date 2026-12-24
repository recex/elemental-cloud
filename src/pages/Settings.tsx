import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, ExternalLink, Layers, LogOut, Plug, Settings as SettingsIcon, SlidersHorizontal, Trash2, UserCircle } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { useHealth } from '@/hooks/useSystem';
import { Button, buttonClass } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { PageHeader, Toggle } from '@/components/ui/Misc';
import { Tabs } from '@/components/ui/Tabs';
import { isSupabaseConfigured } from '@/lib/env';
import { TABLES, getRepo } from '@/lib/repo';
import { getPrefs, setPrefs, confirmDelete } from '@/lib/prefs';
import { errMsg } from '@/lib/utils';

type Tab = 'profile' | 'prefs' | 'platform' | 'integrations';

export default function Settings() {
  const { user, mode, updateName, signOut } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const health = useHealth();
  const [tab, setTab] = useState<Tab>('profile');
  const [name, setName] = useState(user?.name ?? '');
  const [prefs, setLocalPrefs] = useState(getPrefs());
  const [saving, setSaving] = useState(false);

  async function saveName() {
    setSaving(true);
    try { await updateName(name.trim() || 'Usuário'); toast('Perfil atualizado.', 'success'); }
    catch (e) { toast(errMsg(e), 'error'); }
    finally { setSaving(false); }
  }
  const changePref = (patch: Partial<typeof prefs>) => setLocalPrefs(setPrefs(patch));

  async function exportAll() {
    const out: Record<string, unknown> = { exported_at: new Date().toISOString(), mode };
    for (const t of TABLES) out[t] = await getRepo(t).list();
    const url = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = `elemental-cloud-export-${Date.now()}.json`; a.click();
    URL.revokeObjectURL(url);
    toast('Exportação concluída.', 'success');
  }
  async function clearLocal() {
    if (!window.confirm('Apagar TODOS os dados locais deste navegador? Esta ação não pode ser desfeita.')) return;
    for (const t of TABLES) await getRepo(t).clear();
    toast('Dados locais apagados.', 'success');
  }

  const integrations = [
    { name: 'Supabase', desc: 'Autenticação e banco de dados', ok: mode === 'cloud', action: <Button size="sm" variant="secondary" onClick={() => navigate('/database')}>Database Center</Button> },
    { name: 'Cloudflare Pages Functions', desc: 'Backend seguro (/api) e hospedagem', ok: health === 'connected', action: <a className={buttonClass('secondary', 'sm')} href="https://developers.cloudflare.com/pages/" target="_blank" rel="noreferrer noopener"><ExternalLink className="h-3.5 w-3.5" />Docs</a> },
    { name: 'Provedores de IA', desc: 'Chaves protegidas no servidor', ok: false, action: <Button size="sm" variant="secondary" onClick={() => navigate('/ai')}>AI Center</Button> },
    { name: 'n8n', desc: 'Integração nativa futura (webhooks já funcionam)', ok: false, action: <Button size="sm" variant="secondary" onClick={() => navigate('/automation')}>Automation Center</Button> },
    { name: 'GitHub', desc: 'Versionamento ocorre no repositório do projeto', ok: false, action: <a className={buttonClass('secondary', 'sm')} href="https://github.com" target="_blank" rel="noreferrer noopener"><ExternalLink className="h-3.5 w-3.5" />Abrir</a> },
  ];

  return (
    <div>
      <PageHeader title="Settings" subtitle="Perfil, preferências e integrações" icon={SettingsIcon} />
      <Tabs value={tab} onChange={setTab} tabs={[
        { key: 'profile', label: 'Perfil', icon: UserCircle },
        { key: 'prefs', label: 'Preferências', icon: SlidersHorizontal },
        { key: 'platform', label: 'Plataforma', icon: Layers },
        { key: 'integrations', label: 'Integrações', icon: Plug },
      ]} />

      {tab === 'profile' && (
        <Card className="max-w-2xl">
          <CardHeader title="Perfil do usuário" icon={UserCircle} />
          <div className="space-y-4 p-5">
            <label className="block"><span className="mb-1 block text-xs font-semibold text-brand-900">Nome de exibição</span>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} /></label>
            <label className="block"><span className="mb-1 block text-xs font-semibold text-brand-900">E-mail</span>
              <input className="input" value={user?.email ?? ''} disabled /></label>
            <div className="flex items-center justify-between text-sm"><span className="text-slate-500">Modo de dados</span>
              {mode === 'cloud' ? <Badge tone="green" dot>Supabase</Badge> : <Badge tone="yellow" dot>Local (neste navegador)</Badge>}</div>
            <div className="flex flex-wrap justify-between gap-2 pt-2">
              <Button variant="secondary" icon={LogOut} onClick={async () => { await signOut(); navigate('/login'); }}>Sair</Button>
              <Button loading={saving} onClick={saveName}>Salvar perfil</Button>
            </div>
          </div>
        </Card>
      )}

      {tab === 'prefs' && (
        <Card className="max-w-2xl">
          <CardHeader title="Preferências" subtitle="Salvas neste navegador" icon={SlidersHorizontal} />
          <ul className="divide-y divide-brand-50">
            <li className="flex items-center justify-between gap-4 px-5 py-4"><div><div className="text-sm font-semibold">Reduzir animações</div><div className="text-xs text-slate-500">Desativa transições e movimentos da interface.</div></div>
              <Toggle label="Reduzir animações" checked={prefs.reducedMotion} onChange={(v) => changePref({ reducedMotion: v })} /></li>
            <li className="flex items-center justify-between gap-4 px-5 py-4"><div><div className="text-sm font-semibold">Confirmar antes de excluir</div><div className="text-xs text-slate-500">Pede confirmação ao remover registros.</div></div>
              <Toggle label="Confirmar exclusões" checked={prefs.confirmDelete} onChange={(v) => changePref({ confirmDelete: v })} /></li>
          </ul>
        </Card>
      )}

      {tab === 'platform' && (
        <div className="grid max-w-4xl gap-6 md:grid-cols-2">
          <Card>
            <CardHeader title="Informações" icon={Layers} />
            <dl className="space-y-3 p-5 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">Plataforma</dt><dd className="font-medium">Elemental Cloud 1.0.0</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Supabase configurado</dt><dd>{isSupabaseConfigured ? 'Sim' : 'Não conectado'}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Backend /api</dt><dd>{health === 'connected' ? 'Ativo' : health === 'checking' ? 'Verificando…' : 'Não conectado'}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Origem</dt><dd className="font-mono text-xs">{location.host}</dd></div>
            </dl>
          </Card>
          <Card>
            <CardHeader title="Dados" icon={Download} />
            <div className="space-y-3 p-5">
              <Button variant="secondary" icon={Download} className="w-full" onClick={exportAll}>Exportar todos os dados (JSON)</Button>
              {mode === 'local' && <Button variant="danger" icon={Trash2} className="w-full" onClick={clearLocal}>Apagar dados locais</Button>}
              <p className="text-xs text-slate-400">A exportação não inclui chaves — elas nunca são armazenadas no painel.</p>
            </div>
          </Card>
        </div>
      )}

      {tab === 'integrations' && (
        <Card className="max-w-3xl">
          <CardHeader title="Gerenciamento de integrações" icon={Plug} />
          <ul className="divide-y divide-brand-50">
            {integrations.map((i) => (
              <li key={i.name} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div><div className="text-sm font-semibold text-brand-950">{i.name}</div><div className="text-xs text-slate-500">{i.desc}</div></div>
                <div className="flex items-center gap-3">{i.ok ? <Badge tone="green" dot>Conectado</Badge> : <Badge tone="gray" dot>Não conectado</Badge>}{i.action}</div>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
