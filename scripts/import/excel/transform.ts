/**
 * Enrichissement du référentiel équipements depuis des classeurs Excel (liste réseau des variateurs
 * par salle électrique, nomenclature ISA).
 *
 * Règles :
 *  - colonnes réseau OT (adresse IP, masque, réseau, switch, port, rack, étiquette câble, test de
 *    communication) : JAMAIS importées ni recopiées dans le rapport — donnée de cybersécurité sensible ;
 *  - par défaut on ENRICHIT les équipements existants (même site, même TAG normalisé) et seulement
 *    les champs vides : aucune valeur existante n'est écrasée ; une valeur différente est signalée ;
 *  - un TAG absent du référentiel est listé ; il n'est créé qu'avec --create-missing, marqué à vérifier ;
 *  - libellé de famille : seulement si le code de la nomenclature est sans ambiguïté.
 */
import { clean, insert, normTag, q, raw, Report, uuidv5 } from '../lib/common';

export const EXCEL_SOURCE = 'excel_reseau';

/** En-têtes reconnus (insensible à la casse/accents). */
const WANTED: Record<string, string> = { TAG: 'tag', ELEMENTO: 'model', DESCRIPCION: 'description', ELECTRICALROOM: 'electrical_room', CCM: 'mcc', CGBT: 'cgbt' };
/** En-têtes réseau exclus volontairement. */
export const EXCLUDED = ['DIRECCION IP', 'MASCARA', 'RED', 'SWITCH', 'PUERTO', 'RACK', 'TEXTO', 'TEST COMUNICACION', 'PUERTO SCHITCH', 'RACK PARSEO'];

