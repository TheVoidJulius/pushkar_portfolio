-- First-party analytics for the admin dashboard. Free (it lives in this
-- Supabase project), no cookies, nothing sent to a third party.
--
-- What is stored per event: when, which page, what happened (a page view, a
-- section scrolled into view, a tracked click, or time on page when leaving),
-- the referring site's host, the country (from Vercel's header), and a coarse
-- device / browser / OS. Never an IP address or a full user agent.
--
-- "visitor" is a hash of (day, IP, user agent) made on the server, so the same
-- person counts once a day and cannot be followed from one day to the next.
-- "session" is a random id the browser keeps for one tab.
--
-- Writes go only through record_events() (callable with the public anon key,
-- like record_city_visit): it validates every field and stops counting past
-- 50,000 events a day. Rows older than 400 days are pruned. Only the admin can
-- read, through analytics_summary(). Safe to run more than once.

create table if not exists public.analytics_events (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  day date not null default (now() at time zone 'utc')::date,
  visitor text not null check (visitor ~ '^[0-9a-f]{16}$'),
  session text not null check (session ~ '^[A-Za-z0-9]{8,24}$'),
  kind text not null check (kind in ('pageview', 'section', 'click', 'leave')),
  path text not null check (char_length(path) between 1 and 120),
  name text check (char_length(name) <= 60),
  value int check (value between 0 and 86400),
  referrer text check (char_length(referrer) <= 80),
  country text check (country ~ '^[A-Z]{2}$'),
  device text check (device in ('phone', 'tablet', 'desktop')),
  browser text check (char_length(browser) <= 20),
  os text check (char_length(os) <= 20)
);

create index if not exists analytics_events_day_idx on public.analytics_events (day);
create index if not exists analytics_events_at_idx on public.analytics_events (at);

alter table public.analytics_events enable row level security;
drop policy if exists "analytics: admin read" on public.analytics_events;
create policy "analytics: admin read" on public.analytics_events
  for select to authenticated using (public.is_admin());
revoke all on public.analytics_events from anon;

-- One beacon: up to 25 events that share a visitor, session and device.
create or replace function public.record_events(
  p_visitor text,
  p_session text,
  p_country text,
  p_device text,
  p_browser text,
  p_os text,
  p_referrer text,
  p_events jsonb
)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_day date := (now() at time zone 'utc')::date;
  v_today bigint;
  v_n int := 0;
  e jsonb;
  v_kind text;
  v_path text;
  v_name text;
  v_value int;
  v_country text := nullif(upper(btrim(coalesce(p_country, ''))), '');
  v_ref text := nullif(lower(btrim(coalesce(p_referrer, ''))), '');
begin
  if p_visitor is null or p_visitor !~ '^[0-9a-f]{16}$' then
    raise exception 'invalid visitor' using errcode = '22023';
  end if;
  if p_session is null or p_session !~ '^[A-Za-z0-9]{8,24}$' then
    raise exception 'invalid session' using errcode = '22023';
  end if;
  if p_device is not null and p_device not in ('phone', 'tablet', 'desktop') then
    raise exception 'invalid device' using errcode = '22023';
  end if;
  if v_country is not null and v_country !~ '^[A-Z]{2}$' then
    v_country := null;
  end if;
  -- A referrer is a bare host name, nothing else
  if v_ref is not null and v_ref !~ '^[a-z0-9.-]{1,80}$' then
    v_ref := null;
  end if;
  if jsonb_typeof(p_events) <> 'array' or jsonb_array_length(p_events) = 0 then
    return 0;
  end if;

  -- Daily ceiling, so a script holding the anon key can't fill the table
  select count(*) into v_today from public.analytics_events where day = v_day;
  if v_today >= 50000 then
    return 0;
  end if;

  for e in select value from jsonb_array_elements(p_events) limit 25 loop
    v_kind := e ->> 'k';
    v_path := left(coalesce(e ->> 'p', ''), 120);
    v_name := nullif(left(regexp_replace(coalesce(e ->> 'n', ''), '[^[:alnum:][:space:]:./_@#&''’()-]', '', 'g'), 60), '');
    v_value := case when (e ->> 'v') ~ '^[0-9]{1,5}$' then least((e ->> 'v')::int, 86400) else null end;
    continue when v_kind is null or v_kind not in ('pageview', 'section', 'click', 'leave');
    continue when v_path !~ '^/[A-Za-z0-9/_.-]{0,119}$';
    insert into public.analytics_events (day, visitor, session, kind, path, name, value, referrer, country, device, browser, os)
    values (
      v_day, p_visitor, p_session, v_kind, v_path, v_name, v_value,
      case when v_kind = 'pageview' then v_ref end,
      v_country, p_device,
      nullif(left(regexp_replace(coalesce(p_browser, ''), '[^[:alnum:] .]', '', 'g'), 20), ''),
      nullif(left(regexp_replace(coalesce(p_os, ''), '[^[:alnum:] .]', '', 'g'), 20), '')
    );
    v_n := v_n + 1;
  end loop;

  if random() < 0.01 then
    delete from public.analytics_events where day < v_day - 400;
  end if;
  return v_n;
end;
$$;

revoke all on function public.record_events(text, text, text, text, text, text, text, jsonb) from public;
grant execute on function public.record_events(text, text, text, text, text, text, text, jsonb) to anon, authenticated;

