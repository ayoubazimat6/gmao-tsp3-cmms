import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { equipmentService } from '@/services/equipmentService';
import { useAuth } from '@/app/AuthProvider';
import { Badge, Button, Card, Empty, ErrorBox, Field, Loading, Modal, PageHeader, Tabs, useToast } from '@/components/ui';
import { QrCode } from '@/components/QrCode';
import { EQ_STATUS_LABEL, fmtDate, WO_STATUS_LABEL } from '@/lib/format';
import { userMessage } from '@/lib/errors';

type Tab = 'identite' | 'relations' | 'travaux' | 'historique';
const DEP_LABEL: Record<string, string> = { children: 'Sous-équipements', relations: 'Relations', aliases: 'Alias', work_requests: 'DI', work_orders: 'OT', open_work_orders: 'OT ouverts', operations: 'Opérations', pm_plans: 'Plans PM', calibrations: 'Calibrations', parts: 'Pièces compatibles', templates: 'Modèles', attachments: 'Documents', legacy_history: 'Historique v7' };

export function EquipmentDetailPage() {
  const { id } = useParams();
  const { can } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>('identite');
  const [archiveOpen, setArchiveOpen] = useState(false);
  const eq = useQuery({ queryKey: ['equipment', id], queryFn: () => equipmentService.get(id!) });
  const rel = useQuery({ queryKey: ['eq-rel', id], queryFn: () => equipmentService.relations(id!), enabled: tab === 'relations' });
  const wos = useQuery({ queryKey: ['eq-wo', id], queryFn: () => equipmentService.workOrders(id!), enabled: tab === 'travaux' });
  const hist = useQuery({ queryKey: ['eq-hist', id], queryFn: () => equipmentService.history(id!), enabled: tab === 'historique' });
  const children = useQuery({ queryKey: ['eq-children', id], queryFn: () => equipmentService.children(id!) });

  if (eq.isLoading) return <Loading />;
  if (eq.error || !eq.data) return <ErrorBox error={eq.error ?? 'Introuvable'} />;
  const e = eq.data;
  const dq = (e.data_quality ?? {}) as Record<string, unknown>;
  const url = `${window.location.origin}${import.meta.env.BASE_URL}equipements/${e.id}`;

  return (
    <>
      <PageHeader title={e.tag} subtitle={<>{e.name_fr ?? e.name_en ?? 'Désignation à compléter'} · <Badge status={e.status} label={EQ_STATUS_LABEL[e.status]} /></>}
        actions={<>
          {can('work_orders.create') && e.status === 'actif' && <Link className="btn btn-primary" to={`/ot/nouveau?equipement=${e.id}`}>Créer un OT</Link>}
          {can('work_requests.create') && <Link className="btn btn-warn" to={`/di?nouvelle=1&equipement=${e.id}`}>Signaler (DI)</Link>}
          {can('equipment.update') && <Link className="btn btn-secondary" to={`/equipements/${e.id}/modifier`}>Modifier</Link>}
          {can('equipment.archive') && <Button variant="secondary" onClick={() => setArchiveOpen(true)}>{e.status === 'actif' ? 'Archiver / déclasser' : 'Changer le statut'}</Button>}
        </>} />
      {(e.status === 'archive' || e.status === 'declasse') && <div className="alert alert-warn">Équipement {(EQ_STATUS_LABEL[e.status] ?? e.status).toLowerCase()} {e.archive_reason ? `— ${e.archive_reason}` : ''}. Son historique reste consultable ; il n’est plus proposé pour de nouveaux travaux.</div>}
      <Tabs<Tab> value={tab} onChange={setTab} tabs={[{ id: 'identite', label: 'Identité' }, { id: 'relations', label: 'Relations' }, { id: 'travaux', label: 'Travaux' }, { id: 'historique', label: 'Historique' }]} />
      {tab === 'identite' && (
        <div className="grid-2">
          <Card title="Fiche">
            <dl className="dl">
              <dt>TAG (d’origine)</dt><dd className="mono">{e.tag} {e.tag_original && e.tag_original !== e.tag && <small>({e.tag_original})</small>}</dd>
              <dt>Désignation FR / EN</dt><dd>{e.name_fr ?? '—'} / {e.name_en ?? '—'}</dd>
              <dt>Classe / famille</dt><dd>{e.equipment_class ?? '—'} / {e.family_code ?? '—'} {e.family_label && `(${e.family_label})`}</dd>
              <dt>Localisation</dt><dd>{(e.locations as { name: string } | null)?.name ?? <span className="muted">à compléter</span>} {e.location_desc && `· ${e.location_desc}`}</dd>
              <dt>Salle électrique / MCC</dt><dd>{e.electrical_room ?? '—'} / {e.mcc ?? '—'}</dd>
              <dt>Criticité</dt><dd>{e.criticality ?? '—'} {e.criticality_source && e.criticality_source !== 'valide' && <span className="badge tone-warn">{e.criticality_source.replaceAll('_', ' ')}</span>}</dd>
              <dt>Fabricant / modèle / série</dt><dd>{e.manufacturer ?? '—'} / {e.model ?? '—'} / {e.serial_number ?? '—'}</dd>
              <dt>Puissance / tension</dt><dd>{e.power_kw ?? '—'} kW / {e.voltage ?? '—'}</dd>
              <dt>Source</dt><dd>{e.source_system ?? 'saisie'} {e.source_ref && `· ${e.source_ref}`} {e.imported_at && `· importé le ${fmtDate(e.imported_at)}`}</dd>
            </dl>
            {Object.keys(dq).length > 0 && <div className="alert alert-warn small"><strong>Données à valider :</strong> {Object.keys(dq).join(', ')}</div>}
          </Card>
          <Card title="QR code équipement">
            <QrCode value={url} />
            <p className="small muted">Le QR contient uniquement l’adresse de la fiche ; l’accès demande une connexion.</p>
            <h3>Sous-équipements</h3>
            {children.data?.length ? <ul>{children.data.map(c => <li key={c.id}><Link to={`/equipements/${c.id}`} className="mono">{c.tag}</Link> {c.name_fr}</li>)}</ul> : <p className="muted small">Aucun.</p>}
          </Card>
        </div>
      )}
      {tab === 'relations' && <RelationsTab id={e.id} rel={rel.data ?? []} loading={rel.isLoading} canEdit={can('equipment.update')} onChange={() => qc.invalidateQueries({ queryKey: ['eq-rel', id] })} />}
      {tab === 'travaux' && (
        <Card title="Travaux liés">{wos.isLoading ? <Loading /> : !wos.data?.length ? <Empty>Aucun OT.</Empty> : (
          <table className="table"><thead><tr><th>N°</th><th>Titre</th><th>Statut</th></tr></thead><tbody>
            {wos.data.map(r => { const w = r.work_orders as { id: string; number: string; title: string; status: string } | null; return w && <tr key={w.id}><td><Link to={`/ot/${w.id}`}>{w.number}</Link></td><td>{w.title}</td><td><Badge status={w.status} label={WO_STATUS_LABEL[w.status]} /></td></tr>; })}
          </tbody></table>)}</Card>
      )}
      {tab === 'historique' && (
        <Card title="Historique de maintenance (importé)">{hist.isLoading ? <Loading /> : !hist.data?.length ? <Empty>Aucun historique importé.</Empty> : (
          <table className="table"><thead><tr><th>Date</th><th>Poste</th><th>Type</th><th>Description</th><th>Statut</th></tr></thead><tbody>
            {hist.data.map(h => <tr key={h.id}><td>{fmtDate(h.performed_on)}</td><td>{h.shift}</td><td>{h.work_type}</td><td>{h.description}</td><td>{h.status}</td></tr>)}
          </tbody></table>)}</Card>
      )}
      {archiveOpen && <ArchiveModal id={e.id} tag={e.tag} onClose={() => setArchiveOpen(false)} onDone={() => { setArchiveOpen(false); void qc.invalidateQueries({ queryKey: ['equipment'] }); toast('ok', 'Statut mis à jour'); }} />}
    </>
  );
}

