import { supabase, type Enums, type Inserts, type Tables } from '@/lib/supabase';
import { unwrap } from '@/lib/errors';
import type { Readiness } from '@/lib/readiness';

export type WorkOrder = Tables<'work_orders'>;
export type WoStatus = Enums<'wo_status'>;

export interface WoDraft {
  wo: Partial<Inserts<'work_orders'>> & { title: string; wo_type: Enums<'wo_type'> };
  operations: { id?: string; description: string; expected_result?: string | null }[];
  equipmentIds: string[];
  parts: { item_id: string; quantity: number }[];
}

export const workOrderService = {
  async list(filter: { status?: string[]; q?: string; limit?: number } = {}) {
    let req = supabase.from('work_orders')
      .select('id, number, title, wo_type, status, priority, specialty, desired_start, due_at, team_id, loto_required, loto_status, updated_at, teams(name), work_order_equipment(equipment(tag))')
      .is('archived_at', null).order('updated_at', { ascending: false }).limit(filter.limit ?? 300);
    if (filter.status?.length) req = req.in('status', filter.status as WoStatus[]);
    if (filter.q?.trim()) { const s = filter.q.trim().replace(/[%,()]/g, ' '); req = req.or(`number.ilike.%${s}%,title.ilike.%${s}%`); }
    return unwrap(await req);
  },
  async get(id: string) {
    return unwrap(await supabase.from('work_orders').select(`*, teams(id, name),
      work_order_operations(id, seq, description, expected_result, done, done_at),
      work_order_equipment(is_primary, equipment(id, tag, name_fr, status, location_id)),
      work_order_parts(id, quantity, free_text, item_id, inventory_items(code, name, unit)),
      work_order_assignments(id, staff_id, team_id, ack_status, viewed_at, acked_at, ack_comment, plan_item_id, staff(full_name), teams(name)),
      work_order_reports(*), work_order_events(id, event_type, from_status, to_status, comment, payload, created_at, resolved_at, actor_id)`)
      .eq('id', id).single());
  },
  async readiness(id: string): Promise<Readiness & { infos: { msg: string }[] }> {
    return unwrap(await supabase.rpc('wo_readiness', { p_wo: id })) as unknown as Readiness & { infos: { msg: string }[] };
  },
  /** Création / mise à jour d'un OT avec ses opérations, équipements et pièces. */
  async save(draft: WoDraft, existing?: { id: string; version: number }) {
    let id = existing?.id;
    if (existing) {
      const rows = unwrap(await supabase.from('work_orders').update(draft.wo).eq('id', existing.id).eq('version', existing.version).select('id'));
      if (!rows.length) throw new Error('OT modifié entre-temps par un autre utilisateur : rechargez avant d’enregistrer.');
    } else {
      id = unwrap(await supabase.from('work_orders').insert(draft.wo as Inserts<'work_orders'>).select('id').single()).id;
    }
    const woId = id!;
    // opérations : remplacement ordonné (historisé par l'audit)
    unwrap(await supabase.from('work_order_operations').delete().eq('work_order_id', woId).eq('done', false));
    const ops = draft.operations.map(o => ({ ...o, description: o.description.trim() })).filter(o => o.description);
    if (ops.length) {
      unwrap(await supabase.from('work_order_operations').insert(ops.map((o, i) => ({ work_order_id: woId, seq: i + 1, description: o.description, expected_result: o.expected_result ?? null }))));
    }
    const current = unwrap(await supabase.from('work_order_equipment').select('equipment_id').eq('work_order_id', woId)).map(r => r.equipment_id);
    const toRemove = current.filter(x => !draft.equipmentIds.includes(x));
    const toAdd = draft.equipmentIds.filter(x => !current.includes(x));
    if (toRemove.length) unwrap(await supabase.from('work_order_equipment').delete().eq('work_order_id', woId).in('equipment_id', toRemove));
    if (toAdd.length) unwrap(await supabase.from('work_order_equipment').insert(toAdd.map((e) => ({ work_order_id: woId, equipment_id: e, is_primary: draft.equipmentIds[0] === e }))));
    unwrap(await supabase.from('work_order_parts').delete().eq('work_order_id', woId));
    if (draft.parts.length) unwrap(await supabase.from('work_order_parts').insert(draft.parts.map(p => ({ work_order_id: woId, item_id: p.item_id, quantity: p.quantity }))));
    return woId;
  },
  async transition(id: string, to: WoStatus, comment?: string) {
    unwrap(await supabase.rpc('wo_transition', { p_wo: id, p_to: to, p_comment: comment ?? undefined }));
  },
  async validateLoto(id: string, reference: string, comment?: string) {
    unwrap(await supabase.rpc('validate_loto', { p_wo: id, p_reference: reference, p_comment: comment ?? undefined }));
  },
  async validatePermit(id: string, reference: string) {
    unwrap(await supabase.rpc('validate_permit', { p_wo: id, p_reference: reference }));
  },
  async close(id: string, accept: boolean, comment?: string) {
    unwrap(await supabase.rpc('close_work_order', { p_wo: id, p_accept: accept, p_comment: comment ?? undefined }));
  },
  async comment(id: string, comment: string, type: 'comment' | 'part_request' | 'measurement' = 'comment', clientOpId?: string, payload?: unknown) {
    return unwrap(await supabase.rpc('add_wo_comment', { p_wo: id, p_comment: comment, p_type: type, p_client_op_id: clientOpId, p_payload: (payload ?? undefined) as never }));
  },
  async answerClarification(eventId: string, answer: string) {
    unwrap(await supabase.rpc('answer_clarification', { p_event: eventId, p_answer: answer }));
  },
  async templates() {
    return unwrap(await supabase.from('task_templates').select('id, code, title, wo_type, specialty, equipment_family, content_status, estimated_duration_h').is('archived_at', null).order('title'));
  },
  async fromTemplate(templateId: string, equipmentIds: string[]) {
    return unwrap(await supabase.rpc('create_wo_from_template', { p_template: templateId, p_equipment: equipmentIds })) as string;
  },
  async events(id: string) {
    return unwrap(await supabase.from('work_order_events').select('*').eq('work_order_id', id).order('created_at'));
  },
};

export const workRequestService = {
  async list() {
    return unwrap(await supabase.from('work_requests').select('*, equipment(tag, name_fr)').order('created_at', { ascending: false }).limit(300));
  },
  async create(row: { title: string; description?: string; equipment_id?: string | null; priority: Enums<'wo_priority'>; requested_by: string }) {
    return unwrap(await supabase.from('work_requests').insert(row).select().single());
  },
  async reject(id: string, reason: string) {
    unwrap(await supabase.from('work_requests').update({ status: 'rejetee', reject_reason: reason }).eq('id', id));
  },
  async convert(id: string, type: Enums<'wo_type'>) {
    return unwrap(await supabase.rpc('convert_request_to_wo', { p_request: id, p_wo_type: type })) as string;
  },
};
