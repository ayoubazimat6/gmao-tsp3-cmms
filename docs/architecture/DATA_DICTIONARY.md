# Dictionnaire de données

> Généré par `scripts/docs/data-dictionary.ts` depuis le schéma (structure uniquement). Ne pas éditer à la main.

Conventions : identifiants UUID ; `created_at/updated_at/created_by/updated_by/version` (verrou optimiste) ; `archived_at` = archivage (pas de suppression) ; `source_system/source_ref` = traçabilité d'import. RLS activée sur toutes les tables.

## Types énumérés

| Type | Valeurs |
|---|---|
| `ack_status` | non_consulte, consulte, accepte, clarification, bloque, indisponible |
| `di_status` | nouvelle, en_analyse, acceptee, rejetee, transformee, cloturee |
| `equipment_status` | actif, reserve, indisponible, declasse, archive |
| `location_level` | site, unite, zone, sous_zone, systeme |
| `loto_status` | non_requis, a_preparer, prepare, valide, refuse |
| `plan_status` | brouillon, pret_a_valider, valide, diffuse, modifie_apres_diffusion, cloture, annule |
| `relation_type` | contient, appartient_systeme, localise_dans, mesure, commande, alimente, protege, entraine, associe, depend_de |
| `report_result` | realise, partiel, non_realise |
| `slot_code` | NORMAL, S1, S2, S3 |
| `stock_move_type` | reception, entree, sortie, sortie_ot, retour, transfert_out, transfert_in, ajustement_plus, ajustement_moins, rebut |
| `wo_priority` | P1, P2, P3, P4 |
| `wo_status` | brouillon, a_completer, pret_a_valider, valide, a_diffuser, diffuse, pris_en_charge, en_cours, en_pause, termine_technique, a_verifier, cloture, bloque, reporte, annule, refuse, attente_pdr, attente_consignation |
| `wo_type` | preventif, correctif, inspection, calibration, installation, essai, amelioration, arret, autre |

## Arrêts

### `shutdown_campaigns`

Campagnes d'arrêt.

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `code` | text |  |  |
| `title` | text | oui |  |
| `prep_start` | date |  |  |
| `prep_end` | date |  |  |
| `exec_start` | date |  |  |
| `exec_end` | date |  |  |
| `status` | text | oui | 'preparation'::text |
| `notes` | text |  |  |
| `created_at` | timestamptz | oui | now() |
| `updated_at` | timestamptz | oui | now() |
| `created_by` | uuid |  |  |
| `updated_by` | uuid |  |  |
| `version` | int4 | oui | 1 |

### `shutdown_work_items`

Travaux d'une campagne.

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `campaign_id` | uuid | oui | → `shutdown_campaigns` |
| `work_order_id` | uuid |  | → `work_orders` |
| `title` | text | oui |  |
| `item_type` | text |  |  |
| `specialty` | text |  |  |
| `specialty_status` | text |  | 'a_valider'::text |
| `loto_required` | bool |  |  |
| `loto_status_note` | text |  | 'a_valider'::text |
| `priority` | text |  |  |
| `estimated_duration_h` | numeric |  |  |
| `people` | int4 |  |  |
| `progress_pct` | numeric |  |  |
| `status` | text |  |  |
| `prerequisites` | text |  |  |
| `source_system` | text |  |  |
| `source_ref` | text |  |  |
| `created_at` | timestamptz | oui | now() |

## Documents

### `attachments`

Métadonnées des pièces jointes (stockage privé).

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `bucket` | text | oui | 'attachments'::text |
| `path` | text | oui |  |
| `entity` | text | oui |  |
| `entity_id` | uuid | oui |  |
| `file_name` | text | oui |  |
| `mime_type` | text | oui |  |
| `size_bytes` | int8 | oui |  |
| `uploaded_by` | uuid |  | auth.uid() |
| `uploaded_at` | timestamptz | oui | now() |
| `archived_at` | timestamptz |  |  |

## Étalonnage

### `calibration_records`

