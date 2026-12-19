/**
 * Sauvegarde logique JSON de toutes les tables métier (schéma public).
 *
 *   npm run backup:export -- --db-url URL [--out-dir DIR]
 *
 * Complète, sans la remplacer, la sauvegarde physique Supabase (PITR / pg_dump, cf. docs/operations/BACKUP_RESTORE.md).
 * Le fichier contient des données réelles : il est exclu de Git (backup-*.json) et doit être stocké
 * sur un support protégé. Les fichiers du stockage (pièces jointes) ne sont pas inclus.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { arg, query } from '../import/lib/run';
import { FORMAT, FORMAT_VERSION, insertionPlan, schemaInfo } from './lib';

const dbUrl = arg('db-url') ?? process.env.SUPABASE_DB_URL;
const outDir = arg('out-dir', 'local-data/backups')!;
if (!dbUrl) { console.error('Usage : --db-url <url> [--out-dir <dir>]'); process.exit(2); }

const info = schemaInfo(dbUrl);
const { order } = insertionPlan(info);
const schemaVersion = query(dbUrl, `select coalesce(max(version), 'inconnue') from supabase_migrations.schema_migrations`);
const tables: Record<string, unknown[]> = {};
const counts: Record<string, number> = {};
// Une seule instruction SQL : instantané cohérent de toutes les tables
const out = query(dbUrl, `select json_object_agg(n, d) from (${order.map(t => `select '${t}' as n, coalesce((select json_agg(x) from public.${t} x), '[]'::json) as d`).join(' union all ')}) s`);
Object.assign(tables, JSON.parse(out) as Record<string, unknown[]>);
for (const t of order) counts[t] = tables[t]?.length ?? 0;
const body = JSON.stringify({ format: FORMAT, format_version: FORMAT_VERSION, schema_version: schemaVersion, exported_at: new Date().toISOString(), order, counts, tables });
const sha = createHash('sha256').update(body).digest('hex');
mkdirSync(outDir, { recursive: true });
const file = join(outDir, `backup-${new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16)}.json`);
writeFileSync(file, body);
writeFileSync(`${file}.sha256`, `${sha}  ${file.split('/').pop()}\n`);
console.log(`Sauvegarde : ${file}\nSHA-256 : ${sha}\nTables : ${order.length}, lignes : ${Object.values(counts).reduce((a, b) => a + b, 0)}`);
