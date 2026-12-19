/**
 * Cache local (IndexedDB) et file d'attente des opérations créées hors ligne.
 * - La base distante reste la source de vérité ; rien n'est « visible des autres » avant synchronisation.
 * - Chaque opération porte un identifiant client (client_op_id) : un rejeu ne crée pas de doublon.
 * - Les mises à jour portent la version attendue : un écart = conflit présenté à l'utilisateur.
 * - Le cache n'est PAS chiffré : il est purgé à la déconnexion (appareils partagés).
 */
const DB_NAME = 'gmao-tsp3';
const DB_VERSION = 1;

export type QueuedOp =
  | { id: string; kind: 'wo_comment'; createdAt: string; status: OpStatus; error?: string; payload: { work_order_id: string; comment: string; type: 'comment' | 'measurement' | 'part_request'; data?: unknown } }
  | { id: string; kind: 'wo_update'; createdAt: string; status: OpStatus; error?: string; payload: { work_order_id: string; expected_version: number; patch: Record<string, unknown> } };
export type OpStatus = 'en_attente' | 'en_cours' | 'synchronise' | 'conflit' | 'echec';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('IndexedDB indisponible')); return; }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('cache')) db.createObjectStore('cache');
      if (!db.objectStoreNames.contains('queue')) db.createObjectStore('queue', { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const r = fn(t.objectStore(store));
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

export async function cacheSet(key: string, value: unknown): Promise<void> {
  await tx('cache', 'readwrite', s => s.put({ value, at: new Date().toISOString() }, key));
}
export async function cacheGet<T>(key: string): Promise<{ value: T; at: string } | undefined> {
  try { return await tx('cache', 'readonly', s => s.get(key)); } catch { return undefined; }
}

export async function enqueue(op: Omit<QueuedOp, 'id' | 'createdAt' | 'status'> & { id?: string }): Promise<QueuedOp> {
  const full = { ...op, id: op.id ?? crypto.randomUUID(), createdAt: new Date().toISOString(), status: 'en_attente' } as QueuedOp;
  await tx('queue', 'readwrite', s => s.put(full));
  notify();
  return full;
}
export async function listQueue(): Promise<QueuedOp[]> {
  try {
    const all = await tx<QueuedOp[]>('queue', 'readonly', s => s.getAll() as IDBRequest<QueuedOp[]>);
    return all.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  } catch { return []; }
}
export async function updateOp(op: QueuedOp): Promise<void> { await tx('queue', 'readwrite', s => s.put(op)); notify(); }
export async function removeOp(id: string): Promise<void> { await tx('queue', 'readwrite', s => s.delete(id)); notify(); }

export async function clearOfflineCache(): Promise<void> {
  try {
    await tx('cache', 'readwrite', s => s.clear());
    await tx('queue', 'readwrite', s => s.clear());
  } catch { /* pas d'IndexedDB (tests) */ }
  notify();
}

// ---- Abonnement simple pour l'indicateur de synchronisation --------------------------
const listeners = new Set<() => void>();
export function subscribeQueue(fn: () => void): () => void { listeners.add(fn); return () => listeners.delete(fn); }
function notify() { listeners.forEach(f => f()); }

/** Exécuteur injectable (facilite les tests) */
export interface SyncExecutor {
  comment(op: Extract<QueuedOp, { kind: 'wo_comment' }>): Promise<void>;
  /** Retourne false si la version attendue ne correspond plus (conflit). */
  update(op: Extract<QueuedOp, { kind: 'wo_update' }>): Promise<boolean>;
}

let syncing = false;
export async function syncQueue(exec: SyncExecutor): Promise<{ done: number; conflicts: number; failed: number }> {
  if (syncing) return { done: 0, conflicts: 0, failed: 0 };
  syncing = true;
  let done = 0, conflicts = 0, failed = 0;
  try {
    for (const op of await listQueue()) {
      if (op.status !== 'en_attente' && op.status !== 'echec') continue;
      await updateOp({ ...op, status: 'en_cours' });
      try {
        if (op.kind === 'wo_comment') { await exec.comment(op); }
        else if (!(await exec.update(op))) { await updateOp({ ...op, status: 'conflit', error: 'Modifié entre-temps par un autre utilisateur' }); conflicts++; continue; }
        await removeOp(op.id);
        done++;
      } catch (e) {
        await updateOp({ ...op, status: 'echec', error: e instanceof Error ? e.message : String(e) });
        failed++;
      }
    }
  } finally { syncing = false; }
  return { done, conflicts, failed };
}
