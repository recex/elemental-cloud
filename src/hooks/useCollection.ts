import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Base, NewRow, TableName } from '@/types';
import { getRepo } from '@/lib/repo';
import { logActivity } from '@/lib/activity';
import { errMsg } from '@/lib/utils';
import { useToast } from '@/contexts/ToastContext';

export interface Collection<T extends Base> {
  items: T[];
  loading: boolean;
  reload: () => Promise<void>;
  create: (input: NewRow<T>) => Promise<T | null>;
  update: (id: string, patch: Partial<NewRow<T>>) => Promise<T | null>;
  remove: (id: string) => Promise<boolean>;
  clear: () => Promise<boolean>;
}

interface Options<T> { entity?: string; label?: (row: T) => string }

export function useCollection<T extends Base>(table: TableName, opts: Options<T> = {}): Collection<T> {
  const { toast } = useToast();
  const repo = useMemo(() => getRepo<T>(table), [table]);
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const { entity, label } = opts;

  const reload = useCallback(async () => {
    try { setItems(await repo.list()); }
    catch (e) { toast(errMsg(e), 'error'); }
    finally { setLoading(false); }
  }, [repo, toast]);

  useEffect(() => { void reload(); }, [reload]);

  const create = useCallback(async (input: NewRow<T>) => {
    try {
      const row = await repo.create(input);
      setItems((p) => [row, ...p]);
      if (entity) void logActivity('create', `Criado: ${entity} “${label?.(row) ?? ''}”`);
      return row;
    } catch (e) { toast(errMsg(e), 'error'); return null; }
  }, [repo, toast, entity, label]);

  const update = useCallback(async (id: string, patch: Partial<NewRow<T>>) => {
    try {
      const row = await repo.update(id, patch);
      setItems((p) => p.map((r) => (r.id === id ? row : r)));
      return row;
    } catch (e) { toast(errMsg(e), 'error'); return null; }
  }, [repo, toast]);

  const remove = useCallback(async (id: string) => {
    try {
      const prev = items.find((r) => r.id === id);
      await repo.remove(id);
      setItems((p) => p.filter((r) => r.id !== id));
      if (entity && prev) void logActivity('delete', `Removido: ${entity} “${label?.(prev) ?? ''}”`);
      return true;
    } catch (e) { toast(errMsg(e), 'error'); return false; }
  }, [repo, toast, entity, label, items]);

  const clear = useCallback(async () => {
    try { await repo.clear(); setItems([]); return true; }
    catch (e) { toast(errMsg(e), 'error'); return false; }
  }, [repo, toast]);

  return { items, loading, reload, create, update, remove, clear };
}
