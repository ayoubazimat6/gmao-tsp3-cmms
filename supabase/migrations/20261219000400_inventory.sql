-- =============================================================================
-- GMAO TSP3 — 0400 : pièces de rechange (PDR), magasins, mouvements, réservations
-- Le stock n'est jamais modifié directement : il est la somme des mouvements.
-- =============================================================================
create type public.stock_move_type as enum ('reception','entree','sortie','sortie_ot','retour','transfert_out','transfert_in','ajustement_plus','ajustement_moins','rebut');

create table public.stock_locations (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  archived_at timestamptz
);

create table public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  category text,
  manufacturer text,
  manufacturer_ref text,
  unit text not null default 'pcs',
  default_location_id uuid references public.stock_locations(id),
  min_qty numeric, max_qty numeric, reorder_point numeric,
  lead_time_days integer,
  unit_price numeric,                       -- uniquement si fourni et autorisé
  is_critical boolean not null default false,
  notes text,
  source_system text, source_ref text,
  archived_at timestamptz, archived_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  created_by uuid, updated_by uuid, version integer not null default 1
);
create trigger trg_items_touch before insert or update on public.inventory_items for each row execute function app.touch_row();
create trigger trg_audit_items after insert or update or delete on public.inventory_items for each row execute function app.audit_row();

create table public.inventory_item_equipment (
  item_id uuid not null references public.inventory_items(id),
  equipment_id uuid not null references public.equipment(id),
  source text,
  primary key (item_id, equipment_id)
);

create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.inventory_items(id),
  location_id uuid references public.stock_locations(id),
  move_type public.stock_move_type not null,
  quantity numeric not null check (quantity > 0),
  reason text not null,
  work_order_id uuid references public.work_orders(id),
  reference text,
  moved_at timestamptz not null default now(),
  moved_by uuid default auth.uid()
);
create index on public.stock_movements(item_id);
create trigger trg_audit_moves after insert on public.stock_movements for each row execute function app.audit_row();

create or replace function app.move_sign(t public.stock_move_type) returns int language sql immutable as $$
  select case when t in ('reception','entree','retour','transfert_in','ajustement_plus') then 1 else -1 end;
$$;

create table public.stock_reservations (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.inventory_items(id),
  work_order_id uuid not null references public.work_orders(id) on delete cascade,
  quantity numeric not null check (quantity > 0),
  status text not null default 'active' check (status in ('active','consommee','annulee')),
  reserved_by uuid default auth.uid(), reserved_at timestamptz not null default now()
);

-- Besoin en pièces d'un OT (préparation)
create table public.work_order_parts (
  id uuid primary key default gen_random_uuid(),
  work_order_id uuid not null references public.work_orders(id) on delete cascade,
  item_id uuid references public.inventory_items(id),
  free_text text,                            -- pièce non référencée (à créer au magasin)
  quantity numeric not null check (quantity > 0),
  status text not null default 'a_valider' check (status in ('a_valider','valide')),
  check (item_id is not null or free_text is not null)
);

create view public.v_stock_available with (security_invoker = true) as
select i.id as item_id, i.code, i.name, i.unit, i.min_qty, i.reorder_point, i.is_critical,
  coalesce((select sum(app.move_sign(m.move_type) * m.quantity) from public.stock_movements m where m.item_id = i.id), 0) as on_hand,
  coalesce((select sum(r.quantity) from public.stock_reservations r where r.item_id = i.id and r.status = 'active'), 0) as reserved,
  coalesce((select sum(app.move_sign(m.move_type) * m.quantity) from public.stock_movements m where m.item_id = i.id), 0)
   - coalesce((select sum(r.quantity) from public.stock_reservations r where r.item_id = i.id and r.status = 'active'), 0) as available
from public.inventory_items i where i.archived_at is null;

-- Pas de stock négatif
create or replace function app.guard_stock() returns trigger language plpgsql as $$
declare v_on_hand numeric;
begin
  if app.move_sign(new.move_type) < 0 then
    select coalesce(sum(app.move_sign(move_type) * quantity), 0) into v_on_hand from public.stock_movements where item_id = new.item_id;
    if v_on_hand - new.quantity < 0 then
      raise exception 'Stock insuffisant (disponible : %)', v_on_hand using errcode = 'check_violation';
    end if;
  end if;
  return new;
end $$;
create trigger trg_stock_guard before insert on public.stock_movements for each row execute function app.guard_stock();

-- Mouvement contrôlé (magasinier) --------------------------------------------
create or replace function public.record_stock_movement(p_item uuid, p_type public.stock_move_type, p_qty numeric, p_reason text, p_wo uuid default null, p_reference text default null)
returns uuid language plpgsql security definer set search_path = public, app as $$
declare v_id uuid;
begin
  if not app.has_perm('inventory.move') then raise exception 'Permission refusée' using errcode = 'insufficient_privilege'; end if;
  if coalesce(trim(p_reason),'') = '' then raise exception 'Motif obligatoire'; end if;
  insert into public.stock_movements(item_id, move_type, quantity, reason, work_order_id, reference)
  values (p_item, p_type, p_qty, p_reason, p_wo, p_reference) returning id into v_id;
  return v_id;
end $$;
