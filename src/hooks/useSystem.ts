import { useEffect, useState } from 'react';

/** Verifica de verdade se as Cloudflare Functions respondem em /api/health. */
export function useHealth() {
  const [state, setState] = useState<'checking' | 'connected' | 'disconnected'>('checking');
  useEffect(() => {
    let alive = true;
    fetch('/api/health', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((j) => alive && setState(j?.ok ? 'connected' : 'disconnected'))
      .catch(() => alive && setState('disconnected'));
    return () => { alive = false; };
  }, []);
  return state;
}

/** Estimativa real do armazenamento do navegador. */
export function useStorageEstimate() {
  const [est, setEst] = useState<{ usage: number; quota: number } | null>(null);
  useEffect(() => {
    navigator.storage?.estimate?.()
      .then((e) => setEst({ usage: e.usage ?? 0, quota: e.quota ?? 0 }))
      .catch(() => undefined);
  }, []);
  return est;
}
