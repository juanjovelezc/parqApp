-- =============================================================================
-- ParqApp — Esquema inicial
-- Multi-tenant con Row Level Security (RLS)
-- Cada operador (auth.uid) solo accede a SUS parqueaderos y registros
-- =============================================================================

-- Extensiones requeridas
create extension if not exists "pgcrypto";

-- ============================================================================
-- ENUMS
-- ============================================================================
do $$ begin
  create type vehicle_type as enum ('car', 'motorcycle');
exception when duplicate_object then null; end $$;

do $$ begin
  create type rate_unit as enum ('hour', 'day', 'minute');
exception when duplicate_object then null; end $$;

do $$ begin
  create type vehicle_status as enum ('inside', 'completed');
exception when duplicate_object then null; end $$;

-- ============================================================================
-- TABLE: profiles  (extensión de auth.users)
-- ============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Trigger: crear profile automáticamente al registrarse
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', ''));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- TABLE: parking_lots  (parqueaderos)
-- ============================================================================
create table if not exists public.parking_lots (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  address text not null,
  city text,
  country text default 'Colombia',
  phone text,
  -- horario: jsonb con 7 días {monday:{open:"06:00",close:"22:00",closed:false}, ...}
  schedule jsonb not null default '{
    "monday":    {"open":"06:00","close":"22:00","closed":false},
    "tuesday":   {"open":"06:00","close":"22:00","closed":false},
    "wednesday": {"open":"06:00","close":"22:00","closed":false},
    "thursday":  {"open":"06:00","close":"22:00","closed":false},
    "friday":    {"open":"06:00","close":"22:00","closed":false},
    "saturday":  {"open":"07:00","close":"22:00","closed":false},
    "sunday":    {"open":"08:00","close":"20:00","closed":false}
  }'::jsonb,
  timezone text not null default 'America/Bogota',
  currency text not null default 'COP',
  capacity_cars int default 0,
  capacity_motorcycles int default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_parking_lots_owner on public.parking_lots(owner_id);

