import { useState, type FormEvent } from 'react';
import { Modal } from './Modal';
import { Button } from './Button';

export interface FieldDef {
  name: string;
  label: string;
  type?: 'text' | 'url' | 'textarea' | 'select' | 'checkbox';
  options?: { value: string; label: string }[];
  required?: boolean;
  placeholder?: string;
  hint?: string;
}

interface Props {
  title: string;
  fields: FieldDef[];
  initial?: Record<string, any>;
  submitLabel?: string;
  onSubmit: (values: Record<string, any>) => Promise<boolean | void> | boolean | void;
  onClose: () => void;
  onFieldChange?: (name: string, value: any, all: Record<string, any>) => Record<string, any> | void;
}

export function FormModal({ title, fields, initial, submitLabel = 'Salvar', onSubmit, onClose, onFieldChange }: Props) {
  const [values, setValues] = useState<Record<string, any>>(() =>
    Object.fromEntries(fields.map((f) => [f.name, initial?.[f.name] ?? (f.type === 'checkbox' ? false : '')])),
  );
  const [busy, setBusy] = useState(false);

  const set = (name: string, val: any) =>
    setValues((v) => {
      const next = { ...v, [name]: val };
      const extra = onFieldChange?.(name, val, next);
      return extra ? { ...next, ...extra } : next;
    });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await onSubmit(values);
      if (r !== false) onClose();
    } finally { setBusy(false); }
  }

  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        {fields.map((f) =>
          f.type === 'checkbox' ? (
            <label key={f.name} className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" className="h-4 w-4 rounded border-brand-300 text-brand-600 focus:ring-brand-500"
                checked={!!values[f.name]} onChange={(e) => set(f.name, e.target.checked)} />
              {f.label}
            </label>
          ) : (
            <label key={f.name} className="block">
              <span className="mb-1 block text-xs font-semibold text-brand-900">{f.label}{f.required && ' *'}</span>
              {f.type === 'textarea' ? (
                <textarea className="input min-h-[84px]" value={values[f.name]} placeholder={f.placeholder}
                  required={f.required} onChange={(e) => set(f.name, e.target.value)} />
              ) : f.type === 'select' ? (
                <select className="input" value={values[f.name]} required={f.required} onChange={(e) => set(f.name, e.target.value)}>
                  {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              ) : (
                <input className="input" type={f.type === 'url' ? 'text' : 'text'} value={values[f.name]} placeholder={f.placeholder}
                  required={f.required} onChange={(e) => set(f.name, e.target.value)} />
              )}
              {f.hint && <span className="mt-1 block text-xs text-slate-400">{f.hint}</span>}
            </label>
          ),
        )}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button type="submit" loading={busy}>{submitLabel}</Button>
        </div>
      </form>
    </Modal>
  );
}
