import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { planningService } from '@/services/planningService';
import { equipmentService } from '@/services/equipmentService';
import { useAuth } from '@/app/AuthProvider';
import { Badge, Button, Card, Empty, Loading, PageHeader, useToast } from '@/components/ui';
import { addDays, fmtDate, fmtDateTime, isoWeek, mondayOf, PLAN_STATUS_LABEL } from '@/lib/format';
import { userMessage } from '@/lib/errors';

export function PlanningListPage() {
  const { can } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const plans = useQuery({ queryKey: ['plans'], queryFn: planningService.list });
  const sites = useQuery({ queryKey: ['sites'], queryFn: equipmentService.sites });
  const [week, setWeek] = useState(addDays(mondayOf(), 7));
  async function open() {
    try { const p = await planningService.getOrCreate(sites.data![0]!.id, mondayOf(new Date(week + 'T00:00:00'))); nav(`/planning/${p.id}`); }
    catch (e) { toast('error', userMessage(e)); }
  }
  return (
    <>
      <PageHeader title="Planning hebdomadaire & diffusion" subtitle="Préparer → valider → diffuser. Aucun plan validé ne doit rester non diffusé." />
      {can('planning.edit') && (
        <Card title="Préparer une semaine">
          <div className="inline-form"><input type="date" value={week} onChange={e => setWeek(e.target.value)} aria-label="Semaine" /><span className="muted">semaine {isoWeek(mondayOf(new Date(week + 'T00:00:00')))} (du lundi {fmtDate(mondayOf(new Date(week + 'T00:00:00')))})</span>
            <Button onClick={open} disabled={!sites.data?.length}>Ouvrir / créer le plan</Button></div>
        </Card>
      )}
      <Card title="Plans">
        {plans.isLoading ? <Loading /> : !plans.data?.length ? <Empty>Aucun plan.</Empty> : (
          <table className="table"><thead><tr><th>Semaine</th><th>Statut</th><th>Version diffusée</th><th>Échéance de diffusion</th></tr></thead><tbody>
            {plans.data.map(p => <tr key={p.id}><td><Link to={`/planning/${p.id}`}>S{isoWeek(p.week_start)} — {fmtDate(p.week_start)}</Link></td><td><Badge status={p.status} label={PLAN_STATUS_LABEL[p.status]} /></td><td>{p.current_version || '—'}</td>
              <td className={p.status === 'valide' && p.publish_deadline && p.publish_deadline < new Date().toISOString() ? 'ko-text' : ''}>{fmtDateTime(p.publish_deadline)}</td></tr>)}
          </tbody></table>)}
      </Card>
    </>
  );
}