-- Everything the dashboard shows, for the last p_days days (UTC), in one call.
create or replace function public.analytics_summary(p_days int default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_days int := greatest(1, least(coalesce(p_days, 30), 400));
  v_from date := (now() at time zone 'utc')::date - (v_days - 1);
  v_prev date := v_from - v_days;
  r jsonb;
begin
  if not public.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  with ev as (
    select * from public.analytics_events where day >= v_from
  ),
  prev as (
    select * from public.analytics_events where day >= v_prev and day < v_from
  ),
  -- Per session: how long (the longest "leave" value) and how deep it went
  sess as (
    select session,
           max(value) filter (where kind = 'leave') as secs,
           count(*) filter (where kind = 'pageview') as views,
           count(distinct name) filter (where kind = 'section') as sections,
           count(*) filter (where kind = 'click') as clicks
    from ev group by session
  ),
  home_sessions as (
    select count(distinct session) as n from ev where kind = 'pageview' and path = '/'
  )
  select jsonb_build_object(
    'days', v_days,
    'from', v_from,
    'totals', jsonb_build_object(
      'visitors', (select count(distinct (visitor, day)) from ev),
      'sessions', (select count(*) from sess),
      'pageviews', (select count(*) from ev where kind = 'pageview'),
      'clicks', (select count(*) from ev where kind = 'click'),
      'avg_seconds', (select coalesce(round(avg(secs)), 0) from sess where secs is not null),
      -- a bounce: one page, no tracked click, under 15 seconds or no section past the first
      'bounce_rate', (select case when count(*) = 0 then 0 else round(100.0 * count(*) filter (
                        where views <= 1 and clicks = 0 and (coalesce(secs, 0) < 15 or sections <= 1)) / count(*)) end from sess)
    ),
    'previous', jsonb_build_object(
      'visitors', (select count(distinct (visitor, day)) from prev),
      'pageviews', (select count(*) from prev where kind = 'pageview')
    ),
    'live', (select count(distinct session) from public.analytics_events where at > now() - interval '5 minutes'),
    'daily', coalesce((
      select jsonb_agg(jsonb_build_object('day', d.day::date, 'visitors', coalesce(x.visitors, 0), 'pageviews', coalesce(x.pageviews, 0)) order by d.day)
      from generate_series(v_from, (now() at time zone 'utc')::date, interval '1 day') as d(day)
      left join (
        select day, count(distinct visitor) as visitors, count(*) filter (where kind = 'pageview') as pageviews
        from ev group by day
      ) x on x.day = d.day::date
    ), '[]'::jsonb),
    -- How far down the home page people get: share of home-page sessions that saw each section
    'sections', coalesce((
      select jsonb_agg(jsonb_build_object('name', name, 'sessions', n,
               'share', case when (select n from home_sessions) = 0 then 0 else round(100.0 * n / (select n from home_sessions)) end)
             order by n desc)
      from (select name, count(distinct session) as n from ev where kind = 'section' and path = '/' and name is not null group by name) s
    ), '[]'::jsonb),
    'pages', coalesce((select jsonb_agg(jsonb_build_object('name', path, 'count', n) order by n desc)
      from (select path, count(*) as n from ev where kind = 'pageview' group by path order by n desc limit 12) t), '[]'::jsonb),
    'referrers', coalesce((select jsonb_agg(jsonb_build_object('name', referrer, 'count', n) order by n desc)
      from (select referrer, count(*) as n from ev where kind = 'pageview' and referrer is not null group by referrer order by n desc limit 12) t), '[]'::jsonb),
    'direct', (select count(*) from ev where kind = 'pageview' and referrer is null),
    'countries', coalesce((select jsonb_agg(jsonb_build_object('name', country, 'count', n) order by n desc)
      from (select country, count(distinct (visitor, day)) as n from ev where country is not null group by country order by n desc limit 15) t), '[]'::jsonb),
    'devices', coalesce((select jsonb_agg(jsonb_build_object('name', device, 'count', n) order by n desc)
      from (select device, count(distinct (visitor, day)) as n from ev where device is not null group by device) t), '[]'::jsonb),
    'browsers', coalesce((select jsonb_agg(jsonb_build_object('name', browser, 'count', n) order by n desc)
      from (select browser, count(distinct (visitor, day)) as n from ev where browser is not null group by browser order by n desc limit 8) t), '[]'::jsonb),
    'os', coalesce((select jsonb_agg(jsonb_build_object('name', os, 'count', n) order by n desc)
      from (select os, count(distinct (visitor, day)) as n from ev where os is not null group by os order by n desc limit 8) t), '[]'::jsonb),
    'clicks', coalesce((select jsonb_agg(jsonb_build_object('name', name, 'count', n) order by n desc)
      from (select name, count(*) as n from ev where kind = 'click' and name is not null group by name order by n desc limit 20) t), '[]'::jsonb),
    'hours', coalesce((select jsonb_agg(jsonb_build_object('hour', h, 'count', n) order by h)
      from (select extract(hour from at at time zone 'Asia/Kolkata')::int as h, count(*) as n
            from ev where kind = 'pageview' group by 1) t), '[]'::jsonb)
  ) into r;
  return r;
end;
$$;

revoke all on function public.analytics_summary(int) from public, anon;
grant execute on function public.analytics_summary(int) to authenticated;
