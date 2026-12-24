// Proxy de IA. As chaves ficam em secrets do Cloudflare (AI_KEY_*) e NUNCA chegam ao navegador.
type Env = Record<string, string | undefined>;

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

async function authenticate(request: Request, env: Env): Promise<boolean> {
  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) return false;
  const token = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return false;
  const res = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` },
  });
  return res.ok;
}

// Anti-SSRF básico: somente HTTPS e hostnames públicos (sem IP literal / localhost / .local)
function isSafeBaseUrl(value: string): boolean {
  try {
    const u = new URL(value);
    const h = u.hostname;
    if (u.protocol !== 'https:') return false;
    if (h === 'localhost' || h.includes(':') || /^\d{1,3}(\.\d{1,3}){3}$/.test(h)) return false;
    if (h.endsWith('.local') || h.endsWith('.internal')) return false;
    return true;
  } catch {
    return false;
  }
}

const SECRET_RE = /^AI_KEY_[A-Z0-9_]{1,48}$/;

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) {
    return json({ error: 'Backend não configurado: defina SUPABASE_URL e SUPABASE_ANON_KEY no Cloudflare.' }, 503);
  }
  if (!(await authenticate(request, env))) return json({ error: 'Não autenticado.' }, 401);

  let body: any;
  try { body = await request.json(); } catch { return json({ error: 'JSON inválido.' }, 400); }

  const secretName = String(body?.secretName ?? '');
  if (!SECRET_RE.test(secretName)) {
    return json({ error: 'Nome de secret inválido. Use o formato AI_KEY_NOME.' }, 400);
  }
  const apiKey = env[secretName];

  if (body.action === 'check') return json({ configured: typeof apiKey === 'string' && apiKey.length > 0 });
  if (!apiKey) return json({ error: `Secret ${secretName} não configurado no Cloudflare.` }, 400);

  const baseUrl = String(body?.baseUrl ?? '');
  if (!isSafeBaseUrl(baseUrl)) return json({ error: 'Base URL inválida (use HTTPS e um host público).' }, 400);

  const messages = Array.isArray(body?.messages) ? body.messages.slice(-40) : [];
  const safeMessages = messages
    .filter((m: any) => m && ['user', 'assistant', 'system'].includes(m.role) && typeof m.content === 'string')
    .map((m: any) => ({ role: m.role, content: String(m.content).slice(0, 16000) }));
  if (!safeMessages.length || typeof body.model !== 'string' || !body.model) {
    return json({ error: 'Modelo ou mensagens ausentes.' }, 400);
  }

  try {
    const upstream = await fetch(`${baseUrl.replace(/\/+$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: body.model, messages: safeMessages }),
    });
    const data: any = await upstream.json().catch(() => null);
    if (!upstream.ok) {
      return json({ error: String(data?.error?.message ?? data?.error ?? `Provedor respondeu HTTP ${upstream.status}`).slice(0, 400) }, 502);
    }
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== 'string') return json({ error: 'Resposta do provedor em formato inesperado.' }, 502);
    return json({ content });
  } catch {
    return json({ error: 'Não foi possível contatar o provedor.' }, 502);
  }
};
