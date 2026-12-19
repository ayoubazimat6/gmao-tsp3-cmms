import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { planningService, type PlanCheck } from '@/services/planningService';
import { useAuth } from '@/app/AuthProvider';
import { Badge, Button, Card, Empty, ErrorBox, Field, Loading, Modal, PageHeader, Tabs, useToast } from '@/components/ui';
import { ACK_LABEL, addDays, DAYS, DAYS_SHORT, fmtDate, fmtDateTime, isoWeek, PLAN_STATUS_LABEL, SLOTS, WO_STATUS_LABEL, type SlotCode } from '@/lib/format';
import { userMessage } from '@/lib/errors';

type Item = Awaited<ReturnType<typeof planningService.items>>[number];
type Tab = 'plan' | 'suivi' | 'versions';

export function PlanBoardPage() {
  const { id } = useParams();
  const { can } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>('plan');
  const plan = useQuery({ queryKey: ['plan', id], queryFn: () => planningService.get(id!) });
  const items = useQuery({ queryKey: ['plan-items', id], queryFn: () => planningService.items(id!) });
  const staff = useQuery({ queryKey: ['staff-active'], queryFn: planningService.staff });
  const teams = useQuery({ queryKey: ['teams'], queryFn: planningService.teams });
  const versions = useQuery({ queryKey: ['plan-versions', id], queryFn: () => planningService.versions(id!), enabled: tab !== 'plan' });
  const [check, setCheck] = useState<PlanCheck | null>(null);
  const [adding, setAdding] = useState<{ day: number; slot: SlotCode } | null>(null);
  const [editing, setEditing] = useState<Item | null>(null);
  const [confirmPublish, setConfirmPublish] = useState<PlanCheck | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const editable = can('planning.edit') && plan.data && !['cloture', 'annule'].includes(plan.data.status);

  const refresh = () => { ['plan', 'plan-items', 'plan-versions'].forEach(k => void qc.invalidateQueries({ queryKey: [k, id] })); setCheck(null); };
  const byCell = useMemo(() => {
    const m = new Map<string, Item[]>();
    (items.data ?? []).forEach(i => { const k = `${i.day_index}|${i.slot}`; m.set(k, [...(m.get(k) ?? []), i]); });
    return m;
  }, [items.data]);
  const issuesByItem = useMemo(() => {
    const m = new Map<string, { lvl: 'ko' | 'warn'; msg: string }[]>();
    check?.blocking.forEach(b => b.item_id && m.set(b.item_id, [...(m.get(b.item_id) ?? []), { lvl: 'ko', msg: b.msg }]));
    check?.warnings.forEach(b => b.item_id && m.set(b.item_id, [...(m.get(b.item_id) ?? []), { lvl: 'warn', msg: b.msg }]));
    return m;
  }, [check]);

  async function doCheck() { try { setCheck(await planningService.check(id!)); } catch (e) { toast('error', userMessage(e)); } }
  async function setStatus(s: 'pret_a_valider' | 'valide' | 'brouillon') {
    try {
      const r = await planningService.setStatus(id!, s);
      if (!r.ok) { setCheck(r.check ?? null); toast('error', 'Validation impossible : corrigez les erreurs bloquantes.'); return false; }
      toast('ok', PLAN_STATUS_LABEL[s] ?? s); refresh(); return true;
    } catch (e) { toast('error', userMessage(e)); return false; }
  }
  async function publish(confirm = false) {
    try {
      const r = await planningService.publish(id!, confirm);
      if (r.ok) { toast('ok', `Plan diffusé (version ${r.version}) à ${r.recipients} destinataire(s)`); setConfirmPublish(null); refresh(); return; }
      if (r.reason === 'confirm_warnings') { setConfirmPublish(r.check!); return; }
      if (r.check) setCheck(r.check);
      toast('error', r.msg ?? 'Diffusion impossible : erreurs bloquantes.');
    } catch (e) { toast('error', userMessage(e)); }
  }
  /** Bouton central : valider (si nécessaire) puis diffuser en une seule action */
  async function validateAndPublish() {
    if (plan.data?.status !== 'valide') { const ok = await setStatus('valide'); if (!ok) return; }
    await publish(false);
  }
  async function drop(day: number, slot: SlotCode) {
    if (!dragId || !editable) return;
    try { await planningService.moveItem(dragId, day, slot); refresh(); } catch (e) { toast('error', userMessage(e)); }
    setDragId(null);
  }

  if (plan.isLoading || items.isLoading) return <Loading />;
  if (!plan.data) return <ErrorBox error={plan.error ?? 'Plan introuvable'} />;
  const p = plan.data;
  const st = p.status;

  return (
    <>
      <PageHeader title={`Plan S${isoWeek(p.week_start)} — semaine du ${fmtDate(p.week_start)}`}
        subtitle={<><Badge status={st} label={PLAN_STATUS_LABEL[st]} /> {p.current_version > 0 && `· version diffusée ${p.current_version}`} {p.publish_deadline && `· échéance de diffusion ${fmtDateTime(p.publish_deadline)}`}</>}
        actions={<>
          <Button variant="secondary" onClick={doCheck}>Contrôler le plan</Button>
          {can('planning.edit') && ['brouillon', 'modifie_apres_diffusion'].includes(st) && !can('planning.validate') && <Button variant="secondary" onClick={() => setStatus('pret_a_valider')}>Soumettre à validation</Button>}
          {can('planning.edit') && ['valide', 'pret_a_valider'].includes(st) && <Button variant="ghost" onClick={() => setStatus('brouillon')}>Rouvrir</Button>}
          {can('planning.validate') && can('planning.publish') && ['brouillon', 'pret_a_valider', 'modifie_apres_diffusion', 'valide'].includes(st) &&
            <Button onClick={validateAndPublish}>{st === 'valide' ? 'Diffuser le plan' : 'Valider et diffuser le plan'}</Button>}
          {can('planning.validate') && !can('planning.publish') && ['brouillon', 'pret_a_valider', 'modifie_apres_diffusion'].includes(st) && <Button onClick={() => setStatus('valide')}>Valider le plan</Button>}
          {!can('planning.validate') && can('planning.publish') && st === 'valide' && <Button onClick={() => publish(false)}>Diffuser le plan</Button>}
          <Button variant="secondary" onClick={() => window.print()}>Imprimer / PDF</Button>
        </>} />
      {st === 'valide' && <div className="alert alert-danger no-print">Plan validé mais <b>non diffusé</b> : les techniciens ne le voient pas encore.</div>}
      {st === 'modifie_apres_diffusion' && <div className="alert alert-warn no-print">Plan modifié après la diffusion v{p.current_version} : revalider et rediffuser (l’ancienne version sera marquée remplacée).</div>}
      {check && <CheckPanel check={check} />}
      <Tabs<Tab> value={tab} onChange={setTab} tabs={[{ id: 'plan', label: 'Planning', count: items.data?.length }, { id: 'suivi', label: 'Suivi des destinataires' }, { id: 'versions', label: 'Versions diffusées' }]} />
      {tab === 'plan' && (
        <div className="board-wrap">
          <table className="board">
            <thead><tr><th>Créneau</th>{DAYS.map((d, i) => <th key={d}>{d}<small>{fmtDate(addDays(p.week_start, i))}</small></th>)}</tr></thead>
            <tbody>{SLOTS.map(s => (
              <tr key={s.code}>
                <th className="slot-head">{s.label}<small>{s.time}</small></th>
                {DAYS.map((_, day) => {
                  const cell = byCell.get(`${day}|${s.code}`) ?? [];
                  const hours = cell.reduce((a, i) => a + Number(i.planned_hours ?? i.work_orders?.estimated_duration_h ?? 0), 0);
                  return (
                    <td key={day} className="cell" onDragOver={e => editable && e.preventDefault()} onDrop={() => drop(day, s.code)}>
                      {cell.map(i => {
                        const iss = issuesByItem.get(i.id) ?? [];
                        return (
                          <div key={i.id} className={`plan-item ${iss.some(x => x.lvl === 'ko') ? 'has-ko' : iss.length ? 'has-warn' : ''}`} draggable={!!editable}
                            onDragStart={() => setDragId(i.id)} onClick={() => editable && setEditing(i)} title={iss.map(x => x.msg).join('\n')}>
                            <div className="pi-head"><b>{i.work_orders?.number}</b>{i.work_orders?.loto_required && <span className="badge tone-danger">LOTO</span>}<span className="pi-h">{i.planned_hours ?? i.work_orders?.estimated_duration_h ?? '?'} h</span></div>
                            <div className="pi-title">{i.work_orders?.title}</div>
                            <div className="pi-tags mono">{i.work_orders?.work_order_equipment.map(x => x.equipment?.tag).filter(Boolean).slice(0, 3).join(' | ')}</div>
                            <div className="pi-who">{i.work_order_assignments.length ? i.work_order_assignments.map(a => <span key={a.id} className={`who tone-${a.ack_status === 'accepte' ? 'ok' : a.ack_status === 'non_consulte' ? 'warn' : a.ack_status === 'consulte' ? 'info' : 'danger'}`} title={ACK_LABEL[a.ack_status]}>{a.staff?.full_name}</span>) : i.teams ? <span className="who">{i.teams.name}</span> : <span className="ko-text small">non affecté</span>}</div>
                          </div>);
                      })}
                      {editable && <button className="cell-add no-print" onClick={() => setAdding({ day, slot: s.code })} aria-label={`Ajouter ${DAYS_SHORT[day]} ${s.label}`}>+</button>}
                      {hours > 0 && <div className="cell-load">{hours} h</div>}
                    </td>);
                })}
              </tr>))}</tbody>
          </table>
          {!items.data?.length && <Empty>Plan vide : ajoutez des OT avec « + » dans une cellule.</Empty>}
        </div>
      )}
      {tab === 'suivi' && <RecipientsTab items={items.data ?? []} versions={versions.data ?? []} loading={versions.isLoading} />}
      {tab === 'versions' && (
        <Card title="Historique des diffusions">{versions.isLoading ? <Loading /> : !versions.data?.length ? <Empty>Pas encore diffusé.</Empty> : (
          <table className="table"><thead><tr><th>Version</th><th>Diffusée le</th><th>Destinataires</th><th>État</th></tr></thead><tbody>
            {versions.data.map(v => <tr key={v.id}><td>v{v.version_no}</td><td>{fmtDateTime(v.published_at)}</td><td>{v.plan_recipients.length}</td><td>{v.superseded_at ? <Badge status="annule" label={`Remplacée le ${fmtDateTime(v.superseded_at)}`} /> : <Badge status="diffuse" label="En vigueur" />}</td></tr>)}
          </tbody></table>)}</Card>
      )}
      <PrintablePlan weekStart={p.week_start} version={p.current_version} status={PLAN_STATUS_LABEL[st] ?? st} items={items.data ?? []} />
      {adding && <AddItemModal planId={p.id} day={adding.day} slot={adding.slot} existing={(items.data ?? []).map(i => i.work_order_id)} onClose={() => setAdding(null)} onDone={() => { setAdding(null); refresh(); }} />}
      {editing && <EditItemModal item={editing} staff={staff.data ?? []} teams={teams.data ?? []} onClose={() => setEditing(null)} onDone={() => { setEditing(null); refresh(); }} />}
      {confirmPublish && (
        <Modal title="Diffuser malgré les avertissements ?" onClose={() => setConfirmPublish(null)} footer={<><Button variant="secondary" onClick={() => setConfirmPublish(null)}>Revenir au plan</Button>{can('planning.publish_with_warnings') && <Button variant="warn" onClick={() => publish(true)}>Confirmer la diffusion</Button>}</>}>
          <p>Aucune erreur bloquante, mais {confirmPublish.warnings.length} avertissement(s) :</p>
          <ul className="issues warn">{confirmPublish.warnings.map((w, i) => <li key={i}>{w.wo && <b>{w.wo} : </b>}{w.msg}</li>)}</ul>
        </Modal>
      )}
    </>
  );
}

