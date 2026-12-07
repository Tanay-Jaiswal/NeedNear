-- NeedNear database schema + Row Level Security (RLS).
--
-- Big idea: the browser talks to the database directly (with the public anon key),
-- so the DATABASE must enforce the rules, not the React code.
--   * Everyone can read open needs.
--   * Helpers create pledges only through create_pledge(), which blocks over-pledging.
--   * Only the organisation's coordinator can confirm/reject a pledge (confirm_pledge / reject_pledge).
--     Confirming is the only thing that moves qty_confirmed and adds points.
--   * Only moderators change verification status and flags.
--   * Nobody can edit their own role or points.

-- ---------- Tables ----------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default 'New helper',
  role text not null default 'helper' check (role in ('helper', 'coordinator', 'moderator')),
  points integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.organizations (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  type text not null,
  lat double precision not null,
  lng double precision not null,
  address text,
  verification_status text not null default 'pending'
    check (verification_status in ('pending', 'demo_verified', 'rejected')),
  coordinator_id uuid references public.profiles (id) on delete set null
);

create table public.needs (
  id text primary key default gen_random_uuid()::text,
  org_id text not null references public.organizations (id) on delete cascade,
  title text not null,
  category text not null,
  deadline timestamptz,
  people_affected integer check (people_affected is null or people_affected >= 0),
  is_sos boolean not null default false,
  status text not null default 'open' check (status in ('draft', 'flagged', 'open', 'fulfilled', 'closed')),
  source_text text,
  created_at timestamptz not null default now()
);

create table public.need_items (
  id text primary key default gen_random_uuid()::text,
  need_id text not null references public.needs (id) on delete cascade,
  name text not null,
  unit text not null,
  qty_required integer not null check (qty_required >= 0),
  qty_confirmed integer not null default 0 check (qty_confirmed >= 0),
  -- Sum of pledges still "on the way". Kept here so the public can see progress
  -- bars without being able to read who pledged.
  qty_on_the_way integer not null default 0 check (qty_on_the_way >= 0),
  perishable boolean not null default false
);

create table public.pledges (
  id uuid primary key default gen_random_uuid(),
  need_item_id text not null references public.need_items (id) on delete cascade,
  helper_id uuid not null references public.profiles (id) on delete cascade,
  qty integer not null check (qty > 0),
  type text not null check (type in ('goods', 'hours', 'money_demo')),
  status text not null default 'pledged' check (status in ('pledged', 'confirmed', 'rejected')),
  points_awarded integer not null default 0,
  created_at timestamptz not null default now(),
  confirmed_at timestamptz
);

create table public.flags (
  id uuid primary key default gen_random_uuid(),
  need_id text not null references public.needs (id) on delete cascade,
  reason text not null,
  details text,
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);

create index on public.needs (org_id);
create index on public.need_items (need_id);
create index on public.pledges (need_item_id);
create index on public.pledges (helper_id);

-- ---------- Helper functions used by the policies ----------
-- "security definer" lets these read profiles/organizations even when RLS
-- would hide rows from the caller. They only return true/false.

create function public.is_moderator() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'moderator');
$$;

create function public.is_org_coordinator(p_org_id text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from organizations where id = p_org_id and coordinator_id = auth.uid());
$$;

create function public.need_org(p_need_id text) returns text
language sql stable security definer set search_path = public as $$
  select org_id from needs where id = p_need_id;
$$;

-- New sign-up -> profile row with role 'helper'.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Row Level Security ----------

alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.needs enable row level security;
alter table public.need_items enable row level security;
alter table public.pledges enable row level security;
alter table public.flags enable row level security;

-- profiles: signed-in users can see names/points (coordinators need helper names).
create policy "profiles readable by signed-in users" on public.profiles
  for select to authenticated using (true);
create policy "users update own profile" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- organizations: public read; moderators change them.
create policy "organizations readable by all" on public.organizations
  for select to anon, authenticated using (true);
create policy "moderators update organizations" on public.organizations
  for update to authenticated using (public.is_moderator()) with check (public.is_moderator());

