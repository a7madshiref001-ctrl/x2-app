-- X2 GYM · cloud sync: one database for the staff system, the gate, the coach app, the member app and the website.
-- Run the whole file once in the SQL editor of X2's own Supabase project (safe to run again). Touches only x2_* tables and functions.
--
-- Model: every record of the app's state is one row (coll, id, data). Staff devices sync all rows; the member app
-- sees the gym's public rows plus its own; a coach signed in to the app sees their own clients and classes;
-- the website can only add a lead. Clients never write tables directly:
-- every write goes through the functions below, which check who is asking.

create extension if not exists pgcrypto with schema extensions;

create sequence if not exists public.x2_rev_seq;

create table if not exists public.x2_rows (
  coll text not null,
  id text not null,
  data jsonb not null default '{}'::jsonb,
  m text,                                   -- the member a row belongs to (what the member app may see)
  rev bigint not null,
  del boolean not null default false,
  dv text,                                  -- device that wrote it
  by uuid,
  at timestamptz not null default now(),
  primary key (coll, id)
);
create index if not exists x2_rows_rev on public.x2_rows (rev);
create index if not exists x2_rows_m on public.x2_rows (m) where m is not null;
create index if not exists x2_rows_ph on public.x2_rows ((data->>'ph')) where coll in ('members', 'leads');
create index if not exists x2_rows_slot on public.x2_rows ((data->>'sl'), (data->>'d')) where coll = 'bks';

create table if not exists public.x2_staff (uid uuid primary key, kind text not null check (kind in ('admin', 'staff')), note text, at timestamptz not null default now());
create table if not exists public.x2_links (uid uuid primary key, mid text not null, at timestamptz not null default now());
create index if not exists x2_links_mid on public.x2_links (mid);
alter table public.x2_links add column if not exists k text not null default 'm';   -- 'm' a member, 'c' a coach (mid is then the coach's user id)
create table if not exists public.x2_pw (mid text primary key, h text not null, at timestamptz not null default now());
create table if not exists public.x2_counters (k text primary key, v bigint not null);
create table if not exists public.x2_hits (k text not null, at timestamptz not null default now());
create index if not exists x2_hits_k on public.x2_hits (k, at);
create table if not exists public.x2_secret (k text primary key, v text not null);
insert into public.x2_secret (k, v) values ('setup', upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))) on conflict (k) do nothing;
-- the server's own watch list: refused writes, failed sign-ins, blocked floods and changes to money, prices and staff.
-- Nobody can write or delete it from outside; only the owner reads it (x2_watch).
create table if not exists public.x2_log (id bigserial primary key, at timestamptz not null default now(), k text not null, uid uuid, who text, info jsonb);
create index if not exists x2_log_at on public.x2_log (at);

alter table public.x2_rows enable row level security;
alter table public.x2_staff enable row level security;
alter table public.x2_links enable row level security;
alter table public.x2_pw enable row level security;
alter table public.x2_counters enable row level security;
alter table public.x2_hits enable row level security;
alter table public.x2_secret enable row level security;
alter table public.x2_log enable row level security;
revoke all on public.x2_rows, public.x2_staff, public.x2_links, public.x2_pw, public.x2_counters, public.x2_hits, public.x2_secret, public.x2_log from anon, authenticated;
revoke all on sequence public.x2_rev_seq, public.x2_log_id_seq from anon, authenticated;

-- ---------- helpers ----------
create or replace function public.x2_is_staff() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from x2_staff where uid = auth.uid())
$$;
-- a coach account counts only while that coach is still on the team
create or replace function public.x2_cid() returns text language sql stable security definer set search_path = public as $$
  select l.mid from x2_links l join x2_rows r on r.coll = 'users' and r.id = l.mid and not r.del
  where l.uid = auth.uid() and l.k = 'c' and r.data->>'role' = 'coach' and coalesce((r.data->>'on')::boolean, true)
$$;
-- reception and managers in the app: their own attendance code and hours, nothing else
create or replace function public.x2_sid() returns text language sql stable security definer set search_path = public as $$
  select l.mid from x2_links l join x2_rows r on r.coll = 'users' and r.id = l.mid and not r.del
  where l.uid = auth.uid() and l.k = 'c' and r.data->>'role' in ('reception', 'manager') and coalesce((r.data->>'on')::boolean, true)
$$;
create or replace function public.x2_kind() returns text language sql stable security definer set search_path = public as $$
  select case
    when auth.uid() is null then 'anon'
    when exists (select 1 from x2_staff where uid = auth.uid()) then (select kind from x2_staff where uid = auth.uid())
    when exists (select 1 from x2_links where uid = auth.uid() and k = 'm') then 'member'
    when x2_cid() is not null then 'coach'
    when x2_sid() is not null then 'crew'
    else 'none' end
$$;
create or replace function public.x2_mid() returns text language sql stable security definer set search_path = public as $$
  select mid from x2_links where uid = auth.uid() and k = 'm'
$$;
create or replace function public.x2_ms() returns bigint language sql stable set search_path = '' as $$ select (extract(epoch from now()) * 1000)::bigint $$;
-- the gym's business day starts at 4 AM Cairo time, like the app
create or replace function public.x2_today() returns text language sql stable set search_path = '' as $$
  select to_char((now() at time zone 'Africa/Cairo') - interval '4 hours', 'YYYY-MM-DD')
$$;
create or replace function public.x2_slot_start(p_d text, p_tm int) returns bigint language sql stable set search_path = '' as $$
  select (extract(epoch from (p_d::date::timestamp at time zone 'Africa/Cairo')) * 1000)::bigint + coalesce(p_tm, 0) * 60000
$$;
create or replace function public.x2_norm_phone(p text) returns text language sql immutable set search_path = '' as $$
  select case when d ~ '^20\d{10}$' then '0' || substr(d, 3) when d ~ '^1\d{9}$' then '0' || d else d end
  from (select regexp_replace(coalesce(p, ''), '\D', '', 'g') as d) z
$$;
create or replace function public.x2_hit(p_k text, p_max int, p_win interval) returns boolean language plpgsql security definer set search_path = public as $$
begin
  delete from x2_hits where at < now() - interval '1 day';
  if (select count(*) from x2_hits where k = p_k and at > now() - p_win) >= p_max then return false; end if;
  insert into x2_hits (k) values (p_k);
  return true;
end $$;
create or replace function public.x2_rules() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select data->'v'->'rules' from x2_rows where coll = '_' and id = 'settings' and not del), '{}'::jsonb)
$$;

-- ---------- security helpers ----------
-- one line in the watch list; lines older than 180 days are cleared now and then
create or replace function public.x2_note(p_k text, p_who text, p_info jsonb) returns void language plpgsql security definer set search_path = public as $$
begin
  insert into x2_log (k, uid, who, info) values (left(p_k, 40), auth.uid(), left(p_who, 80), p_info);
  if random() < 0.01 then delete from x2_log where at < now() - interval '180 days'; end if;
end $$;
-- a password a member or coach chooses: 6 to 72 characters, not one repeated character, not a run like 123456,
-- not a common one, and not their own mobile number
create or replace function public.x2_pass_ok(p text, ph text) returns boolean language sql immutable set search_path = '' as $$
  select length(coalesce(p, '')) between 6 and 72
    and p !~ '^(.)\1+$'
    and lower(p) not in ('123456', '1234567', '12345678', '123456789', '1234567890', '0123456789', '654321', '987654321', '123123', '112233',
                         '121212', '123321', '102030', '111222', '000000', '696969', '159753', 'password', 'password1', 'qwerty', 'qwerty123',
                         'abc123', 'abcdef', 'a123456', 'iloveyou', 'x2gym', 'x2gym123', 'gym123', 'egypt123', 'ahmed123', 'mohamed123')
    and position(p in '01234567890123456789') = 0
    and position(p in '98765432109876543210') = 0
    and (coalesce(length(ph), 0) < 8 or (position(p in ph) = 0 and position(right(ph, 8) in p) = 0))