function CheckPanel({ check }: { check: PlanCheck }) {
  return (
    <Card title={check.ok ? (check.warnings.length ? 'Contrôle : diffusable après confirmation' : 'Contrôle : aucun problème') : 'Contrôle : erreurs bloquantes'} className="no-print">
      {check.blocking.length > 0 && <><h3 className="ko-text">Erreurs bloquantes ({check.blocking.length}) — diffusion interdite</h3><ul className="issues ko">{check.blocking.map((b, i) => <li key={i}>{b.wo && <b>{b.wo} : </b>}{b.msg}</li>)}</ul></>}
      {check.warnings.length > 0 && <><h3>Avertissements ({check.warnings.length}) — confirmation requise</h3><ul className="issues warn">{check.warnings.map((b, i) => <li key={i}>{b.wo && <b>{b.wo} : </b>}{b.msg}</li>)}</ul></>}
      {check.infos.length > 0 && <><h3>Informations</h3><ul className="issues info">{check.infos.map((b, i) => <li key={i}>{b.msg}</li>)}</ul></>}
    </Card>
  );
}

function RecipientsTab({ items, versions, loading }: { items: Item[]; versions: Awaited<ReturnType<typeof planningService.versions>>; loading: boolean }) {
  if (loading) return <Loading />;
  const current = versions.find(v => !v.superseded_at);
  if (!current) return <Empty>Le plan n’a pas encore été diffusé.</Empty>;
  const rows = items.flatMap(i => i.work_order_assignments.map(a => ({ a, i })));
  return (
    <div className="grid-2">
      <Card title={`Destinataires de la version ${current.version_no}`}>
        <table className="table"><thead><tr><th>Technicien</th><th>Travaux</th><th>Consulté</th></tr></thead><tbody>
          {current.plan_recipients.map(r => <tr key={r.staff_id}><td>{r.staff?.full_name}</td><td>{r.items_count}</td><td>{r.first_viewed_at ? fmtDateTime(r.first_viewed_at) : <span className="ko-text">non consulté</span>}</td></tr>)}
        </tbody></table>
      </Card>
      <Card title="Prise en charge par travail">
        <table className="table"><thead><tr><th>OT</th><th>Technicien</th><th>Accusé</th><th>Statut OT</th></tr></thead><tbody>
          {rows.map(({ a, i }) => <tr key={a.id}><td><Link to={`/ot/${i.work_order_id}`}>{i.work_orders?.number}</Link></td><td>{a.staff?.full_name}</td><td><Badge status={a.ack_status} label={ACK_LABEL[a.ack_status]} /></td><td>{i.work_orders && <Badge status={i.work_orders.status} label={WO_STATUS_LABEL[i.work_orders.status]} />}</td></tr>)}
        </tbody></table>
      </Card>
    </div>
  );
}