export const headerKey = (h: unknown) => String(h ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();

export interface SheetRows { name: string; rows: unknown[][] }
export interface ExcelRow { sheet: string; row: number; tag: string; model: string | null; description: string | null; electrical_room: string | null; mcc: string | null; cgbt: string | null }
export interface ExistingEquipment { tag_norm: string; id: string; model: string | null; name_en: string | null; electrical_room: string | null; mcc: string | null; family_code: string | null; family_label: string | null }

/** Extrait les lignes utiles d'une feuille ; renvoie aussi les colonnes ignorées (noms seulement). */
export function parseSheet(s: SheetRows): { rows: ExcelRow[]; excluded: string[]; hasHeader: boolean } {
  const hi = s.rows.findIndex(r => r.some(c => headerKey(c) === 'TAG'));
  if (hi < 0) return { rows: [], excluded: [], hasHeader: false };
  const hdr = s.rows[hi]!.map(headerKey);
  const idx: Record<string, number> = {};
  const excluded: string[] = [];
  hdr.forEach((h, i) => {
    const k = h.replace(/ /g, '');
    if (WANTED[k] && idx[WANTED[k]!] === undefined) idx[WANTED[k]!] = i;
    else if (h && (EXCLUDED.some(e => h.startsWith(e)) || !WANTED[k])) excluded.push(h);
  });
  const get = (r: unknown[], k: string) => (idx[k] === undefined ? null : clean(r[idx[k]!]));
  const rows: ExcelRow[] = [];
  s.rows.slice(hi + 1).forEach((r, j) => {
    const tag = get(r, 'tag');
    if (!tag) return;
    rows.push({ sheet: s.name, row: hi + j + 2, tag, model: get(r, 'model'), description: get(r, 'description'), electrical_room: get(r, 'electrical_room'), mcc: get(r, 'mcc'), cgbt: get(r, 'cgbt') });
  });
  return { rows, excluded: [...new Set(excluded)], hasHeader: true };
}

/** Nomenclature ISA (CSV) → code → libellé, en écartant les codes ambigus. */
export function parseNomenclature(csv: string): { labels: Map<string, string>; ambiguous: string[] } {
  const seen = new Map<string, Set<string>>();
  const add = (code: unknown, label: unknown) => {
    const c = clean(code)?.replace(/\.$/, '').toUpperCase(); const l = clean(label);
    if (!c || !l || !/^[A-Z0-9]{1,5}$/.test(c)) return;
    seen.set(c, (seen.get(c) ?? new Set()).add(l));
  };
  for (const line of csv.split(/\r?\n/)) {
    const c = line.split(',');
    add(c[3], c[1]);    // instrumentation : code OCP
    add(c[19], c[18]);  // équipements
  }
  const labels = new Map<string, string>(); const ambiguous: string[] = [];
  for (const [code, ls] of seen) {
    if (ls.size === 1) labels.set(code, [...ls][0]!);
    else ambiguous.push(`${code} (${[...ls].join(' / ')})`);
  }
  return { labels, ambiguous };
}

export interface ExcelOptions { siteCode: string; createMissing: boolean; fileName: string; fileSha256: string; importId: string | null }

export function transformExcel(sheets: SheetRows[], existing: ExistingEquipment[], nomenclature: { labels: Map<string, string>; ambiguous: string[] } | null, o: ExcelOptions) {
  const r = new Report();
  const out: string[] = [`set local app.importing = 'on';`];
  if (o.importId) out.push(insert('imports', { id: o.importId, kind: 'excel_equipements', file_name: o.fileName, file_sha256: o.fileSha256, dry_run: false, status: 'analyse' }, '(id) do nothing'));
  const ex = new Map(existing.map(e => [e.tag_norm, e]));
  const excludedAll = new Set<string>();
  const seen = new Map<string, string>();
  let enriched = 0; let unchanged = 0; let created = 0; let missing = 0; let conflicts = 0;

  for (const s of sheets) {
    const p = parseSheet(s);
    if (!p.hasHeader) { r.add({ severity: 'info', code: 'FEUILLE_IGNOREE', message: `Feuille « ${s.name} » sans colonne TAG : ignorée.`, sheet: s.name }); continue; }
    p.excluded.forEach(e => excludedAll.add(e));
    for (const row of p.rows) {
      r.count('lignes', 'source');
      const tn = normTag(row.tag);
      const where = `${row.sheet} L${row.row}`;
      if (seen.has(tn)) { r.count('lignes', 'skipped'); r.add({ severity: 'avertissement', code: 'TAG_DOUBLON_CLASSEUR', message: `TAG ${row.tag} déjà présent (${seen.get(tn)}) : seconde ligne ignorée.`, sheet: row.sheet, row: row.row, source_ref: row.tag }); continue; }
      seen.set(tn, where);
      const e = ex.get(tn);
      if (!e) {
        missing++;
        if (!o.createMissing) { r.count('lignes', 'skipped'); r.add({ severity: 'info', code: 'TAG_ABSENT_REFERENTIEL', message: `TAG ${row.tag} absent du référentiel : non créé (option --create-missing pour le créer, marqué à vérifier).`, sheet: row.sheet, row: row.row, source_ref: row.tag }); continue; }
        created++;
        out.push(insert('equipment', {
          id: uuidv5(`${EXCEL_SOURCE}:${o.siteCode}:${tn}`), site_id: raw(`(select id from public.sites where code = ${q(o.siteCode)})`),
          tag: row.tag, tag_original: row.tag, name_en: row.description, model: row.model, electrical_room: row.electrical_room, mcc: row.mcc,
          status: 'actif', data_quality: { source: 'Liste réseau Excel — à vérifier', flags: ['cree_depuis_liste_reseau_a_verifier'], sheet: row.sheet, row: row.row },
          source_system: EXCEL_SOURCE, source_ref: `${o.siteCode}:${tn}`, imported_at: raw('now()'),
        }));
        r.count('lignes', 'created');
        continue;
      }
      const sets: string[] = [];
      const fill = (col: keyof ExistingEquipment, val: string | null, label: string) => {
        if (!val) return;
        const cur = e[col];
        if (cur === null || cur === '') sets.push(`${col} = coalesce(nullif(${col}, ''), ${q(val)})`);
        else if (String(cur).trim().toUpperCase() !== val.toUpperCase()) {
          conflicts++;
          r.add({ severity: 'avertissement', code: 'VALEUR_DIFFERENTE', message: `${row.tag} : ${label} différent (référentiel « ${cur} », classeur « ${val} ») — référentiel conservé.`, sheet: row.sheet, row: row.row, source_ref: row.tag });
        }
      };
      fill('model', row.model, 'modèle');
      fill('electrical_room', row.electrical_room, 'salle électrique');
      fill('mcc', row.mcc, 'CCM');
      fill('name_en', row.description, 'désignation EN');
      if (sets.length) {
        enriched++;
        out.push(`update public.equipment set ${sets.join(', ')}, data_quality = coalesce(data_quality, '{}'::jsonb) || jsonb_build_object('excel_enrichi', ${q({ sheet: row.sheet, row: row.row, fields: sets.map(x => x.split(' ')[0]) })}) where id = ${q(e.id)};`);
        r.count('lignes', 'created');
      } else unchanged++;
    }
  }

  // Libellés de famille (champ vide uniquement, code non ambigu)
  let labelled = 0;
  if (nomenclature) {
    for (const e of existing) {
      const code = e.family_code?.toUpperCase();
      if (!code || e.family_label) continue;
      const l = nomenclature.labels.get(code);
      if (!l) continue;
      labelled++;
      out.push(`update public.equipment set family_label = coalesce(family_label, ${q(`${l} (nomenclature ISA, ES)`)}) where id = ${q(e.id)};`);
    }
    if (nomenclature.ambiguous.length) r.add({ severity: 'info', code: 'NOMENCLATURE_AMBIGUE', message: `Codes de nomenclature ambigus, non utilisés : ${nomenclature.ambiguous.join(' ; ')}.` });
  }

  r.notes.push(`Colonnes volontairement exclues (réseau OT, sensibles) : ${[...excludedAll].filter(Boolean).join(', ') || 'aucune'}. Leurs valeurs ne sont ni importées ni recopiées dans ce rapport.`);
  r.notes.push(`${enriched} équipement(s) enrichi(s) sur champs vides, ${unchanged} déjà à jour, ${conflicts} valeur(s) différente(s) signalée(s) sans écrasement, ${missing} TAG absent(s) du référentiel${o.createMissing ? ` dont ${created} créé(s) à vérifier` : ''}.`);
  if (nomenclature) r.notes.push(`${labelled} libellé(s) de famille renseigné(s) depuis la nomenclature (champ vide uniquement).`);
  if (o.importId) {
    for (const i of r.issues) out.push(insert('import_issues', { import_id: o.importId, severity: i.severity, code: i.code, message: i.message, sheet: i.sheet ?? null, row_number: i.row ?? null, source_ref: i.source_ref ?? null }, 'do nothing'));
    out.push(`update public.imports set status = 'importe', finished_at = now(), summary = ${q({ counts: r.counts, notes: r.notes })} where id = ${q(o.importId)};`);
  }
  return { sql: out.join('\n') + '\n', report: r, stats: { enriched, unchanged, conflicts, missing, created, labelled } };
}
