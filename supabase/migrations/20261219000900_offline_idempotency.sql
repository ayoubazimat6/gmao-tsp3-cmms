-- =============================================================================
-- GMAO TSP3 — 0900 : idempotence des opérations synchronisées depuis le mode hors ligne
-- =============================================================================
alter table public.work_order_events add column client_op_id uuid;
create unique index work_order_events_client_op on public.work_order_events(client_op_id) where client_op_id is not null;

drop function if exists public.add_wo_comment(uuid, text, text, jsonb);
create or replace function public.add_wo_comment(p_wo uuid, p_comment text, p_type text default 'comment', p_payload jsonb default null, p_client_op_id uuid default null)
returns uuid language plpgsql security definer set search_path = public, app as $$
declare v_id uuid;
begin
  if p_type not in ('comment','part_request','measurement') then raise exception 'Type invalide'; end if;
  if coalesce(trim(p_comment),'') = '' then raise exception 'Commentaire vide'; end if;
  if not (app.is_wo_assignee(p_wo) or app.has_perm('work_orders.update') or app.has_perm('work_orders.supervise')) then
    raise exception 'Permission refusée' using errcode = 'insufficient_privilege';
  end if;
  if p_client_op_id is not null then
    select id into v_id from public.work_order_events where client_op_id = p_client_op_id;
    if found then return v_id; end if;   -- rejeu d'une opération déjà synchronisée
  end if;
  insert into public.work_order_events(work_order_id, event_type, comment, payload, client_op_id)
  values (p_wo, p_type, p_comment, p_payload, p_client_op_id) returning id into v_id;
  if p_type = 'part_request' then
    perform app.notify_perm('inventory.move', 'demande_piece', 'haute', 'Demande de pièce', p_comment, 'work_orders', p_wo, '/ot/' || p_wo, null);
  end if;
  return v_id;
end $$;
revoke execute on function public.add_wo_comment(uuid, text, text, jsonb, uuid) from public, anon;
grant execute on function public.add_wo_comment(uuid, text, text, jsonb, uuid) to authenticated, service_role;