function RelationsTab({ id, rel, loading, canEdit, onChange }: { id: string; rel: Awaited<ReturnType<typeof equipmentService.relations>>; loading: boolean; canEdit: boolean; onChange: () => void }) {
  const toast = useToast();
  const [target, setTarget] = useState(''); const [type, setType] = useState('associe');
  const search = useQuery({ queryKey: ['eq-search-rel', target], queryFn: () => equipmentService.search(target, { limit: 10 }), enabled: target.length >= 2 });
  async function add(toId: string) {
    try { await equipmentService.addRelation({ from_id: id, to_id: toId, relation: type as never, source: 'saisie' }); setTarget(''); onChange(); }
    catch (e) { toast('error', userMessage(e)); }
  }
  return (
    <Card title="Relations (graphe)">
      {loading ? <Loading /> : !rel.length ? <Empty>Aucune relation enregistrée. Seules les relations fiables ou validées doivent être ajoutées.</Empty> : (
        <table className="table"><thead><tr><th>De</th><th>Relation</th><th>Vers</th><th>Source</th></tr></thead><tbody>
          {rel.map(r => { const f = r.from as { id: string; tag: string } | null; const t = r.to as { id: string; tag: string } | null; return (
            <tr key={r.id}><td><Link to={`/equipements/${f?.id}`} className="mono">{f?.tag}</Link></td><td>{r.relation.replaceAll('_', ' ')}</td><td><Link to={`/equipements/${t?.id}`} className="mono">{t?.tag}</Link></td><td className="small">{r.source}</td></tr>); })}
        </tbody></table>)}
      {canEdit && (
        <div className="inline-form">
          <select value={type} onChange={e => setType(e.target.value)} aria-label="Type de relation">
            {['contient', 'appartient_systeme', 'localise_dans', 'mesure', 'commande', 'alimente', 'protege', 'entraine', 'associe', 'depend_de'].map(t => <option key={t} value={t}>{t.replaceAll('_', ' ')}</option>)}
          </select>
          <input placeholder="TAG de l’équipement lié…" value={target} onChange={e => setTarget(e.target.value)} />
          {(search.data ?? []).filter(x => x.id !== id).slice(0, 6).map(x => <Button key={x.id} size="sm" variant="secondary" onClick={() => add(x.id)}>{x.tag}</Button>)}
        </div>
      )}
    </Card>
  );
}