-- needs: everyone reads open/fulfilled; the org's coordinator and moderators see all of them.
create policy "public reads open needs" on public.needs
  for select to anon, authenticated
  using (status in ('open', 'fulfilled') or public.is_org_coordinator(org_id) or public.is_moderator());
create policy "coordinator creates needs for own org" on public.needs
  for insert to authenticated with check (public.is_org_coordinator(org_id));
create policy "coordinator or moderator updates needs" on public.needs
  for update to authenticated
  using (public.is_org_coordinator(org_id) or public.is_moderator())
  with check (public.is_org_coordinator(org_id) or public.is_moderator());

-- need_items: readable when the parent need is readable; coordinator edits own org's items.
create policy "items readable with their need" on public.need_items
  for select to anon, authenticated
  using (exists (select 1 from public.needs n where n.id = need_id));
create policy "coordinator creates items" on public.need_items
  for insert to authenticated with check (public.is_org_coordinator(public.need_org(need_id)));
create policy "coordinator updates items" on public.need_items
  for update to authenticated
  using (public.is_org_coordinator(public.need_org(need_id)))
  with check (public.is_org_coordinator(public.need_org(need_id)));

-- pledges: read-only through RLS. Writes happen only in the functions below.
create policy "helper reads own pledges" on public.pledges
  for select to authenticated using (helper_id = auth.uid());
create policy "coordinator reads own org pledges" on public.pledges
  for select to authenticated
  using (public.is_org_coordinator(public.need_org((select need_id from public.need_items i where i.id = need_item_id))));
create policy "moderator reads all pledges" on public.pledges
  for select to authenticated using (public.is_moderator());

-- flags: moderators only (M5 adds flag creation).
create policy "moderators manage flags" on public.flags
  for all to authenticated using (public.is_moderator()) with check (public.is_moderator());

-- Table privileges. RLS decides WHICH rows; these decide WHICH actions/columns.
-- Supabase grants everything on new tables by default, so start from zero.
revoke all on all tables in schema public from anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select on public.organizations, public.needs, public.need_items to anon, authenticated;
grant select on public.profiles, public.pledges, public.flags to authenticated;
grant insert, update on public.needs to authenticated;
grant insert on public.need_items to authenticated;
-- Coordinators may edit item text/quantities, but NOT qty_confirmed / qty_on_the_way.
grant update (name, unit, qty_required, perishable) on public.need_items to authenticated;
grant update (verification_status) on public.organizations to authenticated;
grant insert, update on public.flags to authenticated;
-- Users may change their name only (not role, not points).
grant update (name) on public.profiles to authenticated;

-- ---------- Business rules as database functions ----------

-- Must match src/lib/points.js.
create function public.points_for_delivery(p_type text, p_qty integer, p_unit text, p_is_sos boolean)
returns integer language plpgsql immutable as $$
declare
  bundle integer := case p_unit when 'kg' then 5 when 'litres' then 5 when 'sheets' then 10 else 1 end;
  pts integer;
begin
  if p_qty is null or p_qty <= 0 then return 0; end if;
  if p_type = 'hours' then
    pts := p_qty * 50;
  else
    pts := ceil(p_qty::numeric / bundle)::integer * 10;
  end if;
  if p_is_sos then pts := pts * 2; end if;
  return pts;
end;
$$;

-- Helper promises some quantity. Blocks over-pledging. Does not change qty_confirmed.
create function public.create_pledge(p_need_item_id text, p_qty integer)
returns public.pledges language plpgsql security definer set search_path = public as $$
declare
  v_item need_items;
  v_need needs;
  v_remaining integer;
  v_pledge pledges;
