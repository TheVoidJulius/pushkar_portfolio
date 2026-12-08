-- Postgres caps a regex repetition count at 255, so the {2,256} in the first
-- version of this check made every non-empty UPI ID fail to save with
-- "invalid regular expression: invalid repetition count(s)".
alter table public.support_settings drop constraint if exists support_settings_upi_id_check;
alter table public.support_settings
  add constraint support_settings_upi_id_check
  check (upi_id is null or upi_id ~ '^[A-Za-z0-9._-]{2,255}@[A-Za-z]{2,64}$');
