import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { equipmentService, type Location } from '@/services/equipmentService';
import { useAuth } from '@/app/AuthProvider';
import { Badge, Card, ErrorBox, Loading, PageHeader, Empty } from '@/components/ui';
import { EQ_STATUS_LABEL } from '@/lib/format';

function LocationTree({ locations, value, onChange }: { locations: Location[]; value: string | null; onChange: (id: string | null) => void }) {
  const children = useMemo(() => {
    const m = new Map<string | null, Location[]>();
    locations.forEach(l => { const k = l.parent_id; m.set(k, [...(m.get(k) ?? []), l]); });
    return m;
  }, [locations]);
  const render = (parent: string | null, depth: number): React.ReactNode =>
    (children.get(parent) ?? []).map(l => (
      <li key={l.id}>
        <button className={`tree-node ${value === l.id ? 'active' : ''}`} style={{ paddingLeft: 8 + depth * 14 }} onClick={() => onChange(value === l.id ? null : l.id)}>
          {l.name} <small className="muted">{l.code}</small>
        </button>
        <ul>{render(l.id, depth + 1)}</ul>
      </li>
    ));
  return <ul className="tree"><li><button className={`tree-node ${!value ? 'active' : ''}`} onClick={() => onChange(null)}>Toutes les localisations</button></li>{render(null, 0)}</ul>;
}

export function EquipmentListPage() {
  const { can } = useAuth();
  const [q, setQ] = useState('');
  const [loc, setLoc] = useState<string | null>(null);
  const [archived, setArchived] = useState(false);
  const locations = useQuery({ queryKey: ['locations'], queryFn: equipmentService.locations });
  const list = useQuery({ queryKey: ['equipment', q, loc, archived], queryFn: () => equipmentService.search(q, { locationId: loc, includeArchived: archived }) });

  return (
    <>
      <PageHeader title="Équipements" subtitle="Référentiel : arbre de localisation, recherche par TAG, désignation ou famille."
        actions={can('equipment.create') && <Link className="btn btn-primary" to="/equipements/nouveau">+ Ajouter un équipement</Link>} />
      <div className="split">
        <Card title="Localisations" className="split-side">
          {locations.isLoading ? <Loading /> : <LocationTree locations={locations.data ?? []} value={loc} onChange={setLoc} />}
        </Card>
        <Card className="split-main" title={<input className="search" placeholder="Rechercher TAG, désignation, famille…" value={q} onChange={e => setQ(e.target.value)} aria-label="Rechercher" />}
          actions={<label className="chk"><input type="checkbox" checked={archived} onChange={e => setArchived(e.target.checked)} /> Inclure archivés / déclassés</label>}>
          <ErrorBox error={list.error} />
          {list.isLoading ? <Loading /> : !list.data?.length ? <Empty>Aucun équipement.</Empty> : (
            <div className="table-wrap"><table className="table">
              <thead><tr><th>TAG</th><th>Désignation</th><th>Famille</th><th>Localisation</th><th>Criticité</th><th>Statut</th></tr></thead>
              <tbody>{list.data.map(e => (
                <tr key={e.id}>
                  <td><Link to={`/equipements/${e.id}`} className="mono">{e.tag}</Link></td>
                  <td>{e.name_fr ?? e.name_en ?? <span className="muted">à compléter</span>}</td>
                  <td>{e.family_code ?? '—'}</td>
                  <td>{(e.locations as { name: string } | null)?.name ?? <span className="muted">non localisé</span>}</td>
                  <td>{e.criticality ?? '—'}</td>
                  <td><Badge status={e.status} label={EQ_STATUS_LABEL[e.status]} /></td>
                </tr>))}</tbody>
            </table>{list.data.length >= 200 && <p className="small muted">200 premiers résultats : affinez la recherche.</p>}</div>
          )}
        </Card>
      </div>
    </>
  );
}
