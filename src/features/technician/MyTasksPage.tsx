import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/app/AuthProvider';
import { technicianService } from '@/services/technicianService';
import { Badge, Empty, ErrorBox, Loading, Tabs } from '@/components/ui';
import { ACK_LABEL, addDays, DAYS_SHORT, fmtDate, fmtDateTime, mondayOf, SLOTS, WO_STATUS_LABEL } from '@/lib/format';

type Tab = 'jour' | 'poste' | 'semaine' | 'a_traiter' | 'tout';
function currentSlot(d = new Date()): string { const h = d.getHours(); return h >= 6 && h < 14 ? 'S1' : h >= 14 && h < 22 ? 'S2' : 'S3'; }

export function MyTasksPage() {
  const { staff } = useAuth();
  const [tab, setTab] = useState<Tab>('jour');
  const q = useQuery({ queryKey: ['my-assignments', staff?.id], queryFn: () => technicianService.myAssignments(staff!.id), enabled: !!staff, refetchInterval: 120_000 });
  if (!staff) return <div className="alert alert-warn">Votre compte n’est relié à aucune fiche personnel. Contactez l’administrateur GMAO.</div>;
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;

  const today = new Date().toISOString().slice(0, 10);
  const week = mondayOf();
  const rows = (q.data?.data ?? []).map(a => {
    const pi = a.plan_items as { day_index: number; slot: string; planned_hours: number | null; weekly_plans: { week_start: string } | null } | null;
    const date = pi?.weekly_plans ? addDays(pi.weekly_plans.week_start, pi.day_index) : null;
    return { a, pi, date, wo: a.work_orders as NonNullable<typeof a.work_orders> };
  }).filter(r => r.wo);
  const open = (r: (typeof rows)[number]) => !['cloture', 'annule'].includes(r.wo.status);
  const filtered = rows.filter(r => {
    if (tab === 'jour') return r.date === today && open(r);
    if (tab === 'poste') return r.date === today && open(r) && (r.pi?.slot === currentSlot() || r.pi?.slot === 'NORMAL');
    if (tab === 'semaine') return r.date != null && r.date >= week && r.date <= addDays(week, 6);
    if (tab === 'a_traiter') return ['non_consulte', 'consulte'].includes(r.a.ack_status) && open(r);
    return true;
  }).sort((x, y) => (x.date ?? '').localeCompare(y.date ?? '') || (x.wo.priority ?? '').localeCompare(y.wo.priority ?? ''));
  const pending = rows.filter(r => ['non_consulte', 'consulte'].includes(r.a.ack_status) && open(r)).length;

  return (
    <div className="mobile-page">
      <h1>Mes tâches</h1>
      {q.data?.fromCache && <div className="alert alert-warn">Hors ligne : données du {fmtDateTime(q.data.at)} (cache local).</div>}
      {pending > 0 && <div className="alert alert-info">{pending} travail(aux) à confirmer (prise de connaissance / acceptation).</div>}
      <Tabs<Tab> value={tab} onChange={setTab} tabs={[{ id: 'jour', label: 'Aujourd’hui' }, { id: 'poste', label: 'Mon poste' }, { id: 'semaine', label: 'Semaine' }, { id: 'a_traiter', label: 'À confirmer', count: pending }, { id: 'tout', label: 'Tout' }]} />
      {!filtered.length ? <Empty>Aucune tâche dans cette vue.</Empty> : (
        <ul className="task-cards">{filtered.map(({ a, pi, date, wo }) => (
          <li key={a.id}>
            <Link to={`/mes-taches/${a.id}`} className={`task-card prio-${wo.priority}`}>
              <div className="tc-top"><b>{wo.number}</b><Badge status={a.ack_status} label={ACK_LABEL[a.ack_status]} /><Badge status={wo.status} label={WO_STATUS_LABEL[wo.status]} /></div>
              <div className="tc-title">{wo.title}</div>
              <div className="tc-meta">{date ? `${DAYS_SHORT[pi!.day_index]} ${fmtDate(date)} · ${SLOTS.find(s => s.code === pi!.slot)?.label}` : 'Affectation directe'}{pi?.planned_hours ? ` · ${pi.planned_hours} h` : ''}{wo.loto_required && ' · LOTO'}</div>
              <div className="tc-tags mono">{wo.work_order_equipment.map(x => x.equipment?.tag).filter(Boolean).join(' | ')}</div>
            </Link>
          </li>))}</ul>)}
    </div>
  );
}