$$;
-- a picture sent from a phone (profile photo, payment receipt): empty, or a jpeg / png / webp data URL of at most mx characters
create or replace function public.x2_img_ok(v jsonb, mx int) returns boolean language sql immutable set search_path = '' as $$
  select v is null or jsonb_typeof(v) = 'null'
    or (jsonb_typeof(v) = 'string' and length(v #>> '{}') <= mx and (v #>> '{}') ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$')
$$;
-- an order the member app sends with a payment: prices must be today's prices from the server, the total must add up,
-- and it may hold only a plan (plus the sign-up fee) or a balance payment. Reception checks it again before it is confirmed.
-- The app only renews: the member must have had a plan before, and student plans need reception's student mark.
drop function if exists public.x2_order_ok(jsonb);
create or replace function public.x2_order_ok(o jsonb, mm text) returns boolean language plpgsql stable security definer set search_path = public as $$
declare l jsonb; n int; tot numeric := 0; pl jsonb; main int := 0; num text := '^\d{1,7}(\.\d+)?$'; mem jsonb;
begin
  select data into mem from x2_rows where coll = 'members' and id = mm and not del;
  if mem is null then return false; end if;
  if jsonb_typeof(o) is distinct from 'object' or jsonb_typeof(o->'lines') is distinct from 'array' then return false; end if;
  if (o - 'kind' - 'lines' - 'tot' - 'sub' - 'mt' - 'proof') <> '{}'::jsonb then return false; end if;
  if coalesce(o->>'kind', '') not in ('plan', 'due') or coalesce(o->>'mt', '') not in ('insta', 'vf') then return false; end if;
  if o->>'kind' = 'plan' and (jsonb_typeof(coalesce(mem->'ban', 'null'::jsonb)) <> 'null' or not exists (select 1 from x2_rows s where s.coll = 'subs' and s.m = mm and not s.del
      and s.data->>'k' <> 'pass' and not (s.data->>'st' = 'cxl' and coalesce(s.data->'cx'->>'why', '') = 'فاتورة ملغية'))) then return false; end if;
  n := jsonb_array_length(o->'lines');
  if n < 1 or n > 3 then return false; end if;
  for l in select value from jsonb_array_elements(o->'lines') loop
    if jsonb_typeof(l) is distinct from 'object' or coalesce(l->>'t', '') !~ num or length(coalesce(l->>'d', '')) > 120 then return false; end if;
    if l ? 'p' and l->>'p' is distinct from l->>'t' then return false; end if;
    if coalesce(l->>'q', '1') <> '1' then return false; end if;
    if l ? 'start' and coalesce(l->>'start', '') !~ '^\d{4}-\d{2}-\d{2}$' then return false; end if;
    if o->>'kind' = 'due' then
      if l->>'k' is distinct from 'due' or n <> 1 then return false; end if;
    elsif l->>'k' in ('sub', 'cls') then
      main := main + 1;
      select data into pl from x2_rows where coll = 'plans' and id = l->>'ref' and not del;
      if pl is null or coalesce(pl->>'on', 'true') = 'false' or coalesce(pl->>'price', '') !~ num then return false; end if;
      if coalesce(pl->>'k', '') in ('pt', 'pass') then return false; end if;
      if pl->>'tag' = 'student' and not coalesce(mem->'tags' ? 'student', false) then return false; end if;
      -- the price they saw stays good for two days after it changes
      if round((l->>'t')::numeric) <> round((pl->>'price')::numeric) and not exists (
        select 1 from jsonb_array_elements(case when jsonb_typeof(pl->'was') = 'array' then pl->'was' else '[]'::jsonb end) w
        where coalesce(w->>'price', '') ~ num and coalesce(w->>'till', '') ~ '^\d{1,15}$'
          and round((w->>'price')::numeric) = round((l->>'t')::numeric) and x2_ms() - (w->>'till')::bigint < 172800000) then return false; end if;
      if l->>'k' <> (case pl->>'k' when 'cls' then 'cls' else 'sub' end) then return false; end if;
      if l ? 'coach' and not exists (select 1 from x2_rows where coll = 'users' and id = l->>'coach' and not del and data->>'role' = 'coach') then return false; end if;
    else
      return false;
    end if;
    tot := tot + (l->>'t')::numeric;
  end loop;
  if o->>'kind' = 'plan' and main <> 1 then return false; end if;
  if coalesce(o->>'tot', '') !~ num or round((o->>'tot')::numeric) <> round(tot) or tot <= 0 then return false; end if;
  if o ? 'sub' and (coalesce(o->>'sub', '') !~ num or round((o->>'sub')::numeric) <> round(tot)) then return false; end if;
  return x2_img_ok(o->'proof', 900000);
end $$;
-- what a member may send with a request, and how big what they send may be
create or replace function public.x2_member_row_ok(c text, d jsonb) returns boolean language plpgsql stable security definer set search_path = public as $$
begin
  if c = 'reqs' then
    if coalesce(d->>'k', '') not in ('pay', 'pt', 'program', 'issue', 'info') then return false; end if;
    if (d - 'id' - 'm' - 'k' - 'd' - 'at' - 'st' - 'src' - 'o' - 'cat' - 'coach') <> '{}'::jsonb then return false; end if;
    if length(coalesce(d->>'cat', '')) > 20 or length(coalesce(d->>'coach', '')) > 40 then return false; end if;
    if length(coalesce(d->>'d', '')) > 500 or length(coalesce(d->>'why', '')) > 300 then return false; end if;
    if d ? 'o' and d->'o' is not null and jsonb_typeof(d->'o') <> 'null' then
      return d->>'k' = 'pay' and x2_order_ok(d->'o', d->>'m') and octet_length(d::text) <= 1000000;
    end if;
    return d->>'k' <> 'pay' and octet_length(d::text) <= 20000;
  elsif c = 'members' then
    return x2_img_ok(d->'photo', 300000) and length(coalesce(d->>'goal', '')) <= 60 and length(coalesce(d->>'med', '')) <= 600 and length(coalesce(d->>'em', '')) <= 120;
  end if;
  return octet_length(d::text) <= 30000;
end $$;

-- realtime needs select on the table; these policies keep it to staff (everything) and members (their own rows).
-- The checks they use live in a schema the API does not publish, so nobody can call them from outside.
create schema if not exists x2_private;
revoke all on schema x2_private from public;
grant usage on schema x2_private to authenticated;
create or replace function x2_private.is_staff() returns boolean language sql stable security definer set search_path = public as $$ select public.x2_is_staff() $$;
create or replace function x2_private.mid() returns text language sql stable security definer set search_path = public as $$ select public.x2_mid() $$;
create or replace function x2_private.cid() returns text language sql stable security definer set search_path = public as $$ select public.x2_cid() $$;
create or replace function x2_private.tid() returns text language sql stable security definer set search_path = public as $$ select coalesce(public.x2_cid(), public.x2_sid()) $$;
revoke all on function x2_private.is_staff(), x2_private.mid(), x2_private.cid(), x2_private.tid() from public, anon;
grant execute on function x2_private.is_staff(), x2_private.mid(), x2_private.cid(), x2_private.tid() to authenticated;
grant select on public.x2_rows to authenticated;
drop policy if exists x2_rows_staff on public.x2_rows;
create policy x2_rows_staff on public.x2_rows for select to authenticated using ((select x2_private.is_staff()));
drop policy if exists x2_rows_member on public.x2_rows;
create policy x2_rows_member on public.x2_rows for select to authenticated using (m is not null and coll not in ('members', 'pays') and m = (select x2_private.mid()));
drop policy if exists x2_rows_coach on public.x2_rows;
create policy x2_rows_coach on public.x2_rows for select to authenticated using (coll in ('pt', 'subs', 'sched') and data->>'coach' = (select x2_private.cid()));
-- anyone on the team hears at once that the camera signed them in or out
drop policy if exists x2_rows_att on public.x2_rows;
create policy x2_rows_att on public.x2_rows for select to authenticated using (coll = 'att' and data->>'u' = (select x2_private.tid()));

-- the one place rows are written. Writes are taken one at a time, so a reader never skips a change.
create or replace function public.x2_put(c text, i text, d jsonb, x boolean, v text) returns bigint language plpgsql security definer set search_path = public as $$
declare r bigint; mm text; od jsonb; nd jsonb; df jsonb;
begin
  perform pg_advisory_xact_lock(42420);
  -- everyone on the team always has a secret for their attendance QR, and saving their record never loses it
  if c = 'users' and not x and length(coalesce(d->>'qs', '')) < 16 then
    d := d || jsonb_build_object('qs', coalesce((select data->>'qs' from x2_rows where coll = c and id = i and length(coalesce(data->>'qs', '')) >= 16), replace(gen_random_uuid()::text, '-', '')));
  end if;
  -- a staff device changing money, prices, promos, staff or settings, or deleting anything, goes on the watch list
  if v is not null and v not in ('server', 'web') and v not like 'app:%' and v not like 'coach:%'
     and (x or c in ('invs', 'pays', 'plans', 'promos', 'prods', 'users', 'subs', '_')) then
    select data into od from x2_rows where coll = c and id = i and not del;
    if found then
      if c = '_' then od := coalesce(od->'v', '{}'::jsonb); nd := case when x then '{}'::jsonb else coalesce(d->'v', '{}'::jsonb) end;
      else nd := case when x then '{}'::jsonb else d end; end if;
      select jsonb_object_agg(k, case when k in ('pin', 'photo', 'proof', 'sig', 'act', 'gk', 'qs') or length(coalesce(o::text, '') || coalesce(n::text, '')) > 300
          then '"changed"'::jsonb else jsonb_build_array(o, n) end)
        into df
      from (select k, od->k as o, nd->k as n from (select jsonb_object_keys(od) as k union select jsonb_object_keys(nd)) ks) z
      where o is distinct from n and (x or k not in ('u', 'qty', 'seen', 'last', 'at2', 'used'));
      if df is not null then
        perform x2_note(case when x then 'delete' else 'change' end, v, jsonb_build_object('c', c, 'i', i, 'name', coalesce(od->>'name', od->>'ar', od->>'code', od->>'no'), 'diff', df));
      end if;
    end if;
  end if;
  r := nextval('x2_rev_seq');
  mm := case when c = 'members' then i
             when c = 'pays' then (select data->>'m' from x2_rows where coll = 'invs' and id = d->>'inv')
             else d->>'m' end;
  insert into x2_rows (coll, id, data, m, rev, del, dv, by, at)
  values (c, i, case when x then '{}'::jsonb else d end, mm, r, x, v, auth.uid(), now())
  on conflict (coll, id) do update set data = excluded.data, m = case when excluded.del then x2_rows.m else excluded.m end,
    rev = excluded.rev, del = excluded.del, dv = excluded.dv, by = excluded.by, at = excluded.at;
  if c = 'invs' and not x then   -- payments follow their invoice's member
    update x2_rows set m = d->>'m', rev = nextval('x2_rev_seq') where coll = 'pays' and data->>'inv' = i and m is distinct from d->>'m';
  end if;
  return r;
end $$;

-- ---------- who am I ----------
create or replace function public.x2_whoami() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare k text := x2_kind();
begin
  return jsonb_build_object('kind', k, 'mid', x2_mid(), 'cid', coalesce(x2_cid(), x2_sid()), 'hasAdmin', exists (select 1 from x2_staff where kind = 'admin'),
    'rev', case when k in ('admin', 'staff') then (select coalesce(max(rev), 0) from x2_rows) end,
    'rows', case when k in ('admin', 'staff') then (select count(*) from x2_rows where not del) end,
    'now', x2_ms());
end $$;

-- the first device: the owner proves they ran this file by typing the setup code it prints at the end
create or replace function public.x2_bootstrap(p_code text) returns text language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if exists (select 1 from auth.users where id = auth.uid() and is_anonymous) then raise exception 'sign in with the owner email' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(7342);
  if exists (select 1 from x2_staff where uid = auth.uid()) then return (select kind from x2_staff where uid = auth.uid()); end if;
  if exists (select 1 from x2_staff where kind = 'admin') then raise exception 'the gym already has an owner account' using errcode = '42501'; end if;
  if exists (select 1 from x2_links where uid = auth.uid()) then raise exception 'this is a member account' using errcode = '42501'; end if;
  if not x2_hit('boot', 10, interval '1 hour') then raise exception 'too many tries' using errcode = '42501'; end if;
  if upper(btrim(coalesce(p_code, ''))) <> (select v from x2_secret where k = 'setup') then raise exception 'wrong setup code' using errcode = '42501'; end if;
  insert into x2_staff (uid, kind, note) values (auth.uid(), 'admin', 'owner');
  return 'admin';
end $$;

-- the owner adds another login (a reception PC, the manager) by its email; it must exist in Authentication > Users
create or replace function public.x2_staff_add(p_email text, p_kind text default 'staff') returns text language plpgsql security definer set search_path = public, auth as $$
declare u uuid;
begin
  if x2_kind() <> 'admin' then raise exception 'owner only' using errcode = '42501'; end if;
  select id into u from auth.users where lower(email) = lower(btrim(p_email));
  if u is null then raise exception 'no account with this email yet' using errcode = 'P0002'; end if;
  delete from x2_links where uid = u;
  insert into x2_staff (uid, kind, note) values (u, case when p_kind = 'admin' then 'admin' else 'staff' end, lower(btrim(p_email)))
  on conflict (uid) do update set kind = excluded.kind;
  return 'ok';
end $$;

-- the owner sees which accounts open the gym's data, and closes one (a lost tablet, someone who left)
create or replace function public.x2_staff_list() returns jsonb language plpgsql stable security definer set search_path = public, auth as $$
begin
  if x2_kind() <> 'admin' then raise exception 'owner only' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('uid', s.uid, 'kind', s.kind, 'email', u.email, 'at', (extract(epoch from s.at) * 1000)::bigint, 'me', s.uid = auth.uid()) order by s.at)
    from x2_staff s left join auth.users u on u.id = s.uid), '[]'::jsonb);
