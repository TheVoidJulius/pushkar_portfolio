-- "Listening now" card in About: what Pushkar is playing, read from Last.fm
-- (Spotify scrobbles to it). Off by default; the owner turns it on in
-- Settings and enters the Last.fm username. The API key stays in the server
-- environment (LASTFM_API_KEY). Safe to run more than once.

alter table public.site_settings
  add column if not exists show_now_playing boolean not null default false,
  add column if not exists lastfm_user text not null default '';

alter table public.site_settings drop constraint if exists site_settings_lastfm_user_check;
alter table public.site_settings add constraint site_settings_lastfm_user_check
  check (lastfm_user ~ '^([A-Za-z][A-Za-z0-9_-]{1,14})?$');