-- ============================================================================
-- TABLE: rates  (tarifas)
-- ============================================================================
create table if not exists public.rates (
  id uuid primary key default gen_random_uuid(),
  parking_lot_id uuid not null references public.parking_lots(id) on delete cascade,
  vehicle_type vehicle_type not null,
  unit rate_unit not null,
  amount numeric(12,2) not null check (amount >= 0),
  -- minutos de gracia: si el vehículo sale antes, no se cobra
  grace_minutes int not null default 0 check (grace_minutes >= 0),
  -- mínimo a cobrar (en la unidad indicada): ej. cobrar mínimo 1 hora
  minimum_units int not null default 1 check (minimum_units >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (parking_lot_id, vehicle_type, unit)
);

create index if not exists idx_rates_parking_lot on public.rates(parking_lot_id);

-- ============================================================================
-- TABLE: vehicle_logs  (entradas y salidas)
-- ============================================================================
create table if not exists public.vehicle_logs (
  id uuid primary key default gen_random_uuid(),
  parking_lot_id uuid not null references public.parking_lots(id) on delete cascade,
  license_plate text not null,
  customer_phone text not null,
  vehicle_type vehicle_type not null,
  entry_time timestamptz not null default now(),
  exit_time timestamptz,
  amount_charged numeric(12,2),
  status vehicle_status not null default 'inside',
  whatsapp_entry_sent boolean not null default false,
  whatsapp_entry_error text,
  whatsapp_exit_sent boolean not null default false,
  whatsapp_exit_error text,
  notes text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_vehicle_logs_parking on public.vehicle_logs(parking_lot_id);
create index if not exists idx_vehicle_logs_status on public.vehicle_logs(parking_lot_id, status);
create index if not exists idx_vehicle_logs_plate on public.vehicle_logs(parking_lot_id, license_plate);
create index if not exists idx_vehicle_logs_entry_time on public.vehicle_logs(parking_lot_id, entry_time desc);

-- Restricción: una misma placa no puede estar dos veces "inside" en el mismo parqueadero
create unique index if not exists idx_vehicle_logs_unique_inside
  on public.vehicle_logs(parking_lot_id, license_plate)
  where status = 'inside';

-- ============================================================================
-- TRIGGER: updated_at automático
-- ============================================================================
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

drop trigger if exists set_updated_at_profiles on public.profiles;
create trigger set_updated_at_profiles before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists set_updated_at_parking_lots on public.parking_lots;
create trigger set_updated_at_parking_lots before update on public.parking_lots
  for each row execute function public.set_updated_at();

drop trigger if exists set_updated_at_rates on public.rates;
create trigger set_updated_at_rates before update on public.rates
  for each row execute function public.set_updated_at();

drop trigger if exists set_updated_at_vehicle_logs on public.vehicle_logs;
create trigger set_updated_at_vehicle_logs before update on public.vehicle_logs
  for each row execute function public.set_updated_at();

-- ============================================================================
-- FUNCTION: calcular cobro de un vehículo en función de la tarifa
-- ============================================================================
create or replace function public.calculate_charge(
  p_parking_lot_id uuid,
  p_vehicle_type vehicle_type,
  p_entry timestamptz,
  p_exit timestamptz
) returns numeric language plpgsql stable as $$
declare
  v_minutes numeric;
  v_hourly rates%rowtype;
  v_daily  rates%rowtype;
  v_amount numeric := 0;
  v_days int;
  v_remaining_minutes numeric;
  v_hours numeric;
begin
  v_minutes := greatest(0, extract(epoch from (p_exit - p_entry)) / 60.0);

  -- traer tarifa horaria
  select * into v_hourly from rates
   where parking_lot_id = p_parking_lot_id
     and vehicle_type = p_vehicle_type
     and unit = 'hour'
   limit 1;

  -- traer tarifa diaria
  select * into v_daily from rates
   where parking_lot_id = p_parking_lot_id
     and vehicle_type = p_vehicle_type
     and unit = 'day'
   limit 1;

  -- aplicar minutos de gracia
  if v_hourly.id is not null and v_minutes <= v_hourly.grace_minutes then
    return 0;
  end if;

  if v_daily.id is not null then
    v_days := floor(v_minutes / (60*24))::int;
    v_remaining_minutes := v_minutes - (v_days * 60 * 24);
    v_amount := v_days * v_daily.amount;
    if v_hourly.id is not null then
      v_hours := ceil(v_remaining_minutes / 60.0);
      v_hours := greatest(v_hours, case when v_days = 0 then v_hourly.minimum_units else 0 end);
      v_amount := v_amount + v_hours * v_hourly.amount;
    end if;
  elsif v_hourly.id is not null then
    v_hours := ceil(v_minutes / 60.0);
    v_hours := greatest(v_hours, v_hourly.minimum_units);
    v_amount := v_hours * v_hourly.amount;
  end if;

  return round(v_amount, 2);
end;
$$;

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================
alter table public.profiles      enable row level security;
alter table public.parking_lots  enable row level security;
alter table public.rates         enable row level security;
alter table public.vehicle_logs  enable row level security;

-- ----- profiles: solo el dueño puede ver/editar
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);

-- ----- parking_lots: solo el owner
drop policy if exists "parking_lots_owner_all" on public.parking_lots;
create policy "parking_lots_owner_all" on public.parking_lots
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- ----- rates: a través del parking_lot.owner
drop policy if exists "rates_owner_all" on public.rates;
create policy "rates_owner_all" on public.rates
  for all
  using (exists (
    select 1 from public.parking_lots pl
     where pl.id = rates.parking_lot_id and pl.owner_id = auth.uid()
  ))
  with check (exists (
    select 1 from public.parking_lots pl
     where pl.id = rates.parking_lot_id and pl.owner_id = auth.uid()
  ));

-- ----- vehicle_logs: a través del parking_lot.owner
drop policy if exists "vehicle_logs_owner_all" on public.vehicle_logs;
create policy "vehicle_logs_owner_all" on public.vehicle_logs
  for all
  using (exists (
    select 1 from public.parking_lots pl
     where pl.id = vehicle_logs.parking_lot_id and pl.owner_id = auth.uid()
  ))
  with check (exists (
    select 1 from public.parking_lots pl
     where pl.id = vehicle_logs.parking_lot_id and pl.owner_id = auth.uid()
  ));

-- ============================================================================
-- VIEW: vehículos actualmente dentro
-- ============================================================================
create or replace view public.vehicles_inside as
  select
    vl.*,
    pl.name as parking_lot_name,
    extract(epoch from (now() - vl.entry_time))/60 as minutes_inside
  from public.vehicle_logs vl
  join public.parking_lots pl on pl.id = vl.parking_lot_id
  where vl.status = 'inside';

-- ============================================================================
-- GRANTS
-- ============================================================================
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant select on public.vehicles_inside to authenticated;
grant execute on function public.calculate_charge to authenticated;
