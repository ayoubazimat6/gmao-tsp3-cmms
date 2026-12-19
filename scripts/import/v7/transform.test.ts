// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { mapPriority, mapSlot, mapWoType, parseFrDateTime, splitFrEn, transformV7, type V7Export } from './transform';
import { normTag, uuidv5 } from '../lib/common';

// Données entièrement fictives
const fixture: V7Export = {
  teams: ['EQ-A'],
  areas: [{ code: 'DEMO', name: 'Zone démo', subareas: ['Atelier 1', 'Atelier1', 'atelier 1'] }],
  assets: [
    { id: 'A-1', tag: 'DEMO_PM_1', area: 'D', areaGroup: 'DEMO', zone: 'Atelier 1', class: 'Equipment', state: 'En service', name: 'Pompe démo / Demo pump', criticality: 'A', hoursRun: 1234, voltage: '400V', specs: { manufacturer: 'X' }, power: 7.5, components: [{}] },
    { id: 'A-2', tag: 'DEMO-PM-1', area: 'D', areaGroup: 'DEMO', zone: 'Atelier 1', class: 'Equipment', state: 'En service', name: 'Doublon' },
    { id: 'A-1', tag: 'DEMO_FN_2', area: 'D', areaGroup: 'DEMO', zone: 'Nouvelle', class: 'Instrumentation', state: 'En réserve', name: 'Ventilateur' },
    { id: 'A-3', tag: '', name: 'Sans tag' },
  ],
  staff: [{ id: 'S-1', name: 'Agent Démo', role: 'Technicien', team: 'EQ-A', shiftGroup: 'A', isExecutor: true, certs: [{ name: 'Habilitation démo', expiry: '2030-01-01' }] }],
  workorders: [{ id: 'W-1', equipment: 'DEMO_PM_1', type: 'Sécurité / Safety', title: 'Contrôle démo', priority: 'Haute / High', loto: true, lotoValidated: true, status: 'Planifié / Planned', steps: 'Faire X', tech: 'Agent Démo' }],
  history: [
    { source: 'R1', id: '01', date: '2026-01-02', equipment: 'DEMO PM 1', status: 'Completed' },
    { source: 'R1', id: '01', date: '2026-01-02', equipment: 'texte libre', status: 'Agent + Agent' },
  ],
  calibrations: [{ id: 'C-1', tag: 'DEMO_PM_1', tolerance: '±1 %', result: 'Conforme', periodicity: '12 mois' }],
  audit: [{ a: 'Action', at: '01/02/2026 10:00:00', snap: { big: true } }],
};
const run = () => transformV7(fixture, { siteCode: 'DEMO', siteName: 'Démo', fileName: 'x.json', fileSha256: 'abc', importId: uuidv5('test') });

describe('helpers', () => {
  it('sépare FR / EN', () => {
    expect(splitFrEn('Pompe / Pump')).toEqual({ fr: 'Pompe', en: 'Pump' });
    expect(splitFrEn('Pompe seule')).toEqual({ fr: 'Pompe seule', en: null });
  });
  it('mappe types, priorités, postes et dates', () => {
    expect(mapWoType('Préventif / Preventive')).toEqual({ type: 'preventif', flagged: false });
    expect(mapWoType('Sécurité / Safety').flagged).toBe(true);
    expect(mapPriority('Haute / High')).toBe('P2');
    expect(mapPriority('Normale / Normal')).toBe('P3');
    expect(mapSlot('Poste 3')).toBe('S3');
    expect(mapSlot('NORMAL')).toBe('NORMAL');
    expect(parseFrDateTime('19/12/2026 17:59:20')).toBe('2026-12-19T17:59:20');
  });
  it('UUID v5 déterministe et normalisation de TAG', () => {
    expect(uuidv5('a')).toBe(uuidv5('a'));
    expect(uuidv5('a')).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(normTag(' g-bc.34 ')).toBe('G_BC_34');
  });
});

describe('transformV7', () => {
  const { sql, report } = run();
  const codes = report.issues.map(i => i.code);

  it('est déterministe (même entrée → même SQL)', () => { expect(run().sql).toBe(sql); });
  it('n\'importe pas un TAG en double ni un équipement sans TAG', () => {
    expect(codes).toContain('TAG_DOUBLON');
    expect(codes).toContain('TAG_MANQUANT');
    expect(report.counts.equipment).toMatchObject({ source: 4, created: 2, anomalies: 2 });
  });
  it('importe sous une référence distincte un identifiant source réutilisé', () => {
    expect(codes).toContain('ID_SOURCE_DOUBLON');
    expect(sql).toContain("'A-1#DEMO_FN_2'");
  });
  it('range les valeurs calculées par la v7 dans data_quality, pas dans les colonnes réelles', () => {
    const eq = sql.split('\n').find(l => l.startsWith('insert into public.equipment(') && l.includes("'A-1'"))!;
    expect(eq).toContain('v7_inferred');
    expect(eq).toMatch(/"criticality":"A"/);
    expect(eq).not.toMatch(/criticality, /); // pas de colonne criticality renseignée
    expect(eq).not.toContain('voltage,');
  });
  it('ne fusionne pas les sous-zones voisines mais les signale', () => {
    expect(codes).toContain('SOUS_ZONE_QUASI_DOUBLON');
    expect(codes).toContain('SOUS_ZONE_CASSE');
    expect(codes).toContain('SOUS_ZONE_AJOUTEE');
  });
  it('OT : statut à compléter, LOTO jamais validé automatiquement, aucune affectation', () => {
    const wo = sql.split('\n').find(l => l.startsWith('insert into public.work_orders('))!;
    expect(wo).toContain("'a_completer'");
    expect(wo).toContain("'a_preparer'");
    expect(wo).not.toContain("'valide'");
    expect(sql).not.toContain('work_order_assignments');
    expect(codes).toContain('LOTO_NON_REPRIS');
  });
  it('historique : références dupliquées suffixées, statut incohérent signalé', () => {
    expect(sql).toContain("'R1#01#2'");
    expect(codes).toContain('HISTORIQUE_STATUT_INCOHERENT');
  });
  it('étalonnage et habilitations restent à valider', () => {
    expect(sql).toMatch(/insert into public\.calibration_records\(.*'a_valider'/);
    expect(sql).toContain("'v7_a_verifier'");
  });
  it('ne modifie jamais les paramètres actifs', () => {
    expect(sql).toContain("'import.v7.settings'");
    expect(sql).not.toMatch(/'planning\.rotation'/);
  });
});
