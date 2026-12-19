import { useEffect, useState } from 'react';
import { listQueue, subscribeQueue, syncQueue, type QueuedOp } from '@/lib/offline';
import { supabase } from '@/lib/supabase';
import { workOrderService } from '@/services/workOrderService';

const executor = {
  comment: async (op: Extract<QueuedOp, { kind: 'wo_comment' }>) => {
    await workOrderService.comment(op.payload.work_order_id, op.payload.comment, op.payload.type, op.id, op.payload.data);
  },
  update: async (op: Extract<QueuedOp, { kind: 'wo_update' }>) => {
    const { data, error } = await supabase.from('work_orders').update(op.payload.patch as never).eq('id', op.payload.work_order_id).eq('version', op.payload.expected_version).select('id');
    if (error) throw error;
    return (data ?? []).length > 0;
  },
};

/** Indicateur : en ligne / hors ligne / synchronisation / synchronisé / conflit / échec */
export function SyncIndicator() {
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  const [queue, setQueue] = useState<QueuedOp[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const refresh = () => { void listQueue().then(setQueue); };
    refresh();
    const unsub = subscribeQueue(refresh);
    const on = () => { setOnline(true); void run(); };
    const off = () => setOnline(false);
    window.addEventListener('online', on); window.addEventListener('offline', off);
    return () => { unsub(); window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);

  async function run() {
    setBusy(true);
    try { await syncQueue(executor); } finally { setBusy(false); }
  }

  const pending = queue.filter(q => q.status === 'en_attente' || q.status === 'echec').length;
  const conflicts = queue.filter(q => q.status === 'conflit').length;
  let label = 'En ligne', tone = 'ok';
  if (!online) { label = pending ? `Hors ligne · ${pending} en attente` : 'Hors ligne'; tone = 'warn'; }
  else if (busy) { label = 'Synchronisation…'; tone = 'info'; }
  else if (conflicts) { label = `${conflicts} conflit(s)`; tone = 'danger'; }
  else if (pending) { label = `${pending} à synchroniser`; tone = 'warn'; }
  else if (queue.length === 0) { label = 'Synchronisé'; }
  return (
    <button className={`sync tone-${tone}`} title="État de synchronisation" onClick={() => online && void run()} disabled={!online || busy}>
      <span className="dot" aria-hidden />{label}
    </button>
  );
}
