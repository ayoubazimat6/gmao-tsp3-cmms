/**
 * Restauration d'une sauvegarde JSON (scripts/backup/export.ts).
 *
 *   npm run backup:restore -- --file backup.json --db-url URL [--apply] [--merge] [--without-accounts]
 *
 * - simulation par défaut (transaction annulée) ; --apply valide la transaction ;
 * - refuse de restaurer dans une base qui contient déjà des données métier, sauf --merge
 *   (ajout des lignes absentes uniquement, ON CONFLICT DO NOTHING : rien n'est écrasé ni supprimé) ;
 * - --without-accounts : n'importe pas les comptes (profils, rôles, destinataires, notifications) quand
 *   les utilisateurs Auth n'existent pas dans la base cible ; staff.profile_id est alors vidé ;
 * - vérifie le SHA-256 si le fichier .sha256 est présent, et la version du schéma.
 * À exécuter d'abord sur un projet de recette, jamais directement sur la production.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { arg, flag, query, runSql } from '../import/lib/run';
import { q } from '../import/lib/common';
import { ACCOUNT_TABLES, FORMAT, insertionPlan, schemaInfo } from './lib';

const file = arg('file');
const dbUrl = arg('db-url') ?? process.env.SUPABASE_DB_URL;
const apply = flag('apply'); const merge = flag('merge'); const noAccounts = flag('without-accounts');
if (!file || !dbUrl) { console.error('Usage : --file <backup.json> --db-url <url> [--apply] [--merge] [--without-accounts]'); process.exit(2); }

const raw = readFileSync(file, 'utf8');
if (existsSync(`${file}.sha256`)) {
  const expected = readFileSync(`${file}.sha256`, 'utf8').split(/\s+/)[0];
  const got = createHash('sha256').update(raw).digest('hex');
  if (expected !== got) { console.error('Empreinte SHA-256 différente : fichier altéré ou incomplet. Abandon.'); process.exit(1); }
}
const b = JSON.parse(raw) as { format: string; schema_version: string; tables: Record<string, Record<string, unknown>[]> };
if (b.format !== FORMAT) { console.error('Ce fichier n\'est pas une sauvegarde GMAO CMMS.'); process.exit(1); }
const target = query(dbUrl, `select coalesce(max(version), '') from supabase_migrations.schema_migrations`);
if (target !== b.schema_version) console.warn(`Attention : schéma de la sauvegarde ${b.schema_version}, schéma cible ${target}. Colonnes inconnues ignorées.`);

const info = schemaInfo(dbUrl);
const cols = new Map(info.map(t => [t.name, t.columns]));
const plan = insertionPlan(info);
/** Colonnes d'une table qui pointent vers une table de comptes (vidées avec --without-accounts). */
const accountRefs = (t: string) => (info.find(x => x.name === t)?.fks ?? []).filter(f => ACCOUNT_TABLES.includes(f.ref)).map(f => f.column);
const order = plan.order.filter(t => b.tables[t]?.length && !(noAccounts && ACCOUNT_TABLES.includes(t)));
const business = ['equipment', 'work_orders', 'staff', 'locations'];
const existing = Number(query(dbUrl, business.map(t => `(select count(*) from public.${t})`).join(' + ').replace(/^/, 'select ')));
if (existing > 0 && !merge) { console.error(`La base cible contient déjà ${existing} lignes métier. Utilisez une base vide, ou --merge pour n'ajouter que les lignes absentes.`); process.exit(1); }

const parts = [
  `set local app.importing = 'on'; set local app.wo_transition = 'on'; set local app.plan_transition = 'on'; set local app.loto_validation = 'on'; set local app.restoring = 'on';`,
];
for (const t of order) {
  const c = cols.get(t)!;
  const later = plan.deferred[t] ?? [];
  let rows = b.tables[t]!;
  const accountCols = noAccounts ? accountRefs(t) : [];
  if (accountCols.length) rows = rows.map(r => ({ ...r, ...Object.fromEntries(accountCols.map(x => [x, null])) }));
  // Lignes insérées d'un bloc : les références internes à la table sont vérifiées en fin d'instruction
  const sel = c.map(x => (later.includes(x) ? `null as ${x}` : x));
  parts.push(`insert into public.${t}(${c.join(', ')}) select ${sel.join(', ')} from jsonb_populate_recordset(null::public.${t}, ${q(JSON.stringify(rows))}::jsonb) on conflict do nothing;`);
}
// Références facultatives vers des tables insérées après (cycles) : complétées sans rien écraser
for (const t of order) for (const col of (plan.deferred[t] ?? []).filter(x => !(noAccounts && accountRefs(t).includes(x)))) {
  const rows = b.tables[t]!.filter(r => r[col] != null).map(r => ({ id: r.id, v: r[col] }));
  if (rows.length) parts.push(`update public.${t} x set ${col} = s.v from jsonb_to_recordset(${q(JSON.stringify(rows))}::jsonb) as s(id uuid, v uuid) where x.id = s.id and x.${col} is null;`);
}
for (const [seq, table] of [['wo_seq', 'work_orders'], ['di_seq', 'work_requests']] as const) {
  parts.push(`select setval('public.${seq}', greatest(coalesce((select max(nullif(regexp_replace(split_part(number, '-', 3), '\\D', '', 'g'), '')::bigint) from public.${table}), 0), (select last_value from public.${seq}), 1));`);
}
parts.push(`set local app.restoring = 'off';`);
parts.push(`select app.audit_event('RESTORE', 'backup', null, ${q({ file: file.split('/').pop(), schema_version: b.schema_version, merge, without_accounts: noAccounts })}::jsonb, 'Restauration d''une sauvegarde JSON');`);
const res = runSql(dbUrl, parts.join('\n'), apply);
if (!res.ok) { console.error('Échec : transaction annulée, rien n\'a été écrit.\n', res.stderr.split('\n').slice(0, 6).join('\n')); process.exit(1); }
const total = order.reduce((a, t) => a + b.tables[t]!.length, 0);
console.log(`${apply ? 'Restauration appliquée' : 'Simulation réussie (transaction annulée)'} : ${order.length} tables, ${total} lignes lues.${noAccounts ? ' Comptes non restaurés.' : ''}`);
