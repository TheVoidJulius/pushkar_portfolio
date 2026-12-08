-- Sponsors in India pay by UPI straight to the owner's UPI ID (QR code, or the
-- UPI app on a phone); sponsors elsewhere use the payment or Buy Me a Coffee link.
-- price_label stays the international price ("$5 · one time").
-- Additive only, safe to run more than once.

alter table public.support_settings
  add column if not exists upi_id     text check (upi_id is null or upi_id ~ '^[A-Za-z0-9._-]{2,256}@[A-Za-z]{2,64}$'),
  add column if not exists upi_name   text not null default '' check (char_length(upi_name) <= 60),
  add column if not exists inr_amount integer not null default 300 check (inr_amount between 1 and 100000);
