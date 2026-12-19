import { describe, expect, it } from 'vitest';
import { draftReadiness, isVagueText } from './readiness';

describe('isVagueText', () => {
  it.each(['vérifier', 'Maintenance', 'contrôler équipement', 'réparer', 'inspection générale', 'netoyage', '', 'Vérifier équipement'])(
    'considère « %s » comme vague', t => expect(isVagueText(t)).toBe(true));
  it.each([
    'Remplacer le fusible F2 du coffret local X_BC_1',
    'Mesurer la tension aval du fusible F2 au coffret local',
    'Resserrer les bornes puissance au couple de la notice',
  ])('accepte « %s »', t => expect(isVagueText(t)).toBe(false));
});

describe('draftReadiness', () => {
  const ok = {
    title: 'Remplacer le fusible F2 du coffret local X_BC_1', wo_type: 'correctif', equipmentCount: 1,
    operations: ['Mesurer la tension aval du fusible F2 au coffret local', 'Remplacer le fusible F2 par un calibre identique'],
    acceptance_criteria: 'Moteur redémarre sans alarme', estimated_duration_h: 2, specialty: 'Électricité', required_people: 1, prerequisites: 'Aucun',
  };
  it('tâche documentée prête', () => expect(draftReadiness(ok).ready).toBe(true));
  it('tâche vague bloquée', () => {
    const r = draftReadiness({ ...ok, title: 'Vérifier équipement', operations: ['vérifier'] });
    expect(r.ready).toBe(false);
    expect(r.blocking.map(b => b.code)).toEqual(expect.arrayContaining(['title_vague', 'vague_operations']));
  });
  it('équipement manquant bloquant pour un correctif', () =>
    expect(draftReadiness({ ...ok, equipmentCount: 0 }).blocking.map(b => b.code)).toContain('no_equipment'));
  it('amélioration sans équipement mais avec périmètre justifié', () =>
    expect(draftReadiness({ ...ok, wo_type: 'amelioration', equipmentCount: 0, scope_justification: 'Réseau éclairage bâtiment' }).ready).toBe(true));
  it('LOTO non validé bloquant', () =>
    expect(draftReadiness({ ...ok, loto_required: true, loto_status: 'a_preparer' }).blocking.map(b => b.code)).toContain('loto_not_validated'));
});
