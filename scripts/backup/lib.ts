import { query } from '../import/lib/run';

export const FORMAT = 'gmao-cmms-backup';
export const FORMAT_VERSION = 1;

export interface ForeignKey { column: string; ref: string; nullable: boolean }
export interface TableInfo { name: string; columns: string[]; fks: ForeignKey[] }

/** Tables métier du schéma public, colonnes insérables (hors colonnes générées) et clés étrangères. */
export function schemaInfo(dbUrl: string): TableInfo[] {
  return JSON.parse(query(dbUrl, `
    select coalesce(json_agg(json_build_object('name', t.table_name,
      'columns', (select json_agg(c.column_name order by c.ordinal_position) from information_schema.columns c
                  where c.table_schema = 'public' and c.table_name = t.table_name and c.is_generated = 'NEVER'),
      'fks', (select coalesce(json_agg(json_build_object('column', a.attname, 'ref', cf.relname, 'nullable', not a.attnotnull)), '[]')
              from pg_constraint k
              join pg_class cl on cl.oid = k.conrelid join pg_class cf on cf.oid = k.confrelid
              join pg_attribute a on a.attrelid = k.conrelid and a.attnum = any(k.conkey)
              where k.contype = 'f' and cl.relname = t.table_name and cl.relnamespace = 'public'::regnamespace
                and cf.relnamespace = 'public'::regnamespace))), '[]')
    from information_schema.tables t where t.table_schema = 'public' and t.table_type = 'BASE TABLE'`) || '[]') as TableInfo[];
}

/**
 * Ordre d'insertion : chaque table après celles qu'elle référence par une clé étrangère obligatoire.
 * Les références facultatives vers une table insérée plus tard (cycles OT ↔ DI, etc.) sont renvoyées
 * dans `deferred` : insérées à null puis complétées par UPDATE en fin de restauration.
 * Les références d'une table vers elle-même sont résolues dans la même instruction INSERT.
 */
export function insertionPlan(tables: TableInfo[]): { order: string[]; deferred: Record<string, string[]> } {
  const map = new Map(tables.map(t => [t.name, t]));
  const done = new Set<string>(); const visiting = new Set<string>(); const order: string[] = [];
  const visit = (n: string) => {
    if (done.has(n) || !map.has(n)) return;
    if (visiting.has(n)) throw new Error(`Dépendance obligatoire circulaire autour de ${n}`);
    visiting.add(n);
    for (const fk of map.get(n)!.fks) if (!fk.nullable && fk.ref !== n) visit(fk.ref);
    visiting.delete(n); done.add(n); order.push(n);
  };
  [...map.keys()].sort().forEach(visit);
  const pos = new Map(order.map((n, i) => [n, i]));
  const deferred: Record<string, string[]> = {};
  for (const t of tables) for (const fk of t.fks) {
    if (fk.ref !== t.name && (pos.get(fk.ref) ?? -1) > pos.get(t.name)!) {
      if (!fk.nullable) throw new Error(`Ordre impossible : ${t.name}.${fk.column} → ${fk.ref}`);
      (deferred[t.name] ??= []).push(fk.column);
    }
  }
  return { order, deferred };
}

export const ACCOUNT_TABLES = ['profiles', 'user_roles', 'plan_recipients', 'notifications', 'notification_preferences'];
