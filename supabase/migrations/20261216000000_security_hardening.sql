-- Security hardening: visitors can no longer write to tables directly.
--
-- The anon key is public (it ships in the page), so anyone could skip the site's
-- API routes, and their rate limits and checks, and insert rows straight into
-- contact_messages, sponsors, testimonials, bonsai_waterings and snow_marks.
-- Now:
--  * those insert policies are dropped and anon loses INSERT on the tables;
--  * the API routes call the functions below, which check every field again and
--    cap how many rows everyone together can add per hour, so a flood stops at
--    the cap whoever sends it;
--  * the snow marks have no writer in the site any more, so nothing replaces them;
--  * touch_updated_at gets a fixed search_path (Supabase advisor warning).
-- The owner's dashboard is unaffected: its admin policies stay as they are.
-- Safe to run more than once.

drop policy if exists "contact_messages: public insert" on public.contact_messages;
drop policy if exists "sponsors: public claim" on public.sponsors;
drop policy if exists "testimonials: public submit" on public.testimonials;
drop policy if exists "bonsai_waterings insert valid blossom" on public.bonsai_waterings;
drop policy if exists "snow_marks insert valid mark" on public.snow_marks;

revoke insert, update, delete on public.contact_messages, public.sponsors, public.testimonials,
  public.bonsai_waterings, public.snow_marks from anon;
revoke insert, update, delete on public.bonsai_waterings, public.snow_marks from authenticated;

-- Raises 'too_many' once `per_hour` rows went into `tbl` in the last hour.
-- One writer at a time per table, so a burst can't all slip under the cap.
create or replace function public._hourly_cap(tbl text, per_hour int)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  n int;
begin
  perform pg_advisory_xact_lock(hashtext('cap:' || tbl));
  execute format('select count(*) from public.%I where created_at > now() - interval ''1 hour''', tbl) into n;
  if n >= per_hour then
    raise exception 'too_many' using errcode = 'P0001';
  end if;
end;
$$;
revoke all on function public._hourly_cap(text, int) from public, anon, authenticated;

create or replace function public.submit_contact(p_name text, p_email text, p_subject text, p_message text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform public._hourly_cap('contact_messages', 60);
  insert into public.contact_messages (name, email, subject, message, is_read)
  values (btrim(p_name), btrim(p_email), coalesce(btrim(p_subject), ''), btrim(p_message), false);
end;
$$;

create or replace function public.claim_sponsor(p_name text, p_url text, p_logo_url text, p_note text, p_contact text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_url text := nullif(btrim(coalesce(p_url, '')), '');
  v_logo text := nullif(btrim(coalesce(p_logo_url, '')), '');
begin
  if not exists (select 1 from public.support_settings s where s.id = 1 and s.enabled and s.claim_enabled) then
    raise exception 'claims_closed' using errcode = 'P0001';
  end if;
  -- Links from strangers: https only, no spaces, sane length
  if (v_url is not null and (v_url !~ '^https://\S+\.\S+$' or char_length(v_url) > 500))
     or (v_logo is not null and (v_logo !~ '^https://\S+\.\S+$' or char_length(v_logo) > 500)) then
    raise exception 'invalid_link' using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(p_contact, ''))) < 3 then
    raise exception 'invalid_contact' using errcode = '22023';
  end if;
  perform public._hourly_cap('sponsors', 20);
  insert into public.sponsors (name, url, logo_url, note, contact, published)
  values (btrim(p_name), v_url, v_logo, coalesce(btrim(p_note), ''), btrim(p_contact), false);
end;
$$;

create or replace function public.submit_testimonial(
  p_quote text, p_name text, p_role text, p_source_url text, p_source text, p_contact text
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_url text := nullif(btrim(coalesce(p_source_url, '')), '');
begin
  if v_url is not null and (v_url !~ '^https://\S+\.\S+$' or char_length(v_url) > 500) then
    raise exception 'invalid_link' using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(p_quote, ''))) < 20 then
    raise exception 'invalid_quote' using errcode = '22023';
  end if;
  perform public._hourly_cap('testimonials', 20);
  insert into public.testimonials
    (quote, name, role, source_url, source, contact, avatar_url, featured, published, submitted, sort_order)
  values
    (btrim(p_quote), btrim(p_name), coalesce(btrim(p_role), ''), v_url, left(coalesce(p_source, ''), 40),
     coalesce(btrim(p_contact), ''), null, false, false, true, 1000);
end;
$$;

create or replace function public.water_bonsai(p_blossom smallint)
returns setof public.bonsai_waterings
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform public._hourly_cap('bonsai_waterings', 120);
  return query insert into public.bonsai_waterings (blossom) values (p_blossom) returning *;
end;
$$;

revoke all on function public.submit_contact(text, text, text, text) from public;
revoke all on function public.claim_sponsor(text, text, text, text, text) from public;
revoke all on function public.submit_testimonial(text, text, text, text, text, text) from public;
revoke all on function public.water_bonsai(smallint) from public;
grant execute on function public.submit_contact(text, text, text, text) to anon, authenticated;
grant execute on function public.claim_sponsor(text, text, text, text, text) to anon, authenticated;
grant execute on function public.submit_testimonial(text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.water_bonsai(smallint) to anon, authenticated;

alter function public.touch_updated_at() set search_path = '';
