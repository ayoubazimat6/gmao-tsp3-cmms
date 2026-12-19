import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { workOrderService } from '@/services/workOrderService';
import { Badge, Card, Empty, ErrorBox, Loading, PageHeader } from '@/components/ui';
import { fmtDate, PRIORITY_LABEL, WO_STATUS_LABEL, WO_TYPE_LABEL } from '@/lib/format';
import { useAuth } from '@/app/AuthProvider';

const GROUPS: Record<string, string[]> = {
  'En préparation': ['brouillon', 'a_completer', 'pret_a_valider'],
  'Validés / à diffuser': ['valide', 'a_diffuser'],
  'Diffusés / en exécution': ['diffuse', 'pris_en_charge', 'en_cours', 'en_pause'],
  'Bloqués / attente': ['bloque', 'attente_pdr', 'attente_consignation', 'reporte'],
  'À vérifier': ['termine_technique', 'a_verifier'],
  'Clôturés / annulés': ['cloture', 'annule', 'refuse'],
};

export function WorkOrderListPage() {
  const { can } = useAuth();
  const [q, setQ] = useState('');
  const [group, setGroup] = useState<string>('');
  const list = useQuery({ queryKey: ['wo-list', q, group], queryFn: () => workOrderService.list({ q, status: group ? GROUPS[group] : undefined }) });
  const exportCsv = () => {
    const rows = list.data ?? [];
    const head = ['Numéro', 'Titre', 'Type', 'Statut', 'Priorité', 'Spécialité', 'Équipements', 'Date souhaitée'];
    const esc = (v: unknown) => `"${String(v ?? '').replaceAll('"', '""')}"`;
    const csv = [head.join(';'), ...rows.map(w => [w.number, w.title, WO_TYPE_LABEL[w.wo_type], WO_STATUS_LABEL[w.status], w.priority, w.specialty,
      (w.work_order_equipment as { equipment: { tag: string } | null }[]).map(x => x.equipment?.tag).join('|'), w.desired_start].map(esc).join(';'))].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `ot_${new Date().toISOString().slice(0, 10)}.csv`; a.click();
  };
  return (
    <>
      <PageHeader title="Ordres de travail" actions={<>{can('work_orders.export') && <button className="btn btn-secondary" onClick={exportCsv}>Exporter CSV</button>}{can('work_orders.create') && <Link to="/ot/nouveau" className="btn btn-primary">+ Nouvel OT</Link>}</>} />
      <Card title={<input className="search" placeholder="N° ou titre…" value={q} onChange={e => setQ(e.target.value)} aria-label="Rechercher" />}
        actions={<select value={group} onChange={e => setGroup(e.target.value)} aria-label="Filtrer"><option value="">Tous les statuts</option>{Object.keys(GROUPS).map(g => <option key={g}>{g}</option>)}</select>}>
        <ErrorBox error={list.error} />
        {list.isLoading ? <Loading /> : !list.data?.length ? <Empty>Aucun OT.</Empty> : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>N°</th><th>Titre</th><th>Type</th><th>Équipements</th><th>Priorité</th><th>Statut</th><th>Souhaité</th></tr></thead>
            <tbody>{list.data.map(w => (
              <tr key={w.id}>
                <td><Link to={`/ot/${w.id}`}>{w.number}</Link></td>
                <td>{w.title}{w.loto_required && <span className="badge tone-danger" title={`LOTO : ${w.loto_status}`}>LOTO</span>}</td>
                <td>{WO_TYPE_LABEL[w.wo_type]}</td>
                <td className="mono small">{(w.work_order_equipment as { equipment: { tag: string } | null }[]).map(x => x.equipment?.tag).filter(Boolean).slice(0, 4).join(' | ')}</td>
                <td>{PRIORITY_LABEL[w.priority]}</td>
                <td><Badge status={w.status} label={WO_STATUS_LABEL[w.status]} /></td>
                <td>{fmtDate(w.desired_start)}</td>
              </tr>))}</tbody>
          </table></div>)}
      </Card>
    </>
  );
}
