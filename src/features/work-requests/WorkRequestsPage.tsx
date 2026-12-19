import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { workRequestService } from '@/services/workOrderService';
import { equipmentService } from '@/services/equipmentService';
import { useAuth } from '@/app/AuthProvider';
import { Badge, Button, Card, Empty, Field, Loading, Modal, PageHeader, useToast } from '@/components/ui';
import { fmtDateTime, PRIORITY_LABEL } from '@/lib/format';
import { userMessage } from '@/lib/errors';
import type { Enums } from '@/lib/supabase';

const DI_LABEL: Record<string, string> = { nouvelle: 'Nouvelle', en_analyse: 'En analyse', acceptee: 'Acceptée', rejetee: 'Rejetée', transformee: 'Transformée en OT', cloturee: 'Clôturée' };

export function WorkRequestsPage() {
  const { can, session } = useAuth();
  const [sp, setSp] = useSearchParams();
  const nav = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ['di'], queryFn: workRequestService.list });
  const [open, setOpen] = useState(sp.get('nouvelle') === '1');
  const [title, setTitle] = useState(''); const [desc, setDesc] = useState('');
  const [prio, setPrio] = useState<Enums<'wo_priority'>>('P3');
  const [eqQ, setEqQ] = useState(''); const [eq, setEq] = useState<{ id: string; tag: string } | null>(null);
  const eqRes = useQuery({ queryKey: ['eq-pick', eqQ], queryFn: () => equipmentService.search(eqQ, { limit: 8 }), enabled: eqQ.length >= 2 });
  const preEq = sp.get('equipement');
  const preEqQ = useQuery({ queryKey: ['equipment', preEq], queryFn: () => equipmentService.get(preEq!), enabled: !!preEq });
  useEffect(() => { if (preEqQ.data) setEq({ id: preEqQ.data.id, tag: preEqQ.data.tag }); }, [preEqQ.data]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    try {
      await workRequestService.create({ title: title.trim(), description: desc || undefined, equipment_id: eq?.id ?? null, priority: prio, requested_by: session!.user.id });
      toast('ok', 'Demande transmise'); setOpen(false); setSp({}); setTitle(''); setDesc(''); setEq(null);
      void qc.invalidateQueries({ queryKey: ['di'] });
    } catch (err) { toast('error', userMessage(err)); }
  }
  async function convert(id: string) {
    try { const woId = await workRequestService.convert(id, 'correctif'); toast('ok', 'OT créé : à préparer'); nav(`/ot/${woId}/modifier`); } catch (e) { toast('error', userMessage(e)); }
  }
  async function reject(id: string) {
    const reason = window.prompt('Motif du rejet');
    if (!reason?.trim()) return;
    try { await workRequestService.reject(id, reason.trim()); void qc.invalidateQueries({ queryKey: ['di'] }); } catch (e) { toast('error', userMessage(e)); }
  }

  return (
    <>
      <PageHeader title="Demandes d’intervention (DI)" subtitle="Signalement rapide : la préparation détaillée se fait dans l’OT." actions={can('work_requests.create') && <Button onClick={() => setOpen(true)}>+ Nouvelle DI</Button>} />
      <Card>
        {list.isLoading ? <Loading /> : !list.data?.length ? <Empty>Aucune demande.</Empty> : (
          <div className="table-wrap"><table className="table"><thead><tr><th>N°</th><th>Titre</th><th>Équipement</th><th>Priorité</th><th>Statut</th><th>Créée</th><th /></tr></thead><tbody>
            {list.data.map(r => (
              <tr key={r.id}><td>{r.number}</td><td>{r.title}{r.reject_reason && <div className="small muted">Rejet : {r.reject_reason}</div>}</td>
                <td className="mono">{(r.equipment as { tag: string } | null)?.tag ?? '—'}</td><td>{PRIORITY_LABEL[r.priority]}</td>
                <td><Badge status={r.status} label={DI_LABEL[r.status]} /></td><td className="small">{fmtDateTime(r.created_at)}</td>
                <td>{r.work_order_id ? <Link to={`/ot/${r.work_order_id}`}>OT</Link> : can('work_requests.process') && ['nouvelle', 'en_analyse', 'acceptee'].includes(r.status) && <>
                  <Button size="sm" onClick={() => convert(r.id)}>→ OT</Button> <Button size="sm" variant="ghost" onClick={() => reject(r.id)}>Rejeter</Button></>}</td></tr>))}
          </tbody></table></div>)}
      </Card>
      {open && (
        <Modal title="Nouvelle demande d’intervention" onClose={() => { setOpen(false); setSp({}); }}>
          <form onSubmit={submit} className="stack">
            <Field label="Constat (titre)" required hint="Ex. « Bruit anormal moteur côté accouplement »"><input value={title} onChange={e => setTitle(e.target.value)} required /></Field>
            <Field label="Équipement">
              {eq ? <span className="chip"><span className="mono">{eq.tag}</span><button type="button" onClick={() => setEq(null)} aria-label="Retirer">×</button></span> :
                <><input value={eqQ} onChange={e => setEqQ(e.target.value)} placeholder="TAG ou désignation…" />
                  <div className="pick-list">{(eqRes.data ?? []).map(r => <button type="button" key={r.id} onClick={() => { setEq({ id: r.id, tag: r.tag }); setEqQ(''); }}><span className="mono">{r.tag}</span> {r.name_fr}</button>)}</div></>}
            </Field>
            <Field label="Priorité"><select value={prio} onChange={e => setPrio(e.target.value as Enums<'wo_priority'>)}><option value="P1">P1 Urgent</option><option value="P2">P2 Haute</option><option value="P3">P3 Normale</option><option value="P4">P4 Basse</option></select></Field>
            <Field label="Description"><textarea rows={3} value={desc} onChange={e => setDesc(e.target.value)} /></Field>
            <Button type="submit">Transmettre</Button>
          </form>
        </Modal>
      )}
    </>
  );
}
