-- =============================================================================
-- Proo Cut — Complete Supabase SQL Editor Schema
-- =============================================================================
-- Paste this entire script into Supabase Dashboard -> SQL Editor -> New Query
-- and click RUN. It is idempotent (safe to run more than once).
--
-- Features included:
--   1. public.users           (linked 1:1 with auth.users for Customer & Salon accounts)
--   2. public.salons          (salon profiles, GPS coords, hours, UPI ID, status)
--   3. public.salon_services  (services per salon with INR price & duration)
--   4. public.barbers         (stylists/barbers per salon with specialization & rating)
--   5. public.bookings        (appointments with token deposit, UTR & status workflow)
--   6. public.booking_services(line items joining bookings <-> salon_services)
--   7. Automatic profile trigger on auth.users signup (works even with email confirmation ON!)
--   8. updated_at triggers on all mutable tables
--   9. SECURITY DEFINER helper functions (zero infinite RLS recursion!)
--  10. Strict Row Level Security (RLS) policies for public browse, customers & salon owners
--  11. Optional sample seed query at the bottom (commented out)
-- =============================================================================

-- Enable UUID generation
create extension if not exists "pgcrypto";

-- =============================================================================
-- 1. TABLES
-- =============================================================================

-- Users (profiles for both Customers and Salon Owners / Merchants)
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  auth_uid uuid unique references auth.users(id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) >= 2),
  email text unique not null,
  phone text,
  avatar_url text,
  role text not null default 'customer'
    check (role in ('customer', 'partner', 'admin')),
  account_type text not null default 'customer'
    check (account_type in ('customer', 'merchant', 'salon_owner', 'admin')),
  upi_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Salons
create table if not exists public.salons (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) >= 2),
  description text,
  address text not null,
  city text not null,
  upi_id text,
  map_link text,
  image_url text,
  contact_name text not null,
  contact_phone text not null,
  contact_email text not null,
  opening_time time not null default '10:00:00',
  closing_time time not null default '20:00:00',
  closed_on_sunday boolean not null default false,
  latitude double precision,
  longitude double precision,
  rating numeric(2,1) not null default 4.5 check (rating >= 0 and rating <= 5),
  -- 'active' makes newly registered salons immediately discoverable on the app.
  -- Change default to 'pending' if you want manual admin approval first.
  status text not null default 'active'
    check (status in ('pending', 'active', 'suspended', 'inactive')),
  registration_fee_paid boolean not null default false,
  registration_utr text,
  registration_paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Salon Services