end $$;
create or replace function public.x2_staff_off(p_uid uuid) returns boolean language plpgsql security definer set search_path = public as $$
begin
  if x2_kind() <> 'admin' then raise exception 'owner only' using errcode = '42501'; end if;
  delete from x2_staff where uid = p_uid and uid <> auth.uid() and kind = 'staff';
  return found;
end $$;

-- ---------- reading ----------
-- staff: every row. a member: the gym's public rows (other people's details removed) + their own rows.
create or replace function public.x2_pull(p_since bigint default 0, p_lim int default 1000, p_keys jsonb default null) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare k text := x2_kind(); mid text := x2_mid(); res jsonb; mx bigint; n int; top bigint;
  pub text[] := array['plans', 'classes', 'sched', 'branches', 'prods', 'eq', 'exlib', 'ptpl', 'users', 'lockers', 'cxl'];
  pre text[] := array['plans', 'classes', 'sched', 'branches', 'cxl'];
  own text[] := array['subs', 'invs', 'pays', 'ins', 'pt', 'meas', 'progs', 'wlogs', 'reqs', 'maint', 'bks', 'lockers'];
  bk_from text := (x2_today()::date - 1)::text; ins_from bigint := x2_ms() - 29 * 86400000::bigint;
begin
  if k = 'anon' then raise exception 'sign in first' using errcode = '42501'; end if;
  if k = 'coach' then return x2_pull_coach(p_since, p_lim, p_keys); end if;
  if k = 'crew' then return x2_pull_crew(p_since, p_lim, p_keys); end if;
  p_lim := least(greatest(coalesce(p_lim, 1000), 1), 2000);
  select coalesce(max(rev), 0) into top from x2_rows;
  with keys as (
    select e->>'c' as c, e->>'i' as i from jsonb_array_elements(coalesce(p_keys, '[]'::jsonb)) e
  ), base as (
    select r.* from x2_rows r
    where (p_keys is null and r.rev > coalesce(p_since, 0)) or (p_keys is not null and (r.coll, r.id) in (select c, i from keys))
  ), vis as (
    select b.coll, b.id, b.rev, b.del, case when k in ('admin', 'staff') then b.dv end as dv,
      case
        when k in ('admin', 'staff') then b.data
        when b.coll = 'members' then (b.data - 'act' - 'nid') || jsonb_build_object('notes', '[]'::jsonb, 'tags', case when coalesce(b.data->'tags' ? 'student', false) then '["student"]'::jsonb else '[]'::jsonb end)
        when b.coll = 'pays' then b.data - 'cs' - 'ca' - 'cu' - 'sp' - 'by' - 'bk'   -- how the gym splits the money is not theirs to see
        when b.coll = 'users' then jsonb_strip_nulls(jsonb_build_object('id', b.data->'id', 'name', b.data->'name', 'role', b.data->'role', 'g', b.data->'g', 'photo', b.data->'photo', 'sp', b.data->'sp', 'fl', b.data->'fl', 'b', b.data->'b', 'on', b.data->'on'))
        when b.coll = 'bks' and b.m is distinct from mid then jsonb_build_object('id', b.id, 'sl', b.data->'sl', 'd', b.data->'d', 'st', b.data->'st', 'at', b.data->'at', 'm', '-')
        when b.coll = 'ins' and b.m is distinct from mid then jsonb_strip_nulls(jsonb_build_object('id', b.id, 't', b.data->'t', 'o', b.data->'o', 'b', b.data->'b', 'fl', b.data->'fl', 'v', b.data->'v', 'm', '-'))
        when b.coll = 'lockers' and b.m is distinct from mid then jsonb_build_object('id', b.id, 'no', b.data->'no', 'z', b.data->'z', 'b', b.data->'b', 'st', case when b.data->>'st' in ('free', 'broken') then b.data->'st' else '"busy"'::jsonb end)
        else b.data end as data
    from base b
    where k in ('admin', 'staff')
       or b.coll = any (case when mid is null then pre else pub end)   -- not signed in yet: only what the join screens show
       or (b.coll = '_' and b.id in ('gym', 'settings', 'v'))
       or (mid is not null and b.coll = 'bks' and (b.data->>'d') >= bk_from)
       or (mid is not null and b.coll = 'ins' and (b.data->>'t') ~ '^\d{1,15}$' and (b.data->>'t')::bigint > ins_from)
       or (mid is not null and b.coll = 'members' and b.id = mid)
       or (mid is not null and b.m = mid and b.coll = any (own))
    order by b.rev
    limit p_lim
  )
  select coalesce(jsonb_agg(jsonb_build_object('c', coll, 'i', id, 'r', rev, 'x', del, 'd', data, 'v', dv) order by rev), '[]'::jsonb), max(rev), count(*)
    into res, mx, n from vis;
  return jsonb_build_object('rows', res, 'rev', case when p_keys is not null then null when n >= p_lim then mx else greatest(top, coalesce(p_since, 0)) end,
    'more', n >= p_lim, 'kind', k, 'mid', mid, 'now', x2_ms());
