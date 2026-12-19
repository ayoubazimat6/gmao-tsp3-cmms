import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/app/AuthProvider';
import { technicianService, type ReportInput } from '@/services/technicianService';
import { workOrderService } from '@/services/workOrderService';
import { enqueue } from '@/lib/offline';
import { Badge, Button, ErrorBox, Field, Loading, Modal, useToast } from '@/components/ui';
import { ACK_LABEL, fmtDateTime, WO_STATUS_LABEL } from '@/lib/format';
import { userMessage } from '@/lib/errors';
import type { Enums } from '@/lib/supabase';

export function MyTaskDetailPage() {
  const { assignmentId } = useParams();
  const { staff } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const mine = useQuery({ queryKey: ['my-assignments', staff?.id], queryFn: () => technicianService.myAssignments(staff!.id), enabled: !!staff });
  const assignment = mine.data?.data.find(a => a.id === assignmentId);
  const woId = (assignment?.work_orders as { id: string } | null)?.id;
  const wo = useQuery({ queryKey: ['wo', woId], queryFn: () => workOrderService.get(woId!), enabled: !!woId });
  const [ask, setAsk] = useState<null | { title: string; run: (v: string) => Promise<void> }>(null);
  const [text, setText] = useState('');
  const [reportOpen, setReportOpen] = useState(false);

  useEffect(() => { if (assignmentId && assignment?.ack_status === 'non_consulte' && navigator.onLine) void technicianService.markViewed(assignmentId).then(() => qc.invalidateQueries({ queryKey: ['my-assignments'] })); }, [assignmentId, assignment?.ack_status, qc]);

  const refresh = () => { void qc.invalidateQueries({ queryKey: ['my-assignments'] }); void qc.invalidateQueries({ queryKey: ['wo', woId] }); };
  const act = async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); toast('ok', ok); refresh(); } catch (e) { toast('error', userMessage(e)); } };
  const prompt = (title: string, run: (v: string) => Promise<void>) => { setText(''); setAsk({ title, run }); };

  if (mine.isLoading || (woId && wo.isLoading)) return <Loading />;
  if (!assignment) return <ErrorBox error="Tâche introuvable ou non affectée." />;
  if (wo.error || !wo.data) return <ErrorBox error={wo.error ?? 'Données indisponibles (hors ligne ?)'} />;
  const w = wo.data;
  const ack = (s: Enums<'ack_status'>, needs = false) => needs
    ? prompt(ACK_LABEL[s] ?? s, v => technicianService.ack(assignment.id, s, v).then(refresh))
    : act(() => technicianService.ack(assignment.id, s), ACK_LABEL[s] ?? s);
  const ops = [...w.work_order_operations].sort((a, b) => a.seq - b.seq);
  const started = ['en_cours', 'en_pause'].includes(w.status);

  async function addObservation(v: string, type: 'comment' | 'measurement' | 'part_request') {
    if (!navigator.onLine) {
      await enqueue({ kind: 'wo_comment', payload: { work_order_id: w.id, comment: v, type } });
      toast('info', 'Hors ligne : enregistré localement, sera synchronisé à la reconnexion.');
      return;
    }
    await workOrderService.comment(w.id, v, type, crypto.randomUUID());
    refresh();
  }

  return (
    <div className="mobile-page">
      <button className="btn btn-ghost btn-sm" onClick={() => nav('/mes-taches')}>← Mes tâches</button>
      <h1>{w.number}</h1>
      <p className="tc-title">{w.title}</p>
      <p><Badge status={assignment.ack_status} label={ACK_LABEL[assignment.ack_status]} /> <Badge status={w.status} label={WO_STATUS_LABEL[w.status]} /></p>

      <div className="action-grid">
        {['non_consulte', 'consulte'].includes(assignment.ack_status) && <>
          <Button onClick={() => ack('accepte')}>J’accepte la tâche</Button>
          {assignment.ack_status === 'non_consulte' && <Button variant="secondary" onClick={() => ack('consulte')}>J’ai pris connaissance</Button>}
        </>}
        {!['cloture', 'annule', 'termine_technique', 'a_verifier'].includes(w.status) && <>
          <Button variant="secondary" onClick={() => ack('clarification', true)}>Besoin de clarification</Button>
          <Button variant="secondary" onClick={() => ack('bloque', true)}>Bloqué / prérequis manquant</Button>
          <Button variant="secondary" onClick={() => ack('indisponible', true)}>Indisponible / conflit</Button>
        </>}
        {['diffuse', 'pris_en_charge', 'en_pause', 'bloque', 'attente_pdr', 'attente_consignation'].includes(w.status) && assignment.ack_status === 'accepte' &&
          <Button onClick={() => act(() => workOrderService.transition(w.id, 'en_cours', w.status === 'en_pause' ? 'Reprise' : undefined), w.status === 'en_pause' ? 'Reprise' : 'Travail démarré')} disabled={w.loto_required && w.loto_status !== 'valide'}>{w.status === 'en_pause' ? 'Reprendre' : 'Démarrer'}</Button>}
        {w.status === 'en_cours' && <Button variant="secondary" onClick={() => prompt('Motif de la pause', v => workOrderService.transition(w.id, 'en_pause', v).then(refresh))}>Mettre en pause</Button>}
        {started && <Button variant="secondary" onClick={() => prompt('Pièce demandée (référence, quantité)', v => addObservation(v, 'part_request'))}>Demander une pièce</Button>}
        {started && <Button variant="warn" onClick={() => setReportOpen(true)}>Terminer et rendre compte</Button>}
        <Button variant="ghost" onClick={() => prompt('Observation / mesure', v => addObservation(v, 'measurement'))}>+ Observation / mesure</Button>
      </div>
      {w.loto_required && <div className={`alert ${w.loto_status === 'valide' ? 'alert-info' : 'alert-danger'}`}>Consignation : {w.loto_status === 'valide' ? `validée — procédure ${w.loto_reference}` : 'NON validée : démarrage interdit.'}</div>}

      <section className="m-section"><h2>Où</h2>
        <ul>{w.work_order_equipment.map(x => x.equipment && <li key={x.equipment.id}><b className="mono">{x.equipment.tag}</b> — {x.equipment.name_fr}</li>)}</ul>
      </section>
      <section className="m-section"><h2>Quoi faire</h2>
        {w.description && <p>{w.description}</p>}
        <ol className="ops">{ops.map(o => <li key={o.id} className={o.done ? 'done' : ''}>{o.description}</li>)}</ol>
        <p><b>Résultat attendu :</b> {w.acceptance_criteria}</p>
      </section>
      <section className="m-section"><h2>Ressources</h2>
        <p>Durée : {w.estimated_duration_h} h · Outillage : {w.tools ?? '—'} · Documents : {w.documents ?? '—'}</p>
        <p>Prérequis : {w.prerequisites ?? '—'}</p>
        {w.work_order_parts.length > 0 && <ul>{w.work_order_parts.map(p => <li key={p.id}>{p.inventory_items?.code} {p.inventory_items?.name} × {p.quantity}</li>)}</ul>}
      </section>
      <section className="m-section"><h2>Échanges</h2>
        <ul className="timeline">{[...w.work_order_events].sort((a, b) => a.created_at.localeCompare(b.created_at)).filter(e => e.comment).map(e => <li key={e.id}><span className="small muted">{fmtDateTime(e.created_at)}</span> {e.comment}</li>)}</ul>
      </section>

      {ask && (
        <Modal title={ask.title} onClose={() => setAsk(null)} footer={<><Button variant="secondary" onClick={() => setAsk(null)}>Annuler</Button><Button disabled={!text.trim()} onClick={async () => { try { await ask.run(text.trim()); setAsk(null); toast('ok', 'Enregistré'); } catch (e) { toast('error', userMessage(e)); } }}>Envoyer</Button></>}>
          <Field label="Précisez" required><textarea rows={4} value={text} onChange={e => setText(e.target.value)} autoFocus /></Field>
        </Modal>
      )}
      {reportOpen && <ReportModal woId={w.id} operations={ops.map(o => ({ id: o.id, description: o.description }))} onClose={() => setReportOpen(false)} onDone={() => { setReportOpen(false); refresh(); toast('ok', 'Compte rendu transmis pour vérification'); }} />}
    </div>
  );
}

