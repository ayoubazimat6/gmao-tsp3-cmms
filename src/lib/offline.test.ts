import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { clearOfflineCache, enqueue, listQueue, syncQueue, type SyncExecutor } from './offline';

describe('file hors ligne', () => {
  beforeEach(async () => { await clearOfflineCache(); });

  it('G3/G4 une observation créée hors ligne est dans la file', async () => {
    await enqueue({ kind: 'wo_comment', payload: { work_order_id: 'wo1', comment: 'Bruit roulement côté accouplement', type: 'measurement' } });
    const q = await listQueue();
    expect(q).toHaveLength(1);
    expect(q[0]?.status).toBe('en_attente');
  });

  it('G5 synchronise sans doublon (même client_op_id rejoué une seule fois)', async () => {
    const seen = new Set<string>(); let inserted = 0;
    const exec: SyncExecutor = {
      comment: async op => { if (!seen.has(op.id)) { seen.add(op.id); inserted++; } },
      update: async () => true,
    };
    await enqueue({ kind: 'wo_comment', payload: { work_order_id: 'wo1', comment: 'Mesure 1', type: 'comment' } });
    const r1 = await syncQueue(exec);
    const r2 = await syncQueue(exec);
    expect(r1.done).toBe(1); expect(r2.done).toBe(0); expect(inserted).toBe(1);
    expect(await listQueue()).toHaveLength(0);
  });

  it('G6 un conflit de version est conservé pour résolution contrôlée', async () => {
    await enqueue({ kind: 'wo_update', payload: { work_order_id: 'wo1', expected_version: 3, patch: { tools: 'Multimètre' } } });
    const r = await syncQueue({ comment: async () => {}, update: async () => false });
    expect(r.conflicts).toBe(1);
    const q = await listQueue();
    expect(q[0]?.status).toBe('conflit');
  });

  it('une erreur réseau laisse l’opération en échec, rejouable', async () => {
    await enqueue({ kind: 'wo_comment', payload: { work_order_id: 'wo1', comment: 'x y z', type: 'comment' } });
    const r = await syncQueue({ comment: async () => { throw new Error('Failed to fetch'); }, update: async () => true });
    expect(r.failed).toBe(1);
    const r2 = await syncQueue({ comment: async () => {}, update: async () => true });
    expect(r2.done).toBe(1);
  });
});