end $$;


-- a coach in the app: the gym's public rows, their own record, their PT packs and sessions, their clients
-- (profile, programs, weights, workout logs, recent visits, membership status without prices), their classes'
-- bookings this month (others in those classes by name only), and their own clock in / out.
create or replace function public.x2_pull_coach(p_since bigint, p_lim int, p_keys jsonb) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare cid text := x2_cid(); res jsonb; mx bigint; n int; top bigint; cl text[]; sl text[]; ro text[]; priv boolean;
  pub text[] := array['plans', 'classes', 'sched', 'branches', 'prods', 'eq', 'exlib', 'ptpl', 'users', 'lockers', 'cxl'];
  mo text := to_char(date_trunc('month', x2_today()::date), 'YYYY-MM-DD'); ins_from bigint := x2_ms() - 62 * 86400000::bigint;
begin
  if cid is null then raise exception 'not a coach' using errcode = '42501'; end if;
  p_lim := least(greatest(coalesce(p_lim, 1000), 1), 2000);
  select coalesce(max(rev), 0) into top from x2_rows;
  select coalesce(array_agg(distinct m), '{}') into cl from x2_rows where coll = 'subs' and not del and data->>'k' = 'pt' and data->>'coach' = cid and m is not null;
  -- a member whose program request reception gave to this coach is theirs too, for 45 days
  select cl || coalesce(array_agg(distinct m), '{}') into cl from x2_rows where coll = 'reqs' and not del and data->>'k' = 'program' and data->>'to' = cid and m is not null
    and coalesce(data->>'at2', '') ~ '^\d{1,15}$' and (data->>'at2')::bigint > x2_ms() - 45 * 86400000::bigint;
  select coalesce(array_agg(id), '{}') into sl from x2_rows where coll = 'sched' and not del and data->>'coach' = cid;
  select coalesce(array_agg(distinct m), '{}') into ro from x2_rows where coll = 'bks' and not del and data->>'sl' = any (sl) and data->>'d' >= mo and m is not null;
  priv := coalesce((x2_rules()->>'ladiesPrivacy')::boolean, false) and coalesce((select data->>'g' from x2_rows where coll = 'users' and id = cid), 'm') <> 'f';
  with keys as (
    select e->>'c' as c, e->>'i' as i from jsonb_array_elements(coalesce(p_keys, '[]'::jsonb)) e
  ), base as (
    select r.* from x2_rows r
    where (p_keys is null and r.rev > coalesce(p_since, 0)) or (p_keys is not null and (r.coll, r.id) in (select c, i from keys))
  ), vis as (
    select b.coll, b.id, b.rev, b.del,
      case
        when b.del then '{}'::jsonb
        when b.coll = 'users' then jsonb_strip_nulls(jsonb_build_object('id', b.data->'id', 'name', b.data->'name', 'role', b.data->'role', 'g', b.data->'g', 'photo', b.data->'photo', 'sp', b.data->'sp', 'fl', b.data->'fl', 'b', b.data->'b', 'on', b.data->'on')
          || case when b.id = cid then jsonb_strip_nulls(jsonb_build_object('ptPct', b.data->'ptPct', 'ph', b.data->'ph', 'app', b.data->'app', 'qs', b.data->'qs')) else '{}'::jsonb end)
        when b.coll = 'lockers' then jsonb_build_object('id', b.id, 'no', b.data->'no', 'z', b.data->'z', 'b', b.data->'b', 'st', case when b.data->>'st' in ('free', 'broken') then b.data->'st' else '"busy"'::jsonb end)
        when b.coll = 'members' and b.id = any (cl) then
          (b.data - 'act' - 'qs' - 'nid' - 'ban' - case when priv and b.data->>'g' = 'f' then array['photo', 'med'] else array[]::text[] end)
          || jsonb_build_object('notes', coalesce((select jsonb_agg(e) from jsonb_array_elements(case when jsonb_typeof(b.data->'notes') = 'array' then b.data->'notes' else '[]'::jsonb end) e
               where exists (select 1 from x2_rows u where u.coll = 'users' and u.id = e->>'u' and u.data->>'role' = 'coach')), '[]'::jsonb))
        when b.coll = 'members' then jsonb_strip_nulls(jsonb_build_object('id', b.id, 'no', b.data->'no', 'name', b.data->'name', 'g', b.data->'g', 'b', b.data->'b',
          'photo', case when priv and b.data->>'g' = 'f' then null else b.data->'photo' end))
        when b.coll = 'pays' then jsonb_strip_nulls(jsonb_build_object('id', b.id, 'at', b.data->'at', 'mt', b.data->'mt', 'b', b.data->'b', 'cu', b.data->'cu', 'cs', b.data->'cs', 'ca', b.data->'ca', 'a', 0, 'kind', b.data->'kind'))   -- their half only
        when b.coll = 'pts' then jsonb_strip_nulls(jsonb_build_object('id', b.id, 'u', case when b.data->>'u' = cid then b.data->'u' end, 'at', b.data->'at', 'd', b.data->'d', 'q', b.data->'q', 'x', b.data->'x'))   -- a sauna or jacuzzi point: no money, no client
        when b.coll = 'reqs' then jsonb_strip_nulls(jsonb_build_object('id', b.id, 'm', b.data->'m', 'k', b.data->'k', 'd', b.data->'d', 'at', b.data->'at', 'at2', b.data->'at2', 'st', b.data->'st', 'to', b.data->'to'))
        when b.coll = 'subs' and b.data->>'coach' is distinct from cid then b.data - 'price' - 'list' - 'inv' - 'by' - 'credit'
        else b.data end as data
    from base b
    where b.coll = any (pub)
       or (b.coll = '_' and b.id in ('gym', 'settings', 'v'))
       or (b.coll = 'members' and (b.id = any (cl) or b.id = any (ro)))
       or (b.coll = 'subs' and (b.data->>'coach' = cid or b.m = any (cl)))
       or (b.coll = 'pt' and b.data->>'coach' = cid)
       or (b.coll = 'pays' and b.data->>'cu' = cid)
       or (b.coll = 'pts' and (b.data->>'u' = cid or coalesce(b.data->'w' ? cid, false)))
       or (b.coll = 'reqs' and b.data->>'k' = 'program' and b.data->>'to' = cid)
       or (b.coll in ('progs', 'meas', 'wlogs') and b.m = any (cl))
       or (b.coll = 'ins' and b.m = any (cl) and (b.data->>'t') ~ '^\d{1,15}$' and (b.data->>'t')::bigint > ins_from)
       or (b.coll = 'bks' and b.data->>'sl' = any (sl) and b.data->>'d' >= mo)
       or (b.coll = 'att' and b.data->>'u' = cid)
       or (b.del and b.m = any (cl) and b.coll in ('pt', 'progs', 'meas', 'wlogs', 'subs', 'bks'))
    order by b.rev
    limit p_lim
  )
  select coalesce(jsonb_agg(jsonb_build_object('c', coll, 'i', id, 'r', rev, 'x', del, 'd', data) order by rev), '[]'::jsonb), max(rev), count(*)
    into res, mx, n from vis;
  return jsonb_build_object('rows', res, 'rev', case when p_keys is not null then null when n >= p_lim then mx else greatest(top, coalesce(p_since, 0)) end,
    'more', n >= p_lim, 'kind', 'coach', 'cid', cid, 'now', x2_ms());
