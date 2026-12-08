-- Sponsors in India pay by UPI straight to the owner's UPI ID; sponsors elsewhere
-- use Buy Me a Coffee (or a payment link). price_label stays the international
-- price ("$5 · one time").
--
-- The UPI ID is kept out of every page: visitors can't read the column. They only
-- learn whether UPI is set up (upi_enabled). The ID itself comes from
-- sponsor_upi(), which the site calls when someone presses "Pay with UPI".
-- (Anyone who pays sees it in their UPI app; that's how UPI works.)
-- Additive and safe to run more than once.

alter table public.support_settings
  add column if not exists upi_id     text check (upi_id is null or upi_id ~ '^[A-Za-z0-9._-]{2,255}@[A-Za-z]{2,64}$'),
  add column if not exists upi_name   text not null default '' check (char_length(upi_name) <= 60),
  add column if not exists inr_amount integer not null default 299 check (inr_amount between 1 and 100000);

alter table public.support_settings
  add column if not exists upi_enabled boolean generated always as (upi_id is not null) stored;

revoke select on public.support_settings from anon;
grant select (id, enabled, headline, blurb, price_label, checkout_url, coffee_url, upi_name, inr_amount, upi_enabled, claim_enabled, updated_at)
  on public.support_settings to anon;

-- Who to pay, for the "Pay with UPI" step. Empty unless the sponsor section is on.
create or replace function public.sponsor_upi()
returns table (upi_id text, upi_name text, inr_amount integer)
language sql
stable
security definer
set search_path = ''
as $$
  select s.upi_id, s.upi_name, s.inr_amount
  from public.support_settings s
  where s.id = 1 and s.enabled and s.upi_id is not null;
$$;

revoke all on function public.sponsor_upi() from public;
grant execute on function public.sponsor_upi() to anon, authenticated;
