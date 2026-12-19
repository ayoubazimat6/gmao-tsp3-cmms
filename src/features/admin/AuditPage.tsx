import { useQuery } from '@tanstack/react-query';
import { adminService } from '@/services/miscService';
import { Card, Loading, PageHeader } from '@/components/ui';
import { fmtDateTime } from '@/lib/format';

export function AuditPage() {
  const q = useQuery({ queryKey: ['audit'], queryFn: () => adminService.audit(300) });
  return (
    <>
      <PageHeader title="Journal d’audit" subtitle="Qui, quand, quoi — valeurs avant/après (sans secrets)." />
      <Card>{q.isLoading ? <Loading /> : (
        <div className="table-wrap"><table className="table small"><thead><tr><th>Date</th><th>Action</th><th>Objet</th><th>Modifications</th></tr></thead><tbody>
          {(q.data ?? []).map(a => <tr key={a.id}><td>{fmtDateTime(a.at)}</td><td>{a.action}</td><td>{a.entity} <span className="mono muted">{a.entity_id?.slice(0, 8)}</span></td>
            <td className="mono audit-diff">{a.new_values ? JSON.stringify(a.new_values).slice(0, 220) : ''}{a.comment && <div>{a.comment}</div>}</td></tr>)}
        </tbody></table></div>)}</Card>
    </>
  );
}