end $$;

-- reception or a manager in the app: the gym's name and settings, their own record (no PIN, no salary) and their own attendance
create or replace function public.x2_pull_crew(p_since bigint, p_lim int, p_keys jsonb) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me text := x2_sid(); res jsonb; mx bigint; n int; top bigint; att_from bigint := x2_ms() - 62 * 86400000::bigint;
begin
  if me is null then raise exception 'not on the team' using errcode = '42501'; end if;
  p_lim := least(greatest(coalesce(p_lim, 1000), 1), 2000);
  select coalesce(max(rev), 0) into top from x2_rows;
  with keys as (
    select e->>'c' as c, e->>'i' as i from jsonb_array_elements(coalesce(p_keys, '[]'::jsonb)) e
  ), vis as (
    select b.coll, b.id, b.rev, b.del,
      case when b.coll = 'users' then jsonb_strip_nulls(jsonb_build_object('id', b.data->'id', 'name', b.data->'name', 'role', b.data->'role', 'g', b.data->'g', 'photo', b.data->'photo',
        'sp', b.data->'sp', 'fl', b.data->'fl', 'b', b.data->'b', 'on', b.data->'on', 'ph', b.data->'ph', 'app', b.data->'app', 'qs', b.data->'qs')) else b.data end as data
    from x2_rows b
    where ((p_keys is null and b.rev > coalesce(p_since, 0)) or (p_keys is not null and (b.coll, b.id) in (select c, i from keys)))
      and (b.coll = 'branches' or (b.coll = '_' and b.id in ('gym', 'settings', 'v')) or (b.coll = 'users' and b.id = me)
        or (b.coll = 'att' and b.data->>'u' = me and (b.data->>'i') ~ '^\d{1,15}$' and (b.data->>'i')::bigint > att_from))
    order by b.rev
    limit p_lim
  )
  select coalesce(jsonb_agg(jsonb_build_object('c', coll, 'i', id, 'r', rev, 'x', del, 'd', data) order by rev), '[]'::jsonb), max(rev), count(*)
    into res, mx, n from vis;
  return jsonb_build_object('rows', res, 'rev', case when p_keys is not null then null when n >= p_lim then mx else greatest(top, coalesce(p_since, 0)) end,
    'more', n >= p_lim, 'kind', 'crew', 'cid', me, 'now', x2_ms());
end $$;

-- classes are a timetable only: nobody books a seat, so the old booking functions go
drop function if exists public.x2_book_new(text, jsonb);
drop function if exists public.x2_book_cancel(text, text);

-- a strike for a late cancel or a no-show; enough strikes block booking for a while (settings rules)
create or replace function public.x2_strike(mid text) returns void language plpgsql security definer set search_path = public as $$
declare r jsonb := x2_rules(); mem record; s jsonb;
begin
  select * into mem from x2_rows where coll = 'members' and id = mid and not del;
  if not found then return; end if;
  s := coalesce(mem.data->'strikes', '{"n": 0}'::jsonb);
  s := s || jsonb_build_object('n', coalesce((s->>'n')::int, 0) + 1);
  if (s->>'n')::int >= coalesce((r->>'strikes')::int, 3) then
    s := s || jsonb_build_object('until', (x2_today()::date + coalesce((r->>'strikeDays')::int, 7))::text, 'n', 0);
  end if;
  perform x2_put('members', mid, mem.data || jsonb_build_object('strikes', s), false, 'server');
end $$;

-- ---------- writing ----------
-- rows: [{c, i, d, x, s}] (x = deleted, s = the last change this device had seen).
-- a plan, an invoice or a request that another device changed after that is answered as 'stale': the device reads it, merges, and sends again.
-- staff: may write anything, except that audit lines never change and money / check-in / member records are never deleted.
-- a member: may add requests (a renewal payment, private training, a program, a problem), workout logs, weights and audit lines about themself,
-- withdraw an open request, and change their photo, goal and health notes. Plans, sessions and check-ins are written at the gym only.
create or replace function public.x2_push(p_rows jsonb, p_dv text default null) returns jsonb language plpgsql security definer set search_path = public as $$
declare k text := x2_kind(); mid text := x2_mid(); it jsonb; c text; i text; d jsonb; x boolean; cur record; fnd boolean; has boolean; sub record;
  ok int := 0; bad jsonb := '[]'::jsonb; r bigint; mx bigint := 0; w jsonb; dv text := left(coalesce(p_dv, ''), 40);
