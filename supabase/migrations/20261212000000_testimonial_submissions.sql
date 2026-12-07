-- Visitors can write a testimonial on the site (see /api/testimonials/submit).
-- It always arrives as a hidden draft marked "submitted"; the owner reviews it in
-- /admin/testimonials and publishes it. Additive only, safe to run more than once.

alter table public.testimonials
  add column if not exists submitted boolean not null default false,
  add column if not exists contact text not null default '' check (char_length(contact) <= 200);

-- Visitors may only add drafts: unpublished, not featured, no photo, marked submitted
do $$
begin
  create policy "testimonials: public submit" on public.testimonials
    for insert to anon, authenticated
    with check (published = false and featured = false and submitted = true and avatar_url is null);
exception when duplicate_object then null;
end $$;

-- The writer's email is for the owner only: visitors get every column but that one
revoke select on public.testimonials from anon;
grant select (id, name, role, quote, avatar_url, source_url, source, featured, published, submitted, sort_order, created_at, updated_at)
  on public.testimonials to anon;
