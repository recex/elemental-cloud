const normalize = (u: string) => (/^https?:\/\//i.test(u.trim()) ? u.trim() : `https://${u.trim()}`);

/**
 * Teste de alcance REAL. Usa mode "no-cors": se o host responder (qualquer status HTTP),
 * a promise resolve. Se DNS/TLS/timeout falharem, rejeita. Não lê o status HTTP (limitação do navegador).
 */
export async function probe(url: string, timeoutMs = 8000): Promise<{ ok: boolean; latency: number; error?: string }> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const start = performance.now();
  try {
    await fetch(normalize(url), { method: 'GET', mode: 'no-cors', cache: 'no-store', signal: ctrl.signal });
    return { ok: true, latency: Math.round(performance.now() - start) };
  } catch (e) {
    return {
      ok: false,
      latency: Math.round(performance.now() - start),
      error: (e as Error).name === 'AbortError' ? 'Tempo esgotado' : 'Sem resposta do host',
    };
  } finally {
    clearTimeout(timer);
  }
}

/** Requisição real a um endpoint (sem credenciais). Retorna status HTTP quando o CORS permite. */
export async function callEndpoint(method: string, url: string) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  const start = performance.now();
  try {
    const res = await fetch(normalize(url), { method, signal: ctrl.signal, cache: 'no-store', credentials: 'omit' });
    return { status: res.status, ok: res.ok, duration: Math.round(performance.now() - start), error: null as string | null };
  } catch (e) {
    return {
      status: null as number | null,
      ok: false,
      duration: Math.round(performance.now() - start),
      error: (e as Error).name === 'AbortError' ? 'Tempo esgotado' : 'Falha de rede ou bloqueio de CORS',
    };
  } finally {
    clearTimeout(timer);
  }
}