begin
  if k not in ('admin', 'staff', 'member', 'coach') then raise exception 'not allowed' using errcode = '42501'; end if;
  if k = 'coach' then return x2_push_coach(p_rows); end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 500 then raise exception 'bad batch'; end if;
  if k in ('admin', 'staff') then perform pg_advisory_xact_lock(42420); end if;   -- so nothing changes between looking and writing
  if k = 'member' then
    dv := 'app:' || mid;
    if not x2_hit('push:' || auth.uid(), 300, interval '1 hour') then raise exception 'too many tries' using errcode = '42501'; end if;
  end if;
  for it in select value from jsonb_array_elements(p_rows) loop
    c := it->>'c'; i := it->>'i'; d := coalesce(it->'d', '{}'::jsonb); x := coalesce((it->>'x')::boolean, false); w := null;
    if c is null or i is null or length(c) > 40 or length(i) > 80 or jsonb_typeof(d) <> 'object' then bad := bad || jsonb_build_object('c', c, 'i', i, 'why', 'key'); continue; end if;
    select * into cur from x2_rows where coll = c and id = i; fnd := found; has := fnd and not cur.del;
    if k in ('admin', 'staff') then
      if c = 'audit' and fnd then ok := ok + 1; continue; end if;
      if x and c in ('audit', 'invs', 'pays', 'ins', 'members') then bad := bad || jsonb_build_object('c', c, 'i', i, 'why', 'keep'); continue; end if;
      if not x and c not in ('_', 'audit') and d->>'id' is distinct from i then bad := bad || jsonb_build_object('c', c, 'i', i, 'why', 'id'); continue; end if;
      if has and not x and c in ('subs', 'invs', 'reqs') and coalesce(it->>'s', '') ~ '^\d{1,18}$' and cur.rev > (it->>'s')::bigint and cur.dv is distinct from dv and cur.data is distinct from d then
        bad := bad || jsonb_build_object('c', c, 'i', i, 'why', 'stale'); continue;
      end if;
      r := x2_put(c, i, d, x, dv); mx := greatest(mx, r); ok := ok + 1; continue;
    end if;
    -- member
    if mid is not null and not x then
      if c = 'reqs' then
        if not fnd and d->>'m' = mid and d->>'st' = 'new' and coalesce(d->>'src', 'app') = 'app' and x2_member_row_ok('reqs', d)
          and (select count(*) from x2_rows q where q.coll = 'reqs' and q.m = mid and not q.del and q.data->>'st' = 'new') < 8 then w := d || jsonb_build_object('at', x2_ms());
        elsif has and cur.m = mid and cur.data->>'st' = 'new' and d->>'st' = 'no' then
          w := cur.data || jsonb_build_object('st', 'no', 'why', left(coalesce(d->>'why', ''), 200), 'by', 'app', 'at2', x2_ms());
        elsif has and cur.m = mid then ok := ok + 1; continue;
        end if;
      elsif c in ('wlogs', 'meas') then
        if d->>'m' = mid and (not fnd or (has and cur.m = mid)) and x2_member_row_ok(c, d) then w := d; end if;
      elsif c = 'members' then
        if has and i = mid then   -- only what they changed of photo, goal, health notes and emergency contact
          select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) into w from jsonb_each(d) where key in ('photo', 'goal', 'med', 'em') and value is distinct from cur.data->key;
          if w = '{}'::jsonb then ok := ok + 1; continue; end if;
          w := case when x2_member_row_ok('members', w) then cur.data || w end;
        end if;
      elsif c = 'audit' then
        if fnd then ok := ok + 1; continue; end if;
        if d->>'t' = 'member' and d->>'id' = mid and octet_length(d::text) <= 3000 then w := d || jsonb_build_object('u', 'app'); end if;
      end if;
    end if;
    if w is null or (c not in ('members', 'audit') and w->>'id' is distinct from i) then bad := bad || jsonb_build_object('c', c, 'i', i, 'why', 'member'); continue; end if;
    r := x2_put(c, i, w, false, dv); mx := greatest(mx, r); ok := ok + 1;
  end loop;
  if exists (select 1 from jsonb_array_elements(bad) e where e->>'why' not in ('stale', 'count')) then
    perform x2_note('push.refused', dv, jsonb_build_object('kind', k, 'mid', mid, 'n', jsonb_array_length(bad), 'rows', (select jsonb_agg(e) from (select e from jsonb_array_elements(bad) e limit 5) z)));
  end if;
  return jsonb_build_object('ok', ok, 'bad', bad, 'rev', mx);
end $$;


