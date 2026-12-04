import { HttpError } from './access.ts';

export function str(v: unknown, label: string, opts: { min?: number; max?: number; trim?: boolean } = {}): string {
  if (v === undefined || v === null) v = '';
  if (typeof v !== 'string' && typeof v !== 'number') throw new HttpError(400, `${label} is not valid.`);
  let s = String(v);
  if (opts.trim !== false) s = s.trim();
  if (opts.min && s.length < opts.min) {
    throw new HttpError(400, opts.min === 1 ? `${label} is required.` : `${label} must be at least ${opts.min} characters.`);
  }
  if (opts.max && s.length > opts.max) throw new HttpError(400, `${label} must be at most ${opts.max} characters.`);
  return s;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export function email(v: unknown, label = 'Email'): string {
  const s = str(v, label, { min: 3, max: 160 }).toLowerCase();
  if (!EMAIL_RE.test(s)) throw new HttpError(400, `${label} "${s}" does not look like an email address.`);
  return s;
}

export function num(v: unknown, label: string, min: number, max: number): number {
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n) || n < min || n > max) throw new HttpError(400, `${label} must be between ${min} and ${max}.`);
  return n;
}

export function date(v: unknown, label: string): string | null {
  if (v === undefined || v === null || v === '') return null;
  const s = String(v);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(Date.parse(s))) throw new HttpError(400, `${label} must be a date (YYYY-MM-DD).`);
  return s;
}

/** Splits "a@x.com, b@y.com\nc@z.com" or an array into unique valid emails. */
export function emailList(v: unknown): string[] {
  const parts = Array.isArray(v) ? v.map(String) : String(v ?? '').split(/[\s,;]+/);
  return [...new Set(parts.map((p) => p.trim()).filter(Boolean).map((p) => email(p)))];
}
