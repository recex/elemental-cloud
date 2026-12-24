export interface Prefs { reducedMotion: boolean; confirmDelete: boolean }
const KEY = 'ec:prefs';
const DEFAULTS: Prefs = { reducedMotion: false, confirmDelete: true };

export function getPrefs(): Prefs {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return DEFAULTS; }
}
export function applyPrefs(p: Prefs = getPrefs()) {
  document.documentElement.classList.toggle('reduce-motion', p.reducedMotion);
}
export function setPrefs(patch: Partial<Prefs>): Prefs {
  const next = { ...getPrefs(), ...patch };
  localStorage.setItem(KEY, JSON.stringify(next));
  applyPrefs(next);
  return next;
}
export const confirmDelete = (message: string) => !getPrefs().confirmDelete || window.confirm(message);
