/**
 * Génère docs/architecture/DATA_DICTIONARY.md à partir du schéma (structure uniquement, aucune donnée).
 *   npx tsx scripts/docs/data-dictionary.ts --db-url postgresql://postgres:postgres@127.0.0.1:54322/postgres
 */
import { writeFileSync } from 'node:fs';
import { arg, query } from '../import/lib/run';

const dbUrl = arg('db-url') ?? process.env.SUPABASE_DB_URL;
if (!dbUrl) { console.error('--db-url requis'); process.exit(2); }

const DESC: Record<string, [string, string]> = {
  profiles: ['Sécurité', 'Profil applicatif de chaque compte Supabase Auth (nom, statut actif).'],
  roles: ['Sécurité', 'Rôles configurables (super_admin, admin_gmao, responsable, planificateur, chef_equipe, technicien, magasinier, lecteur).'],
  permissions: ['Sécurité', 'Catalogue des permissions fines (module.action).'],
  role_permissions: ['Sécurité', 'Matrice rôle → permissions, modifiable par un administrateur.'],
  user_roles: ['Sécurité', 'Rôles attribués à un compte, avec périmètre d\'équipe facultatif.'],
  audit_logs: ['Sécurité', 'Journal d\'audit immuable (qui, quand, quoi, avant/après).'],
  app_settings: ['Paramètres', 'Paramètres métier (seuils d\'alerte, créneaux, rotation, politiques LOTO).'],
  sites: ['Référentiel', 'Sites industriels.'],
  locations: ['Référentiel', 'Arborescence site → unité → zone → sous-zone → système.'],
  equipment: ['Référentiel', 'Équipements et instruments ; TAG unique par site parmi les actifs ; data_quality trace l\'origine et ce qui reste à vérifier.'],
  equipment_aliases: ['Référentiel', 'Anciens TAG / alias (recherche, rapprochement).'],
  equipment_relations: ['Référentiel', 'Graphe : alimente, commande, protège, fait partie de…'],
  teams: ['Personnel', 'Équipes (normale, postes, supervision, sous-traitance).'],
  staff: ['Personnel', 'Personnel de maintenance (exécutant / validateur, groupe de rotation, lien éventuel avec un compte).'],
  staff_team_history: ['Personnel', 'Historique des changements d\'équipe / groupe.'],
  staff_unavailability: ['Personnel', 'Absences, congés, formations.'],
  skills: ['Personnel', 'Compétences et habilitations types.'],
  staff_skills: ['Personnel', 'Compétences détenues.'],
  certifications: ['Personnel', 'Habilitations nominatives avec échéance et vérification.'],
  task_templates: ['Travaux', 'Bibliothèque de gammes ; copiées dans l\'OT (jamais référencées en direct).'],
  task_template_operations: ['Travaux', 'Opérations d\'une gamme.'],
  work_requests: ['Travaux', 'Demandes d\'intervention (DI).'],
  work_orders: ['Travaux', 'Ordres de travail : contenu précis, LOTO/permis, statut piloté par fonctions serveur.'],
  work_order_operations: ['Travaux', 'Opérations détaillées et cochées pendant l\'exécution.'],
  work_order_equipment: ['Travaux', 'Équipements concernés par un OT.'],
  work_order_required_skills: ['Travaux', 'Compétences exigées.'],
  work_order_assignments: ['Travaux', 'Affectations (technicien / équipe), accusé de réception, consultation.'],
  work_order_events: ['Travaux', 'Fil d\'événements de l\'OT (statuts, commentaires, demandes de précision).'],
  work_order_reports: ['Travaux', 'Comptes rendus d\'exécution.'],
  inventory_items: ['Magasin', 'Articles / pièces de rechange.'],
  inventory_item_equipment: ['Magasin', 'Compatibilité article ↔ équipement.'],
  stock_locations: ['Magasin', 'Magasins / emplacements.'],
  stock_movements: ['Magasin', 'Mouvements de stock (le stock est la somme des mouvements ; jamais négatif).'],
  stock_reservations: ['Magasin', 'Réservations pour un OT.'],
  work_order_parts: ['Magasin', 'Pièces prévues / consommées sur un OT.'],
  notifications: ['Planning', 'Notifications internes (dédoublonnées).'],
  notification_preferences: ['Planning', 'Préférences de notification.'],
  weekly_plans: ['Planning', 'Plan hebdomadaire et son statut (brouillon → validé → diffusé).'],
  plan_items: ['Planning', 'Cellules du plan : OT × jour × créneau.'],
  plan_versions: ['Planning', 'Instantanés de chaque diffusion.'],
  plan_recipients: ['Planning', 'Destinataires d\'une diffusion : consulté, accusé de réception.'],
  maintenance_history: ['Historique', 'Historique repris (rapports journaliers v7).'],
  routine_blocks: ['Routines', 'Blocs récurrents du plan weekly (zones, motif TAG, opérations).'],
  pm_plans: ['Préventif', 'Plans de maintenance préventive.'],
  pm_tasks: ['Préventif', 'Tâches d\'un plan préventif.'],
  pm_schedules: ['Préventif', 'Échéances générées.'],
  calibration_records: ['Étalonnage', 'Étalonnages (tolérance documentée et sa source, résultat).'],
  shutdown_campaigns: ['Arrêts', 'Campagnes d\'arrêt.'],
  shutdown_work_items: ['Arrêts', 'Travaux d\'une campagne.'],
  imports: ['Imports', 'Journal des imports (fichier, empreinte, résumé).'],
  import_rows: ['Imports', 'Enregistrements source conservés pour traçabilité.'],
  import_issues: ['Imports', 'Anomalies d\'import à traiter.'],
  attachments: ['Documents', 'Métadonnées des pièces jointes (stockage privé).'],
};

