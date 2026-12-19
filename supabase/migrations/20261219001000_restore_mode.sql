-- Mode restauration : pendant une restauration de sauvegarde exécutée par un administrateur de la base
-- (connexion directe, hors API), les triggers d'audit et d'historique d'équipe ne dupliquent pas les lignes
-- restaurées (le journal d'audit est lui-même restauré). Une seule trace « RESTORE » est écrite.
-- Le mode n'a aucun effet pour les rôles de l'API (anon / authenticated), même si la variable est positionnée.

create or replace function app.restoring() returns boolean language sql stable as $$
  select coalesce(current_setting('app.restoring', true), '') = 'on'
     and auth.uid() is null
     and current_user not in ('anon', 'authenticated');
$$;

create or replace function app.audit_row() returns trigger
language plpgsql security definer set search_path = public, app as $$
declare
  v_old jsonb; v_new jsonb; v_id text;
begin
  if app.restoring() then return null; end if;
  if tg_op in ('UPDATE','DELETE') then v_old := app.audit_strip(to_jsonb(old)); end if;
  if tg_op in ('INSERT','UPDATE') then v_new := app.audit_strip(to_jsonb(new)); end if;
  v_id := coalesce(v_new->>'id', v_old->>'id');
  if tg_op = 'UPDATE' then
    select jsonb_object_agg(k, v_old->k), jsonb_object_agg(k, v_new->k)
      into v_old, v_new
    from jsonb_object_keys(v_new) k
    where (v_new->k) is distinct from (v_old->k) and k not in ('updated_at','version','updated_by');
    if v_new is null then return null; end if;
  end if;
  insert into public.audit_logs(actor_id, action, entity, entity_id, old_values, new_values)
  values (auth.uid(), tg_op, tg_table_name, v_id, v_old, v_new);
  return null;
end $$;

create or replace function app.staff_team_hist() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if app.restoring() then return null; end if;
  if tg_op = 'INSERT' or new.team_id is distinct from old.team_id or new.shift_group is distinct from old.shift_group then
    insert into public.staff_team_history(staff_id, team_id, shift_group) values (new.id, new.team_id, new.shift_group);
  end if;
  return null;
end $$;

revoke all on function app.restoring() from public, anon;