-- a coach in the app may: book, mark and move their own PT sessions (and count them on the pack), mark attendance
-- in their own classes, add notes, programs and weights for their own clients, keep their own program templates,
-- and clock in / out. Nothing is ever deleted from the app.
create or replace function public.x2_push_coach(p_rows jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare cid text := x2_cid(); it jsonb; c text; i text; d jsonb; x boolean; cur record; fnd boolean; has boolean; sub record;
  ok int := 0; bad jsonb := '[]'::jsonb; r bigint; mx bigint := 0; w jsonb; adds jsonb; cl text[]; sl text[]; dv text; n int;
begin
  if cid is null then raise exception 'not allowed' using errcode = '42501'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 500 then raise exception 'bad batch'; end if;
  dv := 'coach:' || cid;
  if not x2_hit('push:' || auth.uid(), 600, interval '1 hour') then raise exception 'too many tries' using errcode = '42501'; end if;
  select coalesce(array_agg(distinct m), '{}') into cl from x2_rows where coll = 'subs' and not del and data->>'k' = 'pt' and data->>'coach' = cid and m is not null;
  select cl || coalesce(array_agg(distinct m), '{}') into cl from x2_rows where coll = 'reqs' and not del and data->>'k' = 'program' and data->>'to' = cid and m is not null
    and coalesce(data->>'at2', '') ~ '^\d{1,15}$' and (data->>'at2')::bigint > x2_ms() - 45 * 86400000::bigint;
  select coalesce(array_agg(id), '{}') into sl from x2_rows where coll = 'sched' and not del and data->>'coach' = cid;
  for it in select value from jsonb_array_elements(p_rows) loop
    c := it->>'c'; i := it->>'i'; d := coalesce(it->'d', '{}'::jsonb); x := coalesce((it->>'x')::boolean, false); w := null;
    if c is null or i is null or length(c) > 40 or length(i) > 80 or jsonb_typeof(d) <> 'object' then bad := bad || jsonb_build_object('c', c, 'i', i, 'why', 'key'); continue; end if;
    if c in ('audit', 'logins') then ok := ok + 1; continue; end if;   -- the app's own log stays on the phone
    if c <> 'members' and octet_length(d::text) > (case when c in ('progs', 'ptpl') then 100000 else 30000 end) then bad := bad || jsonb_build_object('c', c, 'i', i, 'why', 'size'); continue; end if;
    select * into cur from x2_rows where coll = c and id = i; fnd := found; has := fnd and not cur.del;
    if not x then
      if c = 'pt' then
        if not fnd and d->>'st' in ('plan', 'done', 'no') and coalesce(d->>'at', '') ~ '^\d{1,15}$' then   -- booked ahead, or logged right after
          select * into sub from x2_rows where coll = 'subs' and id = d->>'sub' and not del and data->>'k' = 'pt' and data->>'coach' = cid;
          if found then w := d || jsonb_build_object('m', sub.data->'m', 'coach', cid, 'by', cid); end if;
        elsif has and cur.data->>'coach' = cid and coalesce(d->>'st', cur.data->>'st') in ('plan', 'done', 'no', 'cxl') then
          -- a closed session may be opened again the same day only; after that the manager corrects it
          if cur.data->>'st' in ('done', 'no') and coalesce(d->>'st', '') is distinct from cur.data->>'st'
             and coalesce((cur.data->>'done')::numeric, (cur.data->>'at')::numeric) < x2_slot_start(x2_today(), 0) then w := null;
          else
            select (cur.data - 'done') || coalesce(jsonb_object_agg(key, value), '{}'::jsonb) into w from jsonb_each(d) where key in ('st', 'done', 'at', 'cxAt');
            w := w || jsonb_build_object('by', cid);
          end if;
        end if;
        -- the pack's count follows the session here, so two phones can never count it twice or skip it
        if w is not null then
          n := (case when w->>'st' in ('done', 'no') then 1 else 0 end) - (case when has and cur.data->>'st' in ('done', 'no') then 1 else 0 end);
          if n <> 0 then
            select * into sub from x2_rows where coll = 'subs' and id = w->>'sub' and not del and data->>'coach' = cid for update;
            if not found or (n > 0 and coalesce((sub.data->>'u')::int, 0) >= coalesce((sub.data->>'n')::int, 0)) then w := null;
            else perform x2_put('subs', sub.id, sub.data || jsonb_build_object('u', greatest(0, coalesce((sub.data->>'u')::int, 0) + n)), false, 'server'); end if;
          end if;
        end if;
      elsif c = 'subs' then   -- counted above from the sessions themselves
        if has and cur.data->>'coach' = cid then
          if d->>'u' is distinct from cur.data->>'u' then bad := bad || jsonb_build_object('c', c, 'i', i, 'why', 'count'); else ok := ok + 1; end if;   -- 'count': the phone just reads the real number again
          continue;
        end if;
      elsif c = 'bks' then
        if has and cur.data->>'sl' = any (sl) and d->>'st' in ('came', 'no') and cur.data->>'st' in ('in', 'came', 'no') then
          w := cur.data || jsonb_build_object('st', d->>'st', 'mk', x2_ms());
          if d->>'st' = 'no' and cur.data->>'st' <> 'no' and cur.m is not null then perform x2_strike(cur.m); end if;
        elsif has and cur.data->>'sl' = any (sl) then ok := ok + 1; continue;
        end if;
      elsif c = 'members' then   -- new notes written by this coach, added to the end; nothing else
        if has and (i = any (cl) or exists (select 1 from x2_rows where coll = 'bks' and not del and m = i and data->>'sl' = any (sl))) then
          select coalesce(jsonb_agg(jsonb_build_object('at', e->'at', 'u', cid, 't', left(coalesce(e->>'t', ''), 500))), '[]'::jsonb) into adds
          from jsonb_array_elements(case when jsonb_typeof(d->'notes') = 'array' then d->'notes' else '[]'::jsonb end) e
          where i = any (cl) and e->>'u' = cid and coalesce(e->>'at', '') ~ '^\d{1,15}$'
            and not exists (select 1 from jsonb_array_elements(case when jsonb_typeof(cur.data->'notes') = 'array' then cur.data->'notes' else '[]'::jsonb end) o where o->>'at' = e->>'at' and o->>'u' = cid);
          if jsonb_array_length(adds) = 0 then ok := ok + 1; continue; end if;
          w := cur.data || jsonb_build_object('notes', (case when jsonb_typeof(cur.data->'notes') = 'array' then cur.data->'notes' else '[]'::jsonb end) || adds);
        end if;
      elsif c = 'progs' then
        if d->>'m' = any (cl) and (not fnd or (has and cur.data->>'coach' = cid)) then w := d || jsonb_build_object('coach', cid); end if;
      elsif c = 'meas' then
        if d->>'m' = any (cl) and not fnd then w := d || jsonb_build_object('by', cid); end if;
      elsif c = 'ptpl' then
        if not fnd or (has and cur.data->>'by' = cid) then w := d || jsonb_build_object('by', cid); end if;
      elsif c = 'att' then
        if d->>'u' = cid and (not fnd or (has and cur.data->>'u' = cid)) then w := d; end if;
      end if;
    end if;
    if w is null or (c <> 'members' and w->>'id' is distinct from i) then bad := bad || jsonb_build_object('c', c, 'i', i, 'why', 'coach'); continue; end if;
    r := x2_put(c, i, w, false, dv); mx := greatest(mx, r); ok := ok + 1;
  end loop;
  if jsonb_array_length(bad) > 0 then
    perform x2_note('push.refused', dv, jsonb_build_object('kind', 'coach', 'cid', cid, 'n', jsonb_array_length(bad), 'rows', (select jsonb_agg(e) from (select e from jsonb_array_elements(bad) e limit 5) z)));
  end if;
  return jsonb_build_object('ok', ok, 'bad', bad, 'rev', mx);
end $$;

-- member numbers and invoice numbers come from here, so two desks never hand out the same one.
-- the counter never goes below the highest number already used, however that number got there.
create or replace function public.x2_next(p_k text, p_n int) returns bigint language plpgsql security definer set search_path = public as $$
declare first bigint; top bigint; src text := case p_k when 'mem' then 'members' when 'inv' then 'invs' end;
begin
  if src is null then raise exception 'unknown counter'; end if;
  insert into x2_counters (k, v) values (p_k, case when p_k = 'mem' then 1000 else 0 end) on conflict (k) do nothing;
  perform 1 from x2_counters where k = p_k for update;
  select coalesce(max((data->>'no')::bigint), 0) into top from x2_rows where coll = src and not del and data->>'no' ~ '^\d{1,12}$';
  update x2_counters set v = greatest(v, top) + p_n where k = p_k returning v - p_n + 1 into first;
  return first;
end $$;
create or replace function public.x2_take(p_k text, p_n int default 1) returns bigint language plpgsql security definer set search_path = public as $$
begin
  if x2_kind() not in ('admin', 'staff') then raise exception 'not allowed' using errcode = '42501'; end if;
  return x2_next(p_k, least(greatest(coalesce(p_n, 1), 1), 50));
end $$;

-- ---------- member accounts: the app signs in anonymously, then links itself to one member ----------
-- reception gives the member a one-time 6-digit code; the staff app stores its hash on the member as act.h.
-- A wrong code or password must count against the limits, so those answers come back as a normal result
-- (null, or {err}) instead of an error: an error would undo the count along with everything else.
drop function if exists public.x2_member_claim(text, text, text);
drop function if exists public.x2_member_login(text, text);
create or replace function public.x2_member_logout() returns void language sql security definer set search_path = public as $$
  delete from x2_links where uid = auth.uid()
$$;

-- nobody makes a new membership from the app: the first plan is always sold at reception, and reception gives the app code
drop function if exists public.x2_member_join(jsonb, text);

-- ---------- one app for members and the team: sign in with mobile + password, or activate with reception's code ----------
-- a coach, a receptionist or a manager gets a one-time code from the Team page; the staff app stores its hash on them as act.h (the owner has none).
-- A team password is kept under 'c:' + their user id, so it never mixes with a member's.
-- Wrong answers and the limits come back as {err}, so every try is counted and noted (an error would undo the count).
create or replace function public.x2_app_claim(p_phone text, p_code text, p_pass text) returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare ph text := x2_norm_phone(p_phone); cd text := regexp_replace(coalesce(p_code, ''), '\D', '', 'g'); rw record;
begin
  if auth.uid() is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if x2_kind() in ('admin', 'staff') then raise exception 'staff account' using errcode = '42501'; end if;
  if length(coalesce(p_pass, '')) < 6 then raise exception 'password too short'; end if;
  if not x2_pass_ok(p_pass, ph) then raise exception 'weak password'; end if;
  if not x2_hit('claim:' || auth.uid(), 8, interval '1 hour') or not x2_hit('claimph:' || ph, 8, interval '1 hour') then
    perform x2_note('limit', ph, jsonb_build_object('what', 'code'));
    return jsonb_build_object('err', 'too many tries');
  end if;
  select * into rw from x2_rows where coll = 'members' and not del and data->>'ph' = ph
    and data->'act'->>'h' = encode(sha256(convert_to(id || '|' || cd, 'UTF8')), 'hex')
    and (data->'act'->>'exp') ~ '^\d{1,15}$' and (data->'act'->>'exp')::bigint > x2_ms()
  limit 1;
  if found then
    -- a family may share one mobile number: the password is what tells them apart
    if exists (select 1 from x2_rows o join x2_pw w on w.mid = o.id where o.coll = 'members' and not o.del and o.id <> rw.id and o.data->>'ph' = ph and w.h = crypt(p_pass, w.h)) then
      return jsonb_build_object('err', 'password used by family');
    end if;
    if exists (select 1 from x2_rows o join x2_pw w on w.mid = 'c:' || o.id where o.coll = 'users' and not o.del and x2_norm_phone(o.data->>'ph') = ph and w.h = crypt(p_pass, w.h)) then
      return jsonb_build_object('err', 'password used by family');
    end if;
    insert into x2_pw (mid, h, at) values (rw.id, crypt(p_pass, gen_salt('bf', 10)), now()) on conflict (mid) do update set h = excluded.h, at = now();
    delete from x2_links where uid = auth.uid() or (mid = rw.id and k = 'm');   -- a new code signs every other phone out
    insert into x2_links (uid, mid, k) values (auth.uid(), rw.id, 'm');
    perform x2_put('members', rw.id, (rw.data - 'act') || jsonb_build_object('app', x2_ms()), false, 'server');
    return jsonb_build_object('kind', 'member', 'id', rw.id);
  end if;
  select * into rw from x2_rows where coll = 'users' and not del and data->>'role' in ('coach', 'reception', 'manager') and coalesce((data->>'on')::boolean, true)
    and x2_norm_phone(data->>'ph') = ph
    and data->'act'->>'h' = encode(sha256(convert_to(id || '|' || cd, 'UTF8')), 'hex')
    and (data->'act'->>'exp') ~ '^\d{1,15}$' and (data->'act'->>'exp')::bigint > x2_ms()
  limit 1;
  if found then
    -- someone on the team may be a member too, on the same mobile: here too the password tells the two apart
    if exists (select 1 from x2_rows o join x2_pw w on w.mid = o.id where o.coll = 'members' and not o.del and o.data->>'ph' = ph and w.h = crypt(p_pass, w.h)) then
      return jsonb_build_object('err', 'password used by family');
    end if;
    insert into x2_pw (mid, h, at) values ('c:' || rw.id, crypt(p_pass, gen_salt('bf', 10)), now()) on conflict (mid) do update set h = excluded.h, at = now();
    delete from x2_links where uid = auth.uid() or (mid = rw.id and k = 'c');
    insert into x2_links (uid, mid, k) values (auth.uid(), rw.id, 'c');
    perform x2_put('users', rw.id, (rw.data - 'act') || jsonb_build_object('app', x2_ms()), false, 'server');
    return jsonb_build_object('kind', case when rw.data->>'role' = 'coach' then 'coach' else 'crew' end, 'id', rw.id);
  end if;
  perform x2_note('code.fail', ph, '{}'::jsonb);
  return jsonb_build_object('err', 'wrong code');
end $$;

create or replace function public.x2_app_login(p_phone text, p_pass text) returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare ph text := x2_norm_phone(p_phone); rw record; pw text;
begin
  if auth.uid() is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if x2_kind() in ('admin', 'staff') then raise exception 'staff account' using errcode = '42501'; end if;
  if not x2_hit('login:' || ph, 6, interval '15 minutes') or not x2_hit('loginday:' || ph, 30, interval '1 day') or not x2_hit('loginu:' || auth.uid(), 30, interval '1 hour') then
    perform x2_note('limit', ph, jsonb_build_object('what', 'login'));
    return jsonb_build_object('err', 'too many tries');
  end if;
  for rw in select id from x2_rows where coll = 'members' and not del and data->>'ph' = ph and coalesce((data->>'arch')::boolean, false) = false loop
    select h into pw from x2_pw where mid = rw.id;
    if pw is not null and pw = crypt(coalesce(p_pass, ''), pw) then
      if split_part(pw, '$', 3) <> '10' then update x2_pw set h = crypt(p_pass, gen_salt('bf', 10)), at = now() where mid = rw.id; end if;
      delete from x2_links where uid = auth.uid();
      insert into x2_links (uid, mid, k) values (auth.uid(), rw.id, 'm');
      return jsonb_build_object('kind', 'member', 'id', rw.id);
    end if;
  end loop;
  for rw in select id, data from x2_rows where coll = 'users' and not del and data->>'role' in ('coach', 'reception', 'manager') and coalesce((data->>'on')::boolean, true) and x2_norm_phone(data->>'ph') = ph loop
    select h into pw from x2_pw where mid = 'c:' || rw.id;
    if pw is not null and pw = crypt(coalesce(p_pass, ''), pw) then
      if split_part(pw, '$', 3) <> '10' then update x2_pw set h = crypt(p_pass, gen_salt('bf', 10)), at = now() where mid = 'c:' || rw.id; end if;
      delete from x2_links where uid = auth.uid();
      insert into x2_links (uid, mid, k) values (auth.uid(), rw.id, 'c');
      return jsonb_build_object('kind', case when rw.data->>'role' = 'coach' then 'coach' else 'crew' end, 'id', rw.id);
    end if;
  end loop;
  perform x2_note('login.fail', ph, '{}'::jsonb);
  return jsonb_build_object('err', 'wrong phone or password');
end $$;

-- ---------- website ----------
-- the join form on the public site: anyone may call it, and it can only add a lead or a note on an open one
create or replace function public.x2_web_lead(p jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare ph text := x2_norm_phone(p->>'ph'); nm text := btrim(regexp_replace(regexp_replace(coalesce(p->>'n', ''), '[<>"`\x01-\x1f]', '', 'g'), '\s+', ' ', 'g'));
  fl text := case when p->>'fl' = 'f' then 'f' else 'm' end; pl text := left(coalesce(p->>'plan', ''), 12);
  note text := left(btrim(regexp_replace(coalesce(p->>'note', ''), '[<>`\x01-\x09\x0b-\x1f]', '', 'g')), 300);
  t bigint := x2_ms(); old record; v_id text; d jsonb; txt text;
begin
  if jsonb_typeof(p) is distinct from 'object' or octet_length(p::text) > 4000 then raise exception 'bad form'; end if;
  if ph !~ '^01[0125]\d{8}$' then raise exception 'bad phone'; end if;
  if length(nm) < 2 or length(nm) > 60 then raise exception 'bad name'; end if;
  if not x2_hit('lead', 40, interval '10 minutes') then
    if random() < 0.05 then perform x2_note('limit', 'web', jsonb_build_object('what', 'lead')); end if;
    return jsonb_build_object('ok', false, 'err', 'busy, try again soon');
  end if;
  if not x2_hit('lead:' || ph, 3, interval '1 hour') then return jsonb_build_object('ok', true); end if;
  txt := 'سجّل من الموقع' || case when pl <> '' then ' · مهتم بـ ' || pl else '' end || case when note <> '' then ' · ' || note else '' end;
  select * into old from x2_rows where coll = 'leads' and not del and data->>'ph' = ph and coalesce(data->>'st', '') not in ('won', 'lost') order by rev desc limit 1;
  if found then
    d := old.data || jsonb_build_object('nx', x2_today(), 'notes', coalesce(old.data->'notes', '[]'::jsonb) || jsonb_build_array(jsonb_build_object('at', t, 'u', 'web', 't', 'رجع سجّل تاني · ' || txt)));
    perform x2_put('leads', old.id, d, false, 'web');
    return jsonb_build_object('ok', true);
  end if;
  v_id := 'lw' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10);
  d := jsonb_build_object('id', v_id, 'n', nm, 'ph', ph, 'g', fl, 'src', 'website', 'int', case when pl ~ '^[a-z0-9]{1,8}$' then pl else 'm1' end, 'st', 'new',
    'at', t, 'nx', x2_today(), 'by', 'web', 'b', 'b1', 'notes', jsonb_build_array(jsonb_build_object('at', t, 'u', 'web', 't', txt)));
  perform x2_put('leads', v_id, d, false, 'web');
  return jsonb_build_object('ok', true);
end $$;

-- ---------- the owner's watch list ----------
-- refused writes, failed sign-ins, blocked floods, and staff changes to money, prices, promos, staff and settings
create or replace function public.x2_watch(p_days int default 7, p_lim int default 300) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if x2_kind() <> 'admin' then raise exception 'owner only' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('at', (extract(epoch from z.at) * 1000)::bigint, 'k', z.k, 'who', z.who, 'info', z.info) order by z.id desc)
    from (select * from x2_log where at > now() - make_interval(days => least(greatest(coalesce(p_days, 7), 1), 180))
          order by id desc limit least(greatest(coalesce(p_lim, 300), 1), 1000)) z), '[]'::jsonb);
