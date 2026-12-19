import { createHash } from 'node:crypto';

/** UUID v5 déterministe : le même enregistrement source donne toujours le même identifiant (import idempotent). */
const NS = '6f1c2b7e-5d1a-4c3e-9b8f-1a2b3c4d5e6f';
export function uuidv5(name: string, ns = NS): string {
  const nsBytes = Buffer.from(ns.replace(/-/g, ''), 'hex');
  const h = createHash('sha1').update(Buffer.concat([nsBytes, Buffer.from(name, 'utf8')])).digest();
  h[6] = (h[6]! & 0x0f) | 0x50;
  h[8] = (h[8]! & 0x3f) | 0x80;
  const x = h.subarray(0, 16).toString('hex');
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20, 32)}`;
}

/** Normalisation identique à app.norm_tag (comparaison uniquement ; le TAG d'origine est conservé). */
export function normTag(t: unknown): string {
  return String(t ?? '').trim().toUpperCase().replace(/[\s\-._/]+/g, '_');
}
/** Clé compacte (sans séparateurs) pour rapprocher « G-BC34 » et « G_BC_34 » — rapprochement à signaler, jamais une fusion. */
export function compactTag(t: unknown): string {
  return String(t ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}
export function clean(s: unknown): string | null {
  if (s === null || s === undefined) return null;
  const v = String(s).replace(/\s+/g, ' ').trim();
  return v === '' || v === '—' || v === '-' ? null : v;
}

// ---- SQL ----------------------------------------------------------------------------
export function q(v: unknown): string {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'null';
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (Array.isArray(v)) return `array[${v.map(q).join(',')}]::text[]`;
  if (typeof v === 'object') return `${q(JSON.stringify(v))}::jsonb`;
  return `'${String(v).replace(/'/g, "''")}'`;
}
export function uuidArr(ids: string[]): string { return ids.length ? `array[${ids.map(q).join(',')}]::uuid[]` : `'{}'::uuid[]`; }

export function insert(table: string, row: Record<string, unknown>, conflict = 'do nothing'): string {
  const cols = Object.keys(row);
  return `insert into public.${table}(${cols.join(', ')}) values (${cols.map(c => {
    const v = row[c];
    return typeof v === 'object' && v !== null && 'raw' in (v as object) ? (v as { raw: string }).raw : q(v);
  }).join(', ')}) on conflict ${conflict};`;
}
export const raw = (sql: string) => ({ raw: sql });

// ---- Rapport --------------------------------------------------------------------------
export type Severity = 'erreur' | 'avertissement' | 'info';
export interface Issue { severity: Severity; code: string; message: string; source_ref?: string; sheet?: string; row?: number }
export class Report {
  issues: Issue[] = [];
  counts: Record<string, { source: number; created: number; skipped: number; anomalies: number }> = {};
  notes: string[] = [];
  add(i: Issue) { this.issues.push(i); }
  count(entity: string, k: 'source' | 'created' | 'skipped' | 'anomalies', n = 1) {
    this.counts[entity] ??= { source: 0, created: 0, skipped: 0, anomalies: 0 };
    this.counts[entity]![k] += n;
  }
}
