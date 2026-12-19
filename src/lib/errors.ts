import type { PostgrestError } from '@supabase/supabase-js';

/** Traduit une erreur technique en message compréhensible pour l'utilisateur final. */
export function userMessage(err: unknown): string {
  const e = err as Partial<PostgrestError> & { message?: string; status?: number };
  const msg = e?.message ?? String(err);
  if (e?.code === '42501' || /Permission refusée|permission denied|row-level security/i.test(msg)) {
    return "Action non autorisée pour votre rôle.";
  }
  if (e?.code === '23505') return 'Cet enregistrement existe déjà (doublon détecté).';
  if (e?.code === '23514') return msg.replace(/^.*?:\s*/, '') || 'Donnée refusée par une règle de cohérence.';
  if (e?.code === 'PGRST116') return 'Enregistrement introuvable ou non accessible.';
  if (/Failed to fetch|NetworkError/i.test(msg)) return 'Connexion impossible : vérifiez le réseau.';
  if (/Invalid login credentials/i.test(msg)) return 'Email ou mot de passe incorrect.';
  return msg;
}

type Res = { data: unknown; error: PostgrestError | null };
/** Résultat obligatoire (lève l'erreur Supabase sinon). */
export function unwrap<R extends Res>(res: R): Exclude<R['data'], null> {
  if (res.error) throw res.error;
  return res.data as Exclude<R['data'], null>;
}
/** Résultat facultatif (maybeSingle). */
export function unwrapMaybe<R extends Res>(res: R): R['data'] {
  if (res.error) throw res.error;
  return res.data;
}

/** Erreur de concurrence optimiste : l'enregistrement a été modifié par quelqu'un d'autre. */
export class ConflictError extends Error {
  constructor() {
    super("Cet enregistrement a été modifié par un autre utilisateur. Rechargez puis recommencez.");
  }
}
