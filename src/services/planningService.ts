import { supabase, type Enums, type Tables } from '@/lib/supabase';
import { unwrap, unwrapMaybe } from '@/lib/errors';

export type Plan = Tables<'weekly_plans'>;
export interface CheckIssue { code: string; msg: string; item_id?: string; wo?: string; cat?: string }
export interface PlanCheck { ok: boolean; blocking: CheckIssue[]; warnings: CheckIssue[]; infos: CheckIssue[]; checked_at: string }
export interface PublishResult { ok: boolean; reason?: 'not_validated' | 'blocking' | 'confirm_warnings'; msg?: string; version?: number; recipients?: number; check?: PlanCheck }

export const planningService = {
  async list() {
    return unwrap(await supabase.from('weekly_plans').select('*').order('week_start', { ascending: false }).limit(60));
  },
  async getOrCreate(siteId: string, weekStart: string) {
    const existing = unwrapMaybe(await supabase.from('weekly_plans').select('*').eq('site_id', siteId).eq('week_start', weekStart).maybeSingle());
    if (existing) return existing;
    const deadline = new Date(weekStart + 'T00:00:00');
    deadline.setHours(deadline.getHours() - 48);
    return unwrap(await supabase.from('weekly_plans').insert({ site_id: siteId, week_start: weekStart, publish_deadline: deadline.toISOString() }).select().single());
  },
  async get(id: string) {
    return unwrap(await supabase.from('weekly_plans').select('*').eq('id', id).single());
  },
  async items(planId: string) {
    return unwrap(await supabase.from('plan_items').select(`id, day_index, slot, planned_hours, team_id, notes, sort, version, work_order_id,
      teams(name), work_orders(id, number, title, status, priority, wo_type, estimated_duration_h, loto_required, loto_status, specialty,
        work_order_equipment(equipment(tag))),
      work_order_assignments(id, staff_id, ack_status, viewed_at, acked_at, staff(full_name))`).eq('plan_id', planId).order('sort'));
  },
  async addItem(planId: string, workOrderId: string, day: number, slot: Enums<'slot_code'>, hours?: number | null, teamId?: string | null) {
    return unwrap(await supabase.from('plan_items').insert({ plan_id: planId, work_order_id: workOrderId, day_index: day, slot, planned_hours: hours ?? null, team_id: teamId ?? null }).select().single());
  },
  async moveItem(id: string, day: number, slot: Enums<'slot_code'>) {
    unwrap(await supabase.from('plan_items').update({ day_index: day, slot }).eq('id', id));
  },
  async updateItem(id: string, patch: { planned_hours?: number | null; team_id?: string | null; notes?: string | null }) {
    unwrap(await supabase.from('plan_items').update(patch).eq('id', id));
  },
  async removeItem(id: string) {
    unwrap(await supabase.from('plan_items').delete().eq('id', id));
  },
  async setAssignees(item: { id: string; work_order_id: string }, staffIds: string[], current: { id: string; staff_id: string | null }[]) {
    const remove = current.filter(a => a.staff_id && !staffIds.includes(a.staff_id)).map(a => a.id);
    const add = staffIds.filter(s => !current.some(a => a.staff_id === s));
    if (remove.length) unwrap(await supabase.from('work_order_assignments').delete().in('id', remove));
    if (add.length) unwrap(await supabase.from('work_order_assignments').insert(add.map(s => ({ work_order_id: item.work_order_id, plan_item_id: item.id, staff_id: s }))));
  },
  async check(planId: string) {
    return unwrap(await supabase.rpc('plan_check', { p_plan: planId })) as unknown as PlanCheck;
  },
  async setStatus(planId: string, status: Enums<'plan_status'>, comment?: string) {
    return unwrap(await supabase.rpc('plan_set_status', { p_plan: planId, p_status: status, p_comment: comment ?? undefined })) as unknown as { ok: boolean; reason?: string; check?: PlanCheck };
  },
  async publish(planId: string, confirmWarnings = false) {
    return unwrap(await supabase.rpc('publish_plan', { p_plan: planId, p_confirm_warnings: confirmWarnings })) as unknown as PublishResult;
  },
  async versions(planId: string) {
    return unwrap(await supabase.from('plan_versions').select('id, version_no, published_at, superseded_at, published_by, snapshot, plan_recipients(staff_id, items_count, notified_at, first_viewed_at, staff(full_name))').eq('plan_id', planId).order('version_no', { ascending: false }));
  },
  /** OT candidats à planifier */
  async candidates() {
    return unwrap(await supabase.from('work_orders').select('id, number, title, status, priority, wo_type, estimated_duration_h, specialty')
      .in('status', ['brouillon', 'a_completer', 'pret_a_valider', 'valide', 'a_diffuser', 'reporte']).is('archived_at', null).order('priority').limit(300));
  },
  async staff() {
    return unwrap(await supabase.from('staff').select('id, full_name, team_id, shift_group, is_executor, daily_capacity_h, status').is('archived_at', null).eq('status', 'actif').order('full_name'));
  },
  async teams() {
    return unwrap(await supabase.from('teams').select('id, code, name, kind').is('archived_at', null).order('code'));
  },
};
