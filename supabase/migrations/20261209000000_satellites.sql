-- Visitor satellites around the footer planet. Each launch is one of 4 fixed
-- craft with one of 6 beacon colours on a random orbit. No free text and no
-- identity: only small, range-checked numbers.
-- Additive only: no drop statements, safe to run more than once.
create table if not exists public.satellites (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  kind smallint not null check (kind between 0 and 3),
  color smallint not null check (color between 0 and 5),
  inc real not null check (inc >= -1 and inc <= 1),
  node real not null check (node >= 0 and node <= 1),
  alt real not null check (alt >= 0 and alt <= 1),
  phase real not null check (phase >= 0 and phase <= 1)
);

create index if not exists satellites_created_at_idx
  on public.satellites (created_at desc);

alter table public.satellites enable row level security;

do $$
begin
  create policy "satellites public read"
    on public.satellites for select
    using (true);
exception when duplicate_object then null;
end $$;

-- Inserts go through /api/satellites (rate-limited per IP) with the anon key.
-- There is deliberately no update or delete policy.
do $$
begin
  create policy "satellites insert valid launch"
    on public.satellites for insert
    with check (
      kind between 0 and 3 and color between 0 and 5
      and inc >= -1 and inc <= 1 and node >= 0 and node <= 1
      and alt >= 0 and alt <= 1 and phase >= 0 and phase <= 1
    );
exception when duplicate_object then null;
end $$;

-- Live "a satellite lifts off" for everyone else (Realtime postgres_changes).
do $$
begin
  alter publication supabase_realtime add table public.satellites;
exception when duplicate_object then null;
end $$;
