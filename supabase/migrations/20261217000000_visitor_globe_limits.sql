-- The visitor globe, hardened (found with the vibe-security checklist).
--
-- record_city_visit() is callable by anyone holding the public anon key, so it
-- skips /api/visitors and its rate limit. Anyone could then put made-up "cities"
-- with any text on the public globe, or spin the visit counter. Now:
--  * a city name must look like one: letters, spaces and . ' ’ ( ) - only,
--    starting with a letter, at most 60 characters (every real row passes);
--  * at most 200 cities and 3,000 visits are counted per day; past that the
--    call quietly counts nothing (real days are around 5–45 cities, 100 visits);
--  * the security-definer functions get an empty search_path (Supabase advice).
-- Safe to run more than once.

create or replace function public.record_city_visit(p_city text, p_country text, p_lat double precision, p_lon double precision)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_city text := btrim(p_city);
  v_country text := upper(btrim(p_country));
  v_day date := (now() at time zone 'utc')::date;
  v_cities int;
  v_visits bigint;
begin
  if v_city is null or v_city !~ '^[[:alpha:]][[:alpha:][:space:].''’()-]{0,59}$' then
    raise exception 'invalid city' using errcode = '22023';
  end if;
  if v_country is null or v_country !~ '^[A-Z]{2}$' then
    raise exception 'invalid country' using errcode = '22023';
  end if;
  if p_lat is null or p_lon is null
     or p_lat not between -90 and 90 or p_lon not between -180 and 180 then
    raise exception 'invalid coordinates' using errcode = '22023';
  end if;

  -- Daily ceilings: one writer at a time, so a burst can't slip past them
  perform pg_advisory_xact_lock(hashtext('visitor-cities'));
  select count(*), coalesce(sum(visits), 0) into v_cities, v_visits
  from public.visitor_cities where day = v_day;
  if v_visits >= 3000 then
    return;
  end if;
  if v_cities >= 200 and not exists (
    select 1 from public.visitor_cities where day = v_day and city = v_city and country = v_country
  ) then
    return;
  end if;

  insert into public.visitor_cities as vc (day, city, country, lat, lon, visits)
  values (v_day, v_city, v_country, round(p_lat::numeric, 1), round(p_lon::numeric, 1), 1)
  on conflict (day, city, country)
  do update set visits = vc.visits + 1;

  if random() < 0.02 then
    delete from public.visitor_cities where day < v_day - 30;
  end if;
end;
$$;

alter function public.bump_visit_total() set search_path = '';
alter function public.is_admin() set search_path = '';
revoke all on function public.bump_visit_total() from public, anon, authenticated;