begin
  if auth.uid() is null then raise exception 'Please sign in to pledge'; end if;
  if p_qty is null or p_qty <= 0 then raise exception 'Enter a whole number above 0'; end if;

  -- "for update" locks the row so two helpers cannot over-pledge at the same moment.
  select * into v_item from need_items where id = p_need_item_id for update;
  if not found then raise exception 'Item not found'; end if;
  select * into v_need from needs where id = v_item.need_id;
  if v_need.status <> 'open' then raise exception 'This need is no longer open'; end if;

  v_remaining := greatest(v_item.qty_required - v_item.qty_confirmed - v_item.qty_on_the_way, 0);
  if v_remaining <= 0 then raise exception 'This item is already fully pledged'; end if;
  if p_qty > v_remaining then raise exception 'Only % % still needed', v_remaining, v_item.unit; end if;

  insert into pledges (need_item_id, helper_id, qty, type)
  values (v_item.id, auth.uid(), p_qty, case when v_item.unit = 'hours' then 'hours' else 'goods' end)
  returning * into v_pledge;

  update need_items set qty_on_the_way = qty_on_the_way + p_qty where id = v_item.id;
  return v_pledge;
end;
$$;

-- Organisation confirms it received the pledge. The ONLY place progress and points go up.
create function public.confirm_pledge(p_pledge_id uuid)
returns public.pledges language plpgsql security definer set search_path = public as $$
declare
  v_pledge pledges;
  v_item need_items;
  v_need needs;
  v_points integer;
begin
  select * into v_pledge from pledges where id = p_pledge_id for update;
  if not found or v_pledge.status <> 'pledged' then
    raise exception 'Pledge is not waiting for confirmation';
  end if;
  select * into v_item from need_items where id = v_pledge.need_item_id for update;
  select * into v_need from needs where id = v_item.need_id;
  if not is_org_coordinator(v_need.org_id) then
    raise exception 'Only this organisation''s coordinator can confirm pledges';
  end if;

  v_points := points_for_delivery(v_pledge.type, v_pledge.qty, v_item.unit, v_need.is_sos);

  update pledges set status = 'confirmed', confirmed_at = now(), points_awarded = v_points
  where id = v_pledge.id returning * into v_pledge;

  update need_items
  set qty_confirmed = qty_confirmed + v_pledge.qty,
      qty_on_the_way = greatest(qty_on_the_way - v_pledge.qty, 0)
  where id = v_item.id;

  update profiles set points = points + v_points where id = v_pledge.helper_id;

  -- Auto-fulfil when every item that needs something is fully confirmed.
  if not exists (
    select 1 from need_items
    where need_id = v_need.id and qty_required > 0 and qty_confirmed < qty_required
  ) then
    update needs set status = 'fulfilled' where id = v_need.id;
  end if;

  return v_pledge;
end;
$$;

-- Organisation says the help never arrived. No progress, no points.
create function public.reject_pledge(p_pledge_id uuid)
returns public.pledges language plpgsql security definer set search_path = public as $$
declare
  v_pledge pledges;
  v_item need_items;
begin
  select * into v_pledge from pledges where id = p_pledge_id for update;
  if not found or v_pledge.status <> 'pledged' then
    raise exception 'Pledge is not waiting for confirmation';
  end if;
  select * into v_item from need_items where id = v_pledge.need_item_id for update;
  if not is_org_coordinator(need_org(v_item.need_id)) then
    raise exception 'Only this organisation''s coordinator can reject pledges';
  end if;

  update pledges set status = 'rejected' where id = v_pledge.id returning * into v_pledge;
  update need_items set qty_on_the_way = greatest(qty_on_the_way - v_pledge.qty, 0) where id = v_item.id;
  return v_pledge;
end;
$$;

revoke execute on function public.create_pledge(text, integer) from public, anon;
revoke execute on function public.confirm_pledge(uuid) from public, anon;
revoke execute on function public.reject_pledge(uuid) from public, anon;
grant execute on function public.create_pledge(text, integer) to authenticated;
grant execute on function public.confirm_pledge(uuid) to authenticated;
grant execute on function public.reject_pledge(uuid) to authenticated;

-- ---------- Realtime ----------
-- Lets the browser hear about changes to items and needs (progress bars, pin colours).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.need_items, public.needs;
  end if;
end;
$$;
