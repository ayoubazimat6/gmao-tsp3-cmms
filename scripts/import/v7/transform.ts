/**
 * Transformation d'un export JSON GMAO v7.x vers le schéma CMMS.
 *
 * Principes (cf. docs/migration/MIGRATION_V7.md) :
 *  - aucune donnée inventée : les champs que la v7 calculait elle-même (criticité déduite, tension,
 *    courant nominal, heures de marche, jour de ronde, composants et spécifications par défaut)
 *    ne vont jamais dans les colonnes réelles ; ils sont rangés dans equipment.data_quality.v7_inferred ;
 *  - tout ce qui est incertain est marqué « à valider » (OT a_completer, LOTO non validé,
 *    gammes / PM a_valider, étalonnages a_valider, habilitations source v7_a_verifier) ;
 *  - un doublon ou une incohérence produit une anomalie dans le rapport, jamais une fusion silencieuse ;
 *  - identifiants déterministes (UUID v5) + ON CONFLICT DO NOTHING : relancer l'import ne crée pas
 *    de doublon et n'écrase jamais une donnée modifiée depuis dans la nouvelle application ;
 *  - l'enregistrement source complet est conservé dans import_rows (base de données, jamais Git).
 */
import { clean, compactTag, insert, normTag, q, raw, Report, uuidv5 } from '../lib/common';

export const SOURCE = 'gmao_v7';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = Record<string, any>;

export interface V7Export {
  version?: number | string;
  settings?: Any;
  teams?: string[];
  assets?: Any[];
  history?: Any[];
  weeklyMatrix?: Any[];
  dailyNormal?: Any[];
  shiftRoutine?: Any[];
  areaRegister?: Any[];
  checklistModels?: Any[];
  pmTasks?: Any[];
  requests?: Any[];
  workorders?: Any[];
  parts?: Any[];
  stockMoves?: Any[];
  staff?: Any[];
  calibrations?: Any[];
  audit?: Any[];
  areas?: { code: string; name: string; subareas?: string[] }[];
  shiftRotation?: Any;
  _export?: Any;
}

export interface TransformOptions {
  siteCode: string;
  siteName: string;
  fileName: string;
  fileSha256: string;
  importId: string;
}

export interface TransformResult { sql: string; report: Report }

const id = (kind: string, ref: string) => uuidv5(`${SOURCE}:${kind}:${ref}`);

/** « Libellé FR / English label » → { fr, en } ; si pas de séparateur, tout va en FR. */
export function splitFrEn(s: unknown): { fr: string | null; en: string | null } {
  const v = clean(s);
  if (!v) return { fr: null, en: null };
  const i = v.indexOf(' / ');
  if (i < 0) return { fr: v, en: null };
  return { fr: clean(v.slice(0, i)), en: clean(v.slice(i + 3)) };
}

export function mapWoType(t: unknown): { type: string; flagged: boolean } {
  const s = String(t ?? '').toLowerCase();
  if (s.startsWith('préventif') || s.startsWith('preventif')) return { type: 'preventif', flagged: false };
  if (s.startsWith('correctif')) return { type: 'correctif', flagged: false };
  if (s.startsWith('inspection')) return { type: 'inspection', flagged: false };
  if (s.startsWith('étalonnage') || s.startsWith('calibration')) return { type: 'calibration', flagged: false };
  return { type: 'autre', flagged: true };
}

export function mapClass(c: unknown): string | null {
  const s = String(c ?? '').toLowerCase();
  if (s.startsWith('instrument')) return 'instrument';
  if (s.startsWith('equip') || s.startsWith('équip')) return 'equipement';
  return null;
}

export function mapPriority(p: unknown): string {
  const s = String(p ?? '').toLowerCase();
  if (s.startsWith('urgent') || s.startsWith('critique')) return 'P1';
  if (s.startsWith('haute')) return 'P2';
  if (s.startsWith('basse')) return 'P4';
  return 'P3';
}

export function mapSlot(s: unknown): string | null {
  const v = String(s ?? '').trim().toUpperCase();
  if (v === 'NORMAL') return 'NORMAL';
  if (['S1', 'S2', 'S3'].includes(v)) return v;
  const m = /POSTE\s*([123])/.exec(v);
  return m ? `S${m[1]}` : null;
}

/** « 19/12/2026 17:59:20 » → ISO ; null si illisible. */
export function parseFrDateTime(s: unknown): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(String(s ?? ''));
  if (!m) return null;
  return `${m[3]}-${m[2]}-${m[1]}T${m[4] ?? '00'}:${m[5] ?? '00'}:${m[6] ?? '00'}`;
}
export function isoDate(s: unknown): string | null {
  const v = String(s ?? '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
}
const num = (v: unknown): number | null => {
  if (v === '' || v === null || v === undefined) return null;
  const n = typeof v === 'number' ? v : Number(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};
const pos = (v: unknown) => { const n = num(v); return n !== null && n > 0 ? n : null; };
const nameKey = (s: unknown) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z]/g, '');

