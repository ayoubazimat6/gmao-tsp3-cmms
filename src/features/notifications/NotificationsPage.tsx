import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { notificationService } from '@/services/miscService';
import { Button, Card, Empty, Loading, PageHeader } from '@/components/ui';
import { fmtDateTime } from '@/lib/format';

export function NotificationsPage() {
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ['notifications'], queryFn: notificationService.list });
  const markAll = async () => { await notificationService.markRead(); void qc.invalidateQueries({ queryKey: ['notifications'] }); void qc.invalidateQueries({ queryKey: ['notif-count'] }); };
  const open = async (id: string) => { await notificationService.markRead([id]); void qc.invalidateQueries({ queryKey: ['notif-count'] }); };
  return (
    <>
      <PageHeader title="Notifications" actions={<Button variant="secondary" onClick={markAll}>Tout marquer comme lu</Button>} />
      <Card>{list.isLoading ? <Loading /> : !list.data?.length ? <Empty>Aucune notification.</Empty> : (
        <ul className="notifs">{list.data.map(n => (
          <li key={n.id} className={`${n.read_at ? 'read' : 'unread'} prio-${n.priority}`}>
            <div><b>{n.title}</b><span className="small muted"> · {fmtDateTime(n.created_at)}</span></div>
            {n.body && <div>{n.body}</div>}
            {n.link && <Link to={n.link} onClick={() => open(n.id)}>Ouvrir</Link>}
          </li>))}</ul>)}</Card>
    </>
  );
}
