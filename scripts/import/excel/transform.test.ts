// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { parseNomenclature, parseSheet, transformExcel, type ExistingEquipment } from './transform';

// Données entièrement fictives (adresses de documentation RFC 5737)
const sheet = {
  name: 'DEMO_NET',
  rows: [
    ['Titre'], [],
    ['TAG', 'Elemento', 'Tipo', 'Descripción', 'Direccion IP', 'MASCARA', 'ElectricalRoom', 'CGBT', 'CCM', 'RED', 'SWITCH', 'PUERTO'],
    ['DEMO_PM_1', 'VAR-100', 'x', 'Demo pump', '192.0.2.10', '255.255.255.0', 'SE-DEMO', 'CG1', 'MCC-1', 'NET1', 'SW1', '3'],
    ['DEMO-PM-1', 'VAR-200', null, 'Doublon', '192.0.2.11', null, null, null, null, null, null, null],
    ['DEMO_FN_9', 'VAR-300', null, 'Absent', '192.0.2.12', null, 'SE-DEMO', null, 'MCC-2', null, null, null],
    ['DEMO_BC_2', 'VAR-400', null, 'Belt', '192.0.2.13', null, 'SE-DEMO', null, 'MCC-9', null, null, null],
    [null, null, null, null, '192.0.2.14'],
  ],
};
const existing: ExistingEquipment[] = [
  { tag_norm: 'DEMO_PM_1', id: '00000000-0000-4000-8000-000000000001', model: null, name_en: null, electrical_room: null, mcc: null, family_code: 'PM', family_label: null },
  { tag_norm: 'DEMO_BC_2', id: '00000000-0000-4000-8000-000000000002', model: 'VAR-400', name_en: 'Belt', electrical_room: 'SE-DEMO', mcc: 'MCC-1', family_code: 'BU', family_label: null },
];
const csv = [',BOMBA DEMO,XX,PD,,,,,,,,,,,,,,,BOMBA,PM', ',,,,,,,,,,,,,,,,,,QUEMADOR,BU', ',,,,,,,,,,,,,,,,,,BUNKER,BU'].join('\n');
const opts = { siteCode: 'DEMO', createMissing: false, fileName: 'x.xlsx', fileSha256: 'abc', importId: null };

describe('import Excel', () => {
  it('ne lit pas les colonnes réseau', () => {
    const p = parseSheet(sheet);
    expect(p.rows).toHaveLength(4);
    expect(JSON.stringify(p.rows)).not.toContain('192.0.2');
    expect(p.excluded).toEqual(expect.arrayContaining(['DIRECCION IP', 'MASCARA', 'SWITCH', 'PUERTO', 'RED']));
  });
  it('enrichit les champs vides sans écraser et signale les différences', () => {
    const { sql, report, stats } = transformExcel([sheet], existing, parseNomenclature(csv), opts);
    expect(sql).not.toContain('192.0.2');
    expect(JSON.stringify(report)).not.toContain('192.0.2');
    expect(stats).toMatchObject({ enriched: 1, conflicts: 1, missing: 1, created: 0 });
    expect(sql).toContain("model = coalesce(nullif(model, ''), 'VAR-100')");
    expect(sql).not.toContain("'MCC-9'");
    expect(report.issues.map(i => i.code)).toEqual(expect.arrayContaining(['TAG_DOUBLON_CLASSEUR', 'VALEUR_DIFFERENTE', 'TAG_ABSENT_REFERENTIEL']));
  });
  it('n\'utilise pas un code de nomenclature ambigu', () => {
    const n = parseNomenclature(csv);
    expect(n.labels.get('PD')).toBe('BOMBA DEMO');
    expect(n.labels.has('BU')).toBe(false);
    const { sql } = transformExcel([], existing, n, opts);
    expect(sql).toContain('BOMBA (nomenclature ISA, ES)');
    expect(sql).not.toContain('QUEMADOR');
  });
  it('ne crée un TAG absent qu\'avec l\'option explicite, marqué à vérifier', () => {
    const { sql, stats } = transformExcel([sheet], existing, null, { ...opts, createMissing: true });
    expect(stats.created).toBe(1);
    expect(sql).toContain('cree_depuis_liste_reseau_a_verifier');
  });
});
