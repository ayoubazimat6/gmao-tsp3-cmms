import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { dashboardService } from '@/services/miscService';
import { Badge, Card, ErrorBox, Loading, PageHeader, Empty } from '@/components/ui';
import { fmtDateTime, WO_STATUS_LABEL, WO_TYPE_LABEL } from '@/lib/format';

const KIND_LABEL: Record<string, string> = {
  plan_non_diffuse: 'Plans validés non diffusés', plan_modifie: 'Plans modifiés après diffusion', plan_brouillon_proche: 'Plans encore en préparation',
  non_consulte: 'Travaux non consultés', non_accepte: 'Travaux non acceptés', clarification: 'Clarifications / blocages signalés',
  bloque: 'OT bloqués', a_verifier: 'Comptes rendus à vérifier', reporte_non_replanifie: 'Reportés non replanifiés',
  en_retard: 'En retard', sans_affectation: 'Planifiés sans affectation',
};
const ORDER = Object.keys(KIND_LABEL);

export function DashboardPage() {
  const pending = useQuery({ queryKey: ['pending'], queryFn: dashboardService.pending, refetchInterval: 60_000 });
  const counts = useQuery({ queryKey: ['wo-counts'], queryFn: dashboardService.woCounts });
  const groups = new Map<string, NonNullable<typeof pending.data>>();
  (pending.data ?? []).forEach(p => { const g = groups.get(p.kind) ?? []; g.push(p); groups.set(p.kind, g); });
  const c = counts.data;
  const st = (k: string) => c?.byStatus[k] ?? 0;
  const issued = st('diffuse') + st('pris_en_charge') + st('en_cours') + st('en_pause') + st('termine_technique') + st('a_verifier') + st('cloture');
  const planned = issued + st('valide') + st('a_diffuser');

  return (
    <>
      <PageHeader title="Tableau de bord" subtitle="Actions en attente d’abord, indicateurs ensuite." />
      <ErrorBox error={pending.error} />
      <div className="kpis">
        <div className="kpi"><span>Travaux validés ou diffusés</span><strong>{planned}</strong></div>
        <div className="kpi"><span>Taux de diffusion</span><strong>{planned ? Math.round((issued / planned) * 100) + ' %' : '—'}</strong><small>diffusés / (validés + diffusés)</small></div>
        <div className="kpi"><span>En cours</span><strong>{st('en_cours') + st('pris_en_charge')}</strong></div>
        <div className="kpi"><span>À vérifier</span><strong>{st('termine_technique') + st('a_verifier')}</strong></div>
        <div className="kpi"><span>Bloqués</span><strong>{st('bloque') + st('attente_pdr') + st('attente_consignation')}</strong></div>
        <div className="kpi"><span>Clôturés</span><strong>{st('cloture')}</strong></div>
      </div>
      <Card title={`Actions en attente (${pending.data?.length ?? 0})`}>
        {pending.isLoading ? <Loading /> : !pending.data?.length ? <Empty>Aucune action en attente.</Empty> : (
          <div className="pending-groups">
            {ORDER.filter(k => groups.has(k)).map(k => (
              <div key={k} className="pending-group">
                <h3>{KIND_LABEL[k]} <span className="count">{groups.get(k)!.length}</span></h3>
                <ul>
                  {groups.get(k)!.slice(0, 15).map(p => (
                    <li key={p.kind + p.entity_id + p.label} className={`sev-${p.severity}`}>
                      <Link to={p.entity === 'weekly_plans' ? `/planning/${p.entity_id}` : `/ot/${p.entity_id}`}>{p.label}</Link>
                      {p.detail && <span className="muted"> — {p.detail}</span>}
                      <span className="muted small"> · {fmtDateTime(p.since)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </Card>
      {c && (
        <div className="grid-2">
          <Card title="OT par statut">
            <ul className="bars">{Object.entries(c.byStatus).sort((a, b) => b[1] - a[1]).map(([k, v]) => (
              <li key={k}><Badge status={k} label={WO_STATUS_LABEL[k] ?? k} /><span className="bar" style={{ width: `${(v / c.total) * 100}%` }} /><b>{v}</b></li>))}</ul>
          </Card>
          <Card title="Répartition par type">
            <ul className="bars">{Object.entries(c.byType).sort((a, b) => b[1] - a[1]).map(([k, v]) => (
              <li key={k}><span className="lbl">{WO_TYPE_LABEL[k] ?? k}</span><span className="bar" style={{ width: `${(v / c.total) * 100}%` }} /><b>{v}</b></li>))}</ul>
            <p className="small muted">MTTR, MTBF et disponibilité ne sont pas calculés tant que les durées d’arrêt et définitions ne sont pas saisies.</p>
          </Card>
        </div>
      )}
    </>
  );
}
