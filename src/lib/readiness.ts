/**
 * Aide à la rédaction côté client (retour immédiat pendant la saisie).
 * La source de vérité reste la fonction serveur `wo_readiness` : les blocages de
 * diffusion sont appliqués en base. Les deux implémentations partagent les mêmes cas de test.
 */
const GENERIC = new Set([
  'verifier', 'vérifier', 'maintenance', 'controler', 'contrôler', 'controle', 'contrôle', 'reparer', 'réparer',
  'inspection', 'inspecter', 'intervention', 'entretien', 'nettoyage', 'netoyage', 'check', 'travaux', 'divers', 'voir',
  'révision', 'revision', 'depannage', 'dépannage', 'general', 'générale', 'generale', 'equipement', 'équipement',
  'le', 'la', 'les', 'de', 'du', 'des', 'l', 'd', 'et', 'a', 'à', 'sur',
]);

export function isVagueText(t?: string | null): boolean {
  const s = (t ?? '').trim().toLowerCase();
  if (!s) return true;
  const words = s.replace(/[^\p{L}\p{N}_]+/gu, ' ').trim().split(/\s+/);
  const meaningful = words.filter(w => w.length > 1 && !GENERIC.has(w)).length;
  return meaningful < 2 || words.length < 3;
}

export interface DraftWorkOrder {
  title: string;
  wo_type: string;
  equipmentCount: number;
  scope_justification?: string | null;
  operations: string[];
  acceptance_criteria?: string | null;
  estimated_duration_h?: number | null;
  specialty?: string | null;
  required_people?: number | null;
  prerequisites?: string | null;
  loto_required?: boolean;
  loto_status?: string;
  loto_reference?: string | null;
}

export interface ReadinessIssue { cat: string; code: string; msg: string }
export interface Readiness { score: number; blocking: ReadinessIssue[]; warnings: ReadinessIssue[]; ready: boolean }

export function draftReadiness(w: DraftWorkOrder): Readiness {
  const blocking: ReadinessIssue[] = [];
  const warnings: ReadinessIssue[] = [];
  let score = 0;
  const ops = w.operations.map(o => o.trim()).filter(Boolean);
  if (isVagueText(w.title)) blocking.push({ cat: 'identite', code: 'title_vague', msg: 'Titre trop vague : [verbe d’action] + [élément précis] + [TAG/localisation] + [résultat attendu]' });
  else score += 15;
  const eqRequired = !['amelioration', 'autre'].includes(w.wo_type);
  if (w.equipmentCount === 0 && eqRequired) blocking.push({ cat: 'equipement', code: 'no_equipment', msg: 'Aucun équipement relié (obligatoire pour ce type de travail)' });
  else if (w.equipmentCount === 0 && !w.scope_justification?.trim()) blocking.push({ cat: 'equipement', code: 'no_scope', msg: 'Ni équipement ni périmètre justifié' });
  else score += 15;
  const vagueOps = ops.filter(o => isVagueText(o)).length;
  if (ops.length === 0) blocking.push({ cat: 'operations', code: 'no_operations', msg: 'Aucune opération détaillée (une action par ligne)' });
  else if (vagueOps > 0) blocking.push({ cat: 'operations', code: 'vague_operations', msg: `${vagueOps} opération(s) trop vague(s) : préciser quoi, où et quelle action` });
  else score += 20;
  if (!w.acceptance_criteria?.trim()) blocking.push({ cat: 'acceptation', code: 'no_acceptance', msg: 'Critère d’acceptation / résultat attendu manquant' });
  else score += 10;
  if (w.estimated_duration_h == null) blocking.push({ cat: 'ressources', code: 'no_duration', msg: 'Durée estimée manquante' });
  else score += 10;
  if (!w.specialty?.trim()) blocking.push({ cat: 'ressources', code: 'no_specialty', msg: 'Spécialité manquante' });
  if (w.required_people == null) warnings.push({ cat: 'ressources', code: 'no_people', msg: 'Nombre d’exécutants non précisé' });
  if (!w.prerequisites?.trim()) warnings.push({ cat: 'prerequis', code: 'no_prereq', msg: 'Prérequis / conditions non renseignés (indiquer « aucun » si c’est le cas)' });
  else score += 5;
  score += 5; // pièces : vérifiées côté serveur (stock)
  if (w.loto_required && w.loto_status !== 'valide') blocking.push({ cat: 'loto', code: 'loto_not_validated', msg: 'Consignation LOTO requise mais non validée par une personne habilitée' });
  else score += 10;
  return { score: Math.min(score, 100), blocking, warnings, ready: blocking.length === 0 };
}
