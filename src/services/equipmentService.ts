import { supabase, type Inserts, type Tables } from '@/lib/supabase';
import type { Database } from '@/types/database';
import { unwrap } from '@/lib/errors';

export type Equipment = Tables<'equipment'>;
export type Location = Tables<'locations'>;

export const equipmentService = {
  async search(q: string, opts: { locationId?: string | null; includeArchived?: boolean; limit?: number } = {}) {
    let req = supabase.from('equipment')
      .select('id, tag, name_fr, name_en, family_code, equipment_class, status, criticality, location_id, locations(name, code)')
      .order('tag').limit(opts.limit ?? 200);
    if (q.trim()) {
      const s = q.trim().replace(/[%,()]/g, ' ');
      req = req.or(`tag.ilike.%${s}%,name_fr.ilike.%${s}%,name_en.ilike.%${s}%,family_code.ilike.%${s}%`);
    }
    if (opts.locationId) req = req.eq('location_id', opts.locationId);
    if (!opts.includeArchived) req = req.not('status', 'in', '(archive,declasse)');
    return unwrap(await req);
  },
  async get(id: string) {
    return unwrap(await supabase.from('equipment').select('*, locations(id, name, code, parent_id)').eq('id', id).single());
  },
  async create(row: Inserts<'equipment'>) {
    return unwrap(await supabase.from('equipment').insert(row).select().single());
  },
  async update(id: string, expectedVersion: number, patch: Database['public']['Tables']['equipment']['Update']) {
    const res = await supabase.from('equipment').update(patch).eq('id', id).eq('version', expectedVersion).select();
    const rows = unwrap(res);
    if (!rows.length) throw new Error('Cet équipement a été modifié entre-temps (ou vous n’avez pas le droit). Rechargez la fiche.');
    return rows[0]!;
  },
  async duplicates(tag: string, name?: string, excludeId?: string) {
    return unwrap(await supabase.rpc('find_equipment_duplicates', { p_tag: tag, p_name: name ?? undefined, p_exclude: excludeId ?? undefined }));
  },
  async dependencies(id: string) {
    return unwrap(await supabase.rpc('equipment_dependencies', { p_id: id })) as Record<string, number>;
  },
  async setStatus(id: string, status: Tables<'equipment'>['status'], reason: string) {
    unwrap(await supabase.rpc('archive_equipment', { p_id: id, p_status: status, p_reason: reason }));
  },
  async locations() {
    return unwrap(await supabase.from('locations').select('*').is('archived_at', null).order('name'));
  },
  async sites() {
    return unwrap(await supabase.from('sites').select('*').is('archived_at', null).order('code'));
  },
  async relations(id: string) {
    return unwrap(await supabase.from('equipment_relations')
      .select('id, relation, source, validated_at, from_id, to_id, from:equipment!equipment_relations_from_id_fkey(id, tag, name_fr), to:equipment!equipment_relations_to_id_fkey(id, tag, name_fr)')
      .or(`from_id.eq.${id},to_id.eq.${id}`).is('archived_at', null));
  },
  async addRelation(row: Inserts<'equipment_relations'>) {
    return unwrap(await supabase.from('equipment_relations').insert({ ...row, source: row.source ?? 'saisie' }).select().single());
  },
  async workOrders(id: string) {
    return unwrap(await supabase.from('work_order_equipment')
      .select('work_orders(id, number, title, status, wo_type, created_at)').eq('equipment_id', id).limit(100));
  },
  async history(id: string) {
    return unwrap(await supabase.from('maintenance_history').select('*').eq('equipment_id', id).order('performed_on', { ascending: false }).limit(200));
  },
  async children(id: string) {
    return unwrap(await supabase.from('equipment').select('id, tag, name_fr, status').eq('parent_id', id).order('tag'));
  },
};
