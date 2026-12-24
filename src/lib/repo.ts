import { supabase } from './supabase';
import type { Base, NewRow, TableName } from '@/types';

export type DataMode = 'cloud' | 'local';
let currentMode: DataMode = 'local';
export const setDataMode = (m: DataMode) => { currentMode = m; };
export const getDataMode = () => currentMode;

export const TABLES: TableName[] = [
  'projects', 'servers', 'applications', 'apis', 'endpoints', 'request_logs',
  'automations', 'executions', 'ai_providers', 'ai_models', 'conversations', 'activities',
];
export const TABLE_LABELS: Record<TableName, string> = {
  projects: 'Projetos', servers: 'Servidores', applications: 'Aplicações', apis: 'APIs', endpoints: 'Endpoints',
  request_logs: 'Log de requisições', automations: 'Automações', executions: 'Execuções',
  ai_providers: 'Provedores de IA', ai_models: 'Modelos de IA', conversations: 'Conversas', activities: 'Atividades',
};

export interface Repo<T extends Base> {
  list(): Promise<T[]>;
  create(input: NewRow<T>): Promise<T>;
  update(id: string, patch: Partial<NewRow<T>>): Promise<T>;
  remove(id: string): Promise<void>;
  clear(): Promise<void>;
  count(): Promise<number>;
}

/* ---------- Local (localStorage) ---------- */
const CASCADES: Partial<Record<TableName, [TableName, string][]>> = {
  apis: [['endpoints', 'api_id'], ['request_logs', 'api_id']],
  automations: [['executions', 'automation_id']],
  ai_providers: [['ai_models', 'provider_id']],
};
const lkey = (t: TableName) => `ec:v1:${t}`;
function readLocal<T>(t: TableName): T[] {
  try { return JSON.parse(localStorage.getItem(lkey(t)) ?? '[]') as T[]; } catch { return []; }
}
const writeLocal = (t: TableName, rows: unknown[]) => localStorage.setItem(lkey(t), JSON.stringify(rows));

function localRepo<T extends Base>(table: TableName): Repo<T> {
  return {
    async list() { return readLocal<T>(table).sort((a, b) => b.created_at.localeCompare(a.created_at)); },
    async create(input) {
      const row = { ...input, id: crypto.randomUUID(), created_at: new Date().toISOString() } as unknown as T;
      writeLocal(table, [row, ...readLocal<T>(table)]);
      return row;
    },
    async update(id, patch) {
      const rows = readLocal<T>(table);
      const i = rows.findIndex((r) => r.id === id);
      if (i < 0) throw new Error('Registro não encontrado');
      rows[i] = { ...rows[i], ...patch } as T;
      writeLocal(table, rows);
      return rows[i];
    },
    async remove(id) {
      writeLocal(table, readLocal<T>(table).filter((r) => r.id !== id));
      for (const [child, fk] of CASCADES[table] ?? []) {
        writeLocal(child, readLocal<Base & Record<string, unknown>>(child).filter((r) => r[fk] !== id));
      }
    },
    async clear() { writeLocal(table, []); },
    async count() { return readLocal(table).length; },
  };
}

/* ---------- Cloud (Supabase) ---------- */
function fail(e: { message: string }): never { throw new Error(e.message); }

function cloudRepo<T extends Base>(table: TableName): Repo<T> {
  const db = () => {
    if (!supabase) throw new Error('Supabase não configurado');
    return supabase;
  };
  return {
    async list() {
      const { data, error } = await db().from(table).select('*').order('created_at', { ascending: false });
      if (error) fail(error);
      return (data ?? []) as T[];
    },
    async create(input) {
      const { data, error } = await (db().from(table) as any).insert(input).select().single();
      if (error) fail(error);
      return data as T;
    },
    async update(id, patch) {
      const { data, error } = await (db().from(table) as any).update(patch).eq('id', id).select().single();
      if (error) fail(error);
      return data as T;
    },
    async remove(id) {
      const { error } = await db().from(table).delete().eq('id', id);
      if (error) fail(error);
    },
    async clear() {
      const { error } = await db().from(table).delete().neq('id', '00000000-0000-0000-0000-000000000000');
      if (error) fail(error);
    },
    async count() {
      const { count, error } = await db().from(table).select('id', { count: 'exact', head: true });
      if (error) fail(error);
      return count ?? 0;
    },
  };
}

export function getRepo<T extends Base>(table: TableName): Repo<T> {
  return currentMode === 'cloud' ? cloudRepo<T>(table) : localRepo<T>(table);
}
