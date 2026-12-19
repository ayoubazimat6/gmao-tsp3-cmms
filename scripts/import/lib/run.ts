import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Report } from './common';

export function arg(name: string, def?: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  if (i < 0) return def;
  const v = process.argv[i + 1];
  return v && !v.startsWith('--') ? v : 'true';
}
export const flag = (name: string) => process.argv.includes(`--${name}`);

/** Exécute un script SQL dans UNE transaction (psql). En simulation, la transaction est annulée. */
export function runSql(dbUrl: string, sql: string, commit: boolean): { ok: boolean; stdout: string; stderr: string } {
  const body = `begin;\n${sql}\n${commit ? 'commit;' : 'rollback;'}\n`;
  const res = spawnSync('psql', [dbUrl, '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-At'], { input: body, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  return { ok: res.status === 0, stdout: res.stdout ?? '', stderr: res.stderr ?? '' };
}
export function query(dbUrl: string, sql: string): string {
  const res = spawnSync('psql', [dbUrl, '-X', '-q', '-At', '-c', sql], { encoding: 'utf8', maxBuffer: 1024 * 1024 * 1024 });
  if (res.status !== 0) throw new Error(res.stderr || res.error?.message || 'psql a échoué');
  return res.stdout.trim();
}

export function writeReport(dir: string, base: string, title: string, r: Report, extra: Record<string, unknown>): { md: string; json: string } {
  mkdirSync(dir, { recursive: true });
  const json = join(dir, `${base}.json`);
  const md = join(dir, `${base}.md`);
  writeFileSync(json, JSON.stringify({ ...extra, counts: r.counts, notes: r.notes, issues: r.issues }, null, 2));
  const bySev = (s: string) => r.issues.filter(i => i.severity === s);
  const lines = [
    `# ${title}`, '',
    ...Object.entries(extra).map(([k, v]) => `- **${k}** : ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`), '',
    '## Volumes', '', '| Entité | Source | Créés (prévus) | Anomalies |', '|---|---:|---:|---:|',
    ...Object.entries(r.counts).map(([k, c]) => `| ${k} | ${c.source} | ${c.created} | ${c.anomalies} |`), '',
    '## Points d\'attention', '', ...r.notes.map(n => `- ${n}`), '',
    `## Anomalies (${bySev('erreur').length} erreurs, ${bySev('avertissement').length} avertissements, ${bySev('info').length} infos)`, '',
    '| Gravité | Code | Réf. source | Message |', '|---|---|---|---|',
    ...r.issues.map(i => `| ${i.severity} | ${i.code} | ${i.source_ref ?? ''} | ${i.message.replace(/\|/g, '/').replace(/\n/g, ' ')} |`), '',
  ];
  writeFileSync(md, lines.join('\n'));
  return { md, json };
}