function ReportModal({ woId, operations, onClose, onDone }: { woId: string; operations: { id: string; description: string }[]; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const stock = useQuery({ queryKey: ['stock-tech'], queryFn: technicianService.stockItems });
  const [r, setR] = useState<ReportInput>({ result: 'realise', operations_done: '', observations: '', diagnosis: '', measurements: [], actual_duration_h: null, participants: '', anomaly: '', recommendation: '', not_done_reason: '', parts: [], done_operations: operations.map(o => o.id) });
  const set = <K extends keyof ReportInput>(k: K, v: ReportInput[K]) => setR(x => ({ ...x, [k]: v }));
  const invalid = r.actual_duration_h == null || (r.result !== 'realise' && !r.not_done_reason.trim());
  async function submit() {
    try { await technicianService.submitReport(woId, r); onDone(); } catch (e) { toast('error', userMessage(e)); }
  }
  return (
    <Modal title="Compte rendu d’exécution" onClose={onClose} footer={<><Button variant="secondary" onClick={onClose}>Annuler</Button><Button disabled={invalid} onClick={submit}>Transmettre</Button></>}>
      <Field label="Résultat" required><select value={r.result} onChange={e => set('result', e.target.value as ReportInput['result'])}><option value="realise">Réalisé</option><option value="partiel">Partiellement réalisé</option><option value="non_realise">Non réalisé</option></select></Field>
      {r.result !== 'realise' && <Field label="Motif de report / non-réalisation" required><textarea rows={2} value={r.not_done_reason} onChange={e => set('not_done_reason', e.target.value)} /></Field>}
      <fieldset className="checks"><legend>Opérations effectuées</legend>{operations.map(o => (
        <label key={o.id} className="chk"><input type="checkbox" checked={r.done_operations.includes(o.id)} onChange={e => set('done_operations', e.target.checked ? [...r.done_operations, o.id] : r.done_operations.filter(x => x !== o.id))} /> {o.description}</label>))}</fieldset>
      <Field label="Détail des opérations effectuées"><textarea rows={2} value={r.operations_done} onChange={e => set('operations_done', e.target.value)} /></Field>
      <Field label="Observations / diagnostic"><textarea rows={2} value={r.observations} onChange={e => set('observations', e.target.value)} /></Field>
      <div className="measures"><strong>Valeurs mesurées</strong>
        {r.measurements.map((m, i) => (
          <div key={i} className="inline-form">
            <input placeholder="Grandeur" value={m.label} onChange={e => set('measurements', r.measurements.map((x, j) => j === i ? { ...x, label: e.target.value } : x))} />
            <input placeholder="Avant" value={m.before} onChange={e => set('measurements', r.measurements.map((x, j) => j === i ? { ...x, before: e.target.value } : x))} style={{ width: 80 }} />
            <input placeholder="Après" value={m.after} onChange={e => set('measurements', r.measurements.map((x, j) => j === i ? { ...x, after: e.target.value } : x))} style={{ width: 80 }} />
            <input placeholder="Unité" value={m.unit} onChange={e => set('measurements', r.measurements.map((x, j) => j === i ? { ...x, unit: e.target.value } : x))} style={{ width: 70 }} />
          </div>))}
        <Button size="sm" variant="ghost" onClick={() => set('measurements', [...r.measurements, { label: '', unit: '', before: '', after: '' }])}>+ Mesure</Button>
      </div>
      <div className="form-grid">
        <Field label="Durée réelle (h)" required><input type="number" min="0" step="0.25" value={r.actual_duration_h ?? ''} onChange={e => set('actual_duration_h', e.target.value === '' ? null : Number(e.target.value))} /></Field>
        <Field label="Intervenants"><input value={r.participants} onChange={e => set('participants', e.target.value)} /></Field>
      </div>
      <div className="parts"><strong>Pièces consommées</strong>
        {r.parts.map((p, i) => { const it = stock.data?.find(s => s.item_id === p.item_id); return (
          <div key={i} className="inline-form"><span>{it?.code} {it?.name}</span><input type="number" min="1" value={p.quantity} onChange={e => set('parts', r.parts.map((x, j) => j === i ? { ...x, quantity: Number(e.target.value) } : x))} style={{ width: 70 }} /><button className="icon-btn" onClick={() => set('parts', r.parts.filter((_, j) => j !== i))} aria-label="Retirer">×</button></div>); })}
        <select value="" onChange={e => e.target.value && set('parts', [...r.parts, { item_id: e.target.value, quantity: 1 }])} aria-label="Ajouter une pièce"><option value="">+ Pièce consommée…</option>{(stock.data ?? []).map(s => <option key={s.item_id!} value={s.item_id!}>{s.code} — {s.name}</option>)}</select>
      </div>
      <Field label="Anomalie découverte"><input value={r.anomaly} onChange={e => set('anomaly', e.target.value)} /></Field>
      <Field label="Recommandation / travail complémentaire"><input value={r.recommendation} onChange={e => set('recommendation', e.target.value)} /></Field>
      <p className="small muted">« Terminé techniquement » ne clôture pas l’OT : un chef d’équipe ou le responsable vérifie ensuite.</p>
    </Modal>
  );
}
