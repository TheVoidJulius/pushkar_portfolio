-- Books can have a spine image: the bookshelf shows spines and opens the cover
-- on click. Additive and nullable; books without one get a generated spine.
alter table public.shelf_items
  add column if not exists spine_url text
  check (spine_url is null or char_length(spine_url) <= 1000);
