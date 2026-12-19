/**
 * Import d'un export JSON GMAO v7.x.
 *
 *   npm run import:v7 -- --file export.json --site-code XXX --site-name "Nom du site" [--db-url URL] [--apply] [--report-dir DIR]
 *
 * Sans --apply : simulation. Avec --db-url, la simulation exécute le SQL dans une transaction annulée
 * (contrôle complet des contraintes sans rien écrire). Avec --apply : une seule transaction validée.
 * Le rapport (Markdown + JSON) est écrit dans --report-dir (par défaut ./reports, exclu de Git).
 * Ne jamais committer l'export ni le rapport : ils contiennent des données réelles.
 */
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { transformV7, SOURCE, type V7Export } from './v7/transform';
import { arg, flag, query, runSql, writeReport } from './lib/run';

const file = arg('file');
const siteCode = arg('site-code');
const siteName = arg('site-name') ?? siteCode;
const dbUrl = arg('db-url') ?? process.env.SUPABASE_DB_URL;
const apply = flag('apply');
const reportDir = arg('report-dir', 'reports')!;

if (!file || !siteCode) {
  console.error('Usage : --file <export.json> --site-code <CODE> [--site-name <nom>] [--db-url <url>] [--apply] [--report-dir <dir>]');
  process.exit(2);
}
if (apply && !dbUrl) { console.error('--apply exige --db-url ou SUPABASE_DB_URL'); process.exit(2); }

const buf = readFileSync(file);
const sha = createHash('sha256').update(buf).digest('hex');
const data = JSON.parse(buf.toString('utf8')) as V7Export;
if (!Array.isArray(data.assets)) { console.error('Fichier non reconnu : pas de tableau « assets » (export GMAO v7 attendu).'); process.exit(2); }

const importId = randomUUID();
const { sql, report } = transformV7(data, { siteCode, siteName: siteName!, fileName: basename(file), fileSha256: sha, importId });
const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
const base = `import-v7-${stamp}${apply ? '' : '-simulation'}`;
mkdirSync(reportDir, { recursive: true });
const sqlPath = join(reportDir, `${base}.sql`);
writeFileSync(sqlPath, sql);

const TABLES = ['locations', 'equipment', 'teams', 'staff', 'certifications', 'task_templates', 'routine_blocks', 'pm_plans', 'work_orders', 'maintenance_history', 'inventory_items', 'calibration_records', 'audit_logs'];
const countAll = () => Object.fromEntries(TABLES.map(t => [t, Number(query(dbUrl!, `select count(*) from public.${t}${['teams', 'audit_logs', 'certifications'].includes(t) ? '' : ` where source_system = '${SOURCE}'`}`))]));

let mode = 'simulation (aucune base contactée)';
let before: Record<string, number> | undefined; let after: Record<string, number> | undefined;
if (dbUrl) {
  before = countAll();
  const res = runSql(dbUrl, sql, apply);
  if (!res.ok) {
    console.error('Échec : la transaction a été annulée, rien n\'a été écrit.\n', res.stderr.split('\n').slice(0, 8).join('\n'));
    process.exit(1);
  }
  after = countAll();
  mode = apply ? 'import appliqué (transaction validée)' : 'simulation contrôlée en base (transaction annulée)';
}
const out = writeReport(reportDir, base, 'Rapport d\'import GMAO v7', report, {
  mode, fichier: basename(file), sha256: sha, site: siteCode, import_id: dbUrl && apply ? importId : '(non enregistré)',
  ...(before && after ? { 'comptage avant (base)': before, 'comptage après (base)': after } : {}),
});
console.log(`${mode}\nRapport : ${out.md}\nSQL généré : ${sqlPath}`);
console.log(`Anomalies : ${report.issues.filter(i => i.severity === 'erreur').length} erreurs, ${report.issues.filter(i => i.severity === 'avertissement').length} avertissements`);
