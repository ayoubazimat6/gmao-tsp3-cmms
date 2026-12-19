import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { adminService } from '@/services/miscService';
import { planningService } from '@/services/planningService';
import { useAuth } from '@/app/AuthProvider';
import { Button, Card, Field, Loading, Modal, PageHeader, useToast } from '@/components/ui';
import { userMessage } from '@/lib/errors';

type Staff = Awaited<ReturnType<typeof adminService.staff>>[number];

export function StaffPage() {
  const { can } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const staff = useQuery({ queryKey: ['staff-all'], queryFn: adminService.staff });
  const teams = useQuery({ queryKey: ['teams'], queryFn: planningService.teams });
  const users = useQuery({ queryKey: ['users'], queryFn: adminService.users, enabled: can('users.manage') });
  const [edit, setEdit] = useState<Partial<Staff> | null>(null);
  async function save() {
    if (!edit?.full_name?.trim()) return;
    try {
      await adminService.upsertStaff({ id: edit.id, full_name: edit.full_name.trim(), team_id: edit.team_id || null, specialty: edit.specialty || null, shift_group: edit.shift_group || 'Normal',
        is_executor: edit.is_executor ?? true, is_validator: edit.is_validator ?? false, profile_id: edit.profile_id || null, daily_capacity_h: Number(edit.daily_capacity_h ?? 8) });
      setEdit(null); void qc.invalidateQueries({ queryKey: ['staff-all'] }); toast('ok', 'Fiche enregistrée');
    } catch (e) { toast('error', userMessage(e)); }
  }
  return (
    <>
      <PageHeader title="Équipes & personnel" subtitle="Le référentiel personnel est distinct des comptes : un ancien intervenant peut exister sans compte." actions={can('teams.manage') && <Button onClick={() => setEdit({ shift_group: 'Normal', is_executor: true, daily_capacity_h: 8 })}>+ Personne</Button>} />
      <Card>{staff.isLoading ? <Loading /> : (
        <table className="table"><thead><tr><th>Nom</th><th>Équipe</th><th>Groupe de poste</th><th>Spécialité</th><th>Exécutant</th><th>Validateur</th><th>Compte</th><th /></tr></thead><tbody>
          {(staff.data ?? []).map(s => <tr key={s.id} className={s.archived_at ? 'muted' : ''}><td>{s.full_name}</td><td>{(s.teams as { name: string } | null)?.name ?? '—'}</td><td>{s.shift_group}</td><td>{s.specialty ?? '—'}</td>
            <td>{s.is_executor ? 'oui' : 'non'}</td><td>{s.is_validator ? 'oui' : 'non'}</td><td>{s.profile_id ? 'relié' : '—'}</td>
            <td>{can('teams.manage') && <Button size="sm" variant="ghost" onClick={() => setEdit(s)}>Modifier</Button>}</td></tr>)}
        </tbody></table>)}</Card>
      {edit && (
        <Modal title={edit.id ? 'Modifier la fiche' : 'Nouvelle personne'} onClose={() => setEdit(null)} footer={<><Button variant="secondary" onClick={() => setEdit(null)}>Annuler</Button><Button onClick={save}>Enregistrer</Button></>}>
          <div className="form-grid">
            <Field label="Nom complet" required><input value={edit.full_name ?? ''} onChange={e => setEdit({ ...edit, full_name: e.target.value })} /></Field>
            <Field label="Équipe"><select value={edit.team_id ?? ''} onChange={e => setEdit({ ...edit, team_id: e.target.value })}><option value="">—</option>{(teams.data ?? []).map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></Field>
            <Field label="Groupe de poste" hint="Normal ou groupe de rotation A–D"><select value={edit.shift_group ?? 'Normal'} onChange={e => setEdit({ ...edit, shift_group: e.target.value })}>{['Normal', 'A', 'B', 'C', 'D'].map(g => <option key={g}>{g}</option>)}</select></Field>
            <Field label="Spécialité"><input value={edit.specialty ?? ''} onChange={e => setEdit({ ...edit, specialty: e.target.value })} /></Field>
            <Field label="Capacité (h/jour, postes)"><input type="number" value={edit.daily_capacity_h ?? 8} onChange={e => setEdit({ ...edit, daily_capacity_h: Number(e.target.value) })} /></Field>
            {can('users.manage') && <Field label="Compte utilisateur relié"><select value={edit.profile_id ?? ''} onChange={e => setEdit({ ...edit, profile_id: e.target.value })}><option value="">—</option>{(users.data ?? []).map(u => <option key={u.id} value={u.id}>{u.full_name || u.email}</option>)}</select></Field>}
          </div>
          <label className="chk"><input type="checkbox" checked={edit.is_executor ?? true} onChange={e => setEdit({ ...edit, is_executor: e.target.checked })} /> Exécutant de travaux</label>
          <label className="chk"><input type="checkbox" checked={edit.is_validator ?? false} onChange={e => setEdit({ ...edit, is_validator: e.target.checked })} /> Validateur</label>
          <p className="small muted">Les habilitations ne sont jamais déduites d’un intitulé de poste : elles se saisissent avec leur référence et leur date de validité.</p>
        </Modal>
      )}
    </>
  );
}
