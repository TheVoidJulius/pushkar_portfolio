-- The snow footprints feature was removed from the site; nothing reads or
-- writes snow_marks any more. Dropping the table also takes it out of the
-- realtime publication and removes its policy. Safe to run more than once.
drop table if exists public.snow_marks;
