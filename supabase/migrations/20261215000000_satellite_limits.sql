-- Satellites: at most 4 launches per visitor, and a ceiling for everyone together.
--
-- Until now the anon key could insert into satellites directly (the API's rate
-- limit only applied to calls that went through the site). Now:
--  * direct inserts are closed: the insert policy is dropped;
--  * launches go through launch_satellite(), which /api/satellites calls with a
--    hash of the visitor's IP (never the IP itself);
--  * each hash can launch 4 satellites, ever;
--  * whoever calls it, at most 60 satellites go up in any hour, so nobody can
--    flood the planet by making up hashes.
-- Safe to run more than once.

drop policy if exists "satellites insert valid launch" on public.satellites;

-- Who launched, by hash only. RLS on and no policies: only the database itself reads it.
create table if not exists public.satellite_launchers (
  client text not null check (client ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now()
);
create index if not exists satellite_launchers_client_idx on public.satellite_launchers (client);
alter table public.satellite_launchers enable row level security;
revoke all on public.satellite_launchers from anon, authenticated;

create or replace function public.launch_satellite(
  p_client text,
  p_kind smallint,
  p_color smallint,
  p_inc real,
  p_node real,
  p_alt real,
  p_phase real
)
returns setof public.satellites
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  per_visitor constant int := 4;
  per_hour constant int := 60;
begin
  if p_client is null or p_client !~ '^[0-9a-f]{64}$' then
    raise exception 'satellite_invalid' using errcode = '22023';
  end if;
  -- One launch at a time per visitor, so two quick clicks can't both slip under the limit
  perform pg_advisory_xact_lock(hashtext('satellite:' || p_client));
  if (select count(*) from public.satellite_launchers where client = p_client) >= per_visitor then
    raise exception 'satellite_limit' using errcode = 'P0001';
  end if;
  if (select count(*) from public.satellites where created_at > now() - interval '1 hour') >= per_hour then
    raise exception 'satellite_busy' using errcode = 'P0001';
  end if;
  insert into public.satellite_launchers (client) values (p_client);
  return query
    insert into public.satellites (kind, color, inc, node, alt, phase)
    values (p_kind, p_color, p_inc, p_node, p_alt, p_phase)
    returning *;
end;
$$;

-- How many launches a visitor has left (for the launch pad's label)
create or replace function public.satellites_left(p_client text)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select greatest(0, 4 - (select count(*)::int from public.satellite_launchers where client = p_client));
$$;

revoke all on function public.launch_satellite(text, smallint, smallint, real, real, real, real) from public;
revoke all on function public.satellites_left(text) from public;
grant execute on function public.launch_satellite(text, smallint, smallint, real, real, real, real) to anon, authenticated;
grant execute on function public.satellites_left(text) to anon, authenticated;
