-- All-time visit count for the footer's odometer ("+N visits and counting").
-- visitor_cities only keeps ~30 days, so the running total lives in its own
-- one-row table, kept up to date by a trigger on visitor_cities. Nothing new
-- is collected: it counts the same once-per-device-per-day visits.
create table if not exists public.visit_total (
  id smallint primary key default 1 check (id = 1),
  total bigint not null default 0 check (total >= 0)
);

alter table public.visit_total enable row level security;

do $$
begin
  create policy "visit_total public read"
    on public.visit_total for select
    using (true);
exception when duplicate_object then null;
end $$;

revoke insert, update, delete, truncate on public.visit_total from anon, authenticated;
grant select on public.visit_total to anon, authenticated;

-- Start from what is already recorded
insert into public.visit_total (id, total)
select 1, coalesce(sum(visits), 0) from public.visitor_cities
on conflict (id) do nothing;

-- +1 for a new city row, +difference when a city's count goes up.
-- Retention deletes in record_city_visit() never lower the total.
create or replace function public.bump_visit_total()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    update public.visit_total set total = total + new.visits where id = 1;
  elsif new.visits > old.visits then
    update public.visit_total set total = total + (new.visits - old.visits) where id = 1;
  end if;
  return null;
end;
$$;

revoke all on function public.bump_visit_total() from public, anon, authenticated;

drop trigger if exists visitor_cities_total on public.visitor_cities;
create trigger visitor_cities_total
  after insert or update of visits on public.visitor_cities
  for each row execute function public.bump_visit_total();
