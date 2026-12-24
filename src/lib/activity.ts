import { getRepo } from './repo';
import type { Activity } from '@/types';

export async function logActivity(kind: string, message: string) {
  try { await getRepo<Activity>('activities').create({ kind, message }); } catch { /* histórico é opcional */ }
}
