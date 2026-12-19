import { supabase } from '@/lib/supabase';
import { unwrap } from '@/lib/errors';

export const notificationService = {
  async list() {
    return unwrap(await supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(100));
  },
  async unreadCount() {
    const { count, error } = await supabase.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null);
    if (error) throw error;
    return count ?? 0;
  },
  async markRead(ids?: string[]) { unwrap(await supabase.rpc('mark_notifications_read', { p_ids: ids })); },
};

export const dashboardService = {
  async pending() { return unwrap(await supabase.rpc('pending_actions')); },
  async woCounts() {
    const rows = unwrap(await supabase.from('work_orders').select('status, wo_type').is('archived_at', null).limit(5000));
    const by: Record<string, number> = {};
    const byType: Record<string, number> = {};
    rows.forEach(r => { by[r.status] = (by[r.status] ?? 0) + 1; byType[r.wo_type] = (byType[r.wo_type] ?? 0) + 1; });
    return { total: rows.length, byStatus: by, byType };
  },
  async lowStock() {
    return unwrap(await supabase.from('v_stock_available').select('*').limit(500)).filter(r => r.reorder_point != null && (r.on_hand ?? 0) <= r.reorder_point);
  },
};

export const inventoryService = {
  async stock() { return unwrap(await supabase.from('v_stock_available').select('*').order('code')); },
  async movements(itemId?: string) {
    let q = supabase.from('stock_movements').select('*, inventory_items(code, name), work_orders(number)').order('moved_at', { ascending: false }).limit(200);
    if (itemId) q = q.eq('item_id', itemId);
    return unwrap(await q);
  },
  async move(itemId: string, type: 'reception' | 'entree' | 'sortie' | 'retour' | 'ajustement_plus' | 'ajustement_moins' | 'rebut', qty: number, reason: string, reference?: string) {
    return unwrap(await supabase.rpc('record_stock_movement', { p_item: itemId, p_type: type, p_qty: qty, p_reason: reason, p_reference: reference }));
  },
  async createItem(row: { code: string; name: string; unit: string; category?: string; min_qty?: number | null; reorder_point?: number | null; is_critical?: boolean }) {
    return unwrap(await supabase.from('inventory_items').insert(row).select().single());
  },
};

export const adminService = {
  async users() {
    return unwrap(await supabase.from('profiles').select('id, email, full_name, is_active, last_seen_at, user_roles(id, role_code, scope_team_id)').order('email'));
  },
  async roles() { return unwrap(await supabase.from('roles').select('*').order('sort')); },
  async grant(userId: string, role: string, scopeTeamId?: string | null) {
    unwrap(await supabase.from('user_roles').insert({ user_id: userId, role_code: role, scope_team_id: scopeTeamId ?? null }));
  },
  async revoke(userRoleId: string) { unwrap(await supabase.from('user_roles').delete().eq('id', userRoleId)); },
  async setActive(userId: string, active: boolean) {
    unwrap(await supabase.from('profiles').update({ is_active: active, deactivated_at: active ? null : new Date().toISOString() }).eq('id', userId));
  },
  /** Invitation : Edge Function (clé service côté serveur uniquement) */
  async invite(email: string, fullName: string, role: string) {
    const { data, error } = await supabase.functions.invoke('admin-invite-user', { body: { email, full_name: fullName, role } });
    if (error) throw error;
    return data as { user_id: string };
  },
  async staff() {
    return unwrap(await supabase.from('staff').select('*, teams(name)').order('full_name'));
  },
  async upsertStaff(row: { id?: string; full_name: string; team_id?: string | null; specialty?: string | null; shift_group: string; is_executor: boolean; is_validator: boolean; profile_id?: string | null; daily_capacity_h: number }) {
    return unwrap(await supabase.from('staff').upsert(row).select().single());
  },
  async audit(limit = 200) {
    return unwrap(await supabase.from('audit_logs').select('*').order('at', { ascending: false }).limit(limit));
  },
};