function AddItemModal({ planId, day, slot, existing, onClose, onDone }: { planId: string; day: number; slot: SlotCode; existing: string[]; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const cands = useQuery({ queryKey: ['plan-candidates'], queryFn: planningService.candidates });
  const [q, setQ] = useState('');
  const list = (cands.data ?? []).filter(w => !existing.includes(w.id) && (!q || `${w.number} ${w.title}`.toLowerCase().includes(q.toLowerCase())));
  async function add(woId: string, hours: number | null) {
    try { await planningService.addItem(planId, woId, day, slot, hours); onDone(); } catch (e) { toast('error', userMessage(e)); }
  }
  return (
    <Modal title={`Ajouter un travail — ${DAYS[day]} · ${SLOTS.find(s => s.code === slot)?.label}`} onClose={onClose}>
      <input placeholder="Filtrer les OT à planifier…" value={q} onChange={e => setQ(e.target.value)} autoFocus />
      {cands.isLoading ? <Loading /> : !list.length ? <Empty>Aucun OT disponible. Créez ou préparez un OT d’abord.</Empty> : (
        <ul className="pick-rows">{list.slice(0, 60).map(w => (
          <li key={w.id}><button onClick={() => add(w.id, w.estimated_duration_h)}><b>{w.number}</b> {w.title} <Badge status={w.status} label={WO_STATUS_LABEL[w.status]} /> <span className="muted">{w.priority} · {w.estimated_duration_h ?? '?'} h</span></button></li>))}</ul>)}
    </Modal>
  );
}

function EditItemModal({ item, staff, teams, onClose, onDone }: { item: Item; staff: Awaited<ReturnType<typeof planningService.staff>>; teams: Awaited<ReturnType<typeof planningService.teams>>; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [sel, setSel] = useState<string[]>(item.work_order_assignments.map(a => a.staff_id).filter((x): x is string => !!x));
  const [hours, setHours] = useState(String(item.planned_hours ?? item.work_orders?.estimated_duration_h ?? ''));
  const [team, setTeam] = useState(item.team_id ?? '');
  const [day, setDay] = useState(item.day_index);
  const [slot, setSlot] = useState<SlotCode>(item.slot as SlotCode);
  const executors = staff.filter(s => s.is_executor);
  async function save() {
    try {
      await planningService.updateItem(item.id, { planned_hours: hours ? Number(hours) : null, team_id: team || null });
      if (day !== item.day_index || slot !== item.slot) await planningService.moveItem(item.id, day, slot);
      await planningService.setAssignees(item, sel, item.work_order_assignments);
      onDone();
    } catch (e) { toast('error', userMessage(e)); }
  }
  async function remove() {
    try { await planningService.removeItem(item.id); onDone(); } catch (e) { toast('error', userMessage(e)); }
  }
  return (
    <Modal title={`${item.work_orders?.number} — ${item.work_orders?.title}`} onClose={onClose}
      footer={<><Button variant="danger" onClick={remove}>Retirer du plan</Button><span style={{ flex: 1 }} /><Button variant="secondary" onClick={onClose}>Annuler</Button><Button onClick={save}>Enregistrer</Button></>}>
      <div className="form-grid">
        <Field label="Jour"><select value={day} onChange={e => setDay(Number(e.target.value))}>{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select></Field>
        <Field label="Créneau"><select value={slot} onChange={e => setSlot(e.target.value as SlotCode)}>{SLOTS.map(s => <option key={s.code} value={s.code}>{s.label} ({s.time})</option>)}</select></Field>
        <Field label="Heures planifiées"><input type="number" min="0.25" step="0.25" value={hours} onChange={e => setHours(e.target.value)} /></Field>
        <Field label="Équipe (si pas de nom)"><select value={team} onChange={e => setTeam(e.target.value)}><option value="">—</option>{teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></Field>
      </div>
      <h3>Technicien(s) affecté(s)</h3>
      <p className="small muted">Seuls les exécutants actifs sont proposés (les validateurs ne sont pas exécutants par défaut).</p>
      <div className="checks">{executors.map(s => (
        <label key={s.id} className="chk"><input type="checkbox" checked={sel.includes(s.id)} onChange={e => setSel(x => e.target.checked ? [...x, s.id] : x.filter(y => y !== s.id))} /> {s.full_name} <small className="muted">{s.shift_group}</small></label>))}</div>
    </Modal>
  );
}

/** Document A4 imprimable (vue générale + feuille par technicien), issu des données du plan affiché */
function PrintablePlan({ weekStart, version, status, items }: { weekStart: string; version: number; status: string; items: Item[] }) {
  const byTech = new Map<string, Item[]>();
  items.forEach(i => i.work_order_assignments.forEach(a => { const n = a.staff?.full_name ?? '—'; byTech.set(n, [...(byTech.get(n) ?? []), i]); }));
  const header = <div className="print-head"><strong>GMAO TSP3 — Plan hebdomadaire S{isoWeek(weekStart)}</strong><span>Semaine du {fmtDate(weekStart)} · {status}{version ? ` · version ${version}` : ''} · imprimé le {fmtDateTime(new Date().toISOString())}</span></div>;
  const rows = (list: Item[]) => list.sort((a, b) => a.day_index - b.day_index || a.slot.localeCompare(b.slot)).map(i => (
    <tr key={i.id}><td className="box">☐</td><td>{DAYS_SHORT[i.day_index]} {SLOTS.find(s => s.code === i.slot)?.label}</td><td>{i.work_orders?.number}</td><td>{i.work_orders?.title}</td>
      <td className="mono">{i.work_orders?.work_order_equipment.map(x => x.equipment?.tag).join(' | ')}</td><td>{i.planned_hours ?? i.work_orders?.estimated_duration_h} h</td>
      <td>{i.work_order_assignments.map(a => a.staff?.full_name).join(', ') || i.teams?.name}</td><td className="sign" /></tr>));
  return (
    <div className="print-only">
      <section className="print-page">{header}<h2>Vue générale</h2>
        <table className="print-table"><thead><tr><th /><th>Jour / poste</th><th>OT</th><th>Travail</th><th>Équipements</th><th>Durée</th><th>Technicien(s)</th><th>Signature</th></tr></thead><tbody>{rows([...items])}</tbody></table>
        <div className="visas"><div>Visa planificateur</div><div>Visa responsable</div></div>
      </section>
      {[...byTech.entries()].map(([n, list]) => (
        <section key={n} className="print-page">{header}<h2>Feuille de travail — {n}</h2>
          <table className="print-table"><thead><tr><th /><th>Jour / poste</th><th>OT</th><th>Travail</th><th>Équipements</th><th>Durée</th><th>Technicien(s)</th><th>Signature</th></tr></thead><tbody>{rows([...list])}</tbody></table>
          <p className="small">La référence de suivi reste l’application (accusé de réception et compte rendu dans « Mes tâches »).</p>
        </section>))}
    </div>
  );
}