Étalonnages (tolérance documentée et sa source, résultat).

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `equipment_id` | uuid |  | → `equipment` |
| `instrument_tag` | text | oui |  |
| `measured_quantity` | text |  |  |
| `range_text` | text |  |  |
| `unit` | text |  |  |
| `tolerance_documented` | text |  |  |
| `tolerance_source` | text |  |  |
| `standard_used` | text |  |  |
| `performed_on` | date |  |  |
| `performed_by` | text |  |  |
| `values_before` | jsonb |  |  |
| `values_after` | jsonb |  |  |
| `max_error` | numeric |  |  |
| `result` | text |  |  |
| `certificate_attachment_id` | uuid |  |  |
| `periodicity_months` | int4 |  |  |
| `next_due_on` | date |  |  |
| `work_order_id` | uuid |  | → `work_orders` |
| `source_system` | text |  |  |
| `source_ref` | text |  |  |
| `created_at` | timestamptz | oui | now() |
| `updated_at` | timestamptz | oui | now() |
| `created_by` | uuid |  |  |
| `updated_by` | uuid |  |  |
| `version` | int4 | oui | 1 |

## Historique

### `maintenance_history`

Historique repris (rapports journaliers v7).

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `performed_on` | date |  |  |
| `shift` | text |  |  |
| `report_ref` | text |  |  |
| `equipment_id` | uuid |  | → `equipment` |
| `equipment_text` | text |  |  |
| `work_type` | text |  |  |
| `description` | text |  |  |
| `status` | text |  |  |
| `followup` | text |  |  |
| `prepared_by` | text |  |  |
| `supervisor` | text |  |  |
| `source_system` | text | oui |  |
| `source_ref` | text | oui |  |
| `imported_at` | timestamptz | oui | now() |

## Imports

### `import_issues`

Anomalies d'import à traiter.

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `import_id` | uuid | oui | → `imports` |
| `severity` | text | oui |  |
| `code` | text | oui |  |
| `message` | text | oui |  |
| `sheet` | text |  |  |
| `row_number` | int4 |  |  |
| `source_ref` | text |  |  |
| `resolved` | bool | oui | false |

### `import_rows`

Enregistrements source conservés pour traçabilité.

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `import_id` | uuid | oui | → `imports` |
| `sheet` | text |  |  |
| `row_number` | int4 |  |  |
| `source_ref` | text |  |  |
| `decision` | text |  |  |
| `target_table` | text |  |  |
| `target_id` | uuid |  |  |
| `data` | jsonb |  |  |

### `imports`

Journal des imports (fichier, empreinte, résumé).

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `kind` | text | oui |  |
| `file_name` | text | oui |  |
| `file_sha256` | text | oui |  |
| `dry_run` | bool | oui | true |
| `status` | text | oui | 'analyse'::text |
| `summary` | jsonb |  |  |
| `started_by` | uuid |  | auth.uid() |
| `started_at` | timestamptz | oui | now() |
| `finished_at` | timestamptz |  |  |

## Magasin

### `inventory_item_equipment`

Compatibilité article ↔ équipement.

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `item_id` | uuid | oui | → `inventory_items` |
| `equipment_id` | uuid | oui | → `equipment` |
| `source` | text |  |  |

### `inventory_items`

Articles / pièces de rechange.

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `code` | text | oui |  |
| `name` | text | oui |  |
| `category` | text |  |  |
| `manufacturer` | text |  |  |
| `manufacturer_ref` | text |  |  |
| `unit` | text | oui | 'pcs'::text |
| `default_location_id` | uuid |  | → `stock_locations` |
| `min_qty` | numeric |  |  |
| `max_qty` | numeric |  |  |
| `reorder_point` | numeric |  |  |
| `lead_time_days` | int4 |  |  |
| `unit_price` | numeric |  |  |
| `is_critical` | bool | oui | false |
| `notes` | text |  |  |
| `source_system` | text |  |  |
| `source_ref` | text |  |  |
| `archived_at` | timestamptz |  |  |
| `archived_by` | uuid |  |  |
| `created_at` | timestamptz | oui | now() |
| `updated_at` | timestamptz | oui | now() |
| `created_by` | uuid |  |  |
| `updated_by` | uuid |  |  |
| `version` | int4 | oui | 1 |

### `stock_locations`