end $$;

-- ---------- who may call what (only the x2_ functions are touched) ----------
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'x2\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
  end loop;
end $$;
grant execute on function public.x2_whoami(), public.x2_bootstrap(text), public.x2_staff_add(text, text), public.x2_staff_list(), public.x2_staff_off(uuid), public.x2_pull(bigint, int, jsonb),
  public.x2_push(jsonb, text), public.x2_take(text, int),
  public.x2_member_logout(), public.x2_app_claim(text, text, text), public.x2_app_login(text, text),
  public.x2_watch(int, int) to authenticated;
grant execute on function public.x2_web_lead(jsonb) to anon, authenticated;
-- (the select policies use the x2_private copies of x2_is_staff / x2_mid / x2_cid, so those stay closed here)

-- realtime: screens wake up the moment anything changes
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin alter publication supabase_realtime add table public.x2_rows; exception when duplicate_object then null; end;
  end if;
end $$;

-- staff saved before attendance codes existed get their secret now (x2_put adds it)
do $$ declare u record; begin
  for u in select id, data from x2_rows where coll = 'users' and not del and length(coalesce(data->>'qs', '')) < 16 loop
    perform x2_put('users', u.id, u.data, false, 'server');
  end loop;
end $$;

-- the setup code the first device asks for:
select v as setup_code from public.x2_secret where k = 'setup';
