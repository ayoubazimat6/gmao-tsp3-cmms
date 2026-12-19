import { supabase, type Enums } from '@/lib/supabase';
import { unwrap } from '@/lib/errors';
import { cacheGet, cacheSet } from '@/lib/offline';

export interface ReportInput {
  result: Enums<'report_result'>; operations_done: string; observations: string; diagnosis: string;
  measurements: { label: string; unit: string; before: string; after: string }[];
  actual_duration_h: number | null; participants: string; anomaly: string; recommendation: string; not_done_reason: string;
  parts: { item_id: string; quantity: number }[]; done_operations: string[];
}

export const technicianService = {
  /** Mes affectations (RLS : uniquement les travaux diffusés ou affectés directement). Mises en cache pour le hors-ligne. */
  async myAssignments(staffId: string) {
    try {
      const data = unwrap(await supabase.from('work_order_assignments').select(`id, ack_status, viewed_at, acked_at, ack_comment, plan_item_id,
        plan_items(day_index, slot, planned_hours, weekly_plans(week_start)),
        work_orders(id, number, title, status, priority, wo_type, loto_required, loto_status, loto_reference, due_at,
          work_order_equipment(equipment(tag, name_fr, location_desc, locations(name))))`)
        .eq('staff_id', staffId).order('assigned_at', { ascending: false }).limit(200));
      await cacheSet('my-assignments:' + staffId, data);
      return { data, fromCache: false as const, at: new Date().toISOString() };
    } catch (e) {
      const c = await cacheGet<unknown>('my-assignments:' + staffId);
      if (c) return { data: c.value as never, fromCache: true as const, at: c.at };
      throw e;
    }
  },
  async markViewed(assignmentId: string) { unwrap(await supabase.rpc('mark_assignment_viewed', { p_assignment: assignmentId })); },
  async ack(assignmentId: string, status: Enums<'ack_status'>, comment?: string) {
    unwrap(await supabase.rpc('ack_assignment', { p_assignment: assignmentId, p_status: status, p_comment: comment ?? undefined }));
  },
  async submitReport(woId: string, r: ReportInput) {
    return unwrap(await supabase.rpc('submit_report', {
      p_wo: woId, p_result: r.result, p_operations_done: r.operations_done, p_observations: r.observations, p_diagnosis: r.diagnosis,
      p_measurements: r.measurements as never, p_actual_duration_h: r.actual_duration_h as number, p_participants: r.participants,
      p_anomaly: r.anomaly, p_recommendation: r.recommendation, p_not_done_reason: r.not_done_reason,
      p_parts: r.parts as never, p_done_operations: r.done_operations,
    }));
  },
  async stockItems() {
    return unwrap(await supabase.from('v_stock_available').select('item_id, code, name, unit, available').order('code'));
  },
};