const rows = JSON.parse(query(dbUrl, `
  select json_agg(json_build_object('t', c.table_name, 'c', c.column_name, 'type', c.udt_name, 'null', c.is_nullable, 'def', c.column_default, 'gen', c.is_generated) order by c.table_name, c.ordinal_position)
  from information_schema.columns c join information_schema.tables t on t.table_schema = c.table_schema and t.table_name = c.table_name
  where c.table_schema = 'public' and t.table_type = 'BASE TABLE'`)) as { t: string; c: string; type: string; null: string; def: string | null; gen: string }[];
const fks = JSON.parse(query(dbUrl, `
  select coalesce(json_agg(json_build_object('t', cl.relname, 'c', a.attname, 'ref', cf.relname)), '[]') from pg_constraint k
  join pg_class cl on cl.oid = k.conrelid join pg_class cf on cf.oid = k.confrelid
  join pg_attribute a on a.attrelid = k.conrelid and a.attnum = any(k.conkey)
  where k.contype = 'f' and cl.relnamespace = 'public'::regnamespace`)) as { t: string; c: string; ref: string }[];
const enums = JSON.parse(query(dbUrl, `
  select json_agg(json_build_object('n', t.typname, 'v', (select string_agg(e.enumlabel, ', ' order by e.enumsortorder) from pg_enum e where e.enumtypid = t.oid)) order by t.typname)
  from pg_type t where t.typnamespace = 'public'::regnamespace and t.typtype = 'e'`)) as { n: string; v: string }[];

const tables = [...new Set(rows.map(r => r.t))].sort((a, b) => (DESC[a]?.[0] ?? 'zz').localeCompare(DESC[b]?.[0] ?? 'zz') || a.localeCompare(b));
const out = ['# Dictionnaire de données', '', '> Généré par `scripts/docs/data-dictionary.ts` depuis le schéma (structure uniquement). Ne pas éditer à la main.', '',
  'Conventions : identifiants UUID ; `created_at/updated_at/created_by/updated_by/version` (verrou optimiste) ; `archived_at` = archivage (pas de suppression) ; `source_system/source_ref` = traçabilité d\'import. RLS activée sur toutes les tables.', '',
  '## Types énumérés', '', '| Type | Valeurs |', '|---|---|', ...enums.map(e => `| \`${e.n}\` | ${e.v} |`), ''];
let group = '';
for (const t of tables) {
  const [g, d] = DESC[t] ?? ['Autres', ''];
  if (g !== group) { out.push(`## ${g}`, ''); group = g; }
  out.push(`### \`${t}\``, '', d, '', '| Colonne | Type | Obligatoire | Défaut / référence |', '|---|---|---|---|');
  for (const r of rows.filter(x => x.t === t)) {
    const fk = fks.find(f => f.t === t && f.c === r.c);
    const def = r.gen === 'ALWAYS' ? 'colonne générée' : fk ? `→ \`${fk.ref}\`` : (r.def ?? '').replace(/\|/g, '/').slice(0, 60);
    out.push(`| \`${r.c}\` | ${r.type} | ${r.null === 'NO' ? 'oui' : ''} | ${def} |`);
  }
  out.push('');
}
writeFileSync('docs/architecture/DATA_DICTIONARY.md', out.join('\n'));
console.log(`${tables.length} tables documentées`);
