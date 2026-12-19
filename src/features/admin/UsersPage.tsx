import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { adminService } from '@/services/miscService';
import { Button, Card, Field, Loading, Modal, PageHeader, useToast } from '@/components/ui';
import { fmtDateTime } from '@/lib/format';
import { userMessage } from '@/lib/errors';

export function UsersPage() {
  const toast = useToast();
  const qc = useQueryClient();
  const users = useQuery({ queryKey: ['users'], queryFn: adminService.users });
  const roles = useQuery({ queryKey: ['roles'], queryFn: adminService.roles });
  const [invite, setInvite] = useState(false);
  const [email, setEmail] = useState(''); const [name, setName] = useState(''); const [role, setRole] = useState('technicien');
  const refresh = () => qc.invalidateQueries({ queryKey: ['users'] });
  const run = async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); toast('ok', ok); void refresh(); } catch (e) { toast('error', userMessage(e)); } };
  async function submit(e: FormEvent) {
    e.preventDefault();
    await run(() => adminService.invite(email.trim(), name.trim(), role), 'Invitation envoyée');
    setInvite(false); setEmail(''); setName('');
  }
  const label = (c: string) => roles.data?.find(r => r.code === c)?.label ?? c;
  return (
    <>
      <PageHeader title="Utilisateurs & rôles" subtitle="Comptes créés par invitation. Un compte désactivé conserve son historique." actions={<Button onClick={() => setInvite(true)}>+ Inviter un utilisateur</Button>} />
      <Card>{users.isLoading ? <Loading /> : (
        <div className="table-wrap"><table className="table"><thead><tr><th>Utilisateur</th><th>Rôles</th><th>Dernière activité</th><th>État</th></tr></thead><tbody>
          {(users.data ?? []).map(u => (
            <tr key={u.id} className={u.is_active ? '' : 'muted'}>
              <td><b>{u.full_name || '—'}</b><div className="small">{u.email}</div></td>
              <td>{u.user_roles.map(r => <span key={r.id} className="chip">{label(r.role_code)}<button aria-label="Retirer" onClick={() => run(() => adminService.revoke(r.id), 'Rôle retiré')}>×</button></span>)}
                <select value="" onChange={e => e.target.value && run(() => adminService.grant(u.id, e.target.value), 'Rôle attribué')} aria-label="Ajouter un rôle"><option value="">+ rôle</option>{(roles.data ?? []).map(r => <option key={r.code} value={r.code}>{r.label}</option>)}</select></td>
              <td className="small">{fmtDateTime(u.last_seen_at)}</td>
              <td><Button size="sm" variant={u.is_active ? 'ghost' : 'secondary'} onClick={() => run(() => adminService.setActive(u.id, !u.is_active), u.is_active ? 'Compte désactivé' : 'Compte réactivé')}>{u.is_active ? 'Désactiver' : 'Réactiver'}</Button></td>
            </tr>))}
        </tbody></table></div>)}</Card>
      {invite && (
        <Modal title="Inviter un utilisateur" onClose={() => setInvite(false)}>
          <form onSubmit={submit} className="stack">
            <Field label="Email professionnel" required><input type="email" value={email} onChange={e => setEmail(e.target.value)} required /></Field>
            <Field label="Nom complet" required><input value={name} onChange={e => setName(e.target.value)} required /></Field>
            <Field label="Rôle initial"><select value={role} onChange={e => setRole(e.target.value)}>{(roles.data ?? []).filter(r => r.code !== 'super_admin').map(r => <option key={r.code} value={r.code}>{r.label}</option>)}</select></Field>
            <p className="small muted">L’invitation passe par une fonction serveur (clé secrète jamais exposée au navigateur). Relier ensuite le compte à une fiche personnel.</p>
            <Button type="submit">Envoyer l’invitation</Button>
          </form>
        </Modal>
      )}
    </>
  );
}