function ArchiveModal({ id, tag, onClose, onDone }: { id: string; tag: string; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const deps = useQuery({ queryKey: ['eq-deps', id], queryFn: () => equipmentService.dependencies(id) });
  const [status, setStatus] = useState<'archive' | 'declasse' | 'indisponible' | 'reserve' | 'actif'>('archive');
  const [reason, setReason] = useState('');
  async function go() {
    try { await equipmentService.setStatus(id, status, reason); onDone(); } catch (e) { toast('error', userMessage(e)); }
  }
  return (
    <Modal title={`Statut de ${tag}`} onClose={onClose} footer={<><Button variant="secondary" onClick={onClose}>Annuler</Button><Button variant="danger" onClick={go} disabled={(status === 'archive' || status === 'declasse') && !reason.trim()}>Confirmer</Button></>}>
      <p>L’archivage est le comportement normal : les travaux et historiques passés restent consultables. La suppression physique n’est possible qu’en l’absence totale de dépendances, par un administrateur.</p>
      <h3>Dépendances</h3>
      {deps.isLoading ? <Loading /> : <ul className="deps">{Object.entries(deps.data ?? {}).map(([k, v]) => <li key={k} className={v ? 'has' : ''}>{DEP_LABEL[k] ?? k} : <b>{v}</b></li>)}</ul>}
      {(deps.data?.open_work_orders ?? 0) > 0 && <div className="alert alert-warn">{deps.data!.open_work_orders} OT encore ouverts : à traiter ou réaffecter.</div>}
      <Field label="Nouveau statut"><select value={status} onChange={e => setStatus(e.target.value as typeof status)}>
        <option value="archive">Archivé</option><option value="declasse">Déclassé</option><option value="indisponible">Indisponible</option><option value="reserve">En réserve</option><option value="actif">Actif (réactiver)</option></select></Field>
      <Field label="Motif" required={status === 'archive' || status === 'declasse'}><textarea value={reason} onChange={e => setReason(e.target.value)} rows={2} /></Field>
    </Modal>
  );
}