create table if not exists public.salon_services (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  service_name text not null check (char_length(trim(service_name)) >= 2),
  price numeric(10,2) not null check (price > 0),
  estimated_time_minutes integer not null check (estimated_time_minutes between 5 and 480),
  category text default 'General',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Barbers / Stylists
create table if not exists public.barbers (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  name text not null check (char_length(trim(name)) >= 2),
  experience_years integer not null default 0 check (experience_years >= 0 and experience_years <= 80),
  specialization text default 'General Stylist',
  rating numeric(2,1) not null default 4.5 check (rating >= 0 and rating <= 5),
  image_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Bookings
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  barber_id uuid references public.barbers(id) on delete set null,
  customer_id uuid not null references public.users(id) on delete cascade,
  booking_date date not null,
  booking_time time not null,
  total_amount numeric(10,2) not null check (total_amount >= 0),
  token_amount numeric(10,2) not null default 0 check (token_amount >= 0),
  token_utr text,
  total_duration_minutes integer not null default 30 check (total_duration_minutes > 0),
  status text not null default 'pending'
    check (status in ('pending', 'pending_payment', 'confirmed', 'completed', 'cancelled')),
  customer_name text not null,
  customer_phone text not null,
  customer_email text,
  special_instructions text,
  salon_upi_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Booking Services (join table)
create table if not exists public.booking_services (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  service_id uuid references public.salon_services(id) on delete set null,
  service_name_snapshot text,
  quantity integer not null default 1 check (quantity > 0),
  price numeric(10,2) not null check (price >= 0),
  created_at timestamptz not null default now()
);

-- =============================================================================
-- 2. INDEXES FOR FAST QUERIES
-- =============================================================================

create index if not exists idx_users_auth_uid on public.users(auth_uid);
create index if not exists idx_users_role on public.users(role);
create index if not exists idx_salons_user_id on public.salons(user_id);
create index if not exists idx_salons_status on public.salons(status);
create index if not exists idx_salons_city on public.salons(lower(city));
create index if not exists idx_salons_coords on public.salons(latitude, longitude);
create index if not exists idx_services_salon_id on public.salon_services(salon_id);
create index if not exists idx_barbers_salon_id on public.barbers(salon_id);
create index if not exists idx_bookings_customer_id on public.bookings(customer_id);
create index if not exists idx_bookings_salon_id on public.bookings(salon_id);
create index if not exists idx_bookings_barber_date on public.bookings(barber_id, booking_date);
create index if not exists idx_bookings_status on public.bookings(status);
create index if not exists idx_booking_services_booking_id on public.booking_services(booking_id);

-- =============================================================================
-- 3. HELPER FUNCTIONS & TRIGGERS
-- =============================================================================

-- Automatically keep updated_at fresh
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_users_updated_at on public.users;
create trigger trg_users_updated_at
  before update on public.users
  for each row execute function public.set_updated_at();

drop trigger if exists trg_salons_updated_at on public.salons;
create trigger trg_salons_updated_at
  before update on public.salons
  for each row execute function public.set_updated_at();

drop trigger if exists trg_services_updated_at on public.salon_services;
create trigger trg_services_updated_at
  before update on public.salon_services
  for each row execute function public.set_updated_at();

drop trigger if exists trg_barbers_updated_at on public.barbers;
create trigger trg_barbers_updated_at
  before update on public.barbers
  for each row execute function public.set_updated_at();

drop trigger if exists trg_bookings_updated_at on public.bookings;
create trigger trg_bookings_updated_at
  before update on public.bookings
  for each row execute function public.set_updated_at();

-- Helper: get current public.users.id from auth.uid() (avoids RLS recursion)
create or replace function public.current_app_user_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.users where auth_uid = auth.uid() limit 1;
$$;

-- Helper: check if the logged-in user owns a specific salon
create or replace function public.owns_salon(target_salon_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.salons s
    join public.users u on u.id = s.user_id
    where s.id = target_salon_id
      and u.auth_uid = auth.uid()
  );
$$;

-- Helper: check if the logged-in user owns a specific booking's salon
create or replace function public.owns_booking_salon(target_booking_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.bookings b
    join public.salons s on s.id = b.salon_id
    join public.users u on u.id = s.user_id
    where b.id = target_booking_id
      and u.auth_uid = auth.uid()
  );
$$;

-- Helper: check if the logged-in user is the customer of a booking
create or replace function public.is_booking_customer(target_booking_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.bookings b
    join public.users u on u.id = b.customer_id
    where b.id = target_booking_id
      and u.auth_uid = auth.uid()
  );
$$;

-- Automatic profile creation when ANY user (Customer OR Salon Owner) signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested_account_type text;
  resolved_role text;
  resolved_account_type text;
  raw_name text;
begin
  requested_account_type := lower(coalesce(new.raw_user_meta_data->>'account_type', new.raw_user_meta_data->>'role', 'customer'));

  if requested_account_type in ('merchant', 'partner', 'salon', 'salon_owner') then
    resolved_role := 'partner';
    resolved_account_type := 'merchant';
  else
    resolved_role := 'customer';
    resolved_account_type := 'customer';
  end if;

  raw_name := nullif(trim(coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', '')), '');
  if raw_name is null or char_length(raw_name) < 2 then
    raw_name := split_part(coalesce(new.email, 'User'), '@', 1);
  end if;

  insert into public.users (auth_uid, full_name, email, phone, avatar_url, role, account_type)
  values (
    new.id,
    raw_name,
    new.email,
    nullif(trim(coalesce(new.raw_user_meta_data->>'phone', '')), ''),
    nullif(trim(coalesce(new.raw_user_meta_data->>'avatar_url', '')), ''),
    resolved_role,
    resolved_account_type
  )
  on conflict (auth_uid) do update
  set
    full_name = coalesce(excluded.full_name, public.users.full_name),
    email = excluded.email,
    phone = coalesce(excluded.phone, public.users.phone),
    updated_at = now();

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =============================================================================
-- 4. ROW LEVEL SECURITY (RLS) POLICIES
-- =============================================================================

alter table public.users enable row level security;
alter table public.salons enable row level security;
alter table public.salon_services enable row level security;
alter table public.barbers enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_services enable row level security;

-- --- public.users ---
drop policy if exists "users_select_own" on public.users;
create policy "users_select_own"
  on public.users for select
  using (auth.uid() = auth_uid);

drop policy if exists "users_insert_own" on public.users;
create policy "users_insert_own"
  on public.users for insert
  with check (auth.uid() = auth_uid);

drop policy if exists "users_update_own" on public.users;
create policy "users_update_own"
  on public.users for update
  using (auth.uid() = auth_uid)
  with check (auth.uid() = auth_uid);

-- --- public.salons ---
drop policy if exists "salons_public_read" on public.salons;
create policy "salons_public_read"
  on public.salons for select
  using (status = 'active' or user_id = public.current_app_user_id());

drop policy if exists "salons_owner_insert" on public.salons;
create policy "salons_owner_insert"
  on public.salons for insert
  with check (user_id = public.current_app_user_id());

drop policy if exists "salons_owner_update" on public.salons;
create policy "salons_owner_update"
  on public.salons for update
  using (user_id = public.current_app_user_id())
  with check (user_id = public.current_app_user_id());

drop policy if exists "salons_owner_delete" on public.salons;
create policy "salons_owner_delete"
  on public.salons for delete
  using (user_id = public.current_app_user_id());

-- --- public.salon_services ---
drop policy if exists "services_public_read" on public.salon_services;
create policy "services_public_read"
  on public.salon_services for select
  using (
    exists (
      select 1 from public.salons s
      where s.id = salon_services.salon_id
        and (s.status = 'active' or s.user_id = public.current_app_user_id())
    )
  );

drop policy if exists "services_owner_insert" on public.salon_services;
create policy "services_owner_insert"
  on public.salon_services for insert
  with check (public.owns_salon(salon_id));

drop policy if exists "services_owner_update" on public.salon_services;
create policy "services_owner_update"
  on public.salon_services for update
  using (public.owns_salon(salon_id))
  with check (public.owns_salon(salon_id));

drop policy if exists "services_owner_delete" on public.salon_services;
create policy "services_owner_delete"
  on public.salon_services for delete
  using (public.owns_salon(salon_id));

-- --- public.barbers ---
drop policy if exists "barbers_public_read" on public.barbers;
create policy "barbers_public_read"
  on public.barbers for select
  using (
    exists (
      select 1 from public.salons s
      where s.id = barbers.salon_id
        and (s.status = 'active' or s.user_id = public.current_app_user_id())
    )
  );

drop policy if exists "barbers_owner_insert" on public.barbers;
create policy "barbers_owner_insert"
  on public.barbers for insert
  with check (public.owns_salon(salon_id));

drop policy if exists "barbers_owner_update" on public.barbers;
create policy "barbers_owner_update"
  on public.barbers for update
  using (public.owns_salon(salon_id))
  with check (public.owns_salon(salon_id));

drop policy if exists "barbers_owner_delete" on public.barbers;
create policy "barbers_owner_delete"
  on public.barbers for delete
  using (public.owns_salon(salon_id));

-- --- public.bookings ---
-- Customers read their own bookings; salon owners read bookings for their salons.
drop policy if exists "bookings_read_customer_or_owner" on public.bookings;
create policy "bookings_read_customer_or_owner"
  on public.bookings for select
  using (
    customer_id = public.current_app_user_id()
    or public.owns_salon(salon_id)
  );

drop policy if exists "bookings_customer_insert" on public.bookings;
create policy "bookings_customer_insert"
  on public.bookings for insert
  with check (customer_id = public.current_app_user_id());

drop policy if exists "bookings_update_customer_or_owner" on public.bookings;
create policy "bookings_update_customer_or_owner"
  on public.bookings for update
  using (
    customer_id = public.current_app_user_id()
    or public.owns_salon(salon_id)
  )
  with check (
    customer_id = public.current_app_user_id()
    or public.owns_salon(salon_id)
  );

drop policy if exists "bookings_delete_owner" on public.bookings;
create policy "bookings_delete_owner"
  on public.bookings for delete
  using (
    customer_id = public.current_app_user_id()
    or public.owns_salon(salon_id)
  );

-- --- public.booking_services ---
drop policy if exists "booking_services_read" on public.booking_services;
create policy "booking_services_read"
  on public.booking_services for select
  using (
    public.is_booking_customer(booking_id)
    or public.owns_booking_salon(booking_id)
  );

drop policy if exists "booking_services_insert" on public.booking_services;
create policy "booking_services_insert"
  on public.booking_services for insert
  with check (
    public.is_booking_customer(booking_id)
    or public.owns_booking_salon(booking_id)
  );

drop policy if exists "booking_services_delete" on public.booking_services;
create policy "booking_services_delete"
  on public.booking_services for delete
  using (public.owns_booking_salon(booking_id));

-- =============================================================================
-- 5. OPTIONAL: SAFE RPC FOR PUBLIC BOOKED TIME SLOTS (no PII exposed!)
-- =============================================================================
-- Allows logged-in users (or guests checking availability) to see occupied
-- slots for a barber on a date WITHOUT exposing other customers' names/phones.

create or replace function public.get_booked_slots(
  p_salon_id uuid,
  p_barber_id uuid,
  p_booking_date date
)
returns table (
  booking_time time,
  total_duration_minutes integer
)
language sql
stable
security definer
set search_path = public
as $$
  select b.booking_time, b.total_duration_minutes
  from public.bookings b
  where b.salon_id = p_salon_id
    and b.barber_id = p_barber_id
    and b.booking_date = p_booking_date
    and b.status in ('pending', 'pending_payment', 'confirmed');
$$;

grant execute on function public.get_booked_slots(uuid, uuid, date) to anon, authenticated;

-- =============================================================================
-- 6. AUTHENTICATION & EMAIL CONFIRMATION NOTES
-- =============================================================================
-- In Supabase Dashboard -> Authentication -> Providers -> Email:
--   - Enable Email provider.
--   - For instant login during testing, turn OFF "Confirm email" (optional).
--   - In Authentication -> URL Configuration:
--       Site URL: https://YOUR-APP.vercel.app
--       Redirect URLs:
--         http://localhost:3000/**
--         https://YOUR-APP.vercel.app/**
--   - To enable Google Login:
--       Authentication -> Providers -> Google -> add Client ID & Secret.
-- =============================================================================
-- 7. DONE!
--    Test flow:
--      1. Register a Salon Owner via /register (choose "Salon / Merchant").
--      2. Complete salon profile, services, and GPS coords on /merchant/register.
--      3. Add barbers on /profile -> Salon Studio tab.
--      4. Register a Customer via /register (choose "Customer").
--      5. Browse on / or /search, book a slot, pay token UPI, submit UTR.
--      6. Manage status (Confirm / Complete / Cancel) on /bookings!
-- =============================================================================

-- =============================================================================
-- 8. PUSH NOTIFICATION DEVICE TOKENS (Firebase Cloud Messaging / Android)
-- =============================================================================

create table if not exists public.device_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  token text not null unique,
  platform text not null default 'android' check (platform in ('android', 'ios', 'web')),
  device_label text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_device_tokens_user_id on public.device_tokens(user_id);

drop trigger if exists trg_device_tokens_updated_at on public.device_tokens;
create trigger trg_device_tokens_updated_at
  before update on public.device_tokens
  for each row execute function public.set_updated_at();

alter table public.device_tokens enable row level security;

drop policy if exists "device_tokens_select_own" on public.device_tokens;
create policy "device_tokens_select_own"
  on public.device_tokens for select
  using (user_id = public.current_app_user_id());

drop policy if exists "device_tokens_insert_own" on public.device_tokens;
create policy "device_tokens_insert_own"
  on public.device_tokens for insert
  with check (user_id = public.current_app_user_id());

drop policy if exists "device_tokens_update_own" on public.device_tokens;
create policy "device_tokens_update_own"
  on public.device_tokens for update
  using (user_id = public.current_app_user_id())
  with check (user_id = public.current_app_user_id());

drop policy if exists "device_tokens_delete_own" on public.device_tokens;
create policy "device_tokens_delete_own"
  on public.device_tokens for delete
  using (user_id = public.current_app_user_id());

-- =============================================================================
-- 9. ADMIN ROLE HELPERS & RLS POLICIES (for /nom/int/admin dashboard)
-- =============================================================================

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.users
    where auth_uid = auth.uid()
      and role = 'admin'
  );
$$;

-- public.users admin policies
drop policy if exists "users_admin_select_all" on public.users;
create policy "users_admin_select_all"
  on public.users for select
  using (public.is_admin());

drop policy if exists "users_admin_update_all" on public.users;
create policy "users_admin_update_all"
  on public.users for update
  using (public.is_admin())
  with check (public.is_admin());

-- public.salons admin policies
drop policy if exists "salons_admin_select_all" on public.salons;
create policy "salons_admin_select_all"
  on public.salons for select
  using (public.is_admin());

drop policy if exists "salons_admin_update_all" on public.salons;
create policy "salons_admin_update_all"
  on public.salons for update
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "salons_admin_delete_all" on public.salons;
create policy "salons_admin_delete_all"
  on public.salons for delete
  using (public.is_admin());

-- public.salon_services & barbers admin policies
drop policy if exists "services_admin_all" on public.salon_services;
create policy "services_admin_all"
  on public.salon_services for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "barbers_admin_all" on public.barbers;
create policy "barbers_admin_all"
  on public.barbers for all
  using (public.is_admin())
  with check (public.is_admin());

-- public.bookings & booking_services admin policies
drop policy if exists "bookings_admin_all" on public.bookings;
create policy "bookings_admin_all"
  on public.bookings for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "booking_services_admin_select" on public.booking_services;
create policy "booking_services_admin_select"
  on public.booking_services for select
  using (public.is_admin());

-- public.device_tokens admin read (for broadcast push notifications)
drop policy if exists "device_tokens_admin_select_all" on public.device_tokens;
create policy "device_tokens_admin_select_all"
  on public.device_tokens for select
  using (public.is_admin());

-- To promote your account to admin, run this once with YOUR email:
-- update public.users set role = 'admin', account_type = 'admin' where email = 'you@example.com';
