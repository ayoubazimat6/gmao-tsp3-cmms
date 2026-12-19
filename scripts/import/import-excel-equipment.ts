/**
 * Enrichissement du référentiel depuis un classeur Excel (liste des variateurs par salle électrique)
 * et, en option, la nomenclature ISA exportée en CSV.
 *
 *   npm run import:excel -- --file classeur.xlsx --site-code XXX --db-url URL [--nomenclature nomenclature.csv] [--create-missing] [--apply] [--report-dir DIR]
 *
 * Les colonnes réseau (IP, masque, switch, port…) ne sont jamais lues dans la base ni écrites dans le rapport.
 */
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import ExcelJS from 'exceljs';
import { parseNomenclature, transformExcel, type ExistingEquipment, type SheetRows } from './excel/transform';
import { arg, flag, query, runSql, writeReport } from './lib/run';

const file = arg('file');
const siteCode = arg('site-code');
const dbUrl = arg('db-url') ?? process.env.SUPABASE_DB_URL;
const nomen = arg('nomenclature');
const apply = flag('apply');
const reportDir = arg('report-dir', 'reports')!;
if (!file || !siteCode || !dbUrl) {
  console.error('Usage : --file <classeur.xlsx> --site-code <CODE> --db-url <url> [--nomenclature <csv>] [--create-missing] [--apply] [--report-dir <dir>]');
  process.exit(2);
}

const cellValue = (c: ExcelJS.CellValue): unknown => {
  if (c === null || c === undefined) return null;
  if (typeof c !== 'object') return c;
  if (c instanceof Date) return c.toISOString().slice(0, 10);
  const o = c as unknown as Record<string, unknown>;
  if ('result' in o) return o.result;
  if ('richText' in o) return (o.richText as { text: string }[]).map(t => t.text).join('');
  if ('text' in o) return o.text;
  return null;
};

const buf = readFileSync(file);
const sha = createHash('sha256').update(buf).digest('hex');
const wb = new ExcelJS.Workbook();
await wb.xlsx.load(buf as unknown as ArrayBuffer);
const sheets: SheetRows[] = wb.worksheets.map(ws => {
  const rows: unknown[][] = [];
  ws.eachRow({ includeEmpty: true }, (row, i) => { rows[i - 1] = (row.values as ExcelJS.CellValue[]).slice(1).map(cellValue); });
  return { name: ws.name, rows: Array.from(rows, r => r ?? []) };
});

const json = query(dbUrl, `select coalesce(json_agg(json_build_object('tag_norm', e.tag_norm, 'id', e.id, 'model', e.model, 'name_en', e.name_en, 'electrical_room', e.electrical_room, 'mcc', e.mcc, 'family_code', e.family_code, 'family_label', e.family_label)), '[]') from public.equipment e join public.sites s on s.id = e.site_id where s.code = '${siteCode.replace(/'/g, "''")}' and e.status <> 'archive'`);
const existing = JSON.parse(json || '[]') as ExistingEquipment[];
if (!existing.length) console.warn('Attention : aucun équipement actif pour ce site — importez d\'abord le référentiel (import:v7) ou utilisez --create-missing.');

const importId = apply ? randomUUID() : null;
const { sql, report, stats } = transformExcel(sheets, existing, nomen ? parseNomenclature(readFileSync(nomen, 'utf8')) : null,
  { siteCode, createMissing: flag('create-missing'), fileName: basename(file), fileSha256: sha, importId });

const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
const base = `import-excel-${stamp}${apply ? '' : '-simulation'}`;
mkdirSync(reportDir, { recursive: true });
writeFileSync(join(reportDir, `${base}.sql`), sql);
const res = runSql(dbUrl, sql, apply);
if (!res.ok) { console.error('Échec : transaction annulée, rien n\'a été écrit.\n', res.stderr.split('\n').slice(0, 6).join('\n')); process.exit(1); }
const mode = apply ? 'import appliqué (transaction validée)' : 'simulation contrôlée en base (transaction annulée)';
const out = writeReport(reportDir, base, 'Rapport d\'enrichissement Excel', report, { mode, fichier: basename(file), sha256: sha, site: siteCode, ...stats });
console.log(`${mode}\nRapport : ${out.md}`);