Magasins / emplacements.

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `code` | text | oui |  |
| `name` | text | oui |  |
| `archived_at` | timestamptz |  |  |

### `stock_movements`

Mouvements de stock (le stock est la somme des mouvements ; jamais négatif).

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `item_id` | uuid | oui | → `inventory_items` |
| `location_id` | uuid |  | → `stock_locations` |
| `move_type` | stock_move_type | oui |  |
| `quantity` | numeric | oui |  |
| `reason` | text | oui |  |
| `work_order_id` | uuid |  | → `work_orders` |
| `reference` | text |  |  |
| `moved_at` | timestamptz | oui | now() |
| `moved_by` | uuid |  | auth.uid() |

### `stock_reservations`

Réservations pour un OT.

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `item_id` | uuid | oui | → `inventory_items` |
| `work_order_id` | uuid | oui | → `work_orders` |
| `quantity` | numeric | oui |  |
| `status` | text | oui | 'active'::text |
| `reserved_by` | uuid |  | auth.uid() |
| `reserved_at` | timestamptz | oui | now() |

### `work_order_parts`

Pièces prévues / consommées sur un OT.

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `work_order_id` | uuid | oui | → `work_orders` |
| `item_id` | uuid |  | → `inventory_items` |
| `free_text` | text |  |  |
| `quantity` | numeric | oui |  |
| `status` | text | oui | 'a_valider'::text |

## Paramètres

### `app_settings`

