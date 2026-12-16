-- "Listening now" moves from Last.fm (its API needs Pro since 1 Dec 2026)
-- to ListenBrainz, which is free and needs no key. Only the username column
-- changes. Safe to run more than once.

do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'site_settings' and column_name = 'lastfm_user') then
    alter table public.site_settings rename column lastfm_user to listenbrainz_user;
  end if;
end $$;

alter table public.site_settings add column if not exists listenbrainz_user text not null default '';
alter table public.site_settings drop constraint if exists site_settings_lastfm_user_check;
alter table public.site_settings drop constraint if exists site_settings_listenbrainz_user_check;
-- MusicBrainz usernames are fairly free-form; just keep out slashes and control characters
alter table public.site_settings add constraint site_settings_listenbrainz_user_check
  check (listenbrainz_user ~ '^[^/[:cntrl:]]{0,64}$');
