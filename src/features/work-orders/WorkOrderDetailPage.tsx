import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { workOrderService, type WoStatus } from '@/services/workOrderService';
import { useAuth } from '@/app/AuthProvider';
import { ReadinessPanel } from '@/components/ReadinessPanel';
import { Badge, Button, Card, ErrorBox, Field, Loading, Modal, PageHeader, useToast } from '@/components/ui';
import { ACK_LABEL, fmtDateTime, PRIORITY_LABEL, WO_STATUS_LABEL, WO_TYPE_LABEL } from '@/lib/format';
import { userMessage } from '@/lib/errors';

const EVENT_LABEL: Record<string, string> = { status_change: 'Statut', comment: 'Commentaire', clarification: 'Clarification demandée', clarification_answer: 'Réponse', ack: 'Accusé', part_request: 'Demande de pièce', measurement: 'Mesure / observation', loto_validation: 'LOTO validé', permit_validation: 'Permis validé' };

export function WorkOrderDetailPage() {
  const { id } = useParams();
  const { can } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const wo = useQuery({ queryKey: ['wo', id], queryFn: () => workOrderService.get(id!) });
  const rd = useQuery({ queryKey: ['wo-ready', id], queryFn: () => workOrderService.readiness(id!), enabled: !!wo.data });
  const [prompt, setPrompt] = useState<null | { title: string; label: string; action: (v: string) => Promise<void>; required?: boolean }>(null);
  const [val, setVal] = useState('');
  const refresh = () => { void qc.invalidateQueries({ queryKey: ['wo', id] }); void qc.invalidateQueries({ queryKey: ['wo-ready', id] }); };
  const run = async (fn: () => Promise<void>, ok: string) => { try { await fn(); toast('ok', ok); refresh(); } catch (e) { toast('error', userMessage(e)); } };
  const ask = (title: string, label: string, action: (v: string) => Promise<void>, required = true) => { setVal(''); setPrompt({ title, label, action, required }); };

  if (wo.isLoading) return <Loading />;
  if (wo.error || !wo.data) return <ErrorBox error={wo.error ?? 'OT introuvable ou non accessible'} />;
  const w = wo.data;
  const report = Array.isArray(w.work_order_reports) ? w.work_order_reports[0] : w.work_order_reports;
  const ops = [...w.work_order_operations].sort((a, b) => a.seq - b.seq);
  const events = [...w.work_order_events].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const openClarifs = events.filter(e => e.event_type === 'clarification' && !e.resolved_at);
  const t = (to: WoStatus, msg: string, needComment = false) => needComment
    ? ask(msg, 'Motif', v => workOrderService.transition(w.id, to, v).then(refresh))
    : run(() => workOrderService.transition(w.id, to), msg);

  return (
    <>
      <PageHeader title={`${w.number} — ${w.title}`} subtitle={<><Badge status={w.status} label={WO_STATUS_LABEL[w.status]} /> · {WO_TYPE_LABEL[w.wo_type]} · {PRIORITY_LABEL[w.priority]} {w.specialty && `· ${w.specialty}`}</>}
        actions={<>
          {can('work_orders.update') && ['brouillon', 'a_completer', 'pret_a_valider', 'valide', 'reporte', 'refuse'].includes(w.status) && <Link className="btn btn-secondary" to={`/ot/${w.id}/modifier`}>Préparer / modifier</Link>}
          {can('work_orders.update') && ['brouillon', 'a_completer'].includes(w.status) && <Button variant="secondary" onClick={() => t('pret_a_valider', 'Marqué prêt à valider')}>Prêt à valider</Button>}
          {can('work_orders.validate') && ['brouillon', 'a_completer', 'pret_a_valider', 'reporte'].includes(w.status) && <Button onClick={() => t('valide', 'OT validé')} disabled={!rd.data?.ready}>Valider l’OT</Button>}
          {can('work_orders.validate') && ['pret_a_valider'].includes(w.status) && <Button variant="danger" onClick={() => t('refuse', 'Refuser l’OT', true)}>Refuser</Button>}
          {can('planning.edit') && !['cloture', 'annule'].includes(w.status) && <Button variant="secondary" onClick={() => t('reporte', 'Reporter l’OT', true)}>Reporter</Button>}
          {can('work_orders.supervise') && ['bloque', 'attente_pdr', 'attente_consignation', 'en_pause'].includes(w.status) && <Button onClick={() => t('pris_en_charge', 'Débloqué')}>Débloquer</Button>}
          {can('work_orders.cancel') && !['cloture', 'annule'].includes(w.status) && <Button variant="danger" onClick={() => t('annule', 'Annuler l’OT', true)}>Annuler</Button>}
        </>} />
      {openClarifs.length > 0 && can('planning.edit') && (
        <div className="alert alert-danger">
          <strong>Clarification demandée par le terrain :</strong>
          {openClarifs.map(c => <div key={c.id} className="inline-form">« {c.comment} » <Button size="sm" onClick={() => ask('Répondre à la clarification', 'Réponse', v => workOrderService.answerClarification(c.id, v).then(refresh))}>Répondre</Button></div>)}
        </div>
      )}
      <div className="wo-detail">
        <div>
          <Card title="Travail à réaliser">
            <dl className="dl">
              <dt>Équipements</dt><dd>{w.work_order_equipment.map(x => x.equipment && <Link key={x.equipment.id} to={`/equipements/${x.equipment.id}`} className="mono chip">{x.equipment.tag}</Link>)}{!w.work_order_equipment.length && (w.scope_justification ?? '—')}</dd>
              <dt>Description</dt><dd>{w.description ?? '—'}</dd>
              <dt>Critère d’acceptation</dt><dd>{w.acceptance_criteria ?? <span className="ko-text">manquant</span>}</dd>
              <dt>Durée / exécutants</dt><dd>{w.estimated_duration_h ?? '—'} h · {w.required_people ?? '—'} pers. {w.teams && `· ${w.teams.name}`}</dd>
              <dt>Outillage / documents</dt><dd>{w.tools ?? '—'} / {w.documents ?? '—'}</dd>
              <dt>Prérequis</dt><dd>{w.prerequisites ?? '—'}</dd>
            </dl>
            <h3>Opérations</h3>
            <ol className="ops">{ops.map(o => <li key={o.id} className={o.done ? 'done' : ''}>{o.description}{o.expected_result && <small> → {o.expected_result}</small>}</li>)}</ol>
            {w.work_order_parts.length > 0 && <><h3>Pièces</h3><ul>{w.work_order_parts.map(p => <li key={p.id}>{p.inventory_items?.code ?? p.free_text} — {p.inventory_items?.name} × {p.quantity}</li>)}</ul></>}
          </Card>
          <Card title="Sécurité">
            <p>LOTO : {w.loto_required ? <><Badge status={w.loto_status === 'valide' ? 'valide' : 'bloque'} label={w.loto_status.replace('_', ' ')} /> {w.loto_reference && `· procédure ${w.loto_reference}`} {w.loto_validated_at && `· validé le ${fmtDateTime(w.loto_validated_at)}`}</> : 'non requis'}</p>
            <p>Permis : {w.permit_required ? (w.permit_validated_at ? `validé (${w.permit_reference})` : <span className="ko-text">à valider</span>) : 'non requis'}</p>
            {can('loto.validate') && w.loto_required && w.loto_status !== 'valide' && <Button variant="warn" onClick={() => ask('Valider la consignation', 'Référence de la procédure de consignation (fournie par le personnel compétent)', v => workOrderService.validateLoto(w.id, v).then(refresh))}>Valider le LOTO</Button>}
            {can('loto.validate') && w.permit_required && !w.permit_validated_at && <Button variant="warn" onClick={() => ask('Valider le permis', 'Référence du permis', v => workOrderService.validatePermit(w.id, v).then(refresh))}>Valider le permis</Button>}
          </Card>
          {report && (
            <Card title="Compte rendu d’exécution">
              <dl className="dl">
                <dt>Résultat</dt><dd><Badge status={report.result} label={report.result.replace('_', ' ')} /></dd>
                <dt>Opérations effectuées</dt><dd>{report.operations_done ?? '—'}</dd>
                <dt>Observations / diagnostic</dt><dd>{report.observations ?? '—'} {report.diagnosis && `· ${report.diagnosis}`}</dd>
                <dt>Mesures</dt><dd>{(report.measurements as { label: string; unit: string; before: string; after: string }[]).map((m, i) => <div key={i}>{m.label} : {m.before} → {m.after} {m.unit}</div>)}</dd>
                <dt>Durée réelle / intervenants</dt><dd>{report.actual_duration_h} h · {report.participants ?? '—'}</dd>
                <dt>Anomalie / recommandation</dt><dd>{report.anomaly_found ?? '—'} / {report.recommendation ?? '—'}</dd>
                {report.not_done_reason && <><dt>Motif non-réalisation</dt><dd>{report.not_done_reason}</dd></>}
                <dt>Vérification</dt><dd>{report.verified_at ? `${fmtDateTime(report.verified_at)} — ${report.verification_comment ?? ''}` : 'en attente'}</dd>
              </dl>
              {can('work_orders.close') && ['termine_technique', 'a_verifier'].includes(w.status) && <div className="form-actions">
                <Button variant="secondary" onClick={() => ask('Renvoyer au technicien', 'Motif du renvoi', v => workOrderService.close(w.id, false, v).then(refresh))}>Renvoyer</Button>
                <Button onClick={() => ask('Vérifier et clôturer', 'Commentaire de vérification (facultatif)', v => workOrderService.close(w.id, true, v || undefined).then(refresh), false)}>Vérifier et clôturer</Button>
              </div>}
            </Card>
          )}
        </div>
        <div>
          {rd.data && ['brouillon', 'a_completer', 'pret_a_valider', 'valide', 'reporte', 'refuse'].includes(w.status) && <Card><ReadinessPanel r={rd.data} source="contrôle serveur" /></Card>}
          <Card title="Affectations et accusés de réception">
            {w.work_order_assignments.length === 0 ? <p className="muted">Aucune affectation (se fait dans le planning).</p> : (
              <ul className="assign">{w.work_order_assignments.map(a => <li key={a.id}>{a.staff?.full_name ?? a.teams?.name} <Badge status={a.ack_status} label={ACK_LABEL[a.ack_status]} />{a.ack_comment && <small className="muted"> « {a.ack_comment} »</small>}</li>)}</ul>)}
          </Card>
          <Card title="Historique">
            <ul className="timeline">{events.map(e => <li key={e.id}><span className="small muted">{fmtDateTime(e.created_at)}</span> <b>{EVENT_LABEL[e.event_type] ?? e.event_type}</b>{e.to_status && <> → {WO_STATUS_LABEL[e.to_status]}</>}{e.comment && <div>{e.comment}</div>}</li>)}</ul>
            {(can('work_orders.update') || can('work_orders.supervise')) && <Button size="sm" variant="secondary" onClick={() => ask('Ajouter un commentaire', 'Commentaire', v => workOrderService.comment(w.id, v).then(refresh))}>+ Commentaire</Button>}
          </Card>
        </div>
      </div>
      {prompt && (
        <Modal title={prompt.title} onClose={() => setPrompt(null)} footer={<><Button variant="secondary" onClick={() => setPrompt(null)}>Annuler</Button>
          <Button disabled={prompt.required !== false && !val.trim()} onClick={async () => { try { await prompt.action(val.trim()); setPrompt(null); toast('ok', 'Enregistré'); } catch (e) { toast('error', userMessage(e)); } }}>Confirmer</Button></>}>
          <Field label={prompt.label} required={prompt.required !== false}><textarea rows={3} value={val} onChange={e => setVal(e.target.value)} autoFocus /></Field>
        </Modal>
      )}
    </>
  );
}