Paramètres métier (seuils d'alerte, créneaux, rotation, politiques LOTO).

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `key` | text | oui |  |
| `value` | jsonb | oui |  |
| `description` | text |  |  |
| `updated_at` | timestamptz | oui | now() |
| `updated_by` | uuid |  |  |

## Personnel

### `certifications`

Habilitations nominatives avec échéance et vérification.

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `staff_id` | uuid | oui | → `staff` |
| `skill_id` | uuid |  | → `skills` |
| `name` | text | oui |  |
| `issued_on` | date |  |  |
| `expires_on` | date |  |  |
| `reference` | text |  |  |
| `verified_by` | uuid |  |  |
| `verified_at` | timestamptz |  |  |
| `source` | text |  |  |
| `created_at` | timestamptz | oui | now() |
| `created_by` | uuid |  | auth.uid() |

### `skills`

Compétences et habilitations types.

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `code` | text | oui |  |
| `name` | text | oui |  |
| `requires_certification` | bool | oui | false |

### `staff`

Personnel de maintenance (exécutant / validateur, groupe de rotation, lien éventuel avec un compte).

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `full_name` | text | oui |  |
| `internal_id` | text |  |  |
| `team_id` | uuid |  | → `teams` |
| `specialty` | text |  |  |
| `shift_group` | text | oui | 'Normal'::text |
| `is_executor` | bool | oui | true |
| `is_validator` | bool | oui | false |
| `daily_capacity_h` | numeric | oui | 8 |
| `phone` | text |  |  |
| `email` | text |  |  |
| `profile_id` | uuid |  | → `profiles` |
| `status` | text | oui | 'actif'::text |
| `source_system` | text |  |  |
| `source_ref` | text |  |  |
| `archived_at` | timestamptz |  |  |
| `archived_by` | uuid |  |  |
| `created_at` | timestamptz | oui | now() |
| `updated_at` | timestamptz | oui | now() |
| `created_by` | uuid |  |  |
| `updated_by` | uuid |  |  |
| `version` | int4 | oui | 1 |

### `staff_skills`

Compétences détenues.

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `staff_id` | uuid | oui | → `staff` |
| `skill_id` | uuid | oui | → `skills` |

### `staff_team_history`

Historique des changements d'équipe / groupe.

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `staff_id` | uuid | oui | → `staff` |
| `team_id` | uuid |  | → `teams` |
| `shift_group` | text |  |  |
| `changed_at` | timestamptz | oui | now() |
| `changed_by` | uuid |  | auth.uid() |

### `staff_unavailability`

Absences, congés, formations.

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `staff_id` | uuid | oui | → `staff` |
| `starts_on` | date | oui |  |
| `ends_on` | date | oui |  |
| `reason` | text |  |  |
| `created_at` | timestamptz | oui | now() |
| `created_by` | uuid |  | auth.uid() |

### `teams`

Équipes (normale, postes, supervision, sous-traitance).

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `code` | text | oui |  |
| `name` | text | oui |  |
| `kind` | text | oui | 'normal'::text |
| `archived_at` | timestamptz |  |  |
| `archived_by` | uuid |  |  |
| `created_at` | timestamptz | oui | now() |
| `updated_at` | timestamptz | oui | now() |
| `created_by` | uuid |  |  |
| `updated_by` | uuid |  |  |
| `version` | int4 | oui | 1 |

## Planning

### `notification_preferences`

Préférences de notification.

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `profile_id` | uuid | oui | → `profiles` |
| `type` | text | oui |  |
| `in_app` | bool | oui | true |
| `email` | bool | oui | false |

### `notifications`

Notifications internes (dédoublonnées).

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `recipient_id` | uuid | oui | → `profiles` |
| `type` | text | oui |  |
| `priority` | text | oui | 'normal'::text |
| `title` | text | oui |  |
| `body` | text |  |  |
| `entity` | text |  |  |
| `entity_id` | uuid |  |  |
| `link` | text |  |  |
| `dedupe_key` | text |  |  |
| `read_at` | timestamptz |  |  |
| `created_at` | timestamptz | oui | now() |

### `plan_items`

Cellules du plan : OT × jour × créneau.

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `plan_id` | uuid | oui | → `weekly_plans` |
| `work_order_id` | uuid | oui | → `work_orders` |
| `day_index` | int2 | oui |  |
| `slot` | slot_code | oui | 'NORMAL'::slot_code |
| `planned_hours` | numeric |  |  |
| `team_id` | uuid |  | → `teams` |
| `notes` | text |  |  |
| `sort` | int4 | oui | 0 |
| `created_at` | timestamptz | oui | now() |
| `updated_at` | timestamptz | oui | now() |
| `created_by` | uuid |  |  |
| `updated_by` | uuid |  |  |
| `version` | int4 | oui | 1 |

### `plan_recipients`

Destinataires d'une diffusion : consulté, accusé de réception.

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `plan_version_id` | uuid | oui | → `plan_versions` |
| `staff_id` | uuid | oui | → `staff` |
| `profile_id` | uuid |  | → `profiles` |
| `items_count` | int4 | oui | 0 |
| `notified_at` | timestamptz |  |  |
| `first_viewed_at` | timestamptz |  |  |

### `plan_versions`

Instantanés de chaque diffusion.

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `plan_id` | uuid | oui | → `weekly_plans` |
| `version_no` | int4 | oui |  |
| `snapshot` | jsonb | oui |  |
| `check_result` | jsonb |  |  |
| `published_by` | uuid |  |  |
| `published_at` | timestamptz | oui | now() |
| `superseded_at` | timestamptz |  |  |

### `weekly_plans`

Plan hebdomadaire et son statut (brouillon → validé → diffusé).

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `site_id` | uuid | oui | → `sites` |
| `week_start` | date | oui |  |
| `title` | text |  |  |
| `status` | plan_status | oui | 'brouillon'::plan_status |
| `publish_deadline` | timestamptz |  |  |
| `validated_by` | uuid |  |  |
| `validated_at` | timestamptz |  |  |
| `current_version` | int4 | oui | 0 |
| `notes` | text |  |  |
| `created_at` | timestamptz | oui | now() |
| `updated_at` | timestamptz | oui | now() |
| `created_by` | uuid |  |  |
| `updated_by` | uuid |  |  |
| `version` | int4 | oui | 1 |

## Préventif

### `pm_plans`

Plans de maintenance préventive.

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `title` | text | oui |  |
| `equipment_id` | uuid |  | → `equipment` |
| `location_id` | uuid |  | → `locations` |
| `equipment_family` | text |  |  |
| `template_id` | uuid |  | → `task_templates` |
| `periodicity_type` | text | oui |  |
| `interval_days` | int4 |  |  |
| `hour_interval` | int4 |  |  |
| `specialty` | text |  |  |
| `estimated_duration_h` | numeric |  |  |
| `loto_required` | bool | oui | false |
| `last_done_on` | date |  |  |
| `next_due_on` | date |  |  |
| `active` | bool | oui | true |
| `content_status` | text | oui | 'a_valider'::text |
| `source_system` | text |  |  |
| `source_ref` | text |  |  |
| `archived_at` | timestamptz |  |  |
| `created_at` | timestamptz | oui | now() |
| `updated_at` | timestamptz | oui | now() |
| `created_by` | uuid |  |  |
| `updated_by` | uuid |  |  |
| `version` | int4 | oui | 1 |

### `pm_schedules`

Échéances générées.

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `pm_plan_id` | uuid | oui | → `pm_plans` |
| `due_on` | date | oui |  |
| `work_order_id` | uuid |  | → `work_orders` |
| `status` | text | oui | 'a_generer'::text |
| `created_at` | timestamptz | oui | now() |

### `pm_tasks`

Tâches d'un plan préventif.

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `pm_plan_id` | uuid | oui | → `pm_plans` |
| `seq` | int4 | oui |  |
| `description` | text | oui |  |
| `expected_result` | text |  |  |

## Référentiel

### `equipment`

Équipements et instruments ; TAG unique par site parmi les actifs ; data_quality trace l'origine et ce qui reste à vérifier.

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `site_id` | uuid | oui | → `sites` |
| `location_id` | uuid |  | → `locations` |
| `parent_id` | uuid |  | → `equipment` |
| `tag` | text | oui |  |
| `tag_original` | text |  |  |
| `tag_norm` | text |  | colonne générée |
| `name_fr` | text |  |  |
| `name_en` | text |  |  |
| `equipment_class` | text |  |  |
| `family_code` | text |  |  |
| `family_label` | text |  |  |
| `manufacturer` | text |  |  |
| `model` | text |  |  |
| `serial_number` | text |  |  |
| `location_desc` | text |  |  |
| `criticality` | text |  |  |
| `criticality_source` | text |  |  |
| `status` | equipment_status | oui | 'actif'::equipment_status |
| `commissioning_date` | date |  |  |
| `specialty` | text |  |  |
| `power_kw` | numeric |  |  |
| `voltage` | text |  |  |
| `electrical_room` | text |  |  |
| `mcc` | text |  |  |
| `tech_data` | jsonb | oui | '{}'::jsonb |
| `data_quality` | jsonb | oui | '{}'::jsonb |
| `source_system` | text |  |  |
| `source_ref` | text |  |  |
| `imported_at` | timestamptz |  |  |
| `archived_at` | timestamptz |  |  |
| `archived_by` | uuid |  |  |
| `archive_reason` | text |  |  |
| `created_at` | timestamptz | oui | now() |
| `updated_at` | timestamptz | oui | now() |
| `created_by` | uuid |  |  |
| `updated_by` | uuid |  |  |
| `version` | int4 | oui | 1 |

### `equipment_aliases`

Anciens TAG / alias (recherche, rapprochement).

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `equipment_id` | uuid | oui | → `equipment` |
| `alias` | text | oui |  |
| `alias_norm` | text |  | colonne générée |
| `source` | text |  |  |
| `created_at` | timestamptz | oui | now() |
| `created_by` | uuid |  | auth.uid() |

### `equipment_relations`

Graphe : alimente, commande, protège, fait partie de…

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `from_id` | uuid | oui | → `equipment` |
| `to_id` | uuid | oui | → `equipment` |
| `relation` | relation_type | oui |  |
| `source` | text | oui |  |
| `validated_by` | uuid |  |  |
| `validated_at` | timestamptz |  |  |
| `note` | text |  |  |
| `created_at` | timestamptz | oui | now() |
| `created_by` | uuid |  | auth.uid() |
| `archived_at` | timestamptz |  |  |

### `locations`

Arborescence site → unité → zone → sous-zone → système.

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `site_id` | uuid | oui | → `sites` |
| `parent_id` | uuid |  | → `locations` |
| `level` | location_level | oui |  |
| `code` | text | oui |  |
| `name` | text | oui |  |
| `description` | text |  |  |
| `source_system` | text |  |  |
| `source_ref` | text |  |  |
| `archived_at` | timestamptz |  |  |
| `archived_by` | uuid |  |  |
| `archive_reason` | text |  |  |
| `created_at` | timestamptz | oui | now() |
| `updated_at` | timestamptz | oui | now() |
| `created_by` | uuid |  |  |
| `updated_by` | uuid |  |  |
| `version` | int4 | oui | 1 |

### `sites`

Sites industriels.

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `code` | text | oui |  |
| `name` | text | oui |  |
| `archived_at` | timestamptz |  |  |
| `archived_by` | uuid |  |  |
| `created_at` | timestamptz | oui | now() |
| `updated_at` | timestamptz | oui | now() |
| `created_by` | uuid |  |  |
| `updated_by` | uuid |  |  |
| `version` | int4 | oui | 1 |

## Routines

### `routine_blocks`

Blocs récurrents du plan weekly (zones, motif TAG, opérations).

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `title` | text | oui |  |
| `kind` | text | oui | 'zone'::text |
| `day_index` | int2 | oui |  |
| `slot` | slot_code | oui | 'NORMAL'::slot_code |
| `location_id` | uuid |  | → `locations` |
| `sub_location_ids` | _uuid | oui | '{}'::uuid[] |
| `zones_only` | bool | oui | true |
| `tag_pattern` | text |  |  |
| `explicit_tags` | _text | oui | '{}'::text[] |
| `operations` | _text | oui | '{}'::text[] |
| `planned_hours` | numeric |  |  |
| `specialty` | text |  |  |
| `team_id` | uuid |  | → `teams` |
| `default_staff_ids` | _uuid | oui | '{}'::uuid[] |
| `validator_staff_id` | uuid |  | → `staff` |
| `loto_required` | bool | oui | false |
| `periodicity` | text |  |  |
| `week_of` | date |  |  |
| `active` | bool | oui | true |
| `notes` | text |  |  |
| `source_system` | text |  |  |
| `source_ref` | text |  |  |
| `archived_at` | timestamptz |  |  |
| `created_at` | timestamptz | oui | now() |
| `updated_at` | timestamptz | oui | now() |
| `created_by` | uuid |  |  |
| `updated_by` | uuid |  |  |
| `version` | int4 | oui | 1 |

## Sécurité

### `audit_logs`

Journal d'audit immuable (qui, quand, quoi, avant/après).

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `at` | timestamptz | oui | now() |
| `actor_id` | uuid |  |  |
| `action` | text | oui |  |
| `entity` | text | oui |  |
| `entity_id` | text |  |  |
| `old_values` | jsonb |  |  |
| `new_values` | jsonb |  |  |
| `comment` | text |  |  |

### `permissions`

Catalogue des permissions fines (module.action).

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `code` | text | oui |  |
| `module` | text | oui |  |
| `action` | text | oui |  |
| `label` | text | oui |  |

### `profiles`

Profil applicatif de chaque compte Supabase Auth (nom, statut actif).

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | → `users` |
| `email` | text | oui |  |
| `full_name` | text | oui | ''::text |
| `is_active` | bool | oui | true |
| `deactivated_at` | timestamptz |  |  |
| `deactivated_by` | uuid |  |  |
| `last_seen_at` | timestamptz |  |  |
| `created_at` | timestamptz | oui | now() |
| `updated_at` | timestamptz | oui | now() |
| `created_by` | uuid |  |  |
| `updated_by` | uuid |  |  |
| `version` | int4 | oui | 1 |

### `role_permissions`

Matrice rôle → permissions, modifiable par un administrateur.

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `role_code` | text | oui | → `roles` |
| `permission_code` | text | oui | → `permissions` |

### `roles`

Rôles configurables (super_admin, admin_gmao, responsable, planificateur, chef_equipe, technicien, magasinier, lecteur).

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `code` | text | oui |  |
| `label` | text | oui |  |
| `description` | text |  |  |
| `sort` | int4 | oui | 0 |

### `user_roles`

Rôles attribués à un compte, avec périmètre d'équipe facultatif.

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `user_id` | uuid | oui | → `profiles` |
| `role_code` | text | oui | → `roles` |
| `scope_team_id` | uuid |  | → `teams` |
| `granted_by` | uuid |  |  |
| `granted_at` | timestamptz | oui | now() |

## Travaux

### `task_template_operations`

Opérations d'une gamme.

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `template_id` | uuid | oui | → `task_templates` |
| `seq` | int4 | oui |  |
| `description` | text | oui |  |
| `expected_result` | text |  |  |

### `task_templates`

Bibliothèque de gammes ; copiées dans l'OT (jamais référencées en direct).

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `code` | text |  |  |
| `title` | text | oui |  |
| `wo_type` | wo_type | oui | 'preventif'::wo_type |
| `specialty` | text |  |  |
| `equipment_family` | text |  |  |
| `equipment_id` | uuid |  | → `equipment` |
| `location_id` | uuid |  | → `locations` |
| `frequency` | text |  |  |
| `criticality` | text |  |  |
| `campaign_kind` | text |  |  |
| `description` | text |  |  |
| `acceptance_criteria` | text |  |  |
| `estimated_duration_h` | numeric |  |  |
| `required_people` | int4 |  |  |
| `tools` | text |  |  |
| `prerequisites` | text |  |  |
| `loto_required` | bool | oui | false |
| `content_status` | text | oui | 'a_valider'::text |
| `approved_by` | uuid |  |  |
| `approved_at` | timestamptz |  |  |
| `source_system` | text |  |  |
| `source_ref` | text |  |  |
| `archived_at` | timestamptz |  |  |
| `archived_by` | uuid |  |  |
| `created_at` | timestamptz | oui | now() |
| `updated_at` | timestamptz | oui | now() |
| `created_by` | uuid |  |  |
| `updated_by` | uuid |  |  |
| `version` | int4 | oui | 1 |

### `work_order_assignments`

Affectations (technicien / équipe), accusé de réception, consultation.

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `work_order_id` | uuid | oui | → `work_orders` |
| `plan_item_id` | uuid |  | → `plan_items` |
| `staff_id` | uuid |  | → `staff` |
| `team_id` | uuid |  | → `teams` |
| `role` | text | oui | 'executant'::text |
| `ack_status` | ack_status | oui | 'non_consulte'::ack_status |
| `viewed_at` | timestamptz |  |  |
| `acked_at` | timestamptz |  |  |
| `ack_comment` | text |  |  |
| `assigned_by` | uuid |  | auth.uid() |
| `assigned_at` | timestamptz | oui | now() |

### `work_order_equipment`

Équipements concernés par un OT.

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `work_order_id` | uuid | oui | → `work_orders` |
| `equipment_id` | uuid | oui | → `equipment` |
| `is_primary` | bool | oui | false |

### `work_order_events`

Fil d'événements de l'OT (statuts, commentaires, demandes de précision).

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `work_order_id` | uuid | oui | → `work_orders` |
| `event_type` | text | oui |  |
| `from_status` | wo_status |  |  |
| `to_status` | wo_status |  |  |
| `comment` | text |  |  |
| `payload` | jsonb |  |  |
| `resolved_at` | timestamptz |  |  |
| `resolved_by` | uuid |  |  |
| `actor_id` | uuid |  | auth.uid() |
| `created_at` | timestamptz | oui | now() |
| `client_op_id` | uuid |  |  |

### `work_order_operations`

Opérations détaillées et cochées pendant l'exécution.

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `work_order_id` | uuid | oui | → `work_orders` |
| `seq` | int4 | oui |  |
| `description` | text | oui |  |
| `expected_result` | text |  |  |
| `equipment_id` | uuid |  | → `equipment` |
| `done` | bool | oui | false |
| `done_by` | uuid |  |  |
| `done_at` | timestamptz |  |  |
| `created_at` | timestamptz | oui | now() |

### `work_order_reports`

Comptes rendus d'exécution.

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `work_order_id` | uuid | oui | → `work_orders` |
| `result` | report_result | oui |  |
| `operations_done` | text |  |  |
| `observations` | text |  |  |
| `diagnosis` | text |  |  |
| `measurements` | jsonb | oui | '[]'::jsonb |
| `actual_duration_h` | numeric |  |  |
| `participants` | text |  |  |
| `anomaly_found` | text |  |  |
| `recommendation` | text |  |  |
| `not_done_reason` | text |  |  |
| `submitted_by` | uuid |  | auth.uid() |
| `submitted_at` | timestamptz | oui | now() |
| `verified_by` | uuid |  |  |
| `verified_at` | timestamptz |  |  |
| `verification_comment` | text |  |  |

### `work_order_required_skills`

Compétences exigées.

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `work_order_id` | uuid | oui | → `work_orders` |
| `skill_id` | uuid | oui | → `skills` |

### `work_orders`

Ordres de travail : contenu précis, LOTO/permis, statut piloté par fonctions serveur.

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `number` | text | oui | app.next_number('OT'::text, 'wo_seq'::regclass) |
| `title` | text | oui |  |
| `wo_type` | wo_type | oui |  |
| `description` | text |  |  |
| `objective` | text |  |  |
| `acceptance_criteria` | text |  |  |
| `specialty` | text |  |  |
| `priority` | wo_priority | oui | 'P3'::wo_priority |
| `estimated_duration_h` | numeric |  |  |
| `estimated_manhours` | numeric |  |  |
| `required_people` | int4 |  |  |
| `tools` | text |  |  |
| `documents` | text |  |  |
| `prerequisites` | text |  |  |
| `site_conditions` | text |  |  |
| `loto_required` | bool | oui | false |
| `loto_status` | loto_status | oui | 'non_requis'::loto_status |
| `loto_reference` | text |  |  |
| `loto_validated_by` | uuid |  |  |
| `loto_validated_at` | timestamptz |  |  |
| `permit_required` | bool | oui | false |
| `permit_reference` | text |  |  |
| `permit_validated_by` | uuid |  |  |
| `permit_validated_at` | timestamptz |  |  |
| `scope_justification` | text |  |  |
| `desired_start` | date |  |  |
| `desired_end` | date |  |  |
| `due_at` | timestamptz |  |  |
| `status` | wo_status | oui | 'brouillon'::wo_status |
| `team_id` | uuid |  | → `teams` |
| `requested_by` | uuid |  |  |
| `prepared_by` | uuid |  |  |
| `validated_by` | uuid |  |  |
| `validated_at` | timestamptz |  |  |
| `closed_by` | uuid |  |  |
| `closed_at` | timestamptz |  |  |
| `template_id` | uuid |  | → `task_templates` |
| `template_version` | int4 |  |  |
| `work_request_id` | uuid |  | → `work_requests` |
| `pm_plan_id` | uuid |  | → `pm_plans` |
| `shutdown_campaign_id` | uuid |  | → `shutdown_campaigns` |
| `routine_block_id` | uuid |  | → `routine_blocks` |
| `source_system` | text |  |  |
| `source_ref` | text |  |  |
| `archived_at` | timestamptz |  |  |
| `archived_by` | uuid |  |  |
| `created_at` | timestamptz | oui | now() |
| `updated_at` | timestamptz | oui | now() |
| `created_by` | uuid |  |  |
| `updated_by` | uuid |  |  |
| `version` | int4 | oui | 1 |

### `work_requests`

Demandes d'intervention (DI).

| Colonne | Type | Obligatoire | Défaut / référence |
|---|---|---|---|
| `id` | uuid | oui | gen_random_uuid() |
| `number` | text | oui | app.next_number('DI'::text, 'di_seq'::regclass) |
| `title` | text | oui |  |
| `description` | text |  |  |
| `equipment_id` | uuid |  | → `equipment` |
| `location_id` | uuid |  | → `locations` |
| `priority` | wo_priority | oui | 'P3'::wo_priority |
| `status` | di_status | oui | 'nouvelle'::di_status |
| `requested_by` | uuid |  | auth.uid() |
| `reject_reason` | text |  |  |
| `work_order_id` | uuid |  | → `work_orders` |
| `source_system` | text |  |  |
| `source_ref` | text |  |  |
| `created_at` | timestamptz | oui | now() |
| `updated_at` | timestamptz | oui | now() |
| `created_by` | uuid |  |  |
| `updated_by` | uuid |  |  |
| `version` | int4 | oui | 1 |
