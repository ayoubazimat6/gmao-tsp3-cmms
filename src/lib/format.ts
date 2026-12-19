export const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'] as const;
export const DAYS_SHORT = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'] as const;

export const SLOTS = [
  { code: 'NORMAL', label: 'Normal', time: '08h–13h / 14h–17h' },
  { code: 'S1', label: 'Poste 1', time: '06h–14h' },
  { code: 'S2', label: 'Poste 2', time: '14h–22h' },
  { code: 'S3', label: 'Poste 3', time: '22h–06h' },
] as const;
export type SlotCode = (typeof SLOTS)[number]['code'];

export function fmtDate(d?: string | null): string {
  if (!d) return '—';
  const dt = new Date(d.length === 10 ? d + 'T00:00:00' : d);
  return Number.isNaN(dt.getTime()) ? d : dt.toLocaleDateString('fr-FR');
}
export function fmtDateTime(d?: string | null): string {
  if (!d) return '—';
  const dt = new Date(d);
  return Number.isNaN(dt.getTime()) ? d : dt.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
}
export function addDays(iso: string, n: number): string {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
/** Lundi de la semaine contenant la date (ISO, UTC). */
export function mondayOf(date = new Date()): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dow = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - dow);
  return d.toISOString().slice(0, 10);
}
export function isoWeek(iso: string): number {
  const d = new Date(iso + 'T00:00:00Z');
  const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day + 3);
  const firstThu = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  return 1 + Math.round(((d.getTime() - firstThu.getTime()) / 86400000 - 3 + ((firstThu.getUTCDay() + 6) % 7)) / 7);
}

export const WO_STATUS_LABEL: Record<string, string> = {
  brouillon: 'Brouillon', a_completer: 'À compléter', pret_a_valider: 'Prêt à valider', valide: 'Validé',
  a_diffuser: 'À diffuser', diffuse: 'Diffusé', pris_en_charge: 'Pris en charge', en_cours: 'En cours',
  en_pause: 'En pause', termine_technique: 'Terminé techniquement', a_verifier: 'À vérifier', cloture: 'Clôturé',
  bloque: 'Bloqué', reporte: 'Reporté', annule: 'Annulé', refuse: 'Refusé', attente_pdr: 'En attente de PDR',
  attente_consignation: 'En attente de consignation',
};
export const PLAN_STATUS_LABEL: Record<string, string> = {
  brouillon: 'Brouillon', pret_a_valider: 'Prêt à valider', valide: 'Validé (non diffusé)', diffuse: 'Diffusé',
  modifie_apres_diffusion: 'Modifié après diffusion', cloture: 'Clôturé', annule: 'Annulé',
};
export const WO_TYPE_LABEL: Record<string, string> = {
  preventif: 'Préventif', correctif: 'Correctif', inspection: 'Inspection', calibration: 'Calibration',
  installation: 'Installation', essai: 'Essai', amelioration: 'Amélioration', arret: 'Arrêt', autre: 'Autre',
};
export const ACK_LABEL: Record<string, string> = {
  non_consulte: 'Non consulté', consulte: 'Consulté', accepte: 'Accepté', clarification: 'Clarification demandée',
  bloque: 'Bloqué', indisponible: 'Indisponible',
};
export const EQ_STATUS_LABEL: Record<string, string> = {
  actif: 'Actif', reserve: 'En réserve', indisponible: 'Indisponible', declasse: 'Déclassé', archive: 'Archivé',
};
export const PRIORITY_LABEL: Record<string, string> = { P1: 'P1 Urgent', P2: 'P2 Haute', P3: 'P3 Normale', P4: 'P4 Basse' };

/** Couleur sémantique cohérente des statuts (classes CSS tone-*) */
export function statusTone(s: string): 'neutral' | 'info' | 'warn' | 'danger' | 'ok' | 'muted' {
  if (['cloture', 'accepte', 'diffuse', 'realise', 'actif', 'valide'].includes(s)) return 'ok';
  if (['en_cours', 'pris_en_charge', 'consulte', 'pret_a_valider', 'termine_technique', 'a_verifier'].includes(s)) return 'info';
  if (['bloque', 'refuse', 'attente_pdr', 'attente_consignation', 'clarification', 'indisponible', 'modifie_apres_diffusion'].includes(s)) return 'danger';
  if (['a_completer', 'en_pause', 'reporte', 'non_consulte', 'a_diffuser', 'reserve', 'declasse'].includes(s)) return 'warn';
  if (['annule', 'archive'].includes(s)) return 'muted';
  return 'neutral';
}
