// Edge Function : invitation d'un utilisateur par un administrateur GMAO.
// La clé service_role n'existe que côté serveur (variable d'environnement de la fonction).
// GMAO TSP3 — A.AZIMAT
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': Deno.env.get('ALLOWED_ORIGIN') ?? '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Méthode non autorisée' }, 405);
  const url = Deno.env.get('SUPABASE_URL')!;
  const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const authHeader = req.headers.get('Authorization') ?? '';

  // 1. Identité et droit de l'appelant (vérifiés avec SON jeton, via RLS / RPC)
  const asCaller = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
  const { data: perms, error: permErr } = await asCaller.rpc('my_permissions');
  if (permErr) return json({ error: 'Non authentifié' }, 401);
  if (!(perms as string[]).includes('users.manage')) return json({ error: 'Permission refusée' }, 403);

  // 2. Validation des entrées
  let body: { email?: string; full_name?: string; role?: string };
  try { body = await req.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
  const email = (body.email ?? '').trim().toLowerCase();
  const fullName = (body.full_name ?? '').trim().slice(0, 120);
  const role = (body.role ?? '').trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: 'Email invalide' }, 400);
  if (!fullName) return json({ error: 'Nom obligatoire' }, 400);
  if (role === 'super_admin') return json({ error: 'Rôle non attribuable par invitation' }, 403);

  // 3. Invitation (privilège serveur) puis attribution du rôle
  const admin = createClient(url, service, { auth: { persistSession: false } });
  const { data: roleRow } = await admin.from('roles').select('code').eq('code', role).maybeSingle();
  if (!roleRow) return json({ error: 'Rôle inconnu' }, 400);
  const redirectTo = Deno.env.get('INVITE_REDIRECT_URL') ?? undefined;
  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, { data: { full_name: fullName }, redirectTo });
  if (error) return json({ error: error.message }, 400);
  const userId = data.user.id;
  await admin.from('profiles').update({ full_name: fullName }).eq('id', userId);
  const { data: caller } = await asCaller.auth.getUser();
  const { error: roleErr } = await admin.from('user_roles').insert({ user_id: userId, role_code: role, granted_by: caller.user?.id ?? null });
  if (roleErr) return json({ error: roleErr.message }, 400);
  await admin.from('audit_logs').insert({ actor_id: caller.user?.id ?? null, action: 'user_invited', entity: 'profiles', entity_id: userId, new_values: { email, role } });
  return json({ user_id: userId });
});
