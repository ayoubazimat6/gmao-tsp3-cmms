/**
 * Scénario de bout en bout via l'API réelle (Auth + PostgREST + RLS) sur la pile locale.
 * Prérequis : `supabase start` puis `supabase db reset` (seed de démonstration fictif).
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Database } from '../../src/types/database';

const URL = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321';
const KEY = process.env.SUPABASE_PUBLISHABLE_KEY ?? 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH';
const PASSWORD = 'Demo-Gmao-2026';

async function login(email: string): Promise<SupabaseClient<Database>> {
  const c = createClient<Database>(URL, KEY, { auth: { persistSession: false } });
  const { error } = await c.auth.signInWithPassword({ email, password: PASSWORD });
  if (error) throw error;
  return c;
}

describe('Scénario complet : équipement → OT → plan → diffusion → exécution → clôture', () => {
  let plan: SupabaseClient<Database>, resp: SupabaseClient<Database>, tech: SupabaseClient<Database>, chef: SupabaseClient<Database>, mag: SupabaseClient<Database>;
  let woId = '', planId = '', itemId = '', assignmentId = '', eqId = '', staffId = '';
  const week = (() => { const d = new Date(); d.setUTCDate(d.getUTCDate() + ((8 - d.getUTCDay()) % 7 || 7) + 21); return d.toISOString().slice(0, 10); })();

  beforeAll(async () => {
    [plan, resp, tech, chef, mag] = await Promise.all(['planificateur@demo.local', 'responsable@demo.local', 'tech1@demo.local', 'chef@demo.local', 'magasin@demo.local'].map(login));
  });

  it('F1 : un visiteur anonyme ne lit aucune donnée', async () => {
    const anon = createClient<Database>(URL, KEY, { auth: { persistSession: false } });
    const { data, error } = await anon.from('equipment').select('id');
    expect(error !== null || (data ?? []).length === 0).toBe(true);
  });

  it('1-2 : le planificateur crée un OT sur un équipement existant', async () => {
    const eq = await plan.from('equipment').select('id').eq('tag', 'DEMO_CV_01').single();
    eqId = eq.data!.id;
    const ins = await plan.from('work_orders').insert({ title: 'Vérifier équipement', wo_type: 'correctif' }).select('id, status').single();
    expect(ins.error).toBeNull();
    woId = ins.data!.id;
    expect(ins.data!.status).toBe('brouillon');
  });

  it('3-4 : un OT vague est bloqué, puis passe une fois précisé', async () => {
    const r1 = await plan.rpc('wo_readiness', { p_wo: woId });
    expect((r1.data as { ready: boolean }).ready).toBe(false);
    await plan.from('work_orders').update({ title: 'Remplacer le contacteur KM1 du départ DEMO_CV_01 au MCC A', specialty: 'Électricité', estimated_duration_h: 2, required_people: 1,
      acceptance_criteria: 'Démarrage du convoyeur sans défaut, intensité stable', prerequisites: 'Aucun', tools: 'Multimètre' }).eq('id', woId);
    await plan.from('work_order_equipment').insert({ work_order_id: woId, equipment_id: eqId, is_primary: true });
    await plan.from('work_order_operations').insert([
      { work_order_id: woId, seq: 1, description: 'Mesurer l’absence de tension au départ KM1 côté MCC' },
      { work_order_id: woId, seq: 2, description: 'Remplacer le contacteur KM1 par une référence identique' }]);
    await plan.from('work_order_parts').insert({ work_order_id: woId, item_id: '00000000-0000-4000-8003-000000000002', quantity: 1 });
    const r2 = await plan.rpc('wo_readiness', { p_wo: woId });
    expect((r2.data as { ready: boolean; blocking: unknown[] }).blocking).toEqual([]);
  });

  it('5 : planification dans un créneau et affectation au technicien', async () => {
    const p = await plan.from('weekly_plans').insert({ site_id: '00000000-0000-4000-8000-000000000001', week_start: week }).select('id').single();
    expect(p.error).toBeNull();
    planId = p.data!.id;
    const it1 = await plan.from('plan_items').insert({ plan_id: planId, work_order_id: woId, day_index: 1, slot: 'NORMAL', planned_hours: 2 }).select('id').single();
    itemId = it1.data!.id;
    const st = await plan.from('staff').select('id').eq('full_name', 'Technicien Démo 1').single();
    staffId = st.data!.id;
    const a = await plan.from('work_order_assignments').insert({ work_order_id: woId, plan_item_id: itemId, staff_id: staffId }).select('id').single();
    expect(a.error).toBeNull();
    assignmentId = a.data!.id;
  });

  it('6 : un plan non validé ne peut pas être diffusé', async () => {
    const r = await plan.rpc('publish_plan', { p_plan: planId });
    expect((r.data as { reason: string }).reason).toBe('not_validated');
  });

  it('7 : le responsable valide et diffuse sans export manuel', async () => {
    const v = await resp.rpc('plan_set_status', { p_plan: planId, p_status: 'valide' });
    expect((v.data as { ok: boolean }).ok).toBe(true);
    const pub = await resp.rpc('publish_plan', { p_plan: planId, p_confirm_warnings: true });
    expect(pub.error).toBeNull();
    expect((pub.data as { ok: boolean; recipients: number }).ok).toBe(true);
    expect((pub.data as { recipients: number }).recipients).toBe(1);
  });

  it('8 : le technicien reçoit le travail et la notification', async () => {
    const mine = await tech.from('work_order_assignments').select('id, work_orders(number)').eq('id', assignmentId);
    expect(mine.data).toHaveLength(1);
    const n = await tech.from('notifications').select('type').eq('type', 'plan_publie');
    expect((n.data ?? []).length).toBeGreaterThan(0);
  });

  it('9 : le responsable voit le travail non consulté / non accepté', async () => {
    const rows = await plan.from('work_order_assignments').select('ack_status').eq('id', assignmentId).single();
    expect(rows.data!.ack_status).toBe('non_consulte');
  });

  it('8bis : accusé de réception historisé', async () => {
    expect((await tech.rpc('mark_assignment_viewed', { p_assignment: assignmentId })).error).toBeNull();
    expect((await tech.rpc('ack_assignment', { p_assignment: assignmentId, p_status: 'accepte' })).error).toBeNull();
    const w = await plan.from('work_orders').select('status').eq('id', woId).single();
    expect(w.data!.status).toBe('pris_en_charge');
  });

  it('10 : exécution, compte rendu et pièce consommée', async () => {
    expect((await tech.rpc('wo_transition', { p_wo: woId, p_to: 'en_cours' })).error).toBeNull();
    const before = await mag.from('v_stock_available').select('on_hand').eq('item_id', '00000000-0000-4000-8003-000000000002').single();
    const rep = await tech.rpc('submit_report', {
      p_wo: woId, p_result: 'realise', p_operations_done: 'KM1 remplacé', p_observations: 'Bornes oxydées', p_diagnosis: 'Usure contacts',
      p_measurements: [{ label: 'Intensité', unit: 'A', before: '0', after: '12.4' }] as never, p_actual_duration_h: 1.75, p_participants: 'Technicien Démo 1',
      p_anomaly: '', p_recommendation: 'Contrôler KM2 au prochain arrêt', p_not_done_reason: '', p_parts: [{ item_id: '00000000-0000-4000-8003-000000000002', quantity: 1 }] as never,
    });
    expect(rep.error).toBeNull();
    const after = await mag.from('v_stock_available').select('on_hand').eq('item_id', '00000000-0000-4000-8003-000000000002').single();
    expect(Number(after.data!.on_hand)).toBe(Number(before.data!.on_hand) - 1);
  });

  it('11 : le technicien ne clôture pas ; le chef d’équipe vérifie et clôture', async () => {
    const t = await tech.rpc('close_work_order', { p_wo: woId, p_accept: true });
    expect(t.error).not.toBeNull();
    const c = await chef.rpc('close_work_order', { p_wo: woId, p_accept: true, p_comment: 'Vérifié sur site' });
    expect(c.error).toBeNull();
    const w = await resp.from('work_orders').select('status').eq('id', woId).single();
    expect(w.data!.status).toBe('cloture');
  });

  it('12-13 : historique de l’équipement et audit à jour', async () => {
    const links = await resp.from('work_order_equipment').select('work_orders(status)').eq('equipment_id', eqId);
    expect(links.data!.some(l => (l.work_orders as { status: string } | null)?.status === 'cloture')).toBe(true);
    const audit = await resp.from('audit_logs').select('action').eq('entity', 'weekly_plans').eq('entity_id', planId);
    expect(audit.data!.map(a => a.action)).toContain('plan_publie');
    const events = await resp.from('work_order_events').select('to_status').eq('work_order_id', woId).not('to_status', 'is', null);
    expect(events.data!.map(e => e.to_status)).toEqual(expect.arrayContaining(['diffuse', 'pris_en_charge', 'en_cours', 'termine_technique', 'cloture']));
  });
});
