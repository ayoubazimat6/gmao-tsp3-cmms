import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { inventoryService } from '@/services/miscService';
import { useAuth } from '@/app/AuthProvider';
import { Button, Card, Empty, Field, Loading, Modal, PageHeader, Tabs, useToast } from '@/components/ui';
import { fmtDateTime } from '@/lib/format';
import { userMessage } from '@/lib/errors';

type MoveType = Parameters<typeof inventoryService.move>[1];
const MOVE_LABEL: Record<string, string> = { reception: 'Réception', entree: 'Entrée', sortie: 'Sortie', sortie_ot: 'Sortie OT', retour: 'Retour', transfert_in: 'Transfert entrant', transfert_out: 'Transfert sortant', ajustement_plus: 'Ajustement +', ajustement_moins: 'Ajustement −', rebut: 'Mise au rebut' };

export function InventoryPage() {
  const { can } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const [tab, setTab] = useState<'stock' | 'mouvements'>('stock');
  const stock = useQuery({ queryKey: ['stock'], queryFn: inventoryService.stock });
  const moves = useQuery({ queryKey: ['moves'], queryFn: () => inventoryService.movements(), enabled: tab === 'mouvements' });
  const [mv, setMv] = useState<{ item: string; type: MoveType; qty: string; reason: string; ref: string } | null>(null);
  const [newItem, setNewItem] = useState<{ code: string; name: string; unit: string; reorder: string; critical: boolean } | null>(null);
  const refresh = () => { void qc.invalidateQueries({ queryKey: ['stock'] }); void qc.invalidateQueries({ queryKey: ['moves'] }); };
  return (
    <>
      <PageHeader title="Magasin — pièces de rechange" subtitle="Le stock est la somme des mouvements historisés : aucune modification directe."
        actions={<>{can('inventory.manage') && <Button variant="secondary" onClick={() => setNewItem({ code: '', name: '', unit: 'pcs', reorder: '', critical: false })}>+ Article</Button>}{can('inventory.move') && <Button onClick={() => setMv({ item: '', type: 'reception', qty: '1', reason: '', ref: '' })}>+ Mouvement</Button>}</>} />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'stock', label: 'Stock' }, { id: 'mouvements', label: 'Mouvements' }]} />
      {tab === 'stock' && <Card>{stock.isLoading ? <Loading /> : !stock.data?.length ? <Empty>Aucun article.</Empty> : (
        <table className="table"><thead><tr><th>Code</th><th>Désignation</th><th>En stock</th><th>Réservé</th><th>Disponible</th><th>Seuil</th></tr></thead><tbody>
          {stock.data.map(s => <tr key={s.item_id!} className={s.reorder_point != null && (s.on_hand ?? 0) <= s.reorder_point ? 'row-warn' : ''}><td className="mono">{s.code}</td><td>{s.name}{s.is_critical && <span className="badge tone-danger">critique</span>}</td><td>{s.on_hand} {s.unit}</td><td>{s.reserved}</td><td><b>{s.available}</b></td><td>{s.reorder_point ?? '—'}</td></tr>)}
        </tbody></table>)}</Card>}
      {tab === 'mouvements' && <Card>{moves.isLoading ? <Loading /> : (
        <table className="table"><thead><tr><th>Date</th><th>Article</th><th>Type</th><th>Qté</th><th>Motif</th><th>Référence</th></tr></thead><tbody>
          {(moves.data ?? []).map(m => <tr key={m.id}><td>{fmtDateTime(m.moved_at)}</td><td>{m.inventory_items?.code}</td><td>{MOVE_LABEL[m.move_type]}</td><td>{m.quantity}</td><td>{m.reason}</td><td>{m.work_orders?.number ?? m.reference}</td></tr>)}
        </tbody></table>)}</Card>}
      {mv && (
        <Modal title="Nouveau mouvement de stock" onClose={() => setMv(null)} footer={<><Button variant="secondary" onClick={() => setMv(null)}>Annuler</Button>
          <Button disabled={!mv.item || !mv.reason.trim() || !(Number(mv.qty) > 0)} onClick={async () => { try { await inventoryService.move(mv.item, mv.type, Number(mv.qty), mv.reason.trim(), mv.ref || undefined); setMv(null); refresh(); toast('ok', 'Mouvement enregistré'); } catch (e) { toast('error', userMessage(e)); } }}>Enregistrer</Button></>}>
          <Field label="Article" required><select value={mv.item} onChange={e => setMv({ ...mv, item: e.target.value })}><option value="">—</option>{(stock.data ?? []).map(s => <option key={s.item_id!} value={s.item_id!}>{s.code} — {s.name}</option>)}</select></Field>
          <div className="form-grid">
            <Field label="Type"><select value={mv.type} onChange={e => setMv({ ...mv, type: e.target.value as MoveType })}>{(['reception', 'entree', 'sortie', 'retour', 'ajustement_plus', 'ajustement_moins', 'rebut'] as const).map(t => <option key={t} value={t}>{MOVE_LABEL[t]}</option>)}</select></Field>
            <Field label="Quantité" required><input type="number" min="0.01" step="any" value={mv.qty} onChange={e => setMv({ ...mv, qty: e.target.value })} /></Field>
          </div>
          <Field label="Motif" required><input value={mv.reason} onChange={e => setMv({ ...mv, reason: e.target.value })} /></Field>
          <Field label="Référence (BL, bon, inventaire…)"><input value={mv.ref} onChange={e => setMv({ ...mv, ref: e.target.value })} /></Field>
        </Modal>
      )}
      {newItem && (
        <Modal title="Nouvel article" onClose={() => setNewItem(null)} footer={<><Button variant="secondary" onClick={() => setNewItem(null)}>Annuler</Button>
          <Button disabled={!newItem.code.trim() || !newItem.name.trim()} onClick={async () => { try { await inventoryService.createItem({ code: newItem.code.trim(), name: newItem.name.trim(), unit: newItem.unit, reorder_point: newItem.reorder ? Number(newItem.reorder) : null, is_critical: newItem.critical }); setNewItem(null); refresh(); } catch (e) { toast('error', userMessage(e)); } }}>Créer</Button></>}>
          <div className="form-grid">
            <Field label="Code article" required><input value={newItem.code} onChange={e => setNewItem({ ...newItem, code: e.target.value })} /></Field>
            <Field label="Désignation" required><input value={newItem.name} onChange={e => setNewItem({ ...newItem, name: e.target.value })} /></Field>
            <Field label="Unité"><input value={newItem.unit} onChange={e => setNewItem({ ...newItem, unit: e.target.value })} /></Field>
            <Field label="Seuil de réapprovisionnement"><input type="number" value={newItem.reorder} onChange={e => setNewItem({ ...newItem, reorder: e.target.value })} /></Field>
          </div>
          <label className="chk"><input type="checkbox" checked={newItem.critical} onChange={e => setNewItem({ ...newItem, critical: e.target.checked })} /> Pièce critique</label>
          <p className="small muted">Le stock initial se saisit ensuite par un mouvement « Réception ».</p>
        </Modal>
      )}
    </>
  );
}