export function transformV7(data: V7Export, opts: TransformOptions): TransformResult {
  const r = new Report();
  const out: string[] = [];
  const rows: string[] = [];
  const S = q(opts.siteCode);
  const keepRow = (sheet: string, n: number, ref: string, decision: string, table: string | null, target: string | null, rec: unknown) =>
    rows.push(insert('import_rows', {
      id: id('row', `${opts.importId}:${sheet}:${n}`), import_id: opts.importId, sheet, row_number: n, source_ref: ref,
      decision, target_table: table, target_id: target, data: rec,
    }, '(id) do nothing'));

  out.push(`-- Import GMAO v7 — généré automatiquement. Fichier : ${opts.fileName.replace(/[^\w.\- ]/g, '_')}`);
  out.push(`set local app.importing = 'on';`);
  out.push(insert('imports', {
    id: opts.importId, kind: 'gmao_v7_json', file_name: opts.fileName, file_sha256: opts.fileSha256,
    dry_run: false, status: 'analyse',
  }, '(id) do nothing'));
  out.push(insert('sites', { code: opts.siteCode, name: opts.siteName }, '(code) do nothing'));
  out.push(`create temp table _site on commit drop as select id from public.sites where code = ${S};`);

  // ---------------------------------------------------------------- Zones / sous-zones
  const areas = data.areas ?? [];
  const groupOf = new Map<string, string>(); // code zone canonique
  const subKey = (area: string, sub: string) => `${area}::${sub.toLowerCase()}`;
  const subCanon = new Map<string, string>(); // clé lower → libellé retenu
  out.push(`create temp table _loc (k text primary key, id uuid) on commit drop;`);
  const addZone = (code: string, name: string) => {
    if (groupOf.has(code)) return;
    groupOf.set(code, code);
    out.push(insert('locations', {
      id: id('loc', `${opts.siteCode}:${code}`), site_id: raw('(select id from _site)'), level: 'zone', code, name,
      source_system: SOURCE, source_ref: `area:${code}`,
    }));
    out.push(`insert into _loc select ${q('Z:' + code)}, id from public.locations where site_id = (select id from _site) and parent_id is null and lower(code) = lower(${q(code)}) on conflict do nothing;`);
    r.count('locations', 'source');
  };
  const addSub = (area: string, sub: string, origin: string) => {
    const k = subKey(area, sub);
    if (subCanon.has(k)) {
      if (subCanon.get(k) !== sub) {
        r.add({ severity: 'avertissement', code: 'SOUS_ZONE_CASSE', message: `Sous-zone « ${sub} » ne diffère de « ${subCanon.get(k)} » que par la casse : un seul emplacement créé, à vérifier.`, source_ref: `${area}/${sub}` });
      }
      return;
    }
    subCanon.set(k, sub);
    out.push(insert('locations', {
      id: id('loc', `${opts.siteCode}:${area}:${sub.toLowerCase()}`), site_id: raw('(select id from _site)'),
      parent_id: raw(`(select id from _loc where k = ${q('Z:' + area)})`), level: 'sous_zone', code: sub, name: sub,
      source_system: SOURCE, source_ref: `subarea:${area}:${sub}`,
    }));
    out.push(`insert into _loc select ${q('S:' + k)}, id from public.locations where parent_id = (select id from _loc where k = ${q('Z:' + area)}) and lower(code) = lower(${q(sub)}) on conflict do nothing;`);
    r.count('locations', 'source');
    if (origin !== 'areas') r.add({ severity: 'info', code: 'SOUS_ZONE_AJOUTEE', message: `Sous-zone « ${sub} » absente de la liste des zones v7, créée depuis ${origin}.`, source_ref: `${area}/${sub}` });
  };
  for (const a of areas) {
    addZone(a.code, clean(a.name) ?? a.code);
    for (const s of a.subareas ?? []) { const v = clean(s); if (v) addSub(a.code, v, 'areas'); }
  }
  // Sous-zones quasi identiques (espaces, ponctuation) : signalées, jamais fusionnées
  const byCompact = new Map<string, string[]>();
  for (const [k, label] of subCanon) {
    const [area] = k.split('::');
    const c = `${area}::${compactTag(label)}`;
    byCompact.set(c, [...(byCompact.get(c) ?? []), label]);
  }
  for (const [c, labels] of byCompact) if (labels.length > 1) {
    r.add({ severity: 'avertissement', code: 'SOUS_ZONE_QUASI_DOUBLON', message: `Sous-zones probablement identiques (non fusionnées) : ${labels.map(l => `« ${l} »`).join(', ')}.`, source_ref: c });
  }

  // ---------------------------------------------------------------- Équipements
  out.push(`create temp table _eq (tag_norm text primary key, id uuid) on commit drop;`);
  const seenTag = new Map<string, string>();
  const seenRef = new Set<string>();
  const assetIdByNorm = new Map<string, string>();
  const compactIndex = new Map<string, string[]>();
  (data.assets ?? []).forEach((a, n) => {
    r.count('equipment', 'source');
    let ref = String(a.id ?? `row${n}`);
    const tag = clean(a.tag);
    if (!tag) {
      r.count('equipment', 'anomalies');
      r.add({ severity: 'erreur', code: 'TAG_MANQUANT', message: 'Équipement sans TAG : non importé.', source_ref: ref });
      keepRow('assets', n, ref, 'anomalie', null, null, a);
      return;
    }
    if (seenRef.has(ref)) {
      const dupRef = `${ref}#${tag}`;
      r.add({ severity: 'avertissement', code: 'ID_SOURCE_DOUBLON', message: `Identifiant v7 ${ref} porté par plusieurs équipements de TAG différents : ${tag} importé sous la référence ${dupRef}.`, source_ref: dupRef });
      ref = dupRef;
    }
    seenRef.add(ref);
    const tn = normTag(tag);
    if (seenTag.has(tn)) {
      r.count('equipment', 'anomalies');
      r.add({ severity: 'erreur', code: 'TAG_DOUBLON', message: `TAG en double dans l'export (déjà porté par ${seenTag.get(tn)}) : second enregistrement non importé, à arbitrer.`, source_ref: ref });
      keepRow('assets', n, ref, 'anomalie', null, null, a);
      return;
    }
    seenTag.set(tn, ref);
    const eid = id('equipment', ref);
    assetIdByNorm.set(tn, eid);
    const ck = compactTag(tag);
    compactIndex.set(ck, [...(compactIndex.get(ck) ?? []), tn]);

    const { fr, en } = splitFrEn(a.name);
    const flags: string[] = [];
    if (ref.startsWith('INF-')) flags.push('complement_v7_a_verifier');
    if (a.provisional) flags.push('provisoire_v7');
    if (a.definitive === false) flags.push('fiche_non_definitive_v7');
    const group = clean(a.areaGroup) ?? clean(a.area) ?? '';
    const zone = clean(a.zone);
    if (group && !groupOf.has(group)) addZone(group, group);
    if (group && zone && !subCanon.has(subKey(group, zone))) addSub(group, zone, 'assets');
    const locRef = group && zone ? `(select id from _loc where k = ${q('S:' + subKey(group, zone))})` : group ? `(select id from _loc where k = ${q('Z:' + group)})` : 'null';
    const status = /r[ée]serve/i.test(String(a.state ?? '')) ? 'reserve' : 'actif';

    out.push(insert('equipment', {
      id: eid, site_id: raw('(select id from _site)'), location_id: raw(locRef),
      tag, tag_original: typeof a.tag === 'string' ? a.tag : null,
      name_fr: fr, name_en: en,
      equipment_class: mapClass(a.class), family_code: clean(a.code),
      location_desc: zone, status,
      power_kw: pos(a.power),
      tech_data: {
        ...(clean(a.datasheet) ? { datasheet: clean(a.datasheet) } : {}),
        ...(clean(a.dato) ? { dato_v7: clean(a.dato) } : {}),
        ...(clean(a.mp2Code) ? { mp2_code: clean(a.mp2Code) } : {}),
        ...(clean(a.type) ? { type_v7: clean(a.type) } : {}),
      },
      data_quality: {
        source: 'GMAO v7 — à vérifier',
        flags,
        // Valeurs calculées ou supposées par la v7 : jamais recopiées dans les colonnes réelles
        v7_inferred: {
          criticality: a.criticality ?? null, voltage: a.voltage ?? null, nominalCurrent: a.nominalCurrent ?? null,
          hoursRun: a.hoursRun ?? null, roundDay: a.roundDay ?? null, specs: a.specs ?? null,
          components_generated: Array.isArray(a.components) ? a.components.length : 0, team: a.team ?? null,
        },
        v7_added_by: clean(a.addedBy),
      },
      source_system: SOURCE, source_ref: ref, imported_at: raw('now()'),
    }));
    keepRow('assets', n, ref, 'creer', 'equipment', eid, a);
    r.count('equipment', 'created');
    if (/^visio$/i.test(String(a.code ?? ''))) r.add({ severity: 'info', code: 'EQUIPEMENT_DOCUMENTAIRE', message: `${tag} ressemble à un lien documentaire (schéma PFD) plutôt qu'à un équipement : classe à revoir.`, source_ref: ref });
    if (flags.includes('complement_v7_a_verifier')) r.add({ severity: 'avertissement', code: 'EQUIPEMENT_COMPLEMENT_V7', message: `Équipement ajouté par la v7 (${tag}) : existence et TAG à confirmer sur le terrain.`, source_ref: ref });
  });
  out.push(`insert into _eq select tag_norm, id from public.equipment where site_id = (select id from _site) and status <> 'archive' on conflict do nothing;`);
  r.notes.push('Criticité, tension, courant nominal, heures de marche, jour de ronde, composants et spécifications « par défaut » de la v7 sont des valeurs calculées : elles sont conservées dans data_quality.v7_inferred et ne sont pas reprises comme données réelles.');
  r.notes.push('La v7 complétait aussi la zone (règles sur le TAG) et traduisait la désignation (ES → FR/EN) quand elles manquaient : la localisation et les désignations importées restent à confirmer lors de la revue du référentiel.');

  /** Résout un texte en équipement : TAG exact, sinon clé compacte si elle est unique. */
  const resolveTag = (t: unknown): { sql: string; how: 'exact' | 'compact' | 'none' } => {
    const v = clean(t);
    if (!v) return { sql: 'null', how: 'none' };
    const tn = normTag(v);
    if (assetIdByNorm.has(tn)) return { sql: `(select id from _eq where tag_norm = ${q(tn)})`, how: 'exact' };
    const c = compactIndex.get(compactTag(v));
    if (c && c.length === 1) return { sql: `(select id from _eq where tag_norm = ${q(c[0])})`, how: 'compact' };
    // équipement existant en base (hors export) : rapprochement exact uniquement
    return { sql: `(select id from _eq where tag_norm = ${q(tn)})`, how: 'none' };
  };

  // ---------------------------------------------------------------- Équipes / personnel
  out.push(`create temp table _team (code text primary key, id uuid) on commit drop;`);
  const teamKind = (c: string) => /^GR\d/i.test(c) ? 'shift' : /superv/i.test(c) ? 'supervision' : 'normal';
  const teamCodes = new Set<string>([...(data.teams ?? []), ...(data.staff ?? []).map(s => s.team).filter(Boolean)]);
  for (const c of teamCodes) {
    r.count('teams', 'source');
    out.push(insert('teams', { id: id('team', c), code: c, name: c, kind: teamKind(c) }, '(code) do nothing'));
    r.count('teams', 'created');
  }
  out.push(`insert into _team select code, id from public.teams on conflict do nothing;`);

  out.push(`create temp table _staff (k text primary key, id uuid) on commit drop;`);
  const staffByName = new Map<string, string>();
  (data.staff ?? []).forEach((s, n) => {
    r.count('staff', 'source');
    const ref = String(s.id);
    const sid = id('staff', ref);
    const isValidator = /responsable|superviseur|chef/i.test(String(s.role ?? ''));
    const isExecutor = s.isExecutor === undefined ? !isValidator : Boolean(s.isExecutor);
    out.push(insert('staff', {
      id: sid, full_name: clean(s.name) ?? ref, specialty: clean(s.trade),
      team_id: s.team ? raw(`(select id from _team where code = ${q(s.team)})`) : null,
      shift_group: clean(s.shiftGroup) ?? 'Normal', is_executor: isExecutor, is_validator: isValidator,
      source_system: SOURCE, source_ref: ref,
    }));
    out.push(`insert into _staff select ${q(ref)}, id from public.staff where source_system = '${SOURCE}' and source_ref = ${q(ref)} on conflict do nothing;`);
    staffByName.set(nameKey(s.name), ref);
    keepRow('staff', n, ref, 'creer', 'staff', sid, { ...s, rate: undefined });
    r.count('staff', 'created');
    for (const [i, c] of (s.certs ?? []).entries()) {
      if (!clean(c?.name)) continue;
      r.count('certifications', 'source');
      out.push(insert('certifications', {
        id: id('cert', `${ref}:${i}`), staff_id: raw(`(select id from _staff where k = ${q(ref)})`), name: clean(c.name),
        expires_on: isoDate(c.expiry), source: 'v7_a_verifier',
      }, '(id) do nothing'));
      r.count('certifications', 'created');
    }
  });
  if ((data.staff ?? []).some(s => (s.certs ?? []).length)) r.notes.push('Habilitations reprises avec la source « v7_a_verifier » : aucune n\'est considérée comme vérifiée tant qu\'un responsable ne l\'a pas validée.');
  const staffRef = (name: unknown): string | null => {
    const k = nameKey(name);
    if (!k) return null;
    if (staffByName.has(k)) return staffByName.get(k)!;
    const hits = [...staffByName.entries()].filter(([n]) => n.includes(k) || k.includes(n));
    return hits.length === 1 ? hits[0]![1] : null;
  };

  // ---------------------------------------------------------------- Modèles de gammes
  const tplIds = new Map<string, string>();
  const addTemplate = (code: string, title: string, ops: { d: string; e?: string | null }[], extra: Any, rec: unknown, sheet: string, n: number) => {
    r.count('task_templates', 'source');
    const tid = id('template', code);
    tplIds.set(code, tid);
    out.push(insert('task_templates', {
      id: tid, code: `V7-${code}`, title, content_status: 'a_valider', source_system: SOURCE, source_ref: code, ...extra,
    }));
    ops.forEach((o, i) => out.push(insert('task_template_operations', {
      template_id: raw(`(select id from public.task_templates where source_system = '${SOURCE}' and source_ref = ${q(code)})`),
      seq: i + 1, description: o.d, expected_result: o.e ?? null,
    }, '(template_id, seq) do nothing')));
    keepRow(sheet, n, code, 'creer', 'task_templates', tid, rec);
    r.count('task_templates', 'created');
  };
  (data.checklistModels ?? []).forEach((m, n) => {
    const ops = (m.items ?? []).map((it: Any) => ({ d: clean(it.fr) ?? clean(it.en) ?? clean(it.elem) ?? '—', e: clean(it.en) ? `EN : ${clean(it.en)}` : null }));
    addTemplate(String(m.id), clean(m.name) ?? String(m.id), ops, { equipment_family: clean(m.type), description: clean(m.version) ? `Version v7 : ${clean(m.version)}` : null }, m, 'checklistModels', n);
    if ((m.items ?? []).some((it: Any) => it.safetyLock)) r.add({ severity: 'info', code: 'GAMME_POINT_SECURITE', message: `La gamme ${m.id} contient un point de sécurité (consignation) : le besoin LOTO doit être confirmé à la validation de la gamme.`, source_ref: String(m.id) });
  });
  (data.dailyNormal ?? []).forEach((t, n) => addTemplate(String(t.id), splitFrEn(t.task).fr ?? String(t.id),
    [{ d: clean(t.checks) ?? clean(t.task) ?? '—' }], { frequency: 'quotidienne (équipe Normale)', description: clean(t.note) }, t, 'dailyNormal', n));
  (data.shiftRoutine ?? []).forEach((t, n) => addTemplate(String(t.id), splitFrEn(t.task).fr ?? String(t.id),
    [{ d: clean(t.checks) ?? clean(t.task) ?? '—', e: clean(t.record) ? `À consigner : ${clean(t.record)}` : null }],
    { frequency: `routine ${clean(t.shift) ?? ''}`.trim(), specialty: clean(t.trade), description: clean(t.note) }, t, 'shiftRoutine', n));

  // ---------------------------------------------------------------- Blocs du plan weekly (routines)
  const blockIds = new Set<string>();
  let unmatchedTech = 0;
  (data.weeklyMatrix ?? []).forEach((b, n) => {
    r.count('routine_blocks', 'source');
    const ref = String(b.id ?? `row${n}`);
    const day = Number(b.day);
    if (!Number.isInteger(day) || day < 0 || day > 6) {
      r.count('routine_blocks', 'anomalies');
      r.add({ severity: 'erreur', code: 'BLOC_JOUR_INVALIDE', message: 'Bloc weekly sans jour valide : non importé.', source_ref: ref });
      keepRow('weeklyMatrix', n, ref, 'anomalie', null, null, b);
      return;
    }
    blockIds.add(ref);
    const area = clean(b.area);
    const subs = (b.zones ?? []).map((z: unknown) => clean(z)).filter(Boolean) as string[];
    const subSql = subs.filter(s => area && subCanon.has(subKey(area, s))).map(s => `(select id from _loc where k = ${q('S:' + subKey(area!, s))})`);
    for (const s of subs) if (!area || !subCanon.has(subKey(area, s))) r.add({ severity: 'avertissement', code: 'BLOC_ZONE_INCONNUE', message: `Zone « ${s} » du bloc introuvable dans les zones v7.`, source_ref: ref });
    const techs = (b.techs ?? []).map((t: unknown) => ({ t, ref: staffRef(t) }));
    techs.filter((x: Any) => !x.ref).forEach(() => unmatchedTech++);
    const vRef = staffRef(b.validator);
    const notes = [clean(b.notes), clean(b.warning) ? `Avertissement v7 : ${clean(b.warning)}` : null,
      techs.some((x: Any) => !x.ref) ? `Intervenants v7 non rapprochés : ${techs.filter((x: Any) => !x.ref).map((x: Any) => x.t).join(', ')}` : null]
      .filter(Boolean).join('\n');
    out.push(insert('routine_blocks', {
      id: id('block', ref), title: clean(b.title) ?? ref, kind: b.kind === 'recurring' ? 'recurrent' : 'zone',
      day_index: day, slot: mapSlot(b.slot),
      location_id: area ? raw(`(select id from _loc where k = ${q('Z:' + area)})`) : null,
      sub_location_ids: raw(subSql.length ? `array_remove(array[${subSql.join(',')}]::uuid[], null)` : `'{}'::uuid[]`),
      zones_only: Boolean(b.zonesOnly), tag_pattern: clean(b.tagPattern), explicit_tags: (b.equipTags ?? []).map(String),
      operations: (b.scopes ?? []).map((x: unknown) => clean(x)).filter(Boolean),
      planned_hours: pos(b.hours), specialty: clean(b.trade),
      team_id: b.team ? raw(`(select id from _team where code = ${q(b.team)})`) : null,
      default_staff_ids: raw(techs.filter((x: Any) => x.ref).length
        ? `array_remove(array[${techs.filter((x: Any) => x.ref).map((x: Any) => `(select id from _staff where k = ${q(x.ref)})`).join(',')}]::uuid[], null)`
        : `'{}'::uuid[]`),
      validator_staff_id: vRef ? raw(`(select id from _staff where k = ${q(vRef)})`) : null,
      loto_required: Boolean(b.loto), periodicity: clean(b.periodicity), week_of: isoDate(b.weekOf),
      active: b.active !== false, notes: notes || null, source_system: SOURCE, source_ref: ref,
    }));
    keepRow('weeklyMatrix', n, ref, 'creer', 'routine_blocks', id('block', ref), b);
    r.count('routine_blocks', 'created');
  });
  if (unmatchedTech) r.add({ severity: 'avertissement', code: 'BLOC_INTERVENANT_INCONNU', message: `${unmatchedTech} intervenant(s) cités dans les blocs weekly ne correspondent à aucune fiche personnel : laissés en note, non affectés.` });
  if ((data.weeklyMatrix ?? []).some(b => b.weekTechs && Object.keys(b.weekTechs).length)) r.notes.push('Les affectations nominatives par semaine (weekTechs) de la v7 ne sont pas reprises comme affectations : elles restent consultables dans import_rows. Les nouveaux plans se construisent et se diffusent dans l\'application.');

  // ---------------------------------------------------------------- PM
  const pmIds = new Set<string>();
  (data.pmTasks ?? []).forEach((p, n) => {
    r.count('pm_plans', 'source');
    const ref = String(p.id);
    pmIds.add(ref);
    const isCounter = /compteur|heure/i.test(String(p.periodicityType ?? ''));
    const days = pos(p.intervalDays);
    const eq = resolveTag(p.assetTag);
    if (clean(p.assetTag) && eq.how === 'none') r.add({ severity: 'avertissement', code: 'PM_EQUIPEMENT_INCONNU', message: `PM ${ref} : TAG « ${clean(p.assetTag)} » introuvable dans le référentiel.`, source_ref: ref });
    const periodicity = isCounter ? 'compteur_heures' : days ? 'jours' : 'conditionnelle';
    if (!isCounter && !days) r.add({ severity: 'avertissement', code: 'PM_PERIODICITE', message: `PM ${ref} : périodicité non exploitable, classée « conditionnelle » à préciser.`, source_ref: ref });
    out.push(insert('pm_plans', {
      id: id('pm', ref), title: clean(p.title) ?? ref, equipment_id: raw(eq.sql),
      location_id: clean(p.area) && groupOf.has(clean(p.area)!) ? raw(`(select id from _loc where k = ${q('Z:' + clean(p.area))})`) : null,
      equipment_family: clean(p.equipmentType),
      template_id: p.checklistId && tplIds.has(String(p.checklistId)) ? raw(`(select id from public.task_templates where source_system = '${SOURCE}' and source_ref = ${q(String(p.checklistId))})`) : null,
      periodicity_type: periodicity, interval_days: isCounter ? null : days, hour_interval: isCounter ? pos(p.hourInterval) : null,
      specialty: clean(p.trade), estimated_duration_h: pos(p.duration), loto_required: Boolean(p.loto),
      last_done_on: isoDate(p.lastDone), active: p.active !== false, content_status: 'a_valider',
      source_system: SOURCE, source_ref: ref,
    }));
    (p.scopes ?? []).map((x: unknown) => clean(x)).filter(Boolean).forEach((s: string, i: number) => out.push(insert('pm_tasks', {
      pm_plan_id: raw(`(select id from public.pm_plans where source_system = '${SOURCE}' and source_ref = ${q(ref)})`), seq: i + 1, description: s,
    }, '(pm_plan_id, seq) do nothing')));
    keepRow('pmTasks', n, ref, 'creer', 'pm_plans', id('pm', ref), p);
    r.count('pm_plans', 'created');
  });

  // ---------------------------------------------------------------- OT
  let lotoValidatedIgnored = 0; let permitIgnored = 0; let techNames = 0;
  (data.workorders ?? []).forEach((w, n) => {
    r.count('work_orders', 'source');
    const ref = String(w.id ?? `row${n}`);
    const wid = id('wo', ref);
    const t = mapWoType(w.type);
    if (t.flagged) r.add({ severity: 'info', code: 'OT_TYPE', message: `OT ${ref} : type v7 « ${clean(w.type)} » classé « autre », à requalifier.`, source_ref: ref });
    if (w.lotoValidated) lotoValidatedIgnored++;
    if (w.permitValidated) permitIgnored++;
    const loto = Boolean(w.loto);
    const desc = [
      clean(w.symptom) && `Symptôme : ${clean(w.symptom)}`, clean(w.cause) && `Cause : ${clean(w.cause)}`,
      clean(w.remedy) && `Remède : ${clean(w.remedy)}`, clean(w.followup) && `Suivi : ${clean(w.followup)}`,
    ].filter(Boolean).join('\n');
    out.push(insert('work_orders', {
      id: wid, title: clean(w.title) ?? ref, wo_type: t.type, description: desc || null,
      acceptance_criteria: clean(w.accept), specialty: clean(w.trade), priority: mapPriority(w.priority),
      estimated_duration_h: pos(w.duration), tools: clean(w.materials), prerequisites: clean(w.safety),
      loto_required: loto, loto_status: loto ? 'a_preparer' : 'non_requis',
      permit_required: false, desired_start: isoDate(w.planned),
      status: 'a_completer',
      team_id: w.team ? raw(`(select id from _team where code = ${q(w.team)})`) : null,
      routine_block_id: w.blockId && blockIds.has(String(w.blockId)) ? raw(`(select id from public.routine_blocks where source_system = '${SOURCE}' and source_ref = ${q(String(w.blockId))})`) : null,
      pm_plan_id: w.pmId && pmIds.has(String(w.pmId)) ? raw(`(select id from public.pm_plans where source_system = '${SOURCE}' and source_ref = ${q(String(w.pmId))})`) : null,
      source_system: SOURCE, source_ref: ref,
    }));
    const steps = clean(w.steps);
    if (steps) out.push(insert('work_order_operations', {
      work_order_id: raw(`(select id from public.work_orders where source_system = '${SOURCE}' and source_ref = ${q(ref)})`), seq: 1, description: steps,
    }, '(work_order_id, seq) do nothing'));
    const eq = resolveTag(w.equipment);
    if (clean(w.equipment)) {
      if (eq.how === 'none') r.add({ severity: 'avertissement', code: 'OT_EQUIPEMENT_INCONNU', message: `OT ${ref} : TAG « ${clean(w.equipment)} » introuvable, OT importé sans équipement.`, source_ref: ref });
      out.push(`insert into public.work_order_equipment(work_order_id, equipment_id, is_primary) select w.id, e.id, true from public.work_orders w, (select ${eq.sql} as id) e where w.source_system = '${SOURCE}' and w.source_ref = ${q(ref)} and e.id is not null on conflict do nothing;`);
    }
    if (clean(w.tech)) techNames++;
    out.push(insert('work_order_events', {
      id: id('wo-event', ref), work_order_id: raw(`(select id from public.work_orders where source_system = '${SOURCE}' and source_ref = ${q(ref)})`),
      event_type: 'import', to_status: 'a_completer',
      comment: 'Repris de la GMAO v7 : à compléter, à valider puis à planifier dans la nouvelle application.',
      payload: {
        v7: {
          status: w.status ?? null, planned: w.planned ?? null, shift: w.shift ?? null, slot: w.slot ?? null,
          tech: w.tech ?? null, validator: w.validator ?? null, origin: w.origin ?? null, template: w.template ?? null,
          skill: w.skill ?? null, lotoValidated: w.lotoValidated ?? null, permitValidated: w.permitValidated ?? null,
          partsUsed: w.partsUsed ?? [], laborRate: w.laborRate ?? null, extraCost: w.extraCost ?? null,
        },
      },
    }, '(id) do nothing'));
    keepRow('workorders', n, ref, 'creer', 'work_orders', wid, w);
    r.count('work_orders', 'created');
  });
  if ((data.workorders ?? []).length) {
    r.notes.push('Tous les OT v7 arrivent au statut « à compléter » : ils doivent être relus, rendus précis (opérations, critères), validés puis replanifiés. Aucun technicien n\'est affecté automatiquement.');
    if (lotoValidatedIgnored) r.add({ severity: 'avertissement', code: 'LOTO_NON_REPRIS', message: `${lotoValidatedIgnored} OT portaient « LOTO validé » dans la v7 : cette validation n'est pas reprise (jamais de validation LOTO automatique), elle doit être refaite par une personne habilitée.` });
    if (permitIgnored) r.add({ severity: 'info', code: 'PERMIS_NON_REPRIS', message: `${permitIgnored} OT portaient « permis validé » dans la v7 : non repris, à revalider.` });
    if (techNames) r.add({ severity: 'info', code: 'OT_TECHNICIEN_V7', message: `${techNames} OT citaient un technicien en texte libre : conservé dans l'historique de l'OT, pas d'affectation créée.` });
  }

  // ---------------------------------------------------------------- Historique
  const histSeen = new Map<string, number>();
  const knownStatus = /^(completed|complete|not completed|corrective action required.*|in progress|termin[ée]|en cours|non termin[ée])$/i;
  let badStatus = 0; let unmatchedHist = 0;
  (data.history ?? []).forEach((h, n) => {
    r.count('maintenance_history', 'source');
    const base = `${clean(h.source) ?? clean(h.report) ?? 'sans-source'}#${clean(h.id) ?? n}`;
    const occ = (histSeen.get(base) ?? 0) + 1;
    histSeen.set(base, occ);
    const ref = occ > 1 ? `${base}#${occ}` : base;
    const eq = resolveTag(h.equipment);
    if (eq.how === 'none') unmatchedHist++;
    const st = clean(h.status);
    if (st && !knownStatus.test(st)) badStatus++;
    out.push(insert('maintenance_history', {
      id: id('history', ref), performed_on: isoDate(h.date), shift: clean(h.shift), report_ref: clean(h.report),
      equipment_id: eq.how === 'none' ? null : raw(eq.sql), equipment_text: clean(h.equipment),
      work_type: clean(h.workType), description: clean(h.description), status: st, followup: clean(h.followup),
      prepared_by: clean(h.prepared), supervisor: clean(h.supervisor),
      source_system: SOURCE, source_ref: ref, imported_at: raw('now()'),
    }, '(source_system, source_ref) do nothing'));
    keepRow('history', n, ref, 'creer', 'maintenance_history', id('history', ref), h);
    r.count('maintenance_history', 'created');
  });
  if (unmatchedHist) r.add({ severity: 'info', code: 'HISTORIQUE_SANS_TAG', message: `${unmatchedHist} ligne(s) d'historique ne citent pas un TAG unique reconnu (texte libre, plusieurs équipements) : le texte d'origine est conservé, sans lien équipement.` });
  if (badStatus) r.add({ severity: 'avertissement', code: 'HISTORIQUE_STATUT_INCOHERENT', message: `${badStatus} ligne(s) d'historique ont un « statut » qui ressemble à autre chose (noms, postes) : décalage de colonnes probable dans les rapports d'origine. Valeur conservée telle quelle, à corriger manuellement.` });
  if ([...histSeen.values()].some(v => v > 1)) r.add({ severity: 'info', code: 'HISTORIQUE_REF_DOUBLON', message: 'Certaines lignes d\'historique partagent la même référence (rapport + numéro) : suffixe #2 ajouté, aucune ligne supprimée.' });

  // ---------------------------------------------------------------- Magasin
  if ((data.parts ?? []).length) out.push(insert('stock_locations', { code: 'MAG-V7', name: 'Magasin (repris de la v7)' }, '(code) do nothing'));
  (data.parts ?? []).forEach((p, n) => {
    r.count('inventory_items', 'source');
    const ref = String(p.id);
    const code = clean(p.code) ?? ref;
    out.push(insert('inventory_items', {
      id: id('item', ref), code, name: clean(p.name) ?? code, manufacturer_ref: clean(p.ref), unit: clean(p.unit),
      min_qty: num(p.min), max_qty: num(p.max), unit_price: num(p.price), is_critical: Boolean(p.critical),
      notes: [clean(p.location) && `Emplacement v7 : ${clean(p.location)}`, clean(p.compatible) && `Compatibilité v7 (à vérifier) : ${clean(p.compatible)}`].filter(Boolean).join('\n') || null,
      source_system: SOURCE, source_ref: ref,
    }, '(code) do nothing'));
    const qty = num(p.qty);
    if (qty && qty > 0) out.push(`insert into public.stock_movements(id, item_id, location_id, move_type, quantity, reason, reference) select ${q(id('stock-init', ref))}, i.id, (select id from public.stock_locations where code = 'MAG-V7'), 'ajustement_plus', ${q(qty)}, 'Reprise stock v7 (à vérifier par inventaire)', ${q('v7:' + ref)} from public.inventory_items i where i.code = ${q(code)} and i.source_system = '${SOURCE}' on conflict (id) do nothing;`);
    keepRow('parts', n, ref, 'creer', 'inventory_items', id('item', ref), p);
    r.count('inventory_items', 'created');
  });
  (data.stockMoves ?? []).forEach((m, n) => keepRow('stockMoves', n, `move#${n}`, 'ignorer', null, null, m));
  if ((data.stockMoves ?? []).length) r.notes.push(`Stock : la quantité v7 de chaque article est reprise en un seul mouvement « Reprise stock v7 (à vérifier par inventaire) ». Les ${(data.stockMoves ?? []).length} mouvements v7 ne sont pas rejoués (conservés dans import_rows).`);

  // ---------------------------------------------------------------- Étalonnage
  (data.calibrations ?? []).forEach((c, n) => {
    r.count('calibration_records', 'source');
    const ref = String(c.id);
    const tag = clean(c.tag);
    if (!tag) { r.count('calibration_records', 'anomalies'); keepRow('calibrations', n, ref, 'anomalie', null, null, c); return; }
    const eq = resolveTag(tag);
    const months = num(c.periodicityMonths) ?? num(/(\d+)\s*mois/i.exec(String(c.periodicity ?? ''))?.[1]);
    out.push(insert('calibration_records', {
      id: id('cal', ref), equipment_id: eq.how === 'none' ? null : raw(eq.sql), instrument_tag: tag,
      measured_quantity: clean(c.family), range_text: clean(c.range),
      tolerance_documented: clean(c.tolerance), tolerance_source: clean(c.tolerance) ? 'v7 — non vérifiée (peut être une valeur par défaut)' : null,
      standard_used: clean(c.standard), performed_on: isoDate(c.lastCal), max_error: num(c.maxError),
      result: 'a_valider', periodicity_months: months && months > 0 ? months : null,
      source_system: SOURCE, source_ref: ref,
    }));
    keepRow('calibrations', n, ref, 'creer', 'calibration_records', id('cal', ref), c);
    r.count('calibration_records', 'created');
  });
  if ((data.calibrations ?? []).length) r.add({ severity: 'avertissement', code: 'ETALONNAGE_A_VALIDER', message: 'Étalonnages repris au résultat « à valider » : les tolérances v7 (souvent ±1 %) peuvent être des valeurs par défaut et doivent être confirmées par la documentation constructeur ou la procédure qualité.' });

  // ---------------------------------------------------------------- Journal d'audit v7
  (data.audit ?? []).forEach((a, n) => {
    r.count('audit_logs', 'source');
    const at = parseFrDateTime(a.at);
    out.push(insert('audit_logs', {
      id: id('audit', `${n}:${a.at}:${a.a}`), at: at ? raw(`${q(at)}::timestamp at time zone 'Africa/Casablanca'`) : raw('now()'),
      action: `v7:${clean(a.a) ?? 'action'}`.slice(0, 200), entity: 'gmao_v7', comment: clean(a.d),
      new_values: { user: clean(a.user), role: clean(a.role), snapshot_omitted: Boolean(a.snap) },
    }, '(id) do nothing'));
    r.count('audit_logs', 'created');
  });

  // ---------------------------------------------------------------- Paramètres (jamais en écrasement)
  const s = data.settings ?? {};
  out.push(insert('app_settings', {
    key: 'import.v7.settings',
    value: {
      shiftRotation: data.shiftRotation ?? null, crewNames: s.crewNames ?? null, responsibles: s.responsibles ?? null,
      capacity: s.capacity ?? null, weekStart: s.weekStart ?? null, areaRegister: data.areaRegister ?? [],
    },
    description: 'Paramètres de la GMAO v7, pour comparaison. Les paramètres actifs (planning.rotation, etc.) ne sont pas modifiés par l\'import.',
  }, '(key) do nothing'));
  if (s.logo) r.notes.push('Le logo embarqué dans les paramètres v7 n\'est pas importé (à déposer manuellement si besoin).');
  if ((data.requests ?? []).length) r.add({ severity: 'avertissement', code: 'DI_NON_REPRISES', message: `${(data.requests ?? []).length} demandes d'intervention v7 non reprises par cette version de l'importeur.` });

  // ---------------------------------------------------------------- Clôture
  out.push(...rows);
  for (const i of r.issues) out.push(insert('import_issues', {
    import_id: opts.importId, severity: i.severity, code: i.code, message: i.message, source_ref: i.source_ref ?? null,
  }, 'do nothing'));
  out.push(`update public.imports set status = 'importe', finished_at = now(), summary = ${q({ counts: r.counts, notes: r.notes })} where id = ${q(opts.importId)};`);
  return { sql: out.join('\n') + '\n', report: r };
}
