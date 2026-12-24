import { supabase } from './supabase';

async function token() {
  const { data } = (await supabase?.auth.getSession()) ?? { data: { session: null } };
  return data.session?.access_token ?? null;
}

async function call(body: unknown) {
  const t = await token();
  if (!t) throw new Error('Faça login com Supabase para usar o chat (a chave do provedor fica protegida no servidor).');
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!data) throw new Error('Backend /api indisponível. Publique no Cloudflare Pages ou use "npm run pages:dev".');
  if (!res.ok) throw new Error(data.error ?? `Erro ${res.status}`);
  return data;
}

export async function checkSecret(secretName: string): Promise<boolean> {
  const data = await call({ action: 'check', secretName });
  return Boolean(data.configured);
}

export async function sendChat(p: {
  baseUrl: string; secretName: string; model: string; messages: { role: string; content: string }[];
}): Promise<string> {
  const data = await call({ action: 'chat', ...p });
  return data.content as string;
}

export const AI_PRESETS = [
  { id: 'openrouter', name: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', secret: 'AI_KEY_OPENROUTER', docs: 'https://openrouter.ai/docs', note: 'Agrega vários modelos; costuma ter modelos gratuitos. Confira os limites vigentes.' },
  { id: 'groq', name: 'Groq', baseUrl: 'https://api.groq.com/openai/v1', secret: 'AI_KEY_GROQ', docs: 'https://console.groq.com/docs', note: 'Costuma ter camada gratuita com limites de uso.' },
  { id: 'gemini', name: 'Google AI Studio (Gemini)', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', secret: 'AI_KEY_GEMINI', docs: 'https://ai.google.dev/gemini-api/docs/openai', note: 'Endpoint compatível com OpenAI; camada gratuita sujeita a limites.' },
  { id: 'openai', name: 'OpenAI', baseUrl: 'https://api.openai.com/v1', secret: 'AI_KEY_OPENAI', docs: 'https://platform.openai.com/docs', note: 'Serviço pago.' },
  { id: 'custom', name: 'Personalizado (compatível com OpenAI)', baseUrl: '', secret: 'AI_KEY_CUSTOM', docs: '', note: 'Qualquer API que implemente /chat/completions.' },
];
