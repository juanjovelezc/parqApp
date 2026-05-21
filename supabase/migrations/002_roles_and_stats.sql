-- =============================================================================
-- ParqApp — Migración 002: Roles (admin / operator)
--
-- Cambios:
--   * Nueva tabla `parking_lot_members` con rol por usuario.
--   * El creador del parqueadero queda automáticamente como `admin`.
--   * Las RLS se rehacen para usar membresía en lugar de `owner_id`.
--   * Los operadores SOLO pueden ver el parqueadero, listar vehículos
--     adentro y registrar entrada/salida. NO pueden editar tarifas,
--     parqueadero ni borrar nada.
--   * Funciones `stats_daily`, `stats_monthly`, `stats_yearly` para los
--     dashboards del admin (respetan RLS).
-- =============================================================================

-- ============================================================================
-- ENUM: member_role
-- ============================================================================
do $$ begin
  create type member_role as enum ('admin', 'operator');
exception when duplicate_object then null; end $$;

-- ============================================================================
-- TABLE: parking_lot_members
-- ============================================================================
create table if not exists public.parking_lot_members (
  parking_lot_id uuid not null references public.parking_lots(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role member_role not null default 'operator',
  invited_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (parking_lot_id, user_id)
);

create index if not exists idx_members_user on public.parking_lot_members(user_id);
create index if not exists idx_members_lot on public.parking_lot_members(parking_lot_id);

-- ============================================================================
-- Backfill: cada owner existente se vuelve admin de su parqueadero
-- ============================================================================
insert into public.parking_lot_members (parking_lot_id, user_id, role)
select id, owner_id, 'admin'
from public.parking_lots
on conflict do nothing;

-- ============================================================================
-- Trigger: al crear un parqueadero, el owner queda como admin
-- ============================================================================
create or replace function public.add_owner_as_admin()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.parking_lot_members (parking_lot_id, user_id, role)
  values (new.id, new.owner_id, 'admin')
  on conflict do nothing;
  return new;
end; $$;

drop trigger if exists on_parking_lot_created on public.parking_lots;
create trigger on_parking_lot_created
  after insert on public.parking_lots
  for each row execute function public.add_owner_as_admin();

-- ============================================================================
-- Helpers de membresía (SECURITY DEFINER para evitar recursión en RLS)
-- ============================================================================
create or replace function public.is_lot_member(p_lot uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.parking_lot_members
     where parking_lot_id = p_lot and user_id = auth.uid()
  );
$$;

create or replace function public.is_lot_admin(p_lot uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.parking_lot_members
     where parking_lot_id = p_lot and user_id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.current_lot_role(p_lot uuid)
returns text language sql stable security definer set search_path = public as $$
  select role::text from public.parking_lot_members
   where parking_lot_id = p_lot and user_id = auth.uid();
$$;

grant execute on function public.is_lot_member(uuid)  to authenticated;
grant execute on function public.is_lot_admin(uuid)   to authenticated;
grant execute on function public.current_lot_role(uuid) to authenticated;

-- ============================================================================
-- RLS para parking_lot_members
-- ============================================================================
alter table public.parking_lot_members enable row level security;

drop policy if exists "members_select" on public.parking_lot_members;
create policy "members_select" on public.parking_lot_members
  for select using (
    user_id = auth.uid()                              -- vea su propia fila
    or public.is_lot_admin(parking_lot_id)            -- el admin ve todo el equipo
  );

-- Solo el admin puede insertar/editar/eliminar miembros del lot
drop policy if exists "members_insert_admin" on public.parking_lot_members;
create policy "members_insert_admin" on public.parking_lot_members
  for insert with check (public.is_lot_admin(parking_lot_id));

drop policy if exists "members_update_admin" on public.parking_lot_members;
create policy "members_update_admin" on public.parking_lot_members
  for update using (public.is_lot_admin(parking_lot_id))
  with check (public.is_lot_admin(parking_lot_id));

drop policy if exists "members_delete_admin" on public.parking_lot_members;
create policy "members_delete_admin" on public.parking_lot_members
  for delete using (
    public.is_lot_admin(parking_lot_id)
    and not (user_id = auth.uid())   -- el admin no puede borrarse a sí mismo
  );

-- ============================================================================
-- Reemplazar RLS de parking_lots: cualquier miembro lee; solo admin escribe
-- ============================================================================
drop policy if exists "parking_lots_owner_all" on public.parking_lots;

drop policy if exists "parking_lots_select_member" on public.parking_lots;
create policy "parking_lots_select_member" on public.parking_lots
  for select using (public.is_lot_member(id));

drop policy if exists "parking_lots_insert_self" on public.parking_lots;
create policy "parking_lots_insert_self" on public.parking_lots
  for insert with check (auth.uid() = owner_id);

drop policy if exists "parking_lots_update_admin" on public.parking_lots;
create policy "parking_lots_update_admin" on public.parking_lots
  for update using (public.is_lot_admin(id))
  with check (public.is_lot_admin(id));

drop policy if exists "parking_lots_delete_admin" on public.parking_lots;
create policy "parking_lots_delete_admin" on public.parking_lots
  for delete using (public.is_lot_admin(id));

-- ============================================================================
-- Reemplazar RLS de rates: miembros leen, admin escribe
-- ============================================================================
drop policy if exists "rates_owner_all" on public.rates;

drop policy if exists "rates_select_member" on public.rates;
create policy "rates_select_member" on public.rates
  for select using (public.is_lot_member(parking_lot_id));

drop policy if exists "rates_write_admin" on public.rates;
create policy "rates_write_admin" on public.rates
  for all
  using (public.is_lot_admin(parking_lot_id))
  with check (public.is_lot_admin(parking_lot_id));

-- ============================================================================
-- Reemplazar RLS de vehicle_logs:
--   - Miembros leen e insertan (cualquier rol puede registrar entrada/salida)
--   - Miembros pueden actualizar (para registrar salida)
--   - Solo admin puede borrar
-- ============================================================================
drop policy if exists "vehicle_logs_owner_all" on public.vehicle_logs;

drop policy if exists "vehicle_logs_select_member" on public.vehicle_logs;
create policy "vehicle_logs_select_member" on public.vehicle_logs
  for select using (public.is_lot_member(parking_lot_id));

drop policy if exists "vehicle_logs_insert_member" on public.vehicle_logs;
create policy "vehicle_logs_insert_member" on public.vehicle_logs
  for insert with check (public.is_lot_member(parking_lot_id));

drop policy if exists "vehicle_logs_update_member" on public.vehicle_logs;
create policy "vehicle_logs_update_member" on public.vehicle_logs
  for update using (public.is_lot_member(parking_lot_id))
  with check (public.is_lot_member(parking_lot_id));

drop policy if exists "vehicle_logs_delete_admin" on public.vehicle_logs;
create policy "vehicle_logs_delete_admin" on public.vehicle_logs
  for delete using (public.is_lot_admin(parking_lot_id));

-- ============================================================================
-- VIEW con join al miembro (para el admin que quiere saber quién registró)
-- ============================================================================
drop view if exists public.vehicles_inside;
create or replace view public.vehicles_inside as
  select
    vl.*,
    pl.name as parking_lot_name,
    extract(epoch from (now() - vl.entry_time))/60 as minutes_inside
  from public.vehicle_logs vl
  join public.parking_lots pl on pl.id = vl.parking_lot_id
  where vl.status = 'inside';

grant select on public.vehicles_inside to authenticated;

-- ============================================================================
-- Funciones de estadísticas (solo admin del parqueadero)
-- ============================================================================
-- Día a día (últimos N días)
create or replace function public.stats_daily(p_lot uuid, p_days int default 30)
returns table(
  bucket date,
  total_entries bigint,
  total_exits bigint,
  revenue numeric
) language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_lot_admin(p_lot) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  return query
  with days as (
    select generate_series(
      (now() at time zone 'America/Bogota')::date - (p_days - 1),
      (now() at time zone 'America/Bogota')::date,
      interval '1 day'
    )::date as d
  ),
  entries as (
    select (entry_time at time zone 'America/Bogota')::date as d,
           count(*) as c
    from public.vehicle_logs
    where parking_lot_id = p_lot
      and entry_time >= now() - (p_days || ' days')::interval
    group by 1
  ),
  exits as (
    select (exit_time at time zone 'America/Bogota')::date as d,
           count(*) as c,
           coalesce(sum(amount_charged), 0) as rev
    from public.vehicle_logs
    where parking_lot_id = p_lot
      and exit_time is not null
      and exit_time >= now() - (p_days || ' days')::interval
    group by 1
  )
  select days.d::date,
         coalesce(entries.c, 0)::bigint,
         coalesce(exits.c, 0)::bigint,
         coalesce(exits.rev, 0)::numeric
    from days
    left join entries on entries.d = days.d
    left join exits   on exits.d = days.d
   order by days.d;
end; $$;

-- Mes a mes (últimos N meses)
create or replace function public.stats_monthly(p_lot uuid, p_months int default 12)
returns table(
  bucket date,
  total_entries bigint,
  total_exits bigint,
  revenue numeric
) language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_lot_admin(p_lot) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  return query
  with months as (
    select generate_series(
      date_trunc('month', now() at time zone 'America/Bogota')::date - ((p_months - 1) || ' months')::interval,
      date_trunc('month', now() at time zone 'America/Bogota')::date,
      interval '1 month'
    )::date as d
  ),
  entries as (
    select date_trunc('month', entry_time at time zone 'America/Bogota')::date as d,
           count(*) as c
    from public.vehicle_logs
    where parking_lot_id = p_lot
      and entry_time >= date_trunc('month', now()) - ((p_months - 1) || ' months')::interval
    group by 1
  ),
  exits as (
    select date_trunc('month', exit_time at time zone 'America/Bogota')::date as d,
           count(*) as c,
           coalesce(sum(amount_charged), 0) as rev
    from public.vehicle_logs
    where parking_lot_id = p_lot
      and exit_time is not null
      and exit_time >= date_trunc('month', now()) - ((p_months - 1) || ' months')::interval
    group by 1
  )
  select months.d::date,
         coalesce(entries.c, 0)::bigint,
         coalesce(exits.c, 0)::bigint,
         coalesce(exits.rev, 0)::numeric
    from months
    left join entries on entries.d = months.d
    left join exits   on exits.d = months.d
   order by months.d;
end; $$;

-- Año a año (últimos N años)
create or replace function public.stats_yearly(p_lot uuid, p_years int default 5)
returns table(
  bucket date,
  total_entries bigint,
  total_exits bigint,
  revenue numeric
) language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_lot_admin(p_lot) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  return query
  with years as (
    select generate_series(
      date_trunc('year', now() at time zone 'America/Bogota')::date - ((p_years - 1) || ' years')::interval,
      date_trunc('year', now() at time zone 'America/Bogota')::date,
      interval '1 year'
    )::date as d
  ),
  entries as (
    select date_trunc('year', entry_time at time zone 'America/Bogota')::date as d,
           count(*) as c
    from public.vehicle_logs
    where parking_lot_id = p_lot
      and entry_time >= date_trunc('year', now()) - ((p_years - 1) || ' years')::interval
    group by 1
  ),
  exits as (
    select date_trunc('year', exit_time at time zone 'America/Bogota')::date as d,
           count(*) as c,
           coalesce(sum(amount_charged), 0) as rev
    from public.vehicle_logs
    where parking_lot_id = p_lot
      and exit_time is not null
      and exit_time >= date_trunc('year', now()) - ((p_years - 1) || ' years')::interval
    group by 1
  )
  select years.d::date,
         coalesce(entries.c, 0)::bigint,
         coalesce(exits.c, 0)::bigint,
         coalesce(exits.rev, 0)::numeric
    from years
    left join entries on entries.d = years.d
    left join exits   on exits.d = years.d
   order by years.d;
end; $$;

grant execute on function public.stats_daily   to authenticated;
grant execute on function public.stats_monthly to authenticated;
grant execute on function public.stats_yearly  to authenticated;
grant select, insert, update, delete on public.parking_lot_members to authenticated;
